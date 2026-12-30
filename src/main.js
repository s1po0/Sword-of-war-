import * as THREE from 'three';
import { Wounds, hitKind, addGash } from './wounds.js';
import { canSever, sever, updateGibs, removeGibs } from './sever.js';
import { Shield, wearArmor, armorFactor, wearKurdish } from './gear.js';
import { dress } from './outfit.js';
import { career, result } from './career.js';
import { MEN, loadMan, loadRigged, wear } from './rig.js';
import { buildZakho } from './zakho.js';
import { initQuality } from './quality.js';
import { buildNav } from './nav.js';
import RAPIER from '@dimforge/rapier3d-compat';
import './style.css';
import { CFG, WEAPONS, CASTLES } from './config.js';
import { loadAllAssets, cloneCharacter, loadCastle, skeletonHeight, scaleSkeleton } from './assets.js';
import { loadAnims } from './anims.js';
import { buildArena } from './arena.js';
import { buildPost } from './atmosphere.js';
import { Ragdoll } from './ragdoll.js';
import { PoseDriver } from './poses.js';
import { Sword } from './sword.js';
import { Effects } from './effects.js';
import { GameAudio } from './audio.js';
import { initMobile } from './mobile.js';
import { DuelCamera } from './camera.js';
import { PlayerController } from './player.js';
import { EnemyController, STYLES } from './enemy.js';
import { UI } from './ui.js';
import { initTouch } from './touch.js';

const ui = new UI();
ui.loadText('ئامادەکردنی فیزیک...');
await RAPIER.init();

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap; // S10 realism: blurred soft shadows
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
// S10 realism: scene.environment is baked from OUR sky+moon in arena.bakeEnvs()
// (HDR env concept from Threejs-realistic-rendering), swapped per nightK below.
scene.environmentIntensity = 0.16;
const world = new RAPIER.World({ x: 0, y: CFG.gravity, z: 0 });
world.timestep = CFG.physDt;
const eventQueue = new RAPIER.EventQueue(true);
const registry = new Map();

const arena = buildArena(scene, world);
const effects = new Effects(scene);
const zakho = buildZakho(scene);
const audio = new GameAudio();
initMobile(audio);
const duelCam = new DuelCamera(window.innerWidth / window.innerHeight);
const playerCtrl = new PlayerController(renderer.domElement);
initTouch(playerCtrl, renderer.domElement);

ui.loadText('دابەزاندنی مۆدێلەکان...');
const assets = await loadAllAssets(WEAPONS);
const bindChar = cloneCharacter(assets.character);
const SKEL_K = CFG.charHeight / Math.max(skeletonHeight(assets.character), 1e-4);
scaleSkeleton(bindChar, SKEL_K);
const visualBind = cloneCharacter(bindChar); // must share the centred bind pose

const men = {};
await Promise.all([...Object.keys(MEN), 'body', 'peshmerga'].map(async (id) => {
  const url = import.meta.env.BASE_URL + `game/man_${id}.glb`;
  // the raider, bare fighter and peshmerga arrive rigged; the others are rigged here
  men[id] = await (id === 'raider' || id === 'body' || id === 'peshmerga' ? loadRigged(url, visualBind) : loadMan(url, id, visualBind)).catch((e) => { console.error(e); return null; });
}));
const FOES = ['body', 'knight', 'elder', 'brawler'];

const castleCache = {};
let currentCastle = null;
async function showCastle(id) {
  const def = CASTLES.find((c) => c.id === id) || CASTLES[0];
  if (currentCastle) scene.remove(currentCastle);
  if (!castleCache[def.id]) {
    ui.loadText('بارکردنی ' + def.name + '...');
    // If a model fails to load, fight on plain sand.
    castleCache[def.id] = def.file && await loadCastle(import.meta.env.BASE_URL + 'game/' + def.file, def.footprint).catch(() => null);
  }
  currentCastle = castleCache[def.id];
  if (currentCastle) scene.add(currentCastle);
  zakho.visible = def.id === 'zakho';
  // Delal is fought at night: the torch ring stays lit on the riverbank.
  arena.setCastle(!!currentCastle, false, zakho.visible); // S11: Zakho = open natural riverbank, no fortress walls
  arena.setNight(zakho.visible);
  arena.setRain(zakho.visible);
  audio.rain(zakho.visible);
  zakho.setWet?.(zakho.visible ? 1 : 0);
}
await showCastle(ui.selectedCastle);

