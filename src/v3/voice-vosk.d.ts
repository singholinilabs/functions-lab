// Types for voice-vosk.js until that file moves to TypeScript. Delete this file then.
/** The loaded offline voice model. rec is the Vosk recogniser (its own types are not known here). */
export interface Voice { rec: unknown; sampleRate: number; feed(float32: Float32Array, rate?: number): void }
export function loadVoice(options?: { libUrl?: string; modelUrl?: string; sampleRate?: number; onResult?: (text: string, conf: number) => void; onPartial?: (text: string) => void }): Promise<Voice>;
export function startMic(voice: Voice): Promise<{ stop(): void }>;
