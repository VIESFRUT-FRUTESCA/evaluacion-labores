// Guarda la app de Despachos y alícuotas en el teléfono para que abra y funcione sin internet.
const CACHE='guias-v12';
const FILES=['./','index.html','guias.css','guias.js','alicuotas-data.js','manifest.webmanifest','base.css','icon.svg','icon-180.png','icon-192.png','icon-512.png','icon-maskable.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('guias-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
// Primero la copia del teléfono (abre al instante, con o sin señal); por detrás se trae la versión nueva si hay internet.
// Cuando se publica una versión nueva cambia CACHE, el teléfono la descarga completa y la app se recarga sola.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(caches.open(CACHE).then(async c=>{
    const hit=await c.match(e.request,{ignoreSearch:true});
    const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok)c.put(e.request,r.clone());return r});
    if(hit){e.waitUntil(net.catch(()=>{}));return hit}
    return net.catch(async()=>(e.request.mode==='navigate'&&await c.match('index.html'))||Response.error());
  }));
});
