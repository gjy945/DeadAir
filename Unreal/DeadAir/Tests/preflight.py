"""Standalone transfer checks. No Unreal runtime needed or simulated."""
from pathlib import Path
import json
import struct
import sys
import wave
import hashlib
import subprocess
import tempfile
from collections import deque
from math import cos, sin, radians

project = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project / "Content/Python"))
import hall
import bay
import film
import basin
import north_slope
import strand
import skerry
import soundings
import re
route=(project/"Route.md").read_text(encoding="utf8")
listed={f"L{int(n):03d}" for n in re.findall(r"^\| Level (\d+) ",route,flags=re.M)}
assert listed==set(film.SLOTS) and len(listed)==sum(map(len,film.GROUPS.values()))==30
for key,(low,high,slope,world) in film.SURFACES.items():
    assert .1<slope<.8 and world>=450
    assert (.75<=low<high<=.92 or .25<=low<high<=.65),key

folder = project / "Saved/Transfer"
files = json.loads((folder / "assets.json").read_text(encoding="utf8"))
source = project / "SourceAssets"
trim = source / "tex/trim"
licenses = json.loads((trim / "sources.json").read_text(encoding="utf8"))
assert set(files["surfaces"])==set(film.SURFACES)|{"Wear"}
for key,entry in files["equipment"].items():
    mesh=source/("models/vintage_flashlight.glb" if key=="Inspection" else "cast/arms.glb")
    assert hashlib.sha256(mesh.read_bytes()).hexdigest()==entry["original"]
    assert entry["source"] in (project.parents[1]/"CREDITS.md").read_text()
    for name,digest in entry.get("maps",{}).items():
        assert hashlib.sha256((source/"tex/instrument"/name).read_bytes()).hexdigest()==digest
    raw=(folder/entry["file"]).read_bytes()
    doc=json.loads(raw[20:20+struct.unpack_from("<I",raw,12)[0]])
    assert len(doc["meshes"])==1 and len(doc["images"])>=3
    if key=="Glove":assert 3000<entry["triangles"]<5000
for name,record in files["sets"].items():
    original=source/record["originalPath"]
    cert=json.loads((original.parent/"sources.json").read_text())[original.name]
    assert cert["license"]=="CC0-1.0" or (cert["license"]=="CC BY 4.0" and cert["source"] in (project.parents[1]/"CREDITS.md").read_text())
    assert record["source"]==cert["source"]
    assert cert["sha256"]==record["original"]==hashlib.sha256(original.read_bytes()).hexdigest()
    assert (folder/record["file"]).is_file()
garage=files["garage"]
assert set(garage)=={"DeckBase","DeckSpan","DeckTop","EntryArm","ExitArm","Sedan","RimLeft","RimRight","Burnt","Pay","Mirror","Bollard","Cables"}
power=files["power"]
assert set(power)=={"Transformer","Switchyard","Boiler","Vessel","Bleed","Manifold","PipeTray","Exhaust","Chimney","Rails","Radiator","Hoist","Junction"}
highway=files["highway"]
assert set(highway)=={"Overpass","WBeam","EndCap","Cutting","Palisade","Liner","Portal","RoadPin","RoadBed","Divider","MotorLamp"}
assert highway["Portal"]["original"]==highway["Liner"]["original"]
assert abs(highway["RoadBed"]["meters"][1]-12)<.002 and highway["WBeam"]["meters"][0]>4
suburb=files["suburb"]
assert set(suburb)==set(("Jamb Leaf Shed TiltDoor Partition Passage Cladding Casement Quoin Boards Stoop "
    "Awning Roofing Gable Flue Steps Well Hedge Meter Letterbox Counter Hanging ColdBox Cot Drapes Closet Rocker").split())
assert len({d["original"] for d in suburb.values()})==24
assert suburb["Leaf"]["pivot"]==[-.45,.02,0] and suburb["Leaf"]["members"]==["door_mesh"]
assert suburb["TiltDoor"]["pivot"]==[0,-2.98,2.25] and suburb["TiltDoor"]["members"]==["garage_door_mesh"]
assert suburb["Jamb"]["original"]==suburb["Leaf"]["original"] and "door_mesh" not in suburb["Jamb"]["members"]
assert suburb["Shed"]["original"]==suburb["TiltDoor"]["original"] and "garage_door_mesh" not in suburb["Shed"]["members"]
assert suburb["Steps"]["meters"][0]<suburb["Well"]["meters"][0]
assert set(files["home"])==set("Radio Settee Tea Credenza Porcelain Lounge Cupboard Album Portrait Books Gutter Planter YardHose Hydrant".split())
farm=files["farm"]
assert set(farm)==set(("Tower Vane Rotor Store StoreLeft StoreRight Channel Gauge Barn BarnLeft BarnRight Tractor "
                       "Silos Bale Sack HandCart Reeds Poplar Trailer Barrow FarmWell").split())
assert farm["Vane"]["pivot"]==[0,0,7.77] and farm["Rotor"]["pivot"]==[0,-.66,7.77]
assert farm["StoreLeft"]["pivot"][0]==-farm["StoreRight"]["pivot"][0]==.73
assert all(2.<farm[k]["meters"][0]<2.1 for k in ("BarnLeft","BarnRight"))
assert farm["BarnRight"]["meters"][1]<.14
assert sum(farm[k]["triangles"] for k in ("BarnLeft","BarnRight","Barn"))==5598
assert set(files["pasture"])=={"Mound","Tankhouse","Cask","DividerCloth"}
town=files["town"]
assert len(town)==48 and len({rec["original"] for rec in town.values()})==32
for side in ("L","R"):
    leg,arm=town["WoodLeg"+side],town["WoodArm"+side]
    assert leg["original"]==arm["original"]==town["Uniform"]["original"]
    assert .118<leg["meters"][2]<.122 and leg["pivot"][2]==.146 and arm["pivot"][2]==.234
assert sum(v["triangles"] for v in town.values() if v["original"]==town["Uniform"]["original"])==96020
assert town["Grille"]["original"]==town["Castle"]["original"]
assert town["Grille"]["members"]==["portcullis_iron","portcullis_wood"]
assert not set(town["Roundabout"]["members"]).intersection(town["RideBase"]["members"])
assert len(town["Roundabout"]["members"]+town["RideBase"]["members"])==109
for leg in ("FL","FR","RL","RR"):
    assert town["Femur"+leg]["pivot"][2]==.5 and town["Shin"+leg]["pivot"][2]==.283
hill=files["geometry"]["Hills"]
raw=(folder/hill["file"]).read_bytes()
gltf=json.loads(raw[20:20+struct.unpack_from("<I",raw,12)[0]])
face=gltf["meshes"][0]["primitives"][0]
assert {"POSITION","NORMAL","TEXCOORD_0","COLOR_0"}<=face["attributes"].keys()
assert gltf["accessors"][face["indices"]]["count"]==hill["triangles"]*3
import hills
assert hills.height(16,-11)==0 and hills.height(27,11)==0 and hills.height(46,0)==2.4
assert hills.path(7.5,0)==1 and hills.path(27,7)==1 and hills.path(30,13)==0
assert max(abs(hills.height(x*.25,0)-hills.height(x*.25+.25,0)) for x in range(184))<.08
assert set(files["optics"])=={"Reel","Cine","CageLight","Pendant"}
stage=files["stage"]
assert set(stage)=={"Rigging","Velvet","Chair","Cordon","Wainscot","Runner","Cornice"}
assert stage["Rigging"]["triangles"]==32584 and stage["Chair"]["triangles"]==816
hotel=files["hotel"]
assert set(hotel)=={"CornicedBay","Coffer","Inlay","Flute","Marble","Taper","Passkey","Tulip","Crimson",
                    "NightLamp","Linen","Medallion","Tiles","GuestFrame","GuestLeaf","LiftHall","CarL","CarR","Porter"}
assert {a["originalPath"].split("/")[-1] for a in hotel.values()}==set(json.loads((project/"Scans/Hotel/sources.json").read_text()))
assert hotel["Tiles"]["triangles"]==18136 and hotel["Porter"]["triangles"]==12728
assert hotel["GuestFrame"]["triangles"]==948 and hotel["LiftHall"]["triangles"]==2018
assert hotel["GuestLeaf"]["triangles"]==622 and hotel["GuestLeaf"]["pivot"]==[-.45,.025,0]
assert hotel["CarL"]["pivot"]==hotel["CarR"]["pivot"]==[-1.2,.02,0]
assert hotel["CarL"]["members"]!=hotel["CarR"]["members"]
tide=files["tide"]
assert set(tide)=={"OakFlight","Balustrade","Hurricane","StormSash","Pier","BoatLine","Dinghy","Drydock",
                   "Gurney","Wheelchair","Surgical","JettyBench","Mooring"}
assert {a["originalPath"].split("/")[-1] for a in tide.values()}==set(json.loads((project/"Scans/Tide/sources.json").read_text()))
assert files["skies"]["Coast"]["source"]=="https://polyhaven.com/a/secluded_beach"
for image,expected in (("Hand.jpg","fa0e16f203728f2aa362f26cae70707538a475e2a05a3eca42ce7db32bc6cb8f"),
                       ("Chest.png","a43431b089a6dfab031c10eceef6c821e4f326913bf9015f73f4a1f0446d2be1")):
    assert hashlib.sha256((project/"Scans/Ward"/image).read_bytes()).hexdigest()==expected
ward=files["ward"]
assert set(ward)==set(("Admitting Drip Fallen Bed1 Bed2 Bed3 Bed4 MedicalL MedicalR Telemetry GridLight "
    "Rescue Smashed Trauma StationSink LabIsland DrawerBank Swivel Writing Bakelite Printer Display DutyClock "
    "Locker Wash Screen Optical Specimens Icebox Transit Tower Vials").split())
