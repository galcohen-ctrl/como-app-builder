#!/usr/bin/env bash
# Temporary: copies the latest work from Gal's original prototype folder into this repo.
# Never overwrites this repo's own files: src/main.jsx and src/comments/.
set -euo pipefail
cd "$(dirname "$0")/.."

SRC="${PROTOTYPE_DIR:-$HOME/Documents/Gal-PM-work/Product_Strategy/Roadmap_2026/App Builder Project/prototypes/onboarding-real-editor-bridge-2026-11-09}"
if [ ! -d "$SRC/src" ]; then
  echo "Prototype folder not found: $SRC (set PROTOTYPE_DIR to use another folder)" >&2
  exit 1
fi

rsync -a --delete --exclude '.DS_Store' \
  --exclude '/main.jsx' --exclude '/comments/' --exclude '/experiment/bridge.js' \
  "$SRC/src/" src/
rsync -a --delete --exclude '.DS_Store' "$SRC/public/" public/

# The live site is served from /como-app-builder/, so root-relative asset paths need BASE_URL.
grep -rlE "'/(reels|guided|fonts)/" src --include='*.js' --include='*.jsx' | while read -r file; do
  sed -i '' -E "s#'/(reels|guided|fonts)/#import.meta.env.BASE_URL + '\\1/#g" "$file"
  echo "Fixed asset paths in $file"
done || true
if grep -rnE "[\"\`(]/(reels|guided|fonts)/" src; then
  echo "Warning: the paths above start with / and will break on the live site. Prefix them with import.meta.env.BASE_URL." >&2
fi

git status --short
echo "Synced src/ and public/ from: $SRC"
echo "Next: npm run build, check git diff, then commit."
