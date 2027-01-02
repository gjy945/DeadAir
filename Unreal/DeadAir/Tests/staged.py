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


# Stock Development commands place the player at known interaction points.
# No gameplay state is written. Editor probes separately sweep the walk.
def gantry_commands():
    events = {}
    for frame, pose in ((10, "3405 945 93 -10.203 -57.858"),    # Catcher
                        (33, "580 2170 93 -28.853 59.763"),     # Generator
                        (56, "1430 1870 93 -9.988 -59.969"),    # Points
                        (79, "1305 2170 93 -16.676 61.032"),    # Cart
                        (1240, "5580 2020 93 -6.817 -44.101")): # Shutter
        events[frame] = "BugItGo " + pose + " 0"
        events[frame+5] = "Input.+key F"
        events[frame+6] = "Input.-key F"
    events[98] = "BugItGo 850 2410 93 6 -16 0"
    # Stop outside the lamp, then escort the cage north and east. Leave
    # it to the winch at the pawl and wait under the exit refuge.
    for n in range(47):
        d = 115 + n * 59.2
        x, y = (1950, 2100-d) if d < 1100 else (850+d, 1000)
        events[375+n*6] = f"BugItGo {x:.1f} {y:.1f} 93 4 {-90 if d < 980 else 0} 0"
    events[662] = "BugItGo 4960 2100 93 1 0 0"
    for frame in (368, 581, 1140):
        events[frame] = "GetAll PointLightComponent RelativeLocation"
    return ",".join(f"{frame}:{events[frame]}" for frame in sorted(events))


def validate_gantry(log):
    # Object numbers vary with cooking. Follow a single fixture in order.
    paths = {}
    for light, x, y, z in re.findall(
            r"(PointLight_\d+)\.LightComponent\d+\.RelativeLocation = "
            r"\(X=([.\d]+),Y=([.\d]+),Z=([.\d]+)\)", log):
        if abs(float(z)-286) < 1:
            paths.setdefault(light, []).append((round(float(x)), round(float(y))))
    def crossed(track):
        return (len(track) == 3 and track[0] == (1950, 2100) and
                2600 < track[1][0] < 3100 and track[1][1] == 1000 and track[2] == (4750, 2100))
    if (not any(map(crossed, paths.values())) or "?Retry" in log or
            log.count('Cmd: Input.+key F"') != 5 or "LogExit: Exiting" not in log or
            "LogLoad: LoadMap: /Game/Generated/L035" not in log):
        raise ValueError("没有确认北线岔口停车、跟灯过弯、靠站和进入停车楼")


def hall_lane_commands(rate):
    # Same starting points as HuntCheck's close encounters. This run
    # checks the shipped CharacterMovement and scene collision using keys.
    events = {}
    for n, (x, y, yaw, key) in enumerate(((2160, 2400, -90, "A"), (2360, 2400, -90, "D"),
                                          (4560, 1200, 180, "D"))):
        start = round((.4 + n*1.8) * rate)
        move, stop = round(.30 * rate), round(1.045 * rate)
        for offset, command in ((0, f"BugItGo {x} {y} 93 0 {yaw} 0"), (1, "Walk"), (3, "BugIt"),
                                (move-1, "Input.+key LeftShift"), (move, f"Input.+key {key}"),
                                (stop, "BugIt"), (stop+1, f"Input.-key {key}"),
                                (stop+2, "Input.-key LeftShift")):
            events[start+offset] = command
    return ",".join(f"{frame}:{events[frame]}" for frame in sorted(events))


def hall_run_commands(veer):
    # Start at PlayerStart without any positioning commands. Keep sprint
    # held. Only the evading run releases the right strafe at frame 84.
    return ("3:Input.+key W,4:Input.+key LeftShift,72:BugIt,80:Input.+key D,83:BugIt,"
            + ("84:Input.-key D," if veer else "") + "90:BugIt,132:BugIt,201:BugIt")


