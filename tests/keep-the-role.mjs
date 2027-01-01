#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/keep-the-role.mjs — NO EQUIP PRESS CHANGES WHAT A HERO DOES BY ITSELF (a player's report, 2026-12-28: a tank with a sword and shield stood 14 hours
// with a wand; the Hunt Report had offered "Equip on" the hero on screen for a Rare nobody gained from).
//
//   node tests/keep-the-role.mjs            the guard
//   node tests/keep-the-role.mjs --mutate   the proof: each planted defect turns its case red
//
//   KR-1 THE PRESSES THAT PICK (Equip Upgrades, Equip All, the company's Start, the Shop's Buy and Equip): for a hero of every role, with every weapon, shield and
//        spellbook in the bag, in the Shop and as a free Rare of every Trait seat, the kind of weapon, the kind of off-hand and the role stay. Empty hands stay empty.
//   KR-2 WHAT A SCREEN RECOMMENDS: no weapon of another kind is Recommended for anyone or lights its press; that player's own party is led to nothing by a spare wand.
//   KR-3 THE PLAYER'S OWN PICK ASKS ONCE when it changes the role, in Item Details, its menu and the Hunt Report, naming the role; a piece that keeps it goes on at once.
//   KR-4 THE QUIVER: for a bow and a crossbow, over every ammo worn (none and the other weapon's too) and every ammo in the bag, Equip Upgrades loads what stands
//        on a higher rung of ammo-order.js and nothing else (a Level 20 archer's crafted Iron Arrows went off for weaker Steel). The order: tests/ammo-order.mjs.
//   KR-6 ENOUGH OF IT: crafted ammo in use goes off only for better ammo that lasts the shots a Start packs for the hero's own Action Bar (or as long as its
//        own stack), the bag, Storage and an open hunt's bag counted, in the page's read and the server's (1,000 Iron Arrows went off for one Rune Arrow).
//
// ci-step: client-guards | Equip presses - none changes a hero's weapon kind or role by itself, and a pick that does asks first
// ci-run: node tests/keep-the-role.mjs
// ci-run: node tools/mutant-gate.mjs node tests/keep-the-role.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { runPureGuard } from './_pure-guard.mjs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const DOC = { querySelector: () => null, documentElement: { getAttribute: (k) => (k === 'data-ui' ? 'iron' : null), dataset: { ui: 'iron' }, classList: { contains: () => false } } };
const wait = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 0)); };
const XP = { xp: 5e7, level: 80 }, SKILLS = { melee: XP, ranged: XP, magic: XP, defense: XP };
const ARMS = {
  tank: { weapon: 'iron_sword', shield: 'ironbound_shield', body: 'iron_platebody' }, melee_dps: { weapon: 'iron_sword', body: 'iron_platebody' },
  mage: { weapon: 'willow_wand', body: 'scholar_body' }, paladin: { weapon: 'willow_wand', shield: 'ironbound_shield', body: 'scholar_body' },
  healer: { weapon: 'willow_staff', body: 'scholar_body' }, ranger: { weapon: 'longbow', body: 'studded_body' },
};

