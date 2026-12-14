// ════════════════════════════════════════════════════════════════════════
// tools/qa/chaos/spend.mjs — THE LATE GOLD SINKS, PLAYED AS AN ENGAGED FOUR PLAYS THEM (thread "Fix late-game gold piling up", 2026-12-12;
// every drawn persona and the coverage bot, 2026-12-14).
//
// The chaos run's long worlds ended day 60 with about 17M gold an account because no bot called the late sinks, so its pile said what the
// BOT spends, not what the GAME takes. These are the town steps an engaged player takes, through the same verbs the client sends:
//   ACCOUNT (accountSinks, once a town visit, any hero's envelope; the flame, the works and the coach card are the account's):
//   - answers the coach card the server offers (time_blocks.offer): the block rule at --blocks N (default 2), the works rule (1, save for the
//     next work) unless --no-works;
//   - buys the hall's next work (hall_works.next, hr_hall_work_buy) when no standing works rule buys it and the purse keeps its reserve;
//   - sets the Inner Flame's stoke rule to Keep full with sell_rest (hr_flame_stoke_set, the rest of the rule sent back as the server holds
//     it: src/session/flame-intents.js setStoke) once, refused while a hero hunts (it waits for the next visit).
//   HERO (heroSinks, each hero in town):
//   - its next weapon glow (weapon_glow.next) and each slot's next Temper rank (temper_steps.quote, kits held);
//   - an imbuement it holds (imbue_<id> in the bag or Storage) onto a slot with none worn or under 2 hunted hours left, at the fee and band
//     lock the `imbues` section quotes (hr_imbue_apply; src/session/imbue-intents.js);
//   - THE LOOT PLAN: a Material that piles (a raw drop, not an imbuement part, PILE units or more held) is planned `deposit` until Storage
//     holds what the hall's builds ask of it, then `sell` (hr_loot_rule_set), and Dispatch loot is pressed (hr_loot_dispatch).
//   Every buy keeps the purse at `reserve` x the price after it. A persona's propensity (`chance` a visit, its `reserve`) is the caller's
//   (run.mjs PERSONAS[*].sinks); the spender persona is chance 1, reserve --reserve (1.5).
// Server sweeps the client never calls (hr-time-auto, hr-hall-works: pg_cron in production) are run by run.mjs after each wait.
// sinkState() reads, per account that plays the sinks, what it owns and what each sink took, for the day report (read-only).
// Read-only reads of the world; every write is a player verb.
// ════════════════════════════════════════════════════════════════════════
import { randomUUID } from 'node:crypto';
import { ITEMS } from '../../../src/data/items.js';
import { IMBUE_RULES, IMBUE_SLOTS, imbueItemOf } from '../../../src/data/imbue-rules.js';
import { viewOf } from '../coverage/view.mjs';

const SLOTS = [0, 1, 2, 3];
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const okBody = (r) => !!(r && r.ok && r.body && r.body.ok === true);
const goldOf = (env) => {
  const g = env && (env.wallet ? env.wallet.gold : env.account && env.account.gold !== undefined ? env.account.gold : env.gold);
  return Number.isFinite(Number(g)) ? Number(g) : null;
};
/* a Material piles past this many units held (bag + Storage) before the plan touches it */
export const PILE = 200;
/* an imbuement is renewed under this many hunted ms left */
const IMBUE_RENEW_MS = 2 * 3600 * 1000;

/** A fresh tally of what one visit (or a run) did. */
export const newTally = () => ({ offer: 0, glow: 0, temper: 0, imbue: 0, works: 0, stoke: 0, lootRules: 0, dispatch: 0, lootGold: 0 });
export function addTally(into, n) { for (const [k, v] of Object.entries(n)) into[k] = (into[k] || 0) + v; return into; }

/**
 * What Storage keeps of an item before the plan sells it: the most any build of the hall asks (map.sinks' item costs), at least 50.
 * `map` is tools/qa/coverage/map.mjs coverageMap(); without one, 50.
 */
