// ============================================================================
// CAP NOIR AAA — Architectural 3D Harbors, Volumetric Lighthouse & Landmarks
// Zero flat Lego rectangles: PBR concrete quays, Yokohama fenders, STS gantry
// cranes, corrugated yard containers, iconic red/white lighthouse + volumetric
// light beam, coastal rocks, lattice buoys & world-famous city skylines!
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';
import {
  getConcreteQuayTextures,
  getLighthouseTextures,
  getWarehouseTextures,
  getContainerTextures,
  getContainerLineCount,
  getGlowSpriteTexture,
} from './textures3d.js';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const UNIT_SPH = new THREE.SphereGeometry(1, 16, 12);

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

function addHalo(parent, colorHex, pos, scale = 3.5, opacity = 0.9) {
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

// ============================================================================
// 1. SHIP-TO-SHORE (STS) PORT CONTAINER GANTRY CRANE (High Detail!)
// ============================================================================
function addSTSGantryCrane(parent, craneMat, whiteMat, darkMat, glowRedMat, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;

  const legSpanZ = 9.0, legSpanX = 8.5, H = 22.0;
  // 4 Portal A-Frame Legs + Diagonal Bracing
  for (const sx of [-legSpanX * 0.5, legSpanX * 0.5]) {
    for (const sz of [-legSpanZ * 0.5, legSpanZ * 0.5]) {
      addBeamStrut(g, craneMat, [sx, 0, sz], [sx * 0.72, H, sz * 0.52], 0.42);
    }
    // Cross-bracing on port & land sides
    addBeamStrut(g, craneMat, [sx, 5.0, -legSpanZ * 0.45], [sx, 5.0, legSpanZ * 0.45], 0.34);
    addBeamStrut(g, craneMat, [sx * 0.86, 12.0, -legSpanZ * 0.38], [sx * 0.86, 12.0, legSpanZ * 0.38], 0.30);
    addBeamStrut(g, craneMat, [sx, 5.0, -legSpanZ * 0.44], [sx * 0.86, 12.0, legSpanZ * 0.36], 0.20);
  }
  // Upper Machinery House (White Box with Stripes)
  addM(g, UNIT_BOX, whiteMat, [0, H + 1.4, 0], [8.0, 2.8, 5.4]);
  // Towering Apex A-Frame Mast
  addBeamStrut(g, craneMat, [-3.0, H + 2.2, -2.0], [0, H + 11.5, 0], 0.32);
  addBeamStrut(g, craneMat, [ 3.0, H + 2.2, -2.0], [0, H + 11.5, 0], 0.32);
  addBeamStrut(g, craneMat, [-3.0, H + 2.2,  2.0], [0, H + 11.5, 0], 0.32);
  addBeamStrut(g, craneMat, [ 3.0, H + 2.2,  2.0], [0, H + 11.5, 0], 0.32);

  // Massive Cantilevered Horizontal Boom overhanging the water (+X direction)!
  addM(g, UNIT_BOX, craneMat, [7.5, H - 0.8, -1.2], [32.0, 0.95, 0.65]);
  addM(g, UNIT_BOX, craneMat, [7.5, H - 0.8,  1.2], [32.0, 0.95, 0.65]);
  for (let bx = -7; bx <= 22; bx += 4.5) {
    addM(g, UNIT_BOX, craneMat, [bx, H - 0.8, 0], [0.4, 0.7, 2.4]);
  }
  // Heavy Steel Forestays from Apex to Boom Tips!
  addBeamStrut(g, darkMat, [0, H + 11.2, 0], [22.0, H - 0.4, -1.1], 0.09);
  addBeamStrut(g, darkMat, [0, H + 11.2, 0], [22.0, H - 0.4,  1.1], 0.09);
  addBeamStrut(g, darkMat, [0, H + 11.2, 0], [-7.5, H - 0.4, -1.1], 0.09);
  addBeamStrut(g, darkMat, [0, H + 11.2, 0], [-7.5, H - 0.4,  1.1], 0.09);

  // Trolley + Hanging Spreader + Glass Operator Cab!
  addM(g, UNIT_BOX, whiteMat, [13.0, H - 2.3, 0], [2.4, 1.5, 2.4]);
  addBeamStrut(g, darkMat, [13.0, H - 3.0, -0.8], [13.0, H - 9.0, -0.8], 0.06);
  addBeamStrut(g, darkMat, [13.0, H - 3.0,  0.8], [13.0, H - 9.0,  0.8], 0.06);
  addM(g, UNIT_BOX, craneMat, [13.0, H - 9.2, 0], [1.8, 0.55, 4.4]);

  // Glowing Red Aviation Obstruction Lamp at Apex!
  addM(g, UNIT_SPH, glowRedMat, [0, H + 11.8, 0], [0.35, 0.35, 0.35], [0, 0, 0], false);
  addHalo(g, 0xff2824, [0, H + 11.8, 0], 3.8, 0.92);

  parent.add(g);
  return g;
}

// ============================================================================
// 2. ICONIC LIGHTHOUSE + KEEPER'S COTTAGE + VOLUMETRIC SWEEPING LIGHT BEAM!
// ============================================================================
export function createLighthouse3D(x, z) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // Rocky Basalt Headland Island (Multi-Faceted Natural Rock Cluster!)
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x383e46, roughness: 0.92, metalness: 0.05, flatShading: true });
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

  // Lighthouse Masonry Tower (Red & White Bands + Glowing Windows!)
  const lhTex = getLighthouseTextures();
  const towerMat = new THREE.MeshStandardMaterial({
    map: lhTex.map,
    emissive: new THREE.Color(0xffbe54),
    emissiveMap: lhTex.emissiveMap,
    emissiveIntensity: 1.4,
    roughness: 0.72,
    metalness: 0.06,
  });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.3, 27.0, 24), towerMat);
  tower.position.set(0, 18.0, 0);
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);

  // Stone Gallery Balcony + Iron Railing + Red Lantern Dome
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e2630, roughness: 0.45, metalness: 0.7 });
  const redCap = new THREE.MeshStandardMaterial({ color: 0xb82420, roughness: 0.4, metalness: 0.25 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.65 });

  addM(g, UNIT_CYL, whiteMat, [0, 31.6, 0], [3.5, 0.7, 3.5]);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.12, 8, 24), darkMetal);
  rail.rotation.x = Math.PI * 0.5;
  rail.position.y = 32.8;
  g.add(rail);

  // Glowing HDR Lantern Room Core (triggers gorgeous UnrealBloomPass glow!)
  const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfff2c0 });
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.2, 16), lanternMat);
  lantern.position.set(0, 33.5, 0);
  g.add(lantern);

  // Dome Roof & Lightning Spire
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.45, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), redCap);
  dome.position.set(0, 35.0, 0);
  g.add(dome);
  addM(g, UNIT_CYL, darkMetal, [0, 38.2, 0], [0.1, 2.2, 0.1]);

  // Warm Keeper's Cottage with Glowing Golden Windows next to the Tower!
  addM(g, UNIT_BOX, whiteMat, [-6.8, 7.6, 2.8], [6.2, 4.2, 4.8]);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.4, 4), redCap);
  roof.position.set(-6.8, 10.9, 2.8);
  roof.rotation.y = Math.PI * 0.25;
  g.add(roof);
  const winGlow = new THREE.MeshBasicMaterial({ color: 0xffd27a });
  addM(g, UNIT_BOX, winGlow, [-5.2, 7.8, 5.25], [1.2, 1.3, 0.12], [0, 0, 0], false);
  addM(g, UNIT_BOX, winGlow, [-8.2, 7.8, 5.25], [1.2, 1.3, 0.12], [0, 0, 0], false);

  // Radiant Lantern Halo Sprite!
  const lanternHalo = addHalo(g, 0xffe49e, [0, 33.6, 0], 26.0, 1.0);

  // DRAMATIC VOLUMETRIC SWEEPING LIGHTHOUSE BEAM (ShaderMaterial soft Fresnel cone!)
  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, 33.6, 0);

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xffe6a8) },
      uIntensity: { value: 0.42 },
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
        float edge = pow(abs(dot(normalize(vNormalV), normalize(vViewDir))), 1.75);
        // vUv.y = 1 near lantern tip, 0 at far open end of cone
        float along = smoothstep(0.0, 0.82, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
        float alpha = edge * along * uIntensity;
        gl_FragColor = vec4(uColor * (1.2 + along * 0.6), alpha);
      }
    `,
  });

  // Two opposing rotating volumetric cones (real double-sided Fresnel lens optic!)
  const beamLen = 180;
  const beamGeo = new THREE.ConeGeometry(24, beamLen, 28, 1, true);
  beamGeo.translate(0, -beamLen * 0.5, 0);
  beamGeo.rotateX(-Math.PI * 0.5);

  const cone1 = new THREE.Mesh(beamGeo, beamMat);
  cone1.rotation.x = 0.08; // slightly angled down toward the waves
  beamGroup.add(cone1);

  const cone2 = new THREE.Mesh(beamGeo, beamMat);
  cone2.rotation.y = Math.PI;
  cone2.rotation.x = -0.08;
  beamGroup.add(cone2);
  g.add(beamGroup);

  // Subtle Lighthouse Beacon PointLight
  const lhLight = new THREE.PointLight(0xffdd94, 45, 90, 1.4);
  lhLight.position.set(0, 34, 0);
  g.add(lhLight);

  g.userData = {
    beamGroup,
    beamMat,
    lanternHalo,
    lhLight,
    towerMat,
    updateLighting(mode) {
      // Dramatic bright volumetric beam at Night (2) & Golden Dusk (0), subtle in Daylight (1)
      beamMat.uniforms.uIntensity.value = mode === 2 ? 0.52 : mode === 0 ? 0.28 : 0.04;
      lanternHalo.material.opacity = mode === 2 ? 1.0 : mode === 0 ? 0.78 : 0.18;
      lhLight.intensity = mode === 2 ? 65 : mode === 0 ? 35 : 8;
      towerMat.emissiveIntensity = mode === 2 ? 1.6 : mode === 0 ? 1.0 : 0.15;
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

  // Floating cylindrical steel pontoon hull
  addM(g, UNIT_CYL, mat, [0, 0.35, 0], [1.45, 1.2, 1.45]);
  // Lattice steel tower frame
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
    addBeamStrut(g, mat, [Math.cos(a) * 1.05, 0.85, Math.sin(a) * 1.05], [Math.cos(a) * 0.36, 3.6, Math.sin(a) * 0.36], 0.08);
  }
  addM(g, UNIT_CYL, darkMat, [0, 3.65, 0], [0.55, 0.2, 0.55]);
  // Daymark top shape (Can for Port, Cone for Starboard!)
  if (isPort) {
    addM(g, UNIT_CYL, mat, [0, 4.15, 0], [0.42, 0.65, 0.42]);
  } else {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.82, 12), mat);
    cone.position.y = 4.2;
    g.add(cone);
  }
  // Blinking HDR LED Lantern + Halo!
  const lamp = addM(g, UNIT_SPH, glowMat, [0, 4.75, 0], [0.24, 0.24, 0.24], [0, 0, 0], false);
  const halo = addHalo(g, isPort ? 0xff2c24 : 0x22ff6a, [0, 4.75, 0], 4.8, 1.0);
  g.userData = { lamp, halo, isPort };
  return g;
}

// ============================================================================
// 4. ARCHITECTURAL WORLD HARBOR BUILDER (Marseille, Alger, Sydney, NY, etc.!)
// ============================================================================
export function createHarbor3D(style = 'container', hx = 0, hz = -165) {
  const root = new THREE.Group();
  root.position.set(hx, 0, hz);

  const quayTex = getConcreteQuayTextures();
  const quayMat = new THREE.MeshStandardMaterial({
    map: quayTex.map, bumpMap: quayTex.bumpMap, bumpScale: 0.08, roughness: 0.84, metalness: 0.05,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: 0.9, metalness: 0.06 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x15191f, roughness: 0.88, metalness: 0.05 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x242c36, roughness: 0.48, metalness: 0.72 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xe6edf4, roughness: 0.55, metalness: 0.1 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c3a58, emissive: 0x385878, emissiveIntensity: 0.45,
    roughness: 0.08, metalness: 0.25, clearcoat: 1.0,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0be46, roughness: 0.28, metalness: 0.82 });
  const wareTex = getWarehouseTextures();
  const wareMat = new THREE.MeshStandardMaterial({
    map: wareTex.map, emissive: new THREE.Color(0xffbe58), emissiveMap: wareTex.emissiveMap,
    emissiveIntensity: 1.0, roughness: 0.65, metalness: 0.28,
  });
  const craneColor = style === 'marseille' ? 0x1d4e89
    : style === 'alger' ? 0x1b7a4c
    : style === 'singapore' || style === 'shanghai' ? 0xd94826
    : style === 'newyork' ? 0x2a6aa8
    : 0xd95f1e;
  const craneMat = new THREE.MeshStandardMaterial({ color: craneColor, roughness: 0.42, metalness: 0.35 });
  const glowRed = new THREE.MeshBasicMaterial({ color: 0xff2b24 });
  const glowGrn = new THREE.MeshBasicMaterial({ color: 0x22ff6a });
  const glowWarm = new THREE.MeshBasicMaterial({ color: 0xffe092 });

  // 1) Main Concrete Quay Basin Walls (exact match to engine3d physics colliders!)
  // West Main Berth Quay: x = -54..-38, z = -55..43
  addM(root, UNIT_BOX, quayMat, [-46, 1.4, -6], [16, 4.4, 98]);
  // Extended Land Apron behind West Quay (so it looks like a vast real city port!)
  addM(root, UNIT_BOX, wallMat, [-92, 1.1, -18], [76, 3.8, 150]);
  // North Quay: x = -54..54, z = -65..-51
  addM(root, UNIT_BOX, quayMat, [0, 1.4, -58], [108, 4.4, 14]);
  addM(root, UNIT_BOX, wallMat, [0, 1.1, -108], [220, 3.8, 86]);
  // East Breakwater Pier: x = 38..50, z = -54..42
  addM(root, UNIT_BOX, quayMat, [44, 1.4, -6], [12, 4.4, 96]);
  // SW & SE Entrance Arms
  addM(root, UNIT_BOX, quayMat, [-34, 1.4, 41], [24, 4.4, 8]);
  addM(root, UNIT_BOX, quayMat, [ 34, 1.4, 41], [24, 4.4, 8]);

  // 2) Berth Details along West Main Quay (x = -38): Heavy Yokohama Fenders, Bollards & Green Berth LEDs!
  for (let bz = -40; bz <= 30; bz += 8) {
    // Cylindrical black Yokohama fender hanging over water
    addM(root, UNIT_CYL, rubberMat, [-37.7, 1.3, bz], [0.55, 2.2, 0.55]);
    // Cast-iron twin mooring bollards on quay deck
    addM(root, UNIT_CYL, ironMat, [-39.2, 3.9, bz], [0.34, 0.72, 0.34]);
    addM(root, UNIT_CYL, ironMat, [-39.2, 4.28, bz], [0.44, 0.14, 0.44]);
  }
  // Glowing Emerald Berth Alignment Zone Beacons (Marks exact docking berth!)
  for (const bz of [-30, 18]) {
    addM(root, UNIT_CYL, ironMat, [-38.5, 4.8, bz], [0.22, 2.4, 0.22]);
    addM(root, UNIT_SPH, glowGrn, [-38.5, 6.2, bz], [0.42, 0.42, 0.42], [0, 0, 0], false);
    addHalo(root, 0x22ff78, [-38.5, 6.2, bz], 5.5, 0.95);
  }

  // Harbor Entrance Pierhead Navigation Beacons (Red Port SW, Green Starboard SE!)
  addM(root, UNIT_CYL, whiteMat, [-22.5, 5.2, 41], [1.2, 4.0, 1.2]);
  addM(root, UNIT_SPH, glowRed, [-22.5, 7.6, 41], [0.52, 0.52, 0.52], [0, 0, 0], false);
  addHalo(root, 0xff2824, [-22.5, 7.6, 41], 6.5, 1.0);

  addM(root, UNIT_CYL, whiteMat, [22.5, 5.2, 41], [1.2, 4.0, 1.2]);
  addM(root, UNIT_SPH, glowGrn, [22.5, 7.6, 41], [0.52, 0.52, 0.52], [0, 0, 0], false);
  addHalo(root, 0x22ff70, [22.5, 7.6, 41], 6.5, 1.0);

  // 3) High-Detail STS Gantry Cranes on West Quay & North Quay!
  addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, -46, 3.6, -24, 0);
  addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, -46, 3.6,  10, 0);
  if (['container', 'marseille', 'singapore', 'shanghai', 'newyork', 'alger'].includes(style)) {
    addSTSGantryCrane(root, craneMat, whiteMat, ironMat, glowRed, -10, 3.6, -59, -Math.PI * 0.5);
  }

  // 4) Corrugated Shipping Container Stacks on Terminal Yard!
  const cCount = getContainerLineCount();
  const cMats = [];
  for (let i = 0; i < cCount; i++) {
    const ct = getContainerTextures(i);
    cMats.push(new THREE.MeshStandardMaterial({ map: ct.map, bumpMap: ct.bumpMap, bumpScale: 0.04, roughness: 0.55, metalness: 0.2 }));
  }
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const tiers = 1 + ((row * 3 + col * 2) % 3);
      for (let t = 0; t < tiers; t++) {
        addM(root, UNIT_BOX, cMats[(row * 5 + col + t) % cCount], [-64 - row * 4.2, 4.9 + t * 2.6, -40 + col * 13.5], [3.0, 2.5, 11.2]);
      }
    }
  }

  // 5) Illuminated Modern Steel Port Warehouses along North Terminal!
  for (const wx of [-32, 18]) {
    addM(root, UNIT_BOX, wareMat, [wx, 8.8, -76], [34, 10.6, 16]);
    // Pitched metal roof overhang
    addM(root, UNIT_BOX, ironMat, [wx, 14.4, -76], [35.4, 0.8, 17.4]);
  }

  // Tall Terminal Halogen Floodlight Masts (Casts warm harbor atmosphere!)
  const quayLights = [];
  for (const [lx, lz] of [[-41, -44], [-41, 28], [-25, -55], [25, -55], [43, -20], [43, 18]]) {
    addM(root, UNIT_CYL, ironMat, [lx, 12.0, lz], [0.24, 17.5, 0.24]);
    addM(root, UNIT_BOX, glowWarm, [lx, 20.8, lz], [1.6, 0.5, 0.6], [0, 0, 0], false);
    addHalo(root, 0xffd888, [lx, 20.8, lz], 7.5, 0.88);
    quayLights.push({ x: hx + lx, z: hz + lz });
  }

  // 6) BESPOKE RECOGNIZABLE WORLD PORT LANDMARKS & COASTAL MOUNTAINS / SKYLINES!
  const hillMat = new THREE.MeshStandardMaterial({
    color: style === 'alger' || style === 'marseille' || style === 'med' ? 0x6c685e : 0x2c3644,
    roughness: 0.92, metalness: 0.04, flatShading: true,
  });

  if (style === 'marseille') {
    // MARSEILLE: Limestone Hill + Basilique Notre-Dame de la Garde + Golden Statue + CMA CGM Glass Tower!
    const hill = new THREE.Mesh(new THREE.ConeGeometry(78, 46, 8), hillMat);
    hill.position.set(62, 18, -155);
    root.add(hill);
    // Basilica Notre-Dame de la Garde on the summit!
    addM(root, UNIT_BOX, whiteMat, [62, 43, -155], [14, 7, 9]);
    addM(root, UNIT_BOX, whiteMat, [62, 51, -155], [5.5, 11, 5.5]);
    addM(root, UNIT_CYL, goldMat, [62, 58.5, -155], [1.2, 4.2, 1.2]);
    addHalo(root, 0xffd86b, [62, 60, -155], 12.0, 0.92);
    // Iconic Curved Glass CMA CGM Tower (Zaha Hadid!) on Joliette Waterfront!
    addM(root, UNIT_BOX, glassMat, [-58, 34, -108], [13, 62, 11], [0, 0.2, 0.04]);
    addHalo(root, 0x70c8ff, [-58, 66, -108], 9.0, 0.85);
    // Distant Calanques / Frioul limestone ridge
    for (const [mx, mz, mh] of [[-125, -140, 34], [145, -125, 38]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(62, mh, 7), hillMat);
      m.position.set(mx, mh * 0.42, mz);
      root.add(m);
    }

  } else if (style === 'alger') {
    // ALGER (LA BLANCHE): Terraced White Casbah Hillside + Iconic Grande Mosquée d'Alger Minaret (265m)!
    const hill = new THREE.Mesh(new THREE.ConeGeometry(92, 44, 9), hillMat);
    hill.position.set(-72, 16, -150);
    root.add(hill);
    // Terraced white sunlit Casbah houses climbing the hill!
    for (let i = 0; i < 18; i++) {
      const cx = -115 + (i % 6) * 16 + (i % 2) * 4;
      const cz = -120 - Math.floor(i / 6) * 14;
      const cy = 8 + Math.floor(i / 6) * 8.5;
      addM(root, UNIT_BOX, whiteMat, [cx, cy, cz], [11, 7 + (i % 3) * 2, 9]);
    }
    // Iconic Tall Slender Lit Minaret of Djamaa El Djazaïr (Grande Mosquée d'Alger!)
    addM(root, UNIT_BOX, whiteMat, [58, 38, -118], [7.5, 72, 7.5]);
    addM(root, UNIT_BOX, glassMat, [58, 76, -118], [6.2, 8, 6.2]);
    addM(root, UNIT_SPH, goldMat, [58, 82, -118], [2.2, 3.0, 2.2]);
    addHalo(root, 0x4cffb0, [58, 81, -118], 16.0, 0.95);
    // White Mosque Dome beside minaret
    const dome = new THREE.Mesh(new THREE.SphereGeometry(14, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), whiteMat);
    dome.position.set(36, 12, -124);
    root.add(dome);

  } else if (style === 'sydney') {
    // SYDNEY: Iconic White Opera House Sails + Steel Arch Harbour Bridge!
    for (let i = 0; i < 3; i++) {
      const sail = new THREE.Mesh(new THREE.ConeGeometry(11 - i * 1.5, 22 - i * 2.5, 4), whiteMat);
      sail.position.set(54 + i * 12, 12, -112);
      sail.rotation.z = -0.22;
      root.add(sail);
    }
    // Harbour Bridge Giant Steel Arch
    const arch = new THREE.Mesh(new THREE.TorusGeometry(62, 2.6, 10, 32, Math.PI), ironMat);
    arch.position.set(-20, 4, -142);
    root.add(arch);

  } else if (style === 'singapore') {
    // SINGAPORE: Marina Bay Sands 3-Tower SkyPark + Illuminated Skyline!
    for (const tx of [-24, 0, 24]) {
      addM(root, UNIT_BOX, glassMat, [tx, 34, -128], [10, 64, 12]);
    }
    // Iconic Curved Ship-Shaped SkyPark Roof bridging all 3 towers!
    addM(root, UNIT_BOX, whiteMat, [0, 67, -128], [76, 4.2, 16]);
    addHalo(root, 0xffd27a, [0, 70, -128], 18.0, 0.85);

  } else if (style === 'newyork') {
    // NEW YORK: Illuminated Manhattan Skyscrapers + Statue of Liberty Torch!
    const towers = [[-72, 68], [-48, 86], [-22, 58], [6, 94], [34, 74], [62, 62]];
    for (const [tx, th] of towers) {
      addM(root, UNIT_BOX, glassMat, [tx, th * 0.5, -135], [14, th, 14]);
      addM(root, UNIT_CYL, whiteMat, [tx, th + 6, -135], [0.4, 12, 0.4]);
      addHalo(root, 0xffd890, [tx, th + 12, -135], 7.0, 0.85);
    }

  } else if (style === 'capetown') {
    // CAPE TOWN: Dramatic Flat-Topped Table Mountain Silhouette!
    const table = new THREE.Mesh(new THREE.CylinderGeometry(82, 118, 56, 7), hillMat);
    table.position.set(0, 24, -175);
    root.add(table);

  } else if (style === 'oil') {
    // DUBAI / OIL HUB: Gleaming Burj Khalifa Spire + White Storage Tanks!
    for (let i = 0; i < 4; i++) {
      addM(root, UNIT_CYL, whiteMat, [-78 + i * 18, 9, -96], [7.5, 12, 7.5]);
    }
    // Tall stepped Burj Khalifa spire in background
    addM(root, UNIT_CYL, glassMat, [48, 28, -145], [12, 56, 12]);
    addM(root, UNIT_CYL, glassMat, [48, 66, -145], [7, 42, 7]);
    addM(root, UNIT_CYL, whiteMat, [48, 96, -145], [2.5, 34, 2.5]);
    addHalo(root, 0x90e0ff, [48, 114, -145], 14.0, 0.92);

  } else if (style === 'gibraltar') {
    // GIBRALTAR / TANGER-MED: Dramatic Steep Iconic Rock of Gibraltar + Atlas Ridges!
    const rock = new THREE.Mesh(new THREE.ConeGeometry(84, 72, 6), hillMat);
    rock.scale.set(1.3, 1.0, 0.75);
    rock.position.set(42, 32, -165);
    root.add(rock);
    const atlas = new THREE.Mesh(new THREE.ConeGeometry(78, 42, 7), hillMat);
    atlas.position.set(-88, 18, -160);
    root.add(atlas);

  } else {
    // SHANGHAI / TOKYO / ROTTERDAM / BREST / SANTOS: Illuminated Port City Skyline & Coastal Hills!
    for (let i = -3; i <= 3; i++) {
      const th = 26 + ((Math.abs(i * 19) + 7) % 38);
      addM(root, UNIT_BOX, glassMat, [i * 24, th * 0.5, -138], [13, th, 13]);
    }
    for (const [mx, mz, mh] of [[-120, -155, 36], [125, -150, 40]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(68, mh, 7), hillMat);
      m.position.set(mx, mh * 0.42, mz);
      root.add(m);
    }
  }

  root.userData = {
    quayLights,
    updateLighting(mode) {
      wareMat.emissiveIntensity = mode === 2 ? 1.55 : mode === 0 ? 1.05 : 0.15;
      glassMat.emissiveIntensity = mode === 2 ? 0.78 : mode === 0 ? 0.48 : 0.10;
      root.traverse((obj) => {
        if (obj.isSprite && obj.userData.isLightHalo) {
          obj.material.opacity = obj.userData.baseOpacity * (mode === 1 ? 0.25 : mode === 2 ? 1.15 : 0.85);
        }
      });
    },
  };

  return root;
}
