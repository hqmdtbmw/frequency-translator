// Service worker: cache first, offline use. No network needed after install.
var CACHE = 'frequency-translator-v1.2';
var FILES = [
  'index.html', 'styles.css', 'manifest.webmanifest',
  'src/spectrum.js', 'src/essence.js', 'src/audio.js', 'src/rf.js',
  'src/anomaly.js', 'src/wifi.js', 'src/sensors.js', 'src/app.js',
  'src/knowledge/decoders.json', 'src/knowledge/confidence.json',
  'src/knowledge/hardware.json', 'src/knowledge/limits.json',
  'icon-192.png', 'icon-512.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }));
});
self.addEventListener('fetch', function (e) {
  e.respondWith(caches.match(e.request).then(function (r) { return r || fetch(e.request); }));
});
