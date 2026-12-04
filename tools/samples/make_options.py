"""Builds six makeover option screens for the Studio (sample only, not linked from the app).
  python3 tools/samples/make_options.py   ->  site/v3/samples/option-1..6-*.html and site/v3/samples/index.html
Each option is a different story world for the whole Studio. All show the same things so they can be compared:
the term picker with teacher-locked terms, today's mission, the engineering design process track, the cast and badges.
(c) 2026 Parminder Singh. All rights reserved."""
import pathlib

OUT = pathlib.Path(__file__).resolve().parents[2] / 'site' / 'v3' / 'samples'
OUT.mkdir(parents=True, exist_ok=True)

TERMS = [  # year, term, title, one line, unlocked by the teacher, chapters done
    (9, 1, 'Kōwhai Street after dark', 'Light the street with no board at all', True, 2),
    (9, 2, 'Pixel Arcade', 'Build the school fair arcade', False, 0),
    (9, 3, 'Rimu Ridge Fun Park', 'Make the rides move, safely', False, 0),
    (9, 4, 'Harbour Night Market', 'Put it all together for expo night', False, 0),
    (10, 1, 'Te Whare Atamai', 'A smart, caring whare for Nana', False, 0),
    (10, 2, 'The whare that cares', 'Display, time, safe switch, dashboard', False, 0),
    (10, 3, 'Kaitiaki Rangers', 'Devices that protect birds and coast', False, 0),
    (10, 4, 'Rangers: your own design', 'Your client, your device, your expo', False, 0),
]
FOLDERS = {(9, 1): 'y9t1-kowhai-street/', (9, 2): 'y9t2-pixel-arcade/', (9, 3): 'y9t3-rimu-ridge/', (9, 4): 'y9t4-harbour-night-market/', (10, 1): 'y10t1-te-whare-atamai/', (10, 2): 'y10t2-whare-that-cares/'}
EDP = [('Brief', 'Who is it for?'), ('Rangahau', 'Research'), ('Ideas', 'Many, then pick'), ('Hoahoa', 'Plan and draw'),
       ('Build', 'Make a prototype'), ('Whakamātau', 'Test it'), ('Improve', 'Change one thing'), ('Share', 'Show the client')]
NOW = 5  # the class is on Whakamātau (test)
LOCK = 'Locked: your teacher opens this term'
FOOT = '© 2026 Parminder Singh. All rights reserved.'


def ribbon(n, name):
    return ('<div class="ribbon" role="note"><span>Makeover OPTION ' + str(n) + ' of 6: <b>' + name + '</b></span>'
            '<a href="index.html">All six options</a></div>')


def page(n, slug, name, css, body):
    html = ('<!DOCTYPE html>\n<html lang="en-NZ"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex"><title>Option ' + str(n) + ': ' + name + ' | Studio makeover</title><style>'
            '*{box-sizing:border-box}body{margin:0}img{max-width:100%}'
            '.ribbon{display:flex;justify-content:space-between;gap:10px;padding:8px 14px;font:700 13px/1.3 system-ui,sans-serif;background:#111;color:#fff}.ribbon a{color:#ffd166}'
            '.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}'
            ':focus-visible{outline:4px solid #ffbe0b;outline-offset:3px}'
            '@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}'
            + css + '</style></head><body>' + ribbon(n, name) + body + '</body></html>\n')
    (OUT / ('option-' + str(n) + '-' + slug + '.html')).write_text(html, encoding='utf-8')


def term_btn(t, cls, inner_open, inner_locked):
    y, n, title, line, open_, done = t
    if open_:
        return '<a class="' + cls + ' open" href="../../learn/' + FOLDERS[(y, n)] + 'index.html">' + inner_open(t) + '</a>'
    return '<button type="button" class="' + cls + ' locked" aria-disabled="true">' + inner_locked(t) + '<span class="sr"> ' + LOCK + '</span></button>'


