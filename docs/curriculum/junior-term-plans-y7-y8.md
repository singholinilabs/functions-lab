# Years 7 and 8: term plans (BBC micro:bit V2)

Board: BBC micro:bit V2 for both years. It has a 5 x 5 LED screen, two buttons, light, temperature, motion and sound sensors, a speaker and radio built in, so Year 7 can make real things before any wiring. Year 7 codes in MakeCode blocks; Year 8 moves to MicroPython and ends with a bridge to the Arduino Uno used in Year 9.

Every term is a story lab like Years 9 and 10: a client character, six chapters (green, amber, red), predict-then-test, a simulation, the Saboteur fault card with Look, Measure, Print, Change, a code lock, a log sheet and a remix. Teacher keys live only in `teacher.html`. Printable case files are in `cases.html`.

## Year 7 (MakeCode)

| Term | Story | What it teaches |
|---|---|---|
| 1 | Camp Kōkako | on start and forever, the LED screen, buttons and a counter, the light sensor and a threshold, the thermometer, the step counter, battery life |
| 2 | Radio Rangers | radio groups, sending numbers and strings, signal strength, a quiz buzzer with a lock, relays that do not echo, field testing |
| 3 | Night Market Makers | crocodile clips on P0 to P2: an LED with a 220 Ω resistor, a buzzer on P0, a button with a pull-up, a soil sensor with analogReadPin, a three-light sign, short-circuit safety |
| 4 | Whānau Inventors | own design: find a need by interview, plan input, processing and output, variables and AND, a test table, improve from feedback, present with evidence |

## Year 8 (MicroPython, then Arduino)

| Term | Story | What it teaches |
|---|---|---|
| 1 | Stream Keepers | data logging: datalogger.log, sample rate, the right graph, averaging, fair comparison, claims with limits |
| 2 | Games Night Coders | MakeCode to MicroPython: imports, indents, while True and sleep, was_pressed, = and ==, if/elif, lists and random.choice, reading error messages |
| 3 | Harbour Rescue Bots | edge-connector breakout: free pins, a servo on its own pack with a shared GND, servo angles and timing, DC motors through a driver, steering, a bumper stop |
| 4 | The Step Up | micro:bit to Arduino Uno: setup and loop, 5 V resistor maths, board and port upload, Serial Monitor and baud, analogRead, map and PWM, choosing the right board |

## Safety rules used in every term

- micro:bit power only (USB or 2 x AAA) for Year 7. Motors and servos always get their own pack, with GNDs joined.
- Never 3V (or 5V) straight to GND. Every LED gets a resistor. No motor straight on a pin.
- Unsafe faults (shorts, motors on pins) are never planted: they appear only as incident cards.
