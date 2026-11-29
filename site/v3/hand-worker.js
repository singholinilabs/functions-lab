// Runs the camera models (hands, and face and body when switched on) away from the page, so the page never
// freezes while a frame is being read. This is a classic worker: MediaPipe 1.2.3 loads its engine with
// importScripts, which module workers do not allow.
// Everything is inside one function so these names cannot clash with the engine's own (it is loaded into the same scope).
(() => {
let V = null, fileset = null, hand = null, face = null, pose = null, delegate = 'GPU', lastTs = 0, timing = null, picked = false, cfg = null;
const ts = () => { const t = performance.now(); lastTs = t > lastTs ? t : lastTs + 0.01; return lastTs; };

// The engine prints harmless start-up lines ("INFO: Created TensorFlow Lite XNNPACK delegate") as errors. They are dropped.
const realError = console.error.bind(console); console.error = (...a) => { if (!/^(INFO|W\d{4}|I\d{4})/.test(String(a[0]))) realError(...a); };
// MediaPipe's built-in usage logging is answered here and never sent (the studio stays on this computer).
const realFetch = self.fetch.bind(self), TELEMETRY = /^https:\/\/odml\.pa\.googleapis\.com\//;
self.fetch = (u, o) => TELEMETRY.test(String((u && u.url) || u)) ? Promise.resolve(new Response(null, { status: 204 })) : realFetch(u, o);

const handOptions = (d) => ({
  baseOptions: { modelAssetPath: cfg.vendorBase + 'hand_landmarker.task', delegate: d },
  runningMode: 'VIDEO', numHands: cfg.oneHand ? 1 : 2,
  minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
});
async function make(Task, file, extra) {
  const o = (d) => ({ baseOptions: { modelAssetPath: cfg.vendorBase + file, delegate: d }, runningMode: 'VIDEO', ...extra });
  try { return await Task.createFromOptions(fileset, o('GPU')); } catch (e) { try { return await Task.createFromOptions(fileset, o('CPU')); } catch (e2) { return null; } }
}
async function init(c) {
  cfg = c;
  importScripts(cfg.vendorBase + 'vision_worker.js');
  V = self.FMVision;
  fileset = await V.FilesetResolver.forVisionTasks(cfg.vendorBase + 'wasm');
  try { hand = await V.HandLandmarker.createFromOptions(fileset, handOptions('GPU')); }
  catch (e) { delegate = 'CPU'; hand = await V.HandLandmarker.createFromOptions(fileset, handOptions('CPU')); }
  if (cfg.face) face = await make(V.FaceLandmarker, 'face_landmarker.task', { numFaces: 1, outputFaceBlendshapes: true });
  if (cfg.body) pose = await make(V.PoseLandmarker, 'pose_landmarker_lite.task', { numPoses: 1 });
  let gpu = 'unknown';
  try { const gl = new OffscreenCanvas(1, 1).getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); if (ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).slice(0, 120); } catch (e) {}
  postMessage({ type: 'ready', models: { hands: true, face: !!face, body: !!pose }, delegate, gpu });
}
// Graphics card or processor: whichever reads a real camera frame faster on this laptop stays.
async function pickFaster(bitmap) {
  picked = true;
  const timeIt = (m, n = 4) => { m.detectForVideo(bitmap, ts()); const t0 = performance.now(); for (let i = 0; i < n; i++) m.detectForVideo(bitmap, ts()); return (performance.now() - t0) / n; };
  const t = { GPU: null, CPU: null };
  try {
    if (delegate !== 'GPU') t.CPU = timeIt(hand);
    else {
      t.GPU = timeIt(hand);
      const cpu = await V.HandLandmarker.createFromOptions(fileset, handOptions('CPU'));
      t.CPU = timeIt(cpu);
      if (t.CPU < t.GPU * 0.8) { const old = hand; hand = cpu; delegate = 'CPU'; try { old.close(); } catch (e) {} } else { try { cpu.close(); } catch (e) {} }
    }
  } catch (e) {}
  timing = { GPU: t.GPU && +t.GPU.toFixed(1), CPU: t.CPU && +t.CPU.toFixed(1) };
}
async function onFrame(m) {
  const bitmap = m.bitmap, out = { type: 'result', id: m.id };
  try {
    if (!picked) await pickFaster(bitmap);
    const t0 = performance.now();
    const r = hand.detectForVideo(bitmap, ts());
    out.ms = performance.now() - t0;
    const hd = r.handedness || r.handednesses || [];
    out.hands = (r.landmarks || []).map((lm, i) => ({ lm, world: (r.worldLandmarks || [])[i] || null, label: hd[i] && hd[i][0] ? hd[i][0].categoryName : 'Left', score: hd[i] && hd[i][0] ? hd[i][0].score : 0.5 }));
    if (m.face && face) { const f = face.detectForVideo(bitmap, ts()); out.face = f.faceLandmarks && f.faceLandmarks[0] ? { landmarks: f.faceLandmarks[0], blendshapes: ((f.faceBlendshapes && f.faceBlendshapes[0] && f.faceBlendshapes[0].categories) || []).map(c => ({ categoryName: c.categoryName, score: c.score })) } : null; }
    if (m.pose && pose) { const p = pose.detectForVideo(bitmap, ts()); out.pose = p.landmarks && p.landmarks[0] ? p.landmarks[0] : null; }
    out.delegate = delegate; out.timing = timing;
  } catch (e) { out.error = String((e && e.message) || e); }
  try { bitmap.close(); } catch (e) {}
  postMessage(out);
}
self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'init') init(m.cfg).catch(err => postMessage({ type: 'failed', error: String((err && err.message) || err) }));
  else if (m.type === 'frame') onFrame(m);
  else if (m.type === 'stop') { for (const t of [hand, face, pose]) { try { t && t.close(); } catch (e) {} } self.close(); }
};
})();
