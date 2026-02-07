import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Mummy boss — lives in the final tomb room.
 * Attacks: melee swipe, summon skeletons, ground slam.
 */
export class MummyBoss {
  constructor(scene, position) {
    this.scene = scene;
    this.alive = true;
    this.active = false; // only activates when player enters room

    this.maxHp = CONFIG.MUMMY_HP;
    this.hp = this.maxHp;
    this.damage = CONFIG.MUMMY_DAMAGE;
    this.speed = CONFIG.MUMMY_SPEED;
    this.attackSpeed = CONFIG.MUMMY_ATTACK_SPEED;
    this.attackRange = CONFIG.MUMMY_ATTACK_RANGE;
    this.aggroRange = CONFIG.MUMMY_AGGRO_RANGE;
    this.gold = CONFIG.MUMMY_GOLD;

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
    const M = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const wrap    = M(CONFIG.COLOR_MUMMY);
    const wrapDk  = M(CONFIG.COLOR_MUMMY_STRIPE);
    const wrapLt  = M(CONFIG.COLOR_MUMMY_WRAP);
    const dark    = M(CONFIG.COLOR_MUMMY_DARK);
    const eyeBand = M(CONFIG.COLOR_MUMMY_EYEBAND);
    const eyeMat  = new THREE.MeshLambertMaterial({ color: CONFIG.COLOR_MUMMY_EYE, emissive: CONFIG.COLOR_MUMMY_EYE, emissiveIntensity: 0.9 });

    const s = 1.6;

    // ── HEAD — blocky cube with bandage patches ──
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.5 * s, 0.5 * s), wrap);
    head.position.y = 1.9 * s;
    g.add(head);
    // bandage patches on head (random lighter/darker squares)
    const patchGeo = new THREE.BoxGeometry(0.16 * s, 0.16 * s, 0.02);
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
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.52 * s, 0.14 * s, 0.06), eyeBand);
    band.position.set(0, 1.92 * s, 0.26 * s);
    g.add(band);
    // red eyes inside the band
    const eyeGeo = new THREE.BoxGeometry(0.1 * s, 0.1 * s, 0.04);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.1 * s, 1.92 * s, 0.28 * s);
    g.add(eyeL);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.1 * s, 1.92 * s, 0.28 * s);
    g.add(eyeR);

    // ── TORSO — chunky box with bandage stripes ──
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6 * s, 0.75 * s, 0.35 * s), wrap);
    torso.position.y = 1.22 * s;
    g.add(torso);
    // horizontal bandage stripes
    for (let i = 0; i < 6; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.62 * s, 0.04, 0.37 * s),
        i % 3 === 0 ? wrapDk : (i % 3 === 1 ? wrapLt : dark)
      );
      stripe.position.y = (0.9 + i * 0.11) * s;
      g.add(stripe);
    }
    // random bandage patches on torso front
    const tPatchGeo = new THREE.BoxGeometry(0.14 * s, 0.14 * s, 0.02);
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
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.6 * s, 0.22 * s), wrap);
    armL.position.y = -0.22;
    this.leftArm.add(armL);
    // bandage stripes on arm
    for (let i = 0; i < 3; i++) {
      const aStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.04, 0.24 * s), i % 2 === 0 ? wrapDk : wrapLt);
      aStripe.position.y = -0.05 - i * 0.18;
      this.leftArm.add(aStripe);
    }
    // darker hand
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.16 * s, 0.16 * s), dark);
    handL.position.y = -0.56;
    this.leftArm.add(handL);
    this.leftArm.rotation.x = -0.7;
    g.add(this.leftArm);

    // right arm
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.44 * s, 1.28 * s, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.6 * s, 0.22 * s), wrap);
    armR.position.y = -0.22;
    this.rightArm.add(armR);
    for (let i = 0; i < 3; i++) {
      const aStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.04, 0.24 * s), i % 2 === 0 ? wrapLt : wrapDk);
      aStripe.position.y = -0.05 - i * 0.18;
      this.rightArm.add(aStripe);
    }
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.16 * s, 0.16 * s), dark);
    handR.position.y = -0.56;
    this.rightArm.add(handR);
    this.rightArm.rotation.x = -0.7;
    g.add(this.rightArm);

    // ── LEGS ──
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.16 * s, 0.78 * s, 0);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.6 * s, 0.22 * s), wrap);
    legL.position.y = -0.24 * s;
    this.leftLeg.add(legL);
    for (let i = 0; i < 3; i++) {
      const lStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.04, 0.24 * s), i % 2 === 0 ? wrapDk : dark);
      lStripe.position.y = (-0.08 - i * 0.2) * s;
      this.leftLeg.add(lStripe);
    }
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.1 * s, 0.28 * s), dark);
    footL.position.set(0, -0.58 * s, 0.03 * s);
    this.leftLeg.add(footL);
    g.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.16 * s, 0.78 * s, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.6 * s, 0.22 * s), wrap);
    legR.position.y = -0.24 * s;
    this.rightLeg.add(legR);
    for (let i = 0; i < 3; i++) {
      const lStripe = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.04, 0.24 * s), i % 2 === 0 ? wrapLt : wrapDk);
      lStripe.position.y = (-0.08 - i * 0.2) * s;
      this.rightLeg.add(lStripe);
    }
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.1 * s, 0.28 * s), dark);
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

  update(dt, playerPos) {
    if (!this.alive || !this.active) return;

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