const G_WORLD = 1, G_A = 2, G_B = 4, G_SA = 8, G_SB = 16;
const groupsA = (G_A << 16) | (G_WORLD | G_B | G_SB);
const groupsB = (G_B << 16) | (G_WORLD | G_A | G_SA);
const groupsSA = (G_SA << 16) | (G_WORLD | G_B | G_SB);
const groupsSB = (G_SB << 16) | (G_WORLD | G_A | G_SA);

let state = 'menu';
let round = 1;
let simTime = 0;
let timeScale = 1;
let slowmoTimer = 0;
let endScheduled = false;
let player = null, enemy = null;

function makeFighter(visualChar, spawnPos, yaw, groups, swordGroups, weaponDef, isPlayer) {
  const kurdish = isPlayer && ui.gear.kurdish;
  const man = men[isPlayer ? (kurdish ? 'peshmerga' : 'raider') : (round >= 5 ? 'elder' : FOES[(round - 1) % FOES.length])];
  if (man) wear(visualChar, man);
  else dress(visualChar, isPlayer ? 'blue' : 'red'); // the model failed to load
  const ghost = cloneCharacter(bindChar);
  const ragdoll = new Ragdoll(world, visualChar, bindChar, ghost, registry, groups, spawnPos, yaw, (r) => onDeath(r, isPlayer));
  const pose = new PoseDriver(bindChar, ghost, anims);
  pose.speed = weaponDef.speedMul;
  const weapon = assets.weapons[weaponDef.id];
  const dressed = !!man;
  const sword = new Sword(world, ragdoll, weapon, weaponDef, registry, swordGroups);
  scene.add(visualChar.scene);
  scene.add(sword.visual);
  return { ragdoll, pose, sword, ghost, weaponDef, visualChar, swordGroups, dressed, wounds: new Wounds() };
}

function disposeFighter(f) {
  if (!f) return;
  f.sword.dispose(registry);
  f.ragdoll.dispose(world, registry);
  scene.remove(f.sword.visual);
  f.shield?.dispose(registry);
  removeGibs(f);
  if (f.visualChar !== assets.character) scene.remove(f.visualChar.scene);
}

function equip(f, shield, armor, swordGroups, foeSword) {
  if (armor) { wearArmor(f.ragdoll, f.dressed); f.armor = true; }
  if (shield) {
    // Touches nothing but the other fighter's weapon.
    f.shield = new Shield(world, scene, f.ragdoll, registry, (swordGroups & 0xffff0000) | foeSword);
    f.pose.shield = true;
  }
}

function setupRound(showcase) {
  disposeFighter(player);
  disposeFighter(enemy);
  effects.clearStains();
  renderer.domElement.style.filter = '';
  endScheduled = false;
  timeScale = 1;
  slowmoTimer = 0;
  const pDef = WEAPONS.find((w) => w.id === ui.selected) || WEAPONS[0];
  player = makeFighter(cloneCharacter(visualBind), new THREE.Vector3(0, 0, showcase ? 0 : 2), showcase ? 0.6 : Math.PI, groupsA, groupsSA, pDef, true);
  playerCtrl.pos.set(0, 0, showcase ? 0 : 2);
  playerCtrl.stamina = CFG.player.staminaMax;
  playerCtrl.hasTarget = false;
  if (!showcase) {
    const eDef = WEAPONS[Math.floor(Math.random() * WEAPONS.length)];
    enemy = makeFighter(cloneCharacter(visualBind), new THREE.Vector3(0, 0, -2), 0, groupsB, groupsSB, eDef, false);
    playerCtrl.enemyCtrl = new EnemyController(round);
    if (playerCtrl.enemyCtrl.boss) { // the champion takes 2.2x health and a hardened head
      enemy.ragdoll.health = CFG.health.total * 2.2;
      enemy.ragdoll.headHp = CFG.health.headHp * 1.6;
    }
    // The enemy armours up from round 2; the defender always carries a shield.
    // The jamadani takes the helmet's place.
    equip(player, ui.gear.shield, ui.gear.armor && !ui.gear.kurdish, groupsSA, G_SB);
    equip(enemy, playerCtrl.enemyCtrl.style === STYLES[1] || playerCtrl.enemyCtrl.boss, round > 1, groupsSB, G_SA);
    // Pillars exist only in the built arena.
    const pillars = ui.selectedCastle === 'arena';
    playerCtrl.pillars = pillars;
    playerCtrl.enemyCtrl.nav = pillars ? nav : null;
  } else {
    enemy = null;
  }
  if (ui.gear.kurdish) wearKurdish(player.ragdoll);
}

