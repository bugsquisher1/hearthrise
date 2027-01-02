#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/clear-screens.mjs — TRAITS AND TALENTS SAY WHAT HAPPENS NEXT (Tyler 2026-12-28, "Yes, all three screens": a player lost in Traits and Talents).
// The windows as drawn: tests/talents-iron.mjs, tests/iron-item-look.mjs, tests/slot-doors-world.mjs. This holds what they compute.
//
//   node tests/clear-screens.mjs            the guard
//   node tests/clear-screens.mjs --mutate   every planted defect must turn its rule RED
//
//   CS-1  Overview's next points are the ones the game's own rule will place (core/roads.js autoSpend), at the Levels it places them, for every Talent Tree of
//         every weapon type at Levels 2 to 70; by hand, the Levels that give a point and where it goes
//   CS-2  points that wait say why, once: by hand, with no weapon, or a Vow Auto-Allocate leaves to the player; never when none wait
//         A hero who places points by hand still opens on the next step and its Learn; every other opens on Overview
//   CS-3  a Vow Auto-Allocate took is told until Keep Vow is pressed, and a Vow picked by hand never is
//   CS-4  Move Trait names the next item of the old one's own kind to wait for: the lowest above it, of its weapon type or armor class; none at the top
//   CS-5  a Rare in the bag opens with its presses folded; Rework and More open one at a time and between them hold every press the right-click menu has;
//         Escape folds the open group before it closes the item
//   CS-6  a Trait says how often it worked in the hero's last hunt, of the hits, hits taken or heals it changes, 0% included; never for a Trait not worn in it
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: client-guards | Clear screens - the next Talent points, a new Vow, the next item for a Trait, and a Rare's presses
// ci-run: node tests/clear-screens.mjs
// ci-step: client-guards | Clear screens, mutants
// ci-run: node tools/mutant-gate.mjs node tests/clear-screens.mjs --mutate
// mutant-anchors: src/shell/windows/talents/overview.js src/shell/windows/talents/presses.js src/shell/windows/inventory/carry.js src/shell/windows/inventory/item-presses.js src/shell/windows/inventory/item-acts.js src/shell/windows/inventory/works-on.js
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';
import { autoBuild, handBuild, roadsOf, talentsAt, WEAPONS } from './_talents.mjs';

const ID = '11111111-1111-4111-8111-111111111111';
const DOC = { querySelector: () => null, documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null), dataset: { ui: 'iron' }, classList: { contains: () => false } } };

