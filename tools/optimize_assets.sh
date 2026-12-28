#!/usr/bin/env bash
# Optimize raw GLBs -> game-ready assets (resize textures, prune, meshopt compress)
set -e
cd "$(dirname "$0")/.."
GT=node_modules/.bin/gltf-transform
mkdir -p public/game tmp

opt() {
  local src="$1" dst="$2" tex="$3"
  "$GT" resize "$src" tmp/a.glb --width "$tex" --height "$tex" > /dev/null
  "$GT" webp tmp/a.glb tmp/b.glb --quality 80 > /dev/null
  "$GT" prune tmp/b.glb tmp/c.glb > /dev/null
  "$GT" meshopt tmp/c.glb "$dst" > /dev/null
  echo "OK: $dst ($(du -h "$dst" | cut -f1))"
}

opt "assets/raw/body/injured_super_human__male_t_pose_rigged_free.glb" "public/game/character.glb" 1024
opt "assets/raw/weapon/medieval_sword.glb"      "public/game/sword_medieval.glb" 1024
opt "assets/raw/weapon/medieval_sword (1).glb"  "public/game/sword_ornate.glb"   1024
opt "assets/raw/weapon/katana.glb"              "public/game/katana.glb"         1024
opt "assets/raw/weapon/sword_decimated.glb"     "public/game/sword_heavy.glb"    1024
if [ -f assets/raw/castle/fort_decimated.glb ]; then
  "$GT" resize assets/raw/castle/fort_decimated.glb tmp/f1.glb --width 512 --height 512 > /dev/null
  "$GT" webp tmp/f1.glb tmp/f2.glb --quality 72 > /dev/null
  "$GT" prune tmp/f2.glb tmp/f3.glb > /dev/null
  "$GT" meshopt tmp/f3.glb public/game/fort.glb > /dev/null
  echo "OK: public/game/fort.glb ($(du -h public/game/fort.glb | cut -f1))"
fi
rm -rf tmp
ls -la public/game/
