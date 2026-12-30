# 🤖 Project Shepherd — ڕاپۆرتی agent

> **Persona:** Expert project manager specializing in cross-functional project coordination, timeline management, and stakeholder alignment. Focused on shepherding projects from conception to completion while managing resources, risks, and communications across multiple teams and departments.
> **Task:** شوانی پرۆژە
> **Persona source:** `.claude/agents/project-management-project-shepherd.md` (9,793 bytes) · **Mode:** real tools, deterministic brain

## 🗺️ پێشکەوتنی پلان (parse ـی ڕاستەقینە)

- تەواو: **13/25** (52%) · ماوە: **12**
- داهاتوو: ٣.٢ بەراورد لەگەڵ Rapier لەسەر مۆبایل (fps، جێگیری، قەبارەی داگرتن) · ٣.٣ ئەگەر باشتر بوو: گواستنەوەی شەڕ، برین، کەوتن و هەستانەوە · ٢–٣ دوژمن لە یەک کاتدا (Recast Crowd)

## 🌿 Git reality

- کۆی کۆمیت: **4** · نوسەران: s1po0 (3), Claude (1)
- دوایین کۆمیت: `6bacc2c Run all 100 agents live: fleet orchestrator (pool x12), 25 real analysis primitives, 100 individual reports + fleet.md`

## 🔥 زۆرترین گۆڕانکاری (churn)

- `tools/agents/reports/00-OVERVIEW.md` — 3 جار دەستکاری کراوە
- `tools/agents/reports/performance-benchmarker.md` — 3 جار دەستکاری کراوە
- `tools/agents/tools.mjs` — 3 جار دەستکاری کراوە
- `tools/agents/worker.mjs` — 3 جار دەستکاری کراوە
- `tools/agents/reports/accessibility-auditor.md` — 2 جار دەستکاری کراوە
- `tools/agents/reports/code-reviewer.md` — 2 جار دەستکاری کراوە

## 🟠 Technical debt markers (real scan)

- هیچ — پاکە

---
*Agent `project-management-project-shepherd` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*