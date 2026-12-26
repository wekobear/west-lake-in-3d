#!/bin/zsh
set -eu
cd "$(dirname "$0")"
exec python3 local.py --open
