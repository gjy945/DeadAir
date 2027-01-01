"""Exercise a real filtered clone offline, including a broken connection."""
import importlib.util
import contextlib
import io
from pathlib import Path
import subprocess
import sys
import tempfile
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("download", Path(__file__).with_name("Download-UE5.py"))
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)


def git(root, *args):
    return subprocess.check_output(["git", *args], cwd=root).strip()


log = io.StringIO()
with patch.object(tool, "GIT", [sys.executable]), patch.object(tool, "REPORT_SECONDS", .01), \
        contextlib.redirect_stdout(log):
    result = tool.transfer("Waiting", ["-c", "import time; time.sleep(.08); raise SystemExit(7)"])
assert result.returncode == 7 and "Waiting: Git active" in log.getvalue()
print("Download: a silent subprocess reports elapsed time and propagates failure.")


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
    # Reproduce a Windows machine that routes github.com via insteadOf.
    # Exercise an existing --no-checkout clone and the automatic entry point.
    public = "https://github.com/gjy945/DeadAir.git"
    alias = Path(folder) / "rewritten"
    with patch.object(tool, "ORIGIN", public), patch.object(
            tool, "GIT", [*tool.GIT, "-c", f"url.{src.as_uri()}.insteadOf={public}"]):
        with patch.object(tool, "download", side_effect=KeyboardInterrupt):
            try:
                tool.run(alias, 6)
            except KeyboardInterrupt:
                pass
            else:
                raise AssertionError("expected an interrupted download")
        assert tool.query(alias, "remote", "get-url", "origin") == src.as_uri().encode()
        assert tool.query(alias, "config", "--local", "--get", "remote.origin.url") == public.encode()
        assert tool.missing(alias) and not (alias / ".git/index").exists()
        tool.run(alias, 6)
        assert not tool.missing(alias) and not git(alias, "status", "--porcelain")
        # Never mistake a different repository for ours, even if its
        # rewritten download address happens to be the same.
        wrong = "https://example.invalid/other.git"
        git(alias, "remote", "set-url", "origin", wrong)
        git(alias, "config", f"url.{src.as_uri()}.insteadOf", wrong)
        assert tool.query(alias, "remote", "get-url", "origin") == src.as_uri().encode()
        try:
            tool.run(alias, 6)
        except RuntimeError as exc:
            assert "local origin" in str(exc)
        else:
            raise AssertionError("accepted an unrelated repository")
        assert (alias / "Unreal/DeadAir/DeadAir.uproject").read_bytes() == b"{}"
    print("Download: insteadOf clone, interrupted resume and rejection of unrelated origin passed.")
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
    # Git alone can retrieve the bootstrap file before checkout. The batch
    # loop needs to skip the object that 'show' has already hydrated.
    count = len(tool.missing(manual))
    assert git(manual, "show", "HEAD:Unreal/DeadAir/Build-Windows.cmd") == b"@echo off"
    assert len(tool.missing(manual)) == count - 1 and not (manual / ".git/index").exists()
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
