import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { pixelMat } from './PixelTextures.js';

const _dir = new THREE.Vector3();

/* ── Single enemy ── */
export class Enemy {
  constructor(scene, type, position) {
    this.scene = scene;
    this.type = type; // 'skeleton' | 'miniboss'
    this.alive = true;

    // stats based on type
    if (type === 'miniboss') {
      this.maxHp = CONFIG.MINIBOSS_HP;
      this.damage = CONFIG.MINIBOSS_DAMAGE;
      this.speed = CONFIG.MINIBOSS_SPEED;
      this.attackSpeed = CONFIG.MINIBOSS_ATTACK_SPEED;
      this.aggroRange = CONFIG.MINIBOSS_AGGRO_RANGE;
      this.attackRange = CONFIG.MINIBOSS_ATTACK_RANGE;
      this.gold = CONFIG.MINIBOSS_GOLD;
    } else {
      this.maxHp = CONFIG.SKELETON_HP;
      this.damage = CONFIG.SKELETON_DAMAGE;
      this.speed = CONFIG.SKELETON_SPEED;
      this.attackSpeed = CONFIG.SKELETON_ATTACK_SPEED;
      this.aggroRange = CONFIG.SKELETON_AGGRO_RANGE;
      this.attackRange = CONFIG.SKELETON_ATTACK_RANGE;
      this.gold = CONFIG.SKELETON_GOLD;
    }

    this.hp = this.maxHp;
    // apply difficulty scaling
    const dm = CONFIG._diffMult;
    if (dm) {
      this.maxHp = Math.round(this.maxHp * dm.enemyHp);
      this.hp = this.maxHp;
      this.damage *= dm.enemyDmg;
      this.speed *= dm.enemySpeed;
      this.gold = Math.round(this.gold * dm.goldMult);
    }
    this.attackCooldown = 0;
    this.state = 'idle'; // idle | chase | attack | telegraph
    this.telegraphTimer = 0;
    this.hitDealt = false;
    this.dropsMapFragment = false;
    this.dropsWeapon = null; // weapon key or null
    this.dropsArmor = null; // armor key or null
    this._walkCycle = Math.random() * Math.PI * 2; // offset so they don't all sync
    this._idleTime = Math.random() * Math.PI * 2;
    this._atkPhase = 0;   // 0=none 1=raise 2=slash 3=follow 4=recover
    this._atkTime = 0;
    this._moveBlend = 0;  // smooth idle/move blend
    this._hitRecoil = 0;  // recoil timer when hit

    // burn (DoT) tracking
    this.burnTimer = 0;
    this.burnTickTimer = 0;
    this.burnDamage = 0;
    this.burnInterval = 0;
    this._fireParticles = null;
    this._fireAnimTime = 0;

    // build mesh
    this.mesh = this._build(type);
    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
    scene.add(this.mesh);

    // hp bar
    this.hpBar = this._buildHpBar();
    this.mesh.add(this.hpBar);
  }

