import * as THREE from 'three';
import { frameAt } from './anims.js';

const LOWER = ['Spine', 'Spine1', 'Spine2', 'Neck', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];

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

    this.clips = clips;
    this.clock = Math.random() * 2;
    this.flinchClip = null;
    this.flinchT = 0;
    this.kickT = -1;
  }

  setRoot(pos, yaw, bob = 0) {
    this.baseY = pos.y + bob;
    this.ghost.scene.position.set(pos.x, this.baseY, pos.z);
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
  startAttack(dir = 'down') { this.cutName = dir; this.cut = CUTS[dir]; this.attackT = 0; }
  kick() { this.kickT = 0; }
  // Fake: abandon the wind-up and cut from another side.
  feint(dir) { this.cutName = dir; this.cut = CUTS[dir]; this.attackT = this.attackDur.windup * 0.4; }
  // Blade was stopped: skip straight to recovery.
  recoil() {
    const { windup, strike } = this.attackDur;
    if (this.attackT >= 0 && this.attackT < windup + strike) this.attackT = windup + strike;
  }
  get striking() { return this.attackT > this.attackDur.windup * 0.8 && this.attackT < this.attackDur.windup + this.attackDur.strike + 0.05; }
  flinch(part) {
    this.flinchClip = this.clips[part === 'head' ? 'Hit_Head' : 'Hit_Chest'];
    this.flinchT = 0;
  }
  get attacking() { return this.attackT >= 0; }

  update(dt, opts) {
    const { moveBlend = 0, t = 0 } = opts;
    this.blockAge = this.mode === 'block' ? (this.blockAge || 0) + dt : 0;
    this.walkPhase += dt * (4.4 + moveBlend * 3.2) * Math.max(moveBlend, 0.12);
    this.updateBody(dt, moveBlend);
    this.updateRightArm(dt, this.sideR);
    if (this.shield) this.holdShield(-this.sideR);
    else this.gripWithLeft(-this.sideR);
  }

  holdShield(sL) {
    const up = this.mode === 'block';
    this.aim('LeftArm', new THREE.Vector3(sL * 0.25, up ? 0 : -0.6, 0.8));
    this.aim('LeftForeArm', new THREE.Vector3(sL * -0.75, up ? 0.45 : 0.15, 0.55));
    this.aim('LeftHand', new THREE.Vector3(sL * -0.8, up ? 0.4 : 0.1, 0.5));
  }

  // Two-bone IK: bring the left hand onto the hilt, just below the right hand.
  gripWithLeft(sL) {
    const bones = this.ghost.bones;
    const rh = bones.RightHand.getWorldPosition(new THREE.Vector3());
    const shoulder = bones.LeftArm.getWorldPosition(new THREE.Vector3());
    // Just below the right fist on the hilt, the wrist a little short of it.
    const blade = bones.RightHandIndex1.getWorldPosition(new THREE.Vector3()).sub(rh).normalize();
    const target = rh.clone().addScaledVector(blade, -0.04);
    target.addScaledVector(target.clone().sub(shoulder).normalize(), -0.06);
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

  // Legs and torso from the library: sword idle, blending into walk and then jog.
  updateBody(dt, move) {
    const { Sword_Idle: idle, Walk_Loop: walk, Jog_Fwd_Loop: jog } = this.clips;
    this.clock += dt;
    const step = this.walkPhase / (Math.PI * 2); // one stride per phase cycle
    const a = frameAt(idle, this.clock);
    const w = frameAt(walk, step * walk.duration);
    const j = frameAt(jog, step * jog.duration);
    const toWalk = Math.min(1, move / 0.6);
    const toJog = THREE.MathUtils.clamp((move - 0.65) / 0.35, 0, 1);
    const mix = (x, y, z) => THREE.MathUtils.lerp(THREE.MathUtils.lerp(x, y, toWalk), z, toJog);

    this.ghost.scene.position.y = this.baseY + mix(a.hip, w.hip, j.hip) * 0.25 * this.bind.Hips.pos.y;
    this.ghost.scene.updateMatrixWorld(true);

    let hit = null, hitW = 0;
    if (this.flinchClip) {
      this.flinchT += dt;
      if (this.flinchT >= this.flinchClip.duration) this.flinchClip = null;
      else {
        hit = frameAt(this.flinchClip, this.flinchT, false);
        hitW = Math.sin((this.flinchT / this.flinchClip.duration) * Math.PI);
      }
    }
    const dir = new THREE.Vector3();
    for (const bone of LOWER) {
      // The library's idle is a deep, wide crouch that puts fighters out of reach: take only a hint of it.
      dir.copy(this.bind[bone].dir).lerp(a.dirs[bone], 0.3).lerp(w.dirs[bone], toWalk).lerp(j.dirs[bone], toJog);
      if (hit && !bone.includes('Leg') && !bone.includes('Foot')) dir.lerp(hit.dirs[bone], hitW);
      this.aim(bone, dir);
    }
    if (this.kickT >= 0) {
      this.kickT += dt;
      if (this.kickT > 0.5) { this.kickT = -1; return; }
      const k = Math.sin((this.kickT / 0.5) * Math.PI);
      const lerp = (bone, x, y, z) => this.aim(bone, dir.copy(this.bind[bone].dir).lerp(_v2.set(x, y, z).normalize(), k));
      lerp('RightUpLeg', 0, -0.15, 1);
      lerp('RightLeg', 0, -0.1, 1);
    }
  }

  // The library's sword swing, with its wind-up, strike and recovery fitted to our timings.
  clipCut() {
    const { windup, strike, recover } = this.attackDur;
    const t = this.attackT;
    const time = t < windup ? (t / windup) * 0.31
      : t < windup + strike ? 0.31 + ((t - windup) / strike) * 0.3
        : 0.61 + ((t - windup - strike) / recover) * 0.92;
    const f = frameAt(this.clips.Sword_Attack, time, false);
    // Ease in from and out to our guard so the arm does not jump.
    const k = Math.min(1, t / 0.2, (windup + strike + recover - t) / 0.3);
    const G = this.guardDirs(this.sideR);
    const blend = (from, to) => from.clone().lerp(to, Math.max(0, k)).normalize();
    this.aim('RightArm', blend(G.up, f.dirs.RightArm));
    this.aim('RightForeArm', blend(G.fore, f.dirs.RightForeArm));
    // The arm comes from the clip; the blade follows our own cut so the edge leads.
    const v = ([x, y, z]) => new THREE.Vector3(x * this.sideR, y, z).normalize();
    const C = this.cut.w[2], S = this.cut.s[2];
    const blade = new THREE.Vector3();
    if (t >= windup && t < windup + strike) blade.copy(v(C)).lerp(v(S), ease((t - windup) / strike)).normalize();
    else if (t < windup) blade.copy(G.hand).lerp(v(C), ease(t / windup)).normalize();
    else blade.copy(v(S)).lerp(G.hand, ease((t - windup - strike) / recover)).normalize();
    this.aim('RightHand', blade);
  }

  updateRightArm(dt, sR) {
    if (this.attackT >= 0) {
      this.attackT += dt * (this.speed || 1);
      const { windup, strike, recover } = this.attackDur;
      if (this.cutName === 'right') {
        if (this.attackT >= windup + strike + recover) this.attackT = -1;
        else this.clipCut();
        return;
      }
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
      // Two-bone IK with the elbow down and out. The hand stays ahead of the chest and never so
      // close to the shoulder that the arm folds back on itself.
      toT.z = Math.max(toT.z, 0.22);
      const d = THREE.MathUtils.clamp(toT.length(), reach * 0.55, reach * 0.95);
      const to = toT.normalize();
      const pole = new THREE.Vector3(sR * 0.5, -1, -0.1);
      pole.addScaledVector(to, -pole.dot(to)).normalize();
      const cos = THREE.MathUtils.clamp((this.upperLen ** 2 + d * d - this.foreLen ** 2) / (2 * this.upperLen * d), -1, 1);
      up = to.clone().multiplyScalar(cos).addScaledVector(pole, Math.sqrt(1 - cos * cos));
      fore = to.clone().multiplyScalar(d).addScaledVector(up, -this.upperLen).normalize();
      hand = fore.clone().multiplyScalar(0.7).add(new THREE.Vector3(sR * -0.1, 0.75, 0.15)).normalize();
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
