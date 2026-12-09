// Guarda la app de guías en el teléfono para que abra sin internet.
const CACHE='guias-v7';
const FILES=['./','index.html','guias.css','guias.js','alicuotas-data.js','manifest.webmanifest','base.css','icon.svg','icon-180.png','icon-192.png','icon-512.png','icon-maskable.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('guias-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  // Primero la red (para recibir actualizaciones); sin señal o si tarda más de 4 s, la copia guardada.
  const cached=()=>caches.open(CACHE).then(c=>c.match(e.request,{ignoreSearch:true}).then(r=>r||c.match('index.html')));
  const net=fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c))}return r});
  e.respondWith(Promise.race([net,new Promise((_,no)=>setTimeout(no,4000))]).catch(()=>cached().then(r=>r||net)));
});
