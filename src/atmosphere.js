// Embers and smoke (three.quarks) and the film look (postprocessing).
import * as THREE from 'three';
import {
  BatchedRenderer, ParticleSystem, ConeEmitter, ConstantValue, IntervalValue, ConstantColor, ColorOverLife,
  Gradient, RenderMode, Vector3 as QV3, Vector4 as QV4,
} from 'three.quarks';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode, GodRaysEffect, KernelSize } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

function puff() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function buildFire(parent, spots) {
  const batch = new BatchedRenderer();
  parent.add(batch);
  const map = puff();
  const material = (blending) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending });
  const fade = (r, g, b, a) => new ColorOverLife(new Gradient(
    [[new QV3(r, g, b), 0], [new QV3(r * 0.5, g * 0.35, b * 0.3), 1]],
    [[0, 0], [a, 0.15], [0, 1]]
  ));
  const system = (pos, opts) => {
    const s = new ParticleSystem({
      looping: true, duration: 4, worldSpace: true, renderMode: RenderMode.BillBoard,
      startColor: new ConstantColor(new QV4(1, 1, 1, 1)),
      shape: new ConeEmitter({ radius: opts.radius, angle: 0.25 }),
      startLife: new IntervalValue(...opts.life), startSpeed: new IntervalValue(...opts.speed),
      startSize: new IntervalValue(...opts.size), emissionOverTime: new ConstantValue(opts.rate),
      material: material(opts.blending), behaviors: [fade(...opts.color)],
    });
    s.emitter.position.set(...pos);
    s.emitter.rotation.x = -Math.PI / 2; // cone points up
    parent.add(s.emitter);
    batch.addSystem(s);
  };
  for (const [x, y, z] of spots) {
    system([x, y, z], { radius: 0.08, life: [0.8, 1.8], speed: [0.5, 1.3], size: [0.02, 0.05], rate: 9, color: [3, 1.1, 0.2, 1], blending: THREE.AdditiveBlending });
    system([x, y + 0.4, z], { radius: 0.1, life: [2, 3.5], speed: [0.5, 0.8], size: [0.3, 0.8], rate: 4, color: [0.12, 0.1, 0.09, 0.45], blending: THREE.NormalBlending });
  }
  return batch;
}

// Rain: 520 recycled line-drops in a box over the arena, drifting with the wind.
export function buildRain(scene, count = 520) {
  const BOX = { x: 26, y: 15, z: 26 };
  const pos = new Float32Array(count * 6);
  const vel = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * BOX.x, y = Math.random() * BOX.y, z = (Math.random() - 0.5) * BOX.z;
    const len = 0.32 + Math.random() * 0.22;
    vel[i] = 8.5 + Math.random() * 4.5;
    pos.set([x, y, z, x + 0.06, y - len, z + 0.02], i * 6);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x9db4d8, transparent: true, opacity: 0.30 }));
  lines.frustumCulled = false;
  lines.userData.rain = true;
  lines.userData.rainAllowed = true;
  lines.visible = false;
  scene.add(lines);
  return {
    object: lines,
    setOn(on) { lines.visible = on && lines.userData.rainAllowed; },
    update(dt) {
      if (!lines.visible) return;
      const a = geo.attributes.position.array;
      for (let i = 0; i < count; i++) {
        const fall = vel[i] * dt, o = i * 6;
        a[o + 1] -= fall; a[o + 4] -= fall;
        a[o] += dt * 1.1; a[o + 3] += dt * 1.1; // wind drift
        if (a[o + 1] < 0) {
          const x = (Math.random() - 0.5) * BOX.x, z = (Math.random() - 0.5) * BOX.z, y = BOX.y + Math.random() * 3;
          const len = a[o + 1] - a[o + 4];
          a[o] = x; a[o + 1] = y; a[o + 2] = z;
          a[o + 3] = x + 0.06; a[o + 4] = y - len; a[o + 5] = z + 0.02;
        }
        if (a[o] > BOX.x / 2) { a[o] -= BOX.x; a[o + 3] -= BOX.x; }
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

export function buildPost(renderer, scene, camera, moon = null) {
  renderer.toneMapping = THREE.NoToneMapping;
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 2 });
  composer.addPass(new RenderPass(scene, camera));
  // S10 realism: N8AO ground-truth ambient occlusion — contact shadows in crevices,
  // under fighters, around wall bases (from the N8AO / realism-effects ecosystem).
  const ao = new N8AOPostPass(scene, camera, renderer.domElement.width || 1280, renderer.domElement.height || 720);
  Object.assign(ao.configuration, { aoRadius: 0.65, distanceFalloff: 1.0, intensity: 2.0, halfRes: true });
  composer.addPass(ao);
  composer.ao = ao;
  // Continuum-style volumetric moonlight: god rays off the moon disc, intensity driven per-frame.
  let godRays = null;
  if (moon) {
    godRays = new GodRaysEffect(camera, moon, { height: 480, samples: 24, density: 0.92, decay: 0.93, weight: 0.28, exposure: 0.36, blur: true, kernelSize: KernelSize.MEDIUM });
    godRays.blendMode.opacity.value = 0;
    composer.addPass(new EffectPass(camera, godRays));
  }
  composer.addPass(new EffectPass(camera,
    new BloomEffect({ mipmapBlur: true, intensity: 0.7, luminanceThreshold: 0.85, radius: 0.6 }),
    new VignetteEffect({ darkness: 0.55, offset: 0.25 }),
    new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })
  ));
  composer.godRays = godRays;
  return composer;
}