export function keepOf(map) {
  const need = new Map();
  for (const s of (map && map.sinks) || []) for (const c of s.items || []) need.set(c.id, Math.max(need.get(c.id) || 0, Number(c.qty) || 0));
  return (id) => Math.max(50, need.get(id) || 0);
}

/**
 * The loot plan for one hero, from what it holds: item -> 'deposit' | 'sell' for every piling Material (PURE; the selftest's).
 * `v` is viewOf(env); `rules` the server's current plan ({ item: rule }); `keep` keepOf(map).
 */
export function lootPlanOf(v, rules, keep) {
  const out = {};
  const held = new Set([...Object.keys(v.bag || {}), ...Object.keys(v.storage || {})]);
  for (const id of held) {
    const it = ITEMS[id];
    if (!it || !it.raw || it.part || it.slot || it.heals || it.mana || !(Number(it.v) > 0)) continue;
    const bag = Number((v.bag || {})[id]) || 0, store = Number((v.storage || {})[id]) || 0;
    if (bag + store < PILE) continue;
    const want = store >= keep(id) ? 'sell' : 'deposit';
    if ((rules || {})[id] !== want) out[id] = want;
  }
  return out;
}

/** The imbuements this hero should put on now: [{ imbue, slot, fee }] (PURE; the selftest's). `env` is hr_load's envelope. */
export function imbuesToApply(env, v) {
  const s = isObj(env && env.imbues) ? env.imbues : null;
  if (!s) return [];
  const fees = isObj(s.fees) ? s.fees : {}, wearable = isObj(s.wearable) ? s.wearable : {}, worn = isObj(s.worn) ? s.worn : {};
  const out = [], taken = new Set();
  for (const [id, fee] of Object.entries(fees)) {
    const r = IMBUE_RULES[id];
    if (!r || !Number.isSafeInteger(fee) || wearable[id] !== true) continue;
    const slot = IMBUE_SLOTS[r.kind];
    if (taken.has(slot)) continue;
    const item = imbueItemOf(id);
    if (!((Number((v.bag || {})[item]) || 0) + (Number((v.storage || {})[item]) || 0) > 0)) continue;
    const w = isObj(worn[slot]) ? worn[slot] : null;
    if (w && Number(w.ms_left) >= IMBUE_RENEW_MS) continue;
    out.push({ imbue: id, slot, fee });
    taken.add(slot);
  }
  return out;
}

/**
 * The account's sinks, once a visit. `h` = { rpc(name, args), env(): an envelope of the account (slot 0's), reload(): re-read it,
 * purse(): gold now, slot (the hero that presses: 0) }. `o` = { blocks, reserve, noWorks, noGlow, noTemper, inTown }.
 */
export async function accountSinks(h, o = {}) {
  const n = newTally();
  const blocks = o.blocks != null ? Number(o.blocks) : 2;
  const reserve = o.reserve != null ? Number(o.reserve) : 1.5;
  const slot = h.slot || 0;
  // 1. the coach card, as the account answers it
  let env = h.env();
  const offer = env && isObj(env.time_blocks) && isObj(env.time_blocks.offer) ? env.time_blocks.offer : null;
  if (offer && Array.isArray(offer.choices)) {
    const pick = offer.kind === 'works' ? (o.noWorks ? 0 : 1) : Math.min(blocks, Math.max(0, ...offer.choices.filter((c) => c <= blocks)));
    const r = await h.rpc('hr_time_offer_answer', { p_slot: slot, p_up_to: pick, p_idem: randomUUID(), p_kind: offer.kind });
    if (r.ok) n.offer++;
    await h.reload(); env = h.env();
  }
  // 2. the hall's next work, when no standing rule buys it (the sweep does when one does)
  const w = env && isObj(env.hall_works) ? env.hall_works : null;
  const next = w && w.available === true && isObj(w.next) && Number.isSafeInteger(w.next.price) && w.next.price > 0 ? w.next : null;
  if (next && !o.noWorks && w.rule !== true && (await h.purse()) >= reserve * next.price) {
    const r = await h.rpc('hr_hall_work_buy', { p_slot: slot, p_work: next.work, p_price: next.price, p_idem: randomUUID() });
    if (okBody(r)) n.works++;
    await h.reload(); env = h.env();
  }
  // 3. the stoke rule: Keep full, sell the rest (in town: the server refuses it while a hero of the account hunts)
  const f = env && isObj(env.flame) ? env.flame : null;
  if (f && o.inTown !== false) {
    const st = isObj(f.stoke) ? f.stoke : {};
    if (st.keep !== 'full' || st.sell_rest !== true) {
      const r = await h.rpc('hr_flame_stoke_set', { p_rule: { ...st, keep: 'full', sell_rest: true }, p_slot: slot, p_idem: randomUUID() });
      if (okBody(r)) n.stoke++;
    }
  }
  return n;
}

