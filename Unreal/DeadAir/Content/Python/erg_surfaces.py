"""Level 46. The same dune, waterline and sky from the camp to the frost line."""
import unreal as u
from surfaces import bind_skin,E,L,P,FOLDER,graph,wire,output,save,macro,ports,grade_source

def sandstone(model,key,originals=None,wadi=None):
    # Keep the UVs for the large sediment bands, but break up the repeated
    # silhouettes with a second, metre-scale scan fixed in world space.
    for i,slot in enumerate(model.get_editor_property("static_materials")):
        name="M_Strata_"+key+"_"+str(i)
        src=originals[i] if originals else slot.get_editor_property("material_interface")
        if src.get_name()==name:continue
        m,n=graph(name)
        # The photogrammetry meshes are open on the inside of the arches.
        # Preserve doubleSided from the source glTF when replacing its PBR.
        m.set_editor_property("two_sided",True)
        E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
        st=u.MaterialSamplerType
        uv=n("Custom",-1830,223,inputs=ports("Pos"),
             output_type=u.CustomMaterialOutputType.CMOT_FLOAT2,
             code="""float3 q=Pos.xyz*.0031;
return float2(q.x+.63*q.y+.12*sin(q.z),q.z+.39*q.y-.44*q.x+.09*sin(q.y));""")
        pos=n("WorldPosition",-2810,194)
        if key=="DuneRock":
            pos=wire(pos,n("Subtract",-2370,191),"A")
            wire(n("ObjectPositionWS",-2810,434),pos,"B")
        wire(pos,uv,"Pos")
        def read(suffix,kind,y):
            layer="Shelf" if key in ("DuneArch","Butte") else "Ledge"
            channel={"":"Color","-n":"NormalDX","-arm":"Masks"}[suffix]
            t=wadi[layer+channel] if wadi else L.load_asset(FOLDER+"/SandRock/rock"+suffix)
            if not t:raise RuntimeError("Missing sandstone scan "+suffix)
            return wire(uv,n("TextureSample",-1350,y,texture=t,sampler_type=kind),"UVs")
        def combine(param,suffix,kind,y,amount):
            tex=E.get_material_instance_texture_parameter_value(src,param)
            if not tex:raise RuntimeError("Missing "+key+" "+param)
            original=n("TextureSample",-1670,y-199,texture=tex,sampler_type=kind)
            mixed=wire(original,n("LinearInterpolate",-862,y,const_alpha=amount),"A","RGB")
            return wire(read(suffix,kind,y),mixed,"B","RGB")
        paint=combine("BaseColorTexture","",st.SAMPLERTYPE_COLOR,-590,.37)
        detail=combine("NormalTexture","-n",st.SAMPLERTYPE_NORMAL,-37,.41)
        arm=read("-arm",st.SAMPLERTYPE_MASKS,511)
        from strand_light import call, sample, SN, SM
        chip=call(n,-1890,1169,2,"return float2(P.x+.45*P.y,P.z-.52*P.y+.21*P.x)/83.;",P=pos)
        faces=sample(n,-1420,969,"Gravel/grit-n",chip,SN)
        dust=sample(n,-1420,1382,"Gravel/grit-arm",chip,SM)
        output(call(n,-570,-761,3,"""
float grey=dot(Base,float3(.21,.715,.075));
float deposit=smoothstep(.36,.87,.63*R+.38*D);
float3 oxide=grey*float3(1.255,.921,.682);
return lerp(Base,oxide,.42+.30*deposit)*(.604+.236*D+.17*R+.117*deposit);""",
                    Base=paint,R=(arm,"G"),D=(dust,"G")),P.MP_BASE_COLOR)
        output(call(n,-512,-71,3,"return normalize(float3(S.xy*1.26+B.xy*.231,max(.55,S.z)));",
                    S=detail,B=(faces,"RGB")),P.MP_NORMAL)
        output(wire(arm,n("LinearInterpolate",-560,308,const_a=.73,const_b=.93),"Alpha","G"),P.MP_ROUGHNESS)
        output(arm,P.MP_AMBIENT_OCCLUSION,"R")
        output(n("Constant",-489,729,r=.24),P.MP_SPECULAR)
        model.set_material(i,save(m))

