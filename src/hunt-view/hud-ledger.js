// ════════════════════════════════════════════════════════════════════════
// src/hunt-view/hud-ledger.js — WHAT THE LIVE PREDICTION PLAYED FOR THE VIEWER, SWING BY SWING (display only).
//
// The live engine (./live-engine.js) keeps one record a swing: the viewer's Level XP gained since its start point (its member's own
// count) and each monster kind the viewer stood in the world for the kill of, with its share (1 / the heroes there: coin and drops
// are split so), and its COIN share: the share times the swing's coin multiple (`coinPm` / 1000, the Danger scale's dial, the one
// src/core/hunt-rewards.js payKill pays by; 1 off the scale), so the gold line rises at the server's pace and does not step up at each
// save on a scale ground (lane/arch-pass). src/shell/hud-predict.js reads what was played after the saved point of the envelope the character holds, so the
// HUD rises between saves (the flush, supabase/functions/hr-accrue/hunt-settle.js). Nothing here is spent, credited or owned.
// WHAT STANDS BETWEEN SAVES TOO (QA pass 11 B: the canvas cast and ate while mana and food stood as last saved, up to 90 s): each record also
// keeps every hero's mana, shield and flags as the swing left them, what moved mana inside the swing and when, and the viewer's own supplies
// used and bought since the start point. playedAt(t) reads them at the instant SHOWN, never a swing ahead of the picture.
// PURE (no DOM, no clock).
// ════════════════════════════════════════════════════════════════════════

import { ABILITIES } from '../data/abilities.js';
import { MONSTERS } from '../data/monsters.js';
import { REVEAL_BANDS } from '../data/loot-bands.js';

/* How many swings are kept: past the flush (90 s = 45 swings) and a save that comes late. */
const KEEP_GAINS = 256;

/* Every hero of the world as a swing left it: what the server's party view reads off the same world (2027-04-26 party view: eating and
   drinking are the running over-time halves, aggro a living monster's target). */
