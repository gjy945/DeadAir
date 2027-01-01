"""Photographic finishes for the four rooms around the telephone exchange."""
import unreal as u
from surfaces import E,L,P,FOLDER,graph,wire,output
from strand_light import call,image,SC
from motor_finish import pbr
from exchange_finish import finish

# Centimetres. Plaster is laid across joints, millwork follows its own object.
STOCK={
    "Wall":("Crackle",200.,.48),
    "Pier":("Undercoat",180.,.61),
    "Tile":("Fibre",100.,.29),
    "Carpet":("Carpet",83.,.49),
    "Lino":("Amber",200.,.43),
    "Terrazzo":("Granite",200.,.26),
    "Cabinet":("Veneer",55.,.54),
    "Bench":("Larch",50.,.46),
    "Pad":("Hide",40.,.39),
    "Jamb":("Iron",180.,.32),
    "Fascia":("Iron",126.,.43),
    "Proof":("Fibre",53.,.12),
    "Card":("Fibre",57.,.18),
    "Door":("Veneer",55.,.41),
}
COAT={
    "Wall":"""
float edge=smoothstep(.14,.54,G);
float loss=saturate((edge+.42*(1.-A.r)+.67*foot+.25*rain-.87)*3.3);
float3 paint=lerp(l.xxx,C,.40)*float3(.83,.88,.827);
float3 plaster=lerp(B,dot(B,float3(.27,.62,.11)).xxx,.59)*float3(.92,.867,.776);
float3 base=lerp(paint,plaster,.77*loss);
base*=.85+.28*G+.076*rain;
float cove=1.-smoothstep(0.,40.,350.-P.z);
float old=saturate(foot*.57+stain*.20+.49*cove*(.25+rain));
return float4(base*(1.07-.48*old-.12*foot),clamp(.39+.41*A.g+.079*rain-.1*loss,.37,.88));""",
    "Pier":"""
float sill=1.-smoothstep(.45,.98,abs(P.z-108.+.34*rain));
float chip=smoothstep(.29,.58,stain+.15*rain);
float3 lime=lerp(float3(.221,.217,.19),tone*float3(.936,.911,.838),.29+.46*chip);
return float4(lime*(1.-.31*foot-.115*stain-.24*sill),.38+.34*A.g+.11*rain);""",
    "Tile":"""
// Real cross-runners lie on x=-600+124i and y=-1984+124j. Recess the
// board behind those edges and add one fine seam between each pair.
float2 e=abs(frac((Q-float2(20.,0.))/62.+.5)-.5)*62.;
float dist=min(e.x,e.y);
float tee=1.-smoothstep(.18,.51,dist);
float lip=1.-smoothstep(.39,.88,dist);
float leak=smoothstep(.47,.74,stain+.24*(1.-G));
float3 tile=lerp(float3(.237,.226,.208),l.xxx,.64)*float3(.92,.958,.984)*(.88+.22*G)*(1.-.21*lip);
tile*=lerp(float3(1.,1.,1.),float3(.76,.65,.48),leak*.81);
return float4(lerp(tile,float3(.108,.105,.094),tee),lerp(.58+.26*A.g,.54,tee));""",
    "Carpet":"""
float aisle=1.-smoothstep(57.,199.,abs(P.y+33.*(G-.5)));
float cross=1.-smoothstep(28.,196.,abs(P.x-1023.-64.*(G-.65)));
float wear=saturate(max(aisle,cross)*(.31+.76*rain));
float3 pile=pow(max(.0001,tone),.84)*float3(.61,.684,.632);
float dark=saturate(stain*.58+.41*(1.-G));
float2 track=abs(P.xy-float2(135.,-304.));
float wheels=1.-smoothstep(14.,113.,length(track*float2(.56,1.)));
float bleach=.84+.31*smoothstep(.15,.45,G)+.12*wheels;
return float4(pile*bleach*(1.14-.48*dark+.14*wear),clamp(.74+.21*A.g-.19*wear-.099*wheels,.55,.95));""",
    "Lino":"""
// Fluid tracks between the wash bench and the red safety light.
float wash=1.-smoothstep(55.,247.,length((P.xy-float2(4616.,-1034.))*float2(1.23,.77)));
float wet=wash*smoothstep(.34,.62,.54*rain+.34*(1.-A.g)+.26*stain);
float3 floorMat=lerp(C,l.xxx,.59)*float3(.872,.865,.796)*(.91+.21*G-.12*stain-.19*wet);
return float4(floorMat,lerp(.282+.34*A.g+.1*stain,.132+.102*A.g,wet));""",
    "Terrazzo":"""
float scuff=1.-smoothstep(2.,32.,abs(abs(P.y+72.)-116.));
return float4(tone*float3(.79,.849,.877)*(.818+.32*G-.18*stain),.216+.37*A.g+.103*scuff);""",
    "Cabinet":"""
return float4(wood*float3(.62,.58,.48)*(.94-.15*foot),.27+.39*A.g+.08*rain);""",
    "Door":"""
return float4(wood*float3(.42,.48,.451)*(.92-.19*foot),.29+.32*A.g+.16*stain);""",
    "Bench":"""
return float4(wood*float3(.81,.73,.64)*(.88-.18*stain-.25*foot),.36+.36*A.g+.08*rain);""",
    "Pad":"""
return float4(lerp(C,l.xxx,.84)*float3(.488,.796,.696)*(.92+.23*G),.34+.35*A.g);""",
    "Jamb":"""
float wear=smoothstep(.39,.66,stain+.21*foot);
float3 enamel=lerp(float3(.084,.087,.078),lerp(tone*.47,l.xxx*float3(.82,.79,.722),.67),.15+.68*wear);
return float4(enamel*(.96-.18*foot),.266+.39*A.g+.09*stain);""",
    "Proof":"""
// Overexposed test sheets and the wash board have a dark, satin finish.
// The centre print is the only image that resolves after fixing.
float veil=saturate(.51*G+.24*rain+.31*A.g);
float3 wash=lerp(float3(.012,.015,.014),float3(.056,.066,.073),veil);
return float4(wash,.189+.098*A.g+.05*G);""",
    "Card":"""
return float4(float3(.63,.598,.526)*(.88+.18*l+.09*G),.37+.25*A.g);""",
    "Fascia":"""
return float4((.19+l*.44)*float3(.88,.81,.694)*(1.-.14*stain-.22*foot),.31+.28*A.g+.1*G);""",
}

