// Gets a student's Arduino sketch ready for the compiler, the way the Arduino IDE does, and turns the compiler's
// answers into plain words. Pure code: no page, no worker, so it also runs in Node for the tests.
import type { CompileProblem } from './types';

/** The name the compiler sees for the student's code, so its messages can be found again. */
export const SKETCH_NAME = 'sketch.ino';
/** Flash left for a program on an Uno (32 KB minus the bootloader) and its RAM, in bytes. */
export const UNO_FLASH = 32256, UNO_RAM = 2048;

/** Comments, strings and characters replaced by spaces (same length, same lines), so a scan only sees code. */
export function blank(src: string) {
  let out = '', i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') { out += ' '; i++; } }
    else if (c === '/' && d === '*') { const e = src.indexOf('*/', i + 2), end = e < 0 ? n : e + 2; for (; i < end; i++) out += src[i] === '\n' ? '\n' : ' '; }
    else if (c === '"' || c === "'") {
      out += c; i++;
      while (i < n && src[i] !== c && src[i] !== '\n') { if (src[i] === '\\' && i + 1 < n && src[i + 1] !== '\n') { out += ' '; i++; } out += ' '; i++; }
      if (src[i] === c) { out += c; i++; }
    }
    else { out += c; i++; }
  }
  return out;
}

const NOT_A_TYPE = /^(if|else|for|while|switch|return|do|case|new|delete|sizeof|typedef|using|namespace|class|struct|union|enum|template|operator|public|private|protected|extern)$/;
const FUNCTION_HEAD = /^([A-Za-z_][\w\s*&:<>,\[\]]*?[\s*&])([A-Za-z_]\w*)\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)\s*(?:const)?$/;
export interface SketchFunction { line: number; name: string; proto: string }

/** Every function written at the top level of the sketch, with the line it starts on (first line is 1). */
export function findFunctions(src: string): SketchFunction[] {
  const code = blank(src), found: SketchFunction[] = [];
  let depth = 0, start = 0, line = 1, startLine = 1, directive = false, fresh = true;
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (c === '\n') { line++; if (directive && code[i - 1] !== '\\') { directive = false; start = i + 1; fresh = true; } continue; }
    if (directive) continue;
    if (depth === 0 && fresh && c === '#') { directive = true; continue; }
    if (depth === 0 && fresh && !/\s/.test(c)) { fresh = false; startLine = line; start = i; }
    if (c === '{') {
      if (depth === 0) {
        const m = FUNCTION_HEAD.exec(code.slice(start, i).replace(/\s+/g, ' ').trim());
        if (m && !m[1].split(/[\s*&]+/).some(w => NOT_A_TYPE.test(w)) && !/::\s*$/.test(m[1]) && !m[1].includes('=') && m[2] !== 'main') {
          const args = m[3].split(',').map(a => a.replace(/=.*$/, '').trim()).join(', ');   // a default value may be written only once: it stays on the function itself
          found.push({ line: startLine, name: m[2], proto: `${m[1].trim()} ${m[2]}(${args});` });
        }
      }
      depth++;
    }
    else if (c === '}') { depth = Math.max(0, depth - 1); if (depth === 0) { start = i + 1; fresh = true; } }
    else if (c === ';' && depth === 0) { start = i + 1; fresh = true; }
  }
  return found;
}

/** Sketch text to C++: Arduino.h in front, a prototype for every function just before the first one (so a function may
 *  be used above the place it is written, as in the Arduino IDE), and #line marks so messages keep the student's line numbers. */
export function preprocess(src: string) {
  const text = String(src).replace(/\r\n?/g, '\n'), fns = findFunctions(text), lines = text.split('\n');
  const head = `#include <Arduino.h>\n#line 1 "${SKETCH_NAME}"\n`;
  if (!fns.length) return head + text;
  const at = fns[0].line;
  return head + lines.slice(0, at - 1).join('\n') + (at > 1 ? '\n' : '') + fns.map(f => f.proto).join('\n') + `\n#line ${at} "${SKETCH_NAME}"\n` + lines.slice(at - 1).join('\n');
}

