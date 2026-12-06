// Camera hand tracking for the studio: up to two hands. Needs the page served over http (see start-studio.ps1).
import { lightFromHand, smooth, yawFromHand } from './gesture-logic.js';
import { HandTracks, HandState, anchorOf, DEFAULT_PROFILE, OneEuro } from './hand-tracking.js';
import { startBoost } from './camera-boost.js';
import type { BoostMode, BoostState, Sample } from './camera-boost.js';

import type { Point, Landmarks, Side, Profile, Tune, CamStats, ModelResult, FaceFrame, SeenHand, SeenHands, ModelTiming, HandModelResult, VisionTask, VisionTaskClass, VisionLib } from './types';
/** Which optional models the page has switched on. focus 'game' reads the head and shoulders more often. */
interface Wants { face?: boolean; body?: boolean; focus?: string | null }
interface EngineConfig { vendorBase: string; oneHand: boolean; face: boolean; body: boolean; cpu?: boolean }
/** Where the camera models run: in the background worker, or on the page. */
/** How many bodies the page wants tracked: 1 normally, up to 6 while the dance party is open (window.FMCrowd). */
export const crowdWanted = (): number => { const n = typeof window !== 'undefined' ? Number(window.FMCrowd) : 1; return Number.isFinite(n) ? Math.max(1, Math.min(6, Math.round(n))) : 1; };
let poseN = 1;
interface Engine { kind: string; models: { hands: boolean; face: boolean; body: boolean }; delegate: string; gpu: string; detect(video: HTMLVideoElement, face: boolean, pose: boolean, width: number, hands?: boolean): Promise<ModelResult>; close(): void; crash?(): void; hang?(): void }
interface GestureOptions {
  video: HTMLVideoElement; canvas: HTMLCanvasElement;
  onHands?: (hands: SeenHands) => void; onBody?: (body: { face: FaceFrame | null; pose: Landmarks | null; poses?: Landmarks[]; world?: Landmarks | null; worlds?: Landmarks[] }) => void;
  onPinch?: (on: boolean) => void; onLight?: (percent: number) => void; onYaw?: (yaw: number) => void; onStatus: (text: string) => void;
  onTick?: (() => void) | null; onError?: (error: unknown, where?: string) => void; getWants?: () => Wants | null; getSwap?: () => boolean;
  oneHand?: boolean; useWorker?: boolean; trackWidth?: number; getProfile?: () => Profile | null | undefined; getTune?: () => Tune | null; vendorBase?: string;
  /** 4.20: Low light boost ('auto', 'on' or 'off'), read when the camera starts. */
  boostMode?: BoostMode; onBoost?: (s: BoostState) => void;
  /** 4.20: most camera frames a second sent to the models (0 = no limit), read on every frame. */
  getFpsCap?: () => number;
}

const COLORS = { right: '#3DDC84', left: '#5AA9E6' };
const POSE_BONES = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24]];
const EYE_LINES = [[33,133],[362,263]], IRIS = [468, 473];
// Steadies a whole list of points (face or body) with the 1 euro filter.
class LandmarkFilter {
  declare a: [number, number]; declare f: OneEuro[][];
  constructor(minCutoff: number, beta: number) { this.a = [minCutoff, beta]; this.f = []; }
  run(pts: Point[], t: number) { return pts.map((p, i) => { const f = this.f[i] || (this.f[i] = [new OneEuro(...this.a), new OneEuro(...this.a)]); return { ...p, x: f[0]!.filter(p.x, t), y: f[1]!.filter(p.y, t) }; }); }
  reset() { this.f = []; }
}
const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

