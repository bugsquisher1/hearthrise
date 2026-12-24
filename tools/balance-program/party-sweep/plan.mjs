// tools/balance-program/party-sweep/plan.mjs — RANDOM PARTIES, REPEATABLE FROM A SEED (the party sweep's generator; sweep.mjs plays them).
//
//   const P = await loadPlan(root);
//   P.partyOf(seed, i, n)   -> party i of n: { id, level, size, ground, risk, start, gear, heroes: [seat] }, plain JSON
//   P.cellOf(party, run)    -> the cell tools/balance-sim/cell.mjs plays (run { hours, seedBase })
//
// Party i depends on (seed, i, n) alone: n only cuts the Levels into n even steps, so every Level from 1 to 150 is visited. Every other draw is
// the party's own stream. A seat is legal in the game: a weapon type's own abilities at the skill each opens at, a Talent build learned point by
// point (core/roads.js stepBlock, hearthBlock), Traits on slots it wears from grounds its Level has reached at the rank those roll, a Signature
// that drops, and gear by the kit rules (grid-kit.mjs LOW, MID, BIS: one tier behind, at Level, the best there is).
//
// What is NOT random: food and drink are the ground's guide row from the store, runes are bought as real players buy them (played.mjs shoppingTier),
// and Temper ranks are the party's gear state's (cell.mjs takes one set of ranks a cell).
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MAX_LEVEL = 150;
/* the shares each draw is made on: how a set of parties is spread, never a balance number */
export const MIX = Object.freeze({ sizes: [1, 2, 2, 3, 3, 4, 4, 4, 4, 4], mixedLevels: 0.2, balanced: 0.6, tankShare: 0.5, basicBar: 0.3, autoTalents: 0.4, vow: 0.75, favored: 0.8,
  gear: ['low', 'mid', 'mid', 'bis'], seatGearOff: 0.25, traitsFromLevel: 6, ownTrait: 0.5, signature: 0.4, signatureFrom: 45, nextGround: 0.12 });
export const WEAPON_OF = Object.freeze({ tank: 'shield', sword: 'sword', hammer: 'club', axes: 'dual_axe', bow: 'ranged', crossbow: 'crossbow', mage: 'destruction', healer: 'restoration' });
const DAMAGE = Object.freeze(['sword', 'hammer', 'axes', 'bow', 'crossbow', 'mage']);
const STATES = Object.freeze(['low', 'mid', 'bis']);

