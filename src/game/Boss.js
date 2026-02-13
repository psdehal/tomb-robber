import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { pixelMat } from './PixelTextures.js';

/* ── Shared boss burn (DoT) helpers ── */
function initBossBurn(boss) {
  boss.burnTimer = 0;
  boss.burnTickTimer = 0;
  boss.burnDamage = 0;
  boss.burnInterval = 0;
  boss._fireMeshes = null;
}
function applyBossBurn(boss, damage, interval, duration) {
  boss.burnDamage = damage;
  boss.burnInterval = interval;
  boss.burnTimer = duration;
  boss.burnTickTimer = interval;
  if (!boss._fireMeshes && boss.mesh) {
    const mats = [
      new THREE.MeshLambertMaterial({ color: 0xffffcc, emissive: 0xffeeaa, emissiveIntensity: 1.0 }),
      new THREE.MeshLambertMaterial({ color: 0xff8800, emissive: 0xff6600, emissiveIntensity: 0.7 }),
      new THREE.MeshLambertMaterial({ color: 0xff3300, emissive: 0xcc2200, emissiveIntensity: 0.5 }),
    ];
    const particles = [];
    for (let i = 0; i < 12; i++) {
      const sz = 0.1 + Math.random() * 0.15;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, sz), mats[Math.floor(Math.random() * mats.length)]);
      const y = 0.3 + Math.random() * 1.8;
      p.position.set((Math.random() - 0.5) * 0.6, y, (Math.random() - 0.5) * 0.6);
      p._baseY = y; p._freq = 3 + Math.random() * 3; p._phase = Math.random() * 6.28;
      boss.mesh.add(p);
      particles.push(p);
    }
    boss._fireMeshes = particles;
    boss._fireTime = 0;
  }
}
function tickBossBurn(boss, dt) {
  if (boss.burnTimer <= 0) return;
  boss.burnTimer -= dt;
  boss.burnTickTimer -= dt;
  if (boss.burnTickTimer <= 0) {
    boss.takeDamage(boss.burnDamage);
    boss.burnTickTimer += boss.burnInterval;
    if (!boss.alive) return;
  }
  if (boss._fireMeshes) {
    boss._fireTime = (boss._fireTime || 0) + dt;
    const t = boss._fireTime;
    for (const p of boss._fireMeshes) {
      p.position.y = p._baseY + Math.sin(t * p._freq + p._phase) * 0.12;
      p.scale.setScalar(0.5 + 0.5 * Math.sin(t * p._freq * 2 + p._phase));
      p.rotation.y = t * 2;
    }
  }
  if (boss.burnTimer <= 0) {
    boss.burnTimer = 0;
    boss.burnDamage = 0;
    if (boss._fireMeshes) {
      for (const p of boss._fireMeshes) boss.mesh.remove(p);
      boss._fireMeshes = null;
    }
  }
}

/**
 * Mummy boss — lives in the final tomb room.
 * Attacks: melee swipe, summon skeletons, ground slam.
 */
export class MummyBoss {
  constructor(scene, position, dungeonLevel) {
    this.scene = scene;
    this.alive = true;
    this.active = false; // only activates when player enters room

    // scale stats with dungeon level
    const lvl = dungeonLevel || 1;
    const scale = 1 + (lvl - 1) * 0.15; // +15% per level
    this.name = lvl >= 12 ? 'TOMB OVERLORD' : lvl >= 8 ? 'CURSED PHARAOH' : lvl >= 4 ? 'RISEN GUARDIAN' : 'ANCIENT MUMMY';

    this.maxHp = Math.round(CONFIG.MUMMY_HP * scale);
    this.hp = this.maxHp;
    this.damage = Math.round(CONFIG.MUMMY_DAMAGE * scale * 10) / 10;
    this.speed = CONFIG.MUMMY_SPEED + (lvl - 1) * 0.1;
    this.attackSpeed = CONFIG.MUMMY_ATTACK_SPEED;
    this.attackRange = CONFIG.MUMMY_ATTACK_RANGE;
    this.aggroRange = CONFIG.MUMMY_AGGRO_RANGE;
    this.gold = Math.round(CONFIG.MUMMY_GOLD * scale);
    { const dm = CONFIG._diffMult; if (dm) { this.maxHp = Math.round(this.maxHp * dm.bossHp); this.hp = this.maxHp; this.damage *= dm.bossDmg; } }
    initBossBurn(this);

    this.state = 'idle';
    this.attackCooldown = 0;
    this.attackTimer = 0;
    this.hitDealt = false;
    this.summonTimer = CONFIG.MUMMY_SUMMON_INTERVAL;
    this.currentAttack = 'swipe'; // swipe | slam
    this._walkCycle = 0;
    this._idleTime = 0;
    this._atkPhase = 0;   // 0=none 1=windup 2=strike 3=follow 4=recover
    this._atkTime = 0;
    this._moveBlend = 0;
    this._hitRecoil = 0;
    this._stompPhase = 0; // alternates 0/1 for left/right stomp

    this.mesh = this._build();
    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
    scene.add(this.mesh);

    // reference for spawning
    this.spawnPos = position.clone();
    this.onSummon = null; // callback(position) to spawn skeleton
  }

  _build() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'wrap');
    const wrap    = M(CONFIG.COLOR_MUMMY);
    const wrapDk  = M(CONFIG.COLOR_MUMMY_STRIPE);
    const wrapLt  = M(CONFIG.COLOR_MUMMY_WRAP);
    const dark    = M(CONFIG.COLOR_MUMMY_DARK);
    const eyeBand = M(CONFIG.COLOR_MUMMY_EYEBAND);
    const eyeMat  = new THREE.MeshLambertMaterial({ color: CONFIG.COLOR_MUMMY_EYE, emissive: CONFIG.COLOR_MUMMY_EYE, emissiveIntensity: 0.9 });

    const s = 1.6;

    // ── HEAD — voxel cube with bandage patches ──
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.25 * 1.5 * s, 0.25 * 1.5 * s, 0.25 * 1.5 * s), wrap);
    head.position.y = 1.9 * s;
    g.add(head);
    // bandage patches on head (random lighter/darker squares)
    const patchGeo = new THREE.BoxGeometry(0.08 * 1.2 * s, 0.08 * 1.2 * s, 0.08 * 1.2 * s);
    for (const [px, py, pz, mat] of [
      [-0.12, 2.05, 0.26, wrapDk], [0.12, 2.05, 0.26, wrapLt],
      [0, 1.78, 0.26, wrapDk], [-0.15, 1.85, 0.26, wrapLt],
      [0.15, 1.85, 0.26, wrapDk],
      [-0.12, 2.05, -0.26, wrapLt], [0.12, 1.85, -0.26, wrapDk],
    ]) {
      const patch = new THREE.Mesh(patchGeo, mat);
      patch.position.set(px * s, py * s, pz * s);
      g.add(patch);
    }
    // black eye band across face
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.26 * 2 * s, 0.14 * s, 0.26 * 2 * s), eyeBand);
    band.position.set(0, 1.92 * s, 0.26 * s);
    band.rotation.z = Math.PI / 2;
    g.add(band);
    // red eyes inside the band
    const eyeGeo = new THREE.BoxGeometry(0.05 * 1.5 * s, 0.05 * 1.5 * s, 0.05 * 1.5 * s);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.1 * s, 1.92 * s, 0.28 * s);
    g.add(eyeL);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.1 * s, 1.92 * s, 0.28 * s);
    g.add(eyeR);

    // ── TORSO — low-poly cylinder with bandage stripes ──
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.3 * 2 * s, 0.75 * s, 0.3 * 2 * s), wrap);
    torso.position.y = 1.22 * s;
    g.add(torso);
    // horizontal bandage stripes
    for (let i = 0; i < 6; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.32 * 2 * s, 0.04, 0.32 * 2 * s),
        i % 3 === 0 ? wrapDk : (i % 3 === 1 ? wrapLt : dark)
      );
      stripe.position.y = (0.9 + i * 0.11) * s;
      g.add(stripe);
    }
    // random bandage patches on torso front
    const tPatchGeo = new THREE.BoxGeometry(0.07 * 1.2 * s, 0.07 * 1.2 * s, 0.07 * 1.2 * s);
    for (const [px, py, mat] of [
      [-0.18, 1.05, wrapDk], [0.1, 1.15, dark], [-0.05, 1.32, wrapLt],
      [0.2, 0.98, wrapDk], [0.18, 1.35, dark],
    ]) {
      const tp = new THREE.Mesh(tPatchGeo, mat);
      tp.position.set(px * s, py * s, 0.19 * s);
      g.add(tp);
    }

    // ── ARMS ──
    // left arm
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.44 * s, 1.28 * s, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.6 * s, 0.11 * 2 * s), wrap);
    armL.position.y = -0.22;
    this.leftArm.add(armL);
    // bandage stripes on arm
    for (let i = 0; i < 3; i++) {
      const aStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.04, 0.12 * 2 * s), i % 2 === 0 ? wrapDk : wrapLt);
      aStripe.position.y = -0.05 - i * 0.18;
      this.leftArm.add(aStripe);
    }
    // darker hand
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 1.5 * s, 0.1 * 1.5 * s, 0.1 * 1.5 * s), dark);
    handL.position.y = -0.56;
    this.leftArm.add(handL);
    this.leftArm.rotation.x = -0.7;
    g.add(this.leftArm);

    // right arm
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.44 * s, 1.28 * s, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.6 * s, 0.11 * 2 * s), wrap);
    armR.position.y = -0.22;
    this.rightArm.add(armR);
    for (let i = 0; i < 3; i++) {
      const aStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.04, 0.12 * 2 * s), i % 2 === 0 ? wrapLt : wrapDk);
      aStripe.position.y = -0.05 - i * 0.18;
      this.rightArm.add(aStripe);
    }
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 1.5 * s, 0.1 * 1.5 * s, 0.1 * 1.5 * s), dark);
    handR.position.y = -0.56;
    this.rightArm.add(handR);
    this.rightArm.rotation.x = -0.7;
    g.add(this.rightArm);

    // ── LEGS ──
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.16 * s, 0.78 * s, 0);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.6 * s, 0.11 * 2 * s), wrap);
    legL.position.y = -0.24 * s;
    this.leftLeg.add(legL);
    for (let i = 0; i < 3; i++) {
      const lStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.04, 0.12 * 2 * s), i % 2 === 0 ? wrapDk : dark);
      lStripe.position.y = (-0.08 - i * 0.2) * s;
      this.leftLeg.add(lStripe);
    }
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 1.5 * s, 0.13 * 1.5 * s, 0.13 * 1.5 * s), dark);
    footL.position.set(0, -0.58 * s, 0.03 * s);
    this.leftLeg.add(footL);
    g.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.16 * s, 0.78 * s, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.6 * s, 0.11 * 2 * s), wrap);
    legR.position.y = -0.24 * s;
    this.rightLeg.add(legR);
    for (let i = 0; i < 3; i++) {
      const lStripe = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.04, 0.12 * 2 * s), i % 2 === 0 ? wrapLt : wrapDk);
      lStripe.position.y = (-0.08 - i * 0.2) * s;
      this.rightLeg.add(lStripe);
    }
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 1.5 * s, 0.13 * 1.5 * s, 0.13 * 1.5 * s), dark);
    footR.position.set(0, -0.58 * s, 0.03 * s);
    this.rightLeg.add(footR);
    g.add(this.rightLeg);

    return g;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    this._hitRecoil = 0.3;

    // flash all materials red
    const mats = [];
    this.mesh.traverse(c => {
      if (c.isMesh && c.material && !mats.includes(c.material)) mats.push(c.material);
    });
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(origColors[i])), 80);

    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }

  activate() {
    this.active = true;
    this.state = 'chase';
  }

  applyBurn(damage, interval, duration) { applyBossBurn(this, damage, interval, duration); }

  update(dt, playerPos) {
    if (!this.alive || !this.active) return;
    tickBossBurn(this, dt); if (!this.alive) return;

    const dist = this.mesh.position.distanceTo(playerPos);
    const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    dir.y = 0;
    const len = dir.length();
    if (len > 0.01) dir.divideScalar(len);

    // face player
    this.mesh.rotation.y = Math.atan2(dir.x, dir.z);

    // summon timer
    this.summonTimer -= dt;
    if (this.summonTimer <= 0 && this.state !== 'attack') {
      this.summonTimer = CONFIG.MUMMY_SUMMON_INTERVAL;
      if (this.onSummon) {
        const offset = new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6);
        this.onSummon(this.mesh.position.clone().add(offset));
      }
    }

    switch (this.state) {
      case 'idle':
        if (dist < this.aggroRange) this.state = 'chase';
        break;

      case 'chase':
        if (dist < this.attackRange) {
          this.state = 'attack';
          this.hitDealt = false;
          this._atkPhase = 1;
          this._atkTime = 0;
          // choose attack type
          this.currentAttack = Math.random() < 0.6 ? 'swipe' : 'slam';
          break;
        }
        this.mesh.position.addScaledVector(dir, this.speed * dt);
        this.mesh.position.y = 0;
        break;

      case 'attack':
        this._atkTime += dt;
        this._updateAttackAnim();
        break;
    }

    // ── ANIMATION ──
    const REST_ARM = -0.7;
    const isMoving = this.state === 'chase';

    // smooth idle/move blend
    const targetBlend = isMoving ? 1 : 0;
    this._moveBlend += (targetBlend - this._moveBlend) * 4 * dt;
    const mb = this._moveBlend;

    // hit recoil — stagger back
    if (this._hitRecoil > 0) {
      this._hitRecoil -= dt;
      const recoilAmt = Math.max(0, this._hitRecoil / 0.3);
      this.mesh.rotation.z = Math.sin(this._hitRecoil * 25) * 0.1 * recoilAmt;
    } else {
      this.mesh.rotation.z *= (1 - 6 * dt);
    }

    // walk cycle — slow lumbering gait
    if (isMoving) {
      this._walkCycle += dt * 4;
    } else {
      this._walkCycle *= (1 - 2 * dt);
    }

    const t = Math.sin(this._walkCycle);
    const t2 = Math.sin(this._walkCycle * 2);

    // idle
    this._idleTime += dt * (1 - mb);
    const sway = Math.sin(this._idleTime * 1.2);
    const slowSway = Math.sin(this._idleTime * 0.5);

    // legs — heavy lumbering stride
    const legL = t * 0.4 * mb;
    const legR = -t * 0.4 * mb;
    this.leftLeg.rotation.x += (legL - this.leftLeg.rotation.x) * 8 * dt;
    this.rightLeg.rotation.x += (legR - this.rightLeg.rotation.x) * 8 * dt;

    // heavy stomp bob — body drops on each footfall
    this.mesh.position.y = Math.max(0, -t2 * 0.06) * mb;

    // body sway side to side while walking (like a heavy creature)
    const walkLean = t * 0.05 * mb + slowSway * 0.025 * (1 - mb);
    // use left/right leg z-rotation for hip sway since no upper body group
    this.leftLeg.rotation.z = walkLean * 0.3;
    this.rightLeg.rotation.z = -walkLean * 0.3;

    // arms
    if (this.state !== 'attack') {
      const lArmTarget = REST_ARM - t * 0.25 * mb + sway * 0.06 * (1 - mb);
      const rArmTarget = REST_ARM + t * 0.2 * mb + sway * 0.04 * (1 - mb);
      this.leftArm.rotation.x += (lArmTarget - this.leftArm.rotation.x) * 6 * dt;
      this.rightArm.rotation.x += (rArmTarget - this.rightArm.rotation.x) * 6 * dt;
      // menacing arm spread while idle
      this.leftArm.rotation.z = (0.08 + slowSway * 0.04) * (1 - mb) + walkLean;
      this.rightArm.rotation.z = -(0.08 + slowSway * 0.04) * (1 - mb) - walkLean;
    }
  }

  /** Multi-phase attack animation — swipe (horizontal) or slam (overhead) */
  _updateAttackAnim() {
    const t = this._atkTime;
    const isSlam = this.currentAttack === 'slam';
    const REST = -0.7;

    // timings — slam is heavier / slower
    const WINDUP  = isSlam ? 0.35 : 0.25;
    const STRIKE  = isSlam ? 0.12 : 0.09;
    const FOLLOW  = isSlam ? 0.10 : 0.07;
    const RECOVER = isSlam ? 0.30 : 0.22;

    if (this._atkPhase === 1) {
      // ── WINDUP ──
      const p = Math.min(t / WINDUP, 1);
      const ease = p * p;
      if (isSlam) {
        // both arms from rest up overhead
        this.rightArm.rotation.x = REST + (-2.6 - REST) * ease;
        this.leftArm.rotation.x = REST + (-2.4 - REST) * ease;
        this.rightArm.rotation.z = -0.2 * ease;
        this.leftArm.rotation.z = 0.2 * ease;
      } else {
        // swipe — right arm pulls back to the side from rest
        this.rightArm.rotation.x = REST + (-0.6 - REST) * ease;
        this.rightArm.rotation.z = -1.2 * ease;
        this.leftArm.rotation.x = REST + (-0.3 - REST) * ease;
      }
      if (t >= WINDUP) { this._atkPhase = 2; this._atkTime = 0; }

    } else if (this._atkPhase === 2) {
      // ── STRIKE ──
      const p = Math.min(t / STRIKE, 1);
      const ease = 1 - (1 - p) * (1 - p);
      if (isSlam) {
        // both arms smash down
        this.rightArm.rotation.x = -2.6 + 3.2 * ease;
        this.leftArm.rotation.x = -2.4 + 3.0 * ease;
        this.rightArm.rotation.z = -0.2 * (1 - ease);
        this.leftArm.rotation.z = 0.2 * (1 - ease);
      } else {
        // swipe — horizontal sweep across
        this.rightArm.rotation.x = -0.6 + 0.4 * ease;
        this.rightArm.rotation.z = -1.2 + 2.4 * ease;
        this.leftArm.rotation.x = -0.3 + (-0.3 - REST) * ease;
      }
      if (t >= STRIKE) { this._atkPhase = 3; this._atkTime = 0; }

    } else if (this._atkPhase === 3) {
      // ── FOLLOW-THROUGH ──
      const p = Math.min(t / FOLLOW, 1);
      const ease = 1 - (1 - p) * (1 - p);
      if (isSlam) {
        this.rightArm.rotation.x = 0.6 + 0.15 * ease;
        this.leftArm.rotation.x = 0.6 + 0.1 * ease;
        this.rightArm.rotation.z = 0;
        this.leftArm.rotation.z = 0;
      } else {
        this.rightArm.rotation.x = -0.2 * (1 - ease);
        this.rightArm.rotation.z = 1.2 + 0.15 * ease;
        this.leftArm.rotation.x += (REST - this.leftArm.rotation.x) * ease;
      }
      if (t >= FOLLOW) { this._atkPhase = 4; this._atkTime = 0; }

    } else if (this._atkPhase === 4) {
      // ── RECOVER: ease back to forward rest ──
      const p = Math.min(t / RECOVER, 1);
      const ease = p * (2 - p);
      if (isSlam) {
        this.rightArm.rotation.x = 0.75 + (REST - 0.75) * ease;
        this.leftArm.rotation.x = 0.7 + (REST - 0.7) * ease;
      } else {
        this.rightArm.rotation.x += (REST - this.rightArm.rotation.x) * ease;
        this.rightArm.rotation.z = 1.35 * (1 - ease);
        this.leftArm.rotation.x += (REST - this.leftArm.rotation.x) * ease;
      }
      if (t >= RECOVER) {
        this._atkPhase = 0;
        this.rightArm.rotation.x = REST;
        this.rightArm.rotation.z = 0;
        this.leftArm.rotation.x = REST;
        this.leftArm.rotation.z = 0;
        this.state = 'chase';
      }
    }
  }

  /** Returns damage if currently striking and in range */
  getAttackDamage(playerPos) {
    if (!this.alive || this.state !== 'attack' || this._atkPhase !== 2 || this.hitDealt) return 0;
    const dist = this.mesh.position.distanceTo(playerPos);
    const range = this.currentAttack === 'slam' ? this.attackRange + 1.5 : this.attackRange + 0.5;
    if (dist < range) {
      this.hitDealt = true;
      return this.currentAttack === 'slam' ? this.damage * 1.5 : this.damage;
    }
    return 0;
  }

  getHpRatio() {
    return Math.max(0, this.hp / this.maxHp);
  }

  remove() {
    if (this.mesh) this.scene.remove(this.mesh);
  }
}

/**
 * Sarcophagus boss — stationary golden coffin that shoots beams.
 * Used in dungeon level 2+.
 */
export class SarcophagusBoss {
  constructor(scene, position) {
    this.scene = scene;
    this.alive = true;
    this.active = false;
    this.name = 'CURSED SARCOPHAGUS';

    this.maxHp = CONFIG.SARCOPHAGUS_HP;
    this.hp = this.maxHp;
    this.damage = CONFIG.SARCOPHAGUS_DAMAGE;
    this.gold = CONFIG.SARCOPHAGUS_GOLD;
    { const dm = CONFIG._diffMult; if (dm) { this.maxHp = Math.round(this.maxHp * dm.bossHp); this.hp = this.maxHp; this.damage *= dm.bossDmg; } }
    initBossBurn(this);

    this.beamTimer = CONFIG.SARCOPHAGUS_BEAM_INTERVAL;
    this.beams = [];
    this._beamDamageQueue = 0;

    this._hitRecoil = 0;
    this._glowTime = 0;
    this._lidOpen = 0;
    this._attacking = false;
    this._attackTime = 0;

    this.mesh = this._build();
    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
    scene.add(this.mesh);

    this.spawnPos = position.clone();
    this.onSummon = null;
  }

