"""L109 installation and saved-map verification. Keep clear access to all twenty door controls."""
from collections import Counter
import unreal as u
from surfaces import E,L,P,FOLDER
from crossing_finish import import_scans
from exchange_map import pose
from furrow_map import load_mesh
from ward_map import TRACKS
import orderly_finish

LOT="OrderlyDressing"


def pieces():
    # A real rocker sits just below each pilot slit. Let the whole backing
    # plate take the hit so a glance during a chase is enough.
    for x,y,yaw in TRACKS:
        dx,dy=(1,0) if yaw==0 else (0,1)
        for side in (-1,1):
            yield "Sets","LightSwitch",x+(129*dx-21*dy)*side,y+(129*dy+21*dx)*side,114.,yaw+(180 if side<0 else 0),1.38
    # Leave the tracks, phone buttons and the approach to the sink clear.
    for side in (-1,1):
        yield "Props","Sconce",1470,774*side,261.,180 if side>0 else 0,1.09
        yield "Ward","Vials",1154,1516*side,100.,23*side,1.3
    yield "Home","Porcelain",-522,738,83.,-51,.94
    yield "Home","Album",-479,731,83.,33,1.06
    yield "Ward","Vials",255,-721,83.,149,1.
    yield "Ward","Vials",642,-146,96.,63,.88
    yield "Ward","Vials",782,164,96.,102,.89
    yield "Home","Porcelain",781,199,96.,-19,1.06


def dress(actors,repair):
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(LOT):actors.destroy_actor(a)
    existing={str(a.tags[0]):a for a in actors.get_all_level_actors() if a.actor_has_tag(LOT)}
    count=0
    for i,(family,key,x,y,z,yaw,scale) in enumerate(pieces()):
        tag="OrderlyProp"+str(i)
        mesh=load_mesh(family,key)
        transform=pose(x,y,z,(scale,)*3,yaw)
        if repair:
            a=actors.spawn_actor_from_object(mesh,transform.translation)
            a.set_actor_transform(transform,False,True)
            a.set_actor_label(tag)
            a.tags=[u.Name(tag),u.Name(LOT)]
            a.set_actor_enable_collision(False)
        else:a=existing[tag]
        if (a.static_mesh_component.static_mesh!=mesh or a.get_actor_enable_collision() or
                (a.get_actor_location()-transform.translation).length()>.3):
            raise RuntimeError("Orderly prop "+tag)
        count+=1
    lamps=[
        ("WardReturn0",1097,-1474,168,16.,321.,(.97,.38,.15)),
        ("WardReturn1",1097,1474,168,16.,321.,(.97,.38,.15)),
        ("WardBell0",1470,-740,278,8.,390.,(.97,.31,.12)),
        ("WardBell1",1470,740,278,8.,390.,(.97,.31,.12)),
        ("OrderlyCharge",-52,-224,251,129.,505.,(.57,.79,.89)),
        ("OrderlyBay",-223,452,235,189.,581.,(.59,.73,.79)),
        ("OrderlyFluor",1049,552,276,188.,578.,(.52,.76,.84)),
        ("OrderlySide",3064,-568,247,212.,601.,(.57,.76,.82)),
        ("OrderlyRiser",4134,90,118,177.,612.,(.58,.74,.84)),
        ("OrderlyRear",6790,-512,64,331.,778.,(.54,.69,.79)),
        ("OrderlyCurb",7767,463,-71,159.,712.,(.65,.73,.75)),
        ("OrderlyStop",8509,-557,19,287.,751.,(.93,.64,.41))]
    for name,x,y,z,lumens,reach,hue in lamps:
        if repair:
            a=actors.spawn_actor_from_class(u.PointLight,u.Vector(x,y,z))
            a.tags=[u.Name(name),u.Name(LOT)]
            a.set_actor_label(name)
            c=a.get_component_by_class(u.PointLightComponent)
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_intensity(lumens)
            signal=name.startswith("Ward")
            c.set_cast_shadows(signal)
            c.set_light_color(u.LinearColor(*hue,1.))
            for key,value in (("source_radius",12. if signal else 54.),("soft_source_radius",18. if signal else 76.),
                              ("specular_scale",.65 if signal else 0.),("attenuation_radius",reach),
                              ("volumetric_scattering_intensity",.28 if signal else .12)):
                c.set_editor_property(key,value)
        else:a=existing[name]
        c=a.get_component_by_class(u.PointLightComponent)
        if (not c or abs(c.intensity-lumens)>.1 or abs(c.get_editor_property("attenuation_radius")-reach)>.1 or
                (a.get_actor_location()-u.Vector(x,y,z)).length()>.1):raise RuntimeError("Desk lamp "+name)
    if not repair and len(existing)!=count+len(lamps):raise RuntimeError("Orphan ward equipment")
    u.log(f"Orderly props PASS items={count} lights={len(lamps)}")


