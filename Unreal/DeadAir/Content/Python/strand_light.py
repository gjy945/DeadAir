"""Level 48. Matched HDR sunset, wind waves and tide-driven capillary wetting."""
import unreal as u
from surfaces import E,L,P,FOLDER,graph,wire,output,save,ports,grade_source

ST=u.MaterialSamplerType
SC=ST.SAMPLERTYPE_COLOR
SN=ST.SAMPLERTYPE_NORMAL
SM=ST.SAMPLERTYPE_MASKS
HDR=ST.SAMPLERTYPE_LINEAR_COLOR

def call(n,x,y,size,code,**args):
    node=n("Custom",x,y,inputs=ports(*args),code=code,
           output_type=getattr(u.CustomMaterialOutputType,"CMOT_FLOAT"+str(size)))
    for key,value in args.items():
        if isinstance(value,tuple):wire(value[0],node,key,value[1])
        else:wire(value,node,key)
    return node

def channel(n,src,c):
    return wire(src,n("ComponentMask",-261,320+174*"RGB".index(c),r=c=="R",g=c=="G",b=c=="B",a=False))

def image(n,x,y,tex,uv,sampler):
    return wire(uv,n("TextureSample",x,y,texture=tex,sampler_type=sampler),"UVs")

def sample(n,x,y,key,uv,sampler):
    t=L.load_asset(FOLDER+"/"+key)
    if not t:raise RuntimeError("Missing shoreline texture "+key)
    return image(n,x,y,t,uv,sampler)

def dial(n,name,y):
    return n("ScalarParameter",-3440,y,parameter_name=name,default_value=0.)

# Qwantani's sun pixel is (1228,477) on a 2048x1024 spherical panorama.
# The same rotation drives the sky, the reflected image and the heliograph.
ROTATE="""return normalize(float3(-.532*D.x+.8467*D.y,-.8467*D.x-.532*D.y,max(-.002,D.z)));"""

def firmament(skies):
    m,n=graph("M_RedLatitude")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    d=wire(n("CameraVectorWS",-2030,380),n("Multiply",-1810,327,const_b=-1.),"A")
    uv=call(n,-1420,320,3,ROTATE,D=d)
    a=image(n,-1070,20,skies[0],uv,HDR)
    b=image(n,-1070,420,skies[1],uv,HDR)
    light=call(n,-567,-65,3,"""float3 high=A*float3(2.48,2.10,2.02);
float3 veil=B*float3(.86,.67,.59);
float3 sky=min(high+veil,float3(380.,210.,90.));
return lerp(sky,float3(1.51,1.44,1.52)+sky*.047,Haze*.93);""",
               A=(a,"RGB"),B=(b,"RGB"),Haze=dial(n,"Haze",751))
    output(light,P.MP_EMISSIVE_COLOR)
    return save(m)

