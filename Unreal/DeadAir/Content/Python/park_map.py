"""Install and validate the Level 35 refit on new and already imported maps."""
from collections import Counter
import unreal as u
from exchange_map import box,pose
from surfaces import L,FOLDER,E,P,grade_source,motorway_materials
import park_finish

V=u.Vector
HISM=u.HierarchicalInstancedStaticMeshComponent
DETAIL="ParkDetail"
CALLS=(("GroundCall",5),("RelayCall",300))


def model(project,key,repair):
    if repair:
        job=u.AssetImportTask()
        for attr,val in dict(filename=str(project/"Scans/CallPoint"/(key+".glb")),
                             destination_path="/Game/Imported/CallPoint",automated=True,
                             replace_existing=True,save=True).items():
            job.set_editor_property(attr,val)
        u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([job])
        imported=[m for m in job.get_objects() if isinstance(m,u.StaticMesh)]
        if len(imported)!=1 or imported[0].get_name()!=key:raise RuntimeError("Failed to import "+key)
    mesh=L.load_asset(f"/Game/Imported/CallPoint/{key}/StaticMeshes/{key}")
    if not mesh or len(mesh.static_materials)!=(3 if key in ("WallLight","FireBottle") else 1):
        raise RuntimeError("Unexpected slots on "+key)
    sm=u.get_editor_subsystem(u.StaticMeshEditorSubsystem)
    if key in ("PullBox","WaterWall","FireBottle"):
        if repair and not sm.get_simple_collision_count(mesh):
            sm.add_simple_collisions(mesh,u.ScriptingCollisionShapeType.BOX)
            L.save_loaded_asset(mesh)
        if not sm.get_simple_collision_count(mesh):raise RuntimeError("No collision on "+key)
    return mesh


