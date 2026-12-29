// Recast navmesh over the fight ring, with holes where the pillars stand.
import { init, NavMeshQuery } from 'recast-navigation';
import { generateSoloNavMesh } from 'recast-navigation/generators';
import { CFG } from './config.js';

export const PILLARS = [0, 1, 2].map((i) => {
  const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
  return { x: Math.cos(a) * 3.6, z: Math.sin(a) * 3.6, r: 0.55 };
});

export async function buildNav() {
  await init();
  const pos = [], idx = [];
  const tri = (a, b, c) => { const n = pos.length / 3; pos.push(...a, ...b, ...c); idx.push(n, n + 1, n + 2); };
  const R = CFG.arenaRadius - 0.6;
  const ring = (x, z, r, y, i, n) => [x + Math.cos((i / n) * 6.2832) * r, y, z + Math.sin((i / n) * 6.2832) * r];
  for (let i = 0; i < 32; i++) tri([0, 0, 0], ring(0, 0, R, 0, i + 1, 32), ring(0, 0, R, 0, i, 32));
  for (const p of PILLARS) {
    for (let i = 0; i < 12; i++) {
      const a = ring(p.x, p.z, p.r, 0, i, 12), b = ring(p.x, p.z, p.r, 0, i + 1, 12);
      const A = [a[0], 3, a[2]], B = [b[0], 3, b[2]];
      tri(a, A, b); tri(b, A, B); tri([p.x, 3, p.z], B, A);
    }
  }
  const { success, navMesh } = generateSoloNavMesh(pos, idx, { cs: 0.15, ch: 0.2, walkableRadius: 3, walkableHeight: 9, walkableClimb: 1 });
  if (!success) return null;
  const query = new NavMeshQuery(navMesh);
  return {
    // Next point to walk towards on the way to `to`.
    next(from, to) {
      const { path } = query.computePath({ x: from.x, y: 0, z: from.z }, { x: to.x, y: 0, z: to.z });
      return path?.find((p) => Math.hypot(p.x - from.x, p.z - from.z) > 0.25) || to;
    },
  };
}

// Keep a walker out of the pillars.
export function avoidPillars(pos) {
  for (const p of PILLARS) {
    const dx = pos.x - p.x, dz = pos.z - p.z, d = Math.hypot(dx, dz), min = p.r + 0.3;
    if (d < min && d > 1e-4) { pos.x = p.x + (dx / d) * min; pos.z = p.z + (dz / d) * min; }
  }
}
