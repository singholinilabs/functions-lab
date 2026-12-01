#!/usr/bin/env python3
"""Breadboard circuit diagrams (SVG) for the Teaching Hub, in the style of the
Lesson 3 circuit guide. Run: python3 gen.py OUTDIR  -> one .svg per lesson + diagrams.json"""
import json, sys, os, html

P = 24                       # hole pitch
AX, AW = 16, 200             # Arduino block
BX = 300                     # breadboard left edge
ROWS_TOP = 'jihgf'
ROWS_BOT = 'edcba'
SIG = ['#2e8b2e', '#2a6fb8', '#e07b00', '#8a4fbf', '#12999b', '#d1478f', '#8b5a2b']
RED, BLK = '#c0392b', '#1d1d1d'
INK = '#14283a'
FONT = "font-family='Arial,Helvetica,sans-serif'"


class D:
    def __init__(s, ncols, top=30, right=0, title='', first=1):
        s.n, s.BY, s.right, s.title = ncols, top, right, title
        s.c0 = first         # number of the first column shown (the session projects use the guide's own hole numbers)
        s.bw = 46 + (ncols - 1) * P + 34
        s.lay = {k: [] for k in ('strip', 'part', 'wire', 'dot', 'over', 'label')}
        s.sigs = []          # (pin, col, row, colour)
        s.sig_off = 46; s.below = 0
        s.power = set()
        s.desc = []

    # ---------- geometry
    def x(s, c): return BX + 46 + (c - s.c0) * P
    def y(s, r):
        B = s.BY
        if r == 't-': return B + 22
        if r == 't+': return B + 44
        if r == 'b-': return B + 356
        if r == 'b+': return B + 378
        if r in ROWS_TOP: return B + 84 + ROWS_TOP.index(r) * P
        return B + 228 + ROWS_BOT.index(r) * P
    def h(s, c, r): return (s.x(c), s.y(r))
    @property
    def bottom(s): return s.BY + 402

    # ---------- primitives
    def add(s, layer, t): s.lay[layer].append(t)
    def dot(s, p, r=4.6): s.add('dot', f"<circle cx='{p[0]:.1f}' cy='{p[1]:.1f}' r='{r}' fill='#151515'/>")
    def path(s, d, col, w=4.6, layer='wire'):
        s.add(layer, f"<path d='{d}' fill='none' stroke='#fbf8f1' stroke-width='{w+3.4}' stroke-linecap='round' stroke-linejoin='round'/>"
                     f"<path d='{d}' fill='none' stroke='{col}' stroke-width='{w}' stroke-linecap='round' stroke-linejoin='round'/>")
    def text(s, x, y, t, size=15, anchor='middle', weight=700, fill=INK, layer='label', halo=True, rot=None):
        tr = f" transform='rotate({rot} {x:.1f} {y:.1f})'" if rot is not None else ''
        hl = " stroke='#fbf8f1' stroke-width='4.5' paint-order='stroke' stroke-linejoin='round'" if halo else ''
        s.add(layer, f"<text x='{x:.1f}' y='{y:.1f}' font-size='{size}' font-weight='{weight}' text-anchor='{anchor}' fill='{fill}'{hl}{tr} {FONT}>{html.escape(t)}</text>")
    def strip(s, c, half, col):
        r0, r1 = ('j', 'f') if half == 't' else ('e', 'a')
        s.add('strip', f"<rect x='{s.x(c)-9}' y='{s.y(r0)-10}' width='18' height='{s.y(r1)-s.y(r0)+20}' rx='6' fill='{col}' opacity='.30'/>")

    # ---------- wires
    def jumper(s, a, b, col, note=None):
        """straight jumper between two holes: a,b = (col,row)"""
        p, q = s.h(*a), s.h(*b)
        s.path(f"M{p[0]},{p[1]} L{q[0]},{q[1]}", col)
        s.dot(p); s.dot(q)
    def curve(s, p, q, col, bend=(0, -60), w=4.6, dots=(True, True), layer='wire'):
        mx, my = (p[0] + q[0]) / 2 + bend[0], (p[1] + q[1]) / 2 + bend[1]
        s.path(f"M{p[0]:.1f},{p[1]:.1f} Q{mx:.1f},{my:.1f} {q[0]:.1f},{q[1]:.1f}", col, w, layer)
        if dots[0]: s.dot(p)
        if dots[1]: s.dot(q)
    def pin(s, name, c, r, half_strip=True):
        """signal wire from an Arduino pin to hole (c,r)"""
        s.sigs.append((name, c, r))
    def pwr(s, *names): s.power.update(names)

    # ---------- parts
    def resistor(s, a, b, label, bands=('#c0392b', '#c0392b', '#6b3f1d'), lab=(0, 0), big=False):
        p, q = (s.h(*a) if isinstance(a[1], str) else a), (s.h(*b) if isinstance(b[1], str) else b)
        import math
        dx, dy = q[0] - p[0], q[1] - p[1]; L = math.hypot(dx, dy); ang = math.degrees(math.atan2(dy, dx))
        cx, cy = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        bl = min(40, L - 14); bh = 12
        g = [f"<line x1='{p[0]}' y1='{p[1]}' x2='{q[0]}' y2='{q[1]}' stroke='#8d8d8d' stroke-width='2.6'/>",
             f"<g transform='translate({cx:.1f} {cy:.1f}) rotate({ang:.1f})'>",
             f"<rect x='{-bl/2:.1f}' y='{-bh/2}' width='{bl:.1f}' height='{bh}' rx='5' fill='#f0c98b' stroke='#9a6a2c' stroke-width='1.2'/>"]
        for i, bc in enumerate(bands):
            g.append(f"<rect x='{-bl/2+6+i*7:.1f}' y='{-bh/2}' width='3.6' height='{bh}' fill='{bc}'/>")
        g.append(f"<rect x='{bl/2-7:.1f}' y='{-bh/2}' width='3' height='{bh}' fill='#c9a227'/></g>")
        s.add('part', ''.join(g)); s.dot(p); s.dot(q)
        s.text(cx + lab[0], cy + lab[1], label, 14)
    def led(s, ca, ck, colour, label, row='e', fill=None, lab=(0, 0)):
        pa, pk = s.h(ca, row), s.h(ck, row)
        cx = (pa[0] + pk[0]) / 2; cy = pa[1] - 52
        fill = fill or colour
        s.add('part', f"<line x1='{pa[0]}' y1='{pa[1]}' x2='{cx-7}' y2='{cy+14}' stroke='#8d8d8d' stroke-width='2.6'/>"
                      f"<line x1='{pk[0]}' y1='{pk[1]}' x2='{cx+7}' y2='{cy+14}' stroke='#8d8d8d' stroke-width='2.6'/>"
                      f"<path d='M{cx-15},{cy+16} L{cx-15},{cy-6} A15,15 0 0 1 {cx+15},{cy-6} L{cx+15},{cy+16} Z' fill='{fill}' stroke='#3a3a3a' stroke-width='1.4'/>"
                      f"<path d='M{cx-9},{cy-4} A9,9 0 0 1 {cx-2},{cy-13}' fill='none' stroke='#fff' stroke-width='2.4' opacity='.75' stroke-linecap='round'/>")
        s.dot(pa); s.dot(pk)
        s.text(pa[0] - 13, pa[1] - 12, '+', 17, fill='#8a1f14')
        s.text(cx + lab[0], cy - 28 + lab[1], label, 14)
        s.strip(ca, 'b' if row in ROWS_BOT else 't', '#7fbf4f'); s.strip(ck, 'b' if row in ROWS_BOT else 't', '#9a9a9a')
    def rgb(s, c, label='RGB LED'):
        names = ['R', 'GND', 'G', 'B']; cols = ['#d94a3a', '#555', '#3c9d3c', '#3a6fd9']
        cx = (s.x(c) + s.x(c + 3)) / 2; cy = s.y('e') - 54
        g = ''
        for i in range(4):
            p = s.h(c + i, 'e')
            g += f"<line x1='{p[0]}' y1='{p[1]}' x2='{cx-12+i*8}' y2='{cy+14}' stroke='#8d8d8d' stroke-width='2.6'/>"
            s.dot(p); s.strip(c + i, 'b', cols[i])
            s.text(p[0], p[1] - 13, names[i], 11, fill=cols[i])
        g += (f"<path d='M{cx-19},{cy+16} L{cx-19},{cy-8} A19,19 0 0 1 {cx+19},{cy-8} L{cx+19},{cy+16} Z' fill='#f4f4ee' stroke='#3a3a3a' stroke-width='1.4'/>"
              f"<circle cx='{cx-7}' cy='{cy-4}' r='5' fill='#d94a3a' opacity='.8'/><circle cx='{cx+7}' cy='{cy-4}' r='5' fill='#3a6fd9' opacity='.8'/><circle cx='{cx}' cy='{cy+6}' r='5' fill='#3c9d3c' opacity='.8'/>")
        s.add('part', g)
        s.text(cx, cy - 34, label, 14)
    def button(s, c1, c2, label='Button'):
        x1, x2 = s.x(c1), s.x(c2); yt, yb = s.y('f'), s.y('e')
        s.add('part', f"<rect x='{x1-8}' y='{yt-6}' width='{x2-x1+16}' height='{yb-yt+12}' rx='5' fill='#2b2b2b' stroke='#111' stroke-width='1.2'/>"
                      f"<circle cx='{(x1+x2)/2}' cy='{(yt+yb)/2}' r='13' fill='#5a5a5a' stroke='#8c8c8c' stroke-width='2'/>")
        for c in (c1, c2):
            for r in 'fe':
                p = s.h(c, r); s.add('part', f"<rect x='{p[0]-3}' y='{p[1]-3}' width='6' height='6' fill='#cfcfcf'/>")
        s.strip(c1, 'b', '#7fbf4f'); s.strip(c2, 'b', '#e08a7a')
        s.text((x1 + x2) / 2, yt - 16, label, 14)
    def pot(s, c, label='Pot'):
        xm = s.x(c + 1); ye = s.y('e'); g = ''
        for i in range(3):
            p = s.h(c + i, 'e'); g += f"<line x1='{p[0]}' y1='{p[1]}' x2='{p[0]}' y2='{ye-22}' stroke='#8d8d8d' stroke-width='3'/>"; s.dot(p)
        g += (f"<rect x='{xm-34}' y='{ye-76}' width='68' height='56' rx='7' fill='#2f6fb5' stroke='#173f6d' stroke-width='1.4'/>"
              f"<circle cx='{xm}' cy='{ye-48}' r='19' fill='#e9e9e4' stroke='#8a8a8a' stroke-width='1.6'/>"
              f"<line x1='{xm}' y1='{ye-48}' x2='{xm+10}' y2='{ye-61}' stroke='#444' stroke-width='3.4' stroke-linecap='round'/>")
        s.add('part', g)
        s.strip(c, 'b', '#e08a7a'); s.strip(c + 1, 'b', '#7fbf4f'); s.strip(c + 2, 'b', '#9a9a9a')
        s.text(xm, ye - 86, label, 14)
    def to220(s, c, label='IRF520', legs=('G', 'D', 'S')):
        xm = s.x(c + 1); ye = s.y('e'); g = ''
        for i in range(3):
            p = s.h(c + i, 'e'); g += f"<line x1='{p[0]}' y1='{p[1]}' x2='{p[0]}' y2='{ye-24}' stroke='#8d8d8d' stroke-width='3'/>"; s.dot(p)
            s.text(p[0], ye - 30, legs[i], 12, fill='#fff', halo=False)
            s.strip(c + i, 'b', ['#7fbf4f', '#e0b34a', '#9a9a9a'][i])
        g = (f"<rect x='{xm-36}' y='{ye-98}' width='72' height='30' rx='3' fill='#b9bcc0' stroke='#77797c' stroke-width='1.3'/>"
             f"<circle cx='{xm}' cy='{ye-84}' r='7' fill='#f3efe6' stroke='#77797c' stroke-width='1.3'/>"
             f"<rect x='{xm-36}' y='{ye-70}' width='72' height='50' rx='3' fill='#222' stroke='#000' stroke-width='1.2'/>") + g
        s.add('part', g)
        s.text(xm, ye - 50, label, 13, fill='#fff', halo=False)
    def ldr(s, c1, c2, label='Light sensor', row='e'):
        pa, pb = s.h(c1, row), s.h(c2, row); cx = (pa[0] + pb[0]) / 2; cy = pa[1] - 46
        s.add('part', f"<line x1='{pa[0]}' y1='{pa[1]}' x2='{cx-8}' y2='{cy+12}' stroke='#8d8d8d' stroke-width='2.6'/>"
                      f"<line x1='{pb[0]}' y1='{pb[1]}' x2='{cx+8}' y2='{cy+12}' stroke='#8d8d8d' stroke-width='2.6'/>"
                      f"<circle cx='{cx}' cy='{cy}' r='17' fill='#e9c98f' stroke='#8a6a2c' stroke-width='1.4'/>"
                      f"<path d='M{cx-11},{cy-7} h18 v5 h-16 v5 h18 v5 h-16' fill='none' stroke='#c0392b' stroke-width='2.2'/>")
        s.dot(pa); s.dot(pb)
        s.text(cx, cy - 26, label, 14)
        s.strip(c1, 'b' if row in ROWS_BOT else 't', '#e08a7a'); s.strip(c2, 'b' if row in ROWS_BOT else 't', '#7fbf4f')
    def tmp36(s, c, label='TMP36'):
        xm = s.x(c + 1); ye = s.y('e'); g = ''
        for i in range(3):
            p = s.h(c + i, 'e'); g += f"<line x1='{p[0]}' y1='{p[1]}' x2='{xm+(i-1)*12}' y2='{ye-28}' stroke='#8d8d8d' stroke-width='2.8'/>"; s.dot(p)
            s.strip(c + i, 'b', ['#e08a7a', '#7fbf4f', '#9a9a9a'][i])
        g += f"<path d='M{xm-26},{ye-26} L{xm-26},{ye-50} A26,22 0 0 1 {xm+26},{ye-50} L{xm+26},{ye-26} Z' fill='#222' stroke='#000' stroke-width='1.2'/>"
        s.add('part', g)
        s.text(xm, ye - 40, label, 11, fill='#fff', halo=False)
        s.text(xm, ye - 82, 'Flat face to you', 12, weight=400)
    def diode(s, a, b, label='1N4007', lab=(40, 4)):
        """stripe (cathode) is at b"""
        import math
        p, q = s.h(*a), s.h(*b)
        dx, dy = q[0] - p[0], q[1] - p[1]; ang = math.degrees(math.atan2(dy, dx)); cx, cy = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
        s.add('part', f"<line x1='{p[0]}' y1='{p[1]}' x2='{q[0]}' y2='{q[1]}' stroke='#8d8d8d' stroke-width='2.8'/>"
                      f"<g transform='translate({cx:.1f} {cy:.1f}) rotate({ang:.1f})'><rect x='-19' y='-7.5' width='38' height='15' rx='3' fill='#1c1c1c'/><rect x='9' y='-7.5' width='6' height='15' fill='#d9d9d9'/></g>")
        s.dot(p); s.dot(q)
        s.text(cx + lab[0], cy + lab[1], label, 13)
    def dip16(s, c, label='L293D'):
        x0, x1 = s.x(c) - 11, s.x(c + 7) + 11; yt, yb = s.y('f') + 7, s.y('e') - 7
        g = ''
        for i in range(8):
            for r, yy in (('f', yt - 7), ('e', yb)):
                g += f"<rect x='{s.x(c+i)-3.5}' y='{yy}' width='7' height='7' fill='#cfcfcf'/>"
            s.strip(c + i, 'b', '#b9c4cf'); s.strip(c + i, 't', '#b9c4cf')
        g += (f"<rect x='{x0}' y='{yt}' width='{x1-x0}' height='{yb-yt}' rx='4' fill='#222' stroke='#000' stroke-width='1.2'/>"
              f"<path d='M{x0},{(yt+yb)/2-7} A7,7 0 0 1 {x0},{(yt+yb)/2+7}' fill='#555'/>")
        s.add('part', g)
        s.text((x0 + x1) / 2, yt - 14, label + ' (notch on the left)', 13)
        for i in range(8):
            s.text(s.x(c + i), yb - 4, str(i + 1), 9, fill='#bbb', halo=False, weight=400)
            s.text(s.x(c + i), yt + 11, str(16 - i), 9, fill='#bbb', halo=False, weight=400)
    def lcd(s, c):
        names = ['VSS', 'VDD', 'V0', 'RS', 'RW', 'E', 'D0', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'A', 'K']
        x0, x1 = s.x(c) - 34, s.x(c + 15) + 34; yj = s.y('j'); y0 = s.BY - 132
        g = (f"<rect x='{x0}' y='{y0}' width='{x1-x0}' height='{yj+13-y0}' rx='7' fill='#1f6b45' stroke='#0f3d27' stroke-width='1.6'/>"
             f"<rect x='{x0+22}' y='{y0+16}' width='{x1-x0-44}' height='92' rx='5' fill='#151c22'/>"
             f"<rect x='{x0+32}' y='{y0+25}' width='{x1-x0-64}' height='74' rx='3' fill='#7fd6f2'/>"
             f"<rect x='{s.x(c)-11}' y='{yj-10}' width='{15*P+22}' height='20' rx='3' fill='#141414'/>")
        for i in range(16):
            g += f"<rect x='{s.x(c+i)-3.5}' y='{yj-3.5}' width='7' height='7' fill='#d6b54a'/>"
        s.add('over', g)
        for i in range(16):
            used = i not in (6, 7, 8, 9)
            s.text(s.x(c + i) + 4, yj - 16, f"{i+1} {names[i]}", 11, anchor='start', fill='#fff' if used else '#8fbfa6', halo=False, rot=-90, layer='over', weight=700 if used else 400)
        s.text((x0 + x1) / 2, y0 + 56, 'Temp: 23.5 C', 22, fill='#0d3a52', halo=False, layer='over')
        s.text((x0 + x1) / 2, y0 + 86, '16 x 2 LCD', 16, fill='#0d3a52', halo=False, layer='over', weight=400)
        for i in range(16): s.strip(c + i, 't', '#b9c4cf')
    def motor(s, cx, cy, la, lb, label='DC motor', ca='#c0392b', cb='#2a6fb8', bends=((0, 0), (0, 0))):
        s.curve((cx - 30, cy - 10), la, ca, bends[0], dots=(False, True))
        s.curve((cx - 30, cy + 10), lb, cb, bends[1], dots=(False, True))
        s.add('over', f"<rect x='{cx+30}' y='{cy-5}' width='26' height='10' fill='#9a9a9a'/>"
                      f"<circle cx='{cx}' cy='{cy}' r='36' fill='#c9ccd1' stroke='#6f7378' stroke-width='1.8'/>"
                      f"<circle cx='{cx}' cy='{cy}' r='24' fill='#aeb2b8'/>")
        s.text(cx, cy + 6, 'M', 22, layer='over', halo=False)
        s.text(cx, cy + 58, label, 14)
    def battery(s, cx, cy, lp, ln, bends=((0, 0), (0, 0))):
        s.curve((cx - 18, cy - 38), lp, RED, bends[0], dots=(False, True))
        s.curve((cx + 18, cy - 38), ln, BLK, bends[1], dots=(False, True))
        s.add('over', f"<rect x='{cx-36}' y='{cy-40}' width='72' height='96' rx='7' fill='#1f1f1f' stroke='#000'/>"
                      f"<rect x='{cx-36}' y='{cy-40}' width='72' height='30' rx='7' fill='#d98a3a'/>"
                      f"<rect x='{cx-26}' y='{cy-50}' width='16' height='10' fill='#b9bcc0'/><rect x='{cx+10}' y='{cy-50}' width='16' height='10' fill='#b9bcc0'/>")
        s.text(cx - 18, cy - 19, '+', 16, layer='over', halo=False); s.text(cx + 18, cy - 20, '−', 16, layer='over', halo=False)
        s.text(cx, cy + 22, '9 V', 20, fill='#fff', layer='over', halo=False)
        s.text(cx, cy + 42, 'battery', 12, fill='#ddd', layer='over', halo=False, weight=400)
    def servo(s, cx, cy, holes):
        for i, (hcol, col) in enumerate(zip(holes, ('#6b3f1d', RED, '#e07b00'))):
            s.curve((cx - 10 + i * 10, cy + 34), s.h(*hcol), col, (0, 10), dots=(False, True))
        s.add('over', f"<rect x='{cx-44}' y='{cy-34}' width='88' height='68' rx='6' fill='#2f6fb5' stroke='#173f6d' stroke-width='1.5'/>"
                      f"<circle cx='{cx+18}' cy='{cy-8}' r='15' fill='#f1f1ec' stroke='#888'/>"
                      f"<rect x='{cx+12}' y='{cy-58}' width='12' height='52' rx='6' fill='#f1f1ec' stroke='#888'/>")
        s.text(cx - 14, cy + 20, 'Servo', 14, fill='#fff', layer='over', halo=False)
    def piezo(s, cx, cy, a, b):
        s.curve((cx - 8, cy + 20), s.h(*a), RED, (0, 6), dots=(False, True))
        s.curve((cx + 8, cy + 20), s.h(*b), BLK, (0, 6), dots=(False, True))
        s.add('over', f"<circle cx='{cx}' cy='{cy}' r='30' fill='#d9b24a' stroke='#8a6a1c' stroke-width='1.6'/><circle cx='{cx}' cy='{cy}' r='18' fill='#f0efe8' stroke='#9a9a9a'/>")
        s.text(cx, cy - 38, 'Piezo', 14)
    def cap(s, c, label='100 µF'):
        pp, pn = s.h(c, 'b+'), s.h(c, 'b-'); x = pp[0] + 46
        s.add('part', f"<path d='M{pn[0]},{pn[1]} L{x-20},{pn[1]}' stroke='#8d8d8d' stroke-width='2.8'/><path d='M{pp[0]},{pp[1]} L{x-20},{pp[1]}' stroke='#8d8d8d' stroke-width='2.8'/>"
                      f"<rect x='{x-20}' y='{pn[1]-14}' width='50' height='{pp[1]-pn[1]+28}' rx='8' fill='#22324f' stroke='#0d1830' stroke-width='1.3'/>"
                      f"<rect x='{x-20}' y='{pn[1]-14}' width='50' height='15' rx='7' fill='#c9d2e2'/>")
        s.text(x + 5, pn[1] - 2, '−', 14, halo=False)
        s.dot(pp); s.dot(pn)
        s.text(x + 5, pp[1] + 34, label, 13)
        s.text(x + 5, pp[1] + 50, 'stripe to −', 11, weight=400)
    def note(s, x, y, t, size=13, anchor='middle'): s.text(x, y, t, size, anchor=anchor, weight=700, fill='#8a3d0a')
    def raillink(s, c_minus=1, c_plus=2):
        for c, a, b, col in ((c_minus, 'b-', 't-', BLK), (c_plus, 'b+', 't+', RED)):
            p, q = s.h(c, a), s.h(c, b)
            s.path(f"M{p[0]},{p[1]} L{q[0]},{q[1]}", col); s.dot(p); s.dot(q)

    # ---------- render
    def svg(s):
        B = s.BY; o = []
        n = len(s.sigs)
        sig = sorted(s.sigs, key=lambda t: t[1])
        ymax = s.bottom + s.sig_off + max(n - 1, 0) * 24 + 22 + s.below
        ay0 = B + 200
        ay1 = s.bottom + s.sig_off + max(n - 1, 0) * 24 + 22
        W = BX + s.bw + 24 + s.right; H = max(ay1, ymax) + 18
        o.append(f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {H}' role='img' aria-label='{html.escape(s.title)}' class='cdiag'>")
        o.append(f"<title>{html.escape(s.title)}</title><desc>{html.escape(' '.join(s.desc))}</desc>")
        o.append(f"<rect width='{W}' height='{H}' rx='14' fill='#ffffff'/>")
        # breadboard
        o.append(f"<rect x='{BX}' y='{B}' width='{s.bw}' height='402' rx='10' fill='#f3efe6' stroke='#b9b3a4' stroke-width='1.6'/>")
        o.append(f"<rect x='{BX}' y='{s.y('f')+13}' width='{s.bw}' height='{s.y('e')-s.y('f')-26}' fill='#d6d2c7'/>")
        for r, col in (('t-', '#3a3a3a'), ('t+', RED), ('b-', '#3a3a3a'), ('b+', RED)):
            yy = s.y(r); o.append(f"<line x1='{BX+26}' y1='{yy}' x2='{BX+s.bw-12}' y2='{yy}' stroke='{col}' stroke-width='1.3' opacity='.8'/>")
            o.append(f"<text x='{BX+15}' y='{yy+5}' font-size='15' font-weight='700' text-anchor='middle' fill='{col}' {FONT}>{'+' if '+' in r else '−'}</text>")
        o += s.lay['strip']
        holes = []
        for c in range(s.c0, s.c0 + s.n):
            xx = s.x(c)
            if c == s.c0 or c % 5 == 0 or s.n <= 16:
                holes.append(f"<text x='{xx}' y='{B+69}' font-size='11' text-anchor='middle' fill='#5d5a52' {FONT}>{c}</text>")
            for r in ROWS_TOP + ROWS_BOT:
                holes.append(f"<rect x='{xx-3.2}' y='{s.y(r)-3.2}' width='6.4' height='6.4' rx='1.2' fill='#9b968a'/>")
            for r in ('t-', 't+', 'b-', 'b+'):
                holes.append(f"<rect x='{xx-3.2}' y='{s.y(r)-3.2}' width='6.4' height='6.4' rx='1.2' fill='#9b968a'/>")
        for r in ROWS_TOP + ROWS_BOT:
            holes.append(f"<text x='{BX+24}' y='{s.y(r)+4}' font-size='11' text-anchor='middle' fill='#5d5a52' {FONT}>{r}</text>")
        o.append(''.join(holes))
        # arduino
        o.append(f"<rect x='{AX}' y='{ay0}' width='{AW}' height='{ay1-ay0}' rx='12' fill='#1b5fa8'/>")
        o.append(f"<text x='{AX+70}' y='{ay0+62}' font-size='20' font-weight='700' text-anchor='middle' fill='#fff' {FONT}>Arduino</text>"
                 f"<text x='{AX+70}' y='{ay0+86}' font-size='20' font-weight='700' text-anchor='middle' fill='#fff' {FONT}>Uno</text>")
        def apin(name, yy, col):
            o.append(f"<rect x='{AX+AW-38}' y='{yy-11}' width='38' height='22' rx='3' fill='#222'/><circle cx='{AX+AW-12}' cy='{yy}' r='4.2' fill='#111' stroke='#d8d8d8' stroke-width='1.6'/>"
                     f"<text x='{AX+AW-46}' y='{yy+5}' font-size='15' font-weight='700' text-anchor='end' fill='#fff' {FONT}>{name}</text>")
        wires = []
        x0 = AX + AW - 12
        if 'GND' in s.power:
            yy = s.y('b-'); apin('GND', yy, BLK); q = s.h(s.c0, 'b-')
            s.path(f"M{x0},{yy} L{q[0]},{q[1]}", BLK); s.dot(q)
        if '5V' in s.power:
            yy = s.y('b+'); apin('5V', yy, RED); q = s.h(s.c0, 'b+')
            s.path(f"M{x0},{yy} L{q[0]},{q[1]}", RED); s.dot(q)
        R = 9
        for i, (name, c, r) in enumerate(sig):
            col = SIG[i % len(SIG)]
            yy = s.bottom + s.sig_off + i * 24; apin(name, yy, col)
            tx, ty = s.h(c, r)
            d = f"M{x0},{yy} L{tx-R},{yy} Q{tx},{yy} {tx},{yy-R} L{tx},{ty}"
            s.path(d, col); s.dot((tx, ty))
            pw = 22 if len(name) < 2 else 30
            s.add('label', f"<rect x='{tx-pw/2}' y='{s.bottom+8}' width='{pw}' height='19' rx='9.5' fill='{col}' stroke='#fff' stroke-width='1.5'/>"
                           f"<text x='{tx}' y='{s.bottom+22}' font-size='12.5' font-weight='700' text-anchor='middle' fill='#fff' {FONT}>{name}</text>")
        for k in ('part', 'wire', 'over', 'dot', 'label'): o += s.lay[k]
        o.append('</svg>')
        return ''.join(o)


# =====================================================================  the seven circuits
def two_leds():
    d = D(16, title='Two LEDs on pins 9 and 10, each through a 220 ohm resistor to GND')
    d.pwr('GND')
    d.led(4, 5, '#d94a3a', 'LED A'); d.pin('9', 4, 'c'); d.resistor((5, 'a'), (7, 'b-'), '220 Ω', lab=(34, 4))
    d.led(10, 11, '#3c9d3c', 'LED B'); d.pin('10', 10, 'c'); d.resistor((11, 'a'), (13, 'b-'), '220 Ω', lab=(34, 4))
    d.desc = ['LED A: long leg e4, short leg e5. Pin 9 to c4. 220 ohm from a5 to the minus rail.',
              'LED B: long leg e10, short leg e11. Pin 10 to c10. 220 ohm from a11 to the minus rail.', 'Arduino GND to the minus rail.']
    return d

def rgb_lamp():
    d = D(30, title='RGB mood lamp: common cathode RGB LED on pins 9, 10, 11 with three potentiometers on A0, A1, A2')
    d.pwr('GND', '5V')
    d.rgb(6)
    d.jumper((7, 'a'), (7, 'b-'), BLK)
    d.resistor((6, 'c'), (3, 'c'), '220 Ω', lab=(-6, -15)); d.pin('9', 3, 'a')
    d.resistor((8, 'b'), (11, 'b'), '220 Ω', lab=(40, 16)); d.pin('10', 11, 'a')
    d.resistor((9, 'd'), (13, 'd'), '220 Ω', lab=(8, -15)); d.pin('11', 13, 'a')
    for i, (c, a) in enumerate(((16, 'A0'), (21, 'A1'), (26, 'A2'))):
        d.pot(c, ('Red', 'Green', 'Blue')[i] + ' knob')
        d.jumper((c, 'a'), (c, 'b+'), RED); d.jumper((c + 2, 'a'), (c + 2, 'b-'), BLK); d.pin(a, c + 1, 'c')
    d.desc = ['RGB LED legs in e6 (red), e7 (longest leg, GND), e8 (green), e9 (blue). a7 to the minus rail.',
              '220 ohm from c6 to c3, b8 to b11, d9 to d13. Pin 9 to a3, pin 10 to a11, pin 11 to a13.',
              'Three potentiometers: outer legs to 5 V and GND, middle legs to A0, A1, A2.']
    return d

def mosfet_fan(extra=None):
    d = D(24, top=40, right=160, title='Fan speed control: IRF520 MOSFET on pin 9 switches a 9 V motor, diode across the motor, potentiometer on A0')
    d.pwr('GND', '5V')
    d.pot(3, 'Speed knob'); d.jumper((3, 'a'), (3, 'b+'), RED); d.jumper((5, 'a'), (5, 'b-'), BLK); d.pin('A0', 4, 'c')
    mosfet_block(d, 11)
    return d

def mosfet_block(d, c, mx=None):
    """MOSFET gate c, drain c+1, source c+2; diode, motor, battery on the right. Top rails carry the battery."""
    n = d.n
    d.to220(c); d.pin('9', c, 'b'); d.jumper((c + 2, 'a'), (c + 2, 'b-'), BLK)
    d.curve(d.h(c + 1, 'c'), d.h(c + 4, 'h'), '#e0b34a', (52, 34))
    d.strip(c + 4, 't', '#e0b34a')
    d.diode((c + 4, 'j'), (c + 6, 't+'), lab=(46, 14))
    rx = BX + d.bw + 76
    d.battery(rx, d.BY + 78, d.h(n, 't+'), d.h(n - 1, 't-'), bends=((-10, 16), (30, -40)))
    d.motor(rx, d.y('d'), d.h(n - 3, 't+'), d.h(c + 4, 'i'), bends=((-40, 70), (30, 110)))
    p, q = d.h(n, 't-'), d.h(n, 'b-'); d.path(f"M{p[0]},{p[1]} L{q[0]},{q[1]}", BLK); d.dot(p); d.dot(q)
    d.text(d.x(n) + 17, d.y('c'), 'Common ground link', 12, fill='#8a3d0a', rot=-90)
    d.note(d.x(c + 7) + 6, d.BY + 12, '9 V rail', 13)
    d.desc += ['MOSFET IRF520, flat face towards you: gate, drain, source. Pin 9 to the gate. Source to the minus rail.',
               'Drain joins the motor. Diode across the motor with its stripe to +9 V. Battery + to the top plus rail, battery − to the top minus rail, which is joined to Arduino GND.']

def hbridge():
    d = D(27, top=40, right=160, title='Two-way motor: L293D H-bridge with enable on pin 9, inputs on pins 3 and 2, two buttons on pins 4 and 5, potentiometer on A0')
    d.pwr('GND', '5V'); d.sig_off = 78; n = d.n
    d.pot(3, 'Speed'); d.jumper((3, 'a'), (3, 'b+'), RED); d.jumper((5, 'a'), (5, 'b-'), BLK); d.pin('A0', 4, 'c')
    d.button(7, 9, 'Button A'); d.pin('4', 7, 'b'); d.jumper((9, 'a'), (9, 'b-'), BLK)
    d.button(10, 12, 'Button B'); d.pin('5', 10, 'b'); d.jumper((12, 'a'), (12, 'b-'), BLK)
    c = 15; d.dip16(c)
    d.pin('9', c, 'b'); d.pin('3', c + 1, 'b'); d.pin('2', c + 6, 'b')
    d.jumper((c + 3, 'a'), (c + 3, 'b-'), BLK); d.jumper((c + 4, 'a'), (c + 4, 'b-'), BLK)
    d.jumper((c + 3, 'j'), (c + 3, 't-'), BLK); d.jumper((c + 4, 'j'), (c + 4, 't-'), BLK)
    d.curve(d.h(c - 2, 'b+'), d.h(c, 'i'), RED, (-34, 10))                      # pin 16: 5 V
    d.curve(d.h(c + 7, 'c'), d.h(c + 9, 't+'), RED, (44, 40))                   # pin 8: 9 V
    rx = BX + d.bw + 76
    d.battery(rx, d.BY + 78, d.h(n, 't+'), d.h(n - 1, 't-'), bends=((-10, 16), (30, -40)))
    p, q = d.h(n, 't-'), d.h(n, 'b-'); d.path(f"M{p[0]},{p[1]} L{q[0]},{q[1]}", BLK); d.dot(p); d.dot(q)
    d.text(d.x(n) + 17, d.y('c'), 'Common ground link', 12, fill='#8a3d0a', rot=-90)
    d.note(d.x(c + 4), d.BY + 12, '9 V rail (battery)', 13)
    my = d.bottom + 60
    for k, (col, colr) in enumerate(((c + 2, '#5b6770'), (c + 5, '#a88f00'))):
        tx, ty = d.h(col, 'c'); yy = d.bottom + 36 + k * 14
        d.path(f"M{rx-30},{my-8+k*16} L{rx-60},{my-8+k*16} L{rx-60-0},{yy} L{tx+9},{yy} Q{tx},{yy} {tx},{yy-9} L{tx},{ty}", colr); d.dot((tx, ty))
    d.add('over', f"<circle cx='{rx}' cy='{my}' r='36' fill='#c9ccd1' stroke='#6f7378' stroke-width='1.8'/><circle cx='{rx}' cy='{my}' r='24' fill='#aeb2b8'/>")
    d.text(rx, my + 7, 'M', 22, layer='over', halo=False); d.text(rx, my + 58, 'DC motor', 14); d.below = 70
    d.desc = ['L293D across the centre gap, notch to the left, pin 1 at e15.',
              'Pin 1 (enable) to Arduino pin 9. Pin 2 to Arduino pin 3. Pin 7 to Arduino pin 2. Pins 3 and 6 to the motor.',
              'Pins 4, 5, 12, 13 to GND. Pin 16 to 5 V. Pin 8 to battery +9 V on the top plus rail. Battery − on the top minus rail, joined to Arduino GND.',
              'Buttons from pin 4 and pin 5 to GND. Potentiometer middle leg to A0.']
    return d

def lcd_block(d, c=5):
    d.lcd(c)
    # power: straight jumpers from row i down to the bottom rails
    for col, rail, colr in ((c, 'b-', BLK), (c + 1, 'b+', RED), (c + 4, 'b-', BLK), (c + 15, 'b-', BLK)):
        d.jumper((col, 'i'), (col, rail), colr)
    d.resistor((c + 14, 'i'), (c + 14, 'c'), '220 Ω', lab=(-34, 60)); d.jumper((c + 14, 'a'), (c + 14, 'b+'), RED)
    d.pin('12', c + 3, 'h'); d.pin('11', c + 5, 'h')
    for k, p in enumerate(('5', '4', '3', '2')): d.pin(p, c + 10 + k, 'h')
    # contrast pot
    d.pot(1, 'Contrast'); d.jumper((1, 'a'), (1, 'b+'), RED); d.jumper((3, 'a'), (3, 'b-'), BLK)
    d.curve(d.h(2, 'c'), d.h(c + 2, 'g'), '#e0b34a', (-10, 40))
    d.desc += ['LCD pins 1 to 16 in row j, columns 5 to 20. Pin 1 GND, 2 to 5 V, 3 to the contrast potentiometer, 4 (RS) to pin 12, 5 GND, 6 (E) to pin 11.',
               'LCD 11 to 14 (D4 to D7) to pins 5, 4, 3, 2. LCD 15 to 5 V through 220 ohm. LCD 16 to GND.']

def lcd_thermo():
    d = D(27, top=172, title='LCD thermometer: 16 by 2 LCD in 4-bit mode, contrast potentiometer, TMP36 on A1')
    d.pwr('GND', '5V'); lcd_block(d)
    d.tmp36(23); d.jumper((23, 'a'), (23, 'b+'), RED); d.jumper((25, 'a'), (25, 'b-'), BLK); d.pin('A1', 24, 'c')
    d.desc.append('TMP36 flat face towards you: left leg 5 V, middle leg A1, right leg GND.')
    return d

def knock():
    d = D(30, top=124, right=70, title='Knock-to-open box: piezo on A0 with 1 megohm, servo on pin 9, lock button on pin 2, green and red LEDs on pins 4 and 5')
    d.pwr('GND', '5V')
    d.piezo(d.x(4) + 12, d.y('h') - 4, (3, 'e'), (6, 'e'))
    d.resistor((3, 'c'), (6, 'c'), '1 MΩ', bands=('#6b3f1d', '#1d1d1d', '#3c9d3c'), lab=(0, -15))
    d.pin('A0', 3, 'a'); d.jumper((6, 'a'), (6, 'b-'), BLK)
    d.strip(3, 'b', '#7fbf4f'); d.strip(6, 'b', '#9a9a9a')
    d.button(9, 11, 'Lock button'); d.pin('2', 9, 'b'); d.jumper((11, 'a'), (11, 'b-'), BLK)
    d.led(14, 15, '#3c9d3c', 'Green'); d.pin('4', 14, 'c'); d.resistor((15, 'a'), (17, 'b-'), '220 Ω', lab=(34, 4))
    d.led(19, 20, '#d94a3a', 'Red'); d.pin('5', 19, 'c'); d.resistor((20, 'a'), (22, 'b-'), '220 Ω', lab=(34, 4))
    d.servo(d.x(26), d.BY - 52, ((25, 'e'), (26, 'e'), (27, 'e')))
    d.jumper((25, 'a'), (25, 'b-'), BLK); d.jumper((26, 'a'), (26, 'b+'), RED); d.pin('9', 27, 'b')
    for c, col in ((25, '#9a9a9a'), (26, '#e08a7a'), (27, '#e0b34a')): d.strip(c, 'b', col)
    d.note(d.x(26), d.y('f') + 2, 'brown · red · orange', 12)
    d.cap(30)
    d.desc = ['Piezo legs in e3 and e6 with a 1 megohm resistor across them (c3 to c6). A0 to a3. a6 to GND.',
              'Lock button from pin 2 to GND. Green LED on pin 4, red LED on pin 5, each through 220 ohm to GND.',
              'Servo: brown to GND, red to 5 V, orange signal to pin 9. 100 microfarad capacitor across 5 V and GND, stripe to GND.']
    return d

def greenhouse():
    d = D(36, top=172, right=160, title='Smart greenhouse fan: LCD, TMP36 on A1 and a MOSFET motor driver on pin 9 with a 9 V battery')
    d.pwr('GND', '5V'); lcd_block(d)
    d.tmp36(22); d.jumper((22, 'a'), (22, 'b+'), RED); d.jumper((24, 'a'), (24, 'b-'), BLK); d.pin('A1', 23, 'c')
    mosfet_block(d, 26)
    d.desc.append('TMP36 middle leg to A1, left leg 5 V, right leg GND.')
    return d


ALL = {'10-1': two_leds, '10-2': rgb_lamp, '10-3': mosfet_fan, '10-4': hbridge, '10-5': lcd_thermo, '10-6': knock, '10-7': greenhouse}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'out'
    os.makedirs(out, exist_ok=True); res = {}
    for k, f in ALL.items():
        d = f(); sv = d.svg(); res[k] = sv
        open(os.path.join(out, k + '.svg'), 'w', encoding='utf8').write(sv)
    json.dump(res, open(os.path.join(out, 'diagrams.json'), 'w', encoding='utf8'), ensure_ascii=False)
    print({k: len(v) for k, v in res.items()})
