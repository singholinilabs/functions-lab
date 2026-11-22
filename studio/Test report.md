# Function Machines Studio: test report

Prepared by Parminder Singh · 17 November 2026 · File: `Function Machines Studio.html` (one file, no internet needed)

## Result

**33 of 33 automated tests pass**, run twice from a clean start: once served over the web, once opened as a local file. A further 30 programs were compiled with g++ to prove the generated Arduino code is valid.

## How it was tested

* **Tool:** Playwright driving Chromium at laptop (1366 px), tablet (820 px) and phone (390 px) sizes.
* **Read-only hook:** the studio exposes a read-only `window.FMStudio.state()`, so tests can check the real board state, events and program, not only what is on screen.
* **Generated code:** compiled with `g++ -Wall -Werror` against a small Arduino stub header.
* **Random-input test:** 400 random clicks across every tab and control.
* **HTML:** checked with html-validate.

## Bugs found in the old Function Machines (confirmed with tests, all fixed)

| # | Bug | Proof | Fix in the studio |
|---|---|---|---|
| 1 | Pressing Run straight after Stop was ignored | Test A: button stayed on "Run loop()" | One action token; Stop ends everything at once and Run always starts (T07) |
| 2 | The picture and the answer could disagree: holding the button mid-animation showed "0.0 V → LOW (0)" but returned 1 | Test C | Inputs are read once, at the start of each call (T10) |
| 3 | Reset during `loop()` let the old loop keep writing to the board | Test B | Every animation checks its token and stops (T08) |
| 4 | Gears animated forever, even when idle | Code review | Nothing animates while idle: 0 frames in 3 s (T27) |
| 5 | Only one hard-wired `loop()`, no way to build your own program | Design | Full block builder with real code side by side |

## Bugs found and fixed while building the studio

| # | Bug | Found by | Fix |
|---|---|---|---|
| 6 | Pausing during a `delay` then pressing Step looked like nothing happened | T07 | The highlight now moves to the next line to run, like a real debugger |
| 7 | Step mode could freeze inside a `delay` | Code review | The delay timer runs while stepping |
| 8 | The ? on a `delay(5000)` block showed 100 in the Machines tab but ran 5000 | T25 | One shared list of options |
| 9 | Quiz answer was always the first button | Visual review | Options are shuffled each time |
| 10 | Phone layout scrolled sideways (434 px) | T01 | Grid items allowed to shrink |
| 11 | On phones the Run button was far below a long program | Visual review | Mission, then machine, then program on narrow screens |
| 12 | The machine area showed a stale machine in Turbo | Visual review | A clear "⚡ Turbo · machine hidden" note |
| 13 | A slow storage read at start-up could overwrite saved work with the defaults | T03 investigation | The studio never saves while starting up |
| 14 | Two HTML validation errors (labels on a div and a pre) | T26 | Correct roles and titles |

## Test cases

| ID | What is checked | Result |
|---|---|---|
| T01 | Loads with no errors and no sideways scroll at 1366, 820 and 390 px, every tab | Pass |
| T02 | Every tab shows its panel; arrow keys move between tabs | Pass |
| T03 | Levels change words and quiz questions, and are remembered after reload | Pass |
| T04 | Add every block, nest inside if, move, delete, edit values | Pass |
| T05 | Generated code compiles with g++ (5 missions and 25 random programs) | Pass |
| T06 | Blink toggles LED 9 about once a second | Pass |
| T07 | Pause freezes; Step runs one line; Resume, Stop and Run again; Step from stopped | Pass |
| T08 | Restart during a delay starts clean; the old run never writes again | Pass |
| T09 | Button lamp follows hold and release | Pass |
| T10 | Picture and answer agree when pressing mid-animation | Pass |
| T11 | Night light: dark on, bright off, readings printed | Pass |
| T12 | Serial: nothing before begin (with warning), clean at matching baud, rubbish at a different baud | Pass |
| T13 | Code checker warnings: missing pinMode, no delay, empty loop, button pin as OUTPUT | Pass |
| T14 | An empty `loop()` never freezes the page | Pass |
| T15 | Missions lock steps, confirm before replacing, and save progress | Pass |
| T16 | All 5 missions can be completed (Use, Modify, Create) | Pass ×5 |
| T17 | All 7 machines run; Run locks while busy; leaving the tab mid-run is clean | Pass |
| T18 | Quiz scores correctly at every level; options shuffled; Try again resets | Pass |
| T19 | Corrupted or tampered saved data is cleaned (including an HTML-injection attempt) | Pass |
| T20 | Download gives `my_sketch.ino` with the exact code; Copy reports its result | Pass |
| T21 | Every control has an accessible name; keyboard can hold the button; reduced motion works | Pass |
| T22 | 400 random clicks: no errors, no runaway runs, code still compiles | Pass |
| T23 | No em dashes; author, MIT and CC BY 4.0 notices present | Pass |
| T24 | Hiding the page pauses the program | Pass |
| T25 | The ? on a block opens that machine with the same inputs | Pass |
| T26 | HTML validates (inline-style notes aside) | Pass |
| T27 | No animation frames while idle | Pass |

