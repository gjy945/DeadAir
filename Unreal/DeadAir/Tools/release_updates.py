"""Build signed Windows releases. The private signing key stays outside the checkout."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "Tools/Updater"
CHANNEL = "gjy945/DeadAir/windows-x64/ue59/v1"
BLOCK = 8 * 1024**2
RECORD = "DeadAir/DeadAir.update"
ASSET = "Update-Windows.json"
ARCHIVE = "DeadAir-Windows-x64.zip"


def scan(stream, blocks):
    digest = hashlib.sha256()
    chunks = []
    size = 0
    while chunk := stream.read(BLOCK):
        size += len(chunk)
        digest.update(chunk)
        if blocks:
            chunks.append(hashlib.sha256(chunk).hexdigest())
    return size, digest.hexdigest(), chunks


def build_launcher(destination, source=SRC, *, patch=None):
    """Build away from the checkout. Embed the game's icon in the Windows PE."""
    windres = os.getenv("WINDRES") or shutil.which("llvm-windres") or shutil.which("x86_64-w64-mingw32-windres")
    llvm_rc = shutil.which("llvm-rc") and shutil.which("llvm-cvtres")
    if not (windres or llvm_rc) or not shutil.which("go"):
        raise RuntimeError("制作带更新器的发行包需要 Go 1.25+ 和 LLVM 资源工具。")
    with tempfile.TemporaryDirectory() as writable:
        folder = Path(writable) / "Updater"
        shutil.copytree(source, folder)
        shutil.copy2(ROOT / "Build/Windows/Application.ico", folder)
        env = dict(os.environ, GOOS="windows", GOARCH="amd64", CGO_ENABLED="0",
                   GOWORK="off", GOPROXY="off", GOTOOLCHAIN="local")
        (folder / "app.rc").write_text('101 ICON "Application.ico"\n', encoding="ascii")
        if llvm_rc:
            subprocess.run(["llvm-rc", "/no-preprocess", "/fo", "app.res", "app.rc"], cwd=folder, check=True)
            subprocess.run(["llvm-cvtres", "/machine:x64", "/out:app_windows_amd64.syso", "app.res"],
                           cwd=folder, check=True)
        else:
            subprocess.run([windres, "-i", "app.rc", "-O", "coff", "-o", "app_windows_amd64.syso"],
                           cwd=folder, check=True, env=env)
        tags = []
        if patch is not None:
            shutil.copyfile(patch, folder / "patch.zip")
            tags = ["-tags=offlinepatch"]
        subprocess.run(["go", "build", *tags, "-buildvcs=false", "-trimpath", "-ldflags=-s -w -H=windowsgui",
                        "-o", str(destination.resolve()), "."], cwd=folder, check=True, env=env)


def encode(data):
    return json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()


