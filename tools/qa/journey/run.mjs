#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/journey/run.mjs — MOCK PLAYERS WITH DIFFERENT HABITS, PLAYED FOR WEEKS, AND WHERE EACH ONE MEETS NOTHING NEW (Tyler 2026-12-24).
//
//   node tools/qa/journey/run.mjs --who reader [--days 21] [--out DIR] [--seed 1]     one player a process
//   node tools/qa/journey/report.mjs DIR            reads every <who>-<seed>.json there
//
// On tools/qa/local-world.mjs: the real engine and the replayed chain in this process, never production, no account anyone can see. Each
// player is a fresh account that sends only the client's own calls, on its own day (HABITS: when it visits, how long it stays, what it does
// there). What the screens would point at is read through the client's own functions (townStepsOf, nextBuyOf, adviceOf) over the envelope,
// so "nothing to buy" and "nothing to do next" are the game's own answers, not the bot's.
// MEASURED: every first (Level, piece worn, item, monster, ground, Tower floor, house rung, trade Level, Trait, ability), every hunt's end,
// every look's purse, stamina and next steps. NOT MEASURED: boredom. A bot has none; report.mjs marks a stretch by what is absent.
// mutant-anchors: none — a manual QA tool, no guard
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { openWorld } from '../local-world.mjs';
import { openChaosAccount } from '../chaos/client.mjs';
import { rngOf } from '../chaos/fuzz.mjs';
import { spendTurn, keepOf } from '../chaos/spend.mjs';
import { coverageMap } from '../coverage/map.mjs';
import { viewOf } from '../coverage/view.mjs';
import { packFor, adviceOf } from '../../../src/shell/hunt-list.js';
import { townStepsOf } from '../../../src/shell/back-in-town.js';
import { nextBuyOf, gearPicksOf } from '../../../src/shell/next-buy.js';
import { upgradeOf } from '../../../src/shell/widgets/upgrade-line.js';
import { ITEMS } from '../../../src/data/items.js';
import { HUNTS } from '../../../src/data/hunts.js';
import { FIRST_ROAD, roadsOf } from '../../../src/data/roads.js';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i < 0 ? d : argv[i + 1]; };
const DAY = 1440;

/* A HABIT. visits(day) -> [[hour, minutes at the screen]]; every: minutes between looks while there; home: minutes of a hunt before a watching
   player walks home to tidy up; the rest is what this player ever touches. `buys`: none | next (what the game names) | all. */
export const HABITS = {
  reader: { says: 'reads everything and does what the game points to', visits: () => [[8, 20], [19, 90]], every: 10, home: 60, sells: true, buys: 'next', gear: true, talents: 'first', tasks: true, tower: true, calls: true, jobs: true, bless: true, caches: true, sinks: true, answers: true },
  clicker: { says: 'clicks past everything, presses only Start and the gold button', visits: () => [[19, 40]], every: 15, home: 120, sells: true, buys: 'none', gear: true, talents: null, jobs: false },
  tenminutes: { says: 'ten minutes a day', visits: () => [[20, 10]], every: 5, home: 999, sells: true, buys: 'next', gear: true, talents: 'first', tasks: true, tower: false, jobs: true, bless: true, caches: true },
  evening: { says: 'stays all evening', visits: () => [[18, 300]], every: 15, home: 90, sells: true, buys: 'next', gear: true, talents: 'first', tasks: true, tower: true, calls: true, jobs: true, bless: true, caches: true, sinks: true },
  offline: { says: 'starts a hunt and comes back two days later', visits: (d) => (d % 2 ? [] : [[20, 5]]), firstStay: 60, every: 5, home: 999, sells: true, buys: 'next', gear: true, talents: 'first', jobs: true },
  hoarder: { says: 'never sells, never spends', visits: () => [[12, 15], [20, 45]], every: 15, home: 120, sells: false, buys: 'none', gear: true, talents: 'first', tasks: true, tower: true, jobs: true, bless: false },
  spender: { says: 'spends every coin at once, extra hunting time included', visits: () => [[8, 15], [19, 90]], every: 10, home: 60, sells: true, buys: 'all', gear: true, talents: 'first', tasks: true, tower: true, calls: true, jobs: true, bless: true, caches: true, sinks: true, blocks: true },
  onehero: { says: 'plays one hero and never recruits', solo: true, visits: () => [[19, 90]], every: 10, home: 60, sells: true, buys: 'next', gear: true, talents: 'first', tasks: true, tower: true, jobs: true, bless: true, caches: true },
  oddbuilds: { says: 'four mages on Bold, the last Talent Road each', visits: () => [[19, 90]], every: 10, home: 60, sells: true, buys: 'next', gear: true, talents: 'last', way: 'mage', recruits: ['mage', 'mage', 'mage'], risk: 'bold', tasks: true, tower: true, jobs: true, bless: false, caches: true },
};

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const idem = () => randomUUID();
/* a hero as the client's sections read one */
const heroOf = (slot, env) => ({ slot, status: 'open', read: (k) => env[k], serverNow: () => Date.parse(env.now) || Date.now(), now: () => Date.now(), env });

