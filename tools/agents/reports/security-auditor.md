# 🛡️ AI-Generated Code Security Auditor — ڕاپۆرتی agent

> **پەیوەندیکردن:** Security reviewer for AI-generated and vibe-coded apps — hunts the hardcoded secrets, broken row-level security, and prompt-injection sinks that coding assistants ship by default, then drives a scan, fix, and rescan loop with honest, CWE-mapped findings.
> **Task:** Static security scan: eval, innerHTML, hardcoded secrets, insecure URLs, localStorage
> **Persona source:** `.claude/agents/security-ai-generated-code-auditor.md` (17,016 bytes) · **Mode:** real tools, rule brain

## 🛡️ Static security scan (src/ + index.html)

- ✅ eval() use: clean
- **MEDIUM** — innerHTML assignment (XSS risk): **5** hits
  - `src/touch.js:8` — ui.innerHTML = '<div id="stick"><i></i></div><button id="t-kick">🦶</button><button id="t-thrust">🗡️</button><button id="t-block">🛡️</butt
  - `src/ui.js:39` — wrap.innerHTML = '';
  - `src/ui.js:45` — card.innerHTML = `<div class="wname">${w.name}</div><div class="wname-en">${w.nameEn}</div>` +
  - `src/ui.js:74` — wrap.innerHTML = '';
- ✅ document.write: clean
- ✅ insecure http:// URL: clean
- ✅ possible hardcoded credential: clean
- **INFO** — localStorage write (check for sensitive data): **2** hits
  - `src/career.js:10` — try { localStorage.setItem(KEY, JSON.stringify(career)); } catch (e) { /* private mode */ }
  - `src/quality.js:44` — try { localStorage.setItem(KEY, LEVELS[level].id); } catch (e) { /* private mode */ }

## 📋 Persona checklist (AI-generated code audit)

- خۆپشکنین: داتای دەرەکی هەرگیز ڕاستەوخۆ بۆ DOM نەکرێت
- WASM فایلەکان تەنها لە CDN فەرمی یان node_modules
- کۆدی AI دووبارە بپشکنە بۆ لوگیکێکی لەبەرگیراو (hallucinated API calls)

---
*Agent `security-auditor` — خۆکار، worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*