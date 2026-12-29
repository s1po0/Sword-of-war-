// Original battle music made in the browser: a daf beat, a drone and a reed-pipe tune.
const BEAT = 0.21;
// D Hijaz. 0 is a rest.
const TUNE = [294, 0, 311, 370, 392, 370, 311, 294, 440, 0, 392, 370, 392, 440, 466, 440, 392, 370, 311, 370, 294, 0, 294, 0];
const DAF = 'D..t.tD.t..t'; // D: deep stroke, t: rim

export function startMusic(ctx, out) {
  const bus = ctx.createGain();
  bus.gain.value = 0.35;
  bus.connect(out);
  const noise = ctx.createBuffer(1, ctx.sampleRate / 10, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;

  const tone = (type, freq, t, dur, peak, cutoff) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(bus);
    o.start(t);
    o.stop(t + dur + 0.05);
  };
  const drum = (deep, t) => {
    if (deep) tone('sine', 82, t, 0.28, 0.5, 400);
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise;
    f.type = 'bandpass';
    f.frequency.value = deep ? 500 : 3200;
    g.gain.value = deep ? 0.35 : 0.18;
    n.connect(f).connect(g).connect(bus);
    n.start(t);
  };

  let step = 0, next = ctx.currentTime + 0.1;
  setInterval(() => {
    if (ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // the tab was asleep
    while (next < ctx.currentTime + 0.3) {
      const d = DAF[step % DAF.length];
      if (d !== '.') drum(d === 'D', next);
      if (step % 24 === 0) tone('sawtooth', 73.4, next, BEAT * 24, 0.09, 350);
      // The pipe plays every other round, leaving room for the clash of steel.
      const note = TUNE[step % TUNE.length];
      if (note && Math.floor(step / TUNE.length) % 2 === 1) tone('square', note, next, BEAT * 1.4, 0.07, 1700);
      step++;
      next += BEAT;
    }
  }, 100);
}
