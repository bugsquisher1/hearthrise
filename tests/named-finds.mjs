#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/named-finds.mjs — THE THREE NAMED FINDS BEFORE LEVEL 35 (2026-12-22): Wasp Sting and Farmhouse Crook on Wickstead, Quarry Chain in
// Bellstone Cut (docs/design/redesign/28-named-pieces.md section 11, 15-signature-candidates.md "Batch 7"). Each is hunted by a four on the
// real settle, with the hunt watched and with the browser closed, then worn.
//
//   node tests/named-finds.mjs            the rules
//   node tests/named-finds.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: economy-selftests | Named finds before Level 35 (Wasp Sting, Farmhouse Crook, Quarry Chain, hunted, landed on the right hero, worn, both paths)
// ci-run: node tests/named-finds.mjs
// ci-run: node tools/mutant-gate.mjs node tests/named-finds.mjs --mutate
//
// mutant-anchors: src/data/monsters.js src/data/items.js src/data/signatures.js src/core/hunt/damage.js src/core/member.js src/core/combat-sim.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src and the edge (tests/_pure-guard.mjs planted)
//
//   NF-1  A SOURCE AND A USE: each item drops from its monster, a monster killed on its open ground, and carries its rule
//   NF-2  WICKSTEAD, BOTH PATHS: a tank, a ranger, a mage and a healer with the two rows made common. Watched and closed hunts store the same
//         bags, the Wasp Sting lands on the mage alone and the Farmhouse Crook on the healer alone
//   NF-3  BELLSTONE CUT, BOTH PATHS: the Signature roll on fast hours finds Quarry Chain and nothing else, from the Pit Drowned
//   NF-4  WASP STING WORN: a mage's spells and ticks hit Vermin about 7% harder than with the same wand and no bane (tests/hunt-core/amount.mjs a-move-reads-the-bane: nothing else harder)
//   NF-5  FARMHOUSE CROOK WORN: about 20% of a healer's heals surge; with an Apprentice Staff none do
//   NF-6  QUARRY CHAIN WORN, BOTH PATHS: the tank is Guarded in the pack fights, only the tank, and watched and closed hunts agree
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard } from './_pure-guard.mjs';

const FOUR = ['tank', 'ranger', 'mage', 'healer'];
const SHORT = 20000, LONG = 600000;

