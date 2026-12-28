/* 실타래 수비대 - offline cache. tools/make_web.js fills VERSION and FILES. Works under any sub-folder (relative paths). */
var VERSION = '1.2.0-a307b780';
var FILES = ["./","css/style.css","icons/apple-touch-180.png","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","index.html","js/app.js","js/art.js","js/audio.js","js/battle.js","js/core.js","js/econ.js","js/endless.js","js/gen.js","js/keep.js","js/levels.js","js/puzzle-ui.js","js/save.js","js/transfer.js","js/version.js","js/village.js","manifest.webmanifest","privacy.html","share.png"];
var CACHE = 'siltarae-' + VERSION;
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); }) /* reload = past the browser's own 10-minute cache, or a new version could be built from old files */.then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('siltarae-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) { if (res && res.ok) c.put(req, res.clone()); return res; })
        .catch(function () { return req.mode === 'navigate' ? c.match('index.html') : Response.error(); });
    });
  }));
});