def walk_samples(trace, commands):
    expected = [event.split(":", 1)[1] for event in commands.split(",")]
    actual = re.findall(r'Cmd: (BugItGo [^"]+|Walk|Fly|Ghost|BugIt|Input\.[+-]key [A-Za-z]+)"', trace)
    if actual != expected:
        raise ValueError("定位、恢复碰撞、按键或取样的顺序不符合预期")
    return [(float(x), float(y), float(z)) for x, y, z in re.findall(
        r"LogCheatManager: BugItGo ([-.\d]+) ([-.\d]+) ([-.\d]+) ", trace)]


def validate_hall_lanes(log, rate):
    poses = walk_samples(log, hall_lane_commands(rate))
    if ("?Retry" in log or "LogExit: Exiting" not in log or len(poses) != 6 or
            "Exchange bays 177 + 32," not in log or "Hunt Wire:" not in log):
        raise ValueError("黄厅侧路未完成三次冲刺")
    for n, (x, y, dx, dy) in enumerate(((2160, 2400, -1, 0), (2360, 2400, 1, 0), (4560, 1200, 0, -1))):
        (a, b, c), (u, v, w) = poses[2*n:2*n+2]
        along = (u-a)*dx + (v-b)*dy
        across = (u-a)*dy - (v-b)*dx
        if (abs(a-x) > 3 or abs(b-y) > 3 or not (90 < c < 95 and 90 < w < 95) or
                not 290 < along < 340 or abs(across) > 8):
            raise ValueError(f"黄厅第 {n+1} 条侧路未通过地面冲刺检查，采样频率 {rate} Hz")


def hall_run_pair(stage, binary, out):
    samples = []
    for veer in (False, True):
        name = "evade" if veer else "contact"
        label = out / ("hall-" + name + ".log")
        with TemporaryDirectory(prefix="deadair-turn-") as profile:
            args = [binary, "/Game/Generated/L000", "-unattended", "-notraceserver", "-NoAnalytics",
                    "-NoSound", "-NoCrashReports", "-nosplash", "-NullRHI", "-deterministic", "-fps=30",
                    "-Seconds=9", "-userdir=" + profile, "-abslog=" + str(label), "-ExecCmds=CsvProfile FRAMES=268",
                    "-csvExecCmds=" + hall_run_commands(veer)]
            with label.with_suffix(".stdout").open("wb") as stream:
                subprocess.run(args, cwd=stage, stdout=stream, stderr=subprocess.STDOUT, check=True, timeout=240)
        log = label.read_text(encoding="utf-8-sig", errors="replace")
        validate_boot("L000", log, False, hall_contact=not veer)
        points = walk_samples(log, hall_run_commands(veer))
        if (len(points) != 5 or "LogExit: Exiting" not in log or "Hunt Wire:" not in log or
                not 1190 < points[0][0] < 1300 or not 2210 < points[1][1] < 2310):
            raise ValueError("未能从出生点冲到第一个交叉口")
        samples.append(points)
    held, escaped = samples
    if (held[:2] != escaped[:2] or held[3][1] < 2100 or escaped[3][1] > 1750 or escaped[4][1] > 1000):
        raise ValueError("两次冲刺的起点不一致，或玩家没能跑出交叉口")
    print("hall contact and escape from spawn PASS", flush=True)


def parking_commands():
    # BugItGo enables Ghost. Restore normal walking after every placement,
    # before interacting or testing the actual boom with the player capsule.
    events = {}
    for start, use, pose in ((12, 14, "-1498.5 -52 693.7 -39.934 180"),  # winch
                             (307, 312, "1376.3 953 98.1 -24.361 180"),  # no ticket
                             (369, 374, "1343.2 455.2 98.1 -17.446 180")):  # bell
        events[start] = "BugItGo " + pose + " 0"
        events[start+1] = "Walk"
        events[use] = "Input.+key F"
        events[use+1] = "Input.-key F"
    # Identical approaches. The first must stop at the closed arm. The
    # second must reach the switch without repositioning after the walk.
    for start in (24, 553):
        for offset, cmd in ((0, "BugItGo 1496 905 98 -13 45 0"), (2, "Walk"),
                            (5, "Input.+key W"), (6, "Input.+key D"),
                            (21, "BugIt"), (54, "BugIt"), (124, "Input.-key W"),
                            (125, "Input.-key D"), (137, "BugIt")):
            events[start+offset] = cmd
    events[696] = "Input.+key F"
    events[697] = "Input.-key F"
    return ",".join(f"{frame}:{events[frame]}" for frame in sorted(events))


