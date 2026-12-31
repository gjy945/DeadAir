"""Level 3 equipment and architecture. Used for both cached and fresh levels."""
from collections import Counter
from math import dist
import unreal as u
from exchange_map import pose,box
from surfaces import E,FOLDER,L,P
from hashlib import sha256
import json
import switch_source

V=u.Vector
HISM=u.HierarchicalInstancedStaticMeshComponent
DETAIL="SwitchroomDetail"
REUSE={"Grille":("Plenum",1),"BusCover":("BusCabinet",0),"Elbow":("Flange",0)}
SOLID={"Disconnector","BusCabinet","FuelTin"}


def maps_for_part(staging,stem,images,repair):
    # Import these independently of the glTF pipeline. When Interchange
    # replaces a mesh it may also invalidate every texture it owned.
    group=FOLDER+"/SwitchMaps"
    maps={}
    for param,suffix,kind in (("Paint","diff",u.TextureCompressionSettings.TC_DEFAULT),
                              ("Detail","nor_gl",u.TextureCompressionSettings.TC_NORMALMAP),
                              ("Finish","arm",u.TextureCompressionSettings.TC_MASKS)):
        key=stem+"_"+suffix+"_2k"
        path=group+"/"+key
        tex=L.load_asset(path) if L.does_asset_exist(path) else None
        channel=images[key]
        digest=sha256(channel).hexdigest()
        def current():
            return (tex and L.get_metadata_tag(tex,"SwitchJPEG")==digest
                    and tex.get_editor_property("srgb")==(suffix=="diff")
                    and tex.get_editor_property("flip_green_channel")==(suffix=="nor_gl")
                    and tex.get_editor_property("compression_settings")==kind)
        if repair and not current():
            src=staging/(key+".jpg")
            src.write_bytes(channel)
            task=u.AssetImportTask()
            for k,v in dict(filename=str(src),destination_path=group,
                            replace_existing=True,automated=True,save=True).items():
                task.set_editor_property(k,v)
            u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
            tex=L.load_asset(path)
            if not tex:raise RuntimeError("Missing industrial scan "+key)
            tex.set_editor_property("compression_settings",kind)
            tex.set_editor_property("srgb",suffix=="diff")
            tex.set_editor_property("flip_green_channel",suffix=="nor_gl")
            L.set_metadata_tag(tex,"SwitchJPEG",digest)
            L.save_loaded_asset(tex,False)
        if not current():raise RuntimeError("Invalid industrial scan "+key)
        maps[param]=tex
    return maps


