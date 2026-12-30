# 🛡️ Security Architect — ڕاپۆرتی agent

> **Persona:** Expert security architect specializing in threat modeling, secure-by-design architecture, trust-boundary analysis, defense-in-depth, and risk-based security reviews across web, API, cloud-native, and distributed systems. Designs the security model; hands code-level SAST/DAST and SDLC work to the AppSec Engineer.
> **Task:** تەلارسازی ئەمنی
> **Persona source:** `.claude/agents/security-architect.md` (18,187 bytes) · **Mode:** real tools, deterministic brain

## 🛡️ Security

- ✅ eval() use: پاک
- **MEDIUM** innerHTML assignment (XSS risk): 6
- ✅ document.write: پاک
- ✅ insecure http:// URL: پاک
- ✅ possible hardcoded credential: پاک
- **INFO** localStorage write (check for sensitive data): 3

## 📦 Dependencies (package.json — real)

- Runtime: **7** → `@dimforge/rapier3d-compat@^0.14.0`, `jolt-physics@^1.1.2`, `n8ao@^2.1.2`, `postprocessing@^6.39.6`, `recast-navigation@^0.44.0`, `three@^0.170.0`, `three.quarks@^0.16.0`
- Dev: **4** → `@gltf-transform/cli`, `@sparticuz/chromium`, `puppeteer`, `vite`
- Imports actually used from src/: **7** external packages

## 🌐 index.html — پێکهاتەی ڕاستەقینە

- <div>: 42 · <button>: 8 · <canvas>: 1 · <script>: 1
- ID ـەکان (28): `#app`, `#loading`, `#load-text`, `#menu`, `#castle-cards`, `#purse`, `#weapon-cards`, `#gear-row`, `#start-btn`, `#hud`, `#hp-player`, `#round-label` …

---
*Agent `security-architect` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*