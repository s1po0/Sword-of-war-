import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CFG } from './config.js';
import { buildFire, buildRain } from './atmosphere.js';
import { PILLARS } from './nav.js';

const NOISE = /* glsl */`
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+1.0), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*vnoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

// Standard PBR material whose colour, roughness and bumps are generated in the shader from world position.
function surface(body, params = {}) {
  const m = new THREE.MeshStandardMaterial(params);
  m.customProgramCacheKey = () => body;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vW = (modelMatrix * wp).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vW;\n${NOISE}\nfloat gH; float gR;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', `
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 grad = sign(det) * (dFdx(gH) * r1 + dFdy(gH) * r2);
          normal = normalize(abs(det) * normal - grad); }`);
  };
  return m;
}

// Cobblestones (jittered Voronoi cells) with dirt and moss in the joints.
const COBBLE = /* glsl */`
  vec2 p = vW.xz * 2.4 + 0.18 * vec2(vnoise(vW.xz*3.0), vnoise(vW.zx*3.0+7.0));
  vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0, id = 0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y);
    vec2 o = vec2(h21(i+g), h21(i+g+19.1))*0.8+0.1; float d = length(g+o-f);
    if(d<d1){ d2=d1; d1=d; id=h21(i+g+3.7); } else if(d<d2) d2=d; }
  float stone = smoothstep(0.03, 0.16, d2-d1);
  float grain = fbm(vW.xz*11.0);
  vec3 col = mix(vec3(0.20,0.17,0.14), vec3(0.42,0.38,0.32), id) * (0.65 + 0.7*grain);
  vec3 dirt = mix(vec3(0.11,0.08,0.05), vec3(0.07,0.11,0.03), smoothstep(0.5,0.75,fbm(vW.xz*0.7))) * (0.7+grain*0.6);
  float sand = smoothstep(0.48, 0.72, fbm(vW.xz*0.35+4.0));
  diffuseColor.rgb = mix(mix(dirt, col, stone), vec3(0.34,0.25,0.15)*(0.7+grain*0.6), sand*0.75);
  gH = (stone * (0.045 + 0.02*(1.0-d1)) + grain*0.012) * (1.0 - sand*0.6);
  gR = mix(1.0, 0.72, stone*(1.0-sand));
  float pool = smoothstep(0.60, 0.68, fbm(vW.xz*0.55+21.0) + 0.12*fbm(vW.xz*4.0));
  float spat = smoothstep(0.78, 0.84, vnoise(vW.xz*9.0)) * smoothstep(0.4, 0.6, fbm(vW.xz*0.9+3.0));
  float blood = max(pool, spat);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.11,0.004,0.002)*(0.7+grain), blood*0.93);
  gR = mix(gR, 0.16, blood);
`;

// Weathered masonry: per-block tint, pitting, damp and moss near the ground.
const STONE = /* glsl */`
  vec2 q = vec2(vW.x + vW.z, vW.y);
  float grain = fbm(q*5.0), pit = fbm(q*19.0), broad = fbm(q*0.6+11.0);
  diffuseColor.rgb *= (0.55 + 0.9*grain) * (0.8 + 0.4*broad);
  float moss = smoothstep(0.45, 0.7, fbm(q*1.7)) * (1.0 - smoothstep(0.2, 2.2, vW.y));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07,0.12,0.03), moss*0.8);
  gH = grain*0.05 + pit*0.015;
  gR = 0.93;
  float high = smoothstep(2.6, 1.2, vW.y);
  float splash = smoothstep(0.64, 0.72, fbm(q*1.5+31.0) + 0.1*fbm(q*8.0)) * high;
  float run = smoothstep(0.68, 0.8, vnoise(vec2(q.x*11.0, q.y*0.7))) * smoothstep(0.5, 0.65, fbm(q*1.5+31.0)) * high;
  float blood = max(splash, run);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09,0.004,0.002), blood*0.9);
  gR = mix(gR, 0.35, blood);
