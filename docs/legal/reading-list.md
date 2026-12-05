# Reading list: safety first (generated)

Made by `tools/legal/build_reading_list.py` from the lab files. Do not edit by hand; run the script again after any lab changes.

Read in this order. Tick each box when a person (not an AI) has read it and agrees. Change anything unsafe in the lab file, not here.

1. **Safety notes** (one per term, shown to students on the first screen).
2. **Planted faults** (teacher keys: what a teacher physically changes on a circuit before class).
3. Everything else (stories, code locks, comics) is lower risk: spot-check one term per year.

## Year 7

### Y7T1: Camp Kōkako (BBC micro:bit, MakeCode) (BBC micro:bit V2)
- [ ] **Safety note:** Battery packs (2 x AAA) or USB only. Never put batteries in your mouth or near water, and unplug the pack when you finish. Kia tūpato in the bush: the gadget helps, but always stay with your group.
- [ ] c1 planted fault: Pull the JST battery plug out about halfway.
- [ ] c2 planted fault: Remove the "if count > 0" check around count -= 1.
- [ ] c3 planted fault: Use a single threshold of 40 and run the test in a dark box with the display facing up.
- [ ] c4 planted fault: Tape the micro:bit near a warm (not hot) laptop vent or a sunny window.
- [ ] c5 planted fault: Switch it on, then carry it around (or shake gently) for a few minutes before the "walk".
- [ ] c6 planted fault: Put basic.showString(name) inside forever in a test gadget.

### Y7T2: Radio Rangers (BBC micro:bit, MakeCode radio) (BBC micro:bit V2)
- [ ] **Safety note:** Battery packs or USB only. On the field at night: stay with your group, keep to the lit path, and carry a torch. The micro:bit radio is very low power and safe.
- [ ] c1 planted fault: Set the team's station 3 to radio.setGroup(1), and have another micro:bit on group 1 sending numbers nearby.
- [ ] c2 planted fault: Replace the team's on received string block with on received number.
- [ ] c3 planted fault: Put the beacon micro:bit inside a metal biscuit tin with the lid on.
- [ ] c4 planted fault: Remove locked = false from the reset button code.
- [ ] c5 planted fault: Remove the if (id != last) check from two relays placed near each other.
- [ ] c6 planted fault: For the field test, put station 7 behind a building corner or a row of trees, further than the others.

### Y7T3: Night Market Makers (BBC micro:bit, crocodile clips) (BBC micro:bit V2)
- [ ] **Safety note:** micro:bit power only (USB or 2 x AAA). Never clip 3V straight to GND: that is a short circuit and the batteries get hot. Every LED needs a resistor. Kia tūpato: check clips do not touch each other before you power up.
- [ ] c1 planted fault: Unclip the lead from the GND pad and leave it hanging next to the board.
- [ ] c2 planted fault: Move the buzzer red lead from P0 to P1.
- [ ] c3 planted fault: Remove pins.setPull(DigitalPin.P1, PinPullMode.PullUp) from on start.
- [ ] c4 planted fault: Pull the P2 nail out of the soil and lay it on the table.
- [ ] c5 planted fault: Delete the digitalWritePin(P0, 0) line from the closing-soon code.
- [ ] c6 planted fault: Do not plant. Use the incident card and a photo of two touching clips, with the power off.

### Y7T4: Whānau Inventors (BBC micro:bit, own design) (BBC micro:bit V2)
- [ ] **Safety note:** micro:bit power only (USB or 2 x AAA). Keep electronics away from water, kettles and taps: a gadget for drinking water stays beside the glass, never in it. Kia tūpato with hot glue guns: teacher present, cool before touching.
- [ ] c1 planted fault: Give the team a need card that says "Nana needs a clock" beside interview notes that say she forgets to drink.
- [ ] c2 planted fault: Write "scroll DRINK WATER" in the output box of the planning sheet.
- [ ] c3 planted fault: Remove basic.clearScreen() from the button A handler.
- [ ] c4 planted fault: Leave loops.everyInterval(1000, ...) in the version handed to the user.
- [ ] c5 planted fault: Make the card case with no hole over button A.
- [ ] c6 planted fault: Place the micro:bit under a desk lamp and leave it running for over an hour before the demo.
## Year 8

