// ============================================================================
// CAP NOIR AAA — 28 Unique Architectural World Harbors, Landmarks & 3D Berth Guide
// EVERY ONE of the 28 world ports has its OWN distinct landmarks, terrain biome,
// quay side (West Port-Side vs East Starboard-Side docking!), cranes, moored AI
// traffic, and regional waterfront architecture — ZERO generic identical ports!
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';
import {
  getConcreteQuayTextures,
  getLighthouseTextures,
  getWarehouseTextures,
  getContainerTextures,
  getContainerLineCount,
  getGlowSpriteTexture,
  getHaussmannArcadeTextures,
  getCasbahTextures,
  getMinaretTextures,
  getSkyscraperTextures,
  getCathedralStripedTextures,
  getAsphaltPortTextures,
  getLightPoolTexture,
  createPortSignTexture,
  getTerminalGlassTextures,
  getBrickWarehouseTextures,
} from './textures3d.js?v=30';
import { createShip3D } from './shipbuilder3d.js?v=30';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const UNIT_SPH = new THREE.SphereGeometry(1, 18, 14);

function addM(parent, geo, mat, [x, y, z], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0], cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addBeamStrut(parent, mat, p1, p2, r = 0.25) {
  const a = new THREE.Vector3(...p1);
  const b = new THREE.Vector3(...p2);
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  if (len < 0.01) return;
  const m = new THREE.Mesh(UNIT_CYL, mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(r, len, r);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  m.castShadow = true;
  parent.add(m);
}

function addHalo(parent, colorHex, pos, scale = 3.5, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({
    map: getGlowSpriteTexture(),
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const s = new THREE.Sprite(mat);
  s.position.set(pos[0], pos[1], pos[2]);
  s.scale.set(scale, scale, 1);
  s.userData.isLightHalo = true;
  s.userData.baseOpacity = opacity;
  parent.add(s);
  return s;
}

function addPalmTree(parent, trunkMat, frondMat, x, y, z, scale = 1.0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const h = 6.2 * scale;
  addM(g, UNIT_CYL, trunkMat, [0, h * 0.5, 0], [0.22 * scale, h, 0.22 * scale], [0.06, 0, 0.04], false);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.65 * scale, 3.2 * scale, 4), frondMat);
    frond.position.set(Math.cos(a) * 1.3 * scale, h - 0.1 * scale, Math.sin(a) * 1.3 * scale);
    frond.rotation.z = -Math.cos(a) * 1.15;
    frond.rotation.x = Math.sin(a) * 1.15;
    g.add(frond);
  }
  parent.add(g);
}

// ============================================================================
// PER-PORT UNIQUE LAYOUT & COMPLEX GEOMETRY CONFIG (4 Harbor Shapes × 28 Ports!)
// - 'straight'    (⭐ Facile, +0%)    : Direct entrance basin
// - 'l_bend'      (⭐⭐ Interm., +15%): Offset entrance + inner stone mole dogleg to deep rear berth
// - 'chicane'     (⭐⭐⭐ Diff., +30%): Offset entrance + twin staggered inner finger piers (S-curve!)
// - 'lock_narrow' (⭐⭐⭐⭐ Exp., +45%): Extended narrow stone lock throat (29m) + inner guide mole!
// ============================================================================
const EAST_BERTH_PORTS = new Set([
  'lehavre', 'santos', 'dakar', 'barcelona', 'piraeus', 'hamburg',
  'dubai', 'jeddah', 'singapore', 'tokyo', 'miami', 'losangeles', 'capetown', 'mumbai',
]);

const PORT_SHAPE_MAP = {
  // ⭐ Direct Basin (Easy)
  alger: 'straight', brest: 'straight', dakar: 'straight', miami: 'straight',
  barcelona: 'straight', abidjan: 'straight', piraeus: 'straight',
  // ⭐⭐ L-Bend Inner Darse (Intermediate · +15% 3D Bonus)
  marseille: 'l_bend', lehavre: 'l_bend', sydney: 'l_bend', genoa: 'l_bend',
  santos: 'l_bend', capetown: 'l_bend', losangeles: 'l_bend',
  // ⭐⭐⭐ S-Chicane + Finger Piers (Hard · +30% 3D Bonus)
  rotterdam: 'chicane', hamburg: 'chicane', newyork: 'chicane', singapore: 'chicane',
  shanghai: 'chicane', hongkong: 'chicane', tokyo: 'chicane',
  // ⭐⭐⭐⭐ Narrow Lock / Canal Throat (Expert · +45% 3D Bonus)
  panama: 'lock_narrow', suez: 'lock_narrow', gibraltar: 'lock_narrow', dubai: 'lock_narrow',
  tangier: 'lock_narrow', jeddah: 'lock_narrow', mumbai: 'lock_narrow',
};

const SHAPE_META = {
  straight:    { difficulty: 1, difficultyLabel: '⭐ Bassin Direct',        bonusPct: 0.00 },
  l_bend:      { difficulty: 2, difficultyLabel: '⭐⭐ Coude en L (+15%)',  bonusPct: 0.15 },
  chicane:     { difficulty: 3, difficultyLabel: '⭐⭐⭐ Chicane S (+30%)', bonusPct: 0.30 },
  lock_narrow: { difficulty: 4, difficultyLabel: '⭐⭐⭐⭐ Écluse (+45%)',  bonusPct: 0.45 },
};

function normBox(x1, x2, z1, z2, kind = 'quay') {
  return {
    minX: Math.min(x1, x2), maxX: Math.max(x1, x2),
    minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2),
    kind,
  };
}

export function getPortLayoutConfig(portId, hx = 0, hz = -165) {
  const id = portId || 'marseille';
  const berthSide = EAST_BERTH_PORTS.has(id) ? 'east' : 'west';
  const berthSign = berthSide === 'east' ? 1 : -1;
  const oppSign = -berthSign;
  const shape = PORT_SHAPE_MAP[id] || 'straight';
  const meta = SHAPE_META[shape] || SHAPE_META.straight;

  // Base outer basin walls (West, North, East) — local coordinates relative to (hx, hz)
  const localBoxes = [
    normBox(-54, -38, -55, 43, 'outer'), // West Quay
    normBox(-54,  54, -65, -51, 'outer'), // North Quay
    normBox( 38,  54, -55, 43, 'outer'), // East Quay
  ];

  let mouthX = 0;
  let mouthHalfW = 22;
  let pierLeftX = -22.5;
  let pierRightX = 22.5;
  let pierZ = 41;
  let berthZLocal = -8;
  let aiShipZLocal = -8;
  let basinEntryZLocal = 32; // stern must clear this local Z before final berth push
  const extraStructures = []; // Breakwater arms, inner moles, finger piers, lock walls!
  let waypointsLocal = [];

  if (shape === 'l_bend') {
    // Offset entrance on offshore side + jutting inner stone mole on berth side!
    mouthX = oppSign * 19;
    mouthHalfW = 16.5;
    // Long breakwater arm spanning from berth side past center to oppSign * 2
    const longArm = normBox(berthSign * 46, oppSign * 2, 37, 45, 'breakwater');
    const shortArm = normBox(oppSign * 46, oppSign * 36, 37, 45, 'breakwater');
    // Inner Dogleg Stone Mole forcing a 90° bend around its nose to reach deep rear berth!
    const innerMole = normBox(berthSign * 38, berthSign * 4, 11, 19, 'mole');
    extraStructures.push(longArm, shortArm, innerMole);
    pierLeftX = Math.min(oppSign * 2.5, oppSign * 35.5);
    pierRightX = Math.max(oppSign * 2.5, oppSign * 35.5);
    berthZLocal = -22;
    aiShipZLocal = -22;
    basinEntryZLocal = 8;
    waypointsLocal = [
      [mouthX, 102],
      [mouthX, 44],
      [oppSign * 18, 15],
      [oppSign * 5, -6],
      [berthSign * 26, -22],
    ];
  } else if (shape === 'chicane') {
    // S-Curve Chicane: entrance on berth side -> swing offshore around Pier 1 -> swing back around Spur 2 to deep berth!
    mouthX = berthSign * 14;
    mouthHalfW = 16.5;
    const armOpp = normBox(oppSign * 46, oppSign * 3, 37, 45, 'breakwater');
    const armBerth = normBox(berthSign * 46, berthSign * 31, 37, 45, 'breakwater');
    const pier1 = normBox(berthSign * 38, berthSign * 4, 14, 21, 'mole');
    const spur2 = normBox(oppSign * 38, oppSign * 16, -10, -3, 'mole');
    extraStructures.push(armOpp, armBerth, pier1, spur2);
    pierLeftX = Math.min(oppSign * 3.5, berthSign * 30.5);
    pierRightX = Math.max(oppSign * 3.5, berthSign * 30.5);
    berthZLocal = -23;
    aiShipZLocal = -30;
    basinEntryZLocal = 10;
    waypointsLocal = [
      [mouthX, 102],
      [mouthX, 44],
      [oppSign * 14, 23],
      [oppSign * 6, 4],
      [berthSign * 14, -12],
      [berthSign * 26, -23],
    ];
  } else if (shape === 'lock_narrow') {
    // Extended Tight 29m Stone Lock Throat (30m long!) + Inner Guide Mole!
    mouthX = 0;
    mouthHalfW = 14.5;
    const armW = normBox(-46, -14.5, 37, 45, 'breakwater');
    const armE = normBox( 14.5,  46, 37, 45, 'breakwater');
    const lockW = normBox(-24, -14.5, 32, 62, 'lock');
    const lockE = normBox( 14.5,  24, 32, 62, 'lock');
    const guideMole = normBox(oppSign * 38, oppSign * 16, 4, 11, 'mole');
    extraStructures.push(armW, armE, lockW, lockE, guideMole);
    pierLeftX = -15.5;
    pierRightX = 15.5;
    pierZ = 60;
    berthZLocal = -21;
    aiShipZLocal = -28;
    basinEntryZLocal = 28;
    waypointsLocal = [
      [0, 112],
      [0, 62],
      [0, 32],
      [berthSign * 14, 4],
      [berthSign * 26, -21],
    ];
  } else {
    // Classic Straight Entrance Basin
    const armW = normBox(-46, -22, 37, 45, 'breakwater');
    const armE = normBox( 22,  46, 37, 45, 'breakwater');
    extraStructures.push(armW, armE);
    berthZLocal = -8;
    aiShipZLocal = -8;
    basinEntryZLocal = 32;
    waypointsLocal = [
      [0, 102],
      [0, 44],
      [berthSign * 14, 12],
      [berthSign * 26, -8],
    ];
  }

  const allLocalColliders = [...localBoxes, ...extraStructures];
  const worldColliders = allLocalColliders.map((b) => ({
    minX: hx + b.minX, maxX: hx + b.maxX,
    minZ: hz + b.minZ, maxZ: hz + b.maxZ,
    kind: b.kind,
  }));

  return {
    portId: id,
    berthSide,
    berthSign,
    oppSign,
    shape,
    difficulty: meta.difficulty,
    difficultyLabel: meta.difficultyLabel,
    bonusPct: meta.bonusPct,
    mouthX,
    mouthHalfW,
    pierLeftX,
    pierRightX,
    pierZ,
    berthZLocal,
    aiShipZLocal,
    basinEntryZLocal,
    extraStructures,
    localColliders: allLocalColliders,
    worldColliders,
    waypointsLocal,
    lighthouseOffsetX: berthSide === 'east' ? -64 : 64,
  };
}

// ============================================================================
// 1. SHIP-TO-SHORE (STS) PORT CONTAINER GANTRY CRANE (ANIMATED TROLLEY!)
// ============================================================================
function addSTSGantryCrane(parent, craneMat, whiteMat, darkMat, glowRedMat, x, y, z, rotY = 0, trolleysArr = null) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const legSpanZ = 9.0, legSpanX = 8.5, H = 22.0;
  for (const sx of [-legSpanX * 0.5, legSpanX * 0.5]) {
    for (const sz of [-legSpanZ * 0.5, legSpanZ * 0.5]) {
      addBeamStrut(g, craneMat, [sx, 0, sz], [sx * 0.72, H, sz * 0.52], 0.42);
    }
    addBeamStrut(g, craneMat, [sx, 5.0, -legSpanZ * 0.45], [sx, 5.0, legSpanZ * 0.45], 0.34);
    addBeamStrut(g, craneMat, [sx * 0.86, 12.0, -legSpanZ * 0.38], [sx * 0.86, 12.0, legSpanZ * 0.38], 0.30);
    addBeamStrut(g, craneMat, [sx, 5.0, -legSpanZ * 0.44], [sx * 0.86, 12.0, legSpanZ * 0.36], 0.20);
  }
  addM(g, UNIT_BOX, whiteMat, [0, H + 1.4, 0], [8.0, 2.8, 5.4]);
  addBeamStrut(g, craneMat, [-3.0, H + 2.2, -2.0], [0, H + 11.5, 0], 0.32);
  addBeamStrut(g, craneMat, [ 3.0, H + 2.2, -2.0], [0, H + 11.5, 0], 0.32);
  addBeamStrut(g, craneMat, [-3.0, H + 2.2,  2.0], [0, H + 11.5, 0], 0.32);
  addBeamStrut(g, craneMat, [ 3.0, H + 2.2,  2.0], [0, H + 11.5, 0], 0.32);

  addM(g, UNIT_BOX, craneMat, [7.5, H - 0.8, -1.2], [32.0, 0.95, 0.65]);
  addM(g, UNIT_BOX, craneMat, [7.5, H - 0.8,  1.2], [32.0, 0.95, 0.65]);
  for (let bx = -7; bx <= 22; bx += 4.5) {
    addM(g, UNIT_BOX, craneMat, [bx, H - 0.8, 0], [0.4, 0.7, 2.4]);
  }
  addBeamStrut(g, darkMat, [0, H + 11.2, 0], [22.0, H - 0.4, -1.1], 0.09);
  addBeamStrut(g, darkMat, [0, H + 11.2, 0], [22.0, H - 0.4,  1.1], 0.09);
  addBeamStrut(g, darkMat, [0, H + 11.2, 0], [-7.5, H - 0.4, -1.1], 0.09);
  addBeamStrut(g, darkMat, [0, H + 11.2, 0], [-7.5, H - 0.4,  1.1], 0.09);

  // Animated Trolley + Hanging Spreader Assembly!
  const trolley = new THREE.Group();
  trolley.position.set(11.0, H - 2.3, 0);
  addM(trolley, UNIT_BOX, whiteMat, [0, 0, 0], [2.4, 1.5, 2.4]);
  const spreader = new THREE.Group();
  spreader.position.set(0, -6.9, 0);
  addBeamStrut(spreader, darkMat, [0, 6.2, -0.8], [0, 0, -0.8], 0.06);
  addBeamStrut(spreader, darkMat, [0, 6.2,  0.8], [0, 0,  0.8], 0.06);
  addM(spreader, UNIT_BOX, craneMat, [0, 0, 0], [1.8, 0.55, 4.4]);
  trolley.add(spreader);
  g.add(trolley);
  if (trolleysArr) trolleysArr.push({ trolley, spreader, phase: z * 0.17 });

  addM(g, UNIT_SPH, glowRedMat, [0, H + 11.8, 0], [0.35, 0.35, 0.35], [0, 0, 0], false);
  addHalo(g, 0xff2824, [0, H + 11.8, 0], 3.4, 0.85);
  parent.add(g);
  return g;
}

function addBulkGrainSilos(parent, siloMat, accentMat, darkMat, x, y, z, count = 5) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  for (let i = 0; i < count; i++) {
    const sz = (i - (count - 1) * 0.5) * 9.5;
    addM(g, UNIT_CYL, siloMat, [0, 9.5, sz], [4.2, 19.0, 4.2]);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(4.4, 3.0, 16), accentMat);
    cap.position.set(0, 20.5, sz);
    g.add(cap);
  }
  // Elevated conveyor gallery linking all silos
  addM(g, UNIT_BOX, accentMat, [0, 22.4, 0], [3.2, 2.2, count * 9.5]);
  addBeamStrut(g, darkMat, [0, 22.4, 0], [0, 15.0, (count * 4.5) + 6], 0.35);
  parent.add(g);
}

function addSuspensionBridge(parent, towerMat, cableMat, x, y, z, span = 220, height = 56, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  // Road deck
  addM(g, UNIT_BOX, cableMat, [0, height * 0.38, 0], [span, 2.2, 6.5]);
  // Twin H-Frame Towers
  const tOff = span * 0.28;
  for (const tx of [-tOff, tOff]) {
    addM(g, UNIT_BOX, towerMat, [tx, height * 0.5, -3.2], [2.8, height, 2.4]);
    addM(g, UNIT_BOX, towerMat, [tx, height * 0.5,  3.2], [2.8, height, 2.4]);
    addM(g, UNIT_BOX, towerMat, [tx, height * 0.92, 0], [2.6, 2.4, 8.6]);
    addM(g, UNIT_BOX, towerMat, [tx, height * 0.55, 0], [2.4, 2.0, 8.2]);
    // Cable stays fanning down to deck
    for (let s = 1; s <= 5; s++) {
      const dx = s * (tOff * 0.17);
      addBeamStrut(g, cableMat, [tx, height * 0.92, 0], [tx - dx, height * 0.40, 0], 0.11);
      addBeamStrut(g, cableMat, [tx, height * 0.92, 0], [tx + dx, height * 0.40, 0], 0.11);
    }
  }
  parent.add(g);
}

