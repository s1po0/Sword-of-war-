# Agency Runtime — کورتەی جێبەجێکردن

**١٠٠ agent ـی زیندوو** — هەموویان worker thread ـی جیا بە persona ـی ڕاستەقینە و ئامرازی ڕاستەقینە.

فەرمان: `node tools/agents/run.mjs` → **100/100 تەواو دەبن لە ~15 چرکەدا** (pool ×12)

## پێکهاتە
- `tools/agents/run.mjs` — orchestrator: هەموو ١٠٠ persona لە `.claude/agents/` → defs → worker pool (×12)، timeout، message bus، fleet report
- `tools/agents/taskmap.json` — ٩١ persona → task ـی تایبەت (٢–٤ primitive ـی شیکاری)
- `tools/agents/tools.mjs` — ٢٥ primitive ـی ڕاستەقینە: build ـی vite، node --check، git churn، import graph، security scan، PLAN.md parser، WebAudio inventory، CSS/HTML audit، داتای یاری (گۆڕەپان/gear/save)، ڕیشاڵی کوردی…
- `tools/agents/worker.mjs` — ٩ bespoke agent ـی قووڵ + generic lens engine
- `tools/agents/reports/fleet.md` — خشتەی تەواوی ١٠٠ agent و ئەنجامەکانیان
- `tools/agents/reports/<agent>.md` — ١٠٠ ڕاپۆرتی تاکەکەسی

## دۆزینەوە سەرەکییەکانی fleet (٢٠٢٦-١٢-٣٠)
| دۆزینەوە | agent |
|---|---|
| `castle_fort.glb` = **16 MB** — کێشەی مۆبایل | ⚡ benchmarker |
| **120** `new THREE.*` allocation لە loop ـەکان | 👁️ code-reviewer |
| دەنگ **تەواو synthesized** — 0 فایلی دەنگ لە public/ | 🔊 game-audio-engineer |
| **44** ڕیشاڵی کوردیی نەدەرهێنراو | 🌐 i18n-engineer |
| **5 innerHTML** — پێداچووی XSS | 🛡️ security-auditor |
| پلان: **52%** تەواو (13/25) | 🗺️ plan-architect |
| **36 MB** .glb لە git | 🌿 git-hygiene |
| 5 گۆڕەپان، save key `sow-career`، 28 مۆدول ساغ | 📚 fleet |

## ئەم سێشنە (پێش ئەم ڕاپۆرتە)
- شەوی پردی دەلال: ئاسمانی شەو + مانگ + ئەستێرە (S1)، باران + دەنگی وەرزان (S2)، پشکەیە (S3)
- مینیوی + فێرکاری (S4, S5)، ٤ دوژمن + سەرۆک (S6)، کامێرای کوشتن (S7)
- مۆدێلی پەشمەرگەی rigged — ٦٤ bone بۆ جلی کوردی

## ڕاستگۆیی
هەموو ژمارەکان لە ئامرازی ڕاستەقینەوە هاتوون (کۆدی ریپۆ، git، vite build). مێشکی هەر agent ـێک deterministic rules ە — هەمان persona ـەکان لە Claude Code دا وەک subagent ـی LLM ـی زیندوو بەکاردێن.
