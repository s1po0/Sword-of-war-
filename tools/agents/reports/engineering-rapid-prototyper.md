# ⚙️ Rapid Prototyper — ڕاپۆرتی agent

> **Persona:** Specialized in ultra-fast proof-of-concept development and MVP creation using efficient tools and frameworks
> **Task:** پرۆتۆتایپی خێرا
> **Persona source:** `.claude/agents/engineering-rapid-prototyper.md` (15,774 bytes) · **Mode:** real tools, deterministic brain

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

## 📊 src/ — 30 فایل، 4673 دێر

- `src/main.js` — 23.6 KB
- `src/arena.js` — 16.8 KB
- `src/rig.js` — 16.3 KB
- `src/poses.js` — 13.7 KB

## 📊 tools/ — 10 فایل، 1188 دێر

- `tools/agents/tools.mjs` — 24.1 KB
- `tools/make_peshmerga.mjs` — 10.1 KB
- `tools/agents/worker.mjs` — 7.4 KB
- `tools/agents/run.mjs` — 7 KB

## 📦 Dependencies (package.json — real)

- Runtime: **7** → `@dimforge/rapier3d-compat@^0.14.0`, `jolt-physics@^1.1.2`, `n8ao@^2.1.2`, `postprocessing@^6.39.6`, `recast-navigation@^0.44.0`, `three@^0.170.0`, `three.quarks@^0.16.0`
- Dev: **4** → `@gltf-transform/cli`, `@sparticuz/chromium`, `puppeteer`, `vite`
- Imports actually used from src/: **7** external packages

## 🗺️ پێشکەوتنی پلان (parse ـی ڕاستەقینە)

- تەواو: **18/25** (72%) · ماوە: **7**
- داهاتوو: ٣.٢ بەراورد لەگەڵ Rapier لەسەر مۆبایل (fps، جێگیری، قەبارەی داگرتن) · ٣.٣ ئەگەر باشتر بوو: گواستنەوەی شەڕ، برین، کەوتن و هەستانەوە · ٢–٣ دوژمن لە یەک کاتدا (Recast Crowd)

---
*Agent `engineering-rapid-prototyper` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*