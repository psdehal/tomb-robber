import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { OrbitCamera } from './Camera.js';
import { Player } from './Player.js';
import { Dungeon } from './Dungeon.js';
import { EnemyManager, Enemy } from './Enemies.js';
import { TrapManager } from './Traps.js';
import { LootManager } from './Loot.js';
import { MummyBoss } from './Boss.js';
import { Combat } from './Combat.js';
import { ProjectileManager } from './Weapons.js';
import { HUD } from '../ui/HUD.js';
import { Minimap } from '../ui/Minimap.js';
import { Menu } from '../ui/Menu.js';
import { Quiz } from '../ui/Quiz.js';

export class Game {
  constructor() {
    this.state = 'menu'; // menu | playing | quiz | dead | victory

    // Three.js core
    this.scene = new THREE.Scene();
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(CONFIG.FOG_COLOR);
    document.getElementById('game-container').appendChild(this.renderer.domElement);

    this.clock = new THREE.Clock();

    // input
    this.input = { keys: {}, mouse: { dx: 0, dy: 0 }, rightDown: false };
    this._setupInput();

    // orbit camera
    this.orbitCam = new OrbitCamera();

    // lighting
    this._setupLighting();

    // fog
    this.scene.fog = new THREE.Fog(CONFIG.FOG_COLOR, CONFIG.FOG_NEAR, CONFIG.FOG_FAR);

    // managers (created fresh each run)
    this.dungeon = null;
    this.player = null;
    this.enemies = null;
    this.traps = null;
    this.loot = null;
    this.boss = null;
    this.combat = null;
    this.projectiles = null;

    // UI
    this.hud = new HUD();
    this.minimap = new Minimap();
    this.quiz = new Quiz();
    this.menu = new Menu((mode) => this.startGame(mode));

    // death / victory screens
    this.deathScreen = document.getElementById('death-screen');
    this.deathText = document.getElementById('death-text');
    this.victoryScreen = document.getElementById('victory-screen');
    this.victoryText = document.getElementById('victory-text');

    document.getElementById('btn-retry').addEventListener('click', () => {
      this.deathScreen.style.display = 'none';
      this.menu.show();
    });
    document.getElementById('btn-play-again').addEventListener('click', () => {
      this.victoryScreen.style.display = 'none';
      this.menu.show();
    });

    // handle resize
    window.addEventListener('resize', () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // processed-enemy-death tracking
    this._processedDeaths = new Set();

    // current room tracking for spawning
    this._lastRoom = null;
    this._bossActivated = false;
  }

  /* ── Input ── */

  _setupInput() {
    window.addEventListener('keydown', (e) => {
      this.input.keys[e.code] = true;

      if (this.state === 'playing') {
        if (e.code === 'KeyQ') this.player.tryDash();
        if (e.code === 'KeyE') this._tryInteract();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.input.keys[e.code] = false;
    });

    window.addEventListener('mousedown', (e) => {
      if (e.button === 0 && this.state === 'playing') {
        this.combat.playerAttack();
      }
      if (e.button === 2) this.input.rightDown = true;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.input.rightDown = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (this.input.rightDown && this.state === 'playing') {
        this.orbitCam.rotate(e.movementX, e.movementY);
      }
    });

    window.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* ── Lighting ── */

  _setupLighting() {
    const amb = new THREE.AmbientLight(CONFIG.AMBIENT_COLOR, CONFIG.AMBIENT_INTENSITY);
    this.scene.add(amb);

    const dir = new THREE.DirectionalLight(CONFIG.DIR_LIGHT_COLOR, CONFIG.DIR_LIGHT_INTENSITY);
    dir.position.set(5, 10, 5);
    this.scene.add(dir);
  }

  /* ── Game lifecycle ── */

  startGame(mode) {
    // clean previous run
    this._cleanup();

    this.state = 'playing';
    this._processedDeaths.clear();
    this._bossActivated = false;
    this._lastRoom = null;

    // dungeon
    this.dungeon = new Dungeon(this.scene);
    this.dungeon.generate();

    // projectiles
    this.projectiles = new ProjectileManager(this.scene);

    // player
    this.player = new Player(this.scene, this.orbitCam);
    this.player.mesh.position.copy(this.dungeon.entrancePos);

    // enemies
    this.enemies = new EnemyManager(this.scene);

    // traps
    this.traps = new TrapManager(this.scene);

    // loot
    this.loot = new LootManager(this.scene);

    // boss
    this.boss = new MummyBoss(this.scene, this.dungeon.bossPos);
    this.boss.onSummon = (pos) => {
      this._spawnSummonedSkeleton(pos);
    };

    // combat
    this.combat = new Combat(this.player, this.enemies, this.boss, this.projectiles);

    // UI
    this.hud.show();
    this.minimap.show();

    // mark entrance explored
    const entranceRoom = this.dungeon.getRoomAt(this.dungeon.entrancePos.x, this.dungeon.entrancePos.z);
    if (entranceRoom) entranceRoom.explored = true;

    // spawn entrance enemies
    this._spawnCurrentRoom();
  }

  _spawnSummonedSkeleton(pos) {
    const e = new Enemy(this.scene, 'skeleton', pos);
    e.state = 'chase';
    this.enemies.enemies.push(e);
  }

  _cleanup() {
    if (this.dungeon) {
      this.scene.remove(this.dungeon.group);
    }
    if (this.player) this.scene.remove(this.player.mesh);
    if (this.enemies) this.enemies.clearAll();
    if (this.traps) this.traps.clearAll();
    if (this.loot) this.loot.clearAll();
    if (this.boss) this.boss.remove();
    if (this.projectiles) this.projectiles.clear();
    this.hud.hide();
    this.minimap.hide();
  }

  _tryInteract() {
    if (!this.loot) return;
    const item = this.loot.tryPickup(this.player);
    if (item) {
      // update HUD weapon display immediately
    }
  }

  /* ── Main loop ── */

  update() {
    if (this.state !== 'playing') {
      this.renderer.render(this.scene, this.orbitCam.camera);
      return;
    }

    const dt = Math.min(this.clock.getDelta(), 0.05); // cap delta

    // player update
    this.player.update(dt, this.input, this.dungeon.wallBoxes);

    // camera — floats behind player
    this.orbitCam.update(
      this.player.mesh.position,
      this.player.mesh.rotation.y,
      dt,
      this.input.rightDown
    );

    // current room — explore + spawn
    this._spawnCurrentRoom();

    // enemies
    this.enemies.update(dt, this.player.mesh.position);

    // boss
    if (this.boss && this.boss.alive) {
      this.boss.update(dt, this.player.mesh.position);
      // activate boss when player enters room
      if (!this._bossActivated) {
        const dist = this.player.mesh.position.distanceTo(this.dungeon.bossPos);
        if (dist < CONFIG.ROOM_SIZE * 0.6) {
          this.boss.activate();
          this._bossActivated = true;
        }
      }
    }

    // traps
    const trapDmg = this.traps.update(dt, this.player.mesh.position);
    if (trapDmg > 0) this.player.takeDamage(trapDmg);

    // combat
    this.combat.update(dt);

    // loot
    this.loot.update(dt, this.player.mesh.position);

    // process enemy deaths → drop loot
    for (const e of this.enemies.enemies) {
      if (!e.alive && !this._processedDeaths.has(e)) {
        this._processedDeaths.add(e);
        this.loot.spawnEnemyDrop(e);
      }
    }

    // boss death → victory
    if (this.boss && !this.boss.alive && this.state === 'playing') {
      this.loot.spawnEnemyDrop({ mesh: { position: this.boss.spawnPos }, gold: this.boss.gold, dropsWeapon: 'anubis_blade', dropsMapFragment: false });
      this._victory();
      return;
    }

    // player death
    if (this.player.health <= 0 && this.state === 'playing') {
      this._onPlayerDeath();
      return;
    }

    // UI
    this.hud.update(this.player, this.loot.nearbyItem, this.boss);
    this.minimap.update(this.dungeon, this.player);

    // render
    this.renderer.render(this.scene, this.orbitCam.camera);
  }

  _spawnCurrentRoom() {
    const room = this.dungeon.getRoomAt(this.player.mesh.position.x, this.player.mesh.position.z);
    if (!room || room === this._lastRoom) return;
    this._lastRoom = room;
    room.explored = true;

    // check if near boss path end
    const bossPathIdx = this.dungeon.path.findIndex(p => p.x === room.gx && p.y === room.gy);
    const isBossNearby = bossPathIdx >= 0 && bossPathIdx >= this.dungeon.path.length - 3;

    this.enemies.spawnForRoom(room, isBossNearby);
    this.traps.spawnForRoom(room);
    this.loot.spawnForRoom(room);
  }

  _onPlayerDeath() {
    this.state = 'quiz';
    this.quiz.show((passed) => {
      if (passed) {
        // respawn at entrance, keep money + equipment
        this.player.reset(this.dungeon.entrancePos.clone());
        this.state = 'playing';
        this.clock.getDelta(); // reset delta
      } else {
        // lose everything, new dungeon
        this.state = 'dead';
        this.deathText.textContent = `You lost ${this.player.money} gold and your ${this.player.weapon.name}.`;
        this.deathScreen.style.display = 'flex';
        this._cleanup();
      }
    });
  }

  _victory() {
    this.state = 'victory';
    this.victoryText.textContent = `You defeated the Ancient Mummy and escaped with ${this.player.money} gold!`;
    this.victoryScreen.style.display = 'flex';
    this.hud.hide();
    this.minimap.hide();
  }
}
