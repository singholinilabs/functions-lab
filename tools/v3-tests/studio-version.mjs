// The Studio version, read from the source, so tests never need a hand sweep after a version bump (6 Dec review M36).
// © 2026 Parminder Singh. All rights reserved.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../../src/v3/studio-page.ts', import.meta.url), 'utf8');
export const V = /version:'(\d+\.\d+)'/.exec(src)[1];
/** Matches "version 4.45" or "Version 4.45" for the current version. */
export const VRE = new RegExp('version ' + V.replace('.', '\\.'), 'i');
