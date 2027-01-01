"""Build the UE5 game and keep build diagnostics available after cmd closes."""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

PROJECT=Path(__file__).resolve().parents[1]


def locate_engine(env):
    if env.get("UE_ROOT"):
        base=Path(env["UE_ROOT"].strip().strip('"'))
        locations=[base.parent if base.name.lower()=="engine" else base]
    else:
        locations=[Path(env.get("ProgramFiles",r"C:\Program Files"))/"Epic Games/UE_5.7"]
        if env.get("ProgramData"):
            manifest=Path(env["ProgramData"])/"Epic/UnrealEngineLauncher/LauncherInstalled.dat"
            try:
                data=json.loads(manifest.read_text(encoding="utf-8-sig"))
                for entry in data["InstallationList"]:
                    if entry.get("AppName")=="UE_5.7" and entry.get("InstallLocation"):
                        locations.append(Path(entry["InstallLocation"]))
            except (OSError,ValueError,KeyError,TypeError,AttributeError):
                pass
    for base in locations:
        if all((base/"Engine"/name).is_file() for name in (
            "Build/BatchFiles/Build.bat","Build/BatchFiles/RunUAT.bat","Binaries/Win64/UnrealEditor-Cmd.exe")):
            return base
    raise SystemExit("找不到完整的 UE 5.7.4 安装。已检查 "+", ".join(map(str,locations))+
                     "。请安装 Windows 版引擎，或将 UE_ROOT 设为包含 Engine 文件夹的目录。")


