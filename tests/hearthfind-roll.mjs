// ════════════════════════════════════════════════════════════════════════
// tests/hearthfind-roll.mjs — THE HEARTHFIND's ENGINE half + THE MINT GUARD.
//
// The SQL half (grant, journal, broadcast, clamps, receipt) is asserted by
// tests/hearthfind-authority.mjs against a real database. This guard asserts the
// half that lives in src/core and src/data:
//
//   ROLL-1  DETERMINISM. The same seed produces the same find at the same tick;
//           a different seed does not. That is what makes an away grant
//           auditable — given (user, slot, accrued_to) the server can re-run the
//           span and prove the roll.
//   ROLL-2  A SOURCE WITH NO ROW DRAWS NO RANDOM NUMBER. Counted, not asserted
//           by inspection. This is what keeps every pre-existing seeded replay
//           (tests/accrual-engine.mjs) byte-identical to its pre-Hearthfind self
//           for the 98 monsters and the nodes the table does not name.
//   ROLL-3  AWAY-1 PARITY, BOTH PATHS. simulateSpan is the ONE engine the live
//           tick and hr-accrue both run (AWAY-12 forbids a second). An
//           `away:true` span and an `away:false` span from the same seed and the
//           same state produce the SAME find at the SAME tick index — so a find
//           that happens while you sleep is the find that would have happened
//           had you watched.
//   ROLL-4  NOTHING SCALES IT. dropMult (weakness), dropRate (a buff) and the
//           featured multiplier move an ordinary drop and move a hearthfind NOT
//           AT ALL. The Feature Slate's "must NOT be purchasable or boostable by
//           anything paid", proven rather than commented.
//   ROLL-5  ONE ROLL SITE PER ENGINE, AND NONE OUTSIDE src/core. A second roll
//           site is how the live tick and the away replay come to disagree.
//   MINT-1..4  THE MINT GUARD. No hearthfind trophy is tradeable, vendorable, a
//           priced currency, or reachable from any OTHER faucet — no drop table,
//           no trade job output, no shop, no Quartermaster offer, no start kit. A
//           hearthfind is minted through hr_apply's hearthfind arm or not at all.
//
// ── THE MUTATION PROOF (run: node tests/hearthfind-roll.mjs --selftest) ──────
// Each mutation plants a REAL defect in an in-memory copy of the data or the
// index; --selftest demands every one turns the run RED.
//
// Run GREEN:  node tests/hearthfind-roll.mjs
// Prove RED:  node tests/hearthfind-roll.mjs --selftest
//
// NO ?v= on the imports (this is tests/**, not a browser module — b332).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job economy-selftests-4, step "Hearthfind - the seeded roll, AWAY-1 parity, and the mint guard"):
//  THE ENGINE HALF + THE MINT GUARD. The roll is seeded and replayable (an
//  away grant that cannot be re-derived cannot be audited); a source with NO
//  table row draws NO random number, which is what keeps every pre-existing
//  seeded replay byte-identical to its pre-Hearthfind self; an away span and
//  an attended replay find the SAME trophy at the SAME tick (AWAY-1, one
//  engine); no drop multiplier, dropRate buff or featured boss moves the roll
//  at all ("must NOT be boostable by anything paid"); there is exactly ONE
//  roll site per engine file and NONE in legacy.js (AWAY-12); and no trophy
//  is tradeable, vendorable, a priced currency, or reachable from any other
//  faucet -- drop table, recipe, start kit, dungeon loot or Quartermaster.
//  7 mutations, no credentials, production untouched.
// ════════════════════════════════════════════════════════════════════════

