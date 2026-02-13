import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { createWeaponMesh } from './Weapons.js';
import { pixelMat } from './PixelTextures.js';

const _forward = new THREE.Vector3();
const _right   = new THREE.Vector3();
const _move    = new THREE.Vector3();
const _face    = new THREE.Vector3();

export class Player {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera; // OrbitCamera

    // stats
    this.maxHp = CONFIG.PLAYER_MAX_HP;
    this.health = this.maxHp;
    this.money = 0;
    this.weaponKey = CONFIG.STARTER_WEAPON;
    this.weapon = { ...CONFIG.WEAPONS[this.weaponKey] };
    this.armorKey = CONFIG.STARTER_ARMOR;
    this.armor = { ...CONFIG.ARMORS[this.armorKey] };
    this.mapFragments = 0;
    this.inventory = []; // consumable items: { id, name, effect, value }

    // dash
    this.dashCharges = CONFIG.DASH_CHARGES;
    this.dashTimer = 0;        // active dash remaining
    this.dashRechargeTimer = 0;
    this.dashDir = new THREE.Vector3();

    // dodge (sidestep)
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeDir = new THREE.Vector3();
    this._dodgeSide = 1; // alternates left/right

    // jump
    this.jumpVelocity = 0;
    this.isGrounded = true;
    this._landTimer = 0;         // landing recovery animation timer

    // block
    this.isBlocking = false;

    // attack
    this.attackCooldown = 0;
    this.isAttacking = false;
    this.attackTimer = 0;
    this._swingPhase = 0;    // 0=none, 1=windup, 2=slash, 3=follow-through, 4=recover
    this._swingTime = 0;
    this._swingDir = 1;      // alternates 1 / -1 for left/right swings

    // invulnerability flash
    this.iFrames = 0;

    // animation state
    this._walkCycle = 0;   // oscillator for walk
    this._idleTime = 0;    // oscillator for idle breathing
    this._isMoving = false;
    this._moveBlend = 0;   // 0=idle, 1=moving (smooth blend)
    this._headBob = 0;     // separate head oscillator
    this._leanAngle = 0;   // torso forward lean
    this.bonusDamage = 0;
    this._poisonTimer = 0;
    this.speedMult = 1.0;
    this._speedTimer = 0;

    // Sobek abilities (unlocked after defeating Sobek)
    this.hasSobekName = false;    // unlocked flag
    this.mountActive = false;     // Z key held
    this.mountCooldown = 0;       // cooldown after releasing mount
    this.mountMesh = null;        // crocodile mount mesh
    this.summonCooldown = 0;      // X ability cooldown
    this.summonActive = false;    // crocs currently summoned
    this.summonTimer = 0;         // remaining duration of summoned crocs
    this.summonedCrocs = [];      // reference to summoned crocodile meshes

    // Anubis abilities (unlocked after defeating Anubis)
    this.hasAnubisName = false;
    this.earthquakeCooldown = 0;
    this.screamCooldown = 0;

    // Selket abilities (unlocked after defeating Selket)
    this.hasSelketName = false;
    this.tailBeamCooldown = 0;
    this.pincerSlamCooldown = 0;

    // Seth abilities (unlocked after defeating Seth, dungeon 20)
    this.hasSethName = false;
    this.meteorCooldown = 0;
    this.meteorHoldTime = 0;
    this.sandCataCooldown = 0;
    this.crownCooldown = 0;
    this.crownActive = false;
    this.crownTimer = 0;
    this.dashPenaltyTimer = 0;

    // Horus abilities (unlocked after defeating Horus, dungeon 20)
    this.hasHorusName = false;
    this.eclipseCooldown = 0;
    this.judgmentCooldown = 0;
    this.constellationCooldown = 0;

    // build mesh
    this.mesh = this._buildMesh();
    this.mesh.position.set(0, 0, 0);
    scene.add(this.mesh);

    // weapon mesh reference
    this.weaponMeshGroup = null;
    this._equipWeaponMesh();

    // shield mesh — strapped to left forearm
    this.shieldMesh = this._buildShield();
    this.shieldMesh.position.set(0.04, -0.34, 0.14);
    this.shieldMesh.rotation.y = 0.15;
    this.leftArm.add(this.shieldMesh);

