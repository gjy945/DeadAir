"""Break the CC0 bunker kit into passages, a blast frame, leaf and wheel."""
import json

PARTS={"Bunker":"bunker-corridor-kit","Headset":"over-ear-headphones"}
MODULES={
    "HushTube":"bunker_straight","HushElbow":"bunker_corner","HushSplit":"bunker_t_junction",
    "HushSteps":"bunker_stair_down","HushStudio":"bunker_control_room",
    "HushBaffle":"Mesh_2","HushSteel":"blast_door_mesh","HushWheel":"door_wheel_mesh",
}
def transfer(mesh,manifest,public,folder,digest):
    scans=json.loads((folder/"sources.json").read_text())
    for name in PARTS.values():
        cert=scans[name+".glb"]
        assert cert["license"]=="CC0-1.0" and cert["source"]=="https://tevy.dev/models/"+name
    for key,part in MODULES.items():
        mesh(key,PARTS["Bunker"],"Echo","echo",members=[part],pivot="center" if key=="HushWheel" else "base")
    mesh("HushPhones",PARTS["Headset"],"Echo","echo")
