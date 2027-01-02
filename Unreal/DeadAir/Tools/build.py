"""Compile editor, import prepared sources once, optionally cook a native build."""
from pathlib import Path
import argparse
import json
import os
import platform
import subprocess
import sys
import tempfile
import re
import imported_materials
from benchmark import Benchmark, CAMERAS, ROUTES, campaign_views

project = Path(__file__).resolve().parents[1]
uproject = project/"DeadAir.uproject"
config=(project/"Config/DefaultGame.ini").read_text(encoding="utf8")
playable=tuple(re.findall(r'^\+MapsToCook=\(FilePath="/Game/Generated/(L\d{3})"\)\s*$',config,re.M))
if not playable or playable[0]!="L000" or len(set(playable))!=len(playable):
    sys.exit("Invalid playable map list in DefaultGame.ini.")
maps=playable+("ReviewBath","ReviewCave","ReviewNight")
parser=argparse.ArgumentParser()
parser.add_argument("--engine",default=os.environ.get("UE_ROOT"),help="UE installation containing Engine/")
parser.add_argument("--regenerate",action="store_true",help="Back up generated maps and imports, then rebuild from Transfer")
parser.add_argument("--stills",action="store_true",help="Render title and playable chapters from actual game cameras")
parser.add_argument("--benchmark",action="store_true",help="Highest-quality native chapter samples and a fresh CSV; use --only to select views")
parser.add_argument("--campaign",action="store_true",help="Benchmark every chapter and all moving routes at maximum quality")
parser.add_argument("--frames",type=int,default=0,help="Measure up to 3600 steady game frames per selected capture")
parser.add_argument("--highest",action="store_true",help="Measure with maximum scalability and native resolution")
parser.add_argument("--width",type=int,default=1600)
parser.add_argument("--height",type=int,default=900)
parser.add_argument("--only",nargs="+",help="Limit captures by label, e.g. --only Keeper Torch")
parser.add_argument("--looks",action="store_true",help="Render water, cave and night lighting tests")
parser.add_argument("--encounters",action="store_true",help="Capture the encounters with fixed review cameras")
parser.add_argument("--package",action="store_true")
parser.add_argument("--launch",action="store_true")
parser.add_argument("--level",type=int,choices=[int(key[1:]) for key in playable],
                    help="Start --launch at a playable Level number, e.g. 7. Does not change saved progress.")
parser.add_argument("--check",action="store_true",help="Check the playable maps and the three lighting sets in UE")
parser.add_argument("--transfer",action="store_true",help="Exercise map changes and held gear in a single game session")
parser.add_argument("--jobs",type=int,default=3,help="Max local C++ compile actions")
parser.add_argument("--render-import",action="store_true",help="Enable GPU during asset import")
args=parser.parse_args()
if args.level is not None and not args.launch:
    parser.error("--level selects a starting map for --launch")
if args.campaign:
    if args.only or args.stills or args.looks or args.encounters:
        parser.error("--campaign selects its own fixed views and moving routes")
    args.benchmark=True
    args.only=[label for code,label in campaign_views(playable)]
if args.benchmark:
    args.highest=True
    args.frames=args.frames or 300
    if not (args.only or args.stills or args.encounters or args.looks):
        args.only=list(CAMERAS)
if not 0<=args.frames<=3600 or min(args.width,args.height)<1:
    parser.error("Provide 0 to 3600 sample frames and positive viewport dimensions.")
moving={label:info[0] for label,info in ROUTES.items()}
if args.only and moving.keys() & set(args.only) and (not args.benchmark or args.frames<32):
    parser.error("Moving captures need --benchmark and at least 32 frames")
if not args.engine:
    parser.error("Set UE_ROOT or --engine to the extracted Unreal installation.")
