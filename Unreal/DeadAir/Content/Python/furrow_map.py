"""Level 10. Sound carries from the field drains to the reed bed."""
from collections import Counter
from random import Random
import unreal as u
from crossing_finish import import_scans
from exchange_map import pose
from surfaces import L,E,FOLDER,P
import furrow_finish

BATCH="Threshed"
WHEELS=("FarmWheelWest","FarmWheelEast")
BINDINGS={
    **{k:((0,"Barn"),) for k in ("Barn","BarnLeft","BarnRight")},
    **{k:((0,"Store"),) for k in ("Store","StoreLeft","StoreRight")},
    "Cask":((0,"Cask"),),"Hose":((0,"Hose"),),
    "Mound":((0,"Mound"),),"Boards":((0,"Deck"),),"Paddock":((0,"Paling"),),
    "Channel":((0,"Waterway"),(2,"Iron")),"Tower":((2,"Zinc"),(3,"Iron")),
    "Vane":((0,"Iron"),(1,"Zinc")),"Rotor":((0,"Iron"),(1,"Zinc")),
}
EXPECTED={"Lane":1,"Earth":1,"Mound":1,"Deck":45,"Paling":36,"Barn":3,"Store":3,
          "Waterway":2,"Iron":6,"Zinc":4,"Spill":1,"Pond":1,"Hose":5,"Cask":10}


def plants():
    # Irregular ears, seed grass and gravel at the edge of the cover.
    # These meshes never occlude a trace or make the soft ground safe.
    rng=Random(54802)
    groups={}
    def put(family,name,x,y,z,w,h):
        groups.setdefault((family,name),[]).append(pose(x,y,z,(w,w,h),rng.randrange(360)))
    for sign in (1,-1):
        for i in range(255):
            x=rng.uniform(-388,9580)
            y=rng.uniform(173,360)
            for j in range(5+i%7):
                a=x+rng.gauss(0.,37.)
                b=y+rng.gauss(0.,32.)
                if b<145:continue
                grass=rng.choice(("Hairgrass","MeadowCut","BentGrass","SeaOats"))
                k=rng.uniform(.96,1.62)
                put("Beacon",grass,a,sign*b,1.91 if b<215 else -.9,k,k*rng.uniform(.51,1.51))
            if i%2:
                for j in range(3+i%4):
                    a=x+rng.gauss(0.,21.)
                    b=rng.uniform(117,200)
                    k=rng.uniform(.032,.122)
                    put("Strand","Pebble",a,b*sign,2.15,k,k*.61)
        for i in range(145):
            x=rng.uniform(46,9337)
            for j in range(4+i%5):
                y=sign*abs(rng.gauss(14,11))
                h=rng.uniform(.45,1.32)
                put("Beacon","MeadowCut",x+rng.gauss(0.,24),y,2.,h,h*.65)
        # Windfallen straw at the headlands, outside the central path.
        for i in range(50):
            x=rng.randrange(194,9440)
            y=sign*rng.uniform(233,415)
            if (abs(x-5620)<272 or (sign<0 and abs(x-1340)<246) or
                (sign>0 and abs(x-3700)<543) or (sign<0 and abs(x-7950)<1310)):continue
            put("Sets","Corn",x,y,-5.,rng.uniform(.24,.53),rng.uniform(.56,1.22))
    for cx,cy,dx,dy in ((1340,-1130,198,171),(3700,1300,225,209),(7950,-2290,962,603),
                         (5650,2590,720,639),(898,355,119,93),(5620,747,145,71),(5620,-747,146,78)):
        for i in range(90 if dx<500 else 183):
            x=rng.uniform(-dx,dx)
            y=rng.uniform(-dy,dy)
            if i%2:x=rng.choice((-dx,dx))
            else:y=rng.choice((-dy,dy))
            if (cx==1340 and abs(x)<125 and y>0) or (cx==7950 and abs(x)<391 and y>0):continue
            if (cx==3700 and y<0 and abs(x)<205) or (cx==5650 and abs(x)<165 and y<0):continue
            for j in range(3+i%4):
                w=rng.uniform(.75,1.56)
                put("Beacon",rng.choice(("MeadowCut","BentGrass","Hairgrass")),
                    cx+x+rng.gauss(0,21),cy+y+rng.gauss(0,20),-.87,w,w*rng.uniform(.74,1.19))
            if i%4==2:
                put("Strand","Pebble",cx+x,cy+y,-1.,rng.uniform(.116,.56),rng.uniform(.14,.44))
    # Tire marks lead to an empty loading area. Nobody has ever seen the
    # vehicle. Stray bales and a collar of flattened wheat remain there.
    for i in range(43):
        x=rng.uniform(730,1836);y=rng.uniform(1579,2943)
        if abs(x-1145)<148 and abs(y-2170)<420:continue
        put("Sets","Corn",x,y,-4.,rng.uniform(.35,.68),rng.uniform(.53,1.05))
    for _ in range(154):
        side=rng.choice((-1,1))
        x=5670+side*rng.uniform(63.,346.)
        y=rng.gauss(2014.,41.) if rng.random()<.63 else rng.uniform(1230.,2030.)
        w=rng.uniform(.041,.22)
        put("Strand","Pebble",x,y,-.38,w,w*rng.uniform(.24,.68))
    return groups