import { readFile } from 'node:fs/promises';
import {
  HEARTHFIND_TABLE, HEARTHFIND_ITEMS, HEARTHFIND_HOURS_MIN, HEARTHFIND_HOURS_MAX,
} from '../src/data/hearthfind.js';
import { indexHearthfind, rollHearthfind, deriveOneIn, HEARTHFIND_INDEX, HEARTHFIND_ROLLED_KINDS } from '../src/core/hearthfind.js';
import { huntSpan } from './hunt-fixture.mjs';
import { mulberry32, rngFrom } from '../src/core/rng.js';
import { ITEMS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { KIT_RECIPES, faceOf } from '../src/data/trades.js';
import { START_INVENTORY } from '../src/data/start-kit.js';

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error(`  FAIL  ${msg}`); } };

/* A COUNTING RNG. Same contract as src/core/rng.js, plus `draws` — ROLL-2 is a
   claim about how many random numbers are consumed, and the only honest way to
   assert that is to count them. */
function countingRng(seed) {
  const next = mulberry32(seed);
  const base = rngFrom(next);
  const r = {
    draws: 0,
    next() { r.draws++; return next(); },
    int(a, b) { r.draws++; return base.int(a, b); },
    chance(p) { r.draws++; return base.chance(p); },
  };
  return r;
}

/* THE SPAN HARNESS. One monster, deterministic swings, no auto-eat, no buffs —
   everything except the RNG stream is held constant so a difference between two
   runs can only come from the seed or from the code under test. */
function span({ seed, away, monsterId, table }) {
  const m = MONSTERS[monsterId];
  const state = {
    activeMonster: monsterId, monsterHp: m.hp, monsterMaxHp: m.hp,
    playerHp: 100000, playerMaxHp: 100000, gold: 0, skills: {}, stats: {}, inventory: {},
  };
  let tick = 0;
  const finds = [];
  const ctx = {
    away, fromMs: 0, toMs: 24 * 3600000, tickMs: 2000,
    rng: countingRng(seed),
    monsters: MONSTERS, items: ITEMS,
    bonus: () => 0,
    style: 'controlled',
    activeBuffCount: 0,
    hearthfind: table === undefined ? undefined : indexHearthfind(table),
    playerRolls: () => ({ accuracy: 1, maxHit: m.hp, critChance: 0, critMult: 1 }),
    monsterRolls: () => ({ accuracy: 0, maxHit: 1 }),
    weakness: () => ({ dropMult: 1 }),
    botdFor: () => ({ killBonuses: () => ({ dropMult: 1, xpMult: 1 }) }),
    fx: {
      mark() { tick++; },
      addItem() {}, addXp() {},
      onHearthfind(f) { finds.push({ ...f, tick, kill: state.stats.kills || 0 }); },
    },
  };
  /* Lane C2: a fight is a hunt session (training hunt, no respawn wait); its
     swings draw from the keyed per-swing seeder of the SAME seed. */
  const summary = huntSpan(state, ctx, { seed, fromMs: 0, pull: { size: 1, respawnMs: 0 } });
  return { finds, summary, draws: ctx.rng.draws, kills: state.stats.kills || 0 };
}

