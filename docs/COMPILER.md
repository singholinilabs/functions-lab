# The Arduino compiler inside the studio (version 4.10)

"Run on a real chip" compiles the student's Arduino code in the browser and runs the machine code on the emulated
Uno. There is no server and no program to install. It works on the public website, on a Chromebook, and offline
after the first use.

## What happens when Run is pressed

1. `studio-chip.js` starts `compile-worker.js` as a worker (first press only) and sends it the code.
2. The worker fetches the compiler from `site/v3/vendor/avr-gcc/` (first time only, about 6.5 MB) and reports progress.
3. `sketch-prep.js` gets the sketch ready the way the Arduino IDE does: `#include <Arduino.h>` in front, a prototype
   for every function (so a function may be used above the place it is written), and `#line` marks so error
   messages keep the student's own line numbers.
4. Four programs run in turn, each a fresh WebAssembly copy with its own small file system in memory:
   `cc1plus` (C++ to assembly), `as` (assembly to machine code), `ld` (link with the Arduino core and libraries),
   `objcopy` (Intel HEX).
5. The HEX goes to `avr-worker.js`, the emulated Uno, exactly as before.

The step-by-step teaching Run button is a different button and is not touched.

## Files

| File | What |
|---|---|
| `src/v3/compile-worker.ts` | The worker: loads the tools, runs them, measures the program's size |
| `src/v3/sketch-prep.ts` | Pure code: the sketch preprocessor and the plain-words messages |
| `src/v3/studio-chip.ts` | The panel: starts the worker, shows messages, falls back to `./build` |
| `src/v3/types.d.ts` | `CompileRequest`, `CompileReply`, `CompileDone`, `CompileProblem` |
| `site/v3/vendor/avr-gcc/` | The compiler, unchanged from the startabit/avr-gcc-wasm v1 release, with licences and `SOURCES.md` |

## What it compiles for

Arduino Uno only (ATmega328P, 16 MHz), Arduino AVR core 1.8.8, with the Arduino IDE's flags. Libraries that come
with it: Servo, Wire, SPI, EEPROM, SoftwareSerial, Adafruit_NeoPixel, HCSR04. Other libraries are not available and
the message says so.

Differences from the Arduino IDE:
- No link-time optimisation, so programs are a little bigger (Blink: 1,058 bytes against 924) and a few millionths
  of a second slower per loop. Pins and Serial behave the same.
- The HEX file is not byte for byte the IDE's.
- Warnings are off (`-w`), as in the IDE's default setting.

## Messages students see

- Loading: "Getting the Arduino compiler: 45% of about 6.5 MB (this first time only)..."
- A mistake: "Line 5: 'digitalWrit' was not declared in this scope" and under it "Did you mean digitalWrite?".
  A missing semicolon is reported by the compiler on the next line, so the hint says to look at the line above.
- Too big: "This program is too big for the Uno: it needs 41,674 bytes and the Uno has room for 32,256."
  The limits are 32,256 bytes of program and 2,048 bytes of memory.
- No internet on the first use: "The Arduino compiler could not be loaded. Check the internet connection and press Run again."

## Loading and the saved copy

- Opening the page fetches nothing of the compiler. `studio-chip.js` does not import the worker or the vendor files.
- The service worker (`sw.js`, written by `tools/build/make-sw.py`) leaves `vendor/avr-gcc/` out of the files it
  fetches at install. It saves each compiler file the first time the page asks for it, so later visits and offline
  use need no download.
- The `.wasm.gz` files are unzipped in the worker (`DecompressionStream`). If a server already unzips them on the
  way, the worker notices and uses them as they are.

## The desktop version

On `127.0.0.1` or `localhost`, if the in-app compiler cannot load, the panel tries the old `./build` path
(`serve.cjs` with arduino-cli). On the website there is no fallback, only the plain message.

## Rules for changing this

- Do not change any file listed in `vendor/avr-gcc/SHA256SUMS`. They are GNU GPL programs: a changed copy means the
  changed source has to be published. Do studio-specific work in `compile-worker.ts` and `sketch-prep.ts`.
- Keep the compiler as separate files started in a worker. Do not import or bundle them into the studio's code.
- To move to a newer release: replace the files, check `sha256sum -c SHA256SUMS`, update `SOURCES.md`,
  `site/v3/THIRD-PARTY.md` and `DOWNLOAD_BYTES` in `compile-worker.ts`, then run the compiler test.
- One thing the worker works around: the release's linker does not find its default script, so the script
  (`/sysroot/avr/lib/ldscripts/avr5.xn`, unchanged) is named in full.

## Tests

`test_compiler.mjs` (47 checks) and `test_chip_ui.mjs` (13 checks), both in headless Chrome against the real page.
Not tested: a real Chromebook, a real phone, Safari, a real Arduino.