# ---------------------------------------------------------------- 1. Spark Islands
islands = [(90, 150), (210, 90), (330, 160), (450, 95), (560, 210), (680, 140), (800, 215), (900, 120)]
svg = '<svg viewBox="0 0 1000 300" role="img" aria-label="A sea chart with eight islands, one for each term. Year 9 Term 1 is open; the rest are in fog until your teacher opens them.">'
svg += '<rect width="1000" height="300" fill="#0b4f6c"/>' + ''.join('<path d="M0 ' + str(40 + i * 50) + ' Q250 ' + str(25 + i * 50) + ' 500 ' + str(40 + i * 50) + ' T1000 ' + str(40 + i * 50) + '" stroke="#1f6f8b" stroke-width="2" fill="none"/>' for i in range(6))
svg += '<path d="M' + ' L'.join(str(x) + ' ' + str(y) for x, y in islands) + '" stroke="#f6e7c1" stroke-width="4" stroke-dasharray="10 10" fill="none"/>'
for i, ((x, y), t) in enumerate(zip(islands, TERMS)):
    o = t[4]
    svg += ('<g><ellipse cx="' + str(x) + '" cy="' + str(y + 18) + '" rx="54" ry="22" fill="' + ('#2a9d8f' if o else '#5b7f8a') + '"/><ellipse cx="' + str(x) + '" cy="' + str(y) + '" rx="44" ry="30" fill="' + ('#f6e7c1' if o else '#9fb3ba') + '" stroke="#082f40" stroke-width="4"/>'
            + ('<path d="M' + str(x - 10) + ' ' + str(y) + ' L' + str(x) + ' ' + str(y - 28) + ' L' + str(x + 10) + ' ' + str(y) + 'Z" fill="#ff7a59"/>' if o else '<ellipse cx="' + str(x) + '" cy="' + str(y - 4) + '" rx="60" ry="26" fill="#e8eef0" opacity=".75"/>')
            + '<text x="' + str(x) + '" y="' + str(y + 62) + '" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">Y' + str(t[0]) + ' T' + str(t[1]) + '</text></g>')
svg += '<circle cx="90" cy="105" r="14" fill="#ffd166" stroke="#082f40" stroke-width="3"><title>You are here</title></circle></svg>'
page(1, 'spark-islands', 'Spark Islands', '''
body{background:#f6e7c1;color:#082f40;font:17px/1.5 system-ui,sans-serif}.w{max-width:1100px;margin:0 auto;padding:18px}
h1{font:900 clamp(28px,4.5vw,46px)/1.05 system-ui;margin:8px 0}h2{font:900 24px/1.1 system-ui;margin:26px 0 10px}
.hero{display:grid;grid-template-columns:1.3fr 1fr;gap:18px;align-items:end}.capt{display:flex;gap:12px;align-items:flex-end;background:#fff;border:4px solid #082f40;border-radius:22px;padding:12px}
.capt img{width:110px}.say{font-weight:700}.chart{border:5px solid #082f40;border-radius:24px;overflow:hidden;margin-top:14px}
.isles{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:14px}
.isle{display:block;text-align:left;font:inherit;color:inherit;text-decoration:none;background:#fff;border:4px solid #082f40;border-radius:18px;padding:12px 14px;min-height:96px}
.isle.open{background:#2a9d8f;color:#fff;box-shadow:6px 6px 0 #082f40}.isle.locked{background:#dfe7ea;color:#3a525b;cursor:not-allowed}.isle b{display:block;font-size:18px}
.route{display:flex;gap:0;overflow-x:auto;padding:6px 0}.stop{min-width:112px;text-align:center;font-size:13px;font-weight:700;position:relative;padding-top:40px}
.stop::before{content:"";position:absolute;top:10px;left:50%;width:26px;height:26px;margin-left:-13px;border-radius:50%;background:#fff;border:4px solid #082f40}
.stop.done::before{background:#2a9d8f}.stop.now::before{background:#ff7a59;box-shadow:0 0 0 6px #ffd166}.stop::after{content:"";position:absolute;top:21px;left:0;right:0;height:4px;background:#082f40;z-index:-1}
.foot{margin:28px 0 8px;text-align:center;font-size:13px}''',
     '<div class="w"><div class="hero"><div><p><b>Function Machines Studio</b> · a sea of eight islands</p><h1>Every term is an island. Your teacher opens the next one.</h1>'
     '<p>Sail with Captain Tino from island to island. On each one you meet a client, build their device and test it until it works.</p></div>'
     '<div class="capt"><img src="../cast/tino.webp" alt=""><p class="say">Captain Tino: "Kōwhai Street is open. The street lights fail at dusk. Ready to sail?"</p></div></div>'
     '<div class="chart">' + svg + '</div><h2>Your islands</h2><div class="isles">'
     + ''.join(term_btn(t, 'isle', lambda t: '<span>Year ' + str(t[0]) + ' · Term ' + str(t[1]) + ' · open</span><b>' + t[2] + '</b>' + t[3] + ' · ' + str(t[5]) + ' of 6 done',
                        lambda t: '<span>Year ' + str(t[0]) + ' · Term ' + str(t[1]) + ' · in the fog 🔒</span><b>' + t[2] + '</b>Your teacher opens this island.') for t in TERMS)
     + '</div><h2>The ferry route (how engineers work)</h2><div class="route">' + ''.join('<div class="stop' + (' done' if i < NOW else ' now' if i == NOW else '') + '">' + a + '<br><small>' + b + '</small></div>' for i, (a, b) in enumerate(EDP))
     + '</div><p class="foot">' + FOOT + '</p></div>')

