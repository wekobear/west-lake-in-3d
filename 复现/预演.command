#!/bin/zsh
set -eu
cd "$(dirname "$0")/.."
exec python3 -u 复现/低分逐帧.py "${1:-低分序列-R47}"
