#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/gen-gold-sinks.mjs — GENERATE THE GOLD SINKS' SERVER CATALOGUE.
//
// src/data/gold-sinks.js is the single source of what a sink costs; Postgres must know it to do what only it may: re-quote a
// purchase under the lock, on its own clock. Emitted as hr_sink_rules, one row per sink, a full delete + insert replace.
//
//   Regenerate:  node tools/gen-gold-sinks.mjs
//   Verify:      node tools/gen-gold-sinks.mjs --check     (exit 1 on drift)
//   Selftest:    node tools/gen-gold-sinks.mjs --selftest  (every refusal bites)
//
// REFUSES (throws, nothing written): a sink the design names going missing; a price that is not a whole number; a ladder that
// doesn't climb; a day's cap that isn't its ladder's length; ANY setup slot row (saving a setup is free: redesign direction 9,
// Tyler 2026-11-22, lane/c-company; 1049-setups-free.sql dropped the verb that sold one); a
// powder that sells one of the Hearth's named flames, which are never for sale; an offer on two rows; a row with two prices or
// none; a show that can't fit its own booking; a Crier that takes more than a chat line does.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-3, step "Gold sinks - the rules, the seams, the town's shows, the Crier"):
//  THE GOLD SINKS (Tyler 2026-11-04): every price is a row generated into hr_sink_rules; the shared seams (the title on a chat row and
//  the town label, the hero's colors, the town read's extras) reach a stranger, a later lane's body survives a second apply. Hearth powders,
//  rounds, the Crier and Gold Given: no XP, the climb per account, a refused show charges nothing; TS-NO-METER is the standing guard that
//  no gold ever reaches the Hearthrise meter.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { isMain } from '../tests/_is-main.mjs';
import { SINK_RULES, SHOW_FLAMES, ROUND_OFFER } from '../src/data/gold-sinks.js';
import { FLAMES } from '../src/data/hearth.js';
import { CHAT_LIMITS } from '../src/data/chat-channels.js';
import { TRAINING_SKILLS } from '../src/data/training.js';
import { guardLists } from './lib/whole-list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/* 2027-02-27-gold-sinks-catalogue.generated.sql is APPLIED history (2 free setups). 2027-03-07 re-issued the whole table (3 free, Tyler 2026-11-05);
   2027-04-16 added the house dummy (lane/c-combat-training, Tyler 2026-11-08). This forward file re-issues it without the setup_slot row
   (lane/c-company: saving a setup is free, redesign direction 9), every other row unchanged (1050). This one raises the powders and the rounds behind the switch `round_bonus` (prices_before while it is off) and gives a round its hours of party damage (owner 2026-12-22;
   1629-round-bonus.sql adds the three columns). The next number moves OUT_FILE again. */
export const OUT_FILE = '1630-round-bonus-gold-sinks-catalogue.generated.sql';
const OUT = join(ROOT, 'supabase', 'migrations', OUT_FILE);

const NEEDED = ['powder', 'round', 'crier', 'hero_colors', 'house_dummy'];
/* SAVING A SETUP IS FREE (redesign direction 9, Tyler 2026-11-22): no row may sell one again. */
const NEVER_SOLD = Object.freeze({ setup_slot: 'saving a setup is free (redesign direction 9): no row sells a setup slot' });
const PRICE_MAX = 1000000000;
const whole = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