  _build() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'gold');

    const gold      = M(0xddaa22);
    const goldBright = M(0xffcc33);
    const goldDark  = M(0x997711);
    const stone     = M(0x8b7355);
    const black     = M(0x111111);
    const blue      = M(0x2244aa);
    const red       = M(0xcc2222);
    const eyeMat    = new THREE.MeshLambertMaterial({ color: 0xff2222, emissive: 0xff0000, emissiveIntensity: 0.8, flatShading: true });
    const glowMat   = new THREE.MeshLambertMaterial({ color: 0xffaa00, emissive: 0xff6600, emissiveIntensity: 0.6, flatShading: true });

    const s = 1.4;

    // ── PEDESTAL ── (keep box — it's a pedestal/platform)
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.2 * s, 0.2 * s, 0.8 * s), stone);
    pedestal.position.y = 0.1 * s;
    g.add(pedestal);
    const pedestalTrim = new THREE.Mesh(new THREE.BoxGeometry(1.3 * s, 0.06 * s, 0.9 * s), gold);
    pedestalTrim.position.y = 0.22 * s;
    g.add(pedestalTrim);

    // ── COFFIN BODY (back half) ──
    const bodyLower = new THREE.Mesh(new THREE.BoxGeometry(0.6 * s, 0.8 * s, 0.3 * s), goldDark);
    bodyLower.position.set(0, 0.62 * s, -0.05 * s);
    g.add(bodyLower);
    const bodyUpper = new THREE.Mesh(new THREE.BoxGeometry(0.8 * s, 0.6 * s, 0.3 * s), goldDark);
    bodyUpper.position.set(0, 1.32 * s, -0.05 * s);
    g.add(bodyUpper);
    const bodyHead = new THREE.Mesh(new THREE.BoxGeometry(0.55 * s, 0.45 * s, 0.3 * s), goldDark);
    bodyHead.position.set(0, 1.85 * s, -0.05 * s);
    g.add(bodyHead);

    // Inner glow (visible when lid opens)
    this._innerGlow = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 1.4 * s, 0.1 * s), glowMat);
    this._innerGlow.position.set(0, 1.1 * s, 0.05 * s);
    this._innerGlow.visible = false;
    g.add(this._innerGlow);

    // ── LID (front half — pivots open for attacks) ──
    this.lid = new THREE.Group();
    this.lid.position.set(0, 0.22 * s, 0.15 * s);

    const lidLower = new THREE.Mesh(new THREE.BoxGeometry(0.6 * s, 0.8 * s, 0.15 * s), gold);
    lidLower.position.set(0, 0.4 * s, 0);
    this.lid.add(lidLower);
    const lidUpper = new THREE.Mesh(new THREE.BoxGeometry(0.8 * s, 0.6 * s, 0.15 * s), gold);
    lidUpper.position.set(0, 1.1 * s, 0);
    this.lid.add(lidUpper);
    const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.2 * s, 0.15 * s), gold);
    shoulderL.position.set(-0.35 * s, 0.9 * s, 0);
    this.lid.add(shoulderL);
    const shoulderR = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.2 * s, 0.15 * s), gold);
    shoulderR.position.set(0.35 * s, 0.9 * s, 0);
    this.lid.add(shoulderR);

    // Head / face area (keep box — it's part of the coffin lid)
    const lidHead = new THREE.Mesh(new THREE.BoxGeometry(0.55 * s, 0.45 * s, 0.15 * s), goldBright);
    lidHead.position.set(0, 1.63 * s, 0);
    this.lid.add(lidHead);

    // Nemes headdress
    const headdressTop = new THREE.Mesh(new THREE.BoxGeometry(0.3 * 2 * s, 0.15 * s, 0.3 * 2 * s), blue);
    headdressTop.position.set(0, 1.82 * s, 0);
    this.lid.add(headdressTop);
    const hdSideL = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.5 * s, 0.06 * 2 * s), blue);
    hdSideL.position.set(-0.3 * s, 1.55 * s, 0);
    this.lid.add(hdSideL);
    const hdSideR = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.5 * s, 0.06 * 2 * s), blue);
    hdSideR.position.set(0.3 * s, 1.55 * s, 0);
    this.lid.add(hdSideR);
    // Gold stripes on headdress
    for (let i = 0; i < 3; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.31 * 2 * s, 0.03, 0.31 * 2 * s), goldBright);
      stripe.position.set(0, (1.73 + i * 0.04) * s, 0.09 * s);
      this.lid.add(stripe);
    }

    // Face — eyes
    const eyeGeo = new THREE.BoxGeometry(0.05 * 1.5 * s, 0.05 * 1.5 * s, 0.05 * 1.5 * s);
    this._eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    this._eyeL.position.set(-0.1 * s, 1.68 * s, 0.09 * s);
    this.lid.add(this._eyeL);
    this._eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    this._eyeR.position.set(0.1 * s, 1.68 * s, 0.09 * s);
    this.lid.add(this._eyeR);
    // Eye outlines (kohl)
    const kohlGeo = new THREE.BoxGeometry(0.07 * 2 * s, 0.02, 0.07 * 2 * s);
    const kohlL = new THREE.Mesh(kohlGeo, black);
    kohlL.position.set(-0.1 * s, 1.68 * s, 0.085 * s);
    this.lid.add(kohlL);
    const kohlR = new THREE.Mesh(kohlGeo, black);
    kohlR.position.set(0.1 * s, 1.68 * s, 0.085 * s);
    this.lid.add(kohlR);
    // Nose
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 1.4 * s, 0.1 * s, 0.03 * 1.4 * s), goldBright);
    nose.position.set(0, 1.6 * s, 0.1 * s);
    this.lid.add(nose);
    // Mouth
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.075 * 2 * s, 0.04 * s, 0.075 * 2 * s), goldDark);
    mouth.position.set(0, 1.5 * s, 0.09 * s);
    mouth.rotation.z = Math.PI / 2;
    this.lid.add(mouth);
    // Pharaoh false beard
    const beard = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 2 * s, 0.2 * s, 0.03 * 2 * s), gold);
    beard.position.set(0, 1.35 * s, 0.08 * s);
    this.lid.add(beard);

    // ── BROAD COLLAR (Usekh) ──
    const collarOuter = new THREE.Mesh(new THREE.BoxGeometry(0.38 * 2 * s, 0.12 * s, 0.38 * 2 * s), blue);
    collarOuter.position.set(0, 1.25 * s, 0);
    this.lid.add(collarOuter);
    const collarInner = new THREE.Mesh(new THREE.BoxGeometry(0.33 * 2 * s, 0.08 * s, 0.33 * 2 * s), goldBright);
    collarInner.position.set(0, 1.25 * s, 0);
    this.lid.add(collarInner);
    const collarRed = new THREE.Mesh(new THREE.BoxGeometry(0.35 * 2 * s, 0.03, 0.35 * 2 * s), red);
    collarRed.position.set(0, 1.22 * s, 0.085 * s);
    this.lid.add(collarRed);
    const collarBlue = new THREE.Mesh(new THREE.BoxGeometry(0.35 * 2 * s, 0.03, 0.35 * 2 * s), blue);
    collarBlue.position.set(0, 1.28 * s, 0.085 * s);
    this.lid.add(collarBlue);

    // ── ARMS crossed on chest ──
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.4 * s, 0.06 * 2 * s), gold);
    armL.position.set(-0.12 * s, 1.05 * s, 0.04 * s);
    armL.rotation.z = 0.4;
    this.lid.add(armL);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.4 * s, 0.06 * 2 * s), gold);
    armR.position.set(0.12 * s, 1.05 * s, 0.04 * s);
    armR.rotation.z = -0.4;
    this.lid.add(armR);
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), goldBright);
    handL.position.set(0.04 * s, 1.15 * s, 0.06 * s);
    this.lid.add(handL);
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), goldBright);
    handR.position.set(-0.04 * s, 1.15 * s, 0.06 * s);
    this.lid.add(handR);

    // ── HIEROGLYPHS on lid body ──
    const hieroMat = M(0x886611);
    const hieroPositions = [
      [-0.15, 0.5, 0.08], [0.1, 0.55, 0.08], [0, 0.7, 0.08],
      [-0.1, 0.85, 0.08], [0.15, 0.8, 0.08],
    ];
    for (const [hx, hy, hz] of hieroPositions) {
      const hiero = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.2 * s, 0.04 * 1.2 * s, 0.04 * 1.2 * s), hieroMat);
      hiero.position.set(hx * s, hy * s, hz * s);
      this.lid.add(hiero);
    }

    // Scarab on chest
    const scarab = new THREE.Mesh(new THREE.BoxGeometry(0.05 * 1.4 * s, 0.05 * 1.4 * s, 0.05 * 1.4 * s), M(0x228844));
    scarab.position.set(0, 0.95 * s, 0.09 * s);
    this.lid.add(scarab);
    const scarabWings = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.04 * s, 0.1 * 2 * s), M(0x44aa66));
    scarabWings.position.set(0, 0.95 * s, 0.095 * s);
    scarabWings.rotation.z = Math.PI / 2;
    this.lid.add(scarabWings);

    g.add(this.lid);

    // ── COBRA (Uraeus) on top ──
    const cobraBody = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 2 * s, 0.15 * s, 0.03 * 2 * s), goldBright);
    cobraBody.position.set(0, 2.02 * s, 0.06 * s);
    g.add(cobraBody);
    const cobraHead = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), goldBright);
    cobraHead.position.set(0, 2.12 * s, 0.08 * s);
    g.add(cobraHead);
    const cobraEyes = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.5 * s, 0.02 * 1.5 * s, 0.02 * 1.5 * s), eyeMat);
    cobraEyes.position.set(0, 2.13 * s, 0.13 * s);
    g.add(cobraEyes);

    return g;
  }

  activate() {
    this.active = true;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    this._hitRecoil = 0.3;

    const mats = [];
    this.mesh.traverse(c => {
      if (c.isMesh && c.material && !mats.includes(c.material)) mats.push(c.material);
    });
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(origColors[i])), 80);

    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    for (const b of this.beams) this.scene.remove(b.mesh);
    this.beams.length = 0;
    this.scene.remove(this.mesh);
  }

  applyBurn(damage, interval, duration) { applyBossBurn(this, damage, interval, duration); }

  update(dt, playerPos) {
    if (!this.alive || !this.active) return;
    tickBossBurn(this, dt); if (!this.alive) return;

    this._glowTime += dt;

    // Face the player
    const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    dir.y = 0;
    if (dir.lengthSq() > 0.01) {
      dir.normalize();
      this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
    }

    // Hit recoil
    if (this._hitRecoil > 0) {
      this._hitRecoil -= dt;
      const amt = Math.max(0, this._hitRecoil / 0.3);
      this.mesh.rotation.z = Math.sin(this._hitRecoil * 25) * 0.06 * amt;
    } else {
      this.mesh.rotation.z *= (1 - 6 * dt);
    }

    // Eye glow pulse
    const pulse = 0.5 + 0.5 * Math.sin(this._glowTime * 3);
    this._eyeL.material.emissiveIntensity = 0.5 + pulse * 0.5;
    this._eyeR.material.emissiveIntensity = 0.5 + pulse * 0.5;

    // Beam attack timer
    this.beamTimer -= dt;
    if (this.beamTimer <= 0) {
      this._fireBeamBurst(playerPos);
      this.beamTimer = CONFIG.SARCOPHAGUS_BEAM_INTERVAL;
      this._attacking = true;
      this._attackTime = 0;
    }

    // Lid animation
    if (this._attacking) {
      this._attackTime += dt;
      this._lidOpen = Math.min(1, this._lidOpen + dt * 4);
      if (this._attackTime > 0.8) {
        this._attacking = false;
      }
    } else {
      this._lidOpen = Math.max(0, this._lidOpen - dt * 2);
    }
    this.lid.rotation.x = -this._lidOpen * 0.3;
    this._innerGlow.visible = this._lidOpen > 0.1;

    // Update beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.mesh.position.addScaledVector(b.dir, CONFIG.SARCOPHAGUS_BEAM_SPEED * dt);
      b.life -= dt;

      // Check collision with player
      if (!b.hit && b.mesh.position.distanceTo(playerPos) < 1.0) {
        b.hit = true;
        this._beamDamageQueue += this.damage;
        this.scene.remove(b.mesh);
        this.beams.splice(i, 1);
        continue;
      }

      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.beams.splice(i, 1);
      }
    }
  }

  _fireBeamBurst(playerPos) {
    const origin = this.mesh.position.clone();
    origin.y += 2.2;

    const baseDir = new THREE.Vector3().subVectors(playerPos, origin);
    baseDir.y = 0;
    baseDir.normalize();

    const count = CONFIG.SARCOPHAGUS_BEAM_BURST;
    const spread = 0.3;

    for (let i = 0; i < count; i++) {
      const angle = (i - (count - 1) / 2) * spread;
      const dir = baseDir.clone();
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const dx = dir.x * cos - dir.z * sin;
      const dz = dir.x * sin + dir.z * cos;
      dir.x = dx;
      dir.z = dz;
      dir.normalize();

      const beamMat = new THREE.MeshLambertMaterial({
        color: 0xff4422, emissive: 0xff2200, emissiveIntensity: 0.8, flatShading: true
      });
      const beamMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 2, 0.6, 0.08 * 2), beamMat);
      beamMesh.position.copy(origin);
      beamMesh.lookAt(origin.clone().add(dir));

      this.scene.add(beamMesh);
      this.beams.push({ mesh: beamMesh, dir, life: 3.0, hit: false });
    }
  }

  getAttackDamage(playerPos) {
    const dmg = this._beamDamageQueue;
    this._beamDamageQueue = 0;
    return dmg;
  }

  getHpRatio() {
    return Math.max(0, this.hp / this.maxHp);
  }

  remove() {
    for (const b of this.beams) this.scene.remove(b.mesh);
    this.beams.length = 0;
    if (this.mesh) this.scene.remove(this.mesh);
  }
}

/**
 * Pharaoh boss — Tutankhamun death-mask wearing mummy with gold armor over grey wraps.
 * Slow, heavy melee attacker. Used in dungeon level 3+.
 */
export class PharaohBoss {
  constructor(scene, position) {
    this.scene = scene;
    this.alive = true;
    this.active = false;
    this.name = 'PHARAOH KING';

    this.maxHp = CONFIG.PHARAOH_HP;
    this.hp = this.maxHp;
    this.damage = CONFIG.PHARAOH_DAMAGE;
    this.speed = CONFIG.PHARAOH_SPEED;
    this.attackSpeed = CONFIG.PHARAOH_ATTACK_SPEED;
    this.attackRange = CONFIG.PHARAOH_ATTACK_RANGE;
    this.aggroRange = CONFIG.PHARAOH_AGGRO_RANGE;
    this.gold = CONFIG.PHARAOH_GOLD;
    { const dm = CONFIG._diffMult; if (dm) { this.maxHp = Math.round(this.maxHp * dm.bossHp); this.hp = this.maxHp; this.damage *= dm.bossDmg; } }
    initBossBurn(this);

    this.state = 'idle';
    this.attackCooldown = 0;
    this.attackTimer = 0;
    this.hitDealt = false;
    this.summonTimer = CONFIG.PHARAOH_SUMMON_INTERVAL;
    this.currentAttack = 'swipe';
    this._walkCycle = 0;
    this._idleTime = 0;
    this._atkPhase = 0;
    this._atkTime = 0;
    this._moveBlend = 0;
    this._hitRecoil = 0;
    this._eyeGlow = 0;

    this.mesh = this._build();
    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
    scene.add(this.mesh);

    this.spawnPos = position.clone();
    this.onSummon = null;
  }

  _build() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'gold');

    // ── MATERIALS ──
    // Grey wraps (bandages)
    const wrap   = M(0x999999);
    const wrapDk = M(0x777777);
    const wrapLt = M(0xaaaaaa);
    const wrapV  = M(0x888888);
    // Gold armor
    const gold       = M(0xddaa22);
    const goldBright = M(0xffcc33);
    const goldDark   = M(0x997711);
    // Royal blue
    const blue     = M(0x2244aa);
    const blueDark = M(0x1a3388);
    // Accents
    const black    = M(0x111111);
    const red      = M(0xcc2222);
    const darkHand = M(0x666666);
    const eyeMat   = new THREE.MeshLambertMaterial({ color: 0x22ff44, emissive: 0x11dd33, emissiveIntensity: 0.9, flatShading: true });

    const s = 1.8; // larger than mummy (1.6)

    // ══════════════════════════════════════════
    //  HEAD — TUTANKHAMUN DEATH MASK
    // ══════════════════════════════════════════

    // ── Gold face ──
    const face = new THREE.Mesh(new THREE.BoxGeometry(0.25 * 1.5 * s, 0.25 * 1.5 * s, 0.25 * 1.5 * s), gold);
    face.position.y = 1.92 * s;
    g.add(face);
    // Forehead plate (slightly wider)
    const forehead = new THREE.Mesh(new THREE.BoxGeometry(0.25 * 2 * s, 0.12 * s, 0.25 * 2 * s), goldBright);
    forehead.position.y = 2.14 * s;
    g.add(forehead);
    // Chin
    const chin = new THREE.Mesh(new THREE.BoxGeometry(0.18 * 1.5 * s, 0.18 * 1.5 * s, 0.18 * 1.5 * s), gold);
    chin.position.y = 1.63 * s;
    g.add(chin);

    // ── Nemes headdress — blue & gold striped cloth ──
    // Top crown
    const nemesTop = new THREE.Mesh(new THREE.BoxGeometry(0.28 * 2 * s, 0.14 * s, 0.28 * 2 * s), blue);
    nemesTop.position.set(0, 2.28 * s, -0.02 * s);
    g.add(nemesTop);
    const nemesTopGold = new THREE.Mesh(new THREE.BoxGeometry(0.29 * 2 * s, 0.04, 0.29 * 2 * s), goldBright);
    nemesTopGold.position.set(0, 2.36 * s, -0.02 * s);
    g.add(nemesTopGold);

    // Nemes front stripes (alternating gold/blue bands across face)
    for (let i = 0; i < 7; i++) {
      const stripeMat = i % 2 === 0 ? goldBright : blue;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.25 * 2 * s, 0.03, 0.25 * 2 * s), stripeMat);
      stripe.position.set(0, (2.24 - i * 0.05) * s, 0.22 * s);
      g.add(stripe);
    }

    // Nemes side flaps (draping down past shoulders)
    const nemesFlapL = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 2 * s, 0.7 * s, 0.07 * 2 * s), blue);
    nemesFlapL.position.set(-0.32 * s, 1.72 * s, -0.04 * s);
    g.add(nemesFlapL);
    const nemesFlapR = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 2 * s, 0.7 * s, 0.07 * 2 * s), blue);
    nemesFlapR.position.set(0.32 * s, 1.72 * s, -0.04 * s);
    g.add(nemesFlapR);
    // Gold stripes on side flaps
    for (let i = 0; i < 6; i++) {
      const lStripe = new THREE.Mesh(new THREE.BoxGeometry(0.01 * 2, 0.06 * s, 0.01 * 2), goldBright);
      lStripe.position.set(-0.4 * s, (2.0 - i * 0.1) * s, -0.04 * s);
      g.add(lStripe);
      const rStripe = new THREE.Mesh(new THREE.BoxGeometry(0.01 * 2, 0.06 * s, 0.01 * 2), goldBright);
      rStripe.position.set(0.4 * s, (2.0 - i * 0.1) * s, -0.04 * s);
      g.add(rStripe);
    }

    // Nemes back tail
    const nemesBack = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.5 * s, 0.1 * 2 * s), blue);
    nemesBack.position.set(0, 1.85 * s, -0.26 * s);
    g.add(nemesBack);
    const nemesBackTip = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 1.4 * s, 0.15 * s, 0.07 * 1.4 * s), blueDark);
    nemesBackTip.position.set(0, 1.55 * s, -0.28 * s);
    g.add(nemesBackTip);
    // Gold bands on back tail
    for (let i = 0; i < 4; i++) {
      const bStripe = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.02, 0.11 * 2 * s), goldBright);
      bStripe.position.set(0, (2.02 - i * 0.1) * s, -0.2 * s);
      g.add(bStripe);
    }

    // ── Uraeus (cobra) on forehead ──
    const cobraBody = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 2 * s, 0.12 * s, 0.03 * 2 * s), goldBright);
    cobraBody.position.set(0, 2.32 * s, 0.2 * s);
    g.add(cobraBody);
    const cobraHead = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), goldBright);
    cobraHead.position.set(0, 2.4 * s, 0.22 * s);
    g.add(cobraHead);
    const cobraHood = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.06 * s, 0.06 * 2 * s), gold);
    cobraHood.position.set(0, 2.42 * s, 0.24 * s);
    g.add(cobraHood);
    const cobraEyes = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 1.5 * s, 0.015 * 1.5 * s, 0.015 * 1.5 * s), eyeMat);
    cobraEyes.position.set(0, 2.41 * s, 0.27 * s);
    g.add(cobraEyes);

    // ── Face features ──
    // Kohl eye outlines
    const kohlGeo = new THREE.BoxGeometry(0.07 * 2 * s, 0.02, 0.07 * 2 * s);
    const kohlL = new THREE.Mesh(kohlGeo, black);
    kohlL.position.set(-0.1 * s, 1.96 * s, 0.21 * s);
    g.add(kohlL);
    const kohlR = new THREE.Mesh(kohlGeo, black);
    kohlR.position.set(0.1 * s, 1.96 * s, 0.21 * s);
    g.add(kohlR);
    // Kohl tails (extending outward)
    const kohlTailL = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.2 * s, 0.02 * 1.2 * s, 0.02 * 1.2 * s), black);
    kohlTailL.position.set(-0.2 * s, 1.94 * s, 0.21 * s);
    g.add(kohlTailL);
    const kohlTailR = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.2 * s, 0.02 * 1.2 * s, 0.02 * 1.2 * s), black);
    kohlTailR.position.set(0.2 * s, 1.94 * s, 0.21 * s);
    g.add(kohlTailR);
    // Green glowing eyes
    const eyeGeo = new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s);
    this._eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    this._eyeL.position.set(-0.1 * s, 1.96 * s, 0.22 * s);
    g.add(this._eyeL);
    this._eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    this._eyeR.position.set(0.1 * s, 1.96 * s, 0.22 * s);
    g.add(this._eyeR);
    // Nose
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 1.4 * s, 0.1 * s, 0.03 * 1.4 * s), goldBright);
    nose.position.set(0, 1.86 * s, 0.22 * s);
    g.add(nose);
    // Mouth
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.04 * s, 0.06 * 2 * s), goldDark);
    mouth.position.set(0, 1.76 * s, 0.21 * s);
    mouth.rotation.z = Math.PI / 2;
    g.add(mouth);
    // False beard (long braided pharaoh beard)
    const beardTop = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 2 * s, 0.06 * s, 0.04 * 2 * s), gold);
    beardTop.position.set(0, 1.58 * s, 0.16 * s);
    g.add(beardTop);
    const beardMid = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 2 * s, 0.2 * s, 0.03 * 2 * s), goldDark);
    beardMid.position.set(0, 1.42 * s, 0.18 * s);
    g.add(beardMid);
    const beardTip = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.4 * s, 0.08 * s, 0.02 * 1.4 * s), gold);
    beardTip.position.set(0, 1.28 * s, 0.2 * s);
    g.add(beardTip);
    // Beard braid lines
    for (let i = 0; i < 3; i++) {
      const bLine = new THREE.Mesh(new THREE.BoxGeometry(0.035 * 2 * s, 0.02, 0.035 * 2 * s), goldBright);
      bLine.position.set(0, (1.52 - i * 0.06) * s, 0.22 * s);
      g.add(bLine);
    }

    // ══════════════════════════════════════════
    //  TORSO — GREY WRAPS + GOLD BREASTPLATE
    // ══════════════════════════════════════════

    // Grey wrap base
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.33 * 2 * s, 0.8 * s, 0.33 * 2 * s), wrap);
    torso.position.y = 1.18 * s;
    g.add(torso);
    // Wrap stripe details
    for (let i = 0; i < 8; i++) {
      const smat = i % 3 === 0 ? wrapDk : (i % 3 === 1 ? wrapLt : wrapV);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34 * 2 * s, 0.03, 0.34 * 2 * s), smat);
      stripe.position.y = (0.82 + i * 0.1) * s;
      g.add(stripe);
    }

    // ── Broad collar (Usekh) — spans neck to chest ──
    const collarOuter = new THREE.Mesh(new THREE.BoxGeometry(0.36 * 2 * s, 0.14 * s, 0.36 * 2 * s), blue);
    collarOuter.position.set(0, 1.52 * s, 0);
    g.add(collarOuter);
    const collarInner = new THREE.Mesh(new THREE.BoxGeometry(0.34 * 2 * s, 0.1 * s, 0.34 * 2 * s), goldBright);
    collarInner.position.set(0, 1.52 * s, 0);
    g.add(collarInner);
    // Collar color bands
    const collarRed = new THREE.Mesh(new THREE.BoxGeometry(0.35 * 2 * s, 0.03, 0.35 * 2 * s), red);
    collarRed.position.set(0, 1.48 * s, 0.21 * s);
    g.add(collarRed);
    const collarBlue = new THREE.Mesh(new THREE.BoxGeometry(0.35 * 2 * s, 0.03, 0.35 * 2 * s), blue);
    collarBlue.position.set(0, 1.56 * s, 0.21 * s);
    g.add(collarBlue);

    // ── Gold breastplate over wraps ──
    const breastplate = new THREE.Mesh(new THREE.BoxGeometry(0.29 * 2 * s, 0.5 * s, 0.29 * 2 * s), gold);
    breastplate.position.set(0, 1.2 * s, 0.19 * s);
    g.add(breastplate);
    // Breastplate trim edges
    const bpTrimTop = new THREE.Mesh(new THREE.BoxGeometry(0.3 * 2 * s, 0.04, 0.3 * 2 * s), goldBright);
    bpTrimTop.position.set(0, 1.46 * s, 0.19 * s);
    g.add(bpTrimTop);
    const bpTrimBot = new THREE.Mesh(new THREE.BoxGeometry(0.3 * 2 * s, 0.04, 0.3 * 2 * s), goldBright);
    bpTrimBot.position.set(0, 0.96 * s, 0.19 * s);
    g.add(bpTrimBot);
    const bpTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 2, 0.5 * s, 0.02 * 2), goldBright);
    bpTrimL.position.set(-0.3 * s, 1.2 * s, 0.19 * s);
    g.add(bpTrimL);
    const bpTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 2, 0.5 * s, 0.02 * 2), goldBright);
    bpTrimR.position.set(0.3 * s, 1.2 * s, 0.19 * s);
    g.add(bpTrimR);
    // Center ridge on breastplate
    const bpRidge = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 2, 0.4 * s, 0.02 * 2), goldDark);
    bpRidge.position.set(0, 1.2 * s, 0.2 * s);
    g.add(bpRidge);

    // Winged scarab on breastplate
    const scarabBody = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.4 * s, 0.04 * 1.4 * s, 0.04 * 1.4 * s), M(0x228844));
    scarabBody.position.set(0, 1.25 * s, 0.25 * s);
    g.add(scarabBody);
    const scarabWingL = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 2 * s, 0.04 * s, 0.07 * 2 * s), M(0x44aa66));
    scarabWingL.position.set(-0.1 * s, 1.25 * s, 0.25 * s);
    scarabWingL.rotation.z = Math.PI / 2;
    g.add(scarabWingL);
    const scarabWingR = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 2 * s, 0.04 * s, 0.07 * 2 * s), M(0x44aa66));
    scarabWingR.position.set(0.1 * s, 1.25 * s, 0.25 * s);
    scarabWingR.rotation.z = Math.PI / 2;
    g.add(scarabWingR);

    // Gold back plate
    const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.28 * 2 * s, 0.45 * s, 0.28 * 2 * s), goldDark);
    backplate.position.set(0, 1.2 * s, -0.2 * s);
    g.add(backplate);

    // ══════════════════════════════════════════
    //  ARMS — GREY WRAPS + GOLD PAULDRONS & BRACERS
    // ══════════════════════════════════════════

    // Left arm
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.48 * s, 1.32 * s, 0);
    // Wrap base
    const armWrapL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.65 * s, 0.11 * 2 * s), wrap);
    armWrapL.position.y = -0.24;
    this.leftArm.add(armWrapL);
    // Wrap stripes
    for (let i = 0; i < 4; i++) {
      const as = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.03, 0.12 * 2 * s), i % 2 === 0 ? wrapDk : wrapLt);
      as.position.y = -0.04 - i * 0.16;
      this.leftArm.add(as);
    }
    // Gold pauldron (shoulder disc)
    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 2 * s, 0.14 * s, 0.14 * 2 * s), gold);
    pauldronL.position.y = 0.06;
    this.leftArm.add(pauldronL);
    const pauldronTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.15 * 2 * s, 0.04, 0.15 * 2 * s), goldBright);
    pauldronTrimL.position.y = 0.14;
    this.leftArm.add(pauldronTrimL);
    // Gold bracer (forearm)
    const bracerL = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.16 * s, 0.12 * 2 * s), gold);
    bracerL.position.y = -0.42;
    this.leftArm.add(bracerL);
    const bracerBandL = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.03, 0.13 * 2 * s), goldBright);
    bracerBandL.position.y = -0.35;
    this.leftArm.add(bracerBandL);
    // Hand
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.09 * 1.5 * s, 0.09 * 1.5 * s, 0.09 * 1.5 * s), darkHand);
    handL.position.y = -0.58;
    this.leftArm.add(handL);
    this.leftArm.rotation.x = -0.7;
    g.add(this.leftArm);

    // Right arm
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.48 * s, 1.32 * s, 0);
    const armWrapR = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.65 * s, 0.11 * 2 * s), wrap);
    armWrapR.position.y = -0.24;
    this.rightArm.add(armWrapR);
    for (let i = 0; i < 4; i++) {
      const as = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.03, 0.12 * 2 * s), i % 2 === 0 ? wrapLt : wrapDk);
      as.position.y = -0.04 - i * 0.16;
      this.rightArm.add(as);
    }
    const pauldronR = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 2 * s, 0.14 * s, 0.14 * 2 * s), gold);
    pauldronR.position.y = 0.06;
    this.rightArm.add(pauldronR);
    const pauldronTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.15 * 2 * s, 0.04, 0.15 * 2 * s), goldBright);
    pauldronTrimR.position.y = 0.14;
    this.rightArm.add(pauldronTrimR);
    const bracerR = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.16 * s, 0.12 * 2 * s), gold);
    bracerR.position.y = -0.42;
    this.rightArm.add(bracerR);
    const bracerBandR = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.03, 0.13 * 2 * s), goldBright);
    bracerBandR.position.y = -0.35;
    this.rightArm.add(bracerBandR);
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.09 * 1.5 * s, 0.09 * 1.5 * s, 0.09 * 1.5 * s), darkHand);
    handR.position.y = -0.58;
    this.rightArm.add(handR);
    this.rightArm.rotation.x = -0.7;
    g.add(this.rightArm);

    // ══════════════════════════════════════════
    //  LEGS — GREY WRAPS + GOLD SHIN GUARDS
    // ══════════════════════════════════════════

    // Left leg
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.18 * s, 0.78 * s, 0);
    const legWrapL = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.65 * s, 0.12 * 2 * s), wrap);
    legWrapL.position.y = -0.26 * s;
    this.leftLeg.add(legWrapL);
    // Wrap stripes on leg
    for (let i = 0; i < 4; i++) {
      const ls = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.03, 0.13 * 2 * s), i % 2 === 0 ? wrapDk : wrapLt);
      ls.position.y = (-0.08 - i * 0.16) * s;
      this.leftLeg.add(ls);
    }
    // Gold shin guard (front plate)
    const shinL = new THREE.Mesh(new THREE.BoxGeometry(0.09 * 2 * s, 0.4 * s, 0.09 * 2 * s), gold);
    shinL.position.set(0, -0.3 * s, 0.12 * s);
    this.leftLeg.add(shinL);
    const shinTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.04, 0.1 * 2 * s), goldBright);
    shinTrimL.position.set(0, -0.12 * s, 0.12 * s);
    this.leftLeg.add(shinTrimL);
    // Gold knee cap
    const kneeL = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 1.5 * s, 0.07 * 1.5 * s, 0.07 * 1.5 * s), goldBright);
    kneeL.position.set(0, -0.06 * s, 0.12 * s);
    this.leftLeg.add(kneeL);
    // Foot — gold sandal
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 1.5 * s, 0.14 * 1.5 * s, 0.14 * 1.5 * s), goldDark);
    footL.position.set(0, -0.62 * s, 0.03 * s);
    this.leftLeg.add(footL);
    const footTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 2 * s, 0.03, 0.14 * 2 * s), gold);
    footTrimL.position.set(0, -0.58 * s, 0.03 * s);
    this.leftLeg.add(footTrimL);
    g.add(this.leftLeg);

    // Right leg
    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.18 * s, 0.78 * s, 0);
    const legWrapR = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.65 * s, 0.12 * 2 * s), wrap);
    legWrapR.position.y = -0.26 * s;
    this.rightLeg.add(legWrapR);
    for (let i = 0; i < 4; i++) {
      const ls = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.03, 0.13 * 2 * s), i % 2 === 0 ? wrapLt : wrapDk);
      ls.position.y = (-0.08 - i * 0.16) * s;
      this.rightLeg.add(ls);
    }
    const shinR = new THREE.Mesh(new THREE.BoxGeometry(0.09 * 2 * s, 0.4 * s, 0.09 * 2 * s), gold);
    shinR.position.set(0, -0.3 * s, 0.12 * s);
    this.rightLeg.add(shinR);
    const shinTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.04, 0.1 * 2 * s), goldBright);
    shinTrimR.position.set(0, -0.12 * s, 0.12 * s);
    this.rightLeg.add(shinTrimR);
    const kneeR = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 1.5 * s, 0.07 * 1.5 * s, 0.07 * 1.5 * s), goldBright);
    kneeR.position.set(0, -0.06 * s, 0.12 * s);
    this.rightLeg.add(kneeR);
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 1.5 * s, 0.14 * 1.5 * s, 0.14 * 1.5 * s), goldDark);
    footR.position.set(0, -0.62 * s, 0.03 * s);
    this.rightLeg.add(footR);
    const footTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 2 * s, 0.03, 0.14 * 2 * s), gold);
    footTrimR.position.set(0, -0.58 * s, 0.03 * s);
    this.rightLeg.add(footTrimR);
    g.add(this.rightLeg);

    // ── GOLD BELT / WAIST PLATE ──
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.34 * 2 * s, 0.1 * s, 0.34 * 2 * s), gold);
    belt.position.y = 0.82 * s;
    g.add(belt);
    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 1.4 * s, 0.06 * 1.4 * s, 0.06 * 1.4 * s), goldBright);
    beltBuckle.position.set(0, 0.82 * s, 0.22 * s);
    g.add(beltBuckle);
    // Decorative loincloth panel (gold with blue)
    const loincloth = new THREE.Mesh(new THREE.BoxGeometry(0.15 * 2 * s, 0.25 * s, 0.15 * 2 * s), blue);
    loincloth.position.set(0, 0.66 * s, 0.2 * s);
    g.add(loincloth);
    const loinGold = new THREE.Mesh(new THREE.BoxGeometry(0.16 * 2 * s, 0.04, 0.16 * 2 * s), goldBright);
    loinGold.position.set(0, 0.8 * s, 0.2 * s);
    g.add(loinGold);

    return g;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    this._hitRecoil = 0.3;

    const mats = [];
    this.mesh.traverse(c => {
      if (c.isMesh && c.material && !mats.includes(c.material)) mats.push(c.material);
    });
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(origColors[i])), 80);

    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }

  activate() {
    this.active = true;
    this.state = 'chase';
  }

  applyBurn(damage, interval, duration) { applyBossBurn(this, damage, interval, duration); }

  update(dt, playerPos) {
    if (!this.alive || !this.active) return;
    tickBossBurn(this, dt); if (!this.alive) return;

    const dist = this.mesh.position.distanceTo(playerPos);
    const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    dir.y = 0;
    const len = dir.length();
    if (len > 0.01) dir.divideScalar(len);

    // face player
    this.mesh.rotation.y = Math.atan2(dir.x, dir.z);

    // eye glow pulse
    this._eyeGlow += dt;
    const pulse = 0.6 + 0.4 * Math.sin(this._eyeGlow * 2.5);
    this._eyeL.material.emissiveIntensity = pulse;
    this._eyeR.material.emissiveIntensity = pulse;

    // summon timer — summons miniboss skeletons
    this.summonTimer -= dt;
    if (this.summonTimer <= 0 && this.state !== 'attack') {
      this.summonTimer = CONFIG.PHARAOH_SUMMON_INTERVAL;
      if (this.onSummon) {
        const offset = new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6);
        this.onSummon(this.mesh.position.clone().add(offset));
      }
    }

    switch (this.state) {
      case 'idle':
        if (dist < this.aggroRange) this.state = 'chase';
        break;

      case 'chase':
        if (dist < this.attackRange) {
          this.state = 'attack';
          this.hitDealt = false;
          this._atkPhase = 1;
          this._atkTime = 0;
          this.currentAttack = Math.random() < 0.5 ? 'swipe' : 'slam';
          break;
        }
        this.mesh.position.addScaledVector(dir, this.speed * dt);
        this.mesh.position.y = 0;
        break;

      case 'attack':
        this._atkTime += dt;
        this._updateAttackAnim();
        break;
    }

    // ── ANIMATION ──
    const REST_ARM = -0.7;
    const isMoving = this.state === 'chase';

    const targetBlend = isMoving ? 1 : 0;
    this._moveBlend += (targetBlend - this._moveBlend) * 3 * dt;
    const mb = this._moveBlend;

    // hit recoil
    if (this._hitRecoil > 0) {
      this._hitRecoil -= dt;
      const recoilAmt = Math.max(0, this._hitRecoil / 0.3);
      this.mesh.rotation.z = Math.sin(this._hitRecoil * 20) * 0.08 * recoilAmt;
    } else {
      this.mesh.rotation.z *= (1 - 5 * dt);
    }

    // walk cycle — slow heavy gait
    if (isMoving) {
      this._walkCycle += dt * 3; // slower than mummy (4)
    } else {
      this._walkCycle *= (1 - 2 * dt);
    }

    const t = Math.sin(this._walkCycle);
    const t2 = Math.sin(this._walkCycle * 2);

    // idle sway
    this._idleTime += dt * (1 - mb);
    const sway = Math.sin(this._idleTime * 0.8);
    const slowSway = Math.sin(this._idleTime * 0.4);

    // legs — heavier stride
    const legSwingL = t * 0.35 * mb;
    const legSwingR = -t * 0.35 * mb;
    this.leftLeg.rotation.x += (legSwingL - this.leftLeg.rotation.x) * 6 * dt;
    this.rightLeg.rotation.x += (legSwingR - this.rightLeg.rotation.x) * 6 * dt;

    // heavy stomp bob
    this.mesh.position.y = Math.max(0, -t2 * 0.08) * mb;

    // body sway
    const walkLean = t * 0.06 * mb + slowSway * 0.02 * (1 - mb);
    this.leftLeg.rotation.z = walkLean * 0.25;
    this.rightLeg.rotation.z = -walkLean * 0.25;

    // arms
    if (this.state !== 'attack') {
      const lArmTarget = REST_ARM - t * 0.2 * mb + sway * 0.04 * (1 - mb);
      const rArmTarget = REST_ARM + t * 0.18 * mb + sway * 0.03 * (1 - mb);
      this.leftArm.rotation.x += (lArmTarget - this.leftArm.rotation.x) * 5 * dt;
      this.rightArm.rotation.x += (rArmTarget - this.rightArm.rotation.x) * 5 * dt;
      this.leftArm.rotation.z = (0.06 + slowSway * 0.03) * (1 - mb) + walkLean;
      this.rightArm.rotation.z = -(0.06 + slowSway * 0.03) * (1 - mb) - walkLean;
    }
  }

  /** Multi-phase attack — heavier/slower than mummy */
  _updateAttackAnim() {
    const t = this._atkTime;
    const isSlam = this.currentAttack === 'slam';
    const REST = -0.7;

    // slower timings than mummy
    const WINDUP  = isSlam ? 0.45 : 0.35;
    const STRIKE  = isSlam ? 0.14 : 0.1;
    const FOLLOW  = isSlam ? 0.12 : 0.08;
    const RECOVER = isSlam ? 0.4  : 0.3;

    if (this._atkPhase === 1) {
      const p = Math.min(t / WINDUP, 1);
      const ease = p * p;
      if (isSlam) {
        this.rightArm.rotation.x = REST + (-2.6 - REST) * ease;
        this.leftArm.rotation.x = REST + (-2.4 - REST) * ease;
        this.rightArm.rotation.z = -0.2 * ease;
        this.leftArm.rotation.z = 0.2 * ease;
      } else {
        this.rightArm.rotation.x = REST + (-0.6 - REST) * ease;
        this.rightArm.rotation.z = -1.2 * ease;
        this.leftArm.rotation.x = REST + (-0.3 - REST) * ease;
      }
      if (t >= WINDUP) { this._atkPhase = 2; this._atkTime = 0; }

    } else if (this._atkPhase === 2) {
      const p = Math.min(t / STRIKE, 1);
      const ease = 1 - (1 - p) * (1 - p);
      if (isSlam) {
        this.rightArm.rotation.x = -2.6 + 3.2 * ease;
        this.leftArm.rotation.x = -2.4 + 3.0 * ease;
        this.rightArm.rotation.z = -0.2 * (1 - ease);
        this.leftArm.rotation.z = 0.2 * (1 - ease);
      } else {
        this.rightArm.rotation.x = -0.6 + 0.4 * ease;
        this.rightArm.rotation.z = -1.2 + 2.4 * ease;
        this.leftArm.rotation.x = -0.3 + (-0.3 - REST) * ease;
      }
      if (t >= STRIKE) { this._atkPhase = 3; this._atkTime = 0; }

    } else if (this._atkPhase === 3) {
      const p = Math.min(t / FOLLOW, 1);
      const ease = 1 - (1 - p) * (1 - p);
      if (isSlam) {
        this.rightArm.rotation.x = 0.6 + 0.15 * ease;
        this.leftArm.rotation.x = 0.6 + 0.1 * ease;
        this.rightArm.rotation.z = 0;
        this.leftArm.rotation.z = 0;
      } else {
        this.rightArm.rotation.x = -0.2 * (1 - ease);
        this.rightArm.rotation.z = 1.2 + 0.15 * ease;
        this.leftArm.rotation.x += (REST - this.leftArm.rotation.x) * ease;
      }
      if (t >= FOLLOW) { this._atkPhase = 4; this._atkTime = 0; }

    } else if (this._atkPhase === 4) {
      const p = Math.min(t / RECOVER, 1);
      const ease = p * (2 - p);
      if (isSlam) {
        this.rightArm.rotation.x = 0.75 + (REST - 0.75) * ease;
        this.leftArm.rotation.x = 0.7 + (REST - 0.7) * ease;
      } else {
        this.rightArm.rotation.x += (REST - this.rightArm.rotation.x) * ease;
        this.rightArm.rotation.z = 1.35 * (1 - ease);
        this.leftArm.rotation.x += (REST - this.leftArm.rotation.x) * ease;
      }
      if (t >= RECOVER) {
        this._atkPhase = 0;
        this.rightArm.rotation.x = REST;
        this.rightArm.rotation.z = 0;
        this.leftArm.rotation.x = REST;
        this.leftArm.rotation.z = 0;
        this.state = 'chase';
      }
    }
  }

  getAttackDamage(playerPos) {
    if (!this.alive || this.state !== 'attack' || this._atkPhase !== 2 || this.hitDealt) return 0;
    const dist = this.mesh.position.distanceTo(playerPos);
    const range = this.currentAttack === 'slam' ? this.attackRange + 2.0 : this.attackRange + 0.5;
    if (dist < range) {
      this.hitDealt = true;
      return this.currentAttack === 'slam' ? this.damage * 1.5 : this.damage;
    }
    return 0;
  }

  getHpRatio() {
    return Math.max(0, this.hp / this.maxHp);
  }

  remove() {
    if (this.mesh) this.scene.remove(this.mesh);
  }
}

