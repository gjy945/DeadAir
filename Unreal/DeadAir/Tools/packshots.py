"""Optional. Render the inventory photos from exactly the five game meshes with bpy."""
from pathlib import Path
import math
import bpy
from mathutils import Vector, Quaternion

project = Path(__file__).resolve().parents[1]
dest = project / "Scans/Pockets"
# View from the dial side. Angling the camera keeps nearly vertical objects legible at 64 px.
photos = (
    ("Inspection", "Lamp", (.86, -.55, .46), -14),
    ("Bottle", "Bottle", (.39, -1, .33), -14),
    ("Orchard", "Apple", (.25, -1, .43), 7),
    ("DeskClock", "Clock", (.38, -1, .26), 8),
    ("RedSignal", "Signal", (-.39, -1, .29), -12),
)


def shoot(mesh, picture, direction, angle):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(project / "Saved/Transfer" / (mesh + ".glb")))
    # glTF metallic placeholders for glass obscure the numerals and the bulb.
    # Use a thin layer of clear cover glass over the actual dial geometry.
    for mat in bpy.data.materials:
        if not mat.name.lower().endswith("glass"):
            continue
        mat.use_nodes = True
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        nodes.clear()
        mix = nodes.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = .13
        transparent = nodes.new("ShaderNodeBsdfTransparent")
        cover = nodes.new("ShaderNodeBsdfPrincipled")
        cover.inputs["Base Color"].default_value = (.18,.23,.23,1)
        cover.inputs["Roughness"].default_value = .16
        links.new(transparent.outputs[0], mix.inputs[1])
        links.new(cover.outputs[0], mix.inputs[2])
        links.new(mix.outputs[0], nodes.new("ShaderNodeOutputMaterial").inputs[0])
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = 448
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.world = bpy.data.worlds.new('Softbox')
    scene.world.color = (.31,.34,.39)
    verts = [ob.matrix_world @ v.co for ob in scene.objects if ob.type == 'MESH' for v in ob.data.vertices]
    bpy.ops.object.camera_add()
    cam = scene.camera = bpy.context.object
    cam.data.type = 'ORTHO'
    orient = (-Vector(direction)).to_track_quat('-Z','Y') @ Quaternion((0,0,1), math.radians(angle))
    cam.rotation_euler = orient.to_euler()
    coords = [orient.inverted() @ v for v in verts]
    low = Vector([min(v[i] for v in coords) for i in range(3)])
    high = Vector([max(v[i] for v in coords) for i in range(3)])
    cam.data.ortho_scale = max((high-low).xy) * 1.105
    center = orient @ ((high + low) * .5)
    cam.location = center + orient @ Vector((0,0,1))
    for pos, size, power, rgb in [
            ((-.4,-.47,.5), .48, 10, (1,.83,.63)),
            ((.46,-.28,.18), .27, 3.3, (.58,.77,1)),
            ((.28,.28,.34), .30, 9, (1,.92,.76))]:
        bpy.ops.object.light_add(type='AREA', location=center+Vector(pos))
        light = bpy.context.object
        light.data.size, light.data.energy, light.data.color = size, power, rgb
        light.rotation_euler = (-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath = str(dest / ("Pack" + picture + ".png"))
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    for args in photos:
        shoot(*args)
