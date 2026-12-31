"""Photographed surfaces for the cutting and the light at the end of the bore."""
import json
from hashlib import sha256
import unreal as u
from exchange_finish import finish,scan
from strand_light import call, image, SC,SN,SM,HDR
from surfaces import E,L,P,FOLDER,graph,wire,output,save


def begin(name):
    m,n=graph("M_Cutting"+name)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def local(n,y):
    # Once per vertex, in centimetres. Follows a moving car and curved
    # roadway modules alike, without panning the surface across the glass.
    space=u.MaterialPositionTransformSource
    p=wire(n("WorldPosition",-6120,y),n("TransformPosition",-5810,y,
           transform_source_type=space.TRANSFORMPOSSOURCE_WORLD,
           transform_type=space.TRANSFORMPOSSOURCE_INSTANCE))
    return wire(p,n("VertexInterpolator",-5480,y))


def pbr(n,scans,stem,uv,x,y):
    return tuple(image(n,x,y+407*i,scans[stem+name],uv,sampler)
                 for i,(name,sampler) in enumerate((("Color",SC),("NormalDX",SN),("Masks",SM))))


def atlas(n,part,stem,y):
    uv=n("TextureCoordinate",-4050,y)
    layers=[]
    for i,(suffix,sampler) in enumerate((("color",SC),("normal",SN),("orm",HDR))):
        path=f"/Game/Imported/Highway/{part}/{part}/Textures/{stem}_{suffix}"
        tex=L.load_asset(path)
        if not tex:raise RuntimeError("Missing road kit layer "+path)
        layers.append(image(n,-3290,y+405*i,tex,uv,sampler))
    return layers


def pavement(scans,bore=False):
    m,n=begin("Bore" if bore else "Course")
    p=n("WorldPosition",-6120,-1822)
    axis=local(n,-883)
    grain=call(n,-4750,-2091,2,"return float2(P.x*.96+P.y*.28,-P.x*.28+P.y*.96)/200.;",P=p)
    potholes=call(n,-4750,-523,2,"return float2(P.x-.11*P.y,P.y+.11*P.x)/220.;",P=p)
    runoff=call(n,-3906,2323,2,"return P.xy/float2(1358.,790.);",P=p)
    base,normal,mix=pbr(n,scans,"Blacktop",grain,-3188,-2450)
    rut,stone,packed=pbr(n,scans,"Pits",potholes,-3160,-1082)
    water=scan(n,"PoolPlaster/damp",runoff,2132)
    if bore:
        paint,bump,arm=atlas(n,"Liner","road_asphalt",528)
    else:
        paint,bump,arm=atlas(n,"RoadBed","scramble0",528)
    # The atlas owns the lane markings. A second 4K scan breaks up worn
    # patches and standing water at a different scale to the aggregate.
    marks=call(n,-1957,-660,4,"""
float x=abs(L.x);
float tire=abs(abs(frac((x+205.)/410.)-.5)*410.-82.);
float wheel=1.-smoothstep(12.,28.,tire);
float low=1.-smoothstep(.014,.37,Macro.r);
float coarse=saturate(.95-Mask.r+.86*Pits.r-.44*Stone.r);
float damage=smoothstep(.23,.86,1.04*low+.54*coarse-.33*wheel);
float stripes=smoothstep(.125,.43,max(Line.g,Line.r));
float edge=smoothstep(492.,681.,x);
float basin=1.-smoothstep(.138,.288,Macro.g+Stone.r*.28-.054*wheel-.037*edge);
float wet=saturate((basin*.8+.16*edge+.17*wheel+.04)*"""+(".45" if bore else "1.")+""");
return float4(wheel,damage,stripes,wet);
""",L=axis,Macro=(water,"RGB"),Stone=(rut,"RGB"),Mask=(mix,"RGB"),Pits=(packed,"RGB"),Line=(paint,"RGB"))
    coat=call(n,-1338,-1776,4,"""
float3 grain=lerp(Base,Scar*.89,T.y*.78);
float3 road=lerp(grain,Base,.22)*(.72+.63*Line.g);
float chroma=dot(road,float3(.27,.61,.12));
road=lerp(road,float3(.97,1.,1.03)*chroma,.37);
float3 paint=Line*(.75+.62*grain.r);
float3 hue=lerp(road,paint,T.z*(.98-.13*T.y));
float rough=lerp(B.g,S.g,.55*T.y);
rough=lerp(.39+.52*rough,.41+.21*A.g,T.z);
rough=clamp(rough-.16*T.x,.28,.90);
float wet=smoothstep(.095,.94,T.w);
return float4(hue*(1.-.45*wet)*(1.-.126*T.x),lerp(rough,.115+.083*B.g,wet));
""",T=marks,Base=(base,"RGB"),Scar=(rut,"RGB"),Line=(paint,"RGB"),B=(mix,"RGB"),S=(packed,"RGB"),A=(arm,"RGB"))
    relief=call(n,-1190,-169,3,"""
float2 D=lerp(G.xy,H.xy,T.y*.66)*.80+N.xy*.29;
return normalize(float3(D*(1.-.83*T.w),1.));
""",T=marks,G=(normal,"RGB"),H=(stone,"RGB"),N=(bump,"RGB"))
    ao=call(n,-1264,785,1,"return .29+.71*A*lerp(B,C,T.y*.64);",A=(arm,"R"),B=(mix,"R"),C=(packed,"R"),T=marks)
    return finish(m,n,coat,relief,ao,.46)


