"""Level 35. Keep the Tevy lane atlas. Project scans at building scale."""
import unreal as u
from exchange_finish import finish,scan
from strand_light import call,SC,SN,SM,HDR
from surfaces import L,E,P,graph,wire,output


def material(key):
    m,n=graph("M_Park"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def structure():
    m,n=material("Deck")
    m.set_editor_property("two_sided",True)
    src=L.load_asset("/Game/Imported/Parking/DeckBase/DeckBase/Materials/car_park")
    def sample(key,y,mode):
        tex=E.get_material_instance_texture_parameter_value(src,key+"Texture")
        if not tex:raise RuntimeError("Missing garage atlas "+key)
        return n("TextureSample",-2092,y,texture=tex,sampler_type=mode)
    atlas=sample("BaseColor",-2060,SC)
    casting=sample("Normal",-1630,SN)
    arm=sample("MetallicRoughness",-1220,HDR)
    pos=n("WorldPosition",-4650,-334)
    face=wire(n("VertexNormalWS",-4635,-785),n("VertexInterpolator",-4150,-785))
    uv=call(n,-3360,-530,2,"""
float deck=floor((Pt.z+15.)/300.);
float2 projected=abs(Dir.z)>.72?Pt.xy:float2(Pt.x+Pt.y,-Pt.z);
return projected/354.+deck*float2(.365,.842);
""",Pt=pos,Dir=face)
    mark=call(n,-3340,990,2,"""
float2 q=abs(Dir.z)>.72?Pt.xy:float2(Pt.x+Pt.y,-Pt.z);
return q/float2(705.,812.)+floor((Pt.z+15.)/300.)*.471;
""",Pt=pos,Dir=face)
    worn=scan(n,"BayFloor/concrete_floor_worn_02",uv,-820)
    relief=scan(n,"BayFloor/concrete_floor_worn_02-n",uv,-430,SN)
    wear=scan(n,"BayFloor/concrete_floor_worn_02-arm",uv,-41,SM)
    cast=scan(n,"Poured/concrete",uv,352)
    rock=scan(n,"Poured/concrete-n",uv,738,SN)
    leak=scan(n,"PoolPlaster/damp",mark,1130)
    salt=scan(n,"Oxide/flaking",uv,1520)
    # Each level gets its own faded safety stripe. Dust and splash stay
    # below the stripe. Do not tile floor scratches onto beams or ceilings.
    coat=call(n,-1250,-1270,4,"""
float3 luma=float3(.27,.62,.11);
float floorMask=smoothstep(.72,.98,Dir.z);
float wall=1.-smoothstep(.32,.68,abs(Dir.z));
float tier=clamp(floor((Pt.z+13.)/300.),0.,5.);
float h=Pt.z-tier*300.;
float stains=saturate(.92-2.5*dot(Moisture,luma));
float paint=smoothstep(.034,.256,Flake.g+.19*dot(Agg,luma));
float3 dye=tier<.5?float3(.73,.29,.08):tier<1.5?float3(.085,.46,.48):
    tier<2.5?float3(.19,.39,.59):tier<3.5?float3(.74,.42,.11):float3(.32,.49,.27);
float band=(1.-smoothstep(17.,18.,abs(h-113.)))+.56*(1.-smoothstep(.95,1.75,abs(h-136.)));
float toe=(1.-smoothstep(18.,79.,h))*.36;
float3 cement=(.17+.84*Agg)*(.43+1.47*Atlas)*float3(.91,.93,.88);
cement*=1.-.29*stains-toe*wall;
cement*=lerp(1.,dye*1.38,wall*band*paint);
float edge=min(abs(Pt.y-555.),abs(Pt.y+858.));
float lane=min(abs(Pt.y-706.),abs(Pt.y+730.));
float tyre=1.-smoothstep(6.,14.,abs(lane-76.-2.3*sin(.009*Pt.x)));
float rim=1.-smoothstep(10.,41.,edge);
float damp=smoothstep(.24,.73,stains*.52+rim*.6+(.39-Mask.g)*.72+.27*step(1495.,Pt.z));
float3 slab=(.14+.86*Dirt)*(.124+.96*Atlas);
float grit=saturate(dot(Dirt,luma)*1.74+.12);
slab*=1.-.25*damp-.21*stains-.27*tyre*grit;
float joint=min(abs(frac(Pt.x/400.+.5)-.5)*400.,abs(frac((Pt.y+115.)/462.+.5)-.5)*462.);
float aa=max(.13,min(3.,fwidth(joint)));
float seam=(1.-smoothstep(.19,.34+aa,joint))*.34/(.32+aa);
slab*=1.-seam;
float rough=clamp(.49+.36*Mask.g-.14*tyre-.34*damp+.09*seam,.205,.89);
return float4(lerp(cement,slab,floorMask),lerp(.71+.176*Mask.g-.11*band*wall*paint,rough,floorMask));
""",Pt=pos,Dir=face,Atlas=(atlas,"RGB"),Agg=(cast,"RGB"),Dirt=(worn,"RGB"),
              Mask=(wear,"RGB"),Moisture=(leak,"RGB"),Flake=(salt,"RGB"))
    bump=call(n,-1050,88,3,"""
float floorMask=smoothstep(.72,.98,Dir.z);
float2 detail=lerp(Pour.xy*.50,Wear.xy*.67,floorMask);
return normalize(float3(Drawing.xy*.44+detail,.98));
""",Dir=face,Pour=(rock,"RGB"),Wear=(relief,"RGB"),Drawing=(casting,"RGB"))
    ao=call(n,-1060,620,1,"return saturate((.34+.66*B)*(.24+.76*A));",B=(wear,"R"),A=(arm,"R"))
    output(arm,P.MP_METALLIC,"B")
    return finish(m,n,coat,bump,ao,.41)


def signal(key):
    m,n=material(key)
    uv=n("TextureCoordinate",-3180,-206)
    plate=scan(n,"Rail/metal_plate_02",uv,-627)
    relief=scan(n,"Rail/metal_plate_02-n",uv,125,SN)
    arm=scan(n,"Rail/metal_plate_02-arm",uv,612,SM)
    if key=="Pilot":
        color=n("VectorParameter",-2332,-1230,parameter_name="Glow",default_value=u.LinearColor(0,0,0,1))
    else:
        color=n("Constant3Vector",-2252,-1374,constant=u.LinearColor(3.6,2.42,1.18,1))
    glow=call(n,-1250,-1084,3,"""
float2 v=UV-.5;
float edge=1.-smoothstep(.28,.53,length(v));
float rib=.87+.13*cos(v.x*122.);
return Tint.rgb*(.15+.85*edge)*rib*(.59+1.45*Surface.g);
""",Tint=color,Surface=(plate,"RGB"),UV=uv)
    output(glow,P.MP_EMISSIVE_COLOR)
    coat=call(n,-1135,-533,4,"return float4(float3(.043,.051,.059)+Sheet*.156,.21+R*.32);",
              Sheet=(plate,"RGB"),R=(arm,"G"))
    bump=call(n,-1024,219,3,"return normalize(float3(Detail.xy*.2,Detail.z));",Detail=(relief,"RGB"))
    ao=call(n,-1024,533,1,"return .51+.49*A;",A=(arm,"R"))
    return finish(m,n,coat,bump,ao,.48)


def build():
    structure()
    signal("Pilot")
    signal("Frost")