/**
 * Broken Pharaoh boss — half-masked Tutankhamun for dungeon level 4.
 * LEFT side: gold death-mask with nemes, kohl, green eye.
 * RIGHT side: exposed grey wraps, glowing red undead eye, ragged bandages.
 * Very fast melee attacker — rapid alternating swipes, no slam.
 */
export class BrokenPharaohBoss {
  constructor(scene, position) {
    this.scene = scene;
    this.alive = true;
    this.active = false;
    this.name = 'BROKEN PHARAOH';

    this.maxHp = CONFIG.BROKEN_PHARAOH_HP;
    this.hp = this.maxHp;
    this.damage = CONFIG.BROKEN_PHARAOH_DAMAGE;
    this.speed = CONFIG.BROKEN_PHARAOH_SPEED;
    this.attackRange = CONFIG.BROKEN_PHARAOH_ATTACK_RANGE;
    this.aggroRange = CONFIG.BROKEN_PHARAOH_AGGRO_RANGE;
    this.gold = CONFIG.BROKEN_PHARAOH_GOLD;
    { const dm = CONFIG._diffMult; if (dm) { this.maxHp = Math.round(this.maxHp * dm.bossHp); this.hp = this.maxHp; this.damage *= dm.bossDmg; } }
    initBossBurn(this);

    this.state = 'idle';
    this.attackCooldown = 0;
    this.attackTimer = 0;
    this.hitDealt = false;
    this.currentAttack = 'swipe'; // only swipes, no slam
    this._walkCycle = 0;
    this._idleTime = 0;
    this._atkPhase = 0;   // 0=none 1=windup 2=strike 3=follow 4=recover
    this._atkTime = 0;
    this._moveBlend = 0;
    this._hitRecoil = 0;
    this._eyeGlow = 0;
    this._swipeArm = 0; // alternates 0 (right) / 1 (left) for visual variety

    this.mesh = this._build();
    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
    scene.add(this.mesh);

    this.spawnPos = position.clone();
  }

