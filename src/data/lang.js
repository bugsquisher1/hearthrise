// ════════════════════════════════════════════════════════════════════════
// src/data/lang.js — THE LANGUAGE THE PLAYER READS (lane/pt-br, Tyler 2026-12-17: "I need a Portuguese language toggle").
//
// English is written in the source. Another language is a PACK laid over it (src/platform/language.js picks it, src/app/boot.js lays the
// sign-in screen's part, src/app/in-language.js the game's). The server never sets one: an Edge run reads English.
//   rows   { 'surface.key': row }  a text-table row (src/data/text/*), read by t() (src/data/player-text.js)
//   src    { 'English': 'Português' }  a sentence a data row holds, found by its English words. A number in it is written "#", so a
//          tuned number never loses its translation ("Heals # health" → "Cura # de vida"); "#2" names the second one when the order moves
//   art    { 'a name': 'o' | 'a' | 'os' | 'as' }  the article a place or a boss takes, so "em {ground}" reads "no Porão do Moinho"
//
//   setLang(code, pack)   the language, and its first pack        addPack(pack)   more of it (src/data/text/pt-BR/)
//   say(english, vars)    one sentence or its plural forms, filled (the sign-in half and data functions, which never load the text table)
//   loc(table)            marks a module's own word table, so its words are put in the player's language with the exported ones
//   LANG(), locale()      'en' | 'pt-BR', and what Intl takes
// tests/lang-pack.mjs fails on any sentence the pack lacks. PURE ESM.
// ════════════════════════════════════════════════════════════════════════

import { SIGN_IN } from './text/pt-BR/sign-in.js';

/** The languages a player can pick, each by its own name (never translated). */
export const LANGUAGES = Object.freeze([Object.freeze({ value: 'en', label: 'English' }), Object.freeze({ value: 'pt-BR', label: 'Português (Brasil)' })]);

let lang = 'en';
let rows = null;    // id → row
let src = null;     // normalized English → text
let art = {};       // a name in the language → its article
let many = null;    // (name) → the name of more than one
let standing = false;   // the data tables are made and in the language (below); until then a reader of a row or a number answers in English
let hook = null;    // a test's ear: (kind, english) => replacement | undefined
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** The Settings row's pick (src/session/player-switch.js): { v: a language, at }, one for every hero, the newest wins. */
export const LANGUAGE_PICK = Object.freeze({ field: 'language', values: Object.freeze(LANGUAGES.map((l) => l.value)) });
/** The page's language, from its first line on. */
export const pageLang = () => lang;
/* English while the tables are made, else the player's. */
export const LANG = () => (standing ? lang : 'en');
export const locale = () => (LANG() === 'en' ? 'en-US' : lang);
/** What a clock or a date is written with: the device's own way in English (as it always was), else the language's. */
export const whenLocale = () => (LANG() === 'en' ? undefined : lang);
/** A short number with a decimal as the player reads it ("2.5" → "2,5"). A long one goes through render/format.js whole(). */
export const dec = (v) => (LANG() === 'en' ? String(v) : String(v).replace('.', ','));
export function setLang(code, pack) { lang = code; rows = {}; src = {}; if (pack) addPack(pack); }
export function addPack(pack) { if (!rows) { rows = {}; src = {}; } Object.assign(rows, pack.rows); Object.assign(src, pack.src); Object.assign(art, pack.art); if (pack.many) many = pack.many; }
/** For the tests: hear every sentence asked for, and answer for it. */
export function listen(fn) { hook = fn; if (!rows) { rows = {}; src = {}; } }

