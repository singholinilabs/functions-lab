# Lag measurements log (real devices, 4 Dec 2026)

Companion to docs/research/2026-12-04-lag-fix-plan.md. One row per real-device reading. No change is kept unless a before and after row shows it helped.

| Date and time (NZ) | Device | Light | Source | Camera fps | Hand model | Hands read / s | Page fps | Notes |
|---|---|---|---|---|---|---|---|---|
| 4 Dec 21:17 | Laptop, Intel HD 620, Chrome | Evening room | Studio Doctor | 9 | 63 ms | not given | not given | Doctor turned face and body down |
| 4 Dec 21:25 | Same | Same | Studio Doctor | 12 | 40.4 ms GPU (timed GPU 48.3, CPU 128.4) | 12 | 60, 5 long tasks | Body 0 per second (not in dance mode) |
| 4 Dec 21:26 | Same | Same | Studio Doctor | gestures off | - | - | 53 | "No camera frame for 45 s": a false alarm on returning to the tab (since fixed) |
| 4 Dec 21:31 | Same (4 cores, 8 GB) | Same | ?test=1 | 10 (1340 frames in 132 s) | 34.5 ms GPU worker | about 8 (287 of 1340 skipped) | 60, 44 stutters in 132 s | Width 384, face and body off, hand frame work 1.1 ms, workbench drawing 263 ms on the 2 frames when it opened |
| 4 Dec 21:43 | Same, integrated webcam | Same | Bare camera test (no app), 640x480 ask 30 | 10.0 (median gap 100 ms) | - | - | - | exposureMode continuous |
| 4 Dec 21:43 (second run) | Same | Lamp on face | Bare camera test | 15.1 (median gap 66.7 ms) | - | - | - | Reported exposureTime unchanged, so the reported value is stale |
| 4 Dec 21:45 | Same | Not stated | Auto 6 s, then manual exposureTime 100 (about 10 ms) 6 s | auto 13.2, manual 29.7 | - | - | - | Manual exposure brings the camera to full 30 fps |

## Camera capabilities (the test webcam)
- exposureMode continuous or manual; exposureTime range 9.77 to 625, step 9.77. frameRate max 30, 1280x720 max.

## Findings
- The page itself is smooth (60 fps). Per-frame hand code is cheap (about 1 ms).
- The bare camera delivers 10 fps in room light and 15 fps with a lamp, on exact steps. The driver drops frame rate as light falls (auto exposure priority).
- Manual exposure of about 10 ms gives 29.7 fps: three times more camera frames. This became the "Low light boost" switch (Studio 4.20, src/v3/camera-boost.ts).
- The hand model takes 35 to 48 ms on the GPU, enough for about 20 to 25 frames a second, so at 30 camera fps the model becomes the next limit (frame pacing then matters).
- Opening the workbench costs about 260 to 460 ms for its first frames (one-off).

## Still needed
- Phone and school laptop readings (?test=1).

© 2026 Parminder Singh. All rights reserved.
