import * as THREE from 'three';

class ParticlePool {
  constructor(scene, count, color, size, blending = THREE.NormalBlending) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.pos.fill(-100);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.mat = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.95, depthWrite: false, blending });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.cursor = 0;
    this.gravity = -7;
  }

  spawn(p, dir, n, spread = 1.6, speed = 2.4) {
    for (let i = 0; i < n; i++) {
      const c = this.cursor = (this.cursor + 1) % this.count;
      this.pos[c * 3] = p.x; this.pos[c * 3 + 1] = p.y; this.pos[c * 3 + 2] = p.z;
      this.vel[c * 3] = dir.x * speed * (0.4 + Math.random()) + (Math.random() - 0.5) * spread;
      this.vel[c * 3 + 1] = dir.y * speed * (0.4 + Math.random()) + Math.random() * spread * 0.7;
      this.vel[c * 3 + 2] = dir.z * speed * (0.4 + Math.random()) + (Math.random() - 0.5) * spread;
      this.life[c] = 0.5 + Math.random() * 0.45;
    }
  }

  update(dt) {
    let dirty = false;
    for (let c = 0; c < this.count; c++) {
      if (this.life[c] <= 0) continue;
      dirty = true;
      this.life[c] -= dt;
      this.vel[c * 3 + 1] += this.gravity * dt;
      this.pos[c * 3] += this.vel[c * 3] * dt;
      this.pos[c * 3 + 1] += this.vel[c * 3 + 1] * dt;
      this.pos[c * 3 + 2] += this.vel[c * 3 + 2] * dt;
      if (this.pos[c * 3 + 1] < 0.02) { this.pos[c * 3 + 1] = 0.02; this.vel[c * 3] *= 0.6; this.vel[c * 3 + 2] *= 0.6; this.vel[c * 3 + 1] = 0; }
      if (this.life[c] <= 0) this.pos[c * 3 + 1] = -100;
    }
    if (dirty) this.points.geometry.attributes.position.needsUpdate = true;
  }
}

export class Effects {
  constructor(scene) {
    this.blood = new ParticlePool(scene, 700, 0x7a0d0d, 0.055);
    this.sparks = new ParticlePool(scene, 250, 0xffcf7a, 0.04, THREE.AdditiveBlending);
    this.sparks.gravity = -4;
  }

  hitBlood(p, dir, amount = 26) { this.blood.spawn(p, dir, amount); }
  clangSparks(p) { this.sparks.spawn(p, new THREE.Vector3(0, 0.6, 0), 16, 2.4, 1.6); }
  update(dt) { this.blood.update(dt); this.sparks.update(dt); }
}
