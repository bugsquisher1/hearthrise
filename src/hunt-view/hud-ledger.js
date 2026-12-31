// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/hud-ledger.js — WHAT THE LIVE PREDICTION PLAYED FOR THE VIEWER, SWING BY SWING (display only).
//
// The live engine (./live-engine.js) keeps one record a swing: the viewer's Level XP gained since its start point (its member's own
// count) and each monster kind the viewer stood in the world for the kill of, with its share (1 / the heroes there: coin and drops
// are split so), and its COIN: the least the kill can pay (leastCoin) at the swing's coin multiple (`coinPm` / 1000, the Danger scale's dial, the one
// src/core/hunt-rewards.js payKill pays by; 1 off the scale), so the gold line rises between saves and a save only ever adds to it. src/shell/hud-predict.js reads what was played after the saved point of the envelope the character holds, so the
// HUD rises between saves (the flush, supabase/functions/hr-accrue/hunt-settle.js). Nothing here is spent, credited or owned.
// WHAT STANDS BETWEEN SAVES TOO (QA pass 11 B: the canvas cast and ate while mana and food stood as last saved, up to 90 s): each record also
// keeps every hero's mana, shield and flags as the swing left them, what moved mana inside the swing and when, and the viewer's own supplies
// used and bought since the start point. playedAt(t) reads them at the instant SHOWN, never a swing ahead of the picture.
// PURE (no DOM, no clock).
// ════════════════════════════════════════════════════════════════════════

import { ABILITIES } from '../data/abilities.js';
import { MONSTERS } from '../data/monsters.js';
import { sessionPayOf } from '../data/session-modes.js';
import { dangerOn, dangerDial, coinLevelRatio, heroCount } from '../core/hunt/danger.js';

/* How many swings are kept: past the flush (90 s = 45 swings) and a save that comes late. */
const KEEP_GAINS = 256;

/* Every hero of the world as a swing left it: what the server's party view reads off the same world (2027-04-26 party view: eating and
   drinking are the running over-time halves, aggro a living monster's target); `target` is whom it has chosen to strike (iron-target.js). */
function heroesAt(world) {
  const on = new Set(), out = {};
  const units = world ? world.units : [];
  for (const u of units) if (u.side !== 'hero' && u.alive && Number.isSafeInteger(u.target)) on.add(u.target);
  for (const u of units) {
    if (u.side === 'hero' && Number.isSafeInteger(u.id)) out[u.id] = { mana: Number(u.mana) || 0, manaMax: Number(u.maxMana) || 0, shield: Number(u.shield) || 0,
      eating: Array.isArray(u.otHp), drinking: Array.isArray(u.otMana), aggro: on.has(u.id), target: Number.isSafeInteger(u.target) ? u.target : null };
  }
  return out;
}
/* What moved a hero's mana inside the swing, and the viewer's own uses: [{ at, u, mana, item }]. Regen and a drink's later ticks have no event. */
function movesOf(events, unit) {
  const out = [];
  for (const ev of events) {
    if (ev.type === 'cast') out.push({ at: ev.atMs, u: ev.u, mana: -((ABILITIES[ev.ability] || {}).mana || 0), item: null });
    else if (ev.type === 'drink' || ev.type === 'eat') out.push({ at: ev.atMs, u: ev.u, mana: ev.type === 'drink' ? Number(ev.landed) || 0 : 0,
      item: ev.u === unit && ev.source === 'own' ? ev.item : null });
  }
  return out;
}

/** The scale's coin a kill pays the viewer of the engine's state `s`, permille of the row's: the dial's, by its own Level's gap (as hunt-rewards.js
    payKill); undefined off the scale; 0 where the hunt's mode pays no coin (the Burning Tower, the Catacombs: 194 gp stood in the Analyzer after seven
    seconds and the save took it back; town review 2026-12-23 T98). */
export function viewerCoinPm(s) {
  if (s.sessionMode && !sessionPayOf(s.sessionMode).coin) return 0;
  if (!s.world || !dangerOn(s.world)) return undefined;
  const me = s.sides.find((x) => x.mi && x.mi.self === true), id = me && me.member ? me.member.unitId : null;
  const u = s.world.units.find((x) => x.id === id), { ground } = s.where, step = s.world.danger;
  return dangerDial(ground, step, heroCount(s.world)).coinPm * coinLevelRatio(ground, step, u ? u.heroLv : null);
}

