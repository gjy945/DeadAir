"""Apply the new road finishes inside L069. Never repaint the city's shared tunnel."""
from collections import Counter
import unreal as u
from surfaces import L,P,E,FOLDER
from exchange_map import pose
from crossing_finish import import_scans
import motor_finish,motor_call

BINDINGS={
    "RoadBed":((0,"Course"),),
    "Liner":((0,"Shell"),(1,"Panels"),(2,"Bore")),
    "Portal":((0,"Shell"),(1,"Bore")),
    "Palisade":((1,"Lining"),),
    "Overpass":((0,"Beam"),),
    "RoadPin":((0,"Stud"),),
    "WBeam":((0,"Barrier"),),
    "ScreenGlass":((0,"Glass"),),
}
COUNTS={"RoadBed":565,"Liner":279,"Portal":3,"Palisade":1121,"Overpass":14,
        "RoadPin":1145,"WBeam":3369,"ScreenGlass":1}


def verges():
    # The same letterbox and hedge as the next street encroach on the
    # three service bays. Leave the two walking lanes beside the car free.
    for i,(cx,side) in enumerate(((589200,-1),(616800,1),(644400,-1))):
        def at(x,y,z,angle,k):
            scale=k if isinstance(k,tuple) else (k,)*3
            return pose(cx+x,side*y,z,scale,angle if side>0 else 180-angle)
        yield i,"Suburb","Letterbox",True,[at(201,89370,-16,-6,.97)]
        yield i,"Suburb","Hedge",True,[at(380,89408,0,90,(1.,.94,.83)),at(380,89601,0,91,(1.,.94,.91))]
        yield i,"Sets","Shrub",False,[at(-370,89641,0,-21,.253),at(349,89744,0,45,.27)]
        yield i,"Sets","Branches",False,[at(x,y,1,j*79,k)for j,(x,y,k)in enumerate((
            (213,89241,.53),(190,89335,.39),(121,89491,.49),(255,89590,.71),(-266,89377,.41),
            (-295,89628,.73),(-160,89671,.42),(-354,89212,.59),(142,89188,.32),(176,88809,.29)))]
        yield i,"Sets","Grass",False,[at(x,y,-2,64*j,(k,k,k*.74))for j,(x,y,k)in enumerate((
            (354,88720,.38),(383,88926,.49),(402,89083,.49),(358,89213,.52),(307,89278,.84),
            (253,89399,.77),(219,89374,.41),(189,89390,.36),(304,89469,.93),(302,89608,.8),
            (235,89696,.97),(-397,89627,.62),(-333,89550,.61),(-314,89481,.76),(-395,89271,.46)))]


def dress(actors,repair):
    tag="CuttingVerge"
    if repair:
        for actor in actors.get_all_level_actors():
            if actor.actor_has_tag(tag):actors.destroy_actor(actor)
        world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
        known={a.get_path_name() for a in actors.get_all_level_actors()}
        for i,group,key,solid,items in verges():
            mesh=L.load_asset(f"/Game/Imported/{group}/{key}/{key}/StaticMeshes/{key}")
            if not mesh:raise RuntimeError("Missing verge kit "+key)
            if len(items)==1:
                # The single mailbox keeps its original non-instanced
                # glTF material. It shares this mesh with Level 9.
                item=actors.spawn_actor_from_object(mesh,items[0].translation)
                item.set_actor_transform(items[0],False,True)
                item.static_mesh_component.set_collision_profile_name("BlockAll" if solid else "NoCollision")
            elif u.DAMapAuthor.plant(world,mesh,None,items,solid)!=len(items):
                raise RuntimeError("Failed to place verge "+key)
            created=[a for a in actors.get_all_level_actors() if a.get_path_name() not in known]
            if len(created)!=1:raise RuntimeError("Untracked verge kit "+key)
            actor=created[0]
            known.add(actor.get_path_name())
            actor.set_actor_label(f"LastBay_{i}_{key}")
            actor.set_editor_property("tags",[u.Name(tag),u.Name("LastBay"+str(i))])
    expected={(i,key):(solid,items)for i,group,key,solid,items in verges()}
    count=0
    for actor in actors.get_all_level_actors():
        if not actor.actor_has_tag(tag):continue
        i=next(n for n in range(3) if actor.actor_has_tag("LastBay"+str(n)))
        comp=actor.get_component_by_class(u.StaticMeshComponent)
        solid,items=expected.pop((i,comp.static_mesh.get_name()))
        batch=isinstance(comp,u.InstancedStaticMeshComponent)
        if batch!=(len(items)>1):raise RuntimeError("Incorrect verge material layout")
        if (batch and comp.get_instance_count()!=len(items)) or str(comp.get_collision_profile_name())!=("BlockAll" if solid else "NoCollision"):
            raise RuntimeError("Missing verge or unsafe collision")
        for index,tr in enumerate(items):
            actual=comp.get_instance_transform(index,world_space=True) if batch else actor.get_actor_transform()
            if (actual.translation-tr.translation).length()>.3:raise RuntimeError("Shifted verge")
        count+=len(items)
    if expected:raise RuntimeError("Missing verge kits")
    u.log(f"Road verge PASS instances={count}")


def apply(project,repair,layers,keys):
    capture=import_scans(project,keys,repair,lambda key:L.load_asset("/Game/"+key),"Cutting")
    capture.update(motor_finish.drop_maps(project,repair))
    if repair:motor_finish.build(capture)
    mats={name:L.load_asset(FOLDER+"/M_Cutting"+name) for name in layers}
    for name,mat in mats.items():
        props=[P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_NORMAL,P.MP_OPACITY if name=="Glass" else P.MP_AMBIENT_OCCLUSION]
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in props):
            raise RuntimeError("Incomplete road finish "+name)
    for key in ("Wet","Blade","Rain"):
        if u.Name(key) not in E.get_scalar_parameter_names(mats["Glass"]):
            raise RuntimeError("Glass has no "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L069"):raise RuntimeError("Cannot open road map")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    dress(actors,repair)
    motor_call.install(actors,repair)
    counts=Counter()
    groups=Counter()
    for a in u.get_editor_subsystem(u.EditorActorSubsystem).get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        name=c.static_mesh.get_name()
        if name in ("Sedan","RimLeft","RimRight") and u.Name("HighwaySection") in a.tags:
            x=c.get_instance_transform(0,world_space=True).translation.x/100.
            for i,start in enumerate((2150,3930,5060)):
                if abs(start-x)>3:continue
                key=u.Name("Counterflow"+str(i))
                if repair:
                    a.modify();c.modify()
                    c.set_mobility(u.ComponentMobility.MOVABLE)
                    if key not in a.tags:a.tags=[*a.tags,key]
                if key not in a.tags or c.mobility!=u.ComponentMobility.MOVABLE:
                    raise RuntimeError("Static traffic rig "+name)
                groups[i,name]+=c.get_instance_count()
        if name not in BINDINGS:continue
        for i,layer in BINDINGS[name]:
            if repair:
                a.modify();c.modify()
                c.set_material(i,mats[layer])
            if c.get_material(i)!=mats[layer]:raise RuntimeError("Lost highway surface "+name)
        counts[name]+=c.get_instance_count() if isinstance(c,u.InstancedStaticMeshComponent) else 1
    expected={(i,key):n for i in range(3) for key,n in (("Sedan",1),("RimLeft",2),("RimRight",2))}
    if groups!=expected:raise RuntimeError("Missing traffic rig "+str(groups))
    if dict(counts)!=COUNTS:raise RuntimeError("Highway geometry mismatch "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L069")
    u.log("Road surfaces PASS "+str(counts))
