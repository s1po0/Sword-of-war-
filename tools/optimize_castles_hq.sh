#!/usr/bin/env bash
# High-quality castle assets: NO decimation, textures capped at 2048, WebP q90, meshopt (lossless geometry).
set -e
cd "$(dirname "$0")/.."
GT=node_modules/.bin/gltf-transform
mkdir -p public/game tmp

opt() {
  local src="$1" dst="$2"
  "$GT" resize "$src" tmp/a.glb --width 2048 --height 2048 > /dev/null
  "$GT" webp tmp/a.glb tmp/b.glb --quality 90 > /dev/null
  "$GT" prune tmp/b.glb tmp/c.glb > /dev/null
  "$GT" meshopt tmp/c.glb "$dst" > /dev/null
  echo "OK: $dst ($(du -h "$dst" | cut -f1))"
}

opt "assets/raw/castle/castle_of_larache_-_murcia_spain.glb" "public/game/castle_larache.glb"
opt "assets/raw/castle/roman_fort_with_gatehouse.glb"        "public/game/castle_fort.glb"
opt "assets/raw/castle/the_castle_of_guimaraes.glb"          "public/game/castle_guimaraes.glb"
opt "assets/raw/castle/timahoe_castle.glb"                   "public/game/castle_timahoe.glb"
rm -rf tmp
ls -la public/game/castle_*.glb
