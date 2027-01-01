"""Rebuild the CC0 L048 hull and two oars with Blender's Python.

Run in a fresh Blender process. The original launch remains available to
other chapters. Keep authored normals and UVs and bake around each rowlock.
"""
from pathlib import Path
import hashlib
import json
import bpy
from mathutils import Matrix, Vector

unit=Path(__file__).resolve().parents[1]
root=unit.parents[1]
source=unit/'SourceAssets/coast/rowboat.glb'
original=json.loads(source.with_name('sources.json').read_text())['rowboat.glb']
target=unit/'Scans/Shallows'
catalog=target/'sources.json'
book=json.loads(catalog.read_text())
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert digest(source)==original['sha256'] and original['license']=='CC0-1.0'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(source))
parts=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert len(parts)==3
hull=next(o for o in parts if not o.name.startswith('oar_'))
box=[hull.matrix_world@Vector(v) for v in hull.bound_box]
origin=(box[0]+box[6])*.5
origin.z=min(v.z for v in box)
for obj in parts:
    name,member,tris=('LaunchHull','rowboat',4744) if obj==hull else {
        'oar_L_mesh':('PortOar','oar_L_mesh',300),
        'oar_R_mesh':('StarboardOar','oar_R_mesh',300)}[obj.name]
    pivot=origin if obj==hull else obj.parent.matrix_world.translation.copy()
    mesh=obj.data
    assert mesh.uv_layers and len(mesh.loop_triangles)==tris
    mesh.transform(Matrix.Translation(-pivot)@obj.matrix_world)
    obj.parent=None
    obj.matrix_world=Matrix.Identity(4)
    obj.name=mesh.name=name
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active=obj
    bpy.context.view_layer.update()
    out=target/(name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(out),export_format='GLB',use_selection=True,
        export_materials='NONE',export_texcoords=True,export_normals=True,export_animations=False)
    raw=out.read_bytes()
    assert b'TEXCOORD_0' in raw and b'NORMAL' in raw
    book[out.name]=dict(source=original['source'],license=original['license'],original=source.relative_to(root).as_posix(),
        originalSha256=digest(source),member=member,triangles=tris,sha256=digest(out),size=len(raw),
        rowlockCm=[round(x*100,3) for x in pivot-origin])
    print(name,book[out.name]['rowlockCm'],[round(x,3) for x in obj.dimensions])
catalog.write_text(json.dumps(book,ensure_ascii=False,indent=2)+'\n')
