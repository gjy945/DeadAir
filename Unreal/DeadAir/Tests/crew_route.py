"""Trip order and diagnostic rejection without requiring a running editor."""
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import re
import crew

config=(crew.project/"Config/DefaultGame.ini").read_text(encoding="utf8")
levels=re.findall(r'FilePath="/Game/Generated/(L\d{3})"',config)
route=crew.itinerary(SimpleNamespace(boiler=False,latebell=False))
assert len(route)==24 and [code for _,code,_ in route]==levels[:len(route)]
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
    # A restart at the warehouse is valid. A skipped stop or a reverse
    # transfer cannot be hidden by the final departure marker.
    path.write_text("".join(records[:2]+records[1:]))
    assert crew.verify_trip(path,route)==levels[:len(route)]
    for broken in (records[:-1],records[:1]+records[2:],records+records[:1],
                   records+["Decoder error:"],records+["Ensure condition failed:"],
                   records[:-1]+["CrewCheck L007 phase=20"]):
        path.write_text("".join(broken)+"\nCrewCheck chalk passage PASS\n")
        try:crew.verify_trip(path,route)
        except RuntimeError:continue
        raise AssertionError("Incorrectly accepted a damaged or incomplete trip")
print("Crew itinerary: 24 starts, normal and alternate routes, restart and invalid logs PASS.")
