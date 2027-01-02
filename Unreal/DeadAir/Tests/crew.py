"""Run separate, private UE listen and client processes over loopback."""
from pathlib import Path
import argparse
import os
import re
import socket
import subprocess
import tempfile
import time

project=Path(__file__).resolve().parents[1]

def itinerary(opt):
    # Each row names the map where both peers must do the work. A transfer
    # marker is acknowledged on the receiving map, after both pawns arrive.
    route=[
        ("hall","L000",()),("bay","L001",()),("park","L035",()),("power","L003",()),
        ("road","L069",("passenger switches","service bay","dipped traffic","shared road","street arrival")),
        ("street","L009",("shared hinges","street tuning","shared tape","shared suburb")),
        ("field","L010",("field escape","shared vane","shared bypass","shared granary","shared projector")),
        ("town","L094",("shared cottage","tripod shutter","held frame","town sight","bell diversion","shared curtain")),
        ("stage","L074",("playbill","spotlight","guest in audience","truck clearance","stage descent")),
        ("hotel","L005",("luggage","scout lure","lift reversal","shared cab" if opt.boiler else "split cabs",
                         *(() if opt.boiler else ("cold curtain",)),"nest search",
                         "steam loss" if opt.boiler else "valve handoff","hotel stairs")),
        ("tide","L054",("bridge stop","anchor fall",*(("drain plug",) if getattr(opt,"highwater",False) else ()),"shared water","flood gate")),
        ("ward","L109",(*(("return call","remote isolation") if getattr(opt,"callback",False) else ()),"ward clearance","shared film","cart obstruction","ward line","ambulance bay")),
        ("city","L011",(*(("signal stop",) if getattr(opt,"refuge",False) else ()),"shared ticket","all aboard","riding together","emergency release" if opt.latebell else "shared stop",
                        "pressure release","open shaft")),
        ("drain","L034",("shared float","rat diversion","water switch","paired glare",
                          *(("drifting can","can at bend") if getattr(opt,"outfall",False) else ()),"steam return","service ladder")),
        ("utility","L002",("pressure drop","occupied rail","counterweight","carrier switch","held treadle","delayed contact","feed restored","shared relay","switchboard arrival")),
        ("office","L004",("contact plate","open pouch","safe loading","darkroom shade","developed sheet",
                          "crossed line","extension silent","ringing line","broken tape","shared boarding pass","reverse walk","office departure")),
        ("airport","L036",("bag receipt","shared manifest","escalator ascent","clock brake","private lens",
                            "aircraft photo","scanner reverse","low crossing","checked bag","upright crossing","boarding gate","jet bridge")),
        ("desert","L046",("canteens","bearing and water","well rope","signal gust","private scope","ridge group",
                           "raised stone","snow line")),
        ("summit","L093",("shared beacon","secured rope","belay crossing","moving snow","tent card","ice support","ice crossing",
                           "dish operator","radio reply","cloud pier")),
        ("aerie","L063",("rope operator","ladder locked","private ascent","lantern sight","three boards",
                         "bridge brake","shared landing","private bars","wind release","listening post","courtyard drop")),
        ("court","L188",("entry exposure","switchboard call","garden clock","ward standoff","parking brake","rolling cover",
                        "unwatched blind","old negative","sea window")),
        ("strand","L048",("turtle radio" if getattr(opt,"turtle",False) else "mirror reply",
                          "capstan stop","pier assembly","passenger bearing","under sail",
                          *(("passenger stroke",) if getattr(opt,"turtle",False) else ()),
                          "reef channel","lighthouse mooring")),
        ("beacon","L097",("distress lamp","cemetery alarm","well recording","diverted ray","open breaker","airtight hose","dive bag")),
        ("dive","L007",("dry line","split depth","tank reserve","shared gong","lee rope","free hands","bait release","air pocket","chalk passage")),
        ("karst","L008",("cave echo","shared coil","twin anchors","separate ropes","survey camp",
                          "lamp crossing","crew ashore","lift interlock","water return","partner brake","root assembly","stake 74")),
        ("canopy","L023",("separate basket","upper stop","tree chorus","shared sun","wet arch","rain vessel",
                           "separate chute","spring restored","spring assembly","hot spring")),
        ("thermal","L027",("bath tape","flow dial","first ledge","developed film","private rope","second rim",
                            "uncovered rim","closed shaft","hidden arch","porcelain","tile assembly","tile bath")),
        ("bath","L037",("beach ball","current warning","quiet landing","interlock","low beam","low arrival","rising water",
                        "off mooring","both ashore","gutter slip","dry ledger","archive assembly","pool telephone")),
        ("archive","L115",("listen circuit","matched knocks","aisle stop","master across aisle","cold wire","spinning archive",
                           "spool handoff","tape copy","archive latch","fire assembly","dark threshold")),
        ("echo","L006",("private receiver","two headsets","silent circuit","circuit restored",
                       "empty booth" if getattr(opt,"erase",False) else "second footfall",
                       "halted steel","quiet hinge","duck under wheel","studio assembly","first decision",
                       "split decision","blank tape" if getattr(opt,"erase",False) else "broadcast master","end credits")),
    ]
    first=next((i for i,(name,_,_) in enumerate(route) if getattr(opt,name,False)),0)
    return route[first:]

def check_master(traces,*,archive,erase):
    """The reel removed in the archive must reach both receivers and the ending."""
    tags=["two headsets","blank tape" if erase else "broadcast master"]
    if archive:tags=["master across aisle","dark threshold"]+tags
    expected=None
    for role,raw in traces.items():
        positions=[]
        for label in tags:
            suffix="wing" if label=="master across aisle" else "track"
            hits=list(re.finditer(r"CrewCheck "+label+r" PASS "+suffix+r"=(-?1)\b",raw))
            if not hits:raise RuntimeError(f"Missing {role} recording at {label}")
            match=hits[-1]
            positions.append(match.start())
            if expected is None:expected=int(match[1])
            if int(match[1])!=expected:raise RuntimeError(f"{role} changed master at {label}")
        if positions!=sorted(positions) or raw.rfind("CrewCheck end credits PASS")<positions[-1]:
            raise RuntimeError(f"Unexpected {role} ending order")
        other="broadcast master" if erase else "blank tape"
        if "CrewCheck "+other+" PASS" in raw:raise RuntimeError(f"Both endings played for {role}")
    if expected is None:raise RuntimeError("No receiver to compare")
    return expected

