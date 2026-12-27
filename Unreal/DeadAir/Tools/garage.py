"""Reassemble Tevy's four-storey car park. Spatial and texture units stay in metres."""
import bmesh
import bpy
from mathutils import Matrix, Vector


def floors(path, out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    source = {ob.name: ob for ob in bpy.context.scene.objects if ob.type == "MESH"}
    records = {}

    def export(key, objects, lo=None, hi=None, pivot=(0., 0., 0.)):
        bpy.ops.object.select_all(action="DESELECT")
        parts = []
        for name in objects:
            original = source[name]
            data = original.data.copy()
            data.transform(Matrix.Translation(-Vector(pivot)) @ original.matrix_world)
            if lo is not None or hi is not None:
                bm = bmesh.new()
                bm.from_mesh(data)
                for height, keep_above in ((lo, True), (hi, False)):
                    if height is not None:
                        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:],
                            plane_co=(0, 0, height), plane_no=(0, 0, 1), dist=.00001,
                            clear_inner=keep_above, clear_outer=not keep_above)
                bm.to_mesh(data)
                bm.free()
            ob = bpy.data.objects.new(key + "_part", data)
            bpy.context.scene.collection.objects.link(ob)
            ob.select_set(True)
            parts.append(ob)
        bpy.context.view_layer.objects.active = parts[0]
        if len(parts) > 1:
            bpy.ops.object.join()
        mesh = parts[0]
        mesh.name = mesh.data.name = key
        mesh.data.update()
        assert len(mesh.data.uv_layers) and len(mesh.data.polygons)
        target = out / (key + ".glb")
        bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", use_selection=True,
                                  export_image_format="AUTO", export_animations=False)
        records[key] = dict(file=target.name, triangles=len(mesh.data.loop_triangles),
                            meters=list(mesh.dimensions), pivot=[pivot[0], -pivot[1], pivot[2]])
        bpy.data.objects.remove(mesh, do_unlink=True)

    # Keep the roof termination and the slightly raised ground-floor apron.
    # Cut inside matching ramp spans, away from the slab edges and kerbs.
    shell = ("car_park", "car_park_lit")
    export("DeckBase", shell, hi=6.46)
    export("DeckSpan", shell, lo=3.46, hi=6.46)
    export("DeckTop", shell, lo=6.46)
    for name, arm in (("EntryArm", "barrier_arm_in_boom"), ("ExitArm", "barrier_arm_out_boom")):
        export(name, [arm], pivot=source[arm].parent.matrix_world.translation)
    return records


def sedan(path, out):
    """Retain all four tyre meshes. Export each axle side once at its hub."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    meshes=[ob for ob in bpy.context.scene.objects if ob.type=="MESH"]
    wheels={side:next(ob for ob in meshes if ob.name=="wheel_"+side+"_mesh")
            for side in ("FL","FR","RL","RR")}
    records={}
    def bake(key,parts,pivot):
        bpy.ops.object.select_all(action="DESELECT")
        for ob in parts:
            ob.data=ob.data.copy()
            ob.data.transform(Matrix.Translation(-pivot) @ ob.matrix_world)
            ob.parent=None
            ob.matrix_world=Matrix.Identity(4)
            ob.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        if len(parts)>1: bpy.ops.object.join()
        ob=parts[0]
        ob.data.update()
        ob.name=ob.data.name=key
        target=out/(key+".glb")
        bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB",use_selection=True,
                                  export_image_format="AUTO",export_animations=False)
        records[key]=dict(file=target.name,triangles=len(ob.data.loop_triangles),
                          meters=list(ob.dimensions),pivot=[pivot.x,-pivot.y,pivot.z])

    def bounds(objects):
        pts=[ob.matrix_world @ v.co for ob in objects for v in ob.data.vertices]
        return [Vector(fn(pt[i] for pt in pts) for i in range(3)) for fn in (min,max)]
    lo,hi=bounds(meshes)
    origin=(hi+lo)*.5
    origin.z=lo.z
    centers={}
    for side,ob in wheels.items():
        wlo,whi=bounds([ob])
        centers[side]=(whi+wlo)*.5
        assert abs((whi-wlo).z-.668)<.001
    # Calipers and steering gear stay on the chassis. Each hub rotates around
    # its own local X axis, including on the sloping transfer between floors.
    for key,side in (("RimLeft","FL"),("RimRight","FR")):
        bake(key,[wheels[side]],centers[side])
    bake("Sedan",[ob for ob in meshes if ob not in wheels.values()],origin)
    records["Sedan"]["hubs"]=[[round(v*100,3) for v in (p.x-origin.x,origin.y-p.y,p.z-origin.z)]
                              for p in centers.values()]
    return records
