"""Level 7. Soft-bottom currents, wreck corrosion, exposed leather and two lifelines."""
import unreal as u
from surfaces import E,L,P,graph,output,save
from strand_light import call,SC,SN,HDR
from stillness import trio
from shore_finish import finish
from furrow_finish import atlas
from dive_light import refracted

HULL={"Bow":("shipwreck_bow_lod0","Bloom"),"BellCab":("submersible_lod0","Oxide"),
      "GasFloat":("drum0","Yellow"),"LavaReef":("reef_rocks_lod0","Fan"),
      "SeaArch":("cave_entrance_lod0","Chalk")}
ROOM={"Lounge":"chinese_armchair","Settee":"chinese_sofa","Tea":"chinese_tea_table"}


def begin(key):
    m,n=graph("M_Hadal"+key)
    E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    return m,n


def bottom(scans):
    m,n=begin("OceanFloor")
    p=n("WorldPosition",-4892,-861)
    def band(stem,formula,y):
        uv=call(n,-4071,y,2,"float3 q=P.xyz*.01;return "+formula+";",P=p)
        return trio(n,scans,stem,uv,-3426,y)
    s=band("Silt","(q.xy+float2(.22,.35)*q.z)*.48",-2271)
    g=band("Gravel","float2(q.y-.27*q.x-.55*q.z,q.x+.34*q.z)*.31",-976)
    b=band("Mud","(q.xy+float2(-.26,.31)*q.z)*.080",458)
    deposit=call(n,-2294,-1611,1,"""float3 q=P.xyz*.01;
float scour=.48*B.r+.39*B.g+.13*B.b;
float seam=.056*sin(.41*q.y+.24*q.x-.53*q.z);
return smoothstep(.125,.335,scour+.12*(1.-M.r)+seam);""",P=p,B=b[0],M=s[2])
    def mix(i,y,expr):
        return call(n,-1478,y,3,"float3 v=lerp(S,G,F);"+expr,S=s[i],G=g[i],B=b[i],F=deposit)
    color=mix(0,-1084,"return v*float3(.56,.64,.62)*(.77+.85*B);")
    rel=mix(1,-451,"return normalize(float3(v.xy*.86+B.xy*.24,max(.48,v.z)));")
    pack=mix(2,121,"return float3(v.r*(.68+.32*B.r),clamp(.19+.56*v.g,.26,.75),0.);")
    coat=call(n,-843,-672,4,"return float4(A,M.g);",A=refracted(n,p,color),M=pack)
    finish(n,coat,rel,call(n,-821,317,1,"return .085+.915*M.r;",M=pack),.27)
    save(m)


def wet(scans,key):
    stem,layer=HULL[key]
    m,n=begin(key)
    m.set_editor_property("two_sided",True)
    color,normal,arm=atlas(n,key,stem,"Diving")
    p=n("WorldPosition",-4570,-788)
    stone=key in ("SeaArch","LavaReef")
    uv=call(n,-4012,-578,2,"""float3 p=P.xyz*.01;
return float2(p.x+.28*p.y-.39*p.z,p.z+.42*p.y-.16*p.x)*K;""",
        P=p,K=n("Constant",-4526,-291,r=.47 if stone else .81 if key=="GasFloat" else .36))
    c,d,t=trio(n,scans,layer,uv,-3420,-632)
    scale=call(n,-2603,-565,1,"""float pit=saturate((1.-A.r)*1.34);
float bare=saturate(A.b*.39+.19*(1.-A.g));
float bleed=.64*T.g+.30*(1.-T.r)+.16*C.r;
return smoothstep(.27,.80,bleed+pit*.38-bare*.35);""",A=(arm,"RGB"),T=t,C=c)
    pigment="""float3 rock=A*(.59+1.46*C)+.16*C;
return lerp(A,rock,.44+.43*W)*float3(.74,.79,.74);""" if stone else """float3 salt=A*float3(.78,.82,.75);
float3 oxide=C*float3(.67,.52,.43);
return lerp(salt*(.72+.84*C),oxide,.08+.54*W);"""
    base=call(n,-1872,-1770,3,pigment,A=(color,"RGB"),C=c,W=scale)
    if key in ("Bow","LavaReef","GasFloat"):base=refracted(n,p,base)
    coat=call(n,-1271,-1121,4,"""float rough=clamp(.115+.29*A.g+.28*T.g+.14*W,.185,.82);
return float4(C,rough);""",C=base,A=(arm,"RGB"),T=t,W=scale)
    rel=call(n,-1271,-388,3,"return normalize(float3(N.xy+D.xy*(.28+.54*W),max(N.z,.42)));",
             N=(normal,"RGB"),D=d,W=scale)
    ao=call(n,-1108,116,1,"return .08+.92*A.r*(.55+.45*T.r);",A=(arm,"RGB"),T=t)
    if not stone:output(call(n,-1108,512,1,"return (.16+.59*A.b)*(1.-.87*W);",A=(arm,"RGB"),W=scale),P.MP_METALLIC)
    finish(n,coat,rel,ao,.28 if stone else .35)
    save(m)