def prepare(project,env):
    # Use an existing Blender Python installation when available. Otherwise
    # keep pip and Blender local to Saved; do not change the system Python.
    check="import bpy,numpy,PIL; assert bpy.app.version[:2]==(4,3)"
    bundled=not shutil.which(env.get("FFMPEG","ffmpeg"))
    if bundled:check+="; import imageio_ffmpeg"
    python=Path(sys.executable)
    def available():
        return python.is_file() and subprocess.run([python,"-c",check],env=env,
            stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0
    if not available():
        local=project/"Saved/BuildPython"
        python=local/"Scripts/python.exe"
        if not available():
            import venv
            print("正在为本项目准备 Blender 和图片处理工具。",flush=True)
            venv.EnvBuilder(with_pip=True).create(local)
            subprocess.run([python,"-m","pip","install","bpy==4.3.0","numpy==1.26.4",
                            "Pillow>=10,<13","imageio-ffmpeg==0.6.0"],check=True,env=env)
    if bundled:
        env["FFMPEG"]=subprocess.check_output([python,"-c",
            "import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())"],env=env,text=True).strip()
    subprocess.run([python,project/"Tools/prepare.py"],cwd=project,env=env,check=True)


def notices(repo,folder):
    # Preserve the relative paths used by the original attribution ledger.
    entries={Path("CREDITS.md"),Path("Unreal/DeadAir/Scans/Swell/LICENSE"),
             Path("Unreal/DeadAir/Content/Lettering/OFL.txt")}
    for raw in re.findall(r"\]\(([^)]+)\)",(repo/"CREDITS.md").read_text(encoding="utf8")):
        item=Path(raw.split("#",1)[0])
        if (item.parts[:1]==("Unreal",) and ".." not in item.parts
                and item.suffix.lower() in (".md",".txt",".json")):
            entries.add(item)
    for item in sorted(entries):
        target=folder/"Notices"/item
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(repo/item,target)


def validate(folder):
    exe=folder/"DeadAir.exe"
    binary=folder/"DeadAir/Binaries/Win64/DeadAir.exe"
    for path in (exe,binary):
        if path.is_file():
            with path.open("rb") as f:
                if f.read(2)==b"MZ":continue
        raise SystemExit(f"找不到完整的游戏程序 {path}")
    paks=folder/"DeadAir/Content/Paks"
    if not any(p.stat().st_size for p in paks.glob("*.pak")):
        raise SystemExit("缺少打包后的游戏资源。请检查 Cook 和 Stage 日志。")
    # UE5 writes a directory and a payload per IoStore container. The
    # global shader directory may be metadata-only.
    for toc in paks.glob("*.utoc"):
        data=toc.with_suffix(".ucas")
        if not toc.stat().st_size or (toc.stem!="global" and (not data.is_file() or not data.stat().st_size)):
            raise SystemExit(f"资源容器不完整 {toc.name}")
    return exe


def build(project,engine,env,refresh=False):
    if not (project/"Build/Windows/Application.ico").is_file():
        raise SystemExit("缺少游戏图标。请检查工程是否完整。")
    transfer=project/"Saved/Transfer"
    if refresh or not all((transfer/key).is_file() for key in (
            "assets.json","Orchard.glb","RedSignal.glb","AppleBite.wav","WaterSip.wav")):
        prepare(project,env)
    args=[sys.executable,project/"Tools/build.py","--engine",engine,"--transfer","--package"]
    if refresh:args.append("--regenerate")
    subprocess.run(args,cwd=project,env=env,check=True)
    folder=project/"Saved/Builds/Windows"
    exe=validate(folder)
    notices(project.parents[1],folder)
    # Run the exact same packaged build. No extra graphics flags or custom
    # profile: regular saves, bindings and picture settings stay in use.
    (folder/"Playtest.cmd").write_bytes((
        '@echo off\r\n'
        'setlocal DisableDelayedExpansion\r\n'
        'pushd "%~dp0" || exit /b 1\r\n'
        '"DeadAir.exe" -DAPlayStats\r\n'
        'set "rc=%errorlevel%"\r\n'
        'popd\r\n'
        'exit /b %rc%\r\n'
    ).encode("ascii"))
    (folder/"Playtest-Reports.cmd").write_bytes((
        '@echo off\r\n'
        'setlocal DisableDelayedExpansion\r\n'
        'set "reports=%LOCALAPPDATA%\\DeadAir\\Playtests"\r\n'
        'if not exist "%reports%\\run-*.txt" (echo Run Playtest.cmd and enter a level first. & pause & exit /b 1)\r\n'
        'start "" explorer.exe "%reports%"\r\n'
    ).encode("ascii"))
    return exe


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--refresh",action="store_true",help="重新准备素材，备份并重建已导入的地图和模型")
    parser.add_argument("--check",action="store_true",help="只检查 Python、工程文件和引擎安装位置")
    opt=parser.parse_args()
    if sys.platform!="win32" or sys.version_info[:2]!=(3,11) or sys.maxsize<=2**32:
        sys.exit("需要 Windows 和 64 位 Python 3.11。")
    env=os.environ.copy()
    env["PYTHONUTF8"]="1"
    print(f"Python {sys.version.split()[0]}   {sys.executable}",flush=True)
    for file in (PROJECT/"DeadAir.uproject",PROJECT/"Tools/build.py",PROJECT/"SourceAssets/tex/trim/sources.json",
                 PROJECT/"Build/Windows/Application.ico",PROJECT.parents[1]/"CREDITS.md"):
        if not file.is_file():
            sys.exit(f"缺少 {file}。请解压完整仓库，保留 Unreal 文件夹和根目录的 CREDITS.md。")
    engine=locate_engine(env)
    print(f"UE 安装目录   {engine}",flush=True)
    if opt.check:
        print("Python、工程入口和 UE 安装位置检查通过。未运行编译或打包。")
        return
    exe=build(PROJECT,engine,env,opt.refresh)
    print(f"打包完成。双击 {exe} 启动。分发时请复制整个 Windows 文件夹。")
    os.startfile(str(exe.parent))


def logged_run(command,env,log):
    # Inherit stdin, mirror both output streams (including UAT) and keep the
    # child exit code. Do not keep an entire build's output in memory.
    with Path(log).open("a",encoding="utf8") as stream:
        with subprocess.Popen(command,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,
                              text=True,encoding="utf8",errors="replace") as process:
            for line in process.stdout:
                stream.write(line)
                stream.flush()
                print(line,end="",flush=True)
            return process.wait()


if __name__=="__main__":
    log=os.environ.pop("DA_BUILD_LOG",None)
    try:
        if log:
            sys.exit(logged_run([sys.executable,"-u",str(Path(__file__).resolve()),*sys.argv[1:]],os.environ.copy(),log))
        main()
    except subprocess.CalledProcessError as exc:
        print(f"构建中止，返回码 {exc.returncode}。失败命令 {subprocess.list2cmdline(list(map(str,exc.cmd)))}",file=sys.stderr)
        sys.exit(exc.returncode or 1)