/**
 * One hero's sinks in town. `h` = { rpc, env(), reload(), purse(), slot }, `o` as accountSinks plus `keep` (keepOf(map)).
 */
export async function heroSinks(h, o = {}) {
  const n = newTally();
  const reserve = o.reserve != null ? Number(o.reserve) : 1.5;
  const s = h.slot;
  let env = h.env();
  if (!env) return n;
  // 1. the weapon glow
  const g = isObj(env.weapon_glow) ? env.weapon_glow : null;
  const next = g && g.available === true && isObj(g.next) && Number.isSafeInteger(g.next.price) ? g.next : null;
  if (next && !o.noGlow && (await h.purse()) >= reserve * next.price) {
    const r = await h.rpc('hr_weapon_glow_buy', { p_slot: s, p_tier: next.tier, p_price: next.price, p_idem: randomUUID() });
    if (okBody(r)) n.glow++;
    await h.reload(); env = h.env() || env;
  }
  // 2. Temper, each slot's next rank with its kits held
  const t = isObj(env.temper_steps) ? env.temper_steps : null;
  if (t && !o.noTemper) {
    let any = false;
    for (const [slot, val] of Object.entries(t)) {
      const q = isObj(val) && isObj(val.quote) ? val.quote : null;
      if (!q || !Number.isSafeInteger(q.fee) || q.kits_owed !== false) continue;
      if ((await h.purse()) < reserve * q.fee) continue;
      const r = await h.rpc('hr_temper_rank', { p_slot: s, p_equip_slot: slot, p_price: q.fee, p_idem: randomUUID() });
      if (okBody(r)) { n.temper++; any = true; }
    }
    if (any) { await h.reload(); env = h.env() || env; }
  }
  // 3. imbuements held, onto a slot with none (or one nearly spent)
  if (!o.noImbue) {
    let any = false;
    for (const x of imbuesToApply(env, viewOf(env))) {
      if ((await h.purse()) < reserve * x.fee) continue;
      const r = await h.rpc('hr_imbue_apply', { p_slot: s, p_equip_slot: x.slot, p_imbue: x.imbue, p_price: x.fee, p_idem: randomUUID() });
      if (okBody(r)) { n.imbue++; any = true; }
    }
    if (any) { await h.reload(); env = h.env() || env; }
  }
  // 4. the loot plan, then Dispatch loot
  if (!o.noLoot) {
    const br = isObj(env.bag_rules) && isObj(env.bag_rules.loot) ? env.bag_rules.loot : {};
    const plan = lootPlanOf(viewOf(env), br, o.keep || keepOf(null));
    for (const [item, rule] of Object.entries(plan)) {
      const r = await h.rpc('hr_loot_rule_set', { p_slot: s, p_item: item, p_rule: rule, p_idem: randomUUID() });
      if (okBody(r)) n.lootRules++;
    }
    if (Object.keys(br).length || Object.keys(plan).length) {
      const r = await h.rpc('hr_loot_dispatch', { p_slot: s, p_idem: randomUUID() });
      if (okBody(r)) { n.dispatch++; n.lootGold += Number(r.body.sold && r.body.sold.gold) || 0; }
      await h.reload();
    }
  }
  return n;
}

