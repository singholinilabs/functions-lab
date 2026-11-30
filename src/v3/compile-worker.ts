// The Arduino compiler inside the app. This worker loads the avr-gcc WebAssembly files in vendor/avr-gcc (GNU GCC and
// binutils, separate programs under their own licences: see vendor/avr-gcc/SOURCES.md) and runs them on the student's code:
// C++ to assembly (cc1plus), assembly to machine code (as), link with the Arduino core (ld), then Intel HEX (objcopy).
// Nothing is loaded until the first compile is asked for. The files are used exactly as released; they are not changed.
import { preprocess, librariesUsed, readProblems, problemsText, tooBigText, UNO_FLASH, UNO_RAM } from './sketch-prep.js';
import type { CompileReply, CompileRequest } from './types';

interface ToolFS { mkdirTree(path: string): void; writeFile(path: string, data: Uint8Array | string): void; readFile(path: string): Uint8Array }
interface Tool { FS: ToolFS; callMain(args: string[]): number }
interface ToolOptions { thisProgram: string; print(line: string): void; printErr(line: string): void; instantiateWasm(imports: WebAssembly.Imports, done: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void): object }
type ToolFactory = (options: ToolOptions) => Promise<Tool>;
type ToolName = 'cc1plus' | 'as' | 'ld' | 'objcopy';
interface Manifest { toolchain: string; core: string; libraries: Record<string, { version: string; headers: string[]; archive: boolean }> }
interface Compiler { tools: Record<ToolName, { make: ToolFactory; module: WebAssembly.Module }>; files: Map<string, Uint8Array>; manifest: Manifest }
interface Ran { code: number; errors: string; out: Uint8Array | null }

const BASE = new URL('./vendor/avr-gcc/', import.meta.url);
/** Bytes fetched for the progress number: the four .wasm.gz files, sysroot.tar.gz and manifest.json of release v1. */
const DOWNLOAD_BYTES = 6232583;
// The flags the Arduino IDE gives avr-g++ for an Uno, written out for the compiler proper (the IDE's -flto is left out: these tools have none).
const CC_FLAGS = ['-quiet', '-imultilib', 'avr5', '-D__AVR_ATmega328P__', '-D__AVR_DEVICE_NAME__=atmega328p', '-DF_CPU=16000000L', '-DARDUINO=10819', '-DARDUINO_AVR_UNO', '-DARDUINO_ARCH_AVR',
  '-I/arduino/core', '-I/arduino/variant', '-mn-flash=1', '-mno-skip-bug', '-mmcu=avr5', '-Os', '-w', '-std=gnu++11', '-fpermissive', '-fno-exceptions', '-fno-rtti', '-fno-enforce-eh-specs',
  '-ffunction-sections', '-fdata-sections', '-fno-threadsafe-statics', '-Wno-error=narrowing'];
const isLinkInput = (path: string) => /\.(a|o)$/.test(path) || path.includes('/ldscripts/');

const post = (m: CompileReply) => self.postMessage(m);

