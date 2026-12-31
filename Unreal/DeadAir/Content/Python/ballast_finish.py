"""The spiral. Salt blooms at the foot of old paint, worn stair noses and wet rope."""
import unreal as u
from surfaces import E,L,FOLDER,P,graph,wire,output
from strand_light import call,image,SC,SN,HDR
from motor_finish import pbr
from exchange_finish import finish,scan
from furrow_finish import atlas


def begin(key):
    m,n=graph("M_Ballast"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


TRIM={
    "Flake":("Paint",102.),
    "Wall":("Weathering",246.),
    "Rail":("Steel",111.),
    "Landing":("Riser",179.),
    "Rafter":("Riser",144.),
    "Silt":("Broken",184.),
    "Sheet":("Sheet",148.),
    "Lath":("Weathering",198.),
    "Floor":("Ward",199.),
    "Glaze":("Salt",151.),
}


def envelope(scans,key):
    m,n=begin(key)
    base,scale=TRIM[key]
    p=n("WorldPosition",-6426,-1016)
    up=wire(n("VertexNormalWS",-6434,-395),n("VertexInterpolator",-6125,-395))
    origin=n("ObjectPositionWS",-6426,-145)
    # Keep wide walls seamless across the reveals. Narrow boards and
    # suspended hardware travel with their own grain and chipped paint.
    plane=call(n,-5481,-513,2,"""
float3 Q="""+("P" if key in ("Wall","Lath","Glaze","Floor","Landing","Silt") else "P-A")+""";
float2 grid=abs(N.z)>.61?Q.xy:float2(abs(N.x)>.61?Q.y:Q.x,-Q.z);
return grid;""",P=p,N=up,A=origin)
    uv=call(n,-4972,-1452,2,"return U/"+str(scale)+";",U=plane)
    large=call(n,-4899,-218,2,"return float2(U.y*.00332,-U.x*.00252)+.29;",U=plane)
    wear=call(n,-4972,954,2,"return U*float2(.00417,.00451)+float2(.71,-.15);",U=plane)
    paint,bump,arm=pbr(n,scans,base,uv,-4101,-1693)
    salt=scan(n,"PoolPlaster/damp",large,391)
    if key in ("Wall","Flake","Lath"):
        crack,pit,flake=pbr(n,scans,"Broken",wear,-3737,764)
    elif key=="Sheet":crack,pit,flake=pbr(n,scans,"Grip",wear,-3737,764)
    else:crack,pit,flake=paint,bump,arm
    # The wall seal follows the landings every fourth flight, not every
    # metre. Along the well, moisture increases towards the standing water.
    hue=call(n,-1836,-1112,4,"""
float atSea=1.-smoothstep(-2000.,-1230.,P.z+D.r*68.);
float moss=saturate(.64*D.r+.43*(1.-D.g)+atSea*.33);
float grey=dot(B,float3(.26,.62,.12));
float chip=smoothstep(.28,.62,1.-S.r+.21*(D.g-.43));
float seal=saturate(.16+.68*D.g+.22*M.g);
"""+{
        "Wall":"""
float3 under=lerp(C,dot(C,float3(.23,.65,.12)).xxx,.46)*float3(.83,.82,.74);
float watermark=1.-smoothstep(-1922.,-1786.,P.z+D.g*95.);
float3 tint=lerp(B*float3(.87,1.,1.03),under,chip*.83)*(.88+.24*seal)*float3(.98,.97,.95);
tint*=1.-moss*float3(.28,.21,.27)-watermark*.22;
float rough=clamp(.58+.31*M.g+.061*chip-.42*watermark,.32,.92);""",
        "Flake":"""
float rub=smoothstep(.52,.84,moss);
float3 tint=lerp(B*float3(.91,.92,.88),C*float3(.45,.39,.31),.58*chip);
tint*=(.92-.37*rub-.21*atSea+.13*seal);
float rough=.38+.41*M.g+.11*chip-.17*atSea;""",
        "Rafter":"""
float3 tint=B*float3(.64,.66,.66)*(.88+.18*seal);
float rough=.47+.34*M.g;""",
        "Landing":"""
float room=max(max(-P.x,-P.y),max(P.x-1200.,P.y-1200.));
float leak=smoothstep(211.,375.,room);
float wet=saturate((.39-D.g)*2.7+leak*.34+atSea*.43-.08);
float3 tint=lerp(B,grey.xxx,.24)*float3(.85,.79,.76)*(.97-.42*wet+.12*seal);
float rough=lerp(.36+.42*M.g,.109+.15*M.g,wet);""",
        "Rail":"""
float3 oxide=float3(.181,.074,.034)*(.74+.58*seal);
float3 tint=lerp(B*float3(.88,.94,.97),oxide,smoothstep(.5,.86,moss)*.82);
float rough=.27+.46*M.g+.07*moss-.16*atSea;""",
        "Silt":"""
float3 tint=grey*float3(.49,.58,.55)*(.71+.24*seal);
float rough=.29+.43*M.g;""",
        "Sheet":"""
float3 tint=lerp(lerp(B,grey.xxx,.42),C,.23)*float3(.61,.66,.68)*(.72+.39*seal);
float rough=.22+.43*M.g+.19*moss;""",
        "Lath":"""
float3 tint=(.08+grey)*float3(.93,.95,.91)*(.86-.29*moss);
float rough=.68+.23*M.g;""",
        "Floor":"""
float wet=saturate(.71+1.1*(.46-D.g));
float3 tint=lerp(B,grey.xxx,.75)*float3(.52,.63,.66)*(.94-.46*wet);
float rough=lerp(.35+.255*M.g,.086+.137*M.g,wet);""",
        "Glaze":"""
float wet=saturate(1.-smoothstep(-1920.,-1744.,P.z+D.g*63.));
float3 tint=lerp(B,grey.xxx,.39)*float3(.85,.94,.97)*(.88-.36*wet);
float rough=.19+.41*M.g-.107*wet+.051*seal;"""
    }[key]+"""
return float4(tint,clamp(rough,.09,.93));""",P=p,B=(paint,"RGB"),C=(crack,"RGB"),D=(salt,"RGB"),
            M=(arm,"RGB"),S=(flake,"RGB"))
    depth=.55 if key in ("Flake","Wall","Lath") else .34 if key=="Landing" else .31
    detail=.24 if key=="Wall" else .095 if key=="Flake" else .24 if key=="Sheet" else .0
    normal=call(n,-1581,22,3,f"return normalize(float3(N.xy*{depth}+F.xy*{detail},1.));",N=(bump,"RGB"),F=(pit,"RGB"))
    ao=call(n,-1488,743,1,"return .18+.82*K*(.92+.08*Dust);",K=(arm,"R"),Dust=(flake,"R"))
    if key in ("Rail","Sheet"):
        output(call(n,-657,1181,1,"return .27+.5*K;",K=(arm,"B")),P.MP_METALLIC)
    finish(m,n,hue,normal,ao,.4)


MODELS={
    "Flight":("Tide","OakFlight","interior-stairs0","Riser",4.7),
    "Pier":("Tide","Pier","footbridge0","Paint",4.1),
    "Railings":("Tide","Balustrade","house-porch-kit0","Paint",3.4),
    "Bench":("Tide","JettyBench","bench0","Riser",3.1),
    "Sash":("Tide","StormSash","interior-wall-kit0","Paint",2.8),
    "Rope":("Tide","BoatLine","tools_rope_coil0","Riser",2.65),
    "Anchor":("Tide","Mooring","ship_anchor_lod0","Sheet",2.3),
    "Valve":("Power","Bleed","boiler0","Sheet",2.8),
    "Bypass":("Power","Bleed","boiler0","Steel",2.8),
    "Vessel":("Power","Vessel","boiler0","Steel",3.2),
    "Header":("Power","Manifold","boiler0","Sheet",3.2),
    "Gurney":("Tide","Gurney","hospital0","Ward",5.1),
    "Chair":("Tide","Wheelchair","hospital0","Ward",4.2)
}


def fixtures(scans,key):
    m,n=begin(key)
    family,model,stem,coat,repeat=MODELS[key]
    original,normal,arm=atlas(n,model,stem,family)
    uv=n("TextureCoordinate",-5001,-1181,u_tiling=repeat,v_tiling=repeat)
    albedo,grain,wear=pbr(n,scans,coat,uv,-3701,-1084)
    steel=key in ("Anchor","Valve","Bypass","Vessel","Header")
    tint=call(n,-1991,-2001,4,"""
float value=dot(B,float3(.25,.65,.1));
float ink=dot(D,float3(.25,.65,.1));
float scuff=saturate(.57*A.g+.68*M.g-.34+ink*.3);
float bare=smoothstep(.29,.75,M.b);
float3 dull=lerp(B,value.xxx,.24);
"""+{
        "Flight":"""
float3 hue=lerp(dull*float3(.96,.91,.86),D*float3(.96,.91,.84),.43)*(.54+.54*scuff);
float rough=clamp(.18+.29*A.g+.19*M.g-.089*ink,.18,.67);""",
        "Pier":"""
float3 hue=(dull*.71+D*.29)*float3(.80,.84,.82)*(.64+.46*scuff);
float rough=.20+.32*A.g+.21*M.g;""",
        "Railings":"""
float3 hue=lerp(dull*.49,D*.96,.69)*(.68+.46*scuff);
float rough=.27+.22*A.g+.24*M.g;""",
        "Bench":"""
float3 hue=(.53*dull+.52*D)*float3(.78,.77,.75)*(.69+.61*scuff);
float rough=.32+.14*A.g+.34*M.g;""",
        "Sash":"""
float3 hue=(.39*dull+.73*D)*(.62+.52*scuff);
float rough=.27+.31*A.g+.27*M.g;""",
        "Rope":"""
float3 hue=dull*float3(1.21,1.04,.91)*(.77+.67*ink);
float rough=.51+.18*A.g+.15*M.g;""",
        "Anchor":"""
float3 hue=lerp(dull*.78,D*.74,.57)*(.49+.71*scuff);
float rough=.23+.28*A.g+.29*M.g;""",
        "Valve":"""
float3 hue=lerp(float3(.38,.082,.027),D,scuff*.64)*(.52+.51*M.r+.33*value);
float rough=.17+.29*A.g+.31*M.g;""",
        "Bypass":"""
float3 hue=lerp(float3(.13,.39,.32),D,scuff*.73)*(.52+.5*M.r+.37*value);
float rough=.19+.38*A.g+.22*M.g;""",
        "Vessel":"""
float3 hue=(.065+value*.41+ink*.33)*float3(.93,.98,.96)*(.62+.57*scuff);
float rough=.17+.31*A.g+.2*M.g;""",
        "Header":"""
float3 hue=(.29*D+.73*dull)*(.62+.52*scuff);
float rough=.24+.24*A.g+.24*M.g;""",
        "Gurney":"""
float3 hue=dull*float3(.85,.91,.96)*(.83+.31*ink-.1*scuff);
float rough=.19+.54*M.g-.067*bare+.14*scuff;""",
        "Chair":"""
float3 hue=dull*float3(.81,.89,.94)*(.73+.41*ink);
float rough=.22+.51*M.g-.083*bare+.16*scuff;"""
    }[key]+"""
return float4(hue,clamp(rough,.14,.89));""",B=(original,"RGB"),D=(albedo,"RGB"),M=(arm,"RGB"),A=(wear,"RGB"))
    amount=.16 if key in ("Gurney","Chair") else .207 if steel else .31
    depth=call(n,-1679,-692,3,f"return normalize(float3(N.xy*.91+F.xy*{amount},max(.36,N.z)));",
               N=(normal,"RGB"),F=(grain,"RGB"))
    ao=call(n,-1375,227,1,"return .15+.85*P*(.87+.13*D);",P=(arm,"R"),D=(wear,"R"))
    metal="return .29+.28*A+.29*B;" if steel else "return A*.82;"
    output(call(n,-605,1231,1,metal,A=(arm,"B"),B=(wear,"B")),P.MP_METALLIC)
    finish(m,n,tint,depth,ao,.4)


def salmon():
    m,n=begin("Salmon")
    prefix="/Game/Imported/Ballast/Salmon/Salmon/Textures/"
    uv=n("TextureCoordinate",-4398,-2275)
    color=image(n,-3701,-2410,L.load_asset(prefix+"diffuse"),uv,SC)
    normal=image(n,-3701,-1839,L.load_asset(prefix+"normal"),uv,SN)
    packed=image(n,-3701,-1322,L.load_asset(prefix+"orm"),uv,HDR)
    tint=call(n,-1841,-1715,4,"""
float v=dot(B,float3(.29,.57,.14));
float3 scales=lerp(B,v*float3(.88,.98,1.),.21);
float3 silver=scales*float3(.48,.52,.54)*(.79+.22*M.r);
return float4(silver,clamp(.18+.35*M.g+.07*(1.-v),.245,.56));""",
              B=(color,"RGB"),M=(packed,"RGB"))
    # The glTF head is local +Y in UE. A wave travels from the gill
    # towards the tail. Preserve arc length by pulling the peduncle forward.
    space=u.MaterialPositionTransformSource
    pos=wire(n("WorldPosition",-5036,211),n("TransformPosition",-4492,211,
           transform_source_type=space.TRANSFORMPOSSOURCE_WORLD,transform_type=space.TRANSFORMPOSSOURCE_LOCAL))
    offset=call(n,-3024,148,3,"""
float tail=saturate((73.-P.y)/168.);
float beat=T*5.68+Radius*.37;
float wave=beat-tail*4.39;
float x=(.46+14.53*tail*tail)*sin(wave);
float roll=.045*sin(wave+.51);
return float3(x+P.z*roll,.0074*x*x,-P.x*roll+.87*tail*cos(wave));""",
                P=pos,T=n("Time",-4527,745),Radius=n("ObjectRadius",-4508,1148))
    orient=wire(offset,n("Transform",-1915,517,
            transform_source_type=u.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_LOCAL,
            transform_type=u.MaterialVectorCoordTransform.TRANSFORM_WORLD))
    output(orient,P.MP_WORLD_POSITION_OFFSET)
    ao=call(n,-1742,-453,1,"return .12+.88*M;",M=(packed,"R"))
    finish(m,n,tint,normal,ao,.47)


def build(scans):
    for key in TRIM:envelope(scans,key)
    for key in MODELS:fixtures(scans,key)
    salmon()
