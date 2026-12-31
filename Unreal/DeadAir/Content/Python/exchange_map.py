"""Apply the switchboard hall to a fresh import or an earlier saved Level 0."""
from collections import Counter
from math import atan2, cos, degrees, hypot, pi, sin
import unreal as u
import hall
import exchange_finish as finish
from surfaces import L, E, FOLDER, P

V=u.Vector
HISM=u.HierarchicalInstancedStaticMeshComponent
DETAIL="ExchangeDetail"


def import_model(project,key):
    name="Exchange"+key
    job=u.AssetImportTask()
    for prop,value in dict(filename=str(project/"Scans/Exchange"/(name+".glb")),
                           destination_path="/Game/Imported/Exchange/"+key,
                           automated=True,replace_existing=True,save=True).items():
        job.set_editor_property(prop,value)
    u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([job])
    meshes=[obj for obj in job.get_objects() if isinstance(obj,u.StaticMesh)]
    if len(meshes)!=1 or meshes[0].get_name()!=name:raise RuntimeError("Exchange import failed: "+key)
    return meshes[0]


def pose(x,y,z,scale,yaw=0,pitch=0):
    t=u.Transform()
    t.translation=V(x,y,z)
    t.rotation=u.Rotator(pitch=pitch,yaw=yaw).quaternion()
    t.scale3d=V(*scale)
    return t


def box(x,y,z,length,width,height,yaw=0):
    return pose(x,y,z,(length*.01,width*.01,height*.01),yaw)


def channels():
    # Join neighbouring rails into continuous runs. No coincident faces
    # on bay edges, and no strips extending through the opening lift.
    rows={}
    for x,y in hall.visit(True):
        for axis,cross in ((0,90),(1,0)):
            i,j=(x,y) if axis else (y,x)
            for offset in range(-2,3):
                rows.setdefault((cross,4*j+offset),set()).add(i)
    result=[]
    for (yaw,fixed),bays in sorted(rows.items()):
        for start in sorted(bays):
            if start-1 in bays:continue
            last=start
            while last+1 in bays:last+=1
            centre=(start+last)*hall.CELL*.5
            x,y=(fixed*60,centre) if yaw else (centre,fixed*60)
            result.append(box(x,y,hall.HEIGHT-.19-(yaw!=0)*.08,(last-start+1)*hall.CELL,1.13,.52,yaw))
    return result


def telephones():
    sets,cords,hooks=[],[],[]
    for x,y,dx,dy,model,z in hall.DEVICES.values():
        if model!="Phone":continue
        yaw=degrees(atan2(dx,-dy))
        def loc(right,front,up):
            return (x*hall.CELL+dx*(107-front)-dy*right,y*hall.CELL+dy*(107-front)+dx*right,z+up)
        sets.append(pose(*loc(-17.3,5.,26.),(1.37,1.54,1.49),yaw))
        for height in (17.,35.):
            hooks.append(box(*loc(-14.4,4.8,height),9.6,2.2,1.24,yaw))
            hooks.append(box(*loc(-19.,4.8,height+1.14),1.23,2.2,3.2,yaw))
        # The spring part relaxes into a hanging U. Both ends terminate on
        # hardware. Cylinder length includes the tiny overlap at each bend.
        path=[loc(-17.3,5.,13.2)]
        for i in range(133):
            t=i/132
            turn=t*22*2*pi
            path.append(loc(-17.3-2.4*t+.63*sin(turn),5.+.64*cos(turn),11.7-32.*t))
        for i in range(1,25):
            theta=i*pi/24
            path.append(loc(-12.-7.7*cos(theta),5.6,-20.3-11.6*sin(theta)))
        path.extend((loc(-4.3,6.1,-6.),loc(-4.5,6.6,2.1)))
        for a,b in zip(path,path[1:]):
            vx,vy,vz=(v-u0 for u0,v in zip(a,b))
            length=hypot(vx,vy,vz)
            cords.append(pose(*[(u0+v)*.5 for u0,v in zip(a,b)],
                              (.0045,.0045,(length+.19)*.01),degrees(atan2(vy,vx)),degrees(atan2(vz,hypot(vx,vy)))-90.))
    return sets,cords,hooks


