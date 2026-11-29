# Third-party software in the v3 beta

Function Machines Studio v3 (beta) is by Parminder Singh, under the licence in LICENSE.md at the top of this
repository. The files in `vendor/` are other people's work and keep their own licences.

| Item | File | Source | Licence |
|---|---|---|---|
| three.js r187 | vendor/three.module.js, vendor/three.core.js | https://github.com/mrdoob/three.js | MIT |
| MediaPipe Tasks Vision 1.2.3 | vendor/vision_bundle.mjs, vendor/wasm/ | npm @mediapipe/tasks-vision | Apache-2.0 |
| MediaPipe Hand Landmarker model | vendor/hand_landmarker.task | Google MediaPipe model storage | Apache-2.0 according to Google's model card page (the official model-card PDF has not been read yet) |
| vosk-browser 0.0.8 | vendor/vosk/vosk.js | npm vosk-browser | Apache-2.0 |
| Vosk model small-en-us 0.15 | vendor/vosk-model-small-en-us-0.15.tar.gz | Alpha Cephei model, copy taken from npm package transcribe2texts 1.0.6 | Apache-2.0 |
| eecircuit-engine 1.9.0 (ngspice in WebAssembly) | vendor/eecircuit-engine.mjs | npm eecircuit-engine | MIT (package); ngspice inside it has its own BSD-style licences |
| avr8js 0.21.1 | vendor/avr8js.mjs | npm avr8js | MIT |

Privacy: the camera picture and the microphone sound are processed in the browser and are never sent anywhere.
MediaPipe's built-in usage logging is stopped inside the page.