### Y8T1: Stream Keepers (BBC micro:bit, data logging) (BBC micro:bit V2)
- [ ] **Safety note:** Stay out of the water: loggers go on a stake at the bank, with an adult present. The micro:bit lives in a sealed clear box on 2 x AAA. Wash hands after the stream visit.
- [ ] c1 planted fault: Move the log line from the timed loop into input.onButtonPressed(Button.B, ...).
- [ ] c2 planted fault: Change loops.everyInterval(600000) to everyInterval(100).
- [ ] c3 planted fault: Set one logger box on a sunny windowsill or rock for the morning.
- [ ] c4 planted fault: Change createCV("light", total / 5) to createCV("light", total).
- [ ] c5 planted fault: Put one micro:bit in a black opaque box and one in a clear box, side by side by a window.
- [ ] c6 planted fault: Give the team a graph sheet whose time axis starts at 03:00 for data logged from 15:00.

### Y8T2: Games Night Coders (BBC micro:bit, MicroPython) (BBC micro:bit V2)
- [ ] **Safety note:** Plug and unplug USB gently and keep drinks away from laptops. Breaks every 20 minutes: look away from the screen. Kia tūpato: games for younger children should not flash fast lights.
- [ ] c1 planted fault: Change display.scroll to Display.scroll on line 2.
- [ ] c2 planted fault: Remove the indent from the sleep, clear and sleep lines (keep the file valid by leaving them after the loop).
- [ ] c3 planted fault: Add sleep(1000) at the end of the while True loop.
- [ ] c4 planted fault: Change elif button_b.was_pressed() to elif button_a.was_pressed().
- [ ] c5 planted fault: Delete the import random line.
- [ ] c6 planted fault: Delete the ) at the end of the display.scroll("A WINS") line just before line 14.

### Y8T3: Harbour Rescue Bots (BBC micro:bit, servo and motors) (BBC micro:bit V2)
- [ ] **Safety note:** Motors and servos get their own battery pack (4 x AA), never the micro:bit 3V pin. Never connect a motor straight to a micro:bit pin: use a motor driver. Kia tūpato: fingers away from gears, and switch the motor pack off before rewiring.
- [ ] c1 planted fault: Move the LED lead from P8 to P4 on the breakout and leave the scrolling arrows in the code.
- [ ] c2 planted fault: Remove the jumper between the 4 x AA pack GND and the breakout GND.
- [ ] c3 planted fault: Put a small box under the crane arm so it cannot pass about 90 degrees.
- [ ] c4 planted fault: Turn off the switch on the motor driver battery pack.
- [ ] c5 planted fault: Swap the two motor plugs on the driver board.
- [ ] c6 planted fault: Teacher demo only, with the servo (never the DC motors): run the servo red wire from the breakout 3V for a few moves to show the reset, then rewire to its own pack.

### Y8T4: The Step Up (micro:bit to Arduino Uno) (BBC micro:bit V2 and Arduino Uno)
- [ ] **Safety note:** USB power only from the laptop, or a 9 V battery into the barrel jack with a teacher. Every LED gets a resistor. Never join 5V to GND. Kia tūpato: unplug USB before changing wires, and keep the Arduino off metal surfaces.
- [ ] c1 planted fault: Delete the ; at the end of line 5 of the blink sketch.
- [ ] c2 planted fault: Swap the LED resistor for a 10 kΩ (brown, black, orange).
- [ ] c3 planted fault: Swap the data cable for a thin charge-only cable (label it on the back for you).
- [ ] c4 planted fault: Move the free end of the 10 kΩ divider resistor from GND to 5V.
- [ ] c5 planted fault: Swap the 5V and GND wires on the knob outer legs.
- [ ] c6 planted fault: Run the Uno and the motor shield from one 9 V battery for a short test.
## Year 9

### Y9T1: Kōwhai Street after dark (no board) (none)
- [ ] **Safety note:** Batteries only, never mains. Disconnect the battery before you change a wire. A battery wired straight across itself (a short) gets hot fast: never do it. LEDs always need a resistor.
- [ ] c1 planted fault: Shift one jumper end by one row.
- [ ] c2 planted fault: Swap one resistor.
- [ ] c3 planted fault: Swap the two parts in place.
- [ ] c4 planted fault: Swap one resistor.
- [ ] c5 planted fault: Move the pin 4 jumper from the 9 V rail to the 0 V rail.
- [ ] c6 planted fault: Pull out the short link in the middle of the rail.

