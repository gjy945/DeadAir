"""Level 1. Fit an existing map without duplicating gameplay actors on reimport."""
from collections import Counter
import unreal as u
import bay
from exchange_map import pose,box
import gantry_finish as finish
from surfaces import L,FOLDER,E,P

V=u.Vector
HISM=u.HierarchicalInstancedStaticMeshComponent
DETAIL="GantryDetail"
MOVING=("BayCurtain","BayPawl","BayCargo")


def model(project,key,repair):
    name="Bay"+key
    if repair:
        job=u.AssetImportTask()
        for prop,val in dict(filename=str(project/"Scans/Gantry"/(name+".glb")),
                             destination_path="/Game/Imported/Gantry",automated=True,
                             save=True,replace_existing=True).items():
            job.set_editor_property(prop,val)
        u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([job])
        results=[item for item in job.get_objects() if isinstance(item,u.StaticMesh)]
        if len(results)!=1 or results[0].get_name()!=name:raise RuntimeError("Missing gantry mesh "+name)
    mesh=L.load_asset(f"/Game/Imported/Gantry/{name}/StaticMeshes/{name}")
    if not mesh or len(mesh.static_materials)!=(2 if key=="Refuge" else 1):
        raise RuntimeError("Unexpected gantry slots "+name)
    return mesh


def parts():
    # Coordinates in the carriage's rest pose. Only the carriage translates.
    crates=[pose(849+dx,y,z,(.96,1.,1.),yaw)
            for dx,y,z,yaw in ((0,2073,326,90),(0,2127,326,-90),(1,2074,372.4,89),(-1,2127,372.4,90))]
    bracing=[];bands=[]
    for side in (-1,1):
        y=2100+side*59
        for z in (338,404):
            bracing.append(box(850,y,z,149,4,6))
        for x in (804,896):
            bracing.append(box(x,y,373,4,3,94))
        bracing.append(box(850+74*side,2100,385,5,110,5))
        bracing.append(box(850+46*side,2100,419,4,116,2))
        for x in (776,924):
            bands.append(box(x,y,389,9,6,33))
        bands.append(box(850,y+side*4,389,13,3,128))
    # Jaw and saddle meet at the bypass elbow. The stop frame hangs outside
    # the cage envelope and stays on the building when the carriage leaves.
    jaw=[]
    stops=[];frame=[]
    for side in (-1,1):
        y=1000+side*76
        jaw.extend([box(3550,y,453,43,12,46),box(3550,y,432,48,17,10),
                    box(3550,1000+side*49,478,46,66,9)])
        x=4750+side*105
        frame.extend([box(x,2200,527,11,14,222),box(x,2200,430,24,19,61),
                      box(x,2200,634,37,38,12),box(x,2150,494,10,108,11)])
        stops.extend([box(x,2211,430,15,4,57),box(x,2190,430,15,3,57)])
    frame.extend([box(4750,2200,551,221,15,15),box(4670,2600,362,9,9,29),
                  box(4670,2611,376,33,22,29),box(4670,2613,392,38,32,4)])
    # Cylinders have their long axis along local Z.
    lenses=[];rims=[]
    for x,y,z,r in ((4670,2627,376,18),(4750,2219,551,29)):
        rims.append(pose(x,y-8,z,((r+8)*.01,(r+8)*.01,.135),90,-90))
        lenses.append(pose(x,y,z,(r*.01,r*.01,.056),90,-90))
    yield "BayCargo","Freight","Freight",crates
    yield "BayCargo","Cube","Steel",bracing
    yield "BayCargo","Cube","Mark",bands
    yield "BayPawl","Cube","Mark",jaw
    yield "BayStop","Cube","Mark",stops
    yield "BayGallows","Cube","Steel",frame
    yield "BayBezel","Cylinder","Steel",rims
    yield "BaySignal","Cylinder","Signal",lenses
    yield "BayDrum","Drum","Shutter",[pose(5185.5,2150,0,(1,1,1),90)]
    yield "BayCurtain","Shutter","Shutter",[pose(0,0,0,(1,1,1),90)]
    # Keep freight against perimeter walls, off both approach routes. Only
    # ground freight is solid. Existing pallets, pipes and switches stay clear.
    hold=[]
    for x,y,yaw,tiers in ((244,471,88,2),(371,476,89,1),(263,542,-86,1),(1748,190,0,3),
                          (1810,190,2,2),(4420,246,91,2),(4550,242,-89,1),
                          (4690,240,91,2),(1440,3458,86,2),(1573,3459,87,1),
                          (2735,3480,-91,2),(3698,3455,2,3),(3760,3454,-1,1)):
        for i in range(tiers):
            hold.append(pose(x+i,y+i,1+i*46.4,(1,1,1),yaw+i*1.6))
    yield "BayStores","Freight","Freight",hold


def fit(actors,meshes,mats):
    world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
    known={a.get_path_name() for a in actors.get_all_level_actors()}
    for role,key,material,transforms in parts():
        mesh=meshes[key]
        count=u.DAMapAuthor.plant(world,mesh,mats[material],transforms,role=="BayStores")
        additions=[a for a in actors.get_all_level_actors() if a.get_path_name() not in known]
        if len(additions)!=1 or count!=len(transforms):raise RuntimeError("Failed to plant "+role)
        actor=additions[0]
        known.add(actor.get_path_name())
        actor.set_actor_label(role+key+material)
        actor.set_editor_property("tags",[u.Name(DETAIL),u.Name(role)])
        c=actor.get_component_by_class(HISM)
        if role in MOVING:
            c.set_mobility(u.ComponentMobility.MOVABLE)
            if role=="BayCurtain":actor.set_actor_location(V(5187,2150,0),False,True)
            if role=="BayPawl":actor.set_actor_location(V(0,0,46),False,True)


