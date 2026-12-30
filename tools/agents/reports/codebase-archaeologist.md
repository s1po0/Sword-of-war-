# 🏺 Codebase Archaeologist — ڕاپۆرتی agent

> **پەیوەندیکردن:** Multi-session, multi-tool drift detection specialist who audits codebases touched by several AI coding tools (Claude, Cursor, Copilot, Windsurf, etc.) over time, finding silent logic mismatches, dead code, and doc-vs-code divergence that no single session would ever notice on its own.
> **Task:** Map the import graph, count external deps, detect files nothing imports (dead code)
> **Persona source:** `.claude/agents/specialized-codebase-archaeologist.md` (25,966 bytes) · **Mode:** real tools, rule brain

## 🗺️ Repo map

- Modules in src/: **28**
- Internal import edges: **42**
- External dependencies: **6** → `@dimforge`, `jolt-physics`, `postprocessing`, `recast-navigation`, `three`, `three.quarks`

## 🪦 Files nothing imports (entry points excluded)

- none — every module is reachable

---
*Agent `codebase-archaeologist` — خۆکار، worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*