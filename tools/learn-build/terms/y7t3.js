/*META{"kit":true,"folder":"y7t3-night-market/","title":"Night Market Makers: Year 7 Term 3","description":"Year 7 BBC micro:bit story lab: wire real parts to the micro:bit pins with crocodile clips for the school night market stall. An LED with a resistor, a buzzer jingle, a big push button with a pull-up, a plant thirst sensor, a three-light sign and a safe stall circuit.","theme":{"bg":"#FFF5E6","panel":"#ffffff","ink":"#3B1F0E","muted":"#5c3a22","brand":"#B4441C","brandInk":"#ffffff","a1":"#B4441C","a2":"#2F6F8F","a3":"#E9A23B","line":"#f1dcc2","bar":"#f0c99a","simBg":"#fffaf2","link":"#3B1F0E","focus":"#2F6F8F","bubble":"#ffffff"}}META*/
(function () {
  const L = window.LabKit, K = '#3B1F0E';
  const C = { r: '#B4441C', b: '#2F6F8F', y: '#E9A23B', g: '#3E8E5A', p: '#7A4E9E' };
  const people = {
    sina: { name: 'Aunty Sina, night market organiser (the client)', svg: L.face('#8d5524', '#111', C.r, 'S', K) },
    mere: { name: 'Mere, Year 7', svg: L.face('#a0663f', '#111', C.b, 'M', K) },
    arjun: { name: 'Arjun, Year 7', svg: L.face('#c68642', '#111', C.y, 'A', K) },
    lee: { name: 'Mr Lee, the caretaker', svg: L.face('#f1c7a1', '#555', C.g, 'L', K) },
    piwai: { name: 'Pīwaiwaka the fantail', svg: L.mascot('#fde9d0', C.r, 'P', K) },
  };
  /* the micro:bit edge with P0 P1 P2 3V GND, plus a part drawn to the right */
  const edge = (part, label, glow) => L.box('<rect x="20" y="30" width="190" height="100" rx="10" fill="#1f2937"/>' +
    [['P0', 40], ['P1', 80], ['P2', 120], ['3V', 160], ['GND', 195]].map(([n, x]) => '<circle cx="' + x + '" cy="118" r="11" fill="#d4a017" stroke="#111"/><text x="' + x + '" y="150" font-size="13" text-anchor="middle" fill="' + K + '">' + n + '</text>').join('') +
    '<text x="115" y="70" font-size="16" fill="#fff" text-anchor="middle">micro:bit</text>' + part + (glow ? '<circle cx="430" cy="70" r="34" fill="' + glow + '" opacity=".35"/>' : ''), label, 170, K);
  const led = (col, on, flipped) => '<path d="M40 118 C 120 160, 300 160, 360 100" stroke="#d00" stroke-width="4" fill="none"/><rect x="345" y="80" width="40" height="14" fill="#c9a26b" stroke="' + K + '"/><line x1="385" y1="87" x2="413" y2="76" stroke="#d00" stroke-width="4"/><circle cx="430" cy="70" r="20" fill="' + (on ? col : '#ddd') + '" stroke="' + K + '" stroke-width="3"/><path d="M195 118 C 260 170, 470 170, 450 90" stroke="#111" stroke-width="4" fill="none"/><text x="430" y="40" font-size="13" text-anchor="middle" fill="' + K + '">' + (flipped ? 'long leg to GND' : 'long leg to resistor') + '</text>';
  window.TERM = {
    id: 'y7t3', short: 'Night Market Makers', tag: 'Year 7 · Term 3 · BBC micro:bit · MakeCode + crocodile clips', title: 'Night Market Makers',
    footer: '© 2026 Parminder Singh. All rights reserved.', people, saboteurReporter: 'lee', codeTitle: 'MakeCode (blocks shown as JavaScript)',
    hook: 'The school night market is coming. Aunty Sina wants the class stall to glow, beep and react, so people walk over. This term the micro:bit grows arms: <b>crocodile clips</b> join real LEDs, buzzers and buttons to its pins. And Mr Lee keeps finding the stall doing strange things after dark.',
    art: L.scene('#2a1b3d', '#5b3a29', 'A night market stall with fairy lights, a micro:bit and crocodile clips on the table, and a fantail on the awning', K, '<rect x="70" y="150" width="260" height="80" rx="8" fill="' + C.y + '" stroke="' + K + '" stroke-width="4"/><path d="M60 150 L200 100 L340 150Z" fill="' + C.r + '" stroke="' + K + '" stroke-width="4"/>' + [90, 130, 170, 210, 250, 290].map((x, i) => '<circle cx="' + x + '" cy="' + (140 - (i % 2) * 8) + '" r="7" fill="' + ['#ff6b6b', '#ffd166', '#4cc9f0'][i % 3] + '"/>').join('') + '<rect x="170" y="180" width="50" height="34" rx="5" fill="#111"/><path d="M220 196 C 250 196, 260 220, 290 214" stroke="#d00" stroke-width="4" fill="none"/>'),
    brief: [['sina', 'Kia ora! Our stall sells plants and baking. I want lights, a jingle and a button people love to press. Safe, please: kids will touch it.'], ['arjun', 'The gold pads on the bottom edge are pins. Crocodile clips bite onto them and onto a part.'], ['lee', 'I lock up after the market. If something on the stall misbehaves, you will hear from me.']],
    safety: 'micro:bit power only (USB or 2 x AAA). Never clip 3V straight to GND: that is a short circuit and the batteries get hot. Every LED needs a resistor. Kia tūpato: check clips do not touch each other before you power up.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on the teacher page, under Fault keys.',
    project: { title: 'A stall gadget for a market stallholder', who: 'sina', client: 'a stallholder, parent or teacher running a stall', brief: 'Interview someone running a stall and build a clip-on gadget that brings people over or helps them sell.', constraints: ['micro:bit plus LEDs, resistors, buzzer, button and clips', 'micro:bit power only', 'No bare wires a customer can touch'], criteria: ['The stallholder says it helps', 'Works ten presses in a row', 'Passes the short-circuit check'], avoid: 'No mains power, no water near the board.' },
    comics: [L.comic('loop', 1, 'Ira and the full circle', 'This comic follows electric charge (Ira) from a pin, through a part, and back to GND. No full loop, no current.', [
      ['#fff4cc', 'P0 is ON: 3 volts', 'Ira gets a push', 'Ira: "The pin pushes me out with 3 volts. I need a road back home."'],
      ['#e0f2f1', 'Through the resistor', 'it slows me down', 'The resistor lets only a little of us through, so the LED is safe.'],
      ['#fde2e4', 'Into the LED, long leg', 'I make light!', 'I go in the long leg and out the short leg, and the LED glows.'],
      ['#ede9fe', 'Back to GND', 'home again', 'GND is home. The loop is complete, so current flows.'],
      ['#dbeafe', 'No GND clip?', 'no road home', 'Take the GND clip off and the loop is broken: no light, even with perfect code.'],
      ['#f1f5f9', 'Charge is not used up', 'it goes round', 'Where the story breaks: we are not "used up". The energy is, as light and heat.'],
    ], { q: 'The code is perfect but the LED is dark. Which clip do you check first?', options: ['The GND clip', 'The USB cable', 'Button A'], answer: 0, panel: 4, yes: 'Yes. No GND, no full loop, no current.' }, K, C.r)],
    chapters: [
      { id: 'c1', title: 'First light on P0', level: 'green', badge: 'Clip starter', badgeColour: C.r, comic: 'loop',
        story: [['sina', 'One red light on the stall sign, please.'], ['mere', 'P0 to a resistor, then the LED, then back to GND. Which way round does the LED go?']],
        predict: { q: 'You clip the LED in backwards. What happens?', options: ['It glows dimmer', 'It does not light at all', 'It breaks the micro:bit'], answer: 1, explain: 'An LED only lets current through one way. Backwards, it stays dark (and safe).' },
        sim: L.choice({ title: 'Wire the stall light', task: 'Choose the resistor and which way the LED goes. Then read the current. Keep it at or under 5 mA.', groups: [{ key: 'res', label: 'resistor', options: [['none', 'no resistor'], ['47', '47 Ω'], ['220', '220 Ω'], ['330', '330 Ω']] }, { key: 'leg', label: 'LED long leg goes to', options: [['res', 'the resistor (P0 side)'], ['gnd', 'GND']] }], reads: [['ma', 'current (mA)'], ['lamp', 'LED']],
          calc(s) { const r = { read: { ma: '-', lamp: '-' }, hl: [0] }; if (!s.res || !s.leg) return r;
            if (s.leg === 'gnd') return Object.assign(r, { read: { ma: '0', lamp: 'dark' }, svg: edge(led('#ff3b3b', false, true), 'LED backwards, dark'), msg: 'Backwards, the LED blocks the current. No light. Flip it: long leg towards P0.' });
            if (s.res === 'none') return Object.assign(r, { read: { ma: 'too much', lamp: 'very bright, then...' }, svg: edge(led('#ff3b3b', true), 'no resistor', '#ff3b3b'), msg: 'With no resistor, nothing limits the current. The LED and the pin can be damaged. Always add a resistor.' });
            // on USB a micro:bit pin gives about 3.3 V (3 V on batteries), so the sums use 3.3 V, the worst case
            const ma = (3.3 - 1.8) / Number(s.res) * 1000;
            if (s.res === '47') return Object.assign(r, { read: { ma: ma.toFixed(1), lamp: 'very bright' }, svg: edge(led('#ff3b3b', true), '47 ohm, too much current', '#ff3b3b'), msg: '(3.3 − 1.8) ÷ 47 Ω = ' + ma.toFixed(1) + ' mA. Too much for one pin. Use a bigger resistor.' });
            if (s.res === '220') return Object.assign(r, { read: { ma: ma.toFixed(1), lamp: 'bright' }, svg: edge(led('#ff3b3b', true), '220 ohm, a little over', '#ff3b3b'), msg: '(3.3 − 1.8) ÷ 220 Ω = ' + ma.toFixed(1) + ' mA on USB. That is over our 5 mA limit. Try a bigger resistor.' });
            return Object.assign(r, { read: { ma: ma.toFixed(1), lamp: 'on, safe' }, svg: edge(led('#ff3b3b', true), '330 ohm, safe', '#ff3b3b'), hl: [0, 1], done: true, msg: '(3.3 − 1.8) ÷ 330 Ω = ' + ma.toFixed(1) + ' mA on USB, less on batteries. Bright enough and safe for the pin. Stall light on!' }); },
          win: { res: '330', leg: 'res' }, traps: [[{ res: '330', leg: 'gnd' }, 'Backwards'], [{ res: '220', leg: 'res' }, 'over our 5 mA'], [{ res: '47', leg: 'res' }, 'Too much'], [{ res: 'none', leg: 'res' }, 'Always add']] }),
        code: ['pins.digitalWritePin(DigitalPin.P0, 1)   // 1 = 3 V on', '// P0 -> 330 Ω -> LED long leg -> LED short leg -> GND'],
        saboteur: { level: 'green', incident: 'Mr Lee says the stall light stayed dark all evening.', should: 'Red light on.', now: 'Dark.',
          steps: { look: ['Follow every clip from P0 back to GND.', 'The GND clip is hanging loose.'], measure: ['Check the battery pack.', 'Fine: the micro:bit display works.'], print: ['Show 1 on the display when P0 turns on.', 'The code runs.'], change: ['Clip GND back on.', 'The light glows.'] },
          options: ['The LED is backwards', 'The GND clip came off, so the loop was broken', 'The code is wrong'], answer: 1, how: '<b>Case closed.</b> Current needs a full loop. Check GND first.' },
        lock: { type: 'fill', title: 'Code lock 1: light on', task: 'Fill the gaps.', lines: ['pins.___(DigitalPin.P0, 1)', '// resistor: ___ ohms'], slots: [{ options: ['digitalWritePin', 'analogReadPin', 'showString'], answer: 'digitalWritePin' }, { options: ['330', '47', 'zero'], answer: '330' }], why: 'Write 1 to P0, through a 330 Ω resistor.', hint: 'We want to WRITE to a pin.' },
        log: 'CHAPTER 1: FIRST LIGHT\nP0 -> resistor -> LED long leg -> short leg -> GND.\nCurrent = (3.3 − 1.8) ÷ R on USB. 330 Ω gives about 4.5 mA (220 Ω gives 6.8 mA, over our 5 mA limit).\nSaboteur case: loose GND clip.\nMy LED colour: ____',
        remix: 'Make the LED blink once a second with a pause of 500 ms on and 500 ms off.' },
      { id: 'c2', title: 'The stall jingle', level: 'green', badge: 'Jingle maker', badgeColour: C.b,
        story: [['arjun', 'The built-in speaker is too quiet outdoors. A buzzer on P0 is louder.'], ['sina', 'A short jingle when someone buys something. Not a siren!']],
        predict: { q: 'The jingle plays in forever with no pause. What happens at the stall?', options: ['It plays once', 'It never stops and drives everyone away', 'It plays when a button is pressed'], answer: 1, explain: 'forever repeats. A jingle belongs on a button.' },
        sim: L.choice({ title: 'Set up the jingle', task: 'Choose where the buzzer clips go and when the jingle plays.', groups: [{ key: 'pin', label: 'buzzer + to', options: [['p0', 'P0'], ['p2', 'P2'], ['3v', '3V']] }, { key: 'when', label: 'play the jingle', options: [['forever', 'in forever'], ['button', 'on button A']] }], reads: [['sound', 'what you hear']],
          calc(s) { const r = { read: { sound: '-' }, hl: [0] }; if (!s.pin || !s.when) return r;
            if (s.pin === '3v') return Object.assign(r, { read: { sound: 'one steady tone, always' }, msg: 'On 3V the buzzer just gets steady power. The code cannot control it. Music comes out of P0.' });
            if (s.pin === 'p2') return Object.assign(r, { read: { sound: 'silence' }, msg: 'MakeCode sends music to P0 unless you change it. P2 stays silent.' });
            if (s.when === 'forever') return Object.assign(r, { read: { sound: 'jingle, jingle, jingle...' }, msg: 'Non-stop jingle. Aunty Sina pulls the batteries out. Put it on a button.' });
            return Object.assign(r, { read: { sound: 'one jingle per press' }, hl: [0, 1], done: true, msg: 'Buzzer on P0 and GND, jingle on button A. One cheerful jingle for each sale.' }); },
          win: { pin: 'p0', when: 'button' }, traps: [[{ pin: '3v', when: 'button' }, 'steady'], [{ pin: 'p2', when: 'button' }, 'silent'], [{ pin: 'p0', when: 'forever' }, 'Non-stop']] }),
        code: ['input.onButtonPressed(Button.A, function () {', '  music.play(music.builtinPlayableSoundEffect(soundExpression.happy), music.PlaybackMode.UntilDone)', '})'],
        saboteur: { level: 'green', incident: 'Mr Lee pressed A and heard the jingle, but very quietly, from the board itself.', should: 'Loud buzzer jingle.', now: 'Tiny speaker sound only.',
          steps: { look: ['Look at the buzzer clips.', 'The red buzzer lead is clipped to P1.'], measure: ['Touch the buzzer leads to P0 and GND by hand.', 'It beeps loudly.'], print: ['Check which pin music uses.', 'P0, the default.'], change: ['Move the clip to P0.', 'Loud jingle.'] },
          options: ['The buzzer was on the wrong pin', 'The batteries are flat', 'Button A is broken'], answer: 0, how: '<b>Case closed.</b> Music goes to P0. A part on the wrong pin gets nothing.' },
        lock: { type: 'order', title: 'Code lock 2: jingle on A', task: 'Put the lines in order.', lines: ['input.onButtonPressed(Button.A, function () {', '  music.play(happy, UntilDone)', '})'], shuffle: [2, 0, 1], why: 'Open the button block, play inside it, close it.', hint: 'The music goes inside the button block.' },
        log: 'CHAPTER 2: THE STALL JINGLE\nBuzzer + to P0, − to GND.\nJingle on a button, not in forever.\nSaboteur case: buzzer on the wrong pin.\nMy jingle: ____',
        remix: 'Play a different sound on button B for "sold out".' },
      { id: 'c3', title: 'The big red button', level: 'amber', badge: 'Button wizard', badgeColour: C.y,
        story: [['sina', 'Kids love pressing a big button. Can it give a free sticker light?'], ['mere', 'The button joins P1 to GND. But with nothing pressed, what does P1 read?']],
        predict: { q: 'P1 is clipped to a button and nothing else, with no pull-up. What does P1 read when nobody presses?', options: ['Always 1', 'Always 0', 'It can flicker between 0 and 1'], answer: 2, explain: 'A pin joined to nothing is "floating" and picks up noise. A pull-up holds it at 1.' },
        sim: L.choice({ title: 'Make the button reliable', task: 'Choose the pull setting, and what "pressed" means in the code.', groups: [{ key: 'pull', label: 'pins.setPull(P1, ...)', options: [['none', 'PullNone'], ['up', 'PullUp']] }, { key: 'test', label: 'pressed when P1 reads', options: [['1', '1'], ['0', '0']] }], reads: [['idle', 'not pressed'], ['press', 'pressed']],
          calc(s) { const r = { read: { idle: '-', press: '-' }, hl: [0] }; if (!s.pull || !s.test) return r;
            if (s.pull === 'none') return Object.assign(r, { read: { idle: '0, 1, 0, 1...', press: '0' }, msg: 'Floating! With nothing holding P1 up, it flickers. The light goes off by itself. Add a pull-up.' });
            if (s.test === '1') return Object.assign(r, { read: { idle: '1', press: '0' }, msg: 'With a pull-up, P1 is 1 when idle and 0 when pressed. Your code fires when nobody touches it. Pressed means 0.' });
            return Object.assign(r, { read: { idle: '1', press: '0' }, hl: [0, 1, 2], done: true, msg: 'Pull-up on, and pressed = 0. Steady, and the sticker light only comes on with a real press.' }); },
          win: { pull: 'up', test: '0' }, traps: [[{ pull: 'none', test: '0' }, 'Floating'], [{ pull: 'up', test: '1' }, 'nobody touches']] }),
        code: ['pins.setPull(DigitalPin.P1, PinPullMode.PullUp)', 'basic.forever(function () {', '  if (pins.digitalReadPin(DigitalPin.P1) == 0) { basic.showIcon(IconNames.Happy) }', '})'],
        saboteur: { level: 'amber', incident: 'Mr Lee says the happy face kept flashing with nobody near the stall.', should: 'Happy face only when pressed.', now: 'Flashes by itself.',
          steps: { look: ['Look at the button wiring.', 'P1 to button, button to GND. Fine.'], measure: ['Show the P1 reading on the display.', 'It jumps between 0 and 1 with nobody pressing.'], print: ['Read the start of the code.', 'There is no setPull line.'], change: ['Add pins.setPull(P1, PullUp).', 'Steady 1 until pressed.'] },
          options: ['The button is broken', 'P1 was floating because the pull-up line was missing', 'The wind pressed it'], answer: 1, how: '<b>Case closed.</b> An input joined to nothing floats. A pull-up holds it steady.' },
        lock: { type: 'fill', title: 'Code lock 3: steady button', task: 'Fill the gaps.', lines: ['pins.setPull(DigitalPin.P1, PinPullMode.___)', 'if (pins.digitalReadPin(DigitalPin.P1) == ___)'], slots: [{ options: ['PullUp', 'PullNone', 'PullDown'], answer: 'PullUp' }, { options: ['0', '1', '3'], answer: '0' }], why: 'Pull up, so pressed reads 0.', hint: 'The button joins P1 to GND when pressed.' },
        log: 'CHAPTER 3: THE BIG RED BUTTON\nButton: P1 to GND. Pull-up holds P1 at 1.\nPressed = 0. Not pressed = 1.\nSaboteur case: missing pull-up, floating input.\nWhat my button does: ____',
        remix: 'Count the presses and show the total when button A is pressed.' },
      { id: 'c4', title: 'Thirsty plant alarm', level: 'amber', badge: 'Plant carer', badgeColour: C.g,
        story: [['sina', 'Our seedlings for sale keep drying out on the stall.'], ['arjun', 'Two nails in the soil, one to 3V and one to P2. Wet soil lets more current through.']],
        predict: { q: 'Wetter soil conducts better. What happens to the P2 reading?', options: ['It goes up', 'It goes down', 'It stays the same'], answer: 0, explain: 'More water, more current to P2, a higher number (0 to 1023).' },
        sim: L.choice({ title: 'Set the thirst alarm', task: 'Choose the soil and the alarm level. The alarm must show a sad face only when the pot is dry.', groups: [{ key: 'soil', label: 'soil', options: [['dry', 'dry (reads 120)'], ['wet', 'just watered (reads 640)']] }, { key: 'lvl', label: 'sad face when P2 is below', options: [['50', '50'], ['300', '300'], ['900', '900']] }], reads: [['p2', 'P2 reading'], ['face', 'face']],
          calc(s) { const r = { read: { p2: '-', face: '-' }, hl: [0] }; if (!s.soil || !s.lvl) return r;
            const v = s.soil === 'dry' ? 120 : 640, lv = Number(s.lvl), sad = v < lv;
            const read = { p2: String(v), face: sad ? 'sad (water me)' : 'happy' };
            if (lv === 900) return Object.assign(r, { read, msg: 'At 900, even wet soil (640) looks dry. The alarm never stops. Pick a level between dry and wet.' });
            if (lv === 50) return Object.assign(r, { read, msg: 'At 50, even dry soil (120) looks fine. The plant dies quietly. Pick a level between dry and wet.' });
            if (s.soil === 'wet') return Object.assign(r, { read, msg: 'Level 300 sits between dry (120) and wet (640). Wet shows happy. Now test it with dry soil.' });
            return Object.assign(r, { read, hl: [0, 1], done: true, msg: 'Dry soil reads 120, under 300: sad face. Watered soil reads 640: happy. The level sits between the two.' }); },
          win: { soil: 'dry', lvl: '300' }, traps: [[{ soil: 'wet', lvl: '900' }, 'never stops'], [{ soil: 'dry', lvl: '50' }, 'dies quietly']] }),
        code: ['let wet = pins.analogReadPin(AnalogPin.P2)', 'if (wet < 300) { basic.showIcon(IconNames.Sad) } else { basic.showIcon(IconNames.Happy) }'],
        saboteur: { level: 'amber', incident: 'Mr Lee watered the plant, but the face stayed sad all night.', should: 'Happy after watering.', now: 'Always sad.',
          steps: { look: ['Look at the nails.', 'One nail has slid out of the pot and lies on the table.'], measure: ['Show the P2 number.', 'It reads 0, even in wet soil.'], print: ['Push both nails into the soil and read again.', 'It reads 640.'], change: ['Tape the nail clips to the pot.', 'Readings stay steady.'] },
          options: ['The soil was still dry', 'A nail slipped out of the soil, so no current reached P2', 'The level is too low'], answer: 1, how: '<b>Case closed.</b> Both probes must be in the soil. Show the number to check.' },
        lock: { type: 'fill', title: 'Code lock 4: thirst check', task: 'Fill the gaps.', lines: ['let wet = pins.___(AnalogPin.P2)', 'if (wet ___ 300) { sad }'], slots: [{ options: ['analogReadPin', 'digitalReadPin', 'digitalWritePin'], answer: 'analogReadPin' }, { options: ['<', '>', '=='], answer: '<' }], why: 'Read a number from 0 to 1023; dry is below the level.', hint: 'We want a range of numbers, not just 0 or 1.' },
        log: 'CHAPTER 4: THIRSTY PLANT\nNails to 3V and P2. Wet soil = higher number.\nAlarm level between dry and wet readings.\nSaboteur case: a nail out of the soil.\nMy dry reading: ____  My wet reading: ____',
        remix: 'Show a bar graph of the reading so customers can see how wet the soil is.' },
      { id: 'c5', title: 'Open, closing, closed sign', level: 'red', badge: 'Sign builder', badgeColour: C.p,
        story: [['sina', 'A green, yellow and red light: open, nearly closing, closed.'], ['mere', 'Three LEDs on P0, P1 and P2, each with its own resistor, all sharing GND.']],
        predict: { q: 'Three LEDs share one resistor on GND, instead of one each. What happens when two are on?', options: ['Both stay as bright', 'They share the current and look dimmer and uneven', 'Nothing changes'], answer: 1, explain: 'One resistor for many LEDs makes them share the current unevenly. One resistor per LED.' },
        sim: L.choice({ title: 'Build the sign', task: 'Choose how the resistors go and which pin each colour uses, so the code matches the wiring.', groups: [{ key: 'res', label: 'resistors', options: [['one', 'one shared 330 Ω'], ['each', 'one 330 Ω per LED']] }, { key: 'map', label: 'wiring', options: [['match', 'green P0, yellow P1, red P2 (as in the code)'], ['swap', 'green P2, red P0']] }], reads: [['sign', 'sign at 8:55 pm']],
          calc(s) { const r = { read: { sign: '-' }, hl: [0] }; if (!s.res || !s.map) return r;
            if (s.map === 'swap') return Object.assign(r, { read: { sign: 'says OPEN in red' }, msg: 'The code turns on P0 for "open", but red is on P0. Customers think you are closed. Match the wiring to the code.' });
            if (s.res === 'one') return Object.assign(r, { read: { sign: 'dim, uneven lights' }, msg: 'With one shared resistor the LEDs fight over the current. Give each LED its own resistor.' });
            return Object.assign(r, { read: { sign: 'yellow: closing soon' }, hl: [0, 1, 2], done: true, msg: 'One resistor each and the wiring matches the code. At 8:55 pm the sign glows yellow.' }); },
          win: { res: 'each', map: 'match' }, traps: [[{ res: 'each', map: 'swap' }, 'Match the wiring'], [{ res: 'one', map: 'match' }, 'fight over']] }),
        code: ['pins.digitalWritePin(DigitalPin.P0, 0)  // green: open', 'pins.digitalWritePin(DigitalPin.P1, 1)  // yellow: closing soon', 'pins.digitalWritePin(DigitalPin.P2, 0)  // red: closed'],
        saboteur: { level: 'red', incident: 'Mr Lee says the sign showed green AND yellow at closing time.', should: 'Yellow only.', now: 'Green and yellow.',
          steps: { look: ['Follow the green LED clip.', 'It goes to P0. Fine.'], measure: ['Unclip P0. Is green still on?', 'Green goes out.'], print: ['Read the closing-time code.', 'It turns P1 on but never turns P0 off.'], change: ['Add digitalWritePin(P0, 0) at closing time.', 'Only yellow.'] },
          options: ['The green LED is broken', 'The code turned yellow on but never turned green off', 'Wrong resistor'], answer: 1, how: '<b>Case closed.</b> A pin stays where you left it. Turn the old light off.' },
        lock: { type: 'fill', title: 'Code lock 5: closing soon', task: 'Fill the gaps.', lines: ['pins.digitalWritePin(DigitalPin.P0, ___)  // green off', 'pins.digitalWritePin(DigitalPin.P1, ___)  // yellow on'], slots: [{ options: ['0', '1', '3'], answer: '0' }, { options: ['1', '0', '3'], answer: '1' }], why: 'Green off, yellow on.', hint: '0 is off, 1 is on.' },
        log: 'CHAPTER 5: THE SIGN\nOne resistor per LED. Shared GND.\nWiring must match the code. Pins stay as you left them.\nSaboteur case: green never turned off.\nMy sign colours: ____',
        remix: 'Use button A to step through open, closing, closed.' },
      { id: 'c6', title: 'Market night (boss)', level: 'red', badge: 'Market ready', badgeColour: C.r,
        story: [['sina', 'Tonight is market night. Lights, jingle, button and plant alarm, all at once. And safe.'], ['lee', 'I will be watching for loose clips.']],
        predict: { q: 'Two bare crocodile clips touch: one on 3V, one on GND. What happens?', options: ['Nothing', 'A short circuit: batteries get hot and the micro:bit resets', 'The LEDs get brighter'], answer: 1, explain: 'That is a short circuit. Keep clips apart and tape them down.' },
        sim: L.choice({ title: 'Final stall check', task: 'Choose how the clips are kept tidy and what you check before power-up.', groups: [{ key: 'clips', label: 'clips', options: [['loose', 'loose on the table'], ['taped', 'taped down, apart from each other']] }, { key: 'check', label: 'before power-up', options: [['none', 'just switch on'], ['short', 'check 3V and GND do not touch']] }], reads: [['night', 'market night']],
          calc(s) { const r = { read: { night: '-' }, hl: [] }; if (!s.clips || !s.check) return r;
            if (s.clips === 'loose') return Object.assign(r, { read: { night: 'reset at 7 pm' }, msg: 'A child bumps the table, two loose clips touch, and the micro:bit resets. Tape them down.' });
            if (s.check === 'none') return Object.assign(r, { read: { night: 'warm battery pack' }, msg: 'One clip was already touching GND. The pack got warm. Always check before power-up.' });
            return Object.assign(r, { read: { night: 'works all night' }, done: true, msg: 'Clips taped and apart, short-circuit check done. The stall glows, jingles and waters its plants all night. Ka pai!' }); },
          win: { clips: 'taped', check: 'short' }, traps: [[{ clips: 'loose', check: 'short' }, 'Tape them'], [{ clips: 'taped', check: 'none' }, 'warm']] }),
        code: ['// stall checklist: 330 Ω on every LED | buzzer on P0 | pull-up on P1', '// plant probes in the soil | clips taped apart | 3V never touches GND'],
        saboteur: { level: 'red', incident: 'At 7 pm the whole stall went dark and the battery pack felt warm.', should: 'Everything on.', now: 'All off, warm pack.',
          steps: { look: ['Switch off first. Look at the clips.', 'The 3V clip and a GND clip are touching.'], measure: ['Feel the pack after a minute off.', 'Cooling down.'], print: ['Power up with clips apart.', 'The micro:bit starts normally.'], change: ['Tape the clips apart.', 'Works all night.'] },
          options: ['The code crashed', 'A 3V clip touched a GND clip: a short circuit', 'The batteries were new'], answer: 1, how: '<b>Case closed.</b> Kia tūpato: switch off, find the short, and tape the clips apart.' },
        lock: { type: 'order', title: 'Code lock 6: safe power-up', task: 'Put the steps in order.', lines: ['Switch off the battery pack', 'Check no clips touch, and 3V is not joined to GND', 'Tape the clips down', 'Switch on and test each part'], shuffle: [3, 1, 0, 2], why: 'Power off, check, secure, then test.', hint: 'Always start with the power off.' },
        log: 'CHAPTER 6: MARKET NIGHT\nPower off, check for shorts, tape clips, then test.\n3V must never touch GND.\nSaboteur case: two clips touching.\nWhat customers said: ____',
        remix: 'Add a count of jingles to show how many sales the stall made.' },
    ],
  };
})();
