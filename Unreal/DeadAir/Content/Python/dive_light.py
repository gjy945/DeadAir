"""Dark water over a surveyed reef. Two-sided return through the wave normals."""
import unreal as u
from surfaces import bind_skin,L,P,graph,output,save,grade_source
from strand_light import SC,SN,SM,HDR,call,image,sample,channel,sea,survey_meshes

def squall_ray(n,rotated,x,y):
    # Share the full cloud bank projection between view and reflected ray.
    return call(n,x,y,3,"""return normalize(float3(D.xy,max(0.,D.z)*1.23+.135));""",D=rotated)

def squall(hdr):
    m,n=graph("M_YardSquallLine")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    eye=n("CameraVectorWS",-2210,284)
    rotated=call(n,-1921,-123,3,"""return float3(.532*V.x-.8467*V.y,.8467*V.x+.532*V.y,-V.z);""",V=eye)
    c=image(n,-1270,-118,hdr,squall_ray(n,rotated,-1580,-112),HDR)
    out=call(n,-765,-121,3,"""float3 clouds=pow(max(C,.001),1.39)*float3(.86,1.03,1.19);
float spray=exp(-17.*max(0.,-V.z));
return lerp(clouds,float3(1.93,2.48,3.14)+.17*clouds,spray);""",C=(c,"RGB"),V=eye)
    output(out,P.MP_EMISSIVE_COLOR)
    return save(m)

RETURN="""float c=dot(V,N);
float facing=saturate(abs(c));
float sheen=.038+.92*pow(1.-facing,5.);
float3 sky=min(S,float3(5.,5.,5.))*float3(.19,.32,.37);
float sharp=pow(saturate(dot(reflect(-V,N),normalize(float3(.45,-.71,.54)))),615.);
float3 light=lerp(sky,float3(.17,.29,.33),.11)*sheen+sharp*float3(4.8,4.5,3.1);
float window=smoothstep(.54,.76,-c);
float3 below=float3(.005,.028,.046)+window*(.18+sky)*float3(.25,.67,.74);
return lerp(light,below,1.-smoothstep(-.25,.02,V.z))*(1.-.63*F.x);"""

HULLS=(("Bow","shipwreck_bow_lod0"),("BellCab","submersible_lod0"),("SeaArch","cave_entrance_lod0"))

def refracted(n,pos,albedo):
    # Two projections of the offshore normal scan meet along moving folds.
    # Modulate reflected light only. The underside of the wreck stays dark.
    waves=L.load_asset("/Game/Imported/Strand/Ripples/waternormals")
    clock=n("Time",-3420,1480)
    uv1=call(n,-2870,1420,2,"return (Pos.xy+float2(.29,-.36)*Pos.z)*.00147+float2(.012,-.008)*T;",Pos=pos,T=clock)
    uv2=call(n,-2870,1760,2,"return (float2(-Pos.y,Pos.x)+float2(.36,.29)*Pos.z)*.00213+float2(.019,.007)*T;",Pos=pos,T=clock)
    a=image(n,-2450,1370,waves,uv1,SN)
    b=image(n,-2450,1740,waves,uv2,SN)
    focus=call(n,-1700,1390,1,"""float2 slope=A.xy+.72*float2(B.y,-B.x);
float ridge=1.-smoothstep(.009,.118,abs(slope.x+.39*slope.y));
float depth=max(0.,-Pos.z*.01);
float shallow=smoothstep(.05,.94,depth)*exp(-.081*depth);
return shallow*(ridge*ridge*(.56+.27*B.x)-.082);""",Pos=pos,A=(a,"RGB"),B=(b,"RGB"))
    return call(n,-280,-1024,3,"return C*(1.+F*float3(.57,.89,1.));",C=albedo,F=focus)

def seabed():
    m,n=graph("M_AbyssalFan")
    pos=n("WorldPosition",-3267,116)
    uv=call(n,-2731,-914,2,"""float3 p=Pos*.01;
return p.xy*.28+float2(.131,-.165)*p.z+.051*float2(sin(.73*p.y),cos(.42*p.x));""",Pos=pos)
    plane=call(n,-2751,203,2,"return Pos.xy*.00143+float2(.002,.00063)*Pos.z;",Pos=pos)
    mud=sample(n,-2350,902,"Washout/mud",plane,SC)
    blend=call(n,-1467,1030,1,"""float3 p=Pos*.01;
float riffle=.09*cos(.45*p.x-.22*p.y)+.07*sin(p.z*1.5+p.y*.21);
return smoothstep(.08,.29,D+riffle-.24*smoothstep(-5.,1.,p.z));""",D=(mud,"R"),Pos=pos)
    def layer(y,suffix,kind,code):
        a=sample(n,-2355,y,"BasaltReef/reef"+suffix,uv,kind)
        b=sample(n,-1960,y+180,"Foreshore/tide"+suffix,plane,kind)
        return call(n,-1075,y,3,"float3 C=lerp(A,B,F);"+code,A=(a,"RGB"),B=(b,"RGB"),F=blend,Pos=pos)
    sand=layer(-860,"",SC,"return C*lerp(float3(.26,.47,.53),float3(.57,.63,.61),smoothstep(-630.,50.,Pos.z));")
    output(refracted(n,pos,sand),P.MP_BASE_COLOR)
    output(layer(-365,"-n",SN,"return normalize(C*float3(.85,.85,1.));"),P.MP_NORMAL)
    mask=layer(185,"-arm",SM,"return float3(C.x,.22+.48*C.y,.18);")
    for k,p in zip("RGB",(P.MP_AMBIENT_OCCLUSION,P.MP_ROUGHNESS,P.MP_SPECULAR)):output(channel(n,mask,k),p)
    return save(m)

