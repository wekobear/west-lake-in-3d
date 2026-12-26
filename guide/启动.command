#!/bin/zsh
set -eu
cd "$(dirname "$0")"
url="http://127.0.0.1:${XH_PORT:-5209}/index.html"
if /usr/bin/curl --noproxy '*' --fail --silent --max-time 2 "$url" | /usr/bin/cmp -s - index.html; then
  exec /usr/bin/open "$url"
fi
if [[ -f ../assets.json && ( ! -f lake.glb || ! -f detail/models.json ) && -z "${WESTLAKE_ARCHIVE_GUIDE:-}" ]]; then
  python3 ../scripts/prepare_guide.py
fi
exec python3 local.py --open
