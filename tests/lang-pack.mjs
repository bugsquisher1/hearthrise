#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/lang-pack.mjs — THE GAME READS IN PORTUGUESE, WHOLE (lane/pt-br, Tyler 2026-12-17: "I need a Portuguese language toggle and i need it to be perfect").
//
//   node tests/lang-pack.mjs             the gate
//   node tests/lang-pack.mjs --write     write src/app/word-tables.js afresh, then the gate
//   node tests/lang-pack.mjs --selftest  each planted fault must turn its rule red
//
// WRITING ENGLISH AFTER THIS LANE: a new or changed English text is red here until its Portuguese stands beside it, in src/data/text/pt-BR/
// (a text-table row: the surface's file, the same key; a sentence a data row holds: data/<the module>.js, its English the key, its numbers "#").
//
//   LP-1  ROWS: every row of src/data/text/* is in the pack in the same shape (a string, or { one, other }), and the pack holds no other.
//   LP-2  SENTENCES: every English text a data table, a word table (loc) or a say() holds is in the pack, and the pack holds none that nothing asks for.
//   LP-3  PLACEHOLDERS: a translation holds its English's {placeholders}, every one and no other, its numbers and its line breaks.
//   LP-4  TRANSLATED: no text reads the same in both languages but those tools/lang/glossary.json lists (names, "Chat"), and none keeps an English word.
//   LP-5  THE GLOSSARY: a game word is always the same Portuguese word (tools/lang/glossary.json terms).
//   LP-6  TYPE: no straight quote, no semicolon, no em dash that the English lacks, no double space, no tag; edges as the English's.
//   LP-7  THE TABLES FILE: src/app/word-tables.js imports every module whose words are put in place, and no other (--write).
//   LP-8  NAMES: every hunting ground's article is known (src/data/text/pt-BR/articles.js) or it is listed there as taking none.
//   LP-9  THE PAGE IN PORTUGUESE (a process of its own): the tables stand, differ from English in words alone, are frozen, and the readers answer:
//         plurals, decimals, "no Porão do Moinho", a server's line; and in English nothing of it runs.
//   LP-10 tools/lang/not-read.mjs: every rule still matches something.
//   LP-11 THE LEGAL PAGES: legal/pt-BR/* have the English pages' sections, bullets, quotes, links, dates and numbers, say they are a
//         translation, name the recording switch by its Portuguese label, and the reader may fetch each (src/session/server.js LEGAL_PATHS).
//   LP-12 NO WORD PICKED IN CODE: no page module chooses an English singular or plural itself (n === 1 ? 'hero' : 'heroes', ['hero', 'heroes'],
//         plural(n, 'time', 'times')); glossary.js keeps its forms, which only tests read. It is a { one, other } text row, so it has its Portuguese.
// Exit: 0 green · 1 a rule red · 2 harness error.
// ci-step: client-guards | Language pack - the game reads in Portuguese, whole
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

/* ── THE PAGE IN PORTUGUESE, in a process of its own (the language is picked once a process) ── */
async function shapeOf(code) {
  if (code !== 'en') {
    globalThis.HearthriseLanguage = { code, at: 1, say: (en, pt) => pt };
    Object.freeze = Object.assign((o) => o, { was: Object.freeze });
    await import(at('src/app/in-language.js'));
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
      const word = isWord(v) || /[À-ÿ]/.test(v) || L.LANG() !== 'en';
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
    ground: t('hunts.lead_hunting', { ground: HUNT_INDEX.mill_cellar.name }), sewer: t('hunts.lead_hunting', { ground: HUNT_INDEX.millrace_sewer.name }),
    dec: L.say('{n}', { n: 2.5 }), whole: F.whole(22800), short: F.short(34500), many: manyName(ITEMS.bronze_bar.n), list: L.joinWords(['A', 'B', 'C']),
    zero: t('hunts.range_under', { count: 0 }), jobs: jobRecipes().length,
    fed: noticeLine(HERO_LINES, 'fed the Great Hearth a [[item:bones]].'), town: noticeLine(TOWN_LINES, 'Havora Hearthrise over. Next: Sunday 3 January at 22:00 UTC'),
  };
  process.stdout.write(JSON.stringify({ strings, frozen, says }));
}
if (process.argv[2] === '--as') { await shapeOf(process.argv[3]); process.exit(0); }

