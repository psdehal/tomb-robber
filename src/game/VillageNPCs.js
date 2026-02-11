import * as THREE from 'three';
import { pixelMat } from './PixelTextures.js';

const _dir = new THREE.Vector3();

/** Wandering village NPC */
class VillageNPC {
  constructor(scene, type, position) {
    this.scene = scene;
    this.type = type;
    this.speed = 1.2 + Math.random() * 0.8;
    this._walkCycle = Math.random() * Math.PI * 2;
    this._idleTimer = Math.random() * 3;
    this._moveTimer = 2 + Math.random() * 4;
    this._state = Math.random() > 0.5 ? 'walk' : 'idle';
    this._targetX = position.x;
    this._targetZ = position.z;

    this.mesh = this._build(type);
    this.mesh.position.copy(position);
    this.mesh.position.y = 0;
    scene.add(this.mesh);
  }

  _build(type) {
    const g = new THREE.Group();
    const M = (c) => pixelMat(c, 'fabric');

    const palette = this._getPalette(type);

    // legs
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.12, 0.75, 0);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.2), M(palette.pants));
    legL.position.y = -0.3;
    this.leftLeg.add(legL);
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.22), M(palette.shoes));
    footL.position.set(0, -0.68, 0.03);
    this.leftLeg.add(footL);
    g.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.12, 0.75, 0);
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.2), M(palette.pants));
    legR.position.y = -0.3;
    this.rightLeg.add(legR);
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.22), M(palette.shoes));
    footR.position.set(0, -0.68, 0.03);
    this.rightLeg.add(footR);
    g.add(this.rightLeg);

    // torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.5), M(palette.shirt));
    torso.position.y = 1.15;
    g.add(torso);
    // belt
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.52), M(palette.belt));
    belt.position.y = 0.85;
    g.add(belt);

    // arms
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.32, 1.35, 0);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), M(palette.shirt));
    armL.position.y = -0.22;
    this.leftArm.add(armL);
    const handL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), M(palette.skin));
    handL.position.y = -0.52;
    this.leftArm.add(handL);
    g.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.32, 1.35, 0);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.16), M(palette.shirt));
    armR.position.y = -0.22;
    this.rightArm.add(armR);
    const handR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), M(palette.skin));
    handR.position.y = -0.52;
    this.rightArm.add(handR);
    g.add(this.rightArm);

    // head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.27, 0.27), M(palette.skin));
    head.position.y = 1.68;
    g.add(head);

    // eyes
    const eyeGeo = new THREE.BoxGeometry(0.045, 0.045, 0.045);
    const eyeMat = M(0x222222);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(-0.08, 1.7, 0.18);
    g.add(eyeL);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeR.position.set(0.08, 1.7, 0.18);
    g.add(eyeR);

    // type-specific extras
    this._addExtras(g, type, palette, M);

    return g;
  }

  _getPalette(type) {
    switch (type) {
      case 'guard':
        return { shirt: 0x664433, pants: 0x443322, shoes: 0x332211, belt: 0x555555, skin: 0xcc9966, hat: 0x555555 };
      case 'merchant':
        return { shirt: 0xcc8833, pants: 0x886644, shoes: 0x553322, belt: 0xaa8833, skin: 0xbb8855, hat: 0xddaa44 };
      case 'elder':
        return { shirt: 0xccccbb, pants: 0x888877, shoes: 0x554433, belt: 0x776655, skin: 0xcc9966, hat: 0xddddcc };
      case 'child':
        return { shirt: 0x4488cc, pants: 0x664433, shoes: 0x443322, belt: 0x554433, skin: 0xddaa77, hat: 0x4488cc };
      case 'woman':
        return { shirt: 0xaa3355, pants: 0x664444, shoes: 0x443333, belt: 0x885544, skin: 0xddaa77, hat: 0xcc4466 };
      case 'farmer':
        return { shirt: 0x558844, pants: 0x665533, shoes: 0x443322, belt: 0x776633, skin: 0xcc9966, hat: 0x887744 };
      default: // villager
        return { shirt: 0x886655, pants: 0x554433, shoes: 0x332211, belt: 0x665544, skin: 0xcc9966, hat: 0x776655 };
    }
  }

  _addExtras(g, type, palette, M) {
    switch (type) {
      case 'guard': {
        // helmet
        const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), M(palette.hat));
        helmet.position.y = 1.9;
        g.add(helmet);
        // helmet brim
        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), M(palette.hat));
        brim.position.set(0, 1.78, 0.15);
        g.add(brim);
        // spear in right hand
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 0.06), M(0x664422));
        shaft.position.set(0.32, 1.6, 0.1);
        g.add(shaft);
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.15, 0.07), M(0x888899));
        tip.position.set(0.32, 2.65, 0.1);
        g.add(tip);
        // chest plate
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.4), M(0x777788));
        plate.position.set(0, 1.2, 0.16);
        g.add(plate);
        break;
      }
      case 'merchant': {
        // turban
        const turban = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.4), M(palette.hat));
        turban.position.y = 1.9;
        g.add(turban);
        const turbanTop = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.3), M(0xeebb55));
        turbanTop.position.y = 2.02;
        g.add(turbanTop);
        // sash
        const sash = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 0.32), M(0xcc4422));
        sash.position.set(-0.2, 1.1, 0);
        sash.rotation.z = 0.5;
        g.add(sash);
        break;
      }
      case 'elder': {
        // long beard
        const beard = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.3, 0.168), M(0xccccbb));
        beard.position.set(0, 1.45, 0.15);
        g.add(beard);
        // walking stick in left hand
        const stick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.6, 0.05), M(0x664422));
        stick.position.set(-0.35, 0.8, 0.1);
        g.add(stick);
        // robe extension
        const robe = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.3, 0.56), M(palette.shirt));
        robe.position.y = 0.82;
        g.add(robe);
        this.speed *= 0.6; // elders walk slower
        break;
      }
      case 'child': {
        // smaller scale
        g.scale.setScalar(0.65);
        this.speed *= 1.3; // children run faster
        break;
      }
      case 'woman': {
        // hair
        const hair = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), M(0x332211));
        hair.position.y = 1.88;
        g.add(hair);
        const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.225, 0.225), M(0x332211));
        hairBack.position.set(0, 1.7, -0.18);
        g.add(hairBack);
        // dress/skirt over legs
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.4, 0.56), M(palette.shirt));
        skirt.position.y = 0.8;
        g.add(skirt);
        break;
      }
      case 'farmer': {
        // straw hat
        const hatBrim = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.56), M(palette.hat));
        hatBrim.position.y = 1.87;
        g.add(hatBrim);
        const hatTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.36), M(palette.hat));
        hatTop.position.y = 1.97;
        g.add(hatTop);
        // hoe/tool on back
        const tool = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.2, 0.04), M(0x664422));
        tool.position.set(0.1, 1.3, -0.2);
        tool.rotation.z = 0.15;
        g.add(tool);
        const toolHead = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.04), M(0x666666));
        toolHead.position.set(0.15, 1.9, -0.2);
        g.add(toolHead);
        break;
      }
      default: {
        // simple headband
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.38), M(palette.hat));
        band.position.y = 1.82;
        g.add(band);
        break;
      }
    }
  }

  update(dt, bounds) {
    if (this._state === 'idle') {
      this._idleTimer -= dt;
      // idle sway
      this._walkCycle *= (1 - 3 * dt);
      this.leftLeg.rotation.x *= 0.9;
      this.rightLeg.rotation.x *= 0.9;
      this.leftArm.rotation.x *= 0.9;
      this.rightArm.rotation.x *= 0.9;
      if (this._idleTimer <= 0) {
        this._state = 'walk';
        this._moveTimer = 2 + Math.random() * 5;
        // pick random target within bounds
        this._targetX = (Math.random() - 0.5) * bounds * 1.6;
        this._targetZ = (Math.random() - 0.5) * bounds * 1.6;
      }
    } else {
      this._moveTimer -= dt;
      // walk toward target
      _dir.set(this._targetX - this.mesh.position.x, 0, this._targetZ - this.mesh.position.z);
      const dist = _dir.length();
      if (dist < 0.5 || this._moveTimer <= 0) {
        this._state = 'idle';
        this._idleTimer = 1.5 + Math.random() * 4;
        return;
      }
      _dir.normalize();
      this.mesh.position.addScaledVector(_dir, this.speed * dt);
      this.mesh.position.y = 0;
      // face direction
      this.mesh.rotation.y = Math.atan2(_dir.x, _dir.z);

      // walk animation
      this._walkCycle += dt * 7;
      const t = Math.sin(this._walkCycle);
      this.leftLeg.rotation.x = t * 0.5;
      this.rightLeg.rotation.x = -t * 0.5;
      this.leftArm.rotation.x = -t * 0.35;
      this.rightArm.rotation.x = t * 0.35;
      // bob
      this.mesh.position.y = Math.abs(t) * 0.03;
    }
  }

  remove() {
    this.scene.remove(this.mesh);
  }
}

