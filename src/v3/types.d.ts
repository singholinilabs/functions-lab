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

/** One Arduino pin as the emulated chip reports it. duty is the share of the time it was high (PWM brightness). */
export interface PinSnap { pin: number; mode: string; high: boolean; duty: number; pwm: boolean; /** 4.16: length of the last whole HIGH pulse in this report, in microseconds (0 if none ended) */ pulseUs?: number }
/** What the emulated chip did since the last report. */
export interface ChipSnap { ms: number; pins: PinSnap[]; serial: string }
/** Messages the page sends to the emulated chip (avr-worker). */
export type ChipCommand = { type: 'load'; hex: string; analog?: Record<string, number>; inputs?: Record<string, boolean> } | { type: 'analog'; channel: number; volts: number } | { type: 'input'; pin: number; high: boolean } | { type: 'serial'; text: string } | { type: 'stop' };
/** One problem the compiler found: the student's line number, the compiler's words, and a plain-words hint when one is known. */
export interface CompileProblem { line: number; column: number; message: string; hint?: string }
/** What the page asks compile-worker for. */
export interface CompileRequest { type: 'compile'; id: number; code: string }
/** The answer to one compile. reason: 'code' = a mistake in the sketch, 'too-big' = does not fit on the Uno, 'load' = the compiler files could not be fetched. */
export type CompileDone =
  | { type: 'done'; id: number; ok: true; hex: string; flash: number; ram: number; ms: number; reused: boolean }
  | { type: 'done'; id: number; ok: false; reason: 'code'; problems: CompileProblem[]; text: string }
  | { type: 'done'; id: number; ok: false; reason: 'too-big'; flash: number; ram: number; text: string }
  | { type: 'done'; id: number; ok: false; reason: 'load' | 'internal'; text: string };
/** What compile-worker posts back: download progress while the compiler loads, then the answer. */
export type CompileReply = { type: 'progress'; id: number; loaded: number; total: number } | CompileDone;

/** One change of a pin on the instrument history: time in ms and level 0 to 1. */
export interface PinSample { t: number; v: number }
/** Instrument history by pin number. */
export type PinHistory = Record<number, PinSample[] | undefined>;

/** One line of the activity log or of a report. t is the time (ISO text), type says what happened. */
export interface LogEvent { t: string; type: string; [extra: string]: unknown }
/** The activity log (studio-activity), as the rest of the page uses it. */
export interface Activity {
  log(type: string, data?: Record<string, unknown>): void;
  actor(who: string): void;
  save(): void;
  onEvent(f: (e: LogEvent) => void): void;
  count(): number;
  isOn(): boolean;
  setOn(v: unknown): void;
  clear(): void;
  text(): string;
  download(): void;
}
/** The agreement screen on the public site (set by a script in the page head). */
export interface Agreement { version: string; need: boolean; agreed(): boolean; accept(): void; reset(): void }
declare global {
  interface Window { FMAgree?: Agreement; FMActivity?: Activity; FMModal?: { open(el: HTMLElement): void; close(el: HTMLElement): void; reapply(): void } }
}

/** A spoken command the studio understood. dir, tab and on are set only for the actions that use them. */
export interface VoiceCommand { action: string; dir?: number; tab?: string; on?: boolean }