def belongings():
    # Flanged outlet over the southern pond. The discharge lands on the
    # same patch of ground that the server supplies to the burrow.
    for i in range(3):
        yield "Switchroom","Flange",pose(5670,1517+i*195.27,47.,(1.28,1.28,1.),90,-90),True
    for y in (1461,1653,1825):
        yield "Sets","Pallet",pose(5670,y,0,(.76,.77,2.38),1.),True
    yield "Switchroom","Bypass",pose(5670,1399,47.,(1.31,1.31,1.31),90,-90),True
    yield "Strand","FruitBox",pose(5758,1737,0,(1.15,)*3,-17),True
    yield "Switchroom","FuelTin",pose(5750,1739,45.,(.84,)*3,12),False
    for x,y,z,yaw in ((1068,2315,0,13),(1195,2291,0,14),(1132,2296,51,28),(1118,2165,0,-16),(953,2087,0,71)):
        yield "Farm","Bale",pose(x,y,z,(1.,)*3,yaw),True
    for x,y,z,yaw in ((1132,-1031,0,-8),(1154,-1082,0,12),(1223,-1381,0,-129),
                      (1296,-1386,0,-163),(3528,1453,0,23),(7027,-1515,0,-55),
                      (7424,-2700,100,11),(7492,-2687,100,16)):
        yield "Farm","Sack",pose(x,y,z,(1.,)*3,yaw),True
    for x,y,z,yaw in ((1098,-1275,0,114),(3963,1485,0,7),(7109,-1922,100,14),
                      (7301,-2253,153,9),(8650,-2396,100,-34)):
        yield "Strand","FruitBox",pose(x,y,z,(1.,)*3,yaw),True
    # A water can and a hand tool were left beside the belt. The switch and the
    # box are still selectable from the original line at the threshold.
    yield "Switchroom","Stillson",pose(1399,-1193,75.,(.87,)*3,118),False
    yield "Desert","WaterCan",pose(1402,-1212,75.,(.79,)*3,-9),False
    yield "Switchroom","FuelTin",pose(3806,1547,0.,(1.,)*3,47),True
    yield "Props","Toolbox",pose(8639,-2325,100.,(.92,)*3,139),True
    yield "Sets","Hose",pose(1024,-1152,0,(1.25,)*3,29),True
    yield "Props","Box",pose(7561,-2081,179,(.79,)*3,36),False
    yield "Props","Box",pose(8688,-2251,100,(.9,)*3,8),True


def load_mesh(family,key):
    folder=key if family=="Switchroom" else key+"/"+key
    mesh=L.load_asset(f"/Game/Imported/{family}/{folder}/StaticMeshes/{key}")
    if not mesh:raise RuntimeError("Missing farm model "+family+"/"+key)
    return mesh


