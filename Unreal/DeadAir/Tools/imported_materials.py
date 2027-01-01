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
FINISH_FILES=("surfaces.py","scan_finish.py","infirmary_finish.py","transit_finish.py","pipework_finish.py",
              "crossing_finish.py","erg_surfaces.py","strand_light.py",
              "alpine_finish.py","alpine_surfaces.py","aerie_light.py","shore_finish.py","beacon_light.py","dive_light.py","karst_light.py","canopy_light.py","canopy_map.py","thermal_light.py",
              "exchange_finish.py","exchange_map.py","hall.py","gantry_finish.py","gantry_map.py","bay.py",
              "park_finish.py","park_map.py","parking.py",
              "switch_finish.py","switch_source.py","switch_map.py","power.py","motor_finish.py","motor_map.py","motor_call.py",
              "street_finish.py","street_map.py","neighborhood.py","furrow_finish.py","furrow_map.py","harvest_map.py",
              "toytown_finish.py","toytown_map.py","town_map.py",
              "footlights_finish.py","footlights_map.py","stage_map.py",
              "porter_finish.py","porter_map.py","hotel_map.py",
              "ballast_finish.py","ballast_map.py","tide_map.py",
              "orderly_finish.py","orderly_map.py","ward_map.py",
              "dispatch_finish.py","dispatch_map.py","city_map.py",
              "outfall_finish.py","outfall_map.py","culvert_map.py",
              "feedline_map.py","feedline_finish.py","utility_map.py",
              "contact_map.py","contact_finish.py","office_map.py",
              "concourse_map.py","concourse_finish.py","airport_map.py","wadi_finish.py","desert_map.py",
              "whiteout_finish.py","whiteout_map.py","summit_map.py",
              "stillness.py","aerie_map.py","sickbay.py","court_map.py","shallow_map.py","strand_map.py","keeper.py","beacon_map.py","skerry.py","hadal.py","fissure.py","crown.py","caldera.py","bath_map.py","bath_light.py","folio.py","echo_map.py","quiet.py")
QUIET_TEXTURES=tuple(stem+channel for stem in ("Board","Dust","Screed","Wear","Mat","Stipple","Blue","Lacquer","Leather","Flake")
                     for channel in ("Color","NormalDX","Masks"))
QUIET_FILES=("sources.json",*(k+".jpg" for k in QUIET_TEXTURES))
QUIET_MASTERS=("Plank","Sill","Plate","Tunnel","Steel","Phones")
FOLIO_TEXTURES=tuple(stem+channel for stem in ("Resilient","Buffer","Ceiling","Screed","Mark","Soot","Marl","Lath","Paint","Scale")
                     for channel in ("Color","NormalDX","Masks"))
FOLIO_FILES=("sources.json",*(k+".jpg" for k in FOLIO_TEXTURES))
FOLIO_MASTERS=("Intake","Stack","Freight","Ceiling","Fire","Wash","Coping","Iron")
GLAZE_TEXTURES=tuple(stem+channel for stem in ("Chip","Lip","Square","Grip","Skirt","Cap")
                     for channel in ("Color","NormalDX","Masks"))
GLAZE_FILES=("sources.json",*(k+".jpg" for k in GLAZE_TEXTURES))
GLAZE_MASTERS=("M_Bath_CeramicBay","M_Bath_PorcelainBed","M_Bath_WainscotTile","M_BathBackwash")
CALDERA_TEXTURES=tuple(stem+channel for stem in ("Tufa","Chalk","Spar","Drip","Bar","Shingle","Basalt","Cinder","Enamel","Flake")
                       for channel in ("Color","NormalDX","Masks"))
CALDERA_FILES=("sources.json",*(k+".jpg" for k in CALDERA_TEXTURES))
CROWN_TEXTURES=tuple(stem+channel for stem in ("Bole","Ribs","Peel","Sedge","Humus","Moss","Mat","Arch","Cane","Bank")
                       for channel in ("Color","NormalDX","Masks"))
CROWN_FILES=("sources.json",*(k+".jpg" for k in CROWN_TEXTURES))
FISSURE_TEXTURES=tuple(stem+channel for stem in ("Flow","Shell","Vein","Shore","Bed","Slick","Timber","Lath","Rust","Step")
                       for channel in ("Color","NormalDX","Masks"))
FISSURE_FILES=("sources.json",*(k+".jpg" for k in FISSURE_TEXTURES))
HADAL_TEXTURES=tuple(stem+channel for stem in ("Silt","Gravel","Fan","Mud","Chalk","Bloom","Oxide","Yellow","Parquet","Hide")
                     for channel in ("Color","NormalDX","Masks"))
HADAL_FILES=("sources.json",*(k+".jpg" for k in HADAL_TEXTURES))
KEEPER_TEXTURES=tuple(stem+channel for stem in ("Shale","Ground","Seaweed","Scree","Cross","Garden","Watch","Salt","Deck","Beam")
                      for channel in ("Color","NormalDX","Masks"))
KEEPER_FILES=("sources.json","WatchBell.wav",*(k+".jpg" for k in KEEPER_TEXTURES))
SHALLOWS_TEXTURES=tuple(stem+channel for stem in ("Wash","Salt","Tide","Bank","Reef","Rack","Hull","Stem","Clasp")
                        for channel in ("Color","NormalDX","Masks"))
SHALLOWS_MESHES=("LaunchHull","PortOar","StarboardOar")
SHALLOWS_FILES=("sources.json",*(k+".glb" for k in SHALLOWS_MESHES),*(k+".jpg" for k in SHALLOWS_TEXTURES))
SICKBAY_TEXTURES=tuple(stem+channel for stem in ("Chalk","Board","Damp","Scuff","Pebble","Wax","Strip","Drape","Cotton")
                       for channel in ("Color","NormalDX","Masks"))
SICKBAY_FILES=("sources.json",*(name+".jpg" for name in SICKBAY_TEXTURES))
STILLNESS_TEXTURES=tuple(stem+channel for stem in ("Oak","Landing","Shade","Polish","Bower","Seat","Patina","Fallen","Flutter")
                         for channel in ("Color","NormalDX","Masks"))+("FlutterCutout",)
STILLNESS_FILES=("sources.json",*(name+".jpg" for name in STILLNESS_TEXTURES))
WHITEOUT_TEXTURES=tuple(stem+channel for stem in ("Scour","Drift","Crust","Basin","Gneiss","Shale","Ripstop","Strata")
                        for channel in ("Color","NormalDX","Masks"))
WHITEOUT_FILES=("sources.json",*(name+".jpg" for name in WHITEOUT_TEXTURES))
WADI_TEXTURES=tuple(stem+channel for stem in ("Hamada","Ruts","Silt","Talus","Barchan","Vein","Shelf","Ledge")
                    for channel in ("Color","NormalDX","Masks"))
WADI_FILES=("sources.json",*(name+".jpg" for name in WADI_TEXTURES))
CONCOURSE_LAYERS=("Claim","Pier","Ceiling","Render","Wainscot","Stone","Footwell","Mat","Bridge","Mullion",
                  "Rails","Rubber","Housing","Outer","Lane","Signal","Edge","Trim","Bench","Teal","Brick","Mustard")
