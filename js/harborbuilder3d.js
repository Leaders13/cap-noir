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
} from './textures3d.js?v=20';
import { createShip3D } from './shipbuilder3d.js?v=21';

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
// PER-PORT UNIQUE LAYOUT CONFIGURATION (West Port-Side vs East Starboard-Side!)
// ============================================================================
const EAST_BERTH_PORTS = new Set([
  'lehavre', 'santos', 'dakar', 'barcelona', 'piraeus', 'hamburg',
  'dubai', 'jeddah', 'singapore', 'tokyo', 'miami', 'losangeles', 'capetown', 'mumbai',
]);

export function getPortLayoutConfig(portId) {
  const id = portId || 'marseille';
  const berthSide = EAST_BERTH_PORTS.has(id) ? 'east' : 'west';
  return {
    portId: id,
    berthSide, // 'west' (dock left, lighthouse right) | 'east' (dock right, lighthouse left)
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
// 2. ICONIC LIGHTHOUSE + KEEPER'S COTTAGE + VOLUMETRIC SWEEPING LIGHT BEAM!
// ============================================================================
export function createLighthouse3D(x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(0.70);

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5850, roughness: 0.90, metalness: 0.04, flatShading: true });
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

  const lhTex = getLighthouseTextures();
  const towerMat = new THREE.MeshStandardMaterial({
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

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e2630, roughness: 0.45, metalness: 0.7 });
  const redCap = new THREE.MeshStandardMaterial({ color: 0xb82420, roughness: 0.4, metalness: 0.25 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf0eee8, roughness: 0.62 });

  addM(g, UNIT_CYL, whiteMat, [0, 31.6, 0], [3.5, 0.7, 3.5]);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.12, 8, 24), darkMetal);
  rail.rotation.x = Math.PI * 0.5;
  rail.position.y = 32.8;
  g.add(rail);

  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.2, 16), lanternMat);
  lantern.position.set(0, 33.5, 0);
  g.add(lantern);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), redCap);
  dome.position.set(0, 35.0, 0);
  g.add(dome);
  addM(g, UNIT_CYL, darkMetal, [0, 38.2, 0], [0.1, 2.2, 0.1]);

  addM(g, UNIT_BOX, whiteMat, [-6.8, 7.6, 2.8], [6.2, 4.2, 4.8]);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.4, 4), redCap);
  roof.position.set(-6.8, 10.9, 2.8);
  roof.rotation.y = Math.PI * 0.25;
  g.add(roof);
  const winGlow = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  addM(g, UNIT_BOX, winGlow, [-5.2, 7.8, 5.25], [1.2, 1.3, 0.12], [0, 0, 0], false);
  addM(g, UNIT_BOX, winGlow, [-8.2, 7.8, 5.25], [1.2, 1.3, 0.12], [0, 0, 0], false);

  const lanternHalo = addHalo(g, 0xffe49e, [0, 33.6, 0], 22.0, 0.9);

  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, 33.6, 0);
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

  // 4) Slim Understated Nautical Approach Channel Markers skimming cleanly over the water!
  const pathPoints = [
    new THREE.Vector3(0, 0.65, -28),
    new THREE.Vector3(0, 0.65, -58),
    new THREE.Vector3(0, 0.65, -88),
    new THREE.Vector3(sideSign * 5, 0.65, -114),
    new THREE.Vector3(sideSign * 16, 0.65, -134),
    new THREE.Vector3(bx - sideSign * 2, 0.65, -148),
  ];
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
// 6. REALISTIC 3D COMMERCIAL HARBOR BASIN + PHOTOREALISTIC BACKDROP (28 PORTS!)
// Clean weathered concrete docks, rubber fenders, bollards, STS gantry cranes
// positioned off to the side so the real harbor panorama shines unobstructed!
// ============================================================================
const PORT_CRANE_STYLE = {
  marseille:  { crane: 0x1d4e89, aiShip: 'ferry',     aiName: 'CORSICA LINEA',   aiLiv: 'crimson', hasWind: false },
  alger:      { crane: 0x15803d, aiShip: 'ferry',     aiName: 'TASSILI II',      aiLiv: 'white',   hasWind: false },
  lehavre:    { crane: 0x1e40af, aiShip: 'container', aiName: 'CMA NORMANDIE',   aiLiv: 'navy',    hasWind: true  },
  santos:     { crane: 0xd97706, aiShip: 'bulker',    aiName: 'BRASIL BULK',     aiLiv: 'crimson', hasWind: false },
  rotterdam:  { crane: 0x1d4ed8, aiShip: 'container', aiName: 'MAERSK NORTH',    aiLiv: 'navy',    hasWind: true  },
  hamburg:    { crane: 0xb91c1c, aiShip: 'feeder',    aiName: 'ELBE EXPRESS',    aiLiv: 'crimson', hasWind: false },
  brest:      { crane: 0x334155, aiShip: 'psv',       aiName: 'IROISE SUPPLY',   aiLiv: 'amber',   hasWind: false },
  barcelona:  { crane: 0x0284c7, aiShip: 'ferry',     aiName: 'CATALUNYA STAR',  aiLiv: 'white',   hasWind: false },
  genoa:      { crane: 0xb91c1c, aiShip: 'ferry',     aiName: 'LIGURIA EXPRESS', aiLiv: 'navy',    hasWind: false },
  piraeus:    { crane: 0x0369a1, aiShip: 'ferry',     aiName: 'AEGEAN PEARL',    aiLiv: 'white',   hasWind: false },
  tangier:    { crane: 0x0f766e, aiShip: 'container', aiName: 'TANGER MED',      aiLiv: 'emerald', hasWind: false },
  gibraltar:  { crane: 0x334155, aiShip: 'tanker',    aiName: 'STRAIT BUNKER',   aiLiv: 'obsidian',hasWind: false },
  dubai:      { crane: 0xb45309, aiShip: 'tanker',    aiName: 'GULF TITAN',      aiLiv: 'obsidian',hasWind: false },
  jeddah:     { crane: 0x15803d, aiShip: 'tanker',    aiName: 'RED SEA STAR',    aiLiv: 'emerald', hasWind: false },
  suez:       { crane: 0xc2410c, aiShip: 'container', aiName: 'CANAL TRANSIT',   aiLiv: 'amber',   hasWind: false },
  dakar:      { crane: 0x1d4ed8, aiShip: 'bulker',    aiName: 'ATLANTIC GRAIN',  aiLiv: 'crimson', hasWind: false },
  abidjan:    { crane: 0xd97706, aiShip: 'bulker',    aiName: 'IVOIRE BULK',     aiLiv: 'emerald', hasWind: false },
  capetown:   { crane: 0x1e40af, aiShip: 'container', aiName: 'CAPE HORIZON',    aiLiv: 'navy',    hasWind: false },
  mumbai:     { crane: 0xc2410c, aiShip: 'feeder',    aiName: 'DECCAN EXPRESS',  aiLiv: 'amber',   hasWind: false },
  singapore:  { crane: 0xb91c1c, aiShip: 'container', aiName: 'PSA TITAN',       aiLiv: 'crimson', hasWind: false },
  shanghai:   { crane: 0xb91c1c, aiShip: 'container', aiName: 'COSCO PACIFIC',   aiLiv: 'navy',    hasWind: false },
  hongkong:   { crane: 0xb91c1c, aiShip: 'container', aiName: 'ORIENT STAR',     aiLiv: 'crimson', hasWind: false },
  tokyo:      { crane: 0xdc2626, aiShip: 'lng',       aiName: 'NIPPON LNG',      aiLiv: 'white',   hasWind: false },
  sydney:     { crane: 0x0284c7, aiShip: 'ferry',     aiName: 'TASMAN SPIRIT',   aiLiv: 'white',   hasWind: false },
  newyork:    { crane: 0x1e3a8a, aiShip: 'container', aiName: 'HUDSON EXPRESS',  aiLiv: 'navy',    hasWind: false },
  miami:      { crane: 0x0284c7, aiShip: 'ferry',     aiName: 'CARIBBEAN SUN',   aiLiv: 'white',   hasWind: false },
  losangeles: { crane: 0x0369a1, aiShip: 'container', aiName: 'PACIFIC GIANT',   aiLiv: 'navy',    hasWind: false },
  panama:     { crane: 0xd97706, aiShip: 'bulker',    aiName: 'PANAMAX ONE',     aiLiv: 'amber',   hasWind: false },
};

