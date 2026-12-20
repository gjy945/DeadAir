#!/usr/bin/env bash
# Bundle the local game, ws and the official, checksummed Node executables.
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
if [[ ! -f node_modules/ws/wrapper.mjs ]]; then
  printf '%s\n' "请先执行 npm ci" >&2
  exit 1
fi
version=$(node -p 'require("./package.json").version')
node_version=v22.22.1
cache=.work/runtime-cache
mkdir -p "$cache" dist
stage=$(mktemp -d .work/deadair-package.XXXXXX)
trap 'rm -rf -- "$stage"' EXIT

fetch_runtime() {
  local arch="$1" hash="$2"
  local name="node-$node_version-$arch"
  local file="$cache/$name"
  if ! printf "%s  %s\n" "$hash" "$file" | sha256sum -c --status 2>/dev/null; then
    curl --fail --silent --show-error -L --retry 3 --connect-timeout 15 \
      "https://nodejs.org/dist/$node_version/$name" -o "$file.part"
    printf "%s  %s\n" "$hash" "$file.part" | sha256sum -c -
    mv "$file.part" "$file"
  fi
  printf "%s  %s\n" "$hash" "$file" | sha256sum -c -
}
fetch_runtime linux-x64.tar.xz 9a6bc82f9b491279147219f6a18add1e18424dce90d41d2a5fcd69d4924ba3aa
fetch_runtime win-x64.zip 877cb93829e14fffbbc7903e7d8037336c9a79f3ea43c5d0b8c2379b79da56de

for os in Linux Windows; do
  game="DeadAir-$version-$os-x64"
  dest="$stage/$game"
  mkdir -p "$dest"/{runtime,node_modules}
  cp -a public src desktop tests scripts docs package*.json launch.mjs server.mjs README.md CREDITS.md "$dest/"
  cp -a node_modules/ws "$dest/node_modules/"
  if [[ "$os" == Linux ]]; then
    cp -a 启动游戏.sh "$dest/"
    tar -xJf "$cache/node-$node_version-linux-x64.tar.xz" -C "$dest/runtime" --strip-components=1 \
      "node-$node_version-linux-x64/bin/node" "node-$node_version-linux-x64/LICENSE"
    mv "$dest/runtime/bin/node" "$dest/runtime/node"
    rmdir "$dest/runtime/bin"
    chmod +x "$dest/runtime/node" "$dest/启动游戏.sh"
    cp "$dest/启动游戏.sh" "$dest/start.sh"
    tar -cf - -C "$stage" "$game" | gzip -4 > "$stage/$game.tar.gz"
    mv "$stage/$game.tar.gz" "dist/$game.tar.gz"
  else
    cp -a 打包游戏.cmd 启动游戏.cmd "$dest/"
    cp 启动游戏.cmd "$dest/Start.cmd"
    for part in node.exe LICENSE; do
      unzip -p "$cache/node-$node_version-win-x64.zip" "node-$node_version-win-x64/$part" > "$dest/runtime/$part"
    done
    python3 - "$stage" "$game" <<'PY'
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import sys
stage = Path(sys.argv[1])
base = stage / sys.argv[2]
# Use the UTF-8 zip filename flag for the Chinese launcher and docs.
with ZipFile(stage / (base.name + '.zip'), 'w') as archive:
    for file in sorted(base.rglob('*')):
        if file.is_file():
            media = file.suffix in {'.jpg', '.png', '.ogg', '.mp3'}
            archive.write(file, file.relative_to(stage), compress_type=ZIP_STORED if media else ZIP_DEFLATED, compresslevel=5)
PY
    mv "$stage/$game.zip" "dist/$game.zip"
  fi
done
(
  cd dist
  artifacts=("DeadAir-$version-Linux-x64.tar.gz" "DeadAir-$version-Windows-x64.zip")
  if [[ -f "失频-${version%.*}-行动实机片段.mp4" ]]; then artifacts+=("失频-${version%.*}-行动实机片段.mp4"); fi
  sha256sum "${artifacts[@]}" | tee SHA256SUMS.txt
)
