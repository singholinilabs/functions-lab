// Studio Doctor: lives inside the app while it runs.
// 1. Notices problems: script errors, failed file loads, a frozen camera loop, a stopped camera, slow frames.
// 2. Fixes the safe ones itself from a fixed list (restart the camera loop, run face and body less often,
//    turn off panel tilt when the page is slow). It never changes the app's code.
// 3. Keeps a log (doctor-log.jsonl next to the app, through serve.cjs) and can ask your local AI router
//    for a suggested code fix. A person reads the suggestion and applies it (for example with Claude Code).

import type { CamStats } from './types';
/** One problem the Doctor has seen. action is what the Doctor did or what a person should do. */
interface Issue { key: string; title: string; detail: string; where: string; level: string; count: number; first: number; last: number; action: string }
interface Fix { at: number; what: string; key?: string }
/** The part of the hand-tracking session the Doctor uses. */
interface DoctorSession { stats?: () => CamStats | null; setLoad(mode: string): void }
interface DoctorOptions { getSession?: () => DoctorSession | null; restartGestures?: () => Promise<void>; setDepth?: ((on: boolean) => void) | null; ui?: boolean; logUrl?: string; askUrl?: string }
/** The AI built into Chrome, when this computer has it. */
interface BrowserAI { availability(o: object): Promise<string>; create(o: object): Promise<{ prompt(text: string): Promise<string>; destroy(): void }> }

const MAX_ISSUES = 60, RESTARTS_PER_5_MIN = 3;

