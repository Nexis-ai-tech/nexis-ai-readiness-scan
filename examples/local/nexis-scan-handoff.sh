#!/usr/bin/env sh
# Manual local run: one scan, a dated JSON file and a handoff draft, kept on this machine only.
# Usage: nexis-scan-handoff.sh <hostname> --consent [--deployed-at <UTC time> --before <earlier.json>]
# Nothing is scheduled or installed. Without --consent nothing is sent (the CLI refuses).
set -u
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
cli="$here/../../bin/nexis-scan.mjs"
host=${1:-}
[ -n "$host" ] || { echo "Usage: $0 <hostname> --consent [--deployed-at <UTC time> --before <earlier.json>]" >&2; exit 2; }
shift
node "$cli" validate "$host" >/dev/null || { node "$cli" validate "$host" >&2; exit 2; }
dir=./nexis-scan-records/$host
stamp=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p "$dir"
node "$cli" scan "$host" --out "$dir/$stamp.json" "$@"
code=$?
if [ "$code" -eq 2 ]; then rmdir "$dir" 2>/dev/null; rmdir ./nexis-scan-records 2>/dev/null; exit 2; fi
case "$code" in
  0|1)
    if node "$cli" handoff "$dir/$stamp.json" "$@" > "$dir/$stamp.handoff.txt"; then
      echo "Draft: $dir/$stamp.handoff.txt (keep it local until the site owner approves sharing)"
    else
      echo "The handoff draft could not be written." >&2; exit 5
    fi ;;
  *) echo "No measurement (exit code $code). Details: $dir/$stamp.json" >&2 ;;
esac
exit "$code"
