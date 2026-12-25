#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/qa15-words.mjs — A NUMBER SAYS WHAT IT COUNTS, AND HELP SAYS WHAT THE GAME DOES (QA pass 15, players A and B).
//
//   node tests/qa15-words.mjs                          the rules
//   node tests/qa15-words.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | QA pass 15 words - per-food bar recap, store supplies, Help true, stamina day, goods named, one minus, Level XP, farm pick, keyless Help
// ci-run: node tests/qa15-words.mjs
// ci-run: node tools/mutant-gate.mjs node tests/qa15-words.mjs --mutate
//
// mutant-anchors: src/shell/ src/data/ src/render/format.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   QW-RECAP   A1: a food slot that ate two foods ("Salted Trout used 499 times" beside Shrimp ×483 and Trout ×16) counts each food it ate
//   QW-SUP     A2: the supplies an hour count the store's bill, so every such line says Store (bag food costs none and stands in Supplies used)
//   QW-HELP    A3, A4: Help says what the game does: a hero at a job stops it before a hunt (Hunts' own rule), crafting uses the bag then Storage,
//              one hero first and its recruits at Level 5
//   QW-STAM    A5: stamina over the day's cap reads out of the cap plus today's bought blocks, never "13 h 17 m of 12 h"
//   QW-UNIT    A6: a job's quote names its goods ("Makes about 20,878 Turnips")
//   QW-MINUS   A7: one minus: the formatter's negative and every signed line take the true minus, no hyphen sign in the text tables
//   QW-CASE    A8: Settings keeps the glossary's "Level XP" and a window's own name inside a sentence
//   QW-CROP    A9: a field never planted offers "Select Crop", never "The same crop as before"
//   QW-KEYS    A10: Help names no window key on a touch screen or the phone layout
//   QW-AWAY    B: the return card's short line says of what and why; an invite names the hero as the server spells it; the party line skips a
//              ground the party outgrew
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';

const GUARD = 'tests/qa15-words.mjs';
const H = 3600000;