def verify_trip(log,route,*,guest=False):
    data=log.read_text(encoding="utf8",errors="replace")
    failures=("CrewCheck failed","Fatal error:","Assertion failed:","Ensure condition failed:",
              "Failed to connect to ::1 port","DDCTask.OnLoadComplete: Request Failed","Decoder error:")
    for issue in failures:
        if issue in data:raise RuntimeError(f"{issue} in {log}")
    # A guest must finish local setup once per map, including restarts,
    # before it can enter the first joint step. A skipped or late start in
    # any chapter must fail even when the final handoff was reached.
    if guest:
        events=re.findall(r"CrewCheck (?:operator ready (L\d+) PASS|(L\d+) phase=2\b)",data)
        pending=None
        for ready,step in events:
            if ready:
                if pending:raise RuntimeError(f"Duplicate setup for {pending} in {log}")
                pending=ready
            else:
                if step!=pending:raise RuntimeError(f"Unprepared operator for {step} in {log}")
                pending=None
        if pending:raise RuntimeError(f"Incomplete guest entry to {pending} in {log}")
    # Allow a wipe to restart a chapter. Skips or returning to an older
    # chapter after a completed handoff are always failures.
    observed=[]
    for level in re.findall(r"CrewCheck (L\d+) phase=2\b",data):
        if not observed or observed[-1]!=level:observed.append(level)
    expected=[code for _,code,_ in route]
    if observed!=expected:raise RuntimeError(f"{log}: expected {expected}, got {observed}")
    return observed

