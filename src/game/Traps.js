import * as THREE from 'three';
import { CONFIG } from '../config.js';

class Trap {
  constructor(scene, type, position, roomSize) {
    this.scene = scene;
    this.type = type;
    this.active = true;
    this.mesh = null;
    this.roomCenter = position.clone();
    this.roomSize = roomSize;
    this.timer = 0;
    this.phase = 0; // for state tracking
    this.triggered = false;

    this._build(type, position);
  }

  _build(type, pos) {
    const mat = new THREE.MeshLambertMaterial({ color: CONFIG.COLOR_TRAP_HIGHLIGHT, flatShading: true });
    const stoneMat = new THREE.MeshLambertMaterial({ color: 0x776655, flatShading: true });

    switch (type) {
      case 'crush_wall': {
        // Two walls that close in from sides
        this.mesh = new THREE.Group();
        const hs = this.roomSize / 2 - 1;
        const wallGeo = new THREE.BoxGeometry(0.8, CONFIG.WALL_HEIGHT - 1, this.roomSize * 0.5);

        this.leftWall = new THREE.Mesh(wallGeo, stoneMat);
        this.leftWall.position.set(pos.x - hs, CONFIG.WALL_HEIGHT / 2, pos.z);
        this.mesh.add(this.leftWall);

        this.rightWall = new THREE.Mesh(wallGeo, stoneMat);
        this.rightWall.position.set(pos.x + hs, CONFIG.WALL_HEIGHT / 2, pos.z);
        this.mesh.add(this.rightWall);

        this.startLeft = pos.x - hs;
        this.startRight = pos.x + hs;
        this.closeGap = 2.0; // minimum gap when closed
        this.phase = 0; // 0 = open, 1 = closing, 2 = closed/pause, 3 = opening
        break;
      }
      case 'pitfall': {
        // Dark floor tile that the player falls through
        this.mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(3, 3),
          new THREE.MeshLambertMaterial({ color: 0x332211, flatShading: true })
        );
        this.mesh.rotation.x = -Math.PI / 2;
        this.mesh.position.set(pos.x + (Math.random() - 0.5) * 4, 0.02, pos.z + (Math.random() - 0.5) * 4);
        // subtle warning lines
        const line = new THREE.Mesh(
          new THREE.PlaneGeometry(2.8, 0.1),
          new THREE.MeshLambertMaterial({ color: 0x554422 })
        );
        line.rotation.x = -Math.PI / 2;
        line.position.y = 0.03;
        this.mesh.add(line);
        break;
      }
      case 'boulder': {
        // Rolling boulder with trigger tile
        this.mesh = new THREE.Group();

        // trigger tile
        this.trigger = new THREE.Mesh(
          new THREE.PlaneGeometry(2, 2),
          new THREE.MeshLambertMaterial({ color: 0x997755, flatShading: true })
        );
        this.trigger.rotation.x = -Math.PI / 2;
        this.trigger.position.set(pos.x, 0.02, pos.z);
        this.mesh.add(this.trigger);

        // boulder (starts hidden at room edge)
        this.boulder = new THREE.Mesh(
          new THREE.IcosahedronGeometry(CONFIG.BOULDER_RADIUS, 1),
          stoneMat
        );
        const hs2 = this.roomSize / 2 - 1;
        this.boulderStart = new THREE.Vector3(pos.x - hs2, CONFIG.BOULDER_RADIUS, pos.z);
        this.boulderEnd = new THREE.Vector3(pos.x + hs2, CONFIG.BOULDER_RADIUS, pos.z);
        this.boulder.position.copy(this.boulderStart);
        this.boulder.visible = false;
        this.mesh.add(this.boulder);
        break;
      }
    }

