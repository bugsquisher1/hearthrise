#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/lang-pack.mjs — THE GAME READS IN PORTUGUESE AND IN POLISH, WHOLE (lane/pt-br, Tyler 2026-12-17: "I need a Portuguese language toggle and i
// need it to be perfect"; lane/pl-pl 2026-12-18: "There's also a request to have a polish version").
//
//   node tests/lang-pack.mjs             the gate, every language
//   node tests/lang-pack.mjs --lang pl-PL  one language of it
//   node tests/lang-pack.mjs --write     write src/app/word-tables.js afresh, then the gate
//   node tests/lang-pack.mjs --selftest  each planted fault must turn its rule red
//
// WRITING ENGLISH AFTER THIS LANE: a new or changed English text is red here until its Portuguese and its Polish stand beside it, in
// src/data/text/pt-BR/ and src/data/text/pl-PL/ (a text-table row: the surface's file, the same key; a sentence a data row holds: data/<the module>.js, its English the key, its numbers "#").
//
//   LP-1  ROWS: every row of src/data/text/* is in the pack in the same shape (a string, or { one, other }; a Polish row is always one string, its
//         three forms in it: "{count} [grządka|grządki|grządek]"), and the pack holds no other.
//   LP-2  SENTENCES: every English text a data table, a word table (loc) or a say() holds is in the pack, and the pack holds none that nothing asks for.
//         A sentence the sign-in half says (the modules play.html preloads) is in the pack's sign-in.js: the rest comes with the game, after that screen.
//   LP-3  PLACEHOLDERS: a translation holds its English's {placeholders}, every one and no other, its numbers and its line breaks.
//   LP-4  TRANSLATED: no text reads the same in both languages but those tools/lang/glossary.json (Polish: glossary.pl.json) lists (names, "Chat"), and none keeps an English word.
//   LP-5  THE GLOSSARY: a game word is always the same Portuguese word (tools/lang/glossary.json terms).
//   LP-6  TYPE: no straight quote, no semicolon, no em dash that the English lacks, no double space, no tag; edges as the English's.
//   LP-7  THE TABLES FILE: src/app/word-tables.js imports every module whose words are put in place, and no other (--write).
//   LP-8  NAMES: every hunting ground's and every monster's article is known (src/data/text/pt-BR/articles.js), or the ground is listed there as
//         taking none. In Polish every ground and every boss has its forms (src/data/text/pl-PL/cases.js) and every item's noun its counts (plurals.js).
//   LP-9  THE PAGE IN PORTUGUESE (a process of its own): the tables stand, differ from English in words alone, are frozen, and the readers answer:
//         plurals, decimals, "no Porão do Moinho", a server's line; and in English nothing of it runs.
//   LP-10 tools/lang/not-read.mjs: every rule still matches something.
//   LP-11 THE LEGAL PAGES: legal/pt-BR/* and legal/pl-PL/* have the English pages' sections, bullets, quotes, links, dates and numbers, say they are a
//         translation, name the recording switch by its label in the language, and the reader may fetch each (src/session/server.js LEGAL_PATHS).
//   LP-12 NO WORD PICKED IN CODE: no page module chooses an English singular or plural itself (n === 1 ? 'hero' : 'heroes', ['hero', 'heroes'],
//         plural(n, 'time', 'times')); glossary.js keeps its forms, which only tests read. It is a { one, other } text row, so it has its translation.
//   LP-13 THE FORMS IN A SENTENCE (Polish, src/data/lang.js formsIn and bend): every "[one|few|many]" holds three, every "{name:form}" asks for a form there
//         is, and a data row that holds either is filled by a reader that knows them (say, fill, putIn: FILLED lists each), never by a bare replace().
//   LP-14 A DENIED TEST SAYS SO: every yes/no test of the Action Bar (condition-metrics.js) reads differently with its "not", in English and in the language,
//         in its sentence and its tooltip (bar-draft.js denied: 'walka trwa' and "Target winding up" read the same both ways until 2026-12-22).
// Exit: 0 green · 1 a rule red · 2 harness error.
// ci-step: client-guards | Language pack - the game reads in Portuguese and in Polish, whole
// ci-run: node tools/mutant-gate.mjs node tests/lang-pack.mjs --selftest
// ci-run: node tests/lang-pack.mjs
// mutant-anchors: none — every mutant edits an in-memory copy of the pack or the texts
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pageFiles, isTable, dataWords, sayTexts, bareWords, tableRows, tablesText, WORD_TABLES } from '../tools/lang/kit.mjs';
import { NOT_READ } from '../tools/lang/not-read.mjs';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..'));
const at = (f) => pathToFileURL(join(ROOT, f)).href;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* ── THE LANGUAGES. `legal`: the sentence that says the English page stands. `english`: an English word no text of the language may keep. `reads`: what the page must say. ── */
const ENGLISH = /(?<![\p{L}’'])(the|and|with|your|you|from|this|that|have|not|will|when|every|each|of|for|is|are|was|to|by|at|on|an|hero|heroes|hunt|hunts|level|gold)(?![\p{L}’'])/iu;
/** @type {Record<string, any>} */
const LANGS = {
  'pt-BR': { name: 'Portuguese', english: ENGLISH, glossary: 'glossary.json', page: 'src/app/in-language.js', legal: /vale a versão em inglês/,
    reads: { ground: 'no Porão do Moinho', sewer: 'no Esgoto', dec: '2,5', whole: '22.800', short: '34,5k', many: 'Barras de Bronze', five: 'Barras de Bronze', list: 'A, B e C', zero: '0 Níveis', pool: '1 pesada, +4,6% PV máx.', fed: '[[item:bones]]', town: 'Recomeça em 4\u00a0d 4\u00a0h' } },
  'pl-PL': { name: 'Polish', forms: ['w', 'do', 'z', 'acc', 'many', 'f'], glossary: 'glossary.pl.json', page: 'src/app/in-polish.js', legal: /wiążąca jest wersja angielska/,
    english: /(?<![\p{L}’'])(the|and|with|your|you|from|this|that|have|not|will|when|every|each|of|for|is|are|at|an|hero|heroes|hunt|hunts|level|gold)(?![\p{L}’'])/iu,   // "to", "by", "on" and "was" are Polish words
    reads: { ground: 'w Piwnicy Młyna', sewer: 'w Kanałach', dec: '2,5', whole: '22\u00a0800', short: '34,5k', many: 'Brązowe Sztabki', five: 'Brązowych Sztabek', list: 'A, B i C', zero: '0 Poziomów', pool: '1 ciężki, +4,6% maks. HP', fed: '[[item:bones]]', town: 'Powrót za 4\u00a0d 4\u00a0h' } },
};