def import_camp(load,manifest,transfer,meshes):
    models={}
    for key,entry in manifest["desert"].items():
        model=models[key]=load(transfer/entry["file"],"/Game/Imported/Desert/"+key,u.StaticMesh)
        if key in ("Ruins","Acacia","DuneArch","Hoodoo","Mesa","Flysheet","Shaft","FieldTruck","CampMast","SpringWell","JarRack"):
            u.DAMapAuthor.use_surface_collision(model)
        elif meshes.get_simple_collision_count(model)==0 and key!="FrostRidge":
            if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
                raise RuntimeError("Missing collision on "+key)
        for slot in model.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),key)
        if key in ("Butte","Mesa","DuneArch","Hoodoo"):
            sandstone(model,key)
        L.save_loaded_asset(model,False)
    bed=models["Erg"]=load(transfer/manifest["geometry"]["Erg"]["file"],"/Game/Imported/Desert/Erg",u.StaticMesh)
    # The automatic Nanite fallback can move a station by over a metre
    # on an 800 m landscape. Both Chaos and non-Nanite RHIs need the
    # surveyed surface, including the small negative relief around the lake.
    settings=meshes.get_nanite_settings(bed)
    if settings.get_editor_property("fallback_target")!=u.NaniteFallbackTarget.PERCENT_TRIANGLES:
        settings.set_editor_property("fallback_target",u.NaniteFallbackTarget.PERCENT_TRIANGLES)
        settings.set_editor_property("fallback_percent_triangles",1.)
        settings.set_editor_property("fallback_relative_error",0.)
        meshes.set_nanite_settings(bed,settings,True)
    u.DAMapAuthor.use_surface_collision(bed)
    L.save_loaded_asset(bed,False)
    return models