engine=Path(args.engine).expanduser().resolve()/"Engine"
version_file=engine/"Build/Build.version"
if version_file.exists():
    try:
        version=json.loads(version_file.read_text(encoding="utf-8-sig"))
        if (version["MajorVersion"],version["MinorVersion"])!=(5,9):
            parser.error("失频仅支持 UE 5.9，请检查 UE_ROOT 或 --engine。")
    except (OSError,ValueError,KeyError,TypeError):
        parser.error("无法读取 UE 5.9 的版本文件 "+str(version_file))
win=platform.system()=="Windows"
target="Win64" if win else "Linux"
batch=engine/"Build/BatchFiles"
build=batch/"Build.bat" if win else batch/"Linux/Build.sh"
editor=engine/"Binaries"/target/("UnrealEditor-Cmd.exe" if win else "UnrealEditor")
uat=batch/("RunUAT.bat" if win else "RunUAT.sh")
for exe in (build,editor,uat):
    if not exe.is_file():
        sys.exit("Missing Unreal tool: "+str(exe))
transfer=project/"Saved/Transfer"
gear=("Orchard.glb","RedSignal.glb","AppleBite.wav","WaterSip.wav")
if not (transfer/"assets.json").is_file() or not all((transfer/name).is_file() for name in gear):
    sys.exit("Run Tools/prepare.py first with Blender's bpy and FFmpeg.")
def run(*params):
    subprocess.run(list(map(str,params)),cwd=project,check=True,start_new_session=not win)
run(build,"DeadAirEditor",target,"Development","-Project="+str(uproject),"-WaitMutex",
    "-MaxParallelActions="+str(max(args.jobs,1)))
if args.regenerate:
    backups=project/"Saved/ImportBackups"
    backups.mkdir(parents=True,exist_ok=True)
    backup=Path(tempfile.mkdtemp(dir=backups,prefix="generation-"))
    print("Previous generated content:",backup,flush=True)
    for name in ("Generated","Imported"):
        path=project/"Content"/name
        if path.exists():
            path.rename(backup/name)
    for code in maps:
        stamp=transfer/(code+".ready")
        if stamp.exists():
            stamp.rename(backup/stamp.name)
def complete(code):
    stamp=transfer/(code+".ready")
    return ((project/"Content/Generated"/(code+".umap")).is_file()
            and stamp.is_file() and stamp.read_text(encoding="utf8")=="/Game/Generated/"+code)
def gear_ready():
    folder=project/"Content/Imported/Kit"
    return (
        all((folder.parent/"Audio"/(key+".uasset")).is_file() for key in ("AppleBite","WaterSip"))
        and all((folder/"Pictures"/("Pack"+name+".uasset")).is_file() for name in ("Clock","Signal","Apple","Lamp","Bottle"))
        and all((folder/key/key/"StaticMeshes"/(key+".uasset")).is_file() for key in ("Orchard","RedSignal")))
if not all(map(complete,maps)) or not gear_ready():
    for code in maps:
        if not (project/"Content/Generated"/(code+".umap")).exists():
            (transfer/(code+".ready")).unlink(missing_ok=True)
    script=project/"Content/Python/build_hall.py"
    run(editor,uproject,"-ExecutePythonScript="+str(script),"-notraceserver","-nowrite","-unattended","-nosplash",
        "-stdout","-FullStdOutLogOutput","-NoLiveCoding",
        *([] if args.render_import else ["-NullRHI"]))
if not all(map(complete,maps)) or not gear_ready():
    sys.exit("Map import incomplete. See Saved/Logs/DeadAir.log; do not cook a partial import.")
# Upgrade saved scene materials and skeletal slots without recreating maps.
def check_materials():
    script=project/"Tools/imported_materials.py"
    run(editor,uproject,"-ExecutePythonScript="+str(script),"-notraceserver","-nowrite","-unattended",
        "-nosplash","-stdout","-FullStdOutLogOutput","-NoLiveCoding","-NullRHI")
    if not imported_materials.ready(project):
        sys.exit("Imported materials incomplete. See Saved/Logs/DeadAir.log.")
if not imported_materials.ready(project):
    check_materials()
if args.check or args.package:
    # Re-open from disk in a fresh editor before a release or map regression.
    check_materials()