## Known limits

* **Browsers tested:** testing used Chromium only, because Firefox and Safari could not be installed offline. The code avoids newer features; check once on an iPad.
* **Parts:** the simulated board has three LEDs (pins 9, 10, 11), one button (pin 2) and one light sensor (A0). Programs use two variables, `pressed` and `light`, and `if` blocks can go one level deep.
* **Moving blocks:** blocks are moved with ↑ ↓ buttons rather than drag and drop. This is easier with a keyboard or on a phone, and less error-prone.

## Running the tests again

```
cd tests
python3 run_tests.py            # all tests
python3 run_tests.py T07 T16    # chosen tests
```
Needs Python 3, Playwright with Chromium, g++ and Node (for html-validate).

## Update, 17 November 2026: board output fix and any-Arduino support

### Bug reported
"Input goes in, it thinks, but nothing is shown. The board is missing."

### Causes found
| # | Cause | Fix |
|---|---|---|
| 15 | The Machines tab started with every pin as INPUT, so `digitalWrite(9, HIGH)` only gave a faint "weak" glow | New **Board: Ready (setup done) / Just switched on** choice. Ready is the default: LEDs are OUTPUT, the button is INPUT, Serial is open |
| 16 | The output box for Doers only said "nothing comes back", so nothing visible changed next to the machine | The output box now shows the board result: the three LEDs (on, dim or off), the pin jobs, the wait, the baud rate or the Serial Monitor lines |
| 17 | On a phone the board was a full screen below the machine and the machine text was tiny | Phone layout: the output box sits under the machine with an arrow, and the drawing is about 45% bigger |
| 18 | In programs the result was cleared at once by the next machine | Each Doer result now stays for a moment, and during `delay` the box shows which lights are on |
| 19 | The inputs box went blank after the inputs flew in | It now says what went in, for example "9, HIGH went in" |
| 20 | An old result marker stayed behind when the next machine started | The marker is now cleared each time |

### Any Arduino board
- A new **Your board** picker covers Uno R3, Nano / Nano Every, Mega 2560, Leonardo / Micro, Uno R4, Nano 33 IoT / BLE, and MKR or Zero.
- The code never changes. Every voltage, threshold and current figure follows the board's own voltage (5 V or 3.3 V).
- `analogRead` stays 0 to 1023, because the Arduino reference says it defaults to 10 bits on every board for backward compatibility.
- The old "Uno or Mega" label is gone. The generated code says it works on any Arduino.
- The Help page explains this, and there are two new quiz questions about it.

### New tests (all pass)
| ID | What it checks |
|---|---|
| T28 | The reported bug: `digitalWrite(pin, HIGH)` lights the LED on the board and in the output box, on phone and desktop |
| T29 | All 7 machines with every input, on Ready and Just-switched-on boards, phone and desktop (160 runs). Each run is checked against a model of the board: the output is always shown, the LEDs, modes, button, light and serial text are always right, and nothing is drawn outside the picture |
| T30 | All three levels show the result, with no "undefined", "null" or "NaN" text |
| T31 | The teaching path: HIGH on a blank pin gives a dim LED and a tip. After `pinMode` it lights |
| T32, T33 | The phone layout is readable, with no sideways scrolling, and it switches correctly on rotate or resize |
| T34 | Changing tabs never leaves stale lights on |
| T35 | Programs show the LED turning on and keep showing it during `delay` |
| T36 | 7 boards give identical code that compiles and the same `analogRead` number, and the voltages follow the board |
| T37 | Changing the board updates the drawing at once and is remembered after reload |

