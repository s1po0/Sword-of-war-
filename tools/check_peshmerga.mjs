// Verifies man_peshmerga.glb: skin, bones the game's loadRigged needs, weights, bone coverage.
import { NodeIO } from '@gltf-transform/core';

const UE = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head',
  'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l',
  'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
  'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const FINGERS = ['thumb', 'index', 'middle', 'ring', 'pinky'];

let fail = 0;
const check = (ok, label) => { console.log(`${ok ? '✅' : '🔴'} ${label}`); if (!ok) fail++; };

const doc = await (new NodeIO()).read('public/game/man_peshmerga.glb');
const root = doc.getRoot();
const skins = root.listSkins();
const meshes = root.listMeshes();
check(meshes.length > 0, `mesh: **${meshes.length}** بەش`);
check(skins.length === meshes.length, `skin بۆ هەر mesh: ${skins.length}/${meshes.length}`);

// union of joints across skins
const joints = new Set();
for (const s of skins) for (const j of s.listJoints()) joints.add(j.getName());
const need = [...UE, ...FINGERS.flatMap(f => [`${f}_01_l`, `${f}_03_l`, `${f}_04_leaf_l`, `${f}_01_r`, `${f}_03_r`, `${f}_04_leaf_r`])];
const missing = need.filter(n => !joints.has(n));
check(missing.length === 0, missing.length ? `bone ـە ونبووەکان: ${missing.join(', ')}` : `هەموو ${need.length} bone ـە پێویستەکانی loadRigged هەن (کۆی joints: ${joints.size})`);

let verts = 0, badWeights = 0;
for (const m of meshes) {
  for (const prim of m.listPrimitives()) {
    const pos = prim.getAttribute('POSITION'), sw = prim.getAttribute('WEIGHTS_0');
    if (!pos || !sw) { badWeights += pos ? pos.getCount() : 1; continue; }
    verts += pos.getCount();
    const arr = sw.getArray(), es = sw.getElementSize();
    for (let i = 0; i < pos.getCount(); i++) {
      let s = 0; for (let k = 0; k < es; k++) s += arr[i * es + k];
      if (Math.abs(s - 1) > 0.02) badWeights++;
    }
  }
}
check(badWeights === 0, badWeights ? `weights ـە خراپەکان: ${badWeights}` : `هەموو skin weights ـەکان کۆیان 1 ـە (${verts.toLocaleString()} vertex)`);

// highest bone = head; check height range via node translations
let maxY = -1e9;
for (const n of root.listNodes()) maxY = Math.max(maxY, n.getTranslation()[1]);
check(maxY > 1.55 && maxY < 1.95, `بەرزترین bone: ${maxY.toFixed(2)}m (چاوەڕوان ~1.63–1.9)`);

let ibmTotal = 0, jointTotal = 0;
for (const s of skins) { ibmTotal += s.getInverseBindMatrices() !== null ? 1 : 0; jointTotal += s.listJoints().length; }
check(jointTotal > 0 && ibmTotal === skins.length, `inverseBindMatrices لە هەموو ${skins.length} skin دا هەن (${jointTotal} joint)`);

console.log(fail === 0 ? '\n🏆 پشکنین تەواو — مۆدێلەکە ئامادەیە بۆ loadRigged و wear()' : `\n⛔ ${fail} کێشە`);
process.exit(fail === 0 ? 0 : 1);
