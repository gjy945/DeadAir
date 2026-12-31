"""L005. Dress the hotel and plumb the laundry's cold header into the east aisle."""
from collections import Counter
import unreal as u
from surfaces import E,L,FOLDER,P
from crossing_finish import import_scans
from exchange_map import pose
from furrow_map import load_mesh
import porter_finish

LOT="PorterDressing"


def pieces():
    # The survey of the linen room puts the centre of the feed at -193.
    # Leave the stem proud of the rail. Nothing decorative can take focus.
    yield "Power","Bleed",6139,-212,-190,90,1.53,True,"InnRinse"
    yield "Power","Manifold",6139,-231,-223,90,.42,False,None
    yield "Farm","CageLight",6139,-230,-128,0,.44,False,None
    yield "Props","Box",6301,-123,-297,11,.52,False,None
    yield "Props","Toolbox",6302,-126,-208,8,.72,False,None
    # Tee off under the return line above the blind side of the boilers.
    yield "Sets","Steam",8120,928,-339,90,1.05,False,None
    yield "Farm","CageLight",8119,771,-299,-90,.47,False,None
    yield "Farm","Sack",8637,-1114,-620,29,.92,True,None
    yield "Props","Box",8690,-1107,-620,-9,1.16,True,None
    yield "Props","Box",8693,-1109,-580.4,6,.79,False,None
    yield "Farm","Cask",6990,1092,-620,17,1.09,True,None
    yield "Props","Box",6913,1077,-620,-8,1.24,True,None
    yield "Props","Toolbox",6909,1083,-577.6,16,.8,False,None
    # A few traces of a previous game are left away from the aisle. Keep
    # the three interactable cases on their beds visually distinct.
    yield "Home","Porcelain",544,494,61,4,.82,False,None
    yield "Home","Album",4231,691,79,186,1.33,False,None
    yield "Home","Porcelain",4353,699,79,-17,1.12,False,None
    yield "Home","Planter",5200,683,0,-14,1.49,True,None
    yield "Home","Credenza",4643,-698,0,0,1.27,True,None
    yield "Home","Album",4682,-699,83.9,25,.76,False,None
    yield "Home","Album",4692,-699,83.9,8,.74,False,None
    yield "Home","Porcelain",4571,-698,83.9,13,.92,False,None
    yield "Hotel","Taper",4633,-699,83.9,0,.81,False,None
    # An audience of one in the service rooms.
    yield "Home","Portrait",2684,1083,125,180,1.44,False,None
    yield "Home","Album",2557,925,71,-27,.82,False,None
    yield "Home","Portrait",3787,461,137,90,1.11,False,None
    yield "Office","CoatRail",1807,1085,163,180,1.26,False,None
    yield "Office","CoatRail",3213,1085,163,180,1.26,False,None
    yield "Props","Box",3349,1010,0,-16,1.12,True,None
    yield "Props","Box",3350,1013,38.3,5,.87,False,None