def inspect(actors,meshes,mats,repair):
    counts=Counter()
    expected=Counter()
    for role,key,material,transforms in parts():expected[(role,key,material)]+=len(transforms)
    seen=Counter()
    for actor in actors.get_all_level_actors():
        c=actor.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.get_material(0):continue
        count=c.get_instance_count() if isinstance(c,u.InstancedStaticMeshComponent) else 1
        if actor.actor_has_tag(DETAIL):
            role=str(actor.tags[1])
            if not isinstance(c,HISM):raise RuntimeError("Gantry instances missing")
            if (c.get_editor_property("mobility")==u.ComponentMobility.MOVABLE)!=(role in MOVING):
                raise RuntimeError("Wrong mobility "+role)
            solid=c.get_editor_property("body_instance").get_editor_property("collision_enabled")!=u.CollisionEnabled.NO_COLLISION
            if solid!=(role=="BayStores"):raise RuntimeError("Unexpected gantry collision "+role)
            key=next(k for k,v in meshes.items() if v==c.static_mesh)
            material=next(k for k,v in mats.items() if v==c.get_material(0))
            seen[(role,key,material)]+=count
            continue
        at=actor.get_actor_location()
        name=c.get_material(0).get_name()
        if actor.actor_has_tag("BayDoor") or name in ("MI_Rail_164_35","MI_Rail_3_72"):
            # Keep the original physics panel and its tag. The thin slats
            # are driven by the same interpolation as the collision shape.
            if repair:
                c.modify();c.set_visibility(False);c.set_hidden_in_game(True);c.set_cast_shadow(False)
            if c.is_visible() or not c.get_editor_property("hidden_in_game"):raise RuntimeError("Stale housing")
            counts["Panel" if actor.actor_has_tag("BayDoor") else "Hangers"]+=count
            continue
        shell=next((role for prefix,role in (("MI_BayFloor_","Slab"),("MI_Poured_","Concrete"),("MI_Masonry_","Masonry"))
                    if name.startswith(prefix) or c.get_material(0)==mats[role]),None)
        if shell:
            if repair:
                c.modify();c.set_material(0,mats[shell])
            if c.get_material(0)!=mats[shell]:raise RuntimeError("Gantry finish "+shell)
            counts[shell]+=count
            continue
        if name=="MI_Rail_3_414":
            if repair:
                actor.modify();c.modify()
                actor.set_actor_transform(box(at.x,at.y,489,1.7,1.7,302),False,True)
            counts["Wire"]+=count
            continue
        if actor.actor_has_tag("Tube"):
            key,material,z,size,tags="Pendant","Lamp",639,(1.31,1.05,1.1),["Tube","GuardLight"]
        elif actor.actor_has_tag("RefugeShell") or (name=="M_Fluorescent" and abs(at.z-231)<.1):
            key,material,z,size,tags="Refuge","Shade",338,(.84,)*3,["RefugeShell"]
        elif actor.actor_has_tag("Load") and (name=="M_Fluorescent" or c.static_mesh==meshes["Worklight"]):
            key,material,z,size,tags="Worklight","Work",315,(.89,1.,.86),["Load"]
        else:continue
        if repair:
            actor.modify();c.modify()
            actor.set_editor_property("tags",[u.Name(t) for t in tags])
            c.set_static_mesh(meshes[key])
            c.set_material(0,mats[material])
            if key=="Refuge":c.set_material(1,mats["Glass"])
            c.set_collision_enabled(u.CollisionEnabled.NO_COLLISION)
            actor.set_actor_transform(pose(at.x,at.y,z,size),False,True)
        if not all(actor.actor_has_tag(t) for t in tags) or c.static_mesh!=meshes[key] or c.get_material(0)!=mats[material]:
            raise RuntimeError("Unfitted fixture "+key)
        if abs(actor.get_actor_location().z-z)>.1:raise RuntimeError("Wrong suspension height "+key)
        if key=="Refuge" and c.get_material(1)!=mats["Glass"]:raise RuntimeError("Missing refuge lens")
        counts[key]+=count
    need=Counter(Slab=55,Concrete=86,Masonry=8,Panel=1,Hangers=36,Wire=5,Pendant=12,Refuge=len(bay.REFUGES),Worklight=1)
    if counts!=need or seen!=expected:raise RuntimeError(f"Gantry fittings {counts} expected {need}, extra {seen-expected} lost {expected-seen}")
    u.log("GantryFittings PASS "+str(dict(counts)))


def apply(project,repair,models,layers):
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    meshes={k:model(project,k,repair) for k in models}
    meshes.update({key:L.load_asset("/Engine/BasicShapes/"+key) for key in ("Cube","Cylinder")})
    if repair:finish.build(meshes)
    mats={name:L.load_asset(FOLDER+"/M_Gantry"+name) for name in layers}
    for key,mat in mats.items():
        pins=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if key in ("Lamp","Work","Shade","Glass","Signal"):pins.append(P.MP_EMISSIVE_COLOR)
        if not mat or not all(E.get_material_property_input_node(mat,pin) for pin in pins):
            raise RuntimeError("Missing gantry inputs on "+key)
    if not levels.load_level("/Game/Generated/L001"):raise RuntimeError("Cannot load gantry")
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(DETAIL):actors.destroy_actor(a)
        fit(actors,meshes,mats)
    inspect(actors,meshes,mats,repair)
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save gantry")