# ---------------------------------------------------------------- 2. Night Shift Workshop
page(2, 'night-shift', 'Night Shift Workshop', '''
body{background:#1b1d26;color:#f4efe6;font:17px/1.5 system-ui,sans-serif;background-image:radial-gradient(circle at 20% 0,#3b3220 0,transparent 40%),radial-gradient(#2a2d3a 1.5px,transparent 1.6px);background-size:auto,22px 22px}
.w{max-width:1100px;margin:0 auto;padding:18px}h1{font:900 clamp(28px,4.5vw,46px)/1.05 system-ui;margin:8px 0;color:#ffd27a}h2{font:900 24px/1.1 system-ui;margin:26px 0 10px;color:#ffd27a}
.lamp{display:grid;grid-template-columns:auto 1fr;gap:16px;align-items:center;background:#262938;border:2px solid #ffd27a;border-radius:18px;padding:14px;box-shadow:0 0 60px rgba(255,210,122,.15)}.lamp img{width:120px}
.tickets{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px;margin-top:12px}
.tk{position:relative;display:block;text-align:left;font:inherit;text-decoration:none;color:#1b1d26;background:#fdf6e3;padding:18px 16px 14px;border-radius:4px;transform:rotate(-1deg);min-height:130px}
.tk:nth-child(even){transform:rotate(1.2deg)}.tk::before{content:"";position:absolute;top:-10px;left:40%;width:70px;height:22px;background:rgba(255,210,122,.8);transform:rotate(-3deg)}
.tk b{display:block;font:900 18px/1.2 ui-monospace,Consolas,monospace}.tk .no{font:700 12px ui-monospace,monospace;color:#7a5a12}.tk.locked{background:#9a978f;color:#2a2a2a;cursor:not-allowed}.tk.locked b::after{content:" 🔒"}
.board{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px}.step{background:#262938;border:2px solid #4b4f63;border-radius:10px;padding:10px;font-weight:700}
.step.done{border-color:#7bd389}.step.done::before{content:"✔ ";color:#7bd389}.step.now{border-color:#ffd27a;background:#3b3220}.step.now::before{content:"▶ ";color:#ffd27a}.step small{display:block;color:#c8c3b8;font-weight:500}
.foot{margin:28px 0 8px;text-align:center;font-size:13px;color:#c8c3b8}''',
     '<div class="w"><p><b>Function Machines Studio</b> · the night shift</p><h1>The workshop lights are on. Pick up your job ticket.</h1>'
     '<div class="lamp"><img src="../cast/watt.webp" alt=""><p><b>Watt, the night foreman:</b> "Job 9-1 is on the board: Kōwhai Street\'s lights fail at dusk. The client wants them fixed by Friday. Clock in."</p></div>'
     '<h2>Job board</h2><div class="tickets">'
     + ''.join(term_btn(t, 'tk', lambda t: '<span class="no">JOB ' + str(t[0]) + '-' + str(t[1]) + ' · OPEN · ' + str(t[5]) + '/6</span><b>' + t[2] + '</b>' + t[3],
                        lambda t: '<span class="no">JOB ' + str(t[0]) + '-' + str(t[1]) + ' · NOT RELEASED</span><b>' + t[2] + '</b>The teacher releases this job.') for t in TERMS)
     + '</div><h2>Today\'s job sheet: the engineer\'s method</h2><div class="board">' + ''.join('<div class="step' + (' done' if i < NOW else ' now' if i == NOW else '') + '">' + a + '<small>' + b + '</small></div>' for i, (a, b) in enumerate(EDP))
     + '</div><p class="foot">' + FOOT + '</p></div>')