    if (this.mesh) this.scene.add(this.mesh);
  }

  update(dt, playerPos) {
    if (!this.active) return 0;

    switch (this.type) {
      case 'crush_wall': return this._updateCrush(dt, playerPos);
      case 'pitfall':    return this._updatePitfall(dt, playerPos);
      case 'boulder':    return this._updateBoulder(dt, playerPos);
    }
    return 0;
  }

  _updateCrush(dt, playerPos) {
    let dmg = 0;
    const speed = CONFIG.CRUSH_WALL_SPEED;
    const cx = (this.startLeft + this.startRight) / 2;

    switch (this.phase) {
      case 0: // open — wait then start closing
        this.timer += dt;
        if (this.timer > CONFIG.CRUSH_WALL_PAUSE + 1) {
          this.phase = 1;
          this.timer = 0;
        }
        break;
      case 1: // closing
        this.leftWall.position.x += speed * dt;
        this.rightWall.position.x -= speed * dt;
        if (this.rightWall.position.x - this.leftWall.position.x <= this.closeGap) {
          this.phase = 2;
          this.timer = 0;
        }
        // check crush
        if (Math.abs(playerPos.x - cx) < (this.rightWall.position.x - this.leftWall.position.x) / 2 + 0.5
            && Math.abs(playerPos.z - this.leftWall.position.z) < this.roomSize * 0.3) {
          if (this.rightWall.position.x - this.leftWall.position.x < 2.5) {
            dmg = CONFIG.CRUSH_WALL_DAMAGE * dt * 3;
          }
        }
        break;
      case 2: // closed pause
        this.timer += dt;
        if (this.timer > CONFIG.CRUSH_WALL_PAUSE) {
          this.phase = 3;
          this.timer = 0;
        }
        break;
      case 3: // opening
        this.leftWall.position.x -= speed * dt;
        this.rightWall.position.x += speed * dt;
        if (this.leftWall.position.x <= this.startLeft) {
          this.leftWall.position.x = this.startLeft;
          this.rightWall.position.x = this.startRight;
          this.phase = 0;
          this.timer = 0;
        }
        break;
    }
    return dmg;
  }

  _updatePitfall(dt, playerPos) {
    const px = this.mesh.position.x;
    const pz = this.mesh.position.z;
    const dx = playerPos.x - px;
    const dz = playerPos.z - pz;
    if (Math.abs(dx) < 1.4 && Math.abs(dz) < 1.4) {
      return CONFIG.PITFALL_DAMAGE;
    }
    return 0;
  }

  _updateBoulder(dt, playerPos) {
    if (!this.triggered) {
      // check if player steps on trigger
      const tx = this.trigger.position.x;
      const tz = this.trigger.position.z;
      const dx = playerPos.x - tx;
      const dz = playerPos.z - tz;
      if (Math.abs(dx) < 1.2 && Math.abs(dz) < 1.2) {
        this.triggered = true;
        this.boulder.visible = true;
        this.boulder.position.copy(this.boulderStart);
      }
      return 0;
    }

    // roll boulder
    this.boulder.position.lerp(this.boulderEnd, CONFIG.BOULDER_SPEED * dt * 0.15);
    this.boulder.rotation.z -= CONFIG.BOULDER_SPEED * dt;

    // check hit
    const dist = new THREE.Vector2(
      playerPos.x - this.boulder.position.x,
      playerPos.z - this.boulder.position.z
    ).length();
    if (dist < CONFIG.BOULDER_RADIUS + CONFIG.PLAYER_RADIUS) {
      // only damage once
      this.active = false;
      return CONFIG.BOULDER_DAMAGE;
    }

    // deactivate when reached end
    if (this.boulder.position.distanceTo(this.boulderEnd) < 0.5) {
      this.active = false;
      this.boulder.visible = false;
    }
    return 0;
  }

  remove() {
    if (this.mesh) this.scene.remove(this.mesh);
  }
}

/* ── Trap Manager ── */
export class TrapManager {
  constructor(scene) {
    this.scene = scene;
    this.traps = [];
  }

  spawnForRoom(room) {
    if (room.trapsSpawned || room.type !== 'trap') return;
    room.trapsSpawned = true;

    const S = CONFIG.ROOM_SIZE;
    const pos = new THREE.Vector3(room.gx * S, 0, room.gy * S);

    // pick 1-2 trap types
    const types = ['crush_wall', 'pitfall', 'boulder'];
    const count = 1 + Math.floor(Math.random() * 2);
    for (let i = 0; i < count; i++) {
      const t = types[Math.floor(Math.random() * types.length)];
      const offset = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        0,
        (Math.random() - 0.5) * 2
      );
      this.traps.push(new Trap(this.scene, t, pos.clone().add(offset), S));
    }
  }

  update(dt, playerPos) {
    let totalDmg = 0;
    for (const t of this.traps) {
      totalDmg += t.update(dt, playerPos);
    }
    return totalDmg;
  }

  clearAll() {
    for (const t of this.traps) t.remove();
    this.traps.length = 0;
  }
}
