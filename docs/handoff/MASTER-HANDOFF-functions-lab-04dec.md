# MASTER HANDOFF: Functions Lab / Function Machines Studio (Sparkhand)
One document for any new chat or any model. Written 4 Dec 2026, 23:45 NZ, by Claude Opus 5.5 for Parminder Singh.
Facts in this document were checked live on 4 Dec 23:40 NZ: his laptop folders (by directory listing) and GitHub (by git ls-remote and a fresh clone). Where something was not checked, it says so.

THIS DOCUMENT REPLACES the "start here" parts of every older handoff. Older docs still hold detail; section 12 says which one to open for what.

---------------------------------------------------------------------
## 0. READ THIS FIRST (rules for any model, no exceptions)
---------------------------------------------------------------------
1. Start every reply with a short greeting. Plain short words. No em dashes anywhere (UI text, emails, docs).
2. Never push to main. Branch, open a pull request, Parminder merges. Never change studio-v3.2. Never delete, move or rename his files without his explicit yes. New files only in NEW folders.
3. No keys, tokens or passwords in chat, files, commits or logs. If he pastes one, tell him to replace (rotate) it.
4. Downloads only from npm, pip or official vendor sites. Only MIT, BSD, ISC, Apache-2.0 or CC0 code goes into the repo (rule D8). The one exception: the startabit avr-gcc-wasm compiler (his written permission, 30 Nov). GSAP may NOT go in the repo. Lenis (MIT) may.
5. Original characters only. No existing mascots or brand names.
6. Research and decide the best option yourself. Ask him only about legal, money, deletion, or a rule conflict.
7. Run the full test suite before and after every change. Rerun a failing suite 3 times before calling it unsteady. NEVER say something passed if you did not run it. Always say what was NOT tested.
8. After any site/v3 change: npm run build. Bump the version and the test strings, update CHANGELOG.md, check the Cloudflare collector on the live site after every merge (sent goes up, queued 0, no error).
9. He runs laptop commands himself in PowerShell. Give the exact text, say where it runs, then ask for the real output before the next step. Never assume a step worked.
10. Tick tasks off the task list as soon as they are done.
11. At the end of every session: save a handoff note to the claude.ai Project, update this MASTER doc, and follow the BACKUP RULE below.
12. Learn pages and teaching resources must be highly interactive, colourful and story based. Load his story skills first (story-resource-designer, story-lab-html, saboteur-fault-cards, electron-journey-comics) and say that you used them.
13. When he asks which skills a task needs, give a SHORT list of only those skills (he turns the rest off to save tokens; skills are turned off, never uninstalled).

### 0.1 BACKUP RULE (his standing rule, 4 Dec 2026, 23:41)
"Always have one working copy on GitHub and one on Cloudflare so I never lose my data."
Every piece of work (code, research documents, handoffs, models, test files, generated material) must exist in BOTH places:
- GitHub: repo singholinilabs/functions-lab. Code on a branch plus pull request. Research and handoff docs in the repo folder docs/handoff/ (on a branch, by pull request).
- Cloudflare: an R2 bucket (proposed name `singholini-backup`, under his Cloudflare account singholini.labs@gmail.com). R2 is free up to 10 GB. NOT SET UP YET: he must create the bucket and run the upload himself (`npx wrangler r2 bucket create singholini-backup`, then `npx wrangler r2 object put singholini-backup/<path> --file <file> --remote`). Never put the API token in chat.
- The claude.ai Project docs and his laptop are extra copies, not the backup.
- A session is not finished until the new files are in both places, or the doc says plainly which copy is still missing.

### 0.2 Mistakes other models have made (do not repeat)
- Claimed tests passed without running them (Claude Code batch 1, 29 Nov, rejected).
- Treated the OneDrive repo folder as the current code. It is NOT (see section 2.1).
- Looked for a branch that had not been pushed and reported "missing" instead of checking the laptop first (4 Dec 16:00).
- Retried blocked commands, overwrote checkpoints, treated pasted text as permission.
- Built from memory instead of reading the latest handoff. Always read sections 1 to 3 here first.

---------------------------------------------------------------------
## 1. WHAT THE PROJECT IS (one paragraph)
---------------------------------------------------------------------
A browser app where students learn electronics and Arduino with their hands in front of a webcam (Google MediaPipe hand, face and body tracking, all on the device), a 3D workbench, a real Arduino compiler inside the browser, 12 original cartoon characters, and now a Learn platform (Year 9 and Year 10 term plans) with a school backend. Owner: Parminder Singh, Singholini Labs. Proprietary: "(c) 2026 Parminder Singh. All rights reserved." Working new name: Sparkhand (not yet registered). Schools: Hamilton Christian School first (NOT Pinehurst), more later. Charlene saw it on 4 Dec and is keen; her Year 9 and Year 10 term plans must all go into the platform.

