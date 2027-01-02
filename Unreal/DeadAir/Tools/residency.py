"""Check packaged Linux Vulkan at the chapter entrances without using a player's profile.

The fixed simulation clock makes image captures reproducible. These figures are
per-heap allocator diagnostics, not frame rates or measured dedicated VRAM.
"""
from pathlib import Path
import argparse
import csv
import re
import struct
import subprocess


PROJECT = Path(__file__).resolve().parents[1]
COMMANDS = ("23:r.LumenScene.DumpStats 1,36:Shot,43:rhi.DumpResourceMemory,"
            "46:r.Vulkan.DumpMemory,49:r.LumenScene.DumpStats 1")


def capture(binary, folder, code):
    directory = folder / code
    directory.mkdir(parents=True, exist_ok=False)
    with (directory / "console.txt").open("wb") as console:
        subprocess.run([binary, "/Game/Generated/" + code, "-deterministic", "-fps=60",
                        "-RenderOffscreen", "-windowed", "-ResX=1600", "-ResY=900", "-ForceRes",
                        "-notraceserver", "-nosplash", "-NoScreenMessages", "-nocrashreports",
                        "-unattended", "-stdout", "-NoAnalytics", "-NoSound", f"-userdir={directory}",
                        f"-abslog={directory / 'play.log'}", "-csvNoCompression", "-csvGpuStats",
                        "-ExecCmds=CsvProfile FRAMES=56", "-ExitAfterCsvProfiling",
                        "-csvExecCmds=" + COMMANDS, "-Seconds=50"],
                       stdout=console, stderr=subprocess.STDOUT, check=True, timeout=500)


def measurements(text, code):
    def require(ok, what):
        if not ok:
            raise ValueError(f"{code}: {what}")

    worlds = re.findall(r"LogWorld: Bringing World /Game/Generated/(L\d+)\.", text)
    require(worlds == [code] and "LogExit: Exiting" in text and "Error:" not in text, "unexpected run")
    for setting in ("ViewDistance", "AntiAliasing", "Shadow", "GlobalIllumination",
                    "Reflection", "PostProcess", "Texture", "Effects", "Foliage", "Shading"):
        values = re.findall(r"Section \[" + setting + r"Quality@(\w+)\]", text)
        require(values and values[-1] == "Cine", setting + " is not cinematic")
    pages = re.findall(r"Allocated (\d+) physical pages out of (\d+)", text)
    drops = re.findall(r"Dropped res levels: (\d+)", text)
    require(len(pages) == len(drops) == 2, "expected two Lumen snapshots")
    require(all(limit == "1024" for _, limit in pages), "surface cache capacity changed")
    # UE also dumps heaps at shutdown. Pick the first dump only. Never sum
    # their separate peaks, transient RHI aliases, or reserved GPUScene sizes.
    before_exit = text.split("LogExit: Preparing to exit")[0]
    heaps = re.findall(r"LogVulkanRHI: Display:\s+Heap (\d+), \d+ allocations?", before_exit)
    allocated = re.findall(r"LogVulkanRHI: Display:\s+Total Allocated ([\d.]+) MB, Peak", before_exit)
    require(heaps == ["0", "1"] and len(allocated) == 2, "unexpected Vulkan heap layout")
    require("r.Vulkan.DumpMemory" in before_exit and "Non-Transient:" in before_exit, "missing resource dump")
    require(not re.search(r"Name: (FParticleStatePosition|PhysicsField_ClipmapBuffer) - Type:", text),
            "large unused effects allocation returned")
    return dict(level=code, pages23=int(pages[0][0]), pages49=int(pages[1][0]),
                dropped23=int(drops[0]), dropped49=int(drops[1]),
                heap0MiB=float(allocated[0]), heap1MiB=float(allocated[1]))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path, help="new capture directory or existing logs")
    cli.add_argument("--game", type=Path, help="capture using the staged DeadAir/Binaries/Linux/DeadAir")
    opt = cli.parse_args()
    folder = opt.folder.resolve()
    levels = re.findall(r'MapsToCook=\(FilePath="/Game/Generated/(L\d+)"\)',
                        (PROJECT / "Config/DefaultGame.ini").read_text())
    rows = []
    for code in levels:
        if opt.game:
            capture(opt.game.resolve(), folder, code)
        directory = folder / code
        shots = list((directory / "Saved/Screenshots/Linux").glob("ScreenShot*.png"))
        if len(shots) != 1:
            raise ValueError(f"{code}: expected a single screenshot")
        with shots[0].open("rb") as stream:
            header = stream.read(24)
        if header[:8] != b"\x89PNG\r\n\x1a\n" or header[16:] != struct.pack(">II", 1600, 900):
            raise ValueError(f"{code}: incorrect screenshot resolution")
        row = measurements((directory / "play.log").read_text(encoding="utf-8-sig"), code)
        rows.append(row)
        print(code, row["pages49"], "pages,", row["dropped49"], "late drops", flush=True)
    with (folder / "residency.csv").open("w", newline="", encoding="utf8") as out:
        table = csv.DictWriter(out, fieldnames=list(rows[0]), lineterminator="\n")
        table.writeheader()
        table.writerows(rows)
    if any(r["dropped49"] for r in rows):
        raise SystemExit("Lumen dropped detail at the last sample. Review the affected maps.")


if __name__ == "__main__":
    main()
