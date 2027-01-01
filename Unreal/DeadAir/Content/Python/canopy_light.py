"""A wet deciduous understory, rough landing and exposed cambium."""
import unreal as u
from strand_light import call,image,sample,dial,SC,SN,SM
from surfaces import L,P,E,output,wire,graph,save,grade_source

FORM=("WetBed","CrownBank","Scarp","ArchRoots","Spillway","Heartwood","VaultLeaf","Pillars","Boughs")


def skin(kind,scans=None):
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
    if scans:
        # Independent scans for litter and damp topsoil. Keep both projections
        # of a vertical bole in the same family; the root bed is rougher.
        if earth:samples=[("Humus","p.xy/2.95"),("Sedge","p.xy/1.94")]
        elif vertical:samples=[("Bole","p.xz/2.18"),("Ribs","p.yz/2.06")]
        elif kind=="Brook":samples=[("Bank","p.yx/1.76"),("Peel","p.zx/1.59")]
        else:samples=[("Mat","p.yx/2.21"),("Peel","p.zx/1.91")]
    for i,(key,coord) in enumerate(samples):
        uv=call(n,-2460,1130*i-730,2,"float3 p=Pos.xyz*.01;return "+coord+
                "+.032*float2(sin(.41*p.y+.52*p.z+.86*p.x),sin(.31*p.x-.29*p.y));",Pos=pos)
        if scans:
            layers.append([image(n,-2060+206*j,1090*i+j*292-930,scans[key+tail],uv,s)
                           for j,(tail,s) in enumerate((("Color",SC),("NormalDX",SN),("Masks",SM)))])
            continue
        layers.append([sample(n,-2060+206*j,1090*i+j*292-930,key+"-"+tail,uv,s)
                       for j,(tail,s) in enumerate((("color",SC),("normal",SN),("arm",SM)))])
    uv=call(n,-2367,1432,2,"return float2(P.x+.56*P.z,P.y+.47*P.z)*.00131;",P=pos)
    coat="Moss" if vertical or kind=="Brook" else "Arch"
    moss=image(n,-1940,1329,scans[coat+"Color"],uv,SC) if scans else sample(n,-1940,1329,"GraveMoss/moss",uv,SC)
    # The same rock scan supplies fissures at the base of the bark and a
    # softer edge for the moss. Trail wear follows upward-facing surfaces.
    pores=image(n,-1944,1635,scans[coat+"Masks"],uv,SM) if scans else sample(n,-1944,1635,"GraveMoss/moss-arm",uv,SM)
    patch=call(n,-2681,2151,2,"""float3 p=Pos.xyz*.01;
return float2(.173*p.x-.123*p.y,.114*p.y+.071*p.z);""",Pos=pos)
    rain=image(n,-2101,2212,scans["BankMasks"],patch,SM) if scans else sample(n,-2101,2212,"Washout/mud-arm",patch,SM)
    factors=call(n,-1310,817,3,"""float3 p=Pos.xyz*.01;
float ledge=smoothstep(.18,.84,N.z);
float green=saturate(1.68*M.g-.23*M.r+.28*ledge+.25*(1.-Q.r)+.18*(B.g-.42));
float floorWet=1.-smoothstep(-.77,1.24,p.z+.29*(B.r-.5));
float trunk=1.-smoothstep(.48,2.6,abs(p.z-19.));
float seep=smoothstep(.34,.92,.56*Q.g+.47*B.r-.27*B.g+.16*green);
float trail=smoothstep(.16,.88,.53*Q.r+.47*B.g+.32*B.r-.18*M.g);
float wet=saturate(.88*floorWet+.33*seep+.23*ledge*trunk*B.g);
return float3("""+("smoothstep(.34,.88,trail)" if earth else
        "smoothstep(.29,.83,abs(N.x))" if vertical else "smoothstep(.21,.94,abs(N.y))")+
        """,green,wet);""",Pos=pos,N=normal,M=(moss,"RGB"),Q=(pores,"RGB"),B=(rain,"RGB"))
    (a,na,ma),(b,nb,mb)=layers
    colour=call(n,-686,-958,3,"""float3 base=lerp(C,D,F.x)*"""+
        ("float3(.92,.975,.87)" if earth else "float3(.84,.83,.74)")+
        """;
float coat=F.y*"""+(".34" if earth else ".66")+""";
return lerp(base,M*float3(.72,.77,.55),coat)*(1.-F.z*.32);""",
                C=(a,"RGB"),D=(b,"RGB"),M=(moss,"RGB"),F=factors)
    axes=("float3(A.xy,0.),float3(B.xy,0.)" if earth else
          "float3(A.x,0.,A.y),float3(0.,B.xy)" if vertical else
          "float3(A.yx,0.),float3(B.y,0.,B.x)")
    grain=call(n,-643,-307,3,"float3 v=lerp("+axes+",K.x);return normalize(N+(v-dot(N,v)*N)*.83);",
        A=(na,"RGB"),B=(nb,"RGB"),K=factors,N=normal)
    rough=call(n,-695,47,1,"return clamp(.175+.74*lerp(A.g,B.g,K.x)-.34*K.z+.14*K.y,.16,.92);",
        A=(ma,"RGB"),B=(mb,"RGB"),K=factors)
    if scans:
        film=image(n,-1950,2607,scans[coat+"NormalDX"],uv,SN)
        grain=call(n,-408,833,3,"""float3 v=float3(M.xy,.24*M.y);
return normalize(G+.32*K.y*(v-N*dot(N,v)));""",M=(film,"RGB"),K=factors,G=grain,N=normal)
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
float bank=abs(p.y+.057*sin(1.25*p.x+T*3.42)+.053*D.g+.06*A.x);
float wet=1.-smoothstep(.52,1.07,bank);
float front=smoothstep(0.,.095,Amount-(54.-p.x)*.033);
float breakup=.62+.48*smoothstep(.04,.55,abs(A.r-D.g));
return float3((A.xy+D.yx)*.167*breakup,wet*front);""",
            Pos=pos,Amount=dial(n,"Rain",2060),A=(swell,"RGB"),D=(cap,"RGB"),T=clock)
        colour=call(n,-274,-991,3,"return lerp(C,C*float3(.22,.31,.33)+float3(.004,.015,.017)+smoothstep(.096,.186,length(F.xy))*.093,F.z);",C=colour,F=flow)
        grain=call(n,-238,-464,3,"return normalize(lerp(G,N+float3(F.xy,0.),F.z));",G=grain,N=normal,F=flow)
        rough=call(n,-229,-94,1,"return lerp(R,.075+.65*length(F.xy),F.z);",R=rough,F=flow)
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
    # Individual insects fall out of phase. Fade grazing normals and the
    # distant flecks so the colony keeps its shape at either end of the ride.
    p=n("WorldPosition",-1492,-76)
    t=n("Time",-1492,226)
    normal=n("PixelNormalWS",-1492,496)
    view=n("CameraVectorWS",-1492,788)
    eye=n("CameraPositionWS",-1492,1058)
    glow=call(n,-726,436,3,"""float3 w=P.xyz*.01;