/* ── THE PAGE IN ANOTHER LANGUAGE, in a process of its own (the language is picked once a process) ── */
async function shapeOf(code) {
  if (code !== 'en') {
    globalThis.HearthriseLanguage = { code, at: 1 };
    Object.freeze = Object.assign((o) => o, { was: Object.freeze });
    /* the number writer runs and writes BEFORE the tables stand, the live bundle's order: its numbers follow the language all the same (v0.3.30 wrote
       "1,500 gp" on a Portuguese page) */
    (await import(at('src/render/format.js'))).whole(1500);
    await import(at(LANGS[code].page));
  }
  const { WORD_TABLES: tables } = await import(at(WORD_TABLES));
  const L = await import(at('src/data/lang.js'));
  /* every table as text: each string that is a word as "W", so two languages' dumps differ only where an id, a number or a shape does */
  const { isWord } = await import(at('tools/lang/kit.mjs'));
  const seen = new Set(), open = [];
  let sum = 0, words = 0;
  const add = (s) => { for (let i = 0; i < s.length; i++) sum = (Math.imul(sum, 31) + s.charCodeAt(i)) | 0; };
  const en = code === 'en' ? new Map() : null;
  const walk = (v, path) => {
    if (typeof v === 'string') {
      const word = isWord(v) || /[À-ž]/.test(v) || L.LANG() !== 'en';
      add(path); if (!word) add(v); else words++;
      if (en) en.set(path, v); else open.push([path, v]);
      return;
    }
    if (v === null || typeof v !== 'object') { add(path + ':' + (typeof v === 'function' ? 'fn' : String(v))); return; }
    if (seen.has(v)) return;
    seen.add(v);
    if (ArrayBuffer.isView(v)) { add(path + v.length); return; }
    if (v instanceof Map) { for (const [k, x] of v) walk(x, path + '.' + k); return; }
    if (v instanceof Set) { add(path + Array.from(v).map((x) => (typeof x === 'object' ? 'o' : x)).join()); return; }
    for (const k of Object.keys(v)) walk(v[k], path + '.' + k);
  };
  tables.forEach((m, i) => { for (const k of Object.keys(m)) walk(m[k], i + '.' + k); });
  const strings = en ? Array.from(en) : open;
  const frozen = Array.from(seen).filter((o) => !ArrayBuffer.isView(o) && !Object.isFrozen(o)).length;
  const { t } = await import(at('src/data/player-text.js'));
  const { HUNT_INDEX } = await import(at('src/data/hunts.js'));
  const { ITEMS } = await import(at('src/data/items.js'));
  const { manyName } = await import(at('src/data/plurals.js'));
  const { HERO_LINES, TOWN_LINES, noticeLine } = await import(at('src/data/server-words.js'));
  const { jobRecipes } = await import(at('src/core/trades.js'));
  const F = await import(at('src/render/format.js'));
  const says = {
    ground: t('hunts.lead_hunting', { ground: HUNT_INDEX.mill_cellar.name }) + t('hunts.off_party_out', { ground: HUNT_INDEX.mill_cellar.name }), sewer: t('hunts.lead_hunting', { ground: HUNT_INDEX.millrace_sewer.name }) + t('hunts.off_party_out', { ground: HUNT_INDEX.millrace_sewer.name }),
    dec: L.say('{n}', { n: 2.5 }), whole: F.whole(22800), short: F.short(34500), many: manyName(ITEMS.bronze_bar.n), five: manyName(ITEMS.bronze_bar.n, 5), list: L.joinWords(['A', 'B', 'C']),
    pool: (await import(at('src/data/armour-weights.js'))).wornWeights({ body: 'bronze_platebody' })[0].text,
    zero: t('hunts.range_under', { count: 0 }), jobs: jobRecipes().length,
    fed: noticeLine(HERO_LINES, 'fed the Great Hearth a [[item:bones]].'), town: noticeLine(TOWN_LINES, 'Havora Hearthrise over. Next: Sunday 03 January at 22:00 UTC', { at: Date.UTC(2026, 11, 13, 22), now: Date.UTC(2026, 11, 30, 17, 30), left: F.timeLeft }),
  };
  process.stdout.write(JSON.stringify({ strings, frozen, says }));
}
if (process.argv[2] === '--as') { await shapeOf(process.argv[3]); await new Promise((done) => process.stdout.write('', done)); process.exit(0); }

