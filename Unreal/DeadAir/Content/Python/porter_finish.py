"""The worn hotel upstairs, an uninsulated plant room below, and a cold water header."""
import unreal as u
from surfaces import E,L,P,graph,wire,output
from strand_light import call,image,SC,SN,HDR
from motor_finish import pbr
from exchange_finish import finish,scan
from furrow_finish import atlas


def start(key):
    m,n=graph("M_Porter"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def structure(scans,key):
    # Batches and individual actors share one world metric. Plaster and
    # wallpaper run vertically, horizontal slabs turn the print onto XY.
    m,n=start(key)
    p=n("WorldPosition",-6888,-1577)
    normal=wire(n("VertexNormalWS",-6932,-1153),n("VertexInterpolator",-6546,-1153))
    origin=n("ObjectPositionWS",-6823,-770)
    stone=key=="Flood"
    stem={"Flood":"Cement","Stone":"Brick","Pipes":"Rivet","Pressure":"Rivet",
          "Plaster":"Oxide","Carpet":"Carpet","Ceiling":"Oxide","Timber":"Walnut","Brass":"Rivet"}[key]
    period={"Flood":205.,"Stone":150.,"Pipes":244.,"Pressure":184.,"Plaster":201.,
            "Carpet":66.,"Ceiling":240.,"Timber":113.,"Brass":176.}[key]
    plane=call(n,-5533,-1563,2,"""
float3 A="""+("P-C" if key in ("Timber","Pressure","Pipes","Brass") else "P")+""";
if (abs(N.z)>.61) return A.xy;
return abs(N.x)>.6?float2(A.y,-A.z):float2(A.x,-A.z);""",P=p,N=normal,C=origin)
    uv=call(n,-4738,-1629,2,"return F/"+str(period)+";",F=plane)
    rough_uv=call(n,-4742,-85,2,"return (F+float2(.3,-.58))/float2(351.,287.);",F=plane)
    albedo,relief,masks=pbr(n,scans,stem,uv,-3705,-1747)
    dirt=scan(n,"PoolPlaster/damp",rough_uv,238)
    if key=="Plaster":
        repeat=call(n,-4721,946,2,"return P/42.;",P=plane)
        motif,warp,weft=pbr(n,scans,"Damask",repeat,-3435,595)
    else:motif,warp,weft=albedo,relief,masks
    color=call(n,-1972,-1533,4,"""
float streak=saturate(.72*M.g+.46*D.r-.21);
float mono=dot(B,float3(.27,.64,.09));
float foot=1.-smoothstep(-620.,-495.,P.z+D.r*41.);
"""+{
        "Flood":"""
float drain=(1.-smoothstep(0.,99.,abs(abs(P.y)-815.)+D.g*46.))*smoothstep(6950.,7470.,P.x)*(1.-smoothstep(8130.,8490.,P.x));
float wet=saturate((1.-smoothstep(.03,.26,D.g))*1.08+drain*.58);
float3 hue=B*float3(.83,.78,.68)*(.87-.46*wet);
float rough=lerp(.44+.39*M.g,.098+.17*M.g,wet);""",
        "Stone":"""
float damp=saturate(.47*foot+.43*(1.-D.r));
float3 hue=lerp(B,mono.xxx,.31)*float3(1.03,.93,.81)*(1.-.63*damp);
float rough=.41+.39*M.g+.076*streak;""",
        "Plaster":"""
float hem=1.-smoothstep(0.,91.,P.z+D.g*37.);
float paper=clamp(.91+.55*(J.r-.32)-.23*hem,.51,1.12);
float3 hue=B*float3(.69,.46,.4)*paper*(.77+.28*streak);
float rough=.43+.29*M.g+.17*streak;""",
        "Carpet":"""
float lane=1.-smoothstep(65.,190.,abs(P.y));
float3 hue=(B+.026)*float3(.86,.36,.32)*(.86+.23*lane+.32*streak);
float rough=.63+.18*M.g+.086*streak;""",
        "Timber":"""
float3 hue=B*float3(.86,.71,.63)*(.78+.36*streak);
float rough=.17+.36*M.g+.19*streak;""",
        "Ceiling":"""
float grey=.096+(.78+.22*streak)*mono;
float3 hue=float3(1.,.96,.81)*grey;
float rough=.52+.33*M.g;""",
        "Pressure":"""
float3 hue=lerp(B,mono.xxx,.34)*float3(.84,.87,.86)*(.67+.52*streak-.18*foot);
float rough=.21+.42*M.g+.18*streak;""",
        "Pipes":"""
float3 hue=lerp(B,mono.xxx,.56)*float3(.63,.68,.67)*(.83+.27*streak);
float rough=.23+.38*M.g+.18*streak;""",
        "Brass":"""
float3 hue=(.042+B)*float3(1.15,.88,.55)*(.87+.26*streak);
float rough=.13+.34*M.g+.22*streak;"""
    }[key]+"""
return float4(hue,clamp(rough,.11,.94));""",
        P=p,B=(albedo,"RGB"),J=(motif,"RGB"),M=(masks,"RGB"),D=(dirt,"RGB"))
    slope=.3 if stone else .44 if key in ("Pipes","Timber","Brass","Ceiling") else .68
    grain=.16 if key=="Plaster" else 0.
    shape=call(n,-1537,-68,3,f"return normalize(float3(N.xy*{slope}+W.xy*{grain},1.));",N=(relief,"RGB"),W=(warp,"RGB"))
    if key in ("Pipes","Pressure","Brass"):
        output(call(n,-712,1095,1,"return .35+.44*Wear;",Wear=(masks,"B")),P.MP_METALLIC)
    ao=call(n,-1392,530,1,"return .17+.83*X*(.9+.1*T);",X=(masks,"R"),T=(weft,"R"))
    finish(m,n,color,shape,ao,.44 if stone else .33)


# Original glTF UVs and packed wear stay on the travelling car, wheel and
# luggage. Fine scans tile independently and never move in world space.
MODELS={
    "Inlay":("Hotel","Inlay","floor_tile","0","Marble",2.6),
    "Crimson":("Hotel","Crimson","long_rug0","","Carpet",8.7),
    "Runner":("Stage","Runner","hotel-corridor-floor","","Carpet",4.1),
    "Counter":("Hotel","Porter","reception_desk","","Walnut",4.5),
    "Basket":("Hotel","Linen","basket0","","Linen",8.6),
    "Marble":("Hotel","Marble","wall_marble","0","Marble",4.8),
    "Flute":("Hotel","Flute","column","0","Marble",3.5),
    "Coffer":("Hotel","Coffer","ceiling_tile","0","Walnut",3.6),
    "GuestLeaf":("Hotel","GuestLeaf","hotel-corridor-door-wall","","Walnut",2.3),
    "Wainscot":("Stage","Wainscot","hotel-corridor-wall","","Paper",1.9),
    "Rocker":("Suburb","Rocker","double_light_switch0","","Cement",1.3),
    "Manifold":("Power","Manifold","boiler0","","Rivet",3.6),
    "Vessel":("Power","Vessel","boiler0","","Rivet",3.8),
    "Bleed":("Power","Bleed","boiler0","","Oxide",1.9),
    "Rinse":("Power","Bleed","boiler0","","Rivet",1.9),
    "Steam":("Sets","Steam","body","","Rivet",3.6),
    "Switchboard":("Power","Junction","body","","Rivet",2.3),
    "Elevator":("Hotel","LiftHall","hotel-corridor-lift-lobby","","Walnut",2.75),
}


def fixture(scans,key):
    m,n=start(key)
    family,mesh,stem,suffix,finish_scan,tile=MODELS[key]
    if key in ("GuestLeaf","Wainscot","Basket","Runner","Crimson"):
        m.set_editor_property("two_sided",True)
    uv=n("TextureCoordinate",-4870,-998,u_tiling=tile,v_tiling=tile)
    surface,fibre,arm=pbr(n,scans,finish_scan,uv,-3214,-1293)
    if key in ("Coffer","Flute","Steam","Switchboard"):
        original=n("TextureCoordinate",-4772,-2405)
        def part(name,mode,y):
            ref=L.load_asset(f"/Game/Imported/{family}/{mesh}/{mesh}/Textures/{name}")
            if not ref:raise RuntimeError("Hotel layer "+name)
            return image(n,-3523,y,ref,original,mode)
        base=part(stem+"_color"+suffix,SC,-2961)
        if key in ("Steam","Switchboard"):
            # These utility exports have no ORM or AO. Preserve its original
            # colour and use the plate scan for the metal response.
            packed=arm
            bumps=fibre
        else:
            packed=part(stem+"_orm"+suffix,HDR,-2426)
            bumps=fibre
    else:
        base,bumps,packed=atlas(n,mesh,stem,family,suffix)
    leading=key in ("Inlay","Marble","Flute","Coffer")
    steel=key in ("Steam","Manifold","Vessel","Switchboard","Rinse","Bleed")
    # A single instance in the model can contain ornamental inserts, polished
    # edging, paint and metal parts. Use the source mask to separate them.
    tint=call(n,-1711,-1800,4,"""
float grey=max(.0001,dot(B,float3(.29,.61,.10)));
float film=saturate(.39+.44*(A.g-.44)+.65*(D.r-.34));
float chair=smoothstep(.19,.7,M.b);
float marble=smoothstep(.10,.35,grey);
float wear=saturate(.49*M.g+.58*film);
"""+{
        "Inlay":"""
float edge=1.-smoothstep(.135,.49,M.g);
float3 hue=B*lerp(float3(.64,.65,.67),float3(.97,.96,.95),marble)*(.76+.39*D.r);
float rough=.086+.126*M.g+.144*film+.03*marble-.018*edge;""",
        "Marble":"""
float3 hue=lerp(B,grey.xxx,.14)*float3(.88,.91,.93)*(.72+.46*D.r);
float rough=.14+.21*M.g+.21*film;""",
        "Flute":"""
float3 hue=B*float3(.93,.93,.94)*(.75+.32*D.r);
float rough=.19+.24*M.g+.19*film;""",
        "Coffer":"""
float3 hue=B*float3(.79,.78,.77)*(.89+.41*D.r);
float rough=.21+.35*M.g+.18*film;""",
        "Crimson":"""
float3 hue=lerp(B,grey.xxx,.11)*float3(.77,.72,.68)*(.64+.58*film);
float rough=.54+.15*A.g+.16*M.g;""",
        "Runner":"""
float3 hue=lerp(B,grey.xxx,.15)*float3(.83,.8,.79)*(.61+.83*film);
float rough=.59+.12*M.g+.16*film;""",
        "Basket":"""
float pale=smoothstep(.085,.26,grey);
float3 hue=lerp(B*.79,B*float3(.82,.85,.86)*(.72+.61*D.b),pale);
float rough=lerp(.31+.32*M.g,.57+.32*A.g,pale);""",
        "Counter":"""
float3 hue=lerp(B*float3(.87,.83,.75),B*float3(.87,.81,.73)*(.64+1.04*D.r),1.-marble);
float rough=.143+.22*M.g+.204*film+.039*marble;""",
        "Wainscot":"""
float3 hue=B*float3(.81,.79,.71)*(.7+.51*D.r);
float rough=.26+.35*M.g+.2*film;""",
        "GuestLeaf":"""
float3 hue=lerp(B*float3(.92,.87,.82)*(.71+.89*D.r),B*.86,marble);
float rough=.18+.24*M.g+.2*film;""",
        "Elevator":"""
float3 hue=lerp(B*(.69+.93*D.r),B,chair)*float3(.89,.86,.82);
float rough=.145+.28*M.g+.171*wear;""",
        "Rocker":"""
float3 hue=lerp(B,grey.xxx,.48)*float3(.89,.85,.77)*(.75+.63*D.g);
float rough=.23+.32*M.g+.143*film;""",
        "Rinse":"""
float3 enamel=float3(.037,.186,.219)*(.84+1.22*grey);
float3 hue=lerp(enamel,D*.82,smoothstep(.39,.7,D.g));
float rough=.21+.36*wear;""",
        "Bleed":"""
float3 hue=lerp(B,float3(.48,.071,.029)*(.45+grey),.67)*(.77+.53*D.r);
float rough=.24+.4*wear;""",
        "Manifold":"""
float3 hue=lerp(B,grey.xxx,.29)*float3(.86,.78,.71)*(.76+.69*D.g);
float rough=.25+.41*wear;""",
        "Vessel":"""
float3 hue=lerp(B,D,.162)*float3(.8,.79,.77)*(.77+.64*film);
float rough=.187+.44*wear;""",
        "Switchboard":"""
float3 hue=lerp(B,grey.xxx,.32)*(.67+.68*film);
float rough=.24+.4*wear;""",
        "Steam":"""
float3 hue=lerp(B,grey.xxx,.46)*float3(.78,.81,.82)*(.71+.81*D.r);
float rough=.19+.51*A.g+.12*film;""",
    }[key]+"""
return float4(hue,clamp(rough,.105,.91));""",
           B=(base,"RGB"),M=(packed,"RGB"),A=(arm,"RGB"),D=(surface,"RGB"))
    grain=.14 if leading else .29 if steel else .34
    weight=.29 if key in ("Steam","Switchboard","Coffer","Flute") else .9
    shape=call(n,-1288,-42,3,f"return normalize(float3(N.xy*{weight}+J.xy*{grain},max(.42,N.z)));",
               N=(bumps,"RGB"),J=(fibre,"RGB"))
    if key not in ("Runner","Crimson","Wainscot"):
        metal="return .27+.47*M.b;" if steel else "return .83*M.b;"
        output(call(n,-623,918,1,metal,M=(packed,"RGB")),P.MP_METALLIC)
    ao=call(n,-1148,570,1,"return .18+.82*K*(.92+.08*A);",K=(packed,"R"),A=(arm,"R"))
    finish(m,n,tint,shape,ao,.46 if leading else .36)




def vapour():
    # Integrate the view segment inside the plume. Its exit face is only
    # a raster bound. Opaque pipes, people and the floor clip the integral
    # even when the camera is inside. No camera-facing sprites.
    m,n=graph("M_PorterVapour")
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    m.set_editor_property("two_sided",True)
    m.set_editor_property("disable_depth_test",True)
    sample=L.load_asset("/Game/Imported/Surfaces/PoolPlaster/damp")
    tex=n("TextureObject",-3013,1371,texture=sample,sampler_type=SC)
    mist=call(n,-1552,-621,4,"""
if (Side>0.) return float4(0.,0.,0.,0.);
float3 ray=P-Eye;
float farFace=length(ray);
ray/=max(farFace,.02);
float endAt=farFace*saturate(Opaque/max(Surface,.1));
float3 origin=Eye-Centre;
float b=-dot(origin,ray);
float extent=sqrt(max(0.,229.*229.-dot(origin,origin)+b*b));
float start=max(0.,b-extent);
float ds=(min(b+extent,endAt)-start)/16.;
if (ds<=.001) return float4(0.,0.,0.,0.);
bool cold=Centre.x>7820.;
float3 col=0.;
float transmit=1.;
float speed=cold?1.:-1.;
[loop] for(int i=0; i<16; ++i) {
    float3 q=origin+(start+ds*(i+.5))*ray;
    float2 uv=float2(.93*q.x+.41*q.y,q.z+T*speed*47.)*.0053;
    float2 swirl=Texture2DSampleLevel(Curl,CurlSampler,uv+float2(.13,.11)*T,1.).rg;
    float grain=Texture2DSampleLevel(Curl,CurlSampler,float2(q.y-.21*q.z+.13*q.x,q.x+q.z)*.013+swirl*.19+float2(-.113,.41)*T,1.).r;
    float scatter=saturate(.86*swirl.x+.65*grain+.34*swirl.y);
    float core=cold?172.:151.;
    float z=clamp((170.-speed*q.z)/309.,0.,1.);
    float3 w=q;
    w.xy+=float2(29.*sin(.025*q.z+T*1.31),18.*cos(.02*q.z-T*1.97))*(.15+.85*z);
    w.xy+=float2(16.,32.)*(swirl-.42);
    float billow=1.-smoothstep(.14,1.03,length(w*float3(1.03,.93,.94))/core+.52*(.39-scatter));
    float stream=1.-smoothstep(.07,.89,length(w.xy)/(13.+86.*z));
    float taper=smoothstep(-151.,-110.,q.z)*(1.-smoothstep(136.,196.,q.z));
    float density=(.79*billow+1.05*stream)*taper*(.29+1.76*scatter);
    float a=1.-exp(-.0149*density*ds);
    float beam=saturate(.25+.37*scatter+.0031*q.z+.42*stream);
    float3 tint=cold?lerp(float3(.047,.086,.12),float3(.38,.63,.78),beam):
                     lerp(float3(.126,.095,.077),float3(.87,.62,.39),beam);
    tint*=cold?float3(6.18,5.27,4.58):float3(4.53,4.79,5.02);
    col+=transmit*a*tint;
    transmit*=1.-a;
}
return float4(col/max(.001,1.-transmit),1.-transmit);""",
        P=n("WorldPosition",-3169,-1494),Eye=n("CameraPositionWS",-3157,-962),
        Centre=n("ObjectPositionWS",-3166,-741),Side=n("TwoSidedSign",-3223,-471),
        Surface=n("PixelDepth",-3206,-137),Opaque=n("SceneDepth",-3177,215),
        T=n("Time",-3223,655),Curl=tex)
    output(wire(mist,n("ComponentMask",-499,-227,r=True,g=True,b=True,a=False)),P.MP_EMISSIVE_COLOR)
    output(wire(mist,n("ComponentMask",-502,376,r=False,g=False,b=False,a=True)),P.MP_OPACITY)
    from surfaces import save
    return save(m)


def build(scans):
    vapour()
    for key in ("Stone","Plaster","Pressure","Pipes","Flood","Carpet","Ceiling","Timber","Brass"):
        structure(scans,key)
    for key in MODELS:fixture(scans,key)
