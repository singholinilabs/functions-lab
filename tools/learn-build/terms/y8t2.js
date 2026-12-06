/*META{"kit":true,"folder":"y8t2-games-night/","title":"Games Night Coders: Year 8 Term 2","description":"Year 8 BBC micro:bit story lab: move from MakeCode blocks to MicroPython by building games for the library winter games night. Imports and scrolling text, while True loops and sleep, was_pressed and is_pressed, variables with if, elif and else, lists with random choice, and reading real error messages.","theme":{"bg":"#F3EFFA","panel":"#ffffff","ink":"#2A1B47","muted":"#4a3b67","brand":"#5B3FA0","brandInk":"#ffffff","a1":"#5B3FA0","a2":"#E0644A","a3":"#2B8A8A","line":"#e0d8f0","bar":"#cbbbe8","simBg":"#faf8fe","link":"#2A1B47","focus":"#E0644A","bubble":"#ffffff"}}META*/
(function () {
  const L = window.LabKit, K = '#2A1B47';
  const C = { p: '#5B3FA0', o: '#E0644A', t: '#2B8A8A', y: '#E2B33C', g: '#4E9A4A' };
  const people = {
    tui: { name: 'Ms Tui, school librarian (the client)', svg: L.face('#8d5524', '#111', C.p, 'T', K) },
    leo: { name: 'Leo, Year 8', svg: L.face('#f1c7a1', '#d4a017', C.o, 'L', K) },
    hana: { name: 'Hana, Year 8', svg: L.face('#e0ac69', '#111', C.t, 'H', K) },
    fono: { name: 'Mr Fono, the IT technician', svg: L.face('#a0663f', '#111', C.y, 'F', K) },
    kereru: { name: 'Kererū the wood pigeon', svg: L.mascot('#ebe4f7', C.p, 'K', K) },
  };
  const term = (lines, bad) => L.box('<rect x="14" y="10" width="532" height="' + (24 + lines.length * 24) + '" rx="8" fill="#16122a"/>' + lines.map((l, i) => '<text x="28" y="' + (34 + i * 24) + '" font-size="15" font-family="monospace" fill="' + (bad && i === lines.length - 1 ? '#ff8a80' : '#c8f7c5') + '">' + L.esc(l) + '</text>').join(''), 'serial output', 40 + lines.length * 24, K);
  window.TERM = {
    id: 'y8t2', short: 'Games Night Coders', tag: 'Year 8 · Term 2 · BBC micro:bit · MakeCode to MicroPython', title: 'Games Night Coders',
    footer: '© 2026 Parminder Singh. All rights reserved.', people, saboteurReporter: 'fono', codeTitle: 'MicroPython',
    hook: 'The library is running a winter games night, and Ms Tui wants micro:bit games made by your class. This term you leave the blocks behind and type real <b>Python</b>, the language used by scientists and game makers. Typing means new mistakes, and Mr Fono keeps finding games that crash in front of everyone.',
    art: L.scene('#e6def5', '#8c79b8', 'A library at night with beanbags, a table of micro:bit games and a wood pigeon on a bookshelf', K, '<rect x="40" y="110" width="90" height="120" fill="#a0522d" stroke="' + K + '" stroke-width="4"/>' + [0, 1, 2, 3].map((i) => '<rect x="48" y="' + (120 + i * 28) + '" width="74" height="20" fill="' + [C.o, C.t, C.y, C.g][i] + '"/>').join('') + '<rect x="190" y="190" width="170" height="40" rx="6" fill="' + C.p + '" stroke="' + K + '" stroke-width="4"/><rect x="215" y="170" width="34" height="24" rx="4" fill="#111"/><rect x="300" y="170" width="34" height="24" rx="4" fill="#111"/>'),
    brief: [['tui', 'Kia ora koutou! Games night is in ten weeks. Simple games, big fun, and they must not crash.'], ['hana', 'Same micro:bit, new language. The editor is python.microbit.org.'], ['fono', 'I set up the laptops. When a game crashes, I will bring you the error message.']],
    safety: 'Plug and unplug USB gently and keep drinks away from laptops. Breaks every 20 minutes: look away from the screen. Kia tūpato: games for younger children should not flash fast lights.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on the teacher page, under Fault keys.',
    project: { title: 'A Python game for games night', who: 'tui', client: 'a group who will play it (younger students, whānau, library club)', brief: 'Ask your players what games they like, write one in MicroPython and playtest it with them.', constraints: ['MicroPython on the micro:bit', 'Instructions fit on one card', 'No fast flashing lights'], criteria: ['A player learns it in under a minute', 'Ten games in a row with no crash', 'You changed it after a playtest'], avoid: 'Do not copy a game you did not write; credit any idea you borrowed.' },
    comics: [L.comic('blocks', 1, 'Ira learns to read Python', 'This comic matches each MakeCode block with its Python line, so the move feels familiar.', [
      ['#fff4cc', 'on start', '= the top of the file', 'Ira: "Lines at the top run once, like on start."'],
      ['#e0f2f1', 'forever', '= while True:', 'while True: repeats the indented lines for ever.'],
      ['#fde2e4', 'Indents matter', '4 spaces inside', 'The lines inside a loop must be indented. The indent IS the block.'],
      ['#ede9fe', 'pause (ms)', '= sleep(1000)', 'sleep() counts milliseconds too: 1000 is one second.'],
      ['#dbeafe', 'Exact spelling', 'Display is not display', 'Python is fussy: capital letters count. display.scroll, not Display.Scroll.'],
      ['#f1f5f9', 'Errors are clues', 'not failures', 'Where the map breaks: blocks never let you misspell. Python will, then tell you the line.'],
    ], { q: 'Which Python line works like the forever block?', options: ['while True:', 'for ever:', 'repeat:'], answer: 0, panel: 1, yes: 'Yes. while True: repeats for ever.' }, K, C.p)],
    chapters: [
      { id: 'c1', title: 'Hello, Python', level: 'green', badge: 'Pythonista', badgeColour: C.p, comic: 'blocks',
        story: [['tui', 'The welcome screen should scroll GAMES NIGHT.'], ['leo', 'One line? Easy. Oh, it says NameError.']],
        predict: { q: 'You forget "from microbit import *". What happens?', options: ['It works anyway', 'NameError: display is not defined', 'It scrolls slowly'], answer: 1, explain: 'Without the import, Python has never heard of display.' },
        sim: L.choice({ title: 'Write the welcome', task: 'Choose the first line and how the text is written.', groups: [{ key: 'imp', label: 'first line', options: [['none', '(nothing)'], ['imp', 'from microbit import *']] }, { key: 'txt', label: 'scroll line', options: [['noq', 'display.scroll(GAMES NIGHT)'], ['q', 'display.scroll("GAMES NIGHT")']] }], reads: [['out', 'result']],
          calc(s) { const r = { read: { out: '-' }, hl: [0] }; if (!s.imp || !s.txt) return r;
            if (s.imp === 'none') return Object.assign(r, { read: { out: 'crash' }, svg: term(['Traceback (most recent call last):', '  File "main.py", line 1', 'NameError: name \'display\' isn\'t defined'], 1), msg: 'NameError on line 1: Python does not know display. Import microbit first.' });
            if (s.txt === 'noq') return Object.assign(r, { read: { out: 'crash' }, svg: term(['  File "main.py", line 2', 'SyntaxError: invalid syntax'], 1), msg: 'SyntaxError: words need quotation marks to be text.' });
            return Object.assign(r, { read: { out: 'GAMES NIGHT scrolls' }, hl: [0, 1], done: true, msg: 'Import first, text in quotes. GAMES NIGHT scrolls across. Your first Python program.' }); },
          win: { imp: 'imp', txt: 'q' }, traps: [[{ imp: 'none', txt: 'q' }, 'NameError'], [{ imp: 'imp', txt: 'noq' }, 'quotation']] }),
        code: ['from microbit import *', 'display.scroll("GAMES NIGHT")'],
        saboteur: { level: 'green', incident: 'Mr Fono says the welcome game crashed with "NameError: name \'Display\' isn\'t defined".', should: 'Scroll the welcome.', now: 'Crash.',
          steps: { look: ['Read the error: which line?', 'Line 2.'], measure: ['Compare line 2 with the example.', 'Display with a capital D.'], print: ['Type display in lower case and run.', 'It scrolls.'], change: ['Fix the capital.', 'Works.'] },
          options: ['The micro:bit is broken', 'A capital letter: Python is case-sensitive', 'Missing quotes'], answer: 1, how: '<b>Case closed.</b> Read the line number, then compare letter by letter.' },
        lock: { type: 'fill', title: 'Code lock 1: welcome', task: 'Fill the gaps.', lines: ['from ___ import *', 'display.scroll(___)'], slots: [{ options: ['microbit', 'python', 'display'], answer: 'microbit' }, { options: ['"GAMES NIGHT"', 'GAMES NIGHT', 'Games(Night)'], answer: '"GAMES NIGHT"' }], why: 'Import microbit, then text in quotes.', hint: 'Text needs quotation marks.' },
        log: 'CHAPTER 1: HELLO, PYTHON\nfrom microbit import * comes first.\nText goes in quotes. Capitals matter.\nSaboteur case: Display with a capital D.\nMy welcome text: ____',
        remix: 'Show a happy face after the text with display.show(Image.HAPPY).' },
      { id: 'c2', title: 'Loops and timing', level: 'green', badge: 'Looper', badgeColour: C.o,
        story: [['hana', 'The attract screen should blink a heart until someone starts.'], ['leo', 'while True: and sleep(). But how do I make lines go inside the loop?']],
        predict: { q: 'sleep(500) pauses for how long?', options: ['500 seconds', 'Half a second', '5 seconds'], answer: 1, explain: 'sleep counts milliseconds: 500 ms is half a second.' },
        sim: L.choice({ title: 'Blink the heart', task: 'Choose the indent and the sleep time for a gentle blink, about once a second.', groups: [{ key: 'ind', label: 'lines after while True:', options: [['no', 'not indented'], ['yes', 'indented 4 spaces']] }, { key: 'ms', label: 'sleep(...) after each step', options: [['5', '5'], ['500', '500']] }], reads: [['out', 'screen']],
          calc(s) { const r = { read: { out: '-' }, hl: [0] }; if (!s.ind || !s.ms) return r;
            if (s.ind === 'no') return Object.assign(r, { read: { out: 'crash' }, svg: term(['  File "main.py", line 4', 'IndentationError: expected an indented block'], 1), msg: 'IndentationError: the lines inside a loop must be indented.' });
            if (s.ms === '5') return Object.assign(r, { read: { out: 'a fast flicker' }, msg: '5 ms is far too fast: a flicker. Fast flashing is not kind to young players. Use 500.' });
            return Object.assign(r, { read: { out: 'heart on, off, every second' }, hl: [0, 1, 2, 3, 4], done: true, msg: 'Indented lines and sleep(500) twice: a calm blink every second.' }); },
          win: { ind: 'yes', ms: '500' }, traps: [[{ ind: 'no', ms: '500' }, 'IndentationError'], [{ ind: 'yes', ms: '5' }, 'flicker']] }),
        code: ['while True:', '    display.show(Image.HEART)', '    sleep(500)', '    display.clear()', '    sleep(500)'],
        saboteur: { level: 'green', incident: 'Mr Fono says the heart never blinks: it just stays on.', should: 'Blink on and off.', now: 'Always on.',
          steps: { look: ['Look at the indents.', 'Only display.show is indented; the rest are not.'], measure: ['Which lines are inside the loop?', 'Only one.'], print: ['Add print("loop") inside the loop and watch the serial output.', '"loop" prints over and over, very fast.'], change: ['Indent all four lines.', 'It blinks.'] },
          options: ['The heart image is broken', 'Only one line was indented, so the rest were outside the loop', 'sleep is too long'], answer: 1, how: '<b>Case closed.</b> In Python, the indent decides what is inside the loop.' },
        lock: { type: 'order', title: 'Code lock 2: blink', task: 'Put the lines in order.', lines: ['while True:', '    display.show(Image.HEART)', '    sleep(500)', '    display.clear()', '    sleep(500)'], shuffle: [3, 0, 4, 1, 2], why: 'Loop, show, wait, clear, wait.', hint: 'The loop line comes first.' },
        log: 'CHAPTER 2: LOOPS AND TIMING\nwhile True: repeats the indented lines.\nsleep(1000) = 1 second.\nSaboteur case: lines not indented.\nMy blink speed: ____',
        remix: 'Make the heart beat: big heart, small heart, like a pulse.' },
      { id: 'c3', title: 'Press counter', level: 'amber', badge: 'Button coder', badgeColour: C.t,
        story: [['tui', 'A tapping race: who presses A the most in 10 seconds?'], ['hana', 'is_pressed or was_pressed? They sound the same.']],
        predict: { q: 'You count with button_a.is_pressed() in a fast loop. One slow press counts as...', options: ['1', 'Many, because the loop sees it held down many times', '0'], answer: 1, explain: 'is_pressed is true the whole time it is held. was_pressed counts each new press once.' },
        sim: L.choice({ title: 'Count the taps', task: 'Choose the button test and where the count starts.', groups: [{ key: 'btn', label: 'count when', options: [['is', 'button_a.is_pressed()'], ['was', 'button_a.was_pressed()']] }, { key: 'zero', label: 'count = 0 goes', options: [['in', 'inside the loop'], ['out', 'before the loop']] }], reads: [['taps', 'real taps'], ['shown', 'count shown']],
          calc(s) { const r = { read: { taps: '12', shown: '-' }, hl: [0] }; if (!s.btn || !s.zero) return r;
            if (s.zero === 'in') return Object.assign(r, { read: { taps: '12', shown: '0 or 1' }, msg: 'count = 0 inside the loop resets it every time round. Set it once, before the loop.' });
            if (s.btn === 'is') return Object.assign(r, { read: { taps: '12', shown: '437' }, msg: 'is_pressed counts every loop the button is held: 437 for 12 taps. Use was_pressed.' });
            return Object.assign(r, { read: { taps: '12', shown: '12' }, hl: [0, 1, 2, 3], done: true, msg: 'count starts at 0 once, and was_pressed counts each new press. 12 taps, 12 counted.' }); },
          win: { btn: 'was', zero: 'out' }, traps: [[{ btn: 'is', zero: 'out' }, 'was_pressed'], [{ btn: 'was', zero: 'in' }, 'before the loop']] }),
        code: ['count = 0', 'while True:', '    if button_a.was_pressed():', '        count += 1', '        display.show(count, wait=False)  # 10 and up scroll; wait=False keeps the loop counting taps'],
        saboteur: { level: 'amber', incident: 'Mr Fono says the race showed 9 for a player who tapped 30 times.', should: '30.', now: '9.',
          steps: { look: ['Read the loop.', 'It has sleep(1000) inside.'], measure: ['Tap fast and count by hand.', 'Taps between loops are lost.'], print: ['print(count) on each loop.', 'It goes up once a second, at most.'], change: ['Remove the long sleep.', 'Every tap counts.'] },
          options: ['Button A is sticky', 'A sleep(1000) in the loop meant it checked only once a second', 'The player cheated'], answer: 1, how: '<b>Case closed.</b> A long sleep makes the loop deaf to the buttons.' },
        lock: { type: 'fill', title: 'Code lock 3: count taps', task: 'Fill the gaps.', lines: ['count = ___', 'if button_a.___():'], slots: [{ options: ['0', '1', '10'], answer: '0' }, { options: ['was_pressed', 'is_pressed', 'pressed'], answer: 'was_pressed' }], why: 'Start at 0 once; count each new press.', hint: 'Which one counts a press only once?' },
        log: 'CHAPTER 3: PRESS COUNTER\nwas_pressed counts each new press. is_pressed is true while held.\nSet count = 0 once, before the loop.\nSaboteur case: a long sleep missed taps.\nMy fastest 10 seconds: ____',
        remix: 'Add a 10-second timer with running_time() and show the final score.' },
      { id: 'c4', title: 'Reaction duel', level: 'amber', badge: 'Decision maker', badgeColour: C.y,
        story: [['leo', 'Two players. The screen flashes, first press wins. Press early and you lose!'], ['hana', 'if, elif, else. And a single = or a double ==?']],
        predict: { q: 'Which line checks if score equals 3?', options: ['if score = 3:', 'if score == 3:', 'if score := 3'], answer: 1, explain: '= stores a value; == compares.' },
        sim: L.choice({ title: 'Judge the duel', task: 'Choose the compare symbol and the order of the checks.', groups: [{ key: 'eq', label: 'winner check', options: [['one', 'if score = 3:'], ['two', 'if score == 3:']] }, { key: 'order', label: 'check first', options: [['early', 'pressed too early'], ['first', 'pressed first']] }], reads: [['out', 'result']],
          calc(s) { const r = { read: { out: '-' }, hl: [0] }; if (!s.eq || !s.order) return r;
            if (s.eq === 'one') return Object.assign(r, { read: { out: 'crash' }, svg: term(['  File "main.py", line 9', 'SyntaxError: invalid syntax'], 1), msg: 'A single = inside if is a SyntaxError. Compare with ==.' });
            if (s.order === 'first') return Object.assign(r, { read: { out: 'cheaters win' }, msg: 'Checking "pressed first" before "too early" lets a player who pressed before the flash win. Check early presses first.' });
            return Object.assign(r, { read: { out: 'fair duel' }, hl: [0, 1, 2, 3], done: true, msg: 'Early presses are caught first, then the first real press wins, and == checks the score. A fair duel.' }); },
          win: { eq: 'two', order: 'early' }, traps: [[{ eq: 'one', order: 'early' }, 'Compare with =='], [{ eq: 'two', order: 'first' }, 'Check early presses first']] }),
        code: ['if pressed_before_flash:', '    display.show(Image.NO)', 'elif button_a.was_pressed():', '    score_a += 1', 'if score_a == 3:', '    display.scroll("A WINS")'],
        saboteur: { level: 'amber', incident: 'Mr Fono says player B can never win, even when faster.', should: 'Fastest wins.', now: 'A always wins.',
          steps: { look: ['Read the elif lines.', 'Both check button_a.'], measure: ['Press only B.', 'Nothing happens.'], print: ['print("B") inside the B branch.', 'Never prints.'], change: ['Change the second check to button_b.', 'B can win.'] },
          options: ['B is slower', 'A copy-paste bug: both branches checked button A', 'The score is wrong'], answer: 1, how: '<b>Case closed.</b> After copy-paste, check every name you meant to change.' },
        lock: { type: 'fill', title: 'Code lock 4: winner', task: 'Fill the gaps.', lines: ['elif button_b.was_pressed():', '    score_b += 1', 'if score_b ___ 3:', '    display.scroll("___ WINS")'], slots: [{ options: ['==', '=', '=>'], answer: '==' }, { options: ['B', 'A', 'NOBODY'], answer: 'B' }], why: 'Compare with ==; B wins.', hint: 'Comparing needs two equals signs.' },
        log: 'CHAPTER 4: REACTION DUEL\n= stores. == compares.\nif, elif, else: order matters.\nSaboteur case: copy-paste checked A twice.\nMy best reaction: ____',
        remix: 'Add a random wait before the flash with random.randint(1000, 4000).' },
      { id: 'c5', title: 'Lucky dip', level: 'red', badge: 'List master', badgeColour: C.g,
        story: [['tui', 'A lucky dip: shake for a random prize picture.'], ['leo', 'A list of images, and random.choice. Lists start counting at 0, right?']],
        predict: { q: 'prizes = [Image.HEART, Image.DUCK, Image.GIRAFFE]. What is prizes[1]?', options: ['HEART', 'DUCK', 'GIRAFFE'], answer: 1, explain: 'Lists count from 0: [0] is HEART, [1] is DUCK.' },
        sim: L.choice({ title: 'Pick a prize', task: 'Choose how to pick from the list of 3 prizes.', groups: [{ key: 'pick', label: 'pick', options: [['idx3', 'prizes[random.randint(1, 3)]'], ['choice', 'random.choice(prizes)'], ['first', 'prizes[0]']] }], reads: [['out', 'after 20 shakes']],
          calc(s) { const r = { read: { out: '-' }, hl: [0] }; if (!s.pick) return r;
            if (s.pick === 'idx3') return Object.assign(r, { read: { out: 'crash on some shakes' }, svg: term(['  File "main.py", line 7', 'IndexError: list index out of range'], 1), msg: 'randint(1, 3) can give 3, but the last index is 2. IndexError. Count from 0, or use random.choice.' });
            if (s.pick === 'first') return Object.assign(r, { read: { out: 'HEART every time' }, msg: 'prizes[0] is always HEART. That is not a lucky dip.' });
            return Object.assign(r, { read: { out: 'heart 7, duck 6, giraffe 7' }, hl: [0, 1, 2, 3], done: true, msg: 'random.choice picks any item safely. A fair mix over 20 shakes.' }); },
          win: { pick: 'choice' }, traps: [[{ pick: 'idx3' }, 'IndexError'], [{ pick: 'first' }, 'HEART']] }),
        code: ['import random', 'prizes = [Image.HEART, Image.DUCK, Image.GIRAFFE]', 'while True:', '    if accelerometer.was_gesture("shake"): display.show(random.choice(prizes))'],
        saboteur: { level: 'red', incident: 'Mr Fono says the lucky dip crashes with "NameError: name \'random\' isn\'t defined".', should: 'Random prize.', now: 'Crash on the first shake.',
          steps: { look: ['Read the top of the file.', 'from microbit import * is there.'], measure: ['Search for import random.', 'Missing.'], print: ['Add import random and run.', 'Works.'], change: ['Keep both imports at the top.', 'No crash.'] },
          options: ['Shake was too hard', 'import random was missing', 'The list is empty'], answer: 1, how: '<b>Case closed.</b> Every module you use must be imported at the top.' },
        lock: { type: 'fill', title: 'Code lock 5: lucky dip', task: 'Fill the gaps.', lines: ['import ___', 'display.show(random.___(prizes))'], slots: [{ options: ['random', 'microbit', 'prizes'], answer: 'random' }, { options: ['choice', 'randint', 'shake'], answer: 'choice' }], why: 'Import random, then choose from the list.', hint: 'Which word means pick one?' },
        log: 'CHAPTER 5: LUCKY DIP\nLists count from 0. Last index = length − 1.\nrandom.choice picks safely. Import random first.\nSaboteur case: missing import.\nMy prizes: ____',
        remix: 'Add a fourth prize. Do you need to change the choosing line?' },
      { id: 'c6', title: 'Games night (boss)', level: 'red', badge: 'Game maker', badgeColour: C.p,
        story: [['tui', 'Doors open at six. Every game must survive a hundred children.'], ['fono', 'When something crashes, read the error. It tells you the line.']],
        predict: { q: 'An error says "line 14". Where do you look first?', options: ['Line 1', 'Line 14, and the line just above it', 'Delete everything'], answer: 1, explain: 'The error is on that line or the one before (often a missing bracket).' },
        sim: L.choice({ title: 'Get ready for doors open', task: 'Choose how you test and how you fix crashes.', groups: [{ key: 'test', label: 'testing', options: [['self', 'you play it twice'], ['kids', 'three younger players try to break it']] }, { key: 'fix', label: 'when it crashes', options: [['guess', 'change random lines'], ['read', 'read the error line, fix, test again']] }], reads: [['night', 'games night']],
          calc(s) { const r = { read: { night: '-' }, hl: [] }; if (!s.test || !s.fix) return r;
            if (s.fix === 'guess') return Object.assign(r, { read: { night: 'new bugs everywhere' }, msg: 'Guessing changed working lines too. Read the error: it names the line.' });
            if (s.test === 'self') return Object.assign(r, { read: { night: 'crash at 6:10 pm' }, msg: 'A child pressed A and B together, which you never tried. Let real players try to break it.' });
            return Object.assign(r, { read: { night: 'no crashes, long queue' }, done: true, msg: 'Real players broke it in testing, you read each error and fixed the right line. Games night is a hit.' }); },
          win: { test: 'kids', fix: 'read' }, traps: [[{ test: 'self', fix: 'read' }, 'Let real players'], [{ test: 'kids', fix: 'guess' }, 'Read the error']] }),
        code: ['# games night checklist: imports at the top | 4-space indents | == to compare', '# was_pressed for taps | lists from 0 | no fast flashing | playtested by real players'],
        saboteur: { level: 'red', incident: 'Mr Fono\'s note: "SyntaxError, line 14", but line 14 looks perfect.', should: 'Run.', now: 'SyntaxError on line 14.',
          steps: { look: ['Read line 14.', 'It looks right.'], measure: ['Read line 13, just above.', 'display.scroll("A WINS" with no closing bracket.'], print: ['Count the brackets on line 13.', 'One ( and no ).'], change: ['Add the ) on line 13.', 'Runs.'] },
          options: ['Line 14 is wrong', 'A missing bracket on line 13 made Python fail on the next line', 'The micro:bit is full'], answer: 1, how: '<b>Case closed.</b> If the error line looks fine, check the line above it.' },
        lock: { type: 'order', title: 'Code lock 6: fixing a crash', task: 'Put the steps in order.', lines: ['Read the error type and the line number', 'Look at that line and the line above', 'Change one thing', 'Run it again and test with a player'], shuffle: [2, 0, 3, 1], why: 'Read, look, change one thing, retest.', hint: 'Start by reading.' },
        log: 'CHAPTER 6: GAMES NIGHT\nRead the error. Check that line and the one above.\nChange one thing. Retest with real players.\nSaboteur case: missing bracket on the line above.\nMy game\'s queue length: ____',
        remix: 'Write a short "How to play" scroll that runs when a player presses B.' },
    ],
  };
})();
