"""A wet deciduous understory, rough landing and exposed cambium."""
import unreal as u
from strand_light import call,image,sample,dial,SC,SN,SM
from surfaces import L,P,E,output,wire,graph,save,grade_source

FORM=("WetBed","CrownBank","Scarp","ArchRoots","Spillway","Heartwood","VaultLeaf","Pillars","Boughs")


def skin(kind):
    earth=kind=="Loam"
    vertical=kind=="Trunk"
    m,n=graph("M_Botanic"+kind)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("tangent_space_normal",False)
    pos=n("WorldPosition",-3220,-580)
    normal=wire(n("VertexNormalWS",-3290,332),n("VertexInterpolator",-3000,337))
    layers=[]
    # Sample only the two useful planes of the trunk. Wood grain follows the
    # axis of growth even where an exposed root forms a floor.
    if earth:
        samples=[("WetDuff/mud_forest","p.xy/2.35"),("ClutchRoots/roots","p.xy/1.67")]
    else:
        samples=[("GiantBark/metasequoia_bark",v+"/1.94") for v in
                 (("p.xz","p.yz") if vertical else ("p.yx","p.zx"))]
    for i,(key,coord) in enumerate(samples):
        uv=call(n,-2460,1130*i-730,2,"float3 p=Pos.xyz*.01;return "+coord+
                "+.032*float2(sin(.41*p.y+.52*p.z+.86*p.x),sin(.31*p.x-.29*p.y));",Pos=pos)
        layers.append([sample(n,-2060+206*j,1090*i+j*292-930,key+"-"+tail,uv,s)
                       for j,(tail,s) in enumerate((("color",SC),("normal",SN),("arm",SM)))])
    uv=call(n,-2367,1432,2,"return float2(P.x+.56*P.z,P.y+.47*P.z)*.00131;",P=pos)
    moss=sample(n,-1940,1329,"GraveMoss/moss",uv,SC)
    factors=call(n,-1310,817,3,"""float3 p=Pos.xyz*.01;
float green=saturate(1.91*M.g-.11*M.r+.17+.21*sin(.34*p.x+.51*p.y-.35*p.z));
float damp=1.-smoothstep(-1.2,1.53,p.z);
float track=saturate(.48+.33*sin(.49*p.x+.33*p.y)+.18*cos(.86*p.y-.73*p.z));
return float3("""+("smoothstep(.32,.81,track)" if earth else
        "smoothstep(.29,.83,abs(N.x))" if vertical else "smoothstep(.21,.94,abs(N.y))")+
        """,green,saturate(damp+.31*track));""",Pos=pos,N=normal,M=(moss,"RGB"))
    (a,na,ma),(b,nb,mb)=layers
    colour=call(n,-686,-958,3,"""float3 base=lerp(C,D,F.x)*"""+
        ("float3(.91,1.03,.89)" if earth else "float3(.72,.81,.75)")+
        """;
float coat=F.y*"""+(".34" if earth else ".66")+""";
return lerp(base,M*float3(.74,.79,.48),coat)*(1.-F.z*.34);""",
                C=(a,"RGB"),D=(b,"RGB"),M=(moss,"RGB"),F=factors)
    axes=("float3(A.xy,0.),float3(B.xy,0.)" if earth else
          "float3(A.x,0.,A.y),float3(0.,B.xy)" if vertical else
          "float3(A.yx,0.),float3(B.y,0.,B.x)")
    grain=call(n,-643,-307,3,"float3 v=lerp("+axes+",K.x);return normalize(N+(v-dot(N,v)*N)*.83);",
        A=(na,"RGB"),B=(nb,"RGB"),K=factors,N=normal)
    rough=call(n,-695,47,1,"return clamp(.13+.73*lerp(A.g,B.g,K.x)-.25*K.z+.13*K.y,.19,.89);",
        A=(ma,"RGB"),B=(mb,"RGB"),K=factors)
    if kind=="Brook":
        # Wet the actual concave wood. Both normal layers advect downslope
        # in world space, even when the rider reverses the camera.
        clock=n("Time",-2430,2082)
        ripple=L.load_asset("/Game/Imported/Strand/Ripples/waternormals")
        one=call(n,-2020,1620,2,"return Pos.xy*float2(.0015,.0043)+float2(.41,.023)*T;",Pos=pos,T=clock)
        two=call(n,-2010,1880,2,"return Pos.yx*float2(.0054,.0021)+float2(-.046,.72)*T;",Pos=pos,T=clock)
        swell=image(n,-1490,1630,ripple,one,SN)
        cap=image(n,-1490,1880,ripple,two,SN)
        flow=call(n,-1110,1510,3,"""float3 p=Pos.xyz*.01;
float bank=abs(p.y+.083*sin(1.25*p.x+T*3.42)+.051*D.g);
float wet=1.-smoothstep(.52,1.07,bank);
float front=smoothstep(0.,.095,Amount-(54.-p.x)*.033);
return float3((A.xy+D.yx)*.134,wet*front);""",
            Pos=pos,Amount=dial(n,"Rain",2060),A=(swell,"RGB"),D=(cap,"RGB"),T=clock)
        colour=call(n,-274,-991,3,"return lerp(C,C*float3(.16,.25,.28)+float3(.005,.018,.021),F.z);",C=colour,F=flow)
        grain=call(n,-238,-464,3,"return normalize(lerp(G,N+float3(F.xy,0.),F.z));",G=grain,N=normal,F=flow)
        rough=call(n,-229,-94,1,"return lerp(R,.096+.38*abs(F.x),F.z);",R=rough,F=flow)
    output(colour,P.MP_BASE_COLOR)
    output(grain,P.MP_NORMAL)
    output(rough,P.MP_ROUGHNESS)
    output(call(n,-673,294,1,"return .05+.95*lerp(A.r,B.r,K.x);",
        A=(ma,"RGB"),B=(mb,"RGB"),K=factors),P.MP_AMBIENT_OCCLUSION)
    return save(m)