def set_dressing(actors,repair):
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(LOT):actors.destroy_actor(a)
    cached={str(a.tags[0]):a for a in actors.get_all_level_actors() if a.actor_has_tag(LOT)}
    count=0
    for i,(group,key,x,y,z,yaw,scale,solid,tag) in enumerate(pieces()):
        label=tag or "PorterProp"+str(i)
        mesh=load_mesh(group,key)
        desired=pose(x,y,z,(scale,)*3,yaw)
        if repair:
            a=actors.spawn_actor_from_object(mesh,desired.translation)
            if tag:a.static_mesh_component.set_mobility(u.ComponentMobility.MOVABLE)
            a.set_actor_transform(desired,False,True)
            a.set_actor_label(label)
            a.tags=[u.Name(label),u.Name(LOT)]
            a.static_mesh_component.set_collision_profile_name("BlockAll" if solid else "NoCollision")
            a.set_actor_enable_collision(solid)
        else:a=cached[label]
        if (a.static_mesh_component.static_mesh!=mesh or a.get_actor_enable_collision()!=solid or
                (a.get_actor_location()-desired.translation).length()>.3):raise RuntimeError("Hotel prop "+label)
        if tag and a.static_mesh_component.mobility!=u.ComponentMobility.MOVABLE:
            raise RuntimeError("Header valve cannot turn")
        count+=1
    lamps=(("InnCold",8120,748,-307,39.,534.,(.38,.76,.96)),
           ("InnRinseLamp",6139,-164,-124,198.,258.,(.39,.72,.94)),
           ("PorterTaper",4633,-665,139,93.,362.,(.98,.61,.31)),
           ("PorterReturn0",7345,-757,-324,226.,697.,(.59,.66,.75)),
           ("PorterReturn1",8249,-481,-449,353.,682.,(.48,.63,.74)),
           ("PorterReturn2",8601,118,-321,231.,682.,(.81,.62,.36)),
           ("PorterReturn3",6087,817,-358,167.,406.,(.49,.64,.76)),
           ("PorterReturn4",4154,138,334,305.,772.,(.67,.72,.75)),
           ("PorterReturn5",2871,46,227,126.,583.,(.65,.68,.72)),
           ("PorterReturn6",971,341,302,258.,797.,(.77,.73,.64)))
    for label,x,y,z,flux,reach,color in lamps:
        if repair:
            a=actors.spawn_actor_from_class(u.PointLight,u.Vector(x,y,z))
            a.tags=[u.Name(label),u.Name(LOT)]
            a.set_actor_label(label)
            c=a.get_component_by_class(u.PointLightComponent)
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_intensity(flux)
            bounce=label.startswith("PorterReturn")
            c.set_cast_shadows(not bounce)
            if bounce:c.set_editor_property("specular_scale",.0)
            c.set_light_color(u.LinearColor(*color,1.))
            for k,v in (("source_radius",67. if bounce else 11.),("soft_source_radius",81. if bounce else 15.),
                        ("attenuation_radius",reach),("volumetric_scattering_intensity",.11 if bounce else .43)):
                c.set_editor_property(k,v)
        else:a=cached[label]
        c=a.get_component_by_class(u.PointLightComponent)
        if (not c or abs(c.intensity-flux)>.1 or abs(c.get_editor_property("attenuation_radius")-reach)>.1 or
                (a.get_actor_location()-u.Vector(x,y,z)).length()>.1):raise RuntimeError("Valve light "+label)
    if not repair and len(cached)!=count+len(lamps):raise RuntimeError("Stale hotel dressing")
    u.log(f"Porter props PASS items={count} lights={len(lamps)}")


def jets(actors,repair):
    # Back faces bound the volume integral. No physical or query collision.
    cube=L.load_asset("/Engine/BasicShapes/Cube")
    material=L.load_asset(FOLDER+"/M_PorterVapour")
    if not material or not all(E.get_material_property_input_node(material,k)
                               for k in (P.MP_OPACITY,P.MP_EMISSIVE_COLOR)):
        raise RuntimeError("Missing boiler vapour")
    tag="BoilerVapour"
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(tag):actors.destroy_actor(a)
    cached={str(a.tags[0]):a for a in actors.get_all_level_actors() if a.actor_has_tag(tag)}
    for name,x,y in (("InnFog0",7480,-820),("InnFog1",7480,820),("InnMist",8120,748)):
        pos=u.Vector(x,y,-473)
        if repair:
            a=actors.spawn_actor_from_object(cube,pos)
            a.set_actor_label(name)
            a.tags=[u.Name(name),u.Name(tag)]
            a.set_actor_scale3d(u.Vector(4.7,4.7,4.7))
            a.static_mesh_component.set_mobility(u.ComponentMobility.MOVABLE)
            a.static_mesh_component.set_collision_profile_name("NoCollision")
            a.set_actor_enable_collision(False)
            a.static_mesh_component.set_cast_shadow(False)
            a.static_mesh_component.set_material(0,material)
            a.set_actor_hidden_in_game(True)
        else:a=cached[name]
        if (a.get_actor_enable_collision() or (a.get_actor_location()-pos).length()>.1 or
                a.static_mesh_component.get_material(0)!=material):
            raise RuntimeError("Boiler outlet "+name)
    if not repair and len(cached)!=3:raise RuntimeError("Stale vapour")
    u.log("Porter jets PASS two hot, one cold")