/** What is wrong with the rows, as sentences. Pure. */
export function problemsOf(rules, ctx = {}) {
  const flames = ctx.flames || FLAMES;
  const lineMax = ctx.lineMax === undefined ? CHAT_LIMITS.bodyMax : ctx.lineMax;
  const out = [];
  for (const id of NEEDED) if (!rules[id]) out.push(`the sink ${id} is missing`);
  for (const [id, why] of Object.entries(NEVER_SOLD)) if (rules[id]) out.push(`${id}: ${why}`);
  const offered = new Set();
  for (const [id, r] of Object.entries(rules)) {
    if (!/^[a-z0-9_]{1,32}$/.test(id)) out.push(`${id} is not a sink id`);
    if (r.scope !== 'account' && r.scope !== 'hero') out.push(`${id}: scope ${r.scope} is neither account nor hero`);
    const ladder = r.prices || [];
    const byLevel = r.priceBase !== undefined || r.pricePerLevel !== undefined;
    if (!!ladder.length === byLevel) out.push(`${id}: needs a ladder or a Level price, exactly one`);
    ladder.forEach((p, i) => {
      if (!whole(p, 1, PRICE_MAX)) out.push(`${id}: ${p} is not a whole price`);
      if (i && !(p > ladder[i - 1])) out.push(`${id}: the ladder must climb, and ${p} follows ${ladder[i - 1]}`);
    });
    if (byLevel && (!whole(r.priceBase, 1, PRICE_MAX) || !whole(r.pricePerLevel, 0, PRICE_MAX))) out.push(`${id}: its Level price is not whole numbers`);
    if (r.perDay !== undefined && !whole(r.perDay, 1, 1000)) out.push(`${id}: perDay ${r.perDay} is not a whole count`);
    if (ladder.length && r.perDay !== undefined && r.perDay !== ladder.length) out.push(`${id}: a ladder of ${ladder.length} with ${r.perDay} a day: the cap and the climb must be one number`);
    for (const offer of r.offers || []) {
      if (!/^[a-z0-9_]{1,32}$/.test(offer)) out.push(`${id}: the offer ${offer} is not an id`);
      if (offered.has(offer)) out.push(`${id}: the offer ${offer} is on two rows`);
      offered.add(offer);
      if (flames[offer]) out.push(`${id}: ${offer} is a named flame, and those are never for sale`);
    }
    if (r.seconds !== undefined) {
      if (!whole(r.seconds, 10, 600)) out.push(`${id}: seconds ${r.seconds} is outside 10 to 600`);
      if (!whole(r.bookS, r.seconds, 3600)) out.push(`${id}: bookS ${r.bookS} can't fit one show`);
      if (!(r.offers || []).length) out.push(`${id}: a show with nothing to name`);
    }
    /* THE LADDER BEFORE THE SWITCH (1629-round-bonus.sql hr_town_sink_price): the same rungs, climbing, never dearer than the one it gives way to */
    const was = r.pricesBefore;
    if (was && (was.length !== ladder.length || was.some((p, i) => !whole(p, 1, ladder[i]) || (i && p <= was[i - 1])))) out.push(`${id}: pricesBefore must climb, one for each rung, none over its price`);
    /* THE HOURS OF PARTY DAMAGE (1629-round-bonus.sql): one for each rung, climbing with its price; 48 h and +10% are the table's own ceilings */
    const hrs = r.bonusHours;
    if ((hrs === undefined) !== (r.bonusPm === undefined)) out.push(`${id}: bonusHours and bonusPm go together`);
    if (hrs && (hrs.length !== ladder.length || hrs.some((h, i) => !whole(h, 1, 48) || (i && h <= hrs[i - 1])))) out.push(`${id}: its bonus hours must climb, one for each rung`);
    if (r.bonusPm !== undefined && !whole(r.bonusPm, 1001, 1100)) out.push(`${id}: bonusPm ${r.bonusPm} is outside 1001 to 1100`);
    if (r.perMinute !== undefined && !whole(r.perMinute, 1, 600)) out.push(`${id}: perMinute ${r.perMinute} is not a whole count`);
    if (r.gapS !== undefined && !whole(r.gapS, 1, 3600)) out.push(`${id}: gapS ${r.gapS} is not a whole count`);
    if (r.minLevel !== undefined && !whole(r.minLevel, 1, 10000)) out.push(`${id}: minLevel ${r.minLevel} is not a Level`);
    if (r.maxLetters !== undefined && !whole(r.maxLetters, 1, lineMax)) out.push(`${id}: ${r.maxLetters} letters is more than a chat line takes`);
  }
  /* what the World and the window can draw is what the server may sell */
  for (const offer of (rules.powder && rules.powder.offers) || []) if (!(ctx.showFlames || SHOW_FLAMES)[offer]) out.push(`powder: ${offer} has no flame to draw (SHOW_FLAMES)`);
  if (rules.round && !(rules.round.offers || []).includes(ROUND_OFFER)) out.push(`round: its offer is not ${ROUND_OFFER}`);
  /* THE HOUSE DUMMY (src/data/training.js): one account ladder, a rung for each skill a hero can train, and nothing else. */
  const dummy = rules.house_dummy;
  const skills = ctx.trainingSkills || TRAINING_SKILLS;
  if (dummy) {
    if (dummy.scope !== 'account') out.push('house_dummy: one dummy an account, so its ladder is the account\'s');
    if (JSON.stringify([...(dummy.offers || [])].sort()) !== JSON.stringify([...skills].sort())) out.push(`house_dummy: its offers are not the trained skills (${skills.join(', ')})`);
    if ((dummy.prices || []).length !== skills.length) out.push(`house_dummy: ${(dummy.prices || []).length} rungs for ${skills.length} trained skills`);
    if (dummy.perDay !== undefined || dummy.free !== undefined) out.push('house_dummy: a one-time unlock has no day cap and no free rung');
  }
  return out;
}

