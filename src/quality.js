// Three graphics levels; steps down by itself when the phone can't keep up.
import * as THREE from 'three';

export const LEVELS = [
  { id: 'low', name: 'نزم', ratio: 0.8, post: false, msaa: 0, shadow: 0, lights: false },
  { id: 'medium', name: 'مامناوەند', ratio: 1, post: true, msaa: 0, shadow: 1024, lights: true },
  { id: 'high', name: 'بەرز', ratio: 1.5, post: true, msaa: 2, shadow: 2048, lights: true },
];
const KEY = 'sow-quality';

export function initQuality({ renderer, scene, composer, camera, button }) {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* private mode */ }
  let level = LEVELS.findIndex((l) => l.id === saved);
  let manual = level >= 0;
  if (!manual) level = matchMedia('(pointer: coarse)').matches ? 1 : 2;
  let slow = 0;

  function apply() {
    const q = LEVELS[level];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.ratio));
    renderer.toneMapping = q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    composer.multisampling = q.msaa;
    composer.setSize(window.innerWidth, window.innerHeight);
    scene.traverse((o) => {
      if (o.isPointLight) o.visible = q.lights;
      if (o.type === 'BatchedRenderer') o.visible = q.lights;
      if (o.userData.rain) o.userData.rainAllowed = q.post;
      if (o.isDirectionalLight && o.shadow) {
        o.userData.casts ??= o.castShadow;
        o.castShadow = o.userData.casts && q.shadow > 0;
        if (q.shadow && o.shadow.mapSize.x !== q.shadow) {
          o.shadow.mapSize.set(q.shadow, q.shadow);
          o.shadow.map?.dispose();
          o.shadow.map = null;
        }
      }
    });
    button.textContent = '⚙️ ' + q.name;
  }

  button.addEventListener('click', () => {
    level = (level + 1) % LEVELS.length;
    manual = true;
    try { localStorage.setItem(KEY, LEVELS[level].id); } catch (e) { /* private mode */ }
    apply();
  });
  apply();

  return {
    render(dt) {
      if (LEVELS[level].post) composer.render(dt);
      else renderer.render(scene, camera);
    },
    // Called once a second while fighting.
    report(fps) {
      if (manual || level === 0 || document.hidden) return;
      slow = fps < 28 ? slow + 1 : 0;
      if (slow >= 4) { slow = 0; level--; apply(); }
    },
  };
}