def checked_game_log(path):
    # Unreal can exit successfully after a failed streaming read or a
    # handled audio ensure, even with every gameplay marker present.
    text=path.read_text(encoding="utf8",errors="replace")
    for line in text.splitlines():
        # A second editor closing can take the local cache down during a
        # transfer. A missing texture may still leave a full run of PASS lines.
        if ("LogDerivedDataCache:" in line and "ZenLocal:" in line and
                ("Failed to connect to" in line or "Post recovery status: Unhealthy" in line)):
            sys.exit(f"Local asset cache interrupted in {path}\n{line.strip()}")
        if ("DDCTask.OnLoadComplete: Request Failed" in line and ("LogAudio" in line or "FAudioChunk" in line)
                or "Decoder error:" in line
                or "Ensure condition failed: FStreamedAudioChunkSeekTable::Parse" in line):
            sys.exit(f"Audio stream failure in {path}\n{line.strip()}")
    return text

if args.check:
    desk=project/"Saved/Logs/Desk-check.log"
    desk.unlink(missing_ok=True)
    with tempfile.TemporaryDirectory(prefix="deadair-input-") as profile:
        subprocess.run(list(map(str,(editor,uproject,"/Game/NightShift","-game","-NullRHI","-notraceserver",
                       "-userdir="+profile,"-unattended","-nosplash","-stdout","-DADeskCheck","-abslog="+str(desk)))),
                       cwd=project,check=True,start_new_session=not win,timeout=120)
    menu_log=checked_game_log(desk)
    if "CampaignCheck single-host-single PASS" not in menu_log:
        sys.exit("Missing campaign transfer and delete check. See "+str(desk))
    if "PackCheck L000 PASS" not in menu_log:
        sys.exit("Missing gear pickup and restore check. See "+str(desk))
    if "DeskCheck live picture, rollback, travel and save PASS" not in menu_log:
        sys.exit("Missing graphics preview and settings persistence check. See "+str(desk))
    tested=re.findall(r"DeskCheck (L[0-9]+) PASS",menu_log)
    if tested!=["L000","L006","L001"]:
        sys.exit("Missing menu, resume or replay check. See "+str(desk))
    for code in maps:
        log=project/"Saved/Logs"/(code+"-check.log")
        log.unlink(missing_ok=True)
        run(editor,uproject,"/Game/Generated/"+code,"-game","-NullRHI","-notraceserver","-nowrite","-unattended",
            "-nosplash","-stdout","-DAStationCheck","-abslog="+str(log))
        if f"StationCheck {code} PASS" not in checked_game_log(log):
            sys.exit("Missing runtime validation for "+code)
if args.check or args.transfer:
    log=project/"Saved/Logs/Transfer-check.log"
    log.unlink(missing_ok=True)
    # A cold editor plus 30 map loads can exceed three minutes on a hard
    # disk. Keep a hard deadline as well as checking every arrival below.
    with tempfile.TemporaryDirectory(prefix="deadair-arrivals-") as profile:
        subprocess.run(list(map(str,(editor,uproject,"/Game/NightShift","-game","-NullRHI","-notraceserver",
                       "-userdir="+profile,"-unattended","-nosplash","-stdout","-DATransferCheck","-DAArrivalCheck","-abslog="+str(log)))),
                       cwd=project,check=True,start_new_session=not win,timeout=480)
    transfer_log=checked_game_log(log)
    if transfer_log.count("ArrivalCheck named campaign PASS")!=1:
        sys.exit("Missing initial campaign creation. See "+str(log))
    arrived=re.findall(r"ArrivalCheck (L[0-9]+) PASS",transfer_log)
    if arrived!=list(playable):
        sys.exit("Lost entry saves: "+str(arrived))
    supplies=re.findall(r"SupplyCheck (L[0-9]+) PASS count=([0-9]+)",transfer_log)
    if supplies!=[(code,"3" if code in ("L000","L069") else "1") for code in playable]:
        sys.exit("Missing supply reach checks: "+str(supplies))
    passed=re.findall(r"TransferCheck (L[0-9]+) PASS",transfer_log)
    if passed!=list(playable):
        sys.exit("Incomplete map transfer: "+str(passed))
    # The full run covers the right master. Re-enter at the archive to also
    # exercise the other tape and the actual OpenLevel handoff into the finale.
    left=project/"Saved/Logs/Left-channel-check.log"
    left.unlink(missing_ok=True)
    subprocess.run(list(map(str,(editor,uproject,"/Game/Generated/L115?Torch=1","-game","-NullRHI","-notraceserver",
                   "-nowrite","-unattended","-nosplash","-DATransferCheck","-DAArchiveLeft","-abslog="+str(left)))),
                   cwd=project,check=True,start_new_session=not win,timeout=120)
    handoff=checked_game_log(left)
    if re.findall(r"TransferCheck (L[0-9]+) PASS",handoff)!=["L115","L006"] or not re.search(r"EchoCheck erase .* track -1",handoff):
        sys.exit("Missing left master at the recording booth. See "+str(left))
    print("Left master retained through the archive and recording booth.")
