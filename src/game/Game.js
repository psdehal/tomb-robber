import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { OrbitCamera } from './Camera.js';
import { Player } from './Player.js';
import { Dungeon } from './Dungeon.js';
import { EnemyManager, Enemy } from './Enemies.js';
import { TrapManager } from './Traps.js';
import { LootManager } from './Loot.js';
import { MummyBoss, SarcophagusBoss, PharaohBoss, BrokenPharaohBoss, CrocodileEnemy, SobekBoss, AnubisBoss, SelketBoss, SethBoss, HorusBoss } from './Boss.js';
import { Combat } from './Combat.js';
import { ProjectileManager } from './Weapons.js';
import { Village } from './Village.js';
import { VillageNPCManager } from './VillageNPCs.js';
import { Shop } from '../ui/Shop.js';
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
    this.input = { keys: {}, mouse: { dx: 0, dy: 0 }, rightDown: false, mouseX: 0, mouseY: 0 };
    this._rightClickTime = 0;    // timestamp of right mousedown
    this._rightClickMoved = false; // did mouse move while held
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
    this.village = null;
    this.villageNPCs = null;

    // UI
    this.hud = new HUD();
    this.minimap = new Minimap();
    this.quiz = new Quiz();
    this.shop = new Shop();
    this.difficulty = 'normal';
    this.menu = new Menu((mode, diff) => { this.difficulty = diff || 'normal'; this.startGame(mode); });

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

    // dungeon level tracking
    this.dungeonLevel = 1;

    // sobek encounter tracking
    this._sobekCrocs = [];           // CrocodileEnemy instances for the boss fight
    this._sobekDialogueEl = document.getElementById('sobek-dialogue');
    this._sobekTextEl = document.getElementById('sobek-text');
    this._sobekPopup = document.getElementById('sobek-popup');
    this._sobekAbilitiesEl = document.getElementById('sobek-abilities');
    this._sobekMountPip = document.getElementById('sobek-mount-pip');
    this._sobekSummonPip = document.getElementById('sobek-summon-pip');
    this._allySummonCrocs = [];      // player-summoned ally crocs

    document.getElementById('sobek-popup-close').addEventListener('click', () => {
      this._sobekPopup.style.display = 'none';
      this.state = 'village';
      this._cleanup();
      this.village = new Village(this.scene, this.dungeonLevel);
      this.villageNPCs = new VillageNPCManager(this.scene);
      this.player.mesh.position.set(0, 0, 5);
      this.player.health = this.player.maxHp;
      this.scene.add(this.player.mesh);
      this.hud.show();
      this.minimap.hide();
      this.clock.getDelta();
    });

    // anubis encounter tracking
    this._anubisDialogueEl = document.getElementById('anubis-dialogue');
    this._anubisTextEl = document.getElementById('anubis-text');
    this._anubisPopup = document.getElementById('anubis-popup');
    this._anubisAbilitiesEl = document.getElementById('anubis-abilities');
    this._anubisEarthquakePip = document.getElementById('anubis-earthquake-pip');
    this._anubisScreamPip = document.getElementById('anubis-scream-pip');

    document.getElementById('anubis-popup-close').addEventListener('click', () => {
      this._anubisPopup.style.display = 'none';
      this.state = 'village';
      this._cleanup();
      this.village = new Village(this.scene, this.dungeonLevel);
      this.villageNPCs = new VillageNPCManager(this.scene);
      this.player.mesh.position.set(0, 0, 5);
      this.player.health = this.player.maxHp;
      this.scene.add(this.player.mesh);
      this.hud.show();
      this.minimap.hide();
      this.clock.getDelta();
    });

    // selket encounter tracking
    this._selketDialogueEl = document.getElementById('selket-dialogue');
    this._selketTextEl = document.getElementById('selket-text');
    this._selketPopup = document.getElementById('selket-popup');
    this._selketAbilitiesEl = document.getElementById('selket-abilities');
    this._selketTailBeamPip = document.getElementById('selket-tailbeam-pip');
    this._selketPincerPip = document.getElementById('selket-pincer-pip');
    this._tailBeams = []; // active tail beam meshes

    document.getElementById('selket-popup-close').addEventListener('click', () => {
      this._selketPopup.style.display = 'none';
      this.state = 'village';
      this._cleanup();
      this.village = new Village(this.scene, this.dungeonLevel);
      this.villageNPCs = new VillageNPCManager(this.scene);
      this.player.mesh.position.set(0, 0, 5);
      this.player.health = this.player.maxHp;
      this.scene.add(this.player.mesh);
      this.hud.show();
      this.minimap.hide();
      this.clock.getDelta();
    });

    // seth encounter tracking
    this._sethDialogueEl = document.getElementById('seth-dialogue');
    this._sethTextEl = document.getElementById('seth-text');
    this._sethPopup = document.getElementById('seth-popup');
    this._sethAbilitiesEl = document.getElementById('seth-abilities');
    this._sethMeteorPip = document.getElementById('seth-meteor-pip');
    this._sethCrownPip = document.getElementById('seth-crown-pip');
    this._sethCataPip = document.getElementById('seth-cata-pip');
    this._sethBoss = null;
    this._horusBoss = null;
    this._chosenGod = null;
    this._corridorLocked = false;
    this._meteorHolding = false;
    this._meteorHoldTime = 0;
    this._meteorChargeMesh = null;
    this._crownUpdateInterval = null;
    this._timeScale = 1.0; // for constellation time slow

    document.getElementById('seth-popup-close').addEventListener('click', () => {
      this._sethPopup.style.display = 'none';
      this.state = 'village';
      this._cleanup();
      this.village = new Village(this.scene, this.dungeonLevel);
      this.villageNPCs = new VillageNPCManager(this.scene);
      this.player.mesh.position.set(0, 0, 5);
      this.player.health = this.player.maxHp;
      this.scene.add(this.player.mesh);
      this.hud.show();
      this.minimap.hide();
      this.clock.getDelta();
    });

    // horus encounter tracking
    this._horusDialogueEl = document.getElementById('horus-dialogue');
    this._horusTextEl = document.getElementById('horus-text');
    this._horusPopup = document.getElementById('horus-popup');
    this._horusAbilitiesEl = document.getElementById('horus-abilities');
    this._horusEclipsePip = document.getElementById('horus-eclipse-pip');
    this._horusJudgmentPip = document.getElementById('horus-judgment-pip');
    this._horusConstellationPip = document.getElementById('horus-constellation-pip');

    document.getElementById('horus-popup-close').addEventListener('click', () => {
      this._horusPopup.style.display = 'none';
      this.state = 'village';
      this._cleanup();
      this.village = new Village(this.scene, this.dungeonLevel);
      this.villageNPCs = new VillageNPCManager(this.scene);
      this.player.mesh.position.set(0, 0, 5);
      this.player.health = this.player.maxHp;
      this.scene.add(this.player.mesh);
      this.hud.show();
      this.minimap.hide();
      this.clock.getDelta();
    });

    // molotov projectiles
    this._molotovs = [];

    // test mode
    this.testMode = false;
    this._testPanel = document.getElementById('test-panel');
    this._testIndicator = document.getElementById('test-indicator');
    this._testPanelOpen = false;
    this._buildTestPanel();
    document.getElementById('test-close').addEventListener('click', () => this._toggleTestPanel());
  }

  /* ── Input ── */

  _setupInput() {
    window.addEventListener('keydown', (e) => {
      this.input.keys[e.code] = true;

      if (this.state === 'playing' || this.state === 'village') {
        if (e.code === 'KeyQ') this.player.tryDash();
        if (e.code === 'KeyR') this.player.tryDodge();
        if (e.code === 'KeyE') this._tryInteract();
        if (e.code === 'KeyL') this._toggleTestPanel();
        if (e.code === 'KeyZ') this.player.tryMount();
        if (e.code === 'KeyX') this._tryPlayerSummon();
        if (e.code === 'KeyC') this._tryEarthquake();
        if (e.code === 'KeyV') this._tryScream();
        if (e.code === 'KeyT') this._tryTailBeam();
        if (e.code === 'KeyB') this._tryPincerSlam();
        if (e.code === 'Digit1') this._onAbility1Down();
        if (e.code === 'Digit2') this._tryAbility2();
        if (e.code === 'Digit3') this._tryAbility3();
        if (e.code === 'Tab') { e.preventDefault(); this._useConsumable(); }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.input.keys[e.code] = false;
      if (e.code === 'KeyZ' && this.player) this.player.releaseMount();
      if (e.code === 'Digit1') this._onAbility1Up();
    });

    window.addEventListener('mousedown', (e) => {
      if (e.button === 0 && this.state === 'playing') {
        this.combat.playerAttack(this.orbitCam.camera, this.input.mouseX, this.input.mouseY);
        // also check melee hits vs sobek crocs and ally-targetable crocs
        this._checkCrocMeleeHits();
      }
      if (e.button === 2) {
        this.input.rightDown = true;
        this._rightClickTime = performance.now();
        this._rightClickMoved = false;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        this.input.rightDown = false;
        // quick tap (< 200ms, no drag) = attack
        const elapsed = performance.now() - this._rightClickTime;
        if (elapsed < 200 && !this._rightClickMoved && this.state === 'playing' && this.combat) {
          this.combat.playerAttack(this.orbitCam.camera, this.input.mouseX, this.input.mouseY);
          this._checkCrocMeleeHits();
        }
      }
    });

    window.addEventListener('mousemove', (e) => {
      // track normalized device coords for mouse aiming
      this.input.mouseX = (e.clientX / window.innerWidth) * 2 - 1;
      this.input.mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
      if (this.input.rightDown && this.state === 'playing') {
        // mark as dragged if mouse moved enough
        if (Math.abs(e.movementX) > 2 || Math.abs(e.movementY) > 2) {
          this._rightClickMoved = true;
        }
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

  startGame(mode, dungeonLevel) {
    // clean previous run
    this._cleanup();

    // dungeon level (defaults to 1 for fresh games from menu)
    this.dungeonLevel = dungeonLevel || 1;

    // reset test mode
    this.testMode = false;
    this._testPanelOpen = false;
    this._testPanel.style.display = 'none';
    this._testIndicator.style.display = 'none';

    // set difficulty multipliers
    CONFIG._diffMult = CONFIG.DIFFICULTY[this.difficulty] || CONFIG.DIFFICULTY.normal;

    this.state = 'playing';
    this._processedDeaths.clear();
    this._bossActivated = false;
    this._lastRoom = null;

    // dungeon
    this.dungeon = new Dungeon(this.scene, this.dungeonLevel);
    this.dungeon.generate();

    // projectiles
    this.projectiles = new ProjectileManager(this.scene);

    // player
    this.player = new Player(this.scene, this.orbitCam);
    this.player.mesh.position.copy(this.dungeon.entrancePos);
    // apply difficulty scaling to player HP
    const dm = CONFIG._diffMult;
    if (dm && dm.playerHp !== 1) {
      this.player.maxHp = Math.round(this.player.maxHp * dm.playerHp);
      this.player.health = this.player.maxHp;
    }

    // enemies
    this.enemies = new EnemyManager(this.scene, this.dungeonLevel);

    // traps
    this.traps = new TrapManager(this.scene);

    // loot
    this.loot = new LootManager(this.scene, this.dungeonLevel);

    // boss — unique bosses for 1-4, god bosses at 5/10/15/20, scaling mummy for all other levels
    this._sobekCrocs = [];
    this._sethBoss = null;
    this._horusBoss = null;
    this._chosenGod = null;
    this._corridorLocked = false;
    if (this.dungeonLevel === 20) {
      // dual boss — spawn both, player chooses a corridor
      const sethPos = this.dungeon.sethPos || this.dungeon.bossPos.clone().add(new THREE.Vector3(-54, 0, 0));
      const horusPos = this.dungeon.horusPos || this.dungeon.bossPos.clone().add(new THREE.Vector3(54, 0, 0));
      this._sethBoss = new SethBoss(this.scene, sethPos);
      this._horusBoss = new HorusBoss(this.scene, horusPos);
      // boss starts as null until player chooses
      this.boss = null;
    } else if (this.dungeonLevel === 15) {
      this.boss = new SelketBoss(this.scene, this.dungeon.bossPos);
      this.boss.onShockwave = () => this._onSelketShockwave();
    } else if (this.dungeonLevel === 10) {
      this.boss = new AnubisBoss(this.scene, this.dungeon.bossPos);
      this.boss.onSummon = (pos) => {
        this._spawnSummonedSkeleton(pos);
      };
    } else if (this.dungeonLevel === 5) {
      const bossPos = this.dungeon.sobekRoomCenter || this.dungeon.bossPos;
      this.boss = new SobekBoss(this.scene, bossPos);
      this.boss.onPhaseChange = (phase) => this._onSobekPhase(phase);
      this.boss.onSummonCrocs = (pos) => this._spawnSobekCrocs(pos);
    } else if (this.dungeonLevel === 4) {
      this.boss = new BrokenPharaohBoss(this.scene, this.dungeon.bossPos);
    } else if (this.dungeonLevel === 3) {
      this.boss = new PharaohBoss(this.scene, this.dungeon.bossPos);
      this.boss.onSummon = (pos) => {
        this._spawnSummonedSkeleton(pos);
      };
    } else if (this.dungeonLevel === 2) {
      this.boss = new SarcophagusBoss(this.scene, this.dungeon.bossPos);
    } else if (this.dungeonLevel === 1) {
      this.boss = new MummyBoss(this.scene, this.dungeon.bossPos, 1);
      this.boss.onSummon = (pos) => {
        this._spawnSummonedSkeleton(pos);
      };
    } else {
      // levels 6-9, 11-14, 16+ — scaling mummy boss
      this.boss = new MummyBoss(this.scene, this.dungeon.bossPos, this.dungeonLevel);
      this.boss.onSummon = (pos) => {
        this._spawnSummonedSkeleton(pos);
      };
    }

    // combat
    this.combat = new Combat(this.player, this.enemies, this.boss, this.projectiles);
    this.combat.extraTargets = this._sobekCrocs;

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
    if (this.villageNPCs) { this.villageNPCs.remove(); this.villageNPCs = null; }
    if (this.village) { this.village.remove(); this.village = null; }
    if (this.dungeon) {
      this.scene.remove(this.dungeon.group);
    }
    if (this.player) this.scene.remove(this.player.mesh);
    if (this.enemies) this.enemies.clearAll();
    if (this.traps) this.traps.clearAll();
    if (this.loot) this.loot.clearAll();
    if (this.boss) this.boss.remove();
    if (this.projectiles) this.projectiles.clear();
    // cleanup sobek crocs
    for (const c of this._sobekCrocs) c.remove();
    this._sobekCrocs = [];
    // cleanup ally summon crocs
    for (const c of this._allySummonCrocs) c.remove();
    this._allySummonCrocs = [];
    // cleanup molotovs
    for (const m of this._molotovs) {
      if (!m.landed) this.scene.remove(m.mesh);
      for (const p of m.explosionMeshes) this.scene.remove(p);
    }
    this._molotovs = [];
    this.hud.hide();
    this.minimap.hide();
    document.getElementById('cookie-banner').style.display = 'none';
    this._sobekDialogueEl.style.display = 'none';
    this._sobekPopup.style.display = 'none';
    this._sobekAbilitiesEl.style.display = 'none';
    this._anubisDialogueEl.style.display = 'none';
    this._anubisPopup.style.display = 'none';
    this._anubisAbilitiesEl.style.display = 'none';
    this._selketDialogueEl.style.display = 'none';
    this._selketPopup.style.display = 'none';
    this._selketAbilitiesEl.style.display = 'none';
    this._sethDialogueEl.style.display = 'none';
    this._sethPopup.style.display = 'none';
    this._sethAbilitiesEl.style.display = 'none';
    this._horusDialogueEl.style.display = 'none';
    this._horusPopup.style.display = 'none';
    this._horusAbilitiesEl.style.display = 'none';
    // cleanup dual bosses
    if (this._sethBoss) { this._sethBoss.remove(); this._sethBoss = null; }
    if (this._horusBoss) { this._horusBoss.remove(); this._horusBoss = null; }
    // cleanup tail beams
    for (const b of this._tailBeams) this.scene.remove(b.mesh);
    this._tailBeams = [];
  }

  _tryInteract() {
    if (this.shop && this.shop.isOpen) {
      this.shop.hide();
      return;
    }
    if (this.state === 'village') {
      // shop interaction
      const nearShop = this.village.getShopAt(this.player.mesh.position);
      if (nearShop) {
        this.shop.show(nearShop, this.player, () => {});
        return;
      }
      // portal interaction
      if (this.village.isAtPortal(this.player.mesh.position)) {
        this._enterNextDungeon();
        return;
      }
      return;
    }
    if (!this.loot) return;
    const item = this.loot.tryPickup(this.player);
    if (item) {
      // update HUD weapon display immediately
    }
  }

  _useConsumable() {
    if (!this.player || this.player.inventory.length === 0) return;
    const item = this.player.inventory.shift();
    switch (item.effect) {
      case 'acid':
        this.player.bonusDamage = (this.player.bonusDamage || 0) + item.value;
        this.player._poisonTimer = 60;
        break;
      case 'molotov':
        this._throwMolotov(item.value);
        break;
      case 'cyanide':
        this.player.bonusDamage = (this.player.bonusDamage || 0) + 15;
        this.player._poisonTimer = 10;
        break;
    }
  }

  _throwMolotov(damage) {
    const playerPos = this.player.mesh.position.clone();
    const yaw = this.player.mesh.rotation.y;
    const dir = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));

    // bottle mesh — small brown box with orange top
    const bottle = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.25, 0.15),
      new THREE.MeshLambertMaterial({ color: 0x664422 })
    );
    bottle.add(body);
    const wick = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.1, 0.08),
      new THREE.MeshLambertMaterial({ color: 0xff6600, emissive: 0xff4400, emissiveIntensity: 0.8 })
    );
    wick.position.y = 0.17;
    bottle.add(wick);

    // trail particles attached to bottle
    const trailParticles = [];
    for (let i = 0; i < 4; i++) {
      const spark = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.04, 0.04),
        new THREE.MeshLambertMaterial({ color: 0xffaa00, emissive: 0xff6600, emissiveIntensity: 1.0 })
      );
      spark.position.set(
        (Math.random() - 0.5) * 0.1,
        0.2 + Math.random() * 0.1,
        (Math.random() - 0.5) * 0.1
      );
      spark._phase = Math.random() * 6.28;
      bottle.add(spark);
      trailParticles.push(spark);
    }

    bottle.position.copy(playerPos);
    bottle.position.y = 1.2;
    this.scene.add(bottle);

    this._molotovs.push({
      mesh: bottle,
      trail: trailParticles,
      dir: dir.clone(),
      velocity: new THREE.Vector3(dir.x * 12, 6, dir.z * 12),
      time: 0,
      damage,
      landed: false,
      explosionTime: 0,
      explosionMeshes: [],
    });
  }

  _updateMolotovs(dt) {
    for (let i = this._molotovs.length - 1; i >= 0; i--) {
      const m = this._molotovs[i];
      m.time += dt;

      if (!m.landed) {
        // arc through air with gravity
        m.velocity.y -= 18 * dt;
        m.mesh.position.x += m.velocity.x * dt;
        m.mesh.position.y += m.velocity.y * dt;
        m.mesh.position.z += m.velocity.z * dt;
        m.mesh.rotation.x += dt * 8;
        m.mesh.rotation.z += dt * 5;

        // animate trail sparks
        for (const s of m.trail) {
          s.position.y = 0.2 + Math.sin(m.time * 12 + s._phase) * 0.08;
          s.scale.setScalar(0.5 + Math.sin(m.time * 15 + s._phase) * 0.5);
        }

        // hit ground
        if (m.mesh.position.y <= 0.1) {
          m.mesh.position.y = 0.1;
          m.landed = true;
          m.explosionTime = 0;

          // remove bottle, spawn explosion
          this.scene.remove(m.mesh);

          const landPos = m.mesh.position.clone();
          landPos.y = 0;

          // damage enemies in blast radius and set them on fire
          if (this.enemies) {
            for (const e of this.enemies.enemies) {
              if (!e.alive) continue;
              if (e.mesh.position.distanceTo(landPos) < 6) {
                e.takeDamage(m.damage);
                if (e.alive) e.applyBurn(2, 0.4, 5);
              }
            }
          }
          if (this.boss && this.boss.alive && this.boss.mesh) {
            if (this.boss.mesh.position.distanceTo(landPos) < 6) {
              this.boss.takeDamage(m.damage);
              if (this.boss.alive && this.boss.applyBurn) this.boss.applyBurn(2, 0.4, 5);
            }
          }

          // spawn fire burst VFX
          const fireMats = [
            new THREE.MeshLambertMaterial({ color: 0xffffcc, emissive: 0xffeeaa, emissiveIntensity: 1.0 }),
            new THREE.MeshLambertMaterial({ color: 0xffdd33, emissive: 0xffcc00, emissiveIntensity: 0.9 }),
            new THREE.MeshLambertMaterial({ color: 0xff8800, emissive: 0xff6600, emissiveIntensity: 0.7 }),
            new THREE.MeshLambertMaterial({ color: 0xff3300, emissive: 0xcc2200, emissiveIntensity: 0.5 }),
          ];
          for (let j = 0; j < 20; j++) {
            const sz = 0.15 + Math.random() * 0.25;
            const p = new THREE.Mesh(
              new THREE.BoxGeometry(sz, sz, sz),
              fireMats[Math.floor(Math.random() * fireMats.length)]
            );
            const angle = Math.random() * Math.PI * 2;
            const r = Math.random() * 2.5;
            p.position.set(
              landPos.x + Math.cos(angle) * r,
              0.1 + Math.random() * 1.5,
              landPos.z + Math.sin(angle) * r
            );
            p._vel = new THREE.Vector3(
              Math.cos(angle) * (1 + Math.random() * 2),
              2 + Math.random() * 3,
              Math.sin(angle) * (1 + Math.random() * 2)
            );
            p._phase = Math.random() * 6.28;
            this.scene.add(p);
            m.explosionMeshes.push(p);
          }
        }
      } else {
        // animate explosion particles — rise, spread, fade, then remove
        m.explosionTime += dt;
        for (const p of m.explosionMeshes) {
          p.position.x += p._vel.x * dt * 0.5;
          p.position.y += p._vel.y * dt;
          p.position.z += p._vel.z * dt * 0.5;
          p._vel.y -= 4 * dt;
          const fade = 1 - m.explosionTime / 1.0;
          p.scale.setScalar(Math.max(0, fade));
          p.rotation.y += dt * 3;
        }

        if (m.explosionTime > 1.0) {
          for (const p of m.explosionMeshes) this.scene.remove(p);
          this._molotovs.splice(i, 1);
        }
      }
    }
  }

  /* ── Main loop ── */

  update() {
    if (this.state === 'village') {
      this._updateVillage();
      return;
    }
    if (this.state !== 'playing' && this.state !== 'sobek_victory' && this.state !== 'anubis_victory' && this.state !== 'selket_victory' && this.state !== 'seth_victory' && this.state !== 'horus_victory') {
      this.renderer.render(this.scene, this.orbitCam.camera);
      return;
    }
    // sobek/anubis victory — just render, don't update gameplay
    if (this.state === 'sobek_victory' || this.state === 'anubis_victory' || this.state === 'selket_victory' || this.state === 'seth_victory' || this.state === 'horus_victory') {
      this.clock.getDelta();
      this.renderer.render(this.scene, this.orbitCam.camera);
      return;
    }

    // pause gameplay when test panel is open
    if (this._testPanelOpen) {
      this.clock.getDelta(); // consume delta so it doesn't spike when closing
      this.renderer.render(this.scene, this.orbitCam.camera);
      return;
    }

    const rawDt = Math.min(this.clock.getDelta(), 0.05); // cap delta
    const dt = rawDt * this._timeScale;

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

    // molotov projectiles
    if (this._molotovs.length > 0) this._updateMolotovs(dt);

    // boss
    if (this.boss && this.boss.alive) {
      if (this.boss instanceof SelketBoss) {
        this.boss.update(dt, this.player.mesh.position, this.dungeon.wallBoxes);
      } else {
        this.boss.update(dt, this.player.mesh.position);
      }
      // activate boss when player enters room
      if (!this._bossActivated) {
        const bossCenter = (this.boss instanceof SobekBoss && this.dungeon.sobekRoomCenter)
          ? this.dungeon.sobekRoomCenter
          : this.dungeon.bossPos;
        const activateRange = (this.boss instanceof SobekBoss || this.boss instanceof AnubisBoss || this.boss instanceof SelketBoss)
          ? CONFIG.ROOM_SIZE * 1.5
          : CONFIG.ROOM_SIZE * 0.6;
        const dist = this.player.mesh.position.distanceTo(bossCenter);
        if (dist < activateRange) {
          this.boss.activate();
          this._bossActivated = true;
        }
      }
    }

    // dual boss corridor detection (level 20) — walk through an archway to choose
    if (this.dungeonLevel === 20 && !this._corridorLocked && this._sethBoss && this._horusBoss) {
      const pp = this.player.mesh.position;
      const sethArchDist = this.dungeon.sethArchPos ? pp.distanceTo(this.dungeon.sethArchPos) : Infinity;
      const horusArchDist = this.dungeon.horusArchPos ? pp.distanceTo(this.dungeon.horusArchPos) : Infinity;
      if (sethArchDist < 4) {
        // walked through red arch → fight Seth, remove gold arch
        this._chosenGod = 'seth';
        this._corridorLocked = true;
        this.boss = this._sethBoss;
        this.boss.activate();
        this._bossActivated = true;
        this._horusBoss.remove();
        this._horusBoss = null;
        if (this.dungeon.horusArchGroup) {
          this.dungeon.group.remove(this.dungeon.horusArchGroup);
          this.dungeon.horusArchGroup = null;
        }
        if (this.combat) this.combat.boss = this.boss;
      } else if (horusArchDist < 4) {
        // walked through gold arch → fight Horus, remove red arch
        this._chosenGod = 'horus';
        this._corridorLocked = true;
        this.boss = this._horusBoss;
        this.boss.activate();
        this._bossActivated = true;
        this._sethBoss.remove();
        this._sethBoss = null;
        if (this.dungeon.sethArchGroup) {
          this.dungeon.group.remove(this.dungeon.sethArchGroup);
          this.dungeon.sethArchGroup = null;
        }
        if (this.combat) this.combat.boss = this.boss;
      }
    }

    // update dual bosses before corridor lock (idle state)
    if (this._sethBoss && this._sethBoss.alive && !this._corridorLocked) {
      this._sethBoss.update(dt, this.player.mesh.position);
    }
    if (this._horusBoss && this._horusBoss.alive && !this._corridorLocked) {
      this._horusBoss.update(dt, this.player.mesh.position);
    }

    // traps
    const trapDmg = this.traps.update(dt, this.player.mesh.position);
    if (trapDmg > 0 && !this.testMode) this.player.takeDamage(trapDmg);

    // trap squish visuals — flatten player mesh when caught
    let maxCrush = 0;
    let crushType = 'none'; // 'wall' or 'boulder'
    for (const trap of this.traps.traps) {
      if (trap._crushAmount > maxCrush) {
        maxCrush = trap._crushAmount;
        crushType = 'wall';
      }
      if (trap._boulderCrush > maxCrush) {
        maxCrush = trap._boulderCrush;
        crushType = 'boulder';
      }
    }
    if (maxCrush > 0) {
      if (crushType === 'wall') {
        // wall crush: squish X, stretch Y
        const squishX = 1 - maxCrush * 0.6;
        const stretchY = 1 + maxCrush * 0.3;
        this.player.mesh.scale.set(squishX, stretchY, 1 + maxCrush * 0.15);
      } else {
        // boulder crush: squish Y (flattened down), stretch X+Z (pancake)
        const squishY = 1 - maxCrush * 0.7;
        const stretchXZ = 1 + maxCrush * 0.4;
        this.player.mesh.scale.set(stretchXZ, squishY, stretchXZ);
      }
    } else {
      // smoothly return to normal scale
      this.player.mesh.scale.x += (1 - this.player.mesh.scale.x) * 8 * dt;
      this.player.mesh.scale.y += (1 - this.player.mesh.scale.y) * 8 * dt;
      this.player.mesh.scale.z += (1 - this.player.mesh.scale.z) * 8 * dt;
    }

    // test mode — keep health full
    if (this.testMode && this.player) {
      this.player.health = this.player.maxHp;
    }

    // sobek crocodile enemies (boss fight)
    for (const croc of this._sobekCrocs) {
      if (croc.alive) {
        croc.update(dt, this.player.mesh.position);
        const crocDmg = croc.getAttackDamage(this.player.mesh.position);
        if (crocDmg > 0 && !this.testMode) this.player.takeDamage(crocDmg);
      }
    }

    // player ally summoned crocs
    this._updateAllyCrocs(dt);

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
      this.player.money += Math.round(this.boss.gold * (CONFIG._diffMult ? CONFIG._diffMult.goldMult : 1));
      if (this.boss instanceof SethBoss) {
        this._sethVictory();
      } else if (this.boss instanceof HorusBoss) {
        this._horusVictory();
      } else if (this.boss instanceof SelketBoss) {
        this._selketVictory();
      } else if (this.boss instanceof AnubisBoss) {
        this._anubisVictory();
      } else if (this.boss instanceof SobekBoss) {
        this._sobekVictory();
      } else {
        this._victory();
      }
      return;
    }

    // player death
    if (this.player.health <= 0 && this.state === 'playing') {
      this._onPlayerDeath();
      return;
    }

    // UI
    this.hud.update(this.player, this.loot.nearbyItem, this.boss);
    this.minimap.update(this.dungeon, this.player, this.testMode);
    this._updateSobekAbilityHUD();
    this._updateAnubisAbilityHUD();
    this._updateSelketAbilityHUD();
    this._updateSethAbilityHUD();
    this._updateHorusAbilityHUD();

    // meteor hold charge
    if (this._meteorHolding) {
      this._meteorHoldTime += dt;
      // spawn/grow charge visual
      if (!this._meteorChargeMesh) {
        const cMat = new THREE.MeshLambertMaterial({ color: 0xffaa00, emissive: 0xff6600, emissiveIntensity: 0.8, transparent: true, opacity: 0.5, flatShading: true });
        this._meteorChargeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), cMat);
        this._meteorChargeMesh.position.y = 3;
        this.player.mesh.add(this._meteorChargeMesh);
      }
      const chargeP = Math.min(this._meteorHoldTime / CONFIG.SETH_METEOR_SUN_CHARGE, 1);
      const s = 0.3 + chargeP * 1.5;
      this._meteorChargeMesh.scale.set(s, s, s);
      this._meteorChargeMesh.material.emissiveIntensity = 0.5 + chargeP * 0.5;
      this._meteorChargeMesh.material.color.setHex(chargeP >= 1 ? 0xffee44 : 0xffaa00);
      this._meteorChargeMesh.rotation.y += dt * 3;
    }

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

    // quiz chamber trigger
    if (room.type === 'quiz_chamber' && !room.quizTriggered) {
      room.quizTriggered = true;
      this._triggerQuizChamber(room);
    }

    // cookie chamber trigger
    if (room.type === 'cookie_chamber' && !room.cookieTriggered) {
      room.cookieTriggered = true;
      this._triggerCookieChamber();
    }
  }

  _triggerQuizChamber(room) {
    this.state = 'quiz';
    this.clock.getDelta(); // consume delta
    this.quiz.show((passed) => {
      this.state = 'playing';
      this.clock.getDelta(); // reset delta
      if (passed) {
        this.player.money += Math.round(50 * (CONFIG._diffMult ? CONFIG._diffMult.goldMult : 1));
      } else {
        // spawn 4 minibosses in the chamber
        const S = CONFIG.ROOM_SIZE;
        const cx = room.gx * S;
        const cz = room.gy * S;
        const offsets = [[-3, -3], [3, -3], [-3, 3], [3, 3]];
        for (const [ox, oz] of offsets) {
          const e = new Enemy(this.scene, 'miniboss', new THREE.Vector3(cx + ox, 0, cz + oz));
          e.state = 'chase';
          this.enemies.enemies.push(e);
        }
      }
    }, { count: 4, time: 20, requiredCorrect: 4, title: 'Quiz Chamber — Answer all 4 or face the guardians!' });
  }

  _triggerCookieChamber() {
    const banner = document.getElementById('cookie-banner');
    banner.style.display = 'flex';

    const accept = document.getElementById('cookie-accept');
    const decline = document.getElementById('cookie-decline');

    const cleanup = () => {
      banner.style.display = 'none';
      accept.removeEventListener('click', onAccept);
      decline.removeEventListener('click', onDecline);
    };

    const onAccept = () => {
      this.player.health = Math.min(this.player.health + 7, this.player.maxHp);
      cleanup();
    };

    const onDecline = () => {
      cleanup();
    };

    accept.addEventListener('click', onAccept);
    decline.addEventListener('click', onDecline);
  }

  _onPlayerDeath() {
    this.state = 'quiz';
    const isBossFight = this.boss && this.boss.alive && this._bossActivated;

    if (isBossFight) {
      const savedBossHP = this.boss.health;
      const respawnPos = (this.boss instanceof SobekBoss && this.dungeon.sobekRoomCenter)
        ? this.dungeon.sobekRoomCenter.clone()
        : this.dungeon.bossPos.clone();

      this.quiz.show((passed) => {
        if (passed) {
          this.player.reset(respawnPos);
          this.boss.health = savedBossHP;
          this.state = 'playing';
          this.clock.getDelta();
        } else {
          this.state = 'dead';
          this.deathText.textContent = `You lost ${this.player.money} gold, your ${this.player.weapon.name}, and your ${this.player.armor.name}.`;
          this.deathScreen.style.display = 'flex';
          this._cleanup();
        }
      }, { count: 5, time: 12, requiredCorrect: 5, title: 'BOSS DEATH — Answer to survive!' });
    } else {
      this.quiz.show((passed) => {
        if (passed) {
          this.player.reset(this.dungeon.entrancePos.clone());
          this.state = 'playing';
          this.clock.getDelta();
        } else {
          this.state = 'dead';
          this.deathText.textContent = `You lost ${this.player.money} gold, your ${this.player.weapon.name}, and your ${this.player.armor.name}.`;
          this.deathScreen.style.display = 'flex';
          this._cleanup();
        }
      });
    }
  }

  _victory() {
    this.state = 'village';
    this._cleanup();
    // build village
    this.village = new Village(this.scene, this.dungeonLevel);
    this.villageNPCs = new VillageNPCManager(this.scene);
    // keep player — reposition to village center
    this.player.mesh.position.set(0, 0, 5);
    this.player.health = this.player.maxHp;
    this.scene.add(this.player.mesh);
    this.hud.show();
    this.minimap.hide();
    this.clock.getDelta(); // reset delta
  }

  _teleportToVillage(level) {
    if (!this.player) return;
    const money = this.player.money;
    const weaponKey = this.player.weaponKey;
    const armorKey = this.player.armorKey;
    const hadSobek = this.player.hasSobekName;
    const hadAnubis = this.player.hasAnubisName;
    const hadSelket = this.player.hasSelketName;
    const hadSeth = this.player.hasSethName;
    const hadHorus = this.player.hasHorusName;
    const savedInventory = [...this.player.inventory];
    this._testPanelOpen = false;
    this._testPanel.style.display = 'none';
    this.dungeonLevel = level;
    this.state = 'village';
    this._cleanup();
    this.village = new Village(this.scene, level);
    this.villageNPCs = new VillageNPCManager(this.scene);
    this.player = new Player(this.scene);
    this.player.mesh.position.set(0, 0, 5);
    this.player.health = this.player.maxHp;
    this.player.money = money;
    this.player.inventory = savedInventory;
    if (weaponKey !== CONFIG.STARTER_WEAPON) this.player.equipWeapon(weaponKey);
    if (armorKey !== CONFIG.STARTER_ARMOR) this.player.equipArmor(armorKey);
    if (hadSobek) this.player.grantSobekName();
    if (hadAnubis) this.player.grantAnubisName();
    if (hadSelket) this.player.grantSelketName();
    if (hadSeth) this.player.grantSethName();
    if (hadHorus) this.player.grantHorusName();
    this.player.health = this.player.maxHp;
    this.scene.add(this.player.mesh);
    this.hud.show();
    this.minimap.hide();
    this.testMode = true;
    this._testIndicator.style.display = 'block';
    this.clock.getDelta(); // reset delta
  }

  _updateVillage() {
    // pause when shop is open
    if (this.shop.isOpen) {
      this.clock.getDelta();
      this.renderer.render(this.scene, this.orbitCam.camera);
      return;
    }

    const dt = Math.min(this.clock.getDelta(), 0.05);

    // player movement (no enemies, no combat)
    this.player.update(dt, this.input, this.village.wallBoxes);

    // camera
    this.orbitCam.update(
      this.player.mesh.position,
      this.player.mesh.rotation.y,
      dt,
      this.input.rightDown
    );

    // check shop proximity
    const nearShop = this.village.getShopAt(this.player.mesh.position);
    const atPortal = this.village.isAtPortal(this.player.mesh.position);

    // interact prompt
    const prompt = document.getElementById('interact-prompt');
    if (nearShop) {
      prompt.style.display = 'block';
      prompt.textContent = 'Press E to enter shop';
    } else if (atPortal) {
      prompt.style.display = 'block';
      prompt.textContent = 'Press E to enter next dungeon';
    } else {
      prompt.style.display = 'none';
    }

    // village NPCs
    if (this.villageNPCs) this.villageNPCs.update(dt);

    // HUD
    this.hud.update(this.player, null, null);

    this.renderer.render(this.scene, this.orbitCam.camera);
  }

  _enterNextDungeon() {
    // cleanup village
    if (this.villageNPCs) { this.villageNPCs.remove(); this.villageNPCs = null; }
    if (this.village) {
      this.village.remove();
      this.village = null;
    }
    this.scene.remove(this.player.mesh);
    // start new dungeon run — player keeps gold, weapon, armor, sobek abilities, inventory
    const money = this.player.money;
    const weaponKey = this.player.weaponKey;
    const armorKey = this.player.armorKey;
    const hadSobek = this.player.hasSobekName;
    const hadAnubis = this.player.hasAnubisName;
    const hadSelket = this.player.hasSelketName;
    const hadSeth = this.player.hasSethName;
    const hadHorus = this.player.hasHorusName;
    const savedInventory = [...this.player.inventory];
    const nextLevel = this.dungeonLevel + 1;
    this.startGame('solo', nextLevel);
    this.player.money = money;
    this.player.inventory = savedInventory;
    if (weaponKey !== CONFIG.STARTER_WEAPON) this.player.equipWeapon(weaponKey);
    if (armorKey !== CONFIG.STARTER_ARMOR) this.player.equipArmor(armorKey);
    if (hadSobek) this.player.grantSobekName();
    if (hadAnubis) this.player.grantAnubisName();
    if (hadSelket) this.player.grantSelketName();
    if (hadSeth) this.player.grantSethName();
    if (hadHorus) this.player.grantHorusName();
  }

  /* ── Sobek encounter ── */

  _onSobekPhase(phase) {
    switch (phase) {
      case 'descending':
        // show dialogue overlay
        this._sobekDialogueEl.style.display = 'flex';
        this._sobekTextEl.textContent = '';
        break;
      case 'dialogue1':
        this._sobekTextEl.textContent = 'You dare enter my pyramid; there will be hell to pay.';
        break;
      case 'summoning':
        this._sobekTextEl.textContent = '';
        break;
      case 'dialogue2':
        this._sobekTextEl.textContent = 'Press R to dodge.';
        break;
      case 'fighting':
        this._sobekDialogueEl.style.display = 'none';
        break;
      case 'victory':
        this._sobekDialogueEl.style.display = 'flex';
        this._sobekTextEl.textContent = 'You have proven yourself to me; I grant you my secret name!';
        break;
    }
  }

  _spawnSobekCrocs(pos) {
    // spawn 2 crocodiles offset from boss position
    const offsets = [new THREE.Vector3(-4, 0, 3), new THREE.Vector3(4, 0, 3)];
    for (const off of offsets) {
      const spawnPos = pos.clone().add(off);
      const croc = new CrocodileEnemy(this.scene, spawnPos);
      croc.state = 'stalking';
      this._sobekCrocs.push(croc);
    }
    // tell the boss about them so it can track their HP
    if (this.boss instanceof SobekBoss) {
      this.boss.crocodiles = this._sobekCrocs;
    }
  }

  _sobekVictory() {
    // grant player Sobek abilities
    this.player.grantSobekName();
    this.state = 'sobek_victory';

    // hide dialogue after a delay, show ability popup
    setTimeout(() => {
      this._sobekDialogueEl.style.display = 'none';
      this._sobekPopup.style.display = 'flex';
    }, 2500);
  }

  _tryPlayerSummon() {
    if (!this.player) return;
    const pos = this.player.trySummon();
    if (!pos) return;
    // spawn 2 ally crocodiles that attack nearby enemies
    const offsets = [new THREE.Vector3(-2, 0, 2), new THREE.Vector3(2, 0, 2)];
    for (const off of offsets) {
      const spawnPos = pos.clone().add(off);
      const croc = new CrocodileEnemy(this.scene, spawnPos);
      croc._isAlly = true;
      croc.hp = CONFIG.SOBEK_SUMMON_CROC_HP;
      croc.maxHp = CONFIG.SOBEK_SUMMON_CROC_HP;
      croc.damage = CONFIG.SOBEK_SUMMON_CROC_DAMAGE;
      croc.state = 'stalking';
      this._allySummonCrocs.push(croc);
      this.player.summonedCrocs.push(croc);
    }
  }

  _updateAllyCrocs(dt) {
    if (this._allySummonCrocs.length === 0) return;

    // find nearest enemy for each ally croc to target
    const enemies = this.enemies ? this.enemies.enemies.filter(e => e.alive) : [];

    for (const croc of this._allySummonCrocs) {
      if (!croc.alive) continue;

      // find closest enemy to charge toward
      let closestEnemy = null;
      let closestDist = Infinity;
      for (const e of enemies) {
        const d = croc.mesh.position.distanceTo(e.mesh.position);
        if (d < closestDist) {
          closestDist = d;
          closestEnemy = e;
        }
      }
      // also check boss (if not Sobek)
      if (this.boss && this.boss.alive && !(this.boss instanceof SobekBoss) && this.boss.mesh) {
        const d = croc.mesh.position.distanceTo(this.boss.mesh.position);
        if (d < closestDist) {
          closestDist = d;
          closestEnemy = { mesh: this.boss.mesh, alive: this.boss.alive, takeDamage: (dmg) => this.boss.takeDamage(dmg) };
        }
      }

      if (closestEnemy) {
        croc.update(dt, closestEnemy.mesh.position);
        // check if croc damages enemy
        const dmg = croc.getAttackDamage(closestEnemy.mesh.position);
        if (dmg > 0 && closestEnemy.takeDamage) {
          closestEnemy.takeDamage(dmg);
        }
      } else {
        // no enemies — idle near player
        croc.update(dt, this.player.mesh.position);
      }
    }

    // check if summon duration expired
    if (this.player.summonActive && this.player.summonTimer <= 0) {
      // remove ally crocs
      for (const c of this._allySummonCrocs) c.remove();
      this._allySummonCrocs = [];
      this.player.summonedCrocs = [];
      this.player.summonActive = false;
      this.player.summonCooldown = CONFIG.SOBEK_SUMMON_COOLDOWN;
    }
  }

  _checkCrocMeleeHits() {
    if (!this.player || this._sobekCrocs.length === 0) return;
    const p = this.player;
    const isRanged = p.weapon.type === 'bow' || p.weapon.type === 'magic' || p.weapon.type === 'compound';
    if (isRanged) return; // projectiles handled separately
    const { origin, dir } = p.getAttackRay();
    const dmg = p.weapon.damage + (p.bonusDamage || 0);
    for (const croc of this._sobekCrocs) {
      if (!croc.alive) continue;
      const toC = new THREE.Vector3().subVectors(croc.mesh.position, origin);
      toC.y = 0;
      const dist = toC.length();
      if (dist < p.weapon.range) {
        toC.normalize();
        if (toC.dot(dir) > 0.4) {
          croc.takeDamage(dmg);
        }
      }
    }
  }

  _updateSobekAbilityHUD() {
    if (!this.player || !this.player.hasSobekName) {
      this._sobekAbilitiesEl.style.display = 'none';
      return;
    }
    this._sobekAbilitiesEl.style.display = 'flex';

    // mount pip
    if (this.player.mountActive) {
      this._sobekMountPip.textContent = 'Z Mount (Active)';
      this._sobekMountPip.classList.remove('on-cooldown');
    } else if (this.player.mountCooldown > 0) {
      this._sobekMountPip.textContent = `Z Mount (${Math.ceil(this.player.mountCooldown)}s)`;
      this._sobekMountPip.classList.add('on-cooldown');
    } else {
      this._sobekMountPip.textContent = 'Z Mount';
      this._sobekMountPip.classList.remove('on-cooldown');
    }

    // summon pip
    if (this.player.summonActive) {
      this._sobekSummonPip.textContent = `X Summon (${Math.ceil(this.player.summonTimer)}s)`;
      this._sobekSummonPip.classList.remove('on-cooldown');
    } else if (this.player.summonCooldown > 0) {
      this._sobekSummonPip.textContent = `X Summon (${Math.ceil(this.player.summonCooldown)}s)`;
      this._sobekSummonPip.classList.add('on-cooldown');
    } else {
      this._sobekSummonPip.textContent = 'X Summon';
      this._sobekSummonPip.classList.remove('on-cooldown');
    }
  }

  /* ── Anubis encounter ── */

  _anubisVictory() {
    this.player.grantAnubisName();
    this.state = 'anubis_victory';

    // show dialogue
    this._anubisDialogueEl.style.display = 'flex';
    this._anubisTextEl.textContent = 'You have defeated me... I grant you my secret name!';

    // after delay show ability popup
    setTimeout(() => {
      this._anubisDialogueEl.style.display = 'none';
      this._anubisPopup.style.display = 'flex';
    }, 2500);
  }

  _tryEarthquake() {
    if (!this.player || this.state !== 'playing') return;
    if (!this.player.tryEarthquake()) return;

    const playerPos = this.player.mesh.position;
    const range = CONFIG.ANUBIS_EARTHQUAKE_RANGE;

    // visual: dark crack line on ground
    const crackGroup = new THREE.Group();
    const crackMat = new THREE.MeshBasicMaterial({ color: 0x220000, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.3;
      const len = range * (0.5 + Math.random() * 0.5);
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, len), crackMat);
      crack.position.set(
        playerPos.x + Math.cos(angle) * len * 0.4,
        0.02,
        playerPos.z + Math.sin(angle) * len * 0.4
      );
      crack.rotation.y = -angle;
      crackGroup.add(crack);
    }
    // glowing edges
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xff4400, transparent: true, opacity: 0.7 });
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * range * 0.8;
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), glowMat);
      glow.position.set(playerPos.x + Math.cos(angle) * dist, 0.05, playerPos.z + Math.sin(angle) * dist);
      crackGroup.add(glow);
    }
    this.scene.add(crackGroup);

    // kill all enemies in range (pulled into the canyon)
    const allEnemies = this.enemies ? this.enemies.enemies.filter(e => e.alive) : [];
    for (const e of allEnemies) {
      const dist = e.mesh.position.distanceTo(playerPos);
      if (dist < range) {
        e.alive = false;
        // pull-down animation
        const startY = e.mesh.position.y;
        const pullDur = 1.5;
        let elapsed = 0;
        const pullDown = () => {
          elapsed += 0.016;
          const progress = Math.min(elapsed / pullDur, 1);
          e.mesh.position.y = startY - progress * 5;
          e.mesh.rotation.z = progress * Math.PI * 0.5;
          if (progress < 1) {
            requestAnimationFrame(pullDown);
          } else {
            this.scene.remove(e.mesh);
          }
        };
        pullDown();
      }
    }
    // also affect sobek crocs
    for (const croc of this._sobekCrocs) {
      if (!croc.alive) continue;
      if (croc.mesh.position.distanceTo(playerPos) < range) {
        croc.hp = 0;
        croc.alive = false;
        this.scene.remove(croc.mesh);
      }
    }
    // also affect boss if in range (not Sobek)
    if (this.boss && this.boss.alive && !(this.boss instanceof SobekBoss) && this.boss.mesh) {
      if (this.boss.mesh.position.distanceTo(playerPos) < range) {
        this.boss.takeDamage(this.boss.maxHp * 0.15); // earthquake does 15% max HP to bosses
      }
    }

    // cleanup visual after duration
    setTimeout(() => {
      this.scene.remove(crackGroup);
    }, CONFIG.ANUBIS_EARTHQUAKE_DURATION * 1000);
  }

  _tryScream() {
    if (!this.player || this.state !== 'playing') return;
    if (!this.player.tryScream()) return;

    const playerPos = this.player.mesh.position;
    const range = CONFIG.ANUBIS_SCREAM_RANGE;
    const damage = CONFIG.ANUBIS_SCREAM_DAMAGE;

    // visual: expanding purple shockwave ring
    const ringGeo = new THREE.RingGeometry(0.5, 1.5, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xaa44ff, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(playerPos.x, 1.0, playerPos.z);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);

    let ringTime = 0;
    const expandRing = () => {
      ringTime += 0.016;
      const scale = 1 + ringTime * range * 2;
      ring.scale.set(scale, scale, 1);
      ringMat.opacity = Math.max(0, 0.8 - ringTime * 2);
      if (ringTime < 0.5) {
        requestAnimationFrame(expandRing);
      } else {
        this.scene.remove(ring);
      }
    };
    expandRing();

    // damage all enemies in range
    const allEnemies = this.enemies ? this.enemies.enemies.filter(e => e.alive) : [];
    for (const e of allEnemies) {
      if (e.mesh.position.distanceTo(playerPos) < range) {
        e.takeDamage(damage);
      }
    }
    // damage sobek crocs
    for (const croc of this._sobekCrocs) {
      if (!croc.alive) continue;
      if (croc.mesh.position.distanceTo(playerPos) < range) {
        croc.takeDamage(damage);
      }
    }
    // damage boss if in range
    if (this.boss && this.boss.alive && !(this.boss instanceof SobekBoss) && this.boss.mesh) {
      if (this.boss.mesh.position.distanceTo(playerPos) < range) {
        this.boss.takeDamage(damage);
      }
    }
  }

  _updateAnubisAbilityHUD() {
    if (!this.player || !this.player.hasAnubisName) {
      this._anubisAbilitiesEl.style.display = 'none';
      return;
    }
    this._anubisAbilitiesEl.style.display = 'flex';

    // earthquake pip
    if (this.player.earthquakeCooldown > 0) {
      this._anubisEarthquakePip.textContent = `C Earthquake (${Math.ceil(this.player.earthquakeCooldown)}s)`;
      this._anubisEarthquakePip.classList.add('on-cooldown');
    } else {
      this._anubisEarthquakePip.textContent = 'C Earthquake';
      this._anubisEarthquakePip.classList.remove('on-cooldown');
    }

    // scream pip
    if (this.player.screamCooldown > 0) {
      this._anubisScreamPip.textContent = `V Scream (${Math.ceil(this.player.screamCooldown)}s)`;
      this._anubisScreamPip.classList.add('on-cooldown');
    } else {
      this._anubisScreamPip.textContent = 'V Scream';
      this._anubisScreamPip.classList.remove('on-cooldown');
    }
  }

  /* ── Selket encounter ── */

  _selketVictory() {
    this.player.grantSelketName();
    this.state = 'selket_victory';

    this._selketDialogueEl.style.display = 'flex';
    this._selketTextEl.textContent = 'You have bested me... I grant you the secret name of Selket!';

    setTimeout(() => {
      this._selketDialogueEl.style.display = 'none';
      this._selketPopup.style.display = 'flex';
    }, 2500);
  }

  _onSelketShockwave() {
    if (!this.boss || !this.boss.alive || !this.player) return;
    const bossPos = this.boss.mesh.position;
    const range = CONFIG.SELKET_SHOCKWAVE_RANGE;

    // visual: orange shockwave with ground cracks and dust pillars
    const shockGroup = new THREE.Group();

    // outer expanding ring
    const ringGeo = new THREE.RingGeometry(0.5, 2.0, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff8833, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.15;
    ring.rotation.x = -Math.PI / 2;
    shockGroup.add(ring);

    // inner glow disc
    const discGeo = new THREE.RingGeometry(0, 1.5, 32);
    const discMat = new THREE.MeshBasicMaterial({ color: 0xff6611, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = 0.1;
    disc.rotation.x = -Math.PI / 2;
    shockGroup.add(disc);

    // ground crack lines radiating outward
    const crackMat = new THREE.MeshBasicMaterial({ color: 0xff4400, transparent: true, opacity: 0.8 });
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      const len = range * (0.4 + Math.random() * 0.5);
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, len), crackMat.clone());
      crack.position.set(Math.cos(angle) * len * 0.4, 0.04, Math.sin(angle) * len * 0.4);
      crack.rotation.y = -angle;
      shockGroup.add(crack);
    }

    // orange dust pillars erupting upward
    const pillarMat = new THREE.MeshLambertMaterial({ color: 0xff8833, emissive: 0xff6600, emissiveIntensity: 0.6, transparent: true, opacity: 0.7 });
    const pillars = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const dist = 1.5 + Math.random() * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.3), pillarMat.clone());
      pillar.position.set(Math.cos(angle) * dist, 0.05, Math.sin(angle) * dist);
      shockGroup.add(pillar);
      pillars.push({ mesh: pillar, maxH: 1.5 + Math.random() * 2 });
    }

    shockGroup.position.set(bossPos.x, 0, bossPos.z);
    this.scene.add(shockGroup);

    let ringTime = 0;
    const totalTime = 0.8;
    const expandRing = () => {
      ringTime += 0.016;
      const p = ringTime / totalTime;

      // expand ring
      const scale = 1 + p * range * 2;
      ring.scale.set(scale, scale, 1);
      ringMat.opacity = Math.max(0, 0.9 * (1 - p));

      // expand disc
      disc.scale.set(scale * 0.7, scale * 0.7, 1);
      discMat.opacity = Math.max(0, 0.5 * (1 - p * 1.5));

      // fade cracks
      shockGroup.traverse(c => {
        if (c.isMesh && c.material === crackMat) return; // cloned, won't match
      });

      // pillars shoot up then fade
      for (const pi of pillars) {
        const h = pi.maxH * Math.min(p * 3, 1);
        pi.mesh.scale.y = h / 0.1;
        pi.mesh.position.y = h * 0.5;
        if (pi.mesh.material.transparent) {
          pi.mesh.material.opacity = Math.max(0, 0.7 * (1 - p));
        }
      }

      if (ringTime < totalTime) {
        requestAnimationFrame(expandRing);
      } else {
        this.scene.remove(shockGroup);
      }
    };
    expandRing();

    // damage + knockback player if in range
    const dist = this.player.mesh.position.distanceTo(bossPos);
    if (dist < range && !this.testMode) {
      this.player.takeDamage(CONFIG.SELKET_SHOCKWAVE_DAMAGE);
      // knockback — push player away from boss
      const knockDir = new THREE.Vector3().subVectors(this.player.mesh.position, bossPos);
      knockDir.y = 0;
      knockDir.normalize();
      this.player.mesh.position.addScaledVector(knockDir, 5);
    }
  }

  _tryTailBeam() {
    if (!this.player || this.state !== 'playing') return;
    if (!this.player.tryTailBeam()) return;

    const playerPos = this.player.mesh.position.clone();
    const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.player.mesh.rotation.y);

    const beamDuration = CONFIG.SELKET_TAILBEAM_DURATION;
    const beamRange = CONFIG.SELKET_TAILBEAM_RANGE;
    const angles = [0, Math.PI / 6, -Math.PI / 6]; // center, +30°, -30°

    for (const angle of angles) {
      const dir = forward.clone();
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const dx = dir.x * cos - dir.z * sin;
      const dz = dir.x * sin + dir.z * cos;
      dir.x = dx;
      dir.z = dz;
      dir.normalize();

      // build scorpion tail mesh — segmented chitin with stinger
      const tailGroup = new THREE.Group();
      const chitinMat = new THREE.MeshLambertMaterial({ color: 0xcc6622, emissive: 0xff6600, emissiveIntensity: 0.4, transparent: true, opacity: 0.85 });
      const chitinDkMat = new THREE.MeshLambertMaterial({ color: 0x993311, emissive: 0xff4400, emissiveIntensity: 0.3, transparent: true, opacity: 0.85 });
      const stingerMat = new THREE.MeshLambertMaterial({ color: 0xff4400, emissive: 0xff2200, emissiveIntensity: 0.8, transparent: true, opacity: 0.9 });
      const glowMat = new THREE.MeshBasicMaterial({ color: 0xff8833, transparent: true, opacity: 0.25 });

      const segCount = 8;
      const segLen = beamRange / segCount;
      for (let si = 0; si < segCount; si++) {
        const t = si / segCount;
        const segW = 0.28 * (1 - t * 0.6); // taper from thick to thin
        const segH = 0.22 * (1 - t * 0.5);
        const seg = new THREE.Mesh(
          new THREE.BoxGeometry(segW, segH, segLen * 0.85),
          si % 2 === 0 ? chitinMat.clone() : chitinDkMat.clone()
        );
        seg.position.set(0, 0, si * segLen + segLen * 0.5);
        tailGroup.add(seg);
        // segment joint ring
        if (si > 0) {
          const ring = new THREE.Mesh(
            new THREE.BoxGeometry(segW + 0.06, segH + 0.06, 0.04),
            chitinDkMat.clone()
          );
          ring.position.set(0, 0, si * segLen);
          tailGroup.add(ring);
        }
      }
      // stinger at tip
      const stinger = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.35), stingerMat.clone());
      stinger.position.set(0, 0, beamRange + 0.15);
      tailGroup.add(stinger);
      const stingerTip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.2), stingerMat.clone());
      stingerTip.position.set(0, 0, beamRange + 0.4);
      tailGroup.add(stingerTip);
      // subtle glow beam along the length (so it reads at distance)
      const glowBeam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, beamRange), glowMat.clone());
      glowBeam.position.set(0, 0, beamRange / 2);
      tailGroup.add(glowBeam);

      // position and orient the tail group
      tailGroup.position.copy(playerPos);
      tailGroup.position.y = 1.0;
      // lookAt trick: place a target ahead and orient
      const target = playerPos.clone().add(dir);
      target.y = 1.0;
      tailGroup.lookAt(target);
      this.scene.add(tailGroup);

      this._tailBeams.push({
        mesh: tailGroup,
        origin: playerPos.clone(),
        dir: dir.clone(),
        life: beamDuration,
        hitTimer: 0,
      });
    }

    // damage loop — tick beams
    const tickBeams = () => {
      const dt = 0.016;
      for (let i = this._tailBeams.length - 1; i >= 0; i--) {
        const b = this._tailBeams[i];
        b.life -= dt;
        b.hitTimer -= dt;

        // fade out all materials in the tail group
        const fadeAlpha = Math.max(0, b.life / beamDuration);
        b.mesh.traverse(c => {
          if (c.isMesh && c.material && c.material.transparent) {
            if (c.material._origOpacity === undefined) c.material._origOpacity = c.material.opacity;
            c.material.opacity = fadeAlpha * c.material._origOpacity;
          }
        });

        // damage enemies along beam every 0.3s
        if (b.hitTimer <= 0) {
          b.hitTimer = 0.3;
          const beamDamage = CONFIG.SELKET_TAILBEAM_DAMAGE;
          // check enemies
          if (this.enemies) {
            for (const e of this.enemies.enemies) {
              if (!e.alive) continue;
              // check distance to beam line
              const toEnemy = new THREE.Vector3().subVectors(e.mesh.position, b.origin);
              toEnemy.y = 0;
              const proj = toEnemy.dot(b.dir);
              if (proj > 0 && proj < beamRange) {
                const perp = toEnemy.clone().addScaledVector(b.dir, -proj);
                if (perp.length() < 1.5) {
                  e.takeDamage(beamDamage);
                }
              }
            }
          }
          // check boss
          if (this.boss && this.boss.alive && this.boss.mesh) {
            const toBoss = new THREE.Vector3().subVectors(this.boss.mesh.position, b.origin);
            toBoss.y = 0;
            const proj = toBoss.dot(b.dir);
            if (proj > 0 && proj < beamRange) {
              const perp = toBoss.clone().addScaledVector(b.dir, -proj);
              if (perp.length() < 2.0) {
                this.boss.takeDamage(beamDamage);
              }
            }
          }
        }

        if (b.life <= 0) {
          this.scene.remove(b.mesh);
          this._tailBeams.splice(i, 1);
        }
      }

      if (this._tailBeams.length > 0) {
        requestAnimationFrame(tickBeams);
      }
    };
    requestAnimationFrame(tickBeams);
  }

  _tryPincerSlam() {
    if (!this.player || this.state !== 'playing') return;
    if (!this.player.tryPincerSlam()) return;

    const playerPos = this.player.mesh.position;
    const range = CONFIG.SELKET_PINCER_RANGE;
    const damage = CONFIG.SELKET_PINCER_DAMAGE;
    const knockback = CONFIG.SELKET_PINCER_KNOCKBACK;

    // visual: two scorpion pincers slam down + expanding shockwave
    const chitinMat = new THREE.MeshLambertMaterial({ color: 0xcc6622, emissive: 0xff6600, emissiveIntensity: 0.4, transparent: true, opacity: 0.9 });
    const chitinDkMat = new THREE.MeshLambertMaterial({ color: 0x993311, emissive: 0xff4400, emissiveIntensity: 0.3, transparent: true, opacity: 0.9 });
    const stingerMat = new THREE.MeshLambertMaterial({ color: 0xff4400, emissive: 0xff2200, emissiveIntensity: 0.7, transparent: true, opacity: 0.9 });

    const pincerGroup = new THREE.Group();
    pincerGroup.position.set(playerPos.x, 0, playerPos.z);

    // build two pincers — left and right
    for (const sx of [-1, 1]) {
      const pincer = new THREE.Group();
      // arm segment
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 1.2), chitinMat.clone());
      arm.position.set(sx * 0.6, 2.5, 0.8);
      pincer.add(arm);
      // forearm
      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 0.8), chitinDkMat.clone());
      forearm.position.set(sx * 0.5, 2.5, 1.6);
      pincer.add(forearm);
      // claw upper jaw
      const clawUpper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.6), stingerMat.clone());
      clawUpper.position.set(sx * 0.35, 2.65, 2.2);
      clawUpper.rotation.x = -0.15;
      pincer.add(clawUpper);
      // claw lower jaw
      const clawLower = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 0.55), chitinMat.clone());
      clawLower.position.set(sx * 0.35, 2.35, 2.15);
      clawLower.rotation.x = 0.15;
      pincer.add(clawLower);
      // claw tip (sharp end)
      const clawTip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.2), stingerMat.clone());
      clawTip.position.set(sx * 0.35, 2.5, 2.55);
      pincer.add(clawTip);
      // joint knobs
      const joint1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.35, 0.15), chitinDkMat.clone());
      joint1.position.set(sx * 0.55, 2.5, 0.2);
      pincer.add(joint1);
      const joint2 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3, 0.12), chitinDkMat.clone());
      joint2.position.set(sx * 0.5, 2.5, 1.2);
      pincer.add(joint2);

      // rotate so the pincers point outward from player
      pincer.rotation.y = sx * 0.5;
      pincerGroup.add(pincer);
    }

    this.scene.add(pincerGroup);

    // animate: pincers slam down from above, then shockwave expands, then fade
    const ringGeo = new THREE.RingGeometry(0.5, 2.0, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff6622, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(playerPos.x, 0.15, playerPos.z);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);

    let slamTime = 0;
    const slamDuration = 0.25;   // slam down phase
    const ringDuration = 0.5;    // ring expand phase
    const fadeStart = 0.6;
    const totalDuration = 1.2;

    const animateSlam = () => {
      slamTime += 0.016;

      if (slamTime < slamDuration) {
        // slam down: pincers drop from y=2.5 to y=0
        const p = slamTime / slamDuration;
        const ease = p * p; // accelerating
        pincerGroup.position.y = 2.5 * (1 - ease);
        // claws close slightly as they come down
        pincerGroup.children[0].rotation.y = -0.5 + 0.3 * ease;
        pincerGroup.children[1].rotation.y = 0.5 - 0.3 * ease;
      } else {
        pincerGroup.position.y = 0;
      }

      // ring starts at impact
      if (slamTime >= slamDuration && slamTime < slamDuration + ringDuration) {
        const rp = (slamTime - slamDuration) / ringDuration;
        const scale = 1 + rp * range * 2;
        ring.scale.set(scale, scale, 1);
        ringMat.opacity = 0.8 * (1 - rp);
      }

      // fade pincers out
      if (slamTime >= fadeStart) {
        const fp = Math.min((slamTime - fadeStart) / (totalDuration - fadeStart), 1);
        pincerGroup.traverse(c => {
          if (c.isMesh && c.material && c.material.transparent) {
            if (c.material._origOp === undefined) c.material._origOp = c.material.opacity;
            c.material.opacity = c.material._origOp * (1 - fp);
          }
        });
      }

      if (slamTime < totalDuration) {
        requestAnimationFrame(animateSlam);
      } else {
        this.scene.remove(pincerGroup);
        this.scene.remove(ring);
      }
    };
    animateSlam();

    // damage + knockback all enemies in range
    const allEnemies = this.enemies ? this.enemies.enemies.filter(e => e.alive) : [];
    for (const e of allEnemies) {
      const dist = e.mesh.position.distanceTo(playerPos);
      if (dist < range) {
        e.takeDamage(damage);
        // knockback
        const knockDir = new THREE.Vector3().subVectors(e.mesh.position, playerPos);
        knockDir.y = 0;
        knockDir.normalize();
        e.mesh.position.addScaledVector(knockDir, knockback);
      }
    }
    // damage sobek crocs
    for (const croc of this._sobekCrocs) {
      if (!croc.alive) continue;
      if (croc.mesh.position.distanceTo(playerPos) < range) {
        croc.takeDamage(damage);
      }
    }
    // damage boss if in range
    if (this.boss && this.boss.alive && this.boss.mesh) {
      if (this.boss.mesh.position.distanceTo(playerPos) < range) {
        this.boss.takeDamage(damage);
      }
    }
  }

  _updateSelketAbilityHUD() {
    if (!this.player || !this.player.hasSelketName) {
      this._selketAbilitiesEl.style.display = 'none';
      return;
    }
    this._selketAbilitiesEl.style.display = 'flex';

    // tail beam pip
    if (this.player.tailBeamCooldown > 0) {
      this._selketTailBeamPip.textContent = `T Tail Beam (${Math.ceil(this.player.tailBeamCooldown)}s)`;
      this._selketTailBeamPip.classList.add('on-cooldown');
    } else {
      this._selketTailBeamPip.textContent = 'T Tail Beam';
      this._selketTailBeamPip.classList.remove('on-cooldown');
    }

    // pincer slam pip
    if (this.player.pincerSlamCooldown > 0) {
      this._selketPincerPip.textContent = `B Pincer Slam (${Math.ceil(this.player.pincerSlamCooldown)}s)`;
      this._selketPincerPip.classList.add('on-cooldown');
    } else {
      this._selketPincerPip.textContent = 'B Pincer Slam';
      this._selketPincerPip.classList.remove('on-cooldown');
    }
  }

  /* ── Seth & Horus encounters ── */

  _sethVictory() {
    this.player.grantSethName();
    this.state = 'seth_victory';
    this._sethDialogueEl.style.display = 'flex';
    this._sethTextEl.textContent = 'You have conquered chaos itself... I grant you my secret name!';
    setTimeout(() => {
      this._sethDialogueEl.style.display = 'none';
      this._sethPopup.style.display = 'flex';
    }, 2500);
  }

  _horusVictory() {
    this.player.grantHorusName();
    this.state = 'horus_victory';
    this._horusDialogueEl.style.display = 'flex';
    this._horusTextEl.textContent = 'You fight with the fury of a falcon... I grant you my secret name!';
    setTimeout(() => {
      this._horusDialogueEl.style.display = 'none';
      this._horusPopup.style.display = 'flex';
    }, 2500);
  }

  _onAbility1Down() {
    if (!this.player || this.state !== 'playing') return;
    if (this.player.hasSethName && !this._meteorHolding && this.player.meteorCooldown <= 0) {
      // start holding for meteor / sun crash
      this._meteorHolding = true;
      this._meteorHoldTime = 0;
    } else if (this.player.hasHorusName) {
      this._tryHorusEclipse();
    }
  }

  _onAbility1Up() {
    if (!this.player) return;
    if (this._meteorHolding) {
      this._meteorHolding = false;
      // remove charge mesh
      if (this._meteorChargeMesh) {
        this.player.mesh.remove(this._meteorChargeMesh);
        this._meteorChargeMesh = null;
      }
      // fire either sun crash or meteor shower
      if (this._meteorHoldTime >= CONFIG.SETH_METEOR_SUN_CHARGE) {
        this._fireSunCrash();
      } else {
        this._fireMeteorShower();
      }
      this.player.meteorCooldown = CONFIG.SETH_METEOR_COOLDOWN;
    }
  }

  _tryAbility2() {
    if (!this.player || this.state !== 'playing') return;
    if (this.player.hasSethName) this._trySethCrown();
    else if (this.player.hasHorusName) this._tryHorusJudgment();
  }

  _tryAbility3() {
    if (!this.player || this.state !== 'playing') return;
    if (this.player.hasSethName) this._trySethCataclysm();
    else if (this.player.hasHorusName) this._tryHorusConstellation();
  }

  _fireMeteorShower() {
    const playerPos = this.player.mesh.position;
    const range = CONFIG.SETH_METEOR_RANGE;
    const damage = CONFIG.SETH_METEOR_DAMAGE;
    const count = 8 + Math.floor(Math.random() * 5);
    const meteors = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshLambertMaterial({ color: 0xff4422, emissive: 0xff2200, emissiveIntensity: 0.6, transparent: true, opacity: 0.9, flatShading: true });
      const meteor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat);
      const tx = playerPos.x + (Math.random() - 0.5) * range * 2;
      const tz = playerPos.z + (Math.random() - 0.5) * range * 2;
      meteor.position.set(tx, 15 + Math.random() * 5, tz);
      this.scene.add(meteor);
      meteors.push({ mesh: meteor, speed: 18 + Math.random() * 8, impactPos: new THREE.Vector3(tx, 0, tz) });
    }
    let mTime = 0;
    const animMeteors = () => {
      mTime += 0.016;
      for (const m of meteors) {
        m.mesh.position.y -= m.speed * 0.016;
        m.mesh.rotation.x += 0.1;
        m.mesh.rotation.z += 0.07;
        if (m.mesh.position.y <= 0 && !m.done) {
          m.done = true;
          // fire patch at impact
          const patchMat = new THREE.MeshBasicMaterial({ color: 0xff4400, transparent: true, opacity: 0.6 });
          const patch = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 1.5), patchMat);
          patch.position.copy(m.impactPos); patch.position.y = 0.03;
          this.scene.add(patch);
          setTimeout(() => this.scene.remove(patch), 3000);
          // damage enemies near impact
          if (this.enemies) {
            for (const e of this.enemies.enemies) {
              if (!e.alive) continue;
              if (e.mesh.position.distanceTo(m.impactPos) < 3) e.takeDamage(damage);
            }
          }
          if (this.boss && this.boss.alive && this.boss.mesh) {
            if (this.boss.mesh.position.distanceTo(m.impactPos) < 3) this.boss.takeDamage(damage);
          }
        }
      }
      if (mTime < 3) requestAnimationFrame(animMeteors);
      else { for (const m of meteors) this.scene.remove(m.mesh); }
    };
    animMeteors();
  }

  _fireSunCrash() {
    const playerPos = this.player.mesh.position.clone();
    const sunDmg = CONFIG.SETH_METEOR_SUN_DAMAGE;
    const sunRange = CONFIG.SETH_METEOR_SUN_RANGE;
    // large gold sun mesh descends
    const sunMat = new THREE.MeshLambertMaterial({ color: 0xffee44, emissive: 0xffcc00, emissiveIntensity: 1.0, transparent: true, opacity: 0.9, flatShading: true });
    const sun = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), sunMat);
    sun.position.set(playerPos.x, 30, playerPos.z);
    this.scene.add(sun);
    // expanding ring for explosion
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 3, 24), ringMat);
    ring.position.set(playerPos.x, 0.2, playerPos.z);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    let sTime = 0;
    const descendDur = 1.5;
    const explodeDur = 1.0;
    const totalDur = descendDur + explodeDur + 0.5;
    let exploded = false;
    const animSun = () => {
      sTime += 0.016;
      // descend
      if (sTime < descendDur) {
        const p = sTime / descendDur;
        sun.position.y = 30 * (1 - p * p);
        sun.rotation.y += 0.03;
        sun.rotation.x += 0.02;
        // glow brighter as it approaches
        sunMat.emissiveIntensity = 1.0 + p;
      }
      // explosion
      if (sTime >= descendDur && !exploded) {
        exploded = true;
        sun.position.y = 0.5;
        // massive damage
        if (this.enemies) {
          for (const e of this.enemies.enemies) {
            if (!e.alive) continue;
            if (e.mesh.position.distanceTo(playerPos) < sunRange) {
              e.takeDamage(sunDmg);
              // burn DoT
              let burnTicks = 0;
              const burnInterval = setInterval(() => {
                burnTicks++;
                if (burnTicks > 5 || !e.alive) { clearInterval(burnInterval); return; }
                e.takeDamage(5);
              }, 1000);
            }
          }
        }
        if (this.boss && this.boss.alive && this.boss.mesh) {
          if (this.boss.mesh.position.distanceTo(playerPos) < sunRange) this.boss.takeDamage(sunDmg);
        }
      }
      // ring expand after explosion
      if (sTime >= descendDur) {
        const rp = (sTime - descendDur) / explodeDur;
        const scale = 1 + rp * sunRange * 0.5;
        ring.scale.set(scale, scale, 1);
        ringMat.opacity = Math.max(0, 0.8 * (1 - rp));
        // fade sun
        sunMat.opacity = Math.max(0, 0.9 * (1 - rp));
      }
      if (sTime < totalDur) requestAnimationFrame(animSun);
      else { this.scene.remove(sun); this.scene.remove(ring); }
    };
    animSun();
  }

  _trySethCrown() {
    if (!this.player.tryCrown()) return;
    // gold aura ring parented to player
    const auraMat = new THREE.MeshBasicMaterial({ color: 0xffcc33, transparent: true, opacity: 0.35, side: THREE.DoubleSide });
    const aura = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.5, 16), auraMat);
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = 0.05;
    this.player.mesh.add(aura);
    // track last dash state and swing phase to detect new dashes/swings
    let lastDashTimer = this.player.dashTimer;
    let lastSwingPhase = this.player._swingPhase;
    let lastPlayerPos = this.player.mesh.position.clone();

    const crownUpdate = () => {
      if (!this.player || !this.player.crownActive) {
        // crown ended — remove aura
        this.player.mesh.remove(aura);
        clearInterval(this._crownUpdateInterval);
        this._crownUpdateInterval = null;
        return;
      }
      const pp = this.player.mesh.position;
      // auto-break traps in radius
      if (this.traps) {
        for (const trap of this.traps.traps) {
          if (!trap.active) continue;
          const d = trap.mesh ? trap.mesh.position.distanceTo(pp) : Infinity;
          if (d < 8) trap.active = false;
        }
      }
      // sand explosion on dash start
      if (this.player.dashTimer > 0 && lastDashTimer <= 0) {
        // dash just started — explosion at previous position
        const explMat = new THREE.MeshBasicMaterial({ color: 0xccaa44, transparent: true, opacity: 0.7 });
        const expl = new THREE.Mesh(new THREE.BoxGeometry(2, 0.3, 2), explMat);
        expl.position.set(lastPlayerPos.x, 0.15, lastPlayerPos.z);
        this.scene.add(expl);
        // damage enemies near explosion
        if (this.enemies) {
          for (const e of this.enemies.enemies) {
            if (!e.alive) continue;
            if (e.mesh.position.distanceTo(expl.position) < 3) e.takeDamage(8);
          }
        }
        if (this.boss && this.boss.alive && this.boss.mesh) {
          if (this.boss.mesh.position.distanceTo(expl.position) < 3) this.boss.takeDamage(8);
        }
        let eTime = 0;
        const fadeExpl = () => {
          eTime += 0.016;
          const s = 1 + eTime * 4;
          expl.scale.set(s, 1, s);
          explMat.opacity = Math.max(0, 0.7 * (1 - eTime * 2));
          if (eTime < 0.5) requestAnimationFrame(fadeExpl);
          else this.scene.remove(expl);
        };
        fadeExpl();
      }
      lastDashTimer = this.player.dashTimer;
      // sand blade projectile on sword swing (phase 2 = strike)
      if (this.player._swingPhase === 2 && lastSwingPhase !== 2) {
        const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.player.mesh.rotation.y);
        const bladeMat = new THREE.MeshLambertMaterial({ color: 0xccaa44, emissive: 0xaa8822, emissiveIntensity: 0.5, transparent: true, opacity: 0.8, flatShading: true });
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.15, 0.3), bladeMat);
        blade.position.copy(pp).add(forward.clone().multiplyScalar(1.5));
        blade.position.y = 1.0;
        blade.rotation.y = this.player.mesh.rotation.y;
        this.scene.add(blade);
        let bTime = 0;
        const dir = forward.clone();
        const animBlade = () => {
          bTime += 0.016;
          blade.position.addScaledVector(dir, 14 * 0.016);
          bladeMat.opacity = Math.max(0, 0.8 * (1 - bTime));
          // damage enemies
          if (this.enemies) {
            for (const e of this.enemies.enemies) {
              if (!e.alive) continue;
              if (e.mesh.position.distanceTo(blade.position) < 1.5) e.takeDamage(6);
            }
          }
          if (this.boss && this.boss.alive && this.boss.mesh) {
            if (this.boss.mesh.position.distanceTo(blade.position) < 2) this.boss.takeDamage(6);
          }
          if (bTime < 0.8) requestAnimationFrame(animBlade);
          else this.scene.remove(blade);
        };
        animBlade();
      }
      lastSwingPhase = this.player._swingPhase;
      lastPlayerPos.copy(pp);
    };
    this._crownUpdateInterval = setInterval(crownUpdate, 16);
  }

  _trySethCataclysm() {
    if (!this.player.trySandCataclysm()) return;
    const playerPos = this.player.mesh.position;
    const range = CONFIG.SETH_SAND_CATA_RANGE;
    const damage = CONFIG.SETH_SAND_CATA_DAMAGE;
    const duration = CONFIG.SETH_SAND_CATA_DURATION;
    // red sand tornado visual
    const tornadoGroup = new THREE.Group();
    tornadoGroup.position.set(playerPos.x, 0, playerPos.z);
    const sandMat = new THREE.MeshBasicMaterial({ color: 0xcc4422, transparent: true, opacity: 0.5 });
    const sandDkMat = new THREE.MeshBasicMaterial({ color: 0x992211, transparent: true, opacity: 0.4 });
    // expanding/contracting ring meshes stacked vertically
    const rings = [];
    for (let i = 0; i < 10; i++) {
      const innerR = range * (0.2 + Math.sin(i * 0.5) * 0.1);
      const outerR = range * (0.6 + Math.cos(i * 0.3) * 0.2);
      const ring = new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, 16), (i % 2 === 0 ? sandMat : sandDkMat).clone());
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.3 + i * 0.35;
      tornadoGroup.add(ring);
      rings.push({ mesh: ring, baseInner: innerR, baseOuter: outerR, phase: i * 0.7 });
    }
    // spinning sand blade meshes inside
    const bladeMat = new THREE.MeshLambertMaterial({ color: 0xdd6633, emissive: 0xaa4411, emissiveIntensity: 0.5, transparent: true, opacity: 0.7, flatShading: true });
    const blades = [];
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(range * 0.6, 0.12, 0.2), bladeMat.clone());
      blade.position.set(Math.cos(angle) * range * 0.3, 1.0 + i * 0.3, Math.sin(angle) * range * 0.3);
      blade.rotation.y = angle;
      tornadoGroup.add(blade);
      blades.push({ mesh: blade, baseAngle: angle, height: 1.0 + i * 0.3 });
    }
    this.scene.add(tornadoGroup);
    let cTime = 0;
    let dmgTimer = 0;
    const animCata = () => {
      cTime += 0.016;
      dmgTimer -= 0.016;
      tornadoGroup.rotation.y += 0.08;
      const alpha = Math.max(0, 1 - cTime / duration);
      // expanding/contracting rings
      for (const r of rings) {
        const pulse = Math.sin(cTime * 3 + r.phase) * 0.3;
        r.mesh.scale.set(1 + pulse, 1 + pulse, 1);
        if (r.mesh.material.transparent) r.mesh.material.opacity = 0.5 * alpha;
      }
      // spin blades independently
      for (const b of blades) {
        b.mesh.rotation.y = b.baseAngle + cTime * 5;
        b.mesh.position.y = b.height + Math.sin(cTime * 2 + b.baseAngle) * 0.5;
        if (b.mesh.material.transparent) b.mesh.material.opacity = 0.7 * alpha;
      }
      if (dmgTimer <= 0) {
        dmgTimer = 0.5;
        if (this.enemies) {
          for (const e of this.enemies.enemies) {
            if (!e.alive) continue;
            if (e.mesh.position.distanceTo(tornadoGroup.position) < range) {
              e.takeDamage(damage);
              // lift enemies with lerp
              e.mesh.position.y += (3 - e.mesh.position.y) * 0.3;
            }
          }
        }
        if (this.boss && this.boss.alive && this.boss.mesh) {
          if (this.boss.mesh.position.distanceTo(tornadoGroup.position) < range) this.boss.takeDamage(damage);
        }
      }
      if (cTime < duration) requestAnimationFrame(animCata);
      else {
        this.scene.remove(tornadoGroup);
        if (this.enemies) {
          for (const e of this.enemies.enemies) { if (e.alive) e.mesh.position.y = 0; }
        }
      }
    };
    animCata();
  }

  _tryHorusEclipse() {
    if (!this.player.tryEclipse()) return;
    const playerPos = this.player.mesh.position;
    const range = CONFIG.HORUS_ECLIPSE_RANGE;
    const damage = CONFIG.HORUS_ECLIPSE_DAMAGE;
    // sky dims — darken fog briefly
    const origFogColor = this.scene.fog ? this.scene.fog.color.getHex() : CONFIG.FOG_COLOR;
    const origClearColor = this.renderer.getClearColor(new THREE.Color()).getHex();
    if (this.scene.fog) this.scene.fog.color.setHex(0x0a0500);
    this.renderer.setClearColor(0x0a0500);
    setTimeout(() => {
      if (this.scene.fog) this.scene.fog.color.setHex(origFogColor);
      this.renderer.setClearColor(origClearColor);
    }, 1200);
    // solar beam visual
    const beamMat = new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0xffaa00, emissiveIntensity: 0.8, transparent: true, opacity: 0.8, flatShading: true });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.5, 30, 1.5), beamMat);
    beam.position.set(playerPos.x, 15, playerPos.z);
    this.scene.add(beam);
    let bTime = 0;
    const fadeBeam = () => {
      bTime += 0.016;
      beamMat.opacity = Math.max(0, 0.8 * (1 - bTime / 1.5));
      if (bTime < 1.5) requestAnimationFrame(fadeBeam);
      else this.scene.remove(beam);
    };
    fadeBeam();
    // damage all enemies in range
    if (this.enemies) {
      for (const e of this.enemies.enemies) {
        if (!e.alive) continue;
        if (e.mesh.position.distanceTo(playerPos) < range) e.takeDamage(damage);
      }
    }
    if (this.boss && this.boss.alive && this.boss.mesh) {
      const bDist = this.boss.mesh.position.distanceTo(playerPos);
      if (bDist < range) {
        const mult = (this.boss instanceof MummyBoss) ? 1.5 : 1;
        this.boss.takeDamage(damage * mult);
      }
    }
  }

  _tryHorusJudgment() {
    if (!this.player.tryJudgment()) return;
    const playerPos = this.player.mesh.position;
    const range = CONFIG.HORUS_JUDGMENT_RANGE;
    const damage = CONFIG.HORUS_JUDGMENT_DAMAGE;
    // player raises sword
    const origArmRot = this.player.rightArm.rotation.x;
    this.player.rightArm.rotation.x = -2.8;
    setTimeout(() => { if (this.player) this.player.rightArm.rotation.x = origArmRot; }, 2500);
    // find targets
    const liftTargets = [];
    if (this.enemies) {
      for (const e of this.enemies.enemies) {
        if (!e.alive) continue;
        if (e.mesh.position.distanceTo(playerPos) < range) liftTargets.push(e);
      }
    }
    // break traps
    if (this.traps) {
      for (const trap of this.traps.traps) {
        if (!trap.active) continue;
        const d = trap.mesh ? trap.mesh.position.distanceTo(playerPos) : Infinity;
        if (d < range) trap.active = false;
      }
    }
    // golden light on each target
    const glowMat = new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0xffaa00, emissiveIntensity: 0.8, transparent: true, opacity: 0.6, flatShading: true });
    const glows = [];
    for (const e of liftTargets) {
      const glow = new THREE.Mesh(new THREE.BoxGeometry(1, 8, 1), glowMat.clone());
      glow.position.y = 4;
      e.mesh.add(glow);
      glows.push({ mesh: glow, target: e });
    }
    // golden ring visual
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffcc33, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 2, 16), ringMat);
    ring.position.set(playerPos.x, 0.2, playerPos.z);
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    let jTime = 0;
    let slammed = false;
    const animJ = () => {
      jTime += 0.016;
      const scale = 1 + jTime * range * 0.5;
      ring.scale.set(scale, scale, 1);
      ringMat.opacity = Math.max(0, 0.7 * (1 - jTime));
      // lift enemies up with lerp
      if (jTime < 2) {
        for (const e of liftTargets) {
          if (e.alive) e.mesh.position.y += (4 - e.mesh.position.y) * 2 * 0.016;
        }
        // fade glow columns
        for (const g of glows) {
          if (g.mesh.material.transparent) g.mesh.material.opacity = 0.6;
        }
      }
      // slam at 2s
      if (jTime >= 2 && !slammed) {
        slammed = true;
        for (const e of liftTargets) {
          if (e.alive) { e.takeDamage(damage); e.mesh.position.y = 0; }
        }
        // boss damage
        if (this.boss && this.boss.alive && this.boss.mesh && this.boss.mesh.position.distanceTo(playerPos) < range) {
          this.boss.takeDamage(damage);
        }
        // remove glow columns
        for (const g of glows) { if (g.target.mesh) g.target.mesh.remove(g.mesh); }
      }
      if (jTime < 3) requestAnimationFrame(animJ);
      else {
        this.scene.remove(ring);
        for (const e of liftTargets) { if (e.mesh) e.mesh.position.y = 0; }
        for (const g of glows) { if (g.target.mesh) g.target.mesh.remove(g.mesh); }
      }
    };
    animJ();
  }

  _tryHorusConstellation() {
    if (!this.player.tryConstellation()) return;
    const playerPos = this.player.mesh.position.clone();
    const range = CONFIG.HORUS_CONSTELLATION_RANGE;
    const maxMarks = CONFIG.HORUS_CONSTELLATION_MARKS;
    const pulseDmg = CONFIG.HORUS_CONSTELLATION_PULSE_DMG;
    const undeadBonus = 1 + CONFIG.HORUS_CONSTELLATION_UNDEAD_BONUS;
    // find nearest enemies
    const allEnemies = this.enemies ? this.enemies.enemies.filter(e => e.alive) : [];
    const candidates = [];
    for (const e of allEnemies) {
      const d = e.mesh.position.distanceTo(playerPos);
      if (d < range) candidates.push({ target: e, dist: d });
    }
    candidates.sort((a, b) => a.dist - b.dist);
    const marks = candidates.slice(0, maxMarks);
    if (marks.length === 0) { this.player.constellationCooldown = 0; return; }
    const markedCount = marks.length;
    // star mark visuals on each target
    const starMat = new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0xffaa00, emissiveIntensity: 0.8, flatShading: true });
    for (const m of marks) {
      const star = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), starMat.clone());
      star.position.y = 2.5;
      m.target.mesh.add(star);
      m.star = star;
      m.pulsesDone = 0;
      m.transferred = false;
    }
    // time slow for 0.5s
    this._timeScale = 0.1;
    setTimeout(() => { this._timeScale = 1.0; }, 500);
    // player untargetable
    this.player.iFrames = 8;
    // sequential dash to each marked target, with 4 pulses per target
    let markIdx = 0;
    let phase = 'dash'; // 'dash' | 'pulse'
    let dashTime = 0;
    let pulseIdx = 0;
    let pulseTimer = 0;
    const pulseDuration = 0.5; // 2s / 4 pulses = 0.5s each
    const game = this;

    const animConstellation = () => {
      const dt = 0.016;
      if (markIdx >= marks.length) {
        // all done — restore
        game.player.iFrames = 0;
        for (const m of marks) { if (m.star && m.target.mesh) m.target.mesh.remove(m.star); }
        // dash speed bonus if 4 targets marked
        if (markedCount >= 4) {
          game.player.speedMult = 1.5;
          game.player._speedTimer = 3;
        }
        return;
      }
      const m = marks[markIdx];
      // if target died, try to transfer mark
      if (!m.target.alive && !m.transferred) {
        m.transferred = true;
        // find nearest alive enemy to transfer to
        let nearest = null; let nearDist = Infinity;
        for (const e of (game.enemies ? game.enemies.enemies : [])) {
          if (!e.alive) continue;
          // skip already-marked targets
          if (marks.some(mm => mm.target === e)) continue;
          const d = e.mesh.position.distanceTo(game.player.mesh.position);
          if (d < nearDist) { nearDist = d; nearest = e; }
        }
        if (nearest) {
          if (m.star && m.target.mesh) m.target.mesh.remove(m.star);
          m.target = nearest;
          const newStar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), starMat.clone());
          newStar.position.y = 2.5;
          nearest.mesh.add(newStar);
          m.star = newStar;
          phase = 'dash'; dashTime = 0;
        } else {
          // no valid transfer target — skip
          if (m.star && m.target.mesh) m.target.mesh.remove(m.star);
          markIdx++; phase = 'dash'; dashTime = 0;
          requestAnimationFrame(animConstellation);
          return;
        }
      }
      if (!m.target.alive) {
        if (m.star && m.target.mesh) m.target.mesh.remove(m.star);
        markIdx++; phase = 'dash'; dashTime = 0;
        requestAnimationFrame(animConstellation);
        return;
      }

      if (phase === 'dash') {
        dashTime += dt;
        const targetPos = m.target.mesh.position;
        game.player.mesh.position.x += (targetPos.x - game.player.mesh.position.x) * 12 * dt;
        game.player.mesh.position.z += (targetPos.z - game.player.mesh.position.z) * 12 * dt;
        if (dashTime > 0.3 || game.player.mesh.position.distanceTo(targetPos) < 1) {
          phase = 'pulse';
          pulseIdx = 0;
          pulseTimer = 0;
        }
      } else if (phase === 'pulse') {
        pulseTimer += dt;
        if (pulseTimer >= pulseDuration && pulseIdx < 4) {
          pulseTimer = 0;
          const dmg = pulseDmg[pulseIdx] * undeadBonus;
          m.target.takeDamage(dmg);
          m.pulsesDone++;
          // star pulse visual — flash scale
          if (m.star) {
            const origScale = m.star.scale.x;
            m.star.scale.set(2, 2, 2);
            setTimeout(() => { if (m.star) m.star.scale.set(origScale, origScale, origScale); }, 100);
          }
          pulseIdx++;
          // final pulse — small AoE explosion around target
          if (pulseIdx >= 4) {
            const pos = m.target.mesh.position;
            // AoE damage nearby enemies
            for (const e of (game.enemies ? game.enemies.enemies : [])) {
              if (!e.alive || e === m.target) continue;
              if (e.mesh.position.distanceTo(pos) < 4) e.takeDamage(pulseDmg[3] * 0.5);
            }
            if (game.boss && game.boss.alive && game.boss.mesh && game.boss.mesh.position.distanceTo(pos) < 4) {
              game.boss.takeDamage(pulseDmg[3] * 0.5);
            }
            // AoE ring visual
            const aoeMat = new THREE.MeshBasicMaterial({ color: 0xffcc33, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
            const aoeRing = new THREE.Mesh(new THREE.RingGeometry(0.3, 1.5, 12), aoeMat);
            aoeRing.position.set(pos.x, 0.2, pos.z);
            aoeRing.rotation.x = -Math.PI / 2;
            game.scene.add(aoeRing);
            let aoeTime = 0;
            const fadeAoe = () => {
              aoeTime += 0.016;
              const s = 1 + aoeTime * 8;
              aoeRing.scale.set(s, s, 1);
              aoeMat.opacity = Math.max(0, 0.6 * (1 - aoeTime * 3));
              if (aoeTime < 0.4) requestAnimationFrame(fadeAoe);
              else game.scene.remove(aoeRing);
            };
            fadeAoe();
            // remove star, move to next
            if (m.star && m.target.mesh) m.target.mesh.remove(m.star);
            markIdx++; phase = 'dash'; dashTime = 0;
          }
        }
      }
      requestAnimationFrame(animConstellation);
    };
    // start after a short delay (time slow visual moment)
    setTimeout(() => requestAnimationFrame(animConstellation), 500);
  }

  _updateSethAbilityHUD() {
    if (!this.player || !this.player.hasSethName) {
      this._sethAbilitiesEl.style.display = 'none';
      return;
    }
    this._sethAbilitiesEl.style.display = 'flex';
    if (this.player.meteorCooldown > 0) {
      this._sethMeteorPip.textContent = `1 Meteor (${Math.ceil(this.player.meteorCooldown)}s)`;
      this._sethMeteorPip.classList.add('on-cooldown');
    } else { this._sethMeteorPip.textContent = '1 Meteor'; this._sethMeteorPip.classList.remove('on-cooldown'); }
    if (this.player.crownActive) {
      this._sethCrownPip.textContent = `2 Crown (${Math.ceil(this.player.crownTimer)}s)`;
      this._sethCrownPip.classList.remove('on-cooldown');
    } else if (this.player.crownCooldown > 0) {
      this._sethCrownPip.textContent = `2 Crown (${Math.ceil(this.player.crownCooldown)}s)`;
      this._sethCrownPip.classList.add('on-cooldown');
    } else { this._sethCrownPip.textContent = '2 Crown'; this._sethCrownPip.classList.remove('on-cooldown'); }
    if (this.player.sandCataCooldown > 0) {
      this._sethCataPip.textContent = `3 Cataclysm (${Math.ceil(this.player.sandCataCooldown)}s)`;
      this._sethCataPip.classList.add('on-cooldown');
    } else { this._sethCataPip.textContent = '3 Cataclysm'; this._sethCataPip.classList.remove('on-cooldown'); }
  }

  _updateHorusAbilityHUD() {
    if (!this.player || !this.player.hasHorusName) {
      this._horusAbilitiesEl.style.display = 'none';
      return;
    }
    this._horusAbilitiesEl.style.display = 'flex';
    if (this.player.eclipseCooldown > 0) {
      this._horusEclipsePip.textContent = `1 Eclipse (${Math.ceil(this.player.eclipseCooldown)}s)`;
      this._horusEclipsePip.classList.add('on-cooldown');
    } else { this._horusEclipsePip.textContent = '1 Eclipse'; this._horusEclipsePip.classList.remove('on-cooldown'); }
    if (this.player.judgmentCooldown > 0) {
      this._horusJudgmentPip.textContent = `2 Judgment (${Math.ceil(this.player.judgmentCooldown)}s)`;
      this._horusJudgmentPip.classList.add('on-cooldown');
    } else { this._horusJudgmentPip.textContent = '2 Judgment'; this._horusJudgmentPip.classList.remove('on-cooldown'); }
    if (this.player.constellationCooldown > 0) {
      this._horusConstellationPip.textContent = `3 Constellation (${Math.ceil(this.player.constellationCooldown)}s)`;
      this._horusConstellationPip.classList.add('on-cooldown');
    } else { this._horusConstellationPip.textContent = '3 Constellation'; this._horusConstellationPip.classList.remove('on-cooldown'); }
  }

  /* ── Test Mode ── */

  _buildTestPanel() {
    const list = document.getElementById('weapon-list');
    list.innerHTML = '';
    for (const [key, wep] of Object.entries(CONFIG.WEAPONS)) {
      const btn = document.createElement('button');
      btn.className = 'weapon-btn';
      btn.dataset.key = key;
      btn.innerHTML = `<span>${wep.name}</span><span class="weapon-stats">DMG ${wep.damage} &bull; SPD ${wep.speed} &bull; RNG ${wep.range}</span>`;
      btn.addEventListener('click', () => {
        if (!this.player) return;
        this.player.equipWeapon(key);
        this._updateTestButtons();
      });
      list.appendChild(btn);
    }

    // dungeon level section
    const levelHeader = document.createElement('div');
    levelHeader.style.cssText = 'margin-top:12px;font-size:0.85rem;color:#44ff44;border-top:1px solid #44ff4444;padding-top:8px;';
    levelHeader.textContent = 'DUNGEON LEVEL';
    list.appendChild(levelHeader);
    const levelNames = { 1: 'Pyramid 1 — Mummy', 2: 'Pyramid 2 — Sarcophagus', 3: 'Pyramid 3 — Pharaoh', 4: 'Pyramid 4 — Broken Pharaoh', 5: 'Meidum Pyramid — Sobek', 10: 'Step Pyramid — Anubis', 15: 'Bent Pyramid — Selket', 20: 'Split Pyramid — Seth/Horus' };
    for (const lvl of [1, 2, 3, 4, 5, 10, 15, 20]) {
      const btn = document.createElement('button');
      btn.className = 'weapon-btn level-btn';
      btn.dataset.level = lvl;
      btn.innerHTML = `<span>${levelNames[lvl]}</span><span class="weapon-stats">Level ${lvl}</span>`;
      btn.addEventListener('click', () => {
        if (!this.player) return;
        const money = this.player.money;
        const weaponKey = this.player.weaponKey;
        const armorKey = this.player.armorKey;
        const hadSobek = this.player.hasSobekName;
        const hadAnubis = this.player.hasAnubisName;
        const hadSelket = this.player.hasSelketName;
        const hadSeth = this.player.hasSethName;
        const hadHorus = this.player.hasHorusName;
        this._testPanelOpen = false;
        this._testPanel.style.display = 'none';
        this.startGame('solo', lvl);
        this.testMode = true;
        this._testIndicator.style.display = 'block';
        this.player.money = money;
        if (weaponKey !== CONFIG.STARTER_WEAPON) this.player.equipWeapon(weaponKey);
        if (armorKey !== CONFIG.STARTER_ARMOR) this.player.equipArmor(armorKey);
        if (hadSobek) this.player.grantSobekName();
        if (hadAnubis) this.player.grantAnubisName();
        if (hadSelket) this.player.grantSelketName();
        if (hadSeth) this.player.grantSethName();
        if (hadHorus) this.player.grantHorusName();
        // reveal full map
        for (const row of this.dungeon.grid) {
          for (const room of row) { if (room) room.explored = true; }
        }
        this.player.health = this.player.maxHp;
      });
      list.appendChild(btn);
    }

    // village section
    const villageHeader = document.createElement('div');
    villageHeader.style.cssText = 'margin-top:12px;font-size:0.85rem;color:#44ff44;border-top:1px solid #44ff4444;padding-top:8px;';
    villageHeader.textContent = 'VILLAGES';
    list.appendChild(villageHeader);
    const villageNames = { 1: 'Village 1', 2: 'Village 2', 3: 'Village 3', 4: 'Village 4 (Meidum)', 5: 'Village 5 (Sobek)', 9: 'Village 9 (Step Pyramid)', 15: 'Village 15 (Bent Pyramid)', 19: 'Village 19 (Split Pyramid)' };
    for (const vLvl of [1, 2, 3, 4, 5, 9, 15, 19]) {
      const btn = document.createElement('button');
      btn.className = 'weapon-btn village-btn';
      btn.dataset.village = vLvl;
      btn.innerHTML = `<span>${villageNames[vLvl]}</span><span class="weapon-stats">Village ${vLvl}</span>`;
      btn.addEventListener('click', () => {
        if (!this.player) return;
        this._teleportToVillage(vLvl);
      });
      list.appendChild(btn);
    }

    // armor section
    const armorHeader = document.createElement('div');
    armorHeader.style.cssText = 'margin-top:12px;font-size:0.85rem;color:#44ff44;border-top:1px solid #44ff4444;padding-top:8px;';
    armorHeader.textContent = 'ARMOR';
    list.appendChild(armorHeader);
    for (const [key, arm] of Object.entries(CONFIG.ARMORS)) {
      const btn = document.createElement('button');
      btn.className = 'weapon-btn armor-btn';
      btn.dataset.armorKey = key;
      btn.innerHTML = `<span>${arm.name}</span><span class="weapon-stats">DEF ${arm.defense}</span>`;
      btn.addEventListener('click', () => {
        if (!this.player) return;
        this.player.equipArmor(key);
        this._updateTestButtons();
      });
      list.appendChild(btn);
    }

    // secret names section
    const namesHeader = document.createElement('div');
    namesHeader.style.cssText = 'margin-top:12px;font-size:0.85rem;color:#44ff44;border-top:1px solid #44ff4444;padding-top:8px;';
    namesHeader.textContent = 'SECRET NAMES';
    list.appendChild(namesHeader);
    const names = [
      { key: 'sobek', label: 'Sobek', desc: 'Z Mount / X Summon', color: '#44ff88' },
      { key: 'anubis', label: 'Anubis', desc: 'C Earthquake / V Scream', color: '#ddaa33' },
      { key: 'selket', label: 'Selket', desc: 'T Tail Beam / B Pincer Slam', color: '#ff8833' },
      { key: 'seth', label: 'Seth', desc: '1 Meteor / 2 Crown / 3 Cataclysm', color: '#cc3322' },
      { key: 'horus', label: 'Horus', desc: '1 Eclipse / 2 Judgment / 3 Constellation', color: '#ddaa33' },
    ];
    for (const n of names) {
      const btn = document.createElement('button');
      btn.className = 'weapon-btn name-btn';
      btn.dataset.nameKey = n.key;
      btn.innerHTML = `<span style="color:${n.color}">${n.label}</span><span class="weapon-stats">${n.desc}</span>`;
      btn.addEventListener('click', () => {
        if (!this.player) return;
        if (n.key === 'sobek') {
          this.player.hasSobekName = !this.player.hasSobekName;
          if (this.player.hasSobekName) this.player.grantSobekName();
        } else if (n.key === 'anubis') {
          this.player.hasAnubisName = !this.player.hasAnubisName;
          if (this.player.hasAnubisName) this.player.grantAnubisName();
        } else if (n.key === 'selket') {
          this.player.hasSelketName = !this.player.hasSelketName;
          if (this.player.hasSelketName) this.player.grantSelketName();
        } else if (n.key === 'seth') {
          this.player.hasSethName = !this.player.hasSethName;
          if (this.player.hasSethName) this.player.grantSethName();
        } else if (n.key === 'horus') {
          this.player.hasHorusName = !this.player.hasHorusName;
          if (this.player.hasHorusName) this.player.grantHorusName();
        }
        this._updateTestButtons();
      });
      list.appendChild(btn);
    }
  }

  _updateTestButtons() {
    const btns = document.querySelectorAll('.weapon-btn');
    btns.forEach(btn => {
      btn.classList.toggle('equipped', btn.dataset.key === this.player?.weaponKey);
    });
    const armorBtns = document.querySelectorAll('.armor-btn');
    armorBtns.forEach(btn => {
      btn.classList.toggle('equipped', btn.dataset.armorKey === this.player?.armorKey);
    });
    const levelBtns = document.querySelectorAll('.level-btn');
    levelBtns.forEach(btn => {
      btn.classList.toggle('equipped', parseInt(btn.dataset.level) === this.dungeonLevel && this.state !== 'village');
    });
    const villageBtns = document.querySelectorAll('.village-btn');
    villageBtns.forEach(btn => {
      btn.classList.toggle('equipped', parseInt(btn.dataset.village) === this.dungeonLevel && this.state === 'village');
    });
    const nameBtns = document.querySelectorAll('.name-btn');
    nameBtns.forEach(btn => {
      const k = btn.dataset.nameKey;
      const has = this.player && (
        (k === 'sobek' && this.player.hasSobekName) ||
        (k === 'anubis' && this.player.hasAnubisName) ||
        (k === 'selket' && this.player.hasSelketName) ||
        (k === 'seth' && this.player.hasSethName) ||
        (k === 'horus' && this.player.hasHorusName)
      );
      btn.classList.toggle('equipped', !!has);
    });
  }

  _toggleTestPanel() {
    if (this.state !== 'playing') return;

    if (!this._testPanelOpen) {
      // open panel — enable test mode
      this.testMode = true;
      this._testPanelOpen = true;
      this._testPanel.style.display = 'block';
      this._testIndicator.style.display = 'block';
      this._updateTestButtons();

      // reveal full map
      if (this.dungeon) {
        for (const row of this.dungeon.grid) {
          for (const room of row) {
            if (room) room.explored = true;
          }
        }
      }

      // heal to full
      if (this.player) {
        this.player.health = this.player.maxHp;
      }
    } else {
      // close panel (test mode stays on)
      this._testPanelOpen = false;
      this._testPanel.style.display = 'none';
    }
  }
}
