# MASTER STATUS: Functions Lab / Function Machines Studio (Sparkhand)
Written 5 Dec 2026, 00:50 NZ, by Claude Opus 5.5 for Parminder Singh.
This ONE document replaces claude/MASTER-HANDOFF-functions-lab-04dec.md and claude/MASTER-HANDOFF-update-05dec.md as the place to start. Those two still hold detail (research notes, older folders); where they differ, THIS document wins.
GitHub state at 01:12: main = 87cbbc3. PRs #44, #45, #46 all merged by him (01:09). Pages deploy success. Live checked 01:11: Learn index shows 4 Year 9 terms, Term 4 lab loads (night reads 93, licence footer, no console errors); Studio 4.20 collector: sent 4, 0 waiting, no error. 01:14 he merged PR #48 (main 337e17e). 01:30 he merged PR #49 (Y10 T1 live, checked 01:33, collector sent 4, 0 waiting). 01:45 he merged PR #50 (Y10 T2 live, checked 02:10). PR #51 (4.21) and PR #52 (makeover options, main 432be33) merged. 09:31: PR #53 Studio 4.22 MERGED (main cf5255e), Pages deploy success; WebFetch 09:35 shows version 4.22 live and v3/bench/ loads. NOT YET DONE: R2 backup of 4.22 (his laptop), interactive live check of the Lessons tab and collector check (need a browser; Claude's built-in browser runs only while his desktop app is open). He is away from the computer until about 17:30 NZ on 5 Dec (watching cricket); a new chat continues with work that needs no laptop.

Copies: claude.ai Project (claude/MASTER-STATUS-05dec.md) and GitHub (docs/handoff/2026-12-05-MASTER-STATUS.md, by PR). Cloudflare R2: bucket singholini-backup. First backup 5 Dec 01:09: folder 2026-12-05_0109/docs-handoff (3 files, 0 failed). Second backup 01:12 with -Extra site\learn: folder 2026-12-05_0112, 57 files, 0 failed. Third backup 01:27: 2026-12-05_0127, 60 files (incl. Y10 T1). After each merge run: powershell -ExecutionPolicy Bypass -File tools\backup\backup-to-r2.ps1 -Extra "C:\Temp\fl-push\site\learn"

---------------------------------------------------------------------
## 0. RULES FOR ANY MODEL (no exceptions)
---------------------------------------------------------------------
1. Start every reply with a short greeting. Plain short words. NO em dashes anywhere (UI text, emails, docs, code comments shown to users).
2. MEMORY AND SYNC (his rule, 5 Dec 00:47): update memory every single time he tells you something (a fact, a decision, a folder, a preference). Keep the chat, the project docs and memory in step. Before asking him anything, check memory and the project docs first. Never ask him something the notes already answer (5 Dec mistake: asked where the backend folder was; it was in the MASTER doc).
3. Never push to main. Branch, pull request, he merges. Never change studio-v3.2. Never delete, move or rename his files without his explicit yes. New files only in NEW folders.
4. No keys, tokens or passwords in chat, files, commits or logs. If he pastes one, tell him to replace (rotate) it. Secrets are typed only into wrangler's own prompt.
5. Downloads only from npm, pip or official vendor sites. Repo code only MIT, BSD, ISC, Apache-2.0 or CC0 (rule D8). One exception: startabit avr-gcc-wasm compiler (his permission, 30 Nov). No GSAP in the repo. Lenis allowed.
6. Original characters only. No existing mascots or brand names.
7. Research and decide yourself. Ask him only about legal, money, deletion, or a rule conflict. He dislikes being asked to choose every add-on.
8. Tests before and after every change. Rerun a failing suite 3 times before calling it unsteady. NEVER say something passed if you did not run it. Always say what was NOT tested.
9. After any site/v3 change: npm run build, bump version and test strings, update CHANGELOG.md. After every merge: live check plus Cloudflare collector check (sent goes up, queued 0, no error).
10. He runs laptop commands himself. Give COMPLETE copy-paste commands or scripts with the exact folder (he does not know folder paths; you must). Then ask for the real output before the next step.
11. Learn pages and teaching resources: highly interactive, colourful, story based. Load the story skills first and SAY which skills you used.
12. When he asks which skills a task needs: a SHORT list of only those (he turns the rest off; never uninstall).
13. Licence everywhere: "© 2026 Parminder Singh. All rights reserved." No Creative Commons on anything new.
14. BACKUP RULE: every piece of work in BOTH GitHub (code by PR, docs in docs/handoff/) and Cloudflare R2 (bucket singholini-backup). A session is not done until both copies exist, or the doc says which is missing.
15. End of session: update this MASTER STATUS doc (project and repo), update memory, give a start prompt.

