/*META{"folder":"y10t2-whare-that-cares/","title":"Te Whare Atamai 2: Year 10 Term 2","description":"Year 10 ESP32 story lab: the whare that cares. A 16 x 2 LCD on a 3.3 V board, real NZ time with daylight saving, a 4N35 optocoupler safe switch, smoothing noisy readings, a private whanau dashboard and a 7-day soak test.","theme":{"bg":"#FDF0D5","panel":"#ffffff","ink":"#003049","muted":"#2d4a5e","brand":"#F4A261","brandInk":"#003049","a1":"#00798C","a2":"#F4A261","a3":"#C1121F","line":"#f0dcc0","bar":"#9fd8df","simBg":"#fff8ec","link":"#003049","focus":"#00798C","bubble":"#ffffff"}}META*/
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

  const lcdBox = (rows) => box('<rect x="60" y="40" width="440" height="130" rx="10" fill="#2d6a4f" stroke="#003049" stroke-width="4"/>' + rows.map((r, y) => r.split('').map((ch, x) => '<rect x="' + (76 + x * 26) + '" y="' + (60 + y * 50) + '" width="22" height="40" rx="2" fill="#95d5b2"/><text x="' + (87 + x * 26) + '" y="' + (89 + y * 50) + '" text-anchor="middle" font-family="monospace" font-size="20" font-weight="900" fill="#081c15">' + (ch === ' ' ? '' : ch.replace('<', '&lt;')) + '</text>').join('')).join(''), 'LCD shows: ' + rows.join(' / '));

  window.TERM = {
    id: 'y10t2', short: 'Whare that cares', tag: 'Year 10 · Term 2 · ESP32', title: 'Te Whare Atamai 2: the whare that cares',
    footer: '© 2026 Parminder Singh. All rights reserved.',
    people, saboteurReporter: 'ana',
    hook: 'Winter is coming to Nana Huia\'s whare. Last term you gave it a brain. Now it needs to <b>care</b>: show Nana what is happening, follow her day, switch things safely, and run for a whole week without a hiccup. The whānau will check in from their phones. And the night-time tampering has not stopped.',
    art: '<svg viewBox="0 0 400 300" role="img" aria-label="Nana\'s whare at night with a wall display, a clock, a phone dashboard and Bubbles the talking jug"><rect width="400" height="300" rx="18" fill="#003049"/><circle cx="330" cy="50" r="20" fill="#fdf0d5"/><rect x="0" y="250" width="400" height="50" fill="#2d6a4f"/><path d="M60 140 L200 50 L340 140" fill="' + C.r + '" stroke="#fdf0d5" stroke-width="4"/><rect x="80" y="138" width="240" height="112" fill="' + C.c + '" stroke="#fdf0d5" stroke-width="4"/><rect x="100" y="160" width="90" height="34" rx="4" fill="#2d6a4f"/><text x="145" y="182" text-anchor="middle" font-family="monospace" font-size="13" font-weight="900" fill="#95d5b2">19.5 C</text><circle cx="240" cy="180" r="22" fill="#fff" stroke="#003049" stroke-width="4"/><path d="M240 180 V164 M240 180 L252 186" stroke="#003049" stroke-width="3"/><rect x="40" y="190" width="30" height="52" rx="6" fill="' + C.p + '" stroke="#fdf0d5" stroke-width="3"/><g transform="translate(290,222) scale(.45)">' + jugBody(1) + '</g></svg>',
    brief: [['nana', 'That clever house of yours is lovely, moko. But I cannot read the little lights. Can it just tell me, in words? And keep me warm in the morning without cooking me at night.'], ['sina', 'This term: a wall display, real time from the internet, a safe switch, steadier readings, a dashboard for the whānau, and a week-long test.'], ['ana', 'Still here next door, still writing things down. Things keep going wrong at night.']],
    safety: 'USB and AA or 9 V batteries only, never mains. The ESP32 is a 3.3 V chip: the LCD\'s RW pin always goes to GND so the screen can never send 5 V back into it. The optocoupler keeps the 9 V side apart from the ESP32. The dashboard stays on the home Wi-Fi, behind a password.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on <a href="teacher.html">teacher.html</a>.',
    project: {"title": "A connected helper that runs for a week", "who": "sina", "client": "your Te Whare Atamai client, or a new one", "brief": "Turn your device into a connected helper: a display, a private dashboard, and a 7-day reliability test with real data.", "constraints": ["A display and a home-Wi-Fi-only dashboard with a password", "Logs free memory and restarts every hour", "No passwords in code you share"], "criteria": ["7 days with no restart (or every restart explained and fixed)", "Your graphs show the readings are steady and honest", "Your client can read the display from across the room"], "avoid": "Never open a port on the router. No String building in long-running code."},
    comics: [
      { id: 'lcd4bit', back: 1, title: 'Ira delivers letters to the LCD', note: 'This comic follows the signals from the ESP32 to the LCD. The LCD runs on 5 V; the ESP32 only ever sends it 3.3 V signals.', panels: [
        [panel('<rect width="240" height="140" fill="#fff4cc"/>' + iraAt(50, 70) + '<rect x="110" y="45" width="110" height="40" rx="4" fill="#2d6a4f"/><text x="165" y="71" text-anchor="middle" font-family="monospace" font-size="14" font-weight="900" fill="#95d5b2">KIA ORA</text>'), 'Ira: "Nana wants words, not blinking lights. How does an ESP32 send a letter to a screen?"'],
        [panel('<rect width="240" height="140" fill="#e0f2f1"/><text x="10" y="40" font-size="12" font-weight="900">"K" = 0100 1011</text><text x="10" y="70" font-size="12" font-weight="900">first 0100, then 1011</text>'), 'Every letter is 8 bits. With 4 data wires (D4 to D7), the LCD takes each letter in two halves.'],
        [panel('<rect width="240" height="140" fill="#fde2e4"/><text x="10" y="40" font-size="12" font-weight="900">RS: letter or command?</text><text x="10" y="70" font-size="12" font-weight="900">E: "now read it!"</text>'), 'RS says "this is a letter" or "this is a command". A short pulse on E says "read the wires now".'],
        [panel('<rect width="240" height="140" fill="#ede9fe"/><text x="10" y="40" font-size="12" font-weight="900">RW to GND = write only</text><text x="10" y="70" font-size="12" font-weight="900">the LCD never talks back</text>'), 'Kia tūpato: RW goes to GND. Then the LCD only listens and never pushes its 5 V back into the 3.3 V ESP32.'],
        [panel('<rect width="240" height="140" fill="#fff"/><text x="10" y="40" font-size="12" font-weight="900">LCD needs above 2.2 V</text><text x="10" y="70" font-size="12" font-weight="900">for a HIGH: 3.3 V is fine</text>'), 'The numbers: the LCD counts anything above about 2.2 V as HIGH, so the ESP32\'s 3.3 V signals are understood.'],
        [panel('<rect width="240" height="140" fill="#dbeafe"/><text x="10" y="40" font-size="12" font-weight="900">setCursor(0, 1)</text><text x="10" y="70" font-size="12" font-weight="900">column 0, row 1 (second row)</text>'), 'Rows and columns count from 0. setCursor(0, 1) is the start of the second row.'],
        [panel('<rect width="240" height="140" fill="#f1f5f9"/><text x="20" y="60" font-size="12" font-weight="800">Ira does not carry letters;</text><text x="20" y="84" font-size="12" font-weight="800">voltage levels do.</text>'), 'Where the story breaks: no electron rides to the screen. The message is the pattern of HIGH and LOW voltages.'],
      ], turn: { q: 'Why does the LCD\'s RW pin go to GND on the ESP32?', options: ['So the LCD only listens and never sends 5 V back into the 3.3 V pins', 'To make the screen brighter', 'To save code'], answer: 0, panel: 4, yes: 'Yes. Write-only means the 5 V screen can never drive the ESP32\'s pins.' } },
      { id: 'opto', back: 3, title: 'Ira jumps the light gap', note: 'This comic shows conventional current, from + to -. A 4N35 has an infrared LED and a phototransistor in one chip, with no wire between them.', panels: [
        [panel('<rect width="240" height="140" fill="#fff4cc"/>' + iraAt(50, 70) + '<rect x="120" y="45" width="90" height="50" rx="6" fill="#111"/><text x="165" y="76" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">4N35</text>'), 'Ira: "I live on the 3.3 V side. Sina says I must switch a 9 V light without ever touching it. Impossible?"'],
        [panel('<rect width="240" height="140" fill="#fde2e4"/><text x="10" y="40" font-size="12" font-weight="900">pin 1: IR LED +</text><text x="10" y="70" font-size="12" font-weight="900">pin 2: IR LED -</text><text x="10" y="100" font-size="12" font-weight="900">pins 4, 5: the light switch</text>'), 'Inside the chip: an infrared LED on one side, a light-sensitive transistor on the other, and a clear gap between them.'],
        [panel('<rect width="240" height="140" fill="#ede9fe"/><text x="10" y="40" font-size="12" font-weight="900">IR LED drops about 1.2 V</text><text x="10" y="70" font-size="12" font-weight="900">(3.3 - 1.2) / 220 = 9.5 mA</text>'), 'The numbers: the IR LED drops about 1.2 V. Through 220 Ω: (3.3 - 1.2) / 220 = 9.5 mA. Safe and bright.'],
        [panel('<rect width="240" height="140" fill="#0b1d3a"/><path d="M60 70 H180" stroke="#ff5d8f" stroke-width="6" stroke-dasharray="10 8"/><text x="40" y="120" font-size="12" font-weight="900" fill="#fff">invisible light crosses the gap</text>'), 'The LED shines infrared light across the gap. Your eyes cannot see it, but the phototransistor can.'],
        [panel('<rect width="240" height="140" fill="#e0f2f1"/><text x="10" y="40" font-size="12" font-weight="900">phototransistor turns on</text><text x="10" y="70" font-size="12" font-weight="900">9 V light: (9 - 2) / 1000 = 7 mA</text>'), 'The phototransistor turns on and lets the 9 V side flow: 7 mA through the beacon LED and its 1 kΩ.'],
        [panel('<rect width="240" height="140" fill="#fff"/><text x="10" y="40" font-size="12" font-weight="900">no wire, no shared GND</text><text x="10" y="70" font-size="12" font-weight="900">= isolation</text>'), 'No wire and no shared ground join the two sides. A fault on the 9 V side cannot reach the ESP32.'],
        [panel('<rect width="240" height="140" fill="#f1f5f9"/><text x="20" y="60" font-size="12" font-weight="800">Ira never crosses;</text><text x="20" y="84" font-size="12" font-weight="800">only light does.</text>'), 'Where the story breaks: no electron jumps the gap. Light carries the message, and new electrons move on the other side.'],
      ], turn: { q: 'How does the signal cross the gap inside a 4N35?', options: ['Through a tiny wire', 'As infrared light', 'By magnetism'], answer: 1, panel: 4, yes: 'Yes. An infrared LED shines on a phototransistor, so the two sides never touch.' } },
    ],
    chapters: [
      /* ---------------- 1 ---------------- */
      { id: 'c1', title: 'Words on the wall', level: 'green', badge: 'Sign writer', badgeColour: C.t, comic: 'lcd4bit',
        story: [['nana', 'I cannot tell blue from teal in the dark, moko. Just write it on the wall for me.'], ['kahu', 'A 16 x 2 LCD by the light switch. Top row: the temperature. Bottom row: what the fan is doing.']],
        predict: { q: 'On a 16 x 2 LCD, where does lcd.setCursor(0, 1) put the next text?', options: ['Start of the top row', 'Start of the second row', 'Column 1 of the top row'], answer: 1, explain: 'columns and rows count from 0, so (0, 1) is column 0 of row 1, the second row.' },
        sim: { title: 'Write Nana\'s display', task: 'Choose how the temperature is printed and where the second line goes. Make it read "Lounge 19.5 C" on top and "Fan off" underneath.', start: 'Choose a print style and a cursor.',
          init(el, api) {
            el.innerHTML = '<div id="w"></div><p><b>Top row: lcd.print(temp, ...)</b></p><div class="row" role="group" aria-label="decimals"><button class="btn" data-dp="2">lcd.print(temp)</button><button class="btn" data-dp="1">lcd.print(temp, 1)</button><button class="btn" data-dp="0">lcd.print(temp, 0)</button></div><p><b>Before "Fan off": lcd.setCursor(...)</b></p><div class="row" role="group" aria-label="cursor"><button class="btn" data-c="0,1">setCursor(0, 1)</button><button class="btn" data-c="1,0">setCursor(1, 0)</button><button class="btn" data-c="16,0">setCursor(16, 0)</button></div><div class="readout"><div><small>Top row</small><b id="r0">-</b></div><div><small>Bottom row</small><b id="r1">-</b></div></div>';
            const T = 19.5; let p = '2', c = '';
            const fmt = (v, d) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d);
            const run = () => {
              const rows = [Array(40).fill(' '), Array(40).fill(' ')];
              const put = (s, x, y) => s.split('').forEach((ch, i) => { if (x + i < 40) rows[y][x + i] = ch; });
              put('Lounge ' + fmt(T, +p) + ' C', 0, 0);
              if (c) { const [x, y] = c.split(',').map(Number); put('Fan off', x, y); }
              const vis = rows.map((r) => r.slice(0, 16).join(''));
              el.querySelector('#r0').textContent = vis[0].trim() || '(empty)'; el.querySelector('#r1').textContent = vis[1].trim() || '(empty)';
              el.querySelector('#w').innerHTML = lcdBox(vis);
              api.hl([0, 1].concat(c ? [2, 3] : []));
              if (p === '1' && c === '0,1') api.done('lcd.print(temp, 1) gives one decimal, and setCursor(0, 1) starts the second row. Nana can read it from the doorway.');
              else if (c === '1,0') api.say('Row 0 is the top row, so "Fan off" wrote over the temperature.');
              else if (c === '16,0') api.say('Column 16 is past the edge of a 16-character screen. The words went into memory you cannot see.');
              else if (p === '2') api.say('lcd.print(temp) prints two decimals by default. Nana wants it simpler.');
              else if (p === '0') api.say('No decimals rounds 19.5 up to 20. Nana wants the half degree.');
            };
            pick(el, '[data-dp]', (b) => { p = b.dataset.dp; run(); });
            pick(el, '[data-c]', (b) => { c = b.dataset.c; run(); });
            run();
          } },
        code: ['LiquidCrystal lcd(19, 23, 18, 17, 16, 15);   // RS, E, D4 to D7 (RW to GND)', 'lcd.begin(16, 2);  lcd.print("Lounge "); lcd.print(temp, 1); lcd.print(" C");', 'lcd.setCursor(0, 1);   // column 0, second row', 'lcd.print("Fan off");'],
        saboteur: { level: 'green', incident: 'This morning the wall display showed only a row of solid dark blocks. Nana could not read anything.', should: 'Show the temperature and the fan.', now: 'Top row of solid blocks, no words.',
          steps: { look: ['Find the contrast potentiometer next to the LCD.', 'Its knob is turned all the way to one end.'], measure: ['Meter from LCD pin 3 (V0) to GND (predict first).', 'About 0 V: maximum contrast, so every dot is dark.'], print: ['Serial.println(temp) in the loop.', 'The temperature prints: the code is fine.'], change: ['Turn the potentiometer slowly until the letters appear.', 'Clear words again.'] },
          options: ['The LCD library is missing', 'The contrast potentiometer was turned to the end', 'The ESP32 cannot drive LCDs'], answer: 1, how: '<b>Case closed.</b> Solid blocks on the top row mean power is on but the contrast is wrong. Turn the potentiometer before blaming the code.' },
        lock: { type: 'fill', title: 'Code lock 1: Nana\'s second line', task: 'Fill the gaps.', lines: ['lcd.print(temp, ___);   // one decimal', 'lcd.setCursor(___, ___);   // start of the second row'], slots: [{ options: ['1', '2', '16'], answer: '1' }, { options: ['0', '1', '16'], answer: '0' }, { options: ['1', '0', '2'], answer: '1' }], why: 'One decimal place, then column 0 of row 1.', hint: 'Rows and columns start counting at 0.' },
        log: 'CHAPTER 1: WORDS ON THE WALL\n16 x 2 LCD, 4 data wires, RW to GND (write only, protects the 3.3 V ESP32).\nlcd.print(temp, 1) for one decimal. setCursor(0, 1) = second row.\nSaboteur case: contrast potentiometer turned to the end (solid blocks).\nOne thing I would change: ____',
        remix: 'Make the second row change every 3 seconds: fan, door, then the time.' },
      /* ---------------- 2 ---------------- */
      { id: 'c2', title: 'Warm mornings, cool nights', level: 'green', badge: 'Time keeper', badgeColour: C.p,
        story: [['nana', 'Warm when I get up at 7, warm through the evening, then cooler while I sleep. My doctor says 18 or more in the day.'], ['sina', 'The ESP32 has no clock battery. It gets the time from the internet, but it needs to know it is in Aotearoa.']],
        predict: { q: 'configTime(0, 0, "pool.ntp.org") with no time zone. In Auckland in December, the ESP32\'s clock reads...', options: ['NZ time', '13 hours behind NZ time (UTC)', 'Always midnight'], answer: 1, explain: 'with no time zone it keeps UTC. In December New Zealand is on daylight time, UTC + 13.' },
        sim: { title: 'Follow Nana\'s day', task: 'Choose how the clock is set. Then check 7 am is the warm target (20 °C) and 11 pm the night target (16 °C), with the code\'s clock matching the real time.', start: 'Choose a time setting, then move the clock.',
          init(el, api) {
            el.innerHTML = '<p><b>Clock set with:</b></p><div class="row" role="group" aria-label="time zone"><button class="btn" data-z="utc">configTime(0, 0, ...)</button><button class="btn" data-z="nz12">configTime(12 * 3600, 0, ...)</button><button class="btn" data-z="posix">configTzTime("NZST-12NZDT,M9.5.0,M4.1.0/3", ...)</button></div><div class="slab"><label for="H">Real NZ time in December: <span id="vh">7</span>:00</label></div><input type="range" id="H" min="0" max="23" value="7"><div id="w"></div><div class="readout"><div><small>Code thinks it is</small><b id="ch">-</b></div><div><small>Target</small><b id="tg">-</b></div></div>';
            let z = '', H = 7; const seen = new Set();
            const run = () => {
              const ch = z === 'utc' ? (H - 13 + 24) % 24 : z === 'nz12' ? (H - 1 + 24) % 24 : z === 'posix' ? H : null;
              const tg = ch == null ? null : (ch >= 7 && ch < 22 ? 20 : 16);
              const right = H >= 7 && H < 22 ? 20 : 16;
              if (z === 'posix') seen.add(right === 20 ? 'day' : 'night');
              el.querySelector('#vh').textContent = H; el.querySelector('#ch').textContent = ch == null ? '-' : String(ch).padStart(2, '0') + ':00'; el.querySelector('#tg').textContent = tg == null ? '-' : tg + ' °C';
              el.querySelector('#w').innerHTML = box('<circle cx="110" cy="110" r="80" fill="#fff" stroke="#003049" stroke-width="5"/><path d="M110 110 L' + (110 + 50 * Math.sin(H / 12 * Math.PI * 2)).toFixed(0) + ' ' + (110 - 50 * Math.cos(H / 12 * Math.PI * 2)).toFixed(0) + '" stroke="#003049" stroke-width="6"/><text x="230" y="70" font-size="14" font-weight="900">Real time ' + H + ':00</text><text x="230" y="100" font-size="14" font-weight="900">Code: ' + (ch == null ? '?' : ch + ':00') + '</text><text x="230" y="130" font-size="14" font-weight="900" fill="' + (tg != null && tg !== right ? '#C1121F' : '#00798C') + '">Heating target ' + (tg == null ? '?' : tg + ' °C') + (tg != null && tg !== right ? ' (wrong!)' : '') + '</text>', 'Clock at ' + H + ' hours');
              api.hl(z === 'posix' ? [0, 1, 2] : [0]);
              if (z === 'posix' && seen.size === 2) api.done('The POSIX time zone string knows New Zealand: UTC + 12 in winter and + 13 from the last Sunday in September to the first Sunday in April. The heating follows Nana\'s real day.');
              else if (z === 'utc') api.say('UTC: the code is 13 hours behind. Nana\'s heater would warm the house at 8 pm and cool it at breakfast.');
              else if (z === 'nz12') api.say('Close, but a fixed + 12 forgets daylight saving. All summer the schedule is an hour out.');
            };
            pick(el, '[data-z]', (b) => { z = b.dataset.z; run(); });
            el.querySelector('#H').oninput = (e) => { H = +e.target.value; run(); };
            run();
          } },
        code: ['configTzTime("NZST-12NZDT,M9.5.0,M4.1.0/3", "pool.ntp.org");   // NZ time with daylight saving', 'struct tm now;  if (!getLocalTime(&now)) return;   // no time yet: do nothing', 'int target = (now.tm_hour >= 7 && now.tm_hour < 22) ? 20 : 16;'],
        saboteur: { level: 'amber', incident: 'Every time the power flickers, the heater runs flat out for a minute. Ana saw the display say 1 January 1970.', should: 'Wait for the real time before deciding anything.', now: 'Acts on a 1970 clock for the first moments after start-up.',
          steps: { look: ['Read the line that gets the time.', 'getLocalTime(&now) is called, but its answer is never checked.'], measure: ['Time how long after start-up the display shows the right time.', 'A few seconds: until Wi-Fi joins and NTP answers.'], print: ['Serial.println(getLocalTime(&now)) at start-up.', '0 (false) for the first few seconds.'], change: ['Add: if (!getLocalTime(&now)) return;', 'The heater waits for the real time.'] },
          options: ['The ESP32 battery is flat', 'The code never checks whether getLocalTime() succeeded, so it uses a blank 1970 clock', 'NTP servers are down'], answer: 1, how: '<b>Case closed.</b> Until NTP answers there is no real time. Check getLocalTime() and do nothing until it says true.' },
        lock: { type: 'order', title: 'Code lock 2: real time, the right way', task: 'Put the start-up in order.', lines: ['WiFi.begin(ssid, pass);', 'while (WiFi.status() != WL_CONNECTED) delay(100);', 'configTzTime(TZ_NZ, "pool.ntp.org");', 'if (getLocalTime(&now)) showTime(now);'], shuffle: [2, 0, 3, 1], why: 'Join Wi-Fi, wait for it, ask NTP with the NZ time zone, then use the time only once it has arrived.', hint: 'You cannot ask the internet for the time before you are on the internet.' },
        log: 'CHAPTER 2: WARM MORNINGS, COOL NIGHTS\nNo time zone = UTC (13 h behind NZ in December). Fixed + 12 forgets daylight saving.\nconfigTzTime("NZST-12NZDT,M9.5.0,M4.1.0/3", "pool.ntp.org"). Day target 20 °C (7 am to 10 pm), night 16 °C.\nSaboteur case: getLocalTime() not checked, so a 1970 clock at start-up.\nOne thing I would change: ____',
        remix: 'Add a weekend setting: warm from 8 am on Saturday and Sunday.' },
      /* ---------------- 3 ---------------- */
      { id: 'c3', title: 'A safe switch', level: 'amber', badge: 'Isolation expert', badgeColour: '#7b2cbf',
        story: [['sina', 'Nana wants a bright warning light by the back door. It runs on its own 9 V battery.'], ['kahu', 'The ESP32 must switch it without the 9 V ever touching its 3.3 V pins. A 4N35 optocoupler does that with light.']],
        predict: { q: 'Inside a 4N35 optocoupler, how does the signal get from one side to the other?', options: ['Through a tiny wire', 'As infrared light', 'By magnetism'], answer: 1, explain: 'an infrared LED shines on a phototransistor across a gap, so the two circuits never touch.' },
        sim: { title: 'Wire the safe switch', task: 'Choose the resistor for the 4N35\'s IR LED, and decide whether the two grounds should be joined. Light the 9 V beacon while keeping the sides apart.', start: 'Choose a resistor.',
          init(el, api) {
            el.innerHTML = '<p><b>Resistor from GPIO 26 to 4N35 pin 1:</b></p><div class="row" role="group" aria-label="resistor"><button class="btn" data-r="22">22 Ω</button><button class="btn" data-r="220">220 Ω</button><button class="btn" data-r="10000">10 kΩ</button></div><div class="row"><button class="btn" id="gnd" aria-pressed="false">Join the ESP32 GND to the 9 V battery minus</button></div><div id="w"></div><div class="readout"><div><small>IR LED current</small><b id="if">-</b></div><div><small>Beacon</small><b id="out">-</b></div><div><small>Sides kept apart?</small><b id="iso">yes</b></div></div>';
            let R = 0, gnd = false;
            const NEED = (9 - 2.0) / 1000 * 1000;   /* beacon LED with 1 kOhm on 9 V: 7 mA */
            const run = () => {
              const If = R ? (3.3 - 1.2) / R * 1000 : 0, can = If * 1.0;   /* 4N35 current transfer ratio at least 100% near 10 mA */
              const burnt = If > 60;
              const out = !R ? '-' : burnt ? 'IR LED burnt out' : can >= NEED ? 'ON, 7 mA' : 'barely glows';
              el.querySelector('#if').textContent = R ? If.toFixed(1) + ' mA' : '-'; el.querySelector('#out').textContent = out; el.querySelector('#iso').textContent = gnd ? 'no, joined' : 'yes';
              el.querySelector('#w').innerHTML = box('<rect x="30" y="60" width="140" height="100" rx="10" fill="' + C.t + '"/><text x="100" y="115" text-anchor="middle" font-size="14" font-weight="900" fill="#fff">ESP32 3.3 V</text><rect x="230" y="70" width="100" height="80" rx="6" fill="#111"/><text x="280" y="115" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">4N35</text>' + (R && !burnt ? '<path d="M262 110 H298" stroke="#ff5d8f" stroke-width="5" stroke-dasharray="6 5"/>' : '') + '<rect x="390" y="60" width="140" height="100" rx="10" fill="#fdf0d5" stroke="#003049" stroke-width="3"/><circle cx="460" cy="95" r="20" fill="' + (out.indexOf('ON') === 0 ? C.p : '#ddd') + '" stroke="#003049" stroke-width="3"/><text x="460" y="145" text-anchor="middle" font-size="12" font-weight="900">9 V beacon</text>' + (gnd ? '<path d="M100 170 V200 H460 V170" stroke="#C1121F" stroke-width="4" fill="none"/>' : ''), 'Optocoupler switch: beacon ' + out);
              api.hl(R === 220 ? [0, 1] : [0]);
              if (R === 220 && !gnd) api.done('(3.3 - 1.2) / 220 = 9.5 mA lights the IR LED, the phototransistor passes the beacon\'s 7 mA, and the two circuits share nothing but light.');
              else if (R === 220 && gnd) api.say('The beacon works, but joining the grounds throws away the isolation. A fault on the 9 V side could now reach the ESP32.');
              else if (burnt) api.say('22 Ω lets about 95 mA through the IR LED. The 4N35\'s limit is 60 mA: it burns out.');
              else if (R === 10000) api.say('10 kΩ only gives about 0.2 mA. Too little light to turn the other side on.');
            };
            pick(el, '[data-r]', (b) => { R = +b.dataset.r; run(); });
            el.querySelector('#gnd').onclick = (e) => { gnd = !gnd; e.target.classList.toggle('on', gnd); e.target.setAttribute('aria-pressed', gnd); run(); };
            run();
          } },
        code: ['// GPIO 26 -> 220 Ω -> 4N35 pin 1 (IR LED +); pin 2 -> ESP32 GND', '// 9 V side: battery + -> 1 kΩ -> beacon LED -> pin 5 (collector); pin 4 (emitter) -> battery -', 'digitalWrite(26, HIGH);   // light crosses the gap, the beacon turns on'],
        saboteur: { level: 'amber', incident: 'The back-door beacon never comes on, though the code switches GPIO 26 HIGH every evening.', should: 'Light the beacon.', now: 'Dark.',
          steps: { look: ['Read the 4N35 pin numbers by the dot on the chip.', 'The resistor goes to pin 2 and GND to pin 1: the IR LED is the wrong way round.'], measure: ['Meter across pins 1 and 2 with GPIO 26 HIGH (predict first).', 'About 3.3 V across it, and no current: the LED is blocking.'], print: ['Serial.println(digitalRead(26)).', 'HIGH: the code is fine.'], change: ['Swap the two wires so the resistor goes to pin 1.', 'The beacon lights.'] },
          options: ['The 9 V battery is flat', 'The wires to the IR LED (pins 1 and 2) were swapped, so it is reversed', 'Optocouplers need 5 V'], answer: 1, how: '<b>Case closed.</b> The IR LED inside is still an LED: it only works one way. Pin 1 (by the dot) is its + side.' },
        lock: { type: 'fill', title: 'Code lock 3: the safe switch', task: 'Fill the gaps.', lines: ['IR LED resistor: ___ Ω', 'Join the two grounds? ___'], slots: [{ options: ['220', '22', '10000'], answer: '220' }, { options: ['no', 'yes'], answer: 'no' }], why: '220 Ω gives about 9.5 mA, and the sides stay apart so only light joins them.', hint: 'What current does the IR LED want? What is the point of an optocoupler?' },
        log: 'CHAPTER 3: A SAFE SWITCH\n4N35: IR LED (pins 1 and 2) shines on a phototransistor (pins 4 and 5). No wire, no shared GND.\n(3.3 - 1.2) / 220 = 9.5 mA. 22 Ω = 95 mA (over the 60 mA limit). 10 kΩ = 0.2 mA (too little).\nBeacon on 9 V with 1 kΩ: 7 mA.\nSaboteur case: IR LED wires swapped.\nOne thing I would change: ____',
        remix: 'Use a second 4N35 the other way round, so a 9 V doorbell can safely tell the ESP32 it was pressed.' },
      /* ---------------- 4 ---------------- */
      { id: 'c4', title: 'Steady numbers', level: 'amber', badge: 'Noise tamer', badgeColour: C.s,
        story: [['nana', 'The numbers on the wall keep jumping: 19.4, 19.7, 19.3. It makes me dizzy.'], ['sina', 'Every sensor has noise. We smooth it, but not so much that a real change takes forever to show.']],
        predict: { q: 'smooth = 0.1 x raw + 0.9 x smooth, once a second. The room suddenly warms by 3 °C. The display...', options: ['Jumps at once', 'Creeps up over about 20 seconds', 'Never changes'], answer: 1, explain: 'with alpha = 0.1 each new reading only counts for 10%, so it takes about 22 readings to get 90% of the way.' },
        sim: { title: 'Choose alpha', task: 'Try different alpha values. Find one where the jitter is 0.2 °C or less AND the display shows a 3 °C rise within 10 seconds.', start: 'Choose an alpha.',
          init(el, api) {
            el.innerHTML = '<p><b>smooth = alpha x raw + (1 - alpha) x smooth</b></p><div class="row" role="group" aria-label="alpha">' + ['1', '0.7', '0.5', '0.3', '0.1'].map((a) => '<button class="btn" data-a="' + a + '">alpha ' + a + '</button>').join('') + '</div><div id="w"></div><div class="readout"><div><small>Jitter (steady room)</small><b id="jit">-</b></div><div><small>Time to show the rise</small><b id="lag">-</b></div></div>';
            /* fixed pseudo-random noise so every run is the same: about 0.3 °C standard deviation */
            let s = 12345; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
            const raw = Array.from({ length: 120 }, (_, i) => (i < 60 ? 19 : 22) + (rnd() + rnd() + rnd() - 1.5) * 0.6);
            const run = (a) => {
              let f = raw[0]; const out = raw.map((r, i) => (f = i ? a * r + (1 - a) * f : r));
              const st = out.slice(20, 60), m = st.reduce((x, y) => x + y, 0) / st.length, jit = Math.sqrt(st.reduce((x, y) => x + (y - m) * (y - m), 0) / st.length);
              let lag = out.slice(60).findIndex((v) => v >= 19 + 0.9 * 3); lag = lag < 0 ? 60 : lag + 1;
              const X = (i) => (20 + i * 4.3).toFixed(1), Y = (v) => (190 - (v - 17.5) * 30).toFixed(1);
              el.querySelector('#w').innerHTML = box('<polyline points="' + raw.map((v, i) => X(i) + ',' + Y(v)).join(' ') + '" fill="none" stroke="#cbd5e1" stroke-width="2"/><polyline points="' + out.map((v, i) => X(i) + ',' + Y(v)).join(' ') + '" fill="none" stroke="' + C.t + '" stroke-width="4"/><path d="M' + X(60) + ' 20 V200" stroke="' + C.p + '" stroke-width="2" stroke-dasharray="5 4"/><text x="24" y="30" font-size="12" font-weight="800">grey = raw, teal = smooth, orange = heater on</text>', 'Raw and smoothed temperature, alpha ' + a);
              el.querySelector('#jit').textContent = jit.toFixed(2) + ' °C'; el.querySelector('#lag').textContent = lag + ' s';
              api.hl([0, 1, 2]);
              if (jit <= 0.2 && lag <= 10) api.done('alpha ' + a + ': jitter ' + jit.toFixed(2) + ' °C and the rise shows in ' + lag + ' s. Steady enough for Nana, quick enough to be honest.');
              else if (jit > 0.2) api.say('Jitter ' + jit.toFixed(2) + ' °C: still jumpy. Smooth harder (smaller alpha).');
              else api.say('Steady, but the rise takes ' + lag + ' s to show. Too slow: try a bigger alpha.');
            };
            pick(el, '[data-a]', (b) => run(+b.dataset.a));
            el.querySelector('#w').innerHTML = box('<text x="24" y="110" font-size="14" font-weight="800">Choose an alpha to see the graph.</text>', 'Graph');
          } },
        code: ['if (first) { smooth = raw; first = false; }   // seed with the first reading', 'smooth = alpha * raw + (1 - alpha) * smooth;   // alpha = 0.3', 'lcd.print(smooth, 1);'],
        saboteur: { level: 'amber', incident: 'After every power cut the display starts at 0.0 °C and slowly climbs, and the heater roars for a minute.', should: 'Show the real temperature straight away.', now: 'Starts at 0 and creeps up.',
          steps: { look: ['Read where smooth starts.', 'float smooth = 0; and nothing seeds it with the first reading.'], measure: ['Meter the TMP36 at start-up (predict first).', 'About 690 mV: the room is about 19 °C from the very start.'], print: ['Print raw and smooth for the first 10 seconds.', 'raw about 19, smooth 5.7, 9.7, 12.5...'], change: ['Set smooth = raw on the first reading.', 'Correct from the first second.'] },
          options: ['The TMP36 needs to warm up', 'The smoothing started from 0 instead of the first reading', 'alpha is too big'], answer: 1, how: '<b>Case closed.</b> A filter remembers the past. Start it at 0 and it spends its first minute catching up. Seed it with the first real reading.' },
        lock: { type: 'fill', title: 'Code lock 4: the smoothing line', task: 'Fill the gaps.', lines: ['float alpha = ___;', 'smooth = ___ * raw + (1 - alpha) * smooth;'], slots: [{ options: ['0.3', '3', '30'], answer: '0.3' }, { options: ['alpha', 'raw', '1'], answer: 'alpha' }], why: 'alpha between 0 and 1 is how much each new reading counts.', hint: 'alpha must be between 0 and 1.' },
        log: 'CHAPTER 4: STEADY NUMBERS\nExponential moving average: smooth = alpha x raw + (1 - alpha) x smooth, seeded with the first reading.\nSmall alpha: steady but slow. Big alpha: quick but jumpy. alpha 0.3 met both limits (jitter 0.2 °C, 10 s).\nSaboteur case: filter started at 0, not seeded.\nOne thing I would change: ____',
        remix: 'Also try a median of the last 5 readings, and compare how each copes with one wild reading.' },
      /* ---------------- 5 ---------------- */
      { id: 'c5', title: 'The whānau dashboard', level: 'amber', badge: 'Kaitiaki of data', badgeColour: C.r,
        story: [['kahu', 'Mum wants to check Nana\'s whare from her phone: the temperature and whether the door is shut.'], ['nana', 'Fine, but I do not want the whole world peering into my house.']],
        predict: { q: 'Opening a port on the router so the ESP32 page works from anywhere means...', options: ['Only the whānau can see it', 'Anyone on the internet can try to get in', 'The page loads faster'], answer: 1, explain: 'an open port is a door on the internet. Strangers and bots scan for them all day.' },
        sim: { title: 'Set up the dashboard', task: 'Decide who can reach the page, whether it needs a password, and what it shows. Keep it useful and private.', start: 'Make your choices.',
          init(el, api) {
            const ITEMS = [['Lounge temperature', 1], ['Back door open or shut', 1], ['The home Wi-Fi password', 0], ['Nana\'s full name and street address', 0]];
            el.innerHTML = '<p><b>Who can reach the page?</b></p><div class="row" role="group" aria-label="reach"><button class="btn" data-w="home">Home Wi-Fi only</button><button class="btn" data-w="net">The whole internet (open a port)</button></div><p><b>Password?</b></p><div class="row" role="group" aria-label="login"><button class="btn" data-l="on">Password needed</button><button class="btn" data-l="off">No password</button></div>' + ITEMS.map((it, i) => '<p><b>' + it[0] + '</b></p><div class="row" role="group" aria-label="' + it[0] + '"><button class="btn" data-ii="' + i + '" data-k="1">Show</button><button class="btn" data-ii="' + i + '" data-k="0">Leave off</button></div>').join('') + '<div id="w"></div><div class="readout"><div><small>Right choices</small><b id="ok">0 / 6</b></div></div>';
            let w = '', l = ''; const got = ITEMS.map(() => null);
            const run = () => {
              const n = (w === 'home' ? 1 : 0) + (l === 'on' ? 1 : 0) + got.filter((g, i) => g === ITEMS[i][1]).length;
              el.querySelector('#ok').textContent = n + ' / 6';
              el.querySelector('#w').innerHTML = box('<rect x="200" y="14" width="160" height="196" rx="20" fill="#fff" stroke="#003049" stroke-width="4"/><text x="280" y="44" text-anchor="middle" font-size="13" font-weight="900">Nana\'s whare</text>' + (l === 'on' ? '<text x="280" y="64" text-anchor="middle" font-size="11" font-weight="800">signed in</text>' : '') + ITEMS.map((it, i) => got[i] === 1 ? '<text x="216" y="' + (92 + i * 26) + '" font-size="11" font-weight="800">' + it[0].replace('\'', '&#39;').slice(0, 24) + '</text>' : '').join(''), 'Dashboard preview');
              api.hl(w === 'home' && l === 'on' ? [0, 1, 2] : [1]);
              if (n === 6) api.done('Home Wi-Fi only, a password, and just the two things the whānau need. Useful, and Nana\'s privacy is kept.');
              else if (w === 'net') api.say('An open port invites the whole internet. Family away from home can use a proper secure service later; for now, keep it on the home Wi-Fi.');
              else if (l === 'off') api.say('Without a password, anyone on the home Wi-Fi (or a visitor) can see and change things.');
              else if (got.every((g) => g != null)) api.say(n + ' of 6. Would Nana be happy for a stranger to read every line?');
            };
            pick(el, '[data-w]', (b) => { w = b.dataset.w; run(); });
            pick(el, '[data-l]', (b) => { l = b.dataset.l; run(); });
            el.querySelectorAll('[data-ii]').forEach((b) => b.onclick = () => { const i = +b.dataset.ii; got[i] = +b.dataset.k; el.querySelectorAll('[data-ii="' + i + '"]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); run(); });
            run();
          } },
        code: ['server.on("/", []() { if (!server.authenticate(USER, PASS)) return server.requestAuthentication(); sendPage(); });', 'server.begin();   // on the home Wi-Fi only: no port opened on the router', 'void loop() { server.handleClient(); /* ...the rest of the whare... */ }'],
        saboteur: { level: 'amber', incident: 'Mum\'s phone just spins when she opens the dashboard. Everything else in the whare still works.', should: 'Load the page.', now: 'The page never loads.',
          steps: { look: ['Read loop() line by line.', 'There is no server.handleClient() anywhere.'], measure: ['Check the ESP32 is on the Wi-Fi (its address in the router list).', 'It is connected, with the right address.'], print: ['Serial.println("loop") in the loop.', 'The loop runs: the board is alive.'], change: ['Add server.handleClient() to loop().', 'The page loads.'] },
          options: ['The phone\'s Wi-Fi is broken', 'server.handleClient() was removed from loop(), so requests are never answered', 'The password is wrong'], answer: 1, how: '<b>Case closed.</b> The web server only answers when loop() calls handleClient(). No call, no page.' },
        lock: { type: 'fill', title: 'Code lock 5: a private dashboard', task: 'Fill the gaps.', lines: ['Who can reach the page: ___', 'server.___();   // every time loop() runs'], slots: [{ options: ['home Wi-Fi only', 'the whole internet'], answer: 'home Wi-Fi only' }, { options: ['handleClient', 'begin', 'stop'], answer: 'handleClient' }], why: 'Keep it on the home network, and answer requests every loop.', hint: 'Who should be able to knock on the door? Which call answers the knock?' },
        log: 'CHAPTER 5: THE WHĀNAU DASHBOARD\nHome Wi-Fi only (no open port), password needed, shows only temperature and door.\nNever on the page: the Wi-Fi password, full name, address.\nserver.handleClient() in every loop.\nSaboteur case: handleClient() removed.\nOne thing I would change: ____',
        remix: 'Make the page refresh the temperature every 5 seconds without reloading the whole page.' },
      /* ---------------- 6 ---------------- */
      { id: 'c6', title: 'A week without a hiccup (boss)', level: 'red', badge: 'Whare guardian', badgeColour: C.r,
        story: [['sina', 'Before winter we run the whole whare for 7 days straight: display, clock, switch, smoothing, dashboard. And we log the free memory every hour.'], ['nana', 'A house that falls over on day 4 is no use to me, moko.']],
        predict: { q: 'Each dashboard request builds the page with String page += ... A week of requests later, what can happen?', options: ['Nothing, memory is endless', 'The memory gets chopped into small pieces until there is no room, and the ESP32 restarts', 'The page gets faster'], answer: 1, explain: 'repeated String joining fragments the heap. Free memory creeps down until the ESP32 crashes and restarts.' },
        sim: { title: 'The 7-day soak test', task: 'Run the week with each version of the page code and watch the free memory. Get through 168 hours with no restart.', start: 'Choose a version, then run.',
          init(el, api) {
            el.innerHTML = '<div class="row" role="group" aria-label="version"><button class="btn" data-v="str">String page += for every request</button><button class="btn" data-v="buf">One fixed char buffer with snprintf</button></div><div class="row"><button class="btn pri" id="run">Run 7 days</button></div><div id="w"></div><div class="readout"><div><small>Hours run</small><b id="hr">-</b></div><div><small>Lowest free memory</small><b id="heap">-</b></div><div><small>Restarts</small><b id="rs">-</b></div></div>';
            /* This sketch's numbers: the String version loses about 2 KB an hour to fragmentation and crashes below 20 KB. */
            const heapAt = (v, h) => v === 'buf' ? 198 : 200 - 2 * (h % 90);
            let v = '', busy = false;
            const draw = (upto) => { const pts = []; for (let h = 0; h <= upto; h += 4) pts.push((20 + h / 168 * 520).toFixed(1) + ',' + (200 - heapAt(v, h) * 0.85).toFixed(1)); el.querySelector('#w').innerHTML = box('<path d="M20 ' + (200 - 20 * 0.85) + ' H540" stroke="' + C.r + '" stroke-width="2" stroke-dasharray="5 4"/><text x="24" y="' + (195 - 20 * 0.85) + '" font-size="11" font-weight="800">crash line, 20 KB</text>' + (pts.length > 1 ? '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + C.t + '" stroke-width="4"/>' : '') + '<text x="24" y="24" font-size="12" font-weight="800">free memory (KB) over 7 days</text>', 'Free memory over ' + upto + ' hours'); };
            pick(el, '[data-v]', (b) => { v = b.dataset.v; api.hl(v === 'buf' ? [0, 1, 2, 3] : [4]); api.say('Version chosen. Run the week.'); });
            el.querySelector('#run').onclick = () => {
              if (!v) { api.say('Choose a version first.'); return; } if (busy) return;
              busy = true; let h = 0, low = 999;
              const tm = setInterval(() => { h += 4; low = Math.min(low, heapAt(v, h)); const rs = v === 'buf' ? 0 : Math.floor(h / 90);
                el.querySelector('#hr').textContent = h; el.querySelector('#heap').textContent = low + ' KB'; el.querySelector('#rs').textContent = rs; draw(h);
                if (h >= 168) { clearInterval(tm); busy = false;
                  if (rs === 0) api.done('168 hours, 0 restarts, and free memory flat at ' + low + ' KB. One buffer made once never fragments the heap.');
                  else api.say(rs + ' restart, about 3.75 days in. Free memory fell about 2 KB an hour until the ESP32 crashed. Try the fixed buffer.'); } }, 20);
            };
            draw(0);
          } },
        code: ['char page[64];   // one buffer, made once', 'snprintf(page, sizeof page, "%.1f,%d", temp, doorOpen);', 'server.send(200, "text/plain", page);', 'Serial.println(ESP.getFreeHeap());   // logged every hour', '// old: String page = ""; page += ...; for every request'],
        saboteur: { level: 'red', incident: 'On day 2 the whare kept restarting every few minutes. The Serial Monitor showed "Task watchdog got triggered" each time.', should: 'Run all week.', now: 'Restarts again and again after the router reboots.',
          steps: { look: ['Read the Wi-Fi reconnect code.', 'while (WiFi.status() != WL_CONNECTED) { } with nothing inside.'], measure: ['Time the restarts.', 'About 5 s after the Wi-Fi drops, every time.'], print: ['Read the message before each restart.', '"Task watchdog got triggered".'], change: ['Put delay(100) inside the while loop.', 'It waits politely for the router and never restarts.'] },
          options: ['The power supply is weak', 'An empty while loop never gives the ESP32 a break, so its watchdog restarts it after about 5 s', 'The dashboard has too many visitors'], answer: 1, how: '<b>Case closed.</b> The ESP32 has a watchdog that restarts it if a task never pauses. Waiting loops need a delay() inside.' },
        lock: { type: 'fill', title: 'Code lock 6: memory that lasts a week', task: 'Fill the gaps.', lines: ['snprintf(page, ___, "%.1f,%d", temp, doorOpen);', 'Serial.println(ESP.___());   // log it every hour'], slots: [{ options: ['sizeof page', '1000', '0'], answer: 'sizeof page' }, { options: ['getFreeHeap', 'restart', 'getChipModel'], answer: 'getFreeHeap' }], why: 'Never write past the buffer, and watch the free memory so a slow leak shows up early.', hint: 'How big is the buffer? Which call tells you how much memory is left?' },
        log: 'CHAPTER 6: A WEEK WITHOUT A HICCUP\nString += per request: free memory fell about 2 KB an hour, restart at about 3.75 days.\nOne fixed char buffer with snprintf: flat at 198 KB, 0 restarts in 168 h. Log ESP.getFreeHeap() every hour.\nSaboteur case: empty while loop triggered the task watchdog.\nOne thing I would change: ____',
        remix: 'Show the free memory and the days since start-up on the dashboard, so the whānau can see the whare is healthy.' },
    ],
  };
})();
