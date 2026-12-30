# ⚙️ Section 508 Accessibility Specialist — ڕاپۆرتی agent

> **Persona:** Expert U.S. federal Section 508 accessibility engineer (the 508 legal baseline is WCAG 2.0 Level AA; WCAG 2.1/2.2 AA are recommended best practice, and ADA Title II requires WCAG 2.1 AA for state/local government) specializing in accessible web development, ARIA implementation, screen reader testing (JAWS/NVDA/VoiceOver), keyboard navigation, color contrast, accessible forms and PDFs, VPAT/ACR authoring, automated and manual auditing (axe/WAVE/Lighthouse), and remediation for government and enterprise sites
> **Task:** Section 508 accessibility
> **Persona source:** `.claude/agents/engineering-section-508-specialist.md` (25,937 bytes) · **Mode:** real tools, deterministic brain

## ♿ A11y

- **INFO** — lang="ku" declared
- **INFO** — 0 aria-* attributes in index.html
- **MEDIUM** — Game <canvas> has no accessible role/label or fallback text
- **INFO** — Keyboard input handlers: 3 locations (src/main.js, src/player.js, src/ragdoll.js)

## 🌐 index.html — پێکهاتەی ڕاستەقینە

- <div>: 42 · <button>: 8 · <canvas>: 1 · <script>: 1
- ID ـەکان (28): `#app`, `#loading`, `#load-text`, `#menu`, `#castle-cards`, `#purse`, `#weapon-cards`, `#gear-row`, `#start-btn`, `#hud`, `#hp-player`, `#round-label` …

## 🎨 style.css — ڕاستەوخۆ

- قەبارە: **9.3 KB** · ڕول: **100** · media query: **4**
- CSS variables: **0**
- فۆنتەکان: `'Segoe UI', Tahoma, sans-serif` · `Georgia, serif` · `inherit`

---
*Agent `engineering-section-508-specialist` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*