assert {a["originalPath"].split("/")[-1] for a in ward.values()}==set(json.loads((project/"Scans/Ward/sources.json").read_text()))
assert ward["Admitting"]["meters"][1]<1.8 and ward["MedicalL"]["triangles"]==ward["MedicalR"]["triangles"]==880
assert {"CallBell","ClumpCry","ClumpThroat","ClumpPalm","ClumpHit"}<=files["sounds"].keys()
city=files["city"]
city_sources=json.loads((project/"Scans/City/sources.json").read_text())
assert len(city)==38 and {Path(a["originalPath"]).name for a in city.values()}==set(city_sources)
assert files["skies"]["Rooftop"]["source"]=="https://polyhaven.com/a/rooftop_day"
for name,cert in city_sources.items():
    assert cert["license"]=="CC0-1.0"
    if cert.get("library"):
        assert cert["library"] in ("SourceAssets/city","SourceAssets/airport","SourceAssets/sewer")
        assert not (project/"Scans/City"/name).exists()
        stored=json.loads((source.parent/cert["library"]/"sources.json").read_text())[name]
        assert all(cert[k]==stored[k] for k in ("source","originalHash","sha256"))
leaves={"Shuttle"+k for k in ("FrontA","FrontB","Centre","Rear")}
assert all(abs(city[k]["anchor"][0]-119.575)<.02 for k in leaves)
assert abs(city["ShuttleCentre"]["meters"][1]-1.29)<.01
assert all(abs(a["anchor"][2]-42.)<.05 for k,a in city.items() if k.startswith("ShuttleTyre"))
assert sum(a["triangles"] for k,a in city.items() if k.startswith("Shuttle"))==36370
drains=files["culvert"]
assert set(drains)==set(("BarrelVault SquatVault BranchVault TurnVault EndVault SpoutVault OpenVault "
                       "Spanner Bags Shale Collapse ReachLadder Firebox ValveDrum").split())
assert drains["SquatVault"]["original"]==drains["BarrelVault"]["original"]
assert drains["SquatVault"]["triangles"]>drains["BarrelVault"]["triangles"]
utility=files["utility"]
assert set(utility)==set(("TubeBank FeedPumps ProcessRack Ducts Cooler Separator Headers Receiver "
                          "CabinetCart LoadingTruck Breather Gantry Bracing").split())
assert len({v["original"] for v in utility.values()})==7
assert {"Limewash","Oxide"}<=files["surfaces"].keys()
office=files["office"]
assert set(office)==set("Slats FilmCounter Microphone FilmTray CameraBody CameraStand Ticket CoatRail BagTrain CoatBench".split())
assert len({v["original"] for v in office.values()})==10 and {"CarbonPile","SmokePaint"}<=files["surfaces"].keys()
office_sources=json.loads((project/"Scans/Office/sources.json").read_text())
for key,shared in (("CarbonPile","Wear"),("SmokePaint","Chalk")):
    finish=files["surfaces"][key]
    assert finish["textureGroup"]==shared and finish["hashes"]==files["surfaces"][shared]["hashes"]
# Resolve as a clean import would. Developer machines may still contain
# textures from before the office began sharing carpet and plaster scans.
sys.path.insert(0,str(project/"Tools"))
import imported_materials
def check_surface_scans(recipes,instances):
    for recipe,path in instances:
        original=path.split("MI_")[1].split("_")[0]
        surface=files["surfaces"][original]
        folder=surface.get("textureGroup",original)
        atlas=recipes[recipe][0]
        for channel,suffix in (("color",""),("normalgl","-n"),("arm","-arm")):
            assert folder+"/"+Path(surface["maps"][channel]).stem==atlas+suffix,(recipe,channel)
    print("Clean-import bindings for",len(instances),"instances PASS.")
check_surface_scans(imported_materials.PIPEWORK,list(imported_materials.pipe_instances()))
check_surface_scans(imported_materials.TERMINAL,list(imported_materials.terminal_instances()))
crossing=project/"Scans/Crossing"
panel_sources=json.loads((crossing/"sources.json").read_text())
assert set(panel_sources)=={stem+".jpg" for stem in imported_materials.CROSSING}
for name,item in panel_sources.items():
    assert item["license"]=="CC0-1.0" and item["source"].startswith("https://ambientcg.com/a/")
    assert item["member"].endswith("_2K-JPG_"+("NormalDX" if "Normal" in name else "Opacity")+".jpg")
    assert hashlib.sha256((crossing/name).read_bytes()).hexdigest()==item["sha256"],name
alpine=project/"Scans/Alpine"
snow_sources=json.loads((alpine/"sources.json").read_text())
assert set(snow_sources)=={stem+".jpg" for stem in imported_materials.ALPINE}
for name,item in snow_sources.items():
    asset,label=("Snow013","Tracks") if name.startswith("Tracks") else ("Snow014","Powder")
    assert item["license"]=="CC0-1.0" and item["source"]=="https://ambientcg.com/a/"+asset
    assert item["member"]==asset+"_2K-JPG_"+name[len(label):]
    assert hashlib.sha256((alpine/name).read_bytes()).hexdigest()==item["sha256"],name
print("Snow cover: five ambientCG scans verified.")
shore=project/"Scans/Shore"
shore_sources=json.loads((shore/"sources.json").read_text())
assert set(shore_sources)=={stem+".jpg" for stem in imported_materials.SHORE}
for name,item in shore_sources.items():
    slug=next(v for prefix,v in (("Pier","wood_floor_deck"),("Weathering","blue_plaster_weathered"),
                               ("Porcelain","interior_tiles")) if name.startswith(prefix))
    channel="Diffuse" if "Color" in name else "nor_dx" if "NormalDX" in name else "arm"
    assert item["license"]=="CC0-1.0" and item["source"]=="https://polyhaven.com/a/"+slug
    assert item["channel"]==channel and item["original"].startswith("https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/"+slug+"/")
    assert hashlib.sha256((shore/name).read_bytes()).hexdigest()==item["sha256"],name
print("Courtyard and jetty: nine original Poly Haven scans verified.")
for name,cert in office_sources.items():
    assert cert["license"]=="CC0-1.0"
    if cert.get("library"):
        assert cert["library"] in ("SourceAssets/airport","SourceAssets/court","SourceAssets/town","SourceAssets/tex/hd")
        assert not (project/"Scans/Office"/name).exists()
        assert hashlib.sha256((source.parent/cert["library"]/name).read_bytes()).hexdigest()==cert["sha256"]
airport=files["airport"]
assert len(airport)==34 and len({v["original"] for v in airport.values()})==32
assert airport["DeparturesClock"]["original"]==airport["MinuteArm"]["original"]==ward["DutyClock"]["original"]
assert .153<airport["MinuteArm"]["meters"][2]<.155
assert airport["StairPan"]["original"]==airport["StairMotor"]["original"]
assert .40<airport["StairPan"]["meters"][0]<.42 and 16.8<airport["StairMotor"]["meters"][0]<17.
bank=files["geometry"]["FirstDrift"]
drift_data=(folder/bank["file"]).read_bytes()
drift=json.loads(drift_data[20:20+struct.unpack_from("<I",drift_data,12)[0]])
primitive=drift["meshes"][0]["primitives"][0]
assert drift["accessors"][primitive["indices"]]["count"]==3*bank["triangles"] and "TEXCOORD_0" in primitive["attributes"]
assert {"TerminalTile","Apron","Dune"}<=files["surfaces"].keys() and files["skies"]["DuskAir"]["file"]=="airport/sky.hdr"
desert=files["desert"]
assert len(desert)==len({record["original"] for record in desert.values()})==45
assert sum(v["originalPath"].startswith("Desert/") for v in desert.values())==9
for key,slots in imported_materials.STRATA.items():
    entry=airport[key] if key=="DuneRock" else desert[key]
    data=(folder/entry["file"]).read_bytes()
    doc=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    assert tuple(mat["name"] for mat in doc["materials"])==slots,key
    assert all(mat["doubleSided"] and "normalTexture" in mat for mat in doc["materials"]),key
print("Sandstone: 8 double-sided material slots across 5 imported meshes PASS.")
# Keep the dioramas' ground and weeds off the raised instrument stands.
worktops={"WaterJug":{"terracotta_amphora_upright"},"Drum":{"weathered_marble_drum"},
          "JarRack":{"terracotta_amphora_rack","weathered_wood_amphora_rack"},
          "StoveBowl":{"ash_and_charcoal_brazier","patinated_bronze_brazier","shadow_brazier"}}
assert set(worktops)<=desert.keys()
assert {"RoseDawn","Zenith","ColdSky"}<=files["skies"].keys()
assert {"LeeSand","Gravel","SandRock","Dune","Drift"}<=files["surfaces"].keys()
terrain=files["geometry"]["Erg"]
data=(folder/terrain["file"]).read_bytes()
doc=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
part,=doc["meshes"][0]["primitives"]
assert {"POSITION","COLOR_0","TEXCOORD_0","NORMAL"}<=part["attributes"].keys()
assert doc["accessors"][part["indices"]]["count"]==3*terrain["triangles"] and terrain["triangles"]>700000
# Validate the actual GLB, including Blender's Y-up export, against
# surveyed ground. A stale import can otherwise pass the triangle count.
position=doc["accessors"][part["attributes"]["POSITION"]]
block=doc["bufferViews"][position["bufferView"]]
assert position["componentType"]==5126 and position["type"]=="VEC3" and position["count"]==terrain["vertices"]
origin=28+struct.unpack_from("<I",data,12)[0]+block.get("byteOffset",0)+position.get("byteOffset",0)
for vertex in range(0,position["count"],193):
    x,z,y=struct.unpack_from("<3f",data,origin+vertex*block.get("byteStride",12))
    assert abs(z-basin.height(x,y))<.0002,(x,y,z)
# The pass has no hidden shelf across the exit or behind the level seam.
for x in range(166,247):
    assert basin.height(x,-9)<6.7 and basin.height(x,-9)>-.5
