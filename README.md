# ⚔️ Sword of War — شمشێری جەنگ

A physics-based melee combat prototype inspired by **Half Sword**, running entirely in the browser.
پرۆتۆتایپێکی شەڕی شمشێر بە فیزیکی ڕاستەقینە، بە شێوازی **Half Sword** — ڕاستەوخۆ لە براوزەر.

## ✨ Features / تایبەتمەندییەکان

- **4 real castle arenas** — pick Roman Fort, Larache, Guimarães or Timahoe in the menu. Full-quality 3D scans (2048px textures, no decimation) surround the duel pit.
  **٤ ئارێنای قەڵای ڕاستەقینە** — لە مێنیو هەڵدەبژێریت، بە کوالیتی ڕەسەن.
- **Active ragdoll physics** — every character is a full physical skeleton (15 rigid bodies) driven by PD controllers, posed by authored Idle/Walk animations. They balance, stagger and fall.
  **ڕاگدۆڵی چالاک** — ئێسکەبەندی فیزیکی تەواو بە ئەنیمەیشنی ڕاستەقینە.
- **Physics-driven sword** — the mouse moves your hand; the blade swings with real momentum. Damage scales with tip speed.
  **شمشێری فیزیکی** — زیان بەپێی خێرایی تیغ.
- **4 weapons** (medieval, ornate, katana, heavy) with different mass / speed / damage.
  **٤ چەک** بە کێش و خێرایی و زیانی جیاواز.
- **Duel AI** — an enemy that approaches, circles, attacks, and blocks. Rounds get harder.
  **دوژمنی زیرەک** — نزیک دەبێتەوە، هێرش و بەرگری دەکات.
- Blood particles, sparks, slow-motion kills, synthesized sound (no audio files), Kurdish + English UI.
  خوێن، پریشک، slow-motion، دەنگی دروستکراو، UI بە کوردی و ئینگلیزی.

> **Character note:** the playable character is the clean three.js **Soldier** (Mixamo rig).
> The author's `injured_super_human` model has a broken Sketchfab rig (skeleton/mesh scale
> mismatch) that distorts under animation; it is kept in `assets/raw/` for reference.

## 🎮 Controls / کۆنترۆڵ

| Input | Action |
|---|---|
| **Mouse move** | Swing your sword arm (faster = harder hits) / جوڵاندنی شمشێر |
| **W A S D** | Move / جوڵان |
| **Shift** | Run / ڕاکردن |
| **Left click** | Thrust / دەرزی |
| **Right click** | Block / بەرگری |
| **Mouse wheel** | Camera zoom / زوومی کامێرا |
| **R** | Restart after a round / دووبارە |

## 🚀 Run / ئەجراکردن

```bash
npm install
npm run fetch-assets   # downloads models from Dropbox + optimizes (needs Blender, curl, unzip)
npm run dev            # development server → http://localhost:5173
```

If you already have the optimized GLBs, drop them into `public/game/`
(character.glb, sword_medieval.glb, sword_ornate.glb, katana.glb, sword_heavy.glb,
castle_fort.glb, castle_larache.glb, castle_guimaraes.glb, castle_timahoe.glb)
and skip `fetch-assets`.

Production build:

```bash
npm run build      # outputs dist/
npm run preview    # serve the build → http://localhost:4173
```

Requires a browser with WebGL2 and WebAssembly (any modern browser).
پێویستی بە براوزەرێکی مۆدێرنە (WebGL2 + WASM).

## 🧱 Tech stack

- [Three.js](https://threejs.org/) — rendering
- [Rapier](https://rapier.rs/) (`@dimforge/rapier3d-compat`) — physics (WASM)
- [Vite](https://vite.dev/) — build tooling
- [glTF-Transform](https://gltf-transform.dev/) + Blender — asset optimization pipeline

## 📁 Structure

```
src/
  main.js       game loop, state, damage events
  ragdoll.js    physical skeleton + PD balance controller
  poses.js      animation-mixer pose + procedural sword arm
  sword.js      physics blade, grip joint, tip velocity
  player.js     mouse + keyboard control
  enemy.js      duel AI
  arena.js      procedural pit, walls, torches
  assets.js     GLB loading, normalization, bone mapping, castles
  camera.js     duel follow camera
  effects.js    blood / spark particles
  audio.js      WebAudio synthesized SFX
  ui.js         menus + HUD (Kurdish)
public/game/    optimized GLB assets (character, weapons, castles)
tools/          asset inspection / optimization / headless test scripts
```

## 🛠️ Asset pipeline

Raw models live in `assets/raw/` (not committed). To rebuild the optimized assets:

```bash
bash tools/fetch_assets.sh                    # download + decimate + optimize everything
bash tools/optimize_assets.sh                 # weapons: textures → WebP, meshopt
bash tools/optimize_castles_hq.sh             # castles: full quality, no decimation
blender -b -P tools/decimate.py -- in.glb out.glb 0.12   # polygon reduction
```

## 🧪 Headless test

```bash
npx puppeteer browsers install chrome
npm run build && npm run preview &
node tools/test_game.mjs                      # screenshots → tools/shots/
```

## 📜 Asset credits

Castle and weapon models are user-provided GLB files (Sketchfab-style scans); the playable
character is the three.js Soldier sample. Check the original license of each model before
redistributing. The game code is MIT.
مۆدێلەکان لەلایەن بەکارهێنەرەوە دابینکراون — پێش بڵاوکردنەوە مۆڵەتی هەر مۆدێلێک بپشکنە.
