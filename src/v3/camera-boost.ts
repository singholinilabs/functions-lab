// 4.20 Low light boost. Many laptop webcams slow themselves down in dim light (30, then 15, then 10 frames a second)
// so each picture can collect more light. On his laptop (4 Dec 2026) the bare camera gave 10 frames a second in
// room light, 15 with a lamp, and 29.7 with a short manual exposure. Every laptop is different, so nothing here is
// fixed in advance: the camera is measured, a few exposures are tried, and the one kept is the brightest that still
// gives (nearly) full speed. Turning it off, stopping the camera or leaving the page gives the camera back its own
// automatic exposure.
//
// Pure rules (candidatesMs, pickExposure, needsBoost) are separate from the runner so they can be tested with numbers.

export type BoostMode = 'auto' | 'on' | 'off';
/** What the camera gave over a short window: frames a second, and average picture brightness (0 dark to 255 white). */
export interface Sample { fps: number; luma: number }
export interface Trial extends Sample { ms: number }
interface Range { min?: number; max?: number; step?: number }
interface ExposureCaps { exposureMode?: string[]; exposureTime?: Range; frameRate?: Range }
/** The parts of a camera MediaStreamTrack used here (a fake one is used in the tests). */
export interface TrackLike {
  getCapabilities?: () => ExposureCaps | MediaTrackCapabilities;
  applyConstraints(c: MediaTrackConstraints): Promise<void>;
}
export interface BoostState {
  mode: BoostMode; supported: boolean; active: boolean; exposureMs: number | null; target: number;
  baseFps: number | null; boostFps: number | null; luma: number | null; trials: Trial[]; probes: number; why: string;
  probing?: boolean;      // 6 Dec H7: a light test is running (the camera may pause)
  watchProbes?: number;   // 4.25: re-tests started by the light watch this session (at most WATCH_MAX)
}

/** Below this average brightness the picture is too dark for the hand model to be trusted (to be tuned with real readings). */
export const LUMA_MIN = 45;
/** A boost must reach this share of full speed to count as full speed. */
const FULL = 0.85;

const capsOf = (t: TrackLike): ExposureCaps => { try { return (t.getCapabilities ? t.getCapabilities() : {}) as ExposureCaps; } catch (e) { return {}; } };
/** The camera can be set to a manual exposure time (Chrome on Windows and Android with many webcams; not Safari). */
export function canBoost(caps: ExposureCaps): boolean {
  return !!(caps.exposureMode && caps.exposureMode.includes('manual') && caps.exposureTime && caps.exposureTime.max);
}
/** Full speed for this camera: its top frame rate, at most 30. */
export function targetFps(caps: ExposureCaps): number {
  const m = caps.frameRate && caps.frameRate.max; return m && m >= 10 ? Math.min(30, m) : 30;
}
/** The camera is slow enough to be worth trying: under 80 % of full speed. */
export function needsBoost(base: Sample, target: number): boolean { return base.fps < target * 0.8; }

/**
 * Exposure times to try, longest (brightest) first. The browser gives exposureTime in units of 100 microseconds.
 * A frame at full speed lasts 1000/target ms; the tries are about 80 %, 50 %, 30 % and 18 % of that, kept inside
 * what this camera allows and on its own step size.
 */
export function candidatesMs(caps: ExposureCaps, target: number): number[] {
  const r = caps.exposureTime || {}; const step = (r.step || 1) / 10, lo = (r.min || 1) / 10, hi = (r.max || 10000) / 10;
  const frame = 1000 / target, out: number[] = [];
  for (const share of [0.8, 0.5, 0.3, 0.18]) {
    let ms = Math.max(lo, Math.min(hi, frame * share));
    ms = Math.max(lo, Math.round(ms / step) * step);
    ms = Math.round(ms * 100) / 100;
    if (!out.includes(ms)) out.push(ms);
  }
  return out.sort((a, b) => b - a);
}

/**
 * Chooses the exposure to keep. First choice: the brightest try that gives full speed and is bright enough.
 * Second: a try that is at least 40 % faster than the camera on its own and bright enough (the fastest one).
 * Otherwise none: the camera keeps its own automatic exposure.
 */
export function pickExposure(base: Sample, trials: Trial[], target: number): { ms: number | null; why: string } {
  const bright = trials.filter(t => t.luma >= LUMA_MIN);
  const full = bright.filter(t => t.fps >= target * FULL).sort((a, b) => b.ms - a.ms);
  if (full.length) return { ms: full[0]!.ms, why: 'full speed' };
  const faster = bright.filter(t => t.fps >= base.fps * 1.4).sort((a, b) => b.fps - a.fps || b.ms - a.ms);
  if (faster.length) return { ms: faster[0]!.ms, why: 'faster' };
  if (trials.length && !bright.length) return { ms: null, why: 'too dark' };
  return { ms: null, why: 'no gain' };
}