async function pure(base) {
  const out = [], u = async (p) => import(pathToFileURL(join(base, p)).href), must = (ok, say) => { if (!ok) out.push(say); };
  const C = await u('src/core/upgrade-pick.js'), N = await u('src/shell/next-buy.js'), V = await u('src/shell/item-verdicts.js'), B = await u('src/shell/bag-model.js');
  const { ITEMS } = await u('src/data/items.js'), H = await u('src/data/hunt-roles.js'), { TRAITS } = await u('src/data/traits.js'), G = await u('src/data/gear-cuts.js');
  const hands = Object.keys(ITEMS).filter((k) => ['weapon', 'shield'].includes(ITEMS[k].slot));
  const plain = hands.filter((k) => G.baseOfCut(k) === k), tiers = [...new Set(plain.map((k) => ITEMS[k].tier))].filter(Number.isInteger);
  const seats = [...new Set(Object.values(TRAITS).map((x) => x.best && x.best.seat).filter(Boolean))].map((s) => Object.keys(TRAITS).find((k) => TRAITS[k].best && TRAITS[k].best.seat === s));
  const rare = (b, trait, n) => ({ id: b + ':' + n, base: b, rarity: 'rare', il: (V.itemOf(b).il || 0), traits: [{ id: trait, rank: 1 }], signature: null });
  const free = hands.flatMap((b) => seats.map((s, n) => rare(b, s, n)));
  const kind = (id) => (id ? H.roleWeaponOf(ITEMS[id]) || ITEMS[id].offhand : null);

  /* KR-1 */
  const picked = {};
  for (const [name, eq] of Object.entries(ARMS)) {
    const input = { bag: hands.map((id) => ({ id, qty: 2 })), equipment: eq, skills: SKILLS, level: 80, pieces: {}, free, chosen: null, prefer: null };
    const runs = { 'Equip Upgrades': C.pickUpgrades(input).picks, 'Rares alone': C.pickUpgrades({ ...input, bag: [] }).picks };
    /* one tier of plain pieces at a time: two of a tier that trade off are the player's choice, and nothing goes on */
    for (const tier of tiers) {
      const list = plain.filter((id) => ITEMS[id].tier === tier), bag = list.map((id) => ({ id, qty: 2 }));
      runs['the Start, tier ' + tier] = C.pickUpgrades({ ...input, bag, free: [], start: true }).picks;
      runs['Buy and Equip, tier ' + tier] = N.gearPicks({ shop: { offers: list.map((item) => ({ offer: 'gear.' + item, kind: 'gear', item, price: 10 })) }, purse: 1e9, bag: [], equipment: eq, skills: SKILLS, level: Math.max(1, ...list.map((id) => ITEMS[id].reqLv || 1)), pieces: {} });
    }
    for (const [press, picks] of Object.entries(runs)) {
      const after = { ...eq };
      for (const p of picks) { after[p.slot] = p.id; if (['weapon', 'shield'].includes(p.slot)) picked[press.split(',')[0]] = (picked[press.split(',')[0]] || 0) + 1; }
      for (const s of ['weapon', 'shield']) must(kind(after[s]) === kind(eq[s]), 'KR-1 ' + press + ' put ' + after[s] + ' on a ' + name + ' with ' + eq[s]);
      must(B.roleOfSet(after) === B.roleOfSet(eq), 'KR-1 ' + press + ' made a ' + name + ' a ' + B.roleOfSet(after));
    }
  }
  must(Object.keys(picked).length === 4 && Object.values(picked).every((n) => n >= 4), 'KR-1 the presses picked ' + JSON.stringify(picked) + ': the check looks at nothing');
  must(!C.pickUpgrades({ bag: hands.map((id) => ({ id, qty: 1 })), equipment: { body: 'iron_platebody' }, skills: SKILLS, level: 80, pieces: {}, free }).picks.some((p) => ['weapon', 'shield'].includes(p.slot)), 'KR-1 empty hands were filled');

  /* KR-4 */
  const { AMMO_ORDER, ammoRungOf: rung } = await u('src/data/ammo-order.js');
  const load = (weapon, ammo, bag, level) => C.pickUpgrades({ bag: bag.map((id) => ({ id, qty: 50 })), equipment: ammo ? { weapon, ammo } : { weapon }, skills: { ranged: { xp: 1, level } }, level, pieces: {} }).ops.ammo || null;
  const lvl20 = ['bronze_arrows', 'iron_arrows', null].map((worn) => load('longbow', worn, ['steel_arrows', 'mithril_arrows'], 20));
  must(lvl20.join() === 'steel_arrows,,steel_arrows', 'KR-4 a Level 20 archer on Bronze, crafted Iron and none, with Steel and Mithril in the bag, loads ' + JSON.stringify(lvl20));
  must(load('longbow', 'bronze_arrows', ['steel_arrows', 'iron_arrows'], 20) === 'iron_arrows', 'KR-4 a Level 20 archer on Bronze loads Steel with Iron in the bag');
  let pairs = 0;
  for (const [weapon, arm] of [['longbow', 'bow'], ['willow_crossbow', 'crossbow']]) {
    const shots = Object.keys(ITEMS).filter((id) => ITEMS[id].slot === 'ammo' && ITEMS[id].reqSkill === 'ranged'), mine = shots.filter((id) => ITEMS[id].firedBy === arm);
    must(mine.length === 7 && mine.every((id) => rung(id) >= 0), 'KR-4 a ' + arm + ' has ' + mine.length + ' kinds of ammo, without a rung: ' + mine.filter((id) => rung(id) < 0));
    const top = AMMO_ORDER.at(-1).find((id) => mine.includes(id));
    for (const worn of [null, ...shots]) for (const id of mine) {
      if (id === worn) continue;
      const fits = mine.includes(worn), want = !fits || rung(id) > rung(worn) ? id : null, got = load(weapon, worn, [id], 140);
      pairs++;
      must(got === want, 'KR-4 a ' + arm + ' with ' + worn + ' loaded and ' + id + ' in the bag loads ' + got + ', not ' + want);
      const bag = load(weapon, worn, mine, 140);
      must(bag === (fits && rung(worn) === rung(top) ? null : top), 'KR-4 a ' + arm + ' with ' + worn + ' loaded and every kind in the bag loads ' + bag);
    }
  }
  must(pairs === 2 * (15 * 7 - 7), 'KR-4 looked at ' + pairs + ' pairs');

  /* KR-6: the same envelope read by the server (wearInputOf) and by the page (wearInput) */
  const L = await u('src/shell/widgets/upgrade-line.js'), { startShots } = await u('src/core/hunt/start-shots.js');
  const shot = (id) => ({ id: 's_' + id, action: { type: 'ability', id }, conditions: [], enabled: true });
  const stock = (worn, inventory, o = {}) => {
    const env = { inventory, bank: o.bank || {}, equipment: { weapon: 'longbow', ammo: worn }, skills: { ranged: { xp: 1, level: 80 } }, level: { xp: 1, level: 80, into: 0, need: 100 }, hunt: o.hunt || null,
      hunt_settings: { preset: 1, discipline: 'ranged', slots: o.slots || [] }, bag_rules: o.rules || null, pieces: { pieces: [] } };
    const read = (k) => env[k], got = [C.pickUpgrades(C.wearInputOf(read, 0)), C.pickUpgrades(L.wearInput({ slot: 0, read, record: null }))].map((p) => p.ops.ammo || null);
    must(got[0] === got[1], 'KR-6 the server loads ' + got[0] + ' and the page ' + got[1] + ' for ' + JSON.stringify([worn, inventory, o]));
    return got[0];
  };
  const packs = startShots({ discipline: 'ranged', slots: [] }), more = startShots({ discipline: 'ranged', slots: [shot('precision_shot')] }), iron = (n, id = 'rune_arrows') => ({ iron_arrows: 1000, [id]: n });
  must(packs === 301 && more > packs, 'KR-6 a Start packs ' + packs + ' shots for swings alone and ' + more + ' with Precision Shot');
  const inHunt = { hunt: { session_id: 'h', ended: false, session: { bag: [{ item: 'iron_arrows', left: 290 }] } } };
  for (const [say, got, want] of [
    ['1 Rune over 1,000 Iron', stock('iron_arrows', iron(1)), null], ['one short of a Start over 1,000 Iron', stock('iron_arrows', iron(packs - 1)), null],
    ['a Start\'s Rune over 1,000 Iron', stock('iron_arrows', iron(packs)), 'rune_arrows'],
    ['the same with Precision Shot on the bar', stock('iron_arrows', iron(packs), { slots: [shot('precision_shot')] }), null],
    ['enough for Precision Shot too', stock('iron_arrows', iron(more), { slots: [shot('precision_shot')] }), 'rune_arrows'],
    ['1 Rune in the bag and the rest in Storage', stock('iron_arrows', iron(1), { bank: { rune_arrows: packs - 1 } }), 'rune_arrows'],
    ['40 Rune over the last 12 Iron', stock('iron_arrows', { iron_arrows: 12, rune_arrows: 40 }), 'rune_arrows'],
    ['40 Rune over 12 Iron and 900 in Storage', stock('iron_arrows', { iron_arrows: 12, rune_arrows: 40 }, { bank: { iron_arrows: 900 } }), null],
    ['40 Rune over a locked 1,000 Iron', stock('iron_arrows', iron(40), { rules: { locked: ['iron_arrows'] } }), null],
    ['40 Rune in a hunt with 290 Iron left', stock('iron_arrows', { rune_arrows: 40 }, inHunt), null],
    ['1 Rune and 1,000 Mithril over 1,000 Iron', stock('iron_arrows', { ...iron(1), mithril_arrows: 1000 }), 'mithril_arrows'],
    ['1 Rune and 1,000 Mithril over Bronze', stock('bronze_arrows', { rune_arrows: 1, mithril_arrows: 1000 }), 'mithril_arrows'],
    ['5 Rune over Bronze', stock('bronze_arrows', { rune_arrows: 5 }), 'rune_arrows'],
  ]) must(got === want, 'KR-6 ' + say + ' loads ' + got + ', not ' + want);

  /* KR-2 */
  const hero = (slot, eq) => ({ cs: { slot }, slot, name: 'H' + slot, level: 80, skills: SKILLS, eq, bag: [], pieces: {}, role: B.roleOfSet(eq) });
  const all = Object.values(ARMS).map((eq, i) => hero(i, eq));
  for (const id of hands) for (const x of [id, rare(id, 'rams_head', 0)]) for (const r of V.verdictsFor(V.itemOf(x), all)) {
    if (r.verdict === 'build') must(!V.ledTo(r), 'KR-2 ' + id + ' lights its press on a ' + r.hero.role + ' it makes a ' + r.role);
    if (ITEMS[id].slot === 'weapon' && kind(id) !== kind(r.hero.eq.weapon)) must(r.verdict === 'cannot' || (!['best', 'upgrade'].includes(r.verdict) && !V.ledTo(r)), 'KR-2 ' + id + ' reads ' + r.verdict + ' for a hero with ' + r.hero.eq.weapon);
  }

  /* KR-3 */
  const A = await u('src/shell/windows/inventory/item-acts.js'), P = await u('src/shell/windows/inventory/item-presses.js'), F = await u('src/shell/windows/inventory/item-facts.js');
  const S = await u('src/shell/windows/inventory/state.js'), R = await u('src/shell/windows/report-stage.js');
  const wand = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', sword = 'bbbbbbbb-1111-4111-8111-bbbbbbbbbbbb';
  const world = () => {
    const sent = [], piece = (id, b) => ({ id, base: b, rarity: 'rare', il: 40, sell: 900, traits: [{ id: 'rams_head', rank: 1 }], signature: null, worn: null, escrow: null, unopened: false });
    const make = (slot, name, eq) => { const view = { name, equipment: eq, inventory: { willow_wand: 1 }, skills: SKILLS, level: { xp: 1, level: 46, into: 0, need: 100 }, state: { gold: 9000 }, pieces: { pieces: [piece(wand, 'willow_wand'), piece(sword, 'iron_sword')], sell_left: 9, give_left: 1 } };
      return { slot, status: 'ready', record: { residue: {} }, read: (k) => view[k], now: () => 1, load: async () => true, resync: async () => true, setResidue: () => {}, edgeIntent: async (verb, body) => { sent.push([verb, body]); return { ok: true }; } }; };
    const cast = [make(0, 'Aldric', { ...ARMS.tank }), make(1, 'Maela', { ...ARMS.healer })];
    const account = { characters: () => cast, server: { rpc: async (name, args) => { sent.push([name, args]); return { ok: true, body: { ok: true } }; } } };
    const ctx = { character: cast[0], account, peers: () => cast, doc: Object.assign({ defaultView: { performance: { now: () => 0 }, innerHeight: 900 } }, DOC), wm: null, refresh: () => {} };
    const el = (attrs = {}) => ({ disabled: false, getAttribute: (k) => (k in attrs ? String(attrs[k]) : null), hasAttribute: (k) => k in attrs, matches: () => false, classList: { contains: () => false } });
    const sc = S.stateOf(ctx).sc;
    const item = async (act, attrs) => { A.actItem(ctx, act, { type: 'click' }, el(attrs), () => {}); await wait(); };
    const html = () => { const st = S.stateOf(ctx), sub = F.subjectOf(st), rows = F.heroRows(st, sub); return P.actsHtml({ ...st, level: 46, away: false }, ctx, sub, { rows, mine: rows[0], price: null, slim: false }); };
    const report = async (act, attrs) => { R.actStage(ctx, null, act, el(attrs), () => {}); await wait(); };
    return { sent, sc, item, html, report };
  };
  const said = (h) => h.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '), js = (x) => JSON.stringify(x).slice(0, 200);

  const a = world(); a.sc.piece = wand;
  must(!/is-primary/.test(a.html().split('Equip on Aldric')[0]), 'KR-3 the press that makes the tank a mage is lit');
  await a.item('primary');
  must(!a.sent.length && /Aldric/.test(said(a.html())) && /Tank → Mage/.test(said(a.html())), 'KR-3 Item Details sent ' + js(a.sent) + ' and says ' + said(a.html()).slice(0, 160));
  await a.item('it-yes');
  must(a.sent.length === 1 && a.sent[0][0] === 'hr_piece_wear' && a.sent[0][1].p_piece === wand, 'KR-3 the yes sent ' + js(a.sent));
  const b = world(); b.sc.piece = sword; await b.item('primary');
  must(b.sent.length === 1 && b.sent[0][1].p_piece === sword, 'KR-3 a sword for a sword sent ' + js(b.sent) + ' on its first press');

  const c = world(); await c.report('rare-show', { 'data-piece': wand }); await c.report('rare-hero', { 'data-slot': 0 }); await c.report('rare-wear');
  must(!c.sent.length, 'KR-3 the Hunt Report put a wand on the tank on one press: ' + js(c.sent));
  await c.report('rare-wear');
  must(c.sent.length === 1 && c.sent[0][1].p_piece === wand, 'KR-3 the Hunt Report\'s second press sent ' + js(c.sent));
  const d = world(); await d.report('rare-show', { 'data-piece': sword }); await d.report('rare-hero', { 'data-slot': 0 }); await d.report('rare-wear');
  must(d.sent.length === 1, 'KR-3 the Hunt Report asked before a sword for a sword: ' + js(d.sent));
  return out;
}