def equipment(project,repair,models):
    parts={}; bindings={}
    folder=project/"Scans/Switchroom"
    staging=project/"Saved/Transfer/Switchroom"
    if repair:staging.mkdir(parents=True,exist_ok=True)
    book=json.loads((folder/"sources.json").read_text(encoding="utf8"))
    sm=u.get_editor_subsystem(u.StaticMeshEditorSubsystem)
    for name,stems in models.items():
        path=f"/Game/Imported/Switchroom/{name}/StaticMeshes/{name}"
        cached=L.load_asset(path) if L.does_asset_exist(path) else None
        data=(folder/(name+".glb")).read_bytes()
        if sha256(data).hexdigest()!=book[name+".glb"]["sha256"]:
            raise RuntimeError("Unverified industrial kit "+name)
        mesh_data,images=switch_source.split(data,stems)
        digest=sha256(mesh_data).hexdigest()
        if repair and (not cached or L.get_metadata_tag(cached,"SwitchSource")!=digest):
            src=staging/(name+".glb")
            src.write_bytes(mesh_data)
            job=u.AssetImportTask()
            for key,value in dict(filename=str(src),destination_path="/Game/Imported/Switchroom",
                                  replace_existing=True,automated=True,save=True).items():
                job.set_editor_property(key,value)
            u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([job])
            result=[o for o in job.get_objects() if isinstance(o,u.StaticMesh)]
            if len(result)!=1 or result[0].get_name()!=name:raise RuntimeError("Import failed "+name)
        for stem in stems:bindings[stem]=maps_for_part(staging,stem,images,repair)
        mesh=L.load_asset(f"/Game/Imported/Switchroom/{name}/StaticMeshes/{name}")
        if not mesh or len(mesh.static_materials)!=max(len(stems),1):raise RuntimeError("Bad switchroom mesh "+name)
        if name in SOLID:
            if repair and not sm.get_simple_collision_count(mesh):
                sm.add_simple_collisions(mesh,u.ScriptingCollisionShapeType.BOX)
                L.save_loaded_asset(mesh)
            if not sm.get_simple_collision_count(mesh):raise RuntimeError("No collision on "+name)
        if repair:
            L.set_metadata_tag(mesh,"SwitchSource",digest)
            L.save_loaded_asset(mesh,False)
        if L.get_metadata_tag(mesh,"SwitchSource")!=digest:raise RuntimeError("Stale mesh "+name)
        parts[name]=mesh
    import switch_finish
    parent=None
    for name,stems in models.items():
        for index,stem in enumerate(stems):
            maps=bindings[stem]
            if not parent:
                if repair:switch_finish.iron(maps)
                parent=L.load_asset(FOLDER+"/M_SwitchIron")
                if not parent:raise RuntimeError("Missing electrical fittings shader")
            label="MI_Mill_"+stem
            path=FOLDER+"/"+label
            child=L.load_asset(path) if L.does_asset_exist(path) else None
            if repair:
                if not child:
                    child=u.AssetToolsHelpers.get_asset_tools().create_asset(
                        label,FOLDER,u.MaterialInstanceConstant,u.MaterialInstanceConstantFactoryNew())
                child.modify()
                E.set_material_instance_parent(child,parent)
                for k,v in maps.items():E.set_material_instance_texture_parameter_value(child,k,v)
                E.update_material_instance(child)
                L.save_loaded_asset(child,False)
                parts[name].set_material(index,child)
                L.save_loaded_asset(parts[name],False)
            if not child or child.get_editor_property("parent")!=parent or parts[name].get_material(index)!=child:
                raise RuntimeError("Failed fitting parent "+name)
            for param,tex in maps.items():
                if E.get_material_instance_texture_parameter_value(child,param)!=tex:
                    raise RuntimeError("Lost industrial scan "+name+" "+param)
    for name,(source,index) in REUSE.items():
        mat=parts[source].get_material(index)
        if repair:
            parts[name].set_material(0,mat)
            L.save_loaded_asset(parts[name],False)
        if parts[name].get_material(0)!=mat:raise RuntimeError("Missing shared maps on "+name)
    return parts