async function pure(base) {
  const out = [], u = async (p) => import(pathToFileURL(join(base, p)).href), must = (ok, say) => { if (!ok && out.length < 12) out.push(say); };
  const O = await u('src/shell/windows/talents/overview.js'), R = await u('src/shell/windows/talents/reading.js'), C = await u('src/core/roads.js'), { ROAD_RULES } = await u('src/data/roads.js'), { ITEMS } = await u('src/data/items.js');
  const view = (sec, weapon, residue = {}) => R.viewOf({ slot: 0, status: 'ready', record: { residue }, read: (k) => (k === 'talents' ? sec : undefined) }, { view: weapon, weapon, sel: null, pick: null, side: 'over', plan: null, pop: null });
  const auto = (weapon, level, road) => talentsAt(level, weapon, [autoBuild(weapon, level, road)], { auto: true });

  /* CS-1: what is placed, counted from the build itself: every rank of a tree, of The Hearth, and the Bonus Ranks */
  const placed = (b) => [b.steps, b.hearth, b.bonus].reduce((n, o) => n + Object.values(o || {}).reduce((a, x) => a + x, 0), 0);
  for (const w of WEAPONS) for (const r of roadsOf(w)) for (const L of [2, 9, 29, 30, 41, 70]) {
    const got = O.nextPoints(view(auto(w, L, r.id), w)), want = [];
    let b = C.autoSpend(autoBuild(w, L, r.id), L);
    for (let k = L + 1; want.length < 3 && k <= L + 40; k++) { const n = C.autoSpend(b, k), more = placed(n) - placed(b); if (more > 0) want.push(k + ':' + more); b = n; }
    const read = got.map((x) => x.level + ':' + x.gains.length).join();
    must(read === want.join() && got.every((x) => x.gains.every((g) => g.name && !/undefined|null|\{/.test(g.name))), 'CS-1 ' + w + ' ' + r.id + ' at Level ' + L + ' reads ' + read + ', the game places ' + want.join());
  }
  const w0 = WEAPONS[0], r0 = roadsOf(w0)[0], hand = O.nextPoints(view(talentsAt(20, w0, [handBuild(w0, { [r0.id]: 2 })]), w0)), gives = [];
  for (let k = 21; k < 40; k++) { const a = C.pointsAt(k - 1), b = C.pointsAt(k), kind = b.road > a.road ? 'tree' : b.hearth > a.hearth ? 'hearth' : ''; if (kind && !gives.some((x) => x.endsWith(':' + kind))) gives.push(k + ':' + kind); }   // each kind once: the same line twice says nothing
  must(hand.map((x) => x.level + ':' + (/Hearth/.test(x.gains[0].name) ? 'hearth' : 'tree')).join() === gives.join(), 'CS-1 by hand the next points read ' + JSON.stringify(hand) + ', the Levels give ' + gives.join());

  /* CS-2 */
  const why = (sec, w = w0) => { const x = O.waitOf(view(sec, w)); return x ? x.why : null; };
  must(why(talentsAt(20, w0, [handBuild(w0, { [r0.id]: 2 })])) === 'hand', 'CS-2 points left by hand say ' + why(talentsAt(20, w0, [handBuild(w0, { [r0.id]: 2 })])));
  must(why(talentsAt(20, null, [])) === 'weapon', 'CS-2 with no weapon they say ' + why(talentsAt(20, null, [])));
  must(why(auto(w0, 20, r0.id)) === null, 'CS-2 with none left they say ' + why(auto(w0, 20, r0.id)));
  must(why({ ...auto(w0, 20, r0.id), auto: false }) === null, 'CS-2 by hand with none left they say ' + why({ ...auto(w0, 20, r0.id), auto: false }));
  const { openTalents } = await u('src/shell/windows/talents/presses.js'), side = (sec) => openTalents({ slot: 0, status: 'ready', record: { residue: {} }, setResidue: () => {}, read: (k) => (k === 'talents' ? sec : undefined) }).side;
  const opens = [side(talentsAt(20, w0, [handBuild(w0, { [r0.id]: 2 })])), side(auto(w0, 20, r0.id))].join();
  must(opens === 'talent,over', 'CS-2 by hand with points left, and on Auto-Allocate, it opens on ' + opens);
  const byHand = WEAPONS.flatMap((w) => roadsOf(w)).filter((r) => ROAD_RULES.vowByHand.includes(r.id));
  must(byHand.length > 0, 'CS-2 CONTROL: no Vow is left to the player');
  for (const r of byHand) {
    const L = [...Array(60)].map((_, i) => i + ROAD_RULES.vowLevel).find((l) => { const b = autoBuild(r.weapon, l, r.id), p = C.pointsAt(l); return p.road > C.spentRoad(b); });
    must(L && why(auto(r.weapon, L, r.id), r.weapon) === 'vow', 'CS-2 ' + r.id + "'s Vow, left to the player, says " + (L ? why(auto(r.weapon, L, r.id), r.weapon) : 'nothing: no point waits'));
  }

  /* CS-3 */
  const open = WEAPONS.flatMap((w) => roadsOf(w)).filter((r) => !ROAD_RULES.vowByHand.includes(r.id))[0], top = [...Array(90)].map((_, i) => i + 30).find((l) => (autoBuild(open.weapon, l, open.id).steps[open.id] || 0) >= 12);
  const vow = (sec, res) => { const r = O.newVow(view(sec, open.weapon, res)); return r ? r.vow.id : null; };
  must(top && vow(auto(open.weapon, top, open.id)) === open.vow.id, 'CS-3 a Vow taken at Level ' + top + ' is told as ' + vow(auto(open.weapon, top || 60, open.id)));
  must(vow(auto(open.weapon, top, open.id), { vowSeen: open.vow.id }) === null, 'CS-3 a kept Vow is told again');
  must(vow(auto(open.weapon, top, open.id), { vowSeen: 'another' }) === open.vow.id, 'CS-3 keeping one Vow hides the next');
  must(vow({ ...auto(open.weapon, top, open.id), auto: false }) === null, 'CS-3 a Vow picked by hand is told as new');
  must(vow(auto(open.weapon, 12, open.id)) === null, 'CS-3 a Vow is told before it is taken');

  /* CS-4 */
  const I = 'src/shell/windows/inventory/', Carry = await u(I + 'carry.js');
  const wand = Object.keys(ITEMS).filter((id) => Carry.sameKind({ base: 'maple_wand' }, id) && !ITEMS[id].noDrop).length;
  must(wand > 2, 'CS-4 CONTROL: ' + wand + ' wands');
  let ends = 0;
  for (const id of ['willow_wand', 'maple_wand', 'steel_sword', 'steel_platebody', 'mithril_helm'].filter((x) => ITEMS[x])) {
    let at = id, n = 0, lv = Carry.nextOf({ base: id }) ? 0 : -1;
    for (let x; (x = Carry.nextOf({ base: at })) && n < 20; n++) { if (id === 'maple_wand' && !n) must(x.level === 70, 'CS-4 after a Maple Wand it names ' + x.id + ', Level ' + x.level); must(Carry.sameKind({ base: id }, x.id) && x.level > lv, 'CS-4 after ' + at + ' it names ' + x.id + ', Level ' + x.level); lv = x.level; at = x.id; }
    must(n < 20 && n > 0, 'CS-4 from ' + id + ' it names ' + n + ' items'); if (Carry.nextOf({ base: at }) === null) ends++;
  }
  must(ends > 0, 'CS-4 the last of a kind still names a next');

  /* CS-5 */
  const A = await u(I + 'item-acts.js'), P = await u(I + 'item-presses.js'), F = await u(I + 'item-facts.js'), S = await u(I + 'state.js');
  const row = { id: ID, base: 'mithril_helm', rarity: 'rare', il: 5, sell: 900, traits: [{ id: 'goaded', rank: 1 }], signature: null, worn: null, escrow: null };
  const read = { equipment: { weapon: 'steel_sword' }, inventory: {}, skills: {}, level: { xp: 1, level: 64, into: 0, need: 100 }, state: { gold: 5, name: 'Hollis' }, pieces: { pieces: [row], sell_left: 25, give_left: 1 } };
  const cs = { slot: 0, status: 'ready', record: { residue: {} }, read: (k) => read[k], now: () => 1, load: async () => true, resync: async () => true, setResidue: () => {} };
  const ctx = { character: cs, account: { characters: () => [cs], server: { rpc: async () => ({ ok: true, body: { ok: true } }) } }, peers: () => [], doc: DOC, wm: null, refresh: () => {} }, sc = S.stateOf(ctx).sc;
  sc.piece = ID;
  const st = () => Object.assign({}, S.stateOf(ctx), { level: 64, away: false, rules: { locked: new Set(), loot: {} } });
  const acts = (o = {}) => { const s = st(), sub = F.subjectOf(s), rows = F.heroRows(s, sub); return [...P.actsHtml(s, ctx, sub, { rows, mine: rows[0], price: 900, slim: false, ...o }).matchAll(/data-hs-act="([^"]+)"([^>]*)/g)].map((m) => m[1] + ((/data-ask="([^"]+)"/.exec(m[2]) || ['', ''])[1] && ':' + /data-ask="([^"]+)"/.exec(m[2])[1])); };
  const EL = { disabled: false, getAttribute: () => null, hasAttribute: () => false, matches: () => false, classList: { contains: () => false } }, press = (act, ev = { type: 'click' }) => A.actItem(ctx, act, ev, EL, () => {});
  const shut = acts(); await press('it-rework'); const works = acts(); await press('it-rest'); const goes = acts(), menu = acts({ menu: true });
  must(!['it-carry', 'it-reroll', 'it-ask:break', 'it-store'].some((x) => shut.includes(x)) && shut.includes('it-rework') && shut.includes('it-rest'), 'CS-5 folded, the presses are ' + shut.join());
  must(works.includes('it-carry') && works.includes('it-reroll') && !works.includes('it-ask:break') && !works.includes('it-store'), 'CS-5 with Rework open they are ' + works.join());
  must(goes.includes('it-store') && !goes.includes('it-carry'), 'CS-5 with More open they are ' + goes.join());
  const lost = menu.filter((x) => !works.includes(x) && !goes.includes(x));
  must(menu.includes('it-carry') && !lost.length, 'CS-5 the menu has ' + lost.join() + ', the card has not');
  press('', { type: 'keydown', key: 'Escape' });
  must(sc.itMore === null && sc.piece === ID, 'CS-5 Escape with a group open left ' + sc.itMore + ', the item ' + (sc.piece ? 'open' : 'closed'));

  /* CS-6 */
  const { worksOn } = await u(I + 'works-on.js'), hunt = (tr) => ({ read: (k) => (k === 'hunt' ? { session: { tally: { report: { tr } } } } : undefined) });
  const last = hunt({ rams_head: 41, rams_head_of: 100, numbed: 0, numbed_of: 50, keepers_carry: 1, keepers_carry_of: 999, goaded: 3, goaded_of: 5 });
  const says = ['rams_head', 'numbed', 'keepers_carry', 'goaded', 'full_wick'].map((id) => worksOn(last, id)).join('|');
  must(says === '41% of hits|0% of hits taken|<1% of heals||', 'CS-6 the Traits read ' + says);
  must(worksOn({ read: () => undefined }, 'rams_head') === '', 'CS-6 with no hunt it reads ' + worksOn({ read: () => undefined }, 'rams_head'));
  return out;
}

const T = 'src/shell/windows/talents/overview.js', I = 'src/shell/windows/inventory/';
const MUTANTS = [
  ['CS-1 a Level late', T, 'const next = autoSpend(b, L), gains', 'const next = autoSpend(b, L - 1), gains'],
  ['CS-1 The Hearth is forgotten', T, 'for (const h of HEARTH) if (', 'for (const h of HEARTH) if (false && '],
  ['CS-1 by hand every Level gives a tree point', T, 'is.road > was.road ? (', 'is.road >= was.road ? ('],
  ['CS-1 by hand the same point is said twice', T, '!out.some((x) => x.gains[0].name === name)', 'true'],
  ['CS-2 a Vow left to the player is not said', T, 'return ROAD_RULES.vowByHand.includes(own.follow) &&', 'return false &&'],
  ['CS-2 said with none waiting', T, 'if (road + hearth <= 0) return null;', ''],
  ['CS-2 points by hand are a tab away', 'src/shell/windows/talents/presses.js', "if (w && w.why === 'hand') sc.side = 'talent';", ''],
  ['CS-3 told again after Keep Vow', T, 'res && res.vowSeen === r.vow.id ? null : r', 'r'],
  ['CS-3 a Vow left to the player is told as taken', T, 'stepsOn(own, own.follow) < FULL ||', 'stepsOn(own, own.follow) < 1 ||'],
  ['CS-4 another weapon type is named', I + 'carry.js', '&& !it.bane && sameKind(p, id));', '&& !it.bane);'],
  ['CS-4 a far one before the next', I + 'carry.js', 'b[1].reqLv < a[1].reqLv ? b : a', 'b[1].reqLv > a[1].reqLv ? b : a'],
  ['CS-5 the groups stand open', I + 'item-presses.js', "open = folds ? foldOf(sc, sub) : 'all'", "open = 'all'"],
  ['CS-5 Escape closes the item', I + 'item-acts.js', 'else if (sc.itMore && !sub.slot && sc.itMore.startsWith(sub.key)) sc.itMore = null;', ''],
  ['CS-6 a Trait that never works says nothing', I + 'works-on.js', '!Number.isInteger(n) ||', '!n ||'],
  ['CS-6 said off five hits', I + 'works-on.js', 'LEAST = 20', 'LEAST = 1'],
];
process.exitCode = await runPureGuard({ guard: 'tests/clear-screens.mjs', green: 'the next points are the ones the game places, a wait and a new Vow say so, a Trait names its next item, and a Rare folds its presses', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') });
