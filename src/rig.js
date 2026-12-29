// The player's own character models come without a skeleton. Each is weighted to joint points
// measured on it, moved into the game skeleton's bind pose, then skinned to that skeleton.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Read off a front view at 200px per model unit: [half-width, height] of each joint, in pixels
// from the model's centre line and from its feet.
export const MEN = {
  knight: { neck: 265, shoulder: [42, 295], elbow: [71, 240], wrist: [90, 195], tip: [97, 165], hip: [20, 175], knee: [33, 95], ankle: [42, 23], toe: [45, 5] },
  raider: { neck: 262, shoulder: [41, 290], elbow: [65, 235], wrist: [80, 193], tip: [87, 165], hip: [18, 170], knee: [30, 90], ankle: [40, 23], toe: [43, 5] },
  elder: { neck: 290, shoulder: [36, 283], elbow: [65, 228], wrist: [80, 188], tip: [87, 160], hip: [15, 178], knee: [23, 93], ankle: [28, 23], toe: [30, 5] },
  brawler: { neck: 292, shoulder: [41, 280], elbow: [56, 230], wrist: [65, 188], tip: [67, 155], hip: [17, 175], knee: [27, 95], ankle: [33, 20], toe: [35, 5] },
};

const LIMBS = [
  // bone, end bone, from, to, capture radius
  ['Arm', 'ForeArm', 'shoulder', 'elbow', 0.075], ['ForeArm', 'Hand', 'elbow', 'wrist', 0.065],
  ['Hand', 'HandIndex1', 'wrist', 'tip', 0.055], ['UpLeg', 'Leg', 'hip', 'knee', 0.1],
  ['Leg', 'Foot', 'knee', 'ankle', 0.08], ['Foot', 'ToeBase', 'ankle', 'toe', 0.07],
];
const TORSO = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