# ---------------------------------------------------------------- 3. Spark Comics
page(3, 'spark-comics', 'Spark Comics', '''
body{background:#fff8d6;color:#111;font:17px/1.5 system-ui,sans-serif;background-image:radial-gradient(#f3d34a 1.4px,transparent 1.5px);background-size:12px 12px}
.w{max-width:1100px;margin:0 auto;padding:18px}h1{font:900 clamp(30px,5vw,54px)/1 Impact,"Arial Black",system-ui;text-transform:uppercase;margin:8px 0;letter-spacing:.01em}
h2{display:inline-block;font:900 22px/1 "Arial Black",system-ui;text-transform:uppercase;background:#e63946;color:#fff;padding:8px 14px;transform:rotate(-1.5deg);border:4px solid #111;margin:26px 0 12px}
.splash{display:grid;grid-template-columns:1.2fr 1fr;gap:0;border:6px solid #111;background:#fff}.splash>div{padding:16px;border-right:6px solid #111}.splash>div:last-child{border:0;background:#3a86ff;position:relative;min-height:240px}
.splash img{position:absolute;bottom:0;right:20px;width:170px}.pow{position:absolute;top:14px;left:14px;right:120px;background:#fff;border:4px solid #111;border-radius:20px;padding:10px;font-weight:800}
.issues{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}.iss{display:block;text-align:left;font:inherit;color:#111;text-decoration:none;border:5px solid #111;background:#fff;padding:0;box-shadow:6px 6px 0 #111}
.iss .cv{display:flex;align-items:flex-end;height:110px;padding:10px;background:#ffbe0b;font:900 28px/1 Impact,"Arial Black",sans-serif}.iss:nth-child(3n+2) .cv{background:#ff5d8f}.iss:nth-child(3n) .cv{background:#2ec4b6}
.iss .tx{display:block;padding:10px;border-top:5px solid #111}.iss b{display:block;text-transform:uppercase}.iss.locked{filter:grayscale(1);opacity:.7;cursor:not-allowed}
.strip{display:grid;grid-template-columns:repeat(8,1fr);border:5px solid #111;background:#111;gap:5px}.pn{background:#fff;padding:10px 8px;min-height:110px;font-weight:800;font-size:14px}
.pn.now{background:#ffbe0b}.pn.done{background:#d8f3dc}.pn small{display:block;font-weight:500}
@media(max-width:800px){.strip{grid-template-columns:repeat(4,1fr)}.splash{grid-template-columns:1fr}}
.foot{margin:28px 0 8px;text-align:center;font-size:13px}''',
     '<div class="w"><div class="splash"><div><p><b>FUNCTION MACHINES STUDIO PRESENTS</b></p><h1>Issue #1: The street that went dark!</h1><p>Every term is a new comic issue. You are the hero engineer. The Saboteur strikes in every chapter.</p></div>'
     '<div><p class="pow">Ira: "KA-ZAP! Kōwhai Street\'s lamps died at dusk. Only YOU can fix them!"</p><img src="../cast/zip.webp" alt=""></div></div>'
     '<h2>Your comic collection</h2><div class="issues">'
     + ''.join(term_btn(t, 'iss', lambda t: '<span class="cv">#' + str(TERMS.index(t) + 1) + '</span><span class="tx"><b>' + t[2] + '</b>Year ' + str(t[0]) + ' Term ' + str(t[1]) + ' · ' + str(t[5]) + ' of 6 pages read</span>',
                        lambda t: '<span class="cv">#' + str(TERMS.index(t) + 1) + ' 🔒</span><span class="tx"><b>' + t[2] + '</b>Next issue: out when your teacher releases it.</span>') for t in TERMS)
     + '</div><h2>How heroes build things</h2><div class="strip" role="list">' + ''.join('<div role="listitem" class="pn' + (' done' if i < NOW else ' now' if i == NOW else '') + '">' + str(i + 1) + '. ' + a + '<small>' + b + '</small></div>' for i, (a, b) in enumerate(EDP))
     + '</div><p class="foot">' + FOOT + '</p></div>')

