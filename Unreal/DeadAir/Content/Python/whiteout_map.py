"""Rescue team's bottle and two hydraulic stays. Map-local overrides only."""
from math import atan2,degrees,hypot
import unreal as u
import north_slope
import whiteout_finish
from surfaces import E,L,P

STAMP="IcefallRig93"


def install(actors,load):
    for actor in actors.get_all_level_actors():
        if actor.actor_has_tag(STAMP):actors.destroy_actor(actor)
    def mesh(folder,key):return load(f"Imported/{folder}/{key}/{key}/StaticMeshes/{key}")
    art={"Bottle":mesh("Summit","GasBottle"),"Marker":mesh("Summit","Waypost"),
         "Wheel":mesh("Culvert","ValveDrum"),"Coil":mesh("Desert","Cord"),
         "Pole":L.load_asset("/Engine/BasicShapes/Cylinder")}
    metals={k:load("Imported/Surfaces/M_"+k) for k in ("GantrySteel","PorterBrass","OutfallIron","PipeEnamel")}
    def part(key,tag,pos,scale,yaw=0.,bank=0.,finish=None,hit=False):
        a=actors.spawn_actor_from_object(art[key],u.Vector(*pos))
        a.set_actor_label("Whiteout_"+tag)
        a.set_editor_property("tags",[u.Name(tag),u.Name(STAMP)])
        c=a.static_mesh_component
        if tag.startswith("Alp"):c.set_mobility(u.ComponentMobility.MOVABLE)
        if finish:c.set_material(0,metals[finish])
        c.set_collision_profile_name("BlockAll" if hit else "NoCollision")
        a.set_actor_enable_collision(hit)
        a.set_actor_scale3d(u.Vector(*(scale if isinstance(scale,tuple) else (scale,)*3)))
        a.set_actor_rotation(u.Rotator(yaw=yaw,roll=bank,pitch=0.),False)
        a.set_actor_location(u.Vector(*pos),False,True)
        return a
    def height(x,y):return 100.*north_slope.height(x*.01,y*.01)
    x0,y0=14571.,-796.
    z0=height(x0,y0)
    part("Bottle","TwinSupply",(x0,y0,z0-2.),1.46,33.)
    part("Coil","AirLine",(x0-32.,y0-24.,z0+2.),1.13,13.)
    for lane,centre in enumerate((-1220.,-380.)):
        direction=1 if lane==0 else -1
        x,y=14961.,centre+direction*131.
        z=height(x,y)
        part("Pole",f"Feed{lane}",(x,y,z+48.),(.112,.112,1.19),finish="OutfallIron")
        part("Pole",f"Hub{lane}",(x-6.,y,z+93.),(.149,.149,.26),90.,90.,"PorterBrass")
        part("Wheel",f"AlpJack{lane}",(x-24.,y,z+93.),1.24,180.,hit=True)
        part("Marker",f"AlpFlag{lane}",(x+21.,y+direction*14.,z-88.),.88,38.)
        # Follow the bed in short lengths so neither hose cuts across a snow bank.
        last=None
        for j in range(29):
            t=j/28.
            px=x0+(x-x0)*t+35.*t*(1.-t)
            py=y0+(y-y0)*t+direction*102.*t*(1.-t)
            pz=height(px,py)+1.9
            if last:
                dx,dy,dz=px-last[0],py-last[1],pz-last[2]
                mid=tuple(.5*(a+b) for a,b in zip(last,(px,py,pz)))
                a=part("Pole",f"Hose{lane}_{j}",mid,(.032,.032,(hypot(dx,dy,dz)+2.)*.01),finish="PipeEnamel")
                a.set_actor_rotation(u.Rotator(roll=0.,yaw=degrees(atan2(dy,dx)),
                                      pitch=degrees(atan2(dz,hypot(dx,dy)))-90.),False)
            last=px,py,pz
        for side in range(2):
            rad=.108 if side else .166
            part("Pole",f"AlpPiston{2*lane+side}",(15362.,centre,3721.),(rad,rad,2.4),
                 bank=90.,finish="PorterBrass" if side else "GantrySteel")
            part("Pole",f"AlpPad{2*lane+side}",(15362.,centre,3721.),(.404,.404,.216),
                 bank=90.,finish="OutfallIron")
            part("Pole",f"AlpGland{2*lane+side}",(15362.,centre,3721.),(.219,.219,.078),
                 bank=90.,finish="PipeEnamel")
        part("Pole",f"AlpSeal{lane}",(15362.,centre,3721.),(.211,.211,.062),bank=90.,finish="PorterBrass")


def apply(repair,images,load):
    if repair:
        whiteout_finish.rock(images)
        whiteout_finish.tent(images,load("Imported/Desert/Flysheet/Flysheet/Materials/tent_0"))
    stones=load("Imported/Surfaces/M_IcefallStone")
    fly=load("Imported/Surfaces/M_ExpeditionRed")
    for item in (stones,fly):
        for pin in (P.MP_NORMAL,P.MP_ROUGHNESS,P.MP_BASE_COLOR,P.MP_AMBIENT_OCCLUSION):
            if not E.get_material_property_input_node(item,pin):raise RuntimeError(item.get_name()+" missing output")
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L093"):raise RuntimeError("Missing snow summit")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    if repair:install(actors,load)
    names=set()
    for a in actors.get_all_level_actors():
        tag=str(a.tags[0]) if a.tags else ""
        if a.actor_has_tag(STAMP) and tag.startswith("Alp"):
            c=a.static_mesh_component
            if c.get_editor_property("mobility")!=u.ComponentMobility.MOVABLE or a.get_actor_enable_collision()!=tag.startswith("AlpJack"):
                raise RuntimeError("Invalid mountain gear "+tag)
            if tag in names:raise RuntimeError("Duplicate gear "+tag)
            names.add(tag)
        if tag in ("AlpRock0","AlpRock1","AlpTent"):
            c=a.static_mesh_component
            selected=fly if tag=="AlpTent" else stones
            if repair:
                a.modify();c.modify()
                c.set_material(0,selected)
            if c.get_material(0)!=selected:raise RuntimeError("Incorrect map-specific surface "+tag)
            names.add(tag)
    if len(names)!=21:raise RuntimeError("Incomplete mountain rig "+str(sorted(names)))
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save L093")
    u.log("Icefall relief and spreaders PASS "+str(sorted(names)))