  _build() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'bone');

    // ── MATERIALS ──
    // Grey wraps (bandages)
    const wrap   = M(0x999999);
    const wrapDk = M(0x777777);
    const wrapLt = M(0xaaaaaa);
    const wrapV  = M(0x888888);
    // Gold (left side only)
    const gold       = M(0xddaa22);
    const goldBright = M(0xffcc33);
    const goldDark   = M(0x997711);
    // Royal blue (left side nemes)
    const blue     = M(0x2244aa);
    const blueDark = M(0x1a3388);
    // Accents
    const black    = M(0x111111);
    const darkHand = M(0x666666);
    // Exposed flesh / bone on right side
    const bone     = M(0x554433);
    const boneLt   = M(0x665544);
    // Left eye — green glow (from mask)
    const eyeMatGreen = new THREE.MeshLambertMaterial({ color: 0x22ff44, emissive: 0x11dd33, emissiveIntensity: 0.9, flatShading: true });
    // Right eye — red glow (exposed undead eye)
    const eyeMatRed = new THREE.MeshLambertMaterial({ color: 0xff2222, emissive: 0xdd1111, emissiveIntensity: 0.9, flatShading: true });

    const s = 1.7; // between mummy (1.6) and pharaoh (1.8)

    // ══════════════════════════════════════════
    //  HEAD — HALF MASK (left gold, right exposed wraps)
    // ══════════════════════════════════════════

    // ── Right half base: exposed wraps ──
    const wrapFaceR = new THREE.Mesh(new THREE.BoxGeometry(0.2 * 1.5 * s, 0.2 * 1.5 * s, 0.2 * 1.5 * s), wrap);
    wrapFaceR.position.set(0.12 * s, 1.92 * s, 0);
    g.add(wrapFaceR);
    // Dark patches showing through wraps on right side
    const patchR1 = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 1.2 * s, 0.06 * 1.2 * s, 0.06 * 1.2 * s), bone);
    patchR1.position.set(0.15 * s, 2.0 * s, 0.21 * s);
    g.add(patchR1);
    const patchR2 = new THREE.Mesh(new THREE.BoxGeometry(0.05 * 1.2 * s, 0.05 * 1.2 * s, 0.05 * 1.2 * s), boneLt);
    patchR2.position.set(0.08 * s, 1.82 * s, 0.21 * s);
    g.add(patchR2);
    // Wrap strip details on right face
    for (let i = 0; i < 5; i++) {
      const smat = i % 2 === 0 ? wrapDk : wrapV;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.03, 0.13 * 2 * s), smat);
      strip.position.set(0.12 * s, (1.72 + i * 0.1) * s, 0);
      g.add(strip);
    }
    // Right forehead — wraps
    const foreheadR = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.12 * s, 0.13 * 2 * s), wrapDk);
    foreheadR.position.set(0.12 * s, 2.14 * s, 0);
    g.add(foreheadR);

    // ── Left half: Gold face (mask) ──
    const faceL = new THREE.Mesh(new THREE.BoxGeometry(0.2 * 1.5 * s, 0.2 * 1.5 * s, 0.2 * 1.5 * s), gold);
    faceL.position.set(-0.12 * s, 1.92 * s, 0);
    g.add(faceL);
    // Left forehead plate
    const foreheadL = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.12 * s, 0.13 * 2 * s), goldBright);
    foreheadL.position.set(-0.12 * s, 2.14 * s, 0);
    g.add(foreheadL);
    // Left chin (half)
    const chinL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 1.5 * s, 0.1 * 1.5 * s, 0.1 * 1.5 * s), gold);
    chinL.position.set(-0.08 * s, 1.63 * s, 0);
    g.add(chinL);
    // Right chin — wraps
    const chinR = new THREE.Mesh(new THREE.BoxGeometry(0.09 * 1.5 * s, 0.09 * 1.5 * s, 0.09 * 1.5 * s), wrapDk);
    chinR.position.set(0.1 * s, 1.63 * s, 0);
    g.add(chinR);

    // ── Nemes headdress — LEFT side only ──
    // Half-crown on left
    const nemesTopL = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 2 * s, 0.14 * s, 0.14 * 2 * s), blue);
    nemesTopL.position.set(-0.14 * s, 2.28 * s, -0.02 * s);
    g.add(nemesTopL);
    const nemesTopGoldL = new THREE.Mesh(new THREE.BoxGeometry(0.145 * 2 * s, 0.04, 0.145 * 2 * s), goldBright);
    nemesTopGoldL.position.set(-0.14 * s, 2.36 * s, -0.02 * s);
    g.add(nemesTopGoldL);

    // Nemes front stripes (left half only)
    for (let i = 0; i < 7; i++) {
      const stripeMat = i % 2 === 0 ? goldBright : blue;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.125 * 2 * s, 0.03, 0.125 * 2 * s), stripeMat);
      stripe.position.set(-0.12 * s, (2.24 - i * 0.05) * s, 0.22 * s);
      g.add(stripe);
    }

    // Left side flap (nemes drape)
    const nemesFlapL = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 2 * s, 0.7 * s, 0.07 * 2 * s), blue);
    nemesFlapL.position.set(-0.32 * s, 1.72 * s, -0.04 * s);
    g.add(nemesFlapL);
    // Gold stripes on left flap
    for (let i = 0; i < 6; i++) {
      const lStripe = new THREE.Mesh(new THREE.BoxGeometry(0.01 * 2, 0.06 * s, 0.01 * 2), goldBright);
      lStripe.position.set(-0.4 * s, (2.0 - i * 0.1) * s, -0.04 * s);
      g.add(lStripe);
    }

    // Right side — ragged wraps hanging down instead of nemes
    const raggedR1 = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.55 * s, 0.06 * 2 * s), wrapDk);
    raggedR1.position.set(0.3 * s, 1.78 * s, -0.04 * s);
    g.add(raggedR1);
    const raggedR2 = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 2 * s, 0.35 * s, 0.04 * 2 * s), wrapV);
    raggedR2.position.set(0.36 * s, 1.6 * s, 0.02 * s);
    g.add(raggedR2);
    // Exposed bone patch where nemes is missing
    const raggedBone = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 1.2 * s, 0.06 * 1.2 * s, 0.06 * 1.2 * s), bone);
    raggedBone.position.set(0.28 * s, 2.05 * s, -0.08 * s);
    g.add(raggedBone);

    // Nemes back tail — partial, left side
    const nemesBack = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 2 * s, 0.4 * s, 0.07 * 2 * s), blue);
    nemesBack.position.set(-0.04 * s, 1.85 * s, -0.26 * s);
    g.add(nemesBack);
    const nemesBackTip = new THREE.Mesh(new THREE.BoxGeometry(0.05 * 1.4 * s, 0.12 * s, 0.05 * 1.4 * s), blueDark);
    nemesBackTip.position.set(-0.04 * s, 1.6 * s, -0.28 * s);
    g.add(nemesBackTip);
    // Gold bands on back tail
    for (let i = 0; i < 3; i++) {
      const bStripe = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 2 * s, 0.02, 0.08 * 2 * s), goldBright);
      bStripe.position.set(-0.04 * s, (2.0 - i * 0.1) * s, -0.2 * s);
      g.add(bStripe);
    }

    // ── Uraeus (cobra) slightly offset to left ──
    const cobraBody = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 2 * s, 0.12 * s, 0.03 * 2 * s), goldBright);
    cobraBody.position.set(-0.04 * s, 2.32 * s, 0.2 * s);
    g.add(cobraBody);
    const cobraHead = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), goldBright);
    cobraHead.position.set(-0.04 * s, 2.4 * s, 0.22 * s);
    g.add(cobraHead);
    const cobraHood = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.06 * s, 0.06 * 2 * s), gold);
    cobraHood.position.set(-0.04 * s, 2.42 * s, 0.24 * s);
    g.add(cobraHood);
    const cobraEyes = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 1.5 * s, 0.015 * 1.5 * s, 0.015 * 1.5 * s), eyeMatGreen);
    cobraEyes.position.set(-0.04 * s, 2.41 * s, 0.27 * s);
    g.add(cobraEyes);

    // ── Face features ──
    // Left eye: kohl outline + green glowing eye (mask side)
    const kohlL = new THREE.Mesh(new THREE.BoxGeometry(0.07 * 2 * s, 0.02, 0.07 * 2 * s), black);
    kohlL.position.set(-0.1 * s, 1.96 * s, 0.21 * s);
    g.add(kohlL);
    const kohlTailL = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.2 * s, 0.02 * 1.2 * s, 0.02 * 1.2 * s), black);
    kohlTailL.position.set(-0.2 * s, 1.94 * s, 0.21 * s);
    g.add(kohlTailL);
    this._eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), eyeMatGreen);
    this._eyeL.position.set(-0.1 * s, 1.96 * s, 0.22 * s);
    g.add(this._eyeL);

    // Right eye: exposed red glowing undead eye (no kohl — just the eye in wraps)
    const eyeSocketR = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.02, 0.06 * 2 * s), bone);
    eyeSocketR.position.set(0.1 * s, 1.96 * s, 0.21 * s);
    g.add(eyeSocketR);
    this._eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), eyeMatRed);
    this._eyeR.position.set(0.1 * s, 1.96 * s, 0.22 * s);
    g.add(this._eyeR);

    // Half nose — gold on left
    const noseL = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.4 * s, 0.1 * s, 0.02 * 1.4 * s), goldBright);
    noseL.position.set(-0.01 * s, 1.86 * s, 0.22 * s);
    g.add(noseL);
    // Half nose — wraps on right (broken off)
    const noseR = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.2 * s, 0.02 * 1.2 * s, 0.02 * 1.2 * s), wrapDk);
    noseR.position.set(0.03 * s, 1.84 * s, 0.22 * s);
    g.add(noseR);

    // Mouth — split: gold left, wrap right
    const mouthL = new THREE.Mesh(new THREE.BoxGeometry(0.035 * 2 * s, 0.04 * s, 0.035 * 2 * s), goldDark);
    mouthL.position.set(-0.04 * s, 1.76 * s, 0.21 * s);
    mouthL.rotation.z = Math.PI / 2;
    g.add(mouthL);
    const mouthR = new THREE.Mesh(new THREE.BoxGeometry(0.035 * 2 * s, 0.04 * s, 0.035 * 2 * s), wrapV);
    mouthR.position.set(0.04 * s, 1.76 * s, 0.21 * s);
    mouthR.rotation.z = Math.PI / 2;
    g.add(mouthR);

    // ══════════════════════════════════════════
    //  TORSO — GREY WRAPS + HALF GOLD ARMOR (LEFT ONLY)
    // ══════════════════════════════════════════

    // Grey wrap base
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.33 * 2 * s, 0.8 * s, 0.33 * 2 * s), wrap);
    torso.position.y = 1.18 * s;
    g.add(torso);
    // Wrap stripe details
    for (let i = 0; i < 8; i++) {
      const smat = i % 3 === 0 ? wrapDk : (i % 3 === 1 ? wrapLt : wrapV);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34 * 2 * s, 0.03, 0.34 * 2 * s), smat);
      stripe.position.y = (0.82 + i * 0.1) * s;
      g.add(stripe);
    }

    // Half breastplate (left side only)
    const halfBreast = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 2 * s, 0.5 * s, 0.14 * 2 * s), gold);
    halfBreast.position.set(-0.14 * s, 1.2 * s, 0.19 * s);
    g.add(halfBreast);
    const halfBreastTrim = new THREE.Mesh(new THREE.BoxGeometry(0.15 * 2 * s, 0.04, 0.15 * 2 * s), goldBright);
    halfBreastTrim.position.set(-0.14 * s, 1.46 * s, 0.19 * s);
    g.add(halfBreastTrim);
    const halfBreastBot = new THREE.Mesh(new THREE.BoxGeometry(0.15 * 2 * s, 0.04, 0.15 * 2 * s), goldBright);
    halfBreastBot.position.set(-0.14 * s, 0.96 * s, 0.19 * s);
    g.add(halfBreastBot);
    // Left edge trim
    const halfBreastEdge = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 2, 0.5 * s, 0.02 * 2), goldBright);
    halfBreastEdge.position.set(-0.29 * s, 1.2 * s, 0.19 * s);
    g.add(halfBreastEdge);
    // Jagged center edge (broken breastplate)
    const jaggedEdge = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.4 * s, 0.3 * s, 0.04 * 1.4 * s), goldDark);
    jaggedEdge.position.set(0.01 * s, 1.2 * s, 0.2 * s);
    g.add(jaggedEdge);

    // Left pauldron (shoulder armor, left only)
    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.1 * s, 0.1 * 2 * s), gold);
    pauldronL.position.set(-0.38 * s, 1.52 * s, 0);
    g.add(pauldronL);
    const pauldronTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.04, 0.11 * 2 * s), goldBright);
    pauldronTrimL.position.set(-0.38 * s, 1.58 * s, 0);
    g.add(pauldronTrimL);

    // Half belt — gold on left, wraps on right
    const beltL = new THREE.Mesh(new THREE.BoxGeometry(0.17 * 2 * s, 0.1 * s, 0.17 * 2 * s), gold);
    beltL.position.set(-0.17 * s, 0.82 * s, 0);
    g.add(beltL);
    const beltR = new THREE.Mesh(new THREE.BoxGeometry(0.17 * 2 * s, 0.1 * s, 0.17 * 2 * s), wrapDk);
    beltR.position.set(0.17 * s, 0.82 * s, 0);
    g.add(beltR);

    // ══════════════════════════════════════════
    //  ARMS — GREY WRAPS, GOLD BRACER ON LEFT ONLY
    // ══════════════════════════════════════════

    // Left arm (gold bracer remnant)
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.48 * s, 1.32 * s, 0);
    const armWrapL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.65 * s, 0.11 * 2 * s), wrap);
    armWrapL.position.y = -0.24;
    this.leftArm.add(armWrapL);
    for (let i = 0; i < 4; i++) {
      const as = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.03, 0.12 * 2 * s), i % 2 === 0 ? wrapDk : wrapLt);
      as.position.y = -0.04 - i * 0.16;
      this.leftArm.add(as);
    }
    // Gold bracer remnant on left forearm
    const bracerL = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.16 * s, 0.12 * 2 * s), gold);
    bracerL.position.y = -0.42;
    this.leftArm.add(bracerL);
    const bracerBandL = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.03, 0.13 * 2 * s), goldBright);
    bracerBandL.position.y = -0.35;
    this.leftArm.add(bracerBandL);
    // Left hand
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.09 * 1.5 * s, 0.09 * 1.5 * s, 0.09 * 1.5 * s), darkHand);
    handL.position.y = -0.58;
    this.leftArm.add(handL);
    this.leftArm.rotation.x = -0.7;
    g.add(this.leftArm);

    // Right arm (bare wraps, no gold)
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.48 * s, 1.32 * s, 0);
    const armWrapR = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.65 * s, 0.11 * 2 * s), wrap);
    armWrapR.position.y = -0.24;
    this.rightArm.add(armWrapR);
    for (let i = 0; i < 4; i++) {
      const as = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.03, 0.12 * 2 * s), i % 2 === 0 ? wrapLt : wrapDk);
      as.position.y = -0.04 - i * 0.16;
      this.rightArm.add(as);
    }
    // No bracer on right — just wraps
    const wrapForearmR = new THREE.Mesh(new THREE.BoxGeometry(0.115 * 2 * s, 0.14 * s, 0.115 * 2 * s), wrapV);
    wrapForearmR.position.y = -0.42;
    this.rightArm.add(wrapForearmR);
    // Right hand
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.09 * 1.5 * s, 0.09 * 1.5 * s, 0.09 * 1.5 * s), darkHand);
    handR.position.y = -0.58;
    this.rightArm.add(handR);
    this.rightArm.rotation.x = -0.7;
    g.add(this.rightArm);

    // ══════════════════════════════════════════
    //  LEGS — GREY WRAPS, GOLD SHIN GUARD ON LEFT ONLY
    // ══════════════════════════════════════════

    // Left leg (with gold shin guard remnant)
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.18 * s, 0.78 * s, 0);
    const legWrapL = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.65 * s, 0.12 * 2 * s), wrap);
    legWrapL.position.y = -0.26 * s;
    this.leftLeg.add(legWrapL);
    for (let i = 0; i < 4; i++) {
      const ls = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.03, 0.13 * 2 * s), i % 2 === 0 ? wrapDk : wrapLt);
      ls.position.y = (-0.08 - i * 0.16) * s;
      this.leftLeg.add(ls);
    }
    // Gold shin guard on left
    const shinL = new THREE.Mesh(new THREE.BoxGeometry(0.09 * 2 * s, 0.4 * s, 0.09 * 2 * s), gold);
    shinL.position.set(0, -0.3 * s, 0.12 * s);
    this.leftLeg.add(shinL);
    const shinTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.04, 0.1 * 2 * s), goldBright);
    shinTrimL.position.set(0, -0.12 * s, 0.12 * s);
    this.leftLeg.add(shinTrimL);
    // Foot
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 1.5 * s, 0.13 * 1.5 * s, 0.13 * 1.5 * s), wrapDk);
    footL.position.set(0, -0.62 * s, 0.03 * s);
    this.leftLeg.add(footL);
    g.add(this.leftLeg);

    // Right leg (wraps only, no gold)
    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.18 * s, 0.78 * s, 0);
    const legWrapR = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.65 * s, 0.12 * 2 * s), wrap);
    legWrapR.position.y = -0.26 * s;
    this.rightLeg.add(legWrapR);
    for (let i = 0; i < 4; i++) {
      const ls = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 2 * s, 0.03, 0.13 * 2 * s), i % 2 === 0 ? wrapLt : wrapDk);
      ls.position.y = (-0.08 - i * 0.16) * s;
      this.rightLeg.add(ls);
    }
    // No shin guard on right
    // Foot
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 1.5 * s, 0.13 * 1.5 * s, 0.13 * 1.5 * s), wrapDk);
    footR.position.set(0, -0.62 * s, 0.03 * s);
    this.rightLeg.add(footR);
    g.add(this.rightLeg);

    return g;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    this._hitRecoil = 0.3;

    const mats = [];
    this.mesh.traverse(c => {
      if (c.isMesh && c.material && !mats.includes(c.material)) mats.push(c.material);
    });
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(origColors[i])), 80);

    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }

  activate() {
    this.active = true;
    this.state = 'chase';
  }

  applyBurn(damage, interval, duration) { applyBossBurn(this, damage, interval, duration); }

  update(dt, playerPos) {
    if (!this.alive || !this.active) return;
    tickBossBurn(this, dt); if (!this.alive) return;

    const dist = this.mesh.position.distanceTo(playerPos);
    const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    dir.y = 0;
    const len = dir.length();
    if (len > 0.01) dir.divideScalar(len);

    // face player
    this.mesh.rotation.y = Math.atan2(dir.x, dir.z);

    // eye glow pulse — asymmetric: green left, red right
    this._eyeGlow += dt;
    const pulseG = 0.6 + 0.4 * Math.sin(this._eyeGlow * 2.5);
    const pulseR = 0.5 + 0.5 * Math.sin(this._eyeGlow * 4.0); // faster red pulse
    this._eyeL.material.emissiveIntensity = pulseG;
    this._eyeR.material.emissiveIntensity = pulseR;

    switch (this.state) {
      case 'idle':
        if (dist < this.aggroRange) this.state = 'chase';
        break;

      case 'chase':
        if (dist < this.attackRange) {
          this.state = 'attack';
          this.hitDealt = false;
          this._atkPhase = 1;
          this._atkTime = 0;
          this.currentAttack = 'swipe'; // always swipe
          this._swipeArm = 1 - this._swipeArm; // alternate arms
          break;
        }
        this.mesh.position.addScaledVector(dir, this.speed * dt);
        this.mesh.position.y = 0;
        break;

      case 'attack':
        this._atkTime += dt;
        this._updateAttackAnim();
        break;
    }

    // ── ANIMATION ──
    const REST_ARM = -0.7;
    const isMoving = this.state === 'chase';

    const targetBlend = isMoving ? 1 : 0;
    this._moveBlend += (targetBlend - this._moveBlend) * 3 * dt;
    const mb = this._moveBlend;

    // hit recoil
    if (this._hitRecoil > 0) {
      this._hitRecoil -= dt;
      const recoilAmt = Math.max(0, this._hitRecoil / 0.3);
      this.mesh.rotation.z = Math.sin(this._hitRecoil * 20) * 0.08 * recoilAmt;
    } else {
      this.mesh.rotation.z *= (1 - 5 * dt);
    }

    // walk cycle — fast gait
    if (isMoving) {
      this._walkCycle += dt * 5; // faster than pharaoh (3)
    } else {
      this._walkCycle *= (1 - 2 * dt);
    }

    const t = Math.sin(this._walkCycle);
    const t2 = Math.sin(this._walkCycle * 2);

    // idle sway
    this._idleTime += dt * (1 - mb);
    const sway = Math.sin(this._idleTime * 0.8);
    const slowSway = Math.sin(this._idleTime * 0.4);

    // legs — quick stride
    const legSwingL = t * 0.35 * mb;
    const legSwingR = -t * 0.35 * mb;
    this.leftLeg.rotation.x += (legSwingL - this.leftLeg.rotation.x) * 6 * dt;
    this.rightLeg.rotation.x += (legSwingR - this.rightLeg.rotation.x) * 6 * dt;

    // bob
    this.mesh.position.y = Math.max(0, -t2 * 0.06) * mb;

    // body sway
    const walkLean = t * 0.06 * mb + slowSway * 0.02 * (1 - mb);
    this.leftLeg.rotation.z = walkLean * 0.25;
    this.rightLeg.rotation.z = -walkLean * 0.25;

    // arms (when not attacking)
    if (this.state !== 'attack') {
      const lArmTarget = REST_ARM - t * 0.2 * mb + sway * 0.04 * (1 - mb);
      const rArmTarget = REST_ARM + t * 0.18 * mb + sway * 0.03 * (1 - mb);
      this.leftArm.rotation.x += (lArmTarget - this.leftArm.rotation.x) * 5 * dt;
      this.rightArm.rotation.x += (rArmTarget - this.rightArm.rotation.x) * 5 * dt;
      this.leftArm.rotation.z = (0.06 + slowSway * 0.03) * (1 - mb) + walkLean;
      this.rightArm.rotation.z = -(0.06 + slowSway * 0.03) * (1 - mb) - walkLean;
    }
  }

  /** Very fast multi-phase swipe attack — alternates arms */
  _updateAttackAnim() {
    const t = this._atkTime;
    const REST = -0.7;
    const useLeft = this._swipeArm === 1; // alternate which arm swipes

    // Very fast timings for ~2 hits/sec
    const WINDUP  = 0.1;
    const STRIKE  = 0.05;
    const FOLLOW  = 0.04;
    const RECOVER = 0.1;

    // Aliases for the active/passive arm
    const atkArm  = useLeft ? this.leftArm : this.rightArm;
    const offArm  = useLeft ? this.rightArm : this.leftArm;
    const zSign   = useLeft ? 1 : -1; // swing direction

    if (this._atkPhase === 1) {
      const p = Math.min(t / WINDUP, 1);
      const ease = p * p;
      atkArm.rotation.x = REST + (-0.6 - REST) * ease;
      atkArm.rotation.z = -1.2 * zSign * ease;
      offArm.rotation.x = REST + (-0.3 - REST) * ease;
      if (t >= WINDUP) { this._atkPhase = 2; this._atkTime = 0; }

    } else if (this._atkPhase === 2) {
      const p = Math.min(t / STRIKE, 1);
      const ease = 1 - (1 - p) * (1 - p);
      atkArm.rotation.x = -0.6 + 0.4 * ease;
      atkArm.rotation.z = -1.2 * zSign + 2.4 * zSign * ease;
      offArm.rotation.x = -0.3 + (-0.3 - REST) * ease;
      if (t >= STRIKE) { this._atkPhase = 3; this._atkTime = 0; }

    } else if (this._atkPhase === 3) {
      const p = Math.min(t / FOLLOW, 1);
      const ease = 1 - (1 - p) * (1 - p);
      atkArm.rotation.x = -0.2 * (1 - ease);
      atkArm.rotation.z = 1.2 * zSign + 0.15 * zSign * ease;
      offArm.rotation.x += (REST - offArm.rotation.x) * ease;
      if (t >= FOLLOW) { this._atkPhase = 4; this._atkTime = 0; }

    } else if (this._atkPhase === 4) {
      const p = Math.min(t / RECOVER, 1);
      const ease = p * (2 - p);
      atkArm.rotation.x += (REST - atkArm.rotation.x) * ease;
      atkArm.rotation.z = 1.35 * zSign * (1 - ease);
      offArm.rotation.x += (REST - offArm.rotation.x) * ease;
      if (t >= RECOVER) {
        this._atkPhase = 0;
        this.rightArm.rotation.x = REST;
        this.rightArm.rotation.z = 0;
        this.leftArm.rotation.x = REST;
        this.leftArm.rotation.z = 0;
        this.state = 'chase';
      }
    }
  }

  getAttackDamage(playerPos) {
    if (!this.alive || this.state !== 'attack' || this._atkPhase !== 2 || this.hitDealt) return 0;
    const dist = this.mesh.position.distanceTo(playerPos);
    if (dist < this.attackRange + 0.5) {
      this.hitDealt = true;
      return this.damage;
    }
    return 0;
  }

  getHpRatio() {
    return Math.max(0, this.hp / this.maxHp);
  }

  remove() {
    if (this.mesh) this.scene.remove(this.mesh);
  }
}

// ══════════════════════════════════════════════════════════════
//  DUNGEON 5 — SOBEK ENCOUNTER
// ══════════════════════════════════════════════════════════════

/**
 * CrocodileEnemy — gold-chained crocodile that charges like a bull.
 * States: idle → charging (4s wind-up) → rushing → recovering → charging …
 */
export class CrocodileEnemy {
  constructor(scene, position) {
    this.scene = scene;

    this.hp = CONFIG.SOBEK_CROC_HP;
    this.maxHp = CONFIG.SOBEK_CROC_HP;
    this.damage = CONFIG.SOBEK_CROC_DAMAGE;
    { const dm = CONFIG._diffMult; if (dm) { this.maxHp = Math.round(this.maxHp * dm.bossHp); this.hp = this.maxHp; this.damage *= dm.bossDmg; } }
    initBossBurn(this);
    this.rushSpeed = CONFIG.SOBEK_CROC_RUSH_SPEED;
    this.chargeTime = CONFIG.SOBEK_CROC_CHARGE_TIME;
    this.rushDuration = CONFIG.SOBEK_CROC_RUSH_DURATION;
    this.alive = true;
    this.state = 'idle'; // idle | stalking | charging | rushing | recovering
    this.stateTimer = 0;
    this.walkSpeed = 3.5;
    this.rushDir = new THREE.Vector3();
    this.hitDealt = false;
    this._chargeGlow = 0;
    this._tailPhase = 0;
    this._isAlly = false;       // set true for player-summoned crocs
    this._biteCooldown = 0;     // melee bite cooldown for ally mode
    this._biteAnimTime = 0;     // bite animation timer

    this.mesh = this._build();
    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
    scene.add(this.mesh);
  }

  _build() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'scales');
    const s = 2.0;

    // ── MATERIALS ──
    const green     = M(0x2a5a2a);
    const greenDk   = M(0x1a3a1a);
    const greenSpine= M(0x1a4a1a);
    const gold      = M(0xddaa22);
    const goldBright= M(0xffcc33);
    const white     = M(0xeeeeee);
    const eyeMat    = new THREE.MeshLambertMaterial({ color: 0xffee00, emissive: 0xffee00, emissiveIntensity: 0.7, flatShading: true });
    const nostrilMat= M(0x0a2a0a);

    // ══════════════════════════════════════════
    //  BODY — elongated low-poly cylinder
    // ══════════════════════════════════════════
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22 * 2 * s, 1.4 * s, 0.22 * 2 * s), green);
    body.position.set(0, 0.25 * s, 0);
    body.rotation.x = Math.PI / 2;
    g.add(body);

    // Belly (slightly darker, underneath)
    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.2 * 2 * s, 1.3 * s, 0.2 * 2 * s), greenDk);
    belly.position.set(0, 0.1 * s, 0);
    belly.rotation.x = Math.PI / 2;
    g.add(belly);

    // ── Spiny ridges along back ──
    for (let i = 0; i < 8; i++) {
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.4 * s, 0.1 * s, 0.04 * 1.4 * s), greenSpine);
      spine.position.set(0, 0.44 * s, -0.5 * s + i * 0.15 * s);
      g.add(spine);
    }

    // ══════════════════════════════════════════
    //  HEAD — wider front with long snout
    // ══════════════════════════════════════════
    // Skull / cranium
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22 * 1.5 * s, 0.22 * 1.5 * s, 0.22 * 1.5 * s), green);
    head.position.set(0, 0.3 * s, 0.85 * s);
    g.add(head);

    // Snout (upper jaw) — box for croc snout
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18 * 2 * s, 0.55 * s, 0.18 * 2 * s), green);
    snout.position.set(0, 0.26 * s, 1.25 * s);
    snout.rotation.x = Math.PI / 2;
    g.add(snout);

    // Snout ridges
    const snoutRidge = new THREE.Mesh(new THREE.BoxGeometry(0.05 * 2 * s, 0.5 * s, 0.05 * 2 * s), greenSpine);
    snoutRidge.position.set(0, 0.36 * s, 1.2 * s);
    snoutRidge.rotation.x = Math.PI / 2;
    g.add(snoutRidge);

    // Nostrils
    const nostrilL = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 1.5 * s, 0.03 * 1.5 * s, 0.03 * 1.5 * s), nostrilMat);
    nostrilL.position.set(-0.1 * s, 0.32 * s, 1.53 * s);
    g.add(nostrilL);
    const nostrilR = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 1.5 * s, 0.03 * 1.5 * s, 0.03 * 1.5 * s), nostrilMat);
    nostrilR.position.set(0.1 * s, 0.32 * s, 1.53 * s);
    g.add(nostrilR);

    // Eyes (yellow, emissive)
    this._eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), eyeMat);
    this._eyeL.position.set(-0.22 * s, 0.4 * s, 0.95 * s);
    g.add(this._eyeL);
    this._eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), eyeMat);
    this._eyeR.position.set(0.22 * s, 0.4 * s, 0.95 * s);
    g.add(this._eyeR);

    // ── Open jaw with teeth ──
    // Lower jaw
    this._jaw = new THREE.Group();
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.16 * 2 * s, 0.5 * s, 0.16 * 2 * s), greenDk);
    lowerJaw.position.set(0, 0, 0.35 * s);
    lowerJaw.rotation.x = Math.PI / 2;
    this._jaw.add(lowerJaw);

    // Teeth on upper jaw
    for (let i = 0; i < 6; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 1.4 * s, 0.06 * s, 0.015 * 1.4 * s), white);
      const side = i % 2 === 0 ? -1 : 1;
      tooth.position.set(side * 0.16 * s, 0.18 * s, 1.0 * s + Math.floor(i / 2) * 0.15 * s);
      tooth.rotation.x = Math.PI;
      g.add(tooth);
    }
    // Teeth on lower jaw
    for (let i = 0; i < 4; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 1.4 * s, 0.05 * s, 0.015 * 1.4 * s), white);
      const side = i % 2 === 0 ? -1 : 1;
      tooth.position.set(side * 0.13 * s, 0.06 * s, 0.2 * s + Math.floor(i / 2) * 0.18 * s);
      this._jaw.add(tooth);
    }
    this._jaw.position.set(0, 0.12 * s, 0.85 * s);
    g.add(this._jaw);

    // ══════════════════════════════════════════
    //  TAIL — series of decreasing boxes
    // ══════════════════════════════════════════
    this._tailSegments = [];
    const tailSizes = [
      { r: 0.16, h: 0.3 },
      { r: 0.13, h: 0.28 },
      { r: 0.1,  h: 0.25 },
      { r: 0.07, h: 0.22 },
      { r: 0.04, h: 0.2 },
    ];
    let tailZ = -0.8;
    for (let i = 0; i < tailSizes.length; i++) {
      const ts = tailSizes[i];
      const nextR = i < tailSizes.length - 1 ? tailSizes[i + 1].r : ts.r * 0.5;
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(ts.r * 2 * s, ts.h * s, ts.r * 2 * s),
        i % 2 === 0 ? green : greenDk
      );
      seg.position.set(0, 0.2 * s - i * 0.02 * s, tailZ * s);
      seg.rotation.x = Math.PI / 2;
      tailZ -= ts.h * 0.85;
      g.add(seg);
      this._tailSegments.push(seg);
    }

    // ══════════════════════════════════════════
    //  LEGS — 4 short stubby legs
    // ══════════════════════════════════════════
    this._legs = [];
    const legPositions = [
      { x: -0.22, z:  0.35 }, // front-left
      { x:  0.22, z:  0.35 }, // front-right
      { x: -0.22, z: -0.35 }, // back-left
      { x:  0.22, z: -0.35 }, // back-right
    ];
    for (const lp of legPositions) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.2 * s, 0.06 * 2 * s), greenDk);
      leg.position.set(lp.x * s, 0.05 * s, lp.z * s);
      g.add(leg);
      this._legs.push(leg);
    }

    // ══════════════════════════════════════════
    //  GOLD CHAINS — draped around neck/body
    // ══════════════════════════════════════════
    // Neck chain — series of small gold spheres in a draped arc
    for (let i = 0; i < 10; i++) {
      const angle = (i / 9) * Math.PI;
      const cx = Math.sin(angle) * 0.26 * s;
      const cy = 0.38 * s - Math.abs(Math.cos(angle)) * 0.08 * s;
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.025 * 1.4 * s, 0.025 * 1.4 * s, 0.025 * 1.4 * s), gold);
      link.position.set(cx, cy, 0.65 * s);
      g.add(link);
    }
    // Body chain — longer drape along sides
    for (let i = 0; i < 12; i++) {
      const cz = -0.3 * s + i * 0.1 * s;
      const droop = Math.sin((i / 11) * Math.PI) * 0.06 * s;
      const linkL = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.4 * s, 0.02 * 1.4 * s, 0.02 * 1.4 * s), gold);
      linkL.position.set(-0.27 * s, 0.36 * s - droop, cz);
      g.add(linkL);
      const linkR = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.4 * s, 0.02 * 1.4 * s, 0.02 * 1.4 * s), gold);
      linkR.position.set(0.27 * s, 0.36 * s - droop, cz);
      g.add(linkR);
    }
    // Pendant / centerpiece on neck chain
    const pendant = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.4 * s, 0.04 * 1.4 * s, 0.04 * 1.4 * s), goldBright);
    pendant.position.set(0, 0.3 * s, 0.67 * s);
    g.add(pendant);

    // ── HP bar above the crocodile ──
    this._hpBarBg = new THREE.Mesh(
      new THREE.BoxGeometry(0.8 * s, 0.06, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x333333 })
    );
    this._hpBarBg.position.set(0, 0.7 * s, 0);
    g.add(this._hpBarBg);

    this._hpBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.78 * s, 0.05, 0.07),
      new THREE.MeshBasicMaterial({ color: 0x44cc44 })
    );
    this._hpBar.position.set(0, 0.7 * s, 0);
    this._hpBarFull = 0.78 * s;
    g.add(this._hpBar);

    return g;
  }

  activate() {
    this.state = 'stalking';
    this.stateTimer = 0;
    this._chargeGlow = 0;
  }

  applyBurn(damage, interval, duration) { applyBossBurn(this, damage, interval, duration); }

  update(dt, playerPos) {
    if (!this.alive) return;
    tickBossBurn(this, dt); if (!this.alive) return;
    if (this.state === 'idle') return;

    this.stateTimer += dt;
    this._tailPhase += dt * 4;

    const pos = this.mesh.position;

    // ── ALLY MODE: walk toward target + melee bite, no bull rush ──
    if (this._isAlly) {
      if (this._biteCooldown > 0) this._biteCooldown -= dt;
      const dir = new THREE.Vector3().subVectors(playerPos, pos);
      dir.y = 0;
      const dist = dir.length();

      if (dist > 0.01) {
        this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        dir.normalize();
      }

      if (dist > 2.0) {
        // walk toward target
        pos.addScaledVector(dir, this.walkSpeed * dt);
        pos.y = 0;
        this._biteAnimTime = 0;
      } else if (this._biteCooldown <= 0) {
        // in range — bite attack
        this._biteAnimTime += dt;
        this.hitDealt = false;
      }

      // tail sway
      for (let i = 0; i < this._tailSegments.length; i++) {
        this._tailSegments[i].rotation.y = Math.sin(this._tailPhase + i * 0.6) * 0.12 * (i + 1);
      }
      // leg animation
      if (this._legs) {
        const moving = dist > 2.0;
        const legT = Math.sin(this._tailPhase * 0.8);
        const amp = moving ? 0.3 : 0;
        this._legs[0].rotation.x = legT * amp;
        this._legs[1].rotation.x = -legT * amp;
        this._legs[2].rotation.x = -legT * amp;
        this._legs[3].rotation.x = legT * amp;
      }
      // jaw bite animation
      if (this._jaw) {
        if (this._biteAnimTime > 0 && this._biteAnimTime < 0.5) {
          const bp = this._biteAnimTime / 0.5;
          // open then snap shut
          this._jaw.rotation.x = bp < 0.3 ? (bp / 0.3) * 0.3 : 0.3 * (1 - (bp - 0.3) / 0.2);
          if (bp >= 0.5) this._jaw.rotation.x = 0;
        } else {
          this._jaw.rotation.x = 0;
        }
      }

      // update HP bar
      const ratio = Math.max(0, this.hp / this.maxHp);
      this._hpBar.scale.x = ratio;
      this._hpBar.position.x = -(1 - ratio) * this._hpBarFull * 0.5;
      if (ratio > 0.5) this._hpBar.material.color.setHex(0x44cc44);
      else if (ratio > 0.25) this._hpBar.material.color.setHex(0xcccc22);
      else this._hpBar.material.color.setHex(0xcc2222);
      return;
    }

    // ── ENEMY MODE (original behavior) ──
    switch (this.state) {
      case 'stalking': {
        // Walk toward player
        const dir = new THREE.Vector3().subVectors(playerPos, pos);
        dir.y = 0;
        const dist = dir.length();
        if (dist > 0.01) {
          this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
          dir.normalize();
          pos.addScaledVector(dir, this.walkSpeed * dt);
          pos.y = 0;
        }

        // Walk tail sway
        for (let i = 0; i < this._tailSegments.length; i++) {
          this._tailSegments[i].rotation.y = Math.sin(this._tailPhase + i * 0.6) * 0.12 * (i + 1);
        }

        // Leg animation while walking
        if (this._legs) {
          const legT = Math.sin(this._tailPhase * 0.8);
          this._legs[0].rotation.x = legT * 0.3;
          this._legs[1].rotation.x = -legT * 0.3;
          this._legs[2].rotation.x = -legT * 0.3;
          this._legs[3].rotation.x = legT * 0.3;
        }

        // When close enough, stop and start charging
        if (dist < 8) {
          this.state = 'charging';
          this.stateTimer = 0;
          if (this._legs) this._legs.forEach(l => { l.rotation.x = 0; });
        }
        break;
      }

      case 'charging': {
        // Face player
        const dir2 = new THREE.Vector3().subVectors(playerPos, pos);
        dir2.y = 0;
        if (dir2.length() > 0.01) {
          this.mesh.rotation.y = Math.atan2(dir2.x, dir2.z);
        }

        // Shake side to side (rotation.y oscillation)
        const shakeIntensity = Math.min(this.stateTimer / this.chargeTime, 1);
        this.mesh.rotation.y += Math.sin(this.stateTimer * 15) * 0.04 * shakeIntensity;

        // Growing scale pulse
        const pulse = 1.0 + Math.sin(this.stateTimer * 8) * 0.03 * shakeIntensity;
        this.mesh.scale.set(pulse, pulse, pulse);

        // Red eye glow intensifies
        this._chargeGlow = shakeIntensity;
        const eyeR = 0.7 + shakeIntensity * 0.5;
        const eyeG = (1.0 - shakeIntensity * 0.7);
        this._eyeL.material.emissive.setRGB(eyeR, eyeG * 0.9, 0);
        this._eyeR.material.emissive.setRGB(eyeR, eyeG * 0.9, 0);
        this._eyeL.material.emissiveIntensity = 0.7 + shakeIntensity * 0.8;
        this._eyeR.material.emissiveIntensity = 0.7 + shakeIntensity * 0.8;

        // Jaw slightly open during charge
        if (this._jaw) {
          this._jaw.rotation.x = shakeIntensity * 0.15;
        }

        // When charge time is up, lock direction and rush
        if (this.stateTimer >= this.chargeTime) {
          this.rushDir.subVectors(playerPos, pos);
          this.rushDir.y = 0;
          this.rushDir.normalize();
          this.state = 'rushing';
          this.stateTimer = 0;
          this.hitDealt = false;
          this.mesh.scale.set(1, 1, 1);
          // Reset eye color
          this._eyeL.material.emissive.setHex(0xffee00);
          this._eyeR.material.emissive.setHex(0xffee00);
          this._eyeL.material.emissiveIntensity = 0.7;
          this._eyeR.material.emissiveIntensity = 0.7;
        }
        break;
      }

      case 'rushing': {
        // Move in locked rush direction
        pos.addScaledVector(this.rushDir, this.rushSpeed * dt);
        pos.y = 0;

        // Low body position
        this.mesh.position.y = -0.05;

        // Fast tail whip
        for (let i = 0; i < this._tailSegments.length; i++) {
          const seg = this._tailSegments[i];
          seg.rotation.y = Math.sin(this._tailPhase * 3 + i * 0.8) * 0.3 * (i + 1);
        }

        // Jaw wide open during rush
        if (this._jaw) {
          this._jaw.rotation.x = 0.25;
        }

        if (this.stateTimer >= this.rushDuration) {
          this.state = 'recovering';
          this.stateTimer = 0;
          this.mesh.position.y = 0;
          if (this._jaw) this._jaw.rotation.x = 0;
        }
        break;
      }

      case 'recovering': {
        // Stay still for 1.5 seconds
        // Gentle idle tail sway
        for (let i = 0; i < this._tailSegments.length; i++) {
          const seg = this._tailSegments[i];
          seg.rotation.y = Math.sin(this._tailPhase + i * 0.5) * 0.08 * (i + 1);
        }

        if (this.stateTimer >= 1.5) {
          this.state = 'stalking';
          this.stateTimer = 0;
        }
        break;
      }
    }

    // ── Update HP bar ──
    const ratio = Math.max(0, this.hp / this.maxHp);
    this._hpBar.scale.x = ratio;
    this._hpBar.position.x = -(1 - ratio) * this._hpBarFull * 0.5;
    // Color: green → yellow → red
    if (ratio > 0.5) {
      this._hpBar.material.color.setHex(0x44cc44);
    } else if (ratio > 0.25) {
      this._hpBar.material.color.setHex(0xcccc22);
    } else {
      this._hpBar.material.color.setHex(0xcc2222);
    }
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;

    // Flash red
    const mats = [];
    this.mesh.traverse(c => {
      if (c.isMesh && c.material && !mats.includes(c.material)) mats.push(c.material);
    });
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(origColors[i])), 80);

    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }

  getAttackDamage(playerPos) {
    // ally bite attack
    if (this._isAlly) {
      if (!this.alive || this.hitDealt || this._biteAnimTime < 0.15 || this._biteCooldown > 0) return 0;
      const dist = this.mesh.position.distanceTo(playerPos);
      if (dist < 2.5) {
        this.hitDealt = true;
        this._biteCooldown = 1.2; // bite every 1.2s
        this._biteAnimTime = 0;
        return this.damage;
      }
      return 0;
    }
    // enemy bull rush attack
    if (!this.alive || this.state !== 'rushing' || this.hitDealt) return 0;
    const dist = this.mesh.position.distanceTo(playerPos);
    if (dist < 2.5) {
      this.hitDealt = true;
      return this.damage;
    }
    return 0;
  }

  getHpRatio() {
    return Math.max(0, this.hp / this.maxHp);
  }

  remove() {
    if (this.mesh) this.scene.remove(this.mesh);
  }
}