function addWindTurbine(parent, whiteMat, rotorsArr, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addM(g, UNIT_CYL, whiteMat, [0, 18, 0], [0.65, 36, 0.65]);
  addM(g, UNIT_BOX, whiteMat, [0, 36.2, 0.6], [1.6, 1.6, 3.8]);
  const hub = new THREE.Group();
  hub.position.set(0, 36.2, 2.5);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(UNIT_BOX, whiteMat);
    blade.scale.set(0.55, 13.5, 0.18);
    const holder = new THREE.Group();
    holder.rotation.z = (i / 3) * Math.PI * 2;
    blade.position.y = 6.75;
    holder.add(blade);
    hub.add(holder);
  }
  g.add(hub);
  rotorsArr.push(hub);
  parent.add(g);
}

// ============================================================================
// 1b. REAL SPECIALIZED PORT TERMINAL EQUIPMENT BUILDERS (v23!)
// Container RTGs, Stadium Floodlight Masts, Chiksan Oil/LNG Arms, LNG Spheres,
// Glass Passenger Terminals + Boarding Bridges + Ro-Ro Cars, Bulk Shiploaders,
// Naval Shipyard Jib Cranes, Quay Safety Ladders & Moored AI Ship Hawsers!
// ============================================================================
function addRTGCrane(parent, craneMat, darkMat, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const spanX = 5.4, H = 11.2, lenZ = 5.2;
  for (const sx of [-spanX * 0.5, spanX * 0.5]) {
    addM(g, UNIT_BOX, darkMat, [sx, 0.7, 0], [0.95, 1.1, lenZ + 1.0]);
    for (const sz of [-lenZ * 0.42, lenZ * 0.42]) {
      addM(g, UNIT_BOX, craneMat, [sx, H * 0.5, sz], [0.52, H, 0.52]);
    }
    addM(g, UNIT_BOX, craneMat, [sx, H, 0], [0.65, 0.85, lenZ + 0.6]);
  }
  addM(g, UNIT_BOX, craneMat, [0, H, -lenZ * 0.32], [spanX + 0.8, 0.95, 0.65]);
  addM(g, UNIT_BOX, craneMat, [0, H,  lenZ * 0.32], [spanX + 0.8, 0.95, 0.65]);
  addM(g, UNIT_BOX, darkMat, [0.8, H - 1.2, 0], [1.6, 1.1, 2.2]);
  parent.add(g);
}

function addStadiumFloodMast(parent, darkMat, glowWhite, x, y, z, faceSign = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addM(g, UNIT_CYL, darkMat, [0, 12.5, 0], [0.32, 25.0, 0.32]);
  addM(g, UNIT_BOX, darkMat, [0, 24.8, 0], [1.8, 1.6, 4.4]);
  addM(g, UNIT_BOX, glowWhite, [-faceSign * 0.95, 24.8, 0], [0.14, 1.2, 3.8], [0, 0, 0], false);
  addHalo(g, 0xfff3d4, [-faceSign * 1.4, 24.8, 0], 11.0, 0.72);
  parent.add(g);
}

function addOilLoadingArm(parent, redMat, whiteMat, darkMat, x, y, z, sideSign) {
  // Authentic articulated Chiksan marine loading arms (3-arm bank on concrete manifold!)
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const face = -sideSign; // reaches inward toward basin water
  addM(g, UNIT_BOX, darkMat, [0, 0.9, 0], [4.2, 1.8, 9.6]);
  for (const az of [-2.8, 0, 2.8]) {
    addM(g, UNIT_CYL, whiteMat, [0, 4.6, az], [0.24, 6.2, 0.24]);
    addBeamStrut(g, redMat, [0, 7.5, az], [face * 2.8, 10.6, az], 0.16);
    addBeamStrut(g, whiteMat, [face * 2.8, 10.6, az], [face * 4.4, 6.8, az], 0.14);
    // Counterweight box behind arm
    addM(g, UNIT_BOX, darkMat, [-face * 1.3, 6.6, az], [1.2, 1.4, 0.85]);
  }
  parent.add(g);
}

function addOilTankFarmAndFlare(parent, whiteMat, silverMat, darkMat, x, y, z, isLNG = false) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (isLNG) {
    // 3 iconic white Moss-Rosenberg spherical LNG storage tanks with steel support skirts!
    for (const tz of [-16, 0, 16]) {
      addM(g, UNIT_CYL, darkMat, [0, 3.0, tz], [4.6, 6.0, 4.6]);
      addM(g, UNIT_SPH, whiteMat, [0, 8.2, tz], [6.4, 6.4, 6.4]);
      addM(g, UNIT_CYL, silverMat, [0, 8.2, tz], [6.6, 0.35, 6.6], [0, 0, 0], false);
    }
  } else {
    // 3 large cylindrical petrochemical crude storage tanks with safety bands!
    for (const tz of [-16, 0, 16]) {
      addM(g, UNIT_CYL, whiteMat, [0, 5.2, tz], [6.4, 10.4, 6.4]);
      addM(g, UNIT_CYL, silverMat, [0, 10.6, tz], [6.5, 0.45, 6.5]);
      addM(g, UNIT_CYL, darkMat, [0, 8.0, tz], [6.48, 0.35, 6.48], [0, 0, 0], false);
    }
  }
  // Overhead silver pipeline rack connecting tank farm along the jetty
  for (const py of [3.2, 4.1]) {
    addM(g, UNIT_CYL, silverMat, [0, py, 0], [0.22, 46, 0.22], [Math.PI * 0.5, 0, 0]);
  }
  // Tall lattice refinery flare stack with glowing flame!
  const fx = 0, fz = -28;
  addBeamStrut(g, darkMat, [fx - 1.4, 0, fz - 1.4], [fx, 28, fz], 0.16);
  addBeamStrut(g, darkMat, [fx + 1.4, 0, fz - 1.4], [fx, 28, fz], 0.16);
  addBeamStrut(g, darkMat, [fx, 0, fz + 1.6], [fx, 28, fz], 0.16);
  addM(g, UNIT_CYL, silverMat, [fx, 14.5, fz], [0.28, 29, 0.28]);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8c1a });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.4, 8), flameMat);
  flame.position.set(fx, 30.6, fz);
  g.add(flame);
  addHalo(g, 0xff7a18, [fx, 30.6, fz], 12.0, 0.92);
  parent.add(g);
}

function addPassengerTerminal(parent, glassMat, whiteMat, darkMat, accentMat, signTex, x, y, z, sideSign, hasPalms, trunkMat, frondMat) {
  // Sleek Modern Glass Gare Maritime + 2 Passenger Boarding Bridges + Ro-Ro Waiting Cars!
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const face = -sideSign; // faces inward toward the water

  // Main 2-story terminal hall
  addM(g, UNIT_BOX, glassMat, [0, 4.4, 0], [8.4, 8.8, 42.0]);
  // Sculpted overhanging cantilevered maritime terminal canopy roof
  addM(g, UNIT_BOX, whiteMat, [face * 1.4, 9.1, 0], [11.6, 0.65, 44.5]);
  addM(g, UNIT_BOX, accentMat, [face * 7.1, 9.1, 0], [0.32, 0.72, 44.6], [0, 0, 0], false);

  // Illuminated Port Name Signboard facing the harbor basin!
  if (signTex) {
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    addM(g, UNIT_BOX, darkMat, [face * 4.4, 10.6, 0], [0.35, 2.5, 13.6]);
    addM(g, new THREE.PlaneGeometry(13.0, 2.2), signMat, [face * 4.62, 10.6, 0], [1, 1, 1], [0, face > 0 ? Math.PI * 0.5 : -Math.PI * 0.5, 0], false);
  }

  // Two elevated glass passenger boarding gangways (passerelles) extending toward the berth!
  for (const gz of [-11, 11]) {
    addM(g, UNIT_CYL, whiteMat, [face * 6.8, 2.8, gz], [0.35, 5.6, 0.35]);
    addM(g, UNIT_BOX, glassMat, [face * 5.8, 5.8, gz], [5.8, 2.2, 2.1]);
    addM(g, UNIT_BOX, whiteMat, [face * 5.8, 7.0, gz], [6.0, 0.25, 2.3]);
  }

  // Parked Ferry / Cruise Waiting Cars & Tour Coaches along the quay staging lane!
  const carCols = [0xe2e8f0, 0xdc2626, 0x2563eb, 0x1e293b, 0xf59e0b, 0x0f766e];
  for (let i = 0; i < 6; i++) {
    const cz = -24 + i * 4.8;
    const cMat = new THREE.MeshStandardMaterial({ color: carCols[i % carCols.length], roughness: 0.34, metalness: 0.35 });
    const isBus = i === 0 || i === 5;
    addM(g, UNIT_BOX, cMat, [face * 6.8, isBus ? 1.15 : 0.62, cz], [isBus ? 1.75 : 1.35, isBus ? 2.1 : 1.05, isBus ? 4.2 : 2.6]);
    addM(g, UNIT_BOX, darkMat, [face * 6.8, isBus ? 1.55 : 0.92, cz], [isBus ? 1.80 : 1.38, 0.45, isBus ? 3.7 : 1.4], [0, 0, 0], false);
  }

  if (hasPalms && trunkMat && frondMat) {
    for (const pz of [-27, -21, 21, 27]) {
      addPalmTree(g, trunkMat, frondMat, face * 4.5, 0, pz, 0.92);
    }
  }
  parent.add(g);
}

function addBulkShiploader(parent, craneMat, darkMat, x, y, z, rotY = 0) {
  // Specialized Grain / Iron-Ore Bulk Shiploader on rails with hopper & loading spout!
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  for (const sx of [-2.6, 2.6]) {
    for (const sz of [-3.2, 3.2]) {
      addBeamStrut(g, craneMat, [sx, 0, sz], [sx * 0.65, 13.5, sz * 0.65], 0.34);
    }
  }
  addM(g, UNIT_BOX, craneMat, [0, 14.2, 0], [5.4, 2.6, 5.4]);
  // Sloped covered conveyor boom reaching out over ship holds
  addBeamStrut(g, craneMat, [-4.0, 12.2, 0], [16.5, 17.5, 0], 0.68);
  addBeamStrut(g, darkMat, [0, 20.5, 0], [15.5, 17.6, 0], 0.12);
  // Telescopic vertical loading chute
  addM(g, UNIT_CYL, darkMat, [16.2, 12.4, 0], [0.48, 9.6, 0.48]);
  parent.add(g);
}

function addNavalShipyardCrane(parent, craneMat, whiteMat, darkMat, glowRed, x, y, z, rotY = 0) {
  // Sleek Atlantic / Naval Shipyard Slewing Jib Crane ("Grue Kangourou")!
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  for (const sx of [-3.2, 3.2]) {
    for (const sz of [-3.2, 3.2]) {
      addBeamStrut(g, craneMat, [sx, 0, sz], [sx * 0.38, 12.5, sz * 0.38], 0.30);
    }
  }
  addM(g, UNIT_CYL, darkMat, [0, 13.2, 0], [1.8, 1.4, 1.8]);
  addM(g, UNIT_BOX, whiteMat, [-1.0, 15.2, 0], [5.4, 2.8, 3.6]);
  // Steep luffing lattice jib boom!
  addBeamStrut(g, craneMat, [1.2, 16.0, -0.7], [17.0, 30.5, 0], 0.24);
  addBeamStrut(g, craneMat, [1.2, 16.0,  0.7], [17.0, 30.5, 0], 0.24);
  addBeamStrut(g, darkMat, [-2.8, 16.8, 0], [17.0, 30.5, 0], 0.10);
  addBeamStrut(g, darkMat, [17.0, 30.5, 0], [17.0, 18.0, 0], 0.08);
  addM(g, UNIT_SPH, glowRed, [17.0, 31.0, 0], [0.3, 0.3, 0.3], [0, 0, 0], false);
  addHalo(g, 0xff2824, [17.0, 31.0, 0], 3.2, 0.85);
  parent.add(g);
}

function addQuaySafetyDetails(parent, darkMat, qH) {
  // Real steel quay-wall safety ladders + orange lifebuoy posts + berth edge stripes!
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const buoyGeo = new THREE.TorusGeometry(0.42, 0.13, 8, 14);
  for (const s of [-1, 1]) {
    for (const lz of [-30, -6, 18]) {
      // Steel safety ladder flush against the vertical stone quay wall
      const lx = s * 37.92;
      addM(parent, UNIT_CYL, darkMat, [lx, 1.5, lz - 0.24], [0.04, 3.3, 0.04], [0, 0, 0], false);
      addM(parent, UNIT_CYL, darkMat, [lx, 1.5, lz + 0.24], [0.04, 3.3, 0.04], [0, 0, 0], false);
      // Orange lifebuoy cabinet post right above the ladder
      const px = s * 39.8;
      addM(parent, UNIT_CYL, whiteMat, [px, qH + 0.85, lz + 2.4], [0.07, 1.7, 0.07], [0, 0, 0], false);
      const ring = new THREE.Mesh(buoyGeo, orangeMat);
      ring.position.set(px - s * 0.08, qH + 1.35, lz + 2.4);
      ring.rotation.y = Math.PI * 0.5;
      parent.add(ring);
    }
  }
}

function addAIMooringLines(parent, oppSign, aiX, aiLen, aiBeam, qH, aiZ = -8) {
  // Authentic taut mooring hawsers linking the moored AI ship's bow & stern to the quay bollards!
  const lineMat = new THREE.LineBasicMaterial({ color: 0xd8cdb2, transparent: true, opacity: 0.85 });
  const quayBollardX = oppSign * 39.2;
  const shipSideX = aiX + oppSign * (aiBeam * 0.44);
  const pairs = [
    [[shipSideX, 2.6, aiZ - aiLen * 0.42], [quayBollardX, qH + 0.55, aiZ - aiLen * 0.48 - 3.5]],
    [[shipSideX, 2.6, aiZ - aiLen * 0.34], [quayBollardX, qH + 0.55, aiZ - aiLen * 0.20]],
    [[shipSideX, 2.5, aiZ + aiLen * 0.34], [quayBollardX, qH + 0.55, aiZ + aiLen * 0.20]],
    [[shipSideX, 2.5, aiZ + aiLen * 0.42], [quayBollardX, qH + 0.55, aiZ + aiLen * 0.48 + 3.5]],
  ];
  for (const [p1, p2] of pairs) {
    const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 0.35;
    const geo = new THREE.BufferGeometry().setFromPoints([a, mid, b]);
    parent.add(new THREE.Line(geo, lineMat));
  }
}

// ============================================================================
// 2. REGIONAL ICONIC LIGHTHOUSES + KEEPER'S COTTAGE + VOLUMETRIC SWEEPING BEAM!
// 5 real architectural styles: med_white, granite, lanterna, vts_modern, classic_red!
// ============================================================================
const LIGHTHOUSE_STYLE_BY_PORT = {
  marseille: 'med_white', alger: 'med_white', barcelona: 'med_white', piraeus: 'med_white', tangier: 'med_white', suez: 'med_white',
  brest: 'granite', lehavre: 'granite', hamburg: 'granite', rotterdam: 'granite',
  genoa: 'lanterna', gibraltar: 'lanterna',
  dubai: 'vts_modern', jeddah: 'vts_modern', singapore: 'vts_modern', shanghai: 'vts_modern', hongkong: 'vts_modern',
  tokyo: 'vts_modern', newyork: 'vts_modern', losangeles: 'vts_modern', miami: 'vts_modern',
};

