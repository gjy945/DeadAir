"""Extract original CC0 material channels without re-encoding the JPEGs."""
import hashlib
import json
import pathlib
import subprocess
import zipfile

root = pathlib.Path(__file__).resolve().parent.parent
cache = root / ".work" / "strata"
dest = root / "public" / "tex" / "trim"
cache.mkdir(parents=True, exist_ok=True)
dest.mkdir(parents=True, exist_ok=True)
assets = {"Metal032": 13036124, "Plastic018B": 27783936, "Carpet015": 33027895,
          "OfficeCeiling001": 104920455, "Carpet016": 31205527}
sources = {}
for asset, size in assets.items():
    archive = cache / (asset + ".zip")
    key = asset + ("_4K-JPG" if asset == "OfficeCeiling001" else "_2K-JPG")
    url = "https://ambientcg.com/get?file=" + key + ".zip"
    if not archive.exists() or archive.stat().st_size != size:
        subprocess.run(["curl", "-fsSL", "--retry", "3", "-C", "-", url, "-o", str(archive)], check=True)
    if archive.stat().st_size != size:
        raise ValueError("Incomplete download: " + asset)
    files = {}
    with zipfile.ZipFile(archive) as pack:
        for channel in ["Color", "NormalGL", "Roughness"] + (["Displacement"] if asset.startswith(("Carpet", "OfficeCeiling")) else []):
            file = key + "_" + channel + ".jpg"
            data = pack.read(file)
            (dest / file).write_bytes(data)
            files[file] = hashlib.sha256(data).hexdigest()
    sources[asset] = dict(source="https://ambientcg.com/a/" + asset, creator="ambientCG / Lennart Demes",
                          license="CC0-1.0", archive=url, files=files)
for no, size in [(6, 10281771), (10, 5416351)]:
    asset = "Wallpaper" + str(no)
    archive = cache / f"paper{no}hq.zip"
    page = f"https://www.sharetextures.com/textures/wall/wallpaper-{no}"
    url = f"https://files.sharetextures.com/file/Share-Textures/wallpaper_{no}-2K.zip"
    if not archive.exists() or archive.stat().st_size != size:
        subprocess.run(["curl", "-fsSL", "--retry", "3", "-C", "-", "-e", page, url, "-o", str(archive)], check=True)
    if archive.stat().st_size != size:
        raise ValueError("Incomplete download: " + asset)
    files = {}
    with zipfile.ZipFile(archive) as pack:
        for channel in ["diffuse", "normal", "displacement", "specular"]:
            entry, = [f for f in pack.namelist() if f.endswith("-" + channel + ".jpg")]
            data = pack.read(entry)
            file = f"{asset}_2K-JPG_{channel}.jpg"
            (dest / file).write_bytes(data)
            files[file] = hashlib.sha256(data).hexdigest()
    sources[asset] = dict(source=page, creator="ShareTextures / M.Tolga Arslan", license="CC0-1.0",
                          archive=url, files=files)
(dest / "sources.json").write_text(json.dumps(sources, indent=2) + "\n")
