// Test mode (open the studio with ?test=1). A small panel that shows real speed numbers from this device
// and a short checklist, with one button to copy everything. It only reads numbers; it changes nothing else.
// Numbers come from window.FMPerf (running averages kept by the page), the browser's own timing records
// and the hand tracker's health numbers.

import type { PerfEntry } from './types';

const pct = (arr: number[], p: number) => { if (!arr.length) return 0; const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]!; };
const avg = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
const r1 = (n: number) => (Number.isFinite(n) ? Math.round(n * 10) / 10 : 0);
const kb = (n: number | undefined) => Math.round((n || 0) / 1024);

// What the page took to load. Pure reading of the browser's records, so it can be tested without a panel.
export function loadNumbers(perf: Pick<Performance, 'getEntriesByType'> = performance) {
  const nav: Partial<PerformanceNavigationTiming> = perf.getEntriesByType('navigation')[0] || {}, paints = perf.getEntriesByType('paint') || [], res = perf.getEntriesByType('resource') as PerformanceResourceTiming[] || [];
  const fcp = paints.find(p => p.name === 'first-contentful-paint');
  const big = [...res].sort((a, b) => (b.encodedBodySize || 0) - (a.encodedBodySize || 0)).slice(0, 3).map(r => `${String(r.name).split('/').pop()!.split('?')[0]} ${kb(r.encodedBodySize)} KB`);
  return {
    firstPaintMs: fcp ? Math.round(fcp.startTime) : null, domReadyMs: Math.round(nav.domContentLoadedEventEnd || 0), loadedMs: Math.round(nav.loadEventEnd || 0),
    pageKB: kb(nav.encodedBodySize), pageDownloadedKB: kb(nav.transferSize),
    files: res.length, filesKB: kb(res.reduce((s, r) => s + (r.encodedBodySize || 0), 0)), filesDownloadedKB: kb(res.reduce((s, r) => s + (r.transferSize || 0), 0)), biggest: big,
  };
}
// One line per running average kept in FMPerf: average, slow end (95 in 100) and worst.
export function perfLine(e: PerfEntry | null | undefined) { return e && e.n ? { avg: r1(avg(e.ring)), p95: r1(pct(e.ring, 0.95)), max: r1(e.max), n: e.n } : null; }

const CHECKS = [
  ['open', 'The page opened quickly'], ['camera', 'The camera started'], ['ring', 'The ring follows my hand'], ['pinch', 'A pinch clicks a button'],
  ['bench', 'Workbench: pick up and place a part'], ['voice', 'Voice: "open workbench" works'], ['game', 'Gesture school: the character copies me'],
];

type PerfLine = ReturnType<typeof perfLine>;