def validate_parking(log):
    trip, sep, after = log.partition("LogLoad: LoadMap: /Game/Generated/L003")
    poses = walk_samples(trip, parking_commands())
    if (not sep or "?Retry" in log or "LogExit: Exiting" not in after or
            len(poses) != 6 or any(not (1430 < x < 1540 and 92 < z < 101) for x, y, z in poses)):
        raise ValueError("未确认停车楼两次步行、四次交互和进入发电站")
    a, b, c, d, e, f = (point[1] for point in poses)
    if not (985 < a < 1080 and abs(a-d) < 10 and 1120 < b < 1190 and abs(b-c) < 5 and
            1290 < e < 1420 and 1980 < f < 2140):
        raise ValueError("未确认停车楼落杆拦截和抬杆后步行通过")


def exhaust_commands():
    # Locate at the controls only. The two W runs use normal walking and collision.
    events = {}

    def place(start, position, use=False):
        events[start] = "BugItGo " + position + " 0"
        events[start+1] = "Walk"
        if use:
            events[start+4] = "Input.+key F"
            events[start+5] = "Input.-key F"

    place(5, "509 1690 93 -25.97 -54.24", True)
    # Each possible faulty branch gets a turn after the trip relay has reset.
    for i, pos in enumerate(("1084 1215 93 -10.46 -101.18", "1059 1340 93 -10.53 -95.23", "984 1465 93 -10.23 -76.80")):
        start = 16+i*58
        place(start, pos, True)
        place(start+8, "214 1690 93 0 0")
    place(155, "1009 2090 93 -6.95 82.47", True)  # Send the crane east.
    place(381, "784 1815 93 -6.24 57.23", True)
    place(393, "3284 3115 93 -10.78 54.08", True)
    place(401, "209 1675 93 0 0")
    # Test the tie before the tread has latched, then approach from the west.
    place(408, "4634 1865 93 -5.83 -45.71", True)
    place(418, "3280 2688 93 -18 0")
    events[421] = "BugIt"
    events[423] = "Input.+key W"
    events[445] = "Input.-key W"
    events[453] = "BugIt"
    events[496] = "BugIt"
    # Return to the same tie, then walk across the shutter line.
    place(499, "4634 1865 93 -5.83 -45.71", True)
    place(508, "212 1690 93 0 0")
    place(583, "4740 2130 93 0 0")
    events[586] = "Input.+key W"
    events[625] = "Input.-key W"
    events[626] = "BugIt"
    place(629, "5459 1815 93 -14.41 50", True)
    return ",".join(f"{frame}:{events[frame]}" for frame in sorted(events))


def validate_exhaust(log):
    trip, sep, after = log.partition("LogLoad: LoadMap: /Game/Generated/L069")
    poses = walk_samples(trip, exhaust_commands())
    states = re.findall(r"ExhaustCheck state=(\d+) held=(\d+) valve=([.\d]+) steam=([.\d]+)", trip)
    if (not sep or "?Retry" in log or "LogExit: Exiting" not in after or len(poses) != 4 or
            [(int(i), int(held)) for i, held, _, _ in states] != [(0, 0), (1, 0), (2, 0), (3, 1), (4, 0)]):
        raise ValueError("发电站未按顺序排汽、锁定踏板并进入公路")
    if not (0 < float(states[2][2]) < .1 and .34 < float(states[3][2]) < .4 and
            float(states[4][2]) == 1 and .90 < float(states[4][3]) <= 1):
        raise ValueError("踏板未实际承压，或泄压时没有形成浓汽")
    (start, _, _), (press, _, _), (end, _, _), (exit_x, exit_y, _) = poses
    if not (all(91 < z < 95 for _, _, z in poses) and
            all(abs(y-2688) < 5 for _, y, _ in poses[:3]) and
            abs(start-3280) < 5 and 3430 < press < 3500 and abs(end-press) < 3 and
            5075 < exit_x < 5130 and abs(exit_y-2130) < 5):
        raise ValueError("未从踏板外走上踏板、站稳等待锁定并穿过卷闸")


