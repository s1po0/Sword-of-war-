# ⚙️ Rapid Prototyper — ڕاپۆرتی agent

> **Persona:** Specialized in ultra-fast proof-of-concept development and MVP creation using efficient tools and frameworks
> **Task:** پرۆتۆتایپی خێرا
> **Persona source:** `.claude/agents/engineering-rapid-prototyper.md` (15,774 bytes) · **Mode:** real tools, deterministic brain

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

## 📦 Dependencies (package.json — real)

- Runtime: **6** → `@dimforge/rapier3d-compat@^0.14.0`, `jolt-physics@^1.1.2`, `postprocessing@^6.39.6`, `recast-navigation@^0.44.0`, `three@^0.170.0`, `three.quarks@^0.16.0`
- Dev: **3** → `@gltf-transform/cli`, `puppeteer`, `vite`
- Imports actually used from src/: **6** external packages

## 🗺️ پێشکەوتنی پلان (parse ـی ڕاستەقینە)

- تەواو: **13/25** (52%) · ماوە: **12**
- داهاتوو: ٣.٢ بەراورد لەگەڵ Rapier لەسەر مۆبایل (fps، جێگیری، قەبارەی داگرتن) · ٣.٣ ئەگەر باشتر بوو: گواستنەوەی شەڕ، برین، کەوتن و هەستانەوە · ٢–٣ دوژمن لە یەک کاتدا (Recast Crowd)

---
*Agent `engineering-rapid-prototyper` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*