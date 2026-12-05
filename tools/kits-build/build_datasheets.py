#!/usr/bin/env python3
"""Builds site/kits/datasheets.json: links to the makers' datasheets for every part in parts.json, with the date checked.
Links only. No PDFs are stored in the repo. Run: python3 tools/kits-build/build_datasheets.py [--check]
(c) 2026 Parminder Singh. All rights reserved."""
import json, pathlib, sys
root = pathlib.Path(__file__).resolve().parents[2]
parts = json.load(open(root / 'site/v3/parts/parts.json', encoding='utf-8'))['parts']
T = '2026-12-05'
MAKER = 'The maker owns the datasheet. We link to it and do not copy it.'
# Only parts whose maker page was opened or found in search on T are listed here. Everything else is written as not checked.
C = {
 'arduino_uno': dict(owner='Arduino', title='Arduino UNO R3 datasheet (A000066)', url='https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf',
   dims='Board 68.6 x 53.4 mm (retailer listings quote this; the datasheet has an outline drawing).',
   verdict='Width matches. Model length is 6.2 mm more than the board, which is plausible for the USB-B and power jacks overhanging, but it was not checked against the outline drawing.'),
 'tmp36': dict(owner='Analog Devices', title='TMP35/TMP36/TMP37 datasheet', url='https://www.analog.com/en/products/tmp36.html',
   dims='TO-92 outline shows a body about 4.3 to 5.3 mm across and leads at least 12.70 mm long.',
   verdict='Model is 5.58 mm wide, a little over the 5.33 mm shown. Review.'),
 'bc547': dict(owner='onsemi', title='BC546/BC547/BC548 datasheet', url='https://www.onsemi.com/pdf/datasheet/bc546-d.pdf',
   dims='TO-92 body about 4.58 x 3.86 mm (Fairchild drawing of the same part); Arrow lists max 5.2 x 4.19 x 5.33 mm.',
   verdict='Model depth 3.815 mm matches. Model width 5.58 mm is about 1 mm wider than the body. Review. Note: onsemi marked the BC547B ordering part discontinued on 2026-02-13, so the kit may ship another maker\'s BC547.'),
 'l293d': dict(owner='Texas Instruments', title='L293, L293D datasheet (SLRS008D)', url='https://www.ti.com/lit/gpn/l293d',
   dims='PDIP-16 (NE) body 19.80 x 6.35 mm nominal.',
   verdict='Model length is 0.7 mm more than nominal and 7.87 mm wide against a 6.35 mm body (may include the lead shoulders). Review.'),
 'opto_4n35': dict(owner='Vishay', title='4N35, 4N36, 4N37, 4N38 datasheet', url='https://www.vishay.com/docs/83717/4n35x.pdf',
   dims='DIL300-6 package: about 8.6 to 8.8 mm long, 6.5 mm wide, 3.5 mm high (from a datasheet page copy and a retailer listing). Not read from the Vishay PDF itself.',
   verdict='Model is 9.3 mm long and 7.87 mm wide. Review against the Vishay PDF.'),
 'esp32_devkitc': dict(owner='Espressif', title='ESP32-DevKitC V4 user guide (reference board)', url='https://documentation.espressif.com/esp-dev-kits/en/latest/esp32/esp32-devkitc/user_guide.html',
   dims='Not found. Espressif\'s DevKitC V4 uses a micro-USB port and is not the 38-pin USB-C board chosen for Year 10.',
   verdict='Cannot be checked from Espressif\'s guide. Needs the real board\'s maker drawing or a caliper measure of the actual 38-pin board.'),
 'raspberry_pi_pico': dict(owner='Raspberry Pi', title='Raspberry Pi Pico 2 W datasheet', url='https://pip-assets.raspberrypi.com/categories/1088-raspberry-pi-pico-2-w/documents/RP-008304-DS-2-pico-2-w-datasheet.pdf',
   dims='21 x 51 mm; Mouser lists the Pico 2 as 51.3 x 21.0 x 3.9 mm.',
   verdict='Width matches. Model is 0.6 mm longer. The model id is raspberry_pi_pico, so check it is the Pico 2 W and not the original Pico.',
   licence='Raspberry Pi datasheets carry a Creative Commons BY-ND 4.0 notice. Link only; do not edit or redistribute.'),
}
KIT = dict(owner='Arduino (via a supplier)', title='K000007 starter kit datasheet', url='https://cpc.farnell.com/arduino/k000007/starter-kit-arduino-with-uno-board/dp/SC12835',
   note='Farnell lists a K000007 datasheet on this page. An Arduino page for it was not found on 2026-12-05. Retailer text lists 10 push buttons, 1 temperature sensor, 1 tilt sensor, 1 LCD 16x2, 29 LEDs, 1 DC motor, 1 servo, 1 piezo, 1 H-bridge, 5 BC547, 2 IRF520, which matches parts.json inKit. Do not use K000007_R4 (UNO R4 WiFi): https://docs.arduino.cc/resources/datasheets/K000007_R4-datasheet.pdf')
rows = []
for p in parts:
    c = C.get(p['id'])
    r = dict(id=p['id'], name=p['name'], status=p['status'], in_kit=p.get('inKit', 0), model_sizeMm=p['sizeMm'])
    if c:
        r.update(checked=T, owner=c['owner'], title=c['title'], url=c['url'], datasheet_dims=c['dims'], size_verdict=c['verdict'],
                 licence=c.get('licence', MAKER))
    else:
        r.update(checked=None, note='Not checked yet. No datasheet link recorded.')
    rows.append(r)
out = dict(version=1, updated=T,
  note='Links to makers\' datasheets for the parts in site/v3/parts/parts.json. No PDFs are stored here. A part listed as checked had its maker page found on the date shown; "size_verdict" compares the datasheet size with the 3D model size and is a hint for review, not a measurement. parts.json was NOT changed.',
  kit=KIT, parts=rows)
text = json.dumps(out, indent=1, ensure_ascii=False) + '\n'
f = root / 'site/kits/datasheets.json'
if '--check' in sys.argv: sys.exit(0 if f.exists() and f.read_text(encoding='utf-8') == text else 1)
f.write_text(text, encoding='utf-8')
est = [p['id'] for p in parts if p['status'] == 'ESTIMATED']
chk = [r['id'] for r in rows if r['checked']]
print('parts', len(rows), '| ESTIMATED', len(est), '| checked', len(chk), '| ESTIMATED and checked', len([i for i in est if i in chk]))
