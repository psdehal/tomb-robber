import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { pixelMat } from './PixelTextures.js';

/**
 * Procedurally generated pyramid dungeon.
 * Grid-based rooms connected by doorways.
 */

const DIR = {
  N: { dx: 0, dy: -1, from: 'north', to: 'south' },
  S: { dx: 0, dy: 1,  from: 'south', to: 'north' },
  E: { dx: 1, dy: 0,  from: 'east',  to: 'west'  },
  W: { dx:-1, dy: 0,  from: 'west',  to: 'east'  },
};
const DIR_LIST = [DIR.N, DIR.S, DIR.E, DIR.W];

export class Dungeon {
  constructor(scene, dungeonLevel) {
    this.scene = scene;
    this.dungeonLevel = dungeonLevel || 1;
    this.grid = [];       // grid[gy][gx] = room | null
    this.rooms = [];      // flat list of rooms
    this.path = [];       // main path positions
    this.wallBoxes = [];  // AABB collision boxes {minX, minZ, maxX, maxZ}
    this.group = new THREE.Group();
    this.entrancePos = new THREE.Vector3();
    this.bossPos = new THREE.Vector3();
    this.sobekRoomCenter = null;  // Vector3 center of 3x3 boss area (level 5+)
    this.sobekRoomCells = [];     // array of {gx, gy} for all 9 sobek boss cells
    this.dualBossRoom = false;    // level 20 dual-corridor boss room
    this.sethPos = null;          // Vector3 for Seth arena (level 20)
    this.horusPos = null;         // Vector3 for Horus arena (level 20)
    scene.add(this.group);
  }

  /** Generate a fresh dungeon. Returns self. */
  generate() {
    this._clearOld();

    // For level 5+ (Sobek's Meidum Pyramid), use a bigger grid
    const W = this.dungeonLevel >= 5 ? 12 : CONFIG.GRID_W;
    const H = this.dungeonLevel >= 5 ? 10 : CONFIG.GRID_H;

    // empty grid
    for (let y = 0; y < H; y++) {
      this.grid[y] = [];
      for (let x = 0; x < W; x++) this.grid[y][x] = null;
    }

    // random walk main path — entrance and boss can be anywhere
    const minPathLen = Math.max(W, H);
    const minDist = Math.floor(Math.min(W, H) * 0.5);
    let cx = Math.floor(Math.random() * W);
    let cy = Math.floor(Math.random() * H);
    this.path = [{ x: cx, y: cy }];
    const visited = new Set();
    visited.add(`${cx},${cy}`);

    // walk in random directions — only move to unvisited cells
    let attempts = 0;
    while (this.path.length < minPathLen && attempts < 500) {
      attempts++;
      const d = DIR_LIST[Math.floor(Math.random() * 4)];
      const nx = cx + d.dx;
      const ny = cy + d.dy;
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      visited.add(key);
      cx = nx; cy = ny;
      this.path.push({ x: cx, y: cy });
    }

    // ensure boss is far enough from entrance
    const first = this.path[0];
    const last = this.path[this.path.length - 1];
    if (Math.abs(last.x - first.x) + Math.abs(last.y - first.y) < minDist) {
      let bestIdx = this.path.length - 1;
      let bestDist = 0;
      for (let i = 1; i < this.path.length; i++) {
        const d = Math.abs(this.path[i].x - first.x) + Math.abs(this.path[i].y - first.y);
        if (d > bestDist) { bestDist = d; bestIdx = i; }
      }
      // swap farthest cell to end position
      if (bestIdx < this.path.length - 1) {
        const tmp = this.path[bestIdx];
        this.path[bestIdx] = this.path[this.path.length - 1];
        this.path[this.path.length - 1] = tmp;
      }
    }

    // place rooms along main path
    this.path.forEach((p, i) => {
      this.grid[p.y][p.x] = this._makeRoom(
        i === 0 ? 'entrance' :
        i === this.path.length - 1 ? 'boss' : 'normal',
        p.x, p.y
      );
    });

    // ── 3x3 SOBEK BOSS ROOM for dungeon level 5+ ──
    if (this.dungeonLevel >= 5) {
      const bossCell = this.path[this.path.length - 1];
      let bx = bossCell.x;
      let by = bossCell.y;

      // Adjust boss position so it's not on an edge — needs 1 cell margin for 3x3 block
      if (bx <= 0) bx = 1;
      if (bx >= W - 1) bx = W - 2;
      if (by <= 0) by = 1;
      if (by >= H - 1) by = H - 2;

      // Update the path entry to the adjusted position
      bossCell.x = bx;
      bossCell.y = by;

      // Ensure the boss room cell is at the adjusted position
      if (!this.grid[by][bx]) {
        this.grid[by][bx] = this._makeRoom('sobek_boss', bx, by);
      } else {
        this.grid[by][bx].type = 'sobek_boss';
        this.grid[by][bx].gx = bx;
        this.grid[by][bx].gy = by;
      }

      // Mark all 9 cells of the 3x3 block as sobek_boss
      this.sobekRoomCells = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const sx = bx + dx;
          const sy = by + dy;
          this.sobekRoomCells.push({ gx: sx, gy: sy });

          if (this.grid[sy][sx]) {
            // Repurpose existing room
            this.grid[sy][sx].type = 'sobek_boss';
            // Remove from path if it was a normal path room (not the boss itself)
            // We keep it in the grid but change its type
          } else {
            this.grid[sy][sx] = this._makeRoom('sobek_boss', sx, sy);
          }
        }
      }

