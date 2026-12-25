#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/drop-formula.mjs — DROPS IN HUNTED HOURS, THE RARITY LADDER AND THE DARK TRAIT ROLLER (systems, lane/drop-formula, 2026-11-22).
// src/data/drop-hours.js, src/core/drop-rate.js, src/core/trait-roll.js, tools/gen-drop-hours.mjs; 04 sections 10-11, 21 section 4,
// 24 G8 / G10, 12-targets 3.3 and 8.1.
//
//   DF-1  THE FORMULA ON THE DATA: every scale ground's owned row (a monster row of its pack, or of src/data/monsters.js for a ground with no
//         pack, under certainty) carries `everyHours` and the
//         `ch` those hours derive (rowChance: 1 / (hours x refKillsHead x the monster's share of the kills at refStep), 3 significant
//         digits), so hours x kills a hero-hour x ch is 1 within rounding; a Catacomb wing's rows the same over its own kill rate
//   DF-2  A KILL-RATE CHANGE KEEPS THE HOURS: the same hours over twice the kills derive half the chance (a re-measured ground keeps its drops)
//   DF-3  THE LADDER: Rare, Very Rare and Signature each inside its band, rarer up the ladder from Rare; Plain is the Scarce band; depth
//         multiplies the Rare odds x1 at depth 1 to x3 at depth 20, 1 at the reference's own depth; the edge's depthOf is the browser's
//   DF-4  THE ROLLER (seeded, many kills): every piece's slot is a rollable cell of its ground (dropped and homed) and its first Trait from
//         that cell; a Very Rare's second Trait shares its slot, never its key, never a banned pair, its home a ground a player can enter, and no first
//         Trait is left without a partner (the hit would be lost); its base is the kind of a seat that can use both (fitTraitOf); no rank over the ground's maxRank,
//         only rank 1 under depth 8, and at depth 20 of a rank-3 ground the top rank about topRankPm, more with luck, never past
//         topRankMaxPm; personal loot: a hero of four finds as often an hour as a hero alone; the flame's luck multiplies the odds; pity
//         keeps the long-run rate (the mean kills to a hit 1 / p) and the tail short (p90 under 2x the mean, against ~2.3 without);
//         (designer, lane/designer-pity, 12-targets 8.6) the ONE pity counts the finds owed, so a hero who banks misses in a party of four at
//         depth 1 and spends them alone at depth 20 finds what the halves state (a pity of whole missed rolls ran it at about 1.5x); a found
//         piece's base is the kind its finder wears in that slot (armor class, weapon type and a caster's discipline, off-hand)
//   DF-5  THE SETTLE, VIEWED OR CLOSED: a scale hunt handed a roll finds the same pieces for the same heroes in one window, 10 s windows
//         and odd cuts (world and pity through JSON at every cut); and every other output (events, items, gold, world) is the hunt's
//         without the roll, digit for digit: the roller draws on its own streams only
//   DF-6  LIVE, RARES AND VERY RARES ON EVERY GROUND (lane/traits-live, 2026-12-05; 12-targets 8.14, owner 2026-12-22: purples drop any time,
//         "same as blue"): GEAR_STEPS.traitsLive is true (1136-arm-traits.sql lights the server's switches) and DROP_HOURS.rolls is the two of
//         them, the rarest first; no src or server file but the roller and its two engine readers names `traitDrops`, and the edge hands one
//         only on the server's switch, with none of the Lab's dials; the server's own roll on every open ground, the new player's first ones
//         among them, finds both, a Very Rare with two Traits, and moves its pity; a rarity the list leaves out draws nothing and moves none
//   DF-7  NO RARE ON A BODY UNDER ITS GROUND'S TIER (12-targets 8.6.1): every Trait base a scale ground offers is its tier's piece or a later
//         tier's (the wings' Hearth Chest hats and boots were key-tier bodies stamped 160); and NO NAMED PIECE IS A BASE (8.9 item 8): every
//         base is a rung of the plain ladder (src/data/base-drops.js PLAIN_PIECES), which holds no twin, no ground's own piece, no cape,
//         jewel or grate, while the Sewer, the Thicket and the Glade still drop the four one-offs the ruling named. A cape's or a jewel's base
//         is its ladder's best rung at or under the ground's item Level (src/data/slot-ladders.js TRAIT_LADDER), never more than a tier under
//         it; and whatever an open ground's Rare lands on can be worn by a hero who has just reached the ground
//   DF-8  CAPES AND JEWELRY DROP LIKE EVERY OTHER RARE (owner, 2026-12-23: "they drop from monsters like other blues"): every Trait of an open
//         ground can be found there; each of the four slots is found on an open ground, on its ladder's rung, with its home's Trait, as often
//         as any other slot; the same kills find a Rare with those slots in the roll as without, so the number of Rares does not move; and
//         Very Rares follow the same slots wherever a pair is allowed
//
//   node tests/drop-formula.mjs           the guard and every planted mutant (each caught by its case)
//
// ci-step: economy-selftests | Drops in hunted hours, the rarity ladder and pity, the dark Trait roller (its planted mutants run inline)
// ci-run: node tests/drop-formula.mjs
//
// mutant-anchors: src/core/trait-roll.js, src/core/drop-rate.js, src/core/hunt-rewards.js, src/core/action-rules.js, src/data/grounds/muster_barrows/pack.js, src/app/game-modules.js, supabase/functions/hr-accrue/hunt-settle.js, supabase/functions/hr-accrue/tick.js, src/data/catacomb-wings.js, src/data/items.js, src/data/base-drops.js
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadCore, plant, makeReport, member, groundRow, gridOf, T0 } from './hunt-core/fixtures/h1.js';
import { caughtBy, missWhy } from './_mutant-verdict.mjs';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';