---------------------------------------------------------------------
## 1. WHAT THE PROJECT IS
---------------------------------------------------------------------
A browser app where students learn electronics and Arduino with their hands in front of a webcam (MediaPipe hand, face and body tracking, all on the device), a 3D workbench, a real Arduino compiler in the browser, 12 original cartoon characters, a Learn platform (Year 9 and Year 10 story labs) and a multi-school backend on Cloudflare. Owner: Parminder Singh, Singholini Labs. Working name Sparkhand (not registered). First school: Hamilton Christian School (not Pinehurst). Charlene saw it on 4 Dec and is keen; her Year 9 and 10 term plans go into the platform.

---------------------------------------------------------------------
## 2. WHERE EVERYTHING IS
---------------------------------------------------------------------
| What | Where |
|---|---|
| THE CODE (source of truth) | GitHub https://github.com/singholinilabs/functions-lab , branch main (cf5255e on 5 Dec 09:31) |
| Live Studio | https://singholinilabs.github.io/functions-lab/v3/ (version 4.22 live; 4.23 and 4.24 in PRs #58 and #63) |
| Live Learn | https://singholinilabs.github.io/functions-lab/learn/ |
| HIS LAPTOP CLONE (run all commands here) | C:\Temp\fl-push   (backend: C:\Temp\fl-push\tools\learn-backend). Always `git pull` first. |
| OLD clone, do not build or push from it | C:\Users\Admin\OneDrive\Desktop\Freelance HQ\FunctionsLAb\functions-lab (holds his working folders: studio-v2, studio-v3.2 READ ONLY, studio-typescript-30nov = his "where we are working" folder, test layers tests-4.11 to tests-4.19) |
| Usage collector | https://fms-collector.singholini-labs.workers.dev , D1 `fms` |
| Staging database | Cloudflare D1 `fm-staging` (region OC, id 952566e3-08a2-4000-b70d-499ec4b20724, not a secret), schema-v2 loaded (11 tables) |
| Cloudflare account | Singholini.labs@gmail.com (wrangler login done on his laptop) |
| Claude Project docs | claude.ai Project "FreeLLMAPI/OMNIROUTE", folder claude/ |
| Laptop | Windows, device desktop-d0lrm14, user Admin. Real Desktop is C:\Users\Admin\OneDrive\Desktop. Claude's desktop bridge only reaches some test folders, NOT C:\Temp\fl-push. |

