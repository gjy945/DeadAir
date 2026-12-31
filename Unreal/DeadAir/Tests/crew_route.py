"""Trip order and diagnostic rejection without requiring a running editor."""
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import re
import crew

config=(crew.project/"Config/DefaultGame.ini").read_text(encoding="utf8")
levels=re.findall(r'FilePath="/Game/Generated/(L\d{3})"',config)
route=crew.itinerary(SimpleNamespace(boiler=False,latebell=False))
assert len(route)==29 and [code for _,code,_ in route]==levels[:len(route)]
markers=[test for _,_,checks in route for test in checks]
assert len(markers)==len(set(markers)), "A previous chapter could satisfy this check"
for index,(station,level,_) in enumerate(route):
    opt=SimpleNamespace(boiler=False,latebell=False,**{station:True})
    assert crew.itinerary(opt)==route[index:]
alternate=crew.itinerary(SimpleNamespace(boiler=True,latebell=True))
actions=[action for _,_,checks in alternate for action in checks]
assert {"shared cab","steam loss","emergency release"}<=set(actions)
assert not {"split cabs","valve handoff","shared stop"}&set(actions)

with TemporaryDirectory() as tmp:
    path=Path(tmp)/"guest.log"
    records=[f"LogTemp: Display: CrewCheck {code} phase=2\n" for _,code,_ in route]
    starts=[f"CrewCheck operator ready {code} PASS\n" for _,code,_ in route]
    live=[intro+step for intro,step in zip(starts,records)]
    path.write_text("".join(live[:2]+live[1:]))
    assert crew.verify_trip(path,route,guest=True)==levels[:len(route)]
    sea=levels.index("L048")
    for bad in (records[sea],records[sea]+starts[sea],starts[sea]+live[sea],
                starts[sea-1]+records[sea]):
        path.write_text("".join(live[:sea]+[bad]+live[sea+1:]))
        try:crew.verify_trip(path,route,guest=True)
        except RuntimeError:continue
        raise AssertionError("Accepted a shore handoff with the wrong pawn setup order")
    # A restart at the warehouse is valid. A skipped stop or a reverse
    # transfer cannot be hidden by the final departure marker.
    path.write_text("".join(records[:2]+records[1:]))
    assert crew.verify_trip(path,route)==levels[:len(route)]
    for broken in (records[:-1],records[:1]+records[2:],records+records[:1],
                   records+["Decoder error:"],records+["Ensure condition failed:"],
                   records[:-1]+["CrewCheck L115 phase=20"]):
        path.write_text("".join(broken)+"\nCrewCheck pool telephone PASS\n")
        try:crew.verify_trip(path,route)
        except RuntimeError:continue
        raise AssertionError("Incorrectly accepted a damaged or incomplete trip")
print("Crew itinerary: 29 starts, normal and alternate routes, restart and invalid logs PASS.")
