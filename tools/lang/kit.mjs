// ════════════════════════════════════════════════════════════════════════
// tools/lang/kit.mjs — THE GAME'S WORDS, READ THE WAY A PAGE IN ANOTHER LANGUAGE READS THEM (src/data/lang.js).
//
//   isWord(s)               a string a player could read: never an id, a path, a number, a color
//   pageFiles(root)         every module the page can load; isTable(f): one of the data and core ones
//   dataWords(root, files)  Map: English text -> the places that hold it ("src/data/items.js ITEMS.bronze_sword.n")
//   sayTexts(root, files)   Map: English text given to a say() in the code -> its file ({ one, other } forms are two texts)
//   bareWords(root, files)   the words of the tables a module keeps to itself (loc()), asked for as the page asks: run it last, it fixes the tables
//   tableRows(words)        [module, its exports that hold a word], from dataWords(): what src/app/word-tables.js imports. Named, never
//                           `import *`: a whole module asked for keeps every export of it in the English bundle too (30 KB gzip to the town)
//   tablesText(rows)        that file's text (tests/lang-pack.mjs --write makes it and fails when it is stale)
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
export function pageFiles(root, entries = [ENTRY, ...Object.keys(RUNTIME_MODULES).filter((f) => !RUNTIME_BEFORE.includes(f))]) {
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
const SAY = /\bsay\(/g;
const unq = (s) => Function('return \'' + s + '\'')();
/* say()'s first argument: up to its comma or its closing parenthesis, strings skipped. */
function firstArg(src, i) {
  for (let j = i, deep = 0; j < src.length; j++) {
    const c = src[j];
    if (c === '\'' || c === '"' || c === '`') { for (j++; src[j] !== c && j < src.length; j++) if (src[j] === '\\') j++; }
    else if ('([{'.includes(c)) deep++;
    else if (')]}'.includes(c)) { if (deep-- === 0) return src.slice(i, j); }
    else if (c === ',' && deep === 0) return src.slice(i, j);
  }
  return '';
}
const COMPARED = new RegExp('[!=]==\\s*' + LIT, 'g');
export function sayTexts(root, files) {
  const out = new Map();
  for (const f of files) {
    const src = strip(readFileSync(join(root, f), 'utf8')).noC;
    for (const m of src.matchAll(SAY)) {
      for (const s of firstArg(src, m.index + m[0].length).replace(COMPARED, '').matchAll(new RegExp(LIT, 'g'))) { const en = unq(s[1]); if (en && !/^[a-z_]+\.[a-z0-9_]+$/.test(en) && !out.has(en)) out.set(en, f); }
    }
  }
  return out;
}

export async function bareWords(root, files) {
  for (const f of files) await import(pathToFileURL(join(root, f)).href);
  const L = await import(pathToFileURL(join(root, 'src/data/lang.js')).href);
  const out = new Set();
  L.listen((kind, s) => { if (kind === 'src' && s) out.add(s); return undefined; });
  L.wordsInPlace([]);
  L.listen(null);
  return out;
}

export function tableRows(words) {
  const by = new Map();
  for (const p of Array.from(words.values()).flat()) {
    const [f, name] = /^(\S+) ([\w$]+)\./.exec(p)?.slice(1) || [];   // a word an export IS (no '.') can't be put in place: say() reads it
    if (f) by.set(f, (by.get(f) || new Set()).add(name));
  }
  return Array.from(by, ([f, names]) => [f, Array.from(names).sort()]).sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
export const WORD_TABLES = 'src/app/word-tables.js';
export function tablesText(rows) {
  const name = (f) => f.slice(4, -3).replace(/[^A-Za-z0-9]+/g, '_');
  return '// src/app/word-tables.js — EVERY TABLE THAT HOLDS A WORD A PLAYER READS (generated: node tests/lang-pack.mjs --write).\n'
    + '// Only a page in another language loads it (src/app/in-language.js): src/data/lang.js wordsInPlace puts their words in it.\n'
    + rows.map(([f, names]) => 'import { ' + names.map((n) => n + ' as ' + name(f) + '_' + n).join(', ') + ' } from \'../' + f.slice(4) + '\';\n').join('')
    + '\nexport const WORD_TABLES = [\n' + rows.map(([f, names]) => '  ' + names.map((n) => name(f) + '_' + n).join(', ') + ',\n').join('') + '];\n';
}