float pulse=.57+.39*sin(3.4*T+.42*w.x+.58*w.y-.76*w.z);
float rim=smoothstep(.08,.89,saturate(dot(N,V)));
float dist=1.-smoothstep(17.,52.,length(P.xyz-E.xyz)*.01);
return float3(4.5,3.52,.97)*(.36+pulse)*(.15+.85*rim)*(.11+.89*dist);""",
              P=p,T=t,N=normal,V=view,E=eye)
    output(glow,P.MP_EMISSIVE_COLOR)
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


def basket_wood(scans=None):
    # The car translates in all three axes. Measure from the component,
    # including on the narrow vertical skirts. Top-only projection smears
    # varnish down the side and makes the grain slide during the ride.
    m,n=graph("M_BasketWood")
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("tangent_space_normal",False)
    p=n("Subtract",-2890,-147)
    wire(n("WorldPosition",-3250,-320),p,"A")
    wire(n("ObjectPositionWS",-3250,-36),p,"B")
    normal=wire(n("VertexNormalWS",-3020,362),n("VertexInterpolator",-2750,377))
    planks=call(n,-2370,-509,4,"""float3 p=P.xyz*.01;
float edge=abs(N.z)<.55?1.:0.;
float2 st=float2(abs(N.x)>.5?p.y:p.x,edge>0.?p.z:p.y);
float y=st.y*(edge>0.?5.88:4.15);
float k=frac(.3819*floor(y)+.721*edge);
return float4(st.x+1.9*k,st.y+.41*k,abs(frac(y)-.5),k);""",P=p,N=normal)
    uv=call(n,-2080,-349,2,"return V.xy*float2(.46,.59);",V=planks)
    c=image(n,-1700,-1300,scans["CaneColor"],uv,SC) if scans else sample(n,-1700,-1300,"WakeOak/weathered",uv,SC)
    g=image(n,-1700,-879,scans["CaneNormalDX"],uv,SN) if scans else sample(n,-1700,-879,"WakeOak/weathered-n",uv,SN)
    a=image(n,-1700,-473,scans["CaneMasks"],uv,SM) if scans else sample(n,-1700,-473,"WakeOak/weathered-arm",uv,SM)
    water=sample(n,-1700,91,"Washout/mud-arm",uv,SM)
    patina=call(n,-1140,-224,2,"""float seam=smoothstep(.466,.499,K.z);
float damp=saturate(.9*W.r-.74*W.g+.46*K.w+.54*(1.-A.g)+.11*seam-.11);
return float2(seam,damp);""",K=planks,W=(water,"RGB"),A=(a,"RGB"))
    output(call(n,-726,-971,3,"""float y=dot(C,float3(.23,.68,.09));
return lerp(C,y.xxx,.31)*float3(.66,.548,.45)*(1.-.46*D.y)*(1.-.57*D.x)*(.74+.26*K.w);""",
        C=(c,"RGB"),K=planks,D=patina),P.MP_BASE_COLOR)
    output(call(n,-699,-526,3,"""float3 v=abs(N.x)>.5?float3(0.,G.xy):abs(N.z)>.5?float3(G.xy,0.):float3(G.x,0.,G.y);
return normalize(N+.82*v);""",G=(g,"RGB"),N=normal),P.MP_NORMAL)
    output(call(n,-684,-97,1,"return clamp(.16+.68*A.g-.32*D.y+.16*D.x,.19,.93);",
                A=(a,"RGB"),D=patina),P.MP_ROUGHNESS)
    output(call(n,-676,261,1,"return A.r*(1.-.48*D.x);",A=(a,"RGB"),D=patina),P.MP_AMBIENT_OCCLUSION)
    return save(m)