for start,end in (((159.,-9.),(169.,-9.)),((33.,-19.),(39.,-31.)),((51.,-32.),(65.,-28.)),((93.,21.),(112.,23.)),((133.,-11.),(150.,-9.))):
    for i in range(101):
        x,y=[a+(b-a)*i/100 for a,b in zip(start,end)]
        dx=basin.height(x+.2,y)-basin.height(x-.2,y)
        dy=basin.height(x,y+.2)-basin.height(x,y-.2)
        assert dx*dx+dy*dy<(.4*.85)**2,(x,y)
summit=files["summit"]
assert len(summit)==21 and len({rec["original"] for rec in summit.values()})==21
assert summit["WindSlab"]["original"]==desert["Snowbank"]["original"]
assert {"Firn","Snowprint","Ice","Basalt","Drift"}<=files["surfaces"].keys()
assert {"FrostSky","Squall"}<=files["skies"].keys()
assert 20.06<summit["CrevasseBridge"]["meters"][0]<20.08
face=files["geometry"]["NorthFace"]
data=(folder/face["file"]).read_bytes()
doc=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
part,=doc["meshes"][0]["primitives"]
assert {"POSITION","COLOR_0","TEXCOORD_0","NORMAL"}<=part["attributes"].keys()
xs,ys=north_slope.axes()
assert doc["accessors"][part["indices"]]["count"]==6*(len(xs)-1)*(len(ys)-1)==3*face["triangles"]
position=doc["accessors"][part["attributes"]["POSITION"]]
block=doc["bufferViews"][position["bufferView"]]
assert position["componentType"]==5126 and position["type"]=="VEC3" and position["count"]==len(xs)*len(ys)==face["vertices"]
origin=28+struct.unpack_from("<I",data,12)[0]+block.get("byteOffset",0)+position.get("byteOffset",0)
for vertex in range(0,face["vertices"],317):
    x,z,y=struct.unpack_from("<3f",data,origin+vertex*block.get("byteStride",12))
    assert abs(z-north_slope.height(x,y))<.0004,(x,y,z)
for x in (57.32,72.68):
    assert x in xs and abs(north_slope.height(x,8)-north_slope.plank(x))<.01
assert north_slope.height(65,8)<-7.
path=north_slope.staged_path()
for (a,b),(c,d) in list(zip(path,path[1:]))+[( (150.,-12.2),(166.,-12.2))]:
    if a==57.32: continue
    for j in range(101):
        x=a+(c-a)*j/100
        y=b+(d-b)*j/100
        dx=north_slope.height(x+.16,y)-north_slope.height(x-.16,y)
        dy=north_slope.height(x,y+.16)-north_slope.height(x,y-.16)
        assert dx*dx+dy*dy<(.32*.85)**2,(x,y)
aerie=files["aerie"]
assert len(aerie)==13 and {"QuayOak","SilverRail","SeatOak","HoneyOak","MossBeam","WakeOak"}<=files["surfaces"].keys()
assert {"HighAir","LongDay"}<=files["skies"].keys()
for k,width in (("OakSpan",2.73),("ListeningDisc",4.)):
    m=aerie[k]
    assert m["original"]==summit["CloudPier"]["original"] and m["triangles"]>2100
    assert all(abs(a-b)<.014 for a,b in zip(m["meters"],(4,width,.411)))
court=files["court"]
assert set(court)=={"YardLeaf","YardFrame","BudVase","LiBooks","SeaPrint","CastIronPlant"}
assert court["YardLeaf"]["original"]==court["YardFrame"]["original"]
assert .90<court["YardLeaf"]["meters"][0]<.93 and court["YardFrame"]["meters"][2]>2.18
assert {"LimeStucco","PoolPlaster","FountainWalk","StormRunoff","MossLawn","RingCurb","NursesTile","MapleDrum"}<=files["surfaces"].keys()
assert "RainCourt" in files["skies"]
library=json.loads((source/"court/sources.json").read_text())
conditioned={v["original"] for key in ("sets","aerie","ward","tide","town","office","hotel","court") for v in files[key].values()}
for filename,cert in library.items():
    assert cert["license"]=="CC0-1.0" and hashlib.sha256((source/"court"/filename).read_bytes()).hexdigest()==cert["sha256"]
    if filename.endswith(".glb"):assert cert["sha256"] in conditioned,filename
littoral=files["littoral"]
assert len(littoral)==36 and len({rec["original"] for rec in littoral.values()})==36
assert {"WhiteTower","Skiff","Hatchling","GreyCrag","SeaStack","Trawler","DipNet"}<=littoral.keys()
assert {"Afterglow","WestLight"}<=files["skies"].keys()
assert {"Wrack","CoconutBark","RoseSand","Mangrove","BasaltReef","Strand","Littoral","Foreshore"}<=files["surfaces"].keys()
library=json.loads((source/"coast/sources.json").read_text())
credits=(project.parents[1]/"CREDITS.md").read_text()
for filename,cert in library.items():
    assert cert["license"]=="CC0-1.0" and cert["source"] in credits
    assert hashlib.sha256((source/"coast"/filename).read_bytes()).hexdigest()==cert["sha256"],filename
swell=project/"Scans/Swell"
ripples=json.loads((swell/"sources.json").read_text())["waternormals.jpg"]
assert ripples==files["waterNormal"] and ripples["license"]=="MIT" and ripples["source"] in credits
assert (swell/"LICENSE").is_file() and hashlib.sha256((swell/"waternormals.jpg").read_bytes()).hexdigest()==ripples["sha256"]
isle=files["island"]
assert isle["CapeHull"]["original"]==littoral["TallShip"]["original"]
assert isle["CapeHull"]["triangles"]+6888==littoral["TallShip"]["triangles"]
for close,distant in zip(isle["CapeHull"]["meters"],littoral["TallShip"]["meters"]):assert abs(close-distant)<.001
hull=(folder/isle["CapeHull"]["file"]).read_bytes()
gltf=json.loads(hull[20:20+struct.unpack_from("<I",hull,12)[0]])
slots={gltf["materials"][p["material"]]["name"] for p in gltf["meshes"][0]["primitives"]
       if "TEXCOORD_0" in p["attributes"]}
assert {"PlankDeck","PlankSides","rope","sail","window"}<=slots
assert len(isle)==13 and {"StoneCross","SeaMoss","Bones","GableGrave","Ledger","DeckGun"}<=isle.keys()
assert {"StingingGrass","Tarnish","Scree","Washout","GraveMoss","Dike","TombSlate"}<=files["surfaces"].keys()
grass=files["grass"]
assert set(grass)=={"BentGrass","SeaOats","Hairgrass","MeadowCut"}
grass_hash=hashlib.sha256((source/"models/grass_medium_01.glb").read_bytes()).hexdigest()
for name,part in grass.items():
    assert part["original"]==grass_hash and part["source"]=="https://polyhaven.com/a/grass_medium_01"
    assert part["source"] in credits and part["triangles"]>200 and .08<part["meters"][2]<.4
    data=(folder/part["file"]).read_bytes()
    doc=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    assert len(doc["meshes"])==1 and doc["images"]
    assert all("TEXCOORD_0" in part["attributes"] for part in doc["meshes"][0]["primitives"])
isle_art=json.loads((source/"island/sources.json").read_text())
for filename,cert in isle_art.items():
    assert cert["source"] in credits and hashlib.sha256((source/"island"/filename).read_bytes()).hexdigest()==cert["sha256"]
    if filename=="lroc.jpg":
        assert cert["license"]=="NASA media guidelines" and cert["sha256"]==files["moon"]["original"]
    else:assert cert["license"]=="CC0-1.0"
    if filename.endswith(".glb"):assert cert["sha256"] in {v["original"] for v in {**isle,**littoral}.values()}
# Compare Blender's real vertex buffers with the survey. Water U stores the
# bed height, independent of generated lightmap coordinates and vertex order.
for ocean,key,survey in ((False,"TidalFlat",strand),(True,"SeaSheet",strand),
                         (False,"BlackIsle",skerry),(True,"Atlantic",skerry),
                         (False,"OceanFloor",soundings),(True,"HighWater",soundings)):
    profile=files["geometry"][key]
    xs,ys=survey.grid(ocean)
    data=(folder/profile["file"]).read_bytes()
    length=struct.unpack_from("<I",data,12)[0]
    doc=json.loads(data[20:20+length])
    part,=doc["meshes"][0]["primitives"]
    assert doc["accessors"][part["indices"]]["count"]==6*(len(xs)-1)*(len(ys)-1)==3*profile["triangles"]
    def stream(name,dim):
        accessor=doc["accessors"][part["attributes"][name]]
        assert accessor["componentType"]==5126 and accessor["type"]=="VEC"+str(dim)
        assert accessor["count"]==len(xs)*len(ys)==profile["vertices"]
        block=doc["bufferViews"][accessor["bufferView"]]
        origin=28+length+block.get("byteOffset",0)+accessor.get("byteOffset",0)
        return lambda i:struct.unpack_from(f"<{dim}f",data,origin+i*block.get("byteStride",4*dim))
    vertex,uv=stream("POSITION",3),stream("TEXCOORD_0",2)
    for i in range(0,profile["vertices"],277):
        x,z,y=vertex(i)
        if ocean:assert abs(z)<1.e-6
        bed=uv(i)[0] if ocean else z
        assert abs(bed-survey.height(x,y))<.0004,(key,x,y,bed,survey.height(x,y))