def hotel_finish(a,c,key):
    if key!="Cube":
        if a.actor_has_tag("InnRinse"):return "Rinse"
        return dict(Porter="Counter",Linen="Basket",GuestFrame="GuestLeaf",Junction="Switchboard",
                    CarL="Elevator",CarR="Elevator",LiftHall="Elevator").get(key,key if key in porter_finish.MODELS else None)
    name=c.get_material(0).get_name()
    if name.startswith("M_Porter"):return name[len("M_Porter"):]
    pos=a.get_actor_bounds(False)[0]
    if name.startswith("MI_Poured"):return "Ceiling" if pos.z>275. else "Pressure"
    if name.startswith("MI_Rail"):return "Pipes" if pos.x>5900. else "Brass"
    for stock,layer in (("Brocade","Plaster"),("StageOak","Timber"),("Pile","Carpet"),
                        ("Masonry","Stone"),("BayFloor","Flood"),("Shutter","Pressure")):
        if name.startswith("MI_"+stock):return layer
    raise RuntimeError("Unknown hotel surface "+name)


def apply(project,repair,layers,keys):
    # These three Poly Haven channels are 2048 x 2052 on disk.
    linen={name:2048 for name in keys if name.startswith("Linen")}
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"Porter",linen)
    for channel in ("Color","NormalDX","Masks"):
        for group,key in (("Footlights","Damask"),("Toytown","Paper")):
            scans[key+channel]=L.load_asset(FOLDER+"/"+group+"/"+key+channel)
    if repair:porter_finish.build(scans)
    mats={key:L.load_asset(FOLDER+"/M_Porter"+key) for key in layers}
    for key,mat in mats.items():
        ports=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in ports):
            raise RuntimeError("Missing hotel material "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L005"):raise RuntimeError("Missing hotel")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    set_dressing(actors,repair)
    jets(actors,repair)
    counts=Counter()
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        if a.actor_has_tag("BoilerVapour"):continue
        name=c.static_mesh.get_name()
        if name=="Cube" and c.get_material(0).get_name()=="M_DrainSpill":
            if not repair or a.get_actor_enable_collision():raise RuntimeError("Unexpected hotel spill plane")
            actors.destroy_actor(a)
            continue
        key=hotel_finish(a,c,name)
        if not key:continue
        if repair:
            a.modify();c.modify();c.set_material(0,mats[key])
        if c.get_material(0)!=mats[key]:raise RuntimeError("Hotel slot "+name)
        counts[key]+=1
    expected={"Plaster":30,"Timber":126,"Carpet":2,"Stone":24,"Flood":2,
              "Inlay":32,"Coffer":32,"Crimson":7,"Runner":20,"Counter":1,"Basket":10,
              "Flute":12,"Marble":13,"GuestLeaf":12,"Wainscot":12,"Rocker":3,"Manifold":14,
              "Bleed":1,"Rinse":1,"Vessel":3,"Steam":6,"Switchboard":4,"Elevator":5}
    if (any(counts[k]!=v for k,v in expected.items()) or set(counts)!=set(layers) or
            counts["Ceiling"]+counts["Pressure"]!=37 or counts["Pipes"]+counts["Brass"]!=71):
        raise RuntimeError("Hotel material coverage "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L005")
    u.log("Porter finishes PASS "+str(counts))
