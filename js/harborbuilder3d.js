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
} from './textures3d.js?v=12';
import { createShip3D } from './shipbuilder3d.js?v=12';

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
// 1. SHIP-TO-SHORE (STS) PORT CONTAINER GANTRY CRANE & BULK SILO LOADER
// ============================================================================
function addSTSGantryCrane(parent, craneMat, whiteMat, darkMat, glowRedMat, x, y, z, rotY = 0) {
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

  addM(g, UNIT_BOX, whiteMat, [13.0, H - 2.3, 0], [2.4, 1.5, 2.4]);
  addBeamStrut(g, darkMat, [13.0, H - 3.0, -0.8], [13.0, H - 9.0, -0.8], 0.06);
  addBeamStrut(g, darkMat, [13.0, H - 3.0,  0.8], [13.0, H - 9.0,  0.8], 0.06);
  addM(g, UNIT_BOX, craneMat, [13.0, H - 9.2, 0], [1.8, 0.55, 4.4]);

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
  zoneGroup.position.set(bx, 0.35, bz);
  root.add(zoneGroup);

  const colorUniform = { value: new THREE.Color(0x16f58c) };
  const timeUniform = { value: 0 };

  const curtainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: colorUniform, uTime: timeUniform },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float bottomEdge = smoothstep(0.22, 0.0, vUv.y) * 0.72;
        float fadeUp = pow(1.0 - vUv.y, 1.85) * 0.38;
        float scan = smoothstep(0.65, 1.0, sin(vUv.y * 18.0 - uTime * 4.5)) * 0.16 * (1.0 - vUv.y);
        float pulse = 0.78 + 0.22 * sin(uTime * 3.4);
        gl_FragColor = vec4(uColor * 1.2, (bottomEdge + fadeUp + scan) * pulse);
      }
    `,
  });

  const wallH = 6.2;
  const hw = zoneW * 0.5, hl = zoneL * 0.5;
  const addWall = (x, z, w, rotY) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, wallH), curtainMat);
    m.position.set(x, wallH * 0.5, z);
    m.rotation.y = rotY;
    zoneGroup.add(m);
  };
  addWall(0, -hl, zoneW, 0);
  addWall(0,  hl, zoneW, Math.PI);
  addWall(-hw, 0, zoneL, Math.PI * 0.5);
  addWall( hw, 0, zoneL, -Math.PI * 0.5);

  const frameMat = new THREE.MeshBasicMaterial({ color: 0x26ff9a, transparent: true, opacity: 0.92 });
  const barThick = 0.34;
  addM(zoneGroup, UNIT_BOX, frameMat, [0, 0.15, -hl], [zoneW, barThick, barThick], [0, 0, 0], false);
  addM(zoneGroup, UNIT_BOX, frameMat, [0, 0.15,  hl], [zoneW, barThick, barThick], [0, 0, 0], false);
  addM(zoneGroup, UNIT_BOX, frameMat, [-hw, 0.15, 0], [barThick, barThick, zoneL], [0, 0, 0], false);
  addM(zoneGroup, UNIT_BOX, frameMat, [ hw, 0.15, 0], [barThick, barThick, zoneL], [0, 0, 0], false);

  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0x26ff9a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  for (const [cx, cz] of [[-hw, -hl], [hw, -hl], [-hw, hl], [hw, hl]]) {
    addM(zoneGroup, UNIT_CYL, pillarMat, [cx, 11.5, cz], [0.28, 23.0, 0.28], [0, 0, 0], false);
    addHalo(zoneGroup, 0x22ff90, [cx, 22.5, cz], 6.2, 0.95);
  }
  const markerGeo = new THREE.OctahedronGeometry(2.2, 0);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0x2eff98, transparent: true, opacity: 0.9 });
  const berthMarker = new THREE.Mesh(markerGeo, markerMat);
  berthMarker.position.set(0, 17.5, 0);
  zoneGroup.add(berthMarker);
  addHalo(zoneGroup, 0x26ff9a, [0, 17.5, 0], 11.0, 0.9);

  const floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: colorUniform, uTime: timeUniform },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float chev = fract(vUv.y * 4.0 + xDist * 0.65 - uTime * 0.95);
        float chevMask = smoothstep(0.08, 0.18, chev) * smoothstep(0.42, 0.30, chev) * smoothstep(0.95, 0.72, xDist);
        float border = smoothstep(0.84, 0.98, max(xDist, abs(vUv.y - 0.5) * 2.0));
        gl_FragColor = vec4(uColor * 1.15, 0.16 + chevMask * 0.56 + border * 0.62);
      }
    `,
  });
  const floorPad = new THREE.Mesh(new THREE.PlaneGeometry(zoneW - 0.4, zoneL - 0.4), floorMat);
  floorPad.rotation.x = -Math.PI * 0.5;
  floorPad.position.y = 0.45;
  zoneGroup.add(floorPad);

  // Floating Approach Path Chevrons curving LEFT (West berth) OR RIGHT (East berth)!
  const pathPoints = [
    new THREE.Vector3(0, 1.65, -24),
    new THREE.Vector3(0, 1.65, -52),
    new THREE.Vector3(0, 1.65, -80),
    new THREE.Vector3(sideSign * 4, 1.65, -108),
    new THREE.Vector3(sideSign * 16, 1.65, -130),
    new THREE.Vector3(bx - sideSign * 2, 1.65, -146),
  ];
  const chevrons = [];
  const chevShape = new THREE.Shape();
  chevShape.moveTo(0, 3.4);
  chevShape.lineTo(3.8, -1.8);
  chevShape.lineTo(2.0, -1.8);
  chevShape.lineTo(0, 1.0);
  chevShape.lineTo(-2.0, -1.8);
  chevShape.lineTo(-3.8, -1.8);
  chevShape.closePath();
  const chevGeo = new THREE.ShapeGeometry(chevShape);
  chevGeo.rotateX(-Math.PI * 0.5);

  for (let i = 0; i < pathPoints.length; i++) {
    const p = pathPoints[i];
    const next = i < pathPoints.length - 1 ? pathPoints[i + 1] : new THREE.Vector3(bx, 1.65, bz);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x26ff9a, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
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
      let targetHex = 0x1ae898;
      if (telemetry && telemetry.ready) targetHex = 0x2aff6a;
      else if (telemetry && telemetry.nearZone) targetHex = 0xffb824;
      colorUniform.value.setHex(targetHex);
      frameMat.color.setHex(targetHex);
      pillarMat.color.setHex(targetHex);
      markerMat.color.setHex(targetHex);
      berthMarker.rotation.y = time * 1.8;
      berthMarker.position.y = 17.5 + Math.sin(time * 2.6) * 1.4;
      for (let i = 0; i < chevrons.length; i++) {
        const ch = chevrons[i];
        const wave = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * 3.8 - ch.userData.phase), 2.0);
        ch.material.opacity = (telemetry && telemetry.nearZone) ? wave * 0.25 : wave;
        ch.position.y = 1.55 + Math.sin(time * 2.2 + i) * 0.22;
      }
    },
  };
  return root;
}

