# 🎨 UI Finish-Gate Reviewer — ڕاپۆرتی agent

> **Persona:** Product-interface reviewer who catches generic, interchangeable UI before it ships by grounding critique in real product evidence, a written design contract, and a hard implementation finish gate.
> **Task:** دەرگای کوالێتی کۆتایی UI
> **Persona source:** `.claude/agents/design-ui-finish-gate-reviewer.md` (8,944 bytes) · **Mode:** real tools, deterministic brain

## 🎨 style.css — ڕاستەوخۆ

- قەبارە: **9.3 KB** · ڕول: **100** · media query: **4**
- CSS variables: **0**
- فۆنتەکان: `'Segoe UI', Tahoma, sans-serif` · `Georgia, serif` · `inherit`

## 🌐 index.html — پێکهاتەی ڕاستەقینە

- <div>: 42 · <button>: 8 · <canvas>: 1 · <script>: 1
- ID ـەکان (28): `#app`, `#loading`, `#load-text`, `#menu`, `#castle-cards`, `#purse`, `#weapon-cards`, `#gear-row`, `#start-btn`, `#hud`, `#hp-player`, `#round-label` …

## ♿ A11y

- **INFO** — lang="ku" declared
- **INFO** — 0 aria-* attributes in index.html
- **MEDIUM** — Game <canvas> has no accessible role/label or fallback text
- **INFO** — Keyboard input handlers: 3 locations (src/main.js, src/player.js, src/ragdoll.js)

---
*Agent `design-ui-finish-gate-reviewer` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*