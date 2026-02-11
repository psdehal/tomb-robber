import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { OrbitCamera } from './Camera.js';
import { Player } from './Player.js';
import { Dungeon } from './Dungeon.js';
import { EnemyManager, Enemy } from './Enemies.js';
import { TrapManager } from './Traps.js';
import { LootManager } from './Loot.js';
import { MummyBoss, SarcophagusBoss, PharaohBoss, BrokenPharaohBoss, CrocodileEnemy, SobekBoss, AnubisBoss } from './Boss.js';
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
      }
    });

    window.addEventListener('keyup', (e) => {
      this.input.keys[e.code] = false;
      if (e.code === 'KeyZ' && this.player) this.player.releaseMount();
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

    // enemies
    this.enemies = new EnemyManager(this.scene, this.dungeonLevel);

    // traps
    this.traps = new TrapManager(this.scene);

    // loot
    this.loot = new LootManager(this.scene);

    // boss — anubis for 10+, sobek for 5-9, broken pharaoh for 4, pharaoh for 3, sarcophagus for 2, mummy for 1
    this._sobekCrocs = [];
    if (this.dungeonLevel >= 10) {
      this.boss = new AnubisBoss(this.scene, this.dungeon.bossPos);
      this.boss.onSummon = (pos) => {
        this._spawnSummonedSkeleton(pos);
      };
    } else if (this.dungeonLevel >= 5) {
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
    } else {
      this.boss = new MummyBoss(this.scene, this.dungeon.bossPos);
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
    this.hud.hide();
    this.minimap.hide();
    document.getElementById('cookie-banner').style.display = 'none';
    this._sobekDialogueEl.style.display = 'none';
    this._sobekPopup.style.display = 'none';
    this._sobekAbilitiesEl.style.display = 'none';
    this._anubisDialogueEl.style.display = 'none';
    this._anubisPopup.style.display = 'none';
    this._anubisAbilitiesEl.style.display = 'none';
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

  /* ── Main loop ── */

  update() {
    if (this.state === 'village') {
      this._updateVillage();
      return;
    }
    if (this.state !== 'playing' && this.state !== 'sobek_victory' && this.state !== 'anubis_victory') {
      this.renderer.render(this.scene, this.orbitCam.camera);
      return;
    }
    // sobek/anubis victory — just render, don't update gameplay
    if (this.state === 'sobek_victory' || this.state === 'anubis_victory') {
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
        const bossCenter = (this.boss instanceof SobekBoss && this.dungeon.sobekRoomCenter)
          ? this.dungeon.sobekRoomCenter
          : this.dungeon.bossPos;
        const activateRange = (this.boss instanceof SobekBoss || this.boss instanceof AnubisBoss)
          ? CONFIG.ROOM_SIZE * 1.5
          : CONFIG.ROOM_SIZE * 0.6;
        const dist = this.player.mesh.position.distanceTo(bossCenter);
        if (dist < activateRange) {
          this.boss.activate();
          this._bossActivated = true;
        }
      }
    }

    // traps
    const trapDmg = this.traps.update(dt, this.player.mesh.position);
    if (trapDmg > 0 && !this.testMode) this.player.takeDamage(trapDmg);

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
      this.player.money += this.boss.gold;
      if (this.boss instanceof AnubisBoss) {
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
        this.player.money += 50;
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
    this.quiz.show((passed) => {
      if (passed) {
        // respawn at entrance, keep money + equipment
        this.player.reset(this.dungeon.entrancePos.clone());
        this.state = 'playing';
        this.clock.getDelta(); // reset delta
      } else {
        // lose everything, new dungeon
        this.state = 'dead';
        this.deathText.textContent = `You lost ${this.player.money} gold, your ${this.player.weapon.name}, and your ${this.player.armor.name}.`;
        this.deathScreen.style.display = 'flex';
        this._cleanup();
      }
    });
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
    if (weaponKey !== CONFIG.STARTER_WEAPON) this.player.equipWeapon(weaponKey);
    if (armorKey !== CONFIG.STARTER_ARMOR) this.player.equipArmor(armorKey);
    if (hadSobek) this.player.grantSobekName();
    if (hadAnubis) this.player.grantAnubisName();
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
    // start new dungeon run — player keeps gold, weapon, armor, sobek abilities
    const money = this.player.money;
    const weaponKey = this.player.weaponKey;
    const armorKey = this.player.armorKey;
    const hadSobek = this.player.hasSobekName;
    const hadAnubis = this.player.hasAnubisName;
    const nextLevel = this.dungeonLevel + 1;
    this.startGame('solo', nextLevel);
    this.player.money = money;
    if (weaponKey !== CONFIG.STARTER_WEAPON) this.player.equipWeapon(weaponKey);
    if (armorKey !== CONFIG.STARTER_ARMOR) this.player.equipArmor(armorKey);
    if (hadSobek) this.player.grantSobekName();
    if (hadAnubis) this.player.grantAnubisName();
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
    const levelNames = { 1: 'Pyramid 1 — Mummy', 2: 'Pyramid 2 — Sarcophagus', 3: 'Pyramid 3 — Pharaoh', 4: 'Pyramid 4 — Broken Pharaoh', 5: 'Meidum Pyramid — Sobek', 10: 'Step Pyramid — Anubis' };
    for (const lvl of [1, 2, 3, 4, 5, 10]) {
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
    const villageNames = { 1: 'Village 1', 2: 'Village 2', 3: 'Village 3', 4: 'Village 4 (Meidum)', 5: 'Village 5 (Sobek)', 9: 'Village 9 (Step Pyramid)' };
    for (const vLvl of [1, 2, 3, 4, 5, 9]) {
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
