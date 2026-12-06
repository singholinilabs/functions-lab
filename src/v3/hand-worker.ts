// Runs the camera models (hands, and face and body when switched on) away from the page, so the page never
// freezes while a frame is being read. This is a classic worker: MediaPipe 1.2.3 loads its engine with
// importScripts, which module workers do not allow.
// Everything is inside one function so these names cannot clash with the engine's own (it is loaded into the same scope).
(() => {
type Lm = import('./types').Point[];
interface Category { categoryName: string; score: number }
interface HandResult { landmarks?: Lm[]; worldLandmarks?: Lm[]; handedness?: Category[][]; handednesses?: Category[][] }
interface FaceResult { faceLandmarks?: Lm[]; faceBlendshapes?: { categories?: Category[] }[] }
interface PoseResult { landmarks?: Lm[]; worldLandmarks?: Lm[] }
/** One loaded camera model. */
interface Task<R> { detectForVideo(image: ImageBitmap, timeMs: number): R; close(): void; setOptions?(options: object): Promise<void> }
interface TaskClass<R> { createFromOptions(fileset: unknown, options: object): Promise<Task<R>> }
/** The parts of MediaPipe tasks-vision that the studio uses (loaded by vision_worker.js as self.FMVision). */
interface Vision { FilesetResolver: { forVisionTasks(path: string): Promise<unknown> }; HandLandmarker: TaskClass<HandResult>; FaceLandmarker: TaskClass<FaceResult>; PoseLandmarker: TaskClass<PoseResult> }
interface Config { vendorBase: string; oneHand?: boolean; face?: boolean; body?: boolean; cpu?: boolean }
type Timing = { GPU: number | null; CPU: number | null };
interface FrameMsg { type: 'frame'; id: number; bitmap: ImageBitmap; hands?: boolean; face?: boolean; pose?: boolean; crowd?: number }
let poseN = 1;   // how many bodies the body model looks for (the dance party asks for more than one)
type WorkerMsg = { type: 'init'; cfg: Config } | FrameMsg | { type: 'stop' } | { type: 'crash' } | { type: 'hang' };
interface Out { type: 'result'; id: number; ms?: number; hands?: { lm: Lm; world: Lm | null; label: string; score: number }[]; face?: { landmarks: Lm; blendshapes: Category[] } | null; pose?: Lm | null; poses?: Lm[]; poseWorld?: Lm | null; posesWorld?: Lm[]; delegate?: string; timing?: Timing | null; error?: string; dead?: boolean }
let dead: string | null = null, hang = false;
let V: Vision | null = null, fileset: unknown = null, hand: Task<HandResult> | null = null, face: Task<FaceResult> | null = null, pose: Task<PoseResult> | null = null, delegate = 'GPU', lastTs = 0, timing: Timing | null = null, picked = false, cfg: Config | null = null;
const ts = () => { const t = performance.now(); lastTs = t > lastTs ? t : lastTs + 0.01; return lastTs; };

// The engine prints harmless start-up lines ("INFO: Created TensorFlow Lite XNNPACK delegate") as errors. They are dropped.
const realError = console.error.bind(console); console.error = (...a: unknown[]) => { if (!/^(INFO|W\d{4}|I\d{4})/.test(String(a[0]))) realError(...a); };
// MediaPipe's built-in usage logging is answered here and never sent (the studio stays on this computer).
const realFetch = self.fetch.bind(self), TELEMETRY = /^https:\/\/odml\.pa\.googleapis\.com\//;
self.fetch = (u, o) => TELEMETRY.test(String((u && (u as Request).url) || u)) ? Promise.resolve(new Response(null, { status: 204 })) : realFetch(u, o);

const handOptions = (d: string) => ({
  baseOptions: { modelAssetPath: cfg!.vendorBase + 'hand_landmarker.task', delegate: d },
  runningMode: 'VIDEO', numHands: cfg!.oneHand ? 1 : 2,
  minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
});
async function make<R>(Task: TaskClass<R>, file: string, extra: object, only?: string) {
  const o = (d: string) => ({ baseOptions: { modelAssetPath: cfg!.vendorBase + file, delegate: d }, runningMode: 'VIDEO', ...extra });
  if (cfg!.cpu || only === 'CPU') { try { return await Task.createFromOptions(fileset, o('CPU')); } catch (e) { return null; } }
  try { return await Task.createFromOptions(fileset, o('GPU')); } catch (e) { try { return await Task.createFromOptions(fileset, o('CPU')); } catch (e2) { return null; } }
}
async function init(c: Config) {
  cfg = c;
  importScripts(cfg.vendorBase + 'vision_worker.js');
  V = (self as unknown as { FMVision: Vision }).FMVision;
  fileset = await V.FilesetResolver.forVisionTasks(cfg.vendorBase + 'wasm');
  if (cfg.cpu) { delegate = 'CPU'; picked = true; hand = await V.HandLandmarker.createFromOptions(fileset, handOptions('CPU')); }
  else try { hand = await V.HandLandmarker.createFromOptions(fileset, handOptions('GPU')); }
  catch (e) { delegate = 'CPU'; hand = await V.HandLandmarker.createFromOptions(fileset, handOptions('CPU')); }
  let gpu = 'unknown';
  try { const gl = new OffscreenCanvas(1, 1).getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); if (ext) gpu = String(gl!.getParameter(ext.UNMASKED_RENDERER_WEBGL)).slice(0, 120); } catch (e) {}
  // 6 Dec review H3: the hands are ready as soon as the hand model is. Face and body load afterwards, while hands already run,
  // and the page is told when they arrive (before, the first start waited for all three models, about 32 MB).
  postMessage({ type: 'ready', models: { hands: true, face: false, body: false }, delegate, gpu });
  if (cfg.face || cfg.body) {
    const only = delegate === 'CPU' ? 'CPU' : undefined;
    if (cfg.face) face = await make(V.FaceLandmarker, 'face_landmarker.task', { numFaces: 1, outputFaceBlendshapes: true }, only);
    if (cfg.body) pose = await make(V.PoseLandmarker, 'pose_landmarker_lite.task', { numPoses: 1 }, only);
    warmUp();
    postMessage({ type: 'models', models: { hands: true, face: !!face, body: !!pose } });
  }
}
// 4.19: the first time a model runs on the graphics card it builds its shaders, which can take several seconds on a
// laptop chip. That used to happen in the middle of the dance party (the body model's first frame), the camera froze and
// the page replaced the worker. Each model now runs once on a blank picture while the studio is still starting.
function warmUp() {
  try {
    const c = new OffscreenCanvas(256, 192), g = c.getContext('2d'); if (g) { g.fillStyle = '#777'; g.fillRect(0, 0, 256, 192); }
    const b = c.transferToImageBitmap();
    for (const t of [face, pose] as (Task<unknown> | null)[]) { try { t && t.detectForVideo(b, ts()); } catch (e) {} }
    try { b.close(); } catch (e) {}
  } catch (e) {}
}
// Graphics card or processor: whichever reads a real camera frame faster on this laptop stays.
async function pickFaster(bitmap: ImageBitmap) {
  picked = true;
  const timeIt = (m: Task<HandResult>, n = 4) => { m.detectForVideo(bitmap, ts()); const t0 = performance.now(); for (let i = 0; i < n; i++) m.detectForVideo(bitmap, ts()); return (performance.now() - t0) / n; };
  const t: Timing = { GPU: null, CPU: null };
  try {
    if (delegate !== 'GPU') t.CPU = timeIt(hand!);
    else {
      t.GPU = timeIt(hand!);
      const cpu = await V!.HandLandmarker.createFromOptions(fileset, handOptions('CPU'));
      t.CPU = timeIt(cpu);
      if (t.CPU < t.GPU * 0.8) {
        const old = hand!; hand = cpu; delegate = 'CPU'; try { old.close(); } catch (e) {}
        // 4.19: a graphics chip that is slower than the processor for hands is slower for the face and body too, so they move as well
        if (face) { const f = await make(V!.FaceLandmarker, 'face_landmarker.task', { numFaces: 1, outputFaceBlendshapes: true }, 'CPU'); if (f) { try { face.close(); } catch (e) {} face = f; } }
        if (pose) { const p = await make(V!.PoseLandmarker, 'pose_landmarker_lite.task', { numPoses: poseN }, 'CPU'); if (p) { try { pose.close(); } catch (e) {} pose = p; } }
        warmUp();
      } else { try { cpu.close(); } catch (e) {} }
    }
  } catch (e) {}
  timing = { GPU: t.GPU && +t.GPU.toFixed(1), CPU: t.CPU && +t.CPU.toFixed(1) };
}
async function onFrame(m: FrameMsg) {
  const bitmap = m.bitmap, out: Out = { type: 'result', id: m.id };
  // 4.18.1: after the engine aborts it must not be called again; every frame says so and the page replaces this worker
  if (hang) { try { bitmap.close(); } catch (e) {} return; }   // test only: a stuck engine that never answers
  if (dead) { try { bitmap.close(); } catch (e) {} out.error = 'models stopped: ' + dead; out.dead = true; postMessage(out); return; }
  try {
    if (!picked) await pickFaster(bitmap);
    // 4.19: the dance party skips the hand model on some frames so the body model can run on every frame
    if (m.hands !== false) {
      const t0 = performance.now();
      const r = hand!.detectForVideo(bitmap, ts());
      out.ms = performance.now() - t0;
      const hd = r.handedness || r.handednesses || [];
      out.hands = (r.landmarks || []).map((lm, i) => ({ lm, world: (r.worldLandmarks || [])[i] || null, label: hd[i] && hd[i][0] ? hd[i][0].categoryName : 'Left', score: hd[i] && hd[i][0] ? hd[i][0].score : 0.5 }));
    }
    if (m.face && face) { const f = face.detectForVideo(bitmap, ts()); out.face = f.faceLandmarks && f.faceLandmarks[0] ? { landmarks: f.faceLandmarks[0], blendshapes: ((f.faceBlendshapes && f.faceBlendshapes[0] && f.faceBlendshapes[0].categories) || []).map(c => ({ categoryName: c.categoryName, score: c.score })) } : null; }
    if (m.pose && pose) {
      const want = Math.max(1, Math.min(6, Math.round(m.crowd || 1)));
      if (want !== poseN && pose.setOptions) { await pose.setOptions({ numPoses: want }); poseN = want; }
      const p = pose.detectForVideo(bitmap, ts()); out.pose = p.landmarks && p.landmarks[0] ? p.landmarks[0] : null; out.poseWorld = (p.worldLandmarks && p.worldLandmarks[0]) || null; if (poseN > 1) { out.poses = p.landmarks || []; out.posesWorld = p.worldLandmarks || []; }
    }
    out.delegate = delegate; out.timing = timing;
  } catch (e) { out.error = String((e && (e as Error).message) || e); if (/Aborted|RuntimeError|out of memory|unreachable/i.test(out.error)) { dead = out.error.slice(0, 80); out.dead = true; } }
  try { bitmap.close(); } catch (e) {}
  postMessage(out);
}
self.onmessage = (e: MessageEvent<WorkerMsg>) => {
  const m = e.data;
  if (m.type === 'init') init(m.cfg).catch(err => postMessage({ type: 'failed', error: String((err && err.message) || err) }));
  else if (m.type === 'frame') onFrame(m);
  else if (m.type === 'crash') dead = 'Aborted() (test)';
  else if (m.type === 'hang') hang = true;
  else if (m.type === 'stop') { for (const t of [hand, face, pose]) { try { t && t.close(); } catch (e) {} } self.close(); }
};
})();
// This file has no import or export on purpose: either would turn the built file into a module, which a classic worker cannot load.
declare function importScripts(...urls: string[]): void;