assert max(strand.height(x,3.82) for x in (78.15,79.,79.85))<-1.45
assert skerry.height(-79.,0.)< -6. and skerry.height(-63.,-2.)==1.45
diving=files["submerged"]
assert set(diving)=={"BellCab","Bow","LavaReef","Sounder","LeadReel","GasFloat","SeaArch","Harpoon"}
assert 2.48<diving["Harpoon"]["meters"][0]<2.54
assert soundings.height(19.,-12.)>1. and soundings.height(6.,5.)< -63.
assert all(abs(soundings.height(x,-6.)+67.84)<.15 for x in range(-26,-12))
sink=files["sink"]
assert set(sink)=={"Buttress","ShelfFern","Gills","NurseLog","Nodule","Chipstone"}
assert len({v["original"] for v in sink.values()})==len(sink)
assert not {v["original"] for v in sink.values()} & {v["original"] for group in ("sets","town") for v in files[group].values()}
# Meter bounds are read from the exported glTF, not a duplicate floor plan.
shells=("EchoVault","FreePitch","GravelBank","NinthWay","CalcareousGate")
for name in (*shells,"GripCast"):
    geo=files["geometry"][name]
    blob=(folder/geo["file"]).read_bytes()
    doc=json.loads(blob[20:20+struct.unpack_from("<I",blob,12)[0]])
    part,=doc["meshes"][0]["primitives"]
    assert {"POSITION","NORMAL","TEXCOORD_0"}<=part["attributes"].keys()
    assert doc["accessors"][part["indices"]]["count"]==geo["triangles"]*3
    v=doc["accessors"][part["attributes"]["POSITION"]]
    if name=="GripCast":
        assert geo["original"]==hashlib.sha256((source/"cast/arms.glb").read_bytes()).hexdigest()
        assert geo["source"] in credits and .86<v["max"][1]<1.08
    elif name=="FreePitch":
        assert v["min"][1]<-50.8 and v["max"][1]>-4.2
    elif name=="NinthWay":
        assert v["min"][1]<-66.3 and v["max"][1]>-48. and v["max"][2]-v["min"][2]>22.
    elif name=="CalcareousGate":
        assert v["max"][0]>161. and v["min"][1]<-67.6
assert sum(files["geometry"][key]["triangles"] for key in shells)>1000000
trees=files["arboretum"]
assert set(trees)=={"SilverPoplar","KneeCypress","SnagTree","WaterCourt","RainDrum","RainPass","RainFoot","RainWing","ScoopPail"}
botany=json.loads((source/"garden/sources.json").read_text())
seen=[v["original"] for group in (trees,sink,town,files["sets"]) for v in group.values() if "original" in v]
assert len(botany)==16 and all(seen.count(obj["sha256"])==1 for obj in botany.values())
for layer,width in (("GiantBark",1.94),("ClutchRoots",1.67),("WetDuff",2.35)):
    r=files["surfaces"][layer]
    assert r["scan"]=="Garden" and r["metres"]==width
    atlas=project/"Scans/Garden"
    scans=json.loads((atlas/"sources.json").read_text())
    for name,value in {**r["hashes"],r["heightSource"]:r["heightHash"]}.items():
        assert scans[name]["sha256"]==value==hashlib.sha256((atlas/name).read_bytes()).hexdigest()
        assert scans[name]["license"]=="CC0-1.0" and scans[name]["source"]==r["source"]
for name in ("WetBed","CrownBank","ArchRoots","Spillway","Pillars","VaultLeaf","Boughs","Heartwood","Scarp"):
    r=files["geometry"][name]
    data=(folder/r["file"]).read_bytes()
    mesh=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    part,=mesh["meshes"][0]["primitives"]
    assert mesh["accessors"][part["indices"]]["count"]==3*r["triangles"]
    bounds=mesh["accessors"][part["attributes"]["POSITION"]]
    assert {"POSITION","TEXCOORD_0","NORMAL"}<=part["attributes"].keys()
    if name=="CrownBank":assert 18.8<bounds["min"][1]<19.
    if name=="ArchRoots":assert bounds["max"][1]>=19. and bounds["min"][1]<0.
    if name=="Spillway":assert bounds["max"][0]>54. and bounds["min"][0]<28.
springs=files["thermal"]
assert set(springs)=={"ColumnJoint","ChalkSet","BathStair","BathPaver","ColdCoffee","TinMug"}
rocks=project/"Scans/Springs"
for name,width in (("Sinter",5.748),("ScreePool",2.9)):
    r=files["surfaces"][name]
    assert r["metres"]==width and len(r["hashes"])==3
    for f,digest in {**r["hashes"],r["heightSource"]:r["heightHash"]}.items():
        directory=rocks if f==r["heightSource"] else source/"springs"
        rec=json.loads((directory/"sources.json").read_text())[f]
        assert rec["license"]=="CC0-1.0" and rec["source"]==r["source"]
        assert rec["sha256"]==digest==hashlib.sha256((directory/f).read_bytes()).hexdigest()
for name,at_least in (("Thermocline",800000),("Rivulet",33000),("SecondFall",16000),("FirstFall",16000)):
    r=files["geometry"][name]
    data=(folder/r["file"]).read_bytes()
    doc=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    part,=doc["meshes"][0]["primitives"]
    assert doc["accessors"][part["indices"]]["count"]==r["triangles"]*3>=at_least*3
    box=doc["accessors"][part["attributes"]["POSITION"]]
    if name=="Thermocline":assert box["min"][1]<.1 and box["max"][1]>18.9 and box["max"][0]>95.
pockets=files["pockets"]
assert {k:v["triangles"] for k,v in pockets.items()}=={"Orchard":7012,"RedSignal":9730}
for key in ("Lamp","Clock","Water","Apple","Signal"):
    photo=project/"Scans/Pockets"/("Pack"+("Bottle" if key=="Water" else key)+".png")
    raw=photo.read_bytes()
    assert raw.startswith(bytes.fromhex("89504e470d0a1a0a")) and struct.unpack_from(">IIBB",raw,16)==(448,448,8,6)
dispatch=files["dispatch"]
assert {k:v["triangles"] for k,v in dispatch.items()}=={
    "ShiftBook":9021,"DeskCamera":18682,"DeskClock":8985,"PocketDeck":11011,"PocketTape":2296}
assert dispatch["PocketDeck"]["original"]==dispatch["PocketTape"]["original"]
for source_mesh in json.loads((project/"Scans/Dispatch/sources.json").read_text()).values():
    for part in source_mesh["files"].values():
        assert re.match(r"https://dl\.polyhaven\.org/file/ph-assets/Models/(?:gltf|jpg)/(?:2k|4k|8k)/",part["url"])
        assert re.fullmatch("[0-9a-f]{32}",part["md5"]) and part["bytes"]>0
typeface=project/"Content/Lettering"
assert hashlib.sha256((typeface/"ZCOOLXiaoWei-Regular.ttf").read_bytes()).hexdigest()=="a42b620140f493db42f741351dfbf343c0936d58588ee8004b8b2a218d997ff1"
assert "SIL OPEN FONT LICENSE Version 1.1" in (typeface/"OFL.txt").read_text()
packaging=(project/"Config/DefaultGame.ini").read_text()
assert 'DirectoriesToAlwaysStageAsUFS=(Path="Lettering")' in packaging
chapters=[int(n) for n in re.findall(r'\{(\d+),"[^"]+"\}',(project/"Source/DeadAir/TapeIndex.h").read_text())]
assert chapters==[int(n) for n in re.findall(r'^\| Level (\d+) ',(project/"Route.md").read_text(),re.M)]
assert chapters==[int(n) for n in re.findall(r'FilePath="/Game/Generated/L(\d{3})"',packaging)]
assert len(set(chapters))==30
hush=files["echo"]
assert set(hush)=={"HushTube","HushElbow","HushSplit","HushStudio","HushSteps","HushBaffle",
                   "HushSteel","HushWheel","HushPhones"}
assert {v["original"] for k,v in hush.items() if k!="HushPhones"}=={hush["HushSteps"]["original"]}
assert sum(v["triangles"] for k,v in hush.items() if k!="HushPhones")==37778
for name in ("HushTube","HushElbow","HushSplit","HushStudio","HushSteps","HushBaffle"):
    assert all(abs(a-4.)<.002 for a in hush[name]["meters"][:2])
assert hush["HushPhones"]["triangles"]==36580
filing=files["archive"]
assert set(filing)=={"IndexRack","IndexCartons","IndexParcel","IndexSafe","IndexFire",
                     "IndexStair","IndexDesk","IndexDoor","IndexFrame"}
assert filing["IndexDoor"]["original"]==filing["IndexFrame"]["original"]
assert filing["IndexDoor"]["triangles"]+filing["IndexFrame"]["triangles"]==11927
assert abs(filing["IndexRack"]["meters"][0]-8.7)<.01
bath=files["natatorium"]
assert set(bath)=={"BathPier","BathSlab","BathWall","BathFloat","BathRiser","BathRim","BathGrille",
                   "BathWell","BathAperture","BathChannel","BathBench","BathVault"}
for key,metres in (("CeramicBay",2.),("PorcelainBed",2.4)):
    scan=files["surfaces"][key]
    assert scan["metres"]==metres and set(scan["maps"])=={"color","normalgl","arm"}
    for name,sha in {**scan["hashes"],scan["heightSource"]:scan["heightHash"]}.items():
        assert hashlib.sha256((source/"tex/hd"/name).read_bytes()).hexdigest()==sha
for key,level,triangles in (("IntakeWater",.43,81000),("LiftWater",.43,36000),("SpillWater",3.12,63000)):
    record=files["geometry"][key]
    data=(folder/record["file"]).read_bytes()
    doc=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    part,=doc["meshes"][0]["primitives"]
    bounds=doc["accessors"][part["attributes"]["POSITION"]]
    assert record["triangles"]==triangles and doc["accessors"][part["indices"]]["count"]==triangles*3
    assert max(abs(bounds[k][1]-level) for k in ("min","max"))<.0001