# ---------------------------------------------------------------- 4. Whetū Station Mission Control
page(4, 'whetu-station', 'Whetū Station Mission Control', '''
body{background:#10002b;color:#e0e7ff;font:17px/1.5 system-ui,sans-serif;background-image:radial-gradient(#fff 1px,transparent 1.2px),radial-gradient(#9d4edd 1px,transparent 1.2px);background-size:90px 90px,140px 140px;background-position:0 0,40px 60px}
.w{max-width:1100px;margin:0 auto;padding:18px}h1{font:800 clamp(26px,4vw,42px)/1.1 ui-monospace,Consolas,monospace;margin:8px 0;color:#ffd60a}h2{font:800 18px/1 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;color:#4cc9f0;margin:28px 0 12px}
.console{display:grid;grid-template-columns:auto 1fr auto;gap:16px;align-items:center;border:2px solid #4cc9f0;border-radius:16px;padding:14px;background:rgba(36,0,70,.8)}.console img{width:110px}
.lamp{width:14px;height:14px;border-radius:50%;background:#7bd389;box-shadow:0 0 12px #7bd389;display:inline-block}
.patches{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}.pt{display:flex;gap:12px;align-items:center;text-align:left;font:inherit;color:inherit;text-decoration:none;background:rgba(60,9,108,.6);border:2px solid #7b2cbf;border-radius:16px;padding:12px}
.pt .bd{flex:none;width:68px;height:68px;border-radius:50%;display:grid;place-items:center;font:900 15px ui-monospace,monospace;border:4px solid #ffd60a;background:#240046}.pt.open{border-color:#ffd60a}.pt.locked{opacity:.6;cursor:not-allowed}.pt.locked .bd{border-color:#5a5a7a;color:#9a9ab8}
.pt b{display:block;color:#fff}.cd{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}.c{text-align:center;padding:10px 4px;border:2px solid #3c096c;border-radius:10px;font:700 13px ui-monospace,monospace}
.c .t{display:block;font-size:20px;color:#4cc9f0}.c.done{border-color:#7bd389}.c.now{border-color:#ffd60a;background:#3c096c;box-shadow:0 0 18px rgba(255,214,10,.35)}
@media(max-width:800px){.cd{grid-template-columns:repeat(4,1fr)}.console{grid-template-columns:1fr}}
.foot{margin:28px 0 8px;text-align:center;font-size:13px;color:#b8b8d8}''',
     '<div class="w"><p><b>FUNCTION MACHINES STUDIO</b> · WHETŪ STATION, AOTEAROA</p><h1>&gt; Flight crew, report to the console.</h1>'
     '<div class="console"><img src="../cast/ohm.webp" alt=""><p><b>Ohm, flight controller:</b> "Mission 9-1 is cleared for launch. Kōwhai Street goes dark at dusk. Test your fix before the countdown hits zero."</p><span><span class="lamp" aria-hidden="true"></span> GO</span></div>'
     '<h2>Mission patches</h2><div class="patches">'
     + ''.join(term_btn(t, 'pt', lambda t: '<span class="bd">' + str(t[0]) + '-' + str(t[1]) + '</span><span><b>' + t[2] + '</b>Cleared · ' + str(t[5]) + ' of 6 stages</span>',
                        lambda t: '<span class="bd">' + str(t[0]) + '-' + str(t[1]) + '</span><span><b>' + t[2] + '</b>Awaiting clearance from the Flight Director (your teacher).</span>') for t in TERMS)
     + '</div><h2>Launch sequence (engineering design process)</h2><div class="cd">' + ''.join('<div class="c' + (' done' if i < NOW else ' now' if i == NOW else '') + '"><span class="t">T-' + str(7 - i) + '</span>' + a + '</div>' for i, (a, b) in enumerate(EDP))
     + '</div><p class="foot">' + FOOT + '</p></div>')

