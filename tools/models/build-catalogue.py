#!/usr/bin/env python3
"""Builds site/v3/parts/parts.json, the list the Kit parts page reads, from the two model manifests.

    python3 tools/models/build-catalogue.py

Set 1 (make-parts.mjs, 12 models), set 2 (make-kit-parts.mjs, 23 models) and set 3 (make-board-parts.mjs: 4 boards beyond
the kit added in 4.16, and the detailed Uno that replaces set 1's in 4.17) keep their own manifests here in
tools/models. This file adds what the page needs on top: a plain name, a group, how many come in the Arduino
Starter Kit (K000007), a one-line description for students, and where the sizes come from.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'site', 'v3', 'parts', 'parts.json')

# id: (name, group, count in the kit, one line for students)
INFO = {
    'arduino_uno': ('Arduino Uno R3', 'Board', 1, 'The brain of every project. It runs your program and switches its pins on and off.'),
    'breadboard_400': ('Breadboard (400 holes)', 'Board', 1, 'Push parts and wires in to build a circuit with no soldering. Holes in a short column are joined inside.'),
    'base_plate': ('Wooden base', 'Board', 1, 'Holds the Uno and the breadboard side by side so nothing slides around.'),
    'usb_cable_ab': ('USB cable (A to B)', 'Power', 1, 'Powers the Uno and carries your program from the computer.'),
    'battery_9v': ('9 V battery', 'Power', 0, 'Runs a project away from the computer. Not in the kit box: buy one for the snap.'),
    'snap_9v': ('9 V battery snap', 'Power', 1, 'Clips onto a 9 V battery. Red wire is plus, black wire is minus.'),
    'jumper_solid': ('Jumper wire (solid)', 'Wiring', 70, 'Short stiff wires that join holes on the breadboard.'),
    'jumper_stranded': ('Jumper wire (stranded)', 'Wiring', 2, 'Long bendy wires with a pin at each end, in red and black.'),
    'header_40': ('Male header strip (40 pins)', 'Wiring', 1, 'A row of pins you snap to length, to plug a module such as the LCD into the breadboard.'),
    'push_button': ('Push button', 'Input', 10, 'Closes the circuit while you press it. The Uno reads it as HIGH or LOW.'),
    'potentiometer': ('Potentiometer (10 kΩ)', 'Input', 3, 'A knob that gives the Uno any voltage from 0 to 5 V.'),
    'ldr': ('Light sensor (LDR)', 'Input', 0, 'Its resistance drops in bright light. Read it with a voltage divider on an analog pin.'),
    'phototransistor': ('Phototransistor', 'Input', 6, 'Lets more current through when light falls on it. Used for the colour-mixing lamp.'),
    'tmp36': ('Temperature sensor TMP36', 'Input', 1, 'Gives 10 mV for every degree C, with 0.5 V at 0 degrees C.'),
    'tilt_sensor': ('Tilt sensor', 'Input', 1, 'A tiny ball inside closes the switch when the part stands up.'),
    'led_red': ('LED, red', 'Output', 8, 'Lights up when current flows from the long leg to the short leg. Always use a resistor.'),
    'led_green': ('LED, green', 'Output', 8, 'Same as the red LED, in green.'),
    'led_yellow': ('LED, yellow', 'Output', 8, 'Same as the red LED, in yellow.'),
    'led_blue': ('LED, blue', 'Output', 3, 'Same as the red LED, in blue. Needs a little more voltage.'),
    'led_white': ('LED, bright white', 'Output', 1, 'A very bright LED. Needs a resistor like the others.'),
    'led_rgb': ('LED, RGB', 'Output', 1, 'Three LEDs in one: mix red, green and blue with PWM to make any colour.'),
    'piezo_pkm22epp': ('Piezo capsule', 'Output', 1, 'Makes sounds with tone(), and can also feel a knock.'),
    'buzzer': ('Buzzer (12 mm)', 'Output', 0, 'A small buzzer used in older lessons. Not in the Starter Kit: the kit has the piezo.'),
    'servo_sm_s2309s': ('Servo motor', 'Output', 1, 'Turns its arm to an angle you choose, from 0 to 180 degrees.'),
    'dc_motor_280': ('DC motor', 'Output', 1, 'Spins fast. Needs a transistor or the H-bridge: never wire it straight to a pin.'),
    'lcd_jhd659': ('LCD screen (16 x 2)', 'Output', 1, 'Shows two lines of 16 letters. Uses the LiquidCrystal library.'),
    'colour_gels': ('Colour gels', 'Output', 3, 'See-through red, green and blue sheets that let only one colour of light through.'),
    'resistor': ('Resistor', 'Passive', 65, 'Limits current. The colour bands give its value; this one is 220 Ω.'),
    'capacitor_100uf': ('Capacitor 100 µF', 'Passive', 3, 'Stores a little charge to smooth the supply. The stripe marks the minus leg.'),
    'capacitor_electrolytic': ('Capacitor (larger can)', 'Passive', 0, 'A bigger electrolytic can used in the workbench. The kit has 100 µF ones.'),
    'diode_1n4007': ('Diode 1N4007', 'Passive', 5, 'Lets current go one way only. The silver band is the cathode.'),
    'bc547': ('Transistor BC547', 'Chip', 5, 'A small switch: a tiny current into the base controls a bigger one.'),
    'irf520': ('MOSFET IRF520', 'Chip', 2, 'A strong switch for motors. A voltage on the gate turns it on.'),
    'l293d': ('H-bridge L293D', 'Chip', 1, 'Drives a motor forwards and backwards from two Uno pins.'),
    'opto_4n35': ('Optocoupler 4N35', 'Chip', 1, 'Joins two circuits with light, so they never touch electrically.'),
    # set 3 (4.16): boards beyond the Starter Kit
    'arduino_nano': ('Arduino Nano', 'More boards', 0, 'The Uno\'s chip on a tiny board that plugs straight into a breadboard. Same code, same pins.'),
    'arduino_mega2560': ('Arduino Mega 2560', 'More boards', 0, 'A big brother of the Uno with 54 digital pins and 16 analog inputs, for robots and 3D printers.'),
    'esp32_devkitc': ('ESP32 DevKitC', 'More boards', 0, 'A fast 3.3 V board with Wi-Fi and Bluetooth built in. Never put 5 V on its pins.'),
    'raspberry_pi_pico': ('Raspberry Pi Pico', 'More boards', 0, 'A low-cost 3.3 V board with two cores. Program it in MicroPython or C.'),
}

def load(name):
    return json.load(open(os.path.join(HERE, name), encoding='utf-8'))

set1, set2, set3 = load('manifest-set1.json'), load('manifest-set2.json'), load('manifest-set3.json')
parts = []
# a later set can replace a part of an earlier one (4.17: the detailed Uno in set 3 replaces set 1's)
later = {pid: name for name, man in (('2', set2), ('3', set3)) for pid in man['parts']}
for set_name, man in (('1', set1), ('2', set2), ('3', set3)):
    for pid, m in man['parts'].items():
        if later.get(pid, set_name) != set_name and set_name < later[pid]:
            continue
        if pid not in INFO:
            raise SystemExit('No catalogue entry for ' + pid)
        name, group, count, line = INFO[pid]
        src = m.get('source')
        if src is None:  # set 1 has no source record
            if pid == 'arduino_uno':
                src = {'status': 'DATASHEET', 'refs': ['Arduino-Uno-R3-A000066.pdf page 11: board 68.58 x 53.34 mm, holes at (13.97, 2.54), (15.24, 50.80), (66.04, 7.62), (66.04, 35.56). Checked 1 Dec 2026.']}
            else:
                src = {'status': 'ESTIMATED', 'refs': ['Set 1 model (make-parts.mjs): typical sizes for this part.']}
        main = (m.get('nominal') or m.get('checks') or [None])[0]
        if main and 'sizeMm' in main: main = {'what': main['what'], 'mm': main['sizeMm']}
        elif main: main = {'what': main['what'], 'mm': main['expectMm']}
        if main: main['what'] = main['what'].split(' (')[0].replace('incl.', 'including').replace('one gel', 'gel')
        parts.append({
            'id': pid, 'file': m['file'], 'name': name, 'group': group, 'inKit': count, 'line': line,
            'status': src['status'], 'sources': src['refs'], 'sizeMm': m['sizeMm'], 'main': main,
            'legs': [l['name'] for l in m.get('legs', [])], 'notes': m.get('notes', ''), 'set': set_name,
            'bytes': os.path.getsize(os.path.join(ROOT, 'site', 'v3', 'parts', m['file'])), 'triangles': m['triangles'],
        })
missing = set(INFO) - {p['id'] for p in parts}
if missing:
    raise SystemExit('Catalogue lists parts with no model: ' + ', '.join(sorted(missing)))
order = ['Board', 'Power', 'Wiring', 'Input', 'Output', 'Passive', 'Chip', 'More boards']
parts.sort(key=lambda p: (order.index(p['group']), list(INFO).index(p['id'])))
for p in parts:
    if not os.path.exists(os.path.join(ROOT, 'site', 'v3', 'parts', p['file'])):
        raise SystemExit('Missing model file ' + p['file'])
out = {'kit': 'Arduino Starter Kit (K000007)', 'units': 'mm', 'groups': order,
       'statusKey': {'DATASHEET': 'Sizes read from the maker\'s datasheet', 'KIT-NOTES': 'Sizes from Arduino\'s own part sheets', 'ESTIMATED': 'Typical sizes; not yet measured'},
       'parts': parts}
open(OUT, 'w', encoding='utf-8').write(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
print('parts.json', len(parts), 'parts', sum(1 for p in parts if p['status'] == 'DATASHEET'), 'from datasheets')