/* ── THE RULES ── */
const HOLDS = /\{([a-z][A-Za-z0-9_]*)(?::[a-z]+)?\}/g;
const holds = (s) => Array.from(new Set(Array.from(s.matchAll(HOLDS), (m) => m[1]))).sort().join();   // a name may stand twice in one language
const bare = (s) => s.replace(/\{[^}]*\}/g, '·');
const FORM = /\[[^[\]|]*(?:\|[^[\]|]*)+\]/g;   // "[one|few|many]" in a Polish sentence
const digits = (s) => (bare(s).match(/\d+/g) || []).map(Number).sort((a, b) => a - b).join();
/** Every fault in the pack against the texts. Pure, so the selftest can plant one. `world`: { TEXT, src (a Set of English keys), rows, say, glossary, lang (a LANGS row), cases }. */
export function faults({ door, signIn, TEXT, wants, rows, src, glossary, keyOf, lang, cases, filled, yesNo }) {
  const out = [], same = new Set(glossary.same), terms = Object.entries(glossary.terms).map(([en, pt]) => [new RegExp('(?<![\\w-])' + en + '(?![\\w-])'), pt.map((p) => p.toLowerCase()), en]);
  for (const en of door.keys()) if (!own(signIn, en) && !own(signIn, keyOf(en))) out.push('LP-2 the sign-in screen says ' + JSON.stringify(en) + ' before the game loads: its ' + lang.name + ' goes in sign-in.js');
  const pair = (where, en, pt, numbers = true, one = en) => {
    const bad = (rule, what) => out.push(rule + ' ' + where + ': ' + what + '\n        en ' + JSON.stringify(en) + '\n        ' + lang.name.slice(0, 2).toLowerCase() + ' ' + JSON.stringify(pt));
    if (typeof pt !== 'string' || (!pt.trim() && en.trim())) { bad('LP-3', 'empty'); return; }
    if (holds(en) !== holds(pt)) bad('LP-3', 'its placeholders differ');
    if (numbers && digits(en) !== digits(pt) && digits(one) !== digits(pt) && !(/\bonce\b/.test(en) && digits(en + ' 1') === digits(pt))) bad('LP-3', 'its numbers differ');
    if ((en.match(/\n/g) || []).length !== (pt.match(/\n/g) || []).length) bad('LP-3', 'its line breaks differ');
    if (en === pt && /[A-Za-z]{3,}/.test(bare(en)) && !same.has(en)) bad('LP-4', 'not translated (a word that reads alike goes in tools/lang/glossary.json `same`)');
    if (en !== pt && !same.has(en) && !/\.md$/.test(en)) { const w = lang.english.exec(bare(pt).replace(/Level Up/gi, '')); if (w) bad('LP-4', 'an English word is left: ' + w[0]); }
    for (const [re, pts, word] of terms) if (re.test(bare(en)) && !pts.some((p) => pt.toLowerCase().includes(p))) bad('LP-5', word + ' is written ' + pts.join(' or '));
    if (/[;"]|\p{L}'\p{L}| {2}|<\/?[a-z]/u.test(bare(pt)) && !/[;"]| {2}|<\/?[a-z]/.test(bare(en))) bad('LP-6', 'a quote, semicolon, tag or double space');
    if (/—/.test(pt) && !/—/.test(en)) bad('LP-6', 'an em dash');
    if (/^\s*/.exec(en)[0] !== /^\s*/.exec(pt)[0] || /\s*$/.exec(en)[0] !== /\s*$/.exec(pt)[0]) bad('LP-6', 'its edges differ');
    if (lang.forms) {
      for (const f of pt.match(FORM) || []) if (f.split('|').length !== 3) bad('LP-13', f + ' is not three forms');
      if (/\|/.test(pt.replace(FORM, '')) && !/\|/.test(en)) bad('LP-13', 'a bracket is not closed');
      for (const m of pt.matchAll(/\{\w+:(\w+)\}/g)) if (!cases.includes(m[1])) bad('LP-13', 'no name has a form "' + m[1] + '"');
    } else if (/\{\w+:\w+\}/.test(pt) || (pt.match(FORM) || []).length) bad('LP-13', lang.name + ' has no forms to pick');
  };
  const asks = (pt) => lang.forms && /\{/.test(pt) && ((pt.match(FORM) || []).length > 0 || /\{\w+:\w+\}/.test(pt));
  const ids = new Set();
  for (const [surface, table] of Object.entries(TEXT)) for (const [k, en] of Object.entries(table)) {
    const id = surface + '.' + k, pt = rows[id];
    ids.add(id);
    if (pt === undefined) { out.push('LP-1 ' + id + ' has no ' + lang.name + ': ' + JSON.stringify(en)); continue; }
    if (lang.forms && typeof pt === 'string') { if (typeof en === 'string') pair(id, en, pt); else pair(id, en.other, pt, true, en.one); continue; }
    if (typeof en !== typeof pt || (typeof en === 'object' && Object.keys(en).sort().join() !== Object.keys(pt).sort().join())) { out.push('LP-1 ' + id + ': not the English row\'s shape'); continue; }
    if (typeof en === 'string') pair(id, en, pt); else for (const f of Object.keys(en)) pair(id + ' ' + f, en[f], pt[f]);
  }
  for (const id of Object.keys(rows)) if (!ids.has(id)) out.push('LP-1 ' + id + ' is in the pack and no row of src/data/text');
  const asked = new Set();
  for (const [en, where] of wants) {
    const key = own(src, en) ? en : keyOf(en);
    asked.add(key);
    if (!own(src, key)) { out.push('LP-2 ' + where + ' has no ' + lang.name + ': ' + JSON.stringify(en)); continue; }
    const n = (key.match(/#/g) || []).length;
    if (key !== en && n !== (src[key].match(/#\d?/g) || []).length) out.push('LP-3 ' + where + ': ' + n + ' numbers in the English, not in ' + JSON.stringify(src[key]));
    pair(where, key === en ? en : key.replace(/#/g, '0'), key === en ? src[key] : src[key].replace(/#\d?/g, '0'), key === en);
    if (asks(src[key]) && !filled.some((k) => (typeof k === 'string' ? k === en : k.test(where)))) out.push('LP-13 ' + where + ' holds forms, and no reader that knows them is named for it (FILLED): ' + JSON.stringify(en));
  }
  for (const key of Object.keys(src)) if (!asked.has(key)) out.push('LP-2 the pack holds a sentence nothing asks for: ' + JSON.stringify(key));
  const deniable = (s, is) => new RegExp(' (' + is + ') ').test(s);
  for (const en of yesNo) {
    if (!deniable(en, TEXT.bar.cond_is)) out.push('LP-14 its "not" is lost in English: ' + JSON.stringify(en));
    if (src[en] && !deniable(src[en], rows['bar.cond_is'])) out.push('LP-14 its "not" is lost in ' + lang.name + ': ' + JSON.stringify(src[en]));
  }
  return out;
}

/* LP-13: the data rows whose Polish holds a form beside a {placeholder}, and who fills them: an English sentence, or the place it stands. A sentence given to
   say() needs no line here. */
const FILLED = [
  /^src\/data\/server-words\.js /,                              // noticeLine: fill()
  /^src\/data\/boss-call-words\.js BOSS_CALL_WORDS\.(press|warnTitle|series|danger\.food)/,   // boss-call-pane.js callWords: putIn()
  /^src\/data\/boss-hall-words\.js BOSS_HALL_WORDS\.loot\.table/,    // boss-hall-pane.js: putIn()
];

async function world(code) {
  const lang = LANGS[code], text = 'src/data/text/' + code + '/';
  const files = pageFiles(ROOT), tables = files.filter(isTable);
  const says = sayTexts(ROOT, files), data = await dataWords(ROOT, tables), bareSet = await bareWords(ROOT, tables);
  const wants = new Map();
  for (const [en, f] of says) wants.set(en, f);
  for (const [en, places] of data) wants.set(en, places[0]);
  for (const en of bareSet) if (!wants.has(en)) wants.set(en, 'a loc() table');
  const { TEXT } = await import(at('tests/_text-table.mjs'));
  const { PACK } = await import(at(text + 'pack.js'));
  const { SIGN_IN } = await import(at(text + 'sign-in.js'));
  const door = sayTexts(ROOT, [...readFileSync(join(ROOT, 'play.html'), 'utf8').matchAll(/"modulepreload" href="([^"?]+)/g)].map((m) => m[1]).filter((f) => !f.includes('/text/')));
  const { keyOf } = await import(at('src/data/lang.js'));
  const { METRICS } = await import(at('src/data/condition-metrics.js'));
  const yesNo = METRICS.filter((m) => m.value === 'bool').flatMap((m) => (m.tip ? [m.say, m.tip] : [m.say]));
  const cases = lang.forms ? lang.forms : [], filled = [...says.keys(), ...FILLED];
  return { code, lang, door, signIn: SIGN_IN.src, cases, filled, yesNo, TEXT, wants, rows: PACK.rows, src: { ...PACK.src, ...SIGN_IN.src }, glossary: JSON.parse(readFileSync(join(ROOT, 'tools/lang', lang.glossary), 'utf8')), keyOf, data, tables, PACK, SIGN_IN };
}

const run = (code) => {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--as', code], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('the ' + code + ' process: ' + r.stderr.slice(0, 2000));
  return JSON.parse(r.stdout);
};

/** LP-9: the two languages' tables side by side. */
function pageFaults(en, pt, src, keyOf, lang) {
  const out = [], say = (ok, what) => { if (!ok) out.push('LP-9 ' + what); };
  const a = new Map(en.strings);
  say(a.size === pt.strings.length, 'the tables hold ' + a.size + ' strings in English and ' + pt.strings.length + ' in ' + lang.name);
  const moved = pt.strings.filter(([path, v]) => a.get(path) !== v && !(own(src, a.get(path) || '') || own(src, keyOf(a.get(path) || ''))));
  say(!moved.length, moved.length + ' strings changed that are no text of the pack: ' + JSON.stringify(moved.slice(0, 3)));
  const ids = pt.strings.filter(([path, v]) => a.get(path) !== v && /^[a-z0-9_.:/#-]*$/.test(a.get(path) || ''));
  say(ids.every(([path]) => !/\.(id|kind|type|slot|cls|art|icon|sprite)$/.test(path)), 'an id was translated: ' + JSON.stringify(ids.slice(0, 3)));
  say(pt.frozen === 0, pt.frozen + ' tables are left open in ' + lang.name);
  for (const [k, w] of Object.entries(lang.reads)) say(pt.says[k].includes(w), k + ' reads ' + JSON.stringify(pt.says[k]) + ', not ' + w);
  say(en.says.ground.includes('Mill Cellar') && en.says.whole === '22,800' && en.says.dec === '2.5' && en.says.many === 'Bronze Bars' && en.says.fed === 'fed the Great Hearth a [[item:bones]].', 'English moved: ' + JSON.stringify(en.says));
  say(en.says.jobs === pt.says.jobs, 'the jobs differ');
  return out;
}

/** LP-11: one legal page against its English. `extra`: the one quote the translation adds. Pure. */
export function legalFaults(name, en, pt, lang = LANGS['pt-BR']) {
  const out = [], clean = (s) => s.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const a = clean(en).split('\n'), b = clean(pt).split('\n');
  const count = (l, re) => l.filter((x) => re.test(x)).length;
  for (const [what, re, more] of [['sections', /^##? /, 0], ['bullets', /^\* /, 0], ['quotes', /^> /, 1], ['paragraphs', /^[^#*>\s]|^\*\*/, 0]]) if (count(a, re) + more !== count(b, re)) out.push('LP-11 ' + name + ': ' + count(a, re) + ' ' + what + ' in English, ' + count(b, re) + ' in ' + lang.name);
  const links = (l) => (l.join('\n').match(/https?:\/\/[^\s)\],]+/g) || []).sort().join(' ');
  if (links(a) !== links(b)) out.push('LP-11 ' + name + ': its links differ');
  const nums = (l) => (l.join('\n').replace(/https?:\S+/g, '').match(/\d+(\.\d+)?/g) || []).sort().join(' ');
  if (nums(a) !== nums(b)) out.push('LP-11 ' + name + ': its numbers differ: ' + nums(a) + ' / ' + nums(b));
  if (!lang.legal.test(pt)) out.push('LP-11 ' + name + ': it does not say the English page stands');
  return out;
}

/** LP-12: the English words a module's code picks by a count. Pure. */
const PICKED = [/=== 1 \? '([a-z]+)' : '\1(?:s|es)'/g, /\['([a-z]+)', '\1(?:s|es)'\]/g, /plural\([^;\n]*?'([a-z]+)', '\1(?:s|es)'\)/g];
export function pickedWords(file, code) {
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  return PICKED.flatMap((re) => bare.match(re) || []).map((m) => 'LP-12 ' + file + ' picks an English word in code: ' + m);
}

/** LP-8: the names a sentence bends. */
async function nameFaults(w) {
  const out = [], names = new Set(Object.values(w.src));
  const { HUNT_INDEX } = await import(at('src/data/hunts.js'));
  if (!w.lang.forms) {
    const NO_ARTICLE = ['Wickstead'];   // names that take none
    const { ART } = await import(at('src/data/text/pt-BR/articles.js'));
    for (const h of Object.values(HUNT_INDEX)) { const n = w.src[h.name]; if (n && !own(ART, n) && !NO_ARTICLE.includes(n)) out.push('LP-8 ' + n + ' has no article in src/data/text/pt-BR/articles.js'); }
    const { MONSTERS } = await import(at('src/data/monsters.js'));
    for (const m of Object.values(MONSTERS)) { const n = w.src[m.name]; if (n && !own(ART, n)) out.push('LP-8 the monster ' + n + ' has no article in src/data/text/pt-BR/articles.js'); }
    for (const n of Object.keys(ART)) if (!names.has(n)) out.push('LP-8 no text is written ' + n);
    return out;
  }
  const { bends, NAMES } = await import(at('src/data/text/pl-PL/cases.js'));
  const { counts } = await import(at('src/data/text/pl-PL/plurals.js'));
  const { BOSS_CALLS } = await import(at('src/data/boss-calls.js'));
  const { ITEMS } = await import(at('src/data/items.js'));
  const said = (en) => w.src[own(w.src, en) ? en : w.keyOf(en)];
  for (const h of Object.values(HUNT_INDEX)) if (!bends(said(h.name), 'w')) out.push('LP-8 ' + said(h.name) + ' has no forms in src/data/text/pl-PL/cases.js');
  for (const b of Object.values(BOSS_CALLS)) if (!bends(said(b.boss), 'acc')) out.push('LP-8 ' + said(b.boss) + ' has no "acc" in src/data/text/pl-PL/cases.js');
  for (const it of Object.values(ITEMS)) if (it.n && !counts(said(it.n) || '')) out.push('LP-8 the noun of ' + JSON.stringify(said(it.n)) + ' has no counts in src/data/text/pl-PL/plurals.js');
  for (const n of NAMES) if (!names.has(n)) out.push('LP-8 no text is written ' + n);
  return out;
}

async function gate(code) {
  const w = await world(code), { lang } = w;
  const fails = faults(w);
  for (const f of pageFiles(ROOT)) if (f.endsWith('.js') && !/^src\/(core|vendor)\/|^src\/data\/glossary\.js$/.test(f)) fails.push(...pickedWords(f, readFileSync(join(ROOT, f), 'utf8')));
  const tables = tablesText(tableRows(w.data));
  if (readFileSync(join(ROOT, WORD_TABLES), 'utf8').replace(/\r\n/g, '\n') !== tables) fails.push('LP-7 ' + WORD_TABLES + ' is stale: node tests/lang-pack.mjs --write');
  fails.push(...await nameFaults(w));
  const every = new Set();
  for (const f of w.tables) every.add(f + ' ');
  const places = await allPlaces(w.tables);
  for (const [re, why] of NOT_READ) if (!places.some((p) => re.test(p))) fails.push('LP-10 the rule ' + re + ' (' + why + ') matches nothing');
  const page = (f) => readFileSync(join(ROOT, f), 'utf8');
  const { LEGAL_PATHS } = await import(at('src/session/server.js'));
  for (const f of ['legal/PRIVACY_POLICY.md', 'legal/TERMS_OF_SERVICE.md']) {
    const mine = w.src[f];
    if (!LEGAL_PATHS.includes(mine)) fails.push('LP-11 the reader may not fetch ' + mine);
    fails.push(...legalFaults(mine, page(f), page(mine), lang));
  }
  const { REPLAY } = await import(at('src/data/privacy.js'));
  if (!page(w.src['legal/PRIVACY_POLICY.md']).includes('**' + w.src[REPLAY.label] + '**')) fails.push('LP-11 the ' + lang.name + ' policy does not name the recording switch by its label');
  fails.push(...pageFaults(run('en'), run(code), w.src, w.keyOf, lang));
  return { w, fails };
}

/* every place a word stands, the ones never read too */
async function allPlaces(tables) {
  const out = [];
  for (const f of tables) {
    const m = await import(at(f)), seen = new Set();
    const walk = (v, path) => {
      if (typeof v === 'string') { out.push(f + ' ' + path); return; }
      if (v === null || typeof v !== 'object' || seen.has(v) || ArrayBuffer.isView(v) || v instanceof Set || (Array.isArray(v) && typeof v[0] === 'number')) return;
      seen.add(v);
      if (v instanceof Map) { for (const [k, x] of v) walk(x, path + '.' + k); return; }
      for (const k of Object.keys(v)) walk(v[k], path + '.' + k);
    };
    for (const k of Object.keys(m)) walk(m[k], k);
  }
  return out;
}

if (process.argv.includes('--write')) {
  const files = pageFiles(ROOT).filter(isTable);
  writeFileSync(join(ROOT, WORD_TABLES), tablesText(tableRows(await dataWords(ROOT, files))));
  console.log('lang-pack: ' + WORD_TABLES + ' written');
}

if (process.argv.includes('--selftest')) {
  const w = await world('pt-BR'), pl = await world('pl-PL');
  const plant = (name, rule, edit, w0 = w) => {
    const clean = faults(w0);
    const c = { ...w0, rows: { ...w0.rows }, src: { ...w0.src }, wants: new Map(w0.wants), TEXT: { ...w0.TEXT } };
    edit(c);
    const red = faults(c).filter((f) => !clean.includes(f));
    const ok = red.some((f) => f.startsWith(rule));
    console.log((ok ? '  ok   ' : '  RED  ') + name + ' -> ' + rule + (ok ? '' : ': ' + JSON.stringify(red.slice(0, 2))));
    return ok;
  };
  const oks = [
    plant('a row with no Portuguese', 'LP-1', (c) => { delete c.rows['hunts.level_band']; }),
    plant('a new English row', 'LP-1', (c) => { c.TEXT.hunts = { ...c.TEXT.hunts, brand_new: 'A brand new line' }; }),
    plant('a row the English dropped', 'LP-1', (c) => { c.rows['hunts.long_gone'] = 'Sumiu'; }),
    plant('a plural row said once', 'LP-1', (c) => { const id = Object.keys(c.rows).find((k) => typeof c.rows[k] === 'object'); c.rows[id] = c.rows[id].other; }),
    plant('a changed item name', 'LP-2', (c) => { c.wants.set('Bronze Helm of Somewhere', 'src/data/items.js ITEMS.x.n'); }),
    plant('a sentence nothing asks for', 'LP-2', (c) => { c.src['Nobody says this'] = 'Ninguém diz isto'; }),
    plant('a sign-in word that comes with the game', 'LP-2', (c) => { c.signIn = { ...c.signIn }; delete c.signIn['Credits']; }),
    plant('a lost placeholder', 'LP-3', (c) => { c.rows['hunts.level_band'] = 'Níveis {lo}'; }),
    plant('a text left in English', 'LP-4', (c) => { c.rows['satchel.sold'] = c.TEXT.satchel.sold; }),
    plant('an English word left', 'LP-4', (c) => { c.rows['satchel.sold'] = 'Vendido the.'; }),
    plant('another word for Stamina', 'LP-5', (c) => { const [k] = Object.entries(c.TEXT.prep).find(([, v]) => typeof v === 'string' && /\bStamina\b/.test(v) && !/\{/.test(v)) || []; c.rows['prep.' + k] = 'Energia'; }),
    plant('a yes/no test with no word to deny', 'LP-14', (c) => { c.src['the fight is on'] = 'luta em andamento'; }),
    plant('the same in Polish', 'LP-14', (c) => { c.src['the fight is on'] = 'walka trwa'; }, pl),
    plant('an English tooltip that reads the same denied', 'LP-14', (c) => { c.yesNo = [...c.yesNo, 'Target winding up']; }),
    plant('a semicolon', 'LP-6', (c) => { c.rows['satchel.sold'] = 'Vendido; pronto.'; }),
    plant('a row with no Polish', 'LP-1', (c) => { delete c.rows['hunts.level_band']; }, pl),
    plant('an English word left in Polish', 'LP-4', (c) => { c.rows['satchel.sold'] = 'Sprzedano the.'; }, pl),
    plant('two forms of three', 'LP-13', (c) => { c.rows['hunts.range_under'] = '{count} [Poziom|Poziomy] poniżej tego łowiska'; }, pl),
    plant('a form nobody knows', 'LP-13', (c) => { c.rows['hunts.off_party_out'] = c.rows['hunts.off_party_out'].replace('{ground:w}', '{ground:gdzie}'); }, pl),
    plant('a data row with forms no reader fills', 'LP-13', (c) => { const k = Object.keys(c.src).find((x) => x.includes('{spell}')); c.src[k] = c.src[k].replace('{spell}', '{spell:acc}'); }, pl),
    plant('a form asked for in Portuguese', 'LP-13', (c) => { c.rows['hunts.lead_hunting'] = c.rows['hunts.lead_hunting'].replace('{ground}', '{ground:w}'); }),
  ];
  const bent8 = await nameFaults({ ...pl, src: { ...pl.src, 'Mill Cellar': 'Nowa Piwnica', 'Bronze Bar': 'Brązowe Coś' } });
  const beast8 = await nameFaults({ ...w, src: { ...w.src, 'Rat King': 'Rato Coroado' } });
  const red8 = bent8.length >= 2 && !(await nameFaults(pl)).length && beast8.some((f) => /monster Rato Coroado/.test(f)) && !(await nameFaults(w)).length;
  console.log((red8 ? '  ok   ' : '  RED  ') + 'a ground with no forms, an item with no counts, a monster with no article -> LP-8');
  const en = run('en'), pt = run('pt-BR');
  const bent = { ...pt, strings: pt.strings.map(([p, v], i) => [p, i === 7 ? 'Outra Coisa' : v]) };
  const red9 = pageFaults(en, bent, {}, w.keyOf, w.lang).length > 0 && pageFaults(en, { ...pt, frozen: 3 }, w.src, w.keyOf, w.lang).length > 0;
  console.log((red9 ? '  ok   ' : '  RED  ') + 'a table changed behind the pack, one left open -> LP-9');
  const legal = readFileSync(join(ROOT, 'legal/PRIVACY_POLICY.md'), 'utf8'), legalPt = readFileSync(join(ROOT, w.src['legal/PRIVACY_POLICY.md']), 'utf8');
  const red11 = legalFaults('p', legal, legalPt.replace('60 dias', '90 dias')).length > 0 && legalFaults('p', legal + '\n* One more thing\n', legalPt).length > 0 && !legalFaults('p', legal, legalPt).length;
  console.log((red11 ? '  ok   ' : '  RED  ') + 'a legal page changed in one language -> LP-11');
  const red12 = ["n === 1 ? 'hero' : 'heroes'", "const u = ['account', 'accounts']", "plural(r.n, 'time', 'times')"].every((c) => pickedWords('f', c).length === 1) && !pickedWords('f', "/* ['hero', 'heroes'] */ t('town.heroes_on_board', { count: n })").length;
  console.log((red12 ? '  ok   ' : '  RED  ') + 'a singular and plural picked in code -> LP-12');
  const green = oks.every(Boolean) && red8 && red9 && red11 && red12;
  console.log(green ? '✓ lang-pack --selftest: ' + (oks.length + 4) + ' planted faults caught' : '✗ lang-pack --selftest');
  process.exit(green ? 0 : 1);
}

const asked = process.argv.includes('--lang') ? [process.argv[process.argv.indexOf('--lang') + 1]] : Object.keys(LANGS);
let red = 0;
for (const code of asked) {
  const { w, fails } = await gate(code);
  if (fails.length) {
    red++;
    console.error('✗ lang-pack: ' + fails.length + ' faults (the ' + w.lang.name + ' is in src/data/text/' + code + '/)');
    for (const f of fails.slice(0, Number(process.env.LANG_PACK_SHOW) || 60)) console.error('  ' + f);
  } else console.log('✓ lang-pack: ' + Object.keys(w.rows).length + ' rows and ' + Object.keys(w.src).length + ' sentences read in ' + w.lang.name + ', none missing, none left over');
}
process.exit(red ? 1 : 0);