/** The player's row for a text-table id, else the English one given. */
export function rowIn(id, english) {
  if (!rows || !standing) return english;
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

/** The plural form of `row` for `n`: one for 1, the other for the rest, 0 included ("0 abates", as Brazilians write it, where Intl says "0 abate"). */
export const formOf = (row, n) => (n === 1 && own(row, 'one') ? row.one : row.other);

/** The name of more than one in the player's language; null where English's own rule answers (src/data/plurals.js manyName). */
export const manyIn = (name) => (many && standing ? many(name) : null);

/** A name or a search as it is compared: lower case, no accents, so "pocao" finds "Poção". */
export const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** A placeholder's value as it is written: a bare number takes the language's decimal sign. */
export const wordOf = (v) => (typeof v === 'number' ? dec(v) : String(v));
/** A placeholder in a sentence, with the short word before it (`prep`): "em {ground}". */
export const SLOT = /(^|[\s(])(em|de|a|por|para) \{([a-z][A-Za-z0-9_]*)\}|\{([a-z][A-Za-z0-9_]*)\}/gi;
const JOINED = { em: { o: 'no', a: 'na', os: 'nos', as: 'nas' }, de: { o: 'do', a: 'da', os: 'dos', as: 'das' }, a: { o: 'ao', a: 'à', os: 'aos', as: 'às' },
  por: { o: 'pelo', a: 'pela', os: 'pelos', as: 'pelas' }, para: { o: 'para o', a: 'para a', os: 'para os', as: 'para as' } };
/** The value in its place: "em" + "O Esgoto" → "no Esgoto" (a name `art` holds); any other word stands as it is. */
export function slotWord(lead, prep, word) {
  if (!prep) return word;
  const to = own(art, word) && JOINED[prep.toLowerCase()];
  if (!to) return lead + prep + ' ' + word;
  const bare = word.toLowerCase().startsWith(art[word] + ' ') ? word.slice(art[word].length + 1) : word;
  const w = to[art[word]];
  return lead + (prep[0] === prep[0].toLowerCase() ? w : w[0].toUpperCase() + w.slice(1)) + ' ' + bare;
}
/** The {placeholders} of `s` filled from `vars`. */
export const fill = (s, vars) => (vars && s.indexOf('{') >= 0 ? s.replace(SLOT, (_, lead, prep, k1, k2) => { const k = k1 || k2; return slotWord(lead, prep, own(vars, k) && vars[k] !== undefined && vars[k] !== null ? wordOf(vars[k]) : ''); }) : s);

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

/* ── THE DATA TABLES ────────────────────────────────────────────────────────────────────────────────────────────────────
   The catalogue (items, monsters, Traits, tasks, ...) is built in English and stays English in the source: rows are made from
   other rows ("Bronze" + "Helm"), so a row may only be read in another language once every table stands. The page that reads one
   builds them in this order (src/app/in-language.js), before any screen's module runs:
     0. openTables()        before the page's first module, a table is left open (not frozen) as it is made (language.js does it there)
     1. the tables' modules run, in English: nothing but the sign-in screen's words is in the pack yet
     2. addPack(...), then wordsInPlace(...): every player word in them is put in the language, IN PLACE: each row is still the one
                            object every table that shares it holds. Then they freeze, and the readers answer in the language.
     3. the game half's modules run, which read the tables as they load
   In English none of this runs. An Edge run never does any of it. */

const kept = [];            // word tables (loc)

/** A table of words and nothing else (no id in it): one no export holds, or one with bare lower-case words ("bow"), which an exported
    row's strings are never taken for. Kept, so its words are put in place with the others'. The same object, returned. */
export function loc(table) {
  if (standing) place(table, new Set(), find);   // its module came after the tables stood
  else kept.push(table);
  return table;
}

/** Step 0: what makes a table leaves it open; `was` is the real one, for step 2. */
export function openTables() { Object.freeze = Object.assign((o) => o, { was: Object.freeze }); }

/* An id, a class, a path: never a player's word. A world map's rows and a path's points hold none either. */
const ID_LIKE = /^[a-z0-9_.:/#-]*$/;
const open = (v) => v !== null && typeof v === 'object';
const put = (s) => (ID_LIKE.test(s) ? undefined : find(s));

function place(v, seen, word = put) {
  if (!open(v) || seen.has(v)) return;
  seen.add(v);
  if (v instanceof Map) { for (const [k, x] of v) { if (typeof x === 'string') { const y = word(x); if (y !== undefined) v.set(k, y); } else place(x, seen, word); } return; }
  if (ArrayBuffer.isView(v) || v instanceof Set || (Array.isArray(v) && typeof v[0] === 'number')) return;
  for (const k of Object.keys(v)) {
    const x = v[k];
    if (typeof x === 'string') { const y = word(x); if (y !== undefined && !Object.isFrozen(v)) v[k] = y; }
    else place(x, seen, word);
  }
}

/** Step 2. `modules`: the tables' module namespaces. */
export function wordsInPlace(modules) {
  const freeze = /** @type {any} */ (Object.freeze).was || Object.freeze;
  Object.freeze = freeze;
  standing = true;
  const seen = new Set();
  for (const x of kept) place(x, seen, find);
  for (const m of modules) for (const k of Object.keys(m)) place(m[k], seen);
  for (const o of seen) if (!ArrayBuffer.isView(o)) freeze(o);
}

/* THE PAGE'S LANGUAGE (src/platform/language.js, before any module): the sign-in screen's words are in this file's graph, so they are here
   before the first sentence is asked for, at load included. Nowhere else (an Edge run, a tool, a test) is there one. */
const page = /** @type {any} */ (globalThis).HearthriseLanguage;
if (page && page.code !== 'en') setLang(page.code, SIGN_IN);
