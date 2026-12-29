#!/usr/bin/env bash
# Download raw models from the author's public Dropbox folders and build game-ready assets.
# Requires: curl, unzip, blender, node (npm install first).
set -e
cd "$(dirname "$0")/.."
mkdir -p assets/raw public/game

BODY_URL="https://www.dropbox.com/scl/fo/pgiqfuf4lw7yxxd0jhfzp/AELgBnOySgcFA2wwcoaKVM4?rlkey=8yqrpmiw7xzqq95pn109zgwqx&dl=1"
WEAPON_URL="https://www.dropbox.com/scl/fo/720ne7hc3bj13r04gyf7z/ANci0JRiUaNdKAzm9xbOlrc?rlkey=jajqtj6b5kkzhzcgmxx3lf07y&dl=1"
CASTLE_URL="https://www.dropbox.com/scl/fo/lz03zeu6551kv9n4mkd5f/AJmHzLRabcxiL0vGYoLwmFI?rlkey=60e3rxtwz0s9o7085n25u3bsv&dl=1"

echo "== downloading =="
[ -f assets/raw/body.zip ]   || curl -sL "$BODY_URL"   -o assets/raw/body.zip
[ -f assets/raw/weapon.zip ] || curl -sL "$WEAPON_URL" -o assets/raw/weapon.zip
[ -f assets/raw/castle.zip ] || curl -sL "$CASTLE_URL" -o assets/raw/castle.zip

unzip -o -q assets/raw/body.zip   -x "/" -d assets/raw/body
unzip -o -q assets/raw/weapon.zip -x "/" -d assets/raw/weapon
unzip -o -q assets/raw/castle.zip -x "/" -d assets/raw/castle

echo "== playable character (clean Mixamo rig) =="
# The author's injured_super_human model has a broken Sketchfab rig (skeleton/mesh scale
# mismatch). Use the clean three.js Soldier (Mixamo) as the playable character.
curl -sL "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/Soldier.glb" -o public/game/character.glb

echo "== decimating heavy meshes (Blender) =="
blender -b -P tools/decimate.py -- "$(pwd)/assets/raw/weapon/sword.glb" "$(pwd)/assets/raw/weapon/sword_decimated.glb" 0.05

echo "== optimizing weapons =="
bash tools/optimize_assets.sh

echo "== optimizing castles (full quality) =="
bash tools/optimize_castles_hq.sh
echo "Done. Assets in public/game/"
