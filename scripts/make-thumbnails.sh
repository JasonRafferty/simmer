#!/bin/sh
# Makes small copies of the heavy recipe photos for cards (Mac only, uses the built-in sips).
# Usage: scripts/make-thumbnails.sh [data folder]. Photos already done, or already small, are skipped.
set -eu
data="${1:-data}"; out="$data/catalogue-thumbs"; mkdir -p "$out"
find "$data/catalogue-images" -type f -size +24k | while read -r photo; do name=$(basename "$photo"); [ -e "$out/${name%.*}.jpg" ] || echo "$photo"; done |
  xargs -P 6 -n 40 sips -s format jpeg -s formatOptions 55 --resampleHeightWidthMax 464 --out "$out" >/dev/null 2>&1 || true
# A copy that came out no smaller is not worth having.
find "$out" -type f | while read -r small; do name=$(basename "$small" .jpg); for photo in "$data/catalogue-images/$name".*; do [ "$(stat -f %z "$small")" -lt "$(( $(stat -f %z "$photo") * 8 / 10 ))" ] || rm "$small"; done; done
echo "$(find "$out" -type f | wc -l | tr -d ' ') small photos"
