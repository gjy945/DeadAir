"""Original hospital kit pieces and motion for DM-913's long-armed rig."""
from math import sin, cos, pi
import bmesh
from mathutils import Quaternion, Vector


def counter_only(objects):
    # The source includes its own hotel feature wall and wayfinding. Keep
    # the reception desk, keyboard, swivel chair and the client-side lights.
    for obj in objects:
        m=bmesh.new()
        m.from_mesh(obj.data)
        remove=[v for v in m.verts if abs((obj.matrix_world@v.co).x)>2.16
                or abs((obj.matrix_world@v.co).y)>1.15 or (obj.matrix_world@v.co).z>1.66]
        if remove:bmesh.ops.delete(m,geom=remove,context="VERTS")
        m.to_mesh(obj.data)
        m.free()


def transfer(mesh):
    def part(key,source,*members,clean=None):
        mesh(key,source,"Ward","ward",members or None,clean=clean)
    part("Admitting","reception-desk",clean=counter_only)
    part("Drip","abandoned-hospital-set","iv_stand")
    part("Fallen","abandoned-hospital-set","tipped_cabinet")
    for i in range(1,5):
        part(f"Bed{i}","hospital-ward",f"bed_{i}_frame",f"bed_{i}_backrest_geo")
    for side in "LR":
        part("Medical"+side,"hospital-ward","door_"+side+"_geo")
    part("Telemetry","hospital-ward","monitor_1_arm_geo")
    part("GridLight","hospital-ward","ceiling")
    for key,name in (
        ("Rescue","ambulance"),("Smashed","wrecked-ambulance"),("Trauma","hospital-building"),
        ("StationSink","lab-sink-bench"),("LabIsland","lab-island-bench"),("DrawerBank","lab-drawer-bench"),
        ("Swivel","office-chair"),("Writing","office-desk"),("Bakelite","office-desk-phone"),
        ("Printer","office-laser-printer"),("Display","desktop-monitor"),("DutyClock","wall-clock"),
        ("Locker","locker-room-tall-lockers"),("Wash","stainless-wall-hand-sink"),
        ("Screen","torn-hospital-privacy-screen"),("Optical","compound-microscope"),
        ("Specimens","specimen-jar-shelf"),("Icebox","lab-chest-freezer"),("Transit","city-bus"),
        ("Tower","office-tower"),("Vials","test-tube-rack")):
        part(key,name)


def perform(rest,t,take,sample):
    """Residual animation in world space, converted back to local joints on export."""
    if take==0:
        return sample(t*360)
    pose=[(p.copy(),Quaternion()) for p,q in rest]
    a=2*pi*t
    rush=take==2
    reach=take==3
    # The first 42% of the attack is a visible recoil. Its direction is
    # already fixed. The hand peaks at frame 18 and then folds back.
    coil=sin(pi*min(1.,t/.49)) if reach else 0.
    strike=sin(pi/2*max(0.,min(1.,(t-.42)/.18 if t<.6 else (1.-t)/.4)))**2 if reach else 0.
    pivot=rest[2][0]
    swing=0. if reach else sin(a)
    weight=Quaternion((0,1,0),swing*(.19 if rush else .104))
    angle=Quaternion((1,0,0),-.095*coil-.165*strike-(.15 if rush else 0.)+.029*sin(2*a))
    roll=weight@angle
    shift=Vector((.057*swing,-.086*coil+.173*strike,.029*cos(2*a)-.059*coil))
    if reach:shift.z-=.029
    for i in range(2,52):
        p=rest[i][0]
        pose[i]=pivot+shift+roll@(p-pivot),roll.copy()
    # Chin, eye and open jaw lag behind the weight of the shoulders.
    for i in (34,35,36):
        p,q=pose[i]
        pose[i]=p,q@Quaternion((0,0,1),-.12*swing+.22*strike)
    p,q=pose[36]
    pose[36]=p,q@Quaternion((1,0,0),.39*strike+.14*coil)
    def plant(side,delay):
        if reach:return Vector()
        phase=(t+delay)%1.
        contact=.38 if rush else .56
        if phase<contact:
            forward=phase-contact*.5
            high=0.
        else:
            u=(phase-contact)/(1.-contact)
            forward=contact*(.5-u*u*(3-2*u))
            high=sin(pi*u)**2
        return Vector((side*.052*high,forward*(1.88 if rush else 1.08),high*(.21 if rush else .113)))
    for limb,offset in ((94,0.),(97,.5)):
        delta=plant(-1 if limb==94 else 1,offset)
        start=11 if limb==94 else 4
        for j in range(limb,limb+3):
            pose[j]=rest[j][0]+delta,Quaternion()
        for j in (start+1,start+2):
            p,q=pose[j]
            pose[j]=p+delta*.71,q
    for left in (False,True):
        hand,limit,upper=(73,94,28) if left else (52,73,46)
        delta=plant(-1 if left else 1,.5 if left else 0.)
        base=rest[hand][0]
        if left:
            # The left hand on this source curls up by the rib cage. Plant it
            # only during locomotion. Extend all phalanges with the wrist.
            delta.z-=.29 if rush else 0. if reach else .23
            delta+=Vector((-.107,-.13,.203))*coil
            goal=Vector((-.033,2.265,.87))
            delta=(base+delta).lerp(goal,strike)-base
        turn=Quaternion((1,0,0),.81*strike if left else -.15*coil)
        for j in range(hand,limit):
            pose[j]=base+delta+turn@(rest[j][0]-base),turn.copy()
        shoulder=pose[upper][0]
        bend=Vector((-.135 if left else .135,-.05,.108))
        neutral=pose[upper+1][0]+delta*.50
        elbow=neutral.lerp((shoulder+base+delta)*.5+bend,strike if left else 0.)
        q1=(rest[upper+1][0]-rest[upper][0]).rotation_difference(elbow-shoulder)
        q2=(base-rest[upper+2][0]).rotation_difference(base+delta-elbow)
        pose[upper]=shoulder,q1
        pose[upper+1]=elbow,q2
        pose[upper+2]=elbow+q2@(rest[upper+2][0]-rest[upper+1][0]),q2
        for j in (upper+3,upper+4,upper+5):
            pose[j]=shoulder+q1@(rest[j][0]-rest[upper][0]),q1
    return pose
