// ============================================================================
// CAP NOIR AAA — Three.js PBR Maritime 3D Engine
// Real-time PCFSoft Shadows, HDR PMREM Reflections, UnrealBloomPass, Volumetric
// Lighthouse Beam, Photorealistic Gerstner Ocean w/ Multi-Light Reflections &
// Kelvin Foam Wake, Cinema Rain, 12 Sculpted Ships, Architectural Harbors &
// 3-DOF Hydrodynamic Ship-Handling Physics!
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';
import { EffectComposer } from '../vendor/three/EffectComposer.js';
import { RenderPass } from '../vendor/three/RenderPass.js';
import { UnrealBloomPass } from '../vendor/three/UnrealBloomPass.js';
import { ShaderPass } from '../vendor/three/ShaderPass.js';
import { RGBELoader } from '../vendor/three/RGBELoader.js';
import { createSkyEnvMap, getGlowSpriteTexture, getWetCliffTextures, getSeaSprayTexture } from './textures3d.js?v=35';
import { createShip3D } from './shipbuilder3d.js?v=35';
import { createHarbor3D, createLighthouse3D, createBuoy3D, createDockingGuide3D, getPortLayoutConfig } from './harborbuilder3d.js?v=35';
import {
  parseGLBArrayBuffer,
  loadBundledGLBScene,
  normalizeExternalShipModel,
  mountHarborPropGLB,
  waitForHarborPropsReady,
  saveCustomGLB,
  loadCustomGLB,
  deleteCustomGLB,
  getBundledGLBEntry,
} from './glbloader.js?v=35';

// Synchronized Gerstner Wave Parameters (CPU Buoyancy == GPU Ocean Vertex Shader!)
const GERSTNER = [
  [ 0.86,  0.51, 0.22, 34.0],
  [-0.58,  0.81, 0.18, 22.0],
  [ 0.24, -0.97, 0.14, 14.2],
  [-0.92, -0.39, 0.11,  9.0],
  [ 0.45,  0.89, 0.08,  5.6],
];

function harborCalmFactor(x, z, hx, hz) {
  const d = Math.hypot(x - hx, z - hz);
  const t = Math.max(0, Math.min(1, (d - 42) / 52));
  return 0.10 + 0.90 * (t * t * (3 - 2 * t));
}

function sampleOcean(x, z, time, waveScale, hx, hz, stormFactor = 0) {
  let calm = harborCalmFactor(x, z, hx, hz);
  if (stormFactor > 0.01) {
    // Open storm sea has full monster swells; narrow pass keeps intense chop; shelter harbor calms down!
    const tPass = Math.max(0, Math.min(1, (z - (hz - 10)) / 360));
    const stormCalm = 0.24 + 0.76 * (tPass * tPass * (3 - 2 * tPass));
    calm = calm * (1 - stormFactor) + stormCalm * stormFactor;
  }
  const sc = waveScale * calm;
  let y = 0, nx = 0, nz = 0;
  for (let i = 0; i < GERSTNER.length; i++) {
    const [dx, dz, steep, wl] = GERSTNER[i];
    const k = (2 * Math.PI) / wl;
    const c = Math.sqrt(9.81 / k) * 0.86;
    const f = k * (dx * x + dz * z - c * time);
    const a = (steep * sc) / k;
    y += a * Math.sin(f);
    const cosf = Math.cos(f);
    nx -= dx * (steep * sc * cosf);
    nz -= dz * (steep * sc * cosf);
  }
  if (stormFactor > 0.01) {
    const sMask = stormFactor * calm;
    // Giant rolling 58m hurricane wall + 31m cross-swell + 17m chaotic breaking chop!
    const sw1K = (2 * Math.PI) / 58.0;
    const sw1C = Math.sqrt(9.81 / sw1K) * 0.96;
    const sw1F = sw1K * (0.12 * x + 0.992 * z - sw1C * time);
    const sw1St = 0.48 * sMask;
    y += (sw1St / sw1K) * Math.sin(sw1F);
    const c1 = Math.cos(sw1F) * sw1St;
    nx -= 0.12 * c1; nz -= 0.992 * c1;

    const sw2K = (2 * Math.PI) / 31.0;
    const sw2C = Math.sqrt(9.81 / sw2K) * 0.92;
    const sw2F = sw2K * (-0.54 * x + 0.84 * z - sw2C * time);
    const sw2St = 0.30 * sMask;
    y += (sw2St / sw2K) * Math.sin(sw2F);
    const c2 = Math.cos(sw2F) * sw2St;
    nx -= -0.54 * c2; nz -= 0.84 * c2;

    const sw3K = (2 * Math.PI) / 17.5;
    const sw3C = Math.sqrt(9.81 / sw3K) * 0.90;
    const sw3F = sw3K * (0.62 * x + 0.78 * z - sw3C * time);
    const sw3St = 0.21 * sMask;
    y += (sw3St / sw3K) * Math.sin(sw3F);
    const c3 = Math.cos(sw3F) * sw3St;
    nx -= 0.62 * c3; nz -= 0.78 * c3;
  }
  const inv = 1.0 / Math.hypot(nx, 1.0, nz);
  return { y, nx: nx * inv, ny: inv, nz: nz * inv, calm };
}

function getLiveryHex(liveryId) {
  const list = window.CAP_DATA && window.CAP_DATA.SHIP_LIVERIES;
  if (list) {
    const found = list.find((l) => l.id === liveryId);
    if (found && found.hex) return found.hex;
  }
  return '#1c3352';
}

// ============================================================================
// LIGHTING MOOD PRESETS (Calibrated Filmic Dynamic Range w/ Poly Haven 32-bit HDRI!)
// ============================================================================
const MOODS = [
  {
    // 0: 🌅 SOIR — Balanced Photographic Golden Hour (Rich Hull Shadows, Zero White Blowout!)
    sunDir: new THREE.Vector3(-0.72, 0.34, 0.60).normalize(),
    sunColor: new THREE.Color(0xffcfa0),
    sunIntensity: 1.98,
    hemiSky: new THREE.Color(0x88a8d4),
    hemiGround: new THREE.Color(0x2d3f54),
    hemiIntensity: 0.58,
    fogColor: new THREE.Color(0xcfa38c),
    fogDensity: 0.00112,
    skyTop: new THREE.Color(0x133668),
    skyMid: new THREE.Color(0x6c7596),
    skyHoriz: new THREE.Color(0xf0b886),
    waterDeep: new THREE.Color(0x061f38),
    waterShallow: new THREE.Color(0x12667e),
    bloomStrength: 0.04,
    bloomRadius: 0.24,
    bloomThreshold: 1.04,
    exposure: 0.90,
    gradeTint: new THREE.Vector3(1.01, 1.00, 0.98),
  },
  {
    // 1: ☀️ JOUR — Balanced Photographic Oceanic Daylight (Crisp Sculpted Hulls, Zero Glare!)
    sunDir: new THREE.Vector3(-0.56, 0.64, 0.52).normalize(),
    sunColor: new THREE.Color(0xfff7ea),
    sunIntensity: 2.15,
    hemiSky: new THREE.Color(0x9ac6ee),
    hemiGround: new THREE.Color(0x245570),
    hemiIntensity: 0.66,
    fogColor: new THREE.Color(0xc0dff4),
    fogDensity: 0.00084,
    skyTop: new THREE.Color(0x1256a8),
    skyMid: new THREE.Color(0x52a0e6),
    skyHoriz: new THREE.Color(0xcfe9fa),
    waterDeep: new THREE.Color(0x05284c),
    waterShallow: new THREE.Color(0x0c7f98),
    bloomStrength: 0.03,
    bloomRadius: 0.20,
    bloomThreshold: 1.08,
    exposure: 0.93,
    gradeTint: new THREE.Vector3(1.00, 1.01, 1.02),
  },
  {
    // 2: 🌙 NUIT — Dramatic Moonlit Cinema Night (Clear or Rainy!)
    sunDir: new THREE.Vector3(-0.42, 0.34, 0.84).normalize(),
    sunColor: new THREE.Color(0xa6cef4),
    sunIntensity: 1.32,
    hemiSky: new THREE.Color(0x2e4d6e),
    hemiGround: new THREE.Color(0x102234),
    hemiIntensity: 1.05,
    fogColor: new THREE.Color(0x0f2134),
    fogDensity: 0.00145,
    skyTop: new THREE.Color(0x050c18),
    skyMid: new THREE.Color(0x0e2138),
    skyHoriz: new THREE.Color(0x1f3f58),
    waterDeep: new THREE.Color(0x041122),
    waterShallow: new THREE.Color(0x0a3448),
    bloomStrength: 0.30,
    bloomRadius: 0.40,
    bloomThreshold: 0.84,
    exposure: 1.14,
    gradeTint: new THREE.Vector3(0.96, 1.01, 1.05),
  },
  {
    // 3: ⛈️ OURAGAN — Cinematic Desaturated North-Atlantic Gale (Slate Mist, Dark Charcoal-Teal Swells!)
    sunDir: new THREE.Vector3(-0.22, 0.38, -0.90).normalize(),
    sunColor: new THREE.Color(0xb6c6cc),
    sunIntensity: 1.38,
    hemiSky: new THREE.Color(0x6e8088),
    hemiGround: new THREE.Color(0x142024),
    hemiIntensity: 1.28,
    fogColor: new THREE.Color(0x52636a),
    fogDensity: 0.00305,
    skyTop: new THREE.Color(0x182329),
    skyMid: new THREE.Color(0x3a4b52),
    skyHoriz: new THREE.Color(0x697c82),
    waterDeep: new THREE.Color(0x071317),
    waterShallow: new THREE.Color(0x183c3d),
    bloomStrength: 0.11,
    bloomRadius: 0.32,
    bloomThreshold: 1.02,
    exposure: 0.96,
    gradeTint: new THREE.Vector3(0.96, 1.00, 1.02),
  },
];