def heavens(skies):
    m,n=graph("M_TradeWinds")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    direction=wire(n("CameraVectorWS",-1630,0),n("Multiply",-1450,0,const_b=-1.),"A")
    # The noon capture has a median horizon green of 0.224, versus
    # 1.72 at dawn. Normalize the panorama before applying time-of-day EV.
    for i,(cube,gain) in enumerate(zip(skies,(4.7,52.5,.66))):
        y=410*i-680
        sample=wire(direction,n("TextureSample",-1210,y,texture=cube,
            sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
        light=wire(sample,n("Multiply",-950,y,const_b=gain),"A","RGB")
        if i==0:
            sky=light
            continue
        mix=wire(sky,n("LinearInterpolate",-960+i*220,y-160),"A")
        wire(light,mix,"B")
        sky=wire(n("ScalarParameter",-985,y+150,parameter_name="Noon" if i==1 else "Night",default_value=0.),mix,"Alpha")
    sand=wire(sky,n("LinearInterpolate",-282,34),"A")
    wire(n("Constant3Vector",-492,316,constant=u.LinearColor(3.7,2.54,1.66,1)),sand,"B")
    wire(n("ScalarParameter",-471,530,parameter_name="Storm",default_value=0.),sand,"Alpha")
    output(sand,P.MP_EMISSIVE_COLOR)
    return save(m)

def sand(dirt,scans=None,wadi=None):
    m,n=graph("M_Sandbar")
    st=u.MaterialSamplerType
    # The shore and deposit colours were baked alongside the collision mesh.
    # Retain their world-space equivalent for importers that discard COLOR_0.
    weights=n("Custom",-3050,670,description="Lee slope, basin, waterline",
        inputs=ports("Pos","V","Grain","Up"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT4,
        code="""float2 p=Pos.xy*.01;
float r=.29*sin(.84*p.x+.34*p.y)+.46*sin(.2*p.x+sin(p.y*.31))+.26*cos(.61*p.y);
float l=length((p-float2(48,-41))*float2(.8,1.23))+.26*sin(p.x*1.33)+.36*cos(.94*p.y);
float3 w=float3(smoothstep(.36,1.4,r+.35*cos(p.x*.36-.27*p.y)),
  smoothstep(-.35,1.,.62*sin(p.y*.127+.7*cos(p.x*.12))+.36*cos(.18*p.x)-.25*r),1.-smoothstep(4.9,6.45,l));
if (all(abs(w-V.rgb)<.055)) w=V.rgb;
float cliff=1.-smoothstep(.49,.84,abs(Up.z)+.061*r);
float f=max(cliff,smoothstep(9.,15.,Pos.z*.01+r*1.8+Grain));
return saturate(float4(w.x*.86+(Grain-.55)*.21,w.y*.84,w.z,f));""")
    wire(n("WorldPosition",-3330,500),weights,"Pos")
    wire(n("VertexColor",-3300,862),weights,"V")
    # Geometric slope, independent of the sampled normal. A steep face
    # cannot retain a sheet of snow, even with wind blowing into the cleft.
    up=wire(n("VertexNormalWS",-3770,398),n("VertexInterpolator",-3480,292))
    wire(up,weights,"Up")
    wire(macro(n,dirt,736),weights,"Grain")
    def mask(i):
        return wire(weights,n("ComponentMask",-2480,570+188*i,r=i==0,g=i==1,b=i==2,a=i==3))
    grit,lee,wet,rock=[mask(i) for i in range(4)]
    def mix(a,b,alpha,x,y):
        v=wire(a,n("LinearInterpolate",x,y),"A","RGB" if isinstance(a,u.MaterialExpressionTextureSample) else "")
        wire(b,v,"B","RGB" if isinstance(b,u.MaterialExpressionTextureSample) else "")
        return wire(alpha,v,"Alpha")
    # Accumulate snow up the shaded banks first. Its ragged edge follows
    # the wind-scoured track and stays on the collision surface at any angle.
    frost=n("Custom",-1840,1320,inputs=ports("Pos","Grain","Up"),
        output_type=u.CustomMaterialOutputType.CMOT_FLOAT1,
        code="""float3 p=Pos.xyz*.01;
float side=abs(p.y+9.+.22*sin(p.x*1.7)+.19*cos(p.x*.8));
float gap=side-.18*max(0.,p.x-164.);
float lee=smoothstep(.36,2.9,side)*3.9;
float crust=sin(p.x*2.59+.9*sin(4.1*p.y))*.39+cos(3.3*p.y+1.32*p.x)*.49+(Grain-.5)*4.;
float edge=smoothstep(161.3,168.7,p.x+lee+crust);
float uphill=1.-smoothstep(6.7,15.8,p.z-crust*.69);
return edge*uphill*smoothstep(.42,.86,abs(Up.z)+.075*crust)*(1.-smoothstep(3.7,8.5,gap+crust*.75));""")
    wire(up,frost,"Up")
    wire(n("WorldPosition",-2260,1335),frost,"Pos")
    wire(macro(n,dirt,1960),frost,"Grain")
    strata=("Dune/sand","LeeSand/red","Gravel/grit","SandRock/rock","Drift/drift")
    coords=[n("TextureCoordinate",-2990+i*428,-1350,u_tiling=t,v_tiling=t) for i,t in enumerate((1.,.634,1.87,.55,1.39))]
    # At the escarpment the horizontal UV would stretch across the whole
    # cliff. Project the exposed layer along height and along the rim.
    cliff=n("Custom",-1690,-1610,description="Strata along the pass",
        inputs=ports("Pos"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT2,
        code="""float3 p=Pos.xyz*.01;
float axis=.78*p.x+.63*p.y;
return float2(axis*.31+.023*sin(3.*p.z),p.z*.31+.06*sin(axis*.86));""")
    coords[3]=wire(n("WorldPosition",-2000,-1610),cliff,"Pos")
    def layer(suffix,ty,y):
        reads=[]
        for i,key in enumerate(strata):
            t=L.load_asset(FOLDER+"/"+key+suffix)
            if not t:raise RuntimeError("Missing scan "+key+suffix)
            reads.append(wire(coords[i],n("TextureSample",-2960+i*376,y,texture=t,sampler_type=ty,
                               sampler_source=u.SamplerSourceMode.SSM_WRAP_WORLD_GROUP_SETTINGS),"UVs"))
        a,b,c,d,snow=reads
        ground=mix(mix(mix(a,b,lee,-2240,y-130),c,grit,-1870,y-82),d,rock,-1420,y)
        return mix(ground,snow,frost,-1080,y)
    colour=layer("",st.SAMPLERTYPE_COLOR,-1020)
    normal=layer("-n",st.SAMPLERTYPE_NORMAL,-504)
    arm=layer("-arm",st.SAMPLERTYPE_MASKS,35)
    damp=wire(wet,n("LinearInterpolate",-900,-1210,const_a=.91,const_b=.32),"Alpha")
    value=wire(colour,n("Multiply",-671,-918),"A")
    wire(damp,value,"B")
    flat=n("Constant3Vector",-843,-258,constant=u.LinearColor(0,0,1,1))
    grain=wire(flat,n("LinearInterpolate",-622,-487,const_alpha=.68),"A")
    wire(normal,grain,"B")
    grain=wire(grain,n("Normalize",-341,-486))
    ao=wire(arm,n("ComponentMask",-758,66,r=True,g=False,b=False,a=False))
    rough=wire(arm,n("ComponentMask",-805,255,r=False,g=True,b=False,a=False))
    dry=wire(rough,n("LinearInterpolate",-515,303,const_a=.75,const_b=.92),"Alpha")
    finish=mix(dry,n("Constant",-512,510,r=.31),wet,-269,233)
    if scans:
        # Two rotations of the same real dust deposit give the windward
        # crust and the fine surface relief different physical scales.
        from strand_light import call, image, SN, SM
        pos=n("WorldPosition",-3668,2178)
        fine=call(n,-3294,2049,2,"return float2(.83*P.x+.557*P.y,.83*P.y-.557*P.x)/117.;",P=pos)
        wide=call(n,-3294,2772,2,"return float2(.93*P.x-.368*P.y,.93*P.y+.368*P.x)/863.;",P=pos)
        dust=image(n,-2725,1809,scans["SaltationOpacity"],fine,SM)
        speck=image(n,-2725,2212,scans["SaltationNormalDX"],fine,SN)
        mantle=image(n,-2725,2700,scans["SaltationOpacity"],wide,SM)
        relief=call(n,-2134,2296,4,"""
float2 p=(Pos.xy-float2(680.,-520.))*.01;
float2 lane=float2(.899*p.x+.438*p.y,.899*p.y-.438*p.x);
float road=abs(abs(lane.y-.49*sin(.43*lane.x))-.893);
float wheels=(1.-smoothstep(.085,.175,road))*(1.-smoothstep(3.,11.,abs(lane.x+2.8)));
float2 q=Pos.xy*.01;
float wave=32.4*(q.x*.38+q.y*.91)+1.67*sin(q.x*2.8+1.97*q.y)+.63*sin(q.y*5.3);
float ridges=(1.-smoothstep(.32,2.72,fwidth(wave)))*(.57+.43*W)*(1.-Wet);
float height=.5+.5*cos(wave);
float slope=sin(wave)*(.32+height)*ridges;
float dry=(1.-Cliff)*(1.-Frost);
float trampled=wheels*(.61+.52*D)*(1.-Wet);
float crust=.72+.37*W+.329*D+.18*height*ridges-.324*trampled;
return float4(dry,slope,crust,trampled);""",
                    Pos=pos,D=(dust,"R"),W=(mantle,"R"),Wet=wet,Cliff=rock,Frost=frost)
        value=call(n,-1143,1848,3,"""
float3 oxide=lerp(float3(1.11,.96,.842),float3(1.165,1.129,1.067),W);
return lerp(Base,Base*oxide*L.z+float3(.045,.025,.008)*D,L.x);""",
                   Base=value,W=(mantle,"R"),L=relief,D=(dust,"R"))
        grain=call(n,-1052,2252,3,"""
float2 grit=float2(.83*N.x-.557*N.y,.557*N.x+.83*N.y);
return normalize(float3(B.xy*(1.+.47*L.x)+L.x*(grit*.49+float2(.078,.191)*L.y),max(.55,B.z)));""",
                   B=grain,N=(speck,"RGB"),L=relief)
        finish=call(n,-1021,2716,1,"return clamp(R+(.135*D-.067-.08*L.w)*L.x,.23,.958);",
                    R=finish,D=(dust,"R"),L=relief)
    if wadi:
        import wadi_finish
        value,grain,finish,ao=wadi_finish.ground(n,wadi,value,grain,finish,ao,rock,frost,wet,grit)
    output(value,P.MP_BASE_COLOR)
    output(grain,P.MP_NORMAL)
    output(finish,P.MP_ROUGHNESS)
    output(ao,P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-378,690,r=.26),P.MP_SPECULAR)
    return save(m)

def spirit(mesh,wadi=None):
    slots=list(mesh.get_editor_property("materials"))
    assert len(slots)==4
    name="M_Eroded"
    for slot in slots:
        src=slot.get_editor_property("material_interface")
        if src.get_name()==name:
            src=L.load_asset("/Game/Imported/Creatures/SandSpirit/SandSpirit/Materials/old_caucasian_male_001")
            if not src:raise RuntimeError("Missing source for the eroded skin")
        if "caucasian" not in src.get_name().lower():continue
        original=E.get_material_instance_texture_parameter_value(src,"BaseColorTexture")
        if not original:raise RuntimeError("Spirit albedo missing")
        m,n=graph(name)
        E.set_material_usage(m,u.MaterialUsage.MATUSAGE_SKELETAL_MESH)
        uv=n("TextureCoordinate",-1480,-64,u_tiling=6.3,v_tiling=6.3)
        st=u.MaterialSamplerType
        def read(suffix,y,kind):
            channel={"":"Color","-n":"NormalDX","-arm":"Masks"}[suffix]
            t=wadi["Vein"+channel] if wadi else L.load_asset(FOLDER+"/Gravel/grit"+suffix)
            return wire(uv,n("TextureSample",-1160,y,texture=t,sampler_type=kind),"UVs")
        body=n("TextureSample",-1160,-774,texture=original)
        grains=read("",-382,st.SAMPLERTYPE_COLOR)
        stone=read("-n",51,st.SAMPLERTYPE_NORMAL)
        ao=read("-arm",462,st.SAMPLERTYPE_MASKS)
        from strand_light import call
        shade=call(n,-749,-671,3,"""
float tone=dot(Skin,float3(.24,.67,.09));
float fill=smoothstep(.12,.76,dot(Mineral,float3(.31,.49,.2))+.38*Pores);
float3 ash=lerp(Skin,tone*float3(1.19,.887,.664),.78);
float3 salt=Mineral*float3(.74,.525,.30)*(.55+tone);
return lerp(ash,salt,.18+.48*fill)*(.76+.23*Pores);""",
                   Skin=(body,"RGB"),Mineral=(grains,"RGB"),Pores=(ao,"R"))
        output(shade,P.MP_BASE_COLOR)
        flat=n("Constant3Vector",-947,275,constant=u.LinearColor(0,0,1,1))
        relief=wire(flat,n("LinearInterpolate",-618,53,const_alpha=.38),"A")
        wire(stone,relief,"B","RGB")
        output(wire(relief,n("Normalize",-338,54)),P.MP_NORMAL)
        output(wire(ao,n("LinearInterpolate",-573,542,const_a=.614,const_b=.938),"Alpha","G"),P.MP_ROUGHNESS)
        output(ao,P.MP_AMBIENT_OCCLUSION,"R")
        output(n("Constant",-498,322,r=.148),P.MP_SPECULAR)
        slot.set_editor_property("material_interface",save(m))
        bind_skin(mesh,slots)
        return
    raise RuntimeError("Unidentified spirit skin slot")
