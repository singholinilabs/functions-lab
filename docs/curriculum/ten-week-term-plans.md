# Ten-week term plans: Years 9 and 10 (Function Machines Learn)

Written 5 Dec 2026 by Claude for Parminder Singh. © 2026 Parminder Singh. All rights reserved.

## 1. Why this plan exists

- Each NZ term is about 10 weeks. A story lab has 6 chapters. Played straight through, 6 chapters fill about 9 to 12 lessons, not a whole term. This plan turns each lab into 10 full weeks.
- The teacher opens one term at a time for each class. A student in Term 1 only sees Term 1.
- The engineering design process (EDP) runs through every term, not only at the end.

## 2. What the research says (short)

- **Time:** NZ schools give Year 9 and 10 technology options about 2 to 3 hours a week (examples: Aorere College 3 hours a week all year; many schools 2 or 3 periods a week). This plan assumes **3 lessons a week, about 60 minutes each: 30 lessons a term**. With 2 lessons a week, use the "short week" column: merge lessons B and C.
- **Draft curriculum, Year 9 (Electronics and mechatronics):** sensors and actuators that meet user needs (for example a light sensor that controls a fan), a device that responds to sensor input, circuits with input, processing (microcontroller or 555) and output, systems diagrams, troubleshooting and reliability, and what happens when a system fails. Digital technologies adds safe digital work, accessibility, attribution and ethical sharing.
- **Draft curriculum, Year 10:** a mechatronic system that solves a real problem (for example a soil-moisture sensor that starts a pump), refining for reliability, safety and efficiency, using data to judge performance, system diagrams, feedback loops. Ethics and sustainability run through every strand (privacy, consent, life cycle, inclusive design). The design process across strands: design, prototype, test, evaluate, improve through versions, justify decisions.
- **Engineering design process:** an iterative cycle (define the problem and constraints, imagine, plan, build a prototype, test, improve, share); middle-school programmes use a fixed student template across every project for consistency (TeachEngineering; Museum of Science YES; NSTA). Learners improve designs from evidence, and the process welcomes learning from failure.

**Our EDP (the same 8 steps everywhere, in the labs, the Studio and printouts):**
1. **Brief**: who is the client, what do they need, what are the limits (constraints) and how will we know it works (success criteria with numbers).
2. **Rangahau** (research): ask the client, look at existing solutions, measure the problem.
3. **Ideas**: at least three different ideas, then choose with reasons.
4. **Hoahoa** (plan): systems diagram (input, process, output), circuit drawing, parts list, power budget, test plan.
5. **Build**: a prototype, one part at a time, testing each part.
6. **Whakamātau** (test): run the test plan, record the numbers, many runs not one.
7. **Improve**: change one thing at a time, test again, keep a version log.
8. **Share**: show the client, explain decisions, credit sources, reflect.

## 3. The weekly pattern for every term

| Week | What happens | EDP focus |
|---|---|---|
| 1 | **Launch.** Story hook and client brief. Kia tūpato safety talk and safety quiz. Kit check (every part found and named). Pre-quiz (5 questions, no marks, used to compare in week 10). Start the design journal. | Brief |
| 2 | **Chapter 1** (lesson A: lab online, predict then test; lesson B: build it on the real kit; lesson C: Saboteur case on the real bench with a planted fault, then code lock and build log). | Rangahau |
| 3 | **Chapter 2** (same A, B, C). | Ideas |
| 4 | **Chapter 3** (same). Week 4 checkpoint: 10-minute quiz and a short teacher conference about the journal. | Hoahoa |
| 5 | **Chapter 4** (same). | Build |
| 6 | **Chapter 5** (same). | Whakamātau |
| 7 | **Boss chapter 6** (two lessons) plus a "fix-it clinic" lesson for anyone behind. | Improve |
| 8 | **Design project, part 1:** own brief with a real person, rangahau, three ideas, hoahoa plan approved by the teacher. | Brief to Hoahoa |
| 9 | **Design project, part 2:** build, whakamātau with a test table, improve with a version log. | Build to Improve |
| 10 | **Share.** Mini expo for the client (or another class), post-quiz, reflection, badges. Teacher opens the next term. | Share |

**Differentiation (inside every week):** green chapters are the core; amber and red are stretch; each chapter's remix is the extension for fast finishers; the fix-it clinic and hint ladders support those behind. Pairs share one kit; roles swap every lesson (builder, checker).

**Assessment evidence (every term):** build log per chapter (auto-filled), design journal (8 EDP pages), the test table with numbers, the expo explanation, pre/post quiz. Teacher keys and fault plants are in each lab's teacher.html.

## 4. Term by term

### Year 9 Term 1: Kōwhai Street after dark (no board)
- **Chapters:** close the loop; LED and resistor; LDR divider; BC547 switch; 555 flasher; boss: dairy alarm.
- **Design project (weeks 8 to 9): "Light up a dark spot."** Find a real dark spot at school or home (a path, a shed, a bike rack). Design a light-activated lamp or flasher with no microcontroller (LDR, transistor or 555, LEDs). Success criteria: switches on below a light level you measured; seen from 5 m; current budget shows a 9 V battery lasts one evening.
- **Do:** measure every resistor before it goes in; use the breadboard map printout; teach the systems diagram from week 1.
- **Avoid:** LEDs without resistors; 9 V batteries shorted in pockets or bags; skipping prediction to "just build".