/** One running average kept by window.FMPerf (set by a script in the page head). */
export interface PerfEntry { n: number; max: number; ring: number[] }
export interface PerfStore { add(name: string, ms: number): void; get(): Record<string, PerfEntry | undefined>; reset(): void }
/** Health numbers from the hand tracker (session.stats() in studio-gestures). */
export interface CamStats { rebuilding?: boolean; rebuilds?: number; rebuildWhy?: string; oneHand: boolean; engine: string; delegate: string; timing: ModelTiming | null; gpu: string; skipped: number; trackWidth: number; face: string; body: string; frames: number; fps: number; handMs: number; lastFrameAt: number; errors: number; load: string; camera: string; focus?: string | null; bodyHz?: number; handHz?: number; bodyRuns?: number; handRuns?: number; running?: boolean; video?: number; /** 4.20 */ camFps?: number; luma?: number; boost?: { mode: string; supported: boolean; active: boolean; exposureMs: number | null; baseFps: number | null; boostFps: number | null; why: string }; /** 6 Dec H7: a light test is running */ probing?: boolean }
/** How long the hand model took on the graphics card and on the processor (ms), where each was timed. */
export interface ModelTiming { GPU: number | null; CPU: number | null }
export interface FaceCategory { categoryName: string; score: number }
/** The face as the camera models report it: 478 points and the named face signals. */
export interface FaceFrame { landmarks: Landmarks; blendshapes: FaceCategory[] }
/** One answer from the camera models for one frame (from hand-worker, or from the page engine). */
export interface ModelResult { ms: number; hands?: Detection[]; face?: FaceFrame | null; pose?: Landmarks | null; poses?: Landmarks[]; /** 4.19: the body in metres (hips at 0), for which way it faces */ poseWorld?: Landmarks | null; posesWorld?: Landmarks[]; delegate?: string; timing?: ModelTiming | null; error?: string; dead?: boolean }
/** One hand as the page receives it on every frame. pointer is 0 to 1 across the screen, palm is mirrored 0 to 1. */
export interface SeenHand { side: Side; id: number; lm: Landmarks; anchor: Point; pinched: boolean; fist: boolean; pointer: Point; palm: Point; [extra: string]: unknown }
export interface SeenHands { right: SeenHand | null; left: SeenHand | null }
/** Raw answers of MediaPipe tasks-vision, and the parts of its classes the studio uses. */
export interface HandModelResult { landmarks?: Landmarks[]; worldLandmarks?: Landmarks[]; handedness?: FaceCategory[][]; handednesses?: FaceCategory[][] }
export interface FaceModelResult { faceLandmarks?: Landmarks[]; faceBlendshapes?: { categories?: FaceCategory[] }[] }
export interface PoseModelResult { landmarks?: Landmarks[]; worldLandmarks?: Landmarks[] }
export interface VisionTask<R> { detectForVideo(image: HTMLVideoElement | ImageBitmap, timeMs: number): R; close(): void; setOptions?(options: object): Promise<void> }
export interface VisionTaskClass<R> { createFromOptions(fileset: unknown, options: object): Promise<VisionTask<R>> }
export interface VisionLib { FilesetResolver: { forVisionTasks(path: string): Promise<unknown> }; HandLandmarker: VisionTaskClass<HandModelResult>; FaceLandmarker: VisionTaskClass<FaceModelResult>; PoseLandmarker: VisionTaskClass<PoseModelResult> }
/** window.FMHands: what the page shares about the hand ring (set in index.html). */
export interface HandsApi {
  tune(): { speed: number; steady: number; clutch: boolean };
  setTune(patch: Partial<Tune>): void;
  feed(hands: unknown): void;
  profile(): Profile | null;
  stats(): CamStats | null;
  seen(): boolean;
  state(): { x: number; y: number; pinch: boolean; mode: string | null; [extra: string]: unknown };
}
declare global {
  interface Window { FMPerf?: PerfStore; FMHands?: HandsApi; FMTest?: unknown; FMReady?: boolean; FMDoctor?: unknown; FMChrome?: import("./studio-chrome").Chrome | null; FMProjects?: import("./studio-projects").ProjectsApi; FMChipSchool?: ReturnType<typeof import("./studio-chipschool").startChipSchool>; FMDance?: import("./studio-dance").DanceApi | null; FMCrowd?: number; FMDanceOpen?: () => Promise<void>; FMS_AI_RELAY?: string; FMS_COLLECTOR?: string; __fmsNoTelemetry?: boolean;
    /** Set by the install bar script in index.html. */ FMInstall?: { show(): void; canPrompt(): boolean };
    /** Set by the saved-copy script in index.html once sw.js is registered. */ FMOffline?: { reg: ServiceWorkerRegistration } }
}

/** The Arduino pins as the step-by-step teaching run keeps them (studio-app). Keys are pin numbers. */
export interface BoardState { mode: Record<number, string | undefined>; out: Record<number, string | undefined>; duty: Record<number, number | null | undefined>; [extra: string]: unknown }
/** A snapshot from window.FMStudio.state(). */
export interface StudioState { board: BoardState; [extra: string]: unknown }
/** window.FMStudio: what studio-app shares with the rest of the page. */
export interface StudioApi { quizKey(): string[]; state(): StudioState; code(): string; lint(): string[]; lab(): unknown; labView(): string; labPos(key: string): unknown; trace(ids: string[]): unknown; wiring(): unknown; lastFeedback?: string }
declare global {
  interface Window { FMStudio?: StudioApi; instHist?: Record<number, { t: number; v: number }[]>; instNow?: () => number }
}