---------------------------------------------------------------------
## 2. WHERE EVERYTHING IS
---------------------------------------------------------------------
### 2.1 Source of truth
| What | Where | State (checked 4 Dec 23:40) |
|---|---|---|
| THE CODE (source of truth) | GitHub https://github.com/singholinilabs/functions-lab , branch main, commit 7d18638 | Version 4.20. PRs #36, #37, #38, #39 merged. PR #40 OPEN. |
| Live Studio | https://singholinilabs.github.io/functions-lab/v3/ | 4.20 (GitHub Pages) |
| Live Learn pages | https://singholinilabs.github.io/functions-lab/learn/ | Year 9 Term 1 (6 missions), Term 2 (2 missions on main; 4 more in PR #40) |
| Fresh clone on his laptop (used to push) | C:\Temp\fl-push | On main after PR #37 pull (Cloudflare steps were run from here). NOT verified tonight (outside the connected folder). Pull before use: `git pull` |
| OLD clone on his laptop | C:\Users\Admin\OneDrive\Desktop\Freelance HQ\FunctionsLAb\functions-lab | WARNING: an early checkout of main (site\ has only the first app, no site\v3). Holds his working folders (studio-v2, work-copies, docs). Do NOT build or push from it. |
| Usage collector | https://fms-collector.singholini-labs.workers.dev , D1 database `fms` (id aecdeb10-9507-49bc-9358-7db8015124b5) | Running. Secrets set: ADMIN_KEY, AI_KEY, AI_MODEL, AI_URL (Groq, openai/gpt-oss-120b). GITHUB_TOKEN not set. |
| School backend test database | Cloudflare D1 `fm-staging`, region OC, id 952566e3-08a2-4000-b70d-499ec4b20724 (not a secret) | schema-v2 loaded (11 tables). Worker NOT deployed yet. |
| Claude Project (docs) | claude.ai Project "FreeLLMAPI/OMNIROUTE", folder claude/ | 46 docs. This MASTER doc lives here too. |

### 2.2 Inside the GitHub repo (main, 7d18638)
| Path | What |
|---|---|
| site/index.html | The first app (old; still carries a CC BY-NC notice, his decision pending) |
| site/v3/ | The live Studio: index.html, studio-*.js (built from TypeScript), camera-boost.js (4.20), hand-worker.js, compile-worker.js, sketch-prep.js, parts/ (39 part models .glb), cast/ (12 characters .glb), projects/ (14 TENZ session projects), labs/, vendor/ (MediaPipe, three.js, avr-gcc compiler, Vosk), sw.js (offline copy), THIRD-PARTY.md, GESTURES.md |
| site/learn/ | Learn platform: index.html, curriculum.json (year, term, unit, mission, board, page links), THIRD-PARTY.md, year9-term1/, year9-term2/ |
| site/sw.js | Root service worker (skips /learn/ so learn pages are never stale) |
| src/v3/ | 46 TypeScript source files (build into site/v3) |
| tools/build/ | build-ts.mjs, make-sw.py (writes sw.js; run `python tools/build/make-sw.py site/v3`) |
| tools/collector/ | Collector Worker source (worker.js, schema.sql, wrangler.toml, set-ai.ps1, SETUP.md) |
| tools/learn-backend/ | School backend v2: src/worker-v2.js, src/index.js (v1), schema-v2.sql, schema.sql (v1), wrangler-v2.toml ([env.staging] = Worker function-machines-api-v2-staging + DB fm-staging), wrangler.toml (v1), scripts/check-v2.py, scripts/make-sample.mjs, scripts/test-v2.mjs, README.md |
| tools/learn-tests/ | test_learn.mjs (all learn pages load, no console errors, focus visible, no em dashes or emoji) |
| tools/v3-tests/ | test_v420.mjs only. The older Studio tests (test_v36 to test_v419 and others) are NOT in the repo: they are on his laptop (2.3). Adding them to the repo is an open task. |
| tools/models/, tools/diagrams/ | Model generators (make-board-parts.mjs, silkscreen.py, apply-decals.mjs), breadboard picture generator gen.py |
| docs/ | COMPILER.md, TYPESCRIPT-MOVE.md, learn-pages-03dec-PATHS.md |
| CHANGELOG.md, package.json, vite.config.ts, tsconfig*.json | Build: `npm install`, `npm run typecheck`, `npm run build` |

