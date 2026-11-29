// Shared shapes used across the studio. Types only: this file produces no JavaScript.

/** A point in the camera picture, 0 to 1 across and down. z is depth when the model gives it. */
export interface Point { x: number; y: number; z?: number; visibility?: number }
/** The 21 hand points from the hand model (0 is the wrist, 4 the thumb tip, 8 the index tip). */
export type Landmarks = Point[];
export type Side = 'left' | 'right';
export interface HandFlags { fist: boolean; pinched: boolean }

/** Face model signals by name, each 0 to 1 (for example eyeBlinkLeft, jawOpen). */
export type Shapes = Record<string, number>;
export interface HeadPose { pitch: number; yaw: number; x: number; y: number; size: number }
export interface Expressions { smile: boolean; puzzled: boolean; surprised: boolean; eyesClosed: boolean }
export interface BodyInfo { shoulderWidth: number; far: boolean; pointer: Point | null; leftUp: boolean; leftOut: boolean; bothUp: boolean }
export type EyeDirection = 'left' | 'right' | 'up' | 'down' | 'centre' | 'closed';

/** One part on the breadboard. For an LED, legs[0] is the long leg (+). */
export interface Part { id: string; kind: 'wire' | 'resistor' | 'capacitor' | 'led' | string; legs: [string | null, string | null]; ohms?: number; farads?: number; [extra: string]: unknown }
/** Voltage on each Arduino header pin, for example { 'H:5V': 5, 'H:GND': 0 }. */
export type Sources = Record<string, number>;
export interface LedState { lit: boolean; brightness: number; mA: number; msg: string; burnt?: boolean }
export interface CapState { charged: boolean; msg: string }
export interface EvalResult { short: boolean; leds: Record<string, LedState>; caps: Record<string, CapState>; messages: string[] }

/** The part of the camera picture that covers the whole screen (shares of the picture). */
export interface Box { x0: number; x1: number; y0: number; y1: number }
/** Calibration for one student's hand. */
export interface Profile { v?: number; pinchOn: number; pinchOff: number; box: Box }
/** Hand feel settings. pos is the ring position kept for trackpad mode. */
export interface Tune { speed: number; steady: number; clutch: boolean; pos?: Point }
export type Finger = 'index' | 'middle' | 'ring' | 'pinky';
export type RawGesture = 'pinch' | 'fist' | 'thumbsUp' | 'victory' | 'point' | 'open' | 'other';
/** One hand as the model reports it for one frame. */
export interface Detection { lm: Landmarks; world?: Landmarks | null; label: string; score?: number }
/** One hand followed over time, with a steady left or right. */
export interface Track { id: number; votes: number[]; side: Side | null; born: number; wrist: Point; lm: Landmarks; world: Landmarks | null; seen: number; conf: number }

/** What buildNetlist returns: a SPICE netlist, or the reason there is none. */
export type Built = { netlist: string; leds: string[]; pins: string[]; probes: Record<string, string | null>; reason?: undefined } | { netlist: null; reason: 'short' | 'empty'; leds?: undefined; pins?: undefined; probes?: undefined };
export interface RealLed { mA: number | null; volts: number | null }
/** Measured values read back from the SPICE answer. */
export interface Real { leds: Record<string, RealLed>; pins: Record<string, number | null>; probes: Record<string, number | null> }
/** The answer from the SPICE engine (eecircuit-engine runSim). */
export interface SimResult { data?: { name: string; values: (number | { real: number })[] }[] }