def batches():
    # The crane never crosses the bridge lamps, the suspended cable trays
    # or the transformer bushings. The nearest end stops are 3.6 m inboard.
    rail=[]; paint=[]; pins=[]
    for y in (812,1448):
        rail.extend((box(2990,y,673,3630,21,5),box(2990,y,657,3630,6,28),
                     box(2990,y,642,3630,22,4)))
        for x in (1254,2310,3961,4830):
            rail.extend((box(x,y,721,16,14,92),box(x,y,680,55,48,8),
                         box(x,y,759,48,38,10)))
            for dx in (-17,17):pins.append(pose(x+dx,y,679,(.041,.041,.23)))
        for x in (1286,4734):
            paint.extend((box(x,y,695,31,25,34),box(x,y,718,23,16,11)))
    # Keep clearance over the instrument panel and both maintenance lanes.
    yield "Runners","Cube","Steel",rail
    yield "EndStops","Cube","Mark",paint
    yield "RunnerBolts","Cylinder","Steel",pins
    plenum=[]; covers=[]; brackets=[]
    # On the mid-wall keep the duct below the deck (soffit 288 cm).
    # Above it, the full width between the two rails is walkable.
    for x,y,z,n in ((1079,12,565,11),(4908,11,521,11),(2822,557,216,6)):
        for j in range(n):
            plenum.append(pose(x,y+270*j,z,(1.54,1.5,1.45)))
            brackets.extend([box(x,y+270*j+103,z-42,123,7,8),
                             box(x+(-52 if x<3000 else 52),y+270*j+103,z+8,6,7,108)])
            if x!=2822:
                brackets.append(box(x+(-65 if x<2000 else 71),y+270*j+103,z-41,
                                    39 if x<2000 else 54,12,10))
        covers.append(pose(x,y+n*270-1,z,(1.57,1.52,1.47)))
    for x in (1265,1553,1841,2129,2417,3002,3290,3578,3866,4154,4442,4730):
        plenum.append(pose(x-144,72,389,(1.4,1.6,1.44),-90))
        brackets.append(box(x,54,347,12,117,10))
    for x,z in ((1860,427),(3464,433),(4348,430)):
        plenum.append(pose(x,3566,z,(1.63,1.32,1.38),180))
        covers.append(pose(x,3331,z,(1.7,1.6,1.45),180))
    yield "AirRuns","Plenum",None,plenum
    yield "EndGrilles","Grille",None,covers
    yield "AirCleats","Cube","Steel",brackets
    # Bolted feed and return headers, with matching diameters at valves.
    # The handwheels remain on the accessible side of the pipe.
    lengths=[]; valves=[]; saddles=[]; bends=[]
    for x,y,yaw in ((1047,135,0),(4859,135,0),(1374,3552,180),(2002,3552,180),
                    (2257,3552,180),(4243,3552,180),(4858,3545,180)):
        for dx,k in ((0,1.),(52,.76)):
            xx=x+dx
            for z in (98,331.5,527.):
                lengths.append(pose(xx,y,z,(k,k,1),yaw))
            valves.append(pose(xx,y,214.7,(k,k,1),yaw))
            for z in (70,337,561):
                saddles.append(box(xx,y+(22 if yaw else -22),z,26*k,46,8))
    for z in (302,362):
        for x0,n in ((1110,8),(2890,10)):
            for j in range(n):
                lengths.append(pose(x0+98+195.25*j,3553,z,(1.,1.,1.),0,-90))
                if j%2==0:saddles.append(box(x0+117+j*195.25,3578,z-15,6,62,6))
    for x,z in ((2667,315),(2576,366),(4734,306)):
        bends.append(pose(x,3556,z,(1.,1.,1.),0,-90))
    for z in (206,251):
        for j in range(8):
            lengths.append(pose(2661,98+195.25*j,z,(.87,.87,1.),90,-90))
            saddles.append(box(2684,98+195.25*j,z-12,59,7,6))
    for x,y,rot in ((1052,3268,-90),(1052,3333,-90),(4956,762,90),(4956,822,90)):
        for j in range(4):lengths.append(pose(x,y,97.7+j*195.3,(1.,1.,1.),rot))
    for x in (2986,3377,3768,4158,4549):
        saddles.extend([box(x,3524,582,9,161,9),box(x,3585,611,10,30,62)])
    for y in (3462,3504):
        for j in range(10):lengths.append(pose(2986+195.35*j,y,595,(.79,.79,1.),0,-90))
    yield "Risers","Flange",None,lengths
    yield "ValveBodies","Bypass",None,valves
    yield "Returns","Elbow",None,bends
    yield "PipeClips","Cube","Steel",saddles
    # Three pairs of cables. The number of porcelain collars matches the
    # corresponding dropper on the other side of the transformer bay.
    collars=[]; jackets=[]; gear=[]; wiring=[]; heads=[]; points=[]
    gear.extend((box(1008,1100,139,15,360,196),box(1022,1100,139,13,347,177)))
    for i in range(3):
        y=976+124*i
        dy=2886+194*i
        for x,at,z,scale in ((1044,y,183,1.),(2667,dy,338,1.29)):
            jackets.append(pose(x,at,z+18,(.125*scale,.125*scale,.72)))
            for j in range(i+1):
                collars.append(pose(x,at,z+13.5*j,(.26*scale,.26*scale,.069*scale)))
            heads.append(box(x,at,z-22,26,29,10))
            heads.append(box(x,at,z+55,27,25,9))
        for j in range(4):wiring.append(pose(1002,y,231+j*60,(1.85,1.75,1.01)))
        wiring.extend([pose(2707,dy,396,(1.85,1.75,.89),180),pose(1022,y,3,(1.29,1.2,1.32))])
        gear.extend((box(1029,y,129,9,68,139),box(1012,y,29,16,18,58),
                     box(1022,y,472,35,46,28),box(2692,dy,352,31,36,96)))
        for off in (-27,27):
            for z in (73,155):points.append(pose(1035,y+off,z,(.04,.04,.038),0,-90))
    for y in (795,1430,2370,3334):
        for i in range(4):wiring.append(pose(4999,y,7+i*60,(2.1,1.4,1.),180))
    for x,y,rot in ((1021,2336,0),(4977,2782,180)):
        gear.append(box(x,y,132,35,66,101))
        for j in range(4):wiring.append(pose(x,y,184+j*60,(1.8,1.9,1.),rot))
    yield "Fuses","Cylinder","Porcelain",collars
    yield "Insulated","Cylinder","Jacket",jackets
    yield "CableRuns","CablePair",None,wiring
    yield "BoxBacks","Cube","Steel",gear
    yield "CableHeads","Cube","Steel",heads
    yield "ScrewHeads","Cylinder","Porcelain",points
    # A real inspection lamp over each switch bank and a maintenance prop
    # group next to the generator. No gear is placed in a traversal lane.
    yield "StarterFuel","FuelTin",None,[pose(516,1466,.5,(1.1,)*3,16),pose(488,1444,.5,(1.,)*3,106),
                                         pose(758,1430,.5,(1.18,)*3,-25),pose(4570,3537,.5,(1.,)*3,155)]
    yield "BenchSpanner","Stillson",None,[pose(631,2103,98.7,(1.,1.,1.),-13,-90),
                                           pose(3411,3352,2.3,(1.26,)*3,-64,-90)]
    yield "ServiceExtinguisher","FireBottle",None,[pose(1045,1323,1.,(1.24,)*3,-60),
                                                     pose(4945,2628,1.,(1.18,)*3,101)]
    # Face the pressure dial down the approach from the duct. Use solid
    # graduations so the safe sector is readable even with colour desaturation.
    rims=[]; ticks=[]; bezel=[]
    for x,z in ((3076,495),(3124,495)):
        rims.append(pose(x,384,z,(.236,.236,.214),90,-90))
        bezel.append(pose(x,394,z,(.182,.182,.054),90,-90))
    yield "Lampshelf","Cube","Steel",[box(3100,369,494,113,22,36),box(3100,370,517,121,51,5)]
    yield "SyncCans","Cylinder","Steel",rims
    yield "SyncRings","Cylinder","Porcelain",bezel
    # Dial is in the YZ plane, normal toward the service walkway (-X).
    from math import cos,sin,radians
    for a in range(12):
        theta=233.-26.*a
        h=1 if a%2 else 1.75
        ticks.append(pose(3417.6,3299-17*cos(radians(theta)),186+17*sin(radians(theta)),
                          (.031*h,.016,.019*h),-90,theta))
    yield "GaugeBody","Cylinder","Steel",[pose(3433,3299,186,(.532,.532,.267),0,90),
                                           pose(3457,3299,186,(.21,.21,.39),0,90)]
    yield "GaugeGlass","Cylinder","Porcelain",[pose(3419,3299,186,(.447,.447,.02),0,90)]
    yield "Graduations","Cube","Jacket",ticks
    yield "GaugeCap","Cylinder","Steel",[pose(3414,3299,186,(.056,.056,.051),0,90)]
    yield "GaugeBacking","Cube","Steel",[box(3445,3299,145,11,11,46)]


