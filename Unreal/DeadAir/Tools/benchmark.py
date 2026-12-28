"""Collect fixed-camera, native resolution UE samples from one benchmark run."""
from datetime import datetime
from pathlib import Path
import csv
import re
import tempfile


# One view per playable map. Exclude the three look-development test scenes.
CAMERAS = ("Hall", "Warehouse", "Deck", "Gallery", "Drive", "Verge", "Mill",
           "Dusk", "Stalls", "Foyer", "Below", "NightShift")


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
    result = {"level": code, "camera": label, "adapter": adapter[1].strip() if adapter else "",
              "width": width, "height": height, "integrated": settings["integrated"], "frames": frames}
    for name in ("fps", "low1", "median", "p95", "p99", "gpuP95", "textureMiB", "streamingMiB", "poolMiB", "poolOverMiB"):
        value = float(settings[name])
        result[name + ("Ms" if name in ("median", "p95", "p99", "gpuP95") else "")] = "" if value < 0 else value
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
        print("Fixed-camera benchmark", self.csv, flush=True)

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
