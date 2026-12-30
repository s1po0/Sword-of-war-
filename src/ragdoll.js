import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { CFG } from './config.js';

const PART_DEFS = [
  { key: 'pelvis', bone: 'Hips', child: 'Spine', r: 0.13, mass: 10, support: 1.0 },
  { key: 'torso', bone: 'Spine', child: 'Neck', r: 0.155, mass: 18, support: 0.5 },
  { key: 'head', bone: 'Head', child: 'HeadTop_End', r: 0.115, mass: 5, support: 0 },
  { key: 'upperArmL', bone: 'LeftArm', child: 'LeftForeArm', r: 0.055, mass: 2.6, hinge: 'Y' },
  { key: 'forearmL', bone: 'LeftForeArm', child: 'LeftHand', r: 0.048, mass: 1.6, hinge: 'Y' },
  { key: 'handL', bone: 'LeftHand', child: 'LeftHandIndex1', r: 0.042, mass: 0.7 },
  { key: 'thighL', bone: 'LeftUpLeg', child: 'LeftLeg', r: 0.085, mass: 7, hinge: 'X' },
  { key: 'shinL', bone: 'LeftLeg', child: 'LeftFoot', r: 0.058, mass: 3.4, hinge: 'X' },
  { key: 'footL', bone: 'LeftFoot', child: 'LeftToeBase', r: 0.05, mass: 1.1, support: 0.28 },
  { key: 'upperArmR', bone: 'RightArm', child: 'RightForeArm', r: 0.055, mass: 2.6, hinge: 'Y' },
  { key: 'forearmR', bone: 'RightForeArm', child: 'RightHand', r: 0.048, mass: 1.6, hinge: 'Y' },
  { key: 'handR', bone: 'RightHand', child: 'RightHandIndex1', r: 0.042, mass: 0.7 },
  { key: 'thighR', bone: 'RightUpLeg', child: 'RightLeg', r: 0.085, mass: 7, hinge: 'X' },
  { key: 'shinR', bone: 'RightLeg', child: 'RightFoot', r: 0.058, mass: 3.4, hinge: 'X' },
  { key: 'footR', bone: 'RightFoot', child: 'RightToeBase', r: 0.05, mass: 1.1, support: 0.28 },
];

const JOINT_DEFS = [
  ['pelvis', 'torso', 'Spine', 'ball'],
  ['torso', 'head', 'Head', 'ball'],
  ['torso', 'upperArmL', 'LeftArm', 'ball'],
  ['upperArmL', 'forearmL', 'LeftForeArm', 'hinge'],
  ['forearmL', 'handL', 'LeftHand', 'ball'],
  ['pelvis', 'thighL', 'LeftUpLeg', 'ball'],
  ['thighL', 'shinL', 'LeftLeg', 'hinge'],
  ['shinL', 'footL', 'LeftFoot', 'ball'],
  ['torso', 'upperArmR', 'RightArm', 'ball'],
  ['upperArmR', 'forearmR', 'RightForeArm', 'hinge'],
  ['forearmR', 'handR', 'RightHand', 'ball'],
  ['pelvis', 'thighR', 'RightUpLeg', 'ball'],
  ['thighR', 'shinR', 'RightLeg', 'hinge'],
  ['shinR', 'footR', 'RightFoot', 'ball'],
];

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function boneDepth(bone) {
  let d = 0, p = bone;
  while (p.parent) { d++; p = p.parent; }
  return d;
}