def handles():
    # A centred pivot on each blade, a true edge pivot on the box cover.
    # Neither the swinging door nor the needle may steal a second use trace.
    yield "CraneSpan","BridgeCrab",None,pose(1570,1130,701,(.52,.52,.47),90)
    yield "BusHinge","BusCover",None,pose(3057.4,395.2,420,(2.6,)*3)
    yield "PressureArm","Cube","Mark",pose(3415,3299,186,(.185,.02,.03),-90,-53)
    for i in range(3):
        y=976+124*i
        yield ("BranchOne","BranchTwo","BranchThree")[i],"Disconnector",None,pose(1034,y,119,(2.46,)*3,-90)
        yield f"OpenBlade{i}","Cube","Mark",pose(1048,y,114,(.21,.076,.048),0,42)
        yield f"LiveBranch{i}","Cylinder","Pilot",pose(1039,y+23,136,(.103,.103,.074),0,-90)
        yield f"Boot{i}","Cylinder","Pilot",pose(2661,2886+194*i,312,(.18,.18,.097),0,90)
    for i,x in enumerate((3076,3124)):
        yield f"SyncLens{i}","Cylinder","Pilot",pose(x,398.2,495,(.153,.153,.065),90,-90)
    yield "CraneWest","Disconnector",None,pose(1039,2336,133,(2.12,)*3,-90)
    yield "CraneEast","Disconnector",None,pose(4959,2782,133,(2.12,)*3,90)


