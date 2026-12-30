// Procedural normal maps baked from canvas heightfields — micro-detail for the
// canvas-textured PBR surfaces (S10 realism pack, ARM-map concept from the
// Threejs-realistic-rendering reference: roughness/normal detail per material).
import * as THREE from 'three';

// Sobel-ish finite difference: height canvas -> tangent-space normal map.
function normalFromHeight(heightCanvas, strength = 2.2) {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
    const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const inv = 1 / Math.hypot(dx, dy, 1);
    const i = (y * w + x) * 4;
    d[i] = (-dx * inv * 0.5 + 0.5) * 255;
    d[i + 1] = (-dy * inv * 0.5 + 0.5) * 255;
    d[i + 2] = (inv * 0.5 + 0.5) * 255;
    d[i + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Tileable water-ripple normals for Water.js: wrapped sine ripples + fine chop.
export function riverNormals(seed = 37, size = 256, strength = 1.6) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const img = x.createImageData(size, size);
  const H = new Float32Array(size * size);
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 6; i++) {
    const amp = 7 + rnd() * 11, kx = 1 + ((rnd() * 4) | 0), ky = 1 + ((rnd() * 4) | 0), ph = rnd() * Math.PI * 2;
    for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++)
      H[yy * size + xx] += amp * Math.sin((xx * kx * 2 * Math.PI) / size + (yy * ky * 1.4 * 2 * Math.PI) / size + ph);
  }
  let mn = 1e9, mx = -1e9;
  for (const v of H) { if (v < mn) mn = v; if (v > mx) mx = v; }
  const d = img.data;
  for (let i = 0; i < H.length; i++) { const v = ((H[i] - mn) / (mx - mn)) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  x.putImageData(img, 0, 0);
  return normalFromHeight(c, strength);
}

// Rounded river-stones in mortar rows — the Khabur bank / bridge courses.
export function cobbleNormal(seed = 21, size = 256, strength = 2.4) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  x.fillStyle = '#181818'; // mortar groove
  x.fillRect(0, 0, size, size);
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const rows = 8, rh = size / rows;
  for (let r = 0; r < rows; r++) {
    let px = -rnd() * 40;
    while (px < size) {
      const w = 34 + rnd() * 44, hh = rh * (0.58 + rnd() * 0.3);
      const cx = px + w / 2, cy = r * rh + rh / 2;
      const g = x.createRadialGradient(cx, cy, 2, cx, cy, w / 2);
      g.addColorStop(0, '#e9e9e9');
      g.addColorStop(0.72, '#a8a8a8');
      g.addColorStop(1, '#181818');
      x.fillStyle = g;
      x.beginPath();
      x.ellipse(cx, cy, w / 2, hh / 2, 0, 0, Math.PI * 2);
      x.fill();
      px += w + 3 + rnd() * 5;
    }
  }
  x.globalAlpha = 0.12; // fine grain so the highlight never looks plastic
  for (let i = 0; i < 1600; i++) {
    const v = (rnd() * 255) | 0;
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(rnd() * size, rnd() * size, 1.5, 1.5);
  }
  x.globalAlpha = 1;
  return normalFromHeight(c, strength);
}

// Weathered boulder noise — lumps and pits for the riverside rocks.
export function rockNormal(seed = 33, size = 256, strength = 1.7) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  x.fillStyle = '#808080';
  x.fillRect(0, 0, size, size);
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 90; i++) {
    const r = 8 + rnd() * 30, cx = rnd() * size, cy = rnd() * size;
    const up = rnd() > 0.4;
    const g = x.createRadialGradient(cx, cy, 1, cx, cy, r);
    g.addColorStop(0, up ? '#c8c8c8' : '#282828');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 0.18;
  for (let i = 0; i < 2200; i++) {
    const v = (rnd() * 255) | 0;
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(rnd() * size, rnd() * size, 1.3, 1.3);
  }
  x.globalAlpha = 1;
  return normalFromHeight(c, strength);
}