def littoral():
    m,n=graph("M_Intertidal")
    pos=n("WorldPosition",-3670,-329)
    uv=call(n,-3010,-550,2,"""float3 p=Pos.xyz*.01;
return p.xy*.245+float2(.164,-.093)*p.z+float2(.10*sin(p.y*.32+p.x*.1),.068*sin(p.x*.58));""",Pos=pos)
    upper=call(n,-3044,76,2,"""float3 p=Pos.xyz*.01;
return float2(p.x*.172-p.y*.086+.131*p.z,.139*p.y+.075*p.x-.142*p.z);""",Pos=pos)
    up=wire(n("VertexNormalWS",-3298,1499),n("VertexInterpolator",-2870,1509))
    mud=sample(n,-2370,1200,"Mangrove/leaf",upper,SC)
    broad=sample(n,-2320,-1100,"Wrack/bank",upper,SC)
    mask=call(n,-1680,972,4,"""float3 p=Pos.xyz*.01;
float f=.4*sin(p.x*.136+.083*p.y)+.28*sin(.39*p.y+.2*sin(p.x*.46))+.2*sin(dot(p.xy,float2(.44,.63)));
float rock=max(1.-smoothstep(.51,.91,abs(Up.z)),smoothstep(4.1,9.9,p.z+f*2.4));
float drift=smoothstep(.23,.77,.52+.29*f+1.3*(R-.16));
float wet=1.-smoothstep(-.04,.24,p.z-Tide-.076*f-.19*(R-.24));
// A retreating tide leaves a damp salt line long after the crest passes.
wet=max(wet,.91*(1.-smoothstep(.08,.85,p.z-.12*f-.28*(R-.24))));
float steppe=smoothstep(.65,2.66,p.z+f);
return float4(steppe,drift,rock,wet);""",Pos=pos,Up=up,R=(broad,"R"),Tide=dial(n,"SeaLevel",1180))
    layers=[]
    for idx,(k,stem,coord) in enumerate([("Strand","sand",uv),("Foreshore","tide",upper),
        ("RoseSand","dry",uv),("Littoral","shore",upper),("BasaltReef","reef",uv)]):
        path=k+"/"+stem
        layers.append([sample(n,-2420+idx*332,-762+j*428,path+suffix,coord,kind)
                       for j,(suffix,kind) in enumerate((("",SC),("-n",SN),("-arm",SM)))])
    def mix(j,y,code,**extra):
        return call(n,-670,y,3,"""float3 beach=lerp(lerp(A,B,M.y),lerp(C,D,M.y),M.x);
float3 v=lerp(beach,E,M.z);
"""+code,M=mask,**{k:(grp[j],"RGB") for k,grp in zip("ABCDE",layers)},**extra)
    color=mix(0,-756,"""float dirt=smoothstep(4.,6.,Pos.z*.01)*.51;
return lerp(v,leaf,dirt*(1.-M.z))*lerp(.82,.32,M.w)*lerp(1.,.82,M.z);""",leaf=(mud,"RGB"),Pos=pos)
    # Wet sand still shows grains along cracks. Keep the mirror-like film
    # in hollows only instead of flattening the entire exposed intertidal bed.
    normal=mix(1,-148,"return normalize(float3(v.xy*lerp(.84,.35,M.w),v.z));")
    packed=mix(2,466,"""float film=M.w*smoothstep(.15,.84,.79-v.r*.38+R*.64);
float rough=lerp(.61+.28*v.g,.19+.21*v.g,M.w)-.18*film;
return float3(v.r,clamp(rough,.092,.896),.258+.151*film);""",R=(broad,"G"))
    output(color,P.MP_BASE_COLOR)
    output(normal,P.MP_NORMAL)
    output(channel(n,packed,"R"),P.MP_AMBIENT_OCCLUSION)
    output(channel(n,packed,"G"),P.MP_ROUGHNESS)
    output(channel(n,packed,"B"),P.MP_SPECULAR)
    return save(m)

def outcrop():
    # A world-space projection keeps the basalt grain at the same scale on
    # fractured columns of different heights. Dark laminations follow the bed.
    m,n=graph("M_VolcanicShelf")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    pos=n("WorldPosition",-2521,-180)
    uv=call(n,-2091,-435,2,"""float3 p=Pos.xyz*.01;
return float2(p.x*.157+p.y*.121+.034*p.z,p.z*.214+p.y*.04-.035*p.x)
      +float2(.075*sin(p.y*.54),.071*sin(p.x*.61+p.z*.2));""",Pos=pos)
    a=sample(n,-1532,-720,"BasaltReef/reef",uv,SC)
    normal=sample(n,-1532,-269,"BasaltReef/reef-n",uv,SN)
    arm=sample(n,-1532,174,"BasaltReef/reef-arm",uv,SM)
    weather=call(n,-1012,320,2,"""float3 p=Pos.xyz*.01;
float vein=sin(.61*p.x-.1*p.y+p.z*2.7+.5*sin(p.x*.52+p.y*.66));
return float2(smoothstep(.32,2.84,p.z-.4*vein),vein);""",Pos=pos)
    strata=call(n,-2091,964,2,"return float2(.0068*P.x-.0046*P.y,.0095*P.z+.0021*P.x);",P=pos)
    algae=sample(n,-1511,729,"Wrack/bank",strata,SC)
    crust=sample(n,-1511,1139,"Littoral/shore-n",strata,SN)
    output(call(n,-601,-482,3,"""float salt=smoothstep(.12,.35,W.x)*(1.-smoothstep(.36,.76,W.x));
float3 damp=lerp(float3(.245,.30,.237),float3(.67,.63,.57),W.x);
float3 rock=A*damp*(.84+.57*B.g+.067*W.y);
return rock+salt*smoothstep(.09,.31,B.r)*float3(.069,.064,.051);""",
                A=(a,"RGB"),W=weather,B=(algae,"RGB")),P.MP_BASE_COLOR)
    output(call(n,-626,-83,3,"return normalize(float3(A.xy*.77+B.xy*.36,max(.42,A.z)));",
                A=(normal,"RGB"),B=(crust,"RGB")),P.MP_NORMAL)
    output(arm,P.MP_AMBIENT_OCCLUSION,"R")
    output(call(n,-496,289,1,"return clamp(lerp(.13,.51,W.x)+R*.27+B*.25,.19,.94);",
                R=(arm,"G"),B=(algae,"G"),W=weather),P.MP_ROUGHNESS)
    return save(m)