def lights():
    for i in range(3):
        yield f"ArcLamp{i}",(2617,2886+194*i,307),(0.30,.62,1.),147.,327.
    for i,(point,colour,lm,radius) in enumerate((
            ((1208,1094,248),(.91,.755,.535),453.,504.),
            ((1182,2412,242),(.72,.85,1.),227.,389.),
            ((4752,2712,261),(.72,.85,1.),267.,457.),
            ((1805,882,565),(.72,.86,1.),385.,620.),
            ((3844,1121,558),(.86,.88,1.),382.,615.),
            ((2100,3425,259),(1.,.64,.32),247.,542.),
            ((4520,3410,279),(.67,.82,1.),263.,573.),
            ((3124,589,513),(.89,.88,.84),132.,365.))):
        yield f"PanelWash{i}",point,colour,lm,radius


def install(actors,meshes,mats):
    for actor in actors.get_all_level_actors():
        if actor.actor_has_tag(DETAIL):actors.destroy_actor(actor)
    world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
    known={a.get_path_name() for a in actors.get_all_level_actors()}

    def mark(a,tag):
        a.set_actor_label("Switchroom_"+tag)
        a.set_editor_property("tags",[u.Name(DETAIL),u.Name(tag)])

    for tag,key,finish,items in batches():
        mesh=meshes[key]
        count=u.DAMapAuthor.plant(world,mesh,mats.get(finish),items,key=="FuelTin")
        more=[a for a in actors.get_all_level_actors() if a.get_path_name() not in known]
        if len(more)!=1 or count!=len(items):raise RuntimeError("Incomplete batch "+tag)
        mark(more[0],tag)
        known.add(more[0].get_path_name())
    for tag,key,finish,tr in handles():
        a=actors.spawn_actor_from_object(meshes[key],tr.translation)
        mark(a,tag)
        c=a.static_mesh_component
        if key=="Disconnector":c.set_collision_profile_name("BlockAll")
        else:
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_collision_profile_name("NoCollision")
            a.set_actor_enable_collision(False)
        if finish:c.set_material(0,mats[finish])
        a.set_actor_transform(tr,False,True)
    for tag,at,rgb,lm,radius in lights():
        a=actors.spawn_actor_from_class(u.PointLight,V(*at))
        mark(a,tag)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_editor_property("intensity_units",u.LightUnits.LUMENS)
        c.set_attenuation_radius(radius)
        c.set_light_color(u.LinearColor(*rgb,1))
        c.set_intensity(lm)
        c.set_editor_property("source_radius",9.)
        c.set_editor_property("cast_shadows",tag.startswith("ArcLamp"))