export function createLighthouse3D(x, z, portId = 'marseille') {
  const style = LIGHTHOUSE_STYLE_BY_PORT[portId] || 'classic_red';
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(0.70);

  const rockCol = style === 'med_white' ? 0x8b8270 : style === 'granite' ? 0x4b5158 : style === 'vts_modern' ? 0x5c646c : 0x5c5850;
  const rockMat = new THREE.MeshStandardMaterial({ color: rockCol, roughness: 0.90, metalness: 0.04, flatShading: true });
  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(16.5, 1), rockMat);
  mainRock.scale.set(1.25, 0.42, 1.15);
  mainRock.position.set(0, 1.2, 0);
  mainRock.receiveShadow = true;
  mainRock.castShadow = true;
  g.add(mainRock);

  for (const [rx, rz, rs] of [[-11, 7, 6.5], [10, 8, 5.5], [-8, -10, 7.2], [11, -7, 6.0]]) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 1), rockMat);
    r.scale.set(1.1, 0.48, 0.95);
    r.position.set(rx, 0.4, rz);
    r.rotation.set(rx * 0.2, rz * 0.3, 0);
    r.receiveShadow = true;
    g.add(r);
  }

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e2630, roughness: 0.45, metalness: 0.7 });
  const capHex = style === 'med_white' ? 0x15803d : style === 'granite' ? 0x1e293b : style === 'lanterna' ? 0x9a3412 : style === 'vts_modern' ? 0x0284c7 : 0xb82420;
  const capMat = new THREE.MeshStandardMaterial({ color: capHex, roughness: 0.4, metalness: 0.25 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.62 });
  const ochreMat = new THREE.MeshStandardMaterial({ color: 0xc9a875, roughness: 0.78 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.85 });

  let towerMat;
  let lanternY = 33.5;

  if (style === 'vts_modern') {
    // Sleek Modern Maritime VTS Radar & Light Control Tower (Dubai / Singapore / Tokyo / NY!)
    towerMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 0.25, roughness: 0.38, metalness: 0.22 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.6, 30.0, 20), towerMat);
    shaft.position.set(0, 19.0, 0);
    shaft.castShadow = true;
    g.add(shaft);
    // Flared modern glass control pod
    addM(g, new THREE.CylinderGeometry(5.2, 3.2, 3.6, 16), darkMetal, [0, 31.8, 0]);
    const podWin = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
    addM(g, new THREE.CylinderGeometry(5.28, 4.1, 1.5, 16), podWin, [0, 32.0, 0], [1, 1, 1], [0, 0, 0], false);
    addM(g, new THREE.CylinderGeometry(5.5, 5.5, 0.55, 16), whiteMat, [0, 33.9, 0]);
    lanternY = 35.6;
  } else if (style === 'lanterna') {
    // Authentic Historic Two-Tier Octagonal Stone Lighthouse (Lanterna di Genova / Gibraltar!)
    towerMat = new THREE.MeshStandardMaterial({ color: 0xd1b07b, emissive: new THREE.Color(0xffbe54), emissiveIntensity: 0.3, roughness: 0.80 });
    addM(g, new THREE.CylinderGeometry(3.8, 4.6, 15.0, 8), towerMat, [0, 12.0, 0]);
    addM(g, new THREE.CylinderGeometry(4.4, 4.4, 0.9, 8), whiteMat, [0, 19.6, 0]);
    addM(g, new THREE.CylinderGeometry(2.8, 3.4, 12.5, 8), ochreMat, [0, 26.0, 0]);
    lanternY = 33.8;
  } else if (style === 'med_white') {
    // Bright Mediterranean Whitewashed Masonry Lighthouse (Marseille / Alger / Barcelone!)
    towerMat = new THREE.MeshStandardMaterial({ color: 0xf7f5ef, emissive: new THREE.Color(0xffd27a), emissiveIntensity: 0.25, roughness: 0.65 });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 4.1, 27.0, 24), towerMat);
    tower.position.set(0, 18.0, 0);
    tower.castShadow = true;
    g.add(tower);
    addM(g, new THREE.CylinderGeometry(2.9, 3.1, 2.2, 24), capMat, [0, 28.5, 0]);
  } else if (style === 'granite') {
    // Atlantic Breton / North-Sea Granite Masonry Lighthouse (Brest / Le Havre / Rotterdam!)
    towerMat = new THREE.MeshStandardMaterial({ color: 0x7a818a, emissive: new THREE.Color(0xffbe54), emissiveIntensity: 0.25, roughness: 0.86 });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 4.5, 27.5, 16), towerMat);
    tower.position.set(0, 18.0, 0);
    tower.castShadow = true;
    g.add(tower);
    addM(g, new THREE.CylinderGeometry(3.2, 3.5, 4.5, 16), darkMetal, [0, 24.0, 0]);
    addM(g, new THREE.CylinderGeometry(2.8, 3.1, 3.8, 16), whiteMat, [0, 28.5, 0]);
  } else {
    // Classic Red-and-White Striped Coastal Lighthouse
    const lhTex = getLighthouseTextures();
    towerMat = new THREE.MeshStandardMaterial({
      map: lhTex.map,
      emissive: new THREE.Color(0xffbe54),
      emissiveMap: lhTex.emissiveMap,
      emissiveIntensity: 1.0,
      roughness: 0.68,
      metalness: 0.06,
    });
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.3, 27.0, 24), towerMat);
    tower.position.set(0, 18.0, 0);
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);
  }

  addM(g, UNIT_CYL, whiteMat, [0, lanternY - 1.9, 0], [3.5, 0.7, 3.5]);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.12, 8, 24), darkMetal);
  rail.rotation.x = Math.PI * 0.5;
  rail.position.y = lanternY - 0.7;
  g.add(rail);

  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.2, 16), lanternMat);
  lantern.position.set(0, lanternY, 0);
  g.add(lantern);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), capMat);
  dome.position.set(0, lanternY + 1.5, 0);
  g.add(dome);
  addM(g, UNIT_CYL, darkMetal, [0, lanternY + 4.7, 0], [0.1, 2.2, 0.1]);

  if (style !== 'vts_modern') {
    addM(g, UNIT_BOX, style === 'granite' ? graniteMat : whiteMat, [-6.8, 7.6, 2.8], [6.2, 4.2, 4.8]);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.4, 4), capMat);
    roof.position.set(-6.8, 10.9, 2.8);
    roof.rotation.y = Math.PI * 0.25;
    g.add(roof);
    const winGlow = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    addM(g, UNIT_BOX, winGlow, [-5.2, 7.8, 5.25], [1.2, 1.3, 0.12], [0, 0, 0], false);
    addM(g, UNIT_BOX, winGlow, [-8.2, 7.8, 5.25], [1.2, 1.3, 0.12], [0, 0, 0], false);
  }

  const lanternHalo = addHalo(g, 0xffe49e, [0, lanternY + 0.1, 0], 22.0, 0.9);

  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, lanternY + 0.1, 0);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xffe6a8) },
      uIntensity: { value: 0.25 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.85);
        float along = smoothstep(0.0, 0.82, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        gl_FragColor = vec4(uColor * (1.1 + along * 0.5), edge * along * uIntensity);
      }
    `,
  });

  const beamLen = 180;
  const beamGeo = new THREE.ConeGeometry(22, beamLen, 28, 1, true);
  beamGeo.translate(0, -beamLen * 0.5, 0);
  beamGeo.rotateX(-Math.PI * 0.5);

  const cone1 = new THREE.Mesh(beamGeo, beamMat);
  cone1.rotation.x = 0.08;
  beamGroup.add(cone1);
  const cone2 = new THREE.Mesh(beamGeo, beamMat);
  cone2.rotation.y = Math.PI;
  cone2.rotation.x = -0.08;
  beamGroup.add(cone2);
  g.add(beamGroup);

  const lhLight = new THREE.PointLight(0xffdd94, 30, 85, 1.4);
  lhLight.position.set(0, 34, 0);
  g.add(lhLight);

  g.userData = {
    beamGroup, beamMat, lanternHalo, lhLight, towerMat,
    updateLighting(mode) {
      beamMat.uniforms.uIntensity.value = mode === 2 ? 0.48 : mode === 0 ? 0.16 : 0.03;
      lanternHalo.material.opacity = mode === 2 ? 0.95 : mode === 0 ? 0.55 : 0.15;
      lhLight.intensity = mode === 2 ? 55 : mode === 0 ? 22 : 6;
      towerMat.emissiveIntensity = mode === 2 ? 1.5 : mode === 0 ? 0.85 : 0.12;
    },
  };
  return g;
}

// ============================================================================
// 3. DETAILED CHANNEL BUOYS (Red Port & Green Starboard Lattice Beacons!)
// ============================================================================
export function createBuoy3D(isPort) {
  const g = new THREE.Group();
  const bodyCol = isPort ? 0xd42b24 : 0x18a654;
  const mat = new THREE.MeshStandardMaterial({ color: bodyCol, roughness: 0.42, metalness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2833, roughness: 0.5, metalness: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ color: isPort ? 0xff362a : 0x26ff74 });

  addM(g, UNIT_CYL, mat, [0, 0.35, 0], [1.45, 1.2, 1.45]);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    addBeamStrut(g, mat, [Math.cos(a) * 1.05, 0.85, Math.sin(a) * 1.05], [Math.cos(a) * 0.36, 3.6, Math.sin(a) * 0.36], 0.08);
  }
  addM(g, UNIT_CYL, darkMat, [0, 3.65, 0], [0.55, 0.2, 0.55]);
  if (isPort) {
    addM(g, UNIT_CYL, mat, [0, 4.15, 0], [0.42, 0.65, 0.42]);
  } else {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.82, 12), mat);
    cone.position.y = 4.2;
    g.add(cone);
  }
  const lamp = addM(g, UNIT_SPH, glowMat, [0, 4.75, 0], [0.24, 0.24, 0.24], [0, 0, 0], false);
  const halo = addHalo(g, isPort ? 0xff2c24 : 0x22ff6a, [0, 4.75, 0], 4.2, 0.92);
  g.userData = { lamp, halo, isPort };
  return g;
}

// ============================================================================
// 4. GLOWING 3D GREEN DOCKING ZONE + FLOATING CHANNEL GUIDANCE CHEVRONS!
// Automatically adapts to West (Port-Side) OR East (Starboard-Side) Quays!
// ============================================================================
export function createDockingGuide3D(harbor, shipClass) {
  const root = new THREE.Group();

  const zoneW = Math.max(8.5, shipClass.beam + 4.8);
  const zoneL = Math.max(18.0, shipClass.length + 9.0);
  const bx = harbor.berthX;
  const bz = harbor.berthZ;
  const sideSign = harbor.berthSide === 'east' ? 1 : -1;

  const zoneGroup = new THREE.Group();
  zoneGroup.position.set(bx, 0.22, bz);
  root.add(zoneGroup);

  const colorUniform = { value: new THREE.Color(0x10b981) };
  const timeUniform = { value: 0 };
  const hw = zoneW * 0.5, hl = zoneL * 0.5;

  // 1) Crisp, Realistic Understated Waterline Berth Perimeter Frame (ECDIS-style, zero neon walls!)
  const frameMat = new THREE.MeshBasicMaterial({
    color: 0x10b981, transparent: true, opacity: 0.62, depthWrite: false,
  });
  const barT = 0.16;
  const cornerLen = Math.min(4.2, zoneW * 0.42);
  // Subtle corner L-brackets + slim dashed-feel perimeter lines on water
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addM(zoneGroup, UNIT_BOX, frameMat, [sx * (hw - cornerLen * 0.5), 0.12, sz * hl], [cornerLen, 0.08, barT], [0, 0, 0], false);
      addM(zoneGroup, UNIT_BOX, frameMat, [sx * hw, 0.12, sz * (hl - cornerLen * 0.5)], [barT, 0.08, cornerLen], [0, 0, 0], false);
    }
  }
  const edgeMat = new THREE.MeshBasicMaterial({
    color: 0x10b981, transparent: true, opacity: 0.30, depthWrite: false,
  });
  addM(zoneGroup, UNIT_BOX, edgeMat, [-hw, 0.10, 0], [0.09, 0.05, zoneL], [0, 0, 0], false);
  addM(zoneGroup, UNIT_BOX, edgeMat, [ hw, 0.10, 0], [0.09, 0.05, zoneL], [0, 0, 0], false);

  // 2) Two Realistic Dockside Alignment Stanchions on the Quay Edge marking Bow & Stern Berth Limits
  const postMetal = new THREE.MeshStandardMaterial({ color: 0x2a3542, roughness: 0.45, metalness: 0.65 });
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const quayEdgeLocalX = (harbor.x + sideSign * 38.6) - bx;
  const berthBeacons = [];
  for (const sz of [-hl * 0.88, hl * 0.88]) {
    addM(zoneGroup, UNIT_CYL, postMetal, [quayEdgeLocalX, 4.3, sz], [0.10, 2.8, 0.10], [0, 0, 0], false);
    addM(zoneGroup, UNIT_BOX, postMetal, [quayEdgeLocalX, 5.5, sz], [0.22, 0.72, 0.22], [0, 0, 0], false);
    addM(zoneGroup, UNIT_SPH, beaconMat, [quayEdgeLocalX, 5.95, sz], [0.18, 0.18, 0.18], [0, 0, 0], false);
    const h = addHalo(zoneGroup, 0x10b981, [quayEdgeLocalX, 5.95, sz], 3.2, 0.65);
    berthBeacons.push(h);
  }

  // 3) Subtle Translucent Waterline Berth Projection Pad (Tasteful Maritime Telemetry, never loud!)
  const floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uColor: colorUniform, uTime: timeUniform },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float yDist = abs(vUv.y - 0.5) * 2.0;
        float border = smoothstep(0.90, 0.99, max(xDist, yDist));
        float centerLine = smoothstep(0.06, 0.0, xDist) * smoothstep(0.85, 0.65, yDist) * 0.35;
        float pulse = 0.78 + 0.22 * sin(uTime * 2.2);
        float alpha = (0.07 + border * 0.34 + centerLine) * pulse;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  const floorPad = new THREE.Mesh(new THREE.PlaneGeometry(zoneW - 0.2, zoneL - 0.2), floorMat);
  floorPad.rotation.x = -Math.PI * 0.5;
  floorPad.position.y = 0.18;
  zoneGroup.add(floorPad);

  // 4) Curved Nautical Approach Channel Chevrons following this port's REAL bends / chicanes / lock throat!
  const rawWps = (harbor.waypointsWorld && harbor.waypointsWorld.length >= 2)
    ? harbor.waypointsWorld
    : [
        [harbor.x, harbor.z + 102],
        [harbor.x, harbor.z + 44],
        [harbor.x + sideSign * 14, harbor.z + 12],
        [bx, bz],
      ];
  // Interpolate smooth intermediate chevron points along every waypoint leg!
  const pathPoints = [];
  for (let i = 0; i < rawWps.length - 1; i++) {
    const [x0, z0] = rawWps[i];
    const [x1, z1] = rawWps[i + 1];
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(1, Math.min(3, Math.round(segLen / 24)));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      pathPoints.push(new THREE.Vector3(x0 + (x1 - x0) * t, 0.65, z0 + (z1 - z0) * t));
    }
  }
  const chevrons = [];
  const chevShape = new THREE.Shape();
  chevShape.moveTo(0, 2.0);
  chevShape.lineTo(2.1, -0.9);
  chevShape.lineTo(1.35, -0.9);
  chevShape.lineTo(0, 0.9);
  chevShape.lineTo(-1.35, -0.9);
  chevShape.lineTo(-2.1, -0.9);
  chevShape.closePath();
  const chevGeo = new THREE.ShapeGeometry(chevShape);
  chevGeo.rotateX(-Math.PI * 0.5);

  for (let i = 0; i < pathPoints.length; i++) {
    const p = pathPoints[i];
    const next = i < pathPoints.length - 1 ? pathPoints[i + 1] : new THREE.Vector3(bx, 0.65, bz);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x34d399, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false,
    });
    const m = new THREE.Mesh(chevGeo, mat);
    m.position.copy(p);
    m.rotation.y = Math.atan2(p.x - next.x, p.z - next.z);
    m.userData.phase = i * 0.7;
    root.add(m);
    chevrons.push(m);
  }

  root.userData = {
    update(time, telemetry, moored) {
      timeUniform.value = time;
      root.visible = !moored;
      if (moored) return;
      let targetHex = 0x10b981;
      if (telemetry && telemetry.ready) targetHex = 0x22c55e;
      else if (telemetry && telemetry.nearZone) targetHex = 0xf59e0b;
      colorUniform.value.setHex(targetHex);
      frameMat.color.setHex(targetHex);
      edgeMat.color.setHex(targetHex);
      beaconMat.color.setHex(targetHex);
      for (const h of berthBeacons) h.material.color.setHex(targetHex);
      for (let i = 0; i < chevrons.length; i++) {
        const ch = chevrons[i];
        const wave = 0.16 + 0.34 * Math.pow(0.5 + 0.5 * Math.sin(time * 2.8 - ch.userData.phase), 2.0);
        ch.material.opacity = (telemetry && telemetry.nearZone) ? wave * 0.25 : wave;
        ch.position.y = 0.62 + Math.sin(time * 1.8 + i) * 0.10;
      }
    },
  };
  return root;
}


// ============================================================================
// 5. PHOTOREALISTIC 3D CURVED PORT PANORAMA CYCLORAMA (ALL 28 WORLD PORTS!)
// Real-world harbor waterfront photographs mapped onto a wide curved horizon
// arc with seamless alpha sky-feathering + live SOIR / JOUR / NUIT lighting!
// ============================================================================
const PORT_PHOTO_MAP = {
  marseille: 'marseille',
  alger: 'alger',
  lehavre: 'lehavre',
  santos: 'santos',
  dubai: 'dubai',
  newyork: 'newyork',
  tokyo: 'tokyo',
  sydney: 'sydney',
  rotterdam: 'rotterdam',
  singapore: 'singapore',
  barcelona: 'barcelona',
  capetown: 'capetown',
  hamburg: 'hamburg',
  brest: 'hamburg',
  hongkong: 'hongkong',
  shanghai: 'hongkong',
  mumbai: 'hongkong',
  genoa: 'med',
  piraeus: 'med',
  tangier: 'med',
  gibraltar: 'med',
  dakar: 'africa',
  abidjan: 'africa',
  suez: 'africa',
  jeddah: 'africa',
  miami: 'americas',
  losangeles: 'americas',
  panama: 'americas',
};

const panoTexLoader = new THREE.TextureLoader();
const panoTexCache = new Map();

function getPortPanoramaTexture(photoKey, onReady) {
  if (panoTexCache.has(photoKey)) {
    const entry = panoTexCache.get(photoKey);
    if (entry.loaded && onReady) onReady();
    else if (onReady) entry.cbs.push(onReady);
    return entry.tex;
  }
  const url = `./assets/ports/${photoKey}_pano.webp?v=14`;
  const entry = { tex: null, loaded: false, cbs: onReady ? [onReady] : [] };
  const tex = panoTexLoader.load(url, () => {
    entry.loaded = true;
    for (const cb of entry.cbs) cb();
    entry.cbs.length = 0;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  entry.tex = tex;
  panoTexCache.set(photoKey, entry);
  return tex;
}

function createPortPanoramaBackdrop(photoKey) {
  const radius = 228;
  const height = 152;
  const thetaLen = 2.46; // ~141 deg — fills the full widescreen landscape horizon edge-to-edge!
  const thetaStart = Math.PI - thetaLen * 0.5;
  const geo = new THREE.CylinderGeometry(radius, radius, height, 64, 1, true, thetaStart, thetaLen);

  const uLoaded = { value: 0.0 };
  const tex = getPortPanoramaTexture(photoKey, () => { uLoaded.value = 1.0; });

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    fog: false,
    uniforms: {
      uMap: { value: tex },
      uMood: { value: 0.0 }, // 0 = SOIR, 1 = JOUR, 2 = NUIT
      uLoaded,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uMood;
      uniform float uLoaded;
      varying vec2 vUv;

      void main() {
        if (uLoaded < 0.5) discard;
        // Un-mirror BackSide cylinder UVs so left of photo = West (-X), right = East (+X)
        vec2 uv = vec2(1.0 - vUv.x, vUv.y);
        vec3 col = texture2D(uMap, uv).rgb;

        // Dynamic Time-of-Day adaptation matching the 3D Sky & Ocean!
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        if (uMood > 1.5) {
          // NUIT: Deep midnight harbor + warm glowing city/waterfront lights!
          vec3 nightBase = col * vec3(0.16, 0.24, 0.42);
          float cityZone = 1.0 - smoothstep(0.42, 0.72, uv.y);
          float glow = smoothstep(0.54, 0.94, luma) * cityZone;
          col = nightBase + vec3(1.35, 0.96, 0.48) * glow * 0.95;
        } else if (uMood > 0.5) {
          // JOUR: Crisp Mediterranean / Atlantic daylight lift!
          vec3 dayCol = pow(col, vec3(0.92)) * vec3(1.06, 1.12, 1.22);
          col = mix(col, dayCol, 0.85);
        } else {
          // SOIR: Authentic golden-hour sunset!
          col = col * vec3(1.03, 0.99, 0.95);
        }

        // Seamless alpha feathering at top sky, bottom waterline & side edges into 3D SkyDome
        float topFade = smoothstep(1.0, 0.74, uv.y);
        float bottomFade = smoothstep(0.0, 0.06, uv.y);
        float sideFade = smoothstep(0.0, 0.13, uv.x) * smoothstep(1.0, 0.87, uv.x);
        float alpha = topFade * bottomFade * sideFade * uLoaded;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, height * 0.5 - 3.5, 60);
  mesh.renderOrder = -2;
  mesh.userData.panoMat = mat;
  return mesh;
}

// Animated Harbor Seagull (crisp folded-V wings with independent left/right flap pivots!)
function createSeagull3D(whiteMat, tipMat) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(UNIT_BOX, whiteMat);
  body.scale.set(0.22, 0.16, 0.78);
  g.add(body);

  const wingL = new THREE.Group();
  const wMeshL = new THREE.Mesh(UNIT_BOX, whiteMat);
  wMeshL.scale.set(1.05, 0.05, 0.30);
  wMeshL.position.set(-0.52, 0, -0.04);
  wingL.add(wMeshL);
  const wTipL = new THREE.Mesh(UNIT_BOX, tipMat);
  wTipL.scale.set(0.32, 0.045, 0.22);
  wTipL.position.set(-1.12, 0, 0.02);
  wingL.add(wTipL);
  g.add(wingL);

  const wingR = new THREE.Group();
  const wMeshR = new THREE.Mesh(UNIT_BOX, whiteMat);
  wMeshR.scale.set(1.05, 0.05, 0.30);
  wMeshR.position.set(0.52, 0, -0.04);
  wingR.add(wMeshR);
  const wTipR = new THREE.Mesh(UNIT_BOX, tipMat);
  wTipR.scale.set(0.32, 0.045, 0.22);
  wTipR.position.set(1.12, 0, 0.02);
  wingR.add(wTipR);
  g.add(wingR);

  g.userData = { wingL, wingR };
  return g;
}

// ============================================================================
// 6. REALISTIC 3D WORLD HARBORS: 5 TERMINAL ARCHETYPES + 28 ICONIC LANDMARKS!
// ZERO generic copy-paste ports: every port builds its authentic terminal type
// (Ferry/Cruise, Mega-Container, Oil/LNG, Bulk/Grain, Naval) + iconic 3D city!
// ============================================================================
const PORT_PROFILES = {
  marseille:  { terminalType: 'ferry_cruise',   crane: 0x1d4e89, accent: '#38bdf8', signTitle: 'PORT DE MARSEILLE',   signSub: 'GARE MARITIME · LA JOLIETTE', aiShip: 'ferry',     aiName: 'CORSICA LINEA',   aiLiv: 'crimson', trafficName: 'CMA MED',       hasPalms: true,  hasWind: false },
  alger:      { terminalType: 'ferry_cruise',   crane: 0x15803d, accent: '#22c55e', signTitle: "PORT D'ALGER",        signSub: 'GARE MARITIME · AL-DJAZAÏR',  aiShip: 'ferry',     aiName: 'TASSILI II',      aiLiv: 'white',   trafficName: 'CNAN ALGER',    hasPalms: true,  hasWind: false },
  lehavre:    { terminalType: 'container_mega', crane: 0x1e40af, accent: '#3b82f6', signTitle: 'HAROPA · LE HAVRE',   signSub: 'PORT 2000 · CONTENEURS',      aiShip: 'container', aiName: 'CMA NORMANDIE',   aiLiv: 'navy',    trafficName: 'MANCHE FEEDER', hasPalms: false, hasWind: true  },
  santos:     { terminalType: 'bulk_grain',     crane: 0xd97706, accent: '#f59e0b', signTitle: 'PORTO DE SANTOS',     signSub: 'TERMINAL GRANELEIRO · BR',    aiShip: 'bulker',    aiName: 'BRASIL BULK',     aiLiv: 'crimson', trafficName: 'SANTOS CARGO',  hasPalms: true,  hasWind: false },
  rotterdam:  { terminalType: 'container_mega', crane: 0x1d4ed8, accent: '#38bdf8', signTitle: 'PORT OF ROTTERDAM',   signSub: 'MAASVLAKTE · EUROPOORT',      aiShip: 'container', aiName: 'MAERSK NORTH',    aiLiv: 'navy',    trafficName: 'NORTH SEA',     hasPalms: false, hasWind: true  },
  hamburg:    { terminalType: 'container_mega', crane: 0xb91c1c, accent: '#ef4444', signTitle: 'HAFEN HAMBURG',       signSub: 'HHLA TERMINAL · ELBE',        aiShip: 'feeder',    aiName: 'ELBE EXPRESS',    aiLiv: 'crimson', trafficName: 'HANSE FEEDER',  hasPalms: false, hasWind: false },
  brest:      { terminalType: 'naval_atlantic', crane: 0x334155, accent: '#94a3b8', signTitle: 'PORT DE BREST',       signSub: 'ARSENAL & RADE D’IROISE',     aiShip: 'psv',       aiName: 'IROISE SUPPLY',   aiLiv: 'amber',   trafficName: 'PONANT CARGO',  hasPalms: false, hasWind: false },
  barcelona:  { terminalType: 'ferry_cruise',   crane: 0x0284c7, accent: '#38bdf8', signTitle: 'PORT DE BARCELONA',   signSub: 'MOLL ADOSSAT · CRUISE',       aiShip: 'ferry',     aiName: 'CATALUNYA STAR',  aiLiv: 'white',   trafficName: 'BALEARIA',      hasPalms: true,  hasWind: false },
  genoa:      { terminalType: 'ferry_cruise',   crane: 0xb91c1c, accent: '#f97316', signTitle: 'PORTO DI GENOVA',     signSub: 'STAZIONE MARITTIMA',          aiShip: 'ferry',     aiName: 'LIGURIA EXPRESS', aiLiv: 'navy',    trafficName: 'GNV MED',       hasPalms: false, hasWind: false },
  piraeus:    { terminalType: 'ferry_cruise',   crane: 0x0369a1, accent: '#38bdf8', signTitle: 'PORT OF PIRAEUS',     signSub: 'GATE E1 · AEGEAN FERRIES',    aiShip: 'ferry',     aiName: 'AEGEAN PEARL',    aiLiv: 'white',   trafficName: 'HELLAS STAR',   hasPalms: true,  hasWind: false },
  tangier:    { terminalType: 'container_mega', crane: 0x0f766e, accent: '#14b8a6', signTitle: 'TANGER MED PORT',     signSub: 'TERMINAL CONTENEURS · MA',    aiShip: 'container', aiName: 'TANGER MED',      aiLiv: 'emerald', trafficName: 'DETROIT STAR',  hasPalms: true,  hasWind: false },
  gibraltar:  { terminalType: 'oil_lng',        crane: 0x334155, accent: '#f59e0b', signTitle: 'PORT OF GIBRALTAR',   signSub: 'BUNKERING & STRAIT JETTY',    aiShip: 'tanker',    aiName: 'STRAIT BUNKER',   aiLiv: 'obsidian',trafficName: 'ALBORAN OIL',   hasPalms: false, hasWind: false },
  dubai:      { terminalType: 'oil_lng',        crane: 0xb45309, accent: '#fbbf24', signTitle: 'DP WORLD · JEBEL ALI',signSub: 'DUBAI OIL & LNG TERMINAL',    aiShip: 'tanker',    aiName: 'GULF TITAN',      aiLiv: 'obsidian',trafficName: 'GULF SHUTTLE',  hasPalms: true,  hasWind: false },
  jeddah:     { terminalType: 'oil_lng',        crane: 0x15803d, accent: '#22c55e', signTitle: 'JEDDAH ISLAMIC PORT', signSub: 'RED SEA ENERGY TERMINAL',     aiShip: 'tanker',    aiName: 'RED SEA STAR',    aiLiv: 'emerald', trafficName: 'HIJAZ TANKER',  hasPalms: true,  hasWind: false },
  suez:       { terminalType: 'container_mega', crane: 0xc2410c, accent: '#f97316', signTitle: 'PORT SAID · SUEZ',    signSub: 'CANAL TRANSIT TERMINAL',      aiShip: 'container', aiName: 'CANAL TRANSIT',   aiLiv: 'amber',   trafficName: 'SUEZ CONVOY',   hasPalms: true,  hasWind: false },
  dakar:      { terminalType: 'bulk_grain',     crane: 0x1d4ed8, accent: '#eab308', signTitle: 'PORT DE DAKAR',       signSub: 'MÔLE VRAC & CÉRÉALES · SN',   aiShip: 'bulker',    aiName: 'ATLANTIC GRAIN',  aiLiv: 'crimson', trafficName: 'TERANGA BULK',  hasPalms: true,  hasWind: false },
  abidjan:    { terminalType: 'bulk_grain',     crane: 0xd97706, accent: '#f59e0b', signTitle: "PORT D'ABIDJAN",      signSub: 'TERMINAL VRAC & CACAO · CI',  aiShip: 'bulker',    aiName: 'IVOIRE BULK',     aiLiv: 'emerald', trafficName: 'LAGUNE CARGO',  hasPalms: true,  hasWind: false },
  capetown:   { terminalType: 'container_mega', crane: 0x1e40af, accent: '#38bdf8', signTitle: 'PORT OF CAPE TOWN',   signSub: 'TABLE BAY TERMINAL · ZA',     aiShip: 'container', aiName: 'CAPE HORIZON',    aiLiv: 'navy',    trafficName: 'AGULHAS STAR',  hasPalms: false, hasWind: false },
  mumbai:     { terminalType: 'bulk_grain',     crane: 0xc2410c, accent: '#f97316', signTitle: 'MUMBAI · JNPT PORT',  signSub: 'ARABIAN SEA TERMINAL · IN',   aiShip: 'feeder',    aiName: 'DECCAN EXPRESS',  aiLiv: 'amber',   trafficName: 'KONKAN CARGO',  hasPalms: true,  hasWind: false },
  singapore:  { terminalType: 'container_mega', crane: 0xb91c1c, accent: '#ef4444', signTitle: 'PSA SINGAPORE',       signSub: 'TUAS & MARINA MEGA-HUB',      aiShip: 'container', aiName: 'PSA TITAN',       aiLiv: 'crimson', trafficName: 'MALACCA LINE',  hasPalms: true,  hasWind: false },
  shanghai:   { terminalType: 'container_mega', crane: 0xb91c1c, accent: '#ef4444', signTitle: 'PORT OF SHANGHAI',    signSub: 'YANGSHAN DEEP-WATER HUB',     aiShip: 'container', aiName: 'COSCO PACIFIC',   aiLiv: 'navy',    trafficName: 'YANGTZE LINE',  hasPalms: false, hasWind: false },
  hongkong:   { terminalType: 'container_mega', crane: 0xb91c1c, accent: '#f43f5e', signTitle: 'HONG KONG · KWAI TSING',signSub: 'VICTORIA HARBOUR TERMINAL', aiShip: 'container', aiName: 'ORIENT STAR',     aiLiv: 'crimson', trafficName: 'PEARL FEEDER',  hasPalms: false, hasWind: false },
  tokyo:      { terminalType: 'oil_lng',        crane: 0xdc2626, accent: '#ef4444', signTitle: 'PORT OF TOKYO',       signSub: 'TOKYO BAY LNG TERMINAL',      aiShip: 'lng',       aiName: 'NIPPON LNG',      aiLiv: 'white',   trafficName: 'SAKURA MARU',   hasPalms: false, hasWind: false },
  sydney:     { terminalType: 'ferry_cruise',   crane: 0x0284c7, accent: '#38bdf8', signTitle: 'SYDNEY HARBOUR',      signSub: 'OVERSEAS PASSENGER TERMINAL', aiShip: 'ferry',     aiName: 'TASMAN SPIRIT',   aiLiv: 'white',   trafficName: 'MANLY FERRY',   hasPalms: false, hasWind: false },
  newyork:    { terminalType: 'container_mega', crane: 0x1e3a8a, accent: '#38bdf8', signTitle: 'PORT OF NY & NJ',     signSub: 'PORT NEWARK · ELIZABETH',     aiShip: 'container', aiName: 'HUDSON EXPRESS',  aiLiv: 'navy',    trafficName: 'LIBERTY LINE',  hasPalms: false, hasWind: false },
  miami:      { terminalType: 'ferry_cruise',   crane: 0x0284c7, accent: '#22d3ee', signTitle: 'PORTMIAMI',           signSub: 'CRUISE CAPITAL OF THE WORLD', aiShip: 'ferry',     aiName: 'CARIBBEAN SUN',   aiLiv: 'white',   trafficName: 'BISCAYNE STAR', hasPalms: true,  hasWind: false },
  losangeles: { terminalType: 'container_mega', crane: 0x0369a1, accent: '#38bdf8', signTitle: 'PORT OF LOS ANGELES', signSub: 'SAN PEDRO BAY TERMINAL',      aiShip: 'container', aiName: 'PACIFIC GIANT',   aiLiv: 'navy',    trafficName: 'CALI FEEDER',   hasPalms: true,  hasWind: false },
  panama:     { terminalType: 'bulk_grain',     crane: 0xd97706, accent: '#fbbf24', signTitle: 'PANAMA · BALBOA',     signSub: 'CANAL PACIFIC LOCKS',         aiShip: 'bulker',    aiName: 'PANAMAX ONE',     aiLiv: 'amber',   trafficName: 'ISTHMUS BULK',  hasPalms: true,  hasWind: false },
};

// ============================================================================
// 6b. REAL-WORLD ICONIC 3D LANDMARKS FOR EVERY ONE OF THE 28 PORTS!
// Placed cleanly behind the North Quay & outer flanks so every harbor has its
// unmistakable real-world skyline & monuments without obstructing maneuvers!
// ============================================================================
function addArchBridge(parent, steelMat, pylonMat, x, y, z, span = 190, archH = 44) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  // Road deck
  addM(g, UNIT_BOX, steelMat, [0, archH * 0.42, 0], [span, 2.4, 7.0]);
  // Stone/concrete end pylons
  for (const sx of [-span * 0.42, span * 0.42]) {
    addM(g, UNIT_BOX, pylonMat, [sx, archH * 0.46, -4.0], [5.2, archH * 0.92, 4.2]);
    addM(g, UNIT_BOX, pylonMat, [sx, archH * 0.46,  4.0], [5.2, archH * 0.92, 4.2]);
  }
  // Parabolic steel arch ribs + vertical hangers
  const segs = 14;
  for (let i = 0; i < segs; i++) {
    const t0 = (i / segs) * 2 - 1;
    const t1 = ((i + 1) / segs) * 2 - 1;
    const x0 = t0 * span * 0.42, y0 = archH * (1 - t0 * t0 * 0.88) + 4;
    const x1 = t1 * span * 0.42, y1 = archH * (1 - t1 * t1 * 0.88) + 4;
    addBeamStrut(g, steelMat, [x0, y0, -3.2], [x1, y1, -3.2], 0.48);
    addBeamStrut(g, steelMat, [x0, y0,  3.2], [x1, y1,  3.2], 0.48);
    addBeamStrut(g, steelMat, [x0, y0, -3.2], [x0, y0,  3.2], 0.22);
    if (i % 2 === 1 && y0 > archH * 0.44) {
      addBeamStrut(g, steelMat, [x0, y0, 0], [x0, archH * 0.43, 0], 0.14);
    }
  }
  parent.add(g);
}

function addSkylineCluster(parent, skyMat, darkMat, coords) {
  for (const [bx, bz, w, h, d] of coords) {
    addM(parent, UNIT_BOX, skyMat, [bx, h * 0.5, bz], [w, h, d]);
    addM(parent, UNIT_BOX, darkMat, [bx, h + 0.5, bz], [w * 0.72, 1.0, d * 0.72], [0, 0, 0], false);
  }
}

function addPortLandmarks3D(g, id, qH, berthSign, oppSign, mats, rotors) {
  const { whiteMat, darkMetal, glowAmber, glowRed, trunkMat, frondMat } = mats;
  const stoneOchre = new THREE.MeshStandardMaterial({ color: 0xc9ab7e, roughness: 0.82 });
  const limestone = new THREE.MeshStandardMaterial({ color: 0xd8cdb6, roughness: 0.84 });
  const greenHill = new THREE.MeshStandardMaterial({ color: 0x3b6040, roughness: 0.92, flatShading: true });
  const aridHill = new THREE.MeshStandardMaterial({ color: 0xb69568, roughness: 0.92, flatShading: true });
  const rockGrey = new THREE.MeshStandardMaterial({ color: 0x676b70, roughness: 0.90, flatShading: true });
  const copperGreen = new THREE.MeshStandardMaterial({ color: 0x4ca88e, roughness: 0.48, metalness: 0.35 });
  const glassBlue = new THREE.MeshPhysicalMaterial({ color: 0x2c6896, roughness: 0.16, metalness: 0.65, clearcoat: 0.7 });
  const silverGlass = new THREE.MeshPhysicalMaterial({ color: 0x94b8d0, roughness: 0.18, metalness: 0.72, clearcoat: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.28, metalness: 0.82, emissive: new THREE.Color(0xb47208), emissiveIntensity: 0.35 });

  const skyTex = getSkyscraperTextures();
  const skyMat = new THREE.MeshStandardMaterial({
    map: skyTex.map, emissive: new THREE.Color(0xffd280), emissiveMap: skyTex.emissiveMap, emissiveIntensity: 0.72, roughness: 0.36, metalness: 0.45,
  });

  if (id === 'marseille') {
    // 1) Cathédrale La Major (striped green/white facade + 3 Byzantine copper domes!)
    const catTex = getCathedralStripedTextures();
    const catMat = new THREE.MeshStandardMaterial({ map: catTex, roughness: 0.68 });
    addM(g, UNIT_BOX, catMat, [-18, qH + 9.5, -82], [24, 19, 14]);
    addM(g, new THREE.SphereGeometry(5.6, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), copperGreen, [-18, qH + 19.5, -82]);
    addM(g, new THREE.SphereGeometry(3.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), copperGreen, [-27, qH + 18.0, -82]);
    addM(g, new THREE.SphereGeometry(3.5, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), copperGreen, [ -9, qH + 18.0, -82]);
    // 2) Tour CMA CGM (tall curved-silhouette blue glass tower behind La Joliette!)
    addM(g, UNIT_BOX, glassBlue, [-58, qH + 28, -94], [12, 56, 11]);
    addM(g, UNIT_BOX, silverGlass, [-58, qH + 56.5, -94], [10, 4, 9], [0, 0, 0.08]);
    addHalo(g, 0x38bdf8, [-58, qH + 59, -94], 6.0, 0.65);
    // 3) Fort Saint-Jean (ochre limestone square keep & ramparts on entrance flank!)
    addM(g, UNIT_BOX, stoneOchre, [68, 5.5, -36], [24, 11, 18]);
    addM(g, UNIT_BOX, stoneOchre, [64, 14.5, -32], [7.2, 16, 7.2]);
    // 4) Haussmann Arcades of La Joliette + Hilltop Notre-Dame de la Garde!
    const haussTex = getHaussmannArcadeTextures();
    const haussMat = new THREE.MeshStandardMaterial({ map: haussTex.map, emissive: new THREE.Color(0xffc970), emissiveMap: haussTex.emissiveMap, emissiveIntensity: 0.45, roughness: 0.72 });
    addM(g, UNIT_BOX, haussMat, [22, qH + 7.5, -80], [34, 15, 10]);
    const ndHill = new THREE.Mesh(new THREE.ConeGeometry(44, 34, 10), limestone);
    ndHill.position.set(42, 16, -126);
    g.add(ndHill);
    addM(g, UNIT_BOX, stoneOchre, [42, 34.5, -126], [10, 7, 14]);
    addM(g, UNIT_BOX, stoneOchre, [42, 42.5, -122], [3.6, 11, 3.6]);
    addM(g, UNIT_CYL, goldMat, [42, 49.5, -122], [0.9, 3.4, 0.9], [0, 0, 0], false);
    addHalo(g, 0xffd36e, [42, 50.5, -122], 10.0, 0.85);
  } else if (id === 'alger') {
    // 1) Djamaâ El Djazaïr (Grande Mosquée d'Alger — monumental 66m illuminated minaret + white dome!)
    const minTex = getMinaretTextures();
    const minMat = new THREE.MeshStandardMaterial({ map: minTex.map, emissive: new THREE.Color(0xffdc88), emissiveMap: minTex.emissiveMap, emissiveIntensity: 0.55, roughness: 0.58 });
    addM(g, UNIT_BOX, minMat, [46, qH + 31, -92], [8.5, 62, 8.5]);
    addM(g, UNIT_BOX, glassBlue, [46, qH + 63.5, -92], [7.2, 4.2, 7.2]);
    addM(g, new THREE.ConeGeometry(3.2, 6.5, 8), goldMat, [46, qH + 69, -92]);
    addHalo(g, 0x34d399, [46, qH + 65, -92], 12.0, 0.82);
    addM(g, UNIT_BOX, whiteMat, [26, qH + 8.5, -92], [28, 17, 20]);
    addM(g, new THREE.SphereGeometry(9.2, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), whiteMat, [26, qH + 17.0, -92]);
    // 2) La Casbah d'Alger — iconic tiered white Mediterranean terraces climbing the hill!
    const casTex = getCasbahTextures();
    const casMat = new THREE.MeshStandardMaterial({ map: casTex.map, emissive: new THREE.Color(0xffcf78), emissiveMap: casTex.emissiveMap, emissiveIntensity: 0.50, roughness: 0.72 });
    addM(g, UNIT_BOX, casMat, [-24, qH + 6.5, -78], [46, 13, 12]);
    addM(g, UNIT_BOX, casMat, [-28, qH + 15.5, -92], [54, 15, 14]);
    addM(g, UNIT_BOX, casMat, [-32, qH + 25.0, -108], [60, 16, 14]);
    // Palm boulevard along North Quay
    for (let px = -30; px <= 20; px += 12) addPalmTree(g, trunkMat, frondMat, px, qH, -60, 1.05);
  } else if (id === 'newyork') {
    // 1) Statue of Liberty in 3D on Liberty Island off the harbor flank!
    const sol = new THREE.Group();
    sol.position.set(76, 0, -18);
    addM(sol, new THREE.CylinderGeometry(11, 13.5, 4.5, 10), rockGrey, [0, 2.2, 0]);
    addM(sol, UNIT_BOX, limestone, [0, 9.5, 0], [8.5, 10.5, 8.5]);
    addM(sol, new THREE.CylinderGeometry(2.3, 3.6, 14.5, 12), copperGreen, [0, 21.8, 0]);
    addM(sol, UNIT_SPH, copperGreen, [0, 30.2, 0], [1.8, 2.1, 1.8]);
    // Raised torch arm + glowing golden flame!
    addBeamStrut(sol, copperGreen, [1.8, 27.5, 0], [3.6, 36.5, 0], 0.55);
    addM(sol, UNIT_SPH, goldMat, [3.6, 37.8, 0], [1.0, 1.6, 1.0], [0, 0, 0], false);
    addHalo(sol, 0xffd166, [3.6, 38.2, 0], 11.0, 0.92);
    g.add(sol);
    // 2) Verrazzano Suspension Bridge + Manhattan Skyline (One WTC!)
    addSuspensionBridge(g, silverGlass, darkMetal, -12, 0, -105, 220, 56, 0.06);
    addSkylineCluster(g, skyMat, darkMetal, [
      [-62, -122, 14, 52, 12], [-42, -126, 15, 68, 14], [-18, -128, 16, 86, 15],
      [10, -124, 14, 62, 13], [34, -120, 15, 50, 12],
    ]);
    // One WTC Spire
    addM(g, UNIT_CYL, silverGlass, [-18, 96, -128], [0.45, 20, 0.45], [0, 0, 0], false);
    addHalo(g, 0xfff8dc, [-18, 106, -128], 7.0, 0.9);
  } else if (id === 'sydney') {
    // 1) Iconic Sydney Opera House (overlapping soaring white concrete sail shells!)
    const op = new THREE.Group();
    op.position.set(-48, 0, -82);
    addM(op, UNIT_BOX, limestone, [0, 2.8, 0], [36, 5.6, 20]);
    for (const [sx, sh, sr, rotZ] of [[-11, 17, 6.8, 0.24], [-4, 21, 7.8, 0.18], [4, 19, 7.4, 0.22], [11, 14, 5.8, 0.26]]) {
      const sail = new THREE.Mesh(new THREE.ConeGeometry(sr, sh, 6), whiteMat);
      sail.position.set(sx, 5.6 + sh * 0.46, 0);
      sail.scale.set(0.72, 1.0, 1.35);
      sail.rotation.z = rotZ;
      sail.castShadow = true;
      op.add(sail);
    }
    g.add(op);
    // 2) Sydney Harbour Bridge (giant steel parabolic arch!)
    addArchBridge(g, new THREE.MeshStandardMaterial({ color: 0x525c68, roughness: 0.55, metalness: 0.55 }), limestone, 22, 0, -106, 210, 48);
  } else if (id === 'dubai') {
    // Burj Khalifa (dramatic stepped megatall silver-glass needle!) + Marina skyline + palms
    const bk = new THREE.Group();
    bk.position.set(8, 0, -118);
    addM(bk, new THREE.CylinderGeometry(7.2, 10.5, 28, 6), silverGlass, [0, 14, 0]);
    addM(bk, new THREE.CylinderGeometry(5.0, 7.2, 28, 6), silverGlass, [0, 42, 0]);
    addM(bk, new THREE.CylinderGeometry(3.0, 5.0, 26, 6), silverGlass, [0, 69, 0]);
    addM(bk, new THREE.CylinderGeometry(1.2, 3.0, 22, 6), silverGlass, [0, 93, 0]);
    addM(bk, UNIT_CYL, whiteMat, [0, 112, 0], [0.42, 18, 0.42], [0, 0, 0], false);
    addHalo(bk, 0xff2824, [0, 121, 0], 8.0, 0.92);
    g.add(bk);
    addSkylineCluster(g, skyMat, darkMetal, [[-48, -112, 14, 54, 12], [-24, -115, 13, 66, 12], [38, -114, 14, 62, 13], [64, -110, 13, 46, 12]]);
    for (let px = -32; px <= 32; px += 16) addPalmTree(g, trunkMat, frondMat, px, qH, -61, 1.0);
  } else if (id === 'singapore') {
    // Iconic Marina Bay Sands (3 angled towers + giant curved SkyPark ship deck!)
    const mbs = new THREE.Group();
    mbs.position.set(-14, 0, -108);
    for (const tx of [-22, 0, 22]) {
      addM(mbs, UNIT_BOX, skyMat, [tx, 28, 0], [9.5, 56, 10], [0, 0, 0.08]);
    }
    // Iconic SkyPark boat cantilevered across all 3 towers!
    addM(mbs, UNIT_BOX, silverGlass, [4, 57.5, 0], [66, 3.6, 12.5]);
    addM(mbs, UNIT_BOX, goldMat, [4, 59.5, 0], [64, 0.8, 10.5], [0, 0, 0], false);
    addHalo(mbs, 0xffd27a, [4, 59.5, 6], 14.0, 0.72);
    g.add(mbs);
    addSkylineCluster(g, skyMat, darkMetal, [[48, -116, 14, 60, 12], [68, -112, 13, 48, 12]]);
  } else if (id === 'tokyo') {
    // Rainbow Bridge + Red-and-White Tokyo Tower!
    addSuspensionBridge(g, whiteMat, silverGlass, -10, 0, -104, 210, 50, -0.05);
    const tt = new THREE.Group();
    tt.position.set(52, 0, -118);
    const redTowerMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.35 });
    addM(tt, new THREE.ConeGeometry(10.5, 38, 4), redTowerMat, [0, 19, 0], [1, 1, 1], [0, Math.PI * 0.25, 0]);
    addM(tt, UNIT_BOX, whiteMat, [0, 38, 0], [6.5, 3.4, 6.5]);
    addM(tt, new THREE.ConeGeometry(4.8, 34, 4), redTowerMat, [0, 56, 0], [1, 1, 1], [0, Math.PI * 0.25, 0]);
    addM(tt, UNIT_CYL, whiteMat, [0, 77, 0], [0.45, 12, 0.45], [0, 0, 0], false);
    addHalo(tt, 0xff5a26, [0, 73, 0], 10.0, 0.9);
    g.add(tt);
  } else if (id === 'lehavre') {
    // Pont de Normandie + Offshore Wind Turbines!
    addSuspensionBridge(g, whiteMat, silverGlass, 10, 0, -108, 235, 62, 0.04);
    addWindTurbine(g, whiteMat, rotors, -92, 0, -24);
    addWindTurbine(g, whiteMat, rotors, -118, 0, -48);
  } else if (id === 'rotterdam') {
    // Erasmus Bridge (iconic asymmetrical tilted white harp pylon!) + Wind Turbines!
    const eb = new THREE.Group();
    eb.position.set(6, 0, -104);
    addM(eb, UNIT_BOX, silverGlass, [0, 18, 0], [210, 2.2, 6.8]);
    // Iconic bent asymmetrical white swan pylon
    addBeamStrut(eb, whiteMat, [-24, 0, -3], [-6, 62, 0], 1.6);
    addBeamStrut(eb, whiteMat, [-24, 0,  3], [-6, 62, 0], 1.6);
    for (let s = 1; s <= 7; s++) {
      addBeamStrut(eb, silverGlass, [-6, 61 - s * 2.5, 0], [-6 + s * 14, 19, 0], 0.14);
      addBeamStrut(eb, silverGlass, [-6, 58 - s * 2.0, 0], [-6 - s * 10, 19, 0], 0.14);
    }
    g.add(eb);
    addWindTurbine(g, whiteMat, rotors, -94, 0, -24);
    addWindTurbine(g, whiteMat, rotors, -118, 0, -48);
  } else if (id === 'hamburg') {
    // Elbphilharmonie (red brick base + glistening wave-crested glass crown!) + Speicherstadt!
    const brTex = getBrickWarehouseTextures();
    const brMat = new THREE.MeshStandardMaterial({ map: brTex.map, emissive: new THREE.Color(0xffc970), emissiveMap: brTex.emissiveMap, emissiveIntensity: 0.45, roughness: 0.78 });
    addM(g, UNIT_BOX, brMat, [-28, qH + 9, -86], [28, 18, 16]);
    addM(g, UNIT_BOX, glassBlue, [-28, qH + 25, -86], [28.4, 15, 16.4]);
    // Wave-crested white roof peaks of Elbphilharmonie
    for (const wx of [-38, -28, -18]) {
      addM(g, new THREE.ConeGeometry(5.6, 5.5, 4), whiteMat, [wx, qH + 34.5, -86], [1.1, 1, 1.3]);
    }
    addM(g, UNIT_BOX, brMat, [26, qH + 8, -84], [42, 16, 12]);
  } else if (id === 'barcelona') {
    // Iconic W Barcelona Silver Sail Hotel + Montjuïc Hill + Palms!
    const wb = new THREE.Group();
    wb.position.set(-66, 0, -32);
    addM(wb, UNIT_BOX, silverGlass, [0, 22, 0], [18, 44, 6.5], [0, 0.25, 0]);
    addM(wb, new THREE.CylinderGeometry(8.5, 9.2, 44, 12, 1, false, 0, Math.PI), glassBlue, [0, 22, 0], [1.1, 1, 0.45], [0, 0.25, 0]);
    addHalo(wb, 0x38bdf8, [0, 45, 0], 7.0, 0.75);
    g.add(wb);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(55, 34, 10), greenHill);
    hill.position.set(44, 16, -124);
    g.add(hill);
    addM(g, UNIT_BOX, stoneOchre, [44, 34, -124], [14, 5, 14]);
  } else if (id === 'genoa') {
    // Colorful Ligurian Hillside Terraces rising behind Porto di Genova!
    const colors = [0xd97745, 0xe8b954, 0xc75c4a, 0xe6d2a8];
    for (let i = 0; i < 6; i++) {
      const lm = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.76 });
      addM(g, UNIT_BOX, lm, [-50 + i * 20, qH + 7 + (i % 3) * 4, -84 - (i % 2) * 14], [16, 14 + (i % 3) * 6, 11]);
    }
    const hill = new THREE.Mesh(new THREE.ConeGeometry(62, 36, 10), greenHill);
    hill.position.set(0, 16, -132);
    g.add(hill);
  } else if (id === 'piraeus') {
    // Sunlit Aegean Whitewashed Town + Cobalt Blue Domes!
    const blueDome = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.42 });
    for (let i = 0; i < 6; i++) {
      const bx = -48 + i * 19;
      addM(g, UNIT_BOX, whiteMat, [bx, qH + 6 + (i % 2) * 5, -84 - (i % 2) * 10], [15, 12 + (i % 2) * 6, 11]);
      if (i % 2 === 1) addM(g, new THREE.SphereGeometry(3.8, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), blueDome, [bx, qH + 17, -94]);
    }
  } else if (id === 'gibraltar') {
    // THE ROCK OF GIBRALTAR — colossal unmistakable 95m stepped limestone monolith!
    const rock = new THREE.Group();
    rock.position.set(16, 0, -124);
    const m1 = new THREE.Mesh(new THREE.DodecahedronGeometry(68, 1), rockGrey);
    m1.scale.set(1.45, 1.32, 0.78);
    m1.position.set(0, 38, 0);
    rock.add(m1);
    const m2 = new THREE.Mesh(new THREE.DodecahedronGeometry(46, 1), limestone);
    m2.scale.set(1.2, 1.15, 0.72);
    m2.position.set(-46, 26, 8);
    rock.add(m2);
    g.add(rock);
  } else if (id === 'capetown') {
    // TABLE MOUNTAIN — unmistakable iconic flat-topped sandstone plateau!
    const tm = new THREE.Group();
    tm.position.set(0, 0, -135);
    addM(tm, new THREE.CylinderGeometry(64, 88, 56, 8), new THREE.MeshStandardMaterial({ color: 0x6f6860, roughness: 0.90, flatShading: true }), [0, 28, 0], [1.45, 1, 0.58]);
    // Devil's Peak & Lion's Head flanking summits
    addM(tm, new THREE.ConeGeometry(34, 48, 7), greenHill, [-92, 24, 10]);
    addM(tm, new THREE.ConeGeometry(28, 42, 7), greenHill, [ 94, 21, 14]);
    g.add(tm);
  } else if (id === 'shanghai') {
    // Oriental Pearl Tower (unmistakable twin glowing pink spheres + tripod!) + Pudong!
    const pt = new THREE.Group();
    pt.position.set(-16, 0, -116);
    const pinkPearl = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: new THREE.Color(0xe11d48), emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.45 });
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      addBeamStrut(pt, silverGlass, [Math.cos(a) * 14, 0, Math.sin(a) * 14], [Math.cos(a) * 3, 28, Math.sin(a) * 3], 1.1);
    }
    addM(pt, UNIT_CYL, silverGlass, [0, 42, 0], [2.4, 72, 2.4]);
    addM(pt, UNIT_SPH, pinkPearl, [0, 28, 0], [7.8, 7.8, 7.8]);
    addM(pt, UNIT_SPH, pinkPearl, [0, 62, 0], [5.8, 5.8, 5.8]);
    addM(pt, UNIT_CYL, whiteMat, [0, 86, 0], [0.5, 22, 0.5], [0, 0, 0], false);
    addHalo(pt, 0xf43f5e, [0, 62, 0], 14.0, 0.8);
    g.add(pt);
    addSkylineCluster(g, skyMat, darkMetal, [[32, -120, 15, 72, 14], [58, -116, 14, 58, 12], [-56, -118, 14, 54, 12]]);
  } else if (id === 'hongkong') {
    // Victoria Peak + dense neon Hong Kong skyscrapers (Bank of China + IFC)!
    const peak = new THREE.Mesh(new THREE.ConeGeometry(88, 58, 10), greenHill);
    peak.position.set(10, 28, -148);
    g.add(peak);
    addSkylineCluster(g, skyMat, darkMetal, [
      [-62, -114, 13, 62, 12], [-38, -118, 14, 78, 13], [-12, -116, 15, 86, 14],
      [16, -118, 14, 74, 13], [44, -114, 13, 58, 12], [68, -112, 13, 46, 12],
    ]);
  } else if (id === 'miami') {
    // Art Deco Pastel-White Illuminated Ocean Drive Towers + Palm Boulevard!
    const decoMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, emissive: new THREE.Color(0x38bdf8), emissiveIntensity: 0.25, roughness: 0.35 });
    for (const [bx, h] of [[-54, 42], [-28, 54], [2, 62], [32, 48], [58, 38]]) {
      addM(g, UNIT_BOX, decoMat, [bx, h * 0.5, -108], [14, h, 11]);
      addHalo(g, 0x22d3ee, [bx, h + 1, -102], 7.5, 0.72);
    }
    for (let px = -34; px <= 34; px += 14) addPalmTree(g, trunkMat, frondMat, px, qH, -60, 1.05);
  } else if (id === 'losangeles') {
    // Iconic Emerald-Green Vincent Thomas Suspension Bridge + California Hills!
    addSuspensionBridge(g, new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.5 }), darkMetal, 0, 0, -108, 225, 52, 0.03);
    const hill = new THREE.Mesh(new THREE.ConeGeometry(72, 34, 9), aridHill);
    hill.position.set(-64, 16, -138);
    g.add(hill);
  } else if (id === 'panama') {
    // Bridge of the Americas Steel Arch + Lush Emerald Tropical Hills!
    addArchBridge(g, silverGlass, limestone, 0, 0, -108, 210, 44);
    for (const [hx, hz, hr] of [[-74, -124, 52], [72, -120, 48]]) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(hr, 38, 9), greenHill);
      h.position.set(hx, 18, hz);
      g.add(h);
    }
  } else if (id === 'mumbai') {
    // Iconic Gateway of India Basalt Waterfront Arch + Colaba Skyline!
    const gw = new THREE.Group();
    gw.position.set(-34, qH, -76);
    addM(gw, UNIT_BOX, stoneOchre, [-7, 9, 0], [5.5, 18, 6]);
    addM(gw, UNIT_BOX, stoneOchre, [ 7, 9, 0], [5.5, 18, 6]);
    addM(gw, UNIT_BOX, stoneOchre, [0, 16.5, 0], [20, 5.5, 6.2]);
    addM(gw, new THREE.SphereGeometry(3.2, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), stoneOchre, [0, 19.5, 0]);
    g.add(gw);
    addSkylineCluster(g, skyMat, darkMetal, [[18, -112, 15, 54, 12], [46, -114, 14, 62, 12]]);
  } else if (id === 'suez') {
    // Mubarak Peace Cable Bridge + Golden Sinai Desert Dunes + Minaret!
    addSuspensionBridge(g, limestone, silverGlass, 0, 0, -110, 220, 58, 0);
    const dune = new THREE.Mesh(new THREE.ConeGeometry(78, 26, 9), aridHill);
    dune.position.set(66, 12, -128);
    g.add(dune);
    const minTex = getMinaretTextures();
    const minMat = new THREE.MeshStandardMaterial({ map: minTex.map, roughness: 0.65 });
    addM(g, UNIT_BOX, minMat, [-58, qH + 22, -88], [6.5, 44, 6.5]);
    addM(g, new THREE.ConeGeometry(3.0, 6.5, 8), goldMat, [-58, qH + 47, -88]);
  } else if (id === 'jeddah') {
    // Jeddah Light (world's tallest futuristic white needle lighthouse!) + Desert Skyline!
    addM(g, new THREE.CylinderGeometry(2.4, 5.8, 72, 16), whiteMat, [-52, 36, -98]);
    addM(g, new THREE.CylinderGeometry(6.8, 5.2, 4.5, 16), glassBlue, [-52, 62, -98]);
    addHalo(g, 0x34d399, [-52, 74, -98], 11.0, 0.9);
    addSkylineCluster(g, skyMat, darkMetal, [[16, -116, 14, 52, 12], [44, -114, 14, 46, 12]]);
  } else if (id === 'tangier') {
    // Rif Mountains + Moroccan Square Minaret + Palms!
    const rif = new THREE.Mesh(new THREE.ConeGeometry(76, 38, 10), greenHill);
    rif.position.set(-46, 18, -134);
    g.add(rif);
    const minTex = getMinaretTextures();
    const minMat = new THREE.MeshStandardMaterial({ map: minTex.map, roughness: 0.68 });
    addM(g, UNIT_BOX, minMat, [48, qH + 19, -86], [6.2, 38, 6.2]);
    addM(g, UNIT_SPH, goldMat, [48, qH + 40, -86], [1.4, 2.2, 1.4], [0, 0, 0], false);
    for (let px = -30; px <= 24; px += 18) addPalmTree(g, trunkMat, frondMat, px, qH, -60, 0.98);
  } else if (id === 'brest') {
    // Breton Granite Coastal Cliffs + Château de Brest Stone Bastion Ramparts!
    addM(g, UNIT_BOX, rockGrey, [46, qH + 6.5, -82], [36, 13, 18]);
    addM(g, new THREE.CylinderGeometry(5.5, 6.2, 16, 12), rockGrey, [28, qH + 8, -74]);
    addM(g, new THREE.CylinderGeometry(5.5, 6.2, 16, 12), rockGrey, [62, qH + 8, -74]);
    const cliff = new THREE.Mesh(new THREE.ConeGeometry(68, 32, 9), rockGrey);
    cliff.position.set(-56, 15, -124);
    g.add(cliff);
  } else {
    // Santos, Dakar, Abidjan — Lush Tropical Hills / Coastal Skyline + Palms!
    const hillMat = id === 'dakar' ? aridHill : greenHill;
    for (const [hx, hz, hr, hh] of [[-58, -126, 62, 34], [52, -130, 56, 30]]) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 9), hillMat);
      h.position.set(hx, hh * 0.48, hz);
      g.add(h);
    }
    if (id === 'abidjan') {
      addSkylineCluster(g, skyMat, darkMetal, [[-12, -116, 14, 48, 12], [16, -118, 13, 42, 12]]);
    }
    for (let px = -32; px <= 32; px += 16) addPalmTree(g, trunkMat, frondMat, px, qH, -60, 1.0);
  }
}

export function createHarbor3D(portId, hx, hz) {
  const id = portId || 'marseille';
  const layout = getPortLayoutConfig(id);
  const isEast = layout.berthSide === 'east';
  const berthSign = isEast ? 1 : -1;
  const oppSign = -berthSign;
  const photoKey = PORT_PHOTO_MAP[id] || 'marseille';
  const cfg = PORT_PROFILES[id] || PORT_PROFILES.marseille;

  const g = new THREE.Group();
  g.position.set(hx, 0, hz);
  const rotors = [];
  const gulls = [];
  const craneTrolleys = [];
  const quayTrucks = [];
  const harborRadars = [];

  // 1) PHOTOREALISTIC CURVED HARBOR PANORAMA BACKDROP!
  const panoMesh = createPortPanoramaBackdrop(photoKey);
  g.add(panoMesh);

  // 2) REALISTIC WEATHERED CONCRETE QUAY WALLS, ASPHALT APRON & FENDERS
  const quayTex = getConcreteQuayTextures();
  const quayMat = new THREE.MeshStandardMaterial({
    map: quayTex.map, bumpMap: quayTex.bumpMap, bumpScale: 0.14, roughness: 0.88, metalness: 0.05,
  });
  const asphaltTex = getAsphaltPortTextures();
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex, roughness: 0.90, metalness: 0.04,
  });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1d2530, roughness: 0.45, metalness: 0.72 });
  const silverMetal = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.34, metalness: 0.72 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x12161c, roughness: 0.94, metalness: 0.05 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.35 });
  const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xd9a01e, roughness: 0.72 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.56, metalness: 0.1 });
  const craneMat = new THREE.MeshStandardMaterial({ color: cfg.crane, roughness: 0.44, metalness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(cfg.accent), roughness: 0.4, metalness: 0.3 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2d6a38, roughness: 0.78 });
  const glowAmber = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  const glowWhite = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
  const glowRed = new THREE.MeshBasicMaterial({ color: 0xff3028 });
  const glowGreen = new THREE.MeshBasicMaterial({ color: 0x22ff78 });

  const qH = 3.2;
  // West, North, East Concrete Quay Walls + Asphalt Aprons
  addM(g, UNIT_BOX, quayMat, [-46, qH * 0.5 - 0.5, -6], [16, qH + 1.0, 98]);
  addM(g, UNIT_BOX, asphaltMat, [-46, qH + 0.04, -6], [15.4, 0.08, 97.2], [0, 0, 0], false);
  addM(g, UNIT_BOX, quayMat, [0, qH * 0.5 - 0.5, -58], [108, qH + 1.0, 14]);
  addM(g, UNIT_BOX, asphaltMat, [0, qH + 0.04, -58], [107.2, 0.08, 13.4], [0, 0, 0], false);
  addM(g, UNIT_BOX, quayMat, [46, qH * 0.5 - 0.5, -6], [16, qH + 1.0, 98]);
  addM(g, UNIT_BOX, asphaltMat, [46, qH + 0.04, -6], [15.4, 0.08, 97.2], [0, 0, 0], false);

  // Dynamic Breakwaters, Inner Dogleg Moles, S-Chicane Finger Piers & Narrow Lock Throat Walls!
  const ripRapMat = new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.94, flatShading: true });
  const rockGeo = new THREE.DodecahedronGeometry(1.75, 0);
  for (const st of layout.extraStructures) {
    const cx = (st.minX + st.maxX) * 0.5;
    const cz = (st.minZ + st.maxZ) * 0.5;
    const sx = st.maxX - st.minX;
    const sz = st.maxZ - st.minZ;
    addM(g, UNIT_BOX, quayMat, [cx, qH * 0.5 - 0.5, cz], [sx, qH + 1.0, sz]);
    addM(g, UNIT_BOX, asphaltMat, [cx, qH + 0.04, cz], [Math.max(1, sx - 0.6), 0.08, Math.max(1, sz - 0.6)], [0, 0, 0], false);

    if (st.kind === 'breakwater') {
      // Natural granite armor-stone rip-rap along the outer seaward breakwater edge!
      const rocksN = Math.max(4, Math.round(sx / 3.2));
      for (let i = 0; i < rocksN; i++) {
        const rx = st.minX + 1.6 + (i / Math.max(1, rocksN - 1)) * Math.max(1, sx - 3.2);
        const rz = st.maxZ + 0.85 + (i % 2) * 0.7;
        const rk = new THREE.Mesh(rockGeo, ripRapMat);
        rk.position.set(rx, 0.85 + (i % 3) * 0.25, rz);
        rk.scale.set(1.15 + (i % 3) * 0.2, 0.72 + (i % 2) * 0.2, 1.1);
        rk.rotation.set(i * 0.7, i * 1.1, i * 0.4);
        rk.castShadow = true;
        rk.receiveShadow = true;
        g.add(rk);
      }
    } else if (st.kind === 'mole') {
      // Inner Dogleg Mole / Chicane Finger Pier: rubber fenders, bollards, yellow hazard curb & glowing nose beacon!
      addM(g, UNIT_BOX, safetyYellowMat, [cx, qH + 0.09, st.minZ + 0.35], [sx - 0.4, 0.06, 0.42], [0, 0, 0], false);
      addM(g, UNIT_BOX, safetyYellowMat, [cx, qH + 0.09, st.maxZ - 0.35], [sx - 0.4, 0.06, 0.42], [0, 0, 0], false);
      for (let mx = st.minX + 3.5; mx <= st.maxX - 3.5; mx += 7.5) {
        addM(g, UNIT_BOX, rubberMat, [mx, 1.55, st.minZ - 0.35], [1.4, 2.0, 0.7]);
        addM(g, UNIT_BOX, rubberMat, [mx, 1.55, st.maxZ + 0.35], [1.4, 2.0, 0.7]);
        addM(g, UNIT_CYL, bollardMat, [mx, qH + 0.45, cz], [0.28, 0.82, 0.28]);
      }
      // Flashing amber/white hazard beacon right on the jutting tip of the mole!
      const tipX = Math.abs(st.minX) < Math.abs(st.maxX) ? (st.minX + 1.2) : (st.maxX - 1.2);
      addM(g, UNIT_CYL, whiteMat, [tipX, qH + 1.8, cz], [0.22, 3.6, 0.22]);
      addM(g, UNIT_SPH, glowAmber, [tipX, qH + 3.85, cz], [0.34, 0.34, 0.34], [0, 0, 0], false);
      addHalo(g, 0xffbe3d, [tipX, qH + 3.85, cz], 5.6, 0.90);
    } else if (st.kind === 'lock') {
      // Extended Narrow Stone Lock / Canal Throat Wall: tight rubber fenders, yellow hazard curbs & lock control hut!
      const innerFaceX = cx < 0 ? st.maxX : st.minX;
      const inwardSign = cx < 0 ? 1 : -1;
      addM(g, UNIT_BOX, safetyYellowMat, [innerFaceX - inwardSign * 0.45, qH + 0.10, cz], [0.55, 0.06, sz - 0.6], [0, 0, 0], false);
      for (let lz = st.minZ + 3; lz <= st.maxZ - 3; lz += 5.5) {
        addM(g, UNIT_BOX, rubberMat, [innerFaceX + inwardSign * 0.32, 1.55, lz], [0.65, 2.2, 1.35]);
        addM(g, UNIT_CYL, bollardMat, [innerFaceX - inwardSign * 1.4, qH + 0.42, lz], [0.28, 0.82, 0.28]);
      }
      if (cx > 0) {
        // Lockmaster control house overlooking the narrow lock throat!
        addM(g, UNIT_BOX, whiteMat, [cx + 0.8, qH + 2.2, cz], [4.2, 4.4, 7.2]);
        addM(g, UNIT_BOX, darkMetal, [cx + 0.8, qH + 4.6, cz], [4.8, 0.45, 7.8]);
        addM(g, UNIT_BOX, glowAmber, [cx - 1.35, qH + 2.8, cz], [0.08, 1.2, 5.2], [0, 0, 0], false);
      }
    }
  }

  // Crisp Yellow Safety Curb Line along the Active Berth Quay
  const berthEdgeX = berthSign * 38.4;
  addM(g, UNIT_BOX, safetyYellowMat, [berthEdgeX, qH + 0.09, -6], [0.45, 0.05, 86], [0, 0, 0], false);

  // Glowing Quay-Wall LED Berthing Approach Display Board (aligned to true deep berth Z!)
  const boardGroup = new THREE.Group();
  boardGroup.position.set(berthSign * 40.4, qH, layout.berthZLocal);
  addM(boardGroup, UNIT_CYL, darkMetal, [0, 2.2, -2.6], [0.16, 4.4, 0.16]);
  addM(boardGroup, UNIT_CYL, darkMetal, [0, 2.2,  2.6], [0.16, 4.4, 0.16]);
  addM(boardGroup, UNIT_BOX, darkMetal, [0, 4.4, 0], [0.55, 2.4, 6.4]);
  const berthLedMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  addM(boardGroup, UNIT_BOX, berthLedMat, [-berthSign * 0.30, 4.4, 0], [0.06, 1.7, 5.6], [0, 0, 0], false);
  const boardHalo = addHalo(boardGroup, 0x10b981, [-berthSign * 0.5, 4.4, 0], 6.5, 0.45);
  addM(boardGroup, UNIT_SPH, berthLedMat, [0, 5.85, -2.4], [0.18, 0.18, 0.18], [0, 0, 0], false);
  addM(boardGroup, UNIT_SPH, berthLedMat, [0, 5.85,  2.4], [0.18, 0.18, 0.18], [0, 0, 0], false);
  g.add(boardGroup);

  // Black Rubber Marine Fenders + Yellow Mooring Bollards + Safety Ladders & Lifebuoys!
  for (let z = -44; z <= 32; z += 9.5) {
    for (const s of [-1, 1]) {
      addM(g, UNIT_BOX, rubberMat, [s * 37.65, 1.55, z], [0.75, 2.2, 1.55]);
      addM(g, UNIT_CYL, bollardMat, [s * 39.2, qH + 0.42, z], [0.30, 0.82, 0.30]);
      addM(g, UNIT_CYL, bollardMat, [s * 39.2, qH + 0.82, z], [0.42, 0.14, 0.42]);
    }
  }
  for (let x = -30; x <= 30; x += 12) {
    addM(g, UNIT_BOX, rubberMat, [x, 1.55, -50.65], [1.6, 2.2, 0.75]);
    addM(g, UNIT_CYL, bollardMat, [x, qH + 0.42, -52.2], [0.30, 0.82, 0.30]);
  }
  addQuaySafetyDetails(g, darkMetal, qH);

  // Authentic Painted Masonry Pierhead Entrance Light Towers (Port Red / Starboard Green at exact mouth!)
  const pierRedMat = new THREE.MeshStandardMaterial({ color: 0xc22b26, roughness: 0.48 });
  const pierGreenMat = new THREE.MeshStandardMaterial({ color: 0x16804a, roughness: 0.48 });
  for (const [px, topMat, glowMat, haloHex] of [
    [layout.pierLeftX,  pierRedMat,   glowRed,   0xff2824],
    [layout.pierRightX, pierGreenMat, glowGreen, 0x22ff78],
  ]) {
    addM(g, new THREE.CylinderGeometry(1.15, 1.45, 2.4, 8), whiteMat, [px, qH + 1.2, layout.pierZ]);
    addM(g, new THREE.CylinderGeometry(0.95, 1.12, 2.6, 8), topMat, [px, qH + 3.7, layout.pierZ]);
    addM(g, new THREE.CylinderGeometry(1.22, 1.22, 0.24, 8), whiteMat, [px, qH + 5.1, layout.pierZ]);
    addM(g, new THREE.CylinderGeometry(0.62, 0.62, 1.1, 8), glowMat, [px, qH + 5.75, layout.pierZ], [1, 1, 1], [0, 0, 0], false);
    addM(g, new THREE.ConeGeometry(0.85, 0.85, 8), topMat, [px, qH + 6.65, layout.pierZ]);
    addHalo(g, haloHex, [px, qH + 5.75, layout.pierZ], 6.4, 0.88);
  }

  // Sleek Warm Sodium Quay Street Lamps + Mobile-Safe Volumetric Cones & Warm Apron Light Pools!
  const lightPoolMat = new THREE.MeshBasicMaterial({
    map: getLightPoolTexture(),
    color: 0xffd185,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lampConeGeo = new THREE.ConeGeometry(4.8, 9.2, 12, 1, true);
  const lampConeMat = new THREE.MeshBasicMaterial({
    color: 0xffd284,
    transparent: true,
    opacity: 0.08,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (const lz of [-36, -12, 12, 30]) {
    for (const s of [-1, 1]) {
      const lx = s * 42.5;
      addM(g, UNIT_CYL, darkMetal, [lx, qH + 4.8, lz], [0.14, 9.6, 0.14]);
      addM(g, UNIT_BOX, darkMetal, [lx - s * 0.9, qH + 9.5, lz], [1.9, 0.18, 0.35]);
      addM(g, UNIT_BOX, glowAmber, [lx - s * 1.5, qH + 9.35, lz], [0.55, 0.12, 0.28], [0, 0, 0], false);
      addHalo(g, 0xffce73, [lx - s * 1.5, qH + 9.2, lz], 6.4, 0.65);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), lightPoolMat);
      pool.rotation.x = -Math.PI * 0.5;
      pool.position.set(lx - s * 1.8, qH + 0.08, lz);
      g.add(pool);
      const cone = new THREE.Mesh(lampConeGeo, lampConeMat);
      cone.position.set(lx - s * 1.5, qH + 4.7, lz);
      g.add(cone);
    }
  }

  // 3) SPECIALIZED REAL-WORLD PORT TERMINAL EQUIPMENT (ZERO COPY-PASTE PORTS!)
  const craneRotY = isEast ? Math.PI : 0;
  const lineCount = getContainerLineCount();
  const cMats = [];
  for (let i = 0; i < lineCount; i++) {
    const ct = getContainerTextures(i);
    cMats.push(new THREE.MeshStandardMaterial({ map: ct.map, bumpMap: ct.bumpMap, bumpScale: 0.04, roughness: 0.58, metalness: 0.28 }));
  }
  const signTex = createPortSignTexture(cfg.signTitle, cfg.signSub, cfg.accent);
  const signFaceMat = new THREE.MeshBasicMaterial({ map: signTex });
  const whTex = getWarehouseTextures();
  const whMat = new THREE.MeshStandardMaterial({
    map: whTex.map, emissive: new THREE.Color(0xffc870), emissiveMap: whTex.emissiveMap, emissiveIntensity: 0.45, roughness: 0.56, metalness: 0.22,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x62707e, roughness: 0.55, metalness: 0.42 });

  // Illuminated Port Identification Portal on the North Quay facing incoming captains!
  addM(g, UNIT_CYL, darkMetal, [-9.5, qH + 3.5, -53.2], [0.22, 7.0, 0.22]);
  addM(g, UNIT_CYL, darkMetal, [ 9.5, qH + 3.5, -53.2], [0.22, 7.0, 0.22]);
  addM(g, UNIT_BOX, darkMetal, [0, qH + 6.4, -53.2], [20.4, 3.6, 0.55]);
  addM(g, new THREE.PlaneGeometry(19.6, 3.1), signFaceMat, [0, qH + 6.4, -52.88], [1, 1, 1], [0, 0, 0], false);

  if (cfg.terminalType === 'ferry_cruise') {
    // FERRY & CRUISE PASSENGER TERMINAL: Glass Gare Maritime, Boarding Bridges, Waiting Cars & Palms!
    const tgTex = getTerminalGlassTextures();
    const glassTermMat = new THREE.MeshStandardMaterial({
      map: tgTex.map, emissive: new THREE.Color(0xffd280), emissiveMap: tgTex.emissiveMap, emissiveIntensity: 0.55, roughness: 0.24, metalness: 0.45,
    });
    addPassengerTerminal(g, glassTermMat, whiteMat, darkMetal, accentMat, signTex, berthSign * 49.0, qH, -8, berthSign, cfg.hasPalms, trunkMat, frondMat);
    // Secondary cruise/ferry hall or historic warehouse on opposite quay
    addM(g, UNIT_BOX, id === 'marseille' ? glassTermMat : whMat, [oppSign * 49.8, qH + 3.8, -28], [7.8, 7.6, 34.0]);
    addM(g, UNIT_BOX, roofMat, [oppSign * 49.8, qH + 7.75, -28], [8.4, 0.35, 34.8]);
    // Single smaller port crane tucked far back for general cargo
    addNavalShipyardCrane(g, craneMat, whiteMat, darkMetal, glowRed, oppSign * 46.5, qH, 24, isEast ? 0 : Math.PI);
  } else if (cfg.terminalType === 'oil_lng') {
    // OIL & LNG ENERGY TERMINAL: Articulated Chiksan Loading Arms, Spherical LNG / Crude Tanks & Flare Stack!
    addOilLoadingArm(g, pierRedMat, whiteMat, darkMetal, berthSign * 42.6, qH, -16, berthSign);
    addOilLoadingArm(g, pierRedMat, whiteMat, darkMetal, berthSign * 42.6, qH,   6, berthSign);
    addOilTankFarmAndFlare(g, whiteMat, silverMetal, darkMetal, berthSign * 53.5, qH, -4, id === 'tokyo' || id === 'dubai');
    addOilTankFarmAndFlare(g, whiteMat, silverMetal, darkMetal, oppSign * 52.5, qH, -14, id === 'tokyo');
    addStadiumFloodMast(g, darkMetal, glowWhite, berthSign * 44.5, qH, -36, berthSign);
    addStadiumFloodMast(g, darkMetal, glowWhite, berthSign * 44.5, qH,  26, berthSign);
  } else if (cfg.terminalType === 'bulk_grain') {
    // BULK & GRAIN TERMINAL: 5 Concrete Grain Silos, Overhead Conveyor, Bulk Shiploader & Ore Stockpiles!
    const siloMat = new THREE.MeshStandardMaterial({ color: 0xe6e0d2, roughness: 0.72 });
    addBulkGrainSilos(g, siloMat, craneMat, darkMetal, berthSign * 54.0, qH, -8, 5);
    addBulkShiploader(g, craneMat, darkMetal, berthSign * 44.0, qH, -20, craneRotY);
    addBulkShiploader(g, craneMat, darkMetal, berthSign * 44.0, qH,  12, craneRotY);
    // Textured conical grain/iron-ore stockpiles on opposite apron!
    const oreMat = new THREE.MeshStandardMaterial({ color: id === 'santos' ? 0x7c4a2a : 0xc29b61, roughness: 0.94, flatShading: true });
    for (const oz of [-24, -4, 16]) {
      addM(g, new THREE.ConeGeometry(5.6, 4.8, 10), oreMat, [oppSign * 49.5, qH + 2.3, oz]);
    }
    addM(g, UNIT_BOX, whMat, [oppSign * 51.0, qH + 3.6, -42], [7.2, 7.2, 18.0]);
  } else if (cfg.terminalType === 'naval_atlantic') {
    // ATLANTIC NAVAL & SHIPYARD PORT (BREST): Slewing Jib Cranes + Granite Arsenal Warehouses!
    const brTex = getBrickWarehouseTextures();
    const arsenalMat = new THREE.MeshStandardMaterial({ color: 0x7b828a, map: brTex.map, roughness: 0.84 });
    addNavalShipyardCrane(g, craneMat, whiteMat, darkMetal, glowRed, berthSign * 45.5, qH, -22, craneRotY);
    addNavalShipyardCrane(g, craneMat, whiteMat, darkMetal, glowRed, berthSign * 45.5, qH,  14, craneRotY);
    addM(g, UNIT_BOX, arsenalMat, [oppSign * 50.0, qH + 4.2, -26], [8.5, 8.4, 38.0]);
    addM(g, UNIT_BOX, roofMat, [oppSign * 50.0, qH + 8.6, -26], [9.0, 0.45, 38.8]);
    addStadiumFloodMast(g, darkMetal, glowWhite, berthSign * 44.0, qH, -40, berthSign);
  } else {
    // MEGA-CONTAINER HUB: 3 Animated STS Gantry Cranes + RTG Yard Cranes + High Stadium Flood Masts + Deep Stacks!
    addSTSGantryCrane(g, craneMat, whiteMat, darkMetal, glowRed, berthSign * 47.0, qH, -30, craneRotY, craneTrolleys);
    addSTSGantryCrane(g, craneMat, whiteMat, darkMetal, glowRed, berthSign * 47.0, qH,  -4, craneRotY, craneTrolleys);
    addSTSGantryCrane(g, craneMat, whiteMat, darkMetal, glowRed, berthSign * 47.0, qH,  22, craneRotY, craneTrolleys);
    addRTGCrane(g, craneMat, darkMetal, oppSign * 48.2, qH, -12);
    addRTGCrane(g, craneMat, darkMetal, oppSign * 48.2, qH,  16);
    addStadiumFloodMast(g, darkMetal, glowWhite, berthSign * 45.0, qH, -44, berthSign);
    addStadiumFloodMast(g, darkMetal, glowWhite, oppSign * 45.0, qH, -44, oppSign);
    const useBrick = id === 'hamburg';
    const bTex = useBrick ? getBrickWarehouseTextures() : null;
    const termWhMat = useBrick
      ? new THREE.MeshStandardMaterial({ map: bTex.map, emissive: new THREE.Color(0xffc870), emissiveMap: bTex.emissiveMap, emissiveIntensity: 0.48, roughness: 0.72 })
      : whMat;
    addM(g, UNIT_BOX, termWhMat, [oppSign * 51.0, qH + 3.8, -36], [7.2, 7.6, 26.0]);
    addM(g, UNIT_BOX, roofMat, [oppSign * 51.0, qH + 7.75, -36], [7.8, 0.35, 26.8]);
    const stackPositions = [
      [oppSign * 48.2, -16], [oppSign * 48.2, -8], [oppSign * 48.2, 12], [oppSign * 48.2, 20],
      [berthSign * 51.2, -42], [berthSign * 51.2, 32],
    ];
    stackPositions.forEach(([sx, sz], idx) => {
      const tiers = 2 + ((idx + id.length) % 3);
      for (let t = 0; t < tiers; t++) {
        addM(g, UNIT_BOX, cMats[(idx * 3 + t) % cMats.length], [sx, qH + 1.3 + t * 2.6, sz], [2.45, 2.55, 6.2]);
      }
    });
  }

  // 3a) ICONIC REAL-WORLD 3D LANDMARKS UNIQUE TO THIS PORT!
  addPortLandmarks3D(g, id, qH, berthSign, oppSign, { whiteMat, darkMetal, glowAmber, glowRed, trunkMat, frondMat }, rotors);

  // 3b) PORT CONTROL TOWER (CAPITAINERIE) WITH SPINNING RADAR & LIVE WIND-ALIGNED WINDSOCK!
  const capGroup = new THREE.Group();
  capGroup.position.set(oppSign * 36.5, qH, -57.5);
  addM(capGroup, UNIT_BOX, whiteMat, [0, 4.5, 0], [5.4, 9.0, 5.4]);
  addM(capGroup, UNIT_BOX, darkMetal, [0, 10.1, 0], [6.8, 2.2, 6.8]);
  const capWinMat = new THREE.MeshBasicMaterial({ color: 0xffdf96 });
  addM(capGroup, UNIT_BOX, capWinMat, [0, 10.1, 3.45], [5.8, 1.3, 0.10], [0, 0, 0], false);
  addM(capGroup, UNIT_BOX, capWinMat, [-oppSign * 3.45, 10.1, 0], [0.10, 1.3, 5.8], [0, 0, 0], false);
  addM(capGroup, UNIT_BOX, whiteMat, [0, 11.4, 0], [7.2, 0.45, 7.2]);
  const hRadar = new THREE.Group();
  hRadar.position.set(0, 12.6, 0);
  addM(hRadar, UNIT_CYL, darkMetal, [0, -0.5, 0], [0.20, 1.0, 0.20], [0, 0, 0], false);
  addM(hRadar, UNIT_BOX, whiteMat, [0, 0, 0], [3.6, 0.26, 0.32], [0, 0, 0], false);
  capGroup.add(hRadar);
  harborRadars.push(hRadar);
  addM(capGroup, UNIT_CYL, whiteMat, [4.2, 3.2, 2.0], [0.08, 6.4, 0.08], [0, 0, 0], false);
  const windsockGroup = new THREE.Group();
  windsockGroup.position.set(4.2, 6.25, 2.0);
  const sockMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const sockCone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.4, 10), sockMat);
  sockCone.rotation.x = Math.PI * 0.5;
  sockCone.position.set(0, -0.15, 1.25);
  windsockGroup.add(sockCone);
  capGroup.add(windsockGroup);
  g.add(capGroup);

  // 3c) MOVING 3D QUAY VEHICLES TAILORED TO TERMINAL TYPE (Tanker Trucks / Shuttle Buses / Container Semis!)
  const cabMat = new THREE.MeshStandardMaterial({ color: cfg.terminalType === 'ferry_cruise' ? 0x0284c7 : cfg.terminalType === 'oil_lng' ? 0xdc2626 : 0xd97706, roughness: 0.38, metalness: 0.32 });
  const cabGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f1f30, roughness: 0.12, metalness: 0.55 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2 });
  const truckCount = cfg.terminalType === 'container_mega' ? 2 : 1;
  for (let i = 0; i < truckCount; i++) {
    const tr = new THREE.Group();
    const laneX = (i === 0 ? oppSign : berthSign) * 41.2;
    addM(tr, UNIT_BOX, darkMetal, [0, 0.72, -0.4], [1.78, 0.34, 7.6]);
    for (const wz of [-2.8, -1.5, 2.7]) {
      for (const wx of [-0.92, 0.92]) {
        addM(tr, UNIT_CYL, rubberMat, [wx, 0.42, wz], [0.42, 0.28, 0.42], [0, 0, Math.PI * 0.5], false);
      }
    }
    if (cfg.terminalType === 'ferry_cruise') {
      // Modern Port Shuttle Coach driving passengers along the quay!
      addM(tr, UNIT_BOX, whiteMat, [0, 1.58, 0], [1.96, 1.95, 7.6]);
      addM(tr, UNIT_BOX, accentMat, [0, 1.05, 0], [2.00, 0.42, 7.65], [0, 0, 0], false);
      addM(tr, UNIT_BOX, cabGlassMat, [0, 1.95, 0.2], [2.00, 0.72, 6.8], [0, 0, 0], false);
    } else if (cfg.terminalType === 'oil_lng') {
      // Cylindrical Steel Tanker Truck!
      addM(tr, UNIT_BOX, cabMat, [0, 1.48, 2.85], [1.90, 1.48, 1.75]);
      addM(tr, UNIT_BOX, cabGlassMat, [0, 1.72, 3.74], [1.74, 0.56, 0.06], [0, 0, 0], false);
      addM(tr, UNIT_CYL, silverMetal, [0, 1.88, -0.85], [0.95, 5.2, 0.95], [Math.PI * 0.5, 0, 0]);
    } else {
      // Container / Bulk Semi-Trailer Truck!
      addM(tr, UNIT_BOX, cabMat, [0, 1.48, 2.85], [1.90, 1.48, 1.75]);
      addM(tr, UNIT_BOX, cabGlassMat, [0, 1.72, 3.74], [1.74, 0.56, 0.06], [0, 0, 0], false);
      addM(tr, UNIT_BOX, whiteMat, [0, 2.34, 2.65], [1.78, 0.26, 1.25], [-0.22, 0, 0], false);
      addM(tr, UNIT_BOX, cMats[i % cMats.length], [0, 1.98, -0.85], [1.92, 2.10, 5.2]);
    }
    addM(tr, UNIT_BOX, headMat, [-0.65, 1.05, 3.76], [0.28, 0.18, 0.06], [0, 0, 0], false);
    addM(tr, UNIT_BOX, headMat, [ 0.65, 1.05, 3.76], [0.28, 0.18, 0.06], [0, 0, 0], false);
    addHalo(tr, 0xffc83d, [0, 2.55, 2.85], 2.4, 0.68);
    tr.position.set(laneX, qH + 0.04, -20 + i * 32);
    g.add(tr);
    quayTrucks.push({ mesh: tr, x: laneX, zMin: -42, zMax: 28, speed: (i === 0 ? 5.2 : 4.4), dir: i === 0 ? 1 : -1, z: -20 + i * 32 });
  }

  // 3d) SCULPTED V-HULL HARBOR PILOT LAUNCH / VEDETTE RIB (Pointed Bow + Inflatable Collar + Raked Glass Cabin!)
  const pilotLaunch = new THREE.Group();
  const launchHullShape = new THREE.Shape();
  launchHullShape.moveTo(0, 3.8);
  launchHullShape.quadraticCurveTo(1.22, 1.8, 1.18, -0.6);
  launchHullShape.lineTo(1.06, -3.4);
  launchHullShape.lineTo(-1.06, -3.4);
  launchHullShape.lineTo(-1.18, -0.6);
  launchHullShape.quadraticCurveTo(-1.22, 1.8, 0, 3.8);
  const launchHullGeo = new THREE.ExtrudeGeometry(launchHullShape, {
    depth: 0.78, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2, curveSegments: 10,
  });
  launchHullGeo.rotateX(Math.PI * 0.5);
  const launchHullMat = new THREE.MeshPhysicalMaterial({ color: 0xea580c, roughness: 0.34, metalness: 0.18, clearcoat: 0.45 });
  const lhMesh = new THREE.Mesh(launchHullGeo, launchHullMat);
  lhMesh.position.y = 0.76;
  lhMesh.castShadow = true;
  pilotLaunch.add(lhMesh);
  const collarGeo = new THREE.ExtrudeGeometry(launchHullShape, { depth: 0.22, bevelEnabled: false, curveSegments: 10 });
  collarGeo.rotateX(Math.PI * 0.5);
  const collarMesh = new THREE.Mesh(collarGeo, rubberMat);
  collarMesh.scale.set(1.06, 1.0, 1.03);
  collarMesh.position.y = 0.80;
  pilotLaunch.add(collarMesh);
  addM(pilotLaunch, UNIT_BOX, whiteMat, [0, 1.24, -0.55], [1.48, 0.82, 2.35]);
  addM(pilotLaunch, UNIT_BOX, cabGlassMat, [0, 1.44, 0.62], [1.38, 0.54, 0.16], [-0.26, 0, 0], false);
  addM(pilotLaunch, UNIT_BOX, cabGlassMat, [-0.75, 1.42, -0.35], [0.06, 0.42, 1.55], [0, 0, 0], false);
  addM(pilotLaunch, UNIT_BOX, cabGlassMat, [ 0.75, 1.42, -0.35], [0.06, 0.42, 1.55], [0, 0, 0], false);
  addM(pilotLaunch, UNIT_BOX, whiteMat, [0, 1.72, -0.62], [1.56, 0.12, 2.48]);
  addBeamStrut(pilotLaunch, whiteMat, [-0.66, 1.72, -1.65], [-0.46, 2.48, -1.95], 0.06);
  addBeamStrut(pilotLaunch, whiteMat, [ 0.66, 1.72, -1.65], [ 0.46, 2.48, -1.95], 0.06);
  addBeamStrut(pilotLaunch, whiteMat, [-0.48, 2.48, -1.95], [ 0.48, 2.48, -1.95], 0.06);
  addM(pilotLaunch, UNIT_CYL, whiteMat, [0, 2.75, -1.95], [0.04, 0.56, 0.04], [0, 0, 0], false);
  const glowWhitePilot = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
  addM(pilotLaunch, UNIT_SPH, glowWhitePilot, [0, 2.98, -1.95], [0.11, 0.11, 0.11], [0, 0, 0], false);
  addHalo(pilotLaunch, 0xfff8dc, [0, 2.98, -1.95], 2.2, 0.85);
  addM(pilotLaunch, UNIT_SPH, glowRed, [0, 2.62, -1.95], [0.11, 0.11, 0.11], [0, 0, 0], false);
  addHalo(pilotLaunch, 0xff2b24, [0, 2.62, -1.95], 2.2, 0.85);
  addM(pilotLaunch, UNIT_SPH, glowRed, [ 0.80, 1.76, 0.15], [0.09, 0.09, 0.09], [0, 0, 0], false);
  addHalo(pilotLaunch, 0xff2b24, [ 0.80, 1.76, 0.15], 1.2, 0.75);
  addM(pilotLaunch, UNIT_SPH, glowGreen, [-0.80, 1.76, 0.15], [0.09, 0.09, 0.09], [0, 0, 0], false);
  addHalo(pilotLaunch, 0x22ff6a, [-0.80, 1.76, 0.15], 1.2, 0.75);
  addM(pilotLaunch, UNIT_SPH, glowWhitePilot, [0, 1.15, -3.35], [0.08, 0.08, 0.08], [0, 0, 0], false);
  pilotLaunch.position.set(16, 0.05, 58);
  g.add(pilotLaunch);

  // 4) LIVE MOORED AI SHIP AT THE OPPOSITE QUAY (RIPAM Rule 30 Moored Lights + Taut Hawsers!)
  const aiVesselClass = {
    ferry:     { id: 'ferry',     length: 23.0, beam: 5.6 },
    container: { id: 'container', length: 26.0, beam: 6.2 },
    bulker:    { id: 'bulker',    length: 23.5, beam: 5.6 },
    tanker:    { id: 'tanker',    length: 27.0, beam: 6.4 },
    feeder:    { id: 'feeder',    length: 21.5, beam: 5.4 },
    lng:       { id: 'lng',       length: 27.0, beam: 6.4 },
    psv:       { id: 'psv',       length: 19.0, beam: 4.8 },
  }[cfg.aiShip] || { id: 'feeder', length: 21.5, beam: 5.4 };

  const AI_LIVERY_HEX = {
    navy: '#1e3a5f',
    crimson: '#991b1b',
    obsidian: '#18212f',
    emerald: '#065f46',
    amber: '#b45309',
    white: '#dce4ec',
  };
  const aiX = oppSign * (37.5 - aiVesselClass.beam * 0.5 - 1.2);
  const aiZ = layout.aiShipZLocal ?? -8;
  const aiMesh = createShip3D(aiVesselClass, AI_LIVERY_HEX[cfg.aiLiv] || '#1e3a5f', cfg.aiName, { isAI: true, isMoored: true });
  aiMesh.position.set(aiX, 0.0, aiZ);
  aiMesh.rotation.y = Math.PI;
  g.add(aiMesh);
  addAIMooringLines(g, oppSign, aiX, aiVesselClass.length, aiVesselClass.beam, qH, aiZ);

  // 4b) LIVE MOVING OUTER-ROADSTEAD CARGO TRAFFIC (RIPAM-Compliant Underway Vessel!)
  const trafficShip = createShip3D(
    { id: 'coaster', length: 16.5, beam: 4.4 },
    cfg.aiLiv === 'crimson' ? '#1e3a5f' : '#991b1b',
    cfg.trafficName || 'PORT TRAFFIC',
    { isAI: true, isMoored: false }
  );
  trafficShip.position.set(-140, 0, 96);
  trafficShip.rotation.y = -Math.PI * 0.5;
  g.add(trafficShip);

  // 5) 6 ANIMATED CIRCLING HARBOR SEAGULLS SOARING OVER THE BASIN!
  const gullWhite = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const gullTip = new THREE.MeshBasicMaterial({ color: 0x334155 });
  for (let i = 0; i < 6; i++) {
    const bird = createSeagull3D(gullWhite, gullTip);
    const orbitR = 24 + (i % 3) * 14;
    const alt = 14 + (i % 4) * 5.2;
    const speed = (0.24 + (i % 3) * 0.07) * (i % 2 === 0 ? 1 : -1);
    const cx = (i % 2 === 0 ? -12 : 14);
    const cz = -16 + (i - 2.5) * 11;
    bird.scale.setScalar(0.85 + (i % 3) * 0.14);
    g.add(bird);
    gulls.push({ mesh: bird, cx, cz, orbitR, alt, speed, phase: i * 1.15 });
  }

  g.userData = {
    rotors,
    gulls,
    craneTrolleys,
    quayTrucks,
    harborRadars,
    pilotLaunch,
    windsockGroup,
    trafficShip,
    panoMat: panoMesh.userData.panoMat,
    updateBerthBoard(telemetry, moored) {
      let hex = 0x1ae898;
      if (moored) hex = 0x38bdf8;
      else if (telemetry && telemetry.ready) hex = 0x2aff6a;
      else if (telemetry && telemetry.nearZone) hex = 0xffb824;
      berthLedMat.color.setHex(hex);
      boardHalo.material.color.setHex(hex);
    },
    updateLighting(mode) {
      if (panoMesh.userData.panoMat) {
        panoMesh.userData.panoMat.uniforms.uMood.value = mode;
      }
      if (aiMesh && aiMesh.userData && aiMesh.userData.updateLighting) {
        aiMesh.userData.updateLighting(mode);
      }
      if (trafficShip && trafficShip.userData && trafficShip.userData.updateLighting) {
        trafficShip.userData.updateLighting(mode);
      }
      lightPoolMat.opacity = mode === 2 ? 0.56 : (mode === 0 ? 0.34 : 0.0);
      lampConeMat.opacity = mode === 2 ? 0.11 : (mode === 0 ? 0.05 : 0.0);
      g.traverse((obj) => {
        if (obj.isSprite && obj.userData && obj.userData.isLightHalo) {
          const mult = mode === 2 ? 1.15 : mode === 0 ? 0.65 : 0.14;
          obj.material.opacity = (obj.userData.baseOpacity || 0.8) * mult;
        }
      });
    },
  };

  return g;
}