for key,record in {**pockets,**dispatch,**hush,**filing,**bath,**springs,**trees,**sink,**diving,**isle,**littoral,**court,**aerie,**summit,**desert,**airport,**office,**utility,**drains,**city,**ward,**tide,**hotel,**stage,**garage,**power,**highway,**suburb,**farm,**town,**files["pasture"]}.items():
    shared=key in drains or key in farm or key in town or (key in city and "library" in city_sources[Path(record["originalPath"]).name])
    shared|=key in littoral and record["originalPath"].startswith(("coast/","island/"))
    shared|=key in diving or key in isle or key in court or key in sink or key in trees or key in springs
    shared|=key in aerie and record["originalPath"].startswith(("aerie/","court/"))
    shared|=key in summit and record["originalPath"].startswith(("summit/","aerie/"))
    shared|=key in desert and record["originalPath"].startswith(("desert/","coast/","summit/"))
    shared|=key in airport and record["originalPath"].startswith(("airport/","town/","desert/"))
    shared|=key in office and "library" in office_sources[Path(record["originalPath"]).name]
    original=(source if shared else project/"Scans")/record["originalPath"]
    cert=json.loads((original.parent/"sources.json").read_text())[original.name]
    assert record["source"]==cert["source"] and cert["license"]==("CC BY 4.0" if key=="Harpoon" else "CC0-1.0")
    if key not in farm and key not in town:assert cert["source"] in (project.parents[1]/"CREDITS.md").read_text()
    assert cert["sha256"]==record["original"]==hashlib.sha256(original.read_bytes()).hexdigest()
    data=(folder/record["file"]).read_bytes()
    doc=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    assert len(doc["meshes"])==1 and (key=="Gauge" or key in leaves or doc["images"])
    assert len(doc["nodes"])==1
    if key in worktops:
        used={doc["materials"][p["material"]]["name"] for p in doc["meshes"][0]["primitives"]}
        assert used==worktops[key],(key,used)
    if key in drains and key.endswith("Vault"):
        assert {"WetArc","DrainStone","BlackSilt"}<={k["name"] for k in doc["materials"]}
        assert abs(record["meters"][1]-4)<.002
        assert all("TEXCOORD_0" in x["attributes"] for x in doc["meshes"][0]["primitives"])
    if key in tide or key in ward or key in city or key in drains or key in utility or key in office or key in airport or key in desert or key in summit or key in aerie or key in court or key in littoral or key in isle or key in diving or key in sink or key in trees or key in bath or key in filing:
        assert not {"matrix","translation","rotation","scale"}.intersection(doc["nodes"][0]),key
        floor=min(doc["accessors"][p["attributes"]["POSITION"]]["min"][1] for p in doc["meshes"][0]["primitives"])
        assert abs(floor+(.42 if key.startswith("ShuttleTyre") else record["meters"][2]*.5 if key=="ValveDrum" else 0.))<.0001,key
    for part in doc["meshes"][0]["primitives"]:
        assert "NORMAL" in part["attributes"] and (key=="Gauge" or key in leaves or "TEXCOORD_0" in part["attributes"]),key
        if key=="Rigging":
            # The imported truss includes a second non-colliding deck. No
            # part of it may cover the descent when the real lift moves.
            xyz=doc["accessors"][part["attributes"]["POSITION"]]
            view=doc["bufferViews"][xyz["bufferView"]]
            offset=28+struct.unpack_from("<I",data,12)[0]+view.get("byteOffset",0)+xyz.get("byteOffset",0)
            assert xyz["componentType"]==5126 and xyz["type"]=="VEC3"
            coords=[struct.unpack_from("<fff",data,offset+j*view.get("byteStride",12)) for j in range(xyz["count"])]
            indices=doc["accessors"][part["indices"]]
            view=doc["bufferViews"][indices["bufferView"]]
            offset=28+struct.unpack_from("<I",data,12)[0]+view.get("byteOffset",0)+indices.get("byteOffset",0)
            fmt={5123:"H",5125:"I"}[indices["componentType"]]
            ids=iter(struct.unpack_from("<%d%s"%(indices["count"],fmt),data,offset))
            for tri in zip(ids,ids,ids):
                x,y,z=zip(*(coords[i] for i in tri))
                # glTF is Y-up. Allow the wing bracing to extend toward the
                # deck, but reject any triangle spanning the working stage.
                assert min(x)>5 or max(x)<-5 or min(y)>8.1 or min(z)>5.6 or max(z)<-5.6,tri
        if key in ("RideBase","Roundabout","FairWheel"):
            paint=doc["materials"][part["material"]]["name"]
            if paint in {"p_teal","p_cream","p_green","p_pink","p_blue","gold","blue","yellow"}:
                uv=doc["accessors"][part["attributes"]["TEXCOORD_0"]]
                view=doc["bufferViews"][uv["bufferView"]]
                start=28+struct.unpack_from("<I",data,12)[0]+view.get("byteOffset",0)+uv.get("byteOffset",0)
                assert uv["componentType"]==5126 and uv["type"]=="VEC2"
                coords=[struct.unpack_from("<ff",data,start+j*view.get("byteStride",8)) for j in range(uv["count"])]
                assert len(set(coords))>=4 and all(max(t)-min(t)>.01 for t in zip(*coords)),(key,paint)
    if key in power:
        assert not ({"translation","rotation","matrix","scale"} & doc["nodes"][0].keys()),key
        positions=[doc["accessors"][part["attributes"]["POSITION"]] for part in doc["meshes"][0]["primitives"]]
        for axis in range(3):
            lo=min(a["min"][axis] for a in positions)
            hi=max(a["max"][axis] for a in positions)
            assert abs(lo if axis==1 and key!="Bleed" else lo+hi)<.001,key
    if key in garage and key.startswith("Deck"):assert len(doc["materials"])==2
assert abs(garage["DeckSpan"]["meters"][2]-3)<.0001
assert garage["Sedan"]["triangles"]+sum(2*garage[k]["triangles"] for k in ("RimLeft","RimRight"))==149996
assert len(garage["Sedan"]["hubs"])==4
for x,y,z in garage["Sedan"]["hubs"]:
    assert abs(abs(x)-79.5)<.1 and abs(y-(150.9 if y>0 else -132.1))<.1 and abs(z-33.4)<.05
for key,x in (("EntryArm",15.93),("ExitArm",16.57)):
    assert all(abs(a-b)<1.e-4 for a,b in zip(garage[key]["pivot"],(x,12,1)))
for sky in files["skies"].values():
    assert hashlib.sha256((source/sky["file"]).read_bytes()).hexdigest()==sky["original"]
scan=project/"Scans/RockFace03"
for image,info in json.loads((scan/"source.json").read_text())["files"].items():
    assert hashlib.sha256((scan/image).read_bytes()).hexdigest()==info["sha256"]
rock=files["geometry"]["Fault"]
data=(folder/rock["file"]).read_bytes()
info=json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
primitive=info["meshes"][0]["primitives"][0]
assert info["accessors"][primitive["indices"]]["count"]==3*rock["triangles"] and "TEXCOORD_0" in primitive["attributes"]
for mat in files["surfaces"].values():
    hd='hashes' in mat
    if hd:
        assert mat["source"] in (project.parents[1]/"CREDITS.md").read_text()
        if mat.get("scan")=="Ice003":
            assert set(mat["maps"])=={"roughness","normalgl","color"}
            ice=json.loads((project/"Scans/Ice003/source.json").read_text())
            assert ice["license"]=="CC0-1.0" and ice["files"]==mat["hashes"] and ice["source"]==mat["source"]
        else:assert set(mat["maps"])=={"arm","normalgl","color"}
        hashes=mat["hashes"]
    else:
        hashes=next(record for record in licenses.values() if record["source"] == mat["source"])["files"]
    for name in mat["maps"].values():
        root=project/"Scans"/mat["scan"] if "scan" in mat else source/"tex"/mat.get("directory","trim")
        raw=(root/name).read_bytes()
        assert hashlib.sha256(raw).hexdigest() == hashes[name]
        assert raw.startswith(b'\xff\xd8')
assert set(files["models"]) == {d[0] for d in hall.DRESSING} | {
    d[4] for d in hall.DEVICES.values() if d[4]!="Paper"
} | {d[0] for d in bay.PROPS} | {d[0] for d in bay.STATIONS.values()}
for name, model in {**files["models"],**files["home"],**files["optics"]}.items():
    original = source/"models"/(model["source"].split("/")[-1]+".glb")
    if name=="Reel":
        assert model["source"] in (project.parents[1]/"CREDITS.md").read_text() and model["license"]=="CC BY 4.0"
        for key,digest in model["parts"].items():
            assert hashlib.sha256((project/"Scans"/"Harvest"/key).read_bytes()).hexdigest()==digest
        assert abs(model["meters"][0]-.24)<.0001
        original=source/"models/rusted_wheel_rim_01.glb"
    assert hashlib.sha256(original.read_bytes()).hexdigest()==model["original"]
    raw=(folder/model["file"]).read_bytes()
    magic,version,size,count,tag=struct.unpack_from("<4sIII4s",raw)
    assert (magic,version,size,tag)==(b'glTF',2,len(raw),b'JSON')
    doc=json.loads(raw[20:20+count])
    assert len(doc["meshes"])==1 and len(doc["nodes"])==1 and "weights" not in doc["meshes"][0]
    assert doc["images"] and all("bufferView" in im for im in doc["images"])
    for part in doc["meshes"][0]["primitives"]:
        assert {'POSITION','NORMAL','TEXCOORD_0'}<=part["attributes"].keys(),name
        assert doc["accessors"][part["indices"]]["count"]%3==0
    assert min(model["meters"])>0 and model["triangles"]>0
motor=files["motor"]
assert set(motor)=={"Coach","Steering","ScreenGlass","Wiper"}
original=hashlib.sha256((source/"vehicles/night-car.glb").read_bytes()).hexdigest()
members=set()
for name,entry in motor.items():
    assert entry["original"]==original and entry["license"]=="CC BY 4.0"
    assert entry["source"] in (project.parents[1]/"CREDITS.md").read_text()
    assert members.isdisjoint(entry["members"]) and entry["members"]
    members.update(entry["members"])
    raw=(folder/entry["file"]).read_bytes()
    gltf=json.loads(raw[20:20+struct.unpack_from("<I",raw,12)[0]])
    assert len(gltf["meshes"])==1 and (name=="ScreenGlass" or gltf["images"])
    if name=="Coach": assert "Dashboard" in {m["name"] for m in gltf["materials"]}
    assert sum(gltf["accessors"][p["indices"]]["count"] for p in gltf["meshes"][0]["primitives"])==3*entry["triangles"]
