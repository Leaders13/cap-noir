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
  getFlagTexture,
} from './textures3d.js?v=35';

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
  const stations = 48; // ultra-smooth high-precision curved hull lofting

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
          bIdx.push(a, d, c, a, c, b); // single-sided outer winding (DoubleSide material renders interior cleanly without +N/-N cancellation!)
        } else {
          bIdx.push(a, c, d, a, b, c);
        }
        const ra = baseR + i * 2, rb = baseR + i * 2 + 1;
        const rc = baseR + (i + 1) * 2 + 1, rd = baseR + (i + 1) * 2;
        if (side === 1) rIdx.push(ra, rb, rc, ra, rc, rd);
        else rIdx.push(ra, rc, rb, ra, rd, rc);
      }
    }

    // Stern taffrail bulwark & cap rail (single-sided winding; DoubleSide material renders both sides safely!)
    const sh1 = sheerAt(1);
    const w1 = halfWidthAt(1, 1.0);
    const z1 = zAt(1, 1.0);
    const sb = bPos.length / 3;
    bPos.push(-w1, sh1, z1, w1, sh1, z1, w1, sh1 + bulwarkH, z1, -w1, sh1 + bulwarkH, z1);
    bUv.push(0, 0, 1, 0, 1, 1, 0, 1);
    bIdx.push(sb, sb + 1, sb + 2, sb, sb + 2, sb + 3);

    const sr = rPos.length / 3;
    rPos.push(-w1 - 0.05, sh1 + bulwarkH + 0.05, z1 + 0.06, w1 + 0.05, sh1 + bulwarkH + 0.05, z1 + 0.06,
      w1 + 0.05, sh1 + bulwarkH + 0.05, z1 - thick - 0.04, -w1 - 0.05, sh1 + bulwarkH + 0.05, z1 - thick - 0.04);
    rUv.push(0, 0, 1, 0, 1, 1, 0, 1);
    rIdx.push(sr, sr + 1, sr + 2, sr, sr + 2, sr + 3);

    const sanitizeNormals = (geo) => {
      geo.computeVertexNormals();
      const n = geo.attributes.normal;
      if (!n) return;
      for (let i = 0; i < n.count; i++) {
        const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
        if (!Number.isFinite(nx + ny + nz) || (nx * nx + ny * ny + nz * nz) < 1e-6) {
          n.setXYZ(i, 0, 1, 0);
        }
      }
      n.needsUpdate = true;
    };

    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUv, 2));
    bGeo.setIndex(bIdx);
    sanitizeNormals(bGeo);
    const bulwarkMat = hullMat.clone();
    bulwarkMat.side = THREE.DoubleSide;
    const bMesh = new THREE.Mesh(bGeo, bulwarkMat);
    bMesh.castShadow = true;
    bMesh.receiveShadow = true;
    bMesh.name = 'hull_bulwark';
    group.add(bMesh);

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    rGeo.setIndex(rIdx);
    sanitizeNormals(rGeo);
    const rMesh = new THREE.Mesh(rGeo, capRailMat);
    rMesh.castShadow = true;
    group.add(rMesh);
  }

  // 5) Crisp 3D Curved Steel Rub-Strake / Belting Rail along sheer on both sides!
  const rubMat = new THREE.MeshStandardMaterial({ color: 0x1a222d, roughness: 0.42, metalness: 0.65 });
  const rubPos = [], rubIdx = [];
  const rubHalfH = Math.max(0.06, beam * 0.014);
  const rubOut = Math.max(0.07, beam * 0.015);
  for (const side of [1, -1]) {
    const base = rubPos.length / 3;
    for (let i = 0; i <= stations; i++) {
      const t = i / stations;
      const y = sheerAt(t) - rubHalfH * 1.4;
      const w = halfWidthAt(t, 0.96);
      const z = zAt(t, 0.96);
      rubPos.push(
        side * w, y - rubHalfH, z,
        side * (w + rubOut), y - rubHalfH * 0.5, z,
        side * (w + rubOut), y + rubHalfH * 0.5, z,
        side * w, y + rubHalfH, z
      );
    }
    for (let i = 0; i < stations; i++) {
      for (let j = 0; j < 3; j++) {
        const a = base + i * 4 + j;
        const b = base + (i + 1) * 4 + j;
        const c = base + (i + 1) * 4 + j + 1;
        const d = base + i * 4 + j + 1;
        if (side === 1) rubIdx.push(a, b, c, a, c, d);
        else rubIdx.push(a, c, b, a, d, c);
      }
    }
  }
  const rubGeo = new THREE.BufferGeometry();
  rubGeo.setAttribute('position', new THREE.Float32BufferAttribute(rubPos, 3));
  rubGeo.setIndex(rubIdx);
  rubGeo.computeVertexNormals();
  const rubMesh = new THREE.Mesh(rubGeo, rubMat);
  rubMesh.castShadow = true;
  rubMesh.receiveShadow = true;
  group.add(rubMesh);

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

  // Compact White SATCOM Dome Radomes (Realistic scale!)
  for (const sx of [-spread * 0.32, spread * 0.32]) {
    addMesh(g, UNIT_CYL, darkMetalMat, [sx, 0.25, 0.26], [0.08, 0.45, 0.08]);
    addMesh(g, UNIT_SPH, whiteMat, [sx, 0.56, 0.26], [0.24, 0.24, 0.24]);
  }

  // Masthead bright glowing white lamp
  addMesh(g, UNIT_SPH, glowWhiteMat, [0, height + 0.08, 0], [0.11, 0.11, 0.11], [0, 0, 0], false);
  addGlowHalo(g, 0xfff7dd, [0, height + 0.1, 0], 1.5, 0.85);

  parent.add(g);
  return g;
}

function addDeckCrane(parent, craneMat, metalMat, x, y, z, boomLen = 5.5, yawAngle = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = yawAngle;

  // Heavy cylindrical pedestal + dark steel slewing ring + chamfered operator turret
  addMesh(g, UNIT_CYL, craneMat, [0, 1.35, 0], [0.50, 2.7, 0.50]);
  addMesh(g, UNIT_CYL, metalMat, [0, 2.72, 0], [0.56, 0.16, 0.56]);
  addMesh(g, UNIT_BOX, craneMat, [0, 3.35, 0.12], [1.14, 1.18, 1.48]);
  // Recessed dark glass side-mounted operator cabin
  addMesh(g, UNIT_BOX, craneMat, [0.64, 3.22, -0.18], [0.46, 0.96, 0.92]);
  addMesh(g, UNIT_BOX, metalMat, [0.64, 3.32, -0.65], [0.36, 0.54, 0.05]);
  addMesh(g, UNIT_BOX, metalMat, [0.88, 3.32, -0.22], [0.05, 0.54, 0.62]);
  // A-frame gantry head & counterweight
  addWireSegment(g, craneMat, [-0.42, 3.85, 0.55], [-0.28, 4.75, 0.32], 0.09);
  addWireSegment(g, craneMat, [ 0.42, 3.85, 0.55], [ 0.28, 4.75, 0.32], 0.09);
  addWireSegment(g, metalMat, [-0.30, 4.75, 0.32], [ 0.30, 4.75, 0.32], 0.08);

  // Angled box-girder crane boom jib + hydraulic luffing piston cylinder
  const elev = 0.44;
  const tipY = 3.25 + Math.sin(elev) * boomLen;
  const tipZ = -Math.cos(elev) * boomLen;
  addWireSegment(g, craneMat, [0, 3.05, -0.32], [0, tipY, tipZ], 0.22);
  addWireSegment(g, metalMat, [0, 2.75, -0.45], [0, 3.05 + Math.sin(elev) * boomLen * 0.36, -0.32 - Math.cos(elev) * boomLen * 0.36], 0.11);
  // Boom tip sheave wheel + twin topping lift wires + cargo hook block!
  addMesh(g, UNIT_CYL, metalMat, [0, tipY, tipZ], [0.24, 0.18, 0.24], [0, 0, Math.PI * 0.5]);
  addWireSegment(g, metalMat, [-0.24, 4.75, 0.32], [-0.10, tipY, tipZ], 0.024);
  addWireSegment(g, metalMat, [ 0.24, 4.75, 0.32], [ 0.10, tipY, tipZ], 0.024);
  addWireSegment(g, metalMat, [0, tipY, tipZ], [0, tipY - 2.35, tipZ], 0.024);
  addMesh(g, UNIT_BOX, metalMat, [0, tipY - 2.48, tipZ], [0.24, 0.32, 0.24]);

  parent.add(g);
  return g;
}

// ============================================================================
// AERODYNAMIC CURVED SUPERSTRUCTURE & AIRFOIL FUNNEL GENERATORS (ZERO BOXES!)
// ============================================================================
function createRoundedDeckGeo(w, h, d, r = 0.65, vRepeat = 0.5) {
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
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 10,
  });
  // Extrude builds along +Z; rotate so height is along +Y, centered around Y=0, Z=0!
  geo.rotateX(-Math.PI * 0.5);
  geo.translate(0, -h * 0.5, 0);
  // Normalize clean wrap UVs so each deck shows crisp single-floor windows (no repeating dollhouse grid!)
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const u = (Math.abs(px) > Math.abs(pz) * 0.45) ? (pz + hd) / Math.max(0.1, d) : (px + hw) / Math.max(0.1, w);
    const v = ((py + h * 0.5) / Math.max(0.1, h)) * vRepeat;
    uv.setXY(i, u * 1.25, v);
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
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function addLifeRaftPods(parent, whiteMat, metalMat, side, x, y, z, count = 3) {
  for (let i = 0; i < count; i++) {
    const pz = z + (i - (count - 1) * 0.5) * 1.05;
    addMesh(parent, UNIT_CYL, whiteMat, [side * x, y, pz], [0.22, 0.65, 0.22], [Math.PI * 0.5, 0, 0]);
    addMesh(parent, UNIT_BOX, metalMat, [side * x, y - 0.24, pz], [0.36, 0.10, 0.48]);
  }
}

function addSculptedBridge(parent, mats, {
  x = 0, y, z, width, depth, tiers = 2,
  wingSpan = 0, hasFunnel = true, funnelColors = [0xc92a2a, 0x1a2638],
  isFerry = false, radarsArr,
}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const tierH = 1.18; // Authentic crisp naval deck height (never chubby Playmobil towers!)

  // Multi-deck curved aerodynamic accommodation tiers!
  for (let i = 0; i < tiers; i++) {
    const shrink = 1 - i * 0.065;
    const tw = width * shrink;
    const td = depth * (1 - i * 0.08);
    const ty = i * tierH + tierH * 0.5;
    const deckGeo = createRoundedDeckGeo(tw, tierH, td, Math.min(0.65, tw * 0.14), isFerry ? 0.34 : 0.50);
    addMesh(g, deckGeo, isFerry ? mats.cabinFerry : mats.cabinWall, [0, ty, i * 0.18]);
    // Crisp thin overhanging deck plate
    const corniceGeo = createRoundedDeckGeo(tw + 0.34, 0.11, td + 0.38, Math.min(0.72, tw * 0.16), 0.1);
    addMesh(g, corniceGeo, mats.white, [0, (i + 1) * tierH, i * 0.18]);
    if (i < tiers - 1) {
      addRailingPerimeter(g, mats.chrome, 0, (i + 1) * tierH + 0.06, i * 0.18, tw + 0.18, td + 0.20, 0.34);
      // External marine steel companionway staircase with twin handrails on starboard flank!
      const sx = tw * 0.5 + 0.16;
      const z0 = i * 0.18 - td * 0.18, z1 = i * 0.18 + td * 0.18;
      addWireSegment(g, mats.darkMetal, [sx, i * tierH + 0.08, z0], [sx, (i + 1) * tierH + 0.06, z1], 0.065);
      addWireSegment(g, mats.chrome, [sx + 0.08, i * tierH + 0.42, z0], [sx + 0.08, (i + 1) * tierH + 0.40, z1], 0.022);
      addWireSegment(g, mats.chrome, [sx - 0.08, i * tierH + 0.42, z0], [sx - 0.08, (i + 1) * tierH + 0.40, z1], 0.022);
    }
  }

  // Top Panoramic Aerodynamic Navigation Bridge Deck!
  const topY = tiers * tierH;
  const bw = width * (1 - tiers * 0.045) + wingSpan;
  const bd = Math.max(1.85, depth * 0.54);
  const bz = -depth * 0.14;

  // Sculpted Curved Bridge Sill + Cantilevered Bridge Wings + Structural Under-Wing Struts!
  addMesh(g, createRoundedDeckGeo(bw, 0.62, bd, 0.55, 0.1), mats.white, [0, topY + 0.31, bz]);
  if (wingSpan > 0.6) {
    const innerW = width * (1 - tiers * 0.045) * 0.5;
    for (const s of [-1, 1]) {
      addWireSegment(g, mats.white, [s * innerW, topY - 0.55, bz], [s * (bw * 0.46), topY + 0.05, bz], 0.09);
      // Bridge wing docking control console & orange lifebuoy ring
      addMesh(g, UNIT_BOX, mats.darkMetal, [s * (bw * 0.46), topY + 0.78, bz - bd * 0.18], [0.24, 0.36, 0.34]);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.055, 6, 12), mats.orange);
      ring.position.set(s * (bw * 0.505), topY + 0.34, bz);
      ring.rotation.y = Math.PI * 0.5;
      g.add(ring);
    }
  }
  // Panoramic Forward-Raked Polarized Reflective Marine Glass Band + 3D Dark-Steel Mullions!
  const glassMesh = addMesh(g, createRoundedDeckGeo(bw - 0.18, 0.56, bd - 0.08, 0.50, 1.0), mats.bridgeGlass, [0, topY + 0.88, bz - 0.05]);
  glassMesh.rotation.x = -0.14;
  const mullionN = Math.max(3, Math.min(7, Math.round(bw / 1.1)));
  for (let m = 0; m < mullionN; m++) {
    const mx = ((m + 0.5) / mullionN - 0.5) * (bw - 0.75);
    addMesh(g, UNIT_BOX, mats.darkMetal, [mx, topY + 0.88, bz - bd * 0.50 - 0.02], [0.055, 0.60, 0.07], [-0.14, 0, 0], false);
  }
  // Sleek Overhanging Curved Bridge Roof Visor + Monkey-Island Railings!
  addMesh(g, createRoundedDeckGeo(bw + 0.44, 0.13, bd + 0.58, 0.68, 0.1), mats.white, [0, topY + 1.22, bz - 0.18]);
  addRailingPerimeter(g, mats.chrome, 0, topY + 1.29, bz - 0.08, bw + 0.16, bd + 0.20, 0.34);

  // Port (Red) & Starboard (Green) Bridge-Wing Navigation Lamps!
  const wingX = bw * 0.5 + 0.14;
  addMesh(g, UNIT_SPH, mats.glowRed, [-wingX, topY + 1.15, bz - bd * 0.36], [0.12, 0.12, 0.12], [0, 0, 0], false);
  addGlowHalo(g, 0xff2b24, [-wingX, topY + 1.15, bz - bd * 0.36], 1.4, 0.88);
  addMesh(g, UNIT_SPH, mats.glowGreen, [wingX, topY + 1.15, bz - bd * 0.36], [0.12, 0.12, 0.12], [0, 0, 0], false);
  addGlowHalo(g, 0x22ff6a, [wingX, topY + 1.15, bz - bd * 0.36], 1.4, 0.88);

  // Slim Aerodynamic Airfoil Funnel Stack behind the bridge!
  if (hasFunnel) {
    const fz = bz + bd * 0.5 + depth * 0.22;
    const fMat = new THREE.MeshPhysicalMaterial({ color: funnelColors[0], roughness: 0.38, metalness: 0.24, clearcoat: 0.30, envMapIntensity: 0.82 });
    const fTopMat = new THREE.MeshStandardMaterial({ color: funnelColors[1], roughness: 0.48, metalness: 0.42, envMapIntensity: 0.85 });
    const fh = Math.max(1.85, tierH * 1.65);
    const fw = Math.min(1.65, width * 0.26);
    const fd = Math.min(2.65, depth * 0.34);

    const funnel = new THREE.Group();
    funnel.position.set(0, topY + 0.04, fz);
    funnel.rotation.x = 0.14;
    addMesh(funnel, createAirfoilFunnelGeo(fw, fh * 0.84, fd), fMat, [0, 0, 0]);
    addMesh(funnel, createAirfoilFunnelGeo(fw * 0.92, fh * 0.24, fd * 0.92), fTopMat, [0, fh * 0.84, 0]);
    for (const ex of [-fw * 0.18, fw * 0.18]) {
      addMesh(funnel, UNIT_CYL, mats.chrome, [ex, fh * 1.15, 0.08], [fw * 0.10, 0.58, fw * 0.10]);
    }
    g.add(funnel);
  }

  // Radar Mast on Bridge Roof!
  if (radarsArr) {
    addRadarMast(g, mats.white, mats.darkMetal, mats.glowWhite, radarsArr, 0, topY + 1.30, bz, Math.max(2.7, width * 0.52), Math.max(1.9, width * 0.42));
  }

  parent.add(g);
  return { group: g, topY: y + topY + 1.30 };
}