**Result: 43 of 43 tests pass** (T01 to T27 plus T28 to T37), Chromium, served over http.

## Update, 17 November 2026 (evening): 3D lab, live board, board spec card, break-it testing

### What changed
- **3D lab bench** (three.js r187, MIT licence, bundled so the file still works offline). It includes:
  - the board, a breadboard, three LEDs that glow, colour-banded resistors, the button and the light sensor
  - a desk lamp that follows the Lamp slider
  - a multimeter reading A0
  - a laptop whose screen mirrors the Serial Monitor
  - a USB cable, and moving dots that show current flowing
- **Interacting with the bench:** tap the blue button to press it, and tap the lamp to switch it on or off. Camera views: Bench, Board, Parts and Top.
- **Labels:** pin labels such as "D9 · OUTPUT · HIGH · 5 V", plus part names that never overlap.
- **Board detail:** printed pin labels with ~ PWM marks (they change with the board), RESET, ICSP, ON and L. The real chip name is printed on the chip. The breadboard has numbered columns, lettered rows and +/− rails.
- **Live board, everywhere:** one board state drives the 3D lab, the circuit diagram and the machine.
  - Before you run an Asker, it shows what the pin feels right now.
  - After a run, the answer stays, and a "now it would be ..." line updates live.
- **"What is inside" card** for 10 boards: Uno R3, Nano, Nano Every, Mega 2560, Leonardo/Micro, Uno R4 Minima, Uno R4 WiFi, Nano 33 IoT, Nano 33 BLE and Zero. It covers:
  - processor, clock and memory
  - timers, ADC, DAC and PWM pins (it warns when one of our LED pins cannot dim)
  - communication, interrupts, voltage and pin current, and extras
  - Checked against the Arduino store tech specs and the Microchip, Renesas and Nordic datasheets.
- **New look:** glass panels, a sticky top bar, segmented controls, a clearer run bar, and a compact phone layout.
- **Help page:** two new research notes (de Jong, Linn & Zacharia, 2013; Mayer, 2021).

### Bugs found and fixed in this round
| # | Bug | Fix |
|---|---|---|
| 21 | Holding the button or moving the lamp changed the board, but the machine picture stayed frozen | One live board state: every view updates on every change |
| 22 | The lamp light was so strong it washed out the scene | Real-world light units tuned; glow only on real light sources |
| 23 | Floating labels blurred in the glow and piled on top of each other | Sharp HTML labels with overlap avoidance |
| 24 | On computers without a graphics chip, each 3D frame froze the page for about 0.5 s | Detects software rendering, starts at low quality, and limits the 3D view to about a third of the computer's time |
| 25 | The quality drop measured the wrong thing, so it never triggered | Measures the real time between frames |
| 26 | The sensor and USB wires animated forever, so the page never rested | Current shows in short bursts when something happens; the render loop sleeps when nothing changes |
| 27 | delay() ran about 40% slow on slow computers | Lost time is paid back from the next delay (average timing stays right) |
| 28 | The laptop screen, multimeter and board label were redrawn on every change | Each is redrawn only when its own content changes |
| 29 | Camera buttons stopped working after the loop learned to sleep | Camera moves wake the loop |
| 30 | The sticky top bar could hide a control after scrolling | Scroll padding added |
| 31 | Running a program in Free build silently completed mission steps and threw confetti | Missions only advance on the Missions tab |
| 32 | three.js warned that the soft-shadow type was removed | Uses the current shadow type |
| 33 | "Nano / Nano Every" and "Nano 33 IoT / BLE" were treated as one board, but they use different chips | Split into separate boards; old saved choices are moved across automatically |