if args.stills or args.encounters or args.looks or args.only:
    shots=[("L000","Title"),("L000","LocalRoom"),("L000","Partner"),("L000","PartnerLow"),("L000","Backpack"),("L000","HeldClock"),("L000","HeldSignal"),("L000","HeldWater"),("L000","HeldApple"),("L000","TitleResume"),("L000","NewCampaign"),("L000","Recordings"),("L000","PictureMenu"),
           ("L000","KeyMenu"),("L000","KeyListening"),("L000","RadioKeys"),("L000","Messages"),("L000","DeskTape"),("L000","PauseDesk"),("L000","Hall"),
           ("L000","ReceiverWall"),("L000","CeilingRun"),("L000","ExtensionPair"),
           ("L000","TapeIdle"),("L000","TapePulse"),
           ("L000","CarpetEdge"),("L000","SleeperAisle"),("L001","Warehouse"),
           ("L001","BaySwitch"),("L001","BaySpur"),("L001","BayCalling"),("L001","BayBeam"),
           ("L001","BayFailure"),("L001","BayBrake"),("L001","BayDock"),
           ("L035","Deck"),("L035","Roof"),("L035","Charge"),("L035","ParkRamp"),("L035","WinchBay"),
           ("L035","Changeover"),("L035","PayGate"),("L035","GateDark"),
           ("L035","BellReady"),("L035","BellPull"),("L035","BellClear"),
           ("L035","AxleWait"),("L035","AxlePass"),("L035","AxleGreen"),
           ("L003","Power"),("L003","Gallery"),("L003","Duct"),("L003","Starter"),("L003","Contacts"),("L003","Valve"),
           ("L003","TripBoard"),("L003","ShortCircuit"),("L003","RunCrane"),("L003","OpenContacts"),
           ("L003","VentCold"),("L003","VentOpen"),("L003","VentLatch"),("L003","OnTread"),("L003","VentRoad"),
           ("L069","Drive"),("L069","Spray"),("L069","Brush"),("L069","DoubleBeam"),("L069","CounterSteer"),("L069","Hotline"),("L069","Navigator"),("L069","LeftSeat"),("L069","BackSeat"),("L069","Exit"),("L069","Bore"),("L069","Layby"),("L009","Verge"),("L009","Twin"),("L009","FlyBy"),("L009","DoorLight"),("L009","Attic"),("L009","TapeDeck"),("L009","Garage"),("L010","Furrow"),("L010","Mill"),("L010","RunoffValve"),("L010","Thresher"),("L010","Awn"),("L010","PumpHouse"),("L010","Granary"),("L010","Opened"),("L010","Silver"),("L094","Green"),("L094","Bulb"),("L094","Cottage"),("L094","MarketStalls"),("L094","Pianola"),("L094","Belfry"),("L094","Dusk"),("L094","Fair"),("L094","Throne"),
           ("L074","Stalls"),("L074","GhostLight"),("L074","DressCircle"),("L074","SideGallery"),("L074","Aisle"),("L074","Bow"),("L074","Flies"),("L074","Understage"),("L074","Landing"),("L005","Foyer"),("L005","CheckIn"),("L005","ColdWater"),("L005","InSpray"),("L005","Rinse"),("L005","Guest"),("L005","Suite"),("L005","Beverly"),("L005","Lift"),("L005","Linen"),("L005","Furnace"),("L005","Stairwell"),
           ("L054","Descent"),("L054","SkyFish"),("L054","Cleat"),("L054","HeadWater"),("L054","Seaward"),("L054","Hoist"),("L054","Trestle"),("L054","Bilge"),("L054","Infirmary"),
           ("L109","Admit"),("L109","Callback"),("L109","Isolation"),("L109","BedRail"),("L109","Infusion"),("L109","NightShift"),("L109","Lightbox"),("L109","Dispensary"),
           ("L109","RedLine"),("L109","Ramp"),("L109","MotorCourt"),("L109","BusStop"),
           ("L011","Aboard"),("L011","Refuge"),("L011","Standstill"),("L011","Timetable"),("L011","RoadIsland"),("L011","Interchange"),
           ("L011","Shuttle"),("L011","StopRequest"),("L011","TankFarm"),("L011","Runoff"),("L011","BelowGrade"),
           ("L034","TinDrop"),("L034","TinWake"),("L034","DayHole"),("L034","Drift"),("L034","LowArch"),("L034","Bypass"),("L034","SluiceWheel"),
           ("L034","Blowdown"),("L034","HotWell"),("L002","TestFeed"),("L002","DeadRail"),("L002","OilHouse"),("L002","ReturnDial"),("L002","Runaway"),
           ("L002","GantryView"),("L002","Deadweight"),("L002","WireTurn"),("L002","OfficeGlass"),
           ("L002","ReceiverRoom"),("L004","Reception"),("L004","BlindTest"),("L004","GroundGlass"),
           ("L004","Files"),("L004","Safelight"),("L004","ContactSheet"),("L004","Switchboard"),
           ("L004","DeskLamp"),("L004","DeskPrinter"),("L004","DeskFrame"),
           ("L004","HalfFrame"),("L004","Airside"),("L036","ClaimHall"),("L036","Carousel"),("L036","Departures"),
           ("L036","Escalators"),("L036","Concourse"),("L036","GateClock"),("L036","Flightline"),
           ("L036","BagDrop"),("L036","BlueLane"),("L036","Walkway"),("L036","Boarding"),("L036","JetBridge"),("L036","Sandfall"),
           ("L046","RoseCamp"),("L046","Bluff"),("L046","Oasis"),("L046","Vessels"),
           ("L046","Meridian"),("L046","Windward"),("L046","DustWall"),("L046","WetTrack"),("L046","Evaporating"),("L046","Observatory"),
           ("L046","FrostPass"),("L093","TreeLine"),("L093","SnowSearch"),("L093","RopeSpan"),
           ("L093","PowderRun"),("L093","RedTent"),("L093","IceChute"),("L093","Spreaders"),("L093","BleedOff"),("L093","AlpineRadio"),
           ("L093","CloudWalk"),("L063","StillAir"),("L063","Crosswind"),("L063","SkyTackle"),("L063","VineGlass"),
           ("L063","OakKeys"),("L063","Turning"),("L063","Overhand"),("L063","Underpass"),("L063","LeafGust"),("L063","LeafDrop"),("L063","WindowWell"),
           ("L188","AtriumRain"),("L188","CloudPrint"),("L188","CallRoom"),("L188","WardStairs"),
           ("L188","GlassWalk"),("L188","BorrowedTime"),("L188","Visitors"),("L188","WardRed"),
           ("L188","BrakeFoot"),("L188","WardCover"),("L188","MissingPane"),("L188","EveningTide"),
           ("L048","Verandah"),("L048","SaltGlass"),("L048","Undertow"),("L048","ShellLine"),
           ("L048","TidalRoad"),("L048","CableSpan"),("L048","WinchHouse"),("L048","Slipway"),
           ("L048","Soundings"),("L048","Lightfall"),("L048","PushOff"),("L048","Keel"),
           ("L097","CastOff"),("L097","SignalHill"),("L097","Seventeen"),("L097","SeaWatch"),
           ("L097","DeadLine"),("L097","LastWatch"),("L097","LowMoon"),("L097","WindKey"),("L097","WakeStone"),
           ("L007","SideRoom"),("L007","Sill"),("L007","Flotsam"),("L007","SoundLine"),("L007","Tiny"),
           ("L007","Wreck"),("L007","DepthBell"),("L007","DiveTeam"),("L007","LongJaw"),("L007","IntoChalk"),
           ("L007","Handline"),("L007","TwoLeads"),
           ("L008","Watermark"),("L008","ForkEcho"),("L008","AnchorLip"),("L008","DescentLine"),
           ("L008","SurveyCamp"),("L008","SlateSpan"),("L008","TarShelf"),("L008","MothNest"),
           ("L008","Belay"),("L008","SumpLift"),("L008","BrakeHouse"),("L008","RootWindow"),
           ("L008","RailGap"),("L008","RailWalk"),
           ("L023","FernGrotto"),("L023","PollenDock"),("L023","CrownRide"),("L023","Wicker"),("L023","RootWalk"),
           ("L023","TapedVoices"),("L023","SapDial"),("L023","HollowDog"),("L023","RainJar"),
           ("L023","HeartRun"),("L023","WarmRift"),("L023","RainDoor"),("L023","AfterRain"),
           ("L027","FirstBath"),("L027","FlowDial"),("L027","AboveVeil"),("L027","Feeder"),
           ("L027","SilverPrint"),("L027","Sulphur"),("L027","RopeEye"),("L027","Indigo"),
           ("L027","EmptyChair"),("L027","LastCup"),("L027","Porcelain"),("L027","FaultLine"),("L027","BlueHour"),
           ("L037","Afterimage"),("L037","KickOff"),("L037","DriftBall"),("L037","BallStop"),("L037","BallLift"),("L037","SunSteps"),
           ("L037","StillPool"),("L037","FootPool"),
           ("L037","WetDial"),("L037","Siphon"),("L037","Pontoon"),("L037","Fairlead"),("L037","ReadingPool"),
           ("L037","Backwash"),("L037","ArchiveSill"),
           ("L115","DryShelf"),("L115","IndexHall"),("L115","NightCall"),("L115","FileTrack"),("L115","CopyDesk"),
           ("L115","Cutout"),("L115","BurntBay"),("L115","FuseOut"),("L115","SpliceRoom"),
           ("L115","Capstan"),("L115","Leader"),("L115","Overwind"),("L115","FireExit"),("L006","ThresholdRoom"),("L006","Headset"),
           ("L006","ReturnWave"),("L006","BorrowedSteps"),("L006","QuietSwitch"),("L006","BlankLanding"),("L006","HeelPrint"),("L006","LowReturn"),
           ("L006","PitStairs"),("L006","SilenceDoor"),("L006","Wavefront"),("L006","LastTrack"),("L006","SplitCall")] if args.stills or args.only else []
    if args.encounters or args.only:
        shots.extend((("L000","Wire"),("L001","Keeper"),("L001","Torch"),("L003","Hound"),("L069","Passenger"),("L009","StreetHound"),("L010","Soil"),("L094","Wooden"),("L094","Sentinel"),("L074","Mask"),("L074","Applause"),("L005","Scout"),("L005","Nest"),("L054","Sounding"),("L054","Below"),("L109","Threshold"),("L109","Reach"),("L011","Guide"),("L034","Vermin"),("L034","Sighting"),("L034","Cistern"),("L002","LampChase"),("L002","PipeSmile"),("L004","Duller")))
    if args.looks or args.only:
        shots.extend((("ReviewBath","Bath"),("ReviewCave","Cave"),("ReviewNight","Night")))
    if args.only:
        shots.extend((code,label) for label,code in moving.items() if label in args.only)
        unknown=set(args.only)-{name for code,name in shots}
        if unknown: parser.error("Unknown shot label: "+str(unknown))
        shots=[s for s in shots if s[1] in args.only]
    # Each label owns a single Still-*.log and a single PNG across all levels.
    if len({name.casefold() for _,name in shots})!=len(shots):
        parser.error("Capture labels must be unique across maps")
    if args.campaign:
        plan=campaign_views(playable)
        if set(shots)!=set(plan):
            parser.error("Chapter, camera or travel route does not match the campaign")
        shots=plan
    bench=Benchmark(project/"Saved") if args.benchmark else None
    for code,label in shots:
        log=project/"Saved/Logs"/("Still-"+label+".log")
        log.unlink(missing_ok=True)
        lobby = label in {"Title","TitleResume","NewCampaign","Recordings","PictureMenu","KeyMenu","KeyListening","RadioKeys","LocalRoom","RelayHost","RelayGuest"}
        run(editor,uproject,"/Game/NightShift" if lobby else "/Game/Generated/"+code,"-game","-RenderOffscreen","-windowed",
            f"-ResX={args.width}",f"-ResY={args.height}","-ForceRes",f"-DAFrames={args.frames}",
            *(["-DAHighest"] if args.highest else []),"-notraceserver","-nowrite","-unattended","-nosplash","-NoScreenMessages","-nocrashreports",
            "-stdout","-DAStill="+label,"-abslog="+str(log))
        # The renderer may still write a PNG after a failed texture read.
        # Apply the same streaming checks as the continuous playthrough.
        capture=checked_game_log(log)
        if re.search(r"Failed to compile Material|LogShaderCompilers: Error|LogMaterial: Error|Default Material will be used in game",capture,re.I):
            sys.exit("Material or shader failure in "+label)
        if label in ("Sounding","Below","Guide","Cistern") and not re.search(rf"HoundFrame {label} .* PASS",capture):
            sys.exit("Hound was obscured or outside the review frame in "+label)
        if args.frames and f"FilmMeasure {label} " not in capture:
            sys.exit("Missing frame timing for "+label)
        if f'Tracing Screenshot "{label}" taken' not in capture:
            sys.exit("Missing viewport capture for "+label)
        if bench: bench.add(code,label,capture,args.width,args.height,args.frames)
    if bench: bench.finish(shots)
