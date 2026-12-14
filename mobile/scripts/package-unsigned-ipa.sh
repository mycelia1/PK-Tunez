#!/bin/sh
# Pack an unsigned .app into an .ipa. Sideloadly signs this file later.
set -eu

if [ "$#" -ne 2 ]; then
  echo "Use: package-unsigned-ipa.sh App.app output.ipa" >&2
  exit 2
fi

APP_PATH=$1
OUT_IPA=$2

if [ ! -d "$APP_PATH" ]; then
  echo "App not found: $APP_PATH" >&2
  exit 1
fi

STAGE=$(mktemp -d)
cleanup() {
  rm -rf "$STAGE"
}
trap cleanup EXIT

mkdir -p "$STAGE/Payload"
cp -R "$APP_PATH" "$STAGE/Payload/"

OUT_DIR=$(dirname "$OUT_IPA")
OUT_NAME=$(basename "$OUT_IPA")
mkdir -p "$OUT_DIR"
ABS_OUT=$(cd "$OUT_DIR" && pwd)/$OUT_NAME
rm -f "$ABS_OUT"

python3 - "$STAGE" "$ABS_OUT" << 'PY'
import sys
import zipfile
from pathlib import Path

stage = Path(sys.argv[1])
out = Path(sys.argv[2])
seen = set()

def add(directory: Path, arc_prefix: str, archive: zipfile.ZipFile) -> None:
    resolved = directory.resolve()
    if resolved in seen:
        return
    seen.add(resolved)
    for entry in sorted(directory.iterdir(), key=lambda item: item.name):
        arc = f"{arc_prefix}{entry.name}"
        if entry.is_symlink() or entry.is_dir():
            target = entry.resolve() if entry.is_symlink() else entry
            if target.is_dir():
                add(target, arc + "/", archive)
                continue
            archive.write(target, arc)
            continue
        archive.write(entry, arc)

with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as ipa:
    add(stage / "Payload", "Payload/", ipa)
PY
