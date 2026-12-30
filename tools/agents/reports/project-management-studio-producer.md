# 🤖 Studio Producer — ڕاپۆرتی agent

> **Persona:** Senior strategic leader specializing in high-level creative and technical project orchestration, resource allocation, and multi-project portfolio management. Focused on aligning creative vision with business objectives while managing complex cross-functional initiatives and ensuring optimal studio operations.
> **Task:** بەرهەمهێنانی ستۆدیۆ
> **Persona source:** `.claude/agents/project-management-studio-producer.md` (10,875 bytes) · **Mode:** real tools, deterministic brain

## 🗺️ پێشکەوتنی پلان (parse ـی ڕاستەقینە)

- تەواو: **13/25** (52%) · ماوە: **12**
- داهاتوو: ٣.٢ بەراورد لەگەڵ Rapier لەسەر مۆبایل (fps، جێگیری، قەبارەی داگرتن) · ٣.٣ ئەگەر باشتر بوو: گواستنەوەی شەڕ، برین، کەوتن و هەستانەوە · ٢–٣ دوژمن لە یەک کاتدا (Recast Crowd)

## 🌿 Git reality

- کۆی کۆمیت: **3** · نوسەران: s1po0 (2), Claude (1)
- دوایین کۆمیت: `aa0c24a Scale to 100 Claude Code subagents + 9 runtime agents (security, plan, git-hygiene) with live reports`

## 🔥 زۆرترین گۆڕانکاری (churn)

- `tools/agents/agents.def.json` — 2 جار دەستکاری کراوە
- `tools/agents/reports/00-OVERVIEW.md` — 2 جار دەستکاری کراوە
- `tools/agents/reports/performance-benchmarker.md` — 2 جار دەستکاری کراوە
- `tools/agents/tools.mjs` — 2 جار دەستکاری کراوە
- `tools/agents/worker.mjs` — 2 جار دەستکاری کراوە
- `.gitignore` — 2 جار دەستکاری کراوە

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
*Agent `project-management-studio-producer` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*