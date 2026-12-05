/* TEACHER ONLY: fault keys for The Step Up (Year 8 Term 4, micro:bit to Arduino Uno bridge). Built into teacher.html only. */
window.TEACHER = {
  c1: { fault: 'Missing semicolon after digitalWrite(13, HIGH).', plant: 'Delete the ; at the end of line 5 of the blink sketch.', symptoms: 'Compile error naming the next line.', hints: ['Which line does the error name?', 'Check that line and the one before.', 'Every statement ends with ;'] },
  c2: { fault: '10 kΩ resistor instead of 220 Ω.', plant: 'Swap the LED resistor for a 10 kΩ (brown, black, orange).', symptoms: 'LED barely visible.', hints: ['Read the bands.', 'Measure it.', 'Work out the current.'] },
  c3: { fault: 'Charge-only USB cable.', plant: 'Swap the data cable for a thin charge-only cable (label it on the back for you).', symptoms: 'No port appears.', hints: ['Does the board light up?', 'Try a known good cable.', 'Use a data cable.'] },
  c4: { fault: 'LDR divider resistor tied to 5V instead of GND.', plant: 'Move the free end of the 10 kΩ divider resistor from GND to 5V.', symptoms: 'A0 reads 1023 always.', hints: ['Measure A0 with a meter.', 'Where do both ends go?', 'One end to 5V, one to GND.'] },
  c5: { fault: 'Potentiometer outer legs swapped.', plant: 'Swap the 5V and GND wires on the knob outer legs.', symptoms: 'Dimmer works backwards.', hints: ['Print the raw reading.', 'Which way does it run?', 'Swap legs or reverse map.'] },
  c6: { fault: 'Motors and Uno share one small 9 V battery.', plant: 'Run the Uno and the motor shield from one 9 V battery for a short test, wheels off the table, teacher present.', symptoms: 'Uno resets when motors start.', hints: ['Measure the battery during a start.', 'Print a message in setup.', 'Separate packs, GNDs joined.'] },
};