def main():
    args=argparse.ArgumentParser()
    args.add_argument("--engine",type=Path,default=os.environ.get("UE_ROOT"))
    args.add_argument("--to-booth",action="store_true",help="wait for the dark threshold after passing the archive door")
    args.add_argument("--to-archive",action="store_true",help="continue through the pool phone and wait for both readers")
    args.add_argument("--to-pools",action="store_true",help="leave the spring at the first pool tile")
    args.add_argument("--to-spring",action="store_true",help="verify the shared chute and arrival at the spring")
    args.add_argument("--to-grove",action="store_true",help="stop after the first arrival in the petrified garden")
    args.add_argument("--to-karst",action="store_true",help="stop the diving run on arrival in the limestone caves")
    args.add_argument("--to-dive",action="store_true",help="end the lighthouse probe at the diving wreck")
    args.add_argument("--to-beacon",action="store_true",help="end the sailing probe at the lighthouse")
    args.add_argument("--to-strand",action="store_true",help="end the courtyard probe at the beach")
    args.add_argument("--to-court",action="store_true",help="end the cloud bridge test after the courtyard landing")
    args.add_argument("--to-aerie",action="store_true",help="stop a summit probe at the cloud pier")
    args.add_argument("--to-desert",action="store_true",help="stop an airport or layover probe at the survey camp")
    args.add_argument("--to-airport",action="store_true",help="stop an office or afterprint probe at baggage claim")
    args.add_argument("--four",action="store_true",help="join two late guests and check a fifth player cannot enter")
    args.add_argument("--lag",action="store_true",help="simulate 35–55 ms per outgoing link and 1%% packet loss")
    args.add_argument("--road",action="store_true",help="start the paired probe at the motorway")
    args.add_argument("--rejoin",action="store_true",help="leave the cabin and rejoin with the same local player")
    args.add_argument("--porch",action="store_true",help="drive to the street, test torch pursuit and the doorbell, stop at the field gate")
    args.add_argument("--alarm",action="store_true",help="leave the street alarm connected")
    args.add_argument("--convoy",action="store_true",help="four people in the same car, continue to the street")
    hills=args.add_mutually_exclusive_group()
    hills.add_argument("--exhaust",action="store_true",help="operate the pressure tread from the guest and open the red valve on the host")
    hills.add_argument("--switchroom",action="store_true",help="match the cutout, move the crane and take the bridge")
    hills.add_argument("--parking",action="store_true",help="trip the ground bell from the relay floor")
    hills.add_argument("--gantry",action="store_true",help="ride the bypass with a remote catch operator")
    hills.add_argument("--cutout",action="store_true",help="isolate the jammed feed and repair it from a second machine")
    hills.add_argument("--exchange",action="store_true",help="check both switchboard light states, opening wall and first server travel")
    hills.add_argument("--mill",action="store_true",help="check the field bypass and both arrivals at the clockwork town")
    hills.add_argument("--field",action="store_true",help="start at the wheat field and continue to town")
    hills.add_argument("--fair",action="store_true",help="check night exposure and both arrivals at the theatre")
    hills.add_argument("--town",action="store_true",help="start at the clockwork town")
    hills.add_argument("--soil",action="store_true",help="verify a burrow strike, spectating and a team wipe")
    hills.add_argument("--matinee",action="store_true",help="check the audience, scenery and both hotel arrivals")
    hills.add_argument("--stage",action="store_true",help="enter the theatre and continue through the hotel")
    hills.add_argument("--laundry",action="store_true",help="split the lifts, turn the cold valve and enter the stairwell")
    hills.add_argument("--scald",action="store_true",help="share a cab, lose a rider to steam and reach the stairwell")
    hills.add_argument("--hotel",action="store_true",help="enter the hotel and take both lifts")
    hills.add_argument("--boiler",action="store_true",help="share one car and finish after the host is scalded")
    hills.add_argument("--highwater",action="store_true",help="release the anchor at the crest to drain the well")
    hills.add_argument("--handpump",action="store_true",help="miss the crest and operate both pump valves")
    hills.add_argument("--tide",action="store_true",help="enter at the flooded staircase and continue to the ward")
    hills.add_argument("--callback",action="store_true",help="test a blocked isolation call and continue through to the city")
    hills.add_argument("--ward",action="store_true",help="enter at the emergency ward")
    hills.add_argument("--undertow",action="store_true",help="lose one player at the missing span, then wipe")
    hills.add_argument("--swipe",action="store_true",help="cross a committed clump swing with a second player")
    hills.add_argument("--busload",action="store_true",help="two passengers join the bus in motion and alight with the first pair")
    hills.add_argument("--city",action="store_true",help="change buses and climb down to the culvert")
    hills.add_argument("--drain",action="store_true",help="start at the measuring line in the culvert")
    hills.add_argument("--latebell",action="store_true",help="miss the illuminated water tower and release the doors")
    hills.add_argument("--refuge",action="store_true",help="Call a four-lane stop, board the shuttle and reach the drain")
    hills.add_argument("--crosswalk",action="store_true",help="test a collision and guest interaction after loss of host")
    hills.add_argument("--outfall",action="store_true",help="release a can on the guest, observe it downstream and enter the pipes")
    hills.add_argument("--backwash",action="store_true",help="separate water damage and recover after a full wipe")
    hills.add_argument("--treadle",action="store_true",help="guest stands on the supply treadle, wait for the relay, then enter the office")
    hills.add_argument("--utility",action="store_true",help="start at the pipework and continue into the office")
    hills.add_argument("--office",action="store_true",help="start at the registration windows")
    hills.add_argument("--duet",action="store_true",help="split patrols between partners and lose the host at the bridge")
    hills.add_argument("--afterprint",action="store_true",help="join after the host has exposed a plate")
    hills.add_argument("--airport",action="store_true",help="start with the belt, stairs and boarding pass")
    hills.add_argument("--desert",action="store_true",help="start at the survey camp")
    hills.add_argument("--layover",action="store_true",help="join after baggage is recovered at lost property")
    hills.add_argument("--heatwave",action="store_true",help="lose the host to exposure, continue alone, then restart")
    hills.add_argument("--caravan",action="store_true",help="two late arrivals take over the compass and well rope")
    hills.add_argument("--sandfall",action="store_true",help="repel a sand spirit without spending the partner's water")
    hills.add_argument("--summit",action="store_true",help="cross the snow line and continue on the cloud piers")
    hills.add_argument("--aerie",action="store_true",help="start on the windward boardwalk")
    hills.add_argument("--avalanche",action="store_true",help="shelter one climber, lose the other and retry after a wipe")
    hills.add_argument("--snowdog",action="store_true",help="test sight, pursuit and two different lights at camp")
    hills.add_argument("--riggers",action="store_true",help="two late joiners, disconnect the line holder, finish the haul")
    hills.add_argument("--linecut",action="store_true",help="lose the hoist client without sending a leave request")
    hills.add_argument("--court",action="store_true",help="start in the courtyard and take the boat")
    hills.add_argument("--echo",action="store_true",help="share the last room, hush both sets and broadcast")
    hills.add_argument("--erase",action="store_true",help="divert sound into the side room and erase the master")
    hills.add_argument("--heel",action="store_true",help="land by a listener then isolate the sets behind steel")
    hills.add_argument("--choir",action="store_true",help="three later arrivals confirm the same ending")
    hills.add_argument("--archive",action="store_true",help="identify a master and hand off the deck in the archive")
    hills.add_argument("--splice",action="store_true",help="disconnect the guest winding a live reel")
    hills.add_argument("--brake",action="store_true",help="steady a running reel and protect a splice")
    hills.add_argument("--arc",action="store_true",help="cross a live wire, spectate and restart the archive")
    hills.add_argument("--stacks",action="store_true",help="join after the master has been removed and power isolated")
    hills.add_argument("--bath",action="store_true",help="take both routes across the tiled pool")
    hills.add_argument("--pontoon",action="store_true",help="four readers cross in the same pontoon")
    hills.add_argument("--mooring",action="store_true",help="lose the only passenger before the far bank")
    hills.add_argument("--plug",action="store_true",help="redirect the beach ball and let the current resume")
    hills.add_argument("--eddy",action="store_true",help="test individual current exposure and wipe")
    hills.add_argument("--thermal",action="store_true",help="climb both falls from the hot spring")
    hills.add_argument("--valve",action="store_true",help="take over the flow wheel after a disconnect")
    hills.add_argument("--rim",action="store_true",help="join on the exposed shelf after the shaft seals")
    hills.add_argument("--fault",action="store_true",help="sprint across the stormstone and check blast radius")
    hills.add_argument("--plume",action="store_true",help="check personal scalding and wipe recovery")
    hills.add_argument("--canopy",action="store_true",help="take the shared basket to the petrified garden")
    hills.add_argument("--basket",action="store_true",help="carry four passengers to the canopy")
    hills.add_argument("--glass",action="store_true",help="release the garden mirror after its operator disconnects")
    hills.add_argument("--glint",action="store_true",help="drive the garden hound away with two different torches")
    hills.add_argument("--karst",action="store_true",help="start at survey stake 72 in the living cave")
    hills.add_argument("--fracture",action="store_true",help="bridge noise, tar death and team recovery at the survey camp")
    hills.add_argument("--winch",action="store_true",help="four riders at the sump and a lost valve operator")
    hills.add_argument("--dive",action="store_true",help="start in the sideways living room")
    hills.add_argument("--lifeline",action="store_true",help="two late divers and loss of the client carrying the harpoon")
    hills.add_argument("--donor",action="store_true",help="share air, lose a diver and release the aiming station")
    hills.add_argument("--blackwater",action="store_true",help="test concurrent sound and light tracking at two depths")
    hills.add_argument("--beacon",action="store_true",help="begin at the lighthouse with a clean deck")
    hills.add_argument("--glare",action="store_true",help="expose one player to the beam while the other is sheltered")
    hills.add_argument("--strand",action="store_true",help="start on the beach")
    hills.add_argument("--visitor",action="store_true",help="lose the exposed reader behind the glass")
    hills.add_argument("--postcard",action="store_true",help="join after the darkroom print has changed")
    hills.add_argument("--shipmates",action="store_true",help="board two late guests, then lose the pilot")
    hills.add_argument("--turtle",action="store_true",help="rescue and answer the radio instead of using the mirror")
    hills.add_argument("--radio",action="store_true",help="exchange Chinese messages and an existing, non-musical recording over Opus; no microphone")
    opt=args.parse_args()
    if opt.to_booth and not opt.archive:
        args.error("--to-booth requires --archive")
    if opt.to_archive and not opt.bath:
        args.error("--to-archive requires --bath")
    if opt.to_pools and not opt.thermal:
        args.error("--to-pools requires --thermal")
    if opt.to_spring and not opt.canopy:
        args.error("--to-spring requires --canopy")
    if opt.to_grove and not opt.karst:
        args.error("--to-grove needs --karst")
    if opt.to_karst and not opt.dive:
        args.error("--to-karst needs --dive")
    if opt.to_dive and not opt.beacon:
        args.error("--to-dive needs --beacon")
    if opt.to_beacon and not (opt.strand or opt.turtle):
        args.error("--to-beacon needs --strand or --turtle")
    if opt.to_strand and not opt.court:
        args.error("--to-strand needs --court")
    if opt.to_court and not opt.aerie:
        args.error("--to-court needs --aerie")
    if opt.to_aerie and not opt.summit:
        args.error("--to-aerie needs --summit")
    if opt.to_desert and not (opt.airport or opt.layover):
        args.error("--to-desert needs --airport or --layover")
    if opt.to_airport and not (opt.office or opt.afterprint):
        args.error("--to-airport requires --office or --afterprint")
    if (opt.exchange or opt.gantry or opt.cutout or opt.parking or opt.switchroom or opt.exhaust) and (opt.road or opt.rejoin or opt.convoy or opt.four):
        args.error("--exchange, --gantry, --parking, --switchroom, --exhaust and --cutout start a pair in the hall")
    if opt.erase or opt.choir or opt.heel:opt.echo=True
    if opt.stacks or opt.arc or opt.splice or opt.brake:opt.archive=True
    if opt.pontoon or opt.mooring or opt.eddy or opt.plug:opt.bath=True
    if opt.rim or opt.valve or opt.plume or opt.fault:opt.thermal=True
    if opt.basket or opt.glass or opt.glint:opt.canopy=True
    if opt.fracture or opt.winch:opt.karst=True
    if opt.donor or opt.blackwater or opt.lifeline:opt.dive=True
    if opt.glare:opt.beacon=True
    if opt.visitor or opt.postcard:opt.court=True
    if opt.shipmates or opt.turtle:opt.strand=True
    if opt.linecut:opt.riggers=True
    if opt.riggers:opt.aerie=True
    if opt.avalanche or opt.snowdog:opt.summit=True
    if opt.layover:opt.airport=True
    if opt.sandfall or opt.heatwave or opt.caravan:opt.desert=True
    if opt.duet or opt.treadle:opt.utility=True
    if opt.afterprint:opt.office=True
    if opt.busload or opt.latebell or opt.crosswalk or opt.refuge:opt.city=True
    if opt.backwash or opt.outfall:opt.drain=True
    if opt.undertow or opt.highwater or opt.handpump:opt.tide=True
    if opt.callback or opt.swipe:opt.ward=True
    if opt.scald:opt.boiler=True
    if opt.boiler or opt.laundry:opt.hotel=True
    if opt.soil or opt.mill:opt.field=True
    if opt.fair:opt.town=True
    if opt.matinee:opt.stage=True
    if (opt.echo or opt.archive or opt.bath or opt.thermal or opt.canopy or opt.karst or opt.dive or opt.beacon or opt.court or opt.strand or opt.summit or opt.aerie or opt.airport or opt.desert or opt.utility or opt.office or opt.city or opt.drain or opt.field or opt.town or opt.stage or opt.hotel or opt.tide or opt.ward) and (opt.road or opt.rejoin or opt.four or opt.convoy):
        args.error("Choose only one starting map")
    if opt.convoy and opt.rejoin:args.error("Use --convoy or --rejoin separately")
    if opt.porch:
        if opt.convoy or opt.rejoin or opt.four:args.error("Use --porch on a standard pair")
        opt.road=True
    if opt.convoy:opt.road=True
    if opt.rejoin:opt.road=True
    if opt.road and opt.four:args.error("Use --road or --four separately")
    if not opt.engine:args.error("Set UE_ROOT or pass --engine")
    editor=opt.engine/"Engine/Binaries"/("Win64/UnrealEditor.exe" if os.name=="nt" else "Linux/UnrealEditor")
    if not editor.is_file():args.error("UnrealEditor not found")
    output=project/"Saved/Logs"
    output.mkdir(parents=True,exist_ok=True)
    scenario=next((key.title()+"-" for key in ("radio","exhaust","switchroom","parking","gantry","cutout","exchange","linecut","visitor","postcard","lifeline","donor","blackwater","dive","heel","choir","erase","echo","splice","brake","arc","stacks","archive","pontoon","mooring","plug","eddy","bath","rim","valve","fault","plume","thermal","basket","glass","glint","canopy","fracture","winch","karst","glare","beacon","shipmates","turtle","court","strand","riggers","avalanche","snowdog","summit","aerie","caravan","layover","sandfall","heatwave","airport","desert","duet","afterprint","treadle","utility","office","refuge","crosswalk","outfall","backwash","latebell","busload","city","drain","highwater","handpump","undertow","callback","swipe","tide","ward","scald","laundry","boiler","hotel","matinee","stage","soil","mill","field","fair","town","four",
        "porch","convoy","rejoin","road") if getattr(opt,key)),"")
    prefix="Crew-"+scenario+("Lag-" if opt.lag else "")
    with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as probe:
        probe.bind(("127.0.0.1",0))
        port=probe.getsockname()[1]
    with tempfile.TemporaryDirectory(prefix="dead-air-crew-") as home:
        running={}
        disconnected=set()
        def start(role,*extra):
            log=output/(prefix+role+".log")
            path=Path(home)/role
            path.mkdir()
            flags=[str(editor),str(project/"DeadAir.uproject"),"/Game/NightShift","-game",
                "-NullRHI","-unattended","-nosplash","-notraceserver","-NoLiveCoding","-NoAnalytics","-NoSound",
                "-stdout","-FullStdOutLogOutput","-nocrashreports","-MULTIHOME=127.0.0.1","-DACrewProbe",
                "-userdir="+str(path),"-abslog="+str(path/"ue.log"),"-ExecCmds=t.MaxFPS 60",*extra]
            if opt.road:flags.append("-DACrewRoad")
            if opt.porch:flags.append("-DACrewPorch")
            for flag in ("visitor","postcard","lifeline","donor","blackwater","dive","heel","choir","erase","echo","splice","brake","arc","stacks","archive","pontoon","mooring","plug","eddy","bath","rim","valve","fault","plume","thermal","basket","glass","glint","canopy","fracture","winch","karst","glare","beacon","shipmates","turtle","court","strand","riggers","avalanche","snowdog","summit","aerie","caravan","layover","sandfall","heatwave","airport","desert","duet","afterprint","treadle","utility","office","tide","ward","undertow","swipe","city","drain","refuge","crosswalk","outfall","backwash","latebell","busload"):
                if getattr(opt,flag):flags.append("-DACrew"+flag.title())
            if opt.stage:flags.append("-DACrewStage")
            if opt.hotel:flags.append("-DACrewHotel")
            if opt.highwater:flags.append("-DACrewHighwater")
            if opt.callback:flags.append("-DACrewCallback")
            if opt.boiler:flags.append("-DACrewBoiler")
            if opt.field:flags.append("-DACrewField")
            if opt.soil:flags.append("-DACrewSoil")
            if opt.town:flags.append("-DACrewTown")
            if opt.convoy:flags.append("-DACrewConvoy")
            if opt.alarm:flags.append("-DACrewAlarm")
            if opt.rejoin:flags.append("-DACrewRejoin")
            if opt.cutout:flags.append("-DACrewCutout")
            if opt.switchroom:flags.append("-DACrewSwitchroom")
            if opt.parking:flags.append("-DACrewParking")
            if opt.four:flags.append("-DACrewFour")
            if opt.radio:
                import wave
                clip=path/"intercom.pcm"
                with wave.open(str(project/"Saved/Transfer/OpenLatch.wav"),"rb") as take:
                    assert (take.getnchannels(),take.getsampwidth(),take.getframerate())==(1,2,48000)
                    data=take.readframes(8*640*3)
                clip.write_bytes(b"".join(data[i:i+2] for i in range(0,len(data),6)))
                flags.extend(["-DACrewRadio","-DACrewClip="+str(clip)])
            if opt.lag:flags.extend(["-PktLagMin=35","-PktLagMax=55","-PktLoss=1"])
            with log.open("wb") as target:
                child=subprocess.Popen(flags,cwd=project,stdout=target,stderr=subprocess.STDOUT,start_new_session=os.name!="nt")
            running[role]=(child,log)
            print(role,child.pid,log,flush=True)
        def wait_for(role,text,seconds=98):
            until=time.monotonic()+seconds
            while time.monotonic()<until:
                for name,(child,log) in running.items():
                    if name in disconnected:continue
                    data=log.read_text(encoding="utf8",errors="replace")
                    if "CrewCheck failed" in data or "Fatal error:" in data or "Assertion failed:" in data:
                        raise RuntimeError("CrewCheck error in "+str(log))
                    if "CreateSavedMove: Hit Limit" in data or "CreateSavedMove: Hit limit" in data:
                        raise RuntimeError(f"{name} exceeded unacked movement limit, see {log}")
                    if name==role and text in data:
                        print(role,text,flush=True)
                        return
                    if child.poll() is not None:raise RuntimeError(f"{name} exited {child.returncode}, see {log}")
                time.sleep(.15)
            raise RuntimeError(f"Timeout waiting for {role} {text}")
        try:
            start("host",f"-port={port}")
            # Loading editor plug-ins from a cold disk can take longer than a
            # gameplay step. Only the process-start markers get this allowance.
            wait_for("host",f"IpNetDriver listening on port {port}",seconds=300)
            endpoint=f"-DAJoin=127.0.0.1:{port}"
            if opt.layover:wait_for("host","CrewCheck bag before join PASS")
            if opt.afterprint:wait_for("host","CrewCheck printed before join PASS")
            if opt.choir:wait_for("host","CrewCheck wheel before join PASS")
            if opt.stacks:wait_for("host","CrewCheck stored before join PASS")
            if opt.rim:wait_for("host","CrewCheck sealed before join PASS")
            if opt.postcard:wait_for("host","CrewCheck curtain raised before join PASS")
            start("guest",endpoint)
            if opt.lag:
                for role in ("host","guest"):
                    for setting in ("PktLoss set to 1","PktLagMin set to 35","PktLagMax set to 55"):
                        wait_for(role,setting,seconds=300)
            if opt.choir:
                for role in ("third","fourth"):start(role,endpoint)
                for role in ("host","guest","third","fourth"):
                    for tag in ("open on arrival","four confirm","four credits"):
                        wait_for(role,"CrewCheck "+tag+" PASS")
                    verify_trip(running[role][1],itinerary(opt)[:1],guest=role!="host")
                return
            if opt.stacks:
                for role in ("third","fourth"):start(role,endpoint)
                for role in ("host","guest","third","fourth"):
                    wait_for(role,"CrewCheck four at stacks PASS")
                    verify_trip(running[role][1],itinerary(opt)[:1],guest=role!="host")
                return
            if opt.splice:
                for name in ("host","guest"):wait_for(name,"CrewCheck mid splice PASS")
                disconnected.add("guest")
                running["guest"][0].kill()
                running["guest"][0].wait(timeout=10)
                wait_for("host","CrewCheck stopped deck PASS",seconds=20)
                wait_for("host","CrewCheck reclaimed deck PASS",seconds=10)
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1],guest=name=="guest")
                return
            if opt.pontoon:
                for role in ("third","fourth"):start(role,endpoint)
                for role in ("host","guest","third","fourth"):
                    for check in ("four on board","four disembarked"):wait_for(role,"CrewCheck "+check+" PASS")
                    verify_trip(running[role][1],itinerary(opt)[:1],guest=role!="host")
                return
            if opt.mooring:
                for name in ("host","guest"):wait_for(name,"CrewCheck loose cable PASS")
                disconnected.add("guest")
                running["guest"][0].kill()
                running["guest"][0].wait(timeout=10)
                wait_for("host","CrewCheck unoccupied return PASS",seconds=15)
                wait_for("host","CrewCheck reclaimed pallet PASS",seconds=15)
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1],guest=name=="guest")
                return
            if opt.rim:
                for role in ("third","fourth"):start(role,endpoint)
                for role in ("host","guest","third","fourth"):
                    wait_for(role,"CrewCheck four above rim PASS")
                    verify_trip(running[role][1],itinerary(opt)[:1],guest=role!="host")
                return
            if opt.valve:
                for name in ("host","guest"):wait_for(name,"CrewCheck dial occupied PASS")
                disconnected.add("guest")
                running["guest"][0].kill()
                running["guest"][0].wait(timeout=10)
                wait_for("host","CrewCheck free dial PASS",seconds=20)
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1])
                return
            if opt.basket:
                for role in ("third","fourth"):start(role,endpoint)
                for role in ("host","guest","third","fourth"):
                    wait_for(role,"CrewCheck four harnesses PASS")
                    wait_for(role,"CrewCheck canopy landing PASS")
                    verify_trip(running[role][1],itinerary(opt)[:1])
                return
            if opt.glass:
                for role in ("host","guest"):wait_for(role,"CrewCheck mirror claimed PASS")
                disconnected.add("guest")
                running["guest"][0].kill()
                running["guest"][0].wait(timeout=10)
                wait_for("host","CrewCheck free mirror PASS",seconds=20)
                for role in ("host","guest"):verify_trip(running[role][1],itinerary(opt)[:1])
                return
            if opt.winch:
                roles=("host","guest","third","fourth")
                for role in roles[:2]:wait_for(role,"CrewCheck bank saved PASS")
                for role in roles[2:]:start(role,endpoint,"-DALateCaver")
                for role in roles:
                    if role in roles[2:]:wait_for(role,"CrewCheck bank arrival PASS")
                    if opt.lag:
                        for setting in ("PktLoss set to 1","PktLagMin set to 35","PktLagMax set to 55"):wait_for(role,setting)
                    wait_for(role,"CrewCheck four aboard PASS")
                    verify_trip(running[role][1],itinerary(opt)[:1])
                disconnected.add("guest")
                running["guest"][0].kill()
                running["guest"][0].wait(timeout=10)
                for role in ("host","third","fourth"):
                    wait_for(role,"CrewCheck winch takeover PASS",seconds=22)
                    verify_trip(running[role][1],itinerary(opt)[:1])
                return
            if opt.lifeline:
                roles=("host","guest","third","fourth")
                for role in roles[:2]:wait_for(role,"CrewCheck hook secured PASS")
                for role in roles[2:]:start(role,endpoint,"-DALateDiver")
                for role in roles:
                    wait_for(role,"CrewCheck two above two below PASS")
                    if role in roles[2:]:wait_for(role,"CrewCheck dry arrival PASS")
                    if opt.lag:
                        for setting in ("PktLoss set to 1","PktLagMin set to 35","PktLagMax set to 55"):wait_for(role,setting)
                    verify_trip(running[role][1],itinerary(opt)[:1])
                disconnected.add("guest")
                lost=time.monotonic()
                running["guest"][0].kill()
                running["guest"][0].wait(timeout=10)
                for role in ("host","third","fourth"):
                    wait_for(role,"CrewCheck loose harpoon PASS",seconds=14)
                    wait_for(role,"CrewCheck hook reassigned PASS",seconds=14)
                    verify_trip(running[role][1],itinerary(opt)[:1])
                print(f"Harpoon visible and reclaimed {time.monotonic()-lost:.2f}s after keeper loss")
                return
            if opt.shipmates:
                roles=("host","guest","third","fourth")
                for role in roles[:2]:wait_for(role,"CrewCheck under sail PASS")
                for role in roles[2:]:start(role,endpoint,"-DALateSailor")
                for role in roles:
                    wait_for(role,"CrewCheck all benches PASS")
                    if opt.lag:
                        for setting in ("PktLoss set to 1","PktLagMin set to 35","PktLagMax set to 55"):wait_for(role,setting)
                    verify_trip(running[role][1],itinerary(opt)[:1])
                disconnected.add("guest")
                pilot_lost=time.monotonic()
                running["guest"][0].kill()
                running["guest"][0].wait(timeout=10)
                for role in ("host","third","fourth"):
                    wait_for(role,"CrewCheck pilot recovery PASS",seconds=14)
                    verify_trip(running[role][1],itinerary(opt)[:1])
                print(f"Passengers confirmed renewed forward motion {time.monotonic()-pilot_lost:.2f}s after pilot loss")
                return
            if opt.riggers:
                roles=("host","guest","third","fourth")
                for role in roles[:2]:wait_for(role,"CrewCheck occupied hoist PASS")
                for role in roles[2:]:start(role,endpoint,"-DALateRigger")
                seeds=set()
                for role in roles:
                    wait_for(role,"CrewCheck occupied hoist PASS")
                    if opt.lag:
                        for option in ("PktLoss set to 1","PktLagMin set to 35","PktLagMax set to 55"):
                            wait_for(role,option)
                    log=running[role][1].read_text(encoding="utf8",errors="replace")
                    state=re.search(r"CrewCheck occupied hoist PASS held=(\d) order=(\d) outlet=(\d) mine=(\d)",log)
                    if not state or int(state[4])!=int(role=="guest"):raise RuntimeError("Wrong grip on "+role)
                    seeds.add(state.group(1,2,3))
                if len(seeds)!=1:raise RuntimeError(f"Different cloud bridges: {seeds}")
                if opt.linecut:
                    # Stop only the client we spawned. No in-game leave message
                    # or modified net driver timeouts are used in this case.
                    holder,holder_log=running["guest"]
                    verify_trip(holder_log,itinerary(opt)[:1])
                    if holder.poll() is not None:raise RuntimeError("The holder left before the cut")
                    lost=time.monotonic()
                    holder.kill()
                    holder.wait(timeout=12)
                    disconnected.add("guest")
                    print("guest hoist client stopped without leave",flush=True)
                else:
                    (Path(home)/"guest/leave-room").touch()
                    wait_for("guest","CrewCheck returned to menu PASS")
                for role in ("host","third","fourth"):wait_for(role,"CrewCheck released hoist PASS")
                if opt.linecut:
                    elapsed=time.monotonic()-lost
                    print(f"hoist released on all survivors after {elapsed:.2f}s")
                    if elapsed>8:raise RuntimeError("Rope remained locked after the holder stopped sending packets")
                (Path(home)/"host/hoist-ready").touch()
                for role in ("host","third","fourth"):wait_for(role,"CrewCheck hoist handover PASS")
                pulled=[]
                for role in roles:
                    path=running[role][1]
                    verify_trip(path,itinerary(opt)[:1])
                    if "CrewCheck new rigger PASS" in path.read_text(encoding="utf8",errors="replace"):pulled.append(role)
                if len(pulled)!=1 or pulled[0] not in roles[2:]:raise RuntimeError(f"Wrong new rigger: {pulled}")
                print("hoist",next(iter(seeds)),"pulled by",pulled[0])
                return
            if opt.caravan:
                roles=("host","guest","third","fourth")
                for name in roles[:2]:wait_for(name,"CrewCheck measured camp PASS")
                for name in roles[2:]:start(name,endpoint,"-DALateSurveyor")
                for name in roles[2:]:
                    if opt.lag:
                        for setting in ("PktLoss set to 1","PktLagMin set to 35","PktLagMax set to 55"):
                            wait_for(name,setting)
                    wait_for(name,"CrewCheck measured camp PASS")
                (Path(home)/"host/camp-ready").touch()
                surveys=set()
                operators={}
                for name in roles:
                    wait_for(name,"CrewCheck camp relay PASS")
                    path=running[name][1]
                    verify_trip(path,itinerary(opt)[:1])
                    data=path.read_text(encoding="utf8",errors="replace")
                    result=re.search(r"CrewCheck measured camp PASS key=(\d) star=(\d) late=(\d)",data)
                    if not result or int(result[3])!=int(name in roles[2:]):raise RuntimeError("Bad entry for "+name)
                    surveys.add(result.group(1,2))
                    for tool in ("compass","rope"):
                        if "CrewCheck joined "+tool+" PASS" in data:
                            if tool in operators:raise RuntimeError("Duplicate action "+tool)
                            operators[tool]=name
                if len(surveys)!=1 or set(operators.values())!=set(roles[2:]):
                    raise RuntimeError(f"Camp mismatch: {surveys}, {operators}")
                print("camp",next(iter(surveys)),operators,flush=True)
                return
            if opt.busload:
                # Preload the menu on both extra clients. Connect only once
                # the first pair has left the stop, even on a slow editor.
                for name in ("third","fourth"):
                    start(name,endpoint,"-DALatePassenger")
                for name in ("third","fourth"):
                    wait_for(name,"CrewCheck waiting for bus PASS")
                (Path(home)/"host/passengers-ready").touch()
                for name in ("host","guest"):
                    wait_for(name,"CrewCheck bus departed PASS")
                for name in ("third","fourth"):
                    (Path(home)/name/"join-bus").touch()
                # The net driver applies simulated network parameters only at join.
                if opt.lag:
                    for name in ("third","fourth"):
                        for setting in ("PktLoss set to 1","PktLagMin set to 35","PktLagMax set to 55"):
                            wait_for(name,setting)
                for check in ("four passengers","four alight"):
                    for name in ("host","guest","third","fourth"):
                        wait_for(name,"CrewCheck "+check+" PASS")
                return
            if opt.convoy:
                start("third",endpoint)
                start("fourth",endpoint)
                seats,radios=set(),set()
                for name in ("host","guest","third","fourth"):
                    wait_for(name,"CrewCheck four exits PASS")
                    lines=running[name][1].read_text(encoding="utf8",errors="replace").splitlines()
                    marker=next(line for line in lines if "CrewCheck four exits PASS" in line)
                    seat,radio=marker.split()[-2:]
                    seats.add(seat)
                    radios.add(radio)
                    print(name,seat,radio)
                if seats!={"seat=0","seat=1","seat=2","seat=3"} or len(radios)!=1:
                    raise RuntimeError("Different tunnels or overlapping seats")
                for name in ("host","guest"):
                    wait_for(name,"CrewCheck dipped traffic PASS")
                for name in ("host","guest","third","fourth"):
                    wait_for(name,"CrewCheck four street PASS")
                return
            if opt.four:
                wait_for("guest","CrewCheck first claim PASS")
                start("third",endpoint,"-DALate")
                start("fourth",endpoint,"-DALate")
                for role in ("host","guest","third","fourth"):
                    wait_for(role,"CrewCheck full room PASS")
                start("extra",endpoint,"-DAFullRoom")
                wait_for("extra","CrewCheck no vacancy PASS")
                (Path(home)/"guest/leave-room").touch()
                wait_for("guest","CrewCheck returned to menu PASS")
                for role in ("host","third","fourth"):
                    wait_for(role,"CrewCheck departure loot PASS")
                return
            for name in ("host","guest"):
                wait_for(name,"CrewCheck handshake PASS")
            def both(*checks):
                for check in checks:
                    for name in ("host","guest"):wait_for(name,"CrewCheck "+check+" PASS")
            if opt.radio:
                both("two letters","duplex codec","mute and order")
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1],guest=name=="guest")
                return
            if opt.heel:
                both("private receiver","two headsets","shared thump","heel decay","baffled heel")
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1],guest=name=="guest")
                return
            if opt.brake:
                both("spare on desk","partner brake","leader spent")
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1],guest=name=="guest")
                return
            if opt.arc:
                both("live feeder","one shock","archive restart")
                for role in ("host","guest"):verify_trip(running[role][1],itinerary(opt)[:1],guest=role=="guest")
                return
            if opt.plug:
                both("palm pass","grate sealed","still feet","suction returns")
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1],guest=name=="guest")
                return
            if opt.eddy:
                both("split current","lost swimmer","pool restart")
                for role in ("host","guest"):verify_trip(running[role][1],itinerary(opt)[:1],guest=role=="guest")
                return
            if opt.fault:
                both("live stone","isolated blast","storm arch")
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1],guest=name=="guest")
                return
            if opt.plume:
                both("steam banks","one scald","bath restart")
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1])
                return
            if opt.glint:
                both("canopy scent","one flash","paired flashes")
                for role in ("host","guest"):verify_trip(running[role][1],itinerary(opt)[:1])
                return
            if opt.fracture:
                both("split bridge","moth diversion","bridge ladder","tar casualty","survey restart")
                wait_for("host","CrewCheck remote tar PASS")
                wait_for("guest","CrewCheck spectator tar PASS")
                for role in ("host","guest"):
                    verify_trip(running[role][1],itinerary(opt)[:1])
                    assert running[role][1].read_text(errors="replace").count("CrewCheck L008 phase=2\n")>=2
                return
            if opt.donor or opt.blackwater:
                if opt.donor:both("coupled air","diver lost","free projector")
                else:both("split pursuit","dark memory","lost both")
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1])
                return
            if opt.glare:
                both("beam shelter","survivor radio")
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1])
                return
            if opt.postcard or opt.visitor:
                both("late negative" if opt.postcard else "ward loss")
                for name in ("host","guest"):verify_trip(running[name][1],itinerary(opt)[:1])
                return
            if opt.soil:
                both("burrow loss","field restart")
                for name in ("host","guest"):
                    log=running[name][1]
                    if log.read_text(errors="replace").count("CrewCheck L010 phase=2\n")<2:
                        raise RuntimeError("No return to the field after wipe: "+str(log))
                return
            if opt.mill or opt.fair or opt.matinee or opt.laundry or opt.scald or opt.highwater or opt.handpump or opt.callback or opt.refuge or opt.outfall or opt.treadle or opt.to_airport or opt.to_desert or opt.to_aerie or opt.to_court or opt.to_strand or opt.to_beacon or opt.to_dive or opt.to_karst or opt.to_grove or opt.to_spring or opt.to_pools or opt.to_archive or opt.to_booth:
                route=itinerary(opt)[:2]
                chapters=(["L188","L048"] if opt.to_strand else
                          ["L048","L097"] if opt.to_beacon else
                          ["L097","L007"] if opt.to_dive else
                          ["L007","L008"] if opt.to_karst else
                          ["L008","L023"] if opt.to_grove else
                          ["L023","L027"] if opt.to_spring else
                          ["L027","L037"] if opt.to_pools else
                          ["L037","L115"] if opt.to_archive else
                          ["L115","L006"] if opt.to_booth else
                          ["L063","L188"] if opt.to_court else
                          ["L093","L063"] if opt.to_aerie else
                          ["L036","L046"] if opt.to_desert else
                          ["L004","L036"] if opt.to_airport else
                          ["L002","L004"] if opt.treadle else
                          ["L034","L002"] if opt.outfall else
                          ["L011","L034"] if opt.refuge else
                          ["L109","L011"] if opt.callback else
                          ["L054","L109"] if opt.highwater or opt.handpump else
                          ["L010","L094"] if opt.mill else ["L074","L005"] if opt.matinee else
                          ["L005","L054"] if opt.laundry or opt.scald else ["L094","L074"])
                if [row[1] for row in route]!=chapters:args.error("Select just one chapter pair")
                if opt.to_airport and not opt.afterprint:both("two windows")
                both(*route[0][2])
                for name in ("host","guest"):wait_for(name,"CrewCheck "+chapters[-1]+" phase=2")
                for name in ("host","guest"):
                    print(name,"chapters",*verify_trip(running[name][1],route,guest=name=="guest"),flush=True)
                return
            if opt.undertow:
                both("span loss","span restart")
                return
            if opt.swipe:
                both("committed sweep","crossing hit")
                return
            if opt.crosswalk:
                both("car impact","survivor ticket")
                return
            if opt.backwash:
                both("one washed away","culvert restart")
                return
            if opt.avalanche:
                both("slide survivor","survivor card","snow restart")
                return
            if opt.snowdog:
                both("snow pursuit","two lights")
                return
            if opt.heatwave:
                both("separate heat","survivor compass","camp restart")
                return
            if opt.sandfall:
                both("storm contact","water rescue","wet crossing","individual refill")
                return
            if opt.duet:
                both("separate passengers","pipe loss","partner vent")
                return
            route=itinerary(opt)
            if opt.porch:
                route=route[:2]
                if [row[1]for row in route]!=["L069","L009"]:args.error("Use --porch without a second starting map")
                both("lit crossing","porch diversion")
            if route[0][0]=="hall":
                hall_checks(wait_for,exchange_only=opt.exchange,gantry_only=opt.gantry or opt.cutout,cutout=opt.cutout,park_only=opt.parking,crane=opt.switchroom)
                if opt.exchange:
                    # The listen server owns the campaign, even after ServerTravel.
                    host,guest=(Path(home)/name for name in ("host","guest"))
                    labels=list(host.rglob("DeadAir-Arrival-*-Name.sav"))
                    if len(labels)!=1 or labels[0].read_bytes()[4:-4].decode("utf-16-le")!="夜班联机":
                        raise RuntimeError(f"Host campaign label missing or duplicated: {labels}")
                    progress=labels[0].with_name(labels[0].name.removesuffix("Name.sav")+"B.sav")
                    if not progress.is_file() or progress.read_bytes()[:4]!=b"DA\x02\x02":
                        raise RuntimeError("Host did not save arrival in the second chapter")
                    if any(guest.rglob("DeadAir-Arrival-*.sav")):
                        raise RuntimeError("Joining a game wrote a campaign to the guest profile")
                    print("CrewCheck host-only campaign after travel PASS",flush=True)
                    return
                if opt.gantry or opt.cutout or opt.parking or opt.switchroom or opt.exhaust:return
            if opt.rejoin:both("cabin rejoin")
            for chapter,_,checks in route:
                if chapter=="office" and not opt.afterprint:both("two windows")
                both(*checks)
            if route[-1][1]=="L006":
                tracks={role:running[role][1].read_text(errors="replace") for role in ("host","guest")}
                channel=check_master(tracks,archive=route[0][1]!="L006",erase=opt.erase)
                print("Master channel",channel,"erase" if opt.erase else "air",flush=True)
            for name in ("host","guest"):
                print(name,"chapters",*verify_trip(running[name][1],route,guest=name=="guest"),flush=True)
        finally:
            for child,_ in running.values():
                if child.poll() is None:child.terminate()
            for child,_ in running.values():
                try:child.wait(timeout=12)
                except subprocess.TimeoutExpired:
                    child.kill()
                    child.wait()