/** The chaos actor's sink turn: the account's steps, then each hero's in town. `a` is a run.mjs actor. */
export async function spendTurn(a, { look, purse, o, keep, inTown = true }) {
  const n = newTally();
  const hand = (s) => ({ slot: s, rpc: (fn, args) => a.acct.rpc(fn, args), env: () => a.envs[s], reload: () => look(a, s), purse: () => purse(a) });
  if (a.envs[0]) addTally(n, await accountSinks(hand(0), { ...o, inTown }));
  if (inTown) for (const s of SLOTS) if (a.envs[s]) addTally(n, await heroSinks(hand(s), { ...o, keep }));
  return n;
}

/* what the ledger's gold-out intents are, by sink (each RPC's v_verb) */
const SINK_OF = [[/^weapon_glow:/, 'glow'], [/^temper:/, 'temper'], [/^imbue_apply:/, 'imbue'], [/^hall_work:/, 'works'], [/^time_buy:hunt/, 'huntBlocks'],
  [/^time_buy:/, 'workBlocks'], [/^(unlock_buy|shop_buy)/, 'shop'], [/^trade_job/, 'jobs']];
export const sinkOfIntent = (intent) => { for (const [re, k] of SINK_OF) if (re.test(String(intent || ''))) return k; return 'other'; };

/** What each account that plays the sinks owns of them and what each sink took, for the day report. `who(a)` picks the accounts. */
export async function sinkState(db, actors, who = (a) => a.persona === 'spender') {
  const out = [];
  for (const a of actors) {
    if (!who(a) || !a.acct || !a.acct.uid) continue;
    const uid = a.acct.uid;
    const one = async (sql) => { try { return (await db.query(sql, [uid])).rows[0] || {}; } catch (e) { return { error: String(e.message).split('\n')[0] }; } };
    const many = async (sql) => { try { return (await db.query(sql, [uid])).rows; } catch (e) { return [{ error: String(e.message).split('\n')[0] }]; } };
    const spent = await many(`select coalesce(intent, kind) as k, (-sum(gold))::bigint as gold, count(*)::int as n from public.player_ledger
        where user_id = $1 and gold < 0 group by 1`);
    const bySink = {};
    for (const r of spent) if (!r.error) { let k = sinkOfIntent(r.k); if (k === 'other') k += ':' + String(r.k || '').split(':')[0]; bySink[k] = (bySink[k] || 0) + Number(r.gold); }
    out.push({
      account: a.acct.name, persona: a.persona,
      gold: Number((await one('select gold from public.account_wallet where user_id = $1')).gold || 0),
      minted: Number((await one('select coalesce(sum(gold), 0)::bigint as g from public.player_ledger where user_id = $1 and gold > 0')).g || 0),
      levels: (await many('select slot, (public.hr_level_of(user_id, slot))::int as lv from public.player_state where user_id = $1 order by slot')).map((r) => r.lv),
      hallMissing: (await one('select public.hr_hall_missing($1) as n')).n,
      works: Number((await one('select count(*)::int as n from public.account_hall_works where user_id = $1')).n || 0),
      glows: Number((await one('select count(*)::int as n from public.hero_weapon_glows where user_id = $1')).n || 0),
      temperRanks: Number((await one('select coalesce(sum(rank), 0)::int as n from public.hero_temper where user_id = $1')).n || 0),
      imbuesWorn: Number((await one('select count(*)::int as n from public.hero_worn_imbue where user_id = $1')).n || 0),
      rules: await many('select slot, kind, up_to from public.hero_time_rules where user_id = $1 order by slot, kind'),
      bySink, presses: { ...(a.spent || {}) },
      spent: spent.filter((r) => !r.error).sort((x, y) => Number(y.gold) - Number(x.gold)).slice(0, 12),
      topItems: await many(`select item_id, sum(qty)::bigint as units from (select item_id, qty from public.player_inventory where user_id = $1
        union all select item_id, qty from public.account_bank where user_id = $1) x group by 1 order by 2 desc limit 8`),
    });
  }
  return out;
}

export { goldOf };
