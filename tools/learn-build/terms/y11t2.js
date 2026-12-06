/*META{"folder":"y11t2-pohutukawa-sign/","title":"Pōhutukawa Sound and Light: Year 11 Term 2","description":"Year 11 Raspberry Pi Pico 2 W story lab in MicroPython: build a welcome sign and quiet-room light for a marae hall. An I2C OLED screen, button interrupts that never double-count, a NeoPixel strip with a real current budget, a state machine for the sign's modes, two cores that share safely, and a sign that runs a whole day on a power bank.","theme":{"bg":"#FBEFEF","panel":"#ffffff","ink":"#3A1215","muted":"#5c3437","brand":"#C8102E","brandInk":"#ffffff","a1":"#C8102E","a2":"#2E7D32","a3":"#F2A900","line":"#f1d6d6","bar":"#f6c1c1","simBg":"#fff7f7","link":"#3A1215","focus":"#2E7D32","bubble":"#ffffff"}}META*/
(function () {
  const K = '#3A1215';
  const C = { r: '#C8102E', g: '#2E7D32', y: '#F2A900', s: '#264653', p: '#7B2CBF' };
  const face = (skin, hair, top, letter) => '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="' + top + '" stroke="' + K + '" stroke-width="3"/><circle cx="32" cy="30" r="16" fill="' + skin + '" stroke="' + K + '" stroke-width="2"/><path d="M16 26 Q32 6 48 26 Q40 16 32 18 Q24 16 16 26Z" fill="' + hair + '" stroke="' + K + '" stroke-width="2"/><circle cx="26" cy="31" r="2.5" fill="#111"/><circle cx="38" cy="31" r="2.5" fill="#111"/><path d="M26 38 Q32 43 38 38" stroke="#111" stroke-width="2.5" fill="none"/><text x="32" y="60" text-anchor="middle" font-size="9" font-weight="900" fill="' + K + '">' + letter + '</text></svg>';
  /* Rama the talking lamp: the hall's mascot */
  const lampBody = '<g><path d="M-26 -10 L-14 -40 H14 L26 -10Z" fill="' + C.y + '" stroke="' + K + '" stroke-width="4"/><rect x="-6" y="-10" width="12" height="34" fill="' + C.s + '" stroke="' + K + '" stroke-width="3"/><rect x="-24" y="24" width="48" height="10" rx="4" fill="' + C.s + '" stroke="' + K + '" stroke-width="3"/><circle cx="-8" cy="-24" r="5" fill="#fff" stroke="' + K + '" stroke-width="2"/><circle cx="8" cy="-24" r="5" fill="#fff" stroke="' + K + '" stroke-width="2"/><circle cx="-7" cy="-23" r="2.3" fill="#111"/><circle cx="9" cy="-23" r="2.3" fill="#111"/><path d="M-6 -15 Q0 -10 6 -15" stroke="' + K + '" stroke-width="3" fill="none"/></g>';
  const rama = '<svg viewBox="-64 -64 128 128" aria-hidden="true"><circle r="60" fill="#fde2e4" stroke="' + K + '" stroke-width="4"/><g transform="translate(0,6) scale(.95)">' + lampBody + '</g></svg>';
  const ira = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="' + C.r + '" stroke="' + K + '" stroke-width="3"/><text x="32" y="24" text-anchor="middle" font-size="16" font-weight="900" fill="#fff">-</text><circle cx="24" cy="34" r="4" fill="#fff"/><circle cx="40" cy="34" r="4" fill="#fff"/><circle cx="25" cy="35" r="2" fill="#111"/><circle cx="41" cy="35" r="2" fill="#111"/><path d="M24 44 Q32 50 40 44" stroke="#fff" stroke-width="3" fill="none"/></svg>';
  const people = {
    whaea: { name: 'Whaea Mere, marae committee (the client)', svg: face('#8d5524', '#e5e5e5', C.g, 'M') },
    tai: { name: 'Tai, Year 11 build crew', svg: face('#a0663f', '#111', C.r, 'T') },
    ella: { name: 'Ella, Year 11, back from the māra kai', svg: face('#f1c7a1', '#7a4a1e', C.y, 'E') },
    hone: { name: 'Matua Hone, kaumātua and caretaker', svg: face('#7a4a2a', '#d4d4d4', C.s, 'H') },
    rama: { name: 'Rama the talking lamp', svg: rama },
    ira: { name: 'Ira the electron', svg: ira },
  };
  const pick = (el, sel, fn) => el.querySelectorAll(sel).forEach((b) => b.onclick = () => { el.querySelectorAll(sel).forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); fn(b); });
  const panel = (body) => '<svg viewBox="0 0 240 140" role="img" aria-hidden="true">' + body + '</svg>';
  const iraAt = (x, y) => '<g transform="translate(' + (x - 16) + ',' + (y - 16) + ') scale(.5)">' + ira.replace('<svg viewBox="0 0 64 64" aria-hidden="true">', '').replace('</svg>', '') + '</g>';
  const box = (body, label, h) => '<svg viewBox="0 0 560 ' + (h || 220) + '" role="img" aria-label="' + label + '"><rect width="560" height="' + (h || 220) + '" rx="12" fill="#fff" stroke="' + K + '" stroke-width="2"/>' + body + '</svg>';

  /* Numbers used across the term (typical values; NeoPixel full white is about 60 mA per LED, a common design rule) */
  const LEDS = 30, MA_LED = 60;
  const BANK_5V = Math.round(10000 * 3.7 / 5 * 0.85);   /* 10000 mAh at 3.7 V, 85 % converter: about 6290 mAh at 5 V */
  const BASE = 45;                                      /* Pico 2 W + OLED, mA at 5 V */
  const MODES = ['WELCOME', 'QUIET', 'KARAKIA', 'OFF'];

  window.TERM = {
    id: 'y11t2', short: 'Pōhutukawa Sound and Light', tag: 'Year 11 · Term 2 · Pico 2 W · MicroPython', title: 'Pōhutukawa Sound and Light',
    footer: '© 2026 Parminder Singh. All rights reserved.',
    people, saboteurReporter: 'hone', codeTitle: 'MicroPython',
    hook: 'The marae is hosting a kaumātua day: a hundred guests, speeches, kai and a quiet room for rest. Whaea Mere wants a welcome sign that glows like pōhutukawa in bloom, and a gentle light for the quiet room. <b>You</b> are the build crew. And watch out: Matua Hone, the caretaker, keeps finding the sign doing strange things after everyone has gone home.',
    art: '<svg viewBox="0 0 400 300" role="img" aria-label="A marae hall at dusk with a glowing red and green welcome sign, a small screen and Rama the talking lamp"><rect width="400" height="300" rx="18" fill="#2b2140"/><circle cx="340" cy="50" r="20" fill="#fff3c4"/><rect x="0" y="240" width="400" height="60" fill="#3d5a3d"/><path d="M80 240 V130 L200 70 L320 130 V240Z" fill="#7a3b2e" stroke="#111" stroke-width="5"/><path d="M60 140 L200 60 L340 140" stroke="' + C.r + '" stroke-width="10" fill="none"/><rect x="120" y="150" width="160" height="40" rx="8" fill="#111" stroke="' + C.y + '" stroke-width="3"/>' + Array.from({ length: 12 }, (_, i) => '<circle cx="' + (130 + i * 13) + '" cy="170" r="5" fill="' + (i % 3 === 0 ? C.g : C.r) + '"/>').join('') + '<rect x="170" y="200" width="60" height="40" fill="#c9a26b" stroke="#111" stroke-width="3"/><g transform="translate(330,200) scale(.6)">' + lampBody + '</g></svg>',
    brief: [['whaea', 'Kia ora koutou. Our kaumātua deserve a warm welcome. A sign that glows like pōhutukawa, a screen with the day\'s programme, and a soft light in the quiet room. No flashing that could upset anyone.'], ['tai', 'Same Pico 2 W and MicroPython as last term. New parts: an OLED screen, a NeoPixel strip and a button for the caretaker.'], ['hone', 'I lock up the hall every night. If the sign does anything odd, I will write it down for you.']],
    safety: 'Kia tūpato: USB power or a power bank only, never mains. A long strip at full white can pull nearly 2 A: that heats breadboard rows and thin jumper wires, so strip power goes through thick wire or a screw terminal, never through the breadboard, and full-white tests are a short teacher demo. Work out the LED current before you plug in: a strip at full white can draw more than a USB port can give. No flashing faster than 3 times a second (people with photosensitive epilepsy can have seizures). Keep the strip away from curtains and fabric.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on the teacher page, under Fault keys.',
    project: { title: 'A sign or light for a community place', who: 'whaea', client: 'a person who runs a community space (marae, church, club, library, school office)', brief: 'The hall glows now. Find a community space near you, ask what message or light would help people there, and build it with a Pico 2 W.', constraints: ['Pico 2 W, MicroPython, kit parts plus an OLED and a short NeoPixel strip', 'A current budget worked out before you plug in', 'No flashing faster than 3 times a second', 'Runs a whole event on a power bank'], criteria: ['Your client says it suits their space', 'Measured current within your budget', 'A button press always does exactly one thing'], avoid: 'No mains. No strip powered from the Pico 3V3 pin.' },
    comics: [
      { id: 'i2c', back: 1, title: 'Ira rides the two-wire bus', note: 'This comic shows the I2C bus in a simple way: one clock wire and one data wire shared by every device, each with its own address.', panels: [
        [panel('<rect width="240" height="140" fill="#fff4cc"/>' + iraAt(50, 70) + '<text x="100" y="60" font-size="13" font-weight="900">I2C: 2 wires,</text><text x="100" y="84" font-size="13" font-weight="900">many devices</text>'), 'Ira: "Two wires for a whole street of devices: SDA carries the data, SCL keeps the beat."'],
        [panel('<rect width="240" height="140" fill="#e0f2f1"/><text x="10" y="50" font-size="13" font-weight="900">Every device has</text><text x="10" y="80" font-size="13" font-weight="900">an address: OLED 0x3C</text>'), 'Each device has an address, like a house number. Most small OLED screens answer to 0x3C.'],
        [panel('<rect width="240" height="140" fill="#fde2e4"/><text x="10" y="50" font-size="12" font-weight="900">i2c.scan()</text><text x="10" y="80" font-size="12" font-weight="900">-> [60]   (60 = 0x3C)</text>'), 'i2c.scan() knocks on every door. It lists the numbers that answered, in decimal: 60 is 0x3C.'],
        [panel('<rect width="240" height="140" fill="#ede9fe"/><text x="10" y="50" font-size="12" font-weight="900">Wires swapped:</text><text x="10" y="80" font-size="12" font-weight="900">scan() -> [ ] nobody home</text>'), 'Swap SDA and SCL and nobody understands the knock. scan() returns an empty list.'],
        [panel('<rect width="240" height="140" fill="#dbeafe"/><text x="10" y="50" font-size="12" font-weight="900">pull-up resistors keep</text><text x="10" y="80" font-size="12" font-weight="900">both wires HIGH when idle</text>'), 'Both wires rest HIGH through pull-up resistors. Most OLED boards already have them.'],
        [panel('<rect width="240" height="140" fill="#f1f5f9"/><text x="20" y="60" font-size="12" font-weight="800">Some boards print 0x78:</text><text x="20" y="84" font-size="12" font-weight="800">that is 0x3C shifted left.</text>'), 'Where the map breaks: some sellers print 0x78, the 8-bit form. MicroPython wants the 7-bit 0x3C.'],
      ], turn: { q: 'i2c.scan() returns [60]. Which address do you give the OLED driver?', options: ['0x3C', '0x78', '60 is wrong, it must be 0x60'], answer: 0, panel: 2, yes: 'Yes. 60 in decimal is 0x3C in hex.' } },
    ],
    chapters: [
      /* ---------------- 1 ---------------- */
      { id: 'c1', title: 'A screen that talks', level: 'green', badge: 'Bus driver', badgeColour: C.s, comic: 'i2c',
        story: [['whaea', 'I want the day\'s programme on a little screen by the door.'], ['tai', 'The OLED talks I2C: two wires, SDA and SCL. On the Pico, I2C0 can use GP4 for SDA and GP5 for SCL.']],
        predict: { q: 'i2c.scan() finds the OLED at 60. What is that in hex?', options: ['0x3C', '0x60', '0x78'], answer: 0, explain: '60 = 3 x 16 + 12, and 12 is C in hex, so 0x3C.' },
        sim: { title: 'Connect the OLED', task: 'Choose the SDA pin, the SCL pin and the address. The OLED must show "Nau mai, haere mai".', start: 'Choose the pins and the address.',
          init(el, api) {
            el.innerHTML = '<p><b>SDA (data)</b></p><div class="row" role="group" aria-label="SDA"><button class="btn" data-sda="4">GP4</button><button class="btn" data-sda="5">GP5</button></div><p><b>SCL (clock)</b></p><div class="row" role="group" aria-label="SCL"><button class="btn" data-scl="5">GP5</button><button class="btn" data-scl="4">GP4</button></div><p><b>Address</b></p><div class="row" role="group" aria-label="address"><button class="btn" data-ad="3C">0x3C</button><button class="btn" data-ad="78">0x78</button><button class="btn" data-ad="27">0x27</button></div><div id="w"></div><div class="readout"><div><small>i2c.scan()</small><b id="scan">-</b></div><div><small>screen</small><b id="scr">-</b></div></div>';
            let sda = 0, scl = 0, ad = '';
            const run = () => {
              const wired = sda && scl, right = sda === 4 && scl === 5;
              el.querySelector('#scan').textContent = !wired ? '-' : right ? '[60]' : '[]';
              const shows = right && ad === '3C';
              el.querySelector('#scr').textContent = shows ? 'Nau mai, haere mai' : wired ? 'blank' : '-';
              el.querySelector('#w').innerHTML = box('<rect x="20" y="40" width="120" height="140" rx="10" fill="' + C.s + '"/><text x="80" y="115" text-anchor="middle" font-size="13" font-weight="900" fill="#fff">PICO</text><rect x="360" y="60" width="170" height="100" rx="8" fill="#111" stroke="' + K + '" stroke-width="3"/><text x="445" y="115" text-anchor="middle" font-size="13" font-weight="900" fill="' + (shows ? '#9be7ff' : '#333') + '">' + (shows ? 'Nau mai, haere mai' : 'blank') + '</text><path d="M140 90 H360" stroke="' + C.g + '" stroke-width="4"/><path d="M140 130 H360" stroke="' + C.y + '" stroke-width="4"/><text x="150" y="84" font-size="12" font-weight="900">SDA: ' + (sda ? 'GP' + sda : '?') + '</text><text x="150" y="124" font-size="12" font-weight="900">SCL: ' + (scl ? 'GP' + scl : '?') + '</text>', 'OLED wiring');
              api.hl(right ? [1, 2] : [1]);
              if (wired && sda === scl) api.say('SDA and SCL need two different pins.');
              else if (wired && !right) api.say('SDA and SCL are swapped. scan() finds nobody, so the screen stays blank.');
              else if (right && ad === '78') api.say('0x78 is the 8-bit form some sellers print. MicroPython uses the 7-bit address, 0x3C.');
              else if (right && ad === '27') api.say('0x27 is a common LCD backpack address, not this OLED. scan() said 60, which is 0x3C.');
              else if (shows) api.done('SDA on GP4, SCL on GP5, address 0x3C. scan() found [60] and the screen says Nau mai, haere mai.');
            };
            pick(el, '[data-sda]', (b) => { sda = +b.dataset.sda; run(); });
            pick(el, '[data-scl]', (b) => { scl = +b.dataset.scl; run(); });
            pick(el, '[data-ad]', (b) => { ad = b.dataset.ad; run(); });
            run();
          } },
        code: ['from machine import Pin, I2C', 'i2c = I2C(0, sda=Pin(4), scl=Pin(5), freq=400000)', 'print(i2c.scan())                  # [60] = 0x3C', 'oled = SSD1306_I2C(128, 64, i2c, addr=0x3C)', 'oled.text("Nau mai, haere mai", 0, 0); oled.show()'],
        saboteur: { level: 'green', incident: 'After the hall was cleaned, the programme screen was blank all morning. The Pico was running and the sign lights worked.', should: 'Show the programme.', now: 'Blank.',
          steps: { look: ['Follow the two OLED wires back to the Pico.', 'The green wire (SDA) is on GP5 and the yellow wire (SCL) is on GP4.'], measure: ['Meter both wires to GND with nothing happening.', 'Both about 3.3 V: the pull-ups are fine.'], print: ['print(i2c.scan()) in the REPL.', '[]: nobody answers.'], change: ['Swap the two wires back: SDA to GP4, SCL to GP5.', 'scan() shows [60] and the programme appears.'] },
          options: ['The OLED burnt out', 'SDA and SCL were swapped when the wires were put back after cleaning', 'The address changed to 0x78'], answer: 1, how: '<b>Case closed.</b> I2C needs data on SDA and the clock on SCL. Swap them and scan() finds nobody.' },
        lock: { type: 'fill', title: 'Code lock 1: the screen', task: 'Fill the gaps.', lines: ['i2c = I2C(0, sda=Pin(___), scl=Pin(5))', 'oled = SSD1306_I2C(128, 64, i2c, addr=___)'], slots: [{ options: ['4', '5', '25'], answer: '4' }, { options: ['0x3C', '0x78', '60'], answer: '0x3C' }], why: 'SDA on GP4 with SCL on GP5, and the OLED answers at 0x3C.', hint: 'What did the comic say scan() found? Which pin is the data pin?' },
        log: 'CHAPTER 1: A SCREEN THAT TALKS\nI2C: SDA = data, SCL = clock. I2C0 on GP4 (SDA) and GP5 (SCL).\ni2c.scan() lists addresses in decimal: 60 = 0x3C.\n0x78 is the 8-bit form; MicroPython wants 0x3C.\nSaboteur case: SDA and SCL swapped.\nOne thing I would change: ____',
        remix: 'Scroll the day\'s programme up the screen one line every 3 seconds, and show the time in the corner.' },
      /* ---------------- 2 ---------------- */
      { id: 'c2', title: 'One press, one step', level: 'green', badge: 'Bounce tamer', badgeColour: C.g,
        story: [['hone', 'When I press the caretaker button, the sign jumps two or three modes at once.'], ['ella', 'A button contact bounces for a few milliseconds when it closes. The Pico is fast enough to count every bounce as a press.']],
        predict: { q: 'A button bounces 4 times in 8 ms each time it is pressed. With no debounce, 5 presses count as...', options: ['5 presses', 'About 20 presses', '0 presses'], answer: 1, explain: 'every bounce is a falling edge, so 5 presses x 4 edges is about 20.' },
        sim: { title: 'Tame the bounce', task: 'Set the debounce time. Five normal presses must count as 5, and the caretaker\'s quick double press (250 ms apart) must count as 2.', start: 'Move the slider.',
          init(el, api) {
            el.innerHTML = '<p><b>Ignore new presses for (ms)</b></p><input type="range" id="db" min="0" max="300" step="10" value="0" aria-label="debounce milliseconds"><div id="w"></div><div class="readout"><div><small>debounce</small><b id="dbv">-</b></div><div><small>5 presses count as</small><b id="count">-</b></div><div><small>quick double press</small><b id="dbl">-</b></div></div>';
            const run = () => {
              const d = +el.querySelector('#db').value, count = d > 8 ? 5 : 20, dbl = d > 8 ? (d >= 250 ? 1 : 2) : 8;
              el.querySelector('#dbv').textContent = d + ' ms'; el.querySelector('#count').textContent = count; el.querySelector('#dbl').textContent = dbl;
              const edges = Array.from({ length: 4 }, (_, k) => '<line x1="' + (60 + k * 14) + '" y1="70" x2="' + (60 + k * 14) + '" y2="130" stroke="' + C.r + '" stroke-width="3"/>').join('');
              el.querySelector('#w').innerHTML = box('<text x="20" y="40" font-size="13" font-weight="900">One press: the contact bounces about 4 times in 8 ms</text><path d="M20 100 H60 V130 H74 V70 H88 V130 H102 V70 H116 V130 H540" fill="none" stroke="' + K + '" stroke-width="3"/>' + edges + '<rect x="60" y="150" width="' + Math.min(480, d * 1.6) + '" height="16" rx="4" fill="' + C.g + '" opacity=".6"/><text x="60" y="190" font-size="12" font-weight="900">ignored window: ' + d + ' ms</text>', 'Button bounce and debounce window', 210);
              api.hl(d > 8 ? [0, 1, 2, 3, 4] : [0, 1]);
              if (d <= 8) api.say('Every bounce counts. Five presses become ' + count + '.');
              else if (d >= 250) api.say('Five presses count as 5, but the quick double press 250 ms apart is now one press. The window is too long.');
              else api.done(d + ' ms debounce: every press counts once, and a quick double press still counts as two. 20 to 50 ms is the usual choice.');
            };
            el.querySelector('#db').oninput = run; run();
          } },
        code: ['last = 0', 'def pressed(pin):', '    global last, presses', '    now = time.ticks_ms()', '    if time.ticks_diff(now, last) > 50: presses += 1; last = now', 'button.irq(trigger=Pin.IRQ_FALLING, handler=pressed)'],
        saboteur: { level: 'green', incident: 'Every press of the caretaker button jumped the sign from WELCOME straight to OFF.', should: 'One mode per press.', now: 'Three modes per press.',
          steps: { look: ['Read the button handler.', 'It adds 1 to presses on every falling edge, with no time check.'], measure: ['Watch the button pin on the class oscilloscope.', 'One press shows four quick edges in about 8 ms.'], print: ['print(presses) after one slow press.', 'It goes up by 3 or 4.'], change: ['Ignore edges within 50 ms of the last one (ticks_diff).', 'One press, one mode.'] },
          options: ['The button is wired to the wrong pin', 'The handler counts every bounce of the contact as a press because there is no debounce', 'MicroPython interrupts are too slow'], answer: 1, how: '<b>Case closed.</b> Contacts bounce. Ignore edges that come within about 50 ms of the last one.' },
        lock: { type: 'fill', title: 'Code lock 2: one press, one step', task: 'Fill the gaps.', lines: ['button.irq(trigger=Pin.___, handler=pressed)', 'if time.ticks_diff(now, last) > ___:'], slots: [{ options: ['IRQ_FALLING', 'IRQ_RISING', 'OUT'], answer: 'IRQ_FALLING' }, { options: ['50', '0', '500'], answer: '50' }], why: 'A button to GND with a pull-up falls when pressed, and 50 ms hides the bounce without missing quick presses.', hint: 'The pin is HIGH until you press: which edge is the press? How long should the window be?' },
        log: 'CHAPTER 2: ONE PRESS, ONE STEP\nButton contacts bounce for a few ms. Interrupt on IRQ_FALLING (pull-up button).\nIgnore edges within about 50 ms (ticks_diff). Too long (250 ms+) misses quick double presses.\nSaboteur case: no debounce, one press jumped three modes.\nOne thing I would change: ____',
        remix: 'Make a long press (over 1 s) do something different from a short press, such as turning the sign off.' },
      /* ---------------- 3 ---------------- */
      { id: 'c3', title: 'Glow like pōhutukawa', level: 'amber', badge: 'Current keeper', badgeColour: C.r,
        story: [['whaea', 'Thirty lights along the sign, red with a little green, like pōhutukawa.'], ['tai', 'Each NeoPixel has three tiny LEDs. At full white one pixel can draw about 60 mA. Thirty of them is a lot of current.']],
        predict: { q: '30 NeoPixels at full white, about 60 mA each. About how much current?', options: ['About 0.18 A', 'About 1.8 A', 'About 18 A'], answer: 1, explain: '30 x 60 mA = 1800 mA = 1.8 A, more than a USB port gives.' },
        sim: { title: 'Budget the strip', task: 'Choose the brightness, the supply and where the power goes in. All 30 pixels must show the same colour, under 80 % of what the supply can give.', start: 'Choose the settings.',
          init(el, api) {
            el.innerHTML = '<p><b>Brightness</b></p><div class="row" role="group" aria-label="brightness"><button class="btn" data-b="100">100 %</button><button class="btn" data-b="40">40 %</button><button class="btn" data-b="20">20 %</button></div><p><b>Strip power from</b></p><div class="row" role="group" aria-label="supply"><button class="btn" data-s="usb">Pico VBUS (computer USB, 500 mA)</button><button class="btn" data-s="bank">Power bank, 2.1 A, GND shared</button></div><p><b>Power goes into</b></p><div class="row" role="group" aria-label="feed"><button class="btn" data-f="one">one end</button><button class="btn" data-f="both">both ends</button></div><div id="w"></div><div class="readout"><div><small>strip current</small><b id="ma">-</b></div><div><small>supply can give</small><b id="cap">-</b></div><div><small>far end looks</small><b id="far">-</b></div></div>';
            let b = 0, s = '', f = '';
            const run = () => {
              const ma = b ? LEDS * MA_LED * b / 100 : 0, cap = s === 'usb' ? 500 : s === 'bank' ? 2100 : 0;
              const drop = f === 'one' && ma > 1000;
              el.querySelector('#ma').textContent = b ? ma + ' mA' : '-'; el.querySelector('#cap').textContent = cap ? cap + ' mA' : '-';
              el.querySelector('#far').textContent = !b || !f ? '-' : drop ? 'orange, dim' : 'same as the start';
              el.querySelector('#w').innerHTML = box(Array.from({ length: LEDS }, (_, i) => { const fade = drop ? i / LEDS : 0; return '<circle cx="' + (28 + i * 17) + '" cy="80" r="7" fill="' + (b ? (drop && fade > 0.5 ? '#e07b39' : '#f8f8f8') : '#ddd') + '" stroke="' + K + '" stroke-width="1.5"/>'; }).join('') + '<text x="20" y="40" font-size="13" font-weight="900">30 NeoPixels, white at ' + (b || '?') + ' %</text><text x="20" y="130" font-size="12" font-weight="900">' + (ma ? ma + ' mA of ' + (cap || '?') + ' mA' : '') + '</text>', 'Strip of 30 NeoPixels', 150);
              api.hl(b ? [2, 3] : [1]);
              if (!b || !s || !f) { if (b && s === 'usb' && ma > 500) api.say(ma + ' mA is more than the 500 mA a computer USB port gives. The port shuts down or the Pico resets.'); return; }
              if (ma > cap) api.say(ma + ' mA is more than the ' + cap + ' mA the supply can give.');
              else if (drop) api.say('At ' + ma + ' mA the thin copper strip loses voltage along its length. The far pixels get too little for blue, so white turns orange. Feed power in at both ends.');
              else if (ma > cap * 0.8) api.say(ma + ' mA is over 80 % of the ' + cap + ' mA supply. Leave headroom: turn the brightness down.');
              else api.done(ma + ' mA at ' + b + ' % brightness, from the power bank, with GND shared. Under 80 % of 2100 mA, and every pixel shows the same colour.');
            };
            pick(el, '[data-b]', (x) => { b = +x.dataset.b; run(); });
            pick(el, '[data-s]', (x) => { s = x.dataset.s; run(); });
            pick(el, '[data-f]', (x) => { f = x.dataset.f; run(); });
            run();
          } },
        code: ['import neopixel', 'np = neopixel.NeoPixel(Pin(16), 30)', 'np.fill((102, 0, 0))            # 40 % red: 255 x 0.4', 'np.write()', '# strip + to the power bank, strip GND to Pico GND'],
        saboteur: { level: 'amber', incident: 'At the rehearsal the sign was set to bright white. The first pixels were white, but the far end turned orange and dim.', should: 'The same white all along.', now: 'Orange at the far end.',
          steps: { look: ['See where the red and black power wires join the strip.', 'Only at the first pixel. Nothing at the far end.'], measure: ['Meter 5 V at the first pixel and at the last pixel.', '5.0 V at the start, 4.1 V at the end.'], print: ['np.fill((40, 40, 40)); np.write() for dim white.', 'At low brightness the whole strip is the same white.'], change: ['Run a second pair of power wires to the far end (both ends fed).', 'Even white all along.'] },
          options: ['The far pixels are faulty', 'Power only went in at one end, so at high current the voltage dropped along the strip and the far pixels could not make blue', 'The data wire is too long'], answer: 1, how: '<b>Case closed.</b> A strip is thin copper. High current drops voltage along it. Feed power at both ends, or keep the brightness down.' },
        lock: { type: 'order', title: 'Code lock 3: light the strip', task: 'Put the code in order.', lines: ['import neopixel', 'np = neopixel.NeoPixel(Pin(16), 30)', 'np.fill((102, 0, 0))', 'np.write()'], shuffle: [2, 3, 0, 1], why: 'Import, make the strip object, set the colours, then send them with write().', hint: 'Nothing lights until write() sends the colours.' },
        log: 'CHAPTER 3: GLOW LIKE PŌHUTUKAWA\nNeoPixel full white: about 60 mA each. 30 x 60 = 1800 mA.\nBudget under 80 % of the supply: 40 % brightness = 720 mA from a 2.1 A power bank.\nHigh current fed at one end: voltage drop, far end turns orange.\nSaboteur case: power fed at one end only.\nOne thing I would change: ____',
        remix: 'Make a slow "breathing" glow (brighter and dimmer over 4 seconds) that never goes above 40 %.' },
      /* ---------------- 4 ---------------- */
      { id: 'c4', title: 'The sign\'s four moods', level: 'amber', badge: 'State shaper', badgeColour: C.p,
        story: [['whaea', 'Welcome while guests arrive, quiet during speeches, a soft glow for karakia, and off at night.'], ['ella', 'That is a state machine: four modes, and each press moves to the next one. The trick is making one press move exactly one step.']],
        predict: { q: 'Code: if mode == 0: mode = 1, then if mode == 1: mode = 2. Mode starts at 0. After one run, mode is...', options: ['1', '2', '0'], answer: 1, explain: 'the second if sees the new mode 1 straight away and moves it again to 2.' },
        sim: { title: 'Fix the mode switch', task: 'Pick how the code moves to the next mode, then press the button four times. The sign must go WELCOME, QUIET, KARAKIA, OFF and back to WELCOME.', start: 'Pick a style, then press.',
          init(el, api) {
            el.innerHTML = '<p><b>Code style</b></p><div class="row" role="group" aria-label="style"><button class="btn" data-st="if">if, if, if, if</button><button class="btn" data-st="elif">if, elif, elif, elif</button><button class="btn" data-st="table">NEXT table</button></div><div class="row"><button class="btn" id="press">Press the button</button><button class="btn" id="reset">Start again</button></div><div id="w"></div><div class="readout"><div><small>mode now</small><b id="mode">WELCOME</b></div><div><small>presses</small><b id="np">0</b></div></div>';
            let st = '', m = 0, n = 0, seen = [0];
            const step = (x) => { if (st === 'if') { if (x === 0) x = 1; if (x === 1) x = 2; if (x === 2) x = 3; if (x === 3) x = 0; return x; } return (x + 1) % 4; };
            const draw = () => {
              el.querySelector('#mode').textContent = MODES[m]; el.querySelector('#np').textContent = n;
              el.querySelector('#w').innerHTML = box(MODES.map((md, i) => '<rect x="' + (20 + i * 135) + '" y="50" width="120" height="50" rx="10" fill="' + (i === m ? C.r : '#f1f5f9') + '" stroke="' + K + '" stroke-width="2"/><text x="' + (80 + i * 135) + '" y="80" text-anchor="middle" font-size="12" font-weight="900" fill="' + (i === m ? '#fff' : K) + '">' + md + '</text>').join('') + '<text x="20" y="140" font-size="12" font-weight="900">visited: ' + seen.map((s) => MODES[s]).join(' > ') + '</text>', 'Sign mode ' + MODES[m], 160);
            };
            const run = () => {
              draw(); api.hl(st === 'if' ? [0, 1] : st ? [0, 1, 2, 3, 4] : []);
              if (st === 'if' && n > 0) api.say('Each press runs all four ifs in a row: 0 becomes 1, then 2, then 3, then 0 again. The sign never leaves WELCOME.');
              else if (st && st !== 'if' && n >= 4 && seen.slice(0, 5).join() === '0,1,2,3,0') api.done('Four presses: WELCOME, QUIET, KARAKIA, OFF, WELCOME. ' + (st === 'table' ? 'A NEXT table makes every move one look-up.' : 'elif stops after the first match, so one press is one step.'));
              else if (st && n > 0) api.say('Mode is ' + MODES[m] + '. Keep pressing.');
            };
            pick(el, '[data-st]', (b) => { st = b.dataset.st; m = 0; n = 0; seen = [0]; run(); });
            el.querySelector('#press').onclick = () => { if (!st) { api.say('Pick a code style first.'); return; } m = step(m); n++; seen.push(m); run(); };
            el.querySelector('#reset').onclick = () => { m = 0; n = 0; seen = [0]; run(); };
            run();
          } },
        code: ['WELCOME, QUIET, KARAKIA, OFF = 0, 1, 2, 3', 'NEXT = {WELCOME: QUIET, QUIET: KARAKIA, KARAKIA: OFF, OFF: WELCOME}', 'if pressed_flag:', '    pressed_flag = False', '    mode = NEXT[mode]               # exactly one step'],
        saboteur: { level: 'amber', incident: 'During speeches the caretaker pressed once to go from WELCOME to QUIET. The sign jumped straight to KARAKIA instead.', should: 'WELCOME to QUIET.', now: 'WELCOME to KARAKIA.',
          steps: { look: ['Read the mode code.', 'if mode == WELCOME: mode = QUIET, then a second if: if mode == QUIET: mode = KARAKIA.'], measure: ['Check the button bounce with the debounce from chapter 2.', 'One clean press: the debounce works.'], print: ['print(mode) after each line.', 'It goes 0, 1, 2 in one run.'], change: ['Use elif (or the NEXT table).', 'One press, one mode.'] },
          options: ['The button bounced', 'Two separate ifs ran one after the other, so the second one saw the new mode and moved it again', 'The OLED was too slow'], answer: 1, how: '<b>Case closed.</b> With separate ifs, a change in one is seen by the next. Use elif or a NEXT table.' },
        lock: { type: 'fill', title: 'Code lock 4: one step each', task: 'Fill the gaps.', lines: ['if mode == WELCOME: mode = QUIET', '___ mode == QUIET: mode = KARAKIA', 'NEXT = {..., OFF: ___}'], slots: [{ options: ['elif', 'if', 'while'], answer: 'elif' }, { options: ['WELCOME', 'OFF', 'QUIET'], answer: 'WELCOME' }], why: 'elif stops after the first match, and after OFF the sign starts again at WELCOME.', hint: 'Which keyword only runs if the one above did not? Where does the circle start again?' },
        log: 'CHAPTER 4: THE SIGN\'S FOUR MOODS\nState machine: WELCOME > QUIET > KARAKIA > OFF > WELCOME.\nSeparate ifs can move two steps in one press. Use elif, or a NEXT table.\nThe interrupt only sets a flag; the main loop changes the mode.\nSaboteur case: two ifs, WELCOME jumped to KARAKIA.\nOne thing I would change: ____',
        remix: 'Show the mode name on the OLED for 2 seconds each time it changes, then go back to the programme.' },
      /* ---------------- 5 ---------------- */
      { id: 'c5', title: 'Two cores, one sign', level: 'amber', badge: 'Core sharer', badgeColour: C.y,
        story: [['tai', 'The glow animation stutters every time the screen updates.'], ['ella', 'The Pico 2 W has two cores. Core 1 can run the lights while core 0 runs the screen and button. But they share the message, and that is where it gets tricky.']],
        predict: { q: 'Core 0 writes a new two-line message, one line at a time. Core 1 reads both lines at any moment. What can go wrong?', options: ['Nothing, cores take turns', 'Core 1 can read a new top line with the old bottom line', 'The Pico restarts'], answer: 1, explain: 'if core 1 reads between the two writes, it sees half old, half new.' },
        sim: { title: 'Share without tearing', task: 'Choose how the two cores share the message. Run 1000 frames: no torn messages, and the glow must stay smooth (at least 50 frames a second).', start: 'Choose a way to share.',
          init(el, api) {
            el.innerHTML = '<p><b>How the cores share the message</b></p><div class="row" role="group" aria-label="sharing"><button class="btn" data-k="none">both use it freely</button><button class="btn" data-k="one">one core does everything</button><button class="btn" data-k="lock">a lock around reads and writes</button></div><div id="w"></div><div class="readout"><div><small>torn messages in 1000 frames</small><b id="torn">-</b></div><div><small>glow frames a second</small><b id="fps">-</b></div></div>';
            const R = { none: [37, 60], one: [0, 12], lock: [0, 58] };
            const run = (k) => {
              const r = R[k]; el.querySelector('#torn').textContent = r[0]; el.querySelector('#fps').textContent = r[1];
              el.querySelector('#w').innerHTML = box('<rect x="20" y="30" width="200" height="60" rx="10" fill="' + C.s + '"/><text x="120" y="66" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">core 0: screen, button</text><rect x="340" y="30" width="200" height="60" rx="10" fill="' + C.r + '"/><text x="440" y="66" text-anchor="middle" font-size="12" font-weight="900" fill="#fff">core 1: lights</text><rect x="200" y="120" width="160" height="50" rx="8" fill="#fff" stroke="' + K + '" stroke-width="3"/><text x="280" y="150" text-anchor="middle" font-size="12" font-weight="900">' + (k === 'lock' ? 'message + lock' : 'message') + '</text>', 'Two cores sharing a message', 190);
              api.hl(k === 'lock' ? [0, 1, 2, 3] : [4]);
              if (k === 'none') api.say('37 of 1000 frames showed a new top line with an old bottom line. Core 1 read in the middle of core 0 writing.');
              else if (k === 'one') api.say('No tearing, but one core now does everything and the glow drops to 12 frames a second. It stutters.');
              else api.done('A lock around both writes and the read: 0 torn messages and 58 frames a second. Hold the lock for as short a time as you can.');
            };
            el.querySelectorAll('[data-k]').forEach((b) => b.onclick = () => { el.querySelectorAll('[data-k]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); run(b.dataset.k); });
          } },
        code: ['import _thread', 'lock = _thread.allocate_lock()', 'with lock:                       # core 0: both lines together', '    msg[0] = top; msg[1] = bottom', '_thread.start_new_thread(lights, ())   # core 1 runs lights()'],
        saboteur: { level: 'amber', incident: 'At the end of karakia the screen said "Nau mai, haere mai" on top and "Quiet please" underneath, together.', should: 'Two matching lines.', now: 'A new top line with an old bottom line.',
          steps: { look: ['Read where core 0 changes the message and where core 1 reads it.', 'msg[0] and msg[1] are set on two lines with no lock; core 1 reads them any time.'], measure: ['Count torn frames over 10 minutes with a test counter.', 'About 4 in every 100 frames.'], print: ['Print both lines every time core 1 reads them.', 'Now and then the pair does not match.'], change: ['Put "with lock:" around the two writes and around the read.', 'No torn frames.'] },
          options: ['The OLED is faulty', 'Core 1 read the message between core 0\'s two writes, because nothing stopped them using it at the same time', 'The power bank was low'], answer: 1, how: '<b>Case closed.</b> Two cores sharing data need a lock, so a read never lands in the middle of a write.' },
        lock: { type: 'order', title: 'Code lock 5: share safely', task: 'Put the code in order.', lines: ['lock = _thread.allocate_lock()', 'with lock:', 'msg[0] = top', 'msg[1] = bottom'], shuffle: [3, 1, 0, 2], why: 'Make the lock once, then hold it while both lines change.', hint: 'The lock must exist before you use it, and both lines change inside it.' },
        log: 'CHAPTER 5: TWO CORES, ONE SIGN\nCore 0: screen and button. Core 1: lights (_thread.start_new_thread).\nShared data needs a lock: allocate_lock(), then "with lock:" around writes and reads.\nNo lock: 37 torn frames in 1000. One core only: glow stutters at 12 fps.\nSaboteur case: new top line with an old bottom line.\nOne thing I would change: ____',
        remix: 'Add a second shared value, the brightness, and change it from the button without tearing either the message or the brightness.' },
      /* ---------------- 6 ---------------- */
      { id: 'c6', title: 'A whole day on a power bank (boss)', level: 'red', badge: 'Marae guardian', badgeColour: C.r,
        story: [['whaea', 'The kaumātua day runs from 8 in the morning to 4 in the afternoon. There is no plug near the door.'], ['tai', 'A 10000 mAh power bank gives about ' + BANK_5V + ' mAh at 5 V after its converter. The Pico and screen take about ' + BASE + ' mA, plus the lights.']],
        predict: { q: 'The sign draws about 765 mA. The bank gives about ' + BANK_5V + ' mAh at 5 V. About how long does it last?', options: ['About 8 hours', 'About 2 hours', 'About 3 days'], answer: 0, explain: BANK_5V + ' / 765 is about 8.2 hours.' },
        sim: { title: 'Make it last the day, safely', task: 'Choose the brightness, the flash rate and what happens in QUIET mode. Last at least 8 hours, never flash faster than 3 times a second, and keep the power bank awake.', start: 'Choose the settings.',
          init(el, api) {
            el.innerHTML = '<p><b>Brightness</b></p><div class="row" role="group" aria-label="brightness"><button class="btn" data-b="100">100 %</button><button class="btn" data-b="40">40 %</button><button class="btn" data-b="10">10 %</button></div><p><b>Welcome sparkle</b></p><div class="row" role="group" aria-label="flash"><button class="btn" data-h="5">5 flashes a second</button><button class="btn" data-h="1">1 gentle pulse a second</button></div><p><b>QUIET mode</b></p><div class="row" role="group" aria-label="quiet"><button class="btn" data-q="off">all lights off</button><button class="btn" data-q="keep">keep-alive load (100 Ω, 0.5 W, about 50 mA)</button></div><div id="w"></div><div class="readout"><div><small>current</small><b id="ma">-</b></div><div><small>lasts</small><b id="hrs">-</b></div><div><small>in QUIET</small><b id="qt">-</b></div></div>';
            let b = 0, h = 0, q = '';
            const run = () => {
              const ma = b ? BASE + LEDS * MA_LED * b / 100 : 0, hrs = ma ? BANK_5V / ma : 0;
              el.querySelector('#ma').textContent = ma ? ma + ' mA' : '-';
              el.querySelector('#hrs').textContent = ma ? hrs.toFixed(1) + ' h' : '-';
              el.querySelector('#qt').textContent = !q ? '-' : q === 'off' ? BASE + ' mA: bank switches off' : (BASE + 50) + ' mA: stays on';
              el.querySelector('#w').innerHTML = box('<text x="20" y="34" font-size="13" font-weight="900">Battery life against an 8 hour day (8:00 to 16:00)</text><rect x="20" y="50" width="520" height="30" rx="6" fill="#eef2f7" stroke="' + K + '" stroke-width="2"/><rect x="20" y="50" width="' + Math.min(520, hrs / 12 * 520) + '" height="30" rx="6" fill="' + (hrs >= 8 ? C.g : C.r) + '"/><line x1="' + (20 + 8 / 12 * 520) + '" y1="44" x2="' + (20 + 8 / 12 * 520) + '" y2="88" stroke="' + K + '" stroke-width="3"/><text x="' + (24 + 8 / 12 * 520) + '" y="104" font-size="11" font-weight="900">8 h</text>', 'Battery life ' + hrs.toFixed(1) + ' hours', 120);
              api.hl(q === 'keep' ? [3, 4] : [0, 1, 2]);
              if (h === 5) api.say('5 flashes a second is in the range that can trigger seizures in people with photosensitive epilepsy. Keep it at 3 or fewer; a gentle pulse is safer.');
              else if (b && hrs < 8) api.say(hrs.toFixed(1) + ' hours. The sign dies before the day ends.');
              else if (b && h && q === 'off') api.say('In QUIET the sign only draws about ' + BASE + ' mA. Many power banks switch themselves off below about 50 to 100 mA, so the sign never comes back.');
              else if (b && h === 1 && q === 'keep') api.done(hrs.toFixed(1) + ' hours at ' + b + ' % brightness, a gentle 1 pulse a second, and a 50 mA keep-alive load in QUIET keeps the bank awake (one dim pixel only adds about 1 mA, not enough). Safe and lasts the whole day.');
            };
            pick(el, '[data-b]', (x) => { b = +x.dataset.b; run(); });
            pick(el, '[data-h]', (x) => { h = +x.dataset.h; run(); });
            pick(el, '[data-q]', (x) => { q = x.dataset.q; run(); });
            run();
          } },
        code: ['BRIGHT = 40                     # % : about ' + (BASE + LEDS * MA_LED * 40 / 100) + ' mA, about ' + (BANK_5V / (BASE + LEDS * MA_LED * 40 / 100)).toFixed(1) + ' h', 'FLASH_HZ = 1                    # never more than 3 (photosensitive safety)', 'def breathe(t): return BRIGHT * (1 + math.sin(t * 2 * math.pi * FLASH_HZ)) / 2', 'if mode == QUIET:', '    np.fill((0, 0, 0)); np.write(); keepalive.on()   # 100 Ω 0.5 W across 5 V via a transistor: about 50 mA keeps the bank awake'],
        saboteur: { level: 'red', incident: 'The sign died at 10:30, in the middle of the speeches, and never came back. The power bank still showed 90 %.', should: 'Run all day.', now: 'Dead from 10:30.',
          steps: { look: ['Read what QUIET mode does.', 'np.fill((0, 0, 0)): every light off.'], measure: ['Meter the current in QUIET mode.', 'About 45 mA.'], print: ['Log a line every minute to see when it stopped.', 'The last line is 10:31, one minute after QUIET started.'], change: ['Switch on a 50 mA keep-alive load in QUIET (about 95 mA total).', 'The bank stays awake all day.'] },
          options: ['The power bank was flat', 'In QUIET mode the current fell so low that the power bank thought nothing was plugged in and switched itself off', 'The Pico crashed in QUIET mode'], answer: 1, how: '<b>Case closed.</b> Many power banks switch off below a small current. Keep a small load on, or choose a bank with an always-on mode.' },
        lock: { type: 'fill', title: 'Code lock 6: safe and awake', task: 'Fill the gaps.', lines: ['FLASH_HZ = ___    # photosensitive safe', 'if mode == QUIET: keepalive.on()  # keeps the ___ awake'], slots: [{ options: ['1', '5', '10'], answer: '1' }, { options: ['power bank', 'Pico', 'OLED'], answer: 'power bank' }], why: 'Stay at 3 flashes a second or fewer, and keep a small load so the power bank does not switch off.', hint: 'What is the safe flash limit? What switched itself off at 10:30?' },
        log: 'CHAPTER 6: A WHOLE DAY ON A POWER BANK\n10000 mAh bank: about ' + BANK_5V + ' mAh at 5 V. Pico + OLED about ' + BASE + ' mA.\n100 %: about 3.4 h. 40 %: about 8.2 h. 10 %: about 28 h.\nNever flash faster than 3 a second. Many banks switch off below 50 to 100 mA: keep a small load.\nSaboteur case: QUIET mode let the bank switch off.\nOne thing I would change: ____',
        remix: 'Show the estimated hours left on the OLED, worked out from the time on so far and the brightness used.' },
    ],
  };
})();
