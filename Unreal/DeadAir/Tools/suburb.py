"""Cut licensed house kits at their original hinges and room grid in metres."""
import hashlib
import json
from motor import bake

# The origin is on the wall centreline. Blender -Y becomes +Y in Unreal.
# This preserves the door hinge, sill height and stairwell opening across
# the moving and fixed pieces, instead of centring each on its bounds.
MODULES={
    "nordic-house-wall-door":[("Jamb",lambda n:n!="door_mesh",(0,0,0)),
                              ("Leaf",lambda n:n=="door_mesh",(-.45,.02,0))],
    "garage":[("Shed",lambda n:n!="garage_door_mesh",(0,0,0)),
              ("TiltDoor",lambda n:n=="garage_door_mesh",(0,-2.98,2.25))],
    "interior-wall-kit":[("Partition",lambda n:n=="wall_2m",(1,0,0)),
                         ("Passage",lambda n:n=="wall_arch_2m",(8.4,0,0))],
}

for item,name,origin in (
    ("nordic-house-wall","Cladding",(0,0,0)),
    ("nordic-house-wall-window","Casement",(0,0,0)),
    ("red-wooden-house-outer-corner","Quoin",(0,0,0)),
    ("red-wooden-house-pine-floor","Boards",(1,-1,0)),
    ("red-wooden-house-porch-deck","Stoop",(1,0,.37)),
    ("red-wooden-house-porch-roof","Awning",(1,0,.37)),
    ("red-wooden-house-roof-section","Roofing",(0,0,0)),
    ("red-wooden-house-gable-wall","Gable",(0,0,0)),
    ("red-wooden-house-chimney","Flue",(0,0,0)),
    ("red-wooden-house-stairs","Steps",(0,0,0)),
    ("red-wooden-house-floor-stairwell","Well",(0,0,0))):
    MODULES[item]=[(name,lambda n:True,origin)]

FURNITURE={
    "Hedge":"clipped-hedge-straight", "Meter":"junction-box-cluster", "Letterbox":"mailbox",
    "Counter":"kitchen-base-units", "Hanging":"kitchen-wall-units", "ColdBox":"refrigerator",
    "Cot":"rumpled-single-bed", "Drapes":"sheer-linen-curtains-open", "Closet":"wardrobe",
    "Rocker":"white-double-light-switch",
}
HOME={
    "Radio":"vintage_radio_transceiver", "Settee":"chinese_sofa", "Tea":"chinese_tea_table",
    "Credenza":"chinese_console_table", "Porcelain":"plastic_thermos", "Lounge":"chinese_armchair",
    "Cupboard":"chinese_cabinet", "Album":"standing_picture_frame_02","Portrait":"hanging_picture_frame_01",
    "Books":"wooden_bookshelf_worn","Gutter":"modular_metal_gutter","Planter":"planter_pot_clay",
    "YardHose":"garden_hose_wall_mounted_01","Hydrant":"fire_hydrant",
}

def transfer(project,out,mesh,manifest):
    folder=project/"Scans/Suburb"
    sources=json.loads((folder/"sources.json").read_text())
    assert set(sources)=={s+".glb" for s in [*MODULES,*FURNITURE.values()]}
    result={}
    for name,parts in MODULES.items():
        file=folder/(name+".glb")
        cert=sources[file.name]
        assert cert["license"]=="CC0-1.0" and hashlib.sha256(file.read_bytes()).hexdigest()==cert["sha256"]
        for key,record in bake(file,out,parts).items():
            result[key]=dict(record,originalPath="Suburb/"+file.name,source=cert["source"],original=cert["sha256"])
    manifest["suburb"]=result
    for key,name in FURNITURE.items():mesh(key,name,"Suburb","suburb")
    for key,name in HOME.items():mesh(key,name,"models","home")
