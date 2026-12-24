// Outside-view harness (2026-12-23): parties of four on the real settle (hr-accrue accrueHunt) through the repo's own
// fixture, tests/hunt-core/fixtures/play-ground.mjs. TREE picks the checkout. Lab only; nothing here is game code.
import { createRequire } from 'node:module';
const R = process.env.TREE || '/home/user/s38x';
const { loadPlay } = await import(R + '/tests/hunt-core/fixtures/play-ground.mjs');
const { sourceQuery } = await import(R + '/tools/lib/version-stamp.mjs');
const V = sourceQuery(R);
export const imp = (p) => import(R + '/' + p + V);
export const P = await loadPlay(R);
export const { DANGER_GROUNDS } = await imp('src/data/danger.js');
export const { ITEMS } = await imp('src/data/items.js');
export const T = await imp('src/core/talents.js');
export const XP = await imp('src/core/xp.js');
export const HR = await imp('src/data/hunt-roles.js');
export const { ABILITIES } = await imp('src/data/abilities.js');
export const { suggestedConditions } = await imp('src/core/hunt/conditions.js');
export const { ROLE_RULES, ROLE_DEFAULTS } = await imp('src/data/rule-subjects.js');
export const RUNES = await imp('src/data/runes.js');
export const WS = await imp('src/core/hunt/world-state.js');
const { loadKits } = await import(R + '/tools/balance-program/grid-kit.mjs');
export const K = await loadKits(R);
// LAB ONLY: the support thread's rough supports (scratch tree /home/user/s38sup). cell.lab = { seatIndex: 'bell'|'wraps'|'lantern' }.
let SUP = null; try { SUP = await imp('src/data/support-lab.js'); } catch { SUP = null; }
export const J = (x) => JSON.parse(JSON.stringify(x));

// seat -> role the fixture plays, and the skill its weapon levels
export const ROLE = { hammer: 'melee_dps', sword: 'melee_dps', axes: 'melee_dps', tank: 'tank', healer: 'healer', bow: 'ranger', mage: 'mage' };
const MAIN = { hammer: 'melee', sword: 'melee', axes: 'melee', tank: 'melee', healer: 'magic', bow: 'ranged', mage: 'magic' };
// SKILLS. 'real': main skill and Defense as a share of the hero's Level, from live heroes (see live-skills.sql in this folder);
// past Level 35 nobody real exists, so the share blends to 1.0 by Level 60 (an ASSUMPTION, flagged in the report). 'level': skill = Level.
const F = { hammer: [1.08, 0.52], sword: [1.08, 0.52], axes: [1.08, 0.52], tank: [0.86, 0.9], healer: [1.38, 0.42], bow: [1.06, 0.42], mage: [0.87, 0.35] };
const mix = (f, L) => { const t = Math.min(1, Math.max(0, (L - 35) / 25)); return Math.max(1, Math.round(L * (f * (1 - t) + t))); };
export const skillLv = (st, L, mode = 'real') => (mode === 'level'
  ? { melee: 1, ranged: 1, magic: 1, defense: L, [MAIN[st]]: L }
  : { melee: 1, ranged: 1, magic: 1, defense: mix(F[st][1], L), [MAIN[st]]: mix(F[st][0], L) });
const skXp = (o) => Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, XP.skillXpForLevel(k, o[k] || 1)]));