def fittings():
    # Rails are fastened above the original cable endpoints. The central
    # incline is swept by a moving chassis, so keep it free right down to 3F.
    saddles=[];conduit=[];paint=[]
    for k in range(5):
        z=k*300
        x0=-427 if k%2 else 408
        for side in (-1,1):
            x=x0+side*188
            saddles.append(box(x,-74,z+247,16,24,13))
            conduit.append(box(x,-74,z+259,4.1,4.1,26))
        for x in (-1200,-400,400,1200):
            for y in (420,-1020):
                # Rolled, zinc-plated corner guards at the foot of the pillars.
                for side in (-1,1):
                    paint.append(box(x+side*23.5,y,z+41,5.5,63.6,62))
                    saddles.append(box(x+side*23.6,y,z+34,5.7,64,9.5))
                    saddles.append(box(x+side*23.6,y,z+58,5.7,64,9.5))
    for y in (278,502):
        saddles.append(box(1490,y,468,14,15,11))
        conduit.append(box(1490,y,513,4.4,4.4,102))
    # Switch plates at the ramp and the loop and a rigid support for the winch.
    saddles.extend([box(-1664,-52,592,31,26,15),box(1481,362,420,14,13,17),
                    box(-1664,-52,661,12,12,24),box(1625,1200,133,17,12,17)])
    for tag,z in CALLS:
        saddles.extend([box(1200,451.6,z+119,24,2.9,32),box(1200,451.6,z+144,13,4,15)])
        conduit.extend([box(1200,451.5,z+182,3,3,69),box(1200,451.5,z+207,20,5,28)])
    # Pilot housings. The boom lights are mounted above the gate pivot
    # instead of on either moving arm, away from the opening sweep.
    for x in (1619,1631):saddles.append(box(x,1194,135,11,6,13))
    yield "CallBezels","Cylinder","Steel",[pose(1200,454,z+144,(.127,.127,.049),90,-90) for _,z in CALLS],False
    yield "Fasteners","Cylinder","Enamel",[pose(1200+dx,453.23,z+119+dy,(.009,.009,.007),90,-90)
                                            for _,z in CALLS for dx in (-10,10) for dy in (-13.6,13.6)],False
    yield "Supports","Cube","Steel",saddles,False
    yield "Risers","Cube","Steel",conduit,False
    yield "Corners","Cube","Mark",paint,False
    # One outlined five-storey stencil per pier. Local +X is to the
    # driver's right when approaching from +Y. Keep the print on the face.
    digits=[pose(x,y,0,(1.,)*3) for x in (-1200,-400,400,1200) for y in (450.19,-989.82)]
    yield "Figures","FloorStencil","Enamel",digits,False
    yield "FireLights","WallLight","Original",[pose(1200,454,z+211,(.73,)*3) for _,z in CALLS],False
    yield "CallLens","Cylinder","Pilot",[pose(1200,455,z+144,(.102,.102,.048),90,-90) for _,z in CALLS],False
    for tag,x,y,z,rad,yaw in (("LoopLens",-1664,-52,674,13,0),("CircuitLens",1481,362,431,14,0),
                              ("BlueLens",1619,1189,135,9,-90),("AmberLens",1631,1189,135,9,-90)):
        yield tag,"Cylinder","Pilot",[pose(x,y,z,(rad*.01,rad*.01,.066),yaw,-90 if yaw else 0)],False
    # Paired concrete barriers protect the service edge, not the driveable lanes.
    yield "Shields","WaterWall","Original",[pose(x,y,z+.3,(1.,)*3,heading) for x,y,z,heading in (
        (-1018,1312,1500,1),(-856,1316,1500,2),(486,1286,1500,-13),
        (743,-1341,1200,1),(901,-1340,1200,-1),(716,1280,900,6),
        (-1552,1302,600,-7),(-1388,1282,600,-8),(-518,-1371,600,2),
        (246,1313,300,4),(-320,-1361,5,0),(-157,-1360,5,1))],True
    yield "Extinguishers","FireBottle","Original",[pose(x,y,z,(1.,)*3,yaw) for x,y,z,yaw in (
        (-753,117,1500,-5),(-1162,431,1200,39),(437,-1020,900,-6),
        (-1162,429,600,-8),(1158,412,300,13),(1160,416,5,-11))],True
    yield "LaneCones","Cones","Original",[pose(x,y,z,(1.,)*3,yaw) for x,y,z,yaw in (
        (-643,341,1500,46),(-508,115,1500,8),(-741,1152,1500,14),(373,1127,1500,-4),
        (-1487,97,1200,-12),(-1303,430,1200,31),(963,-1268,1200,27),(913,505,900,21),
        (613,1099,900,8),(132,1141,900,3),(-1512,-74,600,6),(-1260,1378,600,16),
        (-905,1237,600,7),(542,392,600,19),(603,427,600,4),(-120,1267,300,0),
        (1327,510,300,31),(1181,-924,5,5),(1327,1073,5,19),(1137,1188,5,5))],False


def install(actors,meshes,mats):
    world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
    known={a.get_path_name() for a in actors.get_all_level_actors()}
    for role,key,finish,items,solid in fittings():
        mesh=meshes[key]
        mat=mesh.get_material(0) if finish=="Original" else mats[finish]
        n=u.DAMapAuthor.plant(world,mesh,mat,items,solid)
        added=[a for a in actors.get_all_level_actors() if a.get_path_name() not in known]
        if n!=len(items) or len(added)!=1:raise RuntimeError("Invalid batch "+role)
        obj=added[0]
        obj.set_actor_label("Garage"+role)
        obj.set_editor_property("tags",[u.Name(DETAIL),u.Name(role)])
        known.add(obj.get_path_name())
        comp=obj.get_component_by_class(HISM)
        if key=="WallLight":
            comp.set_material(1,mats["Frost"])
            comp.set_material(2,mats["Frost"])
    for tag,z in CALLS:
        # The original model has its own separate pull pivot. Preserve its
        # local offset after enlargement so the handle rotates out of the box.
        scale=1.65
        for key,role,y,height in (("PullBox",tag,453.,z+119.),
                                  ("PullHandle","CallHandle",453.+1.477593*scale,z+119.-3.305625*scale)):
            obj=actors.spawn_actor_from_object(meshes[key],V(1200,y,height))
            obj.set_actor_label(tag+key)
            obj.set_editor_property("tags",[u.Name(DETAIL),u.Name(role)])
            obj.set_actor_scale3d(V(scale,scale,scale))
            c=obj.get_component_by_class(u.StaticMeshComponent)
            if key=="PullHandle":
                c.set_mobility(u.ComponentMobility.MOVABLE)
                c.set_collision_profile_name("NoCollision")
                obj.set_actor_enable_collision(False)
                c.set_material(0,meshes["PullBox"].get_material(0))
            else:c.set_collision_profile_name("BlockAll")
        lamp=actors.spawn_actor_from_class(u.PointLight,V(1200,484,z+184))
        lamp.set_editor_property("tags",[u.Name(DETAIL),u.Name("CallLight")])
        light=lamp.get_component_by_class(u.PointLightComponent)
        light.set_mobility(u.ComponentMobility.MOVABLE)
        light.set_editor_property("intensity_units",u.LightUnits.LUMENS)
        light.set_intensity(97.)
        light.set_attenuation_radius(358.)
        light.set_light_color(u.LinearColor(1.,.59,.255,1.))
        light.set_editor_property("source_radius",7.)
        light.set_editor_property("cast_shadows",True)


