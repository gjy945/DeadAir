"""Compile editor, import prepared sources once, optionally cook a native build."""
from pathlib import Path
import argparse
import os
import platform
import subprocess
import sys
import tempfile

project = Path(__file__).resolve().parents[1]
uproject = project/"DeadAir.uproject"
parser=argparse.ArgumentParser()
parser.add_argument("--engine",default=os.environ.get("UE_ROOT"),help="UE installation containing Engine/")
parser.add_argument("--regenerate",action="store_true",help="Back up generated maps and imports, then rebuild from Transfer")
parser.add_argument("--stills",action="store_true",help="Render title, hall and warehouse from actual game cameras")
parser.add_argument("--encounters",action="store_true",help="Capture the two encounters with fixed review cameras")
parser.add_argument("--package",action="store_true")
parser.add_argument("--launch",action="store_true")
parser.add_argument("--check",action="store_true",help="Run real collision and device probes in both maps")
parser.add_argument("--jobs",type=int,default=3,help="Max local C++ compile actions")
parser.add_argument("--render-import",action="store_true",help="Enable GPU during asset import")
args=parser.parse_args()
if not args.engine:
    parser.error("Set UE_ROOT or --engine to the extracted Unreal installation.")
engine=Path(args.engine).expanduser().resolve()/"Engine"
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
if not (transfer/"assets.json").is_file():
    sys.exit("Run Tools/prepare.py first with Blender's bpy and FFmpeg.")
def run(*params):
    subprocess.run(list(map(str,params)),cwd=project,check=True,start_new_session=not win)
run(build,"DeadAirEditor",target,"Development","-Project="+str(uproject),"-WaitMutex",
    "-MaxParallelActions="+str(max(args.jobs,1)))
maps=("L000","L001")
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
if not all(map(complete,maps)):
    for code in maps:
        if not (project/"Content/Generated"/(code+".umap")).exists():
            (transfer/(code+".ready")).unlink(missing_ok=True)
    script=project/"Content/Python/build_hall.py"
    run(editor,uproject,"-ExecutePythonScript="+str(script),"-notraceserver","-unattended","-nosplash",
        "-stdout","-FullStdOutLogOutput","-NoLiveCoding",
        *([] if args.render_import else ["-NullRHI"]))
if not all(map(complete,maps)):
    sys.exit("Map import incomplete. See Saved/Logs/DeadAir.log; do not cook a partial import.")
if args.check:
    for code in maps:
        log=project/"Saved/Logs"/(code+"-check.log")
        log.unlink(missing_ok=True)
        run(editor,uproject,"/Game/Generated/"+code,"-game","-NullRHI","-notraceserver","-unattended",
            "-nosplash","-stdout","-DAStationCheck","-abslog="+str(log))
        if f"StationCheck {code} PASS" not in log.read_text(encoding="utf8",errors="replace"):
            sys.exit("Missing runtime validation for "+code)
if args.stills or args.encounters:
    shots=[("L000","Title"),("L000","Hall"),("L001","Warehouse")] if args.stills else []
    if args.encounters:
        shots.extend((("L000","Wire"),("L001","Keeper")))
    for code,label in shots:
        log=project/"Saved/Logs"/("Still-"+label+".log")
        log.unlink(missing_ok=True)
        run(editor,uproject,"/Game/Generated/"+code,"-game","-RenderOffscreen","-windowed",
            "-ResX=1600","-ResY=900","-ForceRes","-notraceserver","-unattended","-nosplash","-NoScreenMessages",
            "-stdout","-DAStill="+label,"-abslog="+str(log))
        if f'Tracing Screenshot "{label}" taken' not in log.read_text(encoding="utf8",errors="replace"):
            sys.exit("Missing viewport capture for "+label)
if args.package:
    run(uat,"BuildCookRun","-project="+str(uproject),"-platform="+target,"-clientconfig=Development",
        "-nop4","-build","-cook","-stage","-pak","-archive","-archivedirectory="+str(project/"Saved/Builds"))
if args.launch:
    run(editor.with_name("UnrealEditor.exe") if win else editor,uproject,"/Game/Generated/L000","-game","-log")