const V = sourceQuery(ROOT);
/* a cape or a jewel has one kind for every hero: the ground's own rung is its only base (src/data/slot-ladders.js TRAIT_LADDER) */
const oneKind = (M, slot) => Object.hasOwn(M.SLOT.TRAIT_LADDER, slot);
async function load(root) {
  const M = await loadCore(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.DH = await imp('src/data/drop-hours.js');
  M.DR = await imp('src/core/drop-rate.js');
  M.B = await imp('src/core/bands.js');
  M.TR = await imp('src/core/trait-roll.js');
  M.GS = await imp('src/data/gear-steps.js');
  M.D = await imp('src/data/danger.js');
  M.PACKS = (await imp('src/data/grounds/index.js')).GROUND_PACKS;
  M.LB = await imp('src/data/loot-bands.js');
  M.BD = await imp('src/data/base-drops.js');
  M.SLOT = await imp('src/data/slot-ladders.js');
  M.HUNTS = await imp('src/data/hunts.js');
  M.SESSION_DEPTH = existsSync(join(root, 'src/session/danger-sections.js')) ? (await imp('src/session/danger-sections.js')).depthOf : null;
  /* the edge's gate (only where the planted tree carries the edge: DF-6's edge mutants plant it) */
  M.HS = existsSync(join(root, 'supabase/functions/hr-accrue/hunt-settle.js')) ? await imp('supabase/functions/hr-accrue/hunt-settle.js') : null;
  return M;
}

const near = (a, b, tol) => Math.abs(a - b) <= tol * Math.max(Math.abs(a), Math.abs(b));

/* ── DF-4's sampler: one hero's kills on a ground at a step, through the real roller ── */
function sampler(M, groundId, step, o = {}) {
  const ground = M.grounds.HUNT_GROUNDS[groundId];
  const tr = { luckPm: { h: o.luckPm || 0 }, pity: {}, found: [], ...(o.hours ? { hours: o.hours } : {}), ...(o.pityOn ? { pityOn: o.pityOn } : {}), ...(o.rolls ? { rolls: o.rolls } : {}) };
  const rng = M.rng.createRng(M.rng.hashSeed('df4', groundId, step, o.seed || 1));
  const sw = M.TR.traitSwing(tr, ground, step, () => rng);
  return { tr, sw, rng, kill: (n = 1) => M.TR.rollKillFor(sw, 'h', 1, n, rng, undefined, undefined, o.worn, o.company) };
}
/* kills to each first hit, `samples` times (pity reset at each hit, as the roller does) */
function killsToHit(M, groundId, step, o) {
  const s = sampler(M, groundId, step, o);
  const out = [];
  let k = 0;
  while (out.length < o.samples) { k += 1; if (s.kill(o.n || 1)) { out.push(k); k = 0; } }
  return out;
}

const CASES = {
  'DF-1'(M) {
    let rows = 0;
    /* (lane/scale-early-grounds) a scale ground with no pack owns the src/data/monsters.js rows no pack defines (the Mill Cellar's, the
       Thicket's), read as a pack-shaped view, as tools/gen-drop-hours.mjs owns them */
    const packed = new Set(M.PACKS.map((p) => p.id)), inPack = new Set(M.PACKS.flatMap((p) => Object.keys(p.monsters || {})));
    const bases = Object.keys(M.D.DANGER_GROUNDS).filter((g) => !packed.has(g) && M.grounds.HUNT_GROUNDS[g])
      .map((g) => ({ id: g, monsters: Object.fromEntries([...M.grounds.monstersOn(M.grounds.HUNT_GROUNDS[g])].filter((m) => M.MONSTERS[m] && !inPack.has(m)).map((m) => [m, M.MONSTERS[m]])) }));
    for (const p of [...M.PACKS, ...bases]) {
      if (!Object.prototype.hasOwnProperty.call(M.D.DANGER_GROUNDS, p.id)) continue;
      const g = M.grounds.HUNT_GROUNDS[p.id];
      const kph = M.DR.killsHeadHour(g), shares = M.DR.killShares(g);
      for (const [mid, mon] of Object.entries(p.monsters || {})) {
        for (const r of mon.drops || []) {
          if (r.ch >= 1) continue;
          rows += 1;
          if (!(Number(r.everyHours) > 0)) return p.id + ' ' + mid + ' ' + r.id + ': a typed chance ' + r.ch + ' on a scale ground';
          const want = M.DR.rowChance(r, mid, g);
          if (want !== r.ch) return p.id + ' ' + mid + ' ' + r.id + ': ch ' + r.ch + ' is not what ' + r.everyHours + ' h derive (' + want + ')';
          if (!near(r.everyHours * kph * shares[mid] * r.ch, 1, 0.006)) return p.id + ' ' + r.id + ': hours x kills x ch = ' + (r.everyHours * kph * shares[mid] * r.ch);
        }
      }
    }
    if (rows < 40) return 'CONTROL: only ' + rows + ' scale rows read';
    for (const w of ['catacomb_bone_wing', 'catacomb_flooded_wing']) {
      const g = M.grounds.HUNT_GROUNDS[w];
      if (!g || !g.drops.length) return 'CONTROL: no wing rows on ' + w;
      for (const r of g.drops) if (M.DR.rowChance(r, null, g) !== r.ch) return w + ' ' + r.id + ': ch ' + r.ch + ' is not its ' + r.everyHours + ' h';
    }
    return null;
  },
  'DF-2'(M) {
    const ch = M.DH.chanceOf(12, 120), ch2 = M.DH.chanceOf(12, 240);
    if (!near(ch * 12 * 120, 1, 1e-12)) return 'chanceOf(12, 120) x 12 x 120 = ' + ch * 12 * 120;
    if (!near(ch2, ch / 2, 1e-12)) return 'twice the kills did not halve the chance: ' + ch + ' -> ' + ch2;
    if (M.DH.chanceOf(0.001, 10) !== 1) return 'a chance over 1 was not held to a certainty';
    if (M.DH.roundChance(0.0123456) !== 0.0123) return 'roundChance does not hold 3 digits';
    return null;
  },
  'DF-3'(M) {
    const R = M.DH.DROP_HOURS.rarity;
    for (const k of ['rare', 'very_rare', 'signature']) if (!(R[k].everyHours >= R[k].band[0] && R[k].everyHours <= R[k].band[1])) return k + ' ' + R[k].everyHours + ' h outside its band';
    if (!(R.rare.everyHours < R.very_rare.everyHours)) return 'a Very Rare is not rarer than a Rare';
    /* (12-targets 8.14) a Very Rare is worth more than a Rare and never over half the hours it takes to find, so no plan farms them for the store */
    if (!(R.very_rare.valueHours > R.rare.valueHours && R.very_rare.valueHours <= R.very_rare.everyHours / 2)) return 'a Very Rare is worth ' + R.very_rare.valueHours + ' hours, not over a Rare\'s ' + R.rare.valueHours + ' and at most half its own ' + R.very_rare.everyHours;
    if (JSON.stringify(R.plain.band) !== JSON.stringify(M.LB.BAND_TARGETS.scarce.hours)) return 'Plain is not the Scarce band';
    for (const [gid, row] of Object.entries(M.D.DANGER_GROUNDS)) {
      /* (lane/hunt-drops) the hours are DEPTH 1's, and depth 20 is twice as often, rising straight between */
      const d1 = M.DR.depthRarePm(gid, row.floorStep), dTop = M.DR.depthRarePm(gid, row.topStep);
      if (M.DR.depthOf(gid, row.floorStep) !== 1 || M.DR.depthOf(gid, row.topStep) !== M.D.DEPTHS) return gid + ': the band does not read depth 1 to ' + M.D.DEPTHS;
      if (d1 !== 1000) return gid + ': depth 1 reads ' + d1 + ' permille, not 1000: a shallow hunt misses the stated hours';
      if (!near(dTop, 2000, 1e-9)) return gid + ': depth 20 reads ' + dTop + ' permille, not 2000';
      for (let s = row.floorStep; s < row.topStep; s++) if (M.DR.depthRarePm(gid, s + 1) < M.DR.depthRarePm(gid, s)) return gid + ': a step deeper than ' + s + ' finds fewer Rares';
      if (M.SESSION_DEPTH) for (let s = row.floorStep - 5; s <= row.topStep + 5; s++) {
        const b = M.SESSION_DEPTH(gid, s);
        if (b && Math.min(b.depth, M.D.DEPTHS) !== M.DR.depthOf(gid, s)) return gid + ' step ' + s + ': the edge reads depth ' + M.DR.depthOf(gid, s) + ', the browser ' + b.depth;
      }
    }
    return null;
  },
  'DF-4'(M) {
    const T = M.GS.TRAITS, G = M.GS.GEAR_STEPS;
    /* the pair rule on every source and slot, scale or not (the scale grounds hold no two Traits of one key in a slot today) */
    for (const src of new Set(Object.values(T).map((t) => t.source))) for (const s of Object.keys(G.traitSlots)) {
      for (const [a, b] of M.TR.veryRarePairs(T, G.veryRareBanned, src, s)) if (a === b || T[a].key === T[b].key || T[a].slot !== s || T[b].slot !== s || (T[a].source !== src && T[b].source !== src)) return 'veryRarePairs(' + src + ', ' + s + ') allows ' + a + '+' + b;
    }
    /* NO VERY RARE IS LOST (12-targets 8.14): the roller draws the first Trait from the cell and then its partner, so a first Trait whose every
       partner is banned would spend the hit on nothing. A slot where no other open Trait has another key (the capes, whose two share one; the
       necklace and the earrings, whose one is alone) has no Very Rare yet and is never drawn for one (DF-8). And every allowed pair has a
       seat that uses both: the base is that seat's kind */
    /* (a row that says its own seats, traits.js `users`: every row with `users` names its best seat in it, tests/gear-steps.mjs GS-4) */
    const users = (t) => (t.users ? t.users : t.raises === 'heal' ? ['healer'] : t.move === 'ranged' ? ['ranger'] : t.move === 'spell' ? ['mage', 'healer']
      : t.when && t.when.metric === 'target_resists' ? ['mage', 'healer', 'ranger', 'skirmisher'] : t.when && t.when.metric === 'last_move' ? ['tank'] : ['tank', 'melee_dps', 'ranger', 'mage', 'healer']);
    /* (counted over 960 test hunts, 2026-12-23) Ram's Head was sized for the melee hero, whose blows next to nothing resists (0 of 866 at home, weapon types counted) */
    for (const [id, t] of Object.entries(T)) if (!users(t).includes(t.best.seat)) return id + ' is made for the ' + t.best.seat + ', who can never use it';
    for (const gid of Object.keys(M.D.DANGER_GROUNDS)) {
      if (!M.grounds.HUNT_GROUNDS[gid]) continue;
      for (const [s, ids] of Object.entries(M.TR.rollableCells(M.grounds.HUNT_GROUNDS[gid]))) {
        const pairs = M.TR.veryRarePairs(T, G.veryRareBanned, gid, s);
        const alone = (id) => !Object.keys(T).some((b) => T[b].slot === s && T[b].key !== T[id].key && M.grounds.OPEN_GROUNDS[T[b].source]);
        for (const id of ids) if (!pairs.some((p) => p.includes(id)) && !(alone(id) && !pairs.length)) return gid + ' ' + s + ': ' + id + ' has no partner, so a Very Rare that draws it is lost';
        if (M.grounds.OPEN_GROUNDS[gid]) for (const id of pairs.flat()) if (!M.grounds.OPEN_GROUNDS[T[id].source]) return gid + ' ' + s + ': ' + id + ' can come with a Very Rare, and its ground ' + T[id].source + ' is closed, so nothing can break it down (S-225 C-1)';
        for (const p of pairs) for (const order of [p, [p[1], p[0]]]) {
          const seat = T[M.TR.fitTraitOf(order)].best.seat;
          if (!order.every((id) => users(T[id]).includes(seat))) return gid + ' ' + s + ': ' + order.join('+') + ' lands on a ' + seat + '\'s piece, who cannot use both';
        }
      }
    }
    /* (lane/t1-traits-drop) the base rule on a planted ground (every shipped cell already drops one item Level): the ground's base item
       Level only, and every piece of the slot when none sits at it; a cape's and a jewel's are their ladders' (none under the first rung) */
    {
      const planted = { id: 'planted', route: [], pockets: {}, drops: [{ id: 'mithril_sword' }, { id: 'rune_sword' }, { id: 'mithril_belt' }] };
      const at60 = M.DR.traitBasesOf(planted, G.traitSlots, 60), at7 = M.DR.traitBasesOf(planted, G.traitSlots, 7);
      if (JSON.stringify(at60) !== JSON.stringify({ belt: ['mithril_belt'], cape: ['warband_bulwark'], earrings: ['wraithglass_drops'], necklace: ['warlords_torc'], ring: ['seam_jasper_band'], weapon: ['mithril_sword'] })) return 'traitBasesOf at the base Level: ' + JSON.stringify(at60);
      if (JSON.stringify(at7.weapon) !== JSON.stringify(['mithril_sword', 'rune_sword'])) return 'traitBasesOf with no piece at the Level: ' + JSON.stringify(at7);
      /* a Trait at home in a slot its ground never drops makes no cell (every open ground's Traits have a base since capes and jewelry drop) */
      const cells = M.DR.rollableCells(planted, G.traitSlots, { held: { source: 'planted', slot: 'weapon' }, baseless: { source: 'planted', slot: 'helmet' } });
      if (JSON.stringify(cells) !== JSON.stringify({ weapon: ['held'] })) return 'a ground that drops no helmet rolls ' + JSON.stringify(cells);
    }
    /* shape, on fast hours (the Lab's dial) so thousands of pieces land, Very Rares among them, so the pair rule is played */
    const seenBase = new Set();
    let veryRares = 0;
    for (const gid of Object.keys(M.D.DANGER_GROUNDS)) {
      const g = M.grounds.HUNT_GROUNDS[gid];
      if (!g) continue;
      const row = M.D.DANGER_GROUNDS[gid];
      const cells = M.TR.rollableCells(g);
      for (const [s, ids] of Object.entries(cells)) if (ids.length > (Object.keys(cells).length === 1 ? G.traitRoll.soloCellMax : G.traitRoll.cellMax)) return gid + ' ' + s + ': ' + ids.length + ' Traits in a cell, over cellMax';
      for (const step of [row.floorStep, row.refStep, row.topStep]) {
        const sm = sampler(M, gid, step, { hours: { rare: 0.01, very_rare: 0.02 }, luckPm: step === row.topStep ? 0 : 400 });
        for (let i = 0; i < 4000; i++) sm.kill(1);
        const depth = M.DR.depthOf(gid, step);
        if (Object.keys(cells).length && sm.tr.found.length < 200) return 'CONTROL: ' + gid + ' found ' + sm.tr.found.length + ' pieces';
        let tops = 0, ranked = 0;
        for (const pc of sm.tr.found) {
          if (!M.DR.traitSlotsDropped(g, G.traitSlots).includes(pc.slot)) return gid + ': a piece in slot ' + pc.slot + ', a slot the ground never drops';
          if (!cells[pc.slot]) return gid + ': a piece in slot ' + pc.slot + ', not a rollable cell (' + Object.keys(cells).join(', ') + ')';
          if (!cells[pc.slot].includes(pc.traits[0].id)) return gid + ': its first Trait ' + pc.traits[0].id + ' is not of the (ground, slot) cell';
          if (pc.traits.length !== G.traitsByRarity[pc.rarity]) return gid + ': a ' + pc.rarity + ' with ' + pc.traits.length + ' Traits';
          if (pc.rarity === 'very_rare') {
            veryRares += 1;
            const [a, b] = pc.traits.map((t) => T[t.id]);
            if (b.slot !== pc.slot || a.key === b.key || G.veryRareBanned.includes([pc.traits[0].id, pc.traits[1].id].sort().join('+'))) return gid + ': a Very Rare pair ' + pc.traits.map((t) => t.id).join('+') + ' breaks the pair rule';
          }
          for (const t of pc.traits) {
            if (t.rank < 1 || t.rank > row.maxRank) return gid + ': rank ' + t.rank + ' on a ground whose top is ' + row.maxRank;
            if (depth < G.rankDepths[1] && t.rank !== 1) return gid + ' depth ' + depth + ': rank ' + t.rank + ' under depth ' + G.rankDepths[1];
            if (row.maxRank >= 3 && depth >= G.rankDepths[2]) { ranked += 1; if (t.rank === 3) tops += 1; }
          }
          if (pc.iL !== row.gearLevel) return gid + ': a piece at item Level ' + pc.iL + ', not the ground\'s ' + row.gearLevel;
          /* (lane/t1-traits-drop) the base is a piece the ground drops in that slot at its base item Level, and the step is the swing's */
          const bases = M.DR.traitBasesOf(g, G.traitSlots, row.gearLevel)[pc.slot] || [];
          if (!bases.includes(pc.base)) return gid + ': a ' + pc.slot + ' piece on base ' + pc.base + ', not one the ground drops there (' + bases.join(', ') + ')';
          if (M.ITEMS[pc.base].iL !== row.gearLevel && bases.some((b) => M.ITEMS[b].iL === row.gearLevel)) return gid + ': base ' + pc.base + ' is off the ground\'s item Level';
          if (pc.step !== step) return gid + ': a piece found at step ' + step + ' says ' + pc.step;
          seenBase.add(gid + ':' + pc.slot + ':' + pc.base);
        }
        if (ranked > 200) {
          const share = (1000 * tops) / ranked;
          if (step === row.topStep && !near(share, M.DH.DROP_HOURS.topRankPm, 0.12)) return gid + ': the top rank landed ' + share.toFixed(0) + ' permille, not about ' + M.DH.DROP_HOURS.topRankPm;
        }
      }
    }
    if (veryRares < 200) return 'CONTROL: only ' + veryRares + ' Very Rares on the fast hours, so the pair rule was barely played';
    /* every base of a weapon cell lands (the base is drawn, not the first in the list): the cell of File Breaker's live home (traits.js
       source: the Muster Barrows until the Saltings opens, then its movesTo; lane/v0312-grounds-design, the designer 2026-12-15) */
    const wg = T.file_breaker.source;
    const mw = M.DR.traitBasesOf(M.grounds.HUNT_GROUNDS[wg], G.traitSlots, M.D.DANGER_GROUNDS[wg].gearLevel).weapon || [];
    if (mw.length < 2 || mw.some((b) => !seenBase.has(wg + ':weapon:' + b))) return wg + '\'s weapon bases landed ' + mw.filter((b) => seenBase.has(wg + ':weapon:' + b)).length + ' of ' + mw.length;
    /* luck lifts the top rank, never past its cap */
    /* (lane loot-choices) on Carter's Rest, a rank-3 ground that still homes a Trait on a slot it drops (the wings' droppable ones moved early) */
    const wing = 'carters_rest', wrow = M.D.DANGER_GROUNDS[wing];
    const lucky = sampler(M, wing, wrow.topStep, { hours: { rare: 0.01, very_rare: 1e9 }, luckPm: 5000 });
    for (let i = 0; i < 3000; i++) lucky.kill(1);
    const lt = lucky.tr.found.flatMap((p) => p.traits), lshare = (1000 * lt.filter((t) => t.rank === 3).length) / lt.length;
    if (!(lt.length > 200) || !near(lshare, M.DH.DROP_HOURS.topRankMaxPm, 0.1)) return 'with a huge flame the top rank landed ' + lshare.toFixed(0) + ' permille, not its cap ' + M.DH.DROP_HOURS.topRankMaxPm;
    /* personal loot, luck and pity: kills to a hit, on hours that give p = 1 / 600 a kill alone, at depth 1 (x1) */
    const ref = M.D.DANGER_GROUNDS.muster_barrows.floorStep;
    const kph = M.DR.killsHeadHour(M.grounds.HUNT_GROUNDS.muster_barrows), hrs = { rare: 600 / kph, very_rare: 1e9 };
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
    const q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(p * a.length)];
    const alone = killsToHit(M, 'muster_barrows', ref, { hours: hrs, samples: 3000, pityOn: { rare: false } });
    const four = killsToHit(M, 'muster_barrows', ref, { hours: hrs, samples: 3000, n: 4, pityOn: { rare: false } });
    if (!near(mean(alone), 600, 0.06)) return 'CONTROL: a hero alone took ' + mean(alone).toFixed(0) + ' kills a hit, not 600';
    /* a hero of four is at 4x the kills an hour, so 4x the kills a hit is the same hours */
    if (!near(mean(four) / 4, mean(alone), 0.08)) return 'personal loot: a hero of four took ' + (mean(four) / 4).toFixed(0) + ' kill-hours a hit, alone ' + mean(alone).toFixed(0);
    const luck = killsToHit(M, 'muster_barrows', ref, { hours: hrs, samples: 3000, luckPm: 500, pityOn: { rare: false } });
    if (!near(mean(alone) / mean(luck), 1.5, 0.08)) return 'a +50% flame moved the odds x' + (mean(alone) / mean(luck)).toFixed(2);
    const pity = killsToHit(M, 'muster_barrows', ref, { hours: hrs, samples: 3000 });
    if (!near(mean(pity), 600, 0.06)) return 'pity moved the long-run rate: ' + mean(pity).toFixed(0) + ' kills a hit, not 600';
    if (!(q(pity, 0.9) / mean(pity) < 2)) return 'pity: p90 is ' + (q(pity, 0.9) / mean(pity)).toFixed(2) + 'x the mean (21 L2: under 2)';
    if (!(q(alone, 0.9) / mean(alone) > 2)) return 'CONTROL: without pity p90 is only ' + (q(alone, 0.9) / mean(alone)).toFixed(2) + 'x the mean';
    /* (designer, lane/designer-pity, 12-targets 8.6) THE ONE PITY COUNTS THE FINDS OWED: 584 kills in a party of four at depth 1, then 146
       alone at depth 20 (a hero-week's 10 h blocks at these odds: an eighth of a find, then three eighths), 4000 times, on one carried
       pity. Each block states its own finds (kills x p); the whole run finds their sum (a pity of whole missed rolls finds about 1.57x) */
    {
      const mrow = M.D.DANGER_GROUNDS.muster_barrows, mg = M.grounds.HUNT_GROUNDS.muster_barrows;
      let d1 = 0;
      while (M.DR.depthOf('muster_barrows', d1) !== 1) d1 += 1;
      const tr = { luckPm: { h: 0 }, pity: {}, found: [], hours: hrs };
      const rng = M.rng.createRng(M.rng.hashSeed('df4-bank', 1));
      const deep = M.TR.traitSwing(tr, mg, mrow.topStep, () => rng), shallow = M.TR.traitSwing(tr, mg, d1, () => rng);
      let stated = 0;
      for (let c = 0; c < 4000; c++) {
        for (let k = 0; k < 584; k++) M.TR.rollKillFor(shallow, 'h', 1, 4, rng);
        for (let k = 0; k < 146; k++) M.TR.rollKillFor(deep, 'h', 1, 1, rng);
        stated += ((584 / 4) * (shallow.rarePm / 1000)) / 600 + (146 * (deep.rarePm / 1000)) / 600;
      }
      const ratio = tr.found.length / stated;
      if (!(shallow.rarePm === 1000 && deep.rarePm === 2000)) return 'CONTROL: depth 1 and depth 20 read x' + (shallow.rarePm / 1000).toFixed(2) + ' and x' + (deep.rarePm / 1000).toFixed(2);
      if (!near(ratio, 1, 0.08)) return 'pity banked in a party at depth 1 and spent alone at depth 20 found ' + tr.found.length + ' against ' + stated.toFixed(0) + ' stated (x' + ratio.toFixed(2) + ')';
    }
    /* (designer, lane/designer-pity) THE BASE FITS THE FINDER: a caster in a wand and cloth on Muster finds only wands and cloth there (a
       hero who wears nothing in a slot finds any of its bases: the weapon-cell check above), and the kind reads a caster's discipline */
    {
      const worn = { weapon: 'maple_wand', body: 'warlock_body', belt: 'warlock_belt', gloves: 'warlock_gloves', shield: 'maple_spellbook' };
      const sm = sampler(M, 'muster_barrows', ref, { hours: { rare: 0.01, very_rare: 0.02 }, worn });
      for (let i = 0; i < 3000; i++) sm.kill(1);
      const want = (slot) => M.DR.kindOf(M.ITEMS[worn[slot]]);
      if (sm.tr.found.length < 200) return 'CONTROL: the caster found ' + sm.tr.found.length + ' pieces';
      for (const pc of sm.tr.found) if (!oneKind(M, pc.slot) && M.DR.kindOf(M.ITEMS[pc.base]) !== want(pc.slot)) return 'a caster in ' + worn[pc.slot] + ' found a ' + pc.slot + ' piece on ' + pc.base;
      if (M.DR.kindOf(M.ITEMS.maple_wand) === M.DR.kindOf(M.ITEMS.maple_staff)) return "a wand and a healer's staff read as one kind";
      if (M.DR.kindOf(M.ITEMS.mithril_platebody) === M.DR.kindOf(M.ITEMS.warlock_body)) return 'plate and cloth read as one kind';
    }
    /* (lane loot-choices 2026-12-12, baseFit 'seat') THE BASE FITS THE HERO WHO WANTS IT: the same caster hunting beside a tank finds a tank's
       Trait (Last File, a shield) on the tank's own kind, and every other Trait on its own kind, as above. On Bellstone Cut, Last File's
       home since it opened (v0.3.21), in the Cut's iron kits; the bare slot reads the Muster Barrows, where Long Rite's belt drops */
    {
      const kits = { bellstone_cut: { mage: { weapon: 'oak_wand', body: 'adept_body', shield: 'oak_spellbook' }, tank: { weapon: 'iron_sword', shield: 'ironbound_shield', body: 'iron_platebody' } },
        muster_barrows: { mage: { weapon: 'maple_wand', body: 'warlock_body', shield: 'maple_spellbook' }, tank: { weapon: 'mithril_sword', shield: 'mithril_faced_shield', body: 'mithril_platebody' } } };
      const hunted = (g) => { const { mage, tank } = kits[g], sm = sampler(M, g, M.B.refHeldOf(g), { hours: { rare: 0.01, very_rare: 0.02 }, worn: mage, company: [mage, tank] }); for (let i = 0; i < 3000; i++) sm.kill(1); return sm.tr.found; };
      const cut = kits.bellstone_cut;
      let tanks = 0;
      for (const pc of hunted('bellstone_cut')) {
        /* (a Very Rare is judged by the Trait it is fitted to: Covering Shot with Shoulder to Shoulder is the tank's, who can use both) */
        const seat = M.GS.TRAITS[M.TR.fitTraitOf(pc.traits.map((t) => t.id))].best.seat, w = seat === 'tank' ? cut.tank : cut.mage;
        if (seat === 'tank') tanks += 1;
        if (oneKind(M, pc.slot)) continue;
        if (M.DR.kindOf(M.ITEMS[pc.base]) !== M.DR.kindOf(M.ITEMS[w[pc.slot] || w.body])) return 'a ' + seat + ' Trait (' + pc.traits[0].id + ') found by a caster beside a tank came on ' + pc.base;
      }
      if (tanks < 50) return 'CONTROL: only ' + tanks + ' tank Traits found beside the tank';
      /* a bare armor slot reads the hero's other armor: neither wears a belt, yet each belt it finds (Muster's Long Rite) is the finder's cloth */
      const { mage, tank } = kits.muster_barrows, bare = hunted('muster_barrows').filter((pc) => pc.slot === 'belt');
      if (bare.length < 20) return 'CONTROL: only ' + bare.length + ' belts found in a bare belt slot';
      for (const pc of bare) { const seat = M.GS.TRAITS[pc.traits[0].id].best.seat, w = seat === 'tank' ? tank : mage; if (M.DR.kindOf(M.ITEMS[pc.base]) !== M.DR.kindOf(M.ITEMS[w.body])) return 'a bare ' + pc.slot + ' slot found ' + pc.base + ', off the ' + seat + '\'s armor'; }
      if (M.TR.seatOfWorn(tank) !== 'tank' || M.TR.seatOfWorn(mage) !== 'mage') return 'the worn sets read as seats ' + M.TR.seatOfWorn(tank) + ' and ' + M.TR.seatOfWorn(mage);
    }
    /* NOBODY IN THE TRAIT'S SEAT (played 2026-12-23: the starting four has no mage, and the Thicket's only helmet Trait is a spell's, so every
       find there came on a bronze helm nobody could use): it goes to a hero at the kill who can use every Trait on it, never the finder's plate */
    {
      const plate = { weapon: 'bronze_sword', body: 'bronze_platebody' }, cloth = { weapon: 'oak_staff', body: 'apprentice_body' }, hide = { weapon: 'shortbow', body: 'leather_body' };
      if ([plate, cloth, hide].map((w) => M.TR.seatOfWorn(w)).join() !== 'melee_dps,healer,ranger') return 'CONTROL: the three play ' + [plate, cloth, hide].map((w) => M.TR.seatOfWorn(w)).join();
      const sm = sampler(M, 'meadowbrook_thicket', M.D.DANGER_GROUNDS.meadowbrook_thicket.floorStep, { hours: { rare: 0.01, very_rare: 0.02 }, worn: plate, company: [plate, hide, cloth] });
      for (let i = 0; i < 6000; i++) sm.kill(1);
      const spells = { rare: 0, very_rare: 0 };
      for (const pc of sm.tr.found) if (pc.traits.some((t) => T[t.id].move === 'spell' || T[t.id].raises === 'heal')) {
        spells[pc.rarity] += 1;
        if (M.DR.kindOf(M.ITEMS[pc.base]) !== 'armor:cloth') return 'with no mage at the kill, ' + pc.traits.map((t) => t.id).join('+') + ' came on ' + pc.base;
      }
      if (spells.rare < 20 || spells.very_rare < 20) return 'CONTROL: only ' + JSON.stringify(spells) + ' casters\' pieces found with no mage';
      /* and Ram's Head at home, the same three heroes: never on the finder's hammer */
      const warrens = sampler(M, 'coppercap_warrens', M.D.DANGER_GROUNDS.coppercap_warrens.floorStep, { hours: { rare: 0.01, very_rare: 0.02 }, worn: plate, company: [plate, hide, cloth] });
      for (let i = 0; i < 6000; i++) warrens.kill(1);
      const rams = warrens.tr.found.filter((pc) => pc.traits.some((t) => t.id === 'rams_head'));
      if (rams.length < 20) return 'CONTROL: only ' + rams.length + ' Ram\'s Heads found in the Warrens';
      const melee = rams.find((pc) => !['ranged', 'magic'].includes(M.ITEMS[pc.base].weaponType));
      if (melee) return 'with no mage at the kill, Ram\'s Head came on ' + melee.base + ', whose blows nothing resists';
    }
    return null;
  },
  'DF-5'(M) {
    const ground = groundRow({ id: 'muster_barrows', drops: ['rune_sword', 'runebound_shield', 'rune_platebody', 'rune_belt'].map((id) => ({ id, ch: 0, band: 'scarce' })) });
    const grid = gridOf(M);
    const SPAN = 12 * 60000;
    /* A HEARTHFIND ON EVERY KILL'S STREAM AFTER THE ROLL (lane/refhero-recut, 2026-11-27): the kill's own stream draws last for the Hearthfind
       (hunt-rewards.js payKill), so a roll that drew on it would move every find after it. With no Hearthfind row on the ground's monsters
       nothing drew after the roll, and a roll on the kill's stream (the mutant) played the identical hunt once the clock's REF_HERO moved
       Muster's kills. Each find is an item the run reads. */
    const HF = Object.fromEntries(Object.keys(M.MONSTERS).map((id) => ['monster:' + id, { item: 'df5_find', kind: 'monster', id, oneIn: 2 }]));
    const run = (cuts, roll, forget) => {
      const items = { a: {}, b: {} };
      const fx = (k) => ({ addItem: (id, q) => { items[k][id] = (items[k][id] || 0) + q; },
        onHearthfind: (f) => { items[k]['find:' + f.id] = (items[k]['find:' + f.id] || 0) + 1; } });
      const ms = ['a', 'b'].map((k, i) => member(M, k, { seat: i, maxHp: 4000, hp: 4000, maxHit: 400, fx: fx(k) }));
      for (const m of ms) m.hero = { ...m.hero, risk: 'steady', danger: M.D.DANGER_GROUNDS.muster_barrows.refStep };
      /* seed 4 since 2026-12-24: Muster's two new cells (a necklace always rolls) left seed 3's forgotten round with no repeat to show */
      const ctx = { tickMs: 2000, seed: (d, i) => M.rng.hashSeed('df5', 4, d, i), monsters: M.MONSTERS, ground, grid, hearthfind: HF };
      const edges = [T0, ...cuts, T0 + SPAN];
      let w = null, next = T0, tr = roll ? { luckPm: { a: 0, b: 300 }, pity: {}, found: [], hours: { rare: 0.01, very_rare: 0.04 }, seen: { a: { n: 0, last: [] }, b: { n: 0, last: [] } } } : null;
      const events = [];
      for (let i = 1; i < edges.length; i++) {
        w = w ? M.worldstate.decode(JSON.parse(JSON.stringify(M.worldstate.encode(w)))) : null;
        /* the server's carry: pity read back from the window and written into the next (forget: a server that drops it) */
        if (tr) tr = { ...tr, pity: forget ? {} : JSON.parse(JSON.stringify(tr.pity)), seen: JSON.parse(JSON.stringify(tr.seen)) };
        const r = M.cs.simulateHuntInstance({ world: w, nextSwingAtMs: next, members: ms }, { ...ctx, toMs: edges[i], ...(tr ? { traitDrops: tr } : {}) });
        w = r.world; next = r.nextSwingAtMs; events.push(...r.events);
        if (!w) break;
      }
      return { found: tr ? tr.found : [], rest: JSON.stringify({ events, items, gold: ms.map((m) => m.state.gold), world: w ? M.worldstate.encode(w) : null }) };
    };
    const one = run([], true);
    const tens = run(Array.from({ length: SPAN / 10000 - 1 }, (_, i) => T0 + (i + 1) * 10000), true);
    const odd = run([T0 + 7300, T0 + 61000, T0 + 200100, T0 + 333000, T0 + 500000], true);
    const none = run([], false);
    const forgot = run(Array.from({ length: SPAN / 10000 - 1 }, (_, i) => T0 + (i + 1) * 10000), true, true);
    if (one.found.length < 3) return 'CONTROL: ' + one.found.length + ' pieces found in twelve minutes on fast hours';
    if (new Set(one.found.map((p) => p.key)).size < 2) return 'CONTROL: only one hero found anything';
    if (!one.rest.includes('"find:')) return 'CONTROL: no Hearthfind landed, so nothing drew on the kill\'s stream after the roll';
    const f = JSON.stringify(one.found);
    /* the ground's round (trait-roll.js unseenOf) is the server's carry too: no hero's Rare is in the slot of its last one, a swing or a window later */
    const rares = ['a', 'b'].map((k) => one.found.filter((p) => p.key === k && p.rarity === 'rare').map((p) => p.slot));
    if (Math.max(...rares.map((r) => r.length)) < 4) return 'CONTROL: ' + JSON.stringify(rares) + ' Rares, too few to repeat';
    if (rares.some((r) => r.some((x, i) => i > 0 && x === r[i - 1]))) return 'a Rare came in the slot of the hero\'s last one: ' + JSON.stringify(rares);
    if (JSON.stringify(tens.found) !== f) return 'the pieces moved with 10 s windows';
    if (JSON.stringify(odd.found) !== f) return 'the pieces moved with odd cuts';
    if (JSON.stringify(forgot.found) === f) return 'pity dropped at every window found the same pieces: the carry is never read';
    if (none.rest !== one.rest) return 'the roll moved the hunt itself (a draw off the roller\'s own streams, or a write it should not make)';
    if (one.found.some((p) => p.ground !== 'muster_barrows' || !Number.isFinite(p.atMs) || !Number.isInteger(p.unit))) return 'a piece without its ground, kill time or hero';
    /* (lane/t1-traits-drop) the kill that made it: the dead monster's unit, never the hero's, and no hero lands one kill twice */
    if (one.found.some((p) => !Number.isInteger(p.kill) || p.kill === p.unit || typeof p.base !== 'string' || !Number.isInteger(p.step))) return 'a piece without its kill, base or step';
    if (new Set(one.found.map((p) => p.key + ':' + p.atMs + ':' + p.kill)).size !== one.found.length) return 'one kill made two pieces for one hero';
    return null;
  },
  /* DF-7 NO RARE ON A BODY UNDER ITS GROUND'S TIER (the designer, 12-targets 8.6.1, built by lane/refhero-recut): every base a scale ground
     offers a Trait piece (drop-rate.js traitBasesOf, the server's hr_piece_bases) carries the numbers of the ground's tier or a later one.
     The Catacomb wings stamped the 24 Hearth Chest helmets and boots at item Level 160 on their key tiers' bodies (defense 2 to 50), so a wing
     Rare could land on a bronze-tier hat; each wing drops its tier's base alone now (catacomb-wings.js, base-drops.js). */
  'DF-7'(M) {
    let read = 0;
    const plain = new Set(M.BD.PLAIN_PIECES);
    for (const [gid, row] of Object.entries(M.D.DANGER_GROUNDS)) {
      const g = M.grounds.HUNT_GROUNDS[gid];
      if (!g) continue;
      const tier = row.gearLevel / M.GS.GEAR_STEPS.tierSteps + 1;
      const cells = M.HUNTS.OPEN_HUNTS.some((h) => h.id === gid) ? M.TR.rollableCells(g) : {};
      for (const [slot, ids] of Object.entries(M.DR.traitBasesOf(g, M.GS.GEAR_STEPS.traitSlots, row.gearLevel, M.MONSTERS, M.ITEMS))) {
        for (const id of ids) {
          read += 1;
          const it = M.ITEMS[id];
          if (cells[slot] && it && !(it.reqLv <= row.entryLevel)) return gid + ' offers ' + id + ' as a ' + slot + ' base, worn from Level ' + it.reqLv + ': a hero reaches the ground at ' + row.entryLevel;
          /* a slot no ground drops a plain piece in: its ladder's best rung at or under the ground's item Level, a tier under it at most */
          if (Object.prototype.hasOwnProperty.call(M.SLOT.TRAIT_LADDER, slot)) {
            const over = M.SLOT.TRAIT_LADDER[slot].filter((x) => M.ITEMS[x].iL <= row.gearLevel && M.ITEMS[x].iL > it.iL);
            if (!M.SLOT.TRAIT_LADDER[slot].includes(id) || it.iL > row.gearLevel || over.length || ids.length !== 1) return gid + ' offers ' + ids.join(', ') + ' as its ' + slot + ' base, not its ladder\'s best rung at item Level ' + row.gearLevel;
            if (!(it.tier >= tier - 1)) return gid + ' offers ' + id + ' (tier ' + it.tier + ') as a ' + slot + ' base, over a tier under its own (' + tier + ')';
            continue;
          }
          if (!it || !(it.tier >= tier)) return gid + ' offers ' + id + ' (tier ' + (it && it.tier) + ') as a ' + slot + ' base, under its tier ' + tier;
          /* (lane/named-piece-drops) a named twin's door is its own Rare row: never a Trait base (its plain piece is) */
          if (typeof it.statsAs === 'string') return gid + ' offers the named twin ' + id + ' (of ' + it.statsAs + ') as a ' + slot + ' base: a Trait piece is the plain base';
          /* (lane/no-named-trait-bases, 12-targets 8.9 item 8) NO named piece is a base: every base is a rung of the plain ladder */
          if (!plain.has(id)) return gid + ' offers the named piece ' + id + ' as a ' + slot + ' base: a Trait piece lands on the plain ladder (base-drops.js PLAIN_PIECES)';
          if ((row.pieces || []).includes(id)) return gid + ' offers its own one-off piece ' + id + ' as a ' + slot + ' base';
        }
      }
    }
    if (read < 200) return 'CONTROL: only ' + read + ' Trait bases read';
    /* the plain ladder itself holds no named piece: no twin, no ground's own piece, no cape or jewel (made, never a ground's base), no grate */
    const groundPieces = new Set(Object.values(M.D.DANGER_GROUNDS).flatMap((r) => r.pieces || []));
    for (const id of plain) {
      const it = M.ITEMS[id];
      if (!it || !it.slot) return 'PLAIN_PIECES names ' + id + ', which is no gear item';
      if (typeof it.statsAs === 'string' || groundPieces.has(id) || it.gearProfile || it.slot === 'cape' || it.type === 'jewelry') return 'PLAIN_PIECES names the named piece ' + id;
    }
    /* nor does a cape or jewelry ladder: no twin, no ground's own piece, none that always carries a Trait, none of the ruling's one-offs */
    const fixed = new Set(Object.values(M.GS.TRAITS).flatMap((t) => Object.keys(t.fixedOn || {})));
    for (const [slot, ids] of Object.entries(M.SLOT.TRAIT_LADDER)) for (const id of ids) {
      const it = M.ITEMS[id];
      if (!it || M.DR.traitSlotOf(it.slot, M.GS.GEAR_STEPS.traitSlots) !== slot) return 'the ' + slot + ' ladder names ' + id + ', which is no ' + slot;
      if (typeof it.statsAs === 'string' || groundPieces.has(id) || it.gearProfile || fixed.has(id) || ['grayjaws_ruff', 'houndskin_cloak'].includes(id)) return 'the ' + slot + ' ladder names the named piece ' + id;
    }
    /* the four one-offs the ruling named (8.9 item 8) are still dropped in a Trait slot on their grounds, so the rule above reads them */
    for (const [gid, id] of [['millrace_sewer', 'kingsgrate'], ['meadowbrook_thicket', 'grayjaws_ruff'], ['mosslight_glade', 'houndskin_cloak'], ['mosslight_glade', 'bramble_blade']]) {
      const g = M.grounds.HUNT_GROUNDS[gid];
      const dropped = g && [...M.grounds.monstersOn(g)].some((m) => ((M.MONSTERS[m] || {}).drops || []).some((d) => d.id === id));
      if (!dropped || !M.ITEMS[id] || !M.DR.traitSlotOf(M.ITEMS[id].slot, M.GS.GEAR_STEPS.traitSlots)) return 'CONTROL: ' + gid + ' no longer drops ' + id + ' in a Trait slot (the named-piece rule reads nothing there)';
    }
    /* the twins this reads are dropped: the six named pieces past Dawnsteel ride their homes' rows (28-named-pieces 2.7) */
    const twins = Object.keys(M.D.DANGER_GROUNDS).filter((gid) => M.grounds.HUNT_GROUNDS[gid]).flatMap((gid) => {
      const g = M.grounds.HUNT_GROUNDS[gid], ids = new Set([...M.grounds.monstersOn(g)].flatMap((m) => ((M.MONSTERS[m] || {}).drops || []).map((d) => d.id)));
      return [...ids].filter((id) => M.ITEMS[id] && typeof M.ITEMS[id].statsAs === 'string');
    });
    if (new Set(twins).size < 6) return 'CONTROL: only ' + new Set(twins).size + ' named twins dropped on a scale ground (the rule reads nothing)';
    return null;
  },
  'DF-6'(M) {
    /* LIVE (lane/traits-live, 2026-12-05): Traits roll in v0.3.0, on the server's switches (1136-arm-traits.sql lights trait_drops and
       trait_pieces); the data's twin says so, and a release that turns them back off turns this red */
    if (M.GS.GEAR_STEPS.traitsLive !== true) return 'GEAR_STEPS.traitsLive is ' + M.GS.GEAR_STEPS.traitsLive + ': Traits roll in v0.3.0 (1136-arm-traits.sql)';
    /* RARES AND VERY RARES, THE RAREST FIRST (12-targets 8.14): the roller rolls what DROP_HOURS.rolls lists, in its order, so a kill that hits
       both is still one of each and a Very Rare is never drawn from a Rare's dice */
    if (JSON.stringify(M.DH.DROP_HOURS.rolls) !== JSON.stringify(['very_rare', 'rare'])) return 'DROP_HOURS.rolls is ' + JSON.stringify(M.DH.DROP_HOURS.rolls) + ', not the Very Rare and then the Rare';
    /* (lane/t1-traits-drop) the settle hands the roll only when the server's read says its `trait_drops` switch is on (1071-trait-pieces.sql,
       lit by 1136; tests/trait-pieces-db.mjs plays both), so the two edge files that build and pass it join the engine's readers */
    const allowed = new Set(['src/core/trait-roll.js', 'src/core/combat-sim.js', 'src/core/hunt-rewards.js',
      'supabase/functions/hr-accrue/hunt-settle.js', 'supabase/functions/hr-accrue/accrue-hunt.js']);
    /* the generated preload list (tests/module-preload.mjs --write) names every module of the game half, the roller among them (combat-sim
       reaches it): a name to preload, never an import that could hand a roll, so it may name the file (as GS-6 lets it name gear-steps.js)
       and is still held to traitDrops */
    const PRELOAD_LIST = 'src/app/game-modules.js';
    const strip = (s) => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const walk = (abs, rel, out) => {
      if (!existsSync(abs)) return out;
      for (const e of readdirSync(abs)) {
        const a = join(abs, e), r = rel + '/' + e;
        if (statSync(a).isDirectory()) walk(a, r, out);
        else if (/\.(m?js|ts)$/.test(e)) out.push([r, readFileSync(a, 'utf8')]);
      }
      return out;
    };
    const files = [...walk(join(M.root, 'src'), 'src', []), ...walk(join(M.root, 'supabase', 'functions'), 'supabase/functions', [])];
    if (files.length < 50) return 'CONTROL: ' + files.length + ' files read';
    for (const [rel, text] of files) {
      if (allowed.has(rel)) continue;
      const code = strip(text);
      if (/\btraitDrops\b/.test(code)) return rel + ' names traitDrops: it hands the settle a Trait roll the server\'s switch did not';
      if (rel !== PRELOAD_LIST && /trait-roll\.js/.test(code)) return rel + ' imports the Trait roller';
    }
    /* the edge's gate: a read whose instance does not say trait_drops true hands no roll, whatever its members carry */
    if (M.HS) {
      const ms = [{ key: 'a:0', _drops: { pity: { rare: 3, very_rare: 9 }, luck_pm: 200 } }];
      for (const inst of [{}, { trait_drops: false }, { trait_drops: 'true' }, { trait_drops: 1 }]) if (M.HS.traitDropsOf(inst, ms) !== null) return 'the edge hands a roll on ' + JSON.stringify(inst);
      const on = M.HS.traitDropsOf({ trait_drops: true }, ms);
      if (!on || on.pity['a:0'].rare !== 3 || on.luckPm['a:0'] !== 200 || on.found.length) return 'CONTROL: a lit read handed ' + JSON.stringify(on);
      if (M.HS.traitsFor(on, 'a:0') !== null) return 'a window that found nothing and moved no pity proposes traits';
      /* the server's roll carries none of the Lab's what-if dials: the rarities, hours, pity and base rule are the data's */
      for (const k of ['rolls', 'hours', 'pityOn', 'baseFit']) if (k in on) return 'the edge hands the roll its own `' + k + '`: ' + JSON.stringify(on[k]);
    }
    /* BOTH, ON EVERY OPEN GROUND (12-targets 8.14; owner: "same as blue"): the server's own roll (the edge's traitDropsOf where the tree carries
       it), with only the Lab's hours planted fast, finds Rares and Very Rares on every ground a party can hunt, the ones a new player starts on
       among them, and the Very Rare pity carried in moves. The Lab's `rolls` with the Rare alone finds no Very Rare and leaves its pity as it
       was: a rarity the list leaves out draws no die and banks nothing */
    {
      const open = M.HUNTS.OPEN_HUNTS.map((h) => h.id).filter((id) => M.D.DANGER_GROUNDS[id] && M.grounds.HUNT_GROUNDS[id]);
      if (open.length < 15) return 'CONTROL: ' + open.length + ' open grounds (' + open.join(', ') + ')';
      for (const gid of open) for (const only of [null, ['rare']]) {
        const ms = [{ key: 'h', _drops: { pity: { rare: 0, very_rare: 5 }, luck_pm: 0 } }];
        const server = M.HS ? M.HS.traitDropsOf({ trait_drops: true }, ms) : { luckPm: { h: 0 }, pity: { h: { rare: 0, very_rare: 5 } }, found: [] };
        const drops = { ...server, hours: { rare: 0.1, very_rare: 0.1 }, ...(only ? { rolls: only } : {}) };
        const rng = M.rng.createRng(M.rng.hashSeed('df6', gid));
        const sw = M.TR.traitSwing(drops, M.grounds.HUNT_GROUNDS[gid], M.D.DANGER_GROUNDS[gid].refStep, () => rng);
        for (let i = 0; i < 2000; i++) M.TR.rollKillFor(sw, 'h', 1, 1, rng);
        const rares = drops.found.filter((p) => p.rarity === 'rare').length, vr = drops.found.filter((p) => p.rarity === 'very_rare');
        if (rares < 20) return gid + ' finds no Rares: ' + rares + ' on fast hours';
        if (rares + vr.length !== drops.found.length) return gid + ' found a piece that is neither a Rare nor a Very Rare';
        if (only) {
          if (vr.length) return gid + ': the roll found ' + vr.length + ' Very Rare(s) with only the Rare listed';
          if (drops.pity.h.very_rare !== 5) return gid + ': a Very Rare pity of 5 came back ' + drops.pity.h.very_rare + ': a rarity that does not roll moved its pity';
          continue;
        }
        if (vr.length < 20) return gid + ' finds no Very Rares: ' + vr.length + ' on fast hours';
        if (vr.some((p) => new Set(p.traits.map((t) => t.id)).size !== 2)) return gid + ': a Very Rare without two different Traits';
        if (drops.pity.h.very_rare === 5) return gid + ': the Very Rare pity carried in never moved over ' + vr.length + ' finds';
      }
    }
    return null;
  },
  /* DF-8 CAPES AND JEWELRY DROP LIKE EVERY OTHER RARE (owner, 2026-12-23: "they drop from monsters like other blues"), read through the real
     roller on every open ground (the header) */
  'DF-8'(M) {
    const TS = M.GS.GEAR_STEPS.traitSlots, LADDER = M.SLOT.TRAIT_LADDER, T = M.GS.TRAITS;
    const ladder = Object.keys(LADDER).sort();
    if (JSON.stringify(ladder) !== JSON.stringify(['cape', 'earrings', 'necklace', 'ring'])) return 'the slots with no plain drop are ' + ladder.join(', ');
    const open = M.HUNTS.OPEN_HUNTS.map((h) => h.id).filter((id) => M.D.DANGER_GROUNDS[id] && M.grounds.HUNT_GROUNDS[id]);
    if (open.length < 15) return 'CONTROL: ' + open.length + ' open grounds';
    const found = {}, pairs = {};
    for (const gid of open) {
      const g = M.grounds.HUNT_GROUNDS[gid], cells = M.TR.rollableCells(g);
      /* no Trait of an open ground is one nobody can find: that was five Traits until capes and jewelry dropped */
      const homed = Object.keys(T).filter((id) => T[id].source === gid).sort(), rolls = Object.values(cells).flat().sort();
      if (JSON.stringify(homed) !== JSON.stringify(rolls)) return gid + ' is home to ' + homed.filter((id) => !rolls.includes(id)).join(', ') + ', which cannot roll there';
      const mine = ladder.filter((s) => cells[s]);
      if (!mine.length) continue;
      const step = M.D.DANGER_GROUNDS[gid].refStep, fast = { hours: { rare: 0.2, very_rare: 2 }, seed: gid };
      const finds = (cut) => {
        const s = sampler(M, gid, step, fast), at = [];
        /* a ground whose every Trait is a cape or a jewel (Krell's Hold, once Bailey Stand goes home to Hobb's Fell) is read with one slot against all of them */
        if (cut) for (const r of ['rare', 'very_rare']) { const plain = s.sw.slots[r].filter((x) => !ladder.includes(x)); s.sw.slots[r] = plain.length ? plain : s.sw.slots[r].slice(0, 1); }
        for (let k = 0; k < 40000; k++) { const p = s.kill(); if (p) at.push({ k, p }); }
        return at;
      };
      const all = finds(false), before = finds(true);
      /* THE SAME NUMBER OF RARES: the same kills find one with these slots in the roll and with them out, on one stream */
      const kills = (xs, r) => JSON.stringify(xs.filter((x) => x.p.rarity === r).map((x) => x.k));
      if (kills(all, 'rare') !== kills(before, 'rare')) return gid + ' finds ' + all.length + ' pieces with capes and jewelry in the roll, ' + before.length + ' without: they must share the ground\'s Rares, never add to them or take any away';
      const rares = all.filter((x) => x.p.rarity === 'rare').map((x) => x.p), n = Object.keys(cells).length;
      if (rares.length < 400) return 'CONTROL: ' + gid + ' found ' + rares.length + ' Rares';
      for (const s of mine) {
        const got = rares.filter((p) => p.slot === s);
        /* its share is a slot's, like every other's (within five standard errors) */
        if (Math.abs(got.length / rares.length - 1 / n) > 5 * Math.sqrt((1 / n) * (1 - 1 / n) / rares.length)) return gid + ' finds ' + got.length + ' of ' + rares.length + ' Rares as a ' + s + ', want one in ' + n;
        const base = M.SLOT.traitRungOf(s, M.D.DANGER_GROUNDS[gid].gearLevel, M.ITEMS);
        for (const p of got) {
          if (p.base !== base || M.DR.traitSlotOf(M.ITEMS[p.base].slot, TS) !== s) return gid + ' lands a ' + s + ' Trait on ' + p.base + ', want ' + base;
          if (p.traits.length !== 1 || T[p.traits[0].id].source !== gid || T[p.traits[0].id].slot !== s) return gid + ' lands ' + JSON.stringify(p.traits) + ' on a ' + s;
        }
        (found[s] = found[s] || []).push(gid);
        /* a Very Rare follows the same slot wherever two open Traits of it may pair, and lands on no slot with no pair */
        const vr = all.filter((x) => x.p.rarity === 'very_rare' && x.p.slot === s), may = M.TR.veryRarePairs(T, M.GS.GEAR_STEPS.veryRareBanned, gid, s).length;
        if (!may !== !vr.length) return gid + ' finds ' + vr.length + ' Very Rare ' + s + ' pieces with ' + may + ' pairs allowed';
        if (may) (pairs[s] = pairs[s] || []).push(gid);
      }
    }
    for (const s of ladder) if (!(found[s] || []).length) return 'no open ground finds a ' + s;
    if (!(pairs.ring || []).length) return 'CONTROL: no open ground finds a Very Rare ring';
    return null;
  },
};

