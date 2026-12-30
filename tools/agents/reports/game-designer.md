# 🎮 Game Designer — ڕاپۆرتی agent

> **Persona:** Systems and mechanics architect - Masters GDD authorship, player psychology, economy balancing, and gameplay loop design across all engines and genres
> **Task:** بەلانسی شەڕی شمشێر
> **Persona source:** `.claude/agents/game-designer.md` (8,373 bytes) · **Mode:** real tools, deterministic brain

## ⚔️ داتای یاری (parse ـی ڕاستەقینەی کۆد)

- گۆڕەپانەکان: **5** → قەڵای خوێناوی · پردی دەلال — زاخۆ · خەنجەر · ڕم · تەور
- ئایتمی gear: **0** → 
- کلیلی پاشەکەوت: `sow-career` (localStorage)

## 🧠 AI ـی دوژمن

- enemy.js: 150 دێر · nav.js: 44 دێر
- behaviors: `feint`×11, `stamina`×8, `block`×18, `retreat`×2
- Recast navmesh: ✅ بەکارهاتووە

## 🗺️ پێشکەوتنی پلان (parse ـی ڕاستەقینە)

- تەواو: **13/25** (52%) · ماوە: **12**
- داهاتوو: ٣.٢ بەراورد لەگەڵ Rapier لەسەر مۆبایل (fps، جێگیری، قەبارەی داگرتن) · ٣.٣ ئەگەر باشتر بوو: گواستنەوەی شەڕ، برین، کەوتن و هەستانەوە · ٢–٣ دوژمن لە یەک کاتدا (Recast Crowd)

---
*Agent `game-designer` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*