# 🥽 visionOS Spatial Engineer — ڕاپۆرتی agent

> **Persona:** Native visionOS spatial computing, SwiftUI volumetric interfaces, and Liquid Glass design implementation
> **Task:** visionOS و spatial
> **Persona source:** `.claude/agents/visionos-spatial-engineer.md` (3,409 bytes) · **Mode:** real tools, deterministic brain

## 📦 Dependencies (package.json — real)

- Runtime: **7** → `@dimforge/rapier3d-compat@^0.14.0`, `jolt-physics@^1.1.2`, `n8ao@^2.1.2`, `postprocessing@^6.39.6`, `recast-navigation@^0.44.0`, `three@^0.170.0`, `three.quarks@^0.16.0`
- Dev: **4** → `@gltf-transform/cli`, `@sparticuz/chromium`, `puppeteer`, `vite`
- Imports actually used from src/: **7** external packages

## 🎥 کامێرا

- camera.js: 83 دێر · FOV: `—`
- تەکنیکەکان: `shake`×5, `lerp`×7

## ⚡ ئەدای کۆد (بێ build)

- Loop files: `src/jolt-demo.js`, `src/main.js`
- «new THREE.*» لە کۆددا: **120** · dispose: **3**
- `src/poses.js` — 40 allocation
- `src/ragdoll.js` — 21 allocation
- `src/assets.js` — 12 allocation
- `src/player.js` — 12 allocation

---
*Agent `visionos-spatial-engineer` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*