# ---------------------------------------------------------------- 5. Kaitiaki Field Journal
page(5, 'field-journal', 'Field Journal', '''
body{background:#e9e1cf;color:#2b2a26;font:17px/1.55 Georgia,"Times New Roman",serif}
.book{max-width:1060px;margin:18px auto;background:#fbf6e9;border-radius:6px;box-shadow:0 10px 30px rgba(0,0,0,.18);display:grid;grid-template-columns:1fr 80px;background-image:repeating-linear-gradient(#fbf6e9 0 31px,#d9e4ee 31px 32px)}
.pg{padding:28px 34px}.tabs{display:flex;flex-direction:column;gap:6px;padding-top:30px}.tab{background:#2d6a4f;color:#fff;border-radius:0 10px 10px 0;padding:8px 6px;font:700 12px/1.1 system-ui;text-align:center}.tab.lk{background:#a8a293}
h1{font:italic 700 clamp(28px,4vw,42px)/1.1 "Segoe Print","Comic Sans MS",cursive;margin:6px 0 10px;color:#1b4332}h2{font:700 22px/1.2 "Segoe Print","Comic Sans MS",cursive;color:#1b4332;margin:26px 0 10px}
.photo{float:right;width:190px;margin:0 0 10px 16px;background:#fff;padding:8px 8px 22px;box-shadow:0 4px 10px rgba(0,0,0,.2);transform:rotate(3deg);text-align:center;font:13px "Segoe Print",cursive}
.chs{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;clear:both}.ch{display:block;text-align:left;font:inherit;color:inherit;text-decoration:none;border:2px dashed #2d6a4f;border-radius:12px;padding:12px;background:rgba(255,255,255,.7)}
.ch.open{border-style:solid;background:#d8f3dc}.ch.locked{color:#7a756a;border-color:#b8b1a0;cursor:not-allowed}.ch b{display:block;font-family:"Segoe Print","Comic Sans MS",cursive}
.trail{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.ft{padding:6px 12px;border:2px solid #2d6a4f;border-radius:20px;font:700 14px system-ui;background:#fff}.ft.done{background:#95d5b2}.ft.now{background:#fb8500;color:#fff;border-color:#fb8500}
.arrow{color:#2d6a4f}.stk{display:inline-grid;place-items:center;width:64px;height:64px;border-radius:50%;background:#ffd166;border:3px dashed #fb8500;font:700 11px system-ui;text-align:center;margin:4px;transform:rotate(-8deg)}
.foot{font:13px system-ui;margin-top:26px}''',
     '<div class="book"><div class="pg"><p style="font:700 13px system-ui"><b>FUNCTION MACHINES STUDIO</b> · my field journal</p>'
     '<figure class="photo"><img src="../cast/sunny.webp" alt="">Sunny, my field partner</figure>'
     '<h1>Field notes, Year 9, Term 1</h1><p>This journal is where I plan, sketch, measure and test. Each term is a new chapter. My teacher unlocks the next one when the class is ready.</p>'
     '<p><i>Today:</i> Kōwhai Street\'s lamps fail at dusk. I predicted the LDR reading would drop. Time to measure it.</p>'
     '<h2>Chapters</h2><div class="chs">'
     + ''.join(term_btn(t, 'ch', lambda t: '<b>Ch. ' + str(TERMS.index(t) + 1) + ': ' + t[2] + '</b>' + t[3] + '. ' + str(t[5]) + ' of 6 entries done.',
                        lambda t: '<b>Ch. ' + str(TERMS.index(t) + 1) + ': ' + t[2] + ' 🔒</b>Pages stuck together until my teacher opens them.') for t in TERMS)
     + '</div><h2>My design trail</h2><div class="trail">' + '<span class="arrow" aria-hidden="true">→</span>'.join('<span class="ft' + (' done' if i < NOW else ' now' if i == NOW else '') + '">' + a + '</span>' for i, (a, b) in enumerate(EDP))
     + '</div><h2>Stickers</h2><span class="stk">Loop closer</span><span class="stk">Light keeper</span><p class="foot">' + FOOT + '</p></div>'
     '<div class="tabs" aria-hidden="true">' + ''.join('<span class="tab' + ('' if t[4] else ' lk') + '">Y' + str(t[0]) + ' T' + str(t[1]) + '</span>' for t in TERMS) + '</div></div>')

