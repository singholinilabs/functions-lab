/* Function Machines Studio service worker (old lab at the site root) 2026-12-05a
   Opens the old lab instantly from the saved copy (so it works offline and on slow school wifi), and quietly fetches
   the newest version in the background, ready for next time. Icons and the manifest: saved copy first.
   It ONLY answers for the old lab's own files (the files in this folder and ./icons/). Every other page in a sub
   folder (./owner/, ./teach/, ./school/, ./learn/, ./kits/, ./v3/ and any new one) is left to the network, so it is
   never answered with the old lab. Only this site's own files are touched; nothing is sent anywhere.
   Studio 4.35: the cache name changed, so on activate every older saved copy is deleted. */
const CACHE='fms-root-2026-12-05a';
const FILES=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'];
const BASE=new URL('./',location.href).pathname;
/* true only for the old lab's own files: a file right in this folder (no sub folder), or an icon */
function mine(p){ if(!p.startsWith(BASE)) return false; const rest=p.slice(BASE.length); return rest==='' || !rest.includes('/') || rest.startsWith('icons/'); }
function isPage(p){ const rest=p.slice(BASE.length); return rest==='' || rest==='index.html'; }
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('fms-')&&!k.startsWith('fms3-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
function refresh(){ return fetch('./index.html',{cache:'no-cache'}).then(res=>{ if(res.ok){ const copy=res.clone(); caches.open(CACHE).then(c=>c.put('./index.html',copy)); } return res; }); }
self.addEventListener('fetch',e=>{ const r=e.request; if(r.method!=='GET') return; const url=new URL(r.url);
 if(url.origin!==location.origin) return;
 if(!mine(url.pathname)) return;               /* any sub folder page or file: straight to the network */
 if(r.mode==='navigate'){
  if(!isPage(url.pathname)) return;            /* e.g. ./sitemap.xml opened as a page: network */
  const net=refresh(); e.waitUntil(net.catch(()=>{}));
  e.respondWith(caches.match('./index.html',{cacheName:CACHE}).then(h=>h||net.catch(()=>caches.match('./')))); return; }
 e.respondWith(caches.match(r,{ignoreSearch:true,cacheName:CACHE}).then(hit=>hit||fetch(r).then(res=>{ if(res.ok){ const copy=res.clone(); caches.open(CACHE).then(c=>c.put(r,copy)); } return res; })));
});
