// The player's own character models come without a skeleton. Each is weighted to joint points
// measured on it, moved into the game skeleton's bind pose, then skinned to that skeleton.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// Read off a front view at 200px per model unit: [half-width, height] of each joint, in pixels
// from the model's centre line and from its feet.
export const MEN = {
  knight: { neck: 321, shoulder: [42, 300], elbow: [60, 268], wrist: [76, 232], tip: [86, 205], hip: [20, 192], knee: [33, 102], ankle: [42, 23], toe: [45, 5] },
  raider: { neck: 314, shoulder: [41, 296], elbow: [57, 268], wrist: [70, 228], tip: [73, 200], hip: [19, 190], knee: [30, 100], ankle: [40, 23], toe: [43, 5] },
  elder: { neck: 304, shoulder: [41, 282], elbow: [58, 237], wrist: [66, 209], tip: [71, 188], hip: [16, 186], knee: [23, 100], ankle: [28, 23], toe: [30, 5] },
  brawler: { neck: 310, shoulder: [42, 284], elbow: [56, 236], wrist: [63, 193], tip: [64, 164], hip: [18, 190], knee: [27, 104], ankle: [33, 20], toe: [35, 5] },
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

  // Legs and trunk are stretched to the skeleton's heights. The head is never stretched: above the
  // neck everything scales evenly, so faces keep their shape.
  const knots = [[0, 0], [joints.hip[1] / 200, at('LeftUpLeg').y], [joints.neck / 200, at('Neck').y], [height, at('Neck').y + (height - joints.neck / 200) * k]];
  const lift = (y) => {
    let i = 1;
    while (i < knots.length - 1 && y > knots[i][0]) i++;
    const [y0, Y0] = knots[i - 1], [y1, Y1] = knots[i];
    return Y0 + ((y - y0) / (y1 - y0)) * (Y1 - Y0);
  };
  const zMid = depth(0, joints.neck / 200 - 0.25);
  const hipZ = at('Hips').z;
  const zHead = depth(0, joints.neck / 200 + 0.17);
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
      // the head sits over the skeleton's head, so helmets and turbans fit
      move: (q, out) => {
        const t = THREE.MathUtils.smoothstep(q.y, knots[2][0] - 0.04, knots[2][0] + 0.06);
        return out.set(q.x * k, lift(q.y), THREE.MathUtils.lerp((q.z - zMid) * k + hipZ, (q.z - zHead) * k + at('Head').z, t));
      },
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
      const f = THREE.MathUtils.smoothstep(v.clone().sub(s.a).dot(dir), -0.06, 0.18);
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

// Models rigged elsewhere (Unreal-style bone names) keep their own skin weights. Each bone is moved
// onto the game skeleton's joint, the fingers are closed, and the weights are renamed to our bones.
const UE = {
  pelvis: 'Hips', spine_01: 'Spine', spine_02: 'Spine1', spine_03: 'Spine2', neck_01: 'Neck', head: 'Head', head_leaf: 'Head',
  clavicle: 'Shoulder', upperarm: 'Arm', lowerarm: 'ForeArm', hand: 'Hand', thigh: 'UpLeg', calf: 'Leg', foot: 'Foot', ball: 'Foot', ball_leaf: 'Foot',
};
const NEXT = { Arm: ['ForeArm', 'lowerarm'], ForeArm: ['Hand', 'hand'], Hand: ['HandIndex1', 'middle_01'], UpLeg: ['Leg', 'calf'], Leg: ['Foot', 'foot'] };

// Character Creator skeletons say the same things with other names.
const CC = { Hip: 'pelvis', Pelvis: 'pelvis', Waist: 'spine_01', Spine01: 'spine_02', Spine02: 'spine_03', NeckTwist01: 'neck_01', Head: 'head' };
const CC_SIDE = { Clavicle: 'clavicle', Upperarm: 'upperarm', Forearm: 'lowerarm', Hand: 'hand', Thigh: 'thigh', Calf: 'calf', Foot: 'foot', ToeBase: 'ball' };
function ueName(name) {
  const m = /^CC_Base_(?:([LR])_)?(\w+?)$/.exec(name);
  if (!m) return name;
  const [, side, part] = m;
  if (!side) return CC[part] || name;
  const finger = /^(Thumb|Index|Mid|Ring|Pinky)([123])$/.exec(part);
  const base = finger ? `${finger[1] === 'Mid' ? 'middle' : finger[1].toLowerCase()}_0${finger[2]}` : CC_SIDE[part];
  return base ? `${base}_${side.toLowerCase()}` : name;
}

export async function loadRigged(url, bind) {
  const gltf = await loader.loadAsync(url);
  gltf.scene.updateMatrixWorld(true);
  const meshes = [];
  gltf.scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  // rename every node: a bone without weights of its own is missing from the skeleton's list
  gltf.scene.traverse((o) => { if (!o.isMesh) o.name = ueName(o.name); });
  const posed = meshes.map((src) => Array.from({ length: src.geometry.attributes.position.count },
    (_, i) => src.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(src.matrixWorld)));
  const box = new THREE.Box3();
  for (const list of posed) for (const v of list) box.expandByPoint(v);
  const floor = box.min.y;

  bind.scene.updateMatrixWorld(true);
  const at = (k) => bind.bones[k].getWorldPosition(new THREE.Vector3());
  const k = at('HeadTop_End').y / (box.max.y - floor);
  const byName = {};
  gltf.scene.traverse((o) => { if (!o.isMesh) byName[o.name] ||= o; });
  const where = (name) => byName[name].getWorldPosition(new THREE.Vector3());

  const parse = (name) => {
    const m = /^(.*?)_([lr])$/.exec(name);
    return m ? [m[1], m[2] === 'l' ? 'Left' : 'Right', '_' + m[2]] : [name, '', ''];
  };
  // where each of the model's bones carries its vertices
  const moves = new Map();
  const moveFor = (base, side, suffix) => {
    // collarbones, neck and head ride with the chest, keeping the model's own proportions
    if (/^(clavicle|neck_01|head|Head)$/.test(base)) return moveFor('spine_03', '', '');
    const key = base + suffix;
    if (moves.has(key)) return moves.get(key);
    const ours = side + UE[base];
    const part = UE[base];
    let from = key;
    if (base.startsWith('ball')) from = 'foot' + suffix; // toes ride on the foot
    const P = where(from);
    // the shoulder stays where the model has it on the chest; only the elbow goes to our joint
    const G = base === 'upperarm' ? moveFor('spine_03', '', '')(P) : at(ours);
    const turn = new THREE.Quaternion();
    let stretch = 1, axis = new THREE.Vector3(0, 1, 0);
    if (NEXT[part] && part !== 'Foot') {
      const [end, theirs] = NEXT[part];
      const d = where(theirs + suffix).sub(P), D = at(side + end).sub(G);
      turn.setFromUnitVectors(d.clone().normalize(), D.clone().normalize());
      axis = D.clone().normalize();
      if (part !== 'Hand') stretch = D.length() / (d.length() * k);
    }
    const move = (v) => {
      const out = v.clone().sub(P).applyQuaternion(turn).multiplyScalar(k);
      out.addScaledVector(axis, out.dot(axis) * (stretch - 1));
      return out.add(G);
    };
    moves.set(key, move);
    return move;
  };

  // Fingers: bend each joint in turn, palm downwards, then treat them as part of the hand.
  const fingers = new Map();
  for (const [s, side] of [['_l', 'Left'], ['_r', 'Right']]) {
    const hand = moveFor('hand', side, s);
    const along = at(side + 'HandIndex1').sub(at(side + 'Hand')).normalize();
    for (const f of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      const hinge = new THREE.Vector3().crossVectors(along, new THREE.Vector3(0, -1, 0)).normalize();
      const bends = f === 'thumb' ? [0.25, 0.5, 0.6] : [1.15, 1.35, 0.9];
      let chain = hand;
      for (let j = 1; j <= 3; j++) {
        const bone = byName[`${f}_0${j}${s}`];
        if (!bone) break;
        const prev = chain;
        const pivot = prev(where(bone.name));
        const q = new THREE.Quaternion().setFromAxisAngle(hinge.clone(), bends[j - 1]);
        const move = (v) => prev(v).sub(pivot).applyQuaternion(q).add(pivot);
        chain = move;
        fingers.set(bone.name, { move, ours: side + 'Hand' });
        const tip = byName[`${f}_04_leaf${s}`];
        if (j === 3 && tip) fingers.set(tip.name, { move, ours: side + 'Hand' });
      }
    }
  }

  // The mesh keeps the model's own shape; how each bone reaches our skeleton goes into its bind
  // matrix. Moving the vertices first and skinning them again folded the shoulders twice.
  const parts = meshes.map((src, part) => {
    const sg = src.geometry, verts = posed[part], count = verts.length;
    const names = [], pre = [];
    const skinIndex = new Uint16Array(count * 4), skinWeight = new Float32Array(count * 4);
    for (const bone of src.skeleton.bones) {
      let b = bone, target = null;
      while (b && !target) {
        const [base, side, suffix] = parse(b.name);
        if (fingers.has(b.name)) target = fingers.get(b.name);
        else if (UE[base]) target = { move: moveFor(base, side, suffix), ours: side + UE[base] };
        b = b.parent;
      }
      target ||= { move: moveFor('pelvis', '', ''), ours: 'Hips' };
      const o = target.move(new THREE.Vector3());
      const [x, y, z] = [0, 1, 2].map((i) => target.move(new THREE.Vector3().setComponent(i, 1)).sub(o));
      names.push(target.ours);
      pre.push(new THREE.Matrix4().makeBasis(x, y, z).setPosition(o));
    }
    for (let i = 0; i < count; i++) {
      let total = 0;
      for (let j = 0; j < 4; j++) total += sg.attributes.skinWeight.getComponent(i, j);
      for (let j = 0; j < 4; j++) {
        skinIndex[i * 4 + j] = sg.attributes.skinIndex.getComponent(i, j);
        skinWeight[i * 4 + j] = sg.attributes.skinWeight.getComponent(i, j) / (total || 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts.flatMap((v) => v.toArray())), 3));
    if (sg.attributes.uv) geo.setAttribute('uv', sg.attributes.uv); // plain-colour parts carry none
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    geo.setIndex(sg.index);
    geo.computeVertexNormals();
    return { geo, material: src.material, names, pre };
  });
  return { parts };
}

// Swap a freshly cloned (bind pose) character's body for one of the models.
export function wear(char, man) {
  const old = [];
  char.scene.traverse((o) => { if (o.isSkinnedMesh) old.push(o); });
  old.forEach((o) => o.removeFromParent());
  char.scene.updateMatrixWorld(true);
  for (const part of man.parts || [man]) {
    const bones = part.names.map((n) => char.bones[n]);
    const mesh = new THREE.SkinnedMesh(part.geo, part.material);
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    char.scene.add(mesh);
    mesh.updateMatrixWorld(true);
    const inverses = bones.map((b, i) => {
      const m = b.matrixWorld.clone().invert();
      return part.pre ? m.multiply(part.pre[i]) : m;
    });
    mesh.bind(new THREE.Skeleton(bones, inverses), mesh.matrixWorld);
  }
}