  _build(type) {
    const g = new THREE.Group();
    const isMiniboss = type === 'miniboss';
    const s = isMiniboss ? 1.4 : 1.0;
    const M = (c) => pixelMat(c, 'bone');
    const bone   = M(CONFIG.COLOR_SKELETON);
    const boneDk = M(CONFIG.COLOR_SKELETON_DARK);
    const eyeMat = new THREE.MeshLambertMaterial({ color: CONFIG.COLOR_SKELETON_EYE, emissive: CONFIG.COLOR_SKELETON_EYE, emissiveIntensity: 0.9 });

    // ── SKULL ──
    // cranium
    const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.24 * s, 0.24 * s), bone);
    cranium.position.y = 1.48 * s;
    g.add(cranium);
    // eye sockets (dark recesses)
    const socketMat = M(0x332211);
    const socketGeo = new THREE.BoxGeometry(0.075 * s, 0.075 * s, 0.075 * s);
    const sockL = new THREE.Mesh(socketGeo, socketMat);
    sockL.position.set(-0.08 * s, 1.47 * s, 0.16 * s);
    g.add(sockL);
    const sockR = new THREE.Mesh(socketGeo, socketMat);
    sockR.position.set(0.08 * s, 1.47 * s, 0.16 * s);
    g.add(sockR);
    // glowing red eyes inside sockets
    const eyeGeo = new THREE.BoxGeometry(0.045 * s, 0.045 * s, 0.045 * s);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.08 * s, 1.47 * s, 0.18 * s);
    g.add(eyeL);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.08 * s, 1.47 * s, 0.18 * s);
    g.add(eyeR);
    // jaw
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.18 * s, 0.072 * s, 0.153 * s), boneDk);
    jaw.position.set(0, 1.32 * s, 0.04 * s);
    g.add(jaw);
    // teeth
    const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.126 * s, 0.03 * s, 0.126 * s), bone);
    teeth.rotation.x = Math.PI;
    teeth.position.set(0, 1.35 * s, 0.14 * s);
    g.add(teeth);

    // ── SPINE / RIBCAGE ──
    // spine
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.5 * s, 0.1 * s), boneDk);
    spine.position.set(0, 1.0 * s, -0.04 * s);
    g.add(spine);
    // ribs (3 pairs of angled boxes)
    for (let i = 0; i < 3; i++) {
      const ry = (1.18 - i * 0.12) * s;
      const ribGeo = new THREE.BoxGeometry(0.22 * s, 0.04 * s, 0.04 * s);
      const ribL = new THREE.Mesh(ribGeo, bone);
      ribL.position.set(-0.14 * s, ry, 0.02 * s);
      ribL.rotation.z = 0.2;
      g.add(ribL);
      const ribR = new THREE.Mesh(ribGeo, bone);
      ribR.position.set(0.14 * s, ry, 0.02 * s);
      ribR.rotation.z = -0.2;
      g.add(ribR);
    }
    // pelvis
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.3 * s, 0.1 * s, 0.3 * s), boneDk);
    pelvis.position.y = 0.72 * s;
    g.add(pelvis);

    // ── ARMS ──
    // left arm
    this.leftArm = new THREE.Group();
    const lArm = this.leftArm;
    lArm.position.set(-0.3 * s, 1.15 * s, 0);
    const upperArmL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.28 * s, 0.1 * s), bone);
    upperArmL.position.y = -0.1;
    lArm.add(upperArmL);
    const forearmL = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.26 * s, 0.08 * s), boneDk);
    forearmL.position.y = -0.32;
    lArm.add(forearmL);
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.075 * s, 0.075 * s, 0.075 * s), bone);
    handL.position.y = -0.48;
    lArm.add(handL);
    g.add(lArm);

    // right arm (weapon arm)
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.3 * s, 1.15 * s, 0);
    const upperArmR = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.28 * s, 0.1 * s), bone);
    upperArmR.position.y = -0.1;
    this.rightArm.add(upperArmR);
    const forearmR = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.26 * s, 0.08 * s), boneDk);
    forearmR.position.y = -0.32;
    this.rightArm.add(forearmR);
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.075 * s, 0.075 * s, 0.075 * s), bone);
    handR.position.y = -0.48;
    this.rightArm.add(handR);
    g.add(this.rightArm);

    // ── WEAPON (in a group so it can rotate independently) ──
    this.weaponGroup = new THREE.Group();
    this.weaponGroup.position.set(0, -0.45, 0.05);
    this.weaponGroup.rotation.x = -Math.PI / 2; // blade points forward
    if (isMiniboss) {
      const bladeMat = M(0x666666);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 0.2), bladeMat);
      blade.position.y = -0.4;
      this.weaponGroup.add(blade);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.0, 0.22), M(0x888899));
      edge.position.y = -0.4;
      edge.position.x = 0.05;
      this.weaponGroup.add(edge);
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.06), M(0x553322));
      hilt.position.y = 0.2;
      this.weaponGroup.add(hilt);
    } else {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.1), M(0x999999));
      blade.position.y = -0.2;
      this.weaponGroup.add(blade);
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.04), M(0x664422));
      hilt.position.y = 0.1;
      this.weaponGroup.add(hilt);
    }
    this.rightArm.add(this.weaponGroup);

    // right arm rests extended forward
    this.rightArm.rotation.x = -0.7;

    // ── LEGS (in groups for walk animation) ──
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.1 * s, 0.68 * s, 0);
    const femurL = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.3 * s, 0.1 * s), bone);
    femurL.position.y = -0.14 * s;
    this.leftLeg.add(femurL);
    const tibiaL = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.28 * s, 0.08 * s), boneDk);
    tibiaL.position.y = -0.42 * s;
    this.leftLeg.add(tibiaL);
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.075 * s, 0.045 * s, 0.12 * s), bone);
    footL.position.set(0, -0.58 * s, 0.03 * s);
    this.leftLeg.add(footL);
    g.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.1 * s, 0.68 * s, 0);
    const femurR = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.3 * s, 0.1 * s), bone);
    femurR.position.y = -0.14 * s;
    this.rightLeg.add(femurR);
    const tibiaR = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.28 * s, 0.08 * s), boneDk);
    tibiaR.position.y = -0.42 * s;
    this.rightLeg.add(tibiaR);
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.075 * s, 0.045 * s, 0.12 * s), bone);
    footR.position.set(0, -0.58 * s, 0.03 * s);
    this.rightLeg.add(footR);
    g.add(this.rightLeg);

    // ── MINIBOSS EXTRAS ──
    if (isMiniboss) {
      // spiked crown
      const crownMat = M(CONFIG.COLOR_MINIBOSS_CROWN);
      const crownBase = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.08, 0.36 * s), crownMat);
      crownBase.position.y = 1.64 * s;
      g.add(crownBase);
      for (let i = 0; i < 4; i++) {
        const spike = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.14, 0.056), crownMat);
        const angle = (i / 4) * Math.PI * 2;
        spike.position.set(Math.cos(angle) * 0.13 * s, 1.72 * s, Math.sin(angle) * 0.13 * s);
        g.add(spike);
      }
      // shoulder armor plates
      const armorMat = M(CONFIG.COLOR_MINIBOSS_ARMOR);
      const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.12, 0.22 * s), armorMat);
      shoulderL.position.set(-0.32 * s, 1.28 * s, 0);
      g.add(shoulderL);
      const shoulderR = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.12, 0.22 * s), armorMat);
      shoulderR.position.set(0.32 * s, 1.28 * s, 0);
      g.add(shoulderR);
    }

    return g;
  }

  _buildHpBar() {
    const g = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x333333, depthTest: false })
    );
    bg.position.y = this.type === 'miniboss' ? 2.4 : 1.9;
    bg.renderOrder = 999;
    g.add(bg);

    this.hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xff3333, depthTest: false })
    );
    this.hpFill.position.y = bg.position.y;
    this.hpFill.renderOrder = 1000;
    g.add(this.hpFill);

    return g;
  }

  applyBurn(damage, interval, duration) {
    this.burnDamage = damage;
    this.burnInterval = interval;
    this.burnTimer = duration;
    this.burnTickTimer = interval; // first tick after one interval
    this._spawnFireVFX();
  }

  _spawnFireVFX() {
    if (this._fireParticles) return; // already on fire
    const s = this.type === 'miniboss' ? 1.4 : 1.0;
    // fire materials — layered from hot core to outer smoke
    const coreWhite = new THREE.MeshLambertMaterial({ color: 0xffffcc, emissive: 0xffeeaa, emissiveIntensity: 1.0, flatShading: true });
    const coreYellow = new THREE.MeshLambertMaterial({ color: 0xffdd33, emissive: 0xffcc00, emissiveIntensity: 0.9, flatShading: true });
    const midOrange = new THREE.MeshLambertMaterial({ color: 0xff8800, emissive: 0xff6600, emissiveIntensity: 0.7, flatShading: true });
    const outerRed = new THREE.MeshLambertMaterial({ color: 0xff3300, emissive: 0xcc2200, emissiveIntensity: 0.5, flatShading: true });
    const deepRed = new THREE.MeshLambertMaterial({ color: 0xaa1100, emissive: 0x881100, emissiveIntensity: 0.4, flatShading: true });
    const smokeMat = new THREE.MeshLambertMaterial({ color: 0x332222, flatShading: true, transparent: true, opacity: 0.4 });
    const sparkMat = new THREE.MeshLambertMaterial({ color: 0xffff88, emissive: 0xffdd44, emissiveIntensity: 1.0, flatShading: true });
    const particles = [];
    const spread = 0.35 * s;
    const h = 1.6 * s;
    // core flames — bright white/yellow at center
    for (let i = 0; i < 5; i++) {
      const y = (0.3 + i * 0.25) * s;
      const sz = 0.08 + Math.random() * 0.06;
      const mat = i < 2 ? coreWhite : coreYellow;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.96, sz * 0.96, sz * 0.96), mat);
      p.position.set((Math.random() - 0.5) * 0.15 * s, y, (Math.random() - 0.5) * 0.15 * s);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 3 + Math.random() * 3; p._phase = Math.random() * 6.28;
      p._rise = 0.1 + Math.random() * 0.06;
      this.mesh.add(p); particles.push(p);
    }
    // mid flames — orange, wider spread
    for (let i = 0; i < 8; i++) {
      const y = (0.15 + Math.random() * 1.3) * s;
      const sz = 0.06 + Math.random() * 0.08;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.84, sz * 0.84, sz * 0.84), midOrange);
      p.position.set((Math.random() - 0.5) * spread, y, (Math.random() - 0.5) * spread);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 2.5 + Math.random() * 3.5; p._phase = Math.random() * 6.28;
      p._rise = 0.08 + Math.random() * 0.05;
      this.mesh.add(p); particles.push(p);
    }
    // outer flames — red, largest spread
    for (let i = 0; i < 6; i++) {
      const y = (0.2 + Math.random() * 1.0) * s;
      const sz = 0.05 + Math.random() * 0.07;
      const mat = i < 3 ? outerRed : deepRed;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.9, sz * 0.9, sz * 0.9), mat);
      p.position.set((Math.random() - 0.5) * spread * 1.2, y, (Math.random() - 0.5) * spread * 1.2);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 2 + Math.random() * 3; p._phase = Math.random() * 6.28;
      p._rise = 0.06 + Math.random() * 0.04;
      this.mesh.add(p); particles.push(p);
    }
    // flame tips — small bright pieces that rise highest
    for (let i = 0; i < 4; i++) {
      const y = (0.8 + Math.random() * 0.7) * s;
      const sz = 0.03 + Math.random() * 0.04;
      const mat = i < 2 ? coreYellow : sparkMat;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 1.02, sz * 1.02, sz * 1.02), mat);
      p.position.set((Math.random() - 0.5) * 0.2 * s, y, (Math.random() - 0.5) * 0.2 * s);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 4 + Math.random() * 4; p._phase = Math.random() * 6.28;
      p._rise = 0.15 + Math.random() * 0.1;
      this.mesh.add(p); particles.push(p);
    }
    // sparks — tiny bright specks that jump high
    for (let i = 0; i < 5; i++) {
      const y = (0.4 + Math.random() * 0.8) * s;
      const sz = 0.02 + Math.random() * 0.02;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.75, sz * 0.75, sz * 0.75), sparkMat);
      p.position.set((Math.random() - 0.5) * spread, y, (Math.random() - 0.5) * spread);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 5 + Math.random() * 5; p._phase = Math.random() * 6.28;
      p._rise = 0.2 + Math.random() * 0.15;
      this.mesh.add(p); particles.push(p);
    }
    // smoke wisps — dark, rise above the fire
    for (let i = 0; i < 3; i++) {
      const y = (1.2 + Math.random() * 0.5) * s;
      const sz = 0.08 + Math.random() * 0.06;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.75, sz * 0.75, sz * 0.75), smokeMat);
      p.position.set((Math.random() - 0.5) * 0.2 * s, y, (Math.random() - 0.5) * 0.2 * s);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 1.5 + Math.random() * 1.5; p._phase = Math.random() * 6.28;
      p._rise = 0.12 + Math.random() * 0.08;
      this.mesh.add(p); particles.push(p);
    }
    this._fireParticles = particles;
    this._fireAnimTime = 0;
  }

  _removeFireVFX() {
    if (!this._fireParticles) return;
    for (const p of this._fireParticles) {
      this.mesh.remove(p);
    }
    this._fireParticles = null;
  }

  takeDamage(amount) {
    if (!this.alive) return;
    this.hp -= amount;
    this._hitRecoil = 0.2; // trigger recoil animation
    // update hp bar
    const ratio = Math.max(0, this.hp / this.maxHp);
    this.hpFill.scale.x = ratio;
    // flash all materials red
    const mats = [];
    this.mesh.traverse(c => {
      if (c.isMesh && c.material && c !== this.hpFill && !mats.includes(c.material)) mats.push(c.material);
    });
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff4444));
    setTimeout(() => mats.forEach((m, i) => m.color.setHex(origColors[i])), 80);
    if (this.hp <= 0) this.die();
  }

  die() {
    this.alive = false;
    this._removeFireVFX();
    this.scene.remove(this.mesh);
  }

  update(dt, playerPos) {
    if (!this.alive) return;

    // burn DoT
    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.burnTickTimer -= dt;
      if (this.burnTickTimer <= 0) {
        this.takeDamage(this.burnDamage);
        this.burnTickTimer += this.burnInterval;
        if (!this.alive) return;
      }
      // animate fire particles
      if (this._fireParticles) {
        this._fireAnimTime += dt;
        const t = this._fireAnimTime;
        for (const p of this._fireParticles) {
          // rise + wave motion
          const rise = p._rise || 0.08;
          p.position.y = p._baseY + Math.sin(t * p._freq + p._phase) * rise + Math.abs(Math.sin(t * 3.5 + p._phase)) * rise * 0.5;
          p.position.x = p._baseX + Math.sin(t * p._freq * 0.7 + p._phase + 1.0) * 0.07;
          p.position.z = p._baseZ + Math.sin(t * p._freq * 0.6 + p._phase + 2.0) * 0.07;
          // flicker scale + rotation
          const flicker = 0.5 + 0.5 * Math.sin(t * p._freq * 2.5 + p._phase);
          p.scale.setScalar(flicker);
          p.rotation.y = t * p._freq * 0.3;
          p.rotation.z = Math.sin(t * 2 + p._phase) * 0.3;
        }
      }
      if (this.burnTimer <= 0) {
        this.burnTimer = 0;
        this.burnDamage = 0;
        this._removeFireVFX();
      }
    }

    // hp bar billboard
    this.hpBar.lookAt(
      playerPos.x,
      this.hpBar.position.y + this.mesh.position.y,
      playerPos.z
    );

    const dist = this.mesh.position.distanceTo(playerPos);
    let isMoving = false;

    // state machine
    switch (this.state) {
      case 'idle':
        if (dist < this.aggroRange) this.state = 'chase';
        break;

      case 'chase':
        if (dist > this.aggroRange * 1.5) { this.state = 'idle'; break; }
        if (dist < this.attackRange) {
          this.state = 'attack';
          this.hitDealt = false;
          this._atkPhase = 1;
          this._atkTime = 0;
          break;
        }
        isMoving = true;
        // move toward player
        _dir.copy(playerPos).sub(this.mesh.position);
        _dir.y = 0;
        _dir.normalize();
        this.mesh.position.addScaledVector(_dir, this.speed * dt);
        this.mesh.position.y = 0;
        // face player
        this.mesh.rotation.y = Math.atan2(_dir.x, _dir.z);
        break;

      case 'attack':
        this._atkTime += dt;
        this._updateAttackAnim();
        break;
    }

    // ── ANIMATION ──
    const REST_ARM = -0.7;
    const isMini = this.type === 'miniboss';
    const walkFreq = isMini ? 5 : 7;
    const legAmp = isMini ? 0.4 : 0.55;
    const armAmp = isMini ? 0.25 : 0.4;

    // smooth idle/move blend
    const targetBlend = isMoving ? 1 : 0;
    this._moveBlend += (targetBlend - this._moveBlend) * 6 * dt;
    const mb = this._moveBlend;

    // hit recoil
    if (this._hitRecoil > 0) {
      this._hitRecoil -= dt;
      const recoilAmt = Math.max(0, this._hitRecoil / 0.2);
      this.mesh.rotation.z = Math.sin(this._hitRecoil * 40) * 0.15 * recoilAmt;
    } else {
      this.mesh.rotation.z *= (1 - 8 * dt);
    }

    // walk cycle
    if (isMoving) {
      this._walkCycle += dt * walkFreq;
    } else {
      this._walkCycle *= (1 - 3 * dt);
    }

    const t = Math.sin(this._walkCycle);
    const t2 = Math.sin(this._walkCycle * 2);

    // idle oscillator
    this._idleTime += dt * (1 - mb);
    const sway = Math.sin(this._idleTime * 2);
    const slowSway = Math.sin(this._idleTime * 0.8);

    // legs — blend walk with idle
    const legL = t * legAmp * mb;
    const legR = -t * legAmp * mb;
    this.leftLeg.rotation.x += (legL - this.leftLeg.rotation.x) * 10 * dt;
    this.rightLeg.rotation.x += (legR - this.rightLeg.rotation.x) * 10 * dt;

    // arms
    if (this.state !== 'attack') {
      const lArmTarget = -t * armAmp * mb + sway * 0.04 * (1 - mb);
      this.leftArm.rotation.x += (lArmTarget - this.leftArm.rotation.x) * 8 * dt;
      const rArmTarget = REST_ARM + t * 0.2 * mb + sway * 0.03 * (1 - mb);
      this.rightArm.rotation.x += (rArmTarget - this.rightArm.rotation.x) * 8 * dt;
    }

    // body bob — skeletons have a jerkier step
    if (!isMini) {
      this.mesh.position.y = Math.abs(t) * 0.04 * mb;
    } else {
      // miniboss: heavier, slower bob with ground impact
      this.mesh.position.y = Math.max(0, t2 * 0.03) * mb;
    }

    // torso lean forward while chasing
    // (applied via slight mesh tilt since enemies don't have upperBody group)
    // shoulder roll / lean
    const leanZ = t * 0.04 * mb + slowSway * 0.02 * (1 - mb);
    this.leftArm.rotation.z = leanZ * mb;
    this.rightArm.rotation.z = -leanZ * mb;
  }

  /** Multi-phase attack animation */
  _updateAttackAnim() {
    const t = this._atkTime;
    const isMini = this.type === 'miniboss';
    const REST_ARM = -0.7;

    // timings — miniboss is slower/heavier
    const RAISE   = isMini ? 0.25 : 0.12;
    const SLASH   = isMini ? 0.10 : 0.07;
    const FOLLOW  = isMini ? 0.08 : 0.05;
    const RECOVER = isMini ? 0.22 : 0.14;

    if (this._atkPhase === 1) {
      // ── RAISE: arm goes from rest up overhead ──
      const p = Math.min(t / RAISE, 1);
      const ease = p * p;
      this.rightArm.rotation.x = REST_ARM + (-2.4 - REST_ARM) * ease;
      this.rightArm.rotation.z = -0.2 * ease;
      if (isMini) this.leftArm.rotation.x = -0.4 * ease;
      if (t >= RAISE) { this._atkPhase = 2; this._atkTime = 0; }

    } else if (this._atkPhase === 2) {
      // ── SLASH: fast chop downward ──
      const p = Math.min(t / SLASH, 1);
      const ease = 1 - (1 - p) * (1 - p);
      this.rightArm.rotation.x = -2.4 + 2.8 * ease;
      this.rightArm.rotation.z = -0.2 * (1 - ease);
      if (isMini) this.leftArm.rotation.x = -0.4 + 0.6 * ease;
      if (t >= SLASH) { this._atkPhase = 3; this._atkTime = 0; }

    } else if (this._atkPhase === 3) {
      // ── FOLLOW-THROUGH: overshoot ──
      const p = Math.min(t / FOLLOW, 1);
      const ease = 1 - (1 - p) * (1 - p);
      this.rightArm.rotation.x = 0.4 + 0.15 * ease;
      this.rightArm.rotation.z = 0;
      if (isMini) this.leftArm.rotation.x = 0.2 * (1 - ease);
      if (t >= FOLLOW) { this._atkPhase = 4; this._atkTime = 0; }

    } else if (this._atkPhase === 4) {
      // ── RECOVER: ease back to forward rest ──
      const p = Math.min(t / RECOVER, 1);
      const ease = p * (2 - p);
      this.rightArm.rotation.x = 0.55 + (REST_ARM - 0.55) * ease;
      this.rightArm.rotation.z = 0;
      if (isMini) this.leftArm.rotation.x *= (1 - ease);
      if (t >= RECOVER) {
        this._atkPhase = 0;
        this.rightArm.rotation.x = REST_ARM;
        this.rightArm.rotation.z = 0;
        this.leftArm.rotation.x = 0;
        this.attackCooldown = 1 / this.attackSpeed;
        this.state = 'chase';
      }
    }
  }

  /** Returns damage if enemy is currently slashing and in range, else 0 */
  getAttackDamage(playerPos) {
    if (!this.alive) return 0;
    // only deal damage during the slash phase (phase 2)
    if (this.state !== 'attack' || this._atkPhase !== 2 || this.hitDealt) return 0;
    const dist = this.mesh.position.distanceTo(playerPos);
    if (dist < this.attackRange + 0.5) {
      this.hitDealt = true;
      return this.damage;
    }
    return 0;
  }
}

