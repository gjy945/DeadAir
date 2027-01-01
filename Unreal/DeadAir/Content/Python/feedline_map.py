"""L002. One gallery circuit, with a treadle and two visible consumers."""
from collections import Counter
from hashlib import sha256
import json
import unreal as u
from surfaces import L,E,P,FOLDER
from crossing_finish import import_scans
import feedline_finish as finish

MARK="FeedlineRetrofit"
PARTS={item[1]:key for key,item in finish.KITS.items()}
# The lower and upper walks see different sides of the same worn installation.
# Keep the gantry supports, both office windows and door cuts clear.
LIGHTS=(
    ("Wheel",712,-67,482,136.,474.,(.58,.71,.85)),
    ("Tread",2061,-197,363,143.,464.,(.79,.68,.56)),
    ("Return",3462,93,364,182.,598.,(.61,.71,.85)),
    ("Window",5453,-356,571,263.,625.,(.65,.74,.86)),
    ("Well",6926,111,167,191.,525.,(.83,.62,.43)),
    ("Sump",7636,-21,-224,96.,562.,(.46,.66,.69)),
    ("Relay",8950,1884,175,91.,374.,(.52,.69,.79)),
    ("Boot",9739,2044,122,27.,252.,(.82,.68,.52)),
    ("Drain",11208,2082,151,119.,437.,(.46,.63,.74)),
    ("Paper",11955,1551,216,128.,411.,(.63,.74,.87)),
    ("Clerk",13404,2354,213,117.,392.,(.67,.77,.85)),
    ("UtilPlateLight",9697,2191,104,43.,301.,(1.,.52,.18)),
    ("UtilTestLight",14420,2153,206,836.,827.,(.98,.58,.27)),
)
RIG=(
    # The steel switch rests a few cm above a continuous, walkable floor.
    ("UtilTread","Switchroom/Grille/StaticMeshes/Grille",(9756,2128,1.76),(1.99,.26,1.9),0,-90),
    ("FeedContact","Switchroom/Disconnector/StaticMeshes/Disconnector",(9756,2236,44),(1.36,1.36,1.36),180,0),
    ("FeedFitting","Switchroom/Bypass/StaticMeshes/Bypass",(9741,2204,41),(.84,.77,.82),90,0),
    ("FeedToFloor","Switchroom/CablePair/StaticMeshes/CablePair",(9754,2230,2),(.92,.88,.46),180,0),
    ("FeedToTread","Switchroom/CablePair/StaticMeshes/CablePair",(9754,2226,1.5),(.73,.63,1.),90,-90),
    ("UtilFeedPilot","Feedline/PilotGuard/StaticMeshes/PilotGuard",(9697,2236,91),(.77,.77,.77),0,0),
    ("UtilFeedCage","Feedline/PilotGuard/StaticMeshes/PilotGuard",(14446,2236,178),(1.27,1.27,1.27),0,0),
    ("FeedBox","Switchroom/BusCover/StaticMeshes/BusCover",(14496,2233,145),(1.01,1.,1.),180,0),
    ("FeedLine","Switchroom/CablePair/StaticMeshes/CablePair",(14483,2230,166),(1.,1.,2.53),180,0),
)