CONCOURSE_TEXTURES=tuple(stem+channel for stem in ("Speckle","Apron","Lining","Patch","Folds","Curb","Bitumen","Bone")
                         for channel in ("Color","NormalDX","Masks"))
CONCOURSE_FILES=("sources.json",*(name+".jpg" for name in CONCOURSE_TEXTURES))
CONTACT_LAYERS=("Wall","Pier","Tile","Carpet","Lino","Terrazzo","Cabinet","Bench","Pad","Jamb","Fascia","Door","Proof","Card")
CONTACT_TEXTURES=tuple(stem+channel for stem in ("Crackle","Undercoat","Fibre","Amber","Veneer","Granite","Hide","Larch")
                       for channel in ("Color","NormalDX","Masks"))
CONTACT_FILES=("sources.json",*(name+".jpg" for name in CONTACT_TEXTURES))
FEEDLINE_LAYERS=("Lamp","Course","Apron","Vault","Spall","Exchange","Track","Strut","Crossing","ApronPlate",
                 "Partition","Foot","Pipe","Wheel","Bank","Tank","Drier","Grating","Guard","Radiator","Reel","Fan")
FEEDLINE_TEXTURES=tuple(stem+channel for stem in ("Rivet","Sleeve","Skirt","Enamel","Crown","Deck","Pit","Louvre")
                        for channel in ("Color","NormalDX","Masks"))
FEEDLINE_FILES=("sources.json","PilotGuard.glb",*(name+".jpg" for name in FEEDLINE_TEXTURES))
OUTFALL_LAYERS=("Wake","Brick","Rib","Sludge","BoilerWall","BoilerFloor","Iron","Wheel","Spanner","Baffle",
                "Boiler","Stack","Supply","Rungs","Drop","Pipe","Rope","Pallet","Grating","Latch","Fuel")
OUTFALL_TEXTURES=tuple(stem+channel for stem in ("Bond","Arch","Plinth","Ledge","Sediment","Spall","Ochre","Slab")
                       for channel in ("Color","NormalDX","Masks"))
OUTFALL_FILES=("sources.json",*(name+".jpg" for name in OUTFALL_TEXTURES))
DISPATCH_LAYERS=("Road","White","Double","Pavement","Shoulder","Hall","Block","Bank","Basin","Shutter",
                 "Zinc","Rubber","Cast","Slit","Tower","Zebra","Mast","Crowd","Bin","Island","Cable","Reel","Wheel")
DISPATCH_TEXTURES=tuple(stem+channel for stem in ("Tarmac","Paving","Tunnel","Edging","Strip","Panel","Hub","Kerb")
                       for channel in ("Color","NormalDX","Masks"))
DISPATCH_FILES=("sources.json",*(name+".jpg" for name in DISPATCH_TEXTURES))
ORDERLY_LAYERS=("Chip","Dado","Lime","Baffle","Bumper","Kick","Trim","Button","Seam","Grille",
                "Concrete","Road","Ramp","Paper","Leaf","Frame","Bottle","Rack","Folding","Trolley",
                "Seat","Operating","Intake","Extension","Bank","Sink","Cabinet","Linen","Switch")
ORDERLY_TEXTURES=tuple(stem+channel for stem in ("Aggregate","Ceramic","Enamel","Sheet","Plaster","Tyre","Form","Traffic")
                       for channel in ("Color","NormalDX","Masks"))
ORDERLY_FILES=("sources.json",*(name+".jpg" for name in ORDERLY_TEXTURES))
BALLAST_LAYERS=("Flake","Wall","Rail","Landing","Rafter","Silt","Sheet","Lath","Floor","Glaze",
                "Flight","Pier","Railings","Bench","Sash","Rope","Anchor","Valve","Vessel",
                "Header","Gurney","Chair","Salmon","Bypass")
BALLAST_TEXTURES=tuple(stem+channel for stem in ("Riser","Paint","Sheet","Steel","Broken","Ward","Salt")
                       for channel in ("Color","NormalDX","Masks"))
BALLAST_FILES=("sources.json",*(name+".jpg" for name in BALLAST_TEXTURES))
SHOAL_FILES=("sources.json","Salmon.glb")
PORTER_LAYERS=("Stone","Plaster","Pressure","Pipes","Flood","Carpet","Ceiling","Timber","Brass","Rinse",
               "Inlay","Coffer","Crimson","Runner","Counter","Basket","Flute","Marble","GuestLeaf","Wainscot",
               "Rocker","Manifold","Bleed","Vessel","Steam","Switchboard","Elevator")
PORTER_TEXTURES=tuple(stem+channel for stem in ("Carpet","Linen","Marble","Oxide","Walnut","Rivet","Brick","Cement")
                      for channel in ("Color","NormalDX","Masks"))
PORTER_FILES=("sources.json",*(name+".jpg" for name in PORTER_TEXTURES))
FOOTLIGHT_LAYERS=("Boiserie","Lobby","Flies","Cellar","Parquet","Vault","Board","Rail","Velvet","Runner",
                  "Chair","Wine","Ink","Smoke","Shell","Ghost","HouseDoor")
FOOTLIGHT_TEXTURES=tuple(stem+channel for stem in ("Velour","Damask","Parquet","Case","Oak","Plaster","Cellar","Paint")
                         for channel in ("Color","NormalDX","Masks"))
FOOTLIGHT_FILES=("sources.json",*(name+".jpg" for name in FOOTLIGHT_TEXTURES))
TOYTOWN_LAYERS=("Green","Fair","House","Tile","Parquet","Floor","Door","Masonry","Ashlar","Slate","Tower","Piano","Shellac","Lamppost","Clockwork","Enamel","Deck","Bulb")
TOYTOWN_TEXTURES=tuple(stem+channel for stem in ("CurtainWall","Slate","Facade","Setts","Square","Herring","Paper","Trail")
                       for channel in ("Color","NormalDX","Masks"))
TOYTOWN_FILES=("sources.json",*(name+".jpg" for name in TOYTOWN_TEXTURES))
FURROW_LAYERS=("Earth","Lane","Mound","Barn","Store","Deck","Iron","Zinc","Paling","Waterway","Spill","Pond","Hose","Cask")
FURROW_TEXTURES=tuple(stem+channel for stem in ("Drill","Rut","Clay","Pump","Iron","Board","Lap")
                      for channel in ("Color","NormalDX","Masks"))
FURROW_FILES=("sources.json",*(name+".jpg" for name in FURROW_TEXTURES))
VERGE_LAYERS=("Crown","Bank","Footway","Boards","Steps","Cladding","Casement","Jamb","Quoin","Gable",
              "Roofing","Partition","Passage","Leaf")
VERGE_TEXTURES=tuple(stem+channel for stem in ("Clapboard","Floorboard","Shingle","Footway","Bank","Gutter")
                     for channel in ("Color","NormalDX","Masks"))
VERGE_FILES=("sources.json",*(name+".jpg" for name in VERGE_TEXTURES))
CUTTING_LAYERS=("Course","Bore","Panels","Shell","Lining","Beam","Stud","Barrier","Glass")
CUTTING_TEXTURES=tuple(stem+channel for stem in ("Blacktop","Pits","Runoff","Shutter")
                       for channel in ("Color","NormalDX","Masks"))
