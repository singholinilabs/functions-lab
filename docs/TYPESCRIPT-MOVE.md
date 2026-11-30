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
| 3b | Larger modules: `avr-runner`, `hand-worker`, `studio-doctor`, `studio-test`, `studio-gestures`, `studio-mirror`, `studio-bench` (about 720 type errors) | next |
| 3c | `studio-app.js` and the code inside `index.html` (not modules yet; they move during step 4) | later |
| 4 | Vite: one build for the page, workers and service worker; the code inside `index.html` and `studio-app.js` split into modules | later |
| 5 | Teacher and admin portals as new TypeScript pages in the same project | after 4 |

## Progress (30 November 2026)
14 module files are TypeScript: gesture-logic, body-logic, circuit-logic, circuit-netlist, hand-tracking (the modules with no page code), and from step 3a spice-worker, avr-worker, studio-3d, studio-chip, studio-report, studio-serial, studio-tune, studio-senses, studio-activity.

For step 3a each built file was compared with the old hand-written file token by token (layout and comments ignored): all nine are the same code.

## Helper type files (no JavaScript comes from these)
- `src/v3/vendor/three.module.d.ts`: types for the vendored three.js r187. They come from the `@types/three` package (MIT, version 0.187.0, a build tool only).
- `src/v3/vendor/eecircuit-engine.d.mts`: the three calls the studio makes to the SPICE engine.
- `src/v3/avr-runner.d.ts`, `src/v3/voice-logic.d.ts`, `src/v3/voice-vosk.d.ts`: stand-ins for JavaScript files that are not converted yet. Delete each one when its file becomes TypeScript. `voice-logic` and `voice-vosk` were missing from the step lists: they belong in step 3b.
- Page globals (`window.FMAgree`, `window.FMActivity`) are declared at the end of `src/v3/types.d.ts`.

## Notes for step 3b
- Both workers converted so far are module workers (they use `import`), so the normal settings worked. `hand-worker` is different: it is a classic worker that uses `importScripts`, so it needs its own settings.
- `tsc` changes the layout of the built file, so a line-by-line diff is noisy. Compare tokens instead.

## Rules
- Strict type checking is on for every converted file.
- No behaviour changes in a conversion pull request. Fixes go in their own pull request.
- Only MIT, BSD, ISC, Apache-2.0 or CC0 packages. TypeScript is Apache-2.0 and is a build tool only: it is not shipped to users.
