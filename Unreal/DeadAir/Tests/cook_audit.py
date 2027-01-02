"""Exercise both UAT's loose output and Unreal's package listing."""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
from io import StringIO
from unittest.mock import patch

project = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project / "Tools"))
from cook_audit import check, required
from staged import inventory, packages, validate_boot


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
print("Container audit rejected bulk-only data, missing headers, failed loads and wrong startup worlds.")
