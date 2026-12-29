import * as THREE from 'three';

// Dismemberment: a heavy cut takes the limb off at its joint.
const CHAIN = {
  upperArmL: ['upperArmL', 'forearmL', 'handL'], forearmL: ['forearmL', 'handL'], handL: ['handL'],
  upperArmR: ['upperArmR', 'forearmR', 'handR'], forearmR: ['forearmR', 'handR'], handR: ['handR'],
  shinL: ['shinL', 'footL'], footL: ['footL'], shinR: ['shinR', 'footR'], footR: ['footR'],
};
const skin = new THREE.MeshStandardMaterial({ color: 0x8a5a45, roughness: 0.75 });
const flesh = new THREE.MeshStandardMaterial({ color: 0x5a0606, roughness: 0.3 });

export function canSever(ragdoll, part, dmg, kind) {
  return kind === 'cut' && !!CHAIN[part] && !ragdoll.severed.has(part) && dmg > 20 && ragdoll.parts[part].hp < 42;
}

export function sever(scene, fighter, part) {
  const keys = CHAIN[part].filter((k) => !fighter.ragdoll.severed.has(k));
  fighter.ragdoll.sever(keys);
  for (const k of keys) {
    const p = fighter.ragdoll.parts[k];
    const r = p.def.r * 0.9;
    const gib = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(p.len - r, 0.02), 4, 10), skin);
    const end = new THREE.Mesh(new THREE.SphereGeometry(r * 0.95, 8, 6), flesh);
    end.position.y = -p.len / 2;
    end.visible = k === keys[0];
    gib.add(end);
    gib.castShadow = true;
    scene.add(gib);
    (fighter.gibs ||= []).push({ mesh: gib, part: p });
  }
  return keys;
}

export function updateGibs(fighter) {
  for (const { mesh, part } of fighter.gibs || []) {
    mesh.position.copy(part.body.translation());
    mesh.quaternion.copy(part.body.rotation());
  }
}

export function removeGibs(fighter) {
  for (const { mesh } of fighter.gibs || []) { mesh.removeFromParent(); mesh.geometry.dispose(); }
}
