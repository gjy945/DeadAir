"""Prepare original licensed assets for UE Interchange, without resizing maps."""
from pathlib import Path
import hashlib
import json
import os
import subprocess
import bpy
from creatures import prepare_cast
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


def poly_surface(key, name, tint, roughness=1.0):
    # The ARM channels are linear: AO, roughness, metallic. Reuse the original
    # 2K images. Intermediate conversions and a second copy are unnecessary.
    url="https://polyhaven.com/a/"+name
    assert url in credits, url
    maps={"color":name+".jpg", "normalgl":name+"-n.jpg", "arm":name+"-arm.jpg"}
    hashes={file:digest(public/"tex/hd"/file) for file in maps.values()}
    manifest["surfaces"][key]=dict(source=url, maps=maps, directory="hd", tint=tint,
                                   hashes=hashes, roughness=roughness)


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


material("Paper", "Wallpaper6", [.92, .74, .38])
material("Felt", "Carpet016", [.55, .46, .33])
material("Ceiling", "OfficeCeiling001", [.91, .79, .50])
material("Trim", "Metal032", [.42, .36, .28])
poly_surface("Wear", "dirty_carpet", [1,1,1])
poly_surface("BayFloor", "concrete_floor_worn_02", [.58,.69,.74], .74)
poly_surface("Shutter", "rusty_metal_sheet", [.64,.68,.71])
poly_surface("Poured", "concrete", [.74,.77,.78])
poly_surface("Rail", "metal_plate_02", [.75,.76,.73])
poly_surface("Masonry", "brown_brick_02", [.64,.61,.55])
for key, source in {
    "Barrel": "barrel_03", "Rack": "worn_metal_rack", "ToolCart": "tool_cart",
    "Generator": "portable_generator", "Compressor": "old_military_compressor",
    "CabinetSwitch": "power_box_01", "Wheel": "old_tyre", "Toolbox": "metal_toolbox",
    "Phone": "vintage_telephone_wall_clock", "RelayBox": "utility_box_01",
    "Desk": "metal_office_desk", "Box": "cardboard_box_01",
    "Tape": "cassette_player", "Sconce": "industrial_wall_sconce",
    "TV": "television_02", "Cabinet": "drawer_cabinet", "Waste": "metal_trash_can",
    "Lamp": "desk_lamp_arm_01", "Trolley": "industrial_storage_cart",
    "Suitcase": "vintage_suitcase", "Bench": "painted_wooden_bench",
}.items():
    mesh(key, source)
manifest["cast"]=prepare_cast(public,out)
for key, name in {"Bell":"bell_01", "Relay":"switch_01", "Boots":"field/boots",
                  "Chain":"field/clank", "Lift":"machine_02", "Alarm":"field/cry10",
                  "Stalker":"field/growl10", "Catch":"metal_03",
                  "Shriek":"field/cry0", "Rattle":"field/growl0",
                  "Stride":"field/stomp", "Crack":"field/bones"}.items():
    source = public / "audio" / (name + ".ogg")
    path = out / (key + ".wav")
    subprocess.run([os.getenv("FFMPEG","ffmpeg"), "-loglevel","error","-y","-i",str(source),
                    "-ac","1","-c:a","pcm_s16le",str(path)],check=True)
    manifest["sounds"][key] = dict(file=path.name, original=digest(source), source=name)
(out / "assets.json").write_text(json.dumps(manifest, indent=2), encoding="utf8")
print("Prepared", {k:len(v) for k,v in manifest.items()})
