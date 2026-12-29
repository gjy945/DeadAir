"""A starless marine night. The LROC near side, key and wave glint share one vector."""
import unreal as u
from surfaces import L,P,graph,wire,output,save,grade_source
from strand_light import SC,SN,SM,call,image,sample,channel,sea,survey_meshes

MOON="""float3 moon=normalize(float3(.88,-.35,.34));
"""
GLINT=MOON+"""float3 dir=reflect(-V,N);
float fres=.026+.93*pow(1.-saturate(dot(V,N)),5.);
float hot=pow(saturate(dot(dir,moon)),710.);
float3 sky=min(S,float3(.52,.58,.63))*float3(.067,.091,.133)+float3(.012,.019,.025);
return (sky+hot*float3(3.2,4.1,4.75))*fres*(1.-.95*F.x);"""

def firmament(texture):
    mat,n=graph("M_Crescent")
    mat.set_editor_property("two_sided",True)
    mat.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    d=wire(n("CameraVectorWS",-2200,-310),n("Multiply",-2020,-274,const_b=-1.),"A")
    ray=call(n,-1675,78,4,MOON+"""float3 east=normalize(cross(float3(0,0,1),moon));
float2 uv=float2(dot(D,east),dot(D,cross(moon,east)))/.105;
float r=dot(uv,uv);
return float4(uv,sqrt(saturate(1.-r)),length(moon-D));""",D=d)
    uv=call(n,-1300,240,2,"""return float2(.5+atan2(Q.x,max(.0001,Q.z))*.159155,.5-asin(clamp(Q.y,-.9999,.9999))*.31831);""",Q=ray)
    rock=image(n,-934,220,texture,uv,SC)
    shade=call(n,-511,-270,3,"""float3 sky=lerp(float3(.031,.063,.095),float3(.0019,.006,.018),smoothstep(.0,.64,D.z));
float3 halo=float3(.2,.28,.35)*(.4*exp(-Q.w*5.)+.53*exp(-abs(.098-Q.w)*23.));
float face=dot(Q.xyz,normalize(float3(-.79,.38,-.51)));
float sun=smoothstep(-.025,.055,face)*(.13+.72*saturate(face));
float3 stone=(Albedo+.008)*float3(.91,.99,1.05)*(.34+45.*sun);
return lerp(sky+halo,stone+.026+halo*.39,1.-smoothstep(.1049,.1066,Q.w));""",
               Q=ray,D=d,Albedo=(rock,"RGB"))
    output(shade,P.MP_EMISSIVE_COLOR)
    return save(mat)

def heath():
    m,n=graph("M_SaltHeath")
    pos=n("WorldPosition",-3657,-195)
    uv=call(n,-3197,-665,2,"""float3 p=Pos.xyz*.01;
return p.xy*.316+float2(.127,-.065)*p.z+.062*float2(sin(.7*p.x+.3*p.y),sin(.38*p.x-.67*p.y));""",Pos=pos)
    broad=call(n,-3183,-124,2,"""float3 p=Pos.xyz*.01;
return float2(.116*p.x+.183*p.y+.108*p.z,.189*p.x-.122*p.y-.125*p.z);""",Pos=pos)
    d=sample(n,-2863,733,"Tarnish/lichen",broad,SC)
    mask=call(n,-2035,842,4,"""float3 p=Pos.xyz*.01;
float n=.26*sin(.36*p.x+.44*p.y)+.23*sin(.74*p.y+.21*p.x)+.12*sin(1.12*p.x-.28*p.y);
float beach=1.-smoothstep(.46,2.67,p.z+.5*n+R*1.23);
float mud=smoothstep(.15,.47,abs(n-.56*R));
float turf=smoothstep(.08,.24,R+.21*n);
float salt=1.-smoothstep(.02,.77,p.z+.24*n-.33*R);
return float4(beach,mud,turf,salt);""",Pos=pos,R=(d,"R"))
    layers=[]
    for i,(key,stem,coords) in enumerate((("StingingGrass","grass",uv),("GraveMoss","moss",broad),
                                         ("Washout","mud",uv),("Scree","shale",broad))):
        layers.append([sample(n,-2580+319*i,-820+431*j,key+"/"+stem+ext,coords,sampler)
                       for j,(ext,sampler) in enumerate((("",SC),("-n",SN),("-arm",SM)))])
    def mix(j,y,code):
        return call(n,-701,y,3,"""float3 mix0=lerp(lerp(A,B,M.z),C,M.y);
float3 val=lerp(mix0,D,M.x);
"""+code,M=mask,**{k:(g[j],"RGB") for k,g in zip("ABCD",layers)})
    color=mix(0,-627,"return val*lerp(float3(.71,.68,.61),float3(.22,.26,.24),M.w);")
    normal=mix(1,-72,"return normalize(val*float3(.88,.88,1.));")
    orm=mix(2,554,"return float3(val.x,lerp(.47+.42*val.y,.095+.22*val.y,M.w),.18);")
    output(color,P.MP_BASE_COLOR)
    output(normal,P.MP_NORMAL)
    for k,p in zip("RGB",(P.MP_AMBIENT_OCCLUSION,P.MP_ROUGHNESS,P.MP_SPECULAR)):output(channel(n,orm,k),p)
    return save(m)