/** A stream of numbers in [0, 1) named by a string (mulberry32 over an FNV-1a hash). */
export function stream(name) {
  let h = 2166136261 >>> 0;
  for (const c of String(name)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const next = () => { h = (h + 0x6D2B79F5) >>> 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const int = (n) => Math.floor(next() * n);
  return { next, int, chance: (p) => next() < p, pick: (xs) => xs[int(xs.length)],
    shuffle: (xs) => { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; } };
}

export async function loadPlan(root) {
  const imp = (p) => import(pathToFileURL(join(root, p)).href);
  const [{ loadGridData, MAIN }, { loadKits }, { openPool, loadTraitKits }, R, RD, AB, SIG, DG, HU, HG, GS, PL, BS, XP, SUP, SB] = await Promise.all(['tools/balance-program/progression-grid.mjs',
    'tools/balance-program/grid-kit.mjs', 'tools/balance-program/trait-kits.mjs', 'src/core/roads.js', 'src/data/roads.js', 'src/data/abilities.js', 'src/data/signatures.js', 'src/data/danger.js',
    'src/data/hunts.js', 'src/data/hunt-grounds.js', 'src/data/gear-steps.js', 'tools/balance-sim/played.mjs', 'src/shell/basic-setup.js', 'src/core/xp.js', 'src/data/supplies.js',
    'src/data/supply-basics.js'].map(imp));
  const D = await loadGridData(root), K = await loadKits(root), pool = await openPool(root), TK = await loadTraitKits(root);
  /* the open grounds on the Danger scale, by the Level they open at */
  const grounds = HU.OPEN_HUNTS.filter((h) => DG.DANGER_GROUNDS[h.id] && HG.HUNT_GROUNDS[h.id]).map((h) => ({ id: h.id, from: h.band[0], to: h.band[1], maxRank: DG.DANGER_GROUNDS[h.id].maxRank || 1,
    /* (a hunt there ends once the hero outgrows it: the Mill Cellar at Level 5) */
    ends: HG.HUNT_GROUNDS[h.id].endsAtLevel || Infinity }))
    .sort((a, b) => a.from - b.from || (a.id < b.id ? -1 : 1));
  const fromOf = Object.fromEntries(grounds.map((g) => [g.id, g.from]));
  const homeOf = {};
  for (const [g, x] of Object.entries(pool.byGround)) for (const id of x.ids) homeOf[id] = g;

  /* THE GROUND: one a party of this Level would stand on: inside its Levels, else the last it has reached; now and then the next one up */
  function groundFor(r, L) {
    const next = grounds.find((g) => g.from > L);
    if (next && next.from - L <= 6 && L >= 5 && r.chance(MIX.nextGround)) return next.id;
    const inside = grounds.filter((g) => L >= g.from && L <= g.to && L < g.ends);
    return inside.length ? r.pick(inside).id : grounds.filter((g) => g.from <= L).pop().id;
  }

  /* THE STYLES: `balanced` a party a player would plan (a tank half the time, a healer from three heroes, no style twice), else any */
  function stylesFor(r, size) {
    if (!r.chance(MIX.balanced)) return Array.from({ length: size }, () => r.pick(Object.keys(WEAPON_OF)));
    if (size === 1) return [r.pick(Object.keys(WEAPON_OF))];
    const out = [];
    if (r.chance(MIX.tankShare)) out.push('tank');
    if (size >= 3 || r.chance(0.5)) out.push('healer');
    for (const s of r.shuffle(DAMAGE)) if (out.length < size) out.push(s);
    return out;
  }

  /* THE BAR: the game's own Basic setup, or three to all of the weapon type's abilities in any order, each on the trigger a new slot starts with */
  function movesFor(r, weapon, sk) {
    const lv = Object.fromEntries(Object.entries(sk).map(([k, n]) => [k, { level: n }]));
    if (r.chance(MIX.basicBar)) return { bar: 'basic', moves: BS.basicMoves(weapon, lv) };
    const can = AB.disciplineAbilities(weapon).map((a) => (typeof a === 'string' ? a : a.id)).filter((id) => BS.moveReady(id, weapon, lv));
    return { bar: 'random', moves: r.shuffle(can).slice(0, Math.min(can.length, 3 + r.int(Math.max(1, can.length - 2)))) };
  }

  /* THE TALENTS: auto-spend along a random Road, or every point placed on any step the rules allow */
  function talentsFor(r, weapon, L) {
    const roads = RD.roadsOf(weapon), main = r.pick(roads), favored = L >= RD.ROAD_RULES.favoredLevel && r.chance(MIX.favored) ? r.pick(RD.FAVORED).id : null;
    const wrap = (b, auto) => ({ auto, weapons: { [weapon]: { steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus, follow: main.id } }, hearth: b.hearth, favored });
    let b = R.cleanBuild({ weapon, follow: main.id, favored });
    if (r.chance(MIX.autoTalents)) b = R.autoSpend(b, L);
    else {
      const vow = r.chance(MIX.vow);
      for (let guard = 0; guard < 400; guard++) {
        const open = roads.filter((x) => !R.stepBlock(b, x.id, L) && (vow || (b.steps[x.id] || 0) < RD.STEPS.length - 1));
        if (!open.length) break;
        const at = open.includes(main) && r.chance(0.7) ? main : r.pick(open), n = b.steps[at.id] || 0, kind = RD.STEPS[n];
        if (kind === 'c1' || kind === 'c2') b.picks[at.id + '.' + kind] = r.pick(at[kind]).id;
        b.steps[at.id] = n + 1;
      }
      for (let guard = 0; guard < 400; guard++) {
        const open = RD.HEARTH.filter((h) => !R.hearthBlock(b, h.id, L));
        if (!open.length) break;
        const h = r.pick(open);
        b.hearth[h.id] = (b.hearth[h.id] || 0) + 1;
      }
      for (const x of roads) while (!R.bonusBlock(b, x.id, L)) b.bonus[x.id] = (b.bonus[x.id] || 0) + 1;
    }
    /* (auto-spend never takes a Vow: a player who follows a Road takes it by hand) */
    if (L >= RD.ROAD_RULES.vowLevel && !R.stepBlock(b, main.id, L) && r.chance(MIX.vow)) b = { ...b, steps: { ...b.steps, [main.id]: (b.steps[main.id] || 0) + 1 } };
    b = R.cleanBuild({ ...b, follow: null });
    const bad = R.buildProblems(b, L);
    if (bad.length) throw new Error('party-sweep: an illegal build at Level ' + L + ': ' + bad.join(', '));
    return { learned: wrap(b, false), main: main.id };
  }

  /* one Road walked to its end: auto-spend's own picks, and its Vow from the Level it opens */
  function roadBuild(weapon, road, L, favored) {
    let b = R.autoSpend(R.cleanBuild({ weapon, follow: road, favored }), L);
    if (L >= RD.ROAD_RULES.vowLevel && !R.stepBlock(b, road, L)) b = { ...b, steps: { ...b.steps, [road]: b.steps[road] + 1 } };
    return { main: road, learned: { auto: false, weapons: { [weapon]: { steps: b.steps, picks: b.picks, both: b.both, bonus: b.bonus, follow: road } }, hearth: b.hearth, favored } };
  }

  /* THE TRAITS: each worn slot holds one, two or none by gear state, any that rolls on a ground the hero has reached, at a rank it rolls there */
  function traitsFor(r, role, kit, state, L) {
    if (L < MIX.traitsFromLevel) return [];
    const room = TK.traitRoomOf(kit, K.ITEMS), keys = new Set(), out = [];
    const fill = { low: 0.25, mid: 0.6, bis: 0.95 }[state];
    const mine = Object.entries(homeOf).filter(([, g]) => fromOf[g] <= L).map(([id]) => id);
    for (const [slot, n] of Object.entries(room)) {
      for (let k = 0; k < n; k++) {
        if (!r.chance(k % 2 === 0 ? fill : L >= 20 ? fill / 2 : 0)) continue;
        const can = mine.filter((id) => GS.TRAITS[id].slot === slot && !keys.has(GS.TRAITS[id].key)), own = can.filter((id) => GS.TRAITS[id].best && GS.TRAITS[id].best.seat === role);
        if (!can.length) continue;
        /* half the picks are a Trait sized for this seat (a player who read it), the rest whatever dropped */
        const id = r.pick(own.length && r.chance(MIX.ownTrait) ? own : can), top = Math.min(pool.byGround[homeOf[id]].maxRank, L >= 85 ? 3 : L >= 40 ? 2 : 1);
        keys.add(GS.TRAITS[id].key);
        out.push({ id, rank: 1 + r.int(top) });
      }
    }
    return out;
  }

  /* A SIGNATURE that drops on ground the hero has reached and that this seat can use: its weapon, and a move on its bar */
  const SIG_WEAPON = { sword: ['shield', 'sword'], hammer: ['club'], axe: ['dual_axe'], ranged: ['ranged', 'crossbow'], magic: ['destruction', 'restoration'] };
  function signatureFor(r, style, moves, L) {
    if (L < MIX.signatureFrom || !r.chance(MIX.signature)) return null;
    const weapon = WEAPON_OF[style];
    const can = Object.entries(SIG.SIGNATURE_DROPS).filter(([id, d]) => {
      const s = SIG.SIGNATURES[id], home = String(d.ground || '').replace(/_hall$/, '');
      if (d.ground ? !(fromOf[home] <= L) : false) return false;
      if (s.weapon && !(SIG_WEAPON[s.weapon] || []).includes(weapon)) return false;
      if (s.move && !AB.movesNamed(s.move).some((m) => moves.includes(typeof m === 'string' ? m : m.id))) return false;
      if (s.slot === 'shield' && weapon !== 'shield') return false;
      return true;
    }).map(([id]) => id);
    return can.length ? r.pick(can) : null;
  }

  /* ONE HERO, on its own stream: a seat changed by `over` leaves the other seats as they were */
  function heroOf(r, h, { seat, size, ground, basic, road }) {
    const main = MAIN[h.style], role = K.STYLES[h.style].role, weapon = WEAPON_OF[h.style], lv = { ...D.skillsAt(D.lines, size > 1 ? 'party' : 'alone', h.style, h.level) }, d = K.skillDeltaOf(h.gear, h.level);
    /* (the hero in front trains Defense as the party career's front did: progression-grid.mjs buildCell) */
    if (size > 1 && seat === 0) lv.defense = Math.max(lv.defense || 1, D.skillsAt(D.lines, 'party', 'hammer', h.level).defense || 1);
    for (const k of [main, 'defense']) lv[k] = Math.max(1, (lv[k] || 1) + d);
    const kit = { ...K.kitFor(h.level, h.gear, h.style, { ground, mainSkill: lv[main] }).kit };
    /* (a crossbow fires bolts alone, 2026-12-23; the kit rules' LOW set still hands every ranger the Bronze Arrow) */
    if (h.style === 'crossbow' && kit.ammo === 'bronze_arrows') kit.ammo = 'bronze_bolts';
    const t = talentsFor(r, weapon, h.level), drawn = movesFor(r, weapon, lv);
    if (road) Object.assign(t, roadBuild(weapon, road, h.level, t.learned.favored));
    const m = basic ? { bar: 'basic', moves: BS.basicMoves(weapon, Object.fromEntries(Object.entries(lv).map(([k, n]) => [k, { level: n }]))) } : drawn;
    return { ...h, skills: lv, kit, bar: m.bar, moves: m.moves, road: t.main, learned: t.learned, traits: traitsFor(r, role, kit, h.gear, h.level), signature: signatureFor(r, h.style, drawn.moves, h.level) };
  }

  /** `over` plays the same party with one thing changed, on the same dice (a paired reading). It names any of: risk, ground, gear (every seat's
      state), swap { style: style }, road { weapon: Road id } (auto-spend along it, its Vow sworn), basic (every seat on the Basic setup), and `without`: 'talents', 'traits', 'signatures', 'move:<id>',
      'talent:<id>' (the other of its pair, or the Vow left unsworn), 'trait:<id>', 'signature:<id>'. */
  function partyOf(seed, i, n, over = {}) {
    const r = stream('party:' + seed + ':' + i);
    const level = Math.min(MAX_LEVEL, 1 + Math.floor(((i + r.next()) * MAX_LEVEL) / n));
    const size = r.pick(MIX.sizes), styles = stylesFor(r, size), drawnGround = groundFor(r, level), drawnRisk = r.pick(['careful', 'steady', 'bold']), drawnGear = r.pick(MIX.gear);
    const ground = over.ground || drawnGround, risk = over.risk || drawnRisk, gear = over.gear || drawnGear;
    const spread = size > 1 && r.chance(MIX.mixedLevels) ? Math.max(1, Math.round(level * 0.12)) : 0;
    const heroes = styles.map((style, seat) => {
      const L = Math.max(1, Math.min(MAX_LEVEL, level + (spread ? r.int(2 * spread + 1) - spread : 0))), off = r.chance(MIX.seatGearOff), up = r.chance(0.5);
      const state = off && !over.gear ? STATES[Math.max(0, Math.min(2, STATES.indexOf(gear) + (up ? 1 : -1)))] : gear;
      return heroOf(stream('party:' + seed + ':' + i + ':' + seat), { style: (over.swap && over.swap[style]) || style, level: L, gear: state }, { seat, size, ground, basic: over.basic === true, road: (over.road && over.road[WEAPON_OF[(over.swap && over.swap[style]) || style]]) || null });
    });
    const temper = K.kitFor(heroes[0].level, gear, heroes[0].style, { ground }).temperSteps;
    const p = { id: 's' + seed + '-' + i, level, size, ground, risk, gear, start: DG.openStepOf(DG.DANGER_GROUNDS[ground]), temper, heroes };
    return over.without ? without(p, over.without) : p;
  }

  /* a build without Talent `id`: the other of its pair in its place, or its Vow not sworn */
  function otherTalent(b, weapon, id) {
    for (const x of RD.roadsOf(weapon)) {
      for (const c of ['c1', 'c2']) if (b.picks[x.id + '.' + c] === id) b.picks[x.id + '.' + c] = x[c].find((o) => o.id !== id).id;
      if (x.vow.id === id && b.steps[x.id] === RD.STEPS.length) b.steps[x.id]--;
    }
  }
  function without(p, what) {
    const [kind, id] = what.split(':');
    for (const h of p.heroes) {
      if (kind === 'talents') h.learned = null;
      else if (kind === 'traits') h.traits = [];
      else if (kind === 'signatures' || (kind === 'signature' && h.signature === id)) h.signature = null;
      else if (kind === 'move') h.moves = h.moves.filter((m) => m !== id);
      else if (kind === 'trait') h.traits = h.traits.filter((t) => t.id !== id);
      else if (kind === 'talent' && h.learned) otherTalent(h.learned.weapons[WEAPON_OF[h.style]], WEAPON_OF[h.style], id);
    }
    return p;
  }

  /* ONE SEAT'S BAR: its abilities on the store runes real players buy, then the ground's guide food and drink */
  const storeOf = (kind, cooked) => (SB.BASIC_SUPPLIES.find((b) => b.kind === kind && b.partner === cooked) || {}).id;
  function barOf(h, role, ground) {
    const g = SUP.BAG_GUIDE_BY_HUNT[ground], magic = h.skills.magic || 1;
    const use = (id, metric, value) => ({ id: 'p_' + id, join: 'and', action: { id, type: 'consume' }, conditions: [{ op: 'lt', value, metric }] });
    const slots = h.moves.map((id) => PL.playedSlot(id, { magic, tierOf: (family) => PL.shoppingTier(role, family, magic, h.gear === 'bis' ? 'allowed' : 'real'), trigger: true }));
    slots.push(use((g && storeOf('heal', g.melee.heal.id)) || 'salted_shrimp', 'self_hp_pct', 50), use((g && g.magic.mana && storeOf('mana', g.magic.mana.id)) || 'thin_turnip_juice', 'self_mana_pct', 30));
    if (role === 'ranger' && h.kit.ammo) slots.push({ id: 'p_arrows', join: 'and', conditions: [], action: { id: h.kit.ammo, type: 'attack_with_item' } });
    return slots;
  }

  function cellOf(p, run) {
    const seats = p.heroes.map((h) => {
      const role = K.STYLES[h.style].role;
      return { style: h.style, role, levelXp: XP.charXpForLevel(h.level), skills: Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, XP.skillXpForLevel(k, h.skills[k] || 1)])),
        equipment: h.kit, bar: barOf(h, role, p.ground), options: { ...PL.PLAYED_OPTIONS[role] }, bag: /^bronze_(arrows|bolts)$/.test(h.kit.ammo || '') ? { [h.kit.ammo]: { loaded: 1 } } : {} };
    });
    return { id: p.id, ground: p.ground, seats, profile: 'played', supply: 'store', deathRule: 'real', blessings: 1, holdLevel: true, personalLoot: true, trace: true, killGaps: true,
      options: { risk: p.risk, danger: p.start }, hours: run.hours, seeds: 1, seedBase: run.seedBase, traitsBySeat: p.heroes.map((h) => h.traits), learnedBySeat: p.heroes.map((h) => h.learned),
      ...(p.heroes.some((h) => h.signature) ? { signatureBySeat: p.heroes.map((h) => h.signature) } : {}), ...(p.temper ? { temperSteps: p.temper } : {}) };
  }

  return { partyOf, cellOf, grounds, K, D, TRAITS: GS.TRAITS };
}
