"""Condition original CC0 courtyard props and verify every map channel."""
import json

ITEMS={
    "BudVase":("celadon-bud-vase",None),
    "SeaPrint":("framed-seascape-photo",None),
    "LiBooks":("lying-book-stack",None),
    "CastIronPlant":("potted-aspidistra",None),
    "YardLeaf":("wooden-interior-door",("door_mesh","handle_mesh")),
    "YardFrame":("wooden-interior-door",("wooden_interior_door",)),
}
FINISH={
    "LimeStucco":("white",[.89,.87,.845]),
    "PoolPlaster":("damp",[.58,.61,.64]),
    "StormRunoff":("rain",[.52,.56,.53]),
    "FountainWalk":("path",[.66,.65,.59]),
    "RingCurb":("rim",[.52,.49,.39]),
    "MossLawn":("moss",[.45,.51,.41]),
    "NursesTile":("ward",[.75,.78,.79]),
    "MapleDrum":("wood",[.85,.705,.52]),
}

def transfer(mesh,manifest,public,digest):
    for key,(model,parts) in ITEMS.items():
        mesh(key,model,"court","court",members=parts)
    folder=public/"court"
    records=json.loads((folder/"sources.json").read_text())
    def check(name):
        data=records[name]
        assert data["license"]=="CC0-1.0" and data["sha256"]==digest(folder/name),name
        return data["sha256"]
    for key,(name,tint) in FINISH.items():
        maps={"color":name+".jpg","normalgl":name+"-n.jpg","arm":name+"-arm.jpg"}
        manifest["surfaces"][key]=dict(source=records[maps["color"]]["source"],directory="../court",
            maps=maps,hashes={n:check(n) for n in maps.values()},tint=tint)
    assert check("high.hdr")==manifest["skies"]["Squall"]["original"]
    manifest["skies"]["RainCourt"]=dict(file="court/low.hdr",source=records["low.hdr"]["source"],
        original=check("low.hdr"))