    // left arm guard position
    this.leftArm.rotation.x = -0.7;
  }

  /* ── mesh builders ── */

  _buildMesh() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'metal');
    const c = this.armor.colors;
    const armor     = M(c.armor);
    const armorLt   = M(c.armorLight);
    const armorDk   = M(c.armorDark);
    const accent    = M(c.accent);
    const visorMat  = M(c.visor);
    const metalTrim = M(c.metal);

    // ── UPPER BODY GROUP (bobs during idle breathing) ──
    this.upperBody = new THREE.Group();
    g.add(this.upperBody);

    // ── HELMET ── 14 pieces
    // Main helmet shell
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), armor);
    helmet.position.y = 1.62;
    this.upperBody.add(helmet);
    // Face plate — protrudes 0.06 forward, clearly visible depth
    const facePlate = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.24, 0.06), armorLt);
    facePlate.position.set(0, 1.60, 0.21);
    this.upperBody.add(facePlate);
    // Cheek guards — angular jaw profile, breaks up the box
    const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.12), armorDk);
    cheekL.position.set(-0.19, 1.55, 0.06);
    this.upperBody.add(cheekL);
    const cheekR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.12), armorDk);
    cheekR.position.set(0.19, 1.55, 0.06);
    this.upperBody.add(cheekR);
    // Central crest — prominent metallic ridge
    const helmetCrest = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.10, 0.40), metalTrim);
    helmetCrest.position.y = 1.84;
    this.upperBody.add(helmetCrest);
    // Top cap — lighter surface
    const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.03, 0.30), armorLt);
    topCap.position.y = 1.79;
    this.upperBody.add(topCap);
    // Visor frame — metallic bar creates depth above slit
    const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.02, 0.04), metalTrim);
    visorFrame.position.set(0, 1.68, 0.25);
    this.upperBody.add(visorFrame);
    // T-visor: horizontal slit — pushed forward on face plate
    const visorH = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.06), visorMat);
    visorH.position.set(0, 1.65, 0.23);
    this.upperBody.add(visorH);
    // T-visor: vertical drop
    const visorV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.10, 0.06), visorMat);
    visorV.position.set(0, 1.58, 0.23);
    this.upperBody.add(visorV);
    // Glowing eyes — recessed behind visor for layered depth
    const eyeGlow = new THREE.MeshLambertMaterial({ color: 0xff2200, emissive: 0xdd1100, emissiveIntensity: 0.9, flatShading: true });
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.04), eyeGlow);
    eyeL.position.set(-0.07, 1.65, 0.20);
    this.upperBody.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.04), eyeGlow);
    eyeR.position.set(0.07, 1.65, 0.20);
    this.upperBody.add(eyeR);
    // Chin guard — thick, protective
    const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.14), armorDk);
    chinGuard.position.set(0, 1.43, 0.10);
    this.upperBody.add(chinGuard);
    // Neck guard — rear protection, extends down
    const neckGuard = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.14, 0.06), armorDk);
    neckGuard.position.set(0, 1.44, -0.19);
    this.upperBody.add(neckGuard);

    // ── TORSO ── 15 pieces
    // Core body
    const torsoCore = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.56, 0.42), armorDk);
    torsoCore.position.y = 1.08;
    this.upperBody.add(torsoCore);
    // Chest plate — protrudes 0.05+ forward, clearly reads as armor
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.34, 0.08), armorLt);
    chestPlate.position.set(0, 1.14, 0.23);
    this.upperBody.add(chestPlate);
    // Chest plate bottom lip — metallic seam, visible edge
    const chestLip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.06), metalTrim);
    chestLip.position.set(0, 0.96, 0.25);
    this.upperBody.add(chestLip);
    // Pectoral split — dark line dividing chest
    const pecSplit = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.30, 0.03), armorDk);
    pecSplit.position.set(0, 1.14, 0.28);
    this.upperBody.add(pecSplit);
    // Back plate
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.06), armor);
    backPlate.position.set(0, 1.12, -0.22);
    this.upperBody.add(backPlate);
    // Center stripe — metallic, readable at distance
    const centerStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.04), metalTrim);
    centerStripe.position.set(0, 1.12, 0.26);
    this.upperBody.add(centerStripe);
    // Gorget — helmet-to-torso transition
    const gorget = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.40), armor);
    gorget.position.y = 1.37;
    this.upperBody.add(gorget);
    // Collar band — accent color pop
    const collarBand = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.04, 0.44), accent);
    collarBand.position.y = 1.39;
    this.upperBody.add(collarBand);
    // Abdominal plates — segmented armor below chest
    const abdPlate1 = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.07, 0.06), armor);
    abdPlate1.position.set(0, 0.92, 0.22);
    this.upperBody.add(abdPlate1);
    const abdPlate2 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.06), armorDk);
    abdPlate2.position.set(0, 0.84, 0.22);
    this.upperBody.add(abdPlate2);
    // Belt
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.46), armorDk);
    belt.position.y = 0.78;
    this.upperBody.add(belt);
    // Belt buckle — larger, reads as accent
    const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.06), accent);
    beltBuckle.position.set(0, 0.78, 0.24);
    this.upperBody.add(beltBuckle);
    // Buckle gem — metallic center detail
    const buckleGem = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), metalTrim);
    buckleGem.position.set(0, 0.78, 0.28);
    this.upperBody.add(buckleGem);
    // Tassets — hip guards, angled outward
    const tassetL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.10), armor);
    tassetL.position.set(-0.17, 0.71, 0.12);
    tassetL.rotation.z = 0.12;
    this.upperBody.add(tassetL);
    const tassetR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.10), armor);
    tassetR.position.set(0.17, 0.71, 0.12);
    tassetR.rotation.z = -0.12;
    this.upperBody.add(tassetR);
    // Hip / pelvis — bridges gap between belt and thigh tops
    const hipPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.36), armorDk);
    hipPlate.position.y = 0.70;
    this.upperBody.add(hipPlate);

    // ── PAULDRONS ── 14 pieces (7 per side)
    for (const side of [-1, 1]) {
      // Base plate — wide shoulder guard
      const pauldronBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), armorLt);
      pauldronBase.position.set(side * 0.40, 1.30, 0);
      pauldronBase.rotation.z = side * -0.12;
      this.upperBody.add(pauldronBase);
      // Upper plate
      const pauldronUpper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.10, 0.36), armor);
      pauldronUpper.position.set(side * 0.38, 1.42, 0);
      this.upperBody.add(pauldronUpper);
      // Top cap
      const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.05, 0.20), armorLt);
      pCap.position.set(side * 0.37, 1.49, 0);
      this.upperBody.add(pCap);
      // Accent strip — color pop under pauldron
      const pAccent = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.38), accent);
      pAccent.position.set(side * 0.39, 1.23, 0);
      this.upperBody.add(pAccent);
      // Metal rim — edge definition
      const pRim = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.02, 0.44), metalTrim);
      pRim.position.set(side * 0.40, 1.23, 0);
      this.upperBody.add(pRim);
      // Front lip — extends forward
      const pFront = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.05), armorDk);
      pFront.position.set(side * 0.40, 1.30, 0.22);
      this.upperBody.add(pFront);
      // Back lip
      const pBack = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.05), armorDk);
      pBack.position.set(side * 0.40, 1.30, -0.22);
      this.upperBody.add(pBack);
    }

    // ── BACK CRYSTAL ── 4 pieces
    // Mount base — dark frame
    const crystalBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.04), armorDk);
    crystalBase.position.set(0, 1.16, -0.24);
    this.upperBody.add(crystalBase);
    // Main crystal
    const crystalMat = new THREE.MeshLambertMaterial({ color: 0x6633cc, emissive: 0x5522aa, emissiveIntensity: 0.8, flatShading: true });
    const backCrystal = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.08), crystalMat);
    backCrystal.position.set(0, 1.16, -0.27);
    this.upperBody.add(backCrystal);
    // Crystal highlight — brighter inset core
    const crystalHiMat = new THREE.MeshLambertMaterial({ color: 0x8855ee, emissive: 0x7744dd, emissiveIntensity: 1.0, flatShading: true });
    const crystalHighlight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.04), crystalHiMat);
    crystalHighlight.position.set(0, 1.16, -0.30);
    this.upperBody.add(crystalHighlight);
    // Purple glow
    const crystalGlow = new THREE.PointLight(0x6633cc, 0.2, 2.5);
    crystalGlow.position.set(0, 1.16, -0.32);
    this.upperBody.add(crystalGlow);

    // ── LEFT ARM (shield arm) — pivots at shoulder ── 9 pieces
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.38, 1.1, 0);
    // Shoulder cap
    const shoulderCapL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.16), armor);
    shoulderCapL.position.y = 0.04;
    this.leftArm.add(shoulderCapL);
    // Upper arm — thinner than gauntlet for taper
    const upperArmL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.15), armorDk);
    upperArmL.position.y = -0.08;
    this.leftArm.add(upperArmL);
    // Bicep band — accent color
    const bicepBandL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), accent);
    bicepBandL.position.y = -0.02;
    this.leftArm.add(bicepBandL);
    // Elbow guard
    const elbowL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.16), armor);
    elbowL.position.y = -0.22;
    this.leftArm.add(elbowL);
    // Gauntlet — WIDER than upper arm = flared armor look
    const gauntletL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.24, 0.20), armorLt);
    gauntletL.position.y = -0.38;
    this.leftArm.add(gauntletL);
    // Gauntlet cuff — metallic trim ring
    const cuffL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.22), metalTrim);
    cuffL.position.y = -0.26;
    this.leftArm.add(cuffL);
    // Gauntlet ridge — raised centerline
    const ridgeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04), armorDk);
    ridgeL.position.set(0, -0.36, 0.10);
    this.leftArm.add(ridgeL);
    // Fist — visible hand
    const fistL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.14), armorDk);
    fistL.position.y = -0.52;
    this.leftArm.add(fistL);
    // Knuckle plate
    const knuckleL = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, 0.04), metalTrim);
    knuckleL.position.set(0, -0.50, 0.08);
    this.leftArm.add(knuckleL);
    this.upperBody.add(this.leftArm);

    // ── RIGHT ARM (weapon arm) — pivots at shoulder ── 9 pieces
    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.38, 1.1, 0);
    const shoulderCapR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.16), armor);
    shoulderCapR.position.y = 0.04;
    this.rightArm.add(shoulderCapR);
    const upperArmR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.15), armorDk);
    upperArmR.position.y = -0.08;
    this.rightArm.add(upperArmR);
    const bicepBandR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.18), accent);
    bicepBandR.position.y = -0.02;
    this.rightArm.add(bicepBandR);
    const elbowR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.16), armor);
    elbowR.position.y = -0.22;
    this.rightArm.add(elbowR);
    const gauntletR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.24, 0.20), armorLt);
    gauntletR.position.y = -0.38;
    this.rightArm.add(gauntletR);
    const cuffR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.22), metalTrim);
    cuffR.position.y = -0.26;
    this.rightArm.add(cuffR);
    const ridgeR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04), armorDk);
    ridgeR.position.set(0, -0.36, 0.10);
    this.rightArm.add(ridgeR);
    const fistR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.14), armorDk);
    fistR.position.y = -0.52;
    this.rightArm.add(fistR);
    const knuckleR = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, 0.04), metalTrim);
    knuckleR.position.set(0, -0.50, 0.08);
    this.rightArm.add(knuckleR);
    this.upperBody.add(this.rightArm);

    // ── LEGS — each in its own group, pivoting at hip ── 8 pieces each
    // Left leg
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.16, 0.65, 0); // hip pivot point
    // Thigh — slightly wider than shin
    const thighL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.20), armorDk);
    thighL.position.y = -0.12;
    this.leftLeg.add(thighL);
    // Thigh plate — front armor overlay, protrudes
    const thighPlateL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, 0.05), armor);
    thighPlateL.position.set(0, -0.10, 0.11);
    this.leftLeg.add(thighPlateL);
    // Knee guard — wider than thigh, prominent
    const kneeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.24), accent);
    kneeL.position.y = -0.27;
    this.leftLeg.add(kneeL);
    // Knee rivet
    const kneeRivetL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), metalTrim);
    kneeRivetL.position.set(0, -0.27, 0.13);
    this.leftLeg.add(kneeRivetL);
    // Shin
    const shinL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), armor);
    shinL.position.y = -0.41;
    this.leftLeg.add(shinL);
    // Shin greave — front plate overlay
    const greaveL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.05), armorLt);
    greaveL.position.set(0, -0.40, 0.10);
    this.leftLeg.add(greaveL);
    // Boot — chunky
    const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.26), armorLt);
    bootL.position.set(0, -0.58, 0.02);
    this.leftLeg.add(bootL);
    // Boot sole — dark bottom
    const soleL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.28), armorDk);
    soleL.position.set(0, -0.64, 0.02);
    this.leftLeg.add(soleL);
    g.add(this.leftLeg);

    // Right leg
    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.16, 0.65, 0); // hip pivot point
    const thighR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.20), armorDk);
    thighR.position.y = -0.12;
    this.rightLeg.add(thighR);
    const thighPlateR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, 0.05), armor);
    thighPlateR.position.set(0, -0.10, 0.11);
    this.rightLeg.add(thighPlateR);
    const kneeR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.10, 0.24), accent);
    kneeR.position.y = -0.27;
    this.rightLeg.add(kneeR);
    const kneeRivetR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), metalTrim);
    kneeRivetR.position.set(0, -0.27, 0.13);
    this.rightLeg.add(kneeRivetR);
    const shinR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.18), armor);
    shinR.position.y = -0.41;
    this.rightLeg.add(shinR);
    const greaveR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.05), armorLt);
    greaveR.position.set(0, -0.40, 0.10);
    this.rightLeg.add(greaveR);
    const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.26), armorLt);
    bootR.position.set(0, -0.58, 0.02);
    this.rightLeg.add(bootR);
    const soleR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.28), armorDk);
    soleR.position.set(0, -0.64, 0.02);
    this.rightLeg.add(soleR);
    g.add(this.rightLeg);

    // ── ARMOR-SPECIFIC DECORATIONS ──
    if (this.armorKey === 'gold') {
      // pointed helmet crest/fin
      const crestMat = M(c.accent);
      const crest1 = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.12, 0.084), crestMat);
      crest1.position.y = 1.88;
      this.upperBody.add(crest1);
      const crest2 = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.08, 0.056), crestMat);
      crest2.position.y = 1.96;
      this.upperBody.add(crest2);
      const crest3 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.06, 0.042), M(c.metal));
      crest3.position.y = 2.02;
      this.upperBody.add(crest3);

      // cross motif on chest
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), M(c.accent));
      crossV.position.set(0, 1.12, 0.24);
      this.upperBody.add(crossV);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), M(c.accent));
      crossH.position.set(0, 1.18, 0.24);
      crossH.rotation.x = Math.PI / 2;
      this.upperBody.add(crossH);

      // extra layered pauldron plates (larger, more ornate)
      const extraPauldronGeo = new THREE.BoxGeometry(0.38, 0.1, 0.38);
      const epL = new THREE.Mesh(extraPauldronGeo, M(c.armorLight));
      epL.position.set(-0.38, 1.26, 0);
      epL.rotation.z = 0.1;
      this.upperBody.add(epL);
      const epR = new THREE.Mesh(extraPauldronGeo, M(c.armorLight));
      epR.position.set(0.38, 1.26, 0);
      epR.rotation.z = -0.1;
      this.upperBody.add(epR);
      // pauldron spikes
      const spikeGeo = new THREE.BoxGeometry(0.042, 0.1, 0.042);
      const spL = new THREE.Mesh(spikeGeo, M(c.metal));
      spL.position.set(-0.44, 1.38, 0);
      this.upperBody.add(spL);
      const spR = new THREE.Mesh(spikeGeo, M(c.metal));
      spR.position.set(0.44, 1.38, 0);
      this.upperBody.add(spR);

      // gold trim bands on gauntlets and boots (just add small overlay blocks)
      for (const arm of [this.leftArm, this.rightArm]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), M(c.accent));
        trim.position.y = -0.36;
        arm.add(trim);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), M(c.accent));
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
      }

      // checkered pattern overlay on torso (alternating small blocks)
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          if ((row + col) % 2 === 0) continue;
          const checker = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), M(c.armorDark));
          checker.position.set(-0.15 + col * 0.15, 0.92 + row * 0.12, 0.2);
          this.upperBody.add(checker);
        }
      }
    }

    if (this.armorKey === 'jade') {
      // ── JADE — green blocky armor with red gem accents ──
      const jGreen = M(c.metal);       // bright green
      const jDark  = M(c.armorDark);
      const jGem   = new THREE.MeshLambertMaterial({ color: 0xcc3322, emissive: 0xaa2211, emissiveIntensity: 0.4, flatShading: true });

      // helmet visor plate
      const visorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.36), jGreen);
      visorPlate.position.set(0, 1.58, 0.22);
      this.upperBody.add(visorPlate);
      // helmet crest
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.1, 0.084), jGreen);
      crest.position.y = 1.86;
      this.upperBody.add(crest);

      // chest gem
      const chestGem = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.056), jGem);
      chestGem.position.set(0, 1.15, 0.24);
      this.upperBody.add(chestGem);

      // big pauldrons with green plates
      for (const side of [-1, 1]) {
        const bp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.4), jGreen);
        bp.position.set(side * 0.40, 1.3, 0);
        bp.rotation.z = side * -0.12;
        this.upperBody.add(bp);
        const bpUpper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), M(c.armor));
        bpUpper.position.set(side * 0.38, 1.4, 0);
        this.upperBody.add(bpUpper);
        // red gem on each pauldron
        const pGem = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), jGem);
        pGem.position.set(side * 0.42, 1.35, 0.12);
        this.upperBody.add(pGem);
      }

      // green trim on gauntlets and boots
      for (const arm of [this.leftArm, this.rightArm]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), jGreen);
        trim.position.y = -0.36;
        arm.add(trim);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), jGreen);
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
      }
    }

    if (this.armorKey === 'dusk') {
      // ── DUSK — dark navy with silver accents, red chest gem ──
      const dSilver = M(c.metal);
      const dGem = new THREE.MeshLambertMaterial({ color: 0xcc3344, emissive: 0xaa2233, emissiveIntensity: 0.5, flatShading: true });

      // helmet ridge
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.08), dSilver);
      ridge.position.y = 1.84;
      ridge.rotation.x = Math.PI / 2;
      this.upperBody.add(ridge);

      // chest gem
      const chestGem = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.049, 0.049), dGem);
      chestGem.position.set(0, 1.12, 0.24);
      this.upperBody.add(chestGem);

      // bulky pauldrons
      for (const side of [-1, 1]) {
        const bp1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.42), M(c.armorLight));
        bp1.position.set(side * 0.41, 1.28, 0);
        bp1.rotation.z = side * -0.1;
        this.upperBody.add(bp1);
        const bp2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.38), M(c.armor));
        bp2.position.set(side * 0.39, 1.38, 0);
        this.upperBody.add(bp2);
        // silver edge
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.3), dSilver);
        edge.position.set(side * 0.40, 1.22, 0);
        this.upperBody.add(edge);
      }

      // silver trim
      for (const arm of [this.leftArm, this.rightArm]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), dSilver);
        trim.position.y = -0.36;
        arm.add(trim);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), dSilver);
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
      }
    }

    if (this.armorKey === 'orchid') {
      // ── ORCHID — purple/pink with white accents, horns, layered pauldrons ──
      const oWhite = M(c.accent);
      const oPink = M(c.armorLight);

      // small horns
      for (const side of [-1, 1]) {
        const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.14, 0.042), oWhite);
        h1.position.set(side * 0.16, 1.88, -0.04);
        h1.rotation.z = side * -0.2;
        this.upperBody.add(h1);
        const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.1, 0.028), oWhite);
        h2.position.set(side * 0.2, 2.0, -0.06);
        h2.rotation.z = side * -0.35;
        this.upperBody.add(h2);
      }

      // V chest accent
      const vL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), oWhite);
      vL.position.set(-0.08, 1.1, 0.24);
      vL.rotation.z = 0.25;
      this.upperBody.add(vL);
      const vR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), oWhite);
      vR.position.set(0.08, 1.1, 0.24);
      vR.rotation.z = -0.25;
      this.upperBody.add(vR);

      // layered pauldrons
      for (const side of [-1, 1]) {
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.38), oPink);
        p1.position.set(side * 0.38, 1.3, 0);
        p1.rotation.z = side * -0.1;
        this.upperBody.add(p1);
        const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.34), M(c.armor));
        p2.position.set(side * 0.36, 1.38, 0);
        this.upperBody.add(p2);
        const p3 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.3), M(c.metal));
        p3.position.set(side * 0.34, 1.44, 0);
        this.upperBody.add(p3);
      }

      // trim
      for (const arm of [this.leftArm, this.rightArm]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), oPink);
        trim.position.y = -0.36;
        arm.add(trim);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), M(c.metal));
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
      }
    }

    if (this.armorKey === 'blood_moon') {
      // ── BLOOD MOON — dark crimson with large curved red horns, massive spiked pauldrons ──
      const bRed = M(c.accent);          // bright crimson
      const bRedDk = M(0x881118);        // darker red
      const bSilver = M(c.metal);        // grey/purple metal

      // ── LARGE CURVED HORNS — sweeping outward and up ──
      for (const side of [-1, 1]) {
        // base — thick, angled outward
        const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.07), bRed);
        h1.position.set(side * 0.2, 1.88, 0);
        h1.rotation.z = side * -0.15;
        this.upperBody.add(h1);
        // mid — curving outward
        const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.063, 0.2, 0.063), bRed);
        h2.position.set(side * 0.28, 2.04, -0.04);
        h2.rotation.z = side * -0.4;
        this.upperBody.add(h2);
        // upper — curving back
        const h3 = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.16, 0.049), bRedDk);
        h3.position.set(side * 0.36, 2.16, -0.08);
        h3.rotation.z = side * -0.6;
        this.upperBody.add(h3);
        // tip
        const h4 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.1, 0.028), bRedDk);
        h4.position.set(side * 0.42, 2.26, -0.12);
        h4.rotation.z = side * -0.7;
        this.upperBody.add(h4);
      }

      // ── HELMET CENTER CREST — dark red ridge ──
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.12, 0.084), bRedDk);
      crest.position.y = 1.88;
      this.upperBody.add(crest);

      // ── RED STRIPE down chest ──
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.04), bRed);
      stripe.position.set(0, 1.06, 0.24);
      this.upperBody.add(stripe);
      // horizontal cross bar
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.04), bRed);
      crossH.position.set(0, 1.18, 0.24);
      crossH.rotation.x = Math.PI / 2;
      this.upperBody.add(crossH);

      // ── MASSIVE SPIKED PAULDRONS — with red horn spikes ──
      for (const side of [-1, 1]) {
        // base pauldron
        const bp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.46), M(c.armorLight));
        bp.position.set(side * 0.44, 1.28, 0);
        bp.rotation.z = side * -0.1;
        this.upperBody.add(bp);
        // upper plate
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), M(c.armor));
        upper.position.set(side * 0.42, 1.4, 0);
        this.upperBody.add(upper);
        // center red spike (tallest)
        const mainSpike = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, 0.042), bRed);
        mainSpike.position.set(side * 0.48, 1.52, 0);
        this.upperBody.add(mainSpike);
        const mainTip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.08, 0.028), bRedDk);
        mainTip.position.set(side * 0.48, 1.66, 0);
        this.upperBody.add(mainTip);
        // front red spike
        const fSpike = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.035), bRed);
        fSpike.position.set(side * 0.46, 1.46, 0.16);
        fSpike.rotation.x = -0.3;
        this.upperBody.add(fSpike);
        // back red spike
        const bSpike = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.035), bRed);
        bSpike.position.set(side * 0.46, 1.46, -0.16);
        bSpike.rotation.x = 0.3;
        this.upperBody.add(bSpike);
        // silver edge trim
        const edge = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.34), bSilver);
        edge.position.set(side * 0.43, 1.22, 0);
        this.upperBody.add(edge);
      }

      // ── RED TRIM on gauntlets and boots ──
      for (const arm of [this.leftArm, this.rightArm]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), bRed);
        trim.position.y = -0.36;
        arm.add(trim);
        // small spike on forearm
        const fSpike = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.08, 0.028), bRedDk);
        fSpike.position.set(0.08, -0.28, 0.1);
        arm.add(fSpike);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), bRed);
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
        // knee spike
        const kSpike = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.1, 0.042), bRedDk);
        kSpike.position.set(0, -0.27, 0.14);
        leg.add(kSpike);
      }
    }

    if (this.armorKey === 'infernal') {
      // ── INFERNAL — dark maroon/purple with orange horns and gold accents ──
      const iOrange = M(c.accent);
      const iGold = M(c.metal);

      // large orange horns curving outward
      for (const side of [-1, 1]) {
        const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.2, 0.056), iOrange);
        h1.position.set(side * 0.18, 1.9, -0.04);
        h1.rotation.z = side * -0.2;
        this.upperBody.add(h1);
        const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.18, 0.049), iOrange);
        h2.position.set(side * 0.25, 2.06, -0.07);
        h2.rotation.z = side * -0.4;
        this.upperBody.add(h2);
        const h3 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.035), M(0xffaa33));
        h3.position.set(side * 0.3, 2.18, -0.09);
        h3.rotation.z = side * -0.5;
        this.upperBody.add(h3);
      }

      // gold cross on chest
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.28, 0.04), iGold);
      crossV.position.set(0, 1.1, 0.24);
      this.upperBody.add(crossV);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), iGold);
      crossH.position.set(0, 1.16, 0.24);
      crossH.rotation.x = Math.PI / 2;
      this.upperBody.add(crossH);

      // massive pauldrons with spikes
      for (const side of [-1, 1]) {
        const bp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.46), M(c.armorLight));
        bp.position.set(side * 0.44, 1.28, 0);
        bp.rotation.z = side * -0.12;
        this.upperBody.add(bp);
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), M(c.armor));
        upper.position.set(side * 0.42, 1.4, 0);
        this.upperBody.add(upper);
        // orange spike
        const spike = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.14, 0.042), iOrange);
        spike.position.set(side * 0.48, 1.5, 0);
        this.upperBody.add(spike);
        // front/back spikes
        const fs = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.1, 0.035), M(c.armorLight));
        fs.position.set(side * 0.44, 1.44, 0.16);
        this.upperBody.add(fs);
        const bs = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.1, 0.035), M(c.armorLight));
        bs.position.set(side * 0.44, 1.44, -0.16);
        this.upperBody.add(bs);
      }

      // gold belt buckle
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.098, 0.098), iGold);
      buckle.position.set(0, 0.78, 0.2);
      this.upperBody.add(buckle);

      // orange trim on gauntlets and boots
      for (const arm of [this.leftArm, this.rightArm]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), iOrange);
        trim.position.y = -0.36;
        arm.add(trim);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), iOrange);
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
        // gold knee guard
        const kneeG = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.056), iGold);
        kneeG.position.set(0, -0.27, 0.12);
        leg.add(kneeG);
      }
    }

    if (this.armorKey === 'void_armor') {
      // ── VOID — dark purple with bright purple glowing crystals/spikes ──
      const vGlow = new THREE.MeshLambertMaterial({ color: 0xaa44ff, emissive: 0x8833dd, emissiveIntensity: 0.8, flatShading: true });
      const vGlowBright = new THREE.MeshLambertMaterial({ color: 0xcc66ff, emissive: 0xaa55ee, emissiveIntensity: 1.0, flatShading: true });
      const vDark = M(c.armorLight);

      // ── GLOWING CROWN — multiple crystal spikes radiating from head ──
      // center spike (tallest)
      const cs1 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.22, 0.042), vGlow);
      cs1.position.y = 1.96;
      this.upperBody.add(cs1);
      const cs2 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.028), vGlowBright);
      cs2.position.y = 2.14;
      this.upperBody.add(cs2);
      // angled side spikes (3 per side)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const angle = 0.3 + i * 0.25;
          const h = 0.12 + (2 - i) * 0.05;
          const sp = new THREE.Mesh(new THREE.BoxGeometry(0.028, h, 0.028), vGlow);
          sp.position.set(side * (0.12 + i * 0.08), 1.9 + (2 - i) * 0.04, -0.05 - i * 0.04);
          sp.rotation.z = side * -angle;
          this.upperBody.add(sp);
        }
      }

      // ── GLOWING EYES ──
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.045), vGlowBright);
      eyeL.position.set(-0.1, 1.64, 0.22);
      this.upperBody.add(eyeL);
      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.045), vGlowBright);
      eyeR.position.set(0.1, 1.64, 0.22);
      this.upperBody.add(eyeR);

      // ── GLOWING CHEST GEM ──
      const chestGem = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.07), vGlowBright);
      chestGem.position.set(0, 1.12, 0.24);
      chestGem.rotation.z = Math.PI / 4;
      this.upperBody.add(chestGem);

      // ── MASSIVE LAYERED PAULDRONS with purple glow ──
      for (const side of [-1, 1]) {
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.48), vDark);
        p1.position.set(side * 0.44, 1.26, 0);
        p1.rotation.z = side * -0.12;
        this.upperBody.add(p1);
        const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.44), M(c.armor));
        p2.position.set(side * 0.42, 1.38, 0);
        this.upperBody.add(p2);
        const p3 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.38), vDark);
        p3.position.set(side * 0.40, 1.46, 0);
        this.upperBody.add(p3);
        // glow spike on pauldrons
        const gSpike = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.035), vGlow);
        gSpike.position.set(side * 0.46, 1.54, 0);
        this.upperBody.add(gSpike);
        // front/back glow accents
        const fg = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.08, 0.028), vGlow);
        fg.position.set(side * 0.44, 1.46, 0.16);
        this.upperBody.add(fg);
        const bg = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.08, 0.028), vGlow);
        bg.position.set(side * 0.44, 1.46, -0.16);
        this.upperBody.add(bg);
      }

      // ── POINT LIGHT for purple glow effect ──
      const glow = new THREE.PointLight(0x8833dd, 0.4, 4);
      glow.position.y = 2.0;
      this.upperBody.add(glow);

      // purple trim on gauntlets and boots
      for (const arm of [this.leftArm, this.rightArm]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), vGlow);
        trim.position.y = -0.36;
        arm.add(trim);
        const shard = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), vGlowBright);
        shard.position.set(0.08, -0.3, 0.1);
        arm.add(shard);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), vGlow);
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
        const kGlow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), vGlow);
        kGlow.position.set(0, -0.27, 0.12);
        leg.add(kGlow);
      }
    }

    if (this.armorKey === 'corrupted') {
      // ── CORRUPTED — low-poly dark samurai style with cyan/teal glowing accents ──
      const cGlow = new THREE.MeshLambertMaterial({ color: 0x44dddd, emissive: 0x22aaaa, emissiveIntensity: 0.8, flatShading: true });
      const cGlowBright = new THREE.MeshLambertMaterial({ color: 0x66eeee, emissive: 0x33cccc, emissiveIntensity: 1.0, flatShading: true });
      const cDark = M(c.armorLight);
      const cRed = new THREE.MeshLambertMaterial({ color: 0x881122, emissive: 0x440811, emissiveIntensity: 0.3, flatShading: true });

      // ── SAMURAI KABUTO (helmet) with curved horns ──
      // helmet crest ridge (maedate) — triangular fin
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.2, 0.168), cDark);
      crest.position.set(0, 1.88, -0.04);
      crest.rotation.x = 0.3;
      this.upperBody.add(crest);
      // face guard / menpo — curved cylinder
      const menpo = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), cDark);
      menpo.position.set(0, 1.58, 0.18);
      menpo.rotation.x = Math.PI / 2;
      this.upperBody.add(menpo);
      const menpoChin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.24), M(c.armor));
      menpoChin.position.set(0, 1.54, 0.19);
      menpoChin.rotation.x = Math.PI / 2;
      this.upperBody.add(menpoChin);

      // Left horn — tall, curving up and forward (intact) — cones
      const hL1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.07), cDark);
      hL1.position.set(-0.2, 1.94, 0);
      hL1.rotation.z = 0.25;
      this.upperBody.add(hL1);
      const hL2 = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.24, 0.056), cDark);
      hL2.position.set(-0.3, 2.14, 0.06);
      hL2.rotation.z = 0.4;
      hL2.rotation.x = -0.2;
      this.upperBody.add(hL2);
      const hL3 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.2, 0.042), cDark);
      hL3.position.set(-0.4, 2.32, 0.14);
      hL3.rotation.z = 0.55;
      hL3.rotation.x = -0.3;
      this.upperBody.add(hL3);
      const hL4 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.12, 0.028), cGlow);
      hL4.position.set(-0.46, 2.46, 0.2);
      hL4.rotation.z = 0.6;
      this.upperBody.add(hL4);
      // Right horn — shorter, broken — cones
      const hR1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), cDark);
      hR1.position.set(0.2, 1.92, -0.02);
      hR1.rotation.z = -0.25;
      this.upperBody.add(hR1);
      const hR2 = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.14, 0.056), cDark);
      hR2.position.set(0.28, 2.06, -0.06);
      hR2.rotation.z = -0.45;
      this.upperBody.add(hR2);
      // broken jagged edge — tetrahedron
      const hR3 = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.048), cGlow);
      hR3.position.set(0.33, 2.14, -0.08);
      hR3.rotation.set(0.5, 0.3, -0.6);
      this.upperBody.add(hR3);

      // ── GLOWING CYAN EYES on visor — spheres ──
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.045), cGlowBright);
      eyeL.position.set(-0.1, 1.64, 0.23);
      this.upperBody.add(eyeL);
      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.045), cGlowBright);
      eyeR.position.set(0.1, 1.64, 0.23);
      this.upperBody.add(eyeR);

      // ── SKELETAL RIBCAGE PATTERN on chest — cyan glowing ribs (low-poly) ──
      // center spine line — thin cylinder
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.35, 0.03), cGlow);
      spine.position.set(0, 1.05, 0.26);
      this.upperBody.add(spine);
      // ribs fanning outward from spine (4 pairs) — thin cylinders
      const ribData = [
        { y: 1.18, len: 0.16, angle: 0.25 },
        { y: 1.11, len: 0.18, angle: 0.3 },
        { y: 1.04, len: 0.16, angle: 0.35 },
        { y: 0.97, len: 0.14, angle: 0.4 },
      ];
      for (const rib of ribData) {
        for (const side of [-1, 1]) {
          const ribMesh = new THREE.Mesh(new THREE.BoxGeometry(0.024, rib.len, 0.024), cGlow);
          ribMesh.position.set(side * 0.08, rib.y, 0.26);
          ribMesh.rotation.z = side * rib.angle;
          this.upperBody.add(ribMesh);
          // rib outer tip — tetrahedron
          const ribTip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.024), cGlowBright);
          ribTip.position.set(side * 0.17, rib.y - 0.02, 0.26);
          ribTip.rotation.z = side * (rib.angle + 0.2);
          this.upperBody.add(ribTip);
        }
      }
      // red accent bands — thin cylinders
      const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.32, 0.02), cRed);
      band1.position.set(0, 1.14, 0.26);
      band1.rotation.z = Math.PI / 2;
      this.upperBody.add(band1);
      const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.28, 0.02), cRed);
      band2.position.set(0, 1.0, 0.26);
      band2.rotation.z = Math.PI / 2;
      this.upperBody.add(band2);

      // ── LAYERED SAMURAI PAULDRONS (sode) with cyan crystal spikes ──
      for (const side of [-1, 1]) {
        // bottom plate (largest) — low-poly cylinder disc
        const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.48), cDark);
        p1.position.set(side * 0.44, 1.2, 0);
        p1.rotation.z = side * -0.1;
        this.upperBody.add(p1);
        // middle plate
        const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.4), M(c.armor));
        p2.position.set(side * 0.44, 1.3, 0);
        p2.rotation.z = side * -0.08;
        this.upperBody.add(p2);
        // top plate (smallest)
        const p3 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.32), cDark);
        p3.position.set(side * 0.42, 1.4, 0);
        this.upperBody.add(p3);
        // cyan edge trim — torus-like rings
        const trim1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.36), cGlow);
        trim1.position.set(side * 0.44, 1.16, 0);
        this.upperBody.add(trim1);
        const trim2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.3), cGlow);
        trim2.position.set(side * 0.44, 1.26, 0);
        this.upperBody.add(trim2);

        // center crystal spike (tallest) — cone
        const mainCrystal = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.22, 0.049), cGlow);
        mainCrystal.position.set(side * 0.48, 1.56, 0);
        this.upperBody.add(mainCrystal);
        const mainTip = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.035), cGlowBright);
        mainTip.position.set(side * 0.48, 1.7, 0);
        this.upperBody.add(mainTip);
        // front crystal spike — cone angled forward
        const fCrystal = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.035), cGlow);
        fCrystal.position.set(side * 0.46, 1.5, 0.16);
        fCrystal.rotation.x = -0.3;
        this.upperBody.add(fCrystal);
        const fTip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.025), cGlowBright);
        fTip.position.set(side * 0.46, 1.6, 0.19);
        this.upperBody.add(fTip);
        // back crystal spike — cone angled backward
        const bCrystal = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.14, 0.035), cGlow);
        bCrystal.position.set(side * 0.46, 1.5, -0.16);
        bCrystal.rotation.x = 0.3;
        this.upperBody.add(bCrystal);
        const bTip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.025), cGlowBright);
        bTip.position.set(side * 0.46, 1.6, -0.19);
        this.upperBody.add(bTip);
      }

      // ── POINT LIGHT — cyan glow effect ──
      const glow = new THREE.PointLight(0x22cccc, 0.5, 4);
      glow.position.y = 2.0;
      this.upperBody.add(glow);

      // ── CYAN TRIM on gauntlets and boots with crystal shards ──
      for (const arm of [this.leftArm, this.rightArm]) {
        // trim rings
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.03, 0.21), cGlow);
        trim.position.y = -0.36;
        arm.add(trim);
        const trim2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.2), cGlow);
        trim2.position.y = -0.2;
        arm.add(trim2);
        // crystal shard on forearm — tetrahedron
        const shard = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), cGlowBright);
        shard.position.set(0.08, -0.28, 0.1);
        shard.rotation.set(0.5, 0.3, 0.3);
        arm.add(shard);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        // boot trim ring
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.2), cGlow);
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
        // knee guard — low-poly sphere
        const kneeGuard = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), cDark);
        kneeGuard.position.set(0, -0.24, 0.14);
        kneeGuard.scale.set(1.2, 0.8, 0.8);
        leg.add(kneeGuard);
        // knee cyan accent — octahedron
        const kGlow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), cGlow);
        kGlow.position.set(0, -0.24, 0.18);
        leg.add(kGlow);
      }
    }

    if (this.armorKey === 'onyx') {
      const hornMat = M(c.accent);      // silver/white
      const hornTip = M(0xddddee);      // bright white tips
      const darkMetal = M(c.armorLight); // dark grey

      // ── LARGE HORNS — curving upward from helmet sides ──
      for (const side of [-1, 1]) {
        // horn base
        const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), hornMat);
        h1.position.set(side * 0.18, 1.88, -0.05);
        h1.rotation.z = side * -0.15;
        this.upperBody.add(h1);
        // horn mid — angling outward
        const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.2, 0.056), hornMat);
        h2.position.set(side * 0.24, 2.06, -0.08);
        h2.rotation.z = side * -0.3;
        this.upperBody.add(h2);
        // horn upper — curving back
        const h3 = new THREE.Mesh(new THREE.BoxGeometry(0.049, 0.18, 0.049), hornTip);
        h3.position.set(side * 0.3, 2.22, -0.1);
        h3.rotation.z = side * -0.45;
        this.upperBody.add(h3);
        // horn tip
        const h4 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.12, 0.028), hornTip);
        h4.position.set(side * 0.34, 2.36, -0.12);
        h4.rotation.z = side * -0.55;
        this.upperBody.add(h4);
      }

      // ── HELMET RIDGE — center crest ──
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.1, 0.084), darkMetal);
      crest.position.y = 1.88;
      this.upperBody.add(crest);

      // ── V-SHAPED CHEST EMBLEM — silver ──
      const vL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), hornMat);
      vL.position.set(-0.1, 1.08, 0.24);
      vL.rotation.z = 0.3;
      this.upperBody.add(vL);
      const vR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), hornMat);
      vR.position.set(0.1, 1.08, 0.24);
      vR.rotation.z = -0.3;
      this.upperBody.add(vR);

      // ── MASSIVE PAULDRONS with spikes ──
      for (const side of [-1, 1]) {
        // base pauldron — big and blocky
        const bigP = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.44), darkMetal);
        bigP.position.set(side * 0.42, 1.3, 0);
        bigP.rotation.z = side * -0.12;
        this.upperBody.add(bigP);
        // upper plate
        const upP = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.4), M(c.armor));
        upP.position.set(side * 0.40, 1.4, 0);
        upP.rotation.z = side * -0.1;
        this.upperBody.add(upP);
        // pauldron spike — tall
        const pSpike = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.16, 0.042), hornMat);
        pSpike.position.set(side * 0.46, 1.5, 0);
        this.upperBody.add(pSpike);
        const pTip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.08, 0.028), hornTip);
        pTip.position.set(side * 0.46, 1.62, 0);
        this.upperBody.add(pTip);
        // front & back pauldron spikes (shorter)
        for (const fz of [-0.15, 0.15]) {
          const sSpike = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.1, 0.035), darkMetal);
          sSpike.position.set(side * 0.44, 1.44, fz);
          this.upperBody.add(sSpike);
        }
      }

      // ── SILVER TRIM on gauntlets and boots ──
      for (const arm of [this.leftArm, this.rightArm]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), hornMat);
        trim.position.y = -0.36;
        arm.add(trim);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), hornMat);
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
        // knee spike
        const kSpike = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.1, 0.042), darkMetal);
        kSpike.position.set(0, -0.27, 0.14);
        leg.add(kSpike);
      }
    }

    if (this.armorKey === 'crystal') {
      const crystalMat = M(c.accent);    // bright purple 0xbb55ee
      const crystalDk = M(c.armorLight); // 0x7722aa
      const crystalTip = M(c.metal);     // light grey/white 0xccbbdd

      // ── tall pointed helmet spike ──
      const spike1 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, 0.042), crystalDk);
      spike1.position.y = 1.92;
      this.upperBody.add(spike1);
      const spike2 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, 0.028), crystalMat);
      spike2.position.y = 2.06;
      this.upperBody.add(spike2);
      const spike3 = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.1, 0.021), crystalTip);
      spike3.position.y = 2.17;
      this.upperBody.add(spike3);

      // ── cross motif on chest (lighter purple) ──
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.04), crystalMat);
      crossV.position.set(0, 1.12, 0.24);
      this.upperBody.add(crossV);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), crystalMat);
      crossH.position.set(0, 1.18, 0.24);
      crossH.rotation.x = Math.PI / 2;
      this.upperBody.add(crossH);

      // ── massive layered pauldrons with crystal spikes ──
      // base pauldron layer (larger)
      for (const side of [-1, 1]) {
        const bigPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), crystalDk);
        bigPauldron.position.set(side * 0.40, 1.28, 0);
        bigPauldron.rotation.z = side * -0.12;
        this.upperBody.add(bigPauldron);
        // upper pauldron plate
        const upperPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.36), M(c.armor));
        upperPlate.position.set(side * 0.38, 1.38, 0);
        upperPlate.rotation.z = side * -0.1;
        this.upperBody.add(upperPlate);

        // crystal spikes on shoulders (3 per side — center tall, sides shorter)
        // center spike
        const cSpike1 = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.16, 0.042), crystalMat);
        cSpike1.position.set(side * 0.42, 1.46, 0);
        this.upperBody.add(cSpike1);
        const cTip1 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.08, 0.028), crystalTip);
        cTip1.position.set(side * 0.42, 1.58, 0);
        this.upperBody.add(cTip1);
        // front spike (shorter, angled)
        const cSpike2 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.035), crystalMat);
        cSpike2.position.set(side * 0.40, 1.42, 0.14);
        cSpike2.rotation.z = side * -0.2;
        this.upperBody.add(cSpike2);
        const cTip2 = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.06, 0.021), crystalTip);
        cTip2.position.set(side * 0.41, 1.52, 0.14);
        this.upperBody.add(cTip2);
        // back spike (shorter, angled)
        const cSpike3 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.12, 0.035), crystalMat);
        cSpike3.position.set(side * 0.40, 1.42, -0.14);
        cSpike3.rotation.z = side * -0.2;
        this.upperBody.add(cSpike3);
        const cTip3 = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.06, 0.021), crystalTip);
        cTip3.position.set(side * 0.41, 1.52, -0.14);
        this.upperBody.add(cTip3);
      }

      // ── purple accent trim on gauntlets and boots ──
      for (const arm of [this.leftArm, this.rightArm]) {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.21), crystalMat);
        trim.position.y = -0.36;
        arm.add(trim);
        // small crystal shard on forearm
        const shard = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.042, 0.042), crystalTip);
        shard.position.set(0.08, -0.3, 0.1);
        arm.add(shard);
      }
      for (const leg of [this.leftLeg, this.rightLeg]) {
        const bootTrim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), crystalMat);
        bootTrim.position.set(0, -0.52, 0.02);
        leg.add(bootTrim);
        // knee crystal
        const kneeCrystal = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.056), crystalDk);
        kneeCrystal.position.set(0, -0.27, 0.12);
        leg.add(kneeCrystal);
      }

      // ── torso crystal pattern (purple diamond shapes) ──
      for (let i = 0; i < 3; i++) {
        const gem = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.056, 0.056), crystalMat);
        gem.position.set(-0.15 + i * 0.15, 0.95, 0.2);
        gem.rotation.z = Math.PI / 4;
        this.upperBody.add(gem);
      }
    }

    // ── SOBEK TAIL (if unlocked) ──
    this.tailGroup = null;
    this._tailSegs = [];
    if (this.hasSobekName) {
      this._buildTail(g);
    }

    g.castShadow = false;
    return g;
  }

  _buildTail(parent) {
    const M = (c) => pixelMat(c, 'scales');
    const green = M(0x2a5a2a);
    const greenLt = M(0x3a6a3a);
    const greenDk = M(0x1e4a1e);
    const greenSpine = M(0x1a4a1a);

    // tail root — attached at waist, extends backward
    this.tailGroup = new THREE.Group();
    this.tailGroup.position.set(0, 0.68, -0.22);
    this._tailSegs = [];

    // segment 1 — thick base
    const seg1 = new THREE.Group();
    const mesh1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.3, 5), green);
    mesh1.rotation.x = Math.PI / 2;
    seg1.add(mesh1);
    // spine ridge
    const ridge1 = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.25, 4), greenSpine);
    ridge1.position.y = 0.1;
    ridge1.rotation.z = Math.PI / 4;
    seg1.add(ridge1);
    seg1.position.set(0, 0, -0.15);
    this.tailGroup.add(seg1);
    this._tailSegs.push(seg1);

    // segment 2 — mid
    const seg2 = new THREE.Group();
    const mesh2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.28, 5), greenLt);
    mesh2.rotation.x = Math.PI / 2;
    seg2.add(mesh2);
    const ridge2 = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.22, 4), greenSpine);
    ridge2.position.y = 0.08;
    ridge2.rotation.z = Math.PI / 4;
    seg2.add(ridge2);
    seg2.position.set(0, -0.01, -0.28);
    seg1.add(seg2);
    this._tailSegs.push(seg2);

    // segment 3 — taper
    const seg3 = new THREE.Group();
    const mesh3 = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.24, 5), green);
    mesh3.rotation.x = Math.PI / 2;
    seg3.add(mesh3);
    const ridge3 = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.18, 4), greenSpine);
    ridge3.position.y = 0.06;
    ridge3.rotation.z = Math.PI / 4;
    seg3.add(ridge3);
    seg3.position.set(0, -0.01, -0.24);
    seg2.add(seg3);
    this._tailSegs.push(seg3);

    // segment 4 — tip
    const seg4 = new THREE.Group();
    const mesh4 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 0.2, 5), greenDk);
    mesh4.rotation.x = Math.PI / 2;
    seg4.add(mesh4);
    seg4.position.set(0, -0.01, -0.2);
    seg3.add(seg4);
    this._tailSegs.push(seg4);

    parent.add(this.tailGroup);
  }

  _buildShield() {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'metal');
    // shield body — centered in group, flat face points +Z
    const shieldBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.28, 0.08, 6),
      M(CONFIG.COLOR_PLAYER_ARMOR_LIGHT)
    );
    shieldBody.rotation.x = Math.PI / 2;
    g.add(shieldBody);
    // shield rim
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.02, 3, 6),
      M(CONFIG.COLOR_PLAYER_METAL)
    );
    rim.position.z = 0.03;
    g.add(rim);
    // shield emblem (red diamond)
    const emblem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.07, 0),
      M(CONFIG.COLOR_PLAYER_ACCENT)
    );
    emblem.position.z = 0.05;
    emblem.rotation.z = Math.PI / 4;
    g.add(emblem);
    // center boss (metal nub)
    const boss = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 5, 4),
      M(0x88aacc)
    );
    boss.position.z = 0.06;
    g.add(boss);
    return g;
  }

  _equipWeaponMesh() {
    if (this.weaponMeshGroup) this.rightArm.remove(this.weaponMeshGroup);
    this.weaponMeshGroup = createWeaponMesh(this.weapon.type);
    // weapon extends forward from the hand — sharp edge facing player
    this.weaponMeshGroup.position.set(0.05, -0.5, 0.1);
    this.weaponMeshGroup.rotation.x = Math.PI / 2;
    this.weaponMeshGroup.rotation.y = Math.PI; // flip so edge faces player
    this.rightArm.add(this.weaponMeshGroup);
  }

  /* ── public API ── */

  equipWeapon(key) {
    if (!CONFIG.WEAPONS[key]) return;
    this.weaponKey = key;
    this.weapon = { ...CONFIG.WEAPONS[key] };
    this._equipWeaponMesh();
  }

  equipArmor(key) {
    if (!CONFIG.ARMORS[key]) return;
    this.armorKey = key;
    this.armor = { ...CONFIG.ARMORS[key] };
    // update max HP based on armor bonus
    const hpBonus = this.armor.hpBonus || 0;
    this.maxHp = CONFIG.PLAYER_MAX_HP + hpBonus;
    if (this.health > this.maxHp) this.health = this.maxHp;
    // rebuild the mesh with new armor colors
    const pos = this.mesh.position.clone();
    const rot = this.mesh.rotation.y;
    this.scene.remove(this.mesh);
    this.mesh = this._buildMesh();
    this.mesh.position.copy(pos);
    this.mesh.rotation.y = rot;
    this.scene.add(this.mesh);
    // re-equip weapon mesh
    this._equipWeaponMesh();
    // re-attach shield
    this.shieldMesh = this._buildShield();
    this.shieldMesh.position.set(0.04, -0.34, 0.14);
    this.shieldMesh.rotation.y = 0.15;
    this.leftArm.add(this.shieldMesh);
    this.leftArm.rotation.x = -0.7;
  }

  takeDamage(amount) {
    if (this.iFrames > 0) return;
    let dmg = amount;
    if (this.isBlocking) dmg *= CONFIG.BLOCK_DAMAGE_MULT;
    dmg = dmg - this.armor.defense;
    if (!this.isBlocking) dmg = Math.max(1, dmg);
    else dmg = Math.max(0, dmg);
    if (dmg <= 0) return; // full block — no damage, no flash
    this.health = Math.max(0, this.health - dmg);
    this.iFrames = 0.3;
    // flash all materials red then restore
    const mats = this._collectMaterials(this.mesh);
    const origColors = mats.map(m => m.color.getHex());
    mats.forEach(m => m.color.setHex(0xff2222));
    setTimeout(() => {
      mats.forEach((m, i) => m.color.setHex(origColors[i]));
    }, 120);
  }

  _collectMaterials(obj) {
    const mats = [];
    obj.traverse(child => {
      if (child.isMesh && child.material && !mats.includes(child.material)) {
        mats.push(child.material);
      }
    });
    return mats;
  }

  heal(amount) {
    this.health = Math.min(this.maxHp, this.health + amount);
  }

  reset(pos) {
    this.health = this.maxHp;
    this.dashCharges = CONFIG.DASH_CHARGES;
    this.dashTimer = 0;
    this.dashRechargeTimer = 0;
    this.attackCooldown = 0;
    this.isAttacking = false;
    this.attackTimer = 0;
    this.isBlocking = false;
    this.iFrames = 0;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.jumpVelocity = 0;
    this.isGrounded = true;
    this._landTimer = 0;
    this.bonusDamage = 0;
    this._poisonTimer = 0;
    this.speedMult = 1.0;
    this._speedTimer = 0;
    this.mountActive = false;
    this.mountCooldown = 0;
    this.summonActive = false;
    this.summonCooldown = 0;
    this.summonTimer = 0;
    this.earthquakeCooldown = 0;
    this.screamCooldown = 0;
    this.tailBeamCooldown = 0;
    this.pincerSlamCooldown = 0;
    this._removeMountMesh();
    this.mesh.position.copy(pos);
  }

  resetFull(pos) {
    this.money = 0;
    this.equipWeapon(CONFIG.STARTER_WEAPON);
    this.equipArmor(CONFIG.STARTER_ARMOR);
    this.mapFragments = 0;
    this.hasSobekName = false;
    this.hasAnubisName = false;
    this.hasSelketName = false;
    this.hasSethName = false;
    this.hasHorusName = false;
    this.summonedCrocs = [];
    this.reset(pos);
  }

  /* ── update ── */

  update(dt, input, wallBoxes) {
    // i-frames
    if (this.iFrames > 0) this.iFrames -= dt;

    // blocking — raise shield arm up when blocking
    this.isBlocking = input.keys['KeyF'];

    // dashing
    if (this.dashTimer > 0) {
      this.mesh.position.addScaledVector(this.dashDir, CONFIG.DASH_SPEED * dt);
      this.dashTimer -= dt;
      this._collideWalls(wallBoxes);
      this._animate(dt);
      return; // skip normal movement while dashing
    }

    // dodge sidestep
    if (this.dodgeTimer > 0) {
      this.mesh.position.addScaledVector(this.dodgeDir, CONFIG.DODGE_SPEED * dt);
      this.dodgeTimer -= dt;
      this._collideWalls(wallBoxes);
      this._animate(dt);
      return; // skip normal movement while dodging
    }
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;

    // jump
    if (input.keys['Space'] && this.isGrounded) {
      this.jumpVelocity = 8;
      this.isGrounded = false;
    }
    if (!this.isGrounded) {
      this.jumpVelocity -= 22 * dt; // gravity
      this.mesh.position.y += this.jumpVelocity * dt;
      if (this.mesh.position.y <= 0) {
        this.mesh.position.y = 0;
        this._landTimer = 0.35; // start landing recovery
        this.jumpVelocity = 0;
        this.isGrounded = true;
      }
    }
    if (this._landTimer > 0) this._landTimer -= dt;

    // dash recharge
    if (this.dashCharges < CONFIG.DASH_CHARGES) {
      this.dashRechargeTimer += dt;
      if (this.dashRechargeTimer >= CONFIG.DASH_RECHARGE_TIME) {
        this.dashRechargeTimer = 0;
        this.dashCharges++;
      }
    }

    // movement
    this._isMoving = false;
    if (!this.isBlocking) {
      this.camera.getForward(_forward);
      _right.crossVectors(_forward, THREE.Object3D.DEFAULT_UP).normalize();

      _move.set(0, 0, 0);
      if (input.keys['KeyW']) _move.add(_forward);
      if (input.keys['KeyS']) _move.sub(_forward);
      if (input.keys['KeyA']) _move.sub(_right);
      if (input.keys['KeyD']) _move.add(_right);
      if (_move.lengthSq() > 0) {
        this._isMoving = true;
        _move.normalize();
        const mountMult = this.mountActive ? CONFIG.SOBEK_MOUNT_SPEED_MULT : 1.0;
        this.mesh.position.addScaledVector(_move, CONFIG.PLAYER_SPEED * this.speedMult * mountMult * dt);
        // smoothly rotate toward movement direction
        const targetAngle = Math.atan2(_move.x, _move.z);
        let angleDiff = targetAngle - this.mesh.rotation.y;
        // shortest path
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        this.mesh.rotation.y += angleDiff * CONFIG.PLAYER_TURN_SPEED * dt;
      }
    }

    // attack cooldown
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    // multi-phase swing animation
    if (this.isAttacking) {
      this._swingTime += dt;
      if (this.weapon.type === 'spear') {
        this._updateStab();
      } else {
        this._updateSwing();
      }
    }

    // buff timers
    if (this._poisonTimer > 0) {
      this._poisonTimer -= dt;
      if (this._poisonTimer <= 0) { this.bonusDamage = 0; this._poisonTimer = 0; }
    }
    if (this._speedTimer > 0) {
      this._speedTimer -= dt;
      if (this._speedTimer <= 0) { this.speedMult = 1.0; this._speedTimer = 0; }
    }

    // Sobek ability timers
    if (this.mountCooldown > 0) this.mountCooldown -= dt;
    if (this.summonActive) {
      this.summonTimer -= dt;
      if (this.summonTimer <= 0) {
        this.summonActive = false;
        this.summonCooldown = CONFIG.SOBEK_SUMMON_COOLDOWN;
        this.summonTimer = 0;
        // Game.js handles removing summoned crocs
      }
    }

    // Anubis ability timers
    if (this.earthquakeCooldown > 0) this.earthquakeCooldown -= dt;
    if (this.screamCooldown > 0) this.screamCooldown -= dt;

    // Selket ability timers
    if (this.tailBeamCooldown > 0) this.tailBeamCooldown -= dt;
    if (this.pincerSlamCooldown > 0) this.pincerSlamCooldown -= dt;

    // Seth ability timers
    if (this.meteorCooldown > 0) this.meteorCooldown -= dt;
    if (this.sandCataCooldown > 0) this.sandCataCooldown -= dt;
    if (this.crownCooldown > 0) this.crownCooldown -= dt;
    if (this.crownActive) {
      this.crownTimer -= dt;
      if (this.crownTimer <= 0) {
        this.crownActive = false;
        this.dashPenaltyTimer = CONFIG.SETH_CROWN_DASH_PENALTY;
      }
    }
    if (this.dashPenaltyTimer > 0) this.dashPenaltyTimer -= dt;

    // Horus ability timers
    if (this.eclipseCooldown > 0) this.eclipseCooldown -= dt;
    if (this.judgmentCooldown > 0) this.judgmentCooldown -= dt;
    if (this.constellationCooldown > 0) this.constellationCooldown -= dt;

    // Mount animation
    if (this.mountActive && this.mountMesh) {
      const mt = this._walkCycle;
      // body bob
      this.mountMesh.position.y = Math.sin(mt * 1.5) * 0.06;
      // tail sway
      if (this._mountTailSegs) {
        for (let i = 0; i < this._mountTailSegs.length; i++) {
          this._mountTailSegs[i].rotation.y = Math.sin(mt * 2 + i * 0.8) * 0.15 * (i + 1);
        }
      }
      // leg run animation when moving
      if (this._mountLegs && this._isMoving) {
        const legT = Math.sin(mt * 2);
        this._mountLegs[0].rotation.x = legT * 0.4;   // FL
        this._mountLegs[1].rotation.x = -legT * 0.4;  // FR
        this._mountLegs[2].rotation.x = -legT * 0.4;  // BL
        this._mountLegs[3].rotation.x = legT * 0.4;   // BR
      }
      // keep player in riding pose
      this.leftLeg.rotation.x = 0.5;
      this.rightLeg.rotation.x = 0.5;
      this.leftLeg.rotation.z = 0.2;
      this.rightLeg.rotation.z = -0.2;
    }

    // weapon animation (flame particles, ghost wisps, etc.)
    if (this.weaponMeshGroup && this.weaponMeshGroup.updateAnim) {
      this.weaponMeshGroup.updateAnim(dt);
    }

    // ── ANIMATION ──
    this._animate(dt);

    // wall collision
    this._collideWalls(wallBoxes);
  }

  _animate(dt) {
    const walkSpeed = 8;
    const legSwing = 0.55;
    const armSwing = 0.4;
    const bodyBob = 0.045;
    const REST_ARM = -0.7;
    const BLOCK_ARM = -1.55;

    // smooth blend between idle (0) and moving (1)
    const targetBlend = this._isMoving ? 1 : 0;
    this._moveBlend += (targetBlend - this._moveBlend) * 6 * dt;
    const mb = this._moveBlend;

    // left arm target — raised when blocking, forward at rest
    const leftTarget = this.isBlocking ? BLOCK_ARM : REST_ARM;

    // torso lean — lean forward while moving, brace back when blocking
    const leanTarget = this.isBlocking ? -0.18 : (this._isMoving ? 0.12 : 0);
    this._leanAngle += (leanTarget - this._leanAngle) * 5 * dt;
    this.upperBody.rotation.x = this._leanAngle;

    // ── WALK CYCLE ──
    if (this._isMoving) {
      this._walkCycle += dt * walkSpeed;
      this._idleTime = 0;
    } else {
      this._walkCycle *= (1 - 3 * dt);
    }

    const t = Math.sin(this._walkCycle);
    const t2 = Math.sin(this._walkCycle * 2); // double-frequency for bob
    const tAbs = Math.abs(t);

    // ── IDLE ──
    this._idleTime += dt * (1 - mb);
    const breath = Math.sin(this._idleTime * 1.8);
    const weightShift = Math.sin(this._idleTime * 0.7); // slow weight shift side to side

    // ── LEGS — blend walk swing with idle rest ──
    const legTarget_L = t * legSwing * mb;
    const legTarget_R = -t * legSwing * mb;
    this.leftLeg.rotation.x += (legTarget_L - this.leftLeg.rotation.x) * 10 * dt;
    this.rightLeg.rotation.x += (legTarget_R - this.rightLeg.rotation.x) * 10 * dt;
    // slight leg splay during idle weight shift
    this.leftLeg.rotation.z = weightShift * 0.02 * (1 - mb);
    this.rightLeg.rotation.z = -weightShift * 0.02 * (1 - mb);

    // ── ARMS ──
    // right arm (weapon)
    if (!this.isAttacking) {
      if (this.isBlocking) {
        // pull weapon arm back behind shield, ready to counter
        this.rightArm.rotation.x += (-0.3 - this.rightArm.rotation.x) * 8 * dt;
        this.rightArm.rotation.z += (-0.15 - this.rightArm.rotation.z) * 8 * dt;
      } else {
        const rArmTarget = REST_ARM + t * armSwing * 0.3 * mb;
        this.rightArm.rotation.x += (rArmTarget - this.rightArm.rotation.x) * 8 * dt;
        // slight outward swing while walking
        this.rightArm.rotation.z = -t * 0.06 * mb;
      }
    }
    // left arm (shield)
    if (!this.isBlocking) {
      const lArmTarget = REST_ARM - t * armSwing * 0.25 * mb;
      this.leftArm.rotation.x += (lArmTarget - this.leftArm.rotation.x) * 8 * dt;
      this.leftArm.rotation.z = t * 0.06 * mb;
    } else {
      // shield arm — raise and angle inward across body
      this.leftArm.rotation.x += (leftTarget - this.leftArm.rotation.x) * 10 * dt;
      this.leftArm.rotation.z += (0.35 - this.leftArm.rotation.z) * 8 * dt;
    }

    // ── BODY BOB — vertical bounce on each footstep ──
    const bobTarget = tAbs * bodyBob * mb + breath * 0.015 * (1 - mb);
    this.upperBody.position.y += (bobTarget - this.upperBody.position.y) * 10 * dt;

    // ── TORSO TWIST — hips counter-rotate with shoulders ──
    const twistTarget = t * 0.06 * mb + weightShift * 0.015 * (1 - mb);
    this.upperBody.rotation.y += (twistTarget - this.upperBody.rotation.y) * 8 * dt;

    // ── SHOULDER ROLL — slight lateral tilt matching step ──
    const rollTarget = t * 0.03 * mb + weightShift * 0.01 * (1 - mb);
    this.upperBody.rotation.z = rollTarget;

    // ── BLOCKING STANCE — full defensive brace ──
    if (this.isBlocking) {
      // brace pulse — subtle breathing/tensing while holding block
      const brace = Math.sin(this._idleTime * 2.5) * 0.02;
      // deep crouch: both legs bent, wide stance
      this.leftLeg.rotation.x += (0.4 - this.leftLeg.rotation.x) * 8 * dt;
      this.rightLeg.rotation.x += (0.35 - this.rightLeg.rotation.x) * 8 * dt;
      this.leftLeg.rotation.z = 0.15;
      this.rightLeg.rotation.z = -0.15;
      // drop body lower behind shield
      this.upperBody.position.y += (-0.1 + brace - this.upperBody.position.y) * 8 * dt;
      // turn body slightly to present shield
      this.upperBody.rotation.y += (-0.2 - this.upperBody.rotation.y) * 6 * dt;
      // shield arm: push forward + across body for coverage
      this.leftArm.rotation.x += (-1.7 - this.leftArm.rotation.x) * 10 * dt;
      this.leftArm.rotation.z += (0.45 - this.leftArm.rotation.z) * 10 * dt;
      // weapon arm: pulled back tight, ready to counter-strike
      this.rightArm.rotation.x += (-0.2 - this.rightArm.rotation.x) * 8 * dt;
      this.rightArm.rotation.z += (-0.2 - this.rightArm.rotation.z) * 8 * dt;
      // head ducks behind shield — tilt forward
      this.upperBody.rotation.x += (-0.15 + brace - this.upperBody.rotation.x) * 6 * dt;
    }

    // ── DASH — full lunge animation ──
    if (this.dashTimer > 0) {
      const dashP = 1 - (this.dashTimer / CONFIG.DASH_DURATION); // 0→1 over dash
      const burst = dashP < 0.3 ? dashP / 0.3 : 1; // quick ramp at start
      // torso: lean forward hard
      this.upperBody.rotation.x = 0.5 * burst;
      // right arm: thrust forward (leading with weapon)
      this.rightArm.rotation.x = -1.8 * burst;
      this.rightArm.rotation.z = 0.15 * burst;
      // left arm: swept back
      this.leftArm.rotation.x = 0.6 * burst;
      this.leftArm.rotation.z = 0.2 * burst;
      // legs: front leg forward, back leg trails behind
      this.leftLeg.rotation.x = -0.6 * burst;
      this.rightLeg.rotation.x = 0.5 * burst;
      // slight body drop (crouch into dash)
      this.upperBody.position.y = -0.08 * burst;
    } else {
      // reset body drop after dash
      if (this.upperBody.position.y < -0.01) {
        this.upperBody.position.y += dt * 0.8;
        if (this.upperBody.position.y > 0) this.upperBody.position.y = 0;
      }
    }

    // ── DODGE — sidestep roll animation ──
    if (this.dodgeTimer > 0) {
      const dodgeP = 1 - (this.dodgeTimer / CONFIG.DODGE_DURATION); // 0→1 over dodge
      // side is -_dodgeSide because it was already flipped in tryDodge
      const side = -this._dodgeSide;
      // quick snap into pose then ease out
      const snap = dodgeP < 0.25 ? dodgeP / 0.25 : 1 - (dodgeP - 0.25) / 0.75;
      // torso: lean hard into dodge direction + slight forward crouch
      this.upperBody.rotation.z = side * -0.6 * snap;
      this.upperBody.rotation.x = 0.2 * snap;
      // shield arm: brace outward (leading side)
      this.leftArm.rotation.x = -0.3 * snap;
      this.leftArm.rotation.z = side * 0.5 * snap;
      // weapon arm: tuck in
      this.rightArm.rotation.x = -0.4 * snap;
      this.rightArm.rotation.z = side * -0.3 * snap;
      // legs: leading leg steps out, trailing leg crosses
      this.leftLeg.rotation.z = side * 0.35 * snap;
      this.rightLeg.rotation.z = side * 0.2 * snap;
      this.leftLeg.rotation.x = side > 0 ? -0.3 * snap : 0.2 * snap;
      this.rightLeg.rotation.x = side > 0 ? 0.2 * snap : -0.3 * snap;
      // slight body drop
      this.upperBody.position.y = -0.06 * snap;
    }

    // ── JUMP — rising/falling/landing poses ──
    if (!this.isGrounded) {
      // normalize velocity to get phase: positive = rising, negative = falling
      const vel = this.jumpVelocity;
      const maxVel = 8; // initial jump velocity
      if (vel > 0) {
        // RISING — tuck legs up, arms reach upward
        const rise = Math.min(vel / maxVel, 1);
        // legs tuck up underneath
        this.leftLeg.rotation.x += (-0.7 * rise - this.leftLeg.rotation.x) * 12 * dt;
        this.rightLeg.rotation.x += (-0.5 * rise - this.rightLeg.rotation.x) * 12 * dt;
        // arms sweep up
        this.leftArm.rotation.x += (-1.4 * rise - this.leftArm.rotation.x) * 10 * dt;
        this.rightArm.rotation.x += (-1.6 * rise - this.rightArm.rotation.x) * 10 * dt;
        this.leftArm.rotation.z += (0.3 * rise - this.leftArm.rotation.z) * 10 * dt;
        this.rightArm.rotation.z += (-0.3 * rise - this.rightArm.rotation.z) * 10 * dt;
        // torso leans back slightly at launch
        this.upperBody.rotation.x += (-0.15 * rise - this.upperBody.rotation.x) * 8 * dt;
      } else {
        // FALLING — legs extend down, arms trail up
        const fall = Math.min(-vel / maxVel, 1);
        // legs extend straight down / slightly forward to brace for landing
        this.leftLeg.rotation.x += (0.2 * fall - this.leftLeg.rotation.x) * 10 * dt;
        this.rightLeg.rotation.x += (0.15 * fall - this.rightLeg.rotation.x) * 10 * dt;
        // arms trail above
        this.leftArm.rotation.x += (-1.0 * fall - this.leftArm.rotation.x) * 8 * dt;
        this.rightArm.rotation.x += (-1.2 * fall - this.rightArm.rotation.x) * 8 * dt;
        this.leftArm.rotation.z += (0.4 * fall - this.leftArm.rotation.z) * 8 * dt;
        this.rightArm.rotation.z += (-0.4 * fall - this.rightArm.rotation.z) * 8 * dt;
        // torso tips forward preparing for landing
        this.upperBody.rotation.x += (0.2 * fall - this.upperBody.rotation.x) * 6 * dt;
      }
    }

    // ── LANDING — impact crouch then spring back up ──
    if (this._landTimer > 0 && this.isGrounded) {
      const landDur = 0.35;
      const landP = 1 - (this._landTimer / landDur); // 0→1 over recovery
      // first half: impact crouch, second half: spring back up
      const impact = landP < 0.35 ? landP / 0.35 : 1 - (landP - 0.35) / 0.65;
      // deep knee bend on impact
      this.leftLeg.rotation.x += (0.55 * impact - this.leftLeg.rotation.x) * 14 * dt;
      this.rightLeg.rotation.x += (0.5 * impact - this.rightLeg.rotation.x) * 14 * dt;
      // wide stance for stability
      this.leftLeg.rotation.z = 0.12 * impact;
      this.rightLeg.rotation.z = -0.12 * impact;
      // body drops low
      this.upperBody.position.y += (-0.14 * impact - this.upperBody.position.y) * 14 * dt;
      // torso pitches forward from momentum
      this.upperBody.rotation.x += (0.25 * impact - this.upperBody.rotation.x) * 10 * dt;
      // arms swing down and out to absorb impact
      this.leftArm.rotation.x += (-0.3 * impact - this.leftArm.rotation.x) * 12 * dt;
      this.rightArm.rotation.x += (-0.2 * impact - this.rightArm.rotation.x) * 12 * dt;
      this.leftArm.rotation.z += (0.35 * impact - this.leftArm.rotation.z) * 12 * dt;
      this.rightArm.rotation.z += (-0.35 * impact - this.rightArm.rotation.z) * 12 * dt;
    }

    // ── SOBEK TAIL — sway animation ──
    if (this._tailSegs && this._tailSegs.length > 0) {
      const tailT = this._isMoving ? this._walkCycle : this._idleTime * 1.2;
      const tailAmp = this._isMoving ? 0.25 : 0.1;
      for (let i = 0; i < this._tailSegs.length; i++) {
        this._tailSegs[i].rotation.y = Math.sin(tailT * 1.8 + i * 0.9) * tailAmp * (i * 0.5 + 0.5);
      }
    }
  }

  /** Initiate attack — returns true if attack fires */
  tryAttack() {
    if (this.attackCooldown > 0 || this.isBlocking) return false;
    this.attackCooldown = 1 / this.weapon.speed;
    this.isAttacking = true;
    this.attackTimer = 0.35;
    this._swingPhase = 1; // start windup
    this._swingTime = 0;
    this._swingDir *= -1; // alternate left/right
    return true;
  }

  /** Multi-phase downward slash animation — full body */
  _updateSwing() {
    const dir = this._swingDir;
    const t = this._swingTime;
    const REST_ARM_X = -0.7;
    const REST_WPN_X = Math.PI / 2;

    // phase durations
    const WINDUP   = 0.12;
    const SLASH    = 0.08;
    const FOLLOW   = 0.06;
    const RECOVER  = 0.16;

    if (this._swingPhase === 1) {
      // ── WINDUP: raise arm overhead, torso coils back ──
      const p = Math.min(t / WINDUP, 1);
      const ease = p * p;
      this.rightArm.rotation.x = REST_ARM_X + (-2.2 - REST_ARM_X) * ease;
      this.rightArm.rotation.z = dir * 0.15 * ease;
      this.weaponMeshGroup.rotation.x = REST_WPN_X - 0.5 * ease;
      this.weaponMeshGroup.rotation.z = dir * 0.1 * ease;
      // torso coils: twist away from swing + lean back
      this.upperBody.rotation.y = dir * -0.2 * ease;
      this.upperBody.rotation.x = -0.12 * ease;
      this.upperBody.rotation.z = dir * 0.08 * ease;
      // shield arm braces
      this.leftArm.rotation.x = REST_ARM_X + (-1.0 - REST_ARM_X) * ease;
      this.leftArm.rotation.z = 0.15 * ease;
      // weight shifts to back foot
      this.rightLeg.rotation.x = -0.15 * ease;
      this.leftLeg.rotation.x = 0.1 * ease;
      if (t >= WINDUP) { this._swingPhase = 2; this._swingTime = 0; }

    } else if (this._swingPhase === 2) {
      // ── SLASH: fast downward chop, torso snaps forward ──
      const p = Math.min(t / SLASH, 1);
      const ease = 1 - (1 - p) * (1 - p);
      this.rightArm.rotation.x = -2.2 + 2.5 * ease;
      this.rightArm.rotation.z = dir * (0.15 - 0.15 * ease);
      this.weaponMeshGroup.rotation.x = (REST_WPN_X - 0.5) + (1.8 - (REST_WPN_X - 0.5)) * ease;
      this.weaponMeshGroup.rotation.z = dir * 0.1 * (1 - ease);
      // torso snaps: twist into swing + lunge forward
      this.upperBody.rotation.y = dir * (-0.2 + 0.45 * ease);
      this.upperBody.rotation.x = -0.12 + 0.35 * ease;
      this.upperBody.rotation.z = dir * (0.08 - 0.16 * ease);
      // shield arm swings opposite for momentum
      this.leftArm.rotation.x = -1.0 + 0.6 * ease;
      this.leftArm.rotation.z = 0.15 - 0.3 * ease;
      // front foot stamps forward
      this.rightLeg.rotation.x = -0.15 + 0.4 * ease;
      this.leftLeg.rotation.x = 0.1 - 0.2 * ease;
      // body drops into the swing
      this.upperBody.position.y = -0.06 * ease;
      if (t >= SLASH) { this._swingPhase = 3; this._swingTime = 0; }

    } else if (this._swingPhase === 3) {
      // ── FOLLOW-THROUGH: overshoot, momentum carries ──
      const p = Math.min(t / FOLLOW, 1);
      const ease = 1 - (1 - p) * (1 - p);
      this.rightArm.rotation.x = 0.3 + 0.2 * ease;
      this.rightArm.rotation.z = 0;
      this.weaponMeshGroup.rotation.x = 1.8 + 0.2 * ease;
      this.weaponMeshGroup.rotation.z = 0;
      // torso continues twisting through
      this.upperBody.rotation.y = dir * (0.25 + 0.05 * ease);
      this.upperBody.rotation.x = 0.23 + 0.04 * ease;
      this.upperBody.rotation.z = dir * (-0.08 - 0.02 * ease);
      // left arm trails behind
      this.leftArm.rotation.x = -0.4 + 0.1 * ease;
      this.leftArm.rotation.z = -0.15;
      if (t >= FOLLOW) { this._swingPhase = 4; this._swingTime = 0; }

    } else if (this._swingPhase === 4) {
      // ── RECOVER: ease everything back to rest ──
      const p = Math.min(t / RECOVER, 1);
      const ease = p * (2 - p);
      this.rightArm.rotation.x = 0.5 + (REST_ARM_X - 0.5) * ease;
      this.rightArm.rotation.z = 0;
      this.weaponMeshGroup.rotation.x = 2.0 + (REST_WPN_X - 2.0) * ease;
      this.weaponMeshGroup.rotation.z = 0;
      // torso unwinds
      this.upperBody.rotation.y *= (1 - ease);
      this.upperBody.rotation.x += (0 - this.upperBody.rotation.x) * ease;
      this.upperBody.rotation.z *= (1 - ease);
      // shield arm returns
      this.leftArm.rotation.x += (REST_ARM_X - this.leftArm.rotation.x) * ease;
      this.leftArm.rotation.z *= (1 - ease);
      // legs reset
      this.rightLeg.rotation.x *= (1 - ease);
      this.leftLeg.rotation.x *= (1 - ease);
      // body rises back up
      this.upperBody.position.y *= (1 - ease);
      if (t >= RECOVER) {
        this._swingPhase = 0;
        this.isAttacking = false;
        this.rightArm.rotation.x = REST_ARM_X;
        this.rightArm.rotation.z = 0;
        this.weaponMeshGroup.rotation.x = REST_WPN_X;
        this.weaponMeshGroup.rotation.z = 0;
        this.upperBody.rotation.y = 0;
        this.upperBody.rotation.z = 0;
        this.leftArm.rotation.x = REST_ARM_X;
        this.leftArm.rotation.z = 0;
      }
    }
  }

  /** Multi-phase forward thrust animation for spears */
  _updateStab() {
    const t = this._swingTime;
    const REST_ARM_X = -0.7;
    const REST_WPN_X = Math.PI / 2;

    // phase durations — quick jab
    const PULL   = 0.08;   // pull arm back
    const THRUST = 0.06;   // stab forward
    const HOLD   = 0.04;   // hold extended
    const RETRACT = 0.14;  // pull back to rest

    if (this._swingPhase === 1) {
      // ── PULL BACK: arm cocks rearward, torso twists ──
      const p = Math.min(t / PULL, 1);
      const ease = p * p;
      // arm pulls back behind shoulder
      this.rightArm.rotation.x = REST_ARM_X + (-1.8 - REST_ARM_X) * ease;
      this.rightArm.rotation.z = 0.1 * ease;
      // weapon tips forward to point at target
      this.weaponMeshGroup.rotation.x = REST_WPN_X + 0.3 * ease;
      // torso twists back to coil
      this.upperBody.rotation.y = -0.15 * ease;
      this.upperBody.rotation.x = -0.08 * ease;
      // back foot plants
      this.rightLeg.rotation.x = -0.1 * ease;
      this.leftLeg.rotation.x = 0.15 * ease;
      if (t >= PULL) { this._swingPhase = 2; this._swingTime = 0; }

    } else if (this._swingPhase === 2) {
      // ── THRUST: arm shoots forward, body lunges ──
      const p = Math.min(t / THRUST, 1);
      const ease = 1 - (1 - p) * (1 - p);
      // arm extends straight forward (negative x = forward in arm-space)
      this.rightArm.rotation.x = -1.8 + (-0.2 - -1.8) * ease;
      this.rightArm.rotation.z = 0.1 * (1 - ease);
      // weapon stays level, pointing forward
      this.weaponMeshGroup.rotation.x = (REST_WPN_X + 0.3) + (REST_WPN_X - (REST_WPN_X + 0.3)) * ease;
      // torso snaps forward into lunge
      this.upperBody.rotation.y = -0.15 + 0.25 * ease;
      this.upperBody.rotation.x = -0.08 + 0.22 * ease;
      // front foot stamps forward
      this.rightLeg.rotation.x = -0.1 + 0.35 * ease;
      this.leftLeg.rotation.x = 0.15 - 0.25 * ease;
      // body drops slightly into the thrust
      this.upperBody.position.y = -0.04 * ease;
      if (t >= THRUST) { this._swingPhase = 3; this._swingTime = 0; }

    } else if (this._swingPhase === 3) {
      // ── HOLD: brief extension at full reach ──
      this.rightArm.rotation.x = -0.2;
      this.rightArm.rotation.z = 0;
      this.weaponMeshGroup.rotation.x = REST_WPN_X;
      this.upperBody.rotation.y = 0.1;
      this.upperBody.rotation.x = 0.14;
      if (t >= HOLD) { this._swingPhase = 4; this._swingTime = 0; }

    } else if (this._swingPhase === 4) {
      // ── RETRACT: pull everything back to rest ──
      const p = Math.min(t / RETRACT, 1);
      const ease = p * (2 - p);
      this.rightArm.rotation.x = -0.2 + (REST_ARM_X - -0.2) * ease;
      this.rightArm.rotation.z = 0;
      this.weaponMeshGroup.rotation.x = REST_WPN_X;
      this.weaponMeshGroup.rotation.z = 0;
      // torso unwinds
      this.upperBody.rotation.y *= (1 - ease);
      this.upperBody.rotation.x += (0 - this.upperBody.rotation.x) * ease;
      this.upperBody.rotation.z *= (1 - ease);
      // legs reset
      this.rightLeg.rotation.x *= (1 - ease);
      this.leftLeg.rotation.x *= (1 - ease);
      // body rises back
      this.upperBody.position.y *= (1 - ease);
      if (t >= RETRACT) {
        this._swingPhase = 0;
        this.isAttacking = false;
        this.rightArm.rotation.x = REST_ARM_X;
        this.rightArm.rotation.z = 0;
        this.weaponMeshGroup.rotation.x = REST_WPN_X;
        this.weaponMeshGroup.rotation.z = 0;
        this.upperBody.rotation.y = 0;
        this.upperBody.rotation.z = 0;
        this.leftArm.rotation.x = REST_ARM_X;
        this.leftArm.rotation.z = 0;
      }
    }
  }

  /** Try dash */
  tryDash() {
    if (this.dashCharges <= 0 || this.dashTimer > 0 || this.dashPenaltyTimer > 0) return false;
    this.dashCharges--;
    this.dashTimer = CONFIG.DASH_DURATION;
    // dash in facing direction
    this.dashDir.set(0, 0, 1).applyQuaternion(this.mesh.quaternion).normalize();
    this.iFrames = CONFIG.DASH_DURATION + 0.05;
    return true;
  }

  /* ── Sobek abilities ── */

  grantSobekName() {
    this.hasSobekName = true;
    // add tail if not already present
    if (!this.tailGroup) {
      this._buildTail(this.mesh);
    }
  }

  grantAnubisName() {
    this.hasAnubisName = true;
  }

  tryEarthquake() {
    if (!this.hasAnubisName || this.earthquakeCooldown > 0) return false;
    this.earthquakeCooldown = CONFIG.ANUBIS_EARTHQUAKE_COOLDOWN;
    return true;
  }

  tryScream() {
    if (!this.hasAnubisName || this.screamCooldown > 0) return false;
    this.screamCooldown = CONFIG.ANUBIS_SCREAM_COOLDOWN;
    return true;
  }

  /* ── Selket abilities ── */

  grantSelketName() {
    this.hasSelketName = true;
  }

  tryTailBeam() {
    if (!this.hasSelketName || this.tailBeamCooldown > 0) return false;
    this.tailBeamCooldown = CONFIG.SELKET_TAILBEAM_COOLDOWN;
    return true;
  }

  tryPincerSlam() {
    if (!this.hasSelketName || this.pincerSlamCooldown > 0) return false;
    this.pincerSlamCooldown = CONFIG.SELKET_PINCER_COOLDOWN;
    return true;
  }

  /* ── Seth abilities ── */

  grantSethName() {
    this.hasSethName = true;
    this.hasHorusName = false; // mutually exclusive
  }

  tryMeteor() {
    if (!this.hasSethName || this.meteorCooldown > 0) return false;
    this.meteorCooldown = CONFIG.SETH_METEOR_COOLDOWN;
    return true;
  }

  trySandCataclysm() {
    if (!this.hasSethName || this.sandCataCooldown > 0) return false;
    this.sandCataCooldown = CONFIG.SETH_SAND_CATA_COOLDOWN;
    return true;
  }

  tryCrown() {
    if (!this.hasSethName || this.crownCooldown > 0 || this.crownActive) return false;
    this.crownCooldown = CONFIG.SETH_CROWN_COOLDOWN;
    this.crownActive = true;
    this.crownTimer = CONFIG.SETH_CROWN_DURATION;
    return true;
  }

  /* ── Horus abilities ── */

  grantHorusName() {
    this.hasHorusName = true;
    this.hasSethName = false; // mutually exclusive
  }

  tryEclipse() {
    if (!this.hasHorusName || this.eclipseCooldown > 0) return false;
    this.eclipseCooldown = CONFIG.HORUS_ECLIPSE_COOLDOWN;
    return true;
  }

  tryJudgment() {
    if (!this.hasHorusName || this.judgmentCooldown > 0) return false;
    this.judgmentCooldown = CONFIG.HORUS_JUDGMENT_COOLDOWN;
    return true;
  }

  tryConstellation() {
    if (!this.hasHorusName || this.constellationCooldown > 0) return false;
    this.constellationCooldown = CONFIG.HORUS_CONSTELLATION_COOLDOWN;
    return true;
  }

  tryMount() {
    if (!this.hasSobekName || this.mountCooldown > 0) return false;
    if (!this.mountActive) {
      this.mountActive = true;
      this._spawnMountMesh();
    }
    return true;
  }

  releaseMount() {
    if (!this.mountActive) return;
    this.mountActive = false;
    this.mountCooldown = CONFIG.SOBEK_MOUNT_COOLDOWN;
    this._removeMountMesh();
  }

  _spawnMountMesh() {
    if (this.mountMesh) return;
    const M = (c) => pixelMat(c, 'scales');
    const green = M(0x2a5a2a);
    const greenLt = M(0x3a6a3a);
    const darkGreen = M(0x1e4a1e);
    const greenSpine = M(0x1a4a1a);
    const gold = M(0xdaa520);
    const goldBright = M(0xffcc33);
    const eyeMat = new THREE.MeshLambertMaterial({ color: 0xffcc00, emissive: 0xffaa00, emissiveIntensity: 0.5, flatShading: true });
    const white = M(0xeeeeee);

    const mount = new THREE.Group();

    // ── BODY — long, wide, sturdy ──
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.35, 2.0, 6), green);
    body.position.set(0, 0, 0);
    body.rotation.x = Math.PI / 2;
    mount.add(body);
    // belly
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.3, 1.8, 6), darkGreen);
    belly.position.set(0, -0.15, 0);
    belly.rotation.x = Math.PI / 2;
    mount.add(belly);

    // ── SPINE RIDGES ──
    for (let i = 0; i < 10; i++) {
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 4), greenSpine);
      spine.position.set(0, 0.2, -0.7 + i * 0.16);
      spine.rotation.z = Math.PI / 4;
      mount.add(spine);
    }

    // ── SADDLE AREA — gold pad where player sits ──
    const saddle = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.06, 5), gold);
    saddle.position.set(0, 0.18, -0.1);
    mount.add(saddle);
    // saddle rim front
    const saddleFront = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.12, 5), goldBright);
    saddleFront.position.set(0, 0.2, 0.18);
    mount.add(saddleFront);
    // saddle rim back
    const saddleBack = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 5), goldBright);
    saddleBack.position.set(0, 0.2, -0.38);
    mount.add(saddleBack);

    // ── HEAD — wide crocodile head ──
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.28, 0.5, 5), green);
    head.position.set(0, 0.08, 1.2);
    head.rotation.x = Math.PI / 2;
    mount.add(head);
    // snout — long
    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.6, 5), green);
    snout.position.set(0, 0.04, 1.7);
    snout.rotation.x = Math.PI / 2;
    mount.add(snout);
    // snout ridge
    const snoutRidge = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.55, 5), greenSpine);
    snoutRidge.position.set(0, 0.16, 1.65);
    snoutRidge.rotation.x = Math.PI / 2;
    mount.add(snoutRidge);
    // lower jaw
    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.5, 5), darkGreen);
    jaw.position.set(0, -0.06, 1.6);
    jaw.rotation.x = Math.PI / 2;
    mount.add(jaw);
    // teeth
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.04, 4), white);
      tooth.position.set(side * 0.18, 0.0, 1.4 + Math.floor(i / 2) * 0.15);
      mount.add(tooth);
    }
    // eyes
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 4), eyeMat);
    eyeL.position.set(-0.26, 0.2, 1.25);
    mount.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.04, 5, 4), eyeMat);
    eyeR.position.set(0.26, 0.2, 1.25);
    mount.add(eyeR);
    // nostrils
    const nostrilMat = M(0x0a2a0a);
    const nostrilL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 4, 3), nostrilMat);
    nostrilL.position.set(-0.12, 0.1, 2.0);
    mount.add(nostrilL);
    const nostrilR = new THREE.Mesh(new THREE.SphereGeometry(0.025, 4, 3), nostrilMat);
    nostrilR.position.set(0.12, 0.1, 2.0);
    mount.add(nostrilR);

    // ── TAIL — 3 segments ──
    this._mountTailSegs = [];
    const tail1 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.2, 0.5, 5), green);
    tail1.position.set(0, 0, -1.2);
    tail1.rotation.x = Math.PI / 2;
    mount.add(tail1);
    this._mountTailSegs.push(tail1);
    const tail2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.45, 5), greenLt);
    tail2.position.set(0, 0, -1.6);
    tail2.rotation.x = Math.PI / 2;
    mount.add(tail2);
    this._mountTailSegs.push(tail2);
    const tail3 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.35, 5), darkGreen);
    tail3.position.set(0, 0, -1.95);
    tail3.rotation.x = Math.PI / 2;
    mount.add(tail3);
    this._mountTailSegs.push(tail3);

    // ── LEGS — thick, powerful ──
    const legGeo = new THREE.CylinderGeometry(0.1, 0.09, 0.22, 5);
    const legFL = new THREE.Mesh(legGeo, darkGreen);
    legFL.position.set(-0.4, -0.22, 0.65);
    mount.add(legFL);
    const legFR = new THREE.Mesh(legGeo, darkGreen);
    legFR.position.set(0.4, -0.22, 0.65);
    mount.add(legFR);
    const legBL = new THREE.Mesh(legGeo, darkGreen);
    legBL.position.set(-0.4, -0.22, -0.55);
    mount.add(legBL);
    const legBR = new THREE.Mesh(legGeo, darkGreen);
    legBR.position.set(0.4, -0.22, -0.55);
    mount.add(legBR);
    this._mountLegs = [legFL, legFR, legBL, legBR];

    // ── GOLD CHAINS — draped over body ──
    for (let i = 0; i < 8; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 3, 5), gold);
      link.position.set(-0.35 + i * 0.1, 0.18, 0.5);
      mount.add(link);
    }
    for (let i = 0; i < 8; i++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 3, 5), gold);
      link.position.set(-0.35 + i * 0.1, 0.18, -0.4);
      mount.add(link);
    }
    // gold medallion on head
    const medallion = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), goldBright);
    medallion.position.set(0, 0.2, 1.2);
    mount.add(medallion);

    // position croc at ground level, raise player body to sit on top
    mount.position.set(0, 0, 0.3);
    this.mountMesh = mount;
    this.mesh.add(this.mountMesh);

    // save pre-mount positions
    this._preMountUpperBodyY = this.upperBody.position.y;
    this._preMountLegLY = this.leftLeg.position.y;
    this._preMountLegRY = this.rightLeg.position.y;
    // raise player body up to sit on the croc's back
    const rideHeight = 0.45;
    this.upperBody.position.y += rideHeight;
    this.leftLeg.position.y += rideHeight;
    this.rightLeg.position.y += rideHeight;
    // raise tail too if present
    if (this.tailGroup) this.tailGroup.position.y += rideHeight;
    // bend legs to riding pose — straddling the croc
    this.leftLeg.rotation.x = 0.6;
    this.rightLeg.rotation.x = 0.6;
    this.leftLeg.rotation.z = 0.25;
    this.rightLeg.rotation.z = -0.25;
  }

  _removeMountMesh() {
    if (this.mountMesh) {
      this.mesh.remove(this.mountMesh);
      this.mountMesh = null;
      this._mountTailSegs = null;
      this._mountLegs = null;
      // reset riding pose — restore original positions
      this.upperBody.position.y = this._preMountUpperBodyY || 0;
      this.leftLeg.position.y = this._preMountLegLY || 0.65;
      this.rightLeg.position.y = this._preMountLegRY || 0.65;
      if (this.tailGroup) this.tailGroup.position.y = 0.68;
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.leftLeg.rotation.z = 0;
      this.rightLeg.rotation.z = 0;
    }
  }

  trySummon() {
    if (!this.hasSobekName || this.summonCooldown > 0 || this.summonActive) return null;
    this.summonActive = true;
    this.summonTimer = CONFIG.SOBEK_SUMMON_DURATION;
    this.summonCooldown = 0; // cooldown starts after crocs expire
    // Return player position so Game.js can spawn the crocodile entities
    return this.mesh.position.clone();
  }

  tryDodge() {
    if (this.dodgeTimer > 0 || this.dodgeCooldown > 0) return false;
    this.dodgeTimer = CONFIG.DODGE_DURATION;
    this.dodgeCooldown = CONFIG.DODGE_COOLDOWN;
    // sidestep perpendicular to facing direction, alternating left/right
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.mesh.quaternion).normalize();
    this.dodgeDir.copy(right).multiplyScalar(this._dodgeSide);
    this._dodgeSide *= -1;
    this.iFrames = CONFIG.DODGE_DURATION + 0.08;
    return true;
  }

  /** Get attack origin and direction */
  getAttackRay() {
    const origin = this.mesh.position.clone();
    origin.y += 1.0;
    const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(this.mesh.quaternion).normalize();
    return { origin, dir };
  }

  /* ── collision ── */

  _collideWalls(wallBoxes) {
    const px = this.mesh.position.x;
    const pz = this.mesh.position.z;
    const r = CONFIG.PLAYER_RADIUS;

    for (const b of wallBoxes) {
      // AABB vs circle in XZ
      const cx = Math.max(b.minX, Math.min(px, b.maxX));
      const cz = Math.max(b.minZ, Math.min(pz, b.maxZ));
      const dx = px - cx;
      const dz = pz - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = r - dist;
        this.mesh.position.x += (dx / dist) * push;
        this.mesh.position.z += (dz / dist) * push;
      }
    }
    // clamp y
    this.mesh.position.y = 0;
  }
}
