"""L011. Fit request handles to the two north poles, outside the zebra and vehicle paths."""
from collections import Counter
import unreal as u
from surfaces import E,L,P,FOLDER
from crossing_finish import import_scans
from park_map import model
import dispatch_finish

LOT="DispatchJunction"
FITTINGS={v[1]:k for k,v in dispatch_finish.KITS.items()}


def dress(project,actors,repair):
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(LOT):actors.destroy_actor(a)
    existing={str(a.tags[0]):a for a in actors.get_all_level_actors() if a.actor_has_tag(LOT)}
    scale=1.85
    meshes={key:model(project,key,False) for key in ("PullBox","PullHandle")}
    for i,side in enumerate((-1,1)):
        for slot,key,y,z in (("Request","PullBox",1144.,142.),
                             ("Pedal","PullHandle",1144.+1.477593*scale,142.-3.305625*scale)):
            tag="City"+slot+str(i)
            # The signal head is centred on the asset origin. Its pole is 22.3 cm outboard.
            anchor=u.Vector((929.+22.3)*side,y,z)
            if repair:
                a=actors.spawn_actor_from_object(meshes[key],anchor)
                a.tags=[u.Name(tag),u.Name(LOT)]
                a.set_actor_label(tag)
                a.set_actor_scale3d(u.Vector(scale,scale,scale))
                c=a.static_mesh_component
                if slot=="Pedal":
                    c.set_mobility(u.ComponentMobility.MOVABLE)
                    c.set_collision_profile_name("NoCollision")
                    a.set_actor_enable_collision(False)
                    c.set_material(0,meshes["PullBox"].get_material(0))
                else:c.set_collision_profile_name("BlockAll")
            else:a=existing[tag]
            c=a.static_mesh_component
            if (c.static_mesh!=meshes[key] or (a.get_actor_location()-anchor).length()>.1 or
                    a.get_actor_enable_collision()!=(slot=="Request") or
                    (slot=="Pedal" and c.mobility!=u.ComponentMobility.MOVABLE)):
                raise RuntimeError("Crossing switch "+tag)
    lamps=[
        ("DispatchHatch",5561,8933,-74,814.,344.,(.96,.81,.64)),
        ("DispatchReturn",4924,8613,-17,529.,546.,(.52,.73,.71)),
        ("DispatchGauge",5306,9307,-22,393.,233.,(.88,.72,.51)),
        ("DispatchSteps",3943,8695,102,410.,499.,(.76,.82,.86)),
        ("DispatchUnder",-378,4261,266,1398.,639.,(.69,.80,.92)),
        ("DispatchTunnel",403,-4478,233,1708.,753.,(.86,.77,.66))]
    for tag,x,y,z,power,radius,color in lamps:
        pos=u.Vector(x,y,z)
        if repair:
            a=actors.spawn_actor_from_class(u.PointLight,pos)
            a.tags=[u.Name(tag),u.Name(LOT)]
            a.set_actor_label(tag)
            c=a.get_component_by_class(u.PointLightComponent)
            c.set_mobility(u.ComponentMobility.MOVABLE)
            c.set_intensity(power)
            c.set_cast_shadows(tag in ("DispatchHatch","DispatchGauge"))
            c.set_light_color(u.LinearColor(*color,1.))
            for key,value in (("source_radius",23.),("soft_source_radius",43.),
                              ("specular_scale",.68),("attenuation_radius",radius),
                              ("volumetric_scattering_intensity",.27)):
                c.set_editor_property(key,value)
        else:a=existing[tag]
        c=a.get_component_by_class(u.PointLightComponent)
        if not c or abs(c.intensity-power)>.1 or (a.get_actor_location()-pos).length()>.1:
            raise RuntimeError("Dispatch light "+tag)
    if not repair and len(existing)!=4+len(lamps):raise RuntimeError("Orphan crossing switches")
    u.log("Dispatch crossing PASS switches=2 handles=2 lights="+str(len(lamps)))


def finish_for(a,c):
    name=c.static_mesh.get_name()
    if name!="Cube":return FITTINGS.get(name)
    last=c.get_material(0).get_name()
    if last.startswith("M_Dispatch"):return last[len("M_Dispatch"):]
    center,extent=a.get_actor_bounds(False)
    if last.startswith("M_Transit"):
        # Printed timetable, fare punch, bell cord and gauge markings keep
        # their legibility. Only flat street paint picks up the bitumen.
        if extent.z<1. and -.4<center.z<13. and not a.tags:
            return {"M_TransitIvory":"White","M_TransitOchre":"Double"}.get(last)
        return None
    if not last.startswith("MI_"):return None
    old=last.split("_")[1]
    if old=="Asphalt":return "Road"
    if old=="Sidewalk":return "Pavement"
    if old=="BayFloor":return "Basin" if center.z<-45 else "Shoulder"
    if old=="Masonry":return "Block"
    if old=="Poured":return "Hall" if center.z>40 else "Bank"
    if old=="Rail":return "Zinc"
    if old=="Shutter":return "Rubber" if extent.x<38. else "Shutter"


def apply(project,repair,layers,keys):
    scans=import_scans(project,keys,repair,lambda name:L.load_asset("/Game/"+name),
                       "Dispatch",source_folder="Crosswalk")
    if repair:dispatch_finish.build(scans)
    mats={key:L.load_asset(FOLDER+"/M_Dispatch"+key) for key in layers}
    for key,mat in mats.items():
        ports=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_AMBIENT_OCCLUSION]
        if not mat or not all(E.get_material_property_input_node(mat,k) for k in ports):
            raise RuntimeError("Missing city finish "+key)
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L011"):raise RuntimeError("Missing city")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    dress(project,actors,repair)
    counts=Counter()
    for a in actors.get_all_level_actors():
        c=a.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.static_mesh:continue
        key=finish_for(a,c)
        if not key:continue
        if repair:
            a.modify();c.modify();c.set_material(0,mats[key])
        if c.get_material(0)!=mats[key]:raise RuntimeError("Dispatch slot "+key)
        counts[key]+=1
    expected={"Double":104,"White":82,"Zinc":65,"Hall":22,"Slit":13,"Road":10,"Shoulder":10,
              "Cable":10,"Block":9,"Pavement":8,"Rubber":6,"Basin":5,"Shutter":4,"Bin":4,"Crowd":4,
              "Bank":4,"Tower":3,"Zebra":2,"Mast":2,"Reel":2,"Cast":1,"Wheel":1,"Island":1}
    if counts!=expected or set(counts)!=set(layers):raise RuntimeError("City coverage "+str(counts))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L011")
    u.log("Dispatch finishes PASS "+str(counts))