// ============================================================================
// MAIN PUBLIC BUILDER: BUILDS ALL 18 VESSEL CLASSES IN HIGH-PRECISION CAD!
// ============================================================================
export function createShip3D(shipClass, liveryHex = '#1c3352', shipName = 'CAP NOIR', opts = {}) {
  const isAI = !!opts.isAI;
  const flagId = opts.flagId || 'fr';
  const root = new THREE.Group();
  const radars = [];
  const deckPointLights = [];
  const id = shipClass.id;
  // True realistic naval length-to-beam proportions (eliminates stubby/Playmobil look!)
  const isCompactWorkboat = (id === 'tug' || id === 'trawler' || id === 'snsm_rescue');
  const L = shipClass.length * (id === 'snsm_rescue' ? 1.0 : (id === 'tug' ? 0.96 : (id === 'trawler' ? 1.14 : 1.18)));
  const B = shipClass.beam * (id === 'snsm_rescue' ? 1.0 : (id === 'tug' ? 0.90 : (id === 'trawler' ? 0.84 : 0.86)));

  // Calibrated PBR Materials for Poly Haven 32-bit HDRI (Crisp Steel Relief, Zero White Blowout!)
  const hullTex = getHullSteelTextures(liveryHex);
  const hullMat = new THREE.MeshPhysicalMaterial({
    map: hullTex.map,
    bumpMap: hullTex.bumpMap,
    bumpScale: 0.055,
    roughnessMap: hullTex.roughnessMap,
    roughness: 0.50,
    metalness: 0.28,
    clearcoat: 0.34,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.84,
    side: THREE.DoubleSide,
  });

  const antiFoulMat = new THREE.MeshPhysicalMaterial({
    map: getAntiFoulingTextures(),
    roughness: 0.28,
    metalness: 0.14,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.82,
    side: THREE.DoubleSide,
  });

  const cabinStdTex = getCabinWallTextures(false);
  const cabinFerryTex = getCabinWallTextures(true);
  const bridgeTex = getBridgeGlassTextures();

  const mats = {
    hull: hullMat,
    antiFoul: antiFoulMat,
    white: new THREE.MeshPhysicalMaterial({ color: 0xd4dce4, roughness: 0.44, metalness: 0.14, clearcoat: 0.22, clearcoatRoughness: 0.30, envMapIntensity: 0.76 }),
    cream: new THREE.MeshPhysicalMaterial({ color: 0xd6cfc0, roughness: 0.48, metalness: 0.10, clearcoat: 0.18, clearcoatRoughness: 0.34, envMapIntensity: 0.74 }),
    woodRail: new THREE.MeshStandardMaterial({ color: 0x7e4f28, roughness: 0.46, metalness: 0.06, envMapIntensity: 0.78 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xc2d0de, roughness: 0.18, metalness: 0.90, envMapIntensity: 1.25 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1e2834, roughness: 0.40, metalness: 0.78, envMapIntensity: 0.95 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x13171d, roughness: 0.88, metalness: 0.05 }),
    orange: new THREE.MeshPhysicalMaterial({ color: 0xd45212, roughness: 0.38, metalness: 0.20, clearcoat: 0.32, clearcoatRoughness: 0.26, envMapIntensity: 0.80 }),
    yellow: new THREE.MeshPhysicalMaterial({ color: 0xd9a218, roughness: 0.40, metalness: 0.20, clearcoat: 0.30, clearcoatRoughness: 0.28, envMapIntensity: 0.80 }),
    red: new THREE.MeshPhysicalMaterial({ color: 0xae241e, roughness: 0.38, metalness: 0.20, clearcoat: 0.32, clearcoatRoughness: 0.26, envMapIntensity: 0.80 }),
    poolWater: new THREE.MeshPhysicalMaterial({
      color: 0x12b2ca, emissive: 0x085a72, emissiveIntensity: 0.65,
      roughness: 0.06, metalness: 0.10, clearcoat: 1.0, envMapIntensity: 1.25,
    }),
    cabinWall: new THREE.MeshStandardMaterial({
      map: cabinStdTex.map, bumpMap: cabinStdTex.bumpMap, bumpScale: 0.04,
      roughnessMap: cabinStdTex.roughnessMap, roughness: 0.92, metalness: 0.20, envMapIntensity: 0.82,
      emissive: new THREE.Color(0xffc86e), emissiveMap: cabinStdTex.emissiveMap, emissiveIntensity: 0.0,
    }),
    cabinFerry: new THREE.MeshStandardMaterial({
      map: cabinFerryTex.map, bumpMap: cabinFerryTex.bumpMap, bumpScale: 0.04,
      roughnessMap: cabinFerryTex.roughnessMap, roughness: 0.88, metalness: 0.24, envMapIntensity: 0.88,
      emissive: new THREE.Color(0xffcc78), emissiveMap: cabinFerryTex.emissiveMap, emissiveIntensity: 0.0,
    }),
    bridgeGlass: new THREE.MeshPhysicalMaterial({
      map: bridgeTex.map,
      emissive: new THREE.Color(0xffbe5c), emissiveMap: bridgeTex.emissiveMap, emissiveIntensity: 0.0,
      roughness: 0.03, metalness: 0.68, clearcoat: 1.0, clearcoatRoughness: 0.03, envMapIntensity: 1.48,
    }),
    glowWarm: new THREE.MeshBasicMaterial({ color: 0xffe49c }),
    glowWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    glowRed: new THREE.MeshBasicMaterial({ color: 0xff2c24 }),
    glowGreen: new THREE.MeshBasicMaterial({ color: 0x24ff68 }),
    glowAmber: new THREE.MeshBasicMaterial({ color: 0xffaa22 }),
    woodDeck: new THREE.MeshStandardMaterial({ ...getDeckTextures('wood'), bumpScale: 0.045, roughness: 0.68, metalness: 0.05, envMapIntensity: 0.72 }),
    steelGrayDeck: new THREE.MeshStandardMaterial({ ...getDeckTextures('steel_gray'), bumpScale: 0.04, roughness: 0.72, metalness: 0.24, envMapIntensity: 0.74 }),
    steelRedDeck: new THREE.MeshStandardMaterial({ ...getDeckTextures('steel_red'), bumpScale: 0.04, roughness: 0.68, metalness: 0.22, envMapIntensity: 0.74 }),
    steelGreenDeck: new THREE.MeshStandardMaterial({ ...getDeckTextures('steel_green'), bumpScale: 0.04, roughness: 0.64, metalness: 0.24, envMapIntensity: 0.74 }),
    helideck: new THREE.MeshStandardMaterial({ ...getDeckTextures('helideck'), bumpScale: 0.03, roughness: 0.66, metalness: 0.16, envMapIntensity: 0.72 }),
  };

  // Hull profile parameters per class (sharper bows, realistic freeboard & sheer!)
  const hullCfg = {
    trawler:   { draft: 1.4, fb: 1.38, sBow: 1.08, sSt: 0.14, sharp: 0.66, stW: 0.72, flare: 0.24, bulwark: 0.62, deck: mats.woodDeck, cap: mats.woodRail },
    tug:       { draft: 1.5, fb: 1.32, sBow: 0.72, sSt: 0.12, sharp: 0.48, stW: 0.84, flare: 0.12, bulwark: 0.56, deck: mats.steelGrayDeck, cap: mats.darkMetal },
    coaster:   { draft: 1.9, fb: 2.05, sBow: 1.12, sSt: 0.26, sharp: 0.70, stW: 0.70, flare: 0.18, bulwark: 0.52, deck: mats.steelGrayDeck, cap: mats.white },
    psv:       { draft: 2.1, fb: 2.20, sBow: 1.48, sSt: 0.16, sharp: 0.66, stW: 0.82, flare: 0.12, bulwark: 0.82, deck: mats.woodDeck, cap: mats.white, xBow: true },
    offshore:  { draft: 2.1, fb: 2.20, sBow: 1.48, sSt: 0.16, sharp: 0.66, stW: 0.82, flare: 0.12, bulwark: 0.82, deck: mats.woodDeck, cap: mats.white, xBow: true },
    roro:      { draft: 2.4, fb: 4.55, sBow: 0.55, sSt: 0.12, sharp: 0.64, stW: 0.88, flare: 0.10, bulwark: 0.35, deck: mats.steelGrayDeck, cap: mats.white },
    bulker:    { draft: 2.6, fb: 2.50, sBow: 1.05, sSt: 0.25, sharp: 0.70, stW: 0.70, flare: 0.16, bulwark: 0.48, deck: mats.steelRedDeck, cap: mats.white },
    ferry:     { draft: 2.4, fb: 2.95, sBow: 0.98, sSt: 0.20, sharp: 0.78, stW: 0.78, flare: 0.20, bulwark: 0.46, deck: mats.woodDeck, cap: mats.white },
    feeder:    { draft: 2.5, fb: 2.60, sBow: 1.12, sSt: 0.24, sharp: 0.74, stW: 0.74, flare: 0.20, bulwark: 0.48, deck: mats.steelGrayDeck, cap: mats.white },
    chem:      { draft: 2.6, fb: 2.45, sBow: 1.02, sSt: 0.22, sharp: 0.68, stW: 0.72, flare: 0.16, bulwark: 0.45, deck: mats.steelGreenDeck, cap: mats.white },
    container:   { draft: 3.3, fb: 3.35, sBow: 1.30, sSt: 0.28, sharp: 0.76, stW: 0.76, flare: 0.24, bulwark: 0.52, deck: mats.steelGrayDeck, cap: mats.white },
    tanker:      { draft: 3.4, fb: 3.10, sBow: 1.10, sSt: 0.24, sharp: 0.64, stW: 0.76, flare: 0.16, bulwark: 0.50, deck: mats.steelRedDeck, cap: mats.white },
    lng:         { draft: 3.1, fb: 3.05, sBow: 1.20, sSt: 0.26, sharp: 0.72, stW: 0.74, flare: 0.18, bulwark: 0.52, deck: mats.steelGreenDeck, cap: mats.white },
    fast_ferry:  { draft: 1.8, fb: 2.45, sBow: 0.95, sSt: 0.12, sharp: 0.88, stW: 0.82, flare: 0.24, bulwark: 0.36, deck: mats.steelGrayDeck, cap: mats.white },
    icebreaker:  { draft: 3.0, fb: 2.95, sBow: 1.42, sSt: 0.24, sharp: 0.62, stW: 0.80, flare: 0.28, bulwark: 0.68, deck: mats.steelRedDeck, cap: mats.darkMetal },
    cable_layer: { draft: 2.5, fb: 2.65, sBow: 1.50, sSt: 0.18, sharp: 0.66, stW: 0.84, flare: 0.14, bulwark: 0.72, deck: mats.woodDeck, cap: mats.yellow, xBow: true },
    cruise:      { draft: 3.0, fb: 4.10, sBow: 1.05, sSt: 0.18, sharp: 0.82, stW: 0.78, flare: 0.22, bulwark: 0.44, deck: mats.woodDeck, cap: mats.white },
    superyacht:  { draft: 1.9, fb: 2.15, sBow: 0.90, sSt: 0.10, sharp: 0.90, stW: 0.76, flare: 0.26, bulwark: 0.34, deck: mats.woodDeck, cap: mats.yellow },
    flagship_lng:{ draft: 3.5, fb: 3.60, sBow: 1.40, sSt: 0.28, sharp: 0.78, stW: 0.78, flare: 0.24, bulwark: 0.56, deck: mats.steelGrayDeck, cap: mats.white },
    snsm_rescue: { draft: 1.05, fb: 1.25, sBow: 0.72, sSt: 0.08, sharp: 0.72, stW: 0.86, flare: 0.26, bulwark: 0.42, deck: mats.steelGrayDeck, cap: mats.rubber },
  }[id] || { draft: 2.0, fb: 2.1, sBow: 1.0, sSt: 0.2, sharp: 0.68, stW: 0.74, flare: 0.16, bulwark: 0.5, deck: mats.steelGrayDeck, cap: mats.white };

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

  // Bulbous Bow on medium & large commercial vessels (except trawler/tug/X-Bow/icebreaker/superyacht/fast_ferry/snsm_rescue)
  if (!['trawler', 'tug', 'psv', 'offshore', 'cable_layer', 'icebreaker', 'superyacht', 'fast_ferry', 'snsm_rescue'].includes(id)) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(B * 0.13, 18, 14), mats.antiFoul);
    bulb.scale.set(0.80, 0.90, 2.55);
    bulb.position.set(0, -hullCfg.draft * 0.42, -L * 0.505);
    root.add(bulb);
  }

  // Sculpted High-Detail 3D Marine Helicopter (for Polar Icebreaker & Luxury Super-Yacht!)
  function addDetailedHelicopter(parent, x, y, z, scale = 1.0, bodyMat = mats.orange, accentMat = mats.white) {
    const h = new THREE.Group();
    h.position.set(x, y, z);
    h.scale.setScalar(scale);
    // Landing skids + twin struts
    for (const sx of [-0.54, 0.54]) {
      addMesh(h, UNIT_CYL, mats.darkMetal, [sx, -0.34, 0.05], [0.045, 2.35, 0.045], [Math.PI * 0.5, 0, 0], false);
      addWireSegment(h, mats.darkMetal, [sx, -0.32, -0.55], [sx * 0.62, 0.02, -0.45], 0.04);
      addWireSegment(h, mats.darkMetal, [sx, -0.32,  0.55], [sx * 0.62, 0.02,  0.45], 0.04);
    }
    // Aerodynamic rounded cabin fuselage + nose cone
    const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 12), bodyMat);
    cabin.scale.set(0.82, 0.72, 1.85);
    cabin.position.set(0, 0.24, -0.05);
    cabin.castShadow = true;
    h.add(cabin);
    // Tinted panoramic helicopter cockpit canopy
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 10), mats.bridgeGlass);
    canopy.scale.set(0.86, 0.66, 1.15);
    canopy.position.set(0, 0.30, -0.68);
    h.add(canopy);
    // Side stripe + twin turbine cowling on top
    addMesh(h, UNIT_BOX, accentMat, [0, 0.20, 0.05], [1.14, 0.14, 1.35], [0, 0, 0], false);
    addMesh(h, UNIT_CYL, mats.darkMetal, [0, 0.74, 0.18], [0.34, 1.05, 0.34], [Math.PI * 0.5, 0, 0], false);
    // Tapered tail boom + vertical tail fin + horizontal stabilizer + tail rotor
    addMesh(h, UNIT_CYL, bodyMat, [0, 0.36, 1.85], [0.14, 2.25, 0.18], [Math.PI * 0.5, 0, 0], false);
    addMesh(h, UNIT_BOX, accentMat, [0, 0.38, 2.15], [1.05, 0.05, 0.28], [0, 0, 0], false);
    addMesh(h, UNIT_BOX, bodyMat, [0, 0.72, 2.88], [0.10, 0.92, 0.42], [0.22, 0, 0], false);
    addMesh(h, UNIT_BOX, mats.darkMetal, [0.14, 0.84, 2.94], [0.04, 0.62, 0.08], [0, 0, 0], false);
    // Mast hub + 4-blade main rotor (gently spinning via radars array!)
    addMesh(h, UNIT_CYL, mats.darkMetal, [0, 0.98, 0.0], [0.08, 0.38, 0.08], [0, 0, 0], false);
    const rotor = new THREE.Group();
    rotor.position.set(0, 1.14, 0.0);
    addMesh(rotor, UNIT_BOX, mats.darkMetal, [0, 0, 0], [4.2, 0.04, 0.14], [0, 0, 0], false);
    addMesh(rotor, UNIT_BOX, mats.darkMetal, [0, 0, 0], [0.14, 0.04, 4.2], [0, 0, 0], false);
    h.add(rotor);
    radars.push(rotor);
    parent.add(h);
    return h;
  }

  // Sculpted Bow Hawsepipes & Stowed Stockless Anchors on Port & Starboard Bows!
  if (id !== 'fast_ferry' && id !== 'snsm_rescue') {
    const ancT = 0.13;
    const ancZ = -L * (0.5 - ancT);
    const ancW = hull.halfWidthAt(ancT, 0.72);
    const ancY = hull.sheerAt(ancT) * 0.58;
    for (const s of [-1, 1]) {
      addMesh(root, UNIT_BOX, mats.rubber, [s * (ancW + 0.02), ancY, ancZ], [0.08, 0.42, 0.52], [0, 0, s * 0.14], false);
      addMesh(root, UNIT_BOX, mats.darkMetal, [s * (ancW + 0.08), ancY - 0.18, ancZ], [0.10, 0.52, 0.16], [0, 0, s * 0.14], false);
      addMesh(root, UNIT_BOX, mats.darkMetal, [s * (ancW + 0.09), ancY - 0.42, ancZ], [0.11, 0.18, 0.44], [0, 0, s * 0.14], false);
    }
  }

  // Helper to mount Warm Deck Work Floodlights (Mobile-safe: 0 PointLights on AI ships, max 1 on player ship!)
  function addDeckWorkLight(x, y, z, intensity = 5.5, distance = 12) {
    addMesh(root, UNIT_BOX, mats.glowWarm, [x, y, z], [0.28, 0.14, 0.18], [0, 0, 0], false);
    addGlowHalo(root, 0xffd27a, [x, y - 0.06, z], 2.0, 0.85);
    if (!isAI && deckPointLights.length < 1) {
      const pl = new THREE.PointLight(0xffb858, intensity, distance, 1.5);
      pl.position.set(x, y - 0.4, z);
      pl.userData.baseIntensity = intensity;
      root.add(pl);
      deckPointLights.push(pl);
      return pl;
    }
    return null;
  }

  // ==========================================================================
  // BESPOKE REALISTIC SUPERSTRUCTURES & DECK EQUIPMENT FOR ALL 18 VESSELS!
  // ==========================================================================
  const deckBaseY = hullCfg.fb;

  // Foredeck Anchor Windlass & Twin Mooring Bitts (Signature naval deck hardware!)
  if (id !== 'fast_ferry' && id !== 'snsm_rescue') {
    const fz = -L * 0.37;
    const fy = hull.sheerAt(0.13);
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, fy + 0.22, fz], [B * 0.22, 0.38, 0.62]);
    addMesh(root, UNIT_CYL, mats.chrome, [0, fy + 0.38, fz], [0.18, B * 0.28, 0.18], [0, 0, Math.PI * 0.5]);
    for (const sx of [-B * 0.22, B * 0.22]) {
      addMesh(root, UNIT_CYL, mats.darkMetal, [sx, fy + 0.18, fz - 0.45], [0.11, 0.36, 0.11]);
    }
  }

  if (id === 'trawler') {
    // --- 1. CHALUTIER HAUTURIER BRETON (Sleek Modern Stern-Trawler — Zero Playmobil!) ---
    const cz = -L * 0.15;
    // Lower streamlined accommodation shelter deck
    addMesh(root, createRoundedDeckGeo(B * 0.62, 1.25, L * 0.26, 0.45, 0.50), mats.white, [0, deckBaseY + 0.62, cz]);
    // Sleek forward-raked upper wheelhouse with continuous dark marine glazing
    addMesh(root, createRoundedDeckGeo(B * 0.52, 0.58, L * 0.18, 0.42, 0.1), mats.white, [0, deckBaseY + 1.50, cz - 0.12]);
    const trGlass = addMesh(root, createRoundedDeckGeo(B * 0.50, 0.54, L * 0.19, 0.38, 1.0), mats.bridgeGlass, [0, deckBaseY + 1.98, cz - 0.16]);
    trGlass.rotation.x = -0.14;
    addMesh(root, createRoundedDeckGeo(B * 0.60, 0.12, L * 0.23, 0.48, 0.1), mats.white, [0, deckBaseY + 2.30, cz - 0.22]);
    // Slim red-and-white maritime exhaust funnel tucked behind wheelhouse
    const tf = new THREE.Group();
    tf.position.set(0, deckBaseY + 1.28, cz + L * 0.10);
    tf.rotation.x = 0.10;
    addMesh(tf, createAirfoilFunnelGeo(0.54, 1.45, 0.95), mats.red, [0, 0, 0]);
    addMesh(tf, createAirfoilFunnelGeo(0.50, 0.28, 0.88), mats.darkMetal, [0, 1.45, 0]);
    addMesh(tf, UNIT_CYL, mats.chrome, [0, 1.85, 0.04], [0.09, 0.42, 0.09]);
    root.add(tf);
    addLifeRaftPods(root, mats.white, mats.darkMetal, 1, B * 0.28, deckBaseY + 1.50, cz + 0.5, 1);

    // Compact Twin-Drum Steel Cable Trawl Winch on Open Aft Working Deck!
    const wz = L * 0.17;
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.26, wz], [B * 0.54, 0.46, 1.15]);
    addMesh(root, UNIT_CYL, mats.chrome, [0, deckBaseY + 0.72, wz], [0.46, B * 0.44, 0.46], [0, 0, Math.PI * 0.5]);
    for (const fx of [-B * 0.22, 0, B * 0.22]) {
      addMesh(root, UNIT_CYL, mats.yellow, [fx, deckBaseY + 0.72, wz], [0.54, 0.08, 0.54], [0, 0, Math.PI * 0.5]);
    }
    // Rolled fishing net + orange floats neatly stowed
    addMesh(root, UNIT_CYL, mats.steelGreenDeck, [0, deckBaseY + 0.42, L * 0.28], [0.36, B * 0.48, 0.36], [0, 0, Math.PI * 0.5]);
    for (let i = -2; i <= 2; i++) {
      addMesh(root, UNIT_SPH, mats.orange, [i * 0.32, deckBaseY + 0.80, L * 0.28], [0.11, 0.11, 0.11]);
    }

    // Sleek Aft Trawling Steel A-Frame Gantry with Twin Work Floodlights!
    const gz = L * 0.37;
    const gx = B * 0.38;
    const gy = deckBaseY + 2.55;
    addWireSegment(root, mats.yellow, [-gx, deckBaseY, gz], [-gx * 0.86, gy, gz - 0.35], 0.085);
    addWireSegment(root, mats.yellow, [ gx, deckBaseY, gz], [ gx * 0.86, gy, gz - 0.35], 0.085);
    addWireSegment(root, mats.yellow, [-gx * 0.88, gy, gz - 0.35], [ gx * 0.88, gy, gz - 0.35], 0.095);
    addWireSegment(root, mats.darkMetal, [-gx * 0.86, gy, gz - 0.35], [-gx, deckBaseY + 0.35, gz - 2.4], 0.038);
    addWireSegment(root, mats.darkMetal, [ gx * 0.86, gy, gz - 0.35], [ gx, deckBaseY + 0.35, gz - 2.4], 0.038);
    addDeckWorkLight(-gx * 0.58, gy - 0.10, gz - 0.35, 5.5, 13);
    addDeckWorkLight( gx * 0.58, gy - 0.10, gz - 0.35, 5.5, 13);

    addMesh(root, UNIT_SPH, mats.glowRed, [-B * 0.31, deckBaseY + 2.34, cz - 0.16], [0.10, 0.10, 0.10], [0, 0, 0], false);
    addGlowHalo(root, 0xff2b24, [-B * 0.31, deckBaseY + 2.34, cz - 0.16], 1.25, 0.88);
    addMesh(root, UNIT_SPH, mats.glowGreen, [B * 0.31, deckBaseY + 2.34, cz - 0.16], [0.10, 0.10, 0.10], [0, 0, 0], false);
    addGlowHalo(root, 0x22ff6a, [B * 0.31, deckBaseY + 2.34, cz - 0.16], 1.25, 0.88);
    addRadarMast(root, mats.white, mats.darkMetal, mats.glowWhite, radars, 0, deckBaseY + 2.36, cz - 0.14, 3.6, 1.9);
    addWireSegment(root, mats.darkMetal, [0, deckBaseY + 5.6, cz - 0.14], [-B * 0.42, deckBaseY + 0.6, cz + 1.2], 0.018);
    addWireSegment(root, mats.darkMetal, [0, deckBaseY + 5.6, cz - 0.14], [ B * 0.42, deckBaseY + 0.6, cz + 1.2], 0.018);
    addWireSegment(root, mats.darkMetal, [0, deckBaseY + 5.6, cz - 0.14], [0, hull.sheerAt(0.04) + 0.6, -L * 0.47], 0.020);

    for (const tz of [-1.2, 1.4, 3.8]) {
      const t = Math.max(0.08, Math.min(0.92, (tz + L * 0.5) / L));
      addTireFender(root, mats.rubber, -hull.halfWidthAt(t, 0.85) - 0.08, deckBaseY - 0.18, tz, 0.28);
      addTireFender(root, mats.rubber,  hull.halfWidthAt(t, 0.85) + 0.08, deckBaseY - 0.18, tz, 0.28);
    }

  } else if (id === 'tug') {
    // --- 2. REMORQUEUR ASD DAMEN 2810 (Authentic Low-Profile Muscular Escort Tug!) ---
    const bowFender = new THREE.Mesh(new THREE.TorusGeometry(B * 0.38, 0.30, 12, 24, Math.PI), mats.rubber);
    bowFender.rotation.x = Math.PI * 0.5;
    bowFender.rotation.z = Math.PI;
    bowFender.position.set(0, deckBaseY + 0.22, -L * 0.33);
    bowFender.castShadow = true;
    root.add(bowFender);
    for (const tz of [-L * 0.18, 0.0, L * 0.18, L * 0.34]) {
      const t = Math.max(0.08, Math.min(0.92, (tz + L * 0.5) / L));
      const w = hull.halfWidthAt(t, 0.85) + 0.12;
      addTireFender(root, mats.rubber, -w, deckBaseY - 0.12, tz, 0.30);
      addTireFender(root, mats.rubber,  w, deckBaseY - 0.12, tz, 0.30);
    }

    // Compact Sleek Two-Step Damen Deckhouse + 360° Forward-Raked Polarized Glass Wheelhouse!
    const bz = -L * 0.09;
    addMesh(root, createRoundedDeckGeo(B * 0.58, 1.15, L * 0.34, 0.52, 0.50), mats.cabinWall, [0, deckBaseY + 0.58, bz]);
    addMesh(root, createRoundedDeckGeo(B * 0.62, 0.11, L * 0.37, 0.56, 0.1), mats.white, [0, deckBaseY + 1.20, bz]);
    // Panoramic 360° Wheelhouse Cab (authentic Damen low profile!)
    addMesh(root, createRoundedDeckGeo(B * 0.44, 0.54, L * 0.22, 0.42, 0.1), mats.white, [0, deckBaseY + 1.52, bz - 0.15]);
    const tugGlass = addMesh(root, createRoundedDeckGeo(B * 0.46, 0.54, L * 0.23, 0.44, 1.0), mats.bridgeGlass, [0, deckBaseY + 2.02, bz - 0.18]);
    tugGlass.rotation.x = -0.14;
    addMesh(root, createRoundedDeckGeo(B * 0.54, 0.11, L * 0.28, 0.48, 0.1), mats.white, [0, deckBaseY + 2.34, bz - 0.20]);
    addRailingPerimeter(root, mats.chrome, 0, deckBaseY + 2.40, bz - 0.20, B * 0.46, L * 0.22, 0.30);

    // Slim Twin Upright Exhaust Casings tucked cleanly aft (NO giant oversized tilted chimneys!)
    for (const side of [-1, 1]) {
      const f = new THREE.Group();
      f.position.set(side * B * 0.20, deckBaseY + 1.24, bz + L * 0.14);
      f.rotation.x = 0.08;
      addMesh(f, createAirfoilFunnelGeo(0.38, 1.55, 0.68), mats.darkMetal, [0, 0, 0]);
      addMesh(f, createAirfoilFunnelGeo(0.40, 0.28, 0.70), mats.orange, [0, 0.96, 0]);
      addMesh(f, UNIT_CYL, mats.chrome, [0, 1.72, 0], [0.09, 0.42, 0.09]);
      root.add(f);
    }

    // Dual Compact Red FiFi Fire Monitors on Wheelhouse Roof!
    for (const side of [-1, 1]) {
      addMesh(root, UNIT_CYL, mats.red, [side * B * 0.18, deckBaseY + 2.62, bz - 0.65], [0.08, 0.44, 0.08]);
      addMesh(root, UNIT_CYL, mats.red, [side * B * 0.18, deckBaseY + 2.84, bz - 0.95], [0.065, 0.64, 0.065], [Math.PI * 0.44, 0, 0]);
    }

    // Heavy Aft Escort Towing Winch + Steel Hawser Drum + Yellow Tow Arch!
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.32, L * 0.22], [B * 0.44, 0.62, 1.25]);
    addMesh(root, UNIT_CYL, mats.chrome, [0, deckBaseY + 0.76, L * 0.22], [0.42, B * 0.32, 0.42], [0, 0, Math.PI * 0.5]);
    addWireSegment(root, mats.yellow, [-B * 0.30, deckBaseY, L * 0.36], [-B * 0.26, deckBaseY + 1.05, L * 0.36], 0.09);
    addWireSegment(root, mats.yellow, [ B * 0.30, deckBaseY, L * 0.36], [ B * 0.26, deckBaseY + 1.05, L * 0.36], 0.09);
    addWireSegment(root, mats.yellow, [-B * 0.26, deckBaseY + 1.05, L * 0.36], [ B * 0.26, deckBaseY + 1.05, L * 0.36], 0.09);

    addMesh(root, UNIT_SPH, mats.glowRed, [-B * 0.28, deckBaseY + 2.34, bz - 0.55], [0.10, 0.10, 0.10], [0, 0, 0], false);
    addGlowHalo(root, 0xff2b24, [-B * 0.28, deckBaseY + 2.34, bz - 0.55], 1.2, 0.90);
    addMesh(root, UNIT_SPH, mats.glowGreen, [B * 0.28, deckBaseY + 2.34, bz - 0.55], [0.10, 0.10, 0.10], [0, 0, 0], false);
    addGlowHalo(root, 0x22ff6a, [B * 0.28, deckBaseY + 2.34, bz - 0.55], 1.2, 0.90);
    addRadarMast(root, mats.white, mats.darkMetal, mats.glowWhite, radars, 0, deckBaseY + 2.42, bz - 0.18, 2.75, 1.65);
    addDeckWorkLight(-B * 0.16, deckBaseY + 2.25, bz + L * 0.14, 6.5, 12);
    addDeckWorkLight( B * 0.16, deckBaseY + 2.25, bz + L * 0.14, 6.5, 12);

  } else if (id === 'coaster') {
    // --- 3. CABOTEUR POLYVALENT EUROPÉEN (Sleek Short-Sea General Cargo!) ---
    addMesh(root, UNIT_BOX, mats.white, [0, hull.sheerAt(0.09) + 0.55, -L * 0.40], [B * 0.48, 0.95, 0.28], [-0.25, 0, 0]);
    for (const hz of [-L * 0.19, L * 0.08]) {
      addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.50, hz], [B * 0.68, 0.95, L * 0.23]);
      addMesh(root, UNIT_BOX, mats.red, [0, deckBaseY + 1.04, hz], [B * 0.66, 0.22, L * 0.22]);
      for (let r = -2; r <= 2; r++) {
        addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 1.17, hz + r * (L * 0.04)], [B * 0.64, 0.06, 0.12]);
      }
    }
    addDeckCrane(root, mats.orange, mats.darkMetal, -B * 0.36, deckBaseY + 0.08, -L * 0.05, 5.4, 0.32);
    addDeckCrane(root, mats.orange, mats.darkMetal, -B * 0.36, deckBaseY + 0.08,  L * 0.21, 5.4, -0.22);

    addSculptedBridge(root, mats, {
      y: deckBaseY, z: L * 0.36, width: B * 0.76, depth: L * 0.15,
      tiers: 2, wingSpan: 1.2, funnelColors: [0xd43028, 0x1a2638], radarsArr: radars,
    });
    addLifeboat(root, mats.orange, mats.darkMetal, 1, B * 0.42, deckBaseY + 1.9, L * 0.36, 2.2);
    addDeckWorkLight(0, deckBaseY + 2.8, L * 0.26, 6.5, 18);

  } else if (id === 'psv' || id === 'offshore') {
    // --- 4. OFFSHORE PSV ULSTEIN X-BOW + HÉLIPORT + GRUE KNUCKLE-BOOM ---
    const bz = -L * 0.21;
    const br = addSculptedBridge(root, mats, {
      y: deckBaseY + 0.35, z: bz, width: B * 0.76, depth: L * 0.20,
      tiers: 2, wingSpan: 1.45, hasFunnel: false, radarsArr: radars,
    });
    // Twin angled offshore exhaust stacks with heat shields & chrome tips
    for (const sx of [-B * 0.23, B * 0.23]) {
      addMesh(root, UNIT_CYL, mats.orange, [sx, deckBaseY + 2.95, bz + L * 0.13], [0.30, 3.7, 0.30], [0.08, 0, 0]);
      addMesh(root, UNIT_CYL, mats.darkMetal, [sx, deckBaseY + 4.45, bz + L * 0.14], [0.33, 0.36, 0.33]);
      addMesh(root, UNIT_CYL, mats.chrome, [sx, deckBaseY + 4.90, bz + L * 0.15], [0.18, 0.62, 0.18]);
    }
    // Cantilevered Octagonal Helideck over X-Bow with crisp diagonal steel lattice trusses & safety net!
    const hy = br.topY + 0.22;
    const hz = -L * 0.38;
    const hRad = B * 0.49;
    const heliDisc = new THREE.Mesh(new THREE.CylinderGeometry(hRad, hRad * 0.94, 0.26, 8), mats.helideck);
    heliDisc.position.set(0, hy, hz);
    heliDisc.castShadow = true;
    heliDisc.receiveShadow = true;
    root.add(heliDisc);
    const netRing = new THREE.Mesh(new THREE.TorusGeometry(hRad * 1.05, 0.065, 8, 16), mats.white);
    netRing.rotation.x = Math.PI * 0.5;
    netRing.position.set(0, hy + 0.05, hz);
    root.add(netRing);
    for (const sx of [-hRad * 0.54, hRad * 0.54]) {
      addWireSegment(root, mats.darkMetal, [sx, deckBaseY + 1.15, hz + 1.35], [sx, hy - 0.12, hz], 0.11);
      addWireSegment(root, mats.darkMetal, [sx * 0.72, deckBaseY + 1.35, hz - 1.15], [sx * 0.82, hy - 0.12, hz - 0.45], 0.11);
      // Diagonal X-brace cross struts
      addWireSegment(root, mats.darkMetal, [sx, deckBaseY + 1.15, hz + 1.35], [0, hy - 0.12, hz - 0.45], 0.075);
      addWireSegment(root, mats.darkMetal, [sx * 0.72, deckBaseY + 1.35, hz - 1.15], [sx, hy - 0.12, hz + 0.5], 0.075);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lx = Math.cos(a) * (hRad + 0.10), lz = hz + Math.sin(a) * (hRad + 0.10);
      addMesh(root, UNIT_SPH, mats.glowAmber, [lx, hy + 0.16, lz], [0.08, 0.08, 0.08], [0, 0, 0], false);
      addGlowHalo(root, 0xffaa22, [lx, hy + 0.18, lz], 0.90, 0.80);
    }

    // Heavy Aft Offshore Cargo Deck: steel crash rails, drill pipes, twin 20ft containers, knuckle-boom crane & stern roller!
    for (const side of [-1, 1]) {
      addWireSegment(root, mats.white, [side * (B * 0.42), deckBaseY + 0.95, bz + L * 0.15], [side * (B * 0.40), deckBaseY + 0.95, L * 0.46], 0.055);
      for (let z = bz + L * 0.18; z <= L * 0.44; z += 2.2) {
        addWireSegment(root, mats.white, [side * (B * 0.41), deckBaseY + 0.05, z], [side * (B * 0.41), deckBaseY + 0.95, z], 0.04);
      }
    }
    // Stacked orange offshore drill-pipe racks
    for (let p = -2; p <= 2; p++) {
      addMesh(root, UNIT_CYL, mats.orange, [p * 0.40 - 0.85, deckBaseY + 0.28, L * 0.17], [0.16, L * 0.36, 0.16], [Math.PI * 0.5, 0, 0]);
      if (Math.abs(p) <= 1) {
        addMesh(root, UNIT_CYL, mats.orange, [p * 0.40 - 0.85, deckBaseY + 0.56, L * 0.17], [0.16, L * 0.36, 0.16], [Math.PI * 0.5, 0, 0]);
      }
    }
    const cTex0 = getContainerTextures(1);
    const cMat0 = new THREE.MeshStandardMaterial({ ...cTex0, bumpScale: 0.04, roughness: 0.56, envMapIntensity: 0.78 });
    const cTex1 = getContainerTextures(3);
    const cMat1 = new THREE.MeshStandardMaterial({ ...cTex1, bumpScale: 0.04, roughness: 0.56, envMapIntensity: 0.78 });
    addMesh(root, UNIT_BOX, cMat0, [B * 0.21, deckBaseY + 0.76, L * 0.08], [1.45, 1.45, 3.2]);
    addMesh(root, UNIT_BOX, cMat1, [B * 0.21, deckBaseY + 0.76, L * 0.26], [1.45, 1.45, 2.8]);
    // Heavy steel stern anchor-handling roller
    addMesh(root, UNIT_CYL, mats.darkMetal, [0, deckBaseY + 0.22, L * 0.485], [0.42, B * 0.42, 0.42], [0, 0, Math.PI * 0.5]);
    addDeckCrane(root, mats.red, mats.darkMetal, B * 0.34, deckBaseY + 0.08, L * 0.34, 5.9, -0.78);
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.43, deckBaseY + 2.35, bz + 0.4, 2.2);
    addDeckWorkLight(-B * 0.18, deckBaseY + 3.2, bz + L * 0.12, 8.0, 20);
    addDeckWorkLight( B * 0.18, deckBaseY + 3.2, bz + L * 0.12, 8.0, 20);

  } else if (id === 'roro') {
    // --- 5. ROULIER VOITURIER PCTC (Streamlined Grimaldi / Wallenius Car Carrier!) ---
    // Tapered aerodynamic upper car-deck housing (sloped chamfered bow nested flush inside curved hull!)
    addMesh(root, createRoundedDeckGeo(B * 0.88, 1.75, L * 0.78, 1.85, 0.1), mats.white, [0, deckBaseY + 0.88, L * 0.05]);
    const bowProw = addMesh(root, createRoundedDeckGeo(B * 0.62, 1.50, L * 0.11, 1.15, 0.1), mats.white, [0, deckBaseY + 0.74, -L * 0.31]);
    bowProw.rotation.x = 0.22;
    // Bold dynamic company hull livery band wrapping the upper car-deck!
    addMesh(root, createRoundedDeckGeo(B * 0.896, 0.34, L * 0.76, 1.80, 0.1), mats.hull, [0, deckBaseY + 0.30, L * 0.05]);
    // Crisp top weather-deck safety railing perimeter along the full car-carrier deck!
    addRailingPerimeter(root, mats.chrome, 0, deckBaseY + 1.78, L * 0.04, B * 0.86, L * 0.76, 0.36);
    // Recessed dark ventilation louver bays + structural vertical stiffener ribs
    for (const side of [-1, 1]) {
      for (let i = -4; i <= 4; i++) {
        addMesh(root, UNIT_BOX, mats.darkMetal, [side * (B * 0.456), deckBaseY + 1.04, L * 0.04 + i * (L * 0.078)], [0.07, 0.56, L * 0.048]);
      }
      // Side pilot boarding doors & deck vents
      addMesh(root, UNIT_BOX, mats.darkMetal, [side * (B * 0.458), deckBaseY - 1.15, -L * 0.06], [0.08, 1.10, L * 0.065]);
    }
    // Sleek Panoramic Forward Navigation Bridge with wide cantilevered docking wings!
    addSculptedBridge(root, mats, {
      y: deckBaseY + 1.76, z: -L * 0.24, width: B * 0.82, depth: L * 0.14,
      tiers: 1, wingSpan: 2.2, hasFunnel: false, radarsArr: radars,
    });
    // Roof-top ventilation cowls & solar/AC deck units
    for (const vz of [0.0, L * 0.14, L * 0.22]) {
      addMesh(root, UNIT_BOX, mats.white, [-B * 0.22, deckBaseY + 2.02, vz], [1.25, 0.50, 1.65]);
      addMesh(root, UNIT_BOX, mats.darkMetal, [-B * 0.22, deckBaseY + 2.28, vz], [1.05, 0.08, 1.45]);
    }
    // Sculpted Aft Airfoil Funnel in dynamic company livery + dark soot cowl!
    const rf = new THREE.Group();
    rf.position.set(0, deckBaseY + 1.78, L * 0.33);
    rf.rotation.x = 0.16;
    addMesh(rf, createAirfoilFunnelGeo(B * 0.26, 2.35, L * 0.10), mats.hull, [0, 0, 0]);
    addMesh(rf, createAirfoilFunnelGeo(B * 0.25, 0.32, L * 0.098), mats.orange, [0, 1.45, 0]);
    addMesh(rf, createAirfoilFunnelGeo(B * 0.24, 0.44, L * 0.095), mats.darkMetal, [0, 2.35, 0]);
    root.add(rf);
    // Iconic Angled Hydraulic Stern Quarter-Ramp + Twin Steel Gantry Posts & Lift Cables!
    addMesh(root, UNIT_BOX, mats.yellow, [B * 0.14, deckBaseY - 0.55, L * 0.50], [B * 0.42, 4.1, 0.26], [0.28, 0.12, 0]);
    addMesh(root, UNIT_BOX, mats.darkMetal, [B * 0.14, deckBaseY - 0.55, L * 0.515], [B * 0.36, 3.7, 0.06], [0.28, 0.12, 0]);
    addWireSegment(root, mats.white, [B * 0.34, deckBaseY + 1.76, L * 0.42], [B * 0.34, deckBaseY + 3.45, L * 0.44], 0.11);
    addWireSegment(root, mats.white, [-B * 0.06, deckBaseY + 1.76, L * 0.42], [-B * 0.06, deckBaseY + 3.45, L * 0.44], 0.11);
    addWireSegment(root, mats.darkMetal, [B * 0.34, deckBaseY + 3.35, L * 0.44], [B * 0.32, deckBaseY + 0.55, L * 0.55], 0.045);
    addWireSegment(root, mats.darkMetal, [-B * 0.06, deckBaseY + 3.35, L * 0.44], [-B * 0.04, deckBaseY + 0.55, L * 0.55], 0.045);
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.48, deckBaseY + 1.0, L * 0.22, 2.4);
    addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.48, deckBaseY + 1.0, L * 0.22, 2.4);
    addDeckWorkLight(0, deckBaseY + 2.0, L * 0.44, 7.0, 16);

  } else if (id === 'bulker') {
    // --- 6. VRAQUIER PANAMAX (5 Sculpted Sloped Holds + 4 Tall Cranes + Free-Fall Lifeboat!) ---
    addMesh(root, UNIT_BOX, mats.white, [0, hull.sheerAt(0.08) + 0.58, -L * 0.41], [B * 0.46, 1.05, 0.28], [-0.25, 0, 0]);
    const holds = 5;
    const zStart = -L * 0.34, zEnd = L * 0.22;
    const step = (zEnd - zStart) / holds;
    for (let i = 0; i < holds; i++) {
      const hz = zStart + (i + 0.5) * step;
      // Stepped coaming + corrugated hatch cover + hydraulic ribs
      addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.52, hz], [B * 0.68, 0.98, step * 0.76]);
      addMesh(root, UNIT_BOX, mats.red, [0, deckBaseY + 1.12, hz], [B * 0.64, 0.24, step * 0.72]);
      addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 1.26, hz], [B * 0.60, 0.08, 0.14]);
      if (i < holds - 1) {
        addDeckCrane(root, mats.yellow, mats.darkMetal, 0, deckBaseY + 0.08, hz + step * 0.5, 6.2, i % 2 === 0 ? 0.16 : -0.16);
      }
    }
    addSculptedBridge(root, mats, {
      y: deckBaseY, z: L * 0.36, width: B * 0.74, depth: L * 0.15,
      tiers: 3, wingSpan: 1.9, funnelColors: [0xd96b1f, 0x162232], radarsArr: radars,
    });
    // Free-fall orange lifeboat angled on stern steel launch skid!
    addWireSegment(root, mats.darkMetal, [0, deckBaseY + 1.0, L * 0.44], [0, deckBaseY + 2.5, L * 0.49], 0.14);
    const ffBoat = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.8, 8, 12), mats.orange);
    ffBoat.position.set(0, deckBaseY + 1.95, L * 0.47);
    ffBoat.rotation.x = Math.PI * 0.5 - 0.48;
    root.add(ffBoat);
    addDeckWorkLight(0, deckBaseY + 3.8, L * 0.26, 7.0, 20);

  } else if (id === 'ferry') {
    // --- 7. GRAND FERRY MÉDITERRANÉEN (Sleek Luxury Cruise-Ferry Marseille–Alger!) ---
    addMesh(root, createRoundedDeckGeo(B * 0.88, 2.35, L * 0.76, 1.30, 0.68), mats.cabinFerry, [0, deckBaseY + 1.18, -L * 0.02]);
    addMesh(root, createRoundedDeckGeo(B * 0.91, 0.15, L * 0.79, 1.38, 0.1), mats.white, [0, deckBaseY + 2.42, -L * 0.02]);
    addMesh(root, createRoundedDeckGeo(B * 0.79, 1.85, L * 0.62, 1.18, 0.66), mats.cabinFerry, [0, deckBaseY + 3.40, -L * 0.06]);
    addMesh(root, createRoundedDeckGeo(B * 0.82, 0.15, L * 0.65, 1.26, 0.1), mats.white, [0, deckBaseY + 4.38, -L * 0.06]);
    addRailingPerimeter(root, mats.chrome, 0, deckBaseY + 4.46, -L * 0.06, B * 0.75, L * 0.58, 0.38);

    // Terraced Aft Lido Deck with Illuminated Turquoise Pool!
    addMesh(root, createRoundedDeckGeo(B * 0.44, 0.24, L * 0.14, 0.55, 0.1), mats.white, [0, deckBaseY + 2.58, L * 0.30]);
    addMesh(root, createRoundedDeckGeo(B * 0.34, 0.08, L * 0.10, 0.42, 0.1), mats.poolWater, [0, deckBaseY + 2.71, L * 0.30]);
    addDeckWorkLight(0, deckBaseY + 4.1, L * 0.29, 5.5, 16);

    addSculptedBridge(root, mats, {
      y: deckBaseY + 4.42, z: -L * 0.29, width: B * 0.74, depth: L * 0.14,
      tiers: 1, wingSpan: 3.1, hasFunnel: false, isFerry: true, radarsArr: radars,
    });

    const fRed = new THREE.MeshPhysicalMaterial({ color: 0xc22822, roughness: 0.30, metalness: 0.22, clearcoat: 0.55 });
    for (const side of [-1, 1]) {
      const f = new THREE.Group();
      f.position.set(side * B * 0.19, deckBaseY + 4.45, L * 0.07);
      f.rotation.x = 0.22;
      addMesh(f, createAirfoilFunnelGeo(1.05, 2.35, 3.1), fRed, [0, 0, 0]);
      addMesh(f, createAirfoilFunnelGeo(1.65, 0.26, 1.85), mats.white, [0, 2.30, 0.14]);
      addMesh(f, UNIT_CYL, mats.chrome, [0, 2.68, 0.08], [0.18, 0.62, 0.18]);
      root.add(f);
    }
    for (const side of [-1, 1]) {
      for (const lz of [-L * 0.12, L * 0.04, L * 0.18]) {
        addLifeboat(root, mats.orange, mats.darkMetal, side, B * 0.45, deckBaseY + 2.32, lz, 2.3);
      }
      addLifeRaftPods(root, mats.white, mats.darkMetal, side, B * 0.42, deckBaseY + 4.68, L * 0.14, 3);
    }

  } else if (id === 'feeder' || id === 'container') {
    // --- 8 & 10. PORTE-CONTENEURS (FEEDER & COLOSSAL ULCV 400m!) ---
    const isULCV = id === 'container';
    const cCount = getContainerLineCount();
    const contMats = [];
    for (let i = 0; i < cCount; i++) {
      const ct = getContainerTextures(i);
      contMats.push(new THREE.MeshStandardMaterial({ map: ct.map, bumpMap: ct.bumpMap, bumpScale: 0.04, roughness: 0.50, metalness: 0.24 }));
    }

    // Flared Bow Wave-Breaker Shield
    addMesh(root, UNIT_BOX, mats.white, [0, hull.sheerAt(0.08) + 0.85, -L * 0.41], [B * 0.54, 1.45, 0.36], [-0.28, 0, 0]);

    const bays = isULCV ? 9 : 5;
    const cols = isULCV ? 6 : 4;
    const tiersMax = isULCV ? 5 : 3;
    const cw = (B * 0.86) / cols;
    const ch = isULCV ? 0.94 : 0.82;
    const zStart = -L * 0.36;
    const zEnd = isULCV ? L * 0.41 : L * 0.24;
    const bayStep = (zEnd - zStart) / bays;
    const bridgeBay = isULCV ? 2 : -1;

    for (let b = 0; b < bays; b++) {
      if (b === bridgeBay || (isULCV && b === 7)) continue;
      const bz = zStart + (b + 0.5) * bayStep;
      // Realistic Transverse Steel Lashing Bridge between container bays!
      addMesh(root, UNIT_BOX, mats.white, [0, deckBaseY + ch * 1.1, bz - bayStep * 0.48], [B * 0.82, 0.14, 0.18]);
      for (let c = 0; c < cols; c++) {
        const cx = -((cols - 1) * 0.5) * cw + c * cw;
        if (b === 0 && (c === 0 || c === cols - 1)) continue;
        const hTiers = tiersMax - ((b === 0 || b === bays - 1) ? 1 : 0) - ((b + c) % 3 === 0 ? 1 : 0);
        for (let t = 0; t < hTiers; t++) {
          const mat = contMats[(b * 5 + c * 3 + t * 2) % cCount];
          addMesh(root, UNIT_BOX, mat, [cx, deckBaseY + (t + 0.5) * ch + 0.08, bz], [cw * 0.92, ch * 0.94, bayStep * 0.84]);
        }
      }
    }

    if (isULCV) {
      const midZ = zStart + (bridgeBay + 0.5) * bayStep;
      addSculptedBridge(root, mats, {
        y: deckBaseY, z: midZ, width: B * 0.86, depth: bayStep * 0.85,
        tiers: 5, wingSpan: 3.2, hasFunnel: false, radarsArr: radars,
      });
      const aftZ = zStart + 7.5 * bayStep;
      addMesh(root, createRoundedDeckGeo(B * 0.42, 4.6, bayStep * 0.78, 0.45, 0.50), mats.white, [0, deckBaseY + 2.3, aftZ]);
      const af = new THREE.Group();
      af.position.set(0, deckBaseY + 4.6, aftZ);
      af.rotation.x = 0.10;
      addMesh(af, createAirfoilFunnelGeo(B * 0.30, 2.2, bayStep * 0.58), mats.hull, [0, 0, 0]);
      addMesh(af, createAirfoilFunnelGeo(B * 0.28, 0.45, bayStep * 0.54), mats.darkMetal, [0, 2.2, 0]);
      root.add(af);
      addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.46, deckBaseY + 2.6, midZ, 2.5);
      addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.46, deckBaseY + 2.6, midZ, 2.5);
      addDeckWorkLight(0, deckBaseY + 5.6, midZ - bayStep * 0.6, 8.0, 24);
    } else {
      addSculptedBridge(root, mats, {
        y: deckBaseY, z: L * 0.36, width: B * 0.80, depth: L * 0.14,
        tiers: 3, wingSpan: 2.0, funnelColors: [0x1c4a8a, 0x101824], radarsArr: radars,
      });
      addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.44, deckBaseY + 2.3, L * 0.36, 2.2);
      addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.44, deckBaseY + 2.3, L * 0.36, 2.2);
      addDeckWorkLight(0, deckBaseY + 3.6, L * 0.26, 7.0, 18);
    }

  } else if (id === 'chem' || id === 'tanker') {
    // --- 9 & 11. CHIMIQUIER INOX & SUPERTANKER VLCC 330m ---
    const isVLCC = id === 'tanker';
    addMesh(root, UNIT_BOX, mats.white, [0, hull.sheerAt(0.08) + 0.68, -L * 0.41], [B * 0.48, 1.15, 0.30], [-0.26, 0, 0]);
    // Elevated Central Steel Catwalk Spine running bow-to-stern!
    addMesh(root, UNIT_BOX, mats.chrome, [0, deckBaseY + 0.92, -L * 0.06], [isVLCC ? 0.95 : 0.72, 0.12, L * 0.68]);
    for (let i = -6; i <= 6; i++) {
      addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.46, -L * 0.06 + i * (L * 0.052)], [0.68, 0.92, 0.12]);
    }
    const pipeMat = isVLCC ? mats.darkMetal : mats.chrome;
    for (const px of [-B * 0.24, -B * 0.15, B * 0.15, B * 0.24]) {
      addMesh(root, UNIT_CYL, pipeMat, [px, deckBaseY + 0.36, -L * 0.06], [isVLCC ? 0.20 : 0.14, L * 0.66, isVLCC ? 0.20 : 0.14], [Math.PI * 0.5, 0, 0]);
    }
    addMesh(root, UNIT_BOX, mats.yellow, [0, deckBaseY + 0.62, -L * 0.04], [B * 0.78, 0.54, 1.95]);
    addDeckCrane(root, mats.yellow, mats.darkMetal, -B * 0.34, deckBaseY + 0.08, -L * 0.04, 5.0, 0.4);
    if (isVLCC) {
      addDeckCrane(root, mats.yellow, mats.darkMetal, B * 0.34, deckBaseY + 0.08, -L * 0.04, 5.0, -0.4);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.26, B * 0.26, 0.10, 24), mats.helideck);
      pad.position.set(-B * 0.16, deckBaseY + 0.08, L * 0.16);
      pad.receiveShadow = true;
      root.add(pad);
    }

    addSculptedBridge(root, mats, {
      y: deckBaseY, z: L * 0.37, width: B * 0.70, depth: L * 0.14,
      tiers: isVLCC ? 4 : 3, wingSpan: isVLCC ? 2.6 : 1.7,
      funnelColors: isVLCC ? [0xb82222, 0x101824] : [0x1c7a52, 0x101824], radarsArr: radars,
    });
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.41, deckBaseY + 2.5, L * 0.37, 2.4);
    addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.41, deckBaseY + 2.5, L * 0.37, 2.4);
    addDeckWorkLight(0, deckBaseY + 4.4, L * 0.26, 7.5, 22);

  } else if (id === 'lng') {
    // --- 12. MÉTHANIER GNL GÉANT (4 Glossy Pearl-White Moss Spheres + Cylindrical Skirts!) ---
    addMesh(root, UNIT_BOX, mats.white, [0, hull.sheerAt(0.08) + 0.75, -L * 0.41], [B * 0.50, 1.25, 0.32], [-0.26, 0, 0]);
    const mossMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f8fc, roughness: 0.16, metalness: 0.18, clearcoat: 0.88, clearcoatRoughness: 0.12,
    });
    const sphereR = Math.min(B * 0.39, L * 0.086);
    const zStart = -L * 0.31, zEnd = L * 0.19;
    for (let i = 0; i < 4; i++) {
      const sz = zStart + (i / 3) * (zEnd - zStart);
      // Raised protective cylindrical steel tank skirt
      addMesh(root, UNIT_CYL, mats.steelGreenDeck, [0, deckBaseY + sphereR * 0.28, sz], [sphereR * 0.96, sphereR * 0.56, sphereR * 0.96]);
      // Giant gleaming Moss spherical cryogenic tank!
      const sph = new THREE.Mesh(new THREE.SphereGeometry(sphereR, 26, 18), mossMat);
      sph.position.set(0, deckBaseY + sphereR * 0.54, sz);
      sph.castShadow = true;
      sph.receiveShadow = true;
      root.add(sph);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(sphereR * 1.01, 0.15, 10, 28), mats.chrome);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, deckBaseY + sphereR * 0.54, sz);
      root.add(ring);
      addMesh(root, UNIT_CYL, mats.chrome, [0, deckBaseY + sphereR * 1.54, sz], [sphereR * 0.24, 0.50, sphereR * 0.24]);
    }
    addMesh(root, UNIT_BOX, mats.chrome, [0, deckBaseY + sphereR * 1.62, (zStart + zEnd) * 0.5], [0.95, 0.18, (zEnd - zStart) + 2.0]);
    addSculptedBridge(root, mats, {
      y: deckBaseY, z: L * 0.37, width: B * 0.76, depth: L * 0.14,
      tiers: 4, wingSpan: 2.5, funnelColors: [0x1c78c0, 0x101824], radarsArr: radars,
    });
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.43, deckBaseY + 2.6, L * 0.37, 2.4);
    addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.43, deckBaseY + 2.6, L * 0.37, 2.4);
    addDeckWorkLight(0, deckBaseY + 4.4, L * 0.26, 8.0, 24);

  } else if (id === 'fast_ferry') {
    // --- 13. NGV FERRY RAPIDE (38 nds · TRUE WAVE-PIERCING TWIN-HULL CATAMARAN!) ---
    hull.group.visible = false; // Replace monohull with two authentic razor-sharp catamaran demihulls!
    const catRedMat = new THREE.MeshPhysicalMaterial({ color: 0xb81d28, roughness: 0.36, metalness: 0.22, clearcoat: 0.38, envMapIntensity: 0.80 });
    const catWhiteMat = new THREE.MeshPhysicalMaterial({ color: 0xd4dce4, roughness: 0.40, metalness: 0.14, clearcoat: 0.26, envMapIntensity: 0.76 });
    const hullOffset = B * 0.37;
    for (const side of [-1, 1]) {
      const demi = buildLoftedHull({
        length: L * 1.02,
        beam: B * 0.26,
        draft: 1.75,
        freeboard: 2.30,
        sheerBow: 0.76,
        sheerStern: 0.10,
        bowSharpness: 0.94,
        sternWidth: 0.72,
        flare: 0.08,
        bulwarkH: 0.16,
        hullMat: catWhiteMat,
        antiFoulMat: catRedMat,
        capRailMat: catWhiteMat,
        deckMat: mats.steelGrayDeck,
      });
      demi.group.position.x = side * hullOffset;
      root.add(demi.group);
      // Twin transom hydrojet waterjet nozzles per demihull!
      for (const jx of [-0.34, 0.34]) {
        addMesh(root, UNIT_CYL, mats.darkMetal, [side * hullOffset + jx, -0.05, L * 0.50], [0.34, 0.44, 0.34], [Math.PI * 0.5, 0, 0]);
        addGlowHalo(root, 0x38bdf8, [side * hullOffset + jx, -0.05, L * 0.52], 1.15, 0.78);
      }
    }
    // Central wave-piercing bow nacelle (shorter & slightly higher so twin catamaran bow tunnel arches clearly!)
    const nacelle = buildLoftedHull({
      length: L * 0.28,
      beam: B * 0.24,
      draft: 0.15,
      freeboard: 1.55,
      sheerBow: 0.55,
      sheerStern: 0.08,
      bowSharpness: 0.92,
      sternWidth: 0.85,
      flare: 0.14,
      bulwarkH: 0.10,
      hullMat: catWhiteMat,
      antiFoulMat: catRedMat,
      capRailMat: catWhiteMat,
      deckMat: mats.steelGrayDeck,
    });
    nacelle.group.position.set(0, 0.85, -L * 0.24);
    root.add(nacelle.group);
    // Main aerodynamic bridge-deck platform spanning across both demihulls + crisp flush company & crimson bands!
    addMesh(root, createRoundedDeckGeo(B * 0.98, 0.88, L * 0.78, 1.15, 0.1), catWhiteMat, [0, 2.38, L * 0.06]);
    addMesh(root, createRoundedDeckGeo(B * 1.00, 0.34, L * 0.74, 1.12, 0.1), mats.hull, [0, 2.24, L * 0.06]);
    // Lower panoramic passenger salon with sweeping wraparound black glass ribbon + upper crimson racing stripe!
    addMesh(root, createRoundedDeckGeo(B * 0.92, 1.15, L * 0.72, 1.10, 0.25), catWhiteMat, [0, 3.24, L * 0.06]);
    addMesh(root, createRoundedDeckGeo(B * 0.94, 0.58, L * 0.68, 1.05, 1.0), mats.bridgeGlass, [0, 3.30, L * 0.04]);
    addMesh(root, createRoundedDeckGeo(B * 0.95, 0.22, L * 0.70, 1.08, 0.1), catRedMat, [0, 2.74, L * 0.06]);
    // Upper sun-lounge deck + railings + panoramic forward-raked hydrojet navigation bridge!
    addMesh(root, createRoundedDeckGeo(B * 0.78, 0.96, L * 0.52, 0.95, 0.25), catWhiteMat, [0, 4.24, L * 0.07]);
    addMesh(root, createRoundedDeckGeo(B * 0.80, 0.52, L * 0.46, 0.90, 1.0), mats.bridgeGlass, [0, 4.30, L * 0.04]);
    addRailingPerimeter(root, mats.chrome, 0, 3.84, L * 0.10, B * 0.88, L * 0.64, 0.34);
    const topBridge = addMesh(root, createRoundedDeckGeo(B * 0.58, 0.78, L * 0.22, 0.65, 1.0), mats.bridgeGlass, [0, 5.08, -L * 0.06]);
    topBridge.rotation.x = -0.16;
    addMesh(root, createRoundedDeckGeo(B * 0.62, 0.14, L * 0.26, 0.68, 0.1), catWhiteMat, [0, 5.52, -L * 0.05]);
    // Port & Starboard bridge-wing navigation lamps + twin SATCOM radomes
    addMesh(root, UNIT_SPH, mats.glowRed, [-B * 0.34, 5.42, -L * 0.08], [0.12, 0.12, 0.12], [0, 0, 0], false);
    addGlowHalo(root, 0xff2b24, [-B * 0.34, 5.42, -L * 0.08], 1.4, 0.88);
    addMesh(root, UNIT_SPH, mats.glowGreen, [ B * 0.34, 5.42, -L * 0.08], [0.12, 0.12, 0.12], [0, 0, 0], false);
    addGlowHalo(root, 0x22ff6a, [ B * 0.34, 5.42, -L * 0.08], 1.4, 0.88);
    for (const sx of [-B * 0.18, B * 0.18]) {
      addMesh(root, UNIT_SPH, catWhiteMat, [sx, 5.78, L * 0.04], [0.34, 0.34, 0.34]);
    }
    // Twin slanted aerodynamic aft exhaust fins (white & racing red tip!)
    for (const fx of [-B * 0.32, B * 0.32]) {
      const fin = new THREE.Group();
      fin.position.set(fx, 4.70, L * 0.31);
      fin.rotation.x = 0.26;
      addMesh(fin, createAirfoilFunnelGeo(0.75, 1.55, 2.2), catWhiteMat, [0, 0, 0]);
      addMesh(fin, createAirfoilFunnelGeo(0.72, 0.34, 1.95), catRedMat, [0, 1.55, 0]);
      root.add(fin);
    }
    addLifeRaftPods(root, catWhiteMat, mats.darkMetal, -1, B * 0.43, 3.85, L * 0.18, 3);
    addLifeRaftPods(root, catWhiteMat, mats.darkMetal,  1, B * 0.43, 3.85, L * 0.18, 3);
    addRadarMast(root, catWhiteMat, mats.darkMetal, mats.glowWhite, radars, 0, 5.58, -L * 0.04, 2.4, 1.8);
    addDeckWorkLight(0, 5.2, -L * 0.16, 7.0, 18);

  } else if (id === 'icebreaker') {
    // --- 14. BRISE-GLACE NUCLÉAIRE ARKTIKA (Two-Tone Red/Black Polar Armored Hull + Rescue Heli!) ---
    // Heavy matte-black armored ice-belt strake wrapping lower bow & flanks!
    const iceBeltMat = new THREE.MeshStandardMaterial({ color: 0x111824, roughness: 0.58, metalness: 0.42 });
    const iceBelt = buildLoftedHull({
      length: L * 1.006,
      beam: B * 1.015,
      draft: 2.2,
      freeboard: 1.55,
      sheerBow: 0.85,
      sheerStern: 0.18,
      bowSharpness: 0.62,
      sternWidth: 0.80,
      flare: 0.26,
      bulwarkH: 0.04,
      hullMat: iceBeltMat,
      antiFoulMat: iceBeltMat,
      capRailMat: iceBeltMat,
      deckMat: iceBeltMat,
    });
    iceBelt.group.position.y = -0.10;
    root.add(iceBelt.group);

    // Forward forecastle ice-breaker cargo hold, winches & articulated polar crane
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, hull.sheerAt(0.08) + 0.32, -L * 0.38], [B * 0.48, 0.72, 0.48], [-0.28, 0, 0]);
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.44, -L * 0.28], [B * 0.50, 0.76, L * 0.12]);
    addDeckCrane(root, mats.white, mats.darkMetal, -B * 0.20, deckBaseY + 0.12, -L * 0.19, 4.6, 0.35);

    // Commanding 5-tier stepped White Polar Nuclear Superstructure!
    addSculptedBridge(root, mats, {
      y: deckBaseY, z: -L * 0.02, width: B * 0.86, depth: L * 0.30,
      tiers: 5, wingSpan: 2.4, hasFunnel: false, isFerry: false, radarsArr: radars,
    });
    // Twin bright ice-navigation searchlight housings & glowing white halos on bridge wings!
    for (const sx of [-B * 0.42, B * 0.42]) {
      addMesh(root, UNIT_SPH, mats.glowWhite, [sx, deckBaseY + 6.75, -L * 0.12], [0.16, 0.16, 0.16], [0, 0, 0], false);
      addGlowHalo(root, 0xe0f2fe, [sx, deckBaseY + 6.75, -L * 0.13], 2.2, 0.92);
      // Twin prominent polar SATCOM radome spheres flanking the bridge roof!
      addMesh(root, UNIT_CYL, mats.darkMetal, [sx * 0.78, deckBaseY + 7.25, -L * 0.06], [0.14, 0.45, 0.14]);
      addMesh(root, UNIT_SPH, mats.white, [sx * 0.78, deckBaseY + 7.72, -L * 0.06], [0.48, 0.48, 0.48]);
    }
    // Iconic White & Black Armored Nuclear Exhaust Stack Casing + Aft Mast!
    addMesh(root, createRoundedDeckGeo(B * 0.44, 2.35, L * 0.12, 0.42, 0.2), mats.white, [0, deckBaseY + 6.0, L * 0.12]);
    for (const fx of [-B * 0.13, B * 0.13]) {
      const f = new THREE.Group();
      f.position.set(fx, deckBaseY + 7.1, L * 0.13);
      f.rotation.x = 0.08;
      addMesh(f, createAirfoilFunnelGeo(0.95, 1.55, 1.85), mats.darkMetal, [0, 0, 0]);
      root.add(f);
    }
    // Raised Aft Polar Helideck + Safety Net + Detailed 3D Orange Polar Rescue Helicopter!
    const heliY = deckBaseY + 1.48;
    addMesh(root, createRoundedDeckGeo(B * 0.86, 1.42, L * 0.28, 0.55, 0.35), mats.white, [0, deckBaseY + 0.72, L * 0.34]);
    const hPad = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.36, B * 0.36, 0.14, 28), mats.helideck);
    hPad.position.set(0, heliY + 0.06, L * 0.35);
    root.add(hPad);
    addDetailedHelicopter(root, 0, heliY + 0.50, L * 0.35, 0.96, mats.orange, mats.white);

    // Pair of enclosed orange polar lifeboats under davits on both flanks
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.45, deckBaseY + 2.6, L * 0.12, 2.5);
    addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.45, deckBaseY + 2.6, L * 0.12, 2.5);
    addDeckWorkLight(0, deckBaseY + 5.8, L * 0.24, 8.0, 24);

  } else if (id === 'cable_layer') {
    // --- 15. CÂBLIER & OFFSHORE BOURBON HORIZON (X-Bow + Ribbed Yellow Carousel + Sheave A-Frame!) ---
    // Iconic Offshore High-Visibility Orange Hull Flank Stripe along the dark navy X-Bow hull!
    for (const side of [-1, 1]) {
      for (let s = 0; s < 6; s++) {
        const t0 = 0.08 + s * 0.145;
        const t1 = t0 + 0.145;
        const x0 = side * (hull.halfWidthAt(t0, 0.55) + 0.05);
        const z0 = hull.zAt(t0, 0.55);
        const x1 = side * (hull.halfWidthAt(t1, 0.55) + 0.05);
        const z1 = hull.zAt(t1, 0.55);
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        const stripe = new THREE.Mesh(UNIT_BOX, mats.orange);
        stripe.position.set((x0 + x1) * 0.5, hull.sheerAt((t0 + t1) * 0.5) * 0.52, (z0 + z1) * 0.5);
        stripe.scale.set(0.08, 0.52, segLen + 0.15);
        stripe.rotation.y = Math.atan2(x1 - x0, z1 - z0);
        root.add(stripe);
      }
    }
    // Elevated Octagonal Forward Helideck on 6 Steel Lattice Struts + 8 Glowing Green Perimeter Lights!
    const fHeliY = deckBaseY + 4.45;
    const fPadR = B * 0.39;
    const fPad = new THREE.Mesh(new THREE.CylinderGeometry(fPadR, fPadR, 0.18, 8), mats.helideck);
    fPad.position.set(0, fHeliY, -L * 0.38);
    root.add(fPad);
    const netRim = new THREE.Mesh(new THREE.TorusGeometry(fPadR * 1.04, 0.07, 6, 8), mats.darkMetal);
    netRim.rotation.x = Math.PI * 0.5;
    netRim.position.set(0, fHeliY + 0.04, -L * 0.38);
    root.add(netRim);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const lx = Math.cos(a) * fPadR * 0.96;
      const lz = -L * 0.38 + Math.sin(a) * fPadR * 0.96;
      addMesh(root, UNIT_SPH, mats.glowGreen, [lx, fHeliY + 0.14, lz], [0.08, 0.08, 0.08], [0, 0, 0], false);
      if (i % 2 === 0) {
        addWireSegment(root, mats.darkMetal, [lx * 0.65, deckBaseY + 1.4, -L * 0.31], [lx * 0.88, fHeliY - 0.05, lz], 0.10);
      }
    }
    // Tall 4-tier DP3 Forward Bridge with Offshore Orange Accent Visor Band
    addSculptedBridge(root, mats, {
      y: deckBaseY, z: -L * 0.21, width: B * 0.86, depth: L * 0.20,
      tiers: 4, wingSpan: 2.0, funnelColors: [0xf97316, 0x0f172a], radarsArr: radars,
    });
    addMesh(root, UNIT_BOX, mats.orange, [0, deckBaseY + 4.78, -L * 0.24], [B * 0.92, 0.26, L * 0.12]);

    // MONUMENTAL RIBBED YELLOW SUBSEA CABLE CAROUSEL DRUM + INTERNAL BLACK COILED CABLE!
    const carR = B * 0.40;
    const carZ = L * 0.03;
    const carH = 2.65;
    // Inner dark coiled submarine power/fiber cable core
    addMesh(root, UNIT_CYL, mats.rubber, [0, deckBaseY + carH * 0.46, carZ], [carR * 0.90, carH * 0.88, carR * 0.90]);
    // Yellow central hub + upper & lower carousel flange rings + 16 vertical yellow cage ribs!
    addMesh(root, UNIT_CYL, mats.yellow, [0, deckBaseY + carH * 0.56, carZ], [carR * 0.30, carH * 1.12, carR * 0.30]);
    for (const ry of [0.16, carH * 0.52, carH]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(carR, 0.12, 8, 28), mats.yellow);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, deckBaseY + ry, carZ);
      root.add(ring);
    }
    for (let r = 0; r < 16; r++) {
      const a = (r / 16) * Math.PI * 2;
      addMesh(root, UNIT_BOX, mats.yellow, [Math.cos(a) * carR, deckBaseY + carH * 0.52, carZ + Math.sin(a) * carR], [0.13, carH, 0.13], [0, -a, 0], false);
    }
    // Overhead yellow cable loading tensioner arm + secondary aft yellow winch drum!
    addWireSegment(root, mats.yellow, [0, deckBaseY + carH + 0.1, carZ], [0, deckBaseY + carH + 1.1, carZ + carR * 1.15], 0.16);
    addMesh(root, UNIT_CYL, mats.yellow, [0, deckBaseY + 0.95, L * 0.21], [B * 0.16, 1.55, B * 0.16], [0, 0, Math.PI * 0.5]);
    addMesh(root, UNIT_CYL, mats.rubber, [0, deckBaseY + 0.95, L * 0.21], [B * 0.13, 1.10, B * 0.13], [0, 0, Math.PI * 0.5]);

    // Heavy Articulated Orange Offshore Knuckle-Boom Crane on Starboard Flank
    addDeckCrane(root, mats.orange, mats.darkMetal, B * 0.30, deckBaseY + 0.1, L * 0.25, 6.4, -0.50);

    // Towering Twin-Truss Orange Stern A-Frame Subsea Gantry + Central Sheave Pulley Wheel + Deployed Cable!
    const afZ = L * 0.42;
    const afTopY = deckBaseY + 6.4;
    for (const s of [-1, 1]) {
      addWireSegment(root, mats.orange, [s * B * 0.38, deckBaseY + 0.1, afZ - 0.5], [s * B * 0.22, afTopY, afZ + 1.4], 0.26);
      addWireSegment(root, mats.orange, [s * B * 0.38, deckBaseY + 0.1, afZ + 0.6], [s * B * 0.22, afTopY, afZ + 1.4], 0.20);
      addWireSegment(root, mats.orange, [s * B * 0.34, deckBaseY + 2.8, afZ + 0.1], [s * B * 0.30, deckBaseY + 2.8, afZ + 0.9], 0.16);
    }
    addWireSegment(root, mats.orange, [-B * 0.25, afTopY, afZ + 1.4], [B * 0.25, afTopY, afZ + 1.4], 0.30);
    // Central steel sheave pulley wheel + tensioned subsea cable descending into the ocean!
    const sheave = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.16, 10, 20), mats.chrome);
    sheave.rotation.y = Math.PI * 0.5;
    sheave.position.set(0, afTopY - 0.65, afZ + 1.4);
    root.add(sheave);
    addWireSegment(root, mats.rubber, [0, deckBaseY + 0.95, L * 0.21], [0, afTopY - 0.65, afZ + 1.4], 0.08);
    addWireSegment(root, mats.rubber, [0, afTopY - 0.65, afZ + 1.4], [0, -1.8, afZ + 3.2], 0.08);
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.44, deckBaseY + 2.4, -L * 0.18, 2.2);
    addDeckWorkLight(0, deckBaseY + 5.6, L * 0.12, 8.5, 24);

  } else if (id === 'cruise') {
    // --- 16. MÉGA-PAQUEBOT DE CROISIÈRE 362 m (6 Terraced Balcony Decks, 14 Lifeboats, Bow Pool & Lido!) ---
    // Forward Circular Crew Bow Pool on the sculpted white forecastle!
    const bowPoolY = hull.sheerAt(0.11) + 0.12;
    addMesh(root, UNIT_CYL, mats.white, [0, bowPoolY, -L * 0.38], [B * 0.18, 0.24, B * 0.18]);
    addMesh(root, UNIT_CYL, mats.poolWater, [0, bowPoolY + 0.08, -L * 0.38], [B * 0.15, 0.16, B * 0.15]);

    // Recessed Illuminated Lifeboat Promenade + 6 Full-Length Terraced Balcony Cabin Decks!
    addMesh(root, createRoundedDeckGeo(B * 0.86, 1.12, L * 0.78, 0.90, 0.30), mats.cabinFerry, [0, deckBaseY + 0.56, L * 0.05]);
    addMesh(root, createRoundedDeckGeo(B * 1.00, 0.14, L * 0.82, 1.05, 0.1), mats.white, [0, deckBaseY + 1.16, L * 0.05]);

    const deckCount = 6;
    const dH = 0.94;
    const balcBaseY = deckBaseY + 1.18;
    for (let i = 0; i < deckCount; i++) {
      const lenF = 0.82 - i * 0.036;
      const widF = 0.98 - i * 0.022;
      const zOff = L * (0.04 + i * 0.011);
      const yPos = balcBaseY + i * dH + dH * 0.5;
      addMesh(root, createRoundedDeckGeo(B * widF, dH, L * lenF, 0.98, 0.30), mats.cabinFerry, [0, yPos, zOff]);
      // Sleek dark glass balcony balustrade band + crisp white overhanging deck ledge!
      addMesh(root, createRoundedDeckGeo(B * (widF + 0.018), 0.24, L * (lenF + 0.008), 1.0, 1.0), mats.bridgeGlass, [0, balcBaseY + i * dH + 0.22, zOff]);
      addMesh(root, createRoundedDeckGeo(B * (widF + 0.045), 0.11, L * (lenF + 0.018), 1.02, 0.1), mats.white, [0, balcBaseY + (i + 1) * dH, zOff]);
    }
    const sunY = balcBaseY + deckCount * dH + 0.08;

    // Sweeping Cantilevered Panoramic Cruise Command Bridge + Glass Solarium Dome!
    const cBridgeW = B * 1.24;
    addMesh(root, createRoundedDeckGeo(cBridgeW, 0.62, 2.3, 0.65, 0.1), mats.white, [0, sunY + 0.32, -L * 0.26]);
    const cGlass = addMesh(root, createRoundedDeckGeo(cBridgeW - 0.16, 0.62, 2.2, 0.58, 1.0), mats.bridgeGlass, [0, sunY + 0.92, -L * 0.265]);
    cGlass.rotation.x = -0.14;
    addMesh(root, createRoundedDeckGeo(cBridgeW + 0.35, 0.14, 2.6, 0.68, 0.1), mats.white, [0, sunY + 1.28, -L * 0.27]);
    addMesh(root, UNIT_SPH, mats.glowRed, [-cBridgeW * 0.52, sunY + 1.18, -L * 0.27], [0.13, 0.13, 0.13], [0, 0, 0], false);
    addGlowHalo(root, 0xff2b24, [-cBridgeW * 0.52, sunY + 1.18, -L * 0.27], 1.5, 0.90);
    addMesh(root, UNIT_SPH, mats.glowGreen, [ cBridgeW * 0.52, sunY + 1.18, -L * 0.27], [0.13, 0.13, 0.13], [0, 0, 0], false);
    addGlowHalo(root, 0x22ff6a, [ cBridgeW * 0.52, sunY + 1.18, -L * 0.27], 1.5, 0.90);
    // Glazed Forward Solarium + Twin Glowing Turquoise Lido Pools + White Poolside Pergola Cabanas!
    addMesh(root, UNIT_SPH, mats.bridgeGlass, [0, sunY + 0.44, -L * 0.17], [B * 0.32, 0.78, B * 0.28]);
    addMesh(root, UNIT_BOX, mats.poolWater, [0, sunY + 0.08, -L * 0.04], [B * 0.44, 0.16, L * 0.12]);
    addMesh(root, UNIT_BOX, mats.poolWater, [0, sunY + 0.08,  L * 0.11], [B * 0.40, 0.16, L * 0.10]);
    addGlowHalo(root, 0x22d3ee, [0, sunY + 0.45, -L * 0.04], 3.2, 0.50);
    addGlowHalo(root, 0x22d3ee, [0, sunY + 0.45,  L * 0.11], 2.8, 0.48);
    for (const pz of [-L * 0.08, L * 0.02, L * 0.14]) {
      addMesh(root, UNIT_BOX, mats.white, [-B * 0.32, sunY + 0.55, pz], [0.85, 0.10, 1.8]);
      addMesh(root, UNIT_BOX, mats.white, [ B * 0.32, sunY + 0.55, pz], [0.85, 0.10, 1.8]);
    }
    // Iconic Twin Side-by-Side Slanted White & Black-Louvered Cruise Funnels!
    for (const fx of [-B * 0.16, B * 0.16]) {
      const f = new THREE.Group();
      f.position.set(fx, sunY + 0.10, L * 0.25);
      f.rotation.x = 0.24;
      addMesh(f, createAirfoilFunnelGeo(1.15, 2.75, 2.8), mats.white, [0, 0, 0]);
      addMesh(f, createAirfoilFunnelGeo(1.20, 0.72, 2.55), mats.darkMetal, [0, 2.75, 0]);
      root.add(f);
    }
    // 7 Bright Orange Cruise Tender Lifeboats tucked neatly along BOTH Promenade Flanks (14 Total!)
    for (let lb = 0; lb < 7; lb++) {
      const lz = -L * 0.17 + lb * (L * 0.082);
      addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.485, deckBaseY + 0.62, lz, 1.85);
      addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.485, deckBaseY + 0.62, lz, 1.85);
    }
    addRadarMast(root, mats.white, mats.darkMetal, mats.glowWhite, radars, 0, sunY + 1.35, -L * 0.24, 3.3, 2.5);
    addDeckWorkLight(0, sunY + 2.6, 0, 10.5, 30);

  } else if (id === 'superyacht') {
    // --- 17. SUPER-YACHT PRIVÉ CAP NOIR ONE (Pearl-White & Gold, Glass Infinity Pool, Bow Helipad & Executive Heli!) ---
    const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xdca50a, roughness: 0.24, metalness: 0.88, clearcoat: 0.55, envMapIntensity: 0.95 });
    const pearlMat = new THREE.MeshPhysicalMaterial({ color: 0xd6dee6, roughness: 0.34, metalness: 0.14, clearcoat: 0.42, envMapIntensity: 0.78 });
    const silverHeliMat = new THREE.MeshPhysicalMaterial({ color: 0xc2ceda, roughness: 0.28, metalness: 0.58, clearcoat: 0.45, envMapIntensity: 0.92 });

    // Champagne-Gold Sculpted Sheer Accent Line along the full yacht hull!
    for (const side of [-1, 1]) {
      for (let s = 0; s < 6; s++) {
        const t0 = 0.08 + s * 0.14;
        const t1 = t0 + 0.14;
        const x0 = side * (hull.halfWidthAt(t0, 0.88) + 0.04);
        const z0 = hull.zAt(t0, 0.88);
        const x1 = side * (hull.halfWidthAt(t1, 0.88) + 0.04);
        const z1 = hull.zAt(t1, 0.88);
        const segLen = Math.hypot(x1 - x0, z1 - z0);
        const gLine = new THREE.Mesh(UNIT_BOX, goldMat);
        gLine.position.set((x0 + x1) * 0.5, hull.sheerAt((t0 + t1) * 0.5) - 0.18, (z0 + z1) * 0.5);
        gLine.scale.set(0.06, 0.14, segLen + 0.12);
        gLine.rotation.y = Math.atan2(x1 - x0, z1 - z0);
        root.add(gLine);
      }
    }

    // 3 Sweeping Terraced S-Curved Superyacht Decks with Continuous Mirror-Black Smoked Glass Ribbons & Gold Fillets!
    addMesh(root, createRoundedDeckGeo(B * 0.86, 1.08, L * 0.56, 1.15, 0.35), pearlMat, [0, deckBaseY + 0.56, L * 0.02]);
    addMesh(root, createRoundedDeckGeo(B * 0.88, 0.52, L * 0.50, 1.10, 1.0), mats.bridgeGlass, [0, deckBaseY + 0.62, L * 0.00]);
    addMesh(root, createRoundedDeckGeo(B * 0.90, 0.12, L * 0.58, 1.18, 0.1), goldMat, [0, deckBaseY + 1.10, L * 0.02]);

    addMesh(root, createRoundedDeckGeo(B * 0.78, 1.02, L * 0.44, 1.05, 0.35), pearlMat, [0, deckBaseY + 1.62, L * 0.01]);
    addMesh(root, createRoundedDeckGeo(B * 0.80, 0.48, L * 0.39, 1.00, 1.0), mats.bridgeGlass, [0, deckBaseY + 1.68, -L * 0.01]);
    addMesh(root, createRoundedDeckGeo(B * 0.82, 0.11, L * 0.46, 1.08, 0.1), goldMat, [0, deckBaseY + 2.13, L * 0.01]);

    // Panoramic Owner's Sky-Lounge & Flybridge Sun Deck
    const yBridge = addMesh(root, createRoundedDeckGeo(B * 0.66, 0.84, L * 0.28, 0.85, 1.0), mats.bridgeGlass, [0, deckBaseY + 2.55, -L * 0.03]);
    yBridge.rotation.x = -0.10;
    addMesh(root, createRoundedDeckGeo(B * 0.72, 0.15, L * 0.34, 0.88, 0.1), pearlMat, [0, deckBaseY + 3.02, -L * 0.01]);

    // Forward Touch-and-Go Circular Teak Bow Helipad with Champagne-Gold Rim!
    const yPadY = hull.sheerAt(0.16) + 0.12;
    const yPad = new THREE.Mesh(new THREE.CylinderGeometry(B * 0.34, B * 0.34, 0.10, 28), mats.helideck);
    yPad.position.set(0, yPadY, -L * 0.33);
    root.add(yPad);
    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(B * 0.34, 0.075, 8, 28), goldMat);
    goldRim.rotation.x = Math.PI * 0.5;
    goldRim.position.set(0, yPadY + 0.06, -L * 0.33);
    root.add(goldRim);

    // Aft Executive Helicopter parked on the Upper Aft Helipad Terrace!
    addDetailedHelicopter(root, 0, deckBaseY + 1.56, L * 0.26, 0.78, silverHeliMat, mats.darkMetal);

    // Lowered Aft Teak Beach Club + Glass-Walled Glowing Turquoise Infinity Pool + Underwater Cyan Transom LEDs!
    addMesh(root, createRoundedDeckGeo(B * 0.76, 0.42, L * 0.15, 0.45, 0.1), mats.woodDeck, [0, 0.55, L * 0.45]);
    addMesh(root, UNIT_BOX, mats.poolWater, [0, deckBaseY + 0.20, L * 0.39], [B * 0.56, 0.34, L * 0.13]);
    addMesh(root, UNIT_BOX, mats.bridgeGlass, [0, deckBaseY + 0.20, L * 0.455], [B * 0.56, 0.38, 0.08]); // Infinity glass aft wall!
    addGlowHalo(root, 0x22d3ee, [0, deckBaseY + 0.42, L * 0.40], 3.4, 0.68);
    // Underwater cyan luxury LEDs glowing at the stern beach club!
    for (const ux of [-B * 0.26, 0, B * 0.26]) {
      addGlowHalo(root, 0x06b6d4, [ux, 0.15, L * 0.51], 2.2, 0.62);
    }

    // Swept Luxury Chrome & Gold Radar Arch + 3 Prominent White SATCOM Radomes!
    for (const sx of [-B * 0.16, 0, B * 0.16]) {
      addMesh(root, UNIT_SPH, pearlMat, [sx, deckBaseY + 3.36, -L * 0.02 + (sx === 0 ? -0.35 : 0.15)], [0.34, 0.34, 0.34]);
    }
    addRadarMast(root, pearlMat, goldMat, mats.glowWhite, radars, 0, deckBaseY + 3.08, L * 0.02, 2.9, 2.0);
    addDeckWorkLight(0, deckBaseY + 3.5, L * 0.12, 8.0, 22);

  } else if (id === 'flagship_lng') {
    // --- 18. FLAGSHIP CONTENEURS GNL 400 m (24 000 EVP 7-Tier Twin-Island ULCS + Cryo GNL!) ---
    const cCount = getContainerLineCount();
    const contMats = [];
    for (let i = 0; i < cCount; i++) {
      const ct = getContainerTextures(i);
      contMats.push(new THREE.MeshStandardMaterial({ map: ct.map, bumpMap: ct.bumpMap, bumpScale: 0.04, roughness: 0.48, metalness: 0.26 }));
    }
    const lngFuelMat = new THREE.MeshPhysicalMaterial({ color: 0x0ea5e9, roughness: 0.22, metalness: 0.30, clearcoat: 0.78 });
    // Flared Bow Wave-Breaker + Forecastle Anchor Winch Station
    addMesh(root, UNIT_BOX, mats.white, [0, hull.sheerAt(0.06) + 1.10, -L * 0.425], [B * 0.60, 1.80, 0.42], [-0.28, 0, 0]);
    for (const wx of [-B * 0.14, B * 0.14]) {
      addMesh(root, UNIT_CYL, mats.darkMetal, [wx, hull.sheerAt(0.04) + 0.36, -L * 0.455], [0.42, 0.68, 0.42], [0, 0, Math.PI * 0.5]);
    }

    const bays = 10;
    const cols = 7;
    const tiersMax = 7;
    const cw = (B * 0.92) / cols;
    const ch = 0.94;
    const zStart = -L * 0.385;
    const zEnd = L * 0.435;
    const bayStep = (zEnd - zStart) / bays;
    const bridgeBay = 2;
    const engineBay = 7;

    for (let b = 0; b < bays; b++) {
      if (b === bridgeBay || b === engineBay) continue;
      const bz = zStart + (b + 0.5) * bayStep;
      // Dual-level steel transverse lashing bridges between every container bay!
      addMesh(root, UNIT_BOX, mats.white, [0, deckBaseY + ch * 1.1, bz - bayStep * 0.48], [B * 0.88, 0.16, 0.18]);
      addMesh(root, UNIT_BOX, mats.white, [0, deckBaseY + ch * 2.2, bz - bayStep * 0.48], [B * 0.88, 0.14, 0.16]);
      for (let c = 0; c < cols; c++) {
        const cx = -((cols - 1) * 0.5) * cw + c * cw;
        if (b === 0 && (c === 0 || c === cols - 1)) continue;
        const hTiers = tiersMax - (b === 0 ? 2 : (b === bays - 1 ? 1 : 0)) - ((b + c) % 5 === 0 ? 1 : 0);
        for (let t = 0; t < hTiers; t++) {
          const mat = contMats[(b * 3 + c * 5 + t * 2) % cCount];
          addMesh(root, UNIT_BOX, mat, [cx, deckBaseY + (t + 0.5) * ch + 0.08, bz], [cw * 0.93, ch * 0.95, bayStep * 0.87]);
        }
      }
    }

    // Monumental 7-tier Forward Navigation Island with Ultra-Wide Cantilevered Bridge Wings!
    const midZ = zStart + (bridgeBay + 0.5) * bayStep;
    addSculptedBridge(root, mats, {
      y: deckBaseY, z: midZ, width: B * 0.92, depth: bayStep * 0.90,
      tiers: 7, wingSpan: 4.0, hasFunnel: false, radarsArr: radars,
    });
    // Separate Aft GNL Propulsion Island with Triple-Pipe Exhaust Casing & Cryo GNL Tank!
    const aftZ = zStart + (engineBay + 0.5) * bayStep;
    addMesh(root, createRoundedDeckGeo(B * 0.58, 5.8, bayStep * 0.86, 0.48, 0.48), mats.white, [0, deckBaseY + 2.9, aftZ]);
    addMesh(root, UNIT_CYL, lngFuelMat, [0, deckBaseY + 5.95, aftZ - 0.55], [B * 0.18, 1.8, B * 0.18], [0, 0, Math.PI * 0.5]);
    for (const fx of [-B * 0.17, 0, B * 0.17]) {
      const af = new THREE.Group();
      af.position.set(fx, deckBaseY + 5.75, aftZ + 0.25);
      af.rotation.x = 0.08;
      addMesh(af, createAirfoilFunnelGeo(B * 0.14, 2.75, bayStep * 0.54), mats.hull, [0, 0, 0]);
      addMesh(af, createAirfoilFunnelGeo(B * 0.13, 0.58, bayStep * 0.50), mats.darkMetal, [0, 2.75, 0]);
      root.add(af);
    }
    addLifeboat(root, mats.orange, mats.darkMetal, -1, B * 0.49, deckBaseY + 3.0, midZ, 2.6);
    addLifeboat(root, mats.orange, mats.darkMetal,  1, B * 0.49, deckBaseY + 3.0, midZ, 2.6);
    addDeckWorkLight(0, deckBaseY + 7.2, midZ - bayStep * 0.6, 9.5, 28);

  } else if (id === 'snsm_rescue') {
    // --- 19. VEDETTE RAPIDE DE SAUVETAGE SNSM TOUS TEMPS (48 NDS · BI-HORS-BORD V8 PBR!) ---
    const rescueOrange = new THREE.MeshPhysicalMaterial({
      color: 0xc8451b,
      bumpMap: hullTex.bumpMap,
      bumpScale: 0.035,
      roughness: 0.44,
      metalness: 0.14,
      clearcoat: 0.48,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.85,
    });
    const rescueWhite = new THREE.MeshPhysicalMaterial({
      color: 0xc4cfd6,
      bumpMap: hullTex.bumpMap,
      bumpScale: 0.025,
      roughness: 0.46,
      metalness: 0.10,
      clearcoat: 0.36,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.82,
    });
    const cowlMat = new THREE.MeshPhysicalMaterial({
      color: 0x333f4a,
      roughness: 0.26,
      metalness: 0.48,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.35,
    });
    const darkGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0x09131a,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      envMapIntensity: 1.35,
      emissive: 0x3b2a14,
      emissiveIntensity: 0.28,
    });
    const blueStrobeMat = new THREE.MeshBasicMaterial({ color: 0x38c8ff });
    const brightLedMat = new THREE.MeshBasicMaterial({ color: 0xf4fbff });

    // Heavy wraparound black inflatable/foam RIB D-fender collar w/ reinforced wear strake!
    for (const side of [-1, 1]) {
      const collarPts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        collarPts.push(new THREE.Vector3(side * (hull.halfWidthAt(t, 0.94) + 0.12), hull.sheerAt(t) + 0.12, hull.zAt(t, 0.94)));
      }
      const curve = new THREE.CatmullRomCurve3(collarPts);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.25, 10, false);
      const tube = new THREE.Mesh(tubeGeo, mats.rubber);
      tube.castShadow = true;
      root.add(tube);
    }

    // Streamlined Armored Rescue Pilothouse Cabin (Weathered marine white, rescue orange trim, recessed mirror glazing!)
    const cz = -L * 0.04;
    const cw = B * 0.66;
    const cd = L * 0.38;
    // Lower orange cabin coaming skirt + dark rubber rub trim
    addMesh(root, createRoundedDeckGeo(cw, 0.78, cd, 0.46, 0.1), rescueOrange, [0, deckBaseY + 0.42, cz]);
    addMesh(root, createRoundedDeckGeo(cw + 0.08, 0.08, cd + 0.08, 0.46, 0.1), mats.rubber, [0, deckBaseY + 0.08, cz]);
    // White side cabin frame + dark panoramic wraparound armored windshield & side windows
    addMesh(root, createRoundedDeckGeo(cw * 0.96, 0.94, cd * 0.94, 0.42, 0.1), rescueWhite, [0, deckBaseY + 1.24, cz + 0.06]);
    const windG = addMesh(root, createRoundedDeckGeo(cw * 0.98, 0.60, cd * 0.88, 0.38, 1.0), darkGlassMat, [0, deckBaseY + 1.30, cz - 0.02]);
    windG.rotation.x = -0.10;
    // Detailed Rear Watertight Cockpit Door Frame + Window Mullions + Stainless Grab Handles!
    const rearZ = cz + cd * 0.48;
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.96, rearZ], [cw * 0.38, 1.42, 0.10]);
    addMesh(root, UNIT_BOX, rescueWhite, [0, deckBaseY + 0.60, rearZ + 0.03], [cw * 0.30, 0.60, 0.06]);
    addMesh(root, UNIT_BOX, darkGlassMat, [0, deckBaseY + 1.26, rearZ + 0.035], [cw * 0.28, 0.56, 0.05]);
    addMesh(root, UNIT_BOX, mats.chrome, [cw * 0.12, deckBaseY + 0.88, rearZ + 0.075], [0.04, 0.16, 0.05]);
    for (const s of [-1, 1]) {
      addMesh(root, UNIT_BOX, mats.darkMetal, [s * (cw * 0.32), deckBaseY + 1.26, rearZ], [cw * 0.25, 0.62, 0.08]);
      addMesh(root, UNIT_BOX, darkGlassMat, [s * (cw * 0.32), deckBaseY + 1.26, rearZ + 0.03], [cw * 0.20, 0.52, 0.05]);
      // Vertical stainless storm grab handles beside rear cockpit door!
      addWireSegment(root, mats.chrome, [s * (cw * 0.22), deckBaseY + 0.72, rearZ + 0.10], [s * (cw * 0.22), deckBaseY + 1.48, rearZ + 0.10], 0.022);
    }
    // Aerodynamic overhanging rescue white roof + orange roof-edge trim + roof liferaft canisters + stainless grab rails!
    addMesh(root, createRoundedDeckGeo(cw + 0.30, 0.14, cd + 0.44, 0.52, 0.1), rescueWhite, [0, deckBaseY + 1.76, cz - 0.04]);
    addMesh(root, createRoundedDeckGeo(cw + 0.32, 0.07, cd + 0.46, 0.52, 0.1), rescueOrange, [0, deckBaseY + 1.70, cz - 0.04]);
    for (const s of [-1, 1]) {
      addWireSegment(root, mats.chrome, [s * (cw * 0.42), deckBaseY + 1.98, cz - cd * 0.42], [s * (cw * 0.42), deckBaseY + 1.98, cz + cd * 0.44], 0.032);
      addWireSegment(root, mats.chrome, [s * (cw * 0.42), deckBaseY + 1.82, cz - cd * 0.36], [s * (cw * 0.42), deckBaseY + 1.98, cz - cd * 0.36], 0.025);
      addWireSegment(root, mats.chrome, [s * (cw * 0.42), deckBaseY + 1.82, cz + cd * 0.36], [s * (cw * 0.42), deckBaseY + 1.98, cz + cd * 0.36], 0.025);
      // Side deck stainless safety rails curving down to the bow!
      addWireSegment(root, mats.chrome, [s * (B * 0.40), deckBaseY + 0.92, cz - cd * 0.35], [s * (B * 0.24), hull.sheerAt(0.08) + 0.62, -L * 0.42], 0.03);
      addWireSegment(root, mats.chrome, [s * (B * 0.40), deckBaseY + 0.42, cz - cd * 0.35], [s * (B * 0.40), deckBaseY + 0.92, cz - cd * 0.35], 0.025);
      addWireSegment(root, mats.chrome, [s * (B * 0.24), hull.sheerAt(0.08) + 0.12, -L * 0.42], [s * (B * 0.24), hull.sheerAt(0.08) + 0.62, -L * 0.42], 0.025);
      // White SOLAS inflatable liferaft canister strapped on roof sides
      addMesh(root, UNIT_CYL, rescueWhite, [s * (cw * 0.28), deckBaseY + 1.96, cz + 0.12], [0.22, 0.78, 0.22], [Math.PI * 0.5, 0, 0]);
    }

    // Twin Crisp LED Aft Cockpit Work Spotlights + Roof Rescue Blue Strobe Bar!
    for (const s of [-1, 1]) {
      const lx = s * (cw * 0.40), ly = deckBaseY + 1.72, lz = cz + cd * 0.52;
      addMesh(root, UNIT_BOX, mats.darkMetal, [lx, ly, lz - 0.04], [0.22, 0.14, 0.14]);
      addMesh(root, UNIT_BOX, brightLedMat, [lx, ly, lz + 0.03], [0.18, 0.10, 0.04], [0, 0, 0], false);
      addGlowHalo(root, 0xe8f6ff, [lx, ly, lz + 0.08], 0.55, 0.52);
    }
    // Roof Rescue Blue Strobe Lightbar (Iconic glowing blue rescue beacon!)
    addMesh(root, UNIT_BOX, blueStrobeMat, [0, deckBaseY + 1.94, cz - cd * 0.26], [0.78, 0.15, 0.24], [0, 0, 0], false);
    const blueHalo = addGlowHalo(root, 0x22b8ff, [0, deckBaseY + 1.98, cz - cd * 0.26], 1.25, 0.72);
    blueHalo.userData.isRescueStrobe = true;

    // Aft-Raked White Radar Mast Arch + Radome + Crisp Masthead Searchlight + Twin Tall VHF Whip Antennas!
    const archZ = cz + cd * 0.22;
    const archH = deckBaseY + 2.88;
    for (const s of [-1, 1]) {
      addWireSegment(root, rescueWhite, [s * (cw * 0.44), deckBaseY + 1.78, archZ - 0.25], [s * (cw * 0.26), archH, archZ + 0.28], 0.075);
      // Tall thin whip VHF & AIS antennas leaning aft in the storm wind!
      addWireSegment(root, mats.chrome, [s * (cw * 0.34), archH - 0.08, archZ + 0.20], [s * (cw * 0.42), archH + 1.95, archZ + 0.65], 0.016);
    }
    addWireSegment(root, rescueWhite, [-cw * 0.28, archH, archZ + 0.28], [cw * 0.28, archH, archZ + 0.28], 0.07);
    // White Enclosed Marine Radome + GPS Dome + Tall Top Searchlight
    addMesh(root, UNIT_CYL, rescueWhite, [0, archH + 0.20, archZ + 0.26], [0.42, 0.26, 0.42]);
    addMesh(root, UNIT_CYL, mats.darkMetal, [0, archH + 0.06, archZ + 0.26], [0.22, 0.08, 0.22]);
    addMesh(root, UNIT_CYL, mats.chrome, [0, archH + 0.62, archZ + 0.30], [0.04, 0.72, 0.04]);
    addMesh(root, UNIT_SPH, brightLedMat, [0, archH + 1.02, archZ + 0.30], [0.11, 0.11, 0.11], [0, 0, 0], false);
    addGlowHalo(root, 0xf4faff, [0, archH + 1.02, archZ + 0.30], 0.78, 0.62);
    // Port/Starboard cabin-roof navigation lights
    addMesh(root, UNIT_SPH, mats.glowRed, [-cw * 0.52, deckBaseY + 1.82, cz - 0.2], [0.09, 0.09, 0.09], [0, 0, 0], false);
    addGlowHalo(root, 0xff2c24, [-cw * 0.52, deckBaseY + 1.82, cz - 0.2], 0.75, 0.72);
    addMesh(root, UNIT_SPH, mats.glowGreen, [ cw * 0.52, deckBaseY + 1.82, cz - 0.2], [0.09, 0.09, 0.09], [0, 0, 0], false);
    addGlowHalo(root, 0x22ff6a, [ cw * 0.52, deckBaseY + 1.82, cz - 0.2], 0.75, 0.72);

    // Open Aft Rescue Cockpit: Anti-Slip Deck + Twin Orange Lockers + Mooring Cleats + ICONIC TWIN LIFEBUOYS!
    const aftLockZ = cz + cd * 0.50 + 0.95;
    // Heavy stainless stern towing post & cockpit floor grate
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY + 0.04, aftLockZ + 0.45], [B * 0.36, 0.08, 2.2]);
    addMesh(root, UNIT_CYL, mats.chrome, [0, deckBaseY + 0.42, aftLockZ + 0.92], [0.09, 0.76, 0.09]);
    addMesh(root, UNIT_BOX, mats.chrome, [0, deckBaseY + 0.74, aftLockZ + 0.92], [0.46, 0.08, 0.12]);
    for (const s of [-1, 1]) {
      addMesh(root, UNIT_BOX, rescueOrange, [s * (B * 0.32), deckBaseY + 0.48, aftLockZ], [0.76, 0.76, 1.55]);
      addMesh(root, UNIT_BOX, rescueWhite, [s * (B * 0.32), deckBaseY + 0.88, aftLockZ], [0.80, 0.08, 1.60]);
      // Locker latch clasps & stainless cleats
      addMesh(root, UNIT_BOX, mats.darkMetal, [s * (B * 0.32), deckBaseY + 0.62, aftLockZ + 0.79], [0.16, 0.10, 0.04]);
      addMesh(root, UNIT_BOX, mats.chrome, [s * (B * 0.42), deckBaseY + 0.96, L * 0.43], [0.08, 0.10, 0.34]);
      // Iconic Rescue Lifebuoy Ring with 4 White Reflective Bands facing aft!
      const lbGroup = new THREE.Group();
      lbGroup.position.set(s * (B * 0.28), deckBaseY + 1.15, aftLockZ + 0.55);
      const lbRing = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.115, 10, 20), rescueOrange);
      lbGroup.add(lbRing);
      for (let b = 0; b < 4; b++) {
        const ang = (b / 4) * Math.PI * 2 + Math.PI * 0.25;
        addMesh(lbGroup, UNIT_BOX, rescueWhite, [Math.cos(ang) * 0.40, Math.sin(ang) * 0.40, 0], [0.16, 0.24, 0.25], [0, 0, ang], false);
      }
      root.add(lbGroup);
      // Stainless stern crash bar rail
      addWireSegment(root, mats.chrome, [s * (B * 0.38), deckBaseY + 0.92, aftLockZ - 0.6], [s * (B * 0.38), deckBaseY + 0.92, L * 0.47], 0.032);
    }

    // TWIN MASSIVE HEAVY V8 OUTBOARD MOTORS + HYDRAULIC TIE-BAR & CURVED RIGGING CABLES!
    addMesh(root, UNIT_BOX, mats.darkMetal, [0, deckBaseY - 0.08, L * 0.51], [B * 0.64, 0.38, 0.58]);
    // Hydraulic steering cylinder tie-bar linking both outboard motors!
    addWireSegment(root, mats.chrome, [-0.68, deckBaseY + 0.14, L * 0.49], [0.68, deckBaseY + 0.14, L * 0.49], 0.034);
    for (const mx of [-0.68, 0.68]) {
      const ob = new THREE.Group();
      ob.position.set(mx, deckBaseY + 0.38, L * 0.54);
      // Sculpted aerodynamic dark-metallic V8 outboard cowling head + rear air intake louver + horsepower accent stripe!
      addMesh(ob, createRoundedDeckGeo(0.74, 1.08, 1.18, 0.28, 0.1), cowlMat, [0, 0.32, 0.10]);
      addMesh(ob, createRoundedDeckGeo(0.76, 0.12, 1.12, 0.26, 0.1), rescueWhite, [0, 0.42, 0.12]);
      addMesh(ob, createRoundedDeckGeo(0.76, 0.08, 0.94, 0.24, 0.1), rescueOrange, [0, 0.54, 0.14]);
      addMesh(ob, UNIT_BOX, mats.darkMetal, [0, 0.72, 0.66], [0.36, 0.16, 0.06]); // rear exhaust/intake grill
      // Tapered mid-section leg + anti-ventilation plate + submerged lower gearcase skeg!
      addMesh(ob, UNIT_BOX, cowlMat, [0, -0.58, 0.02], [0.36, 1.05, 0.60]);
      addMesh(ob, UNIT_BOX, mats.darkMetal, [0, -1.06, 0.05], [0.58, 0.08, 0.74]);
      addMesh(ob, UNIT_CYL, mats.chrome, [0, -1.28, 0.18], [0.18, 0.52, 0.18], [Math.PI * 0.5, 0, 0]);
      root.add(ob);
      // Curved black rubber fuel & control rigging tube from transom into outboard cowling!
      const rigCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(mx * 0.72, deckBaseY + 0.18, L * 0.43),
        new THREE.Vector3(mx * 0.88, deckBaseY + 0.56, L * 0.48),
        new THREE.Vector3(mx, deckBaseY + 0.48, L * 0.55),
      ]);
      root.add(new THREE.Mesh(new THREE.TubeGeometry(rigCurve, 10, 0.055, 6, false), mats.rubber));
    }

    // Subtle warm cockpit floodlight illuminating the orange lockers & outboards cleanly!
    addDeckWorkLight(0, deckBaseY + 1.65, cz + cd * 0.65, 2.4, 10);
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
  if (id === 'snsm_rescue') sternPlate.visible = false;
  root.add(sternPlate);

  // 2) Port & Starboard Bow Cheek Nameplates (Flush & tangent to curved hull flare!)
  const bowW = Math.min(L * 0.17, 5.2);
  const bowH = bowW * 0.19;
  for (const side of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(bowW, bowH), nameplateMat);
    if (id === 'fast_ferry') {
      // Catamaran: place crisp white name centered on the flat red bridge-deck side band!
      plate.position.set(side * (B * 0.505 + 0.04), 2.26, -L * 0.04);
      plate.rotation.y = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    } else {
      const tBow = 0.28;
      const x1 = side * hull.halfWidthAt(tBow - 0.035, 0.86);
      const z1 = hull.zAt(tBow - 0.035, 0.86);
      const x2 = side * hull.halfWidthAt(tBow + 0.035, 0.86);
      const z2 = hull.zAt(tBow + 0.035, 0.86);
      const ang = Math.atan2(x2 - x1, z2 - z1);
      plate.position.set((x1 + x2) * 0.5 + side * 0.16, hull.sheerAt(tBow) - bowH * 0.72, (z1 + z2) * 0.5);
      plate.rotation.y = side === 1 ? (Math.PI * 0.5 + ang) : (-Math.PI * 0.5 + ang);
    }
    root.add(plate);
  }

  // ==========================================================================
  // AAA UNIVERSAL MARITIME DETAILING (Bow Anchors, Deck Railings, Lifebuoys,
  // Volumetric Night Searchlight Beam & Funnel Exhaust Smoke Anchors!)
  // ==========================================================================
  // 1) Twin Bow Anchors tucked into Port & Starboard Hawsepipes (monohulls)
  if (id !== 'fast_ferry') {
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
  }

  // 2) Crisp White Deck Safety Railings & Orange Lifebuoy Rings along Bulwarks
  const railMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.25 });
  const ringGeo = new THREE.TorusGeometry(0.24, 0.065, 8, 16);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
  if (id !== 'fast_ferry') {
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
      // Twin-post steel mooring bollards (bitts) fore, midships & aft along both gunwales!
      for (const tBol of [0.16, 0.50, 0.86]) {
        const bx = side * (hull.halfWidthAt(tBol, 0.96) - 0.36);
        const bz = hull.zAt(tBol, 0.96);
        const by = hull.sheerAt(tBol) + 0.10;
        addMesh(root, UNIT_BOX, mats.darkMetal, [bx, by, bz], [0.28, 0.10, 0.54], [0, 0, 0], false);
        addMesh(root, UNIT_CYL, mats.darkMetal, [bx, by + 0.18, bz - 0.14], [0.08, 0.32, 0.08], [0, 0, 0], false);
        addMesh(root, UNIT_CYL, mats.darkMetal, [bx, by + 0.18, bz + 0.14], [0.08, 0.32, 0.08], [0, 0, 0], false);
      }
    }
    // Forecastle anchor windlass & chain drums on bow deck!
    if (id !== 'cable_layer') {
      const wZ = hull.zAt(0.11, 0.96);
      const wY = hull.sheerAt(0.11) + 0.24;
      addMesh(root, UNIT_CYL, mats.darkMetal, [0, wY + 0.14, wZ], [0.22, Math.min(2.2, B * 0.34), 0.22], [0, 0, Math.PI * 0.5], false);
      addMesh(root, UNIT_BOX, mats.darkMetal, [-Math.min(0.65, B * 0.11), wY, wZ], [0.30, 0.42, 0.42], [0, 0, 0], false);
      addMesh(root, UNIT_BOX, mats.darkMetal, [ Math.min(0.65, B * 0.11), wY, wZ], [0.30, 0.42, 0.42], [0, 0, 0], false);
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
  const fwdBridgeShip = (id === 'trawler' || id === 'tug' || id === 'psv' || id === 'ferry' || id === 'roro' || id === 'fast_ferry' || id === 'cable_layer' || id === 'cruise' || id === 'flagship_lng');
  searchBeam.position.set(0, deckBaseY + Math.max(3.6, L * 0.17), fwdBridgeShip ? -L * 0.24 : L * 0.12);
  searchBeam.rotation.x = -0.11;
  root.add(searchBeam);

  // 4) Exact Funnel Exhaust Tip Anchors for Live Dynamic Funnel Smoke!
  const funnelTips = [];
  if (id === 'ferry') {
    funnelTips.push({ x: -B * 0.19, y: deckBaseY + 7.2, z: L * 0.10 });
    funnelTips.push({ x:  B * 0.19, y: deckBaseY + 7.2, z: L * 0.10 });
  } else if (id === 'cruise') {
    funnelTips.push({ x: 0, y: deckBaseY + 8.8, z: L * 0.06 });
    funnelTips.push({ x: 0, y: deckBaseY + 8.8, z: L * 0.28 });
  } else if (id === 'icebreaker') {
    funnelTips.push({ x: -B * 0.19, y: deckBaseY + 7.4, z: L * 0.11 });
    funnelTips.push({ x:  B * 0.19, y: deckBaseY + 7.4, z: L * 0.11 });
  } else if (id === 'flagship_lng') {
    funnelTips.push({ x: -B * 0.16, y: deckBaseY + 8.0, z: L * 0.24 });
    funnelTips.push({ x:  B * 0.16, y: deckBaseY + 8.0, z: L * 0.24 });
  } else if (id === 'fast_ferry' || id === 'superyacht') {
    funnelTips.push({ x: 0, y: deckBaseY + 3.4, z: L * 0.18 });
  } else if (id === 'cable_layer') {
    funnelTips.push({ x: 0, y: deckBaseY + 6.4, z: -L * 0.14 });
  } else if (id === 'tug') {
    funnelTips.push({ x: -B * 0.20, y: deckBaseY + 3.1, z: L * 0.05 });
    funnelTips.push({ x:  B * 0.20, y: deckBaseY + 3.1, z: L * 0.05 });
  } else if (id === 'trawler') {
    funnelTips.push({ x: 0, y: deckBaseY + 3.25, z: -L * 0.05 });
  } else if (id === 'psv' || id === 'offshore') {
    funnelTips.push({ x: -B * 0.22, y: deckBaseY + 5.0, z: -L * 0.10 });
    funnelTips.push({ x:  B * 0.22, y: deckBaseY + 5.0, z: -L * 0.10 });
  } else if (id === 'roro') {
    funnelTips.push({ x: 0, y: deckBaseY + 4.4, z: L * 0.34 });
  } else if (id === 'snsm_rescue') {
    // Twin V8 outboards exhaust underwater (no overhead diesel funnel smoke)
  } else {
    funnelTips.push({ x: 0, y: deckBaseY + Math.max(5.4, L * 0.22), z: L * 0.37 });
  }

  // 5) Animated Stern Maritime Ensign / Company Flag Staff!
  const flagGroup = new THREE.Group();
  const flagSternY = deckBaseY + hullCfg.bulwark + 0.15;
  flagGroup.position.set(0, flagSternY, L * 0.485);
  const poleH = Math.max(1.85, L * 0.088);
  const pole = new THREE.Mesh(UNIT_CYL, mats.white);
  pole.scale.set(0.032, poleH, 0.032);
  pole.position.set(0, poleH * 0.46, 0.25);
  pole.rotation.x = 0.26;
  flagGroup.add(pole);

  const fW = Math.max(1.05, L * 0.056);
  const fH = fW * 0.62;
  const flagGeo = new THREE.PlaneGeometry(fW, fH, 8, 2);
  flagGeo.translate(fW * 0.5, 0, 0); // anchor left edge at flagpole
  const flagBasePos = new Float32Array(flagGeo.attributes.position.array);
  const flagMat = new THREE.MeshStandardMaterial({
    map: getFlagTexture(flagId),
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.04,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0, poleH * 0.78, 0.25 + poleH * 0.20);
  flagMesh.rotation.y = -Math.PI * 0.5; // trails astern (+Z) in the breeze!
  flagGroup.add(flagMesh);
  if (id === 'snsm_rescue') flagGroup.visible = false;
  root.add(flagGroup);

  // 5b) RIPAM (COLREGs) Regulatory Navigation Lights (Rules 23, 24 & 30!)
  const isTowing = !!opts.isTowing;
  const isMooredAI = !!opts.isMoored;
  const glowYellow = new THREE.MeshBasicMaterial({ color: 0xffd224 });
  if (!isMooredAI) {
    // Rule 21/23: White Stern Light (135° astern) on EVERY underway vessel (SNSM has masthead + aft floodlights!)
    if (id !== 'snsm_rescue') {
      addMesh(root, UNIT_SPH, mats.glowWhite, [0, flagSternY + 0.35, L * 0.495], [0.11, 0.11, 0.11], [0, 0, 0], false);
      addGlowHalo(root, 0xfff8dc, [0, flagSternY + 0.35, L * 0.495], 1.35, 0.85);
    }

    if (id === 'tug' || isTowing) {
      // Rule 24a: Towing vessel (<200m tow) -> 2 Vertical White Masthead Lights + Yellow Towing Light above White Stern Light!
      const mastY = deckBaseY + 5.6;
      addMesh(root, UNIT_SPH, mats.glowWhite, [0, mastY, -L * 0.09], [0.12, 0.12, 0.12], [0, 0, 0], false);
      addGlowHalo(root, 0xfff8dc, [0, mastY, -L * 0.09], 1.55, 0.92);
      addMesh(root, UNIT_SPH, mats.glowWhite, [0, mastY - 0.85, -L * 0.09], [0.12, 0.12, 0.12], [0, 0, 0], false);
      addGlowHalo(root, 0xfff8dc, [0, mastY - 0.85, -L * 0.09], 1.55, 0.92);
      // Yellow Towing Stern Light directly above the White Stern Light!
      addMesh(root, UNIT_SPH, glowYellow, [0, flagSternY + 0.92, L * 0.495], [0.12, 0.12, 0.12], [0, 0, 0], false);
      addGlowHalo(root, 0xffd224, [0, flagSternY + 0.92, L * 0.495], 1.55, 0.92);
    } else if (!isCompactWorkboat) {
      // Rule 23a(ii): Vessels >= 50m -> Forward lower White Masthead Light on foremast (in addition to higher aft masthead light)!
      const fMastZ = id === 'fast_ferry' ? -L * 0.24 : -L * 0.41;
      const fMastY = id === 'fast_ferry' ? 2.40 : hull.sheerAt(0.09);
      addMesh(root, UNIT_CYL, mats.white, [0, fMastY + 1.4, fMastZ], [0.06, 2.8, 0.06], [0, 0, 0], false);
      addMesh(root, UNIT_SPH, mats.glowWhite, [0, fMastY + 2.85, fMastZ], [0.12, 0.12, 0.12], [0, 0, 0], false);
      addGlowHalo(root, 0xfff8dc, [0, fMastY + 2.85, fMastZ], 1.55, 0.90);
    }
  } else {
    // Rule 30: Moored / At Anchor vessel -> All-round White Anchor/Moored Lights fore & aft!
    addMesh(root, UNIT_SPH, mats.glowWhite, [0, hull.sheerAt(0.08) + 1.8, -L * 0.42], [0.13, 0.13, 0.13], [0, 0, 0], false);
    addGlowHalo(root, 0xfff8dc, [0, hull.sheerAt(0.08) + 1.8, -L * 0.42], 1.65, 0.85);
    addMesh(root, UNIT_SPH, mats.glowWhite, [0, flagSternY + 0.8, L * 0.47], [0.13, 0.13, 0.13], [0, 0, 0], false);
    addGlowHalo(root, 0xfff8dc, [0, flagSternY + 0.8, L * 0.47], 1.65, 0.85);
  }

  // Cache rescue strobe sprites if any (SNSM emergency blue roof beacon!)
  const rescueStrobes = [];
  root.traverse((obj) => {
    if (obj.isSprite && obj.userData && obj.userData.isRescueStrobe) {
      rescueStrobes.push(obj);
    }
  });

  // Expose live update hooks on root.userData!
  root.userData = {
    shipClassId: id,
    liveryHex,
    shipName,
    flagId,
    visualLength: L,
    visualBeam: B,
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
    setFlag(newFlagId) {
      const next = newFlagId || 'fr';
      if (this.flagId === next) return;
      this.flagId = next;
      flagMat.map = getFlagTexture(next);
      flagMat.needsUpdate = true;
    },
    updateFlag(time, windKnots = 10) {
      if (flagGroup.visible) {
        const pos = flagGeo.attributes.position.array;
        const spd = 4.5 + Math.min(18, windKnots) * 0.35;
        const amp = 0.08 + Math.min(20, windKnots) * 0.008;
        for (let i = 0; i < pos.length; i += 3) {
          const bx = flagBasePos[i];
          const frac = bx / fW;
          pos[i + 2] = Math.sin(time * spd - frac * 4.8) * amp * frac * fW;
        }
        flagGeo.attributes.position.needsUpdate = true;
      }
      if (rescueStrobes.length) {
        // Double-pulse maritime emergency blue strobe!
        const cyc = (time * 2.2) % 1.0;
        const pulse = (cyc < 0.14 || (cyc > 0.22 && cyc < 0.36)) ? 1.0 : 0.22;
        for (const st of rescueStrobes) {
          st.material.opacity = (st.userData.baseOpacity || 0.92) * pulse;
        }
      }
    },
    updateLighting(mode) {
      // Daylight (1) = pure dark mirror-reflective glass & zero floating orbs;
      // Dusk (0) / Night (2) / Storm (3) = warm cabin, deck floodlights & RIPAM/SNSM glow!
      const lightMult = mode === 3 ? 0.58 : mode === 2 ? 0.56 : mode === 0 ? 0.28 : 0.0;
      const emMult = mode === 3 ? 0.34 : mode === 2 ? 0.92 : mode === 0 ? 0.42 : 0.0;
      mats.cabinWall.emissiveIntensity = 0.72 * emMult;
      mats.cabinFerry.emissiveIntensity = 0.78 * emMult;
      mats.bridgeGlass.emissiveIntensity = 0.68 * emMult;
      searchBeamMat.uniforms.uIntensity.value = mode === 3 ? 0.14 : mode === 2 ? 0.28 : (mode === 0 ? 0.09 : 0.0);
      searchBeam.visible = mode !== 1;
      for (const pl of deckPointLights) {
        pl.intensity = (pl.userData.baseIntensity || 6.0) * lightMult;
      }
      root.traverse((obj) => {
        if (obj.isSprite && obj.userData.isLightHalo) {
          obj.material.opacity = obj.userData.baseOpacity * (mode === 1 ? 0.0 : mode === 3 ? 0.72 : mode === 2 ? 0.90 : 0.48);
        }
      });
    },
    dispose() {
      if (nameplateMat.map) nameplateMat.map.dispose();
      nameplateMat.dispose();
      flagGeo.dispose();
      flagMat.dispose();
    },
  };

  return root;
}
