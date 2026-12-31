#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/trait-tip.mjs — A TRAIT NAMED ALONE SAYS WHAT IT DOES UNDER THE POINTER (Tyler 2026-12-26, "Carter's Flight II · Lost" in the Hunt
// Report's comparison: "hovering over the talent should tell me what the talent is"; src/shell/trait-tip.js).
//
//   TT-1  the card says a Trait's name and rank, and its rule with that rank's own number; a Signature Effect its Signature's name and rule
//   TT-2  every Trait and every Signature in the game has a card with words in it
//   TT-3  the Hunt Report's comparison marks each Trait and Signature Effect gained or lost, and marks no plain number
//   TT-4  the Shop's comparison marks "+1 Trait" and "Lost: ..." with the Traits they stand for
//   TT-5  the "+2 more" line's card says the lines it stands for, then their Traits
//   TT-6  an id no Trait has says nothing, and a name with a tag in it is never markup
//   TT-7  TWO TRAITS OF ONE KIND COUNT ONCE, and it is said where a Trait is read or picked (src/shell/trait-stack.js): its card and the item's hover card name
//         the Traits it doesn't stack with, and a Trait offered to a hero who wears one of them names that one and its piece; the piece it replaces is no clash
//
//   node tests/trait-tip.mjs            the rules
//   node tests/trait-tip.mjs --mutate   every planted defect must turn a rule RED
// ci-step: client-guards | A Trait named alone says what it does under the pointer
// ci-run: node tests/trait-tip.mjs
// ci-run: node tools/mutant-gate.mjs node tests/trait-tip.mjs --mutate
// mutant-anchors: src/shell/trait-tip.js src/shell/windows/report-stage.js src/shell/windows/shop-iron/compare.js src/shell/trait-stack.js src/shell/windows/item-tip.js
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