def pilot(project,repair):
    # Poly Haven ships three assembled variants and eight loose pieces.
    # Use one fixture, retaining its original UVs and the shared atlas.
    folder=project/"Scans/Feedline"
    filename=folder/"PilotGuard.glb"
    entry=json.loads((folder/"sources.json").read_text(encoding="utf8"))[filename.name]
    if sha256(filename.read_bytes()).hexdigest()!=entry["sha256"]:raise RuntimeError("Pilot light source")
    dest="/Game/Imported/Feedline"
    path=dest+"/PilotGuard/StaticMeshes/PilotGuard"
    if repair and not L.does_asset_exist(path):
        job=u.AssetImportTask()
        for k,v in dict(filename=str(filename),destination_path=dest,automated=True,save=True,replace_existing=True).items():
            job.set_editor_property(k,v)
        u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([job])
    lamp=L.load_asset(path)
    if not lamp or len(lamp.static_materials)!=1:raise RuntimeError("Missing test lamp")
    # Keep the cage wires intact on cards using the fallback mesh.
    editor=u.get_editor_subsystem(u.StaticMeshEditorSubsystem)
    ns=editor.get_nanite_settings(lamp)
    if repair and (ns.enabled or lamp.get_num_triangles(0)!=entry["triangles"]):
        ns.set_editor_property("enabled",False)
        ns.set_editor_property("fallback_target",u.NaniteFallbackTarget.PERCENT_TRIANGLES)
        ns.set_editor_property("fallback_percent_triangles",1.)
        ns.set_editor_property("fallback_relative_error",0.)
        editor.set_nanite_settings(lamp,ns,True)
        L.save_loaded_asset(lamp,False)
    if lamp.get_num_triangles(0)!=entry["triangles"]:raise RuntimeError("Test lamp geometry "+str(lamp.get_num_triangles(0)))
    u.log("Feedline lamp PASS "+str(lamp.get_bounding_box()))


def hardware(actors,repair,mats):
    old=[a for a in actors.get_all_level_actors() if a.actor_has_tag(MARK)]
    if repair:
        for a in old:actors.destroy_actor(a)
    by_tag={str(a.tags[0]):a for a in old}
    if not repair and (len(old)!=len(by_tag) or set(by_tag)!={r[0] for r in (*LIGHTS,*RIG)}):
        raise RuntimeError("Missing light or duplicate supply")
    def tag(a,name):
        a.tags=[u.Name(name),u.Name(MARK)]
        a.set_actor_label("Feedline "+name)
    for name,path,at,scale,yaw,roll in RIG:
        mesh=L.load_asset("/Game/Imported/"+path)
        pos=u.Vector(*at)
        if name.startswith("UtilFeed"):
            bounds=mesh.get_bounding_box()
            yaw=180 if bounds.max.y+ bounds.min.y>0 else 0
        if repair:
            a=actors.spawn_actor_from_object(mesh,pos,u.Rotator(yaw=yaw,roll=roll,pitch=0))
            tag(a,name)
            c=a.static_mesh_component
            c.set_mobility(u.ComponentMobility.MOVABLE if name=="UtilTread" else u.ComponentMobility.STATIC)
            a.set_actor_scale3d(u.Vector(*scale))
            a.set_actor_enable_collision(False)
            if name.startswith("UtilFeed"):c.set_material(0,mats["Lamp"])
            if name=="UtilTread":
                for slot in range(c.get_num_materials()):c.set_material(slot,mats["Foot"])
        else:a=by_tag[name]
        c=a.static_mesh_component
        if c.static_mesh!=mesh or a.get_actor_enable_collision() or (a.get_actor_location()-pos).length()>.1:
            raise RuntimeError("Incorrect feed hardware "+name)
        if name.startswith("UtilFeed"):
            origin,extent=a.get_actor_bounds(False)
            if (origin.y+extent.y>2237.3 or origin.y-extent.y>2225. or c.get_material(0)!=mats["Lamp"]):
                raise RuntimeError("Pilot intersects the wall "+str((origin,extent)))
        if name=="UtilTread":
            origin,extent=a.get_actor_bounds(False)
            if (c.mobility!=u.ComponentMobility.MOVABLE or c.get_material(0)!=mats["Foot"] or
                abs(extent.x-55.)>1. or abs(extent.y-40.)>1. or extent.z>1. or origin.z<1.6):
                raise RuntimeError("Check treadle height "+str((origin,extent)))
    for name,x,y,z,lumen,radius,tint in LIGHTS:
        pos=u.Vector(x,y,z)
        if repair:
            a=actors.spawn_actor_from_class(u.PointLight,pos)
            tag(a,name)
            c=a.get_component_by_class(u.PointLightComponent)
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_intensity(lumen)
            c.set_light_color(u.LinearColor(*tint,1.))
            c.set_cast_shadows(name in ("Return","Sump","UtilTestLight"))
            c.set_visibility(not name.startswith("Util"))
            for k,val in (("attenuation_radius",radius),("soft_source_radius",17.),("source_radius",9.),
                          ("specular_scale",.52),("volumetric_scattering_intensity",.51)):
                c.set_editor_property(k,val)
        else:a=by_tag[name]
        c=a.get_component_by_class(u.PointLightComponent)
        if (not c or abs(c.intensity-lumen)>.2 or (a.get_actor_location()-pos).length()>.1
            or c.is_visible()==name.startswith("Util") or abs(c.get_editor_property("attenuation_radius")-radius)>.2):
            raise RuntimeError("Incorrect feeder light "+name)
    u.log(f"Feedline hardware PASS lights={len(LIGHTS)} fittings={len(RIG)}")