export function startDoctor({ getSession = () => null, restartGestures = async () => {}, setDepth = null, ui = true, logUrl = './doctor/log', askUrl = './doctor/ask' }: DoctorOptions = {}) {
  const issues = new Map<string, Issue>(); // key -> issue
  const fixes: Fix[] = [];         // what the Doctor did, newest last
  const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  let speedLogged = false;
  let autoFix = true; // tests that measure something the Doctor would change (panel tilt) switch this off
  let busy = false, restarts: number[] = [], slowChecks = 0, pageSlowChecks = 0, depthOff = false, logQueue: Record<string, unknown>[] = [], logTimer: number | null = null;

  // ---------- recording ----------
  function record({ key, title, detail = '', where = '', level = 'error', action = '' }: { key: string; title: string; detail?: unknown; where?: string; level?: string; action?: string }) {
    const now = Date.now();
    let it = issues.get(key);
    if (!it) {
      if (issues.size >= MAX_ISSUES) issues.delete(issues.keys().next().value!);
      it = { key, title, detail: String(detail).slice(0, 2000), where, level, count: 0, first: now, last: now, action };
      issues.set(key, it);
    }
    it.count++; it.last = now; if (action) it.action = action;
    if (it.count === 1 || it.count === 10 || it.count === 100) queueLog({ type: 'issue', ...it });
    render();
    return it;
  }
  function fixed(what: string, key?: string) {
    const f = { at: Date.now(), what, key }; fixes.push(f); if (fixes.length > 40) fixes.shift();
    const it = key && issues.get(key); if (it) it.action = what;
    queueLog({ type: 'fix', ...f }); render();
  }
  function queueLog(entry: Record<string, unknown>) {
    try { dispatchEvent(new CustomEvent('fms-doctor', { detail: entry })); } catch (e) {}   // studio-report.js listens and sends it to the collector
    logQueue.push({ ...entry, page: location.pathname, ua: navigator.userAgent.slice(0, 120), t: new Date().toISOString() });
    clearTimeout(logTimer!);
    if (!LOCAL) { logQueue.length = 0; return; } // the public website has no log file; the panel and Save report still work
    logTimer = setTimeout(() => {
      const body = JSON.stringify(logQueue.splice(0)); if (body === '[]') return;
      fetch(logUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body }).catch(() => {}); // the log is a bonus; the app never waits for it
    }, 1500);
  }
  const keyOf = (msg: unknown, where: unknown) => (String(msg).split('\n')[0] + '|' + String(where).split('\n')[0]).slice(0, 300);
  const firstStackLine = (stack: unknown) => (String(stack || '').split('\n').find(l => /https?:\/\//.test(l)) || '').trim();

  // ---------- catching problems ----------
  window.addEventListener('error', (e) => {
    const t = e.target as (EventTarget & { src?: string; href?: string; tagName?: string }) | null;
    if (t && t !== window && (t.src || t.href)) { // a file did not load (script, image, model)
      const url = t.src || t.href;
      record({ key: 'load|' + url, title: 'A file did not load', detail: url, where: t.tagName, level: 'warn',
        action: /\.task$/.test(url!) ? 'Run get-models.ps1 once to download the face and body models.' : '' });
      return;
    }
    const where = e.error && e.error.stack ? firstStackLine(e.error.stack) : `${e.filename || ''}:${e.lineno || ''}`;
    record({ key: keyOf(e.message, where), title: 'Script error', detail: (e.error && e.error.stack) || e.message, where });
  }, true);
  window.addEventListener('unhandledrejection', (e) => {
    const r = e.reason || {}; const where = firstStackLine(r.stack);
    record({ key: keyOf(r.message || r, where), title: 'Unfinished task failed', detail: r.stack || r.message || String(r), where });
  });
  const origError = console.error.bind(console); let inside = false;
  console.error = (...args: unknown[]) => {
    // MediaPipe prints harmless notes through the error channel ("INFO: Created TensorFlow Lite XNNPACK delegate for CPU").
    // They are passed on as plain information and are not counted as problems.
    if (typeof args[0] === 'string' && /^(INFO|I\d{4} |W\d{4} )/.test(args[0])) { console.info(...args); return; }
    origError(...args);
    if (inside) return; inside = true;
    try {
      const err = args.find(a => a instanceof Error);
      const msg = args.map(a => a instanceof Error ? a.message : typeof a === 'string' ? a : '').join(' ').trim() || 'console error';
      const where = err ? firstStackLine(err.stack) : '';
      record({ key: keyOf(msg, where), title: 'Error message', detail: err ? err.stack : msg, where, level: 'warn' });
    } finally { inside = false; }
  };
  let longTasks = 0;
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 200) longTasks++; }).observe({ type: 'longtask', buffered: false }); } catch (e) {}
  let rafCount = 0, pageFps = 60, rafT0 = performance.now();
  (function rafTick() { rafCount++; const n = performance.now(); if (n - rafT0 >= 1000) { pageFps = Math.round(rafCount * 1000 / (n - rafT0)); rafCount = 0; rafT0 = n; } requestAnimationFrame(rafTick); })();

  // 4.20: Chrome pauses the camera loop in a hidden tab, so on coming back the last frame looks old. Time without
  // frames only counts from when the tab became visible again (before, this reported "No camera frame for 45 s").
  let visibleSince = performance.now();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') visibleSince = performance.now(); });
  // ---------- health checks and safe fixes ----------
  async function check() {
    if (document.visibilityState !== 'visible') return; // a hidden tab is slow on purpose
    if (!autoFix) { render(); return; }
    const s = getSession(), st = s && s.stats ? s.stats() : null;
    if (st && st.running && st.timing && !speedLogged) {
      speedLogged = true; // one line per start: which engine runs the hand model here, and how fast
      queueLog({ type: 'speed', delegate: st.delegate, timing: st.timing, gpu: st.gpu, cores: navigator.hardwareConcurrency || null, screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}` });
      if (/swiftshader|llvmpipe|basic render|software/i.test(st.gpu || '')) record({ key: 'no-gpu', title: 'Chrome is not using your graphics card', detail: `Graphics: ${st.gpu}`, where: 'browser', level: 'warn',
        action: 'In Chrome open Settings, System, and turn on "Use graphics acceleration when available", then restart Chrome. Everything will be much faster.' });
    }
    if (st && st.running) {
      const frozenMs = performance.now() - Math.max(st.lastFrameAt, visibleSince);
      const now = Date.now(); restarts = restarts.filter(t => now - t < 5 * 60e3);
      // 4.18.1: while the camera code is replacing a crashed model worker it is not frozen (it says so in rebuilding)
      // 6 Dec review H7: until the first model answer (slow phones load for a while) and during a light test, the camera
      // gets the same 30 s as a worker rebuild before it counts as frozen (before, it was restarted up to 3 times)
      const allow = st.rebuilding || !st.frames || st.probing ? 30000 : 4000;
      if ((frozenMs > allow || st.camera === 'ended') && !busy) {
        const it = record({ key: 'stall', title: st.camera === 'ended' ? 'The camera stopped' : 'Hand tracking froze', detail: `No camera frame for ${Math.round(frozenMs / 1000)} s.`, where: 'camera loop' });
        if (restarts.length < RESTARTS_PER_5_MIN) {
          busy = true; restarts.push(now);
          try { await restartGestures(); fixed('Restarted the camera and hand tracking.', it.key); }
          catch (e) { record({ key: 'restart-failed', title: 'Could not restart the camera', detail: e && (e as Error).message, where: 'Doctor' }); }
          busy = false;
        } else it.action = 'Restarted 3 times in 5 minutes. Check the camera is not used by another app, then turn gestures off and on.';
      }
      if (st.fps > 0 && st.fps < 12 && performance.now() - visibleSince > 5000) slowChecks++; else slowChecks = Math.max(0, slowChecks - 1);
      // 4.20: when the camera itself gives few frames (the models read nearly all of them), running face and body less
      // often cannot help. The Doctor says what can: the Low light boost, or light in front of the student.
      const camLimited = !!st.camFps && st.fps >= st.camFps * 0.8, b = st.boost;
      if (slowChecks >= 3 && camLimited && !(b && b.active)) {
        slowChecks = 0;
        record({ key: 'slow-camera-itself', title: 'The camera itself is slow', detail: `The camera gives ${st.camFps} frames a second (picture brightness ${st.luma ?? '?'} of 255).`, where: 'camera', level: 'warn',
          action: b && b.supported && b.mode === 'off' ? 'Turn on "Low light boost" in Controls, Camera.' : 'Sit facing a window or a lamp. A dim room makes many laptop cameras slow down.' });
      } else if (slowChecks >= 3 && st.load !== 'light') {
        s!.setLoad('light'); document.body.classList.add('fms-light'); // 3D views then draw every third frame
        const it = record({ key: 'slow-camera', title: 'Camera tracking was slow', detail: `${st.fps} frames a second, hand model ${st.handMs.toFixed(0)} ms.`, where: 'camera loop', level: 'warn' });
        fixed('Face and body now run less often so the hand pointer stays smooth.', it.key);
      }
    }
    if (pageFps < 30) pageSlowChecks++; else pageSlowChecks = 0;
    if (pageSlowChecks >= 3 && !depthOff && document.body.classList.contains('depth3d') && setDepth) {
      depthOff = true; setDepth(false);
      const it = record({ key: 'slow-page', title: 'The page was slow', detail: `${pageFps} frames a second, ${longTasks} long tasks.`, where: 'page', level: 'warn' });
      fixed('Turned off panel tilt (3D depth) to keep the page smooth. You can turn it back on in Settings.', it.key);
    }
    render();
  }
  const timer = setInterval(() => { check().catch(() => {}); }, 2000);

  // ---------- report ----------
  function status() {
    const open = [...issues.values()].filter(i => !i.action && i.level === 'error');
    if (open.length) return { level: 'bad', text: open.length === 1 ? '1 problem' : `${open.length} problems` };
    if (issues.size) return { level: 'warn', text: fixes.length ? `Fixed ${fixes.length}` : 'Watching' };
    return { level: 'ok', text: 'All good' };
  }
  function report() {
    const s = getSession(), st = s && s.stats ? s.stats() : null;
    const lines = ['# Studio Doctor report', '', `Time: ${new Date().toString()}`, `Page: ${location.href}`, `Browser: ${navigator.userAgent}`,
      `Page speed: ${pageFps} frames a second, ${longTasks} long tasks`, st ? `Camera: ${st.fps} fps, hand model ${st.handMs.toFixed(1)} ms on ${st.delegate} (timed: ${JSON.stringify(st.timing)}), hands read ${st.handHz ?? '-'}x and body ${st.bodyHz ?? '-'}x a second${st.focus ? ` (${st.focus})` : ''}${st.rebuilds ? `, models replaced ${st.rebuilds}x (${st.rebuildWhy})` : ''}, graphics: ${st.gpu}, load ${st.load}, camera ${st.camera}${st.camFps != null ? `, camera gives ${st.camFps} fps, brightness ${st.luma ?? '?'}` : ''}${st.boost ? `, low light boost ${st.boost.mode} (${st.boost.why}${st.boost.active ? `, ${st.boost.exposureMs} ms, ${st.boost.baseFps} to ${st.boost.boostFps} fps` : ''})` : ''}` : 'Camera: gestures off', '', '## Problems'];
    if (!issues.size) lines.push('None.');
    for (const i of issues.values()) lines.push(`- **${i.title}** (x${i.count}) at ${i.where || 'unknown place'}${i.action ? `\n  Doctor: ${i.action}` : ''}\n  \`\`\`\n  ${i.detail.split('\n').slice(0, 8).join('\n  ')}\n  \`\`\``);
    lines.push('', '## What the Doctor did'); if (!fixes.length) lines.push('Nothing yet.');
    for (const f of fixes) lines.push(`- ${new Date(f.at).toLocaleTimeString()}: ${f.what}`);
    return lines.join('\n');
  }
  // The AI built into Chrome (Gemini Nano), when this computer has it. It runs on the computer: no key, no server.
  async function askBrowserAI(it: Issue) {
    const LM = (self as unknown as { LanguageModel?: BrowserAI }).LanguageModel; if (!LM) return null;
    let state = 'unavailable'; try { state = await LM.availability({ languages: ['en'] }); } catch (e) {}
    if (state === 'unavailable') return null;
    const s = await LM.create({ expectedOutputs: [{ type: 'text', languages: ['en'] }] });
    try { return await s.prompt(`You are the Studio Doctor for Function Machines Studio, a browser app that teaches Arduino with hand gestures. A problem happened. Explain the most likely cause in plain English for a teacher in under 120 words, and say what to try. If you are not sure, say so.\n\nProblem: ${it.title} (seen ${it.count} times)\nWhere: ${it.where}\nDetails: ${String(it.detail).slice(0, 1500)}`); }
    finally { try { s.destroy(); } catch (e) {} }
  }
  // Where "Ask AI" goes, in order: a relay address saved on this computer (for a school with its own AI service),
  // the desktop version's own router, then the AI built into the browser.
  async function ask(key: string) {
    let relay = ''; try { relay = localStorage.getItem('fms-ai-relay') || ''; } catch (e) {}
    if (!relay && !LOCAL && typeof window.FMS_AI_RELAY === 'string') relay = window.FMS_AI_RELAY;   // the owner's relay, set in the page on the public website
    if (!LOCAL && !/^https:\/\//.test(relay)) {
      const it = issues.get(key); if (!it) return { ok: false, text: 'That problem is no longer in the list.' };
      try { const t = await askBrowserAI(it); if (t) return { ok: true, text: t + '\n\n(Answered by the AI built into this browser.)' }; } catch (e) {}
      return { ok: false, text: 'No AI helper is set up on this computer. The Doctor still finds and fixes problems on its own, and "Save report" gives you the details to send on.' };
    }
    if (/^https:\/\//.test(relay)) askUrl = relay;
    const it = issues.get(key); if (!it) return { ok: false, text: 'That problem is no longer in the list.' };
    try {
      const r = await fetch(askUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ issue: it, report: report(), device: (() => { try { return localStorage.getItem('fms-device') || ''; } catch (e) { return ''; } })() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        // The relay is there but has no AI key yet, or is busy: fall back to the AI built into this browser if it has one.
        if (!LOCAL) { try { const t = await askBrowserAI(it); if (t) return { ok: true, text: t + '\n\n(Answered by the AI built into this browser.)' }; } catch (e) {} }
        return { ok: false, text: j.error || `The AI helper answered ${r.status}.` };
      }
      queueLog({ type: 'suggestion', key, text: (j.text || '').slice(0, 4000) });
      return { ok: true, text: j.text || j.answer || '(empty answer)' };
    } catch (e) { return { ok: false, text: 'The AI helper is not reachable. Open the studio with start-studio.ps1 and start FreeLLMAPI.' }; }
  }

  // ---------- small UI: a status pill and a panel ----------
  let pill = null as unknown as HTMLButtonElement, panel = null as unknown as HTMLDivElement;   // both are made when ui is on; nothing reads them otherwise
  if (ui) {
    pill = document.createElement('button'); pill.type = 'button'; pill.id = 'doctorPill'; pill.setAttribute('aria-label', 'Studio Doctor');
    panel = document.createElement('div'); panel.id = 'doctorPanel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Studio Doctor');
    panel.innerHTML = `<div class="dp-head"><div><h3>Studio Doctor</h3><p>Watches the studio while it runs and fixes safe things by itself. It never changes the code.</p></div><button type="button" class="dp-x" aria-label="Close">✕</button></div>
      <div class="dp-stats" id="dpStats"></div><div class="dp-list" id="dpList"></div>
      <div class="dp-actions"><button type="button" class="btn small" id="dpCheck">Check now</button><button type="button" class="btn small" id="dpCopy">Copy report</button><button type="button" class="btn small" id="dpSave">Save report</button></div>
      <pre class="dp-ai" id="dpAI" hidden></pre>`;
    document.body.append(pill, panel);
    pill.addEventListener('click', () => { panel.hidden = !panel.hidden; paint(); }); // drawn at once, so the list is never a frame behind the click
    panel.querySelector('.dp-x')!.addEventListener('click', () => { panel.hidden = true; });
    panel.querySelector('#dpCheck')!.addEventListener('click', () => check());
    panel.querySelector('#dpCopy')!.addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(report()); (e.target as HTMLElement).textContent = 'Copied'; } catch (_) { (e.target as HTMLElement).textContent = 'Copy blocked: use Save'; } setTimeout(() => { (e.target as HTMLElement).textContent = 'Copy report'; }, 1800); });
    panel.querySelector('#dpSave')!.addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([report()], { type: 'text/markdown' })); a.download = 'studio-doctor-report.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
    panel.addEventListener('click', async (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ask]'); if (!b) return;
      const out = panel.querySelector<HTMLElement>('#dpAI')!; out.hidden = false; out.textContent = 'Asking your local AI router for a suggested fix...';
      const r = await ask(b.dataset.ask!);
      out.textContent = (r.ok ? 'Suggestion (nothing has been changed; check it, then apply it with Claude Code):\n\n' : '') + r.text;
    });
  }
  let renderQueued = false;
  function render() {
    if (!ui || renderQueued) return; renderQueued = true;
    requestAnimationFrame(() => { renderQueued = false; paint(); });
  }
  function paint() {
    {
      const s = status(); pill.className = 'lv-' + s.level; pill.textContent = s.text;
      if (panel.hidden) return;
      const st = getSession() && getSession()!.stats ? getSession()!.stats!() : null;
      panel.querySelector('#dpStats')!.innerHTML = `<span><b>${pageFps}</b> page fps</span><span><b>${st ? st.fps : '-'}</b> camera fps</span><span><b>${st ? st.handMs.toFixed(0) + ' ms' : '-'}</b> hand model</span><span><b>${longTasks}</b> long tasks</span>`;
      const list = panel.querySelector('#dpList')!; list.textContent = '';
      if (!issues.size) { const p = document.createElement('p'); p.className = 'dp-empty'; p.textContent = 'No problems found.'; list.append(p); }
      for (const i of [...issues.values()].reverse()) {
        const d = document.createElement('div'); d.className = 'dp-item ' + (i.action ? 'done' : i.level);
        const h = document.createElement('b'); h.textContent = `${i.title}${i.count > 1 ? ' x' + i.count : ''}`;
        const w = document.createElement('small'); w.textContent = i.where || '';
        const a = document.createElement('span'); a.textContent = i.action || i.detail.split('\n')[0];
        d.append(h, w, a);
        if (i.level === 'error') { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'; b.dataset.ask = i.key; b.textContent = 'Ask AI for a fix'; d.append(b); }
        list.append(d);
      }
    }
  }
  render();
  const api = { setAutoFix: (on: unknown) => { autoFix = !!on; }, issues: () => [...issues.values()], fixes: () => [...fixes], report, check, ask, record, status, stop() { clearInterval(timer); console.error = origError; } };
  window.FMDoctor = api;
  return api;
}
