"""Portable gear. First person, dropped, and world models share one import."""
import unreal as u
import surfaces


def assets(load, manifest, transfer, project, meshes):
    for key, data in manifest["pockets"].items():
        mesh = load(transfer / data["file"], "/Game/Imported/Kit/" + key, u.StaticMesh)
        if not meshes.get_simple_collision_count(mesh) and meshes.add_simple_collisions(
                mesh, u.ScriptCollisionShapeType.BOX) < 0:
            raise RuntimeError("Missing prop collision " + key)
        for index, slot in enumerate(mesh.get_editor_property("static_materials")):
            material = slot.get_editor_property("material_interface")
            if material.get_name().lower().endswith("glass"):
                mesh.set_material(index, surfaces.L.load_asset("/Game/Imported/Surfaces/M_DialGlass"))
            else:
                surfaces.grade_source(material, key)
        surfaces.L.save_loaded_asset(mesh, False)
    for kind in ("Lamp", "Apple", "Bottle", "Clock", "Signal"):
        photo = load(project / "Scans/Pockets" / ("Pack" + kind + ".png"),
                     "/Game/Imported/Kit/Pictures", u.Texture2D)
        photo.set_editor_property("compression_settings", u.TextureCompressionSettings.TC_EDITOR_ICON)
        photo.set_editor_property("lod_group", u.TextureGroup.TEXTUREGROUP_UI)
        photo.set_editor_property("mip_gen_settings", u.TextureMipGenSettings.TMGS_NO_MIPMAPS)
        surfaces.L.save_loaded_asset(photo, False)