// ============================================================================
// ORGANIC MULTI-BIOME COASTAL TERRAIN + CAPITAINERIE VTS TOWER + PORT TRUCKS
// ============================================================================
function createCoastalTerrain(theme = 'med', maxH = 66, seed = 0) {
  const W = 540, D = 220;
  const geo = new THREE.PlaneGeometry(W, D, 60, 26);
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);

  const palettes = {
    med:       [0x8f8574, 0x436038, 0x5c7246],
    tropical:  [0xd9c294, 0x1f5c2e, 0x2a7038], // Golden beach -> emerald rainforest (Santos, Panama, Abidjan, Mumbai!)
    desert:    [0xdcb884, 0xc99c62, 0xb0824c], // Warm Arabian/Sinai golden sand dunes (Dubai, Suez, Jeddah!)
    chalk:     [0xdcd9ce, 0xe8e5db, 0x5e7c4c], // Normandy white chalk cliffs + green grass top (Le Havre!)
    limestone: [0xa69d8f, 0x7b7868, 0xc2b9a8], // Calanques & Greece sunlit limestone (Marseille, Piraeus, Gibraltar!)
    granite:   [0x545960, 0x475e40, 0x6b7075], // Breton rugged granite & moorland (Brest!)
    ochre:     [0xb8744a, 0x8f5a38, 0x4d6b3c], // West Africa warm ochre/terracotta hills (Dakar!)
    california:[0xc8a97e, 0x9b865a, 0x6d7548], // Sun-baked golden California hills (Los Angeles!)
    fuji:      [0x4b5862, 0x3b4855, 0xf2f6fa], // Volcanic dark slope -> snow-capped peaks (Tokyo!)
  };
  const pal = palettes[theme] || palettes.med;
  const cRock = new THREE.Color(pal[0]), cMid = new THREE.Color(pal[1]), cPeak = new THREE.Color(pal[2]);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const backT = Math.max(0, Math.min(1, (105 - z) / 205));
    const edgeFade = Math.max(0, 1 - Math.pow(Math.abs(x) / (W * 0.52), 2.4));
    const ridge1 = 0.5 + 0.5 * Math.sin(x * 0.017 + z * 0.012 + seed);
    const ridge2 = 0.5 + 0.5 * Math.cos(x * 0.039 - z * 0.028 + 1.2 + seed * 1.7);
    const ridge3 = 0.5 + 0.5 * Math.sin(x * 0.082 + z * 0.065);
    let h = Math.pow(backT, 1.35) * edgeFade * maxH * (0.48 + 0.34 * ridge1 + 0.14 * ridge2 + 0.06 * ridge3);
    if (theme === 'chalk' && backT > 0.15) {
      // Dramatic sheer Normandy vertical white cliff face with flat green top!
      h = Math.min(maxH * 0.72, Math.pow(backT, 0.55) * maxH * (0.72 + 0.18 * ridge1)) * edgeFade;
    }
    pos.setY(i, h - 1.5);

    const hn = Math.min(1, h / Math.max(1, maxH * 0.85));
    if (hn < 0.34) tmp.copy(cRock).lerp(cMid, hn / 0.34);
    else tmp.copy(cMid).lerp(cPeak, (hn - 0.34) / 0.66);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 }));
  mesh.receiveShadow = true;
  return mesh;
}

function addCapitainerieTower(parent, whiteMat, ironMat, glassMat, glowRed, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  addM(g, UNIT_BOX, whiteMat, [0, 3.0, 0], [6.4, 6.0, 6.4]);
  addM(g, UNIT_CYL, whiteMat, [0, 11.5, 0], [2.1, 12.0, 2.1]);
  addM(g, UNIT_CYL, whiteMat, [0, 17.8, 0], [4.6, 1.4, 4.6]);
  addM(g, UNIT_CYL, glassMat, [0, 19.6, 0], [4.3, 2.2, 4.3]);
  addM(g, UNIT_CYL, whiteMat, [0, 21.1, 0], [5.1, 0.7, 5.1]);
  addM(g, UNIT_CYL, ironMat, [0, 23.6, 0], [0.22, 4.6, 0.22]);
  addM(g, UNIT_BOX, whiteMat, [0, 25.0, 0], [3.6, 0.32, 0.42]);
  addM(g, UNIT_SPH, glowRed, [0, 26.2, 0], [0.34, 0.34, 0.34], [0, 0, 0], false);
  addHalo(g, 0xff2824, [0, 26.2, 0], 3.8, 0.9);
  parent.add(g);
}

function addPortTruck(parent, cabMat, trailerMat, darkMat, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  addM(g, UNIT_BOX, cabMat, [0, 1.25, -4.4], [2.1, 2.1, 2.2]);
  addM(g, UNIT_BOX, darkMat, [0, 0.55, 0.4], [2.2, 0.5, 9.4]);
  addM(g, UNIT_BOX, trailerMat, [0, 1.95, 0.6], [2.25, 2.35, 8.8]);
  parent.add(g);
}

