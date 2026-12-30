import * as THREE from 'three';
import { CFG } from './config.js';
import { avoidPillars } from './nav.js';

const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _wish = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _plane = new THREE.Plane();
const _hit = new THREE.Vector3();
const _shoulderW = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class PlayerController {
  constructor(dom) {
    this.keys = new Set();
    this.mouse = new THREE.Vector2(0.15, -0.55);
    this.lmb = false;
    this.rmb = false;
    this.pos = new THREE.Vector3(0, 0, 2);
    this.yaw = Math.PI;
    this.moveBlend = 0;
    this.stamina = CFG.player.staminaMax;
    this.smoothTarget = new THREE.Vector3(0, 1.2, 0);
    this.hasTarget = false;
    this.stepPhase = 0;
    this.onStep = null;
    this.queued = null;
    this.thrustTime = 0;
    let down = null;

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (e.code === 'KeyF' && !e.repeat) this.kickQueued = true;
      if (['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    dom.addEventListener('mousemove', (e) => {
      const rect = dom.getBoundingClientRect();
      this.mouse.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
    });
    dom.addEventListener('mousedown', (e) => {
      if (e.button === 0) down = { x: e.clientX, y: e.clientY };
      if (e.button === 2) this.rmb = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && down) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (Math.hypot(dx, dy) > 40) this.swipe(dx, dy);
        else this.thrustTime = 0.35;
        down = null;
      }
      if (e.button === 2) this.rmb = false;
    });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // The cut starts on the side the finger came from.
  swipe(dx, dy) {
    this.queued = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'left' : 'right') : (dy > 0 ? 'down' : 'up');
  }

  update(dt, duelCam, ragdoll, enemyRagdoll, pose, audio) {
    if (ragdoll.dead) {
      pose.mode = 'guard';
      return;
    }
    const enemyPos = enemyRagdoll.pos();
    const dx = enemyPos.x - this.pos.x, dz = enemyPos.z - this.pos.z;
    this.yaw = Math.atan2(dx, dz);
    _f.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    _r.crossVectors(_f, UP);

    _wish.set(0, 0, 0);
    if (this.keys.has('KeyW')) _wish.add(_f);
    if (this.keys.has('KeyS')) _wish.sub(_f);
    if (this.keys.has('KeyD')) _wish.add(_r);
    if (this.keys.has('KeyA')) _wish.sub(_r);
    const moving = _wish.lengthSq() > 0;
    const running = this.keys.has('ShiftLeft') && this.stamina > 5;
    const speed = (running ? CFG.player.runSpeed : CFG.player.walkSpeed) * (this.slow ?? 1);
    if (moving) {
      _wish.normalize();
      this.pos.addScaledVector(_wish, speed * dt);
      const lim = CFG.arenaRadius - 0.7;
      const rr = Math.hypot(this.pos.x, this.pos.z);
      if (rr > lim) { this.pos.x *= lim / rr; this.pos.z *= lim / rr; }
      if (this.pillars) avoidPillars(this.pos);
      this.stepPhase += dt * speed * 2.1;
      if (this.stepPhase > 1) {
        this.stepPhase = 0;
        if (audio) audio.step();
      }
    }
    const sep = this.pos.distanceTo(new THREE.Vector3(enemyPos.x, 0, enemyPos.z));
    if (sep < 0.8 && sep > 1e-4) {
      const push = (0.8 - sep);
      this.pos.x += (this.pos.x - enemyPos.x) / sep * push;
      this.pos.z += (this.pos.z - enemyPos.z) / sep * push;
    }
    this.moveBlend = THREE.MathUtils.damp(this.moveBlend, moving ? (running ? 1 : 0.65) : 0, 8, dt);

    const bob = 0.035 * Math.abs(Math.sin(pose.walkPhase)) * this.moveBlend;
    pose.setRoot(this.pos, this.yaw, bob);

    if (this.helpless) { this.queued = null; this.thrustTime = 0; pose.mode = 'guard'; pose.handTarget = null; return; }
    if (this.queued && !pose.attacking && this.stamina > 12) {
      pose.startAttack(this.queued);
      this.stamina -= 14;
      if (audio) audio.whoosh(12);
    }
    this.queued = null;
    this.thrustTime -= dt;
    if (this.rmb) {
      pose.mode = 'block';
      pose.handTarget = null;
    } else if (this.lmb || this.thrustTime > 0) {
      pose.mode = 'thrust';
      pose.handTarget = null;
    } else if (this.touch && !this.dragging) {
      pose.mode = 'guard';
      pose.handTarget = null;
      this.hasTarget = false;
    } else {
      pose.mode = 'mouse';
      const cam = duelCam.camera;
      _ray.setFromCamera(this.mouse, cam);
      duelCam.forward(_f);
      const planePoint = new THREE.Vector3(this.pos.x, 1.35, this.pos.z).addScaledVector(_f, 0.45); // swing plane in front of the body, towards the enemy
      _plane.setFromNormalAndCoplanarPoint(_f, planePoint);
      if (_ray.ray.intersectPlane(_plane, _hit)) {
        _shoulderW.copy(pose.shoulderR).applyAxisAngle(UP, this.yaw).add(this.pos);
        const reach = CFG.player.reach;
        const d = _hit.distanceTo(_shoulderW);
        if (d > reach) _hit.sub(_shoulderW).setLength(reach).add(_shoulderW);
        _hit.y = Math.max(_hit.y, 0.25);
        const effort = (this.stamina < 20 ? 4 : 16) * (pose.speed || 1) ** 2;
        if (!this.hasTarget) { this.smoothTarget.copy(_hit); this.hasTarget = true; }
        const k = 1 - Math.exp(-effort * dt);
        const prev = this.smoothTarget.clone();
        this.smoothTarget.lerp(_hit, k);
        const handSpeed = prev.distanceTo(this.smoothTarget) / Math.max(dt, 1e-4);
        this.stamina -= Math.max(0, handSpeed - 2.5) * CFG.player.staminaDrain * dt * 0.32;
        pose.handTarget = this.smoothTarget;
      }
    }
    if (running && moving) this.stamina -= CFG.player.staminaDrain * dt * 0.8;
    this.stamina = THREE.MathUtils.clamp(this.stamina + CFG.player.staminaRegen * dt * (moving ? 0.35 : 1), 0, CFG.player.staminaMax);
  }
}
