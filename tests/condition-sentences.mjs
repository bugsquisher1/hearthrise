#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/condition-sentences.mjs — EVERY CASTING RULE THE EDITOR CAN BUILD READS AS A SENTENCE, IN THREE LANGUAGES.
//
// The owner saw "Cast Mend when your HP fewer than 50%" (fin3): Configure action's comparison list was known by its operator ids alone
// (configure-action.js fill), a percent and a count share those ids, so a line that turned from a count to a percent kept "fewer than".
// This walks every metric, subject, operator and a spread of values in src/data/condition-metrics.js through the words the slot's
// summary and the picker read (src/shell/bar-draft.js conditionWords, conditionTip, opWords, countNoun), in English, Portuguese and Polish.
//
//   CS-1  no percent is compared by a count's words: never "fewer than", "more than" (or the languages' own) before a number with %
//   CS-2  every sentence has its verb (en is/has/have/would hit/lack; pt é/está/tem/acertaria; pl jest/wynosi/to/ma/masz/trafi)
//   CS-3  a count's noun agrees with its number (en "1 monster", "2 monsters"; pl "2 potwory", "5 potworów")
//   CS-4  the picker's list is known by its words too (bar-draft.js pickerKey): a percent's six comparisons and a count's are two lists
//   CS-5  nothing is left unfilled: no {placeholder}, no [a|b|c] forms, no "undefined"
//
//   node tests/condition-sentences.mjs            the rules
//   node tests/condition-sentences.mjs --mutate   every planted defect must turn a rule RED
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: client-guards | Casting rules read as sentences - every condition, in three languages
// ci-run: node tests/condition-sentences.mjs
// ci-run: node tools/mutant-gate.mjs node tests/condition-sentences.mjs --mutate
// mutant-anchors: src/shell/bar-draft.js src/data/text/bar.js src/data/text/pl-PL/bar.js src/data/text/pl-PL/data/condition-metrics.js
// ════════════════════════════════════════════════════════════════════════
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { planted, ROOT } from './_pure-guard.mjs';

const LANGS = ['en', 'pt-BR', 'pl-PL'];
const SELF = fileURLToPath(import.meta.url);

/* THE WALK (a child per language: a page's language is set before its first module loads, src/platform/language.js). Prints JSON rows. */
async function walk(code, base) {
  const at = (f) => pathToFileURL(join(base, f)).href;
  if (code !== 'en') {
    /** @type {any} */ (globalThis).HearthriseLanguage = { code };
    const was = Object.freeze; Object.freeze = Object.assign((o) => o, { was });
    await import(at('src/data/lang.js'));
    await import(at(code === 'pl-PL' ? 'src/app/in-polish.js' : 'src/app/in-language.js'));
  }
  const { METRICS, VALUE_IDS } = await import(at('src/data/condition-metrics.js'));
  const bd = await import(at('src/shell/bar-draft.js'));
  const rows = [];
  for (const m of METRICS) {
    const subs = m.subject ? Object.keys(m.subject) : [undefined];
    const vals = m.value === 'pct' ? [0, 50, 100] : m.value === 'count' ? [0, 1, 2, 5, 12, 22] : m.value === 'bool' ? [true, false] : VALUE_IDS[m.value].slice(0, 3);
    for (const subject of subs) for (const op of m.ops) for (const value of vals) {
      const c = { metric: m.id, op, value, subject };
      rows.push({ id: m.id + (subject ? '/' + subject : '') + ' ' + op + ' ' + value, kind: m.value, value, words: bd.conditionWords(c), tip: bd.conditionTip(c),
        op: bd.opWords(op, m), noun: bd.countNoun(m, value) });
    }
  }
  const pairs = (kind) => METRICS.find((m) => m.value === kind).ops.map((o) => [o, bd.opWords(o, METRICS.find((m) => m.value === kind))]);
  return { rows, keys: { pct: bd.pickerKey(pairs('pct')), count: bd.pickerKey(pairs('count')) } };
}

const VERB = {
  en: /\b(is|has|have|would hit|lack|lacks)\b/,
  'pt-BR': /(^|\s)(é|está|tem|acertaria)(\s|$)/,
  'pl-PL': /(^|\s)(jest|wynosi|to|ma|masz|trafi)(\s|$)/,
};
/* a count's own comparisons, which never stand before a percent (a percent's are "is below", "está abaixo de", "jest poniżej") */
const COUNT_WORDS = { en: /(\b(fewer than|more than|any number but)|(?<!\bis )\b(at least|at most|exactly)) \d+%/,
  'pt-BR': /(?<!(está|é) )\b(menos de|mais de|um número diferente de|pelo menos|no máximo|exatamente) \d+%/, 'pl-PL': /(mniej niż|więcej niż|inną liczbę niż) \d+%/ };
/* a count's noun by its number: [regex of a wrong pair] */
const AGREE = {
  en: [/\b1 (monsters|heroes|stacks|Bleed stacks)\b/, /\b(0|[2-9]|\d\d+) (monster|hero|Bleed stack)(\s|$)/],
  'pt-BR': [/\b1 (monstros|heróis|cargas)\b/, /\b(0|[2-9]|\d\d+) (monstro|herói|carga)(\s|$)/],
  'pl-PL': [/(^|\s)(0|[5-9]|1\d|2[015-9]) (potwory|ładunki|potwory rzucające)(\s|$)/, /(^|\s)(2|3|4|22) (potworów|ładunków)(\s|$)/, /(^|\s)1 (potwory|potworów|ładunki|ładunków)(\s|$)/],
};