def timber(name,wood):
    # The gunwales are a single sheet. Make the inside visible from the deck
    # without changing the lighting on any of the other maps' woodwork.
    m,n=graph(name)
    m.set_editor_property("two_sided",True)
    uv=n("TextureCoordinate",-2210,110)
    pos=n("WorldPosition",-2190,-614)
    color=sample(n,-1730,-431,wood,uv,SC)
    grain=sample(n,-1730,86,wood+"-n",uv,SN)
    packed=sample(n,-1730,584,wood+"-arm",uv,SM)
    wet=call(n,-1060,-318,1,"""float3 p=P.xyz*.01;
float patch=.37*sin(.9*p.x+.54*p.y)+.16*sin(.52*p.x-1.2*p.y+.53*p.z);
float spray=smoothstep(.34,.91,.56+patch+.53*(.55-R));
return saturate(.54*spray+.63*(1.-smoothstep(1.,3.53,p.z)));""",P=pos,R=(packed,"G"))
    tint=call(n,-624,-550,3,"""return C*lerp(float3(.71,.68,.65),float3(.34,.35,.36),W);""",
              C=(color,"RGB"),W=wet)
    orm=call(n,-651,379,3,"""return float3(A.x,lerp(.29+.62*A.y,.105+.32*A.y,W),.24);""",
             A=(packed,"RGB"),W=wet)
    output(tint,P.MP_BASE_COLOR)
    output(grain,P.MP_NORMAL)
    for k,p in zip("RGB",(P.MP_AMBIENT_OCCLUSION,P.MP_ROUGHNESS,P.MP_SPECULAR)):output(channel(n,orm,k),p)
    return save(m)

def assets(load,manifest,transfer,meshes,hdr,project,coast):
    result={}
    for key,v in manifest["island"].items():
        model=result[key]=load(transfer/v["file"],"/Game/Imported/Beacon/"+key,u.StaticMesh)
        if key not in ("SeaMoss","Pall","Bones"):u.DAMapAuthor.use_surface_collision(model)
        for slot in model.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),key)
        L.save_loaded_asset(model,False)
    for key,v in manifest["grass"].items():
        result[key]=load(transfer/v["file"],"/Game/Imported/Beacon/"+key,u.StaticMesh)
        for slot in result[key].get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),key)
    for key in ("WhiteTower","Anchor"):
        u.DAMapAuthor.use_surface_collision(coast[key])
        L.save_loaded_asset(coast[key],False)
    survey_meshes(load,manifest,transfer,meshes,result,"Beacon","BlackIsle","Atlantic")
    moon=load(project.parents[1]/"public"/manifest["moon"]["file"],"/Game/Imported/Beacon/Moon",u.Texture2D)
    ripple=L.load_asset("/Game/Imported/Strand/Ripples/waternormals")
    assert ripple
    boards={"plankdeck":timber("M_MainDeck","WakeOak/weathered"),
            "planksides":timber("M_Bulwark","HoneyOak/beam")}
    return result,(firmament(moon),sea(hdr,ripple,GLINT),heath(),boards)
