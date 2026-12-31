"""Theatre finishes in centimetres, with separate nap for seats, clothes and curtains."""
import unreal as u
from surfaces import E,L,P,graph,output,wire
from strand_light import call,image,SC,SN,HDR
from exchange_finish import finish,scan
from motor_finish import local,pbr
from furrow_finish import atlas


def start(key,cast=False):
    m,n=graph("M_Footlights"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_SKELETAL_MESH if cast
                         else u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def wall(scans,key):
    # Recessed oak is continuous along a room, including the wall sections
    # between doors. The cellar switches to unpainted masonry at the lift.
    m,n=start(key)
    pos=n("WorldPosition",-6082,-1449)
    row=call(n,-5356,-2174,2,"return float2(P.x+P.y,-P.z);",P=pos)
    dado=call(n,-4636,-2161,2,"return (W+float2(42.,0.))/141.;",W=row)
    top=call(n,-4679,-837,2,"return W/193.;",W=row)
    large=call(n,-4573,567,2,"return W/float2(277.,397.);",W=row)
    panels,edges,arm=pbr(n,scans,"Case",dado,-3515,-2236)
    paint,relief,white=pbr(n,scans,"CurtainWall" if key=="Flies" else "Plaster",top,-3402,-911)
    damp=scan(n,"PoolPlaster/damp",large,705)
    line=call(n,-2114,-1344,4,"""
float height=P.z+(P.x>3990. && abs(P.y)<185.?210.:0.);
float soot=saturate(.53-D.r);
float rail=1.-smoothstep(0.,1.6,abs(height-139.));
float wood=1.-smoothstep(138.,141.,height);
float low=1.-smoothstep(3.,54.,height+13.*D.r);
float base=1.-smoothstep(11.,12.,height);
"""+{
        'Boiserie':"""wood=max(wood,smoothstep(267.,268.,height));
float fade=.40+.52*smoothstep(40.,144.,height);
float3 tone=float3(.78,.54,.32);""",
        'Lobby':"""float fade=.55+.35*smoothstep(99.,149.,height);
float3 tone=float3(.64,.57,.40);""",
        'Flies':"""low=1.-smoothstep(-206.,-126.,height+D.r*36.);
wood=rail=base=0.;
float fade=.52+.39*smoothstep(-210.,48.,height);
float3 tone=float3(1.57,1.42,1.24);"""
    }[key]+"""
float3 hue=lerp(B*tone*fade,A*float3(1.63,1.47,1.28),wood);
hue=lerp(hue,float3(.26,.155,.05)*(.63+D.g),rail);
hue*=1.-min(.81,.26*soot+.4*low+.23*base);
float rough=lerp(.51+.36*F.g,.18+.53*M.g,wood)+.15*soot-.12*rail;
return float4(hue,saturate(rough));
""",P=pos,D=(damp,"RGB"),A=(panels,"RGB"),B=(paint,"RGB"),M=(arm,"RGB"),F=(white,"RGB"))
    edge={"Boiserie":"max(1.-smoothstep(138.,141.,P.z),smoothstep(267.,268.,P.z))",
          "Lobby":"1.-smoothstep(138.,141.,P.z)","Flies":"0."}[key]
    edge=edge.replace("P.z","(P.z+(P.x>3990. && abs(P.y)<185.?210.:0.))")
    normal=call(n,-1356,102,3,"return normalize(float3(lerp(N.xy*.67,O.xy*.9,"+edge+"),1.));",
                N=(relief,"RGB"),O=(edges,"RGB"),P=pos)
    ao=call(n,-1354,537,1,"return .11+.89*lerp(F.r,M.r,"+edge+");",P=pos,M=(arm,"RGB"),F=(white,"RGB"))
    finish(m,n,line,normal,ao,.34)


def floors(scans,key):
    m,n=start(key)
    pos=n("WorldPosition",-5580,-1338)
    centre=n("ObjectPositionWS",-5540,-1033)
    # Cube normals are discontinuous at each mitre. Project onto the two
    # long axes of each face to keep the oak at the same scale on the deck,
    # the vertical apron and the moving flat. The pivot follows the lift.
    up=n("VertexNormalWS",-5501,-1737)
    face=wire(up,n("VertexInterpolator",-5079,-1741))
    uv=call(n,-4499,-1489,2,{
        "Parquet":"return float2(P.y,-P.x)/226.;",
        "Vault":"return (P.xy+float2(18.,23.))/275.;",
        "Cellar":"return float2(P.x+P.z,-P.y-P.z)/282.;",
        "Board":"""float3 V=P-C;
float2 wood=abs(N.z)>.63?float2(P.y,-P.x):float2(abs(N.x)>.63 ? V.y:V.x,-V.z);
return wood/199.;""",
        "Rail":"return float2(P.x+P.z-C.z,P.y-P.z+C.z)/131.;",
    }[key],P=pos,C=centre,N=face)
    broad=call(n,-4377,547,2,"return float2(P.x+P.z-C.z,P.y-P.z+C.z)/329.;",P=pos,C=centre)
    base,bump,mask=pbr(n,scans,dict(Parquet="Parquet",Vault="Case",Cellar="Cellar",Board="Oak",Rail="Paint")[key],uv,-3413,-1508)
    damp=scan(n,"PoolPlaster/damp",broad,673)
    body=call(n,-2084,-1096,4,"""
float scratch=saturate(.42+.59*(D.g-.44)+.7*(M.g-.47));
float grey=dot(B,float3(.31,.6,.09));
"""+{
        "Parquet":"""float walk=min(min(abs(P.y),abs(abs(P.y)-908.)),abs(abs(P.y)-1240.));
float polished=1.-smoothstep(33.,123.,walk+36.*(D.g-.39));
float3 hue=lerp(B,grey.xxx,.13)*float3(.61,.51,.49)*(.73+.5*scratch);
float rough=.19+.52*M.g-.13*polished+.105*scratch;""",
        "Vault":"""float3 hue=B*float3(1.53,1.38,1.32)*(.69+.37*scratch);
float rough=.44+.38*M.g;""",
        "Cellar":"""float damp=1.-smoothstep(.07,.3,D.g);
float3 hue=lerp(B,grey.xxx,.3)*float3(.68,.72,.69)*(.84-.34*damp);
float rough=.35+.55*M.g-.44*damp;""",
        "Board":"""float3 hue=lerp(B,grey.xxx,.29)*float3(1.25,1.21,1.18)*(.68+.62*scratch);
float rough=.237+.31*M.g+.22*scratch;""",
        "Rail":"""float3 hue=lerp(B,grey.xxx,.49)*float3(.64,.62,.51)*(.71+.4*scratch);
float rough=.24+.47*M.g+.12*scratch;"""
    }[key]+"""
return float4(hue,clamp(rough,.137,.92));
""",P=pos,M=(mask,"RGB"),D=(damp,"RGB"),B=(base,"RGB"))
    if key=="Rail":
        output(call(n,-821,881,1,"return .32+.38*R;",R=(mask,"B")),P.MP_METALLIC)
    relief=call(n,-1432,9,3,"return normalize(float3(N.xy*.78,1.));",N=(bump,"RGB"))
    finish(m,n,body,relief,call(n,-1019,449,1,"return .2+.8*R;",R=(mask,"R")),.42)


def cloth(scans,key):
    # Keep every seam, fold and mask lens on its original UV island. Local
    # projected dirt swims on a skinned mesh, so the cast uses fabric UVs.
    actor=key in ("Wine","Ink","Smoke","Shell")
    m,n=start(key,actor)
    if actor:
        garment="gasmask" if key=="Shell" else "kostum"
        src=L.load_asset("/Game/Imported/Creatures/Spectator/Spectator/Materials/"+garment)
        if not src:raise RuntimeError("Missing performer costume "+garment)
        coord=n("TextureCoordinate",-5372,-2890)
        def take(pin,sampler,y):
            t=E.get_material_instance_texture_parameter_value(src,pin)
            if not t:raise RuntimeError("Missing costume channel "+pin)
            return image(n,-3552,y,t,coord,sampler)
        base=take("BaseColorTexture",SC,-3011)
        orm=take("MetallicRoughnessTexture",HDR,-2560)
        bump=take("NormalTexture",SN,-2146)
    elif key=="HouseDoor":
        base,bump,orm=atlas(n,"Leaf","house-wall-kit0","Suburb")
    else:
        base,bump,orm=atlas(n,key,dict(Chair="chair0",Runner="hotel-corridor-floor",Velvet="curtains_closed0")[key],"Stage")
    if key in ("Chair","Velvet","HouseDoor"):m.set_editor_property("two_sided",True)
    if key=="HouseDoor":
        uv=call(n,-4271,-1164,2,"return float2(-Pos.z,Pos.x)/186.;",Pos=local(n,-1416))
    else:
        repeat={"Wine":11.3,"Ink":11.3,"Smoke":11.3,"Shell":4.7,"Velvet":9.,
                "Runner":8.5,"Chair":6.3}[key]
        uv=n("TextureCoordinate",-4731,-1080,u_tiling=repeat,v_tiling=repeat)
    stem={"Velvet":"Velour","Wine":"Velour","Shell":"Plaster","HouseDoor":"Oak"}.get(key,"Damask")
    thread,detail,grain=pbr(n,scans,stem,uv,-3502,-1256)
    if key=="Chair":
        salt=n("PerInstanceRandom",-2191,573)
    else:salt=n("Constant",-2219,571,r=.5)
    common="""
float base=dot(B,float3(.34,.57,.09));
float nap=saturate(.13+.63*W.r+.37*A.g);
float dust=saturate(.7*M.g+.58*nap-.34);
float sheen=1.-M.g;
"""
    if actor and key!="Shell":
        dye={"Wine":".40,.156,.113","Ink":".10,.168,.185","Smoke":".285,.239,.182"}[key]
        code="""
float3 ink=float3("""+dye+""");
float3 hue=(.096+.91*sqrt(max(.0001,base)))*ink*(.61+.68*nap);
float rough=.52+.17*nap+.15*M.g+.07*A.g;
"""
    else:
        code={
            "Shell":"""
float porcelain=smoothstep(.012,.083,base);
float3 old=float3(.38,.325,.239)*(.48+base+.16*W.g);
float3 hue=lerp(B*float3(.31,.38,.34),old,.83*porcelain);
float rough=.19+.22*dust+.17*porcelain;""",
            "Velvet":"""
float pile=.65+.59*nap;
float3 hue=(.036+.8*base)*float3(.393,.046,.037)*pile;
float rough=.57+.2*nap+.13*A.g;""",
            "Runner":"""
float print=smoothstep(.133,.43,base);
float3 hue=lerp(B*float3(.67,.54,.46),W*float3(.45,.42,.36),.43-.31*print);
hue*=.69+.43*nap;
float rough=.62+.18*nap+.091*M.g;""",
            "Chair":"""
float pad=smoothstep(.01,.056,B.r-B.g)*(1.-saturate(M.b*3.));
float3 hue=lerp(B*.64,B*lerp(float3(.45,.39,.4),float3(.98,.88,.83),R)*(.77+.6*nap),pad);
float rough=lerp(.22+.48*M.g,.56+.2*nap+.12*R,pad);""",
            "HouseDoor":"""
float clear=smoothstep(.64,.87,M.b);
float3 hue=lerp(W*float3(1.52,1.36,1.29),B*float3(.59,.55,.48),.3+clear*.42);
float rough=.22+.36*A.g+.18*dust;"""
        }[key]
    color=call(n,-1649,-2132,4,common+code+"\nreturn float4(hue,rough);",
               B=(base,"RGB"),W=(thread,"RGB"),M=(orm,"RGB"),A=(grain,"RGB"),R=salt)
    strength=.18 if key in ("Shell","HouseDoor") else .37
    normal=call(n,-1276,-124,3,"return normalize(float3(N.xy*.93+S.xy*"+str(strength)+",max(.2,N.z)));",
                N=(bump,"RGB"),S=(detail,"RGB"))
    if key in ("HouseDoor","Chair"):
        output(call(n,-493,960,1,"return .61*M;",M=(orm,"B")),P.MP_METALLIC)
    ao=call(n,-1201,482,1,"return .19+.81*M*(.84+.16*A);",M=(orm,"R"),A=(grain,"R"))
    finish(m,n,color,normal,ao,.4 if key in ("Shell","HouseDoor") else .26)


def build(scans):
    for key in ("Boiserie","Lobby","Flies"):wall(scans,key)
    for key in ("Cellar","Parquet","Vault","Board","Rail"):floors(scans,key)
    for key in ("Wine","Ink","Smoke","Shell","Runner","Velvet","Chair","HouseDoor"):cloth(scans,key)
    m,n=start("Ghost")
    t=n("TextureCoordinate",-3597,-410)
    glass=scan(n,"PoolPlaster/damp",t,-398)
    pigment=call(n,-1623,-977,4,"return float4(float3(.184,.145,.11)*(.63+.56*F),.16+.25*F);",F=(glass,"R"))
    emission=call(n,-1284,-323,3,"return float3(1.,.75,.43)*A*(.76+.24*F);",F=(glass,"R"),
                  A=n("ScalarParameter",-2616,117,parameter_name="FootCandle",default_value=2.35))
    output(emission,P.MP_EMISSIVE_COLOR)
    finish(m,n,pigment,n("Constant3Vector",-1396,92,constant=u.LinearColor(0.,0.,1.,1.)),
           n("Constant",-1408,471,r=.96),.47)
