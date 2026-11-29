# Third-party items added in v3.2 (for THIRD_PARTY_NOTICES.md, rule D8)

| Item | Where | Source | Licence | SHA-256 |
|---|---|---|---|---|
| eecircuit-engine 1.9.0 (ngspice compiled to WebAssembly) | vendor/eecircuit-engine.mjs | npm package eecircuit-engine, https://www.npmjs.com/package/eecircuit-engine | MIT (package). It contains ngspice, which has its own BSD-style licences: not yet read line by line. | 312b5504a87f0fd6f9d79c48734eeba8eb7aea1e8069916ecd4606cb6575db0b |
| 5 photos of hands (test only) | testhands/*.jpg | https://github.com/ardamavi/Sign-Language-Digits-Dataset | Apache-2.0 | see files |
| Hand landmark numbers measured from photos (test only) | testdata/real-hands.json | Measured by Claude with hand_landmarker.task from the dataset above, plus rock/paper/scissors pictures in https://github.com/Saeed-dev2/transfer-learning-rock-paper-scissors-inceptionv3 (repo says MIT; the pictures look like Laurence Moroney's rock-paper-scissors set, which is CC BY). Only numbers are included, no pictures from that set. | Numbers only. DECISION NEEDED: keep the rock/paper/scissors numbers, or remove them (the fist checks would go). | 9f14ed5ce0590446a58bbb144e351ca95caa8284a060ced1cce6b2d8ce043324 |

Not shipped to students: testhands/ and testdata/ are used by tests only.

## Added in 3.3 (real Arduino code)

| Item | Where | Source | Licence | SHA-256 |
|---|---|---|---|---|
| avr8js 0.21.1 (bundled into one file with esbuild) | vendor/avr8js.mjs | npm package avr8js | MIT | 5167e458c9212e3e94ea1f87fe27669aa52eac139fd0781608d314471e5d4c36 |
| 3 compiled test sketches written by Claude | testdata/hex/*.hex and *.ino | Compiled with avr-gcc 7.3.0 and ArduinoCore-avr. The .hex files contain Arduino core code (LGPL-2.1), like any compiled sketch. | Sketch text: Claude. Core inside the hex: LGPL-2.1. Test only. | see files |

## DECIDED 29 Nov 2026: the compiler ships inside the app
Parminder's words in chat, 29 Nov 2026, 4:04 pm: "my decidion is yes integrate it for the license".
This is option (a): the Arduino compiler may be shipped in tools\ beside the app, unmodified, with its licences.

Proposed text for docs\decisions.md (not yet written there; Claude works only inside studio-v2):
"D10 (or the next free number: D9 is already in use for the CLAUDE.md line 2 question) Compiler shipped beside the app: the unmodified Arduino toolchain may be shipped in the studio's tools folder
as separate programs: arduino-cli (GPL-3.0), avr-gcc and binutils (GPL), avr-libc (BSD-style), avrdude (GPL) and the
Arduino AVR core (LGPL-2.1). Conditions: no changes to them; their licence texts stay in place;
tools\THIRD-PARTY-LICENCES.txt names each one with a link to its source code; none of their code is copied into
the app's own files. D8 still applies to everything else. Accepted by Parminder, 29 Nov 2026."

| Item | Where | Source | Licence |
|---|---|---|---|
| arduino-cli | tools\arduino-cli\ | https://github.com/arduino/arduino-cli (binary from downloads.arduino.cc or the copy installed on the build computer) | GPL-3.0 |
| Arduino AVR core | tools\arduino-data\packages\arduino\hardware\avr\ | https://github.com/arduino/ArduinoCore-avr | LGPL-2.1 |
| avr-gcc toolchain (gcc, binutils, avr-libc) | tools\arduino-data\packages\arduino\tools\avr-gcc\ | https://github.com/arduino/toolchain-avr | GPL (gcc, binutils), BSD-style (avr-libc) |
| avrdude | tools\arduino-data\packages\arduino\tools\avrdude\ | https://github.com/avrdudes/avrdude | GPL-2.0 |

Still to do: record version numbers and SHA-256 after get-arduino.ps1 has run on the laptop (D8 asks for them);
keep tools\ out of git unless Parminder says to commit it (it is about 250 MB).
Note: a compiled sketch contains Arduino core code (LGPL-2.1). That is how every Arduino program works.

## Added 29 Nov 2026 (v3.6)
- `vendor/vision_worker.js`: the same MediaPipe tasks-vision 1.2.3 code as `vendor/vision_bundle.mjs` (Apache-2.0), with the ES export replaced by `self.FMVision` so a classic worker can load it.
- `vendor/face_landmarker.task` (SHA-256 64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff) and `vendor/pose_landmarker_lite.task` (SHA-256 59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a): Google MediaPipe models, downloaded on Parminder's laptop by get-models.ps1 from Google's MediaPipe model storage and copied from there. Licence to confirm against the model cards before selling.
- `labs/*.html`: Parminder's own session labs (Circuit Flow Lab says CC BY 4.0; the other four say CC BY-NC 4.0 with the TENZ credit). Copied unchanged, except the Google Fonts link removed from Circuit Flow Lab so nothing is requested from another website. The NC wording matters if the studio is sold.