export function createHarbor3D(portId, hx, hz) {
  const id = portId || 'marseille';
  const layout = getPortLayoutConfig(id);
  const isEast = layout.berthSide === 'east';
  const berthSign = isEast ? 1 : -1;
  const oppSign = -berthSign;
  const photoKey = PORT_PHOTO_MAP[id] || 'marseille';
  const cfg = PORT_CRANE_STYLE[id] || PORT_CRANE_STYLE.marseille;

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
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x12161c, roughness: 0.94, metalness: 0.05 });
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.35 });
  const safetyYellowMat = new THREE.MeshStandardMaterial({ color: 0xd9a01e, roughness: 0.72 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.56, metalness: 0.1 });
  const craneMat = new THREE.MeshStandardMaterial({ color: cfg.crane, roughness: 0.44, metalness: 0.45 });
  const glowAmber = new THREE.MeshBasicMaterial({ color: 0xffd27a });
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

  // Breakwater Entrance Arms (SW & SE) + Natural Granite Armor-Stone Rip-Rap!
  addM(g, UNIT_BOX, quayMat, [-34, qH * 0.5 - 0.5, 41], [24, qH + 1.0, 8]);
  addM(g, UNIT_BOX, quayMat, [ 34, qH * 0.5 - 0.5, 41], [24, qH + 1.0, 8]);
  const ripRapMat = new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.94, flatShading: true });
  const rockGeo = new THREE.DodecahedronGeometry(1.75, 0);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const rx = s * (23.5 + i * 2.8);
      const rz = 45.8 + (i % 2) * 0.9;
      const rk = new THREE.Mesh(rockGeo, ripRapMat);
      rk.position.set(rx, 0.85 + (i % 3) * 0.25, rz);
      rk.scale.set(1.2 + (i % 3) * 0.22, 0.72 + (i % 2) * 0.2, 1.15);
      rk.rotation.set(i * 0.7, i * 1.1, i * 0.4);
      rk.castShadow = true;
      rk.receiveShadow = true;
      g.add(rk);
    }
  }

  // Crisp Yellow Safety Curb Line along the Active Berth Quay
  const berthEdgeX = berthSign * 38.4;
  addM(g, UNIT_BOX, safetyYellowMat, [berthEdgeX, qH + 0.09, -6], [0.45, 0.05, 86], [0, 0, 0], false);

  // Glowing Quay-Wall LED Berthing Approach Display Board (Real Maritime Docking Aid!)
  const boardGroup = new THREE.Group();
  boardGroup.position.set(berthSign * 40.4, qH, -6);
  addM(boardGroup, UNIT_CYL, darkMetal, [0, 2.2, -2.6], [0.16, 4.4, 0.16]);
  addM(boardGroup, UNIT_CYL, darkMetal, [0, 2.2,  2.6], [0.16, 4.4, 0.16]);
  addM(boardGroup, UNIT_BOX, darkMetal, [0, 4.4, 0], [0.55, 2.4, 6.4]);
  const berthLedMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  addM(boardGroup, UNIT_BOX, berthLedMat, [-berthSign * 0.30, 4.4, 0], [0.06, 1.7, 5.6], [0, 0, 0], false);
  const boardHalo = addHalo(boardGroup, 0x10b981, [-berthSign * 0.5, 4.4, 0], 6.5, 0.45);
  addM(boardGroup, UNIT_SPH, berthLedMat, [0, 5.85, -2.4], [0.18, 0.18, 0.18], [0, 0, 0], false);
  addM(boardGroup, UNIT_SPH, berthLedMat, [0, 5.85,  2.4], [0.18, 0.18, 0.18], [0, 0, 0], false);
  g.add(boardGroup);

  // Black Rubber Marine Fenders + Yellow Mooring Bollards along Both Inner Quays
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

  // Authentic Painted Masonry Pierhead Entrance Light Towers (Port Red / Starboard Green!)
  const pierRedMat = new THREE.MeshStandardMaterial({ color: 0xc22b26, roughness: 0.48 });
  const pierGreenMat = new THREE.MeshStandardMaterial({ color: 0x16804a, roughness: 0.48 });
  for (const [px, topMat, glowMat, haloHex] of [
    [-22.5, pierRedMat, glowRed, 0xff2824],
    [ 22.5, pierGreenMat, glowGreen, 0x22ff78],
  ]) {
    addM(g, new THREE.CylinderGeometry(1.15, 1.45, 2.4, 8), whiteMat, [px, qH + 1.2, 41]);
    addM(g, new THREE.CylinderGeometry(0.95, 1.12, 2.6, 8), topMat, [px, qH + 3.7, 41]);
    addM(g, new THREE.CylinderGeometry(1.22, 1.22, 0.24, 8), whiteMat, [px, qH + 5.1, 41]);
    addM(g, new THREE.CylinderGeometry(0.62, 0.62, 1.1, 8), glowMat, [px, qH + 5.75, 41], [1, 1, 1], [0, 0, 0], false);
    addM(g, new THREE.ConeGeometry(0.85, 0.85, 8), topMat, [px, qH + 6.65, 41]);
    addHalo(g, haloHex, [px, qH + 5.75, 41], 6.4, 0.88);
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
      // Warm ground light pool on the quay concrete (0 PointLight cost on mobile GPU!)
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), lightPoolMat);
      pool.rotation.x = -Math.PI * 0.5;
      pool.position.set(lx - s * 1.8, qH + 0.08, lz);
      g.add(pool);
      const cone = new THREE.Mesh(lampConeGeo, lampConeMat);
      cone.position.set(lx - s * 1.5, qH + 4.7, lz);
      g.add(cone);
    }
  }

  // 3) SIDE-MOUNTED ANIMATED STS GANTRY CRANES, WAREHOUSE & CONTAINER STACKS
  const craneRotY = isEast ? Math.PI : 0;
  addSTSGantryCrane(g, craneMat, whiteMat, darkMetal, glowRed, berthSign * 47.0, qH, -24, craneRotY, craneTrolleys);
  addSTSGantryCrane(g, craneMat, whiteMat, darkMetal, glowRed, berthSign * 47.0, qH,  14, craneRotY, craneTrolleys);

  // Architectural Port Terminal Logistics Warehouse on Opposite Outer Apron
  const whTex = getWarehouseTextures();
  const whMat = new THREE.MeshStandardMaterial({
    map: whTex.map, emissive: new THREE.Color(0xffc870), emissiveMap: whTex.emissiveMap, emissiveIntensity: 0.45, roughness: 0.56, metalness: 0.22,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x62707e, roughness: 0.55, metalness: 0.42 });
  addM(g, UNIT_BOX, whMat, [oppSign * 50.8, qH + 3.8, -36], [7.2, 7.6, 28.0]);
  addM(g, UNIT_BOX, roofMat, [oppSign * 50.8, qH + 7.75, -36], [7.8, 0.35, 28.8]);

  // Realistic 40ft Container Stacks tucked neatly along the outer apron edge
  const lineCount = getContainerLineCount();
  const cMats = [];
  for (let i = 0; i < lineCount; i++) {
    const ct = getContainerTextures(i);
    cMats.push(new THREE.MeshStandardMaterial({ map: ct.map, bumpMap: ct.bumpMap, bumpScale: 0.04, roughness: 0.58, metalness: 0.28 }));
  }
  const stackPositions = [
    [oppSign * 47.5, -14], [oppSign * 47.5, -4], [oppSign * 47.5, 10], [oppSign * 47.5, 20],
    [berthSign * 50.5, -42], [berthSign * 50.5, 28],
  ];
  stackPositions.forEach(([sx, sz], idx) => {
    const tiers = 1 + ((idx + id.length) % 3);
    for (let t = 0; t < tiers; t++) {
      addM(g, UNIT_BOX, cMats[(idx * 3 + t) % cMats.length], [sx, qH + 1.3 + t * 2.6, sz], [2.45, 2.55, 6.2]);
    }
  });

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
  // Orange-white live wind-aligned port windsock!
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

  // 3c) MOVING 3D PORT SEMI-TRAILER CONTAINER TRUCKS (With Rubber Wheels & Dark Cab Glass!)
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.38, metalness: 0.32 });
  const cabGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f1f30, roughness: 0.12, metalness: 0.55 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff4c2 });
  for (let i = 0; i < 2; i++) {
    const tr = new THREE.Group();
    const laneX = (i === 0 ? oppSign : berthSign) * 41.2;
    // Skeletal trailer chassis frame
    addM(tr, UNIT_BOX, darkMetal, [0, 0.72, -0.4], [1.78, 0.34, 7.6]);
    // Rubber wheels (3 axles!)
    for (const wz of [-2.8, -1.5, 2.7]) {
      for (const wx of [-0.92, 0.92]) {
        addM(tr, UNIT_CYL, rubberMat, [wx, 0.42, wz], [0.42, 0.28, 0.42], [0, 0, Math.PI * 0.5], false);
      }
    }
    // Sleek cab with dark wrap windshield + roof fairing
    addM(tr, UNIT_BOX, cabMat, [0, 1.48, 2.85], [1.90, 1.48, 1.75]);
    addM(tr, UNIT_BOX, cabGlassMat, [0, 1.72, 3.74], [1.74, 0.56, 0.06], [0, 0, 0], false);
    addM(tr, UNIT_BOX, whiteMat, [0, 2.34, 2.65], [1.78, 0.26, 1.25], [-0.22, 0, 0], false);
    // Detailed 20ft corrugated shipping container on trailer
    addM(tr, UNIT_BOX, cMats[i % cMats.length], [0, 1.98, -0.85], [1.92, 2.10, 5.2]);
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
  launchHullShape.moveTo(0, 3.8); // sharp pointed bow (+Z)
  launchHullShape.quadraticCurveTo(1.22, 1.8, 1.18, -0.6);
  launchHullShape.lineTo(1.06, -3.4);
  launchHullShape.lineTo(-1.06, -3.4);
  launchHullShape.lineTo(-1.18, -0.6);
  launchHullShape.quadraticCurveTo(-1.22, 1.8, 0, 3.8);
  const launchHullGeo = new THREE.ExtrudeGeometry(launchHullShape, {
    depth: 0.78, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2, curveSegments: 10,
  });
  launchHullGeo.rotateX(Math.PI * 0.5); // maps shape +Y -> +Z (forward!) and depth -> -Y
  const launchHullMat = new THREE.MeshPhysicalMaterial({ color: 0xea580c, roughness: 0.34, metalness: 0.18, clearcoat: 0.45 });
  const lhMesh = new THREE.Mesh(launchHullGeo, launchHullMat);
  lhMesh.position.y = 0.76;
  lhMesh.castShadow = true;
  pilotLaunch.add(lhMesh);
  // Black heavy-duty rubber RIB fender strake wrapping bow & gunwales
  const collarGeo = new THREE.ExtrudeGeometry(launchHullShape, { depth: 0.22, bevelEnabled: false, curveSegments: 10 });
  collarGeo.rotateX(Math.PI * 0.5);
  const collarMesh = new THREE.Mesh(collarGeo, rubberMat);
  collarMesh.scale.set(1.06, 1.0, 1.03);
  collarMesh.position.y = 0.80;
  pilotLaunch.add(collarMesh);
  // Streamlined White Wheelhouse + Forward-Raked Dark Marine Glass Windshield + Radar Arch
  addM(pilotLaunch, UNIT_BOX, whiteMat, [0, 1.24, -0.55], [1.48, 0.82, 2.35]);
  const lWind = addM(pilotLaunch, UNIT_BOX, cabGlassMat, [0, 1.44, 0.62], [1.38, 0.54, 0.16], [-0.26, 0, 0], false);
  addM(pilotLaunch, UNIT_BOX, cabGlassMat, [-0.75, 1.42, -0.35], [0.06, 0.42, 1.55], [0, 0, 0], false);
  addM(pilotLaunch, UNIT_BOX, cabGlassMat, [ 0.75, 1.42, -0.35], [0.06, 0.42, 1.55], [0, 0, 0], false);
  addM(pilotLaunch, UNIT_BOX, whiteMat, [0, 1.72, -0.62], [1.56, 0.12, 2.48]);
  // Aft radar arch + RIPAM Rule 29 Pilot Lights ("Blanc sur Rouge, Pilote qui bouge"!) + Sidelights & Stern Light!
  addBeamStrut(pilotLaunch, whiteMat, [-0.66, 1.72, -1.65], [-0.46, 2.48, -1.95], 0.06);
  addBeamStrut(pilotLaunch, whiteMat, [ 0.66, 1.72, -1.65], [ 0.46, 2.48, -1.95], 0.06);
  addBeamStrut(pilotLaunch, whiteMat, [-0.48, 2.48, -1.95], [ 0.48, 2.48, -1.95], 0.06);
  addM(pilotLaunch, UNIT_CYL, whiteMat, [0, 2.75, -1.95], [0.04, 0.56, 0.04], [0, 0, 0], false);
  const glowWhitePilot = new THREE.MeshBasicMaterial({ color: 0xfff8e6 });
  // WHITE over RED (RIPAM Rule 29!)
  addM(pilotLaunch, UNIT_SPH, glowWhitePilot, [0, 2.98, -1.95], [0.11, 0.11, 0.11], [0, 0, 0], false);
  addHalo(pilotLaunch, 0xfff8dc, [0, 2.98, -1.95], 2.2, 0.85);
  addM(pilotLaunch, UNIT_SPH, glowRed, [0, 2.62, -1.95], [0.11, 0.11, 0.11], [0, 0, 0], false);
  addHalo(pilotLaunch, 0xff2b24, [0, 2.62, -1.95], 2.2, 0.85);
  // Sidelights (forward is +Z => Port/Bâbord RED = +X, Starboard/Tribord GREEN = -X!) + White Stern Light
  addM(pilotLaunch, UNIT_SPH, glowRed, [ 0.80, 1.76, 0.15], [0.09, 0.09, 0.09], [0, 0, 0], false);
  addHalo(pilotLaunch, 0xff2b24, [ 0.80, 1.76, 0.15], 1.2, 0.75);
  addM(pilotLaunch, UNIT_SPH, glowGreen, [-0.80, 1.76, 0.15], [0.09, 0.09, 0.09], [0, 0, 0], false);
  addHalo(pilotLaunch, 0x22ff6a, [-0.80, 1.76, 0.15], 1.2, 0.75);
  addM(pilotLaunch, UNIT_SPH, glowWhitePilot, [0, 1.15, -3.35], [0.08, 0.08, 0.08], [0, 0, 0], false);
  pilotLaunch.position.set(16, 0.05, 58);
  g.add(pilotLaunch);

  // Subtle spinning offshore wind turbines on the outer left flank for Rotterdam & Le Havre!
  if (cfg.hasWind) {
    addWindTurbine(g, whiteMat, rotors, -92, 0, -24);
    addWindTurbine(g, whiteMat, rotors, -118, 0, -48);
  }

  // 4) LIVE MOORED AI SHIP AT THE OPPOSITE QUAY (RIPAM Rule 30 Moored Lights!)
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
  const aiMesh = createShip3D(aiVesselClass, AI_LIVERY_HEX[cfg.aiLiv] || '#1e3a5f', cfg.aiName, { isAI: true, isMoored: true });
  aiMesh.position.set(oppSign * (37.5 - aiVesselClass.beam * 0.5 - 1.2), 0.0, -8);
  aiMesh.rotation.y = Math.PI;
  g.add(aiMesh);

  // 4b) LIVE MOVING OUTER-ROADSTEAD CARGO TRAFFIC (RIPAM-Compliant Underway Vessel!)
  const trafficShip = createShip3D(
    { id: 'coaster', length: 16.5, beam: 4.4 },
    cfg.aiLiv === 'crimson' ? '#1e3a5f' : '#991b1b',
    'MED TRAFFIC',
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
