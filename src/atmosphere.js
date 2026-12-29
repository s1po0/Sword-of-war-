// Embers and smoke (three.quarks) and the film look (postprocessing).
import * as THREE from 'three';
import {
  BatchedRenderer, ParticleSystem, ConeEmitter, ConstantValue, IntervalValue, ConstantColor, ColorOverLife,
  Gradient, RenderMode, Vector3 as QV3, Vector4 as QV4,
} from 'three.quarks';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';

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

export function buildPost(renderer, scene, camera) {
  renderer.toneMapping = THREE.NoToneMapping;
  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 2 });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new EffectPass(camera,
    new BloomEffect({ mipmapBlur: true, intensity: 0.7, luminanceThreshold: 0.85, radius: 0.6 }),
    new VignetteEffect({ darkness: 0.55, offset: 0.25 }),
    new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC })
  ));
  return composer;
}