async function playOne({ world, who, seed, days, map, clock, waitTo }) {
  const H = HABITS[who], rng = rngOf(seed * 7919 + who.length);
  const refusals = new Map(), events = [], looks = [], hunts = [], visits = [], notes = [], advice = [];
  const acct = await openChaosAccount(world.origin, who + seed, (e) => {
    const b = e.body || {};
    if (e.status >= 400 || b.ok === false) { const k = e.name + ':' + (b.error || b.code || e.status); refusals.set(k, (refusals.get(k) || 0) + 1); }
  });
  const uid = acct.uid;
  /* the server's own per-minute limits: a player pressing on waits a moment, so a limited press is sent once more a minute later */
  for (const k of ['rpc', 'edge']) { const raw = acct[k]; acct[k] = async (...a) => { let r = await raw(...a); for (let i = 0; i < 2 && r.body && r.body.error === 'rate_limited'; i++) { await pass(1); r = await raw(...a); } return r; }; }
  const rpc = (fn, a) => acct.rpc(fn, a);
  const okd = (r) => r.ok && r.body && r.body.ok !== false;
  let hs = [];                                  // the heroes as last read
  const seen = { item: new Set(), worn: {}, monster: new Set(), ground: new Set(), trait: new Set(), level: {}, trade: {}, room: {}, floor: 0, talent: {}, unlock: new Set() };
  let online = false, visitNo = 0, huntedMs = 0, startAt = null, screenMin = 0, lastClock = 0;
  const at = () => ({ min: clock.min, screen: +screenMin.toFixed(1), hunted: +(huntedMs / 3600000).toFixed(2), online, visit: visitNo });
  const first = (kind, what, extra) => events.push({ ...at(), kind, what, ...extra });
  const q = async (sql, p) => (await world.db.query(sql, p)).rows;

  const slots = () => (hs.length ? hs.map((h) => h.slot) : [0]);
  async function look(tag) {
    const out = [];
    for (const s of tag === 'one' ? [0] : [0, 1, 2, 3]) {
      if (s && hs.length === 1 && tag !== 'all') break;
      const r = await rpc('hr_load', { p_slot: s });
      if (r.ok && isObj(r.body) && r.body.state) out.push(heroOf(s, r.body)); else if (s === 0) throw new Error(who + ': hr_load refused ' + JSON.stringify(r.body).slice(0, 200));
    }
    hs = out;
    await note();
    return hs;
  }
  /** Every first since the last look, and the account's state now. */
  async function note() {
    const v = hs.map((h) => viewOf(h.env, clock.min));
    const newSession = (await q(`select coalesce(sum(extract(epoch from coalesce(ended_at, now()) - entered_at)), 0)::float8 as s from public.hunt_sessions where user_id = $1 and slot = 0`, [uid]))[0].s;
    huntedMs = newSession * 1000;
    v.forEach((x, i) => {
      const h = hs[i], name = h.env.name;
      if (seen.level[h.slot] === undefined) seen.level[h.slot] = x.level;
      if (x.level > seen.level[h.slot]) { first('level', x.level, { hero: h.slot, from: seen.level[h.slot] }); seen.level[h.slot] = x.level; }
      else if (x.level < seen.level[h.slot]) { first('level_lost', x.level, { hero: h.slot, from: seen.level[h.slot] }); seen.level[h.slot] = x.level; }
      for (const [slot, id] of Object.entries(x.worn)) {
        const k = h.slot + ':' + slot;
        if (seen.worn[k] !== id) { const fresh = !seen.unlock.has('worn:' + h.slot + ':' + id); if (fresh && clock.min > 0) first('gear', id, { hero: h.slot, slot, was: seen.worn[k] || null }); seen.unlock.add('worn:' + h.slot + ':' + id); seen.worn[k] = id; }
      }
      for (const id of [...Object.keys(x.bag), ...Object.keys(x.storage)]) if (!seen.item.has(id)) { seen.item.add(id); if (clock.min > 0) first('item', id, { cat: (ITEMS[id] || {}).slot ? 'gear' : (ITEMS[id] || {}).type || 'other' }); }
      const p = h.env.pieces && Array.isArray(h.env.pieces.pieces) ? h.env.pieces.pieces : [];
      for (const pc of p) for (const t of pc.traits || []) if (!seen.trait.has(t.id)) { seen.trait.add(t.id); first('trait', t.id, { rarity: pc.rarity }); }
      const tr = h.env.trade_jobs && h.env.trade_jobs.trades;
      if (tr) for (const [k, t] of Object.entries(tr)) { if ((seen.trade[k] || 1) < t.level) { first('trade', k, { level: t.level }); seen.trade[k] = t.level; } }
      const fl = h.env.tower && Number(h.env.tower.best_floor) || 0;
      if (fl > seen.floor) { first('tower', fl, { from: seen.floor }); seen.floor = fl; }
      const home = h.env.home;
      if (home) { if ((seen.room.tier || 0) < home.tier) { first('house', 'tier ' + home.tier); seen.room.tier = home.tier; } for (const r of home.rooms || []) if ((seen.room[r.room] || 0) < r.level) { first('house', r.room + ' ' + r.level); seen.room[r.room] = r.level; } }
    });
    for (const r of await q(`select distinct k.key as mon from public.player_ledger l, jsonb_each_text(l.meta->'km') k where l.user_id = $1 and l.id > $2`, [uid, note.last || 0]).catch(() => [])) if (!seen.monster.has(r.mon)) { seen.monster.add(r.mon); first('monster', r.mon); }
    note.last = (await q('select coalesce(max(id), 0)::bigint as i from public.player_ledger where user_id = $1', [uid]))[0].i;
    for (const r of await q('select id::text as id, slot, task_id, gold, item_id from public.hero_tally_claims where user_id = $1', [uid]).catch((e) => { note1('claims', e); return []; })) if (!seen.unlock.has('t' + r.id)) { seen.unlock.add('t' + r.id); first('task_paid', r.task_id, { hero: r.slot, gold: Number(r.gold), item: r.item_id }); }
    for (const r of await q(`select id, slot, hunt_id, end_reason, forfeit, extract(epoch from ended_at - entered_at)::float8 / 60 as minutes, instance_id from public.hunt_sessions
      where user_id = $1 and ended_at is not null`, [uid])) {
      if (seen.unlock.has('s' + r.id)) continue;
      seen.unlock.add('s' + r.id);
      hunts.push({ ...at(), slot: r.slot, hunt: r.hunt_id, end: r.end_reason, forfeit: r.forfeit, minutes: +r.minutes.toFixed(1), level: seen.level[r.slot] });
    }
    return v;
  }
  /** What the game would point at now, by its own functions. */
  function pointed() {
    const vs = hs.map((h) => viewOf(h.env, clock.min));
    const steps = [], buys = [];
    let picks = 0;
    for (const h of hs) {
      let plan = null;
      try { plan = upgradeOf(h); } catch (e) { note1('upgradeOf', e); }
      try { const t = townStepsOf(h, new Map(), [], null, 0, hs); for (const s of t.steps) if (!s.done) steps.push({ hero: h.slot, id: s.id, title: s.title, primary: t.primary === s.id }); } catch (e) { note1('townStepsOf', e); }
      try { const b = nextBuyOf(h, plan); if (b) buys.push({ hero: h.slot, kind: b.kind, title: b.title, gold: b.gold ?? null, short: b.short || 0 }); } catch (e) { note1('nextBuyOf', e); }
      try { picks += gearPicksOf(h, plan).length; } catch (e) { note1('gearPicksOf', e); }
    }
    return { gold: vs[0].gold, levels: vs.map((x) => x.level), stamina: vs.map((x) => Math.round(x.staminaMin)), hunting: vs.map((x) => (x.hunting ? x.hunting.hunt : null)), working: hs.map((h) => (h.env.trade_jobs && h.env.trade_jobs.job ? h.env.trade_jobs.job.recipe || true : null)),
      bag: vs.map((x) => Object.keys(x.bag).length), step: hs.map((h) => (h.env.danger && h.env.danger.playing ? h.env.danger.playing.step : null)), steps, buys, picks };
  }
  const NOTED = new Set();
  const note1 = (w, e) => { const k = w + ': ' + String(e && e.message || e).slice(0, 160); if (!NOTED.has(k)) { NOTED.add(k); notes.push({ ...at(), what: k, stack: String(e && e.stack).split('\n').slice(1, 3).join(' ') }); } };
  const goldNow = async () => Number(((await q('select gold from public.account_wallet where user_id = $1', [uid]))[0] || {}).gold || 0);

  // ── the presses ──
  const hunting = () => hs.some((h) => viewOf(h.env).hunting);
  async function goHome() {
    for (const h of hs) if (viewOf(h.env).hunting) await rpc('hr_hunt_leave', { p_slot: h.slot, p_idem: idem() });
    for (let i = 0; i < 6 && hunting(); i++) { await clock.pass(1); await look(); }
  }
  async function stopJobs() {
    for (const h of hs) { const j = h.env.trade_jobs && h.env.trade_jobs.job; if (j) { const r = await rpc('hr_trade_job_end', { p_slot: h.slot, p_early: !j.due, p_idem: idem() }); if (!r.ok) await rpc('hr_trade_job_end', { p_slot: h.slot, p_early: !!j.due, p_idem: idem() }); } }
  }
  async function wear(h) {
    let plan = null;
    try { plan = upgradeOf(h); } catch (e) { note1('upgradeOf', e); return false; }
    let did = false;
    if (Object.keys(plan.ops || {}).length) did = (await acct.edge(h.slot, 'equip', { equip: plan.ops })).ok || did;
    for (const w of plan.wear || []) { const p = w.piece && w.piece.id ? w.piece.id : w.piece || w.id; did = (await rpc('hr_piece_wear', { p_slot: h.slot, p_piece: p, p_equip_slot: w.slot || null, p_idem: idem() })).ok || did; }
    return did;
  }
  async function sell(h) {
    let t = null;
    try { t = townStepsOf(h, new Map(), [], null, 0, hs); } catch { return; }
    for (const id of ['sell', 'spare']) { const s = t.steps.find((x) => x.id === id && !x.done); if (s && s.lines && s.lines.length) await acct.edge(h.slot, 'vendor_sell_many', { lines: s.lines.map((l) => ({ item: l.item, qty: l.qty })) }); }
  }
  const priceOf = (h, offer) => { const o = ((h.env.shop || {}).offers || []).find((x) => x && x.offer === offer); return o ? o.price : null; };
  async function buyGear() {
    for (const h of hs) {
      let picks = [];
      try { picks = gearPicksOf(h, upgradeOf(h), Math.max(0, (await goldNow()) - 500)); } catch (e) { note1('gearPicksOf', e); }
      let any = false;
      for (const p of picks.slice(0, 7)) if ((await goldNow()) - 500 >= p.gold) any = (await acct.edge(h.slot, 'shop_buy', { offer: p.offer, qty: 1, shown: priceOf(h, p.offer) ?? p.gold })).ok || any;
      if (any) { const r = await rpc('hr_load', { p_slot: h.slot }); if (r.ok) { h.env = r.body; await wear(h); } }
    }
  }
  /** The Shop's ring or earrings with a perk (nextBuyOf `perk`), one a hero a visit, and the slots the game leaves to the player (`choices`). */
  async function perksAndChoices() {
    for (const h of hs) {
      let b = null;
      try { b = nextBuyOf(h, upgradeOf(h)); } catch (e) { note1('nextBuyOf', e); }
      if (H.buys !== 'none' && b && b.kind === 'perk' && b.place && b.place.item && b.gold <= (await goldNow()) - 500) {
        const r = await acct.edge(h.slot, 'shop_buy', { offer: (((h.env.shop || {}).offers || []).find((x) => x.item === b.place.item) || {}).offer, qty: 1, shown: b.gold });
        if (r.ok) { const l = await rpc('hr_load', { p_slot: h.slot }); if (l.ok) h.env = l.body; }
      }
      let plan = null;
      try { plan = upgradeOf(h); } catch { continue; }
      const ops = {};
      for (const c of plan.choices || []) { const k = 'chose:' + h.slot + ':' + c.slot + ':' + [...c.ids].sort().join(); if (seen.unlock.has(k)) continue; seen.unlock.add(k); ops[c.slot] = c.ids[Math.floor(rng() * c.ids.length)]; }
      if (Object.keys(ops).length) await acct.edge(h.slot, 'equip', { equip: ops });
    }
  }
  async function deposit() {
    for (const h of hs) {
      let s = null;
      try { s = townStepsOf(h, new Map(), [], null, 0, hs).steps.find((x) => x.id === 'materials' && !x.done); } catch { continue; }
      const items = s && (s.lines || []).map((l) => l.item).filter(Boolean);
      if (items && items.length) await rpc('hr_bank_move_many', { p_slot: h.slot, p_items: items.map((item) => ({ item, dir: 'deposit' })), p_idem: idem() });
    }
  }
  /** The goal buys past gear: the house and its rooms, a chest, the bag, the dummy. `all` buys whatever the purse covers. */
  async function buyGoals() {
    const reserve = H.buys === 'all' ? 1 : 1.3;
    for (let k = 0; k < 8; k++) {
      const h = hs[0], v = viewOf(h.env), gold = await goldNow(), has = (items) => Object.entries(items || {}).every(([id, n]) => hs.reduce((s, x) => s + (viewOf(x.env).bag[id] || 0), 0) + (v.storage[id] || 0) >= n);
      const can = [];
      const home = h.env.home || { tiers: [], rooms: [], tier: 0 };
      const deed = home.tiers.find((t) => !t.owned);
      if (deed && has(deed.items)) can.push({ offer: deed.offer, gold: deed.gold, r: 0 });
      for (const r of home.rooms) if (r.next && r.opens <= home.tier && r.next.need <= home.tier && has(r.next.items)) can.push({ offer: r.next.offer, gold: r.next.gold, r: 1 });
      if (v.depotNext && v.depotNext.can && has(v.depotNext.items)) can.push({ chest: v.depotNext.chest, gold: v.depotNext.gold, r: 2 });
      if (v.bagNext && (H.buys === 'all' || Object.keys(v.bag).length > 75 || pointed().buys.some((b) => b.kind === 'bag'))) can.push({ offer: v.bagNext.offer, gold: v.bagNext.gold, r: 0 });
      if (v.dummy && v.dummy.hasHome && v.dummy.skill && !v.dummy.busy && v.dummy.price > 0) can.push({ dummy: v.dummy.skill, gold: v.dummy.price, r: 3 });
      const pick = can.filter((c) => c.gold * reserve <= gold && !seen.unlock.has('no:' + (c.offer || c.chest || c.dummy) + ':' + visitNo)).sort((a, b) => a.r - b.r || a.gold - b.gold)[0];
      if (!pick) return;
      const key = pick.offer || pick.chest || pick.dummy;
      const r = pick.offer ? await acct.edge(0, 'unlock_buy', { offer: pick.offer, shown: pick.gold }) : pick.chest ? await rpc('hr_storage_chest_build', { p_slot: 0, p_chest: pick.chest, p_price: pick.gold, p_idem: idem() })
        : await rpc('hr_house_dummy_unlock', { p_slot: 0, p_skill: pick.dummy, p_price: pick.gold, p_idem: idem() });
      if (r.ok) first('bought', key, { gold: pick.gold }); else seen.unlock.add('no:' + key + ':' + visitNo);
      await look();
    }
  }
  async function talents() {
    for (const h of hs) {
      const t = h.env.talents;
      if (!t || !t.live || t.auto || !t.hand || t.level < 2) continue;
      const list = roadsOf(t.hand), road = H.talents === 'last' ? list[list.length - 1].id : FIRST_ROAD[t.hand];
      const r = await rpc('hr_talent_auto_set', { p_slot: h.slot, p_weapon: t.hand, p_road: road, p_idem: idem() });
      if (okd(r) && !seen.unlock.has('road' + h.slot)) { seen.unlock.add('road' + h.slot); first('talents', road, { hero: h.slot }); }
    }
  }
  async function rares() {
    for (const h of hs) if (h.env.pieces && h.env.pieces.pieces && h.env.pieces.pieces.some((p) => p.unopened)) { await rpc('hr_piece_open', { p_slot: h.slot, p_piece: null }); break; }
  }
  async function caches() {
    for (const h of hs) {
      const c = await rpc('hr_cache_quote', { p_slot: h.slot });
      if (!okd(c) || !isObj(c.body.caches)) continue;
      const v = viewOf(h.env);
      let offer = c.body.offer;
      for (const [item, x] of Object.entries(c.body.caches)) {
        for (let n = Math.min(3, v.bag[item] || 0); n > 0; n--) {
          if (!offer) { if ((await goldNow()) < x.fee * 1.5) break; const r = await rpc('hr_cache_open', { p_slot: h.slot, p_item: item, p_fee: x.fee, p_idem: idem() }); if (!okd(r)) break; offer = r.body.cache && r.body.cache.offer; first('cache', item, { offers: offer ? offer.offers.map((o) => o.kind) : null }); }
          if (offer) { const g = offer.offers.findIndex((o) => o.kind === 'trait'); await rpc('hr_cache_pick', { p_slot: h.slot, p_offer: offer.id, p_n: g >= 0 ? g : Math.floor(rng() * offer.offers.length), p_idem: idem() }); offer = null; }
        }
      }
    }
  }
  async function tasks() {
    const c = hs[0].env.tally;
    if (!c) return;
    for (const h of hs.slice(0, 1)) {
      await rpc('hr_tally_collect', { p_slot: h.slot, p_idem: idem() });
      const b = await rpc('hr_tally_view', { p_slot: h.slot });
      if (!okd(b)) continue;
      const lv = viewOf(h.env).level, rows = (b.body.board || []).filter((r) => { const g = HUNTS.find((x) => x.id === r.hunt); return g && g.band[0] <= lv && lv <= g.band[1] + 2; });
      /* a task on a ground left behind is given up, as its card offers */
      for (const t of (h.env.tally && h.env.tally.held) || []) { const g = HUNTS.find((x) => x.id === t.hunt); if (g && !t.done && lv > g.band[1] + 2) await rpc('hr_tally_drop', { p_slot: h.slot, p_task: t.id || t.task, p_idem: idem() }); }
      if (((h.env.tally && h.env.tally.held) || []).length < 3) for (const r of rows.slice(0, 3)) await rpc('hr_tally_accept', { p_slot: h.slot, p_task: r.id || r.task, p_weight: null, p_idem: idem() });
    }
  }
  async function bless() {
    for (const h of hs) { const b = h.env.blessings; if (!b) continue; for (const t of b.tiers || []) if (!t.held && (await goldNow()) > t.price * 20) await rpc('hr_blessing_buy', { p_slot: h.slot, p_tier: t.tier, p_price: t.price, p_idem: idem() }); }
  }
  async function partyUp() {
    const p = hs[0].env.party;
    for (const h of hs.slice(1)) { const seated = p && (p.members || []).some((m) => m && (m.name === h.env.name)); if (!seated) await rpc('hr_hunt_party_invite_own', { p_slot: 0, p_other_slot: h.slot, p_idem: idem() }); }
  }
  /** Work for every hero that can't hunt: the best-paid quote the purse covers, the way a player opens Work and presses the top row. */
  async function work() {
    for (const h of hs) {
      if (viewOf(h.env).hunting || (h.env.trade_jobs && h.env.trade_jobs.job)) continue;
      const r = await rpc('hr_trade_job_quotes', { p_slot: h.slot });
      const rows = okd(r) ? r.body.recipes || r.body.jobs || r.body.rows || [] : [];
      const lv = (t) => ((h.env.trade_jobs.trades[t] || {}).level || 1), gold = await goldNow();
      const ok = rows.filter((x) => x && x.quote && x.quote.ok === true && x.quote.count > 0 && (x.quote.fee || 0) <= gold * 0.3);
      const cats = [...new Set(ok.map((x) => x.trade))];
      if (!cats.length) { if (!seen.unlock.has('nojob')) { seen.unlock.add('nojob'); notes.push({ ...at(), what: 'no job to start', keys: r.body && Object.keys(r.body), sample: JSON.stringify(rows[0] || r.body).slice(0, 400) }); } continue; }
      const trade = cats.sort((a, b) => lv(b) - lv(a) || (a < b ? -1 : 1))[h.slot % cats.length];
      const x = ok.filter((y) => y.trade === trade).sort((a, b) => (b.req || b.level || 0) - (a.req || a.level || 0))[0];
      const g = x.quote.work && Number.isSafeInteger(x.quote.work.gold) ? x.quote.work.gold : x.quote.fee;
      const s = await rpc('hr_trade_job_start', { p_slot: h.slot, p_recipe: x.id, p_count: x.quote.count, p_fee: g, p_idem: idem() });
      if (okd(s) && !seen.unlock.has('job:' + x.id)) { seen.unlock.add('job:' + x.id); first('job', x.id); }
    }
  }
  const poll = () => rpc('hr_social_poll', { p_slot: 0, p_slots: slots() });
  async function go() {
    const vs = hs.map((h) => viewOf(h.env)), stamina = Math.min(...vs.map((v) => v.staminaMin));
    if (stamina < 15) return 'no_stamina';
    if (H.risk) for (const h of hs) if (!h.env.danger || h.env.danger.risk !== H.risk) await rpc('hr_hunt_risk_set', { p_slot: h.slot, p_risk: H.risk, p_idem: idem() });
    const adv = adviceOf(hs[0]), hunt = adv && adv.row ? (adv.fresh || adv.row).hunt : 'mill_cellar';
    advice.push({ min: clock.min, levels: adv ? adv.levels : null, hunt, said: !!(adv && adv.said), fresh: !!(adv && adv.fresh), pays: adv ? adv.pays : null });   // every ground's pay as the server estimates it for these heroes, and the one named
    await poll();
    let r;
    if (hs.length > 1) { await partyUp(); r = await rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: hunt, p_idem: idem() }); }
    else r = await rpc('hr_hunt_enter', { p_slot: 0, p_hunt: hunt, p_bag: packFor(Object.entries(vs[0].bag).map(([id, qty]) => ({ id, qty }))), p_preset: 0, p_hours: null, p_idem: idem() });
    if (!okd(r)) { notes.push({ ...at(), what: 'start refused ' + hunt, error: r.body && (r.body.error || r.body.code), body: JSON.stringify(r.body).slice(0, 300) }); return 'refused'; }
    if (!seen.ground.has(hunt)) { seen.ground.add(hunt); first('ground', hunt); }
    startAt = clock.min;
    return 'ok';
  }
  async function climb() {
    const g = hs[0].env.entry_gates, t = hs[0].env.tower;
    if (!t || !g || !g.tower || !g.tower.ok || t.run) return false;
    const lv = Math.min(...hs.map((h) => viewOf(h.env).level));
    if (seen.climbLevel === lv || Math.min(...hs.map((h) => viewOf(h.env).staminaMin)) < 90) return false;   // a climb again once the party grew
    await poll(); if (hs.length > 1) await partyUp();
    const land = Math.max(0, ...(t.checkpoints || [0]).map(Number));
    const r = await rpc('hr_tower_start', { p_slot: 0, p_landing: land, p_idem: idem() });
    seen.climbLevel = lv;
    if (!okd(r)) return false;
    startAt = clock.min;
    for (let i = 0; i < 8; i++) { await pass(4); await look(); if (!hunting()) break; }
    if (hunting()) await goHome();
    await look();
    for (const h of hs) for (const k of ((h.env.tower || {}).chest || {}).keys || []) { const n = Object.values(k.held || {}).reduce((s, x) => s + x, 0); if (n > 0 && k.ready) { const o = await rpc('hr_chest_open', { p_slot: h.slot, p_chest: 'great_hearth', p_key: k.key, p_count: 1, p_stokes: null, p_idem: idem() }); if (okd(o)) first('chest', k.key); } }
    return true;
  }
  async function callBoss() {
    const c = hs[0].env.entry_gates && hs[0].env.entry_gates.calls || {};
    for (const [id, x] of Object.entries(c)) {
      if (!x.ok || seen.unlock.has('call:' + id + ':' + Math.floor(clock.min / DAY))) continue;
      const v = await rpc('hr_boss_call_view', { p_slot: 0, p_call: id }), b = v.body && (v.body.boss_call || v.body);
      const price = b && Number(b.price ?? b.fee);
      if (!Number.isSafeInteger(price) || price * 3 > await goldNow()) continue;
      seen.unlock.add('call:' + id + ':' + Math.floor(clock.min / DAY));
      await poll(); await partyUp();
      const r = await rpc('hr_boss_call', { p_slot: 0, p_call: id, p_fights: 1, p_price: price, p_idem: idem() });
      if (!okd(r)) continue;
      for (let i = 0; i < 6; i++) { await pass(3); await look(); if (!hunting()) break; }
      if (hunting()) await goHome();
      const e = (await q(`select end_reason from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is not null order by entered_at desc limit 1`, [uid]))[0];
      first('boss_call', id, { end: e && e.end_reason });
      return true;
    }
    return false;
  }
  /** Minutes at the screen. */
  const pass = async (n) => { await clock.pass(n); if (online) screenMin += n; };

  /** One round of town, as this player does it. */
  async function town() {
    await stopJobs(); await look();
    const before = { ...pointed(), ...at() };
    await rares();
    if (H.caches) { await caches(); await look(); }
    if (H.gear) { for (const h of hs) await wear(h); await look(); }
    if (H.sells) { for (const h of hs) await sell(h); await look(); }
    if (H.talents) await talents();
    if (H.tasks) await tasks();
    if (H.gear && H.talents) await perksAndChoices();
    if (H.sells) { await look(); await deposit(); await look(); }
    if (H.buys !== 'none') { await buyGear(); await look(); await buyGoals(); }
    if (H.sinks) await spendTurn({ envs: Object.assign([null, null, null, null], Object.fromEntries(hs.map((h) => [h.slot, h.env]))), acct },
      { look: async (a, s) => { const r = await rpc('hr_load', { p_slot: s }); if (r.ok) a.envs[s] = r.body; }, purse: goldNow, o: { blocks: H.blocks ? 2 : 0, reserve: H.buys === 'all' ? 1 : 2 }, keep: keepOf(map) });
    if (H.bless) await bless();
    if (H.blocks) { await look(); const t = hs[0].env.time_blocks && hs[0].env.time_blocks.hunt; if (t && t.available && Math.min(...hs.map((h) => viewOf(h.env).staminaMin)) < 180 && t.price * 1.2 < await goldNow()) { const r = await rpc('hr_time_buy', { p_kind: 'hunt', p_slot: 0, p_price: t.price, p_idem: idem() }); if (okd(r)) first('hours_bought', t.price); } }
    await look();
    const after = { ...pointed(), ...at() };
    looks.push({ kind: 'town', before, after });
    return after;
  }
  /** The recruits, the moment the game offers them. */
  async function recruit() {
    const r0 = hs[0].env.recruits;
    if (H.solo || hs.length > 1 || !r0 || !r0.ready) return false;
    const r = await rpc('hr_recruit_company', { p_names: r0.slots.map(() => null), p_idem: idem(), p_sets: H.recruits || null });
    if (!okd(r)) return false;
    await look('all'); await partyUp(); await look(); first('recruits', hs.length); return true;
  }

  async function visit(minutes) {
    visitNo++; online = true;
    const end = clock.min + minutes, from = screenMin, ev0 = events.length;
    await look();
    const arrive = { ...at(), ...pointed() };
    let idle = 0, out = null;
    while (clock.min < end) {
      const t0 = clock.min;
      const away = hunting() && clock.min - (startAt ?? clock.min) < H.home && !(!H.solo && hs[0].env.recruits && hs[0].env.recruits.ready) && clock.min !== arrive.min;
      if (!away) {
        if (hunting()) await goHome();
        await recruit();
        await town();
        if (H.tower && await climb()) await town();
        if (H.calls && hs.length > 1 && await callBoss()) await town();
        out = await go();
        if (out !== 'ok' && H.jobs) await work();
        if (out !== 'ok') idle++;
      }
      await look();
      const p = pointed();
      looks.push({ kind: 'screen', ...at(), ...p, out });
      /* this player stays its minutes: a stopped party with nothing startable is time at the screen with nothing on it */
      const n = Math.min(H.every, Math.max(1, end - clock.min));
      if (out !== 'ok' && out !== null && end - clock.min > 15) { visits.at(-1); /* nothing left to run: a player would not sit on */ break; }
      if (clock.min === t0 || clock.min < end) await pass(n);
      await look();
    }
    if (!hunting()) { out = await go(); if (out !== 'ok' && H.jobs) await work(); await look(); }
    visits.push({ no: visitNo, min: arrive.min, stayed: +(screenMin - from).toFixed(1), planned: minutes, arrive, leave: { ...at(), ...pointed() }, events: events.length - ev0, out });
    online = false;
  }

  // ── the life ──
  const way = H.way || ['tank', 'club', 'ranger', 'dual_axes', 'mage', 'healer'][(seed + who.length) % 3];
  const letters = 'abcdefghijklmnopqrstuvwxyz', nm = who.charAt(0).toUpperCase() + who.slice(1, 7) + letters[seed % 26] + 'o';
  const made = await rpc('hr_create_hero', { p_slot: 0, p_name: nm, p_colors: { head: 0, body: 0, legs: 0, feet: 0 }, p_set: way, p_idem: idem() });
  if (!okd(made)) throw new Error(who + ': not created ' + JSON.stringify(made.body).slice(0, 200));
  const snap = (done) => ({ who, seed, says: H.says, way, days, done, at: at(), wallS: Math.round(performance.now() / 1000), events, looks, hunts, visits, notes, advice, refusals: [...refusals.entries()].sort((a, b) => b[1] - a[1]) });
  await look('all'); events.length = 0;
  for (let d = 0; d < days; d++) {
    const list = H.visits(d);
    for (const [hour, stay] of list) {
      const atMin = d * DAY + (hour - 8) * 60;   // minute 0 is 8 AM of day 1
      if (atMin > clock.min) await waitTo(atMin);
      await visit(d === 0 && hour === list[0][0] ? Math.max(stay, H.firstStay || 0, who === 'tenminutes' ? 10 : 60) : stay);
      await clock.save(snap(false));
    }
  }
  if (clock.min < days * DAY) { await waitTo(days * DAY); await look(); }
  return snap(true);
}