def inspect(actors,meshes,mats,repair):
    from power import ramp_centre
    want={k:(key,mat,ts)for k,key,mat,ts in batches()}
    singles={k:(key,mat,t)for k,key,mat,t in handles()}
    bulbs={tag:at for tag,at,*_ in lights()}
    found=Counter()
    glaze=Counter()
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if a.actor_has_tag(DETAIL):
            role=str(a.tags[1])
            if role in bulbs:
                lamp=a.get_component_by_class(u.PointLightComponent)
                if not lamp or dist(a.get_actor_location().to_tuple(),bulbs[role])>.05:
                    raise RuntimeError("Missing switch light "+role)
                found[role]+=1
                continue
            if role in want:
                key,coat,items=want[role]
                if not isinstance(c,HISM) or c.get_instance_count()!=len(items):raise RuntimeError("Missing pipe group "+role)
                if role in ("AirRuns","AirCleats","Risers","PipeClips","EndGrilles"):
                    for index in range(c.get_instance_count()):
                        tr=c.get_instance_transform(index,world_space=True)
                        x,y,z=tr.translation.to_tuple()
                        # These runs cross the deck at right angles. Test
                        # their actual exported transforms as well as collision.
                        if 2550<x<2950 and 345<y<851 and 278<z<540:
                            raise RuntimeError("Pipework cuts the bridge: "+role)
            elif role in singles:
                key,coat,tr=singles[role]
                if dist(a.get_actor_location().to_tuple(),tr.translation.to_tuple())>.05:raise RuntimeError("Moved switch "+role)
                if key!="Disconnector" and c.mobility!=u.ComponentMobility.MOVABLE:raise RuntimeError("Locked "+role)
            else:raise RuntimeError("Unexpected switch fitting "+role)
            if c.static_mesh!=meshes[key] or (coat and c.get_material(0)!=mats[coat]):raise RuntimeError("Switch material "+role)
            if (c.get_collision_enabled()!=u.CollisionEnabled.NO_COLLISION)!=(key in ("FuelTin","Disconnector")):
                raise RuntimeError("Unexpected switch collision "+role)
            found[role]+=1
            continue
        if a.actor_has_tag("PulseLeft") or a.actor_has_tag("PulseRight"):
            if repair:
                c=a.get_component_by_class(u.PointLightComponent)
                a.modify();c.modify()
                a.set_actor_location(V(3076 if a.actor_has_tag("PulseLeft") else 3124,415,495),False,True)
                c.set_intensity(43.)
                c.set_attenuation_radius(92.)
            glaze["Pulse"]+=1
            continue
        if not c or not c.static_mesh:continue
        if a.actor_has_tag("PhaseDial"):
            if repair:
                a.modify();c.modify()
                c.set_static_mesh(meshes["BusCabinet"])
                c.set_material(0,meshes["BusCabinet"].get_material(0))
                c.set_collision_profile_name("BlockAll")
                a.set_actor_transform(pose(3100,384,420,(2.6,)*3),False,True)
            if c.static_mesh!=meshes["BusCabinet"] or c.get_collision_enabled()==u.CollisionEnabled.NO_COLLISION:
                raise RuntimeError("Lost bridge switch")
            glaze["Box"]+=1
            continue
        mat=c.get_material(0)
        if not mat:continue
        name=mat.get_name()
        if name=="M_Fluorescent" or a.actor_has_tag("MillStrip"):
            if repair:
                a.modify();c.modify()
                at=a.get_actor_location()
                tr=pose(at.x,at.y,at.z,(1.17,.86,1.08),a.get_actor_rotation().yaw)
                a.set_editor_property("tags",[u.Name("MillStrip")]+([u.Name("BridgeTube")] if a.actor_has_tag("BridgeTube") else []))
                c.set_static_mesh(meshes["Strip"])
                c.set_material(0,mats["Housing"])
                c.set_material(1,mats["Tube"])
                c.set_collision_enabled(u.CollisionEnabled.NO_COLLISION)
                a.set_actor_transform(tr,False,True)
            if c.static_mesh!=meshes["Strip"] or c.get_material(0)!=mats["Housing"] or c.get_material(1)!=mats["Tube"]:
                raise RuntimeError("Tube fixture")
            glaze["Strip"]+=1
            if a.actor_has_tag("BridgeTube"):glaze["Bridge"]+=1
            continue
        if c.static_mesh.get_name()!="Cube":continue
        role=next((key for prefix,key in (("MI_Masonry_","Brick"),("MI_Poured_","Concrete"),
                    ("MI_BayFloor_","Floor"),("MI_Rail_1650_378","Catwalk"),("MI_Rail_1047_378","Catwalk"),
                    ("MI_Rail_952_378","Catwalk"),("MI_Rail_348_114","Catwalk"),("MI_Rail_","Steel"))
                    if name.startswith(prefix) or mat==mats[key]),None)
        if role:
            if role=="Catwalk":
                x=a.get_actor_location().x
                if x<2300 or x>3940:
                    pos=ramp_centre(2290,1000) if x<2300 else ramp_centre(3940,-900)
                    if repair:
                        a.modify();c.modify()
                        a.set_actor_location(V(*pos),False,True)
                    if dist(a.get_actor_location().to_tuple(),pos)>.025:raise RuntimeError("Ramp seam")
                    glaze["Ramp"]+=1
                elif abs(x-3115)<1:
                    # Extend the top plate a centimetre past each edge. This
                    # also covers floating-point roundoff on the two joins.
                    if repair:
                        a.modify();c.modify()
                        a.set_actor_scale3d(V(16.52,3.78,.22))
                    if abs(a.get_actor_scale3d().x-16.52)>.001:raise RuntimeError("Landing seam")
                    glaze["Landing"]+=1
            if repair:c.modify();c.set_material(0,mats[role])
            if c.get_material(0)!=mats[role]:raise RuntimeError("Original surface still present "+role)
            glaze[role]+=c.get_instance_count()if isinstance(c,u.InstancedStaticMeshComponent)else 1
    if found!=Counter([*want,*singles,*bulbs]):raise RuntimeError("Duplicate or missing switch fittings "+str(found))
    u.log("Switchroom surfaces "+str(glaze))
    for k,v in dict(Pulse=2,Box=1,Strip=18,Bridge=6,Floor=2,Catwalk=4,Ramp=2,Landing=1).items():
        if glaze[k]!=v:raise RuntimeError("Missing surface "+k)
    if min(glaze["Steel"],glaze["Concrete"],glaze["Brick"])<8:raise RuntimeError("Incomplete mill walls")
    u.log("Switchroom PASS batches=%d instances=%d devices=%d lamps=%d"%(len(want),sum(len(q[2])for q in want.values()),len(singles),len(bulbs)))


