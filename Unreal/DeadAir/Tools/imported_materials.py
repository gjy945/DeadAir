"""Upgrade existing scene materials and skeletal slots without re-importing maps."""
from pathlib import Path
import json
import sys

SKINS=("Wire","Keeper","Hound","Clump","Duller","Castaway","Spearfisher")
EXPECTED={name:("M_Skin_"+name,) for name in SKINS}
EXPECTED.update(Hound=("M_Skin_Hound","Hair"),Passenger=("M_Witness","M_Ivory"),
                Whisker=("M_Whisker",),Agnathan=("M_Branchial",),
                SandSpirit=("teethMaterial_001","tongue01Material_001","Eye_brown_001","M_Eroded"))

def mesh_path(name):
    return f"Imported/Creatures/{name}/{name}/SkeletalMeshes/{name}"

LANDSCAPE=("M_Wheat","M_Headland","M_Orchard","M_PaperSky")
ATLAS="Imported/Sets/Corn/Corn/Textures/wheat_color_1024"

PLAYHOUSE={
    "Velvet":("Stage","curtains_closed_0","M_StageVelvet"),
    "Chair":("Stage","chair_0","M_Auditorium"),
    "Runner":("Stage","hotel-corridor-floor","M_Aisle"),
    "Inlay":("Hotel","floor_tile","M_Marquetry"),
    "Crimson":("Hotel","long_rug_0","M_Crimson"),
    "Porter":("Hotel","reception_desk","M_Porter"),
}

# Also upgrade previously imported maps. The modules using unreal are only
# imported by the editor, never by the ordinary Python build entry point.
CLINIC={
    "Linoleum":"old_linoleum_flooring_01",
    "Chalk":"painted_plaster_wall",
    "WainscotTile":"long_white_tiles",
    "Acoustic":"ceiling_interior",
    "Flake":"weathered_peeling_timber",
    "Brine":"peeling_painted_wall",
}
PIER={
    "OakFlight":("interior-stairs_0","M_LandingOak"),
    "Pier":("footbridge_0","M_SoakedBridge"),
    "Gurney":("hospital_main","M_TriageCart"),
}
DETAIL=("PoolPlaster/damp","BayFloor/concrete_floor_worn_02","Tread/stair_planks")

# Keep the motorway, the warehouse slab and the deep-sea brickwork on
# their own finishes. Only instances authored for the interchange change.
FINISH_FILES=("scan_finish.py","infirmary_finish.py","transit_finish.py")
TRANSIT={
    "TransitRed":"Rail/metal_plate_02",
    "TransitBody":"Oxide/flaking", "TransitHandle":"Rail/metal_plate_02",
    "TransitAlloy":"Rail/metal_plate_02", "TransitSeat":"Canvas/denim_fabric_05",
    "TransitFloor":"BayFloor/concrete_floor_worn_02", "TransitIvory":"Asphalt/asphalt_02",
    "TransitOchre":"Asphalt/asphalt_02", "Crossing":"Asphalt/asphalt_02",
    "Sidewalk":"Sidewalk/concrete_pavement_02", "PumpScreed":"BayFloor/concrete_floor_worn_02",
    "PumpBrick":"Masonry/brown_brick_02", "Interceptor":"WetArc/soot",
    "DrainStone":"DrainStone/drain", "BlackSilt":"BlackSilt/silt",
}
BAYS={
    "Crossing":("Asphalt","1600_9280 1612_2920 386_6700 500_6780 2040_441 1178_3860 4050_3860"),
    "PumpScreed":("BayFloor","1269_547 904_1500 900_1500 77_712"),
    "PumpBrick":("Masonry","1255_543 1898_468 1564_448"),
    "Interceptor":("WetArc","1160_860 506_220 494_220 200_288 160_288 160_314 1080_458 366_458 401_128 1160_458"),
}
SEWERS=("BarrelVault","BranchVault","EndVault","OpenVault","SpoutVault","SquatVault","TurnVault")

def sewer_asset(key):
    return f"Imported/Culvert/{key}/{key}/StaticMeshes/{key}"

def city_instances():
    for key,(base,shapes) in BAYS.items():
        for size in shapes.split():
            yield key,f"Imported/Surfaces/MI_{base}_{size}"

