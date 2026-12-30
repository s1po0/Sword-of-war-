# 🌐 Internationalization Engineer — ڕاپۆرتی agent

> **Persona:** Expert i18n engineer for ICU MessageFormat, CLDR plural rules, RTL and bidirectional layouts, locale-aware date/number/currency formatting, string extraction pipelines, and pseudo-localization testing.
> **Task:** Extract hardcoded Kurdish strings
> **Persona source:** `.claude/agents/engineering-i18n-engineer.md` (13,971 bytes) · **Mode:** real tools, deterministic brain

## 🌐 Hardcoded Kurdish strings (need locale extraction)

- Total: **49** in **6** files

### `src/main.js` (18)
- `32`: ui.loadText('ئامادەکردنی فیزیک...');
- `62`: ui.loadText('دابەزاندنی مۆدێلەکان...');
- `83`: ui.loadText('بارکردنی ' + def.name + '...');
- `227`: if (def === player) ui.banner('پاڕی! 🛡️', 'ئێستا لێی بدە', 800);
- `286`: if (guard && foe === enemy) ui.banner('بەرگرییەکەیت شکاند! 🦶', '', 800);

### `src/config.js` (13)
- `63`: { id: 'arena', name: 'قەڵای خوێناوی', nameEn: 'Blood Keep' },
- `64`: { id: 'zakho', name: 'پردی دەلال — زاخۆ', nameEn: 'Delal Bridge, Zakho' },
- `65`: { id: 'fort', file: 'castle_fort.glb', name: 'قەڵای ڕۆمانی', nameEn: 'Roman Fort', footprint: 72 },
- `66`: { id: 'larache', file: 'castle_larache.glb', name: 'قەڵای لاراش', nameEn: 'Larache Castle', footprint: 58 },
- `67`: { id: 'guimaraes', file: 'castle_guimaraes.glb', name: 'قەڵای گیمارایش', nameEn: 'Guimarães Castle', footprint: 52 },

### `src/ui.js` (10)
- `17`: if (!owns(k)) { if (buy(k)) this.refreshShop(); else this.banner('زێڕت کەمە 🪙'); return; }
- `46`: stat('خێرایی', w.speedMul / 1.3) + stat('زیان', w.dmgMul / 1.4) + stat('درێژی', w.length / 1.3);
- `48`: if (!owns(w.id)) { if (!buy(w.id)) { this.banner('زێڕت کەمە 🪙'); return; } }
- `68`: document.getElementById('purse').textContent = `🪙 ${career.gold}   ⚔️ شەڕی ${career.fight}/${FIGHTS}   🏆 ${career.cups
- `96`: this.el['round-label'].textContent = 'شەڕی ' + round;

### `src/enemy.js` (4)
- `10`: { name: 'توندوتیژ', aggression: 1.25, block: 0.6, feint: 0.08, cooldown: 0.75, attackCost: 22, regen: 24 },
- `11`: { name: 'بەرگریکار', aggression: 0.75, block: 1.7, feint: 0.1, cooldown: 1.15, attackCost: 18, regen: 26 },
- `12`: { name: 'فێڵباز', aggression: 1, block: 1, feint: 0.45, cooldown: 1, attackCost: 18, regen: 24 },
- `15`: const BOSS_STYLE = { name: 'سەرۆک ☠️', aggression: 1.55, block: 0.85, feint: 0.18, cooldown: 0.6, attackCost: 20, regen:

### `src/quality.js` (3)
- `5`: { id: 'low', name: 'نزم', ratio: 0.8, post: false, msaa: 0, shadow: 0, lights: false },
- `6`: { id: 'medium', name: 'مامناوەند', ratio: 1, post: true, msaa: 0, shadow: 1024, lights: true },
- `7`: { id: 'high', name: 'بەرز', ratio: 1.5, post: true, msaa: 2, shadow: 2048, lights: true },

### `src/mobile.js` (1)
- `16`: hint.textContent = '📱↻ مۆبایلەکەت پاڵ بخە';


---
*Agent `i18n-engineer` — worker thread ـی جیا، ئامرازی ڕاستەقینە لەسەر ئەم ریپۆیە.*