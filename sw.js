/* Vanguard Arena service worker: precaches the whole game so it runs offline. */
var CACHE = 'va-cache-v12';
var FILES = [
  './fonts/bungee-latin-400-normal.woff2',
  './fonts/fonts.css',
  './fonts/rajdhani-latin-500-normal.woff2',
  './fonts/rajdhani-latin-700-normal.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './index.html',
  './js/enemies.js',
  './js/fear.js',
  './js/pets.js',
  './js/style.js',
  './js/blood.js',
  './js/gore.js',
  './js/emotes.js',
  './js/hudedit.js',
  './js/extras.js',
  './js/juice.js',
  './js/story.js',
  './js/progression.js',
  './js/pickups.js',
  './js/player.js',
  './js/ui.js',
  './js/world.js',
  './lib/examples/js/loaders/GLTFLoader.js',
  './lib/examples/js/postprocessing/EffectComposer.js',
  './lib/examples/js/postprocessing/MaskPass.js',
  './lib/examples/js/postprocessing/Pass.js',
  './lib/examples/js/postprocessing/RenderPass.js',
  './lib/examples/js/postprocessing/ShaderPass.js',
  './lib/examples/js/postprocessing/UnrealBloomPass.js',
  './lib/examples/js/shaders/CopyShader.js',
  './lib/examples/js/shaders/LuminosityHighPassShader.js',
  './lib/three.min.js',
  './manifest.webmanifest'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    return hit || fetch(e.request).then(function (res) {
      if (res && res.ok && new URL(e.request.url).origin === location.origin) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      }
      return res;
    });
  }));
});
