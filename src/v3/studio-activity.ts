// Activity log: a plain record of how the studio was used, kept in this browser.
// It records what was clicked and by what (hand, voice, mouse or touch), which section was open, which gestures
// were seen, tracking speed and errors. It never records camera pictures, sound, or anything typed.
// Nothing is sent to another website. On the desktop version (start-studio.ps1) each line is also written to
// activity-log.jsonl beside the studio; on the website the log can be downloaded as a file.
import type { Activity, LogEvent } from './types';
/** Tracking numbers the page reports for the speed line. */
interface TrackStats { running?: boolean; fps?: number; handMs: number; engine?: string; delegate?: string; skipped?: number; trackWidth?: number; load?: string; face?: unknown; body?: unknown; oneHand?: unknown }
interface ActivityOptions { getStats?: () => TrackStats | null; getHands?: () => { right: string; left: string } | null; logUrl?: string }
const KEY = 'fms-activity', MAX = 4000;
const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);

export function startActivity({ getStats = () => null, getHands = () => null, logUrl = './activity/log' }: ActivityOptions = {}): Activity {
  let buf: LogEvent[] = [];
  try { const old = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(old)) buf = old; } catch (e) {}
  let dirty = false, unsent: LogEvent[] = [], on = true, lastActor = { who: 'mouse', at: 0 };
  try { on = localStorage.getItem(KEY + '-on') !== '0'; } catch (e) {}
  const listeners = new Set<(e: LogEvent) => void>();
  const session = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  function log(type: string, data: Record<string, unknown> = {}) {
    if (!on) return;
    const e = { t: new Date().toISOString(), s: session, type, ...data };
    buf.push(e); if (buf.length > MAX) buf.splice(0, buf.length - MAX);
    if (LOCAL) unsent.push(e);
    dirty = true;
    for (const f of listeners) { try { f(e); } catch (x) {} }
  }
  function save() {
    if (dirty) { dirty = false; try { localStorage.setItem(KEY, JSON.stringify(buf)); } catch (e) { buf.splice(0, Math.ceil(buf.length / 2)); } }
    if (LOCAL && unsent.length) { const batch = unsent.splice(0, 100); fetch(logUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(batch), keepalive: true }).catch(() => {}); }
  }
  // 6 Dec review M11: write the log every 30 s when the browser is idle (not every 5 s on the main thread),
  // and always when the page is hidden or closed, so nothing is lost.
  const idle = (f: () => void) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(f, { timeout: 5000 }) : setTimeout(f, 0));
  setInterval(() => { if (dirty || unsent.length) idle(save); }, 30000);
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });

  // A short name for what was clicked: its label, never what was typed into it.
  const nameOf = (el: HTMLInputElement | null) => {
    if (!el || !el.closest) return '';
    const c: HTMLInputElement = el.closest<HTMLInputElement>('button,a,[role=tab],summary,select,input,label,.blk') || el;
    const strong = c.querySelector && c.querySelector(':scope > b');
    const label = (c.getAttribute('aria-label') || (c.tagName === 'INPUT' ? (c.id || c.type) : c.tagName === 'SELECT' ? '' : ((strong || c).textContent || ''))).trim().replace(/\s+/g, ' ');
    return (c.id ? '#' + c.id + ' ' : '') + label.slice(0, 50);
  };
  // Whoever acted last (hand pinch or voice command) owns the next click; otherwise it was the mouse or a finger.
  function actor(who: string) { lastActor = { who, at: performance.now() }; }
  addEventListener('click', (ev) => {
    const who = performance.now() - lastActor.at < 600 ? lastActor.who : (ev.pointerType === 'touch' ? 'touch' : 'mouse');
    log('click', { who, what: nameOf(ev.target as HTMLInputElement) });
  }, true);
  addEventListener('change', (ev) => { const el = ev.target as HTMLInputElement; if (el && el.matches && el.matches('input[type=checkbox],select')) log('setting', { what: nameOf(el), value: el.type === 'checkbox' ? el.checked : el.value }); }, true);
  addEventListener('error', (ev) => log('error', { what: String(ev.message || '').slice(0, 200), where: String(ev.filename || '').split('/').pop() + ':' + ev.lineno }));
  addEventListener('unhandledrejection', (ev) => log('error', { what: String((ev.reason && ev.reason.message) || ev.reason).slice(0, 200) }));

  // Gestures: one line each time the right or left hand changes what it is doing (not every frame).
  let lastR = '', lastL = '';
  setInterval(() => {
    const h = getHands(); if (!h) return;
    if (h.right !== lastR) { lastR = h.right; log('gesture', { hand: 'right', what: h.right }); }
    if (h.left !== lastL) { lastL = h.left; log('gesture', { hand: 'left', what: h.left }); }
  }, 250);
  // Tracking speed, twice a minute while the camera is on.
  setInterval(() => { const s = getStats(); if (s && s.running) log('speed', { fps: s.fps, handMs: Math.round(s.handMs), engine: s.engine, delegate: s.delegate, skipped: s.skipped, width: s.trackWidth, load: s.load, face: s.face, body: s.body, oneHand: s.oneHand }); }, 30000);

  log('start', { page: location.pathname, host: location.hostname, screen: `${screen.width}x${screen.height}@${devicePixelRatio}`, cores: navigator.hardwareConcurrency || 0, ua: navigator.userAgent.slice(0, 160) });

  return {
    log, actor, save,
    onEvent(f: (e: LogEvent) => void) { listeners.add(f); },
    count: () => buf.length,
    isOn: () => on,
    setOn(v: unknown) { if (!v) log('logging-off'); on = !!v; try { localStorage.setItem(KEY + '-on', on ? '1' : '0'); } catch (e) {} if (on) log('logging-on'); },
    clear() { buf = []; unsent = []; dirty = true; save(); },
    text: () => buf.map(e => JSON.stringify(e)).join('\n') + '\n',
    download() {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([this.text()], { type: 'application/x-ndjson' }));
      a.download = `studio-activity-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.jsonl`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
  };
}
