"""Level 115 fittings. The mobile bays retain a single authored pivot."""
import json

PARTS={
    "IndexRack":"steel-pallet-rack","IndexCartons":"cardboard-boxes",
    "IndexParcel":"cardboard-moving-boxes","IndexSafe":"double-door-office-safe",
    "IndexFire":"fire-extinguisher",
    "IndexStair":"library-rolling-ladder","IndexDesk":"library-reading-lectern",
    "IndexDoor":"steel-security-door",
}
def transfer(mesh,manifest,public,folder,digest):
    scans=json.loads((folder/"sources.json").read_text())
    for key,label in PARTS.items():
        record=scans[label+".glb"]
        assert record["license"]=="CC0-1.0" and record["source"]=="https://tevy.dev/models/"+label
        if key=="IndexDoor":
            mesh(key,label,"Archive","archive",members=["door_mesh","push_bar_mesh"])
            mesh("IndexFrame",label,"Archive","archive",members=["steel_security_door"])
        else:
            mesh(key,label,"Archive","archive")