function judgeAll(by) {
  const fails = [];
  for (const code of LANGS) {
    const { rows, keys } = by[code];
    for (const r of rows) {
      const where = code + ' ' + r.id + ': ';
      for (const s of [r.words, r.tip]) {
        if (r.kind === 'pct' && s === r.words && COUNT_WORDS[code].test(s)) fails.push('CS-1 ' + where + 'a percent read with a count\'s words: "' + s + '"');
        if (/\{|\[|\||undefined/.test(s)) fails.push('CS-5 ' + where + 'unfilled: "' + s + '"');
        for (const re of AGREE[code]) if (re.test(s)) fails.push('CS-3 ' + where + 'the noun does not agree with its number: "' + s + '"');
      }
      if (r.kind === 'pct' && COUNT_WORDS[code].test(r.op + ' 50%')) fails.push('CS-1 ' + where + 'the percent picker offers "' + r.op + '"');
      if (!VERB[code].test(r.words)) fails.push('CS-2 ' + where + 'no verb: "' + r.words + '"');
      if (r.kind === 'count' && r.noun && /\d/.test(r.noun.slice(0, 1))) fails.push('CS-3 ' + where + 'the picker noun keeps its number: "' + r.noun + '"');
    }
    if (keys.pct === keys.count) fails.push('CS-4 ' + code + ': a percent\'s comparisons and a count\'s are one list to the picker (its "fewer than" stays on a percent)');
  }
  return fails;
}

function walkAll(base) {
  const by = {};
  for (const code of LANGS) {
    const r = spawnSync(process.execPath, [SELF, '--walk', code, base], { encoding: 'utf8', maxBuffer: 64 << 20 });
    if (r.status !== 0) return { harness: code + ': ' + (r.stderr || r.stdout).slice(0, 800) };
    by[code] = JSON.parse(r.stdout);
  }
  return { by };
}

/* PLANTED DEFECTS: each must turn a rule red. */
const MUTANTS = [
  ['the picker knows its list by values alone (the owner\'s "your HP fewer than 50%")', 'src/shell/bar-draft.js',
    "export const pickerKey = (pairs) => pairs.map((p) => p[0] + '\\u0001' + p[1]).join('|');", "export const pickerKey = (pairs) => pairs.map((p) => p[0]).join('|');", 'CS-4'],
  ['a percent reads a count\'s words', 'src/shell/bar-draft.js',
    "return (o && (m && (m.value === 'pct' || m.value === 'count') ? o[m.value] : o.say)) || op;", "return (o && (m && (m.value === 'pct' || m.value === 'count') ? o.count : o.say)) || op;", 'CS-1'],
  ['a count reads one noun for every number', 'src/data/text/bar.js',
    "cond_n_enemies_in_aoe: { one: '{count} monster', other: '{count} monsters' },", "cond_n_enemies_in_aoe: { one: '{count} monsters', other: '{count} monsters' },", 'CS-3'],
  ['Polish loses its verb before a percent', 'src/data/text/pl-PL/data/condition-metrics.js', "'is below': 'jest poniżej',", "'is below': 'poniżej',", 'CS-2'],
  ['Polish writes one form for every count', 'src/data/text/pl-PL/bar.js', "cond_n_enemies_in_aoe: '{count} [potwora|potwory|potworów]',", "cond_n_enemies_in_aoe: '{count} potwory',", 'CS-3'],
  ['a count row leaves its subject unfilled', 'src/shell/bar-draft.js', "who: key ? m.subject[key] : ''", "wh: key ? m.subject[key] : ''", 'CS-5'],
];

async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === '--walk') { process.stdout.write(JSON.stringify(await walk(argv[1], argv[2]))); return 0; }
  if (argv.includes('--mutate')) {
    let escaped = 0;
    for (const [name, file, from, to, rule] of MUTANTS) {
      const text = readFileSync(join(ROOT, file), 'utf8');
      if (!text.includes(from)) { console.log('  HARNESS  ' + name + ': its anchor is gone from ' + file); escaped++; continue; }
      const got = await planted({ [file]: text.replace(from, to) }, async (base) => walkAll(base));
      const fails = got.harness ? [] : judgeAll(got.by);
      const hit = fails.some((f) => f.startsWith(rule + ' ')) || (rule === 'CS-5' && !!got.harness);
      console.log((hit ? '  caught   ' : '  ESCAPED  ') + name + (hit ? ' (' + rule + ')' : got.harness ? ' (harness: ' + got.harness.slice(0, 200) + ')' : ''));
      if (!hit) escaped++;
    }
    console.log(escaped ? 'condition-sentences --mutate: ' + escaped + ' escaped' : 'condition-sentences --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    return escaped ? 1 : 0;
  }
  const got = walkAll(ROOT);
  if (got.harness) { console.error('condition-sentences: HARNESS ' + got.harness); return 2; }
  const fails = judgeAll(got.by);
  for (const f of fails.slice(0, 40)) console.log('  ✗ ' + f);
  const n = LANGS.reduce((s, c) => s + got.by[c].rows.length, 0);
  console.log(fails.length ? 'condition-sentences: ' + fails.length + ' RED' : 'condition-sentences: ' + n + ' sentences in three languages, every rule green');
  return fails.length ? 1 : 0;
}

main().then((c) => { process.exitCode = c; }, (e) => { console.error(e); process.exitCode = 2; });
