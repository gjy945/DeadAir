"""Read back a native UE build, optionally booting each map with a private profile."""
import argparse
import csv
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory, mkdtemp

project = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project / "Tools"))
import cook_audit


def packages(listing):
    """Read UnrealPak's CSV. A bulk chunk alone does not make a loadable asset."""
    names = set()
    for row in csv.DictReader(listing, skipinitialspace=True):
        if row.get("ChunkType", "").strip() != "ExportBundleData":
            continue
        name = row["PackageName"].strip()
        if name.startswith("/Game/"):
            names.add(name)
        else:
            names.update(pak_names(row["Filename"]))
    return names


def pak_names(text):
    return {"/Game/" + key for key in re.findall(
        r'(?:^|[/" ])Content/((?:Generated|Imported)/[^"\r\n]+?)\.(?:umap|uasset)\b',
        text.replace("\\", "/"), re.M)}


def package_index(names):
    # IoStore reconstructs file names from FNames and can change their case.
    # FPackageId::FromName lowercases before hashing. Keep the original spelling
    # for diagnostics, and never let two distinct inputs hide behind one ID.
    index = {}
    for name in names:
        key = name.lower()
        other = index.setdefault(key, name)
        if other != name:
            raise ValueError(f"同名资源大小写冲突\n{other}\n{name}")
    return index


def inventory(stage, tool, out, cooked):
    paks = stage / "DeadAir/Content/Paks"
    found = set()
    font = False
    for file in sorted(paks.glob("*.pak")):
        log = out / (file.name + ".list")
        with log.open("wb") as stream:
            subprocess.run([tool, file, "-List"], cwd=stage, stdout=stream,
                           stderr=subprocess.STDOUT, check=True, timeout=180)
        text = log.read_text(encoding="utf-8-sig", errors="replace")
        found.update(pak_names(text))
        font |= "ZCOOLXiaoWei-Regular.ttf" in text
    if not font:
        raise ValueError("成品包里没有找到中文字体")
    for toc in sorted(paks.glob("*.utoc")):
        if toc.stem == "global":
            continue
        if not toc.with_suffix(".ucas").stat().st_size:
            raise ValueError(f"空的游戏资源容器 {toc.stem}")
        index = out / (toc.name + ".csv")
        with (out / (toc.name + ".log")).open("wb") as stream:
            subprocess.run([tool, "-ListContainer=" + str(toc), "-csv=" + str(index)],
                           cwd=stage, stdout=stream, stderr=subprocess.STDOUT,
                           check=True, timeout=180)
        with index.open(encoding="utf-8-sig") as stream:
            found.update(packages(stream))
    needed = {"/Game/" + path.rsplit(".", 1)[0] for path in cook_audit.required(project)}
    # Also compare all map and asset headers from this build, when available.
    if cooked.is_dir():
        for group in ("Generated", "Imported"):
            for path in (cooked / group).rglob("*"):
                if path.suffix in (".umap", ".uasset"):
                    needed.add("/Game/" + path.relative_to(cooked).with_suffix("").as_posix())
    expected = package_index(needed)
    actual = package_index(found)
    missing = sorted(expected[key] for key in expected.keys() - actual.keys())
    if missing:
        raise ValueError("成品包缺少资源\n" + "\n".join(missing))
    different_case = sum(actual[key] != name for key, name in expected.items())
    if different_case:
        print(f"其中 {different_case} 个资源的容器名称与磁盘文件仅大小写不同。")
    print(f"中文字体及 {len(needed)} 个资源已在成品包内找到。")
    return found


def validate_boot(level, log, render, *, hall_retry=False):
    errors = re.compile(
        r"Fatal error|Signal 11|Ensure condition failed|Log\w+: Error:|Missing theatre material|"
        r"Failed to compile Material|Default Material will be used in game|Missing Dependency|"
        r"(?:Failed to (?:find|load)|Couldn't find).*?/Game/", re.I)
    for line in log.splitlines():
        if errors.search(line):
            raise ValueError(f"{level} 启动异常\n{line}")
    worlds = re.findall(r"Bringing World /Game/(?:Generated/)?(L\d+|NightShift)\b", log)
    expected = [level]
    if hall_retry:
        # Only a real solo death reload is allowed. Do not accept two separate
        # successful boots, or stop reading after the first world is drawn.
        retries = re.findall(r"LogLoad: LoadMap: /Game/Generated/L000\?Retry\b", log)
        rebuilt = re.findall(r"Exchange bays 177 \+ 32, \d+ batches", log)
        first = log.split("LogLoad: LoadMap: /Game/Generated/L000?Retry", 1)[0]
        running = all(f'Cmd: Input.+key {key}"' in first for key in ("W", "LeftShift"))
        if (not render or level != "L000" or not running or not retries or len(rebuilt) != len(retries) + 1
                or "LogExit: Exiting" not in log):
            raise ValueError("未确认黄厅主动冲刺、死亡重进、转角重建及正常退出")
        expected += [level] * len(retries)
    if worlds != expected or "game engine initialized" not in log.lower():
        raise ValueError(f"{level} 未能确认进入关卡，实际进入 {worlds}")
    if render and not re.search(r"Log(?:Vulkan|D3D12)RHI:", log):
        raise ValueError(f"{level} 没有图形后端启动记录")