def fit(actors,lamp,handset,mats):
    world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
    cube=L.load_asset("/Engine/BasicShapes/Cube")
    rod=L.load_asset("/Engine/BasicShapes/Cylinder")
    known={a.get_path_name() for a in actors.get_all_level_actors()}
    def batch(label,mesh,parts,material=None):
        if not mesh or not parts or u.DAMapAuthor.plant(world,mesh,material,parts,False)!=len(parts):
            raise RuntimeError("Missing fittings: "+label)
        additions=[a for a in actors.get_all_level_actors() if a.get_path_name() not in known]
        if len(additions)!=1:raise RuntimeError("Unexpected actors when fitting "+label)
        actor=additions[0]
        known.add(actor.get_path_name())
        actor.set_actor_label(label)
        actor.set_editor_property("tags",[u.Name(DETAIL),u.Name(label)])
        comp=actor.get_component_by_class(HISM)
        if mesh==lamp:comp.set_material(1,mats["Tube"])
    active,bank=[],[]
    pans=[];lips=[]
    for bay in hall.LAMPS:
        x,y=[i*hall.CELL for i in bay]
        pans.append(box(x,y,331.82,124.6,41.6,8.41))
        group=bank if bay in hall.BANK else active
        for side in (-1,1):
            group.append(pose(x,y+side*9.,327.67,(1.277,2.14,2.03),90+90*side))
            lips.append(box(x,y+side*20.43,326.85,124.52,.74,2.35))
            lips.append(box(x+side*61.94,y,326.85,.71,40.65,2.35))
    batch("ExchangeBank",lamp,bank,mats["Housing"])
    batch("ExchangeRun",lamp,active,mats["Housing"])
    batch("ExchangeReflectors",cube,pans+lips,mats["Enamel"])
    batch("ExchangeChannels",cube,channels(),mats["Enamel"])
    mouldings=[]
    for x,y in hall.visit(True):
        for dx,dy in hall.SIDES:
            if hall.walkable(x+dx,y+dy):continue
            for z,depth,h in ((5.1,2.45,10.2),(9.2,2.88,1.02),(1.05,3.04,2.1)):
                inset=120.-depth*.5
                mouldings.append(box(x*hall.CELL+dx*inset,y*hall.CELL+dy*inset,z,hall.CELL,depth,h,90 if dx else 0))
    batch("ExchangeBase",cube,mouldings,mats["Skirting"])
    sets,cords,hooks=telephones()
    batch("ExchangeHooks",cube,hooks,L.load_asset(FOLDER+"/M_SilverRail"))
    batch("ExchangeCords",rod,cords,mats["Flex"])
    batch("ExchangePhones",handset,sets,mats["Receiver"])