def dress(actors,repair):
    world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
    if repair:
        for a in actors.get_all_level_actors():
            c=a.get_component_by_class(u.StaticMeshComponent)
            if a.actor_has_tag(BATCH) or (c and c.static_mesh and c.static_mesh.get_name() in ("Tractor","Trailer","Bicycle")):
                actors.destroy_actor(a)
    stock=actors.get_all_level_actors()
    known={a.get_path_name() for a in stock}
    def one(tag):
        x,=[a for a in stock if a.actor_has_tag(tag)]
        return x
    count=0
    for (family,key),instances in plants().items():
        mesh=load_mesh(family,key)
        label=BATCH+key
        crop=key=="Corn"
        if repair:
            material=L.load_asset(FOLDER+"/M_Wheat") if crop else None
            if u.DAMapAuthor.plant(world,mesh,material,instances,False)!=len(instances):
                raise RuntimeError("Cannot place farmland edge "+key)
            target,=[a for a in actors.get_all_level_actors() if a.get_path_name() not in known]
            known.add(target.get_path_name())
            target.set_actor_label(label)
            target.tags=[u.Name(token)for token in (("FarmMargin",label,BATCH) if crop else (label,BATCH))]
        else:target=one(label)
        c=target.get_component_by_class(u.InstancedStaticMeshComponent)
        if (not c or c.static_mesh!=mesh or c.get_instance_count()!=len(instances)
            or str(c.get_collision_profile_name())!="NoCollision"):raise RuntimeError("Bad edge group "+key)
        count+=len(instances)
    placed=0
    for i,(family,key,tr,solid) in enumerate(belongings()):
        label="Winnow"+str(i)
        mesh=load_mesh(family,key)
        if repair:
            a=actors.spawn_actor_from_object(mesh,tr.translation)
            a.set_actor_transform(tr,False,True)
            a.set_actor_label(label)
            a.tags=[u.Name(label),u.Name(BATCH)]
            a.static_mesh_component.set_collision_profile_name("BlockAll" if solid else "NoCollision")
            a.set_actor_enable_collision(solid)
        else:a=one(label)
        if a.static_mesh_component.static_mesh!=mesh or a.get_actor_enable_collision()!=solid:
            raise RuntimeError("Misplaced yard model "+label)
        placed+=1
    if repair:
        jet=actors.spawn_actor_from_object(L.load_asset("/Engine/BasicShapes/Cylinder"),u.Vector(5670,2034,22))
        jet.static_mesh_component.set_mobility(u.ComponentMobility.MOVABLE)
        jet.set_actor_transform(pose(5670,2034,22,(.142,.159,.866),-90,-51),False,True)
        jet.set_actor_enable_collision(False)
        jet.static_mesh_component.set_collision_profile_name("NoCollision")
        jet.static_mesh_component.set_cast_shadow(False)
        jet.set_actor_label("FarmSpill")
        jet.tags=[u.Name("FarmSpill"),u.Name(BATCH)]
    else:jet=one("FarmSpill")
    if jet.get_actor_enable_collision() or jet.static_mesh_component.mobility!=u.ComponentMobility.MOVABLE:
        raise RuntimeError("Fixed or solid farm outlet")
    u.log(f"Field verge PASS plants={count} props={placed}")


def daylight(actors,repair):
    lights={"FarmMotorLamp":(505.,702.,.82),"FarmWork":(207.,375.,.51),"FarmBench":(738.,655.,.75)}
    found=set()
    for a in actors.get_all_level_actors():
        if isinstance(a,u.DirectionalLight):
            c=a.get_component_by_class(u.DirectionalLightComponent)
            if repair:
                a.modify();c.modify()
                a.set_actor_rotation(u.Rotator(roll=0.,pitch=-21.,yaw=141.),False)
                c.set_intensity(4.16)
                c.set_editor_property("light_source_angle",3.6)
                c.set_editor_property("contact_shadow_length",.084)
                c.set_editor_property("volumetric_scattering_intensity",.84)
                c.set_light_color(u.LinearColor(.98,.883,.742,1))
            found.add("sun")
        elif isinstance(a,u.SkyLight):
            c=a.get_component_by_class(u.SkyLightComponent)
            if repair:
                a.modify();c.modify()
                c.set_light_color(u.LinearColor(.69,.82,.99,1))
                c.set_intensity(.304)
            found.add("sky")
        elif isinstance(a,u.ExponentialHeightFog):
            c=a.get_component_by_class(u.ExponentialHeightFogComponent)
            if repair:
                a.modify();c.modify()
                for field,value in (("fog_density",.129),("fog_height_falloff",.49),("start_distance",202.),
                    ("fog_max_opacity",.916),("volumetric_fog_extinction_scale",1.87),
                    ("volumetric_fog_scattering_distribution",.48),
                    ("fog_inscattering_luminance",u.LinearColor(.291,.353,.411,1))):
                    c.set_editor_property(field,value)
            if abs(c.get_editor_property("fog_density")-.129)>.001:raise RuntimeError("Field fog not retained")
            found.add("mist")
        elif a.tags and str(a.tags[0]) in lights:
            key=str(a.tags[0])
            c=a.get_component_by_class(u.PointLightComponent)
            if repair:
                a.modify();c.modify()
                power,reach,scatter=lights[key]
                c.set_intensity(power)
                c.set_editor_property("source_radius",9.)
                c.set_editor_property("attenuation_radius",reach)
                c.set_editor_property("volumetric_scattering_intensity",scatter)
                c.set_editor_property("cast_volumetric_shadow",True)
            found.add(key)
    if found!={"sun","sky","mist",*lights}:raise RuntimeError("Missing farm source "+str(sorted(found)))
    u.log("Field light PASS three work lamps, sun, sky and mist")


