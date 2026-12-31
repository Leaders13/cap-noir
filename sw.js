// CAP NOIR — Service Worker (Network-First pour recevoir les MAJ 3D AAA instantanément!)
const CACHE = 'cap-noir-v32';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './js/data.js',
  './js/audio.js',
  './js/worldmap.js',
  './js/textures3d.js',
  './js/shipbuilder3d.js',
  './js/harborbuilder3d.js',
  './js/glbloader.js',
  './js/engine3d.js',
  './js/main.js',
  './vendor/three/three.module.min.js',
  './vendor/three/GLTFLoader.js',
  './vendor/three/RGBELoader.js',
  './vendor/three/BufferGeometryUtils.js',
  './vendor/three/EffectComposer.js',
  './vendor/three/RenderPass.js',
  './vendor/three/UnrealBloomPass.js',
  './vendor/three/ShaderPass.js',
  './vendor/three/Pass.js',
  './vendor/three/MaskPass.js',
  './vendor/three/CopyShader.js',
  './vendor/three/LuminosityHighPassShader.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