def inspect(actors,mats,repair):
    counts=Counter()
    mapping={"M_Paper":"Paper","M_Felt":"Pile","M_Ceiling":"Tile"}
    mapping.update({m.get_name():k for k,m in mats.items() if k in ("Paper","Lift","Tile","Pile")})
    for actor in actors.get_all_level_actors():
        if actor.actor_has_tag("Spill") or actor.actor_has_tag("Bank"):
            fill=actor.get_component_by_class(u.PointLightComponent)
            if repair and fill:
                fill.modify()
                fill.set_intensity(151.)
        light=actor.get_component_by_class(u.RectLightComponent)
        if light:
            at=actor.get_actor_location()
            bay=round(at.x/hall.CELL),round(at.y/hall.CELL)
            if bay not in hall.LAMPS or abs(at.z-321.)>4:continue
            if repair:
                actor.modify();light.modify()
                actor.set_actor_location(V(at.x,at.y,319.),False,True)
                light.set_editor_property("temperature",4430+(bay[0]*53+bay[1]*83)%574)
                light.set_editor_property("source_height",25.)
                light.set_intensity(.90*(1380+(bay[0]*79+bay[1]*37)%860))
            if abs(actor.get_actor_location().z-319.)>.1:raise RuntimeError("Emitter inside housing")
            counts["Rect"]+=1
            continue
        c=actor.get_component_by_class(u.StaticMeshComponent)
        if not c or not c.get_material(0):continue
        count=c.get_instance_count() if isinstance(c,u.InstancedStaticMeshComponent) else 1
        if actor.actor_has_tag(DETAIL):
            if c.get_editor_property("body_instance").get_editor_property("collision_enabled")!=u.CollisionEnabled.NO_COLLISION:
                raise RuntimeError("Detail blocks players: "+actor.get_actor_label())
            if actor.actor_has_tag("ExchangeBank") or actor.actor_has_tag("ExchangeRun"):
                if c.get_material(1)!=mats["Tube"]:raise RuntimeError("Incorrect glass slot")
            counts[actor.get_actor_label()]+=count
            continue
        key=c.get_material(0).get_name()
        if key in mapping:
            role="Lift" if actor.actor_has_tag("Seam") else mapping[key]
            if repair:
                c.modify()
                c.set_material(0,mats[role])
            if c.get_material(0)!=mats[role]:raise RuntimeError("Missing finish "+role)
            counts[role]+=count
        elif key in ("MI_Rail_38_3","M_Fluorescent"):
            # Only old light grilles and imitation tubes, never wall clips.
            if repair:
                c.modify()
                c.set_visibility(False)
                c.set_hidden_in_game(True)
                c.set_cast_shadow(False)
            if c.is_visible() or not c.get_editor_property("hidden_in_game"):raise RuntimeError("Duplicate grille")
            counts[key]+=count
    cells=hall.visit(True)
    walls=sum(not hall.walkable(x+dx,y+dy) for x,y in cells for dx,dy in hall.SIDES)
    fixed=len(hall.LAMPS)-len(hall.BANK)
    need=dict(Paper=walls,Lift=1,Tile=len(cells),Pile=len(cells),Rect=len(hall.LAMPS),
              MI_Rail_38_3=5*fixed,M_Fluorescent=2*fixed,ExchangeBank=2*len(hall.BANK),
              ExchangeRun=2*fixed,ExchangePhones=3,ExchangeHooks=12,ExchangeReflectors=len(hall.LAMPS)*5,
              ExchangeBase=walls*3,ExchangeChannels=len(channels()),ExchangeCords=len(telephones()[1]))
    if counts!=Counter(need):raise RuntimeError(f"Exchange fittings {counts} expected {need}")
    u.log("ExchangeFittings PASS "+str(dict(counts)))


def apply(project,repair,layers):
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    if repair:
        lamp=import_model(project,"Lamp")
        handset=import_model(project,"Handset")
        if len(lamp.static_materials)!=2 or "glass" not in str(lamp.static_materials[1].material_slot_name):
            raise RuntimeError("Missing glass on fluorescent assembly")
        finish.paper(False);finish.paper(True)
        finish.horizontal(True);finish.horizontal(False)
        finish.glass(lamp);finish.enamel()
        finish.casing(lamp,False);finish.casing(handset,True);finish.flex();finish.skirting()
    mats={name:L.load_asset(FOLDER+"/M_Exchange"+name) for name in layers}
    for key,mat in mats.items():
        pins=[P.MP_BASE_COLOR,P.MP_NORMAL,P.MP_ROUGHNESS]
        pins.append(P.MP_EMISSIVE_COLOR if key=="Tube" else P.MP_AMBIENT_OCCLUSION)
        if not mat or not all(E.get_material_property_input_node(mat,pin) for pin in pins):
            raise RuntimeError("Missing exchange inputs on "+key)
    if not levels.load_level("/Game/Generated/L000"):raise RuntimeError("Cannot load exchange")
    if repair:
        for a in actors.get_all_level_actors():
            if a.actor_has_tag(DETAIL):actors.destroy_actor(a)
        fit(actors,lamp,handset,mats)
    inspect(actors,mats,repair)
    if repair and not levels.save_current_level():raise RuntimeError("Cannot save exchange")
