"""Download the current Dead Air source tree in resumable Git batches."""
import argparse
from pathlib import Path
import subprocess
import sys
import threading
import time

ORIGIN = "https://github.com/gjy945/DeadAir.git"
REPORT_SECONDS = 10
GIT = ["git", "-c", "http.version=HTTP/1.1", "-c", "http.lowSpeedLimit=100",
       "-c", "http.lowSpeedTime=45", "-c", "core.longpaths=true", "-c", "gc.auto=0"]


def transfer(label, args, **kwargs):
    """Keep Git's own progress and report waits before it receives a pack."""
    finished = threading.Event()
    started = time.monotonic()

    def report():
        while not finished.wait(REPORT_SECONDS):
            elapsed = int(time.monotonic() - started)
            print(f"\n{label}: Git active for {elapsed}s. Ctrl+C stops after the last saved batch.",
                  flush=True)

    reporter = threading.Thread(target=report, daemon=True)
    reporter.start()
    try:
        return subprocess.run([*GIT, *args], **kwargs)
    finally:
        finished.set()
        reporter.join()


def query(root, *args):
    return subprocess.check_output([*GIT, *args], cwd=root).strip()


def check_origin(root):
    if not (root / ".git").is_dir():
        raise RuntimeError(f"{root} has no .git directory. Keep its files and use a different destination.")
    # 'remote get-url' applies the user's url.*.insteadOf (e.g. a mirror,
    # SSH or an authenticated transport). Validate the clone's stored URL
    # instead. Fetch still follows Git's settings. Never log credentials.
    urls = subprocess.run([*GIT, "config", "--local", "--get-all", "remote.origin.url"],
                          cwd=root, stdout=subprocess.PIPE, check=False)
    if urls.returncode or urls.stdout.splitlines() != [ORIGIN.encode()]:
        raise RuntimeError(f"{root} does not have the expected local origin for gjy945/DeadAir. "
                           "Keep that folder and specify a different destination.")


def missing(root):
    objects = query(root, "rev-list", "--objects", "--missing=print", "--no-object-names",
                    "--no-walk", "HEAD")
    return [line[1:] for line in objects.splitlines() if line.startswith(b"?")]


def fetch(root, ids):
    result = transfer("Downloading batch", ["-c", "fetch.negotiationAlgorithm=noop", "fetch",
                      "--no-tags", "--no-write-fetch-head", "--recurse-submodules=no",
                      "--filter=blob:none", "--progress", "--stdin", "origin"],
                      input=b"\n".join(ids) + b"\n", cwd=root)
    return result.returncode == 0


def download(root, batch):
    pending = missing(root)
    total = len(pending)
    failures = 0
    size = batch
    print(f"Pending objects: {total}. Completed batches are kept in .git.", flush=True)
    while pending:
        chunk = pending[:size]
        print(f"Downloaded {total-len(pending)}/{total} this run. Next: {len(chunk)}", flush=True)
        if fetch(root, chunk):
            del pending[:len(chunk)]
            failures = 0
            size = min(size + 1, batch)
        else:
            # A remote can drop out after index-pack has already finished.
            pending = missing(root)
            if not pending:
                break
            failures += 1
            if failures >= 5:
                raise RuntimeError("Connection failed repeatedly. Run the same command again to resume.")
            size = max(1, size // 2)
            print(f"Retrying with up to {size} objects per request.", flush=True)
            time.sleep(2 ** failures)
    if missing(root):
        raise RuntimeError("Incomplete download. Run the same command again to resume.")


def run(root, batch):
    root = root.resolve()
    print(f"Dead Air | Folder: {root}", flush=True)
    if not root.exists() or (root.is_dir() and not any(root.iterdir())):
        print("Connecting to GitHub for the main branch file list...", flush=True)
        transfer("Reading main", ["clone", "--progress", "--depth=1", "--single-branch", "--branch=main",
                                 "--no-checkout", "--filter=blob:none", ORIGIN, str(root)], check=True)
    print("Checking the local repository and saved batches...", flush=True)
    check_origin(root)
    if (query(root, "branch", "--show-current") != b"main" or
            query(root, "rev-parse", "HEAD") != query(root, "rev-parse", "refs/remotes/origin/main")):
        raise RuntimeError("Not on the initial main checkout. Use a new folder.")
    # Don't use reset --hard or clean. Only populate a pristine no-checkout clone.
    if (root / ".git/index").exists():
        if missing(root) or query(root, "status", "--porcelain", "--untracked-files=no"):
            raise RuntimeError("An existing checkout has changes or missing files. Use a new folder.")
    else:
        if any(p.name != ".git" for p in root.iterdir()):
            raise RuntimeError("The destination has local files. Use a new folder.")
        if query(root, "config", "--get", "remote.origin.partialclonefilter") != b"blob:none":
            raise RuntimeError("Expected a blob:none clone. Use a new folder.")
        download(root, batch)
        print("All batches received. Writing game files to disk...", flush=True)
        subprocess.run([*GIT, "checkout", "main"], cwd=root, check=True)
    game = root / "Unreal" / "DeadAir"
    if not all((game / name).is_file() for name in ("DeadAir.uproject", "Build-Windows.cmd")):
        raise RuntimeError("UE project files not found.")
    print("Ready:", query(root, "rev-parse", "--short", "HEAD").decode(), game / "Build-Windows.cmd")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("destination", type=Path, nargs="?", default=Path("DeadAir-UE5-New"))
    parser.add_argument("--batch", type=int, default=24, help="Git objects per request (default 24)")
    options = parser.parse_args()
    if not 1 <= options.batch <= 128:
        parser.error("--batch must be between 1 and 128")
    try:
        run(options.destination, options.batch)
    except KeyboardInterrupt:
        sys.exit("Stopped. Rerun the same command to resume.")
    except (OSError, subprocess.CalledProcessError, RuntimeError) as error:
        sys.exit(f"Download stopped: {error}")