/** A tar file's contents: path to bytes. */
function untar(buf: Uint8Array) {
  const files = new Map<string, Uint8Array>(), dec = new TextDecoder();
  const text = (from: number, to: number) => { const s = dec.decode(buf.subarray(from, to)); const z = s.indexOf('\0'); return z < 0 ? s : s.slice(0, z); };
  for (let at = 0; at + 512 <= buf.length;) {
    const name = text(at, at + 100); if (!name) break;
    const size = parseInt(text(at + 124, at + 136).trim() || '0', 8), kind = buf[at + 156], prefix = text(at + 345, at + 500);
    if (kind === 48 || kind === 0) files.set((prefix ? prefix + '/' : '') + name, buf.subarray(at + 512, at + 512 + size));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}
/** Bytes the program takes on the chip, read from the linked file (ELF section table). */
function sizes(elf: Uint8Array) {
  const v = new DataView(elf.buffer, elf.byteOffset, elf.byteLength), table = v.getUint32(32, true), each = v.getUint16(46, true), count = v.getUint16(48, true), names = v.getUint32(table + v.getUint16(50, true) * each + 16, true);
  const size: Record<string, number> = {};
  for (let i = 0; i < count; i++) { let name = '', p = names + v.getUint32(table + i * each, true); while (elf[p]) name += String.fromCharCode(elf[p++]); size[name] = v.getUint32(table + i * each + 20, true); }
  return { flash: (size['.text'] || 0) + (size['.data'] || 0), ram: (size['.data'] || 0) + (size['.bss'] || 0) + (size['.noinit'] || 0) };
}

let loading: Promise<Compiler> | null = null;
function load(id: number) {
  let got = 0; const tell = (n: number) => { got += n; post({ type: 'progress', id, loaded: Math.min(got, DOWNLOAD_BYTES), total: DOWNLOAD_BYTES }); };
  // A .gz file is read as it arrives (for the progress number) and unzipped here. Some servers unzip it on the way: then it is used as it is.
  const bytes = async (name: string) => {
    const res = await fetch(new URL(name, BASE)); if (!res.ok || !res.body) throw new Error(`${name}: ${res.status}`);
    const parts: Uint8Array[] = []; let length = 0;
    for (const reader = res.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); length += value.length; tell(value.length); }
    const all = new Uint8Array(length); let at = 0; for (const p of parts) { all.set(p, at); at += p.length; }
    if (!(all[0] === 0x1f && all[1] === 0x8b)) return all;
    return new Uint8Array(await new Response(new Blob([all]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  };
  const tool = async (name: ToolName) => {
    const [imported, wasm]: [{ default: ToolFactory }, Uint8Array<ArrayBuffer>] = await Promise.all([import(new URL(name + '.mjs', BASE).href), bytes(name + '.wasm.gz')]);
    return { make: imported.default, module: await WebAssembly.compile(wasm) };
  };
  return (async (): Promise<Compiler> => {
    const [cc1plus, as, ld, objcopy, sysroot, manifest] = await Promise.all([tool('cc1plus'), tool('as'), tool('ld'), tool('objcopy'), bytes('sysroot.tar.gz'), bytes('manifest.json')]);
    return { tools: { cc1plus, as, ld, objcopy }, files: untar(sysroot), manifest: JSON.parse(new TextDecoder().decode(manifest)) as Manifest };
  })();
}

/** One run of one tool on a fresh copy of it (each copy can run once), with the files it needs put in its own small file system. */
async function run(c: Compiler, name: ToolName, args: string[], inputs: Record<string, Uint8Array | string>, wants: (path: string) => boolean, outFile: string): Promise<Ran> {
  let errors = ''; const { make, module } = c.tools[name];
  const t = await make({
    // The linker looks for its files beside "itself", so it is told it lives where the release was configured to live.
    thisProgram: '/sysroot/bin/avr-' + name, print: () => {}, printErr: (line) => { errors += line + '\n'; },
    instantiateWasm: (imports, done) => { WebAssembly.instantiate(module, imports).then(instance => done(instance, module)); return {}; },
  });
  for (const [path, data] of c.files) { if (!wants(path)) continue; const full = '/' + path; t.FS.mkdirTree(full.slice(0, full.lastIndexOf('/'))); t.FS.writeFile(full, data); }
  for (const [path, data] of Object.entries(inputs)) t.FS.writeFile(path, data);
  let code: number;
  try { code = t.callMain(args.slice()); }
  catch (e) { const status = (e as { status?: unknown } | null)?.status; if (typeof status !== 'number') throw e; code = status; }
  return { code, errors, out: code === 0 ? t.FS.readFile(outFile) : null };
}

async function compile(id: number, source: string): Promise<CompileReply> {
  const started = performance.now(), reused = !!loading;
  let c: Compiler;
  try { c = await (loading ??= load(id)); }
  catch (e) { loading = null; return { type: 'done', id, ok: false, reason: 'load', text: String((e as Error)?.message || e) }; }
  const fail = (r: Ran): CompileReply => { const problems = readProblems(r.errors, source); return { type: 'done', id, ok: false, reason: 'code', problems, text: problemsText(problems, r.errors) }; };
  const libs = librariesUsed(source, c.manifest.libraries);
  const cc = await run(c, 'cc1plus', [...CC_FLAGS, ...libs.map(l => '-I/arduino/libraries/' + l), '/sketch.cpp', '-o', '/sketch.s'], { '/sketch.cpp': preprocess(source) }, p => !isLinkInput(p), '/sketch.s');
  if (!cc.out) return fail(cc);
  const as = await run(c, 'as', ['-mmcu=avr5', '-mno-skip-bug', '-o', '/sketch.o', '/sketch.s'], { '/sketch.s': cc.out }, () => false, '/sketch.o');
  if (!as.out) return fail(as);
  // The release's linker does not find its default script by itself, so the script is named in full (it is the unchanged avr5 script).
  const ld = await run(c, 'ld', ['-m', 'avr5', '-T', '/sysroot/avr/lib/ldscripts/avr5.xn', '-Tdata', '0x800100', '--gc-sections', '-o', '/sketch.elf', '/sysroot/avr/lib/avr5/crtatmega328p.o', '/sketch.o',
    ...libs.filter(l => c.manifest.libraries[l].archive).map(l => `/arduino/libraries/${l}.a`), '/arduino/core.a',
    '-L/sysroot/lib/gcc/avr/7.3.0/avr5', '-L/sysroot/avr/lib/avr5', '--start-group', '-lgcc', '-lm', '-lc', '-latmega328p', '--end-group'], { '/sketch.o': as.out }, isLinkInput, '/sketch.elf');
  if (!ld.out) return fail(ld);
  const { flash, ram } = sizes(ld.out);
  if (flash > UNO_FLASH || ram > UNO_RAM) return { type: 'done', id, ok: false, reason: 'too-big', flash, ram, text: tooBigText(flash, ram) };
  const hex = await run(c, 'objcopy', ['-O', 'ihex', '-R', '.eeprom', '/sketch.elf', '/sketch.hex'], { '/sketch.elf': ld.out }, () => false, '/sketch.hex');
  if (!hex.out) return fail(hex);
  return { type: 'done', id, ok: true, hex: new TextDecoder().decode(hex.out), flash, ram, ms: Math.round(performance.now() - started), reused };
}

let queue: Promise<void> = Promise.resolve();   // one compile at a time
self.onmessage = (e: MessageEvent<CompileRequest>) => {
  const { id, code } = e.data;
  queue = queue.then(() => compile(id, code)).then(post, (err) => post({ type: 'done', id, ok: false, reason: 'internal', text: String((err as Error)?.message || err) }));
};
