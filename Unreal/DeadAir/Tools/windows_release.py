"""Build the UE5 game and keep build diagnostics available after cmd closes."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile

PROJECT=Path(__file__).resolve().parents[1]


def compatibility_script():
    raw=(PROJECT/"Tools/Release/Start-4GB.cmd").read_text(encoding="ascii")
    return raw.replace("\n","\r\n").encode("ascii")


def update_compatibility_script():
    # Both entries must pass the exact same graphics arguments to UE.
    command,=[s for s in compatibility_script().splitlines() if s.startswith(b'".\\%entry%" ')]
    return (b'@echo off\r\nsetlocal EnableExtensions DisableDelayedExpansion\r\n'
            b'pushd "%~dp0" || exit /b 1\r\n'
            b'".\\DeadAir.exe" --da-check '+command.split(b" ",1)[1]+b'\r\npopd\r\n')


def player_instructions(bundle,update):
    bundle.writestr("DeadAir/Start-4GB.cmd",compatibility_script())
    if update:
        bundle.writestr("DeadAir/Check-4GB.cmd",update_compatibility_script())
    update_help=(
        "启动时自动检查 GitHub Releases。主菜单或「检查更新.exe」可查看公告、更新或导入完整离线包。\r\n"
        "更新器会使用 Windows 系统代理。切换代理后可点「重新检查」。下载中断后可继续。\r\n"
        "用兼容模式游玩时，先退出游戏，双击 Check-4GB.cmd，可在更新后继续用兼容设置启动。\r\n"
        "请保留 DeadAir.update。如启动器无法连接，可直接用 DeadAir-UE.exe 离线游玩。\r\n"
    ) if update else ""
    bundle.writestr("DeadAir/开始游戏.txt",(
        "完整解压到本地文件夹，双击 DeadAir.exe。请保留旁边的 DeadAir 和 Engine 文件夹。\r\n"
        "若提示显存不足，双击 Start-4GB.cmd 以 DX11、1280×720 窗口启动，跳过更新检查。\r\n"
        +update_help+
        "首次运行若提示缺少 Microsoft Visual C++ 运行库，可安装 Engine\\Extras\\Redist\\en-us\\vc_redist.x64.exe。\r\n"
        "在「开始游戏」或「局域网联机 → 创建房间」里新建或选择存档。老进度在「原有存档」里。\r\n"
        "队友加入时跟随房主。换关时记录房主的背包与关卡入口。删除存档会同时影响单人和联机。\r\n"
        "同一局的玩家应使用同一个版本。按 Esc 打开菜单，可调整画质、按键和语音。\r\n"
        "按 Esc → 鼠标与镜头，调节灵敏度、视野、准星、探头倾角和怪物脚步音量。设置自动保存。\r\n"
        "按住 Q 或 E 探头，松开回正。被追逐时冲刺不消耗体力，跳跃时体力会恢复。\r\n"
    ).encode("utf-8-sig"))


def locate_engine(env):
    if env.get("UE_ROOT"):
        base=Path(env["UE_ROOT"].strip().strip('"'))
        locations=[base.parent if base.name.lower()=="engine" else base]
    else:
        locations=[Path(env.get("ProgramFiles",r"C:\Program Files"))/"Epic Games/UE_5.9"]
        if env.get("ProgramData"):
            manifest=Path(env["ProgramData"])/"Epic/UnrealEngineLauncher/LauncherInstalled.dat"
            try:
                data=json.loads(manifest.read_text(encoding="utf-8-sig"))
                for entry in data["InstallationList"]:
                    if entry.get("AppName")=="UE_5.9" and entry.get("InstallLocation"):
                        locations.append(Path(entry["InstallLocation"]))
            except (OSError,ValueError,KeyError,TypeError,AttributeError):
                pass
    for base in locations:
        if all((base/"Engine"/name).is_file() for name in (
            "Build/BatchFiles/Build.bat","Build/BatchFiles/RunUAT.bat","Binaries/Win64/UnrealEditor-Cmd.exe")):
            return base
    raise SystemExit("找不到完整的 UE 5.9 安装。已检查 "+", ".join(map(str,locations))+
                     "。请在 Epic 的虚幻引擎库中安装 5.9 系列，优先使用 5.9.0。若已安装，可将 UE_ROOT 设为包含 Engine 文件夹的目录。")


def version_note(engine, *, strict=False):
    # The tile in the launcher can display the base release of the series.
    # Read the actual build without requiring a launcher or a network request.
    source=engine/"Engine/Build/Build.version"
    try:
        data=json.loads(source.read_text(encoding="utf-8-sig"))
        numbers=tuple(data[key] for key in ("MajorVersion","MinorVersion","PatchVersion"))
        if not all(type(n) is int and n>=0 for n in numbers):
            raise ValueError
    except (OSError,ValueError,KeyError,TypeError):
        return f"未能读取 UE 补丁版本。可在安装目录查看 {source}。"
    version=".".join(map(str,numbers))
    note=f"UE 实际版本   {version}"
    if numbers[:2]!=(5,9):
        if strict:
            raise SystemExit(note+"。失频仅支持 UE 5.9，请核对 UE_ROOT 和 Epic 安装目录。")
        return note+"。工程指定 5.9，请核对 UE_ROOT 和 Epic 安装目录。"
    if numbers[2]!=0:
        return note+"。开发使用 5.9.0，当前补丁版本尚未验证。"
    return note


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


def player_zip(stage,archive,*,update=None):
    """Package only the staged game, plus the distributor's notices and optional playtest shortcuts."""
    validate(stage)
    redist=stage/"Engine/Extras/Redist/en-us/vc_redist.x64.exe"
    if not redist.is_file() or not redist.stat().st_size:
        raise SystemExit("缺少 Windows x64 运行库安装程序，请检查 BuildCookRun 的 -prereqs。")
    if not (archive/"Notices/CREDITS.md").is_file():
        raise SystemExit("打包目录缺少素材许可清单。")
    # Use UAT's fresh stage, not an archive folder that players may have run
    # a previous build from. Never zip player saves, logs, or debug symbols.
    output=archive.parent/"DeadAir-Windows-x64.zip"
    sources=[(stage/"DeadAir.exe","DeadAir-UE.exe" if update else "DeadAir.exe")]
    runtime_notice=stage/"NOTICES.txt"
    if runtime_notice.is_symlink():
        raise SystemExit("运行库声明不能是符号链接。")
    if runtime_notice.is_file():
        sources.append((runtime_notice,runtime_notice.name))
    for root,group in ((stage,"DeadAir"),(stage,"Engine"),(archive,"Notices")):
        for item in sorted((root/group).rglob("*")):
            name=item.relative_to(root)
            if (item.is_symlink() or not item.resolve().is_relative_to(root.resolve())):
                raise SystemExit(f"打包目录包含外部链接 {name}")
            if (item.is_file() and "saved" not in (p.casefold() for p in name.parts)
                    and item.suffix.lower() not in (".pdb",".debug",".sym",".dmp",".log")):
                sources.append((item,name.as_posix()))
    for shortcut in ("Playtest.cmd","Playtest-Reports.cmd"):
        sources.append((archive/shortcut,shortcut))
    with tempfile.TemporaryDirectory(dir=output.parent) as tmp:
        pending=Path(tmp)/output.name
        if update:
            sources.extend(update.launchers(Path(tmp)))
        with zipfile.ZipFile(pending,"w",compression=zipfile.ZIP_DEFLATED,compresslevel=2,allowZip64=True) as bundle:
            for item,name in sources:
                # IoStore data is already compressed. Stream large containers
                # unchanged, including those over the 4 GiB ZIP32 limit.
                method=zipfile.ZIP_STORED if item.suffix.lower() in (".ucas",".pak") else zipfile.ZIP_DEFLATED
                bundle.write(item,"DeadAir/"+name,compress_type=method)
            player_instructions(bundle,update)
            if update:
                update.seal(bundle)
        with zipfile.ZipFile(pending) as bundle:
            bad=bundle.testzip()
            if bad is not None:
                raise SystemExit(f"压缩包校验失败 {bad}")
        with pending.open("rb") as stream:
            digest=hashlib.file_digest(stream,"sha256").hexdigest()
        checkfile=pending.with_suffix(".zip.sha256")
        checkfile.write_text(f"{digest}  {output.name}\n",encoding="ascii")
        pending.replace(output)
        checkfile.replace(output.with_suffix(".zip.sha256"))
    return output


