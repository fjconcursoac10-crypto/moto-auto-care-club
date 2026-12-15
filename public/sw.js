// Garagem Pro: network-first, versioned installation assets.
const CACHE = "garagem-pro-v6";
const SHELL = ["/manifest.webmanifest?v=4","/favicon.svg?v=3","/icon-192.png?v=4","/icon-512.png?v=4","/icon-512-maskable.png?v=4","/apple-touch-icon.png?v=4","/brand/garagem-wide.webp?v=3","/brand/garagem-mobile.webp?v=3","/brand/gol-g6-studio.webp?v=gallery2","/brand/cb650r-studio.webp?v=gallery2","/brand/empty-garage-studio.webp?v=gallery2"];
self.addEventListener("install",e=>{
 e.waitUntil((async()=>{const cache=await caches.open(CACHE);await Promise.allSettled(SHELL.map(async url=>{const res=await fetch(url,{cache:"reload"});if(res.ok&&!res.headers.get("content-type")?.includes("text/html"))await cache.put(url,res);}));await self.skipWaiting();})());
});
self.addEventListener("activate",e=>{
 e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("garagem-pro-")&&key!==CACHE)await caches.delete(key);await self.clients.claim();})());
});
self.addEventListener("fetch",e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin)return;
 // Do not cache authentication callbacks or private data.
 if(req.mode==="navigate"){
  e.respondWith(fetch(req,{cache:"no-store"}).catch(()=>new Response('<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Garagem Pro</title><body style="background:#121413;color:#fff;font:16px system-ui;padding:32px"><h1>Garagem Pro</h1><p>Sem conexão. Conecte-se à internet para acessar sua garagem.</p><a style="color:#edb747" href="/">Tentar novamente</a></body></html>',{status:503,headers:{"Content-Type":"text/html; charset=utf-8"}})));
  return;
 }
 if(SHELL.includes(url.pathname+url.search))e.respondWith(fetch(req).catch(async()=>await caches.match(req)||Response.error()));
});
