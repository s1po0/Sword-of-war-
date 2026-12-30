# Agency Runtime — کورتەی جێبەجێکردن

٦ agent ـی ڕاستەقینە وەک worker thread جیا کراون و لەسەر ئەم ریپۆیە کار دەکەن.
فەرمان: `node tools/agents/run.mjs` (یان `--only id1,id2`)

| Agent | ئەنجامی ڕاستەقینە (٢٠٢٦-١٢-٣٠) |
|---|---|
| ⚡ performance-benchmarker | build ـی ڕاست: 7.2s · **47.4 MB** کۆی خەروجەکە · گەورەترین: `castle_fort.glb` **16 MB** |
| 👁️ code-reviewer | **120** `new THREE.*` لە ناو loop ـەکاندا → مەترسی GC churn · `main.js` و `jolt-demo.js` |
| 🧪 test-automation-engineer | **28** مۆدول بە `node --check` — **0** شکست |
| ♿ accessibility-auditor | ٣ دۆزینەوە: canvas بێ fallback، aria کەم |
| 🌐 i18n-engineer | **44** ڕیشاڵی کوردیی نەدەرهێنراو لە **6** فایلدا |
| 🏺 codebase-archaeologist | 28 مۆدول · 42 پەیوەندی import · 6 dep ـی دەرەکی |

## تەکنەلوژیا
- Orchestrator: `tools/agents/run.mjs` — worker_threads ـی جیا، timeout، message bus (`logs/bus.jsonl`)
- ئامرازەکان: `tools/agents/tools.mjs` — grep، syntax-check ـی ڕاست (`node --check`)، build ـی ڕاست (`vite build`)، import graph
- Persona: هەر agent ـێک `.md` ـی خۆی لە `.claude/agents/` بار دەکات (The Agency roster)
- ڕاپۆرتەکان: `tools/agents/reports/<id>.md`

## لە Claude Code دا
هەمان ٤٥ فایل لە `.claude/agents/` — لە Claude Code دا بوون وەر دەگرن وەک subagent ـی LLM (بە کەسایەتی و ئامرازی خۆیان).

## بۆ LLM brain ـی ڕاستەقینە
Worker ـەکان ئێستا "rule brain" ـن (شیکاری دەتەرمینیستیک). بۆ لێکۆڵینەوەی زیاتر، persona ـەکان لە Claude Code دا بە subagent بەکاریان بهێنە.