def layer(a,c):
    name=c.static_mesh.get_name()
    if name in PARTS:return PARTS[name]
    if name not in ("Cube","Cylinder"):return None
    mat=c.get_material(0).get_name()
    if mat.startswith("M_Feedline"):return mat[len("M_Feedline"):]
    if mat.startswith("MI_Limewash_"):
        center,size=a.get_actor_bounds(False)
        if size.z<22. and center.z<0.:return "Spall"
        return "Vault" if size.z<22. else "Course"
    if mat.startswith("MI_Rail_") or mat=="M_Rail":
        if mat in {"MI_Rail_570_323","MI_Rail_890_402","MI_Rail_2230_402","MI_Rail_1745_402"}:return "Crossing"
        return "Track"
    if a.actor_has_tag("UtilCarApron"):return "ApronPlate"
    for prefix,key in (("BayFloor","Apron"),("Poured","Spall"),("Oxide","Strut"),
                       ("Shutter","Partition"),("Chalk","Exchange")):
        if mat.startswith("MI_"+prefix+"_"):return key
    return None


def apply(project,repair,layers,keys):
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"Feedline")
    if repair:finish.build(scans)
    mats={k:L.load_asset(FOLDER+"/M_Feedline"+k) for k in layers}
    ports=(P.MP_NORMAL,P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION)
    for key,mat in mats.items():
        if key=="Lamp" and not E.get_material_property_input_node(mat,P.MP_EMISSIVE_COLOR):raise RuntimeError("Missing bulb")
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in ports):
            raise RuntimeError("Missing supply layer "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L002"):raise RuntimeError("Missing utility hall")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    pilot(project,repair)
    hardware(actors,repair,mats)
    counts=Counter(Foot=1,Lamp=2)
    spill=0
    for a in actors.get_all_level_actors():
        if a.actor_has_tag(MARK):continue
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        if c.static_mesh.get_name()=="Cube" and c.get_material(0).get_name()=="M_DrainSpill":
            if repair:
                a.modify();c.modify()
                c.set_visibility(False);c.set_hidden_in_game(True)
            if c.is_visible() or not c.get_editor_property("hidden_in_game"):
                raise RuntimeError("Overlapping oil layer")
            spill+=1
        key=layer(a,c)
        if key:
            if repair:
                a.modify();c.modify()
                c.set_material(0,mats[key])
            if c.get_material(0)!=mats[key]:raise RuntimeError("Bad surface "+key)
            counts[key]+=1
    expected={"Lamp":2,"Foot":1,"Apron":8,"Course":31,"Vault":4,"Spall":6,"Exchange":6,
              "Track":161,"Crossing":4,"ApronPlate":1,"Partition":3,"Strut":119,
              "Pipe":3,"Wheel":5,"Tank":1,"Drier":1,"Fan":9,"Bank":2,"Guard":3,
              "Radiator":4,"Grating":1,"Reel":6}
    if spill!=6 or counts!=expected or set(counts)!=set(layers):
        raise RuntimeError("Feedline coverage "+str((counts,spill)))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L002")
    u.log("Feedline finishes PASS "+str(counts))