if args.package:
    # A second editor starting in this project cleans Intermediate/Shaders/tmp.
    # Keep cook jobs outside it and let idle workers survive large scan imports.
    # Both options only apply to the cooker, not runtime shader quality.
    run(uat,"BuildCookRun","-project="+str(uproject),"-platform="+target,"-clientconfig=Development",
        *(["-prereqs"] if win else []),
        "-AdditionalCookerOptions=-ShaderWorkingDir=Intermediate/CookSCW -ini:Engine:[DevOptions.Shaders]:WorkerTimeToLive=1200",
        "-nop4","-build","-cook","-stage","-pak","-archive","-archivedirectory="+str(project/"Saved/Builds"))
    # The default local cook keeps the packages on disk. A Zen-only cook
    # has no loose packages to inspect and must be checked with -CookList.
    cooked=project/"Saved/Cooked"/("Windows" if win else "Linux")/"DeadAir/Content"
    if cooked.is_dir() and any(cooked.rglob("*.uasset")):
        from cook_audit import check
        try:check(project,cooked)
        except ValueError as exc:sys.exit(str(exc))
    else:
        print("没有可直接读取的 Cook 文件，未执行逐项核对。可用 Tools/cook_audit.py 检查 -CookList 日志。")
if args.launch:
    run(editor.with_name("UnrealEditor.exe") if win else editor,uproject,f"/Game/Generated/L{args.level:03d}" if args.level is not None else "/Game/NightShift","-game","-log")
