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

## Added 30 Nov 2026 (v4.10): the Arduino compiler inside the app

DECIDED 30 Nov 2026 by Parminder, in chat: use the startabit/avr-gcc-wasm release; "I give you permission to download, modify and use it for our project." This is his exception, for this compiler only, to two standing rules: downloads only from npm, pip or official vendor sites, and only MIT, BSD, ISC, Apache-2.0 or CC0 code in the repo.

Everything is in `vendor/avr-gcc/`. The files are byte for byte the release files (nothing was modified). They are separate programs that the studio starts in a worker; none of their code is in the studio's own files. Full details, source archives, build scripts and checksums: `vendor/avr-gcc/SOURCES.md`.

| Item | Where | Source | Licence |
|---|---|---|---|
| GNU GCC 7.3.0 C++ compiler (cc1plus) with Arduino's patch, as WebAssembly. Contains GMP 6.2.1, MPFR 4.1.0, MPC 1.2.1 | vendor/avr-gcc/cc1plus.mjs, cc1plus.wasm.gz | https://github.com/startabit/avr-gcc-wasm/releases/tag/v1 | GCC: GPL-3.0. GMP, MPFR, MPC: LGPL-3.0 |
| GNU binutils 2.42: as, ld, objcopy, as WebAssembly, and the avr5 linker scripts | vendor/avr-gcc/as.*, ld.*, objcopy.*, inside sysroot.tar.gz | same release | GPL-3.0 |
| libgcc for the ATmega328P, from Arduino's avr-gcc 7.3.0-atmel3.6.1-arduino7 | inside vendor/avr-gcc/sysroot.tar.gz | same release | GPL-3.0 with the GCC Runtime Library Exception 3.1 |
| AVR-LibC headers and libraries, from the same Arduino build | inside sysroot.tar.gz | same release | Modified BSD |
| Arduino AVR core 1.8.8, with Wire, SPI, SoftwareSerial, EEPROM (headers and compiled) | inside sysroot.tar.gz | same release | LGPL-2.1 |
| Servo 1.3.0 | inside sysroot.tar.gz | same release | LGPL-2.1 |
| Adafruit NeoPixel 1.15.5 | inside sysroot.tar.gz | same release | LGPL-3.0 |
| HCSR04 2.0.0 (Martin Sosic) | inside sysroot.tar.gz | same release | MIT |
| Emscripten 4.0.10 runtime code inside the four .mjs loaders and the .wasm files | vendor/avr-gcc/*.mjs | same release | MIT / University of Illinois NCSA (text in vendor/avr-gcc/licences/EMSCRIPTEN-LICENSE.txt) |
| Licence texts | vendor/avr-gcc/COPYING and vendor/avr-gcc/licences/ | the release, its source archives, and the AVR-LibC and Emscripten projects (see SOURCES.md) | |

SHA-256 of every file: `vendor/avr-gcc/SHA256SUMS` (the release's own list; all 12 files checked on 30 Nov 2026).

For the legal check before selling to schools (Claude is not a lawyer):
1. The site now distributes GPL-3.0 programs. The offer of source is met by pointing to the release's source archives. If that project or its release is ever removed, the source links die: decide whether to keep your own copy of the source archives (134 MB for all eleven; all were downloaded and matched their checksums on 30 Nov 2026, but no copy is kept in the repo).
2. The studio's own code is "All rights reserved" and the repo is public. The view taken here is that starting a separate GPL program in a worker and passing text to it does not make the studio's code GPL. Ask the lawyer to confirm this for a web app.
3. A student's compiled program contains LGPL (Arduino core, libraries), BSD (AVR-LibC) and GPL-with-exception (libgcc) code, as with the Arduino IDE. It stays in the browser today. If the studio ever lets students download or share the HEX file, or uploads it to a real Arduino, check what notices that needs.
4. The release shipped only the GPL-3.0 text. The LGPL 2.1, LGPL 3, Runtime Library Exception, MIT, AVR-LibC and Emscripten texts were added here from its source archives and from the AVR-LibC and Emscripten projects. Check that the set is complete.
5. Who made the release: startabit is a small third-party project, not Arduino or GNU. The files were checked against its checksums and behave like the Arduino IDE's output in tests, but nobody here rebuilt them from source to confirm they match it.
6. The names Arduino and Uno are trade marks of Arduino. Check the wording "Arduino compiler" and "Arduino Uno" in the app and in sales material.
7. The user agreement and privacy text: compiling happens on the student's device and the code is not sent anywhere. Say so, and keep it true.

## Added 1 Dec 2026 (v4.11): Kit parts page

| Item | Where | Source | Licence | SHA-256 (first 16 hex) |
|---|---|---|---|---|
| three.js r187 GLTFLoader, BufferGeometryUtils, SkeletonUtils | vendor/three-addons/ | npm package three 0.187.0, examples/jsm (same release as vendor/three.module.js). Only change: the import of 'three' now points to ../three.module.js, and the two utils imports to ./ | MIT (vendor/three-addons/LICENSE) | GLTFLoader 647c7e2c2dcbc119; BufferGeometryUtils 1c65f27ba43725df; SkeletonUtils 6ed06893a413aea6; |
| three.js r187 RoomEnvironment (4.12, soft studio lighting for the kit parts and the characters) | vendor/three-addons/RoomEnvironment.js | npm package three 0.187.0, examples/jsm/environments. Only change: the import of 'three' now points to ../three.module.js | MIT (vendor/three-addons/LICENSE) | RoomEnvironment 8cfb7183f0872637 |
| 35 kit part models | parts/*.glb | Made for this project by tools/models/make-parts.mjs and make-kit-parts.mjs (three.js primitives, no outside models). Sizes from the datasheets named in parts/parts.json | Own work, © 2026 Parminder Singh | - |

The build tools vite 8.4.0 (MIT) and @types/node (MIT), added in TypeScript step 4, are not shipped. vite brings lightningcss (MPL-2.0) into node_modules only.

## Added 2 Dec 2026 (v4.16 and v4.17): board models and printed artwork

| Item | Where | Source | Licence | SHA-256 (first 16 hex) |
|---|---|---|---|---|
| 5 board models (Uno, Nano, Mega 2560, ESP32 DevKitC, Pico) | parts/*.glb | Made for this project by tools/models/make-board-parts.mjs (three.js primitives, no outside models). Sizes and pin names from the makers' datasheets named in parts/parts.json | Own work, © 2026 Parminder Singh | - |
| Printed board and chip text in the models (4.17) | inside parts/*.glb as PNG textures | Drawn by tools/models/silkscreen.py with Pillow's built-in font, Aileron Regular by Sora Sagano | Aileron: CC0 1.0 (public domain). The letters are pixels in our own pictures; no font file is shipped | - |

Build tools for the models, not shipped: three 0.187.0 (MIT), glTF Transform 4.x (@gltf-transform core, extensions, functions; MIT), gltf-validator (Apache-2.0), Pillow 13 (MIT-CMU, HPND), Blender 5 Python module bpy (GPL, used only to render review pictures; no Blender output is in the repo).

## Added to this list in the 6 Dec 2026 licence check (already shipped, not listed before)

| Item | Where | Source | Licence | SHA-256 (first 16 hex) |
|---|---|---|---|---|
| SortableJS 1.15.7 (drag and drop for the code blocks) | vendor/sortable.min.js | npm package sortablejs | MIT (header in the file) | 25fb79c70d578698 |
| vosk-browser 0.0.8 (offline speech, voice commands) | vendor/vosk/vosk.js | npm package vosk-browser | Apache-2.0 (vendor/vosk/NOTICE.txt) | 29504515526e974f |
| vosk-model-small-en-us-0.15 | vendor/vosk-model-small-en-us-0.15.tar.gz | Alpha Cephei, https://alphacephei.com/vosk/models (this copy from the npm package transcribe2texts 1.0.6) | Apache-2.0 | bea56382de212c36 |
| three.js post-processing add-ons | vendor/three-post/ | three.js examples/jsm | MIT (vendor/three-post/LICENSE) | see files |