/* ── Enemy manager ── */

/** Max weapon/armor tier that can drop at a given dungeon level */
function maxDropTier(dungeonLevel) {
  if (dungeonLevel <= 2) return 1;
  if (dungeonLevel <= 4) return 2;
  if (dungeonLevel <= 9) return 3;
  if (dungeonLevel <= 14) return 4;
  if (dungeonLevel <= 19) return 5;
  return 6;
}

export class EnemyManager {
  constructor(scene, dungeonLevel) {
    this.scene = scene;
    this.dungeonLevel = dungeonLevel || 1;
    this.enemies = [];
  }

  spawnForRoom(room, isBossNearby) {
    if (room.enemiesSpawned || room.type === 'entrance' || room.type === 'boss' || room.type === 'sobek_boss' || room.type === 'quiz_chamber' || room.type === 'cookie_chamber') return;
    room.enemiesSpawned = true;

    const S = CONFIG.ROOM_SIZE;
    const cx = room.gx * S;
    const cz = room.gy * S;

    if (room.type === 'miniboss') {
      const e = new Enemy(this.scene, 'miniboss', new THREE.Vector3(cx, 0, cz));
      // scale up minibosses in Sobek's pyramid
      if (this.dungeonLevel >= 5) {
        e.maxHp = 40;
        e.hp = e.maxHp;
        e.damage = CONFIG.MINIBOSS_DAMAGE * 1.5;
        e.speed = CONFIG.MINIBOSS_SPEED * 1.2;
        e.gold = CONFIG.MINIBOSS_GOLD * 2;
      }
      // miniboss drops weapon upgrade or map fragment (tier-gated by dungeon level)
      const maxTier = maxDropTier(this.dungeonLevel);
      const weaponKeys = Object.keys(CONFIG.WEAPONS).filter(k => {
        const t = CONFIG.WEAPONS[k].tier;
        return t >= 1 && t <= maxTier;
      });
      // miniboss drops either a weapon or armor
      if (Math.random() < 0.55) {
        const armorKeys = Object.keys(CONFIG.ARMORS).filter(k => {
          const t = CONFIG.ARMORS[k].tier;
          return t >= 1 && t <= maxTier;
        });
        if (armorKeys.length > 0) e.dropsArmor = armorKeys[Math.floor(Math.random() * armorKeys.length)];
      } else {
        if (weaponKeys.length > 0) e.dropsWeapon = weaponKeys[Math.floor(Math.random() * weaponKeys.length)];
      }
      e.dropsMapFragment = true;
      this.enemies.push(e);
      return;
    }

    const count = isBossNearby
      ? CONFIG.ENEMIES_NEAR_BOSS
      : CONFIG.ENEMIES_PER_ROOM_MIN + Math.floor(Math.random() * (CONFIG.ENEMIES_PER_ROOM_MAX - CONFIG.ENEMIES_PER_ROOM_MIN + 1));

    for (let i = 0; i < count; i++) {
      const ox = (Math.random() - 0.5) * (S * 0.6);
      const oz = (Math.random() - 0.5) * (S * 0.6);
      const e = new Enemy(this.scene, 'skeleton', new THREE.Vector3(cx + ox, 0, cz + oz));
      // scale up skeletons in Sobek's pyramid (level 5+)
      if (this.dungeonLevel >= 5) {
        e.maxHp = 20;
        e.hp = e.maxHp;
        e.damage = CONFIG.SKELETON_DAMAGE * 2;
        e.speed = CONFIG.SKELETON_SPEED * 1.3;
        e.attackSpeed = CONFIG.SKELETON_ATTACK_SPEED * 1.2;
        e.gold = CONFIG.SKELETON_GOLD * 3;
      }
      // first skeleton at entrance adjacent room can have map fragment
      if (i === 0 && room.hasMapFragment) {
        e.dropsMapFragment = true;
      }
      // chance to drop a weapon or armor (tier-gated by dungeon level)
      const dropRoll = Math.random();
      const mt = maxDropTier(this.dungeonLevel);
      if (dropRoll < 0.12) {
        const weaponKeys = Object.keys(CONFIG.WEAPONS).filter(k => {
          const t = CONFIG.WEAPONS[k].tier;
          return t >= 1 && t <= mt;
        });
        if (weaponKeys.length > 0) e.dropsWeapon = weaponKeys[Math.floor(Math.random() * weaponKeys.length)];
      } else if (dropRoll < 0.22) {
        const armorKeys = Object.keys(CONFIG.ARMORS).filter(k => {
          const t = CONFIG.ARMORS[k].tier;
          return t >= 1 && t <= mt;
        });
        if (armorKeys.length > 0) e.dropsArmor = armorKeys[Math.floor(Math.random() * armorKeys.length)];
      }
      this.enemies.push(e);
    }
  }

  update(dt, playerPos) {
    for (const e of this.enemies) {
      e.update(dt, playerPos);
    }
  }

  /** Check all enemies attacking player, return total damage */
  checkEnemyAttacks(playerPos) {
    let total = 0;
    for (const e of this.enemies) {
      total += e.getAttackDamage(playerPos);
    }
    return total;
  }

  /** Check player attack against enemies */
  checkPlayerAttack(origin, dir, range, damage) {
    const hits = [];
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const toEnemy = new THREE.Vector3().subVectors(e.mesh.position, origin);
      toEnemy.y = 0;
      const dist = toEnemy.length();
      if (dist > range) continue;
      // angle check
      toEnemy.normalize();
      const dot = toEnemy.dot(dir);
      if (dot > 0.4) { // roughly 65° cone
        e.takeDamage(damage);
        hits.push(e);
      }
    }
    return hits;
  }

  clearAll() {
    for (const e of this.enemies) {
      if (e.alive) this.scene.remove(e.mesh);
    }
    this.enemies.length = 0;
  }

  getDeadEnemies() {
    return this.enemies.filter(e => !e.alive);
  }
}
