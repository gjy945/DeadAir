"""Prepare original licensed assets for UE Interchange, without resizing maps."""
from pathlib import Path
import hashlib
import json
import os
import subprocess
import bpy
from mathutils import Vector

project = Path(__file__).resolve().parents[1]
root = project.parents[1]
public = root / "public"
out = project / "Saved/Transfer"
out.mkdir(parents=True, exist_ok=True)
credits = (root / "CREDITS.md").read_text(encoding="utf8")
trim = public / "tex/trim"
sources = json.loads((trim / "sources.json").read_text(encoding="utf8"))
manifest = {"surfaces": {}, "models": {}, "sounds": {}}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def material(key, source, tint):
    record = sources[source]
    assert record["license"] == "CC0-1.0"
    maps = {}
    for file, expected in record["files"].items():
        path = trim / file
        assert digest(path) == expected, file
        semantic = path.stem.split("_")[-1].lower()
        maps[semantic] = file
    manifest["surfaces"][key] = dict(tint=tint, source=record["source"], maps=maps)


def mesh(key, name):
    path = public / "models" / (name + ".glb")
    url = "https://polyhaven.com/a/" + name
    assert url in credits, url
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects = [ob for ob in bpy.context.scene.objects if ob.type == "MESH"]
    assert objects
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    ob = bpy.context.active_object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # One pivot per complete prop, at centre of underside. Keep all material slots.
    bounds = [Vector(v) for v in ob.bound_box]
    center = sum(bounds, Vector()) / len(bounds)
    center.z = min(v.z for v in bounds)
    for v in ob.data.vertices:
        v.co -= center
    ob.data.update()
    ob.name = ob.data.name = key
    target = out / (key + ".glb")
    bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", use_selection=True,
                              export_image_format="AUTO", export_animations=False)
    manifest["models"][key] = dict(source=url, original=digest(path), file=target.name,
                                    triangles=len(ob.data.loop_triangles), meters=list(ob.dimensions))


material("Paper", "Wallpaper6", [.85, .68, .29])
material("Felt", "Carpet016", [.62, .48, .27])
material("Ceiling", "OfficeCeiling001", [.91, .79, .50])
material("Trim", "Metal032", [.42, .36, .28])
for key, source in {
    "Phone": "vintage_telephone_wall_clock", "RelayBox": "utility_box_01",
    "Desk": "metal_office_desk", "Box": "cardboard_box_01",
    "Tape": "cassette_player", "Sconce": "industrial_wall_sconce",
    "TV": "television_02", "Cabinet": "drawer_cabinet", "Waste": "metal_trash_can",
    "Lamp": "desk_lamp_arm_01", "Trolley": "industrial_storage_cart",
    "Suitcase": "vintage_suitcase", "Bench": "painted_wooden_bench",
}.items():
    mesh(key, source)
for key, name in {"Bell":"bell_01", "Relay":"switch_01", "Boots":"field/boots"}.items():
    source = public / "audio" / (name + ".ogg")
    path = out / (key + ".wav")
    subprocess.run([os.getenv("FFMPEG","ffmpeg"), "-loglevel","error","-y","-i",str(source),
                    "-ac","1","-c:a","pcm_s16le",str(path)],check=True)
    manifest["sounds"][key] = dict(file=path.name, original=digest(source), source=name)
(out / "assets.json").write_text(json.dumps(manifest, indent=2), encoding="utf8")
print("Prepared", {k:len(v) for k,v in manifest.items()})
