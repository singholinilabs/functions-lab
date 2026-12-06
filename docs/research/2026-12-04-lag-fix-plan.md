# Lag-fix plan for Function Machines Studio (4 Dec 2026)

Status at the time: plan only. Builds on docs/research/2026-11-30-studio-speed-research.md. Results are in docs/research/2026-12-04-lag-measurements.md and the CHANGELOG.

## The process (a loop, one change at a time)
1. Measure first, on real devices (laptop, phone, one school laptop or Chromebook).
2. Change ONE thing, behind a switch so it can be turned off.
3. Measure again with the same test. Keep the change only if the number improves.
4. Record before and after. Never stack several changes between measurements.

## Step 0: measure where the delay really is
Lag has four parts: camera (frames per second the camera really gives), tracking (ms MediaPipe takes per frame), our code (smoothing, gestures, snapping) and drawing (ms to paint the character and 3D).
Method: requestVideoFrameCallback matches the video frame rate and, for camera streams, gives captureTime, the moment the camera captured the frame. Capture time to paint time is the true end-to-end delay. Shown on the ?test=1 page.

## Step 1: free fixes
- Lighting: a dark room can make a webcam throttle its frame rate (auto exposure priority). Test the same hand in bright light first.
- Ask the camera for 640x480 at 30 fps, not HD.

## Step 2: frame pacing
- MediaPipe web VIDEO mode processes every frame in order. If tracking is slower than the camera, frames queue and the picture falls behind.
- Fix: run tracking only when a NEW camera frame exists AND the last tracking call has finished. The newest frame always wins; old ones are dropped.

## Step 3: what we feed MediaPipe
- On some devices tracking on a canvas copy is faster than on the video element (one anecdote). Test both and keep the faster.

## Step 4: smoothing without lag (One Euro filter)
- Strong smoothing when the hand is slow, little when fast. MediaPipe's own landmark smoothing uses this filter.
- Steadiness (mincutoff) and Sensitivity sliders. Tuning: beta 0, set mincutoff on slow movement, then raise beta until fast movement stops lagging.

## Step 5: lighter drawing
- Cap pixel ratio (1.5 on phones), no antialias on phones, draw only when the pose changed, pause when the tab is hidden.
- Later: OffscreenCanvas plus a worker for Three.js.

## Step 6: GPU option (test, do not assume)
- GPU is opt-in. Some MediaPipe issues report no CPU versus GPU gain on pose. Add a Performance mode toggle and measure.

## Step 7: prediction (optional, last)
- Predict at most one frame ahead; sudden movement cannot be predicted.

## What we would not do
- Server-side tracking: adds a network round trip per frame and breaks the privacy promise (camera frames never leave the device).
- Swap MediaPipe for another runtime now. Revisit only if Step 0 shows MediaPipe itself is the bottleneck.

## Where others discussed this (read, not copied)
- Google MediaPipe GitHub issues (hand landmarker, JavaScript, performance).
- Three.js forum: "Can ThreeJS + Mediapipe be any FASTER?"
- OpenCV forum: "Low FPS with Mediapipe".
- web.dev articles on requestVideoFrameCallback and OffscreenCanvas.

© 2026 Parminder Singh. All rights reserved.
