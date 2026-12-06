/*META{"kit":true,"folder":"y8t3-harbour-rescue/","title":"Harbour Rescue Bots: Year 8 Term 3","description":"Year 8 BBC micro:bit story lab on motion: plug the micro:bit into an edge-connector breakout and build a small rescue robot for the harbour model. Choose safe pins, power a servo from its own battery pack with a shared ground, set servo angles, drive DC motors through a motor driver, steer with two wheels and stop on a bumper switch.","theme":{"bg":"#EAF2F8","panel":"#ffffff","ink":"#10283E","muted":"#33506b","brand":"#1F5F99","brandInk":"#ffffff","a1":"#1F5F99","a2":"#F08A24","a3":"#2E9C6A","line":"#d2e2ef","bar":"#b3cde4","simBg":"#f4f8fc","link":"#10283E","focus":"#F08A24","bubble":"#ffffff"}}META*/
(function () {
  const L = window.LabKit, K = '#10283E';
  const C = { b: '#1F5F99', o: '#F08A24', g: '#2E9C6A', r: '#C8443A', y: '#E6B800' };
  const people = {
    wiremu: { name: 'Skipper Wiremu, harbour master (the client)', svg: L.face('#8d5524', '#ddd', C.b, 'W', K) },
    zoe: { name: 'Zoe, Year 8', svg: L.face('#f1c7a1', '#7a4a1e', C.o, 'Z', K) },
    tane: { name: 'Tāne, Year 8', svg: L.face('#a0663f', '#111', C.g, 'T', K) },
    patel: { name: 'Mrs Patel, technology teacher', svg: L.face('#c68642', '#111', C.y, 'P', K) },
    kaiora: { name: 'Kaiora the little blue penguin', svg: L.mascot('#dbe8f3', C.b, 'K', K) },
  };
  const bot = (l, r, label) => { const turn = (r - l) * 0.25; return L.box('<g transform="translate(280 80) rotate(' + (-turn) + ')"><rect x="-50" y="-35" width="100" height="70" rx="12" fill="' + C.o + '" stroke="' + K + '" stroke-width="4"/><rect x="-62" y="-30" width="12" height="60" rx="4" fill="#333"/><rect x="50" y="-30" width="12" height="60" rx="4" fill="#333"/><path d="M0 -50 L-12 -36 L12 -36Z" fill="' + K + '"/></g><text x="80" y="40" font-size="14" fill="' + K + '">left ' + l + '%</text><text x="420" y="40" font-size="14" fill="' + K + '">right ' + r + '%</text>', label, 160, K); };
  window.TERM = {
    id: 'y8t3', short: 'Harbour Rescue Bots', tag: 'Year 8 · Term 3 · BBC micro:bit · servos, motors and a breakout board', title: 'Harbour Rescue Bots',
    footer: '© 2026 Parminder Singh. All rights reserved.', people, saboteurReporter: 'patel', codeTitle: 'MakeCode (blocks shown as JavaScript)',
    hook: 'Skipper Wiremu runs the harbour model at the maritime museum. Visitors love it, but the little rescue boats do not move. He wants <b>rescue bots</b>: a crane that lifts, a gate that opens and a rover that drives to the "penguin" and stops before the wall. Motors need more power than the micro:bit can give, so this term you learn to power them safely. And Mrs Patel keeps finding bots that reset at the worst moment.',
    art: L.scene('#d8e8f4', '#4f87b8', 'A model harbour with a small wheeled robot on the wharf, a crane arm and a little blue penguin on a rock', K, '<path d="M0 220 C 120 200, 260 240, 400 215 L400 300 L0 300Z" fill="#3a78b0"/><rect x="40" y="170" width="200" height="30" fill="#8a6d4a" stroke="' + K + '" stroke-width="3"/><rect x="90" y="140" width="50" height="30" rx="6" fill="' + C.o + '" stroke="' + K + '" stroke-width="3"/><circle cx="98" cy="172" r="7" fill="#333"/><circle cx="132" cy="172" r="7" fill="#333"/><line x1="280" y1="200" x2="280" y2="110" stroke="' + K + '" stroke-width="6"/><line x1="280" y1="110" x2="340" y2="130" stroke="' + K + '" stroke-width="6"/><circle cx="350" cy="225" r="10" fill="#4a6fa5"/>'),
    brief: [['wiremu', 'Kia ora. My boats sit still. I want bots that move, lift and stop safely. Little children watch them.'], ['tane', 'We slide the micro:bit into a breakout board. It gives us more pins and screw terminals.'], ['patel', 'Motors are hungry. If your bot resets or twitches, I will bring you the case.']],
    safety: 'Motors and servos get their own battery pack (4 x AA), never the micro:bit 3V pin. Never connect a motor straight to a micro:bit pin: use a motor driver. Kia tūpato: fingers away from gears, and switch the motor pack off before rewiring.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on the teacher page, under Fault keys.',
    project: { title: 'A moving model for a real display', who: 'wiremu', client: 'someone with a display or model (museum, library, classroom, school fair)', brief: 'Ask what they wish could move, then build a micro:bit mechanism with a servo or motors that runs safely in front of visitors.', constraints: ['micro:bit on a breakout board', 'Servos and motors on their own battery pack with a shared GND', 'Motors only through a motor driver'], criteria: ['Your client says it improves the display', 'Runs ten cycles without a reset', 'A stop the visitor cannot get hurt by'], avoid: 'No mains power and no motor straight on a pin.' },
    comics: [L.comic('power', 1, 'Ira and the two batteries', 'This comic shows why a servo gets its own batteries, and why the two GNDs must join.', [
      ['#fff4cc', 'micro:bit: 3 V, small', 'good for thinking', 'Ira: "The micro:bit\'s battery is fine for its brain and a few LEDs."'],
      ['#e0f2f1', 'Servo: hungry', 'big gulps of current', 'A servo gulps current when it moves. From 3V, the micro:bit browns out and resets.'],
      ['#fde2e4', 'Own pack: 4 x AA', 'power for muscles', 'So the servo gets its own pack. The micro:bit only sends the signal.'],
      ['#ede9fe', 'Join the GNDs', 'one shared home', 'The signal needs a road home too: micro:bit GND joins pack GND.'],
      ['#dbeafe', 'No shared GND?', 'the signal makes no sense', 'Without a shared GND, the servo cannot read the signal. It twitches at random.'],
      ['#f1f5f9', 'Packs are not joined +', 'only GND', 'Where the map breaks: never join the two + wires. Only the GNDs meet.'],
    ], { q: 'The servo twitches at random but the code is right. What do you check?', options: ['That the GNDs are joined', 'That both + wires are joined', 'The screen'], answer: 0, panel: 4, yes: 'Yes. The signal needs a shared GND.' }, K, C.b)],
    chapters: [
      { id: 'c1', title: 'Which pins are free?', level: 'green', badge: 'Pin picker', badgeColour: C.b,
        story: [['tane', 'The breakout gives us pins P0 to P20. I will put the crane light on P3.'], ['zoe', 'Wait: some pins are already used by the LED screen.']],
        predict: { q: 'P3 is shared with the LED display. You use P3 for a light and keep the display on. What happens?', options: ['Works perfectly', 'The light flickers with the display', 'The micro:bit turns off'], answer: 1, explain: 'P3, P4, P6, P7 and P10 drive the display. Pick a free pin like P8 or P16.' },
        sim: L.choice({ title: 'Pick a pin for the crane light', task: 'Choose a pin and whether the display stays on.', groups: [{ key: 'pin', label: 'pin', options: [['p3', 'P3'], ['p8', 'P8']] }, { key: 'disp', label: 'LED display', options: [['on', 'on (showing arrows)'], ['off', 'turned off']] }], reads: [['lamp', 'crane light'], ['screen', 'display']],
          calc(s) { const r = { read: { lamp: '-', screen: '-' }, hl: [0] }; if (!s.pin || !s.disp) return r;
            if (s.pin === 'p3' && s.disp === 'on') return Object.assign(r, { read: { lamp: 'flickers', screen: 'garbled' }, msg: 'P3 is a display pin. The light and the screen fight. Pick a free pin.' });
            if (s.disp === 'off') return Object.assign(r, { read: { lamp: 'steady', screen: 'dark' }, msg: 'Works, but now the bot cannot show arrows. Skipper wants the arrows. Use a free pin instead.' });
            return Object.assign(r, { read: { lamp: 'steady', screen: 'arrows show' }, hl: [0], done: true, msg: 'P8 is free: steady light and the display still shows arrows.' }); },
          win: { pin: 'p8', disp: 'on' }, traps: [[{ pin: 'p3', disp: 'on' }, 'fight'], [{ pin: 'p8', disp: 'off' }, 'cannot show arrows']] }),
        code: ['pins.digitalWritePin(DigitalPin.P8, 1)   // P8 is free', '// display pins: P3 P4 P6 P7 P10'],
        saboteur: { level: 'green', incident: 'Mrs Patel says the crane light flickers whenever the display scrolls.', should: 'Steady light.', now: 'Flicker.',
          steps: { look: ['Read the screw terminal labels.', 'The light is on P4.'], measure: ['Stop the display. Does the flicker stop?', 'Yes.'], print: ['Check the pin list.', 'P4 is a display pin.'], change: ['Move the light to P8.', 'Steady.'] },
          options: ['The LED is faulty', 'The light was on P4, a display pin', 'The batteries are low'], answer: 1, how: '<b>Case closed.</b> Some pins have two jobs. Check the pin map.' },
        lock: { type: 'fill', title: 'Code lock 1: free pin', task: 'Fill the gaps.', lines: ['pins.digitalWritePin(DigitalPin.___, 1)', '// avoid display pins like P___'], slots: [{ options: ['P8', 'P3', 'P4'], answer: 'P8' }, { options: ['3', '8', '16'], answer: '3' }], why: 'Use free P8; avoid display pins like P3.', hint: 'Which pin did not fight the display?' },
        log: 'CHAPTER 1: FREE PINS\nDisplay pins: P3 P4 P6 P7 P10.\nFree for parts: P0 P1 P2 P8 P12 P16.\nSaboteur case: light on a display pin.\nMy pins: ____',
        remix: 'Draw a pin map for your bot: every part and its pin.' },
      { id: 'c2', title: 'Power for the crane servo', level: 'amber', badge: 'Power planner', badgeColour: C.o, comic: 'power',
        story: [['zoe', 'The crane servo plugs into P1. Red is power, brown is GND, orange is signal.'], ['patel', 'And where does its power come from?']],
        predict: { q: 'You power the servo from the micro:bit 3V pin. What happens when it moves?', options: ['Smooth lift', 'The micro:bit can reset as the voltage dips', 'Nothing'], answer: 1, explain: 'A moving servo gulps current. The micro:bit supply dips and it resets.' },
        sim: L.choice({ title: 'Wire the servo power', task: 'Choose the servo power and whether the GNDs are joined.', groups: [{ key: 'pwr', label: 'servo red wire to', options: [['3v', 'micro:bit 3V'], ['pack', '4 x AA pack +']] }, { key: 'gnd', label: 'GNDs', options: [['apart', 'pack GND not joined'], ['joined', 'pack GND joined to micro:bit GND']] }], reads: [['servo', 'servo'], ['mb', 'micro:bit']],
          calc(s) { const r = { read: { servo: '-', mb: '-' }, hl: [0] }; if (!s.pwr || !s.gnd) return r;
            if (s.pwr === '3v') return Object.assign(r, { read: { servo: 'weak, jerky', mb: 'resets when it moves' }, msg: 'From 3V the servo starves and the micro:bit browns out and resets. Give it its own pack.' });
            if (s.gnd === 'apart') return Object.assign(r, { read: { servo: 'twitches at random', mb: 'fine' }, msg: 'The servo has power but no shared GND, so the signal makes no sense. Join the GNDs.' });
            return Object.assign(r, { read: { servo: 'smooth', mb: 'steady' }, hl: [0], done: true, msg: 'Own 4 x AA pack for the servo, GNDs joined, signal on P1. Smooth lifts, no resets.' }); },
          win: { pwr: 'pack', gnd: 'joined' }, traps: [[{ pwr: '3v', gnd: 'joined' }, 'browns out'], [{ pwr: 'pack', gnd: 'apart' }, 'Join the GNDs']] }),
        code: ['pins.servoWritePin(AnalogPin.P1, 90)', '// servo: orange -> P1 | red -> pack + | brown -> pack GND -> micro:bit GND'],
        saboteur: { level: 'amber', incident: 'Mrs Patel says the crane jerks randomly, even when the code holds it still.', should: 'Hold still.', now: 'Random twitches.',
          steps: { look: ['Trace the brown servo wire.', 'It goes to the pack only.'], measure: ['Check for a wire between pack GND and micro:bit GND.', 'There is none.'], print: ['Show the angle on the display.', 'A steady 90.'], change: ['Add a wire joining the two GNDs.', 'Holds still.'] },
          options: ['The servo is broken', 'No shared GND between the pack and the micro:bit', 'Wrong angle'], answer: 1, how: '<b>Case closed.</b> Separate power, shared GND.' },
        lock: { type: 'fill', title: 'Code lock 2: power plan', task: 'Fill the gaps.', lines: ['// servo red -> ___', '// pack GND -> micro:bit ___'], slots: [{ options: ['pack +', 'micro:bit 3V', 'P1'], answer: 'pack +' }, { options: ['GND', '3V', 'P0'], answer: 'GND' }], why: 'Own power, shared GND.', hint: 'Only the GNDs are joined.' },
        log: 'CHAPTER 2: SERVO POWER\nServo red to its own pack. Signal to P1.\nJoin pack GND to micro:bit GND.\nSaboteur case: GNDs not joined.\nMy pack: ____',
        remix: 'Measure the pack voltage with a multimeter before and after a lesson.' },
      { id: 'c3', title: 'Crane angles', level: 'amber', badge: 'Angle setter', badgeColour: C.g,
        story: [['wiremu', 'Lift the crate: arm down, pause, arm up.'], ['tane', 'Angles from 0 to 180. And the servo needs time to get there.']],
        predict: { q: 'You send 0 then 180 with no pause. What does the arm do?', options: ['Goes down then up', 'Hardly moves: the second order arrives before the first finishes', 'Spins round'], answer: 1, explain: 'A servo needs time to reach an angle. Add a pause.' },
        sim: L.choice({ title: 'Program the lift', task: 'Choose the down angle and the pause between moves.', groups: [{ key: 'down', label: 'arm down angle', options: [['200', '200'], ['20', '20']] }, { key: 'wait', label: 'pause after each move', options: [['0', '0 ms'], ['600', '600 ms']] }], reads: [['arm', 'arm']],
          calc(s) { const r = { read: { arm: '-' }, hl: [0] }; if (!s.down || !s.wait) return r;
            if (s.down === '200') return Object.assign(r, { read: { arm: 'stops at 180, buzzing' }, msg: 'Servos only go from 0 to 180. At the end stop it strains and buzzes. Use an angle in range.' });
            if (s.wait === '0') return Object.assign(r, { read: { arm: 'barely moves' }, msg: 'With no pause, the up order arrives before the arm reaches down. Wait about 600 ms.' });
            return Object.assign(r, { read: { arm: 'down, pause, up: crate lifted' }, hl: [0, 1, 2, 3], done: true, msg: 'Down to 20, wait 600 ms, up to 160, wait. A smooth lift for the visitors.' }); },
          win: { down: '20', wait: '600' }, traps: [[{ down: '200', wait: '600' }, 'only go from 0 to 180'], [{ down: '20', wait: '0' }, 'Wait about 600']] }),
        code: ['pins.servoWritePin(AnalogPin.P1, 20)', 'basic.pause(600)', 'pins.servoWritePin(AnalogPin.P1, 160)', 'basic.pause(600)'],
        saboteur: { level: 'amber', incident: 'Mrs Patel says the crane arm only goes halfway down.', should: 'Down to 20.', now: 'Stops at about 90.',
          steps: { look: ['Watch the arm.', 'It hits the soft crate stack and stops. Kia tūpato: a blocked servo strains and gets hot, so unplug it or clear the path within a few seconds.'], measure: ['Move the stack.', 'It reaches 20.'], print: ['Show the angle sent.', '20, correct.'], change: ['Move the stack or change the down angle.', 'Full lift.'] },
          options: ['The code sends 90', 'Something was blocking the arm', 'The servo is too weak'], answer: 1, how: '<b>Case closed.</b> Check the real world: is anything in the way?' },
        lock: { type: 'fill', title: 'Code lock 3: lift', task: 'Fill the gaps.', lines: ['pins.servoWritePin(AnalogPin.P1, ___)', 'basic.pause(___)'], slots: [{ options: ['20', '200', '-20'], answer: '20' }, { options: ['600', '0', '6'], answer: '600' }], why: 'An angle in range, then time to get there.', hint: 'Servo angles go from 0 to 180.' },
        log: 'CHAPTER 3: CRANE ANGLES\nServo angles 0 to 180.\nPause after each move so it gets there.\nSaboteur case: something in the way.\nMy down and up angles: ____',
        remix: 'Use button A for down and B for up, so a visitor can drive the crane.' },
      { id: 'c4', title: 'Wheels need a driver', level: 'red', badge: 'Motor master', badgeColour: C.r,
        story: [['zoe', 'The rover has two DC motors. Can we clip them to P0 and P1?'], ['patel', 'Never. A motor on a pin can damage the micro:bit. Use a motor driver board.']],
        predict: { q: 'Why does a motor need a driver?', options: ['It looks nicer', 'A pin gives only a tiny current; the driver switches the big battery current', 'Motors need Python'], answer: 1, explain: 'The pin sends a small signal; the driver switches the motor pack power.' },
        sim: L.choice({ title: 'Drive one wheel', task: 'Choose how the motor is powered and what the driver inputs are for forward.', groups: [{ key: 'how', label: 'motor wired', options: [['pin', 'straight to P0 and GND (never do this)'], ['drv', 'to a motor driver with its own 4 x AA pack']] }, { key: 'dir', label: 'IN1, IN2 for forward', options: [['11', '1, 1'], ['10', '1, 0']] }], reads: [['wheel', 'wheel'], ['mb', 'micro:bit']],
          calc(s) { const r = { read: { wheel: '-', mb: '-' }, hl: [0] }; if (!s.how || !s.dir) return r;
            if (s.how === 'pin') return Object.assign(r, { read: { wheel: 'barely moves', mb: 'pin overloaded' }, msg: 'Never do this: a pin cannot supply a motor, and the micro:bit can be damaged. Use a driver.' });
            if (s.dir === '11') return Object.assign(r, { read: { wheel: 'stopped (brake)', mb: 'fine' }, msg: 'Both inputs 1 is brake on most drivers. Forward is 1, 0.' });
            return Object.assign(r, { read: { wheel: 'forward', mb: 'fine' }, hl: [0, 1], done: true, msg: 'Driver with its own pack, IN1 = 1 and IN2 = 0: the wheel turns forward. Swap them for reverse.' }); },
          win: { how: 'drv', dir: '10' }, traps: [[{ how: 'pin', dir: '10' }, 'Never do this'], [{ how: 'drv', dir: '11' }, 'brake']] }),
        code: ['pins.digitalWritePin(DigitalPin.P12, 1)   // IN1', 'pins.digitalWritePin(DigitalPin.P13, 0)   // IN2: forward', '// reverse: IN1 = 0, IN2 = 1 | brake: 1, 1 | coast: 0, 0'],
        saboteur: { level: 'red', incident: 'Mrs Patel says the rover\'s wheels do nothing, though the code runs.', should: 'Wheels turn.', now: 'Still.',
          steps: { look: ['Look at the driver board.', 'The motor pack switch is off.'], measure: ['Check the pack voltage.', '0 V while switched off; 5.8 V on.'], print: ['Show IN1 and IN2 on the display.', '1 and 0: correct.'], change: ['Switch the motor pack on.', 'Wheels turn.'] },
          options: ['Wrong code', 'The motor pack was switched off', 'The motors are reversed'], answer: 1, how: '<b>Case closed.</b> Two power sources means two switches to check.' },
        lock: { type: 'fill', title: 'Code lock 4: forward', task: 'Fill the gaps.', lines: ['pins.digitalWritePin(DigitalPin.P12, ___)   // IN1', 'pins.digitalWritePin(DigitalPin.P13, ___)   // IN2'], slots: [{ options: ['1', '0', '3'], answer: '1' }, { options: ['0', '1', '3'], answer: '0' }], why: 'Forward is 1, 0.', hint: 'Both 1 is brake.' },
        log: 'CHAPTER 4: MOTOR DRIVER\nNever a motor on a pin. Use a driver with its own pack.\nForward 1,0. Reverse 0,1. Brake 1,1.\nSaboteur case: motor pack switched off.\nMy driver pins: ____',
        remix: 'Use analogWritePin on the driver\'s speed input for half speed.' },
      { id: 'c5', title: 'Steering', level: 'red', badge: 'Navigator', badgeColour: C.y,
        story: [['tane', 'Two wheels, no steering wheel. How does it turn left?'], ['zoe', 'Slow the left wheel and keep the right wheel going.']],
        predict: { q: 'Left wheel stopped, right wheel forward. Which way does the rover turn?', options: ['Left', 'Right', 'Straight'], answer: 0, explain: 'The right side pushes forward around the stopped left wheel: it turns left.' },
        sim: L.choice({ title: 'Turn left around the buoy', task: 'Choose the left and right wheel speeds for a gentle left turn.', groups: [{ key: 'l', label: 'left wheel', options: [['100', '100%'], ['40', '40%']] }, { key: 'r', label: 'right wheel', options: [['40', '40%'], ['100', '100%']] }], reads: [['path', 'path']],
          calc(s) { const r = { read: { path: '-' }, hl: [0] }; if (!s.l || !s.r) return r; const l = Number(s.l), rr = Number(s.r);
            const read = { path: l === rr ? 'straight' : (l < rr ? 'turns left' : 'turns right') }, svg = bot(l, rr, 'rover from above');
            if (l === rr) return Object.assign(r, { read, svg, msg: 'Equal speeds: straight into the buoy. Make one side slower.' });
            if (l > rr) return Object.assign(r, { read, svg, msg: 'Left faster than right turns RIGHT, away from the buoy path. Slow the left wheel.' });
            return Object.assign(r, { read, svg, hl: [0, 1], done: true, msg: 'Left 40%, right 100%: a gentle left turn around the buoy.' }); },
          win: { l: '40', r: '100' }, traps: [[{ l: '100', r: '100' }, 'Equal speeds'], [{ l: '100', r: '40' }, 'turns RIGHT']] }),
        code: ['pins.analogWritePin(AnalogPin.P0, 409)    // left: 40% of 1023', 'pins.analogWritePin(AnalogPin.P1, 1023)   // right: 100%'],
        saboteur: { level: 'red', incident: 'Mrs Patel says the rover turns right when the code says left.', should: 'Turn left.', now: 'Turns right.',
          steps: { look: ['Look at the motor wires.', 'The left motor leads go to the right driver channel.'], measure: ['Run left only.', 'The right wheel spins.'], print: ['Show which channel each line drives.', 'Code is correct.'], change: ['Swap the motor plugs between channels.', 'Turns left.'] },
          options: ['The code is backwards', 'The left and right motors were plugged into the wrong channels', 'The floor slopes'], answer: 1, how: '<b>Case closed.</b> Test each wheel alone and label the wires.' },
        lock: { type: 'fill', title: 'Code lock 5: gentle left', task: 'Fill the gaps.', lines: ['pins.analogWritePin(AnalogPin.P0, ___)   // left 40%', 'pins.analogWritePin(AnalogPin.P1, ___)   // right 100%'], slots: [{ options: ['409', '1023', '0'], answer: '409' }, { options: ['1023', '409', '0'], answer: '1023' }], why: '40% of 1023 is about 409; full is 1023.', hint: 'analogWritePin goes from 0 to 1023.' },
        log: 'CHAPTER 5: STEERING\nSlower left wheel = turn left.\nanalogWritePin 0 to 1023 sets speed.\nSaboteur case: motors in swapped channels.\nMy turn speeds: ____',
        remix: 'Make the rover drive a square: forward, turn, forward, turn.' },
      { id: 'c6', title: 'Rescue run (boss)', level: 'red', badge: 'Rescue engineer', badgeColour: C.b,
        story: [['wiremu', 'Drive to the penguin, then stop before the sea wall. Every time, in front of the children.'], ['patel', 'A bumper switch on P2 with a pull-up. Bump means stop.']],
        predict: { q: 'The bumper joins P2 to GND when pressed, with a pull-up. What does P2 read when it bumps?', options: ['1', '0', '1023'], answer: 1, explain: 'With a pull-up, pressed = 0.' },
        sim: L.choice({ title: 'Make the run safe', task: 'Choose what happens on a bump and the motor batteries.', groups: [{ key: 'bump', label: 'when P2 reads 0', options: [['beep', 'beep and keep driving'], ['stop', 'both motors brake, then reverse a little']] }, { key: 'bat', label: 'motor pack', options: [['old', 'last week\'s batteries'], ['new', 'fresh AA batteries']] }], reads: [['run', 'rescue run']],
          calc(s) { const r = { read: { run: '-' }, hl: [] }; if (!s.bump || !s.bat) return r;
            if (s.bump === 'beep') return Object.assign(r, { read: { run: 'crashes into the sea wall' }, msg: 'A beep does not stop motors. On a bump, brake both wheels.' });
            if (s.bat === 'old') return Object.assign(r, { read: { run: 'too slow, stops short of the penguin' }, msg: 'Tired batteries: the rover crawls and the servo sags. Fresh batteries for the show.' });
            return Object.assign(r, { read: { run: 'reaches the penguin, stops at the wall' }, done: true, msg: 'Fresh batteries and a bumper that brakes and backs off. Ten safe runs in a row. Ka pai, rescue team!' }); },
          win: { bump: 'stop', bat: 'new' }, traps: [[{ bump: 'beep', bat: 'new' }, 'brake both'], [{ bump: 'stop', bat: 'old' }, 'Fresh batteries']] }),
        code: ['pins.setPull(DigitalPin.P2, PinPullMode.PullUp)', 'if (pins.digitalReadPin(DigitalPin.P2) == 0) { brakeBoth(); reverseShort() }', '// checklist: free pins | servo own pack | shared GND | driver for motors | fresh batteries'],
        saboteur: { level: 'red', incident: 'Mrs Patel says the micro:bit resets every time the rover starts.', should: 'Smooth start.', now: 'Resets.',
          steps: { look: ['Trace the motor driver power.', 'It is joined to the micro:bit 3V pin, not its own pack.'], measure: ['Measure 3V while starting.', 'It dips to 1.9 V.'], print: ['Show a counter that survives resets.', 'It starts from 0 each time.'], change: ['Power the driver from its own pack, GNDs joined.', 'No resets.'] },
          options: ['The code restarts it', 'The motors were drawing power from the micro:bit supply, so it browned out', 'The bumper is pressed'], answer: 1, how: '<b>Case closed.</b> Muscles get their own pack; the brain keeps its own.' },
        lock: { type: 'order', title: 'Code lock 6: safe rescue run', task: 'Put the steps in order.', lines: ['Switch the motor pack off', 'Check: driver on its own pack, GNDs joined, bumper on P2', 'Fit fresh batteries', 'Switch on and do a slow test run', 'Run for the visitors'], shuffle: [4, 2, 0, 3, 1], why: 'Off, check, batteries, test, then show.', hint: 'Start with the power off.' },
        log: 'CHAPTER 6: RESCUE RUN\nBumper with pull-up: bump = 0 = brake.\nMotors and servo on their own pack. Fresh batteries.\nSaboteur case: motors on the micro:bit supply.\nRuns without a reset: ____',
        remix: 'Add a light sensor so the rover stops in the dark "cave" until a torch shines.' },
    ],
  };
})();
