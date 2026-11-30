// © 2026 Parminder Singh. All rights reserved.
// Reports: sends the activity log and the Doctor's findings to a collector that the owner of the app runs.
// Nothing is sent unless a collector address is set (in the page as window.FMS_COLLECTOR, or typed into the
// Activity log panel) and the "Send reports" switch is on. What is sent is exactly what the activity log
// holds: clicks and by what, gestures, speed, errors, workbench steps. Never pictures, sound or typed text.
// Reports wait in this browser while offline and go out when the connection is back.
import type { Activity, LogEvent } from './types';
interface ReportState { url: string; on: boolean; queued: number; sent: number; lastOk: number; lastErr: string; device: string }
const QKEY = 'fms-report-queue', UKEY = 'fms-collector', DKEY = 'fms-device', MAXQ = 1500, BATCH = 200;
const get = (k: string, d = '') => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch (e) {} };

// A short stable code for an error, so the same bug from many devices is counted as one bug.
export function fingerprint(what: unknown, where: unknown = '') {
  const s = String(what).replace(/\d+/g, '#').replace(/https?:\/\/\S+/g, 'URL').slice(0, 160) + '|' + String(where).replace(/:\d+.*$/, '');
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
const okUrl = (u: string) => (/^https:\/\/[^\s]+$/.test(u) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(u) ? u : '');

export function startReport({ activity, version = 'dev', builtIn = '' }: { activity?: Pick<Activity, 'onEvent'> | null; version?: string; builtIn?: string } = {}) {
  let queue: LogEvent[] = []; try { const q = JSON.parse(get(QKEY, '[]')); if (Array.isArray(q)) queue = q; } catch (e) {}
  let device = get(DKEY); if (!device) { device = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); set(DKEY, device); }
  const st: { sent: number; lastOk: number; lastErr: string; busy: boolean; fail: number; lastTry?: number } = { sent: 0, lastOk: 0, lastErr: '', busy: false, fail: 0 };
  const url = () => okUrl(get(UKEY) || builtIn || '');
  const on = () => !window.FMAgree || window.FMAgree.agreed();   // 4.8: no switch. On the public site nothing is kept or sent until the agreement is accepted.
  const listeners = new Set<(s: ReportState) => void>(), changed = () => { for (const f of listeners) { try { f(state()); } catch (e) {} } };
  let dirty = false;
  function push(e: LogEvent) {
    if (!on() || !url()) return;
    if (e.type === 'error') e = { ...e, fp: fingerprint(e.what, e.where) };
    queue.push(e); if (queue.length > MAXQ) queue.splice(0, queue.length - MAXQ);
    dirty = true;
  }
  if (activity && activity.onEvent) activity.onEvent(push);
  // The activity log writes its own first line before this module is listening, so the visit's first line is sent from here.
  const startLine = () => push({ t: new Date().toISOString(), type: 'start', page: location.pathname, screen: `${screen.width}x${screen.height}@${devicePixelRatio}`, view: `${innerWidth}x${innerHeight}`, cores: navigator.hardwareConcurrency || 0, touch: navigator.maxTouchPoints || 0, lang: navigator.language, standalone: !!((window.matchMedia as typeof matchMedia | undefined) && matchMedia('(display-mode: standalone)').matches), ua: navigator.userAgent.slice(0, 160) });
  startLine();
  addEventListener('fms-agreed', () => { startLine(); push({ t: new Date().toISOString(), type: 'agree', agreement: window.FMAgree && window.FMAgree.version }); changed(); flush(); });
  addEventListener('fms-doctor', (ev) => { const d = (ev as CustomEvent).detail || {}; push({ t: new Date().toISOString(), type: 'doctor', kind: d.type, key: d.key, title: d.title, detail: String(d.detail || '').slice(0, 600), where: d.where, level: d.level, count: d.count, action: d.action, what: d.what, fp: d.key ? fingerprint(d.key) : undefined }); });
  const persist = () => { if (dirty) { dirty = false; set(QKEY, JSON.stringify(queue)); } };
  async function flush(final = false) {
    persist();
    const u = url(); if (!u || !on() || !queue.length || st.busy) return false;
    if (!final && st.fail && Date.now() - st.lastTry! < Math.min(300000, 15000 * 2 ** st.fail)) return false;   // back off after failures
    const batch = queue.slice(0, BATCH);
    const body = JSON.stringify({ app: 'fms-studio', v: version, device, host: location.hostname, sent: new Date().toISOString(), events: batch });
    st.busy = true; st.lastTry = Date.now();
    try {
      // text/plain keeps this a "simple" request: no extra permission round trip, and it survives the page closing.
      const r = await fetch(u, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body, keepalive: final && body.length < 60000, mode: 'cors', credentials: 'omit' });
      if (!r.ok) throw new Error('collector answered ' + r.status);
      queue.splice(0, batch.length); dirty = true; persist();
      st.sent += batch.length; st.lastOk = Date.now(); st.lastErr = ''; st.fail = 0;
    } catch (e) { st.lastErr = String(e && (e as Error).message || e).slice(0, 120); st.fail++; }
    st.busy = false; changed();
    return !st.lastErr;
  }
  setInterval(() => flush(), 20000);
  addEventListener('pagehide', () => flush(true));
  addEventListener('online', () => { st.fail = 0; flush(); });
  const state = (): ReportState => ({ url: url(), on: on(), queued: queue.length, sent: st.sent, lastOk: st.lastOk, lastErr: st.lastErr, device });
  return {
    state, flush, push,
    onChange(f: (s: ReportState) => void) { listeners.add(f); },
    setUrl(u: string) { u = String(u || '').trim(); if (u && !okUrl(u)) return false; set(UKEY, u); st.fail = 0; changed(); return true; },
  };
}
