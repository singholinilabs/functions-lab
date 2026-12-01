#!/usr/bin/env python3
"""Draws the printed artwork for the board models: solder mask colour, copper traces, white silkscreen labels and chip markings.

    python3 tools/models/silkscreen.py tools/models/out-boards

For every <part>.decals.json written by make-board-parts.mjs it writes <part>.<mesh>.png next to it. apply-decals.mjs then puts
those pictures into the .glb. Text uses the Aileron font (CC0, by Dot Colon) that ships inside Pillow, so nothing is downloaded.
Positions in the JSON are board millimetres: x along the board, z across it (as in the 3D model).
"""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFont

OUT = sys.argv[1]
SILK = (246, 246, 240, 255)


def rgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def lighter(c, k):
    return tuple(min(255, int(v + (255 - v) * k)) for v in c)


def font(px):
    return ImageFont.load_default(size=max(6, int(px)))


def draw_decal(d):
    w_mm, h_mm = d['wMm'], d['hMm']
    ppm = min(28.0, 2048.0 / max(w_mm, h_mm))
    if max(w_mm, h_mm) < 20:          # chip markings: sharper
        ppm = min(60.0, 512.0 / max(w_mm, h_mm))
    W, H = max(8, round(w_mm * ppm)), max(8, round(h_mm * ppm))
    bg = rgb(d['bg']) if d.get('bg') else None
    img = Image.new('RGBA', (W, H), (*bg, 255) if bg else (0, 0, 0, 0))
    g = ImageDraw.Draw(img)
    P = lambda x, z: ((x + w_mm / 2) * ppm, (z + h_mm / 2) * ppm)
    trace = lighter(bg, 0.16) if bg else (200, 160, 80)
    for op in d['ops']:
        t = op['t']
        if t == 'line':
            pts = [P(x, z) for x, z in op['pts']]
            col = (*trace, 255) if op.get('trace') else SILK
            g.line(pts, fill=col, width=max(1, round(op.get('lw', 0.2) * ppm)), joint='curve')
        elif t == 'rect':
            cx, cy = P(op['x'], op['z']); hw, hh = op['w'] * ppm / 2, op['h'] * ppm / 2
            a = math.radians(op.get('rot', 0))
            corners = [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh), (-hw, -hh)]
            pts = [(cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)) for x, y in corners]
            g.line(pts, fill=SILK, width=max(1, round(op.get('lw', 0.15) * ppm)))
        elif t == 'text':
            px = op['s'] * ppm * 1.35            # s is the height of a capital letter in mm
            f = font(px)
            col = rgb(op['col']) + (255,) if op.get('col') else SILK
            box = g.textbbox((0, 0), op['txt'], font=f, anchor='lt')
            tw, th = box[2] - box[0] + 4, box[3] - box[1] + 4
            if tw <= 4:
                continue
            ti = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
            ImageDraw.Draw(ti).text((2 - box[0], 2 - box[1]), op['txt'], font=f, fill=col, anchor='lt')
            if op.get('rot'):
                ti = ti.rotate(op['rot'], expand=True, resample=Image.BICUBIC)
            cx, cy = P(op['x'], op['z'])
            img.alpha_composite(ti, (round(cx - ti.width / 2), round(cy - ti.height / 2)))
    if d.get('flip'):
        img = img.transpose(Image.FLIP_LEFT_RIGHT)
    return img


for f in sorted(os.listdir(OUT)):
    if not f.endswith('.decals.json'):
        continue
    part = f[:-len('.decals.json')]
    for d in json.load(open(os.path.join(OUT, f))):
        img = draw_decal(d)
        path = os.path.join(OUT, f'{part}.{d["mesh"]}.png')
        if d.get('bg'):
            img = img.convert('RGB').quantize(colors=24, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        img.save(path, optimize=True)
        print(path, img.size, os.path.getsize(path))
