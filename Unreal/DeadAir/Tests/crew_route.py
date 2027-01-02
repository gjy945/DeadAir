"""Trip order and diagnostic rejection without requiring a running editor."""
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import re
import crew

config=(crew.project/"Config/DefaultGame.ini").read_text(encoding="utf8")
levels=re.findall(r'FilePath="/Game/Generated/(L\d{3})"',config)
route=crew.itinerary(SimpleNamespace(boiler=False,latebell=False))
assert len(route)==30 and [code for _,code,_ in route]==levels[:len(route)]
tower=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,beacon=True))
assert [row[1] for row in tower[:2]]==["L097","L007"]
assert tower[0][2][:3]==("distress lamp","cemetery alarm","well recording")
for turtle in (False,True):
    crossing=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,strand=True,turtle=turtle))
    assert [row[1] for row in crossing[:2]]==["L048","L097"]
    assert ("passenger stroke" in crossing[0][2])==turtle and "under sail" in crossing[0][2]
yard=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,court=True))
assert [r[1] for r in yard[:2]]==["L188","L048"]
assert yard[0][2][3:6]==("ward standoff","parking brake","rolling cover")
piers=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,aerie=True))
assert [r[1] for r in piers[:2]]==["L063","L188"]
assert piers[0][2][-3:]==("wind release","listening post","courtyard drop")
ridge=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,summit=True))
assert [leg[1] for leg in ridge[:2]]==["L093","L063"]
assert ridge[0][2][4:7]==("tent card","ice support","ice crossing")
for start in ("airport","layover"):
    active=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,airport=True,layover=start=="layover"))
    assert [chapter[1] for chapter in active[:2]]==["L036","L046"]
    assert active[0][2][-4:]==("checked bag","upright crossing","boarding gate","jet bridge")
markers=[test for _,_,checks in route for test in checks]
assert len(markers)==len(set(markers)), "A previous chapter could satisfy this check"
for index,(station,level,_) in enumerate(route):
    opt=SimpleNamespace(boiler=False,latebell=False,**{station:True})
    assert crew.itinerary(opt)==route[index:]
high=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,tide=True,highwater=True))
assert high[0]==("tide","L054",("bridge stop","anchor fall","drain plug","shared water","flood gate"))
assert high[1:]==route[11:] and "drain plug" not in markers
callback=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,ward=True,callback=True))
assert callback[0]==("ward","L109",("return call","remote isolation",*route[11][2]))
assert callback[1:]==route[12:] and not {"return call","remote isolation"}.intersection(markers)
refuge=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,city=True,refuge=True))
assert refuge[0]==("city","L011",("signal stop",*route[12][2]))
assert refuge[1:]==route[13:] and "signal stop" not in markers
outfall=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,drain=True,outfall=True))
assert outfall[0]==("drain","L034",(*route[13][2][:4],"drifting can","can at bend",*route[13][2][4:]))
assert outfall[1:]==route[14:] and "drifting can" not in markers
pair=crew.itinerary(SimpleNamespace(boiler=False,latebell=False,utility=True,treadle=True))[:2]
assert [chapter for _,chapter,_ in pair]==["L002","L004"]
assert pair[0][2][4:7]==("held treadle","delayed contact","feed restored")
handoff=pair[1][2].index("developed sheet")
assert pair[1][2][handoff:handoff+4]==("developed sheet","crossed line","extension silent","ringing line")
alternate=crew.itinerary(SimpleNamespace(boiler=True,latebell=True))
actions=[action for _,_,checks in alternate for action in checks]
assert {"shared cab","steam loss","emergency release"}<=set(actions)
assert not {"split cabs","valve handoff","shared stop"}&set(actions)

# The isolated parking route is complete only after the guest and host
# have both seen the signal change and the corresponding gate open.
for mode in ("exchange_only","gantry_only","park_only","crane","campaign"):
    seen=[]
    crew.hall_checks(lambda player,mark:seen.append((player,mark)),**({mode:True} if mode!="campaign" else {}))
    for player in ("guest","host"):
        assert (player,"CrewCheck paired rings and guest callback PASS") in seen
        assert ((player,"CrewCheck ground bell PASS") in seen)==(mode=="park_only")
        assert ((player,"CrewCheck two axles blue gate PASS") in seen)==(mode=="park_only")
        assert ((player,"CrewCheck passenger shelter PASS") in seen)==(player=="host" and mode in ("campaign","crane"))
        assert ((player,"CrewCheck shared park PASS") in seen)==(mode in ("park_only","crane","campaign"))
        for milestone in ("branch matched","shared power"):
            assert ((player,"CrewCheck "+milestone+" PASS") in seen)==(mode in ("campaign","crane"))
        steam=(player,"CrewCheck shared steam PASS")
        latch=(player,"CrewCheck latched pedal PASS")
        assert (steam in seen)==(mode=="campaign")
        assert (latch in seen)==(mode=="campaign")
        if mode=="campaign":
            assert seen.index((player,"CrewCheck branch matched PASS")) < seen.index(steam)
            assert seen.index(steam) < seen.index(latch) < seen.index((player,"CrewCheck shared power PASS"))
        marker=(player,"CrewCheck travelling crane PASS")
        assert (marker in seen)==(mode=="crane")
        if mode=="crane":
            assert seen.index((player,"CrewCheck branch matched PASS"))<seen.index(marker)
            assert seen.index(marker)<seen.index((player,"CrewCheck shared power PASS"))
        if mode=="park_only":
            axle=seen.index((player,"CrewCheck two axles blue gate PASS"))
            assert seen.index((player,"CrewCheck ground bell PASS"))<axle<seen.index((player,"CrewCheck shared park PASS"))

for track in ("-1","1"):
    for erase in (False,True):
        outcome="blank tape" if erase else "broadcast master"
        actions=["master across aisle PASS wing=", "dark threshold PASS track=", "two headsets PASS track=", outcome+" PASS track="]
        raw="".join("CrewCheck "+step+track+"\n" for step in actions)+"CrewCheck end credits PASS\n"
        assert crew.check_master({"host":raw,"guest":raw},archive=True,erase=erase)==int(track)
        for bad in (raw.replace("track="+track,"track="+str(-int(track)),1),raw.replace("wing=","missing="),
                    raw.replace("end credits","premature"),raw.replace("blank tape","other").replace("broadcast master","other")):
            try:crew.check_master({"host":raw,"guest":bad},archive=True,erase=erase)
            except RuntimeError:continue
            raise AssertionError("Invalid master handoff accepted")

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
                   records[:-1]+["CrewCheck L006 phase=20"]):
        path.write_text("".join(broken)+"\nCrewCheck dark threshold PASS\n")
        try:crew.verify_trip(path,route)
        except RuntimeError:continue
        raise AssertionError("Incorrectly accepted a damaged or incomplete trip")
print("Crew itinerary: 30 starts, normal and alternate routes, restart and invalid logs PASS.")