class Publisher:
    def __init__(self, key, serial, tag, label, notes, source=SRC):
        from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
        if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,126}", tag) or not 0 < serial < 2**63:
            raise ValueError("发行版本号无效")
        if not 0 < len(label.encode()) <= 100 or not 0 < len(notes.encode()) <= 32000:
            raise ValueError("请检查版本名称和公告长度")
        if key.resolve().is_relative_to(ROOT.parents[1]) or key.is_symlink():
            raise ValueError("签名私钥必须保存在仓库之外")
        if os.name != "nt" and key.stat().st_mode & 0o077:
            raise ValueError("签名私钥仅允许所有者读写")
        self.key = Ed25519PrivateKey.from_private_bytes(key.read_bytes())
        if self.key.public_key().public_bytes_raw() != base64.b64decode((source / "channel.pub").read_text().strip(), validate=True):
            raise ValueError("私钥和玩家程序内置的公钥不一致")
        self.source = source
        self.version = dict(Channel=CHANNEL, Serial=serial, Tag=tag, Label=label, Notes=notes)

    def sign(self, record):
        plain = encode(record)
        return encode({"Data": base64.b64encode(plain).decode(),
                       "Signature": base64.b64encode(self.key.sign(plain)).decode()})

    def launchers(self, folder):
        launch = folder / "DeadAir.exe"
        build_launcher(launch, self.source)
        return [(launch, "DeadAir.exe"), (launch, "检查更新.exe"),
                (self.source / "Go-LICENSE.txt", "Notices/Updater/Go-LICENSE.txt")]

    def seal(self, bundle):
        files = []
        used = set()
        for info in bundle.infolist():
            name = info.filename.removeprefix("DeadAir/")
            if (not info.filename.startswith("DeadAir/") or name.lower() in used or not name or
                    "\\" in name or ":" in name or any(p.lower() in ("", ".", "..", "saved", ".deadair-update")
                    for p in name.split("/")) or name.lower() == "deadair.update"):
                raise ValueError("重名或不安全的更新路径 " + name)
            used.add(name.lower())
            with bundle.open(info) as stream:
                size, digest, pieces = scan(stream, info.compress_type == zipfile.ZIP_STORED and info.file_size >= BLOCK)
            files.append(dict(Name=name, SHA256=digest, Size=size, Blocks=pieces))
        required = {"deadair.exe", "deadair-ue.exe", "检查更新.exe", "deadair/binaries/win64/deadair.exe"}
        if not required <= used:
            raise ValueError("不完整的启动文件")
        data = self.sign(dict(self.version, Files=files))
        if len(data) > 12 * 1024**2:
            raise ValueError("版本清单过大")
        bundle.writestr(RECORD, data)

    def verified_catalog(self, bundle):
        envelope = json.loads(bundle.read(RECORD))
        data = base64.b64decode(envelope["Data"], validate=True)
        self.key.public_key().verify(base64.b64decode(envelope["Signature"], validate=True), data)
        return json.loads(data)

    def patch_archive(self, base, archive, patch):
        """Bundle only changed files. Keep the exact signed target catalog, never an unsigned delta."""
        with zipfile.ZipFile(base) as old, zipfile.ZipFile(archive) as new:
            before, after = self.verified_catalog(old), self.verified_catalog(new)
            if (before["Channel"] != CHANNEL or before["Serial"] >= self.version["Serial"] or
                    any(after[key] != value for key, value in self.version.items())):
                raise ValueError("请检查离线补丁的起止版本")
            prior = {f["Name"]: f for f in before["Files"]}
            with zipfile.ZipFile(patch, "x", compression=zipfile.ZIP_DEFLATED, compresslevel=7) as out:
                for entry in after["Files"]:
                    if prior.get(entry["Name"]) == entry:
                        continue
                    name = "DeadAir/" + entry["Name"]
                    info = new.getinfo(name)
                    # The uncompressed UE executable is larger than the complete
                    # patch budget. Stream it and enforce the limit on the actual
                    # embedded bytes, including the central directory below.
                    if info.file_size != entry["Size"] or info.file_size > 512 * 1024**2:
                        raise ValueError("变动过大，请使用分卷包")
                    digest = hashlib.sha256()
                    member = zipfile.ZipInfo(name)
                    member.compress_type = zipfile.ZIP_STORED if entry["Blocks"] else zipfile.ZIP_DEFLATED
                    with new.open(info) as payload, out.open(member, "w") as dest:
                        while chunk := payload.read(BLOCK):
                            digest.update(chunk)
                            dest.write(chunk)
                            if out.fp.tell() > 256 * 1024**2:
                                raise ValueError("离线补丁过大，请使用分卷包")
                    if digest.hexdigest() != entry["SHA256"]:
                        raise ValueError("文件校验失败 " + name)
                out.writestr(RECORD, new.read(RECORD))
        if patch.stat().st_size > 256 * 1024**2:
            raise ValueError("离线补丁过大，请使用分卷包")

    def offline_installer(self, base, archive, dest):
        with tempfile.TemporaryDirectory() as tmp:
            patch = Path(tmp) / "patch.zip"
            self.patch_archive(base, archive, patch)
            build_launcher(dest, self.source, patch=patch)

    def publish_index(self, archive, dest, checks):
        # An interrupted release must never advertise a mix of old and new ZIP volumes.
        parts = []
        whole = hashlib.sha256()
        for i, (name, expected, digest) in enumerate(checks, 1):
            if name != f"{ARCHIVE}.{i:03d}":
                raise ValueError("分卷名不匹配")
            with (dest / name).open("rb") as stream:
                blocks = []
                part = hashlib.sha256()
                length = 0
                while data := stream.read(BLOCK):
                    blocks.append(hashlib.sha256(data).hexdigest())
                    whole.update(data)
                    part.update(data)
                    length += len(data)
            if length != expected or part.hexdigest() != digest or not 0 < length < 2**31:
                raise ValueError(f"分卷校验失败 {name}")
            parts.append(dict(Size=length, Blocks=blocks))
        with archive.open("rb") as stream:
            if not parts or hashlib.file_digest(stream, "sha256").digest() != whole.digest():
                raise ValueError("分卷与 ZIP 不一致")
        with zipfile.ZipFile(archive) as bundle:
            raw = bundle.read(RECORD)
            check = self.verified_catalog(bundle)
            if any(check[k] != v for k, v in self.version.items()):
                raise ValueError("清单版本和分卷版本不一致")
        signed = self.sign(dict(self.version, Parts=parts, CatalogSHA256=hashlib.sha256(raw).hexdigest()))
        with (dest / ASSET).open("xb") as stream:
            stream.write(signed)
        return dest / ASSET


if __name__ == "__main__":
    import windows_release as win
    import player_release as release
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--key", type=Path, required=True)
    parser.add_argument("--serial", type=int, required=True)
    parser.add_argument("--tag", required=True)
    parser.add_argument("--label", required=True)
    parser.add_argument("--notes", type=Path, required=True)
    parser.add_argument("--stage", type=Path, required=True)
    parser.add_argument("--extras", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--patch-from", type=Path, help="额外生成从此完整 ZIP 升级的独立离线补丁")
    args = parser.parse_args()
    publisher = Publisher(args.key, args.serial, args.tag, args.label, args.notes.read_text(encoding="utf-8-sig").strip())
    if args.patch_from and args.patch_from.resolve() == (args.extras.parent / ARCHIVE).resolve():
        parser.error("请将旧版完整 ZIP 保存在单独的目录")
    archive = win.player_zip(args.stage, args.extras, update=publisher)
    checks = release.split(archive, args.out, args.tag, 512 * 1024**2)
    if args.patch_from:
        publisher.offline_installer(args.patch_from, archive, args.out / "DeadAir-UpdateFix.exe")
    print(publisher.publish_index(archive, args.out, checks))
