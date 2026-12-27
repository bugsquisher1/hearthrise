// tests/hunt-core/foe-attacks.mjs — THE ATTACKS WITH A COUNTER (src/data/foe-attacks.js, src/core/hunt/foe-attacks.js; owner 2026-12-23: "maybe
// there is a mechanic that ONLY a xbow can interrupt otherwise the party takes big damage"). Run by run-all.mjs. `--only a,b` runs those cases.
//
//   rows          every attack is a valid spell row with one Counter, on a creature that stands on a ground; the Sewer's six play them
//   hide          a hiding monster can't be hit by a blow or a tick, heroes turn to the rest of the pull (alone, they keep it), and it bites a
//                 hero who is not a tank as it lands; Hunter's Mark, fired by "an enemy is hiding" at a monster that is not the hero's target, ends it
//   crush         the blow lands whole on a worn shield and at the braced share on a hero holding the Counter's status
//   only-counter  Stagger does not end an attack's wind-up and a Parry does not turn its blow (No Effect); a plain spell is still ended
//   shell         a monster in its shell takes 60% of a blow; its Counter breaks it, any other ability and a standing Armor Break do not
//   feed          it starts only under its health line, puts back its share a second, and a Rend stops it
//   poison        it ticks on the whole party; its Counter lifts it from every hero at once, one event an attack; a cleanse does not
//   turns         a pull of eight starts one of these every ATTACKS.gateMs, never eight together
//   conditions    each condition holds only while its attack stands, in reach
//   lore          a win on each Risk is counted (src/core/attack-lore.js), never by a boss on another list
//   switch        off (ATTACK_SWITCH, as it ships) no creature has an attack, no called room changes and no condition about one is offered
//   account       on for one account (3410-boss-attacks-early.sql): a fight told so has them and the next one, on the same engine, has none; the page's own
//                 word opens the Action Bar's conditions and never reaches a fight
//   called        the called Rat King uses the ground's three in place of his row's spells, at the called numbers, and his adds are as written
//   broken        an attack Broken by a clan is gone from the clan Rat King's row in that fight alone, and nothing else of him changes
//   even          an attack is as strong from an enraged boss as from a fresh one; a plain spell is not
//   hush          a Silenced monster still starts its attack, and starts no plain spell
//   report        the hunt report counts what the party met and what its Counter met, each once, the same however the windows are cut
//   play          THE ONE ENGINE (CLAUDE.md section 6): a four in the Sewer through the real settle meets every attack, counters some, and the hunt
//                 is the same settled in one window (closed) and in 1-minute windows (viewed); each fall of the Rat King is a win on its Risk in
//                 every hero's delta
//   mutants       each rule planted back, each caught by its own case.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, loadCore, plant, makeReport, hero, mon, world, instOf, judgeMutants, inMutantBatch } from './fixtures/h1.js';
import { supplySession } from './fixtures/h4.js';
import { attackProblems } from './fixtures/foe-attack-rules.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { casesDone } from '../_mutant-batch.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';

