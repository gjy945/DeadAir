"""Build a Linux player archive or prepare verified, resumable GitHub release volumes."""
import argparse
import hashlib
import io
import os
from pathlib import Path
import re
import tarfile
import tempfile

import windows_release


REPO = Path(__file__).resolve().parents[3]
URL = "https://github.com/gjy945/DeadAir/releases/download"
ARCHIVES = {"Linux": "DeadAir-Linux-x64.tar.gz", "Windows": "DeadAir-Windows-x64.zip"}
CHUNK = 4 * 1024 * 1024


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def payload(stage):
    """Only ship cooked data, staged runtime files and the launcher."""
    root = stage.resolve(strict=True)
    runtime = "DeadAir/Binaries/Linux/DeadAir"
    names = {line.split("\t")[0] for line in
             (stage / "Manifest_NonUFSFiles_Linux.txt").read_text(encoding="utf-8-sig").splitlines() if line}
    if not {"DeadAir.sh", runtime} <= names:
        raise ValueError("Linux 启动文件不在打包清单中")
    if (stage / "NOTICES.txt").exists():
        names.add("NOTICES.txt")
    paks = stage / "DeadAir/Content/Paks"
    entries = {item for item in paks.iterdir() if item.suffix in {".pak", ".ucas", ".utoc", ".sig"}}
    if not any(p.suffix == ".pak" for p in entries) or not any(
            p.suffix == ".utoc" and p.stem != "global" for p in entries):
        raise ValueError("缺少游戏资源容器")
    for item in entries:
        if item.suffix == ".utoc" and item.stem != "global" and item.with_suffix(".ucas") not in entries:
            raise ValueError(f"缺少资源数据 {item.stem}")
        if item.suffix == ".ucas" and item.with_suffix(".utoc") not in entries:
            raise ValueError(f"缺少资源目录 {item.stem}")
    names.update(p.relative_to(stage).as_posix() for p in entries)
    for name in sorted(names):
        path = stage / name
        if (not name.startswith(("DeadAir/", "Engine/")) and name not in {"DeadAir.sh", "NOTICES.txt"}
                or ".." in Path(name).parts or "\\" in name or path.is_symlink()
                or not path.resolve().is_relative_to(root) or not path.is_file()):
            raise ValueError(f"异常的打包路径 {name}")
        if ("saved" in {part.lower() for part in Path(name).parts}
                or path.suffix.lower() in {".log", ".sym", ".debug", ".pdb", ".dmp"}):
            continue
        if path in entries and not path.stat().st_size:
            raise ValueError(f"空的游戏资源 {name}")
        if name in {"DeadAir.sh", runtime} and not os.access(path, os.X_OK):
            raise ValueError(f"缺少执行权限 {name}")
        if name == runtime:
            with path.open("rb") as stream:
                if stream.read(5) != b"\x7fELF\x02":
                    raise ValueError("Linux 游戏程序不是 64 位 ELF")
        yield path, name


def linux_archive(stage, folder):
    files = list(payload(stage))
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / ARCHIVES["Linux"]
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        scratch = Path(temp)
        windows_release.notices(REPO, scratch)
        files.extend((p, p.relative_to(scratch).as_posix())
                     for p in sorted((scratch / "Notices").rglob("*")) if p.is_file())
        pending = scratch / target.name
        with tarfile.open(pending, "w:gz", compresslevel=1, dereference=True) as archive:
            for path, name in files:
                info = archive.gettarinfo(str(path), "DeadAir/" + name)
                info.uid = info.gid = 0
                info.uname = info.gname = ""
                info.mode = 0o755 if info.mode & 0o111 else 0o644
                with path.open("rb") as stream:
                    archive.addfile(info, stream)
            text = ("完整解压后，进入 DeadAir 目录，在终端执行 ./DeadAir.sh 启动。\n"
                    "请保留 Engine 和 DeadAir 两个子目录。需要支持 Vulkan 的显卡和驱动。\n"
                    "按 Esc 可以修改画质、按键和语音。联机时请使用相同的游戏版本。\n").encode()
            info = tarfile.TarInfo("DeadAir/开始游戏.txt")
            info.size = len(text)
            archive.addfile(info, io.BytesIO(text))
        with tarfile.open(pending, "r|gz") as archive:
            actual = {item.name: item.size for item in archive}
        expected = {"DeadAir/" + n: p.stat().st_size for p, n in files}
        expected[info.name] = info.size
        if actual != expected:
            raise ValueError("压缩文件回读不完整")
        pending.replace(target)
    return target


