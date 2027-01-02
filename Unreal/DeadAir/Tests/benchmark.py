"""Exercise the benchmark reader without requiring a GPU or UE installation."""
import csv
import re
from contextlib import redirect_stdout
from io import StringIO
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

project = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(project / "Tools"))
from benchmark import Benchmark, CAMERAS, sample, campaign_views

assert len(CAMERAS) == len(set(CAMERAS))
config=(project/"Config/DefaultGame.ini").read_text(encoding="utf8")
cooked=re.findall(r'^\+MapsToCook=\(FilePath="/Game/Generated/(L\d{3})"\)\s*$',config,re.M)
order=[f"L{int(n):03d}" for n in re.findall(r"^\| Level (\d+) ",(project/"Route.md").read_text(encoding="utf8"),re.M)]
assert len(CAMERAS)==len(cooked) and cooked==order[:len(cooked)]
assert config.count('MapsToCook=(FilePath="/Game/Generated/L')==len(cooked)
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
ride=log.replace("Hall","CityRide").replace("resolution=100","resolution=100 gameP95=3.2 renderP95=4.52 rhiP95=-1")+"""
CitySpan 0 n=23 p95=17.63
CitySpan 1 n=20 p95=18.02
CitySpan 2 n=21 p95=16.51
CityRide steps=64 travel=9070.0 PASS
"""
row=sample("L011","CityRide",ride,*args)
assert row["gameP95Ms"]==3.2 and row["renderP95Ms"]==4.52 and row["rhiP95Ms"]==""
assert row["towersP95Ms"]==18.02 and row["terminalP95Ms"]==16.51
for bad in (ride.replace("n=20","n=19"),ride.replace("PASS","FAIL"),ride.replace("9070.0","0.0"),
            ride.replace("CitySpan 2","CitySpan 1"),ride.replace("steps=64","steps=63"),ride.split("CitySpan")[0]):
    try: sample("L011","CityRide",bad,*args)
    except ValueError: continue
    raise AssertionError("Incomplete trip accepted")
cart=ride.replace("CityRide","CartRun").replace("CitySpan","CartSpan").replace("9070.0","4790.0")
assert sample("L002","CartRun",cart,*args)["terminalP95Ms"]==16.51
for bad in (cart.replace("n=23","n=0"),cart.replace("PASS","FAIL"),cart.replace("4790.0","9070.0"),
            cart.replace("CartSpan 1","CitySpan 1"),cart.replace("steps=64","steps=62")):
    try: sample("L002","CartRun",bad,*args)
    except ValueError: continue
    raise AssertionError("Incomplete inspection trolley trip accepted")
steps=ride.replace("CityRide","StepRide").replace("CitySpan","StepSpan").replace("9070.0","1240.0")
assert sample("L036","StepRide",steps,*args)["terminalP95Ms"]==16.51
for bad in (steps.replace("n=23","n=21"),steps.replace("PASS","FAIL"),steps.replace("1240.0","0.0"),
            steps.replace("StepSpan 1","StepSpan 2"),steps.replace("steps=64","steps=63")):
    try: sample("L036","StepRide",bad,*args)
    except ValueError: continue
    raise AssertionError("Incomplete escalator travel accepted")
coast=ride.replace("CityRide","CoastRun").replace("CitySpan","CoastSpan").replace("9070.0","31552.8")
assert sample("L048","CoastRun",coast,*args)["towersP95Ms"]==18.02
for bad in (coast.replace("PASS","FAIL"),coast.replace("31552.8","3155.2"),
            coast.replace("CoastSpan 1","CoastSpan 2"),coast.replace("steps=64","steps=63")):
    try: sample("L048","CoastRun",bad,*args)
    except ValueError: continue
    raise AssertionError("Incomplete pilot run accepted")
road=ride.replace("CityRide","RoadRun").replace("CitySpan","RoadSpan").replace("9070.0","12121.3")
assert sample("L069","RoadRun",road,*args)["terminalP95Ms"]==16.51
for bad in (road.replace("travel=12121.3","travel=12120.9"),road.replace("RoadSpan 2","OtherSpan 2"),
            road.replace("PASS","FAIL"),road.replace("steps=64","steps=62")):
    try: sample("L069","RoadRun",bad,*args)
    except ValueError: continue
    raise AssertionError("Incomplete rain run accepted")
wake=ride.replace("CityRide","WakeRun").replace("CitySpan","WakeSpan").replace("9070.0","900.0")
wake+="\nWakeRun contacts=8 uploads=64\n"
assert sample("L037","WakeRun",wake,*args)["terminalP95Ms"]==16.51
for bad in (wake.replace("uploads=64","uploads=0"),wake.replace("contacts=8","contacts=7"),
            wake.replace("WakeSpan 2","OtherSpan 2"),wake.replace("travel=900.0","travel=821.9")):
    try: sample("L037","WakeRun",bad,*args)
    except ValueError: continue
    raise AssertionError("Incomplete water run accepted")
