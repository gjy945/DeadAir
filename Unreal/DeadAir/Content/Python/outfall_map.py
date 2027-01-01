"""Level 34. Per-component lining, without replacing shared kit or changing the crawl clearances."""
from collections import Counter
import unreal as u
from surfaces import L,E,P,FOLDER
from crossing_finish import import_scans
import outfall_finish as finish

LOT="OutfallRetrofit"
TIN="/Game/Imported/Switchroom/FuelTin/StaticMeshes/FuelTin"
# Shaft skylight bounces, the return from the hot well, and a thin cold strip
# at the eddy. The two arms of the interceptor can be read with the torch down.
LIGHTS=(
    ("Downpipe",59,118,179,48.,366.,(.52,.72,.84)),
    ("Sill",-99,596,47,61.,352.,(.64,.76,.72)),
    ("Chute",274,768,151,81.,424.,(.54,.67,.71)),
    ("Headwall",-272,856,75,96.,417.,(.88,.74,.56)),
    ("Escape",-892,4891,114,81.,433.,(.58,.74,.83)),
    ("Spindle",-1332,5640,173,130.,354.,(.65,.73,.77)),
    ("Toe",2463,5304,101,46.,302.,(.68,.82,.78)),
    ("Channel",2344,5770,157,54.,533.,(.52,.66,.84)),
    ("Bend",2484,7109,181,84.,432.,(.64,.81,.79)),
    ("Mouth",485,8425,118,144.,374.,(.88,.61,.36)),
    ("Condensate",828,9358,253,351.,572.,(.51,.70,.81)),
    ("Service",306,8682,279,262.,536.,(.74,.80,.81)),
)
PARTS={item[1]:key for key,item in finish.PARTS.items() if item[1]!="Grille"}
VAULTS={"BarrelVault","SquatVault","BranchVault","TurnVault","EndVault","SpoutVault","OpenVault"}


def rig(actors,repair):
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(LOT):actors.destroy_actor(a)
    found=[a for a in actors.get_all_level_actors() if a.actor_has_tag(LOT)]
    old={str(a.tags[0]):a for a in found}
    if not repair and (len(found)!=1+len(LIGHTS) or len(old)!=len(found)):
        raise RuntimeError("Duplicate or missing outfall hardware")
    def mark(a,tag):
        a.tags=[u.Name(tag),u.Name(LOT)]
        a.set_actor_label(tag)
    metal=L.load_asset(TIN)
    pos=u.Vector(2486,5250,1)
    if repair:
        a=actors.spawn_actor_from_object(metal,pos,u.Rotator(roll=0,pitch=0,yaw=90))
        mark(a,"DrainTin")
        c=a.static_mesh_component
        c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_collision_profile_name("BlockAll")
    else:a=old["DrainTin"]
    c=a.static_mesh_component
    if (not metal or c.static_mesh!=metal or c.mobility!=u.ComponentMobility.MOVABLE
        or not a.get_actor_enable_collision() or c.get_collision_enabled()==u.CollisionEnabled.NO_COLLISION
        or abs(a.get_actor_rotation().yaw-90.)>.1 or (a.get_actor_location()-pos).length()>.05):
        raise RuntimeError("Can cannot be pushed from the east ledge")
    for label,x,y,z,lumen,radius,tint in LIGHTS:
        pos=u.Vector(x,y,z)
        tag="Outfall"+label
        if repair:
            a=actors.spawn_actor_from_class(u.PointLight,pos)
            mark(a,tag)
            c=a.get_component_by_class(u.PointLightComponent)
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_intensity(lumen)
            c.set_light_color(u.LinearColor(*tint,1.))
            c.set_cast_shadows(label in ("Toe","Escape","Condensate"))
            for key,value in (("attenuation_radius",radius),("soft_source_radius",21.),
                              ("source_radius",13.),("specular_scale",.43),
                              ("volumetric_scattering_intensity",.42)):
                c.set_editor_property(key,value)
        else:a=old[tag]
        c=a.get_component_by_class(u.PointLightComponent)
        if (not c or abs(c.intensity-lumen)>.2 or (a.get_actor_location()-pos).length()>.1
            or abs(c.get_editor_property("attenuation_radius")-radius)>.2):
            raise RuntimeError("Incorrect outfall light "+tag)
    u.log(f"Outfall lights PASS {len(LIGHTS)} movable cans=1")