async function pure(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const [{ loadPlay }, G, DR, SG, BN] = await Promise.all([imp('tests/hunt-core/fixtures/play-ground.mjs'), imp('src/data/hunt-grounds.js'),
    imp('src/core/drop-rate.js'), imp('src/data/signatures.js'), imp('src/core/bane.js')]);
  const P = await loadPlay(base), { ITEMS, MONSTERS } = P;
  const out = [];
  const seatOf = (key) => key.split(':')[1];
  const bags = (r) => JSON.stringify(r.heroes.map((k) => [k, Object.entries(r.heroItems[k] || {}).sort()]));
  const plan = (danger) => ({ risk: 'steady', danger });

  /* NF-1 */
  const FINDS = [['wasp_sting', 'barn_wasp'], ['farmhouse_crook', 'turncoat']];
  for (const [id, mon] of FINDS) {
    const row = ((MONSTERS[mon] || {}).drops || []).find((d) => d.id === id);
    if (!row || !(row.ch > 0)) out.push('NF-1 the ' + mon + ' never drops ' + id);
    if (!((DR.killShares(G.OPEN_GROUNDS.wickstead) || {})[mon] > 0)) out.push('NF-1 the ' + mon + ' is never killed on Wickstead');
  }
  const chain = SG.SIGNATURES.quarry_chain, drop = SG.SIGNATURE_DROPS.quarry_chain;
  if (!chain || !drop || drop.ground !== 'bellstone_cut' || !((DR.killShares(G.OPEN_GROUNDS.bellstone_cut) || {})[chain.home.id] > 0)) out.push('NF-1 Quarry Chain has no home killed in Bellstone Cut');
  if (!ITEMS.wasp_sting || !ITEMS.wasp_sting.bane || ITEMS.wasp_sting.bane.class !== 'vermin') out.push('NF-1 Wasp Sting is no Vermin bane');
  if (!ITEMS.farmhouse_crook || !(ITEMS.farmhouse_crook.jewelPerks && ITEMS.farmhouse_crook.jewelPerks.surge > 0)) out.push('NF-1 Farmhouse Crook never surges');

  /* NF-2: the two rows at 95 in 100, every other row its own; an hour, as a half hour finds the Crook about three times and one seed in twenty never */
  {
    const fast = { ...MONSTERS };
    for (const [id, mon] of FINDS) fast[mon] = { ...MONSTERS[mon], drops: MONSTERS[mon].drops.map((d) => (d.id === id ? { ...d, ch: 0.95 } : d)) };
    const go = (windowMs) => P.run('wickstead', 13, FOUR, { spanMs: 3600000, windowMs, fullSet: true, personalLoot: true, monsters: fast, plan: plan(60) });
    const closed = go(LONG), viewed = go(SHORT);
    if (bags(closed) !== bags(viewed)) out.push('NF-2 the watched and the closed hunt stored other bags on Wickstead');
    for (const [id, seat] of [['wasp_sting', 'mage'], ['farmhouse_crook', 'healer']]) {
      const who = closed.heroes.filter((k) => (closed.heroItems[k] || {})[id] > 0).map(seatOf);
      if (who.join() !== seat) out.push('NF-2 ' + id + ' landed on ' + (who.join(', ') || 'nobody') + ', want the ' + seat + ' alone');
    }
    out.hunted = Object.entries(closed.items).filter(([id]) => FINDS.some(([f]) => f === id)).map(([id, n]) => n + ' ' + id).join(', ');
  }

  /* NF-3 */
  {
    const go = (windowMs) => { const sg = { found: [], hours: 0.05 };
      P.run('bellstone_cut', 29, FOUR, { spanMs: 900000, windowMs, fullSet: true, plan: plan(120), signatureDrops: sg });
      return sg.found.map((f) => [f.key, f.signature, f.mon, f.ground, f.base, f.kill, f.atMs]); };
    const closed = go(LONG), viewed = go(SHORT);
    if (!closed.length) out.push('NF-3 Bellstone Cut found no Quarry Chain on fast hours');
    if (JSON.stringify(closed) !== JSON.stringify(viewed)) out.push('NF-3 the watched and the closed hunt found other Quarry Chains');
    const odd = closed.find((f) => f[1] !== 'quarry_chain' || f[2] !== 'pit_drowned' || f[3] !== 'bellstone_cut' || f[4] !== 'iron_belt');
    if (odd) out.push('NF-3 Bellstone Cut found ' + JSON.stringify(odd));
  }

  /* NF-4: the mage's own spells and ticks (never a swing) on Vermin, over the same hunt with the bane and without it.
     A target's kind is read off the stored world of a window it lived in (short windows; a unit is [id, side, kind, ...]) */
  {
    const read = (weapon) => {
      const kinds = new Map(), sum = [0, 0];
      let mage = null;
      P.run('wickstead', 13, FOUR, { spanMs: 2400000, windowMs: 5000, holdLevel: true, plan: plan(60),
        equipment: (role, i, L) => ({ ...P.kitFor(L, role, true), ...(role === 'mage' ? { weapon } : {}) }),
        onWindow: (w) => {
          for (const p of w.members) if (seatOf(p.key) === 'mage' && p.hunt && p.hunt.unit_id) mage = p.hunt.unit_id;
          for (const u of JSON.parse(w.world).u) if (u[1] === 'mon') kinds.set(u[0], u[2]);
          for (const e of w.events || []) {
            if (e.type !== 'dmg' || e.u !== mage || e.ability === 'basic' || e.crit || BN.classOfMonster(MONSTERS[kinds.get(e.t)]) !== 'vermin') continue;
            sum[0] += e.amount; sum[1] += 1;
          }
        } });
      return { mean: sum[0] / sum[1], n: sum[1] };
    };
    /* the Apprentice Wand is the same wand with no bane */
    const twin = ['iL', 'tier', 'magicAtkB', 'magicStrB'].find((k) => ITEMS.apprentice_wand[k] !== ITEMS.wasp_sting[k]);
    if (twin) out.push('NF-4 CONTROL: the Apprentice Wand is no plain twin of the Wasp Sting (' + twin + ')');
    const worn = read('wasp_sting'), bare = read('apprentice_wand');
    const up = worn.mean / bare.mean;
    if (worn.n < 300) out.push('NF-4 CONTROL: ' + worn.n + ' spell hits on Vermin');
    if (!(up > 1.04 && up < 1.10)) out.push('NF-4 a mage\'s spells hit Vermin x' + up.toFixed(3) + ' with the Wasp Sting\'s bane, want about 1.07');
    out.bane = 'spells on Vermin x' + up.toFixed(3) + ' (' + worn.n + ' hits)';
  }

  /* NF-5 */
  {
    const read = (weapon) => { let heals = 0, surged = 0, healer = null;
      P.run('wickstead', 13, FOUR, { spanMs: 3600000, windowMs: LONG, holdLevel: true, plan: plan(60),
        equipment: (role, i, L) => ({ ...P.kitFor(L, role, true), ...(role === 'healer' ? { weapon } : {}) }),
        onWindow: (w) => { for (const p of w.members) if (seatOf(p.key) === 'healer' && p.hunt && p.hunt.unit_id) healer = p.hunt.unit_id;
          for (const e of w.events || []) if (e.type === 'heal' && e.u === healer && e.ability) { heals++; if (e.crit === true) surged++; } } });
      return { heals, surged }; };
    const crook = read('farmhouse_crook'), plain = read('apprentice_staff');
    const share = crook.surged / Math.max(1, crook.heals);
    if (crook.heals < 100) out.push('NF-5 CONTROL: ' + crook.heals + ' heals cast');
    if (!(share > 0.15 && share < 0.25)) out.push('NF-5 ' + (100 * share).toFixed(1) + '% of heals surged with the Farmhouse Crook, want about 20%');
    if (plain.surged) out.push('NF-5 ' + plain.surged + ' heals surged with an Apprentice Staff');
    out.crook = crook.surged + ' of ' + crook.heals + ' heals surged';
  }

  /* NF-6 */
  {
    const go = (windowMs, worn) => { const on = {}, ids = {};
      const r = P.run('bellstone_cut', 29, FOUR, { spanMs: 900000, windowMs, fullSet: true, plan: plan(120), signature: (role) => (worn && role === 'tank' ? 'quarry_chain' : null),
        onWindow: (w) => { for (const p of w.members) if (p.hunt && p.hunt.unit_id) ids[p.hunt.unit_id] = seatOf(p.key);
          for (const e of w.events || []) if (e.type === 'status_on' && e.status === 'guarded') { const k = ids[e.t] || ids[e.u] || 'a monster'; on[k] = (on[k] || 0) + 1; } } });
      return { on, all: JSON.stringify([r.totals, r.heroXp, r.world]) }; };
    const closed = go(LONG, true), viewed = go(SHORT, true), none = go(LONG, false);
    if (none.on.tank) out.push('NF-6 CONTROL: the tank was Guarded with no Quarry Chain');
    if (!(closed.on.tank > 10) || Object.keys(closed.on).join() !== 'tank') out.push('NF-6 Quarry Chain Guarded ' + (JSON.stringify(closed.on)) + ' in 15 minutes, want the tank alone, often');
    if (closed.all !== viewed.all || JSON.stringify(closed.on) !== JSON.stringify(viewed.on)) out.push('NF-6 the watched and the closed hunt played Quarry Chain apart');
    out.chain = 'the tank Guarded ' + closed.on.tank + ' times in 15 minutes';
  }
  if (!out.length) console.log('  NF-2 ' + out.hunted + '; NF-4 ' + out.bane + '; NF-5 ' + out.crook + '; NF-6 ' + out.chain);
  return out;
}

