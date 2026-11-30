// Spoken commands. Pure: text in, action out.
import type { VoiceCommand } from './types';
const TABS: Record<string, string> = { missions: 'missions', mission: 'missions', 'free build': 'build', build: 'build', machines: 'machines', machine: 'machines',
  'board specs': 'specs', specs: 'specs', specifications: 'specs', quiz: 'quiz', help: 'notes', notes: 'notes' };
// Every phrase the offline recogniser listens for. Anything else is reported as "[unk]" and ignored,
// which is what keeps classroom chatter from triggering commands.
export const GRAMMAR = ['scroll down', 'scroll up', 'go down', 'go up', 'page down', 'page up', 'top', 'zoom in', 'zoom out',
  'turn left', 'turn right', 'reset view', 'reset bench', 'open workbench', 'close workbench', 'run', 'stop', 'click', 'select',
  'missions', 'free build', 'machines', 'board specs', 'quiz', 'help', 'what can i say', 'reading mode on', 'reading mode off',
  'studio', '[unk]'];
export function parseCommand(raw: unknown, { wake = false }: { wake?: boolean } = {}): VoiceCommand | null {
  let text = String(raw).toLowerCase().trim();
  if (wake) { if (!/^studio\b/.test(text)) return null; }
  text = text.replace(/^studio\b\s*/, '');
  if (/reading mode on/.test(text)) return { action: 'reading', on: true };
  if (/reading mode off/.test(text)) return { action: 'reading', on: false };
  const t = ' ' + String(text).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  const has = (w: string) => t.includes(' ' + w + ' ');
  if (has('scroll down') || has('go down') || has('read down') || has('page down')) return { action: 'scroll', dir: 1 };
  if (has('scroll up') || has('go up') || has('read up') || has('page up')) return { action: 'scroll', dir: -1 };
  if (has('top')) return { action: 'top' };
  if (has('zoom in')) return { action: 'zoom', dir: 1 };
  if (has('zoom out')) return { action: 'zoom', dir: -1 };
  if (has('turn left') || has('rotate left')) return { action: 'turn', dir: -1 };
  if (has('turn right') || has('rotate right')) return { action: 'turn', dir: 1 };
  if (has('reset view')) return { action: 'resetView' };
  if (has('clear the board') || has('reset bench') || has('reset the bench') || has('put everything back')) return { action: 'resetBench' };
  if (has('big workbench') || has('open workbench') || has('open the workbench') || has('show workbench') || has('show the workbench') || has('workbench')) return { action: has('close') ? 'closeBench' : 'openBench' };
  if (has('close')) return { action: 'closeBench' };
  if (has('stop')) return { action: 'stop' };
  if (has('run') || has('start') || has('go')) return { action: 'run' };
  if (has('click') || has('press') || has('select') || has('choose')) return { action: 'click' };
  for (const [w, tab] of Object.entries(TABS)) if (has(w)) return { action: 'tab', tab };
  if (has('what can i say') || has('commands')) return { action: 'commands' };
  return null;
}
export const COMMAND_LIST = ['scroll up / scroll down', 'top', 'missions, free build, machines, board specs, quiz, help', 'run, stop', 'click',
  'open workbench / close workbench', 'zoom in / zoom out', 'turn left / turn right', 'reset view', 'reset bench'];