### Y9T2: Pixel Arcade (Arduino Uno) (Arduino Uno)
- [ ] **Safety note:** USB power only. Turn the board off before you move any wire. Never connect a pin straight to GND or 5 V. Check which way an LED goes (long leg to the pin side) before you power up.
- [ ] c1 planted fault: Pull the LED out and push it back in the other way round.
- [ ] c2 planted fault: Rotate the button 90 degrees so it no longer straddles the centre gap.
- [ ] c3 planted fault: Move one jumper and change 9 to 13 in both analogWrite lines.
- [ ] c4 planted fault: Change one character in the if line.
- [ ] c5 planted fault: Delete one line inside the for loop.
- [ ] c6 planted fault: Delete (or comment out) the if (...) return; line before the LED lights.

### Y9T3: Rimu Ridge Fun Park (make it move) (Arduino Uno)
- [ ] **Safety note:** Batteries and USB only, never mains. Every motor gets its own battery pack and a diode across it. Check which way the diode and battery go before you power up. Keep fingers and hair away from anything that spins.
- [ ] c1 planted fault: Move one jumper one pin along.
- [ ] c2 planted fault: Pull out the one jumper that joins the two grounds.
- [ ] c3 planted fault: Change one character.
- [ ] c4 planted fault: Move the sensor output jumper from A0 to A1.
- [ ] c5 planted fault: Print a copy of the brief with the measure changed, or edit the class brief.
- [ ] c6 planted fault: Change the number in Serial.begin.

### Y9T4: Harbour Night Market (put it all together) (Arduino Uno)
- [ ] **Safety note:** USB and AA batteries only, never mains. Servos and motors get their own battery pack, with GND shared. The temperature sensor stays dry in a sealed bag. Never post a face, a full name or a phone number without asking.
- [ ] c1 planted fault: Pull the LED out and push it back in the other way.
- [ ] c2 planted fault: Swap one resistor.
- [ ] c3 planted fault: Pull out one resistor.
- [ ] c4 planted fault: Move one jumper.
- [ ] c5 planted fault: Give the class a printed or shared draft with the list added at the bottom.
- [ ] c6 planted fault: Change the order of four numbers.
## Year 10

### Y10T1: Te Whare Atamai: the smart, caring whare (ESP32) (ESP32)
- [ ] **Safety note:** USB and AA batteries only, never mains. Never connect 5 V to an ESP32 pin: it is a 3.3 V chip. Motors get their own supply and a driver chip, with GND shared. Alerts go only to the whānau: no cameras, no microphones.
- [ ] c1 planted fault: Move the LED jumper to GPIO 34 and change one number in the sketch.
- [ ] c2 planted fault: Move one jumper and change the pin number; make sure the sketch calls WiFi.begin().
- [ ] c3 planted fault: Pull out the one jumper to pin 8.
- [ ] c4 planted fault: Move one leg one rail across.
- [ ] c5 planted fault: Move the tilt jumper and change the pin number.
- [ ] c6 planted fault: Delete one word in the sketch.

### Y10T2: Te Whare Atamai 2: the whare that cares (ESP32) (ESP32)
- [ ] **Safety note:** USB and AA or 9 V batteries only, never mains. The ESP32 is a 3.3 V chip: the LCD's RW pin always goes to GND so the screen can never send 5 V back into it. The optocoupler keeps the 9 V side apart from the ESP32. The dashboard stays on the home Wi-Fi, behind a password.
- [ ] c1 planted fault: Turn one knob.
- [ ] c2 planted fault: Delete the "if (!getLocalTime(&now)) return;" check.
- [ ] c3 planted fault: Swap two jumpers on pins 1 and 2.
- [ ] c4 planted fault: Remove the "if (first) { smooth = raw; ... }" line.
- [ ] c5 planted fault: Comment out one line.

### Y10T3: Kaitiaki Rangers: guardians of bush and coast (ESP32) (ESP32)
- [ ] **Safety note:** USB power banks and AA batteries only, never mains. Outdoors, keep the electronics in a sealed bag or box and away from open water. Kia tūpato with wildlife: never touch nests or birds, monitor from a distance, and only test where your teacher has permission. The wind motor feeds a divider, so the ESP32 pin never sees more than 3.3 V.
- [ ] c1 planted fault: Move one jumper one row along.
- [ ] c2 planted fault: Swap the two parts in the divider.
- [ ] c3 planted fault: Change float to int and 10.0 to 10 on one line.
- [ ] c4 planted fault: Change LAMP to 26 in the ledcWrite() line only.
- [ ] c5 planted fault: Change < to > in the off line.
- [ ] c6 planted fault: Replace 600ULL * 1000000 with 600.