const MUTANTS = [
  ['the Barn Wasp loses the Sting', 'src/data/monsters.js', "{ id: 'wasp_sting', everyHours", "{ id: 'practice_wand', everyHours"],
  ['the Crook is a mage\'s staff', 'src/data/items.js', "farmhouse_crook:{n:'Farmhouse Crook',icon:'🔮',v:80,type:'weapon',slot:'weapon',weaponType:'magic',discipline:'restoration'", "farmhouse_crook:{n:'Farmhouse Crook',icon:'🔮',v:80,type:'weapon',slot:'weapon',weaponType:'magic',discipline:'destruction'"],
  ['the Chain drops on another ground', 'src/data/signatures.js', "quarry_chain: drop('bellstone_cut', 'iron_belt'),", "quarry_chain: drop('hasks_ford', 'iron_belt'),"],
  ['a move never reads the bane', 'src/core/hunt/damage.js', '(ability && ability.banePm) || moveBanePm(inst, source, target)', 'ability && ability.banePm'],
  ['the snapshot drops the bane', 'src/core/worn-effects.js', 'g.eq && g.eq.bane ? Object.freeze', 'false ? Object.freeze'],
  ['the unit never carries the bane', 'src/core/worn-effects.js', 'for (const r of ON_UNIT) u[r.name]', "for (const r of ON_UNIT) if (r.name !== 'bane') u[r.name]"],
  ['the Crook never surges', 'src/data/items.js', 'jewelPerks:{surge:200}},', 'jewelPerks:{surge:1}},'],
  ['a hit taken carries no count', 'src/core/hunt/damage.js', ', n: attackersOf(inst, target) });', ' });'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/named-finds.mjs', pure, mutants: MUTANTS,
  copy: ['supabase/functions/hr-accrue', 'tests/hunt-core/fixtures'],
  green: 'the three named finds are hunted by a four, land on the hero they are for, and do what they say, watched and closed' });
