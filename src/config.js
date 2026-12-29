export const CFG = {
  physDt: 1 / 60,
  gravity: -9.81,
  charHeight: 1.85,
  arenaRadius: 7.5,

  ragdoll: {
    kpRot: 20,
    kdRot: 12,
    kpPos: 20,
    kdPos: 20,
    maxForceMul: 3,
    staggerTime: 0.35,
    staggerStrength: 0.25,
    useRevoluteLimbs: false,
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

export const CASTLES = [
  { id: 'arena', name: 'قەڵای خوێناوی', nameEn: 'Blood Keep' },
  { id: 'zakho', name: 'پردی دەلال — زاخۆ', nameEn: 'Delal Bridge, Zakho' },
  { id: 'fort', file: 'castle_fort.glb', name: 'قەڵای ڕۆمانی', nameEn: 'Roman Fort', footprint: 72 },
  { id: 'larache', file: 'castle_larache.glb', name: 'قەڵای لاراش', nameEn: 'Larache Castle', footprint: 58 },
  { id: 'guimaraes', file: 'castle_guimaraes.glb', name: 'قەڵای گیمارایش', nameEn: 'Guimarães Castle', footprint: 52 },
  { id: 'timahoe', file: 'castle_timahoe.glb', name: 'قەڵای تیماهۆ', nameEn: 'Timahoe Castle', footprint: 46 },
];

export const WEAPONS = [
  { id: 'khanjar', name: 'خەنجەر', nameEn: 'Khanjar', length: 0.55, grip: 0.07, massMul: 0.5, dmgMul: 1.15, speedMul: 1.3 },
  { id: 'medieval', file: 'sword_medieval.glb', name: 'شمشێری مێژوویی', nameEn: 'Medieval Sword', length: 1.05, grip: 0.25, massMul: 1.0, dmgMul: 1.0, speedMul: 1.0 },
  { id: 'ornate', file: 'sword_ornate.glb', name: 'شمشێری نەخشێنراو', nameEn: 'Ornate Sword', length: 1.12, grip: 0.17, massMul: 1.1, dmgMul: 1.15, speedMul: 0.9 },
  { id: 'katana', file: 'katana.glb', name: 'کاتانا', nameEn: 'Katana', length: 1.0, grip: 0.23, massMul: 0.8, dmgMul: 1.05, speedMul: 1.2 },
  { id: 'heavy', file: 'sword_heavy.glb', name: 'شمشێری قورس', nameEn: 'Heavy Sword', length: 1.25, grip: 0.23, massMul: 1.5, dmgMul: 1.35, speedMul: 0.75 },
  // grip: hand's distance from the butt. head: how far up the shaft the sharp part starts (-1..1).
  { id: 'spear', name: 'ڕم', nameEn: 'Spear', length: 1.3 * 1.45, grip: 0.55, head: 0.65, massMul: 1.0, dmgMul: 1.1, speedMul: 0.95 },
  { id: 'axe', name: 'تەور', nameEn: 'War Axe', length: 1.0, grip: 0.1, head: 0.45, massMul: 1.4, dmgMul: 1.4, speedMul: 0.8 },
];
