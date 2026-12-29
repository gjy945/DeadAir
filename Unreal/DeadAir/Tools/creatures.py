"""Bind the licensed characters in metres, retaining skin, UVs and source motion.

Interchange skips scale on non-joint ancestors of these rigs. Bake the evaluated
pose, rebuild joints with orthogonal axes, then transfer the original animation
in world space. The three takes share one time line to avoid skeleton remapping.
"""
from math import pi, cos, sin, sqrt, floor
from pathlib import Path
import hashlib
import json
import bpy
from mathutils import Matrix, Vector, Quaternion
from hound import stride as hound_stride
from motor import pursuit
import footlight
import ward
import culvert
import submerged

TAKES = ((0, 90), (93, 123), (126, 156))  # idle, walk, pursuit @ 30 Hz


def wire_stride(pose, rest, phase, fast):
    # The wire asset has idle only. Solve two bones against each planted foot.
    # During stance the foot moves back by exactly the distance travelled.
    angle=phase*2*pi
    pelvis=Vector((.052*sin(angle),0,-.025-.037*cos(2*angle)))
    lean=Quaternion((1,0,0), .16 if fast else .035)
    twist=Quaternion((0,0,1),.105*cos(angle))
    pivot=pose[1][0]
    for i,(head,q) in enumerate(pose):
        if i and not (2<=i<=9 or i>=67):
            pose[i]=pivot+pelvis+lean @ twist @ (head-pivot), lean @ twist @ q
    for index,offset in ((2,0.),(6,.5)):
        t=(phase+offset)%1.
        # Shorter stance and more knee flexion while running.
        contact=.39 if fast else .5
        stride=2.68 if fast else 1.54
        if t<=contact:
            travel=(t-contact*.5)*stride
            lift=0.
        else:
            u=(t-contact)/(1.-contact)
            travel=contact*stride*(.5-u*u*(3-2*u))
            lift=(.30 if fast else .16)*sin(pi*u)**2
        a,b,c=[rest[j][0] for j in range(index,index+3)]
        hip=a+pelvis
        foot=c+Vector((0,travel,lift))
        axis=(foot-hip).normalized()
        bend=Vector((.14 if offset==0 else -.14,-1,0))
        bend=(bend-axis*bend.dot(axis)).normalized()
        upper,lower=(b-a).length,(c-b).length
        span=min((foot-hip).length,upper+lower-.0001)
        along=(upper*upper-lower*lower+span*span)/(2*span)
        knee=hip+axis*along+bend*sqrt(max(0,upper*upper-along*along))
        pose[index]=hip,(b-a).rotation_difference(knee-hip)
        pose[index+1]=knee,(c-b).rotation_difference(foot-knee)
        for j in range(index+2,index+4):
            pose[j]=rest[j][0]+foot-c,Quaternion()


