# 🎭 Technical Artist — ڕاپۆرتی agent

> **Persona:** Art-to-engine pipeline specialist - Masters shaders, VFX systems, LOD pipelines, performance budgeting, and cross-engine asset optimization
> **Task:** تەم، باران، bloom، مەشخەڵ
> **Persona source:** `.claude/agents/technical-artist.md` (11,306 bytes) · **Mode:** real tools, deterministic brain

## ✨ ئێفێکت و ئەتمۆسفێر

- effects.js: 77 دێر · atmosphere.js: 62 دێر
- terms: `spark`×5, `blood`×5, `smoke`×1, `fire`×1, `particle`×5, `quarks`×2, `bloom`×2

## ⚡ ئەدای کۆد (بێ build)

- Loop files: `src/jolt-demo.js`, `src/main.js`
- «new THREE.*» لە کۆددا: **120** · dispose: **2**
- `src/poses.js` — 40 allocation
- `src/ragdoll.js` — 27 allocation
- `src/assets.js` — 12 allocation
- `src/player.js` — 12 allocation

## 📊 src/ — 29 فایل، 4182 دێر

- `src/main.js` — 21.3 KB
- `src/rig.js` — 16.3 KB
- `src/poses.js` — 13.7 KB
- `src/ragdoll.js` — 13.5 KB

## 📊 tools/ — 6 فایل، 854 دێر

- `tools/agents/tools.mjs` — 23.5 KB
- `tools/agents/worker.mjs` — 7.4 KB
- `tools/agents/run.mjs` — 7 KB
- `tools/test_game.mjs` — 2.3 KB

---
*Agent `technical-artist` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*