const W = 'src/shell/', PICK = 'src/core/upgrade-pick.js';
const MUTANTS = [
  ['KR-1 a pick takes any weapon', PICK, "!(slot === 'weapon' && !sameHands(id, cur, worn))", 'true'],
  ['KR-1 a pick takes any off-hand', PICK, '!(STYLE_SLOTS.has(slot) && !sameOffhand(id, cur, worn))', 'true'],
  ['KR-4 crafted ammo never comes off', PICK, ' && ammoRungOf(id) > now)', ' && now < 1)'],
  ['KR-4 ammo on one rung is swapped', PICK, ' && ammoRungOf(id) > now)', ' && ammoRungOf(id) >= now && id !== worn.ammo)'],
  ['KR-4 ammo is ranked by Required Level alone', PICK, ' && ammoRungOf(id) > now)', ' && (now < 0 || ITEMS[id].reqLv > ITEMS[worn.ammo].reqLv))'],
  ['KR-4 the other weapon\'s ammo stays loaded', PICK, 'shootsItem(role, ITEMS[worn.ammo], arm) ? ammoRungOf(worn.ammo) : -1', 'ammoRungOf(worn.ammo)'],
  ['KR-6 one better arrow takes a full stack off', PICK, '(now > 0 ? null : bestAmmo(up))', 'bestAmmo(up)'],
  ['KR-6 a worn stack never gives way early', PICK, 'now > 0 ? Math.min(packs, has(worn.ammo)) : packs', 'packs'],
  ['KR-6 a handful goes on before a full stack', PICK, 'ammoRungOf(id) > 0 && has(id) >= (now', 'now > 0 && has(id) >= (now'],
  ['KR-6 the Action Bar\'s shots are left out', 'src/core/hunt/start-shots.js', '    perHour += ', '    perHour += 0 * '],
  ['KR-6 the server leaves Storage out', PICK, "ammoHeld(inv, read('bank'), read('hunt'))", "ammoHeld(inv, null, read('hunt'))"],
  ['KR-6 the page leaves Storage out', W + 'widgets/upgrade-line.js', "accountSection(cs, 'bank'), cs", 'null, cs'],
  ['KR-6 the page packs for the swings alone', W + 'widgets/upgrade-line.js', "startShots(cs.read('hunt_settings'))", 'startShots(null)'],
  ['KR-6 an open hunt\'s ammo is left out', PICK, 'isObj(hunt) && hunt.ended !== true', 'false'],
  ['KR-2 another kind of weapon reads as an Upgrade', W + 'item-verdicts.js', "row.offRole || row.otherArm) ? 'tradeoff'", "row.offRole) ? 'tradeoff'"],
  ['KR-2 another kind of weapon lights its press', W + 'item-verdicts.js', ' && !row.otherArm', ''],
  ['KR-2 another role lights its press', W + 'item-verdicts.js', " && row.verdict !== 'build'", ''],
  ['KR-3 Item Details does not ask', W + 'windows/inventory/item-acts.js', '(off || move) && !sure', 'off && !sure'],
  ['KR-3 the question leaves the role out', W + 'windows/inventory/item-presses.js', 'if (ask.move) row(', 'if (false) row('],
  ['KR-3 the Hunt Report does not ask', W + 'windows/report-stage.js', 'asksFirst(st, move && {', 'asksFirst(st, null && {'],
];

process.exitCode = await runPureGuard({ guard: 'tests/keep-the-role.mjs', green: 'no Equip press changes a hero\'s kind of weapon or role by itself, and a pick that does asks first', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate') });