assert row["localPeakMiB"]=="" and row["localLeastFreeMiB"]==""
dxgi="VideoBudget Hall reads=14 over=2 usedPeakMiB=3503.20 minBudgetMiB=3200.00 leastFreeMiB=-66.00\n"
dx=sample("L000","Hall",log+dxgi+"FilmAdapter Graphics 4GB\n",*args)
assert dx["adapter"]=="Graphics 4GB"
assert dx["localReads"]==14 and dx["localOverBudgetReads"]==2 and dx["localLeastFreeMiB"]==-66.
assert dx["localPeakMiB"]==3503.2 and dx["localMinBudgetMiB"]==3200.
for bad in (log+dxgi*2,log+dxgi.replace("over=2","over=15"),log+dxgi.replace("over=2","over=0"),
            log.replace("integrated=0","integrated=1")+dxgi,log+dxgi.replace("reads=14","reads=0")):
    try: sample("L000","Hall",bad,*args)
    except ValueError: continue
    raise AssertionError("Invalid DXGI sampling accepted")
with TemporaryDirectory() as temp, redirect_stdout(StringIO()):
    plan=campaign_views(cooked)
    suite=Benchmark(Path(temp))
    for level, name in plan[:len(cooked)]:
        record=log.replace("Hall",name)
        if name=="Hall":
            record+=dxgi
        if name=="ReturnWave":
            record=record.replace("p95=17.02","p95=19.17").replace("low1=48.51","low1=27.34")
        suite.add(level,name,record,*args)
    for malformed in (plan,plan[:30][::-1]):
        try: suite.finish(malformed)
        except ValueError: pass
        else: raise AssertionError("Partial or reordered run received a summary")
        assert not (suite.folder/"overview.txt").exists()
    for (level, name), record in zip(plan[len(cooked):], (ride,cart,steps,coast,road,wake), strict=True):
        suite.add(level,name,record,*args)
    summary=suite.finish(plan).read_text(encoding="utf-8-sig")
    assert "固定机位 30 个，移动路线 6 条" in summary and "Level 6 / ReturnWave    19.17 ms" in summary
    assert "27.34 FPS" in summary and "Level 11 / CityRide" in summary
    assert "1/36" in summary and "-66.0 MiB" in summary and "部分机位缺少 DXGI" in summary
    suite=Benchmark(Path(temp))
    suite.add("L000","Hall",log.replace("integrated=0","integrated=1"),*args)
    assert "集成显卡" in suite.finish(plan[:1]).read_text(encoding="utf-8-sig")
    suite.add("L001","Warehouse",log.replace("Hall","Warehouse"),*args)
    try: suite.finish(plan[:2])
    except ValueError: pass
    else: raise AssertionError("Mixed adapters received a summary")

# A reserved GPUScene range and shutdown dumps are not resident heap totals.
from residency import measurements
settings = ("ViewDistance AntiAliasing Shadow GlobalIllumination Reflection "
            "PostProcess Texture Effects Foliage Shading").split()
frame = """LogWorld: Bringing World /Game/Generated/L000.L000 up for play
Allocated 39 physical pages out of 1024
Dropped res levels: 1
Name: GPUScene.PrimitiveData - Type: Buffer - Size: 2048.0 MB - Flags: Resident | Reserved
Non-Transient: 10122.00 MB
Cmd: r.Vulkan.DumpMemory
LogVulkanRHI: Display: Heap 0, 2 allocations
LogVulkanRHI: Display:     memory types
LogVulkanRHI: Display:     Total Allocated 98.00 MB, Peak 124.00 MB
LogVulkanRHI: Display: Heap 1, 40 allocations
LogVulkanRHI: Display:     Total Allocated 2525.38 MB, Peak 2650.00 MB
Allocated 42 physical pages out of 1024
Dropped res levels: 0
LogExit: Preparing to exit
LogVulkanRHI: Display: Heap 0, 1 allocations
LogVulkanRHI: Display:     Total Allocated 1.00 MB, Peak 124.00 MB
LogExit: Exiting
"""
frame = "".join(f"Section [{key}Quality@Cine]\n" for key in settings) + frame
assert measurements(frame, "L000") == dict(level="L000", pages23=39, pages49=42,
                                           dropped23=1, dropped49=0, heap0MiB=98., heap1MiB=2525.38)
for old, new in [("L000", "L004"), ("1024", "576"), ("ShadowQuality@Cine", "ShadowQuality@3"),
                 ("GPUScene.PrimitiveData", "FParticleStatePosition"), ("Heap 1,", "Heap 0,"),
                 ("Dropped res levels: 0", ""), ("LogExit: Exiting", "")]:
    try:
        measurements(frame.replace(old, new), "L000")
    except ValueError:
        continue
    raise AssertionError(f"Invalid capture accepted after changing {old}")
print("Benchmark, resource captures and rejected input cases passed.")