def inspect(actors,meshes,mats,repair):
    counts=Counter()
    plan={role:(key,finish,len(items),solid) for role,key,finish,items,solid in fittings()}
    for actor in actors.get_all_level_actors():
        c=actor.get_component_by_class(u.StaticMeshComponent)
        if actor.actor_has_tag(DETAIL):
            role=str(actor.tags[1])
            counts[role]+=1
            if role=="CallLight":continue
            solid=c.get_collision_enabled()!=u.CollisionEnabled.NO_COLLISION
            if role in plan:
                key,finish,num,expect=plan[role]
                if not isinstance(c,HISM) or c.get_instance_count()!=num or c.static_mesh!=meshes[key] or solid!=expect:
                    raise RuntimeError("Invalid garage fitting "+role)
                if finish!="Original" and c.get_material(0)!=mats[finish]:raise RuntimeError("Wrong finish "+role)
            else:
                handle=role=="CallHandle"
                if solid==handle or c.static_mesh!=meshes["PullHandle" if handle else "PullBox"]:
                    raise RuntimeError("Call switch collision "+role)
                if handle and (c.get_editor_property("mobility")!=u.ComponentMobility.MOVABLE or
                               c.get_material(0)!=meshes["PullBox"].get_material(0)):
                    raise RuntimeError("Call lever mounting")
            continue
        if not c or not c.static_mesh:continue
        mesh=c.static_mesh.get_name()
        if mesh=="Cube" and c.get_material(0).get_name() in ("MI_Poured_62_54","MI_Rail_53_63"):
            # Earlier maps placed the south row's kick plates 40 cm out
            # into the aisle. Move these two batches once, including collision.
            if not isinstance(c,u.InstancedStaticMeshComponent):raise RuntimeError("Missing pier batches")
            for i in range(c.get_instance_count()):
                t=c.get_instance_transform(i,world_space=True)
                at=t.translation
                if repair and abs(at.y+980)<.1:
                    c.modify()
                    t.translation=V(at.x,-1020,at.z)
                    if not c.update_instance_transform(i,t,world_space=True,mark_render_state_dirty=True,teleport=True):
                        raise RuntimeError("Pier footing move failed")
                if abs(c.get_instance_transform(i,world_space=True).translation.y+1020)<.1:
                    counts["SouthGuards"]+=1
        if mesh in ("DeckBase","DeckSpan","DeckTop"):
            if repair:
                c.modify()
                c.set_material(0,mats["Deck"])
            if c.get_material(0)!=mats["Deck"]:raise RuntimeError("Garage finish")
            counts["Deck"]+=1
        elif actor.actor_has_tag("StripPan") or c.get_material(0).get_name()=="M_Fluorescent":
            if repair:
                at=actor.get_actor_location()
                actor.modify();c.modify()
                actor.set_editor_property("tags",[u.Name("StripPan")]+([u.Name("LitStrip")] if at.z<300 else []))
                c.set_static_mesh(meshes["Strip"])
                c.set_material(0,mats["Housing"])
                c.set_material(1,mats["Tube"])
                c.set_collision_enabled(u.CollisionEnabled.NO_COLLISION)
                actor.set_actor_transform(pose(at.x,at.y,260.+300.*round((at.z-260.)/300.),(1.27,2.34,1.41)),False,True)
            if c.static_mesh!=meshes["Strip"] or c.get_material(0)!=mats["Housing"] or c.get_material(1)!=mats["Tube"]:
                raise RuntimeError("Garage tube fitting")
            counts["Strip"]+=1
            if actor.actor_has_tag("LitStrip"):counts["Bank"]+=1
    expected=Counter(Deck=4,SouthGuards=40,Strip=74,Bank=14,GroundCall=1,RelayCall=1,CallHandle=2,CallLight=2)
    expected.update(plan.keys())
    if expected!=counts:raise RuntimeError(f"Garage counts missing {expected-counts}, extra {counts-expected}")
    u.log("ParkFittings PASS "+str(dict(counts)))


