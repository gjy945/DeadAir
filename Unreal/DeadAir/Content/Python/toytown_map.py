"""L094. Two cottages, an abandoned market and a mounted flash on the hill."""
from collections import Counter
from random import Random
from math import sin
import unreal as u
import hills
from surfaces import E,L,FOLDER,P
from crossing_finish import import_scans
from exchange_map import pose
from furrow_map import load_mesh
import toytown_finish

LOT="ToytownDetail"
BIND={
    "Hills":((0,"Green"),),
    **{k:((0,"House"),)for k in ("Cladding","Casement","Jamb")},
    "Leaf":((0,"Door"),),"Roofing":((0,"Tile"),),
    "GrainTank":((0,"Tower"),),
    "Castle":((2,"Ashlar"),(6,"Masonry")),
    "Turret":((2,"Ashlar"),(5,"Slate"),(6,"Masonry")),
    "Rampart":((0,"Masonry"),(2,"Ashlar")),
    "Pillar":((0,"Ashlar"),),
    "Piano":((0,"Piano"),(1,"Shellac")),
    "Boulevard":((0,"Lamppost"),),"Roundabout":((9,"Deck"),),
    **{k:((0,"Clockwork"),) for k in ("Uniform","WoodLegL","WoodLegR","WoodArmL","WoodArmR","Mandible")},
    **{k:((0,"Enamel"),) for k in ("Patrol",*(p+s for p in ("Femur","Shin")for s in ("FL","FR","RL","RR")))},
}
EXPECTED={"House":20,"Door":4,"Green":1,"Fair":1,"Tile":6,"Tower":2,"Parquet":12,"Floor":27,
          "Masonry":21,"Ashlar":36,"Slate":4,"Piano":2,"Shellac":2,"Lamppost":6,"Deck":1,"Clockwork":6,"Enamel":9,"Bulb":1}


def props():
    # Leave a clear approach to the piano, the print, the four doors and
    # the brake. Tabletop dressing never intercepts the interaction trace.
    # Keys, matchboxes and other items which look collectible stay off the set.
    yield "Home","Tea",1736,-1172,36,31,.83,True
    yield "Home","Radio",1735,-1173,77.5,129,.59,False
    yield "Home","Portrait",1750,-1287,125,0,1.08,False
    yield "Home","Portrait",1313,-1137,177,-90,.83,False
    yield "Home","Planter",1338,-948,36,-13,1.37,True
    yield "Props","Suitcase",1393,-930,36,2,.47,True
    yield "Home","Porcelain",1855,-1087,207.3,9,.68,False
    yield "Home","Album",1864,-1130,207.3,86,.72,False
    yield "Home","Tea",2887,951,36,-14,.65,True
    yield "Hotel","NightLamp",2883,951,68.5,-45,.91,False
    yield "Home","Planter",2963,936,36,-8,1.41,True
    yield "Props","Suitcase",2917,1263,36,-4,.62,True
    yield "Home","Portrait",2798,913,156,180,.77,False
    # The market awnings shelter produce. Some boxes were carried as far
    # as the loading cart and two travelled up to the deserted fairground.
    for x,y,z,yaw in ((948,-985,0,8),(1002,-969,0,-18),(939,-978,39,12),
                (1162,-1074,0,-21),(1367,721,0,12),(1423,734,0,-7),
                (2431,-486,0,9),(2538,-491,0,14),(3280,-493,0,15),(3350,-493,0,-5),
                (9818,983,1180,64),(9903,1001,1180,-13)):
        yield "Strand","FruitBox",x,y,z,yaw,1.,True
    for x,y,z,yaw in ((1106,-1023,0,57),(1439,678,0,8),(2374,-479,0,2),(3334,-427,0,-19),
                       (9931,948,1180,-20)):
        yield "Farm","Sack",x,y,z,yaw,1.,True
    for x,y,z,yaw in ((9910,1248,1180,2),(9245,1222,1180,91),(9178,1236,1180,78),
                      (10912,-1300,1180,14),(10976,-1285,1180,-29)):
        yield "Stage","Chair",x,y,z,yaw,1.,True
    # The brass-housed reflector sits on top of the existing 25 cm camera.
    yield "Town","ClockLamp",2594,5,130,90,.19,False


