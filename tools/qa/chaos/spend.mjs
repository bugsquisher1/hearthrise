// ════════════════════════════════════════════════════════════════════════
// tools/qa/chaos/spend.mjs — THE SPENDER: AN ENGAGED FOUR THAT USES EVERY GOLD SINK THE GAME OFFERS (thread "Fix late-game gold piling up",
// 2026-12-12).
//
// The chaos run's long worlds ended day 60 with about 17M gold an account, and its personas never called the late sinks: the hall's works,
// the weapon glow, Temper, imbuements, the Blessing, the block and works rules. So that pile said what the BOT spends, not what the GAME
// can take. This persona plays the four the way an engaged daily player would, through the same verbs the client sends:
//   - answers the coach card the server offers (time_blocks.offer): the block rule at --blocks N (default 2), the works rule (1, save for the
//     next work) unless --no-works;
//   - buys each hero's next weapon glow (weapon_glow.next) and each slot's next Temper rank (temper_steps.quote, kits held) when the purse
//     keeps --reserve x the price after it (default 1.5);
//   - the hall's deeds and rungs, the shop, selling loot and the rest come from the coverage brain's town steps (run.mjs townSteps).
// Server sweeps the client never calls (hr-time-auto, hr-hall-works: pg_cron on the server; the local world's cron shim runs nothing by
// itself) are run by run.mjs after each wait while a spender plays, as production's pg_cron would.
// sinkState() reads, per spender account, what it owns (works, glows, Temper ranks, rules, the hall's missing rungs) for the day report.
// Read-only reads of the world; every write is a player verb. No fuzz, no double presses (run.mjs: PERSONAS.spender.fuzz 0).
// ════════════════════════════════════════════════════════════════════════
import { randomUUID } from 'node:crypto';

const SLOTS = [0, 1, 2, 3];
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const goldOf = (env) => {
  const g = env && (env.wallet ? env.wallet.gold : env.gold);
  return Number.isFinite(Number(g)) ? Number(g) : null;
};

/** The spender's own steps for one turn (after the town steps, before the party goes out). `o` is the run's options. */
export async function spendTurn(a, { look, purse, o }) {
  const blocks = o.blocks != null ? Number(o.blocks) : 2;
  const reserve = o.reserve != null ? Number(o.reserve) : 1.5;
  const n = { offer: 0, glow: 0, temper: 0 };
  // 1. the coach card, once per kind, as the account answers it
  const env0 = a.envs[0];
  const offer = env0 && isObj(env0.time_blocks) && isObj(env0.time_blocks.offer) ? env0.time_blocks.offer : null;
  if (offer && Array.isArray(offer.choices)) {
    const pick = offer.kind === 'works' ? (o.noWorks ? 0 : 1) : Math.min(blocks, Math.max(0, ...offer.choices.filter((c) => c <= blocks)));
    const r = await a.acct.rpc('hr_time_offer_answer', { p_slot: 0, p_up_to: pick, p_idem: randomUUID(), p_kind: offer.kind });
    if (r.ok) n.offer++;
    await look(a, 0);
  }
  // 2. each hero's glow and Temper, priciest decision last, while the purse keeps its reserve
  for (const s of SLOTS) {
    const env = a.envs[s];
    if (!env) continue;
    const g = isObj(env.weapon_glow) ? env.weapon_glow : null;
    const next = g && g.available === true && isObj(g.next) && Number.isSafeInteger(g.next.price) ? g.next : null;
    if (next && !o.noGlow && (await purse(a)) >= reserve * next.price) {
      const r = await a.acct.rpc('hr_weapon_glow_buy', { p_slot: s, p_tier: next.tier, p_price: next.price, p_idem: randomUUID() });
      if (r.ok && r.body && r.body.ok) n.glow++;
      await look(a, s);
    }
    const t = isObj(a.envs[s] && a.envs[s].temper_steps) ? a.envs[s].temper_steps : null;
    if (t && !o.noTemper) {
      for (const [slot, v] of Object.entries(t)) {
        const q = isObj(v) && isObj(v.quote) ? v.quote : null;
        if (!q || !Number.isSafeInteger(q.fee) || q.kits_owed !== false) continue;
        if ((await purse(a)) < reserve * q.fee) continue;
        const r = await a.acct.rpc('hr_temper_rank', { p_slot: s, p_equip_slot: slot, p_price: q.fee, p_idem: randomUUID() });
        if (r.ok && r.body && r.body.ok) n.temper++;
      }
      await look(a, s);
    }
  }
  return n;
}

/** What each spender account owns of the late sinks, for the day report. */
export async function sinkState(db, actors) {
  const out = [];
  for (const a of actors) {
    if (a.persona !== 'spender' || !a.acct || !a.acct.uid) continue;
    const uid = a.acct.uid;
    const one = async (sql) => { try { return (await db.query(sql, [uid])).rows[0] || {}; } catch (e) { return { error: String(e.message).split('\n')[0] }; } };
    const many = async (sql) => { try { return (await db.query(sql, [uid])).rows; } catch (e) { return [{ error: String(e.message).split('\n')[0] }]; } };
    out.push({
      account: a.acct.name,
      gold: Number((await one('select gold from public.account_wallet where user_id = $1')).gold || 0),
      levels: (await many('select slot, (public.hr_level_of(user_id, slot))::int as lv from public.player_state where user_id = $1 order by slot')).map((r) => r.lv),
      hallMissing: (await one('select public.hr_hall_missing($1) as n')).n,
      works: Number((await one('select count(*)::int as n from public.account_hall_works where user_id = $1')).n || 0),
      glows: Number((await one('select count(*)::int as n from public.hero_weapon_glows where user_id = $1')).n || 0),
      temperRanks: Number((await one('select coalesce(sum(rank), 0)::int as n from public.hero_temper where user_id = $1')).n || 0),
      rules: await many('select slot, kind, up_to from public.hero_time_rules where user_id = $1 order by slot, kind'),
      offers: await many('select kind, up_to from public.account_time_offers where user_id = $1'),
      /* gold out by the ledger's kind and intent since the start: what the purse was spent on */
      spent: await many(`select kind || ':' || coalesce(intent, '') as k, (-sum(gold))::bigint as gold, count(*)::int as n from public.player_ledger
        where user_id = $1 and gold < 0 group by 1 order by 2 desc limit 16`),
      earned: await many(`select kind || ':' || coalesce(intent, '') as k, sum(gold)::bigint as gold from public.player_ledger
        where user_id = $1 and gold > 0 group by 1 order by 2 desc limit 8`),
      topItems: await many(`select item_id, sum(qty)::bigint as units from (select item_id, qty from public.player_inventory where user_id = $1
        union all select item_id, qty from public.account_bank where user_id = $1) x group by 1 order by 2 desc limit 8`),
    });
  }
  return out;
}

export { goldOf };