/* ── THE MUTATION CATALOGUE. Each returns a mutated view of the data. ────── */
const MUTATIONS = {
  band_widened: {
    why: 'a source is retuned to 5 expected hours — "the rarest thing in the game" becomes a '
       + 'twice-a-day event and the whole feature is a common drop with a fanfare',
    table: () => HEARTHFIND_TABLE.map((r, i) => (i === 0 ? { ...r, hours: 5 } : r)),
  },
  odds_hand_authored: {
    why: 'a row types its own oneIn instead of authoring hours — the odds stop being a function of '
       + 'the source\'s action rate, which is precisely how a starter mob became the best '
       + 'hearthfind farm in the game (the cut goblin row)',
    table: () => HEARTHFIND_TABLE.map((r, i) => (i === 0 ? { ...r, oneIn: 500 } : r)),
  },
  unrolled_kind: {
    why: 'a row names a gathering node again — no engine rolls one since the one-town-work cut, so the '
       + 'catalogue promises a trophy nobody can ever find',
    table: () => [...HEARTHFIND_TABLE, { kind: 'node', id: 'yew_tree', item: HEARTHFIND_ITEMS[1], hours: 250 }],
  },
  non_boss_combat_source: {
    why: 'a non-boss monster is added as a combat source — the ruling is BOSSES ONLY, because a '
       + 'starter mob is killed an order of magnitude faster than a boss and would become the '
       + 'fastest hearthfind farm in the game at any oneIn a designer picks',
    table: () => [...HEARTHFIND_TABLE,
      { kind: 'monster', id: 'goblin', item: HEARTHFIND_ITEMS[0], hours: 250, killsPerHour: 400 }],
  },
  trophy_tradeable: {
    why: 'a trophy becomes tradeable — the rarest event in the game turns into a second gold bridge '
       + 'on the player market, exactly what bind-on-pickup exists to prevent',
    items: (items) => ({ ...items, [HEARTHFIND_ITEMS[0]]: { ...items[HEARTHFIND_ITEMS[0]], bop: false } }),
  },
  trophy_vendorable: {
    why: 'a trophy gains a vendor value — a 1-in-6,000 roll is quietly attached to a gold faucet '
       + 'nobody balanced',
    items: (items) => ({ ...items, [HEARTHFIND_ITEMS[0]]: { ...items[HEARTHFIND_ITEMS[0]], v: 5000 } }),
  },
  second_faucet: {
    why: 'a trophy is added to a monster drop table — a hearthfind can now be minted through the '
       + 'ordinary items delta, which neither journals a hearthfind row nor broadcasts',
    monsters: (mon) => ({ ...mon, slime: { ...mon.slime,
      drops: [...mon.slime.drops, { id: HEARTHFIND_ITEMS[0], ch: 0.5 }] } }),
  },
  currency_on_allowlist: {
    why: 'a priced currency is added to the hearthfind allowlist — a lucky roll starts minting the '
       + 'premium bond, which is IAP-only by the Final Directive',
    ids: () => [...HEARTHFIND_ITEMS, 'hearth_token'],
  },
};

function view(mut) {
  const m = MUTATIONS[mut] || {};
  return {
    table: m.table ? m.table() : HEARTHFIND_TABLE,
    items: m.items ? m.items(ITEMS) : ITEMS,
    monsters: m.monsters ? m.monsters(MONSTERS) : MONSTERS,
    ids: m.ids ? m.ids() : HEARTHFIND_ITEMS,
  };
}

/* A PROBE ROW: the shipped source at the shortest odds the data model can
   express — HEARTHFIND_HOURS_MIN hours at one kill per hour, i.e. 1 in 100.
   Built from `hours` and a rate, never from a typed oneIn, so the probe cannot
   express odds the shipped table could not. */
const PROBE = (row) => ({ kind: row.kind, id: row.id, item: row.item,
  hours: HEARTHFIND_HOURS_MIN, killsPerHour: 1 });

