"""Summarise an opt-in packaged game trace without uploading player data."""
import argparse
import csv
import math
import os
import sys
from collections import defaultdict
from pathlib import Path


def latest():
    root = (Path(os.environ["LOCALAPPDATA"]) / "DeadAir" if os.name == "nt"
            else Path(__file__).resolve().parents[1] / "Saved")
    folder = root / "Playtests"
    files = list(folder.glob("run-*.csv"))
    if not files:
        raise ValueError(f"还没有实玩记录。请用 Playtest.cmd 启动一次游戏。查找目录为 {folder}")
    return max(files, key=lambda p: p.stat().st_mtime_ns)


def read(path):
    groups = defaultdict(list)
    with path.open(newline="", encoding="utf-8-sig") as f:
        for line, record in enumerate(csv.DictReader(f), 2):
            try:
                group = tuple(record[k] for k in ("level", "mode", "width", "height", "screenPct",
                                                   "shadows", "gi", "reflections", "adapter"))
                if None in record or not all(group):
                    raise ValueError
                secs, frames = float(record["activeSec"]), int(record["frames"])
                tail, spikes = float(record["p95Ms"]), int(record["over100"])
                reads = int(record["localReads"])
                if (not all(math.isfinite(n) and n > 0 for n in (secs, tail)) or
                        frames < 1 or not 0 <= spikes <= frames or reads < 0):
                    raise ValueError
                peak, free = (record[k] for k in ("localPeakMiB", "minFreeMiB"))
                if reads:
                    peak, free = float(peak), float(free)
                    if not math.isfinite(peak) or peak < 0 or not math.isfinite(free):
                        raise ValueError
                elif peak or free:
                    raise ValueError
            except (ValueError, KeyError, TypeError) as err:
                raise ValueError(f"第 {line} 行数据不完整，请检查文件是否已写完。") from err
            groups[group].append((secs, frames, tail, spikes, reads, peak, free))
    if not groups:
        raise ValueError("还没有完整的帧时间记录。")
    return groups


def report(groups):
    for (level, mode, width, height, scale, shadows, gi, reflections, device), rows in groups.items():
        seconds = sum(r[0] for r in rows)
        fps = sum(r[1] for r in rows) / seconds
        worst = max(r[2] for r in rows)
        spikes = sum(r[3] for r in rows)
        memory = [r for r in rows if r[4]]
        budget = "显存无读数"
        if memory:
            budget = f"显存峰值 {max(r[5] for r in memory):.0f} MiB，最少余量 {min(r[6] for r in memory):.0f} MiB"
            if len(memory) != len(rows):
                budget += "（部分区间）"
        print(f"{level}  {mode}  {device}  {width}×{height}  屏幕百分比 {scale}  阴影/全局光照/反射 {shadows}/{gi}/{reflections}")
        print(f"  实玩 {seconds:.1f} 秒，平均 {fps:.1f} FPS，区间 P95 最高 {worst:.1f} ms，超过 100 ms 有 {spikes} 帧。{budget}")
    print("同一关、同一组设置的重复尝试合计。菜单和切出窗口的时间不计。")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", nargs="?", type=Path, help="默认读取最近一次实玩记录")
    args = parser.parse_args()
    try:
        path = args.file or latest()
        print(path)
        report(read(path))
    except (OSError, ValueError, csv.Error) as err:
        print(err, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
