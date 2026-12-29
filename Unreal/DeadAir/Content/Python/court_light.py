"""Photographic skies, rain-darkened paving and recessed window treatments."""
import unreal as u
from surfaces import E,L,P,graph,wire,output,save,grade_source,ports,motorway_materials

SCALE={"LimeStucco":315,"PoolPlaster":289,"StormRunoff":337,"FountainWalk":336,
       "RingCurb":213,"MossLawn":170,"NursesTile":238,"MapleDrum":178}


def sky(name,cube,tint):
    m,n=graph("M_Yard"+name)
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    ray=wire(n("CameraVectorWS",-1440,40),n("Multiply",-1170,40,const_b=-1.),"A")
    pic=wire(ray,n("TextureSample",-650,0,texture=cube,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
    color=wire(pic,n("Multiply",-390,0),"A","RGB")
    wire(n("Constant3Vector",-622,180,constant=u.LinearColor(*tint,1)),color,"B")
    output(color,P.MP_EMISSIVE_COLOR)
    return save(m)


def coastline(beach,horizon):
    # The exit faces -Y. Keep the rocks from the beach panorama and
    # reflect the real morning sky in the gaps between them. A single
    # world direction drives the skyline, wave projection and reflection.
    m,n=graph("M_YardCoast")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    ray=wire(n("CameraVectorWS",-2430,-630),n("Multiply",-2170,-623,const_b=-1.),"A")
    def function(code,x,y,out,*args):
        node=n("Custom",x,y,inputs=ports(*(k for k,_,_ in args)),code=code,
            output_type=getattr(u.CustomMaterialOutputType,"CMOT_FLOAT"+str(out)))
        for key,src,port in args:wire(src,node,key,port)
        return node
    def hdr(tex,vector,x,y):
        return wire(vector,n("TextureSample",x,y,texture=tex,
            sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
    line=function("return normalize(float3(D.x+.52,D.y,D.z-.026));",-1930,-637,3,("D",ray,""))
    rocks=hdr(beach,line,-1408,-594)
    t=n("Time",-2150,336)
    normal=L.load_asset("/Engine/Functions/Engine_MaterialFunctions02/ExampleContent/Textures/water_n")
    def current(rate,y):
        coord=function("""float2 sea=D.xy/max(.027,-D.z);
return sea*.24+"""+rate+"*T;",-1770,y,2,("D",line,""),("T",t,""))
        return wire(coord,n("TextureSample",-1438,y,texture=normal,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_NORMAL),"UVs")
    a=current("float2(.005,.027)",130)
    b=current("float2(-.019,.011)",442)
    reflected=function("""float3 V=normalize(float3(D.x*.81+D.y*.58,-D.x*.58+D.y*.81,abs(D.z)*1.85+.019));
if(D.z>0.)return V;
return normalize(V+float3((A.rg+B.rg)*.041,(A.r+B.g)*.18));""",
        -1082,90,3,("D",line,""),("A",a,"RGB"),("B",b,"RGB"))
    sky=hdr(horizon,reflected,-824,69)
    view=function("""float water=1.-smoothstep(-.007,.002,D.z);
float solid=1.-smoothstep(.003,.043,dot(Shore,float3(.24,.59,.17)));
float3 foam=Shore*float3(2.8,3.5,4.2);
float3 sunset=min(Sky,float3(14.,11.,9.))*float3(1.2,1.01,.81);
float3 ripple=foam+sunset*float3(.31,.34,.42);
return lerp(lerp(sunset,ripple,water),foam,solid);""",
        -431,-321,3,("D",line,""),("Shore",rocks,"RGB"),("Sky",sky,"RGB"))
    output(view,P.MP_EMISSIVE_COLOR)
    return save(m)


def panes(name,rgb,dirt):
    # Blinds, mullions and the room behind the pane are separate meshes.
    # Reflection changes with the eye. Only the room itself is lit.
    m,n=graph("M_WardInterior_"+name)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    dust=n("TextureSample",-1100,264,texture=dirt,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR)
    gain=n("Custom",-806,-180,description="Light leaks from the room, uneven plaster",
           inputs=ports("UV","Age"),output_type=u.CustomMaterialOutputType.CMOT_FLOAT1,
           code="""float2 d=abs(UV-.5);
float edge=smoothstep(.0,.39,.53-max(d.x,d.y));
return (.19+.81*edge)*(.46+.53*saturate(1.-UV.y))*(.77+.7*Age);""")
    wire(n("TextureCoordinate",-1091,-170),gain,"UV")
    wire(dust,gain,"Age","R")
    glow=wire(gain,n("Multiply",-421,-221),"A")
    wire(n("Constant3Vector",-759,-416,constant=u.LinearColor(*rgb,1)),glow,"B")
    output(glow,P.MP_EMISSIVE_COLOR)
    output(n("Constant3Vector",-508,44,constant=u.LinearColor(.035,.051,.056,1)),P.MP_BASE_COLOR)
    output(n("Constant",-390,202,r=.29),P.MP_ROUGHNESS)
    return save(m)


def render_plaster():
    # Rain runs down the entire elevation. The two registered CC0 plaster
    # scans share world UVs, so a separate pier never restarts the pattern.
    m,n=graph("M_WardRunoff")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    world=n("WorldPosition",-2620,-440)
    def mapped(group,name,size,y):
        uv=wire(world,n("Custom",-2260,y,inputs=ports("Pos"),
            output_type=u.CustomMaterialOutputType.CMOT_FLOAT2,
            code="return float2(Pos.x+Pos.y,-Pos.z)/"+str(float(size))+";"),"Pos")
        maps=[]
        for j,suffix in enumerate(("", "-n","-arm")):
            tex=L.load_asset("/Game/Imported/Surfaces/"+group+"/"+name+suffix)
            if not tex:raise RuntimeError("No masonry image "+name+suffix)
            typ=(u.MaterialSamplerType.SAMPLERTYPE_COLOR,u.MaterialSamplerType.SAMPLERTYPE_NORMAL,
                 u.MaterialSamplerType.SAMPLERTYPE_MASKS)[j]
            maps.append(wire(uv,n("TextureSample",-1890,y+186*j,texture=tex,sampler_type=typ),"UVs"))
        return maps
    white=mapped("LimeStucco","white",319,-800)
    stain=mapped("PoolPlaster","damp",593,65)
    patina=n("Custom",-1240,-516,description="Wind-driven runoff below sills",inputs=ports("Pos","Rain","Pits"),
        output_type=u.CustomMaterialOutputType.CMOT_FLOAT1,
        code="""float u=abs(Pos.x)>abs(Pos.y)?Pos.y:Pos.x;
float x=abs(frac(u/600.+.5)-.5)*600.;
float h=frac(Pos.z/450.)*450.;
float drip=smoothstep(30.,69.,h)*(1.-smoothstep(69.,78.,h));
float corner=1.-smoothstep(0.,32.,abs(x-104.));
float foot=1.-smoothstep(5.,141.,Pos.z);
float patina=1.-smoothstep(.018,.164,Rain);
return saturate((.035+.24*patina+.45*foot+.71*drip*corner+.19*smoothstep(368.,408.,h))*(.58+Pits*.7));""")
    wire(world,patina,"Pos");wire(stain[0],patina,"Rain","G");wire(white[2],patina,"Pits","G")
    def blend(a,b,y,channel="RGB"):
        t=wire(a,n("LinearInterpolate",-746,y),"A",channel)
        wire(b,t,"B",channel);wire(patina,t,"Alpha")
        return t
    tone=wire(blend(white[0],stain[0],-499),n("Multiply",-437,-519),"A")
    wire(n("Constant3Vector",-724,-714,constant=u.LinearColor(.94,.896,.793,1)),tone,"B")
    output(tone,P.MP_BASE_COLOR)
    normal=blend(white[1],stain[1],-144)
    flat=wire(normal,n("LinearInterpolate",-460,-129,const_alpha=.29),"A")
    wire(n("Constant3Vector",-711,99,constant=u.LinearColor(0,0,1,1)),flat,"B")
    output(wire(flat,n("Normalize",-191,-113),""),P.MP_NORMAL)
    output(blend(white[2],stain[2],388,"R"),P.MP_AMBIENT_OCCLUSION)
    output(wire(blend(white[2],stain[2],565,"G"),n("LinearInterpolate",-435,566,const_a=.47,const_b=.91),"Alpha"),P.MP_ROUGHNESS)
    return save(m)


def runoff():
    # World coordinates keep puddles continuous over the four crossing
    # paths. The wet coat follows lows in the two photographic ARM maps.
    m,n=graph("M_RainedPaving")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    xy=wire(n("WorldPosition",-2450,0),n("ComponentMask",-2260,0,r=True,g=True,b=False,a=False),"")
    def surface(group,key,period,y):
        folder="/Game/Imported/Surfaces/"+group+"/"
        ts=[]
        uv=wire(xy,n("Multiply",-2080,y,const_b=1./period),"A")
        for i,suffix in enumerate(("","-n","-arm")):
            tex=L.load_asset(folder+key+suffix)
            if not tex:raise RuntimeError("No packed paving map "+folder+key+suffix)
            kind=(u.MaterialSamplerType.SAMPLERTYPE_COLOR,u.MaterialSamplerType.SAMPLERTYPE_NORMAL,u.MaterialSamplerType.SAMPLERTYPE_MASKS)[i]
            ts.append(wire(uv,n("TextureSample",-1720,y+i*226,texture=tex,sampler_type=kind),"UVs"))
        return ts
    main=surface("FountainWalk","path",338,-655)
    stain=surface("StormRunoff","rain",584,130)
    wet=n("Custom",-1170,-135,description="Puddle mask",inputs=ports("XY","Run","Grain"),
          output_type=u.CustomMaterialOutputType.CMOT_FLOAT1,
          code="""float2 p=XY*.01;
float q=sin(p.x*.93+sin(2.5*p.y))*.27+cos(p.y*1.22+p.x*.41)*.19+.14*sin(p.x*.3+p.y*.62);
return smoothstep(-.035,.21,q+Run*.57-Grain*.35);""")
    wire(xy,wet,"XY");wire(stain[0],wet,"Run","R");wire(main[2],wet,"Grain","G")
    def blend(a,b,y,component="RGB"):
        node=wire(a,n("LinearInterpolate",-706,y),"A",component)
        wire(b,node,"B");wire(wet,node,"Alpha")
        return node
    dark=wire(stain[0],n("Multiply",-1180,274,const_b=.26),"A","RGB")
    base=blend(main[0],dark,-481)
    output(wire(base,n("Multiply",-319,-418,const_b=.72),"A"),P.MP_BASE_COLOR)
    flat=wire(stain[1],n("LinearInterpolate",-1032,628,const_alpha=.83),"A","RGB")
    wire(n("Constant3Vector",-1304,971,constant=u.LinearColor(0,0,1,1)),flat,"B")
    output(wire(blend(main[1],flat,262),n("Normalize",-254,266),""),P.MP_NORMAL)
    dry=wire(main[2],n("LinearInterpolate",-1114,-457,const_a=.39,const_b=.76),"Alpha","G")
    coat=wire(stain[2],n("LinearInterpolate",-1070,849,const_a=.082,const_b=.195),"Alpha","G")
    output(blend(dry,coat,-135,""),P.MP_ROUGHNESS)
    output(main[2],P.MP_AMBIENT_OCCLUSION,"R")
    return save(m)


def assets(load,entries,transfer,meshes,overcast,blue,coast,dawn,dirt):
    items={}
    for k,r in entries.items():
        model=items[k]=load(transfer/r["file"],"/Game/Imported/Court/"+k,u.StaticMesh)
        if k in ("YardLeaf","YardFrame"):u.DAMapAuthor.use_surface_collision(model)
        elif meshes.get_simple_collision_count(model)==0:
            meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)
        for slot in model.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),k)
        L.save_loaded_asset(model,False)
    motorway_materials(list(items.values()))
    variants={"Lit":(6.9,4.23,2.07),"Cold":(1.97,3.28,3.57),"Out":(.089,.133,.14),
              "Red":(3.14,.081,.027),"Rain":(.49,.67,.68)}
    paints={key:panes(key,rgb,dirt) for key,rgb in variants.items()}
    paints.update(Cloud=sky("Cloud",blue,(16.,19.,23.)),Sky=sky("Sky",overcast,(5.1,6.3,7.2)),
                  Coast=coastline(coast,dawn),Paving=runoff(),Facade=render_plaster())
    return items,paints
