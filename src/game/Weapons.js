import * as THREE from 'three';
import { CONFIG } from '../config.js';

/* Build a chunky low-poly weapon mesh (Pixel Blade style) */
export function createWeaponMesh(type) {
  const g = new THREE.Group();
  const M = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

  switch (type) {
    case 'sword': {
      // grip
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), M(0x553322));
      grip.position.y = 0.0;
      g.add(grip);
      // pommel
      const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.1), M(0x888888));
      pommel.position.y = -0.12;
      g.add(pommel);
      // cross-guard
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.35), M(0x777777));
      guard.position.y = 0.12;
      g.add(guard);
      // blade — two-tone
      const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.12), M(0xbbbbcc));
      bladeCore.position.y = 0.52;
      g.add(bladeCore);
      // blade edge highlights
      const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.72, 0.13), M(0xddddee));
      edgeL.position.set(-0.035, 0.52, 0);
      g.add(edgeL);
      const edgeR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.72, 0.13), M(0xddddee));
      edgeR.position.set(0.035, 0.52, 0);
      g.add(edgeR);
      // fuller (center groove)
      const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.55, 0.04), M(0x999aaa));
      fuller.position.y = 0.48;
      g.add(fuller);
      // tip taper
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.08), M(0xccccdd));
      tip.position.y = 0.92;
      g.add(tip);
      break;
    }
    case 'spear': {
      // long shaft
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.5, 0.06), M(0x886633));
      shaft.position.y = 0.65;
      g.add(shaft);
      // shaft wrapping (grip area)
      const wrap1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.08), M(0x664422));
      wrap1.position.y = 0.1;
      g.add(wrap1);
      const wrap2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.08), M(0x664422));
      wrap2.position.y = 0.2;
      g.add(wrap2);
      // spearhead socket
      const socket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.1), M(0x777777));
      socket.position.y = 1.38;
      g.add(socket);
      // spearhead blade
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 4), M(0xbbbbcc));
      head.position.y = 1.55;
      g.add(head);
      // butt cap
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), M(0x666666));
      butt.position.y = -0.1;
      g.add(butt);
      break;
    }
    case 'greatsword': {
      // thick grip
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), M(0x442211));
      grip.position.y = -0.05;
      g.add(grip);
      // pommel (heavy)
      const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.14), M(0x666666));
      pommel.position.y = -0.22;
      g.add(pommel);
      // massive cross-guard
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.55), M(0x777777));
      guard.position.y = 0.14;
      g.add(guard);
      // guard ornaments
      const ornL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.06), M(0x888888));
      ornL.position.set(0, 0.14, -0.28);
      g.add(ornL);
      const ornR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.06), M(0x888888));
      ornR.position.set(0, 0.14, 0.28);
      g.add(ornR);
      // wide blade
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.22), M(0xaaaabb));
      blade.position.y = 0.75;
      g.add(blade);
      // blade center ridge
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 0.06), M(0x8888aa));
      ridge.position.y = 0.7;
      g.add(ridge);
      // edge highlights
      const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.1, 0.23), M(0xccccdd));
      edgeL.position.set(-0.04, 0.75, 0);
      g.add(edgeL);
      const edgeR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 1.1, 0.23), M(0xccccdd));
      edgeR.position.set(0.04, 0.75, 0);
      g.add(edgeR);
      break;
    }
    case 'bow': {
      // bow stave (curved via torus)
      const curve = new THREE.TorusGeometry(0.42, 0.035, 4, 10, Math.PI);
      const arc = new THREE.Mesh(curve, M(0x886633));
      arc.rotation.z = Math.PI / 2;
      arc.position.y = 0.5;
      g.add(arc);
      // grip wrapping
      const bowGrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.08), M(0x553322));
      bowGrip.position.y = 0.5;
      g.add(bowGrip);
      // string
      const stringGeo = new THREE.BoxGeometry(0.015, 0.82, 0.015);
      const string = new THREE.Mesh(stringGeo, M(0xccccaa));
      string.position.y = 0.5;
      g.add(string);
      // tip decorations
      const tipTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), M(0xaaaa88));
      tipTop.position.set(0, 0.92, 0);
      g.add(tipTop);
      const tipBot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), M(0xaaaa88));
      tipBot.position.set(0, 0.08, 0);
      g.add(tipBot);
      break;
    }
    case 'anubis': {
      // ── ANUBIS BLADE — ornate golden sword ──
      const M2 = (c, e, ei) => {
        const mat = new THREE.MeshLambertMaterial({ color: c, flatShading: true });
        if (e !== undefined) { mat.emissive = new THREE.Color(e); mat.emissiveIntensity = ei || 0.3; }
        return mat;
      };
      const goldBright = M(0xeebb33);
      const goldMid    = M(0xcc9922);
      const goldDark   = M(0x997711);
      const darkBrown  = M(0x332211);
      const blackMat   = M(0x1a1008);
      const glowGold   = M2(0xffdd55, 0xffaa22, 0.5);

      // grip — dark wrapped handle
      const aGrip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.07), darkBrown);
      aGrip.position.y = -0.08;
      g.add(aGrip);
      // grip wrapping bands
      for (let i = 0; i < 3; i++) {
        const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.09), goldDark);
        wrap.position.y = -0.18 + i * 0.1;
        g.add(wrap);
      }
      // pommel — small gold cap
      const aPommel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.1), goldMid);
      aPommel.position.y = -0.24;
      g.add(aPommel);

      // ── CROSSGUARD — ornate curved horns ──
      // center guard block
      const guardCenter = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.14), goldBright);
      guardCenter.position.y = 0.1;
      g.add(guardCenter);
      // dark inlay on guard center
      const guardInlay = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 0.08), blackMat);
      guardInlay.position.y = 0.1;
      g.add(guardInlay);

      // left horn — built from stepped blocks curving up and outward
      const hornParts = [
        // [x, y, z, w, h, d] — positions relative to guard center
        [-0.12, 0.08, 0, 0.12, 0.08, 0.1],
        [-0.2,  0.06, 0, 0.1,  0.08, 0.09],
        [-0.26, 0.1,  0, 0.08, 0.1,  0.08],
        [-0.3,  0.16, 0, 0.06, 0.1,  0.07],
        [-0.32, 0.24, 0, 0.06, 0.1,  0.06],
        [-0.3,  0.32, 0, 0.05, 0.08, 0.05],
      ];
      for (const [hx, hy, hz, hw, hh, hd] of hornParts) {
        // left horn
        const hl = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), goldMid);
        hl.position.set(hx, hy, hz);
        g.add(hl);
        // right horn (mirrored)
        const hr = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), goldMid);
        hr.position.set(-hx, hy, hz);
        g.add(hr);
      }
      // horn tips — brighter gold
      const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.04), goldBright);
      tipL.position.set(-0.28, 0.38, 0);
      g.add(tipL);
      const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.04), goldBright);
      tipR.position.set(0.28, 0.38, 0);
      g.add(tipR);

      // guard accent — dark decorative pieces between horns
      const guardAccL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.06), darkBrown);
      guardAccL.position.set(-0.15, 0.14, 0);
      g.add(guardAccL);
      const guardAccR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.06), darkBrown);
      guardAccR.position.set(0.15, 0.14, 0);
      g.add(guardAccR);

      // ── BLADE — wide golden with dark center and bright edges ──
      // blade dark center
      const bladeCenter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 0.1), goldDark);
      bladeCenter.position.y = 0.6;
      g.add(bladeCenter);
      // blade bright glowing core
      const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.8, 0.06), glowGold);
      bladeCore.position.y = 0.58;
      g.add(bladeCore);
      // gold edge left
      const bladeEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.82, 0.12), goldBright);
      bladeEdgeL.position.set(-0.04, 0.59, 0);
      g.add(bladeEdgeL);
      // gold edge right
      const bladeEdgeR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.82, 0.12), goldBright);
      bladeEdgeR.position.set(0.04, 0.59, 0);
      g.add(bladeEdgeR);
      // outer edge trim
      const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.78, 0.13), goldMid);
      trimL.position.set(-0.055, 0.59, 0);
      g.add(trimL);
      const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.78, 0.13), goldMid);
      trimR.position.set(0.055, 0.59, 0);
      g.add(trimR);

      // blade base — wider where it meets the guard
      const bladeBase = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.16), goldMid);
      bladeBase.position.y = 0.2;
      g.add(bladeBase);

      // ── BLADE TIP — stepped taper ──
      const tipBlock1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.1), goldBright);
      tipBlock1.position.y = 1.04;
      g.add(tipBlock1);
      const tipBlock2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.07), goldBright);
      tipBlock2.position.y = 1.1;
      g.add(tipBlock2);
      const tipBlock3 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.04), glowGold);
      tipBlock3.position.y = 1.15;
      g.add(tipBlock3);

      // stepped pixel edges along blade (pixelated look)
      for (let i = 0; i < 4; i++) {
        const stepH = 0.04;
        const stepY = 0.3 + i * 0.2;
        const stepW = 0.13 - i * 0.005;
        const sL = new THREE.Mesh(new THREE.BoxGeometry(0.02, stepH, stepW), goldMid);
        sL.position.set(-0.05, stepY, 0);
        g.add(sL);
        const sR = new THREE.Mesh(new THREE.BoxGeometry(0.02, stepH, stepW), goldMid);
        sR.position.set(0.05, stepY, 0);
        g.add(sR);
      }
      break;
    }
    case 'magic': {
      // ornate shaft
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.06), M(0x443366));
      shaft.position.y = 0.5;
      g.add(shaft);
      // shaft bands
      for (let i = 0; i < 3; i++) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.08), M(0xccaa33));
        band.position.y = 0.15 + i * 0.3;
        g.add(band);
      }
      // crystal cradle (fork at top)
      const cradleL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.04), M(0x554477));
      cradleL.position.set(-0.06, 1.08, 0);
      cradleL.rotation.z = 0.2;
      g.add(cradleL);
      const cradleR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.04), M(0x554477));
      cradleR.position.set(0.06, 1.08, 0);
      cradleR.rotation.z = -0.2;
      g.add(cradleR);
      // glowing orb
      const orb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.13, 0),
        new THREE.MeshLambertMaterial({ color: 0xffcc00, emissive: 0xffaa00, emissiveIntensity: 0.6 })
      );
      orb.position.y = 1.18;
      g.add(orb);
      // inner orb glow
      const innerOrb = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.07, 0),
        new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffcc44, emissiveIntensity: 0.8, transparent: true, opacity: 0.7 })
      );
      innerOrb.position.y = 1.18;
      g.add(innerOrb);
      // butt gem
      const gem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), M(0x9944cc));
      gem.position.y = -0.08;
      gem.rotation.z = Math.PI / 4;
      g.add(gem);
      break;
    }
  }
  return g;
}

