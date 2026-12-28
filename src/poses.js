import * as THREE from 'three';

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

const ORDER = [
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot',
  'RightUpLeg', 'RightLeg', 'RightFoot',
];

const CHILD = {
  Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', Head: 'HeadTop_End',
  LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', LeftHand: 'LeftHandIndex1',
  RightArm: 'RightForeArm', RightForeArm: 'RightHand', RightHand: 'RightHandIndex1',
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase',
  RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase',
};

function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function lerpDir(a, b, t, out) { return out.copy(a).lerp(b, t).normalize(); }

export class PoseDriver {
  constructor(char, ghost) {
    this.ghost = ghost;
    this.bind = {};
    char.scene.updateMatrixWorld(true);
    for (const k of ORDER) {
      const b = char.bones[k], c = char.bones[CHILD[k]];
      if (!b || !c) continue;
      const p0 = b.getWorldPosition(new THREE.Vector3());
      const p1 = c.getWorldPosition(new THREE.Vector3());
      this.bind[k] = {
        pos: p0,
        quat: b.getWorldQuaternion(new THREE.Quaternion()),
        dir: p1.clone().sub(p0).normalize(),
        len: p0.distanceTo(p1),
      };
    }
    this.sideR = Math.sign(this.bind.RightArm.pos.x - this.bind.Hips.pos.x) || -1;
    this.shoulderR = this.bind.RightArm.pos.clone();
    this.upperLen = this.bind.RightArm.len;
    this.foreLen = this.bind.RightForeArm.len;
    this.walkPhase = 0;
    this.attackT = -1;
    this.attackDur = { windup: 0.38, strike: 0.17, recover: 0.55 };
    this.mode = 'guard';
    this.handTarget = null;
    this.blockBlend = 0;
    this.thrustBlend = 0;
  }

  setRoot(pos, yaw, bob = 0) {
    this.ghost.scene.position.set(pos.x, pos.y + bob, pos.z);
    this.ghost.scene.rotation.set(0, yaw, 0);
    this.ghost.scene.updateMatrixWorld(true);
    this.rootQ = this.ghost.scene.quaternion.clone();
  }

  aim(key, localDir) {
    const b = this.ghost.bones[key];
    const bind = this.bind[key];
    if (!b || !bind) return;
    _q.setFromUnitVectors(bind.dir, _v.copy(localDir).normalize());
    _q2.copy(this.rootQ).multiply(_q).multiply(bind.quat);
    b.parent.getWorldQuaternion(_q).invert();
    b.quaternion.copy(_q.multiply(_q2));
    b.updateMatrixWorld(true);
  }

  startAttack() { this.attackT = 0; }
  get attacking() { return this.attackT >= 0; }

  update(dt, opts) {
    const { moveBlend = 0, t = 0 } = opts;
    this.walkPhase += dt * (4.4 + moveBlend * 3.2) * Math.max(moveBlend, 0.12);
    const ph = this.walkPhase;
    const mb = moveBlend;
    const sR = this.sideR, sL = -sR;
    const breathe = Math.sin(t * 1.7) * 0.02;

    this.aim('Hips', _v.set(0, 1, 0));
    this.aim('Spine', _v.set(0, 0.99, 0.1 * mb + breathe));
    this.aim('Spine1', _v.set(0, 1, 0.04 * mb));
    this.aim('Spine2', _v.set(0, 1, 0));
    this.aim('Neck', _v.set(0, 1, 0.1));
    this.aim('Head', _v.set(0, 0.25, 1));

    const legA = 0.55 * mb;
    const thL = legA * Math.sin(ph);
    const thR = legA * Math.sin(ph + Math.PI);
    const knL = 0.85 * mb * Math.max(0, Math.sin(ph - 1.1));
    const knR = 0.85 * mb * Math.max(0, Math.sin(ph + Math.PI - 1.1));
    this.aim('LeftUpLeg', _v.set(0, -Math.cos(thL), Math.sin(thL)));
    this.aim('LeftLeg', _v.set(0, -Math.cos(thL - knL), Math.sin(thL - knL)));
    this.aim('LeftFoot', _v.set(0, -0.25, 0.97));
    this.aim('RightUpLeg', _v.set(0, -Math.cos(thR), Math.sin(thR)));
    this.aim('RightLeg', _v.set(0, -Math.cos(thR - knR), Math.sin(thR - knR)));
    this.aim('RightFoot', _v.set(0, -0.25, 0.97));

    const armSwing = 0.3 * mb * Math.sin(ph + Math.PI);
    this.aim('LeftArm', _v.set(sL * 0.22, -Math.cos(armSwing) * 0.97, Math.sin(armSwing)));
    this.aim('LeftForeArm', _v.set(sL * 0.1, -0.8, 0.55 + 0.2 * mb));
    this.aim('LeftHand', _v.set(sL * 0.05, -0.6, 0.8));

    this.updateRightArm(dt, sR);
  }

