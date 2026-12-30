// Delal bridge over the Khabur at Zakho, built in code: a riverbank to fight on, the bridge behind.
import * as THREE from 'three';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { buildFire } from './atmosphere.js';
import { cobbleNormal, rockNormal, riverNormals } from './normals.js';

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
  bank.position.y = 0.02; // sits just above the terrain sheet so the seam never z-fights

  // ---- S11 super-realistic riverbank ----
  // Heightfield terrain from value-noise fbm (Elderwood / three-terrain pattern):
  // rolling hills round the fight bank, the Khabur channel carved under the water.
  const sstep = (a, b, v) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  let nz = 91;
  const nrnd = () => (nz = (nz * 16807) % 2147483647) / 2147483647;
  const gpts = new Float32Array(256 * 256).map(() => nrnd());
  const vnoise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const gp = (i, j) => gpts[((j & 255) << 8) | (i & 255)];
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return gp(xi, yi) * (1 - u) * (1 - v) + gp(xi + 1, yi) * u * (1 - v) + gp(xi, yi + 1) * (1 - u) * v + gp(xi + 1, yi + 1) * u * v;
  };
  const fbm = (x, y) => { let a = 0.5, s = 0; for (let o = 0; o < 5; o++) { s += a * vnoise(x, y); x *= 2.02; y *= 2.02; a *= 0.5; } return s; };
  const terrainH = (x, z) => {
    const r = Math.hypot(x, z);
    let h = (fbm(x * 0.02 + 9, z * 0.02 + 4) - 0.5) * 16 + (fbm(x * 0.06 + 3, z * 0.06) - 0.5) * 3.2;
    h += sstep(26, 72, r) * 7 * fbm(x * 0.012, z * 0.012); // ridges rise with distance
    h *= 1 - sstep(11, 16, r); // the fight bank stays flat
    const bed = sstep(-9, -15, z) * (1 - sstep(-58, -68, z));
    h = h * (1 - bed) + (-2.7 + (fbm(x * 0.08, z * 0.08) - 0.5)) * bed; // river channel
    if (r < 13) h = Math.min(h, -0.12); // tuck under the bank disc
    else if (r < 15) h = Math.min(h, (r - 13) * 0.6 - 0.12); // smooth bank lip
    return h;
  };
  const tgeo = new THREE.PlaneGeometry(230, 180, 100, 72);
  tgeo.rotateX(-Math.PI / 2);
  const tpos = tgeo.attributes.position;
  const tcol = new Float32Array(tpos.count * 3);
  const cGrass = [0.30, 0.33, 0.17], cRock = [0.44, 0.41, 0.37], cSand = [0.47, 0.41, 0.28], cWet = [0.33, 0.29, 0.20];
  for (let i = 0; i < tpos.count; i++) {
    const x = tpos.getX(i), z = tpos.getZ(i) + 8;
    tpos.setZ(i, z);
    const h = terrainH(x, z);
    tpos.setY(i, h);
    const slope = Math.abs(terrainH(x + 1.2, z) - h) + Math.abs(terrainH(x, z + 1.2) - h);
    let c = cGrass;
    if (h > 6.5 || slope > 1.15) c = cRock;
    if (h < 0.35 && z < -6) c = h < -0.4 ? cWet : cSand;
    if (Math.hypot(x, z) < 13.4) c = cSand;
    const v = 0.88 + vnoise(x * 0.35, z * 0.35) * 0.26;
    tcol[i * 3] = c[0] * v; tcol[i * 3 + 1] = c[1] * v; tcol[i * 3 + 2] = c[2] * v;
  }
  tgeo.setAttribute('color', new THREE.BufferAttribute(tcol, 3));
  tgeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, normalMap: rockNormal(77, 256, 1.3) });
  terrainMat.normalMap.repeat.set(22, 22);
  const terrain = new THREE.Mesh(tgeo, terrainMat);
  terrain.receiveShadow = true;
  g.add(terrain);

  // Reflective water: three.js Water — planar reflection of sky/moon/bridge,
  // wave-normal distortion, sun/moon glints (WaterThreeJS / realism pattern).
  const waterMesh = new Water(new THREE.PlaneGeometry(230, 64), {
    textureWidth: 512, textureHeight: 512,
    waterNormals: riverNormals(37),
    sunDirection: new THREE.Vector3(9, 7, 6).normalize(),
    sunColor: 0xffb27a,
    waterColor: 0x1b4a52,
    distortionScale: 2.6,
    fog: true,
  });
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(0, -0.05, -40);
  waterMesh.material.uniforms.size.value = 3.2;
  g.add(waterMesh);
  let wetK = 0;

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

  // Rocks round the bank.
  const rock = new THREE.MeshStandardMaterial({ color: 0x6e6252, roughness: 1, flatShading: true, normalMap: rockNormal(33) });
  rock.normalMap.repeat.set(2.5, 2.5);
  for (let i = 0; i < 40; i++) {
    const a = rnd() * Math.PI * 2, r = 10.5 + rnd() * 3;
    const o = add(new THREE.DodecahedronGeometry(0.2 + rnd() * 0.6), rock, Math.cos(a) * r, 0.1, Math.sin(a) * r);
    o.rotation.set(rnd() * 3, rnd() * 3, 0);
  }

  // ---- Wind-blown GPU-instanced grass (GrassSystemThreeJS pattern): one
  // InstancedMesh, wind injected via onBeforeCompile, glued to terrainH. ----
  const blade = (() => {
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(
      [-0.035, 0, 0, 0.035, 0, 0, -0.02, 0.32, 0, 0.02, 0.32, 0, 0, 0.66, 0], 3));
    bg.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 0.48, 1, 0.48, 0.5, 1], 2));
    bg.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 4]);
    bg.computeVertexNormals();
    return bg;
  })();
  const grassTime = { value: 0 };
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  grassMat.onBeforeCompile = (s) => {
    s.uniforms.uTime = grassTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 ip = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
          float ph = ip.x * 2.6 + ip.y * 1.9;
          float bend = uv.y * uv.y;
          transformed.x += (sin(uTime * 1.7 + ph) * 0.16 + sin(uTime * 3.7 + ph * 1.7) * 0.05) * bend;
          transformed.z += cos(uTime * 1.3 + ph * 1.3) * 0.10 * bend;
        #endif`);
  };
  const dummy = new THREE.Object3D();
  const gcol = new THREE.Color();
  const plantBlades = (mesh, count, spot, tint, sMinY, sMaxY) => {
    for (let i = 0; i < count; i++) {
      const [x, z] = spot();
      const y = terrainH(x, z);
      if (y < -0.45 || Math.hypot(x, z) < 8.5) { i--; continue; } // never in the river or the fight ring
      dummy.position.set(x, y - 0.02, z);
      dummy.rotation.set(0, nrnd() * Math.PI * 2, (nrnd() - 0.5) * 0.3);
      dummy.scale.set(0.8 + nrnd() * 0.6, sMinY + nrnd() * (sMaxY - sMinY), 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, gcol.setHSL(tint[0] + nrnd() * tint[1], 0.4 + nrnd() * 0.15, 0.24 + nrnd() * 0.14));
    }
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  const grass = new THREE.InstancedMesh(blade, grassMat, 5400);
  plantBlades(grass, 5400,
    () => (nrnd() < 0.5 ? [-16 + nrnd() * 32, -11.2 + nrnd() * 2.4] : (() => { const a = nrnd() * Math.PI * 2, r = 13.6 + nrnd() * 3.4; return [Math.cos(a) * r, Math.sin(a) * r]; })()),
    [0.13, 0.07], 0.7, 1.5);
  const reeds = new THREE.InstancedMesh(blade, grassMat.clone(), 750);
  reeds.material.onBeforeCompile = grassMat.onBeforeCompile;
  plantBlades(reeds, 750,
    () => [-18 + nrnd() * 36, -11.8 + nrnd() * 2.2],
    [0.26, 0.05], 1.7, 2.7);

  // Riverside poplars (Zakho's signature): trunk + layered leaf cards (Elderwood pattern).
  const leafTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    for (let i = 0; i < 170; i++) {
      const cx = 16 + nrnd() * 96, cy = 10 + nrnd() * 108, r = 6 + nrnd() * 13;
      const gr = x.createRadialGradient(cx, cy, 1, cx, cy, r);
      const v = (30 + nrnd() * 46) | 0;
      gr.addColorStop(0, `rgba(${v + 18},${v + 30},${(v * 0.6) | 0},0.95)`);
      gr.addColorStop(1, `rgba(${v},${v + 12},${(v * 0.5) | 0},0)`);
      x.fillStyle = gr;
      x.beginPath();
      x.arc(cx, cy, r, 0, Math.PI * 2);
      x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3d30, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9, color: 0x9db07a });
  for (const [tx, tz] of [[-18, 10], [-26, 2], [21, 8], [28, -2], [-12, 20], [14, 22], [-32, -4], [34, 4]]) {
    const y = terrainH(tx, tz), hgt = 5 + nrnd() * 3;
    add(new THREE.CylinderGeometry(0.14, 0.3, hgt, 7), trunkMat, tx, y + hgt / 2 - 0.15, tz);
    for (let L = 0; L < 4; L++) {
      const lp = new THREE.Mesh(new THREE.PlaneGeometry(3.6 - L * 0.5, 4.8 - L * 0.6), leafMat);
      lp.position.set(tx, y + hgt * 0.5 + L * 1.15, tz);
      lp.rotation.y = L * 0.9 + nrnd() * 0.5;
      g.add(lp);
    }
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

  // Wet ground + water response as the rain settles in.
  g.setWet = (k) => {
    earth.color.setRGB(1 - 0.3 * k, 1 - 0.3 * k, 1 - 0.28 * k);
    earth.roughness = 0.95 - 0.45 * k;
    wetK = k;
  };

  const wu = waterMesh.material.uniforms;
  const _duskDir = new THREE.Vector3(9, 7, 6).normalize();
  const _moonDir = new THREE.Vector3(-6, 10, -4).normalize();
  const _sunC = new THREE.Color(0xffb27a), _moonC = new THREE.Color(0xaac6ff);
  const _duskW = new THREE.Color(0x1b4a52), _nightW = new THREE.Color(0x061018);

  g.update = (t, dt, nightK = 0) => {
    fire.update(dt);
    brazierLights.forEach((l, i) => { l.intensity = 10 + 2.2 * Math.sin(t * 9 + i * 2.4) + Math.sin(t * 23 + i); });
    moonRoad.material.opacity = 0.28 + 0.12 * Math.sin(t * 1.3); // moonlight breathes on the water
    grassTime.value = t;
    // Water follows the dusk->night light: sun -> moon direction, warm -> pale glints.
    wu.time.value += dt * 0.55;
    wu.sunDirection.value.copy(_duskDir).lerp(_moonDir, nightK).normalize();
    wu.sunColor.value.copy(_sunC).lerp(_moonC, nightK);
    wu.waterColor.value.copy(_duskW).lerp(_nightW, nightK);
    wu.distortionScale.value = 2.4 + 1.8 * wetK;
    for (const m of mists) {
      m.position.x += m.userData.vx * dt;
      if (m.position.x > 14) m.position.x = -14;
      m.material.opacity = 0.1 + 0.22 * nightK + 0.08 * Math.sin(t * 0.7 + m.position.z);
    }
  };
  return g;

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
