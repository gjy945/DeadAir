"""Exercise a real filtered clone offline, including a broken connection."""
import importlib.util
from pathlib import Path
import subprocess
import tempfile
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("download", Path(__file__).with_name("Download-UE5.py"))
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)


def git(root, *args):
    return subprocess.check_output(["git", *args], cwd=root).strip()


with tempfile.TemporaryDirectory() as folder:
    src = Path(folder) / "original"
    dest = Path(folder) / "Dead Air 测试 (5.7)"
    src.mkdir()
    git(src, "init", "-q", "-b", "main")
    git(src, "config", "uploadpack.allowFilter", "true")
    git(src, "config", "uploadpack.allowAnySHA1InWant", "true")
    project = src / "Unreal" / "DeadAir"
    project.mkdir(parents=True)
    (project / "DeadAir.uproject").write_bytes(b"{}")
    (project / "Build-Windows.cmd").write_bytes(b"@echo off\n")
    for i in range(7):
        (project / f"{i}.bin").write_bytes(bytes([i, 0, 0, i]))
    git(src, "add", ".")
    git(src, "-c", "user.name=Test", "-c", "user.email=local@example.invalid", "commit", "-qm", "input")
    tool.ORIGIN = src.as_uri()
    actual = tool.fetch
    attempts = []

    def interrupt(root, ids):
        attempts.append(ids)
        if len(attempts) == 1:
            return False
        if len(attempts) == 2:
            return actual(root, ids)
        raise KeyboardInterrupt

    with patch.object(tool, "fetch", interrupt), patch.object(tool.time, "sleep"):
        try:
            tool.run(dest, 4)
        except KeyboardInterrupt:
            pass
        else:
            raise AssertionError("did not stop")
    outstanding = tool.missing(dest)
    assert len(attempts[1]) == 2 and len(outstanding) == 7
    assert not set(attempts[1]).intersection(outstanding)
    with patch.object(tool, "fetch", wraps=actual) as resumed:
        tool.run(dest, 4)
        assert [oid for call in resumed.call_args_list for oid in call.args[1]] == outstanding
    assert git(dest, "status", "--porcelain") == b""
    assert git(dest, "rev-parse", "HEAD") == git(src, "rev-parse", "HEAD")
    assert not tool.missing(dest)
    tool.run(dest, 4)
    manual = Path(folder) / "manual"
    git(src, "clone", "--depth", "1", "--single-branch", "--branch", "main",
        "--filter=blob:none", "--no-checkout", tool.ORIGIN, str(manual))
    assert tool.missing(manual)
    tool.run(manual, 4)
    (project / "new.bin").write_bytes(b"new asset")
    git(src, "add", ".")
    git(src, "-c", "user.name=Test", "-c", "user.email=local@example.invalid", "commit", "-qm", "update")
    for checkout in (dest, manual):
        assert git(checkout, "rev-parse", "--abbrev-ref", "@{upstream}") == b"origin/main"
        git(checkout, "pull", "--ff-only")
        assert git(checkout, "rev-parse", "HEAD") == git(src, "rev-parse", "HEAD")
        assert (checkout / "Unreal/DeadAir/new.bin").read_bytes() == b"new asset"
        assert not tool.missing(checkout) and not git(checkout, "status", "--porcelain")
    for target in (dest, Path(folder) / "other"):
        target.mkdir(exist_ok=True)
        keep = target / ("Unreal/DeadAir/DeadAir.uproject" if target == dest else "unrelated")
        keep.write_bytes(b"keep")
        try:
            tool.run(target, 4)
        except RuntimeError:
            pass
        else:
            raise AssertionError("accepted a nonempty destination")
        assert keep.read_bytes() == b"keep"
print("Download: auto/manual clone, retry, resume, checkout, pull, rerun and local file protection passed.")
