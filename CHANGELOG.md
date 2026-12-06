# Changelog

## Version 4.48: shared devices, memory and offline copy fixes (6 December 2026)

**What.** Review findings M7 to M9, M11 and M13 from the 6 Dec codebase check, plus collector M6.

- **Shared Chromebooks (M13).** Signing out now also clears the story lab work saved on the device, so the next student starts clean. Lab work also remembers which signed-in student did it, and work saved under another student is never shown or sent as this student's.
- **Characters free their memory (M8).** A character that leaves Learn the moves or Dance Party now frees its GPU copies. On the Home stage, animation data is freed between line-ups.
- **Offline copy (M9).** The big files cache (3D engine, camera and voice models, compiler) is now named by a fingerprint of those files, so an upgrade never mixes a new engine file with old code. Lesson pages now come from the network first, with the saved copy only when offline, as the comment always said.
- **Activity log (M11).** Written every 30 seconds when the browser is idle, and whenever the page is hidden, instead of every 5 seconds on the main thread.
- **Collector (M6, M7).** Text from a device (where, version, bug code) can no longer put live mentions or links into GitHub issues. An oversized event is stored as short valid JSON marked "cut", so /stats and /export keep working.

**Not tested.** Real phones and Chromebooks, a real shared-device sign-out, and the live collector.

## Version 4.47: projector mode; the home bench locked-term message (6 December 2026)

**What.** Idea 5 from the 6 Dec creative ideas list, and the real cause of a flaky test.
- **Projector mode** (Settings, Hands): the teacher's one hand drives the Studio from across the room. One hand is used even if "One hand" is unticked, the hand pointer is 64 px with a white ring, buttons are at least 52 px with bigger text, the hovered item gets a thick outline, and each camera frame is read 640 px wide so a hand about 3 m away is still found. Remembered on this device. Keyboard and mouse still work.
- **Home bench:** when the 3D bench finished loading after a student tapped a locked chapter, its message replaced the explanation with different words. Both now say "Your teacher opens this term for your class." (This was why test_home failed now and then.)

**Tests.** New test_v447 8. test_home 49 (6 runs in a row), hands 24, v444 3, v421 19, focus 10, v446 6; axe clean on the Studio. Not tested: a real projector and a hand 3 m away, phones.

## Version 4.46: Android 3D contexts, dance music after a hidden tab, test fixes (6 December 2026)

**What.** From the codebase check of 6 Dec.
- **Studio (H6):** Dance party and Gesture school hand their graphics context back to the phone when they close and ask for it again on the next open (Android allows only a few at once, and the oldest one was dropped, so a 3D view went blank). The lighting is rebuilt when the context comes back.
- **Studio (H9):** after the tab was hidden, Dance party skips the beats it missed instead of playing them all at once.
- **Tests (M32 to M36):** new tools/learn-backend/scripts/run-tests.sh clears local limits before each server test file. The SEO check ignores lastmod dates (they come from git history). test_security fails if git cannot run. test_focus also checks that the real boxes use the focus rule. Tests read the Studio version from the source (tools/v3-tests/studio-version.mjs), so no more hand sweeps of version numbers. test_owner438 uses the NZ date; the Board Talk page has its icon (no console error).

**Tests.** New test_v446 6. run-tests.sh: test-v2 99, review 0512 10, 0612 9, 0612b 14, lows 7. test_focus 10, link 62 (0 errors), seo 242, owner438 39, security 13, music441 9, cast35 27, castclips 227, hands 24, home 49, v420 to v428, v437, v438, v444, wake 21. Not tested: phones (Android context limits), real cameras.

## Version 4.45: hand tracking fixes, Studio fixes, class server hardening (6 December 2026)

**What.** From the codebase check of 6 Dec (claude/REVIEW-06dec.md), all in one PR at Parminder's request.
- **Hand tracking (H1, H2, H3, H7, H8):** a pinch survives one missed hand frame (held 200 ms), and the click point is used only at the start of a pinch, so parts no longer drop mid-drag or get pressed twice. Gestures start and end on time in milliseconds, not frame counts, and a release no longer sticks when the hand flickers between shapes. Frames are stamped when the camera took them. The hands are ready as soon as the hand model loads; face and body load afterwards and never run on the same frame as each other. The camera is asked for while the models load, and a refused camera closes the models. The Doctor waits 30 s before calling the camera frozen until the first model answer and during a light test.
- **Studio (H4, H5):** Gesture school and Dance no longer leave the Face and Body ticks on. The Home stage stops drawing when it is off screen, also after a tab switch or screen unlock.
- **Class server (M1, M2, M3, L1), API 2026-12-06.3, needs Deploy servers:** students save chapters and build logs only for a term their teacher opened, with a per-student limit and a row cap. After 10 wrong PINs in a row the account waits for the teacher (unlock or new PIN); the Studio says so. Self-join PINs are 6 to 8 digits and not all one digit or a run. A network where the owner signed in skips the all-networks owner limit. Deleting a class signs out students left in no class.

**Tests.** New scripts/test-review-0612b 14. Backend test-v2 99, review 0512 10, 0612 9, lows 7. Studio: test_hands 24, handspeed 5, health 7, v420 44, v421 to v428, v437, v442, v444, home 49, focus, cast35, castclips, wake, music441, link 62; portals test_teach 37, v423 35, v439 21, admin 30, security 13, owner438 39. Not tested: phones, real cameras, live staging.

## Version 4.44: small buttons at least 40 px with a mouse; sign-in errors point at the box (6 December 2026)

**What.** From the review of 5 Dec (findings 21 and 22).
- **Studio:** with a mouse or trackpad (Chromebooks), small buttons, the header icon buttons, the name chip and the Doctor pill are at least 40 px tall (they were 31 to 36 px). Touch screens keep 44 px. Story-lab buttons keep their 44 px.
- **Class sign-in:** each box points at the error message (aria-describedby); after a failed sign-in, the box to fix (the first empty one, else the PIN) is marked invalid and gets the cursor.
- **Also merged from the review since 4.43 (no Studio change):** #99 shared students get a new PIN from the school admin; #100 safety text in 6 labs; #101 fault keys list on the teacher page and safe CSV copy; #102 Learn pages (no fault-key link for students, readable map, screen reader fixes).

**Tests.** New test_v444 3 (fails on 4.43: 32 px buttons). test_v423 35 (new check: PIN box invalid, focused, described). test_v421 19, test_home 49 and the other Studio suites pass. test_link 61 of 62 (same console error as on main). Not tested: his phone, a screen reader.

## Version 4.43: keyboard focus stays inside Home and pop-up boxes; the 5 Dec review fixes (6 December 2026)

**What.** From the independent review of 5 Dec (project doc claude/REVIEW-FABLE-05dec.md), finding 5 (High).
- **Studio:** while Home, a Yes/No box, Dance party or Gesture school is open, the rest of the page is inert, so Tab stays inside the box (WCAG 2.4.3). Home also puts focus on its first button when it opens. One shared helper (`window.FMModal`, in `src/v3/inline-home.ts`) keeps a stack, so a box can open over another; the agreement screen and the "Desktop site" tip stay usable.
- **Already merged from the same review (no Studio version change):** #93 Year 12 heater labs (teacher present, cut power by hand, fused pull-down demo); #94 Year 11 LED strip (kia tūpato note, strip power never through a breadboard); #95 Year 9 sims never flash faster than 3 a second and stand still under reduced motion; #96 class server (owner tries counted before the compare, DEMO codes reserved, join codes without bias, removed classless students signed out); #97 collector (atomic caps, safe issue titles).

**Tests.** New `test_focus` (6). test_v424 now knows the 4.42 kit guide link (17). test_home 49, test_v437 22, test_v438 10, test_v442 10, test_v420 44, test_hands 24, test_castclips 227, test_teach 36, test_admin 30 and the other Studio suites pass. test_link 61 of 62 (the same console error as on main). Version strings moved to 4.43. Not tested: his phone, a screen reader.

## Version 4.42: delete a whole class, kit guide links, course descriptions for search (5 December 2026)

**Kit guide and search (task list B10).** The kit guide (which kit to buy for each year) is linked from the Learn page and from Studio Home (Workshop). Every Learn term page now carries a schema.org Course description (JSON-LD: name, year level, free, provider Singholini Labs) so search engines can list the courses; cases and teacher pages do not. New `tools/learn-tests/test_jsonld.mjs` (86). Version strings moved to 4.42.

### Delete a whole class (same release; class server)