/* THE PARTY'S PART of a record (the Hunt Analyzer's Party press stood on the last save, 0 kills for 80 s, while the hero's rose; hunting review 2026-12-23
   H32): `lx`, every hero's Level XP (paidMates), their supplies summed, and the whole least coin of each kill (at the viewer's own multiple: the heroes of a
   party hunt at like Levels). */
function crewOf(s, coin, lx) {
  const out = { lx, coin, used: {}, bought: {} };
  for (const x of s.sides) {
    const tally = (x.member && x.member.hs && x.member.hs.tally) || {};
    for (const [to, from] of [[out.used, tally.supplies], [out.bought, tally.bought]]) for (const [id, n] of Object.entries(from || {})) to[id] = (to[id] || 0) + Number(n);
  }
  return out;
}

/* THE LEVEL XP A SWING PAID THE OTHER HEROES: its `xp` events, one a hero a kill. A mate stands in the browser as a frozen row that counts none of its own
   (core/member.js frozenSide), so the party read one hero's share, a quarter of a four's, until the save (hunting review 2026-12-23 H85). `mine`: what the viewer
   was credited; its own events uncredited, the place pays no Level XP to anyone. */
function paidMates(events, unit, mine) {
  let own = 0, mates = 0;
  for (const ev of events) if (ev.type === 'xp' && ev.amount > 0) { if (ev.u === unit) own += ev.amount; else mates += ev.amount; }
  return own > 0 && !(mine > 0) ? 0 : mates;
}

/* THE LEAST A KILL OF `kind` CAN PAY THE PARTY, whole coin (payKill rolls the row's range, times the swing's multiple `k`, rounded). The average ran ahead of
   a run of low rolls and of the rounding, so the save took coin back: Gold Collected fell from 745 to 694 (reviewers, 2026-12-28). The save adds the rest. */
const leastCoin = (kind, k) => { const gp = (MONSTERS[kind] || {}).gp; return Array.isArray(gp) ? Math.floor((Number(gp[0]) || 0) * k + 1e-9) : 0; };

/** After one swing of the prediction `s` (the engine's state, its `gains` ledger) whose simulation answered `sim`: append its record.
    `coinPm`: the swing's coin multiple in permille (the scale's dial); anything not a number reads 1000 (off the scale). */
export function noteGains(s, sim, monsters, coinPm) {
  const k = Number.isFinite(coinPm) && coinPm >= 0 ? coinPm / 1000 : 1;
  const me = s.sides.find((x) => x.mi && x.mi.self === true);
  const last = s.gains[s.gains.length - 1];
  const unit = me && me.member ? me.member.unitId : null;
  const heroes = s.world ? s.world.units.filter((u) => u.side === 'hero' && u.alive).length : 0;
  let kills = last.kills, share = last.share, coin = last.coin || last.share, whole = last.crew ? last.crew.coin : {};
  if (Number.isSafeInteger(unit) && heroes > 0) {
    for (const ev of sim.events) {
      const row = ev.type === 'kill' && sim.units ? sim.units[ev.t] : null;
      if (!row || !monsters[row[0]]) continue;
      if (kills === last.kills) { kills = { ...kills }; share = { ...share }; coin = { ...coin }; whole = { ...whole }; }
      kills[row[0]] = (kills[row[0]] || 0) + 1;
      share[row[0]] = (share[row[0]] || 0) + 1 / heroes;
      const least = leastCoin(row[0], k);
      coin[row[0]] = (coin[row[0]] || 0) + least / heroes;
      whole[row[0]] = (whole[row[0]] || 0) + least;
    }
  }
  const tally = (me && me.member && me.member.hs && me.member.hs.tally) || {};
  const now = { at: s.next, lx: me && typeof me.levelGained === 'function' ? Math.floor(me.levelGained()) : last.lx, kills, share, coin,
    heroes: heroesAt(s.world), moves: movesOf(sim.events, unit), used: { ...tally.supplies }, bought: { ...tally.bought } };
  const mates = last.crew ? last.crew.lx - last.lx : 0;
  s.gains.push({ ...now, crew: crewOf(s, whole, now.lx + mates + paidMates(sim.events, unit, now.lx - last.lx)) });
  if (s.gains.length > KEEP_GAINS) s.gains.shift();
}

/** After one swing of the prediction `s` that began `at`: THE NEWEST END IT PLAYED, of any hero of the instance (a death, a fall back, the boss
    felled, supplies, gold, stamina, outgrown, the party coming home), as s.end { at (the boundary it ends at), shown (the instant it is on
    screen: a swing's end with the swing's last blow, a clock's at its boundary) }. Only the server's answer ends a hunt: the page asks then. */