def bubble():
    # Only the front of the pressure dome is visible. Drawing its rear
    # triangles over the front produces hard facets when the floodlight turns.
    m,n=graph("M_ObservationDome")
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("two_sided",False)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    m.set_editor_property("screen_space_reflections",True)
    pos=n("WorldPosition",-1973,160)
    uv=call(n,-1693,149,2,"return float2(Pos.x+.39*Pos.y,Pos.z+.21*Pos.y)*.0056;",Pos=pos)
    film=sample(n,-1280,210,"Tarnish/lichen",uv,SC)
    rim=n("Fresnel",-987,420,exponent=3.,base_reflect_fraction=.032)
    output(n("Constant3Vector",-581,-210,constant=u.LinearColor(.023,.085,.098,1)),P.MP_BASE_COLOR)
    output(call(n,-595,120,1,"return clamp(.17+.48*F+.44*D,.18,.76);",F=rim,D=(film,"G")),P.MP_OPACITY)
    output(call(n,-595,453,1,"return .081+.37*D;",D=(film,"G")),P.MP_ROUGHNESS)
    output(n("Constant",-599,671,r=.32),P.MP_SPECULAR)
    return save(m)

def assets(load,manifest,transfer,meshes,hdr):
    result={}
    for key,v in manifest["submerged"].items():
        model=result[key]=load(transfer/v["file"],"/Game/Imported/Diving/"+key,u.StaticMesh)
        u.DAMapAuthor.use_surface_collision(model)
        for slot in model.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),key)
        L.save_loaded_asset(model,False)
    survey_meshes(load,manifest,transfer,meshes,result,"Diving","OceanFloor","HighWater")
    ripple=L.load_asset("/Game/Imported/Strand/Ripples/waternormals")
    paint={k:weathered(k,stem) for k,stem in HULLS}
    paint["Acrylic"]=bubble()
    return result,(squall(hdr),sea(hdr,ripple,RETURN,"M_SoundingSea",squall_ray),seabed(),damp(),paint)

def damp():
    # Use both measured carpet sets at physical scale. Staining collects
    # along the sill, with a broken edge where it wicks through the pile.
    m,n=graph("M_TideMark")
    pos=n("WorldPosition",-2610,70)
    uv=call(n,-2250,-360,2,"return Pos.zy*.0041;",Pos=pos)
    wide=call(n,-2250,495,2,"return Pos.yz*.00187;",Pos=pos)
    wool=sample(n,-1823,-811,"Pile/Carpet015_2K-JPG_Color",uv,SC)
    pad=sample(n,-1823,-436,"Pile/Carpet015_2K-JPG_NormalGL",uv,SN)
    leak=sample(n,-1834,40,"Wear/dirty_carpet",wide,SC)
    fluff=sample(n,-1834,387,"Wear/dirty_carpet-n",wide,SN)
    fibers=sample(n,-1800,795,"Wear/dirty_carpet-arm",wide,SM)
    edge=sample(n,-1845,1190,"Tarnish/lichen",wide,SC)
    wet=call(n,-1206,670,1,"""float w=abs(Pos.y-14.);
float pooling=Pos.z-464.+.43*w+14.*sin(.039*Pos.y)+128.*(Stain-.2);
float doorway=1.-smoothstep(5.,184.,pooling+94.*(R-.19));
float sill=(1.-smoothstep(5.,62.,356.-abs(Pos.y)+97.*(R-.18)))*.63;
return max(doorway,sill);""",Pos=pos,Stain=(leak,"R"),R=(edge,"G"))
    output(call(n,-597,-784,3,"""float3 dye=A*float3(.37,.51,.56);
return lerp(dye,.45*B,.46)*lerp(1.,.29,W)*(.63+.62*B.r);""",A=(wool,"RGB"),B=(leak,"RGB"),W=wet),P.MP_BASE_COLOR)
    output(call(n,-597,-300,3,"return normalize(float3((A.xy+B.xy*.4)*(1.-.61*W),1.));",
                A=(pad,"RGB"),B=(fluff,"RGB"),W=wet),P.MP_NORMAL)
    output(call(n,-558,200,1,"return lerp(.72+.19*R,.105+.26*R,W);",W=wet,R=(fibers,"G")),P.MP_ROUGHNESS)
    output(fibers,P.MP_AMBIENT_OCCLUSION,"R")
    return save(m)