/* ── THE RULES ── */
const HOLDS = /\{([a-z][A-Za-z0-9_]*)\}/g;
const holds = (s) => Array.from(new Set(Array.from(s.matchAll(HOLDS), (m) => m[1]))).sort().join();   // a name may stand twice in one language
const bare = (s) => s.replace(/\{[^}]*\}/g, '·');
const digits = (s) => (bare(s).match(/\d+/g) || []).map(Number).sort((a, b) => a - b).join();
const ENGLISH = /(?<![\p{L}’'])(the|and|with|your|you|from|this|that|have|not|will|when|every|each|of|for|is|are|was|to|by|at|on|an|hero|heroes|hunt|hunts|level|gold)(?![\p{L}’'])/iu;

/** Every fault in the pack against the texts. Pure, so the selftest can plant one. `world`: { TEXT, src (a Set of English keys), rows, say, glossary }. */
export function faults({ TEXT, wants, rows, src, glossary, keyOf }) {
  const out = [], same = new Set(glossary.same), terms = Object.entries(glossary.terms).map(([en, pt]) => [new RegExp('(?<![\\w-])' + en + '(?![\\w-])'), pt.map((p) => p.toLowerCase()), en]);
  const pair = (where, en, pt, numbers = true) => {
    const bad = (rule, what) => out.push(rule + ' ' + where + ': ' + what + '\n        en ' + JSON.stringify(en) + '\n        pt ' + JSON.stringify(pt));
    if (typeof pt !== 'string' || (!pt.trim() && en.trim())) { bad('LP-3', 'empty'); return; }
    if (holds(en) !== holds(pt)) bad('LP-3', 'its placeholders differ');
    if (numbers && digits(en) !== digits(pt) && !(/\bonce\b/.test(en) && digits(en + ' 1') === digits(pt))) bad('LP-3', 'its numbers differ');
    if ((en.match(/\n/g) || []).length !== (pt.match(/\n/g) || []).length) bad('LP-3', 'its line breaks differ');
    if (en === pt && /[A-Za-z]{3,}/.test(bare(en)) && !same.has(en)) bad('LP-4', 'not translated (a word that reads alike goes in tools/lang/glossary.json `same`)');
    if (en !== pt && !same.has(en) && !/\.md$/.test(en)) { const w = ENGLISH.exec(bare(pt).replace(/Level Up/gi, '')); if (w) bad('LP-4', 'an English word is left: ' + w[0]); }
    for (const [re, pts, word] of terms) if (re.test(bare(en)) && !pts.some((p) => pt.toLowerCase().includes(p))) bad('LP-5', word + ' is written ' + pts.join(' or '));
    if (/[;"]|\p{L}'\p{L}| {2}|<\/?[a-z]/u.test(bare(pt)) && !/[;"]| {2}|<\/?[a-z]/.test(bare(en))) bad('LP-6', 'a quote, semicolon, tag or double space');
    if (/—/.test(pt) && !/—/.test(en)) bad('LP-6', 'an em dash');
    if (/^\s*/.exec(en)[0] !== /^\s*/.exec(pt)[0] || /\s*$/.exec(en)[0] !== /\s*$/.exec(pt)[0]) bad('LP-6', 'its edges differ');
  };
  const ids = new Set();
  for (const [surface, table] of Object.entries(TEXT)) for (const [k, en] of Object.entries(table)) {
    const id = surface + '.' + k, pt = rows[id];
    ids.add(id);
    if (pt === undefined) { out.push('LP-1 ' + id + ' has no Portuguese: ' + JSON.stringify(en)); continue; }
    if (typeof en !== typeof pt || (typeof en === 'object' && Object.keys(en).sort().join() !== Object.keys(pt).sort().join())) { out.push('LP-1 ' + id + ': not the English row\'s shape'); continue; }
    if (typeof en === 'string') pair(id, en, pt); else for (const f of Object.keys(en)) pair(id + ' ' + f, en[f], pt[f]);
  }
  for (const id of Object.keys(rows)) if (!ids.has(id)) out.push('LP-1 ' + id + ' is in the pack and no row of src/data/text');
  const asked = new Set();
  for (const [en, where] of wants) {
    const key = own(src, en) ? en : keyOf(en);
    asked.add(key);
    if (!own(src, key)) { out.push('LP-2 ' + where + ' has no Portuguese: ' + JSON.stringify(en)); continue; }
    const n = (key.match(/#/g) || []).length;
    if (key !== en && n !== (src[key].match(/#\d?/g) || []).length) out.push('LP-3 ' + where + ': ' + n + ' numbers in the English, not in ' + JSON.stringify(src[key]));
    pair(where, key === en ? en : key.replace(/#/g, '0'), key === en ? src[key] : src[key].replace(/#\d?/g, '0'), key === en);
  }
  for (const key of Object.keys(src)) if (!asked.has(key)) out.push('LP-2 the pack holds a sentence nothing asks for: ' + JSON.stringify(key));
  return out;
}

async function world() {
  const files = pageFiles(ROOT), tables = files.filter(isTable);
  const says = sayTexts(ROOT, files), data = await dataWords(ROOT, tables), bareSet = await bareWords(ROOT, tables);
  const wants = new Map();
  for (const [en, f] of says) wants.set(en, f);
  for (const [en, places] of data) wants.set(en, places[0]);
  for (const en of bareSet) if (!wants.has(en)) wants.set(en, 'a loc() table');
  const { TEXT } = await import(at('tests/_text-table.mjs'));
  const { PACK } = await import(at('src/data/text/pt-BR/pack.js'));
  const { SIGN_IN } = await import(at('src/data/text/pt-BR/sign-in.js'));
  const { keyOf } = await import(at('src/data/lang.js'));
  return { TEXT, wants, rows: PACK.rows, src: { ...PACK.src, ...SIGN_IN.src }, glossary: JSON.parse(readFileSync(join(ROOT, 'tools/lang/glossary.json'), 'utf8')), keyOf, data, tables, PACK, SIGN_IN };
}

const run = (code) => {
  const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--as', code], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error('the ' + code + ' process: ' + r.stderr.slice(0, 2000));
  return JSON.parse(r.stdout);
};

/** LP-9: the two languages' tables side by side. */
function pageFaults(en, pt, src, keyOf) {
  const out = [], say = (ok, what) => { if (!ok) out.push('LP-9 ' + what); };
  const a = new Map(en.strings);
  say(a.size === pt.strings.length, 'the tables hold ' + a.size + ' strings in English and ' + pt.strings.length + ' in Portuguese');
  const moved = pt.strings.filter(([path, v]) => a.get(path) !== v && !(own(src, a.get(path) || '') || own(src, keyOf(a.get(path) || ''))));
  say(!moved.length, moved.length + ' strings changed that are no text of the pack: ' + JSON.stringify(moved.slice(0, 3)));
  const ids = pt.strings.filter(([path, v]) => a.get(path) !== v && /^[a-z0-9_.:/#-]*$/.test(a.get(path) || ''));
  say(ids.every(([path]) => !/\.(id|kind|type|slot|cls|art|icon|sprite)$/.test(path)), 'an id was translated: ' + JSON.stringify(ids.slice(0, 3)));
  say(pt.frozen === 0, pt.frozen + ' tables are left open in Portuguese');
  const want = { ground: 'no Porão do Moinho', sewer: 'no Esgoto', dec: '2,5', whole: '22.800', short: '34,5k', many: 'Barras de Bronze', list: 'A, B e C', zero: '0 Níveis', fed: '[[item:bones]]', town: 'domingo, 3 de janeiro, às 22:00 UTC' };
  for (const [k, w] of Object.entries(want)) say(pt.says[k].includes(w), k + ' reads ' + JSON.stringify(pt.says[k]) + ', not ' + w);
  say(en.says.ground.includes('Mill Cellar') && en.says.whole === '22,800' && en.says.dec === '2.5' && en.says.many === 'Bronze Bars' && en.says.fed === 'fed the Great Hearth a [[item:bones]].', 'English moved: ' + JSON.stringify(en.says));
  say(en.says.jobs === pt.says.jobs, 'the jobs differ');
  return out;
}

/** LP-11: one legal page against its English. `extra`: the one quote the translation adds. Pure. */
export function legalFaults(name, en, pt) {
  const out = [], clean = (s) => s.replace(/\r/g, '').replace(/<!--[\s\S]*?-->/g, '');
  const a = clean(en).split('\n'), b = clean(pt).split('\n');
  const count = (l, re) => l.filter((x) => re.test(x)).length;
  for (const [what, re, more] of [['sections', /^##? /, 0], ['bullets', /^\* /, 0], ['quotes', /^> /, 1], ['paragraphs', /^[^#*>\s]|^\*\*/, 0]]) if (count(a, re) + more !== count(b, re)) out.push('LP-11 ' + name + ': ' + count(a, re) + ' ' + what + ' in English, ' + count(b, re) + ' in Portuguese');
  const links = (l) => (l.join('\n').match(/https?:\/\/[^\s)\],]+/g) || []).sort().join(' ');
  if (links(a) !== links(b)) out.push('LP-11 ' + name + ': its links differ');
  const nums = (l) => (l.join('\n').replace(/https?:\S+/g, '').match(/\d+(\.\d+)?/g) || []).sort().join(' ');
  if (nums(a) !== nums(b)) out.push('LP-11 ' + name + ': its numbers differ: ' + nums(a) + ' / ' + nums(b));
  if (!/vale a versão em inglês/.test(pt)) out.push('LP-11 ' + name + ': it does not say the English page stands');
  return out;
}

/** LP-12: the English words a module's code picks by a count. Pure. */
const PICKED = [/=== 1 \? '([a-z]+)' : '\1(?:s|es)'/g, /\['([a-z]+)', '\1(?:s|es)'\]/g, /plural\([^;\n]*?'([a-z]+)', '\1(?:s|es)'\)/g];
export function pickedWords(file, code) {
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  return PICKED.flatMap((re) => bare.match(re) || []).map((m) => 'LP-12 ' + file + ' picks an English word in code: ' + m);
}

async function gate() {
  const w = await world();
  const fails = faults(w);
  for (const f of pageFiles(ROOT)) if (f.endsWith('.js') && !/^src\/(core|vendor)\/|^src\/data\/glossary\.js$/.test(f)) fails.push(...pickedWords(f, readFileSync(join(ROOT, f), 'utf8')));
  const tables = tablesText(tableRows(w.data));
  if (readFileSync(join(ROOT, WORD_TABLES), 'utf8').replace(/\r\n/g, '\n') !== tables) fails.push('LP-7 ' + WORD_TABLES + ' is stale: node tests/lang-pack.mjs --write');
  const NO_ARTICLE = ['Wickstead'];   // names that take none
  const { ART } = await import(at('src/data/text/pt-BR/articles.js'));
  const { HUNT_INDEX } = await import(at('src/data/hunts.js'));
  for (const h of Object.values(HUNT_INDEX)) { const n = w.src[h.name]; if (n && !own(ART, n) && !NO_ARTICLE.includes(n)) fails.push('LP-8 ' + n + ' has no article in src/data/text/pt-BR/articles.js'); }
  const names = new Set(Object.values(w.src));
  for (const n of Object.keys(ART)) if (!names.has(n)) fails.push('LP-8 no text is written ' + n);
  const every = new Set();
  for (const f of w.tables) every.add(f + ' ');
  const places = await allPlaces(w.tables);
  for (const [re, why] of NOT_READ) if (!places.some((p) => re.test(p))) fails.push('LP-10 the rule ' + re + ' (' + why + ') matches nothing');
  const page = (f) => readFileSync(join(ROOT, f), 'utf8');
  const { LEGAL_PATHS } = await import(at('src/session/server.js'));
  for (const f of ['legal/PRIVACY_POLICY.md', 'legal/TERMS_OF_SERVICE.md']) {
    const mine = w.src[f];
    if (!LEGAL_PATHS.includes(mine)) fails.push('LP-11 the reader may not fetch ' + mine);
    fails.push(...legalFaults(mine, page(f), page(mine)));
  }
  const { REPLAY } = await import(at('src/data/privacy.js'));
  if (!page(w.src['legal/PRIVACY_POLICY.md']).includes('**' + w.src[REPLAY.label] + '**')) fails.push('LP-11 the Portuguese policy does not name the recording switch by its label');
  fails.push(...pageFaults(run('en'), run('pt-BR'), w.src, w.keyOf));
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
  const w = await world();
  const clean = faults(w);
  const plant = (name, rule, edit) => {
    const c = { ...w, rows: { ...w.rows }, src: { ...w.src }, wants: new Map(w.wants), TEXT: { ...w.TEXT } };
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
    plant('a lost placeholder', 'LP-3', (c) => { c.rows['hunts.level_band'] = 'Níveis {lo}'; }),
    plant('a text left in English', 'LP-4', (c) => { c.rows['satchel.sold'] = c.TEXT.satchel.sold; }),
    plant('an English word left', 'LP-4', (c) => { c.rows['satchel.sold'] = 'Vendido the.'; }),
    plant('another word for Stamina', 'LP-5', (c) => { const [k] = Object.entries(c.TEXT.prep).find(([, v]) => typeof v === 'string' && /\bStamina\b/.test(v) && !/\{/.test(v)) || []; c.rows['prep.' + k] = 'Energia'; }),
    plant('a semicolon', 'LP-6', (c) => { c.rows['satchel.sold'] = 'Vendido; pronto.'; }),
  ];
  const en = run('en'), pt = run('pt-BR');
  const bent = { ...pt, strings: pt.strings.map(([p, v], i) => [p, i === 7 ? 'Outra Coisa' : v]) };
  const red9 = pageFaults(en, bent, {}, w.keyOf).length > 0 && pageFaults(en, { ...pt, frozen: 3 }, w.src, w.keyOf).length > 0;
  console.log((red9 ? '  ok   ' : '  RED  ') + 'a table changed behind the pack, one left open -> LP-9');
  const legal = readFileSync(join(ROOT, 'legal/PRIVACY_POLICY.md'), 'utf8'), legalPt = readFileSync(join(ROOT, w.src['legal/PRIVACY_POLICY.md']), 'utf8');
  const red11 = legalFaults('p', legal, legalPt.replace('60 dias', '90 dias')).length > 0 && legalFaults('p', legal + '\n* One more thing\n', legalPt).length > 0 && !legalFaults('p', legal, legalPt).length;
  console.log((red11 ? '  ok   ' : '  RED  ') + 'a legal page changed in one language -> LP-11');
  const red12 = ["n === 1 ? 'hero' : 'heroes'", "const u = ['account', 'accounts']", "plural(r.n, 'time', 'times')"].every((c) => pickedWords('f', c).length === 1) && !pickedWords('f', "/* ['hero', 'heroes'] */ t('town.heroes_on_board', { count: n })").length;
  console.log((red12 ? '  ok   ' : '  RED  ') + 'a singular and plural picked in code -> LP-12');
  const green = oks.every(Boolean) && red9 && red11 && red12;
  console.log(green ? '✓ lang-pack --selftest: ' + (oks.length + 3) + ' planted faults caught' : '✗ lang-pack --selftest');
  process.exit(green ? 0 : 1);
}

const { w, fails } = await gate();
if (fails.length) {
  console.error('✗ lang-pack: ' + fails.length + ' faults (the Portuguese is in src/data/text/pt-BR/)');
  for (const f of fails.slice(0, Number(process.env.LANG_PACK_SHOW) || 60)) console.error('  ' + f);
  process.exit(1);
}
console.log('✓ lang-pack: ' + Object.keys(w.rows).length + ' rows and ' + Object.keys(w.src).length + ' sentences read in Portuguese, none missing, none left over');
process.exit(0);