export function noteEnd(s, sim, at) {
  const ends = Object.values(sim.members).map((m) => m.huntEnded && m.huntEnded.atMs).filter(Number.isFinite);
  if (ends.length === (s.ends || 0)) return;
  s.ends = ends.length;
  const end = Math.max(...ends);
  s.end = { at: end, shown: end > at ? Math.max(at, ...sim.events.filter((e) => e.type === 'dmg' || e.type === 'kill').map((e) => e.atMs)) : at };
}

/** After one swing of the prediction `s`: the newest BOSS it killed, as s.boss (the kill's instant, ms). The page asks the server to save then
    (live-link.js _noteBoss), so his loot is shown seconds after his fall and only ever from the server. */
export function noteBoss(s, sim, monsters) {
  for (const ev of sim.events) {
    const row = ev.type === 'kill' && sim.units ? sim.units[ev.t] : null;
    if (row && monsters[row[0]] && monsters[row[0]].boss === true) s.boss = ev.atMs;
  }
}

/* Two counts, a less b: the positive differences. */
const less = (a, b) => Object.fromEntries(Object.keys(a || {}).map((k) => [k, a[k] - ((b && b[k]) || 0)]).filter(([, v]) => Number(v) > 0));

/**
 * THE HEROES AND THE VIEWER'S SUPPLIES AT SERVER INSTANT `t` (the one on screen): { heroes: { unit: { mana, manaMax, shield, eating, drinking,
 * aggro } }, used, bought } with used / bought counted since `base` (the saved point's record), or null before the first swing. Inside a swing
 * mana is the swing's start, what moved it by `t`, and the rest (regen, a drink's ticks) spread over the swing, as the HP bar is (timeline.js T13);
 * a rest that is spent (a rune version that costs more than its row) is its last cast's, so mana never falls before the cast plays.
 */
function playedAt(ledger, base, t) {
  let k = ledger.length - 1;
  while (k > 0 && ledger[k].at > t) k--;
  const from = ledger[k], next = ledger[k + 1];
  const ends = (next || from).heroes;
  if (!ends) return null;
  const f = next && next.at > from.at ? Math.max(0, Math.min(1, (t - from.at) / (next.at - from.at))) : 0;
  const played = (next ? next.moves : []).filter((m) => m.at <= t);
  /** @type {Record<string, object>} */
  const heroes = {};
  for (const [u, end] of Object.entries(ends)) {
    const sum = (list) => list.reduce((n, m) => (String(m.u) === u ? n + m.mana : n), 0);
    const all = next ? sum(next.moves) : 0, was = from.heroes && from.heroes[u];
    /* before the first swing's end: the swing's end with its moves given back */
    const start = was ? was.mana : Math.max(0, Math.min(end.manaMax, end.mana - all));
    const rest = next ? end.mana - start - all : 0;
    const cast = rest < 0 ? next.moves.filter((m) => String(m.u) === u && m.mana < 0).pop() : null;
    const moved = sum(played) + (cast ? (cast.at <= t ? rest : 0) : Math.round(rest * f));
    heroes[u] = Object.assign({}, was || end, { mana: Math.max(0, Math.min(end.manaMax, start + moved)), manaMax: end.manaMax });
  }
  const used = base.at > from.at ? {} : less(from.used, base.used);
  if (base.at <= from.at) for (const m of played) if (m.item) used[m.item] = (used[m.item] || 0) + 1;
  const bought = base.at > from.at ? {} : less(from.bought, base.bought);
  return { heroes, used, bought, supplied: (/** @type {any} */ hero, /** @type {(id: string) => (number | null)} */ price) => suppliedHero(hero, { used, bought }, price) };
}

/** The prediction's gains `g` (live-engine.js gainsSince) as HUD figures: { levelXp, kills, kinds (by monster), gold }, and the party's (`crew`). `coin` is the least its kills can have paid
    (leastCoin, the hero's part of it), so a save never takes gold back. No loot (../shell/hud-predict.js). Pure. */
