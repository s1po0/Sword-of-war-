// Touch controls: left half = movement stick, right half = sword, two buttons = thrust / block.
export function initTouch(ctrl, dom) {
  if (!matchMedia('(pointer: coarse)').matches) return;
  document.body.classList.add('touch');
  ctrl.touch = true;
  const ui = document.createElement('div');
  ui.id = 'touch-ui';
  ui.innerHTML = '<div id="stick"><i></i></div><button id="t-kick">🦶</button><button id="t-thrust">🗡️</button><button id="t-block">🛡️</button>';
  document.body.appendChild(ui);
  const stick = ui.querySelector('#stick');
  const knob = stick.firstChild;
  let moveId = null, swordId = null, ox = 0, oy = 0, sx = 0, sy = 0, startX = 0, startY = 0, startT = 0;

  const setKeys = (x, y) => {
    const set = (code, on) => (on ? ctrl.keys.add(code) : ctrl.keys.delete(code));
    set('KeyW', y < -0.3); set('KeyS', y > 0.3);
    set('KeyA', x < -0.3); set('KeyD', x > 0.3);
    set('ShiftLeft', Math.hypot(x, y) > 0.95);
  };

  dom.style.touchAction = 'none';
  dom.addEventListener('pointerdown', (e) => {
    if (e.clientX < innerWidth / 2 && moveId === null) {
      moveId = e.pointerId; ox = e.clientX; oy = e.clientY;
      stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; stick.style.display = 'block';
    } else if (swordId === null) {
      swordId = e.pointerId; sx = e.clientX; sy = e.clientY;
      startX = sx; startY = sy; startT = e.timeStamp;
      ctrl.mouse.set(0.15, -0.1); // every drag starts from the middle
    }
    dom.setPointerCapture(e.pointerId);
  });
  dom.addEventListener('pointermove', (e) => {
    if (e.pointerId === moveId) {
      let x = (e.clientX - ox) / 55, y = (e.clientY - oy) / 55;
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      knob.style.transform = `translate(${x * 40}px, ${y * 40}px)`;
      setKeys(x, y);
    } else if (e.pointerId === swordId) {
      // Relative drag, so a short swipe swings the whole arc.
      const c = (v) => Math.max(-1, Math.min(1, v));
      ctrl.mouse.set(c(ctrl.mouse.x + ((e.clientX - sx) / innerWidth) * 5), c(ctrl.mouse.y - ((e.clientY - sy) / innerHeight) * 3.5));
      sx = e.clientX; sy = e.clientY;
      ctrl.dragging = e.timeStamp - startT > 120;
    }
  });
  const end = (e) => {
    if (e.pointerId === moveId) { moveId = null; stick.style.display = 'none'; knob.style.transform = ''; setKeys(0, 0); }
    if (e.pointerId === swordId) {
      // Quick flick = directional cut; a slow drag just moves the blade.
      const dx = e.clientX - startX, dy = e.clientY - startY;
      if (e.type === 'pointerup' && e.timeStamp - startT < 300 && Math.hypot(dx, dy) > 45) ctrl.swipe(dx, dy);
      swordId = null;
      ctrl.dragging = false;
    }
  };
  dom.addEventListener('pointerup', end);
  dom.addEventListener('pointercancel', end);

  const hold = (id, prop) => {
    const b = ui.querySelector(id);
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); ctrl[prop] = true; });
    for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { ctrl[prop] = false; });
  };
  hold('#t-thrust', 'lmb');
  hold('#t-kick', 'kickQueued');
  hold('#t-block', 'rmb');
}
