"""The neon hospital. Match photographic scales across contiguous walls and both service loops."""
import unreal as u
from surfaces import E,L,P,FOLDER,graph,wire,output
from strand_light import call,SN,SM
from exchange_finish import finish,scan
from motor_finish import pbr
from furrow_finish import atlas


def begin(key):
    m,n=graph("M_Orderly"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


HALL={
    "Chip":("Aggregate",207.),
    "Dado":("Ceramic",128.),
    "Lime":("Plaster",201.),
    "Baffle":("Ceiling",314.),
    "Bumper":("Tyre",141.),
    "Kick":("Enamel",111.),
    "Trim":("Enamel",165.),
    "Button":("Enamel",48.),
    "Seam":("Tyre",115.),
    "Grille":("Enamel",111.),
    "Concrete":("Form",196.),
    "Road":("Traffic",237.),
    "Ramp":("Form",201.),
    "Paper":("Paper",22.),
}


def shell(scans,key):
    m,n=begin(key)
    name,size=HALL[key]
    p=n("WorldPosition",-7350,-1535)
    fixed=key in ("Chip","Dado","Lime","Concrete","Road","Ramp","Baffle")
    up=wire(n("VertexNormalWS",-7320,-401),n("VertexInterpolator",-6931,-401))
    center=n("ObjectPositionWS",-7285,-170)
    planar=call(n,-6440,-887,2,"""
float3 Q="""+("P" if fixed else "P-A")+""";
return abs(N.z)>.62?Q.xy:float2(abs(N.x)>.6?Q.y:Q.x,-Q.z);
""",P=p,A=center,N=up)
    uv=call(n,-5627,-1460,2,f"return U/{size}+float2(.113,.335);",U=planar)
    worn=call(n,-5637,-514,2,"return float2(.00374*U.y+.00085*U.x,-.0031*U.x)+.51;",U=planar)
    long=call(n,-5636,116,2,"return float2(.00282*U.x,.00233*U.y+.0013*U.x);",U=planar)
    if name=="Ceiling":
        top="Ceiling/OfficeCeiling001_4K-JPG"
        base=scan(n,top+"_Color",uv,-2361)
        normal=scan(n,top+"_NormalGL",uv,-1932,SN)
        arm=scan(n,top+"_Roughness",uv,-1528,SM)
    else:base,normal,arm=pbr(n,scans,name,uv,-4610,-2312)
    oxide=scan(n,"Mill/WearColor",worn,23)
    damp=scan(n,"PoolPlaster/damp",long,427)
    # Spatially continuous trolley polish. Break the reflection into patches
    # with the chipped pigment and worn cement photos. Leave margins dry.
    cement,bump,pits=pbr(n,scans,"Cement",worn,-4330,976)
    tint=call(n,-1328,-1406,4,"""
float grey=dot(B,float3(.245,.65,.105));
float chip=dot(W,float3(.31,.5,.19));
float old=saturate(.11+.5*S.g+.33*D.g);
float scuff=saturate(.8*chip+.28*(1.-D.r)+.29*S.r-.12);
float streak=abs(abs(P.y)-512.);
float lane=1.-smoothstep(61.,168.,streak+89.*(D.g-.46));
float edge=1.-smoothstep(0.,72.,abs(P.z-117.)+D.r*34.);
float damp=saturate(.15+.65*(1.-D.g)+.61*(S.r-.57));
"""+{
        "Chip":"""
float wash=saturate(.76*scuff+.22*lane+.37*damp);
float3 base=lerp(B,grey.xxx,.74);
float3 tone=lerp(float3(.63,.69,.71),float3(.38,.61,.59),lane*.51);
float3 col=base*tone*(1.27-.47*wash+.19*old);
float rough=lerp(.25+.35*M.g,.079+.109*M.g,smoothstep(.21,.85,wash));""",
        "Lime":"""
float3 col=lerp(B,grey.xxx,.77)*float3(.61,.68,.69)*(1.29-.33*old-.3*edge);
col=lerp(col,C*float3(.77,.72,.62),smoothstep(.53,.87,scuff+edge*.06)*.44);
float rough=.35+.38*M.g+.11*old;""",
        "Dado":"""
float3 sea=lerp(float3(.27,.51,.49),float3(.17,.36,.4),smoothstep(-.19,.16,D.g-.39));
float3 col=lerp(B,grey.xxx,.71)*sea*(1.37-.29*scuff-.32*(1.-smoothstep(0.,32.,P.z)));
float rough=.17+.24*M.g+.09*old-.079*damp;""",
        "Baffle":"""
float3 col=lerp(B,grey.xxx,.64)*float3(.62,.69,.73)*(.95+.18*old-.29*damp);
float rough=.47+.31*M.r+.1*scuff;""",
        "Bumper":"""
float3 col=(.021+grey*1.81)*float3(.51,.67,.63)*(.8+.42*old);
float rough=.21+.4*M.g+.08*scuff;""",
        "Seam":"""
float3 col=(.023+grey*1.2)*float3(.51,.77,.8)*(.61+.68*scuff);
float rough=.22+.29*M.g+.07*old;""",
        "Trim":"""
float3 col=(.091+grey*1.56)*float3(.74,.82,.79)*(.68+.54*old);
float rough=.22+.31*M.g+.13*scuff;""",
        "Kick":"""
float3 col=(.06+grey*.89)*float3(.86,.89,.91)*(.63+.58*scuff);
float rough=.19+.39*M.g+.06*old;""",
        "Button":"""
float3 col=(.1+grey*1.49)*float3(.98,.94,.86)*(.82+.5*scuff);
float rough=.13+.36*M.g+.09*old;""",
        "Grille":"""
float joint=1.-smoothstep(.033,.082,abs(frac((U.y+4.)/8.)-.5));
float3 col=lerp(B,grey.xxx,.52)*(.56+.61*old)*(1.-.68*joint);
float rough=.26+.31*M.g+.15*scuff;""",
        "Concrete":"""
float3 col=lerp(B,grey.xxx,.54)*float3(.77,.79,.81)*(.87+.34*old-.42*damp);
float rough=.39+.32*M.g-.17*damp;""",
        "Ramp":"""
float3 col=(.49*C+.69*B)*float3(.77,.82,.79)*(.62+.57*old-.31*damp);
float rough=.29+.4*M.g-.18*damp;""",
        "Road":"""
float wet=smoothstep(.34,.77,damp+.16*scuff);
float3 col=lerp(B,grey.xxx,.33)*float3(.75,.81,.86)*(.93+.21*old-.41*wet);
float rough=lerp(.38+.38*M.g,.13+.12*M.g,wet);""",
        "Paper":"""
float3 col=lerp(B,grey.xxx,.36)*float3(.95,.9,.79)*(.86+.24*old);
float rough=.61+.19*M.g;"""
    }[key]+"""
return float4(col,clamp(rough,.08,.91));""",P=p,U=planar,B=(base,"RGB"),M=(arm,"RGB"),D=(damp,"RGB"),
              S=(pits,"RGB"),C=(cement,"RGB"),W=(oxide,"RGB"))
    depth={"Lime":.18,"Baffle":.41,"Dado":.64,"Chip":.36,"Ramp":.53,"Road":.71}.get(key,.31)
    add=.23 if key in ("Ramp","Concrete") else .068 if key in ("Lime","Chip","Road") else .026
    norm=call(n,-1355,-61,3,f"return normalize(float3(N.xy*{depth}+F.xy*{add},1.));",
              N=(normal,"RGB"),F=(bump,"RGB"))
    ao=call(n,-1007,721,1,"return .84+.16*S;" if key=="Baffle" else "return .19+.81*A*(.92+.08*S);",
            A=(arm,"R"),S=(pits,"R"))
    if name=="Enamel":output(call(n,-514,1354,1,"return .22+.33*K;",K=(arm,"B")),P.MP_METALLIC)
    finish(m,n,tint,norm,ao,.415)

# Only the opaque section is replaced. The door portholes, drip glass,
# bed curtains, emissive phone digits and monitor screens keep their slots.
KITS={
    "Leaf":("Ward","MedicalL","hospital-ward","Enamel",4.1),
    "Frame":("Ward","Bed1","hospital-ward","Enamel",3.4),
    "Bottle":("Ward","Drip","hospital0","Enamel",2.4),
    "Rack":("Ward","Telemetry","hospital-ward","Enamel",3.3),
    "Folding":("Ward","Screen","hospital0","Sheet",11.6),
    "Trolley":("Tide","Gurney","hospital0","Sheet",9.1),
    "Seat":("Tide","Wheelchair","hospital0","Tyre",5.7),
    "Operating":("Tide","Surgical","hospital0","Enamel",4.5),
    "Intake":("Ward","Admitting","reception_desk","Enamel",3.7),
    "Extension":("Ward","Bakelite","office-desk-phone","Tyre",2.2),
    "Bank":("Ward","DrawerBank","lab_bench_drawers","Enamel",3.6),
    "Sink":("Ward","StationSink","lab_bench_sink","Enamel",3.6),
    "Cabinet":("Ward","Locker","locker-room-tall-lockers","Enamel",3.8),
    "Linen":("Hotel","Linen","basket0","Sheet",10.1),
    "Switch":("Sets","LightSwitch","light_switch0","Enamel",1.2),
}


def equipment(scans,key):
    m,n=begin(key)
    family,model,stem,kind,repeat=KITS[key]
    raw,norm,orm=atlas(n,model,stem,family,"_256" if key=="Extension" else "")
    uv=n("TextureCoordinate",-5410,-1221,u_tiling=repeat,v_tiling=repeat)
    layer,pit,mask=pbr(n,scans,kind,uv,-4135,-1219)
    coat=call(n,-2011,-1989,4,"""
float l=dot(B,float3(.255,.64,.105));
float f=dot(D,float3(.255,.64,.105));
float3 dull=lerp(B,l.xxx,.27);
float scuff=saturate(.64*A.g+.51*M.g-.24+f*.39);
float paint=smoothstep(.11,.67,l)*(1.-smoothstep(.06,.33,abs(B.r-B.b)));
float keep=saturate(.68+.43*scuff);
"""+{
        "Leaf":"""
float3 col=lerp(dull*.96,l*float3(.49,.66,.66),paint)*keep;
float rough=.18+.24*M.g+.19*scuff;""",
        "Frame":"""
float3 col=dull*lerp(float3(.87,.87,.86),float3(.63,.77,.76),paint)*keep;
float rough=.212+.31*M.g+.16*scuff;""",
        "Bottle":"""
float3 col=dull*float3(.76,.85,.87)*keep;
float rough=.16+.38*M.g+.11*scuff;""",
        "Rack":"""
float3 col=lerp(dull,float3(.63,.71,.68)*l,paint)*keep;
float rough=.22+.38*M.g+.13*scuff;""",
        "Folding":"""
float3 col=dull*float3(.69,.85,.83)*(.7+1.33*f);
float rough=.35+.27*M.g+.16*scuff;""",
        "Trolley":"""
float3 col=dull*float3(.71,.83,.82)*(.83+f*.72);
float rough=lerp(.19+.37*M.g,.61+.12*scuff,paint);""",
        "Seat":"""
float3 col=dull*float3(.75,.8,.83)*(.83+f*.91);
float rough=.2+.43*M.g+.13*scuff;""",
        "Operating":"""
float3 col=lerp(dull,l*float3(.73,.82,.83),paint)*keep;
float rough=.13+.36*M.g+.11*scuff;""",
        "Intake":"""
float3 col=lerp(dull*.82,(D*.48+.22*l)*float3(.71,.89,.88),paint*.68)*keep;
float rough=.17+.39*M.g+.14*scuff;""",
        "Extension":"""
float3 col=dull*float3(.79,.77,.71)*(.82+.52*scuff);
float rough=.15+.24*M.g+.14*scuff;""",
        "Bank":"""
float3 col=lerp(dull*.91,l*float3(.55,.72,.71),paint)*keep;
float rough=.21+.31*M.g+.15*scuff;""",
        "Sink":"""
float3 col=lerp(dull*.91,l*float3(.71,.78,.72),paint)*keep;
float rough=.16+.31*M.g+.14*scuff;""",
        "Cabinet":"""
float3 col=lerp(dull*.83,D,l*.33)*float3(.71,.89,.86)*keep;
float rough=.19+.35*M.g+.23*scuff;""",
        "Linen":"""
float3 col=dull*float3(.68,.77,.78)*(.78+.72*f);
float rough=.33+.36*M.g+.1*scuff;""",
        "Switch":"""
float3 col=lerp(dull,l*float3(.77,.73,.63),paint)*keep;
float rough=.15+.33*M.g+.16*scuff;"""
    }[key]+"""
return float4(col,clamp(rough,.135,.84));""",B=(raw,"RGB"),M=(orm,"RGB"),D=(layer,"RGB"),A=(mask,"RGB"))
    bump=.28 if kind=="Sheet" else .135
    relief=call(n,-1975,-545,3,f"return normalize(float3(N.xy*.94+F.xy*{bump},max(.28,N.z)));",
                N=(norm,"RGB"),F=(pit,"RGB"))
    ao=call(n,-1427,217,1,"return .12+.88*K*(.93+.07*S);",K=(orm,"R"),S=(mask,"R"))
    output(call(n,-729,781,1,"return .81*K;",K=(orm,"B")),P.MP_METALLIC)
    finish(m,n,coat,relief,ao,.4)


def build(scans):
    for key in HALL:shell(scans,key)
    for key in KITS:equipment(scans,key)