export function gainsFigures(g) {
  if (!g) return null;
  let kills = 0, gold = 0;
  for (const n of Object.values(g.kills || {})) kills += n;
  for (const [kind, x] of Object.entries(g.coin || g.share || {})) gold += g.coin ? x : x * leastCoin(kind, 1);
  const f = { levelXp: Math.max(0, Math.floor(g.lx || 0)), kills, kinds: g.kills || {}, gold: Math.floor(gold + 1e-9) };
  return Object.assign(f, { crew: g.crew ? gainsFigures({ lx: g.crew.lx, kills: g.kills, coin: g.crew.coin }) : null, gained: (/** @type {any} */ hero) => gainedHero(hero, f), ring: (/** @type {any} */ v) => ringWith(v, f) });
}

/* The hub's vitals with the XP ring filled by the gains (heroVitalsOf's into / need); never a whole ring before the save says the Level.
   `due`: they reach it, so the words under the ring say Level Up while the save is on its way (third party audit 71: "99% XP" for 20 seconds of the first fight). */
function ringWith(v, f) {
  if (!v || !(v.need > 0) || v.into === null) return v;
  return { ...v, xpPct: Math.max(0, Math.min(0.999, (v.into + f.levelXp) / v.need)), due: v.into + f.levelXp >= v.need };
}

/* The analyzer's hero view with the gains added to the saved totals (a new object; balance moves with the coin). */
function gainedHero(hero, f) {
  const add = (v, d) => (v === null || v === undefined ? v : v + d);
  return Object.assign({}, hero, { kills: add(hero.kills, f.kills), levelXp: add(hero.levelXp, f.levelXp), gold: add(hero.gold, f.gold),
    balance: add(hero.balance, f.gold) });
}

/* The analyzer's supply rows with what was played since the save: own uses, and store buys at the store's own price (the server's). */
function suppliesWith(rows, since, price) {
  const out = rows.map((r) => ({ ...r }));
  const add = (item, source, n, gold) => {
    const r = out.find((x) => x.item === item && x.source === source);
    if (r) Object.assign(r, { count: r.count + n, gold: r.gold === null || gold === null ? null : r.gold + gold });
    else out.push({ item, source, count: n, gold });
  };
  for (const [id, n] of Object.entries(since.used)) add(id, 'own', n, 0);
  for (const [id, n] of Object.entries(since.bought)) add(id, 'store', n, price(id) === null ? null : price(id) * n);
  return out;
}
/* The analyzer's hero with the supplies played since the save: the rows, Supplies cost and the balance (a new object). */
function suppliedHero(hero, since, price) {
  let cost = 0;
  for (const [id, n] of Object.entries(since.bought)) cost += n * (price(id) || 0);
  return Object.assign({}, hero, { supplies: suppliesWith(hero.supplies, since, price), waste: hero.waste === null ? null : hero.waste + cost,
    storePaid: Number.isFinite(hero.storePaid) ? hero.storePaid + cost : hero.storePaid, balance: hero.balance === null ? null : hero.balance - cost });
}

/**
 * THE GAINS AFTER A SAVE: the ledger's last record less the last one at or before `atMs` (a saved point): { lx, kills, share, coin }
 * (a record with no `coin` reads its `share`). A save at or past the prediction's last swing leaves nothing; one before the ledger's
 * first record counts from its start. `playedAt(t)`: the heroes and the supplies at an instant (above).
 * @param {Array<{at: number, lx: number, kills: Record<string, number>, share: Record<string, number>, coin?: Record<string, number>, crew?: {lx: number, coin: Record<string, number>, used: Record<string, number>, bought: Record<string, number>}}>} ledger
 * @param {number} atMs
 */
export function hudGainsSince(ledger, atMs) {
  if (!Array.isArray(ledger) || !ledger.length || !Number.isFinite(atMs)) return null;
  let base = ledger[0];
  for (const r of ledger) { if (r.at <= atMs) base = r; else break; }
  const top = ledger[ledger.length - 1];
  const g = { lx: Math.max(0, top.lx - base.lx), kills: less(top.kills, base.kills), share: less(top.share, base.share), coin: less(top.coin || top.share, base.coin || base.share) };
  const a = top.crew, b = base.crew;   // the party's, from the same two records
  const crew = a ? { lx: Math.max(0, a.lx - (b ? b.lx : 0)), coin: less(a.coin, b && b.coin), supplied: (/** @type {any} */ view, /** @type {(id: string) => (number | null)} */ price) => suppliedHero(view, { used: less(a.used, b && b.used), bought: less(a.bought, b && b.bought) }, price) } : null;
  return Object.assign(g, { crew, figures: () => gainsFigures(g), playedAt: (/** @type {number} */ t) => playedAt(ledger, base, t) });
}
