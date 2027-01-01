"""Prepare original licensed assets for UE Interchange, without resizing maps."""
from pathlib import Path
import hashlib
import json
import os
import subprocess
import bpy
from creatures import prepare_cast
from equipment import equipment
from karst import passage
from garage import floors, sedan
from motor import cabin,bake
import suburb
import farm
import motion
import footlight
import hotel
import ward
import city
import culvert
import utility
import office
import airport
import desert
import summit
import aerie
import court
import littoral
import beacon
import submerged
import pothole
import canopy
import thermal
import concourse
import archive_kit
import echo_kit
import sand_steps
from mathutils import Vector

project = Path(__file__).resolve().parents[1]
root = project.parents[1]
public = project / "SourceAssets"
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


def mesh(key, name, group="models", target_set="models", members=None, pivot="base", clean=None):
    local = target_set in ("garage","power","highway","suburb","pasture","stage","hotel","tide","ward") or group in ("City","Utility","Office","Airport","Desert","Bath","Archive","Echo","Dispatch","Pockets")
    base = project/"Scans" if local else public
    path = base / group / (name + ".glb")
    if group=="models":
        url = "https://polyhaven.com/a/" + name
        assert url in credits, url
    else:
        cert=json.loads((base/group/"sources.json").read_text(encoding="utf8"))[path.name]
        assert cert["sha256"]==digest(path),path
        assert cert["license"]=="CC0-1.0" or (cert["license"]=="CC BY 4.0" and cert["source"] in credits)
        url=cert["source"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    objects = [ob for ob in bpy.context.scene.objects if ob.type == "MESH"]
    if members:
        objects=[ob for ob in objects if ob.name in members]
        if len(objects)!=len(members):
            raise ValueError(f"{name} missing part {members}")
    assert objects
    if clean: clean(objects)
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        # A standalone wheel can inherit the entire boiler room transform.
        # Bake the parent before centering; exporting it would move the handle
        # and its collision several metres away from the valve stem in UE.
        if target_set in ("tide","ward","city","culvert","utility","office","airport","desert","summit","aerie","court","littoral","island","grass","submerged","sink","arboretum","thermal","natatorium","archive","echo","dispatch","pockets"):
            # The cot back, left wheel and oar carry animated pivots. Join
            # their evaluated rest pose once, without the first part's node
            # transform being applied a second time when exporting.
            world=ob.matrix_world.copy()
            ob.animation_data_clear()
            ob.parent=None
            ob.matrix_world=world
        elif members and ob.parent:
            world=ob.matrix_world.copy()
            ob.parent=None
            ob.matrix_world=world
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    ob = bpy.context.active_object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    # Place machinery on the floor, rotate the wheel around its axle.
    bounds = [Vector(v) for v in ob.bound_box]
    center = sum(bounds, Vector()) / len(bounds)
    if pivot=="base": center.z = min(v.z for v in bounds)
    for v in ob.data.vertices:
        v.co -= center
    ob.data.update()
    ob.name = ob.data.name = key
    target = out / (key + ".glb")
    bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", use_selection=True,
                              export_image_format="AUTO", export_animations=False)
    manifest.setdefault(target_set,{})[key] = dict(source=url, original=digest(path), file=target.name,
                                    originalPath=str(path.relative_to(base).as_posix()),
                                    triangles=len(ob.data.loop_triangles), meters=list(ob.dimensions))


material("Brocade","Wallpaper10",[.45,.16,.136])
material("Pile","Carpet015",[.87,.71,.61])
material("Paper", "Wallpaper6", [.92, .74, .38])
material("Felt", "Carpet016", [.55, .46, .33])
material("Ceiling", "OfficeCeiling001", [.91, .79, .50])
material("Trim", "Metal032", [.42, .36, .28])
poly_surface("Hide","brown_leather",[.10,.14,.21])
poly_surface("Wear", "dirty_carpet", [1,1,1])
poly_surface("BayFloor", "concrete_floor_worn_02", [.58,.69,.74], .74)
poly_surface("Shutter", "rusty_metal_sheet", [.64,.68,.71])
poly_surface("Poured", "concrete", [.74,.77,.78])
poly_surface("Sidewalk","concrete_pavement_02",[.73,.74,.68])
poly_surface("Rail", "metal_plate_02", [.75,.76,.73])
poly_surface("Tile","floor_tiles_08",[.76,.94,1.])
mud=json.loads((public/"field/sources.json").read_text(encoding="utf8"))
bed={"color":"brown_mud_02.jpg","normalgl":"brown_mud_02-n.jpg","arm":"brown_mud_02-arm.jpg"}
for file in bed.values():
    assert mud[file]["license"]=="CC0-1.0" and mud[file]["sha256"]==digest(public/"field"/file)