### New break-it tests (all pass)
| ID | What it tries |
|---|---|
| B01 | All 10 boards: full spec card, chip name on the 3D board, Nano Every pin 11 PWM warning, old saved keys migrate |
| B02 | Press the 3D button with the mouse, click the lamp, every camera view |
| B03 | Live preview over 11 lamp levels and the button; "now" line after a run |
| B04 | 3D LEDs and current match the board throughout a traffic-light run |
| B05 | WebGL switched off: circuit diagram fallback, no errors, programs run |
| B06 | Switch boards 7 times mid-run |
| B07 | 300 random fast actions across every control |
| B08 | 8 sets of junk saved data, including script tags |
| B09 | Delay timer shows and clears on Stop |
| B10 | Laptop screen equals the Serial Monitor, including jumbled text and Clear |
| B11 | 10 screen sizes from 320 px to 1920 px |
| B12 | Keyboard only; screen-reader description updates |
| B13 | Reduced motion |
| B14 | Long run: no growth or leaks |
| B15 | Spec card wording at all three levels |
| B16 | Phone labels compact; part names start off |
| B17 | Light extremes on 5 V and 3.3 V boards: same numbers |
| B18 | Labels never overlap in any camera view |
| B19 | Graphics driver reset (context lost and restored) |
| B20 | Free build never moves missions |
| B21 | Pause during delay freezes the timer; Resume continues |

**Result: 58 of 58 tests pass** (T01 to T37 and B01 to B21), Chromium with software 3D, served over http.

### Known limits
- Tested in Chromium only.
- The test machine has no graphics chip, so tests ran at the lowest 3D quality. Screenshots were checked at full quality with `?quality=high`.
- On a very old computer without graphics acceleration, the 3D view runs at a few frames a second. The circuit diagram is always one tap away.


---

## November update 2: correct wiring, tracing, a full app, phones, and installing it

### What changed
**The circuit is now wired like a real one**
- Every jumper goes into the right socket of the real Uno headers (D9, D10, D11 and D2 in the digital headers, 5V, 3V3 and GND in the power header, A0 in the analogue header) and into a real breadboard hole (30 columns, rows a to j, four power rails).
- Each part leg sits on the same breadboard strip as the wire that feeds it. Example: D9 → red wire → hole 3h → strip 3 (rows f to j) → LED + leg in 3f; LED − leg in 4f → 220 Ω from 4h → back − rail → black link → GND.
- The button and the light sensor are powered from the + rail with short jumpers, with their 10 kΩ resistors to the − rail. On 3.3 V boards the supply wire moves to the 3V3 pin.

**New ways to see what connects to what**
- Tap any wire, leg, part or header pin: its whole path lights up, every other wire fades back, and a card lists the path step by step (pin → wire → hole → strip → leg).
- "What goes where" lists all 7 connections in plain words; tapping one lights it on the bench and frames it with the camera.
- 🩻 X-ray shows the metal strips hidden inside the breadboard.
- Card wording follows the level (Explorer, Builder, Coder) and the board voltage.

**A fuller app**
- 🌗 analogWrite (the Dimmer): brightness 0 to 255 on PWM pins, shown as a PWM wave inside the machine, a dimmer LED on the bench and in the diagram, and an average-voltage label. On a board where the pin has no PWM (for example pin 11 on the Nano Every) it acts like digitalWrite and the code checker says so.
- Drag and drop with the ⠿ handle (SortableJS, MIT licence): works with a finger, pen or mouse, and between setup, loop and the parts of an if.
- ↶ Undo and ↷ Redo (also Ctrl+Z and Ctrl+Y), for every change.
- 📁 My projects: save named programs, open them, delete (only after asking), export and import .json files.
- 🌙 Dark mode that follows the device until you choose.
- 👋 A 1-minute tour. It never pops up by itself: a small red dot invites new users.

**Phones and tablets**
- Bottom tab bar on phones, like an app, with safe-area padding for notched phones.
- Every touch target at least 40 px (44 px for buttons on touch screens), no double-tap zoom delay, press feedback, short haptic tick when a drag starts or the 3D button is pressed.

**Sharper picture and smoother on slow computers**
- High-resolution textures, full anisotropic filtering, and a sharp still frame after moving.
- On computers with no graphics chip, the 3D bench now gives way to the program: it waits while a delay() is about to finish and right after each step, so blink timing stays right.

