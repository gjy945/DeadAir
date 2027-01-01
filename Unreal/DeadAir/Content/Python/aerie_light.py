"""Leaf cards, wind deformation and an endless daylight sky for the bridges."""
import unreal as u
from strand_light import call,image,sample,SM
from surfaces import E,L,P,graph,wire,output,save,ports,grade_source,motorway_materials

LEAVES={"Ivy":"ivy","DrapeVine":"vine_curtain","RunnerVine":"vine_long",
        "Tassel":"vine_short","Garland":"vine_swag"}

def fronds(key):
    m,n=graph("M_Bower_"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("two_sided",True)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_MASKED)
    m.set_editor_property("opacity_mask_clip_value",.315)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_TWO_SIDED_FOLIAGE)
    base="/Game/Imported/Aerie/"+key+"/"+key+"/Textures/"+LEAVES[key]
    albedo=L.load_asset(base+"_color")
    normal=L.load_asset(base+"_normal")
    if not albedo or not normal:raise ValueError(base)
    pixel=n("TextureSample",-1390,-200,texture=albedo,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR)
    bump=n("TextureSample",-1392,230,texture=normal,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    pos=n("WorldPosition",-2110,-1101)
    uv=call(n,-1780,-1100,2,"return W.xy*float2(.00073,.00059)+W.z*float2(.00028,.00167);",W=pos)
    growth=sample(n,-1413,-1153,"MossBeam/lichen-arm",uv,SM)
    # Long drapes are independent pieces of scanned vine. Vary colour by
    # position within the canopy, without cutting away the signalling leaves.
    tint=call(n,-765,-455,3,"""float3 p=W.xyz*.01;
float luma=dot(C,float3(.233,.688,.079));
float age=smoothstep(.24,.88,.40*Oxide+.37+.18*cos(.28*p.x+.52*p.y)+.12*sin(.427*p.z-.18*p.x));
float3 newLeaf=lerp(C,luma.xxx,.29)*float3(.43,.421,.349);
float3 deadLeaf=luma*float3(.641,.483,.227);
return lerp(newLeaf,deadLeaf,age*age*.82)*(.86+.31*Oxide);""",
              C=(pixel,"RGB"),Oxide=(growth,"G"),W=pos)
    output(tint,P.MP_BASE_COLOR)
    output(pixel,P.MP_OPACITY_MASK,"A")
    output(wire(tint,n("Multiply",-401,-98,const_b=.52),"A"),P.MP_SUBSURFACE_COLOR)
    output(bump,P.MP_NORMAL,"RGB")
    output(call(n,-501,193,1,"return .365+.328*Dust;",Dust=(growth,"G")),P.MP_ROUGHNESS)
    output(growth,P.MP_AMBIENT_OCCLUSION,"R")
    output(n("Constant",-395,351,r=.22),P.MP_SPECULAR)
    if key!="Ivy":
        bend=n("Custom",-640,573,inputs=ports("Where","Age"),description="Leaf flutter and slow change of silhouette",
               output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
               code="""float3 p=Where.xyz*.01;
float sway=sin(Age*1.17+p.z*.72+p.x*.9)+.32*sin(p.y*3.7+Age*2.41);
float roll=sin(p.z*.12+p.y*.08+Age*.17);
float distant=max(smoothstep(27.,62.,abs(p.y)),smoothstep(25.,57.,abs(p.z)));
float spiral=sin(.087*p.z+.062*p.x+.076*p.y+Age*.022);
float fold=sin(.19*p.z-.10*p.x+.13*p.y+Age*.035);
return float3(1.8*sway+(116.*roll+379.*spiral+83.*fold)*distant,2.3*sway+distant*(340.*cos(.063*p.z+.071*p.x+Age*.016)+76.*fold),.62*sway);""")
        wire(n("WorldPosition",-1280,556),bend,"Where")
        wire(n("Time",-1070,782),bend,"Age")
        output(bend,P.MP_WORLD_POSITION_OFFSET)
    return save(m)

def import_wood(load,manifest,transfer,meshes,mats):
    models={}
    deck=worn_oak()
    for key,record in manifest["aerie"].items():
        model=models[key]=load(transfer/record["file"],"/Game/Imported/Aerie/"+key,u.StaticMesh)
        if key in LEAVES:
            model.set_material(0,fronds(key))
        elif key in ("OakSpan","ListeningDisc"):
            # The first Blender part depends on the input node order.
            for i,slot in enumerate(model.get_editor_property("static_materials")):
                name=str(slot.get_editor_property("material_slot_name")).lower()
                model.set_material(i,deck if "deck" in name else mats["HoneyOak"])
                u.log(f"Air timber {key} {i} {name}")
            u.DAMapAuthor.use_surface_collision(model)
        else:
            if key in ("QuietBench","SkyLadder","RoughFence","MoonBridge"):
                u.DAMapAuthor.use_surface_collision(model)
            for slot in model.get_editor_property("static_materials"):
                grade_source(slot.get_editor_property("material_interface"),key)
        L.save_loaded_asset(model,False)
    motorway_materials(list(models.values()))
    return models

def air(skies):
    m,n=graph("M_DriftingCirrus")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    phase=n("ScalarParameter",-1690,370,parameter_name="Hour",default_value=0.)
    direction=n("Custom",-1242,-240,description="Horizon, undercast and slow azimuth",
        inputs=ports("Ray","Angle"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT3,
        code="""float3 r=-Ray.xyz;
float a=Angle+.28*smoothstep(.02,.72,-r.z);
float s=sin(a),c=cos(a);
return normalize(float3(c*r.x+s*r.y,c*r.y-s*r.x,.035+sqrt(r.z*r.z+.001)*.87));""")
    wire(n("CameraVectorWS",-1710,-290),direction,"Ray")
    wire(phase,direction,"Angle")
    mix=n("LinearInterpolate",-440,170)
    for i,(cube,gain) in enumerate(zip(skies,(9.51,11.35))):
        sample=wire(direction,n("TextureSample",-981,530*i-330,texture=cube,
                    sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
        wire(wire(sample,n("Multiply",-698,530*i-272,const_b=gain),"A","RGB"),mix,"A" if i==0 else "B")
    wire(n("ScalarParameter",-818,720,parameter_name="Sunset",default_value=.16),mix,"Alpha")
    output(mix,P.MP_EMISSIVE_COLOR)
    return save(m)

def worn_oak(residue=None,timber=None):
    """Keep abrasion and paired fasteners in plank space, even on the pivot."""
    m,n=graph("M_SpanOak")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    st=u.MaterialSamplerType
    def custom(text,kind,inputs,x,y,title):
        b=n("Custom",x,y,inputs=ports(*inputs),output_type=getattr(u.CustomMaterialOutputType,"CMOT_FLOAT"+kind),
            description=title,code=text)
        for name,(value,channel) in inputs.items():wire(value,b,name,channel)
        return b
    uv=n("TextureCoordinate",-3620,-110)
    grain=custom("""float id=floor((1.-UV.y)*14.28+.5);
float salt=frac(sin(id*32.178+11.)*238.13);
return float2(UV.x*1.33+.24*salt,UV.y*1.93+.36*salt);""","2",
        {"UV":(uv,"")},-3200,-722,"End grain variation on each individual board")
    damp=custom("""return float2(UV.x*.76-UV.y*.19,UV.y*.73+UV.x*.19);""","2",
        {"UV":(uv,"")},-3170,570,"Lichen along the outer edge")
    def read(folder,tail,xy,y):
        if timber:
            stem={"QuayOak/deck":"Oak","WakeOak/weathered":"Landing","MossBeam/lichen":"Patina"}[folder]
            tex=timber[stem+{"":"Color","-n":"NormalDX","-arm":"Masks"}[tail]]
        else:
            tex=L.load_asset("/Game/Imported/Surfaces/"+folder+tail)
        return wire(xy,n("TextureSample",-2650,y,texture=tex,sampler_type=st.SAMPLERTYPE_NORMAL if tail=="-n"
                    else st.SAMPLERTYPE_MASKS if tail else st.SAMPLERTYPE_COLOR),"UVs")
    oak="QuayOak/deck"
    old="WakeOak/weathered"
    green="MossBeam/lichen"
    # The scan of the veneer has no seams. Change offset once per timber,
    # then keep the normal map and the mask on the exact same coordinates.
    planed=custom("""float slatIndex=floor((1.-V.y)*14.28+.5);
return float2(2.21*V.x+.21*frac(slatIndex*.687),2.31*V.y+frac(slatIndex*.317));""","2",
        {"V":(uv,"")},-3170,-1531,"White oak quarter cut") if timber else uv
    boards=read(oak,"",planed,-1730)
    wear=read(old,"",grain,-1304)
    moss=read(green,"",damp,-881)
    grain_arm=read(oak,"-arm",planed,-415)
    wear_arm=read(old,"-arm",grain,23)
    thick=read(green,"-arm",damp,420)
    face=read(oak,"-n",planed,857)
    scar=read(old,"-n",grain,1240)
    # A wet plank rotates with the bridge. Sample the wood and the residue
    # in board space. The two readings per plank do not share an orientation.
    film=custom("""return float2(.693*V.x+.157*V.y,.737*V.y-.173*V.x);""","2",
        {"V":(uv,"")},-3170,1390,"Thin residue on exposed oak")
    # The first map build precedes the import of the terminal's condensation scan.
    drops=image(n,-2650,1680,residue,film,SM) if residue else wear_arm
    layer=custom("""float r=saturate(abs(UV.x)*2.);
float rim=smoothstep(.55,.94,r+.27*(Lichen.g-.55));
float t=(1.-UV.y)*14.28;
float k=floor(t+.5);
float y=(t-k)*.190476;
float offset=frac(76.15*sin(14.1+k*3.49));
float nail=length(float2(abs(UV.x*2.72)-1.116-.011*offset,abs(y)-.047));
float metal=1.-smoothstep(.0055,.0097,nail);
float soak=saturate(.35+.28*sin(.006*Where.x+.0024*Where.y+.0055*Where.z)+.46*Patina);
float edge=smoothstep(.072,.095,abs(y));
float brightness=(.83+.31*offset)*(1.-.21*rim-.43*edge);
brightness*=.66+.34*smoothstep(.003,.029,nail);
float age=clamp(.36+.27*soak+.10*offset+.13*rim+.37*(Wear.g-.53),.23,.88);
return float4(age,rim*(.11+.57*smoothstep(.41,.83,Lichen.g+soak*.15)),brightness,metal);""","4",
        {"UV":(uv,""),"Where":(n("WorldPosition",-2652,-2119),""),
         "Wear":(wear_arm,"RGB"),"Lichen":(thick,"RGB"),"Patina":(drops,"R")},-1770,-795,"Fasteners, runoff and exposed edges")
    wet=custom("""float film=smoothstep(.43,.81,.54*Stain+.4*Grain+.23*Blend.x);
return saturate((.16+.8*film)*(1.-.75*Blend.y)*(1.-Blend.w));""","1",
        {"Stain":(drops,"R"),"Grain":(wear_arm,"G"),"Blend":(layer,"")},-1310,622,"Condensation in worn grain")
    if timber:
        boards=call(n,-2090,-1651,3,"return C*float3(.468,.511,.584);",C=(boards,"RGB"))
        # A Custom float3 has a single output instead of a named RGB pin.
    colour=custom("""float3 fibre=lerp(Base*float3(.76,.614,.52),Wear*float3(.704,.672,.62),Blend.x);
float3 growth=Moss*float3(.45,.46,.329);
float3 wetWood=lerp(fibre,growth,Blend.y)*Blend.z*(1.-.31*Slick);
return lerp(wetWood,float3(.107,.081,.057),Blend.w);""","3",
        {"Base":(boards,"" if timber else "RGB"),"Wear":(wear,"RGB"),"Moss":(moss,"RGB"),"Blend":(layer,""),"Slick":(wet,"")},-910,-1243,"Oak, weathered end grain and moss")
    output(colour,P.MP_BASE_COLOR)
    masks=custom("""float3 a=lerp(lerp(NewOak,OldOak,Blend.x),Dirt,Blend.y);
return float3(a.r,clamp(.226+.459*a.g+.138*Blend.y-.21*Blend.w-.328*Slick,.18,.87),.83*Blend.w);""","3",
        {"NewOak":(grain_arm,"RGB"),"OldOak":(wear_arm,"RGB"),"Dirt":(thick,"RGB"),"Blend":(layer,""),"Slick":(wet,"")},
        -874,-450,"Porous wood, polished nails")
    for i,target in enumerate((P.MP_AMBIENT_OCCLUSION,P.MP_ROUGHNESS,P.MP_METALLIC)):
        output(wire(masks,n("ComponentMask",-394,-410+i*172,r=i==0,g=i==1,b=i==2,a=False)),target)
    norm=custom("""float3 bump=lerp(NewBump,OldBump,Blend.x);
return normalize(float3(1.06*bump.xy,bump.z));""","3",
        {"NewBump":(face,"RGB"),"OldBump":(scar,"RGB"),"Blend":(layer,"")},-876,398,"Shallow grain")
    output(norm,P.MP_NORMAL)
    output(n("Constant",-335,346,r=.29),P.MP_SPECULAR)
    return save(m)