def validate_boot(level, log, render, *, hall_retry=False, hall_contact=False, gantry=False, parking=False, exhaust=False):
    errors = re.compile(
        r"Fatal error|Signal 11|Ensure condition failed|Log\w+: Error:|Missing theatre material|"
        r"Failed to compile Material|Default Material will be used in game|Missing Dependency|"
        r"(?:Failed to (?:find|load)|Couldn't find).*?/Game/", re.I)
    for line in log.splitlines():
        if errors.search(line):
            raise ValueError(f"{level} 启动异常\n{line}")
    worlds = re.findall(r"Bringing World /Game/(?:Generated/)?(L\d+|NightShift)\b", log)
    expected = [level]
    if hall_retry or hall_contact:
        # Only a real solo death reload is allowed. Do not accept two separate
        # successful boots, or stop reading after the first world is drawn.
        retries = re.findall(r"LogLoad: LoadMap: /Game/Generated/L000\?Retry\b", log)
        rebuilt = re.findall(r"Exchange bays 177 \+ 32, \d+ batches", log)
        first = log.split("LogLoad: LoadMap: /Game/Generated/L000?Retry", 1)[0]
        running = all(f'Cmd: Input.+key {key}"' in first for key in ("W", "LeftShift"))
        if ((hall_retry and not render) or level != "L000" or not running or not retries or len(rebuilt) != len(retries) + 1
                or "LogExit: Exiting" not in log):
            raise ValueError("未确认黄厅主动冲刺、死亡重进、转角重建及正常退出")
        expected += [level] * len(retries)
    if gantry:
        if level != "L001" or hall_retry:
            raise ValueError("北线检查应从 Level 1 启动")
        validate_gantry(log)
        expected.append("L035")
    if parking:
        if level != "L035" or hall_retry or gantry:
            raise ValueError("道闸检查应从 Level 35 启动")
        validate_parking(log)
        expected.append("L003")
    if exhaust:
        if level != "L003" or hall_retry or gantry or parking:
            raise ValueError("排汽检查应从 Level 3 启动")
        validate_exhaust(log)
        expected.append("L069")
    if worlds != expected or "game engine initialized" not in log.lower():
        raise ValueError(f"{level} 未能确认进入关卡，实际进入 {worlds}")
    if render and not re.search(r"Log(?:Vulkan|D3D12)RHI:", log):
        raise ValueError(f"{level} 没有图形后端启动记录")


def validate_initial_lighting(log):
    validate_boot("L000", log, True)
    # Query the actual RDG setting from the console on both sides of the
    # warmup. Merely seeing the map load doesn't exercise the first draw.
    modes = re.findall(r'\]\[\s*(\d+)\]r\.RDG\.ParallelExecute = "(\d+)"', log)
    if (len(modes) != 2 or not 0 < int(modes[0][0]) < 8 < int(modes[1][0]) or
            [m[1] for m in modes] != ["0", "2"] or "Initial lighting ordered for 8 frames in L000" not in log or
            "Initial lighting finished, RDG execution restored to 2" not in log or
            'Cmd: Input.+key LeftShift"' not in log or "LogExit: Exiting" not in log):
        raise ValueError("未确认首帧灯光按序绘制、冲刺和并行渲染恢复")


def lighting_starts(stage, binary, out):
    commands = ("2:r.RDG.ParallelExecute,3:Input.+key W,4:Input.+key LeftShift,"
                "13:r.RDG.ParallelExecute")
    for i in range(5):
        log = out / f"lighting-{i}.log"
        with TemporaryDirectory(prefix="deadair-light-") as profile, log.with_suffix(".stdout").open("wb") as stream:
            args = [binary, "/Game/Generated/L000", "-RenderOffscreen", "-windowed", "-ResX=1600",
                    "-ResY=900", "-ForceRes", "-notraceserver", "-nosplash", "-NoScreenMessages",
                    "-nocrashreports", "-unattended", "-stdout", "-NoAnalytics", "-NoSound",
                    "-userdir=" + profile, "-abslog=" + str(log), "-deterministic", "-fps=30",
                    "-Seconds=1", "-csvExecCmds=" + commands, "-ExecCmds=CsvProfile FRAMES=16"]
            subprocess.run(args, cwd=stage, stdout=stream, stderr=subprocess.STDOUT, check=True, timeout=180)
        validate_initial_lighting(log.read_text(encoding="utf-8-sig", errors="replace"))
        print(f"Level 0 Vulkan lighting {i+1}/5 PASS", flush=True)