def wall(scans,bridge=False):
    m,n=begin("Beam" if bridge else "Lining")
    p=n("WorldPosition",-5877,-1199)
    face=wire(n("VertexNormalWS",-5673,-351),n("VertexInterpolator",-5021,-351))
    pos=call(n,-4442,-1171,2,"""
float2 vertical=float2(P.x+P.y,-P.z);
return abs(N.z)>.7 ? P.xy : vertical;
""",P=p,N=face)
    uv=call(n,-3868,-1682,2,"return Q/400.;",Q=pos)
    patch=call(n,-3833,-12,2,"return Q/float2(224.,233.)+float2(.157,.41);",Q=pos)
    wide=call(n,-3857,1586,2,"return Q/float2(992.,1681.);",Q=pos)
    board,bump,arm=pbr(n,scans,"Shutter",uv,-3144,-1717)
    moss,crust,mix=pbr(n,scans,"Runoff",patch,-3150,-165)
    tide=scan(n,"PoolPlaster/damp",wide,1577)
    weather=call(n,-1860,-174,3,"""
float drip=1.-smoothstep(.15,.31,Dirt.r+.051*TextureGrain.g);
float edge=1.-smoothstep(3.,105.,P.z+164.*TextureGrain.g-53.*drip);
float vertical=1.-smoothstep(.1,.47,abs(N.z));
float rain=saturate(.24*drip+edge*.52+.25*vertical-.47*TextureGrain.g);
float strip=1.-smoothstep(2.,4.,abs(P.z-112.));
return float3(rain,edge,strip*vertical);
""",P=p,N=face,Dirt=(tide,"RGB"),TextureGrain=(moss,"RGB"))
    coat=call(n,-1228,-1000,4,"""
float seam=abs(frac((P.x+P.y)/600.+.25)-.5)*600.;
float joint=(1.-smoothstep(.7,1.36+fwidth(seam),seam))*.56;
float3 pale=Base*float3(.74,.79,.81);
float3 runoff=Patch*float3(.88,.855,.756);
float3 layer=lerp(pale,runoff,saturate(.14+.80*T.x));
float trim="""+("0." if bridge else "T.z*smoothstep(.05,.29,Patch.g)")+""";
layer=lerp(layer,float3(.35,.276,.142),trim*.62);
float rough=clamp(.34+.55*lerp(B.g,S.g,T.x)-.24*T.y,.24,.95);
return float4(layer*(1.-joint)*(1.-.47*T.y-.21*T.x),rough);
""",T=weather,P=p,Base=(board,"RGB"),Patch=(moss,"RGB"),B=(arm,"RGB"),S=(mix,"RGB"))
    normal=call(n,-1167,-42,3,"return normalize(float3(B.xy*.74+C.xy*(.19+T.x*.65),1.));",
                B=(bump,"RGB"),C=(crust,"RGB"),T=weather)
    ao=call(n,-1171,538,1,"return .24+.76*lerp(B,C,T.x);",B=(arm,"R"),C=(mix,"R"),T=weather)
    return finish(m,n,coat,normal,ao,.41)


