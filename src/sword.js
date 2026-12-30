import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { CFG } from './config.js';

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0);

export class Sword {
  constructor(world, ragdoll, weapon, def, registry, groups) {
    this.world = world;
    this.owner = ragdoll;
    this.def = def;
    this.halfLen = weapon.halfLen;
    this.dropped = false;
    this.lastHitAt = new Map();

    this.visual = weapon.scene.clone(true);
    if (def.flip) this.visual.children[0].rotateX(Math.PI);

    const hand = ragdoll.parts.handR;
    const ht = hand.body.translation();
    const hr = hand.body.rotation();
    const handPos = new THREE.Vector3(ht.x, ht.y, ht.z);
    const handQ = new THREE.Quaternion(hr.x, hr.y, hr.z, hr.w);
    const bladeDir = Y.clone().applyQuaternion(handQ);

    const center = handPos.clone().add(bladeDir.clone().multiplyScalar(this.halfLen - (def.grip ?? 0.06)));
    const quat = new THREE.Quaternion().setFromUnitVectors(Y, bladeDir);

    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(center.x, center.y, center.z)
        .setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w })
        .setGravityScale(0.5) // the arm controller does not carry the blade's full weight
        .setLinearDamping(0.1)
        .setAngularDamping(0.25)
        .setCanSleep(false)
        .setCcdEnabled(true)
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(this.halfLen * (def.head ? 0.96 : 0.78), 0.022)
        .setMass(CFG.sword.mass * def.massMul)
        .setFriction(0.4)
        .setRestitution(0.15)
        .setCollisionGroups(groups)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS)
        .setContactForceEventThreshold(6),
      this.body
    );
    registry.set(this.collider.handle, { kind: 'sword', sword: this });

    const gripPoint = handPos.clone().add(bladeDir.clone().multiplyScalar(0.05));
    const a1 = ragdoll.toLocal(hand, gripPoint);
    const t2 = this.body.translation();
    const a2 = gripPoint.clone().sub(new THREE.Vector3(t2.x, t2.y, t2.z)).applyQuaternion(quat.clone().invert());
    const frame2 = handQ.clone().invert().multiply(quat);
    this.joint = world.createImpulseJoint(
      RAPIER.JointData.fixed(a1, { x: 0, y: 0, z: 0, w: 1 }, a2, { x: frame2.x, y: frame2.y, z: frame2.z, w: frame2.w }),
      hand.body, this.body, true
    );
  }

  // The wrist alone can't hold a long blade: turn the sword itself toward where the pose wants it.
  follow(dir, strength, dt) {
    if (this.dropped || strength <= 0) return;
    const r = this.body.rotation();
    const u = _v.set(0, 1, 0).applyQuaternion(_q.set(r.x, r.y, r.z, r.w));
    const axis = new THREE.Vector3().crossVectors(u, dir);
    const angle = Math.atan2(axis.length(), u.dot(dir));
    axis.normalize().multiplyScalar(Math.min(angle * 16, 24));
    const w = this.body.angvel();
    const k = (1 - Math.exp(-dt * 30)) * strength;
    this.body.setAngvel({ x: w.x + (axis.x - w.x) * k, y: w.y + (axis.y - w.y) * k, z: w.z + (axis.z - w.z) * k }, true);
  }

  tipPos(out = new THREE.Vector3()) {
    const t = this.body.translation();
    const r = this.body.rotation();
    return out.set(0, this.halfLen, 0).applyQuaternion(_q.set(r.x, r.y, r.z, r.w)).add(_v.set(t.x, t.y, t.z));
  }

  tipVel(out = new THREE.Vector3()) {
    const t = this.body.translation();
    const v = this.body.linvel();
    const w = this.body.angvel();
    const tip = this.tipPos(_v);
    const rx = tip.x - t.x, ry = tip.y - t.y, rz = tip.z - t.z;
    return out.set(
      v.x + w.y * rz - w.z * ry,
      v.y + w.z * rx - w.x * rz,
      v.z + w.x * ry - w.y * rx
    );
  }

  update() {
    const t = this.body.translation();
    const r = this.body.rotation();
    this.visual.position.set(t.x, t.y, t.z);
    this.visual.quaternion.set(r.x, r.y, r.z, r.w);
  }

  drop() {
    if (this.dropped) return;
    this.dropped = true;
    this.body.setGravityScale(1, true);
    try { this.world.removeImpulseJoint(this.joint, true); } catch (e) { /* gone */ }
  }

  dispose(registry) {
    this.drop();
    registry.delete(this.collider.handle);
    try { this.world.removeRigidBody(this.body); } catch (e) { /* gone */ }
  }
}