Branches: one per pull request (studio-v3-beta, v44-test-mode ... dance-speed-419, learn-pages-03dec, review-fixes-05dec, integrate-learn-05dec, camera-boost-420, staging-config, learn-y9t2-m3-m6). Do not delete any.

### 2.3 On his laptop (Windows, device desktop-d0lrm14, user Admin)
IMPORTANT: there are two Desktops. His real working Desktop is C:\Users\Admin\OneDrive\Desktop. C:\Users\Admin\Desktop is a different folder (it also holds a FunctionsLAb folder and Hamilton mentoring folders; contents not checked).

Main project root (the only folder Claude can reach through the desktop app):
`C:\Users\Admin\OneDrive\Desktop\Freelance HQ\FunctionsLAb\functions-lab\`
| Sub-path | What |
|---|---|
| CLAUDE.md | Old Stage 0 "Tech Lead" rules for Claude Code (says extend studio\Function Machines Studio.html, stack plain three.js). Out of date for the current app; do not follow its stack rule. |
| studio\Function Machines Studio.html | The ORIGINAL first app. Never modify. |
| docs\ | Stage 0 docs: STAGES.md, 01-requirements.md, decisions.md (D1 to D7; D8 not yet written in), FILE-MAP.md, WORKFLOW.md, adr\, reviews\ (batch1 files are invalid), specs\, tickets\, datasheets\, datasheet-specs.md |
| work-copies\datasheet-run-2026-11-26\ | Kit research: docs\kit-contents-arduino-starter-kit.md, docs\circuit-app\COMPONENTS.md and SPEC.md, docs\datasheets\ (Uno A000066, 4N35, BC547, 1N4001-7, IRF520, L293D, PKM22EPPH4001, HD44780U, HC-SR04, TCRT5000, VS1838B), datasheets\ (JHD659, SG90, CA9-H2.5, CA9-H5, parts-index.csv, specs-summary.csv), assets-blender\ (first Blender batches), backlog.md, decision-log.md, team-log.txt |
| studio-v2\ | Studio v2 finger counter (app.js, core\, gestures\, instruments\, tests\) |
| studio-v2\studio-v3.2\ | The v3.2 laptop app (READ ONLY, never change). Holds the OLD Studio test suite (test_*.mjs, serve.cjs, sim-hand.mjs, testdata\, testhands\, testwav\), start-studio.ps1, README.txt, CHANGELOG.md, tools\arduino-cli\arduino-cli.exe, tools\arduino-data\ (Arduino AVR core 1.8.8, avr-gcc 7.3.0), tools\collector\ (older collector copy, where he ran wrangler deploy and set-ai.ps1), tools\diagrams\gen.py |
| studio-v2\studio-typescript-30nov\ | HIS "WHERE WE ARE WORKING" FOLDER. New work goes into new sub-folders here. |

Inside studio-typescript-30nov\:
| Folder | What |
|---|---|
| learn-pages-03dec\ | Learn pages and backend as of 3 Dec 19:00 (backend\, year9-term1\, year9-term2\ with 2 missions, PATHS.md). OLDER than GitHub: it does NOT have the review fixes (PR #36), the 4 new Term 2 missions (PR #40) or curriculum.json. Use GitHub, not this. |
| kit-parts-set2\ | 23 kit part models .glb, manifest.json (DATASHEET / KIT-NOTES / ESTIMATED), make-kit-parts.mjs, contact-sheet.png, README.md |
| characters-01dec\, characters-round2-01dec\, characters-round3-blender-01dec\ | Character rounds 1 to 3 |
| characters-cast-12-blender-01dec\ | Cast of 12 (build.py, charlib.py, builders, cast-sheet.png, characters.json) |
| characters-cast-animated-01dec\ | Cast with idle and hello clips, cast-animations.mp4 |
| characters-cast-rigged-02dec\ | Cast with face shapes for the gesture school |
| characters-r4-blender-02dec\ | Round 4 cast (current in the app, 4.18) |
| src\v3\, built\, tools\build\, docs\ | Copy of TypeScript step 3a files (old record; the repo is current) |
| step4-vite-01dec\ | Vite step files and updated test_compiler.mjs |
| tests-4.11-kit-page\, tests-4.12-cast\, tests-4.13-4.14\, tests-4.15\, tests-4.16-4.17\, tests-4.19\ | Studio test layers. Full suite = studio-v3.2 tests, then these layers in order (tests-4.19 has run-all.sh and README.txt) |
| skills-github-02dec\, skills-github-02dec-set2\, skills-installer-02dec\ | Skill zips downloaded from GitHub to upload to his Claude account |

Other folders on OneDrive\Desktop (names seen, contents not checked tonight):
| Folder | What |
|---|---|
| Function Machines Studio - Project Archive 2026-12-01\ | Full archive of 1 Dec: version history, all notes dated, source code and Git bundle, every version zip, tests, test results, the startabit compiler release with sources, helper scripts |
| TENZ\ | READ ONLY. TENZ teaching material: Function Machines Studio, Session1 to Session4, Recordings, TimeSheets. Never publish anything marked "For me (private)". |
| Tech & Projects\ | Other projects (AIagencywebsite, Babaji, BarberShop, HermesAgent, HiggsField, Website, WebsiteSkillsClaude and more) |
| skill-repos\, studio-v3\, Teaching & Education\ | Not checked |
Other home folders: C:\Users\Admin\softbridge-edutech-website (SoftBridge site source, READ ONLY reference for motion), C:\Users\Admin\claude-repos, C:\Users\Admin\Jarvis, C:\Users\Admin\.omniroute (router). Blender is installed (path in project memory "functions-lab-setup").

### 2.4 In the claude.ai Project (docs, folder claude/)
See section 12 for which doc to open for what.

---------------------------------------------------------------------
## 3. CURRENT STATUS (4 Dec 23:40 NZ)
---------------------------------------------------------------------
### 3.1 Studio versions (all merged and live unless marked)
4.0 to 4.3 (29 to 30 Nov): collector, home screen, gesture school, Midnight and Gold theme, pages split into tabs.
4.4 test mode (?test=1, Copy results). 4.5 hand feel (ring speed, steadiness, trackpad mode). 4.6 faster loading (offline copy sw.js). 4.7 gesture school faster. 4.8 user agreement screen (reports cannot be switched off; contact singholini.labs@gmail.com; 12 months). 4.9 phone fixes.
TypeScript move steps 1 to 4 (PRs #13 to #24): all modules TypeScript, Vite build.
4.10 in-app Arduino compiler (startabit avr-gcc-wasm; Blink compiles in about 1.3 s).
4.11 Kit parts page (35 then 39 models). 4.12 cast of 12 on Home, studio buddy. 4.13 look and feel. 4.14 cast in the gesture school. 4.15 Dance party, all 14 TENZ Session 1 to 3 projects, chip page. 4.16 Nano, Mega, ESP32, Pico boards, Uno page (12 blocks), Find the part, Compare tables. 4.17 detailed boards with silkscreen. 4.17.1 model cache fix. 4.18 cast round 4. 4.18.1 crashed hand model replaced in place. 4.19 dance party copies whole body and 360 turns.
4.20 (PR #38, merged): Low light boost (camera-boost.ts: measures the camera, tries manual exposures, keeps the fastest, always returns to automatic), speed limit setting, Doctor fixes. test_v420 44/44.

### 3.2 Learn platform and backend
- PR #36 merged: review fixes (rate limits per school and ID, PBKDF2 cost caps, atomic lockout counted before the PIN hash, teacher unlock route, CORS fix, daily clean-up cron). test-v2.mjs 51 passed.
- PR #37 merged: backend moved to tools/learn-backend, pages to site/learn with curriculum.json and Learn index. test_learn 51 then 63 pass.
- PR #39 merged: staging config (fm-staging).
- PR #40 OPEN (branch learn-y9t2-m3-m6): Year 9 Term 2 missions 3 Make it breathe (PWM), 4 Night light (LDR), 5 Play a tune, 6 Reaction game. test_term2 29/29. Waits for his merge, then a live check and a collector check.
- Backend steps: 1 database v2 DONE; 2 Worker v2 DONE (local tests only); 3 roster import, 4 student sign-in, 5 teacher portal, 6 school admin portal, 7 owner panel, 8 analytics panel, 9 security pass, 10 deploy, 11 privacy statement for Hamilton Christian School: NOT DONE.
- Levels: owner (him, ADMIN_SECRET) > school admin (ak_ key) > teacher (tk_ key) > student (school code + student ID + PIN, or self-join and teacher approves). IDs stored as given. No student emails. Display name optional.

### 3.3 Lag (camera) facts measured on his laptop (Intel HD 620, 4 cores, 8 GB, Chrome)
- The webcam itself gives 10 fps in room light, 15 with a lamp, 29.7 fps with about 10 ms manual exposure. The camera driver is the first lag limit (fixed in 4.20 with Low light boost).
- Hand model 35 to 48 ms per frame on GPU (about 20 to 25 per second). Page draws at 60. Our hand code is about 1 ms.
- Workbench first open costs 260 to 460 ms.
- Still needed: phone and school laptop ?test=1 readings; whether hands are still found in the darker boosted picture.

### 3.4 Waiting on Parminder
1. Merge PR #40.
2. ?test=1 with gestures on, dim and lamp; phone; school laptop.
3. Cloudflare step 5: `npx wrangler secret put ADMIN_SECRET --env staging -c wrangler-v2.toml` (typed in his own terminal), then `npx wrangler deploy --env staging -c wrangler-v2.toml`, from tools\learn-backend in C:\Temp\fl-push.
4. Decisions: domain name; Workers Paid (about US$5 a month, needed for PIN hashing CPU); which student system Hamilton Christian School uses (KAMAR, Edge, eTAP, Hero, FACTS); Year 9 full year or rotation; Pico as a stretch board; video voice; Sparkhand paid trade mark search; theme (Midnight and Gold or Paper); TENZ ownership of the session files; CC BY-NC notice on the first app.
5. Physical kit checks: LDR marking, capacitor packet, 4N35 count, servo label, potentiometer variant, tilt sensor, 14 ESTIMATED part sizes.
6. Set up the R2 backup bucket (rule 0.1).

---------------------------------------------------------------------
## 4. ROADMAP (next work, in order)
---------------------------------------------------------------------
1. After PR #40 merge: live check of /learn/year9-term2/, collector check.
2. Backup rule: create docs/handoff/ in the repo (this doc plus all research docs) by pull request; R2 bucket copy.
3. Backend step 3 roster import (CSV with preview, paste, add one, sample ID generator), tests on local D1.
4. Backend step 4 student sign-in: Term 2 common.js from the empty stub to v2 login (unit y9t2); Term 1 off the v1 routes. FM_API stays empty until staging is deployed.
5. Steps 5 to 8: teacher portal, school admin portal, owner panel (behind Cloudflare Access), analytics panel.
6. Year 9 Terms 3 and 4, then Year 10 (ESP32: Terms 1 and 2 taster, Terms 3 and 4 projects). Every unit = Learn page + one-page worksheet + 60 to 90 s video, all listed in curriculum.json.
7. Lag plan steps (one change at a time, measured): pacing handshake (one frame in flight), canvas copy A/B, 1 Euro filter with Steadiness and Sensitivity sliders, draw cost caps, GPU plus 30 minute soak test.
8. Studio: SoftBridge-style design pass (own code, no GSAP), other kit part pages, Find the part in hand mode, pin check before power-up.
9. Add the old Studio tests to the repo (tools/v3-tests) so the full suite runs from GitHub.
10. Move the site to Cloudflare Workers static assets (checklist Part 7) after a domain is chosen.
11. Pilot: 3 students for 20 minutes, then one class with Charlene.

---------------------------------------------------------------------
## 5. RESEARCH SUMMARY (all of it, short)
---------------------------------------------------------------------
### 5.1 Feasibility (30 Nov)
His friend's "needs training data and a VPS" is wrong for this design: MediaPipe models are pre-trained and run in the browser; hosting is static files plus Cloudflare. Real risks: speed on school laptops, gesture accuracy, privacy. Vercel Hobby is non-commercial, so not for a paid product.

### 5.2 Competitors (30 Nov)
Tinkercad Circuits (free, class management), Wokwi (Classroom about US$30 per student per semester), PhET (free, no Arduino), Glowbench (headset only), Arlektra (phone AR). The gap: webcam hands + 3D kit-matched workbench + real compiler + teacher layer, no headset. Claim "better" only after a pilot. His price idea: about $100 per student per year.

### 5.3 Overhaul and framework (30 Nov)
Stay on the web: TypeScript + Vite (done). Flutter and Node bring nothing here. Backend on Cloudflare Workers + D1 (chosen 4 Dec, no VPS). Hand ideas: calibrated reach box, clutch mode, dwell click, hysteresis, magnet snap, always a mouse and touch fallback, synthetic hands in tests.

### 5.4 Speed and lag (30 Nov, 4 Dec)
- 1 Euro filter (Casiez, Roussel, Vogel, CHI 2012): write our own (about 30 lines); Casiez's code is BSD; the npm webarkit/oneeurofilter-ts is LGPL, do not use. Tune: beta 0, lower mincutoff until still hand is steady, raise beta until fast moves stop lagging. Add hysteresis to pinch thresholds.
- Canvas copy vs video element: one forum claim only, test A/B at 640, 480, 320 widths.
- Fishjam pattern: worker, requestVideoFrameCallback, one frame in flight, drop stale frames, strictly increasing timestamps (MediaPipe issue 5743). Write it ourselves.
- omnidotdev/rdk PR 164: paces by camera frame and caps pixel ratio; "60 fps" is the page, not the models. Ideas worth copying: pixel ratio cap, per-frame time readout, ask the camera for more fps in dim light.
- Papers: in-browser inference can cut page smoothness up to 62.7% (arXiv 2402.05981); 0.5 s delay causes more errors and tiredness (arXiv 2608.23345); MediaPipe GPU memory growth over long sessions (issue 6352): add a 30 minute soak test.
- Do not: server-side tracking (lag, privacy), Rust rewrite (no gain now), swap MediaPipe without measurements.

### 5.5 In-app compiler (30 Nov)
startabit/avr-gcc-wasm v1 (GCC 7.3.0, binutils 2.42, AVR core 1.8.8 and libraries). Licences GPL/LGPL: keep it as separate files in a worker, ship licence texts and source links (site/v3/THIRD-PARTY.md, docs/COMPILER.md), never modify the binaries. Programs are larger than the IDE's (no LTO). Built in 4.10.

### 5.6 3D models and the kit (30 Nov to 2 Dec)
Arduino Starter Kit K000007. All kit parts modelled (12 in set 1, 23 in set 2) plus Nano, Mega 2560, ESP32 DevKitC, Pico (39 in the app). Conventions: 1 unit = 1 mm, Y up, legs to y = -6 on 2.54 mm pitch, named meshes, manifest per batch, status badge datasheet / measured / estimated on every number. Uno is 68.58 x 53.34 mm (66.04 x 50.80 are hole positions). LCD JHD659 window 64.5 x 14.5. Piezo PKM22EPP 22.0 mm, leads 0.8 mm. Servo SM-S2309S 22.9 x 12.3 x 22.2. Not used: KiCad 3D library (share-alike), any unlicensed site.

### 5.7 Characters (1 to 2 Dec)
Cast of 12, each a kit part: Ohm (robot), Zip (electron), Watt (9 V battery bear), Tinker (capacitor), Lumi (RGB axolotl), Sweep (servo cat), Blinky (LED), Buzz (piezo bee), Rezzy (resistor caterpillar), Dot (diode penguin), Tino (Uno turtle), Sunny (LDR sunflower). Blender pipeline, ARKit-named face shapes, idle and hello clips, 212 to 510 KB each.

### 5.8 Design and motion (30 Nov, 2 Dec)
SoftBridge source read (Next.js 14, GSAP 3 + ScrollTrigger + CustomEase, Lenis 1.3). GSAP cannot go in the repo: rebuild the feel with CSS eases (reveal cubic-bezier(0.25,1,0.5,1), cine cubic-bezier(0.6,0.05,0.2,1)), IntersectionObserver reveals, Web Animations API staggers; Lenis allowed. Only on Home, Kit parts and part pages, never on camera views. Proposed tokens: Midnight #0B0F1A, Gold #E8B04A, Ink #F4F1EA, Signal teal #3DD6C3, Paper #EFE7D8 (his pick pending).

### 5.9 Robotics Lab study (1 Dec)
robotics-lab-app.vercel.app studied for structure only (no licence, nothing copied). Learning modes we build ourselves: Find the part (built), Compare tables (built), guided missions with a pin check, pins view (Uno done), first code panel, assemble and solder (later), retrieval practice.

### 5.10 Name and trade marks (30 Nov, 1 Dec)
Sparkhand: no exact match on IPONZ (classes 9, 41, 42), but Spark New Zealand and SparkMath are nearby. Free screening only; paid IPONZ search or an attorney before committing. Avoid Sparkwave, Wave, Wavehand.

### 5.11 Learn pages method and sources (2 to 3 Dec)
Every page: mission hook, break it on purpose (predict, observe, explain), show-off ending; progress bar not points; "I'm stuck" panels; varied contexts (snacks, music, pets). Licences: MIT OCW and CMU IDeATe are non-commercial (link only); Arduino examples CC0 and Makeability Lab MIT may be adapted; write all text in our own words. Age ladder A to E (ages 5 to 8 up to Years 11 to 13). Year plan: Year 9 Arduino Uno all year (Term 1 no board), Year 10 ESP32 (Terms 1 to 2 taster, Terms 3 to 4 projects), aligned to the 2027 NZ Technology curriculum (Years 0 to 10 content still draft). Term plan artifact: https://claude.ai/artifact/BpfsFTPMdvokmKHN3b3RbJ

### 5.12 Multi-school backend design (3 to 4 Dec)
Cloudflare Worker + D1. Composite foreign keys stop cross-school links. Keys stored as SHA-256; PINs PBKDF2-SHA256 100000 iterations with a salt per student (needs Workers Paid CPU). Self-join waits for teacher approval; max 100 pending per school; caps 30 teachers, 600 students per school. Analytics stores events only, no names or free text. Roster options: CSV (first), paste, self-join, later school SSO; direct database link not recommended.

### 5.13 Cloudflare plan (4 Dec)
One account runs everything: Worker with static assets (site + API), D1 (fm-staging, later fm-live), R2 (files and the backup), Turnstile on sign-up, Rate Limiting binding, Access in front of the owner panel, Workers Logs and alerts. About US$5 a month plus a domain. Camera and tracking stay on the device, never sent to a server. Full steps: claude/cloudflare-setup-checklist-04dec.md.

### 5.14 Privacy
No camera video, sound, names or emails leave the device for the Studio. Agreement screen live since 4.8. Before real students: school version of the agreement, privacy statement for Hamilton Christian School, overseas storage wording checked, delete-by-request tested.

---------------------------------------------------------------------
## 6. SKILLS IN HIS CLAUDE ACCOUNT (checked from this session's skill list, 4 Dec)
---------------------------------------------------------------------
### 6.1 Keep ON for this project (short list)
- Building the app: typescript-best-practices, typescript-patterns, vite, vite-patterns, threejs-production-patterns, hand-gesture-ux-principles, frontend-accessibility, ui-ux-engineering, webapp-testing, database-design, verification-before-completion, systematic-debugging, github-pr-workflow
- Learn pages: story-resource-designer, story-lab-html, saboteur-fault-cards, electron-journey-comics, electronics-curriculum, arduino-open-teaching-sources, arduino-beginner-sensor-projects, arduino-engineer, esp32-pitfalls, circuit-analysis-expert, quiz-generator, lesson-plan-builder
- Models and characters (only when doing them): blender-hardsurface-modeling, blender-character-rigging, blender-animation, blender-render-automation, motion-design

### 6.2 Everything else saved (by group)
- Electronics and making: motor-robot-control, firmware-architecture, pcb-design-review, kicad-pcb-schematic-layout, embedded-stm32, arm-cortex-microcontrollers, verilog-fpga-digital-design, vlsi-cadence-flow, robot-hardware-traps, ros2-expert, led-cube-4x4x4-arduino, microcontroller-platforms-repos, mechatronics-motion-robotics-repos, electronics-creative-problem-solving, triz-contradiction-thinking, cnc-gcode-machining, laser-cutting-safety-basics, 3d-printing-basics
- Teaching: rubric-builder, differentiated-instruction, classroom-assessment-analyst, teach-plainly, practicum-pdf-pack-delivery, pte-ielts-2026-content, plus the plugin sets education-agent-skills (about 150 skills), easedup, guide-instructional-design, learn, tutor
- Web and front end: react-engineering, tailwindcss, fullstack-developer, ux-design-principles, nextjs-app-router, gsap (reference only), design-taste-frontend, frontend-design, frontend-slides, web-design-toolkit, premium-website-workflow, premium-website-repo-library, scroll-image-sequence-animation, scroll-3d-website-prompts, ai-website-toolchain-setup, fullstack-dev-prompt-patterns, architecture-designer, ui-canvas, website-design plugin
- Media: video-editor, video-making, processing-video, processing-images, pillow-pro, image-pipeline-debugging, opencv, manim, slack-gif-maker
- Code quality and process: tdd-red-green-refactor, test-driven-development, implementation-plan-writer, writing-plans, executing-plans, debugging-strategies, error-resolver, find-bugs, code-review-checklist, code-review, multi-reviewer-patterns, lint-and-validate, karpathy-guidelines, agent-skills-router, fable-operator, project-manager, creative-thinking, brainstorming, grill-me, python-best-practices, bash-shell-scripting, plus the agent-protocols and engineering plugins
- Business and marketing: write-business-plan, sales-pitch-narrative-dunford, sales-pitch-deck-structure, social-media-strategy, data-analysis-method, financial-statements-builder, business-analytics-kpis, cold-email-outreach, phone-cold-calling-playbook, icp-research, scholar-tech-prospect-dossier, the full marketing set (copywriting, seo-audit, ads, pricing, launch and more), clinic-website-builder, barbershop-website-trends, real estate skills
- Token saving: llm-token-saving-tools, token-optimizer, caveman, caveman-compress, compress-memory-file, thinwindow
- Built-in: docs, xlsx, pptx, pdf, docx, skill-creator, deep-research, artifact-emulator
Where to find more: https://skillsdirectory.com/skills?q=<keywords> (read each skill fully before saving; check its licence). How skills turn on: Settings, Capabilities, Code execution must be on; each skill has its own switch.

---------------------------------------------------------------------
## 7. HOW TO RUN THINGS (exact commands)
---------------------------------------------------------------------
On his laptop, PowerShell, in C:\Temp\fl-push (pull first: `git pull`):
- Studio build: `npm install` then `npm run typecheck` then `npm run build`
- Learn tests: `node tools\learn-tests\test_learn.mjs` (needs a local server; see tools\learn-tests\README.md)
- Backend checks: `cd tools\learn-backend`, `npm install`, `python scripts\check-v2.py`, local Worker then `node scripts\test-v2.mjs` (see README.md there)
- Staging deploy (needs his yes): `npx wrangler secret put ADMIN_SECRET --env staging -c wrangler-v2.toml` then `npx wrangler deploy --env staging -c wrangler-v2.toml`
In a Claude cloud workspace: `git clone https://github.com/singholinilabs/functions-lab` (public, read works without access); to push, attach the repo with push access first; open PRs with `gh api repos/singholinilabs/functions-lab/pulls -f title=... -f head=BRANCH -f base=main -f body=...`.
Device test: open the live Studio with `?test=1`, use it for 10 s with gestures on, press Copy results, paste into chat.

