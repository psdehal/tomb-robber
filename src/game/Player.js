import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createWeaponMesh } from './Weapons.js';

const _forward = new THREE.Vector3();
const _right   = new THREE.Vector3();
const _move    = new THREE.Vector3();
const _face    = new THREE.Vector3();

export class Player {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera; // OrbitCamera

    // stats
    this.maxHp = CONFIG.PLAYER_MAX_HP;
    this.health = this.maxHp;
    this.money = 0;
    this.weaponKey = CONFIG.STARTER_WEAPON;
    this.weapon = { ...CONFIG.WEAPONS[this.weaponKey] };
    this.mapFragments = 0;

    // dash
    this.dashCharges = CONFIG.DASH_CHARGES;
    this.dashTimer = 0;        // active dash remaining
    this.dashRechargeTimer = 0;
    this.dashDir = new THREE.Vector3();

    // block
    this.isBlocking = false;

    // attack
    this.attackCooldown = 0;
    this.isAttacking = false;
    this.attackTimer = 0;
    this._swingPhase = 0;    // 0=none, 1=windup, 2=slash, 3=follow-through, 4=recover
    this._swingTime = 0;
    this._swingDir = 1;      // alternates 1 / -1 for left/right swings

    // invulnerability flash
    this.iFrames = 0;

    // animation state
    this._walkCycle = 0;   // oscillator for walk
    this._idleTime = 0;    // oscillator for idle breathing
    this._isMoving = false;
    this._moveBlend = 0;   // 0=idle, 1=moving (smooth blend)
    this._headBob = 0;     // separate head oscillator
    this._leanAngle = 0;   // torso forward lean

    // build mesh
    this.mesh = this._buildMesh();
    this.mesh.position.set(0, 0, 0);
    scene.add(this.mesh);

    // weapon mesh reference
    this.weaponMeshGroup = null;
    this._equipWeaponMesh();

    // shield mesh — attached to left arm
    this.shieldMesh = this._buildShield();
    this.shieldMesh.position.set(0, -0.35, 0.15);
    this.shieldMesh.rotation.x = Math.PI / 2;
    this.leftArm.add(this.shieldMesh);

