import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Lightweight combat helper:
 *  – player melee attacks vs enemies
 *  – ranged attacks (bow/magic) via ProjectileManager
 *  – enemy damage ticks against player
 */
export class Combat {
  constructor(player, enemyManager, boss, projectiles) {
    this.player = player;
    this.enemies = enemyManager;
    this.boss = boss;
    this.projectiles = projectiles;
    this._hitFlashQueue = [];
    this.extraTargets = []; // additional targets (e.g. Sobek crocs)
  }

  setBoss(boss) {
    this.boss = boss;
  }

  /** Raycast mouse into world, return aim direction from origin toward ground hit */
  _getMouseAimDir(camera, mouseX, mouseY, origin) {
    if (!camera || mouseX === undefined) return null;
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(mouseX, mouseY), camera);
    // intersect a ground plane at player height (y = origin.y)
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -origin.y);
    const hitPoint = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(groundPlane, hitPoint)) return null;
    const aimDir = hitPoint.sub(origin);
    aimDir.y = 0;
    if (aimDir.lengthSq() < 0.01) return null;
    return aimDir.normalize();
  }

  /** Called when player clicks attack */
  playerAttack(camera, mouseX, mouseY) {
    const p = this.player;
    if (!p.tryAttack()) return;

    const { origin, dir } = p.getAttackRay();
    const dmg = p.weapon.damage + (p.bonusDamage || 0);

    const isRanged = p.weapon.type === 'bow' || p.weapon.type === 'magic' || p.weapon.type === 'compound';
    if (isRanged) {
      // aim toward mouse cursor in 3D world
      const aimDir = this._getMouseAimDir(camera, mouseX, mouseY, origin) || dir;
      this.projectiles.fire(origin, aimDir, dmg, 'player');
    } else {
      // melee
      const hits = this.enemies.checkPlayerAttack(origin, dir, p.weapon.range, dmg);

      // apply burn for flame sword
      const burn = p.weapon.burn;
      if (burn && hits.length > 0) {
        for (const e of hits) {
          e.applyBurn(burn.damage, burn.interval, burn.duration);
        }
      }

      // also check boss
      if (this.boss && this.boss.alive) {
        const toB = new THREE.Vector3().subVectors(this.boss.mesh.position, origin);
        toB.y = 0;
        const dist = toB.length();
        if (dist < p.weapon.range) {
          toB.normalize();
          if (toB.dot(dir) > 0.4) {
            this.boss.takeDamage(dmg);
            // apply burn to boss
            if (burn) {
              if (!this.boss.burnTimer) this.boss.burnTimer = 0;
              this.boss._burnDmg = burn.damage;
              this.boss._burnInterval = burn.interval;
              this.boss.burnTimer = burn.duration;
              this.boss._burnTickTimer = burn.interval;
              this._spawnBossFireVFX();
            }
          }
        }
      }
    }
  }

  _spawnBossFireVFX() {
    if (!this.boss || this.boss._fireParticles) return;
    const coreWhite = new THREE.MeshLambertMaterial({ color: 0xffffcc, emissive: 0xffeeaa, emissiveIntensity: 1.0, flatShading: true });
    const coreYellow = new THREE.MeshLambertMaterial({ color: 0xffdd33, emissive: 0xffcc00, emissiveIntensity: 0.9, flatShading: true });
    const midOrange = new THREE.MeshLambertMaterial({ color: 0xff8800, emissive: 0xff6600, emissiveIntensity: 0.7, flatShading: true });
    const outerRed = new THREE.MeshLambertMaterial({ color: 0xff3300, emissive: 0xcc2200, emissiveIntensity: 0.5, flatShading: true });
    const deepRed = new THREE.MeshLambertMaterial({ color: 0xaa1100, emissive: 0x881100, emissiveIntensity: 0.4, flatShading: true });
    const smokeMat = new THREE.MeshLambertMaterial({ color: 0x332222, flatShading: true, transparent: true, opacity: 0.4 });
    const sparkMat = new THREE.MeshLambertMaterial({ color: 0xffff88, emissive: 0xffdd44, emissiveIntensity: 1.0, flatShading: true });
    const particles = [];
    const spread = 0.7;
    // core — bright white/yellow
    for (let i = 0; i < 6; i++) {
      const y = 0.4 + i * 0.4;
      const sz = 0.14 + Math.random() * 0.08;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 1.08, sz * 1.08, sz * 1.08), i < 3 ? coreWhite : coreYellow);
      p.position.set((Math.random() - 0.5) * 0.3, y, (Math.random() - 0.5) * 0.3);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 3 + Math.random() * 3; p._phase = Math.random() * 6.28;
      p._rise = 0.14 + Math.random() * 0.08;
      this.boss.mesh.add(p); particles.push(p);
    }
    // mid — orange
    for (let i = 0; i < 10; i++) {
      const y = 0.2 + Math.random() * 2.2;
      const sz = 0.1 + Math.random() * 0.12;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.96, sz * 0.96, sz * 0.96), midOrange);
      p.position.set((Math.random() - 0.5) * spread, y, (Math.random() - 0.5) * spread);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 2.5 + Math.random() * 3.5; p._phase = Math.random() * 6.28;
      p._rise = 0.1 + Math.random() * 0.08;
      this.boss.mesh.add(p); particles.push(p);
    }
    // outer — red
    for (let i = 0; i < 8; i++) {
      const y = 0.3 + Math.random() * 1.8;
      const sz = 0.08 + Math.random() * 0.1;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 1.02, sz * 1.02, sz * 1.02), i < 4 ? outerRed : deepRed);
      p.position.set((Math.random() - 0.5) * spread * 1.3, y, (Math.random() - 0.5) * spread * 1.3);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 2 + Math.random() * 3; p._phase = Math.random() * 6.28;
      p._rise = 0.08 + Math.random() * 0.06;
      this.boss.mesh.add(p); particles.push(p);
    }
    // tips
    for (let i = 0; i < 6; i++) {
      const y = 1.2 + Math.random() * 1.2;
      const sz = 0.04 + Math.random() * 0.06;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 1.14, sz * 1.14, sz * 1.14), i < 3 ? coreYellow : sparkMat);
      p.position.set((Math.random() - 0.5) * 0.4, y, (Math.random() - 0.5) * 0.4);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 4 + Math.random() * 4; p._phase = Math.random() * 6.28;
      p._rise = 0.2 + Math.random() * 0.12;
      this.boss.mesh.add(p); particles.push(p);
    }
    // sparks
    for (let i = 0; i < 8; i++) {
      const y = 0.5 + Math.random() * 1.5;
      const sz = 0.025 + Math.random() * 0.03;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.84, sz * 0.84, sz * 0.84), sparkMat);
      p.position.set((Math.random() - 0.5) * spread, y, (Math.random() - 0.5) * spread);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 5 + Math.random() * 5; p._phase = Math.random() * 6.28;
      p._rise = 0.25 + Math.random() * 0.2;
      this.boss.mesh.add(p); particles.push(p);
    }
    // smoke
    for (let i = 0; i < 5; i++) {
      const y = 2.0 + Math.random() * 0.8;
      const sz = 0.12 + Math.random() * 0.1;
      const p = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.84, sz * 0.84, sz * 0.84), smokeMat);
      p.position.set((Math.random() - 0.5) * 0.4, y, (Math.random() - 0.5) * 0.4);
      p._baseY = y; p._baseX = p.position.x; p._baseZ = p.position.z;
      p._freq = 1.5 + Math.random() * 1.5; p._phase = Math.random() * 6.28;
      p._rise = 0.15 + Math.random() * 0.1;
      this.boss.mesh.add(p); particles.push(p);
    }
    this.boss._fireParticles = particles;
    this.boss._fireAnimTime = 0;
  }

  _removeBossFireVFX() {
    if (!this.boss || !this.boss._fireParticles) return;
    for (const p of this.boss._fireParticles) {
      this.boss.mesh.remove(p);
    }
    this.boss._fireParticles = null;
  }

  /** Per-frame update: enemies dealing damage to player */
  update(dt) {
    const playerPos = this.player.mesh.position;

    // enemy melee hits
    const eDmg = this.enemies.checkEnemyAttacks(playerPos);
    if (eDmg > 0) this.player.takeDamage(eDmg);

    // boss hits
    if (this.boss && this.boss.alive) {
      const bDmg = this.boss.getAttackDamage(playerPos);
      if (bDmg > 0) this.player.takeDamage(bDmg);

      // boss burn DoT
      if (this.boss.burnTimer > 0) {
        this.boss.burnTimer -= dt;
        this.boss._burnTickTimer -= dt;
        if (this.boss._burnTickTimer <= 0) {
          this.boss.takeDamage(this.boss._burnDmg);
          this.boss._burnTickTimer += this.boss._burnInterval;
        }
        // animate boss fire
        if (this.boss._fireParticles) {
          this.boss._fireAnimTime = (this.boss._fireAnimTime || 0) + dt;
          const t = this.boss._fireAnimTime;
          for (const p of this.boss._fireParticles) {
            const rise = p._rise || 0.12;
            p.position.y = p._baseY + Math.sin(t * p._freq + p._phase) * rise + Math.abs(Math.sin(t * 3.5 + p._phase)) * rise * 0.5;
            p.position.x = p._baseX + Math.sin(t * p._freq * 0.7 + p._phase + 1.0) * 0.1;
            p.position.z = p._baseZ + Math.sin(t * p._freq * 0.6 + p._phase + 2.0) * 0.1;
            const flicker = 0.5 + 0.5 * Math.sin(t * p._freq * 2.5 + p._phase);
            p.scale.setScalar(flicker);
            p.rotation.y = t * p._freq * 0.3;
            p.rotation.z = Math.sin(t * 2 + p._phase) * 0.3;
          }
        }
        if (this.boss.burnTimer <= 0) {
          this.boss.burnTimer = 0;
          this._removeBossFireVFX();
        }
      }
    }

    // projectiles — include extra targets (sobek crocs)
    const allTargets = this.extraTargets.length > 0
      ? [...this.enemies.enemies, ...this.extraTargets]
      : this.enemies.enemies;
    this.projectiles.update(dt, allTargets, this.player, this.boss);
  }
}