**Installable web app**
- A second folder, "Function Machines Studio - Web App", has the manifest, icons, service worker and a guide for three routes: a free installable web app, an offline Android APK (Capacitor), and the Play Store (Bubblewrap).

### Bugs found and fixed in this round
| # | Bug | Fix |
|---|---|---|
| 34 | Wires ended in the wrong places and legs did not match the breadboard strips | Rebuilt on a real header and breadboard grid; a test checks every wire end |
| 35 | The trace card covered most of the bench | Compact path chips on the right side; the camera frames the path in the free space |
| 36 | On slow computers a long 3D frame made the program stall: the night light read only one value in 3.6 s | Frame budget for slow renderers; no extra sharp frame on software graphics |
| 37 | A 3D frame landing at the end of a delay() made one blink 0.3 s long | The bench waits until the delay has finished and the next step has started |
| 38 | Delay pay-back could make a later blink too short (0.85 s) | Pay-back limited to 10 % of each delay |
| 39 | The Delete confirmation opened behind the My projects window | The confirmation now sits on top |
| 40 | On phones the bottom tab bar was pinned to the header, not the screen | The header's blur effect is off on phones |
| 41 | Dark mode: some headings and the selected camera button were white on white | Dark colours added for those parts |
| 42 | Project name box had no input type (HTML check) | Added |
| 43 | The build step that inlines the 3D bench also deleted the drag-and-drop library next to it (caught by test N08) | The build step now stops at the next script |
| Test fixes | Seeding saved data used window.name, which this Chromium clears on reload; one test still expected the old overlay count | Tests now use sessionStorage; the overlay check compares with the starting count |

### New tests (N01 to N13)
| ID | What it checks |
|---|---|
| N01 | Every jumper ends in the right header pin and breadboard hole, on the same strip as its part leg |
| N02 | All 7 rows of "What goes where" light their path, show a card, and clear again |
| N03 | X-ray on and off |
| N04 | 3.3 V boards use the 3V3 pin in the list and the card |
| N05 | analogWrite: code compiles with g++, pin set to OUTPUT, LED at 25 % and 100 % |
| N06 | analogWrite on a non-PWM pin warns and acts like digitalWrite |
| N07 | Undo and redo with buttons and keys, for blocks and values |
| N08 | Drag and drop reorders blocks and moves them from setup to loop; undo puts it back |
| N09 | My projects: save, open, export, import, bad file rejected, delete only after asking |
| N10 | Dark mode switches, is remembered, and follows the device setting |
| N11 | Tour: 6 steps, never blocks the page, remembered |
| N12 | Phone (390 × 844, touch): bottom bar, touch targets, no sideways scrolling |
| N13 | Web app: manifest and icons, service worker installs, app opens with no internet |

Existing tests also now click X-ray, the connection list, Undo, Redo and dark mode during the 300 random actions (B07).

### Results (19 November 2026)
- Regression tests T01 to T37: all pass.
- Break tests B01 to B21: all pass.
- New tests N01 to N13: all pass.
- Logs: tests/v2_a.log to v2_f.log, plus the re-runs listed above. Tests run on software graphics (SwiftShader), the slowest case; a computer with a graphics chip is much faster.

---

## Version 2 (23 November 2026): iPad and phone ready, feedback, hosting

### What changed
| Area | Change |
|---|---|
| iPad and phone | Every control at least 44 x 44 px on touch screens; 16 px text in menus and text boxes so iPad and iPhone Safari do not zoom in; no stuck hover effects after a tap; landscape phone layout; bench height uses the real screen height; safe-area padding at the top |
| Drag and drop | Long-press menus turned off on the ⠿ handle, so a finger drag starts straight away on iPad |
| Home screen | iOS status bar and title tags; 180 px iPad icon; manifest without the desktop-only title bar overlay |
| Offline | Service worker opens instantly from the saved copy and fetches the newest version in the background; shows "Ready to work offline" once; Android placeholder file removed from the public site |
| 3D bench | Tablets, phones, Chromebooks and low-power computers start at a lighter quality (no bloom, at most 1.5x pixels); the frame-cost check still lowers it further when needed |
| Feedback | 💬 Send feedback (top bar and Help tab): ease rating, part, what worked, what to improve; opens a ready email to singholini@gmail.com or copies the text; adds only the device type; stores nothing |
| Help tab | "Put it on your iPad home screen" steps and a privacy statement |
| Credit and licence | "Created by Parminder Singh · Technology Education New Zealand (TENZ)" and "© 2026 Parminder Singh, TENZ · CC BY-NC 4.0"; three.js and SortableJS keep their MIT notices |
| Accessibility | Fixed: aria-pressed="0" on the connection list; low-contrast code comments and line numbers; primary buttons darkened to pass 4.5:1 in light and dark; dark-mode toast, selected buttons and camera chips |

