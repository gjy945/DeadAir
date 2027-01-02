"""Offline release test. Fake URL transport, real extraction and SHA-256."""
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "Tools"))
import player_release as release


def rejected(call):
    try:
        call()
    except (ValueError, FileExistsError, FileNotFoundError):
        return
    raise AssertionError("unsafe or incomplete input was accepted")


with tempfile.TemporaryDirectory(prefix="player check ") as tmp:
    root = Path(tmp)
    stage = root / "stage"
    files = {"DeadAir.sh": b"#!/bin/sh\nexit 0\n",
             "DeadAir/Binaries/Linux/DeadAir": b"\x7fELF\x02" + os.urandom(5000),
             "Engine/lib.so": b"runtime", "DeadAir/Saved/SaveGame.sav": b"private",
             "DeadAir/Binaries/Linux/DeadAir.debug": b"symbols"}
    for name, content in files.items():
        source = stage / name
        source.parent.mkdir(parents=True, exist_ok=True)
        source.write_bytes(content)
        source.chmod(0o755)
    manifest = stage / "Manifest_NonUFSFiles_Linux.txt"
    listing = "".join(f"{name}\tdate\n" for name in files)
    manifest.write_text(listing)
    (stage / "NOTICES.txt").write_bytes(b"engine runtime notice")
    paks = stage / "DeadAir/Content/Paks"
    paks.mkdir(parents=True)
    for ext in ("utoc", "pak"):
        (paks / ("DeadAir." + ext)).write_bytes(b"sample")
    rejected(lambda: list(release.payload(stage)))
    (paks / "DeadAir.ucas").write_bytes(os.urandom(5000))
    manifest.write_text(listing + "Engine/../../private\n")
    rejected(lambda: list(release.payload(stage)))
    manifest.write_text(listing)
    archive = release.linux_archive(stage, root / "out")
    with tarfile.open(archive) as tar:
        assert tar.getmember("DeadAir/DeadAir.sh").mode == 0o755
        assert "DeadAir/Notices/CREDITS.md" in tar.getnames()
        assert tar.extractfile("DeadAir/NOTICES.txt").read() == b"engine runtime notice"
        assert "DeadAir/Notices/Unreal/DeadAir/Notices/Engine-Runtime.txt" in tar.getnames()
        assert not any("SaveGame" in n or ".debug" in n for n in tar.getnames())
    parts = root / "volumes"
    rejected(lambda: release.split(archive, parts, "tag&injection"))
    checks = release.split(archive, parts, "test", 8192)
    rejected(lambda: release.split(archive, parts, "test"))
    assert len(checks) >= 2
    assert b"".join((parts / n).read_bytes() for n, _, _ in checks) == archive.read_bytes()
    local = root / "another folder"
    local.mkdir()
    script = local / "Download-Linux.sh"
    script.write_text((parts / script.name).read_text().replace(release.URL + "/test", parts.as_uri()))
    first = checks[0][0]
    (local / first).write_bytes(b"damaged")
    assert subprocess.run(["sh", script], capture_output=True).returncode != 0
    assert not (local / "DeadAir").exists()
    (local / first).unlink()
    (local / (first + ".part")).write_bytes((parts / first).read_bytes()[:17])
    run = subprocess.run(["sh", script], capture_output=True)
    assert run.returncode == 0, run.stderr
    assert release.digest(local / archive.name) == release.digest(archive)
    assert os.access(local / "DeadAir/DeadAir.sh", os.X_OK)
    assert subprocess.run(["sh", script], capture_output=True).returncode != 0
    win = root / release.ARCHIVES["Windows"]
    win.write_bytes(os.urandom(2000))
    release.split(win, root / "win", "tag-1", 1000)
    batch = (root / "win/Download-Windows.cmd").read_bytes()
    assert batch.count(b"call :fetch ") == 2 and b"@FULL@" not in batch
    assert b".zip.001+DeadAir-Windows-x64.zip.002" in batch and b"\r\n" in batch
    assert release.digest(win).encode() in batch
    assert b"if not defined HTTPS_PROXY" in batch and b"GetSystemWebProxy" in batch
print("Player release archive, split, checksums, corrupt volumes, resume and extraction passed.")
