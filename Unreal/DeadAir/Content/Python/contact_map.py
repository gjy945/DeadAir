"""Level 4. Preserve each office desk and all gameplay collision on a cached map."""
from collections import Counter
import unreal as u
from surfaces import L,E,P,FOLDER
from crossing_finish import import_scans
import contact_finish as finish

MARK="SwitchboardDress"
COLD=(.68,.854,1.)
TUNGSTEN=(1.,.654,.377)
OPAL=(.97,1.,.88)
# Position small bounce sources next to existing fixtures, underneath the bars
# of the exchange and beside the window reveals. Keep the unlit panes black.
LIGHTS=(
    ("Entry",130,1887,171,213,413,COLD,False),
    ("Porter",951,-322,157,119,346,TUNGSTEN,True),
    ("Files",2221,112,217,203,506,OPAL,True),
    ("Sink",4622,-1050,222,97,278,(1.,.53,.24),False),
    ("Bulb",2860,1706,150,87,206,TUNGSTEN,True),
    ("Copy",3297,1674,161,154,244,COLD,True),
    ("Portrait",3522,1698,158,128,265,OPAL,True),
    ("Tape",4321,1687,146,135,314,TUNGSTEN,True),
    ("Boarding",5126,269,154,258,484,COLD,False),
    ("Walk",6819,-286,176,319,574,COLD,True),
)
PROFILE={"MI_SmokePaint_":"Wall","MI_Chalk_":"Pier","MI_Acoustic_":"Tile","MI_CarbonPile_":"Carpet",
         "MI_Linoleum_":"Lino","MI_StageOak_":"Terrazzo","MI_Shutter_":"Door",
         "M_TransitAlloy":"Jamb","M_TransitBody":"Fascia","M_TransitSeat":"Pad"}
EXPECTED={"Wall":48,"Pier":10,"Tile":3,"Carpet":2,"Lino":1,"Terrazzo":2,"Door":5,
          "Cabinet":7,"Pad":13,"Jamb":713,"Proof":3,"Card":3,"Fascia":13,"Bench":4}


def lights(actors,repair):
    old=[a for a in actors.get_all_level_actors() if a.actor_has_tag(MARK)]
    cache={str(a.tags[0]):a for a in old}
    if repair:
        for actor in old:actors.destroy_actor(actor)
    elif len(old)!=len(LIGHTS) or set(cache)!={i[0] for i in LIGHTS}:
        raise RuntimeError("Office lights out of date")
    for name,x,y,z,lumens,radius,tint,casts in LIGHTS:
        pos=u.Vector(x,y,z)
        if repair:
            a=actors.spawn_actor_from_class(u.PointLight,pos)
            a.tags=[u.Name(name),u.Name(MARK)]
            a.set_actor_label("Exchange "+name)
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
            raise RuntimeError("Incorrect exchange fixture "+name)
    u.log(f"ContactDesk lights PASS {len(LIGHTS)}")


def surface(a,c):
    if c.static_mesh.get_name()!="Cube":return None
    mat=c.get_material(0).get_name()
    pos=a.get_actor_location()
    if 4837.<pos.x<4851. and -1200.<pos.y<-790. and 160.<pos.z<200.:
        if mat in ("M_TransitIvory","M_ContactDeskCard"):return "Card"
        if mat in ("M_TransitAlloy","M_ContactDeskJamb","M_ContactDeskProof"):return "Proof"
    if mat.startswith("M_ContactDesk"):return mat[len("M_ContactDesk"):]
    if mat=="M_SaltOak":return "Bench" if a.get_actor_location().y>1800. else "Cabinet"
    if mat.startswith("MI_Linoleum_") and a.get_actor_location().x>5000.:return "Terrazzo"
    if mat=="M_TransitSeat" and a.get_actor_location().x<2000.:return "Jamb"
    for stem,layer in PROFILE.items():
        if mat.startswith(stem):return layer
    return None


def apply(project,repair,layers,keys):
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"ContactDesk")
    if repair:finish.build(scans)
    mats={k:L.load_asset(FOLDER+"/M_ContactDesk"+k) for k in layers}
    ports=(P.MP_NORMAL,P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION)
    for key,mat in mats.items():
        if not mat or not all(E.get_material_property_input_node(mat,p) for p in ports):
            raise RuntimeError("Missing office finish "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L004"):raise RuntimeError("Office map missing")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    lights(actors,repair)
    counts=Counter()
    desks={}
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        # The negative is taken in world space. Catch a new placement that
        # would leave a blank white photograph when only one desk moved.
        loc=a.get_actor_location()
        if c.static_mesh.get_name()=="Album" and 3590.<loc.x<3640. and 1737.<loc.y<1815.:
            # Keep the photograph facing the person at this desk. A view of
            # the edge alone was indistinguishable from the lamp stand.
            pos=u.Vector(3612.,1778.,77.)
            if repair:
                a.modify()
                a.set_actor_rotation(u.Rotator(pitch=0.,yaw=-103.,roll=0.),False)
                a.set_actor_scale3d(u.Vector(1.26,1.26,1.26))
                a.set_actor_location(pos,False,True)
            center,half=a.get_actor_bounds(False)
            if ((a.get_actor_location()-pos).length()>.2 or half.x<13. or half.y>10. or
                abs(center.z-half.z-77.)>.25 or abs(a.get_actor_rotation().yaw+103.)>.25):
                raise RuntimeError("Desk photograph no longer faces the chair "+str((center,half)))
        if c.static_mesh.get_name() in ("Lamp","Printer","Album","Bakelite") and 1737<loc.y<1815:
            for i,x in enumerate((2929,3246,3563)):
                if abs(x-loc.x)<74.:desks.setdefault(i,[]).append(c.static_mesh.get_name())
        key=surface(a,c)
        if key:
            if repair:
                a.modify();c.modify()
                c.set_material(0,mats[key])
            if c.get_material(0)!=mats[key]:raise RuntimeError("Bad desk finish "+key)
            counts[key]+=1
    for i,prop in enumerate(("Lamp","Printer","Album")):
        if sorted(desks.get(i,[]))!=sorted(["Bakelite",prop]):raise RuntimeError("Wrong desk props "+str(desks))
    if counts!=EXPECTED or set(counts)!=set(layers):
        raise RuntimeError("Office coverage "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L004")
    u.log("ContactDesk prints PASS "+str(desks))
    u.log("ContactDesk finishes PASS "+str(counts))
