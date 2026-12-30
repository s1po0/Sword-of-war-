import { career, owns, buy, PRICES, FIGHTS } from './career.js';
export class UI {
  constructor() {
    this.el = {};
    for (const id of ['loading', 'load-text', 'menu', 'weapon-cards', 'castle-cards', 'start-btn', 'hud',
      'hp-player', 'hp-enemy', 'stamina', 'round-label', 'banner', 'banner-title', 'banner-sub',
      'end', 'end-title', 'end-sub', 'restart-btn', 'vignette', 'mute-btn', 'fps', 'hint', 'minimap']) {
      this.el[id] = document.getElementById(id);
    }
    this.bannerTimer = null;
    this.selected = 'medieval';
    this.selectedCastle = 'arena';
    this.gear = { shield: false, armor: false, kurdish: false };
    for (const b of document.querySelectorAll('[data-gear]')) {
      b.addEventListener('click', () => {
        const k = b.dataset.gear;
        if (!owns(k)) { if (buy(k)) this.refreshShop(); else this.banner('زێڕت کەمە 🪙'); return; }
        this.gear[k] = !this.gear[k];
        b.classList.toggle('selected', this.gear[k]);
      });
    }
    this.onStart = null;
    this.onRestart = null;
    this.el['start-btn'].addEventListener('click', () => this.onStart && this.onStart(this.selected));
    this.el['restart-btn'].addEventListener('click', () => this.onRestart && this.onRestart());
    this.el['mute-btn'].addEventListener('click', () => {
      if (this.onMute) {
        const muted = this.onMute();
        this.el['mute-btn'].textContent = muted ? '🔇' : '🔊';
      }
    });
  }

  loadText(t) { this.el['load-text'].textContent = t; }
  hideLoading() { this.el.loading.style.display = 'none'; }

  buildWeaponCards(weapons) {
    const wrap = this.el['weapon-cards'];
    wrap.innerHTML = '';
    for (const w of weapons) {
      const card = document.createElement('div');
      card.dataset.id = w.id;
      card.className = 'weapon-card' + (w.id === this.selected ? ' selected' : '');
      const stat = (label, v) => `<div class="stat"><span>${label}</span><div class="statbar"><i style="width:${Math.round(v * 100)}%"></i></div></div>`;
      card.innerHTML = `<div class="wname">${w.name}</div><div class="wname-en">${w.nameEn}</div>` +
        stat('خێرایی', w.speedMul / 1.3) + stat('زیان', w.dmgMul / 1.4) + stat('درێژی', w.length / 1.3);
      card.addEventListener('click', () => {
        if (!owns(w.id)) { if (!buy(w.id)) { this.banner('زێڕت کەمە 🪙'); return; } }
        this.selected = w.id;
        wrap.querySelectorAll('.weapon-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
      });
      card.insertAdjacentHTML('beforeend', '<div class="price"></div>');
      wrap.appendChild(card);
    }
    this.refreshShop();
  }

  // Price tags, purse and cup progress.
  refreshShop() {
    for (const c of this.el['weapon-cards'].children) {
      c.querySelector('.price').textContent = owns(c.dataset.id) ? '✓' : `🔒 ${PRICES[c.dataset.id]} 🪙`;
    }
    for (const b of document.querySelectorAll('[data-gear]')) {
      b.dataset.label ||= b.textContent;
      b.textContent = owns(b.dataset.gear) ? b.dataset.label : `${b.dataset.label} 🔒 ${PRICES[b.dataset.gear]}`;
    }
    document.getElementById('purse').textContent = `🪙 ${career.gold}   ⚔️ شەڕی ${career.fight}/${FIGHTS}   🏆 ${career.cups}`;
  }

  buildCastleCards(castles) {
    const wrap = this.el['castle-cards'];
    if (!wrap) return;
    wrap.innerHTML = '';
    for (const c of castles) {
      const card = document.createElement('div');
      card.className = 'castle-card' + (c.id === this.selectedCastle ? ' selected' : '');
      card.innerHTML = `<div class="wname">${c.name}</div><div class="wname-en">${c.nameEn}</div>`;
      card.addEventListener('click', () => {
        this.selectedCastle = c.id;
        wrap.querySelectorAll('.castle-card').forEach((x) => x.classList.remove('selected'));
        card.classList.add('selected');
      });
      wrap.appendChild(card);
    }
  }

  showMenu() { if (this.el['weapon-cards'].children.length) this.refreshShop(); this.el.menu.style.display = 'flex'; this.el.hud.style.display = 'none'; this.el.end.style.display = 'none'; }
  hideMenu() { this.el.menu.style.display = 'none'; }
  showHUD() { this.el.hud.style.display = 'block'; }

  updateHUD(pHp, eHp, stamina, round) {
    this.el['hp-player'].style.width = Math.max(0, pHp) + '%';
    this.el['hp-enemy'].style.width = Math.max(0, eHp) + '%';
    this.el.stamina.style.width = Math.max(0, stamina) + '%';
    this.el['round-label'].textContent = 'شەڕی ' + round;
  }

  // First-run tutorial: four hint cards, each fades as the player actually does the thing.
  showTutorial(steps) {
    if (this.tutorial) return;
    const wrap = document.createElement('div');
    wrap.id = 'tutorial';
    const ICONS = { move: '🕹️', swing: '⚔️', block: '🛡️', kick: '🦶' };
    for (const [key, text] of steps) {
      const row = document.createElement('div');
      row.className = 'tut-row';
      row.dataset.tut = key;
      row.innerHTML = `<b>${ICONS[key] ?? '•'}</b><span>${text}</span>`;
      wrap.appendChild(row);
    }
    document.body.appendChild(wrap);
    this.tutorial = wrap;
  }
  tutorialDone(key) {
    const row = this.tutorial?.querySelector(`[data-tut="${key}"]`);
    if (!row || row.classList.contains('done')) return;
    row.classList.add('done');
    if (this.tutorial.querySelectorAll('.tut-row:not(.done)').length === 0) {
      this.tutorial.style.opacity = '0';
      setTimeout(() => this.tutorial.remove(), 700);
      this.tutorial = null;
      try { localStorage.setItem('sow-tut', '1'); } catch (e) { /* private mode */ }
    }
  }

  banner(title, sub = '', ms = 1800) {
    this.el['banner-title'].textContent = title;
    this.el['banner-sub'].textContent = sub;
    this.el.banner.style.opacity = '1';
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { this.el.banner.style.opacity = '0'; }, ms);
  }