def slots(c):
    model=c.static_mesh
    name=model.get_name()
    if name in VAULTS:
        # The tiny fluorescent pointers in the supplied mesh are unplugged.
        by_name={"WetArc":"Brick","DrainStone":"Rib","BlackSilt":"Sludge","sewer_emissive":"Iron"}
        for index,slot in enumerate(model.get_editor_property("static_materials")):
            key=str(slot.get_editor_property("material_slot_name"))
            if key in by_name:yield index,by_name[key]
    elif name=="Grille":
        yield 0,"Baffle"
        yield 1,"Iron"
    elif name=="Cube":
        mat=c.get_material(0).get_name()
        pos=c.get_owner().get_actor_location()
        if mat=="M_Runoff" and abs(pos.x-2400.)<.1 and 5199.<pos.y<7201.:yield 0,"Wake"
        elif mat.startswith("M_Outfall"):yield 0,mat[len("M_Outfall"):]
        elif mat.startswith("MI_WetArc_"):yield 0,"BoilerWall"
        elif mat.startswith("MI_DrainStone_"):yield 0,"BoilerFloor"
        elif mat.startswith("MI_BlackSilt_"):yield 0,"Sludge"
    elif name in PARTS:
        yield 0,PARTS[name]


def apply(project,repair,layers,keys):
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),"Outfall")
    if repair:finish.build(scans)
    mats={k:L.load_asset(FOLDER+"/M_Outfall"+k) for k in layers}
    for key,mat in mats.items():
        ports=(P.MP_NORMAL,P.MP_BASE_COLOR,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION)
        if key=="Wake":ports=(P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_BASE_COLOR,P.MP_OPACITY,P.MP_REFRACTION)
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in ports):
            raise RuntimeError("Missing drainage surface "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L034"):raise RuntimeError("Missing sewer")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    rig(actors,repair)
    counts=Counter()
    films=0
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        if c.static_mesh.get_name()=="Cube" and c.get_material(0).get_name()=="M_DrainSpill":
            if repair:
                a.modify()
                c.modify()
                c.set_visibility(False)
                c.set_hidden_in_game(True)
            if c.is_visible() or not c.get_editor_property("hidden_in_game"):
                raise RuntimeError("Extra translucent film at "+a.get_name())
            films+=1
        for slot,key in slots(c):
            if repair:
                a.modify()
                c.modify()
                c.set_material(slot,mats[key])
            if key=="Wake":
                if repair:a.tags=[u.Name("DrainWake")]
                if not a.actor_has_tag("DrainWake"):raise RuntimeError("Unbound wake")
            if c.get_material(slot)!=mats[key]:raise RuntimeError("Drain slot "+key)
            counts[key]+=1
    if films!=65:raise RuntimeError("Incomplete wet ledges "+str(films))
    expected={"Wake":6,"Brick":72,"Rib":72,"Sludge":92,"BoilerWall":13,"BoilerFloor":2,"Iron":73,
              "Wheel":2,"Spanner":3,"Baffle":1,"Boiler":1,"Stack":1,"Supply":6,"Rungs":2,
              "Drop":4,"Pipe":8,"Rope":1,"Pallet":5,"Grating":9,"Latch":1,"Fuel":1}
    if counts!=expected or set(counts)!=set(layers):raise RuntimeError("Outfall coverage "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L034")
    u.log("Outfall finishes PASS "+str(counts))