CUTTING_FILES=("sources.json",*(key+".jpg" for key in CUTTING_TEXTURES))
GLASS_FILES=("sources.json","DropOpacity.jpg","DropNormalDX.png")
MILL_TEXTURES=(*(key+channel for key in ("Fired","Bedding","Grip") for channel in ("Color","NormalDX","Masks")),"WearColor")
MILL_FILES=("sources.json",*(name+".jpg" for name in MILL_TEXTURES))
SWITCH_MODELS={
    "BridgeCrab":("overhead_crane_trim","overhead_crane"),
    "Plenum":("modular_airduct_rectangular_01_parts02","modular_airduct_rectangular_01_parts01"),
    "Flange":("modular_industrial_pipes_01_group01",),"Bypass":("modular_industrial_pipes_01_group02",),
    "CablePair":("modular_electric_cables",),"Disconnector":("modular_electric_cables_boxes",),
    "BusCabinet":("power_box_01",),"FuelTin":("metal_jerrycan_green",),"Stillson":("pipe_wrench",),
    "Elbow":(),"Grille":(),"BusCover":(),
}
SWITCH_FILES=("sources.json",*(key+".glb" for key in SWITCH_MODELS))
SWITCH_LAYERS=("Brick","Concrete","Floor","Catwalk","Porcelain","Jacket")
PARK_MODELS={"PullBox":"fire_alarm","PullHandle":None,"FireBottle":"korean_fire_extinguisher_01",
             "WaterWall":"concrete_road_barrier_02","WallLight":"security_light","FloorStencil":None}
PARK_FILES=("sources.json","stencil.json","Saira-OFL.txt",*(key+".glb" for key in PARK_MODELS))
PARK_LAYERS=("Deck","Pilot","Frost")
GANTRY_MODELS={"Pendant":"caged_hanging_light","Worklight":None,"Refuge":"hanging_industrial_lamp",
               "Shutter":"rollershutter_door","Drum":None,"Freight":"wooden_crate_02"}
GANTRY_FILES=("sources.json",*("Bay"+key+".glb" for key in GANTRY_MODELS))
GANTRY_LAYERS=("Slab","Concrete","Masonry","Steel","Mark","Signal","Glass","Lamp","Work","Shade","Freight","Shutter")
EXCHANGE_FILES=("ExchangeLamp.glb","ExchangeHandset.glb","sources.json")
EXCHANGE_LAYERS=("Paper","Lift","Tile","Pile","Tube","Enamel","Receiver","Housing","Flex","Skirting")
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
# Restrict replacements to the authored slab/partition instances: other
# chapters use the same source photographs with their own physical finish.
PIPEWORK={
    "OiledTrack":("BayFloor/concrete_floor_worn_02","3090_1140 700_157 700_669 2810_1542 2250_1542 300_402 1430_2790 6150_513"),
    "SteamWash":("Limewash/chalkwall","2420_1140 1140_540 2420_540 320_540 80_540 5780_1024 5782_2012 745_1015 202_1015 1240_223 570_1365 1430_2790 1431_475 2283_478 1431_474 6150_513 524_436 3283_425 3783_425 2263_425 1763_425"),
    "PipeEnamel":("Oxide/flaking","63_76 83_62 15_86 2400_54 64_982 1979_63 51_578 143_26 6_109 3934_255 2230_63 2810_63 430_63 754_103 307_658 574_1134 114_168"),
    "TrolleyShield":("Oxide/flaking","207_205 86_94 8_45"),
    "Railhead":("Oxide/flaking","680_8 2810_8 2185_8"),
    "SteelWalk":("Rail/metal_plate_02","890_402 2230_402 1745_402"),
    "ReturnGate":("Shutter/rusty_metal_sheet","299_233"),
    "OfficePile":("Wear/dirty_carpet","3311_4080 2230_960"),
    "LightWell":("Acoustic/ceiling_interior","5541_2040"),
    "DevelopingFloor":("Linoleum/old_linoleum_flooring_01","2230_1560"),
    "WashRoomPaint":("Chalk/painted_plaster_wall","4096_350 662_350 1150_350 355_350 570_92 570_42 844_96 844_92 1560_350 1706_350 365_350 990_350 415_350 230_91 670_86 694_350 82_350 806_92 716_350 620_350 898_96 898_43 754_350 214_350 596_89"),
    "RegistryPost":("Chalk/painted_plaster_wall","184_350 95_350"),
}

# Only these slabs belong to L036. Other maps reuse the underlying scans.
TERMINAL={
    "ConcourseStone":("TerminalTile/stone","3950_4400 1474_6560 1700_6560 1360_2000"),
    "RampConcrete":("Apron/runway","44000_56000"),
    "Soffit":("Acoustic/ceiling_interior","4950_1080 4534_2296"),
    "BoardingRails":("Rail/metal_plate_02","3280_49 4400_49 3072_78 1840_102"),
    "SkybridgeOak":("Tread/stair_planks","2460_422"),
    "Cladding":("Shutter/rusty_metal_sheet","2460_94 2460_442 242_342"),
    "TerminalPlaster":("Limewash/chalkwall","3970_380"),
}
CROSSING=("PaneOpacity","PaneNormalDX","SaltationOpacity","SaltationNormalDX")
THERMAL_MASTERS=("M_TravertineRun","M_QuarryWater","M_RillVeil","M_HotSpringPlume","M_ObsidianZenith","Shore/M_StillCup")
GARDEN_MASTERS=("M_BotanicLoam","M_BotanicTrunk","M_BotanicRunner","M_BotanicBrook","M_Apology","M_BasketWood")
CAVE_MASTERS=("M_Speleothem","M_SawnSpan","M_PitchBlack","M_Cistern","Shore/M_CaissonOak")
CAVE_INPUTS=("Fault/rock_face_03","Scree/shale","Washout/mud","GraveMoss/moss")
DIVE_MASTERS=("M_TideMark","M_AbyssalFan","M_WaterloggedBow","M_WaterloggedSeaArch","M_WaterloggedBellCab","M_ObservationDome")
DIVE_INPUTS=("Pile/Carpet015_2K-JPG_Color","Pile/Carpet015_2K-JPG_NormalGL",
             *(f"{key}{suffix}" for key in ("Wear/dirty_carpet","Fault/rock_face_03","Oxide/flaking") for suffix in ("","-n","-arm")))
CAPE_MASTERS=("M_Crescent","M_LunarSea","M_SaltHeath")
CAPE_INPUTS=("Imported/Beacon/Moon/lroc","Imported/Sets/Cloud/cloud","Imported/Strand/Ripples/waternormals")
SHORE=tuple(key+suffix for key in ("Weathering","Porcelain","Pier") for suffix in ("Color","NormalDX","Masks"))
SHORE_MASTERS=("M_LimeStucco","M_PoolPlaster","M_WardRunoff","M_NursesTile","M_Intertidal","M_VolcanicShelf","Shore/M_TidalDeck")
ALPINE=("PowderDisplacement","PowderNormalDX","TracksColor","TracksNormalDX","TracksRoughness")
ALPINE_MASTERS=("M_NorthFace","M_Ice","M_SpanOak","M_SilverRail","M_WindSlab","M_HoistRungs")
VINES={"Ivy":"ivy","DrapeVine":"vine_curtain","RunnerVine":"vine_long","Tassel":"vine_short","Garland":"vine_swag"}
CROSSING_MASTERS=("M_ConcourseGlass","M_MovingTread","M_AttentionTread")
PROPS={
    "StairPan":("Airport","escalator","M_BrushedStep"),
    "CreekStone":("Desert","river_stones_lod0","M_TumbledStone"),
    "Drum":("Desert","weathered_marble_drum","M_SaltRim"),
    "Flysheet":("Desert","tent_0","M_SunbleachedTwill"),
}

