import * as THREE from 'three';
import { CFG } from './config.js';
import { avoidPillars } from './nav.js';

const _f = new THREE.Vector3();
const CUT_DIRS = ['right', 'right', 'down', 'left', 'up'];

// One personality per round, in turn.
export const STYLES = [
  { name: 'توندوتیژ', aggression: 1.25, block: 0.6, feint: 0.08, cooldown: 0.75, attackCost: 22, regen: 24 },
  { name: 'بەرگریکار', aggression: 0.75, block: 1.7, feint: 0.1, cooldown: 1.15, attackCost: 18, regen: 26 },
  { name: 'فێڵباز', aggression: 1, block: 1, feint: 0.45, cooldown: 1, attackCost: 18, regen: 24 },
];
// From round 5 the tournament sends its champion: faster, meaner, relentless.
const BOSS_STYLE = { name: 'سەرۆک ☠️', aggression: 1.55, block: 0.85, feint: 0.18, cooldown: 0.6, attackCost: 20, regen: 32, boss: true };
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export class EnemyController {
  constructor(round = 1) {
    this.pos = new THREE.Vector3(0, 0, -2);
    this.yaw = 0;
    this.moveBlend = 0;
    this.state = 'approach';
    this.thinkTimer = 0;
    this.cooldown = 1.5;
    this.blockTimer = 0;
    this.strafeDir = Math.random() > 0.5 ? 1 : -1;
    this.round = round;
    this.boss = round >= 5;
    this.speed = CFG.enemy.walkSpeed + (round - 1) * 0.18 + (this.boss ? 0.35 : 0);
    this.stepPhase = 0;
    this.onStep = null;
    this.style = this.boss ? BOSS_STYLE : STYLES[(round - 1) % STYLES.length];
    this.stamina = 100;
    this.tired = false;
    this.feintAt = null;
    this.seen = { up: 0, down: 0, left: 0, right: 0 }; // the player's cuts so far
    this.playerWasAttacking = false;
  }

  // Remember the player's cuts; a favourite one gets read and blocked far more often.
  watch(playerPose, dist) {
    const now = !!playerPose?.attacking;
    if (now && !this.playerWasAttacking) {
      const dir = playerPose.cutName;
      this.seen[dir]++;
      const total = Object.values(this.seen).reduce((a, b) => a + b, 0);
      const habit = total >= 4 ? this.seen[dir] / total : 0;
      const chance = CFG.enemy.blockChance * this.style.block + Math.max(0, habit - 0.35);
      if (dist < 2.4 && this.stamina > 25 && !this.helpless && Math.random() < Math.min(0.85, chance)) {
        this.blockTimer = 0.55;
        this.stamina -= 3;
      }
    }
    this.playerWasAttacking = now;
  }

  update(dt, playerRagdoll, playerSword, ragdoll, pose, audio, playerPose) {
    if (ragdoll.dead) {
      pose.mode = 'guard';
      return;
    }
    const pp = playerRagdoll.pos();
    const dx = pp.x - this.pos.x, dz = pp.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    this.yaw = Math.atan2(dx, dz);
    _f.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));

    this.cooldown -= dt;
    this.thinkTimer -= dt;
    if (this.blockTimer > 0) this.blockTimer -= dt;

    const style = this.style;
    if (!pose.attacking) this.stamina = Math.min(100, this.stamina + style.regen * dt * (this.blockTimer > 0 ? 0.3 : 1));
    if (this.stamina < 15) this.tired = true;
    else if (this.stamina > 45) this.tired = false;
    this.watch(playerPose, dist);
    if (this.feintAt !== null && pose.attackT >= this.feintAt) {
      pose.feint(pick(['down', 'left', 'right', 'up'].filter((d) => d !== pose.cutName)));
      this.feintAt = null;
    }
    if (!pose.attacking) this.feintAt = null;

    const playerThreat = playerSword && !playerSword.dropped && playerSword.tipVel().length() > 7 && dist < 2.4;

    if (this.thinkTimer <= 0 && !pose.attacking) {
      this.thinkTimer = 0.14 + Math.random() * 0.1;
      const agg = (CFG.enemy.aggression + this.round * 0.05) * style.aggression;
      // Free mouse swings have no named direction: react to the blade itself.
      if (playerThreat && !playerPose?.attacking && Math.random() < CFG.enemy.blockChance * style.block) {
        this.blockTimer = 0.4 + Math.random() * 0.3;
        this.state = 'block';
      } else if (this.tired) {
        this.state = 'retreat';
      } else if (dist > CFG.enemy.attackRange * 0.92) {
        this.state = 'approach';
      } else if (this.cooldown <= 0 && Math.random() < agg) {
        pose.startAttack(pick(CUT_DIRS));
        this.stamina -= style.attackCost;
        if (Math.random() < style.feint) this.feintAt = pose.attackDur.windup * 0.7;
        const [a, b] = CFG.enemy.attackCooldown;
        this.cooldown = (a + Math.random() * (b - a)) * style.cooldown * Math.max(0.55, 1 - this.round * 0.08);
        this.state = 'attack';
      } else {
        this.state = 'circle';
        if (Math.random() < 0.2) this.strafeDir *= -1;
      }
    }

    if (this.helpless) this.cooldown = Math.max(this.cooldown, 0.8);
    let vx = 0, vz = 0, moving = false;
    if (!pose.attacking && this.blockTimer <= 0) {
      if (this.state === 'approach' && dist > 1.35) {
        const goal = this.nav ? this.nav.next(this.pos, pp) : pp;
        const gx = goal.x - this.pos.x, gz = goal.z - this.pos.z, gd = Math.hypot(gx, gz) || 1;
        vx = gx / gd * this.speed; vz = gz / gd * this.speed;
        moving = true;
      } else if (this.state === 'retreat' && dist < 3) {
        vx = -dx / (dist || 1) * this.speed * 0.6; vz = -dz / (dist || 1) * this.speed * 0.6;
        moving = true;
      } else if (this.state === 'circle') {
        const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
        vx = rx * this.strafeDir * this.speed * 0.55;
        vz = rz * this.strafeDir * this.speed * 0.55;
        if (dist < 1.1) { vx -= dx / dist * 0.8; vz -= dz / dist * 0.8; }
        moving = true;
      }
    }
    this.pos.x += vx * dt * (this.slow ?? 1);
    this.pos.z += vz * dt * (this.slow ?? 1);
    const lim = CFG.arenaRadius - 0.7;
    const rr = Math.hypot(this.pos.x, this.pos.z);
    if (rr > lim) { this.pos.x *= lim / rr; this.pos.z *= lim / rr; }
    if (this.nav) avoidPillars(this.pos);
    const sep = Math.hypot(this.pos.x - pp.x, this.pos.z - pp.z);
    if (sep < 0.8 && sep > 1e-4) {
      const push = 0.8 - sep;
      this.pos.x += (this.pos.x - pp.x) / sep * push;
      this.pos.z += (this.pos.z - pp.z) / sep * push;
    }
    this.moveBlend = THREE.MathUtils.damp(this.moveBlend, moving ? 0.6 : 0, 8, dt);
    if (moving) {
      this.stepPhase += dt * this.speed * 2.1;
      if (this.stepPhase > 1) { this.stepPhase = 0; if (audio) audio.step(); }
    }

    const bob = 0.03 * Math.abs(Math.sin(pose.walkPhase)) * this.moveBlend;
    pose.setRoot(this.pos, this.yaw, bob);
    pose.mode = this.blockTimer > 0 ? 'block' : 'guard';
    pose.handTarget = null;
  }
}