/** Manages all wandering village NPCs */
export class VillageNPCManager {
  constructor(scene) {
    this.scene = scene;
    this.npcs = [];
    this._spawn();
  }

  _spawn() {
    const types = ['villager', 'guard', 'merchant', 'elder', 'child', 'woman', 'farmer'];
    const spawnPoints = [
      { x: 3, z: 2, type: 'villager' },
      { x: -5, z: 3, type: 'woman' },
      { x: 8, z: -2, type: 'merchant' },
      { x: -10, z: 1, type: 'guard' },
      { x: 12, z: 5, type: 'farmer' },
      { x: -3, z: 8, type: 'child' },
      { x: 6, z: 6, type: 'elder' },
      { x: -8, z: -3, type: 'villager' },
      { x: 15, z: -5, type: 'guard' },
      { x: -14, z: 7, type: 'woman' },
      { x: 0, z: -5, type: 'child' },
      { x: 10, z: 10, type: 'farmer' },
      { x: -16, z: -6, type: 'merchant' },
      { x: 5, z: -8, type: 'villager' },
      { x: -2, z: 12, type: 'woman' },
    ];

    for (const sp of spawnPoints) {
      const npc = new VillageNPC(
        this.scene,
        sp.type,
        new THREE.Vector3(sp.x, 0, sp.z)
      );
      this.npcs.push(npc);
    }
  }

  update(dt) {
    for (const npc of this.npcs) {
      npc.update(dt, 22);
    }
  }

  remove() {
    for (const npc of this.npcs) {
      npc.remove();
    }
    this.npcs.length = 0;
  }
}