STRATA={
    "DuneArch":("sandstone_arch_lod0",),
    "Hoodoo":("sandstone_hoodoo_lod0",),
    "Mesa":("sandstone_mesa_lod0",),
    "Butte":("sandstone_arch_lod0","sandstone_fallen_slabs_lod0","sandstone_hoodoo_lod0","sandstone_mesa_lod0"),
    "DuneRock":("sandstone_fallen_slabs_lod0",),
}

def formation(key):
    folder="Airport" if key=="DuneRock" else "Desert"
    return f"Imported/{folder}/{key}/{key}"

def terminal_instances():
    for key,(scan,shapes) in TERMINAL.items():
        for size in shapes.split():
            yield key,f"Imported/Surfaces/MI_{scan.split('/')[0]}_{size}"

def crossing_sources():
    yield "sources.json"
    for name in CROSSING:
        yield name+".jpg"

def pipe_instances():
    for key,(scan,shapes) in PIPEWORK.items():
        # These two finishes share the imported photo with an older master.
        # The instance prefix is the name of the map's original surface.
        base={"OfficePile":"CarbonPile","WashRoomPaint":"SmokePaint"}.get(key,scan.split("/")[0])
        for size in shapes.split():
            yield key,f"Imported/Surfaces/MI_{base}_{size}"

SEWERS=("BarrelVault","BranchVault","EndVault","OpenVault","SpoutVault","SquatVault","TurnVault")

def sewer_asset(key):
    return f"Imported/Culvert/{key}/{key}/StaticMeshes/{key}"

def city_instances():
    for key,(base,shapes) in BAYS.items():
        for size in shapes.split():
            yield key,f"Imported/Surfaces/MI_{base}_{size}"