const { loadPlay, PLAY_TREES } = await import(pathToFileURL(join(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs')).href);
const V = sourceQuery(ROOT);
const { SIDE } = await import(pathToFileURL(join(ROOT, 'src/core/hunt/sides.js')).href + V);
async function load(root) {
  const M = await loadCore(root);
  const imp = (p) => import(pathToFileURL(join(root, p)).href + V);
  M.FA = await imp('src/data/foe-attacks.js');
  M.FA.ATTACK_SWITCH.live = true;   // the switch ships off; every case here plays it on, for every boss ('switch' turns it back, and holds the waiting ones off)
  M.FA.ATTACK_SWITCH.waiting = [];
  M.DG = await imp('src/data/danger.js');
  M.MS = { ...await imp('src/data/monster-spells.js'), ...await imp('src/data/checks/monster-spells.js') };
  M.AD = await imp('src/data/abilities.js');
  M.ST = await imp('src/data/statuses.js');
  M.G = await imp('src/data/hunt-grounds.js');
  M.foe = await imp('src/core/hunt/foe-attacks.js');
  M.report = await imp('src/core/hunt/report.js');
  M.rows = await imp('src/core/hunt/play-rows.js');
  M.CM = await imp('src/data/condition-metrics.js');
  M.lore = await imp('src/core/attack-lore.js');
  M.hall = await imp('src/core/hunt/hall-formula.js');
  M.spells = await imp('src/core/hunt/monster-spells.js');
  M.status = await imp('src/core/hunt/status.js');
  M.heals = await imp('src/core/hunt/heal-rules.js');
  M.mf = await imp('src/core/hunt/monster-formula.js');
  M.leash = await imp('src/core/hunt/leash.js');
  M.heal = await imp('src/core/hunt/heal-cut.js');
  M.fx = await imp('src/core/hunt/status-effects.js');
  M.units = await imp('src/core/hunt/unit-index.js');
  return M;
}

const recorder = (M, seed) => {
  const events = [];
  return { atMs: 0, dtMs: 100, swing: 0, rng: M.rng.createRng(M.rng.hashSeed('foe-attacks', seed || 1)), events, emit: (e) => events.push(e), track: () => {} };
};
const of = (sc, type, f) => sc.events.filter((e) => e.type === type && (!f || f(e)));
const H = (M, id, x, y, role, o) => hero(M, id, x, y, Object.assign({ kind: role, role, dist: 1, chase: true, tmode: 'nearest', stance: 'balanced', acc: 1000, maxHit: 6, def: 0, hp: 5000, maxHp: 5000, maxMana: 500, mana: 500 }, o || {}));
/* The Sewer's own rows, as the hunt plays them; a creature's first cast waits `wait` ms here, so a case knows when it starts */
const sewer = (M) => M.mf.formulaTable('millrace_sewer', M.MONSTERS);
const fight = (M, units, o) => {
  const w = world(M, units, Object.assign({ phase: 'fight', leader: 1, packs: [{ aggro: true, holder: 1 }, { aggro: false, holder: null }, { aggro: false, holder: null }] }, o || {}));
  return Object.assign(instOf(M, w), { makeUnit: M.worldstate.makeUnit, monsters: sewer(M), heroes: {} });
};
const foe = (M, id, kind, x, y, o) => mon(M, id, 0, x, y, Object.assign({ kind, target: 1, hp: 4000, maxHp: 4000, spellCds: {} }, o || {}));
/* `steps` sub-steps of the monsters' casts and the statuses, `each(i, sc)` first */
function run(M, inst, sc, steps, each) {
  for (let i = 0; i < steps; i++) {
    sc.atMs = i * 100;
    if (each) each(i, sc);
    M.movement.occupancy(inst); M.damage.resolveAttacks(inst, sc); M.spells.castSpells(inst, sc); M.status.tickStatuses(inst, sc); M.spells.dropCasts(inst, sc);
  }
}
/* hero `u`'s bar entry: ability slots with their conditions */
const bar = (M, u, inst, slots, range) => { inst.heroes[u.id] = { role: u.role, range: range || 1, slots: M.conditions.heroSlots(slots.map(([id, ...conditions], i) => ({ id: 's' + i, action: { type: 'ability', id }, conditions })), null), hs: supplySession(M, { bag: { chalked_earth_rune: { loaded: 50 }, chalked_rupture_rune: { loaded: 50 } } }), actionSet: 'hunt' }; return u; };
const cond = (metric) => ({ metric, op: 'eq', value: true });

const cases = {
  rows: (M) => {
    const { FOE_ATTACKS, FOE_ATTACK_SPELLS } = M.FA;
    const bad = M.MS.validate(M.MONSTERS).concat(attackProblems(M.FA, M.MONSTERS, M.AD.ABILITIES, M.ST.STATUSES));
    if (bad.length) return bad.join('; ');
    const t = sewer(M), GROUND = GROUNDS;
    for (const [kind, list] of Object.entries(FOE_ATTACKS)) {
      if (!M.MONSTERS[kind]) return kind + ' is no monster';
      const row = kind === 'lord_krell' ? M.rows.huntPlayOf('krells_hold_hall').monsters[kind] : GROUND[kind] ? M.mf.formulaTable(GROUND[kind], M.MONSTERS)[kind] : t[kind], casts = M.MS.castsOf(row);
      for (const a of list) if (!casts.includes(a.id) || !M.MS.hasCounter(M.MS.spellOn(row, a.id))) return kind + ' does not play ' + a.id + ' where it stands: ' + casts;
      const boss = list.length === 3;
      if (kind === 'lord_krell' ? list.map((a) => a.kills).join() !== '1,2,3' : boss ? list.map((a) => a.risk).join() !== 'careful,steady,bold' : list.length !== 1 || !(list[0].kills > 0)) return kind + ' teaches ' + JSON.stringify(list);
    }
    /* a crushing blow stands in for the role's own wind-up: one monster never winds up two */
    if (M.MS.castsOf(t.rat_king).includes('tail_lash') || M.MS.castsOf(t.rat_king).length !== 3) return 'the Rat King casts ' + M.MS.castsOf(t.rat_king);
    /* the bounds an attack has are not a plain spell's */
    const plain = { n: 'X', shape: 'group', range: 6, windupMs: 2000, cdMs: 20000, hitPm: 10000, element: null };
    if (!M.MS.validateSpell(plain, 'x').length || M.MS.validateSpell({ ...plain, counter: 'parry' }, 'x').length) return 'only an attack with a Counter may hit for ten blows';
    if (!M.MS.validateSpell({ ...plain, hitPm: 1000, shape: 'strike' }, 'x').length) return 'a strike with no Counter passed';
    if (!(Object.keys(FOE_ATTACK_SPELLS).length >= 8)) return 'the Sewer has eight attacks';
    return null;
  },
  hide: (M) => {
    const tank = H(M, 1, 13, 3, 'tank', { target: 10 }), bow = H(M, 2, 11, 3, 'ranger', { target: 11 });
    const bat = foe(M, 10, 'culvert_bat', 14, 3), rat = foe(M, 11, 'drain_rat', 13, 4, { spellCds: { feed: 1e9 } });
    const inst = fight(M, [tank, bow, bat, rat]);
    const sc = recorder(M, 3);
    let seen = null, hit = null, tick = null, told = 0;
    run(M, inst, sc, 60, (i) => {
      if (i !== 20) return;
      seen = M.units.engagedFoesOf(inst, SIDE.company).map((m) => m.id).join();
      const said = () => of(sc, 'miss', (e) => e.hidden === true && e.t === 10).length, before = said();
      hit = M.damage.landHit(inst, sc, tank, bat, 100, null, { id: 'basic' });
      tick = M.damage.landHit(inst, sc, tank, bat, 100, null, { id: 'bleed', dot: true });
      told = said() - before;
    });
    const start = of(sc, 'spell', (e) => e.spell === 'roost')[0], end = of(sc, 'spell_end', (e) => e.spell === 'roost')[0];
    if (!start || start.hide !== true || !end || end.why !== 'landed' || end.atMs - start.atMs !== 3000) return 'the Roost did not run its 3 s: ' + JSON.stringify([start, end]);
    if (seen !== '11') return 'heroes still turn to a hiding bat: ' + seen;
    if (hit.dmg !== 0 || tick.dmg !== 0 || of(sc, 'dmg', (e) => e.t === 10 && e.atMs > start.atMs && e.atMs < end.atMs).length) return 'a hiding bat was hit';
    if (told !== 1) return 'the blow at a hiding bat did not say so once';
    const bite = of(sc, 'dmg', (e) => e.ability === 'roost');
    if (bite.length !== 1 || bite[0].t !== 2) return 'the bite did not land on the one hero who is not a tank: ' + JSON.stringify(bite);
    if (M.units.engagedFoesOf(inst, SIDE.company).length !== 2) return 'the bat never came back into the fight';
    /* alone, it is the foe there is */
    const solo = fight(M, [H(M, 1, 13, 3, 'tank', { target: 10 }), foe(M, 10, 'culvert_bat', 14, 3)]);
    const s2 = recorder(M, 3); run(M, solo, s2, 10);
    if (M.units.engagedFoesOf(solo, SIDE.company).map((m) => m.id).join() !== '10') return 'a lone hiding monster left the fight';
    /* THE COUNTER: the bow's Mark, on "an enemy is hiding", at the bat while the hero fights the rat; already Marked or not */
    const b2 = foe(M, 10, 'culvert_bat', 14, 3, { markPm: 100, markUntil: 1e9 }), i2 = fight(M, [H(M, 1, 13, 3, 'tank', { target: 10 }), H(M, 2, 11, 3, 'ranger', { target: 11 }), b2, foe(M, 11, 'drain_rat', 13, 4, { spellCds: { feed: 1e9 } })]);
    bar(M, i2.world.units[1], i2, [['hunters_mark', cond('enemy_hiding')]], 6);
    const s3 = recorder(M, 3);
    run(M, i2, s3, 60, () => M.abilities.castAbilities(i2, s3));
    const c = of(s3, 'counter');
    if (c.length !== 1 || c[0].ok !== true || c[0].u !== 2 || c[0].t !== 10 || c[0].ability !== 'hunters_mark' || c[0].spell !== 'roost') return 'the Mark did not counter the Roost: ' + JSON.stringify(c);
    if (of(s3, 'spell_end')[0].why !== 'countered' || of(s3, 'dmg', (e) => e.ability === 'roost').length) return 'a countered Roost still bit';
    return null;
  },
  /* CAREFUL SOFTENS THE ATTACKS (danger.js RISKS attackPm), a hit and a tick alike, and no other blow */
  careful: (M) => {
    const pm = M.DG.RISKS.careful.attackPm;
    const took = (risk, kind, id) => {
      const inst = fight(M, [H(M, 1, 13, 3, 'tank', { target: 10 }), H(M, 2, 11, 3, 'ranger', { target: 10 }), foe(M, 10, kind, 14, 3, { spellCds: Object.fromEntries(M.MS.castsOf(sewer(M)[kind]).filter((x) => x !== id).map((x) => [x, 1e9])) })], { risk, danger: 0, low: 1000, lowHero: null, lowBy: '' });
      const sc = recorder(M, 5); run(M, inst, sc, 80);
      const all = of(sc, 'dmg', (e) => e.u === 10), mine = (e) => e.ability === id || e.dot === true;
      return all.filter(mine).map((e) => e.amount || e.dmg);
    };
    for (const [kind, id] of [['culvert_bat', 'roost'], ['rat_king', 'crushing_lash'], ['rat_king', 'sewer_fever']]) {
      const s = took('steady', kind, id), c = took('careful', kind, id);
      if (!s.length || s.length !== c.length) return id + ' did not land alike: ' + JSON.stringify([s, c]);
      /* (whole numbers: the softened blow is rounded before the attack takes its share of it, so half of that share either way, and one more) */
      const slack = 1 + (M.FA.FOE_ATTACK_SPELLS[id].hitPm || 0) / 2000;
      if (c.some((n, i) => Math.abs(n - (s[i] * pm) / 1000) > slack) || c.reduce((a, b) => a + b, 0) >= s.reduce((a, b) => a + b, 0)) return id + ' deals ' + c + ' on Careful against ' + s + ' on Steady, not ' + pm / 1000 + ' of it';
    }
    if (pm !== 250) return 'the Risk tooltip says a quarter (glossary.js tip_risk): change its words with the number';
    for (const base of [40, 7, 1]) {
      const at = (risk) => M.foe.attackHit({ world: { risk } }, base);
      if (at('steady') !== base || at('bold') !== base || at(undefined) !== base) return 'an attack is softened off Careful';
      if (at('careful') !== Math.max(1, Math.round((base * pm) / 1000))) return 'Careful lets ' + at('careful') + ' of ' + base;
    }
    return null;
  },
  crush: (M) => {
    const play = (kind, id, o) => {
      const row = M.FA.FOE_ATTACK_SPELLS[id];
      const t = H(M, 1, 13, 3, 'tank', { target: 10 });
      if (!o.bare) t.shieldWorn = true;
      const k = foe(M, 10, kind, 14, 3), inst = fight(M, [t, k]);
      inst.monsters = { ...inst.monsters, [kind]: { ...inst.monsters[kind], spells: [id], spellRows: { [id]: row } } };
      /* THE COUNTER, cast from the bar as "an enemy is winding up at me" holds: it lays Standing Fast, under which the blow lands */
      if (o.held) bar(M, t, inst, [['stand_fast', { metric: 'enemy_casting', op: 'gte', value: 1, subject: 'self' }]]);
      const sc = recorder(M, 5); run(M, inst, sc, 25, o.held ? () => M.abilities.castAbilities(inst, sc) : null);
      return { sc, hit: of(sc, 'dmg', (e) => e.ability === id)[0] };
    };
    /* the Kobold's swing at one hero, and the Rat King's lash over the ground in front of him */
    for (const [kind, id] of [['kobold_tosher', 'hook_swing'], ['rat_king', 'crushing_lash']]) {
      const open = play(kind, id, {}), held = play(kind, id, { held: true }), bare = play(kind, id, { bare: true });
      if (!open.hit || !held.hit) return id + ' never landed';
      /* the same dice: the braced blow is a quarter of the open one, less Standing Fast's own share (a rounding each way) */
      if (Math.abs(held.hit.amount - open.hit.amount * 0.25 * (1 + M.ST.STATUSES.standing_fast.takenPm / 1000)) > 2 || open.hit.amount < 20) return 'the braced ' + id + ' took ' + held.hit.amount + ' of ' + open.hit.amount;
      if (of(open.sc, 'counter').length || of(held.sc, 'counter', (e) => e.ok && e.u === 1 && e.t === 10 && e.spell === id).length !== 1) return 'only the braced ' + id + ' is countered';
      if (bare.hit.amount !== open.hit.amount) return 'a worn shield braced ' + id + ': ' + open.hit.amount + ' of ' + bare.hit.amount;
    }
    /* the tank who holds the Rat King's lash holds it for the hero beside: a quarter of it, against the whole blow with nobody braced */
    const beside = (held) => {
      const row = M.FA.FOE_ATTACK_SPELLS.crushing_lash, t = H(M, 1, 13, 3, 'tank', { target: 10 }), d = H(M, 2, 13, 4, 'melee_dps', { target: 10 });
      const inst = fight(M, [t, d, foe(M, 10, 'rat_king', 14, 3)]);
      inst.monsters = { ...inst.monsters, rat_king: { ...inst.monsters.rat_king, spells: ['crushing_lash'], spellRows: { crushing_lash: row } } };
      if (held) bar(M, t, inst, [['stand_fast', { metric: 'enemy_casting', op: 'gte', value: 1, subject: 'self' }]]);
      const sc = recorder(M, 5); run(M, inst, sc, 25, held ? () => M.abilities.castAbilities(inst, sc) : null);
      return { hit: of(sc, 'dmg', (e) => e.ability === 'crushing_lash' && e.t === 2).map((e) => e.amount)[0] || 0, met: of(sc, 'counter', (e) => e.ok).length };
    };
    const alone = beside(false), kept = beside(true);
    if (alone.hit < 20 || alone.met !== 0 || kept.met !== 1 || kept.hit > alone.hit * 0.3 + 1 || kept.hit < alone.hit * 0.2 - 1) return 'the hero beside a braced tank took ' + JSON.stringify(kept) + ' of ' + JSON.stringify(alone);
    /* THE FRONT: a Kobold that has turned on the bowman still swings at the tank, whose Counter it is, and at the bowman once no tank stands */
    const swung = (tankUp) => {
      const k = foe(M, 10, 'kobold_tosher', 14, 3, { target: 1 });
      const inst = fight(M, [H(M, 1, 11, 3, 'ranger', { target: 10 }), H(M, 2, 13, 3, 'tank', { target: 10, ...(tankUp ? {} : { alive: false, hp: 0 }) }), k]);
      const sc = recorder(M, 5); run(M, inst, sc, 25);
      return of(sc, 'dmg', (e) => e.ability === 'hook_swing').map((e) => e.t).join();
    };
    if (swung(true) !== '2' || swung(false) !== '1') return 'a Hook Swing lands on ' + swung(true) + ' beside a tank, and on ' + swung(false) + ' with none standing';
    return null;
  },
  'only-counter': (M) => {
    const t = H(M, 1, 13, 3, 'melee_dps', { target: 10 }), k = foe(M, 10, 'kobold_tosher', 14, 3), inst = fight(M, [t, k]);
    bar(M, t, inst, [['stagger', cond('target_winding_up')]]);
    const sc = recorder(M, 7); run(M, inst, sc, 30, () => M.abilities.castAbilities(inst, sc));
    if (!of(sc, 'cast', (e) => e.ability === 'stagger').length) return 'CONTROL: Stagger never fired';
    if (of(sc, 'spell_end')[0].why !== 'landed') return 'Stagger ended a Hook Swing';
    const no = of(sc, 'counter');
    if (no.length !== 1 || no[0].ok !== false || no[0].ability !== 'stagger') return 'Stagger met the attack without No Effect: ' + JSON.stringify(no);
    /* a boss's two in a row (monster-spells.js STOPPED): his attack is no less its Counter's, never firm, and neither starts nor clears the count */
    const boss = (counter) => {
      const u = foe(M, 10, 'rat_king', 14, 3, { spellCds: { '*stopped': 2, drain_ambush: 1e9, sewer_fever: 1e9 } }), i = fight(M, [H(M, 1, 13, 3, 'tank', { target: 10 }), u]), s = recorder(M, 7);
      for (let ms = 0; ms <= 60000 && !of(s, 'spell_end').length; ms += 100) {
        s.atMs = ms; M.movement.occupancy(i); M.spells.castSpells(i, s);
        if (u.cast && u.cast.left < u.cast.ms / 2) { M.spells.interrupt(i, u, s, i.world.units[0], 'stagger'); if (counter) M.foe.counterLands(i, s, i.world.units[0], u, u.cast.counter); }
      }
      return { spell: of(s, 'spell')[0], end: (of(s, 'spell_end')[0] || {}).why, left: u.spellCds['*stopped'] };
    };
    const met = boss(false);
    if (!met.spell || met.spell.firm || !M.FA.isAttack(met.spell.spell) || met.end !== 'landed' || met.left !== 2) return "a boss's attack with a Counter reads his two in a row: " + JSON.stringify(met);
    /* a Parry standing on it turns nothing and is kept for the next blow */
    const p = foe(M, 10, 'kobold_tosher', 14, 3, { statuses: [{ s: 'parried', src: 1, left: 60000, next: 0, scale: 1000 }], swingLeftMs: 60000 }), i2 = fight(M, [H(M, 1, 13, 3, 'tank', { target: 10 }), p]);
    const s2 = recorder(M, 7); run(M, i2, s2, 21);
    if (of(s2, 'spell_end')[0].why !== 'landed' || !of(s2, 'dmg', (e) => e.ability === 'hook_swing').length) return 'a Parry turned a Hook Swing';
    if (of(s2, 'counter', (e) => e.ok === false && e.ability === 'parry' && e.u === 1).length !== 1 || !p.statuses.some((s) => s.s === 'parried')) return 'the Parry was spent, or said nothing';
    /* a plain wind-up is still Stagger's */
    const slime = foe(M, 10, 'sump_slime', 14, 3, { spellCds: { thick_skin: 1e9 } }), i3 = fight(M, [H(M, 1, 13, 3, 'melee_dps', { target: 10 }), slime]);
    bar(M, i3.world.units[0], i3, [['stagger', cond('target_winding_up')]]);
    const s3 = recorder(M, 7); run(M, i3, s3, 30, () => M.abilities.castAbilities(i3, s3));
    const e3 = of(s3, 'spell_end')[0];
    return e3 && e3.why === 'interrupted' && !of(s3, 'counter').length ? null : 'Stagger no longer ends a plain wind-up: ' + JSON.stringify(e3);
  },
  shell: (M) => {
    const t = H(M, 1, 13, 3, 'melee_dps', { target: 10 }), slime = foe(M, 10, 'sump_slime', 14, 3, { spellCds: { mf_brute: 1e9 } }), inst = fight(M, [t, slime]);
    const sc = recorder(M, 9);
    const blow = () => { const s = recorder(M, 11); const r = M.damage.landHit(inst, Object.assign(s, { atMs: 0 }), t, slime, 400, null, { id: 'basic' }); return r.dmg; };
    const open = blow();
    run(M, inst, sc, 14);
    if (!slime.statuses || !slime.statuses.some((s) => s.s === 'thick_skin')) return 'the shell never went up';
    const shelled = blow();
    if (Math.abs(shelled - open * 0.6) > 1 || open < 20) return 'the shell kept ' + shelled + ' of ' + open + ', not 60%';
    if (M.foe.counterLands(inst, sc, t, slime, 'rend') || !slime.statuses.length) return 'a Rend broke a shell';
    M.status.applyStatus(inst, slime, M.ST.STATUSES.armor_break, { u: 1, maxHit: 1, runeTier: 1 }, sc);
    if (!slime.statuses.some((s) => s.s === 'thick_skin')) return 'Armor Break alone broke the shell';
    slime.statuses = slime.statuses.filter((s) => s.s !== 'armor_break');
    if (!M.foe.counterLands(inst, sc, t, slime, 'crack_plate') || slime.statuses.length) return 'the Counter did not break the shell';
    if (of(sc, 'counter', (e) => e.ok && e.spell === 'thick_skin' && e.ability === 'crack_plate').length !== 1) return 'the broken shell was not said';
    return blow() === open ? null : 'the monster still kept a share of a blow';
  },
  feed: (M) => {
    const play = (hp, slots) => {
      const t = H(M, 1, 13, 3, 'melee_dps', { target: 11 }), rat = foe(M, 10, 'drain_rat', 14, 3, { hp }), other = foe(M, 11, 'drain_rat', 13, 4, { spellCds: { feed: 1e9 } }), inst = fight(M, [t, rat, other]);
      if (slots) bar(M, t, inst, slots);
      const sc = recorder(M, 13); run(M, inst, sc, 80, slots ? () => M.abilities.castAbilities(inst, sc) : null);
      return { sc, rat, inst };
    };
    if (of(play(2400).sc, 'spell').length) return 'a rat at 60% of its health started to feed';
    const fed = play(2000);
    if (fed.rat.hp !== 2000 + 6 * 80) return 'six seconds of feeding put back ' + (fed.rat.hp - 2000) + ', not 2% a second of 4,000';
    /* its healing is a monster's mend (it names its spell), never a hero's: the settle's tally throws on a healer it does not know */
    const heals = of(fed.sc, 'heal', (e) => e.t === 10);
    if (heals.length !== 6 || !heals.every((e) => e.spell === 'feed' && e.ability === undefined)) return 'a feeding rat heals as a hero does: ' + JSON.stringify(heals[0]);
    M.tally.tallyEvents(fed.sc.events, M.tally.rosterOf(fed.inst.world));
    /* THE COUNTER: the axes' Rend, on "an enemy is healing itself", at the feeding rat while the hero fights the other */
    const cut = play(2000, [['rend', cond('enemy_healing')]]);
    const c = of(cut.sc, 'counter');
    if (c.length !== 1 || !c[0].ok || c[0].t !== 10 || c[0].spell !== 'feed') return 'the Rend did not stop the feeding rat: ' + JSON.stringify(c);
    return of(cut.sc, 'heal', (e) => e.t === 10).length <= 1 ? null : 'it kept feeding';
  },
  /* A COUNTER IS ALWAYS READY FOR THE ATTACK IT STOPS, on its slot's condition: its cooldown is not waited on, and only then */
  always: (M) => {
    const DOWN = 600000;
    /* `ability` cooling down for ten minutes, on `on` (or no condition), at a monster doing `spell` */
    const play = (ability, on, kind, spell, role, o) => {
      const h = H(M, 1, role === 'ranger' ? 10 : 13, 3, role, Object.assign({ target: 11, cds: { [ability]: DOWN } }, o || {}));
      const other = M.MS.castsOf(sewer(M)[kind]).filter((x) => x !== spell).map((x) => [x, 1e9]);
      const m = foe(M, 10, kind, 14, 3, { hp: 1900, spellCds: Object.fromEntries(other) }), idle = foe(M, 11, 'drain_rat', 13, 4, { spellCds: { feed: 1e9 } });
      const inst = fight(M, [h, m, idle]);
      bar(M, h, inst, [on ? [ability, cond(on)] : [ability]], role === 'ranger' ? 6 : 1);
      const sc = recorder(M, 23); let low = 500; run(M, inst, sc, 60, () => { M.abilities.castAbilities(inst, sc); low = Math.min(low, h.mana); });
      return { ok: of(sc, 'counter', (e) => e.ok === true && e.spell === spell).length, casts: of(sc, 'cast', (e) => e.ability === ability).length, low, h };
    };
    for (const [ability, on, kind, spell, role] of [['hunters_mark', 'enemy_hiding', 'culvert_bat', 'roost', 'ranger'], ['crack_plate', 'enemy_in_shell', 'sump_slime', 'thick_skin', 'melee_dps'],
      ['rend', 'enemy_healing', 'drain_rat', 'feed', 'melee_dps'], ['stand_fast', 'target_winding_up', 'kobold_tosher', 'hook_swing', 'tank']]) {
      const r = play(ability, on, kind, spell, role, ability === 'stand_fast' ? { target: 10 } : null);
      if (r.ok !== 1 || r.casts !== 1) return ability + ' on cooldown answered ' + spell + ' ' + r.ok + ' times in ' + r.casts + ' casts';
      /* it is a cast like any other: its mana paid, its cooldown begun again */
      if (!(r.low < 500 || M.AD.ABILITIES[ability].mana === 0) || !(r.h.cds[ability] > 0 && r.h.cds[ability] < DOWN)) return ability + ' was free: mana ' + r.low + ', ready again at ' + r.h.cds[ability];
    }
    /* (Clear Spring asks for a rune, so its rule is read by itself: while anyone beside it is poisoned) */
    const ill = H(M, 2, 11, 3, 'ranger'), well = H(M, 4, 9, 3, 'healer'), i4 = fight(M, [well, ill, foe(M, 10, 'cistern_spider', 14, 3)]), spring = M.AD.ABILITIES.clear_spring;
    if (M.foe.answers(i4, well, spring, null)) return 'Clear Spring skips its cooldown with nobody poisoned';
    M.status.applyStatus(i4, ill, M.ST.STATUSES.venom, { u: 10, maxHit: 5, runeTier: 1 }, recorder(M, 1));
    if (!M.foe.answers(i4, well, spring, null) || M.foe.answers(i4, well, M.AD.ABILITIES.circle_of_renewal, null)) return 'Clear Spring alone is ready for a poisoned party';
    /* AN AIMED SLOT IS USED AS EVER while no attack stands (it aims, it never waits): the same casts as a slot with no condition */
    const calm = (on) => { const h = H(M, 1, 13, 3, 'melee_dps', { target: 10 }), inst = fight(M, [h, foe(M, 10, 'drain_rat', 14, 3, { spellCds: { feed: 1e9 } })]); bar(M, h, inst, [on ? ['rend', cond(on)] : ['rend']]);
      const sc = recorder(M, 23); run(M, inst, sc, 200, () => M.abilities.castAbilities(inst, sc)); return of(sc, 'cast', (e) => e.ability === 'rend').map((e) => e.atMs + ':' + e.t).join(); };
    if (!calm(null) || calm('enemy_healing') !== calm(null)) return 'Rend set to a healing enemy was held back: ' + calm('enemy_healing') + ' against ' + calm(null);
    /* a slot with no condition waits on its cooldown, whatever the monsters do; so does another ability on the same condition */
    const free = play('crack_plate', null, 'sump_slime', 'thick_skin', 'melee_dps', { target: 10 });
    if (free.casts) return 'a slot with no condition skipped its cooldown';
    if (play('rend', 'enemy_in_shell', 'sump_slime', 'thick_skin', 'melee_dps').casts) return 'a Rend skipped its cooldown at a shell';
    if (play('hunters_mark', 'enemy_healing', 'drain_rat', 'feed', 'ranger').casts) return 'a Mark skipped its cooldown at a feeding rat';
    return null;
  },
  poison: (M) => {
    const party = [H(M, 1, 13, 3, 'tank', { target: 10 }), H(M, 2, 11, 3, 'ranger'), H(M, 3, 10, 4, 'mage'), H(M, 4, 9, 3, 'healer')];
    const sp = foe(M, 10, 'cistern_spider', 14, 3, { spellCds: { mf_brute: 1e9 } }), inst = fight(M, [...party, sp]);
    const sc = recorder(M, 15); let lifted = null;
    run(M, inst, sc, 60, (i) => {
      if (i !== 45) return;
      for (const h of party) if (!h.statuses || !h.statuses.some((s) => s.s === 'venom')) lifted = 'hero ' + h.id + ' is not poisoned';
      if (!lifted && (M.foe.counterLifts(inst, sc, party[3], 'ward') || party.some((h) => !h.statuses.length))) lifted = 'another ability lifted the poison';
      if (!lifted && M.ST.harmful(M.ST.STATUSES.venom)) lifted = 'a cleanse takes the poison off';
      if (!lifted) M.foe.counterLifts(inst, sc, party[3], 'clear_spring');
    });
    if (lifted) return lifted;
    if (party.some((h) => h.statuses.length)) return 'the Counter left a hero poisoned';
    const c = of(sc, 'counter');
    if (c.length !== 1 || !c[0].ok || c[0].u !== 4 || c[0].t !== 10 || c[0].spell !== 'venom') return 'one attack is one countered line: ' + JSON.stringify(c);
    const per = party.map((h) => of(sc, 'dmg', (e) => e.t === h.id && e.ability === 'venom').length);
    return per.every((n) => n === 3) ? null : 'the venom ticked ' + per + ' times by the 4.5 s mark, not 3 each';
  },
  turns: (M) => {
    const t = H(M, 1, 13, 3, 'tank', { target: 10, hp: 9e6, maxHp: 9e6 });
    const pull = [[14, 3], [13, 4], [12, 3], [13, 2], [14, 4], [12, 4], [12, 2], [14, 2]].map(([x, y], i) => foe(M, 10 + i, 'sump_slime', x, y, { spellCds: { mf_brute: 1e9 } }));
    const inst = fight(M, [t, ...pull]);
    const sc = recorder(M, 17); run(M, inst, sc, 600);
    const at = of(sc, 'spell', (e) => e.spell === 'thick_skin').map((e) => e.atMs), gate = M.FA.ATTACKS.gateMs;
    if (at.length < 4) return 'only ' + at.length + ' started in a minute';
    for (let i = 1; i < at.length; i++) if (at[i] - at[i - 1] < gate - 100) return 'two started ' + (at[i] - at[i - 1]) + ' ms apart';
    return null;
  },
  conditions: (M) => {
    const t = H(M, 1, 13, 3, 'ranger', { target: 11 }), a = foe(M, 10, 'culvert_bat', 14, 3), b = foe(M, 11, 'drain_rat', 13, 4), inst = fight(M, [t, a, b]);
    const h = { range: 6, hs: {} };
    /* the monster a test found, else whether it holds: the three about an enemy AIM, so with none to find they hold and aim at nobody */
    let free = 0;
    const holds = (m) => { const cx = { inst, u: t, h, slot: { action: { type: 'ability', id: 'hunters_mark' }, conditions: [] }, atMs: 0 }; const ok = M.conditions.holds(cx, cond(m)); if (m !== 'party_poisoned' && !ok) free++; return cx.foe ? cx.foe.id : ok && m === 'party_poisoned'; };
    const all = ['enemy_hiding', 'enemy_in_shell', 'enemy_healing', 'party_poisoned'];
    if (all.some(holds)) return 'a condition found an attack with none standing';
    a.cast = { s: 'roost', ms: 4000, left: 2000, kind: 'strike', x: 13, y: 3, dx: 0, dy: 0, r: 0, len: 0, hide: true, counter: 'hunters_mark' };
    if (holds('enemy_hiding') !== 10) return 'a hiding bat was not found';
    h.range = 1; a.x = 20;
    if (holds('enemy_hiding')) return 'a monster out of reach was found';
    a.cast = null; a.x = 14; h.range = 6;
    const st = (s, left = 1000) => [{ s, src: 10, left, next: 500, scale: 1000 }];
    a.statuses = st('thick_skin'); if (holds('enemy_in_shell') !== 10 || holds('enemy_healing')) return 'a shell was not read';
    a.statuses = st('feed'); if (holds('enemy_healing') !== 10 || holds('enemy_in_shell')) return 'feeding was not read';
    b.statuses = st('feed'); if (holds('enemy_healing') !== 11) return "the hero's own target does not come first";
    t.statuses = st('venom'); if (holds('party_poisoned') !== true) return 'poison on the party was not read';
    t.statuses = st('venom', 0); if (holds('party_poisoned')) return 'spent poison was read';
    if (free) return 'an aim held its slot back ' + free + ' times';
    const stop = (m) => M.conditions.stopRulesProblem([{ conditions: [cond(m)], join: 'and', forMs: 0 }]);
    return stop('party_poisoned') || all.slice(0, 3).some((m) => !stop(m)) ? 'a stop rule may aim, or may not read poison: ' + JSON.stringify(all.map(stop)) : null;
  },
};

cases.lore = (M) => {
  const L = M.lore;
  const t = sewer(M), hall = M.hall.hallTable('krells_hold_hall', M.MONSTERS);
  if (!L.winTeaches('rat_king', t.rat_king) || L.winTeaches('drain_rat', t.drain_rat) || L.winTeaches('rat_king', M.MONSTERS.rat_king) || L.winTeaches('rat_king', null)) return 'a win teaches only where the boss used his attacks';
  if (!hall || !hall.rat_king || L.winTeaches('rat_king', hall.rat_king)) return 'a Rat King off his ground, on his catalogue spells, taught one';
  const c = L.makeWinCounter();
  c.record('boss_win', 1, { target: 'rat_king', risk: 'bold' }); c.record('boss_win', 1, { target: 'rat_king', risk: 'careful' }); c.record('boss_win', 1, { target: 'rat_king', risk: 'bold' });
  c.record('kill_monster', 1, { target: 'rat_king', risk: 'bold' }); c.record('boss_win', 1, { target: 'rat_king', risk: 'reckless' }); c.record('boss_win', 1, { target: 'no id', risk: 'bold' });
  const ops = L.bossWinOps(c);
  if (JSON.stringify(ops.map((o) => [o.kind, o.key, o.period, o.add])) !== JSON.stringify([['stat', 'ev:boss_win:bold:rat_king', '', 2], ['stat', 'ev:boss_win:careful:rat_king', '', 1]])) return 'the ops are ' + JSON.stringify(ops);
  return ops.every((o) => o.key.length <= 64) && L.bossWinOps(null).length === 0 ? null : 'a key past 64';
};

cases.switch = (M) => {
  const S = M.FA.ATTACK_SWITCH, kinds = Object.keys(M.FA.FOE_ATTACKS), offered = () => M.CM.offeredMetrics().filter((m) => m.attack).map((m) => m.id).join();
  const rat = () => M.MS.castsOf(M.mf.formulaRow(M.MONSTERS.rat_king, 'millrace_sewer', 'rat_king')).join();
  const on = [rat(), offered()];
  S.live = false;
  try {
    if (kinds.some((k) => M.FA.attacksOf(k).length) || M.FA.callAttacksOf('rat_king_called') !== null) return 'a creature keeps its attacks with the switch off';
    if (rat().split(',').some((id) => M.FA.isAttack(id)) || M.rows.huntPlayOf('millrace_sewer_called').monsters) return 'a hunt still plays them with the switch off';
    if (offered() !== '' || M.CM.offeredMetrics().length !== M.CM.METRICS.length - M.CM.METRICS.filter((m) => m.attack).length) return 'the Action Bar offers ' + offered() + ' with the switch off';
    if (M.lore.winTeaches('rat_king', sewer(M).rat_king)) return 'a win is counted with the switch off';
  } finally { S.live = true; }
  if (!on[0].includes('drain_ambush') || !on[1].startsWith('enemy_hiding,enemy_in_shell,enemy_healing,') || !on[1].endsWith(',party_poisoned')) return 'CONTROL: on, they are ' + JSON.stringify(on);
  /* ON FOR THE FIRST BOSS ALONE: one still waiting is as he was, on his ground, in his called room and in his Hall, and no condition for him is offered */
  const LATER = ['rook_poacher', 'chief_coppercap', 'captain_hask', 'smolder', 'lord_krell'], hall = () => M.rows.huntPlayOf('krells_hold_hall').monsters.lord_krell.spells.join();
  const krell = hall();
  S.waiting = LATER.slice();
  try {
    if (offered() !== 'enemy_hiding,enemy_in_shell,enemy_healing,party_poisoned') return 'with the later bosses waiting the Action Bar offers ' + offered();
    if (LATER.some((k) => M.FA.attacksOf(k).length) || M.FA.callAttacksOf('chief_coppercap_called') !== null || !M.FA.attacksOf('rat_king').length) return 'a boss still waiting has his attacks, or the first lost his';
    if (hall() !== M.MONSTERS.lord_krell.spells.join() || krell !== 'rake_the_coals,to_me,raise_the_colors,call_the_fire') return 'Krell plays ' + hall() + ' while he waits and ' + krell + ' once he is on';
    for (const k of LATER) { S.waiting = LATER.filter((x) => x !== k); if (M.FA.attacksOf(k).length !== 3) return k + ' has no attacks once he is off the list'; }
    S.waiting = LATER.filter((k) => k !== 'rook_poacher');
    return offered() === 'enemy_hiding,enemy_in_shell,enemy_healing,enemy_calling,party_poisoned' ? null : 'with Rook on the Action Bar offers ' + offered();
  } finally { S.waiting = []; }
};

cases.account = (M) => {
  const S = M.FA.ATTACK_SWITCH, W = M.FA.withAttacks, offered = () => M.CM.offeredMetrics().some((m) => m.attack);
  const casts = () => ['drain_ambush', M.MS.castsOf(M.rows.swingRows('millrace_sewer', M.rows.huntPlayOf('millrace_sewer'), true).rat_king)].reduce((id, l) => l.includes(id));
  const room = () => !!M.rows.huntPlayOf('millrace_sewer_called').monsters;
  const sim = (attacks) => { const seen = []; try { M.cs.simulateHuntInstance({ members: [] }, { toMs: 0, get ground() { seen.push(M.FA.attacksOn('rat_king')); throw new Error('read'); }, attacks }); } catch (e) { if (e.message !== 'read') throw e; } return seen[0]; };
  S.live = false;
  try {
    const got = [casts(), W(true, casts), W(false, casts), W(true, casts), W(true, room), W(false, room)].join();
    if (got !== 'false,true,false,true,true,false') return 'fights side by side read ' + got;
    if (W(true, () => W(false, casts)) || !W(true, () => { W(false, casts); return casts(); })) return 'one fight inside another leaves its word behind';
    try { W(true, () => { throw new Error('x'); }); } catch { /* the fight failed */ }
    if (casts()) return 'a fight that failed left them on';
    if (sim(true) !== true || sim(undefined) !== false) return 'the engine plays a hunt told so with ' + sim(true) + ', and one told nothing with ' + sim(undefined);
    if (offered()) return 'the Action Bar offers them to everyone';
    S.mine = true;
    if (!offered()) return 'the account that has them is offered no condition';
    return sim(undefined) === false && sim(true) === true ? null : "the page's word reached a fight";
  } finally { S.live = true; S.mine = false; }
};

cases.broken = (M) => {
  const play = M.rows.huntPlayOf('great_drain'), rowsOf = (list) => M.rows.swingRows('great_drain', play, true, list), king = (list) => rowsOf(list).rat_king_clan;
  const all = M.MS.castsOf(king(undefined));
  if (all.length !== 3) return 'the clan Rat King starts with ' + all;
  if (rowsOf([]) !== rowsOf(undefined)) return 'a fight with nothing Broken plays other rows';
  if (M.MS.castsOf(king([all[1]])).join() !== [all[0], all[2]].join()) return 'one Broken attack leaves ' + M.MS.castsOf(king([all[1]]));
  if (M.MS.castsOf(king(all)).length) return 'every attack Broken still leaves ' + M.MS.castsOf(king(all));
  if (['hp', 'atk', 'def', 'xp'].some((k) => king(all)[k] !== king(undefined)[k])) return 'a break changed more than his attacks';
  return M.MS.castsOf(king(undefined)).length === 3 ? null : 'a break in one clan\'s fight reached another\'s';
};
cases.called = (M) => {
  const t = M.rows.huntPlayOf('millrace_sewer_called').monsters, king = t && t.rat_king_called, own = M.MONSTERS.rat_king_called;
  if (!king) return 'the called room plays no table of its own';
  if (M.MS.castsOf(king).join() !== 'drain_ambush,sewer_fever,crushing_lash') return 'the called Rat King casts ' + M.MS.castsOf(king);
  for (const [id, r] of Object.entries(M.FA.CALL_ATTACKS.rat_king_called.rows)) {
    const sp = M.MS.spellOn(king, id), base = M.FA.FOE_ATTACK_SPELLS[id];
    if (Object.entries(r).some(([k, v]) => sp[k] !== v) || sp.counter !== base.counter || sp.n !== base.n) return id + ' is not at its called number, or is another attack: ' + JSON.stringify(sp);
    if (M.MS.validateSpell(sp, id).length) return M.MS.validateSpell(sp, id).join();
  }
  if (['hp', 'atk', 'def', 'xp', 'drops', 'phases'].some((k) => king[k] !== own[k])) return 'the called Rat King changed in more than his attacks';
  if (t.drain_rat_called !== M.MONSTERS.drain_rat_called) return 'his adds changed';
  const chief = M.rows.huntPlayOf('coppercap_warrens_called').monsters.chief_coppercap_called;
  if (M.MS.castsOf(chief).join() !== 'slag_crust,polished_cauldron,slag_pour' || M.MS.spellOn(chief, 'slag_pour').hitPm !== M.FA.CALL_ATTACKS.chief_coppercap_called.rows.slag_pour.hitPm) return 'the called Chief casts ' + M.MS.castsOf(chief);
  M.FA.ATTACK_SWITCH.waiting = ['chief_coppercap'];
  try { return M.rows.huntPlayOf('coppercap_warrens_called').monsters ? 'a called room whose boss waits changed' : null; } finally { M.FA.ATTACK_SWITCH.waiting = []; }
};

cases.even = (M) => {
  const plain = { n: 'X', shape: 'cone', len: 2, range: 1, windupMs: 2000, cdMs: 14000, hitPm: 10000, element: null };
  const hit = (sp, hp) => {
    const inst = fight(M, [H(M, 1, 13, 3, 'tank', { target: 10 }), foe(M, 10, 'rat_king_called', 14, 3, { hp })]);
    inst.monsters = { ...inst.monsters, rat_king_called: { ...M.MONSTERS.rat_king_called, spells: ['x'], spellRows: { x: sp } } };
    /* (the fight around it draws other dice on each side, so eight fights' sum) */
    let sum = 0;
    for (let seed = 1; seed <= 8; seed++) { const i2 = JSON.parse(JSON.stringify(inst.world)), it = Object.assign({}, inst, { world: i2 }), sc = recorder(M, seed); run(M, it, sc, 25); sum += (of(sc, 'dmg', (e) => e.ability === 'x')[0] || { amount: 0 }).amount; }
    return sum;
  };
  const lash = M.FA.FOE_ATTACK_SPELLS.crushing_lash, fresh = hit(lash, 4000), late = hit(lash, 400), p1 = hit(plain, 4000), p2 = hit(plain, 400);
  if (!(fresh > 0) || !(p1 > 0)) return 'neither landed: ' + [fresh, late, p1, p2];
  if (!(p2 > p1 * 1.3)) return 'CONTROL: an enraged boss casts a plain spell for ' + p2 + ' after ' + p1;
  return Math.abs(late - fresh) < fresh * 0.1 ? null : 'an enraged Tail Lash hits for ' + late + ' after ' + fresh;
};

cases.hush = (M) => {
  const starts = (sp) => {
    const rat = foe(M, 10, 'rat_king', 14, 3), inst = fight(M, [H(M, 1, 13, 3, 'tank', { target: 10 }), rat]);
    inst.monsters = { ...inst.monsters, rat_king: { ...inst.monsters.rat_king, spells: ['x'], spellRows: { x: sp } } };
    const sc = recorder(M, 5); M.status.applyStatus(inst, rat, M.ST.STATUSES.hushed, { u: 1, maxHit: 1, runeTier: 1 }, sc);
    run(M, inst, sc, 20);
    return of(sc, 'spell').length;
  };
  const lash = M.FA.FOE_ATTACK_SPELLS.crushing_lash, { counter, bracePm, ...plain } = lash;
  if (starts({ ...plain, hitPm: 1000 }) !== 0) return 'CONTROL: a Silenced monster cast a plain spell';
  return starts(lash) === 1 ? null : 'Hush stopped an attack that has a Counter';
};

/* A BOSS'S OWN WIND-UPS on the hunt report (Tyler 2026-12-25: the report never said the Gnawler was interrupted): one lands, one a hero's Stagger ends; a rat's is no boss's */
cases.interrupted = (M) => {
  const end = (u, spell, why, atMs) => ({ type: 'spell_end', atMs, u, spell, why, hits: 0 });
  const roster = { heroes: [1, 2], kinds: { 10: 'gnawler', 11: 'rat' }, scale: { step: 1, fromMs: 0, toMs: 9000, seats: { 1: 0, 2: 1 } } };
  const list = [end(10, 'gnawing_lunge', 'landed', 1000), end(11, 'gnawing_lunge', 'interrupted', 1500), end(10, 'gnawing_lunge', 'interrupted', 2000), end(10, 'gnawing_lunge', 'killed', 3000)];
  const h = M.tally.tallyEvents(list, roster).heroes, got = [1, 2].map((id) => M.report.reportProposal(h[id].report, null, null)).map((r) => [r.attacks, r.countered]);
  return JSON.stringify(got) === JSON.stringify([1, 2].map(() => [{ gnawing_lunge: 2 }, { gnawing_lunge: 1 }])) ? null : 'the report counts ' + JSON.stringify(got);
};

cases.report = (M) => {
  const party = [H(M, 1, 13, 3, 'tank', { target: 10 }), H(M, 2, 11, 3, 'ranger'), H(M, 3, 9, 3, 'healer')];
  const sp = foe(M, 10, 'cistern_spider', 14, 3, { spellCds: { mf_brute: 1e9 } }), bat = foe(M, 11, 'culvert_bat', 13, 4, { spellCds: { roost: 9000 } }), inst = fight(M, [...party, sp, bat]);
  const sc = recorder(M, 19);
  run(M, inst, sc, 200, (i) => { if (i === 30) M.foe.counterLifts(inst, sc, party[2], 'clear_spring'); });
  /* the bat dies with its attack half run: neither landed nor countered */
  bat.alive = false; run(M, inst, sc, 1);
  const roster = { ...M.tally.rosterOf(inst.world), scale: { step: 5, fromMs: 0, toMs: 20000, seats: { 1: 0, 2: 1, 3: 2 } } };
  const whole = M.tally.tallyEvents(sc.events, roster).heroes, met = of(sc, 'spell_end').length;
  for (const id of [1, 2, 3]) if (JSON.stringify([whole[id].report.attacks, whole[id].report.countered]) !== '[{"venom":1,"roost":1},{"venom":1}]') return 'hero ' + id + ' reports ' + JSON.stringify([whole[id].report.attacks, whole[id].report.countered]) + ' of ' + met;
  const cut = sc.events.findIndex((e) => e.type === 'counter'), part = (list) => M.tally.tallyEvents(list, roster).heroes[2].report;
  const fold = M.report.addReport(part(sc.events.slice(0, cut)), part(sc.events.slice(cut)));
  if (JSON.stringify([fold.attacks, fold.countered]) !== '[{"venom":1,"roost":1},{"venom":1}]') return 'cut between the poison and its Counter the report reads ' + JSON.stringify([fold.attacks, fold.countered]);
  const sent = M.report.reportProposal(fold, null, null);
  return JSON.stringify([sent.attacks, sent.countered]) === '[{"roost":1,"venom":1},{"venom":1}]' ? null : 'the settle sends ' + JSON.stringify(sent);
};

/* ── THE LATER BOSSES' OWN RULES ── */
/* boss `kind` on his ground's row, alone with `party`, his other attacks held off; `slots` { hero id: bar slots } */
const GROUNDS = { rook_poacher: 'mosslight_glade', chief_coppercap: 'coppercap_warrens', captain_hask: 'muster_barrows', smolder: 'charwood', lord_krell: 'krells_hold_hall' };
const duel = (M, kind, id, party, o = {}) => {
  const rows = kind === 'lord_krell' ? M.rows.huntPlayOf(GROUNDS[kind]).monsters : M.mf.formulaTable(GROUNDS[kind], M.MONSTERS);
  const boss = foe(M, 10, kind, 14, 3, { spellCds: Object.fromEntries(M.MS.castsOf(rows[kind]).filter((x) => x !== id).map((x) => [x, 1e9])), ...(o.boss || {}) });
  const inst = fight(M, [...party, boss]);
  inst.monsters = rows;
  if (o.caller) inst.ground = { ...inst.ground, pockets: inst.ground.pockets.map((p, i) => (i ? p : { ...p, spawns: [{ monster: kind, x: 14, y: 3 }] })) };
  for (const h of party) if (o.slots && o.slots[h.id]) bar(M, h, inst, o.slots[h.id], 6);
  const sc = recorder(M, 29);
  run(M, inst, sc, o.steps || 60, (i) => { if (o.each) o.each(i, sc, inst, boss); if (o.slots) M.abilities.castAbilities(inst, sc); });
  return { sc, inst, boss, sp: M.FA.FOE_ATTACK_SPELLS[id] };
};
const met = (sc, spell) => of(sc, 'counter', (e) => e.ok === true && e.spell === spell);
/* AN ATTACK THAT CALLS OTHERS IN: they stand beside him on heroes who aren't the tank, never a second pair while one stands, and leave on a reset; the
   Counter in its wind-up brings none */
cases.calls = (M) => {
  for (const [kind, id, what] of [['rook_poacher', 'the_whistle', 'carrion_crow'], ['lord_krell', 'to_me', 'hall_grave_guard']]) {
    const four = () => [H(M, 1, 13, 3, 'tank', { target: 10, hp: 9e6, maxHp: 9e6 }), H(M, 2, 11, 3, 'ranger', { target: 10 }), H(M, 3, 10, 4, 'healer', { target: 10 })];
    const o = { caller: true, steps: 700 }, a = duel(M, kind, id, four(), o), came = a.inst.world.units.filter((u) => u.kind === what);
    if (came.length !== a.sp.count || of(a.sc, 'spell').length !== 1) return id + ' called ' + came.length + ' in ' + of(a.sc, 'spell').length + ' calls while the first still stand';
    if (came.some((u) => u.target === 1 || !u.target) || !came.every((u) => M.leash.isAdd(a.inst, u)) || M.leash.isAdd(a.inst, a.boss)) return 'what ' + id + ' called is on the tank, or is no add';
    M.leash.resetPack(a.inst, 0, a.sc);
    if (a.inst.world.units.some((u) => u.kind === what && u.alive)) return 'what ' + id + ' called stayed after a reset';
    const c = duel(M, kind, id, four(), { ...o, steps: a.sp.windupMs / 100 + 5, each: (i, sc, inst, boss) => { if (i === 10) M.foe.counterLands(inst, sc, inst.world.units[1], boss, a.sp.counter); } });
    if (met(c.sc, id).length !== 1 || c.inst.world.units.some((u) => u.kind === what)) return 'the Counter did not cut ' + id + ' off';
  }
  const low = duel(M, 'lord_krell', 'to_me', [H(M, 1, 13, 3, 'tank', { target: 10 })], { boss: { hp: 1900 } });
  return of(low.sc, 'spell').length ? 'Krell calls under half his Health' : null;
};
/* A MIRROR: an ability of its element does nothing and comes back at the caster; a basic attack, a tick and another element land; its Counter goes
   through and takes it off, and so does the other half of the wand's pair */
cases.mirror = (M) => {
  for (const [kind, id, el, other, counters] of [['chief_coppercap', 'polished_cauldron', 'frost', 'ember', ['fireball', 'hailfall']], ['smolder', 'white_heat', 'ember', 'frost', ['frost_lance', 'ember_dart']]]) {
    const mage = H(M, 1, 11, 3, 'mage', { target: 10 }), r = duel(M, kind, id, [mage], { steps: 14 });
    const hit = (element, ability) => { const s = recorder(M, 31), was = mage.hp, d = M.damage.landHit(r.inst, s, mage, r.boss, 200, element, ability).dmg; return [d > 0, was - mage.hp, of(s, 'counter').map((e) => e.ok).join()]; };
    const back = hit(el, { id: 'x' });
    if (back[0] || !(back[1] > 0) || back[2] !== 'false') return id + ' met its own element with ' + JSON.stringify(back);
    for (const [e, a] of [[other, { id: 'x' }], [el, { id: 'basic' }], [el, { id: 'x', dot: true }]]) { const h = hit(e, a); if (!h[0] || h[1] !== 0) return id + ' threw back ' + JSON.stringify([e, a]); }
    for (const c of counters) {
      const s = recorder(M, 33), st = r.boss.statuses.slice(), h = hit(M.AD.ABILITIES[c].element, { id: c });
      if (!h[0] || h[1] !== 0 || !M.foe.counterLands(r.inst, s, mage, r.boss, c) || r.boss.statuses.length || met(s, id).length !== 1) return c + ' did not break ' + id;
      r.boss.statuses = st;
    }
    if (M.foe.counterLands(r.inst, recorder(M, 1), mage, r.boss, 'hoarfrost')) return 'any spell breaks ' + id;
  }
  return null;
};
/* THE CUT AT THE WEAKEST: the hero with the least of its Health left as it starts, never the tank; a Parry stops it */
cases.weakest = (M) => {
  const four = () => [H(M, 1, 13, 3, 'tank', { target: 10, hp: 900 }), H(M, 2, 11, 3, 'ranger', { hp: 4000 }), H(M, 3, 10, 4, 'mage', { hp: 1500, maxHp: 2000 }), H(M, 4, 9, 3, 'healer', { hp: 4200 })];
  const a = duel(M, 'captain_hask', 'officers_cut', four(), { steps: 25 }), took = of(a.sc, 'dmg', (e) => e.ability === 'officers_cut');
  if (took.map((e) => e.t).join() !== '3') return 'the cut landed on ' + took.map((e) => e.t);
  const sword = four(); sword[1] = H(M, 2, 13, 4, 'melee_dps', { target: 10, hp: 4000 });
  const b = duel(M, 'captain_hask', 'officers_cut', sword, { steps: 25, slots: { 2: [['parry', cond('enemy_aiming')]] } });
  return met(b.sc, 'officers_cut').length === 1 && !of(b.sc, 'dmg', (e) => e.ability === 'officers_cut').length ? null : 'the Parry did not stop the cut: ' + JSON.stringify(of(b.sc, 'counter'));
};
/* WHAT THE REST LEAVE BEHIND: a curse halves healing and raises what is taken, the smoke lowers what is dealt, the Colors raise it, and each Counter
   that takes one off does */
cases.leaves = (M) => {
  const party = () => [H(M, 1, 13, 3, 'tank', { target: 10 }), H(M, 2, 11, 3, 'ranger', { target: 10 })];
  const a = duel(M, 'captain_hask', 'hasks_price', party(), { steps: 14 }), h = a.inst.world.units[1];
  if (M.heal.healTaken(h, 100) !== 75 || M.fx.effectPm(h, 'takenPm') !== 100 || of(a.sc, 'dmg', (e) => e.ability === 'hasks_price').length) return 'the Price left ' + JSON.stringify(h.statuses);
  if (!M.foe.counterLifts(a.inst, a.sc, h, 'clear_spring') || M.heal.healTaken(h, 100) !== 100) return 'the Counter did not lift the Price';
  const b = duel(M, 'smolder', 'drawn_breath', party(), { steps: 42 });
  if (M.fx.effectPm(b.inst.world.units[1], 'dealtPm') !== M.ST.STATUSES.choking.dealtPm || of(b.sc, 'dmg', (e) => e.ability === 'drawn_breath').length !== 2) return 'the Breath left ' + JSON.stringify(b.inst.world.units[1].statuses);
  const c = duel(M, 'smolder', 'drawn_breath', party(), { steps: 42, slots: { 2: [['siege_bolt', cond('enemy_charging')]] }, each: (i, sc, inst) => { inst.world.units[1].weaponType = 'crossbow'; } });
  if (of(c.sc, 'cast', (e) => e.ability === 'siege_bolt').length && (met(c.sc, 'drawn_breath').length !== 1 || c.inst.world.units[1].statuses && c.inst.world.units[1].statuses.length)) return 'the Siege Bolt did not stop the Breath';
  const d = duel(M, 'lord_krell', 'raise_the_colors', party(), { steps: 14 });
  if (M.fx.effectPm(d.boss, 'dealtPm') !== 300) return 'the Colors raise nothing: ' + JSON.stringify(d.boss.statuses);
  return M.foe.counterLands(d.inst, d.sc, d.inst.world.units[1], d.boss, 'unwrite') && M.fx.effectPm(d.boss, 'dealtPm') === 0 ? null : 'Unwrite did not lower the Colors';
};
/* EACH LATER CONDITION finds its own attack and no other's */
cases.signs = (M) => {
  const t = H(M, 1, 13, 3, 'ranger', { target: 10 }), a = foe(M, 10, 'captain_hask', 14, 3), inst = fight(M, [t, a]);
  const winding = (s) => { a.statuses = []; a.cast = { s, ms: 3000, left: 2000, kind: 'self', x: 14, y: 3, counter: M.FA.FOE_ATTACK_SPELLS[s].counter, ...(M.FA.FOE_ATTACK_SPELLS[s].hides ? { hide: true } : {}) }; };
  const wearing = (s) => { a.cast = null; a.statuses = [{ s, src: 10, left: 1000, next: 0, scale: 1000 }]; };
  const seen = () => ['enemy_hiding', 'enemy_in_shell', 'enemy_healing', 'enemy_charging', 'enemy_aiming', 'enemy_calling', 'enemy_mirror', 'enemy_raised'].filter((m) => {
    const cx = { inst, u: t, h: { range: 6, hs: {} }, slot: { action: { type: 'ability', id: 'hunters_mark' }, conditions: [] }, atMs: 0 }; return M.conditions.holds(cx, cond(m)) && !!cx.foe; }).join();
  const want = [[winding, 'the_whistle', 'enemy_calling'], [winding, 'to_me', 'enemy_calling'], [winding, 'slag_pour', 'enemy_charging'], [winding, 'drawn_breath', 'enemy_charging'], [winding, 'call_the_fire', 'enemy_charging'],
    [winding, 'behind_the_file', 'enemy_hiding'], [winding, 'officers_cut', 'enemy_aiming'], [winding, 'turf_slam', ''], [winding, 'hasks_price', ''],
    [wearing, 'slag_crust', 'enemy_in_shell'], [wearing, 'polished_cauldron', 'enemy_mirror'], [wearing, 'white_heat', 'enemy_mirror'], [wearing, 'colors_raised', 'enemy_raised'], [wearing, 'moss_dressing', 'enemy_healing']];
  for (const [how, s, m] of want) { how(s); if (seen() !== m) return s + ' is read as "' + seen() + '", not "' + m + '"'; }
  const party = (s) => { t.statuses = [{ s, src: 10, left: 1000, next: 0, scale: 1000 }]; return ['party_poisoned', 'party_cursed'].filter((m) => M.conditions.holds({ inst, u: t, h: { range: 6, hs: {} }, slot: { action: { type: 'ability', id: 'clear_spring' }, conditions: [] }, atMs: 0 }, cond(m))).join(); };
  return party('hasks_price') === 'party_cursed' && party('dipped_arrows') === 'party_poisoned' && party('withered') === '' ? null : 'the party reads ' + [party('hasks_price'), party('dipped_arrows'), party('withered')];
};

/* THE PAGE AND THE BOSS BAR say what he does now: Krell's page lists his attacks and no spell of his they replaced, and nothing is hastened (the bar
   counted down the Hall Fire he no longer lights); waiting, both read as they did */
cases.page = async (M) => {
  const W = await import(pathToFileURL(join(M.root, 'src/shell/windows/boss-iron.js')).href + V), on = W.fightOn('krells_hold');
  if (on.spells.map((s) => s.id).join() !== 'rake_the_coals,to_me,raise_the_colors,call_the_fire' || on.haste !== null) return 'his page lists ' + on.spells.map((s) => s.id) + ', hastened ' + JSON.stringify(on.haste);
  const ph = M.MONSTERS.lord_krell.phases;
  M.FA.ATTACK_SWITCH.waiting = ['lord_krell'];
  try { return M.FA.hastenOf('lord_krell', ph) === ph.hasten && ph.hasten ? null : 'waiting, nothing of his speeds up'; } finally { M.FA.ATTACK_SWITCH.waiting = []; }
};

const SEWER = ['drain_ambush', 'sewer_fever', 'crushing_lash', 'roost', 'feed', 'thick_skin', 'hook_swing', 'venom'];
/* THE PLAY: a four on Steady in the Sewer, twenty minutes through the real settle */
const ROLES4 = ['tank', 'ranger', 'mage', 'healer'];
async function playCase(root) {
  const P = await loadPlay(root), M = await load(root);
  const slot = (id, metric) => ({ id: 'c_' + id, action: { type: 'ability', id }, conditions: metric ? [cond(metric)] : [] });
  const played = (windowMs) => {
    const spells = {}, counters = {}, wins = {}; let falls = 0;
    const x = P.run('millrace_sewer', 12, ROLES4, { spanMs: 1200000, windowMs, plan: { risk: 'steady', danger: 5 },
      bar: (role) => P.refBar('millrace_sewer').concat(role === 'ranger' ? [slot('hunters_mark', 'enemy_hiding')] : []),
      onWindow: (out) => { for (const e of out.events || []) {
        if (e.type === 'spell') spells[e.spell] = (spells[e.spell] || 0) + 1;
        if (e.type === 'counter') counters[e.spell + (e.ok ? '' : ':no')] = (counters[e.spell + (e.ok ? '' : ':no')] || 0) + 1;
      }
      falls += (out.members[0].delta.journal.meta.km || {}).rat_king || 0;
      for (const p of out.members) for (const o of p.delta.progress || []) if (o.key.startsWith('ev:boss_win:')) wins[p.key + ' ' + o.key] = (wins[p.key + ' ' + o.key] || 0) + o.add; } });
    return { kills: x.kills, totals: JSON.stringify(x.totals), spells, counters, wins, falls };
  };
  const closed = played(1200000), viewed = played(60000);
  if (!(closed.kills > 0)) return 'CONTROL: the four killed nothing in the Sewer';
  if (closed.totals !== viewed.totals || JSON.stringify(closed.spells) !== JSON.stringify(viewed.spells) || JSON.stringify(closed.counters) !== JSON.stringify(viewed.counters)) return 'a viewed and a closed hunt met other attacks: ' + JSON.stringify([closed.spells, viewed.spells, closed.counters, viewed.counters]);
  for (const id of SEWER) if (!(closed.spells[id] > 0)) return id + ' was never met in twenty minutes: ' + JSON.stringify(closed.spells);
  if (!(closed.falls > 0)) return 'CONTROL: the Rat King never fell';
  for (const p of [closed, viewed]) if (Object.keys(p.wins).length !== 4 || !Object.entries(p.wins).every(([k, n]) => k.endsWith(' ev:boss_win:steady:rat_king') && n === p.falls)) return p.falls + ' falls on Steady are the wins ' + JSON.stringify(p.wins);
  return closed.counters.roost > 0 ? null : 'the bow never countered a Roost: ' + JSON.stringify(closed.counters);
}

const F = 'src/core/hunt/foe-attacks.js', S = 'src/core/hunt/monster-spells.js', D = 'src/core/hunt/damage.js';
const mutants = [
  { name: 'a hiding monster is hit', case: 'hide', edits: [[D, '  if (hiding(target)) {', '  if (false && hiding(target)) {']] },
  { name: 'heroes stay on a hiding monster', case: 'hide', edits: [['src/core/hunt/unit-index.js', 'const seen = (list) => (list.some(hiding)', 'const seen = (list) => (false && list.some(hiding)']] },
  { name: 'the bite takes the tank', case: 'hide', edits: [[F, 'const back = inst.world.units.filter((h) => h.alive && isEnemy(u, h) && !isTank(h))', 'const back = inst.world.units.filter((h) => h.alive && isEnemy(u, h) && isTank(h))']] },
  { name: 'a crushing swing lands on whoever the monster chases', case: 'crush', edits: [[F, "sp.aim === 'front' ?", "sp.aim === 'side' ?"]] },
  { name: "the Mark goes to the hero's own target", case: 'hide', edits: [['src/core/hunt/abilities.js', '      if (cx && cx.foe && cx.foe.alive) return cx.foe;\n      const own', '      const own']] },
  { name: 'a worn shield braces a crushing blow', case: 'crush', edits: [[S, 'const tag = sp.bracePm > 0 ? (held ? { id, mult: sp.bracePm } : plain) : marked(sp)', 'const tag = held ? { id, mult: sp.bracePm } : marked(sp)']] },
  { name: 'the Counter braces nothing', case: 'crush', edits: [[S, 'held = holder !== null;', 'held = false;']] },
  { name: 'the tank braces for himself alone', case: 'crush', edits: [[S, 'const tag = sp.bracePm > 0 ? (held ?', 'const tag = sp.bracePm > 0 ? (held && h === holder ?']] },
  { name: 'Careful softens no attack', case: 'careful', edits: [[S, 'hasCounter(sp) ? attackHit(inst, monsterMaxHit(plainRow)) : ', '']] },
  { name: 'every Risk softens the attacks', case: 'careful', edits: [[F, 'RISKS[inst.world.risk].attackPm : undefined', 'RISKS.careful.attackPm : undefined']] },
  { name: 'a Counter waits on its cooldown', case: 'always', edits: [['src/core/hunt/abilities.js', "gate === 'cooldown' && answers(inst, hero, row, cx);", 'false;']] },
  { name: 'every Counter is ready for every attack', case: 'always', edits: [[F, '(!!m.cast && meets(row.id, m.cast.counter)) || lifts(m));', 'true);']] },
  { name: 'an aim holds its slot back', case: 'always', edits: [['src/core/hunt/conditions.js', '(m.aims === true && c.value === true) || ', '']] },
  { name: 'a stop rule may aim', case: 'conditions', edits: [['src/data/condition-metrics.js', "ops: Object.freeze(['eq']), slotOnly: true, aims: true, attack: true }),\n  Object.freeze({ id: 'enemy_in_shell'", "ops: Object.freeze(['eq']), aims: true }),\n  Object.freeze({ id: 'enemy_in_shell'"]] },
  { name: 'a ready Counter is free', case: 'always', edits: [['src/core/hunt/abilities.js', 'const mana = react && react.free ? 0', 'const mana = lifted || (react && react.free) ? 0']] },
  { name: 'a stance is recast while it stands', case: 'always', edits: [[F, ' && !(u.statuses || []).some((s) => s.s === row.selfStatus && s.left > 0);', ';']] },
  { name: 'Stagger ends an attack', case: 'only-counter', edits: [[S, '  if (u.cast.counter) {', '  if (false) {']] },
  { name: 'a Parry turns an attack', case: 'only-counter', edits: [[S, "const turned = !hasCounter(sp) || sp.counter === 'parry';", 'const turned = true;']] },
  { name: 'a shell keeps nothing', case: 'shell', edits: [[D, '  if (kept < 1000) mult = (mult * kept) / 1000;\n', ''], [D, '  if (kept < 1000) n = Math.floor((n * kept) / 1000);\n', '']] },
  { name: 'any ability breaks a shell', case: 'shell', edits: [[F, 'meets(ability, STATUSES[s.s].counter));', 'STATUSES[s.s].counter);'], [F, 'if (LIFTS.has(ability)) for', 'for']] },
  { name: 'it feeds at full health', case: 'feed', edits: [[S, ' || (hasCounter(sp) && !ready(inst, u, sp))', '']] },
  { name: "a monster's own healing reads as a hero's", case: 'feed', edits: [['src/core/hunt/status.js', '...(isHero(unit) ? { ability: st.s } : { spell: st.s })', 'ability: st.s']] },
  { name: 'the Counter lifts the poison from its caster alone', case: 'poison', edits: [[F, '(h !== u && !isAlly(u, h))', 'h !== u']] },
  { name: 'a cleanse takes the poison off', case: 'poison', edits: [['src/data/statuses.js', 'hurts(row) && !row.counter;', 'hurts(row);']] },
  { name: 'every monster of a pull does its own at once', case: 'turns', edits: [[S, '      if (sp.turns) takeTurn(inst, u);\n', '']] },
  { name: 'a boss on another list teaches', case: 'lore', edits: [['src/core/attack-lore.js', '  return list.every((a) => casts.includes(a.id));', '  return true;']] },
  { name: 'the report counts no Counter', case: 'report', edits: [['src/core/hunt/report.js', "|| (ev.type === 'counter' && ev.ok === true))", ')']] },
  { name: 'a boss beaten is not written', case: 'play', edits: [['supabase/functions/hr-accrue/accrue-hunt.js', '  for (const op of bossWinOps(s.bossWins)) progress.push(op);\n', '']] },
  { name: 'the switch is not read', case: 'switch', edits: [['src/data/foe-attacks.js', 'attacksLive() && !ATTACK_SWITCH.waiting', '!ATTACK_SWITCH.waiting']] },
  { name: 'the Action Bar offers them early', case: 'switch', edits: [['src/data/condition-metrics.js', '!m.attack || (attacksLive() && ', '!m.attack || (true && ']] },
  { name: 'one ground table for both kinds of hunt', case: 'account', edits: [['src/core/hunt/monster-formula.js', "groundId + (attacksLive() ? '+attacks' : '')", 'groundId']] },
  { name: "the page's word reaches a fight", case: 'account', edits: [['src/data/foe-attacks.js', '(FIGHT === null ? ATTACK_SWITCH.mine === true : FIGHT)', '(ATTACK_SWITCH.mine === true || FIGHT === true)']] },
  { name: 'the engine drops the word', case: 'account', edits: [['src/core/combat-sim.js', 'withAttacks(ctx.attacks === true,', 'withAttacks(false,']] },
  { name: 'a Broken attack is still used', case: 'broken', edits: [['src/core/hunt/play-rows.js', '!broken.includes(id)', 'true']] },
  { name: 'the called Rat King keeps his old spells', case: 'called', edits: [['src/core/hunt/play-rows.js', ' || callTable(groundId)', '']] },
  { name: 'the called numbers are the ground ones', case: 'called', edits: [['src/data/foe-attacks.js', '...FOE_ATTACK_SPELLS[id], ...c.rows[id]', '...FOE_ATTACK_SPELLS[id]']] },
  { name: 'enrage raises an attack', case: 'even', edits: [[S, 'attackHit(inst, monsterMaxHit(plainRow))', 'attackHit(inst, monsterMaxHit(row))']] },
  { name: 'Hush stops an attack', case: 'hush', edits: [[S, 'if (hushed && !hasCounter(sp)) continue;', 'if (hushed) continue;']] },
  { name: 'a condition reads out of reach', case: 'conditions', edits: [['src/core/hunt/conditions.js', ' || ignores(cx.slot, m) || !reaches(inst, u, range, m)) continue;', ' || ignores(cx.slot, m)) continue;']] },
  /* THE LATER BOSSES' OWN RULES */
  { name: 'a waiting boss uses his attacks', case: 'switch', edits: [['src/data/foe-attacks.js', ' && !ATTACK_SWITCH.waiting.includes(kind)', '']] },
  { name: "a waiting boss's called copy uses them", case: 'called', edits: [['src/data/foe-attacks.js', 'if (!c || !attacksOn(c.of)) return null;', 'if (!c) return null;']] },
  { name: "a waiting boss's condition is offered", case: 'switch', edits: [['src/data/condition-metrics.js', 'm.attack === true || m.attack.some(attacksOn)', 'true']] },
  { name: 'Krell keeps his old three beside them', case: 'switch', edits: [['src/core/hunt/hall-formula.js', '.filter((id) => marked(spellRow(id)))', '']] },
  { name: 'a call brings nobody', case: 'calls', edits: [[F, '  if (sp.calls) callIn(', '  if (false) callIn(']] },
  { name: 'he calls again while the first stand', case: 'calls', edits: [[F, 'sp.alone !== true || ', 'true || ']] },
  { name: 'he calls at any Health', case: 'calls', edits: [[F, '!(sp.abovePm > 0) || ', 'true || ']] },
  { name: 'what he called stays after a reset', case: 'calls', edits: [['src/core/hunt/leash.js', ' || (p.spawns || []).some((s) => CALLERS.includes(s.monster))', '']] },
  { name: 'a mirror throws nothing back', case: 'mirror', edits: [[D, 'if (isMonster(target) && thrownBack(', 'if (false && thrownBack(']] },
  { name: 'a mirror throws every element back', case: 'mirror', edits: [[F, 'STATUSES[s.s].mirrors === element', 'STATUSES[s.s].mirrors']] },
  { name: 'a mirror throws a tick back', case: 'mirror', edits: [[F, ' || ability.dot || ', ' || ']] },
  { name: "the wand's other Counter does nothing", case: 'mirror', edits: [[F, 'ABILITIES[ability].pair === counter)', 'false)']] },
  { name: 'the cut at the weakest takes whoever he fights', case: 'weakest', edits: [[F, "sp.aim === 'weak' ?", "sp.aim === 'side' ?"]] },
  { name: 'the cut at the weakest takes the tank', case: 'weakest', edits: [[F, '!isTank(h)).sort((a, b) => a.hp * b.maxHp', 'true).sort((a, b) => a.hp * b.maxHp']] },
  { name: 'a long wind-up is read as any', case: 'signs', edits: [['src/core/hunt/conditions.js', 'r.windupMs >= 3000 && !r.hides && !r.calls', 'r.windupMs > 0']] },
  { name: "Krell's page keeps his old spells", case: 'page', edits: [['src/shell/windows/boss-iron.js', '(huntPlayOf(row.hunt).monsters || MONSTERS)[boss]', 'MONSTERS[boss]']] },
  { name: 'the page and the bar still hasten one', case: 'page', edits: [['src/data/foe-attacks.js', 'phases.hasten && !attacksOn(kind) ?', 'phases.hasten ?']] },
  { name: 'an interrupted bite is no attack met', case: 'interrupted', edits: [['src/core/hunt/report.js', "'landed', 'parried', 'interrupted'", "'landed', 'parried'"]] },
  { name: "a rat's wind-up counts as a boss's", case: 'interrupted', edits: [['src/core/hunt/report.js', ' && (MONSTERS[kinds[ev.u]] || {}).boss === true', '']] },
  { name: 'a curse is read as poison', case: 'signs', edits: [['src/core/hunt/conditions.js', '!!r.counter && !!r.healCutPm', '!!r.counter']] },
];

const R = makeReport('hunt-core/foe-attacks');
const M = await load(ROOT);
const at = process.argv.indexOf('--only');
const only = at > 0 ? new Set(String(process.argv[at + 1] || '').split(',')) : null;
const ran = (n) => !only || only.has(n);
if (!inMutantBatch()) for (const [cn, fn] of Object.entries({ ...cases, play: () => playCase(ROOT) })) {
  if (!ran(cn)) continue;
  let why = null;
  try { why = await fn(M); } catch (e) { why = 'threw ' + (e && e.stack || e); }
  R.ok(!why, cn + ': ' + why);
}
casesDone(R);   // by day a file stops here; its mutants are the night's
const picked = (process.argv.includes('--no-mutate') ? [] : mutants).filter((mu) => ran(mu.case));
const whys = await judgeMutants(picked, async (mu) => {
  const p = plant(mu.edits, mu.case === 'page' ? [...PLAY_TREES, ...['shell', 'render', 'utils', 'session', 'net', 'hunt-view', 'social', 'world', 'app'].map((d) => 'src/' + d)] : PLAY_TREES);
  try { return cases[mu.case] ? await cases[mu.case](await load(p.root)) : await playCase(p.root); } finally { p.done(); }
});
picked.forEach((mu, i) => R.ok(caughtBy(whys[i]), 'mutant "' + mu.name + '" was NOT caught by ' + mu.case + missWhy(whys[i])));
if (!R.fails.length) console.log('  ' + Object.keys(cases).filter(ran).length + ' cases + play, ' + picked.length + ' mutants caught');
R.finish();
