import * as THREE from 'three';

// Location-based injuries: bleeding, disarm, limp, dizziness and knock-down.
const ARM = ['upperArmR', 'forearmR', 'handR'];
const LEG = /^(thigh|shin|foot)/;

export class Wounds {
  constructor() {
    this.bleed = 0; this.arm = 0; this.limp = 0;
    this.disarmed = 0; this.dizzy = 0; this.drip = 0;
  }

  // kind: 'cut' | 'pierce' | 'blunt'. Returns what happened so the caller can show it.
  hit(part, dmg, kind, ragdoll) {
    const out = {};
    if (kind !== 'blunt') this.bleed = Math.min(3, this.bleed + dmg * (kind === 'pierce' ? 0.05 : 0.03));
    if (ARM.includes(part)) {
      this.arm += dmg;
      if (this.arm > 28 && this.disarmed <= 0) { this.arm = 0; this.disarmed = 3.5; out.disarm = true; }
    }
    if (LEG.test(part)) { this.limp = Math.min(0.6, this.limp + dmg / 60); out.limp = true; }
    if (part === 'head' && dmg > 8) { this.dizzy = 2.2; out.dizzy = true; }
    const heavy = dmg > 30 || (kind === 'blunt' && dmg > 16 && (part === 'head' || part === 'torso'));
    if (heavy && ragdoll.knockTimer <= 0) { ragdoll.knockTimer = 1.3; out.knock = true; }
    return out;
  }

  update(dt, ragdoll) {
    this.disarmed -= dt;
    this.dizzy -= dt;
    if (ragdoll.dead || this.bleed <= 0.05) return false;
    ragdoll.health -= this.bleed * dt;
    this.bleed *= Math.exp(-0.09 * dt);
    if (ragdoll.health <= 0) ragdoll.die();
    this.drip -= dt * this.bleed;
    if (this.drip > 0) return false;
    this.drip = 0.7;
    return true;
  }

  get downOrOut() { return this.disarmed > 0; }
}

// Where along the blade, and how, did it land?
export function hitKind(sword, point, tipVel) {
  const t = sword.body.translation();
  const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().copy(sword.body.rotation()));
  const along = new THREE.Vector3().subVectors(point, t).dot(axis) / sword.halfLen;
  if (along < (sword.def.head ?? -0.3)) return 'blunt';
  if (along > 0.55 && Math.abs(axis.dot(tipVel.clone().normalize())) > 0.6) return 'pierce';
  return 'cut';
}

const woundGeo = new THREE.SphereGeometry(1, 8, 6);
const woundMat = new THREE.MeshStandardMaterial({ color: 0x4a0505, roughness: 0.35 });
const BONE = {
  head: 'Head', torso: 'Spine2', pelvis: 'Hips', upperArmL: 'LeftArm', forearmL: 'LeftForeArm', handL: 'LeftHand',
  upperArmR: 'RightArm', forearmR: 'RightForeArm', handR: 'RightHand', thighL: 'LeftUpLeg', shinL: 'LeftLeg',
  footL: 'LeftFoot', thighR: 'RightUpLeg', shinR: 'RightLeg', footR: 'RightFoot',
};

// A dark gash that sticks to the skin and moves with the bone.
export function addGash(fighter, part, point, dir) {
  const bone = fighter.visualChar.bones[BONE[part]];
  if (!bone) return;
  const m = new THREE.Mesh(woundGeo, woundMat);
  m.position.copy(point);
  m.scale.set(0.012, 0.055, 0.012);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  m.updateMatrixWorld(true);
  bone.updateWorldMatrix(true, false);
  bone.attach(m);
  (fighter.gashes ||= []).push(m);
  if (fighter.gashes.length > 10) fighter.gashes.shift().removeFromParent();
}
