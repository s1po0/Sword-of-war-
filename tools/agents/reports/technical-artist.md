# 🎭 Technical Artist — ڕاپۆرتی agent

> **Persona:** Art-to-engine pipeline specialist - Masters shaders, VFX systems, LOD pipelines, performance budgeting, and cross-engine asset optimization
> **Task:** تەم، باران، bloom، مەشخەڵ
> **Persona source:** `.claude/agents/technical-artist.md` (11,306 bytes) · **Mode:** real tools, deterministic brain

## 🖼️ ئەسێتەکانی public/game (ڕاستەقینە)

- کۆی **16** فایل — **39.7 MB**
- `castle_fort.glb` — 16335 KB
- `castle_guimaraes.glb` — 7793 KB
- `castle_timahoe.glb` — 5153 KB
- `castle_larache.glb` — 3251 KB
- `character.glb` — 3225 KB
- `man_raider.glb` — 1640 KB
- `sword_heavy.glb` — 601 KB
- `man_body.glb` — 420 KB
- `man_peshmerga.glb` — 393 KB ← 🇹🇯 نوێ: مۆدێلی پەشمەرگەی rigged
- `man_knight.glb` — 389 KB
- `man_elder.glb` — 337 KB
- `man_brawler.glb` — 322 KB
- `anims.glb` — 274 KB
- `sword_ornate.glb` — 207 KB
- `katana.glb` — 198 KB
- `sword_medieval.glb` — 79 KB

## ✨ ئێفێکت و ئەتمۆسفێر

- effects.js: 77 دێر · atmosphere.js: 119 دێر
- terms: `spark`×5, `blood`×5, `smoke`×1, `fire`×1, `particle`×5, `quarks`×2, `rain`×5, `bloom`×2

## ⚡ ئەدای کۆد (بێ build)

- Loop files: `src/jolt-demo.js`, `src/main.js`
- «new THREE.*» لە کۆددا: **120** · dispose: **3**
- `src/poses.js` — 40 allocation
- `src/ragdoll.js` — 21 allocation
- `src/assets.js` — 12 allocation
- `src/player.js` — 12 allocation

## 📊 src/ — 30 فایل، 4867 دێر

- `src/main.js` — 23.6 KB
- `src/arena.js` — 16.9 KB
- `src/rig.js` — 16.3 KB
- `src/zakho.js` — 16.2 KB

## 📊 tools/ — 10 فایل، 1188 دێر

- `tools/agents/tools.mjs` — 24.1 KB
- `tools/make_peshmerga.mjs` — 10.1 KB
- `tools/agents/worker.mjs` — 7.4 KB
- `tools/agents/run.mjs` — 7 KB

---
*Agent `technical-artist` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*