export function startTestPanel({ version = '' }: { version?: string } = {}) {
  const css = document.createElement('style');
  css.textContent = `#fmsTest{position:fixed;left:8px;bottom:8px;z-index:2147483000;width:min(330px,calc(100vw - 16px));max-height:72vh;overflow:auto;background:#0b1220;color:#e2e8f0;border:1px solid #d4af37;border-radius:12px;font:12px/1.35 system-ui,Arial,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)}
#fmsTest header{display:flex;gap:6px;align-items:center;padding:6px 8px;position:sticky;top:0;background:#0b1220;border-bottom:1px solid #334155}
#fmsTest header b{flex:1;color:#f5d76e}
#fmsTest button{font:600 12px system-ui,Arial,sans-serif;border:1px solid #475569;background:#1e293b;color:#e2e8f0;border-radius:8px;padding:5px 8px;min-height:30px;cursor:pointer}
#fmsTest button.go{background:#d4af37;color:#111;border-color:#d4af37}
#fmsTest table{width:100%;border-collapse:collapse}#fmsTest td{padding:2px 8px;vertical-align:top}#fmsTest td:last-child{text-align:right;font-variant-numeric:tabular-nums;color:#fff}
#fmsTest h4{margin:6px 8px 2px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#94a3b8}
#fmsTest .ck{display:flex;gap:4px;align-items:center;padding:2px 8px}#fmsTest .ck span{flex:1}
#fmsTest .ck button{min-height:26px;padding:2px 7px}#fmsTest .ck button[aria-pressed=true].y{background:#16a34a;border-color:#16a34a}#fmsTest .ck button[aria-pressed=true].n{background:#dc2626;border-color:#dc2626}
#fmsTest textarea{width:calc(100% - 16px);margin:4px 8px 8px;min-height:44px;background:#111827;color:#e2e8f0;border:1px solid #475569;border-radius:8px;font:12px system-ui,Arial,sans-serif;padding:6px}
#fmsTest.small{width:auto}#fmsTest.small .body,#fmsTest.small #ftReset{display:none}#fmsTest.small header{border-bottom:0}
@media (max-width:700px){#fmsTest{bottom:calc(70px + env(safe-area-inset-bottom,0px));max-height:60vh}}`;
  document.head.appendChild(css);
  const el = document.createElement('section'); el.id = 'fmsTest'; el.className = 'small';   // 4.9: starts folded so it never covers the page; Show opens it
  el.setAttribute('aria-label', 'Test mode');
  el.innerHTML = `<header><b>Test mode</b><button type="button" id="ftCopy" class="go">Copy results</button><button type="button" id="ftReset" title="Start the numbers again">Reset</button><button type="button" id="ftFold" aria-expanded="false">Show</button></header>
<div class="body"><h4>Loading</h4><table id="ftLoad"></table><h4>Screen</h4><table id="ftScreen"></table><h4>Camera and hands</h4><table id="ftCam"></table><h4>Characters and workbench</h4><table id="ftDraw"></table>
<h4>What worked for you</h4><div id="ftChecks"></div><textarea id="ftNote" placeholder="Anything that failed or felt wrong (optional)"></textarea><div id="ftSaid" role="status" style="padding:0 8px 8px;color:#f5d76e"></div></div>`;
  document.body.appendChild(el);
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => el.querySelector<T>('#' + id)!;
  const answers: Record<string, string | undefined> = {};
  for (const [k, text] of CHECKS) {
    const row = document.createElement('div'); row.className = 'ck'; row.innerHTML = `<span>${text}</span><button type="button" class="y" aria-pressed="false">Yes</button><button type="button" class="n" aria-pressed="false">No</button>`;
    const [y, n] = row.querySelectorAll('button') as unknown as [HTMLButtonElement, HTMLButtonElement];
    const set = (v: string) => { answers[k] = answers[k] === v ? undefined : v; y.setAttribute('aria-pressed', String(answers[k] === 'yes')); n.setAttribute('aria-pressed', String(answers[k] === 'no')); };
    y.addEventListener('click', () => set('yes')); n.addEventListener('click', () => set('no')); $('ftChecks').appendChild(row);
  }
  $('ftFold').addEventListener('click', () => { const small = el.classList.toggle('small'); $('ftFold').textContent = small ? 'Show' : 'Hide'; $('ftFold').setAttribute('aria-expanded', String(!small)); });

  // Screen frames: the gap between one screen redraw and the next. 16.7 ms is perfect; over 50 ms is a visible stutter.
  let gaps: number[] = [], stutters = 0, last = 0, ring: { t: number; x: number; y: number }[] = [], t0 = performance.now();
  const tick = (t: number) => {
    if (last) { const g = t - last; if (g < 2000) { gaps.push(g); if (gaps.length > 300) gaps.shift(); if (g > 50) stutters++; } }
    last = t;
    // Ring steadiness: how far the hand ring wanders in one second. Hold the hand still to read it.
    try { const st = window.FMHands && window.FMHands.state && window.FMHands.state(), seen = st && window.FMHands!.seen && window.FMHands!.seen(); if (seen) { ring.push({ t, x: st.x, y: st.y }); while (ring.length && t - ring[0].t > 1000) ring.shift(); } else ring = []; } catch (e) {}
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  const ringNumbers = () => { if (ring.length < 5) return null; const mx = avg(ring.map(p => p.x)), my = avg(ring.map(p => p.y)); let path = 0; for (let i = 1; i < ring.length; i++) path += Math.hypot(ring[i].x - ring[i - 1].x, ring[i].y - ring[i - 1].y); return { shakePx: r1(Math.sqrt(avg(ring.map(p => (p.x - mx) ** 2 + (p.y - my) ** 2)))), speedPxPerS: Math.round(path) }; };

  function collect() {
    const P = (window.FMPerf && window.FMPerf.get()) || {}, cam = (window.FMHands && window.FMHands.stats && window.FMHands.stats()) || null;
    const tune = (window.FMHands && window.FMHands.tune && window.FMHands.tune()) || null;
    return {
      version, when: new Date().toISOString(), page: location.pathname,
      device: { screen: `${screen.width}x${screen.height}`, window: `${innerWidth}x${innerHeight}`, pixelRatio: r1(devicePixelRatio || 1), cores: navigator.hardwareConcurrency || null, memoryGB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory || null, touch: navigator.maxTouchPoints || 0, agent: navigator.userAgent },
      load: loadNumbers(),
      screen: { avgMs: r1(avg(gaps)), p95Ms: r1(pct(gaps, 0.95)), fps: gaps.length ? Math.round(1000 / avg(gaps)) : 0, stutters, seconds: Math.round((performance.now() - t0) / 1000) },
      camera: cam ? { running: !!cam.running, fps: cam.fps, modelMs: r1(cam.handMs), engine: cam.engine, delegate: cam.delegate, gpu: cam.gpu, skipped: cam.skipped, frames: cam.frames, width: cam.trackWidth, face: cam.face, body: cam.body, load: cam.load, errors: cam.errors, camFps: cam.camFps ?? null, luma: cam.luma ?? null, boost: cam.boost || null } : null,
      ring: ringNumbers(), tune,
      handsPage: perfLine(P.hands), characters: perfLine(P.characters), charactersGap: perfLine(P.charactersGap), workbench: perfLine(P.workbench), workbenchGap: perfLine(P.workbenchGap),
      checks: { ...answers }, note: $<HTMLTextAreaElement>('ftNote').value.trim(),
    };
  }
  const rows = (table: HTMLElement, list: [string, string][]) => { table.innerHTML = ''; for (const [a, b] of list) { const tr = document.createElement('tr'), x = document.createElement('td'), y = document.createElement('td'); x.textContent = a; y.textContent = b; tr.append(x, y); table.appendChild(tr); } };
  const line = (e: PerfLine, unit = 'ms') => e ? `${e.avg} ${unit} (slow ${e.p95}, worst ${e.max})` : 'not open yet';
  function paint() {
    if (el.classList.contains('small')) return;
    const d = collect(), L = d.load, c = d.camera;
    rows($('ftLoad'), [['First thing on screen', L.firstPaintMs == null ? 'not recorded' : L.firstPaintMs + ' ms'], ['Page ready', L.domReadyMs + ' ms'], ['Everything loaded', L.loadedMs ? L.loadedMs + ' ms' : 'still loading'], ['Page size', L.pageKB + ' KB'], ['Other files', `${L.files} files, ${L.filesKB} KB`], ['Downloaded this visit', (L.pageDownloadedKB + L.filesDownloadedKB) + ' KB']]);
    rows($('ftScreen'), [['Frame time', `${d.screen.avgMs} ms (slow ${d.screen.p95Ms})`], ['Frames each second', String(d.screen.fps)], ['Stutters (over 50 ms)', String(d.screen.stutters)]]);
    rows($('ftCam'), c && c.running ? [['Camera frames each second', String(c.fps)], ['Hand model time', c.modelMs + ' ms'], ['Runs on', `${c.engine}, ${c.delegate || '?'}`], ['Frames skipped', String(c.skipped)], ['Face / body', `${c.face} / ${c.body}`], ['Ring shake (hold still)', d.ring ? d.ring.shakePx + ' px' : 'no hand seen'], ['Ring travel in 1 s', d.ring ? d.ring.speedPxPerS + ' px' : 'no hand seen'], ['Page work per hand frame', line(d.handsPage)]] : [['Camera', 'off. Switch hand gestures on.']]);
    rows($('ftDraw'), [['Character drawing', line(d.characters)], ['Character frame gap', line(d.charactersGap)], ['Workbench drawing', line(d.workbench)], ['Workbench frame gap', line(d.workbenchGap)]]);
  }
  setInterval(paint, 500); paint();

  // The same numbers as plain text, ready to paste into a chat or an email.
  function asText(d: ReturnType<typeof collect>) {
    const L = d.load, c = d.camera, o = [];
    o.push(`Function Machines Studio test, version ${d.version}, ${d.when}`);
    o.push(`Device: screen ${d.device.screen}, window ${d.device.window}, pixel ratio ${d.device.pixelRatio}, cores ${d.device.cores}, memory ${d.device.memoryGB} GB, touch points ${d.device.touch}`);
    o.push(`Browser: ${d.device.agent}`);
    o.push(`Load: first paint ${L.firstPaintMs} ms, page ready ${L.domReadyMs} ms, loaded ${L.loadedMs} ms, page ${L.pageKB} KB, other files ${L.files} (${L.filesKB} KB), downloaded ${L.pageDownloadedKB + L.filesDownloadedKB} KB, biggest: ${L.biggest.join('; ')}`);
    o.push(`Screen: ${d.screen.avgMs} ms a frame (slow ${d.screen.p95Ms}), ${d.screen.fps} frames a second, ${d.screen.stutters} stutters in ${d.screen.seconds} s`);
    o.push(c ? `Camera: running ${c.running}, ${c.fps} frames a second, hand model ${c.modelMs} ms, ${c.engine} ${c.delegate}, gpu ${c.gpu}, skipped ${c.skipped} of ${c.frames + c.skipped}, width ${c.width}, face ${c.face}, body ${c.body}, load ${c.load}, errors ${c.errors}, camera gives ${c.camFps ?? '?'} fps, brightness ${c.luma ?? '?'}, boost ${c.boost ? `${c.boost.mode} ${c.boost.why}${c.boost.active ? ` ${c.boost.exposureMs} ms ${c.boost.baseFps} to ${c.boost.boostFps} fps` : ''}` : 'none'}` : 'Camera: not started');
    o.push(`Ring: ${d.ring ? `shake ${d.ring.shakePx} px, travel ${d.ring.speedPxPerS} px in 1 s` : 'no hand seen'}${d.tune ? `, settings ${JSON.stringify(d.tune)}` : ''}`);
    const pl = (n: string, e: PerfLine) => `${n}: ${e ? `${e.avg} ms (slow ${e.p95}, worst ${e.max}, ${e.n} frames)` : 'not opened'}`;
    o.push([pl('Hand frame work', d.handsPage), pl('Character drawing', d.characters), pl('Character frame gap', d.charactersGap), pl('Workbench drawing', d.workbench), pl('Workbench frame gap', d.workbenchGap)].join('\n'));
    o.push('Checks: ' + CHECKS.map(([k, t]) => `${t}: ${d.checks[k] || 'not tried'}`).join(' | '));
    if (d.note) o.push('Note: ' + d.note);
    return o.join('\n');
  }
  async function copy() {
    const d = collect(), text = asText(d); let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e2) {}
    }
    try { window.FMActivity && window.FMActivity.log && window.FMActivity.log('test', { load: d.load, screen: d.screen, camera: d.camera, ring: d.ring, characters: d.characters, charactersGap: d.charactersGap, workbench: d.workbench, checks: d.checks, note: d.note.slice(0, 300) }); } catch (e) {}
    $('ftSaid').textContent = ok ? 'Copied. Paste it into the chat.' : 'Could not copy on this browser. Press and hold the text below, then choose Copy.';
    if (!ok) { let ta: HTMLTextAreaElement | null = $<HTMLTextAreaElement>('ftText'); if (!ta) { ta = document.createElement('textarea'); ta.id = 'ftText'; ta.readOnly = true; ta.style.minHeight = '120px'; $('ftSaid').after(ta); } ta.value = text; }
    return text;
  }
  $('ftCopy').addEventListener('click', copy);
  $('ftReset').addEventListener('click', () => { gaps = []; stutters = 0; t0 = performance.now(); ring = []; try { window.FMPerf && window.FMPerf.reset(); } catch (e) {} $('ftSaid').textContent = 'Numbers started again.'; paint(); });
  const api = { collect, text: () => asText(collect()), copy };
  window.FMTest = api; return api;
}
