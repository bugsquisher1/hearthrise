#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/qa/chaos/run.mjs — THE CHAOS TEST: MANY FRESH ACCOUNTS MAKING RANDOM DECISIONS ON A PRIVATE WORLD, TO SEE WHAT BREAKS
// (the owner, 2026-12-12; the rules: /mnt/project-files/chaos-test/rules.md, mirrored in this header).
//
//   node tools/qa/chaos/run.mjs [--accounts 40] [--days 3] [--step 30] [--seed 1] [--browsers 0] [--wall-min 0] [--out DIR] [--shard i/n]
//        [--fuzz 0.08] [--hostile 0.25] [--pool 6] [--quiet] [--mix grinder:2,crafter:2] [--no-sinks] [--persona spender]
//   node tools/qa/chaos/run.mjs --merge DIR...      read every run-*.json under the DIRs and print one merged report
//
// On tools/qa/local-world.mjs (the replayed chain in PGlite, the real hr-accrue engine, the real play.html): no production, no secrets,
// nothing leaves the machine. Time passes through world.wait with day turns (openWorld({ dayTurns: true })), so a day's caps and pay roll
// over as on a server. Each account draws a PERSONA (grinder, casual, trader, crafter, social, quitter, abuser; weights in PERSONAS) and
// plays from its first screen: one hero to the recruit Level in the Mill Cellar, the recruit press, then ALWAYS a four (Tyler 2026-12-12:
// no lone heroes after the recruits). On top of its persona each step may make a CHAOS MOVE: a random RPC from the catalogue the
// database grants a player (fuzz.mjs), a double press (the same call twice at once, and with the same key), a replayed key, a hostile
// argument, an engine body the client would never build.
// THE LATE GOLD SINKS (spend.mjs): every persona but the quitter and the abuser plays them on a share of its turns (PERSONAS[*].sinks), as an
// engaged player would; --no-sinks turns that off (the before reading of a gold measure), --mix fixes the first accounts' personas.
// Every answer is classified (fuzz.mjs classify): an exception is a FINDING, deduped by its signature; a GM call that succeeds is a P0.
// Each game day the invariants (invariants.mjs) are read and the economy snapshot taken (gold, items, Market, ledger, DB size).
// --browsers N: N accounts also play through the real page (browser.mjs): random clicks, double clicks, reloads, Escape; page errors
// and console errors are findings.
// Output: DIR/run-<shard>.json (machine) and DIR/report-<shard>.md (plain), and the summary between ===== CHAOS JSON ===== markers on
// stdout (a CI job's log is how a cloud thread reads it). Exit 0 always unless the harness itself failed (2).
// ════════════════════════════════════════════════════════════════════════
import { mkdirSync, writeFileSync, readFileSync, readdirSync, appendFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { openWorld } from '../local-world.mjs';
import { openChaosAccount } from './client.mjs';
import { catalogue, callFor, classify, signatureOf, rngOf } from './fuzz.mjs';
import { checkAll, economy, progressOf, deathsSince } from './invariants.mjs';
import { viewOf, packOf } from '../coverage/view.mjs';
import { coverageMap } from '../coverage/map.mjs';
import { nextAction, newMemory } from '../coverage/brain.mjs';
import { recommendedHunt } from '../../../src/shell/hunt-list.js';
import { STARTER_SETS } from '../../../src/data/start-kit.js';
import { RISKS } from '../../../src/data/danger.js';
import { spendTurn, sinkState, keepOf } from './spend.mjs';
import { isMain } from '../../../tests/_is-main.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i < 0 ? d : argv[i + 1]; };
const has = (n) => argv.includes(n);

/* `sinks`: how often a turn plays the late gold sinks (spend.mjs: glow, Temper, imbuements, the works, the coach card, the loot plan and
   Dispatch, the stoke rule) and the reserve x price its purse keeps after a buy; none for a persona that never would (2026-12-14: the
   drawn personas spent nothing late, so a long world's gold pile overstated an engaged player's). --no-sinks turns them off. */
export const PERSONAS = {
  grinder: { w: 25, everyMin: 60, fuzz: 0.04, sinks: { chance: 0.6, reserve: 2 } },
  casual: { w: 25, everyMin: 1440, fuzz: 0.04, sinks: { chance: 0.3, reserve: 3 } },
  trader: { w: 10, everyMin: 120, fuzz: 0.05, sinks: { chance: 0.4, reserve: 3 } },
  crafter: { w: 10, everyMin: 120, fuzz: 0.05, sinks: { chance: 0.5, reserve: 2 } },
  social: { w: 15, everyMin: 90, fuzz: 0.05, sinks: { chance: 0.5, reserve: 2.5 } },
  quitter: { w: 10, everyMin: 1440, fuzz: 0.04, sinks: null },
  abuser: { w: 5, everyMin: 30, fuzz: 0.6, sinks: null },
  /* never drawn (weight 0): --persona spender plays every account as an engaged four that uses every gold sink, every turn */
  spender: { w: 0, everyMin: 60, fuzz: 0, sinks: { chance: 1, reserve: null } },
};
/** Does `a` play the sinks at all (its persona has a propensity and --no-sinks is off; the spender always does)? */
export const playsSinks = (a, o) => !!PERSONAS[a.persona].sinks && (a.persona === 'spender' || !o.noSinks);
/** `--mix grinder:2,crafter:2`: the personas the first accounts take, in order (the rest are drawn). */
export function mixOf(text) {
  const out = [];
  for (const part of String(text || '').split(',').filter(Boolean)) {
    const [k, n] = part.split(':');
    if (!PERSONAS[k]) throw new Error('chaos: --mix names no persona ' + k);
    for (let i = 0; i < (Number(n) || 1); i++) out.push(k);
  }
  return out;
}
const SLOTS = [0, 1, 2, 3];
/* never fuzzed with plausible arguments: they end the account (abusers still call them with hostile ones) */
const FUZZ_SKIP = /^hr_(account_delete|account_purge|char_wipe|hero_delete|delete_)/;

function personaOf(rng) {
  const total = Object.values(PERSONAS).reduce((s, p) => s + p.w, 0);
  let x = rng() * total;
  for (const [k, p] of Object.entries(PERSONAS)) { x -= p.w; if (x < 0) return k; }
  return 'casual';
}

// ── THE JOURNAL ──────────────────────────────────────────────────────────
function newJournal() {
  return { calls: 0, byKind: {}, findings: new Map(), hostileOk: new Map(), stuck: [], refusals: new Map(), invariants: new Map(), days: [], progressDrops: [], browser: { pages: 0, actions: 0, errors: new Map(), deadEnds: 0 }, notes: [] };
}
function noteFinding(j, sig, f) {
  const had = j.findings.get(sig);
  if (had) { had.count++; if (had.examples.length < 3) had.examples.push(f.example); return; }
  j.findings.set(sig, { sig, kind: f.kind, name: f.name, reason: f.reason, count: 1, first: f.at, examples: [f.example] });
}

// ── THE RUN ──────────────────────────────────────────────────────────────
export async function run(o) {
  const t0 = performance.now();
  const seed = Number(o.seed) || 1;
  const rng = rngOf(seed);
  const j = newJournal();
  let clock = 0;   // game minutes since the start
  const log = o.quiet ? () => {} : (...a) => console.log('[chaos ' + ((performance.now() - t0) / 60000).toFixed(1) + 'm]', ...a);
  /* the engine's own errors (an exception inside hr-accrue, a local-world 500) are findings too */
  const realErr = console.error;
  console.error = (...a) => {
    const s = a.map((x) => (x && x.stack) || String(x)).join(' ');
    noteFinding(j, signatureOf('server-log', s.split('\n')[0]), { kind: 'server-log', name: 'server-log', reason: s.split('\n')[0].slice(0, 300), at: clockLabel(), example: { text: s.slice(0, 1500) } });
    if (!o.quiet) realErr(...a);
  };

  const pg = !!o.pg;
  const world = pg ? await openWorld({ boot: (await import('./pg-world.mjs')).bootPgWorld, port: o.port ? Number(o.port) : undefined })
    : await openWorld({ dayTurns: true, port: o.port ? Number(o.port) : undefined });
  const origin = new URL(world.url).origin;
  /* THE MARKET IN THIS PRIVATE WORLD ONLY (the chain ships it off until the Security GO; 2027-02-14-market-on.sql's one update):
     the traders trade, so its RPCs and the prices are tested before launch. --no-market keeps it shut */
  if (!o.noMarket) await world.db.query('update public.hr_market_config set enabled = true where only_row');
  const map = coverageMap();
  const cat = (await catalogue(world.db)).filter((f) => !/^hr_(tick|world|cron|engine|settle|hunt_tick|party_tick)/.test(f.name));
  log('world', origin, '- RPCs a player may call:', cat.length);
  const hunts = map.grounds.map((g) => g.hunt);
  const items = map.items.map((i) => i.id);
  const offers = map.sinks.filter((s) => /\./.test(s.id)).map((s) => s.id);
  const keep = keepOf(map);
  const recipes = map.jobs.map((x) => x.id);
  const risks = Object.keys(RISKS);
  const sets = Object.keys(STARTER_SETS);
  function clockLabel() { return 'day ' + (1 + Math.floor(clock / 1440)) + ' ' + String(Math.floor((clock % 1440) / 60)).padStart(2, '0') + ':' + String(clock % 60).padStart(2, '0'); }

  // ── accounts ──
  const actors = [];
  const nameOf = () => { const a = 'BCDFGHJKLMNPRSTVW', v = 'aeiou'; let s = ''; for (let i = 0; i < 3; i++) s += (i ? a.toLowerCase() : a)[Math.floor(rng() * a.length)] + v[Math.floor(rng() * 5)]; return s + Math.floor(rng() * 90 + 10).toString(36).replace(/\d/g, (d) => 'xyzqwkjhgf'[d]); };
  const answer = (actor) => (e) => {
    j.calls++;
    const c = classify({ name: e.name, status: e.status, body: e.body, hostile: !!e.hostile });
    j.byKind[c.kind] = (j.byKind[c.kind] || 0) + 1;
    /* a hostile argument the server ACCEPTED: not an error, but a validation to read (a 5,000-character text, a negative count) */
    if (c.kind === 'ok' && e.hostile && e.kind === 'rpc') {
      const h = j.hostileOk.get(e.name) || { name: e.name, count: 0, examples: [] };
      h.count++; if (h.examples.length < 3) h.examples.push(trim(e.args, 400));
      j.hostileOk.set(e.name, h);
    }
    if (c.kind === 'denied' && !e.hostile && !e.fuzz) { const k = e.name + ' :: DENIED ' + c.reason; j.refusals.set(k, (j.refusals.get(k) || 0) + 1); }
    if (c.kind === 'refused' && !e.hostile && !e.fuzz) {
      const k = e.name + ' :: ' + c.reason;
      j.refusals.set(k, (j.refusals.get(k) || 0) + 1);
    }
    /* a call that holds the server for seconds is a finding too (one backend: everyone waits behind it) */
    if (e.ms > 5000) noteFinding(j, signatureOf(e.name, 'slow call'), { kind: 'slow', name: e.name, reason: 'answered in ' + e.ms + ' ms', at: clockLabel(),
      example: { at: clockLabel(), ms: e.ms, persona: actor.persona, hostile: !!e.hostile, fuzz: !!e.fuzz, args: trim(e.args, 600), status: e.status } });
    if (o.verbose && e.ms > 5000) log('slow call', e.name, e.ms + ' ms', JSON.stringify(trim(e.args, 300)));
    if (c.kind === 'error' || c.kind === 'gm-leak' || (e.status >= 500)) {
      noteFinding(j, signatureOf(e.name, c.reason), { kind: c.kind, name: e.name, reason: c.reason, at: clockLabel(),
        example: { at: clockLabel(), account: actor.acct ? actor.acct.name : '?', persona: actor.persona, via: e.kind, hostile: !!e.hostile, fuzz: !!e.fuzz, double: !!e.double,
          args: trim(e.args), status: e.status, body: trim(e.body) } });
    }
  };
  const mix = mixOf(o.mix);
  async function addActor(i) {
    const persona = o.persona || mix[i] || personaOf(rng);
    const a = { i, persona, mem: Object.fromEntries(SLOTS.map((s) => [s, newMemory(null, 'party')])), nextAt: Math.floor(rng() * Math.min(PERSONAS[persona].everyMin, 720)),
      quitDay: persona === 'quitter' ? 1 + Math.floor(rng() * 3) : Infinity, idems: [], views: {}, envs: {}, gone: false, spent: {} };
    a.acct = await openChaosAccount(origin, 'ch' + (o.shardTag || '') + i + '_' + seed, answer(a));
    actors.push(a);
  }
  const count = Number(o.accounts) || mix.length || 40;
  for (let i = 0; i < count; i++) await addActor(i);
  log(count, 'accounts:', Object.entries(actors.reduce((m, a) => ((m[a.persona] = (m[a.persona] || 0) + 1), m), {})).map(([k, v]) => k + ' ' + v).join(', '));

  // ── helpers each actor uses ──
  const idem = (a) => { const k = randomUUID(); a.idems.push(k); if (a.idems.length > 20) a.idems.shift(); return k; };
  async function look(a, s) {
    const r = await a.acct.rpc('hr_load', { p_slot: s });
    if (r.ok && r.body && r.body.state) { a.envs[s] = r.body; a.views[s] = viewOf(r.body, clock); return a.views[s]; }
    delete a.envs[s]; delete a.views[s];
    return null;
  }
  async function lookAll(a) { for (const s of SLOTS) await look(a, s); return SLOTS.filter((s) => a.views[s]); }
  const ctxOf = (a, s) => {
    const other = actors[Math.floor(rng() * actors.length)];
    const v = a.views[s];
    const env = a.envs[s] || {};
    return { slot: s, slots: SLOTS.filter((x) => a.views[x]), otherUser: other && other.acct ? other.acct.uid : null, uid: a.acct.uid,
      items: v ? Object.keys(v.bag).concat(Object.keys(v.storage)).concat(items.slice(0, 0)) .concat([items[Math.floor(rng() * items.length)]]) : items,
      hunts, recipes, offers, risks, idems: a.idems, names: [nameOf()],
      inviteIds: Array.isArray(env.party_invites) ? env.party_invites.map((x) => x.id) : [],
      sessionIds: v && v.hunting ? [v.hunting.session] : [] };
  };

  /** One random RPC from the catalogue (a chaos move). */
  async function fuzzOne(a, hostileRate) {
    const pool = hostileRate >= 0.5 ? cat : cat.filter((f) => !FUZZ_SKIP.test(f.name));
    const fn = pool[Math.floor(rng() * pool.length)];
    const s = SLOTS.filter((x) => a.views[x])[Math.floor(rng() * 4)] ?? 0;
    const { args, hostile } = callFor(fn, ctxOf(a, s), rng, hostileRate);
    return a.acct.rpc(fn.name, args, { fuzz: true, hostile });
  }

  /** THE SWEEP (--sweep N): every RPC in the catalogue, N calls each from a few accounts in whatever state they are in now, half of the
      arguments hostile, every other call sent twice at once. Cheap (no game time passes) and systematic where the turns are random. */
  async function sweep(n) {
    const who = actors.filter((a) => !a.gone).slice(0, 6);
    for (const a of who) await lookAll(a);
    let calls = 0;
    for (const fn of cat) {
      if (FUZZ_SKIP.test(fn.name)) continue;
      for (let k = 0; k < n; k++) {
        const a = who[k % who.length];
        const s = SLOTS.filter((x) => a.views[x])[k % 4] ?? 0;
        const { args, hostile } = callFor(fn, ctxOf(a, s), rng, k % 2 ? 0.6 : 0.1);
        if (k % 3 === 2) await Promise.all([a.acct.rpc(fn.name, args, { fuzz: true, hostile, double: true }), a.acct.rpc(fn.name, args, { fuzz: true, hostile, double: true })]);
        else await a.acct.rpc(fn.name, args, { fuzz: true, hostile });
        calls++;
      }
    }
    log('sweep at', clockLabel(), calls, 'calls over', cat.length, 'RPCs;', j.findings.size, 'findings so far');
  }

  /** A double press: the same call twice at once (one key), then twice at once with two keys. */
  async function doublePress(a, s) {
    const v = a.views[s];
    if (!v) return;
    const choices = [];
    const loot = Object.entries(v.bag).filter(([id]) => !/arrow|bolt|potion|ration|bread/.test(id));
    if (loot.length && !v.hunting) { const [id, q] = loot[Math.floor(rng() * loot.length)]; choices.push((k) => a.acct.edge(s, 'vendor_sell_many', { lines: [{ item: id, qty: Math.max(1, Math.floor(q)) }] }, { idem: k, extra: { double: true } })); }
    if (loot.length && !v.hunting) { const [id, q] = loot[Math.floor(rng() * loot.length)]; choices.push((k) => a.acct.rpc('hr_bank_move', { p_slot: s, p_item: id, p_qty: Math.max(1, Math.floor(q)), p_dir: 'deposit', p_idem: k }, { double: true })); }
    if (Object.keys(v.storage).length) { const id = Object.keys(v.storage)[0]; choices.push((k) => a.acct.rpc('hr_bank_move', { p_slot: s, p_item: id, p_qty: v.storage[id], p_dir: 'withdraw', p_idem: k }, { double: true })); }
    choices.push((k) => a.acct.rpc('hr_recruit_company', { p_names: [null, null, null], p_idem: k, p_sets: null }, { double: true }));
    if (v.hunting) choices.push((k) => a.acct.rpc('hr_hunt_party_leave', { p_slot: s, p_idem: k }, { double: true }));
    else choices.push((k) => a.acct.rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: pickGround(a) || 'meadowbrook_thicket', p_idem: k }, { double: true }));
    if (quoteOf(a.envs[s], 'hunt')) choices.push((k) => a.acct.rpc('hr_time_buy', { p_kind: 'hunt', p_slot: s, p_price: quoteOf(a.envs[s], 'hunt'), p_idem: k }, { double: true }));
    const go = choices[Math.floor(rng() * choices.length)];
    const k = randomUUID();
    const before = await economyOf(a);
    await Promise.all([go(k), go(k)]);
    await Promise.all([go(randomUUID()), go(randomUUID())]);
    const after = await economyOf(a);
    /* gold may move (a sale pays, a buy costs) but never by more than two presses' worth: record big jumps for review */
    if (after.gold - before.gold > 0 && go === choices[0] && after.gold - before.gold > 4 * 10000) j.notes.push({ at: clockLabel(), account: a.acct.name, what: 'double sell moved gold by ' + (after.gold - before.gold) });
  }
  async function economyOf(a) { const r = await world.db.query('select gold from public.account_wallet where user_id = $1', [a.acct.uid]); return { gold: Number((r.rows[0] || {}).gold || 0) }; }

  function pickGround(a, offBand = false) {
    const lv = SLOTS.map((s) => (a.views[s] ? a.views[s].level : 1));
    if (offBand) return hunts[Math.floor(rng() * hunts.length)];
    const rec = recommendedHunt(lv, 4);
    if (rec && rec.hunt && rec.hunt !== 'mill_cellar' && rng() < 0.7) return rec.hunt;
    const min = Math.min(...lv);
    const fit = map.grounds.filter((g) => g.band[0] <= min + 2 && g.band[1] >= min && g.id !== 'mill_cellar');
    return (fit.length ? fit[Math.floor(rng() * fit.length)] : map.grounds[1]).hunt;
  }

  /** The four, together: every hero in the lead's party (slot 0), then a ground, a Risk each, and Start. */
  async function partyGo(a) {
    const vs = SLOTS.map((s) => a.views[s]);
    if (vs.some((v) => !v) || vs.some((v) => v.hunting)) return;
    if (Math.min(...vs.map((v) => v.staminaMin)) < 20) return;
    for (const s of [1, 2, 3]) {
      const p = a.envs[0] && a.envs[0].party;
      const seated = p && Array.isArray(p.members) && p.members.some((m) => m && m.slot === s && (!m.user_id || m.user_id === a.acct.uid));
      if (!seated) await a.acct.rpc('hr_hunt_party_invite_own', { p_slot: 0, p_other_slot: s, p_idem: idem(a) });
    }
    if (a.persona === 'spender') { if (!a.riskSet) { for (const s of SLOTS) await a.acct.rpc('hr_hunt_risk_set', { p_slot: s, p_risk: o.risk || 'steady', p_idem: idem(a) }); a.riskSet = true; } }
    else for (const s of SLOTS) if (rng() < 0.5) await a.acct.rpc('hr_hunt_risk_set', { p_slot: s, p_risk: risks[Math.floor(rng() * risks.length)], p_idem: idem(a) });
    /* a party's hunting block is the lead's one press for every seat (1090) */
    if (a.persona === 'grinder' && rng() < 0.3 && quoteOf(a.envs[0], 'hunt')) await a.acct.rpc('hr_time_buy', { p_kind: 'hunt', p_slot: 0, p_price: quoteOf(a.envs[0], 'hunt'), p_idem: idem(a) });
    for (const s of SLOTS) await a.acct.rpc('hr_social_poll', { p_slot: s, p_slots: SLOTS });
    const hunt = a.persona === 'spender' ? spenderGround(a) : pickGround(a, a.persona === 'casual' && rng() < 0.15);
    let r = await a.acct.rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: hunt, p_idem: idem(a) });
    if (!r.ok && r.body && r.body.error === 'not_ready') {
      /* the honest second try a player makes: the ground the game recommends */
      const again = pickGround(a);
      if (again !== hunt) r = await a.acct.rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: again, p_idem: idem(a) });
    }
    if (r.ok) a.huntedDay = Math.floor(clock / 1440);
    else a.lastNo = { at: clockLabel(), hunt, error: r.body && r.body.error, seats: r.body && r.body.seats ? trim(r.body.seats, 300) : undefined };
  }
  /** The spender goes where the game recommends for its four (the Hunts list's own pick), never a random ground. */
  function spenderGround(a) {
    const rec = recommendedHunt(SLOTS.map((s) => (a.views[s] ? a.views[s].level : 1)), 4);
    return rec && rec.hunt && rec.hunt !== 'mill_cellar' ? rec.hunt : pickGround(a);
  }
  const purse = async (a) => (await economyOf(a)).gold;
  /* the price the Services window shows (src/session/item-sections.js huntBlockOf: the `time_blocks` section) */
  const quoteOf = (env, kind) => { const q = env && env.time_blocks && env.time_blocks[kind]; return q && q.available && Number.isSafeInteger(q.price) ? q.price : 0; };

  /** A hero in town takes the brain's sensible steps (wear, sell, buy, plant, harvest, ...), up to `n`. */
  async function townSteps(a, s, n) {
    for (let k = 0; k < n; k++) {
      const v = a.views[s];
      if (!v || v.hunting) return;
      const mem = a.mem[s];
      mem.hour = clock / 60;
      const act = nextAction({ v, map, mem, env: a.envs[s] });
      if (!act || act.type === 'hunt' || act.type === 'work' || act.type === 'job') return;
      let ans = null;
      switch (act.type) {
        case 'equip': ans = await a.acct.edge(s, 'equip', { equip: act.map }); break;
        case 'sell': ans = await a.acct.edge(s, 'vendor_sell_many', { lines: act.lines }); break;
        case 'buy': { const o = shopPrice(a.envs[s], act.offer); ans = await a.acct.edge(s, 'shop_buy', { offer: act.offer, qty: act.qty, shown: (o ?? Math.round(Number(act.price) || 0)) * act.qty }); break; }
        case 'unlock': ans = await a.acct.edge(s, 'unlock_buy', { offer: act.offer, shown: shopPrice(a.envs[s], act.offer) ?? Math.round(Number(act.price) || 0) }); break;
        case 'plant': ans = await a.acct.rpc('hr_farm_plant', { p_slot: s, p_plot_idx: act.plot, p_crop: act.crop, p_idem: idem(a) }); break;
        case 'harvest': ans = await a.acct.rpc('hr_farm_harvest', { p_slot: s, p_plot_idx: act.plot, p_idem: idem(a) }); break;
        case 'burn': ans = await a.acct.rpc('hr_hearth_burn', { p_slot: s, p_item: act.item, p_idem: idem(a) }); break;
        case 'chest': ans = await a.acct.rpc('hr_storage_chest_build', { p_slot: s, p_chest: act.chest, p_price: act.price, p_idem: idem(a) }); break;
        case 'dummy': ans = await a.acct.rpc('hr_house_dummy_unlock', { p_slot: s, p_skill: act.skill, p_price: act.price, p_idem: idem(a) }); break;
        case 'land': ans = await a.acct.rpc('hr_farm_upgrade_plot', { p_slot: s, p_idem: idem(a), p_expect_level: act.level }); break;
        default: return;
      }
      if (act.key) { if (ans && ans.ok) mem.bought.add(act.offer || act.key); else mem.cooldown.set(act.key, mem.hour + 3); }
      await look(a, s);
    }
  }
  const shopPrice = (env, offer) => { const offers = env && env.shop && Array.isArray(env.shop.offers) ? env.shop.offers : []; const x = offers.find((q) => q && q.offer === offer); return x && Number.isSafeInteger(x.price) ? x.price : null; };

  /** The Market, as a trader uses it: browse, list a stack, buy a listing, cancel one. */
  async function trade(a, s) {
    const v = a.views[s];
    if (!v) return;
    const pick = rng();
    if (pick < 0.3) await a.acct.edge(s, 'market_browse', { market: {} });
    else if (pick < 0.6) {
      const stacks = Object.entries(v.bag).concat(Object.entries(v.storage).map(([id, q]) => [id, q, 'storage']));
      if (!stacks.length) return;
      const [id, q, src] = stacks[Math.floor(rng() * stacks.length)];
      await a.acct.edge(s, 'market_list', { market: { source: src || 'bag', item: id, qty: Math.max(1, Math.floor(q * rng())), ask_each: 1 + Math.floor(rng() * 400) } });
    } else if (pick < 0.85) {
      /* browse answers item summaries; an item's ask book (market_item) holds the listings (2026-12-12: the bot read listings off
         browse, so the GitHub run bought nothing and its "0 sales" said nothing about the Market) */
      const b = await a.acct.edge(s, 'market_browse', { market: {} });
      const items = (b.body && Array.isArray(b.body.items) ? b.body.items : []).filter((x) => x && x.item_id);
      const it = items.length ? items[Math.floor(rng() * items.length)] : null;
      if (!it) return;
      const book = await a.acct.edge(s, 'market_item', { market: { item: it.item_id } });
      const asks = (book.body && Array.isArray(book.body.asks) ? book.body.asks : [])
        .flatMap((g) => (g.listings || []).filter((l) => !l.mine).map((l) => ({ id: l.id, each: g.each })));
      const l = asks.length ? asks[Math.floor(rng() * Math.min(asks.length, 3))] : null;
      if (l) await a.acct.edge(s, 'market_buy', { market: { listing: l.id, qty: 1, max_each: Math.max(1, Number(l.each) || 1), deliver: rng() < 0.5 ? 'bag' : 'storage' } });
    } else {
      const m = await a.acct.edge(s, 'market_mine', {});
      const rows = m.body && (m.body.listings || (m.body.market && m.body.market.listings)) || [];
      const l = Array.isArray(rows) && rows[0];
      if (l && (l.listing || l.id)) await a.acct.edge(s, 'market_cancel', { market: { listing: l.listing || l.id } });
    }
  }

  /** The company's jobs and the farm, as a crafter uses them (the Work window's quotes, then Start). */
  async function craft(a, s) {
    const q = await a.acct.rpc('hr_trade_job_quotes', { p_slot: s });
    const rows = q.ok && q.body && (q.body.jobs || q.body.rows || q.body.quotes) || [];
    const ok = Array.isArray(rows) ? rows.filter((r) => r && (r.ok === true || r.can === true || r.startable === true)) : [];
    const r = (ok.length ? ok : Array.isArray(rows) ? rows : [])[Math.floor(rng() * Math.max(1, ok.length || rows.length))];
    if (r && (r.id || r.recipe)) await a.acct.rpc('hr_trade_job_start', { p_slot: s, p_recipe: r.id || r.recipe, p_count: 1 + Math.floor(rng() * 3), p_fee: Number(r.fee || (r.quote && r.quote.fee)) || 0, p_idem: idem(a) });
    else await a.acct.rpc('hr_trade_job_end', { p_slot: s, p_early: rng() < 0.3, p_idem: idem(a) });
  }

  /* a hero's name, as the roster and the town show it (a read of the world's own row: the bot's lookup, not a game call) */
  const heroName = async (b, slot) => ((await world.db.query('select name from public.character_names where user_id = $1 and slot = $2', [b.acct.uid, slot])).rows[0] || {}).name || null;
  /** Friends: another account's hero swaps into this four (the guest's own seat leaves its party first), or a leader swap, or a kick. */
  async function social(a) {
    const others = actors.filter((b) => b !== a && !b.gone && b.views[3]);
    if (!others.length || !a.views[0]) return;
    const b = others[Math.floor(rng() * others.length)];
    const pick = rng();
    if (pick < 0.25) await a.acct.rpc('hr_friend_request', { p_target: (await heroName(b, 0)) || 'x' });
    else if (pick < 0.55) {
      const guest = await heroName(b, 3);
      if (!guest) return;
      await a.acct.rpc('hr_hunt_party_leave', { p_slot: 3, p_idem: idem(a) });
      await b.acct.rpc('hr_hunt_party_leave', { p_slot: 3, p_idem: idem(b) });
      const inv = await a.acct.rpc('hr_hunt_party_invite', { p_slot: 0, p_name: guest, p_idem: idem(a) });
      if (inv.ok) {
        const env = await look(b, 3) && b.envs[3];
        const i = env && Array.isArray(env.party_invites) ? env.party_invites[0] : null;
        if (i) await b.acct.rpc(rng() < 0.85 ? 'hr_hunt_party_accept' : 'hr_hunt_party_decline', { p_slot: 3, p_invite: i.id, p_idem: idem(b) });
      }
    } else if (pick < 0.7) await a.acct.rpc('hr_party_lead_give', { p_slot: 0, p_seat: 1 + Math.floor(rng() * 3), p_idem: idem(a) });
    else if (pick < 0.8) await a.acct.rpc('hr_hunt_party_kick', { p_slot: 0, p_seat: 1 + Math.floor(rng() * 3), p_idem: idem(a) });
    else if (pick < 0.9) await a.acct.rpc('hr_hunt_party_disband', { p_slot: 0, p_idem: idem(a) });
    else await a.acct.rpc('hr_chat_send', { p_slot: 0, p_kind: 'global', p_body: 'hello ' + nameOf(), p_idem: idem(a) });
  }

  /** The abuser's extras on top of fuzzing: raw engine bodies, GM calls, no token, another account's slot. */
  async function abuse(a) {
    const pick = rng();
    const verbs = ['equip', 'vendor_sell_many', 'shop_buy', 'eat', 'sheet', 'set_activity', 'unlock_buy', 'market_list', 'market_buy', 'gm_stop', 'company_wear', 'nope'];
    if (pick < 0.3) {
      const verb = verbs[Math.floor(rng() * verbs.length)];
      const junk = [{ lines: [{ item: 'gold', qty: -5 }] }, { offer: 'x.y', qty: 1000, shown: -1 }, { market: { source: 'bag', item: 'bones', qty: 1e9, ask_each: 0 } },
        { equip: { weapon: 'krell_blade' } }, { slots: [0, 1, 2, 3, 4, 5, 99] }, { gm: { slot: 0, why: 'x' } }, {}, { item: 'wolf_steak' }][Math.floor(rng() * 8)];
      await a.acct.edgeRaw({ slot: Math.floor(rng() * 8) - 1, verb, intentId: rng() < 0.2 ? 'not-a-uuid' : randomUUID(), ...junk });
    } else if (pick < 0.45) await a.acct.edgeRaw('{"slot":0,"verb":"shop_buy",');   // a broken JSON body
    else if (pick < 0.65) {
      const gm = cat.filter((f) => /^hr_gm_/.test(f.name));
      const fn = gm[Math.floor(rng() * gm.length)];
      if (fn) { const { args } = callFor(fn, ctxOf(a, 0), rng, 0.1); await a.acct.rpc(fn.name, args, { fuzz: true }); }
    } else if (pick < 0.8) {
      const fn = cat[Math.floor(rng() * cat.length)];
      const { args } = callFor(fn, ctxOf(a, 0), rng, 0.1);
      await a.acct.anon(fn.name, args);
    } else {
      /* a replayed key on a different intent, then on the same */
      const k = a.idems[0] || randomUUID();
      await a.acct.rpc('hr_bank_move', { p_slot: 0, p_item: 'bones', p_qty: 1, p_dir: 'deposit', p_idem: k }, { hostile: true });
      await a.acct.rpc('hr_hunt_party_start', { p_slot: 0, p_hunt: 'meadowbrook_thicket', p_idem: k }, { hostile: true });
    }
  }

  /** One actor's turn. */
  async function turn(a) {
    if (a.gone) return;
    const day = Math.floor(clock / 1440);
    if (day >= a.quitDay) { a.gone = true; return; }
    const P = PERSONAS[a.persona];
    a.nextAt = clock + P.everyMin + Math.floor((rng() - 0.5) * Math.min(P.everyMin, 120));
    const have = await lookAll(a);
    if (!have.includes(0)) {
      const r = await a.acct.rpc('hr_create_hero', { p_slot: 0, p_name: nameOf(), p_colors: { head: 0, body: 0, legs: 0, feet: 0 }, p_set: sets[Math.floor(rng() * sets.length)], p_idem: idem(a) });
      if (r.ok) await look(a, 0);
      else return;
    }
    const v0 = a.views[0];
    const env0 = a.envs[0] || {};
    /* the first steps: the Cellar to the recruit Level, then the press */
    if (have.length < 4) {
      const rec = env0.recruits;
      if (rec && rec.ready) {
        const r = await a.acct.rpc('hr_recruit_company', { p_names: (rec.slots || [1, 2, 3]).map(() => (rng() < 0.3 ? nameOf() : null)), p_idem: idem(a), p_sets: null });
        if (r.ok) await lookAll(a);
      } else if (v0 && !v0.hunting) {
        await a.acct.rpc('hr_hunt_enter', { p_slot: 0, p_hunt: 'mill_cellar', p_bag: packOf(v0), p_preset: 0, p_hours: null, p_idem: idem(a) });
        a.nextAt = Math.min(a.nextAt, clock + 30);
      }
      if (SLOTS.filter((s) => a.views[s]).length < 4) return;
    }
    /* the four in town: sensible steps, then the persona's own, then out again */
    const hunting = SLOTS.some((s) => a.views[s] && a.views[s].hunting);
    if (!hunting) {
      const n = a.persona === 'casual' || a.persona === 'quitter' ? 1 : a.persona === 'spender' ? 6 : 3;
      for (const s of SLOTS) await townSteps(a, s, n);
    }
    /* the late gold sinks, at the persona's propensity (the roll is drawn either way, so --no-sinks keeps the rest of the run's draws) */
    const sinkRoll = rng();
    if (playsSinks(a, o) && sinkRoll < P.sinks.chance) {
      const got = await spendTurn(a, { look, purse, o: { ...o, reserve: o.reserve != null ? o.reserve : P.sinks.reserve }, keep, inTown: !hunting });
      for (const [k, v] of Object.entries(got)) a.spent[k] = (a.spent[k] || 0) + v;
    }
    if (a.persona === 'trader') await trade(a, SLOTS[Math.floor(rng() * 4)]);
    if (a.persona === 'crafter') await craft(a, SLOTS[Math.floor(rng() * 4)]);
    if (a.persona === 'social' && rng() < 0.5) await social(a);
    if (a.persona === 'abuser') { await abuse(a); if (rng() < 0.5) await doublePress(a, SLOTS[Math.floor(rng() * 4)]); }
    if (hunting) {
      /* sometimes walk out early, sometimes one hero alone */
      if (rng() < (a.persona === 'grinder' ? 0.03 : 0.08)) await a.acct.rpc(rng() < 0.5 ? 'hr_hunt_party_leave' : 'hr_hunt_leave', { p_slot: SLOTS[Math.floor(rng() * 4)], p_idem: idem(a) });
    } else if (a.persona !== 'crafter' || rng() < 0.3) {
      await lookAll(a);
      await partyGo(a);
    }
    /* chaos on top, for everyone */
    if (rng() < (o.fuzz != null ? Number(o.fuzz) : P.fuzz)) await fuzzOne(a, a.persona === 'abuser' ? 0.6 : Number(o.hostile) || 0.25);
    if (a.persona !== 'abuser' && a.persona !== 'spender' && rng() < 0.03) await doublePress(a, SLOTS[Math.floor(rng() * 4)]);
  }

  // ── browsers (browser.mjs), optional ──
  let browsers = null;
  if (Number(o.browsers) > 0) {
    const { startBrowsers } = await import('./browser.mjs');
    browsers = await startBrowsers({ world, n: Number(o.browsers), rng, journal: j, clockLabel: () => clockLabel(), seed, log });
  }

  // ── the clock ──
  const days = Number(o.days) || 3, step = Number(o.step) || 30, pool = Number(o.pool) || 6;
  const wallBudget = Number(o.wallMin) > 0 ? Number(o.wallMin) * 60000 : 0;
  let progress = await progressOf(world.db), dayStartIso = new Date().toISOString(), stopWhy = null;
  async function snapshot() {
  return { seed, shard: o.shardTag || '1', accounts: count, heroes: (await world.db.query('select count(*)::int as n from public.player_state')).rows[0].n,
    personas: actors.reduce((m, a) => ((m[a.persona] = (m[a.persona] || 0) + 1), m), {}), gameDays: +(clock / 1440).toFixed(2), wallMin: +((performance.now() - t0) / 60000).toFixed(1), stopWhy,
    stuck: j.stuck.slice(0, 40), stuckCount: j.stuck.length,
    calls: j.calls, byKind: j.byKind, hostileOk: [...j.hostileOk.values()].sort((x, y) => y.count - x.count), findings: [...j.findings.values()].sort((x, y) => y.count - x.count), invariants: [...j.invariants.values()],
    refusals: [...j.refusals.entries()].sort((x, y) => y[1] - x[1]).slice(0, 60), progressDrops: j.progressDrops.slice(0, 50), progressDropCount: j.progressDrops.length,
    days: j.days, browser: { ...j.browser, errors: [...j.browser.errors.values()] }, notes: j.notes.slice(0, 50),
    levels: (await world.db.query(`select (public.hr_level_of(user_id, slot))::int as lv, count(*)::int as n from public.player_state group by 1 order by 1`).catch(() => ({ rows: [] }))).rows };
  }
  const dayCheck = async (d) => {
    const inv = await checkAll(world.db);
    for (const c of inv) {
      if (c.broken) j.notes.push({ at: clockLabel(), what: 'invariant ' + c.id + ' could not run: ' + c.broken });
      if (!c.rows.length) continue;
      const had = j.invariants.get(c.id) || { id: c.id, title: c.title, days: [], examples: [] };
      had.days.push(d);
      if (had.examples.length < 6) had.examples.push(...c.rows.slice(0, 6 - had.examples.length).map((r) => ({ day: d, row: trim(r) })));
      j.invariants.set(c.id, had);
    }
    const now = await progressOf(world.db), deaths = await deathsSince(world.db, dayStartIso);
    for (const [k, xp] of now) { const was = progress.get(k); if (was !== undefined && xp < was) j.progressDrops.push({ day: d, hero: k, from: was, to: xp, deaths: deaths.get(k) || 0 }); }
    progress = now; dayStartIso = new Date().toISOString();
    /* A FOUR THAT COULD NOT GO OUT: an active account with its four that started no hunt all day (and was not hunting) */
    for (const a of actors) {
      if (a.gone || a.persona === 'crafter' || SLOTS.some((x) => !a.views[x])) continue;
      const hunting = SLOTS.some((x) => a.views[x] && a.views[x].hunting);
      if (!hunting && a.huntedDay !== d - 1 && a.lastNo) j.stuck.push({ day: d, account: a.acct.name, persona: a.persona, levels: SLOTS.map((x) => a.views[x].level), last: a.lastNo });
    }
    const eco = await economy(world.db);
    const levels = (await world.db.query('select level_xp from public.player_state')).rows.length;
    /* every account's purse and what each sink took (the --no-sinks run too: its sinks read what the brain's own steps spent) */
    const spenders = await sinkState(world.db, actors, (a) => !!a.acct);
    if (spenders.length) for (const x of spenders) console.log('[sinks] day', d, JSON.stringify({ a: x.account, p: x.persona, gold: x.gold, minted: x.minted, lv: x.levels, missing: x.hallMissing, works: x.works, glows: x.glows, temper: x.temperRanks, imbues: x.imbuesWorn, bySink: x.bySink, presses: x.presses }));
    j.days.push({ spenders, day: d, wallMin: +((performance.now() - t0) / 60000).toFixed(1), active: actors.filter((a) => !a.gone).length, calls: j.calls, eco, levels, findings: j.findings.size,
      reds: inv.filter((c) => c.rows.length).map((c) => c.id) });
    if (o.onDay) await o.onDay(await snapshot()).catch(() => {});
    console.log('[chaos ' + ((performance.now() - t0) / 60000).toFixed(1) + 'm] day', d, 'done:', j.calls, 'calls,', j.findings.size, 'findings,', 'reds', inv.filter((c) => c.rows.length).map((c) => c.id).join(',') || 'none',
      '| gold', eco.wallet.gold, 'hunts open', eco.hunts.open, 'db', Math.round(Number(eco.db.bytes || 0) / 1e6) + ' MB');
  };
  try {
    while (clock < days * 1440) {
      const due = actors.filter((a) => !a.gone && a.nextAt <= clock);
      for (let k = 0; k < due.length; k += pool) {
        await Promise.all(due.slice(k, k + pool).map((a) => turn(a).catch((e) => noteFinding(j, signatureOf('harness', String(e.message)), { kind: 'harness', name: 'harness', reason: String(e.message).slice(0, 200), at: clockLabel(), example: { stack: String(e.stack).slice(0, 800), persona: a.persona } }))));
      }
      if (browsers) await browsers.round(clockLabel()).catch((e) => noteFinding(j, signatureOf('harness', 'browser round: ' + String(e.message).split('\n')[0]), { kind: 'harness', name: 'browser', reason: String(e.message).slice(0, 200), at: clockLabel(), example: { stack: String(e.stack).slice(0, 600) } }));
      const before = Math.floor(clock / 1440);
      const tw = performance.now();
      if (process.env.CHAOS_CALLLOG) appendFileSync(process.env.CHAOS_CALLLOG, new Date().toISOString() + ' WORLD WAIT ' + step + '\n');
      /* a signed tick can go stale while a loaded world waits (2026-12-12: three wide shards died on 401 not_signed_in); the next wait signs anew */
      for (let tries = 0; ; tries++) {
        try { await world.wait(step); break; } catch (e) {
          if (tries >= 3 || !/tick answered 401/.test(String(e.message))) throw e;
          noteFinding(j, signatureOf('harness', 'tick 401 in a wait (retried)'), { kind: 'harness', name: 'world.wait', reason: String(e.message).slice(0, 200), at: clockLabel(), example: {} });
        }
      }
      /* the server's own sweeps (pg_cron in production) that buy what a standing rule asks: blocks, the hall's works */
      if (actors.some((a) => playsSinks(a, o))) { for (const job of ['hr-time-auto', 'hr-hall-works']) await world.cron(job).catch((e) => noteFinding(j, signatureOf('harness', 'cron ' + job), { kind: 'harness', name: 'cron', reason: String(e.message).slice(0, 200), at: clockLabel(), example: {} })); }
      if (o.verbose) log(clockLabel(), 'turns', due.length, 'wait', ((performance.now() - tw) / 1000).toFixed(1) + 's', 'calls', j.calls, 'findings', j.findings.size);
      clock += step;
      if (Number(o.sweep) > 0 && (clock === 360 || clock === 1440 * Math.ceil(days / 2))) await sweep(Number(o.sweep));
      if (Math.floor(clock / 1440) > before) await dayCheck(before + 1);
      if (wallBudget && performance.now() - t0 > wallBudget) { stopWhy = 'wall budget (' + o.wallMin + ' min) at ' + clockLabel(); break; }
    }
    if (Number(o.sweep) > 0) await sweep(Number(o.sweep));
    if (clock % 1440) await dayCheck(Math.ceil(clock / 1440));
  } finally {
    if (browsers) await Promise.race([browsers.close().catch(() => {}), new Promise((r) => setTimeout(r, 20000))]);
    console.error = realErr;
  }
  const out = await snapshot();
  await world.close();
  return out;
}

