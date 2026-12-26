#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/imbue-hints.mjs — WHERE AN IMBUEMENT WORKS, AND WHAT IT DID, IN THE GAME'S OWN WORDS (feat/imbuements-first-nine, 2026-12-24).
//
//   node tests/imbue-hints.mjs            the rules
//   node tests/imbue-hints.mjs --mutate   each planted defect turns its named rule red
//
//   IH-1  every ground's line names only kinds that live there and only damage its creatures deal, worked out here from the hunt's own rows
//   IH-2  a worn imbuement is marked idle on exactly the grounds where nothing meets its condition; one with no condition never is; an old
//         one is judged as the one it now fights as
//   IH-3  a creature's page names an imbuement exactly when it would count against it, once each, and never a retired one's name
//   IH-4  what a hunt's report says an imbuement did: the server's count goes report section -> summary -> words, one unit a kind, and an id the
//         catalogue lost is left out
//   IH-5  the hunt's alert for an imbuement that ran out says whose it was and that the hunt goes on; another hero's unit says nothing
//   IH-6  every imbuement says what it does to a hero under its Level, with the Level beside it, in the item card, Item Details and a job's line, a
//         cache's offer included (a player, 2026-12-25: the card said only "Requires Level 40"); a hero at the Level reads no Level short
//
// ci-step: client-guards | Imbuement hints - the ground's line, the idle mark, the creature's page and the Hunt Report's words
// ci-run: node tests/imbue-hints.mjs
// ci-run: node tools/mutant-gate.mjs node tests/imbue-hints.mjs --mutate
// mutant-anchors: src/shell/imbue-hints.js src/shell/hunt-report.js src/session/report-sections.js src/session/hunt-summaries.js src/shell/hunt-event-alerts.js src/shell/imbue-words.js src/shell/windows/item-tip.js src/shell/windows/inventory/item-facts.js
// ════════════════════════════════════════════════════════════════════════
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { plant } from './hunt-core/fixtures/h1.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export async function check(root = ROOT) {
  const at = (p) => import(pathToFileURL(join(root, p)).href);
  const H = await at('src/shell/imbue-hints.js'), R = await at('src/data/imbue-rules.js'), M = (await at('src/data/monsters.js')).MONSTERS;
  const G = Object.values((await at('src/data/hunt-grounds.js')).HUNT_GROUNDS), F = await at('src/shell/hunt-ground-facts.js'), D = await at('src/shell/ground-fight.js');
  const B = await at('src/shell/widgets/bits.js'), HR = await at('src/shell/hunt-report.js'), RS = await at('src/session/report-sections.js');
  const HS = await at('src/session/hunt-summaries.js'), AL = await at('src/shell/hunt-event-alerts.js');
  const out = [];
  const rules = Object.entries(R.IMBUE_RULES);
  /* does creature `id` of ground `g` meet rule `r`'s condition: read off its own row, never through the hints */
  const meets = (r, g, id) => (r.when.metric === 'target_family' ? M[id].cls === r.when.eq : D.damageTypesOn(g, [id]).includes(r.when.eq));
  if (G.length < 20) out.push('IH-1 only ' + G.length + ' grounds: nothing to judge');
  const names = new Set(Object.values(M).map((m) => m.className || m.family).filter(Boolean));
  for (const g of G) {
    const ids = F.residentsOf(g.hunt).map((x) => x.id), line = H.foesLine(g.hunt);
    const [, kinds, types] = /^(?:Mostly (.+?)\. ?)?(?:Deals (.+) damage\.)?$/.exec(line) || [];
    const words = (s) => (s || '').split(/, | and /).filter(Boolean);
    const here = new Set(ids.map((id) => M[id].className || M[id].family)), dealt = D.damageTypesOn(g, ids).map(B.elementName);
    if (!line || !kinds || words(kinds).some((k) => !names.has(k) || !here.has(k)) || words(types).slice().sort().join() !== dealt.slice().sort().join()) {
      out.push('IH-1 ' + g.hunt + ' reads "' + line + '", its creatures are ' + [...here].join(', ') + ' and deal ' + dealt.join(', '));
    }
    for (const [id] of rules) {
      const r = R.imbueRuleOf(id), want = !!r.when && !ids.some((m) => meets(r, g, m));
      if (H.idleOn(id, g.hunt) !== want) out.push('IH-2 ' + id + ' on ' + g.hunt + ' is marked ' + (want ? 'working' : 'idle') + ', nothing there meets it: ' + want);
    }
    for (const id of ids) {
      const want = [...new Set(rules.filter(([k, r]) => R.imbueMade(k) && r.when && meets(r, g, id)).map(([, r]) => r.name.replace(/ I+$/, '')))].sort().join();
      const got = H.worksOn(id, D.damageTypesOn(g, [id])).slice().sort().join();
      if (got !== want) out.push('IH-3 ' + id + ' on ' + g.hunt + ' names ' + (got || 'none') + ', want ' + (want || 'none'));
    }
  }
  if (H.idleOn('brute_ward', G[0].hunt) !== H.idleOn('iron_ward_1', G[0].hunt)) out.push('IH-2 an old Brute Ward is not judged as Iron Ward I');
  /* IH-4 */
  const said = [['undead_slayer_3', 18420, 'Undead Slayer III', '18,420 extra damage'], ['iron_ward_2', 4281, 'Iron Ward II', '4,281 damage prevented'], ['life_leech_2', 2150, 'Life Leech II', '2,150 Health healed'],
    ['mana_leech', 12, 'Mana Leech', '12 Mana restored'], ['thrift_1', 90, 'Thrift I', '90 shots and runes saved'], ['full_belly_1', 300, 'Full Belly I', '300 extra Health and Mana restored']];
  const did = HR.imbueDid([...said.map(([id, n]) => [id, n]), ['gone_from_the_catalogue', 5]]);
  if (JSON.stringify(did) !== JSON.stringify(said.map(([, , n, w]) => [n, w]))) out.push('IH-4 the words are ' + JSON.stringify(did));
  const raw = Object.fromEntries(said.map(([id, n]) => [id, n]));
  const sect = RS.reportFrom({ imb: { ...Object.fromEntries(said.map(([id, n]) => [id, n * 1000 + 999])), might_1: 999 } });
  if (!sect || JSON.stringify(sect.imb) !== JSON.stringify(raw)) out.push('IH-4 the report section keeps ' + JSON.stringify(sect && sect.imb));
  const sum = (HS.sanitizeSummary({ id: 's1', report: { word: 'safe', imb: said.map(([id, n]) => [id, n]) } }) || {}).report;
  if (!sum || JSON.stringify(sum.imb) !== JSON.stringify(said.map(([id, n]) => [id, n]))) out.push('IH-4 the kept report holds ' + JSON.stringify(sum && sum.imb));
  /* IH-5: the server's own row of this hero's session names no unit; a row that names another hero's says nothing */
  const cs = { slot: 0, read: (k) => (k === 'hunt' ? { session_id: 's1', hunt_id: 'mill_cellar', hero: { unit: 3, name: 'Wenna' } } : undefined) };
  const dry = (more) => AL.runOutOf(cs, { type: 'slot_dry', key: 'k', item: 'imbue_undead_slayer_2', ...more });
  const end = dry({});
  if (!end || !/Undead Slayer II ran out, and Storage has no other\. .+ hunts on without it\.$/.test(end.text)) out.push('IH-5 the end reads ' + JSON.stringify(end));
  if (dry({ u: 4 })) out.push('IH-5 another hero\'s imbuement is told: ' + JSON.stringify(dry({ u: 4 })));
  /* IH-6 */
  const W = await at('src/shell/imbue-words.js'), TIP = await at('src/shell/windows/item-tip.js'), IF = await at('src/shell/windows/inventory/item-facts.js'), IT = (await at('src/data/items.js')).ITEMS;
  let short = 0;
  for (const item of Object.keys(IT)) {
    const id = W.imbueOfItem(item);
    if (!id) continue;
    const r = R.imbueRuleOf(id), does = r.tip.replace('{pct}', String(r.pm / 10)), from = W.imbueWornFrom(id), need = 'Requires Level ' + from;
    const at6 = (level) => ({ card: TIP.tipHtml(item, { level }).replace(/<[^>]*>/g, ' '), details: JSON.stringify(IF.effectsOf(item)), job: W.imbueJobLine(item, level) });
    for (const [k, v] of Object.entries(at6(from))) if (!v.includes(does) || (k !== 'card' && v.includes(need))) out.push('IH-6 ' + item + ' at its Level, ' + k + ': ' + v.slice(0, 200));
    if (from < 2) continue;
    short++;
    for (const [k, v] of Object.entries(at6(from - 1))) if (!v.includes(does) || !v.includes(k === 'details' ? '["Required Level","' + from + '"]' : need)) out.push('IH-6 ' + item + ' a Level short, ' + k + ': ' + v.slice(0, 200));
  }
  if (short < 5) out.push('IH-6 only ' + short + ' imbuements ask a Level: nothing to judge');
  return { out };
}