async function pure(base) {
  const fails = [];
  const imp = (f) => import(pathToFileURL(join(base, f)).href);
  const is = (rule, got, want, what) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(rule + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); };
  const { t } = await imp('src/render/player-text.js');

  { // QW-RECAP
    const W = await imp('src/shell/hunt-report.js');
    const r = { rules: [['e1', 'power_strike', 0, 40, '', 'd', 400], ['d_food', 'salted_trout', 1, 499, '', 'h', 30], ['d_drink', 'thin_turnip_juice', 2, 0, 'never_true', '', -1]] };
    const sup = [['salted_shrimp', 'store', 483], ['salted_trout', 'store', 16]];
    const said = W.rulesLines(r, null, sup).map((l) => l.text);
    is('QW-RECAP', said.slice(0, 3), ['Power Strike used 40 times, for 40% of damage dealt', 'Salted Trout used 16 times, for 3% of healing done', 'Salted Shrimp used 483 times'], 'a slot whose food changed mid-hunt');
    is('QW-RECAP', W.rulesLines(r, null, null).map((l) => l.text)[1], 'Salted Trout used 499 times, for 3% of healing done', 'a card with no supplies to read');
    is('QW-RECAP', W.rulesLines(r, null, [['salted_trout', 'bag', 499]]).map((l) => l.text)[1], 'Salted Trout used 499 times, for 3% of healing done', 'a slot that ate its own food alone');
  }

  { // QW-SUP
    const W = await imp('src/shell/hunt-report.js');
    is('QW-SUP', [W.earnedLine({ goldH: 4812, wasteH: 0 }), W.ledgerLines({ sup: [[1, 0]] })[0], t('hud.an_supplies_cost'), t('hud.an_supplies_h')],
      ['Gold and Loot per Hour: 4,812. Supplies Purchased per Hour: 0.', 'Supplies Purchased per Hour at Depth 1: 0', 'Supply Cost', 'Supply Cost/h'], 'the gold an hour of supplies');
  }

  { // QW-HELP
    const { HELP_NOTES } = await imp('src/data/how-to-play.js');
    const { RECRUITS } = await imp('src/data/recruits.js');
    const note = (id) => (HELP_NOTES.find((n) => n.id === id) || {}).text || '';
    const town = note('town'), heroes = note('heroes');
    if (!town.split('\n').includes('Stop a job before you start a hunt.') || /stops the job/i.test(town)) fails.push('QW-HELP Help\'s job rule is not Hunts\' (Stop the job first): ' + JSON.stringify(town));
    if (!/Stop the job first/.test(t('work.block_job', { name: 'Cook Shrimp' }))) fails.push('QW-HELP Hunts no longer says Stop the job first');
    if (!town.includes('Crafting uses materials from your bag first, then Storage.') || /uses the bag$/m.test(town)) fails.push('QW-HELP crafting reads ' + JSON.stringify(town));
    if (heroes.split('\n')[0] !== 'You start with one hero.' || !heroes.includes('At Level ' + RECRUITS.atLevel + ', ') || /from the start/.test(heroes)) fails.push('QW-HELP heroes read ' + JSON.stringify(heroes));
    if (HELP_NOTES.some((n) => /Cook all|Axes or hammer|and tools/.test(n.text))) fails.push('QW-HELP a note names a press, a weapon or a Shop row the game does not have');
  }

  { // QW-STAM
    const S = await imp('src/shell/widgets/stamina-buy.js');
    const st = (left) => ({ shownMs: left, capMs: 12 * H });
    is('QW-STAM', [S.staminaNowWords(st(13 * H + 17 * 60000), { boughtToday: 1, blockMs: 2 * H }), S.staminaNowWords(st(5 * H), { boughtToday: 0, blockMs: 2 * H }),
      S.staminaNowWords(st(5 * H), { boughtToday: 1, blockMs: 2 * H }), S.staminaNowWords(st(13 * H), null), S.staminaNowWords(null, null)],
    ['13h 17m of 14h', '5h of 12h', '5h of 12h', '13h left. Daily cap 12h, plus bought time.', ''], 'a bought block over the day, a day under it, under it with a block bought, a block from an earlier day, no read');
  }

  { // QW-UNIT
    const WJ = await imp('src/shell/windows/work-jobs.js');
    const nb = (s) => s.replace(/ /g, ' ');
    is('QW-UNIT', [WJ.quoteWords({ ok: true, count: 20900, made: 20878, fee: 0, ruleMs: 0 }, '9h', 1, 'turnip'), WJ.quoteWords({ ok: true, count: 20, made: 20, fee: 0, ruleMs: 0 }, '1h', 1, 'copper_ore')],
      ['Makes about 20,878 Turnips. Takes ' + nb('9h') + '.', 'Makes 20 Copper Ore. Takes ' + nb('1h') + '.'], 'a quote\'s goods');
    const row = { id: 'qa15_turnips', face: 'turnip', quote: { ok: true, count: 20900, made: 20878, fee: 0, ruleMs: 0, lenMs: 9 * H } };
    is('QW-UNIT', WJ.quoteLine({ read: () => undefined }, row, { job: null, purse: 0 }), 'Makes about 20,878 Turnips. Takes ' + nb('9h') + '.', 'a Jobs row\'s line');
  }

  { // QW-MINUS
    const F = await imp('src/render/format.js');
    is('QW-MINUS', [F.gold(-572), F.short(-1500), F.whole(-0.2), F.whole(1234)], ['−572 gp', '−1.5k', '0', '1,234'], 'the formatter');
    const dir = join(base, 'src/data/text');
    const hy = readdirSync(dir).filter((f) => f.endsWith('.js')).flatMap((f) => readFileSync(join(dir, f), 'utf8').split('\n')
      .filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l) && /(^|[\s'(])-(\{|\d)/.test(l.replace(/\/\*.*?\*\//g, ''))).map((l) => f + ': ' + l.trim()));
    is('QW-MINUS', hy, [], 'a text table\'s hyphen signs');
  }

  { // QW-CASE
    const { SETTINGS } = await imp('src/data/settings.js');
    const help = (id) => (SETTINGS.find((r) => r.id === id) || {}).help || '';
    is('QW-CASE', [help('float.xp.regular'), help('float.dealt.boss'), help('key.tally')],
      ['Show Level XP gained over monsters during a hunt.', 'Show damage dealt over bosses during a hunt.', 'Opens or closes Tamsin\'s Tally window.'], 'Settings\' help');
    if (SETTINGS.some((r) => /level xp|tamsin's|\bhud\b/.test(r.help || ''))) fails.push('QW-CASE a Settings line lowers a glossary word or a name');
  }

  { // QW-CROP
    const FT = await imp('src/shell/windows/farm-tend.js');
    const bill = (o) => Object.assign({ harvest: [], plant: [], water: [], empty: [], seeds: [] }, o);
    is('QW-CROP', [FT.ownCrop(bill({ empty: [{ i: 0, crop: null, why: 'unplanted' }] })), FT.ownCrop(bill({ plant: [{ i: 0, crop: 'turnip' }] })), FT.ownCrop(bill({ harvest: [1] })), FT.ownCrop(null)],
      [false, true, true, false], 'a field never sown, one to replant, one ready, no bill');
    is('QW-CROP', t('farm.tend_pick_none'), 'Select Crop', 'the first choice over a field never sown');
  }

  { // QW-KEYS
    const ST = await imp('src/shell/windows/settings.js');
    const { HELP_NOTES } = await imp('src/data/how-to-play.js');
    const all = HELP_NOTES.map((n) => n.text).join('\n');
    is('QW-KEYS', [ST.noteLines('Farm (J): plant a seed\nWork (G): press a skill', true), ST.noteLines('Farm (J): plant a seed', false)],
      [['Farm: plant a seed', 'Work: press a skill'], ['Farm (J): plant a seed']], 'Help on touch and with keys');
    if (ST.noteLines(all, true).some((l) => / \([A-Z]\)/.test(l))) fails.push('QW-KEYS a Help line keeps a key on touch: ' + ST.noteLines(all, true).find((l) => / \([A-Z]\)/.test(l)));
  }

  { // QW-AWAY
    const PR = await imp('src/shell/windows/party-roster.js'), PA = await imp('src/shell/windows/party.js');
    is('QW-AWAY', t('away.carry_short', { items: '149 Cooked Shrimp' }), 'You\'re 149 Cooked Shrimp short of what the last hunt used.', 'the short line');
    is('QW-AWAY', [PA.inviteeName({ ok: true, invited: 'Avalyn' }, 'avalyn'), PA.inviteeName({ ok: true }, 'avalyn')], ['Avalyn', 'avalyn'], 'the invite line\'s name');
    const lv = (...l) => l.map((level) => ({ level }));
    is('QW-AWAY', [PR.partyOutgrew('mill_cellar', lv(8, 3)), PR.partyOutgrew('mill_cellar', lv(3, 4)), PR.partyOutgrew('mill_cellar', [])], [true, false, false], 'a party past the Cellar (its own Level since the Gnawler waits for the recruits)');
  }
  return fails;
}

const MUTANTS = [
  ['QW-RECAP a slot names its last food for every bite', 'src/shell/hunt-report.js', 'const more = own < n ? loose.filter((id) => consumeKind(id) === k) : [];', 'const more = [];'],
  ['QW-RECAP the rule\'s count stands for its food', 'src/shell/hunt-report.js', 'out.push([uses, own || n, kind, pm]);', 'out.push([uses, n, kind, pm]);'],
  ['QW-SUP the depth line says Supplies', 'src/data/text/report.js', "ledger_sup: 'Supplies Purchased per Hour at Depth {depth}: {gold}',", "ledger_sup: 'Supplies an hour at Depth {depth}: {gold}',"],
  ['QW-HELP Help says a hunt stops the job', 'src/data/how-to-play.js', '\\nStop a job before you start a hunt.\\n', '\\nStarting a hunt stops the job.\\n'],
  ['QW-HELP all four slots from the start', 'src/data/how-to-play.js', "'You start with one hero.\\nAt Level '", "'All 4 hero slots are yours from the start.\\nAt Level '"],
  ['QW-STAM the day is the cap alone', 'src/shell/widgets/stamina-buy.js', ': st.capMs + (q && q.boughtToday > 0 ? q.boughtToday * q.blockMs : 0);', ': st.capMs;'],
  ['QW-STAM under the cap reads the bought day', 'src/shell/widgets/stamina-buy.js', 'const day = st.shownMs <= st.capMs ? st.capMs :', 'const day = false ? st.capMs :'],
  ['QW-STAM over the day reads "of"', 'src/shell/widgets/stamina-buy.js', 'return st.shownMs <= day ?', 'return true ?'],
  ['QW-UNIT the quote names no goods', 'src/shell/windows/work-jobs.js', "item: face ? itemNameFor(face, n) : ''", "item: ''"],
  ['QW-UNIT the row passes no goods', 'src/shell/windows/work-jobs.js', ': quoteWords(q, hours, perHour, r.face);', ': quoteWords(q, hours, perHour);'],
  ['QW-MINUS the formatter writes Intl\'s hyphen', 'src/render/format.js', 'return n < 0 ? MINUS + NUM().format(-n) : NUM().format(n || 0);', 'return NUM().format(n || 0);'],
  ['QW-MINUS a text table signs with a hyphen', 'src/data/text/shop.js', "upgrade_resist_gain: '−{pct}% {element} damage taken',", "upgrade_resist_gain: '-{pct}% {element} damage taken',"],
  ['QW-CASE Settings lowers Level XP', 'src/data/settings.js', "help: 'Show ' + inSentence(f.label) + ' over '", "help: 'Show ' + f.label.toLowerCase() + ' over '"],
  ['QW-CASE a window\'s name is lowered', 'src/data/settings.js', "help: 'Opens or closes ' + (/'s /.test(w.label) ? '' : 'the ') + w.label + ' window.',", "help: 'Opens or closes ' + (/'s /.test(w.label) ? '' : 'the ') + w.label.toLowerCase() + ' window.',"],
  ['QW-CROP every field has a crop of its own', 'src/shell/windows/farm-tend.js', 'return !!all && (all.plant.length > 0 ||', 'return true || (all.plant.length > 0 ||'],
  ['QW-KEYS Help keeps its keys on touch', 'src/shell/windows/settings.js', '(keyless ? withoutKeys(l) : l)', 'l'],
  ['QW-AWAY the short line says no why', 'src/data/text/away.js', "{items} short of what the last hunt used.',\n", "{items} short.',\n"],
  ['QW-AWAY the invite names the box\'s spelling', 'src/shell/windows/party.js', "r && typeof r.invited === 'string' && r.invited ? r.invited : typed", 'typed'],
  ['QW-AWAY an outgrown ground stays the party\'s', 'src/shell/windows/party-roster.js', 'if (Number.isInteger(g.endsAtLevel) && lv.some((l) => l >= g.endsAtLevel)) return true;', ''],
];

process.exit(await runPureGuard({ guard: GUARD, green: 'a slot counts each food, supplies say Store, Help says what the game does, stamina reads its day, goods are named, one minus, Level XP, a farm never sown, keyless Help, the return card\'s short line',
  pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') }));
