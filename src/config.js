export const CFG = {
  physDt: 1 / 60,
  gravity: -9.81,
  charHeight: 1.85,
  arenaRadius: 7.5,

  ragdoll: {
    kpRot: 260,
    kdRot: 22,
    kpPos: 900,
    kdPos: 55,
    maxForceMul: 3.2,
    staggerTime: 0.6,
    staggerStrength: 0.12,
    useRevoluteLimbs: true,
  },

  sword: {
    mass: 1.4,
    gripStiffness: 1.0,
    minDamageSpeed: 2.2,
    damageScale: 5.5,
    maxDamage: 45,
    clangSpeed: 3.0,
  },

  player: {
    walkSpeed: 2.3,
    runSpeed: 4.0,
    reach: 0.95,
    staminaMax: 100,
    staminaDrain: 9,
    staminaRegen: 14,
  },

  enemy: {
    walkSpeed: 1.9,
    attackRange: 1.9,
    attackCooldown: [1.1, 2.4],
    blockChance: 0.35,
    aggression: 0.65,
  },

  camera: {
    dist: 3.4,
    height: 1.7,
    shoulder: 0.55,
    lerp: 4.5,
    minDist: 2.2,
    maxDist: 5.5,
  },

  health: {
    total: 100,
    headHp: 42,
    headMul: 2.2,
    torsoMul: 1.0,
    limbMul: 0.65,
  },
};

export const WEAPONS = [
  { id: 'medieval', file: 'sword_medieval.glb', name: 'شمشێری مێژوویی', nameEn: 'Medieval Sword', length: 1.05, massMul: 1.0, dmgMul: 1.0, speedMul: 1.0 },
  { id: 'ornate', file: 'sword_ornate.glb', name: 'شمشێری نەخشێنراو', nameEn: 'Ornate Sword', length: 1.12, massMul: 1.1, dmgMul: 1.15, speedMul: 0.9 },
  { id: 'katana', file: 'katana.glb', name: 'کاتانا', nameEn: 'Katana', length: 1.0, massMul: 0.8, dmgMul: 1.05, speedMul: 1.2 },
  { id: 'heavy', file: 'sword_heavy.glb', name: 'شمشێری قورس', nameEn: 'Heavy Sword', length: 1.25, massMul: 1.5, dmgMul: 1.35, speedMul: 0.75 },
];
