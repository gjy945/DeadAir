"""Collect native-resolution fixed views and moving benchmark routes."""
from datetime import datetime
from pathlib import Path
import csv
import re
import tempfile


# One view per playable map. Exclude the three look-development test scenes.
CAMERAS = ("Hall", "Warehouse", "Deck", "Gallery", "Drive", "Verge", "Mill",
           "Dusk", "Stalls", "Foyer", "Below", "NightShift", "RoadIsland", "LowArch", "GantryView", "Reception", "ClaimHall", "RoseCamp", "TreeLine", "StillAir", "AtriumRain", "SaltGlass", "SignalHill", "Wreck", "SlateSpan", "PollenDock", "SilverPrint", "KickOff", "IndexHall")


def sample(code, label, log, width, height, frames):
    captures = re.findall(r"FilmMeasure " + re.escape(label) + r" (\d+)x(\d+) (.+)", log)
    if len(captures) != 1:
        raise ValueError(f"{label} requires a single completed sample")
    w, h, values = captures[0]
    settings = dict(re.findall(r"(\w+)=(-?[\d.]+)", values))
    if (int(w), int(h)) != (width, height) or f'Tracing Screenshot "{label}" taken with size: {width} x {height}' not in log:
        raise ValueError(f"{label} ran at an unexpected viewport size")
    for key, expected in (("n", frames), ("resolution", 100), ("GI", 1), ("reflection", 1),
                          ("fog", 1), ("shadow", 4), ("LumenCapable", 1)):
        if settings.get(key) != str(expected):
            raise ValueError(f"{label} expected {key}={expected}, got {settings.get(key)}")
    adapter = re.search(r"LogRHI:\s+Name:\s*(.+)", log)
    adapter = re.search(r"FilmAdapter (.+)", log) or adapter
    result = {"level": code, "camera": label, "adapter": adapter[1].strip() if adapter else "",
              "width": width, "height": height, "integrated": settings["integrated"], "frames": frames}
    for name in ("fps", "low1", "median", "p95", "p99", "gpuP95", "textureMiB", "streamingMiB", "poolMiB", "poolOverMiB"):
        value = float(settings[name])
        result[name + ("Ms" if name in ("median", "p95", "p99", "gpuP95") else "")] = "" if value < 0 else value
    for key in ("gameP95","renderP95","rhiP95"):
        value=float(settings.get(key,"-1"))
        result[key+"Ms"]="" if value<0 else value
    stages=("departureP95Ms","towersP95Ms","terminalP95Ms")
    result.update(dict.fromkeys(stages,""))
    routes={"CityRide":("L011","CitySpan","9070.0"),"CartRun":("L002","CartSpan","4790.0"),
            "StepRide":("L036","StepSpan","1240.0"),"CoastRun":("L048","CoastSpan","31552.8")}
    if label in routes:
        level,tag,distance=routes[label]
        spans=re.findall(tag+r" (\d+) n=(\d+) p95=([.\d]+)",log)
        travel=re.findall(label+r" steps=(\d+) travel=([.\d]+) (\w+)",log)
        if (code!=level or frames<32 or travel!=[(str(frames),distance,"PASS")] or
            [item[0] for item in spans]!=["0","1","2"] or sum(int(item[1]) for item in spans)!=frames or
            any(int(n)<1 or float(p)<=0 for _,n,p in spans)):
            raise ValueError("Incomplete moving benchmark "+label)
        for key,(_,_,p95) in zip(stages,spans):
            result[key]=float(p95)
    # DXGI figures are per-process and are optional on other RHIs. A negative
    # headroom value is meaningful, unlike the unavailable GPU timer sentinel.
    columns=("localReads","localOverBudgetReads","localPeakMiB","localMinBudgetMiB","localLeastFreeMiB")
    result.update(dict.fromkeys(columns,""))
    memory=re.findall(r"VideoBudget "+re.escape(label)+r" (.+)",log)
    if memory:
        match=re.fullmatch(r"reads=(\d+) over=(\d+) usedPeakMiB=([\d.]+) minBudgetMiB=([\d.]+) leastFreeMiB=(-?[\d.]+)",memory[0].strip())
        if len(memory)!=1 or not match or result["integrated"]!="0":
            raise ValueError(f"Ambiguous DXGI report for {label}")
        reads,over=map(int,match.groups()[:2])
        peak,budget,free=map(float,match.groups()[2:])
        if not reads or reads>frames+1 or over>reads or budget<=0 or (free<0 and not over) or (free>0 and over):
            raise ValueError(f"Invalid DXGI values for {label}")
        result.update(zip(columns,(reads,over,peak,budget,free)))
    # This is an allocator diagnostic, never a dedicated VRAM measurement.
    peaks = re.findall(r"LogVulkanRHI:.*Total Allocated .*?Peak ([0-9.]+) MB", log)
    result["vulkanAllocatorPeakMB"] = max(map(float, peaks), default="")
    return result


class Benchmark:
    def __init__(self, saved):
        parent = saved / "Benchmarks"
        parent.mkdir(parents=True, exist_ok=True)
        self.folder = Path(tempfile.mkdtemp(prefix=datetime.now().strftime("%Y%m%d-%H%M%S-"), dir=parent))
        self.csv = self.folder / "frames.csv"
        print("UE benchmark", self.csv, flush=True)

    def add(self, code, label, log, width, height, frames):
        row = sample(code, label, log, width, height, frames)
        # Keep completed chapters if a later capture fails. Do not mix
        # historical Still-*.log files with the current device or settings.
        first = not self.csv.exists()
        with self.csv.open("a", encoding="utf-8-sig", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=row)
            if first:
                writer.writeheader()
            writer.writerow(row)
        print(f"{code}  {label}  {row['fps']} FPS  1% low {row['low1']}  P95 {row['p95Ms']} ms", flush=True)
