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
| 3c part 1 | `studio-app` (140 KB) and `studio-inst`, still plain scripts loaded with `defer`, not modules | done |
| 3c part 2 | The big script that was inside `index.html` (gestures, workbench, senses, home screen wiring): now `studio-page`, a module file loaded by `index.html` | done |
| 4 | Vite dev server; the last seven scripts inside `index.html` become `src/v3/inline-*.ts`; `npm run build` builds everything including `sw.js` | done |
| 5 | Teacher and admin portals as new TypeScript pages in the same project | after 4 |

## Progress (30 November 2026)
All 27 files built from `src/v3` are TypeScript, strict, with no `any` and no `@ts-ignore`: the 23 module files from steps 1 to 3b, `compile-worker` and `sketch-prep` (new in 4.10, written in TypeScript from the start), and from step 3c part 1 `studio-app` and `studio-inst`. By size that is about 410 KB of TypeScript. With step 3c part 2 the big page script is TypeScript too (`studio-page`, 28 built files). Still plain JavaScript: six small scripts inside `index.html` (about 7 KB together: speed numbers, collector address, the agreement gate, the welcome screen, the saved-copy start and the test-mode loader). They run before or outside the modules and wait for step 4. `studio-lab3d.js` (665 KB) and `sw.js` are built files, and `vendor/` is other people's code.

For steps 3a, 3b and 3c each built file was compared with the old hand-written file token by token (layout and comments ignored): every one is the same code. For `studio-app` two things differ in spelling only: tsc writes the optional semicolon before a closing `}` (two places) and writes `async (e) =>` where the file had `async e =>` (two places). Both mean exactly the same to a browser.

## Step 4: Vite (1 December 2026)
- `npm run dev` starts Vite at http://localhost:5173/. It serves `site/v3`, but every `.js` file that has a `.ts` file in `src/v3` is built from the TypeScript on the spot, and so are the scripts inside `index.html`. Save a `.ts` file and the page reloads. Nothing is written to `site/v3` while it runs. Settings are in `vite.config.ts`.
- `npm run build` does the whole build for GitHub Pages in one command: TypeScript, the scripts inside `index.html`, then `sw.js` (needs Python).
- The seven small scripts inside `index.html` are TypeScript now: `inline-perf`, `inline-agree`, `inline-gate`, `inline-home`, `inline-install`, `inline-offline`, `inline-testmode`. Each `<script>` tag names its file (`data-src="src/v3/inline-perf.ts"`). The build puts the built code back inside that tag, so the page still has no extra requests and these scripts still run at the same moment (before first paint, or before the big scripts). Do not edit the code inside those tags: edit the `.ts` file.
- The four `new Worker(new URL('./x.js', import.meta.url))` lines carry `/* @vite-ignore */`, so Vite leaves the workers as they are.
- Compared token by token with the code before the step: all seven scripts and all 28 built files are the same code.

### Why the studio files are not bundled (measured, 1 December 2026)
A Vite build of `src/v3` was tried. It changed the code in all 28 files: `const` became `var`, imports were reordered and moved, numbers were rewritten, and a preload helper was added to every lazy import. That would no longer be the code the test suite checks, and `const` to `var` can change behaviour (it is the same kind of problem as the moved line in step 3c part 2). The studio already loads each heavy part only when it is used (workbench, 3D, gestures, voice, compiler), file names stay fixed so `sw.js` and installed copies keep working, and GitHub Pages serves many small files well. So Vite runs the dev server and will build new pages (step 5, the portals) in the normal way, and the studio keeps one file per module. Splitting `studio-app` (150 KB) into smaller modules is a code change, not a conversion, so it would be its own pull request with before and after load numbers.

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

## Notes from step 3c part 1 (studio-app, studio-inst)
- Both are plain scripts, not modules, so their `.ts` files have no `import` or `export`. Shared types are reached with `import('./types')` inside a type. Types used only in `studio-app` are declared at the top of its function; things other scripts put on the page (`Sortable`, `window.FMLab`, `window.claude`) are declared at the very end of the file, after the code, so the built file starts exactly as before.
- `$` and `$$` return a page element that is known to be there (`El`), with `value`, `checked`, `disabled` and so on. This keeps the hundreds of `$('#id').value` lines unchanged.
- An arrow function written `x=>` cannot take a type on `x` without gaining brackets in the built file. The type goes on the variable instead: `const esc: (s: unknown) => string=s=>...`.
- `!` (this value is there) and `as` are free: they leave no trace in the built file. `(x as T).y` builds to `x.y`.
- `window.FMStudio` is declared in `src/v3/types.d.ts` (`StudioApi`).

## Notes from step 3c part 2 (studio-page)
- The script was moved out of `index.html` as it was, into `src/v3/studio-page.ts`. `index.html` now has `<script type="module" id="ctrlScript" src="./studio-page.js">` and a `modulepreload` link for it. `index.html` went from 143 KB to 101 KB.
- Compared token by token with the script that was in the page: the same code, with two differences. One line was moved up four lines (`const HP=...`, the hand ring's state, now sits before the small loop that reads it; before, the loop only worked because the ring starts hidden). And tsc adds `export {};` at the end, which does nothing.
- `document` is given a page-specific type in this file only (`declare const document`), so `document.getElementById('x').checked` needs no change: an element found by id is known to be there and the script knows its kind (`PageEl`). Listeners get `PageEv` (a pointer or key event on a page element).
- Typing the wiring showed four places where a module's declared types did not match what the page really sends. Only the types were corrected (no built file changed): the left hand the workbench receives has no x and y; the gesture tracker's `getProfile` may give `undefined` and its `focus` may be `null`; the activity log's `load` is text (`full` or `light`), not a number; `FMHands.profile()` can be `null` and `state().mode` can be `null`.

## Rules
- Strict type checking is on for every converted file.
- No behaviour changes in a conversion pull request. Fixes go in their own pull request.
- Only MIT, BSD, ISC, Apache-2.0 or CC0 packages. TypeScript is Apache-2.0 and is a build tool only: it is not shipped to users.
