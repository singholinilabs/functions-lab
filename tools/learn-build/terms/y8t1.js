/*META{"kit":true,"folder":"y8t1-stream-keepers/","title":"Stream Keepers: Year 8 Term 1","description":"Year 8 BBC micro:bit story lab on data logging: help the local stream care group collect real data. Log readings with the data logger, choose a sensible sample rate, draw the right graph, smooth noisy data with an average, run a fair comparison and present a claim backed by evidence.","theme":{"bg":"#EAF6F6","panel":"#ffffff","ink":"#0F3B3B","muted":"#2f5b5b","brand":"#1F7A7A","brandInk":"#ffffff","a1":"#1F7A7A","a2":"#D9822B","a3":"#4C6FBF","line":"#cfe7e7","bar":"#a8d6d6","simBg":"#f4fbfb","link":"#0F3B3B","focus":"#D9822B","bubble":"#ffffff"}}META*/
(function () {
  const L = window.LabKit, K = '#0F3B3B';
  const C = { t: '#1F7A7A', o: '#D9822B', b: '#4C6FBF', g: '#4E9A4A', p: '#9B4F96' };
  const people = {
    aroha: { name: 'Aroha, stream care group leader (the client)', svg: L.face('#8d5524', '#111', C.t, 'A', K) },
    sam: { name: 'Sam, Year 8', svg: L.face('#f1c7a1', '#a0522d', C.o, 'S', K) },
    priya: { name: 'Priya, Year 8', svg: L.face('#c68642', '#111', C.b, 'P', K) },
    dev: { name: 'Mr Dev, science teacher', svg: L.face('#e0ac69', '#333', C.g, 'D', K) },
    koura: { name: 'Kōura the freshwater crayfish', svg: L.mascot('#d9efef', C.o, 'K', K) },
  };
  /* a small line or bar chart from values */
  const chart = (vals, kind, label, hi) => { const max = Math.max(...vals, 1), w = 480 / vals.length; let s = '<line x1="50" y1="140" x2="540" y2="140" stroke="' + K + '" stroke-width="2"/><line x1="50" y1="10" x2="50" y2="140" stroke="' + K + '" stroke-width="2"/>';
    if (kind === 'line') s += '<polyline fill="none" stroke="' + (hi || C.t) + '" stroke-width="4" points="' + vals.map((v, i) => (60 + i * w) + ',' + (140 - v / max * 120)).join(' ') + '"/>';
    else s += vals.map((v, i) => '<rect x="' + (56 + i * w) + '" y="' + (140 - v / max * 120) + '" width="' + (w - 8) + '" height="' + (v / max * 120) + '" fill="' + (hi || C.b) + '"/>').join('');
    return L.box(s, label, 160, K); };
  window.TERM = {
    id: 'y8t1', short: 'Stream Keepers', tag: 'Year 8 · Term 1 · BBC micro:bit · data logging', title: 'Stream Keepers',
    footer: '© 2026 Parminder Singh. All rights reserved.', people, saboteurReporter: 'dev', codeTitle: 'MakeCode (blocks shown as JavaScript)',
    hook: 'The stream behind the school used to have kōura. Aroha\'s care group thinks the water got too warm and too dark with weeds, but the council wants <b>data</b>, not feelings. Your class becomes the data team: micro:bits that log light and temperature for days. And Mr Dev keeps finding strange numbers in the files.',
    art: L.scene('#d6eef0', '#5d8f6a', 'A stream with ferns, a micro:bit in a clear box on a stake and a crayfish under a rock', K, '<path d="M0 230 C 100 200, 200 260, 400 220 L400 300 L0 300Z" fill="#6fb3d2"/><rect x="190" y="150" width="8" height="80" fill="#6b4f2a"/><rect x="172" y="130" width="44" height="30" rx="5" fill="#e9f7ff" stroke="' + K + '" stroke-width="3"/><rect x="182" y="137" width="24" height="16" fill="#111"/><ellipse cx="300" cy="255" rx="30" ry="10" fill="#8a6d4a"/>'),
    brief: [['aroha', 'Kia ora. We need numbers the council will trust: how warm and how bright the stream is, day and night.'], ['priya', 'The micro:bit V2 can save readings to a file on itself, then we open it on a laptop.'], ['dev', 'Good data is boring and careful. I will check every file you bring back.']],
    safety: 'Stay out of the water: loggers go on a stake at the bank, with an adult present. The micro:bit lives in a sealed clear box on 2 x AAA. Wash hands after the stream visit.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on <a href="teacher.html">teacher.html</a>.',
    project: { title: 'A data question for a real group', who: 'aroha', client: 'a group at school or nearby that needs evidence (garden, sports, library, care group)', brief: 'Ask a group what they wish they could measure, log it with micro:bits and give them a graph and a claim.', constraints: ['micro:bit V2 data logger', 'At least two days of data', 'A fair comparison'], criteria: ['The group understands your graph', 'Your claim matches your data', 'You say what the data cannot show'], avoid: 'No loggers in water or on roads.' },
    comics: [L.comic('sample', 1, 'Ira and the snapshot camera', 'This comic shows logging as taking snapshots: too few miss the story, too many fill the memory.', [
      ['#fff4cc', 'A snapshot', 'every so often', 'Ira: "A logger is a camera for numbers. Click: light 112. Click: 18 °C."'],
      ['#e0f2f1', 'Too slow: one a day', 'miss the night', 'One click a day misses night and day. The story is lost.'],
      ['#fde2e4', 'Too fast: 100 a second', 'memory full by lunch', 'Clicking too fast fills the memory long before the week ends.'],
      ['#ede9fe', 'Just right', 'every 10 minutes', 'Every 10 minutes catches sunrise and sunset and lasts for days.'],
      ['#dbeafe', 'Each row has a time', 'so you can graph it', 'The logger writes the time beside each reading. Time goes on the x axis.'],
      ['#f1f5f9', 'Snapshots, not truth', 'a wobble is not a trend', 'Where the map breaks: one odd snapshot is not a change. Look at many.'],
    ], { q: 'You want to see how the stream changes over a whole week. How often should you log?', options: ['100 times a second', 'Every 10 minutes', 'Once a week'], answer: 1, panel: 3, yes: 'Yes. Often enough to see the day, slow enough to last the week.' }, K, C.t)],
    chapters: [
      { id: 'c1', title: 'First log', level: 'green', badge: 'Logger', badgeColour: C.t, comic: 'sample',
        story: [['aroha', 'Start small. Can it save light readings at all?'], ['sam', 'datalogger.log saves a row. Then we plug in and open the file.']],
        predict: { q: 'You unplug the micro:bit. Are the saved readings lost?', options: ['Yes, all gone', 'No, they stay in the micro:bit\'s storage', 'Only half'], answer: 1, explain: 'The V2 data logger saves to storage that keeps data with the power off.' },
        sim: L.choice({ title: 'Log the light', task: 'Choose what you log and how you name the column.', groups: [{ key: 'what', label: 'log', options: [['show', 'show number on the screen only'], ['log', 'datalogger.log a row']] }, { key: 'col', label: 'column name', options: [['x', '"x"'], ['light', '"light"']] }], reads: [['file', 'what you find on the laptop']],
          calc(s) { const r = { read: { file: '-' }, hl: [0] }; if (!s.what || !s.col) return r;
            if (s.what === 'show') return Object.assign(r, { read: { file: 'no file at all' }, msg: 'Showing a number does not save it. When you look away, it is gone. Use datalogger.log.' });
            if (s.col === 'x') return Object.assign(r, { read: { file: 'a column called x' }, msg: 'It saved, but next week nobody knows what "x" was. Name columns clearly.' });
            return Object.assign(r, { read: { file: 'time, light: 112, 115, 98...' }, hl: [0, 1], done: true, msg: 'A file with a time column and a clear "light" column. Your first real data.' }); },
          win: { what: 'log', col: 'light' }, traps: [[{ what: 'show', col: 'light' }, 'does not save'], [{ what: 'log', col: 'x' }, 'Name columns']] }),
        code: ['datalogger.includeTimestamp(FlashLogTimeStampFormat.Minutes)', 'datalogger.log(datalogger.createCV("light", input.lightLevel()))'],
        saboteur: { level: 'green', incident: 'Mr Dev opened the file and it was empty.', should: 'Rows of readings.', now: 'Empty file.',
          steps: { look: ['Read the code.', 'The log line is inside on button B.'], measure: ['Count how many times B was pressed.', 'Never.'], print: ['Press B a few times and open the file.', 'Rows appear.'], change: ['Move the log into a timed loop.', 'Rows every interval.'] },
          options: ['The micro:bit is full', 'The log line only ran when B was pressed', 'The laptop deleted it'], answer: 1, how: '<b>Case closed.</b> Code in a button block runs only when that button is pressed.' },
        lock: { type: 'fill', title: 'Code lock 1: save a row', task: 'Fill the gaps.', lines: ['datalogger.___(datalogger.createCV("light", input.lightLevel()))', '// the column is called "___"'], slots: [{ options: ['log', 'show', 'clear'], answer: 'log' }, { options: ['light', 'x', 'thing'], answer: 'light' }], why: 'log saves a row; clear names help later.', hint: 'We want to SAVE, not show.' },
        log: 'CHAPTER 1: FIRST LOG\ndatalogger.log saves a row with a time.\nName columns clearly.\nSaboteur case: logging only on a button.\nMy first reading: ____',
        remix: 'Log temperature as a second column in the same row.' },
      { id: 'c2', title: 'How often?', level: 'green', badge: 'Sample setter', badgeColour: C.o,
        story: [['priya', 'The logger will sit by the stream for a whole week.'], ['dev', 'Then choose how often it logs, before you walk away.']],
        predict: { q: 'Logging every 10 ms, what happens first?', options: ['Batteries last a year', 'Storage fills up long before the week ends', 'Nothing'], answer: 1, explain: 'Hundreds of rows a second fill the storage fast.' },
        sim: L.choice({ title: 'Choose the sample rate', task: 'Choose how often to log for a one-week stream study. Read how long the storage lasts.', groups: [{ key: 'rate', label: 'log every', options: [['10ms', '10 milliseconds'], ['10min', '10 minutes'], ['1day', '1 day']] }], reads: [['rows', 'rows in a week'], ['ok', 'result']],
          calc(s) { const r = { read: { rows: '-', ok: '-' }, hl: [0] }; if (!s.rate) return r;
            const rows = { '10ms': 7 * 24 * 3600 * 100, '10min': 7 * 24 * 6, '1day': 7 }[s.rate];
            if (s.rate === '10ms') return Object.assign(r, { read: { rows: rows.toLocaleString('en-NZ'), ok: 'storage full on day 1' }, msg: rows.toLocaleString('en-NZ') + ' rows will not fit. The log stops on the first morning.' });
            if (s.rate === '1day') return Object.assign(r, { read: { rows: '7', ok: 'misses day and night' }, svg: chart([12, 14, 13, 15, 14, 13, 12], 'line', '7 points'), msg: 'Only 7 rows. You never see the stream warm up in the day and cool at night.' });
            return Object.assign(r, { read: { rows: String(rows), ok: 'whole week, day and night' }, svg: chart([11, 13, 17, 19, 14, 11, 12, 14, 18, 20, 15, 12], 'line', 'every 10 minutes, days and nights'), hl: [0], done: true, msg: rows + ' rows: easily fits, and you can see every sunrise and sunset.' }); },
          win: { rate: '10min' }, traps: [[{ rate: '10ms' }, 'will not fit'], [{ rate: '1day' }, 'Only 7']] }),
        code: ['loops.everyInterval(600000, function () {   // 600000 ms = 10 minutes', '  datalogger.log(datalogger.createCV("light", input.lightLevel()), datalogger.createCV("temp", input.temperature()))', '})'],
        saboteur: { level: 'green', incident: 'Mr Dev says the week-long file stops on Monday morning.', should: 'Data all week.', now: 'Stops after a few hours.',
          steps: { look: ['Read the interval.', 'everyInterval(100).'], measure: ['Count rows per minute in the file.', '600 rows a minute.'], print: ['Show a cross when storage is full.', 'Cross on Monday morning.'], change: ['Set the interval to 600000.', 'Lasts the week.'] },
          options: ['Flat batteries', 'Logging far too often filled the storage', 'The stream froze'], answer: 1, how: '<b>Case closed.</b> Match the sample rate to how long you need to log.' },
        lock: { type: 'fill', title: 'Code lock 2: every 10 minutes', task: 'Fill the gaps.', lines: ['loops.everyInterval(___, function () {', '  // 1 minute = ___ ms'], slots: [{ options: ['600000', '100', '10'], answer: '600000' }, { options: ['60000', '1000', '60'], answer: '60000' }], why: '10 minutes is 600 000 ms; 1 minute is 60 000 ms.', hint: '1 second is 1000 ms.' },
        log: 'CHAPTER 2: HOW OFTEN?\nToo fast fills storage. Too slow misses the story.\n10 minutes = 600 000 ms.\nSaboteur case: interval far too short.\nMy rows per day: ____',
        remix: 'Work out how many rows one month would make at your rate.' },
      { id: 'c3', title: 'The right graph', level: 'amber', badge: 'Grapher', badgeColour: C.b,
        story: [['aroha', 'The council will look at one picture. Make it the right one.'], ['sam', 'Temperature over time, or the shady site against the sunny site?']],
        predict: { q: 'Which graph shows how temperature changes through a day?', options: ['A line graph with time across the bottom', 'A pie chart', 'A bar for each site'], answer: 0, explain: 'Change over time: a line graph with time on the x axis.' },
        sim: L.choice({ title: 'Draw the graph', task: 'Choose the graph type and what goes on the x axis, to show a day of stream temperature.', groups: [{ key: 'kind', label: 'graph', options: [['line', 'line graph'], ['bar', 'bar chart']] }, { key: 'x', label: 'x axis', options: [['time', 'time'], ['temp', 'temperature']] }], reads: [['shows', 'what the council sees']],
          calc(s) { const r = { read: { shows: '-' }, hl: [] }; if (!s.kind || !s.x) return r; const d = [11, 12, 14, 17, 19, 18, 15, 12];
            if (s.x === 'temp') return Object.assign(r, { read: { shows: 'a confusing jumble' }, msg: 'Temperature is what you measured, so it goes up the side. Time goes across.' });
            if (s.kind === 'bar') return Object.assign(r, { read: { shows: 'many separate bars' }, svg: chart(d, 'bar', 'bars over time'), msg: 'It works, but bars break a smooth change into blocks. A line shows the change better.' });
            return Object.assign(r, { read: { shows: 'warms to 19 °C mid-afternoon' }, svg: chart(d, 'line', 'line graph, time across'), done: true, msg: 'A line with time across: the stream warms to 19 °C in the afternoon and cools at night. Clear at a glance.' }); },
          win: { kind: 'line', x: 'time' }, traps: [[{ kind: 'line', x: 'temp' }, 'goes up the side'], [{ kind: 'bar', x: 'time' }, 'A line shows']] }),
        code: ['// open the data file on a laptop: Visual preview or a spreadsheet', '// x axis: time   y axis: temp (°C)   type: line'],
        saboteur: { level: 'amber', incident: 'Mr Dev says the graph shows the stream at 36 °C at noon.', should: 'About 19 °C.', now: '36 °C.',
          steps: { look: ['Look at where the logger was.', 'The clear box sat in full sun on a rock.'], measure: ['Put a thermometer in the shade beside it.', '19 °C in shade.'], print: ['Log in the shade for an hour.', 'About 19 °C.'], change: ['Move the box into shade, near the water.', 'Sensible readings.'] },
          options: ['The stream boiled', 'The box sat in direct sun and heated up like a greenhouse', 'The graph was upside down'], answer: 1, how: '<b>Case closed.</b> The micro:bit measures its own box. Keep it shaded.' },
        lock: { type: 'fill', title: 'Code lock 3: graph settings', task: 'Fill the gaps.', lines: ['// graph type: ___', '// x axis: ___'], slots: [{ options: ['line', 'pie', 'bar'], answer: 'line' }, { options: ['time', 'temp', 'light'], answer: 'time' }], why: 'Change over time is a line with time across.', hint: 'What goes along the bottom when things change over time?' },
        log: 'CHAPTER 3: THE RIGHT GRAPH\nChange over time: line graph, time across.\nMeasured value up the side, with units.\nSaboteur case: logger in direct sun.\nMy graph title: ____',
        remix: 'Add a second line for light on the same time axis.' },
      { id: 'c4', title: 'Smooth the wobble', level: 'amber', badge: 'Smoother', badgeColour: C.g,
        story: [['priya', 'The light numbers jump around every time a leaf moves.'], ['dev', 'Take several readings and log the average.']],
        predict: { q: 'You average 5 quick readings before logging. What happens to random wobble?', options: ['It gets bigger', 'It gets smaller', 'It stays the same'], answer: 1, explain: 'Random ups and downs cancel out in an average.' },
        sim: L.choice({ title: 'Average the readings', task: 'Choose how many readings you average and when you divide.', groups: [{ key: 'n', label: 'readings per log', options: [['1', '1'], ['5', '5']] }, { key: 'div', label: 'divide the total by', options: [['n', 'how many readings'], ['none', 'nothing (log the total)']] }], reads: [['val', 'logged value'], ['wob', 'wobble']],
          calc(s) { const r = { read: { val: '-', wob: '-' }, hl: [0] }; if (!s.n || !s.div) return r; const rs = [150, 170, 155, 135, 165], n = Number(s.n), tot = rs.slice(0, n).reduce((a, b) => a + b, 0);
            if (s.div === 'none' && n > 1) return Object.assign(r, { read: { val: String(tot), wob: '-' }, msg: 'You logged the total, ' + tot + '. Light only goes to 255 here: that number is impossible. Divide by how many.' });
            if (n === 1) return Object.assign(r, { read: { val: '150', wob: '± 18' }, svg: chart([150, 172, 135, 165, 140, 170], 'line', 'single readings', C.o), msg: 'One reading per log: the graph zig-zags with every leaf. Average a few.' });
            return Object.assign(r, { read: { val: String(tot / n), wob: '± 4' }, svg: chart([155, 158, 152, 156, 154, 157], 'line', 'averaged readings'), hl: [0, 1, 2], done: true, msg: 'Total ' + tot + ' ÷ 5 = ' + (tot / n) + '. The wobble shrinks and the real pattern shows.' }); },
          win: { n: '5', div: 'n' }, traps: [[{ n: '1', div: 'n' }, 'zig-zags'], [{ n: '5', div: 'none' }, 'impossible']] }),
        code: ['let total = 0', 'for (let i = 0; i < 5; i++) { total += input.lightLevel(); basic.pause(200) }', 'datalogger.log(datalogger.createCV("light", total / 5))'],
        saboteur: { level: 'amber', incident: 'Mr Dev saw every light value about five times too big.', should: 'Up to 255.', now: 'Around 775.',
          steps: { look: ['Read the log line.', 'It logs total.'], measure: ['Add five readings by hand.', 'About 775.'], print: ['Show total / 5.', 'About 155.'], change: ['Log total / 5.', 'Sensible values.'] },
          options: ['The sun was very bright', 'It logged the total instead of the average', 'Five sensors'], answer: 1, how: '<b>Case closed.</b> An average is the total divided by how many.' },
        lock: { type: 'fill', title: 'Code lock 4: average', task: 'Fill the gaps.', lines: ['for (let i = 0; i < ___; i++) { total += input.lightLevel() }', 'datalogger.log(datalogger.createCV("light", total ___ 5))'], slots: [{ options: ['5', '50', '1'], answer: '5' }, { options: ['/', '*', '+'], answer: '/' }], why: 'Add five readings, divide by five.', hint: 'Average = total divided by how many.' },
        log: 'CHAPTER 4: SMOOTH THE WOBBLE\nAverage = total ÷ how many.\nAveraging shrinks random wobble.\nSaboteur case: logged the total.\nMy wobble before and after: ____',
        remix: 'Try averaging 10 readings. Is it worth the extra time?' },
      { id: 'c5', title: 'A fair comparison', level: 'red', badge: 'Fair tester', badgeColour: C.p,
        story: [['aroha', 'Is the weedy bend warmer than the shady bend? That is what the council asked.'], ['sam', 'Two loggers. But they must be set up the same way.']],
        predict: { q: 'What makes the comparison fair?', options: ['Different days, different heights', 'Same time, same height, same box, only the place changes', 'Whatever is easiest'], answer: 1, explain: 'Change one thing (the place). Keep the rest the same.' },
        sim: L.choice({ title: 'Set up two loggers', task: 'Choose when the two loggers run and how high they sit.', groups: [{ key: 'when', label: 'when', options: [['diff', 'weedy bend Monday, shady bend Thursday'], ['same', 'both on the same days']] }, { key: 'h', label: 'height above water', options: [['diff', 'one 10 cm, one 1 m'], ['same', 'both 20 cm']] }], reads: [['diffc', 'difference (°C)'], ['trust', 'can you trust it?']],
          calc(s) { const r = { read: { diffc: '-', trust: '-' }, hl: [] }; if (!s.when || !s.h) return r;
            if (s.when === 'diff') return Object.assign(r, { read: { diffc: '4.1', trust: 'no' }, msg: 'Thursday was a hotter day. You cannot tell if the place or the weather made the difference. Same days.' });
            if (s.h === 'diff') return Object.assign(r, { read: { diffc: '3.0', trust: 'no' }, msg: 'Air at 1 m is not like air near the water. Keep the height the same.' });
            return Object.assign(r, { read: { diffc: '2.3', trust: 'yes' }, svg: chart([12, 15, 19, 21, 16, 12], 'line', 'weedy bend') + chart([11, 13, 16, 18, 14, 11], 'line', 'shady bend', C.b), done: true, msg: 'Same days, same height, same boxes. The weedy bend is 2.3 °C warmer in the afternoon. A fair result.' }); },
          win: { when: 'same', h: 'same' }, traps: [[{ when: 'diff', h: 'same' }, 'Same days'], [{ when: 'same', h: 'diff' }, 'Keep the height']] }),
        code: ['// fair test: change ONE thing (the place)', '// keep the same: days, height (20 cm), box, sample rate, shade cover'],
        saboteur: { level: 'red', incident: 'Mr Dev says logger B reads 2 °C warmer than A, even side by side on a desk.', should: 'Equal on the desk.', now: 'B 2 °C warmer.',
          steps: { look: ['Compare the two boxes.', 'Box B is black plastic, box A is clear.'], measure: ['Swap the micro:bits between boxes.', 'The warmth follows the black box.'], print: ['Log both in clear boxes.', 'Within 0.3 °C.'], change: ['Use matching clear boxes.', 'Fair.'] },
          options: ['B is a faulty micro:bit', 'The black box absorbs more heat, so the setups were not the same', 'Desks are warm'], answer: 1, how: '<b>Case closed.</b> Check your loggers side by side before a comparison.' },
        lock: { type: 'fill', title: 'Code lock 5: fair test', task: 'Fill the gaps.', lines: ['// change only: the ___', '// keep the same: days, ___ and box'], slots: [{ options: ['place', 'day', 'box'], answer: 'place' }, { options: ['height', 'place', 'colour of the stream'], answer: 'height' }], why: 'One change; everything else matched.', hint: 'What did the council want to compare?' },
        log: 'CHAPTER 5: FAIR COMPARISON\nChange one thing. Keep the rest the same.\nTest loggers side by side first.\nSaboteur case: black box vs clear box.\nMy difference: ____ °C',
        remix: 'Add a third site. What must stay the same?' },
      { id: 'c6', title: 'The council meeting (boss)', level: 'red', badge: 'Stream keeper', badgeColour: C.t,
        story: [['aroha', 'Five minutes with the council. They will ask hard questions.'], ['dev', 'A claim, the evidence and what your data cannot show.']],
        predict: { q: 'Which is the strongest claim?', options: ['"The weeds are killing all the kōura"', '"Over 7 days the weedy bend was 2.3 °C warmer each afternoon"', '"It feels warmer"'], answer: 1, explain: 'A claim your data actually shows, with numbers.' },
        sim: L.choice({ title: 'Present to the council', task: 'Choose your claim and what you say about limits.', groups: [{ key: 'claim', label: 'claim', options: [['big', '"Weeds killed the kōura"'], ['data', '"The weedy bend was 2.3 °C warmer each afternoon for 7 days"']] }, { key: 'lim', label: 'limits', options: [['none', 'say nothing about limits'], ['say', '"We did not measure oxygen or count kōura"']] }], reads: [['council', 'the council says']],
          calc(s) { const r = { read: { council: '-' }, hl: [] }; if (!s.claim || !s.lim) return r;
            if (s.claim === 'big') return Object.assign(r, { read: { council: '"Where is your kōura data?"' }, msg: 'You did not measure kōura. Claim only what your data shows.' });
            if (s.lim === 'none') return Object.assign(r, { read: { council: '"What about oxygen?"' }, msg: 'A good claim, but they find a gap you did not mention. Say your limits first.' });
            return Object.assign(r, { read: { council: '"Clear and honest. We will fund weed clearing and more logging."' }, done: true, msg: 'A claim with numbers, a fair graph and honest limits. The council trusts your team.' }); },
          win: { claim: 'data', lim: 'say' }, traps: [[{ claim: 'big', lim: 'say' }, 'Claim only'], [{ claim: 'data', lim: 'none' }, 'limits']] }),
        code: ['// claim: what the data shows, with numbers and units', '// evidence: the fair graph | limits: what we did not measure'],
        saboteur: { level: 'red', incident: 'Mr Dev found the times on the graph are 12 hours wrong: warmest at midnight.', should: 'Warmest mid-afternoon.', now: 'Warmest at midnight.',
          steps: { look: ['Look at the start time in the file.', 'Logging began at 3 pm, but the graph starts at 3 am.'], measure: ['Check the timestamps: minutes since power-on.', 'Yes, they count from power-on.'], print: ['Write down the real start time on the box.', '3:05 pm on the label.'], change: ['Add the start time when making the graph.', 'Warmest at 3 pm.'] },
          options: ['The stream is warmer at night', 'Timestamps count from power-on and the start time was set wrongly on the graph', 'The logger is broken'], answer: 1, how: '<b>Case closed.</b> Always write the real start time on the logger.' },
        lock: { type: 'order', title: 'Code lock 6: the presentation', task: 'Put it in order.', lines: ['The question the council asked', 'How we measured fairly', 'The graph', 'Our claim, with numbers', 'What our data cannot show'], shuffle: [3, 0, 4, 2, 1], why: 'Question, method, evidence, claim, limits.', hint: 'Start with their question.' },
        log: 'CHAPTER 6: THE COUNCIL\nClaim only what the data shows.\nShow the fair graph. Say the limits.\nSaboteur case: wrong start time on the graph.\nWhat the council decided: ____',
        remix: 'Plan next term\'s logging: what would you measure next, and why?' },
    ],
  };
})();