def seeds():
    rng=Random(941805)
    groups={}
    # Break up the boundary between the paving and the grass without
    # putting grass on the boards or clipping through cottage walls.
    for side in (-1,1):
        for i in range(243):
            x=rng.uniform(-435,4680)
            width=rng.uniform(0.,1.)
            y=side*(166.+225.*width)+132.*sin(x*.0018)
            if (x-750)**2+y*y<460**2:continue
            if side<0 and abs(x-1600)<215 or side>0 and abs(x-2700)<215:continue
            if 1800<x<3950 and y< -467:continue
            for j in range(4+i%6):
                a=x+rng.gauss(0,18)
                b=y+rng.gauss(0,17)
                z=hills.height(a*.01,b*.01)*100-.8
                key=rng.choice(("MeadowCut","Hairgrass","BentGrass"))
                w=rng.uniform(.79,1.86)
                tr=pose(a,b,z,(w,w,rng.uniform(.38,.87)+width*.37),rng.randrange(360))
                groups.setdefault(key,[]).append(tr)
        for i in range(96):
            x=rng.uniform(8410,11580)
            y=side*rng.uniform(1320,1432)
            if (x-9820)**2+(y+779)**2<754**2:continue
            for j in range(3+i%3):
                tr=pose(x+rng.uniform(-23.,23.),y+rng.uniform(-17.,17.),1179.4,
                        (.73,.73,rng.uniform(.31,.84)),rng.randrange(360))
                groups.setdefault("MeadowCut",[]).append(tr)
    return groups


def furnish(actors,repair):
    world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(LOT):actors.destroy_actor(a)
    stock=actors.get_all_level_actors()
    have={a.get_path_name() for a in stock}
    def one(tag):
        x,=[a for a in stock if a.actor_has_tag(tag)]
        return x
    plants=0
    for key,instances in seeds().items():
        label=LOT+key
        mesh=load_mesh("Beacon",key)
        if repair:
            if u.DAMapAuthor.plant(world,mesh,None,instances,False)!=len(instances):raise RuntimeError("Edge clump "+key)
            a,=[v for v in actors.get_all_level_actors() if v.get_path_name()not in have]
            have.add(a.get_path_name())
            a.set_actor_label(label)
            a.tags=[u.Name(label),u.Name(LOT)]
        else:a=one(label)
        c=a.get_component_by_class(u.InstancedStaticMeshComponent)
        if not c or c.static_mesh!=mesh or c.get_instance_count()!=len(instances) or str(c.get_collision_profile_name())!="NoCollision":
            raise RuntimeError("Wrong courtyard verge "+label)
        plants+=len(instances)
    total=0
    for i,(group,key,x,y,z,yaw,scale,solid) in enumerate(props()):
        label="TownReflector" if key=="ClockLamp" else "SetDressing"+str(i)
        mesh=load_mesh(group,key)
        if repair:
            a=actors.spawn_actor_from_object(mesh,u.Vector(x,y,z))
            a.set_actor_transform(pose(x,y,z,(scale,)*3,yaw),False,True)
            a.set_actor_label(label)
            a.tags=[u.Name(label),u.Name(LOT)]
            a.static_mesh_component.set_collision_profile_name("BlockAll" if solid else "NoCollision")
            a.set_actor_enable_collision(solid)
        else:a=one(label)
        if a.static_mesh_component.static_mesh!=mesh or a.get_actor_enable_collision()!=solid:
            raise RuntimeError("Misplaced animation town prop "+label)
        total+=1
    if repair:
        stand=actors.spawn_actor_from_class(u.PointLight,u.Vector(2883,967,108))
        stand.tags=[u.Name("Bedside"),u.Name(LOT)]
        stand.set_actor_label("Bedside")
        c=stand.get_component_by_class(u.PointLightComponent)
        c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_intensity(179.)
        c.set_cast_shadows(True)
        c.set_light_color(u.LinearColor(.96,.66,.39,1.))
        for k,v in (("source_radius",6.),("attenuation_radius",315.),("volumetric_scattering_intensity",.18)):
            c.set_editor_property(k,v)
    else:stand=one("Bedside")
    if not stand.get_component_by_class(u.PointLightComponent):raise RuntimeError("Bedside")
    if repair:
        bulb=actors.spawn_actor_from_class(u.PointLight,u.Vector(2594,5,173))
        bulb.tags=[u.Name("TownFlash"),u.Name(LOT)]
        bulb.set_actor_label("TownFlash")
        c=bulb.get_component_by_class(u.PointLightComponent)
        c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_intensity(0.)
        c.set_cast_shadows(True)
        c.set_light_color(u.LinearColor(.76,.88,.97,1.))
        for field,value in (("attenuation_radius",1490.),("source_radius",7.),
                            ("soft_source_radius",12.),("volumetric_scattering_intensity",.63)):
            c.set_editor_property(field,value)
    else:bulb=one("TownFlash")
    c=bulb.get_component_by_class(u.PointLightComponent)
    if not c or c.mobility!=u.ComponentMobility.MOVABLE or not c.cast_shadows:raise RuntimeError("Flash light")
    u.log(f"Toytown props PASS items={total} grass={plants} shadowed flash")


