#!/usr/bin/env python3
"""Writes site/v3/sw.js: the service worker that keeps an offline copy of the studio.

Run it after any change to the files in site/v3 and before committing:
    python3 tools/build/make-sw.py site/v3
The list of small "shell" files and a fingerprint of their contents are written into sw.js, so a browser
sees a new sw.js exactly when a shell file changed, fetches the new copies in the background and then
offers the update. Big files (3D engine, camera and voice models, the Arduino compiler in vendor/avr-gcc) are NOT
fetched on a first visit: each is saved the first time it is used.
"""
import hashlib, json, os, sys

root = sys.argv[1] if len(sys.argv) > 1 else 'site/v3'
SHELL_EXT = ('.js', '.mjs', '.css', '.html', '.webmanifest', '.json', '.png', '.webp', '.svg')
SKIP_NAMES = {'sw.js', 'studio-test.js'}                      # test mode is only fetched when asked for
SKIP_DIRS = {'labs', 'samples', 'testdata', 'testhands', 'testwav', 'tools', 'node_modules', 'assets', 'bench'}
BIG = ('three.', 'eecircuit', 'vosk', 'wasm')                # saved on first use instead

files = []
for d, dirs, names in os.walk(root):
    rel_d = os.path.relpath(d, root)
    dirs[:] = [x for x in dirs if x not in SKIP_DIRS and not (rel_d == 'vendor' and x in ('wasm', 'vosk', 'avr-gcc', 'three-addons', 'three-post'))]
    for n in sorted(names):
        rel = os.path.normpath(os.path.join(rel_d, n)).replace(os.sep, '/')
        if n in SKIP_NAMES or not n.endswith(SHELL_EXT) or n.startswith(('test_', 'perf_', 'sim-', 'serve.', 'bench_', 'spike-')): continue
        if rel.startswith('vendor/') and any(b in n for b in BIG): continue
        if rel_d == '.' and n.endswith(('.png', '.json')): continue   # screenshots and package.json in the laptop copy
        if n.endswith('.html') and n != 'index.html': continue
        files.append(rel)
files.sort()
h = hashlib.sha1()
for f in files:
    h.update(f.encode()); h.update(hashlib.sha1(open(os.path.join(root, f), 'rb').read()).digest())
stamp = h.hexdigest()[:10]
# 4.17: the part and character models get their own cache, named by a fingerprint of the models, so a changed model
# reaches people who already saved the old one. The big vendor files keep their cache.
mh = hashlib.sha1()
for sub in ('parts', 'cast'):
    dd = os.path.join(root, sub)
    for n in sorted(os.listdir(dd)) if os.path.isdir(dd) else []:
        if n.endswith('.glb'): mh.update((sub + '/' + n).encode()); mh.update(hashlib.sha1(open(os.path.join(dd, n), 'rb').read()).digest())
mstamp = mh.hexdigest()[:10]
# 6 Dec review M9: the big vendor cache is named by a fingerprint of the big files (path and size), so a new wasm
# never pairs with old glue code after an upgrade. Sizes, not contents: these files are large and almost never change.
bh = hashlib.sha1()
vd = os.path.join(root, 'vendor')
for d, dirs, names in os.walk(vd):
    dirs.sort()
    for n in sorted(names):
        rel = os.path.relpath(os.path.join(d, n), root).replace(os.sep, '/')
        if any(x in rel for x in ('vendor/wasm/', 'vendor/avr-gcc/', 'vendor/vosk', 'vendor/three.', 'vendor/three-addons/', 'eecircuit')) or rel.endswith('.task'):
            bh.update(rel.encode()); bh.update(str(os.path.getsize(os.path.join(d, n))).encode())
bstamp = bh.hexdigest()[:10]
shell = ['./' + f for f in files]   # no './': page visits are answered with ./index.html, and not every server lists a folder

sw = """/* Function Machines Studio service worker. WRITTEN BY tools/build/make-sw.py, do not edit by hand.
   It keeps a copy of the studio on this device, so the second visit opens from the saved copy (fast on slow
   school wifi, and it works with no internet). Only this site's own files are touched; nothing is sent anywhere. */
const STAMP = '%s', MSTAMP = '%s', BSTAMP = '%s';
const SHELL = %s;
const CACHE = 'fms3-' + STAMP, BIG = 'fms3-big-' + BSTAMP, MODELS = 'fms3-models-' + MSTAMP, HOME = new URL('./', location.href).pathname;
const SHELL_PATHS = new Set(SHELL.map((u) => new URL(u, location.href).pathname));
const IS_MODEL = /\\/(parts|cast)\\/[^/]+\\.glb$/;
/* Big files that almost never change: the 3D engine, the camera and voice models, the circuit engine, the Arduino compiler. (Part and character models have their own cache, see MODELS.)
   None of them is fetched at install: each is saved the first time the page asks for it. */
const IS_BIG = /\\/vendor\\/(wasm\\/|avr-gcc\\/|vosk|three\\.|three-addons\\/|eecircuit|[^/]+\\.task$)/;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(SHELL.map((u) => fetch(new Request(u, { cache: 'no-cache' })).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return c.put(u, r); })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fms3-') && k !== CACHE && k !== BIG && k !== MODELS).map((k) => caches.delete(k))))
    /* models saved before 4.17 sat in the big cache: drop them there so the new ones are fetched */
    .then(() => caches.open(BIG)).then((c) => c.keys().then((rs) => Promise.all(rs.filter((q) => IS_MODEL.test(new URL(q.url).pathname)).map((q) => c.delete(q)))))
    .then(() => self.clients.claim()));
});
/* The page asks for this when the person agrees to update (or has not touched the page yet). */
self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const r = e.request, url = new URL(r.url);
  if (r.method !== 'GET' || url.origin !== location.origin || r.headers.has('range')) return;
  /* Only the studio's own address is answered with the saved page. Lesson pages keep their own addresses. */
  if (r.mode === 'navigate' && (url.pathname === HOME || url.pathname === HOME + 'index.html')) { e.respondWith(caches.match('./index.html', { cacheName: CACHE }).then((hit) => hit || fetch(r))); return; }
  if (IS_BIG.test(url.pathname) || IS_MODEL.test(url.pathname)) {
    e.respondWith(caches.open(IS_MODEL.test(url.pathname) ? MODELS : BIG).then((c) => c.match(r, { ignoreSearch: true }).then((hit) => hit || fetch(r).then((res) => { if (res.ok && res.status === 200) c.put(r, res.clone()); return res; }))));
    return;
  }
  /* Shell files: saved copy. Anything else from this site (lessons, test mode): newest from the network, saved copy when offline. */
  if (SHELL_PATHS.has(url.pathname)) { e.respondWith(caches.open(CACHE).then((c) => c.match(r, { ignoreSearch: true }).then((hit) => hit || fetch(r).then((res) => { if (res.ok && res.status === 200) c.put(r, res.clone()); return res; })))); return; }
  e.respondWith(caches.open(CACHE).then((c) => fetch(r).then((res) => { if (res.ok && res.status === 200) c.put(r, res.clone()); return res; }).catch(() => c.match(r, { ignoreSearch: true }).then((old) => old || Response.error()))));
});
""" % (stamp, mstamp, bstamp, json.dumps(shell))
open(os.path.join(root, 'sw.js'), 'w', encoding='utf-8').write(sw)
print('sw.js', stamp, 'models', mstamp, len(files), 'shell files', sum(os.path.getsize(os.path.join(root, f)) for f in files) // 1024, 'KB')
