import * as THREE from 'three';

const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

const CHILD = {
  Hips: 'Spine', Spine: 'Spine1', Spine1: 'Spine2', Spine2: 'Neck', Neck: 'Head', Head: 'HeadTop_End',
  LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', LeftHand: 'LeftHandIndex1',
  RightArm: 'RightForeArm', RightForeArm: 'RightHand', RightHand: 'RightHandIndex1',
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', LeftFoot: 'LeftToeBase',
  RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', RightFoot: 'RightToeBase',
};

// Wind-up (w) and strike (s) directions for upper arm, forearm, hand. x > 0 = outward to the right.
const CUTS = {
  down: { w: [[0.55, 0.55, -0.62], [0.3, 0.85, -0.4], [0.2, 0.95, -0.2]], s: [[-0.1, -0.2, 0.97], [0, -0.42, 0.9], [0, -0.5, 0.86]] },
  right: { w: [[0.9, 0.1, -0.1], [0.8, 0.3, 0.2], [0.9, 0.2, -0.3]], s: [[-0.35, -0.1, 0.9], [-0.7, 0, 0.7], [-0.9, -0.05, 0.4]] },
  left: { w: [[-0.35, 0, 0.8], [-0.85, 0.35, 0.35], [-0.85, 0.5, -0.2]], s: [[0.5, 0, 0.85], [0.65, 0, 0.75], [0.9, -0.05, 0.4]] },
  up: { w: [[0.4, -0.9, -0.2], [0.3, -0.85, 0.3], [0.2, -0.9, -0.3]], s: [[0, 0.35, 0.93], [-0.2, 0.7, 0.7], [-0.2, 0.85, 0.45]] },
};

function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function lerpDir(a, b, t, out) { return out.copy(a).lerp(b, t).normalize(); }

export class PoseDriver {
  constructor(char, ghost, clips = []) {
    this.ghost = ghost;
    this.bind = {};
    char.scene.updateMatrixWorld(true);
    for (const k of Object.keys(CHILD)) {
      const b = char.bones[k], c = char.bones[CHILD[k]];
      if (!b) continue;
      const p0 = b.getWorldPosition(new THREE.Vector3());
      const p1 = c ? c.getWorldPosition(new THREE.Vector3()) : p0.clone().add(new THREE.Vector3(0, 0.2, 0));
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

    this.mixer = new THREE.AnimationMixer(ghost.scene);
    this.idleAction = null;
    this.walkAction = null;
    const rename = (clip) => {
      const c = clip.clone();
      c.tracks.forEach((t) => { t.name = t.name.replace(/mixamorig:/g, 'mixamorig'); });
      return c;
    };
    for (const clip of clips) {
      const n = (clip.name || '').toLowerCase();
      if (n.includes('idle') && !this.idleAction) this.idleAction = this.mixer.clipAction(rename(clip));
      else if (n.includes('walk') && !this.walkAction) this.walkAction = this.mixer.clipAction(rename(clip));
    }
    if (this.idleAction) this.idleAction.play();
    if (this.walkAction) { this.walkAction.play(); this.walkAction.weight = 0; }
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

  // Heavier weapons (speed < 1) swing slower.
  startAttack(dir = 'down') { this.cut = CUTS[dir]; this.attackT = 0; }
  // Blade was stopped: skip straight to recovery.
  recoil() {
    const { windup, strike } = this.attackDur;
    if (this.attackT >= 0 && this.attackT < windup + strike) this.attackT = windup + strike;
  }
  get striking() { return this.attackT > this.attackDur.windup * 0.8 && this.attackT < this.attackDur.windup + this.attackDur.strike + 0.05; }
  get attacking() { return this.attackT >= 0; }

  update(dt, opts) {
    const { moveBlend = 0, t = 0 } = opts;
    this.blockAge = this.mode === 'block' ? (this.blockAge || 0) + dt : 0;
    this.walkPhase += dt * (4.4 + moveBlend * 3.2) * Math.max(moveBlend, 0.12);
    if (this.idleAction && this.walkAction) {
      this.idleAction.weight = 1 - moveBlend;
      this.walkAction.weight = moveBlend;
    }
    this.mixer.update(dt);
    // The supplied model has no idle/walk clips, so legs and the free arm are posed in code.
    if (!this.walkAction) this.updateBody(moveBlend, -this.sideR);
    this.updateRightArm(dt, this.sideR);
    this.gripWithLeft(-this.sideR);
  }

  // Two-bone IK: bring the left hand onto the hilt, just below the right hand.
  gripWithLeft(sL) {
    const bones = this.ghost.bones;
    const rh = bones.RightHand.getWorldPosition(new THREE.Vector3());
    const rq = bones.RightForeArm.getWorldPosition(new THREE.Vector3());
    const target = rh.clone().addScaledVector(rh.clone().sub(rq).normalize(), -0.07);
    const shoulder = bones.LeftArm.getWorldPosition(new THREE.Vector3());
    const l1 = this.bind.LeftArm.len, l2 = this.bind.LeftForeArm.len;
    const to = target.sub(shoulder);
    const d = THREE.MathUtils.clamp(to.length(), 0.08, (l1 + l2) * 0.999);
    to.normalize();
    const pole = new THREE.Vector3(sL * 0.6, -1, 0).applyQuaternion(this.rootQ);
    pole.addScaledVector(to, -pole.dot(to)).normalize();
    const cos = THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const upper = to.clone().multiplyScalar(cos).addScaledVector(pole, Math.sqrt(1 - cos * cos));
    const fore = to.clone().multiplyScalar(d).addScaledVector(upper, -l1).normalize();
    const inv = this.rootQ.clone().invert();
    this.aim('LeftArm', upper.applyQuaternion(inv));
    this.aim('LeftForeArm', fore.clone().applyQuaternion(inv));
    this.aim('LeftHand', fore.applyQuaternion(inv));
  }

  updateBody(move, sL) {
    const v = (x, y, z) => new THREE.Vector3(x, y, z);
    for (const [side, s, phase] of [['Left', sL, 0], ['Right', -sL, Math.PI]]) {
      const w = Math.sin(this.walkPhase + phase) * move;
      const lift = Math.max(0, Math.cos(this.walkPhase + phase)) * move;
      const lead = (side === 'Left' ? 0.28 : -0.18) * (1 - move);
      this.aim(side + 'UpLeg', v(s * 0.16, -1, lead + 0.08 + w * 0.5));
      this.aim(side + 'Leg', v(s * 0.06, -1, lead * 0.3 - 0.1 + w * 0.3 - lift * 0.6));
      this.aim(side + 'Foot', v(s * 0.1, -0.55, 0.83));
    }
  }

  updateRightArm(dt, sR) {
    if (this.attackT >= 0) {
      this.attackT += dt * (this.speed || 1);
      const { windup, strike, recover } = this.attackDur;
      const dirs = (list) => { const [up, fore, hand] = list.map(([x, y, z]) => new THREE.Vector3(x * sR, y, z).normalize()); return { up, fore, hand }; };
      const W = dirs(this.cut.w);
      const S = dirs(this.cut.s);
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
      up: new THREE.Vector3(sR * 0.1, -0.75, 0.6),
      fore: new THREE.Vector3(sR * -0.55, 0.15, 0.8),
      hand: new THREE.Vector3(sR * -0.15, 0.75, 0.65),
    };
  }
}