function onDeath(ragdoll, isPlayer) {
  const f = isPlayer ? player : enemy;
  if (f) { f.sword.drop(); f.shield?.drop(); }
  audio.death();
  // Killcam: slow crawl + orbit on the fallen fighter, desaturated world.
  timeScale = 0.22;
  slowmoTimer = 1.7;
  duelCam.killcam(1.5);
  renderer.domElement.style.filter = 'saturate(0.5) contrast(1.08)';
  if (!endScheduled && state === 'playing') {
    endScheduled = true;
    const pay = result(!isPlayer);
    setTimeout(() => {
      state = 'end';
      timeScale = 1;
      renderer.domElement.style.filter = '';
      audio.fanfare(!isPlayer);
      ui.showEnd(!isPlayer, round, pay);
    }, 1700);
  }
}

const _tipV = new THREE.Vector3();
const _point = new THREE.Vector3();
const _dir = new THREE.Vector3();
let lastClang = 0;
const anims = await loadAnims(import.meta.env.BASE_URL + 'game/anims.glb');
const nav = await buildNav().catch(() => null);
let hitStop = 0;

function impact(power, mine) {
  hitStop = 0.04 + power * 0.06;
  duelCam.shake = 0.04 + power * 0.14;
  if (mine) navigator.vibrate?.(Math.round(25 + power * 60));
}

// A blade met a blade: the attacker bounces off; a late block (parry) leaves them open.
function deflect(a, b) {
  for (const [att, def] of [[a, b], [b, a]]) {
    if (!att.pose.striking) continue;
    att.pose.recoil();
    if (def.pose.mode === 'block' && def.pose.blockAge < 0.35) {
      att.ragdoll.staggerTimer = 0.9;
      att.openUntil = simTime + 1.3; // riposte window: the next hit on them lands much harder
      if (def === player) ui.banner('پاڕی! 🛡️', 'ئێستا لێی بدە', 800);
    }
    impact(0.5, true);
  }
}

// Injuries tick every step: bleeding, picking the sword back up, slowed or helpless fighters.
function tickWounds(f, ctrl, dt) {
  const w = f.wounds, r = f.ragdoll;
  if (w.update(dt, r)) effects.stain(r.pos(_point), 0.07);
  if (f.sword.dropped && !f.noSword && !r.dead && w.disarmed <= 0 && r.knockTimer <= 0) {
    f.sword.dispose(registry);
    scene.remove(f.sword.visual);
    f.sword = new Sword(world, r, assets.weapons[f.weaponDef.id], f.weaponDef, registry, f.swordGroups);
    scene.add(f.sword.visual);
  }
  if (f.crippled && !r.dead) {
    r.health -= 9 * dt; // bleeding out
    if (r.health <= 0) r.die();
  }
  if (f.pushT > 0) {
    f.pushT -= dt;
    ctrl.pos.addScaledVector(f.pushDir, 3 * dt);
    const rr = Math.hypot(ctrl.pos.x, ctrl.pos.z), lim = CFG.arenaRadius - 0.7;
    if (rr > lim) { ctrl.pos.x *= lim / rr; ctrl.pos.z *= lim / rr; }
  }
  f.kickCd -= dt;
  if (f.kickAt > 0 && (f.kickAt -= dt) <= 0) landKick(f);
  const down = r.knockTimer > 0;
  ctrl.slow = down ? 0 : 1 - w.limp;
  ctrl.helpless = down || w.disarmed > 0 || !!f.noSword;
  if (ctrl.helpless) f.pose.attackT = -1;
}

