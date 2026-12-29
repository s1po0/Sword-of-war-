import { career, owns, buy, PRICES, FIGHTS } from './career.js';
export class UI {
  constructor() {
    this.el = {};
    for (const id of ['loading', 'load-text', 'menu', 'weapon-cards', 'castle-cards', 'start-btn', 'hud',
      'hp-player', 'hp-enemy', 'stamina', 'round-label', 'banner', 'banner-title', 'banner-sub',
      'end', 'end-title', 'end-sub', 'restart-btn', 'vignette', 'mute-btn', 'fps', 'hint']) {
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
}