def boot(stage, binary, out, level, render, *, hall_retry=False, idle=False, gantry=False, parking=False, lanes=0, exhaust=False):
    label = ("exhaust-" if exhaust else f"lanes-{lanes}-" if lanes else "parking-" if parking else "gantry-" if gantry else "idle-" if idle else
             "retry-" if hall_retry else "gpu-" if render else "cpu-") + level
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
        elif lanes:
            args += ["-NullRHI", "-deterministic", f"-fps={lanes}", "-Seconds=6",
                     f"-ExecCmds=CsvProfile FRAMES={int(lanes*5.7)}", "-csvExecCmds=" + hall_lane_commands(lanes)]
        elif exhaust:
            args += ["-DAFieldCheck", "-NullRHI", "-deterministic", "-fps=30", "-Seconds=24",
                     "-ExecCmds=CsvProfile FRAMES=690", "-csvExecCmds=" + exhaust_commands()]
        elif parking:
            args += ["-NullRHI", "-deterministic", "-fps=30", "-Seconds=25",
                     "-ExecCmds=CsvProfile FRAMES=735", "-csvExecCmds=" + parking_commands()]
        elif gantry:
            args += ["-NullRHI", "-deterministic", "-fps=30", "-Seconds=46",
                     "-ExecCmds=CsvProfile FRAMES=1330", "-csvExecCmds=" + gantry_commands()]
        elif idle:
            args += ["-NullRHI", "-deterministic", "-fps=60", "-Seconds=120"]
        else:
            args += ["-NullRHI", "-Seconds=5"]
        with (out / (label + ".stdout")).open("wb") as stream:
            subprocess.run(args, cwd=stage, stdout=stream, stderr=subprocess.STDOUT,
                           check=True, timeout=240)
        trace = log.read_text(encoding="utf-8-sig", errors="replace")
        validate_boot(level, trace, render, hall_retry=hall_retry, gantry=gantry, parking=parking, exhaust=exhaust)
        if lanes:
            validate_hall_lanes(trace, lanes)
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
    parser.add_argument("--gantry", action="store_true",
                        help="Operate the five devices, check the north lamp and enter the parking deck")
    parser.add_argument("--parking", action="store_true",
                        help="Test the closed boom, draw a car over the strip and walk to the substation")
    parser.add_argument("--exhaust", action="store_true",
                        help="Send the crane, bleed the fan, walk onto the tread and through the shutter to the road")
    parser.add_argument("--hall-lanes", action="store_true",
                        help="Sprint sideways through three hall openings at 30, 60 and 144 simulation steps/s")
    parser.add_argument("--hall-retry", action="store_true",
                        help="Check two idle minutes, then sprint and render a solo capture and reload")
    parser.add_argument("--lighting", action="store_true",
                        help="Check Vulkan light initialization and RDG restoration in five new Linux game processes")
    args = parser.parse_args()
    if args.lighting and not sys.platform.startswith("linux"):
        parser.error("--lighting requires a Linux Vulkan build")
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
    if args.gantry:
        boot(stage, binary, out, "L001", False, gantry=True)
    if args.parking:
        boot(stage, binary, out, "L035", False, parking=True)
    if args.exhaust:
        boot(stage, binary, out, "L003", False, exhaust=True)
    if args.lighting:
        lighting_starts(stage, binary, out)
    if args.hall_lanes:
        for rate in (30, 60, 144):
            boot(stage, binary, out, "L000", False, lanes=rate)
        hall_run_pair(stage, binary, out)
    if args.hall_retry:
        boot(stage, binary, out, "L000", False, idle=True)
        boot(stage, binary, out, "L000", True, hall_retry=True)


if __name__ == "__main__":
    main()