# ---------------------------------------------------------------- 6. Level Select Arcade
page(6, 'level-select', 'Level Select', '''
body{background:#0b0b14;color:#e8e8ff;font:16px/1.5 ui-monospace,Consolas,"Courier New",monospace}.w{max-width:1100px;margin:0 auto;padding:18px}
h1{font:900 clamp(26px,4.5vw,46px)/1.1 ui-monospace,monospace;color:#39ff14;text-shadow:3px 3px 0 #ff006e;margin:10px 0;text-transform:uppercase}h2{color:#ffbe0b;text-transform:uppercase;letter-spacing:.1em;margin:28px 0 12px;font-size:18px}
.hud{display:flex;flex-wrap:wrap;gap:14px;align-items:center;border:3px solid #3a86ff;padding:10px 14px;background:#121230}.xp{flex:1;min-width:200px;height:18px;border:3px solid #e8e8ff;background:#000}.xp span{display:block;height:100%;width:42%;background:repeating-linear-gradient(90deg,#39ff14 0 10px,#2bc40f 10px 12px)}
.worlds{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.wd{display:block;text-align:left;font:inherit;color:inherit;text-decoration:none;border:4px solid #3a86ff;background:#16163a;padding:12px;min-height:150px;box-shadow:6px 6px 0 #ff006e}
.wd .n{display:block;font-size:28px;font-weight:900;color:#ffbe0b}.wd.open{border-color:#39ff14;animation:pulse 1.6s infinite}.wd.locked{border-color:#444;box-shadow:6px 6px 0 #222;color:#777;cursor:not-allowed}
@keyframes pulse{50%{box-shadow:6px 6px 0 #ff006e,0 0 24px #39ff14}}
.pw{display:grid;grid-template-columns:repeat(8,1fr);gap:4px}.pu{padding:8px 4px;text-align:center;font-size:12px;border:3px solid #333;background:#111}.pu.done{border-color:#39ff14;color:#39ff14}.pu.now{border-color:#ffbe0b;color:#000;background:#ffbe0b}
.cast{display:flex;gap:10px;align-items:flex-end}.cast img{width:90px;image-rendering:auto}
@media(max-width:800px){.worlds{grid-template-columns:repeat(2,1fr)}.pw{grid-template-columns:repeat(4,1fr)}}
.foot{margin:28px 0 8px;text-align:center;font-size:12px;color:#9a9ab8}''',
     '<div class="w"><p>FUNCTION MACHINES STUDIO · PLAYER 1</p><h1>Press start, engineer</h1>'
     '<div class="hud"><span>LV 3</span><span class="xp" role="img" aria-label="Experience 42 percent to level 4"><span></span></span><span>★ 2 badges</span><span>Saboteur cases cracked: 2</span></div>'
     '<h2>Select a world</h2><div class="worlds">'
     + ''.join(term_btn(t, 'wd', lambda t: '<span class="n">W' + str(TERMS.index(t) + 1) + '</span><b>' + t[2] + '</b><br>' + str(t[5]) + '/6 levels ★★☆',
                        lambda t: '<span class="n">W' + str(TERMS.index(t) + 1) + ' 🔒</span><b>' + t[2] + '</b><br>Teacher key needed') for t in TERMS)
     + '</div><h2>Power-ups: the design process</h2><div class="pw">' + ''.join('<div class="pu' + (' done' if i < NOW else ' now' if i == NOW else '') + '">' + a + '</div>' for i, (a, b) in enumerate(EDP))
     + '</div><h2>Your team</h2><div class="cast"><img src="../cast/blinky.webp" alt=""><img src="../cast/buzz.webp" alt=""><img src="../cast/rezzy.webp" alt=""><p>Blinky, Buzz and Rezzy: "World 1 boss: Ravi\'s dairy alarm. Beat it to earn the Street engineer badge."</p></div><p class="foot">' + FOOT + '</p></div>')

