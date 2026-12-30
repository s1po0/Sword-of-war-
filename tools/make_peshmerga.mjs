// Builds a fully rigged Kurdish Peshmerga fighter as a real GLB:
// skeleton (UE-style names the game's loadRigged maps), skin weights, bind matrices,
// vertex-colored traditional outfit (olive uniform, red-white turban & sash, bandolier).
// Output: public/game/man_peshmerga.glb — worn onto the game skeleton via wear().
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import fs from 'node:fs';

// Node has Blob but not FileReader — GLTFExporter uses it for buffer processing.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then(b => { this.result = b; this.onloadend?.(); this.onload?.(); }); }
  readAsDataURL(blob) { blob.arrayBuffer().then(b => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(b).toString('base64'); this.onloadend?.(); this.onload?.(); }); }
};

// ── skeleton: UE-style names, T-pose, ~1.86 m tall ──────────────────────────
const BONES = [
  // [name, parent, x, y, z]
  ['pelvis', null, 0, 1.00, 0],
  ['spine_01', 'pelvis', 0, 1.13, 0], ['spine_02', 'spine_01', 0, 1.28, 0], ['spine_03', 'spine_02', 0, 1.44, 0],
  ['neck_01', 'spine_03', 0, 1.56, 0], ['head', 'neck_01', 0, 1.63, 0],
  ['clavicle_l', 'spine_03', 0.06, 1.50, 0], ['upperarm_l', 'clavicle_l', 0.18, 1.50, 0],
  ['lowerarm_l', 'upperarm_l', 0.45, 1.50, 0], ['hand_l', 'lowerarm_l', 0.70, 1.50, 0],
  ['clavicle_r', 'spine_03', -0.06, 1.50, 0], ['upperarm_r', 'clavicle_r', -0.18, 1.50, 0],
  ['lowerarm_r', 'upperarm_r', -0.45, 1.50, 0], ['hand_r', 'lowerarm_r', -0.70, 1.50, 0],
  ['thigh_l', 'pelvis', 0.10, 0.96, 0], ['calf_l', 'thigh_l', 0.10, 0.52, 0],
  ['foot_l', 'calf_l', 0.10, 0.11, 0], ['ball_l', 'foot_l', 0.10, 0.06, 0.10], ['ball_leaf_l', 'ball_l', 0.10, 0.03, 0.16],
  ['thigh_r', 'pelvis', -0.10, 0.96, 0], ['calf_r', 'thigh_r', -0.10, 0.52, 0],
  ['foot_r', 'calf_r', -0.10, 0.11, 0], ['ball_r', 'foot_r', -0.10, 0.06, 0.10], ['ball_leaf_r', 'ball_r', -0.10, 0.03, 0.16],
];
for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
  for (const s of ['l', 'r']) {
    const side = s === 'l' ? 1 : -1, hand = BONES.find(b => b[0] === `hand_${s}`);
    BONES.push([`${f}_01_${s}`, `hand_${s}`, side * 0.775, hand[3], 0.02]);
    for (let j = 2; j <= 3; j++) {
      const prev = BONES[BONES.length - 1];
      BONES.push([`${f}_0${j}_${s}`, prev[0], prev[2] + side * 0.045, prev[3], prev[4]]);
    }
    const tip = BONES[BONES.length - 1];
    BONES.push([`${f}_04_leaf_${s}`, tip[0], tip[2] + side * 0.035, tip[3], tip[4]]);
  }
}
const BONE_INDEX = new Map(BONES.map(([n], i) => [n, i]));
const byName = {};
const root = new THREE.Bone(); root.name = 'root';
for (const [name, parent, x, y, z] of BONES) {
  const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z);
  byName[name] = b; (parent ? byName[parent] : root).add(b);
}
const armature = new THREE.Group(); armature.name = 'peshmerga_armature'; armature.add(root);

