"""Exercise the actual packer with a throwaway signing key and a synthetic Windows stage."""
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from unittest.mock import patch
import zipfile

from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

TOOLS = Path(__file__).resolve().parents[1] / "Tools"
sys.path.insert(0, str(TOOLS))
import player_release
import release_updates as updates
import windows_release


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def fixtures(home, key_dir, bootstrap=b"MZ bootstrap", real_launcher=False):
    secret = Ed25519PrivateKey.generate()
    key = key_dir / "test.key"
    with key.open("xb") as fp:
        key.chmod(0o600)
        fp.write(secret.private_bytes_raw())
    source = home / "source"
    shutil.copytree(updates.SRC, source)
    (source / "channel.pub").write_bytes(base64.b64encode(secret.public_key().public_bytes_raw()))
    stage = home / "stage"
    write(stage / "DeadAir.exe", bootstrap)
    write(stage / "DeadAir/Content/Paks/example.pak", b"test")
    write(stage / "DeadAir/Content/Paks/example.utoc", b"test")
    write(stage / "Engine/Extras/Redist/en-us/vc_redist.x64.exe", b"MZ runtime")
    write(stage / "DeadAir/Saved/ignored", b"do not ship")
    for n in (1, 2, 3):
        dest = home / str(n)
        extras = dest / "Windows"
        write(stage / "DeadAir/Binaries/Win64/DeadAir.exe", b"MZ game" if n != 3 else b"MZ new game")
        write(stage / "DeadAir/Content/Paks/example.ucas", b"x" * (3 * updates.BLOCK) + bytes([n]))
        for file in ("Notices/CREDITS.md", "Playtest.cmd", "Playtest-Reports.cmd"):
            write(extras / file, b"test")
        write(extras / "Notices/change.txt", str(n).encode())
        write(extras / ("Notices/old.txt" if n == 1 else "Notices/new.txt"), b"change")
        pub = updates.Publisher(key, n, f"test-{n}", f"5.9  ·  试玩版 0{n}",
                                "试玩版更新说明\n\n加入局域网房间前，先和房主核对版本。"
                                "\n\n按 Esc 打开菜单，可以调整画质、键位和语音。\n\n"
                                "下载中断后，可以在游戏文件夹打开「检查更新」继续下载。", source)
        archive = windows_release.player_zip(stage, extras, update=pub)
        with zipfile.ZipFile(archive) as package:
            assert package.read("DeadAir/DeadAir-UE.exe") == bootstrap
            assert package.read("DeadAir/DeadAir.exe") == package.read("DeadAir/检查更新.exe")
            direct = package.read("DeadAir/Start-4GB.cmd")
            check = package.read("DeadAir/Check-4GB.cmd")
            assert b'--da-check -dx11' in check
            assert direct.split(b"-dx11 ", 1)[1].splitlines()[0] == check.split(b"-dx11 ", 1)[1].splitlines()[0]
            assert not any("Saved" in name for name in package.namelist())
            if n == 1:
                package.extractall(home / "base")
            manifest = package.read(updates.RECORD)
        if n == 2:
            patch = dest / "delta.zip"
            pub.patch_archive(home / "1" / updates.ARCHIVE, archive, patch)
            with zipfile.ZipFile(patch) as package:
                assert package.read(updates.RECORD) == manifest
                assert "DeadAir/Notices/new.txt" in package.namelist()
                assert "DeadAir/DeadAir-UE.exe" not in package.namelist()
        if n == 3:
            # Ensure a changed game image is streamed into the patch and verified.
            patch_path = dest / "game-patch.zip"
            pub.patch_archive(home / "2" / updates.ARCHIVE, archive, patch_path)
            with zipfile.ZipFile(patch_path) as package:
                assert package.read("DeadAir/DeadAir/Binaries/Win64/DeadAir.exe") == b"MZ new game"
                assert package.read(updates.RECORD) == manifest
        parts = dest / "parts"
        checks = player_release.split(archive, parts, pub.version["Tag"], 10 * updates.BLOCK // 8)
        assert len(checks) >= 3
        index = pub.publish_index(archive, parts, checks)
        outer = json.loads(index.read_bytes())
        data = base64.b64decode(outer["Data"])
        secret.public_key().verify(base64.b64decode(outer["Signature"]), data)
        assert json.loads(data)["CatalogSHA256"] == hashlib.sha256(manifest).hexdigest()
        if n == 3 and not real_launcher:
            with (parts / checks[0][0]).open("r+b") as corrupt:
                corrupt.write(b"no")
            try:
                pub.publish_index(archive, parts, checks)
            except ValueError as exc:
                assert "分卷校验失败" in str(exc)
            else:
                raise AssertionError("Damaged ZIP part accepted")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        home = Path(tmp)
        with patch.object(updates, "build_launcher", lambda dst, src: write(dst, b"MZ updater")):
            fixtures(home, home)
        env = dict(os.environ, DA_TEST_DIR=tmp, GOPROXY="off", GOWORK="off", GOTOOLCHAIN="local")
        subprocess.run(["go", "test", "-count=1", "-v", "./..."], env=env, cwd=updates.SRC, check=True)
        print("PASS Windows package, signed index and player updates")
