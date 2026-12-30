# 💰 Economy Designer — ڕاپۆرتی agent

> **Persona:** Virtual economy architect - Masters currency systems, sources and sinks, monetization modeling, inflation control, and data-driven economic balancing for live games
> **Task:** ئابووری یاری: چەک و کڕین
> **Persona source:** `.claude/agents/economy-designer.md` (8,796 bytes) · **Mode:** real tools, deterministic brain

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

## ⚔️ داتای یاری (parse ـی ڕاستەقینەی کۆد)

- گۆڕەپانەکان: **5** → قەڵای خوێناوی · پردی دەلال — زاخۆ · خەنجەر · ڕم · تەور
- ئایتمی gear: **0** → 
- کلیلی پاشەکەوت: `sow-career` (localStorage)

## 💾 پاشەکەوتکردن

- career.js: 35 دێر · key: `sow-career`
- خانەکانی career: `owned`, `gold`, `fight`, `cups`
- quality.js key: `sow-quality`

## 🗺️ پێشکەوتنی پلان (parse ـی ڕاستەقینە)

- تەواو: **13/25** (52%) · ماوە: **12**
- داهاتوو: ٣.٢ بەراورد لەگەڵ Rapier لەسەر مۆبایل (fps، جێگیری، قەبارەی داگرتن) · ٣.٣ ئەگەر باشتر بوو: گواستنەوەی شەڕ، برین، کەوتن و هەستانەوە · ٢–٣ دوژمن لە یەک کاتدا (Recast Crowd)

---
*Agent `economy-designer` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*