def assets():
    yield "Imported/Audio/WatchBell"
    for key in QUIET_TEXTURES:yield "Imported/Surfaces/QuietRoom/"+key
    for label in QUIET_MASTERS:yield "Imported/Surfaces/M_Quiet"+label
    yield "Imported/Surfaces/M_EchoReturn"
    for key in FOLIO_TEXTURES:yield "Imported/Surfaces/RecordRoom/"+key
    for label in FOLIO_MASTERS:yield "Imported/Surfaces/M_Folio"+label
    for key in GLAZE_TEXTURES:yield "Imported/Surfaces/Glaze/"+key
    for label in GLAZE_MASTERS:yield "Imported/Surfaces/"+label
    for key in CALDERA_TEXTURES:yield "Imported/Surfaces/Caldera/"+key
    for label in ("Stormstone","GeyserRail"):yield "Imported/Surfaces/M_"+label
    for key in CROWN_TEXTURES:yield "Imported/Surfaces/Crown/"+key
    yield "Imported/Surfaces/M_CrownRain"
    for key in FISSURE_TEXTURES:yield "Imported/Surfaces/Fissure/"+key
    for key in ("Rungs","Ledge"):yield "Imported/Surfaces/M_Fissure"+key
    for key in HADAL_TEXTURES:yield "Imported/Surfaces/Hadal/"+key
    for key in ("OceanFloor","SeaArch","LavaReef","Bow","BellCab","GasFloat","Lounge","Settee","Tea"):
        yield "Imported/Surfaces/M_Hadal"+key
    for key in KEEPER_TEXTURES:yield "Imported/Surfaces/Keeper/"+key
    for key in ("Island","Marker","Tower","Deck","Sides"):
        yield "Imported/Surfaces/M_Keeper"+key
    for key in SHALLOWS_TEXTURES:yield "Imported/Surfaces/Shallows/"+key
    for key in SHALLOWS_MESHES:yield f"Imported/Shallows/{key}/StaticMeshes/{key}"
    for key in ("Beach","Crust","Boat","Oar","Wheel","Drum"):
        yield "Imported/Surfaces/M_Shallows"+key
    for key in SICKBAY_TEXTURES:yield "Imported/Surfaces/Sickbay/"+key
    for key in ("Exterior","Partitions","Dado","Terrazzo","Veil","Gurney","Sheet"):
        yield "Imported/Surfaces/M_Sickbay"+key
    for key in STILLNESS_TEXTURES:yield "Imported/Surfaces/Stillness/"+key
    for key in ("M_LooseLeaf","M_CopperLeaf","M_BenchSlat"):yield "Imported/Surfaces/"+key
    for key in WHITEOUT_TEXTURES:yield "Imported/Surfaces/Whiteout/"+key
    for key in ("M_IcefallStone","M_ExpeditionRed"):yield "Imported/Surfaces/"+key
    for key in WADI_TEXTURES:yield "Imported/Surfaces/Wadi/"+key
    for layer in CONCOURSE_LAYERS:yield "Imported/Surfaces/M_Pier"+layer
    for key in CONCOURSE_TEXTURES:yield "Imported/Surfaces/Concourse/"+key
    for layer in CONTACT_LAYERS:yield "Imported/Surfaces/M_ContactDesk"+layer
    for key in CONTACT_TEXTURES:yield "Imported/Surfaces/ContactDesk/"+key
    yield "Imported/Feedline/PilotGuard/StaticMeshes/PilotGuard"
    for layer in FEEDLINE_LAYERS:yield "Imported/Surfaces/M_Feedline"+layer
    for key in FEEDLINE_TEXTURES:yield "Imported/Surfaces/Feedline/"+key
    for layer in OUTFALL_LAYERS:yield "Imported/Surfaces/M_Outfall"+layer
    for key in OUTFALL_TEXTURES:yield "Imported/Surfaces/Outfall/"+key
    for layer in DISPATCH_LAYERS:yield "Imported/Surfaces/M_Dispatch"+layer
    for key in DISPATCH_TEXTURES:yield "Imported/Surfaces/Dispatch/"+key
    for layer in ORDERLY_LAYERS:yield "Imported/Surfaces/M_Orderly"+layer
    for key in ORDERLY_TEXTURES:yield "Imported/Surfaces/Orderly/"+key
    for layer in BALLAST_LAYERS:yield "Imported/Surfaces/M_Ballast"+layer
    for key in BALLAST_TEXTURES:yield "Imported/Surfaces/Ballast/"+key
    yield "Imported/Ballast/Salmon/Salmon/StaticMeshes/Salmon"
    for key in ("diffuse","normal","orm"):yield "Imported/Ballast/Salmon/Salmon/Textures/"+key
    yield "Imported/Surfaces/M_PorterVapour"
    for layer in PORTER_LAYERS:yield "Imported/Surfaces/M_Porter"+layer
    for key in PORTER_TEXTURES:yield "Imported/Surfaces/Porter/"+key
    for layer in FOOTLIGHT_LAYERS:yield "Imported/Surfaces/M_Footlights"+layer
    for key in FOOTLIGHT_TEXTURES:yield "Imported/Surfaces/Footlights/"+key
    for layer in TOYTOWN_LAYERS:yield "Imported/Surfaces/M_Toytown"+layer
    for key in TOYTOWN_TEXTURES:yield "Imported/Surfaces/Toytown/"+key
    for layer in FURROW_LAYERS:yield "Imported/Surfaces/M_Furrow"+layer
    for key in FURROW_TEXTURES:yield "Imported/Surfaces/Furrow/"+key
    yield "Imported/Surfaces/M_VergeOvercast"
    for layer in VERGE_LAYERS:yield "Imported/Surfaces/M_Verge"+layer
    for key in VERGE_TEXTURES:yield "Imported/Surfaces/Verge/"+key
    for layer in CUTTING_LAYERS:yield "Imported/Surfaces/M_Cutting"+layer
    for name in CUTTING_TEXTURES:yield "Imported/Surfaces/Cutting/"+name
    for name in GLASS_FILES[1:]:yield "Imported/Surfaces/Windscreen/"+Path(name).stem
    yield "Imported/Surfaces/M_SwitchIron"
    for name in MILL_TEXTURES:yield "Imported/Surfaces/Mill/"+name
    for role in SWITCH_LAYERS:yield "Imported/Surfaces/M_Switch"+role
    for key,stems in SWITCH_MODELS.items():
        path=f"Imported/Switchroom/{key}/"
        yield path+"StaticMeshes/"+key
        for stem in stems:
            yield "Imported/Surfaces/MI_Mill_"+stem
            for channel in ("diff","nor_gl","arm"):
                yield "Imported/Surfaces/SwitchMaps/"+stem+"_"+channel+"_2k"
    for role in PARK_LAYERS:yield "Imported/Surfaces/M_Park"+role
    for key,stem in PARK_MODELS.items():
        path=f"Imported/CallPoint/{key}/"
        yield path+"StaticMeshes/"+key
        if not stem:continue
        if key=="WallLight":
            yield path+"Materials/Bulb"
            yield path+"Materials/Cover"
        for suffix in (("_body","_glass","_paper") if key=="FireBottle" else ("",)):
            yield path+"Materials/"+stem+suffix
            for channel in ("diff","nor_gl","arm"):
                yield path+"Textures/"+stem+suffix+"_"+channel+"_2k"
    for role in GANTRY_LAYERS:yield "Imported/Surfaces/M_Gantry"+role
    for key,stem in GANTRY_MODELS.items():
        path=f"Imported/Gantry/Bay{key}/"
        yield path+"StaticMeshes/Bay"+key
        if not stem:continue
        yield path+"Materials/"+stem
        if key=="Refuge":yield path+"Materials/FrostedGlass"
        for channel in ("diff","nor_gl","arm"):
            yield path+"Textures/"+stem+"_"+channel+"_2k"
        if key in ("Refuge","Pendant"):yield path+"Textures/"+stem+"_emissive_2k"
    for role in EXCHANGE_LAYERS:yield "Imported/Surfaces/M_Exchange"+role
    for kind in ("Lamp","Handset"):
        yield f"Imported/Exchange/{kind}/Exchange{kind}/StaticMeshes/Exchange{kind}"
    lamp="Imported/Exchange/Lamp/ExchangeLamp/"
    for part in ("mounted_fluorescent_lights","mounted_fluorescent_lights_glass"):
        yield lamp+"Materials/"+part
    for suffix in ("diff","nor_gl","metal-mounted_fluorescent_lights_rough","emission"):
        yield lamp+"Textures/mounted_fluorescent_lights_"+suffix
    phone="Imported/Exchange/Handset/ExchangeHandset/"
    yield phone+"Materials/office-desk-phone"
    for suffix in ("color","normal","orm"):
        yield phone+"Textures/office-desk-phone_"+suffix+"_256"
    yield "Imported/Sets/Squall/squall"
    for name in THERMAL_MASTERS:yield "Imported/Surfaces/"+name
    for key in ("Sinter/calcite","ScreePool/flint"):
        for tail in ("","-n","-arm"):yield "Imported/Surfaces/"+key+tail
    for name in GARDEN_MASTERS:yield "Imported/Surfaces/"+name
    for key in ("WetDuff/mud_forest","GiantBark/metasequoia_bark","ClutchRoots/roots"):
        for tail in ("-color","-normal","-arm"):yield "Imported/Surfaces/"+key+tail
    for key in CAVE_INPUTS:
        for tail in ("","-n","-arm"):yield "Imported/Surfaces/"+key+tail
    for name in (*CAVE_MASTERS,*DIVE_MASTERS,*DIVE_INPUTS):yield "Imported/Surfaces/"+name
    for key,stem in (("Bow","shipwreck_bow"),("BellCab","submersible"),("SeaArch","cave_entrance")):
        for channel in ("normal","color"):yield f"Imported/Diving/{key}/{key}/Textures/{stem}_lod0_{channel}"
    yield from CAPE_INPUTS
    for key in CAPE_MASTERS:yield "Imported/Surfaces/"+key
    for key in ("StingingGrass/grass","GraveMoss/moss","Washout/mud","Scree/shale","Tarnish/lichen"):
        for suffix in ("","-n","-arm"):yield "Imported/Surfaces/"+key+suffix
    for key in SHORE:
        yield "Imported/Surfaces/Shore/"+key
    for name in SHORE_MASTERS:yield "Imported/Surfaces/"+name
    for key in ("LimeStucco/white","NursesTile/ward","StormRunoff/rain","Wrack/bank","Mangrove/leaf",
                "BasaltReef/reef","Strand/sand","Foreshore/tide","RoseSand/dry","Littoral/shore"):
        for suffix in ("","-n","-arm"):
            yield "Imported/Surfaces/"+key+suffix
    for key in ALPINE:
        yield "Imported/Surfaces/Alpine/"+key
    for name in ALPINE_MASTERS:
        yield "Imported/Surfaces/"+name
    for key,atlas in VINES.items():
        yield "Imported/Surfaces/M_Bower_"+key
        yield f"Imported/Aerie/{key}/{key}/StaticMeshes/{key}"
        for suffix in ("color","normal"):
            yield f"Imported/Aerie/{key}/{key}/Textures/{atlas}_{suffix}"
    for folder,key,mat in (("Summit","WindSlab","snowbank_lod0"),("Aerie","SkyLadder","ladder_wood_0")):
        root=f"Imported/{folder}/{key}/{key}"
        yield root+"/StaticMeshes/"+key
        yield root+"/Materials/"+mat
    for key in ("SilverRail/rail","QuayOak/deck","WakeOak/weathered","MossBeam/lichen","Drift/drift","Snowprint/print","Firn/wind","Basalt/rock"):
        for suffix in ("","-arm","-n"):
            yield "Imported/Surfaces/"+key+suffix
    for channel in ("Color","NormalGL","Roughness"):
        yield "Imported/Surfaces/Ice/Ice003_2K-JPG_"+channel
    for key,slots in STRATA.items():
        yield formation(key)+"/StaticMeshes/"+key
        for i,name in enumerate(slots):
            yield formation(key)+"/Materials/"+name
            yield f"Imported/Surfaces/M_Strata_{key}_{i}"
    for key in (*CROSSING,*CROSSING_MASTERS):
        yield "Imported/Surfaces/Crossing/"+key
    for key,path in terminal_instances():
        yield path
    for key in (*TERMINAL,"Sandbar","Eroded"):
        yield "Imported/Surfaces/M_"+key
    yield "Imported/Creatures/SandSpirit/SandSpirit/Materials/old_caucasian_male_001"
    for key,(group,instance,material) in PROPS.items():
        root=f"Imported/{group}/{key}/{key}"
        yield root+"/StaticMeshes/"+key
        yield root+"/Materials/"+instance
        yield "Imported/Surfaces/"+material
    for suffix in ("","-n","-arm"):
        yield "Imported/Surfaces/Hide/brown_leather"+suffix
    for key,path in pipe_instances():
        yield path
    for key in PIPEWORK:
        yield "Imported/Surfaces/M_"+key
    for key in SEWERS:
        yield sewer_asset(key)
    for key,path in city_instances():
        yield path
    for key in TRANSIT:
        yield "Imported/Surfaces/M_"+key
    for path in sorted(set(TRANSIT.values())|{v[0] for group in (PIPEWORK,TERMINAL) for v in group.values()}):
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