### Year 9 Term 2: Pixel Arcade (Arduino Uno)
- **Chapters:** power on the sign; button with pull-up; PWM breathe; LDR night light; piezo tunes; boss: reaction game.
- **Design project: "A game for a Year 7 player."** Interview a younger student; build a 2-button game with LEDs and buzzer; playtest with 3 players; improve from what they say.
- **Do:** keep a code version log (save as v1, v2); credit any code from tutorials.
- **Avoid:** copying a whole game sketch; long delay() that freezes buttons; very loud piezo near ears.

### Year 9 Term 3: Rimu Ridge Fun Park (make it move)
- **Chapters:** servo animatronic; transistor and diode motor; systems and failure plans; temperature vent with hysteresis; user interview and testable brief; boss: 20-run inspection.
- **Design project: "Make something move for someone."** A kinetic sign or animatronic for a club, class or event, with a sensor trigger and a failure plan. 20 test runs recorded.
- **Do:** motors and servos on their own battery pack with GND shared; diode across every motor.
- **Avoid:** motors on Arduino pins; hair and fingers near spinning parts; testing once and calling it done.

### Year 9 Term 4: Harbour Night Market (put it all together)
- **Chapters:** LDR and PWM lanterns; TMP36 chilly bin; debounce and pull-down; power budget; share it safely; boss: millis() expo.
- **Design project (teams of 2 or 3): "An expo stall device"** for a real or imagined stallholder: at least one sensor, one output and one display, a power budget and a share-safe project page.
- **Do:** run the expo as the term finale (other classes, whānau); students explain their test numbers.
- **Avoid:** posting faces or full names; using copyrighted music in demo videos.

### Year 10 Term 1: Te Whare Atamai (ESP32)
- **Chapters:** safe pins and 3.3 V; calibrated temperature; L293D fan; RGB mood lamp; Wi-Fi door alerts that survive dropouts; boss: deep-sleep battery sensor.
- **Design project: "A comfort device for someone at home."** Interview a family member; an ESP32 device that measures and acts (fan, light or alert), with a privacy statement (what data, who sees it).
- **Do:** check pin choices against the pin map before wiring; one shared GND; keep sensors on ADC1 with Wi-Fi on.
- **Avoid:** 5 V into ESP32 pins; GPIO 6 to 11; cameras or microphones in homes.

### Year 10 Term 2: Te Whare Atamai 2, the whare that cares (ESP32)
- **Chapters:** LCD (RW to GND); NTP time with NZ daylight saving; 4N35 optocoupler; smoothing; private dashboard; boss: 7-day soak test.
- **Design project: "A connected helper that runs for a week."** Device with display and dashboard; a 7-day log; a reliability report with graphs (free memory, restarts, readings).
- **Do:** log data and judge with it; version history; passwords kept off the page and out of the code you share.
- **Avoid:** opening router ports; String building in long-running code; empty wait loops.

### Year 10 Term 3: Kaitiaki Rangers (to build next)
- **Story:** rangers protecting native birds and the coast (Predator Free 2050) need smart field devices.
- **Chapters (planned):** 1 tilt trap alert (tilt switch, debounce, ESP32 alert); 2 dawn chorus logger (LDR sunrise detection plus time stamps); 3 nest-box monitor (TMP36 logging, min and max, CSV export); 4 lighthouse (PWM light sequences, millis timing); 5 storm siren (thresholds with hysteresis and a piezo pattern, alarm fatigue); boss 6 field station power (battery budget, deep sleep, data kept in RTC memory).
- **Design project:** a field device for a real kaitiaki group or school garden, judged on data quality and battery life.
- **Do:** field tests outside the classroom with permission; sealed bags for electronics outdoors.
- **Avoid:** harming wildlife (no traps that kill, no disturbing nests: monitor from a distance), water near open circuits.

### Year 10 Term 4: Rangers, your own design (whole-term EDP project)
- **Weeks 1 to 2** brief and rangahau with a real stakeholder; **3** ideas; **4** hoahoa and teacher sign-off; **5 to 7** build in sprints with weekly demos; **8** whakamātau with data; **9** improve; **10** expo and report.
- **Skill clinics on demand** (short story-lab missions): sensor catalogue, debugging method, power and batteries, enclosures (laser cutting and 3D printing safety), presenting data.
- **Do:** weekly stand-up (done, next, blocked); scope down early.
- **Avoid:** projects with mains, water pumps without supervision, or unbudgeted parts.

## 5. What to add to the labs (build list)

1. Each lab gets a **Term map** page: the 10 weeks above, with this term's details, shown to students.
2. Each lab gets a **Design project** page: the term's brief and a design journal with the 8 EDP steps (text saved on the device, printable), success criteria and a test table.
3. **Week 1 Launch** content: safety quiz and kit check inside the lab.
4. **Teacher page**: the week-by-week plan with lesson A, B, C notes and the short-week version.
5. **Teacher term access**: the teacher opens terms per class; students only see open terms.
6. Build Year 10 Terms 3 and 4 with the same structure.

## Sources

- Ministry of Education, Year 9 technology (draft) and Year 10 technology (draft), parent portal, education.govt.nz.
- TKI Snapshots of learning: Aorere College Year 9 and 10 Digital Innovation and Design (3 hours a week).
- TeachEngineering: Engineering Design Process; NSTA: The Engineering Design Process, a middle school approach; Museum of Science YES: middle school EDP.
