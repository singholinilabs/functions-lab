// Keep the screen on while the app is in use (his 17:12 ask: the phone went to sleep mid-lesson).
// Uses the browser's Screen Wake Lock. Held while the page is in front AND someone used it in the last 5 minutes,
// or a camera is running (hand tracking needs no touches). Let go when the page is hidden, after 5 quiet minutes
// with no camera, or when the browser takes it back (low battery). Nothing is stored or sent.
// © 2026 Parminder Singh. All rights reserved.

type Sentinel = { released: boolean; release(): Promise<void>; addEventListener(t: 'release', f: () => void): void };
type WakeNav = Navigator & { wakeLock?: { request(type: 'screen'): Promise<Sentinel> } };

export const IDLE_MS = 5 * 60 * 1000;

/** Pure rule, tested without a browser: should the screen be kept on right now? */
export function shouldHold(visible: boolean, msSinceUse: number, cameraOn: boolean): boolean {
  return visible && (cameraOn || msSinceUse < IDLE_MS);
}

function cameraOn(doc: Document): boolean {
  for (const v of Array.from(doc.querySelectorAll('video'))) {
    const s = (v as HTMLVideoElement).srcObject as MediaStream | null;
    if (s && typeof s.getVideoTracks === 'function' && s.getVideoTracks().some((t) => t.readyState === 'live')) return true;
  }
  return false;
}

export interface WakeState { held(): boolean; check(): Promise<void>; stop(): void }

export function keepAwake(win: Window = window): WakeState {
  const nav = win.navigator as WakeNav, doc = win.document;
  let lock: Sentinel | null = null, asking = false, lastUse = Date.now(), stopped = false;
  const supported = !!(nav.wakeLock && typeof nav.wakeLock.request === 'function');
  async function check(): Promise<void> {
    if (!supported || stopped) return;
    const want = shouldHold(doc.visibilityState === 'visible', Date.now() - lastUse, cameraOn(doc));
    if (want && (!lock || lock.released) && !asking) {
      asking = true;
      try { lock = await nav.wakeLock!.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
      catch { lock = null; }               // not allowed now (battery saver, not in front): try again on the next use
      finally { asking = false; }
    } else if (!want && lock && !lock.released) { const l = lock; lock = null; try { await l.release(); } catch { /* already gone */ } }
  }
  const used = (): void => { lastUse = Date.now(); if (!lock) void check(); };
  for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel']) win.addEventListener(ev, used, { passive: true, capture: true });
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'visible') lastUse = Date.now(); void check(); });
  const timer = win.setInterval(() => { void check(); }, 20000);
  void check();
  return {
    held: () => !!lock && !lock.released,
    check,
    stop: () => { stopped = true; win.clearInterval(timer); if (lock) { void lock.release().catch(() => {}); lock = null; } },
  };
}
