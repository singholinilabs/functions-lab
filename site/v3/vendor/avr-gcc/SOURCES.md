# Where the Arduino compiler in this folder comes from

This folder holds the compiler that "Run on a real chip" uses. It is a set of separate programs made by other
people, under their own licences. Function Machines Studio only starts them in a worker (`compile-worker.js`) and
passes text in and out. None of their code is copied into the studio's own files.

**Nothing here has been changed.** Every file listed in `SHA256SUMS` is byte for byte the file from the release
below. Check with: `sha256sum -c SHA256SUMS` (in this folder).

## The release

- Project: startabit/avr-gcc-wasm, https://github.com/startabit/avr-gcc-wasm
- Release: v1, https://github.com/startabit/avr-gcc-wasm/releases/tag/v1
- Repository commit read for the build scripts: 6972a73787bb4ecc5a929c1546d3c672ab03f489 (2 November 2026)
- Downloaded: 30 November 2026, from `https://github.com/startabit/avr-gcc-wasm/releases/download/v1/<file name>`

| File | What it is | SHA-256 |
|---|---|---|
| `cc1plus.mjs`, `cc1plus.wasm.gz` | GNU GCC 7.3.0 C++ compiler with Arduino's patch, as WebAssembly | 1d0d11037c051f8af31b0cc20d595be9bb7caf23e7d1d567c60e0e5f7f0ee8b6, 7e36e95f26f3934a4dc86b9d984de1e5e89df80f794347d176d6dff646eb554f |
| `as.mjs`, `as.wasm.gz` | GNU binutils 2.42 assembler | 61bbed90ca23c1eb091674a14853e0cef8d2ed6bbfa1b259390210514b603abc, 8fd59073e4e861bca4016412a944dd6049c957b91deb2cea652b578d45f0242d |
| `ld.mjs`, `ld.wasm.gz` | GNU binutils 2.42 linker | 52924d1c389bffb3301288e191e65289c002a9c2ef5401e2472c536d077766a7, 6ae23384697ce27858d71f8f3eccab6607ff08b5e688f90e81e918a44747ff9b |
| `objcopy.mjs`, `objcopy.wasm.gz` | GNU binutils 2.42 objcopy (makes the Intel HEX file) | 8d6bf1179c349a21845201c3750c5d6bae4847293b97b8a4d8894da7d5a1516d, e9b8a977a9f297225c6b512da1b63d29150dc0593d4cf185fe3576e115fe1083 |
| `sysroot.tar.gz` | Headers and libraries for the ATmega328P: GCC's and AVR-LibC's, the Arduino AVR core, and seven Arduino libraries, already compiled | 51c5d54ee437f1c0a78032c4f122cae0184a9ebf478312e46f175b2769192c22 |
| `manifest.json` | The versions and library list of the sysroot | f81ca6a24609fb96386cf58b9aac1d00393a36526ff5200f6710b8c02d95c69e |
| `README.md`, `COPYING`, `SHA256SUMS` | The release's own notes, the GNU GPL 3 text, the checksums | see `SHA256SUMS` |

## The exact source code

The release publishes the source archive of everything it is built from, beside the built files, at
`https://github.com/startabit/avr-gcc-wasm/releases/download/v1/<archive name>`. Their checksums are in the
project's `scripts/SHA256SUMS`:

