/* Function Machines Studio service worker 1efaecf287
   Opens instantly from the saved copy (so it works offline and on slow school wifi), and quietly fetches the newest
   version in the background, ready for next time. Icons and the manifest: saved copy first. Only this site's own files are touched; nothing is sent anywhere. */
const CACHE='fms-1efaecf287';
const FILES=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('fms-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
function refresh(){ return fetch('./index.html',{cache:'no-cache'}).then(res=>{ if(res.ok){ const copy=res.clone(); caches.open(CACHE).then(c=>c.put('./index.html',copy)); } return res; }); }
self.addEventListener('fetch',e=>{ const r=e.request; if(r.method!=='GET'||new URL(r.url).origin!==location.origin) return;
 /* The v3 beta lives in ./v3/ and is not part of the offline copy: leave its requests to the browser,
    otherwise every visit to ./v3/ would be answered with the saved main page. */
 if(new URL(r.url).pathname.startsWith(new URL('./v3/',location.href).pathname)) return;
 /* Same for the Learn pages in ./learn/: they are separate pages, never the saved main page. */
 if(new URL(r.url).pathname.startsWith(new URL('./learn/',location.href).pathname)) return;
 if(r.mode==='navigate'){ const net=refresh(); e.waitUntil(net.catch(()=>{}));
  e.respondWith(caches.match('./index.html').then(h=>h||net.catch(()=>caches.match('./')))); return; }
 e.respondWith(caches.match(r,{ignoreSearch:true}).then(hit=>hit||fetch(r).then(res=>{ if(res.ok){ const copy=res.clone(); caches.open(CACHE).then(c=>c.put(r,copy)); } return res; })));
});
