// ============================================================================
// CAP NOIR AAA — Parametric Naval-Architecture 3D Ship Builder (12 Vessels!)
// Smooth lofted curved hulls, recessed decks, tinted glass bridges, rigging,
// cranes, containers, helidecks, Moss spheres, live painted ship names & lights
// Coordinate system: Bow = -Z, Stern = +Z, Port = -X (Red), Starboard = +X (Green)
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';
import {
  getHullSteelTextures,
  getAntiFoulingTextures,
  getCabinWallTextures,
  getBridgeGlassTextures,
  getDeckTextures,
  getContainerTextures,
  getContainerLineCount,
  createNameplateTexture,
  getGlowSpriteTexture,
} from './textures3d.js?v=18';

// Shared reusable lightweight geometries
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const UNIT_SPH = new THREE.SphereGeometry(1, 20, 16);

// ============================================================================
// PARAMETRIC LOFTED CURVED NAVAL HULL GENERATOR (ZERO LEGO BOXES!)
// ============================================================================
function buildLoftedHull({
  length,
  beam,
  draft = 1.6,
  freeboard = 2.4,
  sheerBow = 1.15,
  sheerStern = 0.25,
  bowSharpness = 0.62,
  sternWidth = 0.72,
  flare = 0.16,
  xBow = false,
  bulwarkH = 0.75,
  hullMat,
  antiFoulMat,
  capRailMat,
  deckMat,
  deckYOffset = 0,
}) {
  const group = new THREE.Group();
  const halfL = length * 0.5;
  const halfB = beam * 0.5;
  const stations = 28; // longitudinal curve smoothness

  // Half-breadth factor b(t) where t=0 (bow, -Z) to t=1 (stern, +Z)
  function halfWidthAt(t, yNorm) {
    // Longitudinal curve
    let w;
    if (t < 0.34) {
      const u = t / 0.34;
      w = Math.pow(Math.sin(u * Math.PI * 0.5), bowSharpness);
    } else if (t > 0.78) {
      const u = (1 - t) / 0.22;
      w = sternWidth + (1 - sternWidth) * Math.sin(u * Math.PI * 0.5);
    } else {
      w = 1.0;
    }
    // Cross-section bilge & bow flare
    // yNorm: 0 = keel, 0.38 = waterline, 1.0 = deck sheer
    let cross;
    if (yNorm < 0.36) {
      const u = yNorm / 0.36;
      cross = 0.14 + 0.86 * Math.pow(Math.sin(u * Math.PI * 0.5), 0.58);
    } else {
      const u = (yNorm - 0.36) / 0.64;
      const bowFlareBoost = Math.max(0, 1 - t * 2.4) * flare;
      cross = 1.0 + u * (0.04 + bowFlareBoost);
    }
    // Taper keel narrower at bow & stern
    if (t < 0.18 && yNorm < 0.38) {
      cross *= 0.45 + 0.55 * (t / 0.18);
    }
    return Math.max(0.02, w * cross * halfB);
  }

  // Sheer height y(t) along top of hull
  function sheerAt(t) {
    const bowLift = Math.pow(Math.max(0, 1 - t * 2.1), 2.1) * sheerBow;
    const sternLift = Math.pow(Math.max(0, (t - 0.68) / 0.32), 1.9) * sheerStern;
    return freeboard + bowLift + sternLift;
  }

  // Longitudinal Z position at station t and height yNorm (allows bow rake OR Ulstein X-Bow!)
  function zAt(t, yNorm) {
    let z = -halfL + t * length;
    if (t < 0.24) {
      const bowW = Math.pow(1 - t / 0.24, 1.5);
      if (xBow) {
        // Ulstein Inverted X-Bow sweeps forward near waterline and curves gracefully back at top!
        const xShift = Math.sin(yNorm * Math.PI) * length * 0.055 - yNorm * length * 0.04;
        z -= bowW * xShift;
      } else {
        // Classic maritime raked bow sweeps forward toward deck!
        z -= bowW * (yNorm - 0.25) * length * 0.075;
      }
    } else if (t > 0.88) {
      // Slight transom rake at stern
      const sternW = (t - 0.88) / 0.12;
      z += sternW * (yNorm - 0.35) * length * 0.025;
    }
    return z;
  }

  // Helper to loft a band between yNormA and yNormB (both sides + transom)
  function createBandGeometry(ySamples, uScale = 2.0) {
    const pos = [], uvs = [], idx = [];
    const ringCount = stations + 1;
    const rows = ySamples.length;

    // Build Starboard (+X, side = 1) and Port (-X, side = -1)
    for (const side of [1, -1]) {
      const baseV = pos.length / 3;
      for (let i = 0; i < ringCount; i++) {
        const t = i / stations;
        const sh = sheerAt(t);
        for (let j = 0; j < rows; j++) {
          const yn = ySamples[j];
          const y = -draft + yn * (sh + draft);
          const x = side * halfWidthAt(t, yn);
          const z = zAt(t, yn);
          pos.push(x, y, z);
          uvs.push(t * uScale, 1.0 - (j / (rows - 1)));
        }
      }
      for (let i = 0; i < stations; i++) {
        for (let j = 0; j < rows - 1; j++) {
          const a = baseV + i * rows + j;
          const b = baseV + (i + 1) * rows + j;
          const c = baseV + (i + 1) * rows + (j + 1);
          const d = baseV + i * rows + (j + 1);
          if (side === 1) {
            idx.push(a, b, c, a, c, d);
          } else {
            idx.push(a, c, b, a, d, c);
          }
        }
      }
    }

    // Close stern transom (t = 1)
    const tBase = pos.length / 3;
    const sh1 = sheerAt(1);
    for (let j = 0; j < rows; j++) {
      const yn = ySamples[j];
      const y = -draft + yn * (sh1 + draft);
      const w = halfWidthAt(1, yn);
      const z = zAt(1, yn);
      pos.push(-w, y, z, w, y, z);
      const v = 1.0 - j / (rows - 1);
      uvs.push(0, v, 1, v);
    }
    for (let j = 0; j < rows - 1; j++) {
      const a = tBase + j * 2;
      const b = tBase + j * 2 + 1;
      const c = tBase + (j + 1) * 2 + 1;
      const d = tBase + (j + 1) * 2;
      idx.push(a, c, b, a, d, c);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  // 1) Lower Anti-Fouling Hull (Keel to Boot-top Waterline)
  const lowerGeo = createBandGeometry([0.0, 0.12, 0.25, 0.36, 0.43], 2.0);
  const lowerMesh = new THREE.Mesh(lowerGeo, antiFoulMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  group.add(lowerMesh);

  // 2) Upper Painted Steel Hull (Waterline to Main Sheer Line)
  const upperGeo = createBandGeometry([0.42, 0.56, 0.72, 0.88, 1.0], 2.2);
  const upperMesh = new THREE.Mesh(upperGeo, hullMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  upperMesh.name = 'hull_upper';
  group.add(upperMesh);

  // 3) Smooth Curved Main Deck (recessed cleanly inside the hull sheer!)
  const dPos = [], dUv = [], dIdx = [];
  for (let i = 0; i <= stations; i++) {
    const t = i / stations;
    const sh = sheerAt(t) + deckYOffset;
    const w = halfWidthAt(t, 0.96) * 0.985;
    const z = zAt(t, 0.96);
    dPos.push(-w, sh, z, w, sh, z);
    dUv.push(0, t * 3.0, 1, t * 3.0);
  }
  for (let i = 0; i < stations; i++) {
    const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2 + 1, d = (i + 1) * 2;
    dIdx.push(a, d, c, a, c, b);
  }
  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
  deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dUv, 2));
  deckGeo.setIndex(dIdx);
  deckGeo.computeVertexNormals();
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // 4) Hollow Raised Gunwale Bulwark & Gleaming Cap Rail (Lisse!)
  if (bulwarkH > 0.05) {
    const bPos = [], bUv = [], bIdx = [];
    const rPos = [], rUv = [], rIdx = [];
    const thick = Math.max(0.14, beam * 0.025);

    for (const side of [1, -1]) {
      const baseB = bPos.length / 3;
      const baseR = rPos.length / 3;
      for (let i = 0; i <= stations; i++) {
        const t = i / stations;
        const y0 = sheerAt(t);
        const y1 = y0 + bulwarkH;
        const wOut = halfWidthAt(t, 1.0);
        const wIn = Math.max(0.02, wOut - thick);
        const z = zAt(t, 1.0);
        // Outer & inner bulwark wall
        bPos.push(side * wOut, y0, z, side * wOut, y1, z);
        bUv.push(t * 2, 0, t * 2, 1);
        // Cap rail top strip
        rPos.push(side * (wOut + 0.05), y1 + 0.05, z, side * (wIn - 0.04), y1 + 0.05, z);
        rUv.push(t * 4, 0, t * 4, 1);
      }
      for (let i = 0; i < stations; i++) {
        const a = baseB + i * 2, b = baseB + i * 2 + 1;
        const c = baseB + (i + 1) * 2 + 1, d = baseB + (i + 1) * 2;
        if (side === 1) {
          bIdx.push(a, d, c, a, c, b); // outer
          bIdx.push(a, c, d, a, b, c); // double-sided interior visible!
        } else {
          bIdx.push(a, c, d, a, b, c);
          bIdx.push(a, d, c, a, c, b);
        }
        const ra = baseR + i * 2, rb = baseR + i * 2 + 1;
        const rc = baseR + (i + 1) * 2 + 1, rd = baseR + (i + 1) * 2;
        if (side === 1) rIdx.push(ra, rb, rc, ra, rc, rd);
        else rIdx.push(ra, rc, rb, ra, rd, rc);
      }
    }

    // Stern taffrail bulwark & cap rail
    const sh1 = sheerAt(1);
    const w1 = halfWidthAt(1, 1.0);
    const z1 = zAt(1, 1.0);
    const sb = bPos.length / 3;
    bPos.push(-w1, sh1, z1, w1, sh1, z1, w1, sh1 + bulwarkH, z1, -w1, sh1 + bulwarkH, z1);
    bUv.push(0, 0, 1, 0, 1, 1, 0, 1);
    bIdx.push(sb, sb + 2, sb + 1, sb, sb + 3, sb + 2, sb, sb + 1, sb + 2, sb, sb + 2, sb + 3);

    const sr = rPos.length / 3;
    rPos.push(-w1 - 0.05, sh1 + bulwarkH + 0.05, z1 + 0.06, w1 + 0.05, sh1 + bulwarkH + 0.05, z1 + 0.06,
      w1 + 0.05, sh1 + bulwarkH + 0.05, z1 - thick - 0.04, -w1 - 0.05, sh1 + bulwarkH + 0.05, z1 - thick - 0.04);
    rUv.push(0, 0, 1, 0, 1, 1, 0, 1);
    rIdx.push(sr, sr + 1, sr + 2, sr, sr + 2, sr + 3);

    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUv, 2));
    bGeo.setIndex(bIdx);
    bGeo.computeVertexNormals();
    const bMesh = new THREE.Mesh(bGeo, hullMat);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    bMesh.name = 'hull_bulwark';
    group.add(bMesh);

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    rGeo.setIndex(rIdx);
    rGeo.computeVertexNormals();
    const rMesh = new THREE.Mesh(rGeo, capRailMat);
    rMesh.castShadow = true;
    group.add(rMesh);
  }

  return { group, sheerAt, halfWidthAt, zAt };
}

