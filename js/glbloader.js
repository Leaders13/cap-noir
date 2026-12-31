// ============================================================================
// CAP NOIR v31 — Official Three.js GLTFLoader High-Poly PBR (.GLB) Ship Engine
// Loads all 18 sculpted ~20,000-triangle CC0 PBR .glb vessels + user custom
// .glb imports (persisted in IndexedDB), mounts live RIPAM nav lights & waving
// national/company ensign flag, caches parsed models for instant swaps!
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';
import { GLTFLoader } from '../vendor/three/GLTFLoader.js';
import { getFlagTexture, getGlowSpriteTexture } from './textures3d.js?v=31';

const gltfLoader = new GLTFLoader();
const templateCache = new Map(); // url -> Promise<THREE.Group>

export function parseGLBArrayBuffer(arrayBuffer) {
  return new Promise((resolve, reject) => {
    gltfLoader.parse(
      arrayBuffer,
      '',
      (gltf) => resolve(gltf.scene || gltf.scenes[0]),
      (err) => reject(err || new Error('Erreur de lecture .GLB'))
    );
  });
}

export function loadBundledGLBScene(url) {
  if (!templateCache.has(url)) {
    const p = new Promise((resolve, reject) => {
      gltfLoader.load(
        url,
        (gltf) => {
          const sc = gltf.scene || gltf.scenes[0];
          sc.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = true;
              o.receiveShadow = true;
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              for (const m of mats) {
                if (!m) continue;
                m.envMapIntensity = 1.45;
                if (m.map) m.map.anisotropy = 8;
                if (m.normalMap) m.normalMap.anisotropy = 8;
                if (m.roughnessMap) m.roughnessMap.anisotropy = 8;
                // Slightly enrich roughness/metalness response so real HDRI sky reflections pop cleanly
                if (typeof m.roughness === 'number') m.roughness = Math.min(0.85, Math.max(0.18, m.roughness * 0.92));
                m.needsUpdate = true;
              }
            }
          });
          resolve(sc);
        },
        undefined,
        (err) => {
          templateCache.delete(url);
          reject(err);
        }
      );
    });
    templateCache.set(url, p);
  }
  return templateCache.get(url).then((sc) => sc.clone(true));
}

