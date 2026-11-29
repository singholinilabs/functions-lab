# Function Machines Studio: what each gesture does

Open the guide inside the app with the "?" on the dark box (bottom left) or "Gesture guide".
The card for whatever you are doing lights up green, so you can see what the camera understood.

## Right hand: the pointer
| Do this | What happens |
|---|---|
| 🖐 Open hand or ☝️ point | Moves the green ring. The ring follows the top of your palm, not your fingertips. |
| 🤏 Touch thumb tip to index tip, other three fingers open (like OK), let go | Click (tabs, buttons, Run). |
| 🤏 Pinch and keep pinching while you move | Drag: a slider, a part, a wire end. Open your fingers to drop. |

## Left hand: scrolling and modes
| Do this | What happens |
|---|---|
| 🖐 Open hand | Rest. Nothing happens. |
| ✊ Fist, move up or down | Scroll the page. If the ring is on the oscilloscope or workbench: turn it. |
| ✌️ Two fingers, hold 1 second | Open or close the big AR workbench. |
| 👍 Thumb up, hold 1 second | Reading mode on or off. When on, look down to read down, look up to read up. |
| 🤏 Pinch while the right hand holds a part | Turn the part. |

## Both hands
| Do this | What happens |
|---|---|
| 🤏🤏 Both pinch, move apart or together | Zoom the workbench in or out. |

## Standing back (whole body)
| Do this | What happens |
|---|---|
| Point with your right arm | Moves the ring. Hold still about 1.3 s to click (the ring fills up). |
| Left hand above your head | Scroll up. |
| Left arm straight out to the side | Scroll down. |
| Both hands up | Help. |

## Voice (offline, nothing leaves the computer)
Say: scroll down, scroll up, top, missions, free build, machines, board specs, quiz, help, run, stop, click,
open workbench, close workbench, zoom in, zoom out, turn left, turn right, reset view, reset bench,
reading mode on, reading mode off, what can I say. Tick "studio first" to make it say-"studio"-then-command in a noisy room.

## Make it fit your hand (do this once per student, takes 10 seconds)
Press "Fit gestures to my hand" and follow the three prompts: open hand, pinch, then move your hand to all four corners.

## If a gesture misfires (please report it like this)
Open the dark box "What the camera understands" and the Gesture guide. For each problem, write one line:

| What I did | What the box said (Right / Left) | What happened | Room light | Distance from camera |
|---|---|---|---|---|
| Left fist, moved down | Left: fist: scroll / turn | Page did not scroll | Bright | About 50 cm |

Also click the Doctor pill and press "Save report". Send both. The numbers to tune are in hand-tracking.js
(DEFAULT_PROFILE, FRAMES_ON) and the scroll speed in the studio page (search for "small shakes of the fist").

## Rules worth knowing (v3.2)
- A pinch only counts with the other three fingers open. A closed hand is a fist, never a click.
- Left fist scrolls the page. It turns the workbench or the 3D scope only while your right hand's ring is on it.
- Keep hands about 40 to 70 cm from the camera, with light on your hands and not behind you.

## One hand does everything (the default since 29 Nov, evening)
Switch: Controls, Hands, "One hand does everything". It is faster because the camera looks for one hand only.

| Do this with either hand | What happens |
|---|---|
| 🖐 Open hand or ☝️ point | Moves the ring. |
| 🤏 Thumb tip on index tip, other fingers open | Click. Keep pinching and move to drag. |
| ✊ Fist, then move up or down | Scrolls the page. |

Turn the switch off for the two-hand gestures in the tables above (zoom with both hands, turn a part).
