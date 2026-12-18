// tests/_text-table.mjs: THE WHOLE TEXT TABLE, every surface with every row: the town's (src/data/text/text-table.js) and the late ones, whose
// words load with their windows (src/data/text/late/<surface>.js, TH-7). Importing it also opens every door, so src/data/player-text.js `t`
// reads a late row in a node test that loads no window.
import { readdirSync } from 'node:fs';
import { TEXT as TOWN } from '../src/data/text/text-table.js';

const DIR = new URL('../src/data/text/', import.meta.url);
/** The late surfaces, by their doors. */
export const LATE_SURFACES = Object.freeze(readdirSync(new URL('late/', DIR)).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)));
const late = {};
for (const s of LATE_SURFACES) {
  await import(new URL('late/' + s + '.js', DIR).href);
  late[s] = Object.freeze({ ...Object.values(await import(new URL(s + '.js', DIR).href))[0], ...(TOWN[s] || {}) });
}
export const TEXT = Object.freeze({ ...TOWN, ...late });
