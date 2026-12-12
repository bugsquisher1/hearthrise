// ════════════════════════════════════════════════════════════════════════
// tools/qa/chaos/invariants.mjs — WHAT MUST NEVER HOLD, READ FROM THE DATABASE EACH GAME DAY (rules.md "Checked every game day").
//
// Every check is one read-only SELECT over the world's own synthetic rows; each answers rows that break the rule, with enough to find
// the account again. `checkAll(db)` runs them all: { id, title, rows: [...] }[]. `economy(db)` is the day's snapshot for the drift
// table (gold, items, Market, DB size). Nothing here writes.
// ════════════════════════════════════════════════════════════════════════

const CHECKS = [
  { id: 'I1-negative-gold', title: 'A wallet with negative gold or Crowns',
    sql: `select user_id, gold, gems from public.account_wallet where gold < 0 or gems < 0 limit 20` },
  { id: 'I1-negative-bag', title: 'A bag stack at zero or below',
    sql: `select user_id, slot, item_id, qty from public.player_inventory where qty <= 0 limit 20` },
  { id: 'I1-negative-bank', title: 'A storage stack at zero or below',
    sql: `select user_id, item_id, qty from public.account_bank where qty <= 0 limit 20` },
  { id: 'I1-negative-stamina', title: 'Negative stamina or hit points',
    sql: `select user_id, slot, stamina_ms, hp from public.player_state where stamina_ms < 0 or hp < 0 limit 20` },
  { id: 'I1-negative-listing', title: 'A Market listing at zero or below, or more left than listed',
    sql: `select id, user_id, item_id, qty, qty_listed, ask_each from public.market_listings where qty < 0 or qty_listed < qty or ask_each <= 0 limit 20` },
  { id: 'I2-purse', title: 'Wallet gold that the ledger does not explain (gold != sum of the ledger\'s gold)',
    sql: `select w.user_id, w.gold, coalesce(l.moved, 0) as ledger, w.gold - coalesce(l.moved, 0) as off
      from public.account_wallet w left join (select user_id, sum(gold)::bigint as moved from public.player_ledger group by 1) l on l.user_id = w.user_id
      where w.gold <> coalesce(l.moved, 0) limit 20` },
  { id: 'I3-session-time', title: 'A hunt whose journalled time is not the time its clock moved (time paid twice or lost)',
    sql: `select h.id, h.user_id, h.slot, h.hunt_id, j.ms as journalled, floor(extract(epoch from h.settled_to - h.hunt_from) * 1000)::bigint as moved
      from public.hunt_sessions h
      join (select session_id, sum((meta->>'ms')::bigint) as ms from public.player_ledger where kind = 'combat' and intent = 'accrue' group by 1) j on j.session_id = h.id
      where j.ms <> floor(extract(epoch from h.settled_to - h.hunt_from) * 1000)::bigint limit 20` },
  { id: 'I3-session-tally', title: 'A hunt tally (kills, coins) that its ledger rows disagree with',
    sql: `select h.id, h.user_id, h.slot, t.kills, t.coins, l.kills as lkills, l.coins as lcoins
      from public.hunt_sessions h join public.hunt_session_tally t on t.session_id = h.id
      join (select session_id, sum(case when kind <> 'hunt' and jsonb_typeof(meta->'kills') = 'number' then (meta->>'kills')::int else 0 end) as kills,
                   sum(case when kind <> 'hunt' then gold else 0 end) as coins from public.player_ledger where session_id is not null group by 1) l on l.session_id = h.id
      where coalesce(t.kills, 0) <> l.kills or coalesce(t.coins, 0) <> l.coins limit 20` },
  { id: 'I4-two-hunts', title: 'A hero with more than one open hunt',
    sql: `select user_id, slot, count(*) from public.hunt_sessions where ended_at is null group by 1, 2 having count(*) > 1 limit 20` },
  { id: 'I4-two-parties', title: 'A hero seated in more than one open party',
    sql: `select m.user_id, m.slot, count(*) from public.hunt_party_members m join public.hunt_parties p on p.id = m.party_id
      where p.closed_at is null group by 1, 2 having count(*) > 1 limit 20` },
  { id: 'I4-party-size', title: 'An open party past its size, or with two heroes in one seat',
    sql: `select p.id, p.max_size, count(*) as members, count(distinct m.seat) as seats from public.hunt_parties p join public.hunt_party_members m on m.party_id = p.id
      where p.closed_at is null group by 1, 2 having count(*) > greatest(p.max_size, 4) or count(*) <> count(distinct m.seat) limit 20` },
  { id: 'I4-party-split', title: 'An open party whose hunting members are in different hunt instances',
    sql: `select p.id, count(distinct s.instance_id) as instances from public.hunt_parties p join public.hunt_party_members m on m.party_id = p.id
      join public.hunt_sessions s on s.user_id = m.user_id and s.slot = m.slot and s.ended_at is null
      where p.closed_at is null group by 1 having count(distinct s.instance_id) > 1 limit 20` },
  { id: 'I4-empty-party', title: 'An open party with no members',
    sql: `select p.id, p.created_at from public.hunt_parties p where p.closed_at is null and not exists (select 1 from public.hunt_party_members m where m.party_id = p.id) limit 20` },
  { id: 'I5-stuck-hunt', title: 'An open hunt that stopped settling (more than 10 minutes behind the server clock after a wait)',
    sql: `select id, user_id, slot, hunt_id, settled_to, now() - settled_to as behind from public.hunt_sessions
      where ended_at is null and settled_to < now() - interval '10 minutes' limit 20` },
  { id: 'I5-endless-hunt', title: 'A hunt open more than a whole game day (every stop reason should have ended it)',
    sql: `select id, user_id, slot, hunt_id, entered_at from public.hunt_sessions where ended_at is null and hunt_from < now() - interval '26 hours' limit 20` },
  { id: 'I5-stuck-job', title: 'A town job past its end by more than an hour and never settled',
    sql: `select id, user_id, slot, recipe, ends_at from public.trade_jobs where settled_at is null and ends_at < now() - interval '1 hour' limit 20` },
  { id: 'I5-orphan-instance', title: 'An open hunt whose instance is missing',
    sql: `select s.id, s.user_id, s.slot from public.hunt_sessions s left join public.hunt_instances i on i.id = s.instance_id
      where s.ended_at is null and s.instance_id is not null and i.id is null limit 20` },
];

