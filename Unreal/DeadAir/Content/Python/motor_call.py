"""Retain the three working call points. Furniture is local to the service bay."""
from math import atan2,cos,degrees,hypot,pi,sin
import unreal as u
from surfaces import L,FOLDER
from exchange_map import pose,box

BAYS=((589200,-1),(616800,1),(644400,-1))
FITTING="RoadFitting"
# CabinetCart's last vertices at 101.8 cm are the push handle. The broad
# horizontal tray triangle is at 80 cm, plus the wheel clearance above ground.
TRAY=80.1


def fit(x,side):
    def point(dx,front,z):
        return x-184+side*dx,side*(89500-front),TRAY+(z-102.)
    turn=180 if side>0 else 0
    phone=pose(*point(21.2,9.6,133.4),(1.48,1.63,1.56),turn)
    hooks=[]
    for h in (124.,142.):
        hooks.append(box(*point(18.,9.6,h),11.,2.1,1.45,turn))
        hooks.append(box(*point(23.,9.6,h+1.4),1.3,2.1,3.7,turn))
    # The cord runs over the edge before hanging down the drawers. Its
    # strain relief and return loop meet the handset and cabinet respectively.
    path=[point(21.2,9.6,119.5)]
    for j in range(17):
        a=j*pi/32.
        path.append(point(21.2+sin(a)*4.,10.+22.*sin(a),106.6+12.9*cos(a)))
    for j in range(125):
        t=j/124.
        theta=2.*pi*21.*t
        path.append(point(25.2+.69*sin(theta),32.+.69*cos(theta),106.6-37.5*t))
    for j in range(1,26):
        a=j*pi/25.
        path.append(point(14.5+10.7*cos(a),32.,69.1-14.2*sin(a)))
    path.extend([point(3.8,32.,96.),point(3.8,31.,103.2),point(3.8,27.5,104.),
                 point(3.8,9.,104.)])
    wire=[]
    for a,b in zip(path,path[1:]):
        dx,dy,dz=(v-w for w,v in zip(a,b))
        wire.append(pose(*[(v+w)*.5 for v,w in zip(a,b)],(.0041,.0041,(hypot(dx,dy,dz)+.18)*.01),
                         degrees(atan2(dy,dx)),degrees(atan2(dz,hypot(dx,dy)))-90.))
    return phone,hooks,wire


def install(actors,repair):
    cart=L.load_asset("/Game/Imported/Utility/CabinetCart/CabinetCart/StaticMeshes/CabinetCart")
    handset=L.load_asset("/Game/Imported/Exchange/Handset/ExchangeHandset/StaticMeshes/ExchangeHandset")
    cube=L.load_asset("/Engine/BasicShapes/Cube")
    rod=L.load_asset("/Engine/BasicShapes/Cylinder")
    world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(FITTING):actors.destroy_actor(a)
    stock=actors.get_all_level_actors()
    known={a.get_path_name() for a in stock}
    total=0
    for i,(cx,side) in enumerate(BAYS):
        turn=180 if side>0 else 0
        anchor,=[a for a in stock if a.actor_has_tag("HighwayPhone"+str(i))]
        foot=u.Vector(cx-184,side*89500,TRAY)
        if repair:
            anchor.modify()
            anchor.set_actor_location(foot,False,True)
        origin,extent=anchor.get_actor_bounds(False)
        if (anchor.get_actor_location()-foot).length()>.1 or abs(origin.z-extent.z-TRAY)>.12:
            raise RuntimeError("Telephone off the service tray")
        for item,key,y,tr in (
            ("RoadChest","Cube",89500,pose(cx-184,side*89500,.1,(1.,1.,1.),turn)),
            ("RoadLamp","Lamp",89400,pose(cx-184-34*side,side*89504,TRAY,(.75,)*3,-76 if side>0 else 104))):
            label=item+str(i)
            def match(a):
                if a.actor_has_tag(label):return True
                pt=a.get_actor_location()
                if abs(pt.x-cx+184)>.5 or abs(pt.y-side*y)>.5:return False
                comp=a.get_component_by_class(u.StaticMeshComponent)
                return comp and comp.static_mesh and comp.static_mesh.get_name()==key
            a,=[a for a in stock if match(a)]
            comp=a.static_mesh_component
            if repair:
                a.modify();comp.modify()
                a.set_editor_property("tags",[u.Name(label)])
                a.set_actor_label(label)
                if key=="Cube":
                    comp.set_static_mesh(cart)
                    comp.set_material(0,cart.get_material(0))
                    comp.set_collision_profile_name("BlockAll")
                a.set_actor_transform(tr,False,True)
            if not a.actor_has_tag(label) or (a.get_actor_location()-tr.translation).length()>.15:
                raise RuntimeError("Misplaced road equipment "+label)
            if key=="Lamp":
                centre,extent=a.get_actor_bounds(False)
                if abs(centre.z-extent.z-TRAY)>.12:raise RuntimeError("Lamp off the service tray")
            if key=="Cube" and (comp.static_mesh!=cart or comp.get_material(0)!=cart.get_material(0)):
                raise RuntimeError("Incorrect road cabinet")
        phone,hooks,wire=fit(cx,side)
        for label,mesh,key,items in (("Cradle",cube,"SilverRail",hooks),("Cord",rod,"ExchangeFlex",wire),
                                     ("Receiver",handset,"ExchangeReceiver",[phone])):
            tag="LastCall"+label+str(i)
            mat=L.load_asset(FOLDER+"/M_"+key)
            if repair:
                if not mat or not mesh or u.DAMapAuthor.plant(world,mesh,mat,items,False)!=len(items):
                    raise RuntimeError("Cannot fit phone "+tag)
                a,=[a for a in actors.get_all_level_actors() if a.get_path_name() not in known]
                known.add(a.get_path_name())
                a.set_actor_label(tag)
                a.set_editor_property("tags",[u.Name(tag),u.Name(FITTING)])
            else:a,=[a for a in stock if a.actor_has_tag(tag)]
            c=a.get_component_by_class(u.HierarchicalInstancedStaticMeshComponent)
            if c.get_instance_count()!=len(items) or c.static_mesh!=mesh or c.get_material(0)!=mat:
                raise RuntimeError("Wrong phone fitting "+tag)
            total+=len(items)
    u.log(f"Last call PASS sets={len(BAYS)} fittings={total} tray={TRAY}")
