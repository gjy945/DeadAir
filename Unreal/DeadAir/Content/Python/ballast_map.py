"""L054. Dress the stair shaft, replace the tyre control and suspend the shoal."""
from collections import Counter
import hashlib
import json
import unreal as u
from surfaces import E,L,FOLDER,P
from crossing_finish import import_scans
from exchange_map import pose
from furrow_map import load_mesh
import ballast_finish

LOT="BallastDressing"
GROUP="/Game/Imported/Ballast/Salmon"
DIMS=(.76,.61,.53)


def fish_model(project,repair):
    root=project/"Scans/Shoal"
    src=root/"Salmon.glb"
    details=json.loads((root/"sources.json").read_text())["Salmon.glb"]
    if hashlib.sha256(src.read_bytes()).hexdigest()!=details["sha256"]:
        raise RuntimeError("Wrong Atlantic salmon source")
    path=GROUP+"/Salmon/StaticMeshes/Salmon"
    if repair and not L.does_asset_exist(path):
        task=u.AssetImportTask()
        for arg,value in (("filename",str(src)),("destination_path",GROUP),
                          ("replace_existing",True),("automated",True),("save",True)):
            task.set_editor_property(arg,value)
        u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    mesh=L.load_asset(path)
    if not mesh:raise RuntimeError("Missing Atlantic salmon")
    # Interchange's default coarse fallback spoils the fins at arm's length.
    # All three share the same 19k source mesh and bend with WPO.
    tool=u.get_editor_subsystem(u.StaticMeshEditorSubsystem)
    ns=tool.get_nanite_settings(mesh)
    if repair and (ns.enabled or mesh.get_num_triangles(0)!=details["triangles"]):
        ns.set_editor_property("enabled",False)
        ns.set_editor_property("fallback_target",u.NaniteFallbackTarget.PERCENT_TRIANGLES)
        ns.set_editor_property("fallback_percent_triangles",1.)
        ns.set_editor_property("fallback_relative_error",0.)
        tool.set_nanite_settings(mesh,ns,True)
        L.save_loaded_asset(mesh,False)
    if tool.get_nanite_settings(mesh).enabled or mesh.get_num_triangles(0)!=18994:
        raise RuntimeError("Unexpected salmon fallback")
    for name in ("diffuse","normal","orm"):
        tex=L.load_asset(GROUP+"/Salmon/Textures/"+name)
        if not tex or tex.get_editor_property("srgb")!=(name=="diffuse"):
            raise RuntimeError("Salmon texture "+name)
    return mesh


def dress(actors,repair,fish):
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(LOT):actors.destroy_actor(a)
    cached={str(a.tags[0]):a for a in actors.get_all_level_actors() if a.actor_has_tag(LOT)}
    for i,scale in enumerate(DIMS):
        label="TideSalmon"+str(i)
        start=pose(418.,801.,-648.-27.*i,(scale,)*3,0)
        if repair:
            a=actors.spawn_actor_from_object(fish,start.translation)
            a.tags=[u.Name(label),u.Name(LOT)]
            a.set_actor_label(label)
            c=a.static_mesh_component
            c.set_mobility(u.ComponentMobility.MOVABLE)
            a.set_actor_transform(start,False,True)
            c.set_collision_profile_name("NoCollision")
            a.set_actor_enable_collision(False)
            c.set_editor_property("bounds_scale",1.19)
        else:a=cached[label]
        if (a.static_mesh_component.static_mesh!=fish or a.get_actor_enable_collision() or
                a.static_mesh_component.mobility!=u.ComponentMobility.MOVABLE or
                abs(a.get_actor_scale3d().x-scale)>.001):
            raise RuntimeError("Drifting fish "+label)
    rope=L.load_asset(FOLDER+"/M_BallastRope")
    section=L.load_asset("/Engine/BasicShapes/Cylinder")
    for i in range(9):
        label="TideLead"+str(i)
        if repair:
            a=actors.spawn_actor_from_object(section,u.Vector(-355.,-82.,-954.))
            a.tags=[u.Name(label),u.Name(LOT)]
            a.set_actor_label(label)
            c=a.static_mesh_component
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_collision_profile_name("NoCollision")
            a.set_actor_enable_collision(False)
            a.set_actor_scale3d(u.Vector(.029,.029,.31))
            c.set_material(0,rope)
        else:a=cached[label]
        if a.get_actor_enable_collision() or a.static_mesh_component.get_material(0)!=rope:
            raise RuntimeError("Mooring lead "+label)
    lamps=(("TideWash",-344,-98,-846,15.,293.,(.28,.63,.93)),
           ("BallastSurface",568,652,-413,116.,618.,(.55,.76,.91)),
           ("BallastRise",706,118,-43,89.,639.,(.63,.77,.87)),
           ("BallastLatch",1554,1119,-276,127.,516.,(.68,.75,.82)),
           ("BallastBridge",199,1043,-497,182.,534.,(.59,.72,.83)),
           ("BallastFloor",863,93,-1023,191.,539.,(.52,.69,.85)),
           ("BallastPump",1624,1243,-1239,157.,576.,(.74,.68,.51)),
           ("BallastWard",-699,31,-1613,211.,661.,(.67,.78,.81)))
    for label,x,y,z,flux,reach,color in lamps:
        if repair:
            a=actors.spawn_actor_from_class(u.PointLight,u.Vector(x,y,z))
            a.tags=[u.Name(label),u.Name(LOT)]
            a.set_actor_label(label)
            c=a.get_component_by_class(u.PointLightComponent)
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_intensity(flux)
            c.set_cast_shadows(False)
            c.set_light_color(u.LinearColor(*color,1.))
            cue=label in ("TideWash","BallastSurface")
            for k,v in (("source_radius",49. if cue else 71.),("soft_source_radius",74.),
                        ("specular_scale",.61 if cue else 0.),("attenuation_radius",reach),
                        ("volumetric_scattering_intensity",.23 if cue else .1)):
                c.set_editor_property(k,v)
        else:a=cached[label]
        c=a.get_component_by_class(u.PointLightComponent)
        if (not c or abs(c.intensity-flux)>.1 or abs(c.get_editor_property("attenuation_radius")-reach)>.1 or
                (a.get_actor_location()-u.Vector(x,y,z)).length()>.1):
            raise RuntimeError("Well light "+label)
    if not repair and len(cached)!=len(DIMS)+9+len(lamps):raise RuntimeError("Stale ballast dressing")
    u.log(f"Ballast shoal PASS fish={len(DIMS)} triangles={fish.get_num_triangles(0)} lights={len(lamps)} lead=9")


