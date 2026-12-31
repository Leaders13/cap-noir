// ============================================================================
// CAP NOIR v30 — Zero-Dependency Offline glTF 2.0 Binary (.GLB) 3D Ship Loader
// Loads external Blender / Sketchfab / CAD .glb ship models with full PBR
// materials (Albedo, Normal, MetallicRoughness, Emissive), auto-orients bow to
// -Z, auto-scales to vessel class length, and persists custom imports in IndexedDB!
// ============================================================================
import * as THREE from '../vendor/three/three.module.min.js';

const COMP_TYPES = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const TYPE_COUNTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

function readAccessor(gltf, binBuffer, accessorIdx) {
  const acc = gltf.accessors[accessorIdx];
  const bv = gltf.bufferViews[acc.bufferView];
  const Typed = COMP_TYPES[acc.componentType];
  const itemSize = TYPE_COUNTS[acc.type];
  const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
  const stride = bv.byteStride || 0;
  const count = acc.count;

  if (!stride || stride === Typed.BYTES_PER_ELEMENT * itemSize) {
    const arr = new Typed(binBuffer, byteOffset, count * itemSize);
    return { array: new Typed(arr), itemSize, normalized: !!acc.normalized };
  }
  // Interleaved vertex attribute unpacking
  const out = new Typed(count * itemSize);
  const view = new DataView(binBuffer);
  const bpe = Typed.BYTES_PER_ELEMENT;
  for (let i = 0; i < count; i++) {
    const base = byteOffset + i * stride;
    for (let k = 0; k < itemSize; k++) {
      const off = base + k * bpe;
      let v = 0;
      if (acc.componentType === 5126) v = view.getFloat32(off, true);
      else if (acc.componentType === 5123) v = view.getUint16(off, true);
      else if (acc.componentType === 5125) v = view.getUint32(off, true);
      else if (acc.componentType === 5121) v = view.getUint8(off);
      else if (acc.componentType === 5122) v = view.getInt16(off, true);
      else if (acc.componentType === 5120) v = view.getInt8(off);
      out[i * itemSize + k] = v;
    }
  }
  return { array: out, itemSize, normalized: !!acc.normalized };
}

