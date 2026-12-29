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

  applyControl(dt) {
    this.resetForces();
    if (this.dead) return;
    const g = this.ghost;
    g.scene.updateMatrixWorld(true);
    const rootQ = g.scene.getWorldQuaternion(_q2.clone());

    if (this.staggerTimer > 0) {
      this.staggerTimer -= dt;
      this.strength = CFG.ragdoll.staggerStrength;
    } else {
      this.strength = Math.min(1, this.strength + dt * 2.2);
    }
    if (this.isFallen()) this.getUpBoost = Math.min(this.getUpBoost + dt, 1.2);
    else this.getUpBoost = Math.max(0, this.getUpBoost - dt * 2);

    const s = this.strength;
    const { kpRot, kdRot, kpPos, kdPos, maxForceMul } = CFG.ragdoll;
    const boost = 1 + this.getUpBoost * 1.6;

    for (const key in this.parts) {
      const p = this.parts[key];
      const body = p.body;
      const lv = body.linvel();
      const ls = Math.hypot(lv.x, lv.y, lv.z);
      if (ls > 12) body.setLinvel({ x: lv.x * 12 / ls, y: lv.y * 12 / ls, z: lv.z * 12 / ls }, true);
      const av0 = body.angvel();
      const as = Math.hypot(av0.x, av0.y, av0.z);
      if (as > 25) body.setAngvel({ x: av0.x * 25 / as, y: av0.y * 25 / as, z: av0.z * 25 / as }, true);
      const rot = body.rotation();
      _q1.set(rot.x, rot.y, rot.z, rot.w);

      const targetBoneQ = p.ghostBone.getWorldQuaternion(_q2.clone());
      const targetQ = targetBoneQ.multiply(p.quatOffset.clone().invert());
      const err = targetQ.multiply(_q1.clone().invert());
      if (err.w < 0) { err.x *= -1; err.y *= -1; err.z *= -1; err.w *= -1; }
      const ang = 2 * Math.acos(Math.min(1, err.w));
      const sinHalf = Math.sqrt(Math.max(1 - err.w * err.w, 1e-8));
      const mass = body.mass();
      const stiff = kpRot * mass * 0.05 * s;
      const damp = kdRot * mass * 0.05 * s;
      const av = body.angvel();
      const a = Math.min(ang, 1.2) / sinHalf;
      let tx = err.x * a * stiff - av.x * damp;
      let ty = err.y * a * stiff - av.y * damp;
      let tz = err.z * a * stiff - av.z * damp;
      const tcap = 20 * mass * s + 0.5;
      const tmag = Math.sqrt(tx * tx + ty * ty + tz * tz);
      if (tmag > tcap) { const f = tcap / tmag; tx *= f; ty *= f; tz *= f; }
      body.addTorque({ x: tx, y: ty, z: tz }, true);
      body.addForce({ x: 0, y: mass * 9.81 * s, z: 0 }, true);

      if (p.def.support > 0) {
        const bonePos = p.ghostBone.getWorldPosition(_v2.clone());
        const target = bonePos.add(p.supportOffset.clone().applyQuaternion(rootQ));
        const t = body.translation();
        const v = body.linvel();
        const tv = _v3.copy(target).sub(p.prevTarget).divideScalar(Math.max(dt, 1e-4));
        tv.clampLength(0, 5);
        p.prevTarget.copy(target);
        const anchor = p.def.key === 'pelvis' ? 12 : 1;
        const kp = kpPos * mass * 0.3 * s * p.def.support * boost * anchor;
        const kd = kdPos * mass * 0.3 * s * p.def.support * anchor;
        let fx = (target.x - t.x) * kp + (tv.x - v.x) * kd;
        let fy = (target.y - t.y) * kp + (tv.y - v.y) * kd;
        let fz = (target.z - t.z) * kp + (tv.z - v.z) * kd;
        const capMass = p.def.key === 'pelvis' ? this.totalMass : mass;
        const cap = maxForceMul * capMass * 9.81 * s * boost + 0.5;
        const mag = Math.sqrt(fx * fx + fy * fy + fz * fz);
        if (mag > cap) { const f = cap / mag; fx *= f; fy *= f; fz *= f; }
        body.addForce({ x: fx, y: fy, z: fz }, true);
      }
    }
  }

  driveSkeleton() {
    for (const p of this.driveOrder) {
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

  takeHit(partKey, dmg, dir, point) {
    if (this.dead) return;
    const mul = partKey === 'head' ? CFG.health.headMul
      : (partKey === 'torso' || partKey === 'pelvis') ? CFG.health.torsoMul
        : CFG.health.limbMul;
    const total = dmg * mul;
    this.health -= total;
    const p = this.parts[partKey];
    if (p) {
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
