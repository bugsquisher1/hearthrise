// node docs/design/check-ability-lines.mjs [en|pt|pl] : every new line filled from its row, held to IE-SAYS's words (English), and every language names the same numbers
import * as L from './new-ability-lines.mjs';
import * as A from '../../src/data/abilities.js';
import { STATUSES as S } from '../../src/data/statuses.js';
const self = (a) => S[a.selfStatus] || {};
const HOLDS = [[/\bfire(ball)?\b|flam/, (a) => a.element === 'ember'], [/\bice\b|frost/, (a) => a.element === 'frost'], [/poison/, (a) => a.element === 'poison'],
  [/Chill/, (a) => a.status === 'chill' || (a.vsStatus && a.vsStatus.status === 'chill')], [/Sick/, (a) => a.status === 'sickness'], [/inflict(s|ing) Bleed/, (a) => a.status === 'bleed'],
  [/Burning/, (a) => (S[a.status] || {}).key === 'burning'], [/shield/, (a) => A.shells(a) || self(a).shellsPm > 0], [/interrupts/, (a) => a.interrupts === true], [/adjacent enem/, (a) => a.target === 'ring'],
  [/ line\b/, (a) => a.target === 'line'], [/surrounding|around/, (a) => a.target === 'area'], [/nearby party members/, (a) => a.target === 'party'],
  [/estores (\d|health)|[Hh]eals/, (a) => A.heals(a) || a.leechPm > 0 || self(a).drinksPm > 0 || self(a).feedsPm > 0], [/rioritizes/, (a) => Array.isArray(a.prefers)]];
const NEW = Object.values(A.ABILITIES).filter((a) => a.active && Object.hasOwn(L.EN, a.id)), bad = [], tokens = (s) => [...new Set(s.match(/\{\w+\}/g) || [])].sort().join();
if (NEW.length !== Object.keys(L.EN).length) bad.push('a line for no ability');
for (const [lang, rows] of [['en', L.EN], ['pt', L.PT], ['pl', L.PL]]) {
  if (!rows) continue;
  for (const a of NEW) {
    const row = rows[a.id]; if (!row) { bad.push(lang + ' ' + a.id + ' has no line'); continue; }
    const n = L.moreNumbers(a.id, (v) => (lang === 'en' ? String(v) : String(v).replace('.', ','))), says = row[0].replace(/\{(\w+)\}/g, (m, k) => (k in n ? String(n[k]) : m));
    if (process.argv[2] === lang) console.log(a.n + ': ' + says + (row[1] ? '  / ' + row[1] : ''));
    if (/[{}]|undefined|NaN/.test(says)) bad.push(lang + ' ' + a.id + ' names a number its row has not: ' + says);
    if (tokens(row[0]) !== tokens(L.EN[a.id][0]) || !row[1] !== !L.EN[a.id][1]) bad.push(lang + ' ' + a.id + ' names other numbers, or lacks its tip');
    if (lang !== 'en') continue;
    if (/this hero|a few|several|Best /i.test(says)) bad.push(a.id + ' is in the old voice');
    for (const [w, f] of HOLDS) if (w.test(says) !== !!f(a)) bad.push(a.id + (f(a) ? ' leaves out ' : ' claims ') + w.source + ': ' + says);
  }
}
console.log(bad.length ? bad.join('\n') : 'ability lines: ' + NEW.length + ' hold'); process.exit(bad.length ? 1 : 0);