def vault(scans,panels=False):
    m,n=begin("Panels" if panels else "Shell")
    base,bump,packed=atlas(n,"Liner","wall_panels" if panels else "tunnel_concrete",-1593)
    point=n("WorldPosition",-5647,303)
    uv=call(n,-4101,264,2,"return float2(P.y+.24*P.x,P.x-.87*P.z)/float2(244.,298.);",P=point)
    broad=call(n,-4111,1760,2,"return float2(P.y-.715*P.x,-P.z)/float2(632.,993.);",P=point)
    stain,normal,arm=pbr(n,scans,"Runoff",uv,-3134,96)
    salt=scan(n,"PoolPlaster/damp",broad,1760)
    rain=call(n,-2033,-616,2,"""
float streak=1.-smoothstep(.13,.28,D.r+.09*S.g);
float foot=1.-smoothstep(8.,74.,P.z+31.*S.g);
float seam=1.-smoothstep(.37,.57,abs(frac((P.y+.18*P.x)/634.)-.5));
return saturate(float2(streak*.43*seam+foot*.59,.16+.59*foot+.42*streak));
""",P=point,D=(salt,"RGB"),S=(stain,"RGB"))
    coat=call(n,-1192,-1513,4,"""
float3 channel=B*lerp(float3(.91,.93,.90),.22+.79*S,W.y*.66);
float rough=clamp(.32+.54*lerp(M.g,N.g,.2)-.39*W.x,.21,.89);
return float4(channel*(1.-.24*W.x),rough);
""",W=rain,B=(base,"RGB"),S=(stain,"RGB"),M=(packed,"RGB"),N=(arm,"RGB"))
    relief=call(n,-1260,-326,3,"return normalize(float3(B.xy*.91+N.xy*(.19+.45*W.x),1.));",
                W=rain,B=(bump,"RGB"),N=(normal,"RGB"))
    ao=call(n,-1220,319,1,"return .18+.82*M*(.62+.38*N);",M=(packed,"R"),N=(arm,"R"))
    return finish(m,n,coat,relief,ao,.43)


def drop_maps(project,repair):
    root=project/"Scans/Windscreen"
    group=FOLDER+"/Windscreen"
    book=json.loads((root/"sources.json").read_text(encoding="utf8"))
    out={}
    for file,record in book.items():
        original=root/file
        key=original.stem
        digest=sha256(original.read_bytes()).hexdigest()
        if digest!=record["sha256"]:raise RuntimeError("Changed glass map "+key)
        path=group+"/"+key
        tex=L.load_asset(path) if L.does_asset_exist(path) else None
        kind=(u.TextureCompressionSettings.TC_NORMALMAP if key=="DropNormalDX" else u.TextureCompressionSettings.TC_MASKS)
        if repair and (not tex or L.get_metadata_tag(tex,"Droplets")!=digest):
            task=u.AssetImportTask()
            for k,v in dict(filename=str(original),destination_path=group,replace_existing=True,automated=True,save=True).items():
                task.set_editor_property(k,v)
            u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
            tex=L.load_asset(path)
            if not tex:raise RuntimeError("Failed to load "+path)
            tex.set_editor_property("compression_settings",kind)
            tex.set_editor_property("srgb",False)
            tex.set_editor_property("flip_green_channel",False)
            L.set_metadata_tag(tex,"Droplets",digest)
            L.save_loaded_asset(tex,False)
        if (not tex or L.get_metadata_tag(tex,"Droplets")!=digest or tex.get_editor_property("srgb")
                or tex.get_editor_property("flip_green_channel") or tex.get_editor_property("compression_settings")!=kind):
            raise RuntimeError("Incorrect glass channel "+key)
        out[key]=tex
    return out