/** The libraries a sketch asks for with #include, out of the ones that come with the compiler. */
export function librariesUsed(src: string, libraries: Record<string, { headers: string[] }>) {
  const asked = new Set<string>();
  for (const m of String(src).matchAll(/^[ \t]*#[ \t]*include[ \t]*[<"]([^>"\n]+)[>"]/gm)) asked.add(m[1].trim());
  return Object.keys(libraries).filter(name => libraries[name].headers.some(h => asked.has(h)));
}

const HINTS: [RegExp, (m: RegExpExecArray, line: number, lineStart: boolean) => string][] = [
  [/^expected ';' before/, (_m, line, lineStart) => lineStart && line > 1 ? `A semicolon ; is missing. Look at the end of the line above (line ${line - 1}): the compiler only notices on the next line.` : 'A semicolon ; is missing just before this spot on the line.'],
  [/^expected '\)' before/, () => 'A closing bracket ) is missing.'],
  [/^expected '\}' (?:before|at end of input)/, () => 'A closing curly bracket } is missing. Every { needs its own }.'],
  [/^expected (?:declaration|unqualified-id) before '\}'/, () => 'There is one } too many, or a { is missing above.'],
  [/^'(\w+)' was not declared in this scope/, (m) => `The chip does not know the name ${m[1]}. Check the spelling and capital letters, or make the variable first.`],
  [/^'(\w+)' does not name a type/, (m) => `${m[1]} is not a kind of value the chip knows. Check the spelling, or add the #include line for its library.`],
  [/^(\S+): No such file or directory/, (m) => `The library file ${m[1]} is not in this studio. These are: Servo, Wire, SPI, EEPROM, SoftwareSerial, Adafruit_NeoPixel and HCSR04.`],
  [/^too (few|many) arguments to function '([^']+)'/, (m) => `${m[2].replace(/^.*\s(\w+)\(.*$/, '$1')} was given too ${m[1]} values inside its brackets.`],
  [/^(?:invalid conversion|cannot convert) /, () => 'A value of the wrong kind is used here, for example text where a number is needed.'],
  [/^(?:redefinition|redeclaration) of '([^']+)'/, (m) => `${m[1]} is made twice. Give one of them another name or remove it.`],
  [/^stray '\\(\d+)' in program/, () => 'There is a character here that code cannot use, often a curly quote or a symbol pasted from a document. Type it again on the keyboard.'],
  [/^missing terminating (["']) character/, (m) => `A piece of text was opened with ${m[1]} and never closed.`],
  [/^undefined reference to `([^']+)'/, (m) => /^(setup|loop)$/.test(m[1]) ? `Every Arduino program needs a ${m[1]}() function, and this one has none.` : `${m[1].replace(/\(.*$/, '')} is used but was never written.`],
];

/** The compiler's text as a list of problems with the student's line numbers and a plain-words hint where one is known.
 *  source: the student's code, used to tell whether a problem sits at the very start of its line. */
export function readProblems(text: string, source = ''): CompileProblem[] {
  const out: CompileProblem[] = [], lines = String(source).replace(/\r\n?/g, '\n').split('\n');
  for (const raw of String(text).split('\n')) {
    const at = /^(?:\S*sketch\.ino|\/sketch\.(?:cpp|o)):(\d+):(?:(\d+):)? (?:fatal )?(error|note): (.*)$/.exec(raw);
    const link = at ? null : /(undefined reference to `[^']+')/.exec(raw);
    const fatal = at || link ? null : /^(?:cc1plus|\S*ld): (?:fatal )?error: (.*)$/.exec(raw);
    if (at && at[3] === 'note') { const s = /^suggested alternative: '([^']+)'/.exec(at[4]); if (s && out.length) out[out.length - 1].hint = `Did you mean ${s[1]}? Check the spelling and capital letters.`; continue; }
    const line = at ? +at[1] : 0, column = at && at[2] ? +at[2] : 0, message = at ? at[4] : link ? link[1] : fatal ? fatal[1] : '';
    if (!message || out.some(p => p.line === line && p.message === message)) continue;
    const problem: CompileProblem = { line, column, message };
    for (const [re, hint] of HINTS) { const m = re.exec(message); if (m) { problem.hint = hint(m, line, !(lines[line - 1] || '').slice(0, Math.max(0, column - 1)).trim()); break; } }
    out.push(problem);
  }
  return out;
}

/** The problems as text for the red box under the Run button. */
export function problemsText(problems: CompileProblem[], raw = '') {
  if (!problems.length) return raw.trim() || 'The compiler stopped without saying why.';
  return problems.slice(0, 6).map(p => `${p.line ? `Line ${p.line}: ` : ''}${p.message}${p.hint ? `\n   ${p.hint}` : ''}`).join('\n') + (problems.length > 6 ? `\n...and ${problems.length - 6} more. Fix the first one and run again: one mistake often causes the others.` : '');
}

/** Plain words for a program that does not fit on the chip. */
export function tooBigText(flash: number, ram: number) {
  const n = (v: number) => v.toLocaleString('en-NZ');
  if (flash > UNO_FLASH) return `This program is too big for the Uno: it needs ${n(flash)} bytes and the Uno has room for ${n(UNO_FLASH)}. Make it smaller, for example with shorter messages, fewer libraries or smaller lists of numbers.`;
  return `This program needs more memory than the Uno has: its variables take ${n(ram)} bytes and the Uno has ${n(UNO_RAM)}. Use smaller lists (arrays) or shorter text.`;
}
