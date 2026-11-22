# Function Machines Studio

**Learn Arduino by watching it think.** A free web app that teaches Arduino programming with missions, drag-and-drop blocks, the real code side by side, and a 3D lab bench you can turn, zoom and trace wire by wire. Works on iPads, phones, Chromebooks and computers, and keeps working with no internet once opened.

**Open it:** https://singholinilabs.github.io/functions-lab/

Created by Parminder Singh · Technology Education New Zealand (TENZ)

---

## Put it on an iPad home screen

1. Open the link above in **Safari**.
2. Tap **Share** (the square with an arrow pointing up).
3. Tap **Add to Home Screen**, then **Add**.
4. Open it from the new icon. It fills the screen like an app and works offline after the first visit.

**Android or Chromebook:** open the link in Chrome, then menu (⋮) → **Install app** (or **Add to Home screen**).

## What is inside

- **Three levels:** Explorer (friendly words and pictures), Builder (real Arduino names) and Coder (volts, bits and timing).
- **Missions** that go Use → Modify → Create: blink, button, night light, traffic light and serial chat.
- **Block builder** with drag and drop (finger, mouse or pen), undo and redo, and the generated Arduino code beside it.
- **Machines:** try one function at a time (`pinMode`, `digitalWrite`, `analogWrite`, `delay`, `digitalRead`, `analogRead`, `Serial`) and see inputs go in and answers come out.
- **3D lab bench:** a real Uno header and breadboard; tap any wire, leg or part to trace its path, X-ray the breadboard strips. It lowers its quality automatically on tablets and older devices.
- **10 Arduino boards** with spec cards (Uno R3 and R4, Nano family, Mega, Leonardo, Micro, MKR, Zero).
- **My projects:** save, open, export and import programs. Download `.ino` files for the Arduino IDE or Tinkercad.
- **Dark mode**, a 1-minute tour, keyboard support and **💬 Send feedback**.

## Privacy

No sign-in, no adverts, no tracking and no analytics. Programs and projects are saved only in the browser on the device being used. The site never contacts any other website. Feedback is sent only if the user chooses to open an email; it includes the device type (for example "iPad, Safari") and nothing else.

## Feedback

Use **💬 Send feedback** in the app, or email singholini@gmail.com. Teachers' feedback is very welcome and shapes each new version.

## Using it with no internet at all

`studio/Function Machines Studio.html` is the whole app in one file. Copy it to a USB stick or a shared drive and open it in any modern browser.

## Licence

| Part | Licence |
|---|---|
| The app, its lessons, missions, text, images and code by Parminder Singh | **CC BY-NC 4.0**: © 2026 Parminder Singh, TENZ. You may share and adapt it for non-commercial teaching and learning, with credit. See [LICENSE.md](LICENSE.md). |
| three.js (3D engine, bundled) | MIT License, © 2010-2026 three.js authors |
| SortableJS (drag and drop, bundled) | MIT License, © SortableJS contributors |

Why two licences: Parminder's own work uses Creative Commons Attribution-NonCommercial 4.0, so schools and teachers can use and adapt it freely but it cannot be sold. The two open-source libraries inside it keep their own MIT licences, as their authors require; their notices stay in the code.

Credit line when you share or adapt it: *Function Machines Studio, created by Parminder Singh · Technology Education New Zealand (TENZ). © 2026 Parminder Singh, TENZ · CC BY-NC 4.0.*

## For developers

```
site/                     the published web app (index.html, manifest, service worker, icons)
studio/Function Machines Studio.html   the single-file offline app (source of truth)
studio/lab3d_source/      3D lab bench source (three.js) and build scripts
studio/tests/             automated tests (Playwright)
.github/workflows/        GitHub Pages deploy and the test run (Chromium and WebKit/Safari)
```

Rebuild the 3D bundle and the web app:

```
cd studio/lab3d_source
npm i three@0.187 esbuild
npx esbuild lab.js --bundle --minify --format=iife --legal-comments=eof --target=es2019 --outfile=lab.bundle.js
python3 inline.py "../Function Machines Studio.html"
python3 build_webapp.py "../Function Machines Studio.html" ../../site     # needs Pillow
```

Run the tests (Python 3 with Playwright; `npm i axe-core` in `studio/tests` for the accessibility suite):

```
cd studio/tests
python3 run_tests.py                       # regression tests T01 to T37
python3 new_tests.py                       # feature tests N01 to N13
FMS_URL=http://localhost:8765/Function%20Machines%20Studio.html python3 break_tests.py   # B01 to B21 (serve studio/ on port 8765)
FMS_BROWSER=webkit python3 mobile_tests.py     # iPad and iPhone (Safari engine)
FMS_BROWSER=chromium python3 mobile_tests.py   # Android and Chromebook
python3 a11y_tests.py                      # accessibility (axe-core, keyboard, reflow)
python3 perf_tests.py                      # load speed on a slow connection
```