export async function loadMan(url, id, bind) {
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  let src = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !src) src = o; });
  const geo = new THREE.BufferGeometry();
  const count = src.geometry.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) v.fromBufferAttribute(src.geometry.attributes.position, i).applyMatrix4(src.matrixWorld).toArray(pos, i * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', src.geometry.attributes.uv);
  geo.setIndex(src.geometry.index);
  geo.computeBoundingBox();
  const box = geo.boundingBox, c = box.getCenter(new THREE.Vector3());
  geo.translate(-c.x, -box.min.y, -c.z);
  const height = box.max.y - box.min.y;

  bind.scene.updateMatrixWorld(true);
  const at = (k) => bind.bones[k].getWorldPosition(new THREE.Vector3());
  const top = at('HeadTop_End').y;
  const k = top / height;
  const joints = MEN[id];
  const left = Math.sign(at('LeftArm').x) || 1;

  // Depth of each joint: the middle of the mesh around it.
  const depth = (x, y) => {
    let lo = 9, hi = -9;
    for (let i = 0; i < count; i++) {
      if (Math.abs(pos[i * 3] - x) < 0.035 && Math.abs(pos[i * 3 + 1] - y) < 0.035) { lo = Math.min(lo, pos[i * 3 + 2]); hi = Math.max(hi, pos[i * 3 + 2]); }
    }
    return lo > hi ? 0 : (lo + hi) / 2;
  };

  // Close the open hand: roll everything past the knuckles round a grip, palm downwards.
  const curl = (p, axis) => {
    const along = p.dot(axis), knuckle = 0.075 * k, r = 0.026;
    if (along <= knuckle) return;
    const up = new THREE.Vector3(0, 1, 0).addScaledVector(axis, -axis.y).normalize();
    const h = p.dot(up), a = Math.min((along - knuckle) / r, 3.6);
    p.addScaledVector(axis, knuckle + (r + h) * Math.sin(a) - along);
    p.addScaledVector(up, -r + (r + h) * Math.cos(a) - h);
  };

  const segments = [];
  for (const [side, sign] of [['Left', left], ['Right', -left]]) {
    for (const [name, end, from, to, radius] of LIMBS) {
      const p = (j) => { const x = sign * joints[j][0] / 200, y = joints[j][1] / 200; return new THREE.Vector3(x, y, depth(x, y)); };
      const a = p(from), b = p(to);
      if (to === 'toe') b.z += 0.13;
      const A = at(side + name), B = at(side + end);
      const da = b.clone().sub(a), dB = B.clone().sub(A);
      const turn = new THREE.Quaternion().setFromUnitVectors(da.clone().normalize(), dB.clone().normalize());
      segments.push({
        bone: side + name, a, b, radius, sign, arm: name.includes('Arm') || name === 'Hand',
        fist: name === 'Hand', shoulder: name === 'Arm',
        move(q, out, f = 1) { // f < 1: swung only part of the way, for skin round the shoulder
          out.copy(q).sub(a).applyQuaternion(f < 1 ? new THREE.Quaternion().slerp(turn, f) : turn);
          const axis = dB.clone().normalize(), along = out.dot(axis);
          out.addScaledVector(axis, -along).multiplyScalar(k).addScaledVector(axis, along * dB.length() / da.length());
          if (name === 'Hand') curl(out, axis);
          return out.add(A);
        },
      });
    }
  }

  // Torso and head keep their shape; only the heights are stretched to the skeleton's.
  const knots = [[0, 0], [joints.hip[1] / 200, at('LeftUpLeg').y], [joints.neck / 200, at('Neck').y], [height, top]];
  const lift = (y) => {
    let i = 1;
    while (i < knots.length - 1 && y > knots[i][0]) i++;
    const [y0, Y0] = knots[i - 1], [y1, Y1] = knots[i];
    return Y0 + ((y - y0) / (y1 - y0)) * (Y1 - Y0);
  };
  const widen = Math.abs(at('LeftArm').x) / (joints.shoulder[0] / 200);
  const zMid = depth(0, joints.neck / 200 - 0.25);
  const hipZ = at('Hips').z;
  const heights = TORSO.map((n) => at(n).y);
  const inY = (Y) => { // inverse of lift, for the torso bones' heights on this model
    let i = 1;
    while (i < knots.length - 1 && Y > knots[i][1]) i++;
    const [y0, Y0] = knots[i - 1], [y1, Y1] = knots[i];
    return y0 + ((Y - Y0) / (Y1 - Y0)) * (y1 - y0);
  };
  TORSO.forEach((bone, i) => {
    const a = new THREE.Vector3(0, inY(heights[i]), zMid);
    const b = new THREE.Vector3(0, i + 1 < TORSO.length ? inY(heights[i + 1]) : height, zMid);
    segments.push({
      bone, a, b, radius: i === 5 ? 0.11 : 0.16, sign: 0, arm: false,
      move: (q, out) => out.set(q.x * Math.min(widen, k * 1.15), lift(q.y), (q.z - zMid) * k + hipZ),
    });
  });

  const names = segments.map((s) => s.bone);
  const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4);
  const line = new THREE.Line3(), near = new THREE.Vector3(), out = new THREE.Vector3(), sum = new THREE.Vector3();
  const shoulderX = joints.shoulder[0] / 200;
  for (let i = 0; i < count; i++) {
    v.fromArray(pos, i * 3);
    const scores = [];
    segments.forEach((s, n) => {
      if (s.sign && v.x * s.sign < -0.005) return; // the other side's limb
      if (s.arm && Math.abs(v.x) < shoulderX * 0.85) return; // the trunk
      line.set(s.a, s.b).closestPointToPoint(v, true, near);
      const d = Math.max(v.distanceTo(near) / s.radius, 0.05);
      scores.push([1 / d ** 8, n]);
    });
    scores.sort((x, y) => y[0] - x[0]);
    const best = scores.slice(0, 3);
    const total = best.reduce((t, x) => t + x[0], 0);
    sum.set(0, 0, 0);
    const mix = best.map(([w, n]) => [w / total, n]);
    // Shoulder plates stay with the chest; the arm takes over gradually below the joint.
    let spare = 0;
    const bake = mix.map(([w, n]) => [w, n, 1]);
    for (const [j, m] of mix.entries()) {
      const s = segments[m[1]];
      if (!s.shoulder) continue;
      const dir = s.b.clone().sub(s.a).normalize();
      const f = THREE.MathUtils.smoothstep(v.clone().sub(s.a).dot(dir), -0.02, 0.13);
      spare += m[0] * (1 - f);
      bake[j][2] = f;
      m[0] *= f;
    }
    if (spare > 0) mix.push([spare, names.indexOf('Spine2')]);
    mix.forEach(([w, n], j) => {
      skinIndex[i * 4 + j] = n;
      skinWeight[i * 4 + j] = w;
    });
    for (const [w, n, f] of bake) sum.addScaledVector(segments[n].move(v, out, f), w);
    sum.toArray(pos, i * 3);
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geo.computeVertexNormals();
  const material = src.material;
  material.metalness = 0.15;
  material.roughness = 0.75;
  material.metalnessMap = material.roughnessMap = null;
  return { geo, material, names };
}

// Swap a freshly cloned (bind pose) character's body for one of the models.
export function wear(char, man) {
  const old = [];
  char.scene.traverse((o) => { if (o.isSkinnedMesh) old.push(o); });
  old.forEach((o) => o.removeFromParent());
  char.scene.updateMatrixWorld(true);
  const bones = man.names.map((n) => char.bones[n]);
  const mesh = new THREE.SkinnedMesh(man.geo, man.material);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  char.scene.add(mesh);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones, bones.map((b) => b.matrixWorld.clone().invert())), mesh.matrixWorld);
}