manifest["surfaces"]["Shingle"]=dict(source="https://polyhaven.com/a/brown_mud_02",
                  maps=bed,directory="../field",hashes={f:mud[f]["sha256"] for f in bed.values()},tint=[.56,.66,.71])
path_maps={"color":"grass_path_2.jpg","normalgl":"grass_path_2-n.jpg","arm":"grass_path_2-arm.jpg"}
for file in [*path_maps.values(),"cloud.hdr"]:
    assert mud[file]["license"]=="CC0-1.0" and mud[file]["sha256"]==digest(public/"field"/file)
manifest["surfaces"]["Track"]=dict(source=mud["grass_path_2.jpg"]["source"],maps=path_maps,
    directory="../field",hashes={f:mud[f]["sha256"] for f in path_maps.values()},tint=[.67,.67,.54])
poly_surface("Linoleum","old_linoleum_flooring_01",[.56,.69,.68])
poly_surface("Chalk","painted_plaster_wall",[.77,.82,.76])
poly_surface("WainscotTile","long_white_tiles",[.27,.57,.56])
poly_surface("Acoustic","ceiling_interior",[.66,.72,.7])
poly_surface("SaltOak","old_planks_02",[.64,.64,.57])
poly_surface("Tread","stair_planks",[.32,.49,.52])
poly_surface("Brine","peeling_painted_wall",[.42,.67,.77])
poly_surface("Flake","weathered_peeling_timber",[.47,.54,.54])
poly_surface("StageOak","old_planks_02",[.65,.52,.46])
poly_surface("Canvas","denim_fabric_05",[1.,1.,1.])
poly_surface("Verge","grass_ground",[.54,.61,.42])
poly_surface("Asphalt","asphalt_02",[.59,.64,.70])
poly_surface("Masonry", "brown_brick_02", [.64,.61,.55])
face=project/"Scans/RockFace03"
certificate=json.loads((face/"source.json").read_text())
assert certificate["license"]=="CC0-1.0" and certificate["page"] in credits
for name,data in certificate["files"].items():
    assert digest(face/name)==data["sha256"]
scan={"color":"rock_face_03.jpg","normalgl":"rock_face_03-n.jpg","arm":"rock_face_03-arm.jpg"}
manifest["surfaces"]["Fault"]=dict(source=certificate["page"],maps=scan,scan="RockFace03",
    hashes={f:certificate["files"][f]["sha256"] for f in scan.values()},tint=[.75,.77,.79])
manifest["geometry"]={"Fault":passage(face/"rock_face_03-height.jpg",out,certificate["centimetres"]/100)}
sky=json.loads((public/"town/sources.json").read_text())["night.hdr"]
assert sky["license"]=="CC0-1.0" and sky["source"] in credits and digest(public/"town/night.hdr")==sky["sha256"]
manifest["skies"]={"Night":dict(file="town/night.hdr",source=sky["source"],original=sky["sha256"])}
coast=public/"tex/hd/secluded_beach.hdr"
assert hashlib.md5(coast.read_bytes()).hexdigest()=="3ecac05563374d2939e9585e678de834"
manifest["skies"]["Coast"]=dict(file="tex/hd/secluded_beach.hdr",source="https://polyhaven.com/a/secluded_beach",original=digest(coast))
manifest["skies"]["Cloud"]=dict(file="field/cloud.hdr",source=mud["cloud.hdr"]["source"],original=mud["cloud.hdr"]["sha256"])
rooftop=json.loads((public/"city/sources.json").read_text())["sky.hdr"]
assert rooftop["license"]=="CC0-1.0" and rooftop["source"] in credits and digest(public/"city/sky.hdr")==rooftop["sha256"]
manifest["skies"]["Rooftop"]=dict(file="city/sky.hdr",source=rooftop["source"],original=rooftop["sha256"])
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
for key,group,name in (
    ("Grate","city","street-gully-grate"),("Manhole","city","anti-slip-manhole-cover"),
    ("Bicycle","city","city-bicycle"),("Apartments","city","apartment-block"),
    ("Shrub","field","hazel-shrub"),("Alder","field","grey-alder"),
    ("Beech","garden","european-beech"),("Branches","garden","dead-branches"),
    ("Drain","court","covered-drain-channel-2-m"),("Vent","court","louvred-wall-vent"),
    ("Fan","court","wall-exhaust-fan"),("LightSwitch","court","white-light-switch"),
    ("Steam","deep","steam-pipe-run"),("Hose","deep","hose-reel"),
    ("Conduit","sewer","cable-riser"),("Pallet","sewer","wooden-pallet-grey"),
    ("Loom","sewer","hanging-cable-loom"),("Shard","karst","limestone-rock-small"),
    ("PoolArch","springs","tiled-pool-room-arched-wall"),
    ("Spire","karst","spire"),("Calcite","karst","column"),
    ("Boulder","karst","limestone-boulder-large"),("Ledge","karst","limestone-boulder-flat"),
    ("Granite","karst","broken-granite-boulder"),("Streetlight","city","city-street-lamp"),
    ("Shelter","city","glass-bus-shelter"),("Van","city","delivery-van"),
    ("Paddock","field","roundpole-fence"),("Corn","field","wheat-patch"),
    ("Fence","city","pedestrian-guardrail-straight"),("Ginkgo","city","ginkgo-tree"),
    ("Pole","city","concrete-utility-pole"),("Grass","field","meadow-grass-patch")):
    mesh(key,name,group,"sets")