async function main() {
  const who = String(opt('--who', 'reader')).split(','), seed = Number(opt('--seed', 1)), days = Number(opt('--days', 21)), out = opt('--out', '/tmp/journey');
  mkdirSync(out, { recursive: true });
  for (const w of who) if (!HABITS[w]) throw new Error('no habit ' + w);
  if (who.length !== 1) throw new Error('one player a process (its own world and clock)');
  const world = await openWorld({ dayTurns: true, tickMs: 0 }), map = coverageMap();
  const file = join(out, who[0] + '-' + seed + '.json');
  const jobs = ['hr-time-auto', 'hr-hall-works'];
  const clock = { min: 0,
    async pass(n) { for (let left = n; left > 0;) { const step = Math.min(left, 60); await world.wait(step); left -= step; clock.min += step; for (const j of jobs) await world.cron(j).catch(() => {}); } },
    async save(s) { writeFileSync(file, JSON.stringify(s)); console.log(`[${who[0]} ${seed}] day ${(clock.min / DAY).toFixed(2)} wall ${Math.round(performance.now() / 1000)}s levels ${s.visits.at(-1).leave.levels} gold ${s.visits.at(-1).leave.gold} out ${s.visits.at(-1).out}`); } };
  const r = await playOne({ world, who: who[0], seed, days, map, clock, waitTo: async (m) => clock.pass(m - clock.min) });
  writeFileSync(file, JSON.stringify(r));
  console.log('done', who[0], seed, r.events.length, 'events');
  await world.close();
}
main().then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(2); });
