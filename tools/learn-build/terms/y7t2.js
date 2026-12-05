/*META{"kit":true,"folder":"y7t2-radio-rangers/","title":"Radio Rangers: Year 7 Term 2","description":"Year 7 BBC micro:bit story lab in MakeCode: the Radio Rangers send messages across the school field for the Matariki night trail. Radio groups, sending numbers and words, signal strength to find a hidden beacon, a class quiz buzzer, a relay that passes messages along, and a trail that works for the whole class at once.","theme":{"bg":"#EEF0FA","panel":"#ffffff","ink":"#1A1F4A","muted":"#3a4170","brand":"#3D3B8E","brandInk":"#ffffff","a1":"#3D3B8E","a2":"#F2A900","a3":"#2A9D8F","line":"#d9dcf2","bar":"#c0c5ef","simBg":"#f7f8fd","link":"#1A1F4A","focus":"#F2A900","bubble":"#ffffff"}}META*/
(function () {
  const L = window.LabKit, K = '#1A1F4A';
  const C = { p: '#3D3B8E', y: '#F2A900', t: '#2A9D8F', r: '#D1495B', b: '#4A90C2' };
  const people = {
    matua: { name: 'Matua Wiremu, Matariki night organiser (the client)', svg: L.face('#7a4a2a', '#e5e5e5', C.t, 'W', K) },
    aria: { name: 'Aria, Year 7 ranger', svg: L.face('#a0663f', '#111', C.y, 'A', K) },
    ben: { name: 'Ben, Year 7 ranger', svg: L.face('#f1c7a1', '#c58b4b', C.r, 'B', K) },
    mrsk: { name: 'Mrs K, the teacher on night duty', svg: L.face('#e0ac69', '#3b2a1a', C.b, 'K', K) },
    whetu: { name: 'Whetū the star', svg: L.mascot('#fff6d6', C.y, '*', K) },
  };
  window.TERM = {
    id: 'y7t2', short: 'Radio Rangers', tag: 'Year 7 · Term 2 · BBC micro:bit · MakeCode radio', title: 'Radio Rangers',
    footer: '© 2026 Parminder Singh. All rights reserved.', people, saboteurReporter: 'mrsk', codeTitle: 'MakeCode (blocks shown as JavaScript)',
    hook: 'For Matariki the school runs a night trail across the field, finding stars and sharing stories. Matua Wiremu wants the trail to talk: micro:bits that send messages to each other by radio. <b>You</b> are the Radio Rangers. And watch out: Mrs K, on night duty, keeps finding messages going to the wrong place.',
    art: L.scene('#141a44', '#2e4d2e', 'A school field at night with Matariki stars above and micro:bits sending radio waves between children', K, '<g fill="#fff3c4">' + [[80, 40], [100, 55], [120, 45], [95, 70], [130, 65], [110, 80], [140, 50], [90, 90], [150, 85]].map((p) => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3"/>').join('') + '</g><rect x="90" y="190" width="30" height="24" rx="4" fill="#111"/><rect x="280" y="190" width="30" height="24" rx="4" fill="#111"/><path d="M130 200 q40 -30 140 0" stroke="' + C.y + '" stroke-width="3" fill="none" stroke-dasharray="6 6"/>'),
    brief: [['matua', 'Kia ora tamariki. Matariki is a time to remember, celebrate and look ahead. I want the trail to share messages from station to station, in the dark.'], ['aria', 'Every micro:bit has a radio. Same group number, and they can hear each other.'], ['mrsk', 'I am on duty that night. If a message goes astray, I will note it.']],
    safety: 'Battery packs or USB only. On the field at night: stay with your group, keep to the lit path, and carry a torch. The micro:bit radio is very low power and safe.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on <a href="teacher.html">teacher.html</a>.',
    project: { title: 'A radio gadget for a school event', who: 'matua', client: 'someone running a school event (sports day, disco, assembly, trail)', brief: 'Find out what message needs to travel at the event, and build micro:bits that send and receive it by radio.', constraints: ['micro:bits and radio only', 'Your own radio group so you do not clash with other teams', 'Works for at least 20 m'], criteria: ['Your person says it helps the event', 'Messages arrive 9 times out of 10', 'No clashes with other teams'], avoid: 'Stay with your group at night.' },
    comics: [L.comic('radio', 1, 'Ira rides the radio wave', 'This comic shows how micro:bits share messages by radio, using group numbers like channels.', [
      ['#fff4cc', 'radio set group 7', 'like a walkie-talkie channel', 'Ira: "Every micro:bit on group 7 hears every message sent on group 7."'],
      ['#e0f2f1', 'radio send number 3', 'everyone on group 7 gets 3', 'Send a number and every micro:bit in the group receives it.'],
      ['#fde2e4', 'Another team on group 7?', 'messages get mixed up', 'If another team uses the same group, their messages arrive too.'],
      ['#ede9fe', 'Signal strength:', '-40 close, -90 far', 'Each message comes with a signal strength. Closer means a bigger number (nearer 0).'],
      ['#dbeafe', 'Bodies and walls', 'soak up radio', 'People, walls and water weaken the signal.'],
      ['#f1f5f9', 'Radio is not private', 'anyone on the group hears it', 'Where the map breaks: never send secrets by micro:bit radio.'],
    ], { q: 'One micro:bit reads signal strength -45, another -85. Which is closer?', options: ['The -45 one', 'The -85 one', 'Same distance'], answer: 0, panel: 3, yes: 'Yes. Nearer 0 is stronger, so closer.' }, K, C.p)],
    chapters: [
      { id: 'c1', title: 'Hello across the field', level: 'green', badge: 'Radio starter', badgeColour: C.p, comic: 'radio',
        story: [['ben', 'Station 1 sends a star picture to station 2 when you press A.'], ['aria', 'Both must be on the same radio group. And we need our own number so we do not clash.']],
        predict: { q: 'Your sender is on group 5, your receiver on group 6. When you press A...', options: ['the receiver gets it', 'nothing arrives', 'it arrives twice'], answer: 1, explain: 'different groups cannot hear each other.' },
        sim: L.choice({ title: 'Connect two stations', task: 'Choose the groups. Your two stations must talk, and the team next door (on group 1) must not get your messages.', groups: [{ key: 'tx', label: 'Sender group', options: [['1', '1'], ['17', '17']] }, { key: 'rx', label: 'Receiver group', options: [['1', '1'], ['17', '17']] }], reads: [['ours', 'our receiver'], ['other', 'next team']],
          calc(s) { const r = { read: { ours: '-', other: '-' }, hl: [0] }; if (!s.tx || !s.rx) return r;
            const read = { ours: s.tx === s.rx ? 'gets the star' : 'nothing', other: s.tx === '1' ? 'gets our star too' : 'nothing' };
            if (s.tx !== s.rx) return Object.assign(r, { read, msg: 'Different groups: the receiver hears nothing.' });
            if (s.tx === '1') return Object.assign(r, { read, msg: 'Group 1 works, but the team next door is on group 1 too. Your messages land on their micro:bits.' });
            return Object.assign(r, { read, hl: [0, 1, 2], done: true, msg: 'Both on group 17, your own number: your stations talk, and nobody else hears.' }); },
          win: { tx: '17', rx: '17' }, traps: [[{ tx: '17', rx: '1' }, 'Different groups'], [{ tx: '1', rx: '1' }, 'next door']] }),
        code: ['radio.setGroup(17)', 'input.onButtonPressed(Button.A, () => { radio.sendNumber(1) })', 'radio.onReceivedNumber((n) => { basic.showIcon(IconNames.Heart) })'],
        saboteur: { level: 'green', incident: 'On trail night, station 3 kept showing hearts that nobody sent.', should: 'Only our messages.', now: 'Random hearts.',
          steps: { look: ['Read station 3\'s group number.', 'Group 1, the same as another class.'], measure: ['Switch off the other class\'s micro:bits.', 'The random hearts stop.'], print: ['Show the number received.', 'Numbers we never send.'], change: ['Change every station to our team\'s group, 17.', 'Only our messages.'] },
          options: ['A ghost', 'Station 3 used the same radio group as another class', 'The batteries are low'], answer: 1, how: '<b>Case closed.</b> Pick a group number nobody else is using, and set it on every micro:bit in your team.' },
        lock: { type: 'fill', title: 'Code lock 1: our channel', task: 'Fill the gaps.', lines: ['radio.setGroup(___)', 'radio.send___(1)'], slots: [{ options: ['17', '1', '0'], answer: '17' }, { options: ['Number', 'Icon', 'Group'], answer: 'Number' }], why: 'Our own group, then send a number.', hint: 'Which group does nobody else use?' },
        log: 'CHAPTER 1: HELLO ACROSS THE FIELD\nSame group = can hear each other. Use your own group number.\nSaboteur case: shared group with another class.\nOur group: ____',
        remix: 'Send a different number for button B and show a different picture for it.' },
      { id: 'c2', title: 'Words on the wind', level: 'green', badge: 'Messenger', badgeColour: C.y,
        story: [['matua', 'Each station shares the name of one Matariki star.'], ['ben', 'radio send string can send short words. But long messages get cut off.']],
        predict: { q: 'MakeCode radio strings can be up to about 19 characters. "Pōhutukawa star of remembrance" is...', options: ['fine', 'too long, it gets cut off', 'sent twice'], answer: 1, explain: 'it is much longer than 19 characters.' },
        sim: L.choice({ title: 'Send the star names', task: 'Choose what each station sends and how the receiver shows it. Every star name must arrive whole.', groups: [{ key: 'msg', label: 'Send', options: [['long', '"Pohutukawa star of remembrance"'], ['short', 'the short name, e.g. "Pohutukawa"']] }, { key: 'show', label: 'Receiver', options: [['num', 'show number'], ['str', 'show string']] }], reads: [['arrives', 'arrives as']],
          calc(s) { const r = { read: { arrives: '-' }, hl: [0] }; if (!s.msg || !s.show) return r;
            if (s.show === 'num') return Object.assign(r, { read: { arrives: 'nothing (wrong block)' }, msg: 'A string arrives in "on received string", not "on received number". Nothing shows.' });
            if (s.msg === 'long') return Object.assign(r, { read: { arrives: '"Pohutukawa star of "' }, msg: 'Cut off after 19 characters. Keep radio messages short.' });
            return Object.assign(r, { read: { arrives: '"Pohutukawa"' }, hl: [0, 1], done: true, msg: 'Short names, received with "on received string": every star arrives whole.' }); },
          win: { msg: 'short', show: 'str' }, traps: [[{ msg: 'short', show: 'num' }, 'on received string'], [{ msg: 'long', show: 'str' }, 'Cut off']] }),
        code: ['radio.sendString("Pohutukawa")', 'radio.onReceivedString((s) => { basic.showString(s) })'],
        saboteur: { level: 'green', incident: 'Station 4 received every message as a number 0.', should: 'Show the star name.', now: 'Shows 0.',
          steps: { look: ['Read station 4\'s receive block.', 'It uses on received number.'], measure: ['Send a number from another micro:bit.', 'That shows correctly.'], print: ['Add an on received string block.', 'The names appear.'], change: ['Use on received string for words.', 'Names show.'] },
          options: ['The radio is broken', 'Words need the "received string" block, not "received number"', 'The star names are wrong'], answer: 1, how: '<b>Case closed.</b> Numbers and words arrive in different blocks.' },
        lock: { type: 'fill', title: 'Code lock 2: words', task: 'Fill the gaps.', lines: ['radio.send___("Pohutukawa")', 'radio.onReceived___((s) => { basic.showString(s) })'], slots: [{ options: ['String', 'Number', 'Value'], answer: 'String' }, { options: ['String', 'Number', 'Buffer'], answer: 'String' }], why: 'Send a string, receive a string.', hint: 'What kind of data is a word?' },
        log: 'CHAPTER 2: WORDS ON THE WIND\nsendString for words, up to about 19 characters.\nReceive with on received string.\nSaboteur case: words received with the number block.\nOur star names: ____',
        remix: 'Send the star name and a number (its station) using send value.' },
      { id: 'c3', title: 'Find the hidden beacon', level: 'amber', badge: 'Beacon finder', badgeColour: C.t,
        story: [['aria', 'A micro:bit beacon is hidden near the last star. Find it by its signal!'], ['ben', 'The signal strength gets bigger (nearer 0) as you get closer.']],
        predict: { q: 'Walking towards the beacon, the signal strength goes from -80 to...', options: ['-90', '-50', '-200'], answer: 1, explain: 'closer means a stronger signal, nearer 0.' },
        sim: L.choice({ title: 'Hot and cold', task: 'Choose what the finder shows and how often the beacon sends. Find the beacon in under 3 minutes.', groups: [{ key: 'show', label: 'Finder shows', options: [['raw', 'the raw number, e.g. -67'], ['bar', 'a bar graph from -95 (cold) to -42 (hot)']] }, { key: 'rate', label: 'Beacon sends every', options: [['5000', '5 s'], ['200', '0.2 s']] }], reads: [['time', 'time to find']],
          calc(s) { const r = { read: { time: '-' }, hl: [0] }; if (!s.show || !s.rate) return r;
            if (s.rate === '5000') return Object.assign(r, { read: { time: 'over 8 min' }, msg: 'One message every 5 s: the finder updates too slowly to follow.' });
            if (s.show === 'raw') return Object.assign(r, { read: { time: 'about 5 min' }, msg: 'Minus numbers are hard to read on the move: is -67 hotter than -72?' });
            return Object.assign(r, { read: { time: '2 min 10 s' }, hl: [0, 1, 2], done: true, msg: 'A fast beacon and a hot-and-cold bar graph: found in 2 minutes 10 seconds.' }); },
          win: { show: 'bar', rate: '200' }, traps: [[{ show: 'bar', rate: '5000' }, 'too slowly'], [{ show: 'raw', rate: '200' }, 'hard to read']] }),
        code: ['radio.onReceivedNumber((n) => {', '  let s = radio.receivedPacket(RadioPacketProperty.SignalStrength)', '  led.plotBarGraph(s + 95, 53)    // -95 cold ... -42 hot', '})'],
        saboteur: { level: 'amber', incident: 'Nobody could find the beacon: the finder said "cold" everywhere.', should: 'Hot near the beacon.', now: 'Cold everywhere.',
          steps: { look: ['Find the beacon.', 'It is inside a metal biscuit tin.'], measure: ['Take it out and test.', 'Strong signal.'], print: ['Show the raw strength near the tin.', 'About -95.'], change: ['Hide it in a plastic box.', 'Hot near it.'] },
          options: ['The finder is broken', 'The metal tin blocked the radio signal', 'It was too dark'], answer: 1, how: '<b>Case closed.</b> Metal blocks radio. Use plastic or cardboard for hiding places.' },
        lock: { type: 'fill', title: 'Code lock 3: hot and cold', task: 'Fill the gaps.', lines: ['let s = radio.receivedPacket(RadioPacketProperty.Signal___)', 'led.plotBarGraph(s + ___, 53)'], slots: [{ options: ['Strength', 'Number', 'Time'], answer: 'Strength' }, { options: ['95', '42', '0'], answer: '95' }], why: 'Read the strength, then shift -95..-42 to 0..53 for the bar graph.', hint: 'What do you add to -95 to get 0?' },
        log: 'CHAPTER 3: FIND THE HIDDEN BEACON\nSignal strength: about -95 (far) to -42 (very close).\nFast beacon + bar graph = easy to find.\nMetal blocks radio.\nOur time to find it: ____',
        remix: 'Make the finder beep faster as it gets hotter.' },
      { id: 'c4', title: 'Quiz buzzer', level: 'amber', badge: 'Quiz master', badgeColour: C.r,
        story: [['matua', 'At the end of the trail there is a Matariki quiz. Who buzzed first?'], ['aria', 'Each team buzzer sends its team number. The quiz master shows the first one and ignores the rest until reset.']],
        predict: { q: 'Two teams press at almost the same time. Without a "locked" flag, the quiz master shows...', options: ['the first team', 'whichever arrives last, overwriting the first', 'both'], answer: 1, explain: 'each new message replaces the last one on screen.' },
        sim: L.choice({ title: 'Fair buzzers', task: 'Choose what buzzers send and how the quiz master decides. The first team must win, every time.', groups: [{ key: 'send', label: 'Buzzer sends', options: [['same', 'the number 1 (all teams)'], ['team', 'its own team number']] }, { key: 'lock', label: 'Quiz master', options: [['show', 'shows every number it gets'], ['lock', 'shows the first, then locks until A is pressed']] }], reads: [['winner', 'winner shown']],
          calc(s) { const r = { read: { winner: '-' }, hl: [0] }; if (!s.send || !s.lock) return r;
            if (s.send === 'same') return Object.assign(r, { read: { winner: '1 (but which team?)' }, msg: 'Every team sends 1, so nobody knows who buzzed.' });
            if (s.lock === 'show') return Object.assign(r, { read: { winner: 'team 3 (the slower one)' }, msg: 'Team 2 buzzed first, but team 3\'s message arrived next and replaced it.' });
            return Object.assign(r, { read: { winner: 'team 2 (first)' }, hl: [0, 1, 2, 3], done: true, msg: 'Team numbers and a lock: the first buzz wins and later buzzes are ignored until the quiz master resets.' }); },
          win: { send: 'team', lock: 'lock' }, traps: [[{ send: 'same', lock: 'lock' }, 'who buzzed'], [{ send: 'team', lock: 'show' }, 'replaced']] }),
        code: ['let locked = false', 'radio.onReceivedNumber((team) => {', '  if (!locked) { locked = true; basic.showNumber(team) } })', 'input.onButtonPressed(Button.A, () => { locked = false; basic.clearScreen() })'],
        saboteur: { level: 'amber', incident: 'After the first question, the buzzers never worked again.', should: 'Work every question.', now: 'Only once.',
          steps: { look: ['Read the reset button code.', 'It clears the screen but never sets locked back to false.'], measure: ['Press a buzzer after a reset.', 'Nothing shows.'], print: ['Show locked on button B.', 'Still true.'], change: ['Set locked = false on reset.', 'Every question works.'] },
          options: ['The buzzers ran out of battery', 'The reset never unlocked the quiz master', 'Radio only works once'], answer: 1, how: '<b>Case closed.</b> Whatever you lock, you must unlock.' },
        lock: { type: 'fill', title: 'Code lock 4: fair', task: 'Fill the gaps.', lines: ['if (!locked) { locked = ___; basic.showNumber(team) }', 'input.onButtonPressed(Button.A, () => { locked = ___ })'], slots: [{ options: ['true', 'false', '0'], answer: 'true' }, { options: ['false', 'true', 'team'], answer: 'false' }], why: 'Lock on the first buzz, unlock on reset.', hint: 'What should reset do to the lock?' },
        log: 'CHAPTER 4: QUIZ BUZZER\nEach buzzer sends its own team number.\nShow the first, lock, unlock on reset.\nSaboteur case: reset never unlocked.\nOne thing I would change: ____',
        remix: 'Show which team buzzed second, after the first answer is marked.' },
      { id: 'c5', title: 'Pass it on', level: 'amber', badge: 'Relay runner', badgeColour: C.b,
        story: [['ben', 'The field is too big. The last station cannot hear the first.'], ['aria', 'A relay: each station passes the message on. But careful, or messages bounce back and forth for ever.']],
        predict: { q: 'Two relay stations both pass on every message they hear. One message...', options: ['goes once', 'bounces between them for ever', 'disappears'], answer: 1, explain: 'each one resends what the other sent, again and again.' },
        sim: L.choice({ title: 'Relay across the field', task: 'Choose what relays send and how they avoid repeats. A message must reach the far end once, with no endless echo.', groups: [{ key: 'pass', label: 'Relay', options: [['all', 'resends everything it hears'], ['once', 'resends a message number only if it is new']] }, { key: 'num', label: 'Messages carry', options: [['none', 'just the content'], ['id', 'a message number']] }], reads: [['far', 'far end gets it'], ['echo', 'radio traffic']],
          calc(s) { const r = { read: { far: '-', echo: '-' }, hl: [0] }; if (!s.pass || !s.num) return r;
            if (s.pass === 'all') return Object.assign(r, { read: { far: 'yes, over and over', echo: 'never stops' }, msg: 'Every relay resends everything, so the message echoes for ever and jams the radio.' });
            if (s.num === 'none') return Object.assign(r, { read: { far: 'no', echo: 'quiet' }, msg: 'Without a message number, a relay cannot tell new from old, so it plays safe and never passes anything on.' });
            return Object.assign(r, { read: { far: 'yes, once', echo: 'quiet' }, hl: [0, 1, 2, 3], done: true, msg: 'Message numbers and "only pass on new ones": it crosses the field once, then the radio goes quiet.' }); },
          win: { pass: 'once', num: 'id' }, traps: [[{ pass: 'all', num: 'id' }, 'echoes'], [{ pass: 'once', num: 'none' }, 'new from old']] }),
        code: ['let last = -1', 'radio.onReceivedNumber((id) => {', '  if (id != last) { last = id; radio.sendNumber(id) }   // pass on new ones only', '})'],
        saboteur: { level: 'amber', incident: 'Halfway through the night, every micro:bit on the trail froze on the same picture.', should: 'Messages flow.', now: 'Frozen, radio jammed.',
          steps: { look: ['Read the relay code.', 'It resends every number it hears.'], measure: ['Switch off one relay.', 'The others unfreeze.'], print: ['Count messages a second.', 'Hundreds.'], change: ['Only pass on new message numbers.', 'Flows again.'] },
          options: ['Too many stars', 'The relays kept echoing every message to each other and jammed the radio', 'Cold batteries'], answer: 1, how: '<b>Case closed.</b> A relay must remember what it has already passed on.' },
        lock: { type: 'fill', title: 'Code lock 5: relay', task: 'Fill the gaps.', lines: ['if (id ___ last) { last = id; radio.sendNumber(id) }'], slots: [{ options: ['!=', '==', '<'], answer: '!=' }], why: 'Only pass it on if it is different from the last one.', hint: 'Which sign means "is not equal to"?' },
        log: 'CHAPTER 5: PASS IT ON\nRelays pass messages along a long trail.\nNumber every message; pass on only new numbers.\nSaboteur case: endless echo jammed the radio.\nOur relay plan: ____',
        remix: 'Count how many relays a message passed through by adding one to a hop number.' },
      { id: 'c6', title: 'Trail night (boss)', level: 'red', badge: 'Radio Ranger', badgeColour: C.y,
        story: [['matua', 'Twelve stations, thirty families, one dark field. Every message must get through.'], ['ben', 'Our group number, short messages, the beacon, the buzzer, the relays. And a test before the night.']],
        predict: { q: 'The best way to know the trail works on the night is...', options: ['hope', 'a full test on the field, at night, with batteries', 'test it on one desk'], answer: 1, explain: 'test it where and how it will really be used.' },
        sim: L.choice({ title: 'Get ready for trail night', task: 'Choose the batteries and the test. Every station must work for the whole 2-hour trail.', groups: [{ key: 'bat', label: 'Batteries', options: [['old', 'the ones already in the packs'], ['new', 'fresh, tested batteries']] }, { key: 'test', label: 'Test', options: [['desk', 'all twelve on one desk'], ['field', 'on the field at dusk, at the real spacing']] }], reads: [['ok', 'stations working all trail']],
          calc(s) { const r = { read: { ok: '-' }, hl: [] }; if (!s.bat || !s.test) return r;
            if (s.bat === 'old') return Object.assign(r, { read: { ok: '9 of 12' }, msg: 'Three packs die halfway through. Fresh batteries for the night.' });
            if (s.test === 'desk') return Object.assign(r, { read: { ok: '10 of 12' }, msg: 'On one desk every station hears every other. On the field, two are too far apart. Test at the real spacing.' });
            return Object.assign(r, { read: { ok: '12 of 12' }, done: true, msg: 'Fresh batteries and a full field test at dusk (you moved one relay closer): all twelve stations work for the whole trail.' }); },
          win: { bat: 'new', test: 'field' }, traps: [[{ bat: 'old', test: 'field' }, 'die halfway'], [{ bat: 'new', test: 'desk' }, 'real spacing']] }),
        code: ['// trail checklist: group 17 on every station | short messages | beacon in plastic', '// buzzer lock + reset | relays pass on new ids only | fresh batteries | field test at dusk'],
        saboteur: { level: 'red', incident: 'On trail night, station 7 near the creek heard nothing, though it worked at school.', should: 'Hear station 6.', now: 'Silent.',
          steps: { look: ['Look between stations 6 and 7.', 'A row of trees and the creek bank.'], measure: ['Walk station 7 towards station 6.', 'It starts working 15 m closer.'], print: ['Show signal strength at the old spot.', 'Too weak to show.'], change: ['Add a relay on the bank, or move station 7.', 'It hears.'] },
          options: ['Station 7 is broken', 'Trees, the creek bank and water weakened the signal too much at that distance', 'Wrong group'], answer: 1, how: '<b>Case closed.</b> Real places are not desks. Test at the real spot and add relays where needed.' },
        lock: { type: 'fill', title: 'Code lock 6: trail ready', task: 'Fill the gaps.', lines: ['radio.setGroup(___)        // our team', 'radio.setTransmitPower(___)   // 7 is the strongest'], slots: [{ options: ['17', '1', '255'], answer: '17' }, { options: ['7', '0', '1'], answer: '7' }], why: 'Our own group, and full transmit power for the big field.', hint: 'Which power number is the strongest?' },
        log: 'CHAPTER 6: TRAIL NIGHT\nFresh batteries, full power (7), our group (17).\nTest on the real field, at the real spacing.\nSaboteur case: trees and water weakened the signal.\nWhat the families said: ____',
        remix: 'Make a map of signal strength across the field for next year\'s trail.' },
    ],
  };
})();
