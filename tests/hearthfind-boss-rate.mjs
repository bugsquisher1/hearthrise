// ════════════════════════════════════════════════════════════════════════
// tests/hearthfind-boss-rate.mjs — THE MEASUREMENT BEHIND THE ODDS.
//
// WHY THIS FILE EXISTS, stated as the defect it prevents.
//
// The Designer's ruling (2026-09-08 §4) authors a hearthfind as EXPECTED HOURS
// at its source and lets the build derive the per-roll denominator:
//
//     bosses  oneIn = round( killsPerHour x hours )
//
// (A gathering node's rate was a fact in src/data/gathering.js; its rows left with
// the one-town-work cut, 09-crafting.md 4.17.) `killsPerHour` is a number somebody
// wrote down. The ruling's own table was drafted against "~144 kills/h at a
// ~25 s kill+respawn" and asked for it to be MEASURED — because if that number
// is wrong, every downstream guard still passes. The migration's §4 self-check
// asserts expected_hours ∈ [100,400]; expected_hours is oneIn / killsPerHour
// and oneIn is round(killsPerHour x hours), so the band is TRUE BY CONSTRUCTION
// whatever killsPerHour says. A killsPerHour of 1,000 would sail through the
// generator, the engine index, the CHECK constraint and the §4 self-check, and
// quietly make the boss trophies ~9x rarer than ruled.
//
// So THIS is the guard that makes the hours band mean anything: it re-measures
// the kill rate with the ONE engine and demands the pinned number match.
//
// THE MEASUREMENT (stated in full so it is reproducible and arguable):
//   · simulateSpan — the same function the live 2.4 s tick and hr-accrue's away
//     replay both run (AWAY-12 forbids a second engine).
//   · ONE HOUR, fixed seed 20260908, no buffs, no Boss-of-the-Day, no featured
//     multiplier, no ammo.
//   · The character is the CEILING of the intended band: attack / strength /
//     defence / hitpoints at level 90, and the tier-8 loadout (dragonfang_pike,
//     slagheart_platebody, choirbone_gauntlets, wyrmgilt_mantle) — swing
//     interval 2,328 ms.
//   · FED: auto-eat restores to full below half health, so the hour measures
//     combat throughput and not starvation. Unfed, the same hour is 4–6 deaths
//     and 1–22 kills, which is a measurement of the food supply, not the fight.
//   · STYLE BALANCED, set on the hero (the fixture fights as the tank). The pins
//     were measured on the tank's old default, Balanced; when the tank's default
//     became Defensive (rule-subjects.js ROLE_DEFAULTS, 2026-12-22) the same hour
//     fell to 126 / 151 / 103 with no change to the fight itself (Defensive deals
//     900 permille). A role default is not the measurement, so the style is named.
//     For the Designer: Offensive reaches 155 / 184 / 127 on this kit, about 9%
//     shorter hours than ruled, all still inside the band.
//
//   ⚠ THE CEILING IS THE SAFE DIRECTION. A slower or worse-geared character
//     kills less often, so their real expected hours are LONGER than the
//     authored target. `hours` is therefore the best case anybody can reach —
//     never a promise made to the median player.
//
// Run GREEN:  node tests/hearthfind-boss-rate.mjs
// Prove RED:  node tests/hearthfind-boss-rate.mjs --selftest
//
// NO ?v= on the imports (this is tests/**, not a browser module — b332).
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job economy-selftests-4, step "Hearthfind - the boss kill rate IS what the one engine does"):
//  THE MEASUREMENT BEHIND THE ODDS (Designer ruling 2026-09-08 SS4).
//  A hearthfind is authored as EXPECTED HOURS at its source and the build
//  derives the per-roll denominator: nodes from the node's own `ms`, bosses
//  from a MEASURED kills/hour. For a node that is self-checking; for a boss
//  it is a number somebody wrote down -- and every other guard in the repo
//  still passes if it is wrong, because expected_hours is oneIn/killsPerHour
//  and oneIn is round(killsPerHour x hours), i.e. the band is true by
//  construction whatever the rate says. This step re-measures the rate with
//  the ONE engine (simulateSpan, 1 h, fixed seed, the tier-8 level-90 band
//  character, fed) and demands the pinned number match EXACTLY, so a combat
//  balance change that moves the kill rate turns this red instead of
//  silently retuning the rarest event in the game. It also enforces the
//  ruling's BOSSES-ONLY rule on combat sources (the cut goblin row).
//  4 mutations + a clean-tree negative control, no credentials, no DB.
// ════════════════════════════════════════════════════════════════════════

