# Ten-week term plans: Years 11 to 13 (Function Machines Learn)

Written 5 December 2026 from his 17:07 ask: "make 4 term plans for Year 11, 12 and 13, and incorporate everything similar to Year 10 and Year 9". Every term uses the same weekly pattern as Years 9 and 10 (see `ten-week-term-plans.md`, section 3): launch, six chapters (lab, real build, Saboteur case, code lock), a boss chapter, a two-week design project with the engineering design process, and a share week. Term 4 of each year is a whole-term own-design project with six short skill clinics, like Year 10 Term 4.

Boards follow his ladder (DECISIONS doc, 5 Dec): Year 11 Raspberry Pi Pico 2 W. **Year 12 and Year 13 boards are Claude's recommendation and still need his yes:** Year 12 STM32 Nucleo-64 NUCLEO-F446RE (C, hardware debugger), Year 13 Raspberry Pi Zero 2 W (Linux, Python) plus a Tang Nano 9K FPGA (Verilog). Each year adds something the last year did not teach, not only a faster chip.

Assessment: build logs, design journal, test tables and expo explanations are the same evidence as Years 9 and 10. Map each term to the current NCEA Digital Technologies standards with the school's own course outline; the standards are changing, so check the NZQA site before writing them into a course.

Status: Year 11 Term 1 is built (`site/learn/y11t1-te-mara-kai/`). The rest are plans, built one term per PR.

## Year 11: Raspberry Pi Pico 2 W, MicroPython (new language, same electronics)

### Year 11 Term 1: Te Māra Kai (BUILT)
- **Story:** the school food garden feeds forty whānau a week; Matua Rewi cannot be there every hour.
- **Chapters:** GP numbers vs physical pins and safe pins; calibrated capacitive soil sensor (read_u16, dry and wet points); servo vent with PWM at 50 Hz and its own supply; non-blocking timing with ticks_diff (wrap after about 12 days); Wi-Fi garden page that never blocks watering; boss: a whole term of CSV data on flash that survives power cuts.
- **Design project:** "A grow helper for a real gardener."
- **Do:** GP labels, not pin counts; motor supply separate, GND shared; secrets.py never shared.
- **Avoid:** 5 V on a pin; sleep() in the main loop; mains pumps.

### Year 11 Term 2: Pōhutukawa Sound and Light (displays, interrupts, PIO)
- **Story:** a marae hall needs a welcome sign and a quiet-room light for its kaumātua day.
- **Chapters:** I2C OLED (SSD1306) and addresses; button interrupts with Pin.irq and debouncing; NeoPixel (WS2812) strip driven by PIO, with a current budget (60 mA per LED at full white); a state machine for the sign's modes; using both cores (_thread) safely with a lock; boss: a sign that runs a day on a power bank.
- **Design project:** "A sign or light for a community place."
- **Do:** power budget before buying LEDs; one level shifter or a 3.3 V-friendly first LED.
- **Avoid:** feeding a long strip from the Pico 3V3 pin; flashing patterns faster than 3 Hz (photosensitive safety).

### Year 11 Term 3: Robot Rescue (motors, encoders, control)
- **Story:** a search-and-rescue club needs a small robot that drives a marked course to a "trapped" toy.
- **Chapters:** DRV8833 or L293D motor driver with its own supply; wheel encoders on interrupts and speed in counts per second; HC-SR04 distance with a voltage divider on Echo (5 V to 3.3 V); line sensors and a simple P controller, then PI; a state machine for search, approach, stop; boss: a timed course run with a safety stop.
- **Design project:** "A robot helper for a real task in the school."
- **Do:** voltage divider on every 5 V signal; e-stop button wired first.
- **Avoid:** loose lithium cells (AA or a power bank only).

### Year 11 Term 4: Own design (whole-term project, six clinics)
- Clinics: choosing a sensor and checking it is true; the debugging method in MicroPython (REPL, print, one change); power and batteries; enclosures and water; honest graphs from CSV; sprint to expo.
- Whole-term EDP project for a real stakeholder, expo in week 10.