/** Every check: [{ id, title, rows }] (rows empty = green). A check that fails to run is itself a finding (the schema moved). */
export async function checkAll(db) {
  const out = [];
  for (const c of CHECKS) {
    try { out.push({ id: c.id, title: c.title, rows: (await db.query(c.sql)).rows }); }
    catch (e) { out.push({ id: c.id, title: c.title, rows: [], broken: String(e.message).split('\n')[0] }); }
  }
  return out;
}

/** Each hero's Level XP and Level, for the "progress went down" check between days. */
export async function progressOf(db) {
  const { rows } = await db.query(`select user_id || ':' || slot as k, level_xp from public.player_state`);
  return new Map(rows.map((r) => [r.k, Number(r.level_xp) || 0]));
}

/** Deaths by hero since `sinceIso` (a death may take Level XP: RD-Q3). */
export async function deathsSince(db, sinceIso) {
  /* the death rows themselves (kind combat, intent death: the one place Level XP falls, hr_hunt_apply_member), by their own instant;
     a session's tally misses a death whose session a day turn moved past the day's start (2026-12-12 run: 1 hero-day of 20) */
  const { rows } = await db.query(`select user_id || ':' || slot as k, count(*)::int as d from public.player_ledger
    where kind = 'combat' and intent = 'death' and at >= $1::timestamptz group by 1`, [sinceIso]).catch(() => ({ rows: [] }));
  return new Map(rows.map((r) => [r.k, Number(r.d) || 0]));
}

/** The day's economy: gold, items, Market and the database's size. */
export async function economy(db) {
  const one = async (sql) => { try { return (await db.query(sql)).rows[0] || {}; } catch (e) { return { error: String(e.message).split('\n')[0] }; } };
  const many = async (sql) => { try { return (await db.query(sql)).rows; } catch (e) { return [{ error: String(e.message).split('\n')[0] }]; } };
  return {
    wallet: await one(`select count(*)::int as accounts, coalesce(sum(gold), 0)::bigint as gold, coalesce(round(avg(gold)), 0)::bigint as avg_gold,
      coalesce(percentile_disc(0.5) within group (order by gold), 0)::bigint as median_gold, coalesce(max(gold), 0)::bigint as max_gold, coalesce(sum(gems), 0)::bigint as crowns from public.account_wallet`),
    heroes: await one(`select count(*)::int as heroes from public.player_state`),
    levels: await one(`select count(*)::int as n from public.player_state`),
    items: await one(`select (select coalesce(sum(qty), 0) from public.player_inventory)::bigint as bag_units, (select count(distinct item_id) from public.player_inventory)::int as bag_kinds,
      (select coalesce(sum(qty), 0) from public.account_bank)::bigint as storage_units`),
    topItems: await many(`select item_id, sum(qty)::bigint as units from (select item_id, qty from public.player_inventory union all select item_id, qty from public.account_bank) x
      group by 1 order by 2 desc limit 12`),
    market: await one(`select count(*)::int as listings, coalesce(sum(qty), 0)::bigint as units, coalesce(round(avg(ask_each)), 0)::bigint as avg_ask from public.market_listings where qty > 0`),
    marketSales: await one(`select count(*)::int as sales from public.market_sales`),
    ledger: await one(`select count(*)::bigint as rows, coalesce(sum(case when gold > 0 then gold end), 0)::bigint as gold_in, coalesce(-sum(case when gold < 0 then gold end), 0)::bigint as gold_out from public.player_ledger`),
    goldBy: await many(`select kind || ':' || coalesce(intent, '') as k, sum(gold)::bigint as gold, count(*)::int as n from public.player_ledger where gold <> 0 group by 1 order by abs(sum(gold)) desc limit 14`),
    hunts: await one(`select count(*) filter (where ended_at is null)::int as open, count(*)::int as total from public.hunt_sessions`),
    endReasons: await many(`select coalesce(end_reason, 'open') as reason, count(*)::int as n from public.hunt_sessions group by 1 order by 2 desc limit 12`),
    db: await one(`select pg_database_size(current_database())::bigint as bytes`),
    tables: await many(`select relname as t, n_live_tup::bigint as rows, pg_total_relation_size(relid)::bigint as bytes from pg_stat_user_tables order by pg_total_relation_size(relid) desc limit 10`),
  };
}