### Y10T4: Kaitiaki Rangers 2: your own design (ESP32) (ESP32)
- [ ] **Safety note:** USB power banks and AA batteries only, never mains. No water pumps without your teacher. Kia tūpato at the laser cutter and 3D printer: trained users only, never cut PVC or vinyl, stay with the machine. Field tests only with permission, and never touch or disturb wildlife.
- [ ] c1 planted fault: Remove the jumper that bridges the + rail in the middle.
- [ ] c2 planted fault: Change the Serial Monitor speed to 9600.
- [ ] c3 planted fault: Swap one good cell for a labelled old cell.
- [ ] c4 planted fault: Move the air sensor inside the box (do it in sunlight or under a lamp).
- [ ] c5 planted fault: Swap the two values and the two format codes in the printf line.
## Year 11

### Y11T1: Te Māra Kai (Raspberry Pi Pico 2 W, MicroPython) (Pico 2 W)
- [ ] **Safety note:** USB power or a 4 x AA pack only, never mains, and no water near the USB lead. Keep every Pico pin at 3.3 V or less. The servo and the pump get their own supply, with GND shared. Wi-Fi passwords live in secrets.py, which is never shared or uploaded. The garden page shows plant data only: no names, no cameras.
- [ ] c1 planted fault: Move the LED jumper from physical pin 20 to physical pin 15. Leave the code alone.
- [ ] c2 planted fault: Swap the two numbers in the calibration line.
- [ ] c3 planted fault: Kia tūpato: do not plant this at student benches. Teacher demo only: show the servo + wire on 3V3 (OUT) for a moment on a spare Pico, then move it back to the AA pack.
- [ ] c4 planted fault: Replace ticks_diff(now, last) with now - last. To show it in class, simulate a wrap: set last = time.ticks_add(time.ticks_ms(), 1000) so now - last is negative.
- [ ] c5 planted fault: Delete the wait loop so print(wlan.ifconfig()[0]) runs straight after connect().
- [ ] c6 planted fault: Change the log function to use a file object f opened once at the top, with no close.

### Y11T2: Pōhutukawa Sound and Light (Raspberry Pi Pico 2 W, MicroPython) (Pico 2 W)
- [ ] **Safety note:** USB power or a power bank only, never mains. Work out the LED current before you plug in: a strip at full white can draw more than a USB port can give. No flashing faster than 3 times a second (people with photosensitive epilepsy can have seizures). Keep the strip away from curtains and fabric.
- [ ] c1 planted fault: Swap the two OLED signal jumpers at the Pico end. Leave the code as I2C(0, sda=Pin(4), scl=Pin(5)).
- [ ] c2 planted fault: Remove the ticks_diff check from the handler so it adds 1 on every edge.
- [ ] c3 planted fault: Disconnect the far-end power pair and set np.fill((255, 255, 255)) for the rehearsal. Use a strip long enough to show the drop, and a supply that can give the current.
- [ ] c4 planted fault: Change the elif on the QUIET line to if.
- [ ] c5 planted fault: Remove the "with lock:" around the message writes and the read.
- [ ] c6 planted fault: Set QUIET to np.fill((0, 0, 0)) with no dim pixel, and run from a power bank with auto-off (most cheap ones).

### Y11T3: Robot Rescue (Raspberry Pi Pico 2 W, MicroPython) (Pico 2 W)
- [ ] **Safety note:** AA batteries or a USB power bank only; no loose lithium cells. Motors get their own supply through the driver, with GND shared. Wire an emergency stop button before anything else, and keep fingers clear of wheels. The HC-SR04 Echo pin gives 5 V: it must go through a voltage divider before a Pico pin.
- [ ] c1 planted fault: Swap the two right-motor wires at the driver terminals. Code unchanged.
- [ ] c2 planted fault: Change the trigger to Pin.IRQ_RISING | Pin.IRQ_FALLING.
- [ ] c3 planted fault: Remove the "0 <" check from the stop line so negative results trigger a stop.
- [ ] c4 planted fault: Remove the reset of total at the start and the clamp line; leave the robot off the line for 60 s before starting.
- [ ] c5 planted fault: Move the stop-button check into the FOLLOW branch. Test only on the bench with the wheels lifted.
- [ ] c6 planted fault: Give the team a 4 x AA pack run down to about 1.1 V per cell, labelled "used".