assert {"BodyWindshieldWipers","BodyWindshield","InteriorDashMid"}<=members
assert not members.intersection({"License Plate","InteriorSteeringEmblem"})
assert motor["Steering"]["pivot"]==[0,-.944,.65] and motor["Wiper"]["pivot"]==[.651,-1.427,.88]
assert set(files["cast"])=={"Wire","Keeper","Hound","Passenger","Understudy","Spectator","Clump","Whisker","Duller","SandSpirit","Castaway","Spearfisher","Agnathan"}
rights=json.loads((source/"cast/credits.txt").read_text(encoding="utf8"))
wings=files["moth"]
assert set(wings)=={"Imago","ForeL","ForeR","HindL","HindR"}
assert len({member for piece in wings.values() for member in piece["members"]})==sum(len(piece["members"]) for piece in wings.values())
moth_hash=hashlib.sha256((source/"cast/moth.glb").read_bytes()).hexdigest()
for name,piece in wings.items():
    cert=rights["moth"]
    assert piece["license"]==cert["license"]=="CC BY 4.0" and piece["author"]==cert["author"]
    assert piece["source"]==cert["page"] and piece["original"]==cert["sha256"]==moth_hash
    assert piece["pivot"]==[.126,.21588,.54096]
    raw=(folder/piece["file"]).read_bytes()
    doc=json.loads(raw[20:20+struct.unpack_from("<I",raw,12)[0]])
    assert len(doc["meshes"])==1 and doc["images"]
    faces=0
    for part in doc["meshes"][0]["primitives"]:
        assert {"TEXCOORD_0","NORMAL","POSITION"}<=part["attributes"].keys()
        faces+=doc["accessors"][part["indices"]]["count"]//3
    assert faces==piece["triangles"]==(62521 if name=="Imago" else 3456)
for name,asset in files["cast"].items():
    if name in ("Spearfisher","Agnathan"):
        mesh=source/"deep"/("tiny.glb" if name=="Spearfisher" else "lamprey.glb")
        info=json.loads((mesh.parent/"sources.json").read_text())[mesh.name]
        assert asset["author"]==info["author"] and asset["source"] in credits
        cert=dict(info,page=info["source"])
        assert asset["triangles"]==(338734 if name=="Spearfisher" else 600000)
        if name=="Agnathan":assert 3.14<asset["mouthZ"]<3.17
    elif name=="Whisker":
        mesh=source/"sewer/rat.glb"
        info=json.loads((mesh.parent/"sources.json").read_text())[mesh.name]
        assert info["license"]=="CC-BY-4.0" and asset["author"]==info["author"]
        cert=dict(info,page=info["source"],license="CC BY 4.0")
    else:
        cert=rights[asset["key"]]
        mesh=source/"cast"/(asset["key"]+".glb")
    assert cert["license"]==asset["license"]=="CC BY 4.0" and cert["page"]==asset["source"]
    assert hashlib.sha256(mesh.read_bytes()).hexdigest()==asset["original"]==cert["sha256"]
    raw=(folder/asset["file"]).read_bytes()
    doc=json.loads(raw[20:20+struct.unpack_from("<I",raw,12)[0]])
    assert len(doc["skins"])==len(doc["animations"])==1
    assert len(doc["skins"][0]["joints"])==asset["joints"]=={"Spearfisher":34,"Agnathan":24,"Castaway":79,"SandSpirit":138,"Whisker":54,"Clump":100,"Understudy":66,"Spectator":90,"Passenger":66,"Hound":67}.get(name,69)
    if name=="Castaway":assert asset["triangles"]==5344 and not doc["meshes"][0].get("weights")
    else:assert asset["triangles"]>=5500
    bounds=[]
    for primitive in doc["meshes"][0]["primitives"]:
        part=primitive["attributes"]
        assert {"WEIGHTS_0","JOINTS_0","NORMAL","TEXCOORD_0"}<=part.keys() and (name in ("Passenger","Whisker","Agnathan") or len(doc["images"])>=3)
        bounds.append(doc["accessors"][part["POSITION"]])
    assert abs(min(b["min"][1] for b in bounds))<.001 and abs(max(b["max"][1] for b in bounds)-asset["height"])<.001
    if name=="Understudy":
        # The source has 1,061 duplicated hair triangles and one duplicate brow.
        assert asset["triangles"]==128026-1062+3430 and len(doc["materials"])==7
        assert asset["mask"]["original"]==rights["mask"]["sha256"]==hashlib.sha256((source/"cast/mask.glb").read_bytes()).hexdigest()
        assert asset["mask"]["source"]==rights["mask"]["page"]
    if name=="Spectator":assert asset["triangles"]==20813
    if name=="SandSpirit":assert asset["triangles"]==33920 and len(doc["materials"])==4
    if name=="Duller":
        assert asset["triangles"]==7012 and asset["height"]==1.93 and len(doc["materials"])==1
    if name=="Passenger":assert asset["triangles"]==8728 and len(doc["materials"])==2
    if name=="Clump":
        assert asset["triangles"]==18164 and len(doc["images"])==3
        assert {n["name"] for n in doc["nodes"]}>={"Head_30","Hand.L_90","Hand.R_69"}
    if name=="Whisker":
        assert len(doc["images"])==1 and asset["triangles"]==29652
        assert {"FrontFoot.R_02","BackFoot.L_040","Tail6_026","Head_031"}<={n["name"] for n in doc["nodes"]}
    if name=="Hound":
        assert {m["name"] for m in doc["materials"]}=={"Hair","Dreadhound"} and asset["triangles"]==22102
    take=doc["animations"][0]
    for sampler in take["samplers"]:
        assert abs(doc["accessors"][sampler["input"]]["max"][0]-(6.3 if name in ("Clump","Castaway") else 5.2))<.001
assert set(files["beds"])=={"Room000","Room001","Room035","Room003","Room069","Room009","Room010","Room094","Room074","Room005","Room054","Room109","Room011","Room034","Room002","Room004","Room036","Room046","Room093","Room063","Room188","Room048","Room097","Room007","Room008","Room023","Room027","Room037","Room115","Room006"}
for clip in files["beds"].values():
    assert hashlib.sha256((source/"audio"/clip["source"]).read_bytes()).hexdigest()==clip["original"]
    with wave.open(str(folder/clip["file"])) as wav:
        assert wav.getnchannels() in (1,2) and wav.getsampwidth()==2 and wav.getnframes()>wav.getframerate()
steps={k for k in files["sounds"] if k.startswith(("SandStep","SnowStep","IceStep"))}
assert steps=={ground+"Step"+str(i) for ground in ("Sand","Snow","Ice") for i in range(1,4)}
assert len({files["sounds"][k]["original"] for k in steps})==9
assert {"OakStep1","OakStep2","Frond1","Frond2","Frond3","OakCreak"}<=files["sounds"].keys()
assert {"AppleBite","WaterSip"}<=files["sounds"].keys()
for key,clip in files["sounds"].items():
    original=source/"audio"/(clip["source"]+".ogg")
    if key in ("AppleBite","WaterSip"):
        assert clip["library"]=="Pockets"
        original=project/"Scans/Pockets"/clip["source"]
        cert=json.loads((original.parent/"sources.json").read_text())[original.name]
        assert cert["license"]=="CC0-1.0" and cert["sha256"]==clip["original"]
        assert cert["source"] in (project.parents[1]/"CREDITS.md").read_text()
    if key.startswith(("OakStep","Frond")):
        assert clip["library"]=="Boardwalk"
        original=project/"Scans/Boardwalk"/clip["source"]
        cert=json.loads((original.parent/"sources.json").read_text())[original.name]
        assert cert["license"]=="CC-BY-SA-3.0" and cert["sha256"]==clip["original"]
        assert cert["source"] in (project.parents[1]/"CREDITS.md").read_text()
    if key in steps:
        assert clip["library"]==("Footfalls" if key.startswith("Sand") else "AlpineSteps")
        original=project/"Scans"/clip["library"]/clip["source"]
        cert=json.loads((original.parent/"sources.json").read_text())[original.name]
        assert cert["license"]==("CC-BY-3.0" if key.startswith("Ice") else "CC0-1.0") and cert["sha256"]==clip["original"]
        assert cert["source"] in (project.parents[1]/"CREDITS.md").read_text()
    assert hashlib.sha256(original.read_bytes()).hexdigest()==clip["original"]
    with wave.open(str(folder/clip["file"])) as wav:
        assert wav.getnchannels()==1 and wav.getsampwidth()==2 and wav.getnframes()>0
        if key in steps:assert .18<=wav.getnframes()/wav.getframerate()<=.241

# Conservative rectangle clearance, 20cm grid with capsule radius plus 2cm.
# Evaluate both exit states. UE collision and the screen-centre trace still need PIE tests.
step=hall.CELL
blocks=[]
targets={}
for name,x,y,u,v,yaw in hall.DRESSING:
    if name in ("Lamp","TV","Sconce"):
        continue
    blocks.append((name,x*step+u,y*step+v,yaw,1))
for name,(x,y,dx,dy,model,z) in hall.DEVICES.items():
    if name=="Seam":
        targets[name]=(x*step-107,y*step)
        continue
    inset={"Phone":107,"Tape":55,"RelayBox":94}[model]
    targets[name]=(x*step+dx*inset,y*step+dy*inset)
    blocks.append((model,*targets[name],90 if dx else 0,1.58 if model=="Tape" else 1))