// onHands({ right, left }) is called every frame. Each hand is null or
//   { side, lm, pinched, fist, pointer: {x,y} in 0..1 of the screen, palm: {x,y} mirrored 0..1 }.
// onPinch / onLight / onYaw are the older one-hand controls, driven by whichever hand is seen first.
// onBody({ face: {landmarks, blendshapes} | null, pose: landmarks | null }) is called when the optional
// face and body models (vendor/face_landmarker.task, vendor/pose_landmarker_lite.task) are present.
// onError(error, where) reports a problem without stopping the camera loop. getWants() says which optional
// models are switched on, so face and body are not run when their tick box is off.
export async function startGestures({ video, canvas, onHands, onBody, onPinch, onLight, onYaw, onStatus, onTick = null, onError = (e) => console.error(e), getWants = () => ({ face: true, body: true }), getSwap = () => false, oneHand = false, useWorker = true, trackWidth = 480, getProfile = () => DEFAULT_PROFILE, getTune = () => null, vendorBase = './vendor/', boostMode = 'auto', onBoost, getFpsCap = () => 0 }: GestureOptions) {
  // MediaPipe 1.2.3 has built-in usage logging that posts to Google every 60 s and when a model closes.
  // The studio promises to stay on this computer, so those calls are answered here and never sent.
  if (!window.__fmsNoTelemetry) {
    const realFetch = window.fetch.bind(window), TELEMETRY = /^https:\/\/odml\.pa\.googleapis\.com\//;
    window.fetch = (u, o) => TELEMETRY.test(String((u && (u as Request).url) || u)) ? Promise.resolve(new Response(null, { status: 204 })) : realFetch(u, o);
    window.__fmsNoTelemetry = true;
  }
  // Which optional models are installed (get-models.ps1 writes vendor/models.json).
  let have: Record<string, unknown> = {};
  try { const r = await fetch(vendorBase + 'models.json', { cache: 'no-store' }); if (r.ok) have = await r.json(); } catch (e) {}
  const wantFaceModel = !!onBody && !!have['face_landmarker.task'], wantBodyModel = !!onBody && !!have['pose_landmarker_lite.task'];
  // 6 Dec review H8: the camera is asked for while the models load (the permission prompt no longer waits for them),
  // and if the camera is refused or missing, the models are closed instead of being left running.
  const camAsk = navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false });
  camAsk.catch(() => {});
  const dropCam = () => camAsk.then((s) => s.getTracks().forEach((t) => t.stop())).catch(() => {});
  onStatus('loading the hand model');
  // The models run in a background worker so the page stays smooth while a frame is read. If the worker cannot
  // start (old browser), the models run on the page as before.
  let engine: Engine | null = null;
  // 4.18.1: after the models crashed twice on this laptop's graphics card they run on the processor (remembered for a week)
  const CPU_KEY = 'fms-hand-cpu';
  let cpuOnly = false; try { cpuOnly = Date.now() - Number(localStorage.getItem(CPU_KEY) || 0) < 7 * 864e5; } catch (e) {}
  const engineCfg = (): EngineConfig => ({ vendorBase: new URL(vendorBase, location.href).href, oneHand, face: wantFaceModel, body: wantBodyModel, cpu: cpuOnly });
  if (useWorker && typeof Worker === 'function' && typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function') {
    try { engine = await workerEngine(engineCfg()); }
    catch (e) { onError(e, 'worker start'); engine = null; }
  }
  if (!engine) { try { engine = await pageEngine({ vendorBase, oneHand, face: wantFaceModel, body: wantBodyModel }); } catch (e) { void dropCam(); throw e; } }
  let frame = 0, poseDue = false, lastFace: FaceFrame | null = null, lastPose: Landmarks | null = null, lastPoses: Landmarks[] | undefined, lastWorld: Landmarks | null = null, lastWorlds: Landmarks[] | undefined, lastSeen: SeenHands = { right: null, left: null };
  // 4.19: how many times a second the hand and body models really ran (shown by the Studio Doctor)
  const rate = { hand: 0, body: 0, t0: performance.now() };
  const faceF = new LandmarkFilter(1.0, 3), poseF = new LandmarkFilter(1.0, 3);

  onStatus('starting the camera');
  let stream: MediaStream;
  try { stream = await camAsk; video.srcObject = stream; await video.play(); }
  catch (e) { try { engine.close(); } catch (x) {} void dropCam(); throw e; }
  const ctx = canvas.getContext('2d')!;
  canvas.width = 640; canvas.height = 480;

  const tracks = new HandTracks({ swap: getSwap }), states = new Map<number, HandState>();
  let legacyPinch = false, light: number | null = null, lastTime = -1, running = true;
  // Health numbers for the Studio Doctor. load: 'full' or 'light' (face and body run less often).
  const stats: CamStats = { oneHand, engine: engine!.kind, delegate: engine!.delegate, timing: null, gpu: engine!.gpu, skipped: 0, trackWidth, face: 'off', body: 'off', frames: 0, fps: 0, handMs: 0, lastFrameAt: performance.now(), errors: 0, load: 'full', camera: 'live' };
  let fpsCount = 0, fpsT0 = performance.now(), lastTs = 0;
  // 4.20: how many frames the camera itself gives (not how many the models read) and how bright the picture is.
  // A 16 x 12 copy of every 10th frame is enough for the brightness and costs almost nothing.
  const cam = { frames: 0, lumaSum: 0, lumaN: 0, last: -1, fpsN: 0, fpsT0: performance.now(), luma: 0 };
  let lumaCtx: CanvasRenderingContext2D | null = null;
  const sampleLuma = () => {
    try {
      if (!lumaCtx) { const c = document.createElement('canvas'); c.width = 16; c.height = 12; lumaCtx = c.getContext('2d', { willReadFrequently: true }); }
      if (!lumaCtx) return;
      lumaCtx.drawImage(video, 0, 0, 16, 12); const d = lumaCtx.getImageData(0, 0, 16, 12).data; let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!;
      cam.luma = sum / (d.length / 4); cam.lumaSum += cam.luma; cam.lumaN++; stats.luma = Math.round(cam.luma);
    } catch (e) {}
  };
  const countCameraFrame = () => {
    const ct = video.currentTime; if (video.readyState < 2 || ct === cam.last) return;
    cam.last = ct; cam.frames++; cam.fpsN++; if (cam.frames % 10 === 1) sampleLuma();
    const n = performance.now(); if (n - cam.fpsT0 >= 1000) { stats.camFps = Math.round(cam.fpsN * 10000 / (n - cam.fpsT0)) / 10; cam.fpsN = 0; cam.fpsT0 = n; }
  };
  const measure = async (ms: number): Promise<Sample> => {
    const f0 = cam.frames, t0 = performance.now(); cam.lumaSum = 0; cam.lumaN = 0;
    await new Promise(r => setTimeout(r, ms));
    const secs = (performance.now() - t0) / 1000; if (!cam.lumaN) sampleLuma();
    return { fps: Math.round((cam.frames - f0) / secs * 10) / 10, luma: Math.round(cam.lumaN ? cam.lumaSum / cam.lumaN : cam.luma) };
  };
  const vTrack = stream.getVideoTracks()[0];
  const boost = vTrack ? startBoost(vTrack, { mode: boostMode, measure, now: () => stats.camFps ? { fps: stats.camFps, luma: cam.luma } : null,
    onChange: (b) => { stats.boost = { mode: b.mode, supported: b.supported, active: b.active, exposureMs: b.exposureMs, baseFps: b.baseFps, boostFps: b.boostFps, why: b.why }; if (onBoost) onBoost(b); } }) : null;
  stream.getVideoTracks().forEach(t => t.addEventListener('ended', () => { stats.camera = 'ended'; onStatus('camera stopped'); onError(new Error('The camera stopped (unplugged, or used by another app).'), 'camera'); }));
  const ts = () => { const t = performance.now(); lastTs = t > lastTs ? t : lastTs + 0.01; return lastTs; }; // MediaPipe needs timestamps that always go up

  const draw = (hands: SeenHand[]) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const W = 640, H = 480, line = (p: Point, q: Point) => { ctx.beginPath(); ctx.moveTo(p.x * W, p.y * H); ctx.lineTo(q.x * W, q.y * H); ctx.stroke(); };
    // Body: shoulders, arms and hips, so the student can see what the camera has found.
    if (lastPose) {
      ctx.strokeStyle = ctx.fillStyle = '#C792EA'; ctx.lineWidth = 4;
      const ok = (i: number) => lastPose![i] && (lastPose![i].visibility == null || lastPose![i].visibility > 0.5);
      for (const [a, b] of POSE_BONES) if (ok(a) && ok(b)) line(lastPose[a], lastPose[b]);
    }
    // Face: outline, eyes and the coloured part of each eye (iris).
    if (lastFace) {
      const f = lastFace.landmarks;
      let x0 = 1, x1 = 0, y0 = 1, y1 = 0; for (const p of f) { if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
      ctx.strokeStyle = '#FFD166'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse((x0 + x1) / 2 * W, (y0 + y1) / 2 * H, (x1 - x0) / 2 * W, (y1 - y0) / 2 * H, 0, 0, Math.PI * 2); ctx.stroke();
      for (const [a, b] of EYE_LINES) if (f[a] && f[b]) line(f[a], f[b]);
      ctx.fillStyle = '#FF4A4F';
      for (const i of IRIS) if (f[i]) { ctx.beginPath(); ctx.arc(f[i].x * W, f[i].y * H, 4, 0, Math.PI * 2); ctx.fill(); }
    }
    for (const h of hands) {
      ctx.strokeStyle = ctx.fillStyle = h.pinched ? '#FF4A4F' : h.fist ? '#FFB020' : COLORS[h.side];
      ctx.lineWidth = 3;
      for (const [a, b] of BONES) line(h.lm[a], h.lm[b]);
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(h.side === 'right' ? 'R' : 'L', h.lm[0].x * W - 8, h.lm[0].y * H + 26);
    }
  };

  // One result from the models (worker or page) is turned into hands, face and body for the studio.
  // Capture-time stamps: each frame is stamped when the camera took it (requestVideoFrameCallback captureTime, or the
  // moment it was sent), so the pointer filter and the gesture timer are not shaken by how long the model took.
  let capAt = 0, lastStamp = 0;
  // 6 Dec review H1: one missed hand frame no longer drops a pinch. A pinching hand that vanishes is held for 200 ms.
  const HOLD_MS = 200; const seenAt: Record<Side, number> = { right: 0, left: 0 };
  const handle = (res: ModelResult, stamp?: number) => {
    if (res.error && (res.dead || /Aborted|RuntimeError|out of memory|unreachable/i.test(res.error))) { stats.errors++; onError(new Error(res.error), 'camera models'); void rebuild('crashed'); return; }
    if (res.error) { stats.errors++; onError(new Error(res.error), 'camera models'); return; }
    if (res.delegate) stats.delegate = res.delegate;
    if (res.timing) stats.timing = res.timing;
    const arrived = performance.now(), PF = window.FMPerf, handsRan = res.hands !== undefined;
    const now = lastStamp = Math.max(stamp && stamp <= arrived ? stamp : arrived, lastStamp + 0.01);
    let seen: SeenHands = lastSeen;
    // A frame where only the body model ran (dance party) keeps the hands from the last frame that read them.
    if (handsRan) {
      rate.hand++; stats.handRuns = (stats.handRuns || 0) + 1;
      if (typeof res.ms === 'number') stats.handMs = stats.handMs ? stats.handMs * 0.9 + res.ms * 0.1 : res.ms;
      seen = { right: null, left: null };
      for (const t of tracks.update(res.hands || [], now)) {
        if (!states.has(t.id)) states.set(t.id, new HandState(getProfile() || DEFAULT_PROFILE));
        const st = states.get(t.id)!; st.profile = getProfile() || DEFAULT_PROFILE; st.tune = getTune();
        const side: Side = oneHand ? 'right' : t.side!; // one-hand mode: whichever hand you show is the pointer hand
        if (oneHand && seen.right) continue;
        seen[side] = { side, id: t.id, lm: t.lm, world: t.world || null, real: t.side, anchor: anchorOf(t.lm), ...st.update(t.lm, now, t.world) };   // world, real: 4.33, the characters copy the fingers
      }
      for (const id of [...states.keys()]) if (!tracks.tracks.some(t => t.id === id)) states.delete(id);
      for (const side of ['right', 'left'] as Side[]) {
        if (seen[side]) seenAt[side] = now;
        else if (lastSeen[side]?.pinched && now - seenAt[side] < HOLD_MS) seen[side] = lastSeen[side];
      }
      lastSeen = seen;
    }
    if (res.pose !== undefined) { rate.body++; stats.bodyRuns = (stats.bodyRuns || 0) + 1; }
    if (now - rate.t0 >= 1000) { stats.handHz = Math.round(rate.hand * 1000 / (now - rate.t0)); stats.bodyHz = Math.round(rate.body * 1000 / (now - rate.t0)); rate.hand = rate.body = 0; rate.t0 = now; }
    const hands = [seen.right, seen.left].filter(Boolean) as SeenHand[];
    const wants: Wants = getWants() || {};
    // Face and body points are steadied with the same filter as the hands, so the outline does not shake.
    if (res.face !== undefined) { lastFace = res.face ? { landmarks: faceF.run(res.face.landmarks, now), blendshapes: res.face.blendshapes } : null; if (!res.face) faceF.reset(); }
    if (res.pose !== undefined) { lastPose = res.pose ? poseF.run(res.pose, now) : null; if (!res.pose) poseF.reset(); }
    if (wants.face === false) lastFace = null;
    if (wants.body === false) lastPose = null;
    stats.face = !engine!.models.face ? 'no model' : wants.face === false ? 'off' : lastFace ? 'seen' : 'not seen';
    stats.body = !engine!.models.body ? 'no model' : wants.body === false ? 'off' : lastPose ? 'seen' : 'not seen';
    draw(hands);
    if (onHands && handsRan) onHands(seen);
    if (res.poses !== undefined) { lastPoses = res.poses; lastWorlds = res.posesWorld; } else if (res.pose !== undefined) { lastPoses = undefined; lastWorlds = undefined; }   // every body seen (dance party), not steadied
    if (res.pose !== undefined) lastWorld = res.poseWorld || null;
    if (onBody && (engine!.models.face || engine!.models.body)) onBody({ face: lastFace, pose: lastPose, poses: wants.body === false ? undefined : lastPoses, world: wants.body === false ? null : lastWorld, worlds: wants.body === false ? undefined : lastWorlds });
    // With no face or body model the box "What the camera understands" still has to refresh for the hands.
    else if (onTick) onTick();

    const first = hands[0];
    if (!handsRan) { /* the pointer, pinch and light keep their last values */ }
    else if (first) {
      if (onPinch && first.pinched !== legacyPinch) { legacyPinch = first.pinched; onPinch(legacyPinch); }
      light = smooth(light, lightFromHand(first.lm));
      if (onLight) onLight(Math.round(light));
      if (onYaw) onYaw(yawFromHand(first.lm));
    } else if (legacyPinch) { legacyPinch = false; if (onPinch) onPinch(false); }
    onStatus(hands.length === 2 ? 'both hands found' : hands.length === 1 ? `${first.side} hand found` : 'no hand in view');
    stats.frames++; engineFrames++; fpsCount++; stats.lastFrameAt = performance.now();
    if (PF) PF.add('hands', stats.lastFrameAt - arrived);
    if (stats.lastFrameAt - fpsT0 >= 1000) { stats.fps = Math.round(fpsCount * 1000 / (stats.lastFrameAt - fpsT0)); fpsCount = 0; fpsT0 = stats.lastFrameAt; }
  };

  // 4.19: a model worker's first frame also picks graphics card or processor for every model, which can take several
  // seconds on a slow laptop, so a new worker gets 8 s for it before it counts as stuck (3 s after that).
  let busy = false, busySince = 0, rebuilding = false, engineFrames = 0;
  // 4.18.1: a crashed ("Aborted()") or stuck model worker never answers again, so restarting the camera alone did not
  // help. The worker is replaced while the camera keeps running; a second crash within 5 minutes moves the models to
  // the processor, which is slower but does not depend on the graphics driver.
  const rebuild = async (why: string) => {
    if (rebuilding || !running || engine!.kind !== 'worker') return;
    rebuilding = true; stats.rebuilding = true; const now = performance.now();
    crashes.push(now); while (crashes.length && now - crashes[0]! > 5 * 60e3) crashes.shift();
    if (crashes.length >= 2 && !cpuOnly) { cpuOnly = true; try { localStorage.setItem(CPU_KEY, String(Date.now())); } catch (e) {} }
    onStatus('restarting hand tracking');
    try { engine!.close(); } catch (e) {}
    try {
      const fresh = await workerEngine(engineCfg());
      if (!running) { fresh.close(); return; }
      engine = fresh; engineFrames = 0; stats.delegate = fresh.delegate; stats.rebuilds = (stats.rebuilds || 0) + 1; stats.rebuildWhy = why;
      onStatus('camera on');
    } catch (e) { onError(e, 'worker restart'); }
    finally { busy = false; rebuilding = false; stats.rebuilding = false; stats.lastFrameAt = performance.now(); }
  };
  let lastSendAt = 0;
  const step = (fromAnswer = false) => {
    if (!fromAnswer) countCameraFrame();   // the camera frame rate is counted on camera callbacks only
    if (rebuilding) return;
    if (video.readyState < 2 || video.currentTime === lastTime) return;
    // 4.20 speed limit for weak laptops: frames above the limit are left out (not counted as skipped)
    const cap = getFpsCap(); if (cap > 0 && performance.now() - lastSendAt < 1000 / cap - 5) return;
    // The models take one frame at a time. A camera frame that arrives while they are busy is skipped, never queued,
    // so the pointer always shows the newest picture.
    // a frame normally takes well under 0.2 s; once frames have come back, 3 s with no answer means the worker is stuck
    if (busy) { if (performance.now() - busySince > (engineFrames > 0 ? 3000 : 8000)) { void rebuild('no answer'); return; } stats.skipped++; return; }
    lastTime = video.currentTime; busy = true; busySince = performance.now(); lastSendAt = busySince; frame++;
    const stamp = !fromAnswer && capAt && busySince - capAt < 200 ? capAt : busySince;
    // Face and body share the camera frame with the hands. On a slow laptop they run less often so the
    // hand pointer stays smooth; they are skipped entirely when their tick box is off.
    const wants: Wants = getWants() || {}, slow = stats.load === 'light' || stats.handMs > 22;
    const faceEvery = slow ? 4 : 2, poseEvery = slow ? 6 : 3;
    const canFace = engine!.models.face && wants.face !== false, canPose = engine!.models.body && wants.body !== false;
    // 6 Dec review H3: face and body never run on the same frame as each other (that frame's hands waited for both);
    // a body read that falls on a face frame moves to the next frame.
    if (canPose && frame % poseEvery === 0) poseDue = true;
    let wf = canFace && frame % faceEvery === 0, wp = canPose && poseDue && !wf, wh = true;
    if (wp) poseDue = false;
    // 4.19 gesture school: the character copies the head and the body, so each is read on every 2nd frame
    // (face on even frames, body on odd ones, never both on the same frame, which made one long frame every so often).
    if (wants.focus === 'game') { wf = canFace && frame % 2 === 0; wp = canPose && frame % 2 === 1; }
    // 4.19 dance party: the dancers copy the whole body, so the body model runs on EVERY frame and the face model not
    // at all. The hand model (only needed for the pointer) runs on every 2nd frame, every 3rd on a slow laptop.
    if (wants.focus === 'dance' && canPose) { wp = true; wf = false; wh = frame % (slow ? 3 : 2) === 0; }
    stats.focus = wants.focus || null;
    // The models are sent a smaller picture than the camera gives: less to copy, and the hand points come back
    // as shares of the picture so nothing else changes.
    // 4.40 (Doctor report 17:21, Mali-G78 phone: hand model 70 ms live, 9 hand reads a second): when the model is slow,
    // a smaller picture is sent. The hand model shrinks every picture to 192 or 224 pixels itself, so 320 wide loses
    // nothing it uses, and copying and uploading the picture to the graphics chip costs less.
    const w = stats.load === 'light' || stats.handMs > 40 ? Math.min(trackWidth, 320) : trackWidth;
    stats.trackWidth = w;
    // 4.40: when an answer comes back, the next frame is sent straight away if the camera already has a newer picture,
    // instead of waiting for the next camera frame callback. The models are never idle while a new picture waits.
    engine!.detect(video, !!wf, !!wp, w, wh).then((res) => { if (running) handle(res, stamp); }).catch((e) => { stats.errors++; onError(e, 'camera loop'); })
      .finally(() => { busy = false; if (running && !rebuilding) { try { step(true); } catch (e) { stats.errors++; onError(e, 'camera loop'); } } });
  };
  // The next frame is always booked, even when this one fails. Before, one error stopped gestures for good.
  const useVFC = typeof video.requestVideoFrameCallback === 'function';
  const loop = (_t?: number, meta?: { captureTime?: number }) => {
    if (!running) return;
    capAt = meta && typeof meta.captureTime === 'number' ? meta.captureTime : performance.now();
    try { step(); } catch (e) { stats.errors++; onError(e, 'camera loop'); }
    if (useVFC) video.requestVideoFrameCallback(loop); else requestAnimationFrame(loop);
  };
  loop();
  return {
    models: engine!.models,
    stream,
    stats: () => ({ ...stats, running, video: video.readyState, probing: !!(boost && boost.state().probing) }),
    setLoad(level: string) { stats.load = level === 'light' ? 'light' : 'full'; },
    /** For the tests: makes the model worker behave as if its engine had aborted. */
    simulateCrash() { engine!.crash?.(); },
    /** For the tests: makes the model worker stop answering, as a stuck graphics driver does. */
    simulateHang() { engine!.hang?.(); },
    /** 4.20: Low light boost state (null when the camera has no video track). */
    boost: () => boost ? boost.state() : null,
    stop() {
      running = false;
      engine!.close(); // free GPU memory
      // 4.20: the camera gets its automatic exposure back before it is released (at most 0.5 s wait)
      const release = () => stream.getTracks().forEach(t => t.stop());
      if (boost && boost.state().active) void Promise.race([boost.stop(), new Promise(r => setTimeout(r, 500))]).finally(release);
      else { if (boost) void boost.stop(); release(); }
      if (legacyPinch && onPinch) onPinch(false);
      if (onHands) onHands({ right: null, left: null });
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      onStatus('camera off');
    },
  };
}

