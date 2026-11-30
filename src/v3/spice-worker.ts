// Runs ngspice (WebAssembly, 20 MB) off the main thread, so the page never freezes while a circuit is solved.
// Loaded only when the first part is connected on the breadboard.
import { Simulation } from './vendor/eecircuit-engine.mjs';
let sim: Simulation | null = null, chain: Promise<void> = Promise.resolve();
self.onmessage = (e: MessageEvent<{ id: number; netlist: string }>) => {
  const { id, netlist } = e.data;
  chain = chain.then(async () => {
    try {
      if (!sim) { sim = new Simulation(); await sim.start(); }
      sim.setNetList(netlist);
      const r = await sim.runSim();
      self.postMessage({ id, ok: true, result: { data: r.data.map(d => ({ name: d.name, values: [typeof d.values[0] === 'number' ? d.values[0] : d.values[0] && d.values[0].real] })) } });
    } catch (err) { self.postMessage({ id, ok: false, error: String((err && (err as Error).message) || err) }); }
  });
};