### Y11T4: Maker Collective: your own design (Raspberry Pi Pico 2 W) (Pico 2 W)
- [ ] **Safety note:** USB, AA batteries or a USB power bank only. No mains and no loose lithium cells. Water and electronics stay apart: sealed box, drip loop, nothing wet near the USB socket. Ask before you use any tool in the workshop.
- [ ] c1 planted fault: After the team calibrates, place a tray or board (about 2 kg) on the shelf.
- [ ] c2 planted fault: Open a second terminal program on the same port at 9600 before the team connects Thonny.
- [ ] c3 planted fault: Remove the wlan.active(False) line before the sleep call.
- [ ] c4 planted fault: Re-route the cable so it enters the gland from above with no loop. Test with a cup of water, never with the USB lead connected to a computer.
- [ ] c5 planted fault: Set y_min to 4.8 in the team's plotting code.
- [ ] c6 planted fault: Remove the length check after readings.append(kg).
## Year 12

### Y12T1: Under the Hood (STM32 Nucleo-F446RE, C) (STM32 Nucleo-F446RE)
- [ ] **Safety note:** USB power from the computer only. The Nucleo pins are 3.3 V: most F446 pins tolerate 5 V as inputs but check the datasheet table for each pin before you connect a 5 V sensor. Never touch moving conveyor parts; our classroom conveyor is a hand-turned model.
- [ ] c1 planted fault: Replace the BSRR lines with GPIOA->ODR = 1 << 5 and GPIOA->ODR = 0.
- [ ] c2 planted fault: Remove both CN2 jumpers and keep them in your pocket.
- [ ] c3 planted fault: Change PLLM to a value that makes the PLL input out of range, and remove the error check after HAL_RCC_OscConfig.
- [ ] c4 planted fault: Untick "Use float with printf from newlib-nano" in the project settings.
- [ ] c5 planted fault: Change Period to 999 - 1.
- [ ] c6 planted fault: Remove volatile from the count declaration and build in Release.

### Y12T2: Real Time (STM32 Nucleo-F446RE, C, FreeRTOS) (STM32 Nucleo-F446RE)
- [ ] **Safety note:** Low voltage only (USB or a 12 V or lower supply through a regulator). Roof work only with the caretaker and a teacher present; never climb alone. Keep all electronics in a sealed box with a cable gland.
- [ ] c1 planted fault: Swap the two priority numbers in HAL_NVIC_SetPriority.
- [ ] c2 planted fault: Set the DMA request mode for ADC1 to Normal in CubeMX and regenerate.
- [ ] c3 planted fault: Replace ulTaskNotifyTake with while (!dma_ready) {}.
- [ ] c4 planted fault: Create the queue with sizeof(gust_t *) and send &g where g is reused.
- [ ] c5 planted fault: Remove the xSemaphoreTake / Give around both adds.
- [ ] c6 planted fault: Set the network task stack to 128 words and send a long reply (or a long test string) at a set time.

### Y12T3: Control and Safety (STM32 Nucleo-F446RE, C) (STM32 Nucleo-F446RE)
- [ ] **Safety note:** Kia tūpato: classroom work uses a 12 V low-power heater model on a heat-proof tile, never mains and never the real smoker. A hardware thermal cut-out is fitted before any code runs. Heater wires and the MOSFET get hot: let them cool. An emergency stop cuts heater power directly.
- [ ] c1 planted fault: Remove the bit-16 check from the code and loosen one thermocouple wire in its terminal. Hardware cut-out stays fitted.
- [ ] c2 planted fault: Remove the 10 k gate pull-down. Heater model only, cut-out fitted.
- [ ] c3 planted fault: Change the code so integ += err runs every loop. Start from a cold heater model.
- [ ] c4 planted fault: Move HAL_IWDG_Refresh into HAL_SYSTICK_Callback. Use the test build with a forced hang, heater model only.
- [ ] c5 planted fault: Remove latched = 1 from the fault handler.
- [ ] c6 planted fault: Disconnect the E-stop auxiliary contact from the Nucleo input (the main contact still cuts heater power).

### Y12T4: Engineering Studio: your own design (STM32 Nucleo-F446RE) (STM32 Nucleo-F446RE)
- [ ] **Safety note:** Low voltage only (under 12 V). No mains, no real factory machines in class. Soldering only with eye protection and an extractor. Ask before using any workshop tool.
- [ ] c1 planted fault: Add printf("%d", i); between SCK_HIGH and SCK_LOW in the read loop.
- [ ] c2 planted fault: Change the bound check from idx < N to idx <= N.
- [ ] c3 planted fault: Leave the 100 nF capacitor out when the circuit is moved into the box.
- [ ] c4 planted fault: In the team's KiCad schematic, rename the connector power label to "3V3".
- [ ] c5 planted fault: Give the team a test table template with a single 1 N m row already filled in as PASS.
- [ ] c6 planted fault: Move the tare call to the first line after initialisation.
## Year 13

