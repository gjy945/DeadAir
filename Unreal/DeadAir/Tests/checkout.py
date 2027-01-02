"""Verify a clean UE checkout before merging. No editor or generated assets required."""
from pathlib import Path
import json
import re
import subprocess
import sys
import tempfile

tests = Path(__file__).resolve().parent
project = tests.parent
repo = project.parents[1]


def main():
    desc = json.loads((project / "DeadAir.uproject").read_text(encoding="utf-8-sig"))
    assert desc["EngineAssociation"] == "5.9"
    assert any(m["Name"] == "DeadAir" and m["Type"] == "Runtime" for m in desc["Modules"])
    inputs = (project / "Config/DefaultInput.ini").read_text().splitlines()
    assert "DefaultPlayerInputClass=/Script/EnhancedInput.EnhancedPlayerInput" in inputs
    assert "DefaultInputComponentClass=/Script/EnhancedInput.EnhancedInputComponent" in inputs
    maps = re.findall(r'MapsToCook=\(FilePath="/Game/Generated/(L\d+)"\)',
                      (project / "Config/DefaultGame.ini").read_text())
    assert len(maps) == len(set(maps)) == 30
    for doc in [repo / "README.md", repo / "CREDITS.md", *project.glob("*.md"),
                *(project / "Notices/References").glob("*.md")]:
        for link in re.findall(r"\]\(([^ )]+)\)", doc.read_text(encoding="utf8")):
            if "://" not in link:
                assert (doc.parent / link.split("#")[0]).exists(), (doc, link)
    for name in ("tex/carp.png", "tex/hd/decrepit_wallpaper.jpg", "tex/hd/grey_roof_tiles_02.jpg",
                 "tex/hd/grey_roof_tiles_02-n.jpg", "tex/hd/grey_roof_tiles_02-arm.jpg"):
        assert (project / "SourceAssets" / name).stat().st_size > 0
    suites = sorted(tests.glob("*.cpp"))
    assert suites
    with tempfile.TemporaryDirectory() as temp:
        for suite in suites:
            exe = Path(temp) / suite.stem
            subprocess.run(["g++", "-std=c++20", "-Wall", "-Wextra", "-Werror", suite, "-o", exe], check=True)
            subprocess.run([exe], check=True)
    for name in ("benchmark", "crew_route", "windows_release_check", "cook_audit", "hall_routes", "shared_textures", "play_stats", "launch"):
        subprocess.run([sys.executable, "-B", tests / (name + ".py")], check=True)
    if sys.platform.startswith("linux"):
        subprocess.run([sys.executable, "-B", tests / "player_release_check.py"], check=True)
    print(f"UE checkout verified, {len(maps)} maps and {len(suites)} C++ suites.")


if __name__ == "__main__":
    main()
