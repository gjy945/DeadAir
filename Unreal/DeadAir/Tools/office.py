"""Original film lab with licensed office, photographic and airside fittings."""
import json

FITTINGS={
    "Slats":"wooden-venetian-blind","FilmCounter":"bank-teller-counter",
    "Microphone":"microphone-set","FilmTray":"paint-tray","CameraBody":"digital-camera",
    "CameraStand":"camera-tripod","Ticket":"photo-id-access-card","CoatRail":"oak-coat-hook-rail",
    "BagTrain":"baggage-tractor","CoatBench":"locker-room-coat-rail-bench",
}


def transfer(mesh,manifest,project):
    directory=project/"Scans/Office"
    sources=json.loads((directory/"sources.json").read_text(encoding="utf8"))
    # Keep office-specific finishes and scale but let the shader sample the
    # same texture objects already used by plaster and general surface wear.
    for key,shared,tint in (("CarbonPile","Wear",[.43,.54,.56]),("SmokePaint","Chalk",[.74,.77,.72])):
        base=manifest["surfaces"][shared]
        for file,sha in base["hashes"].items():
            assert sources[file]["license"]=="CC0-1.0" and sources[file]["sha256"]==sha
        manifest["surfaces"][key]=dict(base,tint=tint,textureGroup=shared)
    for label,name in FITTINGS.items():
        record=sources[name+".glb"]
        mesh(label,name,record.get("library","Office").removeprefix("SourceAssets/"),"office")
        assert manifest["office"][label]["original"]==record["sha256"]
