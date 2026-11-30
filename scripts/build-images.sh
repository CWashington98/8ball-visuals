#!/usr/bin/env bash
# Builds web images from photos/src/*.jpg into assets/img/.
# For each photo: a 480px-wide and a native-size version in WebP and JPEG,
# plus a 160px square WebP thumbnail.
# Never upscales. Prints "slug width height #dominant" for each photo.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p assets/img
for src in photos/src/*.jpg; do
  slug=$(basename "$src" .jpg)
  w=$(identify -format '%w' "$src")
  h=$(identify -format '%h' "$src")
  for size in 480 full; do
    if [ "$size" = 480 ]; then resize=(-resize '480x>'); else resize=(); fi
    # ${resize[@]+...} keeps an empty array safe under `set -u` in macOS's bash 3.2.
    convert "$src" ${resize[@]+"${resize[@]}"} -strip -interlace Plane -quality 82 "assets/img/$slug-$size.jpg"
    convert "$src" ${resize[@]+"${resize[@]}"} -strip -quality 78 "assets/img/$slug-$size.webp"
  done
  # 160px square thumbnail for the hero rack.
  convert "$src" -resize '160x160^' -gravity center -extent 160x160 -strip -quality 70 "assets/img/$slug-thumb.webp"
  dominant=$(convert "$src" -resize 1x1\! -format '#%[hex:p{0,0}]' info:)
  echo "$slug $w $h $dominant"
done