export interface BoostOptions {
  mode: BoostMode;
  /** Measures the camera for `ms` milliseconds (frames a second and brightness). */
  measure: (ms: number) => Promise<Sample>;
  /** Brightness and speed right now (rolling), for the light watch. */
  now?: () => Sample | null;
  onChange?: (s: BoostState) => void;
  /** Shorter waits in the tests. */
  timing?: { base: number; settle: number; trial: number; watch: number; cooldown: number };
}

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
/** Most re-tests the light watch may start in one camera session (the first test at start-up is not counted). */
export const WATCH_MAX = 2;

/** Runs the boost for one camera track. stop() always hands the camera back to automatic exposure. */
export function startBoost(track: TrackLike, opts: BoostOptions) {
  const T = opts.timing || { base: 3000, settle: 700, trial: 1500, watch: 5000, cooldown: 45000 };
  const caps = capsOf(track), supported = canBoost(caps), target = targetFps(caps);
  const st: BoostState = { mode: opts.mode, supported, active: false, exposureMs: null, target, baseFps: null, boostFps: null, luma: null, trials: [], probes: 0, why: 'starting' };
  let running = true, probing = false, lastProbe = -Infinity, chosenLuma: number | null = null, timer: ReturnType<typeof setInterval> | null = null;
  // 4.25: re-tests started by the light watch are capped. Each re-test switches the camera through several exposures, and on
  // some Android phones that stalls the camera for seconds (Doctor report 5 Dec: "No camera frame for 6 s" about every 2 to 4
  // minutes on a Mali-G78 phone at about 21 fps). At most WATCH_MAX re-tests per camera session, each wait twice the last.
  let watchProbes = 0;
  const tell = () => { try { opts.onChange && opts.onChange({ ...st, trials: st.trials.slice() }); } catch (e) {} };
  const manual = (ms: number) => track.applyConstraints({ advanced: [{ exposureMode: 'manual', exposureTime: Math.round(ms * 10) } as MediaTrackConstraintSet] });
  const automatic = async () => { try { await track.applyConstraints({ advanced: [{ exposureMode: 'continuous' } as MediaTrackConstraintSet] }); } catch (e) {} };

  async function probe(forced: boolean) {
    if (probing || !running) return;
    probing = true; lastProbe = performance.now(); st.probes++; st.probing = true;
    try {
      if (st.active) { await automatic(); st.active = false; st.exposureMs = null; await sleep(T.settle); }
      if (!running) return;
      const base = await opts.measure(T.base); st.baseFps = base.fps; st.luma = base.luma;
      if (!forced && !needsBoost(base, target)) { st.why = 'not needed'; st.trials = []; return; }
      const trials: Trial[] = [];
      for (const ms of candidatesMs(caps, target)) {
        if (!running) return;
        await manual(ms); await sleep(T.settle);
        const s = await opts.measure(T.trial); trials.push({ ms, ...s });
        // the longest exposure that already gives full speed and enough light wins, so no need to try darker ones
        if (s.fps >= target * FULL && s.luma >= LUMA_MIN) break;
      }
      st.trials = trials;
      const pick = pickExposure(base, trials, target);
      if (!running) return;
      if (pick.ms != null) {
        await manual(pick.ms); st.active = true; st.exposureMs = pick.ms;
        const t = trials.find(x => x.ms === pick.ms)!; st.boostFps = t.fps; chosenLuma = t.luma; st.luma = t.luma; st.why = pick.why;
      } else { await automatic(); st.active = false; st.exposureMs = null; st.boostFps = null; chosenLuma = null; st.why = pick.why; }
    } catch (e) {
      // the camera refused a setting: hand it back and stop trying
      await automatic(); st.active = false; st.exposureMs = null; st.supported = false; st.why = 'camera refused';
    } finally { probing = false; st.probing = false; if (running) tell(); }
  }

  // Light watch (auto only): lights switched on or off, or the student moved, so the choice is made again.
  function watch() {
    if (!running || probing || st.mode !== 'auto' || !st.supported || !opts.now) return;
    const s = opts.now(); if (!s) return;
    if (watchProbes >= WATCH_MAX || performance.now() - lastProbe < T.cooldown * 2 ** watchProbes) return;
    const lightChanged = st.active && chosenLuma != null && (Math.abs(s.luma - chosenLuma) > 40 || s.luma < LUMA_MIN - 10);
    const slowAgain = !st.active && s.fps > 0 && s.fps < target * 0.7;
    if (lightChanged || slowAgain) { watchProbes++; st.watchProbes = watchProbes; void probe(false); }
  }

  const ready = (async () => {
    if (opts.mode === 'off') { if (supported) await automatic(); st.why = 'off'; tell(); return; }
    if (!supported) { st.why = 'not supported'; tell(); return; }
    // a camera left on manual exposure by an earlier page (closed before it could reset) starts from automatic again
    await automatic();
    await probe(opts.mode === 'on');
    if (running && opts.mode === 'auto') timer = setInterval(watch, T.watch);
  })();

  return {
    state: (): BoostState => ({ ...st, trials: st.trials.slice() }),
    /** Resolves when the first measurement and choice are done (for the tests). */
    ready,
    async stop() { running = false; if (timer) clearInterval(timer); if (st.active || probing) await automatic(); st.active = false; st.exposureMs = null; },
  };
}
export type Boost = ReturnType<typeof startBoost>;