function heroesAt(world) {
  const on = new Set(), out = {};
  const units = world ? world.units : [];
  for (const u of units) if (u.side !== 'hero' && u.alive && Number.isSafeInteger(u.target)) on.add(u.target);
  for (const u of units) {
    if (u.side === 'hero' && Number.isSafeInteger(u.id)) out[u.id] = { mana: Number(u.mana) || 0, manaMax: Number(u.maxMana) || 0, shield: Number(u.shield) || 0,
      eating: Array.isArray(u.otHp), drinking: Array.isArray(u.otMana), aggro: on.has(u.id) };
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

/** After one swing of the prediction `s` (the engine's state, its `gains` ledger) whose simulation answered `sim`: append its record.
    `coinPm`: the swing's coin multiple in permille (the scale's dial); anything not a number reads 1000 (off the scale). */
export function noteGains(s, sim, monsters, coinPm) {
  const k = Number.isFinite(coinPm) && coinPm >= 0 ? coinPm / 1000 : 1;
  const me = s.sides.find((x) => x.mi && x.mi.self === true);
  const last = s.gains[s.gains.length - 1];
  const unit = me && me.member ? me.member.unitId : null;
  const heroes = s.world ? s.world.units.filter((u) => u.side === 'hero' && u.alive).length : 0;
  let kills = last.kills, share = last.share, coin = last.coin || last.share;
  if (Number.isSafeInteger(unit) && heroes > 0) {
    for (const ev of sim.events) {
      const row = ev.type === 'kill' && sim.units ? sim.units[ev.t] : null;
      if (!row || !monsters[row[0]]) continue;
      if (kills === last.kills) { kills = { ...kills }; share = { ...share }; coin = { ...coin }; }
      kills[row[0]] = (kills[row[0]] || 0) + 1;
      share[row[0]] = (share[row[0]] || 0) + 1 / heroes;
      coin[row[0]] = (coin[row[0]] || 0) + k / heroes;
    }
  }
  const tally = (me && me.member && me.member.hs && me.member.hs.tally) || {};
  s.gains.push({ at: s.next, lx: me && typeof me.levelGained === 'function' ? Math.floor(me.levelGained()) : last.lx, kills, share, coin,
    heroes: heroesAt(s.world), moves: movesOf(sim.events, unit), used: { ...tally.supplies }, bought: { ...tally.bought } });
  if (s.gains.length > KEEP_GAINS) s.gains.shift();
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

/** What a kind's kills are worth on average to one hero there (`share`: 1 / the heroes there a kill, summed; `coin`: the same times each
    swing's coin multiple, the Danger scale's dial): { gold, loot } at the shop's bids. */
function worth(kind, share, coin, bid) {
  const row = MONSTERS[kind];
  if (!row) return { gold: 0, loot: 0 };
  const gold = Array.isArray(row.gp) ? coin * (Number(row.gp[0]) + Number(row.gp[1])) / 2 : 0;
  let loot = 0;
  for (const d of row.drops || []) {
    if (REVEAL_BANDS.includes(d.band)) continue;   // a rare piece is the server's reveal, saved at once
    const b = bid(d.id);
    if (b !== null) loot += share * Math.min(1, Math.max(0, Number(d.ch) || 0)) * b;
  }
  return { gold, loot };
}

/** The prediction's gains `g` (live-engine.js gainsSince) as HUD figures: { levelXp, kills, gold, lootValue }. Pure. */
export function gainsFigures(g, bid) {
  if (!g) return null;
  let kills = 0, gold = 0, loot = 0;
  for (const n of Object.values(g.kills || {})) kills += n;
  const coin = g.coin || g.share || {};
  for (const [kind, x] of Object.entries(g.share || {})) { const w = worth(kind, x, Number(coin[kind]) || 0, bid); gold += w.gold; loot += w.loot; }
  const f = { levelXp: Math.max(0, Math.floor(g.lx || 0)), kills, gold: Math.floor(gold), lootValue: Math.floor(loot) };
  return Object.assign(f, { gained: (/** @type {any} */ hero) => gainedHero(hero, f), ring: (/** @type {any} */ v) => ringWith(v, f) });
}

/* The hub's vitals with the XP ring filled by the gains (heroVitalsOf's into / need); never a whole ring before the save says the Level. */
function ringWith(v, f) {
  if (!v || !(v.need > 0) || v.into === null) return v;
  return { ...v, xpPct: Math.max(0, Math.min(0.999, (v.into + f.levelXp) / v.need)) };
}

/* The analyzer's hero view with the gains added to the saved totals (a new object; balance moves with coin and loot). */
function gainedHero(hero, f) {
  const add = (v, d) => (v === null || v === undefined ? v : v + d);
  return Object.assign({}, hero, { kills: add(hero.kills, f.kills), levelXp: add(hero.levelXp, f.levelXp), gold: add(hero.gold, f.gold),
    lootValue: add(hero.lootValue, f.lootValue), balance: add(hero.balance, f.gold + f.lootValue) });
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
 * @param {Array<{at: number, lx: number, kills: Record<string, number>, share: Record<string, number>, coin?: Record<string, number>}>} ledger
 * @param {number} atMs
 */
export function hudGainsSince(ledger, atMs) {
  if (!Array.isArray(ledger) || !ledger.length || !Number.isFinite(atMs)) return null;
  let base = ledger[0];
  for (const r of ledger) { if (r.at <= atMs) base = r; else break; }
  const top = ledger[ledger.length - 1];
  const g = { lx: Math.max(0, top.lx - base.lx), kills: less(top.kills, base.kills), share: less(top.share, base.share), coin: less(top.coin || top.share, base.coin || base.share) };
  return Object.assign(g, { figures: (/** @type {(id: string) => (number | null)} */ bid) => gainsFigures(g, bid), playedAt: (/** @type {number} */ t) => playedAt(ledger, base, t) });
}
