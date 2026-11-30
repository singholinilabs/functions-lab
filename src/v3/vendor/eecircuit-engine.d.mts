// Types for the vendored eecircuit-engine (ngspice in WebAssembly). Only the parts the studio uses.
import type { SimResult } from '../types';
export class Simulation {
  start(): Promise<void>;
  setNetList(netlist: string): void;
  runSim(): Promise<Required<SimResult>>;
}