**What.** From the compliance checklist (the last data-deleting gap) and his "continue" at 22:26.
- **Teacher portal:** a "Delete this class" card at the bottom of each class. The teacher types the class name again to confirm. The class, its term settings and its student list go; students keep their accounts, PINs and chapters (the school admin can delete a student's data separately).
- **School admin page:** a new "Classes" card lists every class with its teacher and size, each with "Delete class" (class name typed again to confirm).
- Class server: POST /v2/teacher/class/delete (own classes only), GET /v2/admin/classes and POST /v2/admin/class/delete (own school only). API version 2026-12-05.5.
- Compliance checklist updated.

**Tests.** New `test_v442` (10: another teacher, another school's teacher and admin are refused; a wrong name deletes nothing; students keep their accounts). test_teach 36, test_admin 30, test_v439 21, test_owner438 39, test-v2 99. Needs Actions > Deploy servers after merge.

## Version 4.41: a cast of 35, whole-body copying and electronic music (5 December 2026)

**What.** The next tasks on his list.
- **13 new characters** (now 35), each an original design built in code: Pixi (LED-grid board, Years 7 and 8), Stem (STM32 board, Year 12), Byte (tiny Linux computer, Year 13; not "Pip", which he removed on 5 Dec), Fia (FPGA logic chip), Benny (small transistor), Ferro (MOSFET), Opto (optocoupler), Stepa (stepper motor), Ringo (RGB light ring), Echo (ultrasonic distance sensor), Clicky (relay), Sola (solar panel) and Metra (multimeter, the Saboteur's detective).
- **Every character** now has a short story, friends and what it does at work (cast.json).
- **New moves for every character:** "work" (the part it is named after turns: a fan, gear, dial, light ring; both hands tap) and "teach" (points to the side and talks). Both also play now and then while Home is quiet.
- **Home picker** now shows all 35 (it showed only 12). Picking a character brings it on stage between two of its friends, shows it at work, and opens a card with its story, what it teaches, what it does at work and its friends.
- **Whole-body copying:** Gesture school now copies jumps (the character lifts) and crouches (it squats), as well as arms, hands, head, tilt and turns. Dancing on its own after 8 s was already there.
- **Electronic music:** four new Dance party beats with a synth lead made live in the browser (no sound files): Synth sunrise (118), Techno pulse (128), Big drop (126) and Drum and bass rush (172).
- Compliance checklist: deleting a student's data is ticked as built.

**Tests.** New `test_cast35` (27) and `test_music441` (9). test_castclips 227 (35 characters, 12 clips each), test_home 49, test_hands 24 (the dance check now also looks at elbows, so it no longer fails by chance), test_v438 10. Version strings moved to 4.41. Not tested: his phone.

## Version 4.40: faster hand reads (5 December 2026)

**What.** From his Studio Doctor report at 17:21 (Android phone, Mali-G78: hand model 70 ms on the graphics chip, only 9 hand reads a second, 48 long tasks).
- **No idle model.** Before, after each answer the Studio waited for the next camera callback before sending a picture, so the model sat idle part of the time. Now, when an answer comes back and the camera already has a newer picture, it is sent straight away. The camera frame rate is still counted from camera callbacks only, so Low light boost decisions do not change.
- **Smaller picture for a slow model.** When the hand model takes over 40 ms, the Studio sends a 320 px wide picture (was 480, or 384 in light mode). The hand model shrinks every picture to about 192 to 224 px itself, so nothing it uses is lost, and copying and uploading to the graphics chip costs less.
- Measured here with Chrome's fake camera (processor, no graphics chip): 11 to 13 hand reads a second before, 17 to 20 after, with the same model time.
- Not changed yet: the graphics chip being shared between the 3D scenes and the hand model on a phone. That needs a Doctor report from his phone after this version to see what is left.

**Tests.** New `test_handspeed` (5: the model is kept at least 70% busy; slow model gets 320 px; camera rate counted from the camera). test_v420 44, test_hands 24, test_v437 22, test_v421 19, test_castclips 136. Version strings moved to 4.40. Not tested: his phone.

## Version 4.39: My progress for students, one-student view for teachers, deleting a student's data (5 December 2026)

**What.** Next tasks on his list (student and teacher views), plus the privacy gap from the compliance checklist.
- **My progress** (`/me/`), a page for students outside the Studio. Using the sign-in the Studio saved on the device, it shows "Kia ora" with their name and school, chapters finished, terms started and finished, each open term with a progress bar and a Continue button, and their latest chapters. A signed-out or deleted student is told how to sign in. Home shows a "My progress" door once a student is signed in. noindex.
- **Teacher: one student.** In "Students in ...", tap a student ID: every chapter they finished in every term (with dates), the build logs they sent, and "Remove from this class" (their account stays with the school).
- **School admin: Delete a student's data.** Find by student ID, then type the ID again to confirm. It deletes the account, PIN, sign-ins, chapters and build logs for good, and keeps app counts only without the student. This is for Privacy Act requests and for students who leave.
- Class server: GET /v2/teacher/student, POST /v2/teacher/student/remove, GET /v2/admin/students, POST /v2/admin/student/delete, GET /v2/student/summary. Every route checks the person's own school and class.
- The Home bench and the 3D bench pages have a page icon, so test_home is now fully green (the 404 was favicon.ico).

**Tests.** New `test_v439` (21, real local class server, includes another school's teacher and admin being refused). test_teach 36, test_admin 30, test_owner438 39, test_v423 34, test_v437 22, test_v438 10, test_v422 37, test_home 49 of 49, test-v2 99 of 99. Version strings moved to 4.39. Not tested: his phone, the live staging server.

## Version 4.38: owner calendar and alerts, stay signed in, a calmer start, story labs only (5 December 2026)

**What.** From his 18:23, 19:43, 19:45 and 19:59 asks.
- **Owner page.** New "Needs you" list at the top: schools waiting for approval, schools where no student signed in for 7 days, invoices due or overdue, trials ending, plans ending, and the class server's own health. Each says "Act now" or "Watch" in words. New "Renewals calendar": every plan start and end, trial end and invoice due date, month by month, for the last 30 days and the next 12 months. "Open" on any school shows one school: classes, teachers, students active this week, chapters per week for 8 weeks, its dates (editable, with "Invoice paid") and its recent actions. No student names. "Download CSV" exports schools, plans, prices with and without GST, and dates (cells that start with = + - @ cannot run as spreadsheet formulas). Prices are typed without GST and also shown with NZ GST (15%), with a note on the NZ$60,000 registration threshold. Class server: new table school_dates (added by the Deploy servers action), routes POST /v2/owner/school/dates, GET /v2/owner/alerts, GET /v2/owner/school (owner only); demo data now has sample dates.
- **Stay signed in.** The owner, school admin and teacher pages have "Keep me signed in on this device", ticked by default (untick on a shared computer). Before, the key lived in the tab only, and any network blip on reload signed you out. Now only a refused key signs you out; if the server cannot be reached the page says you are still signed in and tries again by itself. Student sign-in in the Studio already lasted 14 days.
- **Power-on start** plays about 2.5 s the first time (1.3 s on later visits), so the app feels calm, not slow. Any tap still skips it.
- **Lessons tab** lists only the story labs (Years 7 to 13). The old session labs, the Arduino Teaching Hub and the Session projects are no longer listed (their files are kept, not deleted). The Learn hub and the 3D bench now open the term you already began; the bench keeps its Year 9 and 10 kits.
- **Desktop site tip.** If Chrome's "Desktop site" is on, a phone draws the app at desktop width and no web page can switch that off. The Studio now notices (a touch screen much narrower than the page) and says how to untick it.
- Crawler on/off was not built: robots.txt is only read at a domain root, and this site lives under /functions-lab/, so a switch would do nothing until there is a custom domain.

**Tests.** New `test_owner438` (39, real local class server), `test_v438` (10). test_admin 30, test_teach 36 (adds a network-blip reload), test_demo 19, test-v2 98 of 99 (the one is a local CORS setting in this test run, not code), test_v427 19, test_v437 22, test_v422 37, test_v421 19, test_wake, test_home 48 of 49 (the 3D 404 also fails on main). Version strings moved to 4.38. Not tested: his phone, the live staging server.

## Learn update: story labs for every year, Years 7 to 13 (5 December 2026, no Studio version change)

**What.** From his 18:22, 18:29 and 18:32 asks: build every remaining term in one go, story-based like Years 9 and 10, in one PR. 19 new terms, 6 chapters each, every one with a client, predict-then-test, a simulation, a Saboteur case (Look, Measure, Print, Change), a code lock, a log sheet, a remix, printable case files and teacher-only fault keys.
- **Year 7 (BBC micro:bit, MakeCode):** Camp Kōkako, Radio Rangers, Night Market Makers (crocodile clips), Whānau Inventors (own design).
- **Year 8 (micro:bit, MicroPython, then Arduino):** Stream Keepers (data logging), Games Night Coders (MicroPython), Harbour Rescue Bots (servo and motors on a breakout), The Step Up (micro:bit to Arduino Uno).
- **Year 11 (Pico 2 W):** Terms 2, 3 and 4. **Year 12 (STM32 Nucleo-F446RE, approved):** Terms 1 to 4. **Year 13 (Raspberry Pi Zero 2 W and Tang Nano 9K, approved):** Terms 1 to 4.
- New `tools/learn-build/kit.js` (LabKit): shared choice simulations, comics, faces and scenes, so each term is one small file. It refuses readout ids that clash with the page's own ids.
- Learn index now says Years 7 to 13; curriculum.json and the home bench map list every term.
- Home bench: with Year 7 now first in the list, the bench opens a term you have already begun on this device before an untouched one, so a Year 9 student still lands on their own term.
- Plans: `docs/curriculum/junior-term-plans-y7-y8.md` (new) and `docs/curriculum/senior-term-plans-y11-y13.md` (boards marked approved).

**Tests.** New `tools/learn-tests/test_lab_kit.mjs` plays every chapter of every LabKit term: each trap must show its message and stay shut, the win must pass, the wrong lock must stay shut and the right lock must open (18 terms, 1424 checks). test_learn 295, test_seo 242, test_home 48 of 49 (the one 3D 404 also fails on main), test_security 13, test_v437 22, Y9 T1, Y10 T4, Y11 T1 and T2 lab tests all pass. Not tested: real boards, his phone.

## Version 4.37: Home shows only the three sign-in doors, the screen stays on, and Year 11 Term 1 (5 December 2026)

**What.** From his 17:07 and 17:12 asks.
- **Home = three doors.** Home now shows only Student, Teacher and School admin. Everything still growing (Learn the moves, story labs, missions, workbench, kit parts, board specs, the cast) sits behind one "Workshop" button, remembered on the device. On phones the doors come first and the character stage moves below them.
- **The screen stays on.** New `src/v3/wake-lock.ts` asks the browser to keep the screen on while the page is in front and was used in the last 5 minutes, or while a camera is running (hand tracking needs no touches). It lets go when the page is hidden or quiet. Same rule in the Studio, the home bench, Board Talk and every Learn story lab (`tools/learn-build/engine.js`).
- **Year 11 Term 1, Te Māra Kai** (Raspberry Pi Pico 2 W, MicroPython): the school food garden. GP numbers vs physical pins and safe pins; a calibrated soil sensor (read_u16, dry and wet points); a servo vent at 50 Hz on its own supply; timing that never freezes (ticks_diff and the 12-day wrap); a Wi-Fi garden page that never blocks watering; boss: a whole term of CSV data that survives power cuts. Saboteur cases, code locks, teacher keys and printable case files like every term.
- **Plans for Years 11 to 13**: `docs/curriculum/senior-term-plans-y11-y13.md` (12 terms; Year 12 and 13 boards wait for his yes).
- Learn pages and labs now have a page icon, so they no longer log a missing-file error.

**Tests.** New `test_v437` (Home, 22), `test_wake` (21), `tools/learn-tests/test_lab_y11t1.mjs` (93). test_learn now passes fully (124). test_seo counts come from curriculum.json. Version strings moved to 4.37. Not tested: his real phone, a real Pico 2 W.

## Version 4.36: demo schools from the phone, and a Demo logins button for the owner (5 December 2026)

**What.** From his 17:07 ask (load the 5 synthetic schools to test the app). The Deploy servers action gets a "demo" choice: add (deletes any old demo data, then loads 5 demo schools, 10 classes, 300 students and a term of progress into STAGING) or remove. Real schools are never touched (demo codes start with DEMO). The repo and its Action logs are public, so the action never prints a key. Instead the owner page has a new "Demo logins" card: after the owner signs in, "Make demo logins" makes new keys for the demo school admins and teachers (older demo keys stop working) and shows them once, with one student per class (PIN 2468). New route `POST /v2/owner/demo-logins` (owner only, DEMO schools only, audited). The owner, teacher and school pages get an icon (no more favicon 404).

**Tests.** New `tools/v3-tests/test_demo.mjs` 19/19 x3 against a real local class server; test-v2 99, test_admin 29, test_teach 34, test_dashboards 20 (fresh database), test_health 7, test_security 13. Version strings moved to 4.36. Not tested: the action on GitHub itself (needs his tap), his phone.

## Version 4.35: the owner page and other pages no longer open as the old lab (5 December 2026)

**What.** From his 16:45 report: in his normal Chrome on Android, /functions-lab/owner/ showed the old Arduino Lab page (Incognito was fine). Cause: the old lab's offline copy (`site/sw.js`, scope is the whole site) answered every page opened in a sub folder, such as ./owner/, ./teach/, ./school/ and ./kits/, with its saved main page. It also kept the first copy of those pages' files forever. Fix: the root service worker now answers only for the old lab's own files (the files in the site folder and ./icons/). Every page and file in a sub folder goes to the network. Its cache has a new name, so on activate the old saved copies are deleted, and it takes over open tabs at once (skipWaiting and clients.claim). The Studio's own offline copy (`site/v3/sw.js`, scope ./v3/ only) was already safe and is unchanged apart from the new build stamp. If an old copy still shows the old lab at a sub folder page once, that page now fetches the new service worker and opens the real page (once per tab).

**Tests.** New `tools/v3-tests/test_swfix.mjs`: installs the OLD service worker first (the one from 4.34, exactly as a phone has it), shows the bug, then serves the new one and checks /owner/, /teach/, /school/, /kits/, /learn/ and /v3/ each open their own page, the old caches are gone, and the old lab still opens offline. Version strings moved to 4.35. Not tested: his real Android phone.

## Version 4.34: deploy from the phone, and plain words when the class server is not ready (5 December 2026)

**What.** From his 14:39 and 14:43 messages (the sign-in pages exist but nothing works live; can he do it from his phone). The class server gets `GET /v2/health` (up, version, database current or old; no data). Home's sign-in doors now say plainly when the class server is not reachable or not updated, instead of letting a sign-in fail with no reason. The owner page shows the server version and database state before sign-in. New GitHub Action "Deploy servers" (`.github/workflows/deploy-servers.yml`): from the GitHub phone app, Actions > Deploy servers > Run workflow updates the staging database (adds missing tables only), deploys the class server, checks its health, and deploys the collector. It needs two repository secrets set once: CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.

**Tests.** test_teach 34, test_admin 29, test_v423 34 against a real local class server; new health checks in `tools/v3-tests/test_health.mjs`. Version strings moved to 4.34.

## Version 4.33: real hands with wrists and fingers that copy yours; the character dances when nobody is there (5 December 2026)

**What.** From his 14:28 ask. In Learn the moves every character now has a wrist and five jointed fingers on each arm (`src/v3/cast-hands.ts`); a character modelled without arms (Lumi, Buzz, Rezzy, Tino, Sunny and others) gets plain arms with hands. The fingers copy the player's own fingers (how bent each one is), the wrist turns palm-to-camera or back-of-hand and bends like the player's wrist (`src/v3/hand-pose.ts`, from the 21 hand landmarks, 3D world landmarks when the camera gives them). The demos now show the hand shape too (open, point, pinch, fist). When nobody is in front of the camera for 8 s the character dances on its own to a 120 BPM beat with four moves, wiggling fingers, head sway and blinks.

**Bug fixed.** Since 4.30, opening Learn the moves before the character list had loaded threw an error, so the character never moved (it stood frozen). This is likely why the copying could not be seen. Fixed and covered by a test.

**Tests.** New `tools/v3-tests/test_hands.mjs`. Version strings moved to 4.33.

## Version 4.32: five new characters, and every character can wave, cheer, think, dance and more (5 December 2026)

**What.** From his 13:44 ask (more characters, simple animations). Ten new original characters made in code (no Blender needed): Kora the potentiometer, Bree the breadboard, Tiko the ESP32 board, Nova the Pico 2 W, Rev the DC motor, Lexi the LCD screen, Tap the push button, Toasty the TMP36, Duo the L293D and Jumpy the jumper wire (`tools/cast-build/make-cast.mjs`, 150 to 210 KB each, thumbnails by `thumbs.mjs`). They carry the same rig roles and face shapes as the Blender cast, so the gesture game, the picker and the stages use them with no special code. New `src/v3/cast-clips.ts` builds eight moves from those roles for all 22 characters: wave, cheer, think, oops, celebrate, sleep, dance (120 beats a minute) and blink, plus idle and hello for a model without them. The cast stages blink now and then, and after a long quiet spell one character does a move every 7 to 12 s. Nothing moves under reduced motion. `stage.play(id, clip)` is ready for the raised-hand and Dance Party work.

**Tests.** New `tools/v3-tests/test_castclips.mjs`. Version strings moved to 4.32.

## Version 4.31: Board Talk, boards send each other messages (5 December 2026)

**What.** From his 13:44 idea ("make the boards talk to each other"). New page `v3/link/` (Lessons > Board Talk): pick two of Arduino Uno, ESP32 DevKit and Pico 2 W, join pins (or use a preset), and send a message. Serial (TX to RX, crossed) and I2C (SDA, SCL). The page checks the wiring like a teacher would: TX to TX, missing GND, different baud (text arrives as nonsense), 5 V into a 3.3 V pin (danger, fix with a 1 kΩ + 2 kΩ divider), mixed-voltage I2C (level shifter), pull-ups, Pico as I2C controller. A dot travels along the wire and the board's character says what arrived (still under reduced motion). Each board shows starter code (Arduino C++ or MicroPython) for the wiring on screen. Rules live in `link/link-logic.js` so Node can test them.

**Tests.** New `tools/v3-tests/test_link.mjs`. Version strings moved to 4.31.

## Version 4.30: Bolt, Mochi and Pip removed (5 December 2026)

**What.** By his request (13:44): the three classic characters are gone from the picker and the game. The cast made in Blender is the whole list. One plain, unnamed Helper shape stays hidden and shows only if a cast model cannot load, so the stage is never empty. Old saves that picked Bolt, Mochi or Pip fall back to Watt.

## Version 4.29: student home bench (5 December 2026)

**What.** From his request at 12:43: after sign-in the student sees their own progress as parts on a bench. New page `site/v3/home/` ("My home bench"), opened from a new Lessons button of the same name.
- One term at a time (tabs Y9 T1 to Y10 T4). Each of the 6 chapters is one real kit part (the GLB models in `site/v3/parts`), set on a pad: a green pad and a tick is a finished chapter, gold pulses on the next chapter, grey is still to do, see-through blue is a term the teacher has not opened. Clicking a part, or its button, opens that chapter.
- "Done" means all four steps finished on this device (`fmlab_<unit>`) OR a `*` row on the class server (`GET /v2/student/progress`, for a signed-in student). Either source is enough. (His open question: the default is "lab chapter finished".)
- The plain list (all 8 terms, 48 chapters as links, with Done, Next, To do or Locked in words) shows ONLY when 3D is off: the student turned it off, there is no WebGL, or reduced motion is set. The 3D view still has real buttons for every chapter, so it works with a keyboard and a screen reader.
- Light on purpose: text first, then three.js and the 6 models load after; pixel ratio capped at 2; the loop stops when the tab is hidden and when WebGL context is lost; materials are cloned per term and disposed when the term changes. The page is not in the offline cache (like the 3D bench).
- Mapping file `site/v3/home/bench-map.json` (unit -> 6 part ids); rules in `site/v3/home/bench-logic.js` so Node can test them.

**Tests.** `tools/v3-tests/test_home.mjs` 49 of 49 (3 runs; rules, map checks against parts.json, 3D, list, reduced motion, no WebGL, locked terms, server rows, Studio button). test_v421 19, v422 37, v424 16, v425 14, v426 14, v427 19, v428 10; typecheck clean. Version strings in the older tests moved to 4.29. **Not tested:** test_v420 and test_v423 (v423 needs the local worker), a real phone or school laptop GPU (only software WebGL in headless Chrome, so no frame rate was measured), the live staging server, screen reader use.

## Portals: story dashboards and demo data (5 December 2026)

**What.** From his request at 12:43: each portal now tells a story.
- **Owner:** a business section with a headline, 8 tiles (schools, students, estimated revenue a year and a month, costs, estimated profit), a 30-day chapters chart and a device chart, each school's plan and price (editable), monthly costs (add and remove), and new schools by month. Demo schools are marked DEMO. Prices and costs are samples: his decision.
- **School admin:** "How your school is benefiting": a headline, three plain points (signed in, this week against last week, teachers and classes), an 8-week chart and chapters by unit. Counts only, never names.
- **Teacher:** "The story of <class>": going well, mixed or needs a look; five states (flying, on track, finished, stuck, not started) each with a label and a dot, a 6-week chart, and who is stuck or flying.
- Charts are plain SVG with no library: one blue series, a recessive grid, a tooltip on hover and keyboard focus, and a "Show as a table" view.
- **Demo data:** `node tools/learn-backend/scripts/make-demo.mjs` writes git-ignored `seed-demo.sql` and `demo-logins.csv`: 5 schools, each with 2 classes of 30 students and 6 weeks of progress. To remove: `DELETE FROM schools WHERE code LIKE 'DEMO%';`.

**Tests.** test_dashboards.mjs 20 of 20 (3 runs); test_teach 34, test_admin 29 (its label check now also accepts aria-label), test_security 13, test-v2 99, portal CSP check. **Not tested:** staging or live, real phones, a screen reader, large real data.

## Version 4.28: sign-in doors on Home (5 December 2026)

**What.** From his research request (12:26, claude/research-accounts-portals-admin-05dec.md): Home gets a "Sign in" row with three doors, Student, Teacher and School admin, shown only where a class server exists. Student opens the Lessons tab with the sign-in form open and the school code box focused (or says who is signed in); Teacher goes to /teach/, School admin to /school/. No owner door on the public Home (the owner page stays unlinked). One column on phones.

**Tests.** New `tools/v3-tests/test_v428.mjs` 10 of 10 on 2 runs. Full suite run before the PR.

## Version 4.27: power-on start, raise your hand, smoother pointer on phones (5 December 2026)

**What.** Step 2 of "everything is a circuit" (also items 2 and 5 of the 5 Dec premium research handoff).
- Power-on start (`src/v3/inline-poweron.ts`, runs with the first paint): dark breadboard, a switch flips, current runs along a copper track, three LEDs light, then Home. Designed as 1.4 s (0.7 s on return visits), once per browser session, never with reduced motion or when Home is skipped; any tap or key skips it. Pure CSS animations, so it is not held up by timers. Measured: on the test machine the Studio keeps the main thread busy for about 2.5 s after load, so the fade finishes when Home can first respond (about 2.6 s). That start-up time is a speed job for the next pass.
- Raise your hand: when a hand appears after 3 s with none, the three Home stage characters wave one after another (their existing hello clip) and the bubble says "I see you! Kia ora." Not repeated while the hand stays; body pointing does not count.
- Hand pointer: the glide between hand readings now leads by the measured gap between readings (60 to 160 ms, was a fixed 90 ms), so on a phone reading about 9 times a second the pointer keeps moving smoothly instead of stopping between readings. From his Android Doctor reports.

**Tests.** New `tools/v3-tests/test_v427.mjs` 19 of 19 on 3 runs. test_v420 44, test_v421 19, test_v422 37, test_v423 34, test_v424 16, test_v425 14, test_v426 14, all 10 Learn suites. Not tested: on his phone, with a real camera.

## Version 4.26: buttons are switches, circuit sounds (5 December 2026)

**What.** Step 1 of "everything is a circuit" (also item 6 of the 5 Dec premium research handoff).
- Buttons click down when pressed (scale 0.97, 120 ms) in the Studio and the story labs; none with reduced motion.
- A small LED on a button: breathing yellow while busy, green when it worked, red flicker and a small shake for try again (`studio-switch.ts`, `studio-switch.css`; the labs have the same in engine.css). Wired to class sign-in and to the labs' Try the lock button.
- Circuit sounds made live with Web Audio (no files): a rising tone when a test is done, a stamp thud for case closed, click and chime when a lock opens, a short arpeggio for a badge, a low buzz for a wrong answer or sign-in. Never on ordinary clicks or hover. Quiet.
- One mute switch, remembered and shared by the Studio (Home, next to "Go straight to the studio") and every lab (top bar, "Sound on" or "Sound off").

**Tests.** New `tools/v3-tests/test_v426.mjs` 14 of 14. All 10 Learn suites, test_v421 19, test_v422 37, test_v423 34, test_v424 16, test_v425 14, test_security 13, test_v420 44 (one earlier run hit the known doctor timing flake). Not tested: how loud it sounds on real speakers, a screen reader.

## Version 4.25: character picker never swaps silently (5 December 2026)

**What.** Fixes the bug found in the 5 Dec audit (claude/audit-characters-and-picker-05dec.md): when a cast model failed to load, Gesture school drew Bolt while the picker still said the chosen character.
- `studio-cast.ts`: a model is tried twice (0.7 s apart), and a failed load is forgotten so the next pick tries again (before, one failure lasted the whole visit).
- `studio-mirror.ts`: on failure, Bolt is drawn AND the picker moves to Bolt, with a plain message: "Zip could not load (check the internet). Showing Bolt for now. Tap Zip to try again." The label is a live region and normally says how many characters there are ("scroll for more"). The picked button is scrolled into view, and the strip fades at its edge so it looks scrollable on phones.

- Low light boost (from his two Doctor reports, Android phone with Mali-G78, 5 Dec 11:45 and 11:50: "No camera frame for 6 s" 3 times in 8 minutes, each followed by a restart): the light watch now re-tests exposure at most 2 times per camera session, each wait twice the last (45 s, then 90 s), instead of every 45 s forever. Each re-test switches the camera through several exposures, which can stall some Android cameras. Strong hypothesis, not yet proven on his phone.

**Tests.** New `tools/v3-tests/test_v425.mjs` 14 of 14 on 3 runs (13 picker checks plus the boost re-test cap), with zip.glb really blocked (service worker off so the block applies): 2 tries, Bolt drawn and shown, picker on Bolt, message, then Zip loads after the network is back, phone scroll-into-view and fade. test_v420 44, test_v421 19, test_v422 37, test_v423 34, test_v424 16, test_security 13 pass. Not tested: on his Android phone.

## Version 4.24: Home makeover, step 1 (5 December 2026)

**What.** The first step of the Studio story makeover, on Home only, in the breadboard look chosen on 5 Dec (08:29):
- Breadboard palette and board-hole background (tokens in `site/v3/studio-home-board.css`, dark variant under body.dark). Power-rail red and blue edge, ink buttons with a yellow "now" shadow.
- A "Today" strip first: the next story lab chapter (same rules as the Learn home), with Start or Carry on. Hidden when the teacher has opened no term.
- The nine cards in three groups (Learn 4, Build 3, Connect 2), each with a heading and its own jumper-wire colour, so fewer choices at once and colour is never the only signal. Every card and test hook is unchanged.
- Press feedback (scale 0.97, 120 ms), no movement with reduced motion. Story labs card now says eight terms.

**Tests.** New `tools/v3-tests/test_v424.mjs` 16 of 16 (groups, all nine buttons kept, Today in three states, contrast measured 4.5:1 or more, 44 px targets, press feedback, Today button opens Lessons, dark mode, reduced motion, phone width). test_v420 44 (one run of five gave no result, the known timing flake; the others passed), test_v421 19, test_v422 37, test_v423 34, test_security 13, all 10 Learn suites. Not tested: real phone, screen reader, the other tabs (next steps of the makeover).

## Security pass (5 December 2026)

Report: `docs/security/2026-12-05-security-pass.md` (findings, fixes, not checked).
- Content-Security-Policy on every story lab page (sha256 hashes made by build_lab.py) and on the teacher, school and owner pages (`tools/build/portal-csp.py`, with `--check`). Injected scripts are blocked.
- Portal pages refuse to run inside another site's frame.
- Print button on case-file and teacher pages no longer uses an inline handler.
- Worker: failed owner sign-ins limited to 10 per network per hour; every response sends `X-Content-Type-Options: nosniff`.
- Open: a CSP for the Studio itself (needs a report-only trial with real headers after the move to Cloudflare).

**Tests.** New `tools/v3-tests/test_security.mjs` 13 of 13. Backend test-v2 87 of 87 on 3 runs. All 10 Learn suites, test_teach 34, test_admin 29, test_v423 34, test_v421 19, test_v422 37 pass with the policies on.

## School admin and owner pages (5 December 2026)

**What.** Two new pages, both one self-contained file, noindex, key kept for the browser tab only (sessionStorage):
- `site/school/`: a new school signs up (school code, name, staff email; the admin key is shown once with Copy). The school admin signs in and sees approval status, five counts (teachers, classes, students, signed in this week, chapters done in 30 days), adds teachers (teacher key shown once), switches teachers off and on, and makes a New key when a teacher loses theirs.
- `site/owner/`: the owner signs in with ADMIN_SECRET, sees every school with contact and counts, approves or pauses schools (pause asks first), and sees usage for 7 or 30 days per school plus the most common app events. Counts only.
- Backend: `POST /v2/admin/teacher/key` (new teacher key, old one stops), `GET /v2/admin/summary`, `GET /v2/owner/usage?days=7|30`. Each checks the caller's level; summary and usage return counts only.

**Tests.** New `tools/v3-tests/test_admin.mjs` 29 of 29 on 10 runs (fresh local class server each run). Backend test-v2 83 of 83 on 3 runs (8 new checks). test_teach 34 and test_v423 34 still pass. A bug the tests caught before release: the new-key route logged with a role name the audit table does not accept.

## Teacher portal and lab progress sync (5 December 2026)

**What.** New page `site/teach/` (live at /functions-lab/teach/ after merge): a teacher signs in with their teacher key (kept for the browser tab only, in sessionStorage) and can make classes, open and close terms per class, add students from a pasted list or a CSV file from the school system (ID, optional display name; header and duplicates handled, sent 10 at a time, pauses politely at the server's 100-new-students-an-hour limit), print PIN slips or copy the PIN list, see each student's last sign-in and chapters done per term, give a new PIN, unlock, approve or reject join requests, and make or close the class join code. One self-contained file, breadboard palette, no outside scripts, noindex.
- Story lab engine: when a student is signed in to their class in the Studio (same site, `fm_class`), each finished chapter is sent once to `POST /v2/student/progress` (unit, mission m1 to m6, step '*'), so the teacher sees it. Nothing is sent when nobody is signed in or there is no class server. All 8 labs rebuilt.

**Tests.** New `tools/v3-tests/test_teach.mjs` 34 of 34 on 13 runs, each on a fresh local class server (real page against real `wrangler dev`): sign-in, class, terms open and close, 12-student roster import with a header, a bad line and a duplicate, PIN slips, new PIN, unlock, join request approval, lab sync sends 2 chapters once and nothing when signed out, the teacher sees them, join code closing, labels, button size, phone width, no-server copy. All 10 Learn suites, test_v421 19, test_v422 37, test_v423 34 pass. Not tested: printing on paper, a real school CSV export, a screen reader, the real staging server.

## Version 4.23: student sign-in and class terms (5 December 2026)

**What.** The Lessons tab gets a "Your class" card. A student signs in with the school code, their student ID and the PIN from their teacher; the Studio then fetches the terms their teacher opened (`GET /v2/student/terms`) into `fm_term_access`, so only those terms open. Each visit refreshes the list (a closed term locks on the next visit). Sign out ends the session on the server (new `POST /v2/student/logout`) and clears the device, for shared school laptops. An expired sign-in clears itself and says so; if the class server cannot be reached the last list is kept and the card says so. The card only appears where a class server exists (the public site uses the staging server; local copies have none; `window.FMS_API` overrides).
- New `src/v3/studio-class.ts`. `studio-learnhub.ts` shows the card and refreshes terms. Styles in `studio-clean.css` (44 px targets, one column on phones).
- Stored on the device: `fm_class` (session token, school code, ID, display name) and `fm_term_access`. The PIN is never stored.

**Security notes.** The session token is in localStorage, so a script injection on the Studio page could read it: all values from the server are escaped before they reach the page, the service worker never caches the class server, and sessions last 14 days and end on sign-out. The term locks guide students; the labs are public pages. A CSP header is still missing (security pass, later).

**Tests.** New tools/v3-tests/test_v423.mjs 34 of 34 on 10 runs, each on a fresh local class server (real Studio page against real `wrangler dev`, nothing mocked). Backend test-v2 75 of 75 on 3 runs (5 new sign-out checks). test_v421 19, test_v422 37, all Learn suites pass; typecheck clean. test_v420: the "doctor ... frozen" check fails on some runs on this branch AND on unchanged main (timing on the test machine), all else passes. Not tested: against the real staging server (the cloud cannot reach workers.dev), a real phone, a screen reader.

## Version 4.22: Learn home, 10-week terms and the 3D bench (5 December 2026)

**What.** The Lessons tab now opens on a Learn home designed around what a student needs next (his choice from the makeover options, 5 Dec).
- Today: the exact next chapter (from this device's progress), a 6-light chapter meter, "Continue chapter n", "See the whole term" and "View my bench in 3D".
- Your 10 weeks: week 1 launch, weeks 2 to 7 one chapter each, weeks 8 to 9 design project, week 10 share day; done, now ("You are here") and later. On phones (600 px and under) it becomes a vertical wire path with 44 px lights.
- The whole term: 30 lessons (lab on screen, build with the kit, Saboteur case, design project), colour keyed, opened inside the Studio.
- Term access: if the teacher's term list is on this device (localStorage fm_term_access) only those terms open; others say "Your teacher opens this term". Without the list every ready term stays open (no change for current users). The class-wide teacher switch needs the backend route, still to do.
- 3D bench (site/v3/bench/, loaded only when asked): the Night Bench driven by the real curriculum and progress; drops the glow on slow devices. Not in the offline cache.
- Story labs: new Term map page (#plan, 10 weeks and the 8 design steps) and Design project page (#project: brief, constraints, success criteria, 8-step journal and test table saved on this device, print). Every term has a project brief (tools/learn-build/terms/*.js). Plan: docs/curriculum/ten-week-term-plans.md.
- Palette (a breadboard and its jumper wires): board #f7f8fa, ink #16202a, soft #56636f, red #d7263d (power and the progress wire), blue #1b6ca8 (links and focus), yellow #f2c14e (now), green #237a30 (done); dark mode variants.
- Version 4.22 (footer, Home, usage reports).

**Tests.** New tools/v3-tests/test_v422.mjs 37 of 37 (rules, Today, path, planner, access, phone, 3D bench, Term map, Design project). test_v421 19 of 19 and test_v420 44 of 44 (version checks moved to 4.22). Learn suites: y9t1 79, y9t2 73, y9t3 77, y9t4 92, y10t1 96, y10t2 93, test_learn 99, test_term2 29, all passing. Typecheck passes. Not tested: real Chromebook or phone, screen reader, 3D on a real GPU (tested only with a software GPU at about 3 frames a second).

## Version 4.21: Story labs inside the Studio (5 December 2026)

**What.** The Year 9 and 10 story labs now show inside the Studio, not only on the separate Learn pages.
- Lessons tab: new "Story labs: Years 9 and 10" section at the top, built from `site/learn/curriculum.json` by `src/v3/studio-learnhub.ts`. One card per term with this device's progress (chapters done, read from each lab's own saved progress), Start or Carry on (opens the lab inside the Studio, so the hand ring can click in it) and Full page. Planned terms show "Coming soon".
- Home: new Story labs card first; the Lessons card text now mentions the story labs.
- Sample screen for the Studio story makeover: `site/v3/samples/makeover-home.html` (not linked from the app; for his yes before any restyle).
- Version 4.21 (footer, Home, usage reports).

**Tests.** New `tools/v3-tests/test_v421.mjs` 19 of 19 (2 runs). test_v420 (version check moved to 4.21): 44 of 44 in 2 of 4 runs; the other runs failed on fake-camera timing (camera session not ready, Doctor return-to-tab), and the same two failures happened on unchanged main in 3 of 3 runs on this 2-core test machine, so they are not caused by this change. Typecheck and build check pass. Not tested: real webcam, phone, Chromebook; offline Lessons tab (shows a "connect first" note).

## Year 10 Term 4 Kaitiaki Rangers 2: your own design, ESP32 (5 December 2026)

**What.** New story lab `site/learn/y10t4-rangers-own-design/`: one whole-term design project with six ranger school clinics, done in the week a project needs them.
- c1 The sensor catalogue (digital or analog, ADC1 pins). Saboteur: split power rail not bridged.
- c2 The debugging method (clues first, one change at a time). Saboteur: Serial Monitor speed mismatch.
- c3 Power and batteries (4 x AA NiMH 203 days, 9 V 50 days, power banks switch off, 100 µF for Wi-Fi bursts). Saboteur: one old cell in the pack. Comic: Ira and the brown-out.
- c4 Enclosures (never laser cut PVC; acrylic or PETG; gasket and drain hole; sensor outside in shade). Saboteur: air sensor inside the box.
- c5 Presenting data (axis from 0, title, units, source; CSV header order). Saboteur: printf values swapped.
- c6 Sprint to expo day (boss): 24 build hours, must-haves first, week 8 kept for testing; millis() wrap at 49.7 days. Saboteur: millis() >= nextSend.
- Engine: optional `weeks`, `termNote`, `planNote`, `projectWeeks` in a term file; other terms are unchanged (tested).

**Tests.** New `tools/learn-tests/test_lab_y10t4.mjs` 99 of 99 (3 runs), including the term map and a check that Term 3 keeps the standard map. test_learn 115 (8 term cards). All other Learn suites, test_v421 19 and test_v422 37 pass. Not tested: real hardware, tablet, printing, screen reader. Battery and hours figures are a teaching model.

## Year 10 Term 3 Kaitiaki Rangers: guardians of bush and coast, ESP32 (5 December 2026)

**What.** New story lab `site/learn/y10t3-kaitiaki-rangers/` (chapters from docs/curriculum/ten-week-term-plans.md). Client Whaea Moana's kaitiaki group; cast Tama, Priya, Hemi, Pipi the kororā, Ira. Kaitiaki Rangers palette.
- c1 Tilt trap alert: INPUT_PULLUP and a 50 ms debounce (one tip = 6 closings in 30 ms). Saboteur: jumper one row off.
- c2 Dawn chorus logger: LDR divider on GPIO 34 (ADC1), threshold 1000, log once per morning. Saboteur: LDR and 10 k swapped.
- c3 Nest-box monitor: TMP36 min and max (start at the first reading), CSV with times. Saboteur: temperature in an int.
- c4 The lighthouse: Fl(2) 10s with millis(), LEDC half brightness, radio button never missed. Saboteur: ledcWrite() on another pin.
- c5 Storm siren: kit motor as a wind generator, hysteresis on 60 off below 50, alarm fatigue. Saboteur: > in place of <.
- c6 Field station power (boss): deep sleep every 10 min, Wi-Fi every 6th wake, RTC_DATA_ATTR buffer, 203 days on 1600 mAh. Saboteur: sleep time in µs.
- Comics: tilt switch bounce, hysteresis. Design project: a field device for the kaitiaki. curriculum.json Y10 T3 now ready.

**Tests.** New `tools/learn-tests/test_lab_y10t3.mjs` 97 of 97 (3 runs). test_learn 107 (now 7 term cards). All other Learn suites and test_v421 19, test_v422 37 pass. Not tested: on a real ESP32, tablet, printing, screen reader. Current and battery figures in c4 and c6 are a teaching model, not measured.

## Year 10 Term 2 Te Whare Atamai 2: the whare that cares, ESP32 (5 December 2026)

**What.** Second Year 10 term, same story lab recipe and cast as Term 1.
- c1 Words on the wall: 16 x 2 LCD with RW to GND (write only, protects the 3.3 V ESP32), lcd.print(temp, 1), setCursor(0, 1). Saboteur: contrast potentiometer at the end.
- c2 Warm mornings, cool nights: NTP time; no zone = UTC (13 h behind in December), fixed + 12 forgets daylight saving, configTzTime("NZST-12NZDT,M9.5.0,M4.1.0/3") right; day 20 °C, night 16 °C. Saboteur: getLocalTime() not checked (1970 clock).
- c3 A safe switch: 4N35 optocoupler, (3.3 - 1.2) / 220 = 9.5 mA, 22 ohm burns it (95 mA, limit 60), 10 k too weak, 9 V beacon 7 mA, grounds kept apart. Saboteur: IR LED wires swapped.
- c4 Steady numbers: exponential moving average with fixed noise; alpha 1 jitter 0.26 °C, alpha 0.1 takes 20 s, alpha 0.3 gives 0.11 °C and 7 s. Saboteur: filter not seeded.
- c5 The whānau dashboard: home Wi-Fi only, password, temperature and door only. Saboteur: server.handleClient() removed.
- c6 Boss, a week without a hiccup: String += loses about 2 KB an hour and restarts at 3.75 days; a fixed snprintf buffer stays at 198 KB. Saboteur: empty Wi-Fi wait loop trips the task watchdog.
- Comics: Ira delivers letters to the LCD (4-bit mode, RW to GND); Ira jumps the light gap (4N35). `curriculum.json` Year 10 Term 2 ready; Learn index shows six terms.

**Tests.** New `tools/learn-tests/test_lab_y10t2.mjs` 93 of 93. test_learn 99, Y9 T1 79, T2 73, T3 77, T4 92, Y10 T1 96, test_term2 29, all passing. Not tested: on a real ESP32 and LCD, tablet, printing, screen reader. The memory-loss figures in c6 are a teaching model, not measured.

## Year 10 Term 1 Te Whare Atamai story lab, ESP32 (5 December 2026)

**What.** The first Year 10 term, on the ESP32, same story lab recipe. Story: Nana Huia's whare is cold in winter and stuffy in summer; learners are the whānau tech crew. Cast: Nana Huia (client), Kahu (mokopuna), Sina (whānau tech cousin), Ana (neighbour, reports the Saboteur), Bubbles the talking jug, Ira the electron.
- c1 Meet the new brain: 3.3 V logic, safe pins (flash GPIO 6, strapping GPIO 12, input-only 34 to 39 with no pull-ups, ADC2 lost with Wi-Fi). Red LED at 3.3 V with 220 ohm: 5.9 mA. Saboteur: LED on GPIO 34.
- c2 Is Nana warm enough? 12-bit ADC (0 to 4095); Uno maths 402 degrees out, uncalibrated maths 4.5 degrees warm, analogReadMilliVolts() right; comfort bands 18 and 24 degrees. Saboteur: sensor on ADC2 dies when Wi-Fi starts.
- c3 A breeze for summer: never a motor on a pin; IRF520 only partly on at 3.3 V; L293D with ledcAttach(pin, 5000, 8) (ESP32 core 3). Saboteur: L293D pin 8 unpowered.
- c4 Nana's mood lamp: three LEDC channels, light mixing, 100 ohm for green and blue at 3.3 V. Saboteur: common-cathode leg on 3.3 V.
- c5 Who opened the door? Tilt switch with INPUT_PULLUP; Wi-Fi dropout: setup-only 1 of 4 alerts, reconnect 3 of 4, reconnect and keep 4 of 4. Saboteur: tilt on GPIO 35 (no pull-up).
- c6 Boss: a battery sensor that sleeps all winter: awake about 1 day, deep sleep 10 min with DHCP 83 days, static IP 203 days; RTC_DATA_ATTR. Saboteur: counter without RTC_DATA_ATTR.
- Comics: Ira moves to a 3.3 V country; Ira and the sleeping sensor. `curriculum.json` Year 10 Term 1 ready; Learn index shows five terms.

**Tests.** New `tools/learn-tests/test_lab_y10t1.mjs` 96 of 96. test_learn 91, Y9 T1 79, T2 73, T3 77, T4 92, test_term2 29, all passing. Not tested: on a real ESP32 board (numbers are from datasheet typical values and a simple model of the ADC), tablet, printing, screen reader.

## Year 9 Term 4 Harbour Night Market story lab (5 December 2026)

**What.** The last Year 9 term, built like Terms 1 to 3 (story, predict, whakamātau simulation with live code highlight, Saboteur case, code lock, badge, build log, remix). Theme: the tech crew for a harbour night market's expo night; everything comes together on one Uno. Cast: Hana (organiser, client), Tavita (ice-block stall), Mei (lighting crew), Wiremu (night watch, reports the Saboteur), Kina the lantern sea urchin, Ira the electron.
- c1 Light the lanterns: LDR divider (day 930, night 93), map(reading, 200, 900, 255, 0), PWM on pin ~9. Saboteur: LED backwards.
- c2 Keep the ice blocks cold: TMP36 (0.5 V at 0 °C, 10 mV per degree), the whole-number maths bug that says -50 °C, RGB sign at 4 °C and 10 °C. Saboteur: 10 k on the red leg.
- c3 Count the crowd: hold counts 150, bounce counts extra, change plus 50 ms ignore counts 10 of 10. Saboteur: pull-down removed.
- c4 Power for every stall: Uno 5 V budget (700 mA to 200 mA), servo and fan on a 4 x AA pack, shared GND, motor diode. Saboteur: servo power back on the Uno.
- c5 Share it safely: share, credit, ask first, keep off. Saboteur: phone numbers pasted into the draft page.
- c6 Expo night (boss): delay(2000) counts 2 of 12 visitors, millis() counts 12 of 12. Saboteur: LCD pins in the wrong order.
- Comics: Ira and the blinking lantern (PWM), Ira and the haunted counter (pull-down). Printable cases.html; fault keys only in teacher.html.
- `curriculum.json` Term 4 ready; Learn index now shows four Year 9 terms.

**Tests.** New `tools/learn-tests/test_lab_y9t4.mjs` 92 of 92. test_learn 83 of 83, Term 1 79, Term 2 73, Term 3 77, test_term2 29, all passing (local server with a root favicon.ico; without it every suite has one 404 failure, same on main). Not tested: real tablet or Chromebook, printing, screen reader.

## Year 9 Term 2 missions 3 to 6 (4 December 2026)

**What.** The last four Term 2 missions, same recipe as missions 1 and 2 (predict, try it on a virtual Uno, fix or choose, check, show-off log and remix). Term 2 now has all 6 missions.
- `m3-breathe.html` Make it breathe: PWM caught in slow motion (duty, average voltage, about 490 switches a second on pin 9), a breathing fade (512 steps x delay), why pin 13 cannot fade.
- `m4-night-light.html` Night light: LDR and 10 k divider on A0, analogRead 0 to 1023 (dark 49, room 660, bright 974), choosing a threshold that is off in a lit room and on at dusk, why the divider is needed. Remix mentions hysteresis.
- `m5-tune.html` Play a tune: frequency and pitch with a quiet square wave through the speakers, octaves, fixing the last note of Twinkle Twinkle (traditional), why tone() needs a delay. Passive and active buzzers explained.
- `m6-reaction-game.html` Reaction game (boss level): a playable two-player game (keys A and L), false starts, closing the "hold the button" cheat, millis() as a stopwatch.
- `common.js` and `curriculum.json`: missions 3 to 6 marked ready.

**Tests.** New `tools/learn-tests/test_term2.mjs` (29 checks: every step finishes, wrong answers do not count, the numbers on the pages). `test_learn.mjs` 63 of 63 (it now covers the four new pages too). The earlier favicon failure was the test server, not the site.
**Not tested:** sound through real speakers (the test browser has none), a real Uno wired the same way, a phone, a real Year 9 class. Electronics facts were checked by me against the Arduino Uno behaviour I know; a second review by someone else is still worth doing.

## 4.20 Low light boost (4 December 2026)

**Why.** On his laptop the camera itself gave only 10 frames a second in room light (15 with a lamp), whatever the app did. A 10 ms manual exposure gave 29.7. Many laptop webcams slow down in dim light like this, and every laptop is different, so the studio now measures the camera and decides for itself.

**What.**
- New `camera-boost.ts` (Low light boost). When the camera starts it is measured for 3 s (frames a second and picture brightness). If it gives under 80 % of its full speed and allows manual exposure, up to four exposure times are tried, longest (brightest) first, each fitting inside one frame. The brightest one that gives full speed with a bright enough picture is kept; failing that, one at least 40 % faster; otherwise the camera keeps its own automatic exposure. While running it watches the light: lights going off or on, or the camera slowing again, makes it choose again (at most every 45 s). Turning gestures off, changing the setting or a refused setting gives the camera its automatic exposure back; every start also resets it first.
- Controls, new Camera box: Low light boost (Automatic, the default; Always on; Off) and Speed limit (no limit, 20 or 15 frames a second for older laptops). A line says what the camera gave and what the boost did.
- `studio-gestures.ts`: counts the frames the camera itself gives (camFps) and the picture brightness (16 x 12 copy of every 10th frame), applies the speed limit.
- Studio Doctor: no more "Hand tracking froze" just after coming back to the tab (time without frames now counts from when the tab became visible). When the camera itself is slow, the Doctor no longer turns face and body down (that cannot help); it suggests the boost or a lamp or window instead. Report and `?test=1` show camera speed, brightness and boost.

**Tests.** New `tools/v3-tests/test_v420.mjs` (44 checks: the rules with his webcam's real numbers, the boost runner with a pretend camera including refusal, darkness, lights going off and stopping mid-try, and the real page with Chrome's fake camera: settings, remembered choice, Always on sets the exposure on the track, Off and Auto ask for automatic exposure, speed limit, Doctor return-to-tab, report line, camera released). Typecheck and build check pass. Learn tests 50 of 51: the one failure (a 404 for the test server's missing favicon) is the same on main.
**Not tested:** his real webcam with the boost in the app, how well hands are found in the darker boosted picture (the brightness floor of 45 of 255 is a first guess to tune with his readings), a phone, Safari (no exposure control there, so the boost stays off), a school laptop. The earlier Studio tests (test_v419 and older) are not in this repository, so they were not run.

## Learn pages join the site (4 December 2026)

**What.** The Year 9 Learn pages and the school backend move from the `learn-pages-03dec` folder into the site. Studio version stays 4.19 (no Studio file changed).
- `site/learn/`: Year 9 Term 1 (6 missions and a teacher page) and Year 9 Term 2 (2 of 6 missions). Live at /functions-lab/learn/ after merge.
- `site/learn/curriculum.json`: one list of every term and mission (Year 9 and Year 10, Terms 1 to 4). The new Learn index (`site/learn/index.html`) reads it.
- `site/sw.js`: the site's offline copy now leaves /learn/ pages alone. Before, it would have answered every Learn page with the saved main page.
- `tools/learn-backend/`: backend v2 (Worker, database, tests), with the 5 Dec review fixes. Not deployed.
- `tools/learn-tests/test_learn.mjs`: 51 checks (curriculum matches the pages, no em dashes or emoji, every page loads clean, keyboard, offline copy).
- `site/learn/THIRD-PARTY.md`: three.js r160 (MIT).

**Not done.** No link from the Studio yet; class sign-in still off (FM_API empty); not tested on a phone or with students.

## 4.19: Dance party copies your whole body, faster, and turns with you (2 December 2026)

**Why.** On his laptop the dancers did not copy his dancing, and when he turned round 360 degrees they did not turn. Four causes were found:
- In the dance party the body model ran only on every 4th camera frame (every 6th on a slow laptop), while the hand model ran on every frame and the face model on every 2nd. So at 10 camera frames a second, the dancers got a new body reading only 2 or 3 times a second.
- The camera looked for one person per dancer on the floor (6 by default), which makes the body model much slower even when only one person is dancing.
- Opening the dance party (and closing it) reloaded every camera model in one-hand mode, which froze the camera for several seconds.
- The dancers only copied arm height, shoulder tilt and jumps. Which way the body faced was never read.

**Changes.**
- Dance party: the body model runs on every camera frame, the face model not at all (the dancers do not use it) and the hand model on every 2nd frame (every 3rd on a slow laptop). The Studio Doctor report now says how many times a second the hands and the body were really read.
- New choice "People in front of the camera" (1 to 6, default 1, "fastest"). The camera looks for that many people, no longer one per dancer.
- Opening or closing the dance party no longer reloads the models. Only the gesture school needs both hands, so only it reloads them.
- The body and face models now run once on a blank picture while the studio starts, so their first real frame no longer stalls the camera (this made the worker look stuck and get replaced). When the processor reads hands faster than the graphics chip, the body and face models move to the processor too.
- A new model worker gets 8 seconds for its first frame (it picks graphics card or processor for every model then) before it counts as stuck; after that 3 seconds as before.
- Dancers copy arms, elbow bends, shoulder tilt, jumps, a step to the side and which way you face, including a full 360 degree spin (read from the body in metres, which gives depth; the picture is a mirror, so turning your left shoulder away turns the dancer's left side away). They glide between camera readings with smoothing that does not depend on the frame rate.
- Gesture school: the character turns its whole body the way you turn, and the body is read on every 2nd frame instead of every 4th. When you stop moving it faces the front again.

**Tests.** New `test_v419.mjs` (27 checks: facing angle, full turn counting, elbow bend, smoothing, a body sent spinning a full turn in a real browser, how often each model runs with the real model worker, no model reload on opening, the people choice). Version checks 4.18.1 to 4.19. `test_senses.mjs`: the head check now redraws the HUD after its fake face, because the fake camera's own face model (warmed up now) answers sooner and could overwrite it.
Not tested: his laptop, a real person dancing or turning, a phone. The test machine renders 3D without a graphics card, so its frame rates (1 to 4 a second) say nothing about his laptop.

## 4.18.1: Hand tracking recovers from a crashed model; the dance party follows raised arms (2 December 2026)

**Fix, from a Studio Doctor report on an Intel HD Graphics 620 laptop.** The hand model crashed inside its background worker ("Aborted()"), and after that the worker never answered again. The Doctor restarted the camera three times, but each restart started the same model on the same graphics card, so hand tracking froze again (17 times in about 10 minutes).
- A crashed worker now says so on every frame instead of calling the broken engine again, and a worker that stops answering for 3 seconds is treated the same way.
- The page replaces the worker while the camera keeps running. Nothing for the student to do.
- If it crashes a second time within 5 minutes, the models move to the processor (slower, but it does not depend on the graphics driver). The laptop remembers this for a week.
- The Doctor waits while the worker is being replaced instead of restarting the camera on top of it, and its report now says how often the models were replaced and why.

**Dance party follows raised arms better.** When you raise your hands on a laptop camera, the wrists often leave the top of the picture or come back faint, so the arm was read as down and the characters did not copy you. A faint wrist now counts, and when the wrist is missing the elbow is used (an elbow above the shoulder means the arm is up). A new line under the controls says what the camera is doing: off, not answering, cannot see you yet (step back), or how many dancers it is following. A crashed model also stopped the dance (the body model runs in the same worker), which the fix above covers.

**Tests.** New `test_v4181.mjs` (16 checks, real browser with a fake camera and the real model worker: crash, second crash, stuck worker; raised arms with faint or missing wrists; the camera line). Version checks 4.18 to 4.18.1.
Not tested: the real Intel HD 620 laptop. Why the model crashed there is not known (graphics driver or memory); this change makes the studio recover, it does not stop the crash itself.

## 4.18: The cast remade in Blender (2 December 2026)

**Smoother, better finished characters.** All 12 cast members were built again in Blender with smoother shapes (more segments on every curve, softer bevels), a soft vinyl clear-coat finish and gentler cheeks. Each was checked from seven angles (front, back, sides, top, bottom, three-quarter) in Cycles renders before going in. The Home cast row pictures were rendered again from the new models.

**New face shapes.** Every character now has a squint on both eyes, and all but Dot (whose face is a beak) have a frown as well as the smile and the surprised open mouth. In the gesture school the character now copies your frown and your squint too, from the camera's face reading. Small movements are ignored so a resting face stays calm.

**Size.** The models are stored compactly (quantized and lightly simplified with glTF Transform), 212 to 510 KB each, all passing the glTF Validator with no errors or warnings. Idle and hello animations are unchanged.

**Tests.** New `test_v418.mjs` (11 checks); `test_v414` checks the new face shapes in the game; version checks 4.17.1 to 4.18.
Not tested: a real camera (the frown and squint come from the face reading and were checked with numbers only), a real phone, Safari.

## 4.17.1: Changed 3D models now reach people who saved the old ones (2 December 2026)

**Fix.** The offline copy kept every 3D model it had ever saved, so after 4.17 a browser that had opened the Uno before still showed the old, plain Uno (found when checking the live site). The part and character models now have their own saved copy, named by a fingerprint of the models (`tools/build/make-sw.py`). When a model changes, the next update throws the old copies away and fetches the new ones the first time they are used. Models saved before this version are removed from the old store once. The camera, voice and compiler files keep their saved copy as before.

**Tests.** `test_v417` checks the new store (16 checks); version checks 4.17 to 4.17.1.

## 4.17: Detailed board models with printed artwork (2 December 2026)

**All five boards rebuilt in more detail (Uno, Nano, Mega 2560, ESP32 DevKitC, Pico).** Each was checked from seven angles in Blender renders and in straight top and bottom views, then fixed and rendered again.
- Printed silkscreen on both sides: pin names beside every header pin, board names, the white outline marks and the copper traces between parts. The text is drawn into pictures by a new script (`tools/models/silkscreen.py`) and put into the models by `tools/models/apply-decals.mjs`.
- Rounded board edges, header pins as separate blocks with pointed pins and gold pad rings, chips with real pin rows, pin 1 dots and printed part numbers, USB sockets with a mouth you can see into (mini on the Nano, micro on the ESP32 and Pico, B on the Uno and Mega), tact buttons, small resistors and capacitors.
- Uno: the ATmega328P sits in a DIP-28 socket. Nano: the FT232RL USB chip and the regulator are on the underside, as on the real board. Pico: half-round castellated edges and four mounting holes.
- Sizes are unchanged (from the datasheets). Model files are 234 to 386 KB and all pass the glTF Validator with no errors or warnings.

**Printed markings on kit parts.** TMP36 (TMP36 GZ), BC547, IRF520N (with G D S), L293DNE and 4N35 now carry their part numbers like the real parts in the kit. Fixed on the way: the flat face of the TO-92 parts (TMP36, BC547) pointed backwards; it now faces the front, as the notes said.

**Uno page.** Clicking one of the new small pieces (the chip's printed top, its socket, the USB tongue, the jack pin, the reset button frame, a capacitor top) now selects the part it belongs to. The camera now eases by time instead of by frame, so on a slow laptop it settles as quickly as on a fast one.

**Tests.** New `test_v417.mjs`. `test_v416` allows board files up to 400 KB; version checks 4.16 to 4.17.
Not tested: a real phone, Safari, a school laptop. The markings were compared with photos and datasheets of the parts, not with the physical kit.

## 4.16: More boards, datasheet badges, the Uno page, compare tables, TMP36 and servo on the workbench (2 December 2026)

**Four boards beyond the kit (Kit parts, new "More boards" group).** Arduino Nano, Arduino Mega 2560, ESP32 DevKitC and Raspberry Pi Pico, built in code like the kit models (new generator `tools/models/make-board-parts.mjs`, set 3, manifest `manifest-set3.json`). All pass the glTF Validator with no errors or warnings, 138 to 194 KB each.
- Sizes from the makers: Nano 45 x 18 mm (Arduino A000005), Mega 101.52 x 53.3 mm (A000067), Pico 51 x 21 mm with a 1 mm board (Raspberry Pi product brief and datasheet). The ESP32-WROOM-32E module is 18 x 25.5 x 3.1 mm (Espressif datasheet), but Espressif gives the DevKitC board size only as a drawing, so that board is marked "Typical size".
- Pin names follow the makers' pinouts (Nano 30 pins, ESP32 38, Pico 40). Chip and LED positions are approximate.

**More part animations.** Current flows through resistors and jumper wires (the resistor warms as it passes), diodes let it go one way only with the band lighting up, the breadboard rails light up in turn, the USB plug slides in and out, the TMP36 warms from blue to red, header pins and the 9 V snap glow, the stranded wire pulses, and the ESP32 sends Wi-Fi waves. Only the wooden base still just hops.

**Datasheet check of the chip page board table.** Every row was checked on 2 December against the maker's own datasheet or spec page; each now has a badge you can open to see the source. One figure changed: Raspberry Pi certified the Pico's RP2040 for 200 MHz in February 2025 (it was 133 MHz). Boards with a 3D model have a "See it in 3D" button.

**The Uno page (Kit parts > Uno page).** A full tour of the Arduino Uno R3 in our own words, in the twelve blocks of the design brief: hero with "Open on the workbench", model controls (3/4, top, bottom, front, rotate, labels, take it apart, Find the part), in short with six figures, specs in plain words with badges, 13 numbered parts that fly the camera to the part, strengths and watch out, pins in colour with names when you point at one, the first sketch with a Copy button, project ideas, facts, the quiz, and the board comparison. New module `studio-uno.ts`.

**Find the part.** Six questions on the Uno. Click the part on the model or press its row. Hint and "Skip and show me" are there; only first tries with no hint score. Results go to the activity log.

**Compare (Kit parts > Compare).** Which sensor? (LDR, TMP36, tilt sensor, potentiometer, button), Which output? (LED, piezo, servo, DC motor, LCD) and Which board? Press a name to open it in 3D.

**Workbench.** The Arduino header has 12 pins now: D3, D6, D8, D13 and A1 are new. Two new parts: a TMP36 (tap it to warm it; A1 shows the voltage and the temperature; a warning if it is in the wrong way round) and a servo (brown, red and orange plug; it turns to the angle the Servo library asks for). Two new guided projects: temperature sensor on A1, and servo on pin 9.

**More exact servo angles.** The chip emulator now also reports the length of each pin's last pulse, so the workbench servo and the level-crossing barrier in the session projects show the exact angle (before, an average over 50 ms could be up to 13 degrees out).

**Rezzy's picture.** On the Home screen the caterpillar's head was cut off at the edge of its card. The picture was rendered again from the model so the whole character shows.

**Tests.** New `test_v416.mjs` (54 checks). `test_kit` now expects 39 parts; `test_parts` and `test_v37` expect 10 workbench projects; version checks 4.15 to 4.16.
Not tested: a real phone, Safari, a school laptop, a real servo or TMP36, a real camera.

## 4.15: Dance party, Session 1 to 3 projects, how the chip works (2 December 2026)

**Dance party (button in Learn the moves).**
- Up to 30 dancers, all different: the 12 cast characters first, then kit parts (LEDs, servo, Uno, button, motor and more).
- Eight beats made in the app with the Web Audio API, so there are no sound files and nothing to licence: four pop beats and four phonk style beats with a cowbell tune. They are our own patterns; no existing song is copied.
- Three set dances that call each move on screen (Bounce, Sway, Wave, Clap, Reach, Twist, Robot, Jump), plus Free dance.
- The body model can now follow up to 6 people at once while the party is open (1 at all other times). Those students steer the front dancers, left to right; the other dancers follow the set dance. A Class energy bar rises when they move.
- Record saves a video of the characters and the music (WebM or MP4, whichever the browser supports). The camera picture is never in the video, and the file stays on the device.
- New module `studio-dance.ts`. Pure helpers: `moveAt`, `movePose`, `partyGrid`, `pickDancers`, `bodyPose`, `orderBodies`, `recordingName`.

**Session projects (Lessons tab).** All 14 projects from Sessions 1 to 3, from the mission cards and the Lesson 3 circuit guide:
- Session 1: Blink. Session 2: traffic light, pedestrian crossing button, automatic street lamp, smart crossing at night.
- Session 3: the four button circuits (pull-down, floating, pull-up, INPUT_PULLUP), street lamp versions 1 to 3, classroom comfort monitor, level-crossing barrier.
- Each project has its breadboard picture (drawn by `tools/diagrams/gen_projects.py` in the circuit guide's style, with the guide's hole numbers), the Read, Decide, Act plan, the numbered wiring steps, the program with a Copy button, and things to investigate.
- Run this project compiles the program with the in-app Arduino compiler and runs it on the emulated Uno. Inputs: a hold button (wired pull-down, pull-up or floating to suit the project), a light slider on A0 and a temperature slider (TMP36 on A1). Outputs: named lamps, the barrier arm angle read from the servo pulses, the piezo, and the Serial Monitor.
- New module `studio-projects.ts`.

**How the chip works (Lessons tab).** What the words on a microcontroller's datasheet mean, each with something to try: 8-bit (flip the bits, overflow), the 10-bit ADC (compare with 8 and 12 bits), timers and prescalers, PWM, the three kinds of memory, and a table comparing six boards (Uno R3, Nano, Mega 2560, Uno R4 Minima, ESP32 DevKit, Raspberry Pi Pico) with a 3.3 V warning. New module `studio-chipschool.ts`. The board figures are the makers' published ones and were not re-checked against each datasheet for this version.

**Learn the moves fixes.**
- On phones the character picker was squashed to a thin strip, so names and pictures were hidden. It now keeps its full height.
- Players who had opened the game before 4.14 still got Bolt, because the old game saved its own starting character. Only a character the player presses is kept now; everyone else starts with Watt.
- The line under the card names the character on screen.

**Tests.** New `test_v415.mjs` (56 checks). `test_v414` updated for the picker rule. Version checks 4.14 to 4.15.
Not tested: real music through speakers, a real camera with several real people, recording on a phone or in Safari, a school laptop.

## 4.14: The cast in the gesture school (2 December 2026)

**Learn the moves now has the whole cast.** All 12 Blender characters (Ohm, Watt, Zip, Tinker, Lumi, Sweep, Blinky, Buzz, Rezzy, Dot, Tino, Sunny) can copy the player. The picker shows each one with its picture. Bolt, Mochi and Pip stay at the end of the list. Watt is the first character for new players. A player who picked a classic character before keeps it.
- Arms follow the player's hands from the shoulder. Pinching shows a gold ring at the hand, and a fist shows a small ball.
- Lumi, Buzz, Rezzy and Tino have no arms, so two glowing hands float beside them. Every move still shows on screen.
- Head turns, eye moves and blinks follow the player's face.
- New module `studio-mirror-cast.ts`, with pure helpers `armTurn`, `faceShapes` and `fitScale`. The game keeps the arm state, so changing character mid-move does not reset it.

**Smile and surprise face shapes.** Every mouth now has two shapes, `mouthSmile` and `jawOpen`. They use the same names as the face scores from MediaPipe's face model.
- When the player smiles, the character smiles. When the player opens their mouth wide, the character makes a round "oh" and widens its eyes.
- After a passed move it hops with a big smile. When a new move starts it looks surprised for a moment.
- Dot (the penguin) has a beak, so it has no mouth shapes.

**Character files.** The models were rebuilt in Blender:
- Rig tags in the glTF node extras (`rig`: arm_screen_left, arm_screen_right, head, eye, mouth) plus the two mouth shapes.
- Then made smaller with glTF Transform (dedup and prune, a build tool only).
- The 12 files are now 150 to 397 KB each, about 30% smaller than in 4.12, so they load faster. They still have the `idle` and `hello` animations.
- All pass the Khronos glTF Validator with 0 errors and 0 warnings.

**Header (follow-up to 4.13).** The header no longer animates its size when it folds. When it folds, the browser moves the scroll position up by the header's lost height (about 77 px) so the text stays in place. An animated fold made that happen in small steps for a fifth of a second.

**Tests.** New `test_v414.mjs` (25 checks). `test_v41` now expects 15 characters instead of 3. Version checks are 4.13 to 4.14. `test_senses` now waits 0.3 s for the header to fold before checking that the page keeps still, and it prints what the HUD said.
Not tested: a real camera on a real face, a phone, Safari.

## 4.13: Look and feel of the studio pages (2 December 2026)

**Header.**
- About 50 px shorter (208 to about 160 px on a 1280 x 800 laptop). All 12 tabs now sit on one row, with a gold bar under the chosen tab. On a narrow window the row scrolls sideways with soft edges instead of wrapping.
- The header folds into one slim row (about 85 px) once you scroll down on a laptop or desktop, and opens again near the top. When folded, only the controls that are switched on stay visible. New module `studio-chrome.ts` (pure rule `compactState`, tested).
- The sticky left column and in-page jumps follow the real header height (CSS variable `--hdrH`), so nothing hides under the header any more.
- Phones: the level picker sits on one row, the control chips sit on one row that scrolls, and the "what just happened" line is read out to screen readers but no longer takes a row. Header about 190 px instead of 270 px. The bottom tab bar fades at its right edge to show it scrolls.

**Buttons, focus and panels.**
- One keyboard focus ring everywhere: indigo on light pages, gold on the midnight header and in dark mode, 3 px with a soft halo.
- Buttons press down slightly when clicked. Switched-off buttons (Pause, Stop before Run) now look switched off with a dashed edge instead of being faded.
- Touch screens: buttons are at least 44 px high.
- Panels have a little more room and the same heading size.

**Accessibility fixes (checked with axe-core, used in tests only).**
- Text that failed WCAG AA contrast: locked mission steps, the Askers group name in Machines, and the lesson numbers in Lessons.
- Control chips are now a group, and only the "what just happened" line is a live status.
- The breadboard picture in the Circuit picture box is a group (it has buttons inside it).
- Serial output is a log; the Activity panel has its own name; the version line sits in the page footer.
- Result: no serious or critical WCAG A or AA problems on any of the 12 tabs (before: 5 kinds, on 6 tabs).

**Tests.** New `test_v413.mjs` (31 checks). Version checks 4.12 to 4.13 in launch, compiler, report, kit, v412, v43, v44, v46, v48, v49.
Not tested: real phone, Chromebook, Safari, Firefox, a real screen reader.

## 4.12: The character cast and moving kit parts (1 December 2026)

**The cast.** Twelve original characters, made in Blender, each one a part from the kit: Ohm (robot guide), Watt (9 V battery), Zip (electron), Tinker (capacitor), Lumi (RGB LED), Sweep (servo), Blinky (LED), Buzz (piezo buzzer), Rezzy (resistor), Dot (diode), Tino (Arduino Uno), Sunny (light sensor).
- Files: `cast/*.glb` (243 to 482 KB each, every one with two animations: `idle`, a 4 s loop, and `hello`, a hop and a wave), `cast/*.webp` posters (2 to 15 KB) and `cast/cast.json`. Made by the scripts in the laptop folder `studio-v2/studio-typescript-30nov/characters-cast-animated-01dec/`.
- New module `studio-cast.ts` (loaded lazily): a stage that draws a few characters, a shared "last input" clock, and the studio buddy.

**Home screen.**
- The top now has a 3D stage with Watt, Ohm and Zip. Posters show at once; the live 3D stage fades in when the browser is idle (not at all with "save data" on).
- While you move the mouse or type, the characters only breathe. After 4 quiet seconds they play their full idle animation (bounce, blinks, head tilt and their own move: Sweep's tail, Buzz's wings, Lumi's gills...). Pointing at one makes it say hello, with a speech bubble.
- New "Meet the cast" row: 12 buttons (keyboard and screen reader friendly). Picking one brings it to the middle of the stage.
- Eight cards now, including **Kit parts** and **Gesture school**. Cards and icons have a small lift and wiggle on hover.

**Studio buddy.** After 30 quiet seconds in the studio, one character pops up in the bottom left corner with a line about itself, and leaves as soon as you move. It never shows while the Home screen, the gesture school, the camera or a dialog is open, or with reduced motion. It is decoration only (hidden from screen readers).

**Kit parts.**
- Better light: a soft studio light (three.js RoomEnvironment, vendored from r187, MIT) and film-style tone mapping. Plastics get a glossy clear coat. Sizes and colours are unchanged, so the parts stay true to the datasheets.
- Soft shadow under each part and a deeper card background.
- Pointing at a card (or giving it keyboard focus) plays a short animation in the card: LEDs glow, the RGB LED cycles colours, the servo horn sweeps, the motor shaft spins, the button presses, the knob turns, the buzzer shakes, the Uno blinks its L light, the tilt sensor rocks, the LCD lights up, chips flash their pin 1 mark, the gels fan out, and every other part hops.
- The detail view plays the same animation, with a "Pause the animation" button.
- Reduced motion: no hover animations and no buddy.

Other: the offline copy keeps the 12 posters; the character models are saved the first time they are used (like the kit models). Version strings say 4.12.

Tests, headless Chrome:
- New `test_v412` 51 of 51: cast files and animations, helpers, the Home stage (only 3 models downloaded, characters drawn, breathe while busy, full idle after quiet, hello on hover), the cast row (pick, pressed state, keyboard), phone layout, kit thumbnails, hover animation (frames drawn, picture changes, stops on leave, works with keyboard focus), pause button, reduced motion, the buddy (appears, leaves on input, stops drawing once hidden, stays away while a dialog is open), the stage pauses while the gesture school runs, no console errors.
- Full run before the change: 33 suites, 655 checks, all passed. After: 34 suites, 704 passed, 2 failed in test_v46 (the update bar after a new version); test_v46 then passed 3 times out of 3, so those two checks are counted as unsteady.
- Two real problems found by the old tests and fixed: the buddy kept drawing after it hid (it slowed the camera start in test_bench_hands), and the Home stage kept drawing behind the gesture school (it made a body-tracking timing check in test_v47 fail now and then). Both now stop. Changed older checks: Home card count 6 to 8 (test_v41) and the version checks 4.11 to 4.12 in nine tests.

Not tested: a real phone, Chromebook, Safari or Firefox; the speed of the 3D stage on a school laptop.

## 4.11: Kit parts page (1 December 2026)

A new tab, **🧩 Kit parts**, shows every part of the Arduino Starter Kit (K000007) as a 3D model.
- 35 models: the 12 earlier ones and 23 new ones (the rest of the kit, from the LCD and servo to the breadboard, cables, header strip, gels and wooden base). They are made by our own scripts from simple shapes, no outside models: `tools/models/make-parts.mjs` and `make-kit-parts.mjs`. `tools/models/build-catalogue.py` writes `site/v3/parts/parts.json`.
- Each card shows a 3D picture, the group, how many come in the kit box, and a badge saying where its sizes come from: **From the datasheet**, **From Arduino part sheet** or **Typical size** (not measured yet). 8 parts are from datasheets.
- Search, group buttons (Board, Power, Wiring, Input, Output, Passive, Chip) and "Only parts in the kit box".
- Pick a part to turn it with the mouse, a finger or the arrow keys, zoom with the wheel or + and -, and read its size, legs and sources. Escape goes back to the grid.
- Loading: nothing of the Kit page is fetched when the studio opens. The first time the tab is opened it fetches its code, the three.js model loader (vendored from three r187, MIT) and the 35 models (about 1.6 MB). The service worker then keeps them for offline use.
- Datasheet check while building the models: the Uno model's 68.58 x 53.34 mm was already right (the 66.04 and 50.80 mm on the Arduino drawing are hole positions), and so was the LCD window (64.5 x 14.5 mm). Piezo leads are 0.8 mm (Murata drawing).
- Version strings: the page and the reports say 4.11.

Tests, headless Chrome:
- New `test_kit` 39 of 39: data on disk, search and filters, all 35 thumbnails drawn, detail view, drag and keys turn the model, Escape and focus, phone width, nothing loaded before the tab is opened, no console errors.
- Full run: 33 suites. All passed after two tab-count checks were changed from 11 to 12 (test_launch, test_v43; the new tab is the reason) and seven version checks from 4.10 to 4.11. The tests are not in this repository.

Not tested: a real phone, Chromebook, Safari or Firefox; the models against the real parts (14 sizes are typical and listed for measuring).

## TypeScript migration, step 4: Vite (1 December 2026)

No change students or teachers can see. The version stays 4.10.
- `npm run dev` starts a Vite dev server (http://localhost:5173/) that runs the studio straight from the TypeScript in `src/v3` and reloads the page when a `.ts` file is saved. Settings in `vite.config.ts`.
- `npm run build` is now one command for the whole build: TypeScript, the scripts inside `index.html`, then `sw.js`.
- The last seven scripts written inside `index.html` (speed numbers, collector address and agreement, agreement screen, welcome screen, install bar, saved copy, test mode) are TypeScript now: `src/v3/inline-*.ts`, strict. The build puts them back inside the page, so there are no extra requests and they run at the same moment as before. Every `<script>` tag that is built names its file (`data-src`).
- The four worker lines carry a `/* @vite-ignore */` comment so Vite leaves the workers alone. The comment is the only change in the three built files concerned.
- New build tools only (not shipped to users): `vite` 8.4.0 (MIT) and `@types/node` (MIT). Vite brings `lightningcss` (MPL-2.0) as a build tool inside `node_modules`; nothing of it is copied into the repo or the site. A `package-lock.json` now pins the build tools.
- Not done on purpose: bundling the studio with Vite. A trial build changed the code in all 28 files (`const` to `var`, imports moved, a preload helper added), so it would no longer be the code the tests check. Details in `docs/TYPESCRIPT-MOVE.md`.

Checks:
- Token comparison (layout and comments ignored) against the code before this step: the seven page scripts and all 28 built files are the same code. The HTML outside the scripts is byte for byte the same.
- First visit, saved copy off, headless Chrome, two rounds of 9 visits: ready in 356 and 329 ms before, 331 and 310 ms after (within the noise); 29 requests both; about 2.8 MB both.
- The dev server was opened in headless Chrome: page ready, test mode, workers and a lazy module loaded, no console errors.
- Full suite before: 32 suites, 616 of 616. After: 613 of 616 on the first run. One compiler check looked for the exact worker line text and did not allow the new comment: the test was updated to allow it, then test_compiler passed 47 of 47 three times. Two chip checks failed once ("bright (90%)" and "workbench fed by the chip", PWM read at 0.83 while still rising to 0.9); test_chip_ui then passed 13 of 13 six times. Treated as unsteady timing; the chip code is unchanged.
- The tests are not in this repository. One test file changed (test_compiler line 27).

Not tested: a real phone, Chromebook, Safari, Firefox or camera; `npm run dev` on Windows.

## 4.10: the Arduino compiler is inside the studio (30 November 2026)

"Run on a real chip" now works on the public website, with no server and no Windows program. Before this it only worked in the desktop version.
- The compiler is the Arduino IDE's own (GNU GCC 7.3.0 with Arduino's patch, binutils 2.42, Arduino AVR core 1.8.8), built as WebAssembly by the startabit/avr-gcc-wasm project, release v1. Its 12 files are in `site/v3/vendor/avr-gcc/`, byte for byte as released, with their licence texts (including Emscripten's) and a `SOURCES.md` (source archives, build scripts, checksums; all eleven source archives were downloaded and matched). Nothing in them was changed.
- New `compile-worker` (TypeScript, strict): started only when Run on a real chip is pressed. Opening the page fetches nothing of the compiler. The first press fetches about 6.5 MB (largest file 4.4 MB) and shows the progress; later compiles reuse the loaded compiler.
- New `sketch-prep` (TypeScript, strict): adds `#include <Arduino.h>` and function prototypes, so a function can be used above the place it is written, as in the Arduino IDE, and keeps the student's line numbers in messages.
- Plain-words messages: the compiler loading with its size, mistakes with line numbers and a hint ("Did you mean digitalWrite?"), "This program is too big for the Uno", too little memory, a library the studio does not have, no internet.
- Libraries that come with it: Servo, Wire, SPI, EEPROM, SoftwareSerial, Adafruit_NeoPixel, HCSR04.
- The service worker does not fetch the compiler at install. It saves it the first time it is used; after that it works offline.
- The desktop version keeps `./build` (arduino-cli) as a spare, used only if the in-app compiler cannot load.
- The step-by-step teaching Run button is unchanged.
- Docs: `docs/COMPILER.md`, a new section in `site/v3/THIRD-PARTY.md` with the points for the legal check.
- Version strings: the page and the reports say 4.10.

Measured (headless Chrome on the test machine, not a school device):
- First visit, saved copy off, 14 visits each: page ready in about 340 ms before and after; 29 requests before, 28 after; about 2.8 MB both; no compiler file fetched.
- From pressing Run to the chip running, first time: about 1.3 s on a local server (the download will take longer on school wifi). Later compiles: 0.1 to 0.3 s.
- Program sizes against the Arduino IDE (no link-time optimisation here): Blink 1,058 bytes (IDE 924), nightlight 2,914 (2,398), serial 2,366 (1,930).

Tests, headless Chrome:
- Before, on the untouched code: 30 suites, 556 checks, all pass.
- After: 32 suites, 616 checks. New `test_compiler` 47 of 47 (run five times). `test_chip_ui` 13 of 13: it now runs without the Windows compiler and needed no change. One check failed once on the full run ("HUD reports the head" in the senses suite, the known unsteady one); the senses suite then passed 23 of 23 three times in a row. The voice test gives the same answers as before.
- The three test sketches behave like the Arduino IDE builds on the emulated Uno: pins 9 and 10 and Serial over 6 seconds. 58 to 60 of 60 samples are identical; the rest differ by 0.01 in a PWM share in one 100 ms window (about 1 ms of timing).
- The tests are not in this repository. Seven existing test files had their version checks changed from 4.9 to 4.10.

Not tested: a real Chromebook, a real phone, Safari or Firefox, slow school wifi, a real Arduino. GitHub Pages serving the `.wasm.gz` files was not tested before the merge.

## TypeScript migration, step 3b part 3 (30 November 2026)

No visible change. Version stays 4.9.
- The last two modules are TypeScript with strict checking: `studio-mirror` (gesture school) and `studio-bench` (the 3D workbench, the largest module). All 23 module files are now converted.
- Each built file was compared with the old file token by token, ignoring layout and comments: the code is the same in both.
- Still plain JavaScript, for step 3c: `studio-app.js`, the script inside `index.html` and `studio-inst.js`.
- Tests on the built files, headless Chrome: 29 suites, 556 checks, all pass. The voice test gives the same answers as before. Not run: `test_chip_ui` (it needs the Arduino compiler, a Windows program). Nothing was tested with a real camera, hand, microphone or Arduino.

## TypeScript migration, step 3b part 2 (30 November 2026)

No visible change. Version stays 4.9.
- Three more modules are TypeScript with strict checking: `studio-test` (test mode panel), `studio-doctor` (the Studio Doctor) and `studio-gestures` (the camera loop and where the hand models run). 21 of 23 module files are converted.
- Each built file was compared with the old file token by token, ignoring layout and comments: the code is the same in all three.
- New shared shapes in `src/v3/types.d.ts`: the tracker's health numbers, one model answer, the hands the page receives, and the parts of MediaPipe the studio uses.
- Tests on the built files, headless Chrome: 29 suites, 556 checks. Two checks in the doctor suite failed once on the full run ("a frozen camera loop is restarted automatically" and "an error in one frame does not stop the camera loop"); the doctor suite then passed 23 of 23 three times in a row, so it is timing on the test machine, not the code. The voice test gives the same answers as before. Not run: `test_chip_ui` (it needs the Arduino compiler, a Windows program). Nothing was tested with a real camera, hand, microphone or Arduino.

## TypeScript migration, step 3b part 1 (30 November 2026)

No visible change. Version stays 4.9.
- Four more modules are TypeScript with strict checking: `avr-runner` (the emulated Arduino Uno), `voice-logic` (spoken commands), `voice-vosk` (the offline voice model) and `hand-worker` (the camera models). 18 of 23 module files are converted.
- Each built file was compared with the old file token by token, ignoring layout and comments: the code is the same in all four.
- `hand-worker` is a classic worker. The build script now removes the `"use strict"` line that the compiler adds to such a file, so the worker runs exactly as before.
- The three stand-in type files from step 3a (`avr-runner.d.ts`, `voice-logic.d.ts`, `voice-vosk.d.ts`) are removed. New: `src/v3/vendor/avr8js.d.mts`.
- Tests on the built files, headless Chrome: 29 suites, 556 checks. One check failed once on the full run ("HUD reports the head" in the senses suite, the known unsteady one); the senses suite then passed 23 of 23 three times in a row. The voice test (9 recorded phrases) gives the same answers as before. Not run: `test_chip_ui` (it needs the Arduino compiler, a Windows program). Nothing was tested with a real camera, hand, microphone or Arduino.

## TypeScript migration, step 3a (30 November 2026)

No visible change. Version stays 4.9.
- Nine small page modules are now TypeScript with strict checking: `spice-worker`, `avr-worker`, `studio-3d`, `studio-chip`, `studio-report`, `studio-serial`, `studio-tune`, `studio-senses`, `studio-activity`. 14 module files are converted in total.
- Each built file was compared with the old file token by token, ignoring layout and comments: the code is the same in all nine.
- New build-only package: `@types/three` 0.187.0 (MIT), the types for the three.js version the studio already ships. Nothing from it reaches users.
- New shared shapes in `src/v3/types.d.ts`: chip pins and commands, pin history, activity log lines, the activity log, the agreement screen.
- `body-logic`: the `base` argument of `lookScore` and `lean` now asks only for the fields it reads. Types only: the built file is unchanged.
- Tests on the built files, headless Chrome, before and after: 29 suites, 556 checks, all pass, and the voice test (9 recorded phrases) gives the same answers. Not run: `test_chip_ui` (it needs the Arduino compiler, a Windows program). Nothing was tested with a real camera, hand, microphone or Arduino.

## TypeScript migration, step 2b (30 November 2026)

No visible change. Version stays 4.9.
- `hand-tracking` (1 euro filter, gesture shapes, steady left and right hands, hand feel, calibration) and `circuit-netlist` (the SPICE netlist builder and reader) are now TypeScript with strict checking.
- Every module that has no page code is now converted: 5 of 21 module files. Shapes for hands, profiles, tracks and SPICE results are in `src/v3/types.d.ts`.
- Remaining work is listed with sizes in `docs/TYPESCRIPT-MOVE.md`.

## TypeScript move, step 2a (30 November 2026)

No visible change. Version stays 4.9.
- `circuit-logic` (the breadboard rules: which holes are joined, LED current, short circuits) is now TypeScript with strict checking. Part, source and result shapes are in `src/v3/types.d.ts`.
- Tests on the built file: hands_circuit 17, spice 9, parts 17, bench_hands, v46 24 all pass.

## 4.9 (30 November 2026)

### Fixes from the first real phone test
- **"I agree" could not be pressed in test mode on a phone.** The test panel sat on top of the agreement and could not be folded. The agreement is now above everything, and the test panel, the camera box and the Doctor button stay hidden until it is accepted.
- **Touch seemed dead on the Welcome screen.** The open test panel covered its buttons. The test panel now starts folded (press Show to open it) and sits above the tab bar instead of on it.
- **Gesture school, "touch the stars": the third star could not be touched.** The ring was compared with fixed spots on the whole screen, not with where the stars are drawn, so on a tall phone screen the third spot was somewhere else. Stars are now judged where they are drawn, in screen pixels, and either hand counts.
- **Gesture school turns on what it teaches.** While it is open the camera reads two hands, the face and the body, whatever the settings say. If the camera was already running in one-hand mode it restarts once (a short pause). Closing the school goes back to the saved settings.
- **Camera box on a phone:** when small it is now just a camera icon with its two buttons.

### Circuit picture instead of wiring in words
- On the studio page, "What goes where" (sentences such as "D9 to red wire to column 3") is replaced by **Circuit picture**: one breadboard drawing with the three LEDs, the button, the light sensor and every wire. Tap a part, a wire or a name to light up its path; the rest dims.

### Tests
- New `test_v49.mjs`: 19 checks. Updated for the new behaviour: test_v41 (stars), test_v44 (panel starts folded), test_v47 (camera restart). All suites pass.
- Not tested: a real phone. These fixes come from one real-phone report and were reproduced on a phone-sized touch screen in headless Chrome.

## TypeScript move, step 1 (30 November 2026)

No visible change. Version stays 4.8.
- The project now has a TypeScript build. Sources are in `src/v3/`; `npm run build:ts` writes plain JavaScript into `site/v3/` under the same file names.
- Moved to TypeScript with strict checking: `gesture-logic` and `body-logic`, plus shared shapes in `src/v3/types.d.ts`. The built files differ from the old ones only in layout and a "GENERATED" first line.
- GitHub now also runs a type check and fails if `site/v3` is out of date with `src/v3`.
- The plan and the rules are in `docs/TYPESCRIPT-MOVE.md`.
- Tests: gesture_logic 8, body_voice 21, tracking 11, hands_circuit 17, hud 9, v45 32, v46 24, v47 18, real_pixels 19 all pass on the built files.

## 4.8 (30 November 2026)

### Agreement screen and required usage reports
- **Agreement screen on the online studio.** The first visit shows "Before you start": what is collected, what is never collected (camera pictures, sound, names), and the under 16 rule. Three choices: "I agree and want to start", "Read the full agreement", "I do not agree". The app cannot be used behind it. The choice is remembered on the device (`fms-agree`, agreement version 1) and is asked again only if the agreement changes.
- **Nothing is kept or sent before "I agree".** After agreeing, the visit and the agreement version are reported.
- **The switch "Send reports to the app's developer" is gone.** On the online studio usage reports are part of the app. Own copies (a teacher's laptop folder) send nothing unless a collector address is typed in, as before, and show no agreement screen.
- **Activity log page** shows the device code, the contact email for seeing or deleting data, and a "Read the agreement" button.
- Full agreement text: 13 points, contact singholini.labs@gmail.com, reports kept up to 12 months, New Zealand law. Draft, not checked by a lawyer.

### Collector (needs `wrangler deploy` once)
- `POST /forget?key=ADMIN_KEY&device=CODE` deletes every line stored for one device (`&dry=1` counts only).
- A daily clean-up deletes reports older than 12 months.
- Ask AI now knows what the studio is, so its answers no longer mention a Tools menu or COM ports.

### Tests
- New `test_v48.mjs`: 25 checks. `test_report.mjs` updated for the removed switch. All other suites pass.
- Not tested: a real phone or camera, and a real person reading the agreement.

## 4.7 (30 November 2026)

### Gesture school characters answer faster
- **Arms follow the hands on every camera frame.** Before, once the body model had seen you, the arms waited for the next body frame, and on a slow laptop the body model only ran on every 6th camera frame. The body model still gives the shoulder point and a little elbow bend. A late body frame can no longer pull an arm back while the hand is in view.
- **Easing no longer depends on the frame rate.** Bolt, Mochi and Pip used to move a fixed share of the way on every drawn frame, so a device drawing 20 frames a second was three times laggier than one drawing 60. Now the time is fixed (`easeK`, `EASE` in `studio-mirror.js`).
- **While the game is open** the camera loop reads the face on every 2nd frame and the body on every 4th, never both on the same frame (`focus: 'game'`). The 3D workbench and 3D scope stop drawing behind the game (`body.fms-game`).
- **Phones and tablets** draw the character without edge smoothing and at a pixel ratio of at most 1.25.

### Fixed
- The first visit after upgrading to 4.6 reloaded itself once, a few seconds after opening, on devices that had opened the first app at the site root before. The update check now only counts the studio's own saved copy.

### Before and after
- Time for an arm to cover 90% of a jump (formula): 117 ms at 60 frames a second, 233 ms at 30, 350 ms at 20 before; 100 ms at any frame rate after.
- Longest wait for fresh arm data on a slow laptop (camera loop at 10 frames a second): 600 ms before (every 6th frame), 100 ms after (every frame).
- Worst case added together: about 950 ms before, about 200 ms after.
- Measured in headless Chrome: 106 ms on a free page, 137 ms with the page slowed to about 15 frames a second.

### How it was tested
- New `test_v47.mjs` 18 of 18. Every other suite passed, including `test_v46.mjs` (24) with the update fix.
- Headless Chrome with a fake camera and made-up hand and body points. Not tested with a real camera, a real person or a phone.

## 4.6 (30 November 2026)

### Faster loading
- **The welcome screen shows with the first paint.** A card pressed before the page is ready is remembered and carried out as soon as it is.
- **The page file is 127 KB, down from 974 KB.** The four big scripts moved into their own files: `studio-lab3d.js` (three.js and the 3D lab bench, 665 KB), `studio-app.js`, `studio-inst.js` and `vendor/sortable.min.js`.
- **The 3D parts load after the page is usable**: first the 3D lab bench, then the 3D workbench (with its own copy of three.js), then the 3D scope. Opening the Workbench asks for it at once. While the lab bench is on its way its place says "Getting the 3D lab bench ready". If it cannot be fetched, the circuit diagram shows with a plain note and the saved 3D or diagram choice is left alone.
- **Start-up parts are fetched together** (modulepreload) instead of one after another.
- **Saved copy (service worker, `sw.js`)**: after the first visit the studio opens from a copy kept on the device, so a second visit downloads nothing and it works with no internet. Big files (3D engine, camera and voice models, circuit engine) are saved the first time they are used. It starts 2.5 s after the page has loaded, so the first visit is not slowed.
- **Updates**: when a newer version has been fetched, an untouched page reloads by itself; a page in use shows a bar "A newer version is ready. Update now".
- `tools/build/make-sw.py` writes `sw.js` (file list and fingerprint). It must be run after any change to `site/v3` and before committing.
- Add `?nosw=1` to the address to open without the saved copy.

### Before and after (headless Chrome, CPU 4 times slower, 10 Mbit/s, files not compressed, median of 3)
| | 4.3 | 4.6 first visit | 4.6 second visit |
|---|---|---|---|
| Welcome screen visible | 7.9 s | 0.9 s | 0.8 s |
| Page usable (buttons answer) | 7.9 s | 1.4 s | 0.8 s |
| Page ready event | 4.2 s | 1.0 s | 0.65 s |
| Downloaded before usable | 3181 KB | 424 KB | 0 KB |
- Not improved: the total work the processor does to start the 3D parts is about the same (4.4 s of blocked time at 4 times slower). It now happens after the page is usable instead of before.

### How it was tested
- New `test_v46.mjs` 24 of 24: welcome screen before the app starts, early card press, 3D parts after usable, diagram choice kept, failed 3D download, saved copy, network off, lesson pages unaffected, both update paths. Every other suite passed.
- Headless Chrome only. Not tested on a real laptop, phone or school network.

## 4.5 (30 November 2026)

### New: hand feel
- **Ring speed** slider (30% to 250%). Lower it when the ring jumps too far for a small hand movement. It works by making the reach box wider or narrower around its centre.
- **Steadiness** slider (0 to 100). Higher stops the ring shaking; lower makes it follow faster. It sets the 1 euro filter that was already in the tracker (50 is the old fixed setting).
- **Trackpad mode.** The ring moves by how far the hand moves, like a laptop trackpad. Slow careful moves are scaled down and quick moves up. A fist holds the ring still while you bring your hand back. A hand that leaves and comes back finds the ring where it was.
- **Calmer start on phones**: 60% speed and steadiness 72. Laptops start exactly as before.
- The panel is on the **Controls** page ("Hand feel") and beside the **3D workbench**. Both stay in step. Settings are saved on the device (`fms-hand-tune`). "Fit to my reach" starts the existing hand fitting steps. "Back to normal" resets.
- **Sticky holes** on the workbench: the green landing marks keep their hole until another hole is clearly closer, so a hand resting between two holes no longer makes them flip.
- Test mode now also copies the hand feel settings.
- New files: `studio-tune.js`. Changed: `hand-tracking.js`, `studio-gestures.js`, `studio-bench.js`, `index.html`.

### Before and after (simulated shaky hand at 20 camera frames a second, not a real hand)
- Phone (390 px wide), hand held still: ring shake 0.6 px before, 0.2 px after.
- Phone, hand moves 5% of the camera picture: ring travels 32 px before, 20 px after; 12 px in trackpad mode with a slow move.
- Laptop (1366 px wide): shake 2.2 px at normal (unchanged), 1.3 px at steadiness 80. Lag in a quick reach: 22 px at normal, 34 px at steadiness 80.

### How it was tested
- New `test_v45.mjs` 32 of 32 (maths with a simulated hand, and the page in headless Chrome at laptop and phone size). Every other suite passed.
- Not tested with a real camera, hand or phone. The phone numbers above are simulations; the real feel must be checked on his phone with test mode.

## 4.4 (30 November 2026)

### New
- **Test mode.** Open the studio with `?test=1` at the end of the address (or use "Open test mode" on the Activity log page). A small panel shows real numbers from that device: how long the page took to load, screen frame time and stutters, camera frames each second, hand model time, how much the hand ring shakes and travels, and the drawing time of the gesture school characters and the 3D workbench.
- A short checklist (page opened, camera, ring, pinch, workbench, voice, gesture school) with Yes and No buttons and a note box.
- **Copy results** puts all of it on the clipboard as plain text, ready to paste into a chat. The same numbers also go into the activity log.
- The panel file (`studio-test.js`) is only downloaded in test mode. Normal visits are unchanged apart from a few running averages kept in memory (`window.FMPerf`).
- New tool `perf_measure.mjs` in the laptop folder: measures loading in headless Chrome slowed down to act like a cheap school laptop.
- Version 4.4 on the version line, the Home screen and in reports.

### Before numbers (4.3, headless Chrome, CPU 4 times slower, 10 Mbit/s, empty cache, files not compressed)
- First thing on screen 0.58 s, page ready 4.2 s, usable 7.9 s, 3181 KB in 19 files before it is usable, 4.5 s of blocked time.

### How it was tested
- New `test_v44.mjs` 27 of 27. Every other suite passed (test_senses needed a second run for its known unsteady "HUD reports the head" check). test_chip_ui not run (needs the Windows Arduino compiler).
- All headless Chrome with a fake camera. Nothing was tested on a real camera, phone or Arduino.

## 4.3 (30 November 2026)

### New
- **Own pages for four tools**: 3D workbench, Controls, USB and Activity log each have their own tab and page with a short heading and a "Back to the studio" button. The studio page is now 4078 px tall at 1440 wide, down from 6330 px. It keeps Missions, the program, the lab bench, the instruments and the real chip.
- **More tools** cards on the studio page open the four new pages (`studio-pages.css`, layout only, Midnight and Gold colours).
- A program you started keeps running when you open the Workbench, Controls, USB or Activity page, so you can watch the LED on the workbench. It still stops when you open Quiz, Lessons, Board specs or Help.
- "Open workbench" (voice) and the victory sign now switch to the Workbench page first. Closing the big workbench takes you back to the page you were on.
- Home screen cards for the 3D workbench and Real Arduino now open their own pages.
- Phones: the bottom tab bar is one row that slides sideways (11 tabs), and the "All good" Doctor button now sits above the tab bar instead of covering it.
- Version 4.3 on the version line, the Home screen and in reports.

### How it was tested
New `test_v43.mjs`, 36 checks: every new page at 1440 wide and on a 390 wide phone, More tools, Back button, Home card, a running program kept alive on the Workbench page, no em dashes, no page errors.
Older suites updated to open the right tab first (and to skip the Home screen where they did not), all passing on this build: test_launch 32, test_v41 36, test_v37 25, test_v36 25, test_parts 17, test_report 14, test_bench_hands 23, test_specs_tab 13, test_hud 9, test_doctor 23, test_senses 23, test_precision_ui 16, test_real_pixels 19, test_body_voice 21, test_hands_circuit 17, test_spice_ui 7, test_spice 9, test_tracking 11, test_gesture_logic 8, test_avr 5, test_voice (all 9 phrases).
Not run: test_chip_ui (needs the Arduino compiler, which only runs on Windows). Not tested: a real camera, hand, face, microphone, phone or Arduino board.

## 4.2 (29 November 2026, night)

- **Premium look across the whole studio** (`studio-premium.css`, "Midnight and Gold"): midnight header with gold detail, warm ivory page, indigo actions, a gold Run button, softer panels, gold focus rings, matching dark mode and phone layout. Colours and surfaces only: no page was restructured. The five lesson pages inside the Lessons tab keep their own look.
- **Licence changed**: the app is now "© 2026 Parminder Singh. All rights reserved." in the page footer, the Home screen, the version line, `LICENSE.md` and the README. Every page and document by Parminder Singh now carries this line (see `LICENSE.md`).
- Phone header: the strapline is hidden and the four header buttons are smaller so they no longer cover the title.
- Tested: `test_launch.mjs` 32 checks on the website layout at four screen sizes, plus the other suites. Looked at by screenshot only at 1440 and 390 wide, light and dark.

## 4.1 (29 November 2026, late)

### New
- **Home screen**: a welcome page with one big button for the gesture school and six cards (Missions, 3D workbench, Lessons, Free build, Real Arduino, Board specs). Shown on each visit unless "Go straight to the studio next time" is ticked. The house button in the header brings it back.
- **Gesture school** (`studio-mirror.js`): three original 3D characters (Bolt, Mochi, Pip) copy the player's arms, head, eyes and hands. Seven moves, each teaching a control the studio uses: show a hand, point, pinch, fist, two-hand zoom, look left and right, lean in. A move passes only on the studio's own signals. The character shows the move first. Any move can be skipped. Finishing opens Project 1 on the workbench. Results go in the activity log.
- **Workbench parts**: a three-leg knob (potentiometer, tap to turn) and a buzzer (beeps when driven). Projects 7 and 8. Eight projects in all.
- **Real Arduino (USB)** (`studio-serial.js`): a serial monitor using Web Serial. Chrome or Edge on a computer or Chromebook only. It does not upload programs.
- **Ask AI at school**: the Doctor now asks the owner's collector first, then the AI built into the browser. It starts working when an AI key is added to the collector.
- Reports now include the first line of each visit (screen size, browser).

### Not done in 4.1
- The existing studio pages were not reorganised into separate pages and their colours were not changed: only the Home screen and the game have the new look.
- Automatic GitHub issues for bugs, and Ask AI, still need a token and a key added to the collector by the owner. The collector also needs `wrangler deploy` once more to accept the Doctor's question format.
- No upload to a real Arduino from the browser.

### How it was tested
`test_v41.mjs` 36 checks (Home, every game move with made-up hand and face signals, serial monitor with a pretend board), `test_parts.mjs` 17, `test_launch.mjs` 32 (website layout, 4 screen sizes, first visit on a phone). All other suites pass, with these timing-sensitive exceptions on the build machine, which fail on some runs and pass on others, and do the same on version 4.0: `test_doctor.mjs` (2 camera-loop checks), `test_chip_ui.mjs` (2 PWM timing checks), `test_senses.mjs` (1 check).
Not tested: a real camera, hand, face, body, microphone, phone or Arduino board. The character's left and right may be swapped on a real camera; that needs a real try.

## 4.0 (29 November 2026)

First full release of the camera and workbench version, at `/v3/`.

### New since the 3.x betas
- Voice commands now work on the public website (the voice model was being looked up in the wrong folder).
- Workbench: push button, light sensor, 10k resistor, Arduino pins 2 and A0, projects 5 and 6. The panel shows what pin 2 and A0 read and warns when a pin is floating.
- Workbench: guided projects, only the needed parts in the tray, parts jump into the marked holes, landing preview, "Place this step for me".
- Hand pick and place: larger reach, hover marker, a single bad camera frame no longer drops the part.
- Teaching Hub: wiring tables replaced by breadboard pictures (7 circuits), with full screen view and save as PNG.
- Install prompt, web app manifest and icons.
- Reports: usage and errors go to the author's collector on the public site, with a switch on each device (see README, Privacy in version 4).
- The website no longer asks for the desktop-only Arduino compiler (this gave a 404 on every visit).

### From 3.6 and earlier
- Hand, face and body models run in a background worker; face, eye and body overlay; status bar showing what is in control; Lessons tab; activity log; Studio Doctor; ngspice circuit physics; avr8js chip.

### How it was tested
All run in headless Chrome with a fake camera. None of this replaces a test with a real hand, face, microphone or phone.

| Suite | Checks |
|---|---|
| `test_launch.mjs` (website layout, 4 screen sizes: every tab, every lesson, every project, program run, camera start, voice model) | 29 |
| `test_v37.mjs` projects, pick and place, install prompt, circuit pictures | 25 |
| `test_v36.mjs` worker tracking, overlay, lessons, activity log | 25 |
| `test_parts.mjs` button, light sensor, input pins | 12 |
| `test_report.mjs` reports and collector | 14 |
| 17 other suites (gestures, circuit rules, physics, chip, Doctor, voice, senses, specs) | about 260 |

### Known limits
- `test_senses.mjs` fails one of its 23 checks on most runs on the build machine (a different check each time). The previous live version does the same there: the test feeds a made-up face while the fake camera is also reporting "no face", and the two race. Not yet fixed in the test.
- Not tested with a real hand, face, body, microphone or phone by the developer.
- Voice needs about 30 seconds and 40 MB the first time on the website.
- The workbench has no buzzer, potentiometer or battery yet, and is not linked to the Missions.
- No USB link to a real Arduino yet.
- The collector does not yet open GitHub issues or relay Ask AI: both need a token or key added by the owner.
- Typical LED values are used in the physics, not the kit's own datasheet values.
