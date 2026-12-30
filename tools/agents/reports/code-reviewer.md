# 👁️ Code Reviewer — ڕاپۆرتی agent

> **Persona:** Expert code reviewer who provides constructive, actionable feedback focused on correctness, maintainability, security, and performance — not style preferences.
> **Task:** Scan src/ for per-frame allocations, debt markers, console.log
> **Persona source:** `.claude/agents/engineering-code-reviewer.md` (3,018 bytes) · **Mode:** real tools, deterministic brain

## 🔴 Per-frame allocation hotspots (GC churn risk)

- `src/poses.js` — **40** allocations
- `src/ragdoll.js` — **21** allocations
- `src/assets.js` — **12** allocations
- `src/player.js` — **12** allocations
- `src/camera.js` — **9** allocations
- `src/arena.js` — **8** allocations
- `src/main.js` — **8** allocations
- `src/outfit.js` — **3** allocations

## 🟡 Render loop files

- `src/jolt-demo.js`
- `src/main.js`

## 🟠 Technical debt

- none

## 🟠 Leftover console.log

- clean

---
*Agent `code-reviewer` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*