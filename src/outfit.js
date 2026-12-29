// Clothes grown from the body itself: the triangles of each region, pushed out along their normals.
// They share the skeleton, so they bend (and get cut off) with the body.
import * as THREE from 'three';

function weave(base, line, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = line;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const rings = (g) => {
  g.lineWidth = 2.5;
  for (let y = 0; y <= 64; y += 8) for (let x = (y % 16 ? 4 : 0); x <= 64; x += 8) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.stroke(); }
};
const grain = (g) => {
  g.lineWidth = 1;
  for (let i = 0; i < 260; i++) { const x = (i * 37) % 64, y = (i * 23) % 64; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y + 1); g.stroke(); }
};

let mats = null;
function materials() {
  if (mats) return mats;
  const cloth = (color, map, repeat, extra = {}) => {
    map.repeat.set(repeat, repeat);
    return new THREE.MeshStandardMaterial({ color, map, roughness: 0.9, side: THREE.DoubleSide, ...extra });
  };
  const mail = cloth(0xffffff, weave('#4a4d52', '#b4b8bf', rings), 14, { metalness: 0.55, roughness: 0.62 });
  const wool = (color) => cloth(color, weave('#c9c2b6', '#8d857a', grain), 12);
  const hide = (color) => cloth(color, weave('#bfae9c', '#6f5f50', grain), 8, { roughness: 0.7 });
  mats = { mail, trousers: wool(0x4a3a2c), boots: hide(0x3a2416), gloves: hide(0x2a1a10), belt: hide(0x1c100a), blue: wool(0x24406e), red: wool(0x6e1a14) };
  return mats;
}

const SHIRT = /^(Spine|Spine1|Spine2|LeftShoulder|RightShoulder|LeftArm|RightArm|LeftForeArm|RightForeArm)$/;
// [name, which vertices (bone, height in metres), thickness in metres]
const PIECES = [
  ['mail', (b) => SHIRT.test(b), 0.011],
  ['trousers', (b) => /^(Hips|.*UpLeg|LeftLeg|RightLeg)$/.test(b), 0.012],
  ['boots', (b, y) => /(Foot|ToeBase)$/.test(b) || (/^(Left|Right)Leg$/.test(b) && y < 0.4), 0.022],
  ['gloves', (b) => /Hand/.test(b), 0.005],
  ['tabard', (b, y) => /^(Spine|Spine1|Spine2|Hips)$/.test(b) || (/UpLeg$/.test(b) && y > 0.72), 0.024],
  ['belt', (b, y) => /^(Hips|Spine)$/.test(b) && y > 0.98 && y < 1.07, 0.032],
];

const cache = new Map();

function build(mesh, names) {
  const src = mesh.geometry;
  const { position, normal, uv, skinIndex, skinWeight } = src.attributes;
  const v = new THREE.Vector3();
  const bone = [], height = [], world = [];
  for (let i = 0; i < position.count; i++) {
    let best = 0, w = -1;
    for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > w) { w = skinWeight.getComponent(i, k); best = skinIndex.getComponent(i, k); }
    bone.push(names[best]);
    world.push(mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld));
    height.push(world[i].y);
  }
  const index = src.index ? src.index.array : [...Array(position.count).keys()];
  // How many metres one unit of the mesh is once skinned: the median over its edges.
  const ratios = [];
  const step = Math.max(3, Math.floor(index.length / 900) * 3);
  for (let i = 0; i + 1 < index.length; i += step) {
    const local = v.fromBufferAttribute(position, index[i]).distanceTo(new THREE.Vector3().fromBufferAttribute(position, index[i + 1]));
    if (local > 0) ratios.push(world[index[i]].distanceTo(world[index[i + 1]]) / local);
  }
  const scale = ratios.sort((a, b) => a - b)[ratios.length >> 1];
  return PIECES.map(([name, has, thick]) => {
    const inside = bone.map((b, i) => has(b, height[i]));
    const tris = [];
    for (let i = 0; i < index.length; i += 3) {
      if (inside[index[i]] && inside[index[i + 1]] && inside[index[i + 2]]) tris.push(index[i], index[i + 1], index[i + 2]);
    }
    const pos = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(normal, i).normalize().multiplyScalar(thick / scale);
      pos.set([position.getX(i) + v.x, position.getY(i) + v.y, position.getZ(i) + v.z], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', normal);
    if (uv) geo.setAttribute('uv', uv);
    geo.setAttribute('skinIndex', skinIndex);
    geo.setAttribute('skinWeight', skinWeight);
    geo.setIndex(tris);
    return [name, geo];
  });
}

// Call while the character still stands in its bind pose.
export function dress(char, tabard) {
  const m = materials();
  const keyOf = new Map(Object.entries(char.bones).map(([k, b]) => [b, k]));
  const bodies = [];
  char.scene.updateMatrixWorld(true);
  char.scene.traverse((o) => { if (o.isSkinnedMesh) bodies.push(o); });
  for (const body of bodies) {
    // Bones we don't name (fingers, toes) belong to their nearest named ancestor.
    const names = body.skeleton.bones.map((b) => {
      let p = b;
      while (p && !keyOf.has(p)) p = p.parent;
      return p ? keyOf.get(p) : '';
    });
    const key = body.geometry.uuid;
    if (!cache.has(key)) cache.set(key, build(body, names));
    for (const [name, geo] of cache.get(key)) {
      if (!geo.index.count) continue;
      const piece = new THREE.SkinnedMesh(geo, name === 'tabard' ? m[tabard] : m[name]);
      piece.position.copy(body.position);
      piece.quaternion.copy(body.quaternion);
      piece.scale.copy(body.scale);
      piece.castShadow = true;
      piece.frustumCulled = false;
      body.parent.add(piece);
      piece.updateMatrixWorld(true);
      piece.bind(body.skeleton, body.bindMatrix);
    }
  }
}