/**
 * SobekBoss — encounter manager for the Sobek boss fight (dungeon level 5).
 * Sobek is a god who tests the player by summoning crocodiles.
 * He cannot be attacked — the fight ends when all crocodiles are defeated.
 *
 * Phases: waiting → descending → dialogue1 → summoning → dialogue2 → fighting → victory
 */
export class SobekBoss {
  constructor(scene, position) {
    this.name = 'SOBEK';
    this.alive = true;
    this.active = false;
    this.gold = CONFIG.SOBEK_GOLD;
    this.scene = scene;
    this.phase = 'waiting'; // waiting | descending | dialogue1 | summoning | dialogue2 | fighting | victory
    this.phaseTimer = 0;
    this.crocodiles = [];
    this.hp = 1;    // dummy — boss "dies" when crocs die
    this.maxHp = 1;
    this._glowPhase = 0;
    this._floatPhase = 0;
    this._victoryTimer = 0;
    this._summonFired = false;

    // Callbacks — Game.js sets these
    this.onSummonCrocs = null;  // called with (position) to spawn crocodiles
    this.onPhaseChange = null;  // called with (phaseName) for dialogue triggers

    this.mesh = this._build();
    this.mesh.position.copy(position);
    this.mesh.position.y = 15; // starts high, descends
    scene.add(this.mesh);

    this.spawnPos = position.clone();
  }

  _build() {
    const g = new THREE.Group();
    const s = 2.5;
    const M = (c, opts = {}) => new THREE.MeshLambertMaterial({
      color: c, flatShading: true,
      transparent: opts.transparent || false,
      opacity: opts.opacity !== undefined ? opts.opacity : 1.0,
      emissive: opts.emissive || 0x000000,
      emissiveIntensity: opts.emissiveIntensity || 0,
    });

    // ── MATERIALS — translucent spiritual ──
    const skinGreen   = M(0x44aa66, { transparent: true, opacity: 0.7, emissive: 0x116633, emissiveIntensity: 0.3 });
    const skinGreenDk = M(0x338855, { transparent: true, opacity: 0.7, emissive: 0x0d4422, emissiveIntensity: 0.2 });
    const skinGreenLt = M(0x55bb77, { transparent: true, opacity: 0.7, emissive: 0x116633, emissiveIntensity: 0.3 });
    const gold        = M(0xddaa22, { transparent: true, opacity: 0.8, emissive: 0x886611, emissiveIntensity: 0.3 });
    const goldBright  = M(0xffcc33, { transparent: true, opacity: 0.8, emissive: 0xaa8811, emissiveIntensity: 0.3 });
    const goldDark    = M(0x997711, { transparent: true, opacity: 0.8, emissive: 0x664400, emissiveIntensity: 0.2 });
    const white       = M(0xeeeeee, { transparent: true, opacity: 0.75 });
    const kiltMat     = M(0xeeddaa, { transparent: true, opacity: 0.7, emissive: 0x443311, emissiveIntensity: 0.15 });
    const kiltGold    = M(0xccaa22, { transparent: true, opacity: 0.7, emissive: 0x665511, emissiveIntensity: 0.2 });
    const black       = M(0x111111, { transparent: true, opacity: 0.7 });
    const eyeMat      = new THREE.MeshLambertMaterial({ color: 0xffee00, emissive: 0xffee00, emissiveIntensity: 1.0, flatShading: true });

    // ══════════════════════════════════════════
    //  CROCODILE HEAD — long snout, ridged top
    // ══════════════════════════════════════════

    // Cranium
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.22 * 1.5 * s, 0.22 * 1.5 * s, 0.22 * 1.5 * s), skinGreen);
    cranium.position.set(0, 2.35 * s, 0);
    g.add(cranium);

    // Snout — long, extending forward (box)
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.16 * 2 * s, 0.55 * s, 0.16 * 2 * s), skinGreen);
    snout.position.set(0, 2.25 * s, 0.4 * s);
    snout.rotation.x = Math.PI / 2;
    g.add(snout);

    // Snout ridge
    const snoutRidge = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 2 * s, 0.5 * s, 0.04 * 2 * s), skinGreenDk);
    snoutRidge.position.set(0, 2.38 * s, 0.38 * s);
    snoutRidge.rotation.x = Math.PI / 2;
    g.add(snoutRidge);

    // Ridged top of head (scales)
    for (let i = 0; i < 5; i++) {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 1.4 * s, 0.08 * s, 0.03 * 1.4 * s), skinGreenDk);
      ridge.position.set(0, 2.55 * s, -0.1 * s + i * 0.08 * s);
      g.add(ridge);
    }

    // Lower jaw
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 2 * s, 0.5 * s, 0.14 * 2 * s), skinGreenDk);
    lowerJaw.position.set(0, 2.1 * s, 0.35 * s);
    lowerJaw.rotation.x = Math.PI / 2;
    g.add(lowerJaw);

    // Teeth
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const toothZ = 0.15 * s + Math.floor(i / 2) * 0.12 * s;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.01 * 1.4 * s, 0.05 * s, 0.01 * 1.4 * s), white);
      tooth.position.set(side * 0.14 * s, 2.17 * s, toothZ);
      tooth.rotation.x = Math.PI;
      g.add(tooth);
    }

    // Eyes — yellow, glowing
    this._eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), eyeMat);
    this._eyeL.position.set(-0.2 * s, 2.42 * s, 0.12 * s);
    g.add(this._eyeL);
    this._eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s), eyeMat);
    this._eyeR.position.set(0.2 * s, 2.42 * s, 0.12 * s);
    g.add(this._eyeR);

    // ══════════════════════════════════════════
    //  HUMANOID BODY — tall muscular torso
    // ══════════════════════════════════════════

    // Neck
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.15 * 2 * s, 0.2 * s, 0.15 * 2 * s), skinGreen);
    neck.position.set(0, 2.05 * s, 0);
    g.add(neck);

    // Torso — broad, muscular
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.35 * 2 * s, 0.85 * s, 0.35 * 2 * s), skinGreenLt);
    torso.position.set(0, 1.5 * s, 0);
    g.add(torso);

    // Chest musculature definition
    const chestLineV = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 2, 0.4 * s, 0.015 * 2), skinGreenDk);
    chestLineV.position.set(0, 1.65 * s, 0.21 * s);
    g.add(chestLineV);
    const chestLineH = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 2, 0.5 * s, 0.015 * 2), skinGreenDk);
    chestLineH.position.set(0, 1.55 * s, 0.21 * s);
    chestLineH.rotation.z = Math.PI / 2;
    g.add(chestLineH);

    // ══════════════════════════════════════════
    //  GOLD CHAINS — multiple thick chains across chest & shoulders
    // ══════════════════════════════════════════

    // Shoulder-to-hip chain (left)
    for (let i = 0; i < 8; i++) {
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 1.4 * s, 0.03 * 1.4 * s, 0.03 * 1.4 * s), gold);
      link.position.set(-0.3 * s + i * 0.06 * s, 1.9 * s - i * 0.06 * s, 0.22 * s);
      g.add(link);
    }
    // Shoulder-to-hip chain (right)
    for (let i = 0; i < 8; i++) {
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 1.4 * s, 0.03 * 1.4 * s, 0.03 * 1.4 * s), gold);
      link.position.set(0.3 * s - i * 0.06 * s, 1.9 * s - i * 0.06 * s, 0.22 * s);
      g.add(link);
    }
    // Horizontal chain across chest
    for (let i = 0; i < 10; i++) {
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.025 * 1.4 * s, 0.025 * 1.4 * s, 0.025 * 1.4 * s), goldBright);
      link.position.set(-0.28 * s + i * 0.056 * s, 1.7 * s, 0.22 * s);
      g.add(link);
    }
    // Second horizontal chain
    for (let i = 0; i < 10; i++) {
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.025 * 1.4 * s, 0.025 * 1.4 * s, 0.025 * 1.4 * s), gold);
      link.position.set(-0.28 * s + i * 0.056 * s, 1.8 * s, 0.22 * s);
      g.add(link);
    }

    // ══════════════════════════════════════════
    //  EGYPTIAN KILT / SHENDYT
    // ══════════════════════════════════════════

    // Kilt base
    const kilt = new THREE.Mesh(new THREE.BoxGeometry(0.33 * 2 * s, 0.45 * s, 0.33 * 2 * s), kiltMat);
    kilt.position.set(0, 0.82 * s, 0);
    g.add(kilt);
    // Gold belt at top of kilt
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.34 * 2 * s, 0.08 * s, 0.34 * 2 * s), gold);
    belt.position.set(0, 1.06 * s, 0);
    g.add(belt);
    // Belt buckle
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 1.4 * s, 0.06 * 1.4 * s, 0.06 * 1.4 * s), goldBright);
    buckle.position.set(0, 1.06 * s, 0.22 * s);
    g.add(buckle);
    // Kilt front panel
    const kiltPanel = new THREE.Mesh(new THREE.BoxGeometry(0.15 * 2 * s, 0.35 * s, 0.15 * 2 * s), kiltGold);
    kiltPanel.position.set(0, 0.85 * s, 0.2 * s);
    g.add(kiltPanel);
    // Kilt pleats (side lines)
    for (let i = 0; i < 4; i++) {
      const pleat = new THREE.Mesh(new THREE.BoxGeometry(0.01 * 2, 0.4 * s, 0.01 * 2), skinGreenDk);
      pleat.position.set(-0.25 * s + i * 0.17 * s, 0.82 * s, 0.2 * s);
      g.add(pleat);
    }

    // ══════════════════════════════════════════
    //  ARMS — muscular green with gold armbands
    // ══════════════════════════════════════════

    // Left arm
    this._leftArm = new THREE.Group();
    this._leftArm.position.set(-0.5 * s, 1.8 * s, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.7 * s, 0.1 * 2 * s), skinGreen);
    armL.position.y = -0.3 * s;
    this._leftArm.add(armL);
    // Gold armband upper
    const armbandLU = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.08 * s, 0.12 * 2 * s), gold);
    armbandLU.position.y = -0.05 * s;
    this._leftArm.add(armbandLU);
    // Gold armband lower (bracer)
    const armbandLL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.1 * s, 0.11 * 2 * s), goldBright);
    armbandLL.position.y = -0.55 * s;
    this._leftArm.add(armbandLL);
    // Hand
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 1.5 * s, 0.08 * 1.5 * s, 0.08 * 1.5 * s), skinGreenDk);
    handL.position.y = -0.7 * s;
    this._leftArm.add(handL);
    this._leftArm.rotation.x = -0.3;
    g.add(this._leftArm);

    // Right arm (holds Was scepter)
    this._rightArm = new THREE.Group();
    this._rightArm.position.set(0.5 * s, 1.8 * s, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.7 * s, 0.1 * 2 * s), skinGreen);
    armR.position.y = -0.3 * s;
    this._rightArm.add(armR);
    // Gold armband upper
    const armbandRU = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.08 * s, 0.12 * 2 * s), gold);
    armbandRU.position.y = -0.05 * s;
    this._rightArm.add(armbandRU);
    // Gold armband lower
    const armbandRL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.1 * s, 0.11 * 2 * s), goldBright);
    armbandRL.position.y = -0.55 * s;
    this._rightArm.add(armbandRL);
    // Hand
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 1.5 * s, 0.08 * 1.5 * s, 0.08 * 1.5 * s), skinGreenDk);
    handR.position.y = -0.7 * s;
    this._rightArm.add(handR);

    // ── Was scepter (staff) ──
    // Long shaft
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 2 * s, 1.8 * s, 0.02 * 2 * s), goldDark);
    shaft.position.set(0.04 * s, -0.1 * s, 0.08 * s);
    this._rightArm.add(shaft);
    // Forked bottom
    const forkL = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 2 * s, 0.15 * s, 0.015 * 2 * s), goldDark);
    forkL.position.set(0.01 * s, -1.05 * s, 0.08 * s);
    forkL.rotation.z = 0.3;
    this._rightArm.add(forkL);
    const forkR = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 2 * s, 0.15 * s, 0.015 * 2 * s), goldDark);
    forkR.position.set(0.07 * s, -1.05 * s, 0.08 * s);
    forkR.rotation.z = -0.3;
    this._rightArm.add(forkR);
    // Animal head top (simplified Set-animal head)
    const scepterHead = new THREE.Mesh(new THREE.BoxGeometry(0.05 * 1.5 * s, 0.05 * 1.5 * s, 0.05 * 1.5 * s), gold);
    scepterHead.position.set(0.04 * s, 0.82 * s, 0.08 * s);
    this._rightArm.add(scepterHead);
    const scepterSnout = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 1.4 * s, 0.1 * s, 0.02 * 1.4 * s), goldBright);
    scepterSnout.position.set(0.04 * s, 0.8 * s, 0.15 * s);
    scepterSnout.rotation.x = Math.PI / 2;
    this._rightArm.add(scepterSnout);

    this._rightArm.rotation.x = -0.5;
    g.add(this._rightArm);

    // ══════════════════════════════════════════
    //  LEGS — with gold anklets
    // ══════════════════════════════════════════

    // Left leg
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.18 * s, 0.58 * s, 0);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.6 * s, 0.11 * 2 * s), skinGreen);
    legL.position.y = -0.25 * s;
    leftLeg.add(legL);
    // Gold anklet
    const ankletL = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.08 * s, 0.12 * 2 * s), gold);
    ankletL.position.y = -0.5 * s;
    leftLeg.add(ankletL);
    // Foot
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 1.5 * s, 0.13 * 1.5 * s, 0.13 * 1.5 * s), skinGreenDk);
    footL.position.set(0, -0.58 * s, 0.04 * s);
    leftLeg.add(footL);
    g.add(leftLeg);

    // Right leg
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.18 * s, 0.58 * s, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.6 * s, 0.11 * 2 * s), skinGreen);
    legR.position.y = -0.25 * s;
    rightLeg.add(legR);
    // Gold anklet
    const ankletR = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.08 * s, 0.12 * 2 * s), gold);
    ankletR.position.y = -0.5 * s;
    rightLeg.add(ankletR);
    // Foot
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.13 * 1.5 * s, 0.13 * 1.5 * s, 0.13 * 1.5 * s), skinGreenDk);
    footR.position.set(0, -0.58 * s, 0.04 * s);
    rightLeg.add(footR);
    g.add(rightLeg);

    // ══════════════════════════════════════════
    //  SPIRITUAL GREEN GLOW — point light
    // ══════════════════════════════════════════
    this._glowLight = new THREE.PointLight(0x44ff66, 1.5, 12);
    this._glowLight.position.set(0, 1.5 * s, 0);
    g.add(this._glowLight);

    return g;
  }

  activate() {
    this.active = true;
    this.phase = 'descending';
    this.phaseTimer = 0;
    if (this.onPhaseChange) this.onPhaseChange('descending');
  }

  update(dt, playerPos) {
    if (!this.alive || !this.active) return;

    this.phaseTimer += dt;
    this._glowPhase += dt;
    this._floatPhase += dt;

    // Pulsing glow on light (always active)
    const glowPulse = 1.0 + Math.sin(this._glowPhase * 2.5) * 0.5;
    this._glowLight.intensity = glowPulse;

    switch (this.phase) {
      case 'descending': {
        // Sobek descends from y=15 to y=1.0 over 3 seconds
        const progress = Math.min(this.phaseTimer / 3.0, 1.0);
        const ease = 1 - (1 - progress) * (1 - progress); // ease-out
        this.mesh.position.y = 15 - (15 - 1.0) * ease;

        // Pulsing scale during descent
        const pulse = 1.0 + Math.sin(this.phaseTimer * 5) * 0.03;
        this.mesh.scale.set(pulse, pulse, pulse);

        if (progress >= 1.0) {
          this.mesh.position.y = 1.0;
          this.mesh.scale.set(1, 1, 1);
          this.phase = 'dialogue1';
          this.phaseTimer = 0;
          if (this.onPhaseChange) this.onPhaseChange('dialogue1');
        }
        break;
      }

      case 'dialogue1': {
        // Float in place, face player
        this._facePlayer(playerPos);
        this._floatAnimation();

        // Wait 3 seconds for dialogue
        if (this.phaseTimer >= 3.0) {
          this.phase = 'summoning';
          this.phaseTimer = 0;
          if (this.onPhaseChange) this.onPhaseChange('summoning');
        }
        break;
      }

      case 'summoning': {
        // Arms-raising gesture
        this._facePlayer(playerPos);
        this._floatAnimation();

        const raiseProgress = Math.min(this.phaseTimer / 0.5, 1.0);
        this._leftArm.rotation.x = -0.3 + (-2.5 - (-0.3)) * raiseProgress;
        this._rightArm.rotation.x = -0.5 + (-2.5 - (-0.5)) * raiseProgress;

        // Fire summon callback at 0.5 seconds
        if (this.phaseTimer >= 0.5 && !this._summonFired) {
          this._summonFired = true;
          if (this.onSummonCrocs) {
            this.onSummonCrocs(this.mesh.position.clone());
          }
        }

        // Wait 1 second total, then return arms and advance
        if (this.phaseTimer >= 1.0) {
          this._leftArm.rotation.x = -0.3;
          this._rightArm.rotation.x = -0.5;
          this.phase = 'dialogue2';
          this.phaseTimer = 0;
          if (this.onPhaseChange) this.onPhaseChange('dialogue2');
        }
        break;
      }

      case 'dialogue2': {
        // Float in place
        this._facePlayer(playerPos);
        this._floatAnimation();

        if (this.phaseTimer >= 3.0) {
          this.phase = 'fighting';
          this.phaseTimer = 0;
          if (this.onPhaseChange) this.onPhaseChange('fighting');
        }
        break;
      }

      case 'fighting': {
        // Sobek floats, watches, pulse animation
        this._facePlayer(playerPos);
        this._floatAnimation();

        // Check if all crocodiles are dead
        const allDead = this.crocodiles.length > 0 && this.crocodiles.every(c => !c.alive);
        if (allDead) {
          this.phase = 'victory';
          this.phaseTimer = 0;
          if (this.onPhaseChange) this.onPhaseChange('victory');
        }
        break;
      }

      case 'victory': {
        this._floatAnimation();

        // Raise arms in approval
        const raiseP = Math.min(this.phaseTimer / 1.0, 1.0);
        this._leftArm.rotation.x = -0.3 + (-2.2 - (-0.3)) * raiseP;
        this._rightArm.rotation.x = -0.5 + (-2.2 - (-0.5)) * raiseP;

        // After 2 seconds, set alive = false
        if (this.phaseTimer >= 2.0) {
          this.alive = false;
        }
        break;
      }
    }
  }

  _facePlayer(playerPos) {
    const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    dir.y = 0;
    if (dir.length() > 0.01) {
      this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
    }
  }

  _floatAnimation() {
    // Gentle hover bob
    const baseY = 1.0;
    this.mesh.position.y = baseY + Math.sin(this._floatPhase * 1.5) * 0.15;
  }

  getAttackDamage(/* playerPos */) {
    // Sobek does not attack
    return 0;
  }

  getHpRatio() {
    // Return combined HP ratio of crocodiles for the boss HP bar
    if (this.crocodiles.length === 0) return 1;
    const totalHp = this.crocodiles.reduce((sum, c) => sum + Math.max(0, c.hp), 0);
    const totalMaxHp = this.crocodiles.reduce((sum, c) => sum + c.maxHp, 0);
    if (totalMaxHp === 0) return 0;
    return Math.max(0, totalHp / totalMaxHp);
  }

  takeDamage(/* amount */) {
    // Sobek cannot be hurt — he is a god
  }

  die() {
    // Victory animation is handled in the update loop
    this.alive = false;
  }

  remove() {
    if (this.mesh) this.scene.remove(this.mesh);
    for (const croc of this.crocodiles) {
      croc.remove();
    }
    this.crocodiles = [];
  }
}

/**
 * AnubisBoss — God of the Dead, final boss of dungeon 10.
 * Tall jackal-headed deity with ankh staff, nemes headdress, gold collar.
 * Melee fighter that periodically summons skeleton minibosses.
 */
export class AnubisBoss {
  constructor(scene, position) {
    this.scene = scene;
    this.alive = true;
    this.active = false;
    this.name = 'ANUBIS';

    this.maxHp = CONFIG.ANUBIS_HP;
    this.hp = this.maxHp;
    this.damage = CONFIG.ANUBIS_DAMAGE;
    this.speed = CONFIG.ANUBIS_SPEED;
    this.attackSpeed = CONFIG.ANUBIS_ATTACK_SPEED;
    this.attackRange = CONFIG.ANUBIS_ATTACK_RANGE;
    this.aggroRange = CONFIG.ANUBIS_AGGRO_RANGE;
    this.gold = CONFIG.ANUBIS_GOLD;
    { const dm = CONFIG._diffMult; if (dm) { this.maxHp = Math.round(this.maxHp * dm.bossHp); this.hp = this.maxHp; this.damage *= dm.bossDmg; } }
    initBossBurn(this);

    this.state = 'idle';
    this.attackCooldown = 0;
    this.attackTimer = 0;
    this.hitDealt = false;
    this.summonTimer = CONFIG.ANUBIS_SUMMON_INTERVAL;
    this.currentAttack = 'swipe'; // swipe | slam
    this._walkCycle = 0;
    this._idleTime = 0;
    this._atkPhase = 0;   // 0=none 1=windup 2=strike 3=follow 4=recover
    this._atkTime = 0;
    this._moveBlend = 0;
    this._hitRecoil = 0;
    this._eyeGlow = 0;

    this.mesh = this._build();
    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
    scene.add(this.mesh);

    this.spawnPos = position.clone();
    this.onSummon = null; // callback(position) to spawn skeleton
  }