def apply(project,repair,layers,keys):
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"Furrow")
    scans["BankColor"]=L.load_asset(FOLDER+"/Verge/BankColor")
    if repair:furrow_finish.build(scans)
    mats={key:L.load_asset(FOLDER+"/M_Furrow"+key)for key in layers}
    for key,m in mats.items():
        props=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if key=="Spill":props.append(P.MP_OPACITY)
        if key=="Pond":props.append(P.MP_OPACITY_MASK)
        if not m or not all(E.get_material_property_input_node(m,k) for k in props):
            raise RuntimeError("Incomplete field surface "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L010"):raise RuntimeError("Missing L010")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    dress(actors,repair)
    daylight(actors,repair)
    counts=Counter()
    valves=set()
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        name=c.static_mesh.get_name()
        if name in ("Tractor","Trailer","Bicycle"):raise RuntimeError("Unexpected vehicle in Level 10")
        if name=="Bleed" and not a.actor_has_tag("FarmVane"):
            tag=WHEELS[int(a.get_actor_location().y>0)]
            if repair:
                a.modify();c.modify()
                c.set_mobility(u.ComponentMobility.MOVABLE)
                a.tags=[u.Name(tag)]
                a.set_actor_label(tag)
                # The rim can be targeted directly. It must not jostle a
                # player standing against the open channel when it turns.
                c.set_collision_profile_name("IgnoreOnlyPawn")
                a.set_actor_enable_collision(True)
            if (not a.actor_has_tag(tag) or c.mobility!=u.ComponentMobility.MOVABLE or
                not a.get_actor_enable_collision() or str(c.get_collision_profile_name())!="IgnoreOnlyPawn"):raise RuntimeError("Irrigation wheel "+tag)
            valves.add(tag)
        if name=="Reeds":
            clumps=a.get_component_by_class(u.InstancedStaticMeshComponent)
            for i in range(clumps.get_instance_count()):
                tr=clumps.get_instance_transform(i,world_space=True)
                q=tr.translation
                if q.y>2170 or abs(q.x-5670)>98:continue
                if not repair:raise RuntimeError("Reeds block the discharge")
                a.modify();clumps.modify()
                tr.translation=u.Vector(q.x-481,q.y,q.z)
                if not clumps.update_instance_transform(i,tr,world_space=True,mark_render_state_dirty=True,teleport=True):
                    raise RuntimeError("Missing bank reeds")
        if a.actor_has_tag("FarmWheat"):
            # Move the four clumps growing over the old outfall. Preserve
            # the planting count and the disturbance material on every stem.
            crop=a.get_component_by_class(u.InstancedStaticMeshComponent)
            for i in range(crop.get_instance_count()):
                tr=crop.get_instance_transform(i,world_space=True)
                q=tr.translation
                if not (5320<q.x<6220 and 940<q.y<2050):continue
                if not repair:raise RuntimeError("Overgrown outlet")
                a.modify();crop.modify()
                tr.translation=u.Vector(q.x-4200,q.y+1005,q.z)
                if not crop.update_instance_transform(i,tr,world_space=True,mark_render_state_dirty=True,teleport=True):
                    raise RuntimeError("Lost stalks at the mill")
        if name=="Cube" and (a.get_actor_location()-u.Vector(5740,2590,-.32)).length()<.6:
            if repair:
                a.modify()
                a.tags=[u.Name("FarmPond")]
            if a.get_actor_enable_collision() or not a.actor_has_tag("FarmPond"):raise RuntimeError("Missing pond")
        bindings=BINDINGS.get(name,())
        if a.actor_has_tag("Tilled"):bindings=((0,"Earth"),)
        elif a.actor_has_tag("FarmPath"):bindings=((0,"Lane"),)
        elif a.actor_has_tag("FarmPond"):bindings=((0,"Pond"),)
        elif a.actor_has_tag("FarmSpill"):bindings=((0,"Spill"),)
        for i,key in bindings:
            if repair:
                a.modify();c.modify()
                c.set_material(i,mats[key])
            if c.get_material(i)!=mats[key]:raise RuntimeError("Missing field binding "+name)
            counts[key]+=c.get_instance_count() if isinstance(c,u.InstancedStaticMeshComponent) else 1
    if counts!=EXPECTED or valves!=set(WHEELS):raise RuntimeError("Field coverage "+str((counts,valves)))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L010")
    u.log("Field finishes PASS "+str(counts))
