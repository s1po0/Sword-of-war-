# Agency Runtime — کورتەی جێبەجێکردن

**١٠٠ agent** لە `.claude/agents/` (The Agency roster) + **٩ runtime agent ـی زیندوو** وەک worker thread.

فەرمان: `node tools/agents/run.mjs` (یان `--only id1,id2`)

## ئەنجامی زیندوو (٢٠٢٦-١٢-٣٠) — ٩/٩ لە 8.3 چرکەدا

| Agent | ئەنجامی ڕاستەقینە |
|---|---|
| ⚡ performance-benchmarker | build ـی ڕاست: 8.0s · **47.4 MB** · `castle_fort.glb` **16 MB** ← کێشەی مۆبایل |
| 👁️ code-reviewer | **120** `new THREE.*` لە loop ـەکاندا → GC churn |
| 🧪 test-automation-engineer | 28 مۆدول بە `node --check` — 0 شکست |
| ♿ accessibility-auditor | canvas بێ fallback، aria کەم |
| 🌐 i18n-engineer | **44** ڕیشاڵی کوردیی نەدەرهێنراو لە 6 فایلدا |
| 🏺 codebase-archaeologist | 28 مۆدول · 42 import · 6 dep ـی دەرەکی |
| 🛡️ security-auditor | **5 innerHTML** (پێداچووی XSS) · localStorage 2 · eval/srcret: پاک |
| 🗺️ plan-architect | پلان: **52%** تەواو (13/25) · critical path = تاقیکردنەوەی مۆبایل |
| 🌿 git-hygiene | 112 tracked · **6 فایلی +1MB لە git** (کۆی ~36 MB .glb) |

## پێکهاتە
- `tools/agents/run.mjs` — orchestrator: worker_threads ـی جیا، timeout، message bus (`logs/bus.jsonl`)
- `tools/agents/tools.mjs` — ئامرازە ڕاستەقینەکان: grep، `node --check`، `vite build`، import graph، security scan، PLAN.md parser، git data
- `tools/agents/worker.mjs` — هەر agent ـێک persona ـەکەی لە `.claude/agents/` بار دەکات و task ـەکەی جێبەجێ دەکات
- `tools/agents/reports/<id>.md` — ڕاپۆرتی هەریەکە
- `.claude/agents/` — **١٠٠ persona** وەک subagent ـی Claude Code (٤٥ + ٥٥ی نوێ)

## دابەشکردنی ١٠٠ agent ەکە
Game dev 7 · Engineering 24 · Design 9 · Testing 9 · Product 6 · PM 6 · Specialized 15 · Marketing 8 · Support 3 · GIS 2 · Spatial 3 · Academic 3 · Security 3 · Finance 1 · Research 1

## ڕاستگۆیی
Runtime ەکان **rule brain** ـن (شیکاری دەتەرمینیستیک لەسەر ئامرازی ڕاستەقینە). هەمان ١٠٠ persona لە Claude Code دا وەک subagent ـی LLM ـی زیندوو کاردەکەن.
