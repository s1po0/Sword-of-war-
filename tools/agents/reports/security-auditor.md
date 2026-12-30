# 🛡️ AI-Generated Code Security Auditor — ڕاپۆرتی agent

> **Persona:** Security reviewer for AI-generated and vibe-coded apps — hunts the hardcoded secrets, broken row-level security, and prompt-injection sinks that coding assistants ship by default, then drives a scan, fix, and rescan loop with honest, CWE-mapped findings.
> **Task:** Static security scan
> **Persona source:** `.claude/agents/security-ai-generated-code-auditor.md` (17,016 bytes) · **Mode:** real tools, deterministic brain

## 🛡️ Static security scan

- ✅ eval() use: پاک
- **MEDIUM** — innerHTML assignment (XSS risk): **6**
  - `src/touch.js:8` — ui.innerHTML = '<div id="stick"><i></i></div><button id="t-kick">🦶</button><button id="t-thrust">🗡️</button><button id="t-block">🛡️</butt
  - `src/ui.js:39` — wrap.innerHTML = '';
  - `src/ui.js:45` — card.innerHTML = `<div class="wname">${w.name}</div><div class="wname-en">${w.nameEn}</div>` +
  - `src/ui.js:74` — wrap.innerHTML = '';
- ✅ document.write: پاک
- ✅ insecure http:// URL: پاک
- ✅ possible hardcoded credential: پاک
- **INFO** — localStorage write (check for sensitive data): **3**
  - `src/career.js:10` — try { localStorage.setItem(KEY, JSON.stringify(career)); } catch (e) { /* private mode */ }
  - `src/quality.js:45` — try { localStorage.setItem(KEY, LEVELS[level].id); } catch (e) { /* private mode */ }
  - `src/ui.js:123` — try { localStorage.setItem('sow-tut', '1'); } catch (e) { /* private mode */ }

---
*Agent `security-auditor` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*