blocked=set()
for name,cx,cy,yaw,scale in blocks:
    w,d,_=files["models"][name]["meters"]
    c,s=abs(cos(radians(yaw))),abs(sin(radians(yaw)))
    wx,wz=50*scale*(w*c+d*s)+35,50*scale*(d*c+w*s)+35
    for x in range(int((cx-wx)//20),int((cx+wx)//20)+1):
        for y in range(int((cy-wz)//20),int((cy+wz)//20)+1):
            if abs(x*20-cx)<=wx and abs(y*20-cy)<=wz:
                blocked.add((x,y))
for opened in (False,True):
    def clear(x,y):
        for a in (-35,35):
            for b in (-35,35):
                if not hall.walkable((x*20+a+step//2)//step,(y*20+b+step//2)//step,opened):
                    return False
        return (x,y) not in blocked
    start=tuple(i*step//20 for i in hall.START)
    assert clear(*start)
    seen={start}
    queue=deque([start])
    while queue:
        x,y=queue.popleft()
        for dx,dy in hall.SIDES:
            point=x+dx,y+dy
            if point not in seen and clear(*point):
                seen.add(point)
                queue.append(point)
    for name,(tx,ty) in targets.items():
        close = min((20*x-tx)**2+(20*y-ty)**2 for x,y in seen) <= 200**2
        assert close==(opened or name!="Gate"),name

def verify_scan(folder,file,entry):
    blob=(folder/file).read_bytes()
    assert entry["license"]=="CC0-1.0" and entry["sha256"]==hashlib.sha256(blob).hexdigest()
    assert entry["authors"] and entry["source"].startswith("https://polyhaven.com/a/")
    assert all(part["url"].startswith("https://dl.polyhaven.org/") and part["size"]>0
               and re.fullmatch("[0-9a-f]{32}",part["md5"]) for part in entry["files"])
    assert struct.unpack_from("<4sII",blob)==(b"glTF",2,len(blob))
    size,kind=struct.unpack_from("<I4s",blob,12)
    obj=json.loads(blob[20:20+size])
    assert kind==b"JSON" and len(obj["meshes"])==len(obj["nodes"])==1
    parts=obj["meshes"][0]["primitives"]
    assert all(set(v["attributes"])>={"NORMAL","TEXCOORD_0","POSITION"} for v in parts)
    assert sum(obj["accessors"][v["indices"]]["count"] for v in parts)==entry["triangles"]*3
    assert entry["files"] and entry["original"]==entry["files"][0]["url"]
    return obj,parts


def verify_landscape(group,textures,small,models=()):
    folder=project/"Scans"/group
    book=json.loads((folder/"sources.json").read_text(encoding="utf8"))
    if group=="Keeper":
        import wave
        src=book.pop("WatchBell.wav")
        path=folder/"WatchBell.wav"
        assert src["source"] in credits and src["license"]=="CC0-1.0"
        assert src["authors"]==["PlayPauseAndRewind"] and src["url"].endswith("/132340_2179193-hq.mp3")
        assert hashlib.sha256(path.read_bytes()).hexdigest()==src["sha256"] and path.stat().st_size==src["size"]
        with wave.open(str(path)) as inp:
            assert inp.getsampwidth()==2 and inp.getnchannels()==1 and inp.getframerate()==44100
            assert abs(inp.getnframes()/44100.-16.486)<.001
    for mesh in models:
        src=book.pop(mesh)
        raw=(folder/mesh).read_bytes()
        assert hashlib.sha256(raw).hexdigest()==src["sha256"] and src["size"]==len(raw)
        assert src["license"]=="CC0-1.0" and src["source"] in credits
        original=(project.parents[1]/src["original"]).read_bytes()
        assert hashlib.sha256(original).hexdigest()==src["originalSha256"]
        assert src["member"].encode() in original
        if group=="Shallows":
            parts={"LaunchHull.glb":("rowboat",4744,0.),"PortOar.glb":("oar_L_mesh",300,68.996),
                   "StarboardOar.glb":("oar_R_mesh",300,-68.996)}
            member,triangles,x=parts[mesh]
            assert src["member"]==member and src["triangles"]==triangles
            assert src["rowlockCm"]==([x,21.726,57.991] if x else [0.,0.,0.])
            g=json.loads(raw[20:20+int.from_bytes(raw[12:16],"little")])
            prim,=g["meshes"][0]["primitives"]
            assert {"POSITION","NORMAL","TEXCOORD_0"}<=prim["attributes"].keys()
            assert g["accessors"][prim["indices"]]["count"]==3*triangles
        else:
            assert group=="Feedline" and mesh=="PilotGuard.glb" and src["triangles"]==4616
    assert set(book)=={name+".jpg" for name in textures}
    for name,desc in book.items():
        raw=(folder/name).read_bytes()
        assert desc["license"]=="CC0-1.0" and desc["authors"]
        assert desc["source"].startswith("https://polyhaven.com/a/") and desc["url"].startswith("https://dl.polyhaven.org/")
        assert hashlib.sha256(raw).hexdigest()==desc["sha256"] and len(raw)==desc["size"]
        assert desc["width"]==(2048 if name.startswith(small) else 4096)
        if group=="Stillness" and name.startswith("Flutter"):
            expected={"Color":"diff","NormalDX":"nor_dx","Masks":"arm","Cutout":"alpha"}
            assert desc["source"]=="https://polyhaven.com/a/island_tree_01"
            assert desc["channel"]=="leaves_"+expected[name[7:-4]]
        else:
            assert desc["channel"]==("nor_dx" if "NormalDX" in name else "arm" if "Masks" in name else "Diffuse")
    print(f"{group}: {len(book)} building and ground scan layers verified.")
verify_landscape("Verge",imported_materials.VERGE_TEXTURES,("Gutter","Footway","Shingle"))
verify_landscape("Furrow",imported_materials.FURROW_TEXTURES,("Drill","Pump","Iron","Board"))
verify_landscape("Toytown",imported_materials.TOYTOWN_TEXTURES,("Slate","Facade","Square","Paper","Trail"))
verify_landscape("Footlights",imported_materials.FOOTLIGHT_TEXTURES,("Velour","Case","Damask","Plaster","Cellar","Paint"))
verify_landscape("Porter",imported_materials.PORTER_TEXTURES,("Carpet","Linen","Oxide","Rivet","Cement"))
verify_landscape("Ballast",imported_materials.BALLAST_TEXTURES,("Sheet","Steel","Ward","Salt"))
shoal=project/"Scans/Shoal"
record=json.loads((shoal/"sources.json").read_text())["Salmon.glb"]
fish=(shoal/"Salmon.glb").read_bytes()
assert record["source"]=="https://mint.gg/free-3d-models/atlantic-salmon" and record["license"]=="CC0-1.0"
assert record["sha256"]==hashlib.sha256(fish).hexdigest() and record["size"]==len(fish)
assert struct.unpack_from("<4sII",fish)==(b"glTF",2,len(fish))
salmon=json.loads(fish[20:20+struct.unpack_from("<I",fish,12)[0]])
primitive=salmon["meshes"][0]["primitives"][0]
assert salmon["accessors"][primitive["indices"]]["count"]==record["triangles"]*3==56982
assert {t["name"] for t in salmon["images"]}=={"diffuse","orm","normal"}
print("Shoal: original salmon, 18994 triangles, diffuse, ORM and normal maps verified.")
verify_landscape("Orderly",imported_materials.ORDERLY_TEXTURES,("Enamel","Sheet","Plaster","Tyre","Form","Traffic"))
verify_landscape("QuietRoom",imported_materials.QUIET_TEXTURES,("Dust","Wear","Mat","Stipple","Blue","Lacquer","Leather","Flake"))
verify_landscape("RecordRoom",imported_materials.FOLIO_TEXTURES,("Buffer","Ceiling","Mark","Soot","Marl","Lath","Paint","Scale"))
verify_landscape("Glaze",imported_materials.GLAZE_TEXTURES,("Lip","Grip","Skirt","Cap"))
verify_landscape("Caldera",imported_materials.CALDERA_TEXTURES,("Chalk","Spar","Drip","Bar","Shingle","Cinder","Enamel","Flake"))
verify_landscape("Crown",imported_materials.CROWN_TEXTURES,("Ribs","Peel","Sedge","Moss","Mat","Arch","Cane","Bank"))
verify_landscape("Fissure",imported_materials.FISSURE_TEXTURES,("Shell","Shore","Bed","Slick","Timber","Lath","Rust","Step"))
verify_landscape("Hadal",imported_materials.HADAL_TEXTURES,("Silt","Fan","Mud","Chalk","Oxide","Yellow","Parquet","Hide"))
verify_landscape("Keeper",imported_materials.KEEPER_TEXTURES,("Shale","Seaweed","Scree","Cross","Garden","Salt","Deck","Beam"))
verify_landscape("Shallows",imported_materials.SHALLOWS_TEXTURES,("Salt","Tide","Bank","Rack","Hull","Stem","Clasp"),
                 tuple(k+".glb" for k in imported_materials.SHALLOWS_MESHES))
verify_landscape("Sickbay",imported_materials.SICKBAY_TEXTURES,("Board","Damp","Scuff","Wax","Strip","Drape","Cotton"))
verify_landscape("Stillness",imported_materials.STILLNESS_TEXTURES,("Shade","Polish","Bower","Seat","Patina","Fallen","Flutter"))
verify_landscape("Whiteout",imported_materials.WHITEOUT_TEXTURES,("Scour","Crust","Shale","Ripstop","Strata"))
verify_landscape("Wadi",imported_materials.WADI_TEXTURES,("Silt","Talus","Barchan","Vein","Shelf","Ledge"))
verify_landscape("Concourse",imported_materials.CONCOURSE_TEXTURES,("Lining","Patch","Folds","Curb","Bitumen","Bone"))
verify_landscape("ContactDesk",imported_materials.CONTACT_TEXTURES,("Crackle","Undercoat","Fibre","Granite","Hide","Larch"))
verify_landscape("Feedline",imported_materials.FEEDLINE_TEXTURES,("Rivet","Skirt","Crown","Deck","Pit","Louvre"),("PilotGuard.glb",))
verify_landscape("Outfall",imported_materials.OUTFALL_TEXTURES,("Arch","Ledge","Sediment","Spall","Ochre","Slab"))
verify_landscape("Crosswalk",imported_materials.DISPATCH_TEXTURES,("Tunnel","Edging","Strip","Panel","Hub","Kerb"))
cutting=project/"Scans/Cutting"
roadbook=json.loads((cutting/"sources.json").read_text(encoding="utf8"))
assert set(roadbook)=={name+".jpg" for name in imported_materials.CUTTING_TEXTURES}
for name,desc in roadbook.items():
    raw=(cutting/name).read_bytes()
    assert desc["license"]=="CC0-1.0" and desc["authors"]
    assert desc["source"].startswith("https://polyhaven.com/a/") and desc["url"].startswith("https://dl.polyhaven.org/")
    assert hashlib.sha256(raw).hexdigest()==desc["sha256"] and len(raw)==desc["size"]
    assert desc["width"]==(2048 if name.startswith("Runoff") else 4096)
    assert desc["channel"]==("nor_dx" if "NormalDX" in name else "arm" if "Masks" in name else "Diffuse")
glass=project/"Scans/Windscreen"
beads=json.loads((glass/"sources.json").read_text(encoding="utf8"))
assert set(beads)==set(imported_materials.GLASS_FILES[1:])
assert len({r["archiveSHA256"] for r in beads.values()})==1
for name,desc in beads.items():
    assert desc["license"]=="CC0-1.0" and desc["source"]=="https://www.texturecan.com/details/155/"
    assert desc["archive"].startswith("https://www.texturecan.com/downloads/others_0004/")
    assert desc["member"]==("others_0004_normal_directx_2k.png" if "NormalDX" in name else "others_0004_opacity_2k.jpg")
    assert hashlib.sha256((glass/name).read_bytes()).hexdigest()==desc["sha256"]
print("Cutting: 12 scanned road layers and two rain maps verified.")
mill=project/"Scans/Mill"
floorbook=json.loads((mill/"sources.json").read_text(encoding="utf8"))
assert set(floorbook)=={name+".jpg" for name in imported_materials.MILL_TEXTURES}
for name,desc in floorbook.items():
    raw=(mill/name).read_bytes()
    assert desc["license"]=="CC0-1.0" and desc["authors"]
    assert desc["source"].startswith("https://polyhaven.com/a/") and desc["url"].startswith("https://dl.polyhaven.org/")
    assert hashlib.sha256(raw).hexdigest()==desc["sha256"] and len(raw)==desc["size"]
    assert desc["width"]==(4096 if name.startswith(("Fired","Bedding")) else 2048)
    assert desc["channel"]==("nor_dx" if "NormalDX" in name else "arm" if "Masks" in name else "Diffuse")
import switch_source
switchroom=project/"Scans/Switchroom"
interlocks=json.loads((switchroom/"sources.json").read_text(encoding="utf8"))
assert set(interlocks)=={k+".glb" for k in imported_materials.SWITCH_MODELS}
for name,stems in imported_materials.SWITCH_MODELS.items():
    entry=interlocks[name+".glb"]
    model,parts=verify_scan(switchroom,name+".glb",entry)
    blob=(switchroom/(name+".glb")).read_bytes()
    staged,pictures=switch_source.split(blob,stems)
    def chunks(raw):
        n=struct.unpack_from("<I",raw,12)[0]
        doc=json.loads(raw[20:20+n])
        def payload(idx):
            v=doc["bufferViews"][idx]
            i=28+n+v.get("byteOffset",0)
            return raw[i:i+v["byteLength"]]
        return doc,payload
    source,before=chunks(blob)
    geom,after=chunks(staged)
    assert not geom.get("images") and not geom.get("textures")
    assert source["meshes"]==geom["meshes"] and source["nodes"]==geom["nodes"]
    assert len(geom["accessors"])==len(source["accessors"])
    for old,new in zip(source["accessors"],geom["accessors"]):
        assert before(old["bufferView"])==after(new["bufferView"])
    assert pictures=={i["name"]:before(i["bufferView"])for i in source.get("images",[])}
    if not stems:
        base=entry["reuse"].split(":")[0]+".glb"
        assert entry["original"]==interlocks[base]["original"] and not model.get("images")
        assert len(parts)==1 and "material" not in parts[0]
        continue
    assert len(parts)==len(stems) and len(model["images"])==3*len(stems)
    for mesh,key in zip(parts,stems):
        instance=model["materials"][mesh["material"]]
        assert instance["name"]==key
        pbr=instance["pbrMetallicRoughness"]
        for tex,suffix in ((pbr["baseColorTexture"],"diff"),(pbr["metallicRoughnessTexture"],"arm"),
                           (instance["normalTexture"],"nor_gl")):
            bitmap=model["images"][model["textures"][tex["index"]]["source"]]
            assert bitmap["name"]==key+"_"+suffix+"_2k"
            assert "bufferView" in bitmap and "uri" not in bitmap
print("Switchroom: 12 CC0 meshes including moving parts, 10 industrial maps and source hashes passed.")
callpoints=project/"Scans/CallPoint"
lettering=json.loads((callpoints/"stencil.json").read_text(encoding="utf8"))
assert lettering["license"]=="OFL-1.1" and lettering["author"] in (callpoints/"Saira-OFL.txt").read_text()
glyphs=(callpoints/"FloorStencil.glb").read_bytes()
assert hashlib.sha256(glyphs).hexdigest()==lettering["sha256"]
assert struct.unpack_from("<4sII",glyphs)==(b"glTF",2,len(glyphs))
glyph_mesh=json.loads(glyphs[20:20+struct.unpack_from("<I",glyphs,12)[0]])
primitive=glyph_mesh["meshes"][0]["primitives"][0]
points=glyph_mesh["accessors"][primitive["attributes"]["POSITION"]]
assert abs(points["min"][1]-1.49)<.001 and abs(points["max"][1]-13.786)<.001
assert glyph_mesh["accessors"][primitive["indices"]]["count"]==lettering["triangles"]*3
equipment=json.loads((callpoints/"sources.json").read_text(encoding="utf8"))
assert set(equipment)=={"PullBox.glb","PullHandle.glb","WallLight.glb","FireBottle.glb","WaterWall.glb"}
for file,entry in equipment.items():
    obj,parts=verify_scan(callpoints,file,entry)
    assert len(parts)==(3 if file in ("FireBottle.glb","WallLight.glb") else 1)
    if file=="PullHandle.glb":
        assert not obj.get("images") and "material" not in parts[0]
        assert entry["original"]==equipment["PullBox.glb"]["original"]
    else:
        assert len(obj["images"])==(9 if file=="FireBottle.glb" else 3)
        assert all("bufferView" in v and "uri" not in v for v in obj["images"])
        mat=obj["materials"][parts[0]["material"]]
        assert "normalTexture" in mat and "metallicRoughnessTexture" in mat["pbrMetallicRoughness"]
print("Parking: alarm pivot, lamp and safety equipment, CC0 sources, textures and hashes verified.")
gantry=project/"Scans/Gantry"
manifest=json.loads((gantry/"sources.json").read_text(encoding="utf8"))
assert set(manifest)=={"Bay"+name+".glb" for name in ("Freight","Pendant","Worklight","Refuge","Shutter","Drum")}
for file,entry in manifest.items():
    obj,parts=verify_scan(gantry,file,entry)
    assert len(parts)==(2 if file=="BayRefuge.glb" else 1)
    if file in ("BayWorklight.glb","BayDrum.glb"):
        assert not obj.get("images") and "material" not in parts[0]
    else:
        illuminated=file in ("BayPendant.glb","BayRefuge.glb")
        assert len(obj["images"])==(4 if illuminated else 3)
        assert all("bufferView" in v and "uri" not in v for v in obj["images"])
        surface=obj["materials"][parts[0]["material"]]
        assert "normalTexture" in surface and "metallicRoughnessTexture" in surface["pbrMetallicRoughness"]
        assert ("emissiveTexture" in surface)==illuminated
print("Gantry: six meshes, original UVs, shared maps, sources and GLB hashes verified.")
exchange=project/"Scans/Exchange"
sources=json.loads((exchange/"sources.json").read_text(encoding="utf8"))
assert set(sources)=={"ExchangeLamp.glb","ExchangeHandset.glb"}
for file,entry in sources.items():
    blob=(exchange/file).read_bytes()
    assert entry["license"]=="CC0-1.0" and entry["sha256"]==hashlib.sha256(blob).hexdigest()
    assert struct.unpack_from("<4sII",blob)==(b"glTF",2,len(blob))
    size,kind=struct.unpack_from("<I4s",blob,12)
    obj=json.loads(blob[20:20+size])
    assert kind==b"JSON" and len(obj["meshes"])==len(obj["nodes"])==1
    assert all("bufferView" in v and "uri" not in v for v in obj["images"])
    parts=obj["meshes"][0]["primitives"]
    assert all(set(part["attributes"])>={"NORMAL","TEXCOORD_0","POSITION"} for part in parts)
    if file=="ExchangeLamp.glb":
        assert len(parts)==2 and "emissiveTexture" in obj["materials"][parts[1]["material"]]
        assert len(entry["files"])==6 and len(obj["images"])==4
    else:
        assert len(parts)==1 and obj["accessors"][parts[0]["indices"]]["count"]==entry["triangles"]*3
        assert (exchange.parent/entry["derivedFrom"]).is_file()
assert len(hall.LAMPS)==33 and hall.BANK=={(10,9),(11,11)}
print("Hall:",hall.check(),"connected bays, all devices within reach, exit gated.")
print("Verified:", {k:len(v) for k,v in files.items()})
with tempfile.TemporaryDirectory() as d:
    for suite in ("pockets","tape","exchange","bay","film","parking","power","motor","suburb","flight","harvest","town","stage","hotel","tide","ward","city","culvert","utility","office","airport","desert","summit","aerie","court","strand","beacon","dive","karst","canopy","thermal","bath","archive","echo","budget"):
        out=Path(d)/suite
        subprocess.run(["g++","-std=c++20","-Wall","-Wextra","-Werror",str(project/f"Tests/{suite}.cpp"),"-o",str(out)],check=True)
        subprocess.run([str(out)],check=True)
for suite in ("benchmark","launch","crew_route","windows_release_check","cook_audit","shared_textures","play_stats"):
    subprocess.run([sys.executable,str(project/f"Tests/{suite}.py")],check=True)
print("Bay:",bay.check(),"architectural parts")