// ── materials ────────────────────────────────────────────────────────────────
const M = {
  uniform: new THREE.MeshStandardMaterial({ color: 0x5a5f42, roughness: 0.92, metalness: 0.05 }),
  pants: new THREE.MeshStandardMaterial({ color: 0x3e4032, roughness: 0.94 }),
  boots: new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.85 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xc99b76, roughness: 0.75 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x33241a, roughness: 0.8 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9aa2ab, roughness: 0.35, metalness: 0.8 }),
  redwhite: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, vertexColors: true }),
};

// red/white checker for turban & sash (kurdish pattern)
function checkerize(geo, segments = 12) {
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const red = new THREE.Color(0x9b1c1c), white = new THREE.Color(0xf3efe6);
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const c = Math.floor(((a + Math.PI) / (2 * Math.PI)) * segments * 2) % 2 ? red : white;
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

// ── part factory: geometry + per-vertex skin weights ────────────────────────
const PARTS = [];
// weight rule: [[boneName, weightIf(y…)|constant], …] resolved per vertex by y (or fixed)
function addPart(geo, material, map, matrix = null) {
  if (matrix) geo.applyMatrix4(matrix);
  const count = geo.attributes.position.count;
  const si = new Uint16Array(count * 4), sw = new Float32Array(count * 4);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(geo.attributes.position, i);
    const w = map(v);
    const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = top.reduce((s, [, w2]) => s + w2, 0) || 1;
    top.forEach(([n, w2], j) => { si[i * 4 + j] = BONE_INDEX.get(n); sw[i * 4 + j] = w2 / total; });
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.computeVertexNormals();
  PARTS.push(new THREE.SkinnedMesh(geo, material));
}
const band = (y, a, b, wa, wb) => THREE.MathUtils.clamp((y - a) / (b - a), 0, 1) * (wb - wa) + wa;
const capsule = (r1, r2, len) => new THREE.CapsuleGeometry(r1, len - 2 * r1, 4, 10).translate(0, -len / 2, 0).scale(1, 1, r2 / r1);

// torso (blend pelvis→spine_01→spine_02→spine_03), neck, head
{
  const g = new THREE.CylinderGeometry(0.135, 0.155, 0.52, 14, 8).translate(0, 1.24, 0);
  g.scale(0.82, 1, 0.62); // elliptical cross-section
  addPart(g, M.uniform, v => ({
    pelvis: band(v.y, 1.20, 1.06) * 3, spine_01: 2 + band(v.y, 1.10, 1.22) - band(v.y, 1.22, 1.34) * 2,
    spine_02: 1.5 + band(v.y, 1.22, 1.34) * 2 - band(v.y, 1.34, 1.44) * 2,
    spine_03: 0.5 + band(v.y, 1.34, 1.44) * 3,
  }));
}
addPart(new THREE.CylinderGeometry(0.052, 0.062, 0.14, 10).translate(0, 1.58, 0), M.skin, () => ({ neck_01: 1 }));
addPart(new THREE.SphereGeometry(0.115, 14, 12).translate(0, 1.70, 0.008), M.skin, () => ({ head: 1 }));
// turban: stacked checkered tori + cap
for (const [y, r, t] of [[1.755, 0.125, 0.045], [1.795, 0.115, 0.04], [1.83, 0.09, 0.035]]) {
  addPart(checkerize(new THREE.TorusGeometry(r, t, 8, 20).rotateX(Math.PI / 2).translate(0, y, 0), 10), M.redwhite, () => ({ head: 1 }));
}
addPart(new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.85, 0), M.redwhite.clone(), () => ({ head: 1 }));
// waist sash (checkered) + dagger
addPart(checkerize(new THREE.TorusGeometry(0.165, 0.04, 8, 20).rotateX(Math.PI / 2).scale(1.25, 1, 0.9).translate(0, 1.075, 0), 10), M.redwhite, v => ({
  pelvis: 3 - band(v.y, 1.05, 1.12) * 2, spine_01: band(v.y, 1.05, 1.12) * 3,
}));
addPart(new THREE.BoxGeometry(0.035, 0.10, 0.02).translate(-0.17, 1.02, 0.09), M.leather, () => ({ pelvis: 1 }));
addPart(new THREE.BoxGeometry(0.02, 0.085, 0.008).translate(-0.17, 0.94, 0.09), M.steel, () => ({ pelvis: 1 }));
// bandolier + chest pouch
{
  const g = new THREE.BoxGeometry(0.045, 0.52, 0.02);
  const m = new THREE.Matrix4().makeRotationZ(0.42).premultiply(new THREE.Matrix4().makeRotationY(0.25));
  m.setPosition(0.0, 1.27, 0.115);
  addPart(g, M.leather, v => ({ spine_02: 2 - band(v.y, 1.18, 1.34) * 1.2, spine_03: band(v.y, 1.18, 1.34) * 2.2, spine_01: 2 - band(v.y, 1.18, 1.34) * 2 }));
}
addPart(new THREE.BoxGeometry(0.10, 0.08, 0.035).translate(0.04, 1.38, 0.14), M.leather, () => ({ spine_02: 1 }));
// shoulder pads
addPart(new THREE.SphereGeometry(0.065, 10, 8).translate(0.185, 1.505, 0), M.uniform, () => ({ spine_03: 0.7, upperarm_l: 0.3 }));
addPart(new THREE.SphereGeometry(0.065, 10, 8).translate(-0.185, 1.505, 0), M.uniform, () => ({ spine_03: 0.7, upperarm_r: 0.3 }));
// arms + hands
for (const s of ['l', 'r']) {
  const side = s === 'l' ? 1 : -1;
  addPart(capsule(0.056, 0.056, 0.29).translate(side * 0.175, 1.50, 0), M.uniform, () => ({ [`upperarm_${s}`]: 1 }));
  addPart(capsule(0.048, 0.048, 0.28).translate(side * 0.45, 1.50, 0), M.uniform, () => ({ [`lowerarm_${s}`]: 1 }));
  addPart(new THREE.BoxGeometry(0.10, 0.05, 0.085).translate(side * 0.735, 1.50, 0), M.skin, () => ({ [`hand_${s}`]: 1 }));
  // legs: trousers + boots
  addPart(capsule(0.085, 0.085, 0.46).translate(side * 0.10, 0.97, 0), M.pants, () => ({ [`thigh_${s}`]: 1 }));
  addPart(capsule(0.062, 0.062, 0.44).translate(side * 0.10, 0.53, 0), M.pants, () => ({ [`calf_${s}`]: 1 }));
  addPart(new THREE.BoxGeometry(0.115, 0.16, 0.10).translate(side * 0.10, 0.10, 0.005), M.boots, () => ({ [`foot_${s}`]: 0.85, [`ball_${s}`]: 0.15 }));
  addPart(new THREE.BoxGeometry(0.10, 0.055, 0.16).translate(side * 0.10, 0.035, 0.09), M.boots, () => ({ [`ball_${s}`]: 1 }));
}

// ── bind: skeletons need world matrices in the bind pose ─────────────────────
for (const mesh of PARTS) {
  armature.add(mesh); // parts live under the armature so the exporter includes them
  armature.updateMatrixWorld(true);
  mesh.updateMatrixWorld(true);
  const bones = BONES.map(([n]) => byName[n]);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);
}
armature.updateMatrixWorld(true);

// ── export ────────────────────────────────────────────────────────────────────
const out = new URL('../public/game/man_peshmerga.glb', import.meta.url).pathname;
new Promise((res, rej) => new GLTFExporter().parse(armature, res, rej, { binary: true }))
  .then((buf) => {
    fs.writeFileSync(out, Buffer.from(buf));
    console.log(`wrote ${out} — ${(buf.byteLength / 1024).toFixed(0)} KB, ${BONES.length} bones, ${PARTS.length} skinned parts, ${(PARTS.reduce((s, m) => s + m.geometry.attributes.position.count, 0) / 1000).toFixed(1)}k vertices`);
  })
  .catch((e) => { console.error('EXPORT FAILED:', e); process.exit(1); });
