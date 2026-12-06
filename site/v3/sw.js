/* Function Machines Studio service worker. WRITTEN BY tools/build/make-sw.py, do not edit by hand.
   It keeps a copy of the studio on this device, so the second visit opens from the saved copy (fast on slow
   school wifi, and it works with no internet). Only this site's own files are touched; nothing is sent anywhere. */
const STAMP = '6b026c3037', MSTAMP = 'c2a6426c08', BSTAMP = '5390678c29';
const SHELL = ["./avr-runner.js", "./avr-worker.js", "./body-logic.js", "./camera-boost.js", "./cast-clips.js", "./cast-hands.js", "./cast/benny.webp", "./cast/blinky.webp", "./cast/bree.webp", "./cast/buzz.webp", "./cast/byte.webp", "./cast/cast.json", "./cast/clicky.webp", "./cast/dot.webp", "./cast/duo.webp", "./cast/echo.webp", "./cast/ferro.webp", "./cast/fia.webp", "./cast/jumpy.webp", "./cast/kora.webp", "./cast/lexi.webp", "./cast/lumi.webp", "./cast/metra.webp", "./cast/nova.webp", "./cast/ohm.webp", "./cast/opto.webp", "./cast/pixi.webp", "./cast/rev.webp", "./cast/rezzy.webp", "./cast/ringo.webp", "./cast/sola.webp", "./cast/stem.webp", "./cast/stepa.webp", "./cast/sunny.webp", "./cast/sweep.webp", "./cast/tap.webp", "./cast/tiko.webp", "./cast/tinker.webp", "./cast/tino.webp", "./cast/toasty.webp", "./cast/watt.webp", "./cast/zip.webp", "./circuit-logic.js", "./circuit-netlist.js", "./compile-worker.js", "./gesture-logic.js", "./hand-pose.js", "./hand-tracking.js", "./hand-worker.js", "./home/bench-logic.js", "./home/bench-map.json", "./home/index.html", "./icons/apple-touch-icon.png", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./index.html", "./link/index.html", "./link/link-logic.js", "./manifest.webmanifest", "./parts/parts.json", "./projects/s2-crossing.svg", "./projects/s2-lamp.svg", "./projects/s2-smart.svg", "./projects/s2-traffic.svg", "./projects/s3-barrier.svg", "./projects/s3-comfort.svg", "./projects/s3-floating.svg", "./projects/s3-inputpullup.svg", "./projects/s3-lamp.svg", "./projects/s3-pulldown.svg", "./projects/s3-pullup.svg", "./sketch-prep.js", "./spice-worker.js", "./studio-3d.js", "./studio-activity.js", "./studio-app.js", "./studio-bench.js", "./studio-cast.js", "./studio-chip.js", "./studio-chipschool.js", "./studio-chrome.js", "./studio-class.js", "./studio-clean.css", "./studio-dance.js", "./studio-doctor.js", "./studio-gestures.js", "./studio-home-board.css", "./studio-hometoday.js", "./studio-inst.js", "./studio-kit.js", "./studio-lab3d.js", "./studio-learnhub.js", "./studio-mirror-cast.js", "./studio-mirror.js", "./studio-page.js", "./studio-pages.css", "./studio-polish.css", "./studio-premium.css", "./studio-projects.js", "./studio-report.js", "./studio-senses.js", "./studio-serial.js", "./studio-switch.css", "./studio-switch.js", "./studio-tune.js", "./studio-uno.js", "./vendor/avr8js.mjs", "./vendor/models.json", "./vendor/sortable.min.js", "./vendor/vision_bundle.mjs", "./vendor/vision_worker.js", "./voice-logic.js", "./voice-vosk.js", "./wake-lock.js"];
const CACHE = 'fms3-' + STAMP, BIG = 'fms3-big-' + BSTAMP, MODELS = 'fms3-models-' + MSTAMP, HOME = new URL('./', location.href).pathname;
const SHELL_PATHS = new Set(SHELL.map((u) => new URL(u, location.href).pathname));
const IS_MODEL = /\/(parts|cast)\/[^/]+\.glb$/;
/* Big files that almost never change: the 3D engine, the camera and voice models, the circuit engine, the Arduino compiler. (Part and character models have their own cache, see MODELS.)
   None of them is fetched at install: each is saved the first time the page asks for it. */
const IS_BIG = /\/vendor\/(wasm\/|avr-gcc\/|vosk|three\.|three-addons\/|eecircuit|[^/]+\.task$)/;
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