def graph_signature(project):
    records={}
    for name in assets():
        stat=(project/"Content"/(name+".uasset")).stat()
        records[name]=(stat.st_size,stat.st_mtime_ns)
    from hashlib import sha256
    # A restored level can predate the cable fix even when all shader
    # packages have the expected signatures. Check the small map as well.
    for code in ("L000","L001","L023","L035","L003","L069","L009","L010","L094","L074","L005","L054","L109","L011","L034","L002","L004","L036","L046","L093","L063","L188","L048","L097","L007","L008","L027","L037","L115","L006"):
        records["Generated/"+code]=sha256((project/"Content/Generated"/(code+".umap")).read_bytes()).hexdigest()
    shaders={key:sha256((project/"Content/Python"/key).read_bytes()).hexdigest() for key in FINISH_FILES}
    sources={key:sha256((project/"Scans/Crossing"/key).read_bytes()).hexdigest() for key in crossing_sources()}
    sources.update({"Alpine/"+key:sha256((project/"Scans/Alpine"/key).read_bytes()).hexdigest()
                    for key in ("sources.json",*(stem+".jpg" for stem in ALPINE))})
    sources.update({"Shore/"+key:sha256((project/"Scans/Shore"/key).read_bytes()).hexdigest()
                    for key in ("sources.json",*(stem+".jpg" for stem in SHORE))})
    sources.update({"Exchange/"+key:sha256((project/"Scans/Exchange"/key).read_bytes()).hexdigest()
                    for key in EXCHANGE_FILES})
    sources.update({"Gantry/"+key:sha256((project/"Scans/Gantry"/key).read_bytes()).hexdigest()
                    for key in GANTRY_FILES})
    sources.update({"CallPoint/"+key:sha256((project/"Scans/CallPoint"/key).read_bytes()).hexdigest()
                    for key in PARK_FILES})
    sources.update({"Switchroom/"+key:sha256((project/"Scans/Switchroom"/key).read_bytes()).hexdigest()
                    for key in SWITCH_FILES})
    sources.update({"Mill/"+key:sha256((project/"Scans/Mill"/key).read_bytes()).hexdigest()
                    for key in MILL_FILES})
    for group,files in (("Cutting",CUTTING_FILES),("Windscreen",GLASS_FILES),("Verge",VERGE_FILES),("Furrow",FURROW_FILES),("Toytown",TOYTOWN_FILES),("Footlights",FOOTLIGHT_FILES),("Porter",PORTER_FILES),
                        ("Ballast",BALLAST_FILES),("Shoal",SHOAL_FILES),("Orderly",ORDERLY_FILES),("Crosswalk",DISPATCH_FILES),
                        ("Outfall",OUTFALL_FILES),("Feedline",FEEDLINE_FILES),("ContactDesk",CONTACT_FILES),("Concourse",CONCOURSE_FILES),("Wadi",WADI_FILES),("Whiteout",WHITEOUT_FILES),("Stillness",STILLNESS_FILES),("Sickbay",SICKBAY_FILES),("Shallows",SHALLOWS_FILES),("Keeper",KEEPER_FILES),("Hadal",HADAL_FILES),("Fissure",FISSURE_FILES),("Crown",CROWN_FILES),("Caldera",CALDERA_FILES),("Glaze",GLAZE_FILES),("RecordRoom",FOLIO_FILES),("QuietRoom",QUIET_FILES)):
        sources.update({group+"/"+key:sha256((project/"Scans"/group/key).read_bytes()).hexdigest()
                        for key in files})
    return json.dumps([31,EXPECTED,CLINIC,PIER,TRANSIT,BAYS,PIPEWORK,TERMINAL,PROPS,STRATA,
                       sources,shaders,records],sort_keys=True)

# These scans are not power-of-two on one axis. With a single uncompressed
# mip even distant theatre seats sample the largest level of all three maps.
# Do not apply this to film negatives, UI, or explicitly authored mip chains.
def tiled_scans():
    for stem in ("Footlights/Damask","Footlights/Velour","Cutting/Shutter",
                 "Sickbay/Drape","Sickbay/Cotton","Whiteout/Ripstop"):
        for channel in ("Color","NormalDX","Masks"):
            yield "Imported/Surfaces/"+stem+channel
    for suffix in ("","-arm","-n"):
        yield "Imported/Surfaces/Canvas/denim_fabric_05"+suffix


def stream_scans(u,load,write):
    # UE rounds each axis UP independently, without padding a seam into the
    # tile. All three channels keep their original UVs and sampler types.
    options={"power_of_two_mode":u.TexturePowerOfTwoSetting.STRETCH_TO_POWER_OF_TWO,
             "mip_gen_settings":u.TextureMipGenSettings.TMGS_FROM_TEXTURE_GROUP,
             "never_stream":False}
    touched=0
    for path in tiled_scans():
        tex=load(path)
        if not tex:
            raise RuntimeError("Missing tiled texture "+path)
        if write and any(tex.get_editor_property(k)!=v for k,v in options.items()):
            for k,v in options.items():
                if tex.get_editor_property(k)!=v:
                    tex.set_editor_property(k,v)
            if not u.EditorAssetLibrary.save_loaded_asset(tex,False):
                raise RuntimeError("Could not save tiled texture "+path)
            touched+=1
        if any(tex.get_editor_property(k)!=v for k,v in options.items()):
            raise RuntimeError("Missing streaming mips on "+path)
    u.log(f"Tiled scans: updated {touched} textures")


def signature(project):
    return "streaming-scans-v1\n"+graph_signature(project)


def update_mode(project):
    # On a clean v31 import all the material graphs are already correct.
    # Only migrate the tiling scans and rebind duplicate texture references.
    try:
        current=stamp(project).read_text(encoding="utf8")
        wanted=signature(project)
        if current==wanted:
            return "verify"
        graph=wanted.partition("\n")[2]
        if current in (graph,"shared-textures-v1\n"+graph):
            return "share"
    except (OSError,UnicodeError):
        pass
    return "repair"


def ready(project):
    return update_mode(project)=="verify"