async function decodeImageTexture(gltf, binBuffer, texIdx, isSRGB) {
  const texDef = gltf.textures && gltf.textures[texIdx];
  if (!texDef || texDef.source === undefined) return null;
  const imgDef = gltf.images && gltf.images[texDef.source];
  if (!imgDef || imgDef.bufferView === undefined) return null;
  const bv = gltf.bufferViews[imgDef.bufferView];
  const slice = new Uint8Array(binBuffer, bv.byteOffset || 0, bv.byteLength);
  const blob = new Blob([slice], { type: imgDef.mimeType || 'image/png' });
  const bmp = await createImageBitmap(blob);
  const tex = new THREE.Texture(bmp);
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export async function parseGLBArrayBuffer(arrayBuffer) {
  const dv = new DataView(arrayBuffer);
  if (dv.byteLength < 20) throw new Error('Fichier .glb trop court');
  const magic = dv.getUint32(0, true);
  if (magic !== 0x46546C67) throw new Error('Format invalide (fichier .glb binaire glTF 2.0 requis)');

  let offset = 12;
  let gltf = null;
  let binBuffer = null;
  while (offset + 8 <= dv.byteLength) {
    const chunkLen = dv.getUint32(offset, true);
    const chunkType = dv.getUint32(offset + 4, true);
    const dataStart = offset + 8;
    if (chunkType === 0x4E4F534A) {
      const jsonStr = new TextDecoder().decode(new Uint8Array(arrayBuffer, dataStart, chunkLen));
      gltf = JSON.parse(jsonStr);
    } else if (chunkType === 0x004E4942) {
      binBuffer = arrayBuffer.slice(dataStart, dataStart + chunkLen);
    }
    offset = dataStart + chunkLen;
  }
  if (!gltf || !binBuffer) throw new Error('Données JSON/BIN manquantes dans le fichier .glb');

  // Build PBR Materials
  const materials = [];
  const matDefs = gltf.materials || [];
  for (let i = 0; i < matDefs.length; i++) {
    const md = matDefs[i];
    const pbr = md.pbrMetallicRoughness || {};
    const cfg = {
      roughness: pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.48,
      metalness: pbr.metallicFactor !== undefined ? pbr.metallicFactor : 0.25,
      side: md.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      envMapIntensity: 1.35,
    };
    if (Array.isArray(pbr.baseColorFactor)) {
      cfg.color = new THREE.Color(pbr.baseColorFactor[0], pbr.baseColorFactor[1], pbr.baseColorFactor[2]);
      if (pbr.baseColorFactor[3] !== undefined && pbr.baseColorFactor[3] < 0.99) {
        cfg.transparent = true;
        cfg.opacity = pbr.baseColorFactor[3];
      }
    }
    if (md.alphaMode === 'BLEND') cfg.transparent = true;
    if (md.alphaMode === 'MASK') cfg.alphaTest = md.alphaCutoff !== undefined ? md.alphaCutoff : 0.5;
    if (pbr.baseColorTexture) {
      cfg.map = await decodeImageTexture(gltf, binBuffer, pbr.baseColorTexture.index, true);
    }
    if (pbr.metallicRoughnessTexture) {
      const mr = await decodeImageTexture(gltf, binBuffer, pbr.metallicRoughnessTexture.index, false);
      if (mr) { cfg.roughnessMap = mr; cfg.metalnessMap = mr; }
    }
    if (md.normalTexture) {
      cfg.normalMap = await decodeImageTexture(gltf, binBuffer, md.normalTexture.index, false);
    }
    if (md.emissiveTexture) {
      cfg.emissiveMap = await decodeImageTexture(gltf, binBuffer, md.emissiveTexture.index, true);
      cfg.emissive = Array.isArray(md.emissiveFactor)
        ? new THREE.Color(md.emissiveFactor[0], md.emissiveFactor[1], md.emissiveFactor[2])
        : new THREE.Color(0xffffff);
    } else if (Array.isArray(md.emissiveFactor) && (md.emissiveFactor[0] + md.emissiveFactor[1] + md.emissiveFactor[2] > 0.01)) {
      cfg.emissive = new THREE.Color(md.emissiveFactor[0], md.emissiveFactor[1], md.emissiveFactor[2]);
    }
    materials.push(new THREE.MeshStandardMaterial(cfg));
  }
  const defaultMat = new THREE.MeshStandardMaterial({ color: 0xdce4ee, roughness: 0.42, metalness: 0.25, envMapIntensity: 1.2 });

  function buildNode(nodeIdx) {
    const nd = gltf.nodes[nodeIdx];
    const obj = new THREE.Group();
    if (nd.name) obj.name = nd.name;
    if (Array.isArray(nd.matrix)) {
      const m = new THREE.Matrix4().fromArray(nd.matrix);
      m.decompose(obj.position, obj.quaternion, obj.scale);
    } else {
      if (Array.isArray(nd.translation)) obj.position.fromArray(nd.translation);
      if (Array.isArray(nd.rotation)) obj.quaternion.fromArray(nd.rotation);
      if (Array.isArray(nd.scale)) obj.scale.fromArray(nd.scale);
    }
    if (nd.mesh !== undefined && gltf.meshes && gltf.meshes[nd.mesh]) {
      const meshDef = gltf.meshes[nd.mesh];
      for (const prim of (meshDef.primitives || [])) {
        if (!prim.attributes || prim.attributes.POSITION === undefined) continue;
        const geo = new THREE.BufferGeometry();
        const pos = readAccessor(gltf, binBuffer, prim.attributes.POSITION);
        geo.setAttribute('position', new THREE.BufferAttribute(pos.array, pos.itemSize, pos.normalized));
        if (prim.attributes.NORMAL !== undefined) {
          const nrm = readAccessor(gltf, binBuffer, prim.attributes.NORMAL);
          geo.setAttribute('normal', new THREE.BufferAttribute(nrm.array, nrm.itemSize, nrm.normalized));
        }
        if (prim.attributes.TEXCOORD_0 !== undefined) {
          const uv = readAccessor(gltf, binBuffer, prim.attributes.TEXCOORD_0);
          geo.setAttribute('uv', new THREE.BufferAttribute(uv.array, uv.itemSize, uv.normalized));
        }
        if (prim.indices !== undefined) {
          const idx = readAccessor(gltf, binBuffer, prim.indices);
          geo.setIndex(new THREE.BufferAttribute(idx.array, 1));
        }
        if (!geo.attributes.normal) geo.computeVertexNormals();
        const mat = prim.material !== undefined ? (materials[prim.material] || defaultMat) : defaultMat;
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        obj.add(mesh);
      }
    }
    if (Array.isArray(nd.children)) {
      for (const ci of nd.children) obj.add(buildNode(ci));
    }
    return obj;
  }

  const sceneGroup = new THREE.Group();
  const scIdx = gltf.scene !== undefined ? gltf.scene : 0;
  const rootNodes = (gltf.scenes && gltf.scenes[scIdx] && gltf.scenes[scIdx].nodes) || [];
  for (const ni of rootNodes) sceneGroup.add(buildNode(ni));
  return sceneGroup;
}

// Wrap a parsed external .glb model so it conforms 100% to CAP NOIR's vessel dimensions & waterline!
export function normalizeExternalShipModel(rawGroup, shipClass) {
  const root = new THREE.Group();
  const box = new THREE.Box3().setFromObject(rawGroup);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  // Auto-align longest horizontal axis along Z (Bow = -Z, Stern = +Z)
  if (size.x > size.z * 1.12) {
    rawGroup.rotation.y = Math.PI * 0.5;
    rawGroup.updateMatrixWorld(true);
    box.setFromObject(rawGroup);
    box.getSize(size);
    box.getCenter(center);
  }

  const targetL = shipClass.length * (shipClass.id === 'tug' ? 0.96 : (shipClass.id === 'trawler' ? 1.14 : 1.18));
  const curL = Math.max(0.01, size.z);
  const scale = targetL / curL;
  rawGroup.scale.multiplyScalar(scale);
  rawGroup.updateMatrixWorld(true);

  box.setFromObject(rawGroup);
  box.getSize(size);
  box.getCenter(center);

  // Center X/Z at 0 and sit hull comfortably into the waterline (~22% submerged draft!)
  rawGroup.position.x -= center.x;
  rawGroup.position.z -= center.z;
  rawGroup.position.y -= (box.min.y + size.y * 0.20);
  root.add(rawGroup);

  root.userData = {
    isExternalGLB: true,
    radars: [],
    funnelTips: [],
    updateLighting() {},
    updateName() {},
    setFlag() {},
    updateFlag() {},
    dispose() {
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const arr = Array.isArray(o.material) ? o.material : [o.material];
          arr.forEach((m) => {
            if (m.map) m.map.dispose();
            if (m.normalMap) m.normalMap.dispose();
            if (m.roughnessMap) m.roughnessMap.dispose();
            if (m.emissiveMap) m.emissiveMap.dispose();
            m.dispose();
          });
        }
      });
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

// Optional bundled external .glb manifest (zero 404s when empty, auto-loads any ship placed in assets/models/)
let bundledManifest = null;
export async function getBundledGLBUrl(classId) {
  if (!bundledManifest) {
    try {
      const r = await fetch('./assets/models/manifest.json?v=30');
      bundledManifest = r.ok ? await r.json() : {};
    } catch {
      bundledManifest = {};
    }
  }
  return bundledManifest[classId] || null;
}
