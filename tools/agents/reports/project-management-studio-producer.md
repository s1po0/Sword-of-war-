# 🤖 Studio Producer — ڕاپۆرتی agent

> **Persona:** Senior strategic leader specializing in high-level creative and technical project orchestration, resource allocation, and multi-project portfolio management. Focused on aligning creative vision with business objectives while managing complex cross-functional initiatives and ensuring optimal studio operations.
> **Task:** بەرهەمهێنانی ستۆدیۆ
> **Persona source:** `.claude/agents/project-management-studio-producer.md` (10,875 bytes) · **Mode:** real tools, deterministic brain

## 🗺️ پێشکەوتنی پلان (parse ـی ڕاستەقینە)

- تەواو: **18/25** (72%) · ماوە: **7**
- داهاتوو: ٣.٢ بەراورد لەگەڵ Rapier لەسەر مۆبایل (fps، جێگیری، قەبارەی داگرتن) · ٣.٣ ئەگەر باشتر بوو: گواستنەوەی شەڕ، برین، کەوتن و هەستانەوە · ٢–٣ دوژمن لە یەک کاتدا (Recast Crowd)

## 🌿 Git reality

- کۆی کۆمیت: **16** · نوسەران: s1po0 (15), Claude (1)
- دوایین کۆمیت: `924a0db fix: GodRaysEffect kernelSize must be KernelSize enum (raw 64 crashed KawaseBlur every frame -> frozen game); expose arena debug/nightK via __game for diagnostics`

## 🔥 زۆرترین گۆڕانکاری (churn)

- `tools/agents/reports/performance-benchmarker.md` — 13 جار دەستکاری کراوە
- `tools/agents/reports/git-hygiene.md` — 12 جار دەستکاری کراوە
- `src/main.js` — 11 جار دەستکاری کراوە
- `tools/agents/reports/agents-orchestrator.md` — 11 جار دەستکاری کراوە
- `tools/agents/reports/data-privacy-officer.md` — 11 جار دەستکاری کراوە
- `tools/agents/reports/engineering-devops-automator.md` — 11 جار دەستکاری کراوە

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

---
*Agent `project-management-studio-producer` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*