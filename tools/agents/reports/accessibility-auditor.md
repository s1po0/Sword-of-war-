# ♿ Accessibility Auditor — ڕاپۆرتی agent

> **پەیوەندیکردن:** Expert accessibility specialist who audits interfaces against WCAG standards, tests with assistive technologies, and ensures inclusive design. Defaults to finding barriers — if it's not tested with a screen reader, it's not accessible.
> **Task:** Audit index.html and UI code: lang, alt, aria, keyboard support, canvas fallback
> **Persona source:** `.claude/agents/testing-accessibility-auditor.md` (16,140 bytes) · **Mode:** real tools, rule brain

## ♿ Accessibility audit (index.html + UI code)

- **INFO** — lang="ku" declared
- **INFO** — 0 aria-* attributes in index.html
- **INFO** — Keyboard input handlers: 3 locations (src/main.js, src/player.js, src/ragdoll.js)

---
*Agent `accessibility-auditor` — خۆکار، worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*