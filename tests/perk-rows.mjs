#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/perk-rows.mjs — AN ITEM'S CARD SAYS A STAT AS A LABEL AND A VALUE (owner, 2026-12-23, on the ring's "Surge   6.7% of your spells,
// abilities and heals land half again as hard").
//
//   node tests/perk-rows.mjs             every item's hover card, every row
//   node tests/perk-rows.mjs --mutate    each planted defect turns its rule red
//
//   PR-1  ROWS: every perk the engine plays, and every perk an item carries, has its rows (src/shell/perk-rows.js), each label and value filled in
//   PR-2  THE NUMBERS are the engine's: a perk's size as the item holds it, and Surge's as SURGE_MULT_PM lands it
//   PR-3  NO SENTENCE: no row of any item's card holds a clause where its value belongs (plain-words.mjs valueSentence)
//   PR-4  THE CARD shows them: a ring with Surge draws its name and its two rows
//   PR-6  A CRAFTED SUPPLY'S OWN EFFECT stands on its card, name and numbers (src/shell/supply-says.js); the Shop's, a rune's and the free rung's has none
//   PR-7  A PLAIN PIECE THAT BECOMES A MASTERWORK says so on the new interface's card; a piece with a Trait, or one no job takes, does not
//   PR-5  A SKILL'S Trained By and Improves, in the Help pages, are the Book's own words: one short fact, never "Melee blows land more often..."
// The new interface's Item Details draws the same rows in the real page: tests/iron-item-look.mjs IL-20.
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: client-guards | Perk rows - an item's card says each stat as a label and a value
// ci-run: node tests/perk-rows.mjs
// ci-run: node tools/mutant-gate.mjs node tests/perk-rows.mjs --mutate
// mutant-anchors: none — every mutant is planted in the rows or the card in memory
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../src/data/items.js';
import { JEWEL_PERKS, PERKS_PLAYED, SURGE_MULT_PM } from '../src/data/jewelry.js';
import { SKILL_GUIDE } from '../src/data/skill-guide.js';
import { BOOK_TEXT } from '../src/data/text/book.js';
import { perkRows } from '../src/shell/perk-rows.js';
import { perkFacts } from '../src/shell/supply-says.js';
import { CHARGE_PERKS, MEAL_PERKS } from '../src/data/supply-perks.js';
import { BASIC_SUPPLIES } from '../src/data/supply-basics.js';
import { t } from '../src/render/player-text.js';
import { tipHtml } from '../src/shell/windows/item-tip.js';
import { MASTERWORK_BASES, masterworkOf } from '../src/data/gear-cuts.js';
import { itemName } from '../src/shell/widgets/bits.js';
import { valueSentence } from './plain-words.mjs';

const plain = (s) => s.replace(/<[^>]*>/g, ' ').replace(/&#39;/g, '\'').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const rowsIn = (html) => [...html.matchAll(/<dt[^>]*>([^<]*)<\/dt><dd>(.*?)<\/dd>/g)].map((m) => [plain(m[1]), plain(m[2])]);
const pct = (pm) => Math.round(pm) / 10 + '%';

function check(rows = perkRows, card = (id) => tipHtml(id, { level: 20, skills: {}, worn: null, equipment: {} }), guide = SKILL_GUIDE, iron = tipHtml) {
  const fails = [], held = new Map(PERKS_PLAYED.map((p) => [p, JEWEL_PERKS[p].pm[2]]));
  for (const it of Object.values(ITEMS)) for (const [p, pm] of Object.entries(it.jewelPerks || {})) held.set(p, pm);
  for (const [p, pm] of held) {
    const r = rows(p, pm);
    if (!r.length || r.some(([k, v]) => !k || !v || /[{}]|undefined|NaN/.test(k + v))) fails.push('PR-1 ' + p + ' reads ' + JSON.stringify(r));
    else if (!r.some(([, v]) => v.includes(pct(pm)))) fails.push('PR-2 ' + p + ' at ' + pm + ' never says ' + pct(pm) + ': ' + JSON.stringify(r));
  }
  if (!rows('surge', 67).some(([, v]) => v === '+' + pct(SURGE_MULT_PM - 1000))) fails.push('PR-2 Surge does not say +' + pct(SURGE_MULT_PM - 1000));
  let read = 0;
  for (const id of Object.keys(ITEMS)) for (const [k, v] of rowsIn(card(id))) { read++; if (valueSentence(v)) fails.push('PR-3 ' + id + ': ' + k + '   ' + v); }
  if (read < 1000) throw new Error('only ' + read + ' rows read off ' + Object.keys(ITEMS).length + ' cards');
  const ring = Object.keys(ITEMS).find((id) => (ITEMS[id].jewelPerks || {}).surge && ITEMS[id].slot === 'ring');
  if (!ring) throw new Error('no ring carries Surge: PR-4 reads nothing');
  const html = card(ring), drawn = rowsIn(html).map((r) => r.join('|'));
  if (!html.includes('>' + JEWEL_PERKS.surge.name + '<') || perkRows('surge', ITEMS[ring].jewelPerks.surge).some((r) => !drawn.includes(r.join('|')))) fails.push('PR-4 ' + ring + ' draws ' + JSON.stringify(drawn));
  for (const id of ['melee', 'ranged', 'magic', 'defense']) if (guide[id].where !== BOOK_TEXT['trains_' + id] || guide[id].use !== BOOK_TEXT['feeds_' + id]) fails.push('PR-5 ' + id + ' reads ' + JSON.stringify([guide[id].where, guide[id].use]));
  for (const id of [...Object.keys(MEAL_PERKS), ...Object.keys(CHARGE_PERKS)]) {
    const says = perkFacts(id), on = rowsIn(card(id)).map((r) => r.join('|'));
    if (says.length < 3 || says.some(([k, v]) => !k || !v || /[{}]|undefined|NaN/.test(k + v)) || !says.slice(1).some(([, v]) => /[1-9]/.test(v))) fails.push('PR-6 ' + id + ' reads ' + JSON.stringify(says));
    else if (says.some((r) => !on.includes(r.join('|')))) fails.push('PR-6 ' + id + "'s card leaves out " + JSON.stringify(says.filter((r) => !on.includes(r.join('|')))));
  }
  for (const id of [...BASIC_SUPPLIES.map((b) => b.id), 'bronze_arrows', 'scored_fire_rune']) if (card(id).includes(t('perk.effect'))) fails.push('PR-6 ' + id + ' claims an effect of its own');
  /* the new interface's card: the page's root says iron (src/shell/windows/inventory/iron-words.js ironOn) */
  const doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { documentElement: { dataset: { ui: 'iron' }, getAttribute: () => 'iron' } } });
  try {
    for (const base of MASTERWORK_BASES) if (!iron(base, {}).includes(itemName(masterworkOf(base)))) fails.push('PR-7 ' + base + '\'s card never names ' + itemName(masterworkOf(base)));
    if (iron(MASTERWORK_BASES[0], { piece: { id: 'p1', base: MASTERWORK_BASES[0], traits: [{ id: 'clear_head', rank: 1 }] } }).includes(itemName(masterworkOf(MASTERWORK_BASES[0])))) fails.push('PR-7 a piece with a Trait claims the job');
    if (iron('iron_sword', {}).includes(t('panes.used_for'))) fails.push('PR-7 a piece no job takes has a Used In line');
  } finally { if (doc) Object.defineProperty(globalThis, 'document', doc); else delete globalThis.document; }
  return { fails, read };
}