// RUNES. The store rune a slot names: tier 1 is the "plain" one every default slot names.
const TIER_NAMES = ['chalked', 'scored', 'etched', 'carved', 'graven'];
export const storeRune = (fam, tier) => (tier <= 1 ? `plain_${fam}_rune` : `plain_${TIER_NAMES[tier - 1]}_${fam}_rune`);
const abilSkill = (id) => { const r = ABILITIES[id]; return r.skill || MAIN_OF_DISC(r); };
function MAIN_OF_DISC(r) { const d = (r.disciplines || [])[0]; return d === 'ranged' ? 'ranged' : (d === 'destruction' || d === 'restoration') ? 'magic' : 'melee'; }
/** The highest tier the hero's level in the spell's own skill can cast. */
export function bestTier(id, skills) {
  const sk = abilSkill(id); const lv = skills[sk] || 1; let best = 1;
  for (let t = 1; t <= 5; t++) if (lv >= RUNES.versionLevel(t, sk)) best = t;
  return best;
}
const famOf = (id) => { const r = ABILITIES[id].rune; return r ? ITEMS[r].family : null; };
const RD = Object.fromEntries(Object.entries(ROLE_RULES).map(([r, l]) => [r, Object.fromEntries(l.map((s) => [s.action.id, J(s)]))]));
/** One bar slot. rune: 'plain' | 'best' | 'under' (one tier under best) | 1..5. cond: conditions or null (the role default's, else the ability's suggested). */
export function slot(st, skills, id, rune = 'plain', cond = null) {
  const f = famOf(id); const a = { type: 'ability', id };
  if (f) {
    const b = bestTier(id, skills);
    const t = rune === 'plain' ? 1 : rune === 'best' ? b : rune === 'under' ? Math.max(1, b - 1) : Math.min(b, Number(rune) || 1);
    a.store = storeRune(f, t);
  }
  const d = RD[ROLE[st]] && RD[ROLE[st]][id];
  return { id: 'x_' + id, action: a, conditions: cond || (d ? J(d.conditions) : suggestedConditions({ type: 'ability', id })), join: 'and' };
}