| Source archive | Used for | Licence | SHA-256 |
|---|---|---|---|
| `gcc-7.3.0.tar.xz` | cc1plus | GPL 3 | 832ca6ae04636adbb430e865a1451adf6979ab44ca1c8374f61fba65645ce15c |
| `atmel-patches-gcc.7.3.0-arduino2.patch` | Arduino's changes to GCC | GPL 3 | 96782c75dd11e994e1ab9250c41fc5cd81ba65bbcf44383cd9d660d01cc85f97 |
| `binutils-2.42.tar.xz` | as, ld, objcopy, linker scripts | GPL 3 | f6e4d41fd5fc778b06b7891457b3620da5ecea1006c6a4a41ae998109f85a800 |
| `gmp-6.2.1.tar.xz` | inside cc1plus | LGPL 3 | fd4829912cddd12f84181c3451cc752be224643e87fac497b69edddadc49b4f2 |
| `mpfr-4.1.0.tar.xz` | inside cc1plus | LGPL 3 | 0c98a3f1732ff6ca4ea690552079da9c597872d30e96ec28414ee23c95558a7f |
| `mpc-1.2.1.tar.gz` | inside cc1plus | LGPL 3 | 17503d2c395dfcf106b622dc142683c1199431d095367c6aacba6eec30340459 |
| `avr-gcc-7.3.0-atmel3.6.1-arduino7-x86_64-pc-linux-gnu.tar.bz2` | libgcc, AVR-LibC headers and libraries (Arduino's own build; its source is https://github.com/arduino/toolchain-avr/tree/7.3.0-atmel3.6.1-arduino7) | libgcc: GPL 3 with the GCC Runtime Library Exception. AVR-LibC: Modified BSD | bd8c37f6952a2130ac9ee32c53f6a660feb79bee8353c8e289eb60fdcefed91e |
| `avr-1.8.8.tar.bz2` | Arduino AVR core, Wire, SPI, SoftwareSerial, EEPROM | LGPL 2.1 | a234c2a43dcd01ce54be665806f183b8e6ec4e966d2e3e0c3358b63023d6390c |
| `Servo-1.3.0.tar.gz` | Servo library | LGPL 2.1 | 7b829d24f9165e9d2689d157568f066f290cbe41734a9384b9a06250a69e7993 |
| `Adafruit_NeoPixel-1.15.5.tar.gz` | Adafruit NeoPixel library | LGPL 3 | 3aa189a5a397a13539fcb58ff297ab9dc4a4faf45115e48afd533f1337cb0f3b |
| `arduino-lib-hc-sr04-2.0.0.tar.gz` | HCSR04 library | MIT | b0e996017438db9617ad4e46f450011ecb1d89ea83309e7c1a9bb5732c5a2aed |

All eleven were downloaded and checked against those checksums on 30 November 2026 (134 MB together). They are not kept in this repository.

## How it was built

By the project's own scripts, on GitHub's Ubuntu 24.04 with Emscripten 4.0.10:
- `.github/workflows/build.yml`: https://github.com/startabit/avr-gcc-wasm/blob/v1/.github/workflows/build.yml
- `scripts/build.sh` (the tools, from the GNU sources): https://github.com/startabit/avr-gcc-wasm/blob/v1/scripts/build.sh
- `scripts/sysroot.py` (the sysroot; the core and libraries are compiled with Arduino's own avr-gcc and the Arduino IDE's flags, without LTO): https://github.com/startabit/avr-gcc-wasm/blob/v1/scripts/sysroot.py
- `scripts/SHA256SUMS`: https://github.com/startabit/avr-gcc-wasm/blob/v1/scripts/SHA256SUMS

Function Machines Studio did not build or rebuild any of it.

## Licence texts in this folder

| Text | File | Taken from |
|---|---|---|
| GNU GPL 3 | `COPYING` | the release |
| GCC Runtime Library Exception 3.1 | `licences/GCC-RUNTIME-LIBRARY-EXCEPTION-3.1.txt` | `gcc-7.3.0.tar.xz`, file `COPYING.RUNTIME` |
| GNU LGPL 2.1 | `licences/LGPL-2.1.txt` | `gcc-7.3.0.tar.xz`, file `COPYING.LIB` |
| GNU LGPL 3 | `licences/LGPL-3.0.txt` | `gcc-7.3.0.tar.xz`, file `COPYING3.LIB` |
| MIT, HCSR04 library (Martin Sosic) | `licences/HCSR04-MIT.txt` | `arduino-lib-hc-sr04-2.0.0.tar.gz`, file `LICENSE` |
| AVR-LibC licence (Modified BSD) | `licences/AVR-LIBC-LICENSE.txt` | https://github.com/avrdudes/avr-libc/blob/main/LICENSE, read 30 November 2026. The release has no copy of this file; each AVR-LibC header inside `sysroot.tar.gz` also carries its own notice. |

| Emscripten licence (MIT and University of Illinois/NCSA), for the Emscripten runtime code inside the four `.mjs` loaders and the `.wasm` files | `licences/EMSCRIPTEN-LICENSE.txt` | https://github.com/emscripten-core/emscripten/blob/4.0.10/LICENSE, read 30 November 2026. The release has no copy of this file. |

The release itself ships only `COPYING`. The other six texts were added here by Function Machines Studio.

## A program made with this compiler

The machine code of a student's program contains parts of the Arduino core and libraries (LGPL 2.1, LGPL 3, MIT),
AVR-LibC (Modified BSD) and libgcc (GPL 3 with the Runtime Library Exception). That is how every Arduino program
works, in the Arduino IDE too. In the studio the program is made in the student's browser and runs on the emulated
chip there; the studio does not send it anywhere.
