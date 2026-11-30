# Moving Function Machines Studio to TypeScript

Started 30 November 2026. The app keeps working at every step: each step is its own pull request and the full test suite must pass before it is merged.

## How it works now
- TypeScript sources live in `src/v3/`. Shared shapes are in `src/v3/types.d.ts`.
- `npm run build:ts` turns them into plain JavaScript in `site/v3/` with the same file names as before, so the page, the service worker and the tests do not change.
- A built file starts with a "GENERATED" line. Do not edit it: edit the `.ts` file and build again.
- After a build, run `python tools/build/make-sw.py site/v3` so browsers pick up the new files.
- `npm run typecheck` checks the types. `npm run check:ts` fails if `site/v3` is out of date. GitHub runs both on every merge.

## One-time setup on a computer
1. Install Node.js 22 or newer from nodejs.org.
2. In the repo folder run `npm install`.

## Steps
| Step | What moves | State |
|---|---|---|
| 1 | Tooling, `gesture-logic`, `body-logic`, shared types | done |
| 2a | `circuit-logic` | done |
| 2b | `hand-tracking`, `circuit-netlist` | done |
| 3a | Small page modules: `spice-worker`, `avr-worker`, `studio-3d`, `studio-chip`, `studio-report`, `studio-serial`, `studio-tune`, `studio-senses`, `studio-activity` | done |
| 3b part 1 | `avr-runner`, `voice-logic`, `voice-vosk`, `hand-worker` | done |
| 3b part 2 | `studio-test`, `studio-doctor`, `studio-gestures` | done |
| 3b part 3 | `studio-mirror`, `studio-bench` | done |
| 3c | `studio-app.js`, `studio-inst.js` and the code inside `index.html` (not modules yet; they move during step 4) | next |
| 4 | Vite: one build for the page, workers and service worker; the code inside `index.html` and `studio-app.js` split into modules | later |
| 5 | Teacher and admin portals as new TypeScript pages in the same project | after 4 |

## Progress (30 November 2026)
All 23 module files are TypeScript: gesture-logic, body-logic, circuit-logic, circuit-netlist, hand-tracking (the modules with no page code); from step 3a spice-worker, avr-worker, studio-3d, studio-chip, studio-report, studio-serial, studio-tune, studio-senses, studio-activity; from step 3b avr-runner, voice-logic, voice-vosk, hand-worker, studio-test, studio-doctor, studio-gestures, studio-mirror, studio-bench. By size that is about 250 KB of TypeScript. Still plain JavaScript: `studio-app.js` (140 KB), the script inside `index.html` (50 KB) and `studio-inst.js` (4 KB), which wait for step 3c.

For steps 3a and 3b each built file was compared with the old hand-written file token by token (layout and comments ignored): every one is the same code.

## Helper type files (no JavaScript comes from these)
- `src/v3/vendor/three.module.d.ts`: types for the vendored three.js r187. They come from the `@types/three` package (MIT, version 0.187.0, a build tool only).
- `src/v3/vendor/eecircuit-engine.d.mts` and `src/v3/vendor/avr8js.d.mts`: the calls the studio makes to the SPICE engine and to the chip emulator.
- The stand-in files `avr-runner.d.ts`, `voice-logic.d.ts` and `voice-vosk.d.ts` from step 3a are gone: those three files are TypeScript now.
- Page globals (`window.FMAgree`, `window.FMActivity`, `window.FMPerf`, `window.FMHands`, `window.FMDoctor` and others) are declared in `src/v3/types.d.ts`; `window.Vosk` is declared in `voice-vosk.ts`.

## Notes for the rest of step 3b
- `hand-worker` is a classic worker (it uses `importScripts`). Its `.ts` file must have no `import` or `export`, or the built file becomes a module and the worker stops loading. Types from other files are reached with `import('./types')` inside a type.
- `tsc` adds a `"use strict"` line to a built file that is not a module. The build script removes it, so the worker behaves exactly as the hand-written one did.
- In a class, declare fields with `declare name: type;`. A plain field declaration adds code to the built file.
- `tsc` changes the layout of the built file, so a line-by-line diff is noisy. Compare tokens instead.

## Rules
- Strict type checking is on for every converted file.
- No behaviour changes in a conversion pull request. Fixes go in their own pull request.
- Only MIT, BSD, ISC, Apache-2.0 or CC0 packages. TypeScript is Apache-2.0 and is a build tool only: it is not shipped to users.