export class Ragdoll {
  constructor(world, char, bindChar, ghost, registry, groups, spawnPos, yaw, onDeath) {
    this.world = world;
    this.char = char;
    this.ghost = ghost;
    this.onDeath = onDeath;
    this.parts = {};
    this.joints = [];
    this.dead = false;
    this.severed = new Set();
    this.strength = 1;
    this.staggerTimer = 0;
    this.health = CFG.health.total;
    this.headHp = CFG.health.headHp;
    this.getUpBoost = 0;

    const yawQ = new THREE.Quaternion().setFromAxisAngle(Y_AXIS, yaw);
    const spawn = new THREE.Matrix4().compose(spawnPos, yawQ, new THREE.Vector3(1, 1, 1));
    bindChar.scene.updateMatrixWorld(true);

    for (const def of PART_DEFS) {
      const bone = char.bones[def.bone];
      const bindBone = bindChar.bones[def.bone];
      const bindChild = bindChar.bones[def.child];
      if (!bone || !bindBone) {
        throw new Error(`missing bone ${def.bone} | visual=${!!bone} bind=${!!bindBone} | keys: ${Object.keys(bindChar.bones).join(',')}`);
      }
      const p0 = bindBone.getWorldPosition(new THREE.Vector3());
      const p1 = bindChild
        ? bindChild.getWorldPosition(new THREE.Vector3())
        : p0.clone().add(new THREE.Vector3(0, 0.22, 0));
      const dir = p1.clone().sub(p0);
      const len = Math.max(dir.length(), 0.06);
      dir.normalize();
      const mid = p0.clone().add(p1).multiplyScalar(0.5);

      let quat;
      if (def.hinge) {
        const bendWorld = def.hinge === 'X' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
        const x = bendWorld.clone().sub(dir.clone().multiplyScalar(bendWorld.dot(dir))).normalize();
        const z = new THREE.Vector3().crossVectors(x, dir).normalize();
        quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, dir, z));
      } else {
        quat = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir);
      }

      const wMid = mid.clone().applyMatrix4(spawn);
      const wQuat = yawQ.clone().multiply(quat);

      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(wMid.x, wMid.y, wMid.z)
          .setRotation({ x: wQuat.x, y: wQuat.y, z: wQuat.z, w: wQuat.w })
          .setLinearDamping(3.0)
          .setAngularDamping(3.0)
          .setCanSleep(false)
          .setCcdEnabled(true)
      );
      const halfH = Math.max(len / 2 - def.r * 0.6, 0.015);
      const collider = world.createCollider(
        RAPIER.ColliderDesc.capsule(halfH, def.r)
          .setMass(def.mass)
          .setFriction(0.85)
          .setRestitution(0.05)
          .setCollisionGroups(groups)
          .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
          .setContactForceEventThreshold(25),
        body
      );
      registry.set(collider.handle, { kind: 'part', ragdoll: this, part: def.key });

      const bodyM = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(1, 1, 1));
      const boneM = bone.matrixWorld.clone();
      const offsetM = bodyM.clone().invert().multiply(boneM);
      const boneQ = bindBone.getWorldQuaternion(new THREE.Quaternion());
      const quatOffset = quat.clone().invert().multiply(boneQ);

      this.parts[def.key] = {
        def, body, collider, bone, len,
        ghostBone: ghost.bones[def.bone],
        offsetM, quatOffset,
        boneQ, boneDir: dir,
        supportOffset: mid.clone().sub(p0),
        bindMid: mid,
        depth: boneDepth(bone),
        prevTarget: wMid.clone(),
        hp: def.key === 'head' ? CFG.health.headHp : 60,
      };
    }

    for (const [a, b, boneName, type] of JOINT_DEFS) {
      const pa = this.parts[a], pb = this.parts[b];
      if (!bindChar.bones[boneName]) throw new Error('missing joint bone ' + boneName);
      const anchorW = bindChar.bones[boneName].getWorldPosition(new THREE.Vector3()).applyMatrix4(spawn);
      const la = this.toLocal(pa, anchorW);
      const lb = this.toLocal(pb, anchorW);
      let data;
      if (type === 'hinge' && CFG.ragdoll.useRevoluteLimbs) {
        const mask = RAPIER.JointAxesMask.LinX | RAPIER.JointAxesMask.LinY | RAPIER.JointAxesMask.LinZ |
          RAPIER.JointAxesMask.AngY | RAPIER.JointAxesMask.AngZ;
        data = RAPIER.JointData.generic(la, lb, { x: 1, y: 0, z: 0 }, mask);
      } else {
        data = RAPIER.JointData.spherical(la, lb);
      }
      this.joints.push(world.createImpulseJoint(data, pa.body, pb.body, true));
    }

    this.driveOrder = Object.values(this.parts).sort((a, b) => a.depth - b.depth);
    this.totalMass = Object.values(this.parts).reduce((s, p) => s + p.def.mass, 0);
  }

  toLocal(part, worldPoint) {
    const t = part.body.translation();
    const r = part.body.rotation();
    _q1.set(r.x, r.y, r.z, r.w).invert();
    return _v1.copy(worldPoint).sub(_v2.set(t.x, t.y, t.z)).applyQuaternion(_q1).clone();
  }

  partWorldPos(key, out = new THREE.Vector3()) {
    const t = this.parts[key].body.translation();
    return out.set(t.x, t.y, t.z);
  }

  pos(out = new THREE.Vector3()) {
    return this.partWorldPos('pelvis', out);
  }

  isFallen() {
    return this.pos(_v3).y < 0.55;
  }

  // Rapier keeps user forces/torques until they are reset; clear them before each step.
  resetForces() {
    for (const key in this.parts) {
      this.parts[key].body.resetForces(true);
      this.parts[key].body.resetTorques(true);
    }
  }

  // Cut the joint above keys[0]; those bodies fall free and their skin collapses to a stump.
  sever(keys) {
    const i = JOINT_DEFS.findIndex((j) => j[1] === keys[0]);
    try { this.world.removeImpulseJoint(this.joints[i], true); } catch (e) { /* gone */ }
    for (const k of keys) {
      this.severed.add(k);
      const b = this.parts[k].body;
      b.setGravityScale(1, true);
      b.setLinearDamping(0.2);
      b.setAngularDamping(0.4);
    }
    this.stump = keys;
  }

  // Velocity-matching active ragdoll: each body is steered straight onto its animated pose,
  // blended with free physics by `strength` (1 = in control, 0 = limp).
  applyControl(dt) {
    this.resetForces();
    if (this.dead) return;
    this.ghost.scene.updateMatrixWorld(true);
    if (this.knockTimer > 0) {
      this.knockTimer -= dt;
      this.strength = 0;
    } else if (this.staggerTimer > 0) {
      this.staggerTimer -= dt;
      this.strength = CFG.ragdoll.staggerStrength;
    } else {
      this.strength = Math.min(1, this.strength + dt * 1.8);
    }
    const s = this.strength;
    for (const key in this.parts) {
      if (this.severed.has(key)) continue;
      const p = this.parts[key];
      const body = p.body;
      _m1.copy(p.offsetM).invert().premultiply(p.ghostBone.matrixWorld).decompose(_v1, _q1, _v2);
      const t = body.translation();
      const r = body.rotation();
      const lv = body.linvel();
      const av = body.angvel();

      _v3.set(_v1.x - t.x, _v1.y - t.y, _v1.z - t.z).multiplyScalar(0.6 / dt).clampLength(0, 8);
      body.setGravityScale(1 - s, true);
      body.setLinvel({ x: lv.x + (_v3.x - lv.x) * s, y: lv.y + (_v3.y - lv.y) * s, z: lv.z + (_v3.z - lv.z) * s }, true);

      _q2.set(r.x, r.y, r.z, r.w).invert().premultiply(_q1);
      if (_q2.w < 0) _q2.set(-_q2.x, -_q2.y, -_q2.z, -_q2.w);
      const sin = Math.hypot(_q2.x, _q2.y, _q2.z);
      const k = sin > 1e-6 ? (2 * Math.atan2(sin, _q2.w) / sin) * (0.5 / dt) : 0;
      _v3.set(_q2.x * k, _q2.y * k, _q2.z * k).clampLength(0, 18);
      body.setAngvel({ x: av.x + (_v3.x - av.x) * s, y: av.y + (_v3.y - av.y) * s, z: av.z + (_v3.z - av.z) * s }, true);
    }
  }

  driveSkeleton() {
    for (const p of this.driveOrder) {
      if (this.severed.has(p.def.key)) { p.bone.scale.setScalar(0.001); p.bone.updateMatrixWorld(true); continue; }
      const t = p.body.translation();
      const r = p.body.rotation();
      _m1.compose(_v1.set(t.x, t.y, t.z), _q1.set(r.x, r.y, r.z, r.w), _v2.set(1, 1, 1));
      _m1.multiply(p.offsetM);
      _m2.copy(p.bone.parent.matrixWorld).invert();
      _m2.multiply(_m1);
      _m2.decompose(p.bone.position, p.bone.quaternion, p.bone.scale);
      p.bone.updateMatrixWorld(true);
    }
  }

  // Looks only: the physics hand lies along the hilt, so turn the drawn hand to cross it,
  // fist on the grip. `back` is how far down the hilt this hand sits.
  holdHilt(side, back = 0) {
    const hand = this.parts['hand' + side];
    if (this.dead || this.severed.has('hand' + side)) return;
    const main = this.parts.handR.body;
    const blade = new THREE.Vector3(0, 1, 0).applyQuaternion(_q1.copy(main.rotation()));
    const grip = new THREE.Vector3().copy(main.translation()).addScaledVector(blade, -back);
    const elbow = this.parts['forearm' + side].bone.getWorldPosition(new THREE.Vector3());
    const want = grip.clone().sub(elbow).normalize();
    want.addScaledVector(blade, -want.dot(blade));
    if (want.lengthSq() < 0.05) want.y -= 0.3;
    want.normalize();
    // The fist was baked with the thumb forward (+Z) and palm down: lay the thumb along the blade.
    const basis = (finger, thumb) => {
      const z = thumb.clone().addScaledVector(finger, -thumb.dot(finger)).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(finger, new THREE.Vector3().crossVectors(z, finger), z));
    };
    const turn = basis(want, blade).multiply(basis(hand.boneDir, new THREE.Vector3(0, 0, 1)).invert());
    const palm = new THREE.Vector3(0, -0.026, 0).applyQuaternion(turn);
    const wrist = grip.clone().addScaledVector(want, -0.075).sub(palm);
    const bone = hand.bone;
    if (wrist.distanceTo(bone.getWorldPosition(_v1)) > 0.13) return; // arm is elsewhere: never pull the hand off the wrist
    const q = turn.multiply(hand.boneQ);
    bone.quaternion.copy(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
    bone.position.copy(bone.parent.worldToLocal(wrist));
    bone.updateMatrixWorld(true);
  }

  knockTimer = 0;

  takeHit(partKey, dmg, dir, point) {
    if (this.dead) return;
    const mul = partKey === 'head' ? CFG.health.headMul
      : (partKey === 'torso' || partKey === 'pelvis') ? CFG.health.torsoMul
        : CFG.health.limbMul;
    const total = dmg * mul;
    this.health -= total;
    const p = this.parts[partKey];
    if (p && !this.severed.has(partKey)) {
      p.hp -= dmg;
      p.body.applyImpulse({ x: dir.x * dmg * 0.5, y: dir.y * dmg * 0.5, z: dir.z * dmg * 0.5 }, true);
    }
    if (total > 7) this.staggerTimer = Math.max(this.staggerTimer, CFG.ragdoll.staggerTime * Math.min(total / 15, 1.6));
    if (this.health <= 0 || (partKey === 'head' && p.hp <= 0)) this.die();
    return total;
  }

  die() {
    if (this.dead) return;
    this.dead = true;
    this.strength = 0;
    for (const key in this.parts) {
      const b = this.parts[key].body;
      b.setGravityScale(1, true);
      b.setLinearDamping(0.12);
      b.setAngularDamping(0.25);
    }
    if (this.onDeath) this.onDeath(this);
  }

  dispose(world, registry) {
    for (const j of this.joints) { try { world.removeImpulseJoint(j, true); } catch (e) { /* already removed */ } }
    for (const key in this.parts) {
      const p = this.parts[key];
      registry.delete(p.collider.handle);
      try { world.removeRigidBody(p.body); } catch (e) { /* already removed */ }
    }
  }
}
