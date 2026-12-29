import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { CFG } from './config.js';

function stoneTexture(base = '#6b6257', mortar = '#3d372f', n = 8) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, 512, 512);
  const cell = 512 / n;
  for (let y = 0; y < n; y++) {
    const off = (y % 2) * cell * 0.5;
    for (let x = -1; x < n + 1; x++) {
      const px = x * cell + off, py = y * cell;
      const v = 0.82 + Math.random() * 0.36;
      const col = new THREE.Color(base).multiplyScalar(v);
      ctx.fillStyle = `#${col.getHexString()}`;
      ctx.fillRect(px + 3, py + 3, cell - 6, cell - 6);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`;
        ctx.fillRect(px + 3 + Math.random() * (cell - 6), py + 3 + Math.random() * (cell - 6), 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sandTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8a7a5c';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = Math.random();
    ctx.fillStyle = v > 0.5 ? `rgba(60,50,35,${v * 0.25})` : `rgba(200,185,150,${v * 0.3})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(6, 6);
  return tex;
}

export function buildArena(scene, world) {
  const R = CFG.arenaRadius;

  const groundTex = sandTexture();
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(R + 0.4, 48),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  world.createCollider(RAPIER.ColliderDesc.cuboid(R + 2, 0.1, R + 2).setTranslation(0, -0.1, 0).setFriction(0.9));

  const wallTex = stoneTexture();
  wallTex.repeat.set(10, 1.4);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.9 });
  const wallGroup = new THREE.Group();
  scene.add(wallGroup);
  const segs = 18;
  const wallH = 1.15;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const a2 = ((i + 1) / segs) * Math.PI * 2;
    const mid = (a + a2) / 2;
    const chord = 2 * (R + 0.35) * Math.sin(Math.PI / segs) + 0.12;
    const x = Math.cos(mid) * (R + 0.35), z = Math.sin(mid) * (R + 0.35);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(chord, wallH, 0.45), wallMat);
    wall.position.set(x, wallH / 2, z);
    wall.rotation.y = -mid + Math.PI / 2;
    wall.castShadow = wall.receiveShadow = true;
    wallGroup.add(wall);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -mid + Math.PI / 2, 0));
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(chord / 2, wallH / 2, 0.225)
        .setTranslation(x, wallH / 2, z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
        .setFriction(0.7)
    );
  }

  const pillarTex = stoneTexture('#7a7062', '#403a30', 5);
  pillarTex.repeat.set(2, 4);
  const pillarMat = new THREE.MeshStandardMaterial({ map: pillarTex, roughness: 0.85 });
  const torchLights = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const x = Math.cos(a) * (R + 0.3), z = Math.sin(a) * (R + 0.3);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 3.1, 10), pillarMat);
    pillar.position.set(x, 1.55, z);
    pillar.castShadow = true;
    scene.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.8), pillarMat);
    cap.position.set(x, 3.2, z);
    scene.add(cap);
    world.createCollider(RAPIER.ColliderDesc.cylinder(1.55, 0.34).setTranslation(x, 1.55, z));

    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffa63d })
    );
    flame.position.set(x, 3.45, z);
    flame.scale.y = 1.6;
    scene.add(flame);
    const light = new THREE.PointLight(0xff8c33, 14, 9, 1.8);
    light.position.set(x, 3.5, z);
    scene.add(light);
    torchLights.push({ light, flame, seed: Math.random() * 10 });
  }

  const hemi = new THREE.HemisphereLight(0xc3cfe8, 0x7a684c, 1.2);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe3b8, 2.2);
  sun.position.set(6, 10, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -10;
  sun.shadow.camera.right = 10;
  sun.shadow.camera.top = 10;
  sun.shadow.camera.bottom = -10;
  sun.shadow.camera.far = 30;
  sun.shadow.bias = -0.0015;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xbcd0ff, 0.6);
  fill.position.set(-5, 6, -6);
  scene.add(fill);

  scene.background = new THREE.Color(0x1a2030);
  scene.fog = new THREE.Fog(0x1a2030, 14, 34);

  const moon = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 16), new THREE.MeshBasicMaterial({ color: 0xdfe6f5 }));
  moon.position.set(-18, 16, -24);
  scene.add(moon);

  return {
    wallGroup,
    update(t) {
      for (const tl of torchLights) {
        const f = 0.8 + 0.25 * Math.sin(t * 9 + tl.seed) + 0.1 * Math.sin(t * 23 + tl.seed * 2);
        tl.light.intensity = 14 * f;
        tl.flame.scale.set(1, 1.4 + 0.3 * f, 1);
      }
    },
  };
}
