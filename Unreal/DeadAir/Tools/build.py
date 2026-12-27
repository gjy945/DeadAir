"""Compile editor, import prepared sources once, optionally cook a native build."""
from pathlib import Path
import argparse
import os
import platform
import subprocess
import sys

project = Path(__file__).resolve().parents[1]
uproject = project/"DeadAir.uproject"
parser=argparse.ArgumentParser()
parser.add_argument("--engine",default=os.environ.get("UE_ROOT"),help="UE installation containing Engine/")
parser.add_argument("--package",action="store_true")
parser.add_argument("--launch",action="store_true")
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
    subprocess.run(list(map(str,params)),cwd=project,check=True)
run(build,"DeadAirEditor",target,"Development","-Project="+str(uproject),"-WaitMutex")
ready=transfer/"L000.ready"
level=project/"Content/Generated/L000.umap"
if not level.exists():
    ready.unlink(missing_ok=True)
    script=project/"Content/Python/build_hall.py"
    run(editor,uproject,"-ExecutePythonScript="+str(script),"-unattended","-nosplash","-stdout","-FullStdOutLogOutput")
if not ready.is_file() or not level.is_file():
    sys.exit("L000 was not validated. See Saved/Logs/DeadAir.log; do not cook a partial import.")
if args.package:
    run(uat,"BuildCookRun","-project="+str(uproject),"-platform="+target,"-clientconfig=Development",
        "-nop4","-build","-cook","-stage","-pak","-archive","-archivedirectory="+str(project/"Saved/Builds"))
if args.launch:
    run(editor.with_name("UnrealEditor.exe") if win else editor,uproject,"/Game/Generated/L000","-game","-log")