/* Projectile pool for ranged weapons */
export class ProjectileManager {
  constructor(scene) {
    this.scene = scene;
    this.projectiles = [];
    this.mat = new THREE.MeshLambertMaterial({ color: 0xffcc44, emissive: 0xffaa00, emissiveIntensity: 0.6 });
    this.geo = new THREE.SphereGeometry(0.12, 4, 4);
  }

  fire(origin, direction, damage, owner) {
    const mesh = new THREE.Mesh(this.geo, this.mat);
    mesh.position.copy(origin);
    this.scene.add(mesh);
    this.projectiles.push({
      mesh,
      dir: direction.clone().normalize(),
      damage,
      owner,
      life: CONFIG.PROJECTILE_LIFETIME
    });
  }

  update(dt, enemies, player) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.mesh.position.addScaledVector(p.dir, CONFIG.PROJECTILE_SPEED * dt);
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }
      // check hits
      if (p.owner === 'player') {
        for (const e of enemies) {
          if (!e.alive) continue;
          if (p.mesh.position.distanceTo(e.mesh.position) < 1.0) {
            e.takeDamage(p.damage);
            this.scene.remove(p.mesh);
            this.projectiles.splice(i, 1);
            break;
          }
        }
      } else {
        if (p.mesh.position.distanceTo(player.mesh.position) < CONFIG.PLAYER_RADIUS + 0.3) {
          player.takeDamage(p.damage);
          this.scene.remove(p.mesh);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  clear() {
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles.length = 0;
  }
}