def weathered(key,stem):
    # Keep the hull's painted seams and the strata of the arch. Sample the
    # second scan in world metres so small scratches don't stretch with the
    # UV island, even along the inside of the arch.
    m,n=graph("M_Waterlogged"+key)
    m.set_editor_property("two_sided",True)
    cave=key=="SeaArch"
    uv=n("TextureCoordinate",-3300,-680,coordinate_index=0)
    pos=n("WorldPosition",-3300,483)
    fine=call(n,-2820,134,2,"""float3 p=Pos*.01;
return float2(p.y*.33+p.x*.23-.111*p.z,p.z*.31+.19*p.x-.15*p.y)*Factor;""",
              Pos=pos,Factor=n("Constant",-3266,771,r=.93 if cave else 1.11 if key=="Bow" else 1.73))
    long=call(n,-2820,810,2,"return float2(Pos.x+Pos.y*.43,Pos.z*1.8-.61*Pos.x)*.00154;",Pos=pos)
    original=[]
    for i,(tail,t) in enumerate((("color",SC),("normal",SN))):
        tex=L.load_asset(f"/Game/Imported/Diving/{key}/{key}/Textures/{stem}_{tail}")
        if not tex:raise RuntimeError(f"Missing {key} {tail}")
        original.append(image(n,-2397,-964+431*i,tex,uv,t))
    path="Fault/rock_face_03" if cave else "Oxide/flaking"
    d=sample(n,-2018,-650,path,fine,SC)
    nd=sample(n,-2020,-150,path+"-n",fine,SN)
    packed=sample(n,-2033,328,path+"-arm",fine,SM)
    broad=sample(n,-1976,842,"Tarnish/lichen",long,SC)
    wear=call(n,-1290,211,1,"""float s=.45*P.g+.27*P.r+.28*B.r;
return 1.-smoothstep(.399,.59,s);""",P=(packed,"RGB"),B=(broad,"RGB"))
    blend="""float3 tint=float3(.32,.38,.36)+2.1*D;
return (.49*A*tint+.31*D)*lerp(.59,1.23,B.g);""" if cave else """float3 paint=A*(.63+.59*D)*float3(.94,.86,.74);
float3 rust=D*float3(.46,.33,.26);
float edge=smoothstep(.35,.83,W);
float3 patina=lerp(float3(.62,.74,.66),float3(.98,.94,.86),saturate(B.g*3.7));
return lerp(paint*patina,rust,.08+.81*edge)*(.76+.94*B.g);"""
    coating=call(n,-653,-781,3,blend,A=(original[0],"RGB"),D=(d,"RGB"),B=(broad,"RGB"),W=wear)
    output(refracted(n,pos,coating) if key=="Bow" else coating,P.MP_BASE_COLOR)
    output(call(n,-647,-283,3,"return normalize(float3(A.xy+B.xy*(.56+.46*W),max(.32,A.z)));",
                A=(original[1],"RGB"),B=(nd,"RGB"),W=wear),P.MP_NORMAL)
    output(call(n,-652,198,1,"return clamp(.136+.47*R+.19*W,.205,.79);",R=(packed,"G"),W=wear),P.MP_ROUGHNESS)
    output(packed,P.MP_AMBIENT_OCCLUSION,"R")
    output(n("Constant",-570,548,r=.21 if cave else .29),P.MP_SPECULAR)
    if not cave:output(call(n,-551,760,1,"return .39-.31*W;",W=wear),P.MP_METALLIC)
    return save(m)

def eel(mesh):
    # The specimen has one photographic atlas. Recover roughness differences
    # from the wet highlights already visible on it, with no self illumination.
    from surfaces import E
    m,n=graph("M_Branchial")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_SKELETAL_MESH)
    tex=L.load_asset("/Game/Imported/Creatures/Agnathan/Agnathan/Textures/Image_0")
    uv=n("TextureCoordinate",-2400,-480,coordinate_index=0)
    color=image(n,-1850,-471,tex,uv,SC)
    output(call(n,-1047,-428,3,"return min(C*float3(.94,1.08,1.04)+.009,.76);",C=(color,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-969,118,1,"return lerp(.57,.26,smoothstep(.014,.38,C));",C=(color,"G")),P.MP_ROUGHNESS)
    output(n("Constant",-591,349,r=.34),P.MP_SPECULAR)
    slots=list(mesh.get_editor_property("materials"))
    slots[0].set_editor_property("material_interface",save(m))
    bind_skin(mesh,slots)
