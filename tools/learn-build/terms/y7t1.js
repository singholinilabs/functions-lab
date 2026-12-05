/*META{"kit":true,"folder":"y7t1-camp-kokako/","title":"Camp Kōkako: Year 7 Term 1","description":"Year 7 BBC micro:bit story lab in MakeCode: get ready for school camp at Kōkako Lodge. Show pictures and words on the LED display, count people with the buttons, a tent light that knows when it is dark, a thermometer you can trust, a step counter for the bush walk, and a camp gadget that lasts all three days on batteries.","theme":{"bg":"#EDF6EE","panel":"#ffffff","ink":"#183A1D","muted":"#355a3a","brand":"#3A7D44","brandInk":"#ffffff","a1":"#3A7D44","a2":"#F28F3B","a3":"#4A90C2","line":"#d3e7d6","bar":"#b8dcbf","simBg":"#f6fbf6","link":"#183A1D","focus":"#F28F3B","bubble":"#ffffff"}}META*/
(function () {
  const L = window.LabKit, K = '#183A1D';
  const C = { g: '#3A7D44', o: '#F28F3B', b: '#4A90C2', y: '#F4D35E', r: '#D1495B' };
  const people = {
    whaea: { name: 'Whaea Moana, camp leader (the client)', svg: L.face('#8d5524', '#111', C.g, 'M', K) },
    nikau: { name: 'Nikau, Year 7', svg: L.face('#a0663f', '#111', C.o, 'N', K) },
    lily: { name: 'Lily, Year 7', svg: L.face('#f1c7a1', '#7a4a1e', C.b, 'L', K) },
    ranger: { name: 'Ranger Tom, who looks after the lodge', svg: L.face('#e0ac69', '#6b3e1e', C.y, 'T', K) },
    kokako: { name: 'Kōkako the bird', svg: L.mascot('#dcecf6', C.b, 'K', K) },
  };
  const grid = (on) => { let s = ''; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) s += '<rect x="' + (220 + x * 24) + '" y="' + (20 + y * 24) + '" width="18" height="18" rx="3" fill="' + (on(x, y) ? '#ff4d4d' : '#3a0d0d') + '"/>'; return L.box('<rect x="205" y="8" width="150" height="144" rx="12" fill="#111"/>' + s, 'micro:bit display', 160, K); };
  window.TERM = {
    id: 'y7t1', short: 'Camp Kōkako', tag: 'Year 7 · Term 1 · BBC micro:bit · MakeCode', title: 'Camp Kōkako',
    footer: '© 2026 Parminder Singh. All rights reserved.', people, saboteurReporter: 'ranger', codeTitle: 'MakeCode (blocks shown as JavaScript)',
    hook: 'Year 7 camp is at Kōkako Lodge, deep in the bush. Whaea Moana wants camp gadgets made by you: a name badge, a head counter, a tent light, a thermometer and a step counter for the big walk. <b>You</b> are the camp tech team, with a pocket-sized computer called the micro:bit. And watch out: Ranger Tom keeps finding the gadgets doing funny things.',
    art: L.scene('#cfe8d3', '#5d8a54', 'Tents in the bush at night with a micro:bit glowing in one tent and a kōkako bird on a branch', K, '<path d="M60 230 L110 150 L160 230Z" fill="' + C.o + '" stroke="' + K + '" stroke-width="4"/><path d="M200 230 L250 150 L300 230Z" fill="' + C.b + '" stroke="' + K + '" stroke-width="4"/><rect x="235" y="195" width="30" height="24" rx="4" fill="#111"/><rect x="241" y="200" width="18" height="14" fill="#ff4d4d"/><line x1="320" y1="130" x2="390" y2="120" stroke="#6b4f2a" stroke-width="6"/><circle cx="350" cy="110" r="14" fill="#64748b" stroke="' + K + '" stroke-width="3"/>'),
    brief: [['whaea', 'Kia ora koutou! Camp is in ten weeks. I need gadgets that help us stay safe and have fun in the bush. You design them.'], ['lily', 'The micro:bit has 25 lights, two buttons, a light sensor, a thermometer and a motion sensor, all built in.'], ['ranger', 'I check the lodge every night. If a gadget does something odd, I will tell you.']],
    safety: 'Battery packs (2 x AAA) or USB only. Never put batteries in your mouth or near water, and unplug the pack when you finish. Kia tūpato in the bush: the gadget helps, but always stay with your group.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on <a href="teacher.html">teacher.html</a>.',
    project: { title: 'A camp gadget for someone at camp', who: 'whaea', client: 'a camp leader, parent helper or classmate you interview', brief: 'Ask someone what would make camp safer, easier or more fun, and make a micro:bit gadget that helps them.', constraints: ['micro:bit only, using its built-in parts', 'Runs on a 2 x AAA battery pack', 'Easy to use with cold hands'], criteria: ['Your person says it helps', 'Works three times in a row', 'Lasts the whole camp'], avoid: 'No water near the micro:bit.' },
    comics: [L.comic('loops', 1, 'Ira and the forever loop', 'This comic shows the two main places code goes in MakeCode: "on start" runs once, "forever" runs again and again.', [
      ['#fff4cc', 'on start: runs ONCE', 'when the power comes on', 'Ira: "When the micro:bit wakes up, it runs on start one time. Good for setting things up."'],
      ['#e0f2f1', 'forever: runs again', 'and again and again', 'Then it runs forever over and over, many times every second.'],
      ['#fde2e4', 'count = 0 in forever?', 'reset every time!', 'Put count = 0 inside forever and the count goes back to 0 all the time.'],
      ['#ede9fe', 'Buttons: on button A', 'runs when A is pressed', 'Button blocks are separate: they run only when that button is pressed.'],
      ['#dbeafe', 'Show a name once:', 'put it in on start', 'A name badge that scrolls once goes in on start. Forever would scroll it for ever.'],
      ['#f1f5f9', 'Too much in forever', 'can slow buttons down', 'Where the map breaks: a long scroll inside forever makes buttons feel slow.'],
    ], { q: 'You want your name to scroll once when the micro:bit turns on. Where does it go?', options: ['on start', 'forever', 'on button A'], answer: 0, panel: 4, yes: 'Yes. on start runs once at power-up.' }, K, C.g)],
    chapters: [
      { id: 'c1', title: 'My camp badge', level: 'green', badge: 'Badge maker', badgeColour: C.o, comic: 'loops',
        story: [['whaea', 'Every camper wears a badge with their name, then a picture.'], ['nikau', 'Show my name once, then a heart. But where does the code go?']],
        predict: { q: 'You put "show string Nikau" in forever. What happens?', options: ['It scrolls once', 'It scrolls again and again, and the heart never stays', 'Nothing'], answer: 1, explain: 'forever repeats, so the name keeps scrolling.' },
        sim: L.choice({ title: 'Build the badge', task: 'Choose where the name goes and where the heart goes. The name must scroll once, then the heart must stay.', groups: [{ key: 'name', label: 'show string "Nikau" in', options: [['start', 'on start'], ['forever', 'forever']] }, { key: 'heart', label: 'show icon heart', options: [['before', 'before the name'], ['after', 'after the name']] }], reads: [['screen', 'what you see']],
          calc(s) { const r = { read: { screen: '-' }, hl: [0] }; if (!s.name || !s.heart) return r;
            const heart = (x, y) => [[1, 3], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4], [1, 2, 3], [2]][y].includes(x);
            if (s.name === 'forever') return Object.assign(r, { read: { screen: 'name, name, name...' }, svg: grid(() => false), msg: 'In forever the name scrolls again and again. The heart only flashes for a moment.' });
            if (s.heart === 'before') return Object.assign(r, { read: { screen: 'heart, then name, then blank' }, svg: grid(() => false), msg: 'The heart shows first and the name scrolls over it, leaving the screen blank.' });
            return Object.assign(r, { read: { screen: 'name once, then a heart' }, svg: grid(heart), hl: [0, 1], done: true, msg: 'On start: the name scrolls once, then the heart stays. A perfect camp badge.' }); },
          win: { name: 'start', heart: 'after' }, traps: [[{ name: 'forever', heart: 'after' }, 'again and again'], [{ name: 'start', heart: 'before' }, 'blank']] }),
        code: ['basic.showString("Nikau")', 'basic.showIcon(IconNames.Heart)'],
        saboteur: { level: 'green', incident: 'Ranger Tom saw a camper\'s badge showing nothing at all.', should: 'Name, then a heart.', now: 'A blank screen.',
          steps: { look: ['Look at the back of the micro:bit.', 'The battery pack plug is half out.'], measure: ['Check the battery pack switch.', 'It is on, and the batteries are new.'], print: ['Plug in the USB cable.', 'The badge works straight away.'], change: ['Push the battery plug in firmly.', 'The badge works on batteries.'] },
          options: ['The code is wrong', 'The battery plug was not pushed in all the way', 'The micro:bit is broken'], answer: 1, how: '<b>Case closed.</b> Always check the power first. A loose plug looks like broken code.' },
        lock: { type: 'fill', title: 'Code lock 1: badge', task: 'Fill the gaps.', lines: ['basic.show___("Nikau")', 'basic.showIcon(IconNames.___)'], slots: [{ options: ['String', 'Number', 'Icon'], answer: 'String' }, { options: ['Heart', 'Yes', 'Duck'], answer: 'Heart' }], why: 'Words are strings; then the heart icon.', hint: 'A name is made of letters: what is that called?' },
        log: 'CHAPTER 1: MY CAMP BADGE\non start runs once. forever runs again and again.\nName in on start, then the heart.\nSaboteur case: loose battery plug.\nMy badge picture: ____',
        remix: 'Make button A show your name again, and button B show your group number.' },
      { id: 'c2', title: 'Head count', level: 'green', badge: 'Head counter', badgeColour: C.b,
        story: [['whaea', 'Before every walk I count heads. I lose count every time.'], ['lily', 'A counter: button A adds one, button B takes one away, A+B shows the number.']],
        predict: { q: 'You put "set count to 0" in forever. You press A three times. The count shows...', options: ['3', '0, because forever keeps resetting it', '30'], answer: 1, explain: 'forever sets it back to 0 again and again.' },
        sim: L.choice({ title: 'Make the counter', task: 'Choose where count starts and what B does. Count 28 campers, fix a mistake, and show 28.', groups: [{ key: 'reset', label: 'set count to 0 in', options: [['forever', 'forever'], ['start', 'on start']] }, { key: 'b', label: 'Button B', options: [['add', 'change count by 1'], ['sub', 'change count by -1']] }], reads: [['shows', 'shows after 29 presses of A and 1 of B']],
          calc(s) { const r = { read: { shows: '-' }, hl: [0] }; if (!s.reset || !s.b) return r;
            if (s.reset === 'forever') return Object.assign(r, { read: { shows: '0' }, msg: 'forever keeps setting count back to 0. Set it once, on start.' });
            if (s.b === 'add') return Object.assign(r, { read: { shows: '30' }, msg: 'B also adds one, so the mistake makes it worse: 30.' });
            return Object.assign(r, { read: { shows: '28' }, hl: [0, 1, 2, 3], done: true, msg: '29 presses of A, one of B to fix a double count: 28 campers. Count starts at 0 once, on start.' }); },
          win: { reset: 'start', b: 'sub' }, traps: [[{ reset: 'forever', b: 'sub' }, 'Set it once'], [{ reset: 'start', b: 'add' }, 'worse']] }),
        code: ['let count = 0', 'input.onButtonPressed(Button.A, () => { count += 1 })', 'input.onButtonPressed(Button.B, () => { count -= 1 })', 'input.onButtonPressed(Button.AB, () => { basic.showNumber(count) })'],
        saboteur: { level: 'green', incident: 'At the river crossing, the head counter showed a minus number.', should: 'Never below 0.', now: '-2.',
          steps: { look: ['Read the B button code.', 'It takes one away even when count is 0.'], measure: ['Press B three times from 0.', 'It goes to -3.'], print: ['Show count after each press.', '-1, -2, -3.'], change: ['Only take one away if count is more than 0.', 'Never below 0.'] },
          options: ['The micro:bit cannot count', 'Button B took one away even at 0, so a few extra presses made it negative', 'Too many campers'], answer: 1, how: '<b>Case closed.</b> Think about the edges: what should happen at 0?' },
        lock: { type: 'fill', title: 'Code lock 2: counter', task: 'Fill the gaps.', lines: ['let count = ___', 'if (count > 0) { count ___= 1 }'], slots: [{ options: ['0', '1', '28'], answer: '0' }, { options: ['-', '+', '*'], answer: '-' }], why: 'Start at 0, and only take one away when count is above 0.', hint: 'What number does a head count start from?' },
        log: 'CHAPTER 2: HEAD COUNT\nA variable remembers a number. Set it once, on start.\nA adds 1, B takes 1 (only if above 0), A+B shows it.\nSaboteur case: negative count.\nOne thing I would change: ____',
        remix: 'Make it play a happy sound when the count reaches the number of campers.' },
      { id: 'c3', title: 'The tent light', level: 'amber', badge: 'Light watcher', badgeColour: C.y,
        story: [['nikau', 'At night I can never find the zip on the tent.'], ['lily', 'The micro:bit\'s LEDs can also sense light: 0 is dark, 255 is very bright. When it is dark, light up.']],
        predict: { q: 'In a dark tent the light level is about 5. In daylight about 200. Which rule turns the light on at night?', options: ['if light level < 40', 'if light level > 40', 'if light level = 255'], answer: 0, explain: 'dark means a small number, so less than 40.' },
        sim: L.choice({ title: 'Light it at night', task: 'Choose the rule and the number. The light must be on in the dark tent (about 5) and off at dusk outside (about 80) and in daylight (about 200).', groups: [{ key: 'op', label: 'if light level', options: [['lt', '<'], ['gt', '>']] }, { key: 'n', label: 'number', options: [['40', '40'], ['150', '150']] }], reads: [['tent', 'dark tent (5)'], ['dusk', 'dusk (80)'], ['day', 'daylight (200)']],
          calc(s) { const r = { read: { tent: '-', dusk: '-', day: '-' }, hl: [0] }; if (!s.op || !s.n) return r;
            const n = +s.n, on = (v) => (s.op === 'lt' ? v < n : v > n) ? 'ON' : 'off', read = { tent: on(5), dusk: on(80), day: on(200) };
            if (s.op === 'gt') return Object.assign(r, { read, msg: 'With > the light comes on when it is bright and goes off in the dark. Backwards!' });
            if (n === 150) return Object.assign(r, { read, msg: 'At 150 the light also comes on at dusk, while you can still see. It wastes the batteries.' });
            return Object.assign(r, { read, hl: [0, 1, 2], done: true, msg: 'light level < 40: on in the dark tent, off at dusk and in daylight.' }); },
          win: { op: 'lt', n: '40' }, traps: [[{ op: 'gt', n: '40' }, 'Backwards'], [{ op: 'lt', n: '150' }, 'dusk']] }),
        code: ['basic.forever(() => {', '  if (input.lightLevel() < 40) { basic.showIcon(IconNames.Square) }', '  else { basic.clearScreen() }', '})'],
        saboteur: { level: 'amber', incident: 'Ranger Tom said one tent light flickered on and off all night.', should: 'Steady on.', now: 'Flickers.',
          steps: { look: ['See where the micro:bit is in the tent.', 'Face up, so its own LEDs shine on its own sensor.'], measure: ['Show the light level number in the dark.', 'It jumps between 20 and 60.'], print: ['Cover the LEDs and measure again.', 'Steady at 5.'], change: ['Light up an outside LED, or point the display away, or use two numbers (on below 30, off above 60).', 'Steady.'] },
          options: ['The batteries are low', 'When the LEDs lit up they made the sensor think it was bright, so it turned off, then on again', 'Possums'], answer: 1, how: '<b>Case closed.</b> The LEDs are also the light sensor: their own light fools them. Use two numbers or point them away.' },
        lock: { type: 'fill', title: 'Code lock 3: tent light', task: 'Fill the gaps.', lines: ['if (input.lightLevel() ___ 40) {', '  basic.showIcon(IconNames.___) }'], slots: [{ options: ['<', '>', '='], answer: '<' }, { options: ['Square', 'Sad', 'No'], answer: 'Square' }], why: 'Dark is a small number, and a bright square lights the tent.', hint: 'Is dark a big number or a small one?' },
        log: 'CHAPTER 3: THE TENT LIGHT\nLight level: 0 dark, 255 bright. Dark tent about 5, dusk about 80.\nif light level < 40, show a bright square.\nSaboteur case: the light fooled its own sensor.\nOne thing I would change: ____',
        remix: 'Make the light dim (brightness 50) so it does not wake your tent mates.' },
      { id: 'c4', title: 'A thermometer you can trust', level: 'amber', badge: 'Temperature checker', badgeColour: C.r,
        story: [['ranger', 'If it drops below 5 °C, campers need their thick sleeping bags.'], ['nikau', 'The micro:bit has a thermometer inside its chip. But the chip warms itself up a little.']],
        predict: { q: 'The real thermometer says 12 °C. The micro:bit says 15 °C. To fix it, you...', options: ['add 3', 'take away 3', 'leave it'], answer: 1, explain: '15 - 3 = 12: take away the difference.' },
        sim: L.choice({ title: 'Check the thermometer', task: 'Choose what you compare it with and the fix. The camp sign must show the real temperature within 1 °C.', groups: [{ key: 'ref', label: 'Compare with', options: [['none', 'nothing, trust it'], ['ref', 'the lodge thermometer']] }, { key: 'fix', label: 'Fix', options: [['none', 'none'], ['minus3', 'temperature minus 3']] }], reads: [['mb', 'micro:bit says'], ['real', 'real']],
          calc(s) { const r = { read: { mb: '15 °C', real: '12 °C' }, hl: [0] }; if (!s.ref || !s.fix) return r;
            if (s.ref === 'none') return Object.assign(r, { read: { mb: s.fix === 'minus3' ? '12 °C' : '15 °C', real: '?' }, msg: 'Without comparing to a real thermometer, you cannot know if it is right, or how much to fix it by.' });
            if (s.fix === 'none') return Object.assign(r, { msg: '15 °C, but it is really 12 °C. The chip warms itself. Take away the difference.' });
            return Object.assign(r, { read: { mb: '12 °C', real: '12 °C' }, hl: [0, 1], done: true, msg: 'Checked against the lodge thermometer, then 3 taken away: the sign shows the real 12 °C.' }); },
          win: { ref: 'ref', fix: 'minus3' }, traps: [[{ ref: 'none', fix: 'minus3' }, 'cannot know'], [{ ref: 'ref', fix: 'none' }, 'warms itself']] }),
        code: ['basic.forever(() => {', '  let t = input.temperature() - 3     // checked against the lodge thermometer', '  basic.showNumber(t)', '  if (t < 5) basic.showString("COLD")', '})'],
        saboteur: { level: 'amber', incident: 'The cabin thermometer said 25 °C on a freezing night.', should: 'About 3 °C.', now: '25 °C.',
          steps: { look: ['Find where the micro:bit was.', 'Taped next to the heater.'], measure: ['Move it to the middle of the room for 10 minutes.', 'It reads 4 °C.'], print: ['Show the number every minute as you move it.', 'Falls as it moves away.'], change: ['Put it in the middle of the room, away from heat.', 'Real readings.'] },
          options: ['The micro:bit is broken', 'It was next to the heater, so it measured the heater, not the room', 'Freezing nights confuse it'], answer: 1, how: '<b>Case closed.</b> A thermometer measures where it is. Put it where you want to know the temperature.' },
        lock: { type: 'fill', title: 'Code lock 4: trust', task: 'Fill the gaps.', lines: ['let t = input.temperature() ___ 3', 'if (t < ___) basic.showString("COLD")'], slots: [{ options: ['-', '+', '*'], answer: '-' }, { options: ['5', '50', '0'], answer: '5' }], why: 'Take away the 3 degrees, and warn below 5 °C.', hint: 'It reads too high: add or take away?' },
        log: 'CHAPTER 4: A THERMOMETER YOU CAN TRUST\nCompare with a real thermometer. Ours read 3 °C high: take 3 away.\nMeasure in the right place, away from heaters and sun.\nSaboteur case: next to the heater.\nOne thing I would change: ____',
        remix: 'Show a snowflake picture when it is below 5 °C.' },
      { id: 'c5', title: 'Step counter', level: 'amber', badge: 'Step tracker', badgeColour: C.g,
        story: [['whaea', 'The big walk is 6 km. How many steps is that?'], ['lily', 'The accelerometer feels movement. Each step is a little shake.']],
        predict: { q: 'Your steps are about 60 cm long. About how many steps is 6 km?', options: ['About 1 000', 'About 10 000', 'About 100 000'], answer: 1, explain: '6000 m / 0.6 m = 10 000 steps.' },
        sim: L.choice({ title: 'Count the steps', task: 'Choose the gesture and where the micro:bit is worn. Walk 100 steps: the counter must show 95 to 105.', groups: [{ key: 'g', label: 'Count on', options: [['shake', 'on shake'], ['strength', 'acceleration strength > 1500']] }, { key: 'wear', label: 'Wear it', options: [['hand', 'in your hand, swinging'], ['ankle', 'strapped to your ankle']] }], reads: [['shows', 'counter after 100 steps']],
          calc(s) { const r = { read: { shows: '-' }, hl: [0] }; if (!s.g || !s.wear) return r;
            if (s.wear === 'hand') return Object.assign(r, { read: { shows: s.g === 'shake' ? '163' : '140' }, msg: 'Swinging hands make extra shakes: it counts arm swings, not steps.' });
            if (s.g === 'shake') return Object.assign(r, { read: { shows: '71' }, msg: 'The shake gesture needs a big shake. Gentle steps are missed.' });
            return Object.assign(r, { read: { shows: '98' }, hl: [0, 1, 2], done: true, msg: 'On the ankle, counting each strong jolt: 98 for 100 real steps. Close enough for the bush walk.' }); },
          win: { g: 'strength', wear: 'ankle' }, traps: [[{ g: 'shake', wear: 'hand' }, 'arm swings'], [{ g: 'shake', wear: 'ankle' }, 'big shake']] }),
        code: ['let steps = 0', 'basic.forever(() => {', '  if (input.acceleration(Dimension.Strength) > 1500) { steps += 1; basic.pause(300) }', '})', 'input.onButtonPressed(Button.A, () => { basic.showNumber(steps) })'],
        saboteur: { level: 'amber', incident: 'After the bus ride, one step counter said 2 000 steps before the walk even started.', should: '0 at the start.', now: '2 000.',
          steps: { look: ['Ask when the counter was switched on.', 'At school, before the bus.'], measure: ['Shake it gently like a bumpy road.', 'It counts.'], print: ['Show steps at the bus stop.', 'Already 2 000.'], change: ['Reset to 0 with A+B at the start of the walk.', 'Starts at 0.'] },
          options: ['Someone walked on the bus', 'The bumpy bus ride counted as steps because it was on the whole time', 'The ankle strap broke'], answer: 1, how: '<b>Case closed.</b> Sensors cannot tell bumps from steps. Add a reset and start counting when the walk starts.' },
        lock: { type: 'fill', title: 'Code lock 5: steps', task: 'Fill the gaps.', lines: ['if (input.acceleration(Dimension.Strength) > ___) {', '  steps += 1; basic.pause(___) }'], slots: [{ options: ['1500', '15', '15000'], answer: '1500' }, { options: ['300', '0', '5000'], answer: '300' }], why: 'A strong jolt is a step, then wait 300 ms so one step counts once.', hint: 'How long is one step?' },
        log: 'CHAPTER 5: STEP COUNTER\n6 km at 60 cm a step: about 10 000 steps.\nCount strong jolts on the ankle, then pause 300 ms.\nSaboteur case: the bus ride counted as steps.\nMy steps on the walk: ____',
        remix: 'Show how many km you have walked: steps x 0.6 / 1000.' },
      { id: 'c6', title: 'Three days on batteries (boss)', level: 'red', badge: 'Camp ready', badgeColour: C.r,
        story: [['whaea', 'No plugs in the bush. Your gadget must last all three days of camp.'], ['nikau', 'Two AAA batteries. The bright display uses the most power.']],
        predict: { q: 'Which saves the most battery?', options: ['Display always on, full brightness', 'Display only when you press a button, then off', 'Scroll text all day'], answer: 1, explain: 'the LEDs use the most power, so only light them when needed.' },
        sim: L.choice({ title: 'Last the whole camp', task: 'Choose the brightness and when the display is on. The gadget must last 72 hours (three days) on 2 x AAA.', groups: [{ key: 'bri', label: 'Brightness', options: [['255', 'full (255)'], ['60', 'low (60)']] }, { key: 'when', label: 'Display', options: [['always', 'always on'], ['button', 'only for 5 s after a button press']] }], reads: [['hours', 'battery lasts']],
          calc(s) { const r = { read: { hours: '-' }, hl: [0] }; if (!s.bri || !s.when) return r;
            const h = { '255always': 20, '60always': 40, '255button': 90, '60button': 110 }[s.bri + s.when]; const read = { hours: h + ' h' };
            if (h < 72) return Object.assign(r, { read, msg: h + ' hours: the batteries die before camp ends. The display is the hungriest part.' });
            return Object.assign(r, { read, hl: [0, 1], done: true, msg: h + ' hours: showing only when you press a button makes it last the whole three-day camp.' }); },
          win: { bri: '60', when: 'button' }, traps: [[{ bri: '255', when: 'always' }, 'die before'], [{ bri: '60', when: 'always' }, 'hungriest']] }),
        code: ['led.setBrightness(60)', 'input.onButtonPressed(Button.A, () => { basic.showNumber(steps); basic.pause(5000); basic.clearScreen() })'],
        saboteur: { level: 'red', incident: 'On day two, three gadgets were dead. The others were fine.', should: 'All last three days.', now: 'Three dead on day two.',
          steps: { look: ['Compare the dead gadgets\' code with the others.', 'The dead ones scroll the name in forever.'], measure: ['Test the dead ones\' batteries.', 'Flat.'], print: ['Watch the screen.', 'Always lit, scrolling.'], change: ['Show only on a button press.', 'Last all camp.'] },
          options: ['Bad batteries', 'Their code kept the display lit all the time, which used up the batteries', 'The cold killed them'], answer: 1, how: '<b>Case closed.</b> Lights use power. Only show things when someone is looking.' },
        lock: { type: 'fill', title: 'Code lock 6: camp ready', task: 'Fill the gaps.', lines: ['led.setBrightness(___)', 'basic.pause(5000); basic.___()'], slots: [{ options: ['60', '255', '1000'], answer: '60' }, { options: ['clearScreen', 'showString', 'forever'], answer: 'clearScreen' }], why: 'Low brightness, and clear the screen after 5 seconds.', hint: 'Which block turns all the lights off?' },
        log: 'CHAPTER 6: THREE DAYS ON BATTERIES\nThe display uses the most power.\nLow brightness and display only on a button press: about 110 hours.\nSaboteur case: scrolling all day flattened the batteries.\nMy gadget lasted: ____',
        remix: 'Use the touch logo to wake the display, so gloves can still work the buttons.' },
    ],
  };
})();
