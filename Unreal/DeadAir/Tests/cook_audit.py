"""Exercise both UAT's loose output and Unreal's package listing."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
from io import StringIO
from unittest.mock import patch

project = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project / "Tools"))
from cook_audit import check, required
from staged import (exhaust_commands, hall_lane_commands, inventory, packages, parking_commands,
                    validate_boot, validate_hall_lanes, validate_initial_lighting)


def reject(path, missing):
    try:
        check(project, path)
    except ValueError as error:
        assert missing in str(error)
    else:
        raise AssertionError(f"Accepted missing package {missing}")


with TemporaryDirectory(prefix="失频 cook ") as tmp:
    folder = Path(tmp) / "Content"
    items = required(project)
    assert sum(key.endswith(".umap") for key in items) == 30
    log = folder.parent / "cook.log"
    lines = {}
    for key in sorted(items):
        path = folder / key
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"x")
        lines[key] = "LogCookList: Display: /Game/" + key.rsplit(".", 1)[0] + ", Instigator: test\n"
    log.write_text("".join(lines.values()), encoding="utf-8-sig")
    check(project, folder)
    check(project, log)
    for key in ("Imported/Surfaces/M_WakeOak.uasset",
                "Imported/Hotel/CornicedBay/CornicedBay/StaticMeshes/CornicedBay.uasset",
                "Imported/Props/Phone/Phone/StaticMeshes/Phone.uasset"):
        (folder / key).unlink()
        reject(folder, key)
        (folder / key).write_bytes(b"x")
    shell = "Imported/Surfaces/M_FootlightsShell.uasset"
    (folder / shell).write_bytes(b"")
    reject(folder, shell)
    (folder / shell).write_bytes(b"x")
    (folder / "Generated/L074.umap").unlink()
    reject(folder, "Generated/L074.umap")
    lines[shell] = lines[shell].replace("Display: ", "Display: Rejected: ")
    log.write_text("".join(lines.values()), encoding="utf8")
    reject(log, shell)
print("Cook audit rejected missing maps, empty materials and rejected cook entries.")


header = "OrderInContainer, PackageName, Filename, ChunkType\n"
sample = (header + "0, /Game/Generated/L000, , ExportBundleData\n"
          "1, /Game/Generated/L001, , BulkData\n"
          "2, , ../../../DeadAir/Content/Imported/Audio/Relay.uasset, ExportBundleData\n")
assert packages(StringIO(sample)) == {"/Game/Generated/L000", "/Game/Imported/Audio/Relay"}

with TemporaryDirectory(prefix="失频 stage ") as tmp:
    folder = Path(tmp)
    files = folder / "DeadAir/Content/Paks"
    files.mkdir(parents=True)
    for ext in ("pak", "utoc", "ucas"):
        (files / ("DeadAir." + ext)).write_bytes(b"x")
    cooked = folder / "cooked"
    (cooked / "Imported").mkdir(parents=True)
    (cooked / "Imported/Ticket.uasset").write_bytes(b"x")
    archive = {"/Game/" + key.rsplit(".", 1)[0] for key in items}

    def listing(cmd, stdout, **kwargs):
        if "-List" in cmd:
            stdout.write(b'"../../../DeadAir/Content/Lettering/ZCOOLXiaoWei-Regular.ttf"\n')
            return
        result = Path(next(arg[5:] for arg in cmd[1:] if arg.startswith("-csv=")))
        result.write_text(header + "".join(f"{i}, {name}, , ExportBundleData\n"
                                            for i, name in enumerate(archive)), encoding="utf-8-sig")

    with patch("subprocess.run", side_effect=listing):
        try:
            inventory(folder, "UnrealPak", folder, cooked)
        except ValueError as error:
            assert "/Game/Imported/Ticket" in str(error)
        else:
            raise AssertionError("An asset cooked but omitted from the final container went unnoticed")
        archive.add("/Game/Imported/Ticket")
        assert inventory(folder, "UnrealPak", folder, cooked) == archive
        archive.remove("/Game/Imported/Ticket")
        archive.add("/Game/Imported/ticket")
        assert inventory(folder, "UnrealPak", folder, cooked) == archive
        archive.add("/Game/Imported/Ticket")
        try:
            inventory(folder, "UnrealPak", folder, cooked)
        except ValueError as error:
            assert "大小写冲突" in str(error)
        else:
            raise AssertionError("Ambiguous package names were accepted")

started = "Game Engine Initialized.\nLogWorld: Bringing World /Game/Generated/L074.L074 up for play"
validate_boot("NightShift", "Bringing World /Game/NightShift.NightShift up for play\nGame engine initialized", False)
validate_boot("L074", started, False)
validate_boot("L074", started + "\nLogVulkanRHI: Initializing", True)
lighting = started.replace("074", "000") + """
LogVulkanRHI: Initializing
Initial lighting ordered for 8 frames in L000
[time][  3]r.RDG.ParallelExecute = "0"
CSVEvent "Cmd: Input.+key LeftShift"
Initial lighting finished, RDG execution restored to 2
[time][ 14]r.RDG.ParallelExecute = "2"
LogExit: Exiting"""
validate_initial_lighting(lighting)
for broken in (lighting.replace('= "0"', '= "2"'), lighting.replace('= "2"', '= "0"'),
               lighting.replace("[ 14]", "[  6]"), lighting.replace("LeftShift", "F"),
               lighting.replace("LogVulkanRHI:", ""), lighting.replace("LogExit: Exiting", ""),
               lighting + "\nLogCore: Error: Assertion failed: PSOPrecache.cpp"):
    try:
        validate_initial_lighting(broken)
    except ValueError:
        continue
    raise AssertionError("Incomplete light warmup accepted")
validate_boot("L074", started + "\nLogD3D12RHI: Initializing", True)
for text, rendered in ((started, True), (started.replace("074", "000"), False),
                       (started + "\nLogStreaming: Error: missing material", False),
                       ("Game Engine Initialized.\nLoadMap: /Game/Generated/L074", False)):
    try:
        validate_boot("L074", text, rendered)
    except ValueError:
        continue
    raise AssertionError("False successful boot")
hall = started.replace("074", "000") + "\nExchange bays 177 + 32, 20 batches\n"
keys = 'CSVEvent "Cmd: Input.+key W" [Frame 3]\nCSVEvent "Cmd: Input.+key LeftShift" [Frame 4]\n'
retry = ("LogVulkanRHI: Initializing\n" + hall + keys + "LogLoad: LoadMap: /Game/Generated/L000?Retry\n"
         + hall + "LogExit: Exiting")
validate_boot("L000", retry, True, hall_retry=True)
for broken in (retry.replace("?Retry", ""), retry.replace("177 + 32", "177 + 29", 1),
               retry.replace(keys, ""), retry.replace("LeftShift", "SpaceBar"),
               retry.replace(keys, "").replace("LogExit:", keys + "LogExit:"),
               retry.replace("LogExit: Exiting", ""), retry.replace("L000.L000", "L001.L001", 1),
               retry.replace("LogExit:", "LogUnrealMath: Error: non-invertible matrix\nLogExit:")):
    try:
        validate_boot("L000", broken, True, hall_retry=True)
    except ValueError:
        continue
    raise AssertionError("Invalid rendered retry accepted")
def lamp(i, x, y):
    return f"PointLight_{i}.LightComponent0.RelativeLocation = (X={x},Y={y},Z=286.0)\n"


warehouse = (started.replace("074", "001") + '\n' + 'Cmd: Input.+key F"\n'*5 +
             lamp(7, 1950, 2100) + lamp(7, 2850, 1000) + lamp(7, 4750, 2100) +
             'LogLoad: LoadMap: /Game/Generated/L035\n' +
             'Bringing World /Game/Generated/L035.L035 up for play\nLogExit: Exiting')
validate_boot("L001", warehouse, False, gantry=True)
for broken in (warehouse.replace("2850", "1950"), warehouse.replace("PointLight_7", "PointLight_8", 1),
               warehouse.replace("key F", "key E", 1), warehouse.replace("L035", "L000"),
               warehouse.replace("L001.L001", "L001.L001?Retry"), warehouse.replace("LogExit: Exiting", "")):
    try:
        validate_boot("L001", broken, False, gantry=True)
    except ValueError:
        continue
    raise AssertionError("Incomplete gantry run accepted")

# Reject missing movement, a slide through scenery or teleporting past the wall.
lanes = hall + "Hunt Wire: active\n"
points = iter(((2160, 2400), (1860, 2400), (2360, 2400), (2660, 2400), (4560, 1200), (4560, 900)))
for event in hall_lane_commands(60).split(","):
    command = event.split(":", 1)[1]
    lanes += f'CSVEvent "Cmd: {command}"\n'
    if command == "BugIt":
        x, y = next(points)
        lanes += f"LogCheatManager: BugItGo {x} {y} 92 0 -90 0\n"
lanes += "LogExit: Exiting"
validate_hall_lanes(lanes, 60)
for broken in (lanes.replace("1860", "2060"), lanes.replace("2660", "2060"), lanes.replace("4560 900", "4600 900"),
               lanes.replace("900 92", "900 0"), lanes.replace("Cmd: Walk", "Cmd: Fly", 1),
               lanes.replace("key A", "key D", 1), lanes.replace("Hunt Wire:", ""), lanes + "?Retry"):
    try:
        validate_hall_lanes(broken, 60)
    except ValueError:
        continue
    raise AssertionError("Invalid hall escape accepted")

# The player must hit a solid barrier, not just visit coordinates beyond it.
walk = started.replace("074", "035") + "\n"
samples = iter((1025, 1156, 1156, 1025, 1353, 2061))
for event in parking_commands().split(","):
    command = event.split(":", 1)[1]
    walk += f'CSVEvent "Cmd: {command}"\n'
    if command == "BugIt":
        walk += f"LogCheatManager: BugItGo 1496.0 {next(samples)} 97.2 -13 45 0\n"
walk += ("LogLoad: LoadMap: /Game/Generated/L003\n"
         "Bringing World /Game/Generated/L003.L003 up for play\nLogExit: Exiting")
validate_boot("L035", walk, False, parking=True)
for broken in (walk.replace("1156", "1364"), walk.replace("1353", "1156"),
               walk.replace("2061", "2970"), walk.replace("97.2 -13", "32.0 -13", 1),
               walk.replace('Cmd: Walk"', 'Cmd: Ghost"', 1), walk.replace("+key F", "+key E", 1),
               walk.replace("Cmd: BugItGo", "Cmd: BugItGo 1234", 1), walk.replace("L003", "L035"),
               walk.replace("up for play", "up for play?Retry", 1), walk.replace("LogExit: Exiting", "")):
    try:
        validate_boot("L035", broken, False, parking=True)
    except ValueError:
        continue
    raise AssertionError("Incomplete parking run accepted")

vent = started.replace("074", "003") + "\n"
samples = iter(((3280, 2688), (3465, 2688), (3465, 2688), (5100, 2130)))
signals = {0: (0, 0, 0., 0.), 386: (1, 0, 0., 0.), 398: (2, 0, .014, .027),
           443: (3, 1, .354, .357), 491: (4, 0, 1., .996)}
commands = dict((int(n), c) for n, c in (e.split(":", 1) for e in exhaust_commands().split(",")))
for frame in sorted(commands.keys() | signals.keys()):
    if frame in commands:
        command = commands[frame]
        vent += f'CSVEvent "Cmd: {command}"\n'
        if command == "BugIt":
            x, y = next(samples)
            vent += f"LogCheatManager: BugItGo {x} {y} 92.15 0 0 0\n"
    if frame in signals:
        state, held, valve, density = signals[frame]
        vent += f"ExhaustCheck state={state} held={held} valve={valve:.3f} steam={density:.3f}\n"
vent += ("LogLoad: LoadMap: /Game/Generated/L069\n"
         "Bringing World /Game/Generated/L069.L069 up for play\nLogExit: Exiting")
validate_boot("L003", vent, False, exhaust=True)
for broken in (vent.replace("state=3 held=1", "state=3 held=0"), vent.replace("state=4", "state=3"),
               vent.replace("steam=0.996", "steam=0.240"), vent.replace("valve=1.000", "valve=0.779"),
               vent.replace("3465 2688 92", "3333 2688 92", 1), vent.replace("5100 2130", "4962 2130"),
               vent.replace("92.15 0 0", "124.0 0 0", 1), vent.replace('Cmd: Walk"', 'Cmd: Fly"', 1),
               vent.replace("Input.+key W", "Input.+key A", 1), vent.replace("L069", "L035"),
               vent.replace("up for play", "up for play?Retry", 1), vent.replace("LogExit: Exiting", "")):
    try:
        validate_boot("L003", broken, False, exhaust=True)
    except ValueError:
        continue
    raise AssertionError("Incomplete exhaust run accepted")
print("Container audit rejected bulk-only data, missing headers, failed loads and wrong startup worlds.")
