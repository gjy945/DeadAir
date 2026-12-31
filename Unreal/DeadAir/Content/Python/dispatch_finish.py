"""Daylight bus interchange. Coordinates in centimetres, paint shares the road's aggregate."""
import unreal as u
from surfaces import E,P,graph,wire,output
from strand_light import call
from exchange_finish import finish
from motor_finish import pbr
from furrow_finish import atlas


def begin(key):
    m,n=graph("M_Dispatch"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


HALL={
    "Road":("Tarmac",300.),
    "White":("Tarmac",300.),
    "Double":("Tarmac",300.),
    "Pavement":("Paving",200.),
    "Shoulder":("Edging",100.),
    "Hall":("Tunnel",200.),
    "Block":("Edging",100.),
    "Bank":("Kerb",400.),
    "Basin":("Tunnel",200.),
    "Shutter":("Panel",200.),
    "Zinc":("Panel",141.),
    "Rubber":("Kerb",73.),
}


def shell(scans,key):
    m,n=begin(key)
    name,size=HALL[key]
    p=n("WorldPosition",-7350,-1535)
    up=wire(n("VertexNormalWS",-7320,-401),n("VertexInterpolator",-6931,-401))
    center=n("ObjectPositionWS",-7285,-170)
    planar=call(n,-6440,-887,2,"""
float3 Q="""+("P-A" if key in ("Zinc","Rubber","Shutter") else "P")+""";
return abs(N.z)>.62?Q.xy:float2(abs(N.x)>.6?Q.y:Q.x,-Q.z);
""",P=p,A=center,N=up)
    uv=call(n,-5840,-1718,2,f"return U/{size}+float2(.091,.745);",U=planar)
    rub=call(n,-5777,-388,2,"return float2(.00397*U.y+.00074*U.x,-.00323*U.x)+.111;",U=planar)
    macro=call(n,-5712,709,2,"return float2(.00193*U.x,.00114*U.y+.00023*U.x);",U=planar)
    raw,norm,orm=pbr(n,scans,name,uv,-4790,-2333)
    wear,grit,masks=pbr(n,scans,"Strip",rub,-4290,-885)
    blot,_,_=pbr(n,scans,"Kerb",macro,-4371,664)
    # Use photographic voids in the mix to expose the road under the paint.
    # The wheel polish follows the four lanes and separate bus bays.
    asphalt="""
float d=min(min(abs(abs(P.x)-222.),abs(abs(P.x)-556.)),min(abs(P.x+2530.),abs(P.x-2160.)));
float track=1.-smoothstep(7.,32.,abs(d-72.+16.*(scuff-.5)+7.*(tone-.5)));
float shoulders=1.-smoothstep(0.,68.,abs(abs(P.x)-793.)+13.*scuff);
float3 road=lerp(B,grey*float3(1.012,.996,.991),.25)*(.76+.16*tone+.12*scuff-.136*track-.14*shoulders);
float sheen=clamp(.22+.62*A.g-.18*track+.059*tone-.11*shoulders,.25,.85);
"""
    pigment="""
float chip=smoothstep(.26,.76,.61*A.r+.24*scuff+.2*tone-.124*track);
float3 stripeTint="""+("float3(.708,.666,.565)" if key=="White" else "float3(.74,.377,.043)")+""";
float3 pigment=stripeTint*(.68+.16*scuff+.12*A.r);
return float4(lerp(road,pigment,chip),lerp(sheen,.37+.19*A.g+.15*scuff,chip));
"""
    coat=call(n,-1390,-1798,4,"""
float grey=dot(B,float3(.245,.65,.105));
float scuff=saturate(5.87*dot(D,float3(.31,.5,.19))+.215*W.g);
float tone=saturate(5.7*dot(K,float3(.29,.62,.09)));
"""+{
        "Road":asphalt+"return float4(road,sheen);",
        "White":asphalt+pigment,
        "Double":asphalt+pigment,
        "Pavement":"""
float soot=1.-smoothstep(10.,112.,abs(abs(P.x)-801.)+22.*tone);
float shade=.8+.16*scuff+.18*tone-.235*soot;
float3 stone=lerp(B,grey*float3(1.08,1.,.9),.58);
return float4(stone*shade,clamp(.29+.44*A.g+.08*scuff-.12*soot,.34,.82));""",
        "Shoulder":"""
float3 lime=lerp(B,grey.xxx,.51);
return float4(lime*(.41+.17*tone+.106*scuff),.42+.29*A.g+.076*scuff);""",
        "Block":"""
return float4(lerp(B,grey*float3(.95,1.,1.04),.47)*(.529+.227*tone),.47+.28*A.g+.064*tone);""",
        "Basin":"""
float d=length(P.xy-float2(5450.,8800.));
float ooze=(1.-smoothstep(91.,371.,d+98.*(tone-.42)+47.*(scuff-.55)))*smoothstep(.21,.62,tone+.222*scuff);
float3 cement=lerp(B,grey*float3(.82,.93,.89),.32);
return float4(cement*(.74+.26*scuff-.32*ooze),lerp(.35+.445*A.g,.16+.17*scuff,ooze));""",
        "Hall":"""
float ground=1.-smoothstep(0.,177.,abs(P.z+187.)+68.*(tone-.43));
return float4(B*(.83+.19*tone+.14*scuff-.25*ground),.32+.47*A.g-.11*ground);""",
        "Bank":"""
return float4(lerp(B,grey*float3(1.02,.93,.8),.52)*(.79+.37*scuff),.46+.23*A.g+.12*tone);""",
        "Shutter":"""
return float4(B*float3(.51,.62,.62)*(.75+.27*tone+.24*scuff),.246+.42*A.g+.13*tone);""",
        "Zinc":"""
return float4(B*float3(.69,.7,.68)*(.69+.39*scuff),.23+.336*A.g+.115*tone);""",
        "Rubber":"""
return float4(lerp(B,grey.xxx,.51)*float3(.28,.36,.35),.43+.35*A.g);"""
    }[key],P=p,B=(raw,"RGB"),A=(orm,"RGB"),D=(wear,"RGB"),W=(masks,"RGB"),K=(blot,"RGB"))
    depth={"White":.44,"Double":.44,"Road":.72,"Pavement":.63,"Basin":.61,"Hall":.53}.get(key,.33)
    relief=call(n,-1731,-119,3,f"return normalize(float3(N.xy*{depth}+F.xy*.104,1.));",
                N=(norm,"RGB"),F=(grit,"RGB"))
    ao=call(n,-1391,505,1,"return .26+.74*A*(.9+.1*S);",A=(orm,"R"),S=(masks,"R"))
    if name=="Panel":output(call(n,-733,834,1,"return .37+.34*A;",A=(orm,"R")),P.MP_METALLIC)
    finish(m,n,coat,relief,ao,.397)


# Retain the authored UVs and ORM. Colour on the traffic lamps and all
# illuminated station signs continues to come from the original lens mesh.
KITS={
    "Cast":("City","WellCover","sewer0","Hub",3.3),
    "Slit":("Sets","Grate","drain_set","Hub",2.7),
    "Tower":("City","RoofTank","tower0","Hub",13.6),
    "Zebra":("City","Crossing","traffic_light","Panel",3.5),
    "Mast":("City","Mast","horizontal_traffic_signal","Panel",3.4),
    "Crowd":("City","QueueRail","police_barricade","Panel",2.3),
    "Bin":("City","CurbBin","vending_machine_bank","Panel",4.6),
    "Island":("City","IronRail","pedestrian_guardrail","Panel",5.8),
    "Cable":("Power","PipeTray","rooftop_props0","Hub",4.1),
    "Reel":("Sets","Hose","hose_reel","Panel",3.4),
    "Wheel":("Power","Bleed","boiler0","Hub",3.6),
}


def equipment(scans,key):
    m,n=begin(key)
    family,model,stem,kind,repeat=KITS[key]
    raw,norm,orm=atlas(n,model,stem,family,"0" if key=="Reel" else "")
    uv=n("TextureCoordinate",-5316,-1233,u_tiling=repeat,v_tiling=repeat)
    layer,pit,mask=pbr(n,scans,kind,uv,-3981,-1280)
    coat=call(n,-2033,-1943,4,"""
float l=dot(B,float3(.255,.64,.105));
float f=dot(D,float3(.255,.64,.105));
float3 dull=lerp(B,l.xxx,.16);
float scrape=smoothstep(.15,.86,A.g*.72+.46*f+.35*(1.-A.r));
float wear=saturate(.38+.68*A.r+.34*f);
"""+("""
float3 raised=lerp(float3(.079,.085,.088),float3(.205,.205,.188),M.r);
float3 iron=lerp(dull,raised,.67)*wear;
return float4(lerp(iron,D,.29*scrape),clamp(.19+.24*M.g+.25*scrape,.22,.76));"""
        if key in ("Cast","Slit") else """
return float4(lerp(dull*wear,D,.155*scrape),clamp(.198+.51*M.g+.147*scrape,.24,.81));"""
        if kind=="Hub" else """
return float4(lerp(dull,dull*(.73+.57*f+.17*A.r),.62),clamp(.18+.45*M.g+.17*scrape,.23,.78));"""),
        B=(raw,"RGB"),M=(orm,"RGB"),D=(layer,"RGB"),A=(mask,"RGB"))
    relief=call(n,-1446,-507,3,"return normalize(float3(N.xy*.96+F.xy*.16,max(.24,N.z)));",
                N=(norm,"RGB"),F=(pit,"RGB"))
    ao=call(n,-1232,217,1,"return .14+.86*K*(.91+.09*S);",K=(orm,"R"),S=(mask,"R"))
    metal="return .46+.27*K;" if key in ("Cast","Slit") else "return .81*K;"
    output(call(n,-710,737,1,metal,K=(orm,"B")),P.MP_METALLIC)
    finish(m,n,coat,relief,ao,.414)


def build(scans):
    for key in HALL:shell(scans,key)
    for key in KITS:equipment(scans,key)
