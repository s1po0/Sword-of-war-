// Universal Animation Library (Quaternius, CC0) baked to per-bone world directions, so it can
// drive any humanoid skeleton without matching bone names or rest poses.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const FPS = 30;
const SEG = {
  Spine: ['DEF-spine001', 'DEF-spine002'], Spine1: ['DEF-spine002', 'DEF-spine003'],
  Spine2: ['DEF-spine003', 'DEF-neck'], Neck: ['DEF-neck', 'DEF-head'],
};
for (const [s, S] of [['L', 'Left'], ['R', 'Right']]) {
  SEG[S + 'UpLeg'] = [`DEF-thigh${s}`, `DEF-shin${s}`];
  SEG[S + 'Leg'] = [`DEF-shin${s}`, `DEF-foot${s}`];
  SEG[S + 'Foot'] = [`DEF-foot${s}`, `DEF-toe${s}`];
  SEG[S + 'Arm'] = [`DEF-upper_arm${s}`, `DEF-forearm${s}`];
  SEG[S + 'ForeArm'] = [`DEF-forearm${s}`, `DEF-hand${s}`];
  // The blade leaves a fist on the index-finger side.
  SEG[S + 'Hand'] = [`DEF-f_pinky01${s}`, `DEF-f_index01${s}`];
}

export async function loadAnims(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const scene = gltf.scene;
  const node = (n) => scene.getObjectByName(n);
  const pos = (n) => node(n).getWorldPosition(new THREE.Vector3());
  scene.updateMatrixWorld(true);
  const restHip = pos('DEF-hips').y;
  const mixer = new THREE.AnimationMixer(scene);
  const clips = {};
  for (const clip of gltf.animations) {
    mixer.stopAllAction();
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.play();
    const frames = [];
    for (let i = 0; i <= Math.round(clip.duration * FPS); i++) {
      mixer.setTime(Math.min(i / FPS, clip.duration - 1e-4));
      scene.updateMatrixWorld(true);
      const dirs = {};
      for (const [bone, [a, b]] of Object.entries(SEG)) dirs[bone] = pos(b).sub(pos(a)).normalize();
      frames.push({ dirs, hip: pos('DEF-hips').y / restHip - 1 });
    }
    clips[clip.name] = { duration: clip.duration, frames };
  }
  return clips;
}

export function frameAt(clip, time, loop = true) {
  const n = clip.frames.length;
  const i = Math.round(time * FPS);
  return clip.frames[loop ? ((i % (n - 1)) + (n - 1)) % (n - 1) : Math.min(Math.max(i, 0), n - 1)];
}
