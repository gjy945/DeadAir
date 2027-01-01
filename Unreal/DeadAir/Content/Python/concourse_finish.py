"""Level 36. Stone at arrivals, honed terrazzo above, pressed metal at the bridge."""
import unreal as u
from surfaces import E,L,P,FOLDER,graph,wire,output
from strand_light import call,image,SC
from motor_finish import pbr
from exchange_finish import finish

# Scan width in centimetres, normal relief, metal fraction.
STOCK={
    "Claim":("Speckle",180.2,.27,0.),
    "Pier":("Aggregate",206.,.21,0.),
    "Ceiling":("Lining",100.,.31,0.),
    "Render":("Patch",162.,.52,0.),
    "Wainscot":("Curb",300.,.4,0.),
    "Stone":("Marble",182.,.22,0.),
    "Footwell":("Tyre",102.,.62,0.),
    "Mat":("Tyre",81.,.68,0.),
    "Bridge":("Folds",200.,.71,.21),
    "Mullion":("Rivet",137.,.42,.58),
    "Rails":("Alloy",99.,.31,.71),
    "Rubber":("Tyre",44.,.41,0.),
    "Housing":("Panel",152.,.28,.19),
    "Outer":("Apron",3000.,.44,0.),
    "Lane":("Strip",152.,.32,0.),
    "Signal":("Strip",152.,.32,0.),
    "Edge":("Strip",152.,.32,0.),
    "Trim":("Panel",73.,.33,.19),
    "Bench":("Bone",30.,.31,0.),
    "Teal":("Weave",32.,.56,0.),
    "Brick":("Weave",32.,.56,0.),
    "Mustard":("Weave",32.,.56,0.),
}
# The floor treatment follows the actual passenger paths. The belt itself
# keeps its local, anti-aliased grooved finish and the window its dust map.
DRESS={
    "Claim":"""
float curve=length(float2(P.x-670.,max(0.,abs(P.y+230.)-600.)));
float buff=1.-smoothstep(51.,179.,abs(curve-327.)+33.*(d-.5));
float waits=1.-smoothstep(50.,245.,abs(P.y-1333.)+22.*d);
float wheel=abs(abs(P.y-83.*sin(P.x*.0037))-31.);
float run=(1.-smoothstep(1.,7.,wheel))*smoothstep(840.,1104.,P.x)*(1.-smoothstep(2300.,2540.,P.x));
float3 stone=lerp(c,g.xxx,.59)*float3(.835,.843,.828)*(.86+.34*d-.08*run-.09*waits);
return float4(stone,clamp(.236+.30*M.g-.122*buff-.093*run-.084*d+.061*waits,.155,.535));""",
    "Pier":"""
float border=abs(abs(P.y)-1410.);
float joint=abs(frac((P.x-3866.)/211.+.5)-.5)*211.;
float cut=(1.-smoothstep(.0,.48+fwidth(P.x),joint))*saturate(.62/max(.001,fwidth(P.x)));
float shadow=1.-smoothstep(31.,260.,border);
float walkwayWear=1.-smoothstep(108.,418.,abs(abs(P.y)-2210.)+69.*d);
float leak=smoothstep(.53,.94,d)*smoothstep(2220.,3107.,abs(P.y));
float3 tone=lerp(c,g.xxx,.34)*float3(.746,.796,.818);
tone*=.81+.37*d-.34*cut-.25*leak-.08*shadow;
return float4(tone,clamp(.28+.32*M.g-.087*d-.127*walkwayWear-.16*leak+.2*cut,.148,.654));""",
    "Outer":"""
float2 q=P.xy-(P.y < -2100.?float2(12890.,-4220.):P.y>2100.?float2(12600.,4230.):float2(13320.,0.));
float tyre=abs(abs(q.y+22.*sin(q.x*.004))-365.);
float rubber=(1.-smoothstep(12.,55.,tyre))*smoothstep(-810.,930.,q.x)*(1.-smoothstep(3510.,4920.,q.x));
float spill=1.-smoothstep(160.,722.,length(q*float2(.56,1.))+149.*(d-.53));
float wet=smoothstep(.49,.92,.67*d+.65*B.g+.22*spill);
float3 base=lerp(c,B,.22)*float3(.89,.95,.99)*(.9+.26*d-.24*wet-.33*rubber-.36*spill);
return float4(base,clamp(.36+.55*M.g-.36*wet-.21*spill+.03*rubber,.17,.91));""",
    "Ceiling":"""
float2 t=abs(frac(Q/float2(122.,61.)+.5)-.5)*float2(122.,61.);
float2 fw=max(fwidth(Q),.001);
float2 groove=(1.-smoothstep(.23,.53+fw,t))*saturate(1.07/fw);
float gap=max(groove.x,groove.y);
return float4((.34+g*.35)*float3(.965,.966,.923)*(.91+.14*d-.56*gap),.61+.25*M.g);""",
    "Render":"""
return float4(lerp(c,g.xxx,.47)*(.82+.29*d-.15*foot)*float3(1.,.966,.914),.48+.36*M.g);""",
    "Wainscot":"""
return float4(lerp(c,g.xxx,.64)*float3(.61,.729,.713)*(.69+.28*d-.17*foot),.29+.41*M.g);""",
    "Stone":"""
return float4(lerp(c,g.xxx,.67)*float3(.265,.318,.305)*(.93+.28*d-.14*foot),.21+.45*M.g);""",
    "Footwell":"return float4((g*.57+.015)*float3(.94,.96,1.)*(.72+.31*d),.36+.36*M.g);",
    "Mat":"return float4((g*.24+.009)*float3(.91,.94,.87)*(.65+.58*d),.6+.27*M.g);",
    "Bridge":"return float4(lerp(c,g.xxx,.71)*float3(.61,.676,.682)*(.87+.27*d-.28*foot),.32+.34*M.g);",
    "Mullion":"return float4((g*.31+.058)*float3(.68,.776,.8)*(.72+.28*d-.3*foot),.23+.44*M.g);",
    "Rails":"return float4((g*.54+.171)*float3(.862,.9,.91)*(.77+.34*d-.19*foot),.20+.36*M.g);",
    "Rubber":"return float4((g*.16+.016)*float3(.89,.91,.93),.42+.32*M.g);",
    "Housing":"return float4((g*.58+.104)*float3(.76,.795,.78)*(.84+.28*d-.24*foot),.28+.41*M.g);",
    "Trim":"return float4((g+.13)*float3(.79,.273,.081)*(.8+.31*d),.32+.32*M.g);",
    "Bench":"return float4(lerp(c,g.xxx,.37)*float3(.213,.295,.281)*(.79+.39*d),.41+.35*M.g);",
}
for strip,tint in (("Lane","float3(.595,.353,.062)"),("Signal","float3(.54,.084,.038)"),
                   ("Edge","float3(.73,.68,.575)")):
    DRESS[strip]="""
float coat=smoothstep(.09,.43,g*.6+d*.48+.16*M.r);
return float4(lerp(B*.72,"""+tint+"""*(.62+.41*g),coat),.31+.5*M.g);"""