const MUTANTS = [
  { name: 'the line names the rarest kind', rule: 'IH-1', edits: [['src/shell/imbue-hints.js', '.filter((c) => c[1] && c[2] >= MOST)', '.filter((c) => c[1] && c[2] < 0)']] },
  { name: 'the idle mark reads backwards', rule: 'IH-2', edits: [['src/shell/imbue-hints.js', 'f.classes.length > 0 && !meets(', 'f.classes.length > 0 && meets(']] },
  { name: 'a creature\'s page names a retired one', rule: 'IH-3', edits: [['src/shell/imbue-hints.js', 'if (imbueMade(im) && r.when && meets(', 'if (r.when && !meets(']] },
  { name: 'every imbuement says extra damage', rule: 'IH-4', edits: [['src/shell/hunt-report.js', "'report.imb_' + imbueRuleOf(im).raises", "'report.imb_offense'"]] },
  { name: 'the section drops the counts', rule: 'IH-4', edits: [['src/session/report-sections.js', 'imb: wholes(counts(raw.imb, 6)),', 'imb: null,']] },
  { name: 'thousandths are read as whole ones', rule: 'IH-4', edits: [['src/session/report-sections.js', 'Math.floor(m[k] / 1000)', 'm[k]']] },
  { name: 'the kept report drops them', rule: 'IH-4', edits: [['src/session/hunt-summaries.js', "...(Array.isArray(v.imb) ? {", "...(Array.isArray(v.none) ? {"]] },
  { name: 'the end is never told', rule: 'IH-5', edits: [['src/shell/hunt-event-alerts.js', '!(imbue && ev.u === undefined)', 'true']] },
  { name: 'the card hides the effect under the Level', rule: 'IH-6', edits: [['src/shell/windows/item-tip.js', 'const eff = imbueEffect(imb);', "const eff = (imbueNeed(imb, opt.level) || {}).short ? '' : imbueEffect(imb);"]] },
  { name: 'the card drops the Level', rule: 'IH-6', edits: [['src/shell/windows/item-tip.js', 'imb ? imbueNeed(imb, opt.level) : needOf(', 'needOf(']] },
  { name: 'Item Details drops the Level', rule: 'IH-6', edits: [['src/shell/windows/inventory/item-facts.js', '...(imbueWornFrom(imb) > 1 ?', '...(false ?']] },
  { name: 'a job drops the Level', rule: 'IH-6', edits: [['src/shell/imbue-words.js', 'level < from ?', 'false ?']] },
];

if (isMain(import.meta.url)) {
  if (process.argv.includes('--mutate')) {
    let bad = 0;
    for (const m of MUTANTS) {
      const tree = plant(m.edits, ['src']);
      let got;
      try { got = (await check(tree.root)).out; } catch (e) { got = ['HARNESS ' + String(e && e.message).slice(0, 160)]; } finally { tree.done(); }
      const hit = got.some((p) => p.startsWith(m.rule));
      if (!hit) bad++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (got[0] || 'every rule held').slice(0, 160));
    }
    console.log('imbue-hints --mutate: ' + (bad ? bad + ' ESCAPED' : MUTANTS.length + '/' + MUTANTS.length + ' caught'));
    process.exitCode = bad ? 1 : 0;
  } else {
    const { out } = await check();
    for (const p of out.slice(0, 20)) console.log('FAIL  ' + p);
    console.log(out.length ? 'imbue-hints: ' + out.length + ' FAILED' : 'imbue-hints: every ground, creature and worn imbuement says what the catalogue plays, and the report says what each did');
    process.exitCode = out.length ? 1 : 0;
  }
}