// NAMED BARS (ability ids in priority order). 'untouched' passes NO ability slot: the engine places its own role defaults.
export const BARS = {
  // every move the weapon has, role defaults' order first (the spell audit's "full")
  full: { hammer: ['stagger', 'power_strike', 'turning_cut', 'mend'], sword: ['parry', 'flame_strike', 'power_strike', 'turning_cut', 'mend'], axes: ['gash', 'rend', 'turning_cut', 'mend'],
    tank: ['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'mend'], healer: ['greater_mend', 'spring_tide', 'circle_of_renewal', 'protective_ward', 'green_sickness', 'mend'],
    bow: ['hunters_mark', 'flame_volley', 'raking_shot', 'precision_shot', 'mend'], mage: ['fireball', 'hoarfrost', 'frost_lance', 'arcane_barrier', 'mend'] },
  // the ability-groups branch (mend is gone there): the design thread's own "fresh" full bars for its R0 and T0 parties (new-weapons/lib3.mjs NEW: tank, hammer_f, bow_f, healer_f)
  fullG: { tank: ['challenge', 'frost_slam', 'shelter', 'flame_strike', 'power_strike', 'stand_fast'], hammer: ['stagger', 'crack_plate', 'turning_cut', 'dig_in'],
    bow: ['hunters_mark', 'flame_volley', 'raking_shot', 'precision_shot', 'bind_wounds'], healer: ['greater_mend', 'spring_tide', 'circle_of_renewal', 'protective_ward', 'green_sickness', 'clear_spring'],
    mage: ['fireball', 'hoarfrost', 'frost_lance', 'arcane_barrier'] },
  // the spell audit's proposal: defaults + Flame Strike and Shelter (tank), Flame Strike and Parry (sword), Gash (axes), Stagger (hammer), Mend (all)
  prop: { hammer: ['stagger', 'power_strike', 'turning_cut', 'mend'], sword: ['parry', 'flame_strike', 'power_strike', 'turning_cut', 'mend'], axes: ['gash', 'turning_cut', 'rend', 'mend'],
    tank: ['challenge', 'shelter', 'flame_strike', 'power_strike', 'mend'], healer: ['greater_mend', 'circle_of_renewal', 'green_sickness', 'spring_tide', 'mend'],
    bow: ['hunters_mark', 'precision_shot', 'raking_shot', 'flame_volley', 'mend'], mage: ['fireball', 'frost_lance', 'arcane_barrier', 'hoarfrost', 'mend'] },
  // the role defaults written out (must equal 'untouched'; a harness self-check)
  def: { hammer: ['power_strike', 'turning_cut'], sword: ['power_strike', 'turning_cut'], axes: ['turning_cut', 'rend'], tank: ['challenge', 'power_strike'],
    healer: ['greater_mend', 'circle_of_renewal', 'green_sickness', 'spring_tide'], bow: ['hunters_mark', 'precision_shot', 'raking_shot', 'flame_volley'], mage: ['fireball', 'frost_lance', 'arcane_barrier', 'hoarfrost'] },
};
export const disc = (eq) => HR.disciplineOf(HR.wornRoleKey(eq, ITEMS));
const pct = (a, q) => (a.length ? a[Math.min(a.length - 1, Math.floor(q * a.length))] : null);

/* v: { g, L, seats[4], seed, h, gear, skills:'real'|'level', bar:'untouched'|name|{seat:[ids]}, rune:'plain'|'best'|'under'|n,
        barOf:{i:[ids]}, runeOf:{i:rune}, cond:{i:{id:conds}}, drop:{i:[ids]}, add:{i:[ids]}, addLast:{i:[ids]}, opt:{i:{stance,...}}, optAll:{},
        risk, from, tal:'none'|undefined, gold, windowMs, worldProbe:true, hold:false to let heroes level } */
export function run(v) {
  // WARM-UP: a first span from the usual start, uncounted; the measured span starts at the Depth it ended on (the climb takes ~30 min).
  if (v.warm) { const w = run({ ...v, warm: 0, h: v.warm, dump: undefined, worldProbe: false }); v = { ...v, warm: 0, from: w.lastStep ?? v.from }; }
  const { g, L, seats, seed = 1, h = 2, gear = 'mid', skills = 'real' } = v;
  const lab = v.lab || {}; const labOf = (i) => (lab[i] ? SUP.STYLES[lab[i]] : null);
  if (Object.keys(lab).length && !SUP) throw new Error('lab seats need the support lab tree');
  const roles = seats.map((s, i) => (labOf(i) ? labOf(i).role : ROLE[s]));
  // a lab seat's skills follow the weapon it is closest to (v.skillAs), not the kit it borrows
  const sl = seats.map((s, i) => skillLv((v.skillAs && v.skillAs[i]) || s, L, skills));
  const plans = seats.map((s, i) => K.kitFor(L, gear, s, { ground: g, mainSkill: sl[i][MAIN[s]] }));
  const eq = (r, i) => { const k = { ...plans[i].kit }; for (const s in k) if (!k[s]) delete k[s]; if (labOf(i)) { k.weapon = labOf(i).weaponOf(k.weapon); if (!ITEMS[k.weapon]) throw new Error('no item ' + k.weapon); } return k; };
  const idsOf = (i) => {
    const s = seats[i];
    let ids = (v.barOf && v.barOf[i]) || (typeof v.bar === 'object' ? v.bar[s] : BARS[v.bar][s]).slice();
    ids = ids.filter((x) => !((v.drop && v.drop[i]) || []).includes(x));
    return [...((v.add && v.add[i]) || []), ...ids, ...((v.addLast && v.addLast[i]) || [])];
  };
  const barOf = (r, i) => {
    const s = seats[i];
    if (labOf(i)) return [...labOf(i).bar(L, sl[i]), ...((v.addLast && v.addLast[i]) || []).map((id) => slot(s, sl[i], id, 'plain')), ...P.refBar(g)];
    if ((v.bar || 'untouched') === 'untouched' && !(v.barOf && v.barOf[i])) return P.refBar(g);
    const own = idsOf(i).map((id) => slot(s, sl[i], id, (v.runeOf && v.runeOf[i]) || v.rune || 'plain', v.cond && v.cond[i] && v.cond[i][id]));
    return [...own, ...P.refBar(g)];
  };
  const seatOf = {}; const tl = seats.map(() => ({}));
  const A = (i, id) => tl[i][id] || (tl[i][id] = { c: 0, mana: 0, n: 0, dmg: 0, heal: 0, over: 0, sh: 0, abs: 0, st: 0 });
  const ex = seats.map(() => ({ taken: 0, low: 100, dips: 0, eat: 0, drink: 0, under: false }));
  const steps = []; let falls = 0, fallbacks = 0, climbs = 0, lastStep = null; const lows = [];
  const sizes = []; let over16 = 0, over32 = 0, wn = 0, streak = 0, maxStreak = 0; const comp = {}; let compN = 0; let maxWorld = null;
  const lastCast = {}, lastSh = {};
  const opts = (role, i) => ({ ...(v.optAll || {}), ...((v.opt && v.opt[i]) || {}) });
  const r = P.run(g, L, roles, { spanMs: h * 3600000, fullSet: true, holdLevel: v.hold !== false, xpFrac: true, dropEnded: true, gold: v.gold ?? 5e6,
    secret: String(-4611686018427387904n + BigInt(seed) * 7919n),
    plan: { risk: v.risk || 'steady', danger: v.from ?? Math.max(DANGER_GROUNDS[g].floorStep || 0, (DANGER_GROUNDS[g].refStep || 0) - 20) },
    equipment: eq, start: (role, i) => ({ levelXp: XP.charXpForLevel(L), skills: skXp(sl[i]) }),
    roads: v.tal === 'none' ? () => null : (role, i) => { if (labOf(i)) return null; const vw = v.vow && v.vow[i]; let n = T.spendSuggested(null, disc(eq(role, i)), 'party', vw ? L - 1 : L); if (vw) { const pr = T.spendProblem(n, vw, null, L); if (pr) throw new Error('vow ' + vw + ': ' + pr); n = T.spend(n, vw, null); } return n; },
    bar: barOf, ...((v.optAll || v.opt) ? { options: opts } : {}), temperSteps: plans[0].temperSteps,
    ...(v.traits ? { traits: v.traits } : {}), ...(v.signature ? { signature: v.signature } : {}), ...(v.windowMs ? { windowMs: v.windowMs } : {}),
    onWindow(o) {
      const txt = o.world ? (typeof o.world === 'string' ? o.world : JSON.stringify(o.world)) : null;
      const wb = txt ? Buffer.byteLength(txt) : 0; wn++; sizes.push(wb);
      if (v.onWorld && txt) v.onWorld(o, txt);
      if (wb > 16384) { over16++; streak++; maxStreak = Math.max(maxStreak, streak); } else streak = 0;
      if (wb > 32768) over32++;
      if (v.worldProbe && txt) {
        const enc = typeof o.world === 'string' ? JSON.parse(o.world) : o.world; compN++;
        const add = (k, n) => { comp[k] = (comp[k] || 0) + n; };
        add('_world', Buffer.byteLength(JSON.stringify(enc.w))); add('_packs', Buffer.byteLength(JSON.stringify(enc.p)));
        const FU = WS.FIELDS ? WS.FIELDS.unit : null;
        let heroes = 0, mons = 0, dead = 0;
        for (const u of enc.u) {
          const side = u[1], alive = u[4]; if (side === 'hero') heroes++; else if (alive) mons++; else dead++;
          const pre = side === 'hero' ? 'H.' : alive ? 'M.' : 'D.';
          u.forEach((val, fi) => add(pre + (FU ? FU[fi][0] : fi), Buffer.byteLength(JSON.stringify(val)) + 1));
        }
        add('_nHero', heroes); add('_nMon', mons); add('_nDead', dead);
        if (!maxWorld || wb > maxWorld.wb) maxWorld = { wb, heroes, mons, dead };
      }
      (o.members || []).forEach((p) => { if (p.hunt && Number.isInteger(p.hunt.unit_id)) seatOf[p.hunt.unit_id] = +p.key.split(':')[0]; });
      for (const e of o.events || []) {
        const i = seatOf[e.u];
        if (e.type === 'danger') { if (Number.isFinite(e.to)) lastStep = e.to; if (Number.isFinite(e.step)) steps.push(e.step); if (Number.isFinite(e.low)) lows.push(e.low); if (e.why === 'fall') fallbacks++; else if (e.why === 'climb') climbs++; continue; }
        if (e.type === 'death') { falls++; continue; }
        if (e.type === 'cast' && i !== undefined) { lastCast[i] = { id: e.ability, at: e.atMs }; const a = A(i, e.ability); a.c++; a.mana += e.mana || 0; }
        else if (e.type === 'dmg') {
          if (i !== undefined) { const a = A(i, e.ability || e.status || 'basic'); a.n++; a.dmg += e.amount; }
          else if (seatOf[e.t] !== undefined) {
            const j = seatOf[e.t]; ex[j].taken += e.amount;
            if (e.max) { const p = Math.round(100 * e.hp / e.max); ex[j].low = Math.min(ex[j].low, p); if (p < 25 && !ex[j].under) { ex[j].dips++; ex[j].under = true; } else if (p >= 50) ex[j].under = false; }
            if (e.absorbed) { const b = seatOf[e.sby]; if (b !== undefined) A(b, lastSh[e.t] || 'shield').abs += e.absorbed; }
          }
        } else if (e.type === 'status_tick') { const i2 = seatOf[e.u ?? e.by]; if (i2 !== undefined) { const a = A(i2, 'tick:' + e.status); a.n++; a.dmg += e.amount; } }
        else if (e.type === 'heal' && i !== undefined) { const a = A(i, e.ability || (e.item ? 'food' : '?')); a.n++; a.heal += e.amount; a.over += e.over || 0; }
        else if (e.type === 'shield' && i !== undefined) { const id = lastCast[i] && lastCast[i].at === e.atMs ? lastCast[i].id : 'shield'; lastSh[e.t] = id; const a = A(i, id); a.sh += e.amount; a.n++; }
        else if (e.type === 'status_on') { const i2 = seatOf[e.u ?? e.by]; if (i2 !== undefined) A(i2, e.ability || 'st:' + e.status).st++; }
        else if (e.type === 'eat' && i !== undefined) ex[i].eat++; else if (e.type === 'drink' && i !== undefined) ex[i].drink++;
        if (v.dump) v.dump(e, i, o);
      }
    } });
  steps.sort((a, b) => a - b); sizes.sort((a, b) => a - b); lows.sort((a, b) => a - b);
  const perHero = r.heroes.map((k) => { const hx = r.heroXp[k] || {}; return Math.round((hx.melee || 0) + (hx.ranged || 0) + (hx.magic || 0) + (hx.defense || 0)); });
  for (const k in comp) comp[k] = Math.round(comp[k] / Math.max(1, compN));
  return { xp: r.levelXp, skillXp: r.xp, coin: r.coin, commons: r.commons, rares: r.rares, store: r.store, income: r.income, net: r.net, kills: r.kills, falls, deaths: r.totals.falls,   /* deaths: from summary.deathLog (the fixture's count). 'falls' reads window events, which never carry a death: always 0, kept only so old rows compare */
    ended: r.ended, playedH: +(r.playedMs / 3600000).toFixed(2), depthMed: pct(steps, 0.5), depthMax: steps.length ? steps[steps.length - 1] : null, lastStep, fallbacks, climbs,
    lowP10: pct(lows, 0.1), lowMin: lows.length ? lows[0] : null,
    world: { n: wn, p50: pct(sizes, 0.5), p95: pct(sizes, 0.95), p99: pct(sizes, 0.99), max: sizes.length ? sizes[sizes.length - 1] : 0, over16, over32, maxStreak },
    ...(v.worldProbe ? { comp, maxWorld } : {}), tl, ex: ex.map(({ under, ...x }) => x), buys: r.totals.buys, skillXpBy: r.heroXp };
}