def boot(stage, binary, out, level, render, *, hall_retry=False, idle=False):
    label = ("idle-" if idle else "retry-" if hall_retry else "gpu-" if render else "cpu-") + level
    log = out / (label + ".log")
    with TemporaryDirectory(prefix="deadair-profile-") as profile:
        args = [binary]
        if level != "NightShift":  # The front desk and L000 are separate worlds.
            args.append("/Game/Generated/" + level)
        args += ["-unattended", "-notraceserver", "-NoAnalytics", "-nosplash", "-NoSound",
                 "-NoCrashReports", "-userdir=" + profile, "-abslog=" + str(log), "-stdout"]
        if render:
            args += ["-RenderOffscreen", "-windowed", "-ResX=1600", "-ResY=900",
                     "-ForceRes", "-Seconds=35" if hall_retry else "-Seconds=12"]
            if hall_retry:
                # Enhanced Input drives a noisy sprint out of the entrance.
                # No teleport, reload command or forced AI/health state.
                args += ["-csvExecCmds=3:Input.+key W,4:Input.+key LeftShift",
                         "-ExecCmds=CsvProfile FRAMES=13"]
        elif idle:
            args += ["-NullRHI", "-deterministic", "-fps=60", "-Seconds=120"]
        else:
            args += ["-NullRHI", "-Seconds=5"]
        with (out / (label + ".stdout")).open("wb") as stream:
            subprocess.run(args, cwd=stage, stdout=stream, stderr=subprocess.STDOUT,
                           check=True, timeout=240)
        trace = log.read_text(encoding="utf-8-sig", errors="replace")
        validate_boot(level, trace, render, hall_retry=hall_retry)
        if idle and ("?Retry" in trace or "LogExit: Exiting" not in trace
                     or "Exchange bays 177 + 32," not in trace or "Hunt Wire:" not in trace):
            raise ValueError("入口静置时追兵未就绪、发生重进或未正常退出")
    print(f"{label} standalone start PASS", flush=True)


def main():
    windows = sys.platform == "win32"
    target = "Windows" if windows else "Linux"
    arch = "Win64" if windows else "Linux"
    suffix = ".exe" if windows else ""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--engine", type=Path, default=os.getenv("UE_ROOT"))
    parser.add_argument("--folder", type=Path, default=project / "Saved/Builds" / target)
    parser.add_argument("--launch", action="store_true", help="Start all campaign maps without rendering")
    parser.add_argument("--render", action="store_true", help="Also render the hall, theatre, pool and finale")
    parser.add_argument("--hall-retry", action="store_true",
                        help="Check two idle minutes, then sprint and render a solo capture and reload")
    args = parser.parse_args()
    if not args.engine:
        parser.error("Set UE_ROOT or pass --engine")
    tool = args.engine.expanduser().resolve() / "Engine/Binaries" / arch / ("UnrealPak" + suffix)
    stage = args.folder.expanduser().resolve()
    binary = stage / "DeadAir/Binaries" / arch / ("DeadAir" + suffix)
    for path in (tool, binary, stage / ("DeadAir.exe" if windows else "DeadAir.sh")):
        if not path.is_file() or not os.access(path, os.X_OK):
            parser.error(f"找不到可执行文件 {path}")
    out = Path(mkdtemp(prefix="Check-", dir=project / "Saved"))
    print(f"本次检查记录保存在 {out}", flush=True)
    inventory(stage, tool, out, project / "Saved/Cooked" / target / "DeadAir/Content")
    if args.launch:
        boot(stage, binary, out, "NightShift", False)
        for name in sorted(cook_audit.required(project)):
            if name.endswith(".umap"):
                boot(stage, binary, out, Path(name).stem, False)
    if args.render:
        for level in ("NightShift", "L000", "L074", "L037", "L006"):
            boot(stage, binary, out, level, True)
    if args.hall_retry:
        boot(stage, binary, out, "L000", False, idle=True)
        boot(stage, binary, out, "L000", True, hall_retry=True)


if __name__ == "__main__":
    main()
