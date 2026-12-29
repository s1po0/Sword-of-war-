// Strip the CC0 Universal Animation Library (Quaternius) down to the clips the game uses.
import { NodeIO } from '@gltf-transform/core';
import { prune, resample } from '@gltf-transform/functions';
const KEEP = ['Sword_Idle', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sword_Attack', 'Hit_Head', 'Hit_Chest'];
const io = new NodeIO();
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();
for (const a of root.listAnimations()) {
  if (KEEP.includes(a.getName())) continue;
  for (const c of a.listChannels()) c.dispose();
  for (const s of a.listSamplers()) s.dispose();
  a.dispose();
}
for (const list of [root.listMeshes(), root.listSkins(), root.listMaterials(), root.listTextures()]) for (const x of list) x.dispose();
await doc.transform(resample(), prune({ keepLeaves: true }));
await io.write(process.argv[3], doc);
