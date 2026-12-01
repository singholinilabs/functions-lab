#!/usr/bin/env python3
"""Breadboard pictures for the Session 1 to 3 projects (the Projects page of the studio), drawn with gen.py.
Run: python3 gen_projects.py site/v3/projects   -> one .svg per project.
Hole names follow the Lesson 3 circuit guide where that guide draws the circuit. Signal wires come up from the
Arduino block under the board, so a pin wire that the guide puts in row j lands in row b of the same column here:
the button joins those two holes inside, so it is the same connection."""
import os, sys
from gen import D, RED, BLK

GREEN, AMBER, REDL, WHITE, BLUE = '#3c9d3c', '#e0a320', '#d94a3a', '#f4f4ee', '#3a78d9'
TENK = dict(bands=('#6b3f1d', '#1d1d1d', '#e07b00'))

def leds3(d, c, pins=('9', '10', '11'), cols=(GREEN, AMBER, REDL), names=('Green', 'Amber', 'Red')):
    for i in range(3):
        a = c + i * 5
        d.led(a, a + 1, cols[i], names[i]); d.pin(pins[i], a, 'c'); d.resistor((a + 1, 'a'), (a + 3, 'b-'), '220 Ω', lab=(34, 4))

def button_down(d, c):          # 5 V, button, pin, 10 k to GND (pull-down)
    d.button(c, c + 2); d.pin('2', c, 'b'); d.jumper((c + 2, 'a'), (c + 2, 'b+'), RED)
    d.resistor((c, 'c'), (c - 2, 'b-'), '10 kΩ', lab=(-40, 6), **TENK)

def lamp(d, c, pin, colour=WHITE, name='Lamp LED'):
    d.ldr(c, c + 2); d.jumper((c, 'a'), (c, 'b+'), RED); d.pin('A0', c + 2, 'c')
    d.resistor((c + 2, 'a'), (c + 4, 'b-'), '10 kΩ', lab=(40, 4), **TENK)
    d.led(c + 6, c + 7, colour, name); d.pin(pin, c + 6, 'c'); d.resistor((c + 7, 'a'), (c + 9, 'b-'), '220 Ω', lab=(34, 4))

def traffic():
    d = D(16, title='Traffic light: green LED on pin 9, amber on pin 10, red on pin 11, each through 220 ohm to GND'); d.pwr('GND')
    leds3(d, 2); return d
def crossing():
    d = D(24, title='Pedestrian crossing: the traffic light plus a button on pin 2 with a 10 kilohm pull-down resistor'); d.pwr('GND', '5V')
    leds3(d, 2); button_down(d, 20); return d
def lamp8():
    d = D(13, first=20, title='Automatic street lamp: light sensor and 10 kilohm divider on A0, lamp LED on pin 8'); d.pwr('GND', '5V')
    lamp(d, 21, '8', AMBER); return d
def smart():
    d = D(34, title='Smart crossing at night: traffic light on 9, 10 and 11, button on pin 2, light sensor on A0, street lamp on pin 8'); d.pwr('GND', '5V')
    leds3(d, 2); button_down(d, 19); lamp(d, 24, '8', AMBER); return d
def pull(kind):
    t = {'down': 'Pull-down resistor: the button joins pin 2 to 5 V, and 10 kilohm holds the pin at GND',
         'float': 'Floating input: the same circuit with the 10 kilohm resistor taken out',
         'up': 'Pull-up resistor: 10 kilohm holds pin 2 at 5 V, and the button joins it to GND',
         'builtin': 'INPUT_PULLUP: no resistor, the button joins pin 2 to GND'}[kind]
    d = D(12, first=20, title=t); d.pwr(*(('GND',) if kind == 'builtin' else ('GND', '5V')))
    d.button(24, 26); d.pin('2', 24, 'b')
    if kind in ('down', 'float'): d.jumper((26, 'a'), (26, 'b+'), RED)
    else: d.jumper((26, 'a'), (26, 'b-'), BLK)
    if kind == 'down': d.resistor((24, 'c'), (22, 'b-'), '10 kΩ', lab=(-40, 6), **TENK)
    if kind == 'up': d.resistor((24, 'c'), (22, 'b+'), '10 kΩ', lab=(-42, 2), **TENK)
    return d
def lamp6():
    d = D(13, first=20, title='Automatic street lamp: light sensor in e21 and e23 with 10 kilohm to GND, A0 to c23, white LED on pin 6'); d.pwr('GND', '5V')
    lamp(d, 21, '6', WHITE, 'White LED'); return d
def comfort():
    d = D(22, title='Classroom comfort monitor: TMP36 on A1, blue LED on pin 3, green on pin 4, red on pin 7'); d.pwr('GND', '5V')
    d.tmp36(2); d.jumper((2, 'a'), (2, 'b+'), RED); d.pin('A1', 3, 'c'); d.jumper((4, 'a'), (4, 'b-'), BLK)
    leds3(d, 8, ('3', '4', '7'), (BLUE, GREEN, REDL), ('Blue', 'Green', 'Red')); return d
def barrier():
    d = D(31, top=124, right=70, title='Level-crossing barrier: servo on pin 9, piezo on pin 8, button from pin 2 to GND, red LEDs on pins 11 and 12'); d.pwr('GND', '5V')
    d.button(3, 5, 'Button'); d.pin('2', 3, 'b'); d.jumper((5, 'a'), (5, 'b-'), BLK)
    d.piezo(d.x(10) + 12, d.y('h') - 4, (9, 'e'), (12, 'e')); d.pin('8', 9, 'b'); d.jumper((12, 'a'), (12, 'b-'), BLK)
    d.strip(9, 'b', '#7fbf4f'); d.strip(12, 'b', '#9a9a9a')
    for i, pin in enumerate(('11', '12')):
        a = 15 + i * 5; d.led(a, a + 1, REDL, 'Red ' + 'AB'[i]); d.pin(pin, a, 'c'); d.resistor((a + 1, 'a'), (a + 3, 'b-'), '220 Ω', lab=(34, 4))
    d.servo(d.x(27), d.BY - 52, ((26, 'e'), (27, 'e'), (28, 'e')))
    d.jumper((26, 'a'), (26, 'b-'), BLK); d.jumper((27, 'a'), (27, 'b+'), RED); d.pin('9', 28, 'b')
    for c, col in ((26, '#9a9a9a'), (27, '#e08a7a'), (28, '#e0b34a')): d.strip(c, 'b', col)
    d.note(d.x(27), d.y('f') + 2, 'brown · red · orange', 12)
    d.cap(31); return d

ALL = {'s2-traffic': traffic, 's2-crossing': crossing, 's2-lamp': lamp8, 's2-smart': smart,
       's3-pulldown': lambda: pull('down'), 's3-floating': lambda: pull('float'), 's3-pullup': lambda: pull('up'), 's3-inputpullup': lambda: pull('builtin'),
       's3-lamp': lamp6, 's3-comfort': comfort, 's3-barrier': barrier}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'out'; os.makedirs(out, exist_ok=True)
    for k, f in ALL.items():
        open(os.path.join(out, k + '.svg'), 'w', encoding='utf8').write(f().svg())
    print(sorted(ALL))
