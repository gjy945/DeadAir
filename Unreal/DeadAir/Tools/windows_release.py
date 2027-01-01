"""Windows double-click entry point. Keep the original JS launcher independent."""
import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import venv

PROJECT=Path(__file__).resolve().parents[1]


def locate_engine(env):
    base=Path(env["UE_ROOT"].strip('"')) if env.get("UE_ROOT") else (
        Path(env.get("ProgramFiles",r"C:\Program Files"))/"Epic Games/UE_5.7")
    for name in ("Build/BatchFiles/Build.bat","Build/BatchFiles/RunUAT.bat",
                 "Binaries/Win64/UnrealEditor-Cmd.exe"):
        if not (base/"Engine"/name).is_file():
            raise SystemExit(f"找不到 {base/'Engine'/name}。请设置 UE_ROOT，指向包含 Engine 的安装目录。")
    return base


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
        if (item.parts[:1] in (("public",),("docs",),("Unreal",)) and ".." not in item.parts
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
    opt=parser.parse_args()
    if sys.platform!="win32" or sys.version_info[:2]!=(3,11) or sys.maxsize<=2**32:
        sys.exit("需要 Windows 和 64 位 Python 3.11。")
    env=os.environ.copy()
    env["PYTHONUTF8"]="1"
    exe=build(PROJECT,locate_engine(env),env,opt.refresh)
    print(f"打包完成。双击 {exe} 启动。分发时请复制整个 Windows 文件夹。")
    os.startfile(str(exe.parent))


if __name__=="__main__":
    main()
