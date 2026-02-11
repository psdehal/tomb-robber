import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { pixelMat } from './PixelTextures.js';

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
    const mat = pixelMat(CONFIG.COLOR_TRAP_HIGHLIGHT, 'metal');
    const stoneMat = pixelMat(0x776655, 'stone');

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
          new THREE.BoxGeometry(3, 3, 0.02),
          new THREE.MeshLambertMaterial({ color: 0x332211, flatShading: true })
        );
        this.mesh.rotation.x = -Math.PI / 2;
        this.mesh.position.set(pos.x + (Math.random() - 0.5) * 4, 0.02, pos.z + (Math.random() - 0.5) * 4);
        // subtle warning lines
        const line = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.1, 0.02),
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
          new THREE.BoxGeometry(2, 2, 0.02),
          new THREE.MeshLambertMaterial({ color: 0x997755, flatShading: true })
        );
        this.trigger.rotation.x = -Math.PI / 2;
        this.trigger.position.set(pos.x, 0.02, pos.z);
        this.mesh.add(this.trigger);

        // boulder (starts hidden at room edge)
        this.boulder = new THREE.Mesh(
          new THREE.BoxGeometry(CONFIG.BOULDER_RADIUS * 1.4, CONFIG.BOULDER_RADIUS * 1.4, CONFIG.BOULDER_RADIUS * 1.4),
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
      case 'spike_pit': {
        // Hidden pit with spikes — disguised floor tile
        this.mesh = new THREE.Group();
        const pitX = pos.x + (Math.random() - 0.5) * 4;
        const pitZ = pos.z + (Math.random() - 0.5) * 4;
        this._pitCenter = new THREE.Vector3(pitX, 0, pitZ);

        // disguised cover tile (looks almost like normal floor)
        this.cover = new THREE.Mesh(
          new THREE.BoxGeometry(3.0, 0.08, 3.0),
          new THREE.MeshLambertMaterial({ color: 0xb89a4a, flatShading: true })
        );
        this.cover.position.set(pitX, 0.04, pitZ);
        this.mesh.add(this.cover);

        // subtle crack lines on cover
        const crackMat = new THREE.MeshLambertMaterial({ color: 0x8a7535, flatShading: true });
        for (let ci = 0; ci < 3; ci++) {
          const crack = new THREE.Mesh(
            new THREE.BoxGeometry(2.6 * (0.5 + Math.random() * 0.5), 0.02, 0.04),
            crackMat
          );
          crack.position.set(pitX + (Math.random() - 0.5) * 0.4, 0.09, pitZ - 0.8 + ci * 0.8);
          crack.rotation.y = (Math.random() - 0.5) * 0.3;
          this.mesh.add(crack);
        }

        // the pit below (hidden initially)
        this.pitGroup = new THREE.Group();
        this.pitGroup.visible = false;

        // dark pit walls
        const pitWallMat = new THREE.MeshLambertMaterial({ color: 0x221100, flatShading: true });
        const pitDepth = 3;
        // floor of pit
        const pitFloor = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.1, 2.8),
          new THREE.MeshLambertMaterial({ color: 0x110800, flatShading: true })
        );
        pitFloor.position.set(pitX, -pitDepth, pitZ);
        this.pitGroup.add(pitFloor);

        // pit walls (4 sides)
        const wallData = [
          { geo: [2.8, pitDepth, 0.2], pos: [pitX, -pitDepth / 2, pitZ - 1.4] },
          { geo: [2.8, pitDepth, 0.2], pos: [pitX, -pitDepth / 2, pitZ + 1.4] },
          { geo: [0.2, pitDepth, 2.8], pos: [pitX - 1.4, -pitDepth / 2, pitZ] },
          { geo: [0.2, pitDepth, 2.8], pos: [pitX + 1.4, -pitDepth / 2, pitZ] },
        ];
        for (const wd of wallData) {
          const w = new THREE.Mesh(new THREE.BoxGeometry(...wd.geo), pitWallMat);
          w.position.set(...wd.pos);
          this.pitGroup.add(w);
        }

        // spikes at bottom
        const spikeMat = pixelMat(0x888888, 'metal');
        const tipMat = new THREE.MeshLambertMaterial({ color: 0xcc2222, flatShading: true });
        for (let sx = -1; sx <= 1; sx++) {
          for (let sz = -1; sz <= 1; sz++) {
            // spike shaft
            const spike = new THREE.Mesh(
              new THREE.BoxGeometry(0.14, 1.2, 0.14),
              spikeMat
            );
            spike.position.set(pitX + sx * 0.7, -pitDepth + 0.6, pitZ + sz * 0.7);
            this.pitGroup.add(spike);
            // pointed tip
            const tip = new THREE.Mesh(
              new THREE.BoxGeometry(0.084, 0.2, 0.084),
              tipMat
            );
            tip.position.set(pitX + sx * 0.7, -pitDepth + 1.3, pitZ + sz * 0.7);
            this.pitGroup.add(tip);
            const tipTop = new THREE.Mesh(
              new THREE.BoxGeometry(0.042, 0.15, 0.042),
              tipMat
            );
            tipTop.position.set(pitX + sx * 0.7, -pitDepth + 1.45, pitZ + sz * 0.7);
            this.pitGroup.add(tipTop);
          }
        }

        this.mesh.add(this.pitGroup);
        // phase: 0 = hidden, 1 = falling, 2 = hit spikes, 3 = recovering
        this._pitFallY = 0;
        this._pitDamageDealt = false;
        this._pitRecoverTimer = 0;
        this._playerRef = null;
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
      case 'spike_pit':  return this._updateSpikePit(dt, playerPos);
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

  _updateSpikePit(dt, playerPos) {
    const pc = this._pitCenter;
    const dx = playerPos.x - pc.x;
    const dz = playerPos.z - pc.z;

    switch (this.phase) {
      case 0: // hidden — waiting for player to step on it
        if (Math.abs(dx) < 1.2 && Math.abs(dz) < 1.2) {
          this.phase = 1;
          this.cover.visible = false;
          this.pitGroup.visible = true;
          this._pitFallY = 0;
          this._pitDamageDealt = false;
          this._playerRef = playerPos; // reference to live position
        }
        return 0;

      case 1: { // falling into pit
        const fallSpeed = CONFIG.SPIKE_PIT_FALL_SPEED;
        this._pitFallY += fallSpeed * dt;
        const pitDepth = 3;
        playerPos.y = -this._pitFallY;
        // lock player over pit center
        playerPos.x += (pc.x - playerPos.x) * 5 * dt;
        playerPos.z += (pc.z - playerPos.z) * 5 * dt;
        if (this._pitFallY >= pitDepth - 1.2) {
          // hit the spikes
          this.phase = 2;
          this._pitRecoverTimer = 0;
          playerPos.y = -(pitDepth - 1.2);
          return this._pitDamageDealt ? 0 : (() => { this._pitDamageDealt = true; return CONFIG.SPIKE_PIT_DAMAGE; })();
        }
        return 0;
      }

      case 2: // on spikes — pause then recover
        this._pitRecoverTimer += dt;
        playerPos.y = -(3 - 1.2);
        playerPos.x += (pc.x - playerPos.x) * 5 * dt;
        playerPos.z += (pc.z - playerPos.z) * 5 * dt;
        if (this._pitRecoverTimer > 0.8) {
          this.phase = 3;
          this._pitRecoverTimer = 0;
        }
        return 0;

      case 3: { // rising back out
        const riseSpeed = CONFIG.SPIKE_PIT_FALL_SPEED * 0.8;
        this._pitRecoverTimer += riseSpeed * dt;
        const pitDepth2 = 3;
        const currentDepth = (pitDepth2 - 1.2) * (1 - this._pitRecoverTimer / (pitDepth2 - 1.2));
        playerPos.y = -Math.max(0, currentDepth);
        if (playerPos.y >= 0) {
          playerPos.y = 0;
          // push player off the pit
          const pushDir = Math.random() * Math.PI * 2;
          playerPos.x = pc.x + Math.cos(pushDir) * 2.5;
          playerPos.z = pc.z + Math.sin(pushDir) * 2.5;
          this.active = false;
        }
        return 0;
      }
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
    const types = ['crush_wall', 'pitfall', 'boulder', 'spike_pit'];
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