  updateRightArm(dt, sR) {
    if (this.attackT >= 0) {
      this.attackT += dt;
      const { windup, strike, recover } = this.attackDur;
      const W = { up: _v.set(sR * 0.55, 0.55, -0.62).clone(), fore: new THREE.Vector3(sR * 0.3, 0.85, -0.4), hand: new THREE.Vector3(sR * 0.2, 0.95, -0.2) };
      const S = { up: new THREE.Vector3(sR * -0.1, -0.2, 0.97), fore: new THREE.Vector3(0, -0.42, 0.9), hand: new THREE.Vector3(0, -0.5, 0.86) };
      const G = this.guardDirs(sR);
      let up, fore, hand;
      if (this.attackT < windup) {
        const k = ease(this.attackT / windup);
        up = lerpDir(G.up, W.up, k, new THREE.Vector3());
        fore = lerpDir(G.fore, W.fore, k, new THREE.Vector3());
        hand = lerpDir(G.hand, W.hand, k, new THREE.Vector3());
      } else if (this.attackT < windup + strike) {
        const k = ease((this.attackT - windup) / strike);
        up = lerpDir(W.up, S.up, k, new THREE.Vector3());
        fore = lerpDir(W.fore, S.fore, k, new THREE.Vector3());
        hand = lerpDir(W.hand, S.hand, k, new THREE.Vector3());
      } else if (this.attackT < windup + strike + recover) {
        const k = ease((this.attackT - windup - strike) / recover);
        up = lerpDir(S.up, G.up, k, new THREE.Vector3());
        fore = lerpDir(S.fore, G.fore, k, new THREE.Vector3());
        hand = lerpDir(S.hand, G.hand, k, new THREE.Vector3());
      } else {
        this.attackT = -1;
        ({ up, fore, hand } = G);
      }
      this.aim('RightArm', up);
      this.aim('RightForeArm', fore);
      this.aim('RightHand', hand);
      return;
    }

    this.blockBlend = THREE.MathUtils.damp(this.blockBlend, this.mode === 'block' ? 1 : 0, 10, dt);
    this.thrustBlend = THREE.MathUtils.damp(this.thrustBlend, this.mode === 'thrust' ? 1 : 0, 12, dt);

    const G = this.guardDirs(sR);
    let up = G.up, fore = G.fore, hand = G.hand;

    if (this.handTarget && this.mode === 'mouse') {
      const local = _v2.copy(this.handTarget);
      this.ghost.scene.worldToLocal(local);
      const S = this.shoulderR;
      const toT = local.clone().sub(S);
      const reach = this.upperLen + this.foreLen;
      if (toT.length() > reach * 0.98) toT.setLength(reach * 0.98);
      const upDir = toT.clone().normalize().add(new THREE.Vector3(0, -0.3, 0)).normalize();
      const elbow = S.clone().add(upDir.clone().multiplyScalar(this.upperLen));
      const foreDir = local.clone().sub(elbow).normalize();
      up = upDir; fore = foreDir; hand = foreDir.clone();
    }

    if (this.thrustBlend > 0.01) {
      const T = { up: new THREE.Vector3(sR * 0.12, -0.05, 1), fore: new THREE.Vector3(0, 0.02, 1), hand: new THREE.Vector3(0, 0.05, 1) };
      up = lerpDir(up, T.up, this.thrustBlend, new THREE.Vector3());
      fore = lerpDir(fore, T.fore, this.thrustBlend, new THREE.Vector3());
      hand = lerpDir(hand, T.hand, this.thrustBlend, new THREE.Vector3());
    }
    if (this.blockBlend > 0.01) {
      const B = { up: new THREE.Vector3(sR * 0.35, 0.15, 0.9), fore: new THREE.Vector3(sR * 0.1, 0.95, 0.3), hand: new THREE.Vector3(0, 1, 0.08) };
      up = lerpDir(up, B.up, this.blockBlend, new THREE.Vector3());
      fore = lerpDir(fore, B.fore, this.blockBlend, new THREE.Vector3());
      hand = lerpDir(hand, B.hand, this.blockBlend, new THREE.Vector3());
    }

    this.aim('RightArm', up);
    this.aim('RightForeArm', fore);
    this.aim('RightHand', hand);
  }

  guardDirs(sR) {
    return {
      up: new THREE.Vector3(sR * 0.45, -0.35, 0.8),
      fore: new THREE.Vector3(sR * 0.15, 0.25, 0.95),
      hand: new THREE.Vector3(sR * 0.05, 0.2, 0.98),
    };
  }
}
