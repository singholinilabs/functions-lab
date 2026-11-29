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
| 3a | Small page modules: `spice-worker`, `avr-worker`, `studio-3d`, `studio-chip`, `studio-report`, `studio-serial`, `studio-tune`, `studio-senses`, `studio-activity` (about 190 type errors to clear) | next |
| 3b | Larger modules: `avr-runner`, `hand-worker`, `studio-doctor`, `studio-test`, `studio-gestures`, `studio-mirror`, `studio-bench` (about 720 type errors) | later |
| 3c | `studio-app.js` and the code inside `index.html` (not modules yet; they move during step 4) | later |
| 4 | Vite: one build for the page, workers and service worker; the code inside `index.html` and `studio-app.js` split into modules | later |
| 5 | Teacher and admin portals as new TypeScript pages in the same project | after 4 |

## Progress (30 November 2026)
5 of 21 module files are TypeScript: gesture-logic, body-logic, circuit-logic, circuit-netlist, hand-tracking. These are all the modules with no page code, which is where wrong numbers would hurt most.

## Rules
- Strict type checking is on for every converted file.
- No behaviour changes in a conversion pull request. Fixes go in their own pull request.
- Only MIT, BSD, ISC, Apache-2.0 or CC0 packages. TypeScript is Apache-2.0 and is a build tool only: it is not shipped to users.