def apply(project,repair,models,layers,texture_names):
    from crossing_finish import import_scans
    import switch_finish
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    meshes=equipment(project,repair,models)
    scans=import_scans(project,texture_names,repair,lambda key:L.load_asset("/Game/"+key),"Mill")
    if repair:switch_finish.build(scans)
    for key in ("Cube","Cylinder"):meshes[key]=L.load_asset("/Engine/BasicShapes/"+key)
    meshes["Strip"]=L.load_asset("/Game/Imported/Exchange/Lamp/ExchangeLamp/StaticMeshes/ExchangeLamp")
    meshes["FireBottle"]=L.load_asset("/Game/Imported/CallPoint/FireBottle/StaticMeshes/FireBottle")
    mats={key:L.load_asset(FOLDER+"/M_Switch"+key) for key in layers}
    for key,mat in mats.items():
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in
                              (P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION)):
            raise RuntimeError("Incomplete switchroom finish "+key)
    for name,variant in (("Housing","Exchange"),("Tube","Exchange"),("Pilot","Park"),
                         ("Steel","Gantry"),("Mark","Gantry")):
        mats[name]=L.load_asset(FOLDER+"/M_"+variant+name)
    if not all(meshes.values()) or not all(mats.values()):raise RuntimeError("Switchroom fittings missing")
    if not levels.load_level("/Game/Generated/L003"):raise RuntimeError("No electrical station")
    if repair:install(actors,meshes,mats)
    inspect(actors,meshes,mats,repair)
    if repair and not levels.save_current_level():raise RuntimeError("Could not save Level 3")