function kick(f) {
  if (f.kickCd > 0 || f.ragdoll.dead || f.ragdoll.knockTimer > 0 || f.crippled === 'leg' || f.pose.attacking) return false;
  f.kickCd = 1.1;
  f.kickAt = 0.22;
  f.pose.kick();
  return true;
}

// A boot to the body shoves the other back; against a raised guard it breaks it and floors them.
function landKick(f) {
  const foe = f === player ? enemy : player;
  if (!foe || foe.ragdoll.dead || f.ragdoll.dead) return;
  const dir = foe.ragdoll.pos(new THREE.Vector3()).sub(f.ragdoll.pos(_point)).setY(0);
  if (dir.length() > 1.75) return;
  dir.normalize();
  const guard = foe.pose.mode === 'block';
  foe.ragdoll.takeHit('torso', 4, dir, _point);
  foe.pose.flinch('torso');
  foe.pose.attackT = -1;
  foe.ragdoll.staggerTimer = Math.max(foe.ragdoll.staggerTimer, 0.7);
  if (guard) foe.ragdoll.knockTimer = 1.0;
  foe.pushT = 0.3;
  foe.pushDir = dir;
  impact(0.6, true);
  audio.hurt();
  if (guard && foe === enemy) ui.banner('بەرگرییەکەیت شکاند! 🦶', '', 800);
}

function dismember(victim, part) {
  const keys = sever(scene, victim, part);
  const me = victim === player;
  const loseSword = keys.includes('handR');
  const leg = keys.some((k) => k.startsWith('foot'));
  if (loseSword) { victim.noSword = true; victim.sword.drop(); }
  if (keys.includes('handL')) victim.shield?.drop();
  if (keys.includes('handL')) victim.pose.speed *= 0.7; // one-handed now
  if (leg) { victim.ragdoll.knockTimer = 999; victim.crippled = 'leg'; }
  else if (loseSword) victim.crippled = 'arm';
  victim.wounds.bleed = 3;
  const limb = keys[0].startsWith('shin') || keys[0].startsWith('foot') ? 'قاچ' : 'دەست';
  ui.banner(me ? `${limb}ت بڕایەوە! 🩸` : `${limb}ی دوژمن بڕایەوە! 🩸`, '', 1100);
}

function swordHitPart(swordEntry, partEntry, c1, c2) {
  const sword = swordEntry.sword;
  const target = partEntry.ragdoll;
  if (sword.owner === target || target.dead || sword.dropped) return;
  const speed = sword.tipVel(_tipV).length();
  if (speed < CFG.sword.minDamageSpeed) return;
  const now = simTime;
  const last = sword.lastHitAt.get(partEntry.part) || -1;
  if (now - last < 0.25) return;
  sword.lastHitAt.set(partEntry.part, now);

  _dir.copy(_tipV).normalize();
  const body = target.parts[partEntry.part].body;
  const bt = body.translation();
  _point.set(bt.x, bt.y, bt.z);
  try {
    const col1 = world.getCollider(c1), col2 = world.getCollider(c2);
    world.contactPair(col1, col2, (manifold) => {
      const cp = manifold.solverContactPoint(0);
      if (cp) _point.set(cp.x, cp.y, cp.z);
    });
  } catch (e) { /* fallback to body center */ }

  const kind = hitKind(sword, _point, _tipV);
  const victim = target === player.ragdoll ? player : enemy;
  if (target.severed.has(partEntry.part)) return;
  const riposte = victim.openUntil > simTime ? 1.8 : 1;
  const guard = victim.armor ? armorFactor(partEntry.part, kind) : 1;
  if (guard < 1) { effects.clangSparks(_point); audio.clang(0.7); }
  const dmg = guard * riposte * (kind === 'blunt' ? 0.6 : kind === 'pierce' ? 1.15 : 1) * Math.min((speed - CFG.sword.minDamageSpeed) * CFG.sword.damageScale * sword.def.dmgMul, CFG.sword.maxDamage);
  impact(Math.min(1, dmg / CFG.sword.maxDamage), true);
  victim.openUntil = 0;
  const what = victim.wounds.hit(partEntry.part, dmg, kind, target);
  const applied = target.takeHit(partEntry.part, dmg, _dir, _point);
  if (dmg > 7) victim.pose.flinch(partEntry.part);
  if (!target.dead && canSever(target, partEntry.part, dmg, kind)) dismember(victim, partEntry.part);
  if (kind === 'blunt') target.staggerTimer *= 1.8;
  else if (guard === 1) addGash(victim, partEntry.part, _point, _dir);
  effects.stain(_point, 0.08 + dmg * 0.004);
  const me = victim === player;
  if (what.disarm) {
    victim.sword.drop();
    ui.banner(me ? 'چەکەکەت کەوت! 🖐️' : 'چەکی دوژمن کەوت!', '', 900);
  } else if (what.knock) ui.banner(me ? 'کەوتیت!' : 'دوژمن کەوت!', '', 800);
  else if (what.dizzy && !me) ui.banner('دوژمن گێژ بوو 💫', '', 700);
  else if (what.limp && me) ui.banner('قاچت بریندارە 🦵', '', 700);
  effects.hitBlood(_point, _dir, Math.min(44, 12 + Math.round(applied)));
  audio.thud(Math.min(1.4, 0.5 + applied / 30));
  audio.clang(0.35);
  if (target === player.ragdoll) {
    ui.flash();
    audio.hurt();
  }
}