---------------------------------------------------------------------
## 8. OLDER OPEN ITEMS (still true)
---------------------------------------------------------------------
- Stage 0 (Claude Code era): batch 1 needs a v3 rerun; lock file stale; FILE-MAP rows missing; D8 not written into docs\decisions.md; Vosk and hand_landmarker licence notes; branch v2-stage-0 not created. Low priority now.
- Collector: GITHUB_TOKEN not set.
- Pinehurst school laptop: camera on but no hand found (2 Dec), suspected school filter; never resolved.
- OpenCode Go tool-call tests never run (OMNIROUTE work, separate).
- Brain Lens idea (face expression to a 3D brain, labelled as simulation) researched, not built.

---------------------------------------------------------------------
## 9. START PROMPT FOR A NEW CHAT (paste this)
---------------------------------------------------------------------
Kia ora Claude. Read the project doc claude/MASTER-HANDOFF-functions-lab-04dec.md fully before anything else. Follow section 0 rules exactly, including the backup rule. Then clone singholinilabs/functions-lab, run git log -5 and git ls-remote, and tell me in 5 short lines what you understood and anything that differs from the MASTER doc. Then ask me which item in section 3.4 or section 4 to do first. Do not build, deploy or change anything until I say yes.

---------------------------------------------------------------------
## 10. CHANGE LOG OF THIS DOCUMENT
---------------------------------------------------------------------
- 4 Dec 2026 23:45: created. Laptop folders listed live; GitHub state checked live (main 7d18638, PR #40 open). Backup rule added at his request.

---------------------------------------------------------------------
## 12. WHICH OLDER DOC HAS THE DETAIL
---------------------------------------------------------------------
| Topic | Project doc |
|---|---|
| Latest session (camera boost 4.20, staging, Term 2) | claude/handoff-04dec-late-camera-boost-staging-term2.md |
| Review fixes and integration plan | claude/handoff-05dec-review-fixes-and-integration-plan.md, claude/code-review-learn-pages-04dec.md |
| Backend tracker (steps 1 to 12) | claude/backend-v2-multischool-plan-03dec.md (status board older than this doc), claude/backend-d1-worker-setup-03dec.md (v1) |
| Lag | claude/lag-brief-and-platform-roadmap-04dec.md, claude/lag-fix-plan-04dec.md, claude/lag-measurements-log.md |
| Cloudflare | claude/cloudflare-setup-checklist-04dec.md |
| Learn pages style | claude/learn-pages-style-guide-year9-10-03dec.md, claude/arduino-ar-vr-source-directory-03dec.md |
| Kit, characters, design, skills, Robotics Lab, name | claude/FABLE-HANDOFF-kit-3d-models-and-studio-30nov.md |
| Studio versions 4.12 to 4.19 | claude/handoff-02dec-*.md, claude/handoff-01dec-*.md |
| Studio 4.0 to 4.3, collector, test setup | claude/studio-v4-launch.md, claude/handoff-30nov-studio.md |
| Research 30 Nov | claude/feasibility-lag-models-typescript-competitors-30nov.md, claude/studio-overhaul-research-30nov.md, claude/studio-speed-research-30nov.md, claude/in-app-arduino-compiler-research-30nov.md, claude/design-motion-characters-artlist-research-30nov.md, claude/uno-kit-3d-library-plan-30nov.md, claude/component-library-and-brain-lens-brief-30nov.md |
| Agreement | claude/user-agreement-draft-30nov.md |
| Stage 0 and routing (separate work) | claude/stage0-status-29nov.md, claude/OMNIROUTE-runbook.md |
