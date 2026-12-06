/*META{"kit":true,"folder":"y11t4-maker-own-design/","title":"Maker Collective: Year 11 Term 4","description":"Year 11 own-design term on the Raspberry Pi Pico 2 W in MicroPython: one whole-term project for a real client in your community, with six short clinics: proving a sensor is true, the debugging method in MicroPython, power and batteries, keeping water out, honest graphs from CSV, and a sprint to expo day.","theme":{"bg":"#F3F0FA","panel":"#ffffff","ink":"#241A3A","muted":"#4a3f66","brand":"#7B2CBF","brandInk":"#ffffff","a1":"#7B2CBF","a2":"#2A9D8F","a3":"#F2A900","line":"#e3dcf3","bar":"#d3c3ef","simBg":"#faf8fe","link":"#241A3A","focus":"#2A9D8F","bubble":"#ffffff"}}META*/
(function () {
  const L = window.LabKit, K = '#241A3A';
  const C = { p: '#7B2CBF', t: '#2A9D8F', y: '#F2A900', r: '#D1495B', g: '#2E7D32' };
  const people = {
    rangi: { name: 'Whaea Rangi, community hub coordinator (the client)', svg: L.face('#8d5524', '#d4d4d4', C.t, 'R', K) },
    ella: { name: 'Ella, Year 11 maker', svg: L.face('#f1c7a1', '#7a4a1e', C.y, 'E', K) },
    tai: { name: 'Tai, Year 11 maker', svg: L.face('#a0663f', '#111', C.r, 'T', K) },
    sam: { name: 'Sam, Year 12 mentor who reviews every project', svg: L.face('#e0ac69', '#3b2a1a', C.p, 'S', K) },
    pico: { name: 'Piko the Pico', svg: L.mascot('#efe7fb', C.p, 'P', K) },
  };
  const box = (b, l, h) => L.box(b, l, h, K);
  window.TERM = {
    id: 'y11t4', short: 'Maker Collective', tag: 'Year 11 · Term 4 · your own design', title: 'Maker Collective',
    footer: '© 2026 Parminder Singh. All rights reserved.', people, saboteurReporter: 'sam', codeTitle: 'MicroPython',
    hook: 'This term the community hub opens its doors to makers. Whaea Rangi has a list of real problems from local groups, and <b>you</b> pick one: a stakeholder, a place and a need. You design and build a Pico 2 W device from the first idea to expo day. The six chapters are maker clinics: short missions you do in the week your project needs them.',
    termNote: 'This term is one whole design project, from brief to expo. The six chapters are short clinics: do each one in the week your project needs it.',
    planNote: 'Each week has about three lessons. The whole term is your own design project; the clinics fit in the weeks shown. Every Friday is a stand-up: what I did, what is next, what is blocking me.',
    projectWeeks: 'the whole term',
    weeks: [
      ['Brief', 'Choose a problem from the hub list or your own. Meet your stakeholder. Write the need in one sentence. Kia tūpato safety quiz and kit check.', 'Brief'],
      ['Rangahau', 'Interview two stakeholders, look at two existing solutions, list constraints with numbers. Clinic 1: prove your sensor is true.', 'Rangahau'],
      ['Ideas', 'Three different ideas, quick sketches, decision matrix with weighted criteria. Clinic 2: the debugging method.', 'Ideas'],
      ['Hoahoa', 'Systems diagram, circuit drawing, parts list, power budget, test plan. Teacher signs the plan off.', 'Hoahoa'],
      ['Build sprint 1', 'Build the core: one input, one output working. Clinic 3: power and batteries.', 'Build'],
      ['Build sprint 2', 'Add the second feature. Clinic 4: keeping water and dust out.', 'Build'],
      ['Whakamātau', 'Run your test plan. Fill the test table with real numbers. Clinic 5: honest graphs.', 'Whakamātau'],
      ['Improve', 'Fix the worst result from testing. Log version 2 and why. Stakeholder feedback round.', 'Improve'],
      ['Polish', 'Enclosure, labels, a one-page user guide. Clinic 6: sprint to expo day.', 'Improve'],
      ['Share', 'Expo for the stakeholders and the hub. Reflection, post-quiz and badges.', 'Share']],
    brief: [['rangi', 'Kia ora koutou. The hub has a list: a kai cupboard that runs out without warning, a mower shed left open at night, a pool that is too cold for the babies\' swim class. Pick one, or bring your own.'], ['sam', 'You know the Pico now. This term nobody tells you what to build. The clinics give you the skills just in time.'], ['ella', 'I am going for the kai cupboard. A shelf that knows when it is nearly empty.']],
    safety: 'USB, AA batteries or a USB power bank only. No mains and no loose lithium cells. Water and electronics stay apart: sealed box, drip loop, nothing wet near the USB socket. Ask before you use any tool in the workshop.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on the teacher page, under Fault keys.',
    project: { title: 'A Pico 2 W device for a community need', who: 'rangi', client: 'a real stakeholder from a community group or the hub list', brief: 'Find a real need in your community, then design, build, test and improve a Pico 2 W device that meets it, with your stakeholder involved at every stage.', constraints: ['Pico 2 W, MicroPython, kit sensors and outputs', 'A power budget and a test plan before you build', 'Safe near water if it goes outside or near a sink'], criteria: ['Your stakeholder says it meets the need', 'Test table with real numbers and two versions', 'Runs for the time your brief says'], avoid: 'No mains. No 5 V on Pico pins.' },
    comics: [L.comic('truth', 1, 'Ira checks the reading', 'This comic shows how to check a sensor against a reference before trusting it.', [
      ['#fff4cc', 'Is 23.4 °C true?', 'Check against something you trust.', 'Ira: "A number on a screen is not the truth. It is a guess until you check it."'],
      ['#e0f2f1', 'Reference thermometer: 21.0', 'Pico sensor: 23.4', 'Put a trusted thermometer next to the sensor. They disagree by 2.4 °C.'],
      ['#fde2e4', 'Check 3 points:', 'cold, room, warm', 'Check at three temperatures, not one. Is the gap the same each time?'],
      ['#ede9fe', 'Gap is always +2.4', 'offset = -2.4', 'If the gap is the same, subtract it. That is an offset calibration.'],
      ['#dbeafe', 'Gap grows with temp?', 'then it is a gain error', 'If the gap grows, the slope is wrong. Use two points to fix gain and offset.'],
      ['#f1f5f9', 'Re-check after a week', 'sensors drift', 'Where the map breaks: sensors drift with age and dirt. Check again later.'],
    ], { q: 'Your sensor reads 25.0 when the reference says 22.6. The gap is the same at every temperature. What offset do you add?', options: ['-2.4', '+2.4', '0'], answer: 0, panel: 3, yes: 'Yes. 25.0 - 2.4 = 22.6.' }, K, C.p)],
    chapters: [
      { id: 'c1', title: 'Clinic 1: prove it is true', level: 'green', badge: 'Truth teller', badgeColour: C.t, comic: 'truth',
        story: [['ella', 'My shelf scale says 2.3 kg for an empty shelf.'], ['sam', 'Then it is not yet a measurement. Check it against something you trust, at more than one point.']],
        predict: { q: 'The sensor reads 2 % high at every point. Which fix is right?', options: ['An offset', 'A gain (multiply) correction', 'A new sensor'], answer: 1, explain: 'a fixed percentage error grows with the reading: that is a gain error, fixed by multiplying.' },
        sim: L.choice({ title: 'Calibrate the shelf', task: 'Choose how many reference points to check and how to correct. The shelf must read within 50 g at empty, half and full.', groups: [{ key: 'pts', label: 'Check against reference weights at', options: [['1', 'one point (empty)'], ['2', 'two points (empty and full)']] }, { key: 'fix', label: 'Correct with', options: [['off', 'offset only'], ['both', 'offset and gain']] }], reads: [['e', 'error at empty'], ['h', 'error at half'], ['f', 'error at full']],
          calc(s) { const r = { read: { e: '-', h: '-', f: '-' }, hl: [0] }; if (!s.pts || !s.fix) return r;
            if (s.fix === 'off') return Object.assign(r, { read: { e: '0 g', h: '+120 g', f: '+240 g' }, msg: 'The offset fixes the empty reading, but the error grows with weight. That is a gain error too.' });
            if (s.pts === '1') return Object.assign(r, { read: { e: '0 g', h: '?', f: '?' }, msg: 'With one point you cannot find the gain. You need a second known weight.' });
            return Object.assign(r, { read: { e: '0 g', h: '+10 g', f: '0 g' }, hl: [0, 1, 2, 3], done: true, msg: 'Two reference points give both the offset and the gain. Within 10 g everywhere.' }); },
          win: { pts: '2', fix: 'both' }, traps: [[{ pts: '2', fix: 'off' }, 'gain error'], [{ pts: '1', fix: 'both' }, 'second known']] }),
        code: ['raw0, raw1 = 8420, 61200          # readings at 0 kg and 5 kg (reference weights)', 'GAIN = 5.0 / (raw1 - raw0)', 'OFFSET = raw0', 'kg = (raw - OFFSET) * GAIN'],
        saboteur: { level: 'green', incident: 'The kai shelf said it was half full. It was empty.', should: 'Read 0 kg when empty.', now: 'About 2.3 kg.',
          steps: { look: ['Look at the shelf.', 'A wooden tray was added on top after calibration.'], measure: ['Weigh the tray on the kitchen scale.', '2.3 kg.'], print: ['print(raw) with the shelf empty.', 'Higher than the saved raw0.'], change: ['Re-zero (new raw0) with the tray on.', 'Empty reads 0 kg.'] },
          options: ['The sensor is broken', 'A tray was added after calibration, so the zero point moved', 'The Pico is too slow'], answer: 1, how: '<b>Case closed.</b> Anything that changes the set-up changes the calibration. Re-check after every change.' },
        lock: { type: 'fill', title: 'Code lock 1: calibrate', task: 'Fill the gaps.', lines: ['GAIN = 5.0 / (raw1 - ___)', 'kg = (raw - OFFSET) * ___'], slots: [{ options: ['raw0', 'raw', '5.0'], answer: 'raw0' }, { options: ['GAIN', 'OFFSET', 'raw1'], answer: 'GAIN' }], why: 'Gain is the known change over the raw change; then remove the offset and scale.', hint: 'Two points give a slope: rise over run.' },
        log: 'CLINIC 1: PROVE IT IS TRUE\nCheck against a reference at two or more points.\nOffset: same gap everywhere. Gain: gap grows with the reading.\nRe-check after any change to the set-up.\nMy sensor and its check: ____',
        remix: 'Write a calibration routine your stakeholder can run with two known objects and a button.' },
      { id: 'c2', title: 'Clinic 2: the debugging method', level: 'green', badge: 'Bug hunter', badgeColour: C.y,
        story: [['tai', 'Nothing works and I changed five things.'], ['sam', 'Undo them. Look, measure, print, then change one thing. Write each step down.']],
        predict: { q: 'You change three things and it works. What have you learned?', options: ['Which change fixed it', 'Nothing certain about the cause', 'That all three were needed'], answer: 1, explain: 'with three changes at once you cannot tell which one mattered.' },
        sim: L.choice({ title: 'Debug the mower-shed alarm', task: 'The shed alarm never sounds. Choose the first step and how many changes to make at a time. Find the real cause.', groups: [{ key: 'first', label: 'First step', options: [['rewrite', 'rewrite the program'], ['repl', 'test the reed switch in the REPL']] }, { key: 'n', label: 'Changes at a time', options: [['3', 'three'], ['1', 'one']] }], reads: [['clue', 'clue'], ['found', 'cause found']],
          calc(s) { const r = { read: { clue: '-', found: '-' }, hl: [0] };
            if (s.first === 'rewrite') return Object.assign(r, { read: { clue: 'none', found: 'no' }, msg: 'A rewrite takes a lesson and the same bug comes back. Gather clues first.' });
            if (s.first === 'repl' && s.n === '3') return Object.assign(r, { read: { clue: 'switch reads 1 always', found: 'not sure' }, msg: 'It works after three changes, but you cannot say which one fixed it.' });
            if (s.first === 'repl' && s.n === '1') return Object.assign(r, { read: { clue: 'switch reads 1 always', found: 'yes' }, hl: [0, 1, 2], done: true, msg: 'The REPL showed the switch never changes. One change (PULL_UP to PULL_DOWN for a switch to 3V3) fixed it, and now you know why.' });
            return r; },
          win: { first: 'repl', n: '1' }, traps: [[{ first: 'rewrite' }, 'Gather clues'], [{ first: 'repl', n: '3' }, 'which one']] }),
        code: ['>>> from machine import Pin', '>>> s = Pin(14, Pin.IN, Pin.PULL_DOWN)   # switch goes to 3V3', '>>> s.value()      # open the door, close it, read again'],
        saboteur: { level: 'green', incident: 'The REPL shows garbage after every reset.', should: 'Clean text.', now: 'Random symbols.',
          steps: { look: ['Check what program reads the serial port.', 'An old serial terminal is still open at the wrong speed.'], measure: ['Check the Pico runs.', 'The LED blinks: it runs.'], print: ['Close the other terminal, use only Thonny.', 'Clean text.'], change: ['One terminal at a time.', 'Fixed.'] },
          options: ['The Pico is faulty', 'Two programs were fighting over the same serial port', 'MicroPython needs reinstalling'], answer: 1, how: '<b>Case closed.</b> Only one program can own a serial port. Close the others.' },
        lock: { type: 'order', title: 'Code lock 2: the method', task: 'Put the method in order.', lines: ['Look: compare the wiring with the plan', 'Measure: predict, then meter it', 'Print: show what the Pico sees', 'Change: one thing, then test again'], shuffle: [3, 0, 2, 1], why: 'Cheapest clues first, and one change at a time.', hint: 'Which step costs nothing and needs no tools?' },
        log: 'CLINIC 2: THE DEBUGGING METHOD\nLook, measure, print, then change ONE thing.\nThe REPL tests one part without the whole program.\nKeep a bug log: symptom, clues, change, result.\nMy worst bug and its cause: ____',
        remix: 'Start a bug log page in your journal and log every bug for the rest of the term.' },
      { id: 'c3', title: 'Clinic 3: power for the whole job', level: 'amber', badge: 'Power planner', badgeColour: C.r,
        story: [['tai', 'The pool sensor must last a whole month on batteries.'], ['sam', 'Add up every part\'s current, then decide how it sleeps.']],
        predict: { q: 'Awake the Pico 2 W with Wi-Fi draws about 50 mA. On 2000 mAh, awake all the time, it lasts about...', options: ['40 hours', '40 days', '4 hours'], answer: 0, explain: '2000 / 50 = 40 hours, not even two days.' },
        sim: L.choice({ title: 'Last the month', task: 'Choose how the device waits between readings and how often it sends. It must last 30 days (a month of swim classes) on 3 x AA (about 2000 mAh).', groups: [{ key: 'wait', label: 'Between readings', options: [['awake', 'stay awake, Wi-Fi on'], ['light', 'machine.lightsleep(), Wi-Fi off'], ['deep', 'machine.deepsleep()']] }, { key: 'every', label: 'Send every', options: [['1', '1 minute'], ['15', '15 minutes']] }], reads: [['avg', 'average current'], ['days', 'lasts']],
          calc(s) { const r = { read: { avg: '-', days: '-' }, hl: [0] }; if (!s.wait || !s.every) return r;
            const awake = 5, aw = 50, sl = { awake: 50, light: 2, deep: 1.3 }[s.wait], T = +s.every * 60, avg = s.wait === 'awake' ? 50 : (awake * aw + (T - awake) * sl) / T, days = 2000 / avg / 24;
            const read = { avg: avg.toFixed(1) + ' mA', days: days.toFixed(1) + ' days' };
            if (days < 30) return Object.assign(r, { read, msg: days.toFixed(1) + ' days. Not a month yet.' });
            return Object.assign(r, { read, hl: [0, 1, 2], done: true, msg: avg.toFixed(1) + ' mA average, about ' + days.toFixed(0) + ' days: sleep between readings and send every ' + s.every + ' minutes.' }); },
          win: { wait: 'light', every: '15' }, traps: [[{ wait: 'awake', every: '15' }, 'Not a month'], [{ wait: 'light', every: '1' }, 'Not a month']] }),
        code: ['while True:', '    send(read_temp())               # about 5 s awake with Wi-Fi', '    machine.lightsleep(15 * 60 * 1000)   # 15 min, Wi-Fi off'],
        saboteur: { level: 'amber', incident: 'The pool sensor died on day 2, though the maths said 3 weeks.', should: 'Three weeks.', now: 'Two days.',
          steps: { look: ['Read the main loop.', 'lightsleep is called, but Wi-Fi is never switched off before it.'], measure: ['Meter the current while it sleeps.', 'About 40 mA, not 2 mA.'], print: ['Print wlan.active() before sleeping.', 'True.'], change: ['wlan.active(False) before sleeping.', 'About 2 mA asleep.'] },
          options: ['The batteries were fake', 'Wi-Fi stayed on during sleep, so the sleep current was 20 times higher than planned', 'The sensor is broken'], answer: 1, how: '<b>Case closed.</b> Measure the sleep current; never trust the plan alone.' },
        lock: { type: 'fill', title: 'Code lock 3: sleep right', task: 'Fill the gaps.', lines: ['wlan.active(___)          # before sleeping', 'machine.lightsleep(15 * 60 * ___)'], slots: [{ options: ['False', 'True', '0.5'], answer: 'False' }, { options: ['1000', '60', '1'], answer: '1000' }], why: 'Wi-Fi off saves the most, and lightsleep takes milliseconds.', hint: 'What should Wi-Fi be while asleep? What unit does lightsleep use?' },
        log: 'CLINIC 3: POWER FOR THE WHOLE JOB\nAverage current = (awake time x awake mA + sleep time x sleep mA) / total time.\nAlways measure the real sleep current.\nMy power budget: ____ mA average, ____ days.\nOne thing I would change: ____',
        remix: 'Log the battery voltage every day and graph how it falls.' },
      { id: 'c4', title: 'Clinic 4: keep the water out', level: 'amber', badge: 'Box builder', badgeColour: C.t,
        story: [['rangi', 'The pool sensor lives on the pool fence. Rain, sun and splashing kids.'], ['tai', 'A sealed box, a gland for the cable, a drip loop, and the temperature probe outside the box.']],
        predict: { q: 'A clear sealed box in full sun. The air sensor inside reads...', options: ['The true air temperature', 'Several degrees too warm', 'Too cold'], answer: 1, explain: 'sun heats the box like a tiny glasshouse.' },
        sim: L.choice({ title: 'Build the pool box', task: 'Choose the box, the cable entry and where the probe goes. No water inside, and the reading within 0.5 °C of the pool.', groups: [{ key: 'box', label: 'Box', options: [['open', 'an open takeaway tub'], ['sealed', 'IP65 sealed box']] }, { key: 'cable', label: 'Cable enters', options: [['hole', 'a drilled hole'], ['gland', 'a cable gland with a drip loop']] }, { key: 'probe', label: 'Probe', options: [['in', 'inside the box'], ['out', 'waterproof probe in the water']] }], reads: [['wet', 'water inside'], ['err', 'reading error']],
          calc(s) { const r = { read: { wet: '-', err: '-' }, hl: [0] }; if (!s.box || !s.cable || !s.probe) return r;
            const wet = s.box === 'open' || s.cable === 'hole', err = s.probe === 'in' ? '+6.0 °C' : '0.3 °C';
            const read = { wet: wet ? 'yes' : 'no', err };
            if (wet) return Object.assign(r, { read, msg: s.box === 'open' ? 'Rain gets straight in an open tub.' : 'Water runs along the cable and in through the hole. Use a gland and a drip loop.' });
            if (s.probe === 'in') return Object.assign(r, { read, msg: 'Dry, but the sensor reads the hot air in the box, not the pool.' });
            return Object.assign(r, { read, hl: [0, 1], done: true, msg: 'Sealed box, gland and drip loop, probe in the water: dry inside and within 0.3 °C.' }); },
          win: { box: 'sealed', cable: 'gland', probe: 'out' }, traps: [[{ box: 'open', cable: 'gland', probe: 'out' }, 'open tub'], [{ box: 'sealed', cable: 'hole', probe: 'out' }, 'along the cable'], [{ box: 'sealed', cable: 'gland', probe: 'in' }, 'hot air']] }),
        code: ['from ds18x20 import DS18X20', 'from onewire import OneWire', 'ds = DS18X20(OneWire(Pin(22)))     # waterproof probe in the pool', '# wiring: probe data to GP22 with a 4.7 kΩ pull-up to 3V3 (one-wire needs it), probe red to 3V3, black to GND', 'roms = ds.scan(); ds.convert_temp(); time.sleep_ms(750)', 'water = ds.read_temp(roms[0])'],
        saboteur: { level: 'amber', incident: 'After a wet weekend the pool sensor reported nothing, and the box had water in the bottom.', should: 'Dry and reporting.', now: 'Water inside.',
          steps: { look: ['Follow the cable into the box.', 'It runs downhill straight into the gland, no loop.'], measure: ['Take the Pico and battery out, put a dry tissue in the empty box, then pour water on the cable outside.', 'Drips run along the cable into the box: the tissue gets wet.'], print: ['Check the logs.', 'Last reading Saturday 3 am, during the rain.'], change: ['Add a drip loop below the gland.', 'Water drips off the loop, box stays dry.'] },
          options: ['The box was cracked', 'With no drip loop, rain ran along the cable and into the gland', 'The probe leaked'], answer: 1, how: '<b>Case closed.</b> Water follows cables downhill. A drip loop gives it a low point to fall off before the box.' },
        lock: { type: 'fill', title: 'Code lock 4: the probe', task: 'Fill the gaps.', lines: ['ds.convert_temp(); time.sleep_ms(___)', 'water = ds.read_temp(roms[___])'], slots: [{ options: ['750', '0', '75000'], answer: '750' }, { options: ['0', '1', '-1'], answer: '0' }], why: 'A DS18B20 needs up to 750 ms to convert, and the first probe found is roms[0].', hint: 'How long does the probe need? Where does a list start?' },
        log: 'CLINIC 4: KEEP THE WATER OUT\nSealed box (IP65), cable gland, drip loop. Pour tests on the EMPTY box only (tissue inside, electronics out).\nDS18B20 data line: 4.7 kΩ pull-up to 3V3.\nMeasure the thing, not the box: probe outside, in the water or in shade.\nSaboteur case: no drip loop.\nMy enclosure plan: ____',
        remix: 'Add a desiccant sachet and a humidity check inside the box.' },
      { id: 'c5', title: 'Clinic 5: honest graphs', level: 'amber', badge: 'Honest grapher', badgeColour: C.g,
        story: [['ella', 'My graph shows the kai cupboard emptying super fast!'], ['sam', 'Check your y-axis. Does it start at zero? A cut axis can make a small change look huge.']],
        predict: { q: 'A y-axis from 4.8 kg to 5.0 kg shows a drop of 0.1 kg as...', options: ['A tiny dip', 'Half the height of the graph', 'Nothing'], answer: 1, explain: 'the whole axis is only 0.2 kg tall, so 0.1 kg fills half of it.' },
        sim: L.choice({ title: 'Make the graph honest', task: 'Choose the y-axis start, the units and the time range. The graph must show the stakeholder the real pattern.', groups: [{ key: 'y', label: 'y-axis starts at', options: [['cut', '4.8 kg'], ['zero', '0 kg']] }, { key: 'u', label: 'Labels', options: [['none', 'no units'], ['units', 'kg and day names']] }, { key: 'range', label: 'Time shown', options: [['day', 'one day'], ['month', 'four weeks']] }], reads: [['looks', 'what it looks like']],
          calc(s) { const r = { read: { looks: '-' }, hl: [0] }; if (!s.y || !s.u || !s.range) return r;
            if (s.y === 'cut') return Object.assign(r, { read: { looks: 'huge crash' }, msg: 'A cut axis turns a small 0.1 kg change into a cliff. Start bar and level graphs at zero.' });
            if (s.u === 'none') return Object.assign(r, { read: { looks: 'a mystery line' }, msg: 'Without units nobody knows if it is kg, items or %.' });
            if (s.range === 'day') return Object.assign(r, { read: { looks: 'flat' }, msg: 'One day hides the weekly pattern: the cupboard empties every Thursday.' });
            return Object.assign(r, { read: { looks: 'Thursday dips, honest' }, hl: [0, 1, 2], done: true, msg: 'Zero-based axis, units and four weeks: the stakeholder sees the cupboard empties each Thursday, so the next delivery moves to Wednesday.' }); },
          win: { y: 'zero', u: 'units', range: 'month' }, traps: [[{ y: 'cut', u: 'units', range: 'month' }, 'cliff'], [{ y: 'zero', u: 'none', range: 'month' }, 'units'], [{ y: 'zero', u: 'units', range: 'day' }, 'weekly pattern']] }),
        code: ['# garden.csv style: day,kg', 'rows = [line.split(",") for line in open("shelf.csv")]', 'by_day = {}', 'for day, kg in rows: by_day.setdefault(day, []).append(float(kg))'],
        saboteur: { level: 'amber', incident: 'The expo poster showed the cupboard "emptying in 2 hours". The stakeholder panicked.', should: 'An honest picture.', now: 'A scary cliff.',
          steps: { look: ['Read the y-axis.', 'It starts at 4.8 kg.'], measure: ['Find the real change in the data.', '0.1 kg in 2 hours.'], print: ['Print min and max of the data.', '4.85 and 4.95.'], change: ['Start the axis at zero.', 'A gentle dip.'] },
          options: ['The data was wrong', 'The y-axis started at 4.8 kg, so a tiny change looked enormous', 'The scale was broken'], answer: 1, how: '<b>Case closed.</b> Axes that do not start at zero can mislead. Show units and enough time.' },
        lock: { type: 'fill', title: 'Code lock 5: honest axis', task: 'Fill the gaps.', lines: ['y_min = ___       # level graphs start here', 'label = "Shelf weight (___)"'], slots: [{ options: ['0', 'min(data)', '4.8'], answer: '0' }, { options: ['kg', '', 'units'], answer: 'kg' }], why: 'Start at zero and say the unit.', hint: 'Where should the axis of an amount start?' },
        log: 'CLINIC 5: HONEST GRAPHS\nStart amount axes at zero. Label units. Show enough time to see the pattern.\nSaboteur case: cut axis made a cliff.\nMy graph and what it really shows: ____',
        remix: 'Add a line for the average and say in one sentence what the graph means for your stakeholder.' },
      { id: 'c6', title: 'Clinic 6: sprint to expo (boss)', level: 'red', badge: 'Maker', badgeColour: C.p,
        story: [['sam', 'Two weeks to expo. You have five features on your list and time for three.'], ['rangi', 'I would rather have three that work every time than five that sometimes work.']],
        predict: { q: 'With 30 hours left, which plan is best?', options: ['Build all five features at once', 'Finish and test the must-haves, then add extras if time is left', 'Start again with a new idea'], answer: 1, explain: 'must-haves first, tested, then extras only if time is left.' },
        sim: L.choice({ title: 'Plan the sprint', task: 'Choose which features to build and when to test. Reach expo with a device that works every time, within 30 hours.', groups: [{ key: 'scope', label: 'Build', options: [['all', 'all five features'], ['must', 'the three must-haves']] }, { key: 'test', label: 'Testing', options: [['end', 'on expo eve'], ['each', 'after each feature']] }], reads: [['hours', 'hours needed'], ['works', 'works at expo']],
          calc(s) { const r = { read: { hours: '-', works: '-' }, hl: [0] }; if (!s.scope || !s.test) return r;
            if (s.scope === 'all') return Object.assign(r, { read: { hours: '44 h', works: 'half' }, msg: '44 hours of work in 30: two features are half done at expo.' });
            if (s.test === 'end') return Object.assign(r, { read: { hours: '26 h', works: 'one crash' }, msg: 'Testing only on expo eve finds a bug with no time to fix it.' });
            return Object.assign(r, { read: { hours: '28 h', works: 'every time' }, hl: [0, 1, 2], done: true, msg: 'Three must-haves, each tested as it is built: 28 hours, and it works every time at expo.' }); },
          win: { scope: 'must', test: 'each' }, traps: [[{ scope: 'all', test: 'each' }, '44 hours'], [{ scope: 'must', test: 'end' }, 'expo eve']] }),
        code: ['MUST = ["read shelf", "alert at 20 %", "weekly graph"]', 'NICE = ["web page", "battery report"]', 'for f in MUST: build(f); test(f)', 'if hours_left > 6: build(NICE[0]); test(NICE[0])'],
        saboteur: { level: 'red', incident: 'At expo the device froze after 20 minutes on the table.', should: 'Run all day.', now: 'Froze at 20 minutes.',
          steps: { look: ['Read the newest feature, added the night before.', 'It appends every reading to a list that is never cleared.'], measure: ['Print gc.mem_free() every minute.', 'It falls steadily to zero.'], print: ['Check the error in the REPL.', 'MemoryError.'], change: ['Keep only the last 100 readings.', 'Runs all day.'] },
          options: ['The Pico overheated', 'A late feature filled the memory with a list that kept growing', 'The power bank switched off'], answer: 1, how: '<b>Case closed.</b> Untested late features break demos. Test for hours, not minutes, and watch memory.' },
        lock: { type: 'fill', title: 'Code lock 6: keep it small', task: 'Fill the gaps.', lines: ['readings.append(kg)', 'if len(readings) > ___: readings.pop(___)'], slots: [{ options: ['100', '0', '1000000'], answer: '100' }, { options: ['0', '-1', '100'], answer: '0' }], why: 'Keep the last 100 readings by removing the oldest, at the front.', hint: 'Which end of the list is the oldest reading?' },
        log: 'CLINIC 6: SPRINT TO EXPO\nMust-haves first, tested one at a time. Extras only if time is left.\nRun the device for hours before expo. Watch gc.mem_free().\nSaboteur case: a growing list froze the demo.\nWhat I would do differently: ____',
        remix: 'Write a one-page user guide your stakeholder can follow without you there.' },
    ],
  };
})();