for colour,dye in (("Teal","float3(.031,.213,.185)"),("Brick","float3(.47,.049,.026)"),
                   ("Mustard","float3(.592,.363,.075)")):
    DRESS[colour]="""
float outer=abs(Q.x);
float fuzz=1.-smoothstep(.05,.27+fwidth(outer),abs(outer-4.92));
float wear=smoothstep(4.62,5.68,outer)*(.2+.53*d);
float blink=1.-smoothstep(.02,.25+fwidth(Q.y),abs(frac(Q.y*1.7)-.5));
float3 web="""+dye+"""*(.25+1.29*g)*(.74+.33*d);
return float4(lerp(web,float3(.489,.411,.284),saturate(wear+.29*fuzz*blink)),.55+.31*M.g);"""


def material(key,scans):
    m,n=graph("M_Pier"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    stem,span,relief,metal=STOCK[key]
    p=n("WorldPosition",-8220,-1258)
    axis=wire(n("VertexNormalWS",-8264,-861),n("VertexInterpolator",-7750,-861))
    origin=n("ObjectPositionWS",-8205,-432)
    local=key in ("Housing","Rails","Rubber","Bench","Mat","Trim")
    local=local or key in ("Teal","Brick","Mustard")
    q=call(n,-7330,-1550,2,"float3 v="+("P-C" if local else "P")+""";
return abs(N.z)>.68?v.xy:float2(abs(N.x)>.69?v.y:v.x,-v.z);""",P=p,N=axis,C=origin)
    if stem=="Weave":
        # The case rotates on the carousel. Follow its long axis in object
        # space so a stitched edge cannot swim from one end to the other.
        uv=n("TextureCoordinate",-7470,-3251)
        q=call(n,-6972,-3144,2,"return (U-.5)*float2(11.4,47.);",U=uv)
    coord=call(n,-6600,-2311,2,f"return Q/{span}+float2(.173,.086);",Q=q)
    diffuse,bump,mask=pbr(n,scans,stem,coord,-5620,-2072)
    broad=call(n,-6600,-680,2,"return float2(Q.x+.16*Q.y,.88*Q.y-.16*Q.x)/421.;",Q=q)
    stain=image(n,-5573,-653,scans["PatchColor"],broad,SC)
    grain=call(n,-6551,10,2,"return Q/404.+float2(.28,-.17);",Q=q)
    exterior=key in ("Lane","Edge","Signal","Outer")
    detail=image(n,-5502,21,scans["BitumenColor" if exterior else "LiningColor"],grain,SC)
    coat=call(n,-2644,-1788,4,"""
float g=dot(c,float3(.248,.644,.108));
float d=saturate(.86*dot(S,float3(.26,.62,.12))+.36*B.g+.16*M.r);
float leg=P.x<3850.?P.z:P.z-500.;
float foot=1.-smoothstep(2.,48.+22.*d,abs(leg));
"""+DRESS[key],P=p,Q=q,c=(diffuse,"RGB"),M=(mask,"RGB"),S=(stain,"RGB"),B=(detail,"RGB"))
    normal=call(n,-2654,-788,3,f"return normalize(float3(N.xy*{relief},max(.37,N.z)));",N=(bump,"RGB"))
    ao=call(n,-2654,-84,1,"return .12+.88*M.r;",M=(mask,"RGB"))
    if metal:output(call(n,-2694,491,1,f"return {metal}*(.87+.13*M.b);",M=(mask,"RGB")),P.MP_METALLIC)
    finish(m,n,coat,normal,ao,.28 if key in ("Ceiling","Render","Rubber","Mat") else .392)


def build(scans):
    for stem,path in (("Aggregate","Orderly/Aggregate"),("Tyre","Orderly/Tyre"),("Marble","Porter/Marble"),
                      ("Rivet","Porter/Rivet"),("Strip","Dispatch/Strip"),("Panel","Dispatch/Panel"),
                      ("Alloy","Feedline/Rivet"),("Weave","Porter/Linen")):
        for channel in ("Color","NormalDX","Masks"):
            scans[stem+channel]=L.load_asset(FOLDER+"/"+path+channel)
    for key in STOCK:material(key,scans)
