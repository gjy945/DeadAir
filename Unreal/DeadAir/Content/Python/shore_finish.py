"""Rain, worn paint and the tide line at the L188 / L048 handoff."""
import unreal as u
import strand_light
from crossing_finish import import_scans
from strand_light import call,channel,image,sample,SC,SN,SM
from surfaces import E,P,FOLDER,graph,wire,output,save


def finish(n,coat,normal,ao,specular):
    rgb=wire(coat,n("ComponentMask",-380,-400,r=True,g=True,b=True,a=False))
    sheen=wire(coat,n("ComponentMask",-387,71,r=False,g=False,b=False,a=True))
    output(rgb,P.MP_BASE_COLOR)
    output(sheen,P.MP_ROUGHNESS)
    output(normal,P.MP_NORMAL)
    output(ao,P.MP_AMBIENT_OCCLUSION)
    output(n("Constant",-248,670,r=specular),P.MP_SPECULAR)


def layers(n,scans,key,uv):
    return [image(n,-2600,-966+j*342,scans[key+suffix],uv,kind)
            for j,(suffix,kind) in enumerate((("Color",SC),("NormalDX",SN),("Masks",SM)))]


def wall(scans,key):
    # A wall crosses multiple storeys. Meter from the nearest slab, never
    # the bounds of a mesh. Window piers and lintels have different bounds.
    facade=key=="M_WardRunoff"
    m,n=graph(key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    p=n("WorldPosition",-4180,30)
    uv=call(n,-3510,-730,2,"return float2(P.x+P.y,-P.z)/302.;",P=p)
    tide=call(n,-3510,90,2,"return float2((P.x+P.y)/655.,-P.z/592.);",P=p)
    fine=call(n,-3510,860,2,"return float2((P.x+P.y+.53*P.z),(-P.z+.27*P.y-.70*P.x))/169.;",P=p)
    blue,bump,mask=layers(n,scans,"Weathering",uv)
    rain=sample(n,-2650,194,"PoolPlaster/damp",tide,SC)
    lime=sample(n,-2640,532,"LimeStucco/white",fine,SC)
    sand=sample(n,-2615,994,"LimeStucco/white-n",fine,SN)
    trim=call(n,-1800,-347,4,"""float z=frac((P.z+.5)/450.)*450.;
float d=saturate(1.02-4.2*Rain.g);
float wear=smoothstep(.35,.72,Plaster.g*.48+M.g*.32+.29*d+.25*Plaster.r);
float rim=1.-smoothstep(1.8,2.,abs(z-128.));
float toe=1.-smoothstep(10.,11.2,z);
float3 bone=lerp(float3(.55,.51,.415),float3(.82,.77,.675),saturate(Rain.g*2.6));
float3 white=bone*(.48+.90*Plaster.g);
float3 blue=lerp(Blue*float3(.57,.68,.74),white,.12+wear*.40);
"""+("""float lateral=abs(P.x)>abs(P.y)?P.y:P.x;
float x=abs(frac(lateral/600.+.5)-.5)*600.;
float trace=1.-smoothstep(0.,18.+28.*d,abs(x-99.));
float sill=trace*smoothstep(5.,62.,z)*(1.-smoothstep(69.,81.,z));
float retained=1.-smoothstep(12.,154.,P.z);
float rain=saturate(.25*d+.64*sill+.54*retained+.22*smoothstep(377.,438.,z));
float3 pigment=lerp(white*.85,blue,.15+.51*retained);
return float4(pigment*lerp(float3(.89,.92,.91),float3(.32,.37,.31),rain),
              .64+.23*M.g-.23*rain);""" if facade else """
float height=128.+.31*(Plaster.r-.5)+.72*(Rain.g-.25);
float under=1.-smoothstep(height-.31,height+.31,z);
float3 paint=lerp(white,blue*.79,under);
paint=lerp(paint,float3(.061,.079,.070),saturate(rim*.62+toe*.84));
float damp=(1.-smoothstep(0.,54.+43.*d,z))*(.31+.34*d);
paint*=.91+.18*Plaster.r-.14*d-damp;
return float4(paint,clamp(.58+.29*M.g-.25*under-.135*rim-.15*damp,.32,.93));"""),
            P=p,Rain=(rain,"RGB"),Plaster=(lime,"RGB"),Blue=(blue,"RGB"),M=(mask,"RGB"))
    normal=call(n,-915,136,3,"return normalize(float3(A.xy*.48+B.xy*.21,max(A.z,.62)));",
                A=(bump,"RGB"),B=(sand,"RGB"))
    finish(n,trim,normal,channel(n,mask,"R"),.325)
    return save(m)


def ceramic(scans):
    m,n=graph("M_NursesTile")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    p=n("WorldPosition",-4100,-386)
    uv=call(n,-3450,-767,2,"return (P.xy+P.z*float2(.7,.54))/158.;",P=p)
    patch=call(n,-3390,112,2,"return (P.xy+P.z*float2(.3,.7))/573.;",P=p)
    grit=call(n,-3390,897,2,"return (P.xy-P.z*float2(.2,.3))/129.;",P=p)
    tiles,bump,mask=layers(n,scans,"Porcelain",uv)
    wear=sample(n,-2611,147,"NursesTile/ward",patch,SC)
    soft=sample(n,-2611,483,"StormRunoff/rain-arm",patch,SM)
    relief=sample(n,-2601,920,"NursesTile/ward-n",grit,SN)
    # Retain the wet strip by the drain and a duller trolley track in the
    # centre of the gallery. No painted highlights or self illumination.
    coat=call(n,-1120,-586,4,"""
float3 c=lerp(A,A.g*float3(.924,1.,.94),.67);
float stripe=min(abs(abs(P.x)-1200.),abs(P.y-2520.));
float traffic=1.-smoothstep(48.,156.,stripe+74.*(Wear.g-.22));
float damp=smoothstep(.16,.70,(1.-Gloss)*.54+.46*(1.-Wear.r));
float seam=1.-smoothstep(.05,.16,A.g);
float stain=.16*damp+.21*(1.-M.r);
return float4(c*(.72+.65*Wear.g-stain+.063*traffic),
    clamp(.25+.39*M.g+.11*traffic+.29*seam-.19*damp,.174,.77));""",
        P=p,A=(tiles,"RGB"),M=(mask,"RGB"),Wear=(wear,"RGB"),Gloss=(soft,"G"))
    normal=call(n,-911,223,3,"return normalize(float3(A.xy*.64+B.xy*.17,max(A.z,.58)));",
                A=(bump,"RGB"),B=(relief,"RGB"))
    # Probe above the floor at the height of a caster and a cabinet. Using
    # world distance keeps the penumbra anchored when the camera moves.
    def surface(height,y):
        at=call(n,-2160,y,3,f"return P+float3(0.,0.,{height:.1f});",P=p)
        return wire(at,n("DistanceToNearestSurface",-1760,y))
    contact=call(n,-1030,905,1,"""float a=1.-smoothstep(1.5,17.,Foot);
float b=1.-smoothstep(6.,39.,Top);
return saturate(.63*a+.45*b);""",Foot=surface(24.,1440),Top=surface(61.,1780))
    shaded=call(n,-696,-549,4,"return float4(Tile.rgb*(1.-.32*Shade),Tile.a);",
                Tile=coat,Shade=contact)
    ao=call(n,-764,620,1,"return AO*(1.-.53*Shade);",AO=(mask,"R"),Shade=contact)
    finish(n,shaded,normal,ao,.39)
    return save(m)


def pier(scans):
    m,n=graph("M_TidalDeck",FOLDER+"/Shore")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    p=n("WorldPosition",-4138,-397)
    uv=call(n,-3440,-756,2,"return (P.xy+P.z*float2(.24,-.48))/215.;",P=p)
    stain=call(n,-3440,132,2,"return (P.xy+P.z*float2(.68,-.55))/469.;",P=p)
    grain,bump,mask=layers(n,scans,"Pier",uv)
    sun=sample(n,-2611,191,"WakeOak/weathered",stain,SC)
    brine=sample(n,-2611,523,"StormRunoff/rain",stain,SC)
    coat=call(n,-1020,-608,4,"""float g=dot(A,float3(.28,.58,.14));
float3 oak=lerp(A,g*float3(1.17,1.,.84),.79);
float3 bare=lerp(W,W.g*float3(1.05,1.02,.99),.61);
float edges=1.-smoothstep(82.,121.,P.z);
float soak=edges*smoothstep(.06,.56,R.g+W.r*.61);
float3 lumber=oak*(.68+.74*W.g)+.27*bare;
return float4(lumber*(.92-.38*soak),clamp(.36+.48*M.g-.45*soak,.195,.84));""",
        P=p,A=(grain,"RGB"),W=(sun,"RGB"),R=(brine,"RGB"),M=(mask,"RGB"))
    normal=call(n,-905,211,3,"return normalize(float3(A.xy*.81,max(A.z,.53)));",A=(bump,"RGB"))
    finish(n,coat,normal,channel(n,mask,"R"),.374)
    return save(m)


def apply(project,keys,masters,repair,load):
    scans=import_scans(project,keys,repair,load,folder="Shore")
    if repair:
        for key in ("M_LimeStucco","M_PoolPlaster","M_WardRunoff"):wall(scans,key)
        ceramic(scans)
        pier(scans)
        strand_light.littoral()
        strand_light.outcrop()
    for key in masters:
        mat=load("Imported/Surfaces/"+key)
        for pin in (P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION):
            if not E.get_material_property_input_node(mat,pin):raise RuntimeError(f"Unconnected {key} {pin}")
        if E.get_material_property_input_node(mat,P.MP_EMISSIVE_COLOR):raise RuntimeError("Emissive "+key)
        u.log("ShoreMaterials "+key+" PASS")