// ============================================================================
// 5. BESPOKE 28-PORT ARCHITECTURAL HARBOR BUILDER (Keyed by port.id!)
// ============================================================================
export function createHarbor3D(portId = 'marseille', hx = 0, hz = -165) {
  const root = new THREE.Group();
  root.position.set(hx, 0, hz);

  const cfg = getPortLayoutConfig(portId);
  const isEast = cfg.berthSide === 'east';
  const bSign = isEast ? 1 : -1; // +1 = East main berth quay, -1 = West main berth quay!
  const rotors = []; // Animated wind turbines (Rotterdam, Le Havre, etc.)

  const quayTex = getConcreteQuayTextures();
  const quayMat = new THREE.MeshStandardMaterial({
    map: quayTex.map, bumpMap: quayTex.bumpMap, bumpScale: 0.08, roughness: 0.82, metalness: 0.05,
  });
  const apronMat = new THREE.MeshStandardMaterial({ map: getAsphaltPortTextures(), roughness: 0.88, metalness: 0.04 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe4cc98, roughness: 0.92, metalness: 0.02 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x171b21, roughness: 0.88, metalness: 0.05 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b3542, roughness: 0.45, metalness: 0.72 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.55, metalness: 0.06 });
  const concreteLightMat = new THREE.MeshStandardMaterial({ color: 0xd8d4ca, roughness: 0.78, metalness: 0.04 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x8f3e2e, roughness: 0.84, metalness: 0.04 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xd8a86e, roughness: 0.78, metalness: 0.04 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb55336, roughness: 0.78, metalness: 0.05 });
  const slateRoofMat = new THREE.MeshStandardMaterial({ color: 0x384656, roughness: 0.72, metalness: 0.12 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x4ba88e, roughness: 0.45, metalness: 0.35 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c249, roughness: 0.25, metalness: 0.85 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e5038, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2f7539, roughness: 0.75 });
  const riprapMat = new THREE.MeshStandardMaterial({ color: 0x69645c, roughness: 0.94, flatShading: true });

  const haussTex = getHaussmannArcadeTextures();
  const haussMat = new THREE.MeshStandardMaterial({
    map: haussTex.map, bumpMap: haussTex.bumpMap, bumpScale: 0.05,
    emissive: new THREE.Color(0xffbe5c), emissiveMap: haussTex.emissiveMap, emissiveIntensity: 0.55,
    roughness: 0.62, metalness: 0.05,
  });
  const casbahTex = getCasbahTextures();
  const casbahMat = new THREE.MeshStandardMaterial({
    map: casbahTex.map,
    emissive: new THREE.Color(0xffbd59), emissiveMap: casbahTex.emissiveMap, emissiveIntensity: 0.5,
    roughness: 0.72, metalness: 0.04,
  });
  const minaretTex = getMinaretTextures();
  const minaretMat = new THREE.MeshStandardMaterial({
    map: minaretTex.map, bumpMap: minaretTex.bumpMap, bumpScale: 0.06,
    emissive: new THREE.Color(0x64f0c4), emissiveMap: minaretTex.emissiveMap, emissiveIntensity: 0.72,
    roughness: 0.45, metalness: 0.12,
  });
  const skyTexBlue = getSkyscraperTextures('#214a74');
  const skyMatBlue = new THREE.MeshPhysicalMaterial({
    map: skyTexBlue.map, emissive: new THREE.Color(0xffd896), emissiveMap: skyTexBlue.emissiveMap, emissiveIntensity: 0.55,
    roughness: 0.14, metalness: 0.35, clearcoat: 0.85,
  });
  const skyTexTeal = getSkyscraperTextures('#24606e');
  const skyMatTeal = new THREE.MeshPhysicalMaterial({
    map: skyTexTeal.map, emissive: new THREE.Color(0xbce8ff), emissiveMap: skyTexTeal.emissiveMap, emissiveIntensity: 0.55,
    roughness: 0.12, metalness: 0.38, clearcoat: 0.9,
  });
  const wareTex = getWarehouseTextures();
  const wareMat = new THREE.MeshStandardMaterial({
    map: wareTex.map, emissive: new THREE.Color(0xffbe58), emissiveMap: wareTex.emissiveMap,
    emissiveIntensity: 0.75, roughness: 0.62, metalness: 0.25,
  });

  // Regional Crane Colors so every harbor has authentic local terminal branding!
  const craneColorMap = {
    alger: 0x1d8a56, marseille: 0x1c5694, lehavre: 0x2268b2, brest: 0x284e7a,
    rotterdam: 0xe2681a, hamburg: 0x21588f, santos: 0xdca418, dakar: 0xd8881e,
    abidjan: 0xd94b24, barcelona: 0xc93832, genoa: 0x1f7a8c, piraeus: 0x1c6cc0,
    tangier: 0x1e4e92, gibraltar: 0x3b6e8c, suez: 0xd49a22, jeddah: 0x1b7a52,
    dubai: 0x2874a6, capetown: 0xd46b24, mumbai: 0xd95826, singapore: 0xd93828,
    hongkong: 0xd94228, shanghai: 0xc82b2b, tokyo: 0xd43830, sydney: 0x1e7888,
    newyork: 0x2a6aa8, miami: 0x2096a8, panama: 0x247a4c, losangeles: 0xd43c2c,
  };
  const craneMat = new THREE.MeshStandardMaterial({ color: craneColorMap[portId] || 0xd95f1e, roughness: 0.42, metalness: 0.35 });
  const glowRed = new THREE.MeshBasicMaterial({ color: 0xff2b24 });
  const glowGrn = new THREE.MeshBasicMaterial({ color: 0x22ff6a });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffe092 });

  // 1) Main Concrete Quay Basin Walls & Weathered Asphalt Terminal Aprons!
  // Active Berth Quay side gets the wide terminal apron; opposite side is the breakwater pier!
  addM(root, UNIT_BOX, quayMat, [bSign * 46, 1.4, -6], [16, 4.4, 98]);
  addM(root, UNIT_BOX, apronMat, [bSign * 96, 1.1, -18], [84, 3.8, 160]);
  addM(root, UNIT_BOX, quayMat, [0, 1.4, -58], [108, 4.4, 14]);
  addM(root, UNIT_BOX, apronMat, [0, 1.1, -112], [280, 3.8, 96]);
  addM(root, UNIT_BOX, quayMat, [-bSign * 44, 1.4, -6], [12, 4.4, 96]);
  addM(root, UNIT_BOX, quayMat, [-34, 1.4, 41], [24, 4.4, 8]);
  addM(root, UNIT_BOX, quayMat, [ 34, 1.4, 41], [24, 4.4, 8]);

  // Armored Stone Riprap Boulder Breakwater along outer breakwater wall
  for (let rz = -42; rz <= 42; rz += 9.5) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 0), riprapMat);
    r.scale.set(1.3, 0.72, 1.25);
    r.position.set(-bSign * 52.0, 0.8, rz);
    r.rotation.set(rz * 0.2, rz * 0.4, 0);
    root.add(r);
  }

  // Harbor Master VTS Control Tower on outer pierhead (positioned opposite the berth!)
  addCapitainerieTower(root, whiteMat, ironMat, skyMatBlue, glowRed, -bSign * 43.5, 3.5, 31.0);

  // 2) Berth Details along the Active Main Berth Quay (x = bSign * 38)
  for (let bz = -40; bz <= 30; bz += 8) {
    addM(root, UNIT_CYL, rubberMat, [bSign * 37.7, 1.3, bz], [0.55, 2.2, 0.55]);
    addM(root, UNIT_CYL, ironMat, [bSign * 39.2, 3.9, bz], [0.34, 0.72, 0.34]);
    addM(root, UNIT_CYL, ironMat, [bSign * 39.2, 4.28, bz], [0.44, 0.14, 0.44]);
  }
  for (const bz of [-30, 18]) {
    addM(root, UNIT_CYL, ironMat, [bSign * 38.5, 4.8, bz], [0.22, 2.4, 0.22]);
    addM(root, UNIT_SPH, glowGrn, [bSign * 38.5, 6.2, bz], [0.42, 0.42, 0.42], [0, 0, 0], false);
    addHalo(root, 0x22ff78, [bSign * 38.5, 6.2, bz], 5.2, 0.92);
  }

  // Harbor Entrance Pierhead Beacons (Always IALA: Red Port left, Green Starboard right!)
  addM(root, UNIT_CYL, whiteMat, [-22.5, 5.2, 41], [1.2, 4.0, 1.2]);
  addM(root, UNIT_SPH, glowRed, [-22.5, 7.6, 41], [0.52, 0.52, 0.52], [0, 0, 0], false);
  addHalo(root, 0xff2824, [-22.5, 7.6, 41], 6.0, 0.95);
  addM(root, UNIT_CYL, whiteMat, [22.5, 5.2, 41], [1.2, 4.0, 1.2]);
  addM(root, UNIT_SPH, glowGrn, [22.5, 7.6, 41], [0.52, 0.52, 0.52], [0, 0, 0], false);
  addHalo(root, 0x22ff70, [22.5, 7.6, 41], 6.0, 0.95);

  // 3) Terminal Equipment matching each port's real economic specialty!
  const isBulkPort = ['santos', 'dakar', 'abidjan'].includes(portId);
  const isOilPort = ['dubai', 'jeddah', 'suez'].includes(portId);
  const craneRot = isEast ? Math.PI : 0; // Booms always overhang the water!

  if (isBulkPort) {
    // Bulk Grain/Coffee/Mineral Silos + 1 Crane
    addBulkGrainSilos(root, whiteMat, craneMat, ironMat, bSign * 56, 3.5, -14, 5);
    addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, bSign * 46, 3.6, 18, craneRot);
  } else if (isOilPort) {
    // Massive White Oil/LNG Storage Tank Farm + Manifold Arms
    for (let i = 0; i < 4; i++) {
      addM(root, UNIT_CYL, whiteMat, [bSign * 62, 10.5, -36 + i * 22], [8.2, 14.0, 8.2]);
      addM(root, UNIT_CYL, craneMat, [bSign * 62, 17.6, -36 + i * 22], [8.3, 0.8, 8.3]);
    }
    addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, bSign * 46, 3.6, -12, craneRot);
  } else {
    addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, bSign * 46, 3.6, -24, craneRot);
    addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, bSign * 46, 3.6,  10, craneRot);
  }

  // Corrugated Shipping Container Stacks + Parked Semi-Trucks on Terminal Apron!
  const cCount = getContainerLineCount();
  const cMats = [];
  for (let i = 0; i < cCount; i++) {
    const ct = getContainerTextures(i);
    cMats.push(new THREE.MeshStandardMaterial({ map: ct.map, bumpMap: ct.bumpMap, bumpScale: 0.04, roughness: 0.55, metalness: 0.2 }));
  }
  if (!isOilPort) {
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const tiers = 1 + ((row * 3 + col * 2) % 3);
        for (let t = 0; t < tiers; t++) {
          addM(root, UNIT_BOX, cMats[(row * 5 + col + t) % cCount], [bSign * (68 + row * 4.4), 4.9 + t * 2.6, -30 + col * 13.5], [3.0, 2.5, 11.2]);
        }
      }
    }
  }
  addPortTruck(root, whiteMat, cMats[0], ironMat, bSign * 54.5, 3.2, -14, 0);
  addPortTruck(root, craneMat, cMats[2], ironMat, bSign * 54.5, 3.2,  16, Math.PI);

  // REAL MOORED AI TRAFFIC VESSEL tailored to each port's fleet!
  const aiPick = isOilPort ? { id: 'chem', name: 'GULF TANKER', hex: '#1c3352' }
    : isBulkPort ? { id: 'bulker', name: 'ATLANTIC BULK', hex: '#7f1d1d' }
    : ['alger', 'marseille', 'barcelona', 'genoa', 'piraeus'].includes(portId)
      ? { id: 'coaster', name: portId === 'alger' ? 'TASSILI II' : 'MED EXPRESS', hex: '#1d4f7a' }
      : { id: 'feeder', name: 'GLOBAL FEEDER', hex: '#1f2937' };
  const aiClass = (window.CAP_DATA && window.CAP_DATA.getShipClass) ? window.CAP_DATA.getShipClass(aiPick.id) : { id: 'coaster', length: 18, beam: 5.2 };
  const aiShip = createShip3D(aiClass, aiPick.hex, aiPick.name);
  aiShip.position.set(-bSign * 10, 0.0, -45.5);
  aiShip.rotation.y = bSign * Math.PI * 0.5;
  root.add(aiShip);

  // Terminal Halogen Floodlight Masts
  const quayLights = [];
  for (const [lx, lz] of [[bSign * 41, -44], [bSign * 41, 28], [-25, -55], [25, -55], [-bSign * 43, -20]]) {
    addM(root, UNIT_CYL, ironMat, [lx, 11.5, lz], [0.22, 16.5, 0.22]);
    addM(root, UNIT_BOX, glowWarm, [lx, 20.0, lz], [1.4, 0.45, 0.55], [0, 0, 0], false);
    addHalo(root, 0xffd888, [lx, 20.0, lz], 6.0, 0.78);
    quayLights.push({ x: hx + lx, z: hz + lz });
  }

  // ==========================================================================
  // 6. UNIQUE BESPOKE ARCHITECTURE & LANDMARKS FOR ALL 28 WORLD PORTS!
  // ==========================================================================
  if (portId === 'alger') {
    // ALGER LA BLANCHE: Front de Mer arcades, palms, terraced Casbah, Makam Echahid & Djamaa El Djazaïr!
    for (let px = -92; px <= 92; px += 14) addPalmTree(root, trunkMat, frondMat, px, 3.0, -68, 1.05);
    for (const fb of [
      { x: -78, z: -86, w: 34, h: 20, d: 16, rot: 0.14 }, { x: -42, z: -82, w: 38, h: 22, d: 16, rot: 0.05 },
      { x: -2, z: -80, w: 40, h: 23, d: 16, rot: 0 }, { x: 38, z: -82, w: 36, h: 21, d: 16, rot: -0.06 },
      { x: 74, z: -87, w: 34, h: 19, d: 16, rot: -0.14 },
    ]) {
      addM(root, UNIT_BOX, haussMat, [fb.x, 3.0 + fb.h * 0.5, fb.z], [fb.w, fb.h, fb.d], [0, fb.rot, 0]);
      addM(root, UNIT_BOX, whiteMat, [fb.x, 3.0 + fb.h + 0.6, fb.z], [fb.w + 1.0, 1.2, fb.d + 1.0], [0, fb.rot, 0]);
      addM(root, UNIT_BOX, terracottaMat, [fb.x, 3.0 + fb.h + 2.4, fb.z], [fb.w - 2.0, 2.4, fb.d - 2.0], [0, fb.rot, 0]);
    }
    const ter = createCoastalTerrain('med', 74, 0.2); ter.position.set(0, 0, -182); root.add(ter);
    for (let tier = 0; tier < 4; tier++) {
      for (let i = 0; i < 9 - tier; i++) {
        const cx = -96 + i * 19 + tier * 7 + ((i % 2) * 3), cz = -104 - tier * 15;
        const cy = 15 + tier * 9.5 + ((i * 3) % 4), cw = 13 + ((i * 5) % 6), ch = 9 + ((i * 7) % 5);
        addM(root, UNIT_BOX, casbahMat, [cx, cy, cz], [cw, ch, 11]);
        addM(root, UNIT_BOX, whiteMat, [cx, cy + ch * 0.5 + 0.4, cz], [cw + 0.5, 0.8, 11.5]);
      }
    }
    const makam = new THREE.Group(); makam.position.set(-22, 56, -152);
    addM(makam, UNIT_CYL, whiteMat, [0, -1.5, 0], [16, 4.0, 16]);
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + 0.3, ca = Math.cos(ang), sa = Math.sin(ang);
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(ca * 13, 0, sa * 13), new THREE.Vector3(ca * 10.5, 14, sa * 10.5), new THREE.Vector3(ca * 4.8, 28, sa * 4.8), new THREE.Vector3(ca * 1.6, 38, sa * 1.6)]);
      makam.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 1.55, 8, false), whiteMat));
    }
    addM(makam, UNIT_CYL, whiteMat, [0, 39.5, 0], [3.2, 6.5, 3.2]);
    addM(makam, UNIT_SPH, goldMat, [0, 44.2, 0], [2.4, 3.2, 2.4]);
    addHalo(makam, 0xffe292, [0, 44.5, 0], 11.0, 0.82);
    root.add(makam);
    const mosq = new THREE.Group(); mosq.position.set(106, 3.0, -112);
    addM(mosq, UNIT_BOX, whiteMat, [-24, 9.0, 0], [38, 18, 34]);
    const gDome = new THREE.Mesh(new THREE.SphereGeometry(14.5, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), whiteMat);
    gDome.position.set(-24, 17.5, 0); mosq.add(gDome);
    addM(mosq, UNIT_CYL, goldMat, [-24, 34.5, 0], [0.55, 4.5, 0.55]);
    addM(mosq, UNIT_BOX, minaretMat, [12, 34, 0], [9.5, 68, 9.5]);
    addM(mosq, UNIT_BOX, whiteMat, [12, 70, 0], [10.6, 2.4, 10.6]);
    addM(mosq, UNIT_BOX, minaretMat, [12, 76, 0], [7.4, 10.0, 7.4]);
    addM(mosq, UNIT_SPH, goldMat, [12, 83.2, 0], [2.6, 3.4, 2.6]);
    addHalo(mosq, 0x58ffd0, [12, 82.0, 0], 13.0, 0.85);
    root.add(mosq);

  } else if (portId === 'marseille') {
    // MARSEILLE: Joliette, La Major Striped Cathedral, CMA CGM Tower, MuCEM & Notre-Dame de la Garde!
    for (const wx of [-74, -36, 4]) {
      addM(root, UNIT_BOX, haussMat, [wx, 12.5, -82], [34, 19, 16]);
      addM(root, UNIT_BOX, terracottaMat, [wx, 23.0, -82], [33, 2.2, 15]);
    }
    const cathMat = new THREE.MeshStandardMaterial({ map: getCathedralStripedTextures(), roughness: 0.65 });
    const maj = new THREE.Group(); maj.position.set(42, 3.0, -86);
    addM(maj, UNIT_BOX, cathMat, [0, 10, 0], [24, 20, 18]);
    const mainD = new THREE.Mesh(new THREE.SphereGeometry(8.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), cathMat);
    mainD.position.set(0, 20, 0); maj.add(mainD);
    for (const sx of [-10, 10]) {
      addM(maj, UNIT_CYL, cathMat, [sx, 16, 6], [3.2, 24, 3.2]);
      const td = new THREE.Mesh(new THREE.SphereGeometry(3.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), cathMat);
      td.position.set(sx, 28, 6); maj.add(td);
    }
    root.add(maj);
    addM(root, UNIT_BOX, skyMatBlue, [-62, 36, -112], [15, 66, 13], [0, 0.18, 0.04]);
    addHalo(root, 0x70c8ff, [-62, 70, -112], 10.0, 0.8);
    // MuCEM dark lattice cube on J4 waterfront
    addM(root, UNIT_BOX, ironMat, [78, 9.5, -72], [18, 13, 18]);
    const ter = createCoastalTerrain('limestone', 64, 1.4); ter.position.set(0, 0, -182); root.add(ter);
    addM(root, UNIT_BOX, cathMat, [66, 48, -158], [16, 8, 10]);
    addM(root, UNIT_BOX, cathMat, [66, 58, -158], [6.2, 13, 6.2]);
    addM(root, UNIT_CYL, goldMat, [66, 67.5, -158], [1.3, 5.2, 1.3]);
    addHalo(root, 0xffdc70, [66, 69, -158], 13.0, 0.88);

  } else if (portId === 'lehavre') {
    // LE HAVRE (PORT 2000, NORMANDIE): White Chalk Cliffs of Cap de la Hève + Perret Concrete UNESCO City + Église Saint-Joseph 107m Lantern Tower!
    const ter = createCoastalTerrain('chalk', 62, 2.6); ter.position.set(-20, 0, -176); root.add(ter);
    // Auguste Perret UNESCO modernist concrete blocks along waterfront
    for (let i = -3; i <= 2; i++) {
      const h = 16 + ((Math.abs(i * 5) + 3) % 10);
      addM(root, UNIT_BOX, concreteLightMat, [i * 28 - 10, 3.0 + h * 0.5, -86], [22, h, 14]);
      addM(root, UNIT_BOX, skyMatBlue, [i * 28 - 10, 3.0 + h * 0.5, -78.8], [19, h * 0.72, 0.4]);
    }
    // Iconic Église Saint-Joseph du Havre (107m Octagonal Concrete Lantern Spire!)
    const stJo = new THREE.Group(); stJo.position.set(-34, 3.0, -108);
    addM(stJo, UNIT_BOX, concreteLightMat, [0, 8, 0], [22, 16, 22]);
    const oct1 = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.6, 36, 8), concreteLightMat);
    oct1.position.y = 34; stJo.add(oct1);
    const oct2 = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 6.2, 28, 8), skyMatTeal);
    oct2.position.y = 66; stJo.add(oct2);
    addHalo(stJo, 0xffe4a0, [0, 74, 0], 12.0, 0.85);
    root.add(stJo);
    // Offshore wind turbines along Normandy seawall!
    addWindTurbine(root, whiteMat, rotors, -64, 3.5, -18);
    addWindTurbine(root, whiteMat, rotors, -64, 3.5,  14);

  } else if (portId === 'brest') {
    // BREST (BRETAGNE): Granite Cliffs + Medieval Château de Brest Fortress + Breton Slate Waterfront!
    const ter = createCoastalTerrain('granite', 56, 3.8); ter.position.set(0, 0, -180); root.add(ter);
    // Medieval Stone Château de Brest overlooking the Penfeld & harbor!
    const fort = new THREE.Group(); fort.position.set(-38, 12, -98);
    addM(fort, UNIT_BOX, concreteLightMat, [0, 8, 0], [42, 16, 20]);
    for (const tx of [-20, -6, 8, 20]) {
      addM(fort, UNIT_CYL, concreteLightMat, [tx, 12, 9], [4.2, 22, 4.2]);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(4.6, 5.5, 12), slateRoofMat);
      cap.position.set(tx, 25.5, 9); fort.add(cap);
    }
    root.add(fort);
    // Breton slate-roofed waterfront buildings
    for (const wx of [14, 46, 76]) {
      addM(root, UNIT_BOX, haussMat, [wx, 10, -84], [26, 14, 14]);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(18, 6, 4), slateRoofMat);
      rf.position.set(wx, 20, -84); rf.rotation.y = Math.PI * 0.25; root.add(rf);
    }

  } else if (portId === 'santos') {
    // SANTOS / SÃO PAULO (BRÉSIL): Lush Serra do Mar Rainforest Mountains + Golden Gonzaga Beach + White Brazilian Beachfront Towers + Palms!
    const ter = createCoastalTerrain('tropical', 82, 4.2); ter.position.set(0, 0, -178); root.add(ter);
    // Golden sandy beach strip & palm promenade along waterfront!
    addM(root, UNIT_BOX, sandMat, [-30, 2.2, -72], [170, 2.2, 24]);
    for (let px = -98; px <= 46; px += 12) addPalmTree(root, trunkMat, frondMat, px, 3.2, -66, 1.15);
    // Iconic White Curved Brazilian Beachfront High-Rises (Orla de Santos!)
    for (let i = 0; i < 6; i++) {
      const bx = -92 + i * 24;
      const bh = 26 + ((i * 7 + 3) % 18);
      addM(root, UNIT_BOX, whiteMat, [bx, 3.0 + bh * 0.5, -96], [16, bh, 14]);
      addM(root, UNIT_BOX, skyMatTeal, [bx, 3.0 + bh * 0.5, -88.8], [13.5, bh * 0.85, 0.4]);
    }

  } else if (portId === 'rotterdam') {
    // ROTTERDAM EUROPORT: Iconic White Asymmetric Erasmus Bridge (The Swan!) + Spinning Wind Turbines + Sleek Maasvlakte Skyline!
    addM(root, UNIT_BOX, wareMat, [-24, 8.5, -78], [38, 10, 16]);
    // Iconic Erasmus Bridge asymmetric angled white pylon!
    const erasmus = new THREE.Group(); erasmus.position.set(16, 3.0, -124);
    addM(erasmus, UNIT_BOX, ironMat, [0, 18, 0], [180, 2.2, 6.5]);
    addBeamStrut(erasmus, whiteMat, [-34, 0, 0], [-14, 72, 0], 2.2);
    addBeamStrut(erasmus, whiteMat, [-14, 72, 0], [-24, 78, 0], 1.8);
    for (let s = 1; s <= 7; s++) {
      addBeamStrut(erasmus, whiteMat, [-14, 70, 0], [-14 + s * 14, 19, 0], 0.14);
    }
    root.add(erasmus);
    for (const [tx, th] of [[-58, 54], [-34, 68], [58, 52], [84, 44]]) {
      addM(root, UNIT_BOX, skyMatTeal, [tx, th * 0.5, -138], [14, th, 14]);
    }
    // 3 Spinning Offshore North Sea Wind Turbines along East Breakwater!
    for (const wz of [-28, 0, 28]) addWindTurbine(root, whiteMat, rotors, 48, 3.5, wz);

  } else if (portId === 'hamburg') {
    // HAMBOURG (ELBE): Iconic Elbphilharmonie (Glass Wave Concert Hall atop Red-Brick Speicherstadt!) + Hanseatic Brick Warehouses!
    // Historic Red-Brick Speicherstadt Harbor Warehouses
    for (const wx of [-74, -36, 4]) {
      addM(root, UNIT_BOX, brickMat, [wx, 11.0, -82], [32, 16, 15]);
      addM(root, UNIT_BOX, copperMat, [wx, 20.0, -82], [31, 2.2, 14]);
    }
    // Iconic Elbphilharmonie (Red brick plinth + glowing crystalline curved glass wave crown!)
    const elphi = new THREE.Group(); elphi.position.set(-22, 3.0, -108);
    addM(elphi, UNIT_BOX, brickMat, [0, 12, 0], [36, 24, 24]);
    addM(elphi, UNIT_BOX, skyMatTeal, [0, 34, 0], [35, 22, 23]);
    // Swooping wave roof peaks
    addM(elphi, UNIT_BOX, whiteMat, [-11, 47, 0], [14, 5, 23], [0, 0, 0.24]);
    addM(elphi, UNIT_BOX, whiteMat, [ 11, 48, 0], [14, 6, 23], [0, 0, -0.26]);
    addHalo(elphi, 0x90e4ff, [0, 46, 0], 14.0, 0.78);
    root.add(elphi);

  } else if (portId === 'barcelona') {
    // BARCELONE: Iconic Silver Sail W Hotel on Breakwater + Montjuïc Hill + Sagrada Família Spires!
    const ter = createCoastalTerrain('med', 58, 5.1); ter.position.set(-30, 0, -180); root.add(ter);
    for (let px = -80; px <= 30; px += 14) addPalmTree(root, trunkMat, frondMat, px, 3.0, -68, 1.0);
    for (const wx of [-68, -32, 4]) {
      addM(root, UNIT_BOX, haussMat, [wx, 11, -84], [30, 16, 15]);
      addM(root, UNIT_BOX, terracottaMat, [wx, 20, -84], [29, 2, 14]);
    }
    // Iconic Sail-Shaped W Barcelona Hotel right at the harbor entrance!
    const wHotel = new THREE.Group(); wHotel.position.set(-54, 3.5, -18);
    addM(wHotel, UNIT_BOX, skyMatTeal, [0, 24, 0], [7, 48, 26], [0, 0.15, 0]);
    addM(wHotel, UNIT_BOX, whiteMat, [0, 49, 0], [7.5, 2.5, 18], [0, 0.15, 0]);
    root.add(wHotel);
    // Sagrada Família iconic sandstone spires in background!
    for (const sx of [16, 22, 28, 34]) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(2.6, 52, 8), sandstoneMat);
      sp.position.set(sx, 36, -142); root.add(sp);
    }

  } else if (portId === 'genoa') {
    // GÊNES (PORTO ANTICO): Steep Pastel Ligurian Hillside + Tall Historic Lanterna di Genova!
    const ter = createCoastalTerrain('med', 72, 6.2); ter.position.set(0, 0, -176); root.add(ter);
    const ligColors = [0xe8a87c, 0xe8c47c, 0xd97d68, 0xf0e4d0];
    for (let tier = 0; tier < 3; tier++) {
      for (let i = 0; i < 8; i++) {
        const m = new THREE.MeshStandardMaterial({ color: ligColors[(i + tier) % 4], roughness: 0.72 });
        addM(root, UNIT_BOX, m, [-84 + i * 24, 10 + tier * 11, -86 - tier * 18], [18, 13, 12]);
        addM(root, UNIT_BOX, terracottaMat, [-84 + i * 24, 17 + tier * 11, -86 - tier * 18], [18.5, 1.8, 12.5]);
      }
    }
    // Historic Lanterna di Genova (Two-tier square medieval stone tower!)
    addM(root, UNIT_BOX, sandstoneMat, [-68, 22, -62], [8.5, 38, 8.5]);
    addM(root, UNIT_BOX, sandstoneMat, [-68, 48, -62], [6.0, 22, 6.0]);
    addHalo(root, 0xffe088, [-68, 61, -62], 12.0, 0.9);

  } else if (portId === 'piraeus') {
    // LE PIRÉE / ATHÈNES: White Aegean Waterfront + Acropolis & Colonnaded Parthenon on Limestone Rock!
    const ter = createCoastalTerrain('limestone', 68, 7.1); ter.position.set(0, 0, -182); root.add(ter);
    for (const wx of [-80, -48, -16, 16]) addM(root, UNIT_BOX, casbahMat, [wx, 10.5, -84], [26, 15, 14]);
    // Iconic Acropolis Plateau & Parthenon Temple glowing on the summit!
    const acrop = new THREE.Group(); acrop.position.set(-14, 46, -148);
    addM(acrop, UNIT_BOX, sandstoneMat, [0, 0, 0], [42, 4, 24]);
    for (let cx = -16; cx <= 16; cx += 4) {
      addM(acrop, UNIT_CYL, whiteMat, [cx, 7.5, 8], [0.75, 11, 0.75]);
      addM(acrop, UNIT_CYL, whiteMat, [cx, 7.5, -8], [0.75, 11, 0.75]);
    }
    addM(acrop, UNIT_BOX, whiteMat, [0, 14.0, 0], [36, 2.4, 18]);
    addHalo(acrop, 0xffe29c, [0, 15, 0], 16.0, 0.8);
    root.add(acrop);

  } else if (portId === 'tangier' || portId === 'gibraltar') {
    // TANGER-MED & GIBRALTAR: Dramatic Steep Rock Monolith + Rif Mountains + White Moroccan Waterfront!
    const ter = createCoastalTerrain('limestone', 86, portId === 'gibraltar' ? 8.0 : 8.9);
    ter.position.set(0, 0, -178); root.add(ter);
    for (const wx of [-62, -26, 10, 46]) addM(root, UNIT_BOX, haussMat, [wx, 11, -84], [30, 16, 14]);
    if (portId === 'gibraltar') {
      const monolith = new THREE.Mesh(new THREE.ConeGeometry(72, 92, 6), new THREE.MeshStandardMaterial({ color: 0x9b9282, roughness: 0.9, flatShading: true }));
      monolith.scale.set(1.35, 1.0, 0.7); monolith.position.set(38, 42, -158); root.add(monolith);
    } else {
      addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, -46, 3.6, -42, 0);
      addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, 14, 3.6, -58, -Math.PI * 0.5);
    }

  } else if (portId === 'suez' || portId === 'jeddah' || portId === 'dubai') {
    // MIDDLE EAST & RED SEA: Golden Desert Sand Dunes + Iconic Landmarks per City!
    const ter = createCoastalTerrain('desert', 54, portId === 'dubai' ? 9.1 : 9.8);
    ter.position.set(0, 0, -182); root.add(ter);
    for (let px = -76; px <= 76; px += 18) addPalmTree(root, trunkMat, frondMat, px, 3.0, -70, 1.0);

    if (portId === 'dubai') {
      // Burj Khalifa Stepped Mega-Spire + Burj Al Arab Sail!
      addM(root, UNIT_CYL, skyMatTeal, [-22, 32, -138], [13, 64, 13]);
      addM(root, UNIT_CYL, skyMatTeal, [-22, 74, -138], [8, 44, 8]);
      addM(root, UNIT_CYL, whiteMat,   [-22, 108, -138], [2.6, 36, 2.6]);
      addHalo(root, 0x96e4ff, [-22, 126, -138], 16.0, 0.9);
      // Burj Al Arab curved white sail on horizon!
      addM(root, UNIT_BOX, whiteMat, [-78, 24, -124], [6, 46, 22], [0, 0.4, 0.14]);
      for (const tx of [-52, 8, 34]) addM(root, UNIT_BOX, skyMatBlue, [tx, 30, -134], [14, 58, 14]);
    } else if (portId === 'suez') {
      // Iconic Al Salam Cable-Stayed Suez Canal Bridge spanning behind the port!
      addSuspensionBridge(root, whiteMat, ironMat, 0, 3.0, -122, 230, 62, 0);
      for (const wx of [-48, 0, 48]) addM(root, UNIT_BOX, casbahMat, [wx, 10, -84], [32, 14, 14]);
    } else {
      // Jeddah Corniche Spire + King Fahd Towering Fountain + Arabian Arches!
      for (const wx of [-64, -28, 8]) addM(root, UNIT_BOX, haussMat, [wx, 11, -84], [30, 16, 14]);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(8.5, 96, 4), skyMatTeal);
      spire.position.set(-40, 51, -136); root.add(spire);
      // King Fahd Fountain white water plume!
      addM(root, UNIT_CYL, whiteMat, [-82, 24, -92], [1.4, 48, 1.4], [0, 0, 0], false);
      addHalo(root, 0xbceeff, [-82, 48, -92], 14.0, 0.78);
    }

  } else if (portId === 'dakar' || portId === 'abidjan') {
    // WEST AFRICA: Dakar Ochre Volcanic Hills & Renaissance Monument OR Abidjan Tropical Lagoon Plateau!
    const ter = createCoastalTerrain(portId === 'dakar' ? 'ochre' : 'tropical', 62, 10.4);
    ter.position.set(0, 0, -178); root.add(ter);
    for (let px = -86; px <= 46; px += 14) addPalmTree(root, trunkMat, frondMat, px, 3.0, -68, 1.15);
    if (portId === 'dakar') {
      for (const wx of [-74, -38, -2]) addM(root, UNIT_BOX, sandstoneMat, [wx, 10, -84], [28, 14, 14]);
      // African Renaissance Monument bronze-gold spire atop Les Mamelles hill!
      const mon = new THREE.Group(); mon.position.set(-34, 46, -152);
      addM(mon, UNIT_CYL, sandstoneMat, [0, 0, 0], [10, 6, 10]);
      const statue = new THREE.Mesh(new THREE.ConeGeometry(5.5, 34, 6), goldMat);
      statue.position.y = 19; mon.add(statue);
      addHalo(mon, 0xffd670, [0, 35, 0], 11.0, 0.85);
      root.add(mon);
    } else {
      // Abidjan Plateau modern towers overlooking the palm-fringed Ébrié Lagoon!
      for (const [tx, th] of [[-62, 44], [-36, 58], [-8, 48], [22, 62], [50, 40]]) {
        addM(root, UNIT_BOX, skyMatTeal, [tx, th * 0.5, -124], [14, th, 14]);
      }
    }

  } else if (portId === 'capetown') {
    // CAPE TOWN: Dramatic Flat-Topped Table Mountain + V&A Waterfront!
    for (const wx of [-64, -26, 12]) addM(root, UNIT_BOX, haussMat, [wx, 11, -84], [30, 16, 14]);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(86, 122, 62, 7), new THREE.MeshStandardMaterial({ color: 0x7b756a, roughness: 0.92, flatShading: true }));
    table.position.set(-12, 28, -172); root.add(table);
    const lionsHead = new THREE.Mesh(new THREE.ConeGeometry(38, 52, 7), new THREE.MeshStandardMaterial({ color: 0x626b4c, roughness: 0.9, flatShading: true }));
    lionsHead.position.set(-112, 24, -155); root.add(lionsHead);

  } else if (portId === 'mumbai') {
    // MUMBAI: Sandstone Gateway of India Triumphal Arch + Taj Mahal Palace Red Dome + Palms!
    const ter = createCoastalTerrain('tropical', 52, 11.2); ter.position.set(0, 0, -184); root.add(ter);
    for (let px = -80; px <= 40; px += 14) addPalmTree(root, trunkMat, frondMat, px, 3.0, -68, 1.1);
    // Gateway of India Monument right on waterfront!
    const gw = new THREE.Group(); gw.position.set(-22, 3.0, -82);
    addM(gw, UNIT_BOX, sandstoneMat, [-9, 10, 0], [7, 20, 9]);
    addM(gw, UNIT_BOX, sandstoneMat, [ 9, 10, 0], [7, 20, 9]);
    addM(gw, UNIT_BOX, sandstoneMat, [ 0, 18, 0], [26, 7, 9]);
    for (const sx of [-11, 11]) addM(gw, UNIT_SPH, sandstoneMat, [sx, 23, 0], [2.4, 3.0, 2.4]);
    root.add(gw);
    // Taj Palace hotel & red central dome
    addM(root, UNIT_BOX, sandstoneMat, [-68, 14, -98], [42, 22, 18]);
    const tDome = new THREE.Mesh(new THREE.SphereGeometry(9, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), terracottaMat);
    tDome.position.set(-68, 25, -98); root.add(tDome);

  } else if (portId === 'singapore') {
    // SINGAPORE: Marina Bay Sands 3-Tower SkyPark + Glowing Supertrees + Palms!
    for (let px = -76; px <= 40; px += 16) addPalmTree(root, trunkMat, frondMat, px, 3.0, -70, 1.05);
    for (const tx of [-44, -20, 4]) addM(root, UNIT_BOX, skyMatTeal, [tx, 34, -124], [11, 64, 13]);
    addM(root, UNIT_BOX, whiteMat, [-20, 67, -124], [78, 4.4, 17]);
    addHalo(root, 0xffd27a, [-20, 70, -124], 16.0, 0.8);
    // Glowing Purple-Cyan Gardens by the Bay Supertrees!
    const treeMat = new THREE.MeshStandardMaterial({ color: 0x8b46d4, emissive: 0x6b28b8, emissiveIntensity: 0.9, roughness: 0.4 });
    for (const sx of [-82, -68, -56]) {
      addM(root, UNIT_CYL, treeMat, [sx, 14, -92], [1.4, 24, 1.4]);
      addM(root, UNIT_CYL, treeMat, [sx, 26, -92], [6.5, 1.4, 6.5]);
      addHalo(root, 0xc070ff, [sx, 27, -92], 8.0, 0.72);
    }

  } else if (portId === 'shanghai') {
    // SHANGHAI: Iconic Oriental Pearl TV Tower (Stacked Pink-Silver Spheres!) + Pudong Super-Skyscrapers!
    const pearl = new THREE.Group(); pearl.position.set(16, 3.0, -128);
    const pinkMat = new THREE.MeshPhysicalMaterial({ color: 0xd9487a, emissive: 0x99204e, emissiveIntensity: 0.6, roughness: 0.25, clearcoat: 0.8 });
    addM(pearl, UNIT_CYL, whiteMat, [0, 44, 0], [2.2, 88, 2.2]);
    addM(pearl, UNIT_SPH, pinkMat, [0, 26, 0], [9.5, 9.5, 9.5]);
    addM(pearl, UNIT_SPH, pinkMat, [0, 62, 0], [7.2, 7.2, 7.2]);
    addM(pearl, UNIT_SPH, pinkMat, [0, 82, 0], [3.5, 3.5, 3.5]);
    addHalo(pearl, 0xff70b0, [0, 62, 0], 16.0, 0.82);
    root.add(pearl);
    for (const [tx, th] of [[-56, 62], [-28, 86], [52, 98], [82, 68]]) {
      addM(root, UNIT_BOX, skyMatBlue, [tx, th * 0.5, -138], [15, th, 15]);
    }

  } else if (portId === 'hongkong') {
    // HONG KONG: Dramatic Steep Emerald Victoria Peak directly behind Sleek Glass Skyline!
    const ter = createCoastalTerrain('tropical', 96, 12.1); ter.position.set(0, 0, -172); root.add(ter);
    for (const [tx, th] of [[-78, 58], [-54, 78], [-28, 92], [0, 68], [28, 84], [54, 62], [78, 50]]) {
      addM(root, UNIT_BOX, tx % 2 === 0 ? skyMatTeal : skyMatBlue, [tx, th * 0.5, -118], [14, th, 14]);
      addHalo(root, 0x70d4ff, [tx, th + 2, -118], 7.0, 0.72);
    }

  } else if (portId === 'tokyo') {
    // TOKYO BAY: Iconic Snow-Capped Mount Fuji + Red-and-White Tokyo Tower + Rainbow Bridge!
    const fuji = new THREE.Mesh(new THREE.ConeGeometry(95, 78, 24), new THREE.MeshStandardMaterial({ color: 0x3f4e60, roughness: 0.9 }));
    fuji.position.set(-48, 36, -210); root.add(fuji);
    const snowCap = new THREE.Mesh(new THREE.ConeGeometry(34, 28, 24), whiteMat);
    snowCap.position.set(-48, 62, -210); root.add(snowCap);
    // Red-and-white Tokyo Tower spire!
    const tt = new THREE.Mesh(new THREE.ConeGeometry(9.5, 74, 4), new THREE.MeshStandardMaterial({ color: 0xd9382c, roughness: 0.45 }));
    tt.position.set(22, 40, -136); root.add(tt);
    addHalo(root, 0xff8050, [22, 77, -136], 11.0, 0.85);
    addSuspensionBridge(root, whiteMat, ironMat, -18, 3.0, -114, 190, 48, 0);

  } else if (portId === 'sydney') {
    // SYDNEY: Iconic White Opera House Shells + Giant Steel Arch Harbour Bridge + CBD!
    for (const wx of [-55, -20, 15]) addM(root, UNIT_BOX, skyMatBlue, [wx, 28 + Math.abs(wx) * 0.25, -130], [16, 52 + Math.abs(wx) * 0.4, 16]);
    for (let i = 0; i < 4; i++) {
      const sail = new THREE.Mesh(new THREE.ConeGeometry(12 - i * 1.4, 24 - i * 2.4, 4), whiteMat);
      sail.position.set(48 + i * 11, 13, -104); sail.rotation.z = -0.22; root.add(sail);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(66, 2.8, 10, 32, Math.PI), ironMat);
    arch.position.set(-18, 4, -142); root.add(arch);

  } else if (portId === 'newyork') {
    // NEW YORK: Copper-Green Statue of Liberty + One World Trade Center & Empire State Spires!
    const lib = new THREE.Group(); lib.position.set(66, 3.0, -82);
    addM(lib, UNIT_BOX, concreteLightMat, [0, 8, 0], [10, 16, 10]);
    addM(lib, UNIT_CYL, copperMat, [0, 24, 0], [2.8, 18, 2.8]);
    addM(lib, UNIT_CYL, copperMat, [2.2, 34, 0], [0.65, 8, 0.65], [0, 0, -0.2]);
    addHalo(lib, 0xffd260, [3.2, 38.5, 0], 9.0, 0.92);
    root.add(lib);
    for (const [tx, th] of [[-76, 68], [-50, 88], [-24, 62], [4, 104], [32, 76], [62, 64]]) {
      addM(root, UNIT_BOX, skyMatBlue, [tx, th * 0.5, -134], [15, th, 15]);
      addM(root, UNIT_CYL, whiteMat, [tx, th + 8, -134], [0.45, 16, 0.45]);
      addHalo(root, 0xffd890, [tx, th + 16, -134], 6.5, 0.8);
    }

  } else if (portId === 'miami') {
    // MIAMI: Golden Palm-Lined Beach + Pastel Art Deco Pink/Turquoise/White Miami Beach Skyline!
    addM(root, UNIT_BOX, sandMat, [-28, 2.2, -72], [175, 2.2, 24]);
    for (let px = -92; px <= 38; px += 12) addPalmTree(root, trunkMat, frondMat, px, 3.2, -66, 1.15);
    const decoCols = [0xf7b7c6, 0x9ce2e8, 0xf8f4ee, 0xf9d8a6];
    for (let i = 0; i < 7; i++) {
      const m = new THREE.MeshStandardMaterial({ color: decoCols[i % 4], roughness: 0.42 });
      const bh = 28 + ((i * 11) % 28);
      addM(root, UNIT_BOX, m, [-88 + i * 22, 3.0 + bh * 0.5, -104], [15, bh, 14]);
      addM(root, UNIT_BOX, skyMatTeal, [-88 + i * 22, 3.0 + bh * 0.5, -96.8], [12, bh * 0.82, 0.4]);
    }

  } else if (portId === 'panama') {
    // PANAMA (BALBOA): Lush Tropical Jungle Hills + Bridge of the Americas Silver Arch + Canal Lock Gates!
    const ter = createCoastalTerrain('tropical', 74, 13.5); ter.position.set(0, 0, -180); root.add(ter);
    for (let px = -80; px <= 80; px += 18) addPalmTree(root, trunkMat, frondMat, px, 3.0, -70, 1.15);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(74, 2.8, 10, 32, Math.PI), whiteMat);
    arch.position.set(0, 6, -124); root.add(arch);
    addM(root, UNIT_BOX, ironMat, [0, 32, -124], [190, 2.2, 6.5]);

  } else {
    // LOS ANGELES (SAN PEDRO): Iconic Emerald-Green Vincent Thomas Suspension Bridge + Golden California Hills & Palms!
    const ter = createCoastalTerrain('california', 64, 14.2); ter.position.set(0, 0, -180); root.add(ter);
    for (let px = -86; px <= 40; px += 14) addPalmTree(root, trunkMat, frondMat, px, 3.0, -68, 1.15);
    const greenBridgeMat = new THREE.MeshStandardMaterial({ color: 0x26825c, roughness: 0.45, metalness: 0.4 });
    addSuspensionBridge(root, greenBridgeMat, ironMat, -12, 3.0, -120, 210, 56, 0);
  }

  root.userData = {
    quayLights,
    rotors,
    updateLighting(mode) {
      const em = mode === 2 ? 1.30 : mode === 0 ? 0.55 : 0.06;
      wareMat.emissiveIntensity = 0.85 * em;
      haussMat.emissiveIntensity = 0.72 * em;
      casbahMat.emissiveIntensity = 0.65 * em;
      minaretMat.emissiveIntensity = 0.88 * em;
      skyMatBlue.emissiveIntensity = 0.75 * em;
      skyMatTeal.emissiveIntensity = 0.75 * em;
      if (aiShip && aiShip.userData && aiShip.userData.updateLighting) {
        aiShip.userData.updateLighting(mode);
      }
      root.traverse((obj) => {
        if (obj.isSprite && obj.userData.isLightHalo) {
          obj.material.opacity = obj.userData.baseOpacity * (mode === 1 ? 0.20 : mode === 2 ? 1.05 : 0.68);
        }
      });
    },
  };

  return root;
}
