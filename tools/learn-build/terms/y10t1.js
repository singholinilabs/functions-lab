/*META{"folder":"y10t1-te-whare-atamai/","title":"Te Whare Atamai: Year 10 Term 1","description":"Year 10 ESP32 story lab: make Nana's whare smart and caring. 3.3 V logic and safe pins, a calibrated temperature monitor, a fan through an L293D, an RGB mood lamp, Wi-Fi door alerts that survive dropouts, and a battery sensor that sleeps all winter.","theme":{"bg":"#FDF0D5","panel":"#ffffff","ink":"#003049","muted":"#2d4a5e","brand":"#F4A261","brandInk":"#003049","a1":"#00798C","a2":"#F4A261","a3":"#C1121F","line":"#f0dcc0","bar":"#9fd8df","simBg":"#fff8ec","link":"#003049","focus":"#00798C","bubble":"#ffffff"}}META*/
(function () {
  const C = { r: '#C1121F', c: '#FDF0D5', t: '#00798C', s: '#003049', p: '#F4A261' };
  const face = (skin, hair, top, letter) => '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="' + top + '" stroke="#003049" stroke-width="3"/><circle cx="32" cy="30" r="16" fill="' + skin + '" stroke="#003049" stroke-width="2"/><path d="M16 26 Q32 6 48 26 Q40 16 32 18 Q24 16 16 26Z" fill="' + hair + '" stroke="#003049" stroke-width="2"/><circle cx="26" cy="31" r="2.5" fill="#111"/><circle cx="38" cy="31" r="2.5" fill="#111"/><path d="M26 38 Q32 43 38 38" stroke="#111" stroke-width="2.5" fill="none"/><text x="32" y="60" text-anchor="middle" font-size="9" font-weight="900" fill="#003049">' + letter + '</text></svg>';
  /* Bubbles, the talking jug: the whare's mascot. steam 0..1 */
  const jugBody = (steam) => '<g><path d="M-26 -30 H22 L28 34 Q28 42 20 42 H-20 Q-28 42 -28 34Z" fill="#fff" stroke="#003049" stroke-width="4"/><path d="M22 -16 Q46 -16 44 8 Q42 22 26 22" fill="none" stroke="#003049" stroke-width="5"/><path d="M-26 -30 L-40 -42" stroke="#003049" stroke-width="5"/><rect x="-28" y="-40" width="50" height="12" rx="5" fill="' + C.t + '" stroke="#003049" stroke-width="3"/><circle cx="-10" cy="0" r="5" fill="#fff" stroke="#003049" stroke-width="2"/><circle cx="8" cy="0" r="5" fill="#fff" stroke="#003049" stroke-width="2"/><circle cx="-9" cy="1" r="2.3" fill="#111"/><circle cx="9" cy="1" r="2.3" fill="#111"/><path d="M-8 14 Q0 20 8 14" stroke="#003049" stroke-width="3" fill="none"/>' + (steam > 0 ? '<path d="M-40 -50 Q-46 -60 -40 -70 Q-34 -80 -40 -90" stroke="#94a3b8" stroke-width="4" fill="none" opacity="' + steam.toFixed(2) + '"/>' : '') + '</g>';
  const jug = '<svg viewBox="-64 -64 128 128" aria-hidden="true"><circle r="60" fill="' + C.p + '" stroke="#003049" stroke-width="4"/><g transform="translate(0,8) scale(.8)">' + jugBody(1) + '</g></svg>';
  const ira = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="' + C.t + '" stroke="#003049" stroke-width="3"/><text x="32" y="24" text-anchor="middle" font-size="16" font-weight="900" fill="#fff">-</text><circle cx="24" cy="34" r="4" fill="#fff"/><circle cx="40" cy="34" r="4" fill="#fff"/><circle cx="25" cy="35" r="2" fill="#111"/><circle cx="41" cy="35" r="2" fill="#111"/><path d="M24 44 Q32 50 40 44" stroke="#fff" stroke-width="3" fill="none"/></svg>';
  const people = {
    nana: { name: 'Nana Huia, the client', svg: face('#8d5524', '#e5e5e5', C.r, 'N') },
    kahu: { name: 'Kahu, Year 10 mokopuna', svg: face('#a0663f', '#111', C.t, 'K') },
    sina: { name: 'Sina, whānau tech cousin', svg: face('#7a4a2a', '#111', C.p, 'S') },
    ana: { name: 'Ana, next-door neighbour', svg: face('#f3d2b3', '#6b3e1e', '#a5b4fc', 'A') },
    jug: { name: 'Bubbles the talking jug', svg: jug },
    ira: { name: 'Ira the electron', svg: ira },
  };
  const pick = (el, sel, fn) => el.querySelectorAll(sel).forEach((b) => b.onclick = () => { el.querySelectorAll(sel).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); fn(b); });
  const panel = (body) => '<svg viewBox="0 0 240 140" role="img" aria-hidden="true">' + body + '</svg>';
  const iraAt = (x, y) => '<g transform="translate(' + (x - 16) + ',' + (y - 16) + ') scale(.5)">' + ira.replace('<svg viewBox="0 0 64 64" aria-hidden="true">', '').replace('</svg>', '') + '</g>';
  const box = (body, label, h) => '<svg viewBox="0 0 560 ' + (h || 220) + '" role="img" aria-label="' + label + '"><rect width="560" height="' + (h || 220) + '" rx="14" fill="#fff" stroke="#003049" stroke-width="2"/>' + body + '</svg>';
  const whare = (inside) => '<path d="M40 110 L170 30 L300 110" fill="' + C.r + '" stroke="#003049" stroke-width="4"/><rect x="60" y="108" width="220" height="100" fill="' + C.c + '" stroke="#003049" stroke-width="4"/>' + inside;
  const ma = (v, r) => (v / r * 1000);   /* volts / ohms -> mA */

  window.TERM = {
    id: 'y10t1', short: 'Te Whare Atamai', tag: 'Year 10 · Term 1 · ESP32', title: 'Te Whare Atamai',
    footer: '© 2026 Parminder Singh. All rights reserved.',
    people, saboteurReporter: 'ana',
    hook: 'Nana Huia\'s whare is cold in winter and stuffy in summer. She lives on her own, and the whānau worry. <b>You</b> are the whānau tech crew, and this term you meet a new brain: the ESP32, with Wi-Fi built in. Make the whare smart, careful and kind. And watch out: something keeps going wrong in the whare at night.',
    art: '<svg viewBox="0 0 400 300" role="img" aria-label="Nana\'s whare with a warm window light, a little fan, a mood lamp and Bubbles the talking jug"><rect width="400" height="300" rx="18" fill="#bfe3ea"/><circle cx="340" cy="50" r="22" fill="#fff3c4"/><rect x="0" y="250" width="400" height="50" fill="#7cb342"/><path d="M60 140 L200 50 L340 140" fill="' + C.r + '" stroke="#003049" stroke-width="5"/><rect x="80" y="138" width="240" height="112" fill="' + C.c + '" stroke="#003049" stroke-width="5"/><rect x="110" y="160" width="60" height="50" fill="#ffd37a" stroke="#003049" stroke-width="4"/><path d="M140 160 V210 M110 185 H170" stroke="#003049" stroke-width="3"/><rect x="190" y="180" width="40" height="70" fill="' + C.t + '" stroke="#003049" stroke-width="4"/><circle cx="265" cy="180" r="18" fill="' + C.p + '" stroke="#003049" stroke-width="3"/><g transform="translate(355,215) scale(.5)">' + jugBody(1) + '</g></svg>',
    brief: [['nana', 'Kia ora, moko. This old whare gets so cold my hands ache, and in summer it is a sauna. I do not want fuss. I just want to be comfortable, and the whānau to stop worrying.'], ['sina', 'We use the ESP32 this year. It is faster than the Uno and has Wi-Fi, but it runs on 3.3 V and some of its pins bite.'], ['ana', 'I live next door. I will note down anything odd I see at night. You work out who, or what, did it.']],
    safety: 'USB and AA batteries only, never mains. Never connect 5 V to an ESP32 pin: it is a 3.3 V chip. Motors get their own supply and a driver chip, with GND shared. Alerts go only to the whānau: no cameras, no microphones.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on the teacher page, under Fault keys.',
    project: {"title": "A comfort device for someone at home", "who": "nana", "client": "a family member or neighbour you interview", "brief": "Nana is comfortable now. Interview someone you know and design an ESP32 device that keeps them comfortable, safe or connected at home.", "constraints": ["ESP32, kit sensors and outputs only", "A privacy statement: what data, who sees it, how long it is kept", "No camera or microphone"], "criteria": ["Your client says it solves their problem", "Readings within 1 °C (or your own measured limit) of a reference", "Runs a whole day without a restart"], "avoid": "Never feed 5 V into an ESP32 pin. One shared GND."},
    comics: [
      { id: 'logic33', back: 1, title: 'Ira moves to a 3.3 V country', note: 'This comic shows conventional current, from + to -. LED forward voltages are typical values; real ones vary a little.', panels: [
        [panel('<rect width="240" height="140" fill="#fff4cc"/>' + iraAt(50, 70) + '<text x="100" y="60" font-size="13" font-weight="900">ESP32</text><text x="100" y="84" font-size="12" font-weight="900">HIGH = 3.3 V</text>'), 'Ira: "New board, new rules. On the Uno a HIGH pin was 5 V. On the ESP32 it is 3.3 V."'],
        [panel('<rect width="240" height="140" fill="#fde2e4"/><text x="10" y="50" font-size="13" font-weight="900">Never 5 V into</text><text x="10" y="80" font-size="13" font-weight="900">an ESP32 pin!</text>'), 'Kia tūpato: the pins can only take about 3.3 V. Feed one 5 V and you can damage the chip.'],
        [panel('<rect width="240" height="140" fill="#e0f2f1"/><text x="10" y="40" font-size="12" font-weight="900">red LED drops about 2.0 V</text><text x="10" y="70" font-size="12" font-weight="900">3.3 - 2.0 = 1.3 V left</text><text x="10" y="100" font-size="12" font-weight="900">for the 220 Ω resistor</text>'), 'A red LED uses about 2.0 V. That leaves only 1.3 V across the resistor, not 3 V like on the Uno.'],
        [panel('<rect width="240" height="140" fill="#ede9fe"/><text x="10" y="50" font-size="12" font-weight="900">I = 1.3 V / 220 Ω</text><text x="10" y="80" font-size="12" font-weight="900">= 5.9 mA (Uno: 13.6 mA)</text>'), 'The numbers: I = 1.3 V / 220 Ω = 5.9 mA. The LED is dimmer than on the Uno, but still clear.'],
        [panel('<rect width="240" height="140" fill="#dbeafe"/><text x="10" y="40" font-size="12" font-weight="900">blue LED drops about 3.0 V</text><text x="10" y="70" font-size="12" font-weight="900">3.3 - 3.0 = 0.3 V: 1.4 mA</text><text x="10" y="100" font-size="12" font-weight="900">100 Ω gives 3 mA</text>'), 'Blue and green LEDs use about 3.0 V, leaving only 0.3 V. With 220 Ω they barely glow, so use 100 Ω.'],
        [panel('<rect width="240" height="140" fill="#fff"/><text x="10" y="50" font-size="13" font-weight="900">analogRead: 0 to 4095</text><text x="10" y="80" font-size="13" font-weight="900">(12 bits, not 10)</text>'), 'The ESP32 reads analog inputs as 0 to 4095, four times finer than the Uno\'s 0 to 1023.'],
        [panel('<rect width="240" height="140" fill="#f1f5f9"/><text x="20" y="60" font-size="13" font-weight="800">2.0 V and 3.0 V</text><text x="20" y="84" font-size="13" font-weight="800">are typical, not exact.</text>'), 'Where the map breaks: an LED\'s voltage changes a little with current and between LEDs. Measure yours.'],
      ], turn: { q: 'Red LED and a 220 Ω resistor on an ESP32 pin that is HIGH. About what current flows?', options: ['About 6 mA', 'About 14 mA', 'About 33 mA'], answer: 0, panel: 4, yes: 'Yes. (3.3 - 2.0) / 220 is about 5.9 mA.' } },
      { id: 'sleep', back: 6, title: 'Ira and the sleeping sensor', note: 'This comic follows charge leaving the battery. The currents are typical for an ESP32 module; a full dev board draws more while asleep.', panels: [
        [panel('<rect width="240" height="140" fill="#fff4cc"/>' + iraAt(50, 70) + '<rect x="130" y="40" width="70" height="60" rx="8" fill="' + C.t + '" stroke="#003049" stroke-width="3"/><text x="165" y="76" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">3 x AA</text>'), 'Ira: "Nana\'s door sensor runs on three AA batteries. Can they really last all winter?"'],
        [panel('<rect width="240" height="140" fill="#fde2e4"/><text x="10" y="50" font-size="13" font-weight="900">awake with Wi-Fi:</text><text x="10" y="80" font-size="13" font-weight="900">about 120 mA, for 2 s</text>'), 'Awake with Wi-Fi on, the ESP32 drinks about 120 mA. It wakes, measures, sends, all in about 2 s.'],
        [panel('<rect width="240" height="140" fill="#e0f2f1"/><text x="10" y="50" font-size="13" font-weight="900">deep sleep:</text><text x="10" y="80" font-size="13" font-weight="900">about 10 µA = 0.01 mA</text>'), 'Then it falls into deep sleep: about 10 µA, twelve thousand times less, for the rest of the 10 minutes.'],
        [panel('<rect width="240" height="140" fill="#fff"/><text x="10" y="40" font-size="11" font-weight="900">average = (2 x 120 + 598 x 0.01) / 600</text><text x="10" y="70" font-size="12" font-weight="900">= 0.41 mA</text>'), 'The numbers: average = (2 s x 120 mA + 598 s x 0.01 mA) / 600 s = 0.41 mA.'],
        [panel('<rect width="240" height="140" fill="#ede9fe"/><text x="10" y="50" font-size="12" font-weight="900">2000 mAh / 0.41 mA</text><text x="10" y="80" font-size="12" font-weight="900">= 4880 h = about 203 days</text>'), 'Battery life = 2000 mAh / 0.41 mA = about 4880 hours, or 203 days. A whole winter, easily.'],
        [panel('<rect width="240" height="140" fill="#dbeafe"/><text x="10" y="50" font-size="12" font-weight="900">RTC memory stays awake</text><text x="10" y="80" font-size="12" font-weight="900">RTC_DATA_ATTR int wakes;</text>'), 'While it sleeps, a tiny RTC memory stays awake. Variables marked RTC_DATA_ATTR survive; the rest are forgotten.'],
        [panel('<rect width="240" height="140" fill="#f1f5f9"/><text x="20" y="60" font-size="12" font-weight="800">A dev board\'s USB chip and</text><text x="20" y="84" font-size="12" font-weight="800">regulator never sleep.</text>'), 'Where it breaks: on a dev board the USB chip and regulator keep drawing milliamps. Long-life sensors use a bare module.'],
      ], turn: { q: 'It stays awake 5 s instead of 2 s, every 10 minutes. About what is the average current now?', options: ['About 0.41 mA', 'About 1 mA', 'About 120 mA'], answer: 1, panel: 4, yes: 'Yes. (5 x 120 + 595 x 0.01) / 600 is about 1.01 mA, so the batteries last about 83 days.' } },
    ],
    chapters: [
      /* ---------------- 1 ---------------- */
      { id: 'c1', title: 'Meet the new brain', level: 'green', badge: 'Pin pathfinder', badgeColour: C.t, comic: 'logic33',
        story: [['sina', 'The ESP32 has lots of pins, but not all of them are safe. Some talk to its memory chip, some decide how it starts up, some can only listen.'], ['kahu', 'First job: a porch light, a doorbell button and a temperature sensor. Pick their pins.']],
        predict: { q: 'digitalWrite(23, HIGH) on an ESP32. What voltage appears on pin 23?', options: ['5 V, like the Uno', 'About 3.3 V', '12 V'], answer: 1, explain: 'the ESP32 is a 3.3 V chip, so HIGH is about 3.3 V. Never feed a pin 5 V.' },
        sim: { title: 'Choose safe pins', task: 'Give the porch LED, the doorbell button and the temperature sensor each a pin. All three must be safe, and the sensor must still work when Wi-Fi is on.', start: 'Choose a pin for each job.',
          init(el, api) {
            const PINS = [6, 12, 18, 23, 34, 4, 32];
            const JOBS = [['led', 'Porch LED (output)'], ['btn', 'Doorbell button (input with INPUT_PULLUP)'], ['sen', 'Temperature sensor (analog, Wi-Fi on)']];
            const why = (job, g) => {
              if (g === 6) return [false, 'GPIO 6 is wired to the flash memory chip. Use it and the ESP32 crashes.'];
              if (g === 12) return [false, 'GPIO 12 is a strapping pin: pulled HIGH at start-up, the ESP32 will not boot. Avoid it for now.'];
              if (g === 34) return job === 'led' ? [false, 'GPIO 34 to 39 are input only. The LED will never light.'] : job === 'btn' ? [false, 'GPIO 34 to 39 have no internal pull-up, so INPUT_PULLUP does nothing and the button floats.'] : [true, 'GPIO 34 is on ADC1, so it still reads with Wi-Fi on.'];
              if (job === 'sen') return g === 32 ? [true, 'GPIO 32 is on ADC1, so it still reads with Wi-Fi on.'] : g === 4 ? [false, 'GPIO 4 is on ADC2, which stops working while Wi-Fi is on.'] : [false, 'GPIO ' + g + ' has no analog input.'];
              return [true, 'GPIO ' + g + ' is a safe general pin.'];
            };
            el.innerHTML = JOBS.map((j) => '<p><b>' + j[1] + '</b></p><div class="row" role="group" aria-label="' + j[1] + '">' + PINS.map((g) => '<button class="btn" data-j="' + j[0] + '" data-g="' + g + '">GPIO ' + g + '</button>').join('') + '</div>').join('') + '<div id="w"></div><div class="readout"><div><small>Safe jobs</small><b id="ok">0 / 3</b></div><div><small>LED current, 220 Ω</small><b id="ma">' + ma(3.3 - 2.0, 220).toFixed(1) + ' mA</b></div></div>';
            const got = {};
            const run = (msg) => {
              const res = JOBS.map((j) => got[j[0]] == null ? null : why(j[0], got[j[0]]));
              const n = res.filter((r) => r && r[0]).length;
              el.querySelector('#ok').textContent = n + ' / 3';
              el.querySelector('#w').innerHTML = box('<rect x="230" y="20" width="100" height="180" rx="10" fill="#1f2937"/><text x="280" y="110" text-anchor="middle" font-size="14" font-weight="900" fill="#fff">ESP32</text>' + JOBS.map((j, i) => '<text x="20" y="' + (60 + i * 50) + '" font-size="13" font-weight="900">' + j[1].split(' (')[0] + '</text><text x="350" y="' + (60 + i * 50) + '" font-size="13" font-weight="900" fill="' + (res[i] == null ? '#64748b' : res[i][0] ? '#00798C' : '#C1121F') + '">' + (res[i] == null ? 'no pin yet' : 'GPIO ' + got[j[0]] + (res[i][0] ? ': safe' : ': problem')) + '</text>').join(''), 'Pin choices: ' + n + ' of 3 safe');
              api.hl(Object.keys(got).map((k) => ({ led: 0, btn: 1, sen: 2 })[k]).concat(got.led != null ? [3, 4] : []));
              if (n === 3) api.done('Porch LED on GPIO ' + got.led + ', button on GPIO ' + got.btn + ', sensor on GPIO ' + got.sen + '. No flash pins, no strapping pins, and the sensor is on ADC1 so Wi-Fi cannot break it.');
              else if (msg) api.say(msg);
            };
            el.querySelectorAll('[data-j]').forEach((b) => b.onclick = () => { const j = b.dataset.j, g = +b.dataset.g; got[j] = g; el.querySelectorAll('[data-j="' + j + '"]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); run(why(j, g)[1]); });
            run();
          } },
        code: ['const int LED = 23;       // safe output pin', 'const int BUTTON = 18;    // INPUT_PULLUP works here', 'const int SENSOR = 32;    // ADC1: still reads with Wi-Fi on', 'pinMode(LED, OUTPUT);  pinMode(BUTTON, INPUT_PULLUP);', 'digitalWrite(LED, HIGH); // about 3.3 V, not 5 V'],
        saboteur: { level: 'green', incident: 'The new porch light never came on last night. The Serial Monitor says "porch light ON" every evening.', should: 'Light up at dusk.', now: 'Dark, even when the code says ON.',
          steps: { look: ['Follow the LED wire back to the ESP32.', 'It goes to GPIO 34. The sketch says LED = 34.'], measure: ['Meter from GPIO 34 to GND while the code says ON.', '0 V: the pin is not driving anything.'], print: ['Serial.println(digitalRead(34)).', 'It never changes: the pin only listens.'], change: ['Move the LED to GPIO 23 and change the code to match.', 'The porch light comes on.'] },
          options: ['The LED is burnt out', 'The LED was put on GPIO 34, which is input only', 'The ESP32 needs 5 V for LEDs'], answer: 1, how: '<b>Case closed.</b> GPIO 34 to 39 can only listen. They have no output driver, so an LED there never lights.' },
        lock: { type: 'fill', title: 'Code lock 1: the porch light', task: 'Fill the gaps.', lines: ['pinMode(___, OUTPUT);   // the porch LED', 'A HIGH ESP32 pin gives about ___ V'], slots: [{ options: ['23', '34', '6'], answer: '23' }, { options: ['3.3', '5', '12'], answer: '3.3' }], why: 'GPIO 23 is a safe output, and the ESP32 is a 3.3 V chip.', hint: 'Which pins can only listen? Which one talks to the flash chip?' },
        log: 'CHAPTER 1: MEET THE NEW BRAIN\nESP32 HIGH = 3.3 V. Never 5 V into a pin.\nAvoid GPIO 6 to 11 (flash), 12 (strapping). GPIO 34 to 39: input only, no pull-ups. Analog with Wi-Fi on: ADC1 (GPIO 32 to 39).\nRed LED, 220 Ω, 3.3 V: about 5.9 mA.\nSaboteur case: LED on input-only GPIO 34.\nOne thing I would change: ____',
        remix: 'Add a second LED on another safe pin that blinks while the doorbell is pressed.' },
      /* ---------------- 2 ---------------- */
      { id: 'c2', title: 'Is Nana warm enough?', level: 'green', badge: 'Comfort keeper', badgeColour: C.r,
        story: [['nana', 'In July my lounge gets so cold. My doctor says I should keep it at 18 degrees or more.'], ['sina', 'A TMP36 on GPIO 32 will tell us. But the ESP32 reads 0 to 4095, and every chip is calibrated a little differently.']],
        predict: { q: 'The ESP32 analogRead() gives a number from 0 up to what?', options: ['1023', '4095', '255'], answer: 1, explain: 'the ESP32 ADC is 12 bits, so 0 to 4095. Code copied from the Uno that divides by 1023 will be badly wrong.' },
        sim: { title: 'Read the lounge temperature', task: 'Pick the line that turns the reading into degrees. Then check the comfort sign is blue below 18 °C, green from 18 to 24, and amber above 24.', start: 'Choose a formula, then move the temperature.',
          init(el, api) {
            el.innerHTML = '<div id="w"></div><div class="slab"><label for="T">Lounge: <span id="vt">15</span> °C</label></div><input type="range" id="T" min="5" max="35" value="15"><div class="readout"><div><small>TMP36 output</small><b id="mv">-</b></div><div><small>analogRead(32)</small><b id="ad">-</b></div><div><small>Code says</small><b id="tc">-</b></div><div><small>Sign</small><b id="col">-</b></div></div><p><b>Line in the code:</b></p><div class="row" role="group" aria-label="formula"><button class="btn" data-f="uno">Uno copy: raw x 5.0 / 1023</button><button class="btn" data-f="raw">raw x 3300 / 4095 mV</button><button class="btn" data-f="mv">analogReadMilliVolts(32)</button></div>';
            /* This model chip reads full scale at about 3100 mV, so raw x 3300 / 4095 overshoots; analogReadMilliVolts uses the chip's factory calibration. */
            let T = 15, f = '', seen = new Set();
            const run = () => {
              const mv = 500 + 10 * T, raw = Math.round(mv * 4095 / 3100);
              const vmv = f === 'uno' ? raw * 5.0 / 1023 * 1000 : f === 'raw' ? raw * 3300 / 4095 : f === 'mv' ? mv : null;
              const tc = vmv == null ? null : (vmv - 500) / 10;
              const col = tc == null ? '-' : tc < 18 ? 'blue: too cold' : tc <= 24 ? 'green: comfortable' : 'amber: open a window';
              const fill = tc == null ? '#ddd' : tc < 18 ? '#3A86FF' : tc <= 24 ? '#2a9d8f' : C.p;
              if (f === 'mv') seen.add(T < 18 ? 'cold' : T <= 24 ? 'ok' : 'warm');
              el.querySelector('#vt').textContent = T; el.querySelector('#mv').textContent = mv + ' mV'; el.querySelector('#ad').textContent = raw; el.querySelector('#tc').textContent = tc == null ? '-' : tc.toFixed(1) + ' °C'; el.querySelector('#col').textContent = col;
              el.querySelector('#w').innerHTML = box(whare('<rect x="100" y="130" width="60" height="40" rx="6" fill="' + fill + '" stroke="#003049" stroke-width="3"/><text x="130" y="156" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">' + (tc == null ? '?' : Math.round(tc)) + '</text><text x="200" y="160" font-size="13" font-weight="900">' + T + ' °C</text>') + '<text x="330" y="70" font-size="13" font-weight="900">Code thinks: ' + (tc == null ? 'pick a line' : tc.toFixed(1) + ' °C') + '</text><text x="330" y="100" font-size="13" font-weight="900">Sign: ' + col + '</text>' + (tc != null && Math.abs(tc - T) > 1 ? '<text x="330" y="140" font-size="13" font-weight="900" fill="#C1121F">Off by ' + Math.abs(tc - T).toFixed(1) + ' degrees</text>' : ''), 'Lounge at ' + T + ' degrees, sign ' + col);
              api.hl(f === 'mv' ? [0, 1, 2] : [0]);
              if (f === 'mv' && seen.size === 3) api.done('analogReadMilliVolts() uses the chip\'s own calibration, so the code matches the room, and the sign changes at 18 °C and 24 °C.');
              else if (f === 'uno') api.say('Dividing by 1023 and using 5 V is Uno maths. Here it is hundreds of degrees out.');
              else if (f === 'raw') api.say('Closer, but this chip does not read exactly 3300 mV at 4095, so it is a few degrees too warm. Nana would shiver at a "comfortable" 18.');
            };
            el.querySelector('#T').oninput = (e) => { T = +e.target.value; run(); };
            pick(el, '[data-f]', (b) => { f = b.dataset.f; run(); });
            run();
          } },
        code: ['int mv = analogReadMilliVolts(32);   // calibrated millivolts', 'float tempC = (mv - 500) / 10.0;     // TMP36: 500 mV at 0 °C, 10 mV per degree', 'if (tempC < 18) blue(); else if (tempC <= 24) green(); else amber();'],
        saboteur: { level: 'amber', incident: 'After the Wi-Fi was switched on, the comfort sign went blue and stayed blue, even on a warm afternoon.', should: 'Follow the room temperature.', now: 'Always blue; Serial shows -50.0 °C.',
          steps: { look: ['Follow the TMP36 middle leg to the ESP32.', 'It is on GPIO 4, and the sketch reads GPIO 4.'], measure: ['Meter on the TMP36 middle leg (predict first).', 'About 700 mV: the sensor says 20 °C.'], print: ['Print the reading before and after WiFi.begin().', 'About 700 before; 0 once Wi-Fi is on.'], change: ['Move the sensor to GPIO 32 (ADC1) and change the code.', 'The sign follows the room again.'] },
          options: ['The TMP36 has failed', 'The sensor was moved to GPIO 4, an ADC2 pin, which stops reading when Wi-Fi is on', 'The comfort limits are wrong'], answer: 1, how: '<b>Case closed.</b> Wi-Fi borrows ADC2. Any analog sensor that must work with Wi-Fi goes on ADC1, GPIO 32 to 39.' },
        lock: { type: 'fill', title: 'Code lock 2: degrees from millivolts', task: 'Fill the gaps.', lines: ['int mv = analogReadMilliVolts(___);', 'float tempC = (mv - ___) / 10.0;'], slots: [{ options: ['32', '4', '6'], answer: '32' }, { options: ['500', '5', '0'], answer: '500' }], why: 'GPIO 32 is ADC1, and the TMP36 gives 500 mV at 0 °C.', hint: 'Which ADC still works with Wi-Fi on? What does a TMP36 give at 0 °C?' },
        log: 'CHAPTER 2: IS NANA WARM ENOUGH?\nESP32 ADC: 0 to 4095. Uno maths (x 5.0 / 1023) is far out.\nanalogReadMilliVolts() uses the chip\'s calibration. tempC = (mV - 500) / 10.\nComfort: blue below 18 °C, green 18 to 24, amber above 24.\nSaboteur case: sensor on GPIO 4 (ADC2) stops reading when Wi-Fi is on.\nOne thing I would change: ____',
        remix: 'Average 10 readings (or use a moving average) so the sign does not flicker at exactly 18.0 °C.' },
      /* ---------------- 3 ---------------- */
      { id: 'c3', title: 'A breeze for summer', level: 'amber', badge: 'Breeze maker', badgeColour: C.p,
        story: [['nana', 'In January the whare is like an oven. A gentle breeze would be lovely. Not a hurricane, mind.'], ['sina', 'The fan motor needs about 250 mA. An ESP32 pin gives a few milliamps, at 3.3 V. We need a driver.']],
        predict: { q: 'The kit\'s IRF520 MOSFET needs about 10 V on its gate to switch fully on. The ESP32 gives its gate 3.3 V. What happens?', options: ['It works perfectly', 'It only partly switches on: the fan is weak and the MOSFET warms up', 'It explodes'], answer: 1, explain: 'at 3.3 V the IRF520 is barely past its turn-on threshold, so it acts like a big resistor.' },
        sim: { title: 'Drive the fan', task: 'Try each way of driving the fan. Then choose the one that works at 3.3 V and set a gentle breeze of about half speed.', start: 'Choose a driver.',
          init(el, api) {
            el.innerHTML = '<p><b>Driver:</b></p><div class="row" role="group" aria-label="driver"><button class="btn" data-d="pin">Straight from GPIO 25</button><button class="btn" data-d="irf">IRF520 MOSFET</button><button class="btn" data-d="l293">L293D driver chip</button></div><div class="slab"><label for="D">ledcWrite(FAN_EN, <span id="vd">0</span>)</label></div><input type="range" id="D" min="0" max="255" value="0"><div id="w"></div><div class="readout"><div><small>Fan speed</small><b id="sp">0%</b></div><div><small>Average to the motor</small><b id="av">-</b></div><div><small>Driver</small><b id="dn">-</b></div></div>';
            let d = '', D = 0, ang = 0;
            const VOUT = 5 - 1.4;   /* L293D outputs lose about 1.4 V at this current */
            const run = () => {
              const duty = D / 255;
              const sp = d === 'l293' ? Math.round(duty * 100) : d === 'irf' ? Math.round(duty * 15) : 0;
              el.querySelector('#vd').textContent = D; el.querySelector('#sp').textContent = sp + '%';
              el.querySelector('#av').textContent = d === 'l293' ? 'about ' + (VOUT * duty).toFixed(1) + ' V' : d === 'irf' ? 'low, the MOSFET is half on' : d === 'pin' ? 'about 20 mA is all a pin can give' : '-';
              el.querySelector('#dn').textContent = d === 'l293' ? 'L293D: 3.3 V logic is enough' : d === 'irf' ? 'IRF520: warming up' : d === 'pin' ? 'never do this' : '-';
              ang += sp / 6;
              el.querySelector('#w').innerHTML = box('<g transform="translate(140,110)"><g transform="rotate(' + (ang % 360).toFixed(0) + ')">' + [0, 120, 240].map((a) => '<ellipse cx="0" cy="-34" rx="14" ry="32" fill="' + C.t + '" stroke="#003049" stroke-width="3" transform="rotate(' + a + ')"/>').join('') + '</g><circle r="10" fill="#003049"/></g><text x="280" y="70" font-size="13" font-weight="900">' + (d === 'pin' ? 'Kia tūpato: a pin cannot drive a motor.' : d === 'irf' ? 'Gate at 3.3 V: only partly on.' : d === 'l293' ? 'L293D: ESP32 PWM on EN, 5 V on pin 8.' : 'Choose a driver') + '</text><text x="280" y="100" font-size="13" font-weight="900">Speed ' + sp + '%</text>', 'Fan at ' + sp + ' percent');
              api.hl(d === 'l293' ? [0, 1, 2, 3] : [0]);
              if (d === 'l293' && D >= 110 && D <= 150) api.done('The L293D takes the ESP32\'s 3.3 V signal and switches the 5 V motor supply. ledcWrite of ' + D + ' gives about ' + sp + '%: a gentle breeze.');
              else if (d === 'l293') api.say(sp + '%. Nana wants about half: a gentle breeze.');
            };
            pick(el, '[data-d]', (b) => { d = b.dataset.d; run(); if (d === 'pin') api.say('Never wire a motor to a pin. It needs about 250 mA and a pin gives about 20 mA; the motor\'s kick can also damage the chip.'); if (d === 'irf') api.say('The IRF520 needs about 10 V on its gate. At 3.3 V it is only partly on, so the fan crawls and the MOSFET gets warm.'); });
            el.querySelector('#D').oninput = (e) => { D = +e.target.value; run(); };
            run();
          } },
        code: ['ledcAttach(FAN_EN, 5000, 8);   // ESP32 core 3: 5 kHz PWM, 8 bits (0 to 255)', 'digitalWrite(IN1, HIGH); digitalWrite(IN2, LOW);   // one direction', 'ledcWrite(FAN_EN, 128);   // about half speed', '// L293D: pin 16 = 5 V logic, pin 8 = motor supply, GND shared with the ESP32'],
        saboteur: { level: 'amber', incident: 'On the first hot day the fan did nothing. Serial says the fan is at 128.', should: 'Turn at half speed.', now: 'Silent and still.',
          steps: { look: ['Check every L293D supply pin against the wiring card.', 'Pin 16 (logic) has 5 V. Pin 8 (motor supply) has no wire.'], measure: ['Meter from L293D pin 8 to GND (predict first).', '0 V: the motor side has no power.'], print: ['Serial.println on the duty value.', 'Prints 128: the code is fine.'], change: ['Connect pin 8 to the motor supply.', 'A gentle breeze.'] },
          options: ['The ESP32 PWM is broken', 'The L293D motor supply wire (pin 8) was removed', 'The fan needs a bigger duty'], answer: 1, how: '<b>Case closed.</b> The L293D has two supplies: one for its logic, one for the motor. With pin 8 empty the outputs have nothing to give.' },
        lock: { type: 'fill', title: 'Code lock 3: a gentle breeze', task: 'Fill the gaps.', lines: ['ledcAttach(FAN_EN, ___, 8);', 'ledcWrite(FAN_EN, ___);   // about half speed'], slots: [{ options: ['5000', '1', '9600'], answer: '5000' }, { options: ['128', '255', '12'], answer: '128' }], why: '5 kHz PWM that the L293D can follow, and 128 of 255 is about half.', hint: 'Which number is a PWM frequency in hertz? What is half of 255?' },
        log: 'CHAPTER 3: A BREEZE FOR SUMMER\nNever a motor on a pin. IRF520 needs about 10 V on its gate: at 3.3 V it is only partly on.\nL293D: 3.3 V logic works, pin 16 = 5 V logic, pin 8 = motor supply, GND shared.\nESP32 core 3 PWM: ledcAttach(pin, 5000, 8) then ledcWrite(pin, 0 to 255). 128 is about half.\nSaboteur case: L293D motor supply (pin 8) removed.\nOne thing I would change: ____',
        remix: 'Join chapter 2: map the temperature from 24 °C (off) to 30 °C (full) onto the fan duty.' },
      /* ---------------- 4 ---------------- */
      { id: 'c4', title: 'Nana\'s mood lamp', level: 'amber', badge: 'Colour mixer', badgeColour: '#7b2cbf',
        story: [['nana', 'In the evenings I like a soft warm light, like the sunset over the harbour. In the morning, something calm.'], ['kahu', 'One RGB LED and three PWM channels. Mix the light.']],
        predict: { q: 'You turn on the red and the green parts of an RGB LED fully, and blue off. What colour do you see?', options: ['Brown', 'Yellow', 'Purple'], answer: 1, explain: 'mixing red and green light makes yellow. Light adds; paint takes away.' },
        sim: { title: 'Mix Nana\'s colours', task: 'Mix each colour Nana asks for. Get every channel within 35 of the target.', start: 'Move the three sliders.',
          init(el, api) {
            const TGT = [['Warm sunset glow', [255, 110, 20]], ['Calm morning sea', [0, 160, 160]]];
            el.innerHTML = '<div id="w"></div>' + ['r', 'g', 'b'].map((k, i) => '<div class="slab"><label for="' + k + '">ledcWrite(' + ['RED', 'GREEN', 'BLUE'][i] + ', <span id="v' + k + '">0</span>)</label></div><input type="range" id="' + k + '" min="0" max="255" value="0">').join('') + '<div class="readout"><div><small>Target</small><b id="tg">-</b></div><div><small>Matched</small><b id="mt">0 / 2</b></div><div><small>Red LED current</small><b id="ir">-</b></div></div>';
            const v = { r: 0, g: 0, b: 0 }; let t = 0;
            const run = () => {
              ['r', 'g', 'b'].forEach((k) => el.querySelector('#v' + k).textContent = v[k]);
              const T = TGT[Math.min(t, 1)][1];
              if (t < 2 && Math.abs(v.r - T[0]) <= 35 && Math.abs(v.g - T[1]) <= 35 && Math.abs(v.b - T[2]) <= 35) t++;
              el.querySelector('#tg').textContent = t < 2 ? TGT[t][0] : 'all done';
              el.querySelector('#mt').textContent = t + ' / 2';
              el.querySelector('#ir').textContent = (ma(3.3 - 2.0, 220) * v.r / 255).toFixed(1) + ' mA average';
              const rgb = 'rgb(' + v.r + ',' + v.g + ',' + v.b + ')', T2 = TGT[Math.min(t, 1)][1];
              el.querySelector('#w').innerHTML = box('<circle cx="120" cy="110" r="60" fill="' + rgb + '" stroke="#003049" stroke-width="4"/><text x="120" y="200" text-anchor="middle" font-size="12" font-weight="900">your lamp</text><rect x="260" y="50" width="120" height="120" rx="12" fill="rgb(' + T2.join(',') + ')" stroke="#003049" stroke-width="4"/><text x="320" y="200" text-anchor="middle" font-size="12" font-weight="900">' + (t < 2 ? TGT[t][0] : 'all matched') + '</text>', 'Lamp colour red ' + v.r + ' green ' + v.g + ' blue ' + v.b);
              api.hl([0, 1, 2]);
              if (t === 2) api.done('Sunset is mostly red with some green and a touch of blue; the calm sea is green plus blue with no red. Three PWM channels mix any colour.');
            };
            ['r', 'g', 'b'].forEach((k) => el.querySelector('#' + k).oninput = (e) => { v[k] = +e.target.value; run(); });
            run();
          } },
        code: ['ledcAttach(RED, 5000, 8); ledcAttach(GREEN, 5000, 8); ledcAttach(BLUE, 5000, 8);', 'ledcWrite(RED, 255); ledcWrite(GREEN, 110); ledcWrite(BLUE, 20);   // sunset', '// RGB LED common cathode: long leg to GND. Red 220 Ω; green and blue 100 Ω at 3.3 V'],
        saboteur: { level: 'amber', incident: 'The mood lamp went dark overnight. Every colour command still prints in the Serial Monitor.', should: 'Glow the chosen colour.', now: 'Completely dark.',
          steps: { look: ['Find the longest leg of the RGB LED.', 'It goes to the 3.3 V rail, not GND.'], measure: ['Meter from the long leg to GND (predict first).', 'About 3.3 V. On a common-cathode LED it should be 0 V.'], print: ['Print the three values you send.', '255, 110, 20: the code is fine.'], change: ['Move the long leg to GND.', 'Warm sunset glow.'] },
          options: ['The ESP32 PWM channels are full', 'The common leg was moved from GND to 3.3 V', 'The colours cancel out'], answer: 1, how: '<b>Case closed.</b> The kit\'s RGB LED is common cathode: its long leg must go to GND. On 3.3 V no LED inside can ever be forward biased.' },
        lock: { type: 'fill', title: 'Code lock 4: bright yellow', task: 'Fill the gaps to make bright yellow.', lines: ['ledcWrite(RED, ___);', 'ledcWrite(GREEN, ___);', 'ledcWrite(BLUE, ___);'], slots: [{ options: ['255', '0', '128'], answer: '255' }, { options: ['255', '0', '128'], answer: '255' }, { options: ['255', '0', '128'], answer: '0' }], why: 'Red light plus green light makes yellow, with blue off.', hint: 'Which two colours of light make yellow?' },
        log: 'CHAPTER 4: NANA\'S MOOD LAMP\nThree LEDC PWM channels, 0 to 255 each. Light adds: red + green = yellow.\nAt 3.3 V: red 220 Ω (about 5.9 mA); green and blue need 100 Ω to glow.\nCommon cathode: long leg to GND.\nSaboteur case: common leg moved to 3.3 V.\nOne thing I would change: ____',
        remix: 'Fade slowly from the sunset glow to deep blue over 10 minutes at bedtime, using millis().' },
      /* ---------------- 5 ---------------- */
      { id: 'c5', title: 'Who opened the door?', level: 'amber', badge: 'Whānau watch', badgeColour: C.s,
        story: [['kahu', 'Nana sometimes forgets the back door in winter. A tilt switch on the door, and a message to the whānau phone when it opens at night.'], ['sina', 'Nana\'s Wi-Fi drops out sometimes. The message must still get through.']],
        predict: { q: 'The sketch calls WiFi.begin() only in setup(). The router drops out for 15 s, then comes back. What can happen?', options: ['It always reconnects by itself', 'It may stay offline, and every later alert is lost', 'The ESP32 switches off'], answer: 1, explain: 'automatic reconnecting does not always work. Reliable sketches check WiFi.status() in the loop and reconnect.' },
        sim: { title: 'A night with a dropout', task: 'Run one minute of night with each version. The Wi-Fi drops from 20 s to 35 s, and the door opens four times. Get all four alerts to the whānau.', start: 'Choose a version, then run.',
          init(el, api) {
            const DOOR = [10, 28, 40, 52], DOWN = [20, 35];
            const V = { a: 'WiFi.begin() in setup only', b: 'reconnect in the loop, send now or never', c: 'reconnect in the loop, keep alerts until sent' };
            el.innerHTML = '<div class="row" role="group" aria-label="version">' + Object.keys(V).map((k) => '<button class="btn" data-v="' + k + '">' + V[k] + '</button>').join('') + '</div><div class="row"><button class="btn pri" id="run">Run 60 seconds</button></div><div id="w"></div><div class="readout"><div><small>Door opened</small><b id="op">-</b></div><div><small>Alerts that arrived</small><b id="snt">-</b></div></div>';
            let v = '', busy = false;
            const plan = (ver) => DOOR.map((t) => { const down = t >= DOWN[0] && t < DOWN[1]; if (ver === 'a') return t < DOWN[0] ? t : null; if (ver === 'b') return down ? null : t; return down ? DOWN[1] + 1 : t; });
            const draw = (s, arr) => { el.querySelector('#w').innerHTML = box('<rect x="' + (20 + DOWN[0] / 60 * 520) + '" y="60" width="' + ((DOWN[1] - DOWN[0]) / 60 * 520) + '" height="60" fill="#fde2e4"/><text x="' + (24 + DOWN[0] / 60 * 520) + '" y="55" font-size="11" font-weight="800">Wi-Fi down</text><path d="M20 120 H540" stroke="#003049" stroke-width="3"/><path d="M' + (20 + s / 60 * 520).toFixed(0) + ' 60 V130" stroke="' + C.p + '" stroke-width="3"/>' + DOOR.filter((t) => t <= s).map((t, i) => '<circle cx="' + (20 + t / 60 * 520).toFixed(0) + '" cy="120" r="9" fill="' + (arr[i] != null && arr[i] <= s ? C.t : arr[i] == null ? C.r : '#ffd37a') + '" stroke="#003049" stroke-width="2"/>').join('') + '<text x="20" y="180" font-size="12" font-weight="800">teal = alert arrived, red = lost, yellow = waiting to send</text>', 'One minute of night'); };
            pick(el, '[data-v]', (b) => { v = b.dataset.v; api.hl(v === 'a' ? [0] : v === 'b' ? [0, 1, 3] : [0, 1, 2, 3]); api.say('Version chosen. Press Run.'); });
            el.querySelector('#run').onclick = () => {
              if (!v) { api.say('Choose a version first.'); return; } if (busy) return;
              busy = true; const arr = plan(v); let s = 0;
              const tm = setInterval(() => { s++; draw(s, arr);
                el.querySelector('#op').textContent = DOOR.filter((t) => t <= s).length; el.querySelector('#snt').textContent = arr.filter((x) => x != null && x <= s).length;
                if (s === 60) { clearInterval(tm); busy = false; const n = arr.filter((x) => x != null).length;
                  if (n === 4) api.done('4 of 4. The loop reconnects after the dropout, and the 28 s alert waited and was sent at 36 s.');
                  else api.say(n + ' of 4. ' + (v === 'a' ? 'After the dropout the sketch never reconnected.' : 'It reconnected, but the alert during the dropout was thrown away.')); } }, 25);
            };
            draw(0, []);
          } },
        code: ['if (WiFi.status() != WL_CONNECTED) WiFi.reconnect();', 'if (doorOpened()) saveAlert();          // keep it until sent', 'if (WiFi.status() == WL_CONNECTED && alertWaiting()) sendOldestAlert();', 'pinMode(TILT, INPUT_PULLUP);   // tilt switch on GPIO 27, to GND'],
        saboteur: { level: 'red', incident: 'Last night the whānau phone got 31 "door open" alerts. The back door was locked all night.', should: 'Alert only when the door really opens.', now: 'Random alerts all night.',
          steps: { look: ['Read the tilt pin in the sketch and on the board.', 'TILT = 35, with pinMode(TILT, INPUT_PULLUP).'], measure: ['Meter on GPIO 35 with the door shut (predict first).', 'It drifts, not a steady 3.3 V.'], print: ['Serial.println(digitalRead(35)) with the door shut.', 'A random mix of 0 and 1.'], change: ['Move the tilt switch to GPIO 27, which has a real pull-up.', 'Steady, and alerts only for real.'] },
          options: ['Someone kept opening the door', 'GPIO 35 has no internal pull-up, so INPUT_PULLUP did nothing and the pin floated', 'The Wi-Fi sent the alert many times'], answer: 1, how: '<b>Case closed.</b> GPIO 34 to 39 have no internal pull-ups. Use another pin, or add a 10 kΩ pull-up to 3.3 V.' },
        lock: { type: 'fill', title: 'Code lock 5: never miss the door', task: 'Fill the gaps.', lines: ['if (WiFi.status() != ___) WiFi.reconnect();', 'pinMode(TILT, ___);   // GPIO 27'], slots: [{ options: ['WL_CONNECTED', 'HIGH', 'true'], answer: 'WL_CONNECTED' }, { options: ['INPUT_PULLUP', 'INPUT', 'OUTPUT'], answer: 'INPUT_PULLUP' }], why: 'Check the Wi-Fi state every loop, and give the tilt switch a pull-up on a pin that has one.', hint: 'What does WiFi.status() say when all is well? What stops a pin floating?' },
        log: 'CHAPTER 5: WHO OPENED THE DOOR?\nsetup()-only Wi-Fi: 1 of 4 alerts. Reconnect but send-or-drop: 3 of 4. Reconnect and keep until sent: 4 of 4.\nTilt switch to GND with INPUT_PULLUP on GPIO 27. GPIO 34 to 39 have no pull-ups.\nPrivacy: alerts only to the whānau, no camera.\nSaboteur case: tilt on GPIO 35, pin floated.\nOne thing I would change: ____',
        remix: 'Only alert between 10 pm and 6 am, and send one "all quiet" message each morning.' },
      /* ---------------- 6 ---------------- */
      { id: 'c6', title: 'A sensor that sleeps all winter (boss)', level: 'red', badge: 'Winter guardian', badgeColour: C.r,
        story: [['nana', 'I do not want wires across my hallway. Can the hall sensor run on batteries?'], ['sina', 'Three AA batteries, about 2000 mAh. It must last the whole winter term, about 90 days, and send a reading at least every 10 minutes.']],
        predict: { q: 'Awake with Wi-Fi, the ESP32 draws about 120 mA. Left awake all the time on 2000 mAh, how long would it last?', options: ['About 17 hours', 'About 3 months', 'About a year'], answer: 0, explain: '2000 mAh / 120 mA is about 17 hours. Staying awake is hopeless on batteries.' },
        sim: { title: 'Make the batteries last', task: 'Choose how the sensor waits, how often it wakes, and how fast it joins Wi-Fi. Reach at least 90 days, with a reading at least every 10 minutes.', start: 'Start with the settings.',
          init(el, api) {
            el.innerHTML = '<p><b>Between readings:</b></p><div class="row" role="group" aria-label="mode"><button class="btn" data-mo="on">Stay awake, delay()</button><button class="btn" data-mo="sleep">Deep sleep</button></div><p><b>Wake every:</b></p><div class="row" role="group" aria-label="interval"><button class="btn" data-i="1">1 minute</button><button class="btn" data-i="10">10 minutes</button><button class="btn" data-i="30">30 minutes</button></div><p><b>Joining Wi-Fi takes:</b></p><div class="row" role="group" aria-label="awake time"><button class="btn" data-a="5">5 s (DHCP)</button><button class="btn" data-a="2">2 s (static IP)</button></div><div id="w"></div><div class="readout"><div><small>Average current</small><b id="avg">-</b></div><div><small>Battery life</small><b id="life">-</b></div></div>';
            let mo = 'on', iv = 10, aw = 5;
            const AWAKE = 120, SLEEP = 0.01, CAP = 2000;   /* mA, mA, mAh */
            const run = () => {
              const T = iv * 60, avg = mo === 'on' ? 100 : (aw * AWAKE + (T - aw) * SLEEP) / T, days = CAP / avg / 24;
              el.querySelector('#avg').textContent = avg.toFixed(2) + ' mA'; el.querySelector('#life').textContent = Math.round(days) + (Math.round(days) === 1 ? ' day' : ' days');
              const pct = Math.min(1, days / 120);
              el.querySelector('#w').innerHTML = box('<text x="20" y="34" font-size="13" font-weight="900">Battery life against a 90 day winter term</text><rect x="20" y="50" width="520" height="30" rx="6" fill="#eef2f7" stroke="#003049" stroke-width="2"/><rect x="20" y="50" width="' + Math.round(520 * pct) + '" height="30" rx="6" fill="' + (days >= 90 ? C.t : C.r) + '"/><path d="M' + (20 + 520 * 0.75) + ' 44 V86" stroke="#003049" stroke-width="3" stroke-dasharray="4 3"/><text x="' + (20 + 520 * 0.75 - 40) + '" y="100" font-size="11" font-weight="800">90 days</text><text x="20" y="140" font-size="13" font-weight="900">' + (mo === 'on' ? 'Awake all the time (Wi-Fi on, about 100 mA average)' : 'Awake ' + aw + ' s at 120 mA, then asleep at 0.01 mA, every ' + iv + ' min') + '</text>', 'Battery life ' + Math.round(days) + ' days');
              api.hl(mo === 'sleep' ? [0, 1, 2, 3, 4] : [5]);
              if (mo === 'sleep' && iv <= 10 && days >= 90) api.done('About ' + Math.round(days) + ' days: deep sleep, a reading every ' + iv + ' minutes, and a fast static-IP join. Every second awake costs as much as 3 hours asleep.');
              else if (mo === 'sleep' && iv > 10) api.say('That lasts, but the whānau want a reading at least every 10 minutes.');
              else if (mo === 'sleep') api.say(Math.round(days) + ' days. Not the whole term yet. What makes each wake shorter?');
            };
            pick(el, '[data-mo]', (b) => { mo = b.dataset.mo; run(); });
            pick(el, '[data-i]', (b) => { iv = +b.dataset.i; run(); });
            pick(el, '[data-a]', (b) => { aw = +b.dataset.a; run(); });
            run();
          } },
        code: ['// power: 3 x AA (about 4.5 V) goes to the VIN (5V) pin and GND only, never to 3V3 or a GPIO pin', 'RTC_DATA_ATTR int wakes = 0;     // survives deep sleep', 'void setup() {', '  wakes++;  sendReading(wakes);   // static IP: joins in about 2 s', '  esp_sleep_enable_timer_wakeup(600ULL * 1000000);   // 10 min in microseconds', '  esp_deep_sleep_start(); }', '// old: loop() { sendReading(); delay(600000); }   // awake all the time'],
        saboteur: { level: 'red', incident: 'The whānau dashboard says the hall sensor has woken up exactly once, every single time.', should: 'Count up: wake 1, 2, 3...', now: 'Always "wake 1".',
          steps: { look: ['Read the line that makes the counter.', 'It says int wakes = 0; with nothing in front.'], measure: ['Check the battery current pattern.', 'Short bursts, then about 0.01 mA: the sleeping works.'], print: ['Serial.println(wakes) after waking.', 'Prints 1 every time.'], change: ['Write RTC_DATA_ATTR int wakes = 0;', 'Wake 1, 2, 3...'] },
          options: ['The ESP32 never really sleeps', 'The counter lost RTC_DATA_ATTR, so it is wiped in deep sleep and starts from 0 each wake', 'Wi-Fi resets the counter'], answer: 1, how: '<b>Case closed.</b> Deep sleep switches off normal memory. Only RTC_DATA_ATTR variables stay in the little RTC memory that stays awake.' },
        lock: { type: 'order', title: 'Code lock 6: sleep all winter', task: 'Put the sketch in order.', lines: ['RTC_DATA_ATTR int wakes = 0;', 'void setup() {', 'wakes++;', 'sendReading(wakes);', 'esp_sleep_enable_timer_wakeup(600ULL * 1000000);', 'esp_deep_sleep_start(); }'], shuffle: [4, 1, 5, 2, 0, 3], why: 'Keep the counter in RTC memory, wake, count, send, set the alarm, sleep.', hint: 'The variable lives outside setup(). The very last thing is going to sleep.' },
        log: 'CHAPTER 6: A SENSOR THAT SLEEPS ALL WINTER\nPower: 3 x AA to VIN and GND only (never 3V3 or a pin).\nAwake all the time: under 1 day on 2000 mAh.\nDeep sleep, wake every 10 min, 5 s awake (DHCP): about 83 days. 2 s awake (static IP): about 203 days.\nRTC_DATA_ATTR keeps a variable through deep sleep.\nLimit: a dev board\'s USB chip and regulator draw more; long-life sensors use a bare module.\nSaboteur case: counter without RTC_DATA_ATTR.\nOne thing I would change: ____',
        remix: 'Add the door tilt switch as a wake-up source (esp_sleep_enable_ext0_wakeup on an RTC pin) so it wakes the moment the door opens.' },
    ],
  };
})();
