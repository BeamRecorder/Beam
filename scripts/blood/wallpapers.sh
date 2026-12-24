#!/usr/bin/env bash
# Optional preview cache. The Blood renderer can also decode the source WebP.
set -euo pipefail
mkdir -p .blood/wallpapers
for file in public/wallpapers/image/*.webp; do
    dest=".blood/wallpapers/${file##*/}.rgba"
    if [[ -s "$dest" && "$dest" -nt "$file" ]]; then continue; fi
    tmp=$(mktemp .blood/wallpapers/preview.XXXXXXXX)
    trap 'rm -f -- "$tmp"' EXIT
    ffmpeg -nostdin -loglevel error -y -i "$file" -filter_threads 1 -vf 'scale=640:360:force_original_aspect_ratio=increase,crop=640:360' -frames:v 1 -threads 1 -pix_fmt rgba -f rawvideo "$tmp"
    mv "$tmp" "$dest"
    trap - EXIT
done