def split(archive, dest, tag, limit=768 * 1024 * 1024):
    platform = next((key for key, filename in ARCHIVES.items() if archive.name == filename), None)
    if not platform or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]{0,126}", tag):
        raise ValueError("无效的发行文件名或版本号")
    if not 0 < limit < 2**31 or not 0 < archive.stat().st_size <= 999 * limit:
        raise ValueError("分卷大小或数量异常")
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists():
        raise FileExistsError(f"请选用新目录，避免混入旧的分卷 {dest}")
    with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
        parts = Path(tmp) / "parts"
        parts.mkdir()
        checks = []
        whole = hashlib.sha256()
        with archive.open("rb") as source:
            while source.tell() < archive.stat().st_size:
                part = parts / f"{archive.name}.{len(checks)+1:03d}"
                checksum = hashlib.sha256()
                with part.open("xb") as output:
                    remaining = min(limit, archive.stat().st_size - source.tell())
                    while remaining:
                        buf = source.read(min(CHUNK, remaining))
                        if not buf:
                            raise IOError("分卷源文件意外结束")
                        output.write(buf)
                        whole.update(buf)
                        checksum.update(buf)
                        remaining -= len(buf)
                checks.append((part.name, part.stat().st_size, checksum.hexdigest()))
        for name, _, value in checks:
            if digest(parts / name) != value:
                raise IOError(f"分卷回读失败 {name}")
        manifest = "".join(f"{value}  {name}\n" for name, _, value in checks)
        (parts / f"SHA256-{platform}.txt").write_text(manifest, encoding="ascii", newline="\n")
        (parts / (archive.name + ".sha256")).write_text(
            f"{whole.hexdigest()}  {archive.name}\n", encoding="ascii", newline="\n")
        helper = "Download-Linux.sh" if platform == "Linux" else "Download-Windows.cmd"
        script = parts / helper
        template = Path(__file__).with_name("Release") / (helper + ".in")
        prefix, suffix, joiner = ("fetch ", "", " ") if platform == "Linux" else ("call :fetch ", " || goto :failed", "+")
        script.write_text(template.read_text(encoding="ascii").replace("@BASE@", f"{URL}/{tag}")
                          .replace("@FULL@", whole.hexdigest())
                          .replace("@PARTS@", "\n".join(f"{prefix}{n} {s} {v}{suffix}" for n, s, v in checks))
                          .replace("@JOIN@", joiner.join(n for n, _, _ in checks)),
                          encoding="ascii", newline="\n" if platform == "Linux" else "\r\n")
        script.chmod(0o755)
        parts.rename(dest)
    return checks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    linux = sub.add_parser("linux")
    linux.add_argument("stage", type=Path)
    linux.add_argument("output", type=Path)
    pieces = sub.add_parser("split")
    pieces.add_argument("archive", type=Path)
    pieces.add_argument("output", type=Path)
    pieces.add_argument("tag")
    pieces.add_argument("--mib", type=int, default=768)
    args = parser.parse_args()
    if args.command == "linux":
        print(linux_archive(args.stage, args.output))
    else:
        parts = split(args.archive, args.output, args.tag, args.mib * 1024**2)
        print(f"{len(parts)} 份分卷已写入并校验，保存在 {args.output}")


if __name__ == "__main__":
    main()