def glass(scans):
    # The projected arc uses the real hinge in the car model. The wiper
    # moves from the far side towards the driver and then returns. Keep
    # a bead of water at the swept edge, even after the blade drops.
    m,n=graph("M_CuttingGlass")
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("two_sided",True)
    m.set_editor_property("translucency_lighting_mode",u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    loc=n("LocalPosition",-5400,-1240)
    press=n("ScalarParameter",-4154,-1079,parameter_name="Wet",default_value=0.)
    sweep=n("ScalarParameter",-4154,-582,parameter_name="Blade",default_value=0.)
    damp=n("ScalarParameter",-4154,-169,parameter_name="Rain",default_value=0.)
    pos=call(n,-4679,-1805,2,"""
// This pane falls only 24 cm over a metre of run. Use the sloping
// length for V, never height, even at the shallow angle over the driver.
return float2(-P.x,.96*P.y-.29*(P.z*1.23-108.24));
""",P=loc)
    uv=call(n,-3651,-1899,2,"return Q/55.+float2(.27,.18);",Q=pos)
    large=call(n,-3651,481,2,"return Q/143.+float2(.85,.27);",Q=pos)
    small=image(n,-2921,-1788,scans["DropOpacity"],uv,SM)
    smalln=image(n,-2921,-1389,scans["DropNormalDX"],uv,SN)
    big=image(n,-2921,480,scans["DropOpacity"],large,SM)
    bign=image(n,-2921,910,scans["DropNormalDX"],large,SN)
    arc=call(n,-2881,-548,3,"""
// Project onto the physical wiper plane. Positive blade travel is
// towards the driver (-forward, +up) with a 0.2:0.98 hinge tilt.
float2 ray=float2(65.1-P.x,.98*(142.7-P.y)+.2*(P.z*1.23-108.24));
float r=length(ray);
float dir=atan2(ray.y,ray.x);
float a=Blade>.5 ? sin(Blade*3.14159265)*1.32 : 1.32;
float edge=(1.-smoothstep(121.,123.5,r))*smoothstep(4.,8.,r);
float sector=smoothstep(-.05,.04,dir)*(1.-smoothstep(a-.036,a+.01,dir));
float front=smoothstep(21.,31.,P.y);
float wipe=edge*sector*front*float(Blade>0. || Wet<=0.);
float rim=(1.-smoothstep(.018,.05,abs(a-dir)))*front*edge;
float splash=Wet*(1.-wipe*.963);
float drops=Rain*(1.-wipe*(Blade>0.?.93:.36));
return float3(splash,drops,saturate(rim*(Wet+Rain)));
""",P=loc,Blade=sweep,Wet=press,Rain=damp)
    coat=call(n,-1667,-1656,3,"""
float pearls=saturate(D*Q.y+S*(Q.x+.57*Q.y)+Q.z*.29);
return float3(clamp(.028+.1*Q.x+.033*Q.y+pearls*.57,.025,.69),
    lerp(.274,.083,pearls),saturate(pearls+.083*Q.x));
""",S=(big,"R"),D=(small,"R"),Q=arc)
    relief=call(n,-1432,487,3,"return normalize(float3(B.xy*Q.x*.86+N.xy*Q.y*.83,1.));",
            B=(bign,"RGB"),N=(smalln,"RGB"),Q=arc)
    tint=call(n,-849,-653,3,"return lerp(float3(.031,.052,.061),float3(.092,.125,.154),S.b);",S=coat)
    output(tint,P.MP_BASE_COLOR)
    output(wire(coat,n("ComponentMask",-683,-1362,r=True,g=False,b=False,a=False)),P.MP_OPACITY)
    output(wire(coat,n("ComponentMask",-678,-1036,r=False,g=True,b=False,a=False)),P.MP_ROUGHNESS)
    output(n("Constant",-472,547,r=.46),P.MP_SPECULAR)
    output(relief,P.MP_NORMAL)
    return save(m)


def hardware(rail):
    m,n=begin("Barrier" if rail else "Stud")
    base,bump,orm=atlas(n,"WBeam" if rail else "RoadPin","guardrail" if rail else "road_stud",-1277)
    p=n("WorldPosition",-3822,70)
    uv=call(n,-3011,824,2,"return float2(P.x+.3*P.y,-P.z+.305*P.y)/342.;",P=p)
    tarnish=scan(n,"Oxide/flaking",uv,938)
    coat=call(n,-1472,-1545,4,"""
float gray=dot(B,float3(.27,.61,.12));
float film=1.-smoothstep(.049,.38,Ox.r);
float footing=1.-smoothstep(4.,55.,P.z);
float3 galvanized=lerp(B,gray*float3(.83,.91,1.),.37);
float3 patina=lerp(galvanized,Ox*.53,saturate(.18*footing+.15*film));
return float4(patina,clamp(.087+.58*M.g+.22*film,.18,.75));
""",B=(base,"RGB"),M=(orm,"RGB"),Ox=(tarnish,"RGB"),P=p)
    ao=call(n,-1414,-405,1,"return .15+.85*M;",M=(orm,"R"))
    metal=call(n,-1436,54,1,"return saturate(.29+.54*M);",M=(orm,"B"))
    output(metal,P.MP_METALLIC)
    return finish(m,n,coat,bump,ao,.57)


def build(scans):
    for flag in (False,True):
        pavement(scans,flag)
        wall(scans,flag)
        hardware(flag)
        vault(scans,flag)
    glass(scans)