function processEvents() {
  eventQueue.drainContactForceEvents((ev) => {
    const c1 = ev.collider1(), c2 = ev.collider2();
    const e1 = registry.get(c1), e2 = registry.get(c2);
    if (e1?.kind === 'sword' && e2?.kind === 'part') swordHitPart(e1, e2, c1, c2);
    else if (e2?.kind === 'sword' && e1?.kind === 'part') swordHitPart(e2, e1, c2, c1);
    else if (e1?.kind === 'sword' && e2?.kind === 'sword' && e1.sword.owner !== e2.sword.owner) {
      const rel = Math.max(e1.sword.tipVel(_tipV).length(), e2.sword.tipVel(_tipV).length());
      if (rel > CFG.sword.clangSpeed && simTime - lastClang > 0.18) {
        lastClang = simTime;
        e1.sword.tipPos(_point);
        effects.clangSparks(_point);
        audio.clang(Math.min(1.5, rel / 8));
        if (player && enemy) deflect(player, enemy);
      }
    } else if ((e1?.kind === 'shield' && e2?.kind === 'sword') || (e2?.kind === 'shield' && e1?.kind === 'sword')) {
      const sword = (e1.sword || e2.sword), shield = (e1.shield || e2.shield);
      if (simTime - lastClang > 0.18) {
        lastClang = simTime;
        sword.tipPos(_point);
        effects.clangSparks(_point);
        audio.clang(0.8);
        if (player && enemy) {
          const def = shield.owner === player.ragdoll ? player : enemy;
          const att = def === player ? enemy : player;
          if (att.pose.striking) {
            att.pose.recoil();
            if (def.pose.mode === 'block' && def.pose.blockAge < 0.35) {
              att.ragdoll.staggerTimer = 0.9;
              att.openUntil = simTime + 1.3;
              if (def === player) ui.banner('پاڕی! 🛡️', 'ئێستا لێی بدە', 800);
            }
          }
        }
      }
    } else if ((e1?.kind === 'sword' && !e2) || (e2?.kind === 'sword' && !e1)) {
      const s = (e1 || e2).sword;
      const sp = s.tipVel(_tipV).length();
      if (sp > 6 && simTime - lastClang > 0.25) {
        lastClang = simTime;
        s.tipPos(_point);
        effects.clangSparks(_point);
        audio.clang(0.4);
      }
    }
  });
}

