// tests/hunt-core/trait-rules.mjs — A WORN TRAIT IN THE FIGHT: every one of the 40 rows plays its rule, live in v0.3.0 (lane/traits-in-engine,
// systems, 2026-11-23; src/core/hunt/trait-rules.js, src/data/traits.js, 12-targets.md section 8, 19-power-ledger.md row 5). Run by run-all.mjs.
//
//   worn-list        the list the engine plays: an unknown id, a rank outside 1 to 3 and a Trait past its slot's pieces dropped; the key
//                    rule keeps the larger (the rank, then the party-wide one, then the lower number); heroSetup carries it, none with none
//   every-trait      EVERY ROW PLAYS (the switch on): each Trait at rank 3 moves its hero's conditional steps in its channel by exactly
//                    traitSteps[2] (a trade: offense + tradeSteps[2], defense - traitSteps[2]) on a blow or heal where its `when` holds, and by
//                    0 where it fails, a move-narrowed Trait by 0 on another kind of move; a row with no scenario here is red
//   families         a party Trait reaches a living ally (once a party, two wearers or not) and never a monster or a dead wearer's ally;
//                    the key rule on one hero; the gear slice's cap holds three rank 3 Traits at once to 20 and never clamps a trade's
//                    cost; a running-low Trait counts only on a hunt started with its floor; a heal Trait reads the heal's own target
//   real-settle      THE BOTH PATHS (CLAUDE.md section 4): a Muster four wearing one Trait of each family on the real settle names every
//                    family on its events (`tr`), plays a different hunt from the same four with none, and settles the same in 10-minute
//                    and 100-second windows (a closed hunt and a viewed one)
//   view-names       every Trait id is named by src/render/source-names.js; the combat log says a `tr` event's Traits by name, never by id
//   lab-kits         the Lab's Rare and Very Rare kits (tools/balance-program/trait-kits.mjs) are wearable: rank III, one a key, each slot
//                    within the room the worn kit gives (no shield Trait beside a two-hander); lucky only the seat's own; the census covers
//                    all 40 in wearable sets; a theory wears a party-wide key once a party
//   keepers          a Keeper of the Tower or the Catacombs is a boss to every Trait that says so, an ordinary monster is not: on the blow, and
//                    on a real climb from a landing
//   live             (lane/traits-live, 2026-12-05) GEAR_STEPS.traitsLive is true (1136-arm-traits.sql lights the server's trait_pieces:
//                    red if it goes back off) and no src or server file but the engine's three readers and the settle's read names
//                    `wornTraits` (only the server's own read hands a hero a worn Trait); a hero with none writes no field and its rows
//                    come back untouched (a hero who wears none plays as before: engine-parity holds with no re-pin)
//
// mutant-anchors: src/core/hunt/trait-rules.js src/core/hunt/amount.js src/core/hunt/damage.js src/core/hunt/abilities.js src/core/hunt/heal-rules.js src/core/hunt-spawn.js src/core/member.js src/core/combat-sim.js src/render/source-names.js src/hunt-view/combat-log.js src/data/gear-steps.js src/data/bosses.js src/data/traits.js tools/balance-program/trait-kits.mjs supabase/functions/hr-accrue/hunt-settle.js supabase/functions/hr-accrue/accrue-hunt.js
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { loadCore, plant, makeReport, ROOT, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
async function load(root) {
  const M = await loadCore(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.TRR = await imp('src/core/hunt/trait-rules.js');
  M.A = await imp('src/core/hunt/amount.js');
  M.GS = await imp('src/data/gear-steps.js');
  /* the view (only where the planted tree carries it: the view's mutants plant its import graph) */
  M.SN = existsSync(join(root, 'src/hunt-view/combat-log.js')) ? await imp('src/render/source-names.js') : null;
  M.LOG = M.SN ? await imp('src/hunt-view/combat-log.js') : null;
  return M;
}

const G = 'muster_barrows';
/* an rng that draws its lowest and lands no chance */
const LOW = Object.freeze({ chance: () => false, int: (a) => a });
const RANK = 3;
let nextId = 100;
/* a hero at Level 60 in Muster's kit, standing at (x, 5) */
const heroU = (role, o = {}) => ({ side: 'hero', id: nextId++, kind: role, role, alive: true, heroLv: 60, gearPm: 60000, armorGearPm: 60000, wardPm: 60000,
  skillGapPm: 0, blowBp: 740, hp: 1000, maxHp: 1000, mana: 500, maxMana: 500, x: 5, y: 5, statuses: [], ...o });
const monU = (kind, o = {}) => ({ side: 'mon', id: nextId++, kind, alive: true, hp: 500, maxHp: 500, x: 6, y: 5, statuses: [], ...o });
const pctHp = (u, p) => { u.hp = Math.round((u.maxHp * p) / 100); };
const pctMana = (u, p) => { u.mana = Math.round((u.maxMana * p) / 100); };
/* a percent on each side of `op value` (a holding one, a failing one) */
const sides = (op, v) => ({ lt: [v - 10, v + 10], lte: [v, v + 10], gt: [v + 5, v - 10], gte: [v, v - 10], eq: [v, v + 10], ne: [v + 10, v] })[op];

/*
 * THE SCENE ONE TRAIT IS READ IN: the wearer (its `best` seat), a party (tank, healer, a third), a monster, and the blow's or heal's context;
 * `set(holds)` puts the world in a state where its `when` holds (true) or fails (false). One builder a metric: a Trait on a metric with no
 * builder here is red (every-trait), so a new condition is played before it ships.
 */
function scene(M, id) {
  const t = M.GS.TRAITS[id];
  const w = heroU(t.best.seat);
  const tank = t.best.seat === 'tank' ? w : heroU('tank'), healer = t.best.seat === 'healer' ? w : heroU('healer');
  const third = heroU(t.best.seat === 'ranger' ? 'mage' : 'ranger');
  const party = [...new Set([w, tank, healer, third])];
  const mon = monU('barrow_pikeman');
  const s = { t, w, party, mon, to: null, el: 1000, tag: { id: 'basic' }, h: { hs: { bag: {} }, ammo: null }, extra: [] };
  /* the move it is narrowed to (or a plain blow): the right one, and one of another kind for the narrowed check */
  const MOVE = { area: { id: 'fireball', area: 1 }, spell: { id: 'frost_lance' }, ranged: { id: 'basic' } };
  if (t.move === 'ranged' && w.role !== 'ranger') return { err: id + ': a ranged Trait sized on a seat that does not shoot' };
  if (t.move) s.tag = { ...MOVE[t.move] };
  /* (a caster's basic is a spell: it spends mana and trains Magic, so the move of another kind for a spell Trait is a weapon strike) */
  s.wrongMove = t.move === 'area' ? { id: 'frost_lance' } : t.move === 'spell' ? { id: 'power_strike' } : t.move === 'ranged' ? { id: 'frost_lance' } : null;
  const c = t.when;
  const B = {
    self_hp_pct: (on) => pctHp(w, sides(c.op, c.value)[on ? 0 : 1]),
    self_mana_pct: (on) => pctMana(w, sides(c.op, c.value)[on ? 0 : 1]),
    party_hp_pct: (on) => { for (const u of party) pctHp(u, sides(c.op, c.value)[on ? 0 : 1]); },
    ally_mana_pct: (on) => pctMana(c.subject === 'healer' ? healer : c.subject === 'tank' ? tank : w, sides(c.op, c.value)[on ? 0 : 1]),
    ally_hp_pct: (on) => {
      const who = c.subject === 'tank' ? tank : c.subject === 'healer' ? healer : third;
      pctHp(who, sides(c.op, c.value)[on ? 0 : 1]);
      /* a heal reads its own target: failing, the target is high while ANOTHER hero is low (the bar's 'lowest' would hold) */
      if (t.raises === 'heal') { s.to = who; if (!on) pctHp(w === who ? third : w, sides(c.op, c.value)[0]); }
    },
    allies_below: (on) => {
      const under = Number(String(c.subject).slice(6));
      /* the count that holds (and one that fails) of the party's heroes under `under`% */
      const want = c.op === 'eq' ? (on ? c.value : c.value + 1) : c.op === 'gte' ? (on ? c.value : c.value - 1) : null;
      if (want === null) return;
      party.forEach((u, i) => pctHp(u, i < want ? under - 10 : 100));
    },
    enemy_casting: (on) => {
      /* `eq 0` (Clear Head) holds on a quiet pack and fails on one caster */
      const n = c.op === 'eq' && c.value === 0 ? (on ? 0 : 1) : on ? c.value : 0;
      for (let i = 0; i < n; i++) s.extra.push(monU('barrow_pikeman', { cast: { kind: 'group', x: 0, y: 0 } }));
    },
    enemies_in_aoe: (on) => { s.tag = { ...s.tag, area: on ? c.value : c.value - 2 }; },
    target_weak: (on) => { s.el = on ? 1250 : 1000; },
    target_resists: (on) => { s.el = on ? 750 : 1000; },
    target_is_boss: (on) => { s.mon = monU(on ? 'captain_hask' : 'barrow_pikeman'); },
    /* the hero's own target (conditions.js foeTarget): the monster in the scene, fresh or worn down (12-targets 8.4: First Rank, Early Start) */
    target_hp_pct: (on) => { s.w.target = s.mon.id; pctHp(s.mon, sides(c.op, c.value)[on ? 0 : 1]); },
    /* a move still winding up on the hero's own target (conditions.js): no Trait since Ash Walker's 2026-12-23, kept for the next one */
    target_winding_up: (on) => { s.w.target = s.mon.id; s.mon.cast = on ? { left: 500 } : null; },
    /* the hero's last ability, on any lane, or another one: Liquor Soak */
    last_move: (on) => { s.w.lastMove = { any: on ? c.value : 'power_strike' }; },
    /* a ranger's mark still running on the hero's own target: Hayloft */
    target_marked: (on) => { s.w.target = s.mon.id; s.mon.markPm = on ? 100 : 0; s.mon.markUntil = on ? 1000 : 0; },
    target_stacks: (on) => { s.mon.statuses = Array.from({ length: on ? c.value : c.value - 1 }, () => ({ s: c.subject })); },
    attackers: (on) => { for (let i = 0; i < (on ? c.value : c.value - 1); i++) s.extra.push(monU('barrow_pikeman', { target: w.id })); },
    /* a second hero in the front row (failing: every other hero stands behind) */
    front_pair: (on) => { third.row = on ? 'front' : 'back'; if (healer !== w) healer.row = 'back'; if (tank !== w) tank.row = 'back'; w.row = 'front'; },
    /* the wearer's own haul (failing: another hero's) */
    hauled: (on) => { s.mon.statuses = [{ s: 'hauled', src: on ? w.id : third.id }]; },
    shielded: (on) => { w.shield = on ? 40 : 0; w.shieldBy = tank.id; },
    /* (failing: a shell another hero cast) */
    own_shield: (on) => { w.shield = 40; w.shieldBy = on ? w.id : healer.id; },
    on_fire: (on) => { s.mon.statuses = on ? [{ s: 'burning' }] : []; },
    /* (failing: an ally on it too) */
    own_alone: (on) => { w.target = s.mon.id; tank.target = on ? null : s.mon.id; },
    in_fight: (on) => { s.phase = on ? 'fight' : 'walk'; s.mon.target = tank.id; },
    effect_missing: (on) => { s.mon.statuses = on ? [{ s: c.value }] : []; },
    item_qty: (on) => { s.h = { hs: { bag: { bronze_arrows: { loaded: 2 * c.value, left: on ? c.value : c.value + 20 } } }, ammo: 'bronze_arrows' }; },
  };
  if (!B[c.metric]) return { err: id + ': no scene for the condition ' + c.metric };
  s.set = (on) => { for (const u of party) { pctHp(u, 100); pctMana(u, 100); } s.extra = []; s.to = t.raises === 'heal' ? third : null; B[c.metric](on); };
  return s;
}

/* the hero's conditional steps in `channel` on one blow or heal in scene `s`, wearing `worn` (none: []) */
function condOf(M, s, channel, worn, tag) {
  M.TRR.syncTraits(s.w, worn.length ? { wornTraits: worn } : {});
  for (const u of s.party) if (u !== s.w) M.TRR.syncTraits(u, {});
  const inst = { world: { risk: 'steady', phase: s.phase, units: [...s.party, s.mon, ...s.extra] }, ground: { id: G }, monsters: s.rows || M.MONSTERS, tier: null,
    heroes: { [s.w.id]: s.h }, atMs: 0 };
  const tr = {};
  if (channel === 'offense') M.A.blowAmount(inst, { source: s.w, target: s.mon, mean: 1000, el: s.el, rng: LOW, critMult: 1.5, tag: tag || s.tag, trace: tr });
  else if (channel === 'defense') M.A.blowAmount(inst, { source: s.mon, target: s.w, mean: 100, el: 1000, rng: LOW, critMult: 1.5, trace: tr });
  else M.A.healAmount(inst, s.w, 1000, { rng: LOW, to: s.to, trace: tr });
  /* a defense row's steps come OFF the blow at the hero: read as what the hero gains */
  return channel === 'defense' ? -tr.cond : tr.cond;
}

const cases = {
  'worn-list': (M) => {
    const W = M.TRR.wornTraitsOf, T = M.GS.TRAITS;
    if (W([]) !== null || W(null) !== null || W([{ id: 'nope', rank: 1 }]) !== null) return 'an empty or unknown list was not none';
    if (W([{ id: 'last_file', rank: 0 }]) || W([{ id: 'last_file', rank: 4 }]) || W([{ id: 'last_file', rank: 1.5 }])) return 'a rank outside 1 to 3 was kept';
    const key = W([{ id: 'full_wick', rank: 2 }, { id: 'banked_coals', rank: 3 }]);
    if (!key || key.length !== 1 || key[0].id !== 'full_wick') return 'the key rule kept ' + JSON.stringify(key) + ', not the larger';
    const plain = W([{ id: 'early_start', rank: 2 }, { id: 'first_blast', rank: 3 }]);
    if (!plain || plain.length !== 1 || plain[0].id !== 'first_blast') return 'the key rule kept ' + JSON.stringify(plain) + ', not the higher rank';
    /* a hero's own Trait and its party-wide one of a key are both kept, whatever their ranks: its allies still get the second */
    for (const rank of [1, 2, 3]) {
      const both = W([{ id: 'stand_between', rank }, { id: 'banded_oath', rank: 1 }]);
      if (!both || both.map((x) => x.id).join() !== 'banded_oath,stand_between') return 'an own Trait at rank ' + rank + ' beside a party-wide one of its key kept ' + JSON.stringify(both);
    }
    const lower = W([{ id: 'first_blast', rank: 2 }, { id: 'scatter_the_pack', rank: 2 }]);
    if (!lower || lower[0].id !== 'scatter_the_pack') return 'a tie of one scope kept ' + JSON.stringify(lower) + ', not the lower number';
    /* ring Traits: two rings, three a Hearthforged piece = 6; a seventh is past the pieces */
    const rings = Object.keys(T).filter((id) => T[id].slot === 'ring').map((id) => ({ id, rank: 1 }));
    if (rings.length < 7) return 'CONTROL: ' + rings.length + ' ring Traits';
    const r = W(rings);
    if (!r || r.length !== 6) return rings.length + ' ring Traits kept ' + (r && r.length) + ', not the 6 two Hearthforged rings hold';
    const hs = M.spawn.heroSetup({ weaponType: 'shield', options: {}, bar: null, wornTraits: [{ id: 'last_file', rank: 2 }, { id: 'x', rank: 1 }] });
    if (!hs || !hs.wornTraits || hs.wornTraits.length !== 1 || hs.wornTraits[0].id !== 'last_file') return 'heroSetup carried ' + JSON.stringify(hs && hs.wornTraits);
    if ('wornTraits' in M.spawn.heroSetup({ weaponType: 'shield', options: {}, bar: null })) return 'heroSetup wrote a worn list nobody handed';
    return null;
  },
  'every-trait': (M) => {
    const T = M.GS.TRAITS, S = M.GS.GEAR_STEPS;
    if (Object.keys(T).length < 40) return 'CONTROL: ' + Object.keys(T).length + ' Traits';
    /* (a row that DOES something moves no step: tests/hunt-core/trait-acts.mjs plays each) */
    for (const id of Object.keys(T).filter((k) => !T[k].does)) {
      const s = scene(M, id);
      if (s.err) return s.err;
      const t = s.t, worn = [{ id, rank: RANK }];
      const want = t.trade ? { offense: M.GS.traitSizeOf(t).gain[RANK - 1], [t.trade === 'heal' ? 'heal' : 'defense']: -M.GS.traitSizeOf(t).steps[RANK - 1] } : { [t.raises]: M.GS.traitSizeOf(t).steps[RANK - 1] };
      for (const [ch, steps] of Object.entries(want)) {
        s.set(true);
        const on = condOf(M, s, ch, worn) - condOf(M, s, ch, []);
        if (Math.abs(on - steps) > 1e-9) return id + ' (' + t.when.metric + ') moved ' + ch + ' by ' + on + ' where it holds, not ' + steps;
        s.set(false);
        const off = condOf(M, s, ch, worn) - condOf(M, s, ch, []);
        if (off !== 0) return id + ' (' + t.when.metric + ') moved ' + ch + ' by ' + off + ' where it fails';
        if (s.wrongMove) {
          s.set(true);
          const other = condOf(M, s, ch, worn, s.wrongMove) - condOf(M, s, ch, [], s.wrongMove);
          if (other !== 0) return id + ' (a ' + t.move + ' Trait) moved ' + ch + ' by ' + other + ' on another kind of move';
        }
      }
    }
    return null;
  },
  /* A MONSTER WEAK TO THE WEAPON TYPE IN HAND ("Weak to: Hammers" on its card) is weak to the attack, with no element in the blow. Until
     2026-12-23 only an element counted, so Soft Scale never once held on a sword or a hammer. BOTH PATHS: on the real settle a hammer at
     Hask's Ford, every monster of which is weak to hammers, holds it on its basic attacks, the same viewed or closed (MEASURED: 152 of
     278 blows) */
  'weapon-weak': async (M) => {
    const s = scene(M, 'soft_scale'), worn = [{ id: 'soft_scale', rank: RANK }], want = M.GS.GEAR_STEPS.traitPower * M.GS.GEAR_STEPS.traitSteps[RANK - 1];
    s.set(false);
    const by = (tag) => condOf(M, s, 'offense', worn, tag) - condOf(M, s, 'offense', [], tag);
    if (by({ id: 'basic', answerPm: 1250 }) !== want) return 'Soft Scale moved a blow of the weapon type its target is weak to by ' + by({ id: 'basic', answerPm: 1250 }) + ', not ' + want;
    if (by({ id: 'basic', answerPm: 1000 }) !== 0 || by({ id: 'basic' }) !== 0) return 'Soft Scale held on a blow its target is not weak to';
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root);
    const go = (windowMs) => {
      let me = null, n = 0, held = 0;
      const r = P.run('hasks_ford', 46, ['tank', 'melee_dps', 'ranger', 'healer'], { spanMs: 600000, windowMs, secret: '-4611686018427387904', options: () => ({ risk: 'steady' }),
        traits: (role) => (role === 'melee_dps' ? worn : []),
        onWindow: (out) => {
          for (const m of out.members) if (m.key.split(':')[1] === 'melee_dps') me = m.hunt.unit_id;
          for (const e of out.events || []) if (e.type === 'dmg' && e.u === me) { n += 1; if (String(e.tr || '').split(',').includes('soft_scale')) held += 1; }
        } });
      return { n, held, sig: JSON.stringify({ t: r.totals, x: r.heroXp, n, held }) };
    };
    const closed = go(600000), viewed = go(100000);
    if (closed.n < 100) return 'CONTROL: the hammer landed only ' + closed.n + ' blows';
    if (!(closed.held >= 0.3 * closed.n)) return 'Soft Scale held on ' + closed.held + ' of a hammer\'s ' + closed.n + ' blows where every monster is weak to hammers, under 30%';
    if (closed.sig !== viewed.sig) return 'Soft Scale on a hammer settled in 10-minute and 100-second windows played two hunts';
    return null;
  },
  families: (M) => {
    const S = M.GS.GEAR_STEPS, R3 = S.traitPower * S.traitSteps[2];
    /* PARTY: Raised Colors on its wearer reaches the ranger, once with two wearers, never a monster, and not while its wearer is down */
    const s = scene(M, 'raised_colors');
    s.set(true);
    const ranger = s.party.find((u) => u.role === 'ranger');
    const asRanger = (wearers, dead) => {
      for (const u of s.party) M.TRR.syncTraits(u, wearers.includes(u) ? { wornTraits: [{ id: 'raised_colors', rank: 3 }] } : {});
      for (const u of wearers) u.alive = !dead;
      const inst = { world: { risk: 'steady', units: [...s.party, s.mon] }, ground: { id: G }, monsters: M.MONSTERS, tier: null, heroes: {}, atMs: 0 };
      const tr = {};
      M.A.blowAmount(inst, { source: ranger, target: s.mon, mean: 1000, el: 1000, rng: LOW, critMult: 1.5, tag: { id: 'basic' }, trace: tr });
      for (const u of wearers) u.alive = true;
      return tr.cond;
    };
    const none = asRanger([]);
    if (asRanger([s.w]) - none !== R3) return 'a party Trait on its wearer moved the ranger by ' + (asRanger([s.w]) - none) + ', not ' + R3;
    const two = s.party.filter((u) => u !== ranger).slice(0, 2);
    if (asRanger(two) - none !== R3) return 'two wearers of one party Trait counted ' + (asRanger(two) - none) + ' on an ally, not once';
    if (asRanger([s.w], true) !== none) return 'a party Trait reached an ally while its wearer was down';
    const rows = M.TRR.withTraits([], { world: { units: [...s.party, s.mon] }, heroes: {}, atMs: 0 }, s.mon, 'offense', { target: ranger, tag: null });
    if (rows.length) return 'a party Trait reached a monster';
    /* THEY ADD UP: three rank 3 offense Traits that all hold are three times one, each its card's whole number (Tyler 2026-12-25; one tier together until then) */
    const f = scene(M, 'early_start');
    f.set(true);
    f.party.forEach((u) => { u.hp = u.maxHp; });
    f.mon = { ...f.mon, statuses: [{ s: 'bleed' }] };
    const three = [{ id: 'early_start', rank: 3 }, { id: 'worrier', rank: 3 }, { id: 'slack_water', rank: 3 }];
    const sum = condOf(M, f, 'offense', three) - condOf(M, f, 'offense', []);
    if (sum !== 3 * R3) return 'three rank 3 Traits that hold made ' + sum + ' steps, not their sum ' + 3 * R3;
    /* and beside them the Traits that wait on a party member or an ability, whole as well */
    f.mon = { ...f.mon, statuses: [{ s: 'bleed' }, { s: 'sickness' }, { s: 'chill' }] };
    f.party.find((u) => u.role === 'tank').hp = Math.floor(f.party.find((u) => u.role === 'tank').maxHp * 0.65);
    const SYN = [{ id: 'spore_dust', rank: 3 }, { id: 'covering_shot', rank: 3 }], BIG = [{ id: 'early_start', rank: 3 }, { id: 'worrier', rank: 3 }];
    const only = condOf(M, f, 'offense', SYN) - condOf(M, f, 'offense', []), both = condOf(M, f, 'offense', [...SYN, ...BIG]) - condOf(M, f, 'offense', []);
    const synSum = SYN.reduce((n, x) => n + M.GS.traitSizeOf(M.GS.TRAITS[x.id]).steps[2], 0);
    if (!(synSum > 20) || only !== synSum) return 'two rank 3 synergy Traits that hold made ' + only + ' steps, not their sum ' + synSum;
    if (both !== synSum + 2 * R3) return 'synergy and ordinary Traits together made ' + both + ' steps, not their sum ' + (synSum + 2 * R3);
    /* one key across the two slices (Banded Oath lent by the tank, a healer's own Barred Door): the larger alone */
    const o = scene(M, 'banded_oath');
    o.set(true);
    const mate = o.party.find((u) => u.role === 'healer');
    const held = (own) => { for (const u of o.party) M.TRR.syncTraits(u, u === o.w ? { wornTraits: [{ id: 'banded_oath', rank: 3 }] } : u === mate && own ? { wornTraits: own } : {});
      for (const u of o.party) u.hp = Math.floor(u.maxHp * 0.6);
      return M.TRR.withTraits([], { world: { units: [...o.party, o.mon] }, heroes: {}, atMs: 0 }, mate, 'defense', { source: o.mon, tag: null }).map((r) => r.slice + r.steps).join(); };
    if (held(null) !== 'synergy26') return 'Banded Oath gave an ally ' + held(null);
    if (held([{ id: 'barred_door', rank: 3 }]) !== 'synergy26') return 'two Traits of one key counted together across the two slices: ' + held([{ id: 'barred_door', rank: 3 }]);
    const hb = scene(M, 'hasks_bargain');
    hb.set(true);
    const cost = condOf(M, hb, 'defense', [{ id: 'hasks_bargain', rank: 3 }, { id: 'first_rank', rank: 3 }]) - condOf(M, hb, 'defense', [{ id: 'first_rank', rank: 3 }]);
    if (cost !== -R3) return 'a trade\'s cost beside a defense gain moved the hero by ' + cost + ', not -' + R3;
    /* RUNNING LOW: Bottom of the Quiver's floor: 40 left of a hunt that packed 60 is never on */
    const q = scene(M, 'bottom_of_the_quiver');
    q.set(true);
    q.h = { hs: { bag: { bronze_arrows: { loaded: 60, left: 40 } } }, ammo: 'bronze_arrows' };
    if (condOf(M, q, 'offense', [{ id: 'bottom_of_the_quiver', rank: 3 }]) !== condOf(M, q, 'offense', [])) return 'a running-low Trait counted on a hunt that packed under its floor';
    /* THE HEAL'S OWN TARGET: Stair Bearer is on for a heal at the low tank, off for a heal at a low ranger */
    const sb = scene(M, 'stair_bearer');
    sb.set(true);
    const tankU = sb.party.find((u) => u.role === 'tank');
    const other = sb.party.find((u) => u.role === 'ranger');
    pctHp(other, 20);
    sb.to = other;
    if (condOf(M, sb, 'heal', [{ id: 'stair_bearer', rank: 3 }]) !== condOf(M, sb, 'heal', [])) return 'a tank-only heal Trait counted on a heal at another hero';
    sb.to = tankU;
    if (condOf(M, sb, 'heal', [{ id: 'stair_bearer', rank: 3 }]) - condOf(M, sb, 'heal', []) !== R3) return 'a tank-only heal Trait missed the heal at its low tank';
    return null;
  },
  'real-settle': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root);
    const four = ['tank', 'ranger', 'mage', 'healer'];
    /* one Trait of each family: defense and a trade (tank), offense and running low (ranger, 120 Steel Arrows packed: the free rung,
       Bronze, never depletes), a move and a party-wide one (mage), heal on a target (healer) */
    /* (12-targets 8.4: Hask's Bargain holds below 90% health, so it is worn by the tank, the hero who is struck; on the back-row ranger it never held) */
    const KIT = [[{ id: 'first_rank', rank: 3 }, { id: 'hasks_bargain', rank: 3 }], [{ id: 'early_start', rank: 3 }, { id: 'bottom_of_the_quiver', rank: 3 }],
      [{ id: 'file_breaker', rank: 3 }, { id: 'full_wick', rank: 3 }, { id: 'snuffed', rank: 3 }], [{ id: 'keepers_carry', rank: 3 }, { id: 'full_cellar', rank: 3 }]];
    /* every Trait worn must hold at least once (each names its family) */
    const FAMILY = { defense: ['first_rank'], offense: ['early_start'], trade: ['hasks_bargain'], low: ['bottom_of_the_quiver'], 'move (area)': ['file_breaker'],
      'move (spell)': ['full_wick'], party: ['snuffed'], 'heal (on a target)': ['keepers_carry'], heal: ['full_cellar'] };
    /* (Danger step 630: the healer's Keeper's Carry holds on a heal at an ally under half, and at step 570 such a heal came once in 15
       minutes, then never once a ranged hero in range stood to shoot (lane/engine-movement); at 630 it holds 6 times) */
    const go = (kit, windowMs) => {
      const tr = {};
      const r = P.run(G, 60, four, { spanMs: 900000, windowMs, secret: '-4611686018427387904', options: () => ({ risk: 'steady', danger: 630 }),
        equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(role === 'ranger' ? { ammo: 'steel_arrows' } : {}) }),
        bag: (role) => (role === 'ranger' ? { steel_arrows: { loaded: 120 } } : {}),
        ...(kit ? { traits: (r2, i) => kit[i] } : {}),
        onWindow: (out) => { for (const e of out.events || []) if (e && typeof e.tr === 'string') for (const id of e.tr.split(',')) tr[e.type + ':' + id] = (tr[e.type + ':' + id] || 0) + 1; } });
      return { sig: JSON.stringify({ t: r.totals, x: r.heroXp, tr }), tr };
    };
    const plain = go(null, 600000), closed = go(KIT, 600000), viewed = go(KIT, 100000);
    if (Object.keys(plain.tr).length) return 'a four with no Traits named one on an event';
    for (const [fam, ids] of Object.entries(FAMILY)) {
      for (const id of ids) if (!Object.keys(closed.tr).some((k) => k.endsWith(':' + id))) return 'the ' + fam + ' Trait ' + id + ' never held on the real settle; held: ' + JSON.stringify(closed.tr);
    }
    if (KIT.flat().some((w) => !Object.values(FAMILY).flat().includes(w.id))) return 'CONTROL: a worn Trait names no family';
    if (plain.sig === closed.sig) return 'the four with Traits played exactly the hunt of the four with none: the Traits never reached the engine';
    if (closed.sig !== viewed.sig) return 'the same Traits settled in 10-minute and 100-second windows played two hunts';
    return null;
  },
  'view-names': (M) => {
    if (!M.SN || !M.SN.traitNames) return 'src/render/source-names.js names no Trait';
    for (const [id, t] of Object.entries(M.GS.TRAITS)) if (M.SN.nameOf(id) !== t.name) return 'Trait ' + id + ' is named ' + JSON.stringify(M.SN.nameOf(id));
    const n = { name: (u) => (u === 1 ? 'Bran' : 'Barrow Pikeman'), isHero: (u) => u === 1, shoots: () => false };
    const hit = M.LOG.lineOf({ key: 'a', type: 'dmg', u: 2, t: 1, amount: 40, ability: 'basic', tr: 'last_file' }, n);
    if (!hit || !hit.text.includes('(Last File)') || hit.text.includes('last_file')) return 'the log line of a Trait-cut blow reads ' + JSON.stringify(hit && hit.text);
    /* a healing Trait holds on a CAST heal, and every heal names what made it (QA pass 9): one that names nothing is no line */
    const heal = M.LOG.lineOf({ key: 'b', type: 'heal', u: 1, t: 1, amount: 30, ability: 'circle_of_renewal', tr: 'full_cellar,keepers_carry' }, n);
    if (!heal || !heal.text.includes('(Full Cellar, Keeper\'s Carry)')) return 'the log line of a Trait-raised heal reads ' + JSON.stringify(heal && heal.text);
    const plain = M.LOG.lineOf({ key: 'c', type: 'dmg', u: 2, t: 1, amount: 40, ability: 'basic' }, n);
    if (!plain || plain.text.includes('(')) return 'a blow with no Trait reads ' + JSON.stringify(plain && plain.text);
    return null;
  },
  /* THE LAB'S KITS (tools/balance-program/trait-kits.mjs): what the sim measures Traits with must be wearable */
  'lab-kits': async (M) => {
    const TK = await (await import(pathToFileURL(join(M.root, 'tools/balance-program/trait-kits.mjs')).href)).loadTraitKits(M.root);
    const T = M.GS.TRAITS;
    const wearable = (kit, room) => {
      const per = {}, keys = new Set();
      for (const w of kit) {
        const t = T[w.id];
        if (!t || w.rank !== 3) return 'an unknown Trait or a rank under III: ' + JSON.stringify(w);
        if (keys.has(t.key)) return 'two Traits of key ' + t.key;
        keys.add(t.key); per[t.slot] = (per[t.slot] || 0) + 1;
        if (per[t.slot] > (room[t.slot] || 0)) return 'slot ' + t.slot + ' holds ' + per[t.slot] + ' past its room ' + (room[t.slot] || 0);
      }
      return null;
    };
    /* a two-handed hero: no shield slot, so no shield Trait */
    const room = TK.traitRoomOf({ weapon: 'w', helmet: 'h', body: 'b', pants: 'p', boots: 'o', gloves: 'g', belt: 'e', cape: 'c', necklace: 'n', ring1: 'r', ring2: 'r', earrings: 'a' }, {});
    if (room.shield !== 0 || room.ring !== 4 || room.weapon !== 2) return 'the room of a two-handed kit reads ' + JSON.stringify(room);
    for (const seat of ['tank', 'melee_dps', 'ranger', 'mage', 'healer']) {
      const k = TK.luckyKit(seat, room);
      const bad = wearable(k, room);
      if (bad) return 'the lucky ' + seat + ' kit: ' + bad;
      if (k.some((w) => T[w.id].best.seat !== seat)) return 'the lucky ' + seat + ' kit wears a Trait made for another seat';
    }
    const sets = TK.censusSets();
    const all = sets.flat();
    if (all.length !== Object.keys(T).length || new Set(all).size !== all.length) return 'the census sets cover ' + new Set(all).size + ' of ' + Object.keys(T).length + ' Traits';
    for (let i = 0; i < sets.length; i++) { const bad = wearable(TK.censusKit(i, null), Object.fromEntries(Object.keys(M.GS.GEAR_STEPS.traitSlots).map((s) => [s, 99]))); if (bad) return 'census set ' + i + ': ' + bad; }
    /* a theory: every seat's kit wearable, a party-wide key worn once in the party */
    const rates = [0, 1, 2, 3].map(() => Object.fromEntries(Object.keys(T).map((id) => [id, 0.5])));
    const kits = TK.theoryKits(['melee_dps', 'ranger', 'mage', 'healer'], [room, room, room, room], rates, [0.7, 0.2, 0.05, 0.05]);
    for (const k of kits) { const bad = wearable(k, room); if (bad) return 'a theory kit: ' + bad; }
    const party = kits.flat().filter((w) => T[w.id].scope === 'party').map((w) => T[w.id].key);
    if (new Set(party).size !== party.length) return 'a party-wide key worn twice in one party';
    return null;
  },
  live: (M) => {
    if (M.GS.GEAR_STEPS.traitsLive !== true) return 'GEAR_STEPS.traitsLive is ' + M.GS.GEAR_STEPS.traitsLive + ': worn Traits play in v0.3.0 (1136-arm-traits.sql)';
    /* (lane/t1-traits-drop) the settle's projection hands it, the server's own read only (hr_hunt_instance_read `worn_traits`, null while
       the server's `trait_pieces` switch is off: 1071-trait-pieces.sql, tests/trait-pieces-db.mjs), so the edge file joins the engine's readers */
    const allowed = new Set(['src/core/hunt/trait-rules.js', 'src/core/hunt-spawn.js', 'src/core/member.js', 'supabase/functions/hr-accrue/hunt-settle.js', 'src/shell/hit-numbers.js']);
    /* The report counts each worn Trait's hits: accrue-hunt.js may name wornTraits on that one line and nowhere else. */
    const REPORTER = 'supabase/functions/hr-accrue/accrue-hunt.js', REPORT_LINE = 'report: reportProposal(t.report, barPlayedOf(hero ? hero.slots : null), gearWornOf(side && side.mi ? side.mi.equipment : null, side ? side.catalogue : null), imbueCounts(side && side.hs ? side.hs.tally : null), hero ? hero.wornTraits : null) };';
    const namesOf = (text) => strip(text).split('\n').filter((l) => /\bwornTraits\b/.test(l)).map((l) => l.trim());
    const strip = (x) => x.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    const walk = (abs, rel, out) => {
      if (!existsSync(abs)) return out;
      for (const e of readdirSync(abs)) {
        const a = join(abs, e), r = rel + '/' + e;
        if (statSync(a).isDirectory()) walk(a, r, out); else if (/\.(m?js|ts)$/.test(e)) out.push([r, readFileSync(a, 'utf8')]);
      }
      return out;
    };
    const files = [...walk(join(M.root, 'src'), 'src', []), ...walk(join(M.root, 'supabase', 'functions'), 'supabase/functions', [])];
    if (files.length < 50) return 'CONTROL: ' + files.length + ' files read';
    for (const [rel, text] of files) if (!allowed.has(rel) && !(rel === REPORTER && namesOf(text).join('\n') === REPORT_LINE) && /\bwornTraits\b/.test(strip(text))) return rel + ' names wornTraits: it hands a hero a worn Trait the server\'s read did not';
    /* the settle hands only the read's own field, never a list of its own making */
    const settle = files.find(([rel]) => rel === 'supabase/functions/hr-accrue/hunt-settle.js');
    if (settle && /\bwornTraits\b/.test(strip(settle[1])) && !/_wornTraits: Array\.isArray\(m\.worn_traits\) && m\.worn_traits\.length \? m\.worn_traits : null,/.test(settle[1])) return 'hunt-settle.js hands worn Traits that are not the server read\'s worn_traits';
    /* Display only (Security, 2026-12-25): a throwaway hero for the Damage tab, the ability cards and the Inventory comparison, wearing the Traits of
       the account's own pieces and its items' fixed ones. Never sent, saved or played. Its one line, exactly */
    const shown = files.find(([rel]) => rel === 'src/shell/hit-numbers.js'), names = shown ? namesOf(shown[1]) : [];
    if (!shown) return 'CONTROL: src/shell/hit-numbers.js was not read';
    if (names.join('\n') !== 'syncTraits(u, { wornTraits: wornTraitsOf(hero.traits) });') return 'hit-numbers.js names wornTraits outside its one display line: ' + JSON.stringify(names);
    /* none worn: no field, the rows untouched (no copy), the event carries nothing */
    const u = heroU('tank');
    M.TRR.syncTraits(u, { wornTraits: [{ id: 'last_file', rank: 1 }] });
    M.TRR.syncTraits(u, {});
    if (u.traitRules !== undefined) return 'a hero whose Traits went kept its rules';
    const rows = [];
    const inst = { world: { units: [u] }, heroes: {}, atMs: 0 };
    if (M.TRR.withTraits(rows, inst, u, 'offense', {}) !== rows || rows.length) return 'a hero with no Traits got rows';
    if (Object.keys(M.TRR.traitsField(undefined)).length) return 'an event with no Trait got a tr field';
    return null;
  },
  /* THE WIDER WHENS (lane/trait-buffs, designer 2026-12-05; the cloud balance run's round 2, V7 re-read): five Traits that held on no
     Steady cell read a state the reference company meets. Each holds where the old rule failed and fails just past the new line; every
     Trait's tooltip says the number its `when` reads */
  'wider-whens': (M) => {
    const T = M.GS.TRAITS;
    /* [id, channel, put the world in the state (on: true = the new line holds, the old one failed; false = just past the new line)] */
    const PIN = [
      ['last_file', 'defense', (s, on) => pctHp(s.w, on ? 60 : 75)],
      ['scorched_grip', 'offense', (s, on) => pctHp(s.w, on ? 60 : 75)],
      ['tarred_through', 'defense', (s, on) => { if (on) s.extra.push(monU('barrow_pikeman', { cast: { kind: 'group', x: 0, y: 0 } })); }],
      ['long_rite', 'heal', (s, on) => { for (const u of s.party) pctHp(u, on ? 70 : 85); }],
      ['carters_flight', 'defense', (s, on) => { for (const u of s.party) pctHp(u, on ? 70 : 80); }],
    ];
    for (const [id, ch, put] of PIN) {
      const s = scene(M, id);
      if (s.err) return s.err;
      if (T[id].raises !== ch) return 'CONTROL: ' + id + ' raises ' + T[id].raises;
      const R3 = M.GS.traitSizeOf(T[id]).steps[2];
      for (const on of [true, false]) {
        s.set(false);
        put(s, on);
        const got = condOf(M, s, ch, [{ id, rank: RANK }]) - condOf(M, s, ch, []);
        if (got !== (on ? R3 : 0)) return id + ' moved ' + ch + ' by ' + got + (on ? ' in the state its new line holds' : ' just past its new line') + ', not ' + (on ? R3 : 0) + ' (when ' + JSON.stringify(T[id].when) + ')';
      }
    }
    /* the tooltip says the number the rule reads (round 2 moved five whens and left their tooltips on the old numbers) */
    const PCT = new Set(['self_hp_pct', 'self_mana_pct', 'party_hp_pct', 'ally_hp_pct', 'ally_mana_pct', 'target_hp_pct']);
    for (const [id, t] of Object.entries(T)) {
      const w = t.when, tip = String(t.tip);
      if (PCT.has(w.metric) && !(tip + ' ').includes(' ' + w.value + '% ')) return id + '\'s tooltip "' + tip + '" never says ' + w.value + '%, the line its when reads';
      if (w.metric === 'allies_below' && w.value > 0 && !(tip.includes(w.value === 1 ? 'any party member is below ' : w.value + '+ ') && tip.includes(String(w.subject).slice(6) + '% '))) return id + '\'s tooltip "' + tip + '" is not ' + w.value + '+ under ' + String(w.subject).slice(6) + '%';
      if (w.metric === 'enemy_casting' && !tip.includes(w.op === 'eq' && w.value === 0 ? 'no monster is casting' : w.value === 1 ? 'an enemy is casting' : w.value + '+ enemies are casting')) return id + '\'s tooltip "' + tip + '" does not say ' + w.value + ' casting';
    }
    return null;
  },
  /* THE BOTH PATHS for the wider whens (CLAUDE.md section 4): on the real settle a Pyre Field four on Steady wearing the five (the tank Last
     File, Tarred Through and Scorched Grip; the healer Long Rite and Carter's Flight) names each on at least HELD events (MEASURED on this
     hunt: 375, 233, 171, 393 and 83; the old lines 9, 13, 12, 1 and 0), and settles the same in 10-minute windows (the browser closed)
     and 100-second ones (the hunt viewed) */
  'wider-settle': async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root);
    const four = ['tank', 'ranger', 'mage', 'healer'];
    const KIT = [[{ id: 'last_file', rank: 3 }, { id: 'tarred_through', rank: 3 }, { id: 'scorched_grip', rank: 3 }], [], [],
      [{ id: 'long_rite', rank: 3 }, { id: 'carters_flight', rank: 3 }]];
    const go = (windowMs) => {
      const tr = {};
      const r = P.run('pyre_field', 80, four, { spanMs: 900000, windowMs, secret: '-4611686018427387904', options: () => ({ risk: 'steady', danger: 570 }),
        equipment: (role, i, L) => ({ ...P.kitFor(L, role), ...(role === 'ranger' ? { ammo: 'steel_arrows' } : {}) }),
        bag: (role) => (role === 'ranger' ? { steel_arrows: { loaded: 120 } } : {}),
        traits: (r2, i) => KIT[i],
        onWindow: (out) => { for (const e of out.events || []) if (e && typeof e.tr === 'string') for (const id of e.tr.split(',')) tr[id] = (tr[id] || 0) + 1; } });
      return { sig: JSON.stringify({ t: r.totals, x: r.heroXp, tr }), tr };
    };
    const closed = go(600000), viewed = go(100000), HELD = 40;
    for (const id of KIT.flat().map((w) => w.id)) if (!((closed.tr[id] || 0) >= HELD)) return id + ' held on ' + (closed.tr[id] || 0) + ' events of the real settle (Pyre Field, Steady), under ' + HELD + '; held: ' + JSON.stringify(closed.tr);
    if (closed.sig !== viewed.sig) return 'the wider whens settled in 10-minute and 100-second windows played two hunts';
    return null;
  },
  /* A KEEPER IS A BOSS to every item power that says "boss" (2026-12-23: Captain's Due, Bailey Stand and the Drowned Signet read the catalogue's
     flag, and a run's Keeper is an ordinary kind whose row in the room says `bossKind`). On the blow, then on a real climb from a landing: each
     Trait holds on the Keeper's blows and on no other monster's */
  keepers: async (M) => {
    for (const [id, ch] of [['captains_due', 'offense'], ['bailey_stand', 'defense']]) {
      const s = scene(M, id), worn = [{ id, rank: RANK }], kind = 'barrow_pikeman';
      s.set(false);
      if (M.MONSTERS[kind].boss === true || s.mon.kind !== kind) return 'CONTROL: ' + kind + ' is the ordinary monster of this case';
      s.rows = { ...M.MONSTERS, [kind]: { ...M.MONSTERS[kind], bossKind: 'keeper' } };
      if (condOf(M, s, ch, worn) - condOf(M, s, ch, []) !== M.GS.GEAR_STEPS.traitPower * M.GS.GEAR_STEPS.traitSteps[RANK - 1]) return id + ' does not count a Keeper as a boss';
      s.rows = undefined;
      if (condOf(M, s, ch, worn) !== condOf(M, s, ch, [])) return id + ' counts an ordinary ' + kind + ' as a boss';
    }
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), HG = await import(pathToFileURL(join(M.root, 'src/data/hunt-grounds.js')).href + V);
    const n = { captains_due: 0, bailey_stand: 0 }; let blows = 0, seen = null;
    P.run('the_burning_tower', 60, ['tank', 'melee_dps', 'ranger', 'healer'], { ground: HG.TOWER_GROUNDS.the_burning_tower, sessionMode: 'tower', tower: { floor: 51 },
      spanMs: 900000, windowMs: 60000, fullSet: true, holdLevel: true, traits: (role) => (role === 'tank' ? [{ id: 'bailey_stand', rank: 3 }] : role === 'melee_dps' ? [{ id: 'captains_due', rank: 3 }] : []),
      onWindow: (out) => { for (const e of out.events || []) if (e.type === 'dmg') { blows++; for (const id of String(e.tr || '').split(',')) if (n[id] !== undefined) { n[id]++; seen = e; } } } });
    if (!(n.captains_due > 5 && n.bailey_stand > 5)) return 'a climb from floor 51: Captain\'s Due held on ' + n.captains_due + ' blows and Bailey Stand on ' + n.bailey_stand + ' of ' + blows;
    if ((n.captains_due + n.bailey_stand) * 2 > blows) return 'the boss Traits held on half the climb\'s ' + blows + ' blows: they count every monster (' + JSON.stringify(seen) + ')';
    return null;
  },
  /* NINE TRAITS THAT NEVER HELD (systems audit item 17, 2026-12-22: Kiln Watch 0.0% of its healer's heals at home, Behind the Bar 0.1%, ...):
     each worn by a four on its home ground at the ground's own Level, Steady, holds on at least HOME_MIN percent of its own seat's blows,
     hits taken or heals. MEASURED on two seeds of an hour: 9% (Damped Down) to 25%.
     Drowned Oath's line is 65% since v0.3.39: the v0.3.38 fight settings keep a four healthier. MEASURED (8 seeds, 20 min each, Sallow Moss at its
     own Level, Steady, rank 3): a 60% line 5.2% pooled (3.4-7.4%), 63% 10.3%, 65% 13.1% (8.7-17.9%), 67% 20.3%. */
  'poison-counts': (M) => {
    /* A "poisoned" Trait (Lime Pit, Sour Vault, Spore Dust) reads the Poison a Signature lays as it reads Pestilence's mark, and no other
       status (2026-12-23, statuses.js `countsAs`). The Traits are found by their condition, so a new one is held to it as well */
    const ids = Object.keys(M.GS.TRAITS).filter((id) => M.GS.TRAITS[id].when.metric === 'effect_missing' && M.GS.TRAITS[id].when.value === 'sickness');
    if (ids.length < 3) return 'CONTROL: ' + ids.length + ' Traits read a poisoned monster';
    for (const id of ids) {
      const s = scene(M, id), ch = s.t.raises, steps = M.GS.traitSizeOf(M.GS.TRAITS[id]).steps[RANK - 1], worn = [{ id, rank: RANK }];
      for (const [status, want] of [['poison', steps], ['sickness', steps], ['chill', 0]]) {
        s.set(false);
        s.mon.statuses = [{ s: status }];
        const got = condOf(M, s, ch, worn) - condOf(M, s, ch, []);
        if (Math.abs(got - want) > 1e-9) return id + ' moved ' + ch + ' by ' + got + ' on a monster with ' + status + ' (want ' + want + ')';
      }
    }
    return null;
  },
  /* THE ITEM POWERS THAT ALMOST NEVER FIRED (counted over 2,600 test hunts, 2026-12-23): thirteen more, each at home. Liquor Soak, Den Watch and
     Covering Shot waited for a cast or a hurt healer on grounds with neither, so they wait for Challenge, for two hurt heroes and for a hurt
     tank; Ash Walker's wind-ups were 3% of the blows; Floodmark was the ranger's, whom nothing casts at, and Tarred Through took its place there.
     Keeper's Carry alone is read on Hask's Ford: a Level 3 healer in the Mill Cellar has hardly a heal to count.
     Barred Door too (2026-12-27): the Goblin Digger's weaker blast (Tyler's yes) leaves a Coppercap four healthier, and two hurt at once there fell from 16% of the tank's hits
     to 4.9% (8 hunts). It reads 9.7% on Hask's Ford and 18.5% at The Slake, 8.9% and 16.8% before. */
  home: async (M) => {
    const { loadPlay } = await import(pathToFileURL(join(M.root, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
    const P = await loadPlay(M.root), D = (await import(pathToFileURL(join(M.root, 'src/data/danger.js')).href + V)).DANGER_GROUNDS, HOME_MIN = 5, low = [];
    for (const id of ['pyre_tender', 'kiln_watch', 'behind_the_bar', 'empty_wagon', 'candle_stub', 'drowned_oath', 'hangmans_knot', 'short_drop', 'damped_down',
      'bolting_team', 'lookouts_promise', 'bog_footing', 'stand_between', 'keepers_carry', 'banded_oath', 'liquor_soak', 'den_watch', 'covering_shot', 'barred_door', 'ash_walker', 'floodmark', 'tarred_through', 'soft_scale',
      'ash_collar', 'fresh_ash', 'watering_round', 'chalk_line', 'timbered_back', 'stitched_hide']) {
      const t = M.GS.TRAITS[id], home = id === 'keepers_carry' || id === 'barred_door' ? 'hasks_ford' : t.source, g = D[home], seat = t.best.seat, unit = {};
      let n = 0, held = 0;
      const play = (secret) => P.run(home, g.refLevel, ['tank', seat === 'melee_dps' ? 'melee_dps' : 'ranger', 'mage', 'healer'], { spanMs: 1200000, fullSet: true, holdLevel: true, start: P.usualStart(), ...(secret ? { secret } : {}),
        plan: { risk: 'steady', danger: g.refStep }, traits: () => [{ id, rank: 3 }],
        onWindow: (out) => {
          for (const m of out.members) unit[m.hunt.unit_id] = m.key.split(':')[1];
          for (const e of out.events || []) {
            if (t.raises === 'heal' ? e.type !== 'heal' || unit[e.u] !== seat : e.type !== 'dmg' || unit[t.raises === 'offense' ? e.u : e.t] !== seat) continue;
            n++;
            if (String(e.tr || '').split(',').includes(id)) held++;
          }
        } });
      /* (one 20 minute hunt near the line is a die: Banded Oath read 5.0% on the first and 6.1 to 6.8 on three more, 2026-12-27. It is read on three together) */
      play(null); if (held * 100 < 2 * HOME_MIN * n) { play('303'); play('505'); }
      if (!(n > 50 && held * 100 >= HOME_MIN * n)) low.push(t.name + ' ' + held + ' of ' + n);
    }
    return low.length ? 'under ' + HOME_MIN + '% of their seat\'s events at home: ' + low.join(', ') : null;
  },
};

const TR = 'src/core/hunt/trait-rules.js';
const TD = 'src/data/traits.js';
/* (every client tree: the log reads the shell's widgets, which read the DOM helpers) */
const VIEW_TREES = readdirSync(join(ROOT, 'src')).filter((d) => !['core', 'data', 'render'].includes(d) && statSync(join(ROOT, 'src', d)).isDirectory()).map((d) => 'src/' + d);
const mutants = [
  { name: 'synergy Traits sit in the ordinary slice', case: 'families', edits: [[TR, 'raises, steps: n, slice: traitSizeOf(t).slice })', "raises, steps: n, slice: 'gear' })"]] },
  { name: 'one key counts in both slices', case: 'families', edits: [[TR, 'if (was >= 0 && rows[was].steps >= e.steps) return;', ''], [TR, 'if (was >= 0) rows.splice(was, 1);', '']] },
  { name: 'the key rule keeps the first, not the larger', case: 'worn-list', edits: [[TR, '    if (!was || better(w, was)) byKey.set(k, w);', '    if (!was) byKey.set(k, w);']] },
  { name: 'an own Trait drops the party-wide one of its key', case: 'worn-list', edits: [[TR, "t.key + (isParty(id) ? ' party' : '')", 't.key']] },
  { name: 'a slot holds any number of Traits', case: 'worn-list', edits: [[TR, '    if (n >= roomOf(t.slot)) continue;\n', '']] },
  { name: 'heroSetup drops the worn list', case: 'worn-list', edits: [['src/core/hunt-spawn.js', '    ...(worn ? { wornTraits: worn } : {}),\n', '']] },
  { name: 'the pipeline never reads an offense Trait', case: 'every-trait', edits: [['src/core/hunt/amount.js', "withTraits(heroRows(source, 'offense', c, inst, target).concat(auraRowsOn(inst, source)), inst, source, 'offense', c)", "heroRows(source, 'offense', c, inst, target).concat(auraRowsOn(inst, source))"]] },
  { name: 'a defense Trait raises the blow at the hero', case: 'every-trait', edits: [['src/core/hunt/amount.js', "    cond -= ledgerSteps(target, 'defense', withTraits(heroRows(target, 'defense', c, inst, source).concat(auraRowsOn(inst, target)), inst, target, 'defense', c)", "    cond -= ledgerSteps(target, 'defense', withTraits(heroRows(target, 'defense', c, inst, source).concat(auraRowsOn(inst, target)), inst, target, 'offense', c)"]] },
  { name: 'a heal Trait never counts', case: 'every-trait', edits: [['src/core/hunt/amount.js', "withTraits(heroRows(u, 'heal', c, inst, null).concat(auraRowsOn(inst, u)), inst, u, 'heal', c)", "heroRows(u, 'heal', c, inst, null).concat(auraRowsOn(inst, u))"]] },
  { name: 'a Trait counts whatever its condition', case: 'every-trait', edits: [[TR, '  return whenHolds(cx, t.when);\n}', '  return true;\n}']] },
  { name: 'a narrowed Trait counts on any move', case: 'every-trait', edits: [[TR, '  if (t.move && !moveIs(t.move, cx)) return false;\n', '']] },
  { name: 'a trade has no cost', case: 'every-trait', edits: [[TR, " put(t.trade === 'heal' ? 'heal' : 'defense', -steps); }", ' }']] },
  { name: 'a boss Trait reads the hero\'s own target, not the blow', case: 'every-trait', edits: [[TR, "    case 'target_is_boss':", "    case 'target_is_boss_x':"]] },
  { name: 'a weakness is an element\'s only, never the weapon type\'s', case: 'weapon-weak', edits: [[TR, 'bool(cx.channel === \'offense\' && cx.el !== null ? (cx.el > 1000 || cx.weaponPm > 1000 || !!(cx.tag && cx.tag.answerPm > 1000)) : null, w)', 'bool(cx.channel === \'offense\' && cx.el !== null ? cx.el > 1000 : null, w)']] },
  { name: 'any weapon type counts as the weak one', case: 'weapon-weak', edits: [[TR, 'cx.tag.answerPm > 1000', 'cx.tag.answerPm >= 1000']] },
  { name: 'the area count is never put on the cast', case: 'real-settle', edits: [['src/core/hunt/abilities.js', '      hitTag.area = reached.length;\n', '']] },
  { name: 'a party Trait reaches its wearer only', case: 'families', edits: [[TR, '    if (w.alive !== true || (w !== u && !isAlly(w, u))) continue;', '    if (w.alive !== true || w !== u) continue;']] },
  { name: 'a party Trait counts on every ally while its wearer is down', case: 'families', edits: [[TR, '    if (w.alive !== true || (w !== u && !isAlly(w, u))) continue;', '    if (w !== u && !isAlly(w, u)) continue;']] },
  { name: 'Traits are held to the build slice', case: 'families', edits: [[TR, "take(e, { slice: e.slice, raises: channel, steps: e.steps, key: e.t.key });", "take(e, { slice: 'build', raises: channel, steps: e.steps, key: e.t.key });"]] },
  { name: 'running low ignores the start floor', case: 'families', edits: [[TR, '  if (t.startMin && !startedWith(cx, t.startMin)) return false;\n', '']] },
  { name: 'a heal Trait reads the bar\'s ally, not its target', case: 'families', edits: [[TR, "      if (cx.channel !== 'heal' || w.subject === 'self') break;", '      break;']] },
  { name: 'the settle never syncs the Traits', case: 'real-settle', edits: [['src/core/combat-sim.js', '  syncTraits(u, m.hero);', '  void syncTraits;']] },
  { name: 'the member drops the worn list', case: 'real-settle', edits: [['src/core/member.js', "        ...(Array.isArray(h.wornTraits) && h.wornTraits.length ? { wornTraits: h.wornTraits } : {}),\n", '']] },
  { name: 'the dmg event drops the Traits', case: 'real-settle', edits: [['src/core/hunt/damage.js', '    return c.traits ? Object.assign(r, { traits: c.traits }) : r;', '    return r;']] },
  { name: 'the heal event drops the Traits', case: 'real-settle', edits: [['src/core/hunt/heal-rules.js', ', ...traitsField(cast && cast.tr) }));', ' }));']] },
  { name: 'the view names no Trait', case: 'view-names', edits: [['src/render/source-names.js', '  if (Object.hasOwn(TRAITS, id)) return TRAITS[id].name;\n', '']] },
  { name: 'the log forgets the Traits', case: 'view-names', edits: [['src/hunt-view/combat-log.js', 'text: ev.tr ? traitsSaid(ev, text) : text });', 'text });']] },
  { name: 'a Lab kit ignores a slot\'s room', case: 'lab-kits', edits: [['tools/balance-program/trait-kits.mjs', "      if (keys.has(t.key) || (used[t.slot] || 0) >= (room[t.slot] || 0)) continue;", '      if (keys.has(t.key)) continue;']] },
  { name: 'a Lab theory wears a party-wide key twice', case: 'lab-kits', edits: [['tools/balance-program/trait-kits.mjs', " || (isParty(id) && partyKeys.has(t.key))", '']] },
  { name: 'Last File back on 40%', case: 'wider-whens', edits: [[TD, "source: 'bellstone_cut', seat: 'tank',\n    when: W('self_hp_pct', 'lt', 70)", "source: 'bellstone_cut', seat: 'tank',\n    when: W('self_hp_pct', 'lt', 40)"]] },
  { name: 'Tarred Through needs two casters', case: 'wider-whens', edits: [[TD, "source: 'millrace_sewer', seat: 'melee_dps',\n    when: W('enemy_casting', 'gte', 1, 'any')", "source: 'millrace_sewer', seat: 'melee_dps',\n    when: W('enemy_casting', 'gte', 2, 'any')"]] },
  { name: 'Carter\'s Flight read past its line', case: 'wider-whens', edits: [[TD, "source: 'hasks_ford', seat: 'healer',\n    when: W('party_hp_pct', 'lt', 75)", "source: 'hasks_ford', seat: 'healer',\n    when: W('party_hp_pct', 'lt', 85)"]] },
  { name: 'a tooltip left on the old number', case: 'wider-whens', edits: [[TD, "tip: '+{pct}% healing while the party\\'s total health is below 80%'", "tip: '+{pct}% healing while the party\\'s total health is below 50%'"]] },
  { name: 'the settle on the old lines', case: 'wider-settle', edits: [[TD, "source: 'bellstone_cut', seat: 'tank',\n    when: W('self_hp_pct', 'lt', 70)", "source: 'bellstone_cut', seat: 'tank',\n    when: W('self_hp_pct', 'lt', 40)"]] },
  /* (at half it holds on 6.6% of its healer's blows since every starting weapon interrupts, 2026-12-25; at 40% on 1.6%, at its own 65% on 29.5%) */
  { name: 'Drowned Oath waits for 40% health', case: 'home', edits: [[TD, "when: W('allies_below', 'gte', 1, 'under_65'), tip: '+{pct}% damage while any party member is below 65% health'", "when: W('allies_below', 'gte', 1, 'under_40'), tip: '+{pct}% damage while any party member is below 40% health'"]] },
  { name: 'Kiln Watch waits for half health again', case: 'home', edits: [[TD, "when: W('party_hp_pct', 'lt', 87), tip: '+{pct}% healing while the party\\'s total health is below 87%'", "when: W('party_hp_pct', 'lt', 50), tip: '+{pct}% healing while the party\\'s total health is below 50%'"]] },
  { name: 'Bolting Team waits for half health again', case: 'home', edits: [[TD, "when: W('party_hp_pct', 'lt', 85), tip: '+{pct}% damage while the party\\'s total health is below 85%'", "when: W('party_hp_pct', 'lt', 50), tip: '+{pct}% damage while the party\\'s total health is below 50%'"]] },
  { name: 'Banded Oath waits for two heroes under half again', case: 'home', edits: [[TD, "when: W('allies_below', 'gte', 1, 'under_70'), tip: 'Party: −{pct}% damage taken while any party member is below 70% health'", "when: W('allies_below', 'gte', 2, 'under_50'), tip: 'Party: −{pct}% damage taken while 2+ party members are below 50% health'"]] },
  { name: 'Ash Walker, Liquor Soak and Covering Shot wait for what their homes never have again', case: 'home', edits: [[TD, "when: W('target_hp_pct', 'lt', 20)", "when: W('target_winding_up', 'eq', true)"], [TD, "when: W('last_move', 'eq', 'challenge')", "when: W('enemy_casting', 'gte', 1, 'any')"], [TD, "when: W('ally_hp_pct', 'lt', 75, 'tank')", "when: W('ally_hp_pct', 'lt', 85, 'healer')"]] },
  { name: 'a Trait reads the catalogue\'s boss flag, never the room\'s Keeper', case: 'keepers', edits: [[TR, 'isBossRow(rowIn(cx.inst, cx.other.kind))', 'isBossRow(MONSTERS[cx.other.kind])']] },
  { name: 'only a flagged row is a boss', case: 'keepers', edits: [['src/data/bosses.js', 'export const isBossRow = (row) => bossKindOf(row) !== null;', 'export const isBossRow = (row) => !!row && row.boss === true;']] },
  { name: 'every monster of a run is a boss', case: 'keepers', edits: [['src/data/bosses.js', 'export const isBossRow = (row) => bossKindOf(row) !== null;', 'export const isBossRow = (row) => !!row;']] },
  { name: 'Poison no longer counts as poisoned', case: 'poison-counts', edits: [[TR, 'STATUSES[st.s].countsAs === id', 'STATUSES[st.s].countsAs === null']] },
  /* (under_50, the line it had, holds on 14% of the hits since gear counts twice, 2026-12-25: the armor's weight split is felt twice there) */
  { name: 'Hangman\'s Knot waits for a third of its health', case: 'home', edits: [[TD, "source: 'gallowgate', seat: 'tank',\n    when: W('allies_below', 'gte', 1, 'under_70'), tip: '−{pct}% damage taken while any party member is below 70% health'", "source: 'gallowgate', seat: 'tank',\n    when: W('allies_below', 'gte', 1, 'under_30'), tip: '−{pct}% damage taken while any party member is below 30% health'"]] },
  { name: 'Traits switched back off', case: 'live', edits: [['src/data/gear-steps.js', '  traitsLive: true,', '  traitsLive: false,']] },
  { name: 'the settle hands a hero its worn Traits', case: 'live', edits: [['src/core/combat-sim.js', '  syncTraits(u, m.hero);', '  syncTraits(u, { wornTraits: m.hero.wornTraits });']] },
  { name: 'a hero whose Traits went keeps its rules', case: 'live', edits: [[TR, '  else if (u.traitRules !== undefined) u.traitRules = undefined;', '  else if (u.traitRules !== undefined) void 0;']] },
  /* (lane/t1-traits-drop) the scan still bites past the settle's projection, and the projection hands the read's own field */
  { name: 'another server file hands worn Traits', case: 'live', edits: [['supabase/functions/hr-accrue/accrue-hunt.js', 'export function accrueHunt(inp) {', 'export const wornTraits = null;\nexport function accrueHunt(inp) {']] },
  { name: 'the Damage tab wears Traits of its own making', case: 'live', edits: [['src/shell/hit-numbers.js', 'syncTraits(u, { wornTraits: wornTraitsOf(hero.traits) });', "syncTraits(u, { wornTraits: [{ id: 'last_file', rank: 3 }] });"]] },
  { name: 'the settle hands worn Traits of its own making', case: 'live', edits: [['supabase/functions/hr-accrue/hunt-settle.js', '_wornTraits: Array.isArray(m.worn_traits) && m.worn_traits.length ? m.worn_traits : null,', "_wornTraits: [{ id: 'last_file', rank: 3 }],"]] },
];

/* the suite: cases on the repo, each mutant on a planted copy must be caught (h1's rule) */
const R = makeReport('trait-rules');
if (!inMutantBatch()) {
  const M0 = await load(ROOT);
  for (const [cn, fn] of Object.entries(cases)) {
    let why = null;
    try { why = await fn(M0); } catch (e) { why = 'threw ' + (e && e.stack || e); }
    R.ok(!why, cn + ': ' + why);
  }
}
casesDone(R);
if (!process.argv.includes('--no-mutants')) {
  /* a batch of mutants a process (fixtures/h1.js judgeMutants): one process held every planted copy, 1,073 MB (run 51406289427) */
  const named = mutants.filter((mu) => cases[mu.case]);
  for (const mu of mutants) if (!cases[mu.case]) R.ok(false, 'mutant "' + mu.name + '" names no case ' + mu.case);
  const whys = await judgeMutants(named, async (mu) => {
    /* the trees a planted run needs: the real settle's (play-ground.mjs) and, for the view's cases, the log's own import graph */
    const view = mu.case === 'view-names', lab = mu.case === 'lab-kits';
    const p = plant(mu.edits, ['src/render', 'supabase/functions/hr-accrue', 'tests/hunt-core/fixtures', ...(view ? VIEW_TREES : []), ...(lab ? ['tools/balance-program/trait-kits.mjs'] : []), ...(mu.case === 'live' ? ['src/shell/hit-numbers.js'] : [])]);
    try { return await cases[mu.case](await load(p.root)); } finally { p.done(); }
  });
  named.forEach((mu, k) => R.ok(caughtBy(whys[k]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[k])));
}
if (!R.fails.length) console.log('  ' + Object.keys(cases).length + ' cases, ' + mutants.length + ' mutants caught');
R.finish();