def furniture(scans,key):
    # Local UVs keep the stitched cushion seams and joined table corners.
    m,n=begin(key)
    def read(tail,sampler,y):
        path=f"/Game/Imported/Home/{key}/{key}/Textures/{ROOM[key]}_{tail}"
        t=L.load_asset(path)
        if not t:raise RuntimeError(path)
        return n("TextureSample",-3217,y,texture=t,sampler_type=sampler),"RGB"
    dye=read("diff",SC,-1986)
    norm=read("nor_gl",SN,-1563)
    rough=read("rough",HDR,-1111)
    uv=n("TextureCoordinate",-4122,-635)
    grain=call(n,-3682,-575,2,"return UV*float2(3.2,2.1);" if key=="Tea" else "return UV*5.6;",UV=uv)
    c,d,masks=trio(n,scans,"Parquet" if key=="Tea" else "Hide",grain,-3128,-613)
    coat=call(n,-1712,-1083,4,"""float grain=dot(C,float3(.3,.6,.1));
float shine=clamp(.10+.44*R.g+.21*M.g+.08*grain,.24,.78);
return float4(Dye*(.84+.61*grain)*float3(1.,.96,.90),shine);""",Dye=dye,R=rough,C=c,M=masks)
    bump=call(n,-1634,-454,3,"return normalize(float3(A.xy+.32*B.xy,max(.51,A.z)));",A=norm,B=d)
    finish(n,coat,bump,call(n,-1042,317,1,"return .6+.4*M.r;",M=masks),.34)
    save(m)


def apply(repair,scans,load):
    if repair:
        bottom(scans)
        for key in HULL:wet(scans,key)
        for key in ROOM:furniture(scans,key)
    mats={k:load("Imported/Surfaces/M_Hadal"+k) for k in ("OceanFloor",*HULL,*ROOM)}
    for mat in mats.values():
        for pin in (P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_NORMAL,P.MP_AMBIENT_OCCLUSION):
            if not E.get_material_property_input_node(mat,pin):raise RuntimeError(mat.get_name())
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L007"):raise RuntimeError("Missing sea")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    # A separate movable coil for each swimmer, including late arrivals.
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag("HadalCoil"):actors.destroy_actor(a)
        mesh=load("Imported/Tide/BoatLine/BoatLine/StaticMeshes/BoatLine")
        for j in range(4):
            tag="DiveLoop"+str(j)
            a=actors.spawn_actor_from_object(mesh,u.Vector(3327,210,-32))
            a.set_actor_label(tag)
            a.set_editor_property("tags",[u.Name(tag),u.Name("HadalCoil")])
            a.static_mesh_component.set_mobility(u.ComponentMobility.MOVABLE)
            a.set_actor_scale3d(u.Vector(.33,.33,.73))
            a.set_actor_enable_collision(False)
            a.set_actor_hidden_in_game(True)
    count=dict.fromkeys(mats,0)
    rings=set()
    for a in actors.get_all_level_actors():
        if a.actor_has_tag("HadalCoil"):
            if a.get_actor_enable_collision() or a.static_mesh_component.get_editor_property("mobility")!=u.ComponentMobility.MOVABLE:
                raise RuntimeError("Rope collider")
            rings.add(str(a.tags[0]))
        for c in a.get_components_by_class(u.StaticMeshComponent):
            if not c.static_mesh:continue
            key=c.static_mesh.get_name()
            if key not in mats:continue
            for i,slot in enumerate(c.static_mesh.static_materials):
                label=str(slot.get_editor_property("imported_material_slot_name")).lower()
                if key=="BellCab" and "acrylic" in label:continue
                if key in ("Bow","BellCab","SeaArch") and "lod0" not in label:continue
                if repair:
                    a.modify();c.modify();c.set_material(i,mats[key])
                if c.get_material(i)!=mats[key]:raise RuntimeError("Missing hadal layer "+key)
                count[key]+=1
    if not all(count.values()) or rings!={"DiveLoop"+str(j) for j in range(4)}:
        raise RuntimeError(f"Deep bindings {count} {rings}")
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L007")
    u.log("Hadal survey PASS 4 loops "+str(count))