def material(key,scans):
    m,n=graph("M_ContactDesk"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    stem,span,relief=STOCK[key]
    p=n("WorldPosition",-8294,-1394)
    axis=wire(n("VertexNormalWS",-8290,-928),n("VertexInterpolator",-7811,-928))
    origin=n("ObjectPositionWS",-8246,-515)
    attached=key in ("Jamb","Door","Pad","Fascia","Bench","Cabinet")
    q=call(n,-7313,-1350,2,"float3 a="+("P-C" if attached else "P")+""";
return abs(N.z)>.68?a.xy:float2(abs(N.x)>.69?a.y:a.x,-a.z);""",P=p,N=axis,C=origin)
    uv=call(n,-6453,-2060,2,f"return Q/{span}+float2(.02,-.133);",Q=q)
    diffuse,bump,mask=pbr(n,scans,stem,uv,-5623,-2043)
    wear=call(n,-6453,-490,2,"return float2(Q.x*.00317+.00036*Q.y,Q.y*.0021-.173);",Q=q)
    pulp=image(n,-5496,-450,scans["UndercoatColor"],wear,SC)
    broad=call(n,-6448,287,2,"return float2(Q.x*.00157,Q.y*.00143);",Q=q)
    drip=image(n,-5427,337,L.load_asset(FOLDER+"/Cutting/RunoffColor"),broad,SC)
    if key=="Carpet":
        angled=call(n,-6405,951,2,"return float2(Q.y+.125*Q.x,-Q.x+.125*Q.y)/119.;",Q=q)
        layer=image(n,-5353,980,scans["CarpetColor"],angled,SC)
        color=call(n,-3806,-2472,3,"return lerp(T,S,.32);",T=(diffuse,"RGB"),S=(layer,"RGB"))
    else:color=(diffuse,"RGB")
    coat=call(n,-2719,-1634,4,"""
float l=dot(C,float3(.26,.63,.11));
float3 tone=lerp(C,l.xxx,.35);
float3 wood=lerp(C,l.xxx,.31)*(.85+.3*A.r);
float G=saturate(dot(B,float3(.27,.62,.11))*1.68);
float rain=saturate(D.r*3.41);
float stain=saturate(.31*(1.-G)+.75*(1.-rain)+.35*(1.-A.r));
float foot=1.-smoothstep(6.,51.+11.*G,P.z);
"""+COAT[key],P=p,Q=q,C=color,A=(mask,"RGB"),B=(pulp,"RGB"),D=(drip,"RGB"))
    extra=""
    if key=="Tile":
        extra="""float2 e=frac((Q-float2(20.,0.))/62.+.5)-.5;
float2 slope=(1.-smoothstep(.0,.43,abs(abs(e)*62.-.39)))*sign(e);
v.xy+=.14*slope;"""
    normal=call(n,-2710,-446,3,f"float3 v=float3(N.xy*{relief},max(.36,N.z));"+extra+"return normalize(v);",N=(bump,"RGB"),Q=q)
    ao=call(n,-2655,513,1,"return .13+.87*A.r;",A=(mask,"RGB"))
    if key in ("Jamb","Fascia"):
        output(call(n,-2734,877,1,"return .093+.45*M.b;" if key=="Jamb" else "return .03+.09*M.b;",M=(mask,"RGB")),P.MP_METALLIC)
    finish(m,n,coat,normal,ao,.29 if key in ("Carpet","Tile","Wall") else .38)


def build(scans):
    for key,origin in (("Carpet","Porter/Carpet"),("Iron","Feedline/Sleeve")):
        for suffix in ("Color","NormalDX","Masks"):
            scans[key+suffix]=L.load_asset(FOLDER+"/"+origin+suffix)
    for key in STOCK:material(key,scans)