  _build() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'dark');

    // ── MATERIALS ──
    const darkBody   = M(0x111122);   // dark divine body
    const darkBodyLt = M(0x1a1a33);   // lighter dark body
    const gold       = M(0xddaa33);   // gold accents
    const goldBright = M(0xffcc44);   // bright gold highlights
    const goldDark   = M(0x997711);   // dark gold
    const blue       = M(0x2244aa);   // nemes blue stripes
    const blueDark   = M(0x1a3388);   // nemes darker blue
    const black      = M(0x0a0a0a);   // jackal nose/mouth
    const snoutFur   = M(0x1a1a2a);   // dark snout fur
    const earInner   = M(0x2a2233);   // inner ear
    const eyeMat     = new THREE.MeshLambertMaterial({ color: 0xffdd22, emissive: 0xffcc00, emissiveIntensity: 0.9, flatShading: true });

    const s = 2.2; // ~3x normal enemy, imposing god scale

    // ══════════════════════════════════════════
    //  JACKAL HEAD — pointed snout, tall ears
    // ══════════════════════════════════════════

    // ── Cranium — low-poly jackal skull ──
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.22 * 1.5 * s, 0.22 * 1.5 * s, 0.22 * 1.5 * s), darkBody);
    cranium.position.set(0, 2.35 * s, 0);
    g.add(cranium);

    // ── Snout — long pointed jackal muzzle (box) ──
    const snoutBase = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 2 * s, 0.4 * s, 0.14 * 2 * s), snoutFur);
    snoutBase.position.set(0, 2.22 * s, 0.3 * s);
    snoutBase.rotation.x = Math.PI / 2;
    g.add(snoutBase);
    // Snout tip — narrower front
    const snoutTip = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 1.4 * s, 0.25 * s, 0.08 * 1.4 * s), snoutFur);
    snoutTip.position.set(0, 2.2 * s, 0.55 * s);
    snoutTip.rotation.x = Math.PI / 2;
    g.add(snoutTip);
    // Snout ridge
    const snoutRidge = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 2 * s, 0.55 * s, 0.04 * 2 * s), darkBody);
    snoutRidge.position.set(0, 2.35 * s, 0.35 * s);
    snoutRidge.rotation.x = Math.PI / 2;
    g.add(snoutRidge);
    // Nose — black tip
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.05 * 1.5 * s, 0.05 * 1.5 * s, 0.05 * 1.5 * s), black);
    nose.position.set(0, 2.22 * s, 0.69 * s);
    g.add(nose);
    // Lower jaw
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.35 * s, 0.11 * 2 * s), snoutFur);
    lowerJaw.position.set(0, 2.1 * s, 0.32 * s);
    lowerJaw.rotation.x = Math.PI / 2;
    g.add(lowerJaw);
    // Mouth line
    const mouthLine = new THREE.Mesh(new THREE.BoxGeometry(0.01 * 2, 0.3 * s, 0.01 * 2), black);
    mouthLine.position.set(0, 2.14 * s, 0.35 * s);
    mouthLine.rotation.x = Math.PI / 2;
    g.add(mouthLine);

    // ── Tall pointed ears (voxel boxes for jackal ears) ──
    // Left ear
    const earLBase = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 1.4 * s, 0.3 * s, 0.06 * 1.4 * s), darkBody);
    earLBase.position.set(-0.18 * s, 2.7 * s, -0.05 * s);
    earLBase.rotation.z = 0.15;
    g.add(earLBase);
    const earLTip = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.4 * s, 0.2 * s, 0.04 * 1.4 * s), darkBody);
    earLTip.position.set(-0.2 * s, 2.95 * s, -0.05 * s);
    earLTip.rotation.z = 0.2;
    g.add(earLTip);
    const earLInner = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 1.4 * s, 0.2 * s, 0.03 * 1.4 * s), earInner);
    earLInner.position.set(-0.17 * s, 2.72 * s, 0.0);
    earLInner.rotation.z = 0.15;
    g.add(earLInner);
    // Right ear
    const earRBase = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 1.4 * s, 0.3 * s, 0.06 * 1.4 * s), darkBody);
    earRBase.position.set(0.18 * s, 2.7 * s, -0.05 * s);
    earRBase.rotation.z = -0.15;
    g.add(earRBase);
    const earRTip = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.4 * s, 0.2 * s, 0.04 * 1.4 * s), darkBody);
    earRTip.position.set(0.2 * s, 2.95 * s, -0.05 * s);
    earRTip.rotation.z = -0.2;
    g.add(earRTip);
    const earRInner = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 1.4 * s, 0.2 * s, 0.03 * 1.4 * s), earInner);
    earRInner.position.set(0.17 * s, 2.72 * s, 0.0);
    earRInner.rotation.z = -0.15;
    g.add(earRInner);

    // ── Golden eyes ──
    const eyeGeo = new THREE.BoxGeometry(0.045 * 1.5 * s, 0.045 * 1.5 * s, 0.045 * 1.5 * s);
    this._eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    this._eyeL.position.set(-0.13 * s, 2.35 * s, 0.2 * s);
    g.add(this._eyeL);
    this._eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    this._eyeR.position.set(0.13 * s, 2.35 * s, 0.2 * s);
    g.add(this._eyeR);
    // Kohl eye-liner markings (Egyptian style)
    const kohlGeo = new THREE.BoxGeometry(0.07 * 2 * s, 0.02, 0.07 * 2 * s);
    const kohlL = new THREE.Mesh(kohlGeo, black);
    kohlL.position.set(-0.15 * s, 2.33 * s, 0.21 * s);
    g.add(kohlL);
    const kohlR = new THREE.Mesh(kohlGeo, black);
    kohlR.position.set(0.15 * s, 2.33 * s, 0.21 * s);
    g.add(kohlR);

    // ══════════════════════════════════════════
    //  NEMES HEADDRESS — blue & gold striped cloth
    // ══════════════════════════════════════════

    // Top crown piece
    const nemesTop = new THREE.Mesh(new THREE.BoxGeometry(0.26 * 2 * s, 0.12 * s, 0.26 * 2 * s), blue);
    nemesTop.position.set(0, 2.6 * s, -0.03 * s);
    g.add(nemesTop);
    const nemesTopGold = new THREE.Mesh(new THREE.BoxGeometry(0.27 * 2 * s, 0.04, 0.27 * 2 * s), goldBright);
    nemesTopGold.position.set(0, 2.67 * s, -0.03 * s);
    g.add(nemesTopGold);

    // Front stripes (alternating gold/blue bands)
    for (let i = 0; i < 6; i++) {
      const stripeMat = i % 2 === 0 ? goldBright : blue;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.23 * 2 * s, 0.03, 0.23 * 2 * s), stripeMat);
      stripe.position.set(0, (2.56 - i * 0.04) * s, 0.2 * s);
      g.add(stripe);
    }

    // Side flaps draping past shoulders
    const nemesFlapL = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.65 * s, 0.06 * 2 * s), blue);
    nemesFlapL.position.set(-0.3 * s, 2.0 * s, -0.06 * s);
    g.add(nemesFlapL);
    const nemesFlapR = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.65 * s, 0.06 * 2 * s), blue);
    nemesFlapR.position.set(0.3 * s, 2.0 * s, -0.06 * s);
    g.add(nemesFlapR);
    // Gold bands on flaps
    for (let i = 0; i < 4; i++) {
      const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.065 * 2 * s, 0.03, 0.065 * 2 * s), goldBright);
      bandL.position.set(-0.3 * s, (2.25 - i * 0.15) * s, -0.06 * s);
      g.add(bandL);
      const bandR = new THREE.Mesh(new THREE.BoxGeometry(0.065 * 2 * s, 0.03, 0.065 * 2 * s), goldBright);
      bandR.position.set(0.3 * s, (2.25 - i * 0.15) * s, -0.06 * s);
      g.add(bandR);
    }

    // Back drape of nemes
    const nemesBack = new THREE.Mesh(new THREE.BoxGeometry(0.25 * 2 * s, 0.7 * s, 0.25 * 2 * s), blueDark);
    nemesBack.position.set(0, 2.0 * s, -0.24 * s);
    g.add(nemesBack);
    // Gold stripes on back
    for (let i = 0; i < 5; i++) {
      const bStripe = new THREE.Mesh(new THREE.BoxGeometry(0.26 * 2 * s, 0.03, 0.26 * 2 * s), goldDark);
      bStripe.position.set(0, (2.3 - i * 0.14) * s, -0.22 * s);
      g.add(bStripe);
    }

    // ── Uraeus (cobra) on forehead ──
    const cobraBody = new THREE.Mesh(new THREE.BoxGeometry(0.03 * 2 * s, 0.12 * s, 0.03 * 2 * s), gold);
    cobraBody.position.set(0, 2.72 * s, 0.18 * s);
    g.add(cobraBody);
    const cobraHood = new THREE.Mesh(new THREE.BoxGeometry(0.05 * 2 * s, 0.08 * s, 0.05 * 2 * s), goldBright);
    cobraHood.position.set(0, 2.8 * s, 0.19 * s);
    g.add(cobraHood);

    // ══════════════════════════════════════════
    //  NECK & GOLD COLLAR / USEKH NECKLACE
    // ══════════════════════════════════════════

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.15 * 2 * s, 0.18 * s, 0.15 * 2 * s), darkBody);
    neck.position.set(0, 2.05 * s, 0);
    g.add(neck);

    // Broad collar — layered gold bands fanning out from neck
    for (let i = 0; i < 5; i++) {
      const r = (0.25 + i * 0.04) * s;
      const collarMat = i % 2 === 0 ? gold : goldBright;
      const collarRow = new THREE.Mesh(new THREE.BoxGeometry(r * 2, 0.04, r * 2), collarMat);
      collarRow.position.set(0, (1.96 - i * 0.04) * s, 0.18 * s);
      g.add(collarRow);
    }
    // Collar side pieces
    for (let i = 0; i < 3; i++) {
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 2 * s, (0.3 + i * 0.04) * s, 0.02 * 2 * s), gold);
      sideL.position.set((-0.28 - i * 0.04) * s, (1.94 - i * 0.04) * s, 0);
      g.add(sideL);
      const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 2 * s, (0.3 + i * 0.04) * s, 0.02 * 2 * s), gold);
      sideR.position.set((0.28 + i * 0.04) * s, (1.94 - i * 0.04) * s, 0);
      g.add(sideR);
    }
    // Center pendant on collar
    const pendant = new THREE.Mesh(new THREE.BoxGeometry(0.05 * 1.4 * s, 0.05 * 1.4 * s, 0.05 * 1.4 * s), goldBright);
    pendant.position.set(0, 1.78 * s, 0.2 * s);
    g.add(pendant);

    // ══════════════════════════════════════════
    //  TORSO — tall imposing dark body
    // ══════════════════════════════════════════

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.33 * 2 * s, 0.85 * s, 0.33 * 2 * s), darkBody);
    torso.position.set(0, 1.45 * s, 0);
    g.add(torso);
    // Chest definition lines
    const chestLineV = new THREE.Mesh(new THREE.BoxGeometry(0.01 * 2, 0.35 * s, 0.01 * 2), darkBodyLt);
    chestLineV.position.set(0, 1.55 * s, 0.2 * s);
    g.add(chestLineV);
    const chestLineH = new THREE.Mesh(new THREE.BoxGeometry(0.01 * 2, 0.45 * s, 0.01 * 2), darkBodyLt);
    chestLineH.position.set(0, 1.48 * s, 0.2 * s);
    chestLineH.rotation.z = Math.PI / 2;
    g.add(chestLineH);

    // Gold pectoral on chest
    const pectoral = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 1.4 * s, 0.08 * 1.4 * s, 0.08 * 1.4 * s), goldDark);
    pectoral.position.set(0, 1.6 * s, 0.2 * s);
    g.add(pectoral);

    // ══════════════════════════════════════════
    //  WAIST / SHENDYT KILT
    // ══════════════════════════════════════════

    // Kilt base
    const kilt = new THREE.Mesh(new THREE.BoxGeometry(0.3 * 2 * s, 0.4 * s, 0.3 * 2 * s), darkBodyLt);
    kilt.position.set(0, 0.82 * s, 0);
    g.add(kilt);
    // Gold belt
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.32 * 2 * s, 0.08 * s, 0.32 * 2 * s), gold);
    belt.position.set(0, 1.02 * s, 0);
    g.add(belt);
    // Belt buckle — ankh shape (simplified)
    const buckleLoop = new THREE.Mesh(new THREE.BoxGeometry(0.04 * 1.4 * s, 0.04 * 1.4 * s, 0.04 * 1.4 * s), goldBright);
    buckleLoop.position.set(0, 1.06 * s, 0.2 * s);
    g.add(buckleLoop);
    const buckleStem = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 2 * s, 0.06 * s, 0.015 * 2 * s), goldBright);
    buckleStem.position.set(0, 0.99 * s, 0.2 * s);
    g.add(buckleStem);
    // Kilt front panel with gold trim
    const kiltPanel = new THREE.Mesh(new THREE.BoxGeometry(0.14 * 2 * s, 0.32 * s, 0.14 * 2 * s), gold);
    kiltPanel.position.set(0, 0.84 * s, 0.19 * s);
    g.add(kiltPanel);
    // Kilt vertical pleats
    for (let i = 0; i < 5; i++) {
      const pleat = new THREE.Mesh(new THREE.BoxGeometry(0.0075 * 2, 0.36 * s, 0.0075 * 2), darkBody);
      pleat.position.set((-0.22 + i * 0.11) * s, 0.82 * s, 0.2 * s);
      g.add(pleat);
    }

    // ══════════════════════════════════════════
    //  ARMS — dark body with gold armbands
    // ══════════════════════════════════════════

    // Left arm (holds the ankh staff)
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.48 * s, 1.75 * s, 0);
    const armGeoL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.65 * s, 0.1 * 2 * s), darkBody);
    armGeoL.position.y = -0.28 * s;
    this.leftArm.add(armGeoL);
    // Gold armband upper
    const armbandLU = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.07 * s, 0.12 * 2 * s), gold);
    armbandLU.position.y = -0.04 * s;
    this.leftArm.add(armbandLU);
    // Gold bracer lower
    const bracerL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.1 * s, 0.11 * 2 * s), goldBright);
    bracerL.position.y = -0.52 * s;
    this.leftArm.add(bracerL);
    // Hand
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 1.5 * s, 0.08 * 1.5 * s, 0.08 * 1.5 * s), darkBodyLt);
    handL.position.y = -0.64 * s;
    this.leftArm.add(handL);

    // ── Ankh staff (held in left hand) ──
    // Shaft — tall gold staff
    const ankhShaft = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 2 * s, 2.0 * s, 0.02 * 2 * s), gold);
    ankhShaft.position.set(0.02 * s, -0.15 * s, 0.08 * s);
    this.leftArm.add(ankhShaft);
    // Ankh cross-bar (horizontal)
    const ankhCross = new THREE.Mesh(new THREE.BoxGeometry(0.02 * 2 * s, 0.2 * s, 0.02 * 2 * s), goldBright);
    ankhCross.position.set(0.02 * s, 0.7 * s, 0.08 * s);
    ankhCross.rotation.z = Math.PI / 2;
    this.leftArm.add(ankhCross);
    // Ankh loop (top — simplified as a square loop using 4 bars)
    const loopW = 0.14 * s;
    const loopH = 0.16 * s;
    const loopT = 0.03 * s;
    // Loop top
    const ankhLoopTop = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 2 * s, loopW, 0.015 * 2 * s), goldBright);
    ankhLoopTop.position.set(0.02 * s, 0.7 * s + loopH, 0.08 * s);
    ankhLoopTop.rotation.z = Math.PI / 2;
    this.leftArm.add(ankhLoopTop);
    // Loop left
    const ankhLoopL = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 2 * s, loopH, 0.015 * 2 * s), goldBright);
    ankhLoopL.position.set(0.02 * s - loopW * 0.5 + loopT * 0.5, 0.7 * s + loopH * 0.5, 0.08 * s);
    this.leftArm.add(ankhLoopL);
    // Loop right
    const ankhLoopR = new THREE.Mesh(new THREE.BoxGeometry(0.015 * 2 * s, loopH, 0.015 * 2 * s), goldBright);
    ankhLoopR.position.set(0.02 * s + loopW * 0.5 - loopT * 0.5, 0.7 * s + loopH * 0.5, 0.08 * s);
    this.leftArm.add(ankhLoopR);
    // Staff bottom tip
    const ankhTip = new THREE.Mesh(new THREE.BoxGeometry(0.025 * 1.4 * s, 0.08 * s, 0.025 * 1.4 * s), goldDark);
    ankhTip.position.set(0.02 * s, -1.19 * s, 0.08 * s);
    ankhTip.rotation.x = Math.PI;
    this.leftArm.add(ankhTip);

    this.leftArm.rotation.x = -0.5;
    g.add(this.leftArm);

    // Right arm (attack arm)
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.48 * s, 1.75 * s, 0);
    const armGeoR = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.65 * s, 0.1 * 2 * s), darkBody);
    armGeoR.position.y = -0.28 * s;
    this.rightArm.add(armGeoR);
    // Gold armband upper
    const armbandRU = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.07 * s, 0.12 * 2 * s), gold);
    armbandRU.position.y = -0.04 * s;
    this.rightArm.add(armbandRU);
    // Gold bracer lower
    const bracerR = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.1 * s, 0.11 * 2 * s), goldBright);
    bracerR.position.y = -0.52 * s;
    this.rightArm.add(bracerR);
    // Hand — dark clawed hand
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 1.5 * s, 0.08 * 1.5 * s, 0.08 * 1.5 * s), darkBodyLt);
    handR.position.y = -0.64 * s;
    this.rightArm.add(handR);
    // Claw details on right hand
    for (let i = 0; i < 3; i++) {
      const claw = new THREE.Mesh(new THREE.BoxGeometry(0.01 * 1.4 * s, 0.06 * s, 0.01 * 1.4 * s), goldDark);
      claw.position.set((-0.04 + i * 0.04) * s, -0.72 * s, 0.06 * s);
      claw.rotation.x = 0.3;
      this.rightArm.add(claw);
    }

    this.rightArm.rotation.x = -0.7;
    g.add(this.rightArm);

    // ══════════════════════════════════════════
    //  LEGS — with gold anklets
    // ══════════════════════════════════════════

    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.17 * s, 0.6 * s, 0);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.6 * s, 0.1 * 2 * s), darkBody);
    legL.position.y = -0.25 * s;
    this.leftLeg.add(legL);
    // Gold anklet
    const ankletL = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.07 * s, 0.12 * 2 * s), gold);
    ankletL.position.y = -0.5 * s;
    this.leftLeg.add(ankletL);
    // Foot
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 1.5 * s, 0.12 * 1.5 * s, 0.12 * 1.5 * s), darkBodyLt);
    footL.position.set(0, -0.58 * s, 0.04 * s);
    this.leftLeg.add(footL);
    g.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.17 * s, 0.6 * s, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.6 * s, 0.1 * 2 * s), darkBody);
    legR.position.y = -0.25 * s;
    this.rightLeg.add(legR);
    // Gold anklet
    const ankletR = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 2 * s, 0.07 * s, 0.12 * 2 * s), gold);
    ankletR.position.y = -0.5 * s;
    this.rightLeg.add(ankletR);
    // Foot
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.12 * 1.5 * s, 0.12 * 1.5 * s, 0.12 * 1.5 * s), darkBodyLt);
    footR.position.set(0, -0.58 * s, 0.04 * s);
    this.rightLeg.add(footR);
    g.add(this.rightLeg);

    // ══════════════════════════════════════════
    //  HP BAR — floating above the boss
    // ══════════════════════════════════════════

    this._hpBarBg = new THREE.Mesh(
      new THREE.BoxGeometry(1.0 * s, 0.06, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x333333 })
    );
    this._hpBarBg.position.set(0, 3.2 * s, 0);
    g.add(this._hpBarBg);

    this._hpBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.98 * s, 0.05, 0.07),
      new THREE.MeshBasicMaterial({ color: 0x44cc44 })
    );
    this._hpBar.position.set(0, 3.2 * s, 0);
    this._hpBarFull = 0.98 * s;
    g.add(this._hpBar);

    return g;
  }

  activate() {
    this.active = true;
    this.state = 'chase';
  }

  applyBurn(damage, interval, duration) { applyBossBurn(this, damage, interval, duration); }

  update(dt, playerPos) {
    if (!this.alive || !this.active) return;
    tickBossBurn(this, dt); if (!this.alive) return;

    const dist = this.mesh.position.distanceTo(playerPos);
    const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    dir.y = 0;
    const len = dir.length();
    if (len > 0.01) dir.divideScalar(len);

    // face player
    this.mesh.rotation.y = Math.atan2(dir.x, dir.z);

    // eye glow pulse
    this._eyeGlow += dt;
    const pulse = 0.6 + 0.4 * Math.sin(this._eyeGlow * 2.5);
    this._eyeL.material.emissiveIntensity = pulse;
    this._eyeR.material.emissiveIntensity = pulse;

    // summon timer — summons skeleton minibosses
    this.summonTimer -= dt;
    if (this.summonTimer <= 0 && this.state !== 'attack') {
      this.summonTimer = CONFIG.ANUBIS_SUMMON_INTERVAL;
      if (this.onSummon) {
        const offset = new THREE.Vector3((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6);
        this.onSummon(this.mesh.position.clone().add(offset));
      }
    }

    switch (this.state) {
      case 'idle':
        if (dist < this.aggroRange) this.state = 'chase';
        break;

      case 'chase':
        if (dist < this.attackRange) {
          this.state = 'attack';
          this.hitDealt = false;
          this._atkPhase = 1;
          this._atkTime = 0;
          this.currentAttack = Math.random() < 0.5 ? 'swipe' : 'slam';
          break;
        }
        this.mesh.position.addScaledVector(dir, this.speed * dt);
        this.mesh.position.y = 0;
        break;

      case 'attack':
        this._atkTime += dt;
        this._updateAttackAnim();
        break;
    }

    // ── ANIMATION ──
    const REST_ARM_L = -0.5; // left arm rests holding staff
    const REST_ARM_R = -0.7;
    const isMoving = this.state === 'chase';

    const targetBlend = isMoving ? 1 : 0;
    this._moveBlend += (targetBlend - this._moveBlend) * 3 * dt;
    const mb = this._moveBlend;

    // hit recoil
    if (this._hitRecoil > 0) {
      this._hitRecoil -= dt;
      const recoilAmt = Math.max(0, this._hitRecoil / 0.3);
      this.mesh.rotation.z = Math.sin(this._hitRecoil * 20) * 0.08 * recoilAmt;
    } else {
      this.mesh.rotation.z *= (1 - 5 * dt);
    }

    // walk cycle — slow heavy godlike gait
    if (isMoving) {
      this._walkCycle += dt * 2.5;
    } else {
      this._walkCycle *= (1 - 2 * dt);
    }

    const t = Math.sin(this._walkCycle);
    const t2 = Math.sin(this._walkCycle * 2);

    // idle sway
    this._idleTime += dt * (1 - mb);
    const sway = Math.sin(this._idleTime * 0.8);
    const slowSway = Math.sin(this._idleTime * 0.4);

    // legs — heavy godlike stride
    const legSwingL = t * 0.3 * mb;
    const legSwingR = -t * 0.3 * mb;
    this.leftLeg.rotation.x += (legSwingL - this.leftLeg.rotation.x) * 6 * dt;
    this.rightLeg.rotation.x += (legSwingR - this.rightLeg.rotation.x) * 6 * dt;

    // heavy stomp bob
    this.mesh.position.y = Math.max(0, -t2 * 0.07) * mb;

    // body sway
    const walkLean = t * 0.04 * mb + slowSway * 0.02 * (1 - mb);
    this.leftLeg.rotation.z = walkLean * 0.2;
    this.rightLeg.rotation.z = -walkLean * 0.2;

    // arms (only animate when not attacking)
    if (this.state !== 'attack') {
      // Left arm (staff arm) — minimal swing
      const lArmTarget = REST_ARM_L - t * 0.1 * mb + sway * 0.03 * (1 - mb);
      this.leftArm.rotation.x += (lArmTarget - this.leftArm.rotation.x) * 5 * dt;
      this.leftArm.rotation.z = (0.04 + slowSway * 0.02) * (1 - mb) + walkLean * 0.5;

      // Right arm — more swing
      const rArmTarget = REST_ARM_R + t * 0.2 * mb + sway * 0.04 * (1 - mb);
      this.rightArm.rotation.x += (rArmTarget - this.rightArm.rotation.x) * 5 * dt;
      this.rightArm.rotation.z = -(0.06 + slowSway * 0.03) * (1 - mb) - walkLean;
    }

    // ── Update HP bar ──
    const ratio = Math.max(0, this.hp / this.maxHp);
    this._hpBar.scale.x = ratio;
    this._hpBar.position.x = -(1 - ratio) * this._hpBarFull * 0.5;
    if (ratio > 0.5) {
      this._hpBar.material.color.setHex(0x44cc44);
    } else if (ratio > 0.25) {
      this._hpBar.material.color.setHex(0xcccc22);
    } else {
      this._hpBar.material.color.setHex(0xcc2222);
    }
  }

  /** Multi-phase attack — heavy divine strikes */
  _updateAttackAnim() {
    const t = this._atkTime;
    const isSlam = this.currentAttack === 'slam';
    const REST_L = -0.5;
    const REST_R = -0.7;

    // Slower, heavier timings than Pharaoh
    const WINDUP  = isSlam ? 0.5  : 0.4;
    const STRIKE  = isSlam ? 0.14 : 0.1;
    const FOLLOW  = isSlam ? 0.12 : 0.09;
    const RECOVER = isSlam ? 0.45 : 0.35;

    if (this._atkPhase === 1) {
      // ── WINDUP ──
      const p = Math.min(t / WINDUP, 1);
      const ease = p * p;
      if (isSlam) {
        // Both arms raise overhead
        this.rightArm.rotation.x = REST_R + (-2.8 - REST_R) * ease;
        this.leftArm.rotation.x = REST_L + (-2.6 - REST_L) * ease;
        this.rightArm.rotation.z = -0.2 * ease;
        this.leftArm.rotation.z = 0.2 * ease;
      } else {
        // Swipe — right arm pulls back
        this.rightArm.rotation.x = REST_R + (-0.5 - REST_R) * ease;
        this.rightArm.rotation.z = -1.3 * ease;
        this.leftArm.rotation.x = REST_L + (-0.3 - REST_L) * ease;
      }
      if (t >= WINDUP) { this._atkPhase = 2; this._atkTime = 0; }

    } else if (this._atkPhase === 2) {
      // ── STRIKE ──
      const p = Math.min(t / STRIKE, 1);
      const ease = 1 - (1 - p) * (1 - p);
      if (isSlam) {
        this.rightArm.rotation.x = -2.8 + 3.5 * ease;
        this.leftArm.rotation.x = -2.6 + 3.2 * ease;
        this.rightArm.rotation.z = -0.2 * (1 - ease);
        this.leftArm.rotation.z = 0.2 * (1 - ease);
      } else {
        this.rightArm.rotation.x = -0.5 + 0.4 * ease;
        this.rightArm.rotation.z = -1.3 + 2.6 * ease;
        this.leftArm.rotation.x = -0.3 + (-0.3 - REST_L) * ease;
      }
      if (t >= STRIKE) { this._atkPhase = 3; this._atkTime = 0; }

    } else if (this._atkPhase === 3) {
      // ── FOLLOW-THROUGH ──
      const p = Math.min(t / FOLLOW, 1);
      const ease = 1 - (1 - p) * (1 - p);
      if (isSlam) {
        this.rightArm.rotation.x = 0.7 + 0.15 * ease;
        this.leftArm.rotation.x = 0.6 + 0.1 * ease;
        this.rightArm.rotation.z = 0;
        this.leftArm.rotation.z = 0;
      } else {
        this.rightArm.rotation.x = -0.1 * (1 - ease);
        this.rightArm.rotation.z = 1.3 + 0.15 * ease;
        this.leftArm.rotation.x += (REST_L - this.leftArm.rotation.x) * ease;
      }
      if (t >= FOLLOW) { this._atkPhase = 4; this._atkTime = 0; }

    } else if (this._atkPhase === 4) {
      // ── RECOVER ──
      const p = Math.min(t / RECOVER, 1);
      const ease = p * (2 - p);
      if (isSlam) {
        this.rightArm.rotation.x = 0.85 + (REST_R - 0.85) * ease;
        this.leftArm.rotation.x = 0.7 + (REST_L - 0.7) * ease;
      } else {
        this.rightArm.rotation.x += (REST_R - this.rightArm.rotation.x) * ease;
        this.rightArm.rotation.z = 1.45 * (1 - ease);
        this.leftArm.rotation.x += (REST_L - this.leftArm.rotation.x) * ease;
      }
      if (t >= RECOVER) {
        this._atkPhase = 0;
        this.rightArm.rotation.x = REST_R;
        this.rightArm.rotation.z = 0;
        this.leftArm.rotation.x = REST_L;
        this.leftArm.rotation.z = 0;
        this.state = 'chase';
      }
    }
  }

  /** Returns damage if currently striking and in range */
  getAttackDamage(playerPos) {
    if (!this.alive || this.state !== 'attack' || this._atkPhase !== 2 || this.hitDealt) return 0;
    const dist = this.mesh.position.distanceTo(playerPos);
    const range = this.currentAttack === 'slam' ? this.attackRange + 2.0 : this.attackRange + 0.5;
    if (dist < range) {
      this.hitDealt = true;
      return this.currentAttack === 'slam' ? this.damage * 1.8 : this.damage;
    }
    return 0;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    this._hitRecoil = 0.3;

    // flash all materials red
    const mats = [];
    this.mesh.traverse(c => {
      if (c.isMesh && c.material && !mats.includes(c.material)) mats.push(c.material);
    });
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(origColors[i])), 80);

    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }

  getHpRatio() {
    return Math.max(0, this.hp / this.maxHp);
  }

  remove() {
    if (this.mesh) this.scene.remove(this.mesh);
  }
}