function trim(x, n = 1200) { const s = JSON.stringify(x); return s && s.length > n ? s.slice(0, n) + '…' : x; }

// ── THE REPORT ───────────────────────────────────────────────────────────
export function reportText(runs) {
  const L = [];
  const sum = (f) => runs.reduce((s, r) => s + (Number(f(r)) || 0), 0);
  L.push('# Chaos test report', '');
  L.push(`Scale reached: ${sum((r) => r.accounts)} accounts, ${sum((r) => r.heroes)} heroes, ${runs.length} world(s), game days per world ${runs.map((r) => r.gameDays).join(', ')}, wall ${runs.map((r) => r.wallMin + ' min').join(', ')}. Calls: ${sum((r) => r.calls)}.`);
  for (const r of runs) if (r.stopWhy) L.push(`- shard ${r.shard} stopped early: ${r.stopWhy}`);
  const kinds = {}; for (const r of runs) for (const [k, v] of Object.entries(r.byKind)) kinds[k] = (kinds[k] || 0) + v;
  L.push('', 'Answers by kind: ' + Object.entries(kinds).map(([k, v]) => k + ' ' + v).join(', '), '');
  const F = new Map();
  for (const r of runs) for (const f of r.findings) { const h = F.get(f.sig); if (h) { h.count += f.count; h.shards++; } else F.set(f.sig, { ...f, shards: 1 }); }
  L.push('## Server findings (exceptions, 5xx, GM leaks), most frequent first', '');
  if (!F.size) L.push('None.');
  for (const f of [...F.values()].sort((a, b) => (b.kind === 'gm-leak') - (a.kind === 'gm-leak') || b.count - a.count)) {
    L.push(`- **${f.kind}** \`${f.name}\` x${f.count}: ${f.reason}`);
    const e = f.examples[0];
    if (e) L.push('  - first at ' + (e.at || f.first) + ', ' + JSON.stringify(e).slice(0, 700));
  }
  const H = new Map(); for (const r of runs) for (const h of (r.hostileOk || [])) { const x = H.get(h.name); if (x) x.count += h.count; else H.set(h.name, { ...h }); }
  L.push('', '## Hostile arguments the server accepted (read each: a missing bound, or harmless)', '');
  for (const h of [...H.values()].sort((a, b) => b.count - a.count).slice(0, 40)) L.push(`- \`${h.name}\` x${h.count}: ${JSON.stringify(h.examples[0]).slice(0, 300)}`);
  L.push('', '## Invariants', '');
  const I = new Map(); for (const r of runs) for (const i of r.invariants) { const h = I.get(i.id); if (h) { h.days.push(...i.days); } else I.set(i.id, { ...i, days: [...i.days] }); }
  if (!I.size) L.push('All green every game day.');
  for (const i of I.values()) { L.push(`- **${i.id}** ${i.title}: red on day(s) ${[...new Set(i.days)].join(', ')}`); for (const e of i.examples.slice(0, 3)) L.push('  - ' + JSON.stringify(e).slice(0, 500)); }
  const drops = runs.flatMap((r) => r.progressDrops);
  L.push('', `## Level XP that went down: ${sum((r) => r.progressDropCount)} hero-days (${drops.filter((d) => !d.deaths).length} of the first ${drops.length} with no death that day)`, '');
  for (const d of drops.filter((x) => !x.deaths).slice(0, 8)) L.push('- ' + JSON.stringify(d));
  L.push('', `## Fours that could not go out for a whole game day: ${sum((r) => r.stuckCount || 0)}`, '');
  for (const x of runs.flatMap((r) => r.stuck || []).slice(0, 12)) L.push('- ' + JSON.stringify(x).slice(0, 400));
  L.push('', '## Most common refusals of ordinary (non-fuzz) steps', '');
  const R = new Map(); for (const r of runs) for (const [k, v] of r.refusals) R.set(k, (R.get(k) || 0) + v);
  for (const [k, v] of [...R.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30)) L.push(`- ${k}: ${v}`);
  L.push('', '## Browser cohort', '');
  for (const r of runs) { const b = r.browser; if (!b.pages) continue; L.push(`- shard ${r.shard}: ${b.pages} pages, ${b.actions} actions, dead ends ${b.deadEnds}`); for (const e of b.errors.slice(0, 15)) L.push(`  - x${e.count} ${e.text.slice(0, 300)}`); }
  for (const r of runs) {
    if (!r.days.length) continue;
    L.push('', `## Economy by game day, shard ${r.shard} (${r.accounts} accounts, ${r.heroes} heroes)`, '',
      '| day | wall min | active | gold total | avg gold | median | max | Crowns | bag units | storage | listings | sales | ledger rows | open hunts | DB MB |', '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    const every = r.days.length > 20 ? 5 : 1;
    r.days.forEach((d, i) => { if (i % every && i !== r.days.length - 1) return; const e = d.eco;
      L.push(`| ${d.day} | ${d.wallMin} | ${d.active} | ${e.wallet.gold} | ${e.wallet.avg_gold} | ${e.wallet.median_gold} | ${e.wallet.max_gold} | ${e.wallet.crowns} | ${e.items.bag_units} | ${e.items.storage_units} | ${e.market.listings} (avg ask ${e.market.avg_ask}) | ${e.marketSales.sales} | ${e.ledger.rows} | ${e.hunts.open} | ${Math.round(Number(e.db.bytes || 0) / 1e6)} |`); });
    const last = r.days[r.days.length - 1];
    L.push('', 'Gold by source, last day: ' + (last.eco.goldBy || []).map((g) => g.k + ' ' + g.gold).join(', '));
    L.push('', 'Biggest tables: ' + (last.eco.tables || []).map((t) => t.t + ' ' + t.rows + ' rows ' + Math.round(t.bytes / 1e6) + ' MB').join(', '));
    L.push('', 'Hunt end reasons: ' + (last.eco.endReasons || []).map((x) => x.reason + ' ' + x.n).join(', '));
    L.push('', 'Most held items: ' + (last.eco.topItems || []).map((x) => x.item_id + ' ' + x.units).join(', '));
  }
  L.push('', 'Levels reached (all shards): ' + (() => { const m = {}; for (const r of runs) for (const x of r.levels) m[x.lv] = (m[x.lv] || 0) + x.n; return Object.entries(m).map(([k, v]) => 'L' + k + ' ' + v).join(', '); })());
  return L.join('\n');
}

async function main() {
  if (has('--merge')) {
    const dirs = argv.filter((x) => x !== '--merge');
    const runs = [];
    for (const d of dirs) for (const f of readdirSync(d)) if (/^run-.*\.json$/.test(f)) runs.push(JSON.parse(readFileSync(join(d, f), 'utf8')));
    console.log(reportText(runs));
    return;
  }
  const shard = opt('--shard', '1/1');
  const out = opt('--out', join(HERE, 'out'));
  mkdirSync(out, { recursive: true });
  const r = await run({ accounts: opt('--accounts', 40), days: opt('--days', 3), step: opt('--step', 30), seed: opt('--seed', String([...shard.split('/')[0]].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7))),
    browsers: opt('--browsers', 0), wallMin: opt('--wall-min', 0), fuzz: opt('--fuzz', null), hostile: opt('--hostile', null), pool: opt('--pool', 6), quiet: has('--quiet'), verbose: has('--verbose'),
    onDay: async (snap) => writeFileSync(join(out, 'run-' + snap.shard + '.json'), JSON.stringify(snap, null, 1)),
    persona: opt('--persona', null), blocks: opt('--blocks', null), reserve: opt('--reserve', null), risk: opt('--risk', null), noWorks: has('--no-works'), noGlow: has('--no-glow'), noTemper: has('--no-temper'), noSinks: has('--no-sinks'), mix: opt('--mix', null), pg: has('--pg'), sweep: opt('--sweep', 0), noMarket: has('--no-market'), port: opt('--port', null), shardTag: shard.split('/')[0] });
  const tag = r.shard;
  writeFileSync(join(out, 'run-' + tag + '.json'), JSON.stringify(r, null, 1));
  const text = reportText([r]);
  writeFileSync(join(out, 'report-' + tag + '.md'), text);
  console.log(text);
  console.log('===== CHAOS JSON =====');
  console.log(JSON.stringify(r));
  console.log('===== END CHAOS JSON =====');
}
if (isMain(import.meta.url)) main().then(() => process.exit(0), (e) => { console.error(e && e.stack || e); process.exit(2); });
