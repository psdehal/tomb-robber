import * as THREE from 'three';
import { CONFIG } from '../config.js';

class LootItem {
  constructor(scene, type, value, position) {
    this.scene = scene;
    this.type = type;     // 'weapon' | 'gold' | 'health' | 'map_fragment'
    this.value = value;   // weapon key, gold amount, heal amount, or fragment count
    this.pickedUp = false;
    this.baseY = CONFIG.LOOT_FLOAT_HEIGHT;
    this.time = Math.random() * Math.PI * 2;

    this.mesh = this._build(type);
    this.mesh.position.copy(position);
    this.mesh.position.y = this.baseY;
    scene.add(this.mesh);
  }

  _build(type) {
    const g = new THREE.Group();
    let mat;
    switch (type) {
      case 'weapon':
        mat = new THREE.MeshLambertMaterial({ color: 0xccccff, emissive: 0x4444aa, emissiveIntensity: 0.3, flatShading: true });
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.1), mat));
        break;
      case 'gold':
        mat = new THREE.MeshLambertMaterial({ color: 0xffcc00, emissive: 0xffaa00, emissiveIntensity: 0.4, flatShading: true });
        g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 6), mat));
        break;
      case 'health':
        mat = new THREE.MeshLambertMaterial({ color: 0xff4444, emissive: 0xff0000, emissiveIntensity: 0.3, flatShading: true });
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.25), mat));
        // cross shape
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.08), mat);
        arm.position.y = 0.02;
        g.add(arm);
        break;
      case 'map_fragment':
        mat = new THREE.MeshLambertMaterial({ color: 0xddcc88, emissive: 0xaa8844, emissiveIntensity: 0.2, flatShading: true });
        g.add(new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.35), mat));
        break;
    }

    // glow ring
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.4, 8),
      new THREE.MeshBasicMaterial({ color: CONFIG.LOOT_GLOW_COLOR, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.3;
    g.add(ring);

    return g;
  }

  update(dt) {
    if (this.pickedUp) return;
    this.time += dt * CONFIG.LOOT_BOB_SPEED;
    this.mesh.position.y = this.baseY + Math.sin(this.time) * CONFIG.LOOT_BOB_AMP;
    this.mesh.rotation.y += dt * 1.5;
  }

  pickup() {
    this.pickedUp = true;
    this.scene.remove(this.mesh);
  }
}

/* ── Loot Manager ── */
export class LootManager {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.nearbyItem = null; // closest interactable item
  }

  spawnForRoom(room) {
    if (room.lootSpawned) return;
    room.lootSpawned = true;

    const S = CONFIG.ROOM_SIZE;
    const cx = room.gx * S;
    const cz = room.gy * S;

    if (room.type === 'loot') {
      // weapon
      const weaponKeys = Object.keys(CONFIG.WEAPONS).filter(k => CONFIG.WEAPONS[k].tier >= 1);
      const wk = weaponKeys[Math.floor(Math.random() * weaponKeys.length)];
      this.items.push(new LootItem(this.scene, 'weapon', wk,
        new THREE.Vector3(cx + (Math.random() - 0.5) * 4, 0, cz + (Math.random() - 0.5) * 4)));

      // some gold
      this.items.push(new LootItem(this.scene, 'gold', 10 + Math.floor(Math.random() * 15),
        new THREE.Vector3(cx + (Math.random() - 0.5) * 5, 0, cz + (Math.random() - 0.5) * 5)));

      // maybe health
      if (Math.random() < 0.5) {
        this.items.push(new LootItem(this.scene, 'health', 5,
          new THREE.Vector3(cx + (Math.random() - 0.5) * 4, 0, cz + (Math.random() - 0.5) * 4)));
      }
    }
  }

  /** Spawn loot from a dead enemy */
  spawnEnemyDrop(enemy) {
    const pos = enemy.mesh.position.clone();
    pos.y = 0;

    // gold
    this.items.push(new LootItem(this.scene, 'gold', enemy.gold, pos.clone().add(new THREE.Vector3(0.3, 0, 0))));

    // weapon drop
    if (enemy.dropsWeapon) {
      this.items.push(new LootItem(this.scene, 'weapon', enemy.dropsWeapon, pos.clone().add(new THREE.Vector3(-0.3, 0, 0))));
    }

    // map fragment drop
    if (enemy.dropsMapFragment) {
      this.items.push(new LootItem(this.scene, 'map_fragment', 1, pos.clone().add(new THREE.Vector3(0, 0, 0.3))));
    }
  }

  update(dt, playerPos) {
    this.nearbyItem = null;
    let minDist = CONFIG.INTERACT_RANGE;

    for (const item of this.items) {
      if (item.pickedUp) continue;
      item.update(dt);
      const dist = item.mesh.position.distanceTo(playerPos);
      if (dist < minDist) {
        minDist = dist;
        this.nearbyItem = item;
      }
    }
  }

  /** Try to pick up nearest item. Returns item or null. */
  tryPickup(player) {
    if (!this.nearbyItem) return null;
    const item = this.nearbyItem;
    item.pickup();

    switch (item.type) {
      case 'gold':
        player.money += item.value;
        break;
      case 'weapon':
        player.equipWeapon(item.value);
        break;
      case 'health':
        player.heal(item.value);
        break;
      case 'map_fragment':
        player.mapFragments += item.value;
        break;
    }

    this.nearbyItem = null;
    return item;
  }

  clearAll() {
    for (const item of this.items) {
      if (!item.pickedUp) this.scene.remove(item.mesh);
    }
    this.items.length = 0;
  }
}
