"""Transfer the licensed right arm and the physical inspection lamp at full scale."""
import bpy
import bmesh
from math import pi
from mathutils import Matrix,Vector,Quaternion
import hashlib
import json


def equipment(public,out):
    source=public/"cast/arms.glb"
    cert=json.loads((public/"cast/credits.txt").read_text(encoding="utf8"))["arms"]
    assert hashlib.sha256(source.read_bytes()).hexdigest()==cert["sha256"]
    assert cert["license"]=="CC BY 4.0"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
    scene=bpy.context.scene
    rig=next(obj for obj in scene.objects if obj.type=="ARMATURE")
    skin=next(obj for obj in scene.objects if obj.type=="MESH" and obj.vertex_groups)
    # Same finger joint rotations and grip coordinates as the project's castArm.
    fingers=[b for b in rig.pose.bones if b.name.startswith(("R_point","R_middle","R_ring","R_pink")) and b.name.split("_")[1][-1]!="4"]
    axes=[(rig.matrix_world @ b.matrix).to_quaternion().inverted() @ Vector((0,0,1)) for b in fingers]
    for b,axis in zip(fingers,axes):
        b.rotation_quaternion=b.rotation_quaternion @ Quaternion(axis,.43)
    dg=bpy.context.evaluated_depsgraph_get()
    mesh=bpy.data.meshes.new_from_object(skin.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
    mesh.transform(skin.matrix_world)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x>=0],context="VERTS")
    bm.to_mesh(mesh)
    bm.free()
    mesh.transform(Matrix.Translation((.007,-.019,-.024)) @ Matrix.Rotation(.41,4,'X')
                   @ Matrix.Rotation(pi,4,'Z') @ Matrix.Scale(.0092,4)
                   @ Matrix.Translation((14.3,24.5,3.9)))
    mesh.update()
    arm=bpy.data.objects.new("Glove",mesh)
    scene.collection.objects.link(arm)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active=arm
    bpy.ops.export_scene.gltf(filepath=str(out/"Glove.glb"),export_format="GLB",use_selection=True,export_animations=False)
    glove=dict(source=cert["page"],file="Glove.glb",original=cert["sha256"],triangles=len(mesh.loop_triangles))
    lamp=public/"models/vintage_flashlight.glb"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(lamp))
    torch=next(o for o in bpy.context.scene.objects if o.type=="MESH")
    bpy.context.view_layer.objects.active=torch
    bpy.ops.object.select_all(action="DESELECT")
    torch.select_set(True)
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    torch.name=torch.data.name="Inspection"
    # Retain the separate transparent glass material and the original handle pivot.
    ref={}
    for n in torch.data.materials[0].node_tree.nodes:
        if n.type!="TEX_IMAGE":continue
        k="nor_gl" if "nor_gl" in n.image.name else "arm" if "metal" in n.image.name else "diff"
        path=public/"tex/instrument"/("vintage_flashlight_"+k+"_4k.jpg")
        ref[path.name]=hashlib.sha256(path.read_bytes()).hexdigest()
        n.image=bpy.data.images.load(str(path))
        if k!="diff":n.image.colorspace_settings.name="Non-Color"
    assert len(ref)==3
    bpy.ops.export_scene.gltf(filepath=str(out/"Inspection.glb"),export_format="GLB",use_selection=True,export_animations=False)
    return {"Glove":glove,"Inspection":dict(source="https://polyhaven.com/a/vintage_flashlight",
            file="Inspection.glb",original=hashlib.sha256(lamp.read_bytes()).hexdigest(),maps=ref)}
