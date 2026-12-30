import { startMusic } from './music.js';
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.lastWhoosh = 0;
  }

  ensure() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
    startMusic(this.ctx, this.master);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  noiseBuffer(dur) {
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  startAmbient() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(3);
    src.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 240;
    const g = this.ctx.createGain();
    g.gain.value = 0.045;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoG = this.ctx.createGain();
    lfoG.gain.value = 0.02;
    lfo.connect(lfoG).connect(g.gain);
    src.connect(lp).connect(g).connect(this.master);
    src.start();
    lfo.start();
  }

  // Looping rain hiss behind a bandpass; fades in/out so map switches never click.
  rain(on) {
    if (!this.ctx) return;
    if (on && !this.rainNode) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(4);
      src.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 0.45;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      src.connect(bp).connect(g).connect(this.master);
      src.start();
      this.rainNode = { src, g };
    }
    if (this.rainNode) {
      const target = on ? 0.055 : 0;
      const g = this.rainNode.g.gain;
      g.cancelScheduledValues(this.ctx.currentTime);
      g.setTargetAtTime(target, this.ctx.currentTime, 0.8);
    }
  }

  env(g, t0, peak, dur) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  clang(intensity = 1) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const freqs = [720, 1180, 1750, 2640];
    freqs.forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * (0.97 + Math.random() * 0.06);
      const g = this.ctx.createGain();
      this.env(g, t0, 0.16 * intensity / (i + 1), 0.3 + i * 0.06);
      o.connect(g).connect(this.master);
      o.start(t0);
      o.stop(t0 + 0.6);
    });
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer(0.05);
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    const ng = this.ctx.createGain();
    this.env(ng, t0, 0.2 * intensity, 0.05);
    n.connect(hp).connect(ng).connect(this.master);
    n.start(t0);
  }

  whoosh(speed) {
    if (!this.ctx) return;
    const now = performance.now();
    if (now - this.lastWhoosh < 260) return;
    this.lastWhoosh = now;
    const t0 = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer(0.22);
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(320, t0);
    bp.frequency.exponentialRampToValueAtTime(1400, t0 + 0.16);
    const g = this.ctx.createGain();
    this.env(g, t0, Math.min(0.22, (speed - 7) * 0.03), 0.2);
    n.connect(bp).connect(g).connect(this.master);
    n.start(t0);
  }

  thud(intensity = 1) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(95, t0);
    o.frequency.exponentialRampToValueAtTime(48, t0 + 0.12);
    const g = this.ctx.createGain();
    this.env(g, t0, 0.3 * intensity, 0.14);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + 0.2);
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer(0.08);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    const ng = this.ctx.createGain();
    this.env(ng, t0, 0.18 * intensity, 0.08);
    n.connect(lp).connect(ng).connect(this.master);
    n.start(t0);
  }

  hurt() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(190, t0);
    o.frequency.exponentialRampToValueAtTime(85, t0 + 0.14);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const g = this.ctx.createGain();
    this.env(g, t0, 0.1, 0.16);
    o.connect(lp).connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + 0.2);
  }

  death() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(70, t0);
    o.frequency.exponentialRampToValueAtTime(35, t0 + 0.6);
    const g = this.ctx.createGain();
    this.env(g, t0, 0.3, 0.7);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + 0.8);
    this.thud(1.4);
  }

  step() {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer(0.045);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = this.ctx.createGain();
    this.env(g, t0, 0.06, 0.05);
    n.connect(lp).connect(g).connect(this.master);
    n.start(t0);
  }

  fanfare(win) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const notes = win ? [392, 523, 659, 784] : [330, 262, 196];
    notes.forEach((f, i) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = this.ctx.createGain();
      this.env(g, t0 + i * 0.16, 0.14, 0.4);
      o.connect(g).connect(this.master);
      o.start(t0 + i * 0.16);
      o.stop(t0 + i * 0.16 + 0.5);
    });
  }
}