def sea(sky,ripples,moon_glint=None,name=None,sky_projection=None):
    m,n=graph(name or ("M_LunarSea" if moon_glint else "M_RunningSea"))
    m.set_editor_property("two_sided",True)
    clock=dial(n,"SurfTime",240)
    tide=dial(n,"SeaLevel",537)
    pos=n("WorldPosition",-3577,-292)
    depth=n("TextureCoordinate",-3428,-619,coordinate_index=0)
    haze=dial(n,"Haze",860)
    # Capillary swash breaks up the edge left by the surveyed half-metre
    # grid. Only move the upper 4 cm on the shore, never the channel.
    runup="" if moon_glint else """float beach=1.-smoothstep(.025,.32,abs(Tide-Bed.x));
float surge=sin(dot(p,float2(1.49,.76))+.72*sin(p.y*2.13)+T*1.14);
h+=beach*(.031*surge+.017*sin(3.21*p.x-1.91*p.y+T*1.77));"""
    swell=call(n,-2642,-1138,3,"""float2 p=Pos.xy*.01;
float fade=smoothstep(.0,1.9,Tide-Bed.x);
float a=dot(p,float2(.116,.57))+T*1.071;
float b=dot(p,float2(-.392,.257))+T*.92;
float c=dot(p,float2(.33,1.376))+T*1.602;
float h=(.18*sin(a)+.11*sin(b)+.054*sin(c))*(.19+.81*fade);
"""+runup+"""
return float3(.55*cos(a),1.8*cos(c),(Tide+h)*100.);""",Pos=pos,Bed=depth,Tide=tide,T=clock)
    output(swell,P.MP_WORLD_POSITION_OFFSET)
    a=call(n,-2834,-510,2,"return Pos.xy*.00084+float2(.007,.027)*T;",Pos=pos,T=clock)
    b=call(n,-2810,-91,2,"return float2(-Pos.y,Pos.x)*.00223+float2(-.052,.017)*T;",Pos=pos,T=clock)
    high=image(n,-2475,-485,ripples,a,SN)
    low=image(n,-2475,-66,ripples,b,SN)
    v=n("CameraVectorWS",-2068,-911)
    normal=call(n,-1918,-266,3,"""float2 p=Pos.xy*.01;
float2 d=A.xy*.26+float2(B.y,-B.x)*.16;
d-=float2(.116,.57)*.18*cos(dot(p,float2(.116,.57))+T*1.071);
d-=float2(-.392,.257)*.11*cos(dot(p,float2(-.392,.257))+T*.92);
d-=float2(.33,1.376)*.054*cos(dot(p,float2(.33,1.376))+T*1.602);
return normalize(float3(d*lerp(.74,1.,smoothstep(0.,1.,Tide-Bed.x)),1.));""",
        A=(high,"RGB"),B=(low,"RGB"),T=clock,Pos=pos,Tide=tide,Bed=depth)
    m.set_editor_property("tangent_space_normal",False)
    output(normal,P.MP_NORMAL)
    reflected=call(n,-1484,-800,3,"""float3 R=reflect(-V,N);
return normalize(float3(-.532*R.x+.8467*R.y,-.8467*R.x-.532*R.y,abs(R.z)));""",V=v,N=normal)
    if sky_projection:
        reflected=sky_projection(n,reflected,-1297,-1195)
    panorama=image(n,-1162,-826,sky,reflected,HDR)
    wash="" if moon_glint else """float cap=smoothstep(.01,.22,A.g+B.r+sin(.067*Pos.x-.058*Pos.y+T)*.14);
foam=saturate(foam*(.71+.42*cap)+.24*cap*(1.-smoothstep(.038,.27,h)));"""
    rim=call(n,-1411,454,3,"""float h=max(0.,Pos.z*.01-Bed.x);
float k=sin(Pos.x*.019+Pos.y*.027+T*1.8);
float foam=1.-smoothstep(.016,.171,h+.106*A.r+.08*B.g+.044*k);
foam+=.38*exp(-85.*abs(h-.26-.08*k-.13*A.r));
"""+wash+"""
return float3(saturate(foam),smoothstep(.05,2.85,h),saturate(.099+.081*A.x+.042*B.y+foam*.49));""",
             Pos=pos,Bed=depth,T=clock,A=(high,"RGB"),B=(low,"RGB"))
    sand=sample(n,-1088,853,"Foreshore/tide",a,SC)
    color=call(n,-665,147,3,"""float3 tint=lerp(float3(.021,.108,.115),float3(.004,.026,.039),F.y);
tint=lerp(tint,S*float3(.64,.82,.76),.61*(1.-F.y)*saturate(V.z*2.));
return lerp(tint,float3(.37,.43,.43),F.x);""",V=v,F=rim,S=(sand,"RGB"))
    reflected_color=call(n,-546,-479,3,moon_glint or """// Default Lit already reflects the captured sky. Only add a restrained
// directional sky tint and the narrow solar reflection lost to cube mips.
float fres=.021+.93*pow(1.-saturate(dot(V,N)),5.);
float3 solar=normalize(float3(.37245,.92185,.10713));
float gleam=pow(saturate(dot(reflect(-V,N),solar)),990.);
float3 env=min(S,float3(2.9,2.45,1.82))*float3(.115,.149,.172);
float3 glint=float3(8.2,4.95,1.84)*gleam;
return lerp(env+glint,float3(.049,.063,.087),Haze)*fres*(1.-.91*F.x);""",
        V=v,N=normal,F=rim,S=(panorama,"RGB"),Haze=haze)
    output(reflected_color,P.MP_EMISSIVE_COLOR)
    output(color,P.MP_BASE_COLOR)
    output(channel(n,rim,"B"),P.MP_ROUGHNESS)
    output(n("Constant",-77,628,r=.16),P.MP_SPECULAR)
    return save(m)

