/* sw.js — 离线缓存。版本号在构建时写入，每次发布新版本都会换一个新缓存。
   网页本身：先联网取最新版（4 秒内没回应或没网就用缓存）；图标等文件：先用缓存。 */
var V = 'fit-2026.12.25';
var SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(V).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('fit-') === 0 && k !== V && k !== V + '-cdn'; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function fromCache() { return caches.match('./index.html').then(function (m) { return m || caches.match('./'); }); }
self.addEventListener('fetch', function (e) {
  var r = e.request; if (r.method !== 'GET') return;
  var u = new URL(r.url);
  if (r.mode === 'navigate') {
    e.respondWith(new Promise(function (resolve) {
      var done = false, fin = function (x) { if (!done && x) { done = true; resolve(x); } };
      var t = setTimeout(function () { fromCache().then(fin); }, 4000);
      fetch(r).then(function (res) {
        if (res.ok) { var cp = res.clone(); caches.open(V).then(function (c) { c.put('./index.html', cp); }); }
        clearTimeout(t); fin(res);
      }).catch(function () { clearTimeout(t); fromCache().then(function (m) { fin(m || Response.error()); }); });
    }));
    return;
  }
  if (u.origin === self.location.origin) {
    e.respondWith(caches.match(r, { ignoreSearch: true }).then(function (m) { return m || fetch(r); }));
    return;
  }
  if (u.hostname === 'cdn.jsdelivr.net') {
    e.respondWith(caches.open(V + '-cdn').then(function (c) {
      return c.match(r).then(function (m) {
        var f = fetch(r).then(function (res) { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }).catch(function () { return m; });
        return m || f;
      });
    }));
  }
});