    // left arm extends forward to hold shield out
    this.leftArm.rotation.x = -0.7;
  }

  /* ── mesh builders ── */

  _buildMesh() {
    const g = new THREE.Group();
    const M = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    const armor     = M(CONFIG.COLOR_PLAYER_ARMOR);
    const armorLt   = M(CONFIG.COLOR_PLAYER_ARMOR_LIGHT);
    const armorDk   = M(CONFIG.COLOR_PLAYER_ARMOR_DARK);
    const accent    = M(CONFIG.COLOR_PLAYER_ACCENT);
    const visorMat  = M(CONFIG.COLOR_PLAYER_VISOR);
    const metalTrim = M(CONFIG.COLOR_PLAYER_METAL);

    // ── UPPER BODY GROUP (bobs during idle breathing) ──
    this.upperBody = new THREE.Group();
    g.add(this.upperBody);

    // ── HELMET ──
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.38, 0.42), armor);
    helmet.position.y = 1.62;
    this.upperBody.add(helmet);
    const helmetRidge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.36), armorLt);
    helmetRidge.position.y = 1.84;
    this.upperBody.add(helmetRidge);
    const helmetBrow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.1), metalTrim);
    helmetBrow.position.set(0, 1.7, 0.2);
    this.upperBody.add(helmetBrow);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.06), visorMat);
    visor.position.set(0, 1.62, 0.23);
    this.upperBody.add(visor);
    const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.12), armorDk);
    chinGuard.position.set(0, 1.44, 0.16);
    this.upperBody.add(chinGuard);
    const helmetAccent = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.44), accent);
    helmetAccent.position.y = 1.54;
    this.upperBody.add(helmetAccent);

    // ── TORSO ──
    const torsoCore = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.55, 0.36), armorDk);
    torsoCore.position.y = 1.08;
    this.upperBody.add(torsoCore);
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.1), armorLt);
    chestPlate.position.set(0, 1.12, 0.2);
    this.upperBody.add(chestPlate);
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.08), armor);
    backPlate.position.set(0, 1.12, -0.2);
    this.upperBody.add(backPlate);
    const gorget = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.4), metalTrim);
    gorget.position.y = 1.38;
    this.upperBody.add(gorget);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.38), armorDk);
    belt.position.y = 0.78;
    this.upperBody.add(belt);
    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.06), accent);
    beltBuckle.position.set(0, 0.78, 0.2);
    this.upperBody.add(beltBuckle);
    const tasset = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.34), armor);
    tasset.position.y = 0.72;
    this.upperBody.add(tasset);

    // ── PAULDRONS ──
    const pauldronGeo = new THREE.BoxGeometry(0.3, 0.18, 0.34);
    const pauldronL = new THREE.Mesh(pauldronGeo, armorLt);
    pauldronL.position.set(-0.42, 1.32, 0);
    pauldronL.rotation.z = 0.15;
    this.upperBody.add(pauldronL);
    const pauldronR = new THREE.Mesh(pauldronGeo, armorLt);
    pauldronR.position.set(0.42, 1.32, 0);
    pauldronR.rotation.z = -0.15;
    this.upperBody.add(pauldronR);
    const pAccGeo = new THREE.BoxGeometry(0.3, 0.04, 0.35);
    const pAccL = new THREE.Mesh(pAccGeo, accent);
    pAccL.position.set(-0.42, 1.22, 0);
    this.upperBody.add(pAccL);
    const pAccR = new THREE.Mesh(pAccGeo, accent);
    pAccR.position.set(0.42, 1.22, 0);
    this.upperBody.add(pAccR);
    const rivetGeo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
    for (const side of [-1, 1]) {
      const rivet = new THREE.Mesh(rivetGeo, metalTrim);
      rivet.position.set(side * 0.42, 1.38, 0.12);
      this.upperBody.add(rivet);
    }

    // ── LEFT ARM (shield arm) — pivots at shoulder ──
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.44, 1.1, 0);
    const upperArmL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.18), armorDk);
    upperArmL.position.y = -0.08;
    this.leftArm.add(upperArmL);
    const elbowL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.2), accent);
    elbowL.position.y = -0.22;
    this.leftArm.add(elbowL);
    const gauntletL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.24), armorLt);
    gauntletL.position.y = -0.38;
    this.leftArm.add(gauntletL);
    const cuffL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.26), metalTrim);
    cuffL.position.y = -0.24;
    this.leftArm.add(cuffL);
    this.upperBody.add(this.leftArm);

    // ── RIGHT ARM (weapon arm) — pivots at shoulder ──
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.44, 1.1, 0);
    const upperArmR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.18), armorDk);
    upperArmR.position.y = -0.08;
    this.rightArm.add(upperArmR);
    const elbowR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.2), accent);
    elbowR.position.y = -0.22;
    this.rightArm.add(elbowR);
    const gauntletR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.24), armorLt);
    gauntletR.position.y = -0.38;
    this.rightArm.add(gauntletR);
    const cuffR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.26), metalTrim);
    cuffR.position.y = -0.24;
    this.rightArm.add(cuffR);
    this.upperBody.add(this.rightArm);

    // ── LEGS — each in its own group, pivoting at hip ──
    // Left leg
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.16, 0.65, 0); // hip pivot point
    const thighL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.22), armorDk);
    thighL.position.y = -0.13;
    this.leftLeg.add(thighL);
    const kneeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.24), accent);
    kneeL.position.y = -0.27;
    this.leftLeg.add(kneeL);
    const shinL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.24), armor);
    shinL.position.y = -0.41;
    this.leftLeg.add(shinL);
    const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.3), armorLt);
    bootL.position.set(0, -0.58, 0.02);
    this.leftLeg.add(bootL);
    g.add(this.leftLeg);

    // Right leg
    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.16, 0.65, 0); // hip pivot point
    const thighR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.22), armorDk);
    thighR.position.y = -0.13;
    this.rightLeg.add(thighR);
    const kneeR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.24), accent);
    kneeR.position.y = -0.27;
    this.rightLeg.add(kneeR);
    const shinR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.24), armor);
    shinR.position.y = -0.41;
    this.rightLeg.add(shinR);
    const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.3), armorLt);
    bootR.position.set(0, -0.58, 0.02);
    this.rightLeg.add(bootR);
    g.add(this.rightLeg);

    g.castShadow = false;
    return g;
  }

  _buildShield() {
    const g = new THREE.Group();
    const M = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
    // shield body
    const shieldBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.7, 0.1),
      M(CONFIG.COLOR_PLAYER_ARMOR_LIGHT)
    );
    shieldBody.position.set(0, -0.1, 0.3);
    g.add(shieldBody);
    // shield rim
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.75, 0.04),
      M(CONFIG.COLOR_PLAYER_METAL)
    );
    rim.position.set(0, -0.1, 0.34);
    g.add(rim);
    // shield emblem (red diamond)
    const emblem = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.15, 0.04),
      M(CONFIG.COLOR_PLAYER_ACCENT)
    );
    emblem.position.set(0, -0.08, 0.36);
    emblem.rotation.z = Math.PI / 4;
    g.add(emblem);
    // center boss (metal nub)
    const boss = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.06),
      M(0x88aacc)
    );
    boss.position.set(0, -0.08, 0.37);
    g.add(boss);
    return g;
  }

  _equipWeaponMesh() {
    if (this.weaponMeshGroup) this.rightArm.remove(this.weaponMeshGroup);
    this.weaponMeshGroup = createWeaponMesh(this.weapon.type);
    // weapon extends forward from the hand — sharp edge facing player
    this.weaponMeshGroup.position.set(0.05, -0.5, 0.1);
    this.weaponMeshGroup.rotation.x = Math.PI / 2;
    this.weaponMeshGroup.rotation.y = Math.PI; // flip so edge faces player
    this.rightArm.add(this.weaponMeshGroup);
  }

  /* ── public API ── */

  equipWeapon(key) {
    if (!CONFIG.WEAPONS[key]) return;
    this.weaponKey = key;
    this.weapon = { ...CONFIG.WEAPONS[key] };
    this._equipWeaponMesh();
  }

  takeDamage(amount) {
    if (this.iFrames > 0) return;
    let dmg = amount;
    if (this.isBlocking) dmg *= CONFIG.BLOCK_DAMAGE_MULT;
    this.health = Math.max(0, this.health - dmg);
    this.iFrames = 0.3;
    // flash all materials red then restore
    const mats = this._collectMaterials(this.mesh);
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff2222));
    setTimeout(() => {
      mats.forEach((m, i) => m.color.setHex(origColors[i]));
    }, 120);
  }

  _collectMaterials(obj) {
    const mats = [];
    obj.traverse(child => {
      if (child.isMesh && child.material && !mats.includes(child.material)) {
        mats.push(child.material);
      }
    });
    return mats;
  }

  heal(amount) {
    this.health = Math.min(this.maxHp, this.health + amount);
  }

  reset(pos) {
    this.health = this.maxHp;
    this.dashCharges = CONFIG.DASH_CHARGES;
    this.dashTimer = 0;
    this.dashRechargeTimer = 0;
    this.attackCooldown = 0;
    this.isAttacking = false;
    this.attackTimer = 0;
    this.isBlocking = false;
    this.iFrames = 0;
    this.mesh.position.copy(pos);
  }

  resetFull(pos) {
    this.money = 0;
    this.equipWeapon(CONFIG.STARTER_WEAPON);
    this.mapFragments = 0;
    this.reset(pos);
  }

  /* ── update ── */

  update(dt, input, wallBoxes) {
    // i-frames
    if (this.iFrames > 0) this.iFrames -= dt;

    // blocking — raise shield arm up when blocking
    this.isBlocking = input.keys['KeyF'];

    // dashing
    if (this.dashTimer > 0) {
      this.mesh.position.addScaledVector(this.dashDir, CONFIG.DASH_SPEED * dt);
      this.dashTimer -= dt;
      this._collideWalls(wallBoxes);
      return; // skip normal movement while dashing
    }

    // dash recharge
    if (this.dashCharges < CONFIG.DASH_CHARGES) {
      this.dashRechargeTimer += dt;
      if (this.dashRechargeTimer >= CONFIG.DASH_RECHARGE_TIME) {
        this.dashRechargeTimer = 0;
        this.dashCharges++;
      }
    }

    // movement
    this._isMoving = false;
    if (!this.isBlocking) {
      this.camera.getForward(_forward);
      _right.crossVectors(_forward, THREE.Object3D.DEFAULT_UP).normalize();

      _move.set(0, 0, 0);
      if (input.keys['KeyW']) _move.add(_forward);
      if (input.keys['KeyS']) _move.sub(_forward);
      if (input.keys['KeyA']) _move.sub(_right);
      if (input.keys['KeyD']) _move.add(_right);
      if (_move.lengthSq() > 0) {
        this._isMoving = true;
        _move.normalize();
        this.mesh.position.addScaledVector(_move, CONFIG.PLAYER_SPEED * dt);
        // smoothly rotate toward movement direction
        const targetAngle = Math.atan2(_move.x, _move.z);
        let angleDiff = targetAngle - this.mesh.rotation.y;
        // shortest path
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        this.mesh.rotation.y += angleDiff * CONFIG.PLAYER_TURN_SPEED * dt;
      }
    }

    // attack cooldown
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    // multi-phase swing animation
    if (this.isAttacking) {
      this._swingTime += dt;
      this._updateSwing();
    }

    // ── ANIMATION ──
    this._animate(dt);

    // wall collision
    this._collideWalls(wallBoxes);
  }

  _animate(dt) {
    const walkSpeed = 8;
    const legSwing = 0.55;
    const armSwing = 0.4;
    const bodyBob = 0.045;
    const REST_ARM = -0.7;
    const BLOCK_ARM = -1.4;

    // smooth blend between idle (0) and moving (1)
    const targetBlend = this._isMoving ? 1 : 0;
    this._moveBlend += (targetBlend - this._moveBlend) * 6 * dt;
    const mb = this._moveBlend;

    // left arm target — raised when blocking, forward at rest
    const leftTarget = this.isBlocking ? BLOCK_ARM : REST_ARM;

    // torso lean — lean forward while moving, lean back slightly when blocking
    const leanTarget = this.isBlocking ? -0.08 : (this._isMoving ? 0.12 : 0);
    this._leanAngle += (leanTarget - this._leanAngle) * 5 * dt;
    this.upperBody.rotation.x = this._leanAngle;

    // ── WALK CYCLE ──
    if (this._isMoving) {
      this._walkCycle += dt * walkSpeed;
      this._idleTime = 0;
    } else {
      this._walkCycle *= (1 - 3 * dt);
    }

    const t = Math.sin(this._walkCycle);
    const t2 = Math.sin(this._walkCycle * 2); // double-frequency for bob
    const tAbs = Math.abs(t);

    // ── IDLE ──
    this._idleTime += dt * (1 - mb);
    const breath = Math.sin(this._idleTime * 1.8);
    const weightShift = Math.sin(this._idleTime * 0.7); // slow weight shift side to side

    // ── LEGS — blend walk swing with idle rest ──
    const legTarget_L = t * legSwing * mb;
    const legTarget_R = -t * legSwing * mb;
    this.leftLeg.rotation.x += (legTarget_L - this.leftLeg.rotation.x) * 10 * dt;
    this.rightLeg.rotation.x += (legTarget_R - this.rightLeg.rotation.x) * 10 * dt;
    // slight leg splay during idle weight shift
    this.leftLeg.rotation.z = weightShift * 0.02 * (1 - mb);
    this.rightLeg.rotation.z = -weightShift * 0.02 * (1 - mb);

    // ── ARMS ──
    // right arm (weapon)
    if (!this.isAttacking) {
      const rArmTarget = REST_ARM + t * armSwing * 0.3 * mb;
      this.rightArm.rotation.x += (rArmTarget - this.rightArm.rotation.x) * 8 * dt;
      // slight outward swing while walking
      this.rightArm.rotation.z = -t * 0.06 * mb;
    }
    // left arm (shield)
    if (!this.isBlocking) {
      const lArmTarget = REST_ARM - t * armSwing * 0.25 * mb;
      this.leftArm.rotation.x += (lArmTarget - this.leftArm.rotation.x) * 8 * dt;
      this.leftArm.rotation.z = t * 0.06 * mb;
    } else {
      this.leftArm.rotation.x += (leftTarget - this.leftArm.rotation.x) * 10 * dt;
      this.leftArm.rotation.z = 0;
    }

    // ── BODY BOB — vertical bounce on each footstep ──
    const bobTarget = tAbs * bodyBob * mb + breath * 0.015 * (1 - mb);
    this.upperBody.position.y += (bobTarget - this.upperBody.position.y) * 10 * dt;

    // ── TORSO TWIST — hips counter-rotate with shoulders ──
    const twistTarget = t * 0.06 * mb + weightShift * 0.015 * (1 - mb);
    this.upperBody.rotation.y += (twistTarget - this.upperBody.rotation.y) * 8 * dt;

    // ── SHOULDER ROLL — slight lateral tilt matching step ──
    const rollTarget = t * 0.03 * mb + weightShift * 0.01 * (1 - mb);
    this.upperBody.rotation.z = rollTarget;

    // ── BLOCKING STANCE — crouch slightly ──
    if (this.isBlocking) {
      this.leftLeg.rotation.x += (0.15 - this.leftLeg.rotation.x) * 6 * dt;
      this.rightLeg.rotation.x += (0.15 - this.rightLeg.rotation.x) * 6 * dt;
    }

    // ── DASH — tilt forward dramatically ──
    if (this.dashTimer > 0) {
      this.upperBody.rotation.x = 0.35;
    }
  }

  /** Initiate attack — returns true if attack fires */
  tryAttack() {
    if (this.attackCooldown > 0 || this.isBlocking) return false;
    this.attackCooldown = 1 / this.weapon.speed;
    this.isAttacking = true;
    this.attackTimer = 0.35;
    this._swingPhase = 1; // start windup
    this._swingTime = 0;
    this._swingDir *= -1; // alternate left/right
    return true;
  }

  /** Multi-phase downward slash animation */
  _updateSwing() {
    const dir = this._swingDir;
    const t = this._swingTime;
    const REST_ARM_X = -0.7;
    const REST_WPN_X = Math.PI / 2;

    // phase durations
    const WINDUP   = 0.12;
    const SLASH    = 0.08;
    const FOLLOW   = 0.06;
    const RECOVER  = 0.16;

    if (this._swingPhase === 1) {
      // ── WINDUP: raise arm overhead ──
      const p = Math.min(t / WINDUP, 1);
      const ease = p * p;
      this.rightArm.rotation.x = REST_ARM_X + (-2.2 - REST_ARM_X) * ease;
      this.rightArm.rotation.z = dir * 0.15 * ease;
      this.weaponMeshGroup.rotation.x = REST_WPN_X - 0.5 * ease;
      this.weaponMeshGroup.rotation.z = dir * 0.1 * ease;
      if (t >= WINDUP) { this._swingPhase = 2; this._swingTime = 0; }

    } else if (this._swingPhase === 2) {
      // ── SLASH: fast downward chop ──
      const p = Math.min(t / SLASH, 1);
      const ease = 1 - (1 - p) * (1 - p);
      this.rightArm.rotation.x = -2.2 + 2.5 * ease;
      this.rightArm.rotation.z = dir * (0.15 - 0.15 * ease);
      this.weaponMeshGroup.rotation.x = (REST_WPN_X - 0.5) + (1.8 - (REST_WPN_X - 0.5)) * ease;
      this.weaponMeshGroup.rotation.z = dir * 0.1 * (1 - ease);
      if (t >= SLASH) { this._swingPhase = 3; this._swingTime = 0; }

    } else if (this._swingPhase === 3) {
      // ── FOLLOW-THROUGH: overshoot down ──
      const p = Math.min(t / FOLLOW, 1);
      const ease = 1 - (1 - p) * (1 - p);
      this.rightArm.rotation.x = 0.3 + 0.2 * ease;
      this.rightArm.rotation.z = 0;
      this.weaponMeshGroup.rotation.x = 1.8 + 0.2 * ease;
      this.weaponMeshGroup.rotation.z = 0;
      if (t >= FOLLOW) { this._swingPhase = 4; this._swingTime = 0; }

    } else if (this._swingPhase === 4) {
      // ── RECOVER: ease back to rest pose ──
      const p = Math.min(t / RECOVER, 1);
      const ease = p * (2 - p);
      this.rightArm.rotation.x = 0.5 + (REST_ARM_X - 0.5) * ease;
      this.rightArm.rotation.z = 0;
      this.weaponMeshGroup.rotation.x = 2.0 + (REST_WPN_X - 2.0) * ease;
      this.weaponMeshGroup.rotation.z = 0;
      if (t >= RECOVER) {
        this._swingPhase = 0;
        this.isAttacking = false;
        this.rightArm.rotation.x = REST_ARM_X;
        this.rightArm.rotation.z = 0;
        this.weaponMeshGroup.rotation.x = REST_WPN_X;
        this.weaponMeshGroup.rotation.z = 0;
      }
    }
  }

  /** Try dash */
  tryDash() {
    if (this.dashCharges <= 0 || this.dashTimer > 0) return false;
    this.dashCharges--;
    this.dashTimer = CONFIG.DASH_DURATION;
    // dash in facing direction
    this.dashDir.set(0, 0, 1).applyQuaternion(this.mesh.quaternion).normalize();
    this.iFrames = CONFIG.DASH_DURATION + 0.05;
    return true;
  }

  /** Get attack origin and direction */
  getAttackRay() {
    const origin = this.mesh.position.clone();
    origin.y += 1.0;
    const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion).normalize();
    return { origin, dir };
  }

  /* ── collision ── */

  _collideWalls(wallBoxes) {
    const px = this.mesh.position.x;
    const pz = this.mesh.position.z;
    const r = CONFIG.PLAYER_RADIUS;

    for (const b of wallBoxes) {
      // AABB vs circle in XZ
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
    // clamp y
    this.mesh.position.y = 0;
  }
}
