import * as THREE from 'three';
import { CONFIG } from '../config.js';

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
  constructor(scene) {
    this.scene = scene;
    this.grid = [];       // grid[gy][gx] = room | null
    this.rooms = [];      // flat list of rooms
    this.path = [];       // main path positions
    this.wallBoxes = [];  // AABB collision boxes {minX, minZ, maxX, maxZ}
    this.group = new THREE.Group();
    this.entrancePos = new THREE.Vector3();
    this.bossPos = new THREE.Vector3();
    scene.add(this.group);
  }

  /** Generate a fresh dungeon. Returns self. */
  generate() {
    this._clearOld();

    const W = CONFIG.GRID_W;
    const H = CONFIG.GRID_H;

    // empty grid
    for (let y = 0; y < H; y++) {
      this.grid[y] = [];
      for (let x = 0; x < W; x++) this.grid[y][x] = null;
    }

    // random walk main path from row 0 to row H-1
    const startX = Math.floor(Math.random() * W);
    let cx = startX, cy = 0;
    this.path = [{ x: cx, y: cy }];
    const visited = new Set();
    visited.add(`${cx},${cy}`);

    while (cy < H - 1) {
      const r = Math.random();
      let nx = cx, ny = cy;
      if (r < 0.5) { ny++; }
      else if (r < 0.75) { nx = Math.max(0, cx - 1); }
      else { nx = Math.min(W - 1, cx + 1); }
      const key = `${nx},${ny}`;
      if (!visited.has(key)) {
        visited.add(key);
        this.path.push({ x: nx, y: ny });
      }
      cx = nx; cy = ny;
    }
    // ensure last position is bottom row
    if (cy !== H - 1) {
      cy = H - 1;
      visited.add(`${cx},${cy}`);
      this.path.push({ x: cx, y: cy });
    }

    // place rooms along main path
    this.path.forEach((p, i) => {
      this.grid[p.y][p.x] = this._makeRoom(
        i === 0 ? 'entrance' :
        i === this.path.length - 1 ? 'boss' : 'normal',
        p.x, p.y
      );
    });

    // connect consecutive path rooms
    for (let i = 1; i < this.path.length; i++) {
      this._connectRooms(this.path[i - 1], this.path[i]);
    }

    // add miniboss room on path
    const mbIdx = Math.floor(this.path.length * 0.6);
    const mbRoom = this.grid[this.path[mbIdx].y][this.path[mbIdx].x];
    if (mbRoom && mbRoom.type === 'normal') mbRoom.type = 'miniboss';

    // branch rooms
    for (let tries = 0; tries < CONFIG.BRANCH_ROOMS * 3 && this._countBranches() < CONFIG.BRANCH_ROOMS; tries++) {
      const base = this.path[1 + Math.floor(Math.random() * (this.path.length - 2))];
      const dir = DIR_LIST[Math.floor(Math.random() * 4)];
      const nx = base.x + dir.dx;
      const ny = base.y + dir.dy;
      if (nx < 0 || nx >= W || ny < 0 || ny >= H) continue;
      if (this.grid[ny][nx]) continue;
      const types = ['loot', 'trap', 'loot', 'trap', 'normal'];
      this.grid[ny][nx] = this._makeRoom(types[Math.floor(Math.random() * types.length)], nx, ny);
      this.grid[ny][nx].doors[dir.to] = true;
      this.grid[base.y][base.x].doors[dir.from] = true;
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
    if (gz >= 0 && gz < CONFIG.GRID_H && gx >= 0 && gx < CONFIG.GRID_W)
      return this.grid[gz][gx];
    return null;
  }

  /** World center of a grid cell */
  roomCenter(gx, gy) {
    return new THREE.Vector3(gx * CONFIG.ROOM_SIZE, 0, gy * CONFIG.ROOM_SIZE);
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
    for (let y = 0; y < CONFIG.GRID_H; y++)
      for (let x = 0; x < CONFIG.GRID_W; x++)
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
  }

  /* ── 3D geometry ── */

  _buildGeometry() {
    const S = CONFIG.ROOM_SIZE;
    const WH = CONFIG.WALL_HEIGHT;
    const WT = CONFIG.WALL_THICKNESS;
    const DW = CONFIG.DOOR_WIDTH;

    const floorMat = new THREE.MeshLambertMaterial({ color: CONFIG.COLOR_FLOOR, flatShading: true });
    const wallMat  = new THREE.MeshLambertMaterial({ color: CONFIG.COLOR_WALL,  flatShading: true });
    const ceilMat  = new THREE.MeshLambertMaterial({ color: CONFIG.COLOR_CEILING, flatShading: true });
    const trapFloorMat = new THREE.MeshLambertMaterial({ color: 0xaa8844, flatShading: true });
    const lootFloorMat = new THREE.MeshLambertMaterial({ color: 0xccaa55, flatShading: true });
    const bossFloorMat = new THREE.MeshLambertMaterial({ color: 0x664433, flatShading: true });

    for (const room of this.rooms) {
      const cx = room.gx * S;
      const cz = room.gy * S;
      const hs = S / 2;

      // pick floor material
      let fMat = floorMat;
      if (room.type === 'trap') fMat = trapFloorMat;
      else if (room.type === 'loot') fMat = lootFloorMat;
      else if (room.type === 'boss') fMat = bossFloorMat;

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
      this._addWall(cx, cz, 'north', room.doors.north, S, WH, WT, DW, wallMat);
      this._addWall(cx, cz, 'south', room.doors.south, S, WH, WT, DW, wallMat);
      this._addWall(cx, cz, 'east',  room.doors.east,  S, WH, WT, DW, wallMat);
      this._addWall(cx, cz, 'west',  room.doors.west,  S, WH, WT, DW, wallMat);

      // decorative pillars at room corners
      this._addPillar(cx - hs + 0.5, cz - hs + 0.5, WH, wallMat);
      this._addPillar(cx + hs - 0.5, cz - hs + 0.5, WH, wallMat);
      this._addPillar(cx - hs + 0.5, cz + hs - 0.5, WH, wallMat);
      this._addPillar(cx + hs - 0.5, cz + hs - 0.5, WH, wallMat);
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