// The blade goes where the pose's sword hand points; staggered arms hold it loosely.
function steer(f, dt) {
  const r = f.ragdoll;
  const strength = r.dead || r.knockTimer > 0 ? 0 : r.staggerTimer > 0 ? 0.35 : 1;
  const { RightHand, RightHandIndex1 } = f.ghost.bones;
  const dir = RightHandIndex1.getWorldPosition(new THREE.Vector3()).sub(RightHand.getWorldPosition(_dir)).normalize();
  f.sword.follow(dir, strength, dt);
}

function grip(f) {
  if (f.sword.dropped) return;
  f.ragdoll.holdHilt('R');
  if (!f.shield) f.ragdoll.holdHilt('L', 0.09);
}

function stepSim(dt) {
  simTime += dt;
  if (state === 'playing' && enemy) {
    tickWounds(player, playerCtrl, dt);
    tickWounds(enemy, playerCtrl.enemyCtrl, dt);
    renderer.domElement.style.filter = player.wounds.dizzy > 0 && !player.ragdoll.dead ? 'blur(2.5px) saturate(0.6)' : '';
    if (playerCtrl.kickQueued && playerCtrl.stamina > 18 && kick(player)) playerCtrl.stamina -= 18;
    playerCtrl.kickQueued = false;
    // The enemy boots a player who hides behind the guard, and sometimes one who just crowds him.
    const near = enemy.ragdoll.pos(_point).distanceTo(player.ragdoll.pos(_dir)) < 1.5;
    if (near && !playerCtrl.enemyCtrl.helpless && Math.random() < dt * (player.pose.mode === 'block' ? 1.1 : 0.12)) kick(enemy);
    playerCtrl.update(dt, duelCam, player.ragdoll, enemy.ragdoll, player.pose, audio);
    playerCtrl.enemyCtrl.update(dt, player.ragdoll, player.sword, enemy.ragdoll, enemy.pose, audio, player.pose);
    enemy.pose.update(dt, { moveBlend: playerCtrl.enemyCtrl.moveBlend, t: simTime });
  } else {
    player.pose.setRoot(playerCtrl.pos, playerCtrl.yaw, 0);
    player.pose.mode = 'guard';
    player.pose.handTarget = null;
  }
  player.pose.update(dt, { moveBlend: state === 'playing' ? playerCtrl.moveBlend : 0, t: simTime });

  player.ragdoll.applyControl(dt);
  if (enemy) enemy.ragdoll.applyControl(dt);
  steer(player, dt);
  if (enemy) steer(enemy, dt);

  world.timestep = dt;
  world.step(eventQueue);
  processEvents();

  player.ragdoll.driveSkeleton();
  grip(player);
  player.sword.update();
  updateGibs(player);
  player.shield?.update(playerCtrl.yaw);
  const pSpeed = player.sword.tipVel(_tipV).length();
  if (pSpeed > 9) audio.whoosh(pSpeed);
  if (state === 'playing') {
    if (playerCtrl.moveBlend > 0.1) tutorialTick('move');
    if (pSpeed > 9) tutorialTick('swing');
    if (playerCtrl.rmb) tutorialTick('block');
    if (playerCtrl.kickQueued) tutorialTick('kick');
  }
  if (enemy) {
    enemy.ragdoll.driveSkeleton();
    grip(enemy);
    enemy.sword.update();
    updateGibs(enemy);
    enemy.shield?.update(playerCtrl.enemyCtrl.yaw);
    const eSpeed = enemy.sword.tipVel(_tipV).length();
    if (eSpeed > 9) audio.whoosh(eSpeed);
    ui.updateHUD(player.ragdoll.health, enemy.ragdoll.health, playerCtrl.stamina, round);
  }
}

