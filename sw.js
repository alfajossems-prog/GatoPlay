// v1798430856
// v1798428318
// v1798426642
// v1797617881
// v1797472836
// v1797460268
// v1797459932
// v1797260995
// v1797091150
// v1796956682
// v1796954184
// v1796665723
// v1796665131
// v1796575838
// v1796571000
// v1796520000
// v1796055866
// v1795616904
// v1795616720
// v1795616388
// v1795616047
// v1795615999
// v1795609014
// v1795605830
// v1795584651
// v1795569215
// v1795568515
// v1795568139
// v1795567261
// v1795566495
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  if (!e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request));
});