      // Connect all 9 cells internally — open all internal doors between them
      for (const cell of this.sobekRoomCells) {
        const room = this.grid[cell.gy][cell.gx];
        for (const otherCell of this.sobekRoomCells) {
          const ddx = otherCell.gx - cell.gx;
          const ddy = otherCell.gy - cell.gy;
          if (Math.abs(ddx) + Math.abs(ddy) === 1) {
            // They are adjacent — open the door between them
            if (ddx === 1)  room.doors.east = true;
            if (ddx === -1) room.doors.west = true;
            if (ddy === 1)  room.doors.south = true;
            if (ddy === -1) room.doors.north = true;
          }
        }
      }

      // Store world-space center of the 3x3 area
      this.sobekRoomCenter = new THREE.Vector3(
        bx * CONFIG.ROOM_SIZE, 0, by * CONFIG.ROOM_SIZE
      );
    }

    // ── DUAL-CORRIDOR BOSS ROOM for dungeon level 20 ──
    if (this.dungeonLevel === 20 && this.sobekRoomCenter) {
      this.dualBossRoom = true;
      const bc = this.path[this.path.length - 1];
      const S = CONFIG.ROOM_SIZE;
      // Left corridor (3 rooms west) → Seth arena
      for (let i = 1; i <= 3; i++) {
        const sx = bc.x - i;
        const sy = bc.y;
        if (sy >= 0 && sy < H && sx >= 0 && sx < W) {
          if (!this.grid[sy][sx]) {
            this.grid[sy][sx] = this._makeRoom(i === 3 ? 'seth_arena' : 'normal', sx, sy);
          } else {
            this.grid[sy][sx].type = i === 3 ? 'seth_arena' : this.grid[sy][sx].type;
          }
          // connect to previous
          const prevX = sx + 1;
          if (this.grid[sy][prevX]) {
            this.grid[sy][sx].doors.east = true;
            this.grid[sy][prevX].doors.west = true;
          }
        }
      }
      const sethGx = Math.max(0, bc.x - 3);
      this.sethPos = new THREE.Vector3(sethGx * S, 0, bc.y * S);

      // Right corridor (3 rooms east) → Horus arena
      for (let i = 1; i <= 3; i++) {
        const hx = bc.x + i;
        const hy = bc.y;
        if (hy >= 0 && hy < H && hx >= 0 && hx < W) {
          if (!this.grid[hy][hx]) {
            this.grid[hy][hx] = this._makeRoom(i === 3 ? 'horus_arena' : 'normal', hx, hy);
          } else {
            this.grid[hy][hx].type = i === 3 ? 'horus_arena' : this.grid[hy][hx].type;
          }
          const prevX = hx - 1;
          if (this.grid[hy][prevX]) {
            this.grid[hy][hx].doors.west = true;
            this.grid[hy][prevX].doors.east = true;
          }
        }
      }
      const horusGx = Math.min(W - 1, bc.x + 3);
      this.horusPos = new THREE.Vector3(horusGx * S, 0, bc.y * S);
    }

    // connect consecutive path rooms (only if adjacent)
    for (let i = 1; i < this.path.length; i++) {
      const a = this.path[i - 1], b = this.path[i];
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1) {
        this._connectRooms(a, b);
      }
    }
    // ensure every path room connects to at least one neighbor on the path
    for (let i = 0; i < this.path.length; i++) {
      const p = this.path[i];
      const room = this.grid[p.y][p.x];
      const hasDoor = room.doors.north || room.doors.south || room.doors.east || room.doors.west;
      if (hasDoor) continue;
      // find nearest path neighbor
      for (const d of DIR_LIST) {
        const nx = p.x + d.dx, ny = p.y + d.dy;
        if (nx >= 0 && nx < W && ny >= 0 && ny < H && this.grid[ny][nx]) {
          this._connectRooms(p, { x: nx, y: ny });
          break;
        }
      }
    }

    // add miniboss rooms spread along the path
    const mbCount = CONFIG.MINIBOSS_ROOMS || 1;
    for (let m = 0; m < mbCount; m++) {
      const frac = (m + 1) / (mbCount + 1); // spread evenly (e.g. 0.25, 0.5, 0.75 for 3)
      const mbIdx = Math.floor(this.path.length * frac);
      const mbRoom = this.grid[this.path[mbIdx].y][this.path[mbIdx].x];
      if (mbRoom && mbRoom.type === 'normal') mbRoom.type = 'miniboss';
    }

    // fill ALL remaining empty cells with rooms (flood-fill from existing rooms)
    let filled = true;
    while (filled) {
      filled = false;
      // shuffle order to get organic layout
      const empties = [];
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++)
          if (!this.grid[y][x]) empties.push({ x, y });
      // shuffle
      for (let i = empties.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [empties[i], empties[j]] = [empties[j], empties[i]];
      }
      for (const cell of empties) {
        // find a neighbor that already has a room
        const neighbors = [];
        for (const d of DIR_LIST) {
          const ax = cell.x + d.dx;
          const ay = cell.y + d.dy;
          if (ax >= 0 && ax < W && ay >= 0 && ay < H && this.grid[ay][ax]) {
            neighbors.push(d);
          }
        }
        if (neighbors.length === 0) continue;
        // pick random neighbor to connect to
        const d = neighbors[Math.floor(Math.random() * neighbors.length)];
        const ax = cell.x + d.dx;
        const ay = cell.y + d.dy;
        const types = ['normal', 'normal', 'loot', 'trap', 'normal', 'trap'];
        let picked = types[Math.floor(Math.random() * types.length)];
        // don't place trap/loot next to same type
        if (picked === 'trap' || picked === 'loot') {
          for (const nd of DIR_LIST) {
            const nx = cell.x + nd.dx, ny = cell.y + nd.dy;
            if (nx >= 0 && nx < W && ny >= 0 && ny < H && this.grid[ny][nx] && this.grid[ny][nx].type === picked) {
              picked = 'normal';
              break;
            }
          }
        }
        const room = this._makeRoom(picked, cell.x, cell.y);
        room.doors[d.from] = true;
        this.grid[ay][ax].doors[d.to] = true;
        this.grid[cell.y][cell.x] = room;
        // also connect to other existing neighbors randomly for more interconnection
        for (const d2 of neighbors) {
          if (d2 === d) continue;
          if (Math.random() < 0.4) {
            const ax2 = cell.x + d2.dx;
            const ay2 = cell.y + d2.dy;
            room.doors[d2.from] = true;
            this.grid[ay2][ax2].doors[d2.to] = true;
          }
        }
        filled = true;
      }
    }

    // place 1-2 quiz chambers on random normal rooms, spaced apart
    const quizCandidates = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (this.grid[y][x] && this.grid[y][x].type === 'normal') quizCandidates.push(this.grid[y][x]);
    for (let i = quizCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [quizCandidates[i], quizCandidates[j]] = [quizCandidates[j], quizCandidates[i]];
    }
    const quizCount = Math.min(1 + Math.floor(Math.random() * 2), quizCandidates.length);
    const quizRooms = [];
    for (const cand of quizCandidates) {
      if (quizRooms.length >= quizCount) break;
      // ensure not adjacent to another quiz room
      const tooClose = quizRooms.some(qr =>
        Math.abs(qr.gx - cand.gx) + Math.abs(qr.gy - cand.gy) <= 2
      );
      if (!tooClose) {
        cand.type = 'quiz_chamber';
        quizRooms.push(cand);
      }
    }

    // place exactly 8 cookie chambers on random normal rooms, not adjacent to traps/quiz/other cookies
    const cookieCandidates = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (this.grid[y][x] && this.grid[y][x].type === 'normal') cookieCandidates.push(this.grid[y][x]);
    for (let i = cookieCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cookieCandidates[i], cookieCandidates[j]] = [cookieCandidates[j], cookieCandidates[i]];
    }
    const cookieRooms = [];
    const avoidTypes = ['trap', 'quiz_chamber', 'cookie_chamber'];
    for (const cand of cookieCandidates) {
      if (cookieRooms.length >= 8) break;
      // check all neighbors for trap/quiz/cookie rooms
      let nearBad = false;
      for (const d of DIR_LIST) {
        const nx = cand.gx + d.dx, ny = cand.gy + d.dy;
        if (nx >= 0 && nx < W && ny >= 0 && ny < H && this.grid[ny][nx]) {
          if (avoidTypes.includes(this.grid[ny][nx].type)) { nearBad = true; break; }
        }
      }
      if (!nearBad) {
        cand.type = 'cookie_chamber';
        cookieRooms.push(cand);
      }
    }

    // build flat room list
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (this.grid[y][x]) this.rooms.push(this.grid[y][x]);

    // mark entrance skeleton for map fragment
    const entranceRoom = this.grid[this.path[0].y][this.path[0].x];
    entranceRoom.hasMapFragment = true;

    // build 3D
    this._buildGeometry();

    // build corridor archways for level 20
    if (this.dualBossRoom) {
      this._buildCorridorArchways();
    }

    // set positions
    this.entrancePos.set(
      this.path[0].x * CONFIG.ROOM_SIZE,
      0,
      this.path[0].y * CONFIG.ROOM_SIZE
    );
    const bp = this.path[this.path.length - 1];
    this.bossPos.set(bp.x * CONFIG.ROOM_SIZE, 0, bp.y * CONFIG.ROOM_SIZE);

    return this;
  }

  /** Get room at world position */
  getRoomAt(wx, wz) {
    const gx = Math.round(wx / CONFIG.ROOM_SIZE);
    const gz = Math.round(wz / CONFIG.ROOM_SIZE);
    const gridW = this.dungeonLevel >= 5 ? 12 : CONFIG.GRID_W;
    const gridH = this.dungeonLevel >= 5 ? 10 : CONFIG.GRID_H;
    if (gz >= 0 && gz < gridH && gx >= 0 && gx < gridW)
      return this.grid[gz][gx];
    return null;
  }

  /** World center of a grid cell */
  roomCenter(gx, gy) {
    return new THREE.Vector3(gx * CONFIG.ROOM_SIZE, 0, gy * CONFIG.ROOM_SIZE);
  }

  _buildCorridorArchways() {
    const S = CONFIG.ROOM_SIZE;
    const WH = CONFIG.WALL_HEIGHT;
    const bc = this.path[this.path.length - 1];
    const cx = bc.x * S;
    const cz = bc.y * S;
    const sethMat = pixelMat(0x881122, 'stone');
    const horusMat = pixelMat(0xddaa33, 'gold');
    const glowRed = new THREE.MeshLambertMaterial({ color: 0xff2222, emissive: 0xcc0000, emissiveIntensity: 0.6, flatShading: true });
    const glowGold = new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0xffaa00, emissiveIntensity: 0.6, flatShading: true });

    // left archway group (Seth — red, west side)
    this.sethArchGroup = new THREE.Group();
    const leftX = cx - S / 2;
    for (const dz of [-2, 2]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1, WH, 1), sethMat);
      pillar.position.set(leftX, WH / 2, cz + dz);
      this.sethArchGroup.add(pillar);
    }
    const lintelL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 5), sethMat);
    lintelL.position.set(leftX, WH - 0.4, cz);
    this.sethArchGroup.add(lintelL);
    const gemL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), glowRed);
    gemL.position.set(leftX + 0.6, WH * 0.6, cz);
    this.sethArchGroup.add(gemL);
    const lightL = new THREE.PointLight(0xff2222, 0.5, 8);
    lightL.position.set(leftX + 1, WH * 0.6, cz);
    this.sethArchGroup.add(lightL);
    this.group.add(this.sethArchGroup);

    // right archway group (Horus — gold, east side)
    this.horusArchGroup = new THREE.Group();
    const rightX = cx + S / 2;
    for (const dz of [-2, 2]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1, WH, 1), horusMat);
      pillar.position.set(rightX, WH / 2, cz + dz);
      this.horusArchGroup.add(pillar);
    }
    const lintelR = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 5), horusMat);
    lintelR.position.set(rightX, WH - 0.4, cz);
    this.horusArchGroup.add(lintelR);
    const gemR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), glowGold);
    gemR.position.set(rightX - 0.6, WH * 0.6, cz);
    this.horusArchGroup.add(gemR);
    const lightR = new THREE.PointLight(0xffcc33, 0.5, 8);
    lightR.position.set(rightX - 1, WH * 0.6, cz);
    this.horusArchGroup.add(lightR);
    this.group.add(this.horusArchGroup);

    // store entrance positions (just past the archway, inside the corridor)
    this.sethArchPos = new THREE.Vector3(leftX - 2, 0, cz);
    this.horusArchPos = new THREE.Vector3(rightX + 2, 0, cz);
  }

  /* ── internals ── */

  _makeRoom(type, gx, gy) {
    return {
      type,
      gx, gy,
      doors: { north: false, south: false, east: false, west: false },
      explored: false,
      cleared: false,
      hasMapFragment: false,
      enemiesSpawned: false,
      trapsSpawned: false,
      lootSpawned: false,
    };
  }

  _connectRooms(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (dx === 1)  { this.grid[a.y][a.x].doors.east  = true; this.grid[b.y][b.x].doors.west  = true; }
    if (dx === -1) { this.grid[a.y][a.x].doors.west  = true; this.grid[b.y][b.x].doors.east  = true; }
    if (dy === 1)  { this.grid[a.y][a.x].doors.south = true; this.grid[b.y][b.x].doors.north = true; }
    if (dy === -1) { this.grid[a.y][a.x].doors.north = true; this.grid[b.y][b.x].doors.south = true; }
  }

  _countBranches() {
    let c = 0;
    const gridW = this.dungeonLevel >= 5 ? 12 : CONFIG.GRID_W;
    const gridH = this.dungeonLevel >= 5 ? 10 : CONFIG.GRID_H;
    for (let y = 0; y < gridH; y++)
      for (let x = 0; x < gridW; x++)
        if (this.grid[y][x] && !this.path.find(p => p.x === x && p.y === y)) c++;
    return c;
  }

  _clearOld() {
    this.scene.remove(this.group);
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.rooms.length = 0;
    this.wallBoxes.length = 0;
    this.path.length = 0;
    this.grid.length = 0;
    this.sobekRoomCenter = null;
    this.sobekRoomCells = [];
    this.dualBossRoom = false;
    this.sethPos = null;
    this.horusPos = null;
  }

  /* ── 3D geometry ── */

  _buildGeometry() {
    const S = CONFIG.ROOM_SIZE;
    const WH = CONFIG.WALL_HEIGHT;
    const WT = CONFIG.WALL_THICKNESS;
    const DW = CONFIG.DOOR_WIDTH;

    const floorMat = pixelMat(CONFIG.COLOR_FLOOR, 'stone');
    const wallMat  = pixelMat(CONFIG.COLOR_WALL, 'stone');
    const ceilMat  = pixelMat(CONFIG.COLOR_CEILING, 'stone');
    const trapFloorMat = pixelMat(0xaa8844, 'stone');
    const lootFloorMat = pixelMat(0xccaa55, 'stone');
    const bossFloorMat = pixelMat(0x664433, 'stone');
    const quizFloorMat = pixelMat(0x443366, 'stone');
    const cookieFloorMat = pixelMat(0x8b6914, 'stone');
    const sobekFloorMat = pixelMat(0x1a4a2a, 'scales');
    const sobekWallMat  = pixelMat(0x2a5a3a, 'scales');
    const sobekGoldMat  = pixelMat(0xccaa44, 'gold');
    const sobekBlueMat  = pixelMat(0x2244aa, 'stone');
    const sobekGlowMat  = new THREE.MeshLambertMaterial({ color: 0x33ff66, emissive: 0x22cc44, emissiveIntensity: 0.7, flatShading: true });

    // Build a set of sobek boss cell keys for quick lookup
    const sobekCellSet = new Set();
    for (const sc of this.sobekRoomCells) sobekCellSet.add(`${sc.gx},${sc.gy}`);

    for (const room of this.rooms) {
      const cx = room.gx * S;
      const cz = room.gy * S;
      const hs = S / 2;

      // pick floor material
      let fMat = floorMat;
      if (room.type === 'trap') fMat = trapFloorMat;
      else if (room.type === 'loot') fMat = lootFloorMat;
      else if (room.type === 'boss') fMat = bossFloorMat;
      else if (room.type === 'quiz_chamber') fMat = quizFloorMat;
      else if (room.type === 'cookie_chamber') fMat = cookieFloorMat;
      else if (room.type === 'sobek_boss') fMat = sobekFloorMat;

      // floor
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(S, S), fMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(cx, 0, cz);
      this.group.add(floor);

      // ceiling
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(S, S), ceilMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.set(cx, WH, cz);
      this.group.add(ceil);

      // add a dim light per room
      const light = new THREE.PointLight(CONFIG.POINT_LIGHT_COLOR, CONFIG.POINT_LIGHT_INTENSITY, CONFIG.POINT_LIGHT_DISTANCE);
      light.position.set(cx, WH - 0.5, cz);
      this.group.add(light);

      // walls — 4 sides
      // For sobek_boss rooms: skip internal walls between sobek cells, only build outer perimeter
      if (room.type === 'sobek_boss') {
        const isSobekNeighbor = (gx, gy) => sobekCellSet.has(`${gx},${gy}`);
        const wMat = sobekWallMat;

        // North wall: only if northern neighbor is NOT a sobek cell
        if (!isSobekNeighbor(room.gx, room.gy - 1)) {
          this._addWall(cx, cz, 'north', room.doors.north, S, WH, WT, DW, wMat);
        }
        // South wall: only if southern neighbor is NOT a sobek cell
        if (!isSobekNeighbor(room.gx, room.gy + 1)) {
          this._addWall(cx, cz, 'south', room.doors.south, S, WH, WT, DW, wMat);
        }
        // East wall: only if eastern neighbor is NOT a sobek cell
        if (!isSobekNeighbor(room.gx + 1, room.gy)) {
          this._addWall(cx, cz, 'east', room.doors.east, S, WH, WT, DW, wMat);
        }
        // West wall: only if western neighbor is NOT a sobek cell
        if (!isSobekNeighbor(room.gx - 1, room.gy)) {
          this._addWall(cx, cz, 'west', room.doors.west, S, WH, WT, DW, wMat);
        }
      } else {
        this._addWall(cx, cz, 'north', room.doors.north, S, WH, WT, DW, wallMat);
        this._addWall(cx, cz, 'south', room.doors.south, S, WH, WT, DW, wallMat);
        this._addWall(cx, cz, 'east',  room.doors.east,  S, WH, WT, DW, wallMat);
        this._addWall(cx, cz, 'west',  room.doors.west,  S, WH, WT, DW, wallMat);
      }

      // ── BOSS ROOM — sarcophagus ──
      if (room.type === 'boss') {
        const M = (c) => pixelMat(c, 'stone');
        const stoneMat = M(0x8b7355);
        const goldMat  = M(0xccaa44);
        const darkMat  = M(0x554433);
        const accentMat = M(0xeebb33);

        // base platform (raised stone slab)
        const platform = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.3, 1.8), stoneMat);
        platform.position.set(cx - 3, 0.15, cz - 3);
        this.group.add(platform);

        // coffin body
        const body = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.7, 1.4), darkMat);
        body.position.set(cx - 3, 0.65, cz - 3);
        this.group.add(body);

        // coffin rim / lip
        const rim = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 1.6), goldMat);
        rim.position.set(cx - 3, 1.0, cz - 3);
        this.group.add(rim);

        // lid (slightly offset / ajar)
        const lid = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.15, 1.4), stoneMat);
        lid.position.set(cx - 2.6, 1.08, cz - 3);
        lid.rotation.y = 0.12; // slightly rotated — lid pushed aside
        this.group.add(lid);

        // gold face mask on lid
        const faceOuter = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.8), goldMat);
        faceOuter.position.set(cx - 1.8, 1.17, cz - 3);
        this.group.add(faceOuter);
        const faceInner = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.5), accentMat);
        faceInner.position.set(cx - 1.8, 1.19, cz - 3);
        this.group.add(faceInner);
        // eye slots
        const eyeSlotMat = M(0x221111);
        const eyeGeo = new THREE.BoxGeometry(0.12, 0.05, 0.1);
        const eyeL = new THREE.Mesh(eyeGeo, eyeSlotMat);
        eyeL.position.set(cx - 1.9, 1.21, cz - 3.12);
        this.group.add(eyeL);
        const eyeR = new THREE.Mesh(eyeGeo, eyeSlotMat);
        eyeR.position.set(cx - 1.9, 1.21, cz - 2.88);
        this.group.add(eyeR);

        // gold cross / ankh pattern on lid body
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.6), accentMat);
        crossV.position.set(cx - 2.8, 1.17, cz - 3);
        this.group.add(crossV);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.08), accentMat);
        crossH.position.set(cx - 2.6, 1.17, cz - 3);
        this.group.add(crossH);

        // gold trim strips along coffin sides
        for (const side of [-1, 1]) {
          const trim = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.06, 0.04), goldMat);
          trim.position.set(cx - 3, 0.85, cz - 3 + side * 0.72);
          this.group.add(trim);
          const trimBot = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.06, 0.04), goldMat);
          trimBot.position.set(cx - 3, 0.4, cz - 3 + side * 0.72);
          this.group.add(trimBot);
        }

        // hieroglyph-like decorative blocks on coffin side
        for (let i = 0; i < 5; i++) {
          const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.04), accentMat);
          glyph.position.set(cx - 4.0 + i * 0.6, 0.62, cz - 3 + 0.73);
          this.group.add(glyph);
        }
      }

      // ── QUIZ CHAMBER decorations ──
      if (room.type === 'quiz_chamber') {
        const M = (c) => pixelMat(c, 'stone');
        const glowMat = new THREE.MeshLambertMaterial({ color: 0x8844cc, emissive: 0x6622aa, emissiveIntensity: 0.6, flatShading: true });
        const darkStoneMat = M(0x333344);

        // center pedestal
        const pedestal = new THREE.Mesh(new THREE.BoxGeometry(2, 0.4, 2), darkStoneMat);
        pedestal.position.set(cx, 0.2, cz);
        this.group.add(pedestal);
        const pedestalTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 1.6), glowMat);
        pedestalTop.position.set(cx, 0.45, cz);
        this.group.add(pedestalTop);

        // glowing rune circle on floor
        for (let ri = 0; ri < 8; ri++) {
          const angle = (ri / 8) * Math.PI * 2;
          const rune = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.3), glowMat);
          rune.position.set(cx + Math.cos(angle) * 3.5, 0.03, cz + Math.sin(angle) * 3.5);
          rune.rotation.y = angle;
          this.group.add(rune);
        }

        // 4 tall pillars with glowing tops
        const pillarOffsets = [[-3, -3], [3, -3], [-3, 3], [3, 3]];
        for (const [px, pz] of pillarOffsets) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4, 0.8), darkStoneMat);
          pillar.position.set(cx + px, 2, cz + pz);
          this.group.add(pillar);
          const glow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), glowMat);
          glow.position.set(cx + px, 4.15, cz + pz);
          this.group.add(glow);
          const light = new THREE.PointLight(0x8844cc, 0.3, 6);
          light.position.set(cx + px, 4.3, cz + pz);
          this.group.add(light);
        }

        // mysterious eye symbol on floor center
        const eyeOuter = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.5), glowMat);
        eyeOuter.position.set(cx, 0.47, cz);
        this.group.add(eyeOuter);
        const eyeInner = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.3),
          new THREE.MeshLambertMaterial({ color: 0xffcc00, emissive: 0xffaa00, emissiveIntensity: 0.8, flatShading: true }));
        eyeInner.position.set(cx, 0.49, cz);
        this.group.add(eyeInner);
      }

      // ── COOKIE CHAMBER decorations ──
      if (room.type === 'cookie_chamber') {
        const M = (c) => pixelMat(c, 'stone');
        const cookieMat = M(0xcc8833);
        const chipMat = M(0x442211);
        const warmGlow = new THREE.MeshLambertMaterial({ color: 0xffcc66, emissive: 0xffaa33, emissiveIntensity: 0.5, flatShading: true });

        // center table/plate with cookies
        const table = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.6, 2.5), M(0x664422));
        table.position.set(cx, 0.3, cz);
        this.group.add(table);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 1.8), M(0xddddcc));
        plate.position.set(cx, 0.64, cz);
        this.group.add(plate);

        // cookies on plate
        const cookiePositions = [
          [0, 0], [-0.4, -0.3], [0.4, -0.3], [-0.3, 0.35], [0.35, 0.35],
          [0, -0.55], [-0.55, 0], [0.55, 0],
        ];
        for (const [cox, coz] of cookiePositions) {
          const cookie = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.1, 0.35), cookieMat);
          cookie.position.set(cx + cox, 0.73, cz + coz);
          cookie.rotation.y = Math.random() * Math.PI;
          this.group.add(cookie);
          // chocolate chips
          for (let ch = 0; ch < 3; ch++) {
            const chip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.06), chipMat);
            chip.position.set(
              cx + cox + (Math.random() - 0.5) * 0.2,
              0.79,
              cz + coz + (Math.random() - 0.5) * 0.2
            );
            this.group.add(chip);
          }
        }

        // warm light above table
        const warmLight = new THREE.PointLight(0xffaa44, 0.8, 12);
        warmLight.position.set(cx, 3, cz);
        this.group.add(warmLight);

        // cookie jar in corner
        const jarPositions = [[-3, -3], [3, -3], [-3, 3], [3, 3]];
        for (const [jx, jz] of jarPositions) {
          const jar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.6), M(0xaa7744));
          jar.position.set(cx + jx, 0.45, cz + jz);
          this.group.add(jar);
          const jarRim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.65), M(0x886633));
          jarRim.position.set(cx + jx, 0.92, cz + jz);
          this.group.add(jarRim);
          const jarLid = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.5), M(0x997744));
          jarLid.position.set(cx + jx, 1.02, cz + jz);
          this.group.add(jarLid);
          // glow from jar
          const jGlow = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.04, 0.3), warmGlow);
          jGlow.position.set(cx + jx, 0.95, cz + jz);
          this.group.add(jGlow);
        }
      }

      // decorative pillars at room corners (skip for sobek_boss — handled separately)
      if (room.type !== 'sobek_boss') {
        this._addPillar(cx - hs + 0.5, cz - hs + 0.5, WH, wallMat);
        this._addPillar(cx + hs - 0.5, cz - hs + 0.5, WH, wallMat);
        this._addPillar(cx - hs + 0.5, cz + hs - 0.5, WH, wallMat);
        this._addPillar(cx + hs - 0.5, cz + hs - 0.5, WH, wallMat);
      }
    }

    // ── SOBEK 3x3 BOSS ROOM DECORATIONS (built once for entire area) ──
    if (this.sobekRoomCenter && this.sobekRoomCells.length === 9) {
      const scx = this.sobekRoomCenter.x; // world X center of 3x3
      const scz = this.sobekRoomCenter.z; // world Z center of 3x3
      const areaSize = S * 3; // 54 world units total
      const areaHalf = areaSize / 2; // 27
      const hs = S / 2; // half room size for wall offset calculations

      // ── Hieroglyphic decorations on outer walls ──
      // Place hieroglyphs along each outer wall of the 3x3 perimeter
      for (const cell of this.sobekRoomCells) {
        const rcx = cell.gx * S;
        const rcz = cell.gy * S;
        const isSobekNeighbor = (gx, gy) => sobekCellSet.has(`${gx},${gy}`);

        // Only add hieroglyphs on outer-facing walls
        const outerSides = [];
        if (!isSobekNeighbor(cell.gx, cell.gy - 1)) outerSides.push('north');
        if (!isSobekNeighbor(cell.gx, cell.gy + 1)) outerSides.push('south');
        if (!isSobekNeighbor(cell.gx + 1, cell.gy)) outerSides.push('east');
        if (!isSobekNeighbor(cell.gx - 1, cell.gy)) outerSides.push('west');

        for (const side of outerSides) {
          // Add rows of hieroglyphic boxes at different heights
          const heights = [1.2, 2.0, 2.8, 3.6];
          const sizes = [
            { w: 0.3, h: 0.4, d: 0.08 },
            { w: 0.2, h: 0.3, d: 0.08 },
            { w: 0.4, h: 0.25, d: 0.08 },
            { w: 0.15, h: 0.5, d: 0.08 },
          ];
          for (let row = 0; row < heights.length; row++) {
            const numGlyphs = 6 + Math.floor(Math.random() * 4);
            const sz = sizes[row % sizes.length];
            for (let g = 0; g < numGlyphs; g++) {
              const spread = S * 0.8;
              const offset = -spread / 2 + (g / (numGlyphs - 1)) * spread;
              const glyph = new THREE.Mesh(
                new THREE.BoxGeometry(sz.w, sz.h, sz.d),
                sobekGoldMat
              );
              switch (side) {
                case 'north':
                  glyph.position.set(rcx + offset, heights[row], rcz - hs + WT / 2 + 0.05);
                  break;
                case 'south':
                  glyph.position.set(rcx + offset, heights[row], rcz + hs - WT / 2 - 0.05);
                  break;
                case 'east':
                  glyph.rotation.y = Math.PI / 2;
                  glyph.position.set(rcx + hs - WT / 2 - 0.05, heights[row], rcz + offset);
                  break;
                case 'west':
                  glyph.rotation.y = Math.PI / 2;
                  glyph.position.set(rcx - hs + WT / 2 + 0.05, heights[row], rcz + offset);
                  break;
              }
              this.group.add(glyph);
            }
          }
        }
      }

      // ── Green ambient light in center of 3x3 area ──
      const sobekAmbient = new THREE.PointLight(0x33ff66, 1.2, 60);
      sobekAmbient.position.set(scx, WH * 0.7, scz);
      this.group.add(sobekAmbient);

      // ── Tall pillars at 4 corners of the 3x3 area with green glowing tops ──
      const cornerOffsets = [
        [-areaHalf + 1, -areaHalf + 1],
        [ areaHalf - 1, -areaHalf + 1],
        [-areaHalf + 1,  areaHalf - 1],
        [ areaHalf - 1,  areaHalf - 1],
      ];
      for (const [px, pz] of cornerOffsets) {
        // Tall stone pillar
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(1.2, WH - 0.5, 1.2),
          sobekWallMat
        );
        pillar.position.set(scx + px, (WH - 0.5) / 2, scz + pz);
        this.group.add(pillar);

        // Glowing green top
        const glowTop = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.5, 0.8),
          sobekGlowMat
        );
        glowTop.position.set(scx + px, WH - 0.5, scz + pz);
        this.group.add(glowTop);

        // Point light at top
        const pLight = new THREE.PointLight(0x33ff66, 0.6, 15);
        pLight.position.set(scx + px, WH - 0.2, scz + pz);
        this.group.add(pLight);

        // Collision box for pillar
        this.wallBoxes.push({
          minX: scx + px - 0.6, maxX: scx + px + 0.6,
          minZ: scz + pz - 0.6, maxZ: scz + pz + 0.6,
        });
      }

      // ── Sobek-themed floor decoration: large ankh pattern (gold) ──
      // Ankh = oval/loop at top + vertical bar + horizontal bar
      // Vertical bar of ankh
      const ankhVert = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.06, 8),
        sobekGoldMat
      );
      ankhVert.rotation.x = -Math.PI / 2;
      ankhVert.position.set(scx, 0.04, scz + 2);
      this.group.add(ankhVert);

      // Horizontal bar of ankh (cross arms)
      const ankhHoriz = new THREE.Mesh(
        new THREE.BoxGeometry(5, 0.06, 0.8),
        sobekGoldMat
      );
      ankhHoriz.rotation.x = -Math.PI / 2;
      ankhHoriz.position.set(scx, 0.04, scz);
      this.group.add(ankhHoriz);

      // Loop at top of ankh (approximated with 4 bars forming a square ring)
      const loopSize = 3;
      const loopThick = 0.6;
      const loopCZ = scz - 3;
      // top bar
      const loopTop = new THREE.Mesh(new THREE.BoxGeometry(loopSize, 0.06, loopThick), sobekGoldMat);
      loopTop.position.set(scx, 0.05, loopCZ - loopSize / 2 + loopThick / 2);
      this.group.add(loopTop);
      // bottom bar
      const loopBot = new THREE.Mesh(new THREE.BoxGeometry(loopSize, 0.06, loopThick), sobekGoldMat);
      loopBot.position.set(scx, 0.05, loopCZ + loopSize / 2 - loopThick / 2);
      this.group.add(loopBot);
      // left bar
      const loopLeft = new THREE.Mesh(new THREE.BoxGeometry(loopThick, 0.06, loopSize), sobekGoldMat);
      loopLeft.position.set(scx - loopSize / 2 + loopThick / 2, 0.05, loopCZ);
      this.group.add(loopLeft);
      // right bar
      const loopRight = new THREE.Mesh(new THREE.BoxGeometry(loopThick, 0.06, loopSize), sobekGoldMat);
      loopRight.position.set(scx + loopSize / 2 - loopThick / 2, 0.05, loopCZ);
      this.group.add(loopRight);

      // ── Wavy water-like patterns (blue) — Sobek is a crocodile god of water ──
      // Sinusoidal wave strips around the ankh
      for (let wave = 0; wave < 4; wave++) {
        const waveRadius = 10 + wave * 3;
        const numSegments = 24;
        for (let seg = 0; seg < numSegments; seg++) {
          const angle = (seg / numSegments) * Math.PI * 2;
          const wobble = Math.sin(angle * 3 + wave) * 0.8;
          const r = waveRadius + wobble;
          const wx = scx + Math.cos(angle) * r;
          const wz = scz + Math.sin(angle) * r;
          const waveSeg = new THREE.Mesh(
            new THREE.BoxGeometry(1.5, 0.04, 0.4),
            sobekBlueMat
          );
          waveSeg.position.set(wx, 0.03, wz);
          waveSeg.rotation.y = angle + Math.PI / 2;
          this.group.add(waveSeg);
        }
      }

      // Additional water ripple lines radiating from center
      for (let ri = 0; ri < 6; ri++) {
        const angle = (ri / 6) * Math.PI * 2;
        for (let s = 0; s < 8; s++) {
          const dist = 5 + s * 2.5;
          const ripple = new THREE.Mesh(
            new THREE.BoxGeometry(0.6, 0.04, 1.8),
            sobekBlueMat
          );
          ripple.position.set(
            scx + Math.cos(angle) * dist,
            0.03,
            scz + Math.sin(angle) * dist
          );
          ripple.rotation.y = angle;
          this.group.add(ripple);
        }
      }
    }
  }

  _addPillar(x, z, h, mat) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, h, 0.6), mat);
    p.position.set(x, h / 2, z);
    this.group.add(p);
  }

  _addWall(cx, cz, side, hasDoor, S, WH, WT, DW, mat) {
    const hs = S / 2;

    if (!hasDoor) {
      // solid wall
      let geo, pos, box;
      switch (side) {
        case 'north':
          geo = new THREE.BoxGeometry(S, WH, WT);
          pos = [cx, WH / 2, cz - hs];
          box = { minX: cx - hs, maxX: cx + hs, minZ: cz - hs - WT / 2, maxZ: cz - hs + WT / 2 };
          break;
        case 'south':
          geo = new THREE.BoxGeometry(S, WH, WT);
          pos = [cx, WH / 2, cz + hs];
          box = { minX: cx - hs, maxX: cx + hs, minZ: cz + hs - WT / 2, maxZ: cz + hs + WT / 2 };
          break;
        case 'east':
          geo = new THREE.BoxGeometry(WT, WH, S);
          pos = [cx + hs, WH / 2, cz];
          box = { minX: cx + hs - WT / 2, maxX: cx + hs + WT / 2, minZ: cz - hs, maxZ: cz + hs };
          break;
        case 'west':
          geo = new THREE.BoxGeometry(WT, WH, S);
          pos = [cx - hs, WH / 2, cz];
          box = { minX: cx - hs - WT / 2, maxX: cx - hs + WT / 2, minZ: cz - hs, maxZ: cz + hs };
          break;
      }
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...pos);
      this.group.add(m);
      this.wallBoxes.push(box);
    } else {
      // wall with door gap — two segments
      const segW = (S - DW) / 2;
      switch (side) {
        case 'north': case 'south': {
          const z = side === 'north' ? cz - hs : cz + hs;
          // left segment
          const gL = new THREE.BoxGeometry(segW, WH, WT);
          const mL = new THREE.Mesh(gL, mat);
          mL.position.set(cx - hs + segW / 2, WH / 2, z);
          this.group.add(mL);
          this.wallBoxes.push({
            minX: cx - hs, maxX: cx - hs + segW,
            minZ: z - WT / 2, maxZ: z + WT / 2
          });
          // right segment
          const gR = new THREE.BoxGeometry(segW, WH, WT);
          const mR = new THREE.Mesh(gR, mat);
          mR.position.set(cx + hs - segW / 2, WH / 2, z);
          this.group.add(mR);
          this.wallBoxes.push({
            minX: cx + hs - segW, maxX: cx + hs,
            minZ: z - WT / 2, maxZ: z + WT / 2
          });
          break;
        }
        case 'east': case 'west': {
          const x = side === 'east' ? cx + hs : cx - hs;
          const gT = new THREE.BoxGeometry(WT, WH, segW);
          const mT = new THREE.Mesh(gT, mat);
          mT.position.set(x, WH / 2, cz - hs + segW / 2);
          this.group.add(mT);
          this.wallBoxes.push({
            minX: x - WT / 2, maxX: x + WT / 2,
            minZ: cz - hs, maxZ: cz - hs + segW
          });
          const gB = new THREE.BoxGeometry(WT, WH, segW);
          const mB = new THREE.Mesh(gB, mat);
          mB.position.set(x, WH / 2, cz + hs - segW / 2);
          this.group.add(mB);
          this.wallBoxes.push({
            minX: x - WT / 2, maxX: x + WT / 2,
            minZ: cz + hs - segW, maxZ: cz + hs
          });
          break;
        }
      }
    }
  }
}