/**
 * Selket boss — half-human, half-scorpion goddess. Dungeon level 15+.
 * AI: chases → stings → flees 10s to reload → shockwave every 50s.
 */
export class SelketBoss {
  constructor(scene, position) {
    this.scene = scene;
    this.alive = true;
    this.active = false;
    this.name = 'SELKET';

    this.maxHp = CONFIG.SELKET_HP;
    this.hp = this.maxHp;
    this.damage = CONFIG.SELKET_DAMAGE;
    this.speed = CONFIG.SELKET_SPEED;
    this.attackSpeed = CONFIG.SELKET_ATTACK_SPEED;
    this.attackRange = CONFIG.SELKET_ATTACK_RANGE;
    this.aggroRange = CONFIG.SELKET_AGGRO_RANGE;
    this.gold = CONFIG.SELKET_GOLD;
    { const dm = CONFIG._diffMult; if (dm) { this.maxHp = Math.round(this.maxHp * dm.bossHp); this.hp = this.maxHp; this.damage *= dm.bossDmg; } }
    initBossBurn(this);

    this.state = 'idle';
    this.hitDealt = false;
    this._atkPhase = 0;
    this._atkTime = 0;
    this._walkCycle = 0;
    this._idleTime = 0;
    this._moveBlend = 0;
    this._hitRecoil = 0;
    this._eyeGlow = 0;

    // Selket-specific
    this.stingReloadTimer = 0;
    this.shockwaveTimer = CONFIG.SELKET_SHOCKWAVE_INTERVAL;
    this.fleeDir = null;
    this.onShockwave = null; // callback set by Game.js
    this._shockwaveAnimTime = 0;

    this.mesh = this._build();
    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
    scene.add(this.mesh);

    this.spawnPos = position.clone();
    this._bossRadius = 1.5; // collision radius for wall checks
  }

  _build() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'dark');

    const chitin     = M(0x661122);
    const chitinDk   = M(0x1a0a0a);
    const chitinLt   = M(0x882233);
    const gold       = M(0xddaa33);
    const goldBright = M(0xffcc44);
    const skin       = M(0xcc9966);
    const skinDk     = M(0x996644);
    const black      = M(0x0a0a0a);
    const eyeMat     = new THREE.MeshLambertMaterial({ color: 0xffaa22, emissive: 0xff8800, emissiveIntensity: 0.9, flatShading: true });

    const s = 2.0;

    // ══════════════════════════════════════════
    //  HUMAN UPPER BODY
    // ══════════════════════════════════════════

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22 * 1.5 * s, 0.25 * 1.5 * s, 0.22 * 1.5 * s), skin);
    head.position.set(0, 2.3 * s, 0);
    g.add(head);

    // Egyptian headdress
    const headdress = new THREE.Mesh(new THREE.BoxGeometry(0.28 * 2 * s, 0.12 * s, 0.28 * 2 * s), gold);
    headdress.position.set(0, 2.55 * s, 0);
    g.add(headdress);
    const hdSideL = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.45 * s, 0.06 * 2 * s), gold);
    hdSideL.position.set(-0.28 * s, 2.2 * s, 0);
    g.add(hdSideL);
    const hdSideR = new THREE.Mesh(new THREE.BoxGeometry(0.06 * 2 * s, 0.45 * s, 0.06 * 2 * s), gold);
    hdSideR.position.set(0.28 * s, 2.2 * s, 0);
    g.add(hdSideR);
    // Scorpion crest on headdress
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.15 * s, 0.06 * s), chitinLt);
    crest.position.set(0, 2.68 * s, 0.1 * s);
    g.add(crest);

    // Amber eyes
    const eyeGeo = new THREE.BoxGeometry(0.04 * 1.5 * s, 0.04 * 1.5 * s, 0.04 * 1.5 * s);
    this._eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    this._eyeL.position.set(-0.1 * s, 2.32 * s, 0.2 * s);
    g.add(this._eyeL);
    this._eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    this._eyeR.position.set(0.1 * s, 2.32 * s, 0.2 * s);
    g.add(this._eyeR);
    // Kohl
    const kohlGeo = new THREE.BoxGeometry(0.06 * 2 * s, 0.02, 0.06 * 2 * s);
    const kohlL = new THREE.Mesh(kohlGeo, black);
    kohlL.position.set(-0.1 * s, 2.3 * s, 0.21 * s);
    g.add(kohlL);
    const kohlR = new THREE.Mesh(kohlGeo, black);
    kohlR.position.set(0.1 * s, 2.3 * s, 0.21 * s);
    g.add(kohlR);

    // Gold collar / necklace
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.35 * 2 * s, 0.1 * s, 0.35 * 2 * s), goldBright);
    collar.position.set(0, 2.0 * s, 0);
    g.add(collar);

    // Torso (human female)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.3 * 2 * s, 0.6 * s, 0.25 * 2 * s), skin);
    torso.position.set(0, 1.65 * s, 0);
    g.add(torso);
    // Wrap / garment
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.31 * 2 * s, 0.3 * s, 0.26 * 2 * s), chitin);
    wrap.position.set(0, 1.5 * s, 0);
    g.add(wrap);

    // Arms
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.42 * s, 1.85 * s, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.55 * s, 0.1 * 2 * s), skin);
    armL.position.y = -0.22 * s;
    this.leftArm.add(armL);
    const bracerL = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.1 * s, 0.11 * 2 * s), gold);
    bracerL.position.y = -0.42 * s;
    this.leftArm.add(bracerL);
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 1.5 * s, 0.08 * 1.5 * s, 0.08 * 1.5 * s), skinDk);
    handL.position.y = -0.52 * s;
    this.leftArm.add(handL);
    this.leftArm.rotation.x = -0.5;
    g.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.42 * s, 1.85 * s, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.1 * 2 * s, 0.55 * s, 0.1 * 2 * s), skin);
    armR.position.y = -0.22 * s;
    this.rightArm.add(armR);
    const bracerR = new THREE.Mesh(new THREE.BoxGeometry(0.11 * 2 * s, 0.1 * s, 0.11 * 2 * s), gold);
    bracerR.position.y = -0.42 * s;
    this.rightArm.add(bracerR);
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.08 * 1.5 * s, 0.08 * 1.5 * s, 0.08 * 1.5 * s), skinDk);
    handR.position.y = -0.52 * s;
    this.rightArm.add(handR);
    this.rightArm.rotation.x = -0.5;
    g.add(this.rightArm);

    // ══════════════════════════════════════════
    //  SCORPION LOWER BODY
    // ══════════════════════════════════════════

    // Abdomen — wide segmented body
    const abdomen = new THREE.Mesh(new THREE.BoxGeometry(0.5 * 2 * s, 0.35 * s, 0.8 * s), chitin);
    abdomen.position.set(0, 0.9 * s, -0.3 * s);
    g.add(abdomen);
    // Segmented lines
    for (let i = 0; i < 4; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.51 * 2 * s, 0.03, 0.03), chitinDk);
      seg.position.set(0, 0.75 * s + i * 0.1 * s, -0.3 * s);
      g.add(seg);
    }
    // Rear abdomen (tapers)
    const rearAbd = new THREE.Mesh(new THREE.BoxGeometry(0.35 * 2 * s, 0.3 * s, 0.6 * s), chitinLt);
    rearAbd.position.set(0, 0.85 * s, -0.9 * s);
    g.add(rearAbd);

    // 8 legs (4 pairs) — segmented chitin legs
    for (let pair = 0; pair < 4; pair++) {
      for (const sx of [-1, 1]) {
        const legZ = -0.1 * s - pair * 0.3 * s;
        const legGroup = new THREE.Group();
        legGroup.position.set(sx * 0.55 * s, 0.75 * s, legZ);
        // upper segment
        const upperLeg = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.5 * s, 0.06 * s), chitin);
        upperLeg.position.set(sx * 0.15 * s, -0.15 * s, 0);
        upperLeg.rotation.z = sx * 0.6;
        legGroup.add(upperLeg);
        // lower segment
        const lowerLeg = new THREE.Mesh(new THREE.BoxGeometry(0.04 * s, 0.5 * s, 0.04 * s), chitinDk);
        lowerLeg.position.set(sx * 0.4 * s, -0.5 * s, 0);
        lowerLeg.rotation.z = sx * -0.3;
        legGroup.add(lowerLeg);
        g.add(legGroup);
      }
    }

    // ══════════════════════════════════════════
    //  TAIL — large curved scorpion tail over back
    // ══════════════════════════════════════════

    this.tail = new THREE.Group();
    this.tail.position.set(0, 1.2 * s, -1.1 * s);
    // Tail segments curving upward and forward
    const tailSegs = [
      { y: 0, z: 0, h: 0.3, w: 0.18 },
      { y: 0.35, z: 0.05, h: 0.3, w: 0.15 },
      { y: 0.65, z: 0.15, h: 0.3, w: 0.13 },
      { y: 0.9, z: 0.3, h: 0.25, w: 0.11 },
      { y: 1.05, z: 0.5, h: 0.2, w: 0.09 },
    ];
    for (const seg of tailSegs) {
      const piece = new THREE.Mesh(
        new THREE.BoxGeometry(seg.w * s, seg.h * s, seg.w * s), chitin
      );
      piece.position.set(0, seg.y * s, seg.z * s);
      this.tail.add(piece);
    }
    // Stinger
    const stinger = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.15 * s, 0.06 * s), chitinDk);
    stinger.position.set(0, 1.2 * s, 0.65 * s);
    this.tail.add(stinger);
    const stingerTip = new THREE.Mesh(
      new THREE.BoxGeometry(0.04 * s, 0.08 * s, 0.04 * s),
      new THREE.MeshLambertMaterial({ color: 0xff4400, emissive: 0xff2200, emissiveIntensity: 0.6, flatShading: true })
    );
    stingerTip.position.set(0, 1.28 * s, 0.68 * s);
    this.tail.add(stingerTip);
    g.add(this.tail);

    // ══════════════════════════════════════════
    //  PINCERS — two front claws
    // ══════════════════════════════════════════

    for (const sx of [-1, 1]) {
      const pincer = new THREE.Group();
      pincer.position.set(sx * 0.5 * s, 1.1 * s, 0.4 * s);
      // arm
      const pArm = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.4 * s, 0.08 * s), chitin);
      pArm.position.set(sx * 0.1 * s, -0.1 * s, 0);
      pArm.rotation.z = sx * 0.4;
      pincer.add(pArm);
      // claw upper
      const clawU = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.2 * s, 0.12 * s), chitinLt);
      clawU.position.set(sx * 0.25 * s, -0.35 * s, 0.05 * s);
      clawU.rotation.z = sx * 0.3;
      pincer.add(clawU);
      // claw lower
      const clawD = new THREE.Mesh(new THREE.BoxGeometry(0.06 * s, 0.15 * s, 0.10 * s), chitin);
      clawD.position.set(sx * 0.25 * s, -0.35 * s, -0.05 * s);
      clawD.rotation.z = sx * 0.5;
      pincer.add(clawD);
      g.add(pincer);
    }

    // ══════════════════════════════════════════
    //  HP BAR
    // ══════════════════════════════════════════

    const hpBarW = 1.6 * s;
    this._hpBarFull = hpBarW;
    const hpBg = new THREE.Mesh(new THREE.BoxGeometry(hpBarW + 0.1, 0.12, 0.05), M(0x111111));
    hpBg.position.set(0, 2.85 * s, 0);
    g.add(hpBg);
    this._hpBar = new THREE.Mesh(
      new THREE.BoxGeometry(hpBarW, 0.08, 0.06),
      new THREE.MeshBasicMaterial({ color: 0x44cc44 })
    );
    this._hpBar.position.set(0, 2.85 * s, 0.01);
    g.add(this._hpBar);

    return g;
  }

  activate() {
    this.active = true;
    this.state = 'chase';
  }

  _collideWalls(wallBoxes) {
    if (!wallBoxes) return;
    const px = this.mesh.position.x;
    const pz = this.mesh.position.z;
    const r = this._bossRadius;
    for (const b of wallBoxes) {
      const cx = Math.max(b.minX, Math.min(px, b.maxX));
      const cz = Math.max(b.minZ, Math.min(pz, b.maxZ));
      const dx = px - cx;
      const dz = pz - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = r - dist;
        this.mesh.position.x += (dx / dist) * push;
        this.mesh.position.z += (dz / dist) * push;
      }
    }
  }

  applyBurn(damage, interval, duration) { applyBossBurn(this, damage, interval, duration); }

  update(dt, playerPos, wallBoxes) {
    if (!this.alive || !this.active) return;
    tickBossBurn(this, dt); if (!this.alive) return;

    const dist = this.mesh.position.distanceTo(playerPos);
    const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    dir.y = 0;
    const len = dir.length();
    if (len > 0.01) dir.divideScalar(len);

    // eye glow pulse
    this._eyeGlow += dt;
    const pulse = 0.6 + 0.4 * Math.sin(this._eyeGlow * 3);
    this._eyeL.material.emissiveIntensity = pulse;
    this._eyeR.material.emissiveIntensity = pulse;

    // shockwave timer
    this.shockwaveTimer -= dt;
    if (this.shockwaveTimer <= 0 && this.state !== 'shockwave') {
      this.state = 'shockwave';
      this._shockwaveAnimTime = 0;
      this.shockwaveTimer = CONFIG.SELKET_SHOCKWAVE_INTERVAL;
    }

    switch (this.state) {
      case 'idle':
        if (dist < this.aggroRange) this.state = 'chase';
        break;

      case 'chase':
        // face player
        this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        if (dist < this.attackRange) {
          this.state = 'attack';
          this.hitDealt = false;
          this._atkPhase = 1;
          this._atkTime = 0;
          break;
        }
        this.mesh.position.addScaledVector(dir, this.speed * dt);
        this.mesh.position.y = 0;
        break;

      case 'attack':
        this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        this._atkTime += dt;
        this._updateAttackAnim();
        break;

      case 'fleeing':
        this.stingReloadTimer -= dt;
        // move away from player
        if (!this.fleeDir) {
          this.fleeDir = dir.clone().negate();
          this.fleeDir.x += (Math.random() - 0.5) * 0.5;
          this.fleeDir.z += (Math.random() - 0.5) * 0.5;
          this.fleeDir.normalize();
        }
        this.mesh.rotation.y = Math.atan2(-dir.x, -dir.z);
        this.mesh.position.addScaledVector(this.fleeDir, CONFIG.SELKET_FLEE_SPEED * dt);
        this.mesh.position.y = 0;
        if (this.stingReloadTimer <= 0) {
          this.state = 'chase';
          this.fleeDir = null;
        }
        break;

      case 'shockwave':
        this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
        this._shockwaveAnimTime += dt;
        // brief wind-up: raise tail high
        const swP = Math.min(this._shockwaveAnimTime / 0.4, 1);
        this.tail.rotation.x = -0.8 * swP;
        if (this._shockwaveAnimTime >= 0.8) {
          this.tail.rotation.x = 0;
          if (this.onShockwave) this.onShockwave();
          this.state = 'chase';
        }
        break;
    }

    // wall collision
    this._collideWalls(wallBoxes);

    // ── ANIMATION ──
    const REST_ARM = -0.5;
    const isMoving = this.state === 'chase' || this.state === 'fleeing';

    const targetBlend = isMoving ? 1 : 0;
    this._moveBlend += (targetBlend - this._moveBlend) * 4 * dt;
    const mb = this._moveBlend;

    // hit recoil
    if (this._hitRecoil > 0) {
      this._hitRecoil -= dt;
      const recoilAmt = Math.max(0, this._hitRecoil / 0.3);
      this.mesh.rotation.z = Math.sin(this._hitRecoil * 25) * 0.08 * recoilAmt;
    } else {
      this.mesh.rotation.z *= (1 - 6 * dt);
    }

    // walk cycle
    if (isMoving) {
      this._walkCycle += dt * 4;
    } else {
      this._walkCycle *= (1 - 2 * dt);
    }

    const t = Math.sin(this._walkCycle);

    // idle sway
    this._idleTime += dt * (1 - mb);
    const sway = Math.sin(this._idleTime * 1.0);

    // arms (when not attacking)
    if (this.state !== 'attack' && this.state !== 'shockwave') {
      const lArmTarget = REST_ARM - t * 0.15 * mb + sway * 0.04 * (1 - mb);
      const rArmTarget = REST_ARM + t * 0.15 * mb + sway * 0.04 * (1 - mb);
      this.leftArm.rotation.x += (lArmTarget - this.leftArm.rotation.x) * 6 * dt;
      this.rightArm.rotation.x += (rArmTarget - this.rightArm.rotation.x) * 6 * dt;
    }

    // tail gentle sway (when not shockwave)
    if (this.state !== 'shockwave') {
      this.tail.rotation.x = Math.sin(this._idleTime * 0.6) * 0.05;
      this.tail.rotation.z = Math.sin(this._walkCycle * 0.5) * 0.03 * mb;
    }

    // body bob while moving
    this.mesh.position.y = Math.max(0, Math.abs(Math.sin(this._walkCycle * 2)) * 0.04) * mb;

    // ── Update HP bar ──
    const ratio = Math.max(0, this.hp / this.maxHp);
    this._hpBar.scale.x = ratio;
    this._hpBar.position.x = -(1 - ratio) * this._hpBarFull * 0.5;
    if (ratio > 0.5) {
      this._hpBar.material.color.setHex(0x44cc44);
    } else if (ratio > 0.25) {
      this._hpBar.material.color.setHex(0xcccc22);
    } else {
      this._hpBar.material.color.setHex(0xcc2222);
    }
  }

  /** Sting attack animation — tail strikes forward */
  _updateAttackAnim() {
    const t = this._atkTime;
    const REST = -0.5;

    const WINDUP  = 0.3;
    const STRIKE  = 0.1;
    const FOLLOW  = 0.08;
    const RECOVER = 0.25;

    if (this._atkPhase === 1) {
      const p = Math.min(t / WINDUP, 1);
      const ease = p * p;
      this.tail.rotation.x = -0.6 * ease;
      this.leftArm.rotation.x = REST + (-1.2 - REST) * ease;
      this.rightArm.rotation.x = REST + (-1.2 - REST) * ease;
      if (t >= WINDUP) { this._atkPhase = 2; this._atkTime = 0; }

    } else if (this._atkPhase === 2) {
      const p = Math.min(t / STRIKE, 1);
      const ease = 1 - (1 - p) * (1 - p);
      this.tail.rotation.x = -0.6 + 1.2 * ease;
      this.leftArm.rotation.x = -1.2 + 0.8 * ease;
      this.rightArm.rotation.x = -1.2 + 0.8 * ease;
      if (t >= STRIKE) { this._atkPhase = 3; this._atkTime = 0; }

    } else if (this._atkPhase === 3) {
      const p = Math.min(t / FOLLOW, 1);
      this.tail.rotation.x = 0.6 - 0.3 * p;
      if (t >= FOLLOW) { this._atkPhase = 4; this._atkTime = 0; }

    } else if (this._atkPhase === 4) {
      const p = Math.min(t / RECOVER, 1);
      const ease = p * (2 - p);
      this.tail.rotation.x = 0.3 * (1 - ease);
      this.leftArm.rotation.x += (REST - this.leftArm.rotation.x) * ease;
      this.rightArm.rotation.x += (REST - this.rightArm.rotation.x) * ease;
      if (t >= RECOVER) {
        this._atkPhase = 0;
        this.tail.rotation.x = 0;
        this.leftArm.rotation.x = REST;
        this.rightArm.rotation.x = REST;
        this.state = 'fleeing';
        this.stingReloadTimer = CONFIG.SELKET_STING_RELOAD;
        this.fleeDir = null;
      }
    }
  }

  getAttackDamage(playerPos) {
    if (!this.alive || this.state !== 'attack' || this._atkPhase !== 2 || this.hitDealt) return 0;
    const dist = this.mesh.position.distanceTo(playerPos);
    if (dist < this.attackRange + 1.0) {
      this.hitDealt = true;
      return this.damage;
    }
    return 0;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    this._hitRecoil = 0.3;

    const mats = [];
    this.mesh.traverse(c => {
      if (c.isMesh && c.material && !mats.includes(c.material)) mats.push(c.material);
    });
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(origColors[i])), 80);

    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    this.scene.remove(this.mesh);
  }

  getHpRatio() {
    return Math.max(0, this.hp / this.maxHp);
  }

  remove() {
    if (this.mesh) this.scene.remove(this.mesh);
  }
}

/**
 * SethBoss — God of Chaos. Dungeon 20 left corridor.
 */
export class SethBoss {
  constructor(scene, position) {
    this.scene = scene; this.alive = true; this.active = false;
    this.name = 'SETH — GOD OF CHAOS';
    this.maxHp = CONFIG.SETH_HP; this.hp = this.maxHp;
    this.damage = CONFIG.SETH_DAMAGE; this.speed = CONFIG.SETH_SPEED;
    this.attackRange = CONFIG.SETH_ATTACK_RANGE; this.aggroRange = CONFIG.SETH_AGGRO_RANGE;
    this.gold = CONFIG.SETH_GOLD;
    { const dm = CONFIG._diffMult; if (dm) { this.maxHp = Math.round(this.maxHp * dm.bossHp); this.hp = this.maxHp; this.damage *= dm.bossDmg; } }
    initBossBurn(this);
    this.state = 'idle'; this._atkPhase = 0; this._atkTime = 0; this.hitDealt = false;
    this._walkCycle = 0; this._idleTime = 0; this._moveBlend = 0; this._hitRecoil = 0;
    this._sandstormTimer = CONFIG.SETH_SANDSTORM_INTERVAL; this._chaosBoltTimer = 8;
    this._sandstormActive = false; this._sandstormTime = 0; this._sandstormGroup = null; this._sandstormDmgTimer = 0;
    this.chaosbolts = []; this._beamDamageQueue = 0;
    this.mesh = this._buildSeth();
    this.mesh.position.copy(position); this.mesh.position.y = 0;
    scene.add(this.mesh); this.spawnPos = position.clone();
  }

