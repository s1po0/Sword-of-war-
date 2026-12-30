// Delal bridge over the Khabur at Zakho, built in code: a riverbank to fight on, the bridge behind.
import * as THREE from 'three';
import { buildFire } from './atmosphere.js';
import { cobbleNormal, rockNormal } from './normals.js';

export function buildZakho(scene) {
  const g = new THREE.Group();
  g.visible = false;
  scene.add(g);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const speckle = (base, dots, repeat) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = base;
    x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { x.fillStyle = dots[i % dots.length]; x.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 5, 2 + rnd() * 4); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const mat = (map, extra = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, ...extra });
  const add = (geo, m, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.receiveShadow = true;
    g.add(o);
    return o;
  };

  const earth = mat(speckle('#7a6647', ['#8d7a57', '#5f4d35', '#a08f6c', '#6b6b4a'], 6), { normalMap: cobbleNormal(21) });
  earth.normalMap.repeat.set(6, 6);
  const bank = add(new THREE.CircleGeometry(13, 64), earth);
  bank.rotation.x = -Math.PI / 2;
  const water = new THREE.MeshStandardMaterial({ color: 0x1f5a55, metalness: 0.6, roughness: 0.18 });
  add(new THREE.PlaneGeometry(200, 60), water, 0, -0.05, -40).rotation.x = -Math.PI / 2;
  add(new THREE.PlaneGeometry(200, 120), earth, 0, -0.12, 30).rotation.x = -Math.PI / 2;

  // Continuum-style night water: a moonlight road on the Khabur, breathing with the ripples.
  const roadTex = (() => {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const x = c.getContext('2d');
    const grad = x.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(200,215,255,0)');
    grad.addColorStop(0.5, 'rgba(200,215,255,0.55)');
    grad.addColorStop(1, 'rgba(200,215,255,0)');
    x.fillStyle = grad;
    x.fillRect(24, 0, 16, 256);
    x.globalAlpha = 0.35;
    for (let i = 0; i < 40; i++) x.fillRect(14 + rnd() * 36, rnd() * 256, 2, 6 + rnd() * 14);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const moonDir = new THREE.Vector3(-6, 10, -4).normalize();
  const moonRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 34),
    new THREE.MeshBasicMaterial({ map: roadTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  moonRoad.rotation.x = -Math.PI / 2;
  moonRoad.rotation.z = Math.atan2(moonDir.x, moonDir.z) + Math.PI;
  moonRoad.position.set(moonDir.x * 24, 0.02, -40 + moonDir.z * 24);
  g.add(moonRoad);
  // The bridge: one great arch with smaller uneven ones, under a humped roadway.
  const deck = (x) => 3.2 + 5.6 * Math.exp(-((x / 10) ** 2));
  const wall = new THREE.Shape();
  wall.moveTo(-30, 0);
  const arches = [[-23, 2], [-16, 2.8], [0, 7], [13, 3], [20, 2.3], [26, 1.6]];
  for (const [cx, r] of arches) {
    wall.lineTo(cx - r, 0);
    // Slightly pointed arch.
    wall.quadraticCurveTo(cx - r, r * 0.85, cx, r);
    wall.quadraticCurveTo(cx + r, r * 0.85, cx + r, 0);
  }
  wall.lineTo(30, 0);
  for (let x = 30; x >= -30; x -= 1) wall.lineTo(x, deck(x));
  const stone = speckle('#b39b72', ['#c7b38a', '#97805a', '#d3c29c', '#8a7452'], 0.25);
  add(new THREE.ExtrudeGeometry(wall, { depth: 3, bevelEnabled: false, curveSegments: 24 }), mat(stone), 0, 0, -23).castShadow = true;
  // Ring stones round each arch and kerb stones along the top.
  const block = new THREE.BoxGeometry(1, 1, 1);
  const blocks = [];
  for (const [cx, r] of arches) {
    const curve = new THREE.QuadraticBezierCurve(new THREE.Vector2(-r, 0), new THREE.Vector2(-r, r * 0.85), new THREE.Vector2(0, r));
    const n = Math.ceil(r * 3);
    for (let i = 0; i <= n; i++) {
      const p = curve.getPoint(i / n), t = curve.getTangent(i / n);
      for (const s of [1, -1]) blocks.push([cx + p.x * s, p.y, -19.9, Math.atan2(t.y, t.x * s), 0.34, 0.5]);
    }
  }
  for (let x = -29.5; x < 30; x += 0.75) blocks.push([x, deck(x) + 0.2, -20.2, Math.atan(deck(x + 0.1) - deck(x)) * 1, 0.7, 0.42]);
  const stones = new THREE.InstancedMesh(block, new THREE.MeshStandardMaterial({ roughness: 0.92, normalMap: cobbleNormal(45) }), blocks.length);
  const d = new THREE.Object3D(), tint = new THREE.Color();
  blocks.forEach(([x, y, z, a, w, h], i) => {
    d.position.set(x, y, z);
    d.rotation.set(0, 0, a);
    d.scale.set(w, h, 0.5);
    d.updateMatrix();
    stones.setMatrixAt(i, d.matrix);
    stones.setColorAt(i, tint.setHSL(0.09, 0.28, 0.38 + rnd() * 0.22));
  });
  g.add(stones);

  // Rocks round the bank and the mountains behind.
  const rock = new THREE.MeshStandardMaterial({ color: 0x6e6252, roughness: 1, flatShading: true, normalMap: rockNormal(33) });
  rock.normalMap.repeat.set(2.5, 2.5);
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2, r = 10.5 + rnd() * 3;
    const o = add(new THREE.DodecahedronGeometry(0.2 + rnd() * 0.6), rock, Math.cos(a) * r, 0.1, Math.sin(a) * r);
    o.rotation.set(rnd() * 3, rnd() * 3, 0);
  }
  const hill = new THREE.MeshStandardMaterial({ color: 0x5c5a45, roughness: 1, flatShading: true });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    add(new THREE.ConeGeometry(16 + rnd() * 10, 9 + rnd() * 12, 7), hill, Math.cos(a) * 68, 3, Math.sin(a) * 68);
  }

  // Night braziers: iron bowls on posts along the bank, flickering lights and quarks embers.
  const iron = new THREE.MeshStandardMaterial({ color: 0x2a231c, roughness: 0.7, metalness: 0.4 });
  const bowlSpots = [[5.5, -7.5], [-6.5, -9.5], [1.5, -12.5]];
  const brazierLights = [];
  for (const [x, z] of bowlSpots) {
    add(new THREE.CylinderGeometry(0.05, 0.09, 1.5, 7), iron, x, 0.75, z);
    add(new THREE.CylinderGeometry(0.22, 0.14, 0.22, 9), iron, x, 1.56, z);
    const l = new THREE.PointLight(0xff7a22, 11, 9, 1.8);
    l.position.set(x, 1.85, z);
    g.add(l);
    brazierLights.push(l);
  }
  const fire = buildFire(g, bowlSpots.map(([x, z]) => [x, 1.7, z]));

  // Ground mist hugging the bank: soft quads drifting sideways, only alive at night.
  const mistTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const grad = x.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(158,178,210,0.5)');
    grad.addColorStop(1, 'rgba(158,178,210,0)');
    x.fillStyle = grad;
    x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const mists = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(7 + rnd() * 6, 2.6), new THREE.MeshBasicMaterial({
      map: mistTex, transparent: true, opacity: 0, depthWrite: false, fog: false,
    }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rnd() * Math.PI;
    m.position.set((rnd() - 0.5) * 22, 0.14 + rnd() * 0.2, -6 - rnd() * 14);
    m.userData.vx = 0.12 + rnd() * 0.2;
    g.add(m);
    mists.push(m);
  }

  // Wet ground + water shimmer as the rain settles in.
  g.setWet = (k) => {
    earth.color.setRGB(1 - 0.3 * k, 1 - 0.3 * k, 1 - 0.28 * k);
    earth.roughness = 0.95 - 0.45 * k;
    water.roughness = 0.18 - 0.08 * k;
    water.metalness = 0.6 + 0.15 * k;
  };

  g.update = (t, dt) => {
    fire.update(dt);
    brazierLights.forEach((l, i) => { l.intensity = 10 + 2.2 * Math.sin(t * 9 + i * 2.4) + Math.sin(t * 23 + i); });
    moonRoad.material.opacity = 0.4 + 0.14 * Math.sin(t * 1.3); // moonlight breathes on the water
    for (const m of mists) {
      m.position.x += m.userData.vx * dt;
      if (m.position.x > 14) m.position.x = -14;
      m.material.opacity = 0.24 + 0.1 * Math.sin(t * 0.7 + m.position.z);
    }
  };
  return g;
}