def hall_checks(wait_for,*,exchange_only=False,gantry_only=False,cutout=False,park_only=False,crane=False):
    wait_for("guest","CrewCheck client kit PASS")
    wait_for("host","CrewCheck replicated movement PASS")
    wait_for("host","CrewCheck crouch PASS")
    for name in ("host","guest"):
        wait_for(name,"CrewCheck paired rings and guest callback PASS")
        wait_for(name,"CrewCheck shared hall PASS")
        wait_for(name,"CrewCheck server travel PASS")
    if exchange_only:return
    wait_for("guest","CrewCheck spectate PASS")
    wait_for("host","CrewCheck recovered loot PASS")
    if cutout:
        wait_for("host","CrewCheck isolated feeder PASS")
        wait_for("guest","CrewCheck isolated repair PASS")
        wait_for("host","CrewCheck matched marks PASS")
    else:
        wait_for("host","CrewCheck guest beam to host escort PASS")
        wait_for("guest","CrewCheck moving lamp handoff PASS")
    for name in ("host","guest"):
        wait_for(name,"CrewCheck team restore PASS")
        wait_for(name,"CrewCheck shared bay PASS")
    if gantry_only:return
    if park_only:
        for name in ("host","guest"):
            wait_for(name,"CrewCheck ground bell PASS")
            wait_for(name,"CrewCheck two axles blue gate PASS")
    for name in ("host","guest"):wait_for(name,"CrewCheck shared park PASS")
    if park_only:return
    wait_for("host","CrewCheck partner flash PASS")
    for name in ("host","guest"):wait_for(name,"CrewCheck branch matched PASS")
    wait_for("host","CrewCheck passenger shelter PASS")
    if crane:
        for name in ("host","guest"):wait_for(name,"CrewCheck travelling crane PASS")
    else:
        for mark in ("shared steam","latched pedal"):
            for name in ("host","guest"):wait_for(name,"CrewCheck "+mark+" PASS")
    for name in ("host","guest"):wait_for(name,"CrewCheck shared power PASS")

if __name__=="__main__":main()