  _buildSeth() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'metal');
    const darkRed = M(0x881122); const black = M(0x111111);
    const gold = M(0xddaa33); const goldDk = M(0x997711); const skin = M(0x662222);
    const eyeMat = new THREE.MeshLambertMaterial({ color: 0xff2200, emissive: 0xff0000, emissiveIntensity: 0.9, flatShading: true });
    const s = 2.4;
    // head
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.22*s, 0.22*s, 0.22*s), darkRed);
    skull.position.y = 1.92*s; g.add(skull);
    const snout1 = new THREE.Mesh(new THREE.BoxGeometry(0.12*s, 0.1*s, 0.18*s), darkRed);
    snout1.position.set(0, 1.85*s, 0.18*s); g.add(snout1);
    const snout2 = new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.08*s, 0.14*s), skin);
    snout2.position.set(0, 1.82*s, 0.3*s); snout2.rotation.x = -0.2; g.add(snout2);
    const snoutTip = new THREE.Mesh(new THREE.BoxGeometry(0.08*s, 0.06*s, 0.1*s), skin);
    snoutTip.position.set(0, 1.8*s, 0.4*s); snoutTip.rotation.x = -0.3; g.add(snoutTip);
    for (const sx of [-1, 1]) {
      const earBase = new THREE.Mesh(new THREE.BoxGeometry(0.06*s, 0.18*s, 0.06*s), darkRed);
      earBase.position.set(sx*0.12*s, 2.12*s, -0.02*s); g.add(earBase);
      const earTop = new THREE.Mesh(new THREE.BoxGeometry(0.08*s, 0.12*s, 0.04*s), darkRed);
      earTop.position.set(sx*0.12*s, 2.28*s, -0.02*s); g.add(earTop);
      const earTip = new THREE.Mesh(new THREE.BoxGeometry(0.06*s, 0.06*s, 0.04*s), black);
      earTip.position.set(sx*0.12*s, 2.36*s, -0.02*s); g.add(earTip);
    }
    const eyeGeo = new THREE.BoxGeometry(0.04*s, 0.04*s, 0.04*s);
    g.add(Object.assign(new THREE.Mesh(eyeGeo, eyeMat), { position: new THREE.Vector3(-0.08*s, 1.95*s, 0.12*s) }));
    g.add(Object.assign(new THREE.Mesh(eyeGeo, eyeMat), { position: new THREE.Vector3(0.08*s, 1.95*s, 0.12*s) }));
    // torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.35*s, 0.8*s, 0.3*s), darkRed);
    torso.position.y = 1.2*s; g.add(torso);
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.3*s, 0.3*s, 0.06*s), gold);
    chest.position.set(0, 1.35*s, 0.18*s); g.add(chest);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.38*s, 0.08*s, 0.34*s), gold);
    belt.position.y = 0.78*s; g.add(belt);
    const kilt = new THREE.Mesh(new THREE.BoxGeometry(0.32*s, 0.3*s, 0.28*s), black);
    kilt.position.y = 0.6*s; g.add(kilt);
    // arms
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.28*s, 1.3*s, 0);
    this.leftArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.55*s, 0.1*s), darkRed), { position: new THREE.Vector3(0, -0.22*s, 0) }));
    this.leftArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.08*s, 0.08*s, 0.08*s), skin), { position: new THREE.Vector3(0, -0.52*s, 0) }));
    this.leftArm.rotation.x = -0.7; g.add(this.leftArm);
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.28*s, 1.3*s, 0);
    this.rightArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.55*s, 0.1*s), darkRed), { position: new THREE.Vector3(0, -0.22*s, 0) }));
    this.rightArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.08*s, 0.08*s, 0.08*s), skin), { position: new THREE.Vector3(0, -0.52*s, 0) }));
    const scepter = new THREE.Mesh(new THREE.BoxGeometry(0.04*s, 0.8*s, 0.04*s), gold);
    scepter.position.y = -0.8*s; this.rightArm.add(scepter);
    const scepterHead = new THREE.Mesh(new THREE.BoxGeometry(0.08*s, 0.08*s, 0.06*s), goldDk);
    scepterHead.position.y = -1.2*s; this.rightArm.add(scepterHead);
    this.rightArm.rotation.x = -0.7; g.add(this.rightArm);
    // legs
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.12*s, 0.42*s, 0);
    this.leftLeg.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.5*s, 0.1*s), darkRed), { position: new THREE.Vector3(0, -0.2*s, 0) }));
    this.leftLeg.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.12*s, 0.06*s, 0.14*s), black), { position: new THREE.Vector3(0, -0.48*s, 0.02*s) }));
    g.add(this.leftLeg);
    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.12*s, 0.42*s, 0);
    this.rightLeg.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.5*s, 0.1*s), darkRed), { position: new THREE.Vector3(0, -0.2*s, 0) }));
    this.rightLeg.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.12*s, 0.06*s, 0.14*s), black), { position: new THREE.Vector3(0, -0.48*s, 0.02*s) }));
    g.add(this.rightLeg);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.16*s, 0.08*s, 0.16*s), gold);
      p.position.set(sx*0.3*s, 1.58*s, 0); g.add(p);
    }
    return g;
  }

  activate() { this.active = true; this.state = 'chase'; }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount; this._hitRecoil = 0.3;
    const mats = [];
    this.mesh.traverse(c => { if (c.isMesh && c.material && !mats.includes(c.material)) mats.push(c.material); });
    const orig = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(orig[i])), 80);
    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    for (const b of this.chaosbolts) this.scene.remove(b.mesh);
    this.chaosbolts.length = 0;
    if (this._sandstormGroup) { this.scene.remove(this._sandstormGroup); this._sandstormGroup = null; }
    this.scene.remove(this.mesh);
  }

  applyBurn(damage, interval, duration) { applyBossBurn(this, damage, interval, duration); }

  update(dt, playerPos) {
    if (!this.alive || !this.active) return;
    tickBossBurn(this, dt); if (!this.alive) return;
    const dist = this.mesh.position.distanceTo(playerPos);
    const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    dir.y = 0; const len = dir.length(); if (len > 0.01) dir.divideScalar(len);
    this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this._sandstormTimer -= dt; this._chaosBoltTimer -= dt;
    if (this._sandstormTimer <= 0 && !this._sandstormActive && this.state !== 'attack') {
      this._sandstormTimer = CONFIG.SETH_SANDSTORM_INTERVAL;
      this._sandstormActive = true; this._sandstormTime = 0; this._sandstormDmgTimer = 0;
      const sg = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: 0xccaa66, transparent: true, opacity: 0.4 });
      for (let i = 0; i < 12; i++) {
        const a = (i/12)*Math.PI*2; const r = CONFIG.SETH_SANDSTORM_RANGE*0.6;
        const s = new THREE.Mesh(new THREE.BoxGeometry(1.5, 3, 0.5), mat.clone());
        s.position.set(Math.cos(a)*r, 1.5, Math.sin(a)*r); s.rotation.y = a; sg.add(s);
      }
      sg.position.copy(this.mesh.position); this.scene.add(sg); this._sandstormGroup = sg;
    }
    if (this._sandstormActive) {
      this._sandstormTime += dt; this._sandstormDmgTimer -= dt;
      if (this._sandstormGroup) {
        this._sandstormGroup.position.copy(this.mesh.position);
        this._sandstormGroup.rotation.y += dt * 3;
        const alpha = Math.max(0, 1 - this._sandstormTime / 3);
        this._sandstormGroup.traverse(c => { if (c.isMesh && c.material.transparent) c.material.opacity = 0.4 * alpha; });
      }
      if (this._sandstormDmgTimer <= 0 && playerPos.distanceTo(this.mesh.position) < CONFIG.SETH_SANDSTORM_RANGE) {
        this._beamDamageQueue += CONFIG.SETH_SANDSTORM_DAMAGE; this._sandstormDmgTimer = 1;
      }
      if (this._sandstormTime > 3) {
        this._sandstormActive = false;
        if (this._sandstormGroup) { this.scene.remove(this._sandstormGroup); this._sandstormGroup = null; }
      }
    }
    if (this._chaosBoltTimer <= 0 && this.state !== 'attack') {
      this._chaosBoltTimer = 8;
      const origin = this.mesh.position.clone(); origin.y += 2.5;
      const bDir = new THREE.Vector3().subVectors(playerPos, origin); bDir.y = 0; bDir.normalize();
      const bMat = new THREE.MeshLambertMaterial({ color: 0xff2222, emissive: 0xcc0000, emissiveIntensity: 0.8, flatShading: true });
      const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.6), bMat);
      bolt.position.copy(origin); bolt.lookAt(origin.clone().add(bDir));
      this.scene.add(bolt); this.chaosbolts.push({ mesh: bolt, dir: bDir, life: 4, hit: false });
    }
    for (let i = this.chaosbolts.length - 1; i >= 0; i--) {
      const b = this.chaosbolts[i];
      b.mesh.position.addScaledVector(b.dir, CONFIG.SETH_CHAOS_BOLT_SPEED * dt);
      b.life -= dt;
      if (!b.hit && b.mesh.position.distanceTo(playerPos) < 1.2) {
        b.hit = true; this._beamDamageQueue += CONFIG.SETH_CHAOS_BOLT_DAMAGE;
        this.scene.remove(b.mesh); this.chaosbolts.splice(i, 1); continue;
      }
      if (b.life <= 0) { this.scene.remove(b.mesh); this.chaosbolts.splice(i, 1); }
    }
    switch (this.state) {
      case 'idle': if (dist < this.aggroRange) this.state = 'chase'; break;
      case 'chase':
        if (dist < this.attackRange) { this.state = 'attack'; this.hitDealt = false; this._atkPhase = 1; this._atkTime = 0; break; }
        this.mesh.position.addScaledVector(dir, this.speed * dt); this.mesh.position.y = 0; break;
      case 'attack': this._atkTime += dt; this._updateSethAttack(); break;
    }
    this._animateSeth(dt);
  }

  _updateSethAttack() {
    const t = this._atkTime; const REST = -0.7;
    const WINDUP = 0.3, STRIKE = 0.1, FOLLOW = 0.08, RECOVER = 0.25;
    if (this._atkPhase === 1) {
      const p = Math.min(t/WINDUP, 1);
      this.rightArm.rotation.x = REST + (-2.6-REST)*p*p; this.leftArm.rotation.x = REST + (-2.4-REST)*p*p;
      if (t >= WINDUP) { this._atkPhase = 2; this._atkTime = 0; }
    } else if (this._atkPhase === 2) {
      const p = Math.min(t/STRIKE, 1); const ease = 1-(1-p)*(1-p);
      this.rightArm.rotation.x = -2.6 + 3.2*ease; this.leftArm.rotation.x = -2.4 + 3.0*ease;
      if (t >= STRIKE) { this._atkPhase = 3; this._atkTime = 0; }
    } else if (this._atkPhase === 3) {
      if (t >= FOLLOW) { this._atkPhase = 4; this._atkTime = 0; }
    } else if (this._atkPhase === 4) {
      const p = Math.min(t/RECOVER, 1); const ease = p*(2-p);
      this.rightArm.rotation.x = 0.75 + (REST-0.75)*ease; this.leftArm.rotation.x = 0.7 + (REST-0.7)*ease;
      if (t >= RECOVER) { this._atkPhase = 0; this.rightArm.rotation.x = REST; this.leftArm.rotation.x = REST; this.state = 'chase'; }
    }
  }

  _animateSeth(dt) {
    const isMoving = this.state === 'chase';
    this._moveBlend += ((isMoving?1:0) - this._moveBlend)*4*dt;
    if (this._hitRecoil > 0) { this._hitRecoil -= dt; this.mesh.rotation.z = Math.sin(this._hitRecoil*25)*0.1*Math.max(0,this._hitRecoil/0.3); }
    else this.mesh.rotation.z *= (1-6*dt);
    if (isMoving) this._walkCycle += dt*4; else this._walkCycle *= (1-2*dt);
    const t = Math.sin(this._walkCycle); this._idleTime += dt*(1-this._moveBlend);
    if (this.state !== 'attack') {
      this.leftLeg.rotation.x = t*0.4*this._moveBlend; this.rightLeg.rotation.x = -t*0.4*this._moveBlend;
      const R=-0.7;
      this.leftArm.rotation.x += (R-t*0.25*this._moveBlend-this.leftArm.rotation.x)*6*dt;
      this.rightArm.rotation.x += (R+t*0.2*this._moveBlend-this.rightArm.rotation.x)*6*dt;
    }
  }

  getAttackDamage(playerPos) {
    let dmg = this._beamDamageQueue; this._beamDamageQueue = 0;
    if (this.state === 'attack' && this._atkPhase === 2 && !this.hitDealt) {
      if (this.mesh.position.distanceTo(playerPos) < this.attackRange+1.5) { this.hitDealt = true; dmg += this.damage; }
    }
    return dmg;
  }
  getHpRatio() { return Math.max(0, this.hp / this.maxHp); }
  remove() {
    for (const b of this.chaosbolts) this.scene.remove(b.mesh); this.chaosbolts.length = 0;
    if (this._sandstormGroup) { this.scene.remove(this._sandstormGroup); this._sandstormGroup = null; }
    if (this.mesh) this.scene.remove(this.mesh);
  }
}

/**
 * HorusBoss — God of War. Dungeon 20 right corridor.
 */
export class HorusBoss {
  constructor(scene, position) {
    this.scene = scene; this.alive = true; this.active = false;
    this.name = 'HORUS — GOD OF WAR';
    this.maxHp = CONFIG.HORUS_HP; this.hp = this.maxHp;
    this.damage = CONFIG.HORUS_DAMAGE; this.speed = CONFIG.HORUS_SPEED;
    this.attackRange = CONFIG.HORUS_ATTACK_RANGE; this.aggroRange = CONFIG.HORUS_AGGRO_RANGE;
    this.gold = CONFIG.HORUS_GOLD;
    { const dm = CONFIG._diffMult; if (dm) { this.maxHp = Math.round(this.maxHp * dm.bossHp); this.hp = this.maxHp; this.damage *= dm.bossDmg; } }
    initBossBurn(this);
    this.state = 'idle'; this._atkPhase = 0; this._atkTime = 0; this._slashSide = 1; this.hitDealt = false;
    this._walkCycle = 0; this._idleTime = 0; this._moveBlend = 0; this._hitRecoil = 0;
    this._solarBeamTimer = CONFIG.HORUS_SOLAR_BEAM_INTERVAL; this._diveTimer = 20;
    this._diving = false; this._diveTime = 0; this._diveTarget = new THREE.Vector3();
    this._beamDamageQueue = 0; this._solarBeams = [];
    this.mesh = this._buildHorus();
    this.mesh.position.copy(position); this.mesh.position.y = 0;
    scene.add(this.mesh); this.spawnPos = position.clone();
  }

  _buildHorus() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'metal');
    const gold = M(0xddaa33); const goldBright = M(0xffcc33); const goldDk = M(0x997711);
    const blue = M(0x2244aa); const white = M(0xeeeedd); const black = M(0x111111);
    const eyeMat = new THREE.MeshLambertMaterial({ color: 0xffcc00, emissive: 0xffaa00, emissiveIntensity: 0.9, flatShading: true });
    const s = 2.3;
    // falcon head
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.2*s, 0.2*s, 0.2*s), white);
    skull.position.y = 1.92*s; g.add(skull);
    const beak1 = new THREE.Mesh(new THREE.BoxGeometry(0.08*s, 0.06*s, 0.16*s), goldDk);
    beak1.position.set(0, 1.88*s, 0.16*s); g.add(beak1);
    const beakTip = new THREE.Mesh(new THREE.BoxGeometry(0.06*s, 0.04*s, 0.1*s), goldDk);
    beakTip.position.set(0, 1.86*s, 0.28*s); beakTip.rotation.x = -0.15; g.add(beakTip);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(0.24*s, 0.1*s, 0.24*s), blue);
    crown.position.y = 2.06*s; g.add(crown);
    const crownGold = new THREE.Mesh(new THREE.BoxGeometry(0.26*s, 0.04*s, 0.26*s), goldBright);
    crownGold.position.y = 2.12*s; g.add(crownGold);
    for (const sx of [-1, 1]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.06*s, 0.3*s, 0.06*s), blue);
      flap.position.set(sx*0.14*s, 1.8*s, -0.02*s); g.add(flap);
    }
    const eyeGeo = new THREE.BoxGeometry(0.04*s, 0.04*s, 0.04*s);
    g.add(Object.assign(new THREE.Mesh(eyeGeo, eyeMat), { position: new THREE.Vector3(-0.08*s, 1.95*s, 0.1*s) }));
    g.add(Object.assign(new THREE.Mesh(eyeGeo, eyeMat), { position: new THREE.Vector3(0.08*s, 1.95*s, 0.1*s) }));
    const mL = new THREE.Mesh(new THREE.BoxGeometry(0.03*s, 0.08*s, 0.02*s), black);
    mL.position.set(-0.1*s, 1.88*s, 0.11*s); g.add(mL);
    const mR = new THREE.Mesh(new THREE.BoxGeometry(0.03*s, 0.08*s, 0.02*s), black);
    mR.position.set(0.1*s, 1.88*s, 0.11*s); g.add(mR);
    // torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.34*s, 0.75*s, 0.28*s), gold);
    torso.position.y = 1.2*s; g.add(torso);
    const chestEye = new THREE.Mesh(new THREE.BoxGeometry(0.12*s, 0.08*s, 0.04*s), blue);
    chestEye.position.set(0, 1.3*s, 0.16*s); g.add(chestEye);
    const chestPupil = new THREE.Mesh(new THREE.BoxGeometry(0.04*s, 0.04*s, 0.04*s), eyeMat);
    chestPupil.position.set(0, 1.3*s, 0.18*s); g.add(chestPupil);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.36*s, 0.08*s, 0.32*s), goldBright);
    belt.position.y = 0.8*s; g.add(belt);
    const kilt = new THREE.Mesh(new THREE.BoxGeometry(0.3*s, 0.28*s, 0.26*s), blue);
    kilt.position.y = 0.62*s; g.add(kilt);
    // wings
    for (const sx of [-1, 1]) {
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.04*s, 0.6*s, 0.3*s), white);
      w1.position.set(sx*0.2*s, 1.2*s, -0.2*s); w1.rotation.z = sx*-0.1; g.add(w1);
      const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.03*s, 0.5*s, 0.2*s), M(0xccccbb));
      w2.position.set(sx*0.24*s, 1.0*s, -0.3*s); w2.rotation.z = sx*-0.15; g.add(w2);
    }
    // arms with khopesh
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.26*s, 1.3*s, 0);
    this.leftArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.5*s, 0.1*s), gold), { position: new THREE.Vector3(0,-0.2*s,0) }));
    this.leftArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.08*s, 0.08*s, 0.08*s), M(0xccbb99)), { position: new THREE.Vector3(0,-0.48*s,0) }));
    this.leftArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.03*s, 0.5*s, 0.03*s), goldBright), { position: new THREE.Vector3(0,-0.75*s,0) }));
    const kLC = new THREE.Mesh(new THREE.BoxGeometry(0.03*s, 0.03*s, 0.12*s), goldBright);
    kLC.position.set(0, -1.0*s, 0.06*s); this.leftArm.add(kLC);
    this.leftArm.rotation.x = -0.7; g.add(this.leftArm);
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.26*s, 1.3*s, 0);
    this.rightArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.5*s, 0.1*s), gold), { position: new THREE.Vector3(0,-0.2*s,0) }));
    this.rightArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.08*s, 0.08*s, 0.08*s), M(0xccbb99)), { position: new THREE.Vector3(0,-0.48*s,0) }));
    this.rightArm.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.03*s, 0.5*s, 0.03*s), goldBright), { position: new THREE.Vector3(0,-0.75*s,0) }));
    const kRC = new THREE.Mesh(new THREE.BoxGeometry(0.03*s, 0.03*s, 0.12*s), goldBright);
    kRC.position.set(0, -1.0*s, 0.06*s); this.rightArm.add(kRC);
    this.rightArm.rotation.x = -0.7; g.add(this.rightArm);
    // legs
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.12*s, 0.44*s, 0);
    this.leftLeg.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.5*s, 0.1*s), gold), { position: new THREE.Vector3(0,-0.2*s,0) }));
    this.leftLeg.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.12*s, 0.06*s, 0.14*s), goldDk), { position: new THREE.Vector3(0,-0.48*s,0.02*s) }));
    g.add(this.leftLeg);
    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.12*s, 0.44*s, 0);
    this.rightLeg.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.1*s, 0.5*s, 0.1*s), gold), { position: new THREE.Vector3(0,-0.2*s,0) }));
    this.rightLeg.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.12*s, 0.06*s, 0.14*s), goldDk), { position: new THREE.Vector3(0,-0.48*s,0.02*s) }));
    g.add(this.rightLeg);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.16*s, 0.08*s, 0.16*s), goldBright);
      p.position.set(sx*0.28*s, 1.56*s, 0); g.add(p);
    }
    return g;
  }

  activate() { this.active = true; this.state = 'chase'; }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount; this._hitRecoil = 0.3;
    const mats = [];
    this.mesh.traverse(c => { if (c.isMesh && c.material && !mats.includes(c.material)) mats.push(c.material); });
    const orig = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(orig[i])), 80);
    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    for (const b of this._solarBeams) this.scene.remove(b.mesh);
    this._solarBeams.length = 0;
    this.scene.remove(this.mesh);
  }

  applyBurn(damage, interval, duration) { applyBossBurn(this, damage, interval, duration); }

  update(dt, playerPos) {
    if (!this.alive || !this.active) return;
    tickBossBurn(this, dt); if (!this.alive) return;
    const dist = this.mesh.position.distanceTo(playerPos);
    const dir = new THREE.Vector3().subVectors(playerPos, this.mesh.position);
    dir.y = 0; const len = dir.length(); if (len > 0.01) dir.divideScalar(len);
    // dive
    if (this._diving) {
      this._diveTime += dt;
      if (this._diveTime < 0.5) this.mesh.position.y = this._diveTime * 16;
      else if (this._diveTime < 1.0) {
        const p = (this._diveTime-0.5)/0.5;
        this.mesh.position.y = 8*(1-p*p);
        this.mesh.position.x += (this._diveTarget.x-this.mesh.position.x)*6*dt;
        this.mesh.position.z += (this._diveTarget.z-this.mesh.position.z)*6*dt;
      } else {
        this.mesh.position.y = 0; this._diving = false; this.state = 'chase';
        if (this.mesh.position.distanceTo(playerPos) < 4) this._beamDamageQueue += CONFIG.HORUS_DIVE_DAMAGE;
      }
      this._animateHorus(dt); this._updateHorusSolarBeams(dt, playerPos); return;
    }
    this.mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this._solarBeamTimer -= dt; this._diveTimer -= dt;
    if (this._solarBeamTimer <= 0 && this.state !== 'attack') {
      this._solarBeamTimer = CONFIG.HORUS_SOLAR_BEAM_INTERVAL;
      const mat = new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0xffaa00, emissiveIntensity: 0.8, transparent: true, opacity: 0.8, flatShading: true });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.8, 30, 0.8), mat);
      beam.position.set(playerPos.x, 15, playerPos.z);
      this.scene.add(beam);
      this._solarBeams.push({ mesh: beam, life: 1.5, hitTimer: 0, pos: playerPos.clone() });
    }
    if (this._diveTimer <= 0 && this.state !== 'attack') {
      this._diveTimer = 20; this._diving = true; this._diveTime = 0;
      this._diveTarget.copy(playerPos); this.state = 'idle'; return;
    }
    this._updateHorusSolarBeams(dt, playerPos);
    switch (this.state) {
      case 'idle': if (dist < this.aggroRange) this.state = 'chase'; break;
      case 'chase':
        if (dist < this.attackRange) { this.state = 'attack'; this.hitDealt = false; this._atkPhase = 1; this._atkTime = 0; this._slashSide *= -1; break; }
        this.mesh.position.addScaledVector(dir, this.speed * dt); this.mesh.position.y = 0; break;
      case 'attack': this._atkTime += dt; this._updateHorusAttack(); break;
    }
    this._animateHorus(dt);
  }

  _updateHorusSolarBeams(dt, playerPos) {
    for (let i = this._solarBeams.length-1; i >= 0; i--) {
      const b = this._solarBeams[i];
      b.life -= dt; b.hitTimer -= dt;
      b.mesh.material.opacity = Math.max(0, b.life/1.5*0.8);
      if (b.hitTimer <= 0) { b.hitTimer = 0.5; if (playerPos.distanceTo(b.pos) < 2.5) this._beamDamageQueue += CONFIG.HORUS_SOLAR_BEAM_DAMAGE; }
      if (b.life <= 0) { this.scene.remove(b.mesh); this._solarBeams.splice(i, 1); }
    }
  }

  _updateHorusAttack() {
    const t = this._atkTime; const REST = -0.7; const side = this._slashSide;
    const WINDUP = 0.18, STRIKE = 0.08, RECOVER = 0.18;
    const arm = side > 0 ? this.rightArm : this.leftArm;
    if (this._atkPhase === 1) {
      const p = Math.min(t/WINDUP, 1);
      arm.rotation.x = REST + (-0.6-REST)*p*p; arm.rotation.z = -side*1.2*p*p;
      if (t >= WINDUP) { this._atkPhase = 2; this._atkTime = 0; }
    } else if (this._atkPhase === 2) {
      const p = Math.min(t/STRIKE, 1); const ease = 1-(1-p)*(1-p);
      arm.rotation.x = -0.6 + 0.4*ease; arm.rotation.z = -side*1.2 + side*2.4*ease;
      if (t >= STRIKE) { this._atkPhase = 3; this._atkTime = 0; }
    } else if (this._atkPhase === 3) {
      const p = Math.min(t/RECOVER, 1); const ease = p*(2-p);
      arm.rotation.x += (REST-arm.rotation.x)*ease; arm.rotation.z = side*1.2*(1-ease);
      if (t >= RECOVER) { this._atkPhase = 0; arm.rotation.x = REST; arm.rotation.z = 0; this.state = 'chase'; }
    }
  }

  _animateHorus(dt) {
    const isMoving = this.state === 'chase';
    this._moveBlend += ((isMoving?1:0)-this._moveBlend)*4*dt;
    if (this._hitRecoil > 0) { this._hitRecoil -= dt; this.mesh.rotation.z = Math.sin(this._hitRecoil*25)*0.1*Math.max(0,this._hitRecoil/0.3); }
    else this.mesh.rotation.z *= (1-6*dt);
    if (isMoving) this._walkCycle += dt*5; else this._walkCycle *= (1-2*dt);
    const t = Math.sin(this._walkCycle); this._idleTime += dt*(1-this._moveBlend);
    if (this.state !== 'attack') {
      this.leftLeg.rotation.x = t*0.4*this._moveBlend; this.rightLeg.rotation.x = -t*0.4*this._moveBlend;
      const R=-0.7;
      this.leftArm.rotation.x += (R-t*0.25*this._moveBlend-this.leftArm.rotation.x)*6*dt;
      this.rightArm.rotation.x += (R+t*0.2*this._moveBlend-this.rightArm.rotation.x)*6*dt;
    }
  }

  getAttackDamage(playerPos) {
    let dmg = this._beamDamageQueue; this._beamDamageQueue = 0;
    if (this.state === 'attack' && this._atkPhase === 2 && !this.hitDealt) {
      if (this.mesh.position.distanceTo(playerPos) < this.attackRange+0.5) { this.hitDealt = true; dmg += this.damage; }
    }
    return dmg;
  }
  getHpRatio() { return Math.max(0, this.hp / this.maxHp); }
  remove() {
    for (const b of this._solarBeams) this.scene.remove(b.mesh); this._solarBeams.length = 0;
    if (this.mesh) this.scene.remove(this.mesh);
  }
}
