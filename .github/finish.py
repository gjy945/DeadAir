"""Check the UE project and fast-forward both refs with one atomic push."""
from pathlib import Path
import os
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
os.chdir(root)


def git(*args):
    return subprocess.check_output(["git", *args], text=True).strip()


def require_clean():
    if git("status", "--porcelain"):
        sys.exit("请先提交本分支的全部改动。")


def main():
    require_clean()
    branch = git("branch", "--show-current")
    if not branch or branch == "main":
        sys.exit("只允许在开发分支上运行。")
    commit = git("rev-parse", "HEAD")
    url = git("remote", "get-url", "--push", "origin")
    git("fetch", "--no-tags", url, "refs/heads/main")
    base = git("rev-parse", "FETCH_HEAD")
    for ref in (base, "main"):
        if git("merge-base", ref, commit) != git("rev-parse", ref):
            sys.exit("先合并 main 的变更并重新测试。")
    git("diff", "--check", base, commit)
    subprocess.run([sys.executable, "-B", ".github/test_download.py"], check=True)
    subprocess.run([sys.executable, "-B", "Unreal/DeadAir/Tests/checkout.py"], check=True)
    require_clean()
    if git("rev-parse", "HEAD") != commit or git("branch", "--show-current") != branch:
        sys.exit("测试期间分支发生变化，已停止。")
    git("push", "--atomic", "origin", f"{commit}:refs/heads/{branch}", f"{commit}:refs/heads/main")
    if git("ls-remote", url, "refs/heads/main").split()[0] != commit:
        sys.exit("远端 main 发生变化，请重新核对。")
    git("switch", "main")
    git("merge", "--ff-only", commit)
    print("已验证并快进 main 到", commit)


if __name__ == "__main__":
    main()
