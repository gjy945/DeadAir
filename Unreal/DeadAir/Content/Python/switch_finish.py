"""Level 3. Fired brick and three distinct walking surfaces, projected in cm."""
import unreal as u
from exchange_finish import scan,finish
from strand_light import call,image,SC,SN,SM
from surfaces import E,P,graph,wire,output


def begin(key):
    m,n=graph("M_Switch"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def photos(n,scans,stem,uv):
    return tuple(image(n,-2410,-1480+i*446,scans[stem+label],uv,kind)
                 for i,(label,kind) in enumerate((("Color",SC),("NormalDX",SN),("Masks",SM))))


def shell(scans,brick):
    m,n=begin("Brick" if brick else "Concrete")
    p=n("WorldPosition",-4760,-945)
    face=wire(n("VertexNormalWS",-4620,-454),n("VertexInterpolator",-4160,-454))
    # Use constant course height across the doorway, end caps and the narrow
    # firewall. The darkened sill follows the flood, not the individual boxes.
    uv=call(n,-3564,-1465,2,"""
float2 side=float2(P.x+P.y,-P.z);
return (abs(N.z)>.75 ? P.xy : side)/"""+("300.;" if brick else "336.;"),P=p,N=face)
    longuv=call(n,-3554,35,2,"""
return float2(P.x+P.y+.08*P.z,-P.z+.06*P.x)/float2(612.,1020.);""",P=p)
    cap=call(n,-3554,562,2,"return float2(P.x+P.y,-P.z)/241.;",P=p)
    if brick:
        albedo,bump,arm=photos(n,scans,"Fired",uv)
    else:
        albedo,bump,arm=[scan(n,"Poured/concrete"+suffix,uv,-1414+438*i,mode)
                         for i,(suffix,mode) in enumerate((("",SC),("-n",SN),("-arm",SM)))]
    water=scan(n,"PoolPlaster/damp",longuv,95)
    scale=scan(n,"Oxide/flaking",cap,561)
    paint=image(n,-2420,1005,scans["WearColor"],cap,SC)
    coat=call(n,-1236,-896,4,("""
float grey=dot(Base,float3(.27,.61,.12));
float3 shell=lerp(Base,float3(.91,.895,.83)*grey,.36)*.93;
float laitance=smoothstep(.035,.265,Scale.g+.063*Rough.r);
shell=lerp(shell,float3(.56,.53,.44)*(.33+grey),laitance*.33);
""" if brick else """
float grey=dot(Base,float3(.27,.61,.12));
float3 shell=lerp(Base,float3(.87,.90,.87)*grey,.47)*1.07;
""")+"""
float horizontal=1.-smoothstep(.11,.45,abs(N.z));
float drip=1.-smoothstep(.095,.45,Water.r);
float wash=1.-smoothstep(13.,89.,P.z+121.*Water.r-57.);
float end=1.-smoothstep(23.,98.,abs(P.z-793.));
float bay=1.-smoothstep(116.,118.,P.z);
float trim=1.-smoothstep(2.7,3.65,abs(P.z-123.));
float toil=saturate(.79+Paint.g*1.3-Scale.r*.67);
float3 pigment=lerp(float3(.087,.138,.127),float3(.47,.305,.106),trim);
float strength=horizontal*saturate(bay+trim)*toil;
shell=lerp(shell,pigment*(.425+1.8*grey),strength*.79);
shell*=1.-.34*wash-.13*drip-.17*end;
return float4(shell,clamp(.42+.5*Rough.g-.14*wash-.13*strength,.32,.94));
""",P=p,N=face,Base=(albedo,"RGB"),Rough=(arm,"RGB"),Water=(water,"RGB"),
              Paint=(paint,"RGB"),Scale=(scale,"RGB"))
    relief=call(n,-1220,42,3,"return normalize(float3(B.xy*.83,max(.54,B.z)));",B=(bump,"RGB"))
    ao=call(n,-1230,520,1,"return .21+.79*A;",A=(arm,"R"))
    return finish(m,n,coat,relief,ao,.4)


def floor(scans):
    m,n=begin("Floor")
    p=n("WorldPosition",-4142,-114)
    uv=call(n,-3314,-1011,2,"return P.xy/500.;",P=p)
    wide=call(n,-3314,432,2,"return float2(P.x+.34*P.y,P.y-.34*P.x)/948.;",P=p)
    worn=call(n,-3314,1053,2,"return P.xy/200.;",P=p)
    base,bump,arm=photos(n,scans,"Bedding",uv)
    paint=image(n,-2400,-148,scans["WearColor"],worn,SC)
    runoff=scan(n,"PoolPlaster/damp",wide,381)
    cement=scan(n,"BayFloor/concrete_floor_worn_02",wide,951)
    # Leave cold, sharp highlights by the low vent. Under each transformer
    # there is an oil shadow in the slab and the remains of a service line.
    wear=call(n,-1618,-31,3,"""
float2 west=abs(P.xy-float2(1950.,1615.))-float2(352.,400.);
float2 east=abs(P.xy-float2(3720.,1805.))-float2(345.,394.);
float d=min(max(west.x,west.y),max(east.x,east.y));
float2 hatch=abs(P.xy-float2(2760.,3080.))-float2(292.,196.);
float w=max(hatch.x,hatch.y);
float drip=saturate(1.13-Water.r*2.13);
float wet=1.-smoothstep(7.,255.,w+126.*M.g+98.*Patina.g-186.*drip);
float oil=(1.-smoothstep(0.,133.,d+260.*Patina.g-73.*drip))*.75;
float edge=(1.-smoothstep(3.5,4.55,abs(d-31.)))*smoothstep(.015,.112,Patina.g)*smoothstep(.2,.79,M.r);
return float3(wet,oil,edge);
""",P=p,Water=(runoff,"RGB"),M=(arm,"RGB"),Patina=(paint,"RGB"))
    coat=call(n,-1045,-1155,4,"""
float2 q=abs(frac((P.xy+float2(93.,12.))/452.)-.5)*452.;
float e=min(q.x,q.y);
float a=clamp(fwidth(e),.12,3.);
float joint=(1.-smoothstep(.13,.41+a,e))*.31/(a+.42);
float3 backing=.14*Screed+Base*float3(.88,.93,.97)*(.81+.56*Screed.g);
float3 layer=lerp(backing,float3(.56,.34,.067)*(.43+1.7*Base.g),S.z*.78);
float soak=saturate(S.x+.78*S.y);
float rough=clamp(.21+.68*M.g+.11*joint-.105*S.z,.37,.92);
return float4(layer*(1.-joint)*(1.-.43*soak),lerp(rough,.108+.29*Base.g,soak));
""",P=p,Base=(base,"RGB"),M=(arm,"RGB"),S=wear,Screed=(cement,"RGB"))
    relief=call(n,-894,426,3,"return normalize(float3(N.xy*lerp(.78,.075,saturate(S.x+S.y)),max(.63,N.z)));",
                N=(bump,"RGB"),S=wear)
    ao=call(n,-1040,867,1,"return .23+.77*A;",A=(arm,"R"))
    return finish(m,n,coat,relief,ao,.46)


def tread(scans):
    m,n=begin("Catwalk")
    p=n("WorldPosition",-4200,-846)
    uv=call(n,-3313,-1114,2,"return P.xy/50.;",P=p)
    wide=call(n,-3313,381,2,"return P.xy/231.;",P=p)
    base,bump,mask=photos(n,scans,"Grip",uv)
    wear=image(n,-2380,184,scans["WearColor"],wide,SC)
    coat=call(n,-1250,-817,4,"""
float l=dot(Steel,float3(.27,.61,.12));
float side=smoothstep(111.,178.,abs(P.y-631.));
float oxidised=saturate(.08+.66*side+.53*Coat.r);
float3 plate=lerp(l*float3(.65,.72,.74),Steel*.88,oxidised);
float stripe=1.-smoothstep(3.2,4.1,abs(abs(P.y-631.)-157.));
plate=lerp(plate,float3(.53,.32,.056)*(.45+1.85*l),stripe*smoothstep(.021,.19,Coat.g));
return float4(plate*(.72+1.1*Coat.g),clamp(.23+.54*R+.19*side-.21*Coat.g,.29,.85));
""",P=p,Steel=(base,"RGB"),Coat=(wear,"RGB"),R=(mask,"G"))
    normal=call(n,-1013,159,3,"return normalize(float3(B.xy*.69,max(.55,B.z)));",B=(bump,"RGB"))
    ao=call(n,-1211,509,1,"return .31+.69*A;",A=(mask,"R"))
    metal=call(n,-1197,922,1,"return saturate(.39+.37*M);",M=(mask,"B"))
    output(metal,P.MP_METALLIC)
    return finish(m,n,coat,normal,ao,.53)


def insulator(name):
    m,n=begin(name)
    uv=n("TextureCoordinate",-3160,-585)
    color=scan(n,"Poured/concrete",uv,-1070)
    bump=scan(n,"Rail/metal_plate_02-n",uv,-435,SN)
    arm=scan(n,"Poured/concrete-arm",uv,86,SM)
    tint="float3(.73,.71,.59)" if name=="Porcelain" else "float3(.041,.038,.036)"
    rough=".19" if name=="Porcelain" else ".58"
    coat=call(n,-1187,-1036,4,"return float4("+tint+"*(.68+.86*C.g),"+rough+"+.12*R);",
              C=(color,"RGB"),R=(arm,"G"))
    normal=call(n,-1054,-95,3,"return normalize(float3(N.xy*.103,N.z));",N=(bump,"RGB"))
    ao=call(n,-1209,442,1,"return .61+.39*A;",A=(arm,"R"))
    return finish(m,n,coat,normal,ao,.45)


def build(scans):
    shell(scans,True)
    shell(scans,False)
    floor(scans)
    tread(scans)
    for name in ("Porcelain","Jacket"):insulator(name)


def iron(defaults):
    # Every slot uses the same local parent. Interchange can silently discard
    # its glTF child values on reimport. Never rely on a white fallback.
    m,n=begin("Iron")
    def param(key,y,sampler):
        return n("TextureSampleParameter2D",-2357,y,parameter_name=key,texture=defaults[key],sampler_type=sampler)
    base=param("Paint",-1105,SC)
    normal=param("Detail",-560,SN)
    arm=param("Finish",11,SM)
    coat=call(n,-1200,-1021,4,"""
float l=dot(Paint,float3(.253,.658,.089));
float3 colour=lerp(l.xxx,Paint,.79)*.98;
return float4(colour,clamp(.067+.90*M.g,.153,.96));""",Paint=(base,"RGB"),M=(arm,"RGB"))
    ao=call(n,-1190,361,1,"return .10+.90*A;",A=(arm,"R"))
    output(arm,P.MP_METALLIC,"B")
    return finish(m,n,coat,normal,ao,.47)
