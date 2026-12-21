#!/usr/bin/env bash
# Linux 制作工具。玩家机器只读 public/lighting，不依赖 Embree。
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ $# == 0 ]]; then set -- 0 1 2 3 4 5 6 7 8 9 10 11; fi
for level; do
  [[ $level =~ ^([0-9]|1[01])$ ]] || { echo "室内地图索引应为 0 至 11" >&2; exit 1; }
done
export BAKE_DIR="${BAKE_DIR:-.work/irradiance}"
mkdir -p "$BAKE_DIR" public/lighting
"${CXX:-g++}" -std=c++17 -Ofast -march=native -fopenmp -Wall -Wextra scripts/irradiance.cpp -lembree4 -ljpeg -o "$BAKE_DIR/bake"
node scripts/bake-scene.mjs "$@"
for level; do
  "$BAKE_DIR/bake" "$BAKE_DIR/$level.bin" "$BAKE_DIR/$level.jpg" 64
  cp "$BAKE_DIR/$level.jpg" "public/lighting/$level.jpg"
done
node scripts/atlas-record.mjs "$@"