def fit_valve(a,c,repair):
    mesh=load_mesh("Power","Bleed")
    if repair:
        a.modify();c.modify()
        c.set_static_mesh(mesh)
        a.set_actor_transform(pose(1280,-587,-1065,(2.22,)*3,90),False,True)
    if (c.static_mesh!=mesh or not a.get_actor_enable_collision() or
            c.mobility!=u.ComponentMobility.MOVABLE or abs(a.get_actor_rotation().yaw-90)>.02):
        raise RuntimeError("Bypass not live")


def shell(a,name):
    if name.startswith("M_Ballast"):return name[len("M_Ballast"):]
    if name=="M_Ceiling":return "Lath"
    if name in ("M_TidalWindow","M_TideBeacon","M_FilterTank","M_Fluorescent"):return None
    if name.startswith("MI_Tile"):return "Floor" if a.get_actor_bounds(False)[1].z<29 else "Glaze"
    return {"Flake":"Flake","Rail":"Rail","Brine":"Wall","Tread":"Landing",
            "StageOak":"Rafter","BayFloor":"Silt","Shutter":"Sheet"}[name.split("_")[1]]


def apply(project,repair,layers,keys):
    fish=fish_model(project,repair)
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"Ballast")
    for channel in ("Color","NormalDX","Masks"):
        for group,key in (("Shore","Weathering"),("Mill","Grip")):
            scans[key+channel]=L.load_asset(FOLDER+"/"+group+"/"+key+channel)
    if repair:ballast_finish.build(scans)
    mats={key:L.load_asset(FOLDER+"/M_Ballast"+key) for key in layers}
    for key,mat in mats.items():
        ports=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if key=="Salmon":ports.append(P.MP_WORLD_POSITION_OFFSET)
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in ports):
            raise RuntimeError("Missing well material "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L054"):raise RuntimeError("Missing salt stair")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    dress(actors,repair,fish)
    models={v[1]:name for name,v in ballast_finish.MODELS.items() if name!="Bypass"}
    models["Salmon"]="Salmon"
    counts=Counter()
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        name=c.static_mesh.get_name()
        if a.actor_has_tag("TideBypass"):
            fit_valve(a,c,repair)
            key="Bypass"
        elif name=="Cube":
            prev=c.get_material(0).get_name()
            if prev=="M_DrainSpill":
                if not repair or a.get_actor_enable_collision():raise RuntimeError("Unexpected well spill")
                actors.destroy_actor(a)
                continue
            key=shell(a,prev)
        else:key=models.get(name)
        if not key:continue
        if repair:
            a.modify();c.modify();c.set_material(0,mats[key])
        if c.get_material(0)!=mats[key]:raise RuntimeError("Well slot "+name)
        counts[key]+=1
    expected={"Flake":299,"Wall":59,"Rail":125,"Landing":14,"Rafter":5,"Silt":1,"Sheet":3,"Lath":1,
              "Floor":1,"Glaze":5,"Flight":7,"Pier":5,"Railings":2,"Bench":4,"Sash":2,"Rope":5,
              "Anchor":1,"Valve":3,"Bypass":1,"Vessel":3,"Header":5,"Gurney":2,"Chair":2,"Salmon":3}
    if counts!=expected or set(counts)!=set(layers):
        raise RuntimeError("Well material coverage "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L054")
    u.log("Ballast finishes PASS "+str(counts))
