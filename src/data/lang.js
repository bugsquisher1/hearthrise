// ════════════════════════════════════════════════════════════════════════
// src/data/lang.js — THE LANGUAGE THE PLAYER READS (lane/pt-br, Tyler 2026-12-17: "I need a Portuguese language toggle").
//
// English is written in the source. Another language is a PACK laid over it, put in place by src/app/start.js before any other module
// of the game runs, so a data row built at load is already in the player's language. The server never sets one: an Edge run reads English.
//   rows   { 'surface.key': row }  a text-table row (src/data/text/*), read by t() (src/data/player-text.js)
//   src    { 'English': 'Português' }  a sentence a data row holds, found by its English words. A number in it is written "#", so a
//          tuned number never loses its translation ("Heals # health" → "Cura # de vida"); "#2" names the second one when the order moves
//
//   setLang(code, pack)   the language, and its first pack        addPack(pack)   more of it (src/data/text/pt-BR/)
//   say(english, vars)    one sentence or its plural forms, filled (the sign-in half and data functions, which never load the text table)
//   loc(rows)             a data table with every player word in it in the player's language; in English the very same object
//   LANG(), locale()      'en' | 'pt-BR', and what Intl takes
// tests/lang-pack.mjs fails on any sentence the pack lacks. PURE ESM.
// ════════════════════════════════════════════════════════════════════════

/** The languages a player can pick, each by its own name (never translated). */
export const LANGUAGES = Object.freeze([Object.freeze({ value: 'en', label: 'English' }), Object.freeze({ value: 'pt-BR', label: 'Português (Brasil)' })]);

let lang = 'en';
let rows = null;    // id → row
let src = null;     // normalized English → text
let hook = null;    // a test's ear: (kind, english) => replacement | undefined
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export const LANG = () => lang;
export const locale = () => (lang === 'en' ? 'en-US' : lang);
/** What a clock or a date is written with: the device's own way in English (as it always was), else the language's. */
export const whenLocale = () => (lang === 'en' ? undefined : lang);
/** A short number with a decimal as the player reads it ("2.5" → "2,5"). A long one goes through render/format.js whole(). */
export const dec = (v) => (lang === 'en' ? String(v) : String(v).replace('.', ','));
export function setLang(code, pack) { lang = code; rows = {}; src = {}; if (pack) addPack(pack); }
export function addPack(pack) { if (!rows) { rows = {}; src = {}; } Object.assign(rows, pack.rows); Object.assign(src, pack.src); }
/** For the tests: hear every sentence asked for, and answer for it. */
export function listen(fn) { hook = fn; if (!rows) { rows = {}; src = {}; } }

/** The player's row for a text-table id, else the English one given. */
export function rowIn(id, english) {
  if (!rows) return english;
  if (hook) { const r = hook('row', id, english); if (r !== undefined) return r; }
  return own(rows, id) ? rows[id] : english;
}

const NUM = /\d+(?:,\d{3})*(?:\.\d+)?/g;
/** The key a sentence is found by: its numbers as "#". */
export const keyOf = (s) => s.replace(NUM, '#');
const numIn = (n) => (lang === 'en' ? n : n.replace(/[.,]/g, (c) => (c === ',' ? '.' : ',')));

/** One English sentence (a template or a finished one) in the player's language, its numbers put back; `undefined` when the pack lacks it. */
function find(s) {
  if (hook) { const r = hook('src', s); if (r !== undefined) return r; }
  if (own(src, s)) return src[s];
  const k = keyOf(s);
  if (!own(src, k)) return undefined;
  const nums = s.match(NUM) || [];
  let i = 0;
  return src[k].replace(/#(\d?)/g, (_, at) => { const n = nums[at ? Number(at) - 1 : i++]; return n === undefined ? '' : numIn(n); });
}

let plural = null;
/** The plural form of `row` for `n`, by the player's language. */
export function formOf(row, n) {
  if (!plural || plural.lang !== lang) plural = { lang, rules: new Intl.PluralRules(locale()) };
  const form = typeof n === 'number' ? plural.rules.select(n) : 'other';
  return own(row, form) ? row[form] : row.other;
}

/** A placeholder's value as it is written: a bare number takes the language's decimal sign. */
export const wordOf = (v) => (typeof v === 'number' ? dec(v) : String(v));
const fill = (s, vars) => (vars && s.indexOf('{') >= 0 ? s.replace(/\{([a-z][A-Za-z0-9_]*)\}/g, (_, k) => (own(vars, k) && vars[k] !== undefined && vars[k] !== null ? wordOf(vars[k]) : '')) : s);

/** The sentence `en` (or its { one, other } forms, picked by vars.count) in the player's language, its {placeholders} filled. */
export function say(en, vars) {
  if (typeof en !== 'string') {
    const row = src ? { one: find(en.one) ?? en.one, other: find(en.other) ?? en.other } : en;
    return fill(formOf(row, vars && vars.count), vars);
  }
  const s = src ? find(en) : undefined;
  return fill(s === undefined ? en : s, vars);
}

/** "A", "A and B", "A, B and C" (`conj` 'or': "A, B or C"). Pure. */
export function joinWords(list, conj = 'and') {
  if (list.length < 2) return list.join('');
  return say(conj === 'or' ? '{list} or {last}' : '{list} and {last}', { list: list.slice(0, -1).join(', '), last: list[list.length - 1] });
}

/* An id, a class, a path: never a player's word. */
const ID_LIKE = /^[a-z0-9_.:/#-]*$/;
const PLAIN = (v) => { const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; };
const made = new WeakMap();   // a table's object → its one copy, so a row two tables share stays one row

function walk(v) {
  if (typeof v === 'string') return ID_LIKE.test(v) ? v : find(v) ?? v;
  if (v === null || typeof v !== 'object') return v;
  if (made.has(v)) return made.get(v);
  made.set(v, v);   // (a cycle reads the original)
  let out = v;
  if (Array.isArray(v)) { const a = v.map(walk); if (a.some((x, i) => x !== v[i])) out = a; }
  else if (v instanceof Map) { let moved = false; const m = new Map(); for (const [k, x] of v) { const y = walk(x); if (y !== x) moved = true; m.set(k, y); } if (moved) out = m; }
  else if (PLAIN(v)) {
    let o = null;
    for (const k of Object.keys(v)) { const y = walk(v[k]); if (y !== v[k]) { if (!o) o = Object.assign(Object.create(Object.getPrototypeOf(v)), v); o[k] = y; } }
    if (o) out = o;
  }
  if (out !== v) { if (Object.isFrozen(v)) Object.freeze(out); made.set(out, out); }
  made.set(v, out);
  return out;
}

/** A data table in the player's language: the same object in English, a copy whose player words are the pack's otherwise. */
export function loc(table) { return src ? walk(table) : table; }
