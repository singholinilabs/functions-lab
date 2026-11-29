"""Builds the installable web app (PWA) folder from the single-file Studio."""
import os, sys, json, shutil, hashlib
from PIL import Image, ImageDraw
SRC = sys.argv[1]; OUT = sys.argv[2]
if os.path.isdir(OUT): shutil.rmtree(OUT)
os.makedirs(os.path.join(OUT, 'icons'))

def icon(size, maskable=False):
    S = size * 4  # draw big, then shrink for smooth edges
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    grad = Image.new('RGBA', (S, S))
    gd = ImageDraw.Draw(grad)
    for i in range(S):  # teal to cyan diagonal-ish gradient
        t = i / (S - 1); c = tuple(int(a + (b - a) * t) for a, b in zip((13, 148, 136), (6, 182, 212)))
        gd.line([(0, i), (S, i)], fill=c + (255,))
    mask = Image.new('L', (S, S), 0); md = ImageDraw.Draw(mask)
    if maskable: md.rectangle([0, 0, S, S], fill=255)
    else: md.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)
    im.paste(grad, (0, 0), mask)
    # chip glyph (same as the app logo), inside the safe zone for maskable icons
    k = S * (0.5 if maskable else 0.62) / 24; ox = (S - 24 * k) / 2; oy = ox
    P = lambda x, y: (ox + x * k, oy + y * k); w = max(2, int(2.2 * k))
    d.rounded_rectangle([P(6, 6), P(18, 18)], radius=int(2 * k), outline='white', width=w)
    d.rounded_rectangle([P(9.5, 9.5), P(14.5, 14.5)], radius=int(0.8 * k), fill='white')
    for a in (9, 15):
        d.line([P(a, 2), P(a, 6)], fill='white', width=w); d.line([P(a, 18), P(a, 22)], fill='white', width=w)
        d.line([P(2, a), P(6, a)], fill='white', width=w); d.line([P(18, a), P(22, a)], fill='white', width=w)
    return im.resize((size, size), Image.LANCZOS)

icon(192).save(os.path.join(OUT, 'icons', 'icon-192.png'))
icon(512).save(os.path.join(OUT, 'icons', 'icon-512.png'))
icon(512, True).save(os.path.join(OUT, 'icons', 'maskable-512.png'))
icon(180, True).convert('RGB').save(os.path.join(OUT, 'icons', 'apple-touch-icon.png'))

manifest = {
  "name": "Function Machines Studio", "short_name": "Function Machines",
  "description": "Learn Arduino by watching it think: missions, blocks, a 3D lab bench and the real code, for every Arduino board. Works offline.",
  "id": "./", "start_url": "./", "scope": "./", "display": "standalone",
  "orientation": "any", "background_color": "#eef3f7", "theme_color": "#0d9488", "lang": "en-NZ",
  "categories": ["education"],
  "icons": [{"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "icons/maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}
json.dump(manifest, open(os.path.join(OUT, 'manifest.webmanifest'), 'w'), indent=2)

html = open(SRC, encoding='utf-8').read()
ver = hashlib.sha1(html.encode()).hexdigest()[:10]
head = ('<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" type="image/png" sizes="192x192" href="icons/icon-192.png">\n'
        '<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">\n')
assert '</title>' in html; html = html.replace('</title>', '</title>\n' + head, 1)
reg = ("<script>/* offline app: the service worker keeps a copy so it opens with no internet */\n"
       "if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){addEventListener('load',()=>{const first=!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js').then(r=>{const w=r.installing||r.waiting;if(first&&w)w.addEventListener('statechange',()=>{if(w.state==='activated'){try{if(!localStorage.getItem('fms-offline-told')){localStorage.setItem('fms-offline-told','1');var t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent='Ready to work offline';document.body.appendChild(t);setTimeout(()=>t.remove(),3500);}}catch(e){}}});}).catch(()=>{});});}\n</script>\n")
i = html.rindex('</body>'); html = html[:i] + reg + html[i:]
open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(html)

sw = f"""/* Function Machines Studio service worker {ver}
   Opens instantly from the saved copy (so it works offline and on slow school wifi), and quietly fetches the newest
   version in the background, ready for next time. Icons and the manifest: saved copy first. Only this site's own files are touched; nothing is sent anywhere. */
const CACHE='fms-{ver}';
const FILES=['./','./index.html','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())); }});
self.addEventListener('activate',e=>{{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('fms-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); }});
function refresh(){{ return fetch('./index.html',{{cache:'no-cache'}}).then(res=>{{ if(res.ok){{ const copy=res.clone(); caches.open(CACHE).then(c=>c.put('./index.html',copy)); }} return res; }}); }}
self.addEventListener('fetch',e=>{{ const r=e.request; if(r.method!=='GET'||new URL(r.url).origin!==location.origin) return;
 /* The v3 beta lives in ./v3/ and is not part of the offline copy: leave its requests to the browser,
    otherwise every visit to ./v3/ would be answered with the saved main page. */
 if(new URL(r.url).pathname.startsWith(new URL('./v3/',location.href).pathname)) return;
 if(r.mode==='navigate'){{ const net=refresh(); e.waitUntil(net.catch(()=>{{}}));
  e.respondWith(caches.match('./index.html').then(h=>h||net.catch(()=>caches.match('./')))); return; }}
 e.respondWith(caches.match(r,{{ignoreSearch:true}}).then(hit=>hit||fetch(r).then(res=>{{ if(res.ok){{ const copy=res.clone(); caches.open(CACHE).then(c=>c.put(r,copy)); }} return res; }})));
}});
"""
open(os.path.join(OUT, 'sw.js'), 'w').write(sw)
open(os.path.join(OUT, '.nojekyll'), 'w').write('')  # GitHub Pages: keep the .well-known folder
print('built', OUT, ver)