// ============================================================================
// HELPER BUILDERS FOR HIGH-DETAIL ARCHITECTURAL SHIP COMPONENTS
// ============================================================================
function addMesh(parent, geo, mat, [x, y, z], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0], castShadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addWireSegment(parent, mat, p1, p2, radius = 0.03) {
  const a = new THREE.Vector3(...p1);
  const b = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  if (len < 0.01) return;
  const m = new THREE.Mesh(UNIT_CYL, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.scale.set(radius, len, radius);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  parent.add(m);
  return m;
}

function addRailingPerimeter(parent, mat, cx, y, cz, w, d, h = 0.55) {
  const hw = w * 0.5, hd = d * 0.5;
  const corners = [
    [cx - hw, y + h, cz - hd],
    [cx + hw, y + h, cz - hd],
    [cx + hw, y + h, cz + hd],
    [cx - hw, y + h, cz + hd],
  ];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    addWireSegment(parent, mat, a, b, 0.035);
    addWireSegment(parent, mat, [a[0], y + h * 0.52, a[2]], [b[0], y + h * 0.52, b[2]], 0.022);
    // Vertical stanchions
    const dist = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const steps = Math.max(2, Math.round(dist / 1.8));
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const sx = a[0] + (b[0] - a[0]) * f;
      const sz = a[2] + (b[2] - a[2]) * f;
      addWireSegment(parent, mat, [sx, y, sz], [sx, y + h, sz], 0.024);
    }
  }
}

function addGlowHalo(parent, colorHex, pos, scale = 1.6, opacity = 0.9) {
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
  s.userData.baseScale = scale;
  parent.add(s);
  return s;
}

function addTireFender(parent, rubberMat, x, y, z, radius = 0.45, rotY = Math.PI * 0.5) {
  const geo = new THREE.TorusGeometry(radius, radius * 0.36, 10, 18);
  const m = new THREE.Mesh(geo, rubberMat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  m.castShadow = true;
  parent.add(m);
  return m;
}

function addLifeboat(parent, orangeMat, metalMat, side, x, y, z, len = 2.6) {
  const g = new THREE.Group();
  g.position.set(side * x, y, z);
  // Sculpted enclosed capsule lifeboat
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(len * 0.21, len * 0.55, 8, 12), orangeMat);
  body.rotation.x = Math.PI * 0.5;
  body.castShadow = true;
  g.add(body);
  // Twin steel davit arms
  for (const dz of [-len * 0.34, len * 0.34]) {
    addMesh(g, UNIT_BOX, metalMat, [-side * 0.28, -0.35, dz], [0.14, 0.95, 0.14]);
    addMesh(g, UNIT_BOX, metalMat, [-side * 0.1, 0.15, dz], [0.5, 0.12, 0.12]);
  }
  parent.add(g);
}

function addRadarMast(parent, whiteMat, darkMetalMat, glowWhiteMat, radarsArr, x, y, z, height = 4.2, spread = 2.4) {
  const g = new THREE.Group();
  g.position.set(x, y, z);

  // Tapered main radar mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.22, height, 10), whiteMat);
  mast.position.y = height * 0.5;
  mast.castShadow = true;
  g.add(mast);

  // Forward tilted A-struts for naval strength
  addWireSegment(g, whiteMat, [-spread * 0.28, 0, 0.4], [0, height * 0.65, 0], 0.06);
  addWireSegment(g, whiteMat, [ spread * 0.28, 0, 0.4], [0, height * 0.65, 0], 0.06);

  // Signal yardarm cross-tree
  addMesh(g, UNIT_CYL, whiteMat, [0, height * 0.72, 0], [0.055, spread, 0.055], [0, 0, Math.PI * 0.5]);
  // Wire stays from masthead to yardarm tips & base
  addWireSegment(g, darkMetalMat, [0, height * 0.96, 0], [-spread * 0.48, height * 0.72, 0], 0.018);
  addWireSegment(g, darkMetalMat, [0, height * 0.96, 0], [ spread * 0.48, height * 0.72, 0], 0.018);

  // Rotating Twin X-Band & S-Band Radar Scanners!
  const scanner1 = new THREE.Group();
  scanner1.position.set(0, height * 0.56, -0.35);
  addMesh(scanner1, UNIT_BOX, whiteMat, [0, 0, 0], [spread * 0.72, 0.12, 0.18]);
  addMesh(scanner1, UNIT_CYL, darkMetalMat, [0, -0.14, 0], [0.14, 0.22, 0.14]);
  g.add(scanner1);
  radarsArr.push(scanner1);

  const scanner2 = new THREE.Group();
  scanner2.position.set(0, height * 0.84, 0.22);
  addMesh(scanner2, UNIT_BOX, whiteMat, [0, 0, 0], [spread * 0.48, 0.09, 0.14]);
  g.add(scanner2);
  radarsArr.push(scanner2);

  // White SATCOM Dome Radomes (Port & Starboard!)
  for (const sx of [-spread * 0.34, spread * 0.34]) {
    addMesh(g, UNIT_CYL, darkMetalMat, [sx, 0.35, 0.3], [0.12, 0.65, 0.12]);
    addMesh(g, UNIT_SPH, whiteMat, [sx, 0.82, 0.3], [0.38, 0.38, 0.38]);
  }

  // Masthead bright glowing white lamp
  addMesh(g, UNIT_SPH, glowWhiteMat, [0, height + 0.08, 0], [0.14, 0.14, 0.14], [0, 0, 0], false);
  addGlowHalo(g, 0xfff7dd, [0, height + 0.1, 0], 2.0, 0.92);

  parent.add(g);
  return g;
}

function addDeckCrane(parent, craneMat, metalMat, x, y, z, boomLen = 5.5, yawAngle = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yawAngle;

  // Pedestal cylinder + operator cab
  addMesh(g, UNIT_CYL, craneMat, [0, 1.3, 0], [0.55, 2.6, 0.55]);
  addMesh(g, UNIT_BOX, craneMat, [0, 2.8, 0.1], [1.15, 1.15, 1.35]);
  // Dark glass operator cab window
  addMesh(g, UNIT_BOX, metalMat, [0, 2.95, -0.58], [0.82, 0.52, 0.08]);

  // Angled crane boom jib
  const elev = 0.42;
  const tipY = 3.0 + Math.sin(elev) * boomLen;
  const tipZ = -Math.cos(elev) * boomLen;
  addWireSegment(g, craneMat, [0, 2.8, -0.2], [0, tipY, tipZ], 0.24);
  // Topping lift wire & cargo hook cable
  addWireSegment(g, metalMat, [0, 3.85, 0.3], [0, tipY, tipZ], 0.03);
  addWireSegment(g, metalMat, [0, tipY, tipZ], [0, tipY - 2.1, tipZ], 0.028);
  addMesh(g, UNIT_BOX, metalMat, [0, tipY - 2.25, tipZ], [0.24, 0.32, 0.24]);

  parent.add(g);
  return g;
}

