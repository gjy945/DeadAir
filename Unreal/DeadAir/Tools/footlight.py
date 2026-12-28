"""Stage costumes and a seated audience, in the same metre frame as creatures.py."""
from math import sin, cos, pi
from mathutils import Matrix, Vector, Quaternion
import hashlib
import bpy
import bmesh


def overhead(objects):
    # The stage.glb structure also bakes a *second* platform, monitors,
    # stairs and a blank projection backing into the truss's material.
    # Strip these below the flown grid. Keep both towers and line arrays.
    frame=next(obj for obj in objects if obj.name=="concert-stage_structure")
    bm=bmesh.new()
    bm.from_mesh(frame.data)
    world=frame.matrix_world
    remove=[face for face in bm.faces if abs((world @ face.calc_center_median()).x)<8.27
            and max((world @ v.co).z for v in face.verts)<8.45]
    assert 10000<len(remove)<16000
    bmesh.ops.delete(bm,geom=remove,context="FACES")
    bm.to_mesh(frame.data)
    bm.free()
    frame.data.update()


def costume(public, credits, scene, parts, bones, record):
    assert len(bones)==66 and bones[6].name.endswith("Head_06") and len(parts)==4
    hair=scene.objects["saclar_2_saclar_0"]
    skirt=scene.objects["elbise_elbise_0"]
    for obj in (hair,skirt):
        assert not obj.vertex_groups
        parts.append(obj)
    mask=public/"cast"/"mask.glb"
    cert=credits["mask"]
    assert cert["license"]=="CC BY 4.0" and hashlib.sha256(mask.read_bytes()).hexdigest()==cert["sha256"]
    record["mask"]=dict(source=cert["page"],original=cert["sha256"],author=cert["author"])
    existing=set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(mask))
    pieces=[o for o in scene.objects if o.type=="MESH" and o not in existing]
    assert len(pieces)==2
    for obj in pieces:
        obj.matrix_world=Matrix.Translation((.012,-.136,1.487)) @ Matrix.Scale(.89,4) @ obj.matrix_world
        parts.append(obj)
    bpy.context.view_layer.update()


def bind_costume(obj,part,bones):
    if not part.name.startswith("elbise"):
        joint=obj.vertex_groups.new(name=bones[6].name)
        joint.add(list(range(len(obj.data.vertices))),1.,'REPLACE')
        return
    # The waist follows the spine. Below the hips both thighs contribute
    # near the centre seam so the skirt never opens down the middle.
    groups={i:obj.vertex_groups.new(name=bones[i].name) for i in (1,2,3,56,61)}
    for v in obj.data.vertices:
        x,y,z=v.co
        hem=max(0.,min(.85,(.88-z)*3.65))
        left=max(0.,min(1.,.5+x*5.4))
        chest=max(0.,min(1.,(z-.88)*8.))
        upper=max(0.,min(1.,(z-.99)*8.))
        for i,w in ((1,1.-hem-chest),(2,chest-upper),(3,upper),(56,left*hem),(61,(1.-left)*hem)):
            if w>0.:groups[i].add([v.index],w,"REPLACE")


def performance(rest,parents,t,take):
    # Put heel contact at the same sample as the distance-driven footstep.
    phase=2*pi*t+(pi*.5 if take else 0.)
    nod=.5-.5*cos(phase)
    reach=sin(phase)
    stride=(0.,.39,.76)[take]
    lean=(.036+nod*1.24,.12,.34)[take]
    joints={1:Quaternion((0,0,1),.071*reach),2:Quaternion((1,0,0),lean*.6),
            4:Quaternion((1,0,0),lean*.4),5:Quaternion((1,0,0),-lean*.44 if take else lean*.19),
            6:Quaternion((0,0,1),-.29+.1*sin(phase-.43)) @ Quaternion((0,1,0),.17*sin(phase-.62))}
    for sign,arm,leg in ((1,9,56),(-1,33,61)):
        swing=sign*reach*stride
        arc=(.065+nod*.34,.135,.44)[take]
        joints[arm]=Quaternion((0,1,0),-sign*arc) @ Quaternion((1,0,0),swing-lean*.85-(.13 if take==2 else 0.))
        joints[arm+1]=Quaternion((1,0,0),-.1-.46*max(swing,0.))
        joints[leg]=Quaternion((1,0,0),-swing)
        joints[leg+1]=Quaternion((1,0,0),stride*max(0.,sign*cos(phase))*.98)
        joints[leg+2]=Quaternion((1,0,0),swing*.62)
    pose=[]
    for i,(p,q) in enumerate(rest):
        parent=parents[i]
        if parent is None:pose.append((p.copy(),Quaternion()));continue
        base,rot=pose[parent]
        pose.append((base+rot @ (p-rest[parent][0]),rot @ joints.get(i,Quaternion())))
    floor=min(pose[i][0].z for i in (58,59,60,63,64,65))
    for i in range(1,len(pose)):pose[i][0].z+=.009-floor
    return pose


def seated(rest,t,take):
    """Bake the detached IK wrists/ankles explicitly, including finger chains."""
    pulse=.5-.5*cos(2*pi*t)
    motion=0. if not take else (pulse if take==1 else 1.-pulse)
    pose=[(p.copy(),q.copy()) for p,q in rest]
    hip=rest[35][0]
    delta=Vector((0,0,.465-hip.z))
    for i in range(1,len(pose)):pose[i][0][:]=rest[i][0]+delta
    def point(src,end,at,aim):
        rot=(rest[end][0]-rest[src][0]).rotation_difference(Vector(aim))
        pose[src]=(at,rot)
        return at+rot @ (rest[end][0]-rest[src][0])
    for sign,thigh,ankle,arm,wrist in ((1,50,32,43,6),(-1,53,87,47,61)):
        knee=point(thigh,thigh+1,pose[thigh][0],(.04*sign,-.385,.006))
        boot=point(thigh+1,thigh+2,knee,(.012*sign,-.09,-.38))
        offset=boot-rest[ankle][0]
        for i in (ankle,ankle+1,ankle+2):pose[i]=(rest[i][0]+offset,Quaternion())
        elbow=point(arm,arm+1,pose[arm][0],(.036*sign,-.185,-.22))
        target=Vector((sign*(.214-.178*motion),-.424,.91+.014*motion))
        grip=point(arm+1,arm+2,elbow,target-elbow)
        twist=(rest[wrist+2][0]-rest[wrist][0]).rotation_difference(Vector((-.025*sign,-.075,.15)))
        for i in range(wrist,wrist+25):
            pose[i]=(grip+twist @ (rest[i][0]-rest[wrist][0]),twist)
    pose[40]=(pose[40][0],Quaternion((0,0,1),.22+.045*sin(2*pi*t)) @ Quaternion((1,0,0),-.09+.06*motion))
    return pose