`;

const SKY_FS = /* glsl */`
  uniform float time; uniform float night; varying vec3 vD;
  ${NOISE}
  void main(){
    vec3 d = normalize(vD); vec3 sun = normalize(mix(vec3(0.6,0.42,0.4), vec3(-0.5,0.55,-0.45), night));
    float h = max(d.y, 0.0);
    vec3 dusk = mix(vec3(0.55,0.17,0.07), vec3(0.04,0.05,0.09), pow(h, 0.45));
    vec3 nightSky = mix(vec3(0.018,0.042,0.095), vec3(0.006,0.010,0.028), pow(h, 0.5));
    vec3 col = mix(dusk, nightSky, night);
    float s = max(dot(d, sun), 0.0);
    col += mix(vec3(1.0,0.75,0.45), vec3(0.78,0.86,1.0), night) * (pow(s, 600.0)*6.0 + pow(s, 8.0)*0.25);
    vec2 uv = d.xz / (h + 0.18) * 1.6 + time*0.008;
    float c = smoothstep(0.48, 0.82, fbm(uv + fbm(uv*1.7)*0.6));
    vec3 cloudCol = mix(mix(vec3(0.06,0.04,0.05), vec3(0.45,0.2,0.12), fbm(uv*3.0)), vec3(0.045,0.06,0.11), night);
    col = mix(col, cloudCol, c * smoothstep(0.0,0.18,h) * 0.9);
    // Stars: grid-hash sparkles on the dome, dimmed by clouds and the horizon haze.
    vec2 sg = d.xz / (h + 0.35) * 42.0;
    float st = h21(floor(sg));
    float star = smoothstep(0.985, 1.0, st) * (0.55 + 0.45*sin(time*2.0 + st*90.0));
    col += vec3(0.9,0.95,1.0) * star * night * smoothstep(0.12,0.4,h) * (1.0 - c*0.8);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const FLAME_VS = /* glsl */`
  uniform float time; varying vec2 vUv;
  void main(){ vUv = uv;
    vec4 mv = modelViewMatrix * vec4(0.0,0.0,0.0,1.0);
    vec2 o = position.xy; o.x += sin(time*9.0 + position.y*7.0) * 0.05 * uv.y;
    mv.xy += o; gl_Position = projectionMatrix * mv; }`;
const FLAME_FS = /* glsl */`
  uniform float time; varying vec2 vUv;
  ${NOISE}
  void main(){
    vec2 u = vUv;
    float n = fbm(vec2(u.x*4.0, u.y*3.0 - time*3.5));
    float shape = 1.0 - smoothstep(0.1, 0.5, length((u - vec2(0.5,0.3)) * vec2(1.0 + u.y*1.2, 0.75)) + (n-0.5)*0.45*u.y);
    vec3 col = mix(vec3(1.0,0.2,0.02), vec3(1.0,0.85,0.4), shape*shape) * 2.2;
    gl_FragColor = vec4(col, shape);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function buildArena(scene, world) {
  const R = CFG.arenaRadius;
  const W = 11.5; // visible wall radius, outside the fight ring so the camera stays inside
  const group = new THREE.Group();
  scene.add(group);
  const uniforms = { time: { value: 0 }, night: { value: 0 } };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const add = (mesh, cast = true) => { mesh.castShadow = cast; mesh.receiveShadow = true; group.add(mesh); return mesh; };

  const ground = add(new THREE.Mesh(new THREE.CircleGeometry(W + 1, 64), surface(COBBLE)), false);
  ground.rotation.x = -Math.PI / 2;
  world.createCollider(RAPIER.ColliderDesc.cuboid(W, 0.1, W).setTranslation(0, -0.1, 0).setFriction(0.9));

  // Physics ring matching the movement limit.
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2 - a);
    world.createCollider(RAPIER.ColliderDesc.cuboid((R + 3) * Math.PI / 24, 1, 0.2)
      .setTranslation(Math.cos(a) * (R + 3), 1, Math.sin(a) * (R + 3)).setRotation(q));
  }

  const stoneMat = surface(STONE);
  const block = new RoundedBoxGeometry(1, 1, 1, 2, 0.07);
  const blocks = [];
  const put = (x, y, z, ry, sx, sy, sz) => blocks.push({ x, y, z, ry, sx, sy, sz });
  // Curtain wall in staggered courses, with battlements.
  const n = 58, step = (Math.PI * 2) / n, len = W * step;
  for (let row = 0; row < 7; row++) {
    for (let i = 0; i < n; i++) {
      const a = (i + (row % 2) * 0.5) * step, r = W + rnd() * 0.07;
      put(Math.cos(a) * r, 0.22 + row * 0.44, Math.sin(a) * r, Math.PI / 2 - a, len * 0.98, 0.43, 0.62 + rnd() * 0.1);
    }
  }
  for (let i = 0; i < n; i += 2) {
    const a = i * step;
    put(Math.cos(a) * W, 3.36, Math.sin(a) * W, Math.PI / 2 - a, len * 0.9, 0.55, 0.66);
  }
  // Pillars inside the ring: cover to circle around.
  for (const p of PILLARS) {
    for (let row = 0; row < 2; row++) put(p.x, 0.22 + row * 0.44, p.z, row * 0.12, p.r * 1.4, 0.43, p.r * 1.4);
    put(p.x, 0.98, p.z, 0.72, p.r * 1.8, 0.2, p.r * 1.8);
  }
  // Round towers behind the wall.
  for (let t = 0; t < 6; t++) {
    const a = (t / 6) * Math.PI * 2 + 0.5, cx = Math.cos(a) * (W + 1), cz = Math.sin(a) * (W + 1);
    for (let row = 0; row < 12; row++) {
      for (let i = 0; i < 14; i++) {
        const b = ((i + (row % 2) * 0.5) / 14) * Math.PI * 2;
        put(cx + Math.cos(b) * 1.5, 0.22 + row * 0.44, cz + Math.sin(b) * 1.5, Math.PI / 2 - b, 0.66, 0.43, 0.45);
      }
    }
    for (let i = 0; i < 14; i += 2) {
      const m = (i / 14) * Math.PI * 2;
      put(cx + Math.cos(m) * 1.62, 5.75, cz + Math.sin(m) * 1.62, Math.PI / 2 - m, 0.6, 0.7, 0.45);
    }
  }
  // The keep: a tall ruined block with dark windows looming behind the wall.
  for (let row = 0; row < 24; row++) {
    for (let i = -5; i <= 5; i++) {
      const window = (row % 7 === 4 || row % 7 === 5) && Math.abs(i) % 3 === 2;
      const broken = row > 19 && rnd() < (row - 19) * 0.2;
      if (!window && !broken) put(i * 0.82 + (row % 2) * 0.2, 0.22 + row * 0.44, -(W + 5) + rnd() * 0.08, 0, 0.81, 0.43, 1.2);
    }
  }
  const stones = add(new THREE.InstancedMesh(block, stoneMat, blocks.length));
  const d = new THREE.Object3D();
  const tint = new THREE.Color();
  blocks.forEach((b, i) => {
    d.position.set(b.x, b.y, b.z);
    d.rotation.set(0, b.ry, 0);
    d.scale.set(b.sx, b.sy, b.sz);
    d.updateMatrix();
    stones.setMatrixAt(i, d.matrix);
    stones.setColorAt(i, tint.setHSL(0.06 + rnd() * 0.04, 0.06 + rnd() * 0.07, 0.14 + rnd() * 0.16));
  });

  // Banners that ripple in the wind.
  const flagMat = new THREE.MeshStandardMaterial({ color: 0x2e0505, roughness: 0.85, side: THREE.DoubleSide });
  flagMat.onBeforeCompile = (s) => {
    s.uniforms.time = uniforms.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float k = 0.5 - uv.y; transformed.z += sin(uv.y*8.0 + time*2.5 + uv.x*2.0) * 0.14 * k;`);
  };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5 + Math.PI / 6;
    const f = add(new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2, 8, 20), flagMat));
    f.position.set(Math.cos(a) * (W - 0.5), 1.95, Math.sin(a) * (W - 0.5));
    f.lookAt(0, 1.95, 0);
  }

  // Torches with shader flames.
  const flameMat = new THREE.ShaderMaterial({ uniforms, vertexShader: FLAME_VS, fragmentShader: FLAME_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const wood = new THREE.MeshStandardMaterial({ color: 0x2b1b10, roughness: 0.9 });
  const lights = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * (R + 2.4), z = Math.sin(a) * (R + 2.4);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.8, 8), wood)).position.set(x, 0.9, z);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.1, 0.22, 10), wood)).position.set(x, 1.85, z);
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.95), flameMat);
    flame.position.set(x, 2.3, z);
    group.add(flame);
    if (i % 2 === 0) {
      const l = new THREE.PointLight(0xff7a22, 12, 9, 1.8);
      l.position.set(x, 2.3, z);
      group.add(l);
      lights.push(l);
    }
  }

  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false, fragmentShader: SKY_FS,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  }));
  scene.add(sky);
  scene.fog = new THREE.Fog(0x3a1c16, 14, 60);

  scene.add(new THREE.HemisphereLight(0x8c97c0, 0x3a1d12, 1.0));
  const hemi = scene.children[scene.children.length - 1];
  const sun = new THREE.DirectionalLight(0xff9a62, 2.8);
  sun.position.set(9, 7, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  // S10 realism: VSM blurred shadows = soft area-light falloff (PCSS-style softness).
  Object.assign(sun.shadow, { radius: 6, blurSamples: 16 });
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, far: 45 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  // Night state: lerped every update so the switch to Delal at night is a slow dusk-to-dark fade.
  const NIGHT = {
    sunColor: new THREE.Color(0x9db8ff), sunPos: new THREE.Vector3(-6, 10, -4), sunI: 1.05,
    hemiSky: new THREE.Color(0x2a3d66), hemiGround: new THREE.Color(0x0a0d14), hemiI: 0.38,
    fogColor: new THREE.Color(0x0a1122), fogNear: 10, fogFar: 46,
  };
  const DUSK = {
    sunColor: new THREE.Color(0xff9a62), sunPos: new THREE.Vector3(9, 7, 6), sunI: 2.8,
    hemiSky: new THREE.Color(0x8c97c0), hemiGround: new THREE.Color(0x3a1d12), hemiI: 1.0,
    fogColor: new THREE.Color(0x3a1c16), fogNear: 14, fogFar: 60,
  };
  let nightTarget = 0, nightT = 0;
  // The moon disc: a real mesh so the composer can grow god rays off it.
  const moon = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 28),
    new THREE.MeshBasicMaterial({ color: 0xe6edff, fog: false, transparent: true, opacity: 0 })
  );
  moon.position.copy(NIGHT.sunPos).normalize().multiplyScalar(88);
  moon.lookAt(0, 0, 0);
  moon.frustumCulled = false;
  scene.add(moon);
  // Shadow catcher used when a castle scan replaces the built arena.
  const catcher = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.ShadowMaterial({ opacity: 0.35 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = 0.02;
  catcher.receiveShadow = true;
  scene.add(catcher);

  const fire = buildFire(group, lights.map((l) => [l.position.x, l.position.y, l.position.z]));
  const rain = buildRain(scene);
  let rainOn = false;
  return {
    // Fallen swords driven into the ground around the ring.
    plant(weapons) {
      const list = Object.values(weapons);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.35, r = CFG.arenaRadius + 0.6 + rnd() * 2;
        const w = list[i % list.length];
        const s = w.scene.clone(true);
        s.rotation.set(Math.PI + (rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5);
        s.position.set(Math.cos(a) * r, w.halfLen - 0.3, Math.sin(a) * r);
        group.add(s);
      }
    },
    hideCatcher() { catcher.visible = false; },
    setCastle(on, keepRing = false, hideAll = false) { group.visible = !hideAll && (keepRing || !on); catcher.visible = on && !hideAll; },
    setNight(on) { nightTarget = on ? 1 : 0; },
    setRain(on) { rainOn = on; rain.setOn(on); },
    get nightK() { return nightT; },
    debug() { return { nightT, nightTarget, groupVisible: group.visible, rain: rainOn }; },
    moon,
    // S10 realism: bake dusk + night HDR environments from our own sky & moon,
    // so metals and wet ground reflect the actual scene instead of a room probe.
    bakeEnvs(renderer) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      envScene.add(new THREE.Mesh(sky.geometry, sky.material));
      const mm = new THREE.Mesh(moon.geometry, moon.material);
      mm.position.copy(moon.position);
      mm.quaternion.copy(moon.quaternion);
      envScene.add(mm);
      const bake = (k) => { uniforms.night.value = k; moon.material.opacity = k; return pmrem.fromScene(envScene, 0.04, 0.1, 200).texture; };
      const envs = { dusk: bake(0), night: bake(1) };
      uniforms.night.value = nightT;
      moon.material.opacity = nightT;
      pmrem.dispose();
      return envs;
    },
    update(t, dt) {
      if (group.visible) fire.update(dt);
      uniforms.time.value = t % 1000;
      lights.forEach((l, i) => { l.intensity = 12 + 2.5 * Math.sin(t * 11 + i * 2) + Math.sin(t * 27 + i); });
      // Dusk-to-night (or back) fade: sky shader, sun/moon, hemisphere, fog all follow one t.
      if (nightT !== nightTarget) {
        nightT += Math.sign(nightTarget - nightT) * Math.min(Math.abs(nightTarget - nightT), dt * 0.7);
        uniforms.night.value = nightT;
        const k = nightT, L = (a, b) => a + (b - a) * k;
        sun.color.lerpColors(DUSK.sunColor, NIGHT.sunColor, k);
        sun.position.lerpVectors(DUSK.sunPos, NIGHT.sunPos, k);
        sun.intensity = L(DUSK.sunI, NIGHT.sunI);
        hemi.color.lerpColors(DUSK.hemiSky, NIGHT.hemiSky, k);
        hemi.groundColor.lerpColors(DUSK.hemiGround, NIGHT.hemiGround, k);
        hemi.intensity = L(DUSK.hemiI, NIGHT.hemiI);
        scene.fog.color.lerpColors(DUSK.fogColor, NIGHT.fogColor, k);
        scene.fog.near = L(DUSK.fogNear, NIGHT.fogNear);
        scene.fog.far = L(DUSK.fogFar, NIGHT.fogFar);
      }
      if (rainOn) rain.update(dt);
      moon.material.opacity = nightT; // sun hides at dusk, moon rises through the fade
    },
  };
}