async function pure(base) {
  const fails = [], ok = (rule, yes, why) => { if (!yes) fails.push(rule + ' ' + why); };
  const imp = (p) => import(pathToFileURL(join(base, p)).href + sourceQuery(base));
  const TT = await imp('src/shell/trait-tip.js'), RS = await imp('src/shell/windows/report-stage.js'), { signatureRuleOf } = await imp('src/shell/item-lore.js'), SC = await imp('src/shell/windows/shop-iron/compare.js');
  const { TRAITS } = await imp('src/data/gear-steps.js'), { SIGNATURES } = await imp('src/data/signatures.js'), { traitRule } = await imp('src/render/source-names.js');
  const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;|&#039;|&apos;/g, "'").replace(/\s+/g, ' ').trim();

  /* TT-1 */
  const flight = [{ id: 'carters_flight', rank: 2 }], card = plain(TT.traitCard(TT.traitMark(flight)));
  ok('TT-1', card.includes("Carter's Flight II") && card.includes(traitRule('carters_flight', 2)) && traitRule('carters_flight', 2) !== traitRule('carters_flight', 1), 'Carter\'s Flight II reads ' + card);
  const waders = plain(TT.traitCard(TT.traitMark([{ id: null, rank: 1, signature: 'slake_waders' }])));
  ok('TT-1', waders.includes(SIGNATURES.slake_waders.name) && waders.includes('Signature Effect') && waders.includes(SIGNATURES.slake_waders.tip), 'a Signature Effect reads ' + waders);

  /* TT-2 */
  for (const id of Object.keys(TRAITS)) for (const rank of [1, 2, 3]) ok('TT-2', plain(TT.traitCard(TT.traitMark([{ id, rank }]))).includes(traitRule(id, rank) || '\0'), id + ' ' + rank + ' has no rule on its card');
  for (const id of Object.keys(SIGNATURES)) ok('TT-2', !!signatureRuleOf(id) && plain(TT.traitCard('sig:' + id)).includes(signatureRuleOf(id)), id + ' has no rule on its card');

  /* TT-3: a pair of boots with a Trait worn, a Signature pair picked */
  const NOW = 1_800_000_000_000, raw = (n, base_, o) => ({ id: '1111111' + n + '-1111-4111-8111-111111111111', base: base_, slot: 'boots', rarity: 'rare', traits: [], signature: null, il: 30, ground: 'mill_cellar', depth: 1, found_by: 0, session: null, at_ms: NOW, worn: null, escrow: null, sell: 10, give: null, given: null, ...o });
  const sections = { pieces: { sell_left: 5, give_left: 1, auto_open: false, pieces: [raw(1, 'steel_boots', { traits: flight, worn: { slot: 0, equip_slot: 'boots' } }), raw(2, 'steel_boots', { rarity: 'signature', signature: 'slake_waders' })] },
    equipment: { weapon: 'bronze_sword', boots: 'steel_boots' }, level: { level: 60, xp: 0, into: 0, need: 9 }, skills: {} };
  const cs = { slot: 0, status: 'open', read: (k) => sections[k], serverNow: () => NOW }, { piecesOf } = await imp('src/session/piece-sections.js'), sig = piecesOf(cs).pieces.find((p) => p.signature);
  const facts = RS.swapFacts(cs, sig, RS.verdictsOf([cs], sig).get(0).row), named = facts.filter((f) => f.trait);
  ok('TT-3', named.map((f) => f.mark).join() === 'sig:slake_waders,carters_flight:2', 'the comparison marks ' + JSON.stringify(facts));
  ok('TT-3', facts.every((f) => !!f.mark === !!f.trait), 'a plain number has a card, or a Trait none: ' + JSON.stringify(facts));

  /* another Signature is the hero's active one: this one's effect is said Inactive, not Gained (review 2026-12-31) */
  const state = (active) => { const other = { ...sections, equipment: { ...sections.equipment, helmet: 'steel_helm' }, pieces: { ...sections.pieces, pieces: sections.pieces.pieces.concat(raw(3, 'steel_helm', { slot: 'helmet', rarity: 'signature', signature: 'ossuary_helm', worn: { slot: 0, equip_slot: 'helmet', active } })) } }, hero = { ...cs, read: (k) => other[k] };
    return RS.swapFacts(hero, sig, RS.verdictsOf([hero], sig).get(0).row).find((f) => f.mark === 'sig:slake_waders'); };
  ok('TT-3', [state(true), state(false)].map((f) => f && f.value).join() === 'Inactive,New', 'with another Signature worn it says ' + JSON.stringify([state(true), state(false)]));

  /* TT-4 */
  const html = SC.fitsHtml([{ cs, item: 'steel_boots', name: 'Sella', slot: 'boots', worn: '', verdict: 'side', why: '', say: '', diffs: SC.fitOf(cs, 'mithril_boots').diffs }], null);
  ok('TT-4', html.includes('data-traits="carters_flight:2"'), 'the Shop\'s lost Trait has no card: ' + html);

  /* TT-5 */
  const more = plain(TT.traitCard('carters_flight:2', 'Defense\t+8\nCarter\'s Flight II\tLost'));
  ok('TT-5', more.startsWith("Defense +8 Carter's Flight II Lost") && more.includes(traitRule('carters_flight', 2)), 'the rest reads ' + more);

  /* TT-6 */
  ok('TT-6', TT.traitCard('no_such_trait:1 sig:none') === '' && TT.traitMark([]) === '' && TT.traitAttr(null) === '', 'an unknown Trait has a card');
  ok('TT-6', !TT.traitCard('', '<b>x\t<i>y').includes('<b>x'), 'a line is markup');

  /* TT-7: a ring of Banded Oath worn, Stand Between offered */
  const ST = await imp('src/shell/trait-stack.js'), IT = await imp('src/shell/windows/item-tip.js'), { t } = await imp('src/render/player-text.js'), { traitName } = await imp('src/render/source-names.js');
  const no = t('details.no_stack'), names = ST.stackNames('stand_between').split(', '), brief = ST.stackBrief('stand_between');
  ok('TT-7', names.includes(traitName('banded_oath')) && !names.includes(traitName('stand_between')), 'Stand Between names ' + names);
  const tip = plain(TT.traitCard('stand_between:1')), item = plain(IT.tipHtml('steel_boots', { piece: raw(3, 'steel_boots', { traits: [{ id: 'stand_between', rank: 1 }] }) }));
  ok('TT-7', names.every((n) => tip.includes(n)) && tip.includes(no), 'its card reads ' + tip);
  ok('TT-7', names.length > 3 && item.includes(no + ' ' + names[0] + ', ' + names[1] + ' · ' + t('ironhud.and_more', { n: names.length - 2 })) && brief.startsWith(names[0]), 'the item\'s card reads ' + item);
  const wears = (n, base_, slot, at, id) => raw(n, base_, { slot, traits: [{ id, rank: 1 }], worn: { slot: 0, equip_slot: at } });
  const on = Object.assign({}, sections, { equipment: { weapon: 'bronze_sword', ring1: 'copper_ring', boots: 'steel_boots' }, pieces: { ...sections.pieces, pieces: [wears(4, 'copper_ring', 'ring', 'ring1', 'banded_oath'), wears(5, 'steel_boots', 'boots', 'boots', 'first_bloom')] } });
  const her = { slot: 0, status: 'open', read: (k) => on[k], serverNow: () => NOW }, offer = (id, base_, slot) => ST.hitOnPiece(id, raw(6, base_, { slot, traits: [{ id, rank: 1 }] }), [her], her);
  ok('TT-7', offer('stand_between', 'steel_boots', 'boots').startsWith(traitName('banded_oath') + ' ('), 'an offered Stand Between reads ' + JSON.stringify(offer('stand_between', 'steel_boots', 'boots')));
  ok('TT-7', offer('first_bloom', 'steel_boots', 'boots') === '' && offer('carters_flight', 'steel_boots', 'boots') === '', 'a Trait that counts there has a clash');
  return fails;
}

const MUTANTS = [
  ['TT-1 the card forgets the rank', 'src/shell/trait-tip.js', 'rank: Number(rank) }', 'rank: 1 }'],
  ['TT-1 a Signature Effect has no card', 'src/shell/trait-tip.js', "x.signature ? 'sig:' + x.signature", "x.signature ? ''"],
  ['TT-3 the Hunt Report marks no Trait', 'src/shell/windows/report-stage.js', 'traitMark([tr])', "''"],
  ['TT-4 the Shop marks no Trait', 'src/shell/windows/shop-iron/compare.js', '+ traitAttr(d.traits)', ''],
  ['TT-5 the rest is not said', 'src/shell/trait-tip.js', "return lines.split('\\n')", "return ''.split('\\n')"],
  ['TT-7 its card names none', 'src/shell/trait-tip.js', '+ stackLineHtml(x.not)', ''],
  ['TT-7 the item says nothing', 'src/shell/windows/item-tip.js', '+ stackLine(tr.id)', ''],
  ['TT-7 a worn one of its kind is not said', 'src/shell/trait-stack.js', "return row ? hitWords(", "return row ? '' && hitWords("],
];

const mutate = process.argv.includes('--mutate');
process.exitCode = await runPureGuard({ guard: 'tests/trait-tip.mjs', green: 'every Trait and Signature Effect named alone says what it does under the pointer', pure, mutants: MUTANTS, mutate });