## Year 12: STM32 Nucleo-F446RE, C (recommended, needs his yes)
Adds: a hardware debugger with breakpoints, reading a reference manual, registers, interrupts, DMA, timers, an RTOS.

### Year 12 Term 1: Under the Hood (registers, debugger, clocks)
- **Story:** a small Hamilton factory's conveyor counter keeps missing parts.
- **Chapters:** STM32CubeIDE, HAL vs registers, blink by writing GPIO registers; breakpoints, watch windows and single-stepping; the clock tree and why the same code runs at different speeds; UART printf and a binary log; hardware timers for exact timing; boss: a counter that never misses a part at 20 parts a second.
- **Design project:** "Measure something exactly for a local business or club."

### Year 12 Term 2: Real Time (interrupts, DMA, FreeRTOS)
- **Story:** the school's weather station on the roof must sample wind every millisecond and still talk to the office.
- **Chapters:** NVIC priorities and interrupt latency; ADC with DMA into a ring buffer; FreeRTOS tasks and priorities; queues between tasks; mutexes and the race condition Saboteur; boss: a station that never drops a sample while it sends data.

### Year 12 Term 3: Control and Safety (closed loop, watchdog, fail-safe)
- **Story:** a kaimoana co-op's smoker needs steady temperature, and it must fail safe.
- **Chapters:** thermocouple amplifier (MAX31855) on SPI; PID control with anti-windup, tuned on a heater model; independent watchdog; fault states and a safety interlock; logging faults to flash; boss: a controller that holds 75 °C plus or minus 2 °C and shuts down safely on any fault.
- **Kia tūpato:** low-voltage heaters only in class; no mains.

### Year 12 Term 4: Own design (whole-term project, six clinics)
- Clinics: reading a datasheet and reference manual; debugger-first fault finding; power and EMC basics; PCB thinking (from breadboard to a board layout); test plans with numbers; sprint to expo.

## Year 13: Raspberry Pi Zero 2 W (Linux, Python) and Tang Nano 9K FPGA (Verilog) (recommended, needs his yes)
Adds: an operating system, networking and security, systems of many boards, and digital logic you design yourself.

### Year 13 Term 1: Pi at the Gate (Linux, services, security)
- **Story:** the school library wants a people counter and a noise meter on a screen, with no personal data.
- **Chapters:** Linux shell and files; gpiozero and I2C sensors; a systemd service that starts on boot; SSH keys, updates and a firewall; a small Flask page on the school network; boss: a device that runs for a week and restarts itself after a power cut.
- **Avoid:** cameras that identify people; passwords in code.

### Year 13 Term 2: One System, Many Boards (MQTT and data)
- **Story:** the whole school becomes a sensor network: Year 9 Unos, Year 10 ESP32s and Year 11 Picos send data to the Year 13 Pi.
- **Chapters:** MQTT topics and a broker on the Pi; ESP32 and Pico nodes publish; SQLite storage and clean data; a dashboard with honest graphs; security (user names, TLS where possible); boss: a network that survives one node failing.

### Year 13 Term 3: Logic You Build (FPGA, Verilog)
- **Story:** a retro arcade at the school fair needs a game that is pure hardware.
- **Chapters:** gates, truth tables and Verilog modules; counters and clock dividers; testbenches and simulation before hardware; finite state machines in hardware; driving LEDs or a small display with exact timing; boss: a reaction-time game built only from logic.

### Year 13 Term 4: Own design (whole-term project, six clinics)
- Clinics: system design and interfaces between boards; security and privacy review; reliability testing; documentation others can follow; presenting to a real client; sprint to expo. Strong projects can go towards Scholarship-level evidence.

## Build order
One term per PR, in this order: Y11 T2, Y11 T3, Y11 T4, then Year 12 (after his yes on the board), then Year 13. Each term gets its own test (`tools/learn-tests/test_lab_<unit>.mjs`), teacher keys, printable cases and a curriculum.json entry.