def pollen():
    m,n=graph("M_Apology")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    output(n("Constant3Vector",-289,0,constant=u.LinearColor(.32,.42,.04,1)),P.MP_BASE_COLOR)
    output(n("Constant3Vector",-309,281,constant=u.LinearColor(5.6,3.96,.46,1)),P.MP_EMISSIVE_COLOR)
    return save(m)


def assets(load,manifest,transfer,meshes):
    models={}
    for key,src in manifest["arboretum"].items():
        obj=models[key]=load(transfer/src["file"],"/Game/Imported/Canopy/"+key,u.StaticMesh)
        if key=="RainPass":
            # The scanned doorway includes a curtain of leaves across the
            # opening. Retain the stone lintel, jambs and sill for sweeps.
            slots=obj.get_editor_property("static_materials")
            for section in range(obj.get_num_sections(0)):
                slot=slots[meshes.get_lod_material_slot(obj,0,section)]
                name=str(slot.get_editor_property("material_slot_name")).lower()
                if name.startswith(("root_bark","vine_leaf")):
                    meshes.enable_section_collision(obj,False,0,section)
                    u.log(f"RainPass yielding foliage {section} {name}")
        if key.startswith("Rain") or key=="WaterCourt":
            u.DAMapAuthor.use_surface_collision(obj)
        for slot in obj.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),key)
        L.save_loaded_asset(obj,False)
    for key in FORM:
        obj=models[key]=load(transfer/manifest["geometry"][key]["file"],"/Game/Imported/Canopy/"+key,u.StaticMesh)
        if key not in ("VaultLeaf","Boughs"):
            settings=meshes.get_nanite_settings(obj)
            if settings.get_editor_property("enabled"):
                settings.set_editor_property("enabled",False)
                meshes.set_nanite_settings(obj,settings,True)
            u.DAMapAuthor.use_surface_collision(obj)
        L.save_loaded_asset(obj,False)
    return models,(skin("Loam"),skin("Trunk"),skin("Runner"),pollen(),skin("Brook"))