// ============================================================================
// AERODYNAMIC CURVED SUPERSTRUCTURE & AIRFOIL FUNNEL GENERATORS (ZERO BOXES!)
// ============================================================================
function createRoundedDeckGeo(w, h, d, r = 0.65) {
  const hw = w * 0.5, hd = d * 0.5;
  const cr = Math.min(r, hw * 0.45, hd * 0.45);
  const sh = new THREE.Shape();
  // Rounded bow (-Z) & sleek beveled corners
  sh.moveTo(-hw + cr, -hd);
  sh.lineTo( hw - cr, -hd);
  sh.quadraticCurveTo(hw, -hd, hw, -hd + cr);
  sh.lineTo( hw, hd - cr * 0.6);
  sh.quadraticCurveTo(hw, hd, hw - cr * 0.6, hd);
  sh.lineTo(-hw + cr * 0.6, hd);
  sh.quadraticCurveTo(-hw, hd, -hw, hd - cr * 0.6);
  sh.lineTo(-hw, -hd + cr);
  sh.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Extrude builds along +Z; rotate so height is along +Y, centered around Y=0, Z=0!
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, -h * 0.5, 0);
  // Normalize clean wrap UVs so cabin window textures project crisply around curved walls!
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const u = (Math.abs(px) > Math.abs(pz) * 0.45) ? (pz + hd) / Math.max(0.1, d) : (px + hw) / Math.max(0.1, w);
    const v = (py + h * 0.5) / Math.max(0.1, h);
    uv.setXY(i, u * 1.6, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createAirfoilFunnelGeo(w, h, d) {
  const hw = w * 0.5, hd = d * 0.5;
  const sh = new THREE.Shape();
  // Smooth teardrop/airfoil marine funnel profile (rounded leading edge, tapered trailing edge!)
  sh.moveTo(0, -hd);
  sh.bezierCurveTo(hw * 1.15, -hd * 0.85, hw * 1.05, hd * 0.35, hw * 0.45, hd);
  sh.lineTo(-hw * 0.45, hd);
  sh.bezierCurveTo(-hw * 1.05, hd * 0.35, -hw * 1.15, -hd * 0.85, 0, -hd);

  const geo = new THREE.ExtrudeGeometry(sh, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function addLifeRaftPods(parent, whiteMat, metalMat, side, x, y, z, count = 3) {
  for (let i = 0; i < count; i++) {
    const pz = z + (i - (count - 1) * 0.5) * 1.1;
    addMesh(parent, UNIT_CYL, whiteMat, [side * x, y, pz], [0.26, 0.72, 0.26], [Math.PI * 0.5, 0, 0]);
    addMesh(parent, UNIT_BOX, metalMat, [side * x, y - 0.28, pz], [0.42, 0.12, 0.55]);
  }
}

function addSculptedBridge(parent, mats, {
  x = 0, y, z, width, depth, tiers = 2,
  wingSpan = 0, hasFunnel = true, funnelColors = [0xc92a2a, 0x1a2638],
  isFerry = false, radarsArr,
}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const tierH = 1.55;

  // Multi-deck curved aerodynamic accommodation tiers!
  for (let i = 0; i < tiers; i++) {
    const shrink = 1 - i * 0.07;
    const tw = width * shrink;
    const td = depth * (1 - i * 0.09);
    const ty = i * tierH + tierH * 0.5;
    const deckGeo = createRoundedDeckGeo(tw, tierH, td, Math.min(0.85, tw * 0.16));
    addMesh(g, deckGeo, isFerry ? mats.cabinFerry : mats.cabinWall, [0, ty, i * 0.22]);
    // Curved overhanging deck cornice plate (gives crisp shadow lines!)
    const corniceGeo = createRoundedDeckGeo(tw + 0.42, 0.15, td + 0.46, Math.min(0.95, tw * 0.18));
    addMesh(g, corniceGeo, mats.white, [0, (i + 1) * tierH, i * 0.22]);
    if (i < tiers - 1) {
      addRailingPerimeter(g, mats.chrome, 0, (i + 1) * tierH + 0.08, i * 0.22, tw + 0.24, td + 0.26, 0.42);
    }
  }

  // Top Panoramic Aerodynamic Navigation Bridge Deck!
  const topY = tiers * tierH;
  const bw = width * (1 - tiers * 0.05) + wingSpan;
  const bd = Math.max(2.1, depth * 0.56);
  const bz = -depth * 0.14;

  // Sculpted Curved Bridge Sill + Cantilevered Bridge Wings!
  addMesh(g, createRoundedDeckGeo(bw, 0.84, bd, 0.72), mats.white, [0, topY + 0.42, bz]);
  // Panoramic Tinted Reflective Glass Wrap-Around Band (Raked forward for authentic naval profile!)
  const glassMesh = addMesh(g, createRoundedDeckGeo(bw - 0.24, 0.68, bd - 0.12, 0.65), mats.bridgeGlass, [0, topY + 1.12, bz - 0.06]);
  glassMesh.rotation.x = -0.10; // genuine forward-raked bridge windows to reduce sea glare!
  // Sweeping Overhanging Curved Bridge Roof Visor!
  addMesh(g, createRoundedDeckGeo(bw + 0.56, 0.18, bd + 0.76, 0.88), mats.white, [0, topY + 1.52, bz - 0.22]);
  addRailingPerimeter(g, mats.chrome, 0, topY + 1.61, bz - 0.10, bw + 0.20, bd + 0.26, 0.42);

  // Port (Red) & Starboard (Green) Bridge-Wing Navigation Lamps!
  const wingX = bw * 0.5 + 0.18;
  addMesh(g, UNIT_SPH, mats.glowRed, [-wingX, topY + 1.44, bz - bd * 0.36], [0.15, 0.15, 0.15], [0, 0, 0], false);
  addGlowHalo(g, 0xff2b24, [-wingX, topY + 1.44, bz - bd * 0.36], 1.75, 0.92);
  addMesh(g, UNIT_SPH, mats.glowGreen, [wingX, topY + 1.44, bz - bd * 0.36], [0.15, 0.15, 0.15], [0, 0, 0], false);
  addGlowHalo(g, 0x22ff6a, [wingX, topY + 1.44, bz - bd * 0.36], 1.75, 0.92);

  // Sculpted Aerodynamic Airfoil Funnel Stack behind the bridge!
  if (hasFunnel) {
    const fz = bz + bd * 0.5 + depth * 0.22;
    const fMat = new THREE.MeshPhysicalMaterial({ color: funnelColors[0], roughness: 0.34, metalness: 0.24, clearcoat: 0.4 });
    const fTopMat = new THREE.MeshStandardMaterial({ color: funnelColors[1], roughness: 0.45, metalness: 0.42 });
    const fh = Math.max(2.2, tierH * 1.65);
    const fw = Math.min(2.3, width * 0.34);
    const fd = Math.min(3.4, depth * 0.40);

    const funnel = new THREE.Group();
    funnel.position.set(0, topY + 0.05, fz);
    funnel.rotation.x = 0.16; // sleek maritime aft rake!
    addMesh(funnel, createAirfoilFunnelGeo(fw, fh * 0.85, fd), fMat, [0, 0, 0]);
    addMesh(funnel, createAirfoilFunnelGeo(fw * 0.92, fh * 0.24, fd * 0.92), fTopMat, [0, fh * 0.85, 0]);
    // Gleaming chrome exhaust uptakes + soot grille
    for (const ex of [-fw * 0.20, fw * 0.20]) {
      addMesh(funnel, UNIT_CYL, mats.chrome, [ex, fh * 1.18, 0.1], [fw * 0.11, 0.72, fw * 0.11]);
    }
    g.add(funnel);
  }

  // Radar Mast on Bridge Roof!
  if (radarsArr) {
    addRadarMast(g, mats.white, mats.darkMetal, mats.glowWhite, radarsArr, 0, topY + 1.60, bz, Math.max(3.1, width * 0.58), Math.max(2.2, width * 0.48));
  }

  parent.add(g);
  return { group: g, topY: y + topY + 1.60 };
}

// ============================================================================
// MAIN PUBLIC BUILDER: BUILDS ANY OF THE 12 SHIP CLASSES WITH LIVE NAMEPLATES!
// ============================================================================
export function createShip3D(shipClass, liveryHex = '#1c3352', shipName = 'CAP NOIR') {
  const root = new THREE.Group();
  const radars = [];
  const deckPointLights = [];
  const id = shipClass.id;
  const L = shipClass.length;
  const B = shipClass.beam;

  // Build PBR Materials for this vessel
  const hullTex = getHullSteelTextures(liveryHex);
  const hullMat = new THREE.MeshPhysicalMaterial({
    map: hullTex.map,
    bumpMap: hullTex.bumpMap,
    bumpScale: 0.04,
    roughnessMap: hullTex.roughnessMap,
    roughness: 0.48,
    metalness: 0.24,
    clearcoat: 0.30,
    clearcoatRoughness: 0.34,
    side: THREE.DoubleSide,
  });

  const antiFoulMat = new THREE.MeshPhysicalMaterial({
    map: getAntiFoulingTextures(),
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.65, // Wet glossy submerged waterline paint!
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide,
  });

  const cabinStdTex = getCabinWallTextures(false);
  const cabinFerryTex = getCabinWallTextures(true);
  const bridgeTex = getBridgeGlassTextures();

  const mats = {
    hull: hullMat,
    antiFoul: antiFoulMat,
    white: new THREE.MeshStandardMaterial({ color: 0xeef3f8, roughness: 0.38, metalness: 0.14 }),
    cream: new THREE.MeshStandardMaterial({ color: 0xf0e8d4, roughness: 0.45, metalness: 0.08 }),
    woodRail: new THREE.MeshStandardMaterial({ color: 0x9b6434, roughness: 0.42, metalness: 0.05 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xd0dce8, roughness: 0.2, metalness: 0.88 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x26313e, roughness: 0.45, metalness: 0.72 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x161a1f, roughness: 0.88, metalness: 0.04 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xe8611a, roughness: 0.36, metalness: 0.18 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0xf0b824, roughness: 0.38, metalness: 0.16 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc22b26, roughness: 0.4, metalness: 0.18 }),
    poolWater: new THREE.MeshPhysicalMaterial({
      color: 0x16c8e0, emissive: 0x0a6c88, emissiveIntensity: 0.85,
      roughness: 0.08, metalness: 0.05, clearcoat: 1.0,
    }),
    cabinWall: new THREE.MeshStandardMaterial({
      map: cabinStdTex.map, bumpMap: cabinStdTex.bumpMap, bumpScale: 0.03,
      emissive: new THREE.Color(0xffc86e), emissiveMap: cabinStdTex.emissiveMap, emissiveIntensity: 0.85,
      roughness: 0.42, metalness: 0.12,
    }),
    cabinFerry: new THREE.MeshStandardMaterial({
      map: cabinFerryTex.map, bumpMap: cabinFerryTex.bumpMap, bumpScale: 0.03,
      emissive: new THREE.Color(0xffcc78), emissiveMap: cabinFerryTex.emissiveMap, emissiveIntensity: 1.15,
      roughness: 0.34, metalness: 0.14,
    }),
    bridgeGlass: new THREE.MeshPhysicalMaterial({
      map: bridgeTex.map,
      emissive: new THREE.Color(0xffbe5c), emissiveMap: bridgeTex.emissiveMap, emissiveIntensity: 0.75,
      roughness: 0.06, metalness: 0.15, clearcoat: 1.0, clearcoatRoughness: 0.04,
    }),
    glowWarm: new THREE.MeshBasicMaterial({ color: 0xffe49c }),
    glowWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    glowRed: new THREE.MeshBasicMaterial({ color: 0xff2c24 }),
    glowGreen: new THREE.MeshBasicMaterial({ color: 0x24ff68 }),
    glowAmber: new THREE.MeshBasicMaterial({ color: 0xffaa22 }),
    woodDeck: new THREE.MeshStandardMaterial({ ...getDeckTextures('wood'), bumpScale: 0.04, roughness: 0.62, metalness: 0.05 }),
    steelGrayDeck: new THREE.MeshStandardMaterial({ ...getDeckTextures('steel_gray'), bumpScale: 0.035, roughness: 0.68, metalness: 0.2 }),
    steelRedDeck: new THREE.MeshStandardMaterial({ ...getDeckTextures('steel_red'), bumpScale: 0.035, roughness: 0.64, metalness: 0.18 }),
    steelGreenDeck: new THREE.MeshStandardMaterial({ ...getDeckTextures('steel_green'), bumpScale: 0.035, roughness: 0.58, metalness: 0.22 }),
    helideck: new THREE.MeshStandardMaterial({ ...getDeckTextures('helideck'), bumpScale: 0.025, roughness: 0.62, metalness: 0.15 }),
  };

  // Hull profile parameters per class
  const hullCfg = {
    trawler:   { draft: 1.5, fb: 1.55, sBow: 1.05, sSt: 0.12, sharp: 0.58, stW: 0.78, flare: 0.22, bulwark: 0.72, deck: mats.woodDeck, cap: mats.woodRail },
    tug:       { draft: 1.8, fb: 1.65, sBow: 0.85, sSt: 0.15, sharp: 0.45, stW: 0.86, flare: 0.14, bulwark: 0.78, deck: mats.steelGrayDeck, cap: mats.yellow },
    coaster:   { draft: 2.0, fb: 2.15, sBow: 1.15, sSt: 0.30, sharp: 0.65, stW: 0.72, flare: 0.16, bulwark: 0.62, deck: mats.steelGrayDeck, cap: mats.white },
    psv:       { draft: 2.2, fb: 2.35, sBow: 1.55, sSt: 0.18, sharp: 0.62, stW: 0.84, flare: 0.12, bulwark: 0.95, deck: mats.woodDeck, cap: mats.white, xBow: true },
    offshore:  { draft: 2.2, fb: 2.35, sBow: 1.55, sSt: 0.18, sharp: 0.62, stW: 0.84, flare: 0.12, bulwark: 0.95, deck: mats.woodDeck, cap: mats.white, xBow: true },
    roro:      { draft: 2.5, fb: 5.40, sBow: 0.65, sSt: 0.15, sharp: 0.56, stW: 0.90, flare: 0.08, bulwark: 0.45, deck: mats.steelGrayDeck, cap: mats.white },
    bulker:    { draft: 2.7, fb: 2.65, sBow: 1.10, sSt: 0.30, sharp: 0.66, stW: 0.72, flare: 0.15, bulwark: 0.58, deck: mats.steelRedDeck, cap: mats.white },
    ferry:     { draft: 2.5, fb: 3.10, sBow: 1.00, sSt: 0.22, sharp: 0.72, stW: 0.80, flare: 0.18, bulwark: 0.52, deck: mats.woodDeck, cap: mats.white },
    feeder:    { draft: 2.6, fb: 2.75, sBow: 1.15, sSt: 0.25, sharp: 0.68, stW: 0.76, flare: 0.18, bulwark: 0.55, deck: mats.steelGrayDeck, cap: mats.white },
    chem:      { draft: 2.7, fb: 2.60, sBow: 1.05, sSt: 0.25, sharp: 0.64, stW: 0.75, flare: 0.14, bulwark: 0.52, deck: mats.steelGreenDeck, cap: mats.white },
    container: { draft: 3.4, fb: 3.55, sBow: 1.35, sSt: 0.30, sharp: 0.70, stW: 0.78, flare: 0.22, bulwark: 0.60, deck: mats.steelGrayDeck, cap: mats.white },
    tanker:    { draft: 3.5, fb: 3.30, sBow: 1.15, sSt: 0.25, sharp: 0.60, stW: 0.78, flare: 0.14, bulwark: 0.58, deck: mats.steelRedDeck, cap: mats.white },
    lng:       { draft: 3.2, fb: 3.25, sBow: 1.25, sSt: 0.28, sharp: 0.66, stW: 0.76, flare: 0.18, bulwark: 0.60, deck: mats.steelGreenDeck, cap: mats.white },
  }[id] || { draft: 2.0, fb: 2.2, sBow: 1.0, sSt: 0.2, sharp: 0.6, stW: 0.76, flare: 0.15, bulwark: 0.6, deck: mats.steelGrayDeck, cap: mats.white };

  // Build Smooth Curved Lofted Hull!
  const hull = buildLoftedHull({
    length: L,
    beam: B,
    draft: hullCfg.draft,
    freeboard: hullCfg.fb,
    sheerBow: hullCfg.sBow,
    sheerStern: hullCfg.sSt,
    bowSharpness: hullCfg.sharp,
    sternWidth: hullCfg.stW,
    flare: hullCfg.flare,
    xBow: !!hullCfg.xBow,
    bulwarkH: hullCfg.bulwark,
    hullMat: mats.hull,
    antiFoulMat: mats.antiFoul,
    capRailMat: hullCfg.cap,
    deckMat: hullCfg.deck,
  });
  root.add(hull.group);

  // Bulbous Bow on medium & large commercial vessels (except trawler/tug/X-Bow)
  if (!['trawler', 'tug', 'psv', 'offshore'].includes(id)) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(B * 0.14, 16, 12), mats.antiFoul);
    bulb.scale.set(0.85, 0.95, 2.35);
    bulb.position.set(0, -hullCfg.draft * 0.45, -L * 0.505);
    root.add(bulb);
  }

  // Port & Starboard Bow Anchors (Stockless Flukes in Hawsepipes!)
  for (const side of [-1, 1]) {
    const ax = side * (hull.halfWidthAt(0.11, 0.86) + 0.06);
    const ay = hull.sheerAt(0.11) - 0.55;
    const az = hull.zAt(0.11, 0.86);
    addMesh(root, UNIT_BOX, mats.darkMetal, [ax, ay, az], [0.16, 0.55, 0.42], [0, side * 0.42, 0]);
  }

  // Helper to mount Warm Deck Work Floodlights (gives iconic uncode.ia golden deck glow!)
  function addDeckWorkLight(x, y, z, intensity = 5.5, distance = 12) {
    addMesh(root, UNIT_BOX, mats.glowWarm, [x, y, z], [0.34, 0.18, 0.22], [0, 0, 0], false);
    addGlowHalo(root, 0xffd27a, [x, y - 0.06, z], 2.2, 0.92);
    const pl = new THREE.PointLight(0xffb858, intensity, distance, 1.5);
    pl.position.set(x, y - 0.4, z);
    pl.userData.baseIntensity = intensity;
    root.add(pl);
    deckPointLights.push(pl);
    return pl;
  }

  // ==========================================================================
  // BESPOKE SUPERSTRUCTURES & DECK EQUIPMENT FOR EACH OF THE 12 SHIP CLASSES!
  // ==========================================================================
  const deckBaseY = hullCfg.fb;

  // Foredeck Anchor Windlass & Twin Mooring Bitts (Signature naval deck hardware!)
  const fz = -L * 0.36;
  const fy = hull.sheerAt(0.14);
  addMesh(root, UNIT_BOX, mats.darkMetal, [0, fy + 0.28, fz], [B * 0.24, 0.45, 0.72]);
  addMesh(root, UNIT_CYL, mats.chrome, [0, fy + 0.45, fz], [0.24, B * 0.32, 0.24], [0, 0, Math.PI * 0.5]);
  for (const sx of [-B * 0.24, B * 0.24]) {
    addMesh(root, UNIT_CYL, mats.darkMetal, [sx, fy + 0.22, fz - 0.5], [0.14, 0.42, 0.14]);
  }

  if (id === 'trawler') {
    // --- 1. CHALUTIER CÔTIER (Iconic Sculpted Curved Fishing Vessel!) ---
    const cz = -L * 0.14;
    addMesh(root, createRoundedDeckGeo(B * 0.60, 2.25, L * 0.26, 0.55), mats.cream, [0, deckBaseY + 1.12, cz]);
    const trGlass = addMesh(root, createRoundedDeckGeo(B * 0.56, 0.72, L * 0.27, 0.50), mats.bridgeGlass, [0, deckBaseY + 1.56, cz - 0.04]);
    trGlass.rotation.x = -0.08;
    // Curved overhanging wooden roof brow + handrail
    addMesh(root, createRoundedDeckGeo(B * 0.70, 0.18, L * 0.32, 0.62), mats.white, [0, deckBaseY + 2.34, cz - 0.12]);
    // Mounted Red/White Lifebuoy Ring + SOLAS Life-raft pod
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.09, 10, 18), mats.orange);
    ring.position.set(-B * 0.14, deckBaseY + 1.2, cz + L * 0.135);
    root.add(ring);
    addLifeRaftPods(root, mats.white, mats.darkMetal, 1, B * 0.26, deckBaseY + 2.66, cz + 0.4, 1);

    // Massive Twin-Drum Steel Cable Trawl Winch on Open Aft Working Deck!
    const wz = L * 0.18;
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.32, wz], [B * 0.56, 0.55, 1.35]);
    addMesh(root, UNIT_CYL, mats.chrome, [0, deckBaseY + 0.86, wz], [0.58, B * 0.48, 0.58], [0, 0, Math.PI * 0.5]);
    for (const fx of [-B * 0.24, 0, B * 0.24]) {
      addMesh(root, UNIT_CYL, mats.yellow, [fx, deckBaseY + 0.86, wz], [0.68, 0.10, 0.68], [0, 0, Math.PI * 0.5]);
    }
    for (let i = -2; i <= 2; i++) {
      addMesh(root, UNIT_SPH, mats.orange, [i * 0.36, deckBaseY + 1.36, wz], [0.16, 0.16, 0.16]);
    }

    // Sturdy Steel Aft Trawling A-Frame Gantry with Twin Golden Work Floodlights!
    const gz = L * 0.34;
    const gx = B * 0.38;
    const gy = deckBaseY + 2.75;
    addWireSegment(root, mats.yellow, [-gx, deckBaseY, gz], [-gx * 0.88, gy, gz - 0.35], 0.10);
    addWireSegment(root, mats.yellow, [ gx, deckBaseY, gz], [ gx * 0.88, gy, gz - 0.35], 0.10);
    addWireSegment(root, mats.yellow, [-gx * 0.92, gy, gz - 0.35], [ gx * 0.92, gy, gz - 0.35], 0.11);
    addWireSegment(root, mats.darkMetal, [-gx * 0.88, gy, gz - 0.35], [-gx, deckBaseY + 0.4, gz - 2.2], 0.045);
    addWireSegment(root, mats.darkMetal, [ gx * 0.88, gy, gz - 0.35], [ gx, deckBaseY + 0.4, gz - 2.2], 0.045);

    addDeckWorkLight(-gx * 0.62, gy - 0.12, gz - 0.35, 6.5, 14);
    addDeckWorkLight( gx * 0.62, gy - 0.12, gz - 0.35, 6.5, 14);

    addMesh(root, UNIT_SPH, mats.glowRed, [-B * 0.36, deckBaseY + 2.38, cz], [0.12, 0.12, 0.12], [0, 0, 0], false);
    addGlowHalo(root, 0xff2b24, [-B * 0.36, deckBaseY + 2.38, cz], 1.5, 0.95);
    addMesh(root, UNIT_SPH, mats.glowGreen, [B * 0.36, deckBaseY + 2.38, cz], [0.12, 0.12, 0.12], [0, 0, 0], false);
    addGlowHalo(root, 0x22ff6a, [B * 0.36, deckBaseY + 2.38, cz], 1.5, 0.95);
    addRadarMast(root, mats.woodRail, mats.darkMetal, mats.glowWhite, radars, 0, deckBaseY + 2.42, cz, 4.4, 2.4);
    addWireSegment(root, mats.darkMetal, [0, deckBaseY + 6.4, cz], [-B * 0.45, deckBaseY + 0.7, cz + 1.2], 0.022);
    addWireSegment(root, mats.darkMetal, [0, deckBaseY + 6.4, cz], [ B * 0.45, deckBaseY + 0.7, cz + 1.2], 0.022);
    addWireSegment(root, mats.darkMetal, [0, deckBaseY + 6.4, cz], [0, hull.sheerAt(0.04) + 0.7, -L * 0.47], 0.024);

    addTireFender(root, mats.rubber, -B * 0.30, deckBaseY - 0.15, L * 0.505, 0.42, 0);
    addTireFender(root, mats.rubber,  B * 0.30, deckBaseY - 0.15, L * 0.505, 0.42, 0);
    for (const tz of [-1.2, 1.4, 3.8]) {
      addTireFender(root, mats.rubber, -hull.halfWidthAt((tz + L * 0.5) / L, 0.85) - 0.12, deckBaseY - 0.2, tz, 0.36);
      addTireFender(root, mats.rubber,  hull.halfWidthAt((tz + L * 0.5) / L, 0.85) + 0.12, deckBaseY - 0.2, tz, 0.36);
    }

  } else if (id === 'tug') {
    // --- 2. REMORQUEUR ASD HAUTURIER (Sculpted Damen/Abeille Harbor Tug!) ---
    const bowFender = new THREE.Mesh(new THREE.TorusGeometry(B * 0.42, 0.42, 12, 24, Math.PI), mats.rubber);
    bowFender.rotation.x = Math.PI * 0.5;
    bowFender.rotation.z = Math.PI;
    bowFender.position.set(0, deckBaseY + 0.35, -L * 0.30);
    bowFender.castShadow = true;
    root.add(bowFender);
    for (const tz of [-2.4, 0.0, 2.4, 4.6]) {
      const t = (tz + L * 0.5) / L;
      const w = hull.halfWidthAt(t, 0.85) + 0.18;
      addTireFender(root, mats.rubber, -w, deckBaseY - 0.15, tz, 0.46);
      addTireFender(root, mats.rubber,  w, deckBaseY - 0.15, tz, 0.46);
    }

    // Curved Two-Tier Forward Deckhouse + 360° Slanted Panoramic Damen Bridge!
    const bz = -L * 0.10;
    addMesh(root, createRoundedDeckGeo(B * 0.64, 2.1, L * 0.36, 0.68), mats.cabinWall, [0, deckBaseY + 1.05, bz]);
    addMesh(root, createRoundedDeckGeo(B * 0.70, 0.16, L * 0.40, 0.75), mats.white, [0, deckBaseY + 2.16, bz]);
    // Panoramic Curved Bridge Cab
    addMesh(root, createRoundedDeckGeo(B * 0.52, 1.02, L * 0.25, 0.58), mats.white, [0, deckBaseY + 2.74, bz - 0.2]);
    const tugGlass = addMesh(root, createRoundedDeckGeo(B * 0.55, 0.66, L * 0.27, 0.60), mats.bridgeGlass, [0, deckBaseY + 3.06, bz - 0.22]);
    tugGlass.rotation.x = -0.09;
    addMesh(root, createRoundedDeckGeo(B * 0.64, 0.16, L * 0.32, 0.68), mats.white, [0, deckBaseY + 3.46, bz - 0.24]);
    addRailingPerimeter(root, mats.chrome, 0, deckBaseY + 3.55, bz - 0.24, B * 0.54, L * 0.24, 0.4);
    addLifeRaftPods(root, mats.white, mats.darkMetal, -1, B * 0.34, deckBaseY + 2.45, bz + 0.5, 1);
    addLifeRaftPods(root, mats.white, mats.darkMetal,  1, B * 0.34, deckBaseY + 2.45, bz + 0.5, 1);

    // Iconic Twin Sculpted Airfoil Exhaust Funnels!
    for (const side of [-1, 1]) {
      const f = new THREE.Group();
      f.position.set(side * B * 0.24, deckBaseY + 2.18, bz + L * 0.16);
      f.rotation.x = 0.16;
      addMesh(f, createAirfoilFunnelGeo(0.76, 2.25, 1.25), mats.darkMetal, [0, 0, 0]);
      addMesh(f, createAirfoilFunnelGeo(0.80, 0.46, 1.30), mats.orange, [0, 1.32, 0]);
      addMesh(f, UNIT_CYL, mats.chrome, [0, 2.48, 0], [0.16, 0.68, 0.16]);
      root.add(f);
    }

    // Dual Red FiFi Fire-Fighting Water Monitors on Bridge Roof!
    for (const side of [-1, 1]) {
      addMesh(root, UNIT_CYL, mats.red, [side * 0.95, deckBaseY + 3.85, bz - 1.1], [0.12, 0.65, 0.12]);
      addMesh(root, UNIT_CYL, mats.red, [side * 0.95, deckBaseY + 4.18, bz - 1.55], [0.10, 0.95, 0.10], [Math.PI * 0.44, 0, 0]);
    }

    // Heavy Aft Towing Winch + Steel Hawser Drum + Yellow Towing Arch!
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.45, L * 0.22], [B * 0.46, 0.85, 1.65]);
    addMesh(root, UNIT_CYL, mats.chrome, [0, deckBaseY + 1.05, L * 0.22], [0.58, B * 0.34, 0.58], [0, 0, Math.PI * 0.5]);
    // Yellow Tow-Hook Gob-Eye Arch
    addWireSegment(root, mats.yellow, [-B * 0.32, deckBaseY, L * 0.36], [-B * 0.28, deckBaseY + 1.35, L * 0.36], 0.12);
    addWireSegment(root, mats.yellow, [ B * 0.32, deckBaseY, L * 0.36], [ B * 0.28, deckBaseY + 1.35, L * 0.36], 0.12);
    addWireSegment(root, mats.yellow, [-B * 0.28, deckBaseY + 1.35, L * 0.36], [ B * 0.28, deckBaseY + 1.35, L * 0.36], 0.12);

    // Nav lights, radar mast & warm aft working deck floodlights!
    addMesh(root, UNIT_SPH, mats.glowRed, [-B * 0.32, deckBaseY + 3.45, bz - 0.8], [0.14, 0.14, 0.14], [0, 0, 0], false);
    addGlowHalo(root, 0xff2b24, [-B * 0.32, deckBaseY + 3.45, bz - 0.8], 1.7, 0.95);
    addMesh(root, UNIT_SPH, mats.glowGreen, [B * 0.32, deckBaseY + 3.45, bz - 0.8], [0.14, 0.14, 0.14], [0, 0, 0], false);
    addGlowHalo(root, 0x22ff6a, [B * 0.32, deckBaseY + 3.45, bz - 0.8], 1.7, 0.95);
    addRadarMast(root, mats.white, mats.darkMetal, mats.glowWhite, radars, 0, deckBaseY + 3.55, bz - 0.2, 3.8, 2.4);
    addDeckWorkLight(-B * 0.18, deckBaseY + 3.3, bz + L * 0.15, 8.5, 14);
    addDeckWorkLight( B * 0.18, deckBaseY + 3.3, bz + L * 0.15, 8.5, 14);

  } else if (id === 'coaster') {
    // --- 3. CABOTEUR POLYVALENT ---
    // Two ribbed MacGregor Cargo Hatch Covers
    for (const hz of [-L * 0.18, L * 0.08]) {
      addMesh(root, UNIT_BOX, mats.red, [0, deckBaseY + 0.65, hz], [B * 0.68, 1.25, L * 0.22]);
      addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 1.32, hz], [B * 0.64, 0.14, L * 0.20]);
    }
    // Two Articulated Port-Side Hydraulic Cranes
    addDeckCrane(root, mats.orange, mats.darkMetal, -B * 0.34, deckBaseY + 0.1, -L * 0.05, 5.2, 0.35);
    addDeckCrane(root, mats.orange, mats.darkMetal, -B * 0.34, deckBaseY + 0.1,  L * 0.20, 5.2, -0.25);

    addSculptedBridge(root, mats, {
      y: deckBaseY, z: L * 0.35, width: B * 0.78, depth: L * 0.17,
      tiers: 2, wingSpan: 1.4, funnelColors: [0xd43028, 0x1a2638], radarsArr: radars,
    });
    addDeckWorkLight(0, deckBaseY + 3.2, L * 0.24, 7.0, 18);

  } else if (id === 'psv' || id === 'offshore') {
    // --- 4. OFFSHORE PSV X-BOW + HÉLIPORT ---
    // Sleek Forward Panoramic Bridge behind the Ulstein X-Bow!
    const bz = -L * 0.22;
    const br = addSculptedBridge(root, mats, {
      y: deckBaseY + 0.4, z: bz, width: B * 0.76, depth: L * 0.20,
      tiers: 2, wingSpan: 1.2, hasFunnel: false, radarsArr: radars,
    });
    // Twin slim vertical exhaust stacks aft of bridge
    for (const sx of [-B * 0.24, B * 0.24]) {
      addMesh(root, UNIT_CYL, mats.orange, [sx, deckBaseY + 3.4, bz + L * 0.12], [0.34, 4.2, 0.34]);
      addMesh(root, UNIT_CYL, mats.chrome, [sx, deckBaseY + 5.6, bz + L * 0.12], [0.22, 0.6, 0.22]);
    }
    // Iconic Raised Octagonal Green/Yellow HELIDECK over the X-Bow!
    const hy = br.topY + 0.35;
    const hz = -L * 0.37;
    const hRad = B * 0.48;
    const heliDisc = new THREE.Mesh(new THREE.CylinderGeometry(hRad, hRad * 0.94, 0.32, 8), mats.helideck);
    heliDisc.position.set(0, hy, hz);
    heliDisc.castShadow = true;
    heliDisc.receiveShadow = true;
    root.add(heliDisc);
    // Steel support trusses under helideck
    for (const sx of [-hRad * 0.55, hRad * 0.55]) {
      addWireSegment(root, mats.darkMetal, [sx, deckBaseY + 1.2, hz + 1.2], [sx, hy - 0.15, hz], 0.14);
      addWireSegment(root, mats.darkMetal, [sx * 0.7, deckBaseY + 1.4, hz - 1.2], [sx * 0.8, hy - 0.15, hz - 0.6], 0.14);
    }
    // 8 Glowing Amber Perimeter Landing Lights around Helideck!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lx = Math.cos(a) * (hRad + 0.12), lz = hz + Math.sin(a) * (hRad + 0.12);
      addMesh(root, UNIT_SPH, mats.glowAmber, [lx, hy + 0.2, lz], [0.11, 0.11, 0.11], [0, 0, 0], false);
      addGlowHalo(root, 0xffaa22, [lx, hy + 0.22, lz], 1.1, 0.85);
    }

    // Massive Open Teak Aft Supply Deck with Subsea Pipe Cargo & Red Offshore Crane!
    for (let p = -2; p <= 2; p++) {
      addMesh(root, UNIT_CYL, mats.orange, [p * 0.52 - 0.8, deckBaseY + 0.42, L * 0.18], [0.22, L * 0.34, 0.22], [Math.PI * 0.5, 0, 0]);
    }
    // Two Offshore Equipment Containers on starboard aft deck
    const cTex0 = getContainerTextures(1);
    const cMat0 = new THREE.MeshStandardMaterial({ ...cTex0, bumpScale: 0.04, roughness: 0.5 });
    addMesh(root, UNIT_BOX, cMat0, [B * 0.22, deckBaseY + 0.9, L * 0.14], [1.7, 1.7, 3.6]);
    addDeckCrane(root, mats.red, mats.darkMetal, B * 0.34, deckBaseY + 0.1, L * 0.32, 6.2, -0.8);
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.42, deckBaseY + 2.8, bz + 0.5, 2.4);
    addDeckWorkLight(-B * 0.2, deckBaseY + 3.8, bz + L * 0.12, 9.0, 20);
    addDeckWorkLight( B * 0.2, deckBaseY + 3.8, bz + L * 0.12, 9.0, 20);

  } else if (id === 'roro') {
    // --- 5. ROULIER VOITURIER RO-RO (Sleek Car Carrier PCTC!) ---
    // Towering enclosed aerodynamic car-deck superstructure
    addMesh(root, UNIT_BOX, mats.white, [0, deckBaseY + 1.05, 0.4], [B * 0.88, 2.1, L * 0.78]);
    // Recessed side dark ventilation louver strips
    for (const side of [-1, 1]) {
      for (let i = -3; i <= 3; i++) {
        addMesh(root, UNIT_BOX, mats.darkMetal, [side * (B * 0.445), deckBaseY + 1.1, i * (L * 0.10)], [0.08, 0.75, L * 0.06]);
      }
    }
    // Wrap-around Top Navigation Bridge forward!
    addSculptedBridge(root, mats, {
      y: deckBaseY + 2.1, z: -L * 0.26, width: B * 0.82, depth: L * 0.16,
      tiers: 1, wingSpan: 1.8, hasFunnel: false, radarsArr: radars,
    });
    // Aft sleek funnel
    addMesh(root, UNIT_BOX, mats.orange, [0, deckBaseY + 3.3, L * 0.34], [B * 0.28, 2.8, L * 0.12], [0.16, 0, 0]);
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 4.8, L * 0.36], [B * 0.26, 0.55, L * 0.11], [0.16, 0, 0]);
    // Iconic Angled Hydraulic Stern Vehicle Loading Ramp + Steel Lift Cables!
    addMesh(root, UNIT_BOX, mats.yellow, [B * 0.14, deckBaseY - 0.6, L * 0.50], [B * 0.42, 4.4, 0.34], [0.32, 0.14, 0]);
    addWireSegment(root, mats.darkMetal, [B * 0.32, deckBaseY + 2.1, L * 0.44], [B * 0.32, deckBaseY + 0.6, L * 0.56], 0.05);
    addWireSegment(root, mats.darkMetal, [-B * 0.04, deckBaseY + 2.1, L * 0.44], [-B * 0.04, deckBaseY + 0.6, L * 0.56], 0.05);
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.47, deckBaseY + 1.2, L * 0.22, 2.6);
    addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.47, deckBaseY + 1.2, L * 0.22, 2.6);
    addDeckWorkLight(0, deckBaseY + 2.2, L * 0.44, 7.5, 16);

  } else if (id === 'bulker') {
    // --- 6. VRAQUIER PANAMAX (5 Holds + 4 Towering Cranes!) ---
    const holds = 5;
    const zStart = -L * 0.33, zEnd = L * 0.21;
    const step = (zEnd - zStart) / holds;
    for (let i = 0; i < holds; i++) {
      const hz = zStart + (i + 0.5) * step;
      addMesh(root, UNIT_BOX, mats.red, [0, deckBaseY + 0.72, hz], [B * 0.70, 1.35, step * 0.74]);
      addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 1.46, hz], [B * 0.64, 0.22, step * 0.68]);
      // 4 Tall Lattice-Boom Bulk Cranes between cargo holds!
      if (i < holds - 1) {
        addDeckCrane(root, mats.yellow, mats.darkMetal, 0, deckBaseY + 0.1, hz + step * 0.5, 6.2, i % 2 === 0 ? 0.18 : -0.18);
      }
    }
    addSculptedBridge(root, mats, {
      y: deckBaseY, z: L * 0.35, width: B * 0.76, depth: L * 0.17,
      tiers: 3, wingSpan: 2.0, funnelColors: [0xd96b1f, 0x162232], radarsArr: radars,
    });
    // Free-fall orange lifeboat angled on stern ramp!
    addMesh(root, UNIT_BOX, mats.orange, [0, deckBaseY + 2.2, L * 0.46], [1.1, 1.0, 2.8], [-0.45, 0, 0]);
    addDeckWorkLight(0, deckBaseY + 4.4, L * 0.24, 7.0, 20);

  } else if (id === 'ferry') {
    // --- 7. GRAND FERRY MÉDITERRANÉEN (Streamlined Luxury Cruise-Ferry Marseille–Alger!) ---
    // Curved Aerodynamic Multi-Deck White & Reflective Panoramic Glass Superstructure!
    addMesh(root, createRoundedDeckGeo(B * 0.88, 2.75, L * 0.74, 1.35), mats.cabinFerry, [0, deckBaseY + 1.38, -L * 0.02]);
    addMesh(root, createRoundedDeckGeo(B * 0.92, 0.20, L * 0.77, 1.45), mats.white, [0, deckBaseY + 2.86, -L * 0.02]);
    addMesh(root, createRoundedDeckGeo(B * 0.80, 2.10, L * 0.60, 1.25), mats.cabinFerry, [0, deckBaseY + 4.02, -L * 0.06]);
    addMesh(root, createRoundedDeckGeo(B * 0.84, 0.20, L * 0.64, 1.35), mats.white, [0, deckBaseY + 5.18, -L * 0.06]);
    addRailingPerimeter(root, mats.chrome, 0, deckBaseY + 5.28, -L * 0.06, B * 0.76, L * 0.56, 0.45);

    // Terraced Aft Lido Deck with Glowing Turquoise Pool & Curved Glass Windscreen!
    addMesh(root, createRoundedDeckGeo(B * 0.46, 0.30, L * 0.14, 0.65), mats.white, [0, deckBaseY + 3.08, L * 0.29]);
    addMesh(root, createRoundedDeckGeo(B * 0.36, 0.10, L * 0.10, 0.48), mats.poolWater, [0, deckBaseY + 3.24, L * 0.29]);
    addDeckWorkLight(0, deckBaseY + 4.8, L * 0.28, 5.5, 16);

    // Forward Panoramic Aerodynamic Bridge with Wide Cantilevered Wings!
    addSculptedBridge(root, mats, {
      y: deckBaseY + 5.22, z: -L * 0.27, width: B * 0.76, depth: L * 0.16,
      tiers: 1, wingSpan: 3.4, hasFunnel: false, isFerry: true, radarsArr: radars,
    });

    // Twin Sculpted Airfoil Cruise-Ferry Funnels with Swept Wing Fins (Corsica / Algérie Ferries style!)
    const fRed = new THREE.MeshPhysicalMaterial({ color: 0xc92a24, roughness: 0.30, metalness: 0.22, clearcoat: 0.55 });
    for (const side of [-1, 1]) {
      const f = new THREE.Group();
      f.position.set(side * B * 0.20, deckBaseY + 5.25, L * 0.07);
      f.rotation.x = 0.24;
      addMesh(f, createAirfoilFunnelGeo(1.35, 2.75, 3.6), fRed, [0, 0, 0]);
      addMesh(f, createAirfoilFunnelGeo(2.05, 0.32, 2.1), mats.white, [0, 2.70, 0.15]); // aerodynamic wing!
      addMesh(f, UNIT_CYL, mats.chrome, [0, 3.15, 0.1], [0.22, 0.72, 0.22]);
      root.add(f);
    }
    // Enclosed cruise lifeboats + SOLAS white life-raft canisters along promenade!
    for (const side of [-1, 1]) {
      for (const lz of [-L * 0.12, L * 0.04, L * 0.18]) {
        addLifeboat(root, mats.orange, mats.darkMetal, side, B * 0.45, deckBaseY + 2.72, lz, 2.5);
      }
      addLifeRaftPods(root, mats.white, mats.darkMetal, side, B * 0.43, deckBaseY + 5.55, L * 0.14, 3);
    }

  } else if (id === 'feeder' || id === 'container') {
    // --- 8 & 10. PORTE-CONTENEURS (FEEDER & COLOSSAL ULCV GÉANT 366m!) ---
    const isULCV = id === 'container';
    const cCount = getContainerLineCount();
    const contMats = [];
    for (let i = 0; i < cCount; i++) {
      const ct = getContainerTextures(i);
      contMats.push(new THREE.MeshStandardMaterial({ map: ct.map, bumpMap: ct.bumpMap, bumpScale: 0.04, roughness: 0.52, metalness: 0.22 }));
    }

    // Flared Bow Wave-Breaker Shield
    addMesh(root, UNIT_BOX, mats.white, [0, hull.sheerAt(0.08) + 0.9, -L * 0.41], [B * 0.55, 1.65, 0.45], [-0.28, 0, 0]);

    // Multi-Bay Corrugated Shipping Container Stacks!
    const bays = isULCV ? 8 : 4;
    const cols = isULCV ? 6 : 4;
    const tiersMax = isULCV ? 5 : 3;
    const cw = (B * 0.84) / cols;
    const ch = isULCV ? 1.05 : 0.92;
    const zStart = -L * 0.36;
    const zEnd = isULCV ? L * 0.40 : L * 0.22;
    const bayStep = (zEnd - zStart) / bays;
    const bridgeBay = isULCV ? 2 : -1; // ULCV has iconic Twin-Island Midship Bridge!

    for (let b = 0; b < bays; b++) {
      if (b === bridgeBay || (isULCV && b === 6)) continue; // reserve bays for ULCV twin islands!
      const bz = zStart + (b + 0.5) * bayStep;
      for (let c = 0; c < cols; c++) {
        const cx = -((cols - 1) * 0.5) * cw + c * cw;
        // Taper bow bay width cleanly to fit flared hull
        if (b === 0 && (c === 0 || c === cols - 1)) continue;
        const hTiers = tiersMax - ((b === 0 || b === bays - 1) ? 1 : 0) - ((b + c) % 3 === 0 ? 1 : 0);
        for (let t = 0; t < hTiers; t++) {
          const mat = contMats[(b * 5 + c * 3 + t * 2) % cCount];
          addMesh(root, UNIT_BOX, mat, [cx, deckBaseY + (t + 0.5) * ch + 0.08, bz], [cw * 0.91, ch * 0.93, bayStep * 0.84]);
        }
      }
    }

    if (isULCV) {
      // Iconic CMA CGM / Maersk Twin-Island Towering Bridge (Forward-Midship) + Separate Aft Funnel Island!
      const midZ = zStart + (bridgeBay + 0.5) * bayStep;
      addSculptedBridge(root, mats, {
        y: deckBaseY, z: midZ, width: B * 0.86, depth: bayStep * 0.92,
        tiers: 5, wingSpan: 3.4, hasFunnel: false, radarsArr: radars,
      });
      // Separate Aft Scrubber & Twin-Funnel Island
      const aftZ = zStart + 6.5 * bayStep;
      addMesh(root, UNIT_BOX, mats.white, [0, deckBaseY + 2.8, aftZ], [B * 0.44, 5.6, bayStep * 0.82]);
      addMesh(root, UNIT_BOX, mats.hull, [0, deckBaseY + 6.4, aftZ], [B * 0.34, 2.4, bayStep * 0.62]);
      addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 7.8, aftZ], [B * 0.32, 0.55, bayStep * 0.58]);
      addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.47, deckBaseY + 3.2, midZ, 2.8);
      addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.47, deckBaseY + 3.2, midZ, 2.8);
      addDeckWorkLight(0, deckBaseY + 6.2, midZ - bayStep * 0.6, 8.5, 24);
    } else {
      addSculptedBridge(root, mats, {
        y: deckBaseY, z: L * 0.35, width: B * 0.82, depth: L * 0.16,
        tiers: 3, wingSpan: 2.2, funnelColors: [0x1c4a8a, 0x101824], radarsArr: radars,
      });
      addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.45, deckBaseY + 2.8, L * 0.35, 2.4);
      addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.45, deckBaseY + 2.8, L * 0.35, 2.4);
      addDeckWorkLight(0, deckBaseY + 4.2, L * 0.24, 7.5, 18);
    }

  } else if (id === 'chem' || id === 'tanker') {
    // --- 9 & 11. CHIMIQUIER INOX & SUPERTANKER VLCC 330m ---
    const isVLCC = id === 'tanker';
    // Elevated Central Steel Catwalk Spine running bow-to-stern!
    addMesh(root, UNIT_BOX, mats.chrome, [0, deckBaseY + 1.05, -L * 0.06], [isVLCC ? 1.1 : 0.85, 0.14, L * 0.66]);
    for (let i = -5; i <= 5; i++) {
      addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.52, -L * 0.06 + i * (L * 0.06)], [0.8, 1.05, 0.14]);
    }
    // Gleaming Longitudinal Oil/Chemical Pipeline Manifolds!
    const pipeMat = isVLCC ? mats.darkMetal : mats.chrome;
    for (const px of [-B * 0.22, -B * 0.14, B * 0.14, B * 0.22]) {
      addMesh(root, UNIT_CYL, pipeMat, [px, deckBaseY + 0.42, -L * 0.06], [isVLCC ? 0.24 : 0.16, L * 0.64, isVLCC ? 0.24 : 0.16], [Math.PI * 0.5, 0, 0]);
    }
    // Transverse Cargo Manifold Valve Station Midships!
    addMesh(root, UNIT_BOX, mats.yellow, [0, deckBaseY + 0.72, -L * 0.04], [B * 0.78, 0.65, 2.2]);
    addDeckCrane(root, mats.yellow, mats.darkMetal, -B * 0.34, deckBaseY + 0.1, -L * 0.04, 5.0, 0.4);
    if (isVLCC) {
      addDeckCrane(root, mats.yellow, mats.darkMetal, B * 0.34, deckBaseY + 0.1, -L * 0.04, 5.0, -0.4);
      // Authentic VLCC Deck Helipad Circle (`H`) painted aft-port!
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.26, B * 0.26, 0.12, 24), mats.helideck);
      pad.position.set(-B * 0.16, deckBaseY + 0.10, L * 0.16);
      pad.receiveShadow = true;
      root.add(pad);
    }

    addSculptedBridge(root, mats, {
      y: deckBaseY, z: L * 0.36, width: B * 0.72, depth: L * 0.16,
      tiers: isVLCC ? 4 : 3, wingSpan: isVLCC ? 2.8 : 1.8,
      funnelColors: isVLCC ? [0xb82222, 0x101824] : [0x1c7a52, 0x101824], radarsArr: radars,
    });
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.42, deckBaseY + 3.0, L * 0.36, 2.6);
    addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.42, deckBaseY + 3.0, L * 0.36, 2.6);
    addDeckWorkLight(0, deckBaseY + 5.2, L * 0.24, 8.0, 22);

  } else if (id === 'lng') {
    // --- 12. MÉTHANIER GNL GÉANT (4 Glossy Pearl-White Moss Spheres!) ---
    const mossMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f8fc, roughness: 0.18, metalness: 0.18, clearcoat: 0.85, clearcoatRoughness: 0.14,
    });
    const sphereR = Math.min(B * 0.38, L * 0.088);
    const zStart = -L * 0.30, zEnd = L * 0.18;
    for (let i = 0; i < 4; i++) {
      const sz = zStart + (i / 3) * (zEnd - zStart);
      // Giant gleaming Moss spherical cryogenic tank!
      const sph = new THREE.Mesh(new THREE.SphereGeometry(sphereR, 24, 18), mossMat);
      sph.position.set(0, deckBaseY + sphereR * 0.52, sz);
      sph.castShadow = true;
      sph.receiveShadow = true;
      root.add(sph);
      // Metallic equatorial ring collar + top cryogenic dome cap
      const ring = new THREE.Mesh(new THREE.TorusGeometry(sphereR * 1.01, 0.18, 10, 28), mats.chrome);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, deckBaseY + sphereR * 0.52, sz);
      root.add(ring);
      addMesh(root, UNIT_CYL, mats.chrome, [0, deckBaseY + sphereR * 1.54, sz], [sphereR * 0.26, 0.55, sphereR * 0.26]);
    }
    // Elevated silver cryogenic pipe-rack catwalk linking all 4 Moss spheres!
    addMesh(root, UNIT_BOX, mats.chrome, [0, deckBaseY + sphereR * 1.62, (zStart + zEnd) * 0.5], [1.1, 0.22, (zEnd - zStart) + 2.0]);
    addSculptedBridge(root, mats, {
      y: deckBaseY, z: L * 0.36, width: B * 0.78, depth: L * 0.16,
      tiers: 4, wingSpan: 2.6, funnelColors: [0x1c78c0, 0x101824], radarsArr: radars,
    });
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.44, deckBaseY + 3.2, L * 0.36, 2.6);
    addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.44, deckBaseY + 3.2, L * 0.36, 2.6);
    addDeckWorkLight(0, deckBaseY + 5.0, L * 0.24, 8.5, 24);
  }

  // ==========================================================================
  // LIVE PAINTED SHIP NAMEPLATES (Stern Transom + Port/Starboard Bow Cheeks!)
  // ==========================================================================
  const nameplateMat = new THREE.MeshBasicMaterial({
    map: createNameplateTexture(shipName, 'transparent', '#f8f5ea'),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  // 1) Stern Transom Nameplate (Bold & Iconic like UNCODE in 4/6-6/6!)
  const sternW = Math.min(B * 0.56, 4.4);
  const sternH = sternW * 0.20;
  const sternZ = hull.zAt(1, 0.80) + 0.09;
  const sternY = hull.sheerAt(1) - sternH * 0.74;
  const sternPlate = new THREE.Mesh(new THREE.PlaneGeometry(sternW, sternH), nameplateMat);
  sternPlate.position.set(0, sternY, sternZ);
  root.add(sternPlate);

  // 2) Port & Starboard Bow Cheek Nameplates (Flush against hull sheer!)
  const bowW = Math.min(L * 0.15, 4.8);
  const bowH = bowW * 0.19;
  for (const side of [-1, 1]) {
    const tBow = 0.24;
    const x1 = side * hull.halfWidthAt(tBow - 0.03, 0.84);
    const z1 = hull.zAt(tBow - 0.03, 0.84);
    const x2 = side * hull.halfWidthAt(tBow + 0.03, 0.84);
    const z2 = hull.zAt(tBow + 0.03, 0.84);
    const ang = Math.atan2(x2 - x1, z2 - z1);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(bowW, bowH), nameplateMat);
    plate.position.set((x1 + x2) * 0.5 + side * 0.08, hull.sheerAt(tBow) - bowH * 0.72, (z1 + z2) * 0.5);
    plate.rotation.y = side === 1 ? (Math.PI * 0.5 - ang) : (-Math.PI * 0.5 - ang);
    root.add(plate);
  }

  // ==========================================================================
  // AAA UNIVERSAL MARITIME DETAILING (Bow Anchors, Deck Railings, Lifebuoys,
  // Volumetric Night Searchlight Beam & Funnel Exhaust Smoke Anchors!)
  // ==========================================================================
  // 1) Twin Bow Anchors tucked into Port & Starboard Hawsepipes
  for (const side of [-1, 1]) {
    const tA = 0.14;
    const ax = side * (hull.halfWidthAt(tA, 0.72) + 0.06);
    const az = hull.zAt(tA, 0.72);
    const ay = hull.sheerAt(tA) - 0.78;
    const anchorG = new THREE.Group();
    anchorG.position.set(ax, ay, az);
    anchorG.rotation.y = side * 0.25;
    addMesh(anchorG, UNIT_CYL, mats.darkMetal, [0, 0.34, 0], [0.18, 0.26, 0.18], [0, 0, side * 1.2], false);
    addMesh(anchorG, UNIT_BOX, mats.darkMetal, [0, -0.05, 0], [0.10, 0.65, 0.10], [0, 0, 0], false);
    addMesh(anchorG, UNIT_BOX, mats.darkMetal, [0, -0.34, 0], [0.10, 0.16, 0.56], [0, 0, 0], false);
    addMesh(anchorG, UNIT_BOX, mats.darkMetal, [0, -0.22, -0.24], [0.10, 0.28, 0.10], [0.35, 0, 0], false);
    addMesh(anchorG, UNIT_BOX, mats.darkMetal, [0, -0.22,  0.24], [0.10, 0.28, 0.10], [-0.35, 0, 0], false);
    root.add(anchorG);
  }

  // 2) Crisp White Deck Safety Railings & Orange Lifebuoy Rings along Bulwarks
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.25 });
  const ringGeo = new THREE.TorusGeometry(0.24, 0.065, 8, 16);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  for (const side of [-1, 1]) {
    for (let s = 0; s < 5; s++) {
      const t0 = 0.20 + s * 0.14;
      const t1 = Math.min(0.90, t0 + 0.14);
      const x0 = side * (hull.halfWidthAt(t0, 0.96) - 0.10);
      const z0 = hull.zAt(t0, 0.96);
      const y0 = hull.sheerAt(t0) + 0.42;
      const x1 = side * (hull.halfWidthAt(t1, 0.96) - 0.10);
      const z1 = hull.zAt(t1, 0.96);
      const y1 = hull.sheerAt(t1) + 0.42;
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len > 0.4) {
        const rail = new THREE.Mesh(UNIT_BOX, railMat);
        rail.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
        rail.scale.set(0.05, 0.05, len);
        rail.rotation.y = Math.atan2(x1 - x0, z1 - z0);
        root.add(rail);
      }
      addMesh(root, UNIT_CYL, railMat, [x0, y0 - 0.21, z0], [0.03, 0.42, 0.03], [0, 0, 0], false);
    }
    // Pair of bright orange safety lifebuoy rings on port & starboard flanks
    for (const tb of [0.36, 0.72]) {
      const buoy = new THREE.Mesh(ringGeo, ringMat);
      buoy.position.set(side * (hull.halfWidthAt(tb, 0.96) + 0.05), hull.sheerAt(tb) + 0.18, hull.zAt(tb, 0.96));
      buoy.rotation.y = Math.PI * 0.5;
      root.add(buoy);
    }
  }

  // 3) Volumetric Forward Night Searchlight Beam Cone (Illuminates Harbor Ahead at Night!)
  const searchLen = Math.max(26, L * 1.65);
  const searchGeo = new THREE.ConeGeometry(Math.max(4.5, B * 0.95), searchLen, 20, 1, true);
  searchGeo.translate(0, -searchLen * 0.5, 0);
  searchGeo.rotateX(Math.PI * 0.5); // Points forward (-Z)
  const searchBeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xfff2cc) },
      uIntensity: { value: 0.10 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float softEdge = pow(abs(dot(normalize(vN), normalize(vV))), 1.75);
        float along = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.90, vUv.y);
        gl_FragColor = vec4(uColor, softEdge * along * uIntensity);
      }
    `,
  });
  const searchBeam = new THREE.Mesh(searchGeo, searchBeamMat);
  const fwdBridgeShip = (id === 'trawler' || id === 'tug' || id === 'psv' || id === 'ferry' || id === 'roro');
  searchBeam.position.set(0, deckBaseY + Math.max(3.6, L * 0.17), fwdBridgeShip ? -L * 0.24 : L * 0.12);
  searchBeam.rotation.x = -0.11;
  root.add(searchBeam);

  // 4) Exact Funnel Exhaust Tip Anchors for Live Dynamic Funnel Smoke!
  const funnelTips = [];
  if (id === 'ferry') {
    funnelTips.push({ x: -B * 0.18, y: deckBaseY + 7.2, z: L * 0.12 });
    funnelTips.push({ x:  B * 0.18, y: deckBaseY + 7.2, z: L * 0.12 });
  } else if (id === 'tug') {
    funnelTips.push({ x: -B * 0.20, y: deckBaseY + 4.8, z: L * 0.08 });
    funnelTips.push({ x:  B * 0.20, y: deckBaseY + 4.8, z: L * 0.08 });
  } else if (id === 'trawler') {
    funnelTips.push({ x: 0, y: deckBaseY + 4.5, z: -L * 0.06 });
  } else if (id === 'psv') {
    funnelTips.push({ x: -B * 0.16, y: deckBaseY + 5.6, z: -L * 0.16 });
    funnelTips.push({ x:  B * 0.16, y: deckBaseY + 5.6, z: -L * 0.16 });
  } else if (id === 'roro') {
    funnelTips.push({ x: 0, y: deckBaseY + 7.0, z: L * 0.28 });
  } else {
    funnelTips.push({ x: 0, y: deckBaseY + Math.max(6.2, L * 0.26), z: L * 0.36 });
  }

  // Expose live update hooks on root.userData!
  root.userData = {
    shipClassId: id,
    liveryHex,
    shipName,
    radars,
    deckPointLights,
    funnelTips,
    bowZ: -L * 0.40,
    sternZ: L * 0.40,
    updateName(newName) {
      if (this.shipName === newName) return;
      this.shipName = newName;
      if (nameplateMat.map) nameplateMat.map.dispose();
      nameplateMat.map = createNameplateTexture(newName, 'transparent', '#f8f5ea');
      nameplateMat.needsUpdate = true;
    },
    updateLighting(mode) {
      // Crisp cinematic golden deck glow without overexposing white superstructure walls!
      const lightMult = mode === 2 ? 0.52 : mode === 0 ? 0.30 : 0.06;
      const emMult = mode === 2 ? 0.88 : mode === 0 ? 0.48 : 0.12;
      mats.cabinWall.emissiveIntensity = 0.72 * emMult;
      mats.cabinFerry.emissiveIntensity = 0.78 * emMult;
      mats.bridgeGlass.emissiveIntensity = 0.68 * emMult;
      searchBeamMat.uniforms.uIntensity.value = mode === 2 ? 0.28 : (mode === 0 ? 0.09 : 0.0);
      searchBeam.visible = mode !== 1;
      for (const pl of deckPointLights) {
        pl.intensity = (pl.userData.baseIntensity || 6.0) * lightMult;
      }
      root.traverse((obj) => {
        if (obj.isSprite && obj.userData.isLightHalo) {
          obj.material.opacity = obj.userData.baseOpacity * (mode === 1 ? 0.25 : mode === 2 ? 0.92 : 0.62);
        }
      });
    },
    dispose() {
      if (nameplateMat.map) nameplateMat.map.dispose();
      nameplateMat.dispose();
    },
  };

  return root;
}
