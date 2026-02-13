import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { pixelMat } from './PixelTextures.js';

/* Build a chunky low-poly weapon mesh (Pixel Blade style) */
export function createWeaponMesh(type) {
  const g = new THREE.Group();
  const M = (c) => pixelMat(c, 'metal');

  switch (type) {
    case 'sword': {
      // grip
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.22, 0.035*2), M(0x553322));
      grip.position.y = 0.0;
      g.add(grip);
      // pommel
      const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.05*1.4, 0.05*1.4), M(0x888888));
      pommel.position.y = -0.12;
      g.add(pommel);
      // cross-guard
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.35, 0.03*2), M(0x777777));
      guard.position.y = 0.12;
      guard.rotation.x = Math.PI / 2;
      g.add(guard);
      // blade — two-tone
      const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.75, 0.06*2), M(0xbbbbcc));
      bladeCore.position.y = 0.52;
      g.add(bladeCore);
      // blade edge highlights
      const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, 0.72, 0.01*2), M(0xddddee));
      edgeL.position.set(-0.035, 0.52, 0);
      g.add(edgeL);
      const edgeR = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, 0.72, 0.01*2), M(0xddddee));
      edgeR.position.set(0.035, 0.52, 0);
      g.add(edgeR);
      // fuller (center groove)
      const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.55, 0.035*2), M(0x999aaa));
      fuller.position.y = 0.48;
      g.add(fuller);
      // tip taper
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.1, 0.04*1.4), M(0xccccdd));
      tip.position.y = 0.92;
      g.add(tip);
      // sub-pixel: light reflection strip along blade
      const reflStrip = new THREE.Mesh(new THREE.BoxGeometry(0.008*2, 0.65, 0.008*2), M(0xeeeeff));
      reflStrip.position.set(0.015, 0.52, 0.04);
      g.add(reflStrip);
      // sub-pixel: cross-guard rivets
      const rivetL = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.2, 0.02*1.2, 0.02*1.2), M(0x999999));
      rivetL.position.set(0, 0.12, -0.12);
      g.add(rivetL);
      const rivetR = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.2, 0.02*1.2, 0.02*1.2), M(0x999999));
      rivetR.position.set(0, 0.12, 0.12);
      g.add(rivetR);
      // sub-pixel: pommel gem
      const pommelGem = new THREE.Mesh(new THREE.BoxGeometry(0.03*1.4, 0.03*1.4, 0.03*1.4), M(0x4444aa));
      pommelGem.position.y = -0.12;
      g.add(pommelGem);
      break;
    }
    case 'spear': {
      // long shaft
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 1.5, 0.03*2), M(0x886633));
      shaft.position.y = 0.65;
      g.add(shaft);
      // shaft wrapping (grip area)
      const wrap1 = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.04, 0.04*2), M(0x664422));
      wrap1.position.y = 0.1;
      g.add(wrap1);
      const wrap2 = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.04, 0.04*2), M(0x664422));
      wrap2.position.y = 0.2;
      g.add(wrap2);
      // spearhead socket
      const socket = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.08, 0.05*2), M(0x777777));
      socket.position.y = 1.38;
      g.add(socket);
      // spearhead blade
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.09*1.4, 0.3, 0.09*1.4), M(0xbbbbcc));
      head.position.y = 1.55;
      g.add(head);
      // butt cap
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.06, 0.04*2), M(0x666666));
      butt.position.y = -0.1;
      g.add(butt);
      // sub-pixel: bronze bands around spearhead socket
      const spBand1 = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.02, 0.06*2), M(0xcc8844));
      spBand1.position.y = 1.35;
      g.add(spBand1);
      const spBand2 = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.02, 0.06*2), M(0xcc8844));
      spBand2.position.y = 1.41;
      g.add(spBand2);
      // sub-pixel: wood grain line along shaft
      const spGrain = new THREE.Mesh(new THREE.BoxGeometry(0.008*2, 1.2, 0.008*2), M(0x775522));
      spGrain.position.set(0.02, 0.55, 0.02);
      g.add(spGrain);
      // sub-pixel: feather/tassel near spearhead
      const feather1 = new THREE.Mesh(new THREE.BoxGeometry(0.03*1.2, 0.03*1.2, 0.03*1.2), M(0xcc3333));
      feather1.position.set(0.04, 1.32, 0);
      feather1.rotation.z = 0.4;
      g.add(feather1);
      const feather2 = new THREE.Mesh(new THREE.BoxGeometry(0.025*1.2, 0.025*1.2, 0.025*1.2), M(0xcc3333));
      feather2.position.set(-0.04, 1.30, 0);
      feather2.rotation.z = -0.3;
      g.add(feather2);
      const feather3 = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.2, 0.02*1.2, 0.02*1.2), M(0xcc3333));
      feather3.position.set(0.03, 1.28, 0.03);
      feather3.rotation.z = 0.5;
      g.add(feather3);
      break;
    }
    case 'greatsword': {
      // thick grip
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.35, 0.04*2), M(0x442211));
      grip.position.y = -0.05;
      g.add(grip);
      // pommel (heavy)
      const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.07*1.4, 0.07*1.4, 0.07*1.4), M(0x666666));
      pommel.position.y = -0.22;
      g.add(pommel);
      // massive cross-guard
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.55, 0.04*2), M(0x777777));
      guard.position.y = 0.14;
      guard.rotation.x = Math.PI / 2;
      g.add(guard);
      // guard ornaments
      const ornL = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.04*1.4, 0.04*1.4), M(0x888888));
      ornL.position.set(0, 0.14, -0.28);
      g.add(ornL);
      const ornR = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.04*1.4, 0.04*1.4), M(0x888888));
      ornR.position.set(0, 0.14, 0.28);
      g.add(ornR);
      // wide blade
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11*2, 1.15, 0.11*2), M(0xaaaabb));
      blade.position.y = 0.75;
      g.add(blade);
      // blade center ridge
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 1.0, 0.05*2), M(0x8888aa));
      ridge.position.y = 0.7;
      g.add(ridge);
      // edge highlights
      const edgeL = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, 1.1, 0.01*2), M(0xccccdd));
      edgeL.position.set(-0.04, 0.75, 0);
      g.add(edgeL);
      const edgeR = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, 1.1, 0.01*2), M(0xccccdd));
      edgeR.position.set(0.04, 0.75, 0);
      g.add(edgeR);
      // sub-pixel: blood groove / fuller along center
      const gsFuller = new THREE.Mesh(new THREE.BoxGeometry(0.02*2, 0.8, 0.02*2), M(0x777788));
      gsFuller.position.y = 0.72;
      g.add(gsFuller);
      // sub-pixel: rune markings along the blade (emissive blue) — keep as tiny boxes
      const gsRuneMat = new THREE.MeshLambertMaterial({ color: 0x6666aa, emissive: 0x3344aa, emissiveIntensity: 0.2, flatShading: true });
      const gsRune1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.03), gsRuneMat);
      gsRune1.position.set(0, 0.45, 0.08);
      g.add(gsRune1);
      const gsRune2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.03), gsRuneMat);
      gsRune2.position.set(0, 0.65, 0.08);
      g.add(gsRune2);
      const gsRune3 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.03), gsRuneMat);
      gsRune3.position.set(0, 0.85, 0.08);
      g.add(gsRune3);
      // sub-pixel: leather wrap texture on grip (alternating brown bands)
      const gsWrap1 = new THREE.Mesh(new THREE.BoxGeometry(0.045*2, 0.03, 0.045*2), M(0x553311));
      gsWrap1.position.y = -0.08;
      g.add(gsWrap1);
      const gsWrap2 = new THREE.Mesh(new THREE.BoxGeometry(0.045*2, 0.03, 0.045*2), M(0x664422));
      gsWrap2.position.y = 0.02;
      g.add(gsWrap2);
      break;
    }
    case 'bow': {
      // bow stave (voxel pixel segments replacing torus)
      const bowStaveMat = M(0x886633);
      const staveSegs = [
        { y: 0.92, x: 0, w: 0.07, h: 0.08 },
        { y: 0.84, x: -0.08, w: 0.07, h: 0.08 },
        { y: 0.76, x: -0.14, w: 0.07, h: 0.08 },
        { y: 0.68, x: -0.18, w: 0.07, h: 0.08 },
        { y: 0.60, x: -0.20, w: 0.07, h: 0.08 },
        { y: 0.50, x: -0.20, w: 0.07, h: 0.12 },
        { y: 0.40, x: -0.20, w: 0.07, h: 0.08 },
        { y: 0.32, x: -0.18, w: 0.07, h: 0.08 },
        { y: 0.24, x: -0.14, w: 0.07, h: 0.08 },
        { y: 0.16, x: -0.08, w: 0.07, h: 0.08 },
        { y: 0.08, x: 0, w: 0.07, h: 0.08 },
      ];
      for (const seg of staveSegs) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(seg.w, seg.h, 0.07), bowStaveMat);
        s.position.set(seg.x, seg.y, 0);
        g.add(s);
      }
      // grip wrapping
      const bowGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.15, 0.04*2), M(0x553322));
      bowGrip.position.y = 0.5;
      g.add(bowGrip);
      // string
      const stringGeo = new THREE.BoxGeometry(0.007*2, 0.82, 0.007*2);
      const string = new THREE.Mesh(stringGeo, M(0xccccaa));
      string.position.y = 0.5;
      g.add(string);
      // tip decorations
      const tipTop = new THREE.Mesh(new THREE.BoxGeometry(0.035*1.4, 0.035*1.4, 0.035*1.4), M(0xaaaa88));
      tipTop.position.set(0, 0.92, 0);
      g.add(tipTop);
      const tipBot = new THREE.Mesh(new THREE.BoxGeometry(0.035*1.4, 0.035*1.4, 0.035*1.4), M(0xaaaa88));
      tipBot.position.set(0, 0.08, 0);
      g.add(tipBot);
      // sub-pixel: wood grain detail along stave
      const bowGrain = new THREE.Mesh(new THREE.BoxGeometry(0.008*2, 0.12, 0.008*2), M(0x664422));
      bowGrain.position.set(-0.04, 0.7, 0);
      g.add(bowGrain);
      const bowGrain2 = new THREE.Mesh(new THREE.BoxGeometry(0.008*2, 0.12, 0.008*2), M(0x664422));
      bowGrain2.position.set(0.04, 0.3, 0);
      g.add(bowGrain2);
      // sub-pixel: decorative notches near tips
      const notchTop = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.2, 0.02*1.2, 0.02*1.2), M(0x997744));
      notchTop.position.set(0, 0.86, 0.02);
      g.add(notchTop);
      const notchBot = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.2, 0.02*1.2, 0.02*1.2), M(0x997744));
      notchBot.position.set(0, 0.14, 0.02);
      g.add(notchBot);
      // sub-pixel: nocked arrow on the string
      const arrowShaft = new THREE.Mesh(new THREE.BoxGeometry(0.008*2, 0.4, 0.008*2), M(0x775533));
      arrowShaft.position.set(0, 0.5, 0.03);
      g.add(arrowShaft);
      const arrowTip = new THREE.Mesh(new THREE.BoxGeometry(0.015*1.4, 0.05, 0.015*1.4), M(0x999999));
      arrowTip.position.set(0, 0.72, 0.03);
      g.add(arrowTip);
      break;
    }
    case 'khopesh': {
      // ── KHOPESH — curved Egyptian sickle-sword ──
      const kBrown   = M(0x664422);
      const kBrownDk = M(0x443311);
      const kGold    = M(0xddaa33);
      const kGoldBr  = M(0xffcc44);
      const kSteel   = M(0xaabbcc);
      const kSteelLt = M(0xccddee);
      const kDark    = M(0x222222);

      // ── HANDLE — brown wrapped grip ──
      const kGrip = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.24, 0.035*2), kBrown);
      kGrip.position.y = -0.04;
      g.add(kGrip);
      // wrap bands
      for (let i = 0; i < 4; i++) {
        const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.043*2, 0.02, 0.043*2), kBrownDk);
        wrap.position.y = -0.14 + i * 0.07;
        g.add(wrap);
      }
      // pommel
      const kPommel = new THREE.Mesh(new THREE.BoxGeometry(0.045*1.4, 0.045*1.4, 0.045*1.4), kGold);
      kPommel.position.y = -0.18;
      g.add(kPommel);

      // ── CROSS-GUARD — gold wing-shaped ──
      const guardCenter = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.07, 0.06*2), kGold);
      guardCenter.position.y = 0.12;
      g.add(guardCenter);
      // wing extensions along Z
      const wingF = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.1, 0.04*2), kGoldBr);
      wingF.position.set(0, 0.13, 0.1);
      wingF.rotation.x = Math.PI / 2;
      g.add(wingF);
      const wingB = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.1, 0.04*2), kGoldBr);
      wingB.position.set(0, 0.13, -0.1);
      wingB.rotation.x = Math.PI / 2;
      g.add(wingB);
      // wing tips curve up
      const wingTipF = new THREE.Mesh(new THREE.BoxGeometry(0.035*1.4, 0.035*1.4, 0.035*1.4), kGold);
      wingTipF.position.set(0, 0.17, 0.17);
      g.add(wingTipF);
      const wingTipB = new THREE.Mesh(new THREE.BoxGeometry(0.035*1.4, 0.035*1.4, 0.035*1.4), kGold);
      wingTipB.position.set(0, 0.17, -0.17);
      g.add(wingTipB);

      // ── STRAIGHT BLADE SECTION ──
      const straightBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.35, 0.05*2), kSteel);
      straightBlade.position.y = 0.34;
      g.add(straightBlade);
      // gold inlay running along blade spine
      const inlay1 = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.33, 0.035*2), kGold);
      inlay1.position.set(0, 0.34, 0);
      g.add(inlay1);
      // edge highlight
      const straightEdge = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, 0.33, 0.01*2), kSteelLt);
      straightEdge.position.set(0, 0.34, 0);
      g.add(straightEdge);

      // ── CURVED HOOK SECTION — stepped pixel blocks curving outward ──
      // The khopesh blade curves outward (along Z+) then hooks back
      const curveBlocks = [
        // [y, z, w, h, d] — each block steps the curve
        [0.54, 0.02, 0.06, 0.08, 0.1],
        [0.60, 0.06, 0.06, 0.07, 0.1],
        [0.66, 0.11, 0.06, 0.07, 0.1],
        [0.71, 0.17, 0.06, 0.07, 0.1],
        [0.75, 0.24, 0.06, 0.07, 0.09],
        [0.78, 0.31, 0.06, 0.07, 0.08],
        [0.80, 0.38, 0.06, 0.06, 0.07],
        [0.80, 0.44, 0.05, 0.06, 0.06],
      ];
      for (const [cy, cz, cw, ch, cd] of curveBlocks) {
        // steel blade
        const block = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), kSteel);
        block.position.set(0, cy, cz);
        g.add(block);
        // gold inlay on each curve block
        const blockInlay = new THREE.Mesh(new THREE.BoxGeometry((cw + 0.01), ch * 0.5, cd * 0.3), kGold);
        blockInlay.position.set(0, cy, cz);
        g.add(blockInlay);
        // bright edge on outer curve
        const blockEdge = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, ch, 0.01*2), kSteelLt);
        blockEdge.position.set(0, cy, cz);
        g.add(blockEdge);
      }

      // dark outline blocks on inner curve
      for (let i = 0; i < 5; i++) {
        const iy = 0.55 + i * 0.06;
        const iz = -0.02 + i * 0.04;
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.2, 0.02*1.2, 0.02*1.2), kDark);
        inner.position.set(0, iy, iz);
        g.add(inner);
      }

      // sub-pixel: hieroglyph markings on straight blade section — keep as tiny boxes
      const kHieroMat = M(0x997711);
      const kHiero1 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.04, 0.02), kHieroMat);
      kHiero1.position.set(0.03, 0.22, 0.04);
      g.add(kHiero1);
      const kHiero2 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.04, 0.02), kHieroMat);
      kHiero2.position.set(-0.03, 0.30, 0.04);
      g.add(kHiero2);
      const kHiero3 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.04, 0.02), kHieroMat);
      kHiero3.position.set(0.03, 0.38, 0.04);
      g.add(kHiero3);
      const kHiero4 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.04, 0.02), kHieroMat);
      kHiero4.position.set(-0.03, 0.46, 0.04);
      g.add(kHiero4);
      // sub-pixel: scarab detail on guard center
      const scarabMat = M(0x338855);
      const scarab1 = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.4, 0.02*1.4, 0.02*1.4), scarabMat);
      scarab1.position.set(0, 0.12, 0.06);
      g.add(scarab1);
      const scarab2 = new THREE.Mesh(new THREE.BoxGeometry(0.018*1.2, 0.018*1.2, 0.018*1.2), scarabMat);
      scarab2.position.set(0, 0.14, 0.06);
      g.add(scarab2);
      const scarab3 = new THREE.Mesh(new THREE.BoxGeometry(0.012*1.4, 0.012*1.4, 0.012*1.4), M(0x44aa66));
      scarab3.position.set(0, 0.12, 0.065);
      g.add(scarab3);

      break;
    }
    case 'compound': {
      // ── DESERT BOW — compound bow with cams ──
      const cBlack   = M(0x222222);
      const cGreen   = M(0x446633);
      const cGreenLt = M(0x558844);
      const cGreenDk = M(0x334422);
      const cGrey    = M(0x999999);
      const cGreyLt  = M(0xbbbbbb);
      const cBrown   = M(0x775533);
      const cBrownDk = M(0x553322);
      const cRed     = M(0xcc3333);

      // ── RISER (center frame) — dark/black mechanical frame ──
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.25, 0.035*2), cBlack);
      riser.position.y = 0.5;
      g.add(riser);
      // riser shelf (arrow rest) — keep as flat box for functional shape
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.04), cBlack);
      shelf.position.set(0, 0.55, 0.04);
      g.add(shelf);
      // grip — brown leather wrap
      const cGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.13, 0.04*2), cBrown);
      cGrip.position.y = 0.46;
      g.add(cGrip);
      // grip wrapping
      for (let i = 0; i < 3; i++) {
        const gw = new THREE.Mesh(new THREE.BoxGeometry(0.045*2, 0.02, 0.045*2), cBrownDk);
        gw.position.y = 0.41 + i * 0.04;
        g.add(gw);
      }

      // ── UPPER LIMB — green with pixel pattern ──
      const upperLimb = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.22, 0.03*2), cGreen);
      upperLimb.position.y = 0.74;
      g.add(upperLimb);
      // green pixel accents on upper limb
      const ulAcc1 = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.05, 0.035*2), cGreenLt);
      ulAcc1.position.y = 0.78;
      g.add(ulAcc1);
      const ulAcc2 = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.05, 0.035*2), cGreenDk);
      ulAcc2.position.y = 0.7;
      g.add(ulAcc2);
      // upper tip block
      const upperTip = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.06, 0.04*2), cGreen);
      upperTip.position.y = 0.88;
      g.add(upperTip);
      const upperTipAcc = new THREE.Mesh(new THREE.BoxGeometry(0.045*2, 0.04, 0.045*2), cGreenLt);
      upperTipAcc.position.y = 0.92;
      g.add(upperTipAcc);

      // ── LOWER LIMB — green with pixel pattern ──
      const lowerLimb = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.22, 0.03*2), cGreen);
      lowerLimb.position.y = 0.26;
      g.add(lowerLimb);
      const llAcc1 = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.05, 0.035*2), cGreenLt);
      llAcc1.position.y = 0.22;
      g.add(llAcc1);
      const llAcc2 = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.05, 0.035*2), cGreenDk);
      llAcc2.position.y = 0.3;
      g.add(llAcc2);
      // lower tip block
      const lowerTip = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.06, 0.04*2), cGreen);
      lowerTip.position.y = 0.12;
      g.add(lowerTip);
      const lowerTipAcc = new THREE.Mesh(new THREE.BoxGeometry(0.045*2, 0.04, 0.045*2), cGreenLt);
      lowerTipAcc.position.y = 0.08;
      g.add(lowerTipAcc);

      // ── CAMS (pulleys) — mechanical blocks at limb tips ──
      // upper cam
      const upperCam = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.08, 0.05*2), cBlack);
      upperCam.position.y = 0.95;
      g.add(upperCam);
      const ucAxle = new THREE.Mesh(new THREE.BoxGeometry(0.02*2, 0.12, 0.02*2), cGrey);
      ucAxle.position.y = 0.95;
      ucAxle.rotation.z = Math.PI / 2;
      g.add(ucAxle);
      const ucWheel = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.04, 0.03*2), cGreyLt);
      ucWheel.position.set(0.06, 0.95, 0);
      ucWheel.rotation.z = Math.PI / 2;
      g.add(ucWheel);
      // lower cam
      const lowerCam = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.08, 0.05*2), cBlack);
      lowerCam.position.y = 0.05;
      g.add(lowerCam);
      const lcAxle = new THREE.Mesh(new THREE.BoxGeometry(0.02*2, 0.12, 0.02*2), cGrey);
      lcAxle.position.y = 0.05;
      lcAxle.rotation.z = Math.PI / 2;
      g.add(lcAxle);
      const lcWheel = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.04, 0.03*2), cGreyLt);
      lcWheel.position.set(-0.06, 0.05, 0);
      lcWheel.rotation.z = Math.PI / 2;
      g.add(lcWheel);

      // red accent pegs on cams
      const redPegU = new THREE.Mesh(new THREE.BoxGeometry(0.025*1.4, 0.025*1.4, 0.025*1.4), cRed);
      redPegU.position.set(-0.06, 0.95, 0);
      g.add(redPegU);
      const redPegL = new THREE.Mesh(new THREE.BoxGeometry(0.025*1.4, 0.025*1.4, 0.025*1.4), cRed);
      redPegL.position.set(0.06, 0.05, 0);
      g.add(redPegL);

      // ── STRINGS — from cams to riser ──
      // main string
      const mainString = new THREE.Mesh(new THREE.BoxGeometry(0.007*2, 0.85, 0.007*2), cGreyLt);
      mainString.position.set(0, 0.5, -0.04);
      g.add(mainString);
      // cable strings (from cams outward then back)
      const cableU = new THREE.Mesh(new THREE.BoxGeometry(0.007*2, 0.3, 0.007*2), cGrey);
      cableU.position.set(0.04, 0.78, 0.02);
      cableU.rotation.z = 0.1;
      g.add(cableU);
      const cableL = new THREE.Mesh(new THREE.BoxGeometry(0.007*2, 0.3, 0.007*2), cGrey);
      cableL.position.set(-0.04, 0.22, 0.02);
      cableL.rotation.z = -0.1;
      g.add(cableL);

      // ── STABILIZER bar off front ──
      const stabBar = new THREE.Mesh(new THREE.BoxGeometry(0.015*2, 0.12, 0.015*2), cBlack);
      stabBar.position.set(0, 0.42, 0.08);
      stabBar.rotation.x = Math.PI / 2;
      g.add(stabBar);
      const stabEnd = new THREE.Mesh(new THREE.BoxGeometry(0.025*1.4, 0.025*1.4, 0.025*1.4), cRed);
      stabEnd.position.set(0, 0.42, 0.15);
      g.add(stabEnd);

      // sub-pixel: sight pin on the riser (above shelf)
      const sightPin = new THREE.Mesh(new THREE.BoxGeometry(0.012*1.2, 0.012*1.2, 0.012*1.2), cRed);
      sightPin.position.set(0, 0.59, 0.05);
      g.add(sightPin);
      // sub-pixel: cable slide details at cable attachment points
      const cableSlideU = new THREE.Mesh(new THREE.BoxGeometry(0.015*1.2, 0.015*1.2, 0.015*1.2), cGrey);
      cableSlideU.position.set(0.04, 0.92, 0.02);
      g.add(cableSlideU);
      const cableSlideL = new THREE.Mesh(new THREE.BoxGeometry(0.015*1.2, 0.015*1.2, 0.015*1.2), cGrey);
      cableSlideL.position.set(-0.04, 0.08, 0.02);
      g.add(cableSlideL);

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
      const aGrip = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.28, 0.035*2), darkBrown);
      aGrip.position.y = -0.08;
      g.add(aGrip);
      // grip wrapping bands
      for (let i = 0; i < 3; i++) {
        const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.045*2, 0.03, 0.045*2), goldDark);
        wrap.position.y = -0.18 + i * 0.1;
        g.add(wrap);
      }
      // pommel — small gold cap
      const aPommel = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.05*1.4, 0.05*1.4), goldMid);
      aPommel.position.y = -0.24;
      g.add(aPommel);

      // ── CROSSGUARD — ornate curved horns ──
      // center guard block
      const guardCenter = new THREE.Mesh(new THREE.BoxGeometry(0.07*2, 0.1, 0.07*2), goldBright);
      guardCenter.position.y = 0.1;
      g.add(guardCenter);
      // dark inlay on guard center
      const guardInlay = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.06, 0.04*2), blackMat);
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
        const hl = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.8, hh, hd * 0.8), goldMid);
        hl.position.set(hx, hy, hz);
        g.add(hl);
        // right horn (mirrored)
        const hr = new THREE.Mesh(new THREE.BoxGeometry(hw * 0.8, hh, hd * 0.8), goldMid);
        hr.position.set(-hx, hy, hz);
        g.add(hr);
      }
      // horn tips — brighter gold
      const tipL = new THREE.Mesh(new THREE.BoxGeometry(0.025*1.4, 0.06, 0.025*1.4), goldBright);
      tipL.position.set(-0.28, 0.38, 0);
      g.add(tipL);
      const tipR = new THREE.Mesh(new THREE.BoxGeometry(0.025*1.4, 0.06, 0.025*1.4), goldBright);
      tipR.position.set(0.28, 0.38, 0);
      g.add(tipR);

      // guard accent — dark decorative pieces between horns
      const guardAccL = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.05, 0.03*2), darkBrown);
      guardAccL.position.set(-0.15, 0.14, 0);
      g.add(guardAccL);
      const guardAccR = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.05, 0.03*2), darkBrown);
      guardAccR.position.set(0.15, 0.14, 0);
      g.add(guardAccR);

      // ── BLADE — wide golden with dark center and bright edges ──
      // blade dark center
      const bladeCenter = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.85, 0.05*2), goldDark);
      bladeCenter.position.y = 0.6;
      g.add(bladeCenter);
      // blade bright glowing core
      const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.8, 0.03*2), glowGold);
      bladeCore.position.y = 0.58;
      g.add(bladeCore);
      // gold edge left
      const bladeEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, 0.82, 0.01*2), goldBright);
      bladeEdgeL.position.set(-0.04, 0.59, 0);
      g.add(bladeEdgeL);
      // gold edge right
      const bladeEdgeR = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, 0.82, 0.01*2), goldBright);
      bladeEdgeR.position.set(0.04, 0.59, 0);
      g.add(bladeEdgeR);
      // outer edge trim
      const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.008*2, 0.78, 0.008*2), goldMid);
      trimL.position.set(-0.055, 0.59, 0);
      g.add(trimL);
      const trimR = new THREE.Mesh(new THREE.BoxGeometry(0.008*2, 0.78, 0.008*2), goldMid);
      trimR.position.set(0.055, 0.59, 0);
      g.add(trimR);

      // blade base — wider where it meets the guard
      const bladeBase = new THREE.Mesh(new THREE.BoxGeometry(0.08*2, 0.08, 0.08*2), goldMid);
      bladeBase.position.y = 0.2;
      g.add(bladeBase);

      // ── BLADE TIP — stepped taper ──
      const tipBlock1 = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.08, 0.05*1.4), goldBright);
      tipBlock1.position.y = 1.04;
      g.add(tipBlock1);
      const tipBlock2 = new THREE.Mesh(new THREE.BoxGeometry(0.035*1.4, 0.06, 0.035*1.4), goldBright);
      tipBlock2.position.y = 1.1;
      g.add(tipBlock2);
      const tipBlock3 = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.4, 0.05, 0.02*1.4), glowGold);
      tipBlock3.position.y = 1.15;
      g.add(tipBlock3);

      // stepped pixel edges along blade (pixelated look)
      for (let i = 0; i < 4; i++) {
        const stepH = 0.04;
        const stepY = 0.3 + i * 0.2;
        const stepW = 0.13 - i * 0.005;
        const sL = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, stepH, 0.01*2), goldMid);
        sL.position.set(-0.05, stepY, 0);
        g.add(sL);
        const sR = new THREE.Mesh(new THREE.BoxGeometry(0.01*2, stepH, 0.01*2), goldMid);
        sR.position.set(0.05, stepY, 0);
        g.add(sR);
      }
      // sub-pixel: eye of Horus detail on guard center — keep as tiny boxes (sub-pixel rune details)
      const horusEye1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.03), blackMat);
      horusEye1.position.set(0, 0.11, 0.03);
      g.add(horusEye1);
      const horusEye2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.04), blackMat);
      horusEye2.position.set(0, 0.09, 0.02);
      g.add(horusEye2);
      const horusEye3 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), blackMat);
      horusEye3.position.set(0, 0.07, 0.04);
      g.add(horusEye3);
      // sub-pixel: hieroglyph etchings along the blade (darker gold) — keep as tiny boxes
      const etchMat = M(0x886611);
      const etch1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.03), etchMat);
      etch1.position.set(0.03, 0.40, 0.04);
      g.add(etch1);
      const etch2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.03), etchMat);
      etch2.position.set(-0.03, 0.60, 0.04);
      g.add(etch2);
      const etch3 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.03), etchMat);
      etch3.position.set(0.03, 0.80, 0.04);
      g.add(etch3);
      break;
    }
    case 'katana': {
      // ── GHOST KATANA — dark teal handle, ice-white serrated blade ──
      const darkTeal  = M(0x1a3040);
      const tealMid   = M(0x2a4858);
      const tealWrap  = M(0x1e3545);
      const iceWhite  = M(0xddeeff);
      const iceBright = M(0xf0f8ff);
      const darkSteel = new THREE.MeshLambertMaterial({ color: 0x2a2a3a, flatShading: true, transparent: true, opacity: 0.6 });
      const steelMid  = new THREE.MeshLambertMaterial({ color: 0x4a4a5e, flatShading: true, transparent: true, opacity: 0.6 });
      const ghostGlow = new THREE.MeshLambertMaterial({ color: 0xddeeff, emissive: 0x88bbdd, emissiveIntensity: 0.3, transparent: true, opacity: 0.5 });

      // ── HANDLE — long wrapped teal grip ──
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.38, 0.03*2), darkTeal);
      handle.position.y = -0.1;
      g.add(handle);
      // wrapping bands (diamond pattern)
      for (let i = 0; i < 5; i++) {
        const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.025, 0.04*2), tealWrap);
        wrap.position.y = -0.26 + i * 0.08;
        g.add(wrap);
      }
      // handle accent lines
      for (let i = 0; i < 4; i++) {
        const accent = new THREE.Mesh(new THREE.BoxGeometry(0.033*2, 0.015, 0.033*2), tealMid);
        accent.position.y = -0.22 + i * 0.08;
        g.add(accent);
      }

      // ── POMMEL — dark end cap ──
      const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.045*2, 0.05, 0.045*2), darkSteel);
      pommel.position.y = -0.32;
      g.add(pommel);
      const pommelCap = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.03, 0.035*2), steelMid);
      pommelCap.position.y = -0.36;
      g.add(pommelCap);

      // ── TSUBA (guard) — small rectangular cross-guard — keep as box for flat guard ──
      const tsuba = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.28), iceWhite);
      tsuba.position.y = 0.12;
      g.add(tsuba);
      const tsubaInner = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.2), steelMid);
      tsubaInner.position.y = 0.12;
      g.add(tsubaInner);
      // tsuba edge accents
      const tsubaEndF = new THREE.Mesh(new THREE.BoxGeometry(0.03*1.4, 0.03*1.4, 0.03*1.4), iceBright);
      tsubaEndF.position.set(0, 0.12, 0.14);
      g.add(tsubaEndF);
      const tsubaEndB = new THREE.Mesh(new THREE.BoxGeometry(0.03*1.4, 0.03*1.4, 0.03*1.4), iceBright);
      tsubaEndB.position.set(0, 0.12, -0.14);
      g.add(tsubaEndB);

      // ── BLADE — long dark center with ice-white edges along Z ──
      // dark steel center
      const bladeCenter = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.9, 0.04*2), darkSteel);
      bladeCenter.position.y = 0.62;
      g.add(bladeCenter);
      // steel mid-tone layer
      const bladeMid = new THREE.Mesh(new THREE.BoxGeometry(0.025*2, 0.88, 0.025*2), steelMid);
      bladeMid.position.y = 0.62;
      g.add(bladeMid);

      // ice-white sharp edge (front, faces player)
      const edgeFront = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.88, 0.035*2), iceBright);
      edgeFront.position.set(0, 0.62, 0.05);
      g.add(edgeFront);
      // back spine edge
      const edgeBack = new THREE.Mesh(new THREE.BoxGeometry(0.025*2, 0.86, 0.025*2), iceWhite);
      edgeBack.position.set(0, 0.62, -0.05);
      g.add(edgeBack);

      // ghostly glow strip along blade
      const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.015*2, 0.82, 0.015*2), ghostGlow);
      glowStrip.position.set(0, 0.6, 0.02);
      g.add(glowStrip);

      // ── SERRATIONS — stepped pixel teeth along the sharp edge (Z+) ──
      const serrMat = iceBright;
      const serrations = [
        // [y, width, height] — positioned along the blade edge
        [0.25, 0.06, 0.05],
        [0.35, 0.07, 0.05],
        [0.46, 0.06, 0.06],
        [0.58, 0.07, 0.05],
        [0.68, 0.06, 0.06],
        [0.78, 0.07, 0.05],
        [0.88, 0.06, 0.05],
        [0.96, 0.05, 0.04],
      ];
      for (const [sy, sw, sh] of serrations) {
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(sw * 0.5 * 1.4, sh, sw * 0.5 * 1.4), serrMat);
        tooth.position.set(0, sy, 0.07);
        g.add(tooth);
        // small notch between teeth (dark gap)
        if (sy < 0.9) {
          const notch = new THREE.Mesh(new THREE.BoxGeometry(0.015*1.2, 0.015*1.2, 0.015*1.2), darkSteel);
          notch.position.set(0, sy + sh * 0.6, 0.065);
          g.add(notch);
        }
      }

      // ── BLADE TIP — tapered point ──
      const tip1 = new THREE.Mesh(new THREE.BoxGeometry(0.035*1.4, 0.06, 0.035*1.4), iceWhite);
      tip1.position.y = 1.1;
      g.add(tip1);
      const tip2 = new THREE.Mesh(new THREE.BoxGeometry(0.025*1.4, 0.05, 0.025*1.4), iceBright);
      tip2.position.y = 1.16;
      g.add(tip2);
      const tip3 = new THREE.Mesh(new THREE.BoxGeometry(0.015*1.4, 0.04, 0.015*1.4), ghostGlow);
      tip3.position.y = 1.2;
      g.add(tip3);

      // ── BLADE BASE — wider where it meets the guard ──
      const bladeBase = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.06, 0.05*2), steelMid);
      bladeBase.position.y = 0.18;
      g.add(bladeBase);

      // sub-pixel: hamon line (temper line) along blade edge — keep as tiny boxes
      const hamonMat = M(0x556678);
      const hamonH1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), hamonMat);
      hamonH1.position.set(0.02, 0.30, 0.04);
      g.add(hamonH1);
      const hamonH2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), hamonMat);
      hamonH2.position.set(-0.01, 0.45, 0.04);
      g.add(hamonH2);
      const hamonH3 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), hamonMat);
      hamonH3.position.set(0.02, 0.60, 0.04);
      g.add(hamonH3);
      const hamonH4 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), hamonMat);
      hamonH4.position.set(-0.01, 0.75, 0.04);
      g.add(hamonH4);
      const hamonH5 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.02), hamonMat);
      hamonH5.position.set(0.02, 0.90, 0.04);
      g.add(hamonH5);
      // sub-pixel: handle end cap ring on pommel
      const katEndCap = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.02, 0.05*2), iceWhite);
      katEndCap.position.y = -0.38;
      g.add(katEndCap);

      // ── GHOST WISPS — translucent drifting particles ──
      const ghostWispMat = new THREE.MeshLambertMaterial({
        color: 0xaaddee, emissive: 0x88bbdd, emissiveIntensity: 0.4,
        flatShading: true, transparent: true, opacity: 0.3
      });
      const ghostWisps = [];
      const wispDefs = [
        { pos: [0.03,  0.40,  0.07], size: 0.04, freq: 1.8, phase: 0.0 },
        { pos: [-0.02, 0.60, -0.06], size: 0.05, freq: 1.4, phase: 1.5 },
        { pos: [0.04,  0.80,  0.08], size: 0.04, freq: 2.0, phase: 3.0 },
        { pos: [-0.03, 0.95, -0.07], size: 0.05, freq: 1.6, phase: 4.2 },
        { pos: [0.02,  1.10,  0.06], size: 0.04, freq: 1.9, phase: 2.1 },
      ];
      for (const def of wispDefs) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(def.size * 0.7 * 1.2, def.size * 0.7 * 1.2, def.size * 0.7 * 1.2), ghostWispMat.clone());
        w.position.set(def.pos[0], def.pos[1], def.pos[2]);
        w._baseY = def.pos[1];
        w._freq = def.freq;
        w._phase = def.phase;
        g.add(w);
        ghostWisps.push(w);
      }
      g._ghostWisps = ghostWisps;
      g.updateAnim = function(dt) {
        this._animTime = (this._animTime || 0) + dt;
        const t = this._animTime;
        for (const w of this._ghostWisps) {
          w.position.y = w._baseY + t * 0.05 % 0.15 - 0.075 + Math.sin(t * w._freq + w._phase) * 0.03;
          w.material.opacity = 0.15 + 0.15 * Math.sin(t * w._freq * 0.8 + w._phase);
        }
      };

      break;
    }
    case 'flame_sword': {
      // ── FLAME SWORD — fiery blade with ember glow ──
      const fHandle   = M(0x331100);   // dark brown/black handle
      const fWrap     = M(0x221100);   // darker wrap bands
      const fPommel   = M(0xdd8800);   // golden pommel
      const fGuard    = M(0xddaa22);   // golden cross-guard
      const fGuardBr  = M(0xffcc33);   // bright guard accents
      const fRedDk    = M(0x882200);   // dark red blade edges
      const fOrange   = M(0xdd7700);   // orange mid blade
      const fYellow   = new THREE.MeshLambertMaterial({ color: 0xffcc00, emissive: 0xffaa00, emissiveIntensity: 0.5, flatShading: true }); // bright yellow center
      const fEmber    = new THREE.MeshLambertMaterial({ color: 0xff6600, emissive: 0xff4400, emissiveIntensity: 0.6, flatShading: true }); // ember glow
      const fFlame    = new THREE.MeshLambertMaterial({ color: 0xffdd33, emissive: 0xffaa00, emissiveIntensity: 0.7, flatShading: true }); // flame tip glow

      // ── HANDLE ──
      const fGrip = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.26, 0.035*2), fHandle);
      fGrip.position.y = -0.04;
      g.add(fGrip);
      // wrap bands
      for (let i = 0; i < 4; i++) {
        const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.043*2, 0.02, 0.043*2), fWrap);
        wrap.position.y = -0.14 + i * 0.07;
        g.add(wrap);
      }
      // pommel
      const fPom = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.05*1.4, 0.05*1.4), fPommel);
      fPom.position.y = -0.2;
      g.add(fPom);
      const fPomAccent = new THREE.Mesh(new THREE.BoxGeometry(0.03*1.4, 0.03*1.4, 0.03*1.4), fEmber);
      fPomAccent.position.y = -0.24;
      g.add(fPomAccent);

      // ── CROSS-GUARD — golden with flame extensions ──
      const fGuardC = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.35, 0.05*2), fGuard);
      fGuardC.position.y = 0.12;
      fGuardC.rotation.x = Math.PI / 2;
      g.add(fGuardC);
      // guard flame wings curving up
      const fWingL1 = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.08, 0.04*2), fGuardBr);
      fWingL1.position.set(0, 0.17, -0.18);
      g.add(fWingL1);
      const fWingL2 = new THREE.Mesh(new THREE.BoxGeometry(0.03*1.4, 0.1, 0.03*1.4), fEmber);
      fWingL2.position.set(0, 0.24, -0.19);
      g.add(fWingL2);
      const fWingR1 = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.08, 0.04*2), fGuardBr);
      fWingR1.position.set(0, 0.17, 0.18);
      g.add(fWingR1);
      const fWingR2 = new THREE.Mesh(new THREE.BoxGeometry(0.03*1.4, 0.1, 0.03*1.4), fEmber);
      fWingR2.position.set(0, 0.24, 0.19);
      g.add(fWingR2);

      // ── BLADE — dark red edges, orange mid, yellow center ──
      // dark red outer blade
      const fBladeOuter = new THREE.Mesh(new THREE.BoxGeometry(0.07*2, 0.75, 0.07*2), fRedDk);
      fBladeOuter.position.y = 0.54;
      g.add(fBladeOuter);
      // orange mid section
      const fBladeMid = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.72, 0.05*2), fOrange);
      fBladeMid.position.y = 0.54;
      g.add(fBladeMid);
      // bright yellow center stripe (emissive)
      const fBladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.035*2, 0.7, 0.035*2), fYellow);
      fBladeCore.position.y = 0.54;
      g.add(fBladeCore);

      // ── SERRATED FLAME EDGES — stepped pixel teeth along both sides ──
      const flameTeeth = [
        [0.24, 0.06, 0.05],
        [0.34, 0.07, 0.06],
        [0.44, 0.06, 0.07],
        [0.54, 0.07, 0.06],
        [0.64, 0.06, 0.07],
        [0.74, 0.07, 0.06],
        [0.82, 0.06, 0.05],
        [0.90, 0.05, 0.04],
      ];
      for (const [ty, tw, th] of flameTeeth) {
        // left edge flames
        const toothL = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.5 * 1.4, th, tw * 0.5 * 1.4), fEmber);
        toothL.position.set(0, ty, 0.085);
        g.add(toothL);
        // right edge flames
        const toothR = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.5 * 1.4, th, tw * 0.5 * 1.4), fEmber);
        toothR.position.set(0, ty, -0.085);
        g.add(toothR);
      }
      // secondary flame licks (smaller, offset, brighter)
      const flickerTeeth = [
        [0.30, 0.04, 0.04],
        [0.50, 0.05, 0.05],
        [0.68, 0.04, 0.05],
        [0.86, 0.04, 0.04],
      ];
      for (const [ty, tw, th] of flickerTeeth) {
        const flickL = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.5 * 1.2, tw * 0.5 * 1.2, tw * 0.5 * 1.2), fFlame);
        flickL.position.set(0, ty, 0.1);
        g.add(flickL);
        const flickR = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.5 * 1.2, tw * 0.5 * 1.2, tw * 0.5 * 1.2), fFlame);
        flickR.position.set(0, ty, -0.1);
        g.add(flickR);
      }

      // ── BLADE TIP — tapered flame point ──
      const fTip1 = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.07, 0.05*1.4), fOrange);
      fTip1.position.y = 0.94;
      g.add(fTip1);
      const fTip2 = new THREE.Mesh(new THREE.BoxGeometry(0.035*1.4, 0.06, 0.035*1.4), fYellow);
      fTip2.position.y = 1.0;
      g.add(fTip2);
      const fTip3 = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.4, 0.05, 0.02*1.4), fFlame);
      fTip3.position.y = 1.06;
      g.add(fTip3);

      // ── BLADE BASE — wider where it meets the guard ──
      const fBase = new THREE.Mesh(new THREE.BoxGeometry(0.08*2, 0.06, 0.08*2), fGuard);
      fBase.position.y = 0.18;
      g.add(fBase);

      // ── FLAME PARTICLES — floating ember cubes around the blade ──
      const flameParticles = [];
      const particleDefs = [
        { pos: [0.03,  0.35,  0.09], size: 0.05, mat: fEmber,  freq: 3.0, phase: 0.0 },
        { pos: [-0.02, 0.50,  0.10], size: 0.04, mat: fFlame,  freq: 4.0, phase: 1.2 },
        { pos: [0.04,  0.65, -0.09], size: 0.06, mat: fEmber,  freq: 2.5, phase: 2.5 },
        { pos: [-0.03, 0.78,  0.08], size: 0.04, mat: fFlame,  freq: 3.5, phase: 0.8 },
        { pos: [0.02,  0.88, -0.10], size: 0.05, mat: fEmber,  freq: 4.5, phase: 3.1 },
        { pos: [-0.04, 0.42, -0.08], size: 0.05, mat: fFlame,  freq: 3.2, phase: 1.9 },
        { pos: [0.03,  0.72,  0.11], size: 0.04, mat: fEmber,  freq: 2.8, phase: 4.0 },
      ];
      for (const def of particleDefs) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(def.size * 0.7 * 1.2, def.size * 0.7 * 1.2, def.size * 0.7 * 1.2), def.mat);
        p.position.set(def.pos[0], def.pos[1], def.pos[2]);
        p._baseY = def.pos[1];
        p._baseX = def.pos[0];
        p._freq = def.freq;
        p._phase = def.phase;
        g.add(p);
        flameParticles.push(p);
      }
      g._flameParticles = flameParticles;
      g.updateAnim = function(dt) {
        this._animTime = (this._animTime || 0) + dt;
        const t = this._animTime;
        for (const p of this._flameParticles) {
          p.position.y = p._baseY + Math.sin(t * p._freq + p._phase) * 0.04;
          p.position.x = p._baseX + Math.sin(t * p._freq * 0.7 + p._phase + 1.0) * 0.02;
        }
      };

      break;
    }
    case 'magic': {
      // ornate shaft
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 1.1, 0.03*2), M(0x443366));
      shaft.position.y = 0.5;
      g.add(shaft);
      // shaft bands
      for (let i = 0; i < 3; i++) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.04, 0.04*2), M(0xccaa33));
        band.position.y = 0.15 + i * 0.3;
        g.add(band);
      }
      // crystal cradle (fork at top)
      const cradleL = new THREE.Mesh(new THREE.BoxGeometry(0.02*2, 0.15, 0.02*2), M(0x554477));
      cradleL.position.set(-0.06, 1.08, 0);
      cradleL.rotation.z = 0.2;
      g.add(cradleL);
      const cradleR = new THREE.Mesh(new THREE.BoxGeometry(0.02*2, 0.15, 0.02*2), M(0x554477));
      cradleR.position.set(0.06, 1.08, 0);
      cradleR.rotation.z = -0.2;
      g.add(cradleR);
      // glowing orb
      const orb = new THREE.Mesh(
        new THREE.BoxGeometry(0.13*1.5, 0.13*1.5, 0.13*1.5),
        new THREE.MeshLambertMaterial({ color: 0xffcc00, emissive: 0xffaa00, emissiveIntensity: 0.6 })
      );
      orb.position.y = 1.18;
      g.add(orb);
      // inner orb glow
      const innerOrb = new THREE.Mesh(
        new THREE.BoxGeometry(0.07*1.5, 0.07*1.5, 0.07*1.5),
        new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffcc44, emissiveIntensity: 0.8, transparent: true, opacity: 0.7 })
      );
      innerOrb.position.y = 1.18;
      g.add(innerOrb);
      // butt gem
      const gem = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.04*1.4, 0.04*1.4), M(0x9944cc));
      gem.position.y = -0.08;
      gem.rotation.z = Math.PI / 4;
      g.add(gem);
      // sub-pixel: floating crystal shards around the orb
      const shard1 = new THREE.Mesh(new THREE.BoxGeometry(0.025*1.2, 0.025*1.2, 0.025*1.2), M(0xffcc44));
      shard1.position.set(0.18, 1.22, 0.05);
      shard1.rotation.set(0.5, 0.3, 0.8);
      g.add(shard1);
      const shard2 = new THREE.Mesh(new THREE.BoxGeometry(0.02*1.2, 0.02*1.2, 0.02*1.2), M(0xffcc44));
      shard2.position.set(-0.15, 1.14, -0.08);
      shard2.rotation.set(0.2, 0.7, 0.4);
      g.add(shard2);
      const shard3 = new THREE.Mesh(new THREE.BoxGeometry(0.025*1.2, 0.025*1.2, 0.025*1.2), M(0xffcc44));
      shard3.position.set(0.04, 1.3, -0.12);
      shard3.rotation.set(0.9, 0.1, 0.6);
      g.add(shard3);
      // sub-pixel: staff rune carvings (emissive purple) — keep as tiny boxes
      const runeStaff1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.07),
        new THREE.MeshLambertMaterial({ color: 0x9944cc, emissive: 0x7722aa, emissiveIntensity: 0.3, flatShading: true }));
      runeStaff1.position.set(0, 0.35, 0);
      g.add(runeStaff1);
      const runeStaff2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.07),
        new THREE.MeshLambertMaterial({ color: 0x9944cc, emissive: 0x7722aa, emissiveIntensity: 0.3, flatShading: true }));
      runeStaff2.position.set(0, 0.6, 0);
      g.add(runeStaff2);
      const runeStaff3 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.07),
        new THREE.MeshLambertMaterial({ color: 0x9944cc, emissive: 0x7722aa, emissiveIntensity: 0.3, flatShading: true }));
      runeStaff3.position.set(0, 0.85, 0);
      g.add(runeStaff3);
      break;
    }
    case 'sinner': {
      // ── THE SINNER — low-poly white blade with black corruption, dark guard, blue gems ──
      const sWhite    = M(0xdddde8);
      const sLightGrey = M(0xc0c0cc);
      const sDark     = M(0x1a1a2e);
      const sNavy     = M(0x111128);
      const sBlue     = new THREE.MeshLambertMaterial({ color: 0x2244cc, emissive: 0x1133aa, emissiveIntensity: 0.5, flatShading: true });
      const sBlueGlow = new THREE.MeshLambertMaterial({ color: 0x3355ee, emissive: 0x2244cc, emissiveIntensity: 0.7, flatShading: true });
      const sBlack    = M(0x0a0a14);

      // ── GRIP — dark handle ──
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.3, 0.04*2), sBlack);
      grip.position.y = -0.02;
      g.add(grip);
      // leather wrap bands
      for (let i = 0; i < 4; i++) {
        const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.025, 0.05*2), sDark);
        wrap.position.y = -0.12 + i * 0.08;
        g.add(wrap);
      }

      // ── POMMEL — blue gem ──
      const pommel = new THREE.Mesh(new THREE.BoxGeometry(0.07*2, 0.06, 0.07*2), sBlack);
      pommel.position.y = -0.2;
      g.add(pommel);
      const pomGem = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.05*1.4, 0.05*1.4), sBlue);
      pomGem.position.y = -0.2;
      g.add(pomGem);

      // ── CROSS-GUARD — angular low-poly ──
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.5, 0.05*2), sBlack);
      guard.position.y = 0.16;
      guard.rotation.x = Math.PI / 2;
      g.add(guard);
      // guard flare ends
      const guardEndL = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.05*1.4, 0.05*1.4), sNavy);
      guardEndL.position.set(0, 0.16, -0.26);
      g.add(guardEndL);
      const guardEndR = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.05*1.4, 0.05*1.4), sNavy);
      guardEndR.position.set(0, 0.16, 0.26);
      g.add(guardEndR);
      // blue gems on guard
      const guardGemL = new THREE.Mesh(new THREE.BoxGeometry(0.035*1.4, 0.035*1.4, 0.035*1.4), sBlueGlow);
      guardGemL.position.set(0, 0.16, -0.18);
      g.add(guardGemL);
      const guardGemR = new THREE.Mesh(new THREE.BoxGeometry(0.035*1.4, 0.035*1.4, 0.035*1.4), sBlueGlow);
      guardGemR.position.set(0, 0.16, 0.18);
      g.add(guardGemR);
      // guard center gem
      const guardCenter = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.04*1.4, 0.04*1.4), sBlue);
      guardCenter.position.y = 0.16;
      g.add(guardCenter);

      // ── BLADE — low-poly sword-sized, tapered ──
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07*2, 0.85, 0.07*2), sWhite);
      blade.position.y = 0.62;
      g.add(blade);
      // fuller / center ridge
      const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.03*2, 0.65, 0.03*2), sLightGrey);
      fuller.position.y = 0.58;
      g.add(fuller);

      // ── BLACK CORRUPTION PATCHES — voxel blobs ──
      const streakMat = M(0x050508);
      const patchData = [
        { y: 0.35, r: 0.06, segs: 3 },
        { y: 0.48, r: 0.05, segs: 4 },
        { y: 0.58, r: 0.07, segs: 3 },
        { y: 0.68, r: 0.06, segs: 5 },
        { y: 0.78, r: 0.05, segs: 3 },
        { y: 0.88, r: 0.06, segs: 4 },
        { y: 0.96, r: 0.04, segs: 3 },
      ];
      for (const p of patchData) {
        const patch = new THREE.Mesh(new THREE.BoxGeometry(p.r*1.5, p.r*1.5, p.r*1.5), streakMat);
        patch.position.set(0, p.y, 0);
        patch.scale.set(0.6, 1.2, 1.0);
        g.add(patch);
      }
      // white highlight shards between patches
      const lightStreakMat = M(0xf0f0f8);
      const shardData = [
        { y: 0.42, r: 0.025 },
        { y: 0.63, r: 0.03 },
        { y: 0.83, r: 0.025 },
      ];
      for (const s of shardData) {
        const shard = new THREE.Mesh(new THREE.BoxGeometry(s.r*1.2, s.r*1.2, s.r*1.2), lightStreakMat);
        shard.position.set(0.02, s.y, 0.04);
        shard.rotation.set(0.5, 0.3, 0.8);
        g.add(shard);
      }

      // ── BLADE TIP ──
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.12, 0.05*1.4), sWhite);
      tip.position.y = 1.1;
      g.add(tip);

      // ── REFLECTION STRIP — thin box along blade ──
      const reflStrip = new THREE.Mesh(new THREE.BoxGeometry(0.008*2, 0.7, 0.008*2), M(0xf8f8ff));
      reflStrip.position.set(0.02, 0.62, 0.04);
      g.add(reflStrip);

      break;
    }

    case 'pharaoh_edge': {
      // ── PHARAOH EDGE — broad dark blade with gold edge, circular eye guard, angular wings ──
      const peDark    = M(0x2a1a18);
      const peBrown   = M(0x6b4a33);
      const peGold    = M(0xccaa33);
      const peGoldBr  = M(0xffdd55);
      const peBlade   = M(0x4a3028);
      const peBladeLt = M(0x8a6a55);
      const peWhite   = M(0xeeddcc);
      const peEyeMat  = new THREE.MeshLambertMaterial({ color: 0xffeecc, emissive: 0xddbb88, emissiveIntensity: 0.6, flatShading: true });

      // ── HANDLE — dark wrapped grip ──
      const peGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.28, 0.04*2), peDark);
      peGrip.position.y = -0.05;
      g.add(peGrip);
      for (let i = 0; i < 5; i++) {
        const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.02, 0.05*2), peBrown);
        wrap.position.y = -0.16 + i * 0.07;
        g.add(wrap);
      }
      // pommel — angular gold
      const pePommel = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.05, 0.06*2), peGold);
      pePommel.position.y = -0.22;
      g.add(pePommel);
      const pePomTip = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.04*1.4, 0.04*1.4), peGoldBr);
      pePomTip.position.y = -0.26;
      g.add(pePomTip);

      // ── CIRCULAR EYE GUARD — the signature feature ──
      // outer ring (gold, approximated with 8 blocks)
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = 0.12;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), peGold);
        seg.position.set(Math.cos(a) * r, 0.15 + Math.sin(a) * r, 0);
        g.add(seg);
      }
      // inner ring (darker)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 0.07;
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.035), peBrown);
        seg.position.set(Math.cos(a) * r, 0.15 + Math.sin(a) * r, 0);
        g.add(seg);
      }
      // center eye — bright glowing core
      const peEye = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.05*1.4, 0.05*1.4), peEyeMat);
      peEye.position.y = 0.15;
      g.add(peEye);

      // ── ANGULAR CROSSGUARD WINGS — extending outward ──
      // left wing — stepped blocks
      const wingL1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.12), peGold);
      wingL1.position.set(0, 0.15, -0.16);
      g.add(wingL1);
      const wingL2 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.08), peBrown);
      wingL2.position.set(0, 0.12, -0.26);
      wingL2.rotation.x = 0.3;
      g.add(wingL2);
      const wingL3 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.06), peGold);
      wingL3.position.set(0, 0.08, -0.32);
      wingL3.rotation.x = 0.5;
      g.add(wingL3);
      // right wing
      const wingR1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.12), peGold);
      wingR1.position.set(0, 0.15, 0.16);
      g.add(wingR1);
      const wingR2 = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.08), peBrown);
      wingR2.position.set(0, 0.12, 0.26);
      wingR2.rotation.x = -0.3;
      g.add(wingR2);
      const wingR3 = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, 0.06), peGold);
      wingR3.position.set(0, 0.08, 0.32);
      wingR3.rotation.x = -0.5;
      g.add(wingR3);

      // ── BROAD BLADE — dark with gold edge, multi-layered ──
      // main blade body — dark
      const peBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.08*2, 0.7, 0.08*2), peBlade);
      peBlade1.position.y = 0.58;
      g.add(peBlade1);
      // lighter inner panel
      const peBladeInner = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.6, 0.05*2), peBladeLt);
      peBladeInner.position.y = 0.56;
      g.add(peBladeInner);
      // gold edge highlights — left and right
      const peEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.68, 0.015), peGoldBr);
      peEdgeL.position.set(-0.055, 0.58, 0);
      g.add(peEdgeL);
      const peEdgeR = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.68, 0.015), peGoldBr);
      peEdgeR.position.set(0.055, 0.58, 0);
      g.add(peEdgeR);
      // dark center fuller
      const peFull = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.5, 0.025), peDark);
      peFull.position.y = 0.54;
      g.add(peFull);
      // stepped blade widening near guard
      const peWide = new THREE.Mesh(new THREE.BoxGeometry(0.1*2, 0.08, 0.1*2), peBlade);
      peWide.position.y = 0.28;
      g.add(peWide);
      // blade narrows toward tip — two taper blocks
      const peTaper1 = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.1, 0.06*2), peBladeLt);
      peTaper1.position.y = 0.96;
      g.add(peTaper1);
      const peTip = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.08, 0.04*1.4), peGold);
      peTip.position.y = 1.04;
      g.add(peTip);
      // gold accent notches on blade edges (stepped pixel look)
      for (let i = 0; i < 4; i++) {
        const notch = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.02), peGold);
        notch.position.set(-0.06, 0.4 + i * 0.15, 0);
        g.add(notch);
        const notch2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.02), peGold);
        notch2.position.set(0.06, 0.45 + i * 0.15, 0);
        g.add(notch2);
      }
      // reflection strip
      const peRefl = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.55, 0.008), peWhite);
      peRefl.position.set(0.025, 0.58, 0.045);
      g.add(peRefl);
      break;
    }

    case 'horus_fang': {
      // ── HORUS FANG — gold/blue falcon khopesh with curved blade ──
      const hfGold   = M(0xddaa33);
      const hfGoldBr = M(0xffcc44);
      const hfGoldDk = M(0x997711);
      const hfBlue   = M(0x2244aa);
      const hfBlueLt = M(0x3366cc);
      const hfWhite  = M(0xeeeedd);
      const hfEye    = new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0xffaa00, emissiveIntensity: 0.7, flatShading: true });

      // grip — blue wrapped
      const hfGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.25, 0.04*2), hfBlue);
      hfGrip.position.y = -0.02;
      g.add(hfGrip);
      for (let i = 0; i < 4; i++) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.02, 0.05*2), hfGoldDk);
        w.position.y = -0.12 + i * 0.08;
        g.add(w);
      }
      // pommel — falcon talon
      const hfPom = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.06, 0.06*2), hfGold);
      hfPom.position.y = -0.18;
      g.add(hfPom);
      const hfClaw1 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.02), hfGoldDk);
      hfClaw1.position.set(-0.04, -0.24, 0);
      hfClaw1.rotation.z = 0.3;
      g.add(hfClaw1);
      const hfClaw2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.02), hfGoldDk);
      hfClaw2.position.set(0.04, -0.24, 0);
      hfClaw2.rotation.z = -0.3;
      g.add(hfClaw2);

      // guard — falcon wing shape
      const hfGuard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.04), hfGold);
      hfGuard.position.y = 0.14;
      hfGuard.rotation.x = Math.PI / 2;
      g.add(hfGuard);
      // wing tips curving up
      const hfWingL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), hfGoldBr);
      hfWingL.position.set(0, 0.2, -0.24);
      hfWingL.rotation.x = 0.4;
      g.add(hfWingL);
      const hfWingR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), hfGoldBr);
      hfWingR.position.set(0, 0.2, 0.24);
      hfWingR.rotation.x = -0.4;
      g.add(hfWingR);
      // eye of horus gem in center
      const hfGem = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.04*1.4, 0.04*1.4), hfEye);
      hfGem.position.y = 0.14;
      g.add(hfGem);

      // blade — curved khopesh (straight then hook)
      const hfBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.6, 0.06*2), hfGold);
      hfBlade.position.y = 0.5;
      g.add(hfBlade);
      // blade edge
      const hfEdge = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.58, 0.01), hfGoldBr);
      hfEdge.position.set(0.04, 0.5, 0);
      g.add(hfEdge);
      // khopesh hook — forward curve at top
      const hfHook1 = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.05*2, 0.12), hfGold);
      hfHook1.position.set(0, 0.82, 0.06);
      g.add(hfHook1);
      const hfHook2 = new THREE.Mesh(new THREE.BoxGeometry(0.04*2, 0.04*2, 0.08), hfGoldBr);
      hfHook2.position.set(0, 0.8, 0.14);
      g.add(hfHook2);
      // blue inlay on blade
      const hfInlay1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), hfBlue);
      hfInlay1.position.set(0, 0.45, 0.04);
      g.add(hfInlay1);
      const hfInlay2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.03), hfBlueLt);
      hfInlay2.position.set(0, 0.62, 0.04);
      g.add(hfInlay2);
      // reflection
      const hfRefl = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.5, 0.008), hfWhite);
      hfRefl.position.set(0.02, 0.5, 0.04);
      g.add(hfRefl);
      break;
    }

    case 'seth_cleaver': {
      // ── SETH CLEAVER — massive dark red/black was-scepter greatsword ──
      const scRed    = M(0x881122);
      const scRedDk  = M(0x550a11);
      const scBlack  = M(0x111111);
      const scGold   = M(0xddaa33);
      const scGoldDk = M(0x997711);
      const scRedGlow = new THREE.MeshLambertMaterial({ color: 0xff2222, emissive: 0xcc0000, emissiveIntensity: 0.5, flatShading: true });

      // long grip — black with red wraps
      const scGrip = new THREE.Mesh(new THREE.BoxGeometry(0.045*2, 0.4, 0.045*2), scBlack);
      scGrip.position.y = -0.05;
      g.add(scGrip);
      for (let i = 0; i < 6; i++) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.055*2, 0.02, 0.055*2), scRedDk);
        w.position.y = -0.2 + i * 0.08;
        g.add(w);
      }
      // pommel — Set animal head (simplified)
      const scPom = new THREE.Mesh(new THREE.BoxGeometry(0.08*2, 0.08, 0.06*2), scRed);
      scPom.position.y = -0.3;
      g.add(scPom);
      // snout
      const scSnout = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.06), scRed);
      scSnout.position.set(0, -0.3, 0.06);
      g.add(scSnout);
      // ears
      const scEarL = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.02), scRedDk);
      scEarL.position.set(-0.04, -0.24, 0);
      g.add(scEarL);
      const scEarR = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.02), scRedDk);
      scEarR.position.set(0.04, -0.24, 0);
      g.add(scEarR);
      // red eye gems
      const scEyeL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.015), scRedGlow);
      scEyeL.position.set(-0.03, -0.28, 0.04);
      g.add(scEyeL);
      const scEyeR = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.015), scRedGlow);
      scEyeR.position.set(0.03, -0.28, 0.04);
      g.add(scEyeR);

      // guard — angular gold with red accents
      const scGuard = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.6, 0.06*2), scGold);
      scGuard.position.y = 0.18;
      scGuard.rotation.x = Math.PI / 2;
      g.add(scGuard);
      // guard horns angled upward
      const scHornL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), scRed);
      scHornL.position.set(0, 0.24, -0.32);
      scHornL.rotation.x = 0.4;
      g.add(scHornL);
      const scHornR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.03), scRed);
      scHornR.position.set(0, 0.24, 0.32);
      scHornR.rotation.x = -0.4;
      g.add(scHornR);
      // red gem in guard center
      const scGem = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.04*1.4, 0.04*1.4), scRedGlow);
      scGem.position.y = 0.18;
      g.add(scGem);

      // massive blade — dark with red veins
      const scBlade = new THREE.Mesh(new THREE.BoxGeometry(0.1*2, 0.95, 0.1*2), scBlack);
      scBlade.position.y = 0.7;
      g.add(scBlade);
      // red edge highlights
      const scEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.92, 0.015), scRed);
      scEdgeL.position.set(-0.065, 0.7, 0);
      g.add(scEdgeL);
      const scEdgeR = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.92, 0.015), scRed);
      scEdgeR.position.set(0.065, 0.7, 0);
      g.add(scEdgeR);
      // red vein patches
      for (let i = 0; i < 5; i++) {
        const vein = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.06), scRedDk);
        vein.position.set((i % 2 === 0 ? 0.02 : -0.02), 0.35 + i * 0.16, 0);
        g.add(vein);
      }
      // blade widens at base
      const scWide = new THREE.Mesh(new THREE.BoxGeometry(0.12*2, 0.1, 0.12*2), scBlack);
      scWide.position.y = 0.28;
      g.add(scWide);
      // tip — jagged
      const scTip1 = new THREE.Mesh(new THREE.BoxGeometry(0.07*2, 0.1, 0.07*2), scBlack);
      scTip1.position.y = 1.2;
      g.add(scTip1);
      const scTip2 = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.08, 0.04*1.4), scRed);
      scTip2.position.y = 1.3;
      g.add(scTip2);
      // gold fuller
      const scFull = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.7, 0.03), scGoldDk);
      scFull.position.y = 0.65;
      g.add(scFull);
      break;
    }

    case 'godslayer': {
      // ── GODSLAYER — divine white/gold/blue massive blade with glowing runes ──
      const gsWhite   = M(0xeeeeff);
      const gsGold    = M(0xddaa33);
      const gsGoldBr  = M(0xffdd55);
      const gsBlue    = M(0x2244aa);
      const gsBlueDk  = M(0x1a3388);
      const gsBlack   = M(0x0a0a14);
      const gsGlow    = new THREE.MeshLambertMaterial({ color: 0x88bbff, emissive: 0x4488ee, emissiveIntensity: 0.8, flatShading: true });
      const gsGoldGlow = new THREE.MeshLambertMaterial({ color: 0xffcc33, emissive: 0xffaa00, emissiveIntensity: 0.7, flatShading: true });

      // grip — white with gold bands
      const gsGrip = new THREE.Mesh(new THREE.BoxGeometry(0.05*2, 0.35, 0.05*2), gsBlue);
      gsGrip.position.y = -0.05;
      g.add(gsGrip);
      for (let i = 0; i < 5; i++) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.025, 0.06*2), gsGold);
        w.position.y = -0.18 + i * 0.08;
        g.add(w);
      }
      // pommel — large gold gem
      const gsPom = new THREE.Mesh(new THREE.BoxGeometry(0.08*2, 0.08, 0.08*2), gsGold);
      gsPom.position.y = -0.26;
      g.add(gsPom);
      const gsPomGem = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.05*1.4, 0.05*1.4), gsGoldGlow);
      gsPomGem.position.y = -0.26;
      g.add(gsPomGem);
      // pommel spikes
      for (const sz of [-0.06, 0.06]) {
        const spike = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.02), gsGold);
        spike.position.set(0, -0.32, sz);
        g.add(spike);
      }

      // guard — ornate winged
      const gsGuardMain = new THREE.Mesh(new THREE.BoxGeometry(0.06*2, 0.65, 0.06*2), gsGold);
      gsGuardMain.position.y = 0.18;
      gsGuardMain.rotation.x = Math.PI / 2;
      g.add(gsGuardMain);
      // ascending wing tips
      for (const side of [-1, 1]) {
        const wing1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.04), gsGoldBr);
        wing1.position.set(0, 0.26, side * 0.34);
        wing1.rotation.x = side * -0.5;
        g.add(wing1);
        const wing2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.03), gsWhite);
        wing2.position.set(0, 0.36, side * 0.38);
        wing2.rotation.x = side * -0.6;
        g.add(wing2);
      }
      // twin blue gems on guard
      const gsGemL = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.04*1.4, 0.04*1.4), gsGlow);
      gsGemL.position.set(0, 0.18, -0.2);
      g.add(gsGemL);
      const gsGemR = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.04*1.4, 0.04*1.4), gsGlow);
      gsGemR.position.set(0, 0.18, 0.2);
      g.add(gsGemR);
      // center divine eye
      const gsEye = new THREE.Mesh(new THREE.BoxGeometry(0.05*1.4, 0.05*1.4, 0.05*1.4), gsGoldGlow);
      gsEye.position.y = 0.18;
      g.add(gsEye);

      // blade — massive white with blue runes
      const gsBlade = new THREE.Mesh(new THREE.BoxGeometry(0.1*2, 1.05, 0.1*2), gsWhite);
      gsBlade.position.y = 0.76;
      g.add(gsBlade);
      // gold edges
      const gsEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.015, 1.0, 0.015), gsGoldBr);
      gsEdgeL.position.set(-0.07, 0.76, 0);
      g.add(gsEdgeL);
      const gsEdgeR = new THREE.Mesh(new THREE.BoxGeometry(0.015, 1.0, 0.015), gsGoldBr);
      gsEdgeR.position.set(0.07, 0.76, 0);
      g.add(gsEdgeR);
      // blue rune inlays along blade
      const runePositions = [0.4, 0.55, 0.7, 0.85, 1.0, 1.15];
      for (let i = 0; i < runePositions.length; i++) {
        const rune = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.04), gsGlow);
        rune.position.set(i % 2 === 0 ? 0.02 : -0.02, runePositions[i], 0.06);
        g.add(rune);
      }
      // center fuller — blue glowing
      const gsFull = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.8, 0.025), gsBlueDk);
      gsFull.position.y = 0.72;
      g.add(gsFull);
      // blade widens at base
      const gsWide = new THREE.Mesh(new THREE.BoxGeometry(0.12*2, 0.1, 0.12*2), gsWhite);
      gsWide.position.y = 0.3;
      g.add(gsWide);
      // tip — diamond shaped
      const gsTip1 = new THREE.Mesh(new THREE.BoxGeometry(0.07*2, 0.12, 0.07*2), gsWhite);
      gsTip1.position.y = 1.32;
      g.add(gsTip1);
      const gsTip2 = new THREE.Mesh(new THREE.BoxGeometry(0.04*1.4, 0.08, 0.04*1.4), gsGoldBr);
      gsTip2.position.y = 1.42;
      g.add(gsTip2);
      // point light glow
      const gsLight = new THREE.PointLight(0x4488ee, 0.3, 2);
      gsLight.position.y = 0.8;
      g.add(gsLight);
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
    this.geo = new THREE.BoxGeometry(0.12*1.5, 0.12*1.5, 0.12*1.5);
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

  update(dt, enemies, player, boss) {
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
        let hit = false;
        for (const e of enemies) {
          if (!e.alive) continue;
          if (p.mesh.position.distanceTo(e.mesh.position) < 1.0) {
            e.takeDamage(p.damage);
            this.scene.remove(p.mesh);
            this.projectiles.splice(i, 1);
            hit = true;
            break;
          }
        }
        // also check boss
        if (!hit && boss && boss.alive) {
          if (p.mesh.position.distanceTo(boss.mesh.position) < 1.5) {
            boss.takeDamage(p.damage);
            this.scene.remove(p.mesh);
            this.projectiles.splice(i, 1);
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
