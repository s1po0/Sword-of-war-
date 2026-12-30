# 🤖 Senior Project Manager — ڕاپۆرتی agent

> **Persona:** Converts specs to tasks and remembers previous projects. Focused on realistic scope, no background processes, exact spec requirements
> **Task:** بەڕێوەبردنی پرۆژە
> **Persona source:** `.claude/agents/project-manager-senior.md` (5,290 bytes) · **Mode:** real tools, deterministic brain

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

## 🟠 Technical debt markers (real scan)

- هیچ — پاکە

---
*Agent `project-manager-senior` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*