// First-run tutorial: shown on the first fight, each hint dismissed by really doing it.
let tutSeen = false;
try { tutSeen = !!localStorage.getItem('sow-tut'); } catch (e) { /* private mode */ }
const tut = { move: !tutSeen, swing: !tutSeen, block: !tutSeen, kick: !tutSeen };
function tutorialTick(kind) {
  if (!tut[kind]) return;
  tut[kind] = false;
  ui.tutorialDone(kind);
}
ui.onStart = async (weaponId) => {
  audio.ensure();
  ui.selected = weaponId;
  ui.hideMenu();
  document.getElementById('loading').style.display = '';
  await showCastle(ui.selectedCastle);
  ui.hideLoading();
  round = career.fight;
  setupRound(false);
  state = 'playing';
  ui.hideMenu();
  ui.hideEnd();
  ui.showHUD();
  if (!tutSeen) ui.showTutorial([
    ['move', 'جوڵان: WASD — لە مۆبایل لای چەپ'],
    ['swing', 'بڕین: کلیک بگرە و ڕابکێشە'],
    ['block', 'بەرگری: کلیکی ڕاست — لە کاتی دروست = پاڕی'],
    ['kick', 'لێدان: F — دوگمەی 🦶 لە مۆبایل'],
  ]);
  ui.banner('شەڕی ' + round, 'دوژمن: ' + playerCtrl.enemyCtrl.style.name);
};

ui.onRestart = () => {
  audio.ensure();
  round = career.fight;
  setupRound(false);
  state = 'playing';
  ui.hideEnd();
  ui.showHUD();
  ui.banner('شەڕی ' + round, 'دوژمن: ' + playerCtrl.enemyCtrl.style.name);
};

ui.onMute = () => audio.toggleMute();
document.getElementById('shop-btn').addEventListener('click', () => {
  state = 'menu';
  setupRound(true);
  ui.showMenu();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR' && state === 'end') ui.onRestart();
});
window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  duelCam.resize(window.innerWidth / window.innerHeight);
});

setupRound(true);
window.__game = { dismember: (p) => dismember(enemy, p), kick: () => kick(player), get player() { return player; }, get enemy() { return enemy; }, world, registry, bindChar, assets, arena, get state() { return state; } };
ui.hideLoading();
ui.buildWeaponCards(WEAPONS);
ui.buildCastleCards(CASTLES);
ui.showMenu();

let last = performance.now();
let acc = 0;
let frames = 0;
let fpsTime = 0;
const _pp = new THREE.Vector3(), _ep = new THREE.Vector3();

const composer = buildPost(renderer, scene, duelCam.camera, arena.moon);
const envs = arena.bakeEnvs(renderer); // dusk + night PMREM from our own sky
scene.environment = envs.dusk;
arena.plant(assets.weapons);
const quality = initQuality({ renderer, scene, composer, camera: duelCam.camera, button: document.getElementById('quality-btn') });

function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.min((now - last) / 1000, 0.05);
  last = now;
  frames++;
  fpsTime += realDt;
  if (fpsTime >= 1) {
    ui.setFps(frames);
    if (state === 'playing') quality.report(frames);
    frames = 0;
    fpsTime = 0;
  }
  if (slowmoTimer > 0) {
    slowmoTimer -= realDt;
    if (slowmoTimer <= 0) timeScale = 1;
  }
  hitStop -= realDt;
  acc += realDt * (hitStop > 0 ? 0.08 : timeScale);
  let steps = 0;
  while (acc >= CFG.physDt && steps < 4) {
    stepSim(CFG.physDt);
    acc -= CFG.physDt;
    steps++;
  }
  if (steps === 4) acc = 0;
  effects.update(realDt * timeScale);
  if (composer.godRays) composer.godRays.blendMode.opacity.value = 0.5 * arena.nightK; // moonlight shafts only at night
  player.ragdoll.pos(_pp);
  if (enemy) enemy.ragdoll.pos(_ep);
  else _ep.set(0, 0, -3);
  ui.updateMinimap(_pp, _ep, playerCtrl.yaw, !!enemy, zakho.visible);
  arena.update(now / 1000, realDt);
  zakho.update?.(now / 1000, realDt, arena.nightK);
  // S10 realism: night HDR environment follows the dusk->night fade, slightly
  // brighter at night so metals catch the moon.
  const nk = arena.nightK;
  scene.environment = nk > 0.5 ? envs.night : envs.dusk;
  scene.environmentIntensity = 0.16 + 0.14 * nk;
  duelCam.update(realDt, _pp, _ep, state === 'menu');
  quality.render(realDt);
}
requestAnimationFrame(frame);