const lit = (s) => "'" + String(s).replace(/'/g, "''") + "'";
const num = (v) => (v === undefined ? 'null' : String(v));
const texts = (a) => (a && a.length ? `array[${a.map(lit).join(', ')}]::text[]` : `'{}'::text[]`);
const bigs = (a) => (a && a.length ? `array[${a.join(', ')}]::bigint[]` : `'{}'::bigint[]`);

export function build(...a) { return guardLists(buildRaw(...a), OUT_FILE); }
function buildRaw(rules = SINK_RULES) {
  const problems = problemsOf(rules);
  if (problems.length) throw new Error('gen-gold-sinks: ' + problems.join('; '));
  const rows = Object.keys(rules).sort().map((id) => {
    const r = rules[id];
    return `  (${lit(id)}, ${lit(r.scope)}, ${texts(r.offers)}, ${bigs(r.prices)}, ${r.free === undefined ? 0 : r.free}, ${num(r.priceBase)}, ${num(r.pricePerLevel)}, ${num(r.perDay)}, ${num(r.seconds)}, ${num(r.bookS)}, ${num(r.gapS)}, ${num(r.minLevel)}, ${num(r.maxLetters)}, ${num(r.perMinute)}, ${r.pricesBefore ? bigs(r.pricesBefore) : 'null'}, ${r.bonusHours ? `array[${r.bonusHours.join(', ')}]::int[]` : 'null'}, ${num(r.bonusPm)})`;
  });
  return `-- ════════════════════════════════════════════════════════════════════════
-- ${OUT_FILE} — WHAT GOLD BUYS BEYOND SUPPLIES: PRICES, CLIMBS, CAPS AND SECONDS.
-- Generated by tools/gen-gold-sinks.mjs from src/data/gold-sinks.js.
--   Any hand edit FAILS \`node tools/gen-gold-sinks.mjs --check\`.
-- A row moves no value: a verb re-quotes from it under its lock, journals kind \`shop\`, and answers quote_changed if the price moved.
-- RLS on, no policy, no client grant: a client reads a quote through a verb's own read. No begin/commit.
-- REVERSIBLE: drop the table with the verbs that read it. ON THE EA SECURITY LIST.
-- ════════════════════════════════════════════════════════════════════════
create table if not exists public.hr_sink_rules (
  sink_id         text primary key check (sink_id ~ '^[a-z0-9_]{1,32}$'),
  scope           text not null check (scope in ('account', 'hero')),
  offers          text[] not null default '{}',
  prices          bigint[] not null default '{}',
  free            int not null default 0 check (free >= 0),
  price_base      bigint check (price_base >= 1),
  price_per_level bigint check (price_per_level >= 0),
  per_day         int check (per_day >= 1),
  seconds         int check (seconds >= 1),
  book_s          int check (book_s >= 1),
  gap_s           int check (gap_s >= 1),
  min_level       int check (min_level >= 1),
  max_letters     int check (max_letters >= 1),
  per_minute      int check (per_minute >= 1),
  check ((cardinality(prices) > 0) <> (price_base is not null))
);
alter table public.hr_sink_rules enable row level security;
revoke all on table public.hr_sink_rules from public, anon, authenticated, service_role;
comment on table public.hr_sink_rules is
  '${OUT_FILE}: one row per gold sink (src/data/gold-sinks.js): the (n+1)th purchase costs prices[n], or price_base + price_per_level x Level. Read only by SECURITY DEFINER verbs.';

delete from public.hr_sink_rules;
insert into public.hr_sink_rules (sink_id, scope, offers, prices, free, price_base, price_per_level, per_day, seconds, book_s, gap_s, min_level, max_letters, per_minute, prices_before, bonus_hours, bonus_pm) values
${rows.join(',\n')};

-- §4 SELF-CHECK: the ladders climb, no row sells a setup slot, nothing sold is a named flame, and no client can write or read the table.
do $$
declare v text;
begin
  select r.sink_id into v from public.hr_sink_rules r
   where exists (select 1 from generate_subscripts(r.prices, 1) i where i > 1 and r.prices[i] <= r.prices[i - 1]) limit 1;
  if v is not null then raise exception 'gold-sinks-catalogue §4: the ladder of % does not climb', v; end if;
  if exists (select 1 from public.hr_sink_rules where sink_id = 'setup_slot') then
    raise exception 'gold-sinks-catalogue §4: a setup slot is for sale, and saving a setup is free'; end if;
  if to_regprocedure('public.hr_setup_slot_buy(integer,bigint,uuid)') is not null then
    raise exception 'gold-sinks-catalogue §4: hr_setup_slot_buy still sells a setup slot (apply 1049-setups-free.sql first)'; end if;
  if (select prices from public.hr_sink_rules where sink_id = 'house_dummy') is distinct from ${bigs(rules.house_dummy.prices)}
     or (select scope from public.hr_sink_rules where sink_id = 'house_dummy') is distinct from 'account'
     or (select offers from public.hr_sink_rules where sink_id = 'house_dummy') is distinct from ${texts(rules.house_dummy.offers)} then
    raise exception 'gold-sinks-catalogue §4: house_dummy is not the account ladder in src/data/gold-sinks.js'; end if;
  select o into v from public.hr_sink_rules r cross join lateral unnest(r.offers) o
   where o in (select n.flame from public.hr_hearth_named n) limit 1;
  if v is not null then raise exception 'gold-sinks-catalogue §4: % is a named flame, and those are never for sale', v; end if;
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'hr_sink_rules') then
    raise exception 'gold-sinks-catalogue §4: a policy opens the table to a client'; end if;
  if has_table_privilege('authenticated', 'public.hr_sink_rules', 'select') or has_table_privilege('anon', 'public.hr_sink_rules', 'select')
     or has_table_privilege('authenticated', 'public.hr_sink_rules', 'insert,update,delete') or has_table_privilege('anon', 'public.hr_sink_rules', 'insert,update,delete') then
    raise exception 'gold-sinks-catalogue §4: a client role holds a grant'; end if;
end $$;
`;
}

function selftest() {
  let bad = 0;
  const clean = problemsOf(SINK_RULES);
  if (clean.length) { console.error('gen-gold-sinks --selftest: the tree is not clean: ' + clean.join('; ')); process.exit(2); }
  const bites = (name, want, rules, ctx) => {
    const hit = problemsOf(rules, ctx).some((p) => p.includes(want));
    console.log(`  ${hit ? 'CAUGHT' : 'MISSED'} ${name}`);
    if (!hit) bad++;
  };
  const R = SINK_RULES;
  const { hero_colors, ...noColors } = R;
  bites('a sink the design names goes missing', 'hero_colors is missing', noColors);
  bites('a ladder that falls', 'must climb', { ...R, round: { ...R.round, prices: [5000, 4000, 20000], bonusHours: undefined, bonusPm: undefined } });
  bites('a fractional price', '2.5 is not a whole price', { ...R, crier: { ...R.crier, prices: [2.5, 2000, 4000, 8000, 16000] } });
  bites('a day cap that is not the climb', 'one number', { ...R, powder: { ...R.powder, perDay: 6 } });
  bites('two prices on one row', 'exactly one', { ...R, hero_colors: { ...R.hero_colors, prices: [100] } });
  bites('no price at all', 'exactly one', { ...R, hero_colors: { scope: 'hero', offers: [] } });
  bites('a setup slot for sale again', 'saving a setup is free', { ...R, setup_slot: { scope: 'hero', offers: [], free: 3, prices: [15000, 40000] } });
  bites('a named flame for sale', 'never for sale', { ...R, powder: { ...R.powder, offers: ['honey', 'borax'] } }, { flames: { honey: {} } });
  bites('a ladder before that is dearer', 'none over its price', { ...R, round: { ...R.round, pricesBefore: [5000, 10000, 70000] } });
  bites('a round whose hours fall', 'must climb, one for each rung', { ...R, round: { ...R.round, bonusHours: [4, 12, 8] } });
  bites('a round with hours and no size', 'go together', { ...R, round: { ...R.round, bonusPm: undefined } });
  bites('a round worth 20% damage', 'outside 1001 to 1100', { ...R, round: { ...R.round, bonusPm: 1200 } });
  bites('an offer on two rows', 'on two rows', { ...R, round: { ...R.round, offers: ['borax'] } });
  bites('a powder with no flame to draw', 'no flame to draw', { ...R, powder: { ...R.powder, offers: ['cinnabar', 'quicklime', 'saltpeter'] } });
  bites('a round the client can not name', 'its offer is not', { ...R, round: { ...R.round, offers: ['toast'] } });
  bites('a show longer than its booking', "can't fit one show", { ...R, round: { ...R.round, bookS: 10 } });
  bites('a Crier line longer than chat takes', 'more than a chat line', { ...R, crier: { ...R.crier, maxLetters: 100000 } });
  bites('a house dummy that misses a trained skill', 'not the trained skills', { ...R, house_dummy: { ...R.house_dummy, offers: ['melee', 'ranged', 'magic'], prices: [150000, 250000, 400000] } });
  bites('a house dummy rung short', 'rungs for', { ...R, house_dummy: { ...R.house_dummy, prices: [150000, 250000, 400000] } });
  bites('a house dummy on a hero ladder', 'one dummy an account', { ...R, house_dummy: { ...R.house_dummy, scope: 'hero' } });
  bites('a house dummy with a day cap', 'one-time unlock', { ...R, house_dummy: { ...R.house_dummy, perDay: 4 } });
  if (bad) { console.error(`gen-gold-sinks --selftest: ${bad} refusal(s) did not bite`); process.exit(1); }
  console.log('gen-gold-sinks --selftest: every refusal bites');
}

if (isMain(import.meta.url)) {
  if (process.argv.includes('--selftest')) selftest();
  else if (process.argv.includes('--check')) {
    const was = await readFile(OUT, 'utf8').catch(() => '');
    if (was.replace(/\r/g, '') !== build()) { console.error(`gen-gold-sinks --check: ${OUT_FILE} is stale; run node tools/gen-gold-sinks.mjs`); process.exit(1); }
    console.log('gen-gold-sinks --check: OK');
  } else {
    await writeFile(OUT, build());
    console.log('gen-gold-sinks: wrote ' + OUT_FILE);
  }
}
