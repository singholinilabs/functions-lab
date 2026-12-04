/*META{"folder":"y10t4-rangers-own-design/","title":"Kaitiaki Rangers 2: Year 10 Term 4","description":"Year 10 ESP32 story lab: Kaitiaki Rangers 2, your own design. A whole-term design project with six ranger school clinics: the sensor catalogue, the debugging method, power and batteries, enclosures, presenting data honestly and a sprint plan to expo day.","theme":{"bg":"#FFF8E6","panel":"#ffffff","ink":"#12261c","muted":"#2f4a3c","brand":"#FFD166","brandInk":"#12261c","a1":"#2D6A4F","a2":"#FB8500","a3":"#023E8A","line":"#efe2bf","bar":"#95D5B2","simBg":"#f3faf5","link":"#023E8A","focus":"#2D6A4F","bubble":"#ffffff"}}META*/
(function () {
  const K = '#12261c';
  const C = { f: '#2D6A4F', n: '#95D5B2', o: '#023E8A', b: '#FB8500', s: '#FFD166' };
  const face = (skin, hair, top, letter) => '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="' + top + '" stroke="' + K + '" stroke-width="3"/><circle cx="32" cy="30" r="16" fill="' + skin + '" stroke="' + K + '" stroke-width="2"/><path d="M16 26 Q32 6 48 26 Q40 16 32 18 Q24 16 16 26Z" fill="' + hair + '" stroke="' + K + '" stroke-width="2"/><circle cx="26" cy="31" r="2.5" fill="#111"/><circle cx="38" cy="31" r="2.5" fill="#111"/><path d="M26 38 Q32 43 38 38" stroke="#111" stroke-width="2.5" fill="none"/><text x="32" y="60" text-anchor="middle" font-size="9" font-weight="900" fill="' + K + '">' + letter + '</text></svg>';
  /* Pipi the kororā (little penguin): the rangers' mascot. */
  const pipiBody = '<g><ellipse cx="0" cy="8" rx="24" ry="32" fill="#3d5a80" stroke="' + K + '" stroke-width="4"/><ellipse cx="0" cy="16" rx="15" ry="22" fill="#fff" stroke="' + K + '" stroke-width="2"/><circle cx="-8" cy="-10" r="4" fill="#fff"/><circle cx="8" cy="-10" r="4" fill="#fff"/><circle cx="-8" cy="-10" r="2" fill="#111"/><circle cx="8" cy="-10" r="2" fill="#111"/><path d="M-6 -2 L6 -2 L0 6Z" fill="' + C.b + '" stroke="' + K + '" stroke-width="2"/><path d="M-12 40 L-4 40 M4 40 L12 40" stroke="' + C.b + '" stroke-width="5" stroke-linecap="round"/></g>';
  const pipi = '<svg viewBox="-64 -64 128 128" aria-hidden="true"><circle r="60" fill="' + C.n + '" stroke="' + K + '" stroke-width="4"/><g transform="translate(0,-2) scale(1.1)">' + pipiBody + '</g></svg>';
  const ira = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="' + C.o + '" stroke="' + K + '" stroke-width="3"/><text x="32" y="24" text-anchor="middle" font-size="16" font-weight="900" fill="#fff">-</text><circle cx="24" cy="34" r="4" fill="#fff"/><circle cx="40" cy="34" r="4" fill="#fff"/><circle cx="25" cy="35" r="2" fill="#111"/><circle cx="41" cy="35" r="2" fill="#111"/><path d="M24 44 Q32 50 40 44" stroke="#fff" stroke-width="3" fill="none"/></svg>';
  const people = {
    moana: { name: 'Whaea Moana, the client', svg: face('#8d5524', '#3b2416', C.f, 'M') },
    tama: { name: 'Tama, Year 10 ranger', svg: face('#a0663f', '#111', C.o, 'T') },
    priya: { name: 'Priya, field tech ranger', svg: face('#b07b4f', '#111', C.b, 'P') },
    hemi: { name: 'Hemi, kayak guide', svg: face('#7a4a2a', '#2b1a10', C.s, 'H') },
    pipi: { name: 'Pipi the kororā', svg: pipi },
    ira: { name: 'Ira the electron', svg: ira },
  };
  const pick = (el, sel, fn) => el.querySelectorAll(sel).forEach((b) => b.onclick = () => { el.querySelectorAll(sel).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); fn(b); });
  const panel = (body) => '<svg viewBox="0 0 240 140" role="img" aria-hidden="true">' + body + '</svg>';
  const iraAt = (x, y) => '<g transform="translate(' + (x - 16) + ',' + (y - 16) + ') scale(.5)">' + ira.replace('<svg viewBox="0 0 64 64" aria-hidden="true">', '').replace('</svg>', '') + '</g>';
  const box = (body, label, h) => '<svg viewBox="0 0 560 ' + (h || 220) + '" role="img" aria-label="' + label + '"><rect width="560" height="' + (h || 220) + '" rx="14" fill="#fff" stroke="' + K + '" stroke-width="2"/>' + body + '</svg>';
  const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

  /* ---- numbers shared by the sims (and checked by the tests) ---- */
  const JOBS = [['Is the bird hide door open?', 'tilt'], ['How hot is the wētā hotel?', 'tmp'], ['Is it too windy on the ridge?', 'motor'], ['How bright is the moon tonight?', 'ldr']];
  const SENS = [['ldr', 'LDR'], ['tmp', 'TMP36'], ['tilt', 'Tilt switch'], ['motor', 'DC motor (wind cups)']];
  /* field station from Term 3: 0.3275 mA average (10-minute wakes, Wi-Fi hourly) */
  const AVG = 0.3275;
  const packDays = (mAhUsable) => Math.floor(mAhUsable / AVG / 24);
  const CATCH = [['Jan', 42], ['Feb', 45], ['Mar', 47]];
  const FEAT = [['read', 'Sensor reading', 4, true], ['log', 'CSV logging with time', 4, true], ['sleep', 'Battery and deep sleep', 6, true], ['box', 'Sealed enclosure', 5, true], ['lcd', 'LCD display', 4, false], ['dash', 'Phone dashboard', 8, false], ['solar', 'Solar charging', 10, false]];

  window.TERM = {
    id: 'y10t4', short: 'Rangers: own design', tag: 'Year 10 · Term 4 · your own design', title: 'Kaitiaki Rangers 2: your own design',
    footer: '© 2026 Parminder Singh. All rights reserved.',
    people, saboteurReporter: 'hemi',
    hook: 'Last term you built the rangers\' devices. This term <b>you</b> are the designer. Find a real stakeholder, a real problem in a real place, and build a field device for it from the first idea to expo day. The six chapters are ranger school clinics: short missions you do in the week your project needs them.',
    termNote: 'This term is one whole design project, from brief to expo. The six chapters are short skill clinics: do each one in the week your project needs it.',
    planNote: 'Each week has about three lessons. The whole term is your own design project; the clinics fit in the weeks shown. Friday of every build week is a stand-up: done, next, blocked.',
    projectWeeks: 'the whole term',
    weeks: [
      ['Brief', 'Meet your stakeholder (Whaea Moana\'s group or your own). Write the problem in one sentence. Kia tūpato safety quiz and kit check.', 'Brief'],
      ['Rangahau', 'Talk to two stakeholders, look at two existing solutions, list your constraints. Clinic 1: the sensor catalogue.', 'Rangahau'],
      ['Ideas', 'Three different ideas, a quick sketch each, then choose with a decision matrix. Clinic 2: the debugging method.', 'Ideas'],
      ['Hoahoa', 'System diagram, pin plan, parts list and power budget. Your teacher signs it off. Clinic 3: power and batteries.', 'Hoahoa'],
      ['Build sprint 1', 'Must-haves first: the sensor reading and the CSV log. Friday demo and stand-up.', 'Build'],
      ['Build sprint 2', 'Power and deep sleep. Clinic 4: enclosures (laser cutting and 3D printing safety). Scope down now if you are behind.', 'Build'],
      ['Build sprint 3', 'Enclosure and finishing. Clinic 6: sprint to expo day.', 'Build'],
      ['Whakamātau', 'Field test with permission for 24 hours or more. Fill the test table with real numbers.', 'Whakamātau'],
      ['Improve', 'Fix the biggest problem your test found and log each version. Clinic 5: presenting data.', 'Improve'],
      ['Expo', 'Present to your stakeholder: your data, your battery budget and what you would change next. Post-quiz, reflection and badges.', 'Share']],
    art: '<svg viewBox="0 0 400 300" role="img" aria-label="A ranger workbench at the edge of the bush: a sketchbook, an ESP32 board in a clear box and Pipi the little penguin"><rect width="400" height="300" rx="18" fill="#2D6A4F"/><path d="M0 120 Q80 60 160 110 Q240 50 320 100 Q360 80 400 95 V0 H0Z" fill="#95D5B2"/><rect x="20" y="170" width="360" height="110" rx="10" fill="#e9d8a6" stroke="' + K + '" stroke-width="3"/><rect x="50" y="140" width="120" height="90" rx="6" fill="#fff" stroke="' + K + '" stroke-width="3" transform="rotate(-6 110 185)"/><path d="M70 160 H150 M70 178 H140 M70 196 H150" stroke="' + C.o + '" stroke-width="4" transform="rotate(-6 110 185)"/><rect x="200" y="150" width="110" height="70" rx="8" fill="#dbeafe" fill-opacity=".7" stroke="' + K + '" stroke-width="3"/><rect x="225" y="170" width="60" height="30" rx="3" fill="' + C.o + '" stroke="' + K + '" stroke-width="2"/><g transform="translate(345,215) scale(.6)">' + pipiBody + '</g><circle cx="340" cy="50" r="22" fill="#FFD166" stroke="' + K + '" stroke-width="3"/></svg>',
    brief: [['moana', 'Kia ora, designers. Last term you built what we asked for. This term, go and find a problem we have not even noticed yet, and solve it.'], ['priya', 'Each chapter is a ranger school clinic. Do it in the week your project needs it, then use it straight away on your own device.'], ['tama', 'My tip: decide what your device MUST do in week 4, and protect your testing week. I learned that the hard way.']],
    safety: 'USB power banks and AA batteries only, never mains. No water pumps without your teacher. Kia tūpato at the laser cutter and 3D printer: trained users only, never cut PVC or vinyl, stay with the machine. Field tests only with permission, and never touch or disturb wildlife.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on <a href="teacher.html">teacher.html</a>.',
    project: { title: 'Your own field device, start to finish', who: 'moana', client: 'your own stakeholder: a kaitiaki group, a school garden team, a marae, a sports club or a local reserve', brief: 'Find a real problem in a real place with a real stakeholder. Design, build, test and improve an ESP32 field device that helps, and present it at the expo.', constraints: ['ESP32 on batteries; no mains', 'A power budget and a parts list your teacher signed off in week 4', 'Never touches or disturbs wildlife; field tests only with permission'], criteria: ['Your stakeholder says it solves their problem (ask them, quote them)', 'A 24-hour field test with numbers in your test table', 'Your battery budget matches what really happened within 20 %'], avoid: 'No mains, no water pumps without your teacher, no parts that are not on your budgeted list. Scope down early rather than skip testing.' },
    comics: [
      { id: 'brownout', back: 3, title: 'Ira and the brown-out', note: 'This comic shows conventional current, from + to -. A brown-out is when the supply voltage dips too low for a moment and the chip resets itself to stay safe.', panels: [
        [panel('<rect width="240" height="140" fill="#fff4cc"/>' + iraAt(50, 70) + '<text x="100" y="66" font-size="12" font-weight="900">rst:0xf</text><text x="100" y="88" font-size="12" font-weight="900">BROWNOUT</text>'), 'Ira: "Every time the field device sends its data, it restarts. The log says brownout. What is browning out?"'],
        [panel('<rect width="240" height="140" fill="#e8f5ec"/><path d="M20 30 H220 V110 H20Z" fill="none" stroke="' + K + '" stroke-width="4"/><text x="30" y="60" font-size="12" font-weight="900">4 x AA</text><text x="140" y="60" font-size="12" font-weight="900">ESP32</text><text x="70" y="100" font-size="11" font-weight="900">long thin wires</text>'), 'The circuit: four AA cells, long thin jumper wires, and the ESP32. Usually it sips well under a milliamp.'],
        [panel('<rect width="240" height="140" fill="#fde2e4"/><text x="10" y="40" font-size="12" font-weight="900">Wi-Fi sends: about 300 mA</text><text x="10" y="70" font-size="12" font-weight="900">for a fraction of a second</text>'), 'Then Wi-Fi transmits. Suddenly hundreds of us rush through at once: about 300 mA for short bursts.'],
        [panel('<rect width="240" height="140" fill="#e0f2fe"/><text x="10" y="40" font-size="12" font-weight="900">wires 0.5 Ω x 0.3 A = 0.15 V</text><text x="10" y="70" font-size="12" font-weight="900">flat cell: a whole volt more</text>'), 'Every wire and every cell has a little resistance. 0.3 A through 0.5 Ω of wire loses 0.15 V. A flat cell loses far more.'],
        [panel('<rect width="240" height="140" fill="#fff"/><path d="M20 40 H90 Q100 100 110 40 H220" fill="none" stroke="' + C.o + '" stroke-width="4"/><path d="M20 90 H220" stroke="#C1121F" stroke-width="2" stroke-dasharray="5 4"/><text x="130" y="110" font-size="11" font-weight="900">about 2.4 V reset line</text>'), 'If the 3.3 V supply dips below about 2.4 V, even for a moment, the brown-out detector resets the chip so it cannot do something silly.'],
        [panel('<rect width="240" height="140" fill="#e8f5ec"/><text x="10" y="40" font-size="12" font-weight="900">dip = I x t / C</text><text x="10" y="70" font-size="12" font-weight="900">0.3 A x 0.0001 s / 0.0001 F</text><text x="10" y="100" font-size="12" font-weight="900">= 0.3 V</text>'), 'A 100 µF capacitor close to the board is a small store of us. For a 0.1 ms spike of 0.3 A, it only dips 0.3 V. It covers short spikes, not a flat battery.'],
        [panel('<rect width="240" height="140" fill="#f1f5f9"/><text x="20" y="60" font-size="12" font-weight="800">I am not brown;</text><text x="20" y="84" font-size="12" font-weight="800">the name is from old light bulbs.</text>'), 'Where the story breaks: nothing turns brown. The name comes from old light bulbs that glowed dim and brownish when the voltage sagged.'],
      ], turn: { q: 'The device resets every time Wi-Fi sends. Which fix helps the SHORT spikes?', options: ['A 100 µF capacitor close to the board', 'A longer USB cable', 'More delay() in the code'], answer: 0, panel: 6, yes: 'Yes. A capacitor close to the board supplies short bursts of current, so the voltage dips less.' } },
    ],
    chapters: [
      /* ---------------- 1 ---------------- */
      { id: 'c1', title: 'Clinic 1: the sensor catalogue', level: 'green', badge: 'Sensor scout', badgeColour: C.f,
        story: [['tama', 'Week 2 and everyone wants a different sensor. Before you buy anything, check what the kit already has.'], ['priya', 'Two kinds: digital sensors say yes or no; analog ones give a number. Analog ones need an ADC1 pin when Wi-Fi is on.']],
        predict: { q: 'A tilt switch connected to the ESP32 gives...', options: ['A number from 0 to 4095', 'Just open or closed: a digital signal', 'A temperature'], answer: 1, explain: 'a tilt switch is a switch: closed or open, LOW or HIGH.' },
        sim: { title: 'Match the sensor to the job', task: 'Pick a kit sensor for each ranger question, then choose the pin for the analog ones. Get 4 of 4 right with a pin that works with Wi-Fi on.', start: 'Pick a sensor for each job.',
          init(el, api) {
            el.innerHTML = JOBS.map((j, k) => '<p><b>' + j[0] + '</b></p><div class="row" role="group" aria-label="' + j[0] + '">' + SENS.map((s) => '<button class="btn" data-j="' + k + '" data-s="' + s[0] + '">' + s[1] + '</button>').join('') + '</div>').join('') + '<p><b>Analog sensors go on GPIO ...</b></p><div class="row" role="group" aria-label="analog pin"><button class="btn" data-p="32">32</button><button class="btn" data-p="25">25</button><button class="btn" data-p="6">6</button></div><div class="readout"><div><small>Jobs matched</small><b id="ok">0 / 4</b></div><div><small>Analog pin</small><b id="pin">-</b></div></div>';
            const got = [null, null, null, null]; let pin = '';
            const run = () => {
              const n = got.filter((g, k) => g === JOBS[k][1]).length; el.querySelector('#ok').textContent = n + ' / 4'; el.querySelector('#pin').textContent = pin ? 'GPIO ' + pin : '-';
              api.hl(pin ? [1, 2] : [0, 1]);
              const wrong = got.findIndex((g, k) => g && g !== JOBS[k][1]);
              if (wrong >= 0) api.say('Look again at "' + JOBS[wrong][0] + '". ' + (JOBS[wrong][1] === 'tilt' ? 'A door is open or shut: that is a yes or no.' : JOBS[wrong][1] === 'tmp' ? 'Heat needs a temperature sensor.' : JOBS[wrong][1] === 'motor' ? 'Wind can spin the kit motor, and a spinning motor makes a small voltage.' : 'Light level is a job for a light sensor.'));
              else if (n < 4) api.say(n + ' of 4 matched so far.');
              else if (pin === '25') api.say('GPIO 25 is on ADC2. With Wi-Fi on, ADC2 is busy, so the LDR, TMP36 and wind readings would fail.');
              else if (pin === '6') api.say('GPIO 6 is wired to the flash chip inside the board. Using it crashes the ESP32.');
              else if (!pin) api.say('All 4 matched. Now choose the pin for the analog sensors.');
              else api.done('Tilt switch for the door (digital), TMP36 for heat, the motor for wind and the LDR for light, all analog ones on ADC1 (GPIO 32 to 39). That is your sensor catalogue.');
            };
            el.querySelectorAll('[data-j]').forEach((b) => b.onclick = () => { const k = +b.dataset.j; got[k] = b.dataset.s; el.querySelectorAll('[data-j="' + k + '"]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); run(); });
            pick(el, '[data-p]', (b) => { pin = b.dataset.p; run(); });
          } },
        code: ['// digital (tilt switch, button): any safe GPIO, INPUT_PULLUP', '// analog (LDR, TMP36, wind motor): ADC1 only, GPIO 32 to 39', 'int light = analogRead(32);', 'bool open = digitalRead(27) == LOW;'],
        saboteur: { level: 'green', incident: 'Hemi\'s moonlight meter reads 0 every night, even under a full moon.', should: 'Read the moonlight, about 300 to 900.', now: 'Always 0.',
          steps: { look: ['Follow the LDR wires on the long breadboard.', 'The LDR is on the right half; the 3.3 V rail stops in the middle.'], measure: ['Meter the + rail on the right half (predict first).', '0 V: the right half of the rail has no power.'], print: ['Serial.println(analogRead(32)) with a torch on the LDR.', 'Still 0.'], change: ['Add a jumper across the gap in the power rail.', 'The reading jumps up under the torch.'] },
          options: ['The LDR is broken', 'The long breadboard\'s power rail is split in the middle, and the right half was never joined', 'The moon is too dim for an LDR'], answer: 1, how: '<b>Case closed.</b> Many long breadboards have a gap in the middle of each rail. Bridge both rails before you build.' },
        lock: { type: 'fill', title: 'Code lock 1: the right pin', task: 'Fill the gaps.', lines: ['int light = analogRead(___);   // LDR with Wi-Fi on', 'pinMode(27, ___);   // tilt switch'], slots: [{ options: ['32', '25', '6'], answer: '32' }, { options: ['INPUT_PULLUP', 'OUTPUT', 'INPUT'], answer: 'INPUT_PULLUP' }], why: 'GPIO 32 is ADC1, and a switch to GND needs the pull-up.', hint: 'Which ADC still works with Wi-Fi? What stops a switch pin floating?' },
        log: 'CLINIC 1: THE SENSOR CATALOGUE\nDigital: tilt switch, button (INPUT_PULLUP). Analog: LDR, TMP36, wind motor on ADC1 (GPIO 32 to 39).\nNot GPIO 25 (ADC2, busy with Wi-Fi), never GPIO 6 to 11 (flash).\nSaboteur case: split power rail not bridged.\nThe sensor my project needs: ____',
        remix: 'Make a one-page sensor card for your own project: what it senses, digital or analog, pin, and how you will check its reading is true.' },
      /* ---------------- 2 ---------------- */
      { id: 'c2', title: 'Clinic 2: the debugging method', level: 'green', badge: 'Fault finder', badgeColour: C.o,
        story: [['priya', 'You have solved 12 Saboteur cases by now. This clinic turns them into a method you can use on your own project, with nobody planting the fault.'], ['tama', 'My rule: one change at a time. If you change three things and it works, you have learned nothing.']],
        predict: { q: 'Your device reads -50.0 °C. What do you do first?', options: ['Rewrite the code', 'Look, then measure, then print, then change one thing', 'Buy a new board'], answer: 1, explain: 'gather clues first, cheapest first, and change one thing at a time so you know what fixed it.' },
        sim: { title: 'Fix the nest-box logger', task: 'The logger reads -50.0 °C. Use the method: gather clues, then make one change. Fix it in a way that tells you what was wrong.', start: 'Choose a step.',
          init(el, api) {
            el.innerHTML = '<p><b>Gather clues</b></p><div class="row"><button class="btn" data-a="look">Look</button><button class="btn" data-a="measure">Measure</button><button class="btn" data-a="print">Print</button></div><p><b>Change</b></p><div class="row"><button class="btn" data-a="sensor">Swap the TMP36</button><button class="btn" data-a="all">Swap the sensor, the board and every wire</button><button class="btn" data-a="wire">Swap only the GPIO 32 jumper</button></div><div class="readout"><div><small>Reading</small><b id="temp">-50.0 °C</b></div><div><small>Clues</small><b id="clues">0 / 3</b></div></div><ol id="steps" style="margin:8px 0"></ol>';
            const clue = { look: 'Look: the wiring matches the diagram.', measure: 'Measure: 0.72 V at the TMP36 middle leg, but 0 V at GPIO 32.', print: 'Print: mv=0, so c=-50.0.' };
            const seen = new Set();
            const add = (t) => { const li = document.createElement('li'); li.textContent = t; el.querySelector('#steps').appendChild(li); };
            el.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
              const a = b.dataset.a;
              if (clue[a]) { if (!seen.has(a)) { seen.add(a); add(clue[a]); } el.querySelector('#clues').textContent = seen.size + ' / 3'; api.hl(a === 'print' ? [0, 1] : [0]); api.say(seen.size < 3 ? 'Good clue. Keep gathering.' : 'Three clues: the sensor is fine (0.72 V) but the pin sees 0 V. Something between them is broken.'); return; }
              if (a === 'sensor') { add('Change: swapped the TMP36. Still -50.0 °C.'); api.say('The sensor was fine all along: the meter showed 0.72 V on its leg. One change, no fix, but now you know it is not the sensor.'); return; }
              if (a === 'all') { el.querySelector('#temp').textContent = '22.4 °C'; add('Change: swapped everything. 22.4 °C.'); api.hl([2, 3]); api.say('It works, but you changed everything at once, so you cannot say what was wrong, and it may happen again. Try one change.'); return; }
              add('Change: swapped only the GPIO 32 jumper. 22.4 °C.'); el.querySelector('#temp').textContent = '22.4 °C'; api.hl([2, 3]);
              if (seen.size < 3) api.say('Fixed, but by luck: you had not gathered all your clues yet. Next time, look, measure and print first.');
              else api.done('Clues first, then one change. 0.72 V at the sensor and 0 V at the pin pointed straight at the jumper: it had a broken wire inside its plastic. Now you know what failed.');
            });
          } },
        code: ['int mv = analogReadMilliVolts(32);', 'Serial.printf("mv=%d\\n", mv);   // Print: see what the ESP32 sees', 'float c = (mv - 500) / 10.0;   // 0 mV gives -50.0', 'Serial.printf("c=%.1f\\n", c);'],
        saboteur: { level: 'green', incident: 'Tama\'s Serial Monitor shows only random symbols. He thinks the ESP32 is broken.', should: 'Print readable readings.', now: 'Lines of random symbols.',
          steps: { look: ['The wiring and the USB cable are fine.', 'The board\'s LED blinks as normal.'], measure: ['Meter on the TMP36 middle leg (predict first).', '0.72 V: the sensor is working.'], print: ['Compare Serial.begin() with the Serial Monitor setting.', 'Serial.begin(115200), but the monitor is set to 9600.'], change: ['Set the Serial Monitor to 115200.', 'Clear readings: mv=724, c=22.4.'] },
          options: ['The ESP32 is broken', 'The Serial Monitor speed does not match Serial.begin(), so the bytes are read wrongly', 'The USB cable is too long'], answer: 1, how: '<b>Case closed.</b> Both ends must agree on the speed. Random symbols almost always mean a speed (baud) mismatch.' },
        lock: { type: 'order', title: 'Code lock 2: the method', task: 'Put the steps in order.', lines: ['Look: check the wiring against the diagram', 'Measure: predict, then use the meter', 'Print: show what the ESP32 sees', 'Change: one thing, then test again'], shuffle: [2, 0, 3, 1], why: 'Cheapest and safest clues first, and only one change at a time.', hint: 'Start with your eyes, end with a single change.' },
        log: 'CLINIC 2: THE DEBUGGING METHOD\nLook, Measure, Print, then Change ONE thing.\nCase: 0.72 V at the sensor, 0 V at GPIO 32: broken jumper. Swapping everything fixed it but taught nothing.\nSaboteur case: Serial Monitor at 9600, Serial.begin(115200).\nA bug in my own project and how I found it: ____',
        remix: 'Keep a bug diary for your project: symptom, clues, the one change, and what it taught you.' },
      /* ---------------- 3 ---------------- */
      { id: 'c3', title: 'Clinic 3: power and batteries', level: 'amber', badge: 'Power planner', badgeColour: C.b, comic: 'brownout',
        story: [['priya', 'Hoahoa week means a power budget. Your device from Term 3 averages 0.33 mA. Which pack takes it through the season?'], ['hemi', 'I tried a phone power bank on mine. It was dead by morning, and the bank was still full.']],
        predict: { q: 'Wi-Fi transmits in bursts of about 300 mA. With long thin wires and no capacitor, what can happen?', options: ['Nothing', 'The voltage dips and the ESP32 resets (a brown-out)', 'The battery charges'], answer: 1, explain: 'the burst pulls the voltage down through the wires and cells; below about 2.4 V the chip resets.' },
        sim: { title: 'Choose the pack', task: 'Choose a battery and whether to add a 100 µF capacitor. The device must last 90 days with no resets.', start: 'Choose a pack and a capacitor option.',
          init(el, api) {
            el.innerHTML = '<p><b>Battery</b></p><div class="row" role="group" aria-label="battery"><button class="btn" data-b="pp3">9 V battery (500 mAh)</button><button class="btn" data-b="bank">USB power bank</button><button class="btn" data-b="aa">4 x AA NiMH (2000 mAh)</button></div><p><b>Across the supply, close to the board</b></p><div class="row" role="group" aria-label="capacitor"><button class="btn" data-c="0">Nothing</button><button class="btn" data-c="1">100 µF capacitor</button></div><div class="readout"><div><small>Lasts</small><b id="days">-</b></div><div><small>Resets a day</small><b id="rs">-</b></div></div>';
            let b = '', c = '';
            const run = () => {
              if (!b || !c) return api.say('Choose a pack and a capacitor option.');
              const days = b === 'aa' ? packDays(1600) : b === 'pp3' ? packDays(400) : 0, rs = b === 'bank' ? 0 : c === '0' || b === 'pp3' ? 24 : 0;
              el.querySelector('#days').textContent = days + ' days'; el.querySelector('#rs').textContent = rs; api.hl([0].concat(c === '1' ? [1] : [], [2, 3]));
              if (b === 'bank') api.say('Power banks switch themselves off when almost no current flows: 0.33 mA looks like "nothing plugged in". Off after about 30 seconds. 0 days.');
              else if (b === 'pp3') api.say('A 9 V battery holds only about 500 mAh (' + days + ' days) and cannot give 300 mA bursts without sagging, so it browns out every hour.');
              else if (rs) api.say(days + ' days of charge, but with no capacitor the device resets every time Wi-Fi sends: 24 times a day, and the batch in RTC memory survives but the send fails.');
              else api.done('4 AA NiMH cells (4.8 V into VIN) give ' + days + ' days, and the capacitor covers the Wi-Fi bursts. No resets. Put the numbers in your hoahoa.');
            };
            pick(el, '[data-b]', (x) => { b = x.dataset.b; run(); });
            pick(el, '[data-c]', (x) => { c = x.dataset.c; run(); });
          } },
        code: ['// 4 x AA NiMH (4.8 V) into VIN; the board regulator makes 3.3 V', '// 100 µF across VIN and GND, close to the board', 'esp_reset_reason_t why = esp_reset_reason();', 'if (why == ESP_RST_BROWNOUT) logLine("brownout");'],
        saboteur: { level: 'amber', incident: 'The field device ran for a week, then started restarting every hour. Fresh cells fixed it, for a day.', should: 'Run 90 days on one set of cells.', now: 'Restarts every hour, when Wi-Fi sends.',
          steps: { look: ['The capacitor and wiring are in place.', 'One cell looks different from the other three.'], measure: ['Meter each cell, then the pack (predict first).', 'Three read 1.3 V, one reads 0.9 V: an old cell. The pack sags under Wi-Fi.'], print: ['Log esp_reset_reason() at start-up.', 'ESP_RST_BROWNOUT every time.'], change: ['Replace the pack with 4 matched, fully charged cells.', 'No more resets.'] },
          options: ['The code has a bug', 'One old, half-flat cell was mixed into the pack, so the voltage sags when Wi-Fi sends', 'The capacitor is too big'], answer: 1, how: '<b>Case closed.</b> A pack is only as good as its weakest cell. Never mix old and new cells; charge and label them as a set.' },
        lock: { type: 'fill', title: 'Code lock 3: know why it reset', task: 'Fill the gaps.', lines: ['// pack: ___ x AA NiMH into VIN', 'if (why == ESP_RST____) logLine("brownout");'], slots: [{ options: ['4', '2', '8'], answer: '4' }, { options: ['BROWNOUT', 'POWERON', 'SW'], answer: 'BROWNOUT' }], why: 'Four NiMH cells give 4.8 V for VIN, and logging the reset reason tells you when power was the problem.', hint: 'How many 1.2 V cells make about 5 V? Which reset means the voltage dipped?' },
        log: 'CLINIC 3: POWER AND BATTERIES\n0.33 mA average. 4 x AA NiMH (1600 mAh usable) = ' + packDays(1600) + ' days. 9 V battery = ' + packDays(400) + ' days and sags. Power bank: switches off.\n100 µF close to the board for Wi-Fi bursts. Log esp_reset_reason().\nSaboteur case: one old cell in the pack.\nMy project\'s power budget: ____',
        remix: 'Measure your own device\'s current awake and asleep with the meter, and redo the budget with your real numbers.' },
      /* ---------------- 4 ---------------- */
      { id: 'c4', title: 'Clinic 4: enclosures', level: 'amber', badge: 'Box builder', badgeColour: '#7b2cbf',
        story: [['moana', 'A device in the bush meets rain, sun, wētā and salt spray. Its box matters as much as its code.'], ['tama', 'The school has a laser cutter and a 3D printer. Kia tūpato: only trained users, and some plastics must never go in.']],
        predict: { q: 'Which material must NEVER go in the laser cutter?', options: ['Acrylic', 'PVC (vinyl)', 'Plywood'], answer: 1, explain: 'cutting PVC gives off chlorine gas that harms people and destroys the machine.' },
        sim: { title: 'Build the box', task: 'Choose the material, where the temperature sensor goes, and how the box is sealed. It must last outside and read the true air temperature.', start: 'Choose a material, a sensor place and a seal.',
          init(el, api) {
            el.innerHTML = '<p><b>Material</b></p><div class="row" role="group" aria-label="material"><button class="btn" data-m="mdf">MDF, laser cut</button><button class="btn" data-m="pvc">PVC, laser cut</button><button class="btn" data-m="acr">Acrylic, laser cut</button><button class="btn" data-m="pla">PLA, 3D printed</button><button class="btn" data-m="petg">PETG, 3D printed</button></div><p><b>Temperature sensor</b></p><div class="row" role="group" aria-label="sensor"><button class="btn" data-s="in">Inside the box</button><button class="btn" data-s="out">Outside, in a shaded shield</button></div><p><b>Seal</b></p><div class="row" role="group" aria-label="seal"><button class="btn" data-g="none">Lid only</button><button class="btn" data-g="gasket">Gasket and a small drain hole at the bottom</button></div><div class="readout"><div><small>Box after a season</small><b id="box">-</b></div><div><small>Sensor error at 3 pm</small><b id="err">-</b></div></div>';
            let m = '', s = '', g = '';
            const run = () => {
              if (m === 'pvc') { el.querySelector('#box').textContent = 'not made'; return api.say('Kia tūpato: stop. PVC must never be laser cut: it gives off chlorine gas. Choose another material.'); }
              if (!m || !s || !g) return api.say('Choose a material, a sensor place and a seal.');
              const life = m === 'mdf' ? 'swollen, falling apart' : m === 'pla' ? 'warped in the sun' : g === 'none' ? 'water inside' : 'dry and sound';
              el.querySelector('#box').textContent = life; el.querySelector('#err').textContent = s === 'in' ? '+8.0 °C' : '+0.3 °C'; api.hl(s === 'out' ? [0, 1, 2, 3] : [1]);
              if (m === 'mdf') api.say('MDF soaks up rain, swells and falls apart within weeks outside.');
              else if (m === 'pla') api.say('PLA softens at about 55 °C, and a box in the afternoon sun gets hotter than that. It warped.');
              else if (g === 'none') api.say('Rain runs under a plain lid, and with no drain hole the water stays in. Add a gasket and a small drain hole at the bottom.');
              else if (s === 'in') api.say('The sealed box heats up in the sun, so a sensor inside reads 8 °C too warm. Moana wants the air temperature.');
              else api.done((m === 'acr' ? 'Acrylic' : 'PETG') + ' lasts outside, the gasket keeps rain out, the drain hole lets any damp escape, and the shaded sensor reads within 0.3 °C of the air.');
            };
            pick(el, '[data-m]', (b) => { m = b.dataset.m; run(); });
            pick(el, '[data-s]', (b) => { s = b.dataset.s; run(); });
            pick(el, '[data-g]', (b) => { g = b.dataset.g; run(); });
          } },
        code: ['// air sensor outside in a shaded shield, wire through a sealed gland', 'float air = readTempC(32);', 'float box = readTempC(33);   // a second TMP36 inside: is the box overheating?', 'if (box > 50) logLine("box hot");'],
        saboteur: { level: 'amber', incident: 'Moana compared the device with her thermometer at 3 pm. The device said 26.0 °C; the air was 18.0 °C.', should: 'Read the air within half a degree.', now: 'About 8 °C too warm every sunny afternoon, right at night.',
          steps: { look: ['Open the box.', 'The air TMP36 has been taped inside the box, not in the shield.'], measure: ['Thermometer in the shade next to the box (predict first).', '18.0 °C in the air, 26.0 °C inside the box.'], print: ['Print air and box temperatures together.', 'They are almost the same: both sensors are inside.'], change: ['Put the air sensor back in the shaded shield outside.', 'It reads 18.3 °C.'] },
          options: ['The TMP36 is faulty', 'The air sensor was moved inside the box, which heats up in the sun', 'The code adds 8 by mistake'], answer: 1, how: '<b>Case closed.</b> A sensor measures where it is. In a sunny box it measures the box, not the bush.' },
        lock: { type: 'fill', title: 'Code lock 4: a box that lasts', task: 'Fill the gaps.', lines: ['// laser-cut box: ___', '// air sensor: ___ the box, in shade'], slots: [{ options: ['acrylic', 'PVC', 'MDF'], answer: 'acrylic' }, { options: ['outside', 'inside'], answer: 'outside' }], why: 'Acrylic is safe to laser cut and lasts outside; the sensor must sit in the shaded air.', hint: 'Which one is safe to cut and does not swell? Where is the air you want to measure?' },
        log: 'CLINIC 4: ENCLOSURES\nNever laser cut PVC (chlorine gas). Acrylic or PETG outside; MDF swells, PLA warps in the sun.\nGasket plus a small drain hole. Air sensor outside in a shaded shield: +0.3 °C, not +8.0 °C.\nSaboteur case: air sensor moved inside the box.\nMy box plan: ____',
        remix: 'Design a shaded shield (a stack of white plates with gaps) for your sensor, and test it against a thermometer.' },
      /* ---------------- 5 ---------------- */
      { id: 'c5', title: 'Clinic 5: presenting data', level: 'amber', badge: 'Honest grapher', badgeColour: C.o,
        story: [['moana', 'At the expo the council will see your graph for ten seconds. It has to be clear, and it has to be honest.'], ['priya', 'Here are our possum catches for the last three months: 42, 45 and 47.']],
        predict: { q: 'A bar chart of 42, 45 and 47 has its axis starting at 40. How many times taller does March (47) look than January (42)?', options: ['About 1.1 times', 'About 3.5 times', 'About 5 times'], answer: 1, explain: '(47 - 40) / (42 - 40) = 3.5, but the real rise is only 12 %.' },
        sim: { title: 'Graph the catches', task: 'Choose the chart, where the axis starts and the labels. Show the change honestly and clearly.', start: 'Choose a chart, an axis start and labels.',
          init(el, api) {
            el.innerHTML = '<div class="row" role="group" aria-label="chart"><button class="btn" data-c="pie">Pie</button><button class="btn" data-c="bar">Bar</button><button class="btn" data-c="line">Line</button></div><div class="row" role="group" aria-label="axis start"><button class="btn" data-y="0">Axis from 0</button><button class="btn" data-y="40">Axis from 40</button></div><div class="row" role="group" aria-label="labels"><button class="btn" data-l="none">No labels</button><button class="btn" data-l="full">Title, units and source</button></div><div id="w"></div><div class="readout"><div><small>March looks ... times January</small><b id="look">-</b></div><div><small>Real change</small><b id="real">+12 %</b></div></div>';
            let c = '', y = null, l = '';
            const run = () => {
              const y0 = y || 0, h = (v) => (v - y0) / (50 - y0) * 140;
              let body = '';
              if (c === 'pie') { let a = 0; const tot = 134; body = CATCH.map(([m, v], k) => { const a2 = a + v / tot * Math.PI * 2, p = 'M280 120 L' + (280 + 80 * Math.sin(a)).toFixed(1) + ' ' + (120 - 80 * Math.cos(a)).toFixed(1) + ' A80 80 0 0 1 ' + (280 + 80 * Math.sin(a2)).toFixed(1) + ' ' + (120 - 80 * Math.cos(a2)).toFixed(1) + 'Z'; a = a2; return '<path d="' + p + '" fill="' + [C.f, C.o, C.b][k] + '" stroke="#fff" stroke-width="3"/>'; }).join(''); }
              else if (c) body = CATCH.map(([m, v], k) => (c === 'bar' ? '<rect x="' + (120 + k * 120) + '" y="' + (190 - h(v)).toFixed(1) + '" width="70" height="' + h(v).toFixed(1) + '" fill="' + C.f + '"/>' : '<circle cx="' + (155 + k * 120) + '" cy="' + (190 - h(v)).toFixed(1) + '" r="7" fill="' + C.o + '"/>') + '<text x="' + (155 + k * 120) + '" y="210" text-anchor="middle" font-size="12">' + m + '</text>').join('') + (c === 'line' ? '<polyline points="' + CATCH.map(([m, v], k) => (155 + k * 120) + ',' + (190 - h(v)).toFixed(1)).join(' ') + '" fill="none" stroke="' + C.o + '" stroke-width="4"/>' : '') + '<path d="M90 50 V190 H520" stroke="' + K + '" stroke-width="2" fill="none"/><text x="84" y="194" text-anchor="end" font-size="11">' + y0 + '</text><text x="84" y="54" text-anchor="end" font-size="11">50</text>';
              if (l === 'full' && c) body += '<text x="24" y="24" font-size="13" font-weight="800">Possums caught at Te Ana Bay, Jan to Mar' + (c === 'pie' ? '' : ' (possums per month)') + '</text><text x="530" y="214" text-anchor="end" font-size="10">Source: kaitiaki trap log</text>';
              el.querySelector('#w').innerHTML = box(body, 'Chart of possum catches', 220);
              el.querySelector('#look').textContent = c && c !== 'pie' && y !== null ? ((47 - y0) / (42 - y0)).toFixed(2) + 'x' : '-';
              api.hl(l === 'full' ? [0, 1, 2] : [0, 1]);
              if (!c || y === null || !l) return api.say('Choose a chart, an axis start and labels.');
              if (c === 'pie') api.say('A pie shows parts of one whole. Months are a change over time: use bars or a line.');
              else if (y) api.say('With the axis from 40, March looks 3.5 times January. That is not honest: the real rise is 12 %.');
              else if (l !== 'full') api.say('Honest, but what is it? No title, no units, no source. The council will not know what they are looking at.');
              else api.done('Axis from 0, so March looks 1.12 times January: the real 12 % rise. Title, units and source tell the council exactly what it shows.');
            };
            pick(el, '[data-c]', (b) => { c = b.dataset.c; run(); });
            pick(el, '[data-y]', (b) => { y = +b.dataset.y; run(); });
            pick(el, '[data-l]', (b) => { l = b.dataset.l; run(); });
            run();
          } },
        code: ['Serial.println("month,catches");   // header first', 'Serial.printf("%s,%d\\n", month, catches);', '// chart: bars from 0, title with units, source: trap log'],
        saboteur: { level: 'amber', incident: 'Tama opened the CSV in a spreadsheet and the chart came out empty. The catches column said "Jan", "Feb", "Mar".', should: 'Two columns: month, then catches.', now: 'Numbers under "month" and words under "catches".',
          steps: { look: ['The device and its wiring are fine.', 'Open the CSV in a text editor.'], measure: ['Count the commas in the header and in a data line (predict first).', 'One comma each: two columns, so the shape is right.'], print: ['Read the first lines of the file.', 'month,catches then 42,Jan: the values are the wrong way round.'], change: ['Swap the two values in the printf line.', 'Jan,42: the chart draws.'] },
          options: ['The spreadsheet is broken', 'The printf puts catches first and month second, but the header says month first', 'CSV cannot hold words'], answer: 1, how: '<b>Case closed.</b> The header is a promise. Every line must give its values in the same order as the header.' },
        lock: { type: 'fill', title: 'Code lock 5: a tidy CSV', task: 'Fill the gaps.', lines: ['Serial.println("___");', 'Serial.printf("%s,%d\\n", ___, catches);'], slots: [{ options: ['month,catches', 'catches,month', 'Jan,42'], answer: 'month,catches' }, { options: ['month', 'catches', '42'], answer: 'month' }], why: 'Header first, and every line in the same order as the header.', hint: 'Which column comes first in your chart? Match it in both lines.' },
        log: 'CLINIC 5: PRESENTING DATA\nChange over time: bars or a line, axis from 0. Axis from 40 made 12 % look like 3.5 times.\nTitle, units, source on every chart. CSV header first, lines in the same order.\nSaboteur case: printf values in the wrong order for the header.\nThe chart I will show at the expo: ____',
        remix: 'Make your expo chart, then show it to someone for 10 seconds and ask what it says. Fix whatever they got wrong.' },
      /* ---------------- 6 ---------------- */
      { id: 'c6', title: 'Clinic 6: sprint to expo day (boss)', level: 'red', badge: 'Kaitiaki designer', badgeColour: C.f,
        story: [['tama', 'Week 6 stand-up. I wanted a dashboard, an LCD AND solar. Then I ran out of time and skipped testing. My device failed at the expo.'], ['priya', 'You have 24 build hours left in weeks 5 to 7. Week 8 is for testing, and nobody touches it.']],
        predict: { q: 'Week 6: you are behind, with three nice-to-have features left. What do you do?', options: ['Work faster and keep everything', 'Scope down: drop the nice-to-haves and keep the testing week', 'Skip the testing week'], answer: 1, explain: 'a smaller device that is tested beats a bigger one that fails on the day.' },
        sim: { title: 'Plan the last sprints', task: 'Choose what to build in your 24 build hours. All must-haves in, and no more than 24 hours. Week 8 stays for testing.', start: 'Tap features to add them to the plan.',
          init(el, api) {
            el.innerHTML = '<div class="row" role="group" aria-label="features">' + FEAT.map((f) => '<button class="btn" data-f="' + f[0] + '" aria-pressed="false">' + f[1] + ' (' + f[2] + ' h' + (f[3] ? ', must' : '') + ')</button>').join('') + '</div><div id="w"></div><div class="readout"><div><small>Hours planned</small><b id="hrs">0 / 24</b></div><div><small>Must-haves in</small><b id="must">0 / 4</b></div></div>';
            const on = new Set();
            const run = () => {
              const sel = FEAT.filter((f) => on.has(f[0])), hrs = sel.reduce((a, f) => a + f[2], 0), must = sel.filter((f) => f[3]).length;
              el.querySelector('#hrs').textContent = hrs + ' / 24'; el.querySelector('#must').textContent = must + ' / 4';
              let x = 20; el.querySelector('#w').innerHTML = box(sel.map((f) => { const w = f[2] / 30 * 520, r = '<rect x="' + x.toFixed(1) + '" y="60" width="' + w.toFixed(1) + '" height="50" fill="' + (f[3] ? C.f : C.b) + '" stroke="#fff" stroke-width="2"/><text x="' + (x + 4).toFixed(1) + '" y="90" font-size="10" fill="#fff" font-weight="800">' + f[2] + ' h</text>'; x += w; return r; }).join('') + '<path d="M' + (20 + 24 / 30 * 520).toFixed(1) + ' 40 V130" stroke="#C1121F" stroke-width="3" stroke-dasharray="5 4"/><text x="' + (24 + 24 / 30 * 520).toFixed(1) + '" y="150" font-size="11" font-weight="800">24 h: end of week 7</text><text x="20" y="30" font-size="12" font-weight="800">build hours, weeks 5 to 7 (green = must, orange = nice)</text><text x="20" y="190" font-size="12">Week 8: whakamātau (testing). Week 9: improve. Week 10: expo.</text>', 'Sprint plan in hours');
              api.hl(hrs <= 24 ? [0, 1, 2, 3] : [0]);
              if (hrs > 24) api.say(hrs + ' hours: ' + (hrs - 24) + ' more than you have. Something will eat your testing week. Drop a nice-to-have.');
              else if (must < 4) api.say('Missing a must-have: ' + FEAT.filter((f) => f[3] && !on.has(f[0])).map((f) => f[1]).join(', ') + '. Without it the device cannot do its job.');
              else api.done('All 4 must-haves in ' + hrs + ' hours, inside the 24. ' + (hrs < 24 ? 'The spare ' + (24 - hrs) + ' h is your safety margin. ' : '') + 'Week 8 stays for testing. That is how devices survive expo day.');
            };
            el.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { const k = b.dataset.f; if (on.has(k)) on.delete(k); else on.add(k); b.classList.toggle('on', on.has(k)); b.setAttribute('aria-pressed', on.has(k)); run(); });
            run();
          } },
        code: ['// sprint plan: must-haves first, testing week kept', 'unsigned long last = 0;', 'if (millis() - last >= INTERVAL) {   // still right when millis() wraps at 49.7 days', '  last += INTERVAL; sendReading();', '}'],
        saboteur: { level: 'red', incident: 'The device ran perfectly in testing. On day 50 in the field it stopped sending, though it was still awake and logging.', should: 'Send every hour for the whole season.', now: 'Nothing sent after about day 49.7.',
          steps: { look: ['Battery, wiring and Wi-Fi are fine.', 'The log is still being written.'], measure: ['Battery voltage (predict first).', '4.9 V: plenty of charge.'], print: ['Print millis() and nextSend near day 49.7.', 'millis() wrapped back to 0; nextSend is still near 4 294 967 295.'], change: ['Use if (millis() - last >= INTERVAL) in place of if (millis() >= nextSend).', 'The subtraction stays right after the wrap. Sending carries on.'] },
          options: ['The battery went flat', 'millis() counts to 4 294 967 295 (49.7 days) and wraps to 0, and "millis() >= nextSend" breaks at the wrap', 'The router forgot the device'], answer: 1, how: '<b>Case closed.</b> millis() wraps every 49.7 days. Compare durations (now - last), never times (now >= next), and the wrap does not matter.' },
        lock: { type: 'fill', title: 'Code lock 6: a season-proof timer', task: 'Fill the gaps.', lines: ['if (millis() - last ___ INTERVAL) {', '// keep week ___ for testing'], slots: [{ options: ['>=', '<', '=='], answer: '>=' }, { options: ['8', '10', 'none'], answer: '8' }], why: 'Compare how long it has been, so the 49.7-day wrap does no harm, and protect week 8 for whakamātau.', hint: 'Send when at least INTERVAL has passed. Which week is testing in your term map?' },
        log: 'CLINIC 6: SPRINT TO EXPO DAY\n24 build hours. Must-haves: reading 4, logging 4, power 6, box 5 = 19 h. Plus LCD 4 = 23 h. Week 8 kept for testing.\nTimers: millis() - last >= INTERVAL (safe across the 49.7-day wrap).\nSaboteur case: millis() >= nextSend stopped on day 49.7.\nMy must-haves and my nice-to-haves: ____',
        remix: 'Run a real stand-up with your group every Friday: done, next, blocked. Keep the notes in your design journal.' },
    ],
  };
})();
