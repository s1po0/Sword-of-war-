# ♿ Accessibility Auditor — ڕاپۆرتی agent

> **Persona:** Expert accessibility specialist who audits interfaces against WCAG standards, tests with assistive technologies, and ensures inclusive design. Defaults to finding barriers — if it's not tested with a screen reader, it's not accessible.
> **Task:** Audit index.html + UI for a11y
> **Persona source:** `.claude/agents/testing-accessibility-auditor.md` (16,140 bytes) · **Mode:** real tools, deterministic brain

## ♿ Accessibility audit

- **INFO** — lang="ku" declared
- **INFO** — 0 aria-* attributes in index.html
- **MEDIUM** — Game <canvas> has no accessible role/label or fallback text
- **INFO** — Keyboard input handlers: 3 locations (src/main.js, src/player.js, src/ragdoll.js)

---
*Agent `accessibility-auditor` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*