def finish_for(a,c):
    key=c.static_mesh.get_name()
    if key!="Cube":
        if key in ("Bed1","Bed2","Bed3","Bed4"):return "Frame"
        if key=="MedicalR":return "Leaf"
        return KINDS.get(key)
    prev=c.get_material(0).get_name()
    if prev.startswith("M_Orderly"):return prev[len("M_Orderly"):]
    if prev.startswith(("M_Ward_","M_Radiograph_")):return None
    if prev=="M_Trim":return "Trim"
    if prev.startswith("MI_Rail"):
        if a.tags and str(a.tags[0]).startswith("WardPad_"):return "Button"
        ext=a.get_actor_bounds(False)[1]
        return "Seam" if ext.z<1. and ext.x>500. else "Kick"
    if prev.startswith("MI_Chalk"):
        return "Paper" if a.tags and str(a.tags[0]).startswith("WardPaper") else "Lime"
    if prev.startswith("MI_Shutter"):return "Grille" if a.tags else "Bumper"
    return {"Acoustic":"Baffle","Linoleum":"Chip","WainscotTile":"Dado","Poured":"Concrete",
            "Asphalt":"Road","BayFloor":"Ramp"}[prev.split("_")[1]]


KINDS={v[1]:key for key,v in orderly_finish.KITS.items()}


def apply(project,repair,layers,keys):
    # Source cotton is 2048 x 2050. Preserve the three originals, align
    # all channels when Unreal builds the mip chain.
    sizes={name:2048 for name in keys if name.startswith("Sheet")}
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"Orderly",sizes)
    for channel in ("Color","NormalDX","Masks"):
        for group,key in (("Porter","Cement"),("Toytown","Paper")):
            scans[key+channel]=L.load_asset(FOLDER+"/"+group+"/"+key+channel)
    if repair:orderly_finish.build(scans)
    mats={key:L.load_asset(FOLDER+"/M_Orderly"+key) for key in layers}
    for key,mat in mats.items():
        ports=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in ports):
            raise RuntimeError("Missing ward finish "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L109"):raise RuntimeError("Missing ward")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    dress(actors,repair)
    counts=Counter()
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        key=finish_for(a,c)
        if not key:continue
        slot={"Extension":2,"Intake":1}.get(key,0)
        if repair:
            a.modify();c.modify();c.set_material(slot,mats[key])
        if c.get_material(slot)!=mats[key]:raise RuntimeError("Ward slot "+key)
        counts[key]+=1
    expected={"Lime":75,"Dado":38,"Chip":3,"Baffle":4,"Paper":4,"Seam":4,"Bumper":78,"Grille":2,
              "Kick":313,"Button":20,"Trim":38,"Concrete":17,"Road":3,"Ramp":1,"Leaf":20,"Frame":6,
              "Bottle":5,"Rack":4,"Folding":6,"Trolley":3,"Seat":5,"Operating":9,"Intake":1,
              "Extension":6,"Bank":12,"Sink":2,"Cabinet":3,"Linen":8,"Switch":34}
    if counts!=expected or set(counts)!=set(layers):raise RuntimeError("Ward coverage "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L109")
    u.log("Orderly finishes PASS "+str(counts))