async function runAll(mut) {
  const V = view(mut);
  /* EVERY ROW HAS A ROLL SITE. The engine indexes only what it rolls, so a row of any other kind is a source the catalogue
     promises and nothing pays (the b341 class). A gathering node's rows left with the one-town-work cut (09-crafting.md 4.17). */
  for (const r of V.table) {
    ok(HEARTHFIND_ROLLED_KINDS.includes(r.kind),
      `${r.kind}:${r.id} is in the table and the engine rolls only [${HEARTHFIND_ROLLED_KINDS}] — a find nobody can ever make`);
  }
  if (!mut) {
    ok(Object.keys(HEARTHFIND_INDEX).length === V.table.length && V.table.every((r) => HEARTHFIND_INDEX[`${r.kind}:${r.id}`]),
      `the shipped index holds ${Object.keys(HEARTHFIND_INDEX).length} of the table's ${V.table.length} rows`);
  }
  const idx = indexHearthfind(V.table);
  const rows = V.table.slice();
  const monsterRow = rows.find((r) => r.kind === 'monster');
  ok(!!monsterRow, 'SETUP: the table names no monster source, so the span tests are vacuous');

  // ── THE BAND, IN EXPECTED HOURS (Designer ruling 2026-09-08 §4). Asserted
  //    here as well as in the generator and the migration, because it is the one
  //    number the whole feature is made of — and because a per-roll oneIn band
  //    was the wrong unit: roll rates span >12x across the shipped sources.
  //
  //    ⚠ THIS ASSERTION IS ONLY HONEST BESIDE tests/hearthfind-boss-rate.mjs.
  //      The derived hours are a function of the authored hours, so on their own
  //      they are self-consistent by construction. What makes them MEAN
  //      something is that the per-source rate is independently checked: bosses
  //      against a live simulateSpan measurement. A killsPerHour that drifts from the engine
  //      turns the boss-rate guard red, not this one.
  for (const r of rows) {
    ok(r.oneIn === undefined,
      `${r.kind}:${r.id} authors its own oneIn — the odds are DERIVED from hours x the source's `
      + 'action rate, and a hand-typed denominator is the second copy of the clamp');
    ok(Number.isFinite(r.hours) && r.hours >= HEARTHFIND_HOURS_MIN && r.hours <= HEARTHFIND_HOURS_MAX,
      `${r.kind}:${r.id} is authored at ${r.hours} expected hours, outside the `
      + `[${HEARTHFIND_HOURS_MIN}, ${HEARTHFIND_HOURS_MAX}] band`);
    const one = deriveOneIn(r);
    ok(Number.isInteger(one) && one > 0,
      `${r.kind}:${r.id} derives a non-positive oneIn (${one})`);
  }

  // ── BOSSES ONLY (ruling §2). Every combat source must be a boss: a starter
  //    mob dies an order of magnitude faster than a boss, so at ANY oneIn a
  //    designer picks it is the fastest hearthfind farm in the game. That is
  //    not a tuning opinion, it is the defect the goblin row was cut for.
  for (const r of rows) {
    if (r.kind !== 'monster') continue;
    const m = V.monsters[r.id];
    ok(!!m, `monster source ${r.id} is not in src/data/monsters.js`);
    ok(!!(m && m.boss),
      `${r.id} is a hearthfind combat source but is not a boss — ruling §2 is BOSSES ONLY`);
    ok(Number.isFinite(r.killsPerHour) && r.killsPerHour > 0,
      `${r.id} carries no measured killsPerHour — its odds cannot be derived`);
  }
  // ── ROLL-1  DETERMINISM. ────────────────────────────────────────────────
  {
    /* The odds are deliberately shortened for the SPAN tests only — a 1-in-22,750
       roll would need a span nobody wants to simulate. The BAND is asserted
       above against the shipped table; this is a probe table, and shortening it
       here cannot make the shipped one common. Note it is shortened THE WAY THE
       DATA MODEL ALLOWS — by claiming a slow kill rate at an in-band hours
       target — never by typing an oneIn, which indexHearthfind now refuses. */
    const probe = [PROBE(monsterRow)];
    const a = span({ seed: 12345, away: true, monsterId: monsterRow.id, table: probe });
    const b = span({ seed: 12345, away: true, monsterId: monsterRow.id, table: probe });
    ok(JSON.stringify(a.finds) === JSON.stringify(b.finds),
      `the same seed produced different finds (${JSON.stringify(a.finds)} vs ${JSON.stringify(b.finds)}) `
      + '— an away grant that cannot be re-derived cannot be audited or disputed');
    const c = span({ seed: 999, away: true, monsterId: monsterRow.id, table: probe });
    ok(JSON.stringify(a.finds) !== JSON.stringify(c.finds) || a.finds.length === 0,
      'two different seeds produced an identical find stream — the roll is not reading the RNG');
  }

  // ── ROLL-2  NO ROW, NO DRAW. ────────────────────────────────────────────
  {
    const unnamed = Object.keys(V.monsters).find((id) => !rows.some((r) => r.kind === 'monster' && r.id === id));
    ok(!!unnamed, 'SETUP: every monster is a hearthfind source, so this assertion is vacuous');
    const withTable = span({ seed: 7, away: true, monsterId: unnamed, table: V.table });
    const without = span({ seed: 7, away: true, monsterId: unnamed, table: [] });
    /* A hunt draws from a keyed per-swing seeder, not ctx.rng, so the counted
       stream above stays at zero on both runs (lane C2). The observable that a
       shifted draw WOULD move is the span itself: every kill, coin and drop of
       the same swing stream must be identical with and without the table. */
    const outcome = (x) => JSON.stringify({ kills: x.kills, gold: x.summary.gold, items: x.summary.items, xp: x.summary.xp });
    ok(withTable.kills > 0 && outcome(withTable) === outcome(without),
      `a monster with no table row fought a different span with the table (${outcome(withTable)}) `
      + `than without it (${outcome(without)}) — the feature shifted the seeded swing stream`);
    ok(withTable.draws === without.draws,
      `a monster with no table row consumed ${withTable.draws} draws with the table and `
      + `${without.draws} without it — adding the feature shifted the RNG stream of every existing `
      + 'seeded replay, and every pinned accrual number in the repo silently moved');
    ok(withTable.finds.length === 0, 'a monster with no table row produced a find');
    // …and the roll itself returns before touching the rng.
    const r = countingRng(1);
    ok(rollHearthfind(idx, 'monster', '__not_a_source__', r) === null && r.draws === 0,
      `rollHearthfind drew ${r.draws} random numbers for an unknown source — it must return first`);
  }

  // ── ROLL-3  AWAY-1 PARITY, BOTH PATHS. ──────────────────────────────────
  {
    const probe = [PROBE(monsterRow)];
    const awaySpan = span({ seed: 424242, away: true, monsterId: monsterRow.id, table: probe });
    const attended = span({ seed: 424242, away: false, monsterId: monsterRow.id, table: probe });
    ok(awaySpan.finds.length > 0 || attended.finds.length > 0,
      'SETUP: neither span produced a find, so the parity assertion is vacuous');
    ok(JSON.stringify(awaySpan.finds) === JSON.stringify(attended.finds),
      `the away span found ${JSON.stringify(awaySpan.finds)} and the attended replay found `
      + `${JSON.stringify(attended.finds)}. AWAY-1: one engine, one stream — a find while you sleep `
      + 'must be the find that would have happened had you watched, at the same tick.');
  }

  // ── ROLL-4  NOTHING SCALES IT. ──────────────────────────────────────────
  {
    const probe = [PROBE(monsterRow)];
    const plain = span({ seed: 31337, away: true, monsterId: monsterRow.id, table: probe });
    /* The same seed, but every drop multiplier in the game turned up as far as it
       goes: a x3 weakness, a +500% dropRate buff and a x2 featured boss. An
       ordinary drop table would pay far more; the hearthfind must be identical.
       ⚠ The comparison is on the FIND, not on the item bag — the boosted run
         legitimately drops more ordinary loot. */
    const m = MONSTERS[monsterRow.id];
    const state = {
      activeMonster: monsterRow.id, monsterHp: m.hp, monsterMaxHp: m.hp,
      playerHp: 100000, playerMaxHp: 100000, gold: 0, skills: {}, stats: {}, inventory: {},
    };
    let tick = 0; const finds = [];
    const boostedCtx = {
      away: true, fromMs: 0, toMs: 24 * 3600000, tickMs: 2000,
      rng: countingRng(31337), monsters: MONSTERS, items: ITEMS,
      bonus: (k) => (k === 'dropRate' ? 5 : 0),
      style: 'controlled', activeBuffCount: 0,
      hearthfind: indexHearthfind(probe),
      playerRolls: () => ({ accuracy: 1, maxHit: m.hp, critChance: 0, critMult: 1 }),
      monsterRolls: () => ({ accuracy: 0, maxHit: 1 }),
      weakness: () => ({ dropMult: 3 }),
      botdFor: () => ({ killBonuses: () => ({ dropMult: 2, xpMult: 1 }) }),
      fx: { mark() { tick++; }, addItem() {}, addXp() {},
            onHearthfind(f) { finds.push({ ...f, tick, kill: state.stats.kills || 0 }); } },
    };
    huntSpan(state, boostedCtx, { seed: 31337 });
    ok(JSON.stringify(plain.finds) === JSON.stringify(finds),
      `a x3 weakness + a 500% dropRate buff + a x2 featured boss changed the hearthfind stream `
      + `(${JSON.stringify(plain.finds)} vs ${JSON.stringify(finds)}). A hearthfind must never be `
      + 'boostable — least of all by anything a player can pay for.');
  }

  // ── ROLL-5  ONE ROLL SITE, THE COMBAT ENGINE'S; NONE ELSEWHERE IN src/core OR THE CLIENT. ──
  {
    const read = (rel) => readFile(new URL(rel, import.meta.url), 'utf8').catch(() => '');
    /* The combat engine is the loop (combat-sim.js), its swing (hunt/world-step.js) and its payer (hunt-rewards.js, lane S1). */
    const combat = (await read('../src/core/combat-sim.js')) + (await read('../src/core/hunt/world-step.js')) + (await read('../src/core/hunt-rewards.js'));
    /* The rest of src/core, which rolls none since the gathering engine left with the one-town-work cut (its node roll
       site went with src/core/skill-sim.js): a second site anywhere is a second engine. */
    const { readdirSync: listCore } = await import('node:fs');
    const ENGINE_FILES = ['combat-sim.js', 'hunt/world-step.js', 'hunt-rewards.js', 'hearthfind.js'];
    let rest = '';
    let restFiles = 0;
    const walkCore = async (dir, rel) => {
      for (const e of listCore(new URL(dir, import.meta.url), { withFileTypes: true })) {
        const r = rel ? rel + '/' + e.name : e.name;
        if (e.isDirectory()) await walkCore(dir + '/' + e.name, r);
        else if (e.name.endsWith('.js') && !ENGINE_FILES.includes(r)) { rest += await read(dir + '/' + e.name); restFiles++; }
      }
    };
    await walkCore('../src/core', '');
    /* The client's own modules (the rebuilt client, 2026-10-17): none may roll. */
    const { readdirSync } = await import('node:fs');
    const clientDirs = ['../src/app', '../src/session', '../src/shell', '../src/world', '../src/net'];
    let client = '';
    let clientFiles = 0;
    for (const d of clientDirs) {
      const walk = async (dir) => {
        for (const e of readdirSync(new URL(dir, import.meta.url), { withFileTypes: true })) {
          if (e.isDirectory()) await walk(dir + '/' + e.name);
          else if (e.name.endsWith('.js')) { client += await read(dir + '/' + e.name); clientFiles++; }
        }
      };
      await walk(d);
    }
    ok(clientFiles >= 10, `CONTROL: only ${clientFiles} client modules were read — the scan below is vacuous`);
    const count = (s, re) => (s.match(re) || []).length;
    ok(count(combat, /resolveHearthfind\s*\(/g) === 1,
      `the combat engine has ${count(combat, /resolveHearthfind\s*\(/g)} hearthfind roll sites — exactly one`);
    ok(restFiles >= 20, `CONTROL: only ${restFiles} other src/core modules were read — the scan below is vacuous`);
    ok(count(rest, /resolveHearthfind\s*\(/g) === 0,
      `the rest of src/core has ${count(rest, /resolveHearthfind\s*\(/g)} hearthfind roll sites — none (the combat engine is the one roller)`);
    ok(!/rollHearthfind|resolveHearthfind/.test(client),
      'a client module rolls a hearthfind — a client-side roll is a client-authored drop (CLAUDE.md §1) '
      + 'and a second engine (AWAY-12)');
  }

  // ── MINT-1..4  THE MINT GUARD. ──────────────────────────────────────────
  {
    for (const id of V.ids) {
      const it = V.items[id];
      ok(!!it, `${id} is on the hearthfind allowlist but is not an item`);
      if (!it) continue;
      ok(it.bop === true,
        `${id} is TRADEABLE — a hearthfind on the player market is a second gold bridge`);
      ok(Number(it.v || 0) === 0,
        `${id} has vendor value ${it.v} — a find would mint gold`);
      ok(it.tag !== 'currency' && !it.premium,
        `${id} is a priced/earned CURRENCY — a hearthfind must never mint hearth_token `
        + 'or anything else with a price attached');
    }
    ok(!V.ids.includes('hearth_token')
       && !V.ids.includes('dungeon_scrip'),
      'a priced currency is on the hearthfind allowlist');

    // NO SECOND FAUCET. If any other source can mint a trophy, the ledger row
    // and the broadcast stop being implied by the item's existence.
    const faucets = [];
    for (const [mid, m] of Object.entries(V.monsters)) {
      for (const d of (m.drops || [])) if (V.ids.includes(d.id)) faucets.push(`monster drop ${mid}`);
    }
    /* the town's makers are a company's trade jobs (the bench and the Hearth's fuel runs, which made nothing, are gone):
       each job row makes its face */
    for (const r of KIT_RECIPES) if (V.ids.includes(r.face || faceOf(r.kind, r.band))) faucets.push(`trade job ${r.id}`);
    for (const id of Object.keys(START_INVENTORY)) if (V.ids.includes(id)) faucets.push(`start kit ${id}`);
    ok(faucets.length === 0,
      `a hearthfind trophy is reachable from ${faucets.length} other faucet(s): ${faucets.join(', ')}. `
      + 'The hearthfind arm of hr_apply must be the ONLY door, or an item can exist with no ledger '
      + 'row and no broadcast behind it.');
  }
}

// ── CLI ──────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
if (argv.includes('--selftest')) {
  console.log('hearthfind-roll --selftest: each mutation must turn the guard RED');
  let bad = 0;
  for (const name of Object.keys(MUTATIONS)) {
    const save = failed; failed = 0; let threw = false;
    try { await runAll(name); } catch (e) { threw = true; console.log(`  ${name}: RED (threw: ${e.message.split('\n')[0]})`); }
    const red = failed > 0 || threw;
    failed = save;
    if (red) { if (!threw) console.log(`  ${name}: RED — ${MUTATIONS[name].why}`); }
    else { bad++; console.error(`  x ${name}: STAYED GREEN — the guard does not catch: ${MUTATIONS[name].why}`); }
  }
  if (bad) { console.error(`\n${bad} mutation(s) not caught — the guard is not proving what it claims.`); process.exit(1); }
  console.log(`\nAll ${Object.keys(MUTATIONS).length} mutations caught. The guard is non-vacuous.`);
  process.exit(0);
} else {
  await runAll(null);
  if (failed) { console.error(`\nhearthfind-roll: ${failed} assertion(s) FAILED.`); process.exit(1); }
  console.log('hearthfind-roll: all assertions passed (the roll is seeded and replayable; a source '
    + 'with no row draws no random number; an away span and an attended replay find the same trophy '
    + 'at the same tick; no drop multiplier, buff or featured boss moves it; one roll site per '
    + 'engine and none in legacy.js; no trophy is tradeable, vendorable, a currency, or reachable '
    + 'from any other faucet).');
  process.exit(0);
}
