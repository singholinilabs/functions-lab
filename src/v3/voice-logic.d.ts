// Types for voice-logic.js until that file moves to TypeScript. Delete this file then.
/** A spoken command the studio understood. dir, tab and on are set only for the actions that use them. */
export interface VoiceCommand { action: string; dir?: number; tab?: string; on?: boolean }
export const GRAMMAR: string[];
export const COMMAND_LIST: string[];
export function parseCommand(raw: unknown, options?: { wake?: boolean }): VoiceCommand | null;