try {
  if (process.argv.includes('--mutate')) {
    const OLD = '6.7% of your spells, abilities and heals land half again as hard', real = (id) => tipHtml(id, {});
    /** @type {[string, string, any, any?, any?, any?][]} */
    const MUTANTS = [
      ['PR-1', 'a perk with no row', (p, pm) => (p === 'focus' ? [] : perkRows(p, pm))],
      ['PR-2', 'the chance left out', (p, pm) => (p === 'surge' ? perkRows(p, pm).slice(1) : perkRows(p, pm))],
      ['PR-2', 'the 50% left out', (p, pm) => (p === 'surge' ? perkRows(p, pm).slice(0, 1) : perkRows(p, pm))],
      ['PR-3', 'the owner\'s own row back on the card', undefined, (id) => real(id) + (id === 'bellows_ring' ? '<dl><dt>Surge</dt><dd>' + OLD + '</dd></dl>' : '')],
      ['PR-4', 'the card draws no perk', undefined, (id) => real(id).replace(/<dl class="hw-tip-stats hw-tip-perks">.*?<\/dl>/, '')],
      ['PR-6', 'a drink\'s card leaves its effect out', undefined, (id) => (id === 'tomato_juice' ? real(id).replace(t('perk.deals'), '') : real(id))],
      ['PR-6', 'a Shop drink claims one', undefined, (id) => real(id) + (id === 'thin_turnip_juice' ? t('perk.effect') : '')],
      ['PR-5', 'a skill\'s use as a sentence', undefined, undefined, { ...SKILL_GUIDE, melee: { ...SKILL_GUIDE.melee, use: 'Melee blows land more often and hit harder' } }],
      ['PR-7', 'the card leaves the Masterwork out', undefined, undefined, undefined, (id, o) => tipHtml(id, o).replace(/Masterwork [A-Z][a-z]+ /g, '')],
      ['PR-7', 'a Rare claims it too', undefined, undefined, undefined, (id) => tipHtml(id, {})],
    ];
    let bad = 0;
    for (const [rule, what, rows, card, guide, iron] of MUTANTS) { const hit = check(rows, card, guide, iron).fails.some((f) => f.startsWith(rule)); console.log((hit ? '  ok    ' : '  FAILED ') + rule + ' ' + what); if (!hit) bad++; }
    console.log(bad ? 'perk-rows --mutate: ' + bad + ' FAILED' : 'perk-rows --mutate: every planted defect caught');
    process.exitCode = bad ? 1 : 0;
  } else {
    const { fails, read } = check();
    for (const f of fails) console.log('  ' + f);
    console.log(fails.length ? 'perk-rows: ' + fails.length + ' failed' : 'perk-rows: ' + read + ' rows on every item\'s card, each a label and a value');
    process.exitCode = fails.length ? 1 : 0;
  }
} catch (e) { console.error('perk-rows harness error:', e && e.stack || e); process.exitCode = 2; }