  flash() {
    this.el.vignette.style.opacity = '1';
    setTimeout(() => { this.el.vignette.style.opacity = '0'; }, 220);
  }

  showEnd(win, round, pay) {
    this.el['end-title'].textContent = win ? '🏆 سەرکەوتن!' : '💀 تۆڕا!';
    this.el['end-sub'].textContent = win
      ? `ڕاوندی ${round} تەواو بوو — دوژمنەکە کەوت`
      : 'دوژمنەکە ئەمجارە براوە بوو';
    this.el['end-sub'].textContent += `  +${pay.gold} 🪙`;
    if (pay.champion) this.el['end-title'].textContent = '👑 پاڵەوانی تورنۆمێنت!';
    this.el['restart-btn'].textContent = win ? 'ڕاوندی داهاتوو ⚔️' : 'دووبارە هەوڵ بدەوە ⚔️';
    this.el.end.style.display = 'flex';
  }

  hideEnd() { this.el.end.style.display = 'none'; }
  setFps(v) { this.el.fps.textContent = v + ' fps'; }

  // Top-down minimap: arena ring, bridge arc when at Delal, both fighters + facing ticks.
  updateMinimap(pPos, ePos, pYaw, enemyAlive, night = false) {
    const c = this.el.minimap;
    if (!c) return;
    const g = c.getContext('2d'), S = c.width, R = S / 2 - 8, K = R / 7.5; // CFG.arenaRadius = 7.5
    g.clearRect(0, 0, S, S);
    g.save();
    g.translate(S / 2, S / 2);
    g.strokeStyle = night ? '#2c3d5e' : '#5a4a3a';
    g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2); g.stroke();
    // Delal bridge deck runs behind the fighter circle (z ~ -20 world → up on the map)
    if (night) {
      g.strokeStyle = '#7a6a52';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(-R * 1.35, -R * 1.9); g.quadraticCurveTo(0, -R * 1.45, R * 1.35, -R * 1.9); g.stroke();
    }
    const dot = (pos, color, yaw) => {
      const x = pos.x * K, y = pos.z * K;
      g.fillStyle = color;
      g.beginPath(); g.arc(x, y, 4.2, 0, Math.PI * 2); g.fill();
      if (yaw !== undefined) {
        g.strokeStyle = color; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x, y);
        g.lineTo(x + Math.sin(yaw) * 9, y + Math.cos(yaw) * -9);
        g.stroke();
      }
    };
    if (enemyAlive && ePos) dot(ePos, '#e05050');
    dot(pPos, '#5aa0ff', pYaw);
    g.restore();
  }
}
