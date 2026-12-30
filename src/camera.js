import * as THREE from 'three';
import { CFG } from './config.js';

const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class DuelCamera {
  constructor(aspect) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.1, 120);
    this.dist = CFG.camera.dist;
    this.shake = 0;
    this.killTimer = 0;
    this.killClock = 0;
    this.smoothPos = new THREE.Vector3(0, 2.5, 6);
    this.smoothLook = new THREE.Vector3(0, 1.2, 0);
    this.lastDir = new THREE.Vector3(0, 0, 1);
    this.camera.position.copy(this.smoothPos);
    window.addEventListener('wheel', (e) => {
      this.dist = THREE.MathUtils.clamp(this.dist + e.deltaY * 0.0022, CFG.camera.minDist, CFG.camera.maxDist);
    }, { passive: true });
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  // Killcam: slow orbit close to the fallen fighter while the world crawls.
  killcam(dur = 1.4) { this.killTimer = dur; }

  update(dt, playerPos, enemyPos, menuMode = false) {
    if (this.killTimer > 0) {
      this.killTimer -= dt;
      this.killClock += dt;
      const a = this.killClock * 0.55 + 1.2;
      _desired.copy(playerPos).add(_right.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(2.7));
      _desired.y = playerPos.y + 1.45;
      _look.copy(playerPos);
      _look.y += 0.85;
      const kk = 1 - Math.exp(-CFG.camera.lerp * 0.55 * dt);
      this.smoothPos.lerp(_desired, kk);
      this.smoothLook.lerp(_look, kk);
      this.camera.position.copy(this.smoothPos);
      this.camera.lookAt(this.smoothLook);
      return;
    }
    if (menuMode) {
      const t = performance.now() * 0.00012;
      _desired.set(Math.sin(t) * 5.2, 2.3, Math.cos(t) * 5.2);
      _look.set(0, 1.1, 0);
    } else {
      _dir.copy(playerPos).sub(enemyPos);
      _dir.y = 0;
      if (_dir.lengthSq() > 0.01) this.lastDir.copy(_dir.normalize());
      _dir.copy(this.lastDir);
      _right.crossVectors(_dir, UP).normalize();
      _desired.copy(playerPos)
        .addScaledVector(_dir, this.dist)
        .addScaledVector(UP, CFG.camera.height)
        .addScaledVector(_right, CFG.camera.shoulder);
      _look.copy(playerPos).lerp(enemyPos, 0.38);
      _look.y += 1.25;
    }
    const k = 1 - Math.exp(-CFG.camera.lerp * dt);
    this.smoothPos.lerp(_desired, k);
    this.smoothLook.lerp(_look, k);
    this.camera.position.copy(this.smoothPos);
    this.camera.lookAt(this.smoothLook);
    if (this.shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.exp(-12 * dt);
    }
  }

  forward(out = new THREE.Vector3()) {
    return this.camera.getWorldDirection(out);
  }
}
