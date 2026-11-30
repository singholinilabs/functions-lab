// Types for avr-runner.js until that file moves to TypeScript (step 3b). Delete this file then.
import type { ChipSnap } from './types';
export function parseHex(text: string): { bytes: Uint8Array; size: number };
export function pinOf(n: number): { port: 'B' | 'C' | 'D'; bit: number };
export class UnoRunner {
  constructor(hexText: string);
  size: number;
  readonly millis: number;
  setAnalog(channel: number, volts: number): void;
  setInput(pin: number, high: boolean): void;
  serialIn(text: string): void;
  run(ms: number): void;
  snapshot(): ChipSnap;
}