parking=project/"Scans/CarPark"
building=parking/"parking-garage.glb"
cert=json.loads((parking/"sources.json").read_text())[building.name]
assert cert["license"]=="CC0-1.0" and digest(building)==cert["sha256"] and cert["source"] in credits
manifest["garage"]={k:dict(v, original=cert["sha256"], source=cert["source"],
                            originalPath="CarPark/"+building.name) for k,v in floors(building,out).items()}
car=parking/"family-sedan.glb"
cert=json.loads((parking/"sources.json").read_text())[car.name]
assert cert["license"]=="CC0-1.0" and digest(car)==cert["sha256"] and cert["source"] in credits
for key,v in sedan(car,out).items():
    manifest["garage"][key]=dict(v,original=cert["sha256"],source=cert["source"],originalPath="CarPark/"+car.name)
for key,source in {"Burnt":"wrecked-sedan","Pay":"parking-pay-station",
                   "Cables":"wall-cable-bundle-long","Bollard":"road-barrier","Mirror":"single-traffic-mirror-post"}.items():
    mesh(key,source,"CarPark","garage")
for key,source,parts in (
    ("Transformer","substation",("transformer_L",)), ("Switchyard","substation",("bays",)),
    ("Boiler","boiler-room",("Mesh_1","firebox_door_mesh","valve_wheel_1_mesh")),
    ("Vessel","boiler-room",("water_tank",)), ("Bleed","boiler-room",("valve_wheel_2_mesh",)),
    ("Manifold","boiler-room",("wall_pipe_run",)),
    ("PipeTray","rooftop-cable-tray",None), ("Exhaust","rooftop-exhaust-fan",None),
    ("Chimney","rooftop-vent-stacks",None), ("Rails","interior-stairs",("landing_rail_2m",)),
    ("Radiator","pressed-steel-convector-radiator",None), ("Hoist","engine-hoist-stand",None),
    ("Junction","wall-cable-bundle-short",None)):
    mesh(key,source,"Power","power",parts,"center" if key=="Bleed" else "base")
for key,name in (("WBeam","guardrail-section"),("EndCap","guardrail-end"),("Overpass","concrete-overpass"),
                 ("RoadPin","road-stud"),("Divider","concrete-block-barricade"),("RoadBed","four-lane-city-road-12-m"),
                 ("MotorLamp","highway-street-light"),("Cutting","road-cutting"),("Palisade","concrete-wall")):
    mesh(key,name,"Highway","highway")
mouth=project/"Scans/Highway/tunnel-portal.glb"
identity=json.loads((mouth.parent/"sources.json").read_text())[mouth.name]
assert identity["sha256"]==digest(mouth) and identity["license"]=="CC0-1.0"
boring=bake(mouth,out,[("Portal",lambda n:n!="liner_section",(0,0,0)),
                       ("Liner",lambda n:n=="liner_section",(0,1,0))])
for key,item in boring.items():
    item.update(source=identity["source"],original=digest(mouth),originalPath="Highway/"+mouth.name)
    manifest["highway"][key]=item
