// ════════════════════════════════════════════════════════════════════════
// tools/lang/kit.mjs — THE GAME'S WORDS, READ THE WAY A PAGE IN ANOTHER LANGUAGE READS THEM (src/data/lang.js).
//
//   isWord(s)               a string a player could read: never an id, a path, a number, a color
//   pageFiles(root)         every module the page can load; isTable(f): one of the data and core ones
//   dataWords(root, files)  Map: English text -> the places that hold it ("src/data/items.js ITEMS.bronze_sword.n")
//   sayTexts(root, files)   Map: English text given to a say() in the code -> its file ({ one, other } forms are two texts)
//   tableFiles(root)        the modules whose words are put in place: what src/app/word-tables.js imports
//   tablesText(files)       that file's text (tests/lang-pack.mjs --write makes it and fails when it is stale)
// mutant-anchors: none — a library; its proofs are tests/lang-pack.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join, posix } from 'node:path';
import { strip } from '../../tests/_js-strip.mjs';
import { ENTRY, RUNTIME_MODULES, RUNTIME_BEFORE } from '../lib/site-delivery.mjs';
import { NOT_READ } from './not-read.mjs';

/* A module's relative imports, static and literal dynamic. */
const IMPORT = /\b(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g;

/** A string a player could read. Every other one is an id, a class, a path, a color, a formula or a constant. */
export const isWord = (s) => /[A-Za-z]{2,}/.test(s) && (/^[A-Z“"'][^_]*$/.test(s) || /\S \S/.test(s)) && !/^[A-Z0-9_]+$/.test(s)
  && !/\.(js|mjs|png|webp|sql|json|ogg|css)\b|^#|rgba?\(|\d+px|^[a-z_ ]+_[a-z_ ]+$/.test(s);

/** Every module the page can load: what its entry and the modules it loads by URL reach (tools/lib/site-delivery.mjs). */
export function pageFiles(root, entries = [ENTRY, ...Object.keys(RUNTIME_MODULES).filter((f) => f !== RUNTIME_BEFORE)]) {
  const seen = new Set(), queue = entries.slice();
  while (queue.length) {
    const f = queue.shift();
    if (seen.has(f)) continue;
    seen.add(f);
    if (!f.endsWith('.js')) continue;
    for (const m of strip(readFileSync(join(root, f), 'utf8')).noC.matchAll(IMPORT)) queue.push(posix.join(posix.dirname(f), m[1]));
  }
  return Array.from(seen).filter((f) => f.endsWith('.js')).sort();
}
/** Whether a module is the game's data or rules, whose words are put in place (never the text tables, read by their id). */
export const isTable = (f) => /^src\/(data|core)\//.test(f) && !/^src\/data\/(text\/|lang\.js|player-text\.js)/.test(f);

/** Whether the words at `place` are never shown to a player (tools/lang/not-read.mjs: each rule with its reason). */
export const notRead = (place) => NOT_READ.some(([re]) => re.test(place));

export async function dataWords(root, files) {
  const out = new Map();
  for (const f of files) {
    const m = await import(pathToFileURL(join(root, f)).href);
    const seen = new Set();
    const walk = (v, path) => {
      if (typeof v === 'string') {
        const place = f + ' ' + path;
        if (isWord(v) && !notRead(place)) { if (!out.has(v)) out.set(v, []); out.get(v).push(place); }
        return;
      }
      if (v === null || typeof v !== 'object' || seen.has(v) || ArrayBuffer.isView(v) || v instanceof Set || (Array.isArray(v) && typeof v[0] === 'number')) return;
      seen.add(v);
      if (v instanceof Map) { for (const [k, x] of v) walk(x, path + '.' + k); return; }
      for (const k of Object.keys(v)) walk(v[k], path + '.' + k);
    };
    for (const k of Object.keys(m)) walk(m[k], k);
  }
  return out;
}

const LIT = /'((?:[^'\\\n]|\\.)*)'/.source;
const SAY = new RegExp('\\bsay\\(\\s*(?:' + LIT + '|\\{\\s*one:\\s*' + LIT + ',\\s*other:\\s*' + LIT + ')', 'g');
const unq = (s) => Function('return \'' + s + '\'')();
export function sayTexts(root, files) {
  const out = new Map();
  for (const f of files) {
    const src = strip(readFileSync(join(root, f), 'utf8')).noC;
    for (const m of src.matchAll(SAY)) for (const s of m.slice(1)) if (s !== undefined && s !== '') { const en = unq(s); if (!out.has(en)) out.set(en, f); }
  }
  return out;
}