const MUTANTS = [
  /* both halves of the old state: the wing's drop row, and a lower tier's body carried at the wing's item Level (the stamp did it). A row
     alone is no base: traitBasesOf takes the ground's item Level only. (lane/no-named-trait-bases) The Hearth Chest hat it once planted is
     a named piece, never a base now whatever its Level, so the plant is a plain one, the Adept Helmet, a tier-2 rung of the plain ladder */
  { name: 'a wing drops a tier-2 helmet again (a lower-tier body at item Level 160)', case: 'DF-7', edits: [['src/data/catacomb-wings.js',
    '  respawnMs: g.respawnMs, pullDist: g.pullDist, groupFit: g.groupFit, densityMax: g.densityMax,\n',
    "  respawnMs: g.respawnMs, pullDist: g.pullDist, groupFit: g.groupFit, densityMax: g.densityMax,\n  drops: Object.freeze([Object.freeze({ id: 'adept_helmet', everyHours: 28, ch: 0.001, band: 'rare' })]),\n"],
    ['src/data/items.js', 'export function foodClassOf(item) {', "ITEMS.adept_helmet = { ...ITEMS.adept_helmet, iL: 160 };\nexport function foodClassOf(item) {"]] },
  { name: 'a named twin offered as a Trait base (the Limewashed Plate beside Wolfram plate)', case: 'DF-7', edits: [['src/core/drop-rate.js',
    'const isNamed = (id, it) => !!it && !PLAIN.has(id);', 'const isNamed = () => false;']] },
  /* (lane/no-named-trait-bases) the old rule, only twins out: the Kingsgrate, Grayjaw's Ruff, Houndskin Cloak and Bramble Blade turn bases */
  { name: 'a one-off named piece offered as a Trait base (only statsAs twins kept out)', case: 'DF-7', edits: [['src/core/drop-rate.js',
    'const isNamed = (id, it) => !!it && !PLAIN.has(id);', "const isNamed = (id, it) => !!it && typeof it.statsAs === 'string';"]] },
  /* the plain shield ladder taking every shield of a tier (the Kingsgrate is tier 1's second shield) */
  { name: 'a named shield on the plain ladder', case: 'DF-7', edits: [['src/data/base-drops.js',
    '...GEAR_LADDERS.flatMap((l) => l.ids), ...SHIELD_LADDER].filter(Boolean)', "...GEAR_LADDERS.flatMap((l) => l.ids), ...SHIELD_LADDER, 'kingsgrate'].filter(Boolean)"]] },
  /* (owner, 2026-12-23) a cape found at the Muster Barrows at Level 55 that no hero there can wear until 63 */
  { name: 'a cape lands on the rung over the ground\'s item Level', case: 'DF-7', edits: [['src/data/slot-ladders.js',
    'if (items[id].iL <= gearLevel && (best === null || items[id].iL > items[best].iL)) best = id;', 'if (items[id].iL >= gearLevel && (best === null || items[id].iL < items[best].iL)) best = id;']] },
  { name: 'a named cape on the ladder a Trait lands on', case: 'DF-7', edits: [['src/data/slot-ladders.js', "cape: Object.freeze(['warband_bulwark',", "cape: Object.freeze(['houndskin_cloak', 'warband_bulwark',"]] },
  /* the November plan: capes and jewelry made at a bench, so no monster drops one */
  { name: 'capes and jewelry never roll', case: 'DF-8', edits: [['src/core/drop-rate.js', 'for (const s of row ? Object.keys(traitSlots) : [])', 'for (const s of [])']] },
  { name: 'a ground finds more Rares for each slot it rolls', case: 'DF-8', edits: [['src/core/trait-roll.js', '* (tr.rarePm / 1000) * ((1000 + luck) / 1000) * whole;', '* (tr.rarePm / 1000) * ((1000 + luck) / 1000) * whole * (tr.slots[rarity].length / 2);']] },
  { name: 'no open ground is home to a necklace again', case: 'DF-8', edits: [
    /* by its slot, not its ground: Early Start goes home the day Hobb's Fell opens */
    ['src/data/traits.js', "name: 'Early Start', slot: 'necklace'", "name: 'Early Start', slot: 'ring'"],
    /* the closed grounds' necklaces too, so the mutant still bites once they open */
    ['src/data/traits.js', "key: 'mass_heal', size: 'synergy', source: 'quickthorn_maze'", "key: 'mass_heal', source: 'catacomb_bone_wing'"],
    ['src/data/traits.js', "name: 'Reciprocity', slot: 'necklace'", "name: 'Reciprocity', slot: 'ring'"],
    ['src/data/traits.js', "key: 'chill', source: 'greenfire_smelter'", "key: 'chill', source: 'catacomb_bone_wing'"],
    ['src/data/traits.js', "key: 'shielded', size: 'synergy7Late', source: 'hasks_ford'", "key: 'shielded', size: 'synergy7Late', source: 'catacomb_bone_wing'"],
    ['src/data/traits.js', "key: 'retreat', source: 'pyre_field'", "key: 'retreat', source: 'catacomb_bone_wing'"],
    ['src/data/traits.js', "key: 'rescue', source: 'gallowgate'", "key: 'rescue', source: 'catacomb_bone_wing'"],
    ['src/data/traits.js', "key: 'execute', source: 'muster_barrows'", "key: 'execute', source: 'catacomb_bone_wing'"]] },
  { name: 'a stale chance after a kill-rate change', case: 'DF-1', edits: [['src/data/grounds/muster_barrows/pack.js', "{ id: 'mithril_sword', everyHours: 1.16, ch: 0.0149,", "{ id: 'mithril_sword', everyHours: 1.16, ch: 0.018,"]] },
  { name: 'a typed chance on a scale ground', case: 'DF-1', edits: [['src/data/grounds/muster_barrows/pack.js', "{ id: 'mithril_sword', everyHours: 1.16, ch: 0.0149,", "{ id: 'mithril_sword', ch: 0.0149,"]] },
  /* lane/scale-early-grounds: a base ground's rows (src/data/monsters.js) are owned the same way */
  { name: 'a typed chance on a base scale ground', case: 'DF-1', edits: [['src/data/monsters.js', "{ id: 'bones', everyHours: 0.07685, ch: 0.347,", "{ id: 'rat_tail', ch: 0.42,"]] },
  { name: 'kills shares off the reference pull', case: 'DF-1', edits: [['src/core/drop-rate.js', 'const size = dangerDial(ground, row.refStep).pull[0];', 'const size = 3;']] },
  /* (lane/monster-roles-ford-wings) a row's chance read at the scale's kill rate, not the one its rows are written at (the Ford's 235: the
     tier path plays them as written) */
  { name: 'chances derived at the scale\'s kills, not the ground\'s own', case: 'DF-1', edits: [['src/core/drop-rate.js', '  return ground && rowOf(ground.id) ? refKillsOf(ground) : null;', '  return ground && rowOf(ground.id) ? 120 : null;']] },
  { name: 'depth 1 finds Rares at half the stated pace again', case: 'DF-3', edits: [['src/core/drop-rate.js', 'depthPmAt(depthOf(groundId, step)) : 1000;', '(1000 * depthPmAt(depthOf(groundId, step))) / depthPmAt(DEPTHS) : 1000;']] },
  /* (lane/hunt-drops) the authored hours are depth 1's */
  { name: 'depth adds nothing to the Rare odds', case: 'DF-3', edits: [['src/core/drop-rate.js', 'depthPmAt(depthOf(groundId, step)) : 1000;', '1000 : 1000;']] },
  { name: 'no divisor for the heroes at the kill', case: 'DF-4', edits: [['src/core/trait-roll.js', '((chanceOf(hours, tr.kills) || 0) / n)', '((chanceOf(hours, tr.kills) || 0) / 1)']] },
  { name: 'pity off', case: 'DF-4', edits: [['src/core/trait-roll.js', 'const hit = rng.next() < (on ? pityChance(p, owed) * pityLift(event) : Math.min(1, p) * event);', 'const hit = rng.next() < Math.min(1, p);']] },
  /* (designer, lane/designer-pity) the second model the ruling retired: a pity of whole missed rolls, read at the current chance */
  { name: 'pity counts the kills missed, not the finds owed', case: 'DF-4', edits: [['src/core/trait-roll.js', 'const hit = rng.next() < (on ? pityChance(p, owed) * pityLift(event) : Math.min(1, p) * event);\n    pity[rarity] = on ? pityAfter(owed, p, hit) : 0;', 'const hit = rng.next() < (on ? Math.min(1, (Math.PI / 2) * p * p * (owed + 1)) : Math.min(1, p));\n    pity[rarity] = on ? (hit ? 0 : owed + 1) : 0;']] },
  { name: 'a bare armor slot finds any weight', case: 'DF-4', edits: [['src/core/trait-roll.js', "if (!kinds.size && fit === 'seat' && ARMOR_TRAIT_SLOTS.includes(slot))", 'if (false)']] },
  { name: 'the base fits the finder, never the seat that wants it', case: 'DF-4', edits: [['src/core/trait-roll.js', 'if (fit !== \'seat\') return worn;', 'return worn;']] },
  { name: 'with no mage a spell\'s Trait lands on the finder\'s plate', case: 'DF-4', edits: [['src/core/trait-roll.js', ' || [worn, ...four].find((w) => usesAll(ids, seatOfWorn(w)))', '']] },
  { name: 'Ram\'s Head back on a melee weapon', case: 'DF-4', edits: [['src/data/traits.js', "source: 'coppercap_warrens', seat: 'mage',", "source: 'coppercap_warrens', seat: 'melee_dps',"]] },
  { name: 'a melee hero counts as one who can use a resisted element', case: 'DF-4', edits: [['src/core/trait-roll.js', "t.when.metric === 'target_resists' ? ['mage', 'healer', 'ranger', 'skirmisher'] :", "t.when.metric === 'target_resists' ? null :"]] },
  { name: 'anyone counts as one who can Challenge', case: 'DF-4', edits: [['src/core/trait-roll.js', "t.when.metric === 'last_move' ? ['tank'] : null);", 'null);']] },
  { name: 'the base ignores what the finder wears', case: 'DF-4', edits: [['src/core/trait-roll.js', 'base: pick(basesFor(list, slot, fitWornFor(fitTraitOf(ids), worn, company, fit, ids), fit), rng), traits,', 'base: pick(list, rng), traits,']] },
  { name: 'a caster\'s discipline left out of its kind', case: 'DF-4', edits: [['src/core/drop-rate.js', "if (it.type === 'weapon') return 'weapon:' + (it.weaponType || '') + ':' + (it.discipline || '');", "if (it.type === 'weapon') return 'weapon:' + (it.weaponType || '');"]] },
  { name: 'the flame left out', case: 'DF-4', edits: [['src/core/trait-roll.js', '(tr.rarePm / 1000) * ((1000 + luck) / 1000) * whole;', '(tr.rarePm / 1000) * whole;']] },
  { name: 'a Very Rare pair of one key', case: 'DF-4', edits: [['src/core/trait-roll.js', "if (a !== b && traits[a].key !== traits[b].key && !banned.includes(tag)) seen.add(tag);", 'if (a !== b && !banned.includes(tag)) seen.add(tag);']] },
  { name: 'a rank past the ground\'s top', case: 'DF-4', edits: [['src/core/trait-roll.js', 'if (depth >= d && i + 1 <= maxRank) top = i + 1;', 'if (depth >= d) top = i + 1;']] },
  { name: 'the slot from the whole pool, not the dropped cells', case: 'DF-4', edits: [['src/core/drop-rate.js', 'const slots = traitSlotsDropped(ground, traitSlots);', 'const slots = Object.keys(traitSlots);']] },
  { name: 'the roll draws on the kill\'s r stream', case: 'DF-5', edits: [['src/core/hunt-rewards.js', 'ctx.traitDrops.rngOf(id), atMs, monId, m.worn, company, whole, finds(id))', 'ctx.rng, atMs, monId, m.worn, company, whole, finds(id))']] },
  /* (lane/t1-traits-drop) the base, the step and the kill a piece carries to the server */
  { name: 'the base is always the slot\'s first', case: 'DF-4', edits: [['src/core/trait-roll.js', 'base: pick(basesFor(list, slot, fitWornFor(fitTraitOf(ids), worn, company, fit, ids), fit), rng), traits,', 'base: list[0], traits,']] },
  { name: 'the base from any slot\'s pieces, off the ground\'s item Level', case: 'DF-4', edits: [['src/core/drop-rate.js', '    if (it.iL === gearLevel) (at[s] || (at[s] = new Set())).add(r.id);\n', '']] },
  { name: 'the piece forgets its step', case: 'DF-4', edits: [['src/core/trait-roll.js', 'traits, ground: ground.id, step, depth,', 'traits, ground: ground.id, step: 0, depth,']] },
  { name: 'the kill that made it is not named', case: 'DF-5', edits: [['src/core/hunt-rewards.js', 'ctx.traitDrops.rngOf(id), atMs, monId, m.worn, company, whole, finds(id))', 'ctx.traitDrops.rngOf(id), atMs, undefined, m.worn, company, whole, finds(id))']] },
  { name: 'the round kept on the swing, not carried', case: 'DF-5', edits: [['src/core/trait-roll.js', 'seen: drops.seen || null,', 'seen: structuredClone(drops.seen || null),']] },
  { name: 'pity kept on the swing, not carried', case: 'DF-5', edits: [['src/core/trait-roll.js', 'pity: drops.pity || (drops.pity = {}),', 'pity: {},']] },
  { name: 'a server file hands the settle a roll', case: 'DF-6', edits: [['src/core/action-rules.js', 'export const SEED_DOMAIN =', 'export const traitDrops = null;\nexport const SEED_DOMAIN =']] },
  { name: 'another module names the roller', case: 'DF-6', edits: [['src/core/action-rules.js', 'export const SEED_DOMAIN =', "export const ROLLER = './trait-roll.js';\nexport const SEED_DOMAIN ="]] },
  { name: 'the preload list hands the settle a roll', case: 'DF-6', also: ['src/app'], edits: [['src/app/game-modules.js', 'export const GAME_MODULES =', 'export const traitDrops = null;\nexport const GAME_MODULES =']] },
  /* (lane/t1-traits-drop) the edge's gate, and the scan past the two edge files that may name the roll */
  { name: 'the edge hands a roll with the switch off', case: 'DF-6', also: ['supabase/functions/hr-accrue'], edits: [['supabase/functions/hr-accrue/hunt-settle.js', "  if (!inst || inst.trait_drops !== true) return null;\n", '']] },
  { name: 'the edge hands a roll on a truthy switch', case: 'DF-6', also: ['supabase/functions/hr-accrue'], edits: [['supabase/functions/hr-accrue/hunt-settle.js', "  if (!inst || inst.trait_drops !== true) return null;", '  if (!inst || !inst.trait_drops) return null;']] },
  { name: 'another edge file hands the settle a roll', case: 'DF-6', also: ['supabase/functions/hr-accrue'], edits: [['supabase/functions/hr-accrue/tick.js', 'export function parseTickBytes(bytes) {', 'export const traitDrops = null;\nexport function parseTickBytes(bytes) {']] },
  /* (12-targets 8.14) the switch back off, Very Rares gone again, on one ground or all, and a rarity that rolls or banks unasked */
  { name: 'Traits switched back off', case: 'DF-6', edits: [['src/data/gear-steps.js', '  traitsLive: true,', '  traitsLive: false,']] },
  { name: 'Very Rares stop dropping', case: 'DF-6', edits: [['src/data/drop-hours.js', "  rolls: Object.freeze(['very_rare', 'rare']),", "  rolls: Object.freeze(['rare']),"]] },
  { name: 'Very Rares wait for a later ground', case: 'DF-6', edits: [['src/core/trait-roll.js', '    if (!(tr.slots[rarity] && tr.slots[rarity].length)) continue;', "    if (!(tr.slots[rarity] && tr.slots[rarity].length) || (rarity === 'very_rare' && DANGER_GROUNDS[tr.ground.id].entryLevel < 40)) continue;"]] },
  { name: 'a Very Rare is worth its full hours at the store', case: 'DF-3', edits: [['src/data/drop-hours.js', 'everyHours: 80, valueHours: 40,', 'everyHours: 80, valueHours: 80,']] },
  { name: 'a second Trait from a ground nobody can enter', case: 'DF-4', edits: [['src/core/trait-roll.js', '(traits[id].source === source || open(traits[id].source))', 'true']] },
  { name: 'a first Trait with every partner banned', case: 'DF-4', edits: [['src/core/trait-roll.js', 'if (a !== b && traits[a].key !== traits[b].key && !banned.includes(tag)) seen.add(tag);', "if (a !== b && traits[a].key !== traits[b].key && !banned.includes(tag) && !tag.includes('file_breaker')) seen.add(tag);"]] },
  { name: 'a Very Rare fitted to its first Trait alone', case: 'DF-4', edits: [['src/core/trait-roll.js', '  return ids.find((id) => usesAll(ids, traits[id].best.seat, traits)) || ids[0];', '  return ids[0];']] },
  { name: 'a pair no seat can use', case: 'DF-4', edits: [['src/data/gear-steps.js', "'damped_down+long_draw', ", '']] },
  { name: 'the roller rolls every rarity it has hours for', case: 'DF-6', edits: [['src/core/trait-roll.js', '  for (const rarity of tr.rolls) {', "  for (const rarity of ['very_rare', 'rare']) {"]] },
  { name: 'the edge hands the roll its own rarities', case: 'DF-6', also: ['supabase/functions/hr-accrue'], edits: [['supabase/functions/hr-accrue/hunt-settle.js', ' found: [], start: JSON.parse(JSON.stringify(pity)) };', " found: [], start: JSON.parse(JSON.stringify(pity)), rolls: ['very_rare', 'rare'] };"]] },
  { name: 'a rarity that does not roll banks pity', case: 'DF-6', edits: [['src/core/trait-roll.js', '    if (!(tr.slots[rarity] && tr.slots[rarity].length)) continue;', "    if (!(tr.slots[rarity] && tr.slots[rarity].length)) continue;\n    if (rarity === 'rare' && pity.very_rare > 0) pity.very_rare += 1;"]] },
];

async function main() {
  const R = makeReport('drop-formula');
  const M = await load(ROOT);
  for (const [cn, fn] of Object.entries(CASES)) {
    let why = null;
    try { why = fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
    R.ok(!why, cn + ': ' + why);
    if (!why) console.log('  ✓ ' + cn);
  }
  if (!process.argv.includes('--no-mutate')) {
    for (const mu of MUTANTS) {
      const p = plant(mu.edits, mu.also || []);
      try {
        let why = null;
        try { why = CASES[mu.case](await load(p.root)); } catch (e) { why = 'threw ' + e.message; }
        R.ok(caughtBy(why), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(why));
        if (caughtBy(why)) console.log('  ✓ caught ' + mu.name + ' (' + mu.case + ')');
      } finally { p.done(); }
    }
  }
  R.finish();
}
main();
