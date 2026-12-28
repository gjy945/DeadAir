"""Separate moving parts without changing the scanned cockpit's common frame."""
import hashlib
import bpy
from mathutils import Matrix, Vector, Quaternion
from math import sin, cos, pi

CAR_PAGE="https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept"
CAR_DIGEST="c272098089d78c5cd9fd9f24ff50ee8acf8d932c55f2d55fc10adb6c8998966b"

def bake(path,out,groups,split=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    meshes=[m for m in bpy.context.scene.objects if m.type=="MESH"]
    if split:meshes=split(meshes)
    result={}
    for name,accept,pivot in groups:
        source=[m for m in meshes if accept(m.name)]
        assert source,name
        bpy.ops.object.select_all(action="DESELECT")
        for ob in source:
            data=ob.data.copy()
            data.transform(Matrix.Translation(-Vector(pivot)) @ ob.matrix_world)
            obj=bpy.data.objects.new(name,data)
            bpy.context.scene.collection.objects.link(obj)
            obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        if len(source)>1: bpy.ops.object.join()
        obj.name=obj.data.name=name
        # The display is animated in engine. Do not burn a fixed speed
        # or a logo into the driver's instrument cluster.
        for material in obj.data.materials:
            if not material or not material.use_nodes: continue
            for node in material.node_tree.nodes:
                if node.type!="BSDF_PRINCIPLED":continue
                if material.name=="Dashboard": node.inputs["Emission Strength"].default_value=.045
                if "Carmine" in material.name:
                    node.inputs["Base Color"].default_value=(.041,.038,.034,1)
                    node.inputs["Roughness"].default_value=.58
                if material.name in ("Material_2","Hardware","Interior 1"):
                    node.inputs["Roughness"].default_value=.48
        file=out/(name+".glb")
        bpy.ops.export_scene.gltf(filepath=str(file),export_format="GLB",use_selection=True,
            export_image_format="AUTO",export_animations=False)
        result[name]=dict(file=file.name,pivot=list(pivot),meters=list(obj.dimensions),
            triangles=len(obj.data.loop_triangles),members=[m.name for m in source])
    return result

def cabin(public,out):
    car=public/"vehicles/night-car.glb"
    assert hashlib.sha256(car.read_bytes()).hexdigest()==CAR_DIGEST
    wheel=lambda n:n.startswith("InteriorSteeringWheel")
    wiper=lambda n:n=="BodyWindshieldWipers"
    glass=lambda n:n=="BodyWindshield"
    def body(n):
        return not (wheel(n) or wiper(n) or glass(n) or n in ("License Plate","InteriorSteeringEmblem"))
    items=bake(car,out,[("Coach",body,(0,0,0)),("ScreenGlass",glass,(0,0,0)),
                        ("Steering",wheel,(0,-.944,.65)),("Wiper",wiper,(.651,-1.427,.88))])
    for rec in items.values():
        rec.update(source=CAR_PAGE,license="CC BY 4.0",original=CAR_DIGEST)
    return items

def pursuit(rest,parents,t,mode):
    # The source is in a T-pose. Rotate each limb around its own joint and
    # propagate through all knuckles. No scaling of the wrists or the jaw.
    phase=2*pi*t
    stride=(.05,.47,.93)[mode]
    tilt=(.11,.26,.57)[mode]
    movement=sin(phase)
    rotations={
        1:Quaternion((0,0,1),.06*movement),2:Quaternion((1,0,0),tilt*.58),
        4:Quaternion((1,0,0),tilt*.42),5:Quaternion((1,0,0),-tilt*.64),
        6:Quaternion((0,1,0),.19+.09*sin(phase-.62)),
    }
    for side,arm,leg in ((1,9,56),(-1,33,61)):
        swing=side*sin(phase+.22)
        rotations[arm]=Quaternion((1,0,0),-tilt-.25+stride*swing) @ Quaternion((0,1,0),side*1.21)
        rotations[arm+1]=Quaternion((1,0,0),-.42-stride*.54*max(0.,swing))
        rotations[leg]=Quaternion((1,0,0),-tilt*.25+stride*side*movement)
        rotations[leg+1]=Quaternion((1,0,0),.18+stride*max(0.,side*cos(phase))*.91)
        rotations[leg+2]=Quaternion((1,0,0),-stride*side*movement*.64)
    pose=[]
    for i,(p,_) in enumerate(rest):
        parent=parents[i]
        if parent is None:
            pose.append((p.copy(),Quaternion()))
            continue
        head,rot=pose[parent]
        pos=head+rot @ (p-rest[parent][0])
        pose.append((pos,rot @ rotations.get(i,Quaternion())))
    bottom=min(pose[j][0].z for j in (58,59,60,63,64,65))
    for i in range(1,len(pose)):
        pose[i][0].z+=.034-bottom
    return pose
