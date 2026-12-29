"""Level 7. Retain the two artists' UVs, full resolution geometry and scans."""
import hashlib
import json
import bpy
import numpy as np
from math import cos,pi,sin
from mathutils import Vector,Quaternion
from littoral import export

SCENERY={"BellCab":"submersible","Bow":"shipwreck-bow","LavaReef":"reef-rocks",
         "Sounder":"steam-pipe-run","LeadReel":"hose-reel","GasFloat":"steel-drum-yellow",
         "SeaArch":"cave-entrance","Harpoon":"spear"}

def shaft(objects):
    # The spear was digitised in millimetres. Preserve both meshes and the patina.
    for o in objects:
        w=o.matrix_world.copy()
        w.translation*=.00252
        for i in range(3):w.col[i].xyz*=.00252
        o.matrix_world=w
    bpy.context.view_layer.update()

def transfer(mesh,manifest,public,out):
    for key,stem in SCENERY.items():
        mesh(key,stem,"deep","submerged",clean=shaft if key=="Harpoon" else None)
    import soundings
    for name in ("OceanFloor","HighWater"):
        manifest["geometry"][name]=export(out,name,name=="HighWater",soundings)
    manifest["cast"]["Agnathan"]=lamprey(public,out)

def stroke(rest,parents,t,take,sample):
    # Remove the supplied walk's root translation. Keep the shoulder, hand
    # and jaw motion, roll the trunk into the water and kick from the hips.
    wave=sin(t*2*pi)
    pose=sample(12.+(7.+take)*wave)
    start=pose[1][0].copy()
    basis=Quaternion((1,0,0),(.29,.86,1.14)[take]+.045*wave)
    pose=[(rest[1][0]+basis@(p-start),basis@q) for p,q in pose]
    def swing(idx,axis,angle):
        joint=pose[idx][0]
        rot=Quaternion(axis,angle)
        active={idx}
        for i,(p,q) in enumerate(pose):
            if parents[i] in active:active.add(i)
            if i in active:pose[i]=(joint+rot@(p-joint),rot@q)
    swing(5,(1,0,0),-(.21,.56,.81)[take])
    for side,hip,arm in ((1,24,9),(-1,28,17)):
        swing(hip,(1,0,0),side*wave*(.16,.39,.6)[take])
        swing(hip+1,(1,0,0),.21*(1.-side*wave))
        swing(arm,(1,0,0),-.49-.42*side*cos(t*2*pi)-(.81 if take==2 and side<0 else 0.))
    return pose

def lamprey(public,out):
    # The bent, preserved specimen has no skeleton. Fit a 24-link centreline
    # through the actual cross-sections, keeping the mouth at the origin.
    key="Agnathan"
    path=public/"deep/lamprey.glb"
    record=json.loads((path.parent/"sources.json").read_text())[path.name]
    assert record["license"]=="CC BY 4.0" and hashlib.sha256(path.read_bytes()).hexdigest()==record["sha256"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    scene=bpy.context.scene
    bpy.ops.object.select_all(action="DESELECT")
    parts=[a for a in scene.objects if a.type=="MESH"]
    for part in parts:
        world=part.matrix_world.copy()
        part.parent=None
        part.matrix_world=world
        part.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    body=bpy.context.active_object
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    body.name=body.data.name=key
    verts=body.data.vertices
    pts=np.empty(len(verts)*3,dtype=np.float32)
    verts.foreach_get("co",pts)
    pts.shape=(-1,3)
    # Blender +Y faces the mouth. The texture follows the original specimen.
    pts[:,1]-=pts[:,1].max()
    pts[:,0]-=pts[pts[:,1]>-.014,0].mean()
    pts[:,2]-=pts[:,2].min()
    pts[:]*=32./-pts[:,1].min()
    verts.foreach_set("co",pts.ravel())
    body.data.update()
    height=float(pts[:,2].max())
    count=24
    step=32./count
    spine=[]
    for i in range(count+1):
        mid=pts[np.abs(pts[:,1]+step*i)<step*.55].mean(0)
        spine.append(Vector((mid[0],-step*i,mid[2])))
    rig=bpy.data.objects.new("Armature",bpy.data.armatures.new(key+"Skeleton"))
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode="EDIT")
    joints=[]
    for i in range(count):
        b=rig.data.edit_bones.new(f"Ray_{i:02d}")
        b.head,b.tail=spine[i:i+2]
        if i:b.parent=joints[-1];b.use_connect=True
        joints.append(b)
    bpy.ops.object.mode_set(mode="OBJECT")
    groups=[body.vertex_groups.new(name=b.name) for b in rig.pose.bones]
    for i,x in enumerate(np.clip(-pts[:,1]/step-.5,0.,count-1)):
        j=int(x)
        groups[j].add([i],1.-(x-j),"REPLACE")
        if x>j:groups[j+1].add([i],x-j,"REPLACE")
    body.parent=rig
    body.modifiers.new("Lateral line","ARMATURE").object=rig
    # Difference of successive target tangents keeps the tip amplitude finite.
    for frame in range(157):
        phase=frame/156*4*pi
        prev=0.
        for i,b in enumerate(rig.pose.bones):
            w=i/(count-1)
            alpha=(.04+.58*w)*sin(9.2*w-phase)
            axis=b.bone.matrix_local.to_quaternion().inverted()@Vector((0,0,1))
            b.rotation_quaternion=Quaternion(axis,alpha-prev)
            prev=alpha
            b.keyframe_insert("rotation_quaternion",frame=frame)
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    rig.select_set(True)
    scene.render.fps=30
    scene.frame_start,scene.frame_end=0,156
    scene.frame_set(0)
    target=out/(key+".glb")
    bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",use_selection=True,
                              export_animation_mode="ACTIVE_ACTIONS",export_anim_single_armature=False,
                              export_frame_range=True,export_force_sampling=True,export_optimize_animation_size=False)
    return dict(file=target.name,original=record["sha256"],source=record["source"],key="lamprey",
                license=record["license"],author=record["author"],height=height,
                joints=count,triangles=len(body.data.loop_triangles),mouthZ=spine[0].z)
