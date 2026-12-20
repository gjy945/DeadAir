#!/usr/bin/env bash
set -e
cd -- "$(dirname -- "$0")"
if [ -x runtime/node ]; then
  exec ./runtime/node launch.mjs
fi
exec node launch.mjs
