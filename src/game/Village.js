import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { pixelMat } from './PixelTextures.js';

export class Village {
  constructor(scene, dungeonLevel) {
    this.scene = scene;
    this.dungeonLevel = dungeonLevel || 1;
    this.group = new THREE.Group();
    this.shopZones = []; // { position, radius, shopKey }
    this.portalZone = null; // { position, radius }
    this.wallBoxes = []; // collision boxes
    scene.add(this.group);
    this._build();
  }

  _build() {
    const M = (c) => pixelMat(c, 'wood');

    // ── GROUND — large cobblestone plaza ──
    const groundMat = M(0x888877);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), M(0x998866));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, 0);
    this.group.add(ground);

    // cobblestone pattern — scattered dark stone patches
    for (let i = 0; i < 200; i++) {
      const sx = (Math.random() - 0.5) * 100;
      const sz = (Math.random() - 0.5) * 100;
      const stone = new THREE.Mesh(
        new THREE.BoxGeometry(0.8 + Math.random() * 0.8, 0.05, 0.8 + Math.random() * 0.8),
        M(Math.random() > 0.5 ? 0x776655 : 0x887766)
      );
      stone.position.set(sx, 0.025, sz);
      this.group.add(stone);
    }

    // ── LIGHTING — outdoor feel ──
    const sunLight = new THREE.DirectionalLight(0xffeedd, 0.8);
    sunLight.position.set(10, 20, 10);
    this.group.add(sunLight);
    const ambLight = new THREE.AmbientLight(0x887766, 0.7);
    this.group.add(ambLight);

    // ── LITTLE SEIZURES POISON SHOP ──
    this._buildPoisonShop(-8, -6);
    this.shopZones.push({ position: new THREE.Vector3(-8, 0, -8), radius: 2.5, shopKey: 'poison_shop' });

    // ── DESERT PROVISIONS (food stall) ──
    this._buildFoodStall(8, -6);
    this.shopZones.push({ position: new THREE.Vector3(8, 0, -3.5), radius: 2.5, shopKey: 'food_stall' });

    // ── CRYSTAL FORGE (armor shop) ──
    this._buildArmorShop(0, 8);
    this.shopZones.push({ position: new THREE.Vector3(0, 0, 8), radius: 3.0, shopKey: 'armor_shop' });

    // ── ONYX SANCTUM (appears from dungeon 2+) ──
    if (this.dungeonLevel >= 2) {
      this._buildOnyxShop(14, 2);
      this.shopZones.push({ position: new THREE.Vector3(14, 0, 2), radius: 3.0, shopKey: 'onyx_shop' });
    }

    // ── DUNGEON PORTAL — enter next dungeon ──
    if (this.dungeonLevel >= 19) {
      this._buildSplitPyramid(0, -35);
      this.portalZone = { position: new THREE.Vector3(0, 0, -22), radius: 4.5 };
    } else if (this.dungeonLevel >= 15) {
      this._buildBentPyramid(0, -35);
      this.portalZone = { position: new THREE.Vector3(0, 0, -22), radius: 4.5 };
    } else if (this.dungeonLevel >= 9) {
      this._buildStepPyramid(0, -35);
      this.portalZone = { position: new THREE.Vector3(0, 0, -22), radius: 4.5 };
    } else if (this.dungeonLevel >= 4) {
      this._buildMeidumPyramid(0, -30);
      this.portalZone = { position: new THREE.Vector3(0, 0, -20), radius: 4.0 };
    } else {
      this._buildPortal(0, -18);
      this.portalZone = { position: new THREE.Vector3(0, 0, -14), radius: 3.0 };
    }

    // ── DECORATIONS ──
    // well in center of plaza
    this._buildWell(0, 2);

    // some crates and barrels scattered around
    this._buildCrate(4, 3);
    this._buildCrate(-5, 4);
    this._buildBarrel(6, 1);
    this._buildBarrel(-3, 5);
    this._buildBarrel(-4, 5.5);

    // torch posts
    this._buildTorch(-3, -4);
    this._buildTorch(3, -4);
    this._buildTorch(-12, 0);
    this._buildTorch(12, 0);

    // ── STONE PATHWAYS ──
    this._buildPaths();

    // ── PALM TREES ──
    const palmPositions = [
      [-18, 5], [18, 5], [-15, -3], [15, -3], [-20, 12], [20, 12],
      [-10, 15], [10, 15], [-22, -10], [22, -10], [14, -14], [-14, -14],
    ];
    for (const [px, pz] of palmPositions) {
      this._buildPalm(px, pz);
    }

    // ── TRAINING GROUND ──
    this._buildTrainingGround(20, 2);

    // ── OASIS POOL ──
    this._buildOasis(-20, 10);

    // ── CAMPFIRE WITH LOG SEATS ──
    this._buildCampfire(-8, 12);

    // ── GUARD TOWER ──
    this._buildGuardTower(22, -14);

    // ── MERCHANT CARPET DISPLAY ──
    this._buildCarpetStall(-18, -3);

    // ── STONE MONUMENT / SPHINX ──
    this._buildSphinx(0, 18);

    // ── MORE BARRELS ──
    const extraBarrels = [
      [12, 8], [-12, 8], [16, -8], [-16, -8],
      [8, 14], [-8, 14], [20, 6], [-20, 6],
    ];
    for (const [bx, bz] of extraBarrels) {
      this._buildBarrel(bx, bz);
    }

    // ── MORE CRATES ──
    const extraCrates = [
      [10, 10], [-10, 10], [15, 5], [-15, 5], [18, -6], [-18, 6],
    ];
    for (const [cx, cz] of extraCrates) {
      this._buildCrate(cx, cz);
    }

    // ── MORE TORCHES ──
    const extraTorches = [
      [-8, 0], [8, 0], [0, -8], [0, 8],
      [-15, 8], [15, 8], [-15, -8], [15, -8],
      [-22, 0], [22, 0], [0, 16], [0, -12],
    ];
    for (const [tx, tz] of extraTorches) {
      this._buildTorch(tx, tz);
    }

    // ── SMALL WELLS ──
    this._buildSmallWell(12, -2);
    this._buildSmallWell(-12, -2);

    // ── HOUSES / HUTS ──
    this._buildHut(-16, 12, 0);
    this._buildHut(16, 12, Math.PI);
    this._buildHut(-22, 2, Math.PI / 2);
    this._buildHut(22, 2, -Math.PI / 2);

    // ── MARKET STALLS ──
    this._buildMarketStalls(-12, -12);
    // ── GARDEN ──
    this._buildGarden(14, 10);
    // ── FOUNTAIN ──
    this._buildFountain(-6, 4);
    // ── STABLE AREA ──
    this._buildStableArea(18, -8);
    // ── ARCHWAYS ──
    this._buildArchway(-6, 0, 0);
    this._buildArchway(6, 0, 0);
    // ── NOTICE BOARD ──
    this._buildNoticeBoard(4, -4);

    // ── SCATTERED DESERT DETAILS ──
    const cactiPositions = [[-25, 8], [25, -5], [-24, -14], [26, 14], [-28, 0], [28, 8], [-20, -18], [24, 18], [-26, 16], [30, -12]];
    for (const [cx, cz] of cactiPositions) {
      const cactusH = 1.0 + Math.random() * 1.0;
      const cactusTrunk = new THREE.Mesh(new THREE.BoxGeometry(0.3, cactusH, 0.3), M(0x337733));
      cactusTrunk.position.set(cx, cactusH / 2, cz);
      this.group.add(cactusTrunk);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.2), M(0x338833));
      armL.position.set(cx - 0.3, cactusH * 0.6, cz);
      this.group.add(armL);
      const armLUp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.2), M(0x338833));
      armLUp.position.set(cx - 0.5, cactusH * 0.6 + 0.3, cz);
      this.group.add(armLUp);
      if (Math.random() > 0.4) {
        const armR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.2), M(0x338833));
        armR.position.set(cx + 0.25, cactusH * 0.45, cz);
        this.group.add(armR);
        const armRUp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 0.2), M(0x338833));
        armRUp.position.set(cx + 0.4, cactusH * 0.45 + 0.25, cz);
        this.group.add(armRUp);
      }
      this.wallBoxes.push({ minX: cx - 0.2, maxX: cx + 0.2, minZ: cz - 0.2, maxZ: cz + 0.2 });
    }
    const shrubPositions = [[-30, 5], [30, 3], [-28, -8], [27, -15], [-32, 12], [32, 10], [-25, -20], [22, 20]];
    for (const [sx, sz] of shrubPositions) {
      for (let si = 0; si < 3 + Math.floor(Math.random() * 3); si++) {
        const shrub = new THREE.Mesh(new THREE.BoxGeometry(0.3 + Math.random() * 0.3, 0.2 + Math.random() * 0.2, 0.3 + Math.random() * 0.3), M(0x445533));
        shrub.position.set(sx + (Math.random() - 0.5) * 0.8, 0.15, sz + (Math.random() - 0.5) * 0.8);
        this.group.add(shrub);
      }
    }
    const dunePositions = [[-35, -10], [35, 5], [-33, 18], [34, -18], [-30, -22], [30, 22]];
    for (const [dx, dz] of dunePositions) {
      const dune = new THREE.Mesh(new THREE.BoxGeometry(4 + Math.random() * 3, 0.4 + Math.random() * 0.3, 3 + Math.random() * 2), M(0xbbaa77));
      dune.position.set(dx, 0.2, dz);
      this.group.add(dune);
    }
    const potteryPositions = [[-10, 5], [12, -10], [-15, -6], [8, 12], [18, 4]];
    for (const [px, pz] of potteryPositions) {
      for (let pi = 0; pi < 2 + Math.floor(Math.random() * 2); pi++) {
        const shard = new THREE.Mesh(new THREE.BoxGeometry(0.15 + Math.random() * 0.15, 0.1 + Math.random() * 0.1, 0.15 + Math.random() * 0.15), M(0xbb6633));
        shard.position.set(px + (Math.random() - 0.5) * 0.6, 0.06, pz + (Math.random() - 0.5) * 0.6);
        shard.rotation.y = Math.random() * Math.PI;
        shard.rotation.z = (Math.random() - 0.5) * 0.4;
        this.group.add(shard);
      }
    }
    const rockPositions = [[-32, -3], [33, -8], [-27, 20]];
    for (const [rx, rz] of rockPositions) {
      const rock1 = new THREE.Mesh(new THREE.BoxGeometry(1.5 + Math.random(), 1.0 + Math.random() * 0.5, 1.2 + Math.random()), M(0x777766));
      rock1.position.set(rx, 0.5, rz);
      this.group.add(rock1);
      const rock2 = new THREE.Mesh(new THREE.BoxGeometry(1.0 + Math.random() * 0.5, 0.7 + Math.random() * 0.3, 0.8 + Math.random() * 0.5), M(0x665544));
      rock2.position.set(rx + 0.2, 1.3, rz - 0.1);
      this.group.add(rock2);
      const rock3 = new THREE.Mesh(new THREE.BoxGeometry(0.5 + Math.random() * 0.3, 0.4, 0.5 + Math.random() * 0.3), M(0x887766));
      rock3.position.set(rx - 0.1, 1.9, rz + 0.1);
      this.group.add(rock3);
      this.wallBoxes.push({ minX: rx - 1.2, maxX: rx + 1.2, minZ: rz - 1.0, maxZ: rz + 1.0 });
    }

    // boundary walls (so player can't wander off)
    this._buildBoundary();
  }

  _buildPoisonShop(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const stone     = M(0xbbbbaa);
    const stoneDk   = M(0x999988);
    const wood      = M(0x664433);
    const woodDk    = M(0x553322);
    const woodLt    = M(0x886644);
    const signRed   = M(0xaa2222);
    const signTxt   = M(0xddcc88); // gold-ish text color
    const purple    = M(0x443355);
    const green     = M(0x335533);

    // ── MAIN BUILDING — stone walls ──
    // back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 0.6), stone);
    backWall.position.set(x, 2.5, z - 4);
    this.group.add(backWall);
    this.wallBoxes.push({ minX: x-4, maxX: x+4, minZ: z-4.3, maxZ: z-3.7 });

    // left wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 5), stone);
    leftWall.position.set(x - 4, 2.5, z - 1.5);
    this.group.add(leftWall);
    this.wallBoxes.push({ minX: x-4.3, maxX: x-3.7, minZ: z-4, maxZ: z+1 });

    // right wall
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 5), stone);
    rightWall.position.set(x + 4, 2.5, z - 1.5);
    this.group.add(rightWall);
    this.wallBoxes.push({ minX: x+3.7, maxX: x+4.3, minZ: z-4, maxZ: z+1 });

    // front wall (with door gap in center)
    const frontL = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5, 0.6), stone);
    frontL.position.set(x - 2.7, 2.5, z + 1);
    this.group.add(frontL);
    this.wallBoxes.push({ minX: x-4, maxX: x-1.45, minZ: z+0.7, maxZ: z+1.3 });

    const frontR = new THREE.Mesh(new THREE.BoxGeometry(2.5, 5, 0.6), stone);
    frontR.position.set(x + 2.7, 2.5, z + 1);
    this.group.add(frontR);
    this.wallBoxes.push({ minX: x+1.45, maxX: x+4, minZ: z+0.7, maxZ: z+1.3 });

    // above door
    const aboveDoor = new THREE.Mesh(new THREE.BoxGeometry(3, 1.8, 0.6), stone);
    aboveDoor.position.set(x, 4.1, z + 1);
    this.group.add(aboveDoor);

    // stone block accents on corners
    for (let i = 0; i < 5; i++) {
      for (const sx of [-1, 1]) {
        const block = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.1), stoneDk);
        block.position.set(x + sx * 4.05, 0.5 + i * 1.1, z + 1.35);
        this.group.add(block);
      }
    }

    // ── ROOF ──
    const roof = new THREE.Mesh(new THREE.BoxGeometry(9, 0.4, 6), woodDk);
    roof.position.set(x, 5.2, z - 1.5);
    this.group.add(roof);
    // roof overhang at front
    const overhang = new THREE.Mesh(new THREE.BoxGeometry(9, 0.3, 1.5), wood);
    overhang.position.set(x, 5.1, z + 0.5);
    this.group.add(overhang);

    // ── WOODEN DOUBLE DOOR — rounded arch shape ──
    // door frame
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.2, 0.3), wood);
    frameL.position.set(x - 1.4, 1.6, z + 1.15);
    this.group.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.25, 3.2, 0.3), wood);
    frameR.position.set(x + 1.4, 1.6, z + 1.15);
    this.group.add(frameR);
    // arch top (stepped boxes)
    const archBlocks = [
      [0, 3.2, 2.55], [-0.4, 3.35, 2.0], [0.4, 3.35, 2.0],
      [-0.8, 3.2, 1.2], [0.8, 3.2, 1.2],
    ];
    for (const [ax, ay, aw] of archBlocks) {
      const arch = new THREE.Mesh(new THREE.BoxGeometry(aw * 0.4, 0.3, 0.3), wood);
      arch.position.set(x + ax, ay, z + 1.15);
      this.group.add(arch);
    }

    // door panels (dark wood)
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.8, 0.15), woodDk);
    doorL.position.set(x - 0.6, 1.4, z + 1.1);
    this.group.add(doorL);
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.8, 0.15), woodDk);
    doorR.position.set(x + 0.6, 1.4, z + 1.1);
    this.group.add(doorR);

    // round windows on doors
    for (const dx of [-0.6, 0.6]) {
      // window frame (dark circle approximated with boxes)
      const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.08), purple);
      winFrame.position.set(x + dx, 2.2, z + 1.2);
      this.group.add(winFrame);
      // cross bars
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.1), wood);
      crossV.position.set(x + dx, 2.2, z + 1.22);
      this.group.add(crossV);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.1), wood);
      crossH.position.set(x + dx, 2.2, z + 1.22);
      this.group.add(crossH);
    }

    // door handles
    const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.08), M(0x444444));
    handleL.position.set(x - 0.15, 1.5, z + 1.2);
    this.group.add(handleL);
    const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.08), M(0x444444));
    handleR.position.set(x + 0.15, 1.5, z + 1.2);
    this.group.add(handleR);

    // ── RED SIGN above door with "Little Seizures" text ──
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512; signCanvas.height = 128;
    const ctx = signCanvas.getContext('2d');
    ctx.fillStyle = '#aa2222';
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#ddcc88';
    ctx.font = 'bold 52px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Little Seizures', 256, 50);
    ctx.font = 'bold 28px serif';
    ctx.fillText('Poison Shop', 256, 98);
    const signTex = new THREE.CanvasTexture(signCanvas);
    const signMat = new THREE.MeshLambertMaterial({ map: signTex, flatShading: true });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.0, 0.2), signMat);
    sign.position.set(x, 4.2, z + 1.5);
    this.group.add(sign);
    // sign bracket
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.4), wood);
    bracket.position.set(x - 2.0, 4.2, z + 1.3);
    this.group.add(bracket);
    const bracket2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.4), wood);
    bracket2.position.set(x + 2.0, 4.2, z + 1.3);
    this.group.add(bracket2);

    // ── DISPLAY WINDOW (left side) with potions ──
    const winSill = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.15, 0.8), woodLt);
    winSill.position.set(x - 2.7, 1.5, z + 1.3);
    this.group.add(winSill);
    // window frame
    const wFrameT = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 0.15), wood);
    wFrameT.position.set(x - 2.7, 2.8, z + 1.35);
    this.group.add(wFrameT);

    // potion bottles on sill
    const potionColors = [0x44aa44, 0x9944cc, 0xcc4444, 0x4488cc, 0xaaaa22];
    for (let i = 0; i < 5; i++) {
      const bottle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.15), M(potionColors[i]));
      bottle.position.set(x - 3.4 + i * 0.38, 1.75, z + 1.3);
      this.group.add(bottle);
      // bottle neck
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.08), M(potionColors[i]));
      neck.position.set(x - 3.4 + i * 0.38, 1.95, z + 1.3);
      this.group.add(neck);
    }

    // skull decoration on window sill
    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.25), M(0xddddcc));
    skull.position.set(x - 1.9, 1.7, z + 1.3);
    this.group.add(skull);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.15), M(0xccccbb));
    jaw.position.set(x - 1.9, 1.55, z + 1.35);
    this.group.add(jaw);
    // eye sockets
    for (const ex of [-0.06, 0.06]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.05), M(0x222222));
      eye.position.set(x - 1.9 + ex, 1.74, z + 1.44);
      this.group.add(eye);
    }

    // ── ARCHED WINDOW on left wall ──
    const archWin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 0.8), purple);
    archWin.position.set(x - 4.1, 3.0, z - 1.5);
    this.group.add(archWin);
    const archWinTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.6), purple);
    archWinTop.position.set(x - 4.1, 3.7, z - 1.5);
    this.group.add(archWinTop);

    // floor inside
    const shopFloor = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.1, 4.4), M(0x554433));
    shopFloor.position.set(x, 0.05, z - 1.5);
    this.group.add(shopFloor);

    // ── NPC — shady poison seller ──
    const npcX = x;
    const npcZ = z - 2.5;

    // counter/table in front of him
    const npcCounter = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, 0.5), M(0x443322));
    npcCounter.position.set(npcX, 0.4, npcZ + 1.0);
    this.group.add(npcCounter);

    // potion bottles on the counter
    const counterBottleColors = [0x44aa44, 0x9944cc, 0xcc3333];
    for (let i = 0; i < 3; i++) {
      const cBottle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.15), M(counterBottleColors[i]));
      cBottle.position.set(npcX - 0.4 + i * 0.4, 0.95, npcZ + 1.0);
      this.group.add(cBottle);
      const cNeck = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.08), M(counterBottleColors[i]));
      cNeck.position.set(npcX - 0.4 + i * 0.4, 1.15, npcZ + 1.0);
      this.group.add(cNeck);
    }

    // legs — dark pants
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), M(0x222233));
    legL.position.set(npcX - 0.2, 0.4, npcZ);
    this.group.add(legL);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.3), M(0x222233));
    legR.position.set(npcX + 0.2, 0.4, npcZ);
    this.group.add(legR);

    // torso — dark green robe
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.4), M(0x224422));
    torso.position.set(npcX, 1.25, npcZ);
    this.group.add(torso);

    // head — skin color
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), M(0xcc9966));
    head.position.set(npcX, 1.92, npcZ);
    this.group.add(head);

    // hood/cloak — dark, slightly larger over head
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.5), M(0x1a2a1a));
    hood.position.set(npcX, 1.97, npcZ - 0.02);
    hood.rotation.x = 0.15; // angled forward
    this.group.add(hood);

    // eyes — two small dark boxes
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), M(0x111111));
    eyeL.position.set(npcX - 0.1, 1.94, npcZ + 0.23);
    this.group.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.05), M(0x111111));
    eyeR.position.set(npcX + 0.1, 1.94, npcZ + 0.23);
    this.group.add(eyeR);

    // ── SHELVES on back wall with potion bottles ──
    const shelfMat = M(0x553322);
    const shelfRow1 = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.12, 0.5), shelfMat);
    shelfRow1.position.set(x, 2.0, z - 3.6);
    this.group.add(shelfRow1);
    const shelfRow2 = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.12, 0.5), shelfMat);
    shelfRow2.position.set(x, 3.2, z - 3.6);
    this.group.add(shelfRow2);
    // Bottles on shelf row 1
    const shelfBottleColors1 = [0x44aa44, 0x9944cc, 0xcc4444];
    for (let i = 0; i < 3; i++) {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.28, 0.13), M(shelfBottleColors1[i]));
      sb.position.set(x - 2.0 + i * 0.45, 2.26, z - 3.6);
      this.group.add(sb);
      const sbn = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.07), M(shelfBottleColors1[i]));
      sbn.position.set(x - 2.0 + i * 0.45, 2.44, z - 3.6);
      this.group.add(sbn);
    }
    // Bottles on shelf row 2
    const shelfBottleColors2 = [0x4488cc, 0xaaaa22, 0xcc6699];
    for (let i = 0; i < 3; i++) {
      const sb2 = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.28, 0.13), M(shelfBottleColors2[i]));
      sb2.position.set(x + 0.8 + i * 0.45, 3.46, z - 3.6);
      this.group.add(sb2);
      const sbn2 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.07), M(shelfBottleColors2[i]));
      sbn2.position.set(x + 0.8 + i * 0.45, 3.64, z - 3.6);
      this.group.add(sbn2);
    }

    // ── CAULDRON in the corner ──
    const cauldronBase = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.7), M(0x222222));
    cauldronBase.position.set(x + 3.0, 0.25, z - 3.0);
    this.group.add(cauldronBase);
    const cauldronMid = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.8), M(0x1a1a1a));
    cauldronMid.position.set(x + 3.0, 0.65, z - 3.0);
    this.group.add(cauldronMid);
    const cauldronRim = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.85), M(0x333333));
    cauldronRim.position.set(x + 3.0, 0.84, z - 3.0);
    this.group.add(cauldronRim);
    // Green bubbling glow on top
    const bubbleGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.1, 0.6),
      new THREE.MeshLambertMaterial({ color: 0x33ff33, emissive: 0x22cc22, emissiveIntensity: 0.7, flatShading: true })
    );
    bubbleGlow.position.set(x + 3.0, 0.9, z - 3.0);
    this.group.add(bubbleGlow);

    // ── COBWEBS in corners ──
    const cobwebMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, flatShading: true });
    // top-left corner
    const cobweb1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.8), cobwebMat);
    cobweb1.position.set(x - 3.5, 4.8, z - 3.5);
    this.group.add(cobweb1);
    const cobweb1d = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.5), cobwebMat);
    cobweb1d.position.set(x - 3.5, 4.5, z - 3.5);
    this.group.add(cobweb1d);
    // top-right corner
    const cobweb2 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.8), cobwebMat);
    cobweb2.position.set(x + 3.5, 4.8, z - 3.5);
    this.group.add(cobweb2);
    const cobweb2d = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.5), cobwebMat);
    cobweb2d.position.set(x + 3.5, 4.5, z - 3.5);
    this.group.add(cobweb2d);

    // ── HANGING DRIED HERBS from ceiling ──
    const herbPositions = [
      [x - 2.0, z - 2.0], [x - 0.5, z - 2.5], [x + 1.5, z - 1.5], [x + 2.5, z - 2.5],
    ];
    for (const [hx, hz] of herbPositions) {
      // string
      const herbString = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.4, 0.02), M(0x886644));
      herbString.position.set(hx, 4.8, hz);
      this.group.add(herbString);
      // herb bundle
      const herb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, 0.12), M(0x446633));
      herb.position.set(hx, 4.5, hz);
      this.group.add(herb);
      const herb2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.08), M(0x554422));
      herb2.position.set(hx + 0.06, 4.55, hz);
      this.group.add(herb2);
    }

    // ── CANDLE on the counter ──
    const candleBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.08), M(0xeeeecc));
    candleBase.position.set(npcX + 0.7, 0.87, npcZ + 1.0);
    this.group.add(candleBase);
    const candleFlame = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.08, 0.05),
      new THREE.MeshLambertMaterial({ color: 0xffee44, emissive: 0xffcc00, emissiveIntensity: 0.9, flatShading: true })
    );
    candleFlame.position.set(npcX + 0.7, 0.99, npcZ + 1.0);
    this.group.add(candleFlame);

    // ── CRACKED FLOOR TILES ──
    const crackMat = M(0x332211);
    const crack1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.02, 0.04), crackMat);
    crack1.position.set(x - 1.0, 0.11, z - 0.5);
    this.group.add(crack1);
    const crack2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.9), crackMat);
    crack2.position.set(x + 1.5, 0.11, z - 2.0);
    this.group.add(crack2);
    const crack3 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.02, 0.04), crackMat);
    crack3.position.set(x + 0.5, 0.11, z - 1.0);
    crack3.rotation.y = 0.3;
    this.group.add(crack3);

    // ── RAT near corner ──
    const ratGrey = M(0x666666);
    // body
    const ratBody = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.2), ratGrey);
    ratBody.position.set(x - 3.2, 0.14, z - 3.2);
    this.group.add(ratBody);
    // head
    const ratHead = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.08), M(0x777777));
    ratHead.position.set(x - 3.2, 0.15, z - 3.06);
    this.group.add(ratHead);
    // tail
    const ratTail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.2), M(0x999999));
    ratTail.position.set(x - 3.2, 0.12, z - 3.4);
    ratTail.rotation.x = 0.2;
    this.group.add(ratTail);
  }

  _buildFoodStall(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const wood    = M(0x886644);
    const woodDk  = M(0x664433);
    const cloth   = M(0xcc8833);
    const clothDk = M(0xaa6622);

    // wooden stall frame — 4 posts
    for (const [px, pz] of [[-2, 0], [2, 0], [-2, -2.5], [2, -2.5]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), woodDk);
      post.position.set(x + px, 2, z + pz);
      this.group.add(post);
    }

    // canopy (cloth awning)
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5, 0.15, 3.5), cloth);
    canopy.position.set(x, 4, z - 1.25);
    this.group.add(canopy);
    // stripe on canopy
    const stripe1 = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.05, 0.8), clothDk);
    stripe1.position.set(x, 4.08, z - 0.5);
    this.group.add(stripe1);
    const stripe2 = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.05, 0.8), clothDk);
    stripe2.position.set(x, 4.08, z - 2.0);
    this.group.add(stripe2);

    // counter
    const counter = new THREE.Mesh(new THREE.BoxGeometry(4.5, 1.0, 0.8), wood);
    counter.position.set(x, 0.5, z);
    this.group.add(counter);
    this.wallBoxes.push({ minX: x-2.25, maxX: x+2.25, minZ: z-0.4, maxZ: z+0.4 });
    // counter top
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.1, 1.0), woodDk);
    counterTop.position.set(x, 1.05, z);
    this.group.add(counterTop);

    // food items on counter
    // bread loaves
    for (let i = 0; i < 3; i++) {
      const bread = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.25), M(0xcc9944));
      bread.position.set(x - 1.5 + i * 0.5, 1.2, z);
      this.group.add(bread);
    }
    // fruit bowl
    const bowl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.5), M(0x886655));
    bowl.position.set(x + 0.8, 1.15, z);
    this.group.add(bowl);
    for (let i = 0; i < 3; i++) {
      const fruit = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), M(i === 0 ? 0xcc3333 : (i === 1 ? 0x33aa33 : 0xddaa22)));
      fruit.position.set(x + 0.65 + i * 0.18, 1.3, z);
      this.group.add(fruit);
    }
    // drink bottles
    const bottle1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.12), M(0x335577));
    bottle1.position.set(x + 1.6, 1.3, z);
    this.group.add(bottle1);
    const bottle2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.12), M(0x773333));
    bottle2.position.set(x + 1.85, 1.3, z);
    this.group.add(bottle2);

    // back shelf
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.12, 0.6), wood);
    shelf.position.set(x, 2.0, z - 2.3);
    this.group.add(shelf);
    const shelf2 = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.12, 0.6), wood);
    shelf2.position.set(x, 3.0, z - 2.3);
    this.group.add(shelf2);

    // sign — just a colored plank
    const stallSign = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.7, 0.12), M(0xddcc88));
    stallSign.position.set(x, 3.8, z + 0.3);
    this.group.add(stallSign);
    const stallBorder = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.8, 0.08), woodDk);
    stallBorder.position.set(x, 3.8, z + 0.25);
    this.group.add(stallBorder);

    // ── HANGING MEAT / SAUSAGES from canopy hooks ──
    const meatPositions = [x - 1.5, x - 0.5, x + 0.5, x + 1.5];
    for (let i = 0; i < meatPositions.length; i++) {
      // hook
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), M(0x555555));
      hook.position.set(meatPositions[i], 3.85, z - 0.8);
      this.group.add(hook);
      // string
      const meatString = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.3, 0.02), M(0x886644));
      meatString.position.set(meatPositions[i], 3.5, z - 0.8);
      this.group.add(meatString);
      // meat piece
      const meatColor = i % 2 === 0 ? 0x993322 : 0x774422;
      const meat = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.12), M(meatColor));
      meat.position.set(meatPositions[i], 3.15, z - 0.8);
      this.group.add(meat);
    }

    // ── COOKING POT on the side ──
    const pot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.6), M(0x222222));
    pot.position.set(x + 2.8, 0.2, z - 1.5);
    this.group.add(pot);
    const potRim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.65), M(0x333333));
    potRim.position.set(x + 2.8, 0.43, z - 1.5);
    this.group.add(potRim);
    // steam above pot
    const steamMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, flatShading: true });
    for (let i = 0; i < 3; i++) {
      const steam = new THREE.Mesh(new THREE.BoxGeometry(0.1 + i * 0.05, 0.12, 0.1 + i * 0.05), steamMat);
      steam.position.set(x + 2.8 + (i - 1) * 0.08, 0.6 + i * 0.18, z - 1.5);
      this.group.add(steam);
    }

    // ── CHEESE WHEELS on counter ──
    const cheeseMat = M(0xddcc44);
    const cheese1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.3), cheeseMat);
    cheese1.position.set(x - 0.3, 1.18, z);
    this.group.add(cheese1);
    const cheese2 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.25), cheeseMat);
    cheese2.position.set(x + 0.1, 1.16, z);
    this.group.add(cheese2);

    // ── SACK OF GRAIN behind counter ──
    const sack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.5), M(0xccaa77));
    sack.position.set(x - 1.5, 0.3, z - 1.5);
    this.group.add(sack);
    // tied top
    const sackTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.25), M(0xbb9966));
    sackTop.position.set(x - 1.5, 0.68, z - 1.5);
    this.group.add(sackTop);

    // ── LANTERN hanging from canopy ──
    const lanternPole = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), M(0x555555));
    lanternPole.position.set(x + 2.0, 3.8, z - 0.3);
    this.group.add(lanternPole);
    const lanternBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, 0.18),
      new THREE.MeshLambertMaterial({ color: 0xffcc44, emissive: 0xffaa22, emissiveIntensity: 0.5, flatShading: true })
    );
    lanternBody.position.set(x + 2.0, 3.55, z - 0.3);
    this.group.add(lanternBody);
    const lanternLight = new THREE.PointLight(0xffaa44, 0.3, 6);
    lanternLight.position.set(x + 2.0, 3.5, z - 0.3);
    this.group.add(lanternLight);
  }

  _buildArmorShop(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const stoneMat = M(0x666677);

    // ── STONE WALLS — 3 walls, open front ──
    // back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 0.6), stoneMat);
    backWall.position.set(x, 2, z - 3);
    this.group.add(backWall);
    this.wallBoxes.push({ minX: x - 3, maxX: x + 3, minZ: z - 3.3, maxZ: z - 2.7 });

    // left wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4, 4), stoneMat);
    leftWall.position.set(x - 3, 2, z - 1);
    this.group.add(leftWall);
    this.wallBoxes.push({ minX: x - 3.3, maxX: x - 2.7, minZ: z - 3, maxZ: z + 1 });

    // right wall
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4, 4), stoneMat);
    rightWall.position.set(x + 3, 2, z - 1);
    this.group.add(rightWall);
    this.wallBoxes.push({ minX: x + 2.7, maxX: x + 3.3, minZ: z - 3, maxZ: z + 1 });

    // roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7, 0.4, 5), M(0x555566));
    roof.position.set(x, 4.2, z - 1);
    this.group.add(roof);

    // ── GLOWING PURPLE CRYSTAL DISPLAY ──
    const crystalMat = new THREE.MeshLambertMaterial({
      color: 0x7722aa,
      emissive: 0x5511aa,
      emissiveIntensity: 0.5,
      flatShading: true,
    });
    // main crystal
    const crystal = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), crystalMat);
    crystal.position.set(x, 1.6, z - 1);
    crystal.rotation.y = Math.PI / 6;
    this.group.add(crystal);
    // smaller crystal shards
    const shard1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), crystalMat);
    shard1.position.set(x - 0.4, 1.35, z - 0.8);
    shard1.rotation.z = 0.2;
    this.group.add(shard1);
    const shard2 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 0.25), crystalMat);
    shard2.position.set(x + 0.4, 1.3, z - 1.2);
    shard2.rotation.z = -0.15;
    this.group.add(shard2);
    // crystal pedestal
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.5), M(0x444455));
    pedestal.position.set(x, 0.3, z - 1);
    this.group.add(pedestal);

    // ── ANVIL ──
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.5), M(0x333344));
    anvilBase.position.set(x + 1.5, 0.2, z - 1.5);
    this.group.add(anvilBase);
    const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.2, 0.6), M(0x333344));
    anvilTop.position.set(x + 1.5, 0.5, z - 1.5);
    this.group.add(anvilTop);
    const anvilHorn = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.3), M(0x333344));
    anvilHorn.position.set(x + 2.05, 0.5, z - 1.5);
    this.group.add(anvilHorn);

    // ── PURPLE BANNERS / CLOTH STRIPS on the sides ──
    const bannerMat = M(0x442266);
    // left banner
    const bannerL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.6), bannerMat);
    bannerL.position.set(x - 2.9, 2.5, z - 1);
    this.group.add(bannerL);
    // right banner
    const bannerR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.6), bannerMat);
    bannerR.position.set(x + 2.9, 2.5, z - 1);
    this.group.add(bannerR);
    // front left banner
    const bannerFL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.5), bannerMat);
    bannerFL.position.set(x - 2.9, 2.8, z + 0.8);
    this.group.add(bannerFL);
    // front right banner
    const bannerFR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.5), bannerMat);
    bannerFR.position.set(x + 2.9, 2.8, z + 0.8);
    this.group.add(bannerFR);

    // ── SIGN above with gold text strip ──
    const sign = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.8, 0.2), M(0x444455));
    sign.position.set(x, 3.8, z + 1.1);
    this.group.add(sign);
    const signText = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.15, 0.05), M(0xddcc88));
    signText.position.set(x, 3.85, z + 1.22);
    this.group.add(signText);
    const signText2 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.15, 0.05), M(0xddcc88));
    signText2.position.set(x, 3.65, z + 1.22);
    this.group.add(signText2);

    // ── POINT LIGHT inside — purple tint ──
    const forgeLight = new THREE.PointLight(0x8844cc, 0.7, 12);
    forgeLight.position.set(x, 3.0, z - 1);
    this.group.add(forgeLight);

    // floor
    const forgeFloor = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.1, 3.4), M(0x444444));
    forgeFloor.position.set(x, 0.05, z - 1);
    this.group.add(forgeFloor);

    // ── FORGE / FURNACE in corner ──
    const furnaceStone = M(0x444444);
    const furnaceBase = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.0), furnaceStone);
    furnaceBase.position.set(x - 2.0, 0.5, z - 2.2);
    this.group.add(furnaceBase);
    const furnaceMid = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 0.9), furnaceStone);
    furnaceMid.position.set(x - 2.0, 1.4, z - 2.2);
    this.group.add(furnaceMid);
    const furnaceTop = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.7), furnaceStone);
    furnaceTop.position.set(x - 2.0, 2.05, z - 2.2);
    this.group.add(furnaceTop);
    // Orange emissive glow inside
    const furnaceGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.5, 0.15),
      new THREE.MeshLambertMaterial({ color: 0xff6622, emissive: 0xff4400, emissiveIntensity: 0.8, flatShading: true })
    );
    furnaceGlow.position.set(x - 2.0, 0.55, z - 1.68);
    this.group.add(furnaceGlow);

    // ── HAMMER on the anvil ──
    const hammerHandle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), M(0x664433));
    hammerHandle.position.set(x + 1.5, 0.85, z - 1.5);
    hammerHandle.rotation.z = 0.4;
    this.group.add(hammerHandle);
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.15), M(0x888899));
    hammerHead.position.set(x + 1.3, 1.1, z - 1.5);
    hammerHead.rotation.z = 0.4;
    this.group.add(hammerHead);

    // ── ARMOR STAND with display armor ──
    // stand pole
    const armorPole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.1), M(0x664433));
    armorPole.position.set(x - 0.8, 1.0, z + 0.2);
    this.group.add(armorPole);
    // stand base
    const armorStandBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.5), M(0x664433));
    armorStandBase.position.set(x - 0.8, 0.14, z + 0.2);
    this.group.add(armorStandBase);
    // display chest armor
    const armorChest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.25), M(0x888899));
    armorChest.position.set(x - 0.8, 1.6, z + 0.2);
    this.group.add(armorChest);
    // shoulder pieces
    const armorShoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.2), M(0x888899));
    armorShoulderL.position.set(x - 1.1, 1.85, z + 0.2);
    this.group.add(armorShoulderL);
    const armorShoulderR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.2), M(0x888899));
    armorShoulderR.position.set(x - 0.5, 1.85, z + 0.2);
    this.group.add(armorShoulderR);

    // ── MORE CRYSTAL GROWTH on walls ──
    const wallCrystalMat = new THREE.MeshLambertMaterial({
      color: 0x7722aa, emissive: 0x5511aa, emissiveIntensity: 0.4, flatShading: true,
    });
    // crystals on back wall
    const wc1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.35, 0.15), wallCrystalMat);
    wc1.position.set(x - 1.5, 1.5, z - 2.7);
    wc1.rotation.z = 0.2;
    this.group.add(wc1);
    const wc2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.25, 0.12), wallCrystalMat);
    wc2.position.set(x + 2.0, 2.5, z - 2.7);
    wc2.rotation.z = -0.15;
    this.group.add(wc2);
    // crystals on left wall
    const wc3 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.15), wallCrystalMat);
    wc3.position.set(x - 2.7, 1.8, z - 0.5);
    wc3.rotation.z = -0.3;
    this.group.add(wc3);
    // crystal on right wall
    const wc4 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), wallCrystalMat);
    wc4.position.set(x + 2.7, 2.2, z - 2.0);
    wc4.rotation.z = 0.25;
    this.group.add(wc4);

    // ── BELLOWS next to forge ──
    const bellowsMat = M(0x664433);
    const bellowsBody = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.6), bellowsMat);
    bellowsBody.position.set(x - 1.0, 0.25, z - 2.2);
    this.group.add(bellowsBody);
    const bellowsTop = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.55), bellowsMat);
    bellowsTop.position.set(x - 1.0, 0.45, z - 2.2);
    this.group.add(bellowsTop);
    const bellowsNozzle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.2), M(0x555555));
    bellowsNozzle.position.set(x - 1.3, 0.3, z - 2.2);
    this.group.add(bellowsNozzle);

    // ── METAL INGOTS stacked near anvil ──
    const ingotMat = M(0x999aaa);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const ingot = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.12), ingotMat);
        ingot.position.set(x + 2.0 + col * 0.3, 0.14 + row * 0.1, z - 1.0);
        this.group.add(ingot);
      }
    }
  }

  _buildOnyxShop(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const darkStone  = M(0x151518);
    const darkStoneLt = M(0x222228);
    const silver     = M(0xaabbcc);
    const silverBright = M(0xccddee);

    // ── DARK STONE WALLS — 3 walls, open front ──
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(7, 5, 0.6), darkStone);
    backWall.position.set(x, 2.5, z - 3.5);
    this.group.add(backWall);
    this.wallBoxes.push({ minX: x - 3.5, maxX: x + 3.5, minZ: z - 3.8, maxZ: z - 3.2 });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 5), darkStone);
    leftWall.position.set(x - 3.5, 2.5, z - 1);
    this.group.add(leftWall);
    this.wallBoxes.push({ minX: x - 3.8, maxX: x - 3.2, minZ: z - 3.5, maxZ: z + 1.5 });

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 5), darkStone);
    rightWall.position.set(x + 3.5, 2.5, z - 1);
    this.group.add(rightWall);
    this.wallBoxes.push({ minX: x + 3.2, maxX: x + 3.8, minZ: z - 3.5, maxZ: z + 1.5 });

    // roof — dark with silver trim
    const roof = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 6), M(0x111115));
    roof.position.set(x, 5.2, z - 1);
    this.group.add(roof);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.1, 6.2), silver);
    roofTrim.position.set(x, 5.0, z - 1);
    this.group.add(roofTrim);

    // ── SIGN — "Onyx Sanctum" with canvas text ──
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512; signCanvas.height = 96;
    const ctx = signCanvas.getContext('2d');
    ctx.fillStyle = '#111118';
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#aabbcc';
    ctx.font = 'bold 48px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Onyx Sanctum', 256, 48);
    const signTex = new THREE.CanvasTexture(signCanvas);
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 0.8, 0.15),
      new THREE.MeshLambertMaterial({ map: signTex, flatShading: true })
    );
    signMesh.position.set(x, 4.6, z + 1.6);
    this.group.add(signMesh);

    // ── ARMOR DISPLAY MANNEQUIN — onyx armor silhouette ──
    const onyx = M(0x1a1a24);
    const onyxLt = M(0x2a2a38);
    const onyxDk = M(0x0a0a12);

    // pedestal
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.5), darkStoneLt);
    pedestal.position.set(x, 0.2, z - 1.5);
    this.group.add(pedestal);

    // torso
    const dispTorso = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.4), onyx);
    dispTorso.position.set(x, 1.35, z - 1.5);
    this.group.add(dispTorso);
    // chest plate
    const dispChest = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.1), onyxLt);
    dispChest.position.set(x, 1.4, z - 1.28);
    this.group.add(dispChest);

    // helmet
    const dispHelm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.46), onyx);
    dispHelm.position.set(x, 2.0, z - 1.5);
    this.group.add(dispHelm);
    // visor
    const dispVisor = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.06, 0.06), M(0x050508));
    dispVisor.position.set(x, 2.0, z - 1.24);
    this.group.add(dispVisor);
    // horns on display
    for (const sx of [-1, 1]) {
      const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.08), silverBright);
      h1.position.set(x + sx * 0.2, 2.35, z - 1.5);
      h1.rotation.z = sx * -0.2;
      this.group.add(h1);
      const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), silverBright);
      h2.position.set(x + sx * 0.25, 2.55, z - 1.5);
      h2.rotation.z = sx * -0.35;
      this.group.add(h2);
      const h3 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.04), M(0xddddee));
      h3.position.set(x + sx * 0.3, 2.7, z - 1.5);
      h3.rotation.z = sx * -0.45;
      this.group.add(h3);
    }
    // pauldrons on display
    for (const sx of [-1, 1]) {
      const dp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.45), onyxLt);
      dp.position.set(x + sx * 0.5, 1.7, z - 1.5);
      dp.rotation.z = sx * -0.15;
      this.group.add(dp);
      // spike
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.06), silver);
      spike.position.set(x + sx * 0.6, 1.85, z - 1.5);
      this.group.add(spike);
    }

    // ── PURPLE FLAME BRAZIERS flanking entrance ──
    for (const sx of [-1, 1]) {
      const brazier = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), darkStoneLt);
      brazier.position.set(x + sx * 2.5, 0.3, z + 1.2);
      this.group.add(brazier);
      const bowl = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.15, 0.6), silver);
      bowl.position.set(x + sx * 2.5, 0.65, z + 1.2);
      this.group.add(bowl);
      const flame = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.4, 0.3),
        new THREE.MeshLambertMaterial({ color: 0x6633aa, emissive: 0x4422aa, emissiveIntensity: 0.8 })
      );
      flame.position.set(x + sx * 2.5, 0.95, z + 1.2);
      this.group.add(flame);
      const bLight = new THREE.PointLight(0x6633cc, 0.6, 8);
      bLight.position.set(x + sx * 2.5, 1.2, z + 1.2);
      this.group.add(bLight);
    }

    // ── FLOOR — dark tiles ──
    const floor = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.05, 4.5), M(0x121216));
    floor.position.set(x, 0.03, z - 1);
    this.group.add(floor);

    // silver rune marks on floor
    for (let i = 0; i < 6; i++) {
      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.02, 0.15), silver);
      rune.position.set(x + (Math.random() - 0.5) * 4, 0.06, z - 1 + (Math.random() - 0.5) * 3);
      rune.rotation.y = Math.random() * Math.PI;
      this.group.add(rune);
    }
  }

  _buildPortal(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const sandstone = M(0xc2a355);

    // ── STEPPED PYRAMID BASE ──
    // Step 1 — base
    const base = new THREE.Mesh(new THREE.BoxGeometry(10, 1, 8), sandstone);
    base.position.set(x, 0.5, z);
    this.group.add(base);
    // Step 2 — middle
    const mid = new THREE.Mesh(new THREE.BoxGeometry(8, 1, 6), sandstone);
    mid.position.set(x, 1.5, z);
    this.group.add(mid);
    // Step 3 — top
    const top = new THREE.Mesh(new THREE.BoxGeometry(6, 1, 4), sandstone);
    top.position.set(x, 2.5, z);
    this.group.add(top);

    // ── PYRAMID PEAK ──
    const peak = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3), sandstone);
    peak.position.set(x, 4.5, z);
    this.group.add(peak);

    // ── DARK ENTRANCE HOLE on the front face ──
    const entrance = new THREE.Mesh(new THREE.BoxGeometry(2, 2.5, 0.3), M(0x111100));
    entrance.position.set(x, 4.25, z + 1.4);
    this.group.add(entrance);

    // ── HIEROGLYPH ACCENT BLOCKS on the front ──
    const hieroglyph = M(0xddaa33);
    const glyphPositions = [
      [-1.4, 4.0], [-1.4, 5.0], [1.4, 4.0], [1.4, 5.0],
      [0, 5.8],
    ];
    for (const [gx, gy] of glyphPositions) {
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 0.1), hieroglyph);
      glyph.position.set(x + gx, gy, z + 1.55);
      this.group.add(glyph);
    }

    // ── OBELISKS flanking the entrance ──
    const obeliskMat = M(0x998855);
    const obeliskL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.5, 0.4), obeliskMat);
    obeliskL.position.set(x - 1.5, 1.75 + 3, z + 1.5);
    this.group.add(obeliskL);
    const obeliskR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 3.5, 0.4), obeliskMat);
    obeliskR.position.set(x + 1.5, 1.75 + 3, z + 1.5);
    this.group.add(obeliskR);

    // ── TORCHES on each side of the entrance ──
    for (const sx of [-1, 1]) {
      const torchPost = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.2), M(0x554433));
      torchPost.position.set(x + sx * 2.2, 1.5 + 3, z + 1.5);
      this.group.add(torchPost);
      // flame
      const flame = new THREE.Mesh(
        new THREE.BoxGeometry(0.25, 0.3, 0.25),
        new THREE.MeshLambertMaterial({ color: 0xff8822, emissive: 0xff6600, emissiveIntensity: 0.8 })
      );
      flame.position.set(x + sx * 2.2, 3.2 + 3, z + 1.5);
      this.group.add(flame);
      // point light
      const tLight = new THREE.PointLight(0xff8833, 0.6, 10);
      tLight.position.set(x + sx * 2.2, 3.5 + 3, z + 1.5);
      this.group.add(tLight);
    }

    // ── WALL BOXES — sides and back, NOT the entrance front ──
    // back wall
    this.wallBoxes.push({ minX: x - 5, maxX: x + 5, minZ: z - 4, maxZ: z - 3.5 });
    // left side
    this.wallBoxes.push({ minX: x - 5, maxX: x - 4.5, minZ: z - 4, maxZ: z + 4 });
    // right side
    this.wallBoxes.push({ minX: x + 4.5, maxX: x + 5, minZ: z - 4, maxZ: z + 4 });
  }

  _buildMeidumPyramid(x, z) {
    const M = (c) => pixelMat(c, 'wood');

    // ── MEIDUM PYRAMID — tall stepped tower, no rubble base ──
    // The real Meidum pyramid tower: 3 large stepped tiers rising steeply from ground
    const stone    = M(0xc8a858);
    const stoneDk  = M(0xb09048);
    const stoneLt  = M(0xd4b465);
    const stoneWrn = M(0xa08840);

    // Tier 1 — base tier, widest
    const t1w = 16, t1d = 14, t1h = 12;
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(t1w, t1h, t1d), stone);
    t1.position.set(x, t1h / 2, z);
    this.group.add(t1);
    // horizontal course lines
    for (let row = 0; row < 6; row++) {
      const bandY = 1.0 + row * 2.0;
      const band = new THREE.Mesh(new THREE.BoxGeometry(t1w + 0.1, 0.12, t1d + 0.1), stoneDk);
      band.position.set(x, bandY, z);
      this.group.add(band);
    }
    // lip at top of tier 1
    const lip1 = new THREE.Mesh(new THREE.BoxGeometry(t1w + 0.5, 0.35, t1d + 0.5), stoneDk);
    lip1.position.set(x, t1h, z);
    this.group.add(lip1);

    // Tier 2 — middle tier
    const t2w = 12, t2d = 10, t2h = 10;
    const tier2Base = t1h;
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(t2w, t2h, t2d), stoneLt);
    t2.position.set(x, tier2Base + t2h / 2, z);
    this.group.add(t2);
    for (let row = 0; row < 5; row++) {
      const bandY = tier2Base + 1.0 + row * 2.0;
      const band = new THREE.Mesh(new THREE.BoxGeometry(t2w + 0.1, 0.12, t2d + 0.1), stoneDk);
      band.position.set(x, bandY, z);
      this.group.add(band);
    }
    const lip2 = new THREE.Mesh(new THREE.BoxGeometry(t2w + 0.4, 0.3, t2d + 0.4), stoneDk);
    lip2.position.set(x, tier2Base + t2h, z);
    this.group.add(lip2);

    // Tier 3 — top tier
    const t3w = 8, t3d = 7, t3h = 8;
    const tier3Base = tier2Base + t2h;
    const t3 = new THREE.Mesh(new THREE.BoxGeometry(t3w, t3h, t3d), stone);
    t3.position.set(x, tier3Base + t3h / 2, z);
    this.group.add(t3);
    for (let row = 0; row < 4; row++) {
      const bandY = tier3Base + 1.0 + row * 2.0;
      const band = new THREE.Mesh(new THREE.BoxGeometry(t3w + 0.1, 0.12, t3d + 0.1), stoneDk);
      band.position.set(x, bandY, z);
      this.group.add(band);
    }
    // cap
    const cap = new THREE.Mesh(new THREE.BoxGeometry(t3w + 0.3, 0.4, t3d + 0.3), stoneDk);
    cap.position.set(x, tier3Base + t3h + 0.2, z);
    this.group.add(cap);
    // flat top remnant
    const topFlat = new THREE.Mesh(new THREE.BoxGeometry(4, 1.0, 3.5), stoneLt);
    topFlat.position.set(x, tier3Base + t3h + 0.9, z);
    this.group.add(topFlat);

    // ── CORNER PILASTERS — vertical edge accents ──
    const pilMat = M(0xb89848);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, t1h, 0.5), pilMat);
        p1.position.set(x + sx * (t1w / 2 - 0.15), t1h / 2, z + sz * (t1d / 2 - 0.15));
        this.group.add(p1);
        const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, t2h, 0.4), pilMat);
        p2.position.set(x + sx * (t2w / 2 - 0.1), tier2Base + t2h / 2, z + sz * (t2d / 2 - 0.1));
        this.group.add(p2);
        const p3 = new THREE.Mesh(new THREE.BoxGeometry(0.35, t3h, 0.35), pilMat);
        p3.position.set(x + sx * (t3w / 2 - 0.08), tier3Base + t3h / 2, z + sz * (t3d / 2 - 0.08));
        this.group.add(p3);
      }
    }

    // ── DARK ENTRANCE — front face (positive Z), at ground level ──
    const entranceW = 3.5, entranceH = 5;
    const entrance = new THREE.Mesh(
      new THREE.BoxGeometry(entranceW, entranceH, 0.5),
      M(0x0a0800)
    );
    entrance.position.set(x, entranceH / 2, z + t1d / 2 + 0.1);
    this.group.add(entrance);
    // lintel
    const frameMat = M(0xa08838);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(entranceW + 1.0, 0.7, 0.8), frameMat);
    lintel.position.set(x, entranceH + 0.35, z + t1d / 2 + 0.15);
    this.group.add(lintel);
    // jambs
    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.5, entranceH, 0.7), frameMat);
      jamb.position.set(x + sx * (entranceW / 2 + 0.25), entranceH / 2, z + t1d / 2 + 0.15);
      this.group.add(jamb);
    }

    // ── OBELISKS flanking entrance ──
    const obMat = M(0xc8a050);
    for (const sx of [-1, 1]) {
      const ob = new THREE.Mesh(new THREE.BoxGeometry(0.7, 5, 0.7), obMat);
      ob.position.set(x + sx * 4, 2.5, z + t1d / 2 + 1);
      this.group.add(ob);
      const obCap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), M(0xddaa33));
      obCap.position.set(x + sx * 4, 5.4, z + t1d / 2 + 1);
      this.group.add(obCap);
    }

    // ── HIEROGLYPHS around entrance ──
    const glyphMat = M(0xddaa33);
    const glyphs = [
      [-2.5, 2], [-2.5, 3.5], [-2.5, 5],
      [2.5, 2], [2.5, 3.5], [2.5, 5],
      [-1, entranceH + 1.2], [0, entranceH + 1.2], [1, entranceH + 1.2],
    ];
    for (const [gx, gy] of glyphs) {
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.12), glyphMat);
      glyph.position.set(x + gx, gy, z + t1d / 2 + 0.45);
      this.group.add(glyph);
    }

    // ── TORCHES ──
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.5, 0.2), M(0x554433));
      post.position.set(x + sx * 2.8, 1.75, z + t1d / 2 + 0.4);
      this.group.add(post);
      const flame = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.35, 0.3),
        new THREE.MeshLambertMaterial({ color: 0xff8822, emissive: 0xff6600, emissiveIntensity: 0.8 })
      );
      flame.position.set(x + sx * 2.8, 3.7, z + t1d / 2 + 0.4);
      this.group.add(flame);
      const tLight = new THREE.PointLight(0xff8833, 0.7, 12);
      tLight.position.set(x + sx * 2.8, 4.0, z + t1d / 2 + 0.4);
      this.group.add(tLight);
    }

    // ── EROSION / WEATHERING marks ──
    for (let i = 0; i < 25; i++) {
      const face = Math.floor(Math.random() * 4);
      const tier = Math.floor(Math.random() * 3);
      let tw, td, base, th;
      if (tier === 0) { tw = t1w; td = t1d; base = 0; th = t1h; }
      else if (tier === 1) { tw = t2w; td = t2d; base = tier2Base; th = t2h; }
      else { tw = t3w; td = t3d; base = tier3Base; th = t3h; }
      const ey = base + 1 + Math.random() * (th - 2);
      let ex, ez;
      if (face === 0) { ex = x + tw / 2 + 0.04; ez = z + (Math.random() - 0.5) * td * 0.8; }
      else if (face === 1) { ex = x - tw / 2 - 0.04; ez = z + (Math.random() - 0.5) * td * 0.8; }
      else if (face === 2) { ex = x + (Math.random() - 0.5) * tw * 0.8; ez = z + td / 2 + 0.04; }
      else { ex = x + (Math.random() - 0.5) * tw * 0.8; ez = z - td / 2 - 0.04; }
      const mark = new THREE.Mesh(
        new THREE.BoxGeometry(0.25 + Math.random() * 0.6, 0.15 + Math.random() * 0.5, 0.08),
        stoneWrn
      );
      mark.position.set(ex, ey, ez);
      if (face >= 2) mark.rotation.y = Math.PI / 2;
      this.group.add(mark);
    }

    // ── COLLISION — tower footprint ──
    this.wallBoxes.push({ minX: x - t1w / 2, maxX: x + t1w / 2, minZ: z - t1d / 2, maxZ: z + t1d / 2 });
  }

  _buildStepPyramid(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const sandstone   = M(0xc2a355);
    const sandstoneDk = M(0xa08838);
    const sandstoneLt = M(0xd4b465);

    // ── GIANT STEP PYRAMID — 6 massive steps ──
    const steps = [
      { w: 28, d: 24, h: 3 },
      { w: 24, d: 20, h: 3 },
      { w: 20, d: 16, h: 3 },
      { w: 16, d: 13, h: 3 },
      { w: 12, d: 10, h: 3 },
      { w: 8,  d: 7,  h: 2.5 },
    ];
    let stepY = 0;
    const mats = [sandstone, sandstoneLt, sandstone, sandstoneDk, sandstoneLt, sandstone];
    for (let i = 0; i < steps.length; i++) {
      const s = steps[i];
      stepY += s.h / 2;
      const block = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), mats[i]);
      block.position.set(x, stepY, z);
      this.group.add(block);
      // dark lip at top of each step
      const lip = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.3, 0.15, s.d + 0.3), sandstoneDk);
      lip.position.set(x, stepY + s.h / 2, z);
      this.group.add(lip);
      stepY += s.h / 2;
    }
    // stepY ~ 17.5 total height

    // ── HORIZONTAL COURSE LINES on each step face ──
    for (let i = 0; i < 4; i++) {
      const s = steps[i];
      const base = i * 3;
      for (let row = 0; row < 2; row++) {
        const bandY = base + 1 + row * 1.2;
        const band = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.05, 0.08, s.d + 0.05), sandstoneDk);
        band.position.set(x, bandY, z);
        this.group.add(band);
      }
    }

    // ── DARK ENTRANCE at ground level ──
    const entranceW = 4, entranceH = 5;
    const entrance = new THREE.Mesh(
      new THREE.BoxGeometry(entranceW, entranceH, 0.5),
      M(0x0a0800)
    );
    entrance.position.set(x, entranceH / 2, z + steps[0].d / 2 + 0.1);
    this.group.add(entrance);
    // lintel
    const frameMat = M(0xa08838);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(entranceW + 1.5, 0.8, 1.0), frameMat);
    lintel.position.set(x, entranceH + 0.4, z + steps[0].d / 2 + 0.15);
    this.group.add(lintel);
    // jambs
    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.6, entranceH, 0.8), frameMat);
      jamb.position.set(x + sx * (entranceW / 2 + 0.4), entranceH / 2, z + steps[0].d / 2 + 0.15);
      this.group.add(jamb);
    }

    // ── ANUBIS STATUES flanking entrance ──
    const statueMat = M(0x222233);
    const statueGold = M(0xddaa33);
    for (const sx of [-1, 1]) {
      // body
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.5, 0.6), statueMat);
      body.position.set(x + sx * 4.5, 1.75, z + steps[0].d / 2 + 0.5);
      this.group.add(body);
      // jackal head
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.5), statueMat);
      head.position.set(x + sx * 4.5, 3.8, z + steps[0].d / 2 + 0.5);
      this.group.add(head);
      // snout
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.4), statueMat);
      snout.position.set(x + sx * 4.5, 3.65, z + steps[0].d / 2 + 0.9);
      this.group.add(snout);
      // ears
      for (const ez of [-0.15, 0.15]) {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.1), statueMat);
        ear.position.set(x + sx * 4.5 + ez, 4.2, z + steps[0].d / 2 + 0.4);
        this.group.add(ear);
      }
      // gold collar
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.15, 0.7), statueGold);
      collar.position.set(x + sx * 4.5, 3.5, z + steps[0].d / 2 + 0.5);
      this.group.add(collar);
      // ankh held
      const ankh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), statueGold);
      ankh.position.set(x + sx * 4.5 + sx * 0.35, 1.8, z + steps[0].d / 2 + 0.8);
      this.group.add(ankh);
      const ankhLoop = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.08), statueGold);
      ankhLoop.position.set(x + sx * 4.5 + sx * 0.35, 2.2, z + steps[0].d / 2 + 0.8);
      this.group.add(ankhLoop);
    }

    // ── TORCHES ──
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4, 0.25), M(0x554433));
      post.position.set(x + sx * 3, 2, z + steps[0].d / 2 + 0.5);
      this.group.add(post);
      const flame = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.4, 0.35),
        new THREE.MeshLambertMaterial({ color: 0x44ff44, emissive: 0x22cc22, emissiveIntensity: 0.8 })
      );
      flame.position.set(x + sx * 3, 4.2, z + steps[0].d / 2 + 0.5);
      this.group.add(flame);
      const tLight = new THREE.PointLight(0x44ff44, 0.6, 10);
      tLight.position.set(x + sx * 3, 4.5, z + steps[0].d / 2 + 0.5);
      this.group.add(tLight);
    }

    // ── HIEROGLYPHS ──
    const glyphMat = M(0xddaa33);
    const glyphs = [
      [-2.5, 2], [-2.5, 3.5], [2.5, 2], [2.5, 3.5],
      [-1, entranceH + 1], [0, entranceH + 1], [1, entranceH + 1],
    ];
    for (const [gx, gy] of glyphs) {
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.12), glyphMat);
      glyph.position.set(x + gx, gy, z + steps[0].d / 2 + 0.5);
      this.group.add(glyph);
    }

    // ── COLLISION ──
    this.wallBoxes.push({ minX: x - steps[0].w / 2, maxX: x + steps[0].w / 2, minZ: z - steps[0].d / 2, maxZ: z + steps[0].d / 2 });
  }

  _buildBentPyramid(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const sandstone   = M(0xc4956a);
    const sandstoneDk = M(0xa07852);
    const sandstoneLt = M(0xd4a87a);

    // ── BENT PYRAMID — lower half steep (~54°), upper half gentler (~43°) ──
    // Lower half: 5 layers shrinking fast
    const lowerLayers = [
      { w: 28, d: 24, h: 2.5 },
      { w: 25, d: 21, h: 2.5 },
      { w: 22, d: 18, h: 2.5 },
      { w: 19, d: 15, h: 2.5 },
      { w: 16, d: 13, h: 2.5 },
    ];
    // Upper half: 5 layers shrinking less (gentler slope = "bent" look)
    const upperLayers = [
      { w: 15, d: 12, h: 2 },
      { w: 13.5, d: 11, h: 2 },
      { w: 12, d: 10, h: 2 },
      { w: 10.5, d: 9, h: 2 },
      { w: 9, d: 8, h: 1.5 },
    ];

    let y = 0;
    const allLayers = [...lowerLayers, ...upperLayers];
    const mats = [sandstone, sandstoneLt, sandstone, sandstoneDk, sandstoneLt, sandstone, sandstoneDk, sandstoneLt, sandstone, sandstoneDk];
    for (let i = 0; i < allLayers.length; i++) {
      const l = allLayers[i];
      y += l.h / 2;
      const block = new THREE.Mesh(new THREE.BoxGeometry(l.w, l.h, l.d), mats[i % mats.length]);
      block.position.set(x, y, z);
      this.group.add(block);
      // lip at top
      const lip = new THREE.Mesh(new THREE.BoxGeometry(l.w + 0.2, 0.1, l.d + 0.2), sandstoneDk);
      lip.position.set(x, y + l.h / 2, z);
      this.group.add(lip);
      y += l.h / 2;
    }

    // ── DARK ENTRANCE ──
    const entranceW = 4, entranceH = 5;
    const entrance = new THREE.Mesh(
      new THREE.BoxGeometry(entranceW, entranceH, 0.5),
      M(0x0a0800)
    );
    entrance.position.set(x, entranceH / 2, z + allLayers[0].d / 2 + 0.1);
    this.group.add(entrance);
    // lintel
    const frameMat = M(0xa07852);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(entranceW + 1.5, 0.8, 1.0), frameMat);
    lintel.position.set(x, entranceH + 0.4, z + allLayers[0].d / 2 + 0.15);
    this.group.add(lintel);
    // jambs
    for (const sx of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.6, entranceH, 0.8), frameMat);
      jamb.position.set(x + sx * (entranceW / 2 + 0.4), entranceH / 2, z + allLayers[0].d / 2 + 0.15);
      this.group.add(jamb);
    }

    // ── SCORPION STATUES flanking entrance ──
    const statueMat = M(0x331122);
    const statueGold = M(0xddaa33);
    for (const sx of [-1, 1]) {
      // body / abdomen
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.5, 1.8), statueMat);
      body.position.set(x + sx * 4.5, 0.75, z + allLayers[0].d / 2 + 0.5);
      this.group.add(body);
      // head
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), statueMat);
      head.position.set(x + sx * 4.5, 1.7, z + allLayers[0].d / 2 + 1.0);
      this.group.add(head);
      // tail curving up
      const tailBase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 0.2), statueMat);
      tailBase.position.set(x + sx * 4.5, 2.0, z + allLayers[0].d / 2 - 0.3);
      this.group.add(tailBase);
      const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.15), statueGold);
      tailTip.position.set(x + sx * 4.5, 2.9, z + allLayers[0].d / 2 - 0.1);
      this.group.add(tailTip);
      // pincers
      for (const psx of [-0.3, 0.3]) {
        const pincer = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.5), statueMat);
        pincer.position.set(x + sx * 4.5 + psx, 1.5, z + allLayers[0].d / 2 + 1.4);
        this.group.add(pincer);
      }
      // gold collar
      const collar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.12, 0.6), statueGold);
      collar.position.set(x + sx * 4.5, 1.6, z + allLayers[0].d / 2 + 0.5);
      this.group.add(collar);
    }

    // ── TORCHES — orange/amber ──
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4, 0.25), M(0x554433));
      post.position.set(x + sx * 3, 2, z + allLayers[0].d / 2 + 0.5);
      this.group.add(post);
      const flame = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.4, 0.35),
        new THREE.MeshLambertMaterial({ color: 0xff8833, emissive: 0xff6611, emissiveIntensity: 0.8 })
      );
      flame.position.set(x + sx * 3, 4.2, z + allLayers[0].d / 2 + 0.5);
      this.group.add(flame);
      const tLight = new THREE.PointLight(0xff8833, 0.6, 10);
      tLight.position.set(x + sx * 3, 4.5, z + allLayers[0].d / 2 + 0.5);
      this.group.add(tLight);
    }

    // ── HIEROGLYPHS ──
    const glyphMat = M(0xddaa33);
    const glyphs = [
      [-2.5, 2], [-2.5, 3.5], [2.5, 2], [2.5, 3.5],
      [-1, entranceH + 1], [0, entranceH + 1], [1, entranceH + 1],
    ];
    for (const [gx, gy] of glyphs) {
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.12), glyphMat);
      glyph.position.set(x + gx, gy, z + allLayers[0].d / 2 + 0.5);
      this.group.add(glyph);
    }

    // ── COLLISION ──
    this.wallBoxes.push({ minX: x - allLayers[0].w / 2, maxX: x + allLayers[0].w / 2, minZ: z - allLayers[0].d / 2, maxZ: z + allLayers[0].d / 2 });
  }

  _buildSplitPyramid(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const sethStone = M(0x882233);
    const sethDk = M(0x661122);
    const horusStone = M(0xccaa55);
    const horusDk = M(0xaa8833);
    const gold = M(0xddaa33);
    const black = M(0x0a0800);

    // ── LEFT HALF — Seth (dark red) ──
    const layers = [
      { w: 12, d: 24, h: 2.5 },
      { w: 10.5, d: 21, h: 2.5 },
      { w: 9, d: 18, h: 2.5 },
      { w: 7.5, d: 15, h: 2.5 },
      { w: 6, d: 12, h: 2 },
      { w: 4.5, d: 10, h: 2 },
      { w: 3, d: 8, h: 1.5 },
    ];
    let y = 0;
    for (let i = 0; i < layers.length; i++) {
      const l = layers[i];
      y += l.h / 2;
      // left (Seth) half
      const leftBlock = new THREE.Mesh(new THREE.BoxGeometry(l.w / 2, l.h, l.d), i % 2 === 0 ? sethStone : sethDk);
      leftBlock.position.set(x - l.w / 4, y, z);
      this.group.add(leftBlock);
      // right (Horus) half
      const rightBlock = new THREE.Mesh(new THREE.BoxGeometry(l.w / 2, l.h, l.d), i % 2 === 0 ? horusStone : horusDk);
      rightBlock.position.set(x + l.w / 4, y, z);
      this.group.add(rightBlock);
      y += l.h / 2;
    }

    // ── DARK ENTRANCE between halves ──
    const entranceH = 5;
    const entrance = new THREE.Mesh(new THREE.BoxGeometry(3, entranceH, 0.5), black);
    entrance.position.set(x, entranceH / 2, z + layers[0].d / 2 + 0.1);
    this.group.add(entrance);
    // lintel
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5, 0.8, 1.0), gold);
    lintel.position.set(x, entranceH + 0.4, z + layers[0].d / 2 + 0.15);
    this.group.add(lintel);

    // ── SETH STATUE (Set animal) on left ──
    const sethMat = M(0x661122);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.0, 0.8), sethMat);
    body.position.set(x - 4, 1.0, z + layers[0].d / 2 + 0.5);
    this.group.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.7), sethMat);
    head.position.set(x - 4, 2.3, z + layers[0].d / 2 + 0.6);
    this.group.add(head);
    // snout
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.4), sethMat);
    snout.position.set(x - 4, 2.2, z + layers[0].d / 2 + 1.1);
    this.group.add(snout);
    // ears
    for (const sx of [-0.2, 0.2]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.35, 0.1), sethMat);
      ear.position.set(x - 4 + sx, 2.7, z + layers[0].d / 2 + 0.5);
      this.group.add(ear);
    }

    // ── HORUS STATUE (falcon) on right ──
    const horusMat = M(0xccaa55);
    const hBody = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.0, 0.8), horusMat);
    hBody.position.set(x + 4, 1.0, z + layers[0].d / 2 + 0.5);
    this.group.add(hBody);
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), M(0xeeeedd));
    hHead.position.set(x + 4, 2.3, z + layers[0].d / 2 + 0.5);
    this.group.add(hHead);
    // beak
    const beak = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.25), M(0x997711));
    beak.position.set(x + 4, 2.25, z + layers[0].d / 2 + 0.85);
    this.group.add(beak);
    // crown
    const hCrown = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.5), M(0x2244aa));
    hCrown.position.set(x + 4, 2.55, z + layers[0].d / 2 + 0.5);
    this.group.add(hCrown);

    // ── TORCHES — red left, gold right ──
    for (const [sx, color] of [[-1, 0xff3322], [1, 0xffcc33]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4, 0.25), M(0x554433));
      post.position.set(x + sx * 2.5, 2, z + layers[0].d / 2 + 0.5);
      this.group.add(post);
      const flame = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.4, 0.35),
        new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.8 })
      );
      flame.position.set(x + sx * 2.5, 4.2, z + layers[0].d / 2 + 0.5);
      this.group.add(flame);
      const tLight = new THREE.PointLight(color, 0.6, 10);
      tLight.position.set(x + sx * 2.5, 4.5, z + layers[0].d / 2 + 0.5);
      this.group.add(tLight);
    }

    this.wallBoxes.push({ minX: x - layers[0].w / 2, maxX: x + layers[0].w / 2, minZ: z - layers[0].d / 2, maxZ: z + layers[0].d / 2 });
  }

  _buildWell(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    // stone ring
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.6), M(0x888877));
      block.position.set(x + Math.cos(angle) * 1.0, 0.4, z + Math.sin(angle) * 1.0);
      this.group.add(block);
    }
    // dark water inside
    const water = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 1.4), M(0x223344));
    water.position.set(x, 0.1, z);
    this.group.add(water);
    // collision
    this.wallBoxes.push({ minX: x-1.3, maxX: x+1.3, minZ: z-1.3, maxZ: z+1.3 });

    // ── WOODEN A-FRAME over the well ──
    const wellWood = M(0x664433);
    // left A-frame leg
    const aFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), wellWood);
    aFrameL.position.set(x - 0.8, 1.5, z);
    aFrameL.rotation.z = 0.2;
    this.group.add(aFrameL);
    // right A-frame leg
    const aFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), wellWood);
    aFrameR.position.set(x + 0.8, 1.5, z);
    aFrameR.rotation.z = -0.2;
    this.group.add(aFrameR);
    // crossbar
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 0.1), wellWood);
    crossbar.position.set(x, 2.5, z);
    this.group.add(crossbar);

    // ── ROPE hanging from crossbar ──
    const rope = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.0, 0.03), M(0x998866));
    rope.position.set(x, 1.5, z);
    this.group.add(rope);

    // ── BUCKET at bottom ──
    const bucket = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.2), M(0x664433));
    bucket.position.set(x, 0.25, z);
    this.group.add(bucket);

    // ── MOSS on stones ──
    const mossMat = M(0x446633);
    const mossPositions = [0, 2, 4, 6];
    for (const mi of mossPositions) {
      const angle = (mi / 8) * Math.PI * 2;
      const moss = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.15), mossMat);
      moss.position.set(x + Math.cos(angle) * 1.05, 0.85, z + Math.sin(angle) * 1.05);
      this.group.add(moss);
    }
  }

  _buildCrate(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), M(0x886644));
    crate.position.set(x, 0.4, z);
    this.group.add(crate);
    // cross planks
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.08, 0.82), M(0x664433));
    plank.position.set(x, 0.4, z);
    this.group.add(plank);
    this.wallBoxes.push({ minX: x-0.4, maxX: x+0.4, minZ: z-0.4, maxZ: z+0.4 });
  }

  _buildBarrel(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.6), M(0x775533));
    barrel.position.set(x, 0.45, z);
    this.group.add(barrel);
    // bands
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.65), M(0x555555));
    band1.position.set(x, 0.25, z);
    this.group.add(band1);
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.65), M(0x555555));
    band2.position.set(x, 0.65, z);
    this.group.add(band2);
    this.wallBoxes.push({ minX: x-0.3, maxX: x+0.3, minZ: z-0.3, maxZ: z+0.3 });
  }

  _buildTorch(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 0.2), M(0x554433));
    post.position.set(x, 1.5, z);
    this.group.add(post);
    // flame
    const flame = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.3, 0.25),
      new THREE.MeshLambertMaterial({ color: 0xff8822, emissive: 0xff6600, emissiveIntensity: 0.8 })
    );
    flame.position.set(x, 3.2, z);
    this.group.add(flame);
    // point light
    const light = new THREE.PointLight(0xff8833, 0.6, 10);
    light.position.set(x, 3.5, z);
    this.group.add(light);
    this.wallBoxes.push({ minX: x-0.1, maxX: x+0.1, minZ: z-0.1, maxZ: z+0.1 });
  }

  _buildBoundary() {
    const M = (c) => pixelMat(c, 'wood');
    const wallMat = M(0x776655);
    const size = 55;
    // 4 walls around the village
    const walls = [
      { pos: [0, 1.5, -size], geo: [size*2, 3, 0.6] },
      { pos: [0, 1.5, size], geo: [size*2, 3, 0.6] },
      { pos: [-size, 1.5, 0], geo: [0.6, 3, size*2] },
      { pos: [size, 1.5, 0], geo: [0.6, 3, size*2] },
    ];
    for (const w of walls) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(...w.geo), wallMat);
      wall.position.set(...w.pos);
      this.group.add(wall);
    }
    this.wallBoxes.push({ minX: -size, maxX: size, minZ: -size-0.3, maxZ: -size+0.3 });
    this.wallBoxes.push({ minX: -size, maxX: size, minZ: size-0.3, maxZ: size+0.3 });
    this.wallBoxes.push({ minX: -size-0.3, maxX: -size+0.3, minZ: -size, maxZ: size });
    this.wallBoxes.push({ minX: size-0.3, maxX: size+0.3, minZ: -size, maxZ: size });
  }

  _buildPaths() {
    const M = (c) => pixelMat(c, 'wood');
    const pathMat = M(0x666655);
    const edgeMat = M(0x555544);

    // Main east-west path at z=0
    const ewPath = new THREE.Mesh(new THREE.BoxGeometry(40, 0.06, 3), pathMat);
    ewPath.position.set(0, 0.03, 0);
    this.group.add(ewPath);
    // Edge trims for east-west path
    const ewEdgeN = new THREE.Mesh(new THREE.BoxGeometry(40, 0.08, 0.15), edgeMat);
    ewEdgeN.position.set(0, 0.04, -1.5);
    this.group.add(ewEdgeN);
    const ewEdgeS = new THREE.Mesh(new THREE.BoxGeometry(40, 0.08, 0.15), edgeMat);
    ewEdgeS.position.set(0, 0.04, 1.5);
    this.group.add(ewEdgeS);

    // North path from center toward pyramid (z=0 to z=-16)
    const nPath = new THREE.Mesh(new THREE.BoxGeometry(3, 0.06, 16), pathMat);
    nPath.position.set(0, 0.03, -8);
    this.group.add(nPath);
    const nEdgeW = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 16), edgeMat);
    nEdgeW.position.set(-1.5, 0.04, -8);
    this.group.add(nEdgeW);
    const nEdgeE = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 16), edgeMat);
    nEdgeE.position.set(1.5, 0.04, -8);
    this.group.add(nEdgeE);

    // South path from center toward armor shop (z=0 to z=8)
    const sPath = new THREE.Mesh(new THREE.BoxGeometry(3, 0.06, 8), pathMat);
    sPath.position.set(0, 0.03, 4);
    this.group.add(sPath);
    const sEdgeW = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 8), edgeMat);
    sEdgeW.position.set(-1.5, 0.04, 4);
    this.group.add(sEdgeW);
    const sEdgeE = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 8), edgeMat);
    sEdgeE.position.set(1.5, 0.04, 4);
    this.group.add(sEdgeE);
  }

  _buildPalm(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const trunkMat = M(0x664422);
    const frondMat = M(0x336622);
    const coconutMat = M(0x885522);

    // Trunk — 3 stacked blocks with slight offsets
    const trunk1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.5, 0.3), trunkMat);
    trunk1.position.set(x, 0.75, z);
    this.group.add(trunk1);
    const trunk2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.5, 0.28), trunkMat);
    trunk2.position.set(x + 0.05, 2.25, z - 0.03);
    this.group.add(trunk2);
    const trunk3 = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.2, 0.25), trunkMat);
    trunk3.position.set(x + 0.08, 3.45, z - 0.05);
    this.group.add(trunk3);

    const topY = 4.05;
    // Fronds — 5 flat boxes angled outward
    const frondAngles = [0, Math.PI * 0.4, Math.PI * 0.8, Math.PI * 1.2, Math.PI * 1.6];
    for (const angle of frondAngles) {
      const frond = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 2.0), frondMat);
      frond.position.set(
        x + 0.08 + Math.cos(angle) * 0.8,
        topY + 0.1,
        z - 0.05 + Math.sin(angle) * 0.8
      );
      frond.rotation.y = angle;
      frond.rotation.x = 0.3;
      this.group.add(frond);
    }

    // Coconuts — 3 small blocks hanging under fronds
    for (let i = 0; i < 3; i++) {
      const ca = (i / 3) * Math.PI * 2;
      const coconut = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), coconutMat);
      coconut.position.set(
        x + 0.08 + Math.cos(ca) * 0.25,
        topY - 0.2,
        z - 0.05 + Math.sin(ca) * 0.25
      );
      this.group.add(coconut);
    }

    // Collision for trunk
    this.wallBoxes.push({ minX: x - 0.2, maxX: x + 0.3, minZ: z - 0.2, maxZ: z + 0.2 });
  }

  _buildTrainingGround(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const platformMat = M(0x886644);
    const woodMat = M(0x775533);
    const hayMat = M(0xccbb66);
    const metalMat = M(0x888899);
    const fenceMat = M(0x664433);
    const sandbagMat = M(0xccaa77);

    // Raised wooden platform
    const platform = new THREE.Mesh(new THREE.BoxGeometry(6, 0.2, 6), platformMat);
    platform.position.set(x, 0.1, z);
    this.group.add(platform);

    // 3 Training dummies
    for (let i = 0; i < 3; i++) {
      const dx = x - 1.5 + i * 1.5;
      const dz = z - 1;
      // Wooden post
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.5, 0.15), woodMat);
      post.position.set(dx, 1.45, dz);
      this.group.add(post);
      // Hay torso
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.35), hayMat);
      torso.position.set(dx, 1.8, dz);
      this.group.add(torso);
      // Head
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), hayMat);
      head.position.set(dx, 2.35, dz);
      this.group.add(head);
      // Cross-arm
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.12), woodMat);
      arm.position.set(dx, 1.7, dz);
      this.group.add(arm);
    }

    // Weapon rack on the side
    // Frame
    const rackPostL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), woodMat);
    rackPostL.position.set(x + 2.2, 1.2, z + 1.5);
    this.group.add(rackPostL);
    const rackPostR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), woodMat);
    rackPostR.position.set(x + 2.2, 1.2, z + 2.3);
    this.group.add(rackPostR);
    const rackBar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.0), woodMat);
    rackBar.position.set(x + 2.2, 2.0, z + 1.9);
    this.group.add(rackBar);
    // 3 Swords on the rack
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.04), metalMat);
      blade.position.set(x + 2.2, 1.3, z + 1.6 + i * 0.3);
      blade.rotation.z = 0.1;
      this.group.add(blade);
      // handle
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.25, 0.06), woodMat);
      handle.position.set(x + 2.2, 1.9, z + 1.6 + i * 0.3);
      this.group.add(handle);
    }

    // Sand bag
    const sandbag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), sandbagMat);
    sandbag.position.set(x - 2, 0.6, z + 1.5);
    this.group.add(sandbag);

    // Low fence around platform
    const fencePosts = [
      [x - 3, z - 3], [x - 1.5, z - 3], [x, z - 3], [x + 1.5, z - 3], [x + 3, z - 3],
      [x - 3, z + 3], [x - 1.5, z + 3], [x, z + 3], [x + 1.5, z + 3], [x + 3, z + 3],
      [x - 3, z - 1.5], [x - 3, z], [x - 3, z + 1.5],
      [x + 3, z - 1.5], [x + 3, z], [x + 3, z + 1.5],
    ];
    for (const [fp_x, fp_z] of fencePosts) {
      const fencePost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), fenceMat);
      fencePost.position.set(fp_x, 0.5, fp_z);
      this.group.add(fencePost);
    }
    // Horizontal fence bars
    const fenceBars = [
      { pos: [x, 0.6, z - 3], geo: [6, 0.08, 0.08] },
      { pos: [x, 0.6, z + 3], geo: [6, 0.08, 0.08] },
      { pos: [x - 3, 0.6, z], geo: [0.08, 0.08, 6] },
      { pos: [x + 3, 0.6, z], geo: [0.08, 0.08, 6] },
    ];
    for (const fb of fenceBars) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(...fb.geo), fenceMat);
      bar.position.set(...fb.pos);
      this.group.add(bar);
    }

    // Collision for the platform area
    this.wallBoxes.push({ minX: x - 3, maxX: x + 3, minZ: z - 3, maxZ: z - 2.8 });
    this.wallBoxes.push({ minX: x - 3, maxX: x + 3, minZ: z + 2.8, maxZ: z + 3 });
    this.wallBoxes.push({ minX: x - 3, maxX: x - 2.8, minZ: z - 3, maxZ: z + 3 });
    this.wallBoxes.push({ minX: x + 2.8, maxX: x + 3, minZ: z - 3, maxZ: z + 3 });
  }

  _buildOasis(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const waterMat = M(0x224466);
    const stoneMat = M(0x888877);
    const reedMat = M(0x446633);

    // Irregular water surface — several overlapping flat boxes
    const waterPieces = [
      { pos: [x, 0.05, z], geo: [4, 0.05, 3] },
      { pos: [x - 1, 0.05, z + 1], geo: [2.5, 0.05, 2] },
      { pos: [x + 1.2, 0.05, z - 0.8], geo: [2, 0.05, 2.5] },
      { pos: [x - 0.5, 0.05, z - 1.2], geo: [3, 0.05, 1.5] },
      { pos: [x + 1.5, 0.05, z + 1], geo: [1.5, 0.05, 2] },
    ];
    for (const wp of waterPieces) {
      const water = new THREE.Mesh(new THREE.BoxGeometry(...wp.geo), waterMat);
      water.position.set(...wp.pos);
      this.group.add(water);
    }

    // Stone edge blocks around the perimeter
    const stoneEdges = [
      [x - 2.5, z - 1], [x - 2.2, z], [x - 2.3, z + 1], [x - 1.5, z + 2],
      [x - 0.5, z + 2.2], [x + 0.5, z + 2.1], [x + 1.5, z + 1.8],
      [x + 2.3, z + 1], [x + 2.5, z], [x + 2.3, z - 1], [x + 1.5, z - 1.8],
      [x + 0.5, z - 2], [x - 0.5, z - 1.9], [x - 1.5, z - 1.5],
    ];
    for (const [sx, sz] of stoneEdges) {
      const stone = new THREE.Mesh(
        new THREE.BoxGeometry(0.5 + Math.random() * 0.3, 0.25, 0.5 + Math.random() * 0.3),
        stoneMat
      );
      stone.position.set(sx, 0.12, sz);
      this.group.add(stone);
    }

    // Reed / grass tufts on edges
    const reedPositions = [
      [x - 2.2, z + 1.5], [x + 2, z - 0.5], [x - 1, z + 2],
      [x + 1.8, z + 1.5], [x - 2, z - 0.8],
    ];
    for (const [rx, rz] of reedPositions) {
      for (let i = 0; i < 3; i++) {
        const reed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8 + Math.random() * 0.5, 0.05), reedMat);
        reed.position.set(rx + (Math.random() - 0.5) * 0.3, 0.5, rz + (Math.random() - 0.5) * 0.3);
        reed.rotation.z = (Math.random() - 0.5) * 0.2;
        this.group.add(reed);
      }
    }

    // Subtle blue point light below water
    const waterLight = new THREE.PointLight(0x4488cc, 0.3, 8);
    waterLight.position.set(x, -0.3, z);
    this.group.add(waterLight);
  }

  _buildCampfire(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const stoneMat = M(0x555544);
    const logMat = M(0x664422);

    // Stone ring — 6 blocks in a circle, radius 0.8
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.25, 0.35), stoneMat);
      stone.position.set(x + Math.cos(angle) * 0.8, 0.12, z + Math.sin(angle) * 0.8);
      stone.rotation.y = angle;
      this.group.add(stone);
    }

    // Fire — emissive orange/yellow blocks stacked up
    const fireMat = new THREE.MeshLambertMaterial({
      color: 0xff6622, emissive: 0xff4400, emissiveIntensity: 0.8, flatShading: true,
    });
    const fire1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.3), fireMat);
    fire1.position.set(x, 0.3, z);
    this.group.add(fire1);
    const fire2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, 0.2), fireMat);
    fire2.position.set(x + 0.1, 0.55, z - 0.05);
    this.group.add(fire2);
    const fire3 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.25, 0.15), fireMat);
    fire3.position.set(x - 0.05, 0.7, z + 0.05);
    this.group.add(fire3);

    // Point light
    const fireLight = new THREE.PointLight(0xff8833, 0.8, 12);
    fireLight.position.set(x, 1.0, z);
    this.group.add(fireLight);

    // 4 Log seats around the fire
    const logPositions = [
      { pos: [x - 1.5, 0.15, z], rot: 0 },
      { pos: [x + 1.5, 0.15, z], rot: 0 },
      { pos: [x, 0.15, z - 1.5], rot: Math.PI / 2 },
      { pos: [x, 0.15, z + 1.5], rot: Math.PI / 2 },
    ];
    for (const lp of logPositions) {
      const log = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 0.3), logMat);
      log.position.set(...lp.pos);
      log.rotation.y = lp.rot;
      this.group.add(log);
    }

    // Scattered small stones near fire
    const smallStonePositions = [
      [x + 0.5, z + 1.0], [x - 0.6, z - 0.9], [x + 1.0, z - 0.4],
      [x - 1.1, z + 0.5], [x + 0.3, z - 1.2],
    ];
    for (const [ssx, ssz] of smallStonePositions) {
      const ss = new THREE.Mesh(
        new THREE.BoxGeometry(0.15 + Math.random() * 0.1, 0.1, 0.15 + Math.random() * 0.1),
        M(0x666655)
      );
      ss.position.set(ssx, 0.05, ssz);
      this.group.add(ss);
    }

    // ── COOKING SPIT over fire ──
    const spitMat = M(0x555555);
    // two forked supports
    const spitPostL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), M(0x664422));
    spitPostL.position.set(x - 1.0, 0.5, z);
    this.group.add(spitPostL);
    const spitPostR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.06), M(0x664422));
    spitPostR.position.set(x + 1.0, 0.5, z);
    this.group.add(spitPostR);
    // horizontal spit bar
    const spitBar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.04, 0.04), spitMat);
    spitBar.position.set(x, 1.0, z);
    this.group.add(spitBar);

    // ── POT hanging from the spit ──
    const hangingPot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.25, 0.3), M(0x222222));
    hangingPot.position.set(x, 0.75, z);
    this.group.add(hangingPot);
    const potHanger = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.25, 0.03), M(0x444444));
    potHanger.position.set(x, 0.9, z);
    this.group.add(potHanger);

    // ── MORE EMBERS / SPARKS scattered ──
    const emberMat = new THREE.MeshLambertMaterial({
      color: 0xff6622, emissive: 0xff4400, emissiveIntensity: 0.7, flatShading: true,
    });
    const emberPositions = [
      [x + 0.3, 0.15, z + 0.2], [x - 0.25, 0.12, z - 0.3],
      [x + 0.15, 0.2, z - 0.15], [x - 0.1, 0.18, z + 0.3],
      [x + 0.4, 0.1, z - 0.4], [x - 0.35, 0.14, z + 0.1],
    ];
    for (const [ex, ey, ez] of emberPositions) {
      const ember = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), emberMat);
      ember.position.set(ex, ey, ez);
      this.group.add(ember);
    }

    // ── BEDROLLS near log seats ──
    const bedrollMat = M(0xccaa77);
    const bedroll1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 1.2), bedrollMat);
    bedroll1.position.set(x - 2.2, 0.03, z);
    this.group.add(bedroll1);
    const bedroll2 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 1.2), bedrollMat);
    bedroll2.position.set(x + 2.2, 0.03, z);
    this.group.add(bedroll2);
    // pillow on bedroll 1
    const pillow1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.2), M(0xbb9966));
    pillow1.position.set(x - 2.2, 0.08, z - 0.4);
    this.group.add(pillow1);
  }

  _buildGuardTower(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const stoneMat = M(0x777766);
    const woodMat = M(0x886644);
    const darkMat = M(0x111111);

    // Square stone base / tower body
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3, 6, 3), stoneMat);
    tower.position.set(x, 3, z);
    this.group.add(tower);

    // Crenellations / battlements on top — 4 blocks on corners
    const crenPositions = [
      [x - 1.2, z - 1.2], [x + 1.2, z - 1.2],
      [x - 1.2, z + 1.2], [x + 1.2, z + 1.2],
    ];
    for (const [cx, cz] of crenPositions) {
      const cren = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.6), stoneMat);
      cren.position.set(cx, 6.4, cz);
      this.group.add(cren);
    }

    // Additional battlement blocks along edges
    const battleEdges = [
      [x, z - 1.2], [x, z + 1.2], [x - 1.2, z], [x + 1.2, z],
    ];
    for (const [bx, bz] of battleEdges) {
      const battle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), stoneMat);
      battle.position.set(bx, 6.25, bz);
      this.group.add(battle);
    }

    // Wooden ladder on one side
    const ladderRailL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 6, 0.06), woodMat);
    ladderRailL.position.set(x + 1.55, 3, z - 0.3);
    this.group.add(ladderRailL);
    const ladderRailR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 6, 0.06), woodMat);
    ladderRailR.position.set(x + 1.55, 3, z + 0.3);
    this.group.add(ladderRailR);
    // Rungs
    for (let i = 0; i < 8; i++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.55), woodMat);
      rung.position.set(x + 1.55, 0.5 + i * 0.75, z);
      this.group.add(rung);
    }

    // Windows — dark openings on each side
    const windowPositions = [
      { pos: [x, 4, z + 1.52], geo: [0.5, 0.7, 0.1] },
      { pos: [x, 4, z - 1.52], geo: [0.5, 0.7, 0.1] },
      { pos: [x - 1.52, 4, z], geo: [0.1, 0.7, 0.5] },
      { pos: [x + 1.52, 4, z], geo: [0.1, 0.7, 0.5] },
    ];
    for (const win of windowPositions) {
      const window = new THREE.Mesh(new THREE.BoxGeometry(...win.geo), darkMat);
      window.position.set(...win.pos);
      this.group.add(window);
    }

    // Torch at the top
    const torchPost = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), woodMat);
    torchPost.position.set(x, 7.0, z + 1.2);
    this.group.add(torchPost);
    const flame = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.25, 0.2),
      new THREE.MeshLambertMaterial({ color: 0xff8822, emissive: 0xff6600, emissiveIntensity: 0.8, flatShading: true })
    );
    flame.position.set(x, 7.6, z + 1.2);
    this.group.add(flame);
    const torchLight = new THREE.PointLight(0xff8833, 0.6, 10);
    torchLight.position.set(x, 7.8, z + 1.2);
    this.group.add(torchLight);

    // Collision wallBoxes
    this.wallBoxes.push({ minX: x - 1.5, maxX: x + 1.5, minZ: z - 1.5, maxZ: z + 1.5 });

    // ── FLAG / BANNER at top ──
    const flagPole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 0.06), M(0x886644));
    flagPole.position.set(x, 7.8, z);
    this.group.add(flagPole);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.5, 0.04), M(0xcc3333));
    flag.position.set(x + 0.4, 8.5, z);
    this.group.add(flag);
    // flag emblem
    const flagEmblem = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.05), M(0xddcc44));
    flagEmblem.position.set(x + 0.4, 8.5, z + 0.02);
    this.group.add(flagEmblem);

    // ── ARROW SLITS on walls ──
    const slitMat = M(0x111111);
    // front wall slits
    const slit1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.1), slitMat);
    slit1.position.set(x - 0.6, 2.5, z + 1.52);
    this.group.add(slit1);
    const slit2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.1), slitMat);
    slit2.position.set(x + 0.6, 2.5, z + 1.52);
    this.group.add(slit2);
    // back wall slits
    const slit3 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.1), slitMat);
    slit3.position.set(x - 0.6, 2.5, z - 1.52);
    this.group.add(slit3);
    const slit4 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.1), slitMat);
    slit4.position.set(x + 0.6, 2.5, z - 1.52);
    this.group.add(slit4);
    // left wall slit
    const slit5 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.12), slitMat);
    slit5.position.set(x - 1.52, 2.5, z - 0.5);
    this.group.add(slit5);
    // right wall slit
    const slit6 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.12), slitMat);
    slit6.position.set(x + 1.52, 2.5, z + 0.5);
    this.group.add(slit6);

    // ── QUIVER of arrows leaning against wall ──
    // quiver body
    const quiver = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.8, 0.15), M(0x664433));
    quiver.position.set(x - 1.2, 0.45, z - 1.2);
    quiver.rotation.z = 0.15;
    this.group.add(quiver);
    // arrow shafts sticking out
    for (let i = 0; i < 3; i++) {
      const arrow = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), M(0x886644));
      arrow.position.set(x - 1.2 + (i - 1) * 0.05, 1.0, z - 1.2);
      arrow.rotation.z = 0.15;
      this.group.add(arrow);
      // feathered tip
      const feather = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.02), M(0xcccccc));
      feather.position.set(x - 1.2 + (i - 1) * 0.05, 1.25, z - 1.2);
      feather.rotation.z = 0.15;
      this.group.add(feather);
    }
  }

  _buildCarpetStall(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const frameMat = M(0x664433);

    // Wooden frame / rack
    const framePostL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.5, 0.15), frameMat);
    framePostL.position.set(x - 1.5, 1.75, z);
    this.group.add(framePostL);
    const framePostR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3.5, 0.15), frameMat);
    framePostR.position.set(x + 1.5, 1.75, z);
    this.group.add(framePostR);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.12), frameMat);
    frameTop.position.set(x, 3.5, z);
    this.group.add(frameTop);

    // Hanging carpets with different colors and patterns
    const carpetData = [
      { color: 0xaa3333, accent: 0xddaa44, cx: x - 0.9 },
      { color: 0x3333aa, accent: 0xcccc44, cx: x - 0.1 },
      { color: 0xcc9933, accent: 0x553311, cx: x + 0.7 },
      { color: 0x336633, accent: 0xaacc66, cx: x + 1.3 },
    ];
    for (const cd of carpetData) {
      const carpet = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.0, 0.04), M(cd.color));
      carpet.position.set(cd.cx, 2.4, z);
      this.group.add(carpet);
      // Pattern decoration — small contrasting stripe
      const pattern1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.05), M(cd.accent));
      pattern1.position.set(cd.cx, 2.8, z + 0.02);
      this.group.add(pattern1);
      const pattern2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.05), M(cd.accent));
      pattern2.position.set(cd.cx, 2.2, z + 0.02);
      this.group.add(pattern2);
      const pattern3 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.05), M(cd.accent));
      pattern3.position.set(cd.cx, 2.5, z + 0.02);
      this.group.add(pattern3);
    }

    // Rolled-up carpet on the ground
    const rolled = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 0.25), M(0xaa5533));
    rolled.position.set(x, 0.12, z + 1.0);
    this.group.add(rolled);

    // Small rug on the ground in front
    const rug = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.03, 1.5), M(0xcc7744));
    rug.position.set(x, 0.02, z + 1.8);
    this.group.add(rug);

    // Collision for frame posts
    this.wallBoxes.push({ minX: x - 1.6, maxX: x - 1.4, minZ: z - 0.1, maxZ: z + 0.1 });
    this.wallBoxes.push({ minX: x + 1.4, maxX: x + 1.6, minZ: z - 0.1, maxZ: z + 0.1 });
  }

  _buildSphinx(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const sandstoneMat = M(0xc2a355);
    const faceMat = M(0x886633);
    const baseMat = M(0xaa9955);

    // Stone base / pedestal
    const base = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.4, 5.5), baseMat);
    base.position.set(x, 0.2, z);
    this.group.add(base);

    // Body — rectangular, lying flat
    const body = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 4), sandstoneMat);
    body.position.set(x, 1.0, z);
    this.group.add(body);

    // Front paws extending forward
    const pawL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 1.5), sandstoneMat);
    pawL.position.set(x - 1.0, 0.65, z + 2.5);
    this.group.add(pawL);
    const pawR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 1.5), sandstoneMat);
    pawR.position.set(x + 1.0, 0.65, z + 2.5);
    this.group.add(pawR);

    // Head on top
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.0), sandstoneMat);
    head.position.set(x, 2.1, z + 1.2);
    this.group.add(head);

    // Pharaoh headdress — stepped boxes flanking the head
    const dressL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.3, 0.8), sandstoneMat);
    dressL.position.set(x - 0.7, 2.0, z + 1.2);
    this.group.add(dressL);
    const dressR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.3, 0.8), sandstoneMat);
    dressR.position.set(x + 0.7, 2.0, z + 1.2);
    this.group.add(dressR);
    // Top of headdress
    const dressTop = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.3, 1.0), sandstoneMat);
    dressTop.position.set(x, 2.75, z + 1.2);
    this.group.add(dressTop);

    // Face features — eyes and nose stripe
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.1), faceMat);
    eyeL.position.set(x - 0.25, 2.2, z + 1.76);
    this.group.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.1), faceMat);
    eyeR.position.set(x + 0.25, 2.2, z + 1.76);
    this.group.add(eyeR);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.1), faceMat);
    nose.position.set(x, 2.05, z + 1.76);
    this.group.add(nose);

    // Collision for the sphinx body
    this.wallBoxes.push({ minX: x - 2.25, maxX: x + 2.25, minZ: z - 2.75, maxZ: z + 3.25 });

    // ── WEATHERING / EROSION detail ──
    const weatherMat = M(0x998844);
    const weatherPatches = [
      [x - 1.0, 1.2, z + 0.5, 0.4, 0.25, 0.1],
      [x + 0.8, 0.8, z - 1.0, 0.5, 0.2, 0.1],
      [x - 0.5, 1.5, z - 1.5, 0.3, 0.3, 0.1],
      [x + 1.2, 1.0, z + 1.0, 0.35, 0.2, 0.1],
    ];
    for (const [wx, wy, wz, ww, wh, wd] of weatherPatches) {
      const patch = new THREE.Mesh(new THREE.BoxGeometry(ww, wh, wd), weatherMat);
      patch.position.set(wx, wy, wz);
      this.group.add(patch);
    }

    // ── HIEROGLYPH CARVINGS on base ──
    const glyphMat = M(0xddaa33);
    // front side of pedestal
    for (let i = 0; i < 5; i++) {
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.05), glyphMat);
      glyph.position.set(x - 1.5 + i * 0.7, 0.2, z + 2.78);
      this.group.add(glyph);
    }
    // left side of pedestal
    for (let i = 0; i < 4; i++) {
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.15), glyphMat);
      glyph.position.set(x - 2.28, 0.2, z - 1.5 + i * 0.8);
      this.group.add(glyph);
    }
    // right side of pedestal
    for (let i = 0; i < 4; i++) {
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.15), glyphMat);
      glyph.position.set(x + 2.28, 0.2, z - 1.5 + i * 0.8);
      this.group.add(glyph);
    }

    // ── CRACKED / MISSING NOSE detail ──
    // Small chip/crack near nose area
    const crackMat2 = M(0x886633);
    const noseCrack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.12), crackMat2);
    noseCrack.position.set(x + 0.06, 2.0, z + 1.78);
    this.group.add(noseCrack);
    // damage mark under nose
    const noseDamage = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.08), M(0x776633));
    noseDamage.position.set(x, 1.92, z + 1.78);
    this.group.add(noseDamage);
  }

  _buildSmallWell(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    // Small stone ring — 6 blocks at radius 0.6
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.6, 0.45), M(0x888877));
      block.position.set(x + Math.cos(angle) * 0.6, 0.3, z + Math.sin(angle) * 0.6);
      this.group.add(block);
    }
    // Dark water inside
    const water = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), M(0x223344));
    water.position.set(x, 0.08, z);
    this.group.add(water);
    // Collision
    this.wallBoxes.push({ minX: x - 0.85, maxX: x + 0.85, minZ: z - 0.85, maxZ: z + 0.85 });
  }

  _buildHut(x, z, rotation) {
    const M = (c) => pixelMat(c, 'wood');
    const wallMat = M(0xaa9966);
    const roofMat = M(0x886644);
    const doorMat = M(0x221100);
    const matMat = M(0xcc8844);

    const hutGroup = new THREE.Group();
    hutGroup.position.set(x, 0, z);
    hutGroup.rotation.y = rotation;

    // 3 Walls (open front, facing +z local)
    // Back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(3, 2.5, 0.3), wallMat);
    backWall.position.set(0, 1.25, -1.35);
    hutGroup.add(backWall);

    // Left wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.5, 3), wallMat);
    leftWall.position.set(-1.35, 1.25, 0);
    hutGroup.add(leftWall);

    // Right wall
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.5, 3), wallMat);
    rightWall.position.set(1.35, 1.25, 0);
    hutGroup.add(rightWall);

    // Flat roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.2, 3.5), roofMat);
    roof.position.set(0, 2.6, 0);
    hutGroup.add(roof);

    // Dark doorway opening (on the open front side)
    const doorway = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.8, 0.1), doorMat);
    doorway.position.set(0, 0.9, 1.35);
    hutGroup.add(doorway);

    // Small window hole on left side
    const windowHole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.5), doorMat);
    windowHole.position.set(-1.4, 1.6, -0.3);
    hutGroup.add(windowHole);

    // Mat / rug at entrance
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 0.8), matMat);
    mat.position.set(0, 0.02, 1.9);
    hutGroup.add(mat);

    // ── POTTERY / VASE outside entrance ──
    const potColor = M(0xcc6644);
    const vase1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), potColor);
    vase1.position.set(0.7, 0.15, 1.9);
    hutGroup.add(vase1);
    const vase1Neck = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.12), potColor);
    vase1Neck.position.set(0.7, 0.35, 1.9);
    hutGroup.add(vase1Neck);
    const vase2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.25, 0.18), M(0xbb5533));
    vase2.position.set(-0.7, 0.12, 1.9);
    hutGroup.add(vase2);

    // ── SMALL WINDOW AWNING / SHADE ──
    const awning = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.7), M(0x886644));
    awning.position.set(-1.45, 2.0, -0.3);
    hutGroup.add(awning);

    // ── INTERIOR visible through door ──
    // simple bed/mat on floor
    const bedMat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, 1.0), M(0xcc8844));
    bedMat.position.set(-0.5, 0.05, -0.5);
    hutGroup.add(bedMat);
    // blanket
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.5), M(0x996633));
    blanket.position.set(-0.5, 0.08, -0.3);
    hutGroup.add(blanket);
    // pot inside
    const insidePot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.2), M(0x553322));
    insidePot.position.set(0.6, 0.09, -0.8);
    hutGroup.add(insidePot);

    this.group.add(hutGroup);

    // Collision wallBox — AABB covering the whole hut footprint
    // We need to compute the axis-aligned bounding box after rotation
    const halfW = 1.75;
    const halfD = 1.75;
    const corners = [
      [-halfW, -halfD], [-halfW, halfD], [halfW, -halfD], [halfW, halfD],
    ];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    for (const [cx, cz] of corners) {
      const rx = cx * cosR - cz * sinR + x;
      const rz = cx * sinR + cz * cosR + z;
      minX = Math.min(minX, rx);
      maxX = Math.max(maxX, rx);
      minZ = Math.min(minZ, rz);
      maxZ = Math.max(maxZ, rz);
    }
    this.wallBoxes.push({ minX, maxX, minZ, maxZ });
  }

  _buildMarketStalls(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const wood = M(0x886644);
    const woodDk = M(0x664433);

    // Ground carpet under stalls
    const carpet = new THREE.Mesh(new THREE.BoxGeometry(8, 0.03, 6), M(0xcc7744));
    carpet.position.set(x, 0.02, z);
    this.group.add(carpet);
    const carpetStripe = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.04, 0.4), M(0xaa5533));
    carpetStripe.position.set(x, 0.03, z);
    this.group.add(carpetStripe);

    const stalls = [
      { ox: -2.5, oz: 0, canopyColor: 0x3355aa, wareType: 'pottery' },
      { ox: 0, oz: 0, canopyColor: 0xaa3333, wareType: 'jewelry' },
      { ox: 2.5, oz: 0, canopyColor: 0x33aa55, wareType: 'tools' },
    ];
    for (const stall of stalls) {
      const sx = x + stall.ox;
      const sz = z + stall.oz;
      for (const [ppx, ppz] of [[-0.8, -1.2], [0.8, -1.2], [-0.8, 1.2], [0.8, 1.2]]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 3, 0.15), woodDk);
        post.position.set(sx + ppx, 1.5, sz + ppz);
        this.group.add(post);
      }
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.1, 3.0), M(stall.canopyColor));
      canopy.position.set(sx, 3.0, sz);
      this.group.add(canopy);
      const stripeColor = stall.canopyColor === 0x3355aa ? 0x224488 : (stall.canopyColor === 0xaa3333 ? 0x882222 : 0x228833);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 0.5), M(stripeColor));
      stripe.position.set(sx, 3.06, sz);
      this.group.add(stripe);
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 2.0), wood);
      table.position.set(sx, 0.4, sz);
      this.group.add(table);
      const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 2.2), woodDk);
      tableTop.position.set(sx, 0.84, sz);
      this.group.add(tableTop);
      if (stall.wareType === 'pottery') {
        for (let i = 0; i < 4; i++) {
          const pot = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.3 + Math.random() * 0.15, 0.25), M(0xbb6633));
          pot.position.set(sx - 0.5 + i * 0.35, 1.05, sz - 0.3);
          this.group.add(pot);
        }
        const bigPot = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.4), M(0xcc7744));
        bigPot.position.set(sx + 0.3, 1.1, sz + 0.4);
        this.group.add(bigPot);
      } else if (stall.wareType === 'jewelry') {
        for (let i = 0; i < 3; i++) {
          const gold = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.15), M(0xddaa33));
          gold.position.set(sx - 0.3 + i * 0.3, 0.93, sz - 0.3);
          this.group.add(gold);
        }
        const gemColors = [0xcc3344, 0x3388cc, 0x33cc66];
        for (let i = 0; i < 3; i++) {
          const gem = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), M(gemColors[i]));
          gem.position.set(sx - 0.2 + i * 0.25, 0.93, sz + 0.3);
          this.group.add(gem);
        }
      } else {
        for (let i = 0; i < 3; i++) {
          const tool = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), M(0x888899));
          tool.position.set(sx - 0.3 + i * 0.3, 1.1, sz);
          this.group.add(tool);
          const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.06), M(0x664433));
          handle.position.set(sx - 0.3 + i * 0.3, 1.45, sz);
          this.group.add(handle);
        }
      }
      this.wallBoxes.push({ minX: sx - 0.9, maxX: sx + 0.9, minZ: sz - 1.1, maxZ: sz + 1.1 });
    }
  }

  _buildGarden(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const soil = M(0x553311);
    const fenceMat = M(0x886644);
    const gardenW = 5;
    const gardenD = 4;
    const fencePostPositions = [];
    for (let i = -gardenW / 2; i <= gardenW / 2; i += 1.25) {
      fencePostPositions.push([x + i, z - gardenD / 2]);
      fencePostPositions.push([x + i, z + gardenD / 2]);
    }
    for (let j = -gardenD / 2 + 1.25; j < gardenD / 2; j += 1.25) {
      fencePostPositions.push([x - gardenW / 2, z + j]);
      fencePostPositions.push([x + gardenW / 2, z + j]);
    }
    for (const [fp_x, fp_z] of fencePostPositions) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 0.08), fenceMat);
      post.position.set(fp_x, 0.3, fp_z);
      this.group.add(post);
    }
    const fenceRails = [
      { pos: [x, 0.35, z - gardenD / 2], geo: [gardenW, 0.06, 0.06] },
      { pos: [x, 0.35, z + gardenD / 2], geo: [gardenW, 0.06, 0.06] },
      { pos: [x - gardenW / 2, 0.35, z], geo: [0.06, 0.06, gardenD] },
      { pos: [x + gardenW / 2, 0.35, z], geo: [0.06, 0.06, gardenD] },
    ];
    for (const r of fenceRails) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(...r.geo), fenceMat);
      rail.position.set(...r.pos);
      this.group.add(rail);
    }
    const beds = [
      { bx: x - 1.2, bz: z - 0.5, bw: 1.8, bd: 1.2 },
      { bx: x + 1.2, bz: z - 0.5, bw: 1.8, bd: 1.2 },
      { bx: x, bz: z + 1.0, bw: 3.5, bd: 1.0 },
    ];
    for (const bed of beds) {
      const soilBed = new THREE.Mesh(new THREE.BoxGeometry(bed.bw, 0.2, bed.bd), soil);
      soilBed.position.set(bed.bx, 0.1, bed.bz);
      this.group.add(soilBed);
      const plantCount = Math.floor(bed.bw * 2);
      for (let i = 0; i < plantCount; i++) {
        const plantH = 0.2 + Math.random() * 0.4;
        const plant = new THREE.Mesh(new THREE.BoxGeometry(0.12, plantH, 0.12), M(0x33aa33));
        plant.position.set(bed.bx - bed.bw / 2 + 0.2 + i * (bed.bw - 0.4) / Math.max(plantCount - 1, 1), 0.2 + plantH / 2, bed.bz + (Math.random() - 0.5) * (bed.bd * 0.5));
        this.group.add(plant);
      }
    }
    const flowerData = [
      { fx: x - 1.5, fz: z + 0.8, color: 0xcc3333 },
      { fx: x - 0.8, fz: z + 1.2, color: 0xdddd33 },
      { fx: x + 0.5, fz: z + 1.3, color: 0x9933cc },
      { fx: x + 1.3, fz: z + 0.9, color: 0xffffff },
      { fx: x - 0.3, fz: z + 0.7, color: 0xcc3333 },
      { fx: x + 0.8, fz: z + 1.1, color: 0xdddd33 },
    ];
    for (const f of flowerData) {
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.35, 0.03), M(0x338833));
      stem.position.set(f.fx, 0.38, f.fz);
      this.group.add(stem);
      const flower = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), M(f.color));
      flower.position.set(f.fx, 0.6, f.fz);
      this.group.add(flower);
    }
    const canBody = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.2, 0.15), M(0x667766));
    canBody.position.set(x + 2.0, 0.1, z - 1.2);
    this.group.add(canBody);
    const canSpout = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.06, 0.06), M(0x556655));
    canSpout.position.set(x + 2.15, 0.18, z - 1.2);
    canSpout.rotation.z = -0.3;
    this.group.add(canSpout);
    const canHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.04), M(0x556655));
    canHandle.position.set(x + 1.9, 0.25, z - 1.2);
    this.group.add(canHandle);
  }

  _buildFountain(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const stone = M(0x888877);
    const stoneDk = M(0x777766);
    const baseRadius = 1.5;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), stone);
      block.position.set(x + Math.cos(angle) * baseRadius, 0.25, z + Math.sin(angle) * baseRadius);
      block.rotation.y = angle;
      this.group.add(block);
    }
    const pool = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 2.4), M(0x2255aa));
    pool.position.set(x, 0.15, z);
    this.group.add(pool);
    const pillarBase = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.6), stoneDk);
    pillarBase.position.set(x, 0.65, z);
    this.group.add(pillarBase);
    const pillarMid = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.0, 0.4), stone);
    pillarMid.position.set(x, 1.55, z);
    this.group.add(pillarMid);
    const pillarTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.5), stoneDk);
    pillarTop.position.set(x, 2.2, z);
    this.group.add(pillarTop);
    for (let i = 0; i < 4; i++) {
      const accAngle = (i / 4) * Math.PI * 2;
      const accent = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 0.12), M(0x999988));
      accent.position.set(x + Math.cos(accAngle) * 0.25, 1.3, z + Math.sin(accAngle) * 0.25);
      this.group.add(accent);
    }
    const basin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.8), M(0x3366bb));
    basin.position.set(x, 2.4, z);
    this.group.add(basin);
    for (let i = 0; i < 4; i++) {
      const streamAngle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const stream = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.08), M(0x4488cc));
      stream.position.set(x + Math.cos(streamAngle) * 0.35, 1.2, z + Math.sin(streamAngle) * 0.35);
      this.group.add(stream);
    }
    const waterLight = new THREE.PointLight(0x4488ff, 0.5, 8);
    waterLight.position.set(x, 0.0, z);
    this.group.add(waterLight);
    this.wallBoxes.push({ minX: x - 1.8, maxX: x + 1.8, minZ: z - 1.8, maxZ: z + 1.8 });
  }

  _buildStableArea(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const wood = M(0x886644);
    const woodDk = M(0x664433);
    const hay = M(0xccbb66);
    const fenceMat = M(0x775533);
    // back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.3), wood);
    backWall.position.set(x, 1.5, z - 2.5);
    this.group.add(backWall);
    this.wallBoxes.push({ minX: x - 3, maxX: x + 3, minZ: z - 2.65, maxZ: z - 2.35 });
    // left wall
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 4), wood);
    leftWall.position.set(x - 3, 1.5, z - 0.5);
    this.group.add(leftWall);
    this.wallBoxes.push({ minX: x - 3.15, maxX: x - 2.85, minZ: z - 2.5, maxZ: z + 1.5 });
    // right wall
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 3, 4), wood);
    rightWall.position.set(x + 3, 1.5, z - 0.5);
    this.group.add(rightWall);
    this.wallBoxes.push({ minX: x + 2.85, maxX: x + 3.15, minZ: z - 2.5, maxZ: z + 1.5 });
    // roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.2, 4.5), woodDk);
    roof.position.set(x, 3.1, z - 0.5);
    this.group.add(roof);
    // hay bales
    const hayPositions = [[x - 2, 0.3, z - 1.8, 1.0, 0.6, 0.8], [x - 2, 0.9, z - 1.8, 0.8, 0.5, 0.7], [x + 2, 0.3, z - 1.8, 1.0, 0.6, 0.8], [x - 0.5, 0.3, z - 2.0, 0.8, 0.6, 0.6]];
    for (const [hx, hy, hz, hw, hh, hd] of hayPositions) {
      const bale = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), hay);
      bale.position.set(hx, hy, hz);
      this.group.add(bale);
    }
    // feeding trough
    const trough = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 0.4), woodDk);
    trough.position.set(x, 0.35, z - 0.5);
    this.group.add(trough);
    for (const lx of [-1.0, 1.0]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), woodDk);
      leg.position.set(x + lx, 0.1, z - 0.5);
      this.group.add(leg);
    }
    // fence pen
    const penPosts = [[x - 3, z + 1.5], [x - 1.5, z + 1.5], [x, z + 1.5], [x + 1.5, z + 1.5], [x + 3, z + 1.5], [x - 3, z + 4], [x - 1.5, z + 4], [x, z + 4], [x + 1.5, z + 4], [x + 3, z + 4], [x - 3, z + 2.5], [x - 3, z + 3.5], [x + 3, z + 2.5], [x + 3, z + 3.5]];
    for (const [fp_x, fp_z] of penPosts) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), fenceMat);
      post.position.set(fp_x, 0.5, fp_z);
      this.group.add(post);
    }
    const penRails = [
      { pos: [x, 0.5, z + 1.5], geo: [6, 0.08, 0.08] },
      { pos: [x, 0.5, z + 4], geo: [6, 0.08, 0.08] },
      { pos: [x - 3, 0.5, z + 2.75], geo: [0.08, 0.08, 2.5] },
      { pos: [x + 3, 0.5, z + 2.75], geo: [0.08, 0.08, 2.5] },
    ];
    for (const pr of penRails) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(...pr.geo), fenceMat);
      rail.position.set(...pr.pos);
      this.group.add(rail);
    }
    // blocky camels
    for (const camelOx of [-1.0, 1.5]) {
      const cx = x + camelOx;
      const cz = z + 2.8;
      const tan = M(0xccaa77);
      const tanDk = M(0xbb9966);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 1.2), tan);
      body.position.set(cx, 1.0, cz);
      this.group.add(body);
      const hump = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.4), tanDk);
      hump.position.set(cx, 1.45, cz);
      this.group.add(hump);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 0.25), tan);
      neck.position.set(cx, 1.3, cz + 0.55);
      neck.rotation.x = -0.3;
      this.group.add(neck);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.3), tanDk);
      head.position.set(cx, 1.6, cz + 0.8);
      this.group.add(head);
      for (const [lox, loz] of [[-0.25, -0.4], [0.25, -0.4], [-0.25, 0.4], [0.25, 0.4]]) {
        const camelLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.7, 0.15), tan);
        camelLeg.position.set(cx + lox, 0.35, cz + loz);
        this.group.add(camelLeg);
      }
    }
  }

  _buildArchway(x, z, rotation) {
    const M = (c) => pixelMat(c, 'wood');
    const stone = M(0x999988);
    const stoneDk = M(0x777766);
    const archGroup = new THREE.Group();
    archGroup.position.set(x, 0, z);
    archGroup.rotation.y = rotation;
    // left pillar
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4, 0.6), stone);
    pillarL.position.set(-1.5, 2, 0);
    archGroup.add(pillarL);
    const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.8), stoneDk);
    baseL.position.set(-1.5, 0.15, 0);
    archGroup.add(baseL);
    const capL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.8), stoneDk);
    capL.position.set(-1.5, 4.1, 0);
    archGroup.add(capL);
    // right pillar
    const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4, 0.6), stone);
    pillarR.position.set(1.5, 2, 0);
    archGroup.add(pillarR);
    const baseR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.8), stoneDk);
    baseR.position.set(1.5, 0.15, 0);
    archGroup.add(baseR);
    const capR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.2, 0.8), stoneDk);
    capR.position.set(1.5, 4.1, 0);
    archGroup.add(capR);
    // arch top
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.4, 0.6), stone);
    archTop.position.set(0, 4.4, 0);
    archGroup.add(archTop);
    const step1L = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.5), stoneDk);
    step1L.position.set(-1.0, 4.75, 0);
    archGroup.add(step1L);
    const step1R = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.3, 0.5), stoneDk);
    step1R.position.set(1.0, 4.75, 0);
    archGroup.add(step1R);
    const archCrown = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.5), stone);
    archCrown.position.set(0, 4.75, 0);
    archGroup.add(archCrown);
    // hanging lantern
    const lanternChain = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.04), M(0x555555));
    lanternChain.position.set(0, 4.0, 0);
    archGroup.add(lanternChain);
    const lanternBody = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.25, 0.2), new THREE.MeshLambertMaterial({ color: 0xffcc44, emissive: 0xffaa22, emissiveIntensity: 0.6, flatShading: true }));
    lanternBody.position.set(0, 3.65, 0);
    archGroup.add(lanternBody);
    const lanternCap = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 0.25), M(0x555555));
    lanternCap.position.set(0, 3.8, 0);
    archGroup.add(lanternCap);
    const lanternLight = new THREE.PointLight(0xffaa44, 0.4, 8);
    lanternLight.position.set(0, 3.6, 0);
    archGroup.add(lanternLight);
    this.group.add(archGroup);
    // collision for pillars
    const cosR = Math.cos(rotation);
    const sinR = Math.sin(rotation);
    for (const px of [-1.5, 1.5]) {
      const worldX = px * cosR + x;
      const worldZ = px * sinR + z;
      this.wallBoxes.push({ minX: worldX - 0.4, maxX: worldX + 0.4, minZ: worldZ - 0.4, maxZ: worldZ + 0.4 });
    }
  }

  _buildNoticeBoard(x, z) {
    const M = (c) => pixelMat(c, 'wood');
    const wood = M(0x886644);
    const woodDk = M(0x664433);
    // two posts
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.5, 0.15), woodDk);
    postL.position.set(x - 0.8, 1.25, z);
    this.group.add(postL);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.5, 0.15), woodDk);
    postR.position.set(x + 0.8, 1.25, z);
    this.group.add(postR);
    // main board
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.2, 0.1), wood);
    board.position.set(x, 1.6, z);
    this.group.add(board);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.12), woodDk);
    frameTop.position.set(x, 2.24, z);
    this.group.add(frameTop);
    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.12), woodDk);
    frameBot.position.set(x, 0.96, z);
    this.group.add(frameBot);
    // small roof
    const roofBoard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.6), woodDk);
    roofBoard.position.set(x, 2.5, z + 0.1);
    roofBoard.rotation.x = -0.15;
    this.group.add(roofBoard);
    // parchment squares
    const parchmentColors = [0xeeddbb, 0xddccaa, 0xccbb99, 0xeeddcc, 0xddcc88];
    const parchmentPositions = [[x - 0.5, 1.8, z + 0.07, 0.35, 0.3], [x + 0.3, 1.7, z + 0.07, 0.3, 0.35], [x - 0.2, 1.35, z + 0.07, 0.4, 0.25], [x + 0.5, 1.5, z + 0.07, 0.25, 0.3], [x + 0.0, 1.9, z + 0.07, 0.3, 0.2]];
    for (let i = 0; i < parchmentPositions.length; i++) {
      const [ppx, ppy, ppz, ppw, pph] = parchmentPositions[i];
      const parchment = new THREE.Mesh(new THREE.BoxGeometry(ppw, pph, 0.02), M(parchmentColors[i]));
      parchment.position.set(ppx, ppy, ppz);
      parchment.rotation.z = (Math.random() - 0.5) * 0.15;
      this.group.add(parchment);
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.04), M(0x555555));
      pin.position.set(ppx, ppy + pph * 0.35, ppz + 0.02);
      this.group.add(pin);
    }
    this.wallBoxes.push({ minX: x - 0.9, maxX: x + 0.9, minZ: z - 0.15, maxZ: z + 0.15 });
  }

  /** Get shop key if player is near a shop door */
  getShopAt(playerPos) {
    for (const sz of this.shopZones) {
      if (playerPos.distanceTo(sz.position) < sz.radius) {
        return sz.shopKey;
      }
    }
    return null;
  }

  /** Check if player is near the dungeon portal */
  isAtPortal(playerPos) {
    return this.portalZone && playerPos.distanceTo(this.portalZone.position) < this.portalZone.radius;
  }

  remove() {
    this.scene.remove(this.group);
  }
}