### Results (23 November 2026, Chromium with software graphics, final build)
| Suite | Result |
|---|---|
| Regression T01 to T37 (run_tests.py) | 43 of 43 pass |
| Feature tests N01 to N13 (new_tests.py) | 13 of 13 pass |
| "Break it" tests B01 to B21 (break_tests.py) | 21 of 21 pass |
| Mobile M01 to M12 (mobile_tests.py): iPad portrait and landscape, iPad Pro 11, iPhone portrait and landscape, Android phone and tablet, Chromebook with touch | 38 of 38 pass |
| Accessibility A01 to A04 (a11y_tests.py): axe-core WCAG 2.1 AA on every tab, level, theme and dialog at desktop and iPad sizes; keyboard; dialogs; 320 px reflow | 4 of 4 pass |
| Slow connection P01 to P03 (perf_tests.py) | 3 of 3 pass |

Mobile tests check: no errors and no sideways scrolling on every tab; 44 px targets; 16 px inputs; no hover-only controls; finger drag and drop in the block editor; Add to Home Screen icons and full-screen display; offline open and run; lighter 3D quality on touch devices; rotating between portrait and landscape; Send feedback; nothing contacts any other website; taps on tabs and Run.

Slow connection (page 878 KB, 241 KB compressed, served with gzip like GitHub Pages):
- PASS P01 First visit on Fast 3G (1.6 Mb/s): the network adds no more than 5 s, first paint within 2 s  usable 5.56 s (start-up with no throttling 4.52 s, so the network added 1.0 s), first paint 0.28 s, page 878 KB (241 KB compressed)
- PASS P02 First visit on Slow 3G (0.4 Mb/s): the network adds no more than 15 s, first paint within 3 s  usable 9.52 s (network added 5.0 s), first paint 0.67 s
- PASS P03 Second visit on Slow 3G: opens from the saved copy, about as fast as with no network limit  usable 4.45 s (network added -0.1 s), from service worker=True

Most of the start-up time on the test computer is software 3D graphics (it has no graphics chip); iPads and Chromebooks draw 3D in hardware.

### Still to check
- **Safari engine (WebKit):** could not be downloaded in the build workspace. The same mobile suite runs on WebKit and Chromium in GitHub Actions on every push (.github/workflows/tests.yml).
- **A real iPad:** please try Add to Home Screen, a finger drag of a block, and the 3D bench once on a real device.

## Update, 23 November 2026 (published to GitHub Pages)

Fixed after publishing:

1. **Picking a mission now loads its program.** Before, tapping Traffic light, Button lamp, Night light or Serial messages only changed the instructions, so Run kept playing Blink (pin 9, the red LED) and the "Inside the function" animation and the 3D bench both showed the red LED whatever mission was chosen. Now the mission's starter program loads straight away; if the learner has built their own blocks, the studio asks first and Cancel keeps them. New test N14 fails on the old version and passes now.
2. **Phone header:** on screens 640 px wide or less the title ran under the three header buttons (space was reserved for two). The title now keeps clear of them at every width from 320 px to 640 px.
3. **WebKit (Safari engine) drag test:** Playwright's Linux WebKit cannot construct `Touch` objects, so the drag helper crashed. It now replays what a finger does on an iPad (a pointer event with pointerType "touch", then a touch event, at each step), which is how SortableJS is driven on iPadOS. The pass check is unchanged.

Results after the fixes: Chromium 43 regression, 14 feature, 21 "break it", 4 accessibility, 3 slow-network and 38 mobile tests, all passing. WebKit runs in GitHub Actions.
