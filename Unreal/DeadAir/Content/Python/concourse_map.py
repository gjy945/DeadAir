"""Apply terminal finishes to the authored actors without replacing the windows or moving belt."""
from collections import Counter
import unreal as u
from surfaces import L,E,P,FOLDER
from crossing_finish import import_scans
import concourse_finish as finish

MARK="BaggagePierDress"
BLUE=(.676,.819,1.)
AMBER=(1.,.681,.392)
PEARL=(.93,1.,.94)
LIGHTS=(
    ("Map",-70,-208,222,184,363,PEARL,True),
    ("Bend",622,-927,198,186,424,AMBER,True),
    ("Return",641,338,187,106,370,PEARL,False),
    ("Left",981,-1690,230,212,436,BLUE,True),
    ("Counter",1401,1303,247,234,503,AMBER,True),
    ("Foot",2860,-66,309,328,480,PEARL,True),
    ("Landing",4028,50,772,396,511,BLUE,True),
    ("Pit",6101,1031,339,276,578,AMBER,False),
    ("Ticket",8053,218,706,225,394,AMBER,True),
    ("Glass",8520,-166,684,239,410,BLUE,False),
    ("Sand",10041,78,705,77,310,AMBER,True),
)+tuple((name+str(i),x,y*side,z,flux,radius,tint,cast)
        for i,side in enumerate((-1,1))
        for name,x,y,z,flux,radius,tint,cast in (
            ("Clock",4828,2100,789,224,426,AMBER,True),
            ("Seats",6293,2930,762,190,537,BLUE,False),
            ("Dock",7336,2437,742,212,435,PEARL,True)))
PROFILE={"MI_SmokePaint_":"Render","MI_Limewash_":"Render","MI_Acoustic_":"Ceiling","MI_Oxide_":"Trim",
         "MI_CarbonPile_":"Mat","MI_WainscotTile_":"Wainscot","MI_Poured_":"Wainscot",
         "MI_Apron_":"Outer","MI_Tread_":"Footwell","M_TransitAlloy":"Rails",
         "MI_Rail_":"Mullion","M_TransitHandle":"Rubber"}
EXPECTED={"Claim":1,"Pier":4,"Ceiling":4,"Render":8,"Wainscot":5,"Stone":2,"Footwell":1,"Mat":2,
          "Bridge":3,"Mullion":116,"Rails":575,"Rubber":19,"Housing":6,"Outer":1,"Lane":3,
          "Signal":39,"Edge":6,"Trim":8,"Bench":1,"Teal":2,"Brick":2,"Mustard":2}


def lights(actors,repair):
    old=[a for a in actors.get_all_level_actors() if a.actor_has_tag(MARK)]
    cache={str(a.tags[0]):a for a in old}
    if repair:
        for actor in old:actors.destroy_actor(actor)
    elif len(old)!=len(LIGHTS) or set(cache)!={i[0] for i in LIGHTS}:
        raise RuntimeError("Terminal lights out of date")
    for name,x,y,z,lumens,radius,tint,casts in LIGHTS:
        pos=u.Vector(x,y,z)
        if repair:
            a=actors.spawn_actor_from_class(u.PointLight,pos)
            a.tags=[u.Name(name),u.Name(MARK)]
            a.set_actor_label("Pier "+name)
            light=a.get_component_by_class(u.PointLightComponent)
            light.set_mobility(u.ComponentMobility.MOVABLE)
            light.set_intensity(lumens)
            light.set_light_color(u.LinearColor(*tint,1.))
            light.set_cast_shadows(casts)
            for key,value in (("attenuation_radius",radius),("source_radius",8.),("soft_source_radius",12.),
                              ("specular_scale",.36),("volumetric_scattering_intensity",.32)):
                light.set_editor_property(key,value)
        else:a=cache[name]
        light=a.get_component_by_class(u.PointLightComponent)
        if (not light or (a.get_actor_location()-pos).length()>.2 or abs(light.intensity-lumens)>.2
            or abs(light.get_editor_property("attenuation_radius")-radius)>.2):
            raise RuntimeError("Incorrect terminal fixture "+name)
    u.log(f"Concourse lights PASS {len(LIGHTS)}")


def surface(a,c):
    mesh=c.static_mesh.get_name()
    if mesh=="PaddedBench":return "Bench"
    if mesh!="Cube":return None
    mat=c.get_material(0).get_name()
    if a.tags and str(a.tags[0]).startswith("AirBand"):
        return ("Teal","Brick","Mustard")[int(str(a.tags[0])[7:])%3]
    if mat.startswith("M_Pier"):return mat[len("M_Pier"):]
    pos=a.get_actor_location()
    if mat.startswith("MI_TerminalTile_"):return "Claim" if pos.z<0 else "Pier"
    if mat.startswith("MI_Shutter_"):
        if pos.x>8900.:return "Bridge"
        return "Stone" if 4900.<pos.x<5320. else "Housing"
    if pos.z<0. and pos.x>9000.:
        paint={"M_TransitIvory":"Edge","M_TransitRed":"Signal","M_TransitOchre":"Lane"}
        if mat in paint:return paint[mat]
    for prefix,layer in PROFILE.items():
        if mat.startswith(prefix):return layer
    return None


def apply(project,repair,layers,keys):
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"Concourse")
    if repair:finish.build(scans)
    mats={k:L.load_asset(FOLDER+"/M_Pier"+k) for k in layers}
    ports=(P.MP_NORMAL,P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION)
    for key,mat in mats.items():
        if not mat or not all(E.get_material_property_input_node(mat,p) for p in ports):
            raise RuntimeError("Missing pier finish "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L036"):raise RuntimeError("Airport map missing")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    lights(actors,repair)
    counts=Counter()
    bags=set()
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        if a.tags and str(a.tags[0]).startswith("AirCase"):
            if c.static_mesh.get_name()!="Suitcase":raise RuntimeError("Baggage mesh replaced")
            bags.add(str(a.tags[0]))
        key=surface(a,c)
        if key:
            if repair:
                a.modify();c.modify()
                c.set_material(0,mats[key])
                if key in ("Teal","Brick","Mustard"):
                    a.set_actor_scale3d(u.Vector(.114,.273,.482))
            if key in ("Teal","Brick","Mustard") and (a.get_actor_scale3d()-u.Vector(.114,.273,.482)).length()>.001:
                raise RuntimeError("Baggage webbing no longer fits")
            if c.get_material(0)!=mats[key]:raise RuntimeError("Bad pier finish "+key)
            counts[key]+=1
    if bags!={f"AirCase{i}" for i in range(6)}:raise RuntimeError("Missing belt luggage")
    if counts!=EXPECTED or set(counts)!=set(layers):raise RuntimeError("Terminal coverage "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L036")
    u.log("Concourse finishes PASS "+str(counts))