def interior(actors,repair):
    count=0
    lights={"TownInside0":(343.,424.,.48),"TownInside1":(337.,399.,.34),
            "TownPorch0":(194.,499.,.79),"TownPorch1":(153.,457.,.67),
            "TownHorse":(1433.,701.,.51),"TownAlarm":(207.,357.,.44)}
    found=set()
    for a in actors.get_all_level_actors():
        if a.actor_has_tag("TownSun"):
            c=a.get_component_by_class(u.DirectionalLightComponent)
            if repair:
                a.modify();c.modify()
                a.set_actor_rotation(u.Rotator(roll=0.,pitch=-27.,yaw=36.),False)
                c.set_editor_property("light_source_angle",2.7)
                c.set_editor_property("volumetric_scattering_intensity",.67)
            found.add("sun")
        if a.tags and str(a.tags[0]) in lights:
            key=str(a.tags[0])
            c=a.get_component_by_class(u.PointLightComponent)
            power,reach,scatter=lights[key]
            if repair:
                a.modify();c.modify()
                c.set_intensity(power)
                for k,v in (("source_radius",8.),("soft_source_radius",11.),
                            ("attenuation_radius",reach),("volumetric_scattering_intensity",scatter)):
                    c.set_editor_property(k,v)
            if abs(c.intensity-power)>.1: raise RuntimeError("Toytown light "+key)
            found.add(key)
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        tag=c.static_mesh.get_name()
        if tag=="Books" or (tag=="PianoSeat" and 1670<a.get_actor_location().x<1840):
            tr=pose(1860,-1101,36,(.83,)*3,90) if tag=="Books" else pose(1757,-1002,36,(1.,)*3,112)
            if repair:
                a.modify();c.modify()
                a.set_actor_transform(tr,False,True)
            if (a.get_actor_location()-tr.translation).length()>.4:raise RuntimeError("Furniture "+tag)
            count+=1
    if count!=2 or found!={"sun",*lights}:raise RuntimeError("Bad town lighting or piano layout "+str((count,found)))
    u.log("Toytown interiors PASS two rooms, clear shelf, six local lights and sun")


def apply(project,repair,layers,keys):
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"Toytown")
    for folder,items in (("Verge",("Clapboard","Shingle","Bank")),("Furrow",("Board","Pump"))):
        for item in items:
            for ch in ("Color","NormalDX","Masks"):
                scans[item+ch]=L.load_asset(FOLDER+"/"+folder+"/"+item+ch)
    if repair:toytown_finish.build(scans)
    mats={key:L.load_asset(FOLDER+"/M_Toytown"+key) for key in layers}
    for key,mat in mats.items():
        outputs=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if key=="Bulb":outputs.append(P.MP_EMISSIVE_COLOR)
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in outputs):
            raise RuntimeError("Missing town material "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L094"):raise RuntimeError("Missing animated town")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    # Replace the five rectangular translucent cards with the wet
    # paving response in Green. Neither the hill nor its collision moves.
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if (c and c.static_mesh and c.static_mesh.get_name()=="Cube" and
            abs(a.get_actor_location().z-1.2)<.02 and not a.get_actor_enable_collision()
            and c.get_material(0) and c.get_material(0).get_name()=="M_DrainSpill"):
            if not repair:raise RuntimeError("Unexpected flat spill on the hill")
            actors.destroy_actor(a)
    furnish(actors,repair)
    interior(actors,repair)
    counts=Counter()
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        name=c.static_mesh.get_name()
        pos=a.get_actor_location()
        bindings=BIND.get(name,())
        if name=="Cube" and (pos-u.Vector(9760,0,1139)).length()<1.:bindings=((0,"Fair"),)
        if name=="Boards":bindings=((0,"Parquet" if abs(pos.z-36)<.1 else "Floor"),)
        if name in ("Castle","GrainTank") and pos.x>9500:bindings=()
        if a.actor_has_tag("TownReflector"):bindings=((1,"Bulb"),)
        for i,key in bindings:
            if repair:
                a.modify();c.modify();c.set_material(i,mats[key])
            if c.get_material(i)!=mats[key]:raise RuntimeError("Unbound town material "+name)
            counts[key]+=1
    if counts!=EXPECTED:raise RuntimeError("Town coverage "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L094")
    u.log("Toytown finishes PASS "+str(counts))
