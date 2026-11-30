// © 2026 Parminder Singh. All rights reserved.
// USB link to a real Arduino, using the browser's Web Serial (Chrome and Edge on a computer or Chromebook).
// It is a serial monitor: it shows what the board prints with Serial.println, and sends lines to the board.
// It does not upload programs: use the Arduino IDE for that. Nothing is sent anywhere except to the board.
/** The parts of the browser's Web Serial that the studio uses. */
interface SerialPortLike { readable: ReadableStream<Uint8Array> | null; writable: WritableStream<Uint8Array> | null; open(o: { baudRate: number }): Promise<void>; close(): Promise<void> }
interface SerialLike { requestPort(): Promise<SerialPortLike>; addEventListener?(type: string, f: (e: Event & { port?: SerialPortLike }) => void): void }
type SerialNavigator = Navigator & { serial?: SerialLike };
interface SerialState { supported: boolean; open: boolean; lines: number; bytes: number }
interface SerialOptions { onLine?: (line: string) => void; onState?: (s: SerialState & { msg: string }) => void; serial?: SerialLike | null }
export function serialSupported() { return typeof navigator !== 'undefined' && 'serial' in navigator; }

export function startSerial({ onLine = () => {}, onState = () => {}, serial = (typeof navigator !== 'undefined' ? (navigator as SerialNavigator).serial : null) }: SerialOptions = {}) {
  let port: SerialPortLike | null = null, reader: ReadableStreamDefaultReader<Uint8Array> | null = null, writer: WritableStreamDefaultWriter<Uint8Array> | null = null, keep = false, lines = 0, bytes = 0;
  const state = (): SerialState => ({ supported: !!serial, open: !!port, lines, bytes });
  const tell = (msg: string) => onState({ ...state(), msg });

  async function readLoop() {
    const dec = new TextDecoder(); let buf = '';
    while (keep && port && port.readable) {
      reader = port.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          bytes += value.length; buf += dec.decode(value, { stream: true });
          let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).replace(/\r$/, ''); buf = buf.slice(i + 1); lines++; onLine(line); }
          if (buf.length > 2000) { lines++; onLine(buf); buf = ''; }   // a board printing with no line ends
        }
      } catch (e) { if (keep) tell('The board stopped answering: ' + ((e as Error).message || e)); }
      finally { try { reader.releaseLock(); } catch (e) {} reader = null; }
    }
  }
  async function connect(baud: number | string = 9600) {
    if (!serial) { tell('This browser cannot talk to USB boards. Use Chrome or Edge on a computer.'); return false; }
    if (port) await disconnect();
    try {
      port = await serial.requestPort();           // the browser shows its own list of boards; the user picks one
      await port.open({ baudRate: +baud || 9600 });
    } catch (e) {
      port = null;
      tell(/No port selected/i.test((e as Error).message || '') ? 'No board was chosen.' : /already open|in use|Failed to open/i.test((e as Error).message || '') ? 'That board is busy. Close the Arduino IDE Serial Monitor, then try again.' : 'Could not open the board: ' + ((e as Error).message || e));
      return false;
    }
    keep = true; lines = 0; bytes = 0; readLoop();
    tell('Connected at ' + (+baud || 9600) + ' baud. Waiting for the board to print.');
    return true;
  }
  async function send(text: unknown) {
    if (!port || !port.writable) { tell('Connect a board first.'); return false; }
    try { writer = port.writable.getWriter(); await writer.write(new TextEncoder().encode(String(text) + '\n')); return true; }
    catch (e) { tell('Could not send: ' + ((e as Error).message || e)); return false; }
    finally { try { writer && writer.releaseLock(); } catch (e) {} writer = null; }
  }
  async function disconnect() {
    keep = false;
    try { reader && await reader.cancel(); } catch (e) {}
    try { port && await port.close(); } catch (e) {}
    port = null; tell('Disconnected.');
  }
  if (serial && serial.addEventListener) serial.addEventListener('disconnect', (e) => { if (port && ((e.target as unknown) === port || e.port === port)) { keep = false; port = null; tell('The board was unplugged.'); } });
  return { connect, send, disconnect, state };
}
