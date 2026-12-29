import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CFG } from './config.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

function load(url) {
  return new Promise((res, rej) => loader.load(url, res, undefined, rej));
}

const CANON = [
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftHandIndex1',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'RightHandIndex1',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
];

export function mapBones(root) {
  const bones = {};
  root.traverse((o) => {
    if (!o.isBone) return;
    const m = o.name.match(/mixamorig:?(\w+?)(_\d+)?$/);
    if (!m) return;
    const key = m[1];
    if (CANON.includes(key) && !bones[key]) bones[key] = o;
  });
  return bones;
}

export async function loadCharacter(url) {
  const gltf = await load(url);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  // The source model renders at full size via its skinning matrices; normalize by the
  // skinned bounds (setFromObject), leaving the original skinning untouched.
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const s = CFG.charHeight / size.y;
  scene.scale.setScalar(s);
  scene.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(scene);
  scene.position.y -= box2.min.y;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;
    }
  });
  const bones = mapBones(scene);
  return { scene, bones, height: CFG.charHeight, animations: gltf.animations };
}

export function skeletonHeight(char) {
  char.scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const wp = new THREE.Vector3();
  char.scene.traverse((o) => { if (o.isBone) box.expandByPoint(o.getWorldPosition(wp)); });
  return box.getSize(new THREE.Vector3()).y;
}

// The visual skeleton is tiny (the mesh is enlarged by skinning matrices). Physics needs a
// human-scale skeleton, so we scale a clone's bone translations by K around the armature root.
export function scaleSkeleton(char, k) {
  const inner = char.scene.children[0] || char.scene;
  char.scene.traverse((o) => { if (o.isBone) o.position.multiplyScalar(k); });
  char.scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const wp = new THREE.Vector3();
  char.scene.traverse((o) => { if (o.isBone) box.expandByPoint(o.getWorldPosition(wp)); });
  const c = box.getCenter(new THREE.Vector3());
  inner.position.x -= c.x;
  inner.position.z -= c.z;
  inner.position.y -= box.min.y;
  char.scene.updateMatrixWorld(true);
}

export function cloneCharacter(char) {
  const inner = char.scene.clone(true);
  const wrapper = new THREE.Group();
  wrapper.add(inner);
  // SkinnedMesh.clone() shares the original skeleton's bones; rebind to the cloned bones.
  const byName = {};
  wrapper.traverse((o) => { if (o.isBone) byName[o.name] = o; });
  inner.traverse((o) => {
    if (o.isSkinnedMesh) {
      const newBones = o.skeleton.bones.map((b) => byName[b.name] || b);
      o.skeleton = new THREE.Skeleton(newBones, o.skeleton.boneInverses.slice());
      o.bind(o.skeleton, o.bindMatrix);
    }
  });
  wrapper.updateMatrixWorld(true);
  const bones = mapBones(wrapper);
  return { scene: wrapper, bones };
}

export async function loadWeapon(url, targetLength) {
  const gltf = await load(url);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const axis = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
  const s = targetLength / size[axis];
  scene.scale.setScalar(s);
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  const box2 = new THREE.Box3().setFromObject(scene);
  const center = box2.getCenter(new THREE.Vector3());
  const pivot = new THREE.Group();
  if (axis === 'x') pivot.rotation.z = Math.PI / 2;
  else if (axis === 'z') pivot.rotation.x = -Math.PI / 2;
  scene.position.sub(center);
  pivot.add(scene);
  const wrap = new THREE.Group();
  wrap.add(pivot);
  wrap.updateMatrixWorld(true);
  return { scene: wrap, axis, length: targetLength, halfLen: targetLength / 2 };
}

export async function loadCastle(url, footprint) {
  const gltf = await load(url);
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const horiz = Math.max(size.x, size.z);
  const s = footprint / horiz;
  scene.scale.setScalar(s);
  scene.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(scene);
  const center = box2.getCenter(new THREE.Vector3());
  scene.position.x -= center.x;
  scene.position.z -= center.z;
  scene.position.y -= box2.min.y;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o.isMesh) {
      o.receiveShadow = true;
      o.castShadow = false;
      o.frustumCulled = false;
      if (o.material) o.material.side = THREE.DoubleSide;
    }
  });
  return scene;
}

// Code-built sword used when no GLB is supplied. Blade points along +Y, centred on the origin.
export function makeSword(id, length) {
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfd4da, metalness: 0.9, roughness: 0.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.8 });
  const trim = new THREE.MeshStandardMaterial({ color: id === 'ornate' ? 0xd9a93a : 0x6d6f75, metalness: 0.8, roughness: 0.4 });
  const pivot = new THREE.Group();
  const add = (geo, mat, y) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = true;
    pivot.add(m);
    return m;
  };
  const half = length / 2;
  const grip = length * 0.2;
  const width = id === 'heavy' ? 0.085 : id === 'katana' ? 0.04 : 0.058;
  const bladeLen = length - grip - 0.09;
  add(new THREE.CylinderGeometry(0.018, 0.018, grip, 8), dark, -half + grip / 2);
  add(new THREE.SphereGeometry(0.03, 10, 8), trim, -half);
  add(new THREE.BoxGeometry(id === 'katana' ? 0.08 : 0.24, 0.028, 0.045), trim, -half + grip);
  add(new THREE.BoxGeometry(width, bladeLen, 0.012), steel, -half + grip + bladeLen / 2);
  const tip = add(new THREE.ConeGeometry(width / 2, 0.09, 4), steel, half - 0.045);
  tip.scale.z = 0.012 / width;
  const wrap = new THREE.Group();
  wrap.add(pivot);
  return { scene: wrap, length, halfLen: half };
}

export async function loadAllAssets(weaponDefs) {
  const base = import.meta.env.BASE_URL + 'game/';
  const character = await loadCharacter(base + 'character.glb');
  const weapons = {};
  for (const w of weaponDefs) {
    weapons[w.id] = await loadWeapon(base + w.file, w.length).catch(() => makeSword(w.id, w.length));
  }
  return { character, weapons };
}