manifest["motor"]=cabin(public,out)
suburb.transfer(project,out,mesh,manifest)
farm.transfer(public,out,manifest)
for key,name in {"Mound":"low-termite-mound","Tankhouse":"water-tower","Cask":"wooden-barrel",
                 "DividerCloth":"torn-hospital-privacy-screen"}.items():
    mesh(key,name,"Harvest","pasture")
for key,name in {"Cine":"vintage_video_camera","CageLight":"industrial_caged_sconce"}.items():
    mesh(key,name,"models","optics")
farm.reel(project,public,out,manifest)
motion.transfer(project,public,out,manifest)
# Only the aerial rig is retained. The wooden stage is a floor with a
# working hatch. Keeping a second, solid deck here would seal the exit.
rig=("concert-stage_structure","line_array_L_mesh","line_array_R_mesh")+tuple(
    f"moving_head_{i}{suffix}_mesh" for i in range(1,11) for suffix in ("","_head"))
mesh("Rigging","concert-stage","Stage","stage",rig,clean=footlight.overhead)
for key,name in (("Velvet","linen-curtains-closed"),("Chair","restaurant-chair"),("Cordon","brass-rope-barrier"),
                 ("Wainscot","hotel-corridor-wall"),("Runner","hotel-corridor-floor"),("Cornice","hotel-corridor-ceiling")):
    mesh(key,name,"Stage","stage")
hotel.transfer(project,public,out,mesh,manifest)
for key,name in (
        ("OakFlight","oak-interior-staircase"),
        ("Balustrade","red-wooden-house-porch-railing"),
        ("Hurricane","storm-lantern"),
        ("StormSash","plaster-window-lining-2-m"),
        ("Pier","wooden-footbridge"),
        ("BoatLine","coiled-rope"),
        ("Dinghy","rowboat"),
        ("Drydock","salvage-workbench"),
        ("Gurney","abandoned-hospital-gurney"),
        ("Wheelchair","abandoned-folding-wheelchair"),
        ("Surgical","abandoned-instrument-trolley"),
        ("JettyBench","oak-plank-bench"),
        ("Mooring","ship-anchor"),
):
    mesh(key,name,"Tide","tide")
ward.transfer(mesh)
city.transfer(mesh,manifest,json.loads((project/"Scans/City/sources.json").read_text()))
culvert.transfer(mesh,manifest,public,digest)
utility.transfer(mesh,manifest,project,digest)
office.transfer(mesh,manifest,project)
airport.transfer(mesh,manifest,public,digest,out)
desert.transfer(mesh,manifest,public,digest,out)
summit.transfer(mesh,manifest,public,digest,out)
aerie.transfer(mesh,manifest,public,digest,out)
court.transfer(mesh,manifest,public,digest)
littoral.transfer(mesh,manifest,public,digest,out)
beacon.transfer(mesh,manifest,public,digest,out)
manifest["cast"]=prepare_cast(public,out)
submerged.transfer(mesh,manifest,public,out)
pothole.transfer(mesh,manifest,public,out,face/"rock_face_03-height.jpg")
canopy.transfer(mesh,manifest,project/"Scans/Garden",digest)
manifest["geometry"].update(canopy.landforms(out,project/"Scans/Garden"))
thermal.transfer(mesh,manifest,public,project/"Scans/Springs",digest)
manifest["geometry"].update(thermal.formations(out,project/"Scans/Springs"))
manifest["geometry"].update(thermal.flow(out))
concourse.transfer(mesh,manifest,public,project/"Scans/Bath",digest)
manifest["geometry"].update(concourse.baths(out))
archive_kit.transfer(mesh,manifest,public,project/"Scans/Archive",digest)
echo_kit.transfer(mesh,manifest,public,project/"Scans/Echo",digest)
# Keep the clock hands in their authored positions. The audio cassette is a
# separate prop lying flat on the desk, not standing beside the player.
mesh("DeskClock","alarm_clock_01","Dispatch","dispatch")
mesh("ShiftBook","binder_notebook","Dispatch","dispatch",members=["binder_notebook"])
mesh("DeskCamera","vintage_video_camera","Dispatch","dispatch")
mesh("PocketDeck","portable_cassette_player","Dispatch","dispatch",
     members=["portable_cassette_player","portable_cassette_player_lid"])
mesh("PocketTape","portable_cassette_player","Dispatch","dispatch",
     members=["portable_cassette_player_casette"],pivot="center")