// Crashes of the model worker in this page, kept across camera restarts (the Studio Doctor restarts the camera).
const crashes: number[] = [];

// ---- Where the models run ----
// Background worker: the page sends a small copy of each camera frame and gets the points back.
function workerEngine(cfg: EngineConfig): Promise<Engine> {
  return new Promise<Engine>((resolve, reject) => {
    const w = new Worker(new URL(/* @vite-ignore */ './hand-worker.js', import.meta.url));
    let eng: Engine | null = null;
    let nextId = 1; const waiting = new Map<number, { resolve: (r: ModelResult) => void; reject: (e: Error) => void }>();
    const fail = setTimeout(() => { try { w.terminate(); } catch (e) {} reject(new Error('The camera worker did not start in 30 seconds.')); }, 30000);
    w.onerror = (e) => { clearTimeout(fail); try { w.terminate(); } catch (x) {} reject(new Error('camera worker: ' + (e.message || 'could not load'))); };
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'ready') {
        clearTimeout(fail);
        w.onerror = (ev) => { for (const p of waiting.values()) p.reject(new Error('camera worker: ' + (ev.message || 'stopped'))); waiting.clear(); };
        resolve(eng = {
          kind: 'worker', models: m.models, delegate: m.delegate, gpu: m.gpu,
          async detect(video, face, pose, width, hands = true) {
            const h = Math.round(width * (video.videoHeight || 480) / (video.videoWidth || 640));
            const bitmap = await createImageBitmap(video, { resizeWidth: width, resizeHeight: h, resizeQuality: 'low' });
            return new Promise<ModelResult>((res, rej) => { const id = nextId++; waiting.set(id, { resolve: res, reject: rej }); w.postMessage({ type: 'frame', id, bitmap, hands, face, pose, crowd: crowdWanted() }, [bitmap]); });
          },
          close() { try { w.postMessage({ type: 'stop' }); } catch (e) {} setTimeout(() => { try { w.terminate(); } catch (e) {} }, 500); },
          crash() { w.postMessage({ type: 'crash' }); },
          hang() { w.postMessage({ type: 'hang' }); },
        });
      } else if (m.type === 'failed') { clearTimeout(fail); try { w.terminate(); } catch (x) {} reject(new Error('camera worker: ' + m.error)); }
      else if (m.type === 'result') { const p = waiting.get(m.id); if (p) { waiting.delete(m.id); p.resolve(m); } }
      else if (m.type === 'models' && eng) eng.models = m.models;   // H3: face and body arrived after the hands
    };
    w.postMessage({ type: 'init', cfg });
  });
}
// On the page itself (used when a worker is not available).
async function pageEngine(cfg: EngineConfig): Promise<Engine> {
  const { FilesetResolver, HandLandmarker, FaceLandmarker, PoseLandmarker }: VisionLib = await import(cfg.vendorBase + 'vision_bundle.mjs');
  const fileset = await FilesetResolver.forVisionTasks(cfg.vendorBase + 'wasm');
  const options = (delegate: string) => ({ baseOptions: { modelAssetPath: cfg.vendorBase + 'hand_landmarker.task', delegate }, runningMode: 'VIDEO', numHands: cfg.oneHand ? 1 : 2, minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  let hand: VisionTask<HandModelResult>, delegate = 'GPU', lastTs = 0, picked = false, timing: ModelTiming | null = null;
  const ts = () => { const t = performance.now(); lastTs = t > lastTs ? t : lastTs + 0.01; return lastTs; }; // MediaPipe needs timestamps that always go up
  try { hand = await HandLandmarker.createFromOptions(fileset, options('GPU')); } catch (e) { delegate = 'CPU'; hand = await HandLandmarker.createFromOptions(fileset, options('CPU')); }
  const make = async <R>(Task: VisionTaskClass<R>, file: string, extra: object) => {
    const o = (d: string) => ({ baseOptions: { modelAssetPath: cfg.vendorBase + file, delegate: d }, runningMode: 'VIDEO', ...extra });
    try { return await Task.createFromOptions(fileset, o('GPU')); } catch (e) { try { return await Task.createFromOptions(fileset, o('CPU')); } catch (e2) { console.warn(file, e2); return null; } }
  };
  const faceTask = cfg.face ? await make(FaceLandmarker, 'face_landmarker.task', { numFaces: 1, outputFaceBlendshapes: true }) : null;
  const poseTask = cfg.body ? await make(PoseLandmarker, 'pose_landmarker_lite.task', { numPoses: 1 }) : null; poseN = 1;
  let gpu = 'unknown';
  try { const gl = document.createElement('canvas').getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).slice(0, 120); } catch (e) {}
  const pickFaster = async (video: HTMLVideoElement) => {
    picked = true;
    const timeIt = (m: VisionTask<HandModelResult>, n = 5) => { m.detectForVideo(video, ts()); const t0 = performance.now(); for (let i = 0; i < n; i++) m.detectForVideo(video, ts()); return (performance.now() - t0) / n; };
    const t: ModelTiming = { GPU: null, CPU: null };
    try {
      if (delegate !== 'GPU') t.CPU = timeIt(hand);
      else { t.GPU = timeIt(hand); const cpu = await HandLandmarker.createFromOptions(fileset, options('CPU')); t.CPU = timeIt(cpu);
        if (t.CPU < t.GPU * 0.8) { const old = hand; hand = cpu; delegate = 'CPU'; try { old.close(); } catch (e) {} } else { try { cpu.close(); } catch (e) {} } }
    } catch (e) {}
    timing = { GPU: t.GPU && +t.GPU.toFixed(1), CPU: t.CPU && +t.CPU.toFixed(1) };
  };
  return {
    kind: 'page', models: { hands: true, face: !!faceTask, body: !!poseTask }, delegate, gpu,
    async detect(video, face, pose, _width, hands = true) {
      if (!picked) await pickFaster(video);
      const out = {} as ModelResult;
      if (hands) {
        const t0 = performance.now(), r = hand.detectForVideo(video, ts());
        out.ms = performance.now() - t0;
        const hd = r.handedness || r.handednesses || [];
        out.hands = (r.landmarks || []).map((lm, i) => ({ lm, world: (r.worldLandmarks || [])[i] || null, label: hd[i] && hd[i][0] ? hd[i][0].categoryName : 'Left', score: hd[i] && hd[i][0] ? hd[i][0].score : 0.5 }));
      }
      if (face && faceTask) { const f = faceTask.detectForVideo(video, ts()); out.face = f.faceLandmarks && f.faceLandmarks[0] ? { landmarks: f.faceLandmarks[0], blendshapes: (f.faceBlendshapes && f.faceBlendshapes[0] && f.faceBlendshapes[0].categories) || [] } : null; }
      if (pose && poseTask) {
        const want = crowdWanted();
        if (want !== poseN && poseTask.setOptions) { await poseTask.setOptions({ numPoses: want }); poseN = want; }
        const p = poseTask.detectForVideo(video, ts()); out.pose = p.landmarks && p.landmarks[0] ? p.landmarks[0] : null; out.poseWorld = (p.worldLandmarks && p.worldLandmarks[0]) || null; if (poseN > 1) { out.poses = p.landmarks || []; out.posesWorld = p.worldLandmarks || []; }
      }
      out.delegate = delegate; out.timing = timing;
      return out;
    },
    close() { for (const t of [hand, faceTask, poseTask]) { try { t && t.close && t.close(); } catch (e) {} } },
  };
}
