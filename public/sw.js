// Garagem Pro — service worker: deixa o app instalável e abre offline a última versão.
const CACHE = "garagem-pro-v3";
const SHELL = ["/", "/manifest.webmanifest?v=3", "/favicon.svg?v=3", "/icon-192.png?v=3", "/icon-512.png?v=3", "/icon-512-maskable.png?v=3", "/apple-touch-icon.png?v=3", "/brand/garagem-wide.webp?v=3", "/brand/garagem-mobile.webp?v=3"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("garagem-pro-") && k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // Rede primeiro (dados sempre atuais); cache só se estiver offline.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && req.mode === "navigate") {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/", copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || (req.mode === "navigate" ? caches.match("/") : Response.error())).then(r => r || Response.error())),
  );
});