def apply(project,repair,models,layers):
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    meshes={key:model(project,key,repair) for key in models}
    meshes.update({key:L.load_asset("/Engine/BasicShapes/"+key) for key in ("Cube","Cylinder")})
    meshes["Cones"]=L.load_asset("/Game/Imported/City/Cones/Cones/StaticMeshes/Cones")
    meshes["Strip"]=L.load_asset("/Game/Imported/Exchange/Lamp/ExchangeLamp/StaticMeshes/ExchangeLamp")
    # Interchange's stock parent lacks the instanced static mesh shader.
    # Reuse the local, instancing-enabled parents already used in the city.
    batches=[meshes[k] for k in ("FireBottle","WallLight","WaterWall","Cones")]
    if repair:
        motorway_materials(batches)
        park_finish.build()
    # Setting a local glTF parent may reset texture overrides. Resolve the
    # imported packages by name and re-check every slot after a cold reload.
    for key in ("PullBox","WaterWall","WallLight","FireBottle"):
        mesh=meshes[key]
        for i in range(3 if key=="FireBottle" else 1):
            child=mesh.get_material(i)
            for param,suffix in (("BaseColor","diff"),("Normal","nor_gl"),("MetallicRoughness","arm")):
                path=f"/Game/Imported/CallPoint/{key}/Textures/{child.get_name()}_{suffix}_2k"
                source=L.load_asset(path)
                if not source:raise RuntimeError("Missing safety scan "+path)
                if repair:E.set_material_instance_texture_parameter_value(child,param+"Texture",source)
                if E.get_material_instance_texture_parameter_value(child,param+"Texture")!=source:
                    raise RuntimeError("Garage texture fallback "+path)
            if repair:
                grade_source(child,"Safety")
                E.update_material_instance(child)
                L.save_loaded_asset(child,False)
    for mesh in batches:
        for slot in mesh.static_materials:
            child=slot.get_editor_property("material_interface")
            if isinstance(child,u.MaterialInstanceConstant) and not child.get_editor_property("parent").get_path_name().startswith(FOLDER+"/Road_"):
                raise RuntimeError("Non-instanced garage parent "+child.get_name())
    mats={key:L.load_asset(FOLDER+"/M_Park"+key) for key in layers}
    for key,mat in mats.items():
        pins=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if key!="Deck":pins.append(P.MP_EMISSIVE_COLOR)
        if not mat or not all(E.get_material_property_input_node(mat,pin) for pin in pins):
            raise RuntimeError("Missing parking material channel "+key)
    for key in ("Housing","Tube","Enamel","Steel","Mark"):
        mats[key]=L.load_asset(FOLDER+("/M_Gantry" if key in ("Steel","Mark") else "/M_Exchange")+key)
    if not levels.load_level("/Game/Generated/L035"):raise RuntimeError("Cannot load parking")
    if repair:
        for actor in actors.get_all_level_actors():
            if actor.actor_has_tag(DETAIL):actors.destroy_actor(actor)
        install(actors,meshes,mats)
    inspect(actors,meshes,mats,repair)
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save parking")
