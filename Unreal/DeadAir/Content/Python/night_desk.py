"""The night operator's bench is inside L000, immediately behind the player."""
import unreal as u
import surfaces


def dial_glass():
    # glTF transmission imports as an opaque black layer in Interchange.
    # Retain the cover geometry and the clock hands behind it.
    m,n = surfaces.graph("M_DialGlass")
    m.set_editor_property("blend_mode", u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("translucency_lighting_mode", u.TranslucencyLightingMode.TLM_SURFACE_PER_PIXEL_LIGHTING)
    m.set_editor_property("screen_space_reflections", True)
    surfaces.output(n("Constant3Vector", -320, -160, constant=u.LinearColor(.212,.242,.236,1)), surfaces.P.MP_BASE_COLOR)
    surfaces.output(n("Constant", -320, 0, r=.16), surfaces.P.MP_ROUGHNESS)
    rim = n("Fresnel", -860, 200, exponent=4.6, base_reflect_fraction=.03)
    opacity = surfaces.wire(rim, n("LinearInterpolate", -420, 200, const_a=.066, const_b=.47), "Alpha")
    surfaces.output(opacity, surfaces.P.MP_OPACITY)
    return surfaces.save(m)


def assets(load, manifest, transfer, meshes):
    glass = dial_glass()
    result = {}
    for key, data in manifest["dispatch"].items():
        mesh = load(transfer / data["file"], "/Game/Imported/Dispatch/" + key, u.StaticMesh)
        if not meshes.get_simple_collision_count(mesh) and meshes.add_simple_collisions(
                mesh, u.ScriptCollisionShapeType.BOX) < 0:
            raise RuntimeError("Missing desk collision " + key)
        for index, slot in enumerate(mesh.get_editor_property("static_materials")):
            material = slot.get_editor_property("material_interface")
            if material.get_name().lower().endswith("glass"):
                mesh.set_material(index,glass)
            else:
                surfaces.grade_source(material,key)
        surfaces.L.save_loaded_asset(mesh, False)
        result[key] = mesh
    return result


def place(spawn, body, light, props):
    # Dimensions in centimetres. The real desk is 200 x 94.7 x 78.75.
    def item(key, x, y, z, yaw, scale=1., tag=None, solid=False):
        prop = body(props[key], (x,y,z), yaw, (scale,)*3, tag)
        if not solid:
            prop.set_actor_enable_collision(False)
        return prop

    surface = 78.8
    item("Desk", 240, 3187, 0, 180, tag="NightDesk", solid=True)
    item("Lamp", 283, 3205, surface, -9, .78)
    item("Radio", 310, 3174, surface, 103, .86)
    item("DeskClock", 267, 3161, surface, 126, 1.13)
    item("DeskCamera", 252, 3205, surface, 138, 1.61)
    item("ShiftBook", 213, 3158, surface, 161, 1.04)
    item("PocketDeck", 249, 3165, surface, 117, 1.32, "ShiftPlayer", True)
    tape = item("PocketTape", 237, 3150, surface+.69, 0, 1.14)
    tape.set_actor_rotation(u.Rotator(roll=90,pitch=0,yaw=42), False)
    item("HushPhones", 166, 3184, surface, -17, 1.14)

    # A pool of hot tungsten on the writing pad, cold spill off the passage.
    bulb = light(271, 3182, 133, "Pilot", 86, 126, 2750)
    filament = bulb.get_component_by_class(u.PointLightComponent)
    filament.set_editor_property("source_radius", 3.4)
    filament.set_editor_property("volumetric_scattering_intensity", .16)
    fixture = spawn(u.RectLight, 332, 3089, 195)
    face = fixture.get_component_by_class(u.RectLightComponent)
    face.set_mobility(u.ComponentMobility.MOVABLE)
    fixture.set_actor_rotation(u.Rotator(roll=0,pitch=-47,yaw=140), False)
    face.set_editor_property("intensity_units", u.LightUnits.LUMENS)
    face.set_intensity(83)
    for key, value in dict(attenuation_radius=275., source_width=91., source_height=27.,
                           use_temperature=True, temperature=7150., volumetric_scattering_intensity=.11).items():
        face.set_editor_property(key, value)
    u.log("Night desk: dispatch deck, removable cassette, book, desk clock and cine camera")