# ---------------------------------------------------------------- index
OPTS = [(1, 'spark-islands', 'Spark Islands', 'A sea chart of 8 islands, one per term. Captain Tino ferries you; locked islands sit in fog. Engineering design process = ferry route.'),
        (2, 'night-shift', 'Night Shift Workshop', 'A cosy maker workshop at night. Terms are job tickets pinned to a board; Watt is the foreman. Design process = job sheet.'),
        (3, 'spark-comics', 'Spark Comics', 'Every term is a comic issue (#1 to #8) with the Saboteur as villain. Design process = an 8-panel strip.'),
        (4, 'whetu-station', 'Whetū Station', 'A NZ space station mission control. Terms are mission patches; the teacher is Flight Director. Design process = launch countdown.'),
        (5, 'field-journal', 'Field Journal', 'A calm, paper field notebook with taped photos and stickers. Terms are chapters with side tabs. Design process = a hand-drawn trail.'),
        (6, 'level-select', 'Level Select', 'A retro game: worlds W1 to W8, XP bar, boss levels, teacher key to unlock. Design process = power-ups.')]
cards = ''.join('<a class="o" href="option-' + str(n) + '-' + s + '.html"><img src="shots/option-' + str(n) + '.png" alt="" loading="lazy"><b>Option ' + str(n) + ': ' + name + '</b><span>' + d + '</span></a>' for n, s, name, d in OPTS)
(OUT / 'index.html').write_text('<!DOCTYPE html>\n<html lang="en-NZ"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Studio makeover: six options</title>'
    '<style>body{margin:0;background:#fff7e8;color:#14213d;font:17px/1.5 system-ui,sans-serif}.w{max-width:1100px;margin:0 auto;padding:20px}h1{font:900 34px/1.1 system-ui}'
    '.g{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px}.o{display:flex;flex-direction:column;gap:6px;text-decoration:none;color:inherit;background:#fff;border:4px solid #14213d;border-radius:18px;padding:12px;box-shadow:6px 6px 0 #14213d}'
    '.o img{border:2px solid #14213d;border-radius:10px;aspect-ratio:16/10;object-fit:cover;object-position:top;width:100%}.o b{font-size:19px}.o:focus-visible{outline:4px solid #0e7c86;outline-offset:3px}</style></head><body><div class="w">'
    '<h1>Studio makeover: six story worlds</h1><p>Each option dresses the whole Studio in one story. All six show the same things so you can compare: terms your teacher has unlocked (only Year 9 Term 1 here), today\'s job, the engineering design process, and the cast. '
    'The first sample (<a href="makeover-home.html">story outlines</a>) is still here too. Pick one, or mix parts.</p><div class="g">' + cards + '</div><p style="font-size:13px">' + FOOT + '</p></div></body></html>\n', encoding='utf-8')
print('built 6 options and index.html in', OUT)
