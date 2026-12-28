"""Exercise the benchmark reader without requiring a GPU or UE installation."""
import csv
from contextlib import redirect_stdout
from io import StringIO
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

project = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project / "Tools"))
from benchmark import Benchmark, CAMERAS, sample

assert len(CAMERAS) == len(set(CAMERAS))
level_count = (project / "Config/DefaultGame.ini").read_text().count('MapsToCook=(FilePath="/Game/Generated/L')
assert len(CAMERAS) == level_count
log = """LogRHI:             Name: Test adapter
LogTemp: Display: FilmMeasure Hall 1600x900 n=64 fps=60.81 median=16.16 p95=17.02 p99=20.61 gpuP95=-1.00 textureMiB=1820.21 low1=48.51 streamingMiB=320.12 poolMiB=3000.00 poolOverMiB=0.00 integrated=0 LumenCapable=1 GI=1 reflection=1 fog=1 shadow=4 resolution=100
LogCore: Display: Tracing Screenshot "Hall" taken with size: 1600 x 900
"""
args = (1600, 900, 64)
for invalid in (log + log, log.replace("resolution=100", "resolution=70"), log.replace("n=64", "n=1"),
                log.replace("GI=1", "GI=0"), log.replace("1600 x 900", "800 x 450"),
                log.replace("reflection=1", "reflection=0"), log.replace("shadow=4", "shadow=1")):
    try:
        sample("L000", "Hall", invalid, *args)
    except ValueError:
        continue
    raise AssertionError("Rejected settings were accepted")
with TemporaryDirectory() as temp, redirect_stdout(StringIO()):
    suite = Benchmark(Path(temp))
    suite.add("L000", "Hall", log, *args)
    suite.add("L001", "Warehouse", log.replace("Hall", "Warehouse").replace("integrated=0", "integrated=1")
              + "LogVulkanRHI: Total Allocated 111 MB, Peak 222.2 MB\n", *args)
    with suite.csv.open(encoding="utf-8-sig", newline="") as f:
        a, b = csv.DictReader(f)
    assert a["adapter"] == "Test adapter" and a["level"] == "L000" and a["low1"] == "48.51"
    assert a["gpuP95Ms"] == a["vulkanAllocatorPeakMB"] == ""
    assert b["integrated"] == "1" and b["vulkanAllocatorPeakMB"] == "222.2"
print("Benchmark reader and rejected capture cases passed.")
