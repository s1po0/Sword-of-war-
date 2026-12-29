// Code-built gear: spear, war axe, round shield, helmet and breastplate.
import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

const iron = new THREE.MeshStandardMaterial({ color: 0x8b8f96, metalness: 0.95, roughness: 0.42, side: THREE.DoubleSide });
const dark = new THREE.MeshStandardMaterial({ color: 0x3b3d42, metalness: 0.9, roughness: 0.55 });
const wood = new THREE.MeshStandardMaterial({ color: 0x4a2e1a, roughness: 0.85 });
const leather = new THREE.MeshStandardMaterial({ color: 0x2b1a10, roughness: 0.7 });

const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
};

// Both point along +Y, centred on the origin, like the sword models.
export function makePolearm(id, length) {
  const g = new THREE.Group();
  const half = length / 2;
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.021, length * 0.94, 10), wood, 0, -length * 0.03));
  if (id === 'spear') {
    const tip = mesh(new THREE.ConeGeometry(0.045, 0.26, 4), iron, 0, half - 0.13);
    tip.scale.z = 0.35;
    g.add(tip, mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.09, 10), dark, 0, half - 0.3));
  } else {
    const s = new THREE.Shape();
    s.moveTo(0, 0.06);
    s.quadraticCurveTo(0.09, 0.07, 0.19, 0.15);
    s.quadraticCurveTo(0.25, 0, 0.19, -0.15);
    s.quadraticCurveTo(0.09, -0.06, 0, -0.05);
    const blade = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1 });
    g.add(mesh(blade, iron, 0.012, half - 0.17, -0.006), mesh(new THREE.BoxGeometry(0.07, 0.12, 0.045), dark, -0.01, half - 0.17));
  }
  const wrap = new THREE.Group();
  wrap.add(g);
  return { scene: wrap, axis: 'y', length, halfLen: half };
}

// A round shield carried in front of the left forearm; it really stops blades.
export class Shield {
  constructor(world, scene, ragdoll, registry, groups) {
    this.world = world;
    this.owner = ragdoll;
    this.visual = new THREE.Group();
    const face = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.035, 28), wood);
    face.rotation.x = Math.PI / 2;
    const boss = mesh(new THREE.SphereGeometry(0.075, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), iron, 0, 0, 0.015);
    boss.rotation.x = Math.PI / 2;
    this.visual.add(face, mesh(new THREE.TorusGeometry(0.3, 0.018, 8, 36), dark), boss);
    scene.add(this.visual);
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -5, 0));
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.cylinder(0.03, 0.3)
        .setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
        .setCollisionGroups(groups)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
        .setContactForceEventThreshold(4),
      this.body
    );
    registry.set(this.collider.handle, { kind: 'shield', shield: this });
    this.dropped = false;
  }

  update(yaw) {
    if (this.dropped) return;
    const p = this.owner.partWorldPos('forearmL');
    p.x += Math.sin(yaw) * 0.12;
    p.z += Math.cos(yaw) * 0.12;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.body.setNextKinematicTranslation(p);
    this.body.setNextKinematicRotation(q);
    this.visual.position.copy(p);
    this.visual.quaternion.copy(q);
  }

  // The arm is gone or its owner is dead: it falls to the floor.
  drop() {
    if (this.dropped) return;
    this.dropped = true;
    this.visual.position.y = 0.04;
    this.visual.rotation.set(-Math.PI / 2, 0, this.visual.rotation.y);
    this.collider.setEnabled(false);
  }

  dispose(registry) {
    registry.delete(this.collider.handle);
    this.visual.removeFromParent();
    try { this.world.removeRigidBody(this.body); } catch (e) { /* gone */ }
  }
}

// Fix a mesh to a ragdoll part, placed in the part's own frame (Y along the limb, Z forward).
function fit(part, m) {
  m.updateMatrix();
  const local = part.offsetM.clone().invert().multiply(m.matrix);
  local.decompose(m.position, m.quaternion, m.scale);
  part.bone.add(m);
  return m;
}

// A dressed model already shows its own cuirass, so it only needs the helmet.
export function wearArmor(ragdoll, dressed) {
  const { head, torso } = ragdoll.parts;
  const dome = mesh(new THREE.SphereGeometry(0.135, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), iron, 0, 0.035, 0);
  const rim = mesh(new THREE.TorusGeometry(0.134, 0.012, 8, 28), dark, 0, 0.027, 0);
  rim.rotation.x = Math.PI / 2;
  const nasal = mesh(new THREE.BoxGeometry(0.026, 0.11, 0.014), dark, 0, -0.01, 0.132);
  const plate = mesh(new THREE.CylinderGeometry(0.202, 0.168, torso.len * 0.82, 24, 1, true), iron, 0, 0.03, 0);
  plate.scale.z = 0.78;
  const belt = mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.06, 24, 1, true), leather, 0, 0.03 - torso.len * 0.41, 0);
  belt.scale.z = 0.8;
  for (const m of [dome, rim, nasal]) fit(head, m);
  if (!dressed) for (const m of [plate, belt]) fit(torso, m);
}

// Metal turns an edge far better than it stops a heavy blow.
export function armorFactor(part, kind) {
  if (part !== 'head' && part !== 'torso') return 1;
  return kind === 'cut' ? 0.4 : kind === 'pierce' ? 0.65 : 0.9;
}
