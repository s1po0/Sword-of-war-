// Phone behaviour: stay quiet in the background, keep the screen awake, ask for landscape.
export function initMobile(audio) {
  let lock = null;
  const awake = async () => {
    if (document.hidden || (lock && !lock.released)) return;
    try { lock = await navigator.wakeLock?.request('screen'); } catch { /* battery saver refuses */ }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.ctx?.suspend();
    else { audio.ctx?.resume(); awake(); }
  });
  addEventListener('pointerdown', awake);

  const hint = document.createElement('div');
  hint.id = 'rotate-hint';
  hint.textContent = '📱↻ مۆبایلەکەت پاڵ بخە';
  document.body.append(hint);
}