// ============================================================================
// CUSTOM CINEMATIC COLOR GRADING + FILM VIGNETTE PASS (NaN-Safe Mobile Guard!)
// ============================================================================
const CinematicGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTint: { value: new THREE.Vector3(1.02, 1.0, 0.98) },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.10 },
    uVignette: { value: 0.28 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 uTint;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec3 col = clamp(texture2D(tDiffuse, vUv).rgb, vec3(0.0), vec3(4.0));
      // Subtle filmic contrast & saturation boost
      col = (col - 0.5) * uContrast + 0.5;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col *= uTint;
      // Soft cinema vignette
      vec2 d = (vUv - 0.5) * vec2(1.15, 1.0);
      float vig = 1.0 - dot(d, d) * uVignette;
      col *= clamp(vig, 0.58, 1.0);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

// ============================================================================
// MAIN AAA ENGINE CLASS
// ============================================================================
class MaritimeEngine3D {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.cb = callbacks || {};

    this.active = false;
    this.showroomMode = false;
    this.stormMode = false;
    this.stormDone = false;
    this.stormMaxKnots = 0;
    this.stormGoalZ = -155;
    this.stormCliffs = [];
    this.stormWaterspout = null;
    this.stormBolt = null;
    this.stage = 6;
    this.lightingMode = 1; // 1 = ☀️ JOUR default (varied automatically per port arrival!)
    this._appliedLightingMode = -1;
    this.cameraMode = 'chase'; // 'chase' | 'bridge' | 'berth' | 'drone'
    this.orbitYaw = 0.14;
    this.orbitPitch = 0.29;
    this.orbitZoom = 1.0;
    this.userOrbiting = false;
    this.useDirectRender = false;
    this.contextLost = false;
    this.time = 0;
    this.beamAngle = 1.48;
    this.lightning = 0;
    this.nextLightning = 9.0;
    this.shake = 0;
    this.invuln = 0;

    this.mission = null;
    this.shipClass = window.CAP_DATA.getShipClass('trawler');
    this.port = window.CAP_DATA.getPort('marseille');
    this.showroomLiveryId = 'navy';
    this.showroomFlagId = 'fr';
    this.showroomShipName = 'CAP NOIR';
    this.sessionStats = { elapsed: 0, thrusterSec: 0, maxImpactCmS: 0 };

    // 3-DOF Hydrodynamic Vessel State
    this.boat = {
      x: 0, y: 0, z: 0,
      yaw: 0, pitch: 0, roll: 0,
      u: 0, v: 0, r: 0,
      throttlePort: 0, throttleStbd: 0,
      rudderTarget: 0, rudderDeg: 0,
      bowThruster: 0, sternThruster: 0,
      hull: 100, damageTaken: 0, moored: false,
    };

    this.harbor = { x: 0, z: -165, berthX: -32, berthZ: -170, berthHalfX: 5, berthHalfZ: 12, colliders: [] };
    this.lighthouse = { x: 64, z: -123 };
    this.buoys = [];
    this.rocks = [];
    this.particles = [];
    this.smokeParticles = [];
    this.tugAssistActive = false;
    this.tugOrder = 'auto'; // 'auto' | 'push_quay' | 'pull_off' | 'brake'
    this.tugWorld = { x: 0, z: 0, yaw: 0, init: false };
    this.tugWarnCd = 0;
    this.tugMesh = null;
    this.trafficAI = { x: -115, z: -64, yaw: -Math.PI * 0.5, speed: 3.4, dir: 1, mode: 'cruise', signalCd: 0 };
    this.pilotAI = { x: 18, z: -102, yaw: 0 };

    this._initThree();
    this._initSky();
    this._initOcean();
    this._initWeatherAndFX();
    this._initMooringLines();
    this._bindOrbitCamera();
    this._applyLightingMode(this.lightingMode);
    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  // ==========================================================================
  // INITIALIZE THREE.JS RENDERER, HDR COMPOSER, SHADOWS & ENV MAPS
  // ==========================================================================
  _initThree() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    const isMobile = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Bulletproof Mobile WebGL Context-Lost Recovery (Prevents permanent black screen!)
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    }, false);
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.useDirectRender = true; // Safe direct render after context restore
      this._appliedLightingMode = -1;
      this._resize();
    }, false);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x7c5a5c, 0.00145);

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.5, 1600);

    // Pre-generate instant PMREM fallback maps, then hot-upgrade to REAL Poly Haven 32-bit float .hdr IBL!
    this.envMaps = [
      createSkyEnvMap(this.renderer, 0),
      createSkyEnvMap(this.renderer, 1),
      createSkyEnvMap(this.renderer, 2),
    ];
    this._loadRealHDRIs();

    // Primary Sun / Moon Directional Light with crisp 2048px PCFSoft Shadows!
    this.sunLight = new THREE.DirectionalLight(0xffb468, 3.1);
    this.sunLight.castShadow = true;
    const shadowRes = isMobile ? 1536 : 2048;
    this.sunLight.shadow.mapSize.width = shadowRes;
    this.sunLight.shadow.mapSize.height = shadowRes;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 260;
    this.sunLight.shadow.camera.left = -65;
    this.sunLight.shadow.camera.right = 65;
    this.sunLight.shadow.camera.top = 65;
    this.sunLight.shadow.camera.bottom = -65;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Sky-to-Sea Hemisphere Bounce Fill Light
    this.hemiLight = new THREE.HemisphereLight(0x6e88b8, 0x1f2d3e, 1.05);
    this.scene.add(this.hemiLight);

    // Subtle Cool Rim Fill Light for Showroom & Hero Silhouette separation!
    this.rimLight = new THREE.DirectionalLight(0x6aa8e8, 0.85);
    this.rimLight.position.set(-40, 22, 45);
    this.scene.add(this.rimLight);

    // Dynamic Scene Containers
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);
    this.shipContainer = new THREE.Group();
    this.scene.add(this.shipContainer);
    this.currentShipMesh = null;
    this.harborMesh = null;
    this.lighthouseMesh = null;
    this.buoyMeshes = [];
    this.rockMeshes = [];
    this.harborCache = new Map();

    // Real HDR Post-Processing Composer WITH WebGL2 4x MSAA Anti-Aliasing (ZERO jagged ship edges!)
    const w = Math.max(2, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(2, this.canvas.clientHeight || window.innerHeight);
    let msaaTarget = null;
    try {
      if (this.renderer.capabilities.isWebGL2) {
        msaaTarget = new THREE.WebGLRenderTarget(w, h, {
          type: THREE.HalfFloatType,
          samples: 4,
        });
      }
    } catch {
      msaaTarget = null;
    }
    this.composer = msaaTarget ? new EffectComposer(this.renderer, msaaTarget) : new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.42, 0.55, 0.78);
    this.composer.addPass(this.bloomPass);

    this.gradingPass = new ShaderPass(CinematicGradingShader);
    this.composer.addPass(this.gradingPass);
  }

  _loadRealHDRIs() {
    const urls = ['./assets/hdri/sunset.hdr', './assets/hdri/day.hdr', './assets/hdri/night.hdr'];
    const rgbe = new RGBELoader();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    const tasks = urls.map((url, idx) => new Promise((resolve) => {
      rgbe.load(
        url,
        (tex) => {
          try {
            const rt = pmrem.fromEquirectangular(tex);
            tex.dispose();
            const old = this.envMaps[idx];
            this.envMaps[idx] = rt.texture;
            if (old && old.dispose) old.dispose();
            if (this.lightingMode === idx && this.scene) {
              this.scene.environment = this.envMaps[idx];
            }
          } catch (e) {
            console.warn('HDRI PMREM failed:', url, e);
          }
          resolve(true);
        },
        undefined,
        () => resolve(false)
      );
    }));
    this.hdriReadyPromise = Promise.all(tasks).then(() => {
      pmrem.dispose();
      return true;
    });
  }

  // ==========================================================================
  // ATMOSPHERIC SKY DOME + VOLUMETRIC DRIFTING CLOUDS + GLOWING SUN/MOON
  // ==========================================================================
  _initSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: MOODS[0].sunDir.clone() },
        uTopCol: { value: MOODS[0].skyTop.clone() },
        uMidCol: { value: MOODS[0].skyMid.clone() },
        uHorizCol: { value: MOODS[0].skyHoriz.clone() },
        uSunCol: { value: MOODS[0].sunColor.clone() },
        uNightFactor: { value: 0.0 },
        uStormFactor: { value: 0.0 },
        uLightning: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uTopCol;
        uniform vec3 uMidCol;
        uniform vec3 uHorizCol;
        uniform vec3 uSunCol;
        uniform float uNightFactor;
        uniform float uStormFactor;
        uniform float uLightning;
        varying vec3 vDir;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                     mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        float fbm(vec2 p) {
          mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
          float v = 0.0, a = 0.52;
          for (int i = 0; i < 5; i++) { v += a * noise(p); p = rot * p * 2.06 + vec2(13.7, -9.2); a *= 0.5; }
          return v;
        }

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          // Physical Rayleigh sky gradient with warm/cool atmospheric horizon haze belt
          vec3 col = mix(uHorizCol, uMidCol, pow(h, 0.36));
          col = mix(col, uTopCol, pow(h, 0.96));

          // Sun / Moon Disk & Atmospheric Mie Forward-Scattering Halo (dimmed under hurricane overcast!)
          vec3 sunN = normalize(uSunDir);
          float sDot = max(dot(d, sunN), 0.0);
          float clearSky = 1.0 - uStormFactor * 0.92;
          float mieHalo = pow(sDot, 5.0) * (0.42 - 0.28 * uNightFactor) * (1.0 - h * 0.45) * (1.0 - uStormFactor * 0.55);
          float sunGlow = pow(sDot, 56.0) * (0.95 - 0.48 * uNightFactor) * clearSky;
          float sunDisk = smoothstep(0.9985, 0.9994, sDot) * (2.6 - 1.3 * uNightFactor) * clearSky;
          col += uSunCol * (mieHalo + sunGlow + sunDisk);

          // Dual-Layer Photorealistic Clouds: High Wispy Cirrus + Volumetric Self-Shadowed Cumulus/Storm Shelf!
          if (d.y > 0.012) {
            float invH = 1.0 / (d.y + 0.19);
            // 1) High wispy cirrus veil
            vec2 cirUv = d.xz * invH * 0.72 + vec2(uTime * 0.004, -uTime * 0.002);
            float cir = smoothstep(0.54, 0.82, fbm(cirUv * 2.1 + vec2(fbm(cirUv), 0.0)));
            vec3 cirCol = mix(uMidCol * 1.15, uSunCol * 1.12, 0.45 + 0.55 * pow(sDot, 2.0));
            cirCol = mix(cirCol, vec3(0.08, 0.13, 0.20), uNightFactor * 0.88);
            col = mix(col, cirCol, cir * 0.26 * smoothstep(0.015, 0.22, d.y));

            // 2) Lower volumetric marine cumulus / brooding hurricane anvil deck!
            float stormSpeed = 1.0 + uStormFactor * 2.8;
            vec2 cUv = d.xz * invH * (1.05 + uStormFactor * 0.25) + vec2(uTime * 0.0085 * stormSpeed, uTime * 0.0042 * stormSpeed);
            float dens = fbm(cUv * 1.35 + vec2(fbm(cUv * 0.85) * 0.55 * uStormFactor, 0.0));
            float densTowardSun = fbm(cUv * 1.35 + normalize(sunN.xz + vec2(0.001)) * 0.14);
            float cLo = mix(0.46, 0.22, uStormFactor);
            float cHi = mix(0.78, 0.64, uStormFactor);
            float cMask = smoothstep(cLo, cHi, dens) * smoothstep(0.012, 0.16, d.y);
            float sunLit = clamp((dens - densTowardSun) * 2.8 + 0.58, 0.0, 1.0);
            float silverLining = pow(sDot, 6.0) * (1.0 - cMask * 0.55) * 0.55 * (1.0 - uStormFactor * 0.45);
            vec3 cloudDark = mix(uMidCol * 0.62, uHorizCol * 0.68, 0.35);
            vec3 cloudBright = mix(vec3(0.98, 0.99, 1.0), uSunCol * 1.18, 0.55);
            vec3 cloudCol = mix(cloudDark, cloudBright, sunLit) + uSunCol * silverLining;
            cloudCol = mix(cloudCol, vec3(0.07, 0.12, 0.19), uNightFactor * 0.88);
            // Brooding slate-charcoal storm clouds with bright silver-cyan rifts & thunderhead underside!
            vec3 stormDark = vec3(0.08, 0.13, 0.17);
            vec3 stormMid = vec3(0.24, 0.34, 0.39);
            vec3 stormRim = vec3(0.50, 0.62, 0.67);
            vec3 stormCloud = mix(stormDark, mix(stormMid, stormRim, sunLit), smoothstep(0.22, 0.85, sunLit));
            cloudCol = mix(cloudCol, stormCloud, uStormFactor);
            col = mix(col, cloudCol, cMask * mix(0.76, 0.94, uStormFactor));
          }

          // Soft Marine Horizon Atmospheric Mist Belt (seamless sea-to-sky transition!)
          float mistBelt = pow(1.0 - h, mix(9.0, 4.2, uStormFactor));
          col = mix(col, uHorizCol * (1.0 - uNightFactor * 0.25), mistBelt * mix(0.52, 0.84, uStormFactor));

          // Crisp stars on clear upper night sky (hidden in storm!)
          if (uNightFactor > 0.5 && uStormFactor < 0.2 && d.y > 0.15) {
            vec2 sUv = floor(d.xz / (d.y + 0.05) * 165.0);
            float st = step(0.9962, hash(sUv)) * smoothstep(0.15, 0.55, d.y);
            col += vec3(0.78, 0.90, 1.0) * st * 0.68;
          }

          // Dramatic Storm / Night Lightning Flash illuminating clouds from within!
          float flashMask = max(uNightFactor, uStormFactor);
          col += vec3(0.32, 0.42, 0.54) * uLightning * flashMask * (0.28 + 0.58 * h);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(950, 32, 20), this.skyMat);
    this.scene.add(this.skyDome);
  }

  // ==========================================================================
  // PHOTOREALISTIC GERSTNER + DUAL-NORMAL-MAP OCEAN + MULTI-LIGHT REFLECTIONS
  // ==========================================================================
  _initOcean() {
    // Non-linear distance-warped high-density ocean mesh: sub-meter smooth waves near ship/camera, 650m to horizon!
    const geo = new THREE.PlaneGeometry(2, 2, 176, 176);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const ux = pos.getX(i); // -1 .. +1
      const uz = pos.getZ(i); // -1 .. +1
      const wx = Math.sign(ux) * (0.24 * Math.abs(ux) + 0.76 * Math.pow(Math.abs(ux), 2.35)) * 650;
      const wz = Math.sign(uz) * (0.24 * Math.abs(uz) + 0.76 * Math.pow(Math.abs(uz), 2.35)) * 650;
      pos.setXYZ(i, wx, 0, wz);
    }
    pos.needsUpdate = true;

    // Prepare 10 dynamic point-light slots for sparkling water reflections (buoys, lighthouse, deck lights!)
    const lightPos = [];
    const lightCol = [];
    for (let i = 0; i < 10; i++) {
      lightPos.push(new THREE.Vector4(0, -100, 0, 0));
      lightCol.push(new THREE.Vector3(0, 0, 0));
    }

    // Prepare 12 Storm Sea-Stack Cliff Surf Collars (world x, z, radius, active)
    const cliffPos = [];
    for (let i = 0; i < 12; i++) {
      cliffPos.push(new THREE.Vector4(0, 0, 10, 0));
    }

    this.oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWaveScale: { value: 0.45 },
        uStormFactor: { value: 0.0 },
        uHarborPos: { value: new THREE.Vector2(0, -165) },
        uSunDir: { value: MOODS[0].sunDir.clone() },
        uSunCol: { value: MOODS[0].sunColor.clone() },
        uSkyHoriz: { value: MOODS[0].skyHoriz.clone() },
        uSkyTop: { value: MOODS[0].skyTop.clone() },
        uWaterDeep: { value: MOODS[0].waterDeep.clone() },
        uWaterShallow: { value: MOODS[0].waterShallow.clone() },
        uFogColor: { value: MOODS[0].fogColor.clone() },
        uFogDensity: { value: MOODS[0].fogDensity },
        uBoatPos: { value: new THREE.Vector3(0, 0, 0) },
        uBoatForward: { value: new THREE.Vector2(0, -1) },
        uBoatSize: { value: new THREE.Vector2(16, 5) },
        uBoatSpeed: { value: 0 },
        uThrusters: { value: new THREE.Vector2(0, 0) },
        uWindDir: { value: new THREE.Vector2(0.8, 0.6) },
        uWindStrength: { value: 0.35 },
        uLightPos: { value: lightPos },
        uLightCol: { value: lightCol },
        uCliffPos: { value: cliffPos },
      },
      vertexShader: `
        uniform float uTime;
        uniform float uWaveScale;
        uniform float uStormFactor;
        uniform vec2 uHarborPos;
        varying vec3 vWorldPos;
        varying vec3 vWaveNormal;
        varying float vCrest;
        varying float vCalm;

        float calcCalm(vec2 p) {
          float d = length(p - uHarborPos);
          float t = clamp((d - 42.0) / 52.0, 0.0, 1.0);
          return 0.10 + 0.90 * (t * t * (3.0 - 2.0 * t));
        }

        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float calm = calcCalm(wp.xz);
          if (uStormFactor > 0.01) {
            float tPass = clamp((wp.z - (uHarborPos.y - 10.0)) / 360.0, 0.0, 1.0);
            float stormCalm = 0.22 + 0.78 * (tPass * tPass * (3.0 - 2.0 * tPass));
            calm = mix(calm, stormCalm, uStormFactor);
          }
          float sc = uWaveScale * calm;
          vCalm = calm;

          // 5 Synchronized Gerstner Waves
          vec2 dirs[5];
          dirs[0] = vec2( 0.86,  0.51);
          dirs[1] = vec2(-0.58,  0.81);
          dirs[2] = vec2( 0.24, -0.97);
          dirs[3] = vec2(-0.92, -0.39);
          dirs[4] = vec2( 0.45,  0.89);
          float steeps[5];
          steeps[0] = 0.22; steeps[1] = 0.18; steeps[2] = 0.14; steeps[3] = 0.11; steeps[4] = 0.08;
          float wls[5];
          wls[0] = 34.0; wls[1] = 22.0; wls[2] = 14.2; wls[3] = 9.0; wls[4] = 5.6;

          float y = 0.0;
          float nx = 0.0, nz = 0.0;
          vec2 horizShift = vec2(0.0);
          for (int i = 0; i < 5; i++) {
            float k = 6.2831853 / wls[i];
            float c = sqrt(9.81 / k) * 0.86;
            float f = k * (dot(dirs[i], wp.xz) - c * uTime);
            float a = (steeps[i] * sc) / k;
            y += a * sin(f);
            float cf = cos(f) * steeps[i] * sc;
            nx -= dirs[i].x * cf;
            nz -= dirs[i].y * cf;
          }

          // Towering Hurricane Swells (58m wall + 31m cross + 17.5m breaking chop w/ trochoidal sharpening!)
          if (uStormFactor > 0.01) {
            float sMask = uStormFactor * calm;
            vec2 d1 = vec2(0.12, 0.992);
            float k1 = 6.2831853 / 58.0;
            float c1 = sqrt(9.81 / k1) * 0.96;
            float f1 = k1 * (dot(d1, wp.xz) - c1 * uTime);
            float st1 = 0.48 * sMask;
            float a1 = st1 / k1;
            y += a1 * sin(f1);
            horizShift += d1 * (a1 * 0.46 * cos(f1));
            nx -= d1.x * cos(f1) * st1;
            nz -= d1.y * cos(f1) * st1;

            vec2 d2 = vec2(-0.54, 0.84);
            float k2 = 6.2831853 / 31.0;
            float c2 = sqrt(9.81 / k2) * 0.92;
            float f2 = k2 * (dot(d2, wp.xz) - c2 * uTime);
            float st2 = 0.30 * sMask;
            float a2 = st2 / k2;
            y += a2 * sin(f2);
            horizShift += d2 * (a2 * 0.38 * cos(f2));
            nx -= d2.x * cos(f2) * st2;
            nz -= d2.y * cos(f2) * st2;

            vec2 d3 = vec2(0.62, 0.78);
            float k3 = 6.2831853 / 17.5;
            float c3 = sqrt(9.81 / k3) * 0.90;
            float f3 = k3 * (dot(d3, wp.xz) - c3 * uTime);
            float st3 = 0.21 * sMask;
            float a3 = st3 / k3;
            y += a3 * sin(f3);
            horizShift += d3 * (a3 * 0.28 * cos(f3));
            nx -= d3.x * cos(f3) * st3;
            nz -= d3.y * cos(f3) * st3;
          }

          wp.xz += horizShift;
          wp.y = y;
          vWorldPos = wp.xyz;
          vWaveNormal = normalize(vec3(nx, 1.0, nz));
          float crestScale = mix(1.45, 0.23, uStormFactor);
          vCrest = clamp((y + uStormFactor * 0.35) * crestScale, 0.0, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uStormFactor;
        uniform vec3 uSunDir;
        uniform vec3 uSunCol;
        uniform vec3 uSkyHoriz;
        uniform vec3 uSkyTop;
        uniform vec3 uWaterDeep;
        uniform vec3 uWaterShallow;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform vec3 uBoatPos;
        uniform vec2 uBoatForward;
        uniform vec2 uBoatSize;
        uniform float uBoatSpeed;
        uniform vec2 uThrusters;
        uniform vec2 uWindDir;
        uniform float uWindStrength;
        uniform vec4 uLightPos[10];
        uniform vec3 uLightCol[10];
        uniform vec4 uCliffPos[12];

        varying vec3 vWorldPos;
        varying vec3 vWaveNormal;
        varying float vCrest;
        varying float vCalm;

        // 5-Octave Trochoidal Capillary Water Ripple Solver (crisp sunlit micro-facets, zero grid artifacts!)
        float waveNoise(vec2 p) {
          float a = sin(dot(p, vec2(0.84, 0.54))) * cos(dot(p, vec2(-0.48, 0.88)));
          float b = 0.54 * sin(dot(p, vec2(1.42, -1.16)) + a * 0.72);
          float c = 0.28 * cos(dot(p, vec2(-2.15, -1.63)) - b * 0.82);
          return a + b + c;
        }

        // High-frequency reticulated cellular ocean foam web (realistic Atlantic storm foam veins!)
        float foamWeb(vec2 p) {
          vec2 warp = vec2(waveNoise(p * 0.35 + vec2(uTime * 0.18, -uTime * 0.12)),
                           waveNoise(p * 0.35 + vec2(-uTime * 0.14, uTime * 0.22)));
          vec2 q = p + warp * 1.45;
          float r1 = 1.0 - abs(waveNoise(q * 0.78));
          float r2 = 1.0 - abs(waveNoise(q * 1.95 + vec2(2.4, -1.8)));
          float r3 = 1.0 - abs(waveNoise(q * 4.20 + vec2(-1.3, 3.1)));
          return smoothstep(0.54, 0.96, r1 * 0.45 + r2 * 0.36 + r3 * 0.26);
        }

        float microHeight(vec2 p, float detailFade) {
          vec2 p1 = p * 0.44 + vec2(uTime * 0.62, -uTime * 0.38);
          vec2 p2 = p * 1.06 + vec2(-uTime * 0.78, uTime * 0.56);
          vec2 p3 = p * 2.38 + vec2(uTime * 1.08, uTime * 0.74);
          float h = waveNoise(p1) * 0.48 + waveNoise(p2) * 0.28 + waveNoise(p3) * 0.16;
          if (detailFade > 0.02) {
            vec2 p4 = p * 5.20 + vec2(-uTime * 1.45, -uTime * 1.12);
            vec2 p5 = p * 10.60 + vec2(uTime * 1.95, -uTime * 1.65);
            h += (waveNoise(p4) * 0.085 + waveNoise(p5) * 0.042) * detailFade;
          }
          return h;
        }

        vec3 calcMicroNormal(vec2 p, float distFade, float detailFade, float gustBoost) {
          float e = 0.065;
          float h0 = microHeight(p, detailFade);
          float hx = microHeight(p + vec2(e, 0.0), detailFade);
          float hz = microHeight(p + vec2(0.0, e), detailFade);
          float strength = (0.28 + gustBoost * 0.14 + uStormFactor * 0.24) * distFade;
          return normalize(vec3((h0 - hx) * strength / e, 1.0, (h0 - hz) * strength / e));
        }

        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float dist = length(cameraPosition - vWorldPos);
          float distFade = clamp(1.0 - dist / 260.0, 0.14, 1.0);
          float detailFade = clamp(1.0 - dist / 95.0, 0.0, 1.0);
          // Visible moving wind gust patches ("risées") drifting across the water in real wind direction!
          vec2 gustUv = vWorldPos.xz * 0.042 - uWindDir * (uTime * (0.28 + uWindStrength * 0.45));
          float gustPatch = smoothstep(0.15, 0.92, waveNoise(gustUv)) * uWindStrength;
          vec3 microN = calcMicroNormal(vWorldPos.xz, distFade, detailFade, gustPatch);
          vec3 N = normalize(vec3(
            vWaveNormal.x + microN.x * 0.92,
            vWaveNormal.y,
            vWaveNormal.z + microN.z * 0.92
          ));

          // Physically-inspired Schlick Fresnel (grazing angles reflect overcast slate sky!)
          float NdotV = max(dot(N, V), 0.001);
          float fresnel = 0.04 + 0.96 * pow(1.0 - NdotV, 4.4);

          // Reflected Sky Color w/ Subtle Reflected Cloud Modulation!
          vec3 R = reflect(-V, N);
          float rY = clamp(R.y, 0.0, 1.0);
          vec3 skyRefl = mix(uSkyHoriz, uSkyTop, pow(rY, 0.48));
          float rCloud = smoothstep(0.35, 0.85, waveNoise(R.xz / (rY + 0.25) * 1.6 + vec2(uTime * 0.015, 0.0)));
          skyRefl = mix(skyRefl, mix(uSkyHoriz, uSunCol, 0.35), rCloud * 0.24 * (1.0 - rY * 0.5));

          // Deep Dark Atlantic Ocean Color + Subtle Natural Translucent Olive-Teal Crest Scattering!
          vec3 L = normalize(uSunDir);
          float sss = pow(max(dot(V, -L + N * 0.72), 0.0), 3.2) * (0.34 + 0.82 * vCrest);
          float stormCrestGlow = uStormFactor * smoothstep(0.32, 0.94, vCrest) * (0.40 + 0.40 * (1.0 - NdotV));
          float sunFacing = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
          vec3 waterBody = mix(uWaterDeep, uWaterShallow, clamp(vCrest * (0.50 + uStormFactor * 0.24) + sunFacing * 0.20, 0.0, 1.0));
          waterBody += vec3(0.06, 0.48, 0.56) * sss * (0.65 + 0.35 * max(L.y, 0.1)) * (1.0 - uStormFactor * 0.74);
          waterBody += vec3(0.04, 0.17, 0.15) * stormCrestGlow * 0.62;
          waterBody *= (1.0 - gustPatch * 0.16);

          vec3 col = mix(waterBody, skyRefl, clamp(fresnel * (0.94 - gustPatch * 0.12 - uStormFactor * 0.34), 0.06, 0.94));

          // Vessel Local Coordinates (used for Waterline Reflection, Contact AO, Wake & Thruster Wash!)
          vec2 rel = vWorldPos.xz - uBoatPos.xz;
          vec2 fwd = normalize(uBoatForward);
          vec2 right = vec2(-fwd.y, fwd.x);
          float along = dot(rel, fwd); // + forward, - aft
          float side = dot(rel, right);
          float halfL = uBoatSize.x * 0.5;
          float halfB = uBoatSize.y * 0.5;

          // REAL-TIME SHIP WATERLINE CONTACT AO & ELONGATED HULL WATER REFLECTION!
          float hullFoot = length(vec2(side / max(halfB * 1.42, 1.2), along / max(halfL * 1.06, 1.2)));
          float hullAO = smoothstep(0.84, 1.38, hullFoot);
          vec2 reflShift = -normalize(L.xz + vec2(0.001)) * (halfB * 0.75) + normalize(V.xz + vec2(0.001)) * (halfB * 0.42);
          vec2 relR = rel - reflShift;
          float rAlong = dot(relR, fwd);
          float rSide = dot(relR, right);
          float reflFoot = length(vec2(rSide / max(halfB * 1.85, 1.5), rAlong / max(halfL * 1.04, 1.5)));
          float reflRipple = 0.75 + 0.25 * waveNoise(vWorldPos.xz * 2.6 + vec2(uTime * 1.4, -uTime * 1.1));
          float hullReflDark = smoothstep(1.32, 0.72, reflFoot) * 0.46 * reflRipple;
          col *= mix(0.42, 1.0, hullAO) * (1.0 - hullReflDark);

          // Crisp Dual-Lobe GGX Diamond Sun / Moon Shimmering Glitter Path!
          vec3 H = normalize(L + V);
          float NdotH = max(dot(N, H), 0.0);
          float specDiamond = pow(NdotH, 680.0) * 3.10 * (1.0 - uStormFactor * 0.85);
          float specLiquid  = pow(NdotH, 92.0) * 0.40 * (1.0 - uStormFactor * 0.58);
          float specWide    = pow(NdotH, 18.0) * (0.08 + uStormFactor * 0.07);
          col += uSunCol * min(specDiamond + specLiquid + specWide, 2.25) * mix(0.28, 1.0, hullAO);

          // DYNAMIC MULTI-LIGHT SHIMMERING STREAKS ON WAVES (Buoys, Lighthouse, Ship Deck Floodlights!)
          vec3 lightAccum = vec3(0.0);
          for (int i = 0; i < 10; i++) {
            float inten = uLightPos[i].w;
            if (inten > 0.001) {
              vec3 toL = uLightPos[i].xyz - vWorldPos;
              float dL = length(toL);
              vec3 ld = toL / max(dL, 0.5);
              vec3 hL = normalize(ld + V);
              float glint = pow(max(dot(N, hL), 0.0), 120.0) * 1.55 + pow(max(dot(N, hL), 0.0), 20.0) * 0.09;
              float att = inten / (1.0 + dL * dL * 0.012);
              lightAccum += uLightCol[i] * min(glint * att, 0.98);
            }
          }
          col += min(lightAccum, vec3(1.20));

          // LACY CELLULAR BOW MOUSTACHE FOAM, KELVIN V-WAKE & SIDE THRUSTER WASH BOIL!
          float foam = 0.0;
          float foamCellA = waveNoise(vWorldPos.xz * 1.45 + vec2(uTime * 1.5, -uTime * 1.1));
          float foamCellB = waveNoise(vWorldPos.xz * 4.20 + vec2(-uTime * 2.1, uTime * 1.7));
          float lacyFoam = smoothstep(-0.22, 0.88, foamCellA * 0.62 + foamCellB * 0.42);

          // 1) Hull waterline splash collar (thick churning foam wrap around planing hull in storm!)
          float hullDist = length(vec2(side / max(halfB * (1.06 + uStormFactor * 0.36), 1.0), along / max(halfL * 1.06, 1.0)));
          float hullRing = smoothstep(1.32 + uStormFactor * 0.25, 0.96, hullDist) * smoothstep(0.68, 0.96, hullDist);
          foam += hullRing * (0.30 + (0.48 + uStormFactor * 0.42) * clamp(uBoatSpeed * 0.25, 0.0, 1.0)) * (0.40 + 0.60 * lacyFoam);

          // 1b) Dynamic White Bow-Wave Moustache Foam peeling off the stem at speed!
          if (uBoatSpeed > 0.35 && along < halfL * 1.18 && along > -halfL * 0.55) {
            float bowBack = max(0.0, halfL * 1.08 - along);
            float bowArm = halfB * 0.16 + bowBack * (0.38 + uStormFactor * 0.22);
            float bowBand = smoothstep(halfB * (0.36 + uStormFactor * 0.30) + bowBack * 0.14, 0.0, abs(abs(side) - bowArm));
            float bowFade = smoothstep(halfL * 1.75, 0.0, bowBack) * smoothstep(-0.2, 0.55, bowBack);
            float bowNoise = smoothstep(-0.15, 0.95, waveNoise(vec2(side * 1.6, bowBack * 1.2 - uTime * 5.2)) * 0.65 + foamCellB * 0.40);
            foam += bowBand * bowFade * clamp(uBoatSpeed * 0.36, 0.0, 1.0) * (0.42 + 0.58 * bowNoise) * (0.95 + uStormFactor * 0.42);
          }

          // 1c) Sideways Churning White-Turquoise Bow & Stern Thruster Wash Boil Jets!
          if (abs(uThrusters.x) > 0.05) {
            float jetDir = -sign(uThrusters.x);
            float jDist = side * jetDir - halfB * 0.72;
            float jAlong = abs(along - halfL * 0.64);
            if (jDist > -0.5 && jDist < 12.0 && jAlong < 4.5) {
              float plume = smoothstep(11.5, 0.0, jDist) * smoothstep(1.3 + jDist * 0.22, 0.0, jAlong);
              float boil = 0.45 + 0.55 * waveNoise(vec2(jDist * 1.8 - uTime * 7.8, jAlong * 2.0));
              foam += plume * boil * abs(uThrusters.x) * 0.94;
            }
          }
          if (abs(uThrusters.y) > 0.05) {
            float jetDir = -sign(uThrusters.y);
            float jDist = side * jetDir - halfB * 0.72;
            float jAlong = abs(along + halfL * 0.66);
            if (jDist > -0.5 && jDist < 12.0 && jAlong < 4.5) {
              float plume = smoothstep(11.5, 0.0, jDist) * smoothstep(1.3 + jDist * 0.22, 0.0, jAlong);
              float boil = 0.45 + 0.55 * waveNoise(vec2(jDist * 1.8 - uTime * 7.8, jAlong * 2.0));
              foam += plume * boil * abs(uThrusters.y) * 0.94;
            }
          }

          // 2) Churning White-Turquoise Propeller Wash & Wide Boiling Rooster-Tail Wake!
          if (along < -halfL * 0.55 && uBoatSpeed > 0.25) {
            float aftDist = -(along + halfL * 0.55);
            float wakeLen = clamp(uBoatSpeed * 12.5 + halfL * 1.8, 9.0, 155.0);
            float fadeAft = smoothstep(wakeLen, 0.0, aftDist);
            float propW = halfB * (0.58 + uStormFactor * 0.62) + aftDist * (0.14 + uStormFactor * 0.07);
            float propRibbon = smoothstep(propW, propW * 0.08, abs(side)) * fadeAft;
            float vArmX = halfB * 0.90 + aftDist * 0.36;
            float vArms = smoothstep(halfB * (0.48 + uStormFactor * 0.35) + aftDist * 0.11, 0.0, abs(abs(side) - vArmX)) * fadeAft;
            float fNoise = smoothstep(-0.22, 0.92, waveNoise(vec2(side * 1.1, aftDist * 0.78 - uTime * 6.0)) * 0.62 + foamCellB * 0.42);
            col = mix(col, mix(uWaterShallow, vec3(0.40, 0.58, 0.60), 0.55), propRibbon * clamp(uBoatSpeed * 0.24, 0.0, 0.72) * 0.58);
            foam += (propRibbon * (0.84 + uStormFactor * 0.38) + vArms * (0.68 + uStormFactor * 0.24)) * clamp(uBoatSpeed * 0.34, 0.0, 1.0) * (0.45 + 0.55 * fNoise);
          }

          // 3) Open-Sea Whitecap Foam Lace + Reticulated Cellular Atlantic Gale Foam Web!
          foam += smoothstep(0.62, 0.95, vCrest * vCalm) * 0.38 * lacyFoam;
          if (uStormFactor > 0.05) {
            float web = foamWeb(vWorldPos.xz * 0.24 + vec2(0.0, -uTime * 0.35));
            // Fine frothy lacy breaking crests + chaotic foam webbing streaming down wave flanks!
            float stormCrestFoam = smoothstep(0.42, 0.90, vCrest) * (0.28 + 0.78 * web);
            float flankWeb = smoothstep(0.16, 0.68, vCrest) * web * 0.48;
            float windStreaks = smoothstep(0.50, 0.94, waveNoise(vec2(vWorldPos.x * 0.46, vWorldPos.z * 0.10 - uTime * 2.2))) * 0.26;
            foam += (stormCrestFoam * 0.84 + flankWeb + windStreaks) * uStormFactor;

            // Boiling White Surf Collars crashing violently around every Coastal Cliff!
            for (int c = 0; c < 12; c++) {
              if (uCliffPos[c].w > 0.5) {
                float dC = length(vWorldPos.xz - uCliffPos[c].xy) - uCliffPos[c].z;
                if (dC < 16.0) {
                  float ring = smoothstep(15.5, 0.0, max(dC, 0.0));
                  float surfWave = 0.55 + 0.45 * sin(dC * 1.25 - uTime * 4.8 + foamCellA * 2.5);
                  foam += ring * surfWave * (0.55 + 0.55 * web) * 1.15;
                }
              }
            }
          }

          vec3 foamCol = mix(vec3(0.84, 0.93, 0.98), uSunCol * 0.62 + vec3(0.56), 0.44);
          foamCol = mix(foamCol, vec3(0.76, 0.81, 0.83), uStormFactor * 0.88);
          col = mix(col, foamCol, clamp(foam, 0.0, 0.92));

          // Seamless Exponential Atmospheric Mist + Soft Horizon Sky-Melt (ZERO razor horizon edge!)
          float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.55));
          float horizMelt = smoothstep(165.0, 560.0, dist);
          vec3 horizCol = mix(uFogColor, uSkyHoriz, 0.55);
          col = mix(col, horizCol, clamp(max(fogFactor, horizMelt * 0.94), 0.0, 1.0));

          gl_FragColor = vec4(clamp(col, vec3(0.0), vec3(2.8)), 1.0);
        }
      `,
    });

    this.oceanMesh = new THREE.Mesh(geo, this.oceanMat);
    this.oceanMesh.receiveShadow = false;
    this.scene.add(this.oceanMesh);
  }

  // ==========================================================================
  // CINEMA RAIN STREAKS (NIGHT STORM) & 3D THRUSTER/BOW SPRAY PARTICLES
  // ==========================================================================
  _initWeatherAndFX() {
    // 1) Falling Slanted Rain Streaks (420 in port rain, 900 fierce hurricane streaks in Storm Challenge!)
    const rainCount = 900;
    const rPos = new Float32Array(rainCount * 6);
    this.rainDrops = [];
    for (let i = 0; i < rainCount; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 64,
        y: Math.random() * 34,
        z: (Math.random() - 0.5) * 64,
        speed: 28 + Math.random() * 18,
      });
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0xc2cfd6,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);

    // 2) Spray, Stern Prop-Wash & Thruster Cavitation Wash Particle Pool (Normal harbor mode)
    const maxP = 420;
    this.maxParticles = maxP;
    const pPos = new Float32Array(maxP * 3);
    const pCol = new Float32Array(maxP * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
    this.sprayPoints = new THREE.Points(pGeo, new THREE.PointsMaterial({
      size: 3.8,
      map: getGlowSpriteTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    this.sprayPoints.frustumCulled = false;
    this.scene.add(this.sprayPoints);

    // 2b) Dedicated Photorealistic NormalBlending Cloudy Sea-Spray Plumes for Storm Mode (ZERO neon glow!)
    const sSprayGeo = new THREE.BufferGeometry();
    const ssPos = new Float32Array(maxP * 3);
    const ssCol = new Float32Array(maxP * 3);
    for (let i = 0; i < maxP; i++) ssPos[i * 3 + 1] = -999;
    sSprayGeo.setAttribute('position', new THREE.BufferAttribute(ssPos, 3));
    sSprayGeo.setAttribute('color', new THREE.BufferAttribute(ssCol, 3));
    this.stormSprayPoints = new THREE.Points(sSprayGeo, new THREE.PointsMaterial({
      size: 8.6,
      map: getSeaSprayTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.68,
      blending: THREE.NormalBlending,
      depthWrite: false,
    }));
    this.stormSprayPoints.frustumCulled = false;
    this.stormSprayPoints.visible = false;
    this.scene.add(this.stormSprayPoints);

    // 3) Soft Normal-Blended Funnel Exhaust Smoke Particle Pool!
    const maxS = 140;
    this.maxSmokeParticles = maxS;
    const sPos = new Float32Array(maxS * 3);
    const sCol = new Float32Array(maxS * 3);
    for (let i = 0; i < maxS; i++) sPos[i * 3 + 1] = -999;
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
    this.smokePoints = new THREE.Points(sGeo, new THREE.PointsMaterial({
      size: 4.4,
      map: getGlowSpriteTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0.44,
      blending: THREE.NormalBlending,
      depthWrite: false,
    }));
    this.smokePoints.frustumCulled = false;
    this.scene.add(this.smokePoints);
  }

  _initMooringLines() {
    this.mooringGroup = new THREE.Group();
    const ropeMat = new THREE.LineBasicMaterial({ color: 0xffe4a0, linewidth: 2 });
    this.mooringLines = [];
    for (let i = 0; i < 2; i++) {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
      const line = new THREE.Line(g, ropeMat);
      this.mooringGroup.add(line);
      this.mooringLines.push(line);
    }
    this.mooringGroup.visible = false;
    this.scene.add(this.mooringGroup);

    // Taut steel/nylon hawser towline connecting the 3D Assist Tugboat to our vessel!
    const towMat = new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.90 });
    const towGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
    this.tugTowLine = new THREE.Line(towGeo, towMat);
    this.tugTowLine.visible = false;
    this.tugTowLine.frustumCulled = false;
    this.scene.add(this.tugTowLine);
  }

  // ==========================================================================
  // APPLY LIGHTING MOOD (🌅 SOIR / ☀️ JOUR / 🌙 NUIT / ⛈️ OURAGAN)
  // ==========================================================================
  _applyLightingMode(mode) {
    const m = MOODS[mode] || MOODS[0];
    this._appliedLightingMode = mode;
    const isStorm = mode === 3;

    this.scene.environment = this.envMaps[mode] || this.envMaps[2];
    this.scene.fog.color.copy(m.fogColor);
    this.scene.fog.density = m.fogDensity;

    this.sunLight.color.copy(m.sunColor);
    this.sunLight.intensity = m.sunIntensity;
    this.hemiLight.color.copy(m.hemiSky);
    this.hemiLight.groundColor.copy(m.hemiGround);
    this.hemiLight.intensity = m.hemiIntensity;
    this.rimLight.intensity = this.showroomMode ? 1.35 : (isStorm ? 0.68 : mode === 2 ? 0.55 : 0.75);

    this.renderer.toneMappingExposure = m.exposure;
    this.bloomPass.strength = m.bloomStrength;
    this.bloomPass.radius = m.bloomRadius;
    this.bloomPass.threshold = m.bloomThreshold;
    this.gradingPass.uniforms.uTint.value.copy(m.gradeTint);
    this.gradingPass.uniforms.uSaturation.value = isStorm ? 0.72 : 1.10;
    this.gradingPass.uniforms.uContrast.value = isStorm ? 1.12 : 1.06;
    this.gradingPass.uniforms.uVignette.value = mode === 2 ? 0.44 : isStorm ? 0.36 : 0.26;

    // Update Sky uniforms
    this.skyMat.uniforms.uSunDir.value.copy(m.sunDir);
    this.skyMat.uniforms.uTopCol.value.copy(m.skyTop);
    this.skyMat.uniforms.uMidCol.value.copy(m.skyMid);
    this.skyMat.uniforms.uHorizCol.value.copy(m.skyHoriz);
    this.skyMat.uniforms.uSunCol.value.copy(m.sunColor);
    this.skyMat.uniforms.uNightFactor.value = mode === 2 ? 1.0 : 0.0;
    this.skyMat.uniforms.uStormFactor.value = isStorm ? 1.0 : 0.0;

    // Update Ocean uniforms
    this.oceanMat.uniforms.uSunDir.value.copy(m.sunDir);
    this.oceanMat.uniforms.uSunCol.value.copy(m.sunColor);
    this.oceanMat.uniforms.uSkyHoriz.value.copy(m.skyHoriz);
    this.oceanMat.uniforms.uSkyTop.value.copy(m.skyTop);
    this.oceanMat.uniforms.uWaterDeep.value.copy(m.waterDeep);
    this.oceanMat.uniforms.uWaterShallow.value.copy(m.waterShallow);
    this.oceanMat.uniforms.uFogColor.value.copy(m.fogColor);
    this.oceanMat.uniforms.uFogDensity.value = m.fogDensity;
    this.oceanMat.uniforms.uStormFactor.value = isStorm ? 1.0 : 0.0;

    // Update dynamic lighting intensities on active ship, harbor & lighthouse
    if (this.currentShipMesh && this.currentShipMesh.userData.updateLighting) {
      this.currentShipMesh.userData.updateLighting(mode);
    }
    if (this.harborMesh && this.harborMesh.userData.updateLighting) {
      this.harborMesh.userData.updateLighting(mode);
    }
    if (this.lighthouseMesh && this.lighthouseMesh.userData.updateLighting) {
      this.lighthouseMesh.userData.updateLighting(mode);
    }
    if (this.tugMesh && this.tugMesh.userData && this.tugMesh.userData.updateLighting) {
      this.tugMesh.userData.updateLighting(mode);
    }
  }

  // ==========================================================================
  // REBUILD ACTIVE 3D SHIP MODEL (OR LIVE-UPDATE NAME!)
  // ==========================================================================
  _mountShip(shipClass, liveryId, shipName, flagId = 'fr', forceRebuild = false) {
    const liveryHex = getLiveryHex(liveryId);
    const fl = flagId || 'fr';
    if (
      !forceRebuild &&
      this.currentShipMesh &&
      this.currentShipMesh.userData.shipClassId === shipClass.id &&
      this.currentShipMesh.userData.liveryHex === liveryHex
    ) {
      if (this.currentShipMesh.userData.updateName) this.currentShipMesh.userData.updateName(shipName);
      if (this.currentShipMesh.userData.setFlag) this.currentShipMesh.userData.setFlag(fl);
      return;
    }
    if (this.currentShipMesh) {
      this.shipContainer.remove(this.currentShipMesh);
      if (this.currentShipMesh.userData.dispose) this.currentShipMesh.userData.dispose();
    }
    this.currentShipMesh = createShip3D(shipClass, liveryHex, shipName, { flagId: fl });
    this.currentShipMesh.userData.updateLighting(this.lightingMode);
    this.shipContainer.add(this.currentShipMesh);

    // Load custom user-imported .glb (IndexedDB) OR our bundled 20,000-triangle CC0 PBR .glb ship!
    const token = (this._mountToken = (this._mountToken || 0) + 1);
    this._pendingMountPromise = (async () => {
      try {
        let raw = null;
        let rotY = 0;
        let draftFrac = 0.16;
        let aspectScale = [1, 1, 1];
        const customBuf = await loadCustomGLB(shipClass.id);
        if (customBuf) {
          raw = await parseGLBArrayBuffer(customBuf);
        } else {
          const entry = await getBundledGLBEntry(shipClass.id);
          if (entry && entry.url) {
            rotY = entry.rotY || 0;
            draftFrac = entry.draftFrac !== undefined ? entry.draftFrac : 0.16;
            if (Array.isArray(entry.aspectScale)) aspectScale = entry.aspectScale;
            raw = await loadBundledGLBScene(entry.url);
          }
        }
        if (!raw || token !== this._mountToken) return false;
        const extMesh = normalizeExternalShipModel(raw, shipClass, { rotY, draftFrac, aspectScale, flagId: fl });
        extMesh.userData.shipClassId = shipClass.id;
        extMesh.userData.liveryHex = liveryHex;
        extMesh.userData.updateLighting(this.lightingMode);
        if (this.currentShipMesh) {
          this.shipContainer.remove(this.currentShipMesh);
          if (this.currentShipMesh.userData.dispose) this.currentShipMesh.userData.dispose();
        }
        this.currentShipMesh = extMesh;
        this.shipContainer.add(this.currentShipMesh);
        if (this.cb && typeof this.cb.onExternalModelState === 'function') {
          this.cb.onExternalModelState(shipClass.id, true);
        }
        return true;
      } catch (err) {
        console.warn('GLB load fallback to built-in 3D:', err);
        return false;
      }
    })();
  }

  async waitForShipReady() {
    if (this.hdriReadyPromise) await this.hdriReadyPromise;
    if (this._pendingMountPromise) await this._pendingMountPromise;
    await waitForHarborPropsReady();
    return true;
  }

  async importCustomGLB(shipClass, arrayBuffer) {
    // Validate parse first so corrupted files never get stored
    await parseGLBArrayBuffer(arrayBuffer.slice(0));
    await saveCustomGLB(shipClass.id, arrayBuffer);
    this._mountShip(shipClass, this.showroomLiveryId, this.showroomShipName, this.showroomFlagId, true);
    return true;
  }

  async resetCustomGLB(shipClass) {
    await deleteCustomGLB(shipClass.id);
    this._mountShip(shipClass, this.showroomLiveryId, this.showroomShipName, this.showroomFlagId, true);
    if (this.cb && typeof this.cb.onExternalModelState === 'function') {
      this.cb.onExternalModelState(shipClass.id, false);
    }
    return true;
  }

  async hasCustomGLB(classId) {
    const buf = await loadCustomGLB(classId);
    return !!buf;
  }

  // ==========================================================================
  // TOUCH / MOUSE 360° ORBIT + PINCH ZOOM CAMERA (Close Inspection Supported!)
  // ==========================================================================
  _bindOrbitCamera() {
    let dragging = false, lx = 0, ly = 0, pinchDist = 0;
    const el = this.canvas;
    const isInteractive = () => this.active && (this.showroomMode || this.cameraMode !== 'drone');

    el.addEventListener('pointerdown', (e) => {
      if (!isInteractive()) return;
      dragging = true; this.userOrbiting = true;
      lx = e.clientX; ly = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      this.orbitYaw -= dx * 0.0085;
      this.orbitPitch = Math.max(0.06, Math.min(1.18, this.orbitPitch + dy * 0.0065));
    });
    window.addEventListener('pointerup', () => { dragging = false; this.userOrbiting = false; });
    window.addEventListener('pointercancel', () => { dragging = false; this.userOrbiting = false; });

    el.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) {
        pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      }
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && isInteractive()) {
        const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        if (pinchDist > 10) {
          this.orbitZoom = Math.max(0.38, Math.min(2.1, this.orbitZoom * (pinchDist / d)));
        }
        pinchDist = d;
      }
    }, { passive: true });
    el.addEventListener('wheel', (e) => {
      if (!isInteractive()) return;
      e.preventDefault();
      this.orbitZoom = Math.max(0.38, Math.min(2.1, this.orbitZoom * (1 + Math.sign(e.deltaY) * 0.08)));
    }, { passive: false });
  }

  _resize() {
    const w = Math.max(2, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(2, this.canvas.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
  }

  // ==========================================================================
  // PUBLIC API: LIVE 3D CINEMATIC TITLE SCREEN SHOWCASE!
  // ==========================================================================
  startTitleShowcase({ shipClass, liveryId, shipName, flagId }) {
    this._clearStormState();
    this.showroomMode = true;
    this.titleMode = true;
    this.active = true;
    this.shipClass = shipClass;
    this.showroomLiveryId = liveryId || 'navy';
    this.showroomFlagId = flagId || this.showroomFlagId || 'fr';
    this.showroomShipName = shipName || shipClass.name.toUpperCase();
    this.port = { windKnots: 9, windDir: 0.9, waveScale: 0.26, hasRain: false };
    this.orbitYaw = 2.38; // Dramatic 3/4 bow hero angle
    this.orbitPitch = 0.18;
    this.orbitZoom = 0.94;

    this.boat = {
      x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0,
      u: 6.2, v: 0, r: 0, throttlePort: 0.55, throttleStbd: 0.55,
      rudderTarget: 0, rudderDeg: 0, bowThruster: 0, sternThruster: 0,
      hull: 100, damageTaken: 0, moored: false,
    };
    this.harbor = { x: 0, z: -600, berthX: 0, berthZ: -600, berthHalfX: 5, berthHalfZ: 10, colliders: [] };
    this.buoys = [];
    this.particles = [];
    this.smokeParticles = [];
    this.tugAssistActive = false;
    if (this.tugMesh) this.tugMesh.visible = false;
    this.worldGroup.visible = false;
    this.mooringGroup.visible = false;
    this.rainLines.visible = false;

    this._mountShip(shipClass, this.showroomLiveryId, this.showroomShipName, this.showroomFlagId);
    this._applyLightingMode(this.lightingMode);
    this._resize();
  }

  // ==========================================================================
  // PUBLIC API: 360° INTERACTIVE SHIPYARD SHOWROOM!
  // ==========================================================================
  startShowroom({ shipClass, liveryId, shipName, flagId }) {
    this._clearStormState();
    this.showroomMode = true;
    this.titleMode = false;
    this.active = true;
    this.shipClass = shipClass;
    this.showroomLiveryId = liveryId || 'navy';
    this.showroomFlagId = flagId || this.showroomFlagId || 'fr';
    this.showroomShipName = shipName || shipClass.name.toUpperCase();
    this.port = { windKnots: 6, windDir: 1.0, waveScale: 0.16, hasRain: false };
    this.orbitYaw = 0.68; // Glorious 3/4 bow-quarter hero angle!
    this.orbitPitch = 0.21;
    this.orbitZoom = 0.96;

    this.boat = {
      x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0,
      u: 0, v: 0, r: 0, throttlePort: 0, throttleStbd: 0,
      rudderTarget: 0, rudderDeg: 0, bowThruster: 0, sternThruster: 0,
      hull: 100, damageTaken: 0, moored: false,
    };
    this.harbor = { x: 0, z: -600, berthX: 0, berthZ: -600, berthHalfX: 5, berthHalfZ: 10, colliders: [] };
    this.buoys = [];
    this.particles = [];
    this.smokeParticles = [];
    this.tugAssistActive = false;
    if (this.tugMesh) this.tugMesh.visible = false;
    this.worldGroup.visible = false;
    this.mooringGroup.visible = false;
    this.rainLines.visible = false;

    this._mountShip(shipClass, this.showroomLiveryId, this.showroomShipName, this.showroomFlagId);
    this._applyLightingMode(this.lightingMode);
    this._resize();
  }

  setShowroomShip(shipClass, liveryId, shipName, flagId) {
    if (shipClass) this.shipClass = shipClass;
    if (liveryId) this.showroomLiveryId = liveryId;
    if (flagId) this.showroomFlagId = flagId;
    if (shipName !== undefined) this.showroomShipName = shipName;
    this._mountShip(this.shipClass, this.showroomLiveryId, this.showroomShipName, this.showroomFlagId);
  }

  setShowroomFlag(flagId) {
    this.showroomFlagId = flagId || 'fr';
    if (this.currentShipMesh && this.currentShipMesh.userData.setFlag) {
      this.currentShipMesh.userData.setFlag(this.showroomFlagId);
    }
  }

  setShowroomName(shipName) {
    this.showroomShipName = shipName || this.shipClass.name.toUpperCase();
    if (this.currentShipMesh && this.currentShipMesh.userData.updateName) {
      this.currentShipMesh.userData.updateName(this.showroomShipName);
    }
  }

  // ==========================================================================
  // PUBLIC API: 3D PORT APPROACH & MANUAL BRIDGE DOCKING SESSION!
  // ==========================================================================
  startDockingSession({ ship, shipClass, port, contract }) {
    this._clearStormState();
    this.showroomMode = false;
    this.titleMode = false;
    this.mission = { ship, shipClass, port, contract };
    this.shipClass = shipClass;
    this.port = port;
    this.active = true;
    this.cameraMode = 'chase';
    this.orbitYaw = 0.14; // Elevated 3/4 hero chase angle with unobstructed view straight ahead!
    this.orbitPitch = 0.29;
    this.orbitZoom = 1.0;
    this.particles = [];
    this.smokeParticles = [];
    this.tugAssistActive = false;
    this.tugOrder = 'auto';
    this.tugWorld = { x: 0, z: 0, yaw: 0, init: false };
    this.tugWarnCd = 0;
    if (this.tugMesh) this.tugMesh.visible = false;
    this.shake = 0;
    this.invuln = 0;
    this.sessionStats = { elapsed: 0, thrusterSec: 0, maxImpactCmS: 0 };

    const hx = 0, hz = -165;
    // Initialize RIPAM-compliant outer roadstead traffic (eastbound or westbound crossing outside channel!)
    const startFromWest = Math.random() < 0.55;
    this.trafficAI = {
      x: startFromWest ? -115 : 115,
      z: startFromWest ? -64 : -54, // world Z outside harbor entrance (-120)
      yaw: startFromWest ? -Math.PI * 0.5 : Math.PI * 0.5, // ship bow is -Z => -PI/2 faces +X (East), +PI/2 faces -X (West)
      speed: 3.3,
      dir: startFromWest ? 1 : -1,
      mode: 'cruise',
      signalCd: 0,
    };
    const portId = (port && port.id) || 'marseille';
    const layout = getPortLayoutConfig(portId, hx, hz);
    const isEast = layout.berthSide === 'east';
    const berthOffsetX = isEast
      ? (38 - shipClass.beam * 0.5 - 1.8)
      : (-38 + shipClass.beam * 0.5 + 1.8);
    const berthWorldX = hx + berthOffsetX;
    const berthWorldZ = hz + layout.berthZLocal;
    const waypointsWorld = layout.waypointsLocal.map(([wx, wz], idx, arr) =>
      idx === arr.length - 1 ? [berthWorldX, berthWorldZ] : [hx + wx, hz + wz]
    );
    this.tugWpIdx = 0;

    // Pilot launch strictly holds its STARBOARD side of this port's real entrance channel (RIPAM Rule 9!)
    this.pilotAI = { x: hx + layout.mouthX + Math.max(11, layout.mouthHalfW - 3.5), z: hz + Math.max(66, layout.pierZ + 22), yaw: Math.PI };

    this.harbor = {
      x: hx, z: hz,
      berthSide: layout.berthSide,
      shape: layout.shape,
      difficulty: layout.difficulty,
      difficultyLabel: layout.difficultyLabel,
      bonusPct: layout.bonusPct,
      mouthX: hx + layout.mouthX,
      mouthHalfW: layout.mouthHalfW,
      pierLeftX: hx + layout.pierLeftX,
      pierRightX: hx + layout.pierRightX,
      pierZ: hz + layout.pierZ,
      basinEntryZ: hz + layout.basinEntryZLocal,
      berthX: berthWorldX,
      berthZ: berthWorldZ,
      berthHalfX: Math.max(3.6, shipClass.beam * 0.65),
      berthHalfZ: Math.max(9.0, shipClass.length * 0.58),
      colliders: layout.worldColliders,
      waypointsWorld,
    };
    this.lighthouse = { x: hx + layout.lighthouseOffsetX, z: hz + 42 };

    // Build / retrieve Unique Architectural 3D Harbor — cap cache to 1 port to protect Mobile VRAM!
    this.worldGroup.clear();
    if (!this.harborCache.has(portId)) {
      if (this.harborCache.size >= 1) {
        this.harborCache.clear();
      }
      this.harborCache.set(portId, createHarbor3D(portId, hx, hz));
    }
    this.harborMesh = this.harborCache.get(portId);
    this.worldGroup.add(this.harborMesh);

    if (!this.lighthouseMesh || this.lighthousePortId !== portId) {
      this.lighthouseMesh = createLighthouse3D(this.lighthouse.x, this.lighthouse.z, portId);
      this.lighthousePortId = portId;
    } else {
      this.lighthouseMesh.position.set(this.lighthouse.x, 0, this.lighthouse.z);
    }
    this.worldGroup.add(this.lighthouseMesh);

    // Channel Entrance Buoys (3 Port Red, 3 Starboard Green leading directly into this port's real entrance mouth!)
    this.buoys = [];
    this.buoyMeshes = [];
    const outerEndZ = hz + layout.pierZ + 20;
    for (let i = 1; i <= 3; i++) {
      const frac = i / 3; // 0.33 (near spawn) -> 1.0 (just outside pierheads)
      const bz = -18 + (outerEndZ + 18) * frac;
      const cx = layout.mouthX * (0.35 + 0.65 * frac);
      const hw = Math.max(15.5, layout.mouthHalfW + 2.5 - frac * 1.5);
      for (const isPort of [true, false]) {
        const bData = { x: cx + (isPort ? -hw : hw), z: bz, isPort, phase: i * 0.8 + (isPort ? 0 : 1.5) };
        this.buoys.push(bData);
        const bm = createBuoy3D(isPort);
        bm.position.set(bData.x, 0, bData.z);
        this.worldGroup.add(bm);
        this.buoyMeshes.push(bm);
      }
    }

    // Real Sculpted 19.6k-Triangle Granite Coastal Reef Boulders outside channel (zero low-poly blobs!)
    this.rocks = [
      { x: -62, z: -45, r: 5.5, rot: 0.4 },
      { x: -68, z: -95, r: 6.2, rot: 1.9 },
      { x:  60, z: -38, r: 5.2, rot: 2.3 },
      { x:  68, z: -86, r: 6.0, rot: 0.9 },
    ];
    for (const rk of this.rocks) {
      const rockHolder = new THREE.Group();
      rockHolder.position.set(rk.x, -1.6, rk.z);
      this.worldGroup.add(rockHolder);
      mountHarborPropGLB(rockHolder, './assets/harbor/rock.glb', {
        targetHeight: rk.r * 1.45,
        rotY: rk.rot,
        aspectScale: [1.35, 0.72, 1.18],
      });
    }

    // Realistic Maritime Docking Zone Outline + Curved Approach Chevrons!
    this.dockingGuide = createDockingGuide3D(this.harbor, shipClass);
    this.worldGroup.add(this.dockingGuide);

    this.worldGroup.visible = true;

    // Mount Player's Sculpted 3D Ship with Custom Name, Hull Color & Company Stern Flag!
    this._mountShip(
      shipClass,
      (ship && (ship.liveryId || ship.livery)) || 'navy',
      (ship && ship.name) || shipClass.name,
      (ship && ship.flagId) || this.showroomFlagId || 'fr'
    );

    this.boat = {
      x: layout.mouthX * 0.42 + 2.0, y: 0, z: 12.0,
      yaw: 0.02, pitch: 0, roll: 0,
      u: 4.2, v: 0, r: 0,
      throttlePort: 0.35, throttleStbd: 0.35,
      rudderTarget: 0, rudderDeg: 0,
      bowThruster: 0, sternThruster: 0,
      hull: ship ? ship.hull : 100,
      damageTaken: 0,
      moored: false,
    };

    if (port && typeof port.lightingMode === 'number') {
      this.lightingMode = port.lightingMode;
    }
    this._applyLightingMode(this.lightingMode);
    this._resize();
  }

  callAssistTug() {
    if (this.showroomMode || !this.active || this.boat.moored) return false;
    if (!this.tugMesh) {
      const tugSpec = { id: 'tug', length: 10.5, beam: 4.4 };
      this.tugMesh = createShip3D(tugSpec, '#c2410c', 'REMORQUEUR', { isAI: true, isTowing: true });
      this.scene.add(this.tugMesh);
    }
    this.tugAssistActive = true;
    this.tugOrder = 'auto';
    this.tugWorld.init = false;
    this.tugMesh.visible = true;
    if (this.tugMesh.userData && this.tugMesh.userData.updateLighting) {
      this.tugMesh.userData.updateLighting(this.lightingMode);
    }
    if (window.CAP_AUDIO) window.CAP_AUDIO.playRipamSignal(1, 185);
    return true;
  }

  setTugOrder(order) {
    if (!this.tugAssistActive) return;
    const valid = ['auto', 'push_quay', 'pull_off', 'brake'];
    if (!valid.includes(order)) return;
    this.tugOrder = order;
    if (window.CAP_AUDIO) {
      const blasts = order === 'brake' ? 3 : (order === 'pull_off' ? 2 : 1);
      window.CAP_AUDIO.playRipamSignal(blasts, 195);
    }
  }

  _clearStormState() {
    this.stormMode = false;
    this.stormDone = false;
    this.stormCliffs = [];
    this.stormWaterspout = null;
    this.stormBolt = null;
    this.stormMistCurtains = null;
    if (this.hullSprayWings && this.shipContainer) {
      this.shipContainer.remove(this.hullSprayWings);
      this.hullSprayWings = null;
    }
    if (this.stormSprayPoints) this.stormSprayPoints.visible = false;
    if (this.sprayPoints) this.sprayPoints.visible = true;
    if (this.oceanMat && this.oceanMat.uniforms && this.oceanMat.uniforms.uCliffPos) {
      const arr = this.oceanMat.uniforms.uCliffPos.value;
      for (let i = 0; i < arr.length; i++) arr[i].set(0, 0, 10, 0);
    }
    if (this.camera && Math.abs(this.camera.fov - 48) > 0.2) {
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
    }
  }

  // ==========================================================================
  // 3D ROTATING HURRICANE WATERSPOUT TORNADO & FORKED 3D LIGHTNING BOLT!
  // ==========================================================================
  _createWaterspoutMesh() {
    const group = new THREE.Group();
    const segY = 34, segR = 24;
    const hTotal = 185;
    const geo = new THREE.CylinderGeometry(1, 1, hTotal, segR, segY, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i) + hTotal * 0.5; // 0 .. hTotal
      const t = py / hTotal;
      // Trumpet-shaped oceanic waterspout: narrow sea-level vortex flaring gracefully into dark storm anvil!
      const rad = 6.2 + Math.pow(t, 2.35) * 46.0 + Math.sin(t * Math.PI * 3.0) * 1.4;
      const bendX = Math.sin(t * Math.PI * 1.35) * 14.5 + Math.sin(t * 5.2) * 1.8;
      const bendZ = Math.cos(t * Math.PI * 1.1) * 7.5 - 7.5;
      pos.setXYZ(i, pos.getX(i) * rad + bendX, py, pos.getZ(i) * rad + bendZ);
    }
    geo.computeVertexNormals();

    const funnelMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uLightning: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uLightning;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          float edge = abs(dot(normalize(vNormalW), normalize(vViewDir)));
          float softEdge = smoothstep(0.06, 0.72, edge);
          // Swirling helical condensation bands whipping up the vortex core!
          float swirl1 = sin(vUv.x * 18.8495 - vUv.y * 22.0 + uTime * 5.2);
          float swirl2 = cos(vUv.x * 31.4159 - vUv.y * 36.0 + uTime * 7.8);
          float bands = 0.55 + 0.30 * swirl1 + 0.15 * swirl2;
          // Dark brooding slate core w/ pale misty spray bottom & silver rim when lightning strikes!
          vec3 col = mix(vec3(0.11, 0.17, 0.21), vec3(0.36, 0.48, 0.54), clamp(bands * 0.75 + (1.0 - vUv.y) * 0.35, 0.0, 1.0));
          col += vec3(0.50, 0.68, 0.84) * uLightning * 0.55;
          float topFade = smoothstep(1.0, 0.76, vUv.y);
          float botFade = smoothstep(0.0, 0.08, vUv.y);
          float alpha = softEdge * topFade * botFade * (0.48 + 0.32 * clamp(bands, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const funnel = new THREE.Mesh(geo, funnelMat);
    group.add(funnel);

    // Churning white sea-spray collar vortex boiling at the base of the waterspout!
    const sprayGeo = new THREE.CylinderGeometry(18, 9.5, 24, 22, 6, true);
    const sprayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float s = 0.5 + 0.5 * sin(vUv.x * 25.13 + vUv.y * 12.0 - uTime * 9.5);
          float fade = smoothstep(1.0, 0.12, vUv.y) * smoothstep(0.0, 0.18, vUv.y);
          gl_FragColor = vec4(0.80, 0.91, 0.93, fade * (0.28 + 0.36 * s));
        }
      `,
    });
    const sprayCollar = new THREE.Mesh(sprayGeo, sprayMat);
    sprayCollar.position.y = 11;
    group.add(sprayCollar);

    group.userData = { funnelMat, sprayMat, funnel, sprayCollar };
    return group;
  }

  _createLightningBoltMesh() {
    const geo = new THREE.BufferGeometry();
    const maxSegs = 44; // 6 vertices (2 triangles) per tapered glowing ribbon segment
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(maxSegs * 18), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(maxSegs * 12), 2));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
      uniforms: {
        uOpacity: { value: 0.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float edge = abs(vUv.x - 0.5) * 2.0;
          float core = exp(-edge * edge * 14.0);
          float glow = exp(-edge * edge * 2.8) * 0.55;
          vec3 col = mix(vec3(0.45, 0.72, 1.0), vec3(1.0, 1.0, 1.0), core);
          float a = (core + glow) * uOpacity;
          gl_FragColor = vec4(col * 1.45, a);
        }
      `,
    });
    // Expose material.opacity setter shim for existing render() update
    Object.defineProperty(mat, 'opacity', {
      get() { return mat.uniforms.uOpacity.value; },
      set(v) { mat.uniforms.uOpacity.value = v; },
    });
    const bolt = new THREE.Mesh(geo, mat);
    bolt.frustumCulled = false;
    bolt.visible = false;
    return bolt;
  }

  _rebuildLightningBolt(originX, originZ) {
    if (!this.stormBolt) return;
    const pArr = this.stormBolt.geometry.attributes.position.array;
    const uArr = this.stormBolt.geometry.attributes.uv.array;
    let pIdx = 0, uIdx = 0;
    const pushRibbon = (x1, y1, z1, x2, y2, z2, w1, w2) => {
      if (pIdx + 18 > pArr.length) return;
      // Camera faces -Z down the pass -> expand ribbon along X for broad cinematic bolt width
      pArr[pIdx++] = x1 - w1; pArr[pIdx++] = y1; pArr[pIdx++] = z1;
      pArr[pIdx++] = x1 + w1; pArr[pIdx++] = y1; pArr[pIdx++] = z1;
      pArr[pIdx++] = x2 + w2; pArr[pIdx++] = y2; pArr[pIdx++] = z2;

      pArr[pIdx++] = x1 - w1; pArr[pIdx++] = y1; pArr[pIdx++] = z1;
      pArr[pIdx++] = x2 + w2; pArr[pIdx++] = y2; pArr[pIdx++] = z2;
      pArr[pIdx++] = x2 - w2; pArr[pIdx++] = y2; pArr[pIdx++] = z2;

      uArr[uIdx++] = 0; uArr[uIdx++] = 0;
      uArr[uIdx++] = 1; uArr[uIdx++] = 0;
      uArr[uIdx++] = 1; uArr[uIdx++] = 1;

      uArr[uIdx++] = 0; uArr[uIdx++] = 0;
      uArr[uIdx++] = 1; uArr[uIdx++] = 1;
      uArr[uIdx++] = 0; uArr[uIdx++] = 1;
    };
    let cx = originX, cy = 235, cz = originZ;
    const steps = 16;
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps, t1 = (i + 1) / steps;
      const nx = cx + (Math.random() - 0.5) * 26;
      const ny = cy - (235 / steps);
      const nz = cz + (Math.random() - 0.5) * 14;
      const w1 = 2.8 * (1.0 - t0 * 0.55);
      const w2 = 2.8 * (1.0 - t1 * 0.55);
      pushRibbon(cx, cy, cz, nx, ny, nz, w1, w2);
      // Secondary jagged fork branches!
      if (i === 4 || i === 8 || i === 11) {
        let fx = nx, fy = ny, fz = nz;
        const side = Math.random() > 0.5 ? 1 : -1;
        for (let b = 0; b < 4; b++) {
          const bnx = fx + side * (8 + Math.random() * 14);
          const bny = fy - (14 + Math.random() * 10);
          const bnz = fz + (Math.random() - 0.5) * 10;
          const bw1 = 1.25 * (1.0 - b / 4.5);
          const bw2 = 1.25 * (1.0 - (b + 1) / 4.5);
          pushRibbon(fx, fy, fz, bnx, bny, bnz, bw1, bw2);
          fx = bnx; fy = bny; fz = bnz;
        }
      }
      cx = nx; cy = ny; cz = nz;
    }
    while (pIdx < pArr.length) pArr[pIdx++] = 0;
    while (uIdx < uArr.length) uArr[uIdx++] = 0;
    this.stormBolt.geometry.attributes.position.needsUpdate = true;
    this.stormBolt.geometry.attributes.uv.needsUpdate = true;
    this.stormBolt.visible = true;
  }

  // ==========================================================================
  // ORGANIC SCULPTED WET ATLANTIC SEA-STACK CLIFFS (Multi-Octave Ridged Crags!)
  // ==========================================================================
  _createRealisticCliffMesh(height, radius, seed = 1.0) {
    const tex = getWetCliffTextures();
    if (!this._wetCliffMat) {
      this._wetCliffMat = new THREE.MeshStandardMaterial({
        map: tex.map,
        bumpMap: tex.bumpMap,
        bumpScale: 2.4,
        roughnessMap: tex.roughnessMap,
        roughness: 0.66,
        metalness: 0.08,
        emissive: new THREE.Color(0x1b262c),
        emissiveIntensity: 0.42,
        vertexColors: true,
        envMapIntensity: 0.95,
      });
    }
    const segR = 38, segY = 24;
    const geo = new THREE.CylinderGeometry(radius * 0.22, radius * 1.15, height, segR, segY, false);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const s1 = seed * 1.73, s2 = seed * 3.19, s3 = seed * 5.41;

    for (let i = 0; i < pos.count; i++) {
      const ox = pos.getX(i);
      const oy = pos.getY(i) + height * 0.5; // 0 .. height
      const oz = pos.getZ(i);
      const t = Math.max(0, Math.min(1, oy / height));
      const ang = Math.atan2(oz, ox);
      const baseR = Math.hypot(ox, oz);

      // Multi-octave ridged geological crag deformation (sharp coastal cliff ledges & overhangs!)
      const n1 = Math.sin(ang * 3.0 + s1 + t * 2.1) * 0.24;
      const n2 = Math.cos(ang * 5.0 - s2 + t * 5.8) * 0.14;
      const n3 = Math.sin(ang * 9.0 + s3 - t * 9.4) * 0.07;
      const strata = Math.sin(t * 26.0 + Math.sin(ang * 2.0 + s1) * 2.4) * 0.065;
      // Narrow coastal sea-cliff profile w/ jagged vertical pinnacle ridges & slight sea-level undercut
      const profile = (1.0 - Math.pow(t, 1.45) * 0.58) * (1.0 + n1 + n2 + n3 + strata);
      const undercut = t < 0.18 ? (0.92 + 0.08 * (t / 0.18)) : 1.0;

      // Asymmetrical leaning cliff peak (authentic sea-stack silhouette!)
      const leanX = Math.sin(s1) * height * 0.11 * t * t;
      const leanZ = Math.cos(s2) * height * 0.09 * t * t;

      let nx = ox, nz = oz, ny = oy;
      if (baseR > 0.001) {
        const targetR = radius * profile * undercut;
        const scale = targetR / baseR;
        nx = ox * scale + leanX;
        nz = oz * scale + leanZ;
      } else {
        nx += leanX;
        nz += leanZ;
      }
      // Jagged uneven rocky summit crest (never a flat cylinder top!)
      if (t > 0.82) {
        const peakNoise = Math.sin(ang * 2.0 + s1) * 0.16 + Math.cos(ang * 4.0 + s2) * 0.09;
        ny += height * peakNoise * ((t - 0.82) / 0.18);
      }
      pos.setXYZ(i, nx, ny, nz);

      // Vertex Ambient Occlusion: readable wet slate-basalt at waterline, weathered granite ledges above!
      const wetBase = Math.min(1, t / 0.24);
      const cragAO = 0.78 + 0.30 * (0.5 + 0.5 * (n1 + n2) * 2.2);
      const shade = (0.58 + 0.48 * wetBase) * cragAO;
      cols[i * 3]     = Math.min(1.08, shade * 0.94);
      cols[i * 3 + 1] = Math.min(1.12, shade * 0.99);
      cols[i * 3 + 2] = Math.min(1.15, shade * 1.04);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this._wetCliffMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  // ==========================================================================
  // VOLUMETRIC DRIFTING STORM MIST & RAIN-SQUALL CURTAINS!
  // ==========================================================================
  _createStormMistCurtains() {
    const group = new THREE.Group();
    const mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uLightning: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uLightning;
        varying vec2 vUv;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x),
                     mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec2 uv = vec2(vUv.x * 3.2 - uTime * 0.08, vUv.y * 1.4 + uTime * 0.14);
          float m = n(uv) * 0.62 + n(uv * 2.4 + vec2(uTime * 0.16, 0.0)) * 0.38;
          // Slanted rain-squall shaft streaks!
          float streak = n(vec2(vUv.x * 11.0 + vUv.y * 3.2 - uTime * 0.25, vUv.y * 2.0));
          float edgeX = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
          float edgeY = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
          float alpha = edgeX * edgeY * smoothstep(0.32, 0.88, m * 0.68 + streak * 0.42) * 0.26;
          vec3 col = mix(vec3(0.46, 0.54, 0.58), vec3(0.72, 0.80, 0.84), uLightning * 0.5 + streak * 0.35);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const specs = [
      { x: -18, y: 46, z: 165, w: 190, h: 115, ry: 0.15 },
      { x:  22, y: 48, z:  40, w: 180, h: 115, ry: -0.18 },
      { x:  -5, y: 44, z: -85, w: 175, h: 110, ry: 0.08 },
      { x:  30, y: 52, z: 360, w: 220, h: 125, ry: -0.12 },
    ];
    for (const s of specs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mistMat);
      m.position.set(s.x, s.y, s.z);
      m.rotation.y = s.ry;
      group.add(m);
    }
    group.userData = { mistMat };
    return group;
  }

  // ==========================================================================
  // 3D ROARING BOW & OUTBOARD SPRAY FOAM WINGS ATTACHED TO RESCUE BOAT!
  // ==========================================================================
  _createHullSprayWings() {
    const group = new THREE.Group();
    const sprayMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uSpeedFrac: { value: 0.85 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uSpeedFrac;
        varying vec2 vUv;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x),
                     mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
        }
        void main() {
          vec2 uv = vec2(vUv.x * 4.5 - uTime * 4.8, vUv.y * 2.8 - uTime * 1.4);
          float f = n(uv) * 0.58 + n(uv * 2.6 + vec2(-uTime * 3.2, 0.0)) * 0.42;
          float arch = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.18, vUv.x);
          float vert = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.12, vUv.y);
          float alpha = arch * vert * smoothstep(0.26, 0.82, f) * (0.35 + 0.50 * uSpeedFrac);
          vec3 col = mix(vec3(0.68, 0.76, 0.79), vec3(0.88, 0.92, 0.94), f);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    // Twin angled frothy whitewater chine spray curtains peeling outward off port & starboard hull sides!
    for (const s of [-1, 1]) {
      const geo = new THREE.PlaneGeometry(11.5, 3.2, 10, 4);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i); // -5.75 (bow) .. +5.75 (aft)
        const py = pos.getY(i); // -1.6 .. +1.6
        const fracX = (px + 5.75) / 11.5;
        const flare = (0.35 + fracX * 2.35) * (py > 0 ? 1.25 : 0.75);
        pos.setZ(i, s * flare);
      }
      geo.computeVertexNormals();
      const wing = new THREE.Mesh(geo, sprayMat);
      wing.position.set(s * 2.15, 0.72, 2.2);
      wing.rotation.y = Math.PI * 0.5;
      group.add(wing);
    }

    // Center roaring twin-outboard rooster-tail spray sheet directly astern of the motors!
    const tailGeo = new THREE.PlaneGeometry(4.6, 8.8, 6, 8);
    tailGeo.rotateX(-Math.PI * 0.42);
    const tail = new THREE.Mesh(tailGeo, sprayMat);
    tail.position.set(0, 0.58, 10.6);
    group.add(tail);

    group.userData = { sprayMat };
    return group;
  }

  // ==========================================================================
  // PUBLIC API: EXTREME STORM RESCUE CHALLENGE ("⛈️ DÉFI TEMPÊTE · PASSE ROCHEUSE")
  // ==========================================================================
  startStormChallenge() {
    this._clearStormState();
    const spec = (window.CAP_DATA && window.CAP_DATA.STORM_RESCUE_SPEC) || {
      id: 'snsm_rescue', name: 'Vedette SNSM Tous Temps', defaultShipName: 'SNSM 084',
      length: 13.5, beam: 4.5, maxKnots: 48.5, maxRevKnots: 14, twinScrew: true,
      hasBowThruster: false, hasSternThruster: false, bowThrustPower: 0, sternThrustPower: 0,
      mass: 1.0, inertia: 0.92, accel: 8.8, rudderTurn: 1.55, windage: 0.65,
      hornFreq: 310, engineFreq: 118,
    };

    this.stormMode = true;
    this.stormDone = false;
    this.stormMaxKnots = 0;
    this.stormGoalZ = -155;
    this.showroomMode = false;
    this.titleMode = false;
    this.mission = null;
    this.shipClass = spec;
    this.port = {
      id: 'storm_pass',
      name: 'Passe Rocheuse · Alerte Tempête',
      windKnots: 48,
      windDir: 0.42,
      waveScale: 1.15,
      hasRain: true,
      lightingMode: 3,
    };
    this.active = true;
    this.cameraMode = 'chase';
    this.orbitYaw = 0.0;
    this.orbitPitch = 0.20;
    this.orbitZoom = 1.0;
    this.particles = [];
    this.smokeParticles = [];
    this.tugAssistActive = false;
    if (this.tugMesh) this.tugMesh.visible = false;
    this.mooringGroup.visible = false;
    this.shake = 0.14;
    this.invuln = 0;
    this.nextLightning = 1.4;
    this.sessionStats = { elapsed: 0, thrusterSec: 0, maxImpactCmS: 0 };

    this.harbor = {
      x: 0, z: -155,
      berthSide: 'west', berthX: 0, berthZ: -175,
      berthHalfX: 12, berthHalfZ: 18, colliders: [],
    };
    this.lighthouse = { x: -42, z: -162 };

    // Build Photorealistic Storm Gauntlet World (12 Organic Wet Sea-Cliffs + Mist Curtains + Waterspout + Lighthouse!)
    this.worldGroup.clear();
    this.harborMesh = null;
    this.dockingGuide = null;
    this.rocks = [];
    this.buoys = [];
    this.buoyMeshes = [];

    // 12 Towering Organic Coastal Sea-Stack Cliffs (framing the 850m approach & the narrow 266m Rocky Pass!)
    this.stormCliffs = [
      // Iconic narrow "Jaws of the Pass" twin towering coastal cliff walls (boat at z=111 = 266 m du port!)
      { x: -35, z:  142, r: 21, h: 52, rot: 0.4, sx: 1.18, sz: 1.42 },
      { x:  37, z:  132, r: 22, h: 56, rot: 2.1, sx: 1.22, sz: 1.48 },
      // Outer cliff sentinels entering the pass
      { x: -50, z:  228, r: 21, h: 42, rot: 1.2, sx: 1.26, sz: 1.20 },
      { x:  52, z:  212, r: 22, h: 46, rot: 3.4, sx: 1.25, sz: 1.32 },
      // Inner rocky fangs narrowing the canyon after the jaws
      { x: -33, z:   54, r: 19, h: 44, rot: 4.1, sx: 1.16, sz: 1.35 },
      { x:  35, z:   42, r: 20, h: 47, rot: 0.9, sx: 1.20, sz: 1.38 },
      // Mid-channel coastal skerry (forces high-speed starboard/port dodge!)
      { x: -14, z:  -24, r: 10.5, h: 19, rot: 2.7, sx: 1.12, sz: 1.12 },
      // Harbor entrance headlands
      { x:  44, z:  -52, r: 22, h: 38, rot: 1.8, sx: 1.28, sz: 1.22 },
      { x: -48, z:  -76, r: 23, h: 40, rot: 5.0, sx: 1.32, sz: 1.26 },
      // Open-sea towering dark headlands framing the start
      { x: -78, z:  330, r: 24, h: 46, rot: 0.6, sx: 1.34, sz: 1.28 },
      { x:  84, z:  380, r: 24, h: 50, rot: 2.9, sx: 1.30, sz: 1.34 },
      // Lighthouse headland promontory
      { x: -42, z: -162, r: 20, h: 20, rot: 1.4, sx: 1.30, sz: 1.30 },
    ];

    const cliffUniforms = this.oceanMat.uniforms.uCliffPos.value;
    for (let i = 0; i < this.stormCliffs.length; i++) {
      const c = this.stormCliffs[i];
      if (i < cliffUniforms.length) cliffUniforms[i].set(c.x, c.z, c.r, 1.0);
      const cliffMesh = this._createRealisticCliffMesh(c.h, c.r, i * 1.37 + 0.8);
      cliffMesh.position.set(c.x, -5.5, c.z);
      cliffMesh.rotation.y = c.rot;
      cliffMesh.scale.set(c.sx, 1.0, c.sz);
      this.worldGroup.add(cliffMesh);
    }

    // Volumetric Drifting Storm Mist & Rain-Squall Curtains enveloping the pass!
    this.stormMistCurtains = this._createStormMistCurtains();
    this.worldGroup.add(this.stormMistCurtains);

    // Colossal Rotating 3D Hurricane Waterspout Funnel off the starboard bow!
    this.stormWaterspout = this._createWaterspoutMesh();
    this.stormWaterspout.position.set(62, -2, 415);
    this.worldGroup.add(this.stormWaterspout);

    // Live Forked 3D Lightning Bolt in the brooding storm sky!
    this.stormBolt = this._createLightningBoltMesh();
    this.worldGroup.add(this.stormBolt);

    // Glowing Shelter Harbor Lighthouse & Sweeping Volumetric Beacon visible straight down the pass!
    this.lighthouseMesh = createLighthouse3D(this.lighthouse.x, this.lighthouse.z, 'brest');
    this.lighthouseMesh.position.y = 12.5;
    this.lighthousePortId = 'storm_pass';
    this.worldGroup.add(this.lighthouseMesh);

    // Glowing Port Red & Starboard Green Shelter Harbor Entrance Buoys (Target Gate at z = -155!)
    const gateBuoys = [
      { x: -24, z: -145, isPort: true, phase: 0.2 },
      { x:  24, z: -145, isPort: false, phase: 1.6 },
      { x: -28, z:  -95, isPort: true, phase: 0.9 },
      { x:  28, z:  -95, isPort: false, phase: 2.3 },
    ];
    for (const bData of gateBuoys) {
      this.buoys.push(bData);
      const bm = createBuoy3D(bData.isPort);
      bm.position.set(bData.x, 0, bData.z);
      this.worldGroup.add(bm);
      this.buoyMeshes.push(bm);
    }

    this.worldGroup.visible = true;

    // Mount High-Speed Twin-Outboard SNSM Rescue Boat + 3D Roaring Spray Foam Wings!
    this._mountShip(spec, 'amber', 'SNSM 084', 'fr', true);
    this.hullSprayWings = this._createHullSprayWings();
    this.shipContainer.add(this.hullSprayWings);

    // Spawn at 850 m du port already planing fast into the giant storm waves!
    this.boat = {
      x: 0, y: 0, z: 695,
      yaw: 0, pitch: 0.04, roll: 0,
      u: 19.5, v: 0, r: 0,
      throttlePort: 0.88, throttleStbd: 0.88,
      rudderTarget: 0, rudderDeg: 0,
      bowThruster: 0, sternThruster: 0,
      hull: 100, damageTaken: 0, moored: false,
    };

    this.lightingMode = 3;
    this._applyLightingMode(3);
    this._resize();
  }

  getStormTelemetry() {
    const b = this.boat;
    const speedKnots = Math.round(Math.hypot(b.u, b.v) / 0.5144);
    const distanceToPortM = Math.max(0, Math.round(b.z - this.stormGoalZ));
    return {
      speedKnots,
      maxKnots: Math.round(this.stormMaxKnots),
      distanceToPortM,
      hull: Math.round(b.hull),
      elapsed: this.sessionStats.elapsed,
      done: this.stormDone,
      throttle: Math.round(((b.throttlePort + b.throttleStbd) * 0.5) * 100),
    };
  }

  stopSession() {
    this._clearStormState();
    this.active = false;
    this.showroomMode = false;
    this.titleMode = false;
    this.tugAssistActive = false;
    if (this.tugMesh) this.tugMesh.visible = false;
    if (window.CAP_AUDIO) window.CAP_AUDIO.setSilence();
  }

  _stepFunnelSmoke(dt, load, engHealth) {
    const b = this.boat;
    const tips = this.currentShipMesh && this.currentShipMesh.userData && this.currentShipMesh.userData.funnelTips;
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
    const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
    const wDir = (this.port && Number.isFinite(this.port.windDir)) ? this.port.windDir : 1.0;
    const wSpd = ((this.port && Number.isFinite(this.port.windKnots)) ? this.port.windKnots : 10) * 0.085;
    const wx = Math.sin(wDir) * wSpd;
    const wz = Math.cos(wDir) * wSpd;

    if (tips && tips.length && this.smokeParticles.length < this.maxSmokeParticles) {
      const rate = (5.5 + load * 16.0) * (engHealth < 70 ? 1.35 : 1.0);
      if (Math.random() < dt * rate) {
        const tip = tips[Math.floor(Math.random() * tips.length)];
        // Convert local funnel tip (x right, y up, z aft) into world space
        const px = b.x + rx * tip.x - fx * tip.z + (Math.random() - 0.5) * 0.35;
        const py = b.y + tip.y + 0.25;
        const pz = b.z + rz * tip.x - fz * tip.z + (Math.random() - 0.5) * 0.35;
        this.smokeParticles.push({
          x: px, y: py, z: pz,
          vx: wx + fx * (b.u * 0.28) + (Math.random() - 0.5) * 0.55,
          vy: 1.65 + load * 1.65 + Math.random() * 0.55,
          vz: wz + fz * (b.u * 0.28) + (Math.random() - 0.5) * 0.55,
          life: 0,
          maxLife: 1.9 + Math.random() * 1.1,
          dark: engHealth < 70 ? (1 - engHealth / 70) : 0,
        });
      }
    }
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const s = this.smokeParticles[i];
      s.life += dt;
      if (s.life >= s.maxLife) { this.smokeParticles.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vy *= Math.max(0.85, 1 - dt * 0.35);
    }
  }

  // ==========================================================================
  // 3-DOF REALISTIC SHIP-HANDLING PHYSICS (Identical Pro Handling!)
  // ==========================================================================
  update(dt) {
    if (!this.active) return;
    if (this._appliedLightingMode !== this.lightingMode) {
      this._applyLightingMode(this.lightingMode);
    }

    this.time += dt;
    this.beamAngle += dt * 0.54;

    // Animate spinning radar scanners & fluttering stern company flag!
    if (this.currentShipMesh && this.currentShipMesh.userData) {
      if (this.currentShipMesh.userData.radars) {
        for (const rad of this.currentShipMesh.userData.radars) {
          rad.rotation.y += dt * 2.4;
        }
      }
      if (this.currentShipMesh.userData.updateFlag) {
        const wKn = (this.port && this.port.windKnots) || 10;
        this.currentShipMesh.userData.updateFlag(this.time, wKn + Math.abs(this.boat.u) * 1.4);
      }
    }

    if (this.showroomMode) {
      if (!this.userOrbiting) {
        this.orbitYaw += dt * (this.titleMode ? 0.14 : 0.28);
      }
      const amp = this.titleMode ? 1.55 : 1.0;
      this.boat.y = Math.sin(this.time * 1.35) * 0.12 * amp;
      this.boat.roll = Math.sin(this.time * 1.02) * 0.024 * amp;
      this.boat.pitch = Math.cos(this.time * 0.86) * 0.014 * amp;
      this._stepFunnelSmoke(dt, this.titleMode ? 0.55 : 0.18, 100);
      return;
    }

    if (!this.boat.moored) {
      this.sessionStats.elapsed += dt;
      if (Math.abs(this.boat.bowThruster) > 0.1 || Math.abs(this.boat.sternThruster) > 0.1) {
        this.sessionStats.thrusterSec += dt;
      }
    }

    this.shake = Math.max(0, this.shake - dt * 2.2);
    this.invuln = Math.max(0, this.invuln - dt);

    this.nextLightning -= dt;
    if (this.nextLightning <= 0) {
      if (this.stormMode) {
        this.lightning = 0.85 + Math.random() * 0.35;
        this.nextLightning = 2.8 + Math.random() * 3.0;
        const bx = this.boat.x + (Math.random() - 0.5) * 190;
        const bz = this.boat.z - (180 + Math.random() * 190);
        this._rebuildLightningBolt(bx, bz);
        this.shake = Math.max(this.shake, 0.22);
      } else {
        this.lightning = (this.lightingMode === 2 && this.port && this.port.hasRain) ? (0.45 + Math.random() * 0.55) : 0;
        this.nextLightning = 9.0 + Math.random() * 14.0;
      }
    }
    this.lightning = Math.max(0, this.lightning - dt * (this.stormMode ? 2.4 : 2.8));
    if (this.stormBolt) {
      this.stormBolt.material.opacity = Math.min(1.0, this.lightning * 1.25);
      this.stormBolt.visible = this.stormMode && this.lightning > 0.08;
    }

    const b = this.boat, sc = this.shipClass, port = this.port;
    const hx = this.harbor.x, hz = this.harbor.z;
    const calm = harborCalmFactor(b.x, b.z, hx, hz);
    const shipState = this.mission && this.mission.ship;
    const engHealth = shipState && typeof shipState.engineHealth === 'number' ? shipState.engineHealth : 100;
    const thrHealth = shipState && typeof shipState.thrusterHealth === 'number' ? shipState.thrusterHealth : 100;
    const engHealthMult = 0.78 + 0.22 * Math.max(0, Math.min(1, engHealth / 100));
    const thrHealthMult = 0.68 + 0.32 * Math.max(0, Math.min(1, thrHealth / 100));

    if (!b.moored) {
      const rudderSpeed = 48.0 / Math.sqrt(sc.inertia);
      const rDiff = b.rudderTarget - b.rudderDeg;
      b.rudderDeg += Math.sign(rDiff) * Math.min(Math.abs(rDiff), rudderSpeed * dt);
      const rudRad = (b.rudderDeg * Math.PI) / 180;

      const engBoost = ((shipState && shipState.upgrades && shipState.upgrades.engine) ? 1.18 : 1.0) * engHealthMult;
      const avgTh = (b.throttlePort + b.throttleStbd) * 0.5;
      const diffTh = b.throttlePort - b.throttleStbd;
      const maxU = sc.maxKnots * 0.5144 * engBoost;
      const maxRevU = sc.maxRevKnots * 0.5144 * engBoost;
      const thrustForce = (avgTh >= 0 ? avgTh * sc.accel * 1.45 : avgTh * sc.accel * 1.15) * engBoost;

      const dragLong = (avgTh >= 0 ? (sc.accel * 1.45) / maxU : (sc.accel * 1.15) / maxRevU);
      b.u += (thrustForce - b.u * dragLong * (0.42 + 0.58 * Math.min(1.5, Math.abs(b.u) / Math.max(1, maxU * 0.4)))) * dt;
      if (Math.abs(avgTh) < 0.01 && Math.abs(b.u) < 0.04) b.u = 0;

      const bowF = sc.hasBowThruster ? b.bowThruster * sc.bowThrustPower * thrHealthMult : 0;
      const sternF = sc.hasSternThruster ? b.sternThruster * sc.sternThrustPower * thrHealthMult : 0;
      const lateralThrust = (bowF + sternF) / sc.mass;
      const thrusterYawTorque = ((sternF - bowF) * 0.34) / sc.inertia;

      const propWash = Math.max(0, avgTh) * 2.4;
      const flow = b.u >= -0.15 ? (Math.abs(b.u) + propWash) : -Math.abs(b.u) * 0.72;
      const rudderTorque = (-Math.sin(rudRad) * flow * 0.145 * sc.rudderTurn) / Math.sqrt(sc.inertia);
      const twinTorque = sc.twinScrew ? (-diffTh * 0.58) / Math.sqrt(sc.inertia) : 0;

      const envFactor = 0.25 + 0.75 * calm;
      const wKnots = Number.isFinite(port.windKnots) ? port.windKnots : 12;
      const wDir = Number.isFinite(port.windDir) ? port.windDir : 1.15;
      const windSpeed = (wKnots * 0.045) * sc.windage * envFactor / Math.sqrt(sc.mass);
      const wx = Math.sin(wDir) * windSpeed;
      const wz = Math.cos(wDir) * windSpeed;
      const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
      const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
      const windLateral = wx * rx + wz * rz;

      b.v += (lateralThrust + windLateral - b.v * 1.65) * dt;
      if (Math.abs(lateralThrust) < 0.01 && Math.abs(b.v) < 0.02 && envFactor < 0.35) b.v *= 0.92;

      b.r += (rudderTorque + twinTorque + thrusterYawTorque - b.r * 2.15) * dt;

      // 3D Harbor Assist Tugboat — REAL Smart Multi-Waypoint & Obstacle-Aware 4-Order ASD Assist!
      if (this.tugAssistActive) {
        if (this.tugWarnCd > 0) this.tugWarnCd = Math.max(0, this.tugWarnCd - dt);
        const order = this.tugOrder || 'auto';
        const isEast = this.harbor.berthSide === 'east';
        const toQuayWorldX = isEast ? 1 : -1;
        const quaySideLocal = toQuayWorldX * rx >= 0 ? 1 : -1;
        const tugPower = Math.max(1.35, 2.55 / Math.pow(sc.mass, 0.25));
        const toBerthX = this.harbor.berthX - b.x;
        const toBerthZ = this.harbor.berthZ - b.z;
        const distBerth = Math.hypot(toBerthX, toBerthZ);

        // Exact stone-wall, breakwater, inner-mole & narrow-lock clearances!
        const halfL = sc.length * 0.5;
        const halfB = sc.beam * 0.5;
        const basinEntryZ = this.harbor.basinEntryZ ?? (this.harbor.z + 32);
        const sternClearedBasin = (b.z + halfL) < basinEntryZ;
        const quayWallX = isEast ? (this.harbor.x + 38) : (this.harbor.x - 38);
        const oppWallX = isEast ? (this.harbor.x - 38) : (this.harbor.x + 38);
        const distToQuayWall = Math.abs(quayWallX - b.x) - halfB;
        const distToOppWall = Math.abs(oppWallX - b.x) - halfB;
        const distToNorthWall = (b.z - halfL) - (this.harbor.z - 51);

        // Universal proximity check against non-berth obstacles (breakwaters, inner moles, chicane piers, lock walls!)
        let repX = 0, repZ = 0, obstacleBlockingQuayPush = false;
        const safePad = halfB + 3.4;
        for (const box of (this.harbor.colliders || [])) {
          if (box.kind === 'outer') continue;
          const clX = Math.max(box.minX, Math.min(box.maxX, b.x));
          const clZ = Math.max(box.minZ, Math.min(box.maxZ, b.z));
          const dx = b.x - clX, dz = b.z - clZ;
          const d = Math.hypot(dx, dz);
          const nearPad = (box.kind === 'lock') ? (halfB + 2.4) : safePad;
          if (d < nearPad + 2.5 && d > 0.001) {
            const strength = Math.max(0, 1 - d / (nearPad + 2.5));
            repX += (dx / d) * strength;
            repZ += (dz / d) * strength;
            if (toQuayWorldX * (clX - b.x) > 0.5 && d < nearPad + 1.5) {
              obstacleBlockingQuayPush = true;
            }
          }
        }

        // Always neutralize 92% of crosswind drift when tug is made fast!
        b.v -= windLateral * 0.92 * dt;

        if (order === 'push_quay') {
          if (obstacleBlockingQuayPush) {
            // Anti-mole / anti-breakwater guard: NEVER smash ship into a stone mole, lock wall or pierhead!
            const safeLat = (repX * rx + repZ * rz) * 1.4;
            b.v += (safeLat - b.v) * Math.min(1, dt * 2.8);
            if (this.tugWarnCd <= 0 && this.cb.onRipamEvent) {
              this.tugWarnCd = 4.5;
              this.cb.onRipamEvent({
                msg: '🚤 Remorqueur : Môle / digue trop proche ! Contournez l’obstacle avant de pousser au quai.',
                tone: 'blue',
              });
            }
          } else {
            const maxApproachV = sternClearedBasin
              ? Math.max(0.20, Math.min(1.65, distToQuayWall * 0.36))
              : 1.45;
            const desiredV = quaySideLocal * maxApproachV;
            b.v += (desiredV - b.v) * Math.min(1, dt * (1.8 + tugPower * 0.45));
            let yawErr = ((b.yaw % Math.PI) + Math.PI) % Math.PI;
            if (yawErr > Math.PI * 0.5) yawErr -= Math.PI;
            b.r += (-yawErr * 0.75 - b.r * 0.85) * dt;
          }
        } else if (order === 'pull_off') {
          const maxOffV = sternClearedBasin
            ? Math.max(0.15, Math.min(1.65, (distToOppWall - 1.5) * 0.35))
            : 1.45;
          const desiredV = -quaySideLocal * maxOffV + (repX * rx + repZ * rz) * 0.9;
          b.v += (desiredV - b.v) * Math.min(1, dt * (1.8 + tugPower * 0.45));
          b.r *= Math.max(0.7, 1 - dt * 0.85);
        } else if (order === 'brake') {
          const brakeF = tugPower * 1.65;
          if (Math.abs(b.u) > 0.08) {
            b.u -= Math.sign(b.u) * Math.min(Math.abs(b.u), brakeF * dt);
          } else {
            b.u *= 0.85;
          }
          b.v *= Math.max(0.65, 1 - dt * 1.4);
          b.r *= Math.max(0.65, 1 - dt * 1.6);
        } else {
          // 'auto' — Smart Multi-Waypoint Harbor Pilot Tug (handles Straight, L-Bend, S-Chicane & Narrow Lock!)
          const wps = (this.harbor.waypointsWorld && this.harbor.waypointsWorld.length >= 2)
            ? this.harbor.waypointsWorld
            : [[this.harbor.berthX, this.harbor.berthZ]];
          let wpIdx = this.tugWpIdx || 0;
          while (wpIdx < wps.length - 1) {
            const [wx, wz] = wps[wpIdx];
            if (Math.hypot(wx - b.x, wz - b.z) < 13.5 || (b.z < wz - 3 && Math.abs(wx - b.x) < 18)) {
              wpIdx++;
            } else {
              break;
            }
          }
          this.tugWpIdx = wpIdx;
          const onFinalBerthLeg = (wpIdx >= wps.length - 1) && sternClearedBasin;

          if (!onFinalBerthLeg) {
            const [tx, tz] = wps[Math.min(wpIdx, wps.length - 1)];
            const dWx = tx - b.x, dWz = tz - b.z;
            const latWpErr = dWx * rx + dWz * rz;
            const repLat = repX * rx + repZ * rz;
            const desiredLatV = Math.max(-1.55, Math.min(1.55, latWpErr * 0.28 + repLat * 1.65));
            b.v += (desiredLatV - b.v) * Math.min(1, dt * 2.8);

            // Smooth heading toward next waypoint (clamped to avoid wild spinning in narrow locks!)
            const rawTargetYaw = Math.atan2(-dWx, -dWz);
            const maxYaw = this.harbor.shape === 'lock_narrow' && b.z > this.harbor.z + 24 ? 0.18 : 0.65;
            const targetYaw = Math.max(-maxYaw, Math.min(maxYaw, rawTargetYaw));
            let yErr = targetYaw - b.yaw;
            while (yErr > Math.PI) yErr -= Math.PI * 2;
            while (yErr < -Math.PI) yErr += Math.PI * 2;
            b.r += (yErr * 1.15 - b.r * 1.25) * dt;

            // Keep controlled safe harbor transit speed (~2.4-2.8 m/s) around tight bends & locks!
            const maxTransitU = this.harbor.difficulty >= 3 ? 2.45 : 2.85;
            if (b.u > maxTransitU) b.u -= (b.u - maxTransitU) * Math.min(1, dt * 1.1);
            else if (b.u < 1.5 && Math.hypot(dWx, dWz) > 12) b.u += (1.8 - b.u) * Math.min(1, dt * 0.7);
          } else {
            // Final Deep Inner Basin -> Velvet Fender Landing into Green Berth!
            const latErr = toBerthX * rx + toBerthZ * rz;
            const nearFenderCap = Math.max(0.18, Math.min(1.35, distToQuayWall * 0.32));
            const rawDesiredV = Math.max(-1.35, Math.min(1.35, latErr * 0.28));
            const pushingTowardQuay = (rawDesiredV * quaySideLocal) > 0;
            const desiredV = pushingTowardQuay
              ? Math.sign(rawDesiredV) * Math.min(Math.abs(rawDesiredV), nearFenderCap)
              : rawDesiredV;
            b.v += (desiredV - b.v) * Math.min(1, dt * 2.4);

            let yawErr = ((b.yaw % Math.PI) + Math.PI) % Math.PI;
            if (yawErr > Math.PI * 0.5) yawErr -= Math.PI;
            b.r += (-yawErr * 1.15 - b.r * 1.30) * dt;

            const fwdErr = toBerthX * fx + toBerthZ * fz;
            if (distToNorthWall < 12 && b.u > 0.15) {
              b.u -= Math.min(b.u, tugPower * 1.5 * dt);
            } else if (distBerth < 46) {
              const desiredU = Math.max(-0.9, Math.min(1.35, fwdErr * 0.10));
              b.u += (desiredU - b.u) * Math.min(1, dt * 1.25);
            } else if (Math.abs(b.u) > 2.2) {
              b.u *= Math.max(0.75, 1 - dt * 0.85);
            }
          }
        }

        // Emit vigorous white ASD thruster wash foam behind the working tugboat!
        if (this.tugWorld.init && Math.random() < dt * (order === 'auto' ? 32 : 48)) {
          const tfx = -Math.sin(this.tugWorld.yaw), tfz = -Math.cos(this.tugWorld.yaw);
          this.particles.push({
            x: this.tugWorld.x - tfx * 4.2 + (Math.random() - 0.5) * 1.2,
            y: b.y + 0.18,
            z: this.tugWorld.z - tfz * 4.2 + (Math.random() - 0.5) * 1.2,
            vx: -tfx * (4.8 + Math.random() * 2.8) + (Math.random() - 0.5) * 1.2,
            vy: 0.22 + Math.random() * 0.30,
            vz: -tfz * (4.8 + Math.random() * 2.8) + (Math.random() - 0.5) * 1.2,
            life: 0, maxLife: 0.58 + Math.random() * 0.28, isWash: true,
          });
        }
      }

      b.yaw += b.r * dt;

      b.x += (fx * b.u + rx * b.v) * dt;
      b.z += (fz * b.u + rz * b.v) * dt;

      // Harbor Stone Quay Collisions
      const halfB = sc.beam * 0.52;
      const halfL = sc.length * 0.48;
      const checkPts = [
        [b.x + fx * (halfL * 0.72), b.z + fz * (halfL * 0.72), halfB * 0.95],
        [b.x, b.z, halfB],
        [b.x - fx * (halfL * 0.72), b.z - fz * (halfL * 0.72), halfB * 0.95],
      ];
      for (const box of this.harbor.colliders) {
        for (const [px, pz, pr] of checkPts) {
          const cx = Math.max(box.minX, Math.min(px, box.maxX));
          const cz = Math.max(box.minZ, Math.min(pz, box.maxZ));
          const dx = px - cx, dz = pz - cz, d = Math.hypot(dx, dz);
          if (d < pr) {
            const nx = d > 0.001 ? dx / d : 1, nz = d > 0.001 ? dz / d : 0;
            const overlap = pr - d + 0.04;
            b.x += nx * overlap; b.z += nz * overlap;
            const impactSpeedKnots = Math.hypot(b.u, b.v) / 0.5144;
            b.u *= 0.65; b.v *= 0.25; b.r *= 0.5;
            if (impactSpeedKnots > 3.2 && this.invuln <= 0) {
              const dmg = Math.min(24, Math.round((impactSpeedKnots - 2.6) * 3.8));
              this._applyDamage(dmg, impactSpeedKnots > 6.5);
            }
          }
        }
      }

      // Lighthouse island & reef rocks (or Storm Basalt Sea-Stack Cliffs!)
      if (this.stormMode) {
        const speedKn = Math.hypot(b.u, b.v) / 0.5144;
        if (speedKn > this.stormMaxKnots) this.stormMaxKnots = speedKn;

        for (const c of this.stormCliffs) {
          const hitR = c.r * 0.78 + halfB;
          const d = Math.hypot(b.x - c.x, b.z - c.z);
          if (d < hitR) {
            const nx = (b.x - c.x) / (d || 1), nz = (b.z - c.z) / (d || 1);
            b.x += nx * (hitR - d + 0.5);
            b.z += nz * (hitR - d + 0.5);
            if (speedKn > 6 && this.invuln <= 0) {
              const dmg = Math.min(34, Math.max(12, Math.round(speedKn * 0.65)));
              this._applyDamage(dmg, true);
            }
            b.u *= 0.42; b.v *= 0.35; b.r += (nx * rz - nz * rx) * 0.4;
          }
        }

        // Keep boat loosely inside the coastal storm corridor (soft boundary past +/- 125m)
        if (Math.abs(b.x) > 125) {
          b.x = Math.sign(b.x) * 125;
          b.v *= -0.25;
        }

        // Check Storm Harbor Arrival Victory (cross shelter gate z <= -145)!
        if (!this.stormDone && b.z <= this.stormGoalZ + 10 && Math.abs(b.x) < 42) {
          this.stormDone = true;
          b.throttlePort = 0; b.throttleStbd = 0;
          b.u *= 0.35; b.v = 0; b.r = 0;
          if (window.CAP_AUDIO) {
            window.CAP_AUDIO.playBell();
            window.CAP_AUDIO.playHorn(sc.hornFreq || 310, 1.5);
          }
          if (this.cb && typeof this.cb.onStormComplete === 'function') {
            this.cb.onStormComplete({
              won: true,
              elapsed: this.sessionStats.elapsed,
              maxKnots: Math.round(this.stormMaxKnots),
              hull: Math.round(b.hull),
              reward: 25000,
            });
          }
        }
      } else {
        const lhD = Math.hypot(b.x - this.lighthouse.x, b.z - this.lighthouse.z);
        if (lhD < 22 + halfB) {
          const nx = (b.x - this.lighthouse.x) / (lhD || 1), nz = (b.z - this.lighthouse.z) / (lhD || 1);
          b.x += nx * (22 + halfB - lhD + 0.4); b.z += nz * (22 + halfB - lhD + 0.4);
          if (Math.hypot(b.u, b.v) > 1.4 && this.invuln <= 0) this._applyDamage(18, true);
          b.u *= 0.3; b.v *= 0.3;
        }
        for (const rk of this.rocks) {
          const d = Math.hypot(b.x - rk.x, b.z - rk.z), hitR = rk.r + halfB;
          if (d < hitR) {
            b.x += ((b.x - rk.x) / (d || 1)) * (hitR - d + 0.4);
            b.z += ((b.z - rk.z) / (d || 1)) * (hitR - d + 0.4);
            if (Math.hypot(b.u, b.v) > 1.4 && this.invuln <= 0) this._applyDamage(16, true);
            b.u *= 0.35; b.v *= 0.35;
          }
        }
      }

      // Spawn 3D Thruster Lateral Cavitation Water-Wash Jets, Stern Prop-Wash & Bow Spray!
      const bowZ = (this.currentShipMesh && this.currentShipMesh.userData.bowZ) || (-sc.length * 0.4);
      const sternZ = (this.currentShipMesh && this.currentShipMesh.userData.sternZ) || (sc.length * 0.4);
      if (Math.abs(b.bowThruster) > 0.12 && sc.hasBowThruster && Math.random() < dt * 62) {
        const jetSide = -Math.sign(b.bowThruster);
        for (let k = 0; k < 2; k++) {
          this.particles.push({
            x: b.x + fx * (-bowZ + (Math.random() - 0.5) * 0.9) + rx * jetSide * (halfB + 0.35),
            y: b.y + 0.18 + Math.random() * 0.28,
            z: b.z + fz * (-bowZ + (Math.random() - 0.5) * 0.9) + rz * jetSide * (halfB + 0.35),
            vx: rx * jetSide * (5.6 + Math.random() * 4.2) + fx * (Math.random() - 0.5) * 1.4,
            vy: 0.22 + Math.random() * 0.48,
            vz: rz * jetSide * (5.6 + Math.random() * 4.2) + fz * (Math.random() - 0.5) * 1.4,
            life: 0, maxLife: 0.58 + Math.random() * 0.28, isWash: true,
          });
        }
      }
      if (Math.abs(b.sternThruster) > 0.12 && sc.hasSternThruster && Math.random() < dt * 62) {
        const jetSide = -Math.sign(b.sternThruster);
        for (let k = 0; k < 2; k++) {
          this.particles.push({
            x: b.x + fx * (-sternZ + (Math.random() - 0.5) * 0.9) + rx * jetSide * (halfB + 0.35),
            y: b.y + 0.18 + Math.random() * 0.28,
            z: b.z + fz * (-sternZ + (Math.random() - 0.5) * 0.9) + rz * jetSide * (halfB + 0.35),
            vx: rx * jetSide * (5.6 + Math.random() * 4.2) + fx * (Math.random() - 0.5) * 1.4,
            vy: 0.22 + Math.random() * 0.48,
            vz: rz * jetSide * (5.6 + Math.random() * 4.2) + fz * (Math.random() - 0.5) * 1.4,
            life: 0, maxLife: 0.58 + Math.random() * 0.28, isWash: true,
          });
        }
      }
      // Churning Stern Propeller Wash / Twin-Outboard High-Speed Rooster-Tail Spray!
      if (this.stormMode && b.u > 5.0 && this.particles.length < this.maxParticles - 6) {
        // Twin outboard V8 rooster-tail spray plumes shooting astern!
        for (const sgn of [-1, 1]) {
          if (Math.random() < dt * 52) {
            this.particles.push({
              x: b.x - fx * (halfL * 1.06) + rx * sgn * 0.72 + (Math.random() - 0.5) * 0.45,
              y: b.y + 0.25 + Math.random() * 0.35,
              z: b.z - fz * (halfL * 1.06) + rz * sgn * 0.72 + (Math.random() - 0.5) * 0.45,
              vx: -fx * (5.5 + b.u * 0.38) + rx * sgn * (1.2 + Math.random() * 1.8),
              vy: 1.6 + Math.min(3.5, b.u * 0.14) + Math.random() * 1.4,
              vz: -fz * (5.5 + b.u * 0.38) + rz * sgn * (1.2 + Math.random() * 1.8),
              life: 0, maxLife: 0.52 + Math.random() * 0.34, isWash: false,
            });
          }
        }
        // Massive white hurricane bow-wave spray sheets bursting off both chines!
        for (let k = 0; k < 2; k++) {
          if (Math.random() < dt * 56) {
            const side = Math.random() > 0.5 ? 1 : -1;
            this.particles.push({
              x: b.x + fx * (halfL * 0.62) + rx * side * (halfB * 0.85),
              y: b.y + 0.65 + Math.random() * 0.5,
              z: b.z + fz * (halfL * 0.62) + rz * side * (halfB * 0.85),
              vx: rx * side * (4.6 + Math.random() * 4.2) + fx * (b.u * 0.25),
              vy: 2.8 + Math.random() * 3.8,
              vz: rz * side * (4.6 + Math.random() * 4.2) + fz * (b.u * 0.25),
              life: 0, maxLife: 0.55 + Math.random() * 0.35, isWash: false,
            });
          }
        }
      } else {
        if (Math.abs(avgTh) > 0.20 && Math.random() < dt * (28 + Math.abs(avgTh) * 28)) {
          const washDir = avgTh >= 0 ? -1 : 1;
          const spread = (Math.random() - 0.5) * halfB * 0.85;
          this.particles.push({
            x: b.x - fx * (halfL * 0.98) + rx * spread,
            y: b.y + 0.15,
            z: b.z - fz * (halfL * 0.98) + rz * spread,
            vx: fx * washDir * (3.2 + Math.abs(avgTh) * 4.0) + rx * (Math.random() - 0.5) * 1.8,
            vy: 0.18 + Math.random() * 0.32,
            vz: fz * washDir * (3.2 + Math.abs(avgTh) * 4.0) + rz * (Math.random() - 0.5) * 1.8,
            life: 0, maxLife: 0.62 + Math.random() * 0.35, isWash: true,
          });
        }
        if (b.u > 2.4 && Math.random() < dt * 32) {
          const side = Math.random() > 0.5 ? 1 : -1;
          this.particles.push({
            x: b.x + fx * (halfL * 0.88) + rx * side * (halfB * 0.62),
            y: b.y + 0.55,
            z: b.z + fz * (halfL * 0.88) + rz * side * (halfB * 0.62),
            vx: rx * side * (2.6 + Math.random() * 2.5), vy: 2.0 + Math.random() * 2.2, vz: rz * side * (2.6 + Math.random() * 2.5),
            life: 0, maxLife: 0.48 + Math.random() * 0.32, isWash: false,
          });
        }
      }
    }

    // Step RIPAM-Compliant AI Traffic Vessel & Pilot Launch (only in harbor docking mode!)
    if (!this.stormMode) this._stepRipamTraffic(dt);

    // 4-point Hydrodynamic Buoyancy (Synchronized w/ Storm 8m Swells in stormMode!)
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
    const halfL = sc.length * 0.45, halfB = sc.beam * 0.45;
    const ws = Number.isFinite(port.waveScale) ? port.waveScale : 0.4;
    const stF = this.stormMode ? 1.0 : 0.0;
    const bow   = sampleOcean(b.x + fx * halfL, b.z + fz * halfL, this.time, ws, hx, hz, stF);
    const stern = sampleOcean(b.x - fx * halfL, b.z - fz * halfL, this.time, ws, hx, hz, stF);
    const pSide = sampleOcean(b.x - rx * halfB, b.z - rz * halfB, this.time, ws, hx, hz, stF);
    const sSide = sampleOcean(b.x + rx * halfB, b.z + rz * halfB, this.time, ws, hx, hz, stF);
    const damp = 1.0 / Math.pow(sc.mass, 0.35);
    const targetY = (bow.y + stern.y + pSide.y + sSide.y) * 0.25 + (this.stormMode ? 0.38 : 0.08);
    b.y += (targetY - b.y) * Math.min(1, dt * (this.stormMode ? 8.2 : 6.5));
    const planingTrim = this.stormMode ? Math.min(0.12, Math.max(0, b.u) * 0.0046) : 0;
    const bankRoll = this.stormMode ? (-b.r * Math.min(22, Math.max(0, b.u)) * 0.014) : (-b.r * 0.22);
    const pitchTarget = Math.atan2(bow.y - stern.y, halfL * 2) * (this.stormMode ? 0.62 : 0.82) * damp + planingTrim;
    const rollTarget = Math.atan2(pSide.y - sSide.y, halfB * 2) * (this.stormMode ? 0.65 : 0.86) * damp + bankRoll;
    b.pitch += (Math.max(-0.34, Math.min(0.36, pitchTarget)) - b.pitch) * Math.min(1, dt * 5.2);
    b.roll += (Math.max(-0.42, Math.min(0.42, rollTarget)) - b.roll) * Math.min(1, dt * 5.2);
    if (this.stormMode && bow.y > 1.8 && b.u > 14) {
      this.shake = Math.max(this.shake, 0.08 + Math.min(0.18, (bow.y - 1.8) * 0.06));
    }

    // Update spray particles & funnel exhaust smoke
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (!p.isWash) p.vy -= 6.8 * dt;
    }
    const thLoad = (Math.abs(b.throttlePort) + Math.abs(b.throttleStbd)) * 0.5;
    this._stepFunnelSmoke(dt, b.moored ? 0.12 : thLoad, engHealth);

    // Update marine audio engine (rain sound strictly gated by port.hasRain!)
    if (window.CAP_AUDIO) {
      const trLoad = Math.max(Math.abs(b.bowThruster), Math.abs(b.sternThruster), this.tugAssistActive ? 0.45 : 0);
      window.CAP_AUDIO.update3D(thLoad, trLoad, sc.engineFreq, ws, this.stage, calm, !!(port && port.hasRain));
    }
  }

  // ==========================================================================
  // RIPAM (COLREGs) AI TRAFFIC & PILOT LAUNCH CONTROLLER (Rules 9, 15, 16, 17, 34!)
  // ==========================================================================
  _stepRipamTraffic(dt) {
    const b = this.boat;
    const t = this.trafficAI;
    if (t) {
      t.signalCd = Math.max(0, (t.signalCd || 0) - dt);
      const baseYaw = t.dir > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      const tfx = -Math.sin(t.yaw), tfz = -Math.cos(t.yaw);
      const trx = Math.cos(t.yaw), trz = -Math.sin(t.yaw);
      const pfx = -Math.sin(b.yaw), pfz = -Math.cos(b.yaw);
      const prx = Math.cos(b.yaw), prz = -Math.sin(b.yaw);

      const dx = b.x - t.x, dz = b.z - t.z;
      const dist = Math.hypot(dx, dz);
      // Player position in trafficShip's frame (+ahead, +starboard)
      const pAheadOfT = dx * tfx + dz * tfz;
      const pStbdOfT = dx * trx + dz * trz;
      // TrafficShip position in player's frame (+ahead, +starboard)
      const tAheadOfP = (-dx) * pfx + (-dz) * pfz;
      const tStbdOfP = (-dx) * prx + (-dz) * prz;

      let targetYaw = baseYaw;
      let targetSpd = 3.3;

      if (!b.moored && dist < 82) {
        // RULE 15 (Crossing): If player is on trafficShip's STARBOARD bow -> TrafficShip MUST GIVE WAY to STARBOARD & slow down!
        if (pAheadOfT > -8 && pStbdOfT > 2) {
          targetYaw = baseYaw - 0.56;
          targetSpd = dist < 52 ? 1.1 : 1.9;
          if (t.mode !== 'give_way' && t.signalCd <= 0) {
            t.mode = 'give_way';
            t.signalCd = 14;
            if (window.CAP_AUDIO) window.CAP_AUDIO.playRipamSignal(1, 108);
            if (this.cb.onRipamEvent) {
              this.cb.onRipamEvent({
                rule: 'R15',
                tone: 'green',
                msg: '📻 RIPAM R15 : Cargo cède votre priorité tribord · 1 coup bref (vient sur tribord)',
              });
            }
          }
        } else if (tAheadOfP > 4 && tStbdOfP > 2 && dist < 68) {
          // RULE 15/17: TrafficShip is on PLAYER'S STARBOARD -> TrafficShip is STAND-ON (Privilégié)!
          if (t.mode !== 'stand_on_warn' && t.signalCd <= 0 && dist < 58 && b.u > 0.6) {
            t.mode = 'stand_on_warn';
            t.signalCd = 12;
            if (window.CAP_AUDIO) window.CAP_AUDIO.playRipamSignal(5, 108);
            if (this.cb.onRipamEvent) {
              this.cb.onRipamEvent({
                rule: 'R15/34',
                tone: 'red',
                msg: '⚠️ RIPAM R15/34 : Navire privilégié à votre TRIBORD ! Ralentissez (5 coups brefs)',
              });
            }
          }
          // Rule 17b: In-extremis avoidance if player still cuts across bow (<34m)
          if (dist < 34) {
            targetYaw = baseYaw - 0.62;
            targetSpd = 0.4;
          }
        } else {
          t.mode = 'cruise';
        }
      } else {
        t.mode = 'cruise';
        const laneZ = t.dir > 0 ? -64 : -54;
        const zErr = laneZ - t.z;
        targetYaw = baseYaw + (t.dir > 0 ? -1 : 1) * Math.max(-0.22, Math.min(0.22, zErr * 0.015));
      }

      let dy = targetYaw - t.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      t.yaw += Math.max(-0.42 * dt, Math.min(0.42 * dt, dy * 1.4 * dt));
      t.speed += (targetSpd - t.speed) * Math.min(1, dt * 1.8);

      const nfx = -Math.sin(t.yaw), nfz = -Math.cos(t.yaw);
      t.x += nfx * t.speed * dt;
      t.z += nfz * t.speed * dt;
      t.z = Math.max(-92, Math.min(-26, t.z));
      if (t.dir > 0 && t.x > 165) {
        t.dir = -1; t.x = 160; t.z = -54; t.yaw = Math.PI * 0.5; t.mode = 'cruise';
      } else if (t.dir < 0 && t.x < -165) {
        t.dir = 1; t.x = -160; t.z = -64; t.yaw = -Math.PI * 0.5; t.mode = 'cruise';
      }
    }

    // RULE 9 (Narrow Channel): Pilot Launch strictly keeps to its STARBOARD side of the channel & never cuts bow!
    const pl = this.pilotAI;
    if (pl) {
      const targetX = this.harbor.x + 17.5;
      const targetZ = Math.max(this.harbor.z + 48, Math.min(-34, b.z - 26));
      let steerX = targetX - pl.x;
      let steerZ = targetZ - pl.z;
      const pdx = pl.x - b.x, pdz = pl.z - b.z;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist < 22 && pDist > 0.1) {
        steerX += (pdx / pDist) * (22 - pDist) * 1.5;
        steerZ += (pdz / pDist) * (22 - pDist) * 1.5;
      }
      const sLen = Math.hypot(steerX, steerZ);
      if (sLen > 0.8) {
        const spd = Math.min(4.2, sLen * 0.35);
        pl.x += (steerX / sLen) * spd * dt;
        pl.z += (steerZ / sLen) * spd * dt;
        const desiredYaw = Math.atan2(steerX, steerZ);
        let dy = desiredYaw - pl.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        pl.yaw += dy * Math.min(1, dt * 3.0);
      }
    }
  }

  _applyDamage(dmg, heavy) {
    const minHull = this.stormMode ? 0 : 10;
    this.boat.hull = Math.max(minHull, this.boat.hull - dmg);
    this.boat.damageTaken += dmg;
    this.invuln = heavy ? 1.1 : 0.7;
    this.shake = Math.max(this.shake, heavy ? 0.85 : 0.42);
    if (window.CAP_AUDIO) window.CAP_AUDIO.playImpact(heavy);
    if (this.cb.onDamage) this.cb.onDamage(dmg);
    if (this.stormMode && !this.stormDone && this.boat.hull <= 0) {
      this.stormDone = true;
      this.boat.throttlePort = 0;
      this.boat.throttleStbd = 0;
      this.boat.u *= 0.2;
      if (this.cb && typeof this.cb.onStormComplete === 'function') {
        this.cb.onStormComplete({
          won: false,
          elapsed: this.sessionStats.elapsed,
          maxKnots: Math.round(this.stormMaxKnots),
          hull: 0,
          reward: 0,
        });
      }
    }
  }

  getDockingTelemetry() {
    const b = this.boat, h = this.harbor, sc = this.shipClass;
    const isEast = h.berthSide === 'east';
    const quayX = isEast ? (38 + h.x) : (-38 + h.x);
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
    const halfL = sc.length * 0.48;
    const halfB = sc.beam * 0.5;
    const bowX = b.x + fx * halfL;
    const sternX = b.x - fx * halfL;
    const bowDistQuay = Math.max(0, (isEast ? (quayX - bowX) : (bowX - quayX)) - halfB);
    const sternDistQuay = Math.max(0, (isEast ? (quayX - sternX) : (sternX - quayX)) - halfB);
    const distQuay = Math.max(0, (isEast ? (quayX - b.x) : (b.x - quayX)) - halfB);

    const alongOffsetM = Math.round(b.z - h.berthZ);
    const alongZ = Math.abs(alongOffsetM);
    const inBerthZ = alongZ < (26 - sc.length * 0.22 + 8);
    let ang = Math.abs(((b.yaw % Math.PI) + Math.PI) % Math.PI);
    if (ang > Math.PI * 0.5) ang = Math.PI - ang;
    const angleDeg = Math.round((ang * 180) / Math.PI);
    const speedKnots = Math.hypot(b.u, b.v) / 0.5144;
    const surgeKnots = b.u / 0.5144;
    const swayKnots = b.v / 0.5144;
    const distToBerthCenter = Math.hypot(b.x - h.berthX, b.z - h.berthZ);

    // Lateral velocity toward the quay wall in cm/s (real Pilot PPU metric!)
    const vxWorld = fx * b.u + Math.cos(b.yaw) * b.v;
    const latSpeedTowardQuayMS = isEast ? vxWorld : -vxWorld;
    const latSpeedCmS = Math.round(latSpeedTowardQuayMS * 100);
    if (distQuay < 8.5 && latSpeedCmS > (this.sessionStats.maxImpactCmS || 0)) {
      this.sessionStats.maxImpactCmS = latSpeedCmS;
    }

    const nearZone = inBerthZ && distQuay < 16;
    const ready = inBerthZ && distQuay < 6.8 && angleDeg <= 22 && speedKnots <= 2.8;
    return {
      distQuay: Math.round(distQuay * 10) / 10,
      bowDistQuay: Math.round(bowDistQuay * 10) / 10,
      sternDistQuay: Math.round(sternDistQuay * 10) / 10,
      alongOffsetM,
      latSpeedCmS,
      berthSide: h.berthSide,
      distToBerth: Math.round(distToBerthCenter),
      angleDeg,
      speedKnots,
      surgeKnots,
      swayKnots,
      nearZone,
      ready,
    };
  }

  engageMooring() {
    const b = this.boat;
    b.moored = true;
    b.u = 0; b.v = 0; b.r = 0;
    b.throttlePort = 0; b.throttleStbd = 0;
    b.bowThruster = 0; b.sternThruster = 0;
    b.x = this.harbor.berthSide === 'east'
      ? (this.harbor.x + 38 - this.shipClass.beam * 0.5 - 0.8)
      : (this.harbor.x - 38 + this.shipClass.beam * 0.5 + 0.8);
    b.z = Math.max(this.harbor.z - 26, Math.min(this.harbor.z + 14, b.z));
    const a = ((b.yaw % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    b.yaw = (a > Math.PI * 0.5 && a < Math.PI * 1.5) ? Math.PI : 0;
    if (window.CAP_AUDIO) {
      window.CAP_AUDIO.playBell();
      window.CAP_AUDIO.playHorn(this.shipClass.hornFreq, 1.8);
    }
  }

  // ==========================================================================
  // RENDER TRIPLE-A SCENE (HDR + UNREAL BLOOM + VOLUMETRIC + FILM GRADING!)
  // ==========================================================================
  render() {
    if (!this.active || this.contextLost) return;

    const b = this.boat, sc = this.shipClass;
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
    const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);

    // 1) Update Ship Transform
    this.shipContainer.position.set(b.x, b.y, b.z);
    this.shipContainer.rotation.order = 'YXZ';
    this.shipContainer.rotation.set(b.pitch, b.yaw, b.roll);

    // 2) Keep Shadow Frustum, Ocean Mesh & Sky Dome centered around the Ship!
    this.skyDome.position.set(b.x, 0, b.z);
    this.oceanMesh.position.set(Math.round(b.x / 2) * 2, 0, Math.round(b.z / 2) * 2);
    const mood = MOODS[this.lightingMode] || MOODS[1];
    this.sunLight.position.set(b.x + mood.sunDir.x * 120, mood.sunDir.y * 120, b.z + mood.sunDir.z * 120);
    this.sunLight.intensity = mood.sunIntensity + (this.stormMode ? this.lightning * 2.4 : 0);
    this.sunLight.target.position.set(b.x, 0, b.z);
    this.sunLight.target.updateMatrixWorld();

    if (!this.showroomMode && !this.stormMode) {
      const tel = this.getDockingTelemetry();
      if (this.dockingGuide && this.dockingGuide.userData.update) {
        this.dockingGuide.userData.update(this.time, tel, b.moored);
      }
      if (this.harborMesh && this.harborMesh.userData && this.harborMesh.userData.updateBerthBoard) {
        this.harborMesh.userData.updateBerthBoard(tel, b.moored);
      }
    }

    // 3) Compute Camera Position (Unobstructed Forward View + Precision Berth + Bridge + Drone + Storm Action!)
    const shakeX = (Math.random() - 0.5) * this.shake * 0.9;
    const shakeY = (Math.random() - 0.5) * this.shake * 0.9;
    const camTarget = new THREE.Vector3();
    const isLandscape = this.camera.aspect > 1.15;
    const portraitMult = this.camera.aspect < 0.85
      ? Math.min(1.82, 0.90 / Math.max(0.42, this.camera.aspect))
      : 1.0;

    if (this.stormMode) {
      // Dynamic Speed-Punched Action Chase Camera framing BOTH twin V8 outboards + rooster-tail wake!
      const speedFrac = Math.min(1.0, Math.max(0, b.u) / 24.5);
      const targetFov = (isLandscape ? 54 : 62) + speedFrac * 9.5;
      if (Math.abs(this.camera.fov - targetFov) > 0.15) {
        this.camera.fov += (targetFov - this.camera.fov) * 0.12;
        this.camera.updateProjectionMatrix();
      }
      const dist = (isLandscape ? 16.0 : 17.6) * this.orbitZoom;
      const ang = b.yaw + this.orbitYaw * 0.45;
      const camX = b.x + Math.sin(ang) * dist + shakeX * 1.1;
      const camZ = b.z + Math.cos(ang) * dist;
      const camWave = sampleOcean(camX, camZ, this.time, this.port.waveScale || 1.12, this.harbor.x, this.harbor.z, 1.0);
      const camY = Math.max(camWave.y + 2.8, b.y + (isLandscape ? 4.8 : 5.3) + this.orbitPitch * 3.8) + shakeY * 1.1;
      this.camera.position.set(camX, camY, camZ);
      camTarget.set(
        b.x + fx * 26.0,
        b.y + 3.0,
        b.z + fz * 26.0
      );
    } else if (this.showroomMode) {
      const heroR = Math.max(19, sc.length * (this.titleMode ? 1.08 : 1.12) + sc.beam * 0.85) * portraitMult * this.orbitZoom;
      const aimY = Math.max(1.8, sc.length * 0.085);
      const cp = Math.cos(this.orbitPitch), sp = Math.sin(this.orbitPitch);
      const camX = Math.sin(this.orbitYaw) * cp * heroR;
      const camY = aimY + sp * heroR * 0.82;
      const camZ = Math.cos(this.orbitYaw) * cp * heroR;
      this.camera.position.set(camX, camY, camZ);
      if (isLandscape && !this.titleMode) {
        const rightX = Math.cos(this.orbitYaw);
        const rightZ = -Math.sin(this.orbitYaw);
        const sideShift = heroR * 0.21;
        camTarget.set(rightX * sideShift, aimY * 0.72, rightZ * sideShift);
      } else if (isLandscape && this.titleMode) {
        camTarget.set(0, aimY * 0.85, 0);
      } else {
        camTarget.set(0, aimY * 0.35 - (portraitMult - 1.0) * sc.length * 0.08, 0);
      }
    } else if (this.cameraMode === 'bridge') {
      // 'bridge' — Elevated Captain's Bridge Wing looking cleanly right over the bow into port!
      const fwdBridge = sc.id === 'trawler' || sc.id === 'tug' || sc.id === 'psv' || sc.id === 'ferry' || sc.id === 'roro';
      const localEye = new THREE.Vector3(
        0,
        fwdBridge ? Math.max(6.8, sc.length * 0.38) : Math.max(9.2, sc.length * 0.42),
        fwdBridge ? -sc.length * 0.32 : sc.length * 0.12
      );
      const shipEuler = new THREE.Euler(b.pitch * 0.55, b.yaw, b.roll * 0.55, 'YXZ');
      localEye.applyEuler(shipEuler);
      this.camera.position.set(
        b.x + localEye.x + shakeX * 0.35,
        b.y + localEye.y + shakeY * 0.35,
        b.z + localEye.z
      );
      const lookYaw = b.yaw + Math.max(-1.45, Math.min(1.45, this.orbitYaw - 0.14));
      const lx = -Math.sin(lookYaw), lz = -Math.cos(lookYaw);
      camTarget.set(
        this.camera.position.x + lx * 95,
        Math.max(0.8, this.camera.position.y - 8.5),
        this.camera.position.z + lz * 95
      );
    } else if (this.cameraMode === 'berth') {
      // 'berth' — Precision Side-Quay Docking Camera aligned cleanly along the berth fender line!
      const sideSign = this.harbor.berthSide === 'east' ? 1 : -1;
      const distBack = Math.max(20, sc.length * 1.15) * this.orbitZoom;
      const sideOff = sideSign * (sc.beam * 0.85 + 7.5);
      this.camera.position.set(
        b.x + rx * sideOff - fx * distBack * 0.72 + shakeX * 0.4,
        Math.max(9.5, sc.length * 0.44 + 4.0) + shakeY * 0.4,
        b.z + rz * sideOff - fz * distBack * 0.72
      );
      camTarget.set(
        b.x + rx * (sideSign * sc.beam * 0.45) + fx * (sc.length * 0.35),
        b.y + 1.5,
        b.z + rz * (sideSign * sc.beam * 0.45) + fz * (sc.length * 0.35)
      );
    } else if (this.cameraMode === 'drone') {
      const alt = Math.max(48, sc.length * 2.2) * (0.85 + 0.25 * portraitMult);
      this.camera.position.set(b.x + 12, alt, b.z + 20);
      camTarget.set(b.x - 10, 0, b.z - 16);
    } else if (this.cameraMode === 'bow') {
      const baseD = Math.max(20, sc.length * 1.08) * portraitMult * this.orbitZoom;
      const ang = b.yaw + Math.PI + this.orbitYaw;
      const cp = Math.cos(this.orbitPitch), sp = Math.sin(this.orbitPitch);
      this.camera.position.set(
        b.x + Math.sin(ang) * cp * baseD + shakeX,
        Math.max(5.0, b.y + 3.4 + sp * baseD * 0.72) + shakeY,
        b.z + Math.cos(ang) * cp * baseD
      );
      camTarget.set(b.x, b.y + 2.0, b.z);
    } else {
      // 'chase' — Elevated 3/4 Hero Chase View with unobstructed forward sightline over the bow!
      const baseD = Math.max(22.0, sc.length * 1.24 + 6.5) * (isLandscape ? 0.96 : (0.88 + 0.58 * (portraitMult - 1.0))) * this.orbitZoom;
      const ang = b.yaw + this.orbitYaw;
      const cp = Math.cos(this.orbitPitch), sp = Math.sin(this.orbitPitch);
      this.camera.position.set(
        b.x + Math.sin(ang) * cp * baseD + shakeX,
        Math.max(7.2, b.y + 4.4 + sp * baseD * 0.76) + shakeY,
        b.z + Math.cos(ang) * cp * baseD
      );
      camTarget.set(b.x + fx * (sc.length * 0.42), b.y + (isLandscape ? 2.8 : 2.4), b.z + fz * (sc.length * 0.42));
    }
    this.camera.lookAt(camTarget);

    // 4) Animate Lighthouse Volumetric Beam, Storm Waterspout, Buoys & Ocean Multi-Light Reflections!
    const ws = Number.isFinite(this.port.waveScale) ? this.port.waveScale : 0.32;
    const stF = this.stormMode ? 1.0 : 0.0;
    const lp = this.oceanMat.uniforms.uLightPos.value;
    const lc = this.oceanMat.uniforms.uLightCol.value;
    for (let i = 0; i < 10; i++) lp[i].w = 0;

    const nightBoost = this.lightingMode === 3 ? 1.75 : this.lightingMode === 2 ? 1.45 : this.lightingMode === 0 ? 0.65 : 0.12;

    if (this.stormMode && this.stormWaterspout && this.stormWaterspout.userData) {
      const wsUd = this.stormWaterspout.userData;
      wsUd.funnelMat.uniforms.uTime.value = this.time;
      wsUd.funnelMat.uniforms.uLightning.value = this.lightning;
      wsUd.sprayMat.uniforms.uTime.value = this.time;
      this.stormWaterspout.rotation.y = this.time * 0.55;
      wsUd.sprayCollar.rotation.y = -this.time * 1.4;
    }
    if (this.stormMode && this.stormMistCurtains && this.stormMistCurtains.userData) {
      const mm = this.stormMistCurtains.userData.mistMat;
      mm.uniforms.uTime.value = this.time;
      mm.uniforms.uLightning.value = this.lightning;
    }
    if (this.stormMode && this.hullSprayWings && this.hullSprayWings.userData) {
      const sm = this.hullSprayWings.userData.sprayMat;
      sm.uniforms.uTime.value = this.time;
      sm.uniforms.uSpeedFrac.value = Math.min(1.0, Math.max(0.0, b.u / 23.0));
    }

    if (!this.showroomMode) {
      if (this.lighthouseMesh) {
        this.lighthouseMesh.userData.beamGroup.rotation.y = this.beamAngle;
        lp[0].set(this.lighthouse.x, this.stormMode ? 44 : 34, this.lighthouse.z, 5.4 * nightBoost);
        lc[0].set(1.0, 0.88, 0.56);
      }

      for (let i = 0; i < this.buoys.length; i++) {
        const bu = this.buoys[i];
        const bm = this.buoyMeshes[i];
        if (!bm) continue;
        const wv = sampleOcean(bu.x, bu.z, this.time, ws, this.harbor.x, this.harbor.z, stF);
        bm.position.set(bu.x, wv.y - 0.1, bu.z);
        bm.rotation.set(wv.nz * 0.45, 0, -wv.nx * 0.45);
        const blink = Math.sin(this.time * 3.1 + bu.phase) > -0.35 ? 1.0 : 0.25;
        bm.userData.halo.material.opacity = (this.lightingMode === 1 ? 0.3 : 0.94) * blink;
        if (i < 6) {
          lp[1 + i].set(bu.x, wv.y + 4.8, bu.z, 2.4 * blink * nightBoost);
          if (bu.isPort) lc[1 + i].set(1.0, 0.16, 0.12);
          else lc[1 + i].set(0.14, 1.0, 0.46);
        }
      }

      if (!this.stormMode) {
        lp[7].set(this.harbor.pierLeftX ?? (this.harbor.x - 22.5), 7.6, this.harbor.pierZ ?? (this.harbor.z + 41), 2.6 * nightBoost);
        lc[7].set(1.0, 0.18, 0.12);
        lp[8].set(this.harbor.pierRightX ?? (this.harbor.x + 22.5), 7.6, this.harbor.pierZ ?? (this.harbor.z + 41), 2.6 * nightBoost);
        lc[8].set(0.16, 1.0, 0.48);
      }
    }

    lp[9].set(b.x - fx * (sc.length * 0.15), b.y + 5.2, b.z - fz * (sc.length * 0.15), 1.45 * nightBoost);
    lc[9].set(this.stormMode ? 0.85 : 1.0, this.stormMode ? 0.92 : 0.78, this.stormMode ? 1.0 : 0.42);

    // Update Ocean & Sky Uniforms (including Live Thruster Jets & Wind Gust Patches!)
    const wDir = (this.port && Number.isFinite(this.port.windDir)) ? this.port.windDir : 1.0;
    const wKnots = (this.port && Number.isFinite(this.port.windKnots)) ? this.port.windKnots : 8;
    this.skyMat.uniforms.uTime.value = this.time;
    this.skyMat.uniforms.uLightning.value = this.lightning;
    this.oceanMat.uniforms.uTime.value = this.time;
    this.oceanMat.uniforms.uWaveScale.value = ws;
    this.oceanMat.uniforms.uHarborPos.value.set(this.harbor.x, this.harbor.z);
    this.oceanMat.uniforms.uBoatPos.value.set(b.x, b.y, b.z);
    this.oceanMat.uniforms.uBoatForward.value.set(fx, fz);
    this.oceanMat.uniforms.uBoatSize.value.set(sc.length, sc.beam);
    this.oceanMat.uniforms.uBoatSpeed.value = Math.hypot(b.u, b.v);
    this.oceanMat.uniforms.uThrusters.value.set(b.bowThruster || 0, b.sternThruster || 0);
    this.oceanMat.uniforms.uWindDir.value.set(Math.sin(wDir), Math.cos(wDir));
    this.oceanMat.uniforms.uWindStrength.value = Math.min(1.0, Math.max(0.08, (wKnots - 3) / 22));

    // 5) Update Falling Rain Streaks (420 in port rain, 900 fierce diagonal streaks in Hurricane Storm Mode!)
    const showRain = !this.showroomMode && !!(this.port && this.port.hasRain);
    this.rainLines.visible = showRain;
    if (showRain) {
      this.rainMat.opacity = this.stormMode ? 0.34 : 0.26;
      const rArr = this.rainLines.geometry.attributes.position.array;
      const cx = this.camera.position.x, cz = this.camera.position.z;
      const activeCount = this.stormMode ? this.rainDrops.length : Math.min(420, this.rainDrops.length);
      const slantX = this.stormMode ? -0.68 : -0.22;
      const slantY = this.stormMode ? -2.10 : -1.45;
      const slantZ = this.stormMode ? 0.48 : 0.14;
      for (let i = 0; i < this.rainDrops.length; i++) {
        const idx = i * 6;
        if (i >= activeCount) {
          rArr[idx + 1] = -999; rArr[idx + 4] = -999;
          continue;
        }
        const d = this.rainDrops[i];
        d.y -= d.speed * (this.stormMode ? 0.024 : 0.016);
        if (d.y < -1) d.y = 32;
        const wx = cx + d.x, wz = cz + d.z;
        rArr[idx] = wx; rArr[idx + 1] = d.y; rArr[idx + 2] = wz;
        rArr[idx + 3] = wx + slantX; rArr[idx + 4] = d.y + slantY; rArr[idx + 5] = wz + slantZ;
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }

    // 6) Update 3D Spray & Thruster Wash Particles (Cloudy NormalBlending in Storm Mode, ZERO neon sparks!)
    const activeSpray = (this.stormMode && this.stormSprayPoints) ? this.stormSprayPoints : this.sprayPoints;
    if (this.stormSprayPoints) this.stormSprayPoints.visible = !!this.stormMode;
    this.sprayPoints.visible = !this.stormMode;
    const pArr = activeSpray.geometry.attributes.position.array;
    const cArr = activeSpray.geometry.attributes.color.array;
    const nP = Math.min(this.particles.length, this.maxParticles);
    for (let i = 0; i < this.maxParticles; i++) {
      if (i < nP) {
        const p = this.particles[i];
        const fade = Math.max(0, 1 - p.life / p.maxLife);
        pArr[i * 3] = p.x; pArr[i * 3 + 1] = p.y; pArr[i * 3 + 2] = p.z;
        if (this.stormMode) {
          // Natural cool sea-mist white/slate clouds darkening slightly as they dissipate
          const sCol = 0.62 + 0.30 * fade;
          cArr[i * 3]     = sCol * 0.94;
          cArr[i * 3 + 1] = sCol * 0.98;
          cArr[i * 3 + 2] = sCol;
        } else {
          const mult = fade * (p.isWash ? 1.0 : 0.84);
          cArr[i * 3] = (p.isWash ? 0.78 : 0.88) * mult;
          cArr[i * 3 + 1] = (p.isWash ? 0.95 : 0.94) * mult;
          cArr[i * 3 + 2] = 1.0 * mult;
        }
      } else {
        pArr[i * 3 + 1] = -999;
      }
    }
    activeSpray.geometry.attributes.position.needsUpdate = true;
    activeSpray.geometry.attributes.color.needsUpdate = true;

    // 6b) Update Soft Funnel Exhaust Smoke Particles
    const sPosArr = this.smokePoints.geometry.attributes.position.array;
    const sColArr = this.smokePoints.geometry.attributes.color.array;
    const nS = Math.min(this.smokeParticles.length, this.maxSmokeParticles);
    for (let i = 0; i < this.maxSmokeParticles; i++) {
      if (i < nS) {
        const sp = this.smokeParticles[i];
        const fade = Math.max(0, 1 - sp.life / sp.maxLife);
        sPosArr[i * 3] = sp.x; sPosArr[i * 3 + 1] = sp.y; sPosArr[i * 3 + 2] = sp.z;
        const baseShade = (this.lightingMode === 2 ? 0.34 : 0.72) * (1 - sp.dark * 0.62);
        const shade = baseShade * (0.35 + 0.65 * fade);
        sColArr[i * 3] = shade;
        sColArr[i * 3 + 1] = shade * 1.01;
        sColArr[i * 3 + 2] = shade * 1.04;
      } else {
        sPosArr[i * 3 + 1] = -999;
      }
    }
    this.smokePoints.geometry.attributes.position.needsUpdate = true;
    this.smokePoints.geometry.attributes.color.needsUpdate = true;

    // 6c) Dynamically Position, Pivot & Scale Active 3D Harbor Assist Tugboat per Active VHF Order!
    const showTug = !this.showroomMode && this.tugAssistActive && !!this.tugMesh;
    if (this.tugMesh) this.tugMesh.visible = showTug;
    if (this.tugTowLine) this.tugTowLine.visible = showTug;
    if (showTug) {
      const vL = (this.currentShipMesh && this.currentShipMesh.userData.visualLength) || sc.length;
      const vB = (this.currentShipMesh && this.currentShipMesh.userData.visualBeam) || sc.beam;
      const tugScale = Math.min(0.86, Math.max(0.54, vL / 26));
      this.tugMesh.scale.setScalar(tugScale);

      const isEast = this.harbor.berthSide === 'east';
      const toQuayWorldX = isEast ? 1 : -1;
      const quaySideLocal = toQuayWorldX * rx >= 0 ? 1 : -1;
      const offSide = -quaySideLocal; // offshore flank away from quay wall
      const order = this.tugOrder || 'auto';
      const basinEntryZ = this.harbor.basinEntryZ ?? (this.harbor.z + 32);
      const inBasin = (b.z + sc.length * 0.5) < basinEntryZ;
      const mouthGuarded = !inBasin && (b.z - sc.length * 0.5) < (this.harbor.z + 64);

      let targetTx, targetTz, dirX, dirZ, showLine = true;
      if ((order === 'push_quay' && !mouthGuarded) || (order === 'auto' && inBasin)) {
        // PUSHING against the offshore beam perpendicular to the ship toward the quay!
        const contactDist = vB * 0.5 + 5.2 * tugScale + 0.6;
        const fwdOff = vL * 0.14;
        targetTx = b.x + rx * offSide * contactDist + fx * fwdOff;
        targetTz = b.z + rz * offSide * contactDist + fz * fwdOff;
        // Bow of tug faces INWARD toward the ship's hull (pushing toward quay!)
        dirX = -rx * offSide * 0.94 + fx * 0.34;
        dirZ = -rz * offSide * 0.94 + fz * 0.34;
        showLine = false; // Pushing nose-on with bow rubber fender!
      } else if (order === 'pull_off') {
        // PULLING OFFSHORE on a taut hawser away from the quay wall!
        const pullDist = vB * 0.5 + 6.5 * tugScale + 5.5;
        const fwdOff = vL * 0.18;
        targetTx = b.x + rx * offSide * pullDist + fx * fwdOff;
        targetTz = b.z + rz * offSide * pullDist + fz * fwdOff;
        // Bow of tug points OUTWARD away from ship pulling hard on the hawser!
        dirX = rx * offSide * 0.92 + fx * 0.38;
        dirZ = rz * offSide * 0.92 + fz * 0.38;
        showLine = true;
      } else if (order === 'brake') {
        // CHECK-TOWING ASTERN on a taut stern/quarter line to arrest headway!
        const brakeSide = offSide * (vB * 0.5 + 4.8 * tugScale + 3.2);
        const aftOff = -vL * 0.42 - 4.5 * tugScale;
        targetTx = b.x + rx * brakeSide + fx * aftOff;
        targetTz = b.z + rz * brakeSide + fz * aftOff;
        // Bow faces ASTERN pulling backward against ship's momentum!
        dirX = -fx * 0.92 + rx * offSide * 0.36;
        dirZ = -fz * 0.92 + rz * offSide * 0.36;
        showLine = true;
      } else {
        // 'auto' outside basin (or mouth-guarded): Bow Escort Towing ahead guiding cleanly between pierheads!
        const sideDist = vB * 0.5 + 4.2 * tugScale + 3.4;
        const fwdOff = vL * 0.44 + 4.5 * tugScale;
        targetTx = b.x + rx * offSide * sideDist + fx * fwdOff;
        targetTz = b.z + rz * offSide * sideDist + fz * fwdOff;
        dirX = fx * 0.92 + rx * offSide * 0.36;
        dirZ = fz * 0.92 + rz * offSide * 0.36;
        showLine = true;
      }

      // Keep the 3D tugboat mesh itself cleanly outside stone quays & breakwater pierheads!
      if (this.harbor && this.harbor.colliders) {
        const pad = 3.2;
        for (const box of this.harbor.colliders) {
          if (targetTx > box.minX - pad && targetTx < box.maxX + pad && targetTz > box.minZ - pad && targetTz < box.maxZ + pad) {
            const dL = Math.abs(targetTx - (box.minX - pad));
            const dR = Math.abs((box.maxX + pad) - targetTx);
            const dT = Math.abs(targetTz - (box.minZ - pad));
            const dB = Math.abs((box.maxZ + pad) - targetTz);
            const m = Math.min(dL, dR, dT, dB);
            if (m === dL) targetTx = box.minX - pad;
            else if (m === dR) targetTx = box.maxX + pad;
            else if (m === dT) targetTz = box.minZ - pad;
            else targetTz = box.maxZ + pad;
          }
        }
      }

      const targetYaw = Math.atan2(-dirX, -dirZ);
      if (!this.tugWorld.init) {
        this.tugWorld.x = targetTx;
        this.tugWorld.z = targetTz;
        this.tugWorld.yaw = targetYaw;
        this.tugWorld.init = true;
      } else {
        this.tugWorld.x += (targetTx - this.tugWorld.x) * 0.08;
        this.tugWorld.z += (targetTz - this.tugWorld.z) * 0.08;
        let dy = targetYaw - this.tugWorld.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        this.tugWorld.yaw += dy * 0.09;
      }

      const tx = this.tugWorld.x, tz = this.tugWorld.z;
      const tWave = sampleOcean(tx, tz, this.time, ws, this.harbor.x, this.harbor.z);
      this.tugMesh.position.set(tx, tWave.y + 0.04, tz);
      this.tugMesh.rotation.order = 'YXZ';
      this.tugMesh.rotation.set(
        Math.sin(this.time * 2.1) * 0.022,
        this.tugWorld.yaw,
        Math.cos(this.time * 1.8) * 0.028
      );
      if (this.tugMesh.userData && this.tugMesh.userData.radars) {
        for (const rad of this.tugMesh.userData.radars) rad.rotation.y += 0.05;
      }
      if (this.tugTowLine) {
        this.tugTowLine.visible = showLine;
        if (showLine) {
          const anchorAlong = order === 'brake' ? -vL * 0.34 : vL * 0.34;
          const shipPin = new THREE.Vector3(
            b.x + fx * anchorAlong + rx * offSide * (vB * 0.42),
            b.y + Math.max(1.8, vL * 0.085),
            b.z + fz * anchorAlong + rz * offSide * (vB * 0.42)
          );
          const tfx = -Math.sin(this.tugWorld.yaw), tfz = -Math.cos(this.tugWorld.yaw);
          const tugPin = new THREE.Vector3(
            tx - tfx * (3.2 * tugScale),
            tWave.y + 1.55 * tugScale,
            tz - tfz * (3.2 * tugScale)
          );
          const midPin = shipPin.clone().lerp(tugPin, 0.5);
          midPin.y -= 0.42;
          this.tugTowLine.geometry.setFromPoints([shipPin, midPin, tugPin]);
        }
      }
    }

    // 7) Update Living 3D Harbor (Cranes, Trucks, Windsock, RIPAM Traffic Ship, RIPAM Pilot Launch & Seagulls!)
    if (this.harborMesh && this.harborMesh.userData) {
      const ud = this.harborMesh.userData;
      if (ud.rotors) {
        for (const hub of ud.rotors) hub.rotation.z -= 0.018;
      }
      if (ud.harborRadars) {
        for (const hr of ud.harborRadars) hr.rotation.y += 0.034;
      }
      if (ud.windsockGroup && !this.showroomMode) {
        const flutter = Math.sin(this.time * (3.2 + wKnots * 0.25)) * 0.14;
        const droop = Math.max(0.05, 0.58 - (wKnots / 28) * 0.52);
        ud.windsockGroup.rotation.y = wDir + flutter;
        ud.windsockGroup.rotation.x = droop;
      }
      if (ud.craneTrolleys && !this.showroomMode) {
        for (const ct of ud.craneTrolleys) {
          const s1 = 0.5 + 0.5 * Math.sin(this.time * 0.32 + ct.phase);
          const s2 = 0.5 + 0.5 * Math.cos(this.time * 0.48 + ct.phase * 1.3);
          ct.trolley.position.x = 4.5 + s1 * 13.0;
          ct.spreader.position.y = -4.8 - s2 * 4.4;
        }
      }
      if (ud.quayTrucks && !this.showroomMode) {
        for (const tr of ud.quayTrucks) {
          const span = tr.zMax - tr.zMin;
          const cycle = (this.time * tr.speed + (tr.dir > 0 ? 0 : span)) % (span * 2);
          const goingPos = cycle < span;
          tr.mesh.position.z = goingPos ? (tr.zMin + cycle) : (tr.zMax - (cycle - span));
          tr.mesh.rotation.y = goingPos ? 0 : Math.PI;
        }
      }
      if (ud.trafficShip && this.trafficAI && !this.showroomMode) {
        const tai = this.trafficAI;
        const tw = sampleOcean(tai.x, tai.z, this.time, ws, this.harbor.x, this.harbor.z);
        ud.trafficShip.position.set(tai.x - this.harbor.x, tw.y + 0.04, tai.z - this.harbor.z);
        ud.trafficShip.rotation.y = tai.yaw;
        if (ud.trafficShip.userData && ud.trafficShip.userData.radars) {
          for (const rad of ud.trafficShip.userData.radars) rad.rotation.y += 0.04;
        }
        if (ud.trafficShip.userData && ud.trafficShip.userData.updateFlag) {
          ud.trafficShip.userData.updateFlag(this.time, wKnots + tai.speed);
        }
      }
      if (ud.pilotLaunch && this.pilotAI && !this.showroomMode) {
        const pai = this.pilotAI;
        const pw = sampleOcean(pai.x, pai.z, this.time, ws, this.harbor.x, this.harbor.z);
        ud.pilotLaunch.position.set(pai.x - this.harbor.x, pw.y + 0.06, pai.z - this.harbor.z);
        ud.pilotLaunch.rotation.y = pai.yaw;
      }
      if (ud.gulls && !this.showroomMode) {
        const showGulls = this.lightingMode !== 2;
        for (const gl of ud.gulls) {
          gl.mesh.visible = showGulls;
          if (!showGulls) continue;
          const ang = this.time * gl.speed + gl.phase;
          const gx = gl.cx + Math.cos(ang) * gl.orbitR;
          const gz = gl.cz + Math.sin(ang) * (gl.orbitR * 0.78);
          const gy = gl.alt + Math.sin(this.time * 1.1 + gl.phase) * 1.4;
          gl.mesh.position.set(gx, gy, gz);
          const tx = -Math.sin(ang) * gl.speed;
          const tz = Math.cos(ang) * gl.speed * 0.78;
          gl.mesh.rotation.y = Math.atan2(tx, tz);
          gl.mesh.rotation.z = gl.speed > 0 ? 0.22 : -0.22;
          const flap = Math.sin(this.time * 5.8 + gl.phase * 2.1) * 0.42;
          if (gl.mesh.userData.wingL) gl.mesh.userData.wingL.rotation.z = flap;
          if (gl.mesh.userData.wingR) gl.mesh.userData.wingR.rotation.z = -flap;
        }
      }
    }
    this.mooringGroup.visible = !this.showroomMode && b.moored;
    if (this.mooringGroup.visible) {
      const sideSign = this.harbor.berthSide === 'east' ? 1 : -1;
      const qx = this.harbor.x + sideSign * 39.2;
      const bowP = new THREE.Vector3(b.x + fx * (sc.length * 0.42) + rx * sideSign * (sc.beam * 0.35), b.y + 2.4, b.z + fz * (sc.length * 0.42) + rz * sideSign * (sc.beam * 0.35));
      const stnP = new THREE.Vector3(b.x - fx * (sc.length * 0.42) + rx * sideSign * (sc.beam * 0.35), b.y + 2.4, b.z - fz * (sc.length * 0.42) + rz * sideSign * (sc.beam * 0.35));
      this.mooringLines[0].geometry.setFromPoints([bowP, new THREE.Vector3(qx, 4.1, b.z - sc.length * 0.45)]);
      this.mooringLines[1].geometry.setFromPoints([stnP, new THREE.Vector3(qx, 4.1, b.z + sc.length * 0.45)]);
    }

    // 8) Render Full Triple-A HDR + UnrealBloom + Cinematic Grading Pipeline (w/ Direct Mobile Fallback!)
    if (this.useDirectRender) {
      this.renderer.render(this.scene, this.camera);
    } else {
      try {
        this.composer.render();
      } catch {
        this.useDirectRender = true;
        this.renderer.render(this.scene, this.camera);
      }
    }
  }
}

window.CAP_ENGINE = MaritimeEngine3D;
export default MaritimeEngine3D;