import { HEARTHFIND_TABLE, HEARTHFIND_HOURS_MIN, HEARTHFIND_HOURS_MAX } from '../src/data/hearthfind.js';
import { deriveOneIn, derivedHours, HEARTHFIND_ROLLED_KINDS } from '../src/core/hearthfind.js';
import { huntSpan } from './hunt-fixture.mjs';
import { createRng } from '../src/core/rng.js';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';
import {
  playerCombatRolls, weaknessInfo, equipmentStats,
  COMBAT_BALANCE, DEFAULT_PROFILE,
} from '../src/core/combat.js';
import { xpForLevel, skillXpForLevel, charXpForLevel } from '../src/core/xp.js';
import { vitalsOf } from '../src/core/vitals.js';

let failed = 0;
const ok = (cond, msg) => { if (!cond) { failed++; console.error(`  FAIL  ${msg}`); } };

/* THE BAND CHARACTER. Stated as data so the numbers in src/data/hearthfind.js
   can be reproduced by anyone who disagrees with them. */
const SEED = 20260908;
const LEVEL = 90;
/* The style the pins were measured on (header, STYLE): the hero's own pick, never its role's default. */
const STANCE = 'balanced';
const EQUIPMENT = Object.freeze({
  weapon: 'dragonfang_pike',
  body: 'slagheart_platebody',
  gloves: 'choirbone_gauntlets',
  cape: 'wyrmgilt_mantle',
});
/* THE KIT, FROZEN HERE (lane/named-pieces 2026-11-23): these four tier-8 pieces were never obtainable and were CUT from the catalogue
   (docs/design/redesign/28-named-pieces.md (d)). The pinned rates were measured on them, so the band character wears them as a test-local
   kit, row for row as they shipped, until the three Emberheart sources are re-measured on a kit a player can wear (they are
   `later` content: no open ground spawns them). Changing a number here changes what is measured. */
const KIT = Object.freeze({ ...ITEMS,
  dragonfang_pike: { n: 'Dragonfang Pike', type: 'weapon', slot: 'weapon', weaponType: 'sword', reqSkill: 'level', reqLv: 95, iL: 95, rarity: 'legendary', atkB: 48, strB: 46, critB: 0.06 },
  slagheart_platebody: { n: 'Slagheart Platebody', type: 'armor', slot: 'body', armourClass: 'plate', rarity: 'unique', tier: 8, reqSkill: 'level', reqLv: 88, iL: 88, defB: 120 },
  choirbone_gauntlets: { n: 'Choirbone Gauntlets', type: 'armor', slot: 'gloves', armourClass: 'plate', rarity: 'unique', tier: 8, reqSkill: 'level', reqLv: 88, iL: 88, defB: 31 },
  wyrmgilt_mantle: { n: 'Wyrmgilt Mantle', type: 'armor', slot: 'cape', steadyPm: 285, rarity: 'unique', tier: 8, reqSkill: 'level', reqLv: 88, iL: 88, atkB: 6 },
});

