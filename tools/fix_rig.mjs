// Some meshes in injured_super_human are stored at -1000x the bind-pose scale. Bake them back.
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2]);
const done = new Set();
for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
  const pos = p.getAttribute('POSITION');
  if (Math.max(...pos.getMax([]).map(Math.abs), ...pos.getMin([]).map(Math.abs)) < 10) continue;
  const each = (acc, fn) => {
    if (!acc || done.has(acc)) return;
    done.add(acc);
    const a = acc.getArray();
    for (let i = 0; i < a.length; i += acc.getElementSize()) for (let k = 0; k < 3; k++) a[i + k] = fn(a[i + k]);
    acc.setArray(a);
  };
  each(pos, (v) => v * -0.001);
  each(p.getAttribute('NORMAL'), (v) => -v);
  each(p.getAttribute('TANGENT'), (v) => -v);
  const ix = p.getIndices();
  if (ix && !done.has(ix)) {
    done.add(ix);
    const a = ix.getArray();
    for (let i = 0; i < a.length; i += 3) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]];
    ix.setArray(a);
  }
}
await io.write(process.argv[3], doc);