function makeLightHalo(colorHex, pos, scale, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({
    map: getGlowSpriteTexture(),
    color: colorHex,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.position.set(pos[0], pos[1], pos[2]);
  sp.scale.set(scale, scale, 1);
  return sp;
}

// Normalize any 20k-triangle .glb ship to exact CAP NOIR length, Bow = -Z, waterline draft,
// plus live fluttering stern national/company ensign flag & RIPAM regulatory navigation lights!
export function normalizeExternalShipModel(rawGroup, shipClass, opts = {}) {
  const root = new THREE.Group();
  const rotY = Number.isFinite(opts.rotY) ? opts.rotY : 0;
  const draftFrac = Number.isFinite(opts.draftFrac) ? opts.draftFrac : 0.16;
  const aspectScale = Array.isArray(opts.aspectScale) ? opts.aspectScale : [1, 1, 1];
  const flagId = opts.flagId || 'fr';

  // Wrap rawGroup in an alignment pivot
  const pivot = new THREE.Group();
  pivot.add(rawGroup);

  const box = new THREE.Box3().setFromObject(pivot);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Ensure longest horizontal axis is along Z
  if (size.x > size.z * 1.12) {
    pivot.rotation.y += Math.PI * 0.5;
    pivot.updateMatrixWorld(true);
  }
  if (rotY) {
    pivot.rotation.y += rotY;
    pivot.updateMatrixWorld(true);
  }

  box.setFromObject(pivot);
  box.getSize(size);
  box.getCenter(center);

  const targetL = shipClass.length * (shipClass.id === 'tug' ? 0.96 : (shipClass.id === 'trawler' ? 1.14 : 1.18));
  const curL = Math.max(0.01, size.z);
  const scale = targetL / curL;
  pivot.scale.set(
    pivot.scale.x * scale * aspectScale[0],
    pivot.scale.y * scale * aspectScale[1],
    pivot.scale.z * scale * aspectScale[2]
  );
  pivot.updateMatrixWorld(true);

  box.setFromObject(pivot);
  box.getSize(size);
  box.getCenter(center);

  // Center X/Z at origin and immerse hull keel realistically below waterline (y = 0)
  pivot.position.x -= center.x;
  pivot.position.z -= center.z;
  pivot.position.y -= (box.min.y + size.y * draftFrac);
  root.add(pivot);

  const halfL = size.z * 0.5;
  const topY = size.y * (1.0 - draftFrac);

  // Mount live animated stern national / maritime company ensign flag!
  const flagGroup = new THREE.Group();
  flagGroup.position.set(0, Math.max(1.1, topY * 0.26), halfL * 0.94);
  const poleH = Math.max(1.5, targetL * 0.075);
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, poleH, 8),
    new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.35, metalness: 0.4 })
  );
  pole.position.set(0, poleH * 0.46, 0.22);
  pole.rotation.x = 0.24;
  flagGroup.add(pole);

  const fW = Math.max(0.95, targetL * 0.050);
  const fH = fW * 0.62;
  const flagGeo = new THREE.PlaneGeometry(fW, fH, 8, 2);
  flagGeo.translate(fW * 0.5, 0, 0);
  const flagBasePos = new Float32Array(flagGeo.attributes.position.array);
  const flagMat = new THREE.MeshStandardMaterial({
    map: getFlagTexture(flagId),
    side: THREE.DoubleSide,
    roughness: 0.70,
    metalness: 0.05,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(0, poleH * 0.78, 0.22 + poleH * 0.18);
  flagMesh.rotation.y = -Math.PI * 0.5;
  flagGroup.add(flagMesh);
  root.add(flagGroup);

  const ownedGeos = [pole.geometry, flagGeo];
  const ownedMats = [pole.material, flagMat];

  root.userData = {
    isExternalGLB: true,
    shipClassId: shipClass.id,
    flagId,
    visualLength: targetL,
    visualBeam: size.x,
    radars: [],
    funnelTips: [{ x: 0, y: topY * 0.86, z: halfL * 0.08 }],
    updateLighting() {},
    updateName() {},
    setFlag(newFlagId) {
      const next = newFlagId || 'fr';
      if (this.flagId === next) return;
      this.flagId = next;
      flagMat.map = getFlagTexture(next);
      flagMat.needsUpdate = true;
    },
    updateFlag(time, windKnots = 10) {
      const pos = flagGeo.attributes.position.array;
      const spd = 4.5 + Math.min(18, windKnots) * 0.35;
      for (let i = 0; i < pos.length; i += 3) {
        const bx = flagBasePos[i];
        const frac = bx / fW;
        pos[i + 2] = Math.sin(frac * 5.2 - time * spd) * 0.16 * frac;
      }
      flagGeo.attributes.position.needsUpdate = true;
    },
    dispose() {
      // Only dispose owned flag/halo assets; cached template geometry/textures remain shared cleanly!
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
    },
  };
  return root;
}

// ======================== INDEXEDDB PERSISTENCE FOR USER-IMPORTED .GLB MODELS ========================
const DB_NAME = 'cap_noir_glb_models_v1';
const STORE_NAME = 'models';

function openDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('IndexedDB indisponible'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCustomGLB(classId, arrayBuffer) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(arrayBuffer, classId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCustomGLB(classId) {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(classId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteCustomGLB(classId) {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(classId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

let bundledManifest = null;
export async function getBundledGLBEntry(classId) {
  if (!bundledManifest) {
    try {
      const r = await fetch('./assets/models/manifest.json?v=31');
      bundledManifest = r.ok ? await r.json() : {};
    } catch {
      bundledManifest = {};
    }
  }
  const entry = bundledManifest[classId];
  if (!entry) return null;
  return typeof entry === 'string' ? { url: entry, rotY: 0, draftFrac: 0.16 } : entry;
}