function measure(monsterId) {
  const m = MONSTERS[monsterId];
  if (!m) return null;
  /* Level 90 with Melee and Defense at it (core rebuild: no Attack/Strength/Hitpoints). */
  const skills = { melee: skillXpForLevel('melee', LEVEL), defense: skillXpForLevel('defense', LEVEL) };
  /* NO WEAPON TYPE, ON PURPOSE: the hours are ruled for a weapon the boss neither fears nor resists. Since 2026-12-23 a type counts on every
     hit both ways and the dragon resists Swords, so this pike's own type read 92 kills an hour (229 h) and a Bow, its weakness, 165 (128 h):
     both inside the ruling's 100 to 400, and neither is the rate the odds are cut from. */
  const eq = { ...equipmentStats(EQUIPMENT, KIT), weaponType: 'neutral' };
  /* The hunt engine's ONE interval (accrual.js accrueHunt): gear and style no
     longer move a hunt's swing (Tyler 2026-10-14, MDR §2). */
  const tickMs = COMBAT_BALANCE.tickMs;
  const HERO_HP = vitalsOf({ levelXp: charXpForLevel(LEVEL), skills, equipment: EQUIPMENT, items: KIT }).maxHp;
  const state = {
    activeMonster: monsterId, monsterHp: m.hp, monsterMaxHp: m.hp,
    /* The core rebuild: max HP is DERIVED from the Level and the armour worn (src/core/vitals.js), never typed
       (the old 990 was the 99-Hitpoints-era pool, a tenth of a Level 90's). */
    playerHp: HERO_HP, playerMaxHp: HERO_HP, levelXp: charXpForLevel(LEVEL),
    gold: 0, skills, stats: {}, inventory: {},
  };
  const ctx = {
    away: true, fromMs: 0, toMs: 3600000, tickMs,
    rng: createRng(SEED), monsters: MONSTERS, items: KIT,
    bonus: () => 0, family: 'sword', activeBuffCount: 0,
    playerRolls: (mm) => playerCombatRolls(mm, {
      eq, equipment: EQUIPMENT, items: KIT, skills, bonus: () => 0,
      profile: DEFAULT_PROFILE,
    }),
    weakness: (mm) => weaknessInfo(mm, eq),
    botdFor: () => ({ killBonuses: () => ({ dropMult: 1, xpMult: 1 }) }),
    /* FED. The only fx handler: heal to full below half. Deliberately not a
       food item — this measures the fight, not the larder. */
    fx: {
      autoEat() {
        if (state.playerHp < state.playerMaxHp * 0.5) { state.playerHp = state.playerMaxHp; return true; }
        return false;
      },
    },
  };
  /* Lane C2: a fight is a hunt session — a training hunt on the one monster,
     no respawn wait (the fight-to-fight rate the pointer engine measured), a
     deep bag behind the default heal slot. */
  const out = huntSpan(state, ctx, { seed: SEED, fromMs: 0, food: 'cooked_shark', foodQty: 100000, pull: { size: 1, respawnMs: 0 },
    options: { stance: STANCE } });
  return { kills: out.kills, deaths: out.deaths, tickMs, hp: m.hp, boss: !!m.boss };
}

function runAll(mutTable) {
  const table = mutTable || HEARTHFIND_TABLE;
  const lines = [];
  for (const row of table) {
    if (row.kind === 'monster') {
      const got = measure(row.id);
      ok(!!got, `${row.id} is not a monster`);
      if (!got) continue;
      ok(got.boss, `${row.id} is a hearthfind combat source but is not a boss (ruling §2)`);
      /* EXACT, not a tolerance. The measurement is deterministic (fixed seed,
         fixed loadout, one engine), so any difference is a real change in the
         combat model — which is exactly the event this guard exists to surface.
         A tolerance here would be a licence for the rate to drift. */
      ok(got.kills === row.killsPerHour,
        `${row.id}: the engine now kills ${got.kills}/h but src/data/hearthfind.js is pinned to `
        + `${row.killsPerHour}/h. Combat balance moved, so the derived odds moved with it: at the `
        + `pinned rate this source is 1 in ${deriveOneIn(row)}, at the measured rate it is `
        + `1 in ${Math.round(got.kills * row.hours)} — i.e. ${(got.kills ? (deriveOneIn(row) / got.kills) : 0).toFixed(0)} `
        + `expected hours instead of the ruled ${row.hours}. Re-measure, update the pin, and take `
        + 'it back to the Designer if the new hours leave the band.');
      ok(got.deaths === 0,
        `${row.id}: the measurement hour contained ${got.deaths} death(s) — a rate measured through `
        + 'recovery time is a measurement of the recovery ladder, not of the kill rate');
      lines.push(`  ${row.id.padEnd(12)} measured ${String(got.kills).padStart(4)}/h  `
        + `pinned ${String(row.killsPerHour).padStart(4)}/h  ${row.hours} h → 1 in ${deriveOneIn(row)}`);
    } else {
      ok(HEARTHFIND_ROLLED_KINDS.includes(row.kind),
        `${row.kind}:${row.id} has no roll site in the engine, so no rate can be measured for it`);
      continue;
    }

    /* THE BAND, on the number that is actually stored. Restated here rather
       than delegated, because this file is the only reader that has just
       PROVEN the rate the band divides by. */
    const hrs = derivedHours(row, deriveOneIn(row));
    ok(hrs >= HEARTHFIND_HOURS_MIN - 1 && hrs <= HEARTHFIND_HOURS_MAX + 1,
      `${row.kind}:${row.id} derives ${hrs.toFixed(1)} expected hours, outside the `
      + `[${HEARTHFIND_HOURS_MIN}, ${HEARTHFIND_HOURS_MAX}] band`);
  }
  return lines;
}

