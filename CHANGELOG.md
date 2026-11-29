# Changelog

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