mesh("Orchard","food_apple_01","Pockets","pockets")
mesh("RedSignal","signal_flashlight","Pockets","pockets")
manifest["equipment"]=equipment(public,out)
for key, name in {"Surf":"field/surf","Snap":"field/switch","Bell":"bell_01", "Relay":"switch_01", "Boots":"field/boots",
                  "Chain":"field/clank", "Lift":"machine_02", "Alarm":"field/cry10",
                  "Stalker":"field/growl10", "Catch":"metal_03",
                  "Shriek":"field/cry0", "Rattle":"field/growl0",
                  "HoundBark":"field/cry1","HoundSnarl":"field/growl1","Paws":"field/dog",
                  "BleedHiss":"field/hiss","SwitchArc":"field/shock","Stride":"field/stomp", "Crack":"field/bones","EngineCar":"field/cry3","ImpactCar":"metal_07",
                  "Drive":"field/engine","GlassHit":"glass_01","Crank":"weapon_change",
                  "OpenLatch":"door_open","ShutLatch":"door_close_02","Static":"noise_01",
                  "DeckTape":"field/record","Tilt":"field/mech","Puddle":"splash_01","Buzz":"field/hum",
                  "OakCreak":"field/wood","Wind":"field/air","Runoff":"field/water","Dirt":"field/grit","Pages":"field/page",
                  "Sluice":"field/splash","PassengerCry":"field/cry6","PassengerClose":"field/growl6",
                  "Ovation":"field/claps","Lament":"field/ghost","Call":"field/cry8","Drape":"field/swish",
                  "Wings":"field/wing","Rasp":"field/cry5","Elevator":"field/chime","Discard":"field/tile",
                  "CallBell":"field/beat","ClumpCry":"field/cry4","ClumpThroat":"field/growl4",
                  "ClumpPalm":"field/slime","ClumpHit":"field/smack","DullerCry":"field/cry11","DullerBreath":"field/breath"}.items():
    source = public / "audio" / (name + ".ogg")
    path = out / (key + ".wav")
    subprocess.run([os.getenv("FFMPEG","ffmpeg"), "-loglevel","error","-y","-i",str(source),
                    "-ac","1","-c:a","pcm_s16le",str(path)],check=True)
    manifest["sounds"][key] = dict(file=path.name, original=digest(source), source=name)
sand_steps.import_steps(project/'Scans',out,manifest['sounds'])
# Source recordings. Leave the initial sip and the swallow in one continuous take.
kit_sources=project/"Scans/Pockets"
for key,start,seconds,gain in (("AppleBite",.137,1.52,1.),("WaterSip",0.,2.24,6.)):
    source=kit_sources/(key+".mp3")
    cert=json.loads((kit_sources/"sources.json").read_text())[source.name]
    assert cert["license"]=="CC0-1.0" and cert["source"] in credits and cert["sha256"]==digest(source)
    path=out/(key+".wav")
    subprocess.run([os.getenv("FFMPEG","ffmpeg"),"-loglevel","error","-y","-i",str(source),"-ss",str(start),
                    "-t",str(seconds),"-af",f"volume={gain}dB","-ac","1","-c:a","pcm_s16le",str(path)],check=True)
    manifest["sounds"][key]=dict(file=path.name,original=digest(source),source=source.name,library="Pockets")
# Licensed recordings already delivered with the game. Keep stereo and
# the original sample rate and stream only the current chapter in UE.
records={}
for catalog in ("sources.txt","bonus-sources.txt"):
    records.update(json.loads((public/"audio"/catalog).read_text(encoding="utf8")))
for number in (0,1,35,3,69,9,10,94,74,5,54,109,11,34,2,4,36,46,93,63,188,48,97,7,8,23,27,37,115,6):
    rec=records[f"level-{number}"]
    source=public/"audio"/rec["file"]
    assert rec["license"] in ("CC0","CC-BY 3.0","CC BY 4.0") and rec["page"] in credits
    assert digest(source)==rec["renderedSha256"]
    key=f"Room{number:03d}"
    path=out/(key+".wav")
    subprocess.run([os.getenv("FFMPEG","ffmpeg"),"-loglevel","error","-y","-i",str(source),"-c:a","pcm_s16le",str(path)],check=True)
    manifest.setdefault("beds",{})[key]=dict(file=path.name,original=digest(source),
                           source=rec["file"],license=rec["license"],page=rec["page"])
(out / "assets.json").write_text(json.dumps(manifest, indent=2), encoding="utf8")
print("Prepared", {k:len(v) for k,v in manifest.items()})
