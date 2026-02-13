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
            if (burn && this.boss.applyBurn) {
              this.boss.applyBurn(burn.damage, burn.interval, burn.duration);
            }
          }
        }
      }
    }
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
    }

    // projectiles — include extra targets (sobek crocs)
    const allTargets = this.extraTargets.length > 0
      ? [...this.enemies.enemies, ...this.extraTargets]
      : this.enemies.enemies;
    this.projectiles.update(dt, allTargets, this.player, this.boss);
  }
}