Repo map: site/v3 (Studio, built from src/v3 TypeScript), site/learn (Learn index, curriculum.json, story labs y9t1-kowhai-street, y9t2-pixel-arcade, y9t3-rimu-ridge, old plain pages year9-term1, year9-term2 kept), tools/learn-build (story lab engine: engine.js, engine.css, print.js, build_lab.py, terms/*.js and *.teacher.js), tools/learn-tests, tools/learn-backend (Worker v2, schema-v2.sql, wrangler-v2.toml with [env.staging]), tools/v3-tests (test_v420.mjs), tools/collector, docs/handoff.

---------------------------------------------------------------------
## 3. WHAT IS DONE (to 5 Dec 01:15)
---------------------------------------------------------------------
### 3.1 Studio (all live)
4.0 to 4.9: collector, home, gesture school, theme, test mode ?test=1, hand feel, offline copy, agreement screen, phone fixes. TypeScript and Vite move. 4.10 in-app Arduino compiler. 4.11 Kit parts page (39 models). 4.12 to 4.14 cast of 12. 4.15 dance party, 14 TENZ projects, chip page. 4.16 to 4.17 Nano, Mega, ESP32, Pico boards with silkscreen. 4.18 cast round 4. 4.19 whole-body dance.
4.20 (PR #38): Low light boost (camera-boost.ts measures fps and brightness, tries manual exposures, keeps the fastest bright one, watches the light, always restores automatic), speed limit, Doctor fixes. test_v420 44/44.
Old Studio suite on 4.20 (run 5 Dec in the cloud from his laptop test folders): 584 passed; test_v412 has 3 hover-animation fails that also fail on 4.19 (likely headless, not proven).

### 3.2 Learn platform
- PR #37 site/learn and backend move. PR #40 plain Term 2 missions 3 to 6 (merged; now superseded by the story lab). PR #41 master handoff doc.
- PR #42 and #43: STORY LABS (one offline HTML per term built by `python3 tools/learn-build/build_lab.py`). Each chapter: story bubbles, Predict (veils the test), Whakamātau simulation with live code highlight, Saboteur case (Rangahau: Look, Measure, Print, Change, cause, CASE CLOSED), code lock (fill the gap or put in order) that unlocks the next chapter, badge, build log, remix. Ira electron comics. Skill tree. Teacher toggle. Printable cases.html; teacher.html holds the fault keys (never in learner files).
- Year 9 Term 1 Kōwhai Street after dark (no board first): loop, LED and resistor, LDR divider, BC547 switch, 555 flasher, dairy alarm. Tests 79/79.
- Year 9 Term 2 Pixel Arcade (Uno coding). Tests 73/73.
- Year 9 Term 3 Rimu Ridge Fun Park (make it move): Wake up Tua (servo pulses 544 to 2400 µs), Spin the teacups (transistor, diode, shared GND), Are you tall enough? (systems and failure plans), Butterfly house vent (TMP36, hysteresis 26/24), Who is the ride for? (interview Aiko, testable brief), Opening-day inspection (20 runs, brown-out fix). Cast: Mere, Jonah, Aiko, Sefa, Tua the tuatara, Ira. Tests 77/77. Live.
- test_learn 75/75 (expects 3 Year 9 term cards).
- PR #46 (MERGED 01:09, live): Year 9 Term 4 Harbour Night Market story lab (y9t4-harbour-night-market): Light the lanterns (LDR + PWM), Keep the ice blocks cold (TMP36 + RGB, int maths bug), Count the crowd (debounce, pull-down), Power for every stall (5 V budget, pack, shared GND, diode), Share it safely (online safety, credit), Expo night boss (millis vs delay, LCD pins). Cast: Hana, Tavita, Mei, Wiremu, Kina the lantern sea urchin, Ira. Comics: PWM, pull-down. test_lab_y9t4 92/92; test_learn 83/83 (now 4 term cards); T1 79, T2 73, T3 77, test_term2 29. Local test server needs a root favicon.ico or every suite shows one 404 fail.

- PR #49 (MERGED 01:30, live): Year 10 Term 1 Te Whare Atamai (y10t1-te-whare-atamai, ESP32): Meet the new brain (3.3 V, safe pins, ADC2 and Wi-Fi), Is Nana warm enough? (12-bit ADC, analogReadMilliVolts), A breeze for summer (L293D, IRF520 at 3.3 V, ledcAttach core 3), Nana's mood lamp (LEDC RGB), Who opened the door? (Wi-Fi reconnect and alert queue, GPIO 35 no pull-up), boss: sensor that sleeps all winter (deep sleep, RTC_DATA_ATTR, 203 days). Cast: Nana Huia, Kahu, Sina, Ana, Bubbles the talking jug, Ira. test_lab_y10t1 96/96; test_learn 91 (5 term cards); all other Learn suites pass. Not checked on a real ESP32.

- PR #50 (MERGED 01:45, live): Year 10 Term 2 Te Whare Atamai 2: the whare that cares (y10t2-whare-that-cares): Words on the wall (LCD, RW to GND), Warm mornings cool nights (configTzTime NZ zone, daylight saving), A safe switch (4N35, 220 ohm = 9.5 mA), Steady numbers (moving average, alpha 0.3), The whānau dashboard (home Wi-Fi, password, handleClient), boss: a week without a hiccup (String heap loss vs snprintf buffer, task watchdog). Comics: LCD 4-bit, optocoupler. test_lab_y10t2 93/93; test_learn 99 (6 term cards); all suites pass.

### 3.2b Studio 4.21 (PR #51, open, 02:15)
- His feedback 01:45: lots of lesson resources, but not much visible change in the app. Answer: the story labs now appear INSIDE the Studio: Lessons tab gets "Story labs: Years 9 and 10" at the top (src/v3/studio-learnhub.ts reads site/learn/curriculum.json and each lab's localStorage fmlab_<unit>; Start/Carry on opens the lab in the Studio iframe; Full page link; planned terms "Coming soon"), Home gets a Story labs card first. Version 4.21.
- Makeover sample screen: site/v3/samples/makeover-home.html (live after merge at /functions-lab/v3/samples/makeover-home.html). Thick outlines, cream, story colours, today's mission, worlds map, badges. WAITING FOR HIS YES before restyling the Studio.
- Tests: test_v421 19/19 (2 runs); test_v420 passes 2 of 4 runs, the failures are fake-camera timing and also fail on unchanged main 3 of 3 on the 2-core test machine.

### 3.2c Makeover and Studio 4.22 (5 Dec 02:06 to 09:00)
- His asks 02:06: creative storyline options; teacher gives each class access to terms (only open terms clickable); each term is 10 weeks; dig into every term; check Y10 T3 and T4; engineering design process throughout.
- PR #52 (merged): sample pages in site/v3/samples/ (index.html lists all): round 1 (6 worlds), round 2 (town, inbox, lair, current, radio, binder), electronic (mainboard, breadboard, schematic), breadboard family b1-b6 (b6 Night Bench: WebGL bench with bloom, per-term hardware, hologram locks, unlock animation; three.js 0.187 post-processing vendored in site/v3/vendor/three-post, MIT, kept out of offline cache), UX options u1-u4 (Today, Wire Path, Workbench, Planner, each about 3 KB).
- He liked the breadboard theme, then the 3D bench, then asked about weight (answer: three.js about 410 KB gzip already cached by the Studio, real cost is GPU; plan: flat first, 3D only on request), then asked for UX-led options and CHOSE (08:29) the combined recommendation: Today as Lessons home, Wire Path on phones, Planner as "See the whole term", 3D bench optional. Asked for a good palette.
- Name ideas he raised: Lil Sparks / Lil Spark / Lil Nets. Advice given: Spark is a major NZ telco brand (legal risk, his call, IPONZ search), "Lil" may feel young; suggested Ohm Town (top), Ira's Workshop, Kitset Lab, Pin 13, The Current. No decision yet.
- PR #53 (MERGED 09:31, live, branch learn-home-v422): Studio 4.22. src/v3/studio-learnhub.ts rewritten: Today card (next chapter from fmlab_<unit>), 10-week path (vertical wire path at 600 px and under), whole-term planner (30 lessons), terms list with teacher locks from localStorage fm_term_access (no list = all ready terms open), site/v3/bench/index.html (3D bench on real data, loaded only on request). Story lab engine: #plan Term map and #project Design project (journal + test table saved per device), T.project brief in all 6 term files, docs/curriculum/ten-week-term-plans.md. Palette: board #f7f8fa, ink #16202a, soft #56636f, red #d7263d, blue #1b6ca8, yellow #f2c14e, green #237a30 (+ dark variants). Backup script now accepts -Extra a,b,c relative to the repo (untested, no PowerShell in cloud). Tests: test_v422 37/37, test_v421 19/19, test_v420 44/44, all 8 Learn suites pass, typecheck clean.
- Backup 08:56 (folder 2026-12-05_0856): only the 3 handoff docs; his -Extra list was skipped (script bug, fixed in PR #53).

### 3.3 Backend and Cloudflare
- Backend v2 (PR #36 review fixes, local tests 51 passed). Levels: owner (ADMIN_SECRET) > school admin > teacher > student (school code + student ID + PIN).
- Cloudflare: wrangler login done; fm-staging created and schema loaded (PR #39 staging config).
- 5 Dec 00:49 (his PowerShell output, in C:\Temp\fl-push after git pull to a20becd): ADMIN_SECRET set (wrangler created the Worker), staging Worker DEPLOYED: https://function-machines-api-v2-staging.singholini-labs.workers.dev (version 4f34ff37-13fe-4357-b7c7-dc47e9256aa8, bindings DB = fm-staging, ALLOWED_ORIGIN = https://singholinilabs.github.io, cron 17 3 * * *). Wrangler 4.170.0 (4.171.0 available).
- Wrangler warning fixed by PR #45. Redeployed 01:09 (version 6dce9636-a237-4c67-94b3-91c9e94cfdf9). Wrangler now prints a note that Preview URLs are off: that is on purpose, ignore it.
- Claude's cloud workspace cannot reach workers.dev (proxy blocks it); live checks are his PowerShell.
- R2: first try failed (code 10042, R2 not enabled). He enabled R2 and at 01:05 created bucket singholini-backup (Standard class).
- 01:05 stranger check: GET /v2/owner/schools with no login gave 403 (the Worker returns 403 "forbidden" for missing owner auth, src/worker-v2.js line 119). Strangers are refused.
- PR #45: [env.staging] workers_dev = true, preview_urls = false (backend tests 51/51 before and after); new tools/backup/backup-to-r2.ps1 (uploads docs/handoff, plus any -Extra folders, to a dated folder in the bucket; read only; not yet run).

### 3.4 Decisions he made (5 Dec)
- All Learn material rebuilt with the story skills (done for Year 9 Terms 1 to 3).
- Themes: Y9 T1 Kōwhai Street, T2 Pixel Arcade, T3 Rimu Ridge Fun Park, T4 Harbour Night Market (proposed by Claude; build next). Year 10 T1 to T2 Te Whare Atamai (smart home, ESP32), T3 to T4 Kaitiaki Rangers (conservation, own design).
- Licence: all rights reserved everywhere.
- Studio gets a story makeover: wording, story AND new look. Not started; show a sample screen first.

---------------------------------------------------------------------
## 4. WAITING ON PARMINDER (exact steps)
---------------------------------------------------------------------
DONE 5 Dec 00:49: git pull, ADMIN_SECRET, staging deploy (see 3.3). DONE 01:05: R2 enabled, bucket created, 403 check.
DONE 01:09: redeploy and first backup (output above in 3.3). For reference, the commands were:
```
cd C:\Temp\fl-push
git pull
cd tools\learn-backend
npx wrangler deploy -c wrangler-v2.toml --env staging
cd C:\Temp\fl-push
powershell -ExecutionPolicy Bypass -File tools\backup\backup-to-r2.ps1
```
Claude Project docs are not on the laptop yet, so the R2 copy is docs/handoff only (Project docs are copied there by PR when they matter).
OLD (done):
1. Turn on R2: dash.cloudflare.com, log in as Singholini.labs@gmail.com, left menu R2 Object Storage, follow the "enable" or "purchase R2 plan" steps (free tier is 10 GB; it may ask for a card; that is a money decision for him). Then in PowerShell:
```
cd C:\Temp\fl-push\tools\learn-backend
npx wrangler r2 bucket create singholini-backup
```
2. Check the Worker refuses strangers (PowerShell, any folder):
```
try { Invoke-WebRequest -UseBasicParsing https://function-machines-api-v2-staging.singholini-labs.workers.dev/v2/owner/schools } catch { $_.Exception.Response.StatusCode.value__ }
```
Expected: 401 (or 403).
Also waiting: ?test=1 camera readings (dim and lamp, phone, school laptop); save the three skill footer cards (all rights reserved); decisions on domain, Workers Paid (about US$5 a month, needed for PIN hashing), Hamilton Christian School student system (KAMAR, Edge, eTAP, Hero, FACTS), Sparkhand trade mark search, theme colours; physical kit checks (LDR marking, capacitor packet, 4N35 count, servo label, potentiometer, tilt sensor).
Note: a script staging-deploy.ps1 was sent on 5 Dec; it searched only his user folder and would MISS C:\Temp\fl-push. Do not use it.

---------------------------------------------------------------------
## 5. NEXT WORK, IN ORDER
---------------------------------------------------------------------
1. DONE: 403 check, toml fix, redeploy, first R2 backup.
2. DONE and LIVE (PR #46): Year 9 Term 4 Harbour Night Market. Live and collector checks passed 01:11.
0. WHEN HE IS BACK (after merging #58 to #63), in PowerShell, one block at a time, sending the output each time:
   cd C:\Temp\fl-push ; git pull
   cd tools\learn-backend ; npx wrangler d1 execute fm-staging --remote --config wrangler-v2.toml --env staging --file schema-v2.sql
   npx wrangler deploy -c wrangler-v2.toml --env staging
   cd C:\Temp\fl-push ; powershell -ExecutionPolicy Bypass -File tools\backup\backup-to-r2.ps1 -Extra site\learn,site\v3,site\teach,site\school,site\owner,docs
   Then live checks: Studio 4.24 Home (Today strip), Lessons tab sign-in card, /teach/, /school/, /owner/ pages load, a lab chapter; collector check. The R2 backup is the one copy missing for all of today's work.
0-old. PR #53 MERGED 09:31. Earlier plan for 4.22 (superseded by the block above): git pull; powershell -ExecutionPolicy Bypass -File tools\backup\backup-to-r2.ps1 -Extra site\learn,site\v3\bench,docs\curriculum ; then live check (v3 Lessons tab Today card, bench) and collector check.
0a. While he is away (no laptop needed): build 0b and 3 below on branches, open PRs, keep tests green, update this doc and memory. Do NOT ask him to run anything until he says he is back.
0b. DONE: PR #55 MERGED 10:05: class_terms table (closed by default), GET/POST /v2/teacher/class/terms, GET /v2/student/terms. test-v2 70/70 on 3 fresh runs (was 51). After merge (his laptop, C:\Temp\fl-push): git pull; cd tools\learn-backend; npx wrangler d1 execute fm-staging --remote --config wrangler-v2.toml --env staging --file schema-v2.sql; npx wrangler deploy -c wrangler-v2.toml --env staging. The Studio calls the student route only once student sign-in exists (backend step 4).
3. Year 10 Terms 1 and 2 DONE and live. Term 3 Kaitiaki Rangers PR #56 MERGED 10:05: y10t3-kaitiaki-rangers, test_lab_y10t3 97/97, test_learn 107 (7 term cards). Skills: esp32-pitfalls, saboteur-fault-cards, story-lab-html, story-resource-designer, electron-journey-comics. Term 4 Kaitiaki Rangers 2 (own design, 6 skill clinics) PR #57 MERGED about 10:25: y10t4-rangers-own-design, test_lab_y10t4 99/99, test_learn 115 (8 term cards); engine gained optional weeks/termNote/planNote/projectWeeks. ALL Year 9 and Year 10 terms are now built. Was: Year 10 Terms 3 and 4 Kaitiaki Rangers (T3 chapters planned in docs/curriculum/ten-week-term-plans.md; T4 own design with skill clinics). Use electronics + story skills, name them up front.
3b. TODAY'S CLOUD LIST (his ask 10:18, all six, sign-in first; 10:39: always use the latest skills): (1) Student sign-in DONE as PR #58 (branch studio-signin, OPEN): Studio 4.23 'Your class' card, terms from GET /v2/student/terms into fm_term_access, POST /v2/student/logout, test_v423 34/34 on 12 runs against real wrangler dev, backend 75/75. After merge: redeploy staging Worker. (2) Teacher portal DONE as PR #59 (branch teacher-portal, stacked on #58): site/teach/ (classes, terms, CSV roster import with PIN slips, new PIN, unlock, join approvals, join code) and story labs now send finished chapters for signed-in students; test_teach 34/34 on 13 runs. (3) School admin and owner pages DONE as PR #60 (branch admin-portals, stacked on #59): site/school/ (sign-up, summary, teachers, new key) and site/owner/ (approve or pause schools, usage); new routes POST /v2/admin/teacher/key, GET /v2/admin/summary, GET /v2/owner/usage; test_admin 29/29 on 10 runs, backend 83/83. MERGE ORDER: #58, then #59, then #60, then redeploy the staging Worker. (4) Security pass DONE as PR #61 (branch security-pass, stacked on #60): CSP on all labs and portals (blocks injected scripts), portals refuse frames, owner secret guesses limited, nosniff; report docs/security/2026-12-05-security-pass.md (open: Studio CSP after Cloudflare move; token in localStorage accepted); test_security 13/13, backend 87/87. MERGE ORDER NOW: #58, #59, #60, #61. (5) Privacy statement draft DONE as PR #62 (docs only, independent): docs/privacy/2026-12-05-privacy-statement-draft.md, placeholders [contact email], [school name], [date in force]; lists gaps to build before real students (delete student/class, old usage events, school leaving, confirm Ask AI provider). (6) Studio makeover step 1 DONE as PR #63 (branch home-makeover, stacked on #61): Studio 4.24 Home in the breadboard look, Today strip, cards in Learn/Build/Connect groups; test_v424 16/16. Next makeover steps: tab bar, Missions and Lessons screens. FULL MERGE ORDER: #58, #59, #60, #61, #63 (and #62 any time). Skills: web-app-security-review, workers-security-review, playwright-test-loop. test_v420 'doctor ... frozen' check is flaky on main too.
4. Studio 4.21 (PR #51): story labs inside the Studio; after merge: live and collector check. Studio story makeover: sample screen made (samples/makeover-home.html), waiting for his yes, then build (skills: creative-thinking, design:ux-copy, copy-editing, story skills, frontend-accessibility).
5. Backend steps 3 roster import, 4 student sign-in, 5 to 8 teacher, school admin, owner and analytics portals, 9 security pass, 10 live deploy, 11 privacy statement.
6. Add the old Studio tests to the repo (tools/v3-tests).
7. Lag plan (one change at a time, measured): one frame in flight, canvas copy A/B, 1 Euro filter, draw caps, 30 min soak test.
8. Move the site to Cloudflare Workers static assets once a domain is chosen. Pilot with 3 students, then a class with Charlene.

---------------------------------------------------------------------
## 6. HOW TO RUN THINGS
---------------------------------------------------------------------
Cloud workspace: `git clone https://github.com/singholinilabs/functions-lab`; attach the repo with push access to push; open PRs with `gh api repos/singholinilabs/functions-lab/pulls -f title=... -f head=BRANCH -f base=main -F body=@file` (gh pr create gives a GraphQL 403).
Learn labs: `python3 tools/learn-build/build_lab.py`; tests: serve site at /tmp/pages/functions-lab with `python3 -m http.server 8795 --directory /tmp/pages`, then `CHROME=/usr/bin/google-chrome node tools/learn-tests/test_lab_y9t3.mjs http://127.0.0.1:8795/functions-lab/ /tmp/shots` (needs playwright-core in node_modules).
Studio: `npm install`, `npm run typecheck`, `npm run build`.
Laptop (his): everything in C:\Temp\fl-push after `git pull`.

---------------------------------------------------------------------
## 7. SKILLS
---------------------------------------------------------------------
Keep ON for this project:
- Learn labs: story-resource-designer, story-lab-html, saboteur-fault-cards, electron-journey-comics, electronics-curriculum, creative-thinking, arduino-engineer, esp32-pitfalls (Year 10), circuit-analysis-expert
- App and makeover: typescript-best-practices, vite, threejs-production-patterns, hand-gesture-ux-principles, frontend-accessibility, ui-ux-engineering, design:ux-copy, copy-editing, webapp-testing, verification-before-completion, github-pr-workflow
- Backend: database-design, systematic-debugging
- Blender work only when needed: blender-hardsurface-modeling, blender-character-rigging, blender-animation, blender-render-automation
Everything else in his account stays saved but can be turned off (full list in claude/MASTER-HANDOFF-functions-lab-04dec.md section 6). Find more at https://skillsdirectory.com/skills?q=<keywords>.
Used tonight (5 Dec): creative-thinking, story-resource-designer, story-lab-html, saboteur-fault-cards, electron-journey-comics, electronics-curriculum. Year 10 Term 1 (01:30, his rule: electronics skills too, named up front): esp32-pitfalls, arduino-engineer, circuit-analysis-expert, motor-robot-control, electronics-curriculum, story-lab-html, story-resource-designer, saboteur-fault-cards, electron-journey-comics. Term 4 (01:15): story-lab-html, story-resource-designer, saboteur-fault-cards, electron-journey-comics, electronics-curriculum.

---------------------------------------------------------------------
## 8. RESEARCH (short; detail in the 4 Dec MASTER section 5)
---------------------------------------------------------------------
Feasibility: MediaPipe runs in the browser, no training or VPS needed. Competitors: Tinkercad, Wokwi, PhET; our gap is webcam hands + 3D kit workbench + real compiler + teacher layer. Lag: camera driver was the first limit (10 fps in room light, 29.7 with manual exposure, fixed in 4.20); hand model 35 to 48 ms per frame on his Intel HD 620. Compiler: startabit avr-gcc-wasm, GPL files kept separate with licence texts. Characters: cast of 12 kit-part characters. Design: own CSS eases, no GSAP. Backend: Cloudflare Worker + D1, PBKDF2 PINs, no student emails. Privacy: camera never leaves the device.

---------------------------------------------------------------------
## 9. START PROMPT FOR A NEW CHAT
---------------------------------------------------------------------
See the end of the chat of 5 Dec, or use:
"Kia ora Claude. Read the project doc claude/MASTER-STATUS-05dec.md fully before anything else and follow section 0 exactly, including the memory and backup rules. Clone singholinilabs/functions-lab and check git log -3. Tell me in 5 short lines what you understood. My laptop clone is C:\Temp\fl-push. Staging Worker and R2 bucket are ready (section 3.3). I am AWAY from my laptop (no commands from me) until I say I am back: do only cloud work (section 5 item 0a: teacher term access backend, then Year 10 Terms 3 and 4 Kaitiaki Rangers), open PRs, update this doc and memory. When I am back, give me the backup and live check steps (item 0). Run tools\backup\backup-to-r2.ps1 after each merge."

## 10. CHANGE LOG
- 5 Dec 2026 14:10: PR #62 privacy draft and PR #63 Studio 4.24 Home makeover step 1 opened. All six cloud tasks from 10:18 have PRs. Laptop steps listed in section 5 item 0.
- 5 Dec 2026 13:30: PR #61 security pass opened. Next: task 5 privacy statement draft, task 6 Studio makeover.
- 5 Dec 2026 12:50: PR #59 teacher portal and PR #60 school admin and owner pages opened (stacked on #58). Next: task 4 security pass.
- 5 Dec 2026 11:35: PR #57 merged; 10:16 he learned this chat is a new session, so not linked to the laptop; PR #58 Studio 4.23 student sign-in opened.
- 5 Dec 2026 11:00: he merged PRs #54, #55, #56 at 10:05 (main 1412fda). PR #57 Year 10 Term 4 opened. Still waiting for his laptop: 4.22 and Y10 T3 R2 backup, live and collector checks, fm-staging schema + redeploy for term access.
- 5 Dec 2026 10:40: PR #55 term access backend and PR #56 Year 10 Term 3 opened. 09:37 he left the laptop on and said Claude may use it with permission from his phone; at 10:00 the cloud chat had no link to the laptop (no device tools), so the 4.22 R2 backup and live checks still wait.
- 5 Dec 2026 09:35: PR #53 merged, 4.22 live (fetched). Backup and collector check wait for his laptop. New chat starts now.
- 5 Dec 2026 09:05: PR #52 merged; PR #53 Studio 4.22 Learn home open (not merged); backup script fix; he is away 10 hours.
- 5 Dec 2026 02:15: PR #50 live; PR #51 Studio 4.21 story labs hub + makeover sample.
- 5 Dec 2026 01:45: PR #49 live; PR #50 Year 10 Term 2; backup 60 files. Memory tracker continued in areas/functions-lab-status-05dec.md.
- 5 Dec 2026 01:30: PR #49 Year 10 Term 1; learn backup 57 files.
- 5 Dec 2026 01:13: staging redeployed, first R2 backup (3 files).
- 5 Dec 2026 01:12: PRs #44 to #46 merged, Term 4 live, collector OK.
- 5 Dec 2026 01:15: R2 bucket made, 403 check, PR #45 (toml + backup script), PR #46 (Year 9 Term 4).
- 5 Dec 2026 00:55: added his deploy output (Worker live, R2 needs enabling).
- 5 Dec 2026 00:50: created (replaces the 4 Dec MASTER and 5 Dec update as the starting point).
- 5 Dec ~13:30 (Opus, cloud): PR #68 (demo data + story routes, test-v2 99/99) and PR #69 (story dashboards on owner, school, teacher portals; includes #68; test_dashboards 20/20 x3). New tasks from the other chat's docs (research-accounts-portals-admin, research-student-home-3d-workbench, research-kit-parts-datasheets-affiliates): student 3D home bench (plain list only when 3D is off), public kit guide page with kits.json and suppliers.json (affiliate links blank until approved, disclosure line, no links in student screens), datasheet registry, KiCad coverage table (laptop step: kicad.org only). Laptop step added: after merging #68/#69, run the staging schema again (new tables school_plans, owner_costs).
- 5 Dec ~13:30: he merged #68 and #69 (main 39cde36). Chat handed off: START THE NEXT CHAT FROM claude/HANDOFF-opus-05dec-1330.md (state, laptop steps, decisions incl. board ladder Y9 Uno / Y10 ESP32 38-pin / Y11 Pico 2 W, no AI training crawlers, next tasks in order, exact cloud commands).
