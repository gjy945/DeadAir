"""Offline checks for window grouping, exact frame weighting and missing VRAM."""
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "Tools"))
import playtest

header = "level,mode,reason,width,height,screenPct,shadows,gi,reflections,frames,activeSec,fps,low1,p95Ms,p99Ms,worstMs,over50,over100,gameP95Ms,renderP95Ms,gpuP95Ms,localReads,localOver,localPeakMiB,minBudgetMiB,minFreeMiB,adapter\n"
row = 'L006,solo,interval,1920,1080,100,4,4,4,1800,30,60,48,20,24,50,0,0,2,3,14,200,0,3200,3340,139,"Device, X"\n'
short = 'L006,solo,travel,1920,1080,100,4,4,4,200,10,20,14,52,58,108,7,1,2,3,49,60,2,3524,3400,-124,"Device, X"\n'
unknown = row.replace("200,0,3200,3340,139,", "0,,,,,")
with TemporaryDirectory() as folder:
    log = Path(folder) / "run-example.csv"
    log.write_text(header + row + short + unknown.replace("solo", "guest") +
                   unknown.replace("1080", "1200") + row.replace("L006", "L115"), encoding="utf8")
    groups = playtest.read(log)
    assert len(groups) == 4
    text = StringIO()
    with redirect_stdout(text):
        playtest.report(groups)
    display = text.getvalue()
    assert "50.0 FPS" in display and "52.0 ms" in display and "40.0 秒" in display
    assert "-124 MiB" in display and "3524 MiB" in display and display.count("显存无读数") == 2
    assert 'Device, X' in display
    for invalid in ("", header, header + short[:-18], header + row.replace(",1800,", ",0,"),
                    header + row.replace(",30,", ",nan,"), header + unknown.replace("0,,,,,", "0,,3500,,,")):
        log.write_text(invalid, encoding="utf8")
        try:
            playtest.read(log)
        except ValueError:
            pass
        else:
            raise AssertionError("Invalid playtest accepted")
print("Playtest reader: window weighting, distinct settings and modes, budget gaps and incomplete files passed.")
