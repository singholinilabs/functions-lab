/*META{"folder":"y11t1-te-mara-kai/","title":"Te Māra Kai: Year 11 Term 1","description":"Year 11 Raspberry Pi Pico 2 W story lab in MicroPython: run the school food garden. GP numbers and safe pins, a calibrated soil sensor, a servo vent with PWM, timing that never freezes, a Wi-Fi garden page that survives dropouts, and a logger that keeps a whole term of data.","theme":{"bg":"#EEF6E8","panel":"#ffffff","ink":"#1B3A1F","muted":"#3d5a40","brand":"#E9C46A","brandInk":"#1B3A1F","a1":"#2A9D8F","a2":"#E9C46A","a3":"#D1495B","line":"#d8e8cc","bar":"#b7e0d0","simBg":"#f7fbf2","link":"#1B3A1F","focus":"#2A9D8F","bubble":"#ffffff"}}META*/
(function () {
  const K = '#1B3A1F';
  const C = { g: '#2A9D8F', y: '#E9C46A', r: '#D1495B', s: '#264653', l: '#8AB17D' };
  const face = (skin, hair, top, letter) => '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="' + top + '" stroke="' + K + '" stroke-width="3"/><circle cx="32" cy="30" r="16" fill="' + skin + '" stroke="' + K + '" stroke-width="2"/><path d="M16 26 Q32 6 48 26 Q40 16 32 18 Q24 16 16 26Z" fill="' + hair + '" stroke="' + K + '" stroke-width="2"/><circle cx="26" cy="31" r="2.5" fill="#111"/><circle cx="38" cy="31" r="2.5" fill="#111"/><path d="M26 38 Q32 43 38 38" stroke="#111" stroke-width="2.5" fill="none"/><text x="32" y="60" text-anchor="middle" font-size="9" font-weight="900" fill="' + K + '">' + letter + '</text></svg>';
  /* Tipu the talking watering can: the garden's mascot */
  const canBody = '<g><rect x="-26" y="-18" width="44" height="46" rx="8" fill="' + C.g + '" stroke="' + K + '" stroke-width="4"/><path d="M18 -6 L44 -26" stroke="' + K + '" stroke-width="6"/><circle cx="46" cy="-28" r="7" fill="' + C.y + '" stroke="' + K + '" stroke-width="3"/><path d="M-26 -8 Q-44 4 -26 18" fill="none" stroke="' + K + '" stroke-width="5"/><circle cx="-10" cy="0" r="5" fill="#fff" stroke="' + K + '" stroke-width="2"/><circle cx="6" cy="0" r="5" fill="#fff" stroke="' + K + '" stroke-width="2"/><circle cx="-9" cy="1" r="2.3" fill="#111"/><circle cx="7" cy="1" r="2.3" fill="#111"/><path d="M-8 12 Q-2 18 4 12" stroke="' + K + '" stroke-width="3" fill="none"/><path d="M-4 -18 Q-8 -36 6 -40" stroke="' + C.l + '" stroke-width="4" fill="none"/></g>';
  const tipu = '<svg viewBox="-64 -64 128 128" aria-hidden="true"><circle r="60" fill="' + C.y + '" stroke="' + K + '" stroke-width="4"/><g transform="translate(-4,6) scale(.85)">' + canBody + '</g></svg>';
  const ira = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="' + C.g + '" stroke="' + K + '" stroke-width="3"/><text x="32" y="24" text-anchor="middle" font-size="16" font-weight="900" fill="#fff">-</text><circle cx="24" cy="34" r="4" fill="#fff"/><circle cx="40" cy="34" r="4" fill="#fff"/><circle cx="25" cy="35" r="2" fill="#111"/><circle cx="41" cy="35" r="2" fill="#111"/><path d="M24 44 Q32 50 40 44" stroke="#fff" stroke-width="3" fill="none"/></svg>';
  const people = {
    rewi: { name: 'Matua Rewi, kaitiaki of the māra kai (the client)', svg: face('#8d5524', '#d4d4d4', C.r, 'R') },
    ella: { name: 'Ella, Year 11 garden crew', svg: face('#f1c7a1', '#7a4a1e', C.g, 'E') },
    dev: { name: 'Dev, tech mentor from the Year 13 class', svg: face('#a0663f', '#111', C.s, 'D') },
    losa: { name: 'Aunty Losa, lives over the back fence', svg: face('#7a4a2a', '#111', C.y, 'L') },
    tipu: { name: 'Tipu the talking watering can', svg: tipu },
    ira: { name: 'Ira the electron', svg: ira },
  };
  const pick = (el, sel, fn) => el.querySelectorAll(sel).forEach((b) => b.onclick = () => { el.querySelectorAll(sel).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); fn(b); });
  const panel = (body) => '<svg viewBox="0 0 240 140" role="img" aria-hidden="true">' + body + '</svg>';
  const iraAt = (x, y) => '<g transform="translate(' + (x - 16) + ',' + (y - 16) + ') scale(.5)">' + ira.replace('<svg viewBox="0 0 64 64" aria-hidden="true">', '').replace('</svg>', '') + '</g>';
  const box = (body, label, h) => '<svg viewBox="0 0 560 ' + (h || 220) + '" role="img" aria-label="' + label + '"><rect width="560" height="' + (h || 220) + '" rx="12" fill="#fff" stroke="' + K + '" stroke-width="2"/>' + body + '</svg>';

  /* Pico 2 W facts used across the term (Raspberry Pi Pico 2 W datasheet and the MicroPython rp2 docs) */
  /* physical pin -> GP number (left side 1..20, right side 21..40) */
  const PHYS = { 15: 11, 20: 15, 19: 14, 21: 16, 29: 22, 31: 26, 32: 27, 34: 28 };
  const ADC_GP = [26, 27, 28];           /* ADC0..ADC2 */
  const RADIO_GP = [23, 24, 25, 29];     /* used inside the Pico 2 W by the wireless chip */
  const DUTY = (ms) => Math.round(65535 * ms / 20);  /* 50 Hz: one period is 20 ms */
  const TICKS_DAYS = Math.pow(2, 30) / 86400000;      /* ticks_ms wraps after 2^30 ms on the Pico */

  window.TERM = {
    id: 'y11t1', short: 'Te Māra Kai', tag: 'Year 11 · Term 1 · Pico 2 W · MicroPython', title: 'Te Māra Kai',
    footer: '© 2026 Parminder Singh. All rights reserved.',
    people, saboteurReporter: 'losa', codeTitle: 'MicroPython',
    hook: 'The school māra kai (food garden) feeds forty whānau a week, and Matua Rewi looks after it on his own. Plants dry out on hot weekends and the glasshouse cooks. <b>You</b> are the garden tech crew, with a new brain and a new language: the Raspberry Pi Pico 2 W, speaking MicroPython. Keep the garden alive. And watch the back fence: something keeps going wrong at night.',
    art: '<svg viewBox="0 0 400 300" role="img" aria-label="The school food garden with raised beds, a small glasshouse with a vent, a soil sensor and Tipu the talking watering can"><rect width="400" height="300" rx="18" fill="#cfe8f3"/><circle cx="60" cy="50" r="24" fill="#fff3c4"/><rect x="0" y="230" width="400" height="70" fill="#8AB17D"/><rect x="30" y="200" width="150" height="40" rx="4" fill="#9c6644" stroke="' + K + '" stroke-width="4"/><path d="M45 200 q10 -30 20 0 M85 200 q10 -40 20 0 M125 200 q10 -30 20 0" stroke="#2d6a4f" stroke-width="6" fill="none"/><path d="M220 230 V140 L290 100 L360 140 V230Z" fill="#e8f6f3" stroke="' + K + '" stroke-width="4"/><rect x="300" y="115" width="40" height="16" fill="' + C.y + '" stroke="' + K + '" stroke-width="3" transform="rotate(-20 300 123)"/><rect x="240" y="160" width="40" height="30" rx="4" fill="' + C.s + '" stroke="' + K + '" stroke-width="3"/><text x="260" y="180" text-anchor="middle" font-size="10" font-weight="900" fill="#fff">PICO</text><line x1="160" y1="240" x2="160" y2="214" stroke="' + K + '" stroke-width="4"/><rect x="150" y="226" width="20" height="30" fill="' + C.g + '" stroke="' + K + '" stroke-width="3"/><g transform="translate(110,150) scale(.55)">' + canBody + '</g></svg>',
    brief: [['rewi', 'Kia ora, crew. Forty whānau take kai from this garden every week. On a hot weekend the beds dry out and the glasshouse cooks the tomatoes. I cannot be here every hour.'], ['dev', 'This year we use the Pico 2 W and MicroPython. Same electronics as the ESP32, new language and new rules. Its pins are 3.3 V, only three of them can read analog, and the numbers on the code are not the numbers on the board.'], ['losa', 'I live over the back fence. I will note down anything strange I see at night. You work out who, or what, did it.']],
    safety: 'USB power or a 4 x AA pack only, never mains, and no water near the USB lead. Keep every Pico pin at 3.3 V or less. The servo and the pump get their own supply, with GND shared. The pump is switched by a logic-level MOSFET that turns fully on at 3.3 V (such as an AO3400 or IRLZ44N, not an IRF520 module), with a 220 Ω gate resistor, a 10 kΩ pull-down from gate to GND so it stays off while the Pico starts, and a diode across the pump. Never straight from a pin. Wi-Fi passwords live in secrets.py, which is never shared or uploaded. The garden page shows plant data only: no names, no cameras.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on the teacher page, under Fault keys.',
    project: { title: 'A grow helper for a real gardener', who: 'rewi', client: 'a gardener you interview (whānau, a neighbour, the school caretaker)', brief: 'The māra kai looks after itself now. Find someone who grows kai or flowers, ask what goes wrong, and build a Pico 2 W helper that measures and acts.', constraints: ['Pico 2 W, MicroPython, kit sensors and outputs only', 'Runs a whole weekend without a restart', 'A privacy note: what data, who sees it', 'Water and electronics kept apart'], criteria: ['Your gardener says it solves their problem', 'Soil readings calibrated with a dry and a wet point', 'Keeps working when Wi-Fi drops'], avoid: 'No 5 V on any Pico pin. No mains pumps. One shared GND.' },
    comics: [
      { id: 'adc16', back: 2, title: 'Ira gets a 16-bit ruler', note: 'This comic shows conventional current, from + to -. The Pico 2 W ADC measures in 12 bits; MicroPython scales it to 0 to 65535 for every board.', panels: [
        [panel('<rect width="240" height="140" fill="#fff4cc"/>' + iraAt(50, 70) + '<text x="100" y="60" font-size="13" font-weight="900">Pico 2 W</text><text x="100" y="84" font-size="12" font-weight="900">3 analog pins</text>'), 'Ira: "New board. Only three pins can measure voltage: GP26, GP27 and GP28."'],
        [panel('<rect width="240" height="140" fill="#e0f2f1"/><text x="10" y="50" font-size="13" font-weight="900">adc.read_u16()</text><text x="10" y="80" font-size="13" font-weight="900">0 V -> 0, 3.3 V -> 65535</text>'), 'MicroPython gives every reading as 0 to 65535, a 16-bit number, whatever the chip.'],
        [panel('<rect width="240" height="140" fill="#fde2e4"/><text x="10" y="50" font-size="12" font-weight="900">Uno: 0 to 1023</text><text x="10" y="76" font-size="12" font-weight="900">ESP32: 0 to 4095</text><text x="10" y="102" font-size="12" font-weight="900">MicroPython: 0 to 65535</text>'), 'Same voltage, three different rulers. Always check which ruler your code uses.'],
        [panel('<rect width="240" height="140" fill="#ede9fe"/><text x="10" y="50" font-size="12" font-weight="900">1.65 V / 3.3 V x 65535</text><text x="10" y="80" font-size="12" font-weight="900">= 32768 (about half)</text>'), 'The numbers: half of 3.3 V reads about 32768, half of 65535.'],
        [panel('<rect width="240" height="140" fill="#dbeafe"/><text x="10" y="50" font-size="12" font-weight="900">12-bit chip: steps of 16</text><text x="10" y="80" font-size="12" font-weight="900">65535 / 4096 = 16</text>'), 'Inside, the chip measures in 4096 steps. MicroPython multiplies by 16, so the last digits are not extra detail.'],
        [panel('<rect width="240" height="140" fill="#f1f5f9"/><text x="20" y="60" font-size="12" font-weight="800">A soil sensor gives a number,</text><text x="20" y="84" font-size="12" font-weight="800">not a percentage.</text>'), 'Where the map breaks: 65535 is not "100 % wet". You must measure dry and wet points yourself.'],
      ], turn: { q: 'A sensor gives 0.825 V on GP26. About what does adc.read_u16() return?', options: ['About 16384', 'About 825', 'About 1023'], answer: 0, panel: 3, yes: 'Yes. 0.825 / 3.3 is a quarter, and a quarter of 65535 is about 16384.' } },
    ],
    chapters: [
      /* ---------------- 1 ---------------- */
      { id: 'c1', title: 'Hello, Pico', level: 'green', badge: 'Pin reader', badgeColour: C.g,
        story: [['dev', 'Open Thonny, plug in the Pico 2 W and type into the REPL. MicroPython runs each line the moment you press Enter.'], ['ella', 'First job: a status LED, a "water now" button and the soil sensor. Which pins?']],
        predict: { q: 'Pin(15, Pin.OUT) in MicroPython. Which pin is that on the Pico board?', options: ['The 15th pin from the top corner', 'The pin labelled GP15 (physical pin 20)', 'Any pin, the Pico decides'], answer: 1, explain: 'the code uses GP numbers. GP15 is physical pin 20 on the board. The two numbering schemes are different.' },
        sim: { title: 'Give each job a pin', task: 'Choose a GP pin for the status LED, the button and the soil sensor. All three must be safe on a Pico 2 W, and the sensor must be able to read analog.', start: 'Choose a pin for each job.',
          init(el, api) {
            const PINS = [15, 14, 22, 25, 26];
            const JOBS = [['led', 'Status LED (output)'], ['btn', 'Water-now button (input, Pin.PULL_UP)'], ['sen', 'Soil sensor (analog)']];
            const why = (job, g) => {
              if (RADIO_GP.includes(g)) return [false, 'GP' + g + ' is used inside the Pico 2 W by the wireless chip. It is not on the board edge for you to use.'];
              if (job === 'sen') return ADC_GP.includes(g) ? [true, 'GP' + g + ' is an ADC pin, so it can read the soil sensor.'] : [false, 'GP' + g + ' cannot read analog. Only GP26, GP27 and GP28 can.'];
              return [true, 'GP' + g + ' is a safe general pin.'];
            };
            el.innerHTML = JOBS.map((j) => '<p><b>' + j[1] + '</b></p><div class="row" role="group" aria-label="' + j[1] + '">' + PINS.map((g) => '<button class="btn" data-j="' + j[0] + '" data-g="' + g + '">GP' + g + '</button>').join('') + '</div>').join('') + '<div id="w"></div><div class="readout"><div><small>Safe jobs</small><b id="ok">0 / 3</b></div><div><small>Physical pin of the LED</small><b id="phys">-</b></div></div>';
            const toPhys = (g) => { const k = Object.keys(PHYS).find((p) => PHYS[p] === g); return k ? 'pin ' + k : 'inside'; };
            const got = {};
            const run = (msg) => {
              const res = JOBS.map((j) => got[j[0]] == null ? null : why(j[0], got[j[0]]));
              const n = res.filter((r) => r && r[0]).length;
              el.querySelector('#ok').textContent = n + ' / 3';
              el.querySelector('#phys').textContent = got.led == null ? '-' : toPhys(got.led);
              el.querySelector('#w').innerHTML = box('<rect x="240" y="20" width="80" height="180" rx="10" fill="' + C.s + '"/><text x="280" y="110" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">PICO 2 W</text>' + JOBS.map((j, i) => '<text x="20" y="' + (60 + i * 50) + '" font-size="13" font-weight="900">' + j[1].split(' (')[0] + '</text><text x="340" y="' + (60 + i * 50) + '" font-size="13" font-weight="900" fill="' + (res[i] == null ? '#64748b' : res[i][0] ? C.g : C.r) + '">' + (res[i] == null ? 'no pin yet' : 'GP' + got[j[0]] + (res[i][0] ? ': safe' : ': problem')) + '</text>').join(''), 'Pin choices: ' + n + ' of 3 safe');
              api.hl(Object.keys(got).map((k) => ({ led: 1, btn: 2, sen: 3 })[k]));
              if (n === 3 && new Set([got.led, got.btn, got.sen]).size === 3) api.done('LED on GP' + got.led + ', button on GP' + got.btn + ', soil sensor on GP' + got.sen + '. No pins the radio uses, and the sensor is on an ADC pin. Remember: GP numbers in the code, physical pins on the board.');
              else if (n === 3) api.say('Each job needs its own pin.');
              else if (msg) api.say(msg);
            };
            el.querySelectorAll('[data-j]').forEach((b) => b.onclick = () => { const j = b.dataset.j, g = +b.dataset.g; got[j] = g; el.querySelectorAll('[data-j="' + j + '"]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); run(why(j, g)[1]); });
            run();
          } },
        code: ['from machine import Pin, ADC', 'led = Pin(15, Pin.OUT)            # GP15 = physical pin 20', 'button = Pin(14, Pin.IN, Pin.PULL_UP)', 'soil = ADC(26)                     # GP26: ADC0', 'led.value(1)                       # about 3.3 V'],
        saboteur: { level: 'green', incident: 'The garden status LED never lights, but the REPL shows led.value() is 1.', should: 'Light up when the code says 1.', now: 'Dark.',
          steps: { look: ['Follow the LED wire to the Pico.', 'It goes to the 15th pin down the left side. The code says Pin(15).'], measure: ['Meter physical pin 20 (GP15) to GND while the code says 1.', '3.3 V on pin 20, but nothing is wired there.'], print: ['In the REPL: Pin(11, Pin.OUT).value(1).', 'The LED lights: physical pin 15 is GP11.'], change: ['Move the LED wire to physical pin 20 (GP15).', 'The status LED lights.'] },
          options: ['The LED is the wrong way round', 'The LED was wired to physical pin 15, but Pin(15) means GP15, which is physical pin 20', 'MicroPython cannot drive LEDs'], answer: 1, how: '<b>Case closed.</b> The code counts GP numbers. The board counts physical pins. Always read the GP label printed next to the pin.' },
        lock: { type: 'fill', title: 'Code lock 1: the garden pins', task: 'Fill the gaps.', lines: ['soil = ADC(___)            # the soil sensor', 'button = Pin(14, Pin.IN, Pin.___)'], slots: [{ options: ['26', '22', '25'], answer: '26' }, { options: ['PULL_UP', 'OUT', 'PULL_NONE'], answer: 'PULL_UP' }], why: 'Only GP26 to GP28 read analog, and a button to GND needs a pull-up.', hint: 'Which three pins have an ADC? What keeps a button pin from floating?' },
        log: 'CHAPTER 1: HELLO, PICO\nMicroPython: Pin(GP number). GP15 is physical pin 20; physical pin 15 is GP11.\nAnalog only on GP26, GP27, GP28. GP23, 24, 25, 29 are used inside the Pico 2 W.\nPins are 3.3 V.\nSaboteur case: GP number confused with physical pin number.\nOne thing I would change: ____',
        remix: 'Make the onboard LED (Pin("LED")) blink twice when the Pico starts, so you can see it is alive without wiring anything.' },
      /* ---------------- 2 ---------------- */
      { id: 'c2', title: 'How thirsty is the bed?', level: 'green', badge: 'Soil whisperer', badgeColour: C.l, comic: 'adc16',
        story: [['rewi', 'The sensor gives a number, but I want to know: is the bed dry or not?'], ['dev', 'A capacitive soil sensor reads HIGH when dry and LOW when wet. Measure it in dry soil and in a cup of water, then turn any reading into a percentage.']],
        predict: { q: 'The sensor reads 52000 in dry soil and 21000 in water. A reading of 36500 is about...', options: ['50 % wet', '100 % wet', '0 % wet'], answer: 0, explain: '36500 is halfway between 52000 and 21000, so the bed is about half wet.' },
        sim: { title: 'Calibrate the soil sensor', task: 'Set the dry point and the wet point, then check a real bed. The garden page must show the right moisture (within 3 %).', start: 'Set the dry and wet points.',
          init(el, api) {
            const REAL_DRY = 52000, REAL_WET = 21000, BED = 41700; /* bed truth: (52000-41700)/(31000) = 33 % */
            el.innerHTML = '<p><b>Dry point (sensor in dry soil)</b></p><input type="range" id="dry" min="10000" max="65000" step="500" value="30000" aria-label="dry point"><p><b>Wet point (sensor in a cup of water)</b></p><input type="range" id="wet" min="10000" max="65000" step="500" value="60000" aria-label="wet point"><div id="w"></div><div class="readout"><div><small>dry</small><b id="d">-</b></div><div><small>wet</small><b id="wt">-</b></div><div><small>Bed 3 shows</small><b id="pct">-</b></div></div>';
            const run = () => {
              const dry = +el.querySelector('#dry').value, wet = +el.querySelector('#wet').value;
              el.querySelector('#d').textContent = dry; el.querySelector('#wt').textContent = wet;
              const raw = (dry - BED) * 100 / (dry - wet), shown = dry === wet ? NaN : Math.max(0, Math.min(100, Math.round(raw)));
              el.querySelector('#pct').textContent = isNaN(shown) ? 'error' : shown + ' %';
              const truth = Math.round((REAL_DRY - BED) * 100 / (REAL_DRY - REAL_WET));
              el.querySelector('#w').innerHTML = box('<text x="20" y="34" font-size="13" font-weight="900">Bed 3: the sensor reads ' + BED + '</text><rect x="20" y="60" width="520" height="30" rx="6" fill="#eef2f7" stroke="' + K + '" stroke-width="2"/><rect x="20" y="60" width="' + (isNaN(shown) ? 0 : shown * 5.2) + '" height="30" rx="6" fill="' + C.g + '"/><line x1="' + (20 + truth * 5.2) + '" y1="52" x2="' + (20 + truth * 5.2) + '" y2="98" stroke="' + C.r + '" stroke-width="3"/><text x="' + (24 + truth * 5.2) + '" y="116" font-size="11" font-weight="900" fill="' + C.r + '">true: ' + truth + ' %</text>', 'Bed 3 moisture ' + (isNaN(shown) ? 'error' : shown + ' percent'), 130);
              api.hl([2, 3, 4]);
              if (dry === wet) api.say('Dry and wet are the same number, so the sum divides by zero. MicroPython would stop with ZeroDivisionError.');
              else if (dry < wet) api.say('Your dry point is lower than your wet point. A capacitive sensor reads HIGH when dry, so the percentages come out upside down.');
              else if (Math.abs(dry - REAL_DRY) <= 1500 && Math.abs(wet - REAL_WET) <= 1500 && Math.abs(shown - truth) <= 3) api.done('Bed 3 is ' + shown + ' % wet. Two measured points turn any raw number into a percentage your client understands.');
              else api.say('Bed 3 shows ' + shown + ' %. Measure the real points: dry soil reads about 52000, water about 21000.');
            };
            el.querySelectorAll('input').forEach((i) => i.oninput = run); run();
          } },
        code: ['soil = ADC(26)', 'DRY, WET = 52000, 21000          # measured, not guessed', 'raw = soil.read_u16()            # 0 to 65535', 'pct = (DRY - raw) * 100 // (DRY - WET)', 'pct = max(0, min(100, pct))      # keep it 0 to 100'],
        saboteur: { level: 'green', incident: 'The garden page said every bed was 0 % wet, even straight after the hose had been on.', should: 'Show 80 to 100 % after watering.', now: 'Always 0 %.',
          steps: { look: ['Read the two calibration lines.', 'DRY = 21000 and WET = 52000.'], measure: ['Put the sensor in a cup of water and read it.', 'read_u16() gives about 21500: the sensor is fine.'], print: ['print(raw, pct) after watering.', 'raw is 22000, pct before clamping is -97, so max() makes it 0.'], change: ['Swap the two numbers back: DRY = 52000, WET = 21000.', 'Watered beds show 97 %.'] },
          options: ['The soil sensor is broken', 'Someone swapped the dry and wet calibration numbers, so wet soil gives a negative percentage that is clamped to 0', 'The ADC only works at night'], answer: 1, how: '<b>Case closed.</b> A capacitive sensor reads HIGH when dry. Swap the points and every answer turns upside down, then max() hides it as 0.' },
        lock: { type: 'fill', title: 'Code lock 2: soil percentage', task: 'Fill the gaps.', lines: ['raw = soil.___()', 'pct = (DRY - raw) * 100 // (DRY - ___)'], slots: [{ options: ['read_u16', 'read', 'value'], answer: 'read_u16' }, { options: ['WET', 'raw', '65535'], answer: 'WET' }], why: 'read_u16() gives 0 to 65535, and the span is DRY minus WET.', hint: 'What is the method name in the code panel? What is the difference between the two calibration points?' },
        log: 'CHAPTER 2: HOW THIRSTY IS THE BED?\nread_u16(): 0 to 65535 for 0 to 3.3 V.\nCapacitive sensor: dry about 52000, wet about 21000 (mine: ____ and ____).\npct = (DRY - raw) * 100 // (DRY - WET), clamped 0 to 100.\nSaboteur case: dry and wet swapped.\nOne thing I would change: ____',
        remix: 'Take five readings 50 ms apart and use the middle one (the median), so a single bad reading cannot fool the garden page.' },
      /* ---------------- 3 ---------------- */
      { id: 'c3', title: 'Open the glasshouse vent', level: 'amber', badge: 'Vent master', badgeColour: C.y,
        story: [['rewi', 'The glasshouse hit 41 °C last Saturday. The tomatoes wilted.'], ['ella', 'A servo can push the vent open. It wants a pulse every 20 ms: 1 ms is closed, 2 ms is wide open.']],
        predict: { q: 'A servo needs a pulse every 20 ms. What PWM frequency is that?', options: ['20 Hz', '50 Hz', '1000 Hz'], answer: 1, explain: '1 second / 20 ms = 50 pulses a second, so 50 Hz.' },
        sim: { title: 'Drive the vent servo', task: 'Choose the frequency, the pulse width and the servo power. Open the vent half way (90 °) without the Pico restarting.', start: 'Choose the settings.',
          init(el, api) {
            el.innerHTML = '<p><b>PWM frequency</b></p><div class="row" role="group" aria-label="frequency"><button class="btn" data-f="50">50 Hz</button><button class="btn" data-f="1000">1000 Hz</button></div><p><b>Pulse width</b></p><div class="row" role="group" aria-label="pulse"><button class="btn" data-ms="1">1.0 ms</button><button class="btn" data-ms="1.5">1.5 ms</button><button class="btn" data-ms="2">2.0 ms</button></div><p><b>Servo power from</b></p><div class="row" role="group" aria-label="power"><button class="btn" data-pw="3v3">Pico 3V3 pin</button><button class="btn" data-pw="aa">4 x AA pack, GND shared</button></div><div id="w"></div><div class="readout"><div><small>duty_u16</small><b id="duty">-</b></div><div><small>vent</small><b id="ang">-</b></div><div><small>Pico</small><b id="pico">-</b></div></div>';
            let f = 0, ms = 0, pw = '';
            const run = () => {
              const duty = f && ms ? Math.round(65535 * ms * f / 1000) : null;
              el.querySelector('#duty').textContent = duty == null ? '-' : duty;
              const ang = f === 50 && ms ? Math.round((ms - 1) * 180) : null;
              el.querySelector('#ang').textContent = f === 1000 ? 'jitters' : ang == null ? '-' : ang + ' °';
              const brown = pw === '3v3' && f && ms;
              el.querySelector('#pico').textContent = brown ? 'restarts' : pw ? 'fine' : '-';
              const a = ang == null ? 0 : ang;
              el.querySelector('#w').innerHTML = box('<path d="M200 190 V80 L280 40 L360 80 V190Z" fill="#e8f6f3" stroke="' + K + '" stroke-width="3"/><g transform="rotate(' + (-a / 3) + ' 300 70)"><rect x="300" y="62" width="60" height="14" fill="' + C.y + '" stroke="' + K + '" stroke-width="3"/></g><text x="20" y="40" font-size="13" font-weight="900">' + (f ? f + ' Hz' : '?') + ', ' + (ms ? ms + ' ms' : '?') + '</text>', 'Glasshouse vent ' + (ang == null ? 'unknown' : ang + ' degrees'));
              api.hl(f === 50 ? [2, 3] : [2]);
              if (f === 1000) api.say('At 1000 Hz each pulse arrives every 1 ms. The servo cannot read that: it jitters and gets hot.');
              else if (brown) api.say('The servo pulls up to about 500 mA when it moves. The 3V3 pin cannot supply that, so the voltage dips and the Pico restarts.');
              else if (f === 50 && ms === 1.5 && pw === 'aa') api.done('50 Hz, 1.5 ms pulse (duty_u16 ' + duty + '), servo on its own 4 x AA supply with GND shared. The vent opens half way and the Pico keeps running.');
              else if (f === 50 && ms && pw === 'aa') api.say('The vent is at ' + ang + ' °. Half way is 90 °.');
            };
            pick(el, '[data-f]', (b) => { f = +b.dataset.f; run(); });
            pick(el, '[data-ms]', (b) => { ms = +b.dataset.ms; run(); });
            pick(el, '[data-pw]', (b) => { pw = b.dataset.pw; run(); });
            run();
          } },
        code: ['from machine import Pin, PWM', 'vent = PWM(Pin(16))', 'vent.freq(50)                    # one pulse every 20 ms', 'vent.duty_u16(' + DUTY(1.5) + ')             # 1.5 ms: half open', '# servo + to the AA pack, servo GND to Pico GND'],
        saboteur: { level: 'amber', incident: 'Every time the vent moves, the garden page goes blank for a minute.', should: 'Stay up while the vent moves.', now: 'The Pico restarts.',
          steps: { look: ['Follow the servo red wire.', 'It goes to the Pico 3V3 pin, not the AA pack.'], measure: ['Meter 3V3 to GND while the servo moves.', 'It dips to about 2.6 V for a moment.'], print: ['Print machine.reset_cause() at start-up.', 'It shows a power-on reset each time the vent moved.'], change: ['Move servo + to the 4 x AA pack, keep GND shared.', 'The vent moves and the page stays up.'] },
          options: ['The PWM frequency is wrong', 'The servo is powered from the Pico 3V3 pin, which cannot give the current it needs, so the Pico browns out and restarts', 'Wi-Fi and PWM cannot run together'], answer: 1, how: '<b>Case closed.</b> Motors and servos get their own supply. Share GND so the signal still has a reference.' },
        lock: { type: 'order', title: 'Code lock 3: open the vent', task: 'Put the code in order.', lines: ['from machine import Pin, PWM', 'vent = PWM(Pin(16))', 'vent.freq(50)', 'vent.duty_u16(' + DUTY(1.5) + ')'], shuffle: [2, 0, 3, 1], why: 'Import, make the PWM object, set 50 Hz, then the 1.5 ms pulse.', hint: 'Import first, make the PWM object, set its frequency, then the pulse width.' },
        log: 'CHAPTER 3: OPEN THE GLASSHOUSE VENT\nServo: 50 Hz (20 ms). 1 ms closed, 1.5 ms half, 2 ms open.\nduty_u16 = 65535 x ms / 20: 1 ms = ' + DUTY(1) + ', 1.5 ms = ' + DUTY(1.5) + ', 2 ms = ' + DUTY(2) + '.\nServo power from its own pack, GND shared.\nSaboteur case: servo on the 3V3 pin, brown-out restarts.\nOne thing I would change: ____',
        remix: 'Open the vent a little at 28 °C and all the way at 32 °C, and only close it when it drops below 26 °C (so it does not flap at 28).' },
      /* ---------------- 4 ---------------- */
      { id: 'c4', title: 'Never freeze the garden', level: 'amber', badge: 'Time keeper', badgeColour: C.s,
        story: [['ella', 'The pump runs for 10 s every 10 minutes. I used time.sleep(600). Now the water-now button does nothing.'], ['dev', 'While sleep() waits, nothing else can happen. Check the clock instead, and loop fast.']],
        predict: { q: 'The loop is: water, then time.sleep(600). You press the button 2 s later. When does the Pico notice?', options: ['At once', 'About 10 minutes later', 'Never'], answer: 1, explain: 'sleep(600) blocks for 600 s. The button is only checked after it ends.' },
        sim: { title: 'Fix the watering loop', task: 'Pick a loop style and the way it compares times. The button must answer within a second, and the pump must still run every 10 minutes after the clock wraps.', start: 'Pick a loop style.',
          init(el, api) {
            el.innerHTML = '<p><b>Loop style</b></p><div class="row" role="group" aria-label="loop"><button class="btn" data-l="sleep">water, then sleep(600)</button><button class="btn" data-l="ticks">check the clock every 50 ms</button></div><p><b>Compare times with</b></p><div class="row" role="group" aria-label="compare"><button class="btn" data-c="minus">now - last &gt;= 600000</button><button class="btn" data-c="diff">ticks_diff(now, last) &gt;= 600000</button></div><div id="w"></div><div class="readout"><div><small>button answers in</small><b id="resp">-</b></div><div><small>pump works for</small><b id="life">-</b></div></div>';
            let l = '', c = '';
            const run = () => {
              el.querySelector('#resp').textContent = !l ? '-' : l === 'sleep' ? 'up to 600 s' : '0.05 s';
              const life = l === 'ticks' ? (c === 'diff' ? 'always' : c === 'minus' ? 'about ' + Math.round(TICKS_DAYS) + ' days' : '-') : l === 'sleep' ? 'always' : '-';
              el.querySelector('#life').textContent = life;
              el.querySelector('#w').innerHTML = box('<text x="20" y="40" font-size="13" font-weight="900">time.ticks_ms() counts up to 2^30 ms, then starts again at 0.</text><text x="20" y="70" font-size="13" font-weight="900">2^30 ms = ' + TICKS_DAYS.toFixed(1) + ' days.</text><rect x="20" y="100" width="520" height="24" rx="6" fill="#eef2f7" stroke="' + K + '" stroke-width="2"/><rect x="20" y="100" width="' + (c === 'diff' || l === 'sleep' ? 520 : c === 'minus' ? 300 : 0) + '" height="24" rx="6" fill="' + (c === 'minus' ? C.r : C.g) + '"/>', 'Clock wrap and pump life', 150);
              api.hl(l === 'ticks' ? (c === 'diff' ? [0, 1, 2, 3, 4] : [0, 1, 2]) : []);
              if (l === 'sleep') api.say('The pump runs, but the button waits up to 10 minutes. Nothing else can happen during sleep(600).');
              else if (l === 'ticks' && c === 'minus') api.say('The button answers at once. But after about ' + Math.round(TICKS_DAYS) + ' days the clock wraps to 0, now - last goes negative, and the pump never runs again.');
              else if (l === 'ticks' && c === 'diff') api.done('The loop checks the clock every 50 ms, so the button answers at once, and ticks_diff() handles the wrap, so the pump keeps running for the whole term.');
            };
            pick(el, '[data-l]', (b) => { l = b.dataset.l; run(); });
            pick(el, '[data-c]', (b) => { c = b.dataset.c; run(); });
            run();
          } },
        code: ['last = time.ticks_ms()', 'while True:', '    now = time.ticks_ms()', '    if time.ticks_diff(now, last) >= 600000:   # 10 min', '        water(10); last = now', '    if button.value() == 0: water(10)', '    time.sleep_ms(50)'],
        saboteur: { level: 'amber', incident: 'After working perfectly for nearly two weeks, the pump stopped. Nothing was changed. A restart fixed it.', should: 'Water every 10 minutes, forever.', now: 'Stopped on day 12.',
          steps: { look: ['Read the timing line.', 'It says: if now - last >= 600000.'], measure: ['Count the days since the last restart.', 'Twelve and a bit days: about 2^30 ms.'], print: ['print(time.ticks_ms()) on day 12.', 'It dropped from a huge number back to a small one.'], change: ['Use time.ticks_diff(now, last) >= 600000.', 'The pump keeps going after the wrap.'] },
          options: ['The pump wore out on day 12', 'ticks_ms() wraps back to 0 after about 12 days, and plain subtraction goes negative; ticks_diff() handles the wrap', 'MicroPython runs out of memory after 12 days'], answer: 1, how: '<b>Case closed.</b> Never subtract ticks yourself. ticks_diff() always gives the right gap, even across the wrap.' },
        lock: { type: 'fill', title: 'Code lock 4: the safe clock', task: 'Fill the gaps.', lines: ['if time.___(now, last) >= 600000:', '    water(10); last = ___'], slots: [{ options: ['ticks_diff', 'ticks_add', 'sleep'], answer: 'ticks_diff' }, { options: ['now', '0', 'last'], answer: 'now' }], why: 'ticks_diff handles the wrap, and last must move forward to now.', hint: 'Which function gives the gap between two ticks? What should last become after watering?' },
        log: 'CHAPTER 4: NEVER FREEZE THE GARDEN\nsleep() blocks: nothing else runs.\nCheck the clock every 50 ms with time.ticks_ms().\nticks_ms wraps after 2^30 ms (about ' + Math.round(TICKS_DAYS) + ' days). Always ticks_diff(now, last).\nSaboteur case: plain subtraction, pump stopped on day 12.\nOne thing I would change: ____',
        remix: 'Add a second timer for the glasshouse temperature (every 30 s) in the same loop, without any sleep() longer than 50 ms.' },
      /* ---------------- 5 ---------------- */
      { id: 'c5', title: 'The garden page', level: 'amber', badge: 'Web gardener', badgeColour: C.g,
        story: [['rewi', 'I want to look at my phone on Sunday and see the beds are fine.'], ['dev', 'The Pico 2 W has Wi-Fi. It joins the school network and serves a tiny web page. But Wi-Fi drops. The watering must never wait for Wi-Fi.']],
        predict: { q: 'You call wlan.connect() and print wlan.ifconfig() on the very next line. What IP address do you see?', options: ['The real address at once', '0.0.0.0, because joining takes a few seconds', 'An error'], answer: 1, explain: 'connect() starts joining and returns at once. Wait until isconnected() is True before you read the address.' },
        sim: { title: 'Join Wi-Fi the safe way', task: 'Choose how the Pico waits for Wi-Fi and what the garden does when Wi-Fi drops. The page must show a real address, and watering must go on with no Wi-Fi.', start: 'Choose how to wait.',
          init(el, api) {
            el.innerHTML = '<p><b>After wlan.connect()</b></p><div class="row" role="group" aria-label="wait"><button class="btn" data-w="none">print the IP at once</button><button class="btn" data-w="forever">wait until connected, forever</button><button class="btn" data-w="timeout">wait up to 10 s, then carry on</button></div><p><b>When Wi-Fi drops</b></p><div class="row" role="group" aria-label="drop"><button class="btn" data-d="stop">stop and reconnect first</button><button class="btn" data-d="retry">keep watering, retry every 60 s</button></div><div id="w"></div><div class="readout"><div><small>IP shown</small><b id="ip">-</b></div><div><small>watering with no Wi-Fi</small><b id="wat">-</b></div></div>';
            let w = '', d = '';
            const run = () => {
              el.querySelector('#ip').textContent = !w ? '-' : w === 'none' ? '0.0.0.0' : '10.20.4.37';
              el.querySelector('#wat').textContent = !w || !d ? '-' : (w === 'forever' || d === 'stop') ? 'stops' : 'keeps going';
              el.querySelector('#w').innerHTML = box('<rect x="20" y="30" width="160" height="80" rx="10" fill="' + C.s + '"/><text x="100" y="76" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">Pico 2 W</text><path d="M200 70 H330" stroke="' + (w === 'none' ? C.r : C.g) + '" stroke-width="4" stroke-dasharray="' + (d === 'retry' ? '8 6' : '0') + '"/><rect x="340" y="30" width="200" height="80" rx="10" fill="#fff" stroke="' + K + '" stroke-width="3"/><text x="440" y="66" text-anchor="middle" font-size="12" font-weight="900">Garden page</text><text x="440" y="88" text-anchor="middle" font-size="12" font-weight="900">Bed 1: 62 %  Bed 2: 48 %</text>', 'Pico to garden page', 140);
              api.hl(w === 'timeout' ? [0, 1, 2, 3, 4, 5] : w ? [0, 1, 2] : []);
              if (w === 'none') api.say('connect() only starts the join. The address is 0.0.0.0 until it finishes.');
              else if (w === 'forever') api.say('If the router is down at start-up, the Pico waits forever and the beds are never watered.');
              else if (w === 'timeout' && d === 'stop') api.say('The page works, but when Wi-Fi drops the watering stops too. The plants do not care about Wi-Fi.');
              else if (w === 'timeout' && d === 'retry') api.done('Wait up to 10 s for Wi-Fi, then carry on; retry every 60 s if it drops. The page shows a real address, and the watering never waits for the network.');
            };
            pick(el, '[data-w]', (b) => { w = b.dataset.w; run(); });
            pick(el, '[data-d]', (b) => { d = b.dataset.d; run(); });
            run();
          } },
        code: ['import network, time', 'from secrets import SSID, PASSWORD   # never share secrets.py', 'wlan = network.WLAN(network.STA_IF); wlan.active(True)', 'wlan.connect(SSID, PASSWORD)', 'for _ in range(20):                  # up to 10 s', '    if wlan.isconnected(): break', '    time.sleep_ms(500)', 'print(wlan.ifconfig()[0] if wlan.isconnected() else "offline, watering anyway")'],
        saboteur: { level: 'amber', incident: 'The garden page address printed at start-up is 0.0.0.0, so nobody can open it. Ten seconds later Wi-Fi shows as connected.', should: 'Print the real address.', now: '0.0.0.0 every time.',
          steps: { look: ['Read the lines after wlan.connect().', 'The very next line prints wlan.ifconfig().'], measure: ['Time how long the join takes with a stopwatch.', 'About 3 to 5 s.'], print: ['print(wlan.isconnected()) straight after connect().', 'False.'], change: ['Wait until wlan.isconnected() (up to 10 s), then print the address.', 'It prints 10.20.4.37.'] },
          options: ['The router gave out a broken address', 'The address was printed before the join finished; connect() returns at once and joining takes a few seconds', 'secrets.py has the wrong password'], answer: 1, how: '<b>Case closed.</b> connect() starts the join and returns at once. Wait for isconnected(), with a time limit, before you trust the address.' },
        lock: { type: 'order', title: 'Code lock 5: join Wi-Fi', task: 'Put the code in order.', lines: ['wlan = network.WLAN(network.STA_IF)', 'wlan.active(True)', 'wlan.connect(SSID, PASSWORD)', 'for _ in range(20):   # wait up to 10 s for isconnected()', 'print(wlan.ifconfig()[0])'], shuffle: [3, 1, 4, 0, 2], why: 'Make the interface, switch it on, start the join, wait with a limit, then print the address.', hint: 'Make the interface, switch it on, start the join, wait for it, then print.' },
        log: 'CHAPTER 5: THE GARDEN PAGE\nnetwork.WLAN(STA_IF), active(True), connect(), then wait for isconnected() with a time limit.\nPasswords in secrets.py, never shared.\nWatering never waits for Wi-Fi; retry every 60 s.\nSaboteur case: address printed before the join finished.\nOne thing I would change: ____',
        remix: 'Add the glasshouse temperature and the vent angle to the garden page, and a line that says when the last reading was taken.' },
      /* ---------------- 6 ---------------- */
      { id: 'c6', title: 'A term of garden data (boss)', level: 'red', badge: 'Māra guardian', badgeColour: C.r,
        story: [['rewi', 'At the end of term I want to show the board how much water we saved. That means data for the whole term.'], ['dev', 'Log one line to a CSV file on the Pico. About 32 bytes a line, and about 2 MB free. How often can we log and still last 70 days?']],
        predict: { q: 'One 32-byte line every 10 seconds. About how long until 2 MB is full?', options: ['About 7 days', 'About 70 days', 'About 2 years'], answer: 0, explain: '8640 lines a day x 32 bytes is about 276 KB a day, so 2 MB lasts about 7 days.' },
        sim: { title: 'Make the log last the term', task: 'Choose how often to log and how the file is written. The log must last at least 70 days with a reading at least every 15 minutes, and survive a power cut.', start: 'Choose the settings.',
          init(el, api) {
            el.innerHTML = '<p><b>Log every</b></p><div class="row" role="group" aria-label="interval"><button class="btn" data-i="10">10 s</button><button class="btn" data-i="60">1 min</button><button class="btn" data-i="600">10 min</button><button class="btn" data-i="3600">1 hour</button></div><p><b>How each line is written</b></p><div class="row" role="group" aria-label="write"><button class="btn" data-m="open">open once at start, never close</button><button class="btn" data-m="with">with open(..., "a") each time</button></div><div id="w"></div><div class="readout"><div><small>per day</small><b id="kb">-</b></div><div><small>file full in</small><b id="days">-</b></div><div><small>after a power cut</small><b id="cut">-</b></div></div>';
            let iv = 0, m = '';
            const LINE = 32, FREE = 2 * 1024 * 1024;
            const run = () => {
              const perDay = iv ? 86400 / iv * LINE : 0, days = iv ? Math.floor(FREE / perDay) : 0;
              el.querySelector('#kb').textContent = iv ? (perDay / 1024).toFixed(1) + ' KB' : '-';
              el.querySelector('#days').textContent = iv ? days + (days === 1 ? ' day' : ' days') : '-';
              el.querySelector('#cut').textContent = !m ? '-' : m === 'with' ? 'all lines kept' : 'recent lines lost';
              el.querySelector('#w').innerHTML = box('<text x="20" y="34" font-size="13" font-weight="900">2 MB of free flash against a 70 day term</text><rect x="20" y="50" width="520" height="30" rx="6" fill="#eef2f7" stroke="' + K + '" stroke-width="2"/><rect x="20" y="50" width="' + Math.min(520, days / 100 * 520) + '" height="30" rx="6" fill="' + (days >= 70 ? C.g : C.r) + '"/><line x1="' + (20 + 70 / 100 * 520) + '" y1="44" x2="' + (20 + 70 / 100 * 520) + '" y2="88" stroke="' + K + '" stroke-width="3"/><text x="' + (24 + 70 / 100 * 520) + '" y="104" font-size="11" font-weight="900">70 days</text>', 'Log life ' + days + ' days', 120);
              api.hl(m === 'with' ? [0, 1, 2, 3] : [4]);
              if (iv && iv > 900) api.say('That lasts, but Matua Rewi wants a reading at least every 15 minutes.');
              else if (iv && days < 70) api.say(days + ' days. The file fills up before the end of term.');
              else if (iv && m === 'open') api.say('It fits, but a file that is never closed keeps its last lines in memory. A power cut loses them.');
              else if (iv && m === 'with') api.done('A line every ' + (iv / 60) + ' minutes, about ' + (perDay / 1024).toFixed(1) + ' KB a day, so 2 MB lasts ' + days + ' days. with open(..., "a") closes the file after every line, so a power cut loses nothing.');
            };
            pick(el, '[data-i]', (b) => { iv = +b.dataset.i; run(); });
            pick(el, '[data-m]', (b) => { m = b.dataset.m; run(); });
            run();
          } },
        code: ['def log(t, bed1, bed2, vent):', '    line = "%d,%d,%d,%d\\n" % (t, bed1, bed2, vent)', '    with open("garden.csv", "a") as f:   # closed after every line', '        f.write(line)', '# never: f = open("garden.csv", "a") once and keep it open'],
        saboteur: { level: 'red', incident: 'After the storm cut the power on Thursday night, garden.csv ended on Tuesday. Two days of data had vanished.', should: 'Every line up to the power cut.', now: 'The last two days are missing.',
          steps: { look: ['Read the logging code.', 'f = open("garden.csv", "a") at the top, f.write() in the loop, and no close.'], measure: ['Check os.statvfs("/") for free space.', 'Plenty of space left.'], print: ['print(len(open("garden.csv").read())) before and after a write.', 'The file does not grow after each write: lines wait in memory.'], change: ['Use with open("garden.csv", "a") as f: for every line.', 'After a test power cut, every line is there.'] },
          options: ['The flash chip is full', 'The file was opened once and never closed, so recent lines sat in memory and were lost when the power cut', 'The storm wiped the Pico'], answer: 1, how: '<b>Case closed.</b> Writes wait in memory until the file is closed or flushed. "with open" closes it after every line.' },
        lock: { type: 'order', title: 'Code lock 6: a safe log line', task: 'Put the code in order.', lines: ['def log(t, bed1, bed2, vent):', 'line = "%d,%d,%d,%d\\n" % (t, bed1, bed2, vent)', 'with open("garden.csv", "a") as f:', 'f.write(line)'], shuffle: [2, 3, 0, 1], why: 'Define the function, build the line, open with "with" so it closes, then write.', hint: 'Define the function, build the line, open the file, then write.' },
        log: 'CHAPTER 6: A TERM OF GARDEN DATA\nOne 32-byte line on 2 MB: every 10 s about 7 days, every 1 min about 45 days, every 10 min about 455 days. Every 10 min passes (70+ days, a reading at least every 15 min).\nwith open("garden.csv", "a") closes after every line: power cuts lose nothing.\nSaboteur case: file never closed, two days lost.\nOne thing I would change: ____',
        remix: 'Start a new file each week (garden-week01.csv and so on) so one damaged file never loses the whole term.' },
    ],
  };
})();