def assets():
    for key in SEWERS:
        yield sewer_asset(key)
    for key,path in city_instances():
        yield path
    for key in TRANSIT:
        yield "Imported/Surfaces/M_"+key
    for path in sorted(set(TRANSIT.values())):
        for suffix in ("","-n","-arm"):
            yield "Imported/Surfaces/"+path+suffix
    for key,(source,label) in PIER.items():
        root=f"Imported/Tide/{key}/{key}"
        yield root+"/StaticMeshes/"+key
        yield root+"/Materials/"+source
        yield "Imported/Surfaces/"+label
    for key in CLINIC:
        yield "Imported/Surfaces/M_"+key
    for path in (*DETAIL,*(key+"/"+atlas for key,atlas in CLINIC.items())):
        for suffix in ("","-n","-arm"):
            yield "Imported/Surfaces/"+path+suffix
    for key,(group,instance,material) in PLAYHOUSE.items():
        root=f"Imported/{group}/{key}/{key}"
        yield root+"/StaticMeshes/"+key
        yield root+"/Materials/"+instance
        yield "Imported/Surfaces/"+material
    for name in EXPECTED:
        yield mesh_path(name)
    for name in LANDSCAPE:
        yield "Imported/Surfaces/"+name
    yield ATLAS

def stamp(project):
    return project/"Saved/Transfer/ImportedMaterials.ready"

def signature(project):
    records={}
    for name in assets():
        stat=(project/"Content"/(name+".uasset")).stat()
        records[name]=(stat.st_size,stat.st_mtime_ns)
    from hashlib import sha256
    shaders={key:sha256((project/"Content/Python"/key).read_bytes()).hexdigest() for key in FINISH_FILES}
    return json.dumps([6,EXPECTED,CLINIC,PIER,TRANSIT,BAYS,shaders,records],sort_keys=True)

def ready(project):
    try:
        return stamp(project).read_text(encoding="utf8")==signature(project)
    except (OSError,UnicodeError):
        return False

def check_or_repair():
    import unreal as u
    project=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
    sys.path.insert(0,str(project/"Content/Python"))
    import surfaces as s
    import culvert_map,erg_surfaces,dive_light
    marker=stamp(project)
    fix=not ready(project)
    if fix:marker.unlink(missing_ok=True)
    u.log("CastBindings mode="+("repair" if fix else "reload"))
    for name,expected in EXPECTED.items():
        mesh=s.L.load_asset("/Game/"+mesh_path(name))
        if not mesh:raise RuntimeError("Missing skeletal mesh "+name)
        if fix:
            if name in SKINS:s.skin(mesh,name)
            elif name=="Passenger":s.passenger(mesh,s.L.load_asset(s.FOLDER+"/Wear/dirty_carpet"))
            elif name=="Whisker":culvert_map.pelage(s,mesh)
            elif name=="Agnathan":dive_light.eel(mesh)
            elif name=="SandSpirit":erg_surfaces.spirit(mesh)
        paths=[v.get_editor_property("material_interface").get_path_name()
               for v in mesh.get_editor_property("materials")]
        if len(paths)!=len(expected) or not all(
            path==(s.FOLDER+"/"+key+"."+key) if key.startswith("M_") else path.endswith("."+key)
            for path,key in zip(paths,expected)):
            raise RuntimeError(f"Wrong materials on {name}: {paths}")
        u.log(f"CastBindings {name} {','.join(expected)} PASS")
    def load(path):
        asset=s.L.load_asset("/Game/"+path)
        if not asset:raise RuntimeError("Missing asset "+path)
        return asset
    if fix:
        dirt=load("Imported/Surfaces/Wear/dirty_carpet")
        s.wheat(load("Imported/Sets/Corn/Corn/StaticMeshes/Corn"),dirt)
        s.field_soil(dirt)
        s.hillside(dirt)
        s.moving_sky(load("Imported/Sets/Day/day"),load("Imported/Sets/NightSky/night"))
    atlas=load(ATLAS)
    if (not atlas.get_editor_property("do_scale_mips_for_alpha_coverage") or
        atlas.get_editor_property("compression_settings")!=u.TextureCompressionSettings.TC_BC7):
        raise RuntimeError("Wheat mip coverage or compression missing")
    for name in LANDSCAPE:
        material=load("Imported/Surfaces/"+name)
        if name=="M_Wheat" and material.get_editor_property("tangent_space_normal"):
            raise RuntimeError("Wheat canopy is still using tangent space")
        outputs=(s.P.MP_EMISSIVE_COLOR,) if name=="M_PaperSky" else (
            s.P.MP_NORMAL,s.P.MP_ROUGHNESS,s.P.MP_BASE_COLOR)
        for pin in outputs:
            if not s.E.get_material_property_input_node(material,pin):
                raise RuntimeError(f"Disconnected {name} output {pin}")
        u.log(f"OutdoorMaterials {name} PASS")
    import playhouse_finish
    playhouse_finish.apply(PLAYHOUSE,fix,load)
    import infirmary_finish
    infirmary_finish.apply(CLINIC,PIER,fix,load)
    import transit_finish
    transit_finish.apply(TRANSIT,city_instances(),[sewer_asset(k) for k in SEWERS],fix,load)
    if fix:marker.write_text(signature(project),encoding="utf8")

if __name__=="__main__":
    check_or_repair()