def character(source, name, height, public, out):
    path=public/"cast"/(source+".glb")
    credits=json.loads((public/"cast/credits.txt").read_text(encoding="utf8"))
    if source=="tiny":
        path=public/"deep/tiny.glb"
        cert=json.loads((path.parent/"sources.json").read_text())[path.name]
        cert=dict(cert,page=cert["source"])
    elif source=="rat":
        path=public/"sewer/rat.glb"
        record=json.loads((path.parent/"sources.json").read_text(encoding="utf8"))[path.name]
        assert record["license"]=="CC-BY-4.0"
        cert=dict(record,page=record["source"],license="CC BY 4.0")
    else:
        cert=credits[source]
    extras={}
    digest=hashlib.sha256(path.read_bytes()).hexdigest()
    assert cert["license"]=="CC BY 4.0" and digest==cert["sha256"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Mixed-scale IK helpers on the seated suit have no reliable guessed rest pose.
    bpy.ops.import_scene.gltf(filepath=str(path),guess_original_bind_pose=source!="suit")
    scene=bpy.context.scene
    scene.frame_set(0)
    old=next(o for o in scene.objects if o.type=="ARMATURE")
    parts=[o for o in scene.objects if o.type=="MESH" and o.vertex_groups]
    hound=source=="hound"
    bones=list(old.pose.bones)
    ids={b.name:i for i,b in enumerate(bones)}
    parents=[ids[b.parent.name] if b.parent else None for b in bones]
    if source=="tiny":
        assert len(bones)==34 and len(parts)==4 and bones[19].name.endswith("RightHand_019")
    elif source=="drowned":
        assert len(bones)==79 and bones[6].name.endswith("Head_06") and len(parts)==1
        # The FBX facial shape targets in this conversion use centimetres on a
        # decimetre armature. Retain the weighted jaw, discard the broken morphs.
        parts[0].shape_key_clear()
        actions=[bpy.data.actions["Armature|"+take+"_"+old.name] for take in ("Idle","Crawl","Death")]
        scene.frame_set(0)
    elif source=="limbs":
        assert len(bones)==100 and len(parts)==1
        assert [bones[i].name for i in (35,53,74)]==["Head_30","Hand.R_69","Hand.L_90"]
    elif source=="burnt":
        assert len(bones)==138 and len(parts)==4 and bones[64].name=="head_zombie_maleskel"
    elif source=="duller":
        assert len(bones)==69 and len(parts)==1 and bones[63].name=="head_062"
    elif source=="rat":
        assert len(bones)==54 and len(parts)==1 and bones[38].name=="Head_031"
        assert [bones[i].name for i in (7,12,17,22)]==["FrontUpLeg.R_06","BackUpLeg.R_09","FrontUpLeg.L_013","BackUpLeg.L_017"]
    elif source=="stage":
        footlight.costume(public,credits,scene,parts,bones,extras)
    elif source=="suit":
        assert len(bones)==90 and len(parts)==14 and bones[87].name=="leg3.R_066"
    elif source=="grin":
        assert len(bones)==66 and len(parts)==2 and bones[6].name.endswith("Head_06")
        assert [bones[i].name.split(":")[-1] for i in (9,33,56,61)]==["LeftArm_09","RightArm_033","LeftUpLeg_056","RightUpLeg_00"]
    elif hound:
        assert len(bones)==67 and bones[7].name=="Head_11" and len(parts)==2
        assert [bones[i].name for i in (17,31,46,55)]==["Upper Arm.L_24","Upper Arm.R_38","Thigh.L_54","Thigh.R_63"]
    else:
        assert len(bones)==69 and bones[1].name in ("CATRigHub001_01","hips_01")
    dg=bpy.context.evaluated_depsgraph_get()
    # Evaluate and join the skin and its separate weighted hair cards in a
    # shared bind pose. Preserve material slots and map weights by group name.
    bpy.ops.object.select_all(action="DESELECT")
    bodies=[]
    for part in parts:
        geometry=bpy.data.meshes.new_from_object(part.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
        geometry.transform(part.matrix_world)
        obj=bpy.data.objects.new(name,geometry)
        scene.collection.objects.link(obj)
        for group in part.vertex_groups:
            obj.vertex_groups.new(name=group.name)
        if source=="stage" and not part.vertex_groups:
            footlight.bind_costume(obj,part,bones)
        obj.select_set(True)
        bodies.append(obj)
    body=bodies[0]
    bpy.context.view_layer.objects.active=body
    if len(bodies)>1: bpy.ops.object.join()
    mesh=body.data
    if source=="grin":
        # Provide local UVs for the scanned coating. The original rig has
        # uniform colour and no UV channels.
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(island_margin=.005)
        bpy.ops.object.mode_set(mode="OBJECT")
    low=min(v.co.z for v in mesh.vertices)
    scale=height/(max(v.co.z for v in mesh.vertices)-low)
    origin=old.matrix_world @ bones[35 if source=="suit" else 1].head
    if hound: origin.y=-.18
    if source=="limbs":origin.y=4.0
    if source=="drowned":origin.y=60.
    origin.z=low
    mesh.transform(Matrix.Scale(scale,4) @ Matrix.Translation(-origin))
    mesh.update()
    assert all(v.groups for v in mesh.vertices)
    for mat in mesh.materials:
        for node in mat.node_tree.nodes:
            if node.type=="BSDF_PRINCIPLED":
                node.inputs["Emission Strength"].default_value=.035
                node.inputs["Metallic"].default_value=0.
    base=[(old.matrix_world @ b.matrix).to_quaternion() for b in bones]

    def sample(time):
        scene.frame_set(floor(time),subframe=time-floor(time))
        return [((old.matrix_world @ b.head-origin)*scale,
                 (old.matrix_world @ b.matrix).to_quaternion() @ base[i].inverted())
                for i,b in enumerate(bones)]

    rest=sample(0)
    rig=bpy.data.objects.new("Armature",bpy.data.armatures.new(name+"Skeleton"))
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode="EDIT")
    edits=[]
    for i,b in enumerate(bones):
        joint=rig.data.edit_bones.new(b.name)
        joint.head=rest[i][0]
        joint.tail=joint.head+Vector((0,.04,0))
        if parents[i] is not None:
            joint.parent=edits[parents[i]]
        edits.append(joint)
    bpy.ops.object.mode_set(mode="OBJECT")
    body.parent=rig
    body.modifiers.new("Skin","ARMATURE").object=rig
    new=[rig.pose.bones[b.name] for b in bones]
    prev=[Quaternion() for _ in bones]
    takes=TAKES+((159,189),) if source in ("limbs","drowned") else TAKES
    for take,(first,last) in enumerate(takes):
        for frame in range(first,last+1):
            t=(frame-first)/(last-first)
            if source=="tiny":
                pose=submerged.stroke(rest,parents,t,take,sample)
            elif source=="drowned":
                # Keep the whole slow crawl in the middle take. Its playback rate,
                # not frame dropping, sets the pace. The last take recoils on release.
                action=actions[0 if not take else 2 if take==3 else 1]
                old.animation_data.action=action
                phase=t if take!=2 else (.71+.24*sin(pi*t))
                pose=sample(phase*action.frame_range.y)
                if take:
                    # Crawl and recoil were authored on a different contact plane.
                    dz=(128 if take!=3 else 126)*scale
                    pose=[(p+Vector((0,-131*scale,dz)),q) for p,q in pose]
            elif source=="limbs":
                pose=ward.perform(rest,t,take,sample)
            elif source=="burnt":
                # CatBYTE's 22-frame lunge stays in place. Close the cycle
                # at the planted foot, retaining the head and shoulder swing.
                pose=sample(1.0001+21.9998*t)
                if t>.91:
                    w=(t-.91)/.09
                    pose=[(p.lerp(a,w),q.slerp(b,w)) for (p,q),(a,b) in zip(pose,rest)]
                if take!=2:
                    # A half-buried figure barely heaves until it sees someone.
                    blend=.72 if take else .08
                    pose=[(a.lerp(p,blend),b.slerp(q,blend)) for (p,q),(a,b) in zip(pose,rest)]
            elif source=="duller":
                # The source take contains a jump, fall and recovery as well
                # as two translating gait cycles. Keep the sway; the swept
                # capsule supplies the forward travel, never the hip track.
                start,span=((12,48),(703,24),(550,14))[take]
                pose=sample(start+span*t)
                if take:
                    travel=pose[1][0].y
                    for point,_ in pose:point.y-=travel
                if t>.87:
                    initial=sample(start)
                    if take:
                        travel=initial[1][0].y
                        for point,_ in initial:point.y-=travel
                    w=(t-.87)/.13
                    pose=[(p.lerp(a,w),q.slerp(b,w)) for (p,q),(a,b) in zip(pose,initial)]
            elif source=="rat":
                pose=culvert.scurry(rest,t,take,sample)
            elif source=="stage":
                pose=footlight.performance(rest,parents,t,take)
            elif source=="suit":
                pose=footlight.seated(rest,t,take)
            elif source=="grin":
                pose=pursuit(rest,parents,t,take)
            elif hound:
                pose=hound_stride(rest,t,take==2) if take else sample(1+58*t)
                if not take and t>.91:
                    pose=[(p.lerp(a,(t-.91)/.09),q.slerp(b,(t-.91)/.09))
                          for (p,q),(a,b) in zip(pose,rest)]
            elif source=="wire":
                pose=sample(t*80)
                if take:
                    wire_stride(pose,rest,t,take==2)
            elif not take:
                pose=sample(44*t)
                if t>.9:
                    pose=[(p.lerp(a,(t-.9)*10),q.slerp(b,(t-.9)*10))
                          for (p,q),(a,b) in zip(pose,rest)]
            else:
                # Store includes actual walk and sprint cycles. Start each on
                # left-foot contact, not on the airborne transition frame.
                pose=sample(48+24*t if take==1 else 147+((3+24*t)%24))
            for i,b in enumerate(new):
                p,q=pose[i]
                parent=parents[i]
                if parent is not None:
                    head,rot=pose[parent]
                    p=rot.inverted() @ (p-head)+rest[parent][0]
                    q=rot.inverted() @ q
                if q.dot(prev[i])<0:
                    q.negate()
                prev[i]=q
                b.location=p-rest[i][0]
                b.rotation_quaternion=q
                b.keyframe_insert("location",frame=frame)
                b.keyframe_insert("rotation_quaternion",frame=frame)
    # ACTIVE_ACTIONS merges duplicate bone names across rigs even with
    # use_selection. Remove source actions *before* glTF gathers channels.
    for obj in list(scene.objects):
        if obj not in (body,rig):
            bpy.data.objects.remove(obj,do_unlink=True)
    for action in list(bpy.data.actions):
        if action!=rig.animation_data.action:
            bpy.data.actions.remove(action,do_unlink=True)
    scene.render.fps=30
    scene.frame_start,scene.frame_end=0,takes[-1][-1]
    scene.frame_set(0)
    bpy.ops.object.select_all(action="DESELECT")
    body.select_set(True)
    rig.select_set(True)
    target=out/(name+".glb")
    bpy.ops.export_scene.gltf(filepath=str(target),export_format="GLB",use_selection=True,
                              export_animation_mode="ACTIVE_ACTIONS",export_anim_single_armature=False,export_frame_range=True,
                              export_force_sampling=True,export_optimize_animation_size=False)
    return dict(file=target.name, original=digest, key=source, source=cert["page"], license=cert["license"],
                author=cert["author"], height=height, joints=len(bones), triangles=len(mesh.loop_triangles),**extras)


def prepare_cast(public,out):
    return {name:character(source,name,height,public,out)
            for source,name,height in (("wire","Wire",2.11),("store","Keeper",2.06),("hound","Hound",1.09),("grin","Passenger",2.39),
                                             ("stage","Understudy",1.91),("suit","Spectator",1.76),("limbs","Clump",1.16),("rat","Whisker",.225),("duller","Duller",1.93),("burnt","SandSpirit",2.14),("drowned","Castaway",.88),("tiny","Spearfisher",2.44))}
