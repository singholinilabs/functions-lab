/*META{"kit":true,"folder":"y8t4-step-up/","title":"The Step Up: Year 8 Term 4","description":"Year 8 bridge story lab from the BBC micro:bit to Arduino Uno, ready for Year 9: setup and loop, 5 V parts and resistors, choosing the board and port to upload, the Serial Monitor instead of the LED screen, analogRead and PWM with map, and an own-design project where you pick the right board for the job.","theme":{"bg":"#F1F6EC","panel":"#ffffff","ink":"#22341A","muted":"#43573a","brand":"#3F7A2E","brandInk":"#ffffff","a1":"#3F7A2E","a2":"#00878F","a3":"#D2691E","line":"#dbe8d2","bar":"#c2dcb3","simBg":"#f8fbf5","link":"#22341A","focus":"#D2691E","bubble":"#ffffff"}}META*/
(function () {
  const L = window.LabKit, K = '#22341A';
  const C = { g: '#3F7A2E', t: '#00878F', o: '#D2691E', y: '#D9A400', p: '#7B4FA0' };
  const people = {
    lena: { name: 'Whaea Lena, Year 9 technology teacher (the client)', svg: L.face('#8d5524', '#111', C.g, 'L', K) },
    mateo: { name: 'Mateo, Year 8', svg: L.face('#c68642', '#111', C.t, 'M', K) },
    grace: { name: 'Grace, Year 8', svg: L.face('#f1c7a1', '#d4a017', C.o, 'G', K) },
    ahmed: { name: 'Mr Ahmed, lab technician', svg: L.face('#a0663f', '#222', C.y, 'A', K) },
    weta: { name: 'Wētā the cave insect', svg: L.mascot('#e3efda', C.g, 'W', K) },
  };
  const serial = (lines, bad) => L.box('<rect x="14" y="10" width="532" height="' + (24 + lines.length * 24) + '" rx="8" fill="#0f1a0c"/>' + lines.map((l, i) => '<text x="28" y="' + (34 + i * 24) + '" font-size="15" font-family="monospace" fill="' + (bad ? '#ffb4a8' : '#c8f7c5') + '">' + L.esc(l) + '</text>').join(''), 'Serial Monitor', 40 + lines.length * 24, K);
  window.TERM = {
    id: 'y8t4', short: 'The Step Up', tag: 'Year 8 · Term 4 · from micro:bit to Arduino Uno', title: 'The Step Up',
    footer: '© 2026 Parminder Singh. All rights reserved.', people, saboteurReporter: 'ahmed', codeTitle: 'Arduino C++ (with the MakeCode it replaces)',
    hook: 'Next year you join Whaea Lena\'s Year 9 robotics class, where everyone uses the <b>Arduino Uno</b>. She has a challenge: show you are ready by moving what you know from the micro:bit to the Arduino, then build your own design on whichever board suits it best. Same ideas, new words. And Mr Ahmed keeps finding Arduinos that will not upload.',
    art: L.scene('#e2efd9', '#6e9a5a', 'A workbench with a micro:bit on one side and an Arduino Uno on the other, joined by a bridge, with a wētā on the bridge', K, '<rect x="40" y="170" width="90" height="60" rx="8" fill="#111" stroke="' + K + '" stroke-width="3"/><rect x="55" y="182" width="30" height="22" fill="#ff4d4d"/><rect x="270" y="160" width="100" height="70" rx="6" fill="#00878F" stroke="' + K + '" stroke-width="3"/><rect x="290" y="172" width="30" height="20" fill="#ddd"/><path d="M130 200 C 180 150, 230 150, 270 195" stroke="#8a6d4a" stroke-width="10" fill="none"/>'),
    brief: [['lena', 'Kia ora! In Year 9 we use Arduino Unos. Show me you can carry your micro:bit skills across, and you can start in the advanced group.'], ['grace', 'The Arduino has no LED screen and no buttons built in. But it runs on 5 V and has lots of pins.'], ['ahmed', 'I look after the lab laptops. When an upload fails, I will bring you the error.']],
    safety: 'USB power only from the laptop, or a 9 V battery into the barrel jack with a teacher. Every LED gets a resistor. Never join 5V to GND. Kia tūpato: unplug USB before changing wires, and keep the Arduino off metal surfaces.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on the teacher page, under Fault keys.',
    project: { title: 'Your own design, on the right board', who: 'lena', client: 'a person who will use it (whānau, a classmate, a teacher)', brief: 'Find a need, choose the micro:bit or the Arduino for good reasons, build it and show Whaea Lena your test results.', constraints: ['micro:bit or Arduino Uno and kit parts', 'USB or a battery with a teacher', 'Explain why you chose that board'], criteria: ['Your user says it helps', 'Works five times in a row', 'Your board choice matches the need'], avoid: 'No mains power, no motors straight on pins.' },
    comics: [L.comic('swap', 1, 'Ira crosses the bridge', 'This comic matches each micro:bit idea with its Arduino twin.', [
      ['#fff4cc', 'on start', '= void setup()', 'Ira: "setup runs once at power-up, just like on start."'],
      ['#e0f2f1', 'forever', '= void loop()', 'loop repeats for ever. Same idea, new name.'],
      ['#fde2e4', 'Pins need setting', 'pinMode(13, OUTPUT)', 'On Arduino you tell each pin its job in setup first.'],
      ['#ede9fe', 'show number', '= Serial.println()', 'No LED screen: numbers go to the Serial Monitor on the laptop.'],
      ['#dbeafe', '3 V becomes 5 V', 'resistors change', 'The Uno pins give 5 V. More push means you recheck your resistors.'],
      ['#f1f5f9', 'Not the same chip', 'details differ', 'Where the map breaks: the Uno has no radio, compass or built-in screen.'],
    ], { q: 'Which Arduino part runs again and again, like forever?', options: ['void setup()', 'void loop()', 'pinMode'], answer: 1, panel: 1, yes: 'Yes. loop() repeats for ever.' }, K, C.g)],
    chapters: [
      { id: 'c1', title: 'setup and loop', level: 'green', badge: 'Bridge builder', badgeColour: C.g, comic: 'swap',
        story: [['lena', 'Start with the blink every maker begins with: pin 13.'], ['mateo', 'On the micro:bit I wrote "on start" and "forever". Here it is setup and loop.']],
        predict: { q: 'You forget pinMode(13, OUTPUT). What happens to the LED?', options: ['Bright blink', 'Very dim or no blink', 'It catches fire'], answer: 1, explain: 'Without pinMode OUTPUT the pin cannot drive the LED properly: very dim or nothing.' },
        sim: L.choice({ title: 'Blink pin 13', task: 'Choose where pinMode goes and where the blink goes.', groups: [{ key: 'pm', label: 'pinMode(13, OUTPUT) in', options: [['none', '(left out)'], ['setup', 'setup()']] }, { key: 'blink', label: 'blink lines in', options: [['setup', 'setup()'], ['loop', 'loop()']] }], reads: [['led', 'LED on pin 13']],
          calc(s) { const r = { read: { led: '-' }, hl: [0] }; if (!s.pm || !s.blink) return r;
            if (s.pm === 'none') return Object.assign(r, { read: { led: 'very dim, or nothing' }, msg: 'No pinMode: the pin is not set as an output. Tell it its job in setup.' });
            if (s.blink === 'setup') return Object.assign(r, { read: { led: 'blinks once, then stops' }, msg: 'setup runs once, like on start. The blink belongs in loop.' });
            return Object.assign(r, { read: { led: 'blinks every second' }, hl: [0, 1, 2, 3, 4, 5, 6, 7], done: true, msg: 'pinMode in setup, blink in loop. Your first Arduino sketch works.' }); },
          win: { pm: 'setup', blink: 'loop' }, traps: [[{ pm: 'none', blink: 'loop' }, 'No pinMode'], [{ pm: 'setup', blink: 'setup' }, 'runs once']] }),
        code: ['void setup() {', '  pinMode(13, OUTPUT);', '}', 'void loop() {', '  digitalWrite(13, HIGH);', '  delay(500);', '  digitalWrite(13, LOW);', '  delay(500);', '}'],
        saboteur: { level: 'green', incident: 'Mr Ahmed says a sketch would not even compile: "expected \';\' before \'}\' token".', should: 'Compile and upload.', now: 'Compile error.',
          steps: { look: ['Read the error line number.', 'Line 5.'], measure: ['Read line 5 and the line before.', 'digitalWrite(13, HIGH) has no semicolon.'], print: ['Compare with the example.', 'Every statement ends with ;'], change: ['Add the semicolon.', 'Compiles.'] },
          options: ['The board is broken', 'A missing semicolon', 'Wrong pin'], answer: 1, how: '<b>Case closed.</b> In C++, every statement ends with a semicolon.' },
        lock: { type: 'fill', title: 'Code lock 1: blink', task: 'Fill the gaps.', lines: ['void setup() { pinMode(13, ___); }', 'void ___() { digitalWrite(13, HIGH); delay(500); digitalWrite(13, LOW); delay(500); }'], slots: [{ options: ['OUTPUT', 'INPUT', 'HIGH'], answer: 'OUTPUT' }, { options: ['loop', 'forever', 'setup'], answer: 'loop' }], why: 'Set the pin as an output, then blink in loop.', hint: 'Which Arduino part repeats?' },
        log: 'CHAPTER 1: SETUP AND LOOP\non start = setup(). forever = loop().\npinMode in setup. Statements end with ;\nSaboteur case: a missing semicolon.\nMy blink speed: ____',
        remix: 'Make an SOS: three short, three long, three short.' },
      { id: 'c2', title: '5 volts now', level: 'green', badge: 'Volt checker', badgeColour: C.t,
        story: [['grace', 'The Uno pin gives 5 V, not 3 V. Do I keep the same resistor?'], ['ahmed', 'Work it out before you plug in.']],
        predict: { q: 'Same LED, same resistor, but 5 V instead of 3 V. The current...', options: ['Goes down', 'Goes up', 'Stays the same'], answer: 1, explain: 'More voltage across the same resistor pushes more current.' },
        sim: L.choice({ title: 'Pick the resistor at 5 V', task: 'Red LED (about 2 V). Choose the resistor. Aim for 10 to 20 mA, never over 20.', groups: [{ key: 'r', label: 'resistor', options: [['47', '47 Ω'], ['220', '220 Ω'], ['10k', '10 kΩ']] }], reads: [['ma', 'current (mA)'], ['lamp', 'LED']],
          calc(s) { const r = { read: { ma: '-', lamp: '-' }, hl: [0] }; if (!s.r) return r; const R = s.r === '10k' ? 10000 : Number(s.r), ma = (5 - 2) / R * 1000;
            const read = { ma: ma.toFixed(1), lamp: ma > 20 ? 'too bright, overheating' : (ma < 2 ? 'very dim' : 'bright, safe') };
            if (ma > 20) return Object.assign(r, { read, msg: '(5 − 2) ÷ 47 = ' + ma.toFixed(1) + ' mA. Far too much for the LED and the pin.' });
            if (ma < 2) return Object.assign(r, { read, msg: '(5 − 2) ÷ 10 000 = ' + ma.toFixed(1) + ' mA. Safe but hard to see in a bright room.' });
            return Object.assign(r, { read, hl: [0, 1], done: true, msg: '(5 − 2) ÷ 220 = ' + ma.toFixed(1) + ' mA. Bright and safe. The 220 Ω you know still works at 5 V.' }); },
          win: { r: '220' }, traps: [[{ r: '47' }, 'Far too much'], [{ r: '10k' }, 'hard to see']] }),
        code: ['// I = (V supply − V LED) ÷ R', '// (5 − 2) ÷ 220 = 13.6 mA: safe'],
        saboteur: { level: 'green', incident: 'Mr Ahmed found an LED that is so dim nobody can see it.', should: 'Bright.', now: 'Barely glowing.',
          steps: { look: ['Read the resistor colour bands.', 'Brown, black, orange: 10 kΩ.'], measure: ['Measure the resistor with a multimeter.', '9.9 kΩ.'], print: ['Work out the current.', 'About 0.3 mA.'], change: ['Swap for 220 Ω (red, red, brown).', 'Bright.'] },
          options: ['The LED is old', 'A 10 kΩ resistor was used instead of 220 Ω', 'Low battery'], answer: 1, how: '<b>Case closed.</b> Read the colour bands, or measure.' },
        lock: { type: 'fill', title: 'Code lock 2: current', task: 'Fill the gaps.', lines: ['// I = (___ − 2) ÷ 220', '// = about ___ mA'], slots: [{ options: ['5', '3', '9'], answer: '5' }, { options: ['13.6', '64', '0.3'], answer: '13.6' }], why: 'The Uno gives 5 V; 3 ÷ 220 is about 13.6 mA.', hint: 'What voltage does an Uno pin give?' },
        log: 'CHAPTER 2: 5 VOLTS\nI = (V supply − V LED) ÷ R.\nAt 5 V, 220 Ω gives about 13.6 mA.\nSaboteur case: 10 kΩ instead of 220 Ω.\nMy LED current: ____ mA',
        remix: 'Work out the current for a green LED (about 2.2 V) with 330 Ω.' },
      { id: 'c3', title: 'Upload!', level: 'amber', badge: 'Uploader', badgeColour: C.o,
        story: [['mateo', 'The micro:bit was drag and drop. The Arduino IDE wants a board and a port.'], ['ahmed', 'Wrong board or port is the number one reason uploads fail here.']],
        predict: { q: 'The Uno is plugged in, but the IDE says "Port not selected". What do you do?', options: ['Buy a new Uno', 'Tools, Port, and pick the port that appeared when you plugged it in', 'Restart the school'], answer: 1, explain: 'Choose the port that appears when the board is plugged in.' },
        sim: L.choice({ title: 'Choose board and port', task: 'Choose the board type and the port, then upload.', groups: [{ key: 'board', label: 'board', options: [['mega', 'Arduino Mega'], ['uno', 'Arduino Uno']] }, { key: 'port', label: 'port', options: [['old', 'the port from yesterday'], ['new', 'the port that appears when you plug in']] }], reads: [['up', 'upload']],
          calc(s) { const r = { read: { up: '-' }, hl: [] }; if (!s.board || !s.port) return r;
            if (s.port === 'old') return Object.assign(r, { read: { up: 'failed' }, svg: serial(['avrdude: ser_open(): can\'t open device', 'Failed uploading: no upload port provided'], 1), msg: 'Yesterday\'s port is gone. Unplug, plug in, and pick the port that appears.' });
            if (s.board === 'mega') return Object.assign(r, { read: { up: 'failed' }, svg: serial(['avrdude: stk500v2_getsync(): timeout', 'Failed uploading'], 1), msg: 'The IDE is talking to a Mega but you have an Uno. Pick Arduino Uno.' });
            return Object.assign(r, { read: { up: 'Done uploading' }, svg: serial(['Sketch uses 924 bytes (2%) of program storage space.', 'Done uploading.']), done: true, msg: 'Right board, right port: Done uploading. The LED blinks.' }); },
          win: { board: 'uno', port: 'new' }, traps: [[{ board: 'uno', port: 'old' }, 'port is gone'], [{ board: 'mega', port: 'new' }, 'Pick Arduino Uno']] }),
        code: ['// Tools > Board > Arduino Uno', '// Tools > Port > the one that appears when you plug in', '// then Upload (the right-arrow button)'],
        saboteur: { level: 'amber', incident: 'Mr Ahmed says no port appears at all on one laptop.', should: 'A port shows.', now: 'No ports.',
          steps: { look: ['Look at the USB cable.', 'A thin phone charging cable.'], measure: ['Try a known good data cable.', 'The port appears.'], print: ['Plug the thin cable into a micro:bit.', 'No drive appears either.'], change: ['Label the cable "power only" and use a data cable.', 'Uploads work.'] },
          options: ['The laptop is broken', 'A charge-only cable with no data wires', 'Wrong board'], answer: 1, how: '<b>Case closed.</b> Some USB cables carry power but no data.' },
        lock: { type: 'order', title: 'Code lock 3: upload steps', task: 'Put the steps in order.', lines: ['Plug in the Uno with a data cable', 'Tools, Board: Arduino Uno', 'Tools, Port: the new port', 'Click Upload and wait for "Done uploading"'], shuffle: [3, 1, 0, 2], why: 'Connect, choose board, choose port, upload.', hint: 'The board must be plugged in to see its port.' },
        log: 'CHAPTER 3: UPLOAD\nBoard: Arduino Uno. Port: the one that appears when you plug in.\nUse a data cable.\nSaboteur case: charge-only cable.\nMy port name: ____',
        remix: 'Write a one-card "upload help" guide for the Year 9 room.' },
      { id: 'c4', title: 'The Serial Monitor', level: 'amber', badge: 'Serial reader', badgeColour: C.y,
        story: [['grace', 'No LED screen. How do I see the light reading?'], ['lena', 'Serial.println sends it to the Serial Monitor on the laptop.']],
        predict: { q: 'Serial.begin(9600) in the code, but the monitor is set to 115200. What do you see?', options: ['Clear numbers', 'Gibberish symbols', 'Nothing at all, ever'], answer: 1, explain: 'Both ends must use the same speed (baud).' },
        sim: L.choice({ title: 'Print the light level', task: 'Choose where Serial.begin goes and the monitor speed.', groups: [{ key: 'begin', label: 'Serial.begin(9600) in', options: [['none', '(left out)'], ['setup', 'setup()']] }, { key: 'baud', label: 'Serial Monitor set to', options: [['115200', '115200 baud'], ['9600', '9600 baud']] }], reads: [['out', 'monitor shows']],
          calc(s) { const r = { read: { out: '-' }, hl: [0] }; if (!s.begin || !s.baud) return r;
            if (s.begin === 'none') return Object.assign(r, { read: { out: 'nothing' }, svg: serial(['']), msg: 'Without Serial.begin, serial is never switched on. Put it in setup.' });
            if (s.baud === '115200') return Object.assign(r, { read: { out: 'gibberish' }, svg: serial(['⸮⸮x⸮⸮⸮⸮', '⸮⸮⸮'], 1), msg: 'Speeds do not match: gibberish. Set the monitor to 9600.' });
            return Object.assign(r, { read: { out: 'clear numbers' }, svg: serial(['light: 512', 'light: 498', 'light: 523']), hl: [0, 1, 2, 3, 4, 5, 6], done: true, msg: 'Serial on in setup, both at 9600: clear readings every half second.' }); },
          win: { begin: 'setup', baud: '9600' }, traps: [[{ begin: 'none', baud: '9600' }, 'never switched on'], [{ begin: 'setup', baud: '115200' }, 'gibberish']] }),
        code: ['void setup() {', '  Serial.begin(9600);', '}', 'void loop() {', '  Serial.print("light: ");', '  Serial.println(analogRead(A0));', '  delay(500); }'],
        saboteur: { level: 'amber', incident: 'Mr Ahmed says the light reading is always 1023, light or dark.', should: 'Changes with light.', now: 'Stuck at 1023.',
          steps: { look: ['Trace the LDR divider.', 'The 10 kΩ resistor goes to 5V, not GND, so both ends are on 5V.'], measure: ['Measure A0 with a multimeter.', '5.0 V always.'], print: ['Print the reading while covering the LDR.', '1023 every time.'], change: ['Move the resistor end to GND.', 'Readings change.'] },
          options: ['Serial is broken', 'The divider resistor went to 5V instead of GND', 'Wrong baud'], answer: 1, how: '<b>Case closed.</b> A voltage divider needs one end at 5V and the other at GND.' },
        lock: { type: 'fill', title: 'Code lock 4: serial', task: 'Fill the gaps.', lines: ['Serial.___(9600);', 'Serial.___(analogRead(A0));'], slots: [{ options: ['begin', 'start', 'print'], answer: 'begin' }, { options: ['println', 'show', 'begin'], answer: 'println' }], why: 'Start serial, then print a line.', hint: 'Which word starts serial?' },
        log: 'CHAPTER 4: SERIAL MONITOR\nSerial.begin(9600) in setup. Monitor at 9600 too.\nSerial.println shows numbers on the laptop.\nSaboteur case: divider to 5V twice.\nMy dark and light readings: ____',
        remix: 'Open the Serial Plotter to see a live graph of the light.' },
      { id: 'c5', title: 'Dimmer with map()', level: 'red', badge: 'PWM pro', badgeColour: C.p,
        story: [['mateo', 'A knob that dims an LED. analogRead gives 0 to 1023. analogWrite wants 0 to 255.'], ['grace', 'And only pins with a ~ can do analogWrite.']],
        predict: { q: 'The knob is half way, so analogRead gives 512, and you analogWrite it straight. What happens?', options: ['Half brightness', 'The LED goes dark: the number wraps around past 255', 'Full brightness'], answer: 1, explain: 'analogWrite only keeps 0 to 255, so 512 wraps to 0 and the LED is dark at half way, then bright again near the end (1023 wraps to 255). Scale with map() first.' },
        sim: L.choice({ title: 'Make the dimmer', task: 'Choose the LED pin and how the knob value is scaled.', groups: [{ key: 'pin', label: 'LED pin', options: [['7', 'pin 7'], ['9', 'pin ~9']] }, { key: 'scale', label: 'brightness =', options: [['raw', 'analogRead(A0)'], ['map', 'map(analogRead(A0), 0, 1023, 0, 255)']] }], reads: [['knob', 'knob turned up'], ['led', 'LED']],
          calc(s) { const r = { read: { knob: '1023', led: '-' }, hl: [0] }; if (!s.pin || !s.scale) return r;
            if (s.pin === '7') return Object.assign(r, { read: { knob: '1023', led: 'only on or off' }, msg: 'Pin 7 has no ~, so it cannot dim. Use a PWM pin like ~9.' });
            if (s.scale === 'raw') return Object.assign(r, { read: { knob: '1023', led: 'flickers, jumps' }, msg: 'Values over 255 wrap around, so brightness jumps as you turn. Use map().' });
            return Object.assign(r, { read: { knob: '1023 -> 255', led: 'smooth from dark to bright' }, hl: [0, 1, 2], done: true, msg: 'map() turns 0 to 1023 into 0 to 255, on PWM pin ~9. A smooth dimmer.' }); },
          win: { pin: '9', scale: 'map' }, traps: [[{ pin: '7', scale: 'map' }, 'no ~'], [{ pin: '9', scale: 'raw' }, 'Use map']] }),
        code: ['int knob = analogRead(A0);              // 0 to 1023', 'int level = map(knob, 0, 1023, 0, 255);  // 0 to 255', 'analogWrite(9, level);                  // ~9 is a PWM pin'],
        saboteur: { level: 'red', incident: 'Mr Ahmed says the dimmer goes bright when turned DOWN and dark when turned UP.', should: 'Up = brighter.', now: 'Backwards.',
          steps: { look: ['Look at the knob outer legs.', '5V and GND are on swapped sides.'], measure: ['Print knob while turning up.', 'Goes from 1023 down to 0.'], print: ['Print level.', 'Also backwards.'], change: ['Swap the outer legs, or map(knob, 0, 1023, 255, 0).', 'Up = brighter.'] },
          options: ['The LED is reversed', 'The knob\'s outer legs were swapped, so the reading runs backwards', 'Pin 9 is broken'], answer: 1, how: '<b>Case closed.</b> Print the raw value to see which way it really runs.' },
        lock: { type: 'fill', title: 'Code lock 5: dimmer', task: 'Fill the gaps.', lines: ['int level = map(knob, 0, 1023, 0, ___);', 'analogWrite(___, level);'], slots: [{ options: ['255', '1023', '100'], answer: '255' }, { options: ['9', '7', '13'], answer: '9' }], why: 'Scale to 0 to 255 and use PWM pin ~9.', hint: 'analogWrite goes up to 255.' },
        log: 'CHAPTER 5: DIMMER\nanalogRead 0 to 1023. analogWrite 0 to 255, on ~ pins.\nmap() scales between them.\nSaboteur case: knob legs swapped.\nMy PWM pins: ____',
        remix: 'Use the LDR instead of the knob: a night light that dims as the room gets lighter.' },
      { id: 'c6', title: 'Pick the right board (boss)', level: 'red', badge: 'Ready for Year 9', badgeColour: C.g,
        story: [['lena', 'Your own design. Use the micro:bit or the Uno, but tell me why.'], ['grace', 'My idea: a garden alarm that radios to the house.'], ['mateo', 'Mine needs a 5 V motor shield and lots of pins.']],
        predict: { q: 'Grace\'s garden alarm must send a message across the yard. Which board fits best?', options: ['Arduino Uno on its own', 'micro:bit: it has radio built in', 'Neither'], answer: 1, explain: 'The micro:bit has radio built in; the Uno would need extra parts.' },
        sim: L.choice({ title: 'Match boards to projects', task: 'Choose a board for Grace\'s radio garden alarm and Mateo\'s 5 V motor shield robot.', groups: [{ key: 'grace', label: 'Grace (radio alarm)', options: [['uno', 'Arduino Uno'], ['mb', 'micro:bit']] }, { key: 'mateo', label: 'Mateo (motor shield, many pins)', options: [['mb', 'micro:bit'], ['uno', 'Arduino Uno']] }], reads: [['plan', 'Whaea Lena says']],
          calc(s) { const r = { read: { plan: '-' }, hl: [] }; if (!s.grace || !s.mateo) return r;
            if (s.grace === 'uno') return Object.assign(r, { read: { plan: '"How will the Uno send the message?"' }, msg: 'The Uno has no radio. Two micro:bits talk by radio with no extra parts.' });
            if (s.mateo === 'mb') return Object.assign(r, { read: { plan: '"Will that shield fit?"' }, msg: 'The motor shield is made for the Uno\'s 5 V header and pins. Use the Uno.' });
            return Object.assign(r, { read: { plan: '"Good reasons. Welcome to the advanced group!"' }, done: true, msg: 'micro:bit for built-in radio, Uno for the 5 V shield and extra pins. You chose boards for the job, not out of habit.' }); },
          win: { grace: 'mb', mateo: 'uno' }, traps: [[{ grace: 'uno', mateo: 'uno' }, 'no radio'], [{ grace: 'mb', mateo: 'mb' }, 'Use the Uno']] }),
        code: ['// micro:bit: radio, screen, buttons, sensors built in, 3 V', '// Arduino Uno: 5 V, many pins, shields, Serial Monitor, the Year 9 board'],
        saboteur: { level: 'red', incident: 'Mr Ahmed says Mateo\'s robot works on USB but resets as soon as the motors start on battery.', should: 'Drive on battery.', now: 'Resets.',
          steps: { look: ['Look at the battery.', 'One small 9 V battery powers the Uno and the motors.'], measure: ['Measure the 9 V battery while the motors start.', 'It sags to 5 V.'], print: ['Print a "start" message in setup.', 'It prints again each time the motors start: a reset.'], change: ['Give the motor shield its own AA pack, GNDs joined.', 'No resets.'] },
          options: ['The code restarts it', 'The motors pulled the shared battery down until the Uno reset', 'USB is better'], answer: 1, how: '<b>Case closed.</b> Same lesson as the micro:bit: motors get their own power, GNDs joined.' },
        lock: { type: 'order', title: 'Code lock 6: own design plan', task: 'Put the plan in order.', lines: ['Who it helps and what they need', 'Inputs, processing, outputs', 'Which board, and why', 'Build, test five times', 'Show your user and improve'], shuffle: [2, 4, 0, 3, 1], why: 'Need, plan, board choice, test, improve.', hint: 'Start with the person.' },
        log: 'CHAPTER 6: THE RIGHT BOARD\nmicro:bit: radio, screen, sensors built in.\nUno: 5 V, more pins, shields, Year 9.\nSaboteur case: motors sharing the Uno battery.\nMy board and why: ____',
        remix: 'Write a "micro:bit or Uno?" decision card for next year\'s Year 8s.' },
    ],
  };
})();
