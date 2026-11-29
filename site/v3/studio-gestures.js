// Camera hand tracking for the studio: up to two hands. Needs the page served over http (see start-studio.ps1).
import { lightFromHand, smooth, yawFromHand } from './gesture-logic.js';
import { HandTracks, HandState, anchorOf, DEFAULT_PROFILE } from './hand-tracking.js';

const COLORS = { right: '#3DDC84', left: '#5AA9E6' };
const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

// onHands({ right, left }) is called every frame. Each hand is null or
//   { side, lm, pinched, fist, pointer: {x,y} in 0..1 of the screen, palm: {x,y} mirrored 0..1 }.
// onPinch / onLight / onYaw are the older one-hand controls, driven by whichever hand is seen first.
// onBody({ face: {landmarks, blendshapes} | null, pose: landmarks | null }) is called when the optional
// face and body models (vendor/face_landmarker.task, vendor/pose_landmarker_lite.task) are present.
// onError(error, where) reports a problem without stopping the camera loop. getWants() says which optional
// models are switched on, so face and body are not run when their tick box is off.
export async function startGestures({ video, canvas, onHands, onBody, onPinch, onLight, onYaw, onStatus, onTick = null, onError = (e) => console.error(e), getWants = () => ({ face: true, body: true }), getSwap = () => false, oneHand = false, getProfile = () => DEFAULT_PROFILE, vendorBase = './vendor/' }) {
  // MediaPipe 1.2.3 has built-in usage logging that posts to Google every 60 s and when a model closes.
  // The studio promises to stay on this computer, so those calls are answered here and never sent.
  if (!window.__fmsNoTelemetry) {
    const realFetch = window.fetch.bind(window), TELEMETRY = /^https:\/\/odml\.pa\.googleapis\.com\//;
    window.fetch = (u, o) => TELEMETRY.test(String((u && u.url) || u)) ? Promise.resolve(new Response(null, { status: 204 })) : realFetch(u, o);
    window.__fmsNoTelemetry = true;
  }
  onStatus('loading the hand model');
  const { FilesetResolver, HandLandmarker, FaceLandmarker, PoseLandmarker } = await import(vendorBase + 'vision_bundle.mjs');
  const fileset = await FilesetResolver.forVisionTasks(vendorBase + 'wasm');
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: vendorBase + 'hand_landmarker.task', delegate },
    runningMode: 'VIDEO',
    // One-hand mode asks the model for one hand only. With two, the slow "find a hand" step runs on every frame
    // while only one hand is in view, which is most of the time.
    numHands: oneHand ? 1 : 2,
    // Finding a new hand is a little stricter than the default (0.5) so background shapes are not taken
    // for hands; keeping a hand once found uses the default, so a hand in a dim classroom does not flicker.
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  // Which is faster on THIS laptop, the graphics card or the processor? It differs a lot between machines, so
  // both are timed on a real camera frame once the camera is running (see pickFaster below) and the faster one stays.
  let landmarker, delegate = 'GPU';
  try { landmarker = await HandLandmarker.createFromOptions(fileset, options('GPU')); }
  catch (e) { delegate = 'CPU'; landmarker = await HandLandmarker.createFromOptions(fileset, options('CPU')); }
  const timing = { GPU: null, CPU: null };
  // Name of the graphics card as the browser sees it. "SwiftShader" or "Basic Render" means Chrome is drawing
  // without the graphics card, which makes everything slow.
  let gpuName = 'unknown';
  try { const gl = document.createElement('canvas').getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); if (ext) gpuName = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)).slice(0, 120); } catch (e) {}

  // Optional models. Each is used only if its file exists (get-models.ps1 downloads them).
  // vendor/models.json lists which optional models are installed (get-models.ps1 updates it).
  let have = {};
  try { const r = await fetch(vendorBase + 'models.json', { cache: 'no-store' }); if (r.ok) have = await r.json(); } catch (e) {}
  const exists = async (f) => !!have[f];
  const make = async (Task, file, extra) => {
    if (!onBody || !(await exists(file))) return null;
    const o = (delegate) => ({ baseOptions: { modelAssetPath: vendorBase + file, delegate }, runningMode: 'VIDEO', ...extra });
    try { return await Task.createFromOptions(fileset, o('GPU')); } catch (e) { try { return await Task.createFromOptions(fileset, o('CPU')); } catch (e2) { console.warn(file, e2); return null; } }
  };
  onStatus('loading face and body models');
  const faceTask = await make(FaceLandmarker, 'face_landmarker.task', { numFaces: 1, outputFaceBlendshapes: true });
  const poseTask = await make(PoseLandmarker, 'pose_landmarker_lite.task', { numPoses: 1 });
  let frame = 0, lastFace = null, lastPose = null;

  onStatus('starting the camera');
  const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, audio: false });
  video.srcObject = stream;
  await video.play();
  const ctx = canvas.getContext('2d');
  canvas.width = 640; canvas.height = 480;

  const tracks = new HandTracks({ swap: getSwap }), states = new Map();
  let legacyPinch = false, light = null, lastTime = -1, running = true;
  // Health numbers for the Studio Doctor. load: 'full' or 'light' (face and body run less often).
  const stats = { oneHand, delegate, timing: null, gpu: gpuName, frames: 0, fps: 0, handMs: 0, lastFrameAt: performance.now(), errors: 0, load: 'full', camera: 'live' };
  let fpsCount = 0, fpsT0 = performance.now(), lastTs = 0;
  stream.getVideoTracks().forEach(t => t.addEventListener('ended', () => { stats.camera = 'ended'; onStatus('camera stopped'); onError(new Error('The camera stopped (unplugged, or used by another app).'), 'camera'); }));
  const ts = () => { const t = performance.now(); lastTs = t > lastTs ? t : lastTs + 0.01; return lastTs; }; // MediaPipe needs timestamps that always go up

  const draw = (hands) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const h of hands) {
      ctx.strokeStyle = ctx.fillStyle = h.pinched ? '#FF4A4F' : h.fist ? '#FFB020' : COLORS[h.side];
      ctx.lineWidth = 3;
      for (const [a, b] of BONES) { ctx.beginPath(); ctx.moveTo(h.lm[a].x * 640, h.lm[a].y * 480); ctx.lineTo(h.lm[b].x * 640, h.lm[b].y * 480); ctx.stroke(); }
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(h.side === 'right' ? 'R' : 'L', h.lm[0].x * 640 - 8, h.lm[0].y * 480 + 26);
    }
  };

  const timeIt = (lmk, n = 5) => { lmk.detectForVideo(video, ts()); const t0 = performance.now(); for (let i = 0; i < n; i++) lmk.detectForVideo(video, ts()); return (performance.now() - t0) / n; };
  let picked = false;
  async function pickFaster() {
    picked = true;
    try {
      if (delegate !== 'GPU') { timing.CPU = timeIt(landmarker); return; }
      timing.GPU = timeIt(landmarker);
      const cpu = await HandLandmarker.createFromOptions(fileset, options('CPU'));
      timing.CPU = timeIt(cpu);
      if (timing.CPU < timing.GPU * 0.8) { const old = landmarker; landmarker = cpu; delegate = 'CPU'; try { old.close(); } catch (e) {} }
      else { try { cpu.close(); } catch (e) {} }
    } catch (e) { onError(e, 'speed check'); }
    stats.delegate = delegate; stats.timing = { GPU: timing.GPU && +timing.GPU.toFixed(1), CPU: timing.CPU && +timing.CPU.toFixed(1) };
  }
  const step = () => {
    if (!picked && video.readyState >= 2) { pickFaster(); return; }
    if (video.readyState >= 2 && video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      const t0 = performance.now();
      const res = landmarker.detectForVideo(video, ts());
      stats.handMs = stats.handMs * 0.9 + (performance.now() - t0) * 0.1;
      const now = performance.now(), seen = { right: null, left: null };
      const dets = (res.landmarks || []).map((lm, i) => {
        const h = (res.handedness || res.handednesses || [])[i]?.[0];
        return { lm, world: (res.worldLandmarks || [])[i] || null, label: h ? h.categoryName : 'Left', score: h ? h.score : 0.5 };
      });
      for (const t of tracks.update(dets, now)) {
        if (!states.has(t.id)) states.set(t.id, new HandState(getProfile() || DEFAULT_PROFILE));
        const st = states.get(t.id); st.profile = getProfile() || DEFAULT_PROFILE;
        const side = oneHand ? 'right' : t.side; // one-hand mode: whichever hand you show is the pointer hand
        if (oneHand && seen.right) continue;
        seen[side] = { side, id: t.id, lm: t.lm, anchor: anchorOf(t.lm), ...st.update(t.lm, now, t.world) };
      }
      for (const id of [...states.keys()]) if (!tracks.tracks.some(t => t.id === id)) states.delete(id);
      const hands = [seen.right, seen.left].filter(Boolean);
      draw(hands);
      if (onHands) onHands(seen);
      frame++;
      // Face and body share the camera frame with the hands. On a slow laptop they run less often so the
      // hand pointer stays smooth; they are skipped entirely when their tick box is off.
      const wants = getWants() || {}, slow = stats.load === 'light' || stats.handMs > 22;
      const faceEvery = slow ? 6 : 2, poseEvery = slow ? 9 : 3;
      if (wants.face === false) lastFace = null;
      if (wants.body === false) lastPose = null;
      if (faceTask && wants.face !== false && frame % faceEvery === 0) { const r = faceTask.detectForVideo(video, ts()); lastFace = r.faceLandmarks && r.faceLandmarks[0] ? { landmarks: r.faceLandmarks[0], blendshapes: (r.faceBlendshapes && r.faceBlendshapes[0] && r.faceBlendshapes[0].categories) || [] } : null; }
      if (poseTask && wants.body !== false && frame % poseEvery === 0) { const r = poseTask.detectForVideo(video, ts()); lastPose = r.landmarks && r.landmarks[0] ? r.landmarks[0] : null; }
      if (onBody && (faceTask || poseTask)) onBody({ face: lastFace, pose: lastPose });
      // With no face or body model the box "What the camera understands" still has to refresh for the hands.
      else if (onTick) onTick();

      const first = hands[0];
      if (first) {
        if (onPinch && first.pinched !== legacyPinch) { legacyPinch = first.pinched; onPinch(legacyPinch); }
        light = smooth(light, lightFromHand(first.lm));
        if (onLight) onLight(Math.round(light));
        if (onYaw) onYaw(yawFromHand(first.lm));
      } else if (legacyPinch) { legacyPinch = false; if (onPinch) onPinch(false); }
      onStatus(hands.length === 2 ? 'both hands found' : hands.length === 1 ? `${first.side} hand found` : 'no hand in view');
      stats.frames++; fpsCount++; stats.lastFrameAt = performance.now();
      if (stats.lastFrameAt - fpsT0 >= 1000) { stats.fps = Math.round(fpsCount * 1000 / (stats.lastFrameAt - fpsT0)); fpsCount = 0; fpsT0 = stats.lastFrameAt; }
    }
  };
  // The next frame is always booked, even when this one fails. Before, one error stopped gestures for good.
  const useVFC = typeof video.requestVideoFrameCallback === 'function';
  const loop = () => {
    if (!running) return;
    try { step(); } catch (e) { stats.errors++; onError(e, 'camera loop'); }
    if (useVFC) video.requestVideoFrameCallback(loop); else requestAnimationFrame(loop);
  };
  loop();
  return {
    models: { hands: true, face: !!faceTask, body: !!poseTask },
    stream,
    stats: () => ({ ...stats, running, video: video.readyState }),
    setLoad(level) { stats.load = level === 'light' ? 'light' : 'full'; },
    stop() {
      running = false;
      for (const t of [landmarker, faceTask, poseTask]) { try { t && t.close && t.close(); } catch (e) {} } // free GPU memory
      stream.getTracks().forEach(t => t.stop());
      if (legacyPinch && onPinch) onPinch(false);
      if (onHands) onHands({ right: null, left: null });
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      onStatus('camera off');
    },
  };
}