def verify_and_zip(project,engine,env,archive):
    stage=project/"Saved/StagedBuilds/Windows"
    validate(stage)
    subprocess.run([sys.executable,project/"Tests/staged.py","--engine",engine,"--folder",stage,"--launch"],
                   cwd=project,env=env,check=True)
    return player_zip(stage,archive)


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
    (folder/"Start-4GB.cmd").write_bytes(compatibility_script())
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
    output=parser.add_mutually_exclusive_group()
    output.add_argument("--check",action="store_true",help="只检查 Python、工程文件和引擎安装位置")
    output.add_argument("--zip",action="store_true",help="打包后逐关启动检查，再生成供玩家解压的 ZIP")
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
    print(version_note(engine,strict=True),flush=True)
    if opt.check:
        print("Python、工程入口和 UE 安装位置检查通过。未运行编译或打包。")
        return
    exe=build(PROJECT,engine,env,opt.refresh)
    if opt.zip:
        print("正在核对打包资源并逐关启动，成功后将生成 ZIP。",flush=True)
        bundle=verify_and_zip(PROJECT,engine,env,exe.parent)
        print(f"玩家压缩包已校验   {bundle}   {bundle.stat().st_size:,} 字节",flush=True)
    print(f"打包完成。双击 {exe} 启动。分发时请复制整个 Windows 文件夹。")
    if env.get("DEADAIR_BUILD_UNATTENDED")!="1":
        os.startfile(str(exe.parent.parent if opt.zip else exe.parent))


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
