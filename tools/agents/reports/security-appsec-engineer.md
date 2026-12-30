# 🛡️ Application Security Engineer — ڕاپۆرتی agent

> **Persona:** AppSec specialist who secures the software development lifecycle through threat modeling, secure code review, SAST/DAST integration, and developer security education that makes secure code the default.
> **Task:** ئەمنی ئەپلیکەیشن
> **Persona source:** `.claude/agents/security-appsec-engineer.md` (28,589 bytes) · **Mode:** real tools, deterministic brain

## 🛡️ Security

- ✅ eval() use: پاک
- **MEDIUM** innerHTML assignment (XSS risk): 6
- ✅ document.write: پاک
- ✅ insecure http:// URL: پاک
- ✅ possible hardcoded credential: پاک
- **INFO** localStorage write (check for sensitive data): 3

## 🌿 Git hygiene

- Tracked: **270** · گۆڕانکاری نەکۆمیتکراو: **41** · بایناری: **0**

## 🐘 فایلە گەورەکان (+1MB)

- `public/game/castle_fort.glb` — 16 MB
- `public/game/castle_guimaraes.glb` — 7.6 MB
- `public/game/castle_timahoe.glb` — 5 MB
- `public/game/castle_larache.glb` — 3.2 MB
- `public/game/character.glb` — 3.1 MB
- `public/game/man_raider.glb` — 1.6 MB

## 📦 Dependencies (package.json — real)

- Runtime: **7** → `@dimforge/rapier3d-compat@^0.14.0`, `jolt-physics@^1.1.2`, `n8ao@^2.1.2`, `postprocessing@^6.39.6`, `recast-navigation@^0.44.0`, `three@^0.170.0`, `three.quarks@^0.16.0`
- Dev: **4** → `@gltf-transform/cli`, `@sparticuz/chromium`, `puppeteer`, `vite`
- Imports actually used from src/: **7** external packages

---
*Agent `security-appsec-engineer` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*