def assets(load,manifest,transfer,meshes,skies,project):
    result={}
    for k,data in manifest["littoral"].items():
        model=result[k]=load(transfer/data["file"],"/Game/Imported/Strand/"+k,u.StaticMesh)
        if k in ("BeachRock","SeaStack","GreyCrag","CabinSofa","Coconut","Jetty","Dory","Brolly"):
            u.DAMapAuthor.use_surface_collision(model)
        elif meshes.get_simple_collision_count(model)==0:
            if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:raise RuntimeError(k)
        if k=="SeaStack":
            stone=outcrop()
            for slot in range(len(model.get_editor_property("static_materials"))):model.set_material(slot,stone)
        for slot in model.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),k)
        L.save_loaded_asset(model,False)
    survey_meshes(load,manifest,transfer,meshes,result,"Strand","TidalFlat","SeaSheet")
    r=load(project/"Scans/Swell/waternormals.jpg","/Game/Imported/Strand/Ripples",u.Texture2D)
    r.set_editor_property("srgb",False)
    r.set_editor_property("compression_settings",u.TextureCompressionSettings.TC_NORMALMAP)
    L.save_loaded_asset(r,False)
    return result,(firmament(skies),sea(skies[0],r),littoral())

def survey_meshes(load,manifest,transfer,meshes,result,folder,land,water):
    for k in (land,water):
        model=result[k]=load(transfer/manifest["geometry"][k]["file"],"/Game/Imported/"+folder+"/"+k,u.StaticMesh)
        settings=meshes.get_nanite_settings(model)
        rebuild=settings.get_editor_property("enabled") or settings.get_editor_property("fallback_target")!=u.NaniteFallbackTarget.PERCENT_TRIANGLES
        settings.set_editor_property("fallback_target",u.NaniteFallbackTarget.PERCENT_TRIANGLES)
        settings.set_editor_property("fallback_percent_triangles",1.)
        settings.set_editor_property("fallback_relative_error",0.)
        # The water has animated displacement. Preserve its surveyed primary UV and the
        # original triangulation, independent of the Nanite fallback budget.
        settings.set_editor_property("enabled",False)
        if rebuild:meshes.set_nanite_settings(model,settings,True)
        if k==land:u.DAMapAuthor.use_surface_collision(model)
        L.save_loaded_asset(model,False)
