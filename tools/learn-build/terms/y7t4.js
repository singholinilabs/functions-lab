/*META{"kit":true,"folder":"y7t4-whanau-inventors/","title":"Whānau Inventors: Year 7 Term 4","description":"Year 7 BBC micro:bit own-design story lab: find a real need at home or school, plan inputs, processing and outputs, build a prototype with variables and if/else, test it with a test table, improve it from user feedback and show it at the Whānau Inventors Expo.","theme":{"bg":"#EEF3FB","panel":"#ffffff","ink":"#1B2A4A","muted":"#3b4c70","brand":"#3557A8","brandInk":"#ffffff","a1":"#3557A8","a2":"#E36F4C","a3":"#2E9C8A","line":"#d5dff0","bar":"#b9cbea","simBg":"#f6f9fe","link":"#1B2A4A","focus":"#E36F4C","bubble":"#ffffff"}}META*/
(function () {
  const L = window.LabKit, K = '#1B2A4A';
  const C = { b: '#3557A8', o: '#E36F4C', t: '#2E9C8A', y: '#E8B931', p: '#8A4FB0' };
  const people = {
    hemi: { name: 'Matua Hemi, expo judge (the client)', svg: L.face('#8d5524', '#ddd', C.b, 'H', K) },
    ana: { name: 'Ana, Year 7', svg: L.face('#c68642', '#111', C.o, 'A', K) },
    kai: { name: 'Kai, Year 7', svg: L.face('#a0663f', '#111', C.t, 'K', K) },
    nana: { name: 'Nana Rose, Ana\'s grandmother (a user)', svg: L.face('#f1c7a1', '#ccc', C.y, 'R', K) },
    ruru: { name: 'Ruru the owl', svg: L.mascot('#e3e9f6', C.b, 'R', K) },
  };
  const table = (rows) => L.box(rows.map((r, i) => '<rect x="20" y="' + (14 + i * 34) + '" width="520" height="30" rx="6" fill="' + (i === 0 ? '#dbe4f5' : (r[2] ? '#dff3ec' : '#fde4dc')) + '"/><text x="32" y="' + (34 + i * 34) + '" font-size="14" fill="' + K + '">' + L.esc(r[0]) + '</text><text x="300" y="' + (34 + i * 34) + '" font-size="14" fill="' + K + '">' + L.esc(r[1]) + '</text>').join(''), 'test table', 20 + rows.length * 34, K);
  window.TERM = {
    id: 'y7t4', short: 'Whānau Inventors', tag: 'Year 7 · Term 4 · BBC micro:bit · own design', title: 'Whānau Inventors',
    footer: '© 2026 Parminder Singh. All rights reserved.', people, saboteurReporter: 'kai', codeTitle: 'MakeCode (blocks shown as JavaScript)',
    hook: 'The Whānau Inventors Expo is at the end of the year. Every team brings one micro:bit invention that helps a real person at home or school. Matua Hemi judges it on one thing: <b>does it really help?</b> This term you run the whole design process yourself. And Kai keeps testing everyone\'s inventions until they break.',
    art: L.scene('#dbe6f8', '#7c95c9', 'An expo hall with invention stands, a micro:bit on a stand and an owl watching from a beam', K, '<rect x="50" y="160" width="120" height="70" rx="8" fill="' + C.o + '" stroke="' + K + '" stroke-width="4"/><rect x="230" y="160" width="120" height="70" rx="8" fill="' + C.t + '" stroke="' + K + '" stroke-width="4"/><rect x="95" y="135" width="30" height="24" rx="4" fill="#111"/><rect x="101" y="140" width="18" height="14" fill="#ff4d4d"/><text x="200" y="120" font-size="22" text-anchor="middle" fill="' + K + '">EXPO</text>'),
    brief: [['hemi', 'Kia ora. I have judged many shiny gadgets that help nobody. Show me who your invention helps and how you know.'], ['ana', 'My Nana Rose forgets to drink water on hot days. Could a micro:bit help?'], ['kai', 'I will try to break every prototype. Better I find the bugs than the judge.']],
    safety: 'micro:bit power only (USB or 2 x AAA). Keep electronics away from water, kettles and taps: a gadget for drinking water stays beside the glass, never in it. Kia tūpato with hot glue guns: teacher present, cool before touching.',
    extras: '<a href="cases.html">Printable Saboteur case files</a>. Teachers: fault keys and answers are on <a href="teacher.html">teacher.html</a>.',
    project: { title: 'Your own expo invention', who: 'hemi', client: 'a real person at home or school you interview', brief: 'Find one real problem, design and build a micro:bit invention for it, test it with your person and show it at the expo.', constraints: ['micro:bit and parts from this year', 'micro:bit power only', 'Your person tries it at least twice'], criteria: ['Your person says it helps', 'Your test table shows it works', 'You changed something because of feedback'], avoid: 'No water, mains power or heat near the electronics.' },
    comics: [L.comic('ipo', 1, 'Ira and the invention machine', 'This comic shows every invention as input, processing and output, the plan you make before coding.', [
      ['#fff4cc', 'INPUT', 'what does it sense?', 'Ira: "First the micro:bit notices something: a button, light, heat or movement."'],
      ['#e0f2f1', 'PROCESSING', 'what does it decide?', 'Then the code decides: if it is hot AND an hour has passed, then...'],
      ['#fde2e4', 'OUTPUT', 'what does it do?', 'Then it does something people notice: a picture, a sound, a light.'],
      ['#ede9fe', 'Plan on paper first', 'boxes and arrows', 'Draw the three boxes before you open MakeCode. It saves hours.'],
      ['#dbeafe', 'Variables remember', 'like a sticky note', 'A variable keeps a number, like minutes since the last drink.'],
      ['#f1f5f9', 'People are not machines', 'ask them', 'Where the map breaks: the plan does not tell you if a person likes it. Only testing with them does.'],
    ], { q: 'Nana\'s gadget checks the temperature. Is that an input, processing or output?', options: ['Input', 'Processing', 'Output'], answer: 0, panel: 1, yes: 'Yes. Sensing the temperature is an input.' }, K, C.b)],
    chapters: [
      { id: 'c1', title: 'Find a real need', level: 'green', badge: 'Need finder', badgeColour: C.o, comic: 'ipo',
        story: [['hemi', 'Start with a person, not a gadget.'], ['ana', 'I could just guess what Nana needs. Or I could ask her.']],
        predict: { q: 'Which gives the best invention idea?', options: ['Something cool you saw online', 'A problem a real person tells you about, in their words', 'Whatever is easiest to code'], answer: 1, explain: 'A real person and a real problem make an invention that helps.' },
        sim: L.choice({ title: 'Pick your starting point', task: 'Choose how you find the need and how you write it down.', groups: [{ key: 'how', label: 'find the need by', options: [['guess', 'guessing'], ['ask', 'interviewing Nana Rose']] }, { key: 'note', label: 'write it as', options: [['gadget', '"make a cool gadget"'], ['need', '"Nana needs a reminder to drink on hot days"']] }], reads: [['idea', 'your need statement']],
          calc(s) { const r = { read: { idea: '-' }, hl: [] }; if (!s.how || !s.note) return r;
            if (s.how === 'guess') return Object.assign(r, { read: { idea: 'a guess' }, msg: 'You guessed Nana wanted a clock. She already has three. Ask the person.' });
            if (s.note === 'gadget') return Object.assign(r, { read: { idea: 'a gadget, not a need' }, msg: '"Cool gadget" says nothing about who it helps. Write the person and the problem.' });
            return Object.assign(r, { read: { idea: 'Nana needs a drink reminder on hot days' }, done: true, msg: 'You asked Nana and wrote her need in plain words. Matua Hemi nods: this is a real need.' }); },
          win: { how: 'ask', note: 'need' }, traps: [[{ how: 'guess', note: 'need' }, 'Ask the person'], [{ how: 'ask', note: 'gadget' }, 'who it helps']] }),
        code: ['// need: Nana Rose forgets to drink water on hot days', '// who: Nana Rose, 78, reads big pictures easily, small words are hard'],
        saboteur: { level: 'green', incident: 'Kai read Ana\'s plan and said: "This solves a problem Nana does not have."', should: 'Plan for Nana\'s real need.', now: 'Plan for a clock.',
          steps: { look: ['Read the need statement.', 'It says "Nana needs a clock".'], measure: ['Check the interview notes.', 'Nana said she forgets to DRINK, not the time.'], print: ['Ask Nana again.', '"I have clocks, dear. I forget my water."'], change: ['Rewrite the need from her words.', 'Now it matches.'] },
          options: ['Nana changed her mind', 'The need was copied wrongly from the interview', 'Clocks are better'], answer: 1, how: '<b>Case closed.</b> Use the person\'s own words for the need.' },
        lock: { type: 'fill', title: 'Code lock 1: need statement', task: 'Fill the gaps.', lines: ['// who: ___', '// needs: a reminder to ___ on hot days'], slots: [{ options: ['Nana Rose', 'everyone', 'robots'], answer: 'Nana Rose' }, { options: ['drink', 'sleep', 'dance'], answer: 'drink' }], why: 'A real person and their real problem.', hint: 'Who did Ana interview?' },
        log: 'CHAPTER 1: FIND A REAL NEED\nStart with a person. Interview them. Write their need in their words.\nSaboteur case: the need was copied wrongly.\nMy person: ____  Their need: ____',
        remix: 'Interview a second person. Do they have the same need?' },
      { id: 'c2', title: 'Plan before you code', level: 'green', badge: 'Planner', badgeColour: C.t,
        story: [['kai', 'Let\'s just start coding!'], ['ana', 'First the three boxes: input, processing, output. Then MakeCode.']],
        predict: { q: 'Which is the OUTPUT for Nana\'s reminder?', options: ['The temperature sensor', 'A big cup picture and a gentle beep', 'Counting the minutes'], answer: 1, explain: 'The output is what Nana sees and hears.' },
        sim: L.choice({ title: 'Fill the plan', task: 'Choose the input and the output for Nana\'s reminder.', groups: [{ key: 'in', label: 'input', options: [['temp', 'temperature and a timer'], ['tilt', 'shaking the micro:bit']] }, { key: 'out', label: 'output', options: [['text', 'scrolling the words DRINK WATER'], ['cup', 'big cup picture and a gentle beep']] }], reads: [['plan', 'plan']],
          calc(s) { const r = { read: { plan: '-' }, hl: [] }; if (!s.in || !s.out) return r;
            if (s.in === 'tilt') return Object.assign(r, { read: { plan: 'Nana must remember to shake it' }, msg: 'If Nana has to remember to shake it, it does not remind her. Sense heat and time instead.' });
            if (s.out === 'text') return Object.assign(r, { read: { plan: 'small scrolling words' }, msg: 'Nana finds small scrolling words hard to read. She told you big pictures are easy.' });
            return Object.assign(r, { read: { plan: 'heat + timer -> cup picture + beep' }, done: true, msg: 'Input: heat and time. Processing: hot and an hour passed. Output: a big cup and a gentle beep. A plan Nana can use.' }); },
          win: { in: 'temp', out: 'cup' }, traps: [[{ in: 'tilt', out: 'cup' }, 'does not remind'], [{ in: 'temp', out: 'text' }, 'hard to read']] }),
        code: ['// INPUT: input.temperature(), minutes since last drink', '// PROCESSING: if hot AND 60 minutes passed', '// OUTPUT: show a cup picture, play a gentle sound'],
        saboteur: { level: 'green', incident: 'Kai showed the plan to Nana. She said: "I can\'t read that tiny writing."', should: 'Output Nana can read.', now: 'Scrolling words.',
          steps: { look: ['Read the OUTPUT box.', 'It says "scroll DRINK WATER".'], measure: ['Check the interview notes about Nana.', 'Big pictures easy, small words hard.'], print: ['Show Nana a cup picture.', '"Oh yes, that I can see."'], change: ['Change the output to a picture.', 'Nana is happy.'] },
          options: ['Nana needs glasses', 'The output did not match what Nana said she can read', 'The micro:bit screen is broken'], answer: 1, how: '<b>Case closed.</b> Plan the output for the real person.' },
        lock: { type: 'order', title: 'Code lock 2: the three boxes', task: 'Put the plan in order.', lines: ['INPUT: read the temperature and the timer', 'PROCESSING: if hot and 60 minutes passed', 'OUTPUT: cup picture and gentle beep'], shuffle: [2, 0, 1], why: 'Sense, decide, then act.', hint: 'What happens first: noticing, deciding or doing?' },
        log: 'CHAPTER 2: PLAN FIRST\nINPUT -> PROCESSING -> OUTPUT.\nPlan the output for the real person.\nSaboteur case: output Nana could not read.\nMy three boxes: ____',
        remix: 'Draw your plan as a flowchart with a diamond for the decision.' },
      { id: 'c3', title: 'First prototype', level: 'amber', badge: 'Prototype builder', badgeColour: C.y,
        story: [['ana', 'Now the code. A variable counts minutes since Nana last drank.'], ['kai', 'And button A means "I just drank", so it resets.']],
        predict: { q: 'Nana presses A after drinking. What should happen to minutes?', options: ['Go up by one', 'Go back to 0', 'Stay the same'], answer: 1, explain: 'A drink resets the count to 0.' },
        sim: L.choice({ title: 'Code the reminder', task: 'Choose what button A does and how the decision is joined.', groups: [{ key: 'a', label: 'button A sets minutes to', options: [['0', '0'], ['plus', 'minutes + 1']] }, { key: 'join', label: 'remind if', options: [['or', 'hot OR 60 minutes passed'], ['and', 'hot AND 60 minutes passed']] }], reads: [['day', 'cool morning, 2 hours'], ['hot', 'hot afternoon, after a drink']],
          calc(s) { const r = { read: { day: '-', hot: '-' }, hl: [0] }; if (!s.a || !s.join) return r;
            if (s.a === 'plus') return Object.assign(r, { read: { day: 'beeps', hot: 'beeps right after a drink' }, msg: 'Pressing A adds a minute instead of resetting. Nana drinks and it still nags her. Set minutes to 0.' });
            if (s.join === 'or') return Object.assign(r, { read: { day: 'beeps on a cool day', hot: 'beeps right after a drink' }, msg: 'OR beeps when it is merely hot, even right after a drink. Nana turns it off. Use AND.' });
            return Object.assign(r, { read: { day: 'quiet', hot: 'quiet until an hour passes' }, hl: [0, 1, 2], done: true, msg: 'A resets to 0, and it reminds only when it is hot AND an hour has passed. Gentle and useful.' }); },
          win: { a: '0', join: 'and' }, traps: [[{ a: 'plus', join: 'and' }, 'Set minutes to 0'], [{ a: '0', join: 'or' }, 'Use AND']] }),
        code: ['input.onButtonPressed(Button.A, function () { minutes = 0 })', 'loops.everyInterval(60000, function () { minutes += 1 })', 'if (input.temperature() > 25 && minutes >= 60) { basic.showLeds(cup) }'],
        saboteur: { level: 'amber', incident: 'Kai pressed A after a drink, but the cup picture stayed on.', should: 'Picture clears after a drink.', now: 'Picture stays.',
          steps: { look: ['Read the button A code.', 'It sets minutes to 0.'], measure: ['Show minutes on the display.', 'It is 0 after A.'], print: ['Read what clears the picture.', 'Nothing clears the screen.'], change: ['Add basic.clearScreen() when A is pressed.', 'The cup goes away.'] },
          options: ['minutes did not reset', 'Nothing in the code cleared the screen', 'Button A is broken'], answer: 1, how: '<b>Case closed.</b> The screen keeps the last picture until you clear it.' },
        lock: { type: 'fill', title: 'Code lock 3: reminder logic', task: 'Fill the gaps.', lines: ['input.onButtonPressed(Button.A, function () { minutes = ___ })', 'if (hot ___ minutes >= 60) { show cup }'], slots: [{ options: ['0', '60', '1'], answer: '0' }, { options: ['&&', '||', '=='], answer: '&&' }], why: 'A drink resets to 0; both must be true.', hint: '&& means AND.' },
        log: 'CHAPTER 3: FIRST PROTOTYPE\nVariable minutes. A resets to 0.\nRemind if hot AND 60 minutes passed.\nSaboteur case: nothing cleared the screen.\nMy variable: ____',
        remix: 'Show a tick for two seconds when Nana presses A.' },
      { id: 'c4', title: 'Test table', level: 'amber', badge: 'Tester', badgeColour: C.p,
        story: [['hemi', 'How do you KNOW it works? Show me a test table.'], ['kai', 'Each row: what we did, what should happen, what did happen.']],
        predict: { q: 'Which test is most useful?', options: ['Try it once on a cool day', 'Plan tests for hot, cool, after a drink and after an hour', 'Ask a friend if it looks nice'], answer: 1, explain: 'Test each situation, including the tricky ones.' },
        sim: L.choice({ title: 'Plan and run tests', task: 'Choose how many cases you test and how you test a full hour.', groups: [{ key: 'cases', label: 'cases', options: [['one', 'one easy case'], ['four', 'four cases: hot, cool, after drink, after an hour']] }, { key: 'time', label: 'to test one hour', options: [['wait', 'wait a real hour each time'], ['fast', 'set the timer to 1 minute while testing']] }], reads: [['done', 'tests done in one lesson']],
          calc(s) { const r = { read: { done: '-' }, hl: [] }; if (!s.cases || !s.time) return r;
            if (s.cases === 'one') return Object.assign(r, { read: { done: '1 of 4 situations' }, svg: table([['test', 'result', 1], ['cool morning', 'quiet (pass)', 1]]), msg: 'One easy test missed the bug after a drink. Test every situation.' });
            if (s.time === 'wait') return Object.assign(r, { read: { done: '1 test' }, msg: 'A real hour per test means one test per lesson. Shorten the timer while testing, then set it back.' });
            return Object.assign(r, { read: { done: '4 of 4' }, svg: table([['test', 'result', 1], ['hot, 1 "hour"', 'cup + beep (pass)', 1], ['cool, 1 "hour"', 'quiet (pass)', 1], ['hot, just drank', 'quiet (pass)', 1], ['press A', 'cup clears (pass)', 1]]), done: true, msg: 'Four cases, fast timer for testing. Every row passes. Remember to set the timer back to 60 minutes!' }); },
          win: { cases: 'four', time: 'fast' }, traps: [[{ cases: 'one', time: 'fast' }, 'every situation'], [{ cases: 'four', time: 'wait' }, 'Shorten the timer']] }),
        code: ['// TEST MODE: loops.everyInterval(1000, ...) so 60 "minutes" = 60 seconds', '// REAL MODE: loops.everyInterval(60000, ...)'],
        saboteur: { level: 'amber', incident: 'Nana says the reminder beeps every minute at home.', should: 'Every hour.', now: 'Every minute.',
          steps: { look: ['Read the timer line.', 'everyInterval(1000).'], measure: ['Time it with a phone.', 'The cup shows after 60 seconds.'], print: ['Check the test notes.', 'Test mode was never switched back.'], change: ['Set it back to 60000.', 'One hour again.'] },
          options: ['Nana drinks too little', 'The timer was left in test mode', 'The thermometer is wrong'], answer: 1, how: '<b>Case closed.</b> After testing, switch back to real mode and test once more.' },
        lock: { type: 'fill', title: 'Code lock 4: real mode', task: 'Fill the gaps.', lines: ['loops.everyInterval(___, function () { minutes += 1 })   // real mode', '// 60000 ms = ___ minute'], slots: [{ options: ['60000', '1000', '60'], answer: '60000' }, { options: ['1', '60', '1000'], answer: '1' }], why: '60 000 milliseconds is one minute.', hint: '1000 ms is one second.' },
        log: 'CHAPTER 4: TEST TABLE\nTest every situation. Fast timer for testing.\nSwitch back to real mode after.\nSaboteur case: left in test mode.\nMy test table rows: ____',
        remix: 'Add a row for the battery running low. What should happen?' },
      { id: 'c5', title: 'Improve from feedback', level: 'red', badge: 'Improver', badgeColour: C.o,
        story: [['nana', 'I like it, dear. But the beep makes me jump, and it fell off the bench.'], ['ana', 'Two pieces of feedback. Which do we fix, and how?']],
        predict: { q: 'Nana says the beep is too loud. What is the best change?', options: ['Ignore it: it works', 'A softer sound, then test again with Nana', 'Remove the reminder'], answer: 1, explain: 'Change one thing, then check with the person.' },
        sim: L.choice({ title: 'Make version 2', task: 'Choose the sound and the case for version 2.', groups: [{ key: 'snd', label: 'sound', options: [['loud', 'keep the loud beep'], ['soft', 'soft giggle sound, volume 80']] }, { key: 'case', label: 'case', options: [['none', 'no case'], ['box', 'card box with a heavy base, screen and button A showing']] }], reads: [['nana', 'Nana says']],
          calc(s) { const r = { read: { nana: '-' }, hl: [0] }; if (!s.snd || !s.case) return r;
            if (s.snd === 'loud') return Object.assign(r, { read: { nana: '"It still makes me jump."' }, msg: 'You did not act on Nana\'s feedback. Change the sound.' });
            if (s.case === 'none') return Object.assign(r, { read: { nana: '"Nicer. But it fell again."' }, msg: 'A bare micro:bit slides off the bench. Make a stable case.' });
            return Object.assign(r, { read: { nana: '"Perfect. I drank four glasses today."' }, hl: [0, 1], done: true, msg: 'Softer sound and a steady case, with the screen and button A still easy to reach. Nana uses it every day.' }); },
          win: { snd: 'soft', case: 'box' }, traps: [[{ snd: 'loud', case: 'box' }, 'feedback'], [{ snd: 'soft', case: 'none' }, 'stable case']] }),
        code: ['music.setVolume(80)', 'music.play(music.builtinPlayableSoundEffect(soundExpression.giggle), music.PlaybackMode.InBackground)'],
        saboteur: { level: 'red', incident: 'In the new case, Nana can\'t press A to say she drank.', should: 'A easy to press.', now: 'A hidden.',
          steps: { look: ['Look at the case.', 'The card covers button A.'], measure: ['Try pressing through the card.', 'Too stiff for Nana\'s fingers.'], print: ['Test with Nana.', '"Where is the button?"'], change: ['Cut a big hole over A and label it "I drank".', 'Easy.'] },
          options: ['Button A broke', 'The new case covered the button Nana needs', 'Nana pressed B'], answer: 1, how: '<b>Case closed.</b> Every improvement needs a new test with the person.' },
        lock: { type: 'fill', title: 'Code lock 5: gentler sound', task: 'Fill the gaps.', lines: ['music.setVolume(___)   // softer than 255', 'music.play(giggle, music.PlaybackMode.___)'], slots: [{ options: ['80', '255', '1000'], answer: '80' }, { options: ['InBackground', 'LoopingInBackground', 'UntilDone'], answer: 'InBackground' }], why: 'Lower volume, played once in the background.', hint: 'The loudest volume is 255.' },
        log: 'CHAPTER 5: IMPROVE\nListen to feedback. Change one thing. Test again with the person.\nSaboteur case: the case hid the button.\nFeedback I got: ____  What I changed: ____',
        remix: 'Ask a second user to try version 2. Write down what they say.' },
      { id: 'c6', title: 'Expo day (boss)', level: 'red', badge: 'Inventor', badgeColour: C.b,
        story: [['hemi', 'Two minutes per team. Who does it help, how do you know, what did you change?'], ['kai', 'And it has to work on the expo table, not just in class.']],
        predict: { q: 'What convinces Matua Hemi most?', options: ['A long list of code blocks', 'Nana\'s words, the test table and version 2', 'The brightest lights'], answer: 1, explain: 'Evidence that it helps a real person.' },
        sim: L.choice({ title: 'Prepare for the expo', task: 'Choose what you show and how you power it.', groups: [{ key: 'show', label: 'your 2 minutes', options: [['code', 'read out the code'], ['story', 'Nana\'s need, test table, version 2, live demo']] }, { key: 'pow', label: 'power', options: [['old', 'the batteries from testing week'], ['new', 'fresh batteries, spare pack in the bag']] }], reads: [['judge', 'Matua Hemi says']],
          calc(s) { const r = { read: { judge: '-' }, hl: [] }; if (!s.show || !s.pow) return r;
            if (s.pow === 'old') return Object.assign(r, { read: { judge: '"It is not working?"' }, msg: 'The old batteries die halfway through the demo. Fresh batteries and a spare.' });
            if (s.show === 'code') return Object.assign(r, { read: { judge: '"Who does it help?"' }, msg: 'Reading code does not show it helps anyone. Tell Nana\'s story with evidence.' });
            return Object.assign(r, { read: { judge: '"This one truly helps. Ka rawe!"' }, done: true, msg: 'A real need, a test table, an improvement from feedback and a working demo. That is an inventor.' }); },
          win: { show: 'story', pow: 'new' }, traps: [[{ show: 'story', pow: 'old' }, 'Fresh batteries'], [{ show: 'code', pow: 'new' }, 'evidence']] }),
        code: ['// expo checklist: need in the user\'s words | three-box plan | test table', '// version 2 from feedback | real mode timer | fresh batteries + spare'],
        saboteur: { level: 'red', incident: 'At the expo, the cup picture showed straight away, and the hall was not hot.', should: 'Quiet until hot and an hour.', now: 'Cup at once.',
          steps: { look: ['Read the timer line.', 'Real mode, 60000. Fine.'], measure: ['Show the temperature.', '27 °C: the micro:bit is under the stand lights.'], print: ['Show minutes.', '64: it ran in the bag all morning.'], change: ['Move it out of the lamp and press A at the start.', 'Quiet, as planned.'] },
          options: ['The code broke overnight', 'Warm stand lights and a long-running timer made the conditions true', 'Wrong batteries'], answer: 1, how: '<b>Case closed.</b> Your gadget senses the real place. Check the conditions where it runs.' },
        lock: { type: 'order', title: 'Code lock 6: expo pitch', task: 'Put your pitch in order.', lines: ['Who it helps and their need, in their words', 'How it works: input, processing, output', 'Our test table', 'What we changed from feedback', 'Live demo'], shuffle: [4, 2, 0, 3, 1], why: 'Person first, then how, evidence, improvement and demo.', hint: 'Start with the person.' },
        log: 'CHAPTER 6: EXPO DAY\nPerson, plan, evidence, improvement, demo.\nFresh batteries and a spare.\nSaboteur case: warm lights changed the input.\nWhat the judge said: ____',
        remix: 'Write a one-page user guide for your invention, in your user\'s words.' },
    ],
  };
})();
