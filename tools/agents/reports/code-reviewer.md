# 👁️ Code Reviewer — ڕاپۆرتی agent

> **پەیوەندیکردن:** Expert code reviewer who provides constructive, actionable feedback focused on correctness, maintainability, security, and performance — not style preferences.
> **Task:** Scan src/ for per-frame allocations, missing dispose, leftover console.log, TODO/FIXME debt
> **Persona source:** `.claude/agents/engineering-code-reviewer.md` (3,018 bytes) · **Mode:** real tools, rule brain

## 🔴 Per-frame allocation hotspots (GC churn risk)

- `src/poses.js` — **40** `new THREE.*` allocations (review: hoist to module-scope temporaries)
- `src/ragdoll.js` — **27** `new THREE.*` allocations (review: hoist to module-scope temporaries)
- `src/assets.js` — **12** `new THREE.*` allocations (review: hoist to module-scope temporaries)
- `src/player.js` — **12** `new THREE.*` allocations (review: hoist to module-scope temporaries)
- `src/camera.js` — **9** `new THREE.*` allocations (review: hoist to module-scope temporaries)
- `src/main.js` — **8** `new THREE.*` allocations (review: hoist to module-scope temporaries)
- `src/outfit.js` — **3** `new THREE.*` allocations (review: hoist to module-scope temporaries)
- `src/arena.js` — **2** `new THREE.*` allocations (review: hoist to module-scope temporaries)

## 🟡 Render loop files found

- `src/jolt-demo.js`
- `src/main.js`

## 🟠 Technical debt markers

- none found

## 🟠 Leftover console.log

- clean

---
*Agent `code-reviewer` — خۆکار، worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*