def share_textures(u,write):
    registry=u.AssetRegistryHelpers.get_asset_registry()
    registry.search_all_assets(True)
    assets=registry.get_assets_by_path("/Game/Imported",recursive=True)
    materials=[item.get_asset() for item in assets if str(item.asset_class_path.asset_name)
               in ("Material","MaterialInstanceConstant")]
    if not materials or not all(materials):
        raise RuntimeError("Failed to load imported materials for texture comparison")
    changed=u.DAMapAuthor.share_imported_textures(materials,write)
    if not changed:
        return
    if not write:
        raise RuntimeError("Shared texture references did not persist: "+changed[0].get_path_name())
    if not u.EditorAssetLibrary.save_loaded_assets(changed,False):
        raise RuntimeError("Could not save materials with shared textures")
    u.log(f"Saved {len(changed)} materials with shared textures")

def check_or_repair():
    import unreal as u
    project=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
    sys.path.insert(0,str(project/"Content/Python"))
    import surfaces as s
    import culvert_map,erg_surfaces,dive_light
    marker=stamp(project)
    mode=update_mode(project)
    fix=mode=="repair"
    # Some editor versions return zero even when the Python script aborts.
    # Never leave an old stamp in place across a failed reload check.
    marker.unlink(missing_ok=True)
    import crossing_finish
    wadi=crossing_finish.import_scans(project,WADI_TEXTURES,fix,lambda key:s.L.load_asset("/Game/"+key),"Wadi")
    u.log("CastBindings mode="+("repair" if fix else "reload"))
    for name,expected in EXPECTED.items():
        mesh=s.L.load_asset("/Game/"+mesh_path(name))
        if not mesh:raise RuntimeError("Missing skeletal mesh "+name)
        if fix:
            if name in SKINS:s.skin(mesh,name)
            elif name=="Passenger":s.passenger(mesh,s.L.load_asset(s.FOLDER+"/Wear/dirty_carpet"))
            elif name=="Whisker":culvert_map.pelage(s,mesh)
            elif name=="Agnathan":dive_light.eel(mesh)
            elif name=="SandSpirit":erg_surfaces.spirit(mesh,wadi)
        paths=[v.get_editor_property("material_interface").get_path_name()
               for v in mesh.get_editor_property("materials")]
        if len(paths)!=len(expected) or not all(
            path==(s.FOLDER+"/"+key+"."+key) if key.startswith("M_") else path.endswith("."+key)
            for path,key in zip(paths,expected)):
            raise RuntimeError(f"Wrong materials on {name}: {paths}")
        if name=="Passenger":
            skin=s.L.load_asset(s.FOLDER+"/M_Witness")
            for pin in (s.P.MP_BASE_COLOR,s.P.MP_NORMAL,s.P.MP_ROUGHNESS,s.P.MP_AMBIENT_OCCLUSION):
                if not s.E.get_material_property_input_node(skin,pin):
                    raise RuntimeError(f"Missing passenger surface input {pin}")
            if s.E.get_material_property_input_node(skin,s.P.MP_EMISSIVE_COLOR):
                raise RuntimeError("Passenger hide must remain non-emissive")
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
    import pipework_finish
    pipework_finish.apply(PIPEWORK,pipe_instances(),fix,load)
    import crossing_finish
    crossing_finish.apply(project,TERMINAL,terminal_instances(),CROSSING,CROSSING_MASTERS,PROPS,fix,load,wadi)
    for key,slots in STRATA.items():
        crossing_finish.formation(key,formation(key),slots,fix,load,wadi)
    import alpine_finish
    ridge=crossing_finish.import_scans(project,WHITEOUT_TEXTURES,fix,load,"Whiteout")
    timber=crossing_finish.import_scans(project,STILLNESS_TEXTURES,fix,load,"Stillness")
    alpine_finish.apply(project,ALPINE,ALPINE_MASTERS,VINES,fix,load,ridge,timber)
    import shore_finish
    shore_finish.apply(project,SHORE,SHORE_MASTERS,fix,load)
    import beacon_light
    moon,cloud,waves=map(load,CAPE_INPUTS)
    if fix:
        beacon_light.firmament(moon,cloud)
        beacon_light.sea(cloud,waves,beacon_light.GLINT,sky_projection=beacon_light.cloud_ray)
        beacon_light.heath()
    for name in CAPE_MASTERS:
        mat=load("Imported/Surfaces/"+name)
        pins=[s.P.MP_EMISSIVE_COLOR] if name=="M_Crescent" else [s.P.MP_BASE_COLOR,s.P.MP_NORMAL,s.P.MP_ROUGHNESS]
        if name=="M_LunarSea":pins.extend([s.P.MP_WORLD_POSITION_OFFSET,s.P.MP_EMISSIVE_COLOR])
        for pin in pins:
            if not s.E.get_material_property_input_node(mat,pin):
                raise RuntimeError(f"Unconnected lighthouse input {name} {pin}")
        u.log("CapeMaterials "+name+" PASS")
    if fix:
        dive_light.damp()
        dive_light.seabed()
        dive_light.bubble()
        for key,stem in dive_light.HULLS:dive_light.weathered(key,stem)
    for name in DIVE_MASTERS:
        mat=load("Imported/Surfaces/"+name)
        pins=[s.P.MP_BASE_COLOR,s.P.MP_ROUGHNESS]
        if name=="M_ObservationDome":pins.append(s.P.MP_OPACITY)
        else:pins.extend((s.P.MP_NORMAL,s.P.MP_AMBIENT_OCCLUSION))
        if name in ("M_WaterloggedBow","M_WaterloggedBellCab"):pins.append(s.P.MP_METALLIC)
        for pin in pins:
            if not s.E.get_material_property_input_node(mat,pin):
                raise RuntimeError(f"Unconnected diving material input {name} {pin}")
        if s.E.get_material_property_input_node(mat,s.P.MP_EMISSIVE_COLOR):
            raise RuntimeError("Underwater equipment and floor must not glow "+name)
        u.log("DiveMaterials "+name+" PASS")
    limestone=crossing_finish.import_scans(project,FISSURE_TEXTURES,fix,load,"Fissure")
    if fix:
        import karst_light
        karst_light.lime(limestone)
        karst_light.timber(limestone)
        karst_light.caisson()
        for oil in (True,False):karst_light.pool(oil,limestone)
    for name in CAVE_MASTERS:
        mat=load("Imported/Surfaces/"+name)
        for pin in (s.P.MP_BASE_COLOR,s.P.MP_NORMAL,s.P.MP_ROUGHNESS,s.P.MP_AMBIENT_OCCLUSION):
            if not s.E.get_material_property_input_node(mat,pin):
                raise RuntimeError(f"Unconnected cave material input {name} {pin}")
        if s.E.get_material_property_input_node(mat,s.P.MP_EMISSIVE_COLOR):
            raise RuntimeError("Cave rock, wood and water must not glow "+name)
        u.log("CaveMaterials "+name+" PASS")
    crown_scans=crossing_finish.import_scans(project,CROWN_TEXTURES,fix,load,"Crown")
    if fix:
        import canopy_light
        for layer in ("Loam","Trunk","Runner","Brook"):canopy_light.skin(layer,crown_scans)
        canopy_light.pollen()
        canopy_light.basket_wood(crown_scans)
    for name in GARDEN_MASTERS:
        mat=load("Imported/Surfaces/"+name)
        pins=[s.P.MP_BASE_COLOR]
        if name=="M_Apology":pins.append(s.P.MP_EMISSIVE_COLOR)
        else:
            pins.extend((s.P.MP_NORMAL,s.P.MP_ROUGHNESS,s.P.MP_AMBIENT_OCCLUSION))
            if s.E.get_material_property_input_node(mat,s.P.MP_EMISSIVE_COLOR):
                raise RuntimeError("Floor and bark must not glow "+name)
        for pin in pins:
            if not s.E.get_material_property_input_node(mat,pin):
                raise RuntimeError(f"Unconnected garden material input {name} {pin}")
        u.log("GardenMaterials "+name+" PASS")
    glaze_scans=crossing_finish.import_scans(project,GLAZE_TEXTURES,fix,load,"Glaze")
    import bath_light
    if fix:
        for tile in bath_light.SETS:bath_light.glaze(tile,glaze_scans)
        bath_light.shallow()
    for name in GLAZE_MASTERS:
        mat=load("Imported/Surfaces/"+name)
        props=(s.P.MP_NORMAL,s.P.MP_BASE_COLOR,s.P.MP_ROUGHNESS)
        if any(not s.E.get_material_property_input_node(mat,pin) for pin in props):
            raise RuntimeError("Unconnected bath layer "+name)
        if name=="M_BathBackwash":
            for prop in ("Clear","Sealed","FloatX","FloatY","BathClock","ResponseWeight"):
                if u.Name(prop) not in s.E.get_scalar_parameter_names(mat):raise RuntimeError("Missing wave input "+prop)
            if u.Name("BasinResponse") not in s.E.get_texture_parameter_names(mat):
                raise RuntimeError("Missing Level 37 surface response")
    u.log("Glaze check PASS three lined shells, current, wake and wind-up")
    caldera_scans=crossing_finish.import_scans(project,CALDERA_TEXTURES,fix,load,"Caldera")
    import thermal_light
    if fix:
        thermal_light.finish(load("Imported/Sets/Squall/squall"),caldera_scans)
    for name in THERMAL_MASTERS:
        mat=load("Imported/Surfaces/"+name)
        p=s.P
        if name in ("M_QuarryWater","M_RillVeil"):
            pins=(p.MP_NORMAL,p.MP_ROUGHNESS,p.MP_BASE_COLOR,p.MP_OPACITY,p.MP_REFRACTION,p.MP_WORLD_POSITION_OFFSET)
            if not mat.get_editor_property("screen_space_reflections"):
                raise RuntimeError("Missing thermal water reflections "+name)
        elif name=="M_ObsidianZenith":pins=(p.MP_EMISSIVE_COLOR,)
        elif name=="M_HotSpringPlume":pins=(p.MP_EMISSIVE_COLOR,p.MP_OPACITY)
        else:
            pins=(p.MP_NORMAL,p.MP_ROUGHNESS,p.MP_BASE_COLOR,p.MP_EMISSIVE_COLOR)
            if name=="M_TravertineRun":
                thermal_light.check_sinter(mat)
                pins+=(p.MP_AMBIENT_OCCLUSION,)
        for pin in pins:
            if not s.E.get_material_property_input_node(mat,pin):
                raise RuntimeError(f"Unconnected thermal material input {name} {pin}")
        u.log("ThermalMaterials "+name+" PASS")
    import canopy_map
    canopy_map.clear_old_cable()
    canopy_map.finish_dock()
    import exchange_map
    exchange_map.apply(project,fix,EXCHANGE_LAYERS)
    import gantry_map
    gantry_map.apply(project,fix,GANTRY_MODELS,GANTRY_LAYERS)
    import park_map
    park_map.apply(project,fix,PARK_MODELS,PARK_LAYERS)
    import switch_map
    switch_map.apply(project,fix,SWITCH_MODELS,SWITCH_LAYERS,MILL_TEXTURES)
    import motor_map
    motor_map.apply(project,fix,CUTTING_LAYERS,CUTTING_TEXTURES)
    import street_map
    street_map.apply(project,fix,VERGE_LAYERS,VERGE_TEXTURES)
    import furrow_map
    furrow_map.apply(project,fix,FURROW_LAYERS,FURROW_TEXTURES)
    import toytown_map
    toytown_map.apply(project,fix,TOYTOWN_LAYERS,TOYTOWN_TEXTURES)
    import footlights_map
    footlights_map.apply(project,fix,FOOTLIGHT_LAYERS,FOOTLIGHT_TEXTURES)
    import porter_map
    porter_map.apply(project,fix,PORTER_LAYERS,PORTER_TEXTURES)
    import ballast_map
    ballast_map.apply(project,fix,BALLAST_LAYERS,BALLAST_TEXTURES)
    import orderly_map
    orderly_map.apply(project,fix,ORDERLY_LAYERS,ORDERLY_TEXTURES)
    import dispatch_map
    dispatch_map.apply(project,fix,DISPATCH_LAYERS,DISPATCH_TEXTURES)
    import outfall_map
    outfall_map.apply(project,fix,OUTFALL_LAYERS,OUTFALL_TEXTURES)
    import feedline_map
    feedline_map.apply(project,fix,FEEDLINE_LAYERS,FEEDLINE_TEXTURES)
    import contact_map
    contact_map.apply(project,fix,CONTACT_LAYERS,CONTACT_TEXTURES)
    import concourse_map
    concourse_map.apply(project,fix,CONCOURSE_LAYERS,CONCOURSE_TEXTURES)
    import whiteout_map
    whiteout_map.apply(fix,ridge,load)
    import stillness
    stillness.apply(fix,timber,load)
    import sickbay
    ward_scans=crossing_finish.import_scans(project,SICKBAY_TEXTURES,fix,load,"Sickbay")
    sickbay.apply(fix,ward_scans,load)
    import shallow_map
    ebb=crossing_finish.import_scans(project,SHALLOWS_TEXTURES,fix,load,"Shallows")
    shallow_map.apply(project,fix,ebb,load,SHALLOWS_MESHES)
    import keeper
    burial=crossing_finish.import_scans(project,KEEPER_TEXTURES,fix,load,"Keeper")
    keeper.apply(project,fix,burial,load)
    import hadal
    bottom=crossing_finish.import_scans(project,HADAL_TEXTURES,fix,load,"Hadal")
    hadal.apply(fix,bottom,load)
    import fissure
    fissure.apply(fix,limestone,load)
    import crown
    crown.apply(fix,load)
    import caldera
    caldera.apply(fix,caldera_scans,load)
    bath_light.seat_grates(fix)
    folio_scans=crossing_finish.import_scans(project,FOLIO_TEXTURES,fix,load,"RecordRoom")
    import folio
    folio.apply(fix,folio_scans,load)
    quiet_scans=crossing_finish.import_scans(project,QUIET_TEXTURES,fix,load,"QuietRoom")
    import quiet
    quiet.apply(fix,quiet_scans,load)
    stream_scans(u,load,mode!="verify")
    share_textures(u,mode!="verify")
    marker.write_text(signature(project),encoding="utf8")

if __name__=="__main__":
    check_or_repair()
