# Studio speed, sensitivity and lag: research notes (30 Nov 2026)

Status at the time: research only. Most of this has since been built (see CHANGELOG 4.19 onwards and docs/research/2026-12-04-lag-measurements.md).

## What was checked on the web (30 Nov)
- One Euro filter (Casiez et al., CHI 2012): low-pass filter whose cutoff rises with speed. Slow movement = strong smoothing (steady cursor), fast movement = little smoothing (low lag). Two settings: mincutoff (lower = less jitter, more lag when slow) and beta (higher = less lag when fast). Official tuning: set beta 0, tune mincutoff on slow movement, then raise beta until fast movement stops lagging. Known downside: it also removes small intentional movement.
- Workbox precaching (Chrome docs): caches listed files at service-worker install; each file has a revision, so only changed files re-download; the new worker takes over after activate. Works with a hand-written service worker or a generated one.
- MediaPipe tasks-vision on the web: GPU is opt-in with baseOptions.delegate "GPU"; CPU is the default everywhere. Live camera loops use VIDEO mode with requestAnimationFrame and only run detection when the video frame changed.
- Code splitting: dynamic import() loads a module only when needed; bundlers (Vite, Rollup, esbuild, webpack) automate it.
- Three.js on phones: cap renderer pixel ratio (2 is the common ceiling, 1.5 often used on phones); turn off antialias on phones; render only when something changed (on-demand rendering) to save battery.

## Not verified at the time
- Exact load-time gains (measure first: Lighthouse and the Performance panel, laptop and phone).
- Whether the GPU delegate helps on an Intel HD 620 laptop (a MediaPipe issue report says GPU gave no gain for some pose setups).

## Plan, in order
1. Measure: page weight, time to first paint, time to interactive, camera frame time, character frame time, on laptop and phone.
2. Load less at start: load the Three.js workbench, Vosk, spice, avr8js and the face and pose models only when the page or feature is opened. Add precaching with revisions so repeat visits are fast.
3. Sensitivity: a Sensitivity slider (cursor speed, gain) and a Steadiness slider (One Euro mincutoff), saved per device; calmer default on phones. Review the snap radius of the green holes.
4. Character lag: cap pixel ratio, disable antialias on phones, render only when the pose changed, lower the drawing rate to match tracking, throttle tracking when the tab is hidden.
5. Re-measure and report before and after.

## Library shortlist
- One Euro filter: a 30-line own copy.
- Hand-written service worker: caching.
- Vite: automatic splitting (since adopted).
- Web Workers and OffscreenCanvas: move drawing and tracking off the main thread (hand worker already exists).
- Licence rule: only MIT, BSD, ISC, Apache-2.0 and CC0 code may be copied; each is recorded in site/v3/THIRD-PARTY.md.

© 2026 Parminder Singh. All rights reserved.