### Y13T1: Pi at the Gate (Raspberry Pi Zero 2 W, Python and Linux) (Raspberry Pi Zero 2 W)
- [ ] **Safety note:** Use the official power supply. Shut down with "sudo shutdown now" before unplugging. Only connect to the school network with the IT technician's permission. No cameras or microphone recordings: the noise sensor only measures loudness.
- [ ] c1 planted fault: Edit the line on the team's Pi without restarting the ssh service (on a classroom network, not the school network).
- [ ] c2 planted fault: Set bounce_time to 0.005 and walk through with a bag held slightly away from the body.
- [ ] c3 planted fault: Change the data path in counter.py to "counts.csv".
- [ ] c4 planted fault: Change app.run host to "127.0.0.1".
- [ ] c5 planted fault: Add a short test function that saves a few silent .wav files to ~/library/debug on a timer. Use silence only: never record real voices.
- [ ] c6 planted fault: Change the save function to keep one open file object and call write() only.

### Y13T2: One System, Many Boards (Raspberry Pi Zero 2 W, Python, MQTT) (Raspberry Pi Zero 2 W)
- [ ] **Safety note:** Low voltage sensors only. Only devices approved by the IT technician join the school network. No personal data: rooms and readings only, never students' names.
- [ ] c1 planted fault: Change one node's topic prefix to "School".
- [ ] c2 planted fault: Move /etc/mosquitto/conf.d/school.conf to a backup folder and restart mosquitto.
- [ ] c3 planted fault: Publish a retained "18.0" to a spare room topic with no node behind it.
- [ ] c4 planted fault: Change the insert to an f-string and rename one test room to include an apostrophe.
- [ ] c5 planted fault: Remove the publish of "online" after connect in one node.
- [ ] c6 planted fault: Set reconnect_delay_set(min_delay=1, max_delay=1) on all nodes, then restart the hub.

### Y13T3: Logic You Build (Tang Nano 9K FPGA, Verilog) (Tang Nano 9K)
- [ ] **Safety note:** USB power only. The Tang Nano 9K pins are 3.3 V: never connect 5 V. Its six onboard LEDs light when the pin is LOW (active low). An arcade button is wired to GND with a pull-up.
- [ ] c1 planted fault: Remove the ~ from the LED assign line.
- [ ] c2 planted fault: Change reg [23:0] cnt to reg [15:0] cnt.
- [ ] c3 planted fault: Change the testbench check to compare start with (coin | b1 | b2) while the design also uses OR.
- [ ] c4 planted fault: Delete the CHEAT case's next = IDLE line.
- [ ] c5 planted fault: Feed btn_raw straight into the debouncer and state machine.
- [ ] c6 planted fault: Remove the "too slow" check at 999 ms.

### Y13T4: Capstone: your own system (Pi, microcontroller and FPGA) (Pi Zero 2 W, Pico 2 W, Tang Nano 9K)
- [ ] **Safety note:** Low voltage only. Anything near water is sealed and on batteries. Nothing joins the school network without the IT technician's check. No personal data unless the client and the school agree in writing, and then the least possible.
- [ ] c1 planted fault: Remove the checksum comparison in the Pi parser and send one test line with a corrupted value and wrong checksum.
- [ ] c2 planted fault: In a practice copy of the repo (never the real one), commit a fake password in config.py, then delete it in a later commit.
- [ ] c3 planted fault: Change the reconnect handler to build a new client and call loop_start() on it.
- [ ] c4 planted fault: Rename the app folder on the Pi and leave the README unchanged.
- [ ] c5 planted fault: Change one accuracy figure on the team's slides to an early test result.
- [ ] c6 planted fault: Make the Pi forward all messages, alarms included, in a 2 s batch.

## Not in this list

- Research notes and handoff documents in the Claude project: internal, not handed to anyone. No need to read unless you share them.
- Resources made for other projects (for example the Hamilton mentoring sessions) live outside this repository. Run the same check on them before sharing: safety notes first, then any step that touches power, tools, heat or chemicals.

© 2026 Parminder Singh. All rights reserved.