/* ── THE MUTATION PROOF. A pinned rate that no longer matches the engine is
      the ENTIRE point of this file, so that is what the mutations plant. ── */
const MUTATIONS = {
  rate_inflated: {
    why: 'a boss killsPerHour is inflated to 1,000 — every other guard in the repo still passes '
       + '(the hours band is true by construction) while the trophy silently becomes ~9x rarer '
       + 'than the Designer ruled',
    table: () => HEARTHFIND_TABLE.map((r) => (r.kind === 'monster' ? { ...r, killsPerHour: 1000 } : r)),
  },
  rate_deflated: {
    why: 'a boss killsPerHour is cut to 10 — the trophy becomes ~9x MORE common than ruled, which '
       + 'is the direction that devalues the rarest moment in the game',
    table: () => HEARTHFIND_TABLE.map((r) => (r.kind === 'monster' ? { ...r, killsPerHour: 10 } : r)),
  },
  drifted_by_one: {
    why: 'a pinned rate is off by a single kill per hour — the failure mode this guard is really '
       + 'for is a combat-balance change nobody connected to the odds, and that arrives one kill '
       + 'at a time, not as a round number',
    table: () => HEARTHFIND_TABLE.map((r) => (r.kind === 'monster' ? { ...r, killsPerHour: r.killsPerHour + 1 } : r)),
  },
  non_boss_source: {
    why: 'a non-boss monster is added as a combat source (the cut goblin row) — a starter mob dies '
       + 'an order of magnitude faster than a boss, so it becomes the fastest hearthfind farm in '
       + 'the game at any oneIn a designer picks',
    table: () => [...HEARTHFIND_TABLE,
      { kind: 'monster', id: 'goblin', item: 'emberheart', hours: 250, killsPerHour: 400 }],
  },
};

const argv = process.argv.slice(2);
if (argv.includes('--selftest')) {
  console.log('hearthfind-boss-rate --selftest: each mutation must turn the guard RED');
  let bad = 0;
  for (const name of Object.keys(MUTATIONS)) {
    const save = failed; failed = 0; let threw = false;
    try { runAll(MUTATIONS[name].table()); } catch (e) { threw = true; }
    const red = failed > 0 || threw;
    failed = save;
    if (red) console.log(`  ${name}: RED — ${MUTATIONS[name].why}`);
    else { bad++; console.error(`  x ${name}: STAYED GREEN — the guard does not catch: ${MUTATIONS[name].why}`); }
  }
  /* THE NEGATIVE CONTROL. A guard that reports RED on everything proves
     nothing; the unmutated table must be GREEN in the same process. */
  const save = failed; failed = 0;
  runAll(null);
  const cleanRed = failed > 0;
  failed = save;
  if (cleanRed) { console.error('  x clean tree: RED — the guard fails on unmutated data'); bad++; }
  else console.log('  clean tree: GREEN (negative control)');
  if (bad) { console.error(`\n${bad} mutation(s) not caught.`); process.exit(1); }
  console.log(`\nAll ${Object.keys(MUTATIONS).length} mutations caught. The guard is non-vacuous.`);
  process.exit(0);
}

const lines = runAll(null);
if (failed) { console.error(`\nhearthfind-boss-rate: ${failed} assertion(s) FAILED.`); process.exit(1); }
console.log('hearthfind-boss-rate: the pinned rates ARE what the one engine does\n'
  + `  (simulateSpan, 1 h, seed ${SEED}, level ${LEVEL}, ${Object.values(EQUIPMENT).join(' + ')}, ${STANCE}, fed)\n`
  + lines.join('\n'));
process.exit(0);
