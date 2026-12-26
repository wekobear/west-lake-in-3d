#!/bin/zsh
set -eu
cd "$(dirname "$0")"
url="http://127.0.0.1:${XH_PORT:-5209}/index.html"
if /usr/bin/curl --noproxy '*' --fail --silent --max-time 2 "$url" | /usr/bin/cmp -s - roam.html; then
  exec /usr/bin/open "$url"
fi
exec python3 local.py --open
