// ============================================================================
// CAP NOIR AAA — Architectural World Harbors, Iconic Landmarks & 3D Berth Guide
// Authentic Alger la Blanche (Front de Mer arcades, terraced Casbah, Makam
// Echahid 3-arch monument, carved Mashrabiya Djamaa El Djazaïr), Marseille
// (La Major, MuCEM, CMA CGM Tower, Notre-Dame de la Garde), Sydney, NY, Dubai,
// Singapore, Cape Town + Glowing 3D Green Docking Zone & Channel Chevrons!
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
} from './textures3d.js';
import { createShip3D } from './shipbuilder3d.js';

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
// 1. SHIP-TO-SHORE (STS) PORT CONTAINER GANTRY CRANE (High Detail!)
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

  // Sweeping Volumetric Lighthouse Beam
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
// Tells the player CLEARLY where to steer and where to park their vessel!
// ============================================================================
export function createDockingGuide3D(harbor, shipClass) {
  const root = new THREE.Group();

  const zoneW = Math.max(8.5, shipClass.beam + 4.8);
  const zoneL = Math.max(18.0, shipClass.length + 9.0);
  const bx = harbor.berthX;
  const bz = harbor.berthZ;

  // --- A) GLOWING HOLOGRAPHIC GREEN DOCKING BOX AT THE QUAY BERTH ---
  const zoneGroup = new THREE.Group();
  zoneGroup.position.set(bx, 0.35, bz);
  root.add(zoneGroup);

  const colorUniform = { value: new THREE.Color(0x16f58c) };
  const timeUniform = { value: 0 };

  // 1) Glowing Translucent Vertical Energy Curtain around the Docking Box!
  const curtainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: colorUniform, uTime: timeUniform },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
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
        float a = (bottomEdge + fadeUp + scan) * pulse;
        gl_FragColor = vec4(uColor * 1.2, a);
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

  // 2) Crisp Bright Floating Neon Perimeter Rails + 4 Tall Corner Beacon Pillars!
  const frameMat = new THREE.MeshBasicMaterial({ color: 0x26ff9a, transparent: true, opacity: 0.92 });
  const barThick = 0.34;
  addM(zoneGroup, UNIT_BOX, frameMat, [0, 0.15, -hl], [zoneW, barThick, barThick], [0, 0, 0], false);
  addM(zoneGroup, UNIT_BOX, frameMat, [0, 0.15,  hl], [zoneW, barThick, barThick], [0, 0, 0], false);
  addM(zoneGroup, UNIT_BOX, frameMat, [-hw, 0.15, 0], [barThick, barThick, zoneL], [0, 0, 0], false);
  addM(zoneGroup, UNIT_BOX, frameMat, [ hw, 0.15, 0], [barThick, barThick, zoneL], [0, 0, 0], false);

  // 4 Tall Vertical Corner Light Beams + Floating Emerald Target Beacon (Visible from 250m out!)
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0x26ff9a, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  for (const [cx, cz] of [[-hw, -hl], [hw, -hl], [-hw, hl], [hw, hl]]) {
    addM(zoneGroup, UNIT_CYL, pillarMat, [cx, 11.5, cz], [0.28, 23.0, 0.28], [0, 0, 0], false);
    addHalo(zoneGroup, 0x22ff90, [cx, 22.5, cz], 6.2, 0.95);
  }
  // Central Floating Rotating Emerald Diamond Marker above the Berth Box!
  const markerGeo = new THREE.OctahedronGeometry(2.2, 0);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0x2eff98, transparent: true, opacity: 0.9 });
  const berthMarker = new THREE.Mesh(markerGeo, markerMat);
  berthMarker.position.set(0, 17.5, 0);
  zoneGroup.add(berthMarker);
  addHalo(zoneGroup, 0x26ff9a, [0, 17.5, 0], 11.0, 0.9);

  // 3) Glowing Floating "ZONE D'AMARRAGE" Floor Pad with Scrolling Green Chevrons!
  const floorMat = new THREE.ShaderMaterial({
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
        // Animated chevrons pointing toward -Z (along the quay!)
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float chev = fract(vUv.y * 4.0 + xDist * 0.65 - uTime * 0.95);
        float chevMask = smoothstep(0.08, 0.18, chev) * smoothstep(0.42, 0.30, chev) * smoothstep(0.95, 0.72, xDist);
        float border = smoothstep(0.84, 0.98, max(xDist, abs(vUv.y - 0.5) * 2.0));
        float fill = 0.16 + chevMask * 0.56 + border * 0.62;
        gl_FragColor = vec4(uColor * 1.15, fill);
      }
    `,
  });
  const floorPad = new THREE.Mesh(new THREE.PlaneGeometry(zoneW - 0.4, zoneL - 0.4), floorMat);
  floorPad.rotation.x = -Math.PI * 0.5;
  floorPad.position.y = 0.45;
  zoneGroup.add(floorPad);

  // --- B) FLOATING APPROACH PATH CHEVRONS GUIDING PLAYER FROM CHANNEL INTO GREEN BERTH! ---
  const pathPoints = [
    new THREE.Vector3(0, 1.65, -24),
    new THREE.Vector3(0, 1.65, -52),
    new THREE.Vector3(0, 1.65, -80),
    new THREE.Vector3(-4, 1.65, -108),
    new THREE.Vector3(-16, 1.65, -130),
    new THREE.Vector3(bx + 2, 1.65, -146),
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
      color: 0x26ff9a,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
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

      // Dynamic Live Visual Color Feedback!
      let targetHex = 0x1ae898;
      if (telemetry && telemetry.ready) targetHex = 0x2aff6a;
      else if (telemetry && telemetry.nearZone) targetHex = 0xffb824;

      colorUniform.value.setHex(targetHex);
      frameMat.color.setHex(targetHex);
      pillarMat.color.setHex(targetHex);
      markerMat.color.setHex(targetHex);
      berthMarker.rotation.y = time * 1.8;
      berthMarker.position.y = 17.5 + Math.sin(time * 2.6) * 1.4;

      // Animate sequential flowing wave along approach path chevrons!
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
// ORGANIC CONTINUOUS COASTAL TERRAIN + CAPITAINERIE VTS TOWER + PORT TRUCKS!
// ============================================================================
function createCoastalTerrain(theme = 'med', maxH = 66) {
  const W = 540, D = 220;
  const geo = new THREE.PlaneGeometry(W, D, 60, 26);
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);

  const cRock = new THREE.Color(theme === 'med' ? 0x8f8574 : theme === 'limestone' ? 0x9c9486 : 0x454f5a);
  const cMid  = new THREE.Color(theme === 'med' ? 0x436038 : theme === 'limestone' ? 0x6f7359 : 0x304238);
  const cPeak = new THREE.Color(theme === 'med' ? 0x5c7246 : theme === 'limestone' ? 0xa99f8e : 0x515d68);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i); // -110 (far back) .. +110 (coastline edge)
    const backT = Math.max(0, Math.min(1, (105 - z) / 205)); // 0 near port, 1 inland peaks
    const edgeFade = Math.max(0, 1 - Math.pow(Math.abs(x) / (W * 0.52), 2.4));
    // Organic multi-octave mountain ridges (ZERO pyramid cones!)
    const ridge1 = 0.5 + 0.5 * Math.sin(x * 0.017 + z * 0.012);
    const ridge2 = 0.5 + 0.5 * Math.cos(x * 0.039 - z * 0.028 + 1.2);
    const ridge3 = 0.5 + 0.5 * Math.sin(x * 0.082 + z * 0.065);
    const h = Math.pow(backT, 1.35) * edgeFade * maxH * (0.48 + 0.34 * ridge1 + 0.14 * ridge2 + 0.06 * ridge3);
    pos.setY(i, h - 1.5);

    const hn = Math.min(1, h / Math.max(1, maxH * 0.85));
    if (hn < 0.32) tmp.copy(cRock).lerp(cMid, hn / 0.32);
    else tmp.copy(cMid).lerp(cPeak, (hn - 0.32) / 0.68);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function addCapitainerieTower(parent, whiteMat, ironMat, glassMat, glowRed, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  // Concrete architectural base & slender shaft
  addM(g, UNIT_BOX, whiteMat, [0, 3.0, 0], [6.4, 6.0, 6.4]);
  addM(g, UNIT_CYL, whiteMat, [0, 11.5, 0], [2.1, 12.0, 2.1]);
  // Cantilevered Panoramic VTS Radar Control Room!
  addM(g, UNIT_CYL, whiteMat, [0, 17.8, 0], [4.6, 1.4, 4.6]);
  addM(g, UNIT_CYL, glassMat, [0, 19.6, 0], [4.3, 2.2, 4.3]);
  addM(g, UNIT_CYL, whiteMat, [0, 21.1, 0], [5.1, 0.7, 5.1]);
  // VTS Harbor Radar Mast + Aviation Beacon!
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
// 5. ARCHITECTURAL WORLD HARBOR BUILDER (ALGER LA BLANCHE, MARSEILLE, ETC.!)
// ============================================================================
export function createHarbor3D(style = 'container', hx = 0, hz = -165) {
  const root = new THREE.Group();
  root.position.set(hx, 0, hz);

  const quayTex = getConcreteQuayTextures();
  const quayMat = new THREE.MeshStandardMaterial({
    map: quayTex.map, bumpMap: quayTex.bumpMap, bumpScale: 0.08, roughness: 0.82, metalness: 0.05,
  });
  const apronMat = new THREE.MeshStandardMaterial({
    map: getAsphaltPortTextures(), roughness: 0.88, metalness: 0.04,
  });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x171b21, roughness: 0.88, metalness: 0.05 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2b3542, roughness: 0.45, metalness: 0.72 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.55, metalness: 0.06 });
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb55336, roughness: 0.78, metalness: 0.05 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2c249, roughness: 0.25, metalness: 0.85 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e5038, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x2f7539, roughness: 0.75 });
  const riprapMat = new THREE.MeshStandardMaterial({ color: 0x69645c, roughness: 0.94, flatShading: true });

  // High-Res Procedural Architectural Materials!
  const haussTex = getHaussmannArcadeTextures();
  const haussMat = new THREE.MeshStandardMaterial({
    map: haussTex.map, bumpMap: haussTex.bumpMap, bumpScale: 0.05,
    emissive: new THREE.Color(0xffbe5c), emissiveMap: haussTex.emissiveMap, emissiveIntensity: 0.65,
    roughness: 0.62, metalness: 0.05,
  });
  const casbahTex = getCasbahTextures();
  const casbahMat = new THREE.MeshStandardMaterial({
    map: casbahTex.map,
    emissive: new THREE.Color(0xffbd59), emissiveMap: casbahTex.emissiveMap, emissiveIntensity: 0.6,
    roughness: 0.72, metalness: 0.04,
  });
  const minaretTex = getMinaretTextures();
  const minaretMat = new THREE.MeshStandardMaterial({
    map: minaretTex.map, bumpMap: minaretTex.bumpMap, bumpScale: 0.06,
    emissive: new THREE.Color(0x64f0c4), emissiveMap: minaretTex.emissiveMap, emissiveIntensity: 0.75,
    roughness: 0.45, metalness: 0.12,
  });
  const skyTexBlue = getSkyscraperTextures('#214a74');
  const skyMatBlue = new THREE.MeshPhysicalMaterial({
    map: skyTexBlue.map, emissive: new THREE.Color(0xffd896), emissiveMap: skyTexBlue.emissiveMap, emissiveIntensity: 0.65,
    roughness: 0.14, metalness: 0.35, clearcoat: 0.85,
  });
  const wareTex = getWarehouseTextures();
  const wareMat = new THREE.MeshStandardMaterial({
    map: wareTex.map, emissive: new THREE.Color(0xffbe58), emissiveMap: wareTex.emissiveMap,
    emissiveIntensity: 0.8, roughness: 0.62, metalness: 0.25,
  });
  const craneColor = style === 'marseille' ? 0x1e5694
    : style === 'alger' ? 0x1d8a56
    : style === 'singapore' || style === 'shanghai' ? 0xd94826
    : style === 'newyork' ? 0x2a6aa8
    : 0xd95f1e;
  const craneMat = new THREE.MeshStandardMaterial({ color: craneColor, roughness: 0.42, metalness: 0.35 });
  const glowRed = new THREE.MeshBasicMaterial({ color: 0xff2b24 });
  const glowGrn = new THREE.MeshBasicMaterial({ color: 0x22ff6a });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffe092 });

  // 1) Main Concrete Quay Basin Walls & Weathered Asphalt Terminal Aprons!
  addM(root, UNIT_BOX, quayMat, [-46, 1.4, -6], [16, 4.4, 98]);
  addM(root, UNIT_BOX, apronMat, [-96, 1.1, -18], [84, 3.8, 160]);
  addM(root, UNIT_BOX, quayMat, [0, 1.4, -58], [108, 4.4, 14]);
  addM(root, UNIT_BOX, apronMat, [0, 1.1, -112], [280, 3.8, 96]);
  addM(root, UNIT_BOX, quayMat, [44, 1.4, -6], [12, 4.4, 96]);
  addM(root, UNIT_BOX, quayMat, [-34, 1.4, 41], [24, 4.4, 8]);
  addM(root, UNIT_BOX, quayMat, [ 34, 1.4, 41], [24, 4.4, 8]);

  // Armored Stone Riprap Boulder Breakwater along East & South Seawalls!
  for (let rz = -42; rz <= 42; rz += 9.5) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 0), riprapMat);
    r.scale.set(1.3, 0.72, 1.25);
    r.position.set(52.0, 0.8, rz);
    r.rotation.set(rz * 0.2, rz * 0.4, 0);
    root.add(r);
  }

  // Harbor Master VTS Radar Control Tower ("Capitainerie") overlooking Harbor Entrance!
  addCapitainerieTower(root, whiteMat, ironMat, skyMatBlue, glowRed, 43.5, 3.5, 31.0);

  // 2) Berth Details along West Main Quay (x = -38): Yokohama Fenders, Bollards & Green Berth LEDs!
  for (let bz = -40; bz <= 30; bz += 8) {
    addM(root, UNIT_CYL, rubberMat, [-37.7, 1.3, bz], [0.55, 2.2, 0.55]);
    addM(root, UNIT_CYL, ironMat, [-39.2, 3.9, bz], [0.34, 0.72, 0.34]);
    addM(root, UNIT_CYL, ironMat, [-39.2, 4.28, bz], [0.44, 0.14, 0.44]);
  }
  for (const bz of [-30, 18]) {
    addM(root, UNIT_CYL, ironMat, [-38.5, 4.8, bz], [0.22, 2.4, 0.22]);
    addM(root, UNIT_SPH, glowGrn, [-38.5, 6.2, bz], [0.42, 0.42, 0.42], [0, 0, 0], false);
    addHalo(root, 0x22ff78, [-38.5, 6.2, bz], 5.2, 0.92);
  }

  // Harbor Entrance Pierhead Beacons (Red Port SW, Green Starboard SE!)
  addM(root, UNIT_CYL, whiteMat, [-22.5, 5.2, 41], [1.2, 4.0, 1.2]);
  addM(root, UNIT_SPH, glowRed, [-22.5, 7.6, 41], [0.52, 0.52, 0.52], [0, 0, 0], false);
  addHalo(root, 0xff2824, [-22.5, 7.6, 41], 6.0, 0.95);
  addM(root, UNIT_CYL, whiteMat, [22.5, 5.2, 41], [1.2, 4.0, 1.2]);
  addM(root, UNIT_SPH, glowGrn, [22.5, 7.6, 41], [0.52, 0.52, 0.52], [0, 0, 0], false);
  addHalo(root, 0x22ff70, [22.5, 7.6, 41], 6.0, 0.95);

  // 3) High-Detail STS Gantry Cranes on West Quay!
  addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, -46, 3.6, -24, 0);
  addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, -46, 3.6,  10, 0);

  // 4) Corrugated Shipping Container Stacks + Parked Semi-Trucks on West Terminal!
  const cCount = getContainerLineCount();
  const cMats = [];
  for (let i = 0; i < cCount; i++) {
    const ct = getContainerTextures(i);
    cMats.push(new THREE.MeshStandardMaterial({ map: ct.map, bumpMap: ct.bumpMap, bumpScale: 0.04, roughness: 0.55, metalness: 0.2 }));
  }
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const tiers = 1 + ((row * 3 + col * 2) % 3);
      for (let t = 0; t < tiers; t++) {
        addM(root, UNIT_BOX, cMats[(row * 5 + col + t) % cCount], [-64 - row * 4.2, 4.9 + t * 2.6, -34 + col * 13.5], [3.0, 2.5, 11.2]);
      }
    }
  }
  // Parked Container Semi-Trucks along West Quay Apron!
  addPortTruck(root, whiteMat, cMats[0], ironMat, -54.5, 3.2, -14, 0);
  addPortTruck(root, craneMat, cMats[2], ironMat, -54.5, 3.2,  16, Math.PI);

  // REAL MOORED AI TRAFFIC VESSEL berthed across the harbor at North Quay (Makes the port feel ALIVE!)
  const aiVesselClass = (window.CAP_DATA && window.CAP_DATA.getShipClass)
    ? window.CAP_DATA.getShipClass(style === 'oil' ? 'chem' : 'coaster')
    : { id: 'coaster', length: 16.5, beam: 4.8, name: 'MED TRADER' };
  const aiShip = createShip3D(aiVesselClass, '#1d4f7a', style === 'alger' ? 'TASSILI CARGO' : 'MED TRADER');
  aiShip.position.set(12, 0.0, -45.5);
  aiShip.rotation.y = Math.PI * 0.5;
  root.add(aiShip);

  // Tall Terminal Halogen Floodlight Masts
  const quayLights = [];
  for (const [lx, lz] of [[-41, -44], [-41, 28], [-25, -55], [25, -55], [43, -20], [43, 18]]) {
    addM(root, UNIT_CYL, ironMat, [lx, 11.5, lz], [0.22, 16.5, 0.22]);
    addM(root, UNIT_BOX, glowWarm, [lx, 20.0, lz], [1.4, 0.45, 0.55], [0, 0, 0], false);
    addHalo(root, 0xffd888, [lx, 20.0, lz], 6.0, 0.78);
    quayLights.push({ x: hx + lx, z: hz + lz });
  }

  // 5) BESPOKE ARCHITECTURAL WORLD PORT WATERFRONTS & ORGANIC COASTAL TERRAIN!
  const limestoneHill = new THREE.MeshStandardMaterial({ color: 0x8e8678, roughness: 0.92, metalness: 0.03, flatShading: true });
  const darkHill = new THREE.MeshStandardMaterial({ color: 0x354250, roughness: 0.92, metalness: 0.04, flatShading: true });

  if (style === 'alger') {
    // =========================================================================
    // ALGER LA BLANCHE — AUTHENTIC WATERFRONT!
    // =========================================================================
    for (let px = -92; px <= 92; px += 14) {
      addPalmTree(root, trunkMat, frondMat, px, 3.0, -68, 1.05);
    }

    const frontBlocks = [
      { x: -78, z: -86, w: 34, h: 20, d: 16, rot: 0.14 },
      { x: -42, z: -82, w: 38, h: 22, d: 16, rot: 0.05 },
      { x:  -2, z: -80, w: 40, h: 23, d: 16, rot: 0.00 },
      { x:  38, z: -82, w: 36, h: 21, d: 16, rot: -0.06 },
      { x:  74, z: -87, w: 34, h: 19, d: 16, rot: -0.14 },
    ];
    for (const fb of frontBlocks) {
      const b = addM(root, UNIT_BOX, haussMat, [fb.x, 3.0 + fb.h * 0.5, fb.z], [fb.w, fb.h, fb.d], [0, fb.rot, 0]);
      addM(root, UNIT_BOX, whiteMat, [fb.x, 3.0 + fb.h + 0.6, fb.z], [fb.w + 1.0, 1.2, fb.d + 1.0], [0, fb.rot, 0]);
      addM(root, UNIT_BOX, terracottaMat, [fb.x, 3.0 + fb.h + 2.4, fb.z], [fb.w - 2.0, 2.4, fb.d - 2.0], [0, fb.rot, 0]);
      b.receiveShadow = true;
    }

    // Continuous Organic Sculpted Mediterranean Hills rising behind Algiers!
    const algerTerrain = createCoastalTerrain('med', 74);
    algerTerrain.position.set(0, 0, -182);
    root.add(algerTerrain);

    // DENSE TERRACED WHITE CASBAH D'ALGER AMPHITHEATER climbing the central-west hills!
    for (let tier = 0; tier < 4; tier++) {
      const count = 9 - tier;
      for (let i = 0; i < count; i++) {
        const cx = -96 + i * 19 + tier * 7 + ((i % 2) * 3);
        const cz = -104 - tier * 15;
        const cy = 15 + tier * 9.5 + ((i * 3) % 4);
        const cw = 13 + ((i * 5) % 6);
        const ch = 9 + ((i * 7) % 5);
        addM(root, UNIT_BOX, casbahMat, [cx, cy, cz], [cw, ch, 11]);
        // Sunlit white Casbah flat roof parapet
        addM(root, UNIT_BOX, whiteMat, [cx, cy + ch * 0.5 + 0.4, cz], [cw + 0.5, 0.8, 11.5]);
      }
    }

    // ICONIC MAKAM ECHAHID (MÉMORIAL DU MARTYR — 3 Sweeping Palm-Leaf Arches crowning the hill!)
    const makam = new THREE.Group();
    makam.position.set(-22, 56, -152);
    // Stone hilltop esplanade plinth
    addM(makam, UNIT_CYL, whiteMat, [0, -1.5, 0], [16, 4.0, 16]);
    const concreteWhite = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.48, metalness: 0.08 });
    for (let k = 0; k < 3; k++) {
      const ang = (k / 3) * Math.PI * 2 + 0.3;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ca * 13.0, 0.0, sa * 13.0),
        new THREE.Vector3(ca * 10.5, 14.0, sa * 10.5),
        new THREE.Vector3(ca * 4.8, 28.0, sa * 4.8),
        new THREE.Vector3(ca * 1.6, 38.0, sa * 1.6),
      ]);
      const archGeo = new THREE.TubeGeometry(curve, 18, 1.55, 8, false);
      const archMesh = new THREE.Mesh(archGeo, concreteWhite);
      archMesh.castShadow = true;
      makam.add(archMesh);
    }
    // Central Islamic Turret Crown atop Makam Echahid!
    addM(makam, UNIT_CYL, concreteWhite, [0, 39.5, 0], [3.2, 6.5, 3.2]);
    addM(makam, UNIT_SPH, goldMat, [0, 44.2, 0], [2.4, 3.2, 2.4]);
    addHalo(makam, 0xffe292, [0, 44.5, 0], 11.0, 0.82);
    root.add(makam);

    // AUTHENTIC DJAMAA EL DJAZAÏR (GRANDE MOSQUÉE D'ALGER) on the Eastern Bay!
    const mosq = new THREE.Group();
    mosq.position.set(106, 3.0, -112);
    // White marble prayer hall & surrounding colonnade courtyard
    addM(mosq, UNIT_BOX, whiteMat, [-24, 9.0, 0], [38, 18, 34]);
    // Grand Turquoise & Ivory Ribbed Prayer Dome + Golden Crescent Finial!
    const domeMat = new THREE.MeshPhysicalMaterial({ color: 0xf5f2eb, roughness: 0.25, metalness: 0.1, clearcoat: 0.6 });
    const grandDome = new THREE.Mesh(new THREE.SphereGeometry(14.5, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), domeMat);
    grandDome.position.set(-24, 17.5, 0);
    mosq.add(grandDome);
    addM(mosq, UNIT_CYL, goldMat, [-24, 34.5, 0], [0.55, 4.5, 0.55]);

    // Iconic Tall Carved Mashrabiya Square Minaret (265m landmark, proportioned realistically!)
    addM(mosq, UNIT_BOX, minaretMat, [12, 34, 0], [9.5, 68, 9.5]);
    // Stepped upper observation terrace + illuminated lantern gallery + gold dome!
    addM(mosq, UNIT_BOX, whiteMat, [12, 70, 0], [10.6, 2.4, 10.6]);
    addM(mosq, UNIT_BOX, minaretMat, [12, 76, 0], [7.4, 10.0, 7.4]);
    addM(mosq, UNIT_SPH, goldMat, [12, 83.2, 0], [2.6, 3.4, 2.6]);
    addHalo(mosq, 0x58ffd0, [12, 82.0, 0], 13.0, 0.85);
    root.add(mosq);

  } else if (style === 'marseille') {
    // =========================================================================
    // MARSEILLE — JOLIETTE, LA MAJOR, TOUR CMA CGM, MuCEM & NOTRE-DAME DE LA GARDE!
    // =========================================================================
    // Joliette & Les Docks Mediterranean Haussmannian Waterfront!
    for (const wx of [-74, -36, 4]) {
      addM(root, UNIT_BOX, haussMat, [wx, 12.5, -82], [34, 19, 16]);
      addM(root, UNIT_BOX, terracottaMat, [wx, 23.0, -82], [33, 2.2, 15]);
    }
    // Cathédrale La Major (Iconic Striped Neo-Byzantine Domes on Waterfront!)
    const cathMat = new THREE.MeshStandardMaterial({ map: getCathedralStripedTextures(), roughness: 0.65 });
    const maj = new THREE.Group();
    maj.position.set(42, 3.0, -86);
    addM(maj, UNIT_BOX, cathMat, [0, 10, 0], [24, 20, 18]);
    const mainD = new THREE.Mesh(new THREE.SphereGeometry(8.5, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), cathMat);
    mainD.position.set(0, 20, 0);
    maj.add(mainD);
    for (const sx of [-10, 10]) {
      addM(maj, UNIT_CYL, cathMat, [sx, 16, 6], [3.2, 24, 3.2]);
      const td = new THREE.Mesh(new THREE.SphereGeometry(3.3, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), cathMat);
      td.position.set(sx, 28, 6);
      maj.add(td);
    }
    root.add(maj);

    // Iconic Curved Glass Tour CMA CGM (Zaha Hadid!) on Joliette Skyline!
    addM(root, UNIT_BOX, skyMatBlue, [-62, 36, -112], [15, 66, 13], [0, 0.18, 0.04]);
    addHalo(root, 0x70c8ff, [-62, 70, -112], 10.0, 0.8);

    // Colline de la Garde + Calanques organic limestone terrain + Basilique Notre-Dame de la Garde!
    const marsTerrain = createCoastalTerrain('limestone', 62);
    marsTerrain.position.set(0, 0, -182);
    root.add(marsTerrain);
    addM(root, UNIT_BOX, cathMat, [66, 48, -158], [16, 8, 10]);
    addM(root, UNIT_BOX, cathMat, [66, 58, -158], [6.2, 13, 6.2]);
    addM(root, UNIT_CYL, goldMat, [66, 67.5, -158], [1.3, 5.2, 1.3]);
    addHalo(root, 0xffdc70, [66, 69, -158], 13.0, 0.88);

  } else if (style === 'sydney') {
    // SYDNEY: Opera House Shells + Steel Arch Harbour Bridge + CBD Glass Towers!
    for (const wx of [-55, -20, 15]) {
      addM(root, UNIT_BOX, skyMatBlue, [wx, 28 + Math.abs(wx) * 0.25, -130], [16, 52 + Math.abs(wx) * 0.4, 16]);
    }
    for (let i = 0; i < 4; i++) {
      const sail = new THREE.Mesh(new THREE.ConeGeometry(12 - i * 1.4, 24 - i * 2.4, 4), whiteMat);
      sail.position.set(48 + i * 11, 13, -104);
      sail.rotation.z = -0.22;
      root.add(sail);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(66, 2.8, 10, 32, Math.PI), ironMat);
    arch.position.set(-18, 4, -142);
    root.add(arch);

  } else if (style === 'singapore') {
    // SINGAPORE: Marina Bay Sands 3-Tower SkyPark + CBD Skyline + Palms!
    for (let px = -70; px <= 70; px += 18) addPalmTree(root, trunkMat, frondMat, px, 3.0, -70, 1.0);
    for (const tx of [-24, 0, 24]) addM(root, UNIT_BOX, skyMatBlue, [tx, 34, -124], [11, 64, 13]);
    addM(root, UNIT_BOX, whiteMat, [0, 67, -124], [78, 4.4, 17]);
    addHalo(root, 0xffd27a, [0, 70, -124], 16.0, 0.8);
    for (const tx of [-68, 68]) addM(root, UNIT_BOX, skyMatBlue, [tx, 38, -136], [15, 72, 15]);

  } else if (style === 'newyork') {
    // NEW YORK: Illuminated Manhattan Skyscrapers!
    addM(root, UNIT_BOX, wareMat, [-30, 8.8, -78], [34, 10.6, 16]);
    addM(root, UNIT_BOX, wareMat, [ 20, 8.8, -78], [34, 10.6, 16]);
    const towers = [[-76, 68], [-50, 88], [-24, 62], [4, 96], [32, 76], [62, 64], [88, 52]];
    for (const [tx, th] of towers) {
      addM(root, UNIT_BOX, skyMatBlue, [tx, th * 0.5, -134], [15, th, 15]);
      addM(root, UNIT_CYL, whiteMat, [tx, th + 6, -134], [0.4, 12, 0.4]);
      addHalo(root, 0xffd890, [tx, th + 12, -134], 6.5, 0.8);
    }

  } else if (style === 'capetown') {
    // CAPE TOWN: Dramatic Flat-Topped Table Mountain + V&A Waterfront!
    for (const wx of [-40, 0, 40]) addM(root, UNIT_BOX, haussMat, [wx, 11, -84], [32, 16, 14]);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(86, 122, 58, 7), limestoneHill);
    table.position.set(0, 25, -172);
    root.add(table);

  } else if (style === 'oil') {
    // DUBAI / OIL HUB: Gleaming Burj Khalifa Spire + Glass Skyline + Oil Tanks!
    for (let i = 0; i < 4; i++) addM(root, UNIT_CYL, whiteMat, [-78 + i * 18, 9, -94], [7.5, 12, 7.5]);
    addM(root, UNIT_CYL, skyMatBlue, [48, 28, -142], [12, 56, 12]);
    addM(root, UNIT_CYL, skyMatBlue, [48, 66, -142], [7, 42, 7]);
    addM(root, UNIT_CYL, whiteMat, [48, 96, -142], [2.5, 34, 2.5]);
    addHalo(root, 0x90e0ff, [48, 114, -142], 14.0, 0.88);
    for (const tx of [12, 82]) addM(root, UNIT_BOX, skyMatBlue, [tx, 34, -138], [14, 64, 14]);

  } else if (style === 'gibraltar') {
    // GIBRALTAR / TANGER-MED: Dramatic Steep Rock + Organic Rif/Atlas Terrain!
    for (const wx of [-55, -18, 20]) addM(root, UNIT_BOX, haussMat, [wx, 11, -84], [30, 16, 14]);
    const gibTerrain = createCoastalTerrain('med', 78);
    gibTerrain.position.set(0, 0, -182);
    root.add(gibTerrain);

  } else {
    // SHANGHAI / TOKYO / ROTTERDAM / BREST / SANTOS: Illuminated City Skyline + Organic Hills!
    for (const wx of [-32, 18]) {
      addM(root, UNIT_BOX, wareMat, [wx, 8.8, -76], [34, 10.6, 16]);
      addM(root, UNIT_BOX, ironMat, [wx, 14.4, -76], [35.4, 0.8, 17.4]);
    }
    for (let i = -3; i <= 3; i++) {
      const th = 28 + ((Math.abs(i * 19) + 7) % 42);
      addM(root, UNIT_BOX, skyMatBlue, [i * 24, th * 0.5, -136], [14, th, 14]);
    }
    const defTerrain = createCoastalTerrain('dark', 46);
    defTerrain.position.set(0, 0, -190);
    root.add(defTerrain);
  }

  root.userData = {
    quayLights,
    updateLighting(mode) {
      const em = mode === 2 ? 1.30 : mode === 0 ? 0.55 : 0.06;
      wareMat.emissiveIntensity = 0.85 * em;
      haussMat.emissiveIntensity = 0.72 * em;
      casbahMat.emissiveIntensity = 0.65 * em;
      minaretMat.emissiveIntensity = 0.88 * em;
      skyMatBlue.emissiveIntensity = 0.85 * em;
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
