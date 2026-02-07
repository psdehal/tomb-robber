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
  }

  setBoss(boss) {
    this.boss = boss;
  }

  /** Called when player clicks attack */
  playerAttack() {
    const p = this.player;
    if (!p.tryAttack()) return;

    const { origin, dir } = p.getAttackRay();

    if (p.weapon.type === 'bow' || p.weapon.type === 'magic') {
      // ranged
      this.projectiles.fire(origin, dir, p.weapon.damage, 'player');
    } else {
      // melee
      const hits = this.enemies.checkPlayerAttack(origin, dir, p.weapon.range, p.weapon.damage);

      // also check boss
      if (this.boss && this.boss.alive) {
        const toB = new THREE.Vector3().subVectors(this.boss.mesh.position, origin);
        toB.y = 0;
        const dist = toB.length();
        if (dist < p.weapon.range) {
          toB.normalize();
          if (toB.dot(dir) > 0.4) {
            this.boss.takeDamage(p.weapon.damage);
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

    // projectiles
    this.projectiles.update(dt, this.enemies.enemies, this.player);
  }
}
