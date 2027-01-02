#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/carry-on.mjs — CARRY ON: ONE PRESS FOR THE ACCOUNT, NO HUNT WITHOUT ONE (lane/c-carry-on; build plan L07; Tyler RULED 27-1, 2026-11-20).
//   supabase/migrations/1024-carry-on.sql, src/session/carry-on-intents.js, src/shell/carry-on.js (the away card and the end card).
//
//   node tests/carry-on.mjs              the guard (the replayed chain, the real engine, the real client modules)
//   node tests/carry-on.mjs --arm=closed one arm
//   node tests/carry-on.mjs --mutate     every planted defect must turn its arm red (--mutant=<part of a name>)
//   node tests/carry-on.mjs --world [--shots DIR]   MANUAL, a real Chromium on tools/qa/local-world.mjs (not a CI arm): two heroes hunt,
//                                        the tab closes, the tick ends both hunts, the player signs back in and presses Play; the
//                                        return card shows Carry on with the server's plan, ONE press sends both back, Storage first
//
// mutant-anchors: supabase/migrations/2730-training-in-town.sql supabase/migrations/1024-carry-on.sql supabase/migrations/2341-carry-on-tally-room.sql supabase/migrations/1025-own-heroes-apart.sql supabase/migrations/1051-company-start.sql src/shell/carry-on.js src/session/carry-on-intents.js src/core/upgrade-pick.js supabase/functions/hr-accrue/company-wear.js supabase/migrations/1106-party-pending-start.sql src/session/party-intents.js supabase/migrations/1107-start-packs-the-bag.sql supabase/migrations/1120-carry-on-company-home.sql src/shell/away-recap.js supabase/migrations/1127-party-start-leaves-away.sql src/data/text/hunts.js supabase/migrations/1132-storage-share.sql supabase/migrations/1197-party-storage-draw.sql supabase/migrations/1912-party-told-before-bold.sql src/shell/go-ask.js supabase/migrations/2130-party-start-rules.sql
// ci-step: db-replay | Carry on - one press for the account, both paths, the refusals, two presses one restart
// ci-run: node tests/carry-on.mjs
// ci-run: node tools/mutant-gate.mjs node tests/carry-on.mjs --mutate
//
//   CO-CLOSED  BOTH PATHS, THE BROWSER CLOSED: four heroes of one account on four different last plans (the Cellar alone; the Thicket with
//              an hours limit; a party of the account's own two on the Cellar) hunt with nobody watching; the world tick's
//              engine ends every hunt on stamina; time passes and NO hunt starts by itself. The account comes back: the plan names all four,
//              each with its share of a Storage short of the four, split by what each bar wants (1132, never in slot order); ONE press puts all four back, each on its
//              own ground, hours and party (one instance for the two), Storage less what they took, one journal row a line taken
//   CO-VIEWED  BOTH PATHS, THE HUNT VIEWED: the real client (CharacterSession, carry-on-intents.js, the end card's press in src/shell/carry-on.js)
//              over the replayed server: a leader of a party the account fills alone watches the hunt end; its card reads "Hunt again, both";
//              the press reads the plan and sends ONE hr_carry_on naming the two slots and the plan's gold; both heroes are read again and
//              each shows its new hunt open
//   CO-REFUSE  a hero that cannot go is named and the others still go: out of stamina (a party member: its leader still goes), a ground
//              outgrown, a hero in another account's party that is not hunting (party_leader); none of them is started or touched
//   CO-IDEM    two presses are one restart: the same key answers its receipt and starts nothing; a new key finds every hero busy
//              (nothing_to_carry_on); a gold figure that is not the plan's refuses quote_changed and moves nothing
//   CO-BLESS   a death that used the ONE Blessing (1063-level-costs.sql): the plan prices it at the hero's Level (the server's price,
//              hours of the wage), the press buys it back through hr_blessing_buy (journalled, the purse less exactly that), the hero blessed
//   CO-LOOT    the hero's loot plan runs first (a sell rule: the stack sold, the purse up) and the hero still goes
//   CO-ROOM    a finished Tally whose pay would fill the bag goes to Storage, and the food the press takes from Storage never fills it: the hero goes, paid
//              and fed (2341-carry-on-tally-room.sql)
//   CO-WORDS   the plan in the player's words: a line a hero, Storage and the store said, a refusal named, no semicolon or dash; a hero
//              whose purse sits at or under its gold reserve is told no store refill comes (QA pass 6)
//   CO-APART   (1093-party-rule.sql: one rule a party, the leader's line; 1111-party-home-together.sql: unsaid, all come home) the account's
//              own two in a party, browser closed: the leader runs out of stamina and the member goes home with it (party_member_left), the
//              leader's line unsaid (its panel reads on) or only its own line off; the leader's line off (The rest hunt on), it hunts on
//   CO-APPLY   a second apply of the press's owners in their order, 1051-company-start.sql, then 1107-start-packs-the-bag.sql and
//              1108-carry-on-keeps-the-leader.sql (each restates hr_carry_on after it), then 1111-party-home-together.sql (which splices
//              1051's hr_company_line_set), 1120-carry-on-company-home.sql (which restates 1051's plan), 1127-storage-first.sql (which
//              restates 1120's plan with the bar's Storage draw) and 1132-storage-share.sql (which restates 1127's plan with one split for the
//              press, and 1024's hr_carry_on_plan), then every later file of the chain that restates a watched body (applyReplay:
//              1152-talents-plan-cache.sql's hr_hero_ground_of), moves no body and no baseline row
// THE COMPANY (lane/c-company FB-6, 1051-company-start.sql; designer D-2, D-11; S-14 a; RD-Q6 a: a company is 1 to 4 heroes):
//   CO-FOUR    FOUR HUNTS FROM ONE PRESS, THE HUNT VIEWED: the real client's away card (src/shell/carry-on.js followCarry, pressCarry) reads the
//              server's plan for the four of CO-CLOSED and sends ONE hr_carry_on; the four hunts open (the party's two as one instance) and
//              every hero's page shows its hunt (CO-CLOSED is the same four with the browser closed)
//   CO-ONE     A COMPANY OF ONE: a new account's one hero with no hunt has nothing to start; its plan's ground (hr_hero_plan_set, the step a
//              recruit or a "Change the plan" takes) is one press away, viewed (the client's press); the hunt runs with the browser closed
//              and ends; the next press goes again
//   CO-DOOR    THE PARTY DOOR WITH A HUNTING HERO: inviting an own hero that is hunting is not refused: it is planned in (pending, the
//              section names the partner, the plan says it joins); the hunt ends with the browser closed; the next press seats it and both
//              go as one party (one instance), and the plan is spent
//   CO-SETUP   EACH GROUND POINTS AT A SETUP: a pointer to a saved Setup is used by the next press (the session plays it, it is the Setup
//              in use); a pointer to no Setup is refused unknown_preset; a ground with no pointer goes on the first Setup
//   CO-DRESS   A TANK WITH NO ARMOR AT THE END CARD IS DRESSED AT THE NEXT START WITH NO PRESS (D-2): its hunt ends with the browser closed,
//              armor waits in its bag; the client's press carries the "Wear upgrades" picks (wearListOf) and the server puts them on through
//              hr_apply's gate; a piece another going own hero holds is passed through Storage; with the line off nothing is sent, the hero
//              goes in what it wears, and "Needs you" says better gear waits
//   CO-LINES   the company's lines, set once for all through the client: "If one falls" all come home ticks every hero's box, the rest
//              hunt on turns them off (S-14 a; 1111: off is said, never unsaid); "Wear upgrades" off reads off in every hero's section and in the plan
//   CO-REGEAR  "EQUIP UPGRADES AND GO BACK IN" (D-2 rule 8): two heroes out hunting, a Platebody found mid-hunt in one bag; the card offers
//              the one press for that hero only; the press leaves (the lap passes with the world tick between the page's reads), the server
//              dresses it (company_wear) and the Start sends it back to the same ground; the other hero's hunt never moves; the page sends
//              exactly leave, wear, plan, Start
//   CO-EQUIP  "EQUIP UPGRADES" ON THE RETURN CARD (played 2026-12-23): two of a party of four hold a Platebody the hunt lets on; the card's press
//              sends one hr_hunt_equip a hero and nothing else, the pieces go on in the hunt, and the four are still in the one they were in
//   CO-REGEAR-PARTY  THE PRESS FOR TWO OF A PARTY OF FOUR (QA pass 16 B, P1: "2 heroes sent out", two more stood in town): under the leader's
//              "All come home" (unsaid or said) and under "The rest hunt on" alike the two's Leave is theirs alone (lane/leave-one-hero):
//              the other two never leave and the two rejoin their hunt, dressed. Then THE BROWSER CLOSED: the next settles
//              keep all four in the party's one instance
//   CO-CONTROLS the three plan controls through the real client (src/session/company-intents.js): the plan's ground (the next Start goes
//              there), the ground's Setup (Go as starts on it; a Setup never saved is refused), the leader pinned and unpinned (the shield
//              leads again); each answer's envelope is taken with no second read; a forged slot never goes out
//   CO-LEAD    THE LEADER (D-2 2.2): hr_role_rank's order is src/data/hunt-roles.js ROLE_ORDER (one row decides both); at the press a
//              party of own heroes keeps the leader who pressed (1108; an unpin hands it to the front hero), and a pinned leader holds; another account's party is never re-led
//   CO-PENDING THE PENDING SEAT BY EVERY DOOR (1106-party-pending-start.sql; QA local world: Bryn invites the hunting Wren, "Wren joins at
//              the next Start", Bryn's Enter with party goes alone and Wren never joined). Bryn's Enter with party while Wren hunts goes
//              alone and Wren stays planned. BROWSER CLOSED (the world tick ends the hunts), then the next press: Enter with party takes
//              both (one instance); after the minute sweep closed the party of one, Bryn's plain Enter, or the alert's Hunt again
//              (hr_hunt_restart), forms it and takes both; with Bryn's party still hunting, Wren's own Enter walks her into it; each
//              spends the plan. THE HUNT VIEWED: the real client's inviteOwn
//              and startPartyHunt, and both heroes' pages show the hunt after
//   CO-CARRY   EVERY START PACKS WHAT THE HERO'S OWN ENTER PACKS (1107-start-packs-the-bag.sql; QA local world: recruits seated in town went
//              out on "Hunt again, all four" with their food and a ranger's arrows left in the bag). THE CLASS: every server door that
//              opens a hunt packs hr_hunt_saved_bag (Enter alone takes the client's packFor). BROWSER CLOSED: two heroes home from the
//              Cellar (one on an empty bag), two recruits that never hunted, all four seated; the One Start, Enter with party and the
//              alert's Hunt again (a hunt that carried nothing) each pack every hunt supply each hero holds, whole (the oracle is
//              src/shell/hunt-list.js packFor). THE HUNT VIEWED: the real client's end card and Hunt again; every page shows that hunt bag
//   CO-HOME    A COMPANY THAT CAME HOME TOGETHER GOES BACK TOGETHER (1120-carry-on-company-home.sql; QA pass 13: the leader's Leave brought four
//              home, one Carry on sent three and "Wrenna: unchanged" stood in town). BROWSER CLOSED: the leader's or a member's Leave is that
//              hero's alone under All come home (lane/leave-one-hero); home together at her instant (a 40 s and a 35 min hunt), the leader's stamina, a death: the plan sends four, the card names four, one press opens
//              four in the party's instance, hero 0 leading. A stop of one hero alone stands (The rest hunt on, then another's cascade), a hero
//              that cannot go is named, a company that stays leaves its leaver in town, another account's leader is waited for. THE HUNT
//              VIEWED: the real client's Leave is hers alone; then stamps, card and press; the card comes 60 min after the last stamp whatever the hunt's length
//   CO-AWAY    ONE RULE FOR A SEAT THAT IS AWAY, BY BOTH DOORS (1127-party-start-leaves-away.sql; QA pass 15 B: Enter with party answered "Nobody
//              went in. Corwenna is away." where Carry on had gone without her). BROWSER CLOSED: Wren leads Marlow (another account, page
//              closed); Wren's two bought blocks read whole after a day idle; Enter with party walks Wren into the party's instance and names
//              Marlow in `left`, untouched on the same seat clock; the world tick settles Wren alone to her stamina end; Carry on does the same;
//              unseen past the keep the sweep drops Marlow and Wren hunts on (the hunt viewed: tests/party-ui.mjs UI-AWAY)
//   CO-SHOWN   THE RISK SHOWN (1912-party-told-before-bold.sql): a Carry on into a friend's running hunt goes on the Risk the page showed or a lower one, or stays in
//              town: shown Steady and the hunt on Bold by then, the press is refused with the plan as it is and the card asks; a press that names no Risk goes
//              back only into the run it came out of, a hunt nobody dies in, or on a Bold of its own
//   CO-SAFE    ANOTHER PLAYER'S PRESS (Security review 2026-12-22 of S-189): never past the friend's own Leave or a block, never into a hunt that can
//              kill a hero that plays no such hunt, never a stranger's to lead, never a lead kept by a press that sent nobody, never a higher Risk; it is
//              signed on the hero it sent, and every seat hears a new leader.
//   CO-FRIENDS CARRY ON TAKES THE FRIEND (1588-carry-on-with-friends.sql; play report 2026-12-22: "Go without Robin Vale" every day). Wren (two
//              heroes) leads Marlow, another account. Here: Wren's press sends all three into one hunt and the plan said so. Away: named, left
//              with the seat, and Marlow's own Carry on joins the running hunt. No stamina: named, nobody is held back. Wren away: Marlow's
//              Carry on takes the lead and goes; Wren here: it waits for the leader. BROWSER CLOSED: the tick ends each hunt with nobody
//              watching. VIEWED: the away card's own press names Marlow and takes all three
//
// Exit: 0 green · 1 red · 2 harness.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { bootReplay, chainFiles } from './schema-replay.mjs';
import { ownHeroSlots } from './_slots.mjs';
import { evenOracle, claimOracle, claimIn } from './party-storage-draw.mjs';

const H = (await import('./hunt-sessions-settle.mjs')).HARNESS;
const { one, q } = H;
const ROOT = H.ROOT;
/* The press's owners, in apply order: 1051 writes the company's functions, 1107 restates hr_carry_on, 1120 the plan after it and 1127 the plan
   again with the bar's Storage draw (a retry runs all). */
const FILES = ['1051-company-start.sql', '1107-start-packs-the-bag.sql', '1108-carry-on-keeps-the-leader.sql', '1111-party-home-together.sql', '1120-carry-on-company-home.sql',
  '1127-storage-first.sql'];
const CELLAR = 'mill_cellar', THICKET = 'meadowbrook_thicket', FOOD = 'cooked_shrimp';
/* a ground a small hero stays on till its food or stamina is gone: the Cellar walks its heroes out at Level 5, a lone one before that (2026-12-25) */
const SEWER = 'millrace_sewer';
/* CO-CLOSED's Storage: short of what the four heroes' bars claim, so the press splits it evenly (1132-storage-share.sql, 1197-party-storage-draw.sql) */
const STOCK = 20;
const [A, B] = H.UIDS;
const idem = () => crypto.randomUUID();
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const asUser = (db, uid) => db.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid]);
/* One call as a player: its rate counters cleared (a fixture presses faster than a hand), then the claim put back. */
async function as(db, uid, sql, params) {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await asUser(db, uid);
  try { return await one(db, sql, params); } finally { await asUser(db, ''); }
}
const plan = (db, uid, slots = null) => as(db, uid, 'select public.hr_carry_on_plan($1::int[])', [slots]);
const press = (db, uid, gold, slots = null, key = idem()) => as(db, uid, 'select public.hr_carry_on($1::int[], $2::bigint, $3::uuid)', [slots, gold, key]);
const openOf = async (db, uid) => (await q(db, `select slot, hunt_id, hours_limit, instance_id, preset from public.hunt_sessions
  where user_id = $1 and ended_at is null order by slot`, [uid]));
const bankOf = async (db, uid) => Number(await one(db, 'select coalesce((select qty from public.account_bank where user_id = $1 and item_id = $2), 0)::text', [uid, FOOD]));
const nowMs = async (db) => Number(await one(db, 'select floor(extract(epoch from now()) * 1000)::text'));
/* A trade job running for `slot` through the real verb at the server's quote: the first recipe it quotes, its inputs in Storage. The
   recipe, or null when none would start. */
const tradeJobOf = async (db, uid, slot) => {
  await db.query(`insert into public.account_bank (user_id, item_id, qty) select distinct $1::uuid, e.key, 5000 from public.hr_trade_recipes r, jsonb_object_keys(r.inputs) e(key)
                  on conflict (user_id, item_id) do update set qty = 5000`, [uid]);
  for (const { recipe } of await q(db, 'select recipe from public.hr_trade_recipes order by band, recipe')) {
    const quote = await one(db, 'select public.hr_trade_job_quote($1, $2, $3, 1)', [uid, slot, recipe]);
    if (!quote || quote.ok !== true) continue;
    const r = await as(db, uid, 'select public.hr_trade_job_start($1, $2, 1, $3::bigint, $4::uuid)', [slot, recipe, quote.fee, idem()]);
    if (r && r.ok === true) return recipe;
  }
  return null;
};
/* What Carry on's card asks of Storage for each hero (hr_hunt_draw_wants: since 1197-party-storage-draw.sql the hero's even share, the
   number its door draws), and each hero's claim inputs (its hunt's worth, the fill mark, its bag: party-storage-draw.mjs claimIn), keyed by
   slot, read from the server. */
const wantsAt = async (db, uid, slots) => {
  const out = {};
  for (const s of slots) {
    out[s] = await one(db, `select public.hr_hunt_draw_wants($1, $2, public.hr_stamina_of($1, $2, now()),
      coalesce((select jsonb_object_agg(item_id, least(qty, 100000)) from public.player_inventory where user_id = $1 and slot = $2 and qty > 0), '{}'))`, [uid, s]);
  }
  return out;
};
const claimsAt = async (db, uid, slots, item) => {
  const out = {};
  for (const s of slots) out[s] = claimOracle(await claimIn(db, uid, s, item));
  return out;
};

/* An account's heroes in slots 0..n-1, named, idle, each with `food` of the food; slot 0 owns the account's extra slots as a buyer does. */
const NAMES = { [A]: ['Wren', 'Bryn', 'Tess', 'Dorn'], [B]: ['Marlow'] };
async function heroes(db, M, uid, n, food = 20) {
  await db.query('update public.hr_hunt_config set enabled = true where id');
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query(`insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name`, [uid, NAMES[uid][0]]);
  for (let s = 0; s < n; s++) {
    await asUser(db, uid);
    const c = await one(db, 'select public.hr_create_character($1)', [s]);
    if (!c || c.ok !== true) throw new Error('hero ' + s + ' refused: ' + JSON.stringify(c));
    if (s === 0 && n > 1) await ownHeroSlots((sql, p) => db.query(sql, p), uid, n - 1);
    /* a hero has a name before the game loads it (hr_load: needs_name) */
    const named = await as(db, uid, 'select public.hr_character_name_set($1, $2, $3::uuid)', [s, NAMES[uid][s], idem()]);
    if (!named || named.ok !== true) throw new Error('hero ' + s + ' name refused: ' + JSON.stringify(named));
  }
  await asUser(db, '');
  await db.query("update public.player_state set active_kind = 'idle', active_id = null where user_id = $1", [uid]);
  await db.query('delete from public.player_inventory where user_id = $1', [uid]);
  for (let s = 0; s < n; s++) await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, $4)', [uid, s, FOOD, food]);
}
const levelTo = (db, M, uid, slot, lv) => db.query('update public.player_state set level_xp = $3 where user_id = $1 and slot = $2', [uid, slot, M.XP.charXpForLevel(lv)]);

/* Every open hunt of `uid` arrived `minutes` ago with `staminaMs` of stamina from then: the engine ends each on stamina. */
async function backdate(db, uid, minutes, staminaMs) {
  const t = `date_trunc('second', now() - make_interval(mins => ${Number(minutes)}))`;
  const sids = (await q(db, 'select id, slot, instance_id from public.hunt_sessions where user_id = $1 and ended_at is null', [uid]));
  for (const s of sids) {
    await db.query(`update public.hunt_sessions set entered_at = ${t} - interval '1 minute', hunt_from = ${t}, settled_to = ${t}, next_swing_at = ${t} where id = $1`, [s.id]);
    await db.query(`update public.hunt_instances set settled_to = ${t}, next_swing_at = ${t} where id = $1`, [s.instance_id]);
    await db.query(`update public.player_state set stamina_ms = $3, stamina_at = ${t} where user_id = $1 and slot = $2`, [uid, s.slot, staminaMs]);
  }
}
/* THE WORLD TICK, browser closed: the engine settles every open hunt of `uid` to the database's now, slice by slice, until none is open. */
async function tickUntilHome(db, M, uid, o = {}) {
  const exec = H.makeExec(db);
  const toMs = o.toMs || await nowMs(db);
  for (let pass = 0; pass < 60; pass++) {
    const open = await openOf(db, uid);
    if (!open.length) return;
    /* `o.toMs`: settle every open hunt to that instant and stop there (a hunt with stamina left stays out) */
    if (o.toMs && pass > 0 && (await q(db, `select 1 from public.hunt_sessions h join public.hunt_instances i on i.id = h.instance_id
        where h.user_id = $1 and h.ended_at is null and i.settled_to < to_timestamp($2::double precision / 1000) - interval '2 seconds'`, [uid, toMs])).length === 0) return;
    for (const s of open) {
      /* the REAL grounds (grounds: {} = the engine's own catalogue): the settle harness's default is its fixture Cellar, whose wolves the
         replayed chain's bounds would rightly refuse */
      const p = await M.HS.readHuntSettle({ exec, user: uid, slot: s.slot, grounds: {}, atMs: toMs }, 'tick');
      if (p.answer) continue;
      const out = await M.HS.proposeHuntSettle(p, p.toMs, 0);
      if (!out.out.accrued) continue;
      const res = await M.HS.commitHuntSettle(exec, { ...out.commit, project: null });
      if (!res || res.ok !== true) throw new Error('the tick refused: ' + JSON.stringify(res).slice(0, 300));
    }
    await db.query(`delete from public.hr_rate_counters where bucket = 'apply'`);
  }
  throw new Error('HARNESS: the tick never brought every hero home: ' + JSON.stringify(await openOf(db, uid)));
}
/* Each phase's ended sessions an hour back: a fixture in one transaction enters every session at the same now(). */
const ageEnded = (db, uid) => db.query(`update public.hunt_sessions set entered_at = entered_at - interval '1 hour' where user_id = $1 and ended_at is not null`, [uid]);

/* THE FOUR LAST PLANS: slot 0 the Cellar alone; slot 1 the Thicket for 2 hours (its tier pick left with the tiers, 1072-retire-tier-chain.sql);
   slots 2 and 3 a party of the account's own, on `own`. */
async function fourPlans(db, M, own = CELLAR) {
  await heroes(db, M, A, 4);
  await levelTo(db, M, A, 1, 8);
  const bag = JSON.stringify([{ item: FOOD, qty: 20 }]);
  let r = await as(db, A, `select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)`, [CELLAR, bag, idem()]);
  if (!r || r.ok !== true) throw new Error('slot 0 enter refused: ' + JSON.stringify(r));
  r = await as(db, A, `select public.hr_hunt_enter(1, $1, $2::jsonb, 0, 2, $3::uuid)`, [THICKET, bag, idem()]);
  if (!r || r.ok !== true) throw new Error('slot 1 enter refused: ' + JSON.stringify(r));
  r = await as(db, A, 'select public.hr_hunt_party_invite_own(2, 3, $1::uuid)', [idem()]);
  if (!r || r.ok !== true) throw new Error('own invite refused: ' + JSON.stringify(r));
  r = await as(db, A, 'select public.hr_hunt_party_start(2, $1, $2::uuid)', [own, idem()]);
  if (!r || r.ok !== true) throw new Error('party start refused: ' + JSON.stringify(r));
  const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 2)', [A]);
  await backdate(db, A, 6, 60000);
  return { party };
}
/* Hunted, home on their own, and each hero ate 15 of its 20. */
async function homeHungry(db, M, own = CELLAR) {
  const f = await fourPlans(db, M, own);
  await tickUntilHome(db, M, A);
  /* the close sent what was left to Storage (1970-supplies-home-to-storage.sql): the fixture's stock is 5 in each bag and none there */
  await db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [A, FOOD]);
  await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [A, FOOD]);
  await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) select $1, g, $2, 5 from generate_series(0, 3) g', [A, FOOD]);
  await ageEnded(db, A);
  return f;
}

/* ── CO-CLOSED ─────────────────────────────────────────────────────────── */
async function closedArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const { party } = await homeHungry(db, M, SEWER);   // the party eats there; two in the Cellar eat one Shrimp at most
    const ends = await q(db, `select slot, end_reason from public.hunt_sessions where user_id = $1 order by slot, entered_at`, [A]);
    if (ends.length !== 4 || ends.some((e) => !['stamina', 'party_member_left'].includes(e.end_reason))) bad.push('CO-CLOSED HARNESS: the tick ended ' + JSON.stringify(ends));
    /* time passes with nobody here: the tick settles nothing, the after-hunt sweep starts no hunt */
    await db.query("select public.hr_hunt_after_sweep()").catch(() => null);
    if ((await openOf(db, A)).length) bad.push('CO-CLOSED a hunt started with no press: ' + JSON.stringify(await openOf(db, A)));
    /* 1132-storage-share.sql (QA pass 16: Carry on gave all 150 of Pellam's Cooked Shrimp to Brannoc) and 1197-party-storage-draw.sql (the
       12-11 QA: a party start gave Brenna, whose last hunt ate nothing, none of 292): Storage SHORT of the four is split EVENLY among them,
       each up to its claim, never topped up to each last line in slot order */
    await db.query('insert into public.account_bank (user_id, item_id, qty, updated_at) values ($1, $2, $3, now()) on conflict (user_id, item_id) do update set qty = excluded.qty', [A, FOOD, STOCK]);
    const wants = await wantsAt(db, A, [0, 1, 2, 3]);
    const claims = await claimsAt(db, A, [0, 1, 2, 3], FOOD);
    const share = evenOracle(claims, STOCK);
    const shareOf = (s) => share[s] || 0;
    const p = await plan(db, A);
    const go = (p && p.heroes || []).filter((h) => h.state === 'go');
    const took = (s) => ((p.heroes.find((h) => h.slot === s) || {}).storage || []).reduce((n, l) => n + l.qty, 0);
    if (!p || p.ok !== true || go.length !== 4 || p.go !== 4) bad.push('CO-CLOSED the plan reads ' + JSON.stringify(p));
    else if ([0, 1, 2, 3].reduce((a, s) => a + claims[s], 0) <= STOCK || [0, 1, 2, 3].some((s) => !(claims[s] > 0))) bad.push('CO-CLOSED CONTROL: the claims ' + JSON.stringify(claims) + ' leave Storage unshort');
    else if ([0, 1, 2, 3].some((s) => ((wants[s] || {})[FOOD] || 0) !== shareOf(s))) bad.push('CO-CLOSED the card asks ' + JSON.stringify(wants) + ', want each hero\'s even share ' + JSON.stringify(share));
    else if ([0, 1, 2, 3].some((s) => took(s) !== shareOf(s))) bad.push('CO-CLOSED Storage is not split evenly: ' + JSON.stringify(p.heroes.map((h) => [h.slot, h.storage, h.short])) + ', want ' + JSON.stringify(share));
    /* QA PASS 14 (Brannoc held 22,829 Cooked Shrimp and read "Short: 780"): short is of what the last hunt SPENT (its 20 carried less what
       its close handed back, the hunt_return journal), never of the 20 it carried. Each spent under the 5 it holds: none is short (of the
       20 carried slot 3 read 15). With Storage empty and 1 held, slot 2 is short what it spent less that 1 (of the carried 20 it read 19) */
    const shortOf = (pl, s) => ((pl && pl.heroes || []).find((h) => h.slot === s) || {}).short || [];
    if (p && p.heroes && p.heroes.some((h) => (h.short || []).length)) bad.push('CO-CLOSED short reads of what the last hunt carried: ' + JSON.stringify(p.heroes.map((h) => [h.slot, h.short])));
    const spent2 = 20 - Number(await one(db, "select coalesce(-sum(qty), 0)::int from public.player_ledger where session_id = (select id from public.hunt_sessions where user_id = $1 and slot = 2 order by entered_at desc, id limit 1) and intent = 'hunt_return' and qty < 0", [A]));
    await db.query('delete from public.account_bank where user_id = $1 and item_id = $2', [A, FOOD]);
    await db.query('update public.player_inventory set qty = 1 where user_id = $1 and slot = 2 and item_id = $2', [A, FOOD]);
    const lean = await plan(db, A);
    const s2 = shortOf(lean, 2);
    if (!(spent2 > 1) || s2.length !== 1 || s2[0].item !== FOOD || s2[0].qty !== spent2 - 1) bad.push('CO-CLOSED a hero 1 held short of a hunt that spent ' + spent2 + ' reads ' + JSON.stringify(shortOf(lean, 2)));
    await db.query('insert into public.account_bank (user_id, item_id, qty, updated_at) values ($1, $2, $3, now())', [A, FOOD, STOCK]);
    await db.query('update public.player_inventory set qty = 5 where user_id = $1 and slot = 2 and item_id = $2', [A, FOOD]);
    if (await bankOf(db, A) !== STOCK) bad.push('CO-CLOSED the plan read moved Storage');
    const v = await press(db, A, p ? p.gold : 0);
    const open = await openOf(db, A);
    if (!v || v.ok !== true || v.went !== 4 || open.length !== 4) return bad.concat('CO-CLOSED the press answered ' + JSON.stringify(v) + ', open ' + JSON.stringify(open));
    const at = (s) => open.find((o) => o.slot === s);
    if (at(0).hunt_id !== CELLAR || at(0).hours_limit !== null) bad.push('CO-CLOSED slot 0 went on ' + JSON.stringify(at(0)));
    if (at(1).hunt_id !== THICKET || at(1).hours_limit !== 2) bad.push('CO-CLOSED slot 1 lost its ground or hours: ' + JSON.stringify(at(1)));
    if (at(2).instance_id !== party || at(3).instance_id !== party || at(2).hunt_id !== SEWER) bad.push('CO-CLOSED the party did not go together: ' + JSON.stringify([at(2), at(3), party]));
    const loaded = await q(db, `select h.slot, b.qty_loaded::int as q from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id
                                 where h.user_id = $1 and h.ended_at is null and b.item_id = $2 order by h.slot`, [A, FOOD]);
    if (JSON.stringify(loaded.map((x) => [x.slot, x.q])) !== JSON.stringify([0, 1, 2, 3].map((s) => [s, 5 + shareOf(s)]))) bad.push('CO-CLOSED the bags went out as ' + JSON.stringify(loaded) + ', want each 5 held and its share ' + JSON.stringify(share));
    if (await bankOf(db, A) !== STOCK - [0, 1, 2, 3].reduce((a, s) => a + shareOf(s), 0)) bad.push('CO-CLOSED Storage kept ' + (await bankOf(db, A)) + ', want ' + (STOCK - [0, 1, 2, 3].reduce((a, s) => a + shareOf(s), 0)));
    const rows = Number(await one(db, `select count(*)::text from public.player_ledger where user_id = $1 and kind = 'bank' and intent = 'bank_withdraw' and item_id = $2`, [A, FOOD]));
    const lines = [0, 1, 2, 3].filter((s) => shareOf(s) > 0).length;
    if (rows !== lines) bad.push('CO-CLOSED ' + rows + ' withdraw journal rows, want ' + lines + ' (one a line taken)');
    return bad;
  });
}

/* ── CO-REFUSE ─────────────────────────────────────────────────────────── */
async function refuseArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await homeHungry(db, M);
    /* slot 3 (the party's member) out of stamina; slot 0 at the Cellar's exit Level */
    await db.query('update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1 and slot = 3', [A]);
    const exit = Number(await one(db, 'select ends_at_level::text from public.hr_hunt_grounds where hunt_id = $1', [CELLAR]));
    await levelTo(db, M, A, 0, exit);
    const p = await plan(db, A);
    const why = (s) => (p.heroes.find((h) => h.slot === s) || {}).why;
    if (why(3) !== 'no_stamina' || why(0) !== 'outgrown' || p.go !== 2) bad.push('CO-REFUSE the plan reads ' + JSON.stringify(p.heroes.map((h) => [h.slot, h.state, h.why])));
    const bank0 = await bankOf(db, A), inv0 = await q(db, 'select slot, qty from public.player_inventory where user_id = $1 and item_id = $2 order by slot', [A, FOOD]);
    const v = await press(db, A, p.gold);
    const open = (await openOf(db, A)).map((o) => o.slot);
    if (!v || v.went !== 2 || JSON.stringify(open) !== '[1,2]') bad.push('CO-REFUSE the press answered ' + JSON.stringify(v && v.heroes.map((h) => [h.slot, h.state, h.why])) + ', open ' + JSON.stringify(open));
    const inv1 = await q(db, 'select slot, qty from public.player_inventory where user_id = $1 and item_id = $2 and slot in (0, 3) order by slot', [A, FOOD]);
    if (JSON.stringify(inv1) !== JSON.stringify(inv0.filter((r) => r.slot === 0 || r.slot === 3))) bad.push('CO-REFUSE a hero that stayed had its bag touched: ' + JSON.stringify(inv1));
    if (await bankOf(db, A) !== bank0) bad.push('CO-REFUSE Storage moved with no Storage line planned');
    /* A REFUSAL AT THE DOOR ITSELF (the plan cannot see it: the play cap, lowered to 2 here): the two after the cap are named, their
       steps rolled back (the Storage they would have taken stays), the first two still go */
    await db.query("select public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null", [A]);
    await ageEnded(db, A);
    await levelTo(db, M, A, 0, 1);
    await db.query('update public.player_state set stamina_ms = 3600000, stamina_at = now() where user_id = $1', [A]);
    await db.query('update public.player_inventory set qty = 5 where user_id = $1 and item_id = $2', [A, FOOD]);
    await db.query('insert into public.account_bank (user_id, item_id, qty, updated_at) values ($1, $2, 60, now()) on conflict (user_id, item_id) do update set qty = 60', [A, FOOD]);
    await db.query("update public.hr_hunt_limits set value = 2 where key = 'max_concurrent'");
    const p2 = await plan(db, A);
    const v2 = await press(db, A, p2.gold);
    const open2 = (await openOf(db, A)).map((o) => o.slot);
    const took = (v2 && v2.heroes || []).filter((h) => h.state === 'went').reduce((n, h) => n + (h.storage || []).reduce((a, l) => a + l.qty, 0), 0);
    const named = (v2 && v2.heroes || []).filter((h) => h.state === 'no').map((h) => [h.slot, h.why]);
    if (p2.go !== 4 || !v2 || v2.went !== 2 || open2.length !== 2 || JSON.stringify(named.map((x) => x[1])) !== '["too_many_playing","too_many_playing"]'
        || await bankOf(db, A) !== 60 - took) {
      bad.push('CO-REFUSE at the door: planned ' + (p2 && p2.go) + ', went ' + (v2 && v2.went) + ', open ' + JSON.stringify(open2) + ', named ' + JSON.stringify(named) + ', Storage ' + (await bankOf(db, A)) + ' (want ' + (60 - took) + ')');
    }
    await db.query("update public.hr_hunt_limits set value = 4 where key = 'max_concurrent'");
    await db.query("select public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null", [A]);
    await ageEnded(db, A);
    /* another account's party, not hunting: its leader starts it, never this press */
    await heroes(db, M, B, 1);
    await db.query('update public.player_state set level_xp = 0 where user_id = $1 and slot = 0', [A]);
    let r = await as(db, B, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', [NAMES[A][0], idem()]);
    if (!r || r.ok !== true) return bad.concat('CO-REFUSE HARNESS: the invite answered ' + JSON.stringify(r));
    const inv = await one(db, 'select id from public.hunt_party_invites where to_user = $1 and to_slot = 0 order by created_at desc limit 1', [A]).catch(() => null);
    r = inv ? await as(db, A, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [inv, idem()]) : null;
    if (!r || r.ok !== true) return bad.concat('CO-REFUSE HARNESS: the accept answered ' + JSON.stringify(r));
    const q2 = await plan(db, A, [0]);
    const h0 = q2.heroes[0] || {};
    if (h0.state !== 'no' || h0.why !== 'party_leader' || !h0.detail || h0.detail.leader !== await one(db, 'select public.hr_character_name($1::uuid, 0)', [B])) bad.push('CO-REFUSE a hero in another account\'s party reads ' + JSON.stringify(h0));
    return bad;
  });
}

/* ── CO-IDEM ───────────────────────────────────────────────────────────── */
async function idemArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await homeHungry(db, M);
    const p = await plan(db, A);
    let v = await press(db, A, p.gold + 1);
    if (!v || v.error !== 'quote_changed' || (await openOf(db, A)).length) bad.push('CO-IDEM another gold figure answered ' + JSON.stringify(v && v.error) + ' and opened ' + (await openOf(db, A)).length);
    const key = idem();
    v = await press(db, A, p.gold, null, key);
    const n = Number(await one(db, 'select count(*)::text from public.hunt_sessions where user_id = $1', [A]));
    /* rule 11: the press carries every hero it sent as it left them (`envelopes` by slot); the receipt a same key answers has none */
    const went = (v && Array.isArray(v.heroes) ? v.heroes : []).filter((h) => h.state === 'went').map((h) => String(h.slot));
    const envs = v && v.envelopes && typeof v.envelopes === 'object' ? v.envelopes : {};
    if (!went.length || !went.every((s) => envs[s] && envs[s].state && Number.isInteger(envs[s].version))) bad.push('CO-IDEM the press carried no envelope of a hero it sent: ' + JSON.stringify(Object.keys(envs)) + ' for ' + JSON.stringify(went));
    const receipt = v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'envelopes')) : v;
    const v2 = await press(db, A, p.gold, null, key);
    if (JSON.stringify(v2) !== JSON.stringify(receipt) || Number(await one(db, 'select count(*)::text from public.hunt_sessions where user_id = $1', [A])) !== n) bad.push('CO-IDEM the same key twice started more: ' + JSON.stringify(v2).slice(0, 200));
    const v3 = await press(db, A, p.gold);
    if (!v3 || v3.error !== 'nothing_to_carry_on' || Number(await one(db, 'select count(*)::text from public.hunt_sessions where user_id = $1', [A])) !== n) bad.push('CO-IDEM a second press answered ' + JSON.stringify(v3).slice(0, 200));
    /* ...and says why: each hero is out hunting (busy), never "refused" */
    else if (!v3.plan || v3.plan.heroes.length !== 4 || v3.plan.heroes.some((h) => h.state !== 'busy' || h.why !== 'hunting')) bad.push('CO-IDEM a second press reads the heroes as ' + JSON.stringify(v3.plan && v3.plan.heroes.map((h) => [h.slot, h.state, h.why])));
    return bad;
  });
}

/* ── CO-BLESS ──────────────────────────────────────────────────────────── */
async function blessArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await heroes(db, M, A, 1);
    const lv = 34;
    await levelTo(db, M, A, 0, lv);
    /* the ONE Blessing at the hero's Level, twice over: the first buy and the carry-on's buy back */
    const fund = 2 * Number(await one(db, 'select public.hr_blessing_price(1, $1)::text', [lv]));
    await db.query(`insert into public.account_wallet (user_id, gold) values ($1, $2) on conflict (user_id) do update set gold = excluded.gold`, [A, fund]);
    for (const tier of [1]) {
      const price = Number(await one(db, 'select public.hr_blessing_price($1, $2)::text', [tier, lv]));
      const r = await as(db, A, 'select public.hr_blessing_buy(0, $1, $2, $3::uuid)', [tier, price, idem()]);
      if (!r || r.ok !== true) return ['CO-BLESS HARNESS: the first Blessing ' + tier + ' answered ' + JSON.stringify(r)];
    }
    const r = await as(db, A, `select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)`, [THICKET, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
    if (!r || r.ok !== true) return ['CO-BLESS HARNESS: the enter answered ' + JSON.stringify(r)];
    const sid = r.session.id;
    /* the death the settle priced: its event, the Blessings it used (the settle's own body), the hunt ended died */
    await db.query(`insert into public.hunt_session_events (session_id, user_id, slot, type, at, data) values ($1, $2, 0, 'death', now(), '{}'::jsonb)`, [sid, A]);
    await db.query(`select public.hr_blessing_take($1::uuid, 0, $2::uuid, '[{"melee": 100}]'::jsonb, now())`, [A, sid]);
    await db.query(`select public.hr_hunt_close($1::uuid, 'died', now(), true)`, [sid]);
    await ageEnded(db, A);
    const purse0 = Number(await one(db, 'select public.hr_purse_of($1::uuid)::text', [A]));
    const want = [1].map(async (t) => Number(await one(db, 'select public.hr_blessing_price($1, $2)::text', [t, lv])));
    const prices = await Promise.all(want);
    const p = await plan(db, A);
    const h = p.heroes[0] || {};
    const sum = prices.reduce((a, b) => a + b, 0);
    if (h.state !== 'go' || p.gold !== sum || JSON.stringify((h.bless || []).map((b) => [b.tier, b.price])) !== JSON.stringify(prices.map((x, i) => [i + 1, x]))) bad.push('CO-BLESS the plan reads ' + JSON.stringify(p));
    if (!(sum > 0)) bad.push('CO-BLESS CONTROL: Blessings at Level ' + lv + ' are free (' + sum + ')');
    const buys = () => one(db, `select count(*)::int from public.player_ledger where user_id = $1 and kind = 'shop' and intent like 'blessing_buy:%' and gold < 0`, [A]);
    const rows0 = Number(await buys());
    const v = await press(db, A, p.gold);
    const held = (await q(db, 'select tier from public.player_blessings where user_id = $1 and slot = 0 order by tier', [A])).map((x) => Number(x.tier));
    const purse1 = Number(await one(db, 'select public.hr_purse_of($1::uuid)::text', [A]));
    const rows = Number(await buys()) - rows0;
    if (!v || v.went !== 1 || JSON.stringify(held) !== '[1]' || purse0 - purse1 !== sum || rows !== 1) {
      bad.push('CO-BLESS the press answered ' + JSON.stringify(v && v.heroes) + ', held ' + JSON.stringify(held) + ', purse ' + purse0 + ' -> ' + purse1 + ' (want -' + sum + '), ' + rows + ' journal rows');
    }
    return bad;
  });
}

/* ── CO-LOOT ───────────────────────────────────────────────────────────── */
/* CO-ROOM: neither a finished Tally owing two new kinds nor the hero's own food in Storage keeps it home (2341-carry-on-tally-room.sql). Each case: `free`
   spaces in the bag, the food in the bag or only in Storage, a Tally owed or not, Storage full or not, the ground pointing at another Setup or not
   (since 2580-hunt-loot-to-storage.sql a full bag keeps a hero home only with Storage full too, so the food's rule shows there);
   `stored` is how many of the pay's kinds go to Storage. Played as the press alone, the browser closed. */
const ROOM = [{ free: 1, tally: true, stored: 2 }, { free: 2, tally: true, stored: 1 }, { free: 3, tally: true, stored: 0 }, { free: 1, tally: true, full: true, waits: true },
  { free: 3, tally: true, food: 'storage', stored: 1 }, { free: 2, tally: true, food: 'storage', stored: 2 }, { free: 1, food: 'storage' }, { free: 1, food: 'storage', full: true }, { free: 4, tally: true, setup: true, stored: 2 }];
async function roomArm(db, M) {
  const bad = [];
  for (const c of ROOM) {
    const said = 'CO-ROOM with ' + c.free + ' free' + (c.food ? ', its food in Storage' : '') + (c.tally ? ', a Tally owed' : '') + (c.full ? ', Storage full' : '') + (c.setup ? ', another Setup' : '');
    bad.push(...await H.inTx(db, async () => {
      await heroes(db, M, A, 1);
      await db.query("update public.hr_feature_switches set scope = 'everyone', accounts = '{}' where switch_id = 'tally_daily'");
      for (const n of c.setup ? [0, 1] : []) {
        const p = await as(db, A, 'select public.hr_hunt_preset_save(0, $1, $2, $3::uuid)', [n, 'Kit ' + n, idem()]);
        if (!p || p.ok !== true) return ['CO-ROOM HARNESS: saving a Setup answered ' + JSON.stringify(p)];
      }
      if (c.setup) await as(db, A, 'select public.hr_hunt_preset_apply(0, 0, $1::uuid)', [idem()]);
      const r = await as(db, A, `select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)`, [SEWER, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
      if (!r || r.ok !== true) return ['CO-ROOM HARNESS: the enter answered ' + JSON.stringify(r)];
      /* an account's first hero starts with one ability and no food on the bar (3020-first-hero-bar.sql); the Mill Cellar has the player add it */
      await db.query(`update public.player_action_sets set slots = slots || '[{"id":"food","action":{"type":"consume","id":"cooked_shrimp"},"conditions":[{"metric":"self_hp_pct","op":"lt","value":60}],"join":"and"}]'::jsonb where user_id = $1 and slot = 0`, [A]);
      await db.query(`select public.hr_hunt_close($1::uuid, 'stamina', now(), true)`, [r.session.id]);
      await ageEnded(db, A);
      if (c.setup) await as(db, A, 'select public.hr_ground_setup_set(0, $1, 1, $2::uuid)', [SEWER, idem()]);
      /* the food where the case wants it */
      await db.query('delete from public.player_inventory where user_id = $1 and item_id = $2', [A, FOOD]);
      await db.query('delete from public.account_bank where user_id = $1', [A]);
      if (c.food) await db.query('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 20)', [A, FOOD]);
      else await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 20)', [A, FOOD]);
      await db.query('delete from public.hero_tally_tasks where user_id = $1', [A]);
      if (c.tally) {
        const t = (await db.query(`select t.task_id, d.cache_item from public.hr_tally_today($1) d join public.hr_tally_tasks t using (task_id) where d.cache_item is not null and not t.party order by t.ord limit 1`, [A])).rows[0];
        await db.query(`insert into public.hero_tally (user_id, slot, weight) values ($1, 0, 'light') on conflict (user_id, slot) do update set weight = 'light'`, [A]);
        await db.query('insert into public.hero_tally_tasks (user_id, slot, place, task_id, target) values ($1, 0, 1, $2, 1)', [A, t.task_id]);
        await db.query('update public.hero_tally_tasks set kills = 1, done_at = now() where user_id = $1', [A]);
        if (c.full) await db.query(`insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id <> $2 and i.item_id <> (public.hr_tally_held_pick($1, 0, $3)->>'item')
          and i.item_id <> $4 order by i.item_id limit public.hr_storage_room_cap($1)`, [A, FOOD, t.task_id, t.cache_item]);
      } else if (c.full) await db.query(`insert into public.account_bank (user_id, item_id, qty) select $1, i.item_id, 1 from public.hr_items i where i.item_id <> $2 order by i.item_id
        limit public.hr_storage_room_cap($1)`, [A, FOOD]);
      const store0 = Number(await one(db, 'select count(*)::text from public.account_bank where user_id = $1 and item_id <> $2', [A, FOOD]));
      await db.query(`update public.player_state set bank_cap = $2 + (select count(*) from public.player_inventory where user_id = $1 and slot = 0) where user_id = $1 and slot = 0`, [A, c.free]);
      const p = await plan(db, A);
      if (c.food && !((p.heroes[0] || {}).storage || []).some((l) => l.item === FOOD)) return ['CO-ROOM HARNESS: the plan takes no food from Storage: ' + JSON.stringify(p.heroes[0])];
      if (c.setup && (p.heroes[0] || {}).preset !== 1) return ['CO-ROOM HARNESS: the plan reads no other Setup: ' + JSON.stringify(p.heroes[0])];
      const v = await press(db, A, p.gold), claims = Number(await one(db, 'select count(*)::text from public.hero_tally_claims where user_id = $1', [A]));
      const done = Number(await one(db, 'select count(*)::text from public.hero_tally_tasks where user_id = $1 and done_at is not null', [A]));
      const stored = Number(await one(db, 'select count(*)::text from public.account_bank where user_id = $1 and item_id <> $2', [A, FOOD])) - store0;
      const packed = Number(await one(db, `select coalesce(sum(b.qty_loaded), 0)::text from public.hunt_bag b join public.hunt_sessions h on h.id = b.session_id where h.user_id = $1 and h.ended_at is null and b.item_id = $2`, [A, FOOD]));
      const paid = c.tally && !c.waits ? 1 : 0;
      return v && v.went === 1 && claims === paid && done === (c.waits ? 1 : 0) && stored === (c.stored || 0) && packed > 0 ? []
        : [`${said} the press answered ${JSON.stringify(v && v.heroes)}, ${claims} paid, ${done} still finished, ${stored} of its kinds in Storage, ${packed} food packed`];
    }));
  }
  return bad;
}
async function lootArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await heroes(db, M, A, 1);
    const junk = await one(db, `select v.item_id from public.hr_hunt_vendor_value v where v.unit > 0 and public.hr_loot_plan_refusal(v.item_id, 'sell') is null
                                  and v.item_id <> $1 order by v.unit desc, v.item_id limit 1`, [FOOD]);
    if (!junk) return ['CO-LOOT HARNESS: no sellable item in the catalogue'];
    const unit = Number(await one(db, 'select unit::text from public.hr_hunt_vendor_value where item_id = $1', [junk]));
    const r = await as(db, A, `select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)`, [CELLAR, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
    if (!r || r.ok !== true) return ['CO-LOOT HARNESS: the enter answered ' + JSON.stringify(r)];
    await db.query(`select public.hr_hunt_close($1::uuid, 'stamina', now(), true)`, [r.session.id]);
    await ageEnded(db, A);
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 7)', [A, junk]);
    const lr = await as(db, A, 'select public.hr_loot_rule_set(0, $1, $2, $3::uuid)', [junk, 'sell', idem()]);
    if (!lr || lr.ok !== true) return ['CO-LOOT HARNESS: the rule answered ' + JSON.stringify(lr)];
    const p = await plan(db, A);
    if (!p.heroes[0] || p.heroes[0].loot !== true) bad.push('CO-LOOT the plan does not say the loot plan runs: ' + JSON.stringify(p.heroes[0]));
    const purse0 = Number(await one(db, 'select public.hr_purse_of($1::uuid)::text', [A]));
    const v = await press(db, A, p.gold);
    const left = Number(await one(db, 'select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 0 and item_id = $2), 0)::text', [A, junk]));
    const purse1 = Number(await one(db, 'select public.hr_purse_of($1::uuid)::text', [A]));
    const h = v && v.heroes && v.heroes[0];
    if (!v || v.went !== 1 || left !== 0 || purse1 - purse0 !== 7 * unit || !h || !h.loot_done || h.loot_done.sold !== 7 * unit) {
      bad.push('CO-LOOT the press answered ' + JSON.stringify(h) + ', ' + left + ' left, purse +' + (purse1 - purse0) + ' (want +' + 7 * unit + ')');
    }
    return bad;
  });
}

/* ── CO-VIEWED: the real client over the replayed server ───────────────── */
const CAST = { p_risks: 'jsonb', p_slots: 'int[]', p_gold: 'bigint', p_idem: 'uuid', p_slot: 'int', p_wear: 'jsonb', p_line: 'text', p_value: 'text', p_hunt: 'text',
  p_bag: 'jsonb', p_preset: 'int', p_hours: 'int', p_other_slot: 'int', p_session: 'uuid' };
/* The server link the client holds (src/session/server.js's answer shape), each RPC run as `uid` on the replayed chain. */
function bridge(db, uid) {
  const calls = [];
  const rpc = async (name, args) => {
    calls.push([name, args]);
    if (!/^hr_[a-z0-9_]+$/.test(name)) throw new Error('bridge: ' + name);
    const keys = Object.keys(args || {});
    const sql = 'select public.' + name + '(' + keys.map((k, i) => k + ' => $' + (i + 1) + (CAST[k] ? '::' + CAST[k] : '')).join(', ') + ') as r';
    const vals = keys.map((k) => (CAST[k] === 'jsonb' && args[k] !== null && args[k] !== undefined ? JSON.stringify(args[k]) : args[k]));
    await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
    await asUser(db, uid);
    try { return { ok: true, status: 200, closed: false, body: (await q(db, sql, vals))[0].r }; }
    finally { await asUser(db, ''); }
  };
  /* THE ENGINE'S VERB the company's Start asks (hr-accrue company_wear): parsed as index.ts parses it and run as hr_engine, as the edge runs
     it; every other engine call answers as a dropped network (the session's settle is not this test's subject). */
  const accrue = async (body) => {
    calls.push(['hr-accrue', body]);
    const R = await imp('supabase/functions/hr-accrue/request.js');
    const intent = R.parseIntent(body);
    if (intent.verb !== 'company_wear') return { ok: false, status: 0, closed: false, error: 'network' };
    const CW = await imp('supabase/functions/hr-accrue/company-wear.js');
    await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
    const out = await CW.runCompanyWear({ exec: H.makeExec(db), user: uid, slot: intent.slot, intentId: intent.intentId, slots: intent.slots });
    return { ok: true, status: out.status, closed: false, body: out.body };
  };
  return { calls, rpc, accrue };
}
async function viewedArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const C = await imp('src/session/character-session.js');
    const S = await imp('src/shell/carry-on.js');
    const HS = await imp('src/session/hunt-sections.js');
    await heroes(db, M, A, 2);
    let r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) return ['CO-VIEWED HARNESS: the own invite answered ' + JSON.stringify(r)];
    r = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [CELLAR, idem()]);
    if (!r || r.ok !== true) return ['CO-VIEWED HARNESS: the party start answered ' + JSON.stringify(r)];
    await backdate(db, A, 6, 60000);
    const server = bridge(db, A);
    const timers = { setTimer: () => 0, clearTimer: () => {} };
    const cs0 = new C.CharacterSession({ slot: 0, uid: A, server, ...timers, viewed: true });
    const cs1 = new C.CharacterSession({ slot: 1, uid: A, server, ...timers, viewed: false });
    const account = { server, character: (s) => [cs0, cs1][s] || null, characters: () => [cs0, cs1] };
    await cs0.load(); await cs1.load();
    if (!HS.huntOf(cs0) || HS.huntOf(cs0).ended) {
      const last = server.calls.filter(([n]) => n === 'hr_load').length;
      if (process.env.CO_DEBUG) { const ans = await server.rpc('hr_load', { p_slot: 0 }); console.error('DEBUG', cs0.lastVerdict, JSON.stringify(ans).slice(0, 600)); }
      return ['CO-VIEWED HARNESS: the viewed hero is not hunting: ' + JSON.stringify(HS.huntOf(cs0)) + ' (status ' + cs0.status + ', ' + last + ' reads, sections '
        + JSON.stringify(cs0.record ? Object.keys(cs0.record.data || {}).slice(0, 40) : null) + ', open ' + JSON.stringify(await openOf(db, A)) + ')'];
    }
    /* the hunt ends while the player watches (the hunter's own settle is the engine's; here the tick's), and the page reads it */
    await tickUntilHome(db, M, A);
    await ageEnded(db, A);
    await cs0.load(); await cs1.load();
    if (!HS.huntOf(cs0) || !HS.huntOf(cs0).ended) return ['CO-VIEWED HARNESS: the viewed hunt did not end: ' + JSON.stringify(HS.huntOf(cs0))];
    const ctx = { account, character: cs0, peers: () => [cs0, cs1] };
    const own = S.ownPartyOf(ctx, cs0);
    if (JSON.stringify(own) !== '[0,1]' || S.againAllWords(own ? own.length : 0) !== 'Hunt again, both') bad.push('CO-VIEWED the end card reads ' + JSON.stringify(own) + ' / ' + S.againAllWords(own ? own.length : 0));
    /* CO-MEMBER (playtest 2026-12-07, only the leader could choose): the member's own card has the same party press, and it goes from there */
    const fromMember = S.ownPartyOf(ctx, cs1);
    if (JSON.stringify(fromMember) !== '[0,1]') bad.push('CO-MEMBER the member card reads ' + JSON.stringify(fromMember));
    /* CO-HOME (playtest 2026-12-07, Home moved one hero): Town or Home takes the account's other heroes in the party, never one out hunting */
    const PM = await imp('src/app/party-move.js');
    const hunting = (o) => { const h = HS.huntOf(o); return !!h && !h.ended; };
    const walks = () => PM.partyMovers(cs0, [cs0, cs1], hunting).map((o) => o.slot).join();
    if (walks() !== '1') bad.push('CO-HOME in town together, Home takes ' + JSON.stringify(walks()));
    const sc = { pending: false, msg: '' };
    const before = server.calls.length;
    await S.againAll(ctx, cs1, sc, () => {}, fromMember || [0, 1]);
    const sent = server.calls.slice(before).filter(([n]) => n === 'hr_carry_on');
    if (sent.length !== 1 || JSON.stringify(sent[0][1].p_slots) !== '[0,1]' || sent[0][1].p_gold !== 0 || Object.keys(sent[0][1]).sort().join() !== 'p_gold,p_idem,p_risks,p_slots') bad.push('CO-VIEWED the press sent ' + JSON.stringify(sent));
    const h0 = HS.huntOf(cs0), h1 = HS.huntOf(cs1);
    if (!h0 || h0.ended || !h1 || h1.ended || h0.huntId !== CELLAR) bad.push('CO-VIEWED after the press the page shows ' + JSON.stringify([h0 && [h0.huntId, h0.ended], h1 && [h1.huntId, h1.ended]]) + ' (' + sc.msg + ')');
    if ((await openOf(db, A)).length !== 2) bad.push('CO-VIEWED the server holds ' + (await openOf(db, A)).length + ' open hunts, want 2');
    if (!/sent out/.test(sc.msg)) bad.push('CO-VIEWED the card says ' + JSON.stringify(sc.msg));
    if (walks() !== '') bad.push('CO-HOME a hero out hunting was moved: ' + JSON.stringify(walks()));
    return bad;
  });
}

/* ── CO-WORDS (pure) ───────────────────────────────────────────────────── */
async function wordsArm() {
  const bad = [];
  const S = await imp('src/shell/carry-on.js');
  const I = await imp('src/session/carry-on-intents.js');
  const p = I.planOf({ go: 1, gold: 450, heroes: [
    { slot: 0, state: 'go', name: 'Wren', hunt: THICKET, storage: [{ item: FOOD, qty: 40 }], short: [{ item: FOOD, qty: 5 }], bless: [{ tier: 1, price: 450 }], bless_gold: 450, loot: true, job: 'gather' },
    { slot: 1, state: 'no', name: 'Bryn', why: 'no_stamina' },
    { slot: 2, state: 'no', name: 'Tess', why: 'party_leader', detail: { leader: 'Marlow' } },
    { slot: 3, state: 'parked', name: 'Dorn', why: 'left', hunt: THICKET },
    { slot: 4, state: 'busy', name: 'Ash', why: 'hunting', hunt: CELLAR },
    { slot: 9, state: 'go', name: 'Out of range' }] });
  const lines = S.carryLinesOf(p);
  const txt = lines.map((l) => l.text);
  /* every hero is named, the one out hunting too (QA pass 13: never some sent and one unsaid); an out-of-range one never */
  if (lines.length !== 5 || p.heroes.length !== 5) bad.push('CO-WORDS a hero went unsaid or an out-of-range one got a line: ' + JSON.stringify(txt));
  /* (lane/scale-early-grounds) the Thicket is on the Danger scale: its line says a hunt that goes past Depth 25, and names the ground alone where nobody can die */
  if (!/^Wren: Meadowbrook Thicket\. Takes 40 Cooked Shrimp from Storage\. You're 5 Cooked Shrimp short of what the last hunt used\. Blessings renewed for 450 gp\. Applies loot rules first\. Stops gathering\.$/.test(txt[0] || '')) bad.push('CO-WORDS the go line reads ' + JSON.stringify(txt[0]));
  if (txt[1] !== 'Bryn stays in town: no stamina left.' || txt[2] !== 'Tess is waiting for Marlow, the party leader.' || txt[3] !== 'Dorn stays in town: left the hunt.' || txt[4] !== 'Ash is hunting Mill Cellar.') bad.push('CO-WORDS the other lines read ' + JSON.stringify(txt.slice(1)));
  if (txt.some((s) => /[;—–]/.test(s))) bad.push('CO-WORDS a line has a semicolon or a dash: ' + JSON.stringify(txt));
  /* THE PRESS SAYS WHO STAYS (2026-12-18: "Carry on" sent three of four and said nothing): fewer than are free, the count; a hero out hunting or at a job is not free */
  {
    const at = (go, ...states) => I.planOf({ go, gold: 0, heroes: states.map((state, slot) => ({ slot, state, name: 'H' + slot, hunt: CELLAR })) });
    const said = [S.carryGoWords(at(3, 'go', 'go', 'go', 'no')), S.carryGoWords(at(3, 'go', 'parked', 'go', 'go')), S.carryGoWords(at(4, 'go', 'go', 'go', 'go')),
      S.carryGoWords(at(3, 'go', 'go', 'go', 'busy')), S.carryGoWords(at(3, 'go', 'go', 'go', 'no'), [3]), S.carryGoWords(at(1, 'go')), S.carryGoWords(null)];
    if (said.join('|') !== 'Continue (3 of 4 Heroes)|Continue (3 of 4 Heroes)|Continue|Continue|Continue|Continue|Continue') bad.push('CO-WORDS the press reads ' + JSON.stringify(said));
    const plan = at(3, 'go', 'go', 'go', 'no'), hero = { slot: 0, read: () => undefined };
    const ctx = { character: hero, peers: () => [hero], account: { characters: () => [hero], character: () => null, server: { rpc: async () => ({ ok: true, body: { ok: true, go: 3, gold: 0, heroes: plan.heroes } }) } } };
    await new Promise((done) => S.followCarry(ctx, done, true));
    if (S.carryPressOf(ctx).label !== 'Continue (3 of 4 Heroes)') bad.push('CO-WORDS the card\'s press reads ' + JSON.stringify(S.carryPressOf(ctx)));
    /* ...AND WHERE IT SENDS WHOM (QoL audit 2026-12-18: four heroes sent off, no ground named): one ground once, the one who stays unnamed */
    if (S.carryPressOf(ctx).to !== 'H0, H1 and H2: Mill Cellar' || S.carryToWords(plan) !== 'H0, H1 and H2: Mill Cellar' || S.carryToWords(at(0, 'no', 'busy')) !== '') bad.push('CO-WORDS the card\'s press names no ground: ' + JSON.stringify(S.carryPressOf(ctx)));
  }
  /* a Danger scale ground names no tier (visual pass 2: "The Muster Barrows, Normal."): the line says a hunt past the safe Depths, nothing else */
  const scale = I.planOf({ go: 2, gold: 0, heroes: [
    { slot: 0, state: 'go', name: 'Wren', hunt: 'muster_barrows' }, { slot: 1, state: 'go', name: 'Bryn', hunt: 'muster_barrows' }] });
  /* SAID ONCE: while the press is on offer it names every ground, so a line that says no more than that stands aside; what a trip takes and who stays keep theirs */
  { const all = S.carryLinesOf(scale), bare = I.planOf({ go: 1, gold: 0, heroes: [{ slot: 0, state: 'go', name: 'Hale', hunt: 'mill_cellar' }, { slot: 1, state: 'go', name: 'Yeva', hunt: 'mill_cellar', party: true }, { slot: 2, state: 'no', name: 'Orla', why: 'no_stamina' }, { slot: 3, state: 'no', name: 'Corra', why: 'trade_job_open' }] });
    const kept = S.newsLinesOf(S.carryLinesOf(bare), bare, null, [3]).map((l) => l.slot);
    if (!all.length || JSON.stringify(kept) !== '[1,2]') bad.push('CO-WORDS the press\'s grounds are said twice: ' + JSON.stringify(kept)); }
  const onRisk = S.carryLinesOf(scale, (slot) => (slot === 0 ? { risk: 'bold' } : null)).map((l) => l.text);
  if (onRisk[0] !== 'Wren: The Muster Barrows (Past Depth 25)' || onRisk[1] !== 'Bryn: The Muster Barrows') bad.push('CO-WORDS a scale ground reads ' + JSON.stringify(onRisk));
  /* A PARTY PLAYS ITS LEADER'S DEPTH LIMIT (its stance follows the limit; QA pass 11 B: "Hew: Mosslight Glade (Careful) · With party" inside a Steady party): the leader as the server
     seats it, a pending seat's partner's party, its own outside one; another account's leader's Risk is not here, so no Risk is said */
  {
    const PID = '11111111-1111-4111-8111-111111111111';
    const seatRows = [['Brannoc', 0], ['Fenn', 1], ['Hew', 2]].map(([name, seat]) => ({ seat, name, hunting: false }));
    const who = (slot, name, risk, me, lead = 0) => ({ slot, read: (k) => (k === 'name' ? name : k === 'danger' ? { risk, held: {}, playing: null }
      : k === 'party' && me !== null ? { id: PID, hunt: 'mosslight_glade', max: 4, leader_seat: lead, self_seat: me, members: seatRows } : undefined) });
    const acct = (...all) => ({ characters: () => all, character: (s) => all.find((o) => o.slot === s) || null });
    const B = who(0, 'Brannoc', 'steady', 0), H = who(2, 'Hew', 'careful', 2), U = who(3, 'Ulla', 'bold', null);
    const G = await imp('src/shell/go-ask.js'), MG = 'mosslight_glade';
    const lead = (a, slot, joins) => (G.leadPlays(a, slot, MG, joins || null) || {}).risk;
    const got = [lead(acct(B, H, U), 2), lead(acct(B, H, U), 0), lead(acct(B, H, U), 3), lead(acct(B, H, U), 3, 'Hew'), lead(acct(H, U), 2)];
    if (JSON.stringify(got) !== '["steady","steady","bold","steady",null]') bad.push('CO-WORDS the Risk a seat plays is read off ' + JSON.stringify(got));
    /* the card's own lines, drawn by the real block over plain elements */
    const plan = I.planOf({ go: 3, gold: 0, heroes: [{ slot: 0, state: 'go', name: 'Brannoc', hunt: 'mosslight_glade', party: true }, { slot: 2, state: 'go', name: 'Hew', hunt: 'mosslight_glade', party: true },
      { slot: 3, state: 'go', name: 'Ulla', hunt: 'mosslight_glade' }] });
    const say = (a) => S.carryLinesOf(plan, G.leadPlays.bind(null, a)).map((l) => l.text);
    const own = say(acct(B, H, U)), guest = say(acct(H, U));
    if (own.join('|') !== 'Brannoc: Mosslight Glade. Goes with the party.|Hew: Mosslight Glade. Goes with the party.|Ulla: Mosslight Glade (Past Depth 25)') bad.push('CO-WORDS a party reads ' + JSON.stringify(own));
    if (guest[1] !== 'Hew: Mosslight Glade. Goes with the party.') bad.push('CO-WORDS a guest of another account\'s leader reads ' + JSON.stringify(guest[1]));
    /* THE ASK READS THE SAME RISK (qa11-fixes' report): Fenn, in the first slot, leads nothing and plays Brannoc's Bold, so the press is asked of a death risk, not of
       Fenn's own Steady; two solo heroes on two Risks are two warnings, and the key names them */
    const levelled = (c, level) => Object.assign({}, c, { read: (k) => (k === 'level' ? { xp: 1, level, into: 1, need: 99 } : c.read(k)) });
    const FAR = { hunt: 'krells_hold', state: 'go' }, party = acct(levelled(who(0, 'Fenn', 'steady', 1), 8), levelled(who(1, 'Brannoc', 'bold', 0), 8));
    const ask = G.carryAskOf(party, { heroes: [{ slot: 0, name: 'Fenn', ...FAR }, { slot: 1, name: 'Brannoc', ...FAR }] });
    if (!ask || !/\(death risk\): Fenn \(8\), Brannoc \(8\)/.test(ask.words) || /Steady|steady/.test(ask.key)) bad.push('CO-WORDS the ask of a Bold leader\'s party reads ' + JSON.stringify(ask));
    const solos = acct(levelled(who(0, 'Fenn', 'steady', null), 8), levelled(who(1, 'Brannoc', 'bold', null), 8));
    const two = G.carryAskOf(solos, { heroes: [{ slot: 0, name: 'Fenn', ...FAR }, { slot: 1, name: 'Brannoc', ...FAR }] });
    if (!two || !/\(death risk\): Brannoc \(8\)/.test(two.words) || /\(death risk\): Fenn/.test(two.words) || two.key === ask.key) bad.push('CO-WORDS two solo heroes on two Risks are asked ' + JSON.stringify(two));
    /* THE FRIEND IN THE PARTY (1588-carry-on-with-friends.sql; 2026-12-22: "Go without Robin Vale" every day): the server's plan says each friend's seat. One
       that is ready goes and is named with the ground; one that is away is told on a line, never asked about; one that is here and cannot go is asked about once */
    const NEAR = { hunt: MG, state: 'go' }, mine = acct(levelled(B, 20), levelled(H, 20));
    const withFenn = (f) => I.planOf({ go: 2, gold: 0, heroes: [{ slot: 0, name: 'Brannoc', ...NEAR }, { slot: 2, name: 'Hew', ...NEAR }], friends: [{ name: 'Fenn', seat: 1, with: 0, ...f }] });
    const stay = G.carryAskOf(mine, withFenn({ go: false, why: 'no_stamina' }));
    const told = [{ go: true }, { go: false, why: 'away' }, { go: false, why: 'no_stamina' }, { go: false, why: 'busy' }].map((f) => S.newsLinesOf(S.carryLinesOf(withFenn(f)), withFenn(f)).map((l) => l.text).join('|'));
    if (S.carryToWords(withFenn({ go: true })) !== 'Brannoc, Fenn and Hew: Mosslight Glade' || S.carryToWords(withFenn({ go: false, why: 'away' })) !== 'Brannoc and Hew: Mosslight Glade')
      bad.push('CO-WORDS the press names the friend as ' + JSON.stringify([S.carryToWords(withFenn({ go: true })), S.carryToWords(withFenn({ go: false, why: 'away' }))]));
    const beside = (f) => { const p = withFenn(f); p.heroes[0].party = true; return S.newsLinesOf(S.carryLinesOf(p), p).filter((l) => l.slot === 0).length; };
    if (beside({ go: true }) !== 0 || beside({ go: false, why: 'away' }) !== 1) bad.push('CO-WORDS the hero beside a friend who goes is named twice: ' + JSON.stringify([beside({ go: true }), beside({ go: false, why: 'away' })]));
    if (told.join('; ') !== '; Fenn stays in town: player away.; Fenn stays in town: no stamina left.; Fenn stays in town') bad.push('CO-WORDS the friend\'s line reads ' + JSON.stringify(told));
    if (!stay || stay.words !== 'Fenn stays in town. Press again to go.' || G.askedPressWords(stay) !== 'Go without Fenn' || !/:without:Fenn$/.test(stay.key)) bad.push('CO-WORDS a Carry on that leaves a friend in town asks ' + JSON.stringify(stay));
    const none = [G.carryAskOf(mine, withFenn({ go: true })), G.carryAskOf(mine, withFenn({ go: false, why: 'away' })), G.carryAskOf(mine, { heroes: [{ slot: 0, name: 'Brannoc', ...NEAR }] })];
    if (none.some(Boolean)) bad.push('CO-WORDS a friend who goes, one who is away or a party with none is asked about: ' + JSON.stringify(none));
    /* a pending seat joins its partner's party: the ask reads that party's Risk */
    const pend = G.carryAskOf(acct(levelled(who(0, 'Ulla', 'steady', null), 8), levelled(who(1, 'Brannoc', 'bold', 0), 8)), { heroes: [{ slot: 0, name: 'Ulla', joins: 'Brannoc', ...FAR }] });
    if (!pend || !/\(death risk\): Ulla \(8\)/.test(pend.words)) bad.push('CO-WORDS a pending seat\'s ask reads ' + JSON.stringify(pend));
    /* A HUNT THE PARTY HAS OPEN THERE PLAYS ITS OWN RISK (QA pass 12: a party's line named the plan while its open hunt played another): the open hunt's, off an own
       hero in it, for its members and its leader alike; another ground's hunt is no answer, and where only another account's heroes hunt on nothing is said */
    const inHunt = (c, hunt) => Object.assign({}, c, { read: (k) => (k === 'danger' ? { risk: 'careful', held: {}, playing: { hunt, from: 'bold', risk: 'steady', start: 9, step: 9, cool: 0 } } : c.read(k)) });
    const Bo = who(0, 'Brannoc', 'bold', 0), Fe = who(1, 'Fenn', 'careful', 1);
    const back = (a, slots) => S.carryLinesOf(I.planOf({ go: slots.length, gold: 0, heroes: slots.map((slot) => ({ slot, state: 'go', name: slot ? 'Fenn' : 'Brannoc', hunt: MG, party: true })) }), G.leadPlays.bind(null, a)).map((l) => l.text).join('|');
    const seen = [back(acct(Bo, inHunt(Fe, MG)), [0]), back(acct(inHunt(Bo, MG), Fe), [1]), back(acct(Bo, inHunt(Fe, 'wickstead')), [0])];
    if (seen.join('; ') !== 'Brannoc: Mosslight Glade. Goes with the party.; Fenn: Mosslight Glade. Goes with the party.; Brannoc: Mosslight Glade (Past Depth 25). Goes with the party.') bad.push('CO-WORDS a hunt open there reads ' + JSON.stringify(seen));
    const guests = Object.assign({}, Bo, { read: (k) => (k === 'party' ? Object.assign({}, Bo.read('party'), { members: seatRows.map((s) => Object.assign({}, s, { hunting: s.seat === 2 })) }) : Bo.read(k)) });
    if (back(acct(guests), [0]) !== 'Brannoc: Mosslight Glade. Goes with the party.') bad.push('CO-WORDS a guest\'s open hunt reads ' + JSON.stringify(back(acct(guests), [0])));
    const askOpen = G.carryAskOf(acct(levelled(inHunt(Bo, 'krells_hold'), 8), levelled(Fe, 8)), { heroes: [{ slot: 1, name: 'Fenn', ...FAR }] });
    if (!askOpen || /death risk/.test(askOpen.words)) bad.push('CO-WORDS the ask of a hunt settled to Steady reads ' + JSON.stringify(askOpen));
  }
  /* THE STORE STOPS AT THE GOLD TO KEEP (QA pass 6: "Short: 49 Cooked Shrimp (store refills in the hunt)" over a purse of 20,000 with
     100,000 to keep): the hero whose reserve stops the store is told no refill comes; a hero it does not stop keeps the refill line */
  /* ONLY A LINE THE STORE SELLS IS REFILLED (designer 2026-12-02, QA pass 6: the store sells Salted Shrimp, never Cooked Shrimp): the
     crafted line above promises nothing; a store line does, unless the reserve stops the store */
  if (/the store (?:sells|won't sell) more/i.test(txt[0] || '')) bad.push('CO-WORDS a crafted short line promises a store refill: ' + JSON.stringify(txt[0]));
  const mixed = I.planOf({ go: 1, gold: 0, heroes: [
    { slot: 0, state: 'go', name: 'Wren', hunt: CELLAR, short: [{ item: FOOD, qty: 5 }, { item: 'salted_shrimp', qty: 3 }] }] });
  const store = S.carryLinesOf(mixed, null, () => null)[0].text;
  if (!/\. You're 5 Cooked Shrimp and 3 Salted Shrimp short of what the last hunt used\. During the hunt the store only sells Salted Shrimp\.$/.test(store)) bad.push('CO-WORDS a store line lost its refill: ' + JSON.stringify(store));
  const kept = S.carryLinesOf(mixed, null, (slot) => (slot === 0 ? 100000 : null))[0].text;
  if (!/\. You're 5 Cooked Shrimp and 3 Salted Shrimp short of what the last hunt used\. The Gold Reserve of 100,000 gp stops further purchases\.$/.test(kept)
      || /store refills in the hunt/i.test(kept)) bad.push('CO-WORDS a hero the reserve stops reads ' + JSON.stringify(kept));
  if (S.againAllWords(2) !== 'Hunt again, both' || S.againAllWords(3) !== 'Hunt again, all three' || S.againAllWords(4) !== 'Hunt again, all four') bad.push('CO-WORDS the end card reads ' + [2, 3, 4].map(S.againAllWords).join(' / '));
  /* NEWCOMER AUDIT 2026-12-11 #5: "Hunt again, all four" re-used Bold unsaid and a Level 8 tank died; the press names the Risk its party goes
     on, its leader's, on a Danger scale ground, and nothing off the scale */
  {
    const PID = '0e1d2c3b-4a59-4687-9a6b-5c4d3e2f1a01', scale = 'muster_barrows';
    const heroAt = (seat) => ({ slot: seat, status: 'ready', read: (k) => (k === 'party' ? { id: PID, leader_seat: 0, self_seat: seat, members: [0, 1].map((n) => ({ seat: n, name: 'H' + n })) }
      : k === 'danger' ? { risk: seat === 0 ? 'bold' : 'careful', held: {}, playing: null } : k === 'now' ? '2026-12-11T10:00:00Z' : undefined) });
    const two = [heroAt(0), heroAt(1)], ctx = { account: { characters: () => two } };
    const said = [S.againAllWords(4, S.againRiskOf(ctx, two[1], scale)), S.againAllWords(2, S.againRiskOf(ctx, two[1], 'boss_room_off_scale'))];
    const src = readFileSync(new URL('../src/shell/windows/hunt-summary.js', import.meta.url), 'utf8');
    if (said[0] !== 'Hunt again, all four (Past Depth 25)' || said[1] !== 'Hunt again, both' || !/againAllWords\(own\.length, againRiskOf\(ctx, cs, again\.hunt\)\)/.test(src))
      bad.push('CO-WORDS the party\'s Hunt Again names no Risk: ' + JSON.stringify(said));
  }
  /* THE BILL STILL STANDS ON SCREEN (QA pass 9 F1's sweep): Hunt again says the Blessing bill once and the next press pays it, but a bill whose words left
     the line (an earlier hunt picked, a newer answer) was never given, so the next press says it again and sends nothing */
  {
    const asked = [];
    const acct = { characters: () => [], character: () => null, server: { rpc: async (name) => { asked.push(name); return { ok: true, body: { ok: true, go: 1, gold: 450, heroes: [{ slot: 0, state: 'go', name: 'Wren', hunt: THICKET, bless: [{ tier: 1, price: 450 }], bless_gold: 450 }] } }; } } };
    const hero = { slot: 0, status: 'open', read: () => undefined, async load() {}, async resync() {} }, sc = { pending: false, msg: '' };
    const press = () => S.againAll({ account: acct, character: hero, peers: () => [hero] }, hero, sc, () => {}, [0, 1]);
    const paid = () => asked.filter((n) => n === 'hr_carry_on').length;
    await press();
    if (!/^Bless Again — 450 gp\. Press again to go\.$/.test(sc.msg) || paid()) bad.push('CO-WORDS the first press of Hunt Again reads ' + JSON.stringify(sc.msg) + ' and sent ' + JSON.stringify(asked));
    sc.msg = '';
    await press();
    if (paid() || !/Press again to go\.$/.test(sc.msg)) bad.push('CO-WORDS a bill that left the screen was paid on one press: ' + JSON.stringify(asked));
    await press();
    if (paid() !== 1) bad.push('CO-WORDS the press under the standing bill sent ' + JSON.stringify(asked));
  }
  /* A HUNT THAT WOULD END AT ONCE IS ASKED ABOUT (played 2026-12-23: with no food and 250 gp the four's own Hunt Again went unasked and was home 10 s later): under
     the new interface the press says it first, once; a hero with food in the bag, or gold over its reserve, is never asked */
  {
    const store = [{ id: 'salted_shrimp', kind: 'heal', heals: 30, price: 3 }], had = globalThis.document;
    const hero = (gold, floor, item, stamina = 3600000) => ({ slot: 0, status: 'open', async load() {}, async resync() {}, read: (k) => ({ state: { gold, gold_v: 1 }, inventory: { [FOOD]: 9 }, stamina: { ms: stamina, max_ms: 43200000, hunting: false },
      hunt_settings: { preset: 0, role: 'tank', discipline: 'melee', gold_floor: floor, store, slots: [{ id: 'eat', action: { type: 'consume', id: item }, ...(item === FOOD ? { count: 9 } : {}) }] } })[k] });
    const ask = async (h, beside = []) => {
      const sent = [], sc = { pending: false, msg: '' };
      const acct = { characters: () => [h], character: (s) => (s === 0 ? h : null), server: { rpc: async (name) => { sent.push(name); return { ok: true, body: { ok: true, go: 1, gold: 0, heroes: [{ slot: 0, state: 'go', name: 'Wren', hunt: THICKET }, ...beside] } }; } } };
      const press = () => S.againAll({ account: acct, character: h, peers: () => [h] }, h, sc, () => {}, [0]), went = () => sent.filter((n) => n === 'hr_carry_on').length;
      await press();
      const first = [sc.msg, went()];
      await press();
      return [...first, went()];
    };
    try {
      globalThis.document = { documentElement: { getAttribute: () => 'iron', dataset: { ui: 'iron' } } };
      const dry = await ask(hero(250, 300, 'salted_shrimp')), own = await ask(hero(250, 300, FOOD)), rich = await ask(hero(301, 300, 'salted_shrimp'));
      if (!/^No supplies can be bought below the 300 gp Gold Reserve\. .*\.$/.test(dry[0]) || /Press again/.test(dry[0]) || dry[1] || dry[2] !== 1) bad.push('CO-DRY Hunt Again with nothing to eat and no gold: ' + JSON.stringify(dry));
      if (/Gold Reserve/.test(own[0] + rich[0]) || own[1] !== 1 || rich[1] !== 1) bad.push('CO-DRY a party that can eat is asked first: ' + JSON.stringify([own, rich]));
      /* ...a hero whose Stamina reads 0m is said first too, before its food (review 2026-12-23: the party was home 10 s later); one minute is enough to go */
      const tired = await ask(hero(301, 300, FOOD, 59999)), both = await ask(hero(250, 300, 'salted_shrimp', 0)), minute = await ask(hero(301, 300, FOOD, 60000));
      if (!/^\S.* ran out of stamina\.$/.test(tired[0]) || tired[1] || tired[2] !== 1) bad.push('CO-DRY Hunt Again with no Stamina left: ' + JSON.stringify(tired));
      if (!/ ran out of stamina\. No supplies can be bought below /.test(both[0]) || /stamina/i.test(minute[0]) || minute[1] !== 1) bad.push('CO-DRY Stamina beside food, or a minute of it: ' + JSON.stringify([both, minute]));
      /* ...and a companion it would leave at the Training Yard is said first; one that hunts elsewhere is not in training */
      const yard = await ask(hero(301, 300, 'salted_shrimp'), [{ slot: 1, state: 'busy', name: 'Nim', why: 'training', hunt: 'training_yard_magic' }, { slot: 2, state: 'busy', name: 'Oren', hunt: THICKET }]);
      if (yard[0] !== 'Nim is training.' || yard[1] || yard[2] !== 1) bad.push('CO-YARD Hunt Again without a companion in training: ' + JSON.stringify(yard));
    } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
  }
  /* NO HERO GOES, AND WHY (played 2026-12-23: a party home from the world boss's room pressed Hunt again in town and read "Every hero is busy, so
     there's nothing to carry on."): one reason for all is said as it is, more than one names each hero */
  for (const [whys, want] of [[['world_boss_only', 'world_boss_only'], /^Enter from the World Boss panel$/], [['no_stamina', 'world_boss_only'], /^Wren stays in town: [^.]+\. Fenn stays in town: enter from the World Boss panel\.$/]]) {
    const asked = [];
    const none = { go: 0, gold: 0, heroes: whys.map((why, slot) => ({ slot, state: 'no', why, name: ['Wren', 'Fenn'][slot], hunt: 'mill_pond' })) };
    const acct = { characters: () => [], character: () => null, server: { rpc: async (name) => { asked.push(name); return { ok: true, body: name === 'hr_carry_on_plan'
      ? { ok: true, ...none } : { ok: false, error: 'nothing_to_carry_on', plan: none } }; } } };
    const hero = { slot: 0, status: 'open', read: () => undefined, async load() {}, async resync() {} }, sc = { pending: false, msg: '' };
    await S.againAll({ account: acct, character: hero, peers: () => [hero] }, hero, sc, () => {}, [0, 1]);
    if (!want.test(sc.msg)) bad.push('CO-WORDS Hunt Again with no hero to send reads ' + JSON.stringify(sc.msg) + ' after ' + JSON.stringify(asked));
  }
  /* A HUNT THAT WOULD END AT ONCE IS ASKED ABOUT (played 2026-12-23: Hunt again with no food and 250 gp, or with a hero out of Stamina, went unasked and was home
     10 s later): the press says it first, once; a hero with food in the bag, or gold over what it keeps, is never asked */
  {
    const store = [{ id: 'salted_shrimp', kind: 'heal', heals: 30, price: 3 }];
    const hero = (gold, floor, item, stamina = 3600000) => ({ slot: 0, status: 'open', async load() {}, async resync() {}, read: (k) => ({ state: { gold, gold_v: 1 }, inventory: { [FOOD]: 9 }, stamina: { ms: stamina, max_ms: 43200000, hunting: false },
      hunt_settings: { preset: 0, role: 'tank', discipline: 'melee', gold_floor: floor, store, slots: [{ id: 'eat', action: { type: 'consume', id: item }, ...(item === FOOD ? { count: 9 } : {}) }] } })[k] });
    const ask = async (h, beside = []) => {
      const sent = [], sc = { pending: false, msg: '' };
      const acct = { characters: () => [h], character: (n) => (n === 0 ? h : null), server: { rpc: async (name) => { sent.push(name); return { ok: true, body: { ok: true, go: 1, gold: 0, heroes: [{ slot: 0, state: 'go', name: 'Wren', hunt: THICKET }, ...beside] } }; } } };
      const press = () => S.againAll({ account: acct, character: h, peers: () => [h] }, h, sc, () => {}, [0]), went = () => sent.filter((n) => n === 'hr_carry_on').length;
      await press();
      const first = [sc.msg, went()];
      await press();
      return [...first, went()];
    };
    const dry = await ask(hero(250, 300, 'salted_shrimp')), own = await ask(hero(250, 300, FOOD)), rich = await ask(hero(301, 300, 'salted_shrimp'));
    if (!/^Gold: 250 gp\. .*300 gp, .* Press again to go\.$/.test(dry[0]) || dry[1] || dry[2] !== 1) bad.push('CO-DRY Hunt Again with nothing to eat and no gold: ' + JSON.stringify(dry));
    if (/Press again/.test(own[0] + rich[0]) || own[1] !== 1 || rich[1] !== 1) bad.push('CO-DRY a hero that can eat is asked first: ' + JSON.stringify([own, rich]));
    const tired = await ask(hero(301, 300, FOOD, 59999)), both = await ask(hero(250, 300, 'salted_shrimp', 0)), minute = await ask(hero(301, 300, FOOD, 60000));
    if (!/^\S.* ran out of stamina\. Press again to go\.$/.test(tired[0]) || tired[1] || tired[2] !== 1) bad.push('CO-DRY Hunt Again with no Stamina left: ' + JSON.stringify(tired));
    /* ...and a companion it would leave at the Training Yard is said first; one that hunts elsewhere is not in training */
    const yard = await ask(hero(301, 300, FOOD), [{ slot: 1, state: 'busy', name: 'Nim', why: 'training', hunt: 'training_yard_magic' }, { slot: 2, state: 'busy', name: 'Oren', hunt: THICKET }]);
    if (yard[0] !== 'Nim is training. Press again to go.' || yard[1] || yard[2] !== 1) bad.push('CO-YARD Hunt Again without a companion in training: ' + JSON.stringify(yard));
    if (!/ ran out of stamina\. Gold: 250 gp\. /.test(both[0]) || /Press again/.test(minute[0]) || minute[1] !== 1) bad.push('CO-DRY Stamina beside food, or a minute of it: ' + JSON.stringify([both, minute]));
  }
  if (I.scopeOf([1, 1]) !== undefined || I.scopeOf([6]) !== undefined || JSON.stringify(I.scopeOf([3, 0])) !== '[0,3]' || I.scopeOf(null) !== null) bad.push('CO-WORDS the scope rule lets a bad slot list through');
  return bad;
}

/* ── CO-APPLY ──────────────────────────────────────────────────────────── */
/* The bodies CO-APPLY watches: the press, its plan and every helper the company's files write. */
const APPLY_WATCHED = ['hr_carry_on', 'hr_carry_on_plan', 'hr_carry_on_plan_of', 'hr_carry_on_scope_ok', 'hr_carry_on_wear_ok', 'hr_company_line_set',
  'hr_company_falls_of', 'hr_party_leave_together_of',
  'hr_hero_plan_set', 'hr_ground_setup_set', 'hr_party_lead_set', 'hr_party_seat_own', 'hr_company_view', 'hr_company_seat_pending', 'hr_carry_on_home_with',
  'hr_party_lead_of', 'hr_role_rank', 'hr_hero_ground_of', 'hr_tally_take_on_entry', 'hr_company_wear_apply'];
/* The named owners, then 1130-lever-sweep.sql (it restates hr_company_line_set and hr_party_leave_together_of: the line held to the seed
   horizon) and 1132-storage-share.sql after them. */
const APPLY_OWNERS = [...FILES, '1130-lever-sweep.sql', '1132-storage-share.sql'];
/** The replay: the owners, then every file the chain applies AFTER them that restates a watched body (`create or replace function
    public.<watched>(`), in the chain's order, as a retry of the staged tail lays it again over theirs. A hand-kept list went stale the day
    1152-talents-plan-cache.sql restated 1051's hr_hero_ground_of in PL/pgSQL (CO-APPLY red on main 7489b59756: the replay's 1051 put the
    SQL body back and nothing laid 1152's again). An owner the chain does not apply is a harness fault, never a shorter replay. */
/* A LATER FILE A NEWER ONE SUPERSEDED: it cannot be laid on the chain end, because a newer file dropped what its own body or self-check reads,
   so the replay lays only its watched bodies (layOf), the part of it no newer file restated. Named with its cause, never a shorter replay. */
const SUPERSEDED = Object.freeze({
  /* 1219-one-hunt-road-pick.sql (one kind of hunt, 2026-12-12) drops hr_road_grounds.party and solo_from and restates hr_road_pick and
     hr_keep_going_ground without them; 1186's §4 reads g.party, and laid again it would put the old two-overload pick back */
  '1186-keep-going.sql': '1219-one-hunt-road-pick.sql',
  /* 1360-talents-one-route.sql splices hr_talent_spend_plan (its journal counts a plan without its `order`), which 1130 pins at its own image;
     1130's two watched bodies (hr_company_line_set, hr_party_leave_together_of) are still its own */
  '1130-lever-sweep.sql': '1360-talents-one-route.sql',
  /* 1420-tally-lesson-free.sql restates hr_tally_claim whole (the lesson's ordinal 0), which 1203 pins at its own image; 1203's two watched
     bodies (hr_tally_take_on_entry, hr_carry_on) are still its own */
  '1203-tally-own-take.sql': '1420-tally-lesson-free.sql',
  /* 1687-job-then-train.sql restates hr_hunt_enter_for whole (a party hero trains on its own instance), which 1127 pins at its listed images;
     1127's watched body (hr_carry_on_plan_of) is still its own */
  '1127-storage-first.sql': '1687-job-then-train.sql',
  /* 1197-party-storage-draw.sql drops hr_hunt_draw_items(jsonb), which 1132's §0 requires (it stood only while 1127 was laid whole and made it
     again); 1132's watched bodies are still its own */
  '1132-storage-share.sql': '1197-party-storage-draw.sql',
  /* 1684-invites-closed.sql restates hr_party_invite_core whole, and 1707 splices that image; laid whole, 1238 would put its own older one back
     under 1707. 1238's watched body (hr_party_seat_own) is still its own */
  '1238-party-join-with.sql': '1684-invites-closed.sql',
  /* 1946-talent-roads.sql restates hr_talent_spent for the new Talents and drops the plan's own table, which 1152 pins and reads; 1152's watched
     body (hr_hero_ground_of) is still its own */
  '1152-talents-plan-cache.sql': '1946-talent-roads.sql',
});
/** What a retry lays of file `f`: the whole file, or for a SUPERSEDED one (its superseder in the chain) only its watched function bodies, the
    part that is still its own (each `create or replace function public.<watched>(... $fn$ ... $fn$;`, then its hr_client_rpc_baseline rows).
    Throws when a superseded file names none. */
export function layOf(f) {
  const text = readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n');
  if (!Object.hasOwn(SUPERSEDED, f)) return text;
  const body = new RegExp(`create\\s+or\\s+replace\\s+function\\s+public\\.(?:${APPLY_WATCHED.join('|')})\\s*\\([\\s\\S]*?\\$fn\\$[\\s\\S]*?\\$fn\\$\\s*;`, 'gi');
  /* ...and its client-surface rows (an `update`/`delete`/`insert` on hr_client_rpc_baseline: 1186 appends its line's note), which CO-APPLY's snapshot reads */
  const rows = /(?:update\s+public\.hr_client_rpc_baseline|(?:delete\s+from|insert\s+into)\s+public\.hr_client_rpc_baseline)[\s\S]*?;$/gim;   // to the line-ending `;` (a note may hold one)
  const parts = [...(text.match(body) || []), ...(text.match(rows) || [])];
  if (!parts.length) throw new Error('CO-APPLY HARNESS: superseded ' + f + ' lays no watched body');
  return parts.join('\n');
}
/** One function's create statement as file `f` writes it. Throws when the file no longer does. */
function bodyOf(f, fn) {
  const text = readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').replace(/\r\n/g, '\n');
  const m = new RegExp(`create\\s+or\\s+replace\\s+function\\s+public\\.${fn}\\s*\\([\\s\\S]*?\\$fn\\$[\\s\\S]*?\\$fn\\$\\s*;`, 'i').exec(text);
  if (!m) throw new Error('CO-APPLY HARNESS: ' + f + ' no longer restates ' + fn);
  return m[0];
}
/* A later file that refuses to go in before another one, which restates no watched body itself: the retry lays that one first, whole, as a
   retry of the staged tail does (2341 calls the Tally's claim as 2340 left it, and an older file of the replay has just put its own back). */
const NEEDS_FIRST = Object.freeze({ '2341-carry-on-tally-room.sql': '2340-tally-to-storage.sql' });
/* 2730-training-in-town.sql splices lines into bodies older files of the replay restate or pin (hr_party_invite_core, hr_hunt_enter_for): its lines come out first,
   inside the rolled-back transaction, as those files' retries met the bodies before it; 2730, laid last, puts them back. Answers hr_hunt_enter_for as 2730 met it (1687's), which no replayed
   file writes after 1203's goes back for 1127. */
const SPLICED = '2730-training-in-town.sql';
/* The bodies 2730 leaves that a later file writes again, 2730's lines still in them: 2755-imbue-nine.sql the first two, whole; 3186-hearth-spare-bones.sql
   the third, by a splice; 4031-account-item-rules.sql the fourth, whole, its restock lines alone new; 4032-account-gold-reserve.sql the last, whole, its
   reserve the account's. None is watched here. */
const WRITTEN_AGAIN = Object.freeze(['public.hr_imbue_apply(integer,text,text,bigint,uuid)', 'public.hr_flame_temper_settle()', 'public.hr_flame_stoke_set(jsonb,integer,uuid)',
  'public.hr_hunt_preset_apply(integer,integer,uuid)', 'public.hr_hunt_preset_project(uuid,integer,integer)']);
async function unsplice(db, f) {
  const rows = Array.from(readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8').matchAll(/\('(public\.[^']+)',\s+\$o\$([\s\S]*?)\$o\$,\s+\$n\$([\s\S]*?)\$n\$\)/g));
  if (!rows.length) throw new Error('CO-APPLY HARNESS: ' + f + ' holds no spliced lines');
  /* a body a later file wrote again (WRITTEN_AGAIN) is no longer the one `f` leaves, by f's own pin: it stays, and f is laid without it */
  const laid = layOf(f), pins = Array.from(laid.matchAll(/^ *\('(public\.[^']+)', '[0-9a-f]{32}', '([0-9a-f]{32})'\),?\n/gm)), kept = new Set();
  let again = laid;
  for (const [row, sig, post] of pins) {
    const [{ m }] = (await db.query("select md5(replace(prosrc, chr(13), '')) as m from pg_proc where oid = $1::regprocedure", [sig])).rows;
    if (m !== post) { kept.add(sig); again = again.replace(row, () => ''); }
  }
  const other = [...kept].filter((sig) => !WRITTEN_AGAIN.includes(sig));
  if (pins.length < new Set(rows.map((r) => r[1])).size - 1 || other.length) throw new Error('CO-APPLY HARNESS: ' + f + ' leaves ' + pins.length + ' pinned bodies of ' + rows.length + '; written again since: ' + other.join(', '));
  for (const [, sig, was, now] of rows) {
    if (kept.has(sig)) continue;
    const [{ d }] = (await db.query('select pg_get_functiondef($1::regprocedure) as d', [sig])).rows;
    if (d.split(now).length !== 2) throw new Error('CO-APPLY HARNESS: ' + sig + ' does not hold ' + f + "'s lines once");
    await db.exec(d.replace(now, () => was));
  }
  return { again, enter: (await db.query("select pg_get_functiondef('public.hr_hunt_enter_for(uuid,integer,text,jsonb,integer,integer)'::regprocedure) as d")).rows[0].d };
}
const ROOM_LAST = '2580-hunt-loot-to-storage.sql';
export async function applyReplay(owners = APPLY_OWNERS) {
  const chain = (await chainFiles()).map(([f]) => f);
  const at = owners.map((f) => chain.indexOf(f));
  if (at.some((i) => i < 0)) throw new Error('CO-APPLY HARNESS: not in the chain: ' + owners.filter((f, i) => at[i] < 0).join(', '));
  /* ...a splice of the live body counts as a restatement too (1588-carry-on-with-friends.sql reads hr_carry_on and its plan off the catalogue) */
  const restates = new RegExp(`(?:create\\s+(?:or\\s+replace\\s+)?function\\s+|pg_get_functiondef\\('|^-- splices: )public\\.(?:${APPLY_WATCHED.join('|')})\\s*\\(`, 'im');
  const later = chain.slice(Math.max(...at) + 1).filter((f) => restates.test(readFileSync(join(ROOT, 'supabase', 'migrations', f), 'utf8')));
  return [...owners, ...later.flatMap((f) => (Object.hasOwn(NEEDS_FIRST, f) ? [NEEDS_FIRST[f], f] : [f]))];
}
async function applyArm(db) {
  const files = await applyReplay();
  return H.inTx(db, async () => {
    const snap = async () => JSON.stringify([
      await q(db, `select p.oid::regprocedure::text as f, md5(replace(prosrc, chr(13), '')) as m, coalesce(p.proacl::text, '') as acl from pg_proc p
                    where p.proname = any ($1::text[]) order by 1`, [APPLY_WATCHED]),
      await q(db, `select proname, identity_args, grantee, note from public.hr_client_rpc_baseline
                    where proname like 'hr_carry_on%' or proname in ('hr_company_line_set', 'hr_hero_plan_set', 'hr_ground_setup_set', 'hr_party_lead_set') order by 1`)]);
    const before = await snap();
    if (!before.includes('hr_carry_on_plan_of') || !before.includes('hr_company_line_set')) return ['CO-APPLY CONTROL: the functions are not in the chain'];
    /* 1687-job-then-train.sql restated hr_hunt_enter_for whole (a party hero trains) after 1203-tally-own-take.sql, the newest image 1127's §0 accepts:
       1203's own body goes back first, inside the rolled-back transaction, as 1127's retry met it before 1654 */
    /* ...and 1912-party-told-before-bold.sql's two presses, which take one argument more, go, as 1051's and 1107's retries met them before 1912 (hr_hunt_restart is
       1107's own); 1912, laid last, makes both again */
    try { const { again, enter } = await unsplice(db, SPLICED); await db.exec('drop function public.hr_carry_on(integer[],bigint,uuid,jsonb); drop function public.hr_hunt_restart(integer,uuid,uuid,text)');
      await db.exec(bodyOf('1107-start-packs-the-bag.sql', 'hr_hunt_restart'));
      await db.exec("grant execute on function public.hr_hunt_restart(integer,uuid,uuid) to authenticated; update public.hr_client_rpc_baseline set identity_args = 'p_slot integer, p_session uuid, p_idem uuid' where proname = 'hr_hunt_restart'");
      await db.exec(bodyOf('1203-tally-own-take.sql', 'hr_hunt_enter_for'));
      /* 2580-hunt-loot-to-storage.sql spliced the door's room check after 2341, which pins it: its edits come off first and it is laid again last */
      let door = (await db.query("select replace(pg_get_functiondef('public.hr_hunt_enter_check(uuid,integer,text,jsonb,integer,integer,boolean)'::regprocedure), chr(13), '') d")).rows[0].d;
      /* (that one block of 2580 alone: 2672, 2700 and 2785 edit hr_hunt_instance_read after it, so the whole file refuses a third time, as it should) */
      const part = readFileSync(join(ROOT, 'supabase', 'migrations', ROOM_LAST), 'utf8').replace(/\r\n/g, '\n').split(/^(?=do \$mig\$$)/m)
        .find((x) => x.includes("v_sig constant text := 'public.hr_hunt_enter_check("));
      if (!part) throw new Error('CO-APPLY HARNESS: ' + ROOM_LAST + ' no longer splices hr_hunt_enter_check');
      const door2580 = part.slice(0, part.indexOf('end $mig$;') + 'end $mig$;'.length);
      for (const [, was, now] of door2580.matchAll(/\$was\$([\s\S]*?)\$was\$, \$now\$([\s\S]*?)\$now\$/g)) door = door.replace(now, () => was);
      await db.exec(door);
      /* 1912's own check picks a Risk for its party's plan, and reads the hunt's, which 3600-one-depth-rule.sql makes the Depth Limit's: its trigger
         rests and 1911's own reader stands while the older files are laid */
      await db.exec('alter table public.hero_plans disable trigger hr_plan_risk_follows');
      await db.exec(bodyOf('1911-party-hunt-risk.sql', 'hr_party_hunt_risk'));
      /* ...and 2730 after it, on hr_hunt_enter_for as it met it */
      for (const f of files.filter((x) => x !== SPLICED && x !== ROOM_LAST)) await db.exec(layOf(f));
      await db.exec('alter table public.hero_plans enable trigger hr_plan_risk_follows');
      await db.exec(bodyOf('3600-one-depth-rule.sql', 'hr_party_hunt_risk'));
      await db.exec(door2580);
      await db.exec(enter); await db.exec(again); }
    catch (e) { return ['CO-APPLY the second apply RAISED: ' + String(e.message).split('\n')[0]]; }
    const after = await snap();
    if (after === before) return [];
    const [b, a] = [JSON.parse(before)[0], JSON.parse(after)[0]];
    const moved = a.filter((r) => !b.some((x) => x.f === r.f && x.m === r.m && x.acl === r.acl)).map((r) => r.f);
    return ['CO-APPLY the second apply moved a body or a baseline row: ' + (moved.join(', ') || 'a baseline row') + ' (replayed ' + files.join(', ') + ')'];
  });
}

/* ── CO-APART (1093-party-rule.sql, 1111-party-home-together.sql): the account's own heroes end together unless the leader's line says the rest hunt on ── */
async function apartArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const run = async (tick, on) => {   /* tick: the slot whose own line is said, or null; on: All come home (true) or The rest hunt on (false) */
      await db.query('savepoint co_apart');
      try {
        await heroes(db, M, A, 2);
        let r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
        if (!r || r.ok !== true) throw new Error('own invite: ' + JSON.stringify(r));
        if (tick !== null) {
          r = await as(db, A, 'select public.hr_party_leave_together_set($1, $2, $3::uuid)', [tick, on, idem()]);
          if (!r || r.ok !== true) throw new Error('tick: ' + JSON.stringify(r));
        }
        r = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [SEWER, idem()]);
        if (!r || r.ok !== true) throw new Error('party start: ' + JSON.stringify(r));
        await backdate(db, A, 3, 60000);   /* 3 min: the Cellar is outgrown in 3 to 5 (lane/cellar-pace) */
        /* the member has stamina for the whole window, the leader for one minute of it */
        await db.query('update public.player_state set stamina_ms = 3600000 where user_id = $1 and slot = 1', [A]);
        const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [A]);
        const shown = await as(db, A, `select public.hr_state_of($1::uuid, 1)->'party'->'leave_together'`, [A]);
        /* the world tick, the browser closed, to now */
        await tickUntilHome(db, M, A, { toMs: await nowMs(db) });
        const ends = await q(db, 'select slot, end_reason from public.hunt_sessions where user_id = $1 order by slot', [A]);
        return { ends: ends.map((e) => [e.slot, e.end_reason]), shown, said: await one(db, 'select public.hr_party_leave_together_of($1::uuid, 1, $2::uuid)', [A, party]) };
      } finally { await db.query('rollback to savepoint co_apart'); }
    };
    const HOME = '[[0,"stamina"],[1,"party_member_left"]]', APART = '[[0,"stamina"],[1,null]]';
    const unsaid = await run(null);
    if (JSON.stringify(unsaid.ends) !== HOME || unsaid.shown !== true || unsaid.said !== true) {
      bad.push('CO-APART unsaid, the account\'s own member ended ' + JSON.stringify(unsaid.ends) + ' (panel ' + unsaid.shown + '), want it home with its leader');
    }
    /* the member's own line is not the party's rule: off, the opposite of the unsaid leader's line */
    const own = await run(1, false);
    if (JSON.stringify(own.ends) !== HOME || own.shown !== true || own.said !== true) {
      bad.push('CO-APART a member line off, the member ended ' + JSON.stringify(own.ends) + ' (panel ' + own.shown + '), want it home with its leader');
    }
    /* THE REST HUNT ON, said by the leader: the member hunts on */
    const off = await run(0, false);
    if (JSON.stringify(off.ends) !== APART || off.shown !== false || off.said !== false) {
      bad.push('CO-APART the rest hunt on, the member ended ' + JSON.stringify(off.ends) + ' (panel ' + off.shown + '), want the leader home on stamina and the member hunting on');
    }
    const ticked = await run(0, true);
    if (JSON.stringify(ticked.ends) !== HOME || ticked.shown !== true) {
      bad.push('CO-APART ticked, the member ended ' + JSON.stringify(ticked.ends) + ' (panel ' + ticked.shown + '), want it home with its leader');
    }
    return bad;
  });
}

/* ── THE COMPANY (1051-company-start.sql) ───────────────────────────────── */
/* An equip as the engine's equip intent lands it (hr_apply under hr_engine). */
async function equipVia(db, uid, slot, delta) {
  const v = await one(db, 'select version from public.player_state where user_id = $1 and slot = $2', [uid, slot]);
  const [row] = await H.makeExec(db)('select public.hr_apply($1::uuid, $2::int, $3::bigint, $4::uuid, $5::text::jsonb) as r',
    [uid, slot, v, idem(), JSON.stringify({ equip: delta, journal: { kind: 'equip', intent: 'equip' } })]);
  return row && row.r;
}
/* The real client over the replayed server: one CharacterSession a hero, the account's read of them, each loaded. */
async function clientOf(db, uid, slots) {
  const C = await imp('src/session/character-session.js');
  const server = bridge(db, uid);
  const timers = { setTimer: () => 0, clearTimer: () => {} };
  const list = slots.map((s, i) => new C.CharacterSession({ slot: s, uid, server, ...timers, viewed: i === 0 }));
  const account = { server, character: (s) => list.find((c) => c.slot === s) || null, characters: () => list };
  for (const cs of list) await cs.load();
  return { server, list, account, ctx: { account, character: list[0], peers: () => list } };
}
/* The away card's plan as its controller reads it (followCarry), awaited. */
async function cardPlan(S, ctx) {
  S.followCarry(ctx, () => {}, true);
  for (let i = 0; i < 400 && !S.carryPlanFor(ctx); i++) await new Promise((r) => setImmediate(r));
  return S.carryPlanFor(ctx);
}
export const homeAll = async (db, uid) => {
  await db.query("select public.hr_hunt_close(h.id, 'stamina', now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null", [uid]);
  await ageEnded(db, uid);
};

/* ── CO-FOUR: four hunts from one press, the hunt viewed (the away card's own press) ── */
async function fourArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const { party } = await homeHungry(db, M);
    await db.query('insert into public.account_bank (user_id, item_id, qty, updated_at) values ($1, $2, 40, now()) on conflict (user_id, item_id) do update set qty = 40', [A, FOOD]);
    const S = await imp('src/shell/carry-on.js');
    const HS = await imp('src/session/hunt-sections.js');
    const { server, list, ctx } = await clientOf(db, A, [0, 1, 2, 3]);
    const plan = await cardPlan(S, ctx);
    if (!plan || plan.go !== 4) return ['CO-FOUR the card read the plan ' + JSON.stringify(plan)];
    const before = server.calls.length;
    let dismissed = null;
    await S.pressCarry(ctx, () => {}, (slots) => { dismissed = slots; });
    const sent = server.calls.slice(before).filter(([n]) => n === 'hr_carry_on');
    if (sent.length !== 1 || sent[0][1].p_slots !== null) bad.push('CO-FOUR the card sent ' + JSON.stringify(sent.map((c) => c[1])));
    const open = await openOf(db, A);
    const at = (s) => open.find((o) => o.slot === s) || {};
    if (open.length !== 4 || at(2).instance_id !== party || at(3).instance_id !== party) bad.push('CO-FOUR the server holds ' + JSON.stringify(open));
    const shown = list.map((cs) => { const h = HS.huntOf(cs); return h && !h.ended ? h.huntId : null; });
    if (shown.some((h) => !h)) bad.push('CO-FOUR a hero\'s page does not show its hunt: ' + JSON.stringify(shown));
    if (JSON.stringify((dismissed || []).slice().sort()) !== '[0,1,2,3]') bad.push('CO-FOUR the card read ' + JSON.stringify(dismissed) + ' as gone');
    return bad;
  });
}

/* ── CO-ONE: a company of one, viewed then closed ── */
async function oneArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await heroes(db, M, A, 1);
    const p0 = await plan(db, A);
    if (!p0 || p0.ok !== true || p0.go !== 0 || p0.heroes.length !== 0) bad.push('CO-ONE a hero with no hunt and no plan reads ' + JSON.stringify(p0));
    const r = await as(db, A, 'select public.hr_hero_plan_set(0, $1, $2::uuid)', [CELLAR, idem()]);
    if (!r || r.ok !== true) return bad.concat('CO-ONE the plan ground answered ' + JSON.stringify(r));
    /* VIEWED: the client's press on the plan the server reads */
    const I = await imp('src/session/carry-on-intents.js');
    const { list, account } = await clientOf(db, A, [0]);
    const read = await I.carryOnPlan(account, list[0], null);
    const h = read.ok && read.plan.heroes[0];
    if (!h || h.state !== 'go' || h.hunt !== CELLAR) bad.push('CO-ONE the client read the plan ' + JSON.stringify(read));
    const v = await I.carryOn(account, list[0], read.ok ? read.plan.gold : 0, null, [], null);
    const open = await openOf(db, A);
    if (!v || v.ok !== true || open.length !== 1 || open[0].hunt_id !== CELLAR || open[0].preset !== 0) bad.push('CO-ONE one press for a company of one answered ' + JSON.stringify(v) + ', open ' + JSON.stringify(open));
    /* CLOSED: the hunt runs with nobody watching and ends; the next press goes again, on what it did last */
    await backdate(db, A, 6, 60000);
    await tickUntilHome(db, M, A);
    await ageEnded(db, A);
    if ((await openOf(db, A)).length) bad.push('CO-ONE a hunt started with no press');
    const p1 = await plan(db, A);
    const v1 = await press(db, A, p1.gold);
    if (!v1 || v1.went !== 1 || (await openOf(db, A)).length !== 1) bad.push('CO-ONE the next press answered ' + JSON.stringify(v1));
    return bad;
  });
}

/* ── CO-DOOR: the party door with a hunting hero ── */
async function doorArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await heroes(db, M, A, 2);
    let r = await as(db, A, `select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)`, [CELLAR, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
    if (!r || r.ok !== true) return ['CO-DOOR HARNESS: the enter answered ' + JSON.stringify(r)];
    r = await as(db, A, 'select public.hr_hunt_party_invite_own(1, 0, $1::uuid)', [idem()]);
    if (!r || r.ok !== true || r.pending !== true) return bad.concat('CO-DOOR the door with a hunting hero answered ' + JSON.stringify(r));
    const sect = await one(db, `select public.hr_state_of($1::uuid, 0)->'company'`, [A]);
    if (!sect || !sect.joins || sect.joins.slot !== 1) bad.push('CO-DOOR the hunting hero\'s section reads ' + JSON.stringify(sect));
    const p = await plan(db, A);
    const h0 = p.heroes.find((h) => h.slot === 0) || {};
    if (h0.state !== 'busy' || h0.joins !== NAMES[A][1]) bad.push('CO-DOOR the plan reads ' + JSON.stringify(p.heroes));
    /* the hunt ends with the browser closed; the next press seats it beside its partner and both go as one party */
    await backdate(db, A, 6, 60000);
    await tickUntilHome(db, M, A);
    await ageEnded(db, A);
    const p2 = await plan(db, A);
    const v = await press(db, A, p2.gold);
    const open = await openOf(db, A);
    const party0 = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [A]), party1 = await one(db, 'select public.hr_hunt_party_of($1::uuid, 1)', [A]);
    if (!v || v.went !== 2 || open.length !== 2 || !open[0].instance_id || open[0].instance_id !== open[1].instance_id || !party0 || party0 !== party1) {
      bad.push('CO-DOOR the next press answered ' + JSON.stringify(v && v.heroes) + ', open ' + JSON.stringify(open) + ', parties ' + party0 + ' / ' + party1);
    }
    if (await one(db, 'select party_with from public.hero_plans where user_id = $1 and slot = 0', [A]) !== null) bad.push('CO-DOOR the plan\'s seat was not spent');
    return bad;
  });
}

/* ── CO-SETUP: each ground points at one of the hero's Setups ── */
async function setupArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await heroes(db, M, A, 1);
    for (const [n, name] of [[0, 'Plain'], [1, 'Cellar kit']]) {
      const r = await as(db, A, 'select public.hr_hunt_preset_save(0, $1, $2, $3::uuid)', [n, name, idem()]);
      if (!r || r.ok !== true) return ['CO-SETUP HARNESS: saving setup ' + n + ' answered ' + JSON.stringify(r)];
    }
    let r = await as(db, A, 'select public.hr_hunt_preset_apply(0, 0, $1::uuid)', [idem()]);
    r = await as(db, A, `select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)`, [CELLAR, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
    if (!r || r.ok !== true) return ['CO-SETUP HARNESS: the enter answered ' + JSON.stringify(r)];
    await homeAll(db, A);
    r = await as(db, A, 'select public.hr_ground_setup_set(0, $1, 1, $2::uuid)', [CELLAR, idem()]);
    if (!r || r.ok !== true) return ['CO-SETUP the pointer answered ' + JSON.stringify(r)];
    const p = await plan(db, A);
    if ((p.heroes[0] || {}).preset !== 1) bad.push('CO-SETUP the plan reads Setup ' + JSON.stringify(p.heroes[0]));
    const v = await press(db, A, p.gold);
    const open = await openOf(db, A);
    const inUse = Number(await one(db, 'select public.hr_hunt_active_set($1::uuid, 0)', [A]));
    if (!v || v.went !== 1 || !open[0] || open[0].preset !== 1 || inUse !== 1) bad.push('CO-SETUP the press answered ' + JSON.stringify(v && v.heroes) + ', session Setup ' + (open[0] || {}).preset + ', in use ' + inUse);
    r = await as(db, A, 'select public.hr_ground_setup_set(0, $1, 4, $2::uuid)', [CELLAR, idem()]);
    if (!r || r.error !== 'unknown_preset') bad.push('CO-SETUP a pointer to no Setup answered ' + JSON.stringify(r));
    /* THE HERO GOES AS IT STANDS (Tyler 2026-12-25: every Start put the last hunt's hammer back over a scythe): the ground still names Setup 1 and the
       player has gone back to 0 since, so the page's press goes on 0 */
    await homeAll(db, A);
    r = await as(db, A, 'select public.hr_hunt_preset_apply(0, 0, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) return bad.concat('CO-SETUP HARNESS: Setup 0 again answered ' + JSON.stringify(r));
    const I = await imp('src/session/carry-on-intents.js'), { list, account } = await clientOf(db, A, [0]), read = await I.carryOnPlan(account, list[0], null);
    const mine = await I.carryOn(account, list[0], read.ok ? read.plan.gold : 0, null, [], null, read.plan), now = await openOf(db, A), use = Number(await one(db, 'select public.hr_hunt_active_set($1::uuid, 0)', [A]));
    if (!mine.ok || !now[0] || now[0].preset !== 0 || use !== 0) bad.push('CO-SETUP the page\'s press took off what the hero wore: ' + (mine.error || 'ok') + ', session Setup ' + (now[0] || {}).preset + ', in use ' + use);
    /* A LONE HERO'S HUNT AGAIN TOO (2980-hunt-again-worn-bar.sql): the last hunt was on 0, 1 is in use since */
    await homeAll(db, A);
    r = await as(db, A, 'select public.hr_hunt_preset_apply(0, 1, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) return bad.concat('CO-SETUP HARNESS: Setup 1 answered ' + JSON.stringify(r));
    r = await as(db, A, 'select public.hr_hunt_restart(0, $1::uuid, $2::uuid)', [await one(db, 'select id::text from public.hunt_sessions where user_id = $1 order by entered_at desc, id limit 1', [A]), idem()]);
    const again = await openOf(db, A);
    if (!r || r.ok !== true || !again[0] || again[0].preset !== 1) bad.push('CO-SETUP Hunt Again goes on the last hunt\'s bar: ' + JSON.stringify(r && r.error) + ', session Setup ' + (again[0] || {}).preset);
    /* a ground with no pointer goes on the first Setup */
    await homeAll(db, A);
    await db.query('delete from public.hunt_density where user_id = $1 and hunt_id = $2', [A, THICKET]);
    r = await as(db, A, 'select public.hr_hero_plan_set(0, $1, $2::uuid)', [THICKET, idem()]);
    await db.query('update public.hero_plans set updated_at = now() + interval \'1 second\' where user_id = $1 and slot = 0', [A]);
    const p2 = await plan(db, A);
    const h = p2.heroes[0] || {};
    if (h.hunt !== THICKET || h.preset !== 0) bad.push('CO-SETUP a ground with no pointer reads ' + JSON.stringify(h));
    return bad;
  });
}

/* ── CO-DRESS: a tank with no armor at the end card is dressed at the next Start with no press (D-2) ── */
/* THE SERVER PICKS (hr-accrue company_wear, src/core/upgrade-pick.js over hr_state_of; hr_company_wear_apply decides). Three runs:
     viewed    the hunt ended, the page read the bag (the Platebody in it) and pressed
     closed    the hunt ended with the browser closed and the Platebody dropped into the bag AFTER the page last read it: the page never saw
               it, and the server still puts it on (the pick is the server's, not the browser's)
     off       the company's line is off: nothing is sent, the tank goes in what it wears, and Needs you says better gear waits */
async function dressArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const S = await imp('src/shell/carry-on.js');
    const N = await imp('src/shell/needs-you.js');
    const ARMOR = ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt'];
    const run = async (mode) => {
      await db.query('savepoint co_dress');
      try {
        await heroes(db, M, A, 2);
        /* the tank (the starting blade and shield) with no armor at all; its partner wears a Bronze Helm and holds a spare */
        await db.query('delete from public.player_equipment where user_id = $1 and equip_slot = any ($2::text[])', [A, ARMOR]);
        await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 1, $2, 2)', [A, 'bronze_helm']);
        let r = await equipVia(db, A, 1, { helmet: 'bronze_helm' });
        if (!r || r.ok !== true) throw new Error('HARNESS: the partner\'s helm answered ' + JSON.stringify(r));
        if (mode === 'loadout') {
          /* the partner's first loadout wears the Bronze Helm, its second a Reinforced one: the plain helm in its bag is the first one's */
          await db.query('update public.player_inventory set item_id = $2 where user_id = $1 and slot = 1 and item_id = $3', [A, 'bronze_helm_reinforced', 'bronze_helm']);
          for (const [n, name] of [[0, 'Boss Nights'], [1, 'Cellar Rats']]) {
            if (n) await equipVia(db, A, 1, { helmet: 'bronze_helm_reinforced' });
            r = await as(db, A, 'select public.hr_hunt_preset_save(1, $1, $2, $3::uuid)', [n, name, idem()]);
            if (!r || r.ok !== true) throw new Error('HARNESS: the partner\'s loadout ' + n + ' answered ' + JSON.stringify(r));
          }
        }
        for (const s of [0, 1]) {
          r = await as(db, A, `select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)`, [s, CELLAR, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
          if (!r || r.ok !== true) throw new Error('HARNESS: hero ' + s + ' could not enter: ' + JSON.stringify(r));
        }
        await backdate(db, A, 6, 60000);
        await tickUntilHome(db, M, A);
        await ageEnded(db, A);
        if (mode === 'off') { r = await as(db, A, `select public.hr_company_line_set('wear_upgrades', 'off', $1::uuid)`, [idem()]); if (!r || r.ok !== true) throw new Error('HARNESS: the line answered ' + JSON.stringify(r)); }
        const drop = () => db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, $2, 1) on conflict (user_id, slot, item_id) do update set qty = 1', [A, 'bronze_platebody'])
          /* every cut of one boot ties: the empty slot wears the plain one; the locked legs never go on */
          .then(() => db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) select $1, 0, x, 1 from unnest(array['bronze_boots', 'bronze_boots_fitted', 'bronze_boots_reinforced', 'bronze_platelegs']) x
            on conflict (user_id, slot, item_id) do update set qty = 1`, [A]))
          .then(() => as(db, A, `select public.hr_item_lock(0, 'bronze_platelegs', true, $1::uuid)`, [idem()]))
          .then((l) => { if (!l || l.ok !== true) throw new Error('HARNESS: the lock answered ' + JSON.stringify(l)); });
        if (mode !== 'closed') await drop();
        const { server, list, ctx } = await clientOf(db, A, [0, 1]);
        /* CLOSED: the Platebody lands after the page's last read; the browser holds a bag without it */
        if (mode === 'closed') await drop();
        const seen = Object.keys((list[0].read('inventory') || {}));
        const needs = N.rankNeeds(N.needsRowsOf({ peers: () => list, plan: null, wearOn: mode !== 'off' }));
        const plan = await cardPlan(S, ctx);
        if (!plan || plan.go !== 2 || plan.wearOn !== (mode !== 'off')) throw new Error('HARNESS: the card read the plan ' + JSON.stringify(plan));
        const calls0 = server.calls.length;
        await S.pressCarry(ctx, () => {}, () => {});
        const sent = server.calls.slice(calls0);
        const worn = Object.fromEntries((await q(db, 'select equip_slot, item_id from public.player_equipment where user_id = $1 and slot = 0', [A])).map((x) => [x.equip_slot, x.item_id]));
        const spare = Number(await one(db, `select coalesce((select qty from public.player_inventory where user_id = $1 and slot = 1 and item_id = 'bronze_helm'), 0)::text`, [A]));
        const passed = Number(await one(db, `select count(*)::text from public.player_ledger where user_id = $1 and kind = 'bank' and item_id = 'bronze_helm'`, [A]));
        const wearSent = sent.filter(([n, a]) => n === 'hr-accrue' && a && a.verb === 'company_wear');
        const pressSent = sent.filter(([n]) => n === 'hr_carry_on');
        const mate = await one(db, `select item_id from public.player_equipment where user_id = $1 and slot = 1 and equip_slot = 'helmet'`, [A]);
        return { worn, mate, spare, passed, needs, seen, wearSent, pressSent, open: (await openOf(db, A)).length, said: S.carryLinesOf(S.carryPlanFor(ctx) || { heroes: [] }) };
      } finally { await db.query('rollback to savepoint co_dress'); }
    };
    for (const mode of ['viewed', 'closed']) {
      const v = await run(mode);
      if (mode === 'closed' && v.seen.includes('bronze_platebody')) bad.push('CO-DRESS CONTROL: the page saw the Platebody it should not have');
      if (v.wearSent.length !== 1 || JSON.stringify(v.wearSent[0][1].slots) !== '[0,1]' || Object.keys(v.wearSent[0][1]).sort().join() !== 'intentId,slot,slots,verb') {
        bad.push('CO-DRESS ' + mode + ': the page sent ' + JSON.stringify(v.wearSent.map((c) => c[1])));
      }
      if (v.pressSent.length !== 1 || 'p_wear' in v.pressSent[0][1]) bad.push('CO-DRESS ' + mode + ': the press sent ' + JSON.stringify(v.pressSent.map((c) => c[1])));
      if (v.worn.body !== 'bronze_platebody' || v.worn.helmet !== 'bronze_helm' || v.open !== 2) bad.push('CO-DRESS ' + mode + ': the tank went out in ' + JSON.stringify(v.worn) + ' (' + v.open + ' hunts open)');
      if (v.worn.boots !== 'bronze_boots' || v.worn.pants) bad.push('CO-DRESS ' + mode + ': over every cut of the Bronze Boots and locked Platelegs the tank went out in ' + JSON.stringify(v.worn));
      if (v.spare !== 0 || v.passed !== 2) bad.push('CO-DRESS ' + mode + ': the spare helm was not passed through Storage: partner keeps ' + v.spare + ', ' + v.passed + ' bank rows');
      if (!v.said.some((l) => /Equipped .*Bronze Platebody/.test(l.text))) bad.push('CO-DRESS ' + mode + ': the card does not say what went on: ' + JSON.stringify(v.said.map((l) => l.text)));
      if (mode === 'viewed' && v.needs.shown.some((r) => r.kind === 'gear_choice')) bad.push('CO-DRESS with the line on, Needs you still asks: ' + JSON.stringify(v.needs.shown));
    }
    /* a piece a partner's saved loadout wears is no spare (played 2026-12-23: the leader's Iron Platebody went to another hero, and its loadout was refused
       at every Start after), so the tank goes without a helm. The partner goes as it stands, in the Reinforced one, though the ground's loadout is
       the first (Tyler 2026-12-25, goAsWorn); the tank's own finds still go on */
    const kept = await run('loadout');
    if (kept.worn.helmet || kept.mate !== 'bronze_helm_reinforced' || kept.spare !== 1 || kept.passed || kept.worn.body !== 'bronze_platebody' || kept.open !== 2) bad.push('CO-DRESS a partner\'s loadout wears the Bronze Helm: the tank went out in ' + JSON.stringify(kept.worn) + ', the partner in ' + kept.mate + ' with ' + kept.spare + ' spare, ' + kept.passed + ' bank rows, ' + kept.open + ' hunts open');
    const off = await run('off');
    if (off.worn.body || off.worn.helmet || off.open !== 2 || off.wearSent.length) bad.push('CO-DRESS with the line off the tank went out in ' + JSON.stringify(off.worn) + ' after ' + off.wearSent.length + ' wear asks');
    if (!off.needs.shown.some((r) => r.kind === 'gear_choice' && /^1 hero has better gear in the bag\.$/.test(r.text))) bad.push('CO-DRESS with the line off Needs you reads ' + JSON.stringify(off.needs));
    return bad;
  });
}

/* ── CO-LINES: the company's lines, set once for all through the client ── */
async function linesArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    await heroes(db, M, A, 2);
    const I = await imp('src/session/carry-on-intents.js');
    const CS = await imp('src/session/company-sections.js');
    const { server, list, account } = await clientOf(db, A, [0, 1]);
    const boxes = async () => (await q(db, 'select party_leave_together as b from public.player_state where user_id = $1 order by slot', [A])).map((x) => x.b);
    let r = await I.setCompanyLine(account, list[0], 'if_one_falls', 'all_home');
    if (!r.ok || JSON.stringify(await boxes()) !== '[true,true]' || (CS.companyPlanOf(list[1]) || {}).falls !== 'all_home') bad.push('CO-LINES all come home: ' + JSON.stringify([r, await boxes(), CS.companyPlanOf(list[1])]));
    r = await I.setCompanyLine(account, list[1], 'if_one_falls', 'hunt_on');
    if (!r.ok || JSON.stringify(await boxes()) !== '[false,false]' || (CS.companyPlanOf(list[0]) || {}).falls !== 'hunt_on') bad.push('CO-LINES the rest hunt on: ' + JSON.stringify([r, await boxes(), CS.companyPlanOf(list[0])]));
    r = await I.setCompanyLine(account, list[0], 'wear_upgrades', 'off');
    const plan = await I.carryOnPlan(account, list[0], null);
    if (!r.ok || (CS.companyPlanOf(list[0]) || {}).wearOn !== false || (CS.companyPlanOf(list[1]) || {}).wearOn !== false || !plan.ok || plan.plan.wearOn !== false) {
      bad.push('CO-LINES wear upgrades off reads ' + JSON.stringify([CS.companyPlanOf(list[0]), plan.ok && plan.plan.wearOn]));
    }
    const n = server.calls.length;
    r = await I.setCompanyLine(account, list[0], 'wear_upgrades', 'maybe');
    if (r.ok || r.error !== 'bad_intent' || server.calls.length !== n) bad.push('CO-LINES a bad value went out: ' + JSON.stringify(r));
    return bad;
  });
}

/* ── CO-LEAD: the leader is the front hero by ROLE_ORDER, and a pin holds ── */
async function leadArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const { ROLE_ORDER } = await imp('src/data/hunt-roles.js');
    const ranks = await q(db, 'select r, public.hr_role_rank(r) as k from unnest($1::text[]) r', [ROLE_ORDER]);
    if (ranks.some((x, i) => Number(x.k) !== i + 1) || Number(await one(db, `select public.hr_role_rank('no_such_role')`)) !== 99) bad.push('CO-LEAD hr_role_rank is not ROLE_ORDER: ' + JSON.stringify(ranks));
    await heroes(db, M, A, 2);
    /* the starting kit is a blade and a shield (a tank): hero 0 puts its shield away (a blade alone), hero 1 keeps its (the tank); hero 0 opens
       the party, so it leads before the press */
    const e = await equipVia(db, A, 0, { shield: null });
    if (!e || e.ok !== true) return ['CO-LEAD HARNESS: the shield off answered ' + JSON.stringify(e)];
    let r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) return ['CO-LEAD HARNESS: the own invite answered ' + JSON.stringify(r)];
    const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [A]);
    const roles = await q(db, 'select m.slot, public.hr_party_seat_role($1::uuid, m.user_id, m.slot) as role from public.hunt_party_members m where m.party_id = $1 order by m.slot', [party]);
    if (JSON.stringify(roles.map((x) => x.role)) !== '["melee_dps","tank"]') return ['CO-LEAD HARNESS: the roles are ' + JSON.stringify(roles)];
    r = await as(db, A, 'select public.hr_hero_plan_set(0, $1, $2::uuid)', [CELLAR, idem()]);
    if (!r || r.ok !== true) return ['CO-LEAD HARNESS: the plan ground answered ' + JSON.stringify(r)];
    const leader = async () => Number(await one(db, 'select leader_slot from public.hunt_parties where id = $1', [party]));
    let p = await plan(db, A);
    let v = await press(db, A, p.gold);
    /* QA pass 5 (1108): the pressing leader keeps the party, the shield does not take it at the press */
    if (!v || v.went !== 2 || await leader() !== 0) bad.push('CO-LEAD at the press the party is led by slot ' + await leader() + ' (want the leader who pressed, 0): ' + JSON.stringify(v && v.heroes));
    /* pinned: hero 0 leads and holds through the next press */
    await homeAll(db, A);
    r = await as(db, A, 'select public.hr_party_lead_set(1, 0, $1::uuid)', [idem()]);
    const sect = await one(db, `select public.hr_state_of($1::uuid, 1)->'company'`, [A]);
    if (!r || r.ok !== true || await leader() !== 0 || !sect || sect.lead_pinned !== true) bad.push('CO-LEAD the pin answered ' + JSON.stringify(r) + ', leader ' + await leader() + ', section ' + JSON.stringify(sect));
    p = await plan(db, A);
    v = await press(db, A, p.gold);
    if (!v || v.went !== 2 || await leader() !== 0) bad.push('CO-LEAD a pinned leader did not hold the press: slot ' + await leader());
    r = await as(db, A, 'select public.hr_party_lead_set(0, null, $1::uuid)', [idem()]);
    if (!r || r.error !== 'party_hunting') bad.push('CO-LEAD a running party was re-led: ' + JSON.stringify(r));
    await homeAll(db, A);
    r = await as(db, A, 'select public.hr_party_lead_set(0, null, $1::uuid)', [idem()]);
    if (!r || r.ok !== true || await leader() !== 1) bad.push('CO-LEAD unpinned, the front hero did not lead again: ' + JSON.stringify(r) + ', slot ' + await leader());
    /* a leader no longer seated is worked out again at the press (hr_party_lead_of's pick, the tank in slot 1) */
    await q(db, 'update public.hunt_parties set leader_slot = 2 where id = $1', [party]);
    p = await plan(db, A);
    v = await press(db, A, p.gold);
    if (!v || v.went !== 2 || await leader() !== 1) bad.push('CO-LEAD at the press an unseated leader was kept: slot ' + await leader() + ' (want 1): ' + JSON.stringify(v));
    await homeAll(db, A);
    /* another account's party is never re-led */
    await heroes(db, M, B, 1);
    r = await as(db, A, 'select public.hr_hunt_party_leave(1, $1::uuid)', [idem()]);
    r = await as(db, B, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', [NAMES[A][1], idem()]);
    const inv = await one(db, 'select id from public.hunt_party_invites where to_user = $1 and to_slot = 1 order by created_at desc limit 1', [A]).catch(() => null);
    r = inv ? await as(db, A, 'select public.hr_hunt_party_accept(1, $1::uuid, $2::uuid)', [inv, idem()]) : null;
    if (!r || r.ok !== true) return bad.concat('CO-LEAD HARNESS: joining another account\'s party answered ' + JSON.stringify(r));
    r = await as(db, A, 'select public.hr_party_lead_set(1, 1, $1::uuid)', [idem()]);
    if (!r || r.error !== 'not_own_party') bad.push('CO-LEAD another account\'s party answered ' + JSON.stringify(r));
    return bad;
  });
}

/* ── CO-REGEAR: "Equip upgrades and go back in" (D-2 rule 8), the visiting player's one press ── */
async function regearArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const I = await imp('src/session/carry-on-intents.js');
    const N = await imp('src/shell/needs-you.js');
    await heroes(db, M, A, 2);
    await db.query(`delete from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'body'`, [A]);
    for (const s of [0, 1]) {
      const r = await as(db, A, `select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)`, [s, CELLAR, JSON.stringify([{ item: FOOD, qty: 20 }]), idem()]);
      if (!r || r.ok !== true) return ['CO-REGEAR HARNESS: hero ' + s + ' could not enter: ' + JSON.stringify(r)];
    }
    /* a minute in, an hour of stamina left each: both still hunting after the world tick, and under the Cellar's exit Level when the press goes back in */
    await backdate(db, A, 1, 3600000);
    await tickUntilHome(db, M, A, { toMs: await nowMs(db) });
    const first = await openOf(db, A);
    if (first.length !== 2) return ['CO-REGEAR HARNESS: the heroes are not out: ' + JSON.stringify(first)];
    /* a Bronze Platebody found mid-hunt waits in hero 0's bag: nothing changes inside the hunt (D-2 rule 7) */
    await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, 0, 'bronze_platebody', 1) on conflict (user_id, slot, item_id) do update set qty = 1`, [A]);
    const { server, list, account } = await clientOf(db, A, [0, 1]);
    const needs = N.rankNeeds(N.needsRowsOf({ peers: () => list, plan: null, wearOn: true }));
    const row = needs.shown.find((r) => r.kind === 'gear_choice');
    /* the hunt lets a Platebody on, so the card's own press is CO-EQUIP's; this one is for what the hunt refuses (tests/needs-you.mjs NY-REGEAR) */
    if (!row || row.go !== 'equip_hunt' || !Array.isArray(row.slots) || !row.slots.includes(0) || row.label !== 'Equip Upgrades') return bad.concat('CO-REGEAR the card offers ' + JSON.stringify(needs.shown));
    /* THE PRESS: hero 0 leaves; its hunt ends at the next lap with the browser's pause between reads (here the world tick, the lap passed);
       then the server dresses it and the Start sends it back. Hero 1 is never touched. */
    const calls0 = server.calls.length;
    const pause = async () => {
      await shift(db, 60);   // the lap passes: a hunt saved up to this instant has nothing owed to end in
      await tickUntilHome(db, M, A, { toMs: await nowMs(db) });
    };
    /* the press for hero 0 alone (the row names every hero out hunting with plain upgrades; one is enough to prove the other stays) */
    const r = await I.regear(account, list[0], [0], { tries: 5, pause });
    /* the intents only: the session's own reads (hr_load, the engine's hello with no verb) are not the press's */
    const sent = server.calls.slice(calls0).filter(([n, a]) => n !== 'hr_load' && !(n === 'hr-accrue' && !a.verb)).map(([n, a]) => (n === 'hr-accrue' ? 'edge:' + a.verb : n));
    const open = await openOf(db, A);
    const s0 = open.find((o) => o.slot === 0), s1 = open.find((o) => o.slot === 1);
    const body = await one(db, `select item_id from public.player_equipment where user_id = $1 and slot = 0 and equip_slot = 'body'`, [A]);
    const ended0 = await one(db, `select end_reason from public.hunt_sessions where user_id = $1 and slot = 0 and ended_at is not null order by entered_at desc limit 1`, [A]);
    if (!r || r.ok !== true || r.plan.went !== 1) bad.push('CO-REGEAR the press answered ' + JSON.stringify(r));
    if (!s0 || s0.hunt_id !== CELLAR || s0.instance_id === (first.find((o) => o.slot === 0) || {}).instance_id || ended0 !== 'left') bad.push('CO-REGEAR hero 0 is out on ' + JSON.stringify(s0) + ' after a hunt ended ' + ended0);
    if (body !== 'bronze_platebody') bad.push('CO-REGEAR hero 0 went back in ' + body + ', not the Bronze Platebody');
    if (!s1 || s1.instance_id !== (first.find((o) => o.slot === 1) || {}).instance_id) bad.push('CO-REGEAR hero 1\'s hunt moved: ' + JSON.stringify(s1));
    if (JSON.stringify(sent) !== '["hr_hunt_leave","hr_carry_on_plan","edge:company_wear","hr_carry_on"]') bad.push('CO-REGEAR the page sent ' + JSON.stringify(sent));
    return bad;
  });
}

/* ── CO-EQUIP: "Equip upgrades" on the return card, a party of four that stays in its hunt (played 2026-12-23) ── */
async function equipArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const N = await imp('src/shell/needs-you.js'), P = await imp('src/shell/needs-you/press.js');
    const party = await companyOut(db, M, 300);
    await db.query(`delete from public.player_equipment where user_id = $1 and slot in (1, 2) and equip_slot = 'body'`, [A]);
    for (const s of [1, 2]) await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, 'bronze_platebody', 1) on conflict (user_id, slot, item_id) do update set qty = 1`, [A, s]);
    await settleNow(db, M);
    const { server, list, ctx } = await clientOf(db, A, [0, 1, 2, 3]);
    const rowOf = () => N.needsRowsOf({ peers: () => list, plan: null, wearOn: true }).find((r) => r.kind === 'gear_choice');
    const row = rowOf();
    if (!row || row.go !== 'equip_hunt' || ![1, 2].every((s) => row.slots.includes(s)) || row.also) return ['CO-EQUIP the card offers ' + JSON.stringify(row)];
    /* THE PRESS, as the card sends it */
    const calls0 = server.calls.length;
    let painted = 0;
    if (P.pressNeed(ctx, row.go, row.slots, () => { painted++; }) !== true) bad.push('CO-EQUIP the card does not take the press');
    for (let i = 0; i < 600 && P.needNow(ctx).pending; i++) await new Promise((res) => setTimeout(res, 10));
    const sent = server.calls.slice(calls0).filter(([n]) => n !== 'hr_load').map(([n, a]) => (n === 'hr-accrue' ? 'edge:' + a.verb : n));
    if (!sent.length || sent.some((n) => n !== 'hr_hunt_equip') || sent.length !== row.slots.length) bad.push('CO-EQUIP the page sent ' + JSON.stringify(sent));
    if (!/^\d+ upgrades will be equipped within a minute, or on return to town\.$/.test(P.needNow(ctx).msg) || painted < 2) bad.push('CO-EQUIP the card answered ' + JSON.stringify(P.needNow(ctx).msg));
    if (rowOf()) bad.push('CO-EQUIP the row still asks: ' + JSON.stringify(rowOf()));
    /* THE BROWSER CLOSED: the pieces go on in the hunt, and the four are still in the one they were in */
    await shift(db, 60);
    await settleNow(db, M);
    const open = await openOf(db, A);
    if (open.length !== 4 || open.some((o) => o.instance_id !== party)) bad.push('CO-EQUIP the open hunts are ' + JSON.stringify(open.map((o) => [o.slot, o.instance_id === party])) + ' (ends ' + await endsOf(db, A) + ')');
    for (const s of [1, 2]) {
      const body = await one(db, `select item_id from public.player_equipment where user_id = $1 and slot = $2 and equip_slot = 'body'`, [A, s]);
      if (body !== 'bronze_platebody') bad.push(`CO-EQUIP hero ${s} hunts in ${body}`);
    }
    return bad;
  });
}

/* ── CO-REGEAR-PARTY: the press for two of a party of four (QA pass 16 B, P1: "2 heroes sent out", two more stood in town) ── */
async function regearPartyArm(db, M) {
  const bad = [];
  const I = await imp('src/session/carry-on-intents.js');
  /* unsaid (all come home), said all come home, and The rest hunt on: under every line the two's Leave is theirs alone
     (lane/leave-one-hero, LEAVES_ALONE), so the other two never leave and the two rejoin their hunt */
  for (const line of [null, 'all_home', 'hunt_on']) await H.inTx(db, async () => {
    const what = 'CO-REGEAR-PARTY ' + (line || 'unsaid');
    const party = await companyOut(db, M, 300, line);
    /* a Bronze Platebody waits in the bags of two members (not the leader, slot 0) */
    await db.query(`delete from public.player_equipment where user_id = $1 and slot in (1, 2) and equip_slot = 'body'`, [A]);
    for (const s of [1, 2]) await db.query(`insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, 'bronze_platebody', 1) on conflict (user_id, slot, item_id) do update set qty = 1`, [A, s]);
    const before = await openOf(db, A);
    const { server, list, account } = await clientOf(db, A, [0, 1, 2, 3]);
    const calls0 = server.calls.length;
    /* THE HUNT VIEWED: the press leaves the two; the lap passes with the world tick between the page's reads */
    const r = await I.regear(account, list[1], [1, 2], { tries: 5, pause: async () => { await shift(db, 60); await settleNow(db, M); } });
    const start = server.calls.slice(calls0).find(([n]) => n === 'hr_carry_on');
    const wear = server.calls.slice(calls0).find(([n, a]) => n === 'hr-accrue' && a.verb === 'company_wear');
    const open = await openOf(db, A);
    const want = 2;
    if (!r || r.ok !== true || r.plan.went !== want) bad.push(`${what}: the press answered ${JSON.stringify(r && (r.plan ? statesOf(r.plan) + ' went ' + r.plan.went : r))}, want ${want} went`);
    if (open.length !== 4 || open.some((o) => o.instance_id !== party || o.hunt_id !== THICKET)) bad.push(`${what}: after the press the open hunts are ${JSON.stringify(open.map((o) => [o.slot, o.instance_id === party]))} (ends ${await endsOf(db, A)})`);
    if (JSON.stringify(start && start[1].p_slots) !== JSON.stringify([1, 2]) || JSON.stringify(wear && wear[1].slots) !== '[1,2]') bad.push(`${what}: the Start named ${JSON.stringify(start && start[1].p_slots)} and the wear ${JSON.stringify(wear && wear[1].slots)}`);
    if ([0, 3].some((s) => (open.find((o) => o.slot === s) || {}).instance_id !== (before.find((o) => o.slot === s) || {}).instance_id)
        || await one(db, 'select count(*)::int from public.hunt_sessions where user_id = $1 and slot in (0, 3) and ended_at is not null', [A]) !== 0) bad.push(`${what}: a member the press never named left its hunt (ends ${await endsOf(db, A)})`);
    for (const s of [1, 2]) {
      const body = await one(db, `select item_id from public.player_equipment where user_id = $1 and slot = $2 and equip_slot = 'body'`, [A, s]);
      if (body !== 'bronze_platebody') bad.push(`${what}: hero ${s} went back in ${body}`);
    }
    /* THE BROWSER CLOSED: the next settles keep all four in the party's one hunt */
    const ended = await endsOf(db, A);
    await shift(db, 60);
    await settleNow(db, M);
    const after = await openOf(db, A);
    if (await endsOf(db, A) !== ended || after.length !== 4 || after.some((o) => o.instance_id !== party)) bad.push(`${what}: the next settle left ${JSON.stringify(after.map((o) => o.slot))} (ends ${await endsOf(db, A)})`);
  });
  /* THE COMPANY A NAMED HERO'S OWN END BROUGHT HOME: hero 1 runs dry of stamina inside its Leave's exit window, so under All come home
     (unsaid) the rest come home `party_member_left` for it; the press sends back the two it named and the two it brought home (hero 1
     rested the page's wait), never the two it named alone */
  await H.inTx(db, async () => {
    const what = 'CO-REGEAR-PARTY stamina';
    const party = await companyOut(db, M, 300);
    await db.query(`update public.player_state ps set stamina_ms = 1000, stamina_at = h.settled_to from public.hunt_sessions h
                     where ps.user_id = $1 and ps.slot = 1 and h.user_id = ps.user_id and h.slot = ps.slot and h.ended_at is null`, [A]);
    const { list, account } = await clientOf(db, A, [0, 1, 2, 3]);
    const r = await I.regear(account, list[1], [1, 2], { tries: 5, pause: async () => { await shift(db, 60); await settleNow(db, M); } });
    const ends = (await q(db, 'select slot, end_reason from public.hunt_sessions where user_id = $1 and ended_at is not null order by slot', [A])).map((e) => e.slot + ':' + e.end_reason).join(' ');
    if (ends !== '0:party_member_left 1:stamina 2:party_member_left 3:party_member_left') { bad.push(`${what} HARNESS: hero 1's stamina end ended ${ends}`); return; }
    const open = await openOf(db, A);
    if (!r || r.ok !== true || r.plan.went !== 4 || open.map((o) => o.slot).join() !== '0,1,2,3' || open.some((o) => o.instance_id !== party)) {
      bad.push(`${what}: the press answered ${JSON.stringify(r && (r.plan ? statesOf(r.plan) + ' went ' + r.plan.went : r))}, open ${JSON.stringify(open.map((o) => o.slot))}, want all four back in`);
    }
  });
  return bad;
}

/* ── CO-CONTROLS: the three plan controls through the real client (company-intents.js), each answered by the hero's envelope ── */
async function controlsArm(db, M) {
  return H.inTx(db, async () => {
    const bad = [];
    const C = await imp('src/session/company-intents.js');
    const CS = await imp('src/session/company-sections.js');
    await heroes(db, M, A, 2);
    let r = await as(db, A, `select public.hr_hunt_preset_save(0, 1, 'Cellar kit', $1::uuid)`, [idem()]);
    if (!r || r.ok !== true) return ['CO-CONTROLS HARNESS: the Setup answered ' + JSON.stringify(r)];
    const { server, list, account } = await clientOf(db, A, [0, 1]);
    const loads = () => server.calls.filter(([n]) => n === 'hr_load').length;
    /* THE PLAN'S GROUND: the next Start goes there; the hero's own envelope says so with no second read */
    let l0 = loads();
    r = await C.setHeroPlan(account, list[0], CELLAR);
    if (!r.ok || (CS.companyPlanOf(list[0]) || {}).planHunt !== CELLAR || loads() !== l0) bad.push('CO-CONTROLS the plan ground: ' + JSON.stringify([r, CS.companyPlanOf(list[0]), loads() - l0]));
    const p = await plan(db, A, [0]);
    if ((p.heroes[0] || {}).hunt !== CELLAR || (p.heroes[0] || {}).state !== 'go') bad.push('CO-CONTROLS the Start would not go to the plan ground: ' + JSON.stringify(p.heroes));
    /* SET WHILE A JOB RUNS (QA pass 16 item 4: "Set as next hunt" during a job never started when the job ended). The rule (Tyler 27-1,
       one press, no hunt without one): a job's end starts nothing; the plan waits for Carry on, and the answer's line says so. */
    const PT = await imp('src/render/player-text.js');
    const said = PT.t('hunts.plan_saved', { ground: 'Mill Cellar' });
    if (!/\bContinue\b/.test(said)) bad.push('CO-CONTROLS the plan\'s answer does not say what starts it: ' + JSON.stringify(said) + ' (QA 16: the player waited for the job\'s end to start it)');
    const job = await tradeJobOf(db, A, 1);
    if (!job) bad.push('CO-CONTROLS HARNESS: no trade job would start for hero 1');
    else {
      r = await C.setHeroPlan(account, list[1], CELLAR);
      if (!r.ok || (CS.companyPlanOf(list[1]) || {}).planHunt !== CELLAR) bad.push('CO-CONTROLS a plan set while a job runs answered ' + JSON.stringify(r));
      await db.query(`update public.trade_jobs set started_at = now() - (ends_at - started_at) - interval '1 second', ends_at = now() - interval '1 second'
                      where user_id = $1 and slot = 1 and settled_at is null`, [A]);
      await db.query('select public.hr_trade_jobs_sweep(500, $1::uuid)', [A]);
      const open = Number(await one(db, 'select count(*)::text from public.trade_jobs where user_id = $1 and slot = 1 and settled_at is null', [A]));
      const hunting = Number(await one(db, 'select count(*)::text from public.hunt_sessions where user_id = $1 and slot = 1 and ended_at is null', [A]));
      const after = await plan(db, A, [1]);
      if (open !== 0) bad.push('CO-CONTROLS HARNESS: the job never ended (' + open + ' open)');
      if (hunting !== 0) bad.push('CO-CONTROLS a hunt started when the job ended, with no press');
      if ((after.heroes[0] || {}).hunt !== CELLAR || (after.heroes[0] || {}).state !== 'go') bad.push('CO-CONTROLS after the job the next Carry on would not go to the plan: ' + JSON.stringify(after.heroes));
    }
    /* THE GROUND'S SETUP: Go as starts on it; a Setup the hero never saved is refused and nothing moves */
    l0 = loads();
    r = await C.setGroundSetup(account, list[0], CELLAR, 1);
    if (!r.ok || CS.groundSetupOf(list[0], CELLAR) !== 1 || loads() !== l0) bad.push('CO-CONTROLS the ground\'s Setup: ' + JSON.stringify([r, CS.groundSetupOf(list[0], CELLAR)]));
    r = await C.setGroundSetup(account, list[0], CELLAR, 4);
    if (r.ok || r.error !== 'unknown_preset' || CS.groundSetupOf(list[0], CELLAR) !== 1) bad.push('CO-CONTROLS a pointer to no Setup answered ' + JSON.stringify(r));
    /* THE LEADER: hero 0 a blade alone, hero 1 the shield; pinned, unpinned; a forged slot never goes out */
    const e = await equipVia(db, A, 0, { shield: null });
    if (!e || e.ok !== true) return bad.concat('CO-CONTROLS HARNESS: the shield off answered ' + JSON.stringify(e));
    r = await as(db, A, 'select public.hr_hunt_party_invite_own(1, 0, $1::uuid)', [idem()]);
    if (!r || r.ok !== true) return bad.concat('CO-CONTROLS HARNESS: the own invite answered ' + JSON.stringify(r));
    for (const cs of list) await cs.load();
    const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [A]);
    const leader = async () => Number(await one(db, 'select leader_slot from public.hunt_parties where id = $1', [party]));
    r = await C.setPartyLead(account, list[0], 0);
    if (!r.ok || await leader() !== 0 || !(CS.companyPlanOf(list[1]) || {}).leadPinned) bad.push('CO-CONTROLS the pin: ' + JSON.stringify([r, await leader(), CS.companyPlanOf(list[1])]));
    r = await C.setPartyLead(account, list[1], null);
    if (!r.ok || await leader() !== 1 || (CS.companyPlanOf(list[0]) || {}).leadPinned) bad.push('CO-CONTROLS unpinned, the shield does not lead: ' + JSON.stringify([r, await leader()]));
    const n = server.calls.length;
    r = await C.setPartyLead(account, list[0], 9);
    if (r.ok || r.error !== 'bad_intent' || server.calls.length !== n) bad.push('CO-CONTROLS a forged slot went out: ' + JSON.stringify(r));
    return bad;
  });
}

/* ── CO-PENDING: THE PARTY DOOR WITH A HUNTING HERO THROUGH THE HUNTS WINDOW'S DOORS (1106-party-pending-start.sql; QA local world: Bryn
   invites the hunting Wren, "Wren joins at the next Start", Bryn's Start Hunt goes alone and Wren never joined) ── */
const planOf = async (db, slot) => { const v = await one(db, 'select party_with from public.hero_plans where user_id = $1 and slot = $2', [A, slot]); return v === null || v === undefined ? null : Number(v); };
const PACK = JSON.stringify([{ item: FOOD, qty: 10 }]);
/* Wren (0) hunts the Cellar; Bryn (1), in town, invites her: planned, not seated. */
async function plannedWhileHunting(db, M) {
  await heroes(db, M, A, 2);
  const e = await as(db, A, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [CELLAR, PACK, idem()]);
  if (!e || e.ok !== true) throw new Error('HARNESS: Wren\'s enter answered ' + JSON.stringify(e));
}
const oneInstance = (open, party) => open.length === 2 && !!party && open.every((o) => o.instance_id === party);
async function pendingArm(db, M) {
  const bad = [];
  /* BROWSER CLOSED: the joiner's hunt ends on the world tick, nobody watching; then the player's next press, by each door. */
  for (const door of ['start', 'enter', 'again', 'own']) {
    bad.push(...await H.inTx(db, async () => {
      const b = [];
      await plannedWhileHunting(db, M);
      let r = await as(db, A, 'select public.hr_hunt_party_invite_own(1, 0, $1::uuid)', [idem()]);
      if (!r || r.ok !== true || r.pending !== true) return ['CO-PENDING HARNESS: the invite answered ' + JSON.stringify(r && { ...r, envelope: undefined })];
      /* Bryn's Enter with party while Wren hunts: Bryn goes, Wren stays planned (no hunting hero is moved) */
      r = await as(db, A, 'select public.hr_hunt_party_start(1, $1, $2::uuid)', [SEWER, idem()]);
      if (!r || r.ok !== true || r.entered !== 1 || await planOf(db, 0) !== 1) b.push(`CO-PENDING closed/${door}: Start Hunt while the joiner hunts answered ${JSON.stringify(r && r.error)}, plan ${await planOf(db, 0)}`);
      await backdate(db, A, 3, 60000);
      if (door === 'own') {
        /* (a) Wren's hunt ends; Bryn's party hunts on (rested); Wren's own Enter on that ground walks her into it */
        await db.query('update public.player_state set stamina_ms = 36000000 where user_id = $1 and slot = 1', [A]);
        await tickUntilHome(db, M, A, { toMs: await nowMs(db) });
        await ageEnded(db, A);
        const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 1)', [A]);
        if ((await openOf(db, A)).map((o) => o.slot).join() !== '1') return b.concat('CO-PENDING HARNESS: want Bryn alone hunting, have ' + JSON.stringify(await openOf(db, A)));
        r = await as(db, A, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [SEWER, PACK, idem()]);
        const open = await openOf(db, A);
        if (!r || r.ok !== true || !oneInstance(open, party) || await planOf(db, 0) !== null) b.push(`CO-PENDING closed/own: Wren's own Enter did not walk into Bryn's hunt: ${JSON.stringify(r && r.error)}, open ${JSON.stringify(open)}, party ${party}, plan ${await planOf(db, 0)}`);
        return b;
      }
      await tickUntilHome(db, M, A);
      await ageEnded(db, A);
      if ((await openOf(db, A)).length) b.push(`CO-PENDING closed/${door}: a hunt started with no press`);
      if (door === 'enter' || door === 'again') {
        /* (b) the party of one has nothing to wait for: the minute sweep closes it, so Bryn's next press is the plain Enter, or the
           alert's Hunt Again (hr_hunt_restart of the hunt that just ended) */
        await db.query('select public.hr_hunt_party_sweep(200)');
        if (await one(db, 'select public.hr_hunt_party_of($1::uuid, 1)', [A])) return b.concat('CO-PENDING HARNESS: the sweep kept Bryn\'s party of one');
        const last = await one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 1 order by entered_at desc, id limit 1', [A]);
        /* what her hunt brought home is in Storage (1970); this Enter packs from her bag, so she holds the pack again */
        if (door === 'enter') await db.query(`insert into public.player_inventory as p (user_id, slot, item_id, qty) select $1, 1, l->>'item', (l->>'qty')::bigint from jsonb_array_elements($2::jsonb) l
          on conflict (user_id, slot, item_id) do update set qty = greatest(p.qty, excluded.qty)`, [A, PACK]);
        r = door === 'enter' ? await as(db, A, 'select public.hr_hunt_enter(1, $1, $2::jsonb, 0, null, $3::uuid)', [SEWER, PACK, idem()])
          : await as(db, A, 'select public.hr_hunt_restart(1, $1::uuid, $2::uuid)', [last, idem()]);
      } else {
        r = await as(db, A, 'select public.hr_hunt_party_start(1, $1, $2::uuid)', [SEWER, idem()]);
      }
      const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 1)', [A]);
      const open = await openOf(db, A);
      if (!r || r.ok !== true || !oneInstance(open, party) || !(r.joined || []).includes(NAMES[A][0])) {
        b.push(`CO-PENDING closed/${door}: the next ${{ enter: 'Enter', again: 'Hunt Again' }[door] || 'Start Hunt'} answered ${JSON.stringify(r && (r.error || r.joined))}, open ${JSON.stringify(open)}, party ${party}`);
      }
      if (await planOf(db, 0) !== null) b.push(`CO-PENDING closed/${door}: the plan was not spent`);
      return b;
    }));
  }
  /* THE HUNT VIEWED: the real client's presses (party-intents.js inviteOwn and startPartyHunt); both pages show the hunt after. */
  bad.push(...await H.inTx(db, async () => {
    const b = [];
    await plannedWhileHunting(db, M);
    const HS = await imp('src/session/hunt-sections.js');
    const PI = await imp('src/session/party-intents.js');
    const { list, account } = await clientOf(db, A, [1, 0]);
    const [bryn, wren] = list;
    let r = await PI.inviteOwn(account, bryn, 0);
    if (!r.ok || r.pending !== true) return ['CO-PENDING HARNESS: the client invite answered ' + JSON.stringify(r)];
    r = await PI.startPartyHunt(account, bryn, SEWER);
    if (!r.ok || await planOf(db, 0) !== 1) b.push('CO-PENDING viewed: Start Hunt while the joiner hunts answered ' + JSON.stringify(r) + ', plan ' + await planOf(db, 0));
    await backdate(db, A, 6, 60000);
    await tickUntilHome(db, M, A);
    await ageEnded(db, A);
    await bryn.load(); await wren.load();
    r = await PI.startPartyHunt(account, bryn, SEWER);
    const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 1)', [A]);
    const open = await openOf(db, A);
    if (!r.ok || !oneInstance(open, party)) b.push('CO-PENDING viewed: the next Start Hunt answered ' + JSON.stringify(r) + ', open ' + JSON.stringify(open));
    const shown = [bryn, wren].map((cs) => { const h = HS.huntOf(cs); return h && !h.ended ? h.huntId : null; });
    if (shown.join() !== [SEWER, SEWER].join()) b.push('CO-PENDING viewed: a page does not show the hunt it is in: ' + JSON.stringify(shown));
    return b;
  }));
  return bad;
}

/* ── CO-CARRY: EVERY HERO OF A START CARRIES ITS OWN SUPPLIES, AS ITS SOLO ENTER WOULD (1107-start-packs-the-bag.sql) ── */
const ARROWS = 'bronze_arrows';
/* What the hero's own Enter sends for its bag (src/shell/hunt-list.js packFor), as { item: qty }: the oracle every door is held to. */
async function soloPack(bag) {
  const { packFor } = await imp('src/shell/hunt-list.js');
  return Object.fromEntries(packFor(bag).map((l) => [l.item, l.qty]));
}
const bagRows = async (db, slot) => (await q(db, 'select item_id as id, qty::int as qty from public.player_inventory where user_id = $1 and slot = $2 and qty > 0', [A, slot]));
const packedRows = async (db, slot) => Object.fromEntries((await q(db, `select b.item_id, b.qty_loaded::int as n from public.hunt_bag b
  join public.hunt_sessions h on h.id = b.session_id where h.user_id = $1 and h.slot = $2 and h.ended_at is null`, [A, slot])).map((r) => [r.item_id, r.n]));
const sameLines = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
/* Wren (0) and Dorn (3) hunted the Cellar alone and are home, Dorn on an empty bag (as the bug sent him); Bryn (1) and Tess (2) are recruits
   that never hunted. Each holds its own supplies (Tess a ranger's arrows); Wren seats the three in town. */
async function recruitsSeated(db, M) {
  await heroes(db, M, A, 4);
  for (const [s, bag] of [[0, PACK], [3, '[]']]) {
    const e = await as(db, A, 'select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)', [s, CELLAR, bag, idem()]);
    if (!e || e.ok !== true) throw new Error('HARNESS: slot ' + s + '\'s enter answered ' + JSON.stringify(e));
  }
  await backdate(db, A, 6, 60000);
  await tickUntilHome(db, M, A);
  await ageEnded(db, A);
  await db.query('delete from public.player_inventory where user_id = $1 and slot in (1, 2, 3)', [A]);
  await db.query('delete from public.account_bank where user_id = $1', [A]);   // Wren's leftovers went there (1970); here every hero packs its bag alone
  for (const [s, item, n] of [[1, FOOD, 150], [2, ARROWS, 49], [2, FOOD, 30], [3, FOOD, 12]]) {
    await db.query('insert into public.player_inventory (user_id, slot, item_id, qty) values ($1, $2, $3, $4)', [A, s, item, n]);
  }
  for (const s of [1, 2, 3]) {
    const r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, $1, $2::uuid)', [s, idem()]);
    if (!r || r.ok !== true || r.pending) throw new Error('HARNESS: the invite of slot ' + s + ' answered ' + JSON.stringify(r && { ...r, party: undefined, envelope: undefined }));
  }
}
/* Wren alone, home from a hunt that carried nothing, food in her bag now: the alert's Hunt again (hr_hunt_restart) of that hunt. */
async function aloneHomeEmpty(db, M) {
  await heroes(db, M, A, 1);
  const e = await as(db, A, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [CELLAR, '[]', idem()]);
  if (!e || e.ok !== true) throw new Error('HARNESS: Wren\'s enter answered ' + JSON.stringify(e));
  await backdate(db, A, 6, 60000);
  await tickUntilHome(db, M, A);
  await ageEnded(db, A);
  await db.query('update public.player_inventory set qty = 25 where user_id = $1 and slot = 0 and item_id = $2', [A, FOOD]);
  return one(db, 'select id from public.hunt_sessions where user_id = $1 and slot = 0 order by entered_at desc, id limit 1', [A]);
}
async function carryArm(db, M) {
  const bad = [];
  /* THE CLASS: every server door that opens a hunt packs the hero's own pack (hr_hunt_saved_bag, packFor's server image); only Enter
     takes the bag the client sent (packFor itself, judged by the door). A new door that packs anything else is red here. */
  const strays = (await q(db, `select p.oid::regprocedure::text as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname not in ('hr_hunt_enter', 'hr_hunt_enter_for')
      and p.prosrc like '%hr_hunt_enter_for(%' and p.prosrc not like '%hr_hunt_saved_bag(%' order by 1`)).map((r) => r.f);
  if (strays.length) bad.push('CO-CARRY the class: ' + strays.join(', ') + ' open a hunt with a bag the hero\'s own Enter would not pack');
  /* BROWSER CLOSED: the server's doors as the presses send them; each hero's hunt bag is what its own Enter would have packed, its bag
     left without those supplies */
  for (const door of ['carry', 'start', 'again']) {
    bad.push(...await H.inTx(db, async () => {
      const b = [];
      const slots = door === 'again' ? [0] : [0, 1, 2, 3];
      const last = door === 'again' ? await aloneHomeEmpty(db, M) : await recruitsSeated(db, M);
      const want = {};
      for (const s of slots) want[s] = await soloPack(await bagRows(db, s));
      let r;
      if (door === 'carry') { const p = await plan(db, A, slots); r = await press(db, A, p ? p.gold : 0, slots); }
      else if (door === 'start') r = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [CELLAR, idem()]);
      else r = await as(db, A, 'select public.hr_hunt_restart(0, $1::uuid, $2::uuid)', [last, idem()]);
      const open = await openOf(db, A);
      if (!r || r.ok !== true || open.length !== slots.length) return [`CO-CARRY closed/${door}: the press answered ${JSON.stringify(r && (r.error || r.heroes || r.ok))}, open ${JSON.stringify(open)}`];
      for (const s of slots) {
        const got = await packedRows(db, s);
        if (!sameLines(got, want[s])) b.push(`CO-CARRY closed/${door}: ${NAMES[A][s]} carried ${JSON.stringify(got)}, its own Enter packs ${JSON.stringify(want[s])}`);
        const left = (await bagRows(db, s)).filter((l) => want[s][l.id]);
        if (left.length) b.push(`CO-CARRY closed/${door}: ${NAMES[A][s]}'s bag kept ${JSON.stringify(left)} of what it carried`);
      }
      return b;
    }));
  }
  /* THE HUNT VIEWED: the real client's end card ("Hunt again, all four") and the alert's Hunt again; every page shows the hunt bag its
     own Enter would have packed (packFor of the bag it showed before the press) */
  bad.push(...await H.inTx(db, async () => {
    const b = [];
    await recruitsSeated(db, M);
    const S = await imp('src/shell/carry-on.js');
    const HS = await imp('src/session/hunt-sections.js');
    const IS = await imp('src/session/item-sections.js');
    const { list, ctx } = await clientOf(db, A, [0, 1, 2, 3]);
    const own = S.ownPartyOf(ctx, list[0]);
    if (JSON.stringify(own) !== '[0,1,2,3]' || S.againAllWords(4) !== 'Hunt again, all four') return ['CO-CARRY HARNESS: the end card reads ' + JSON.stringify(own)];
    const want = [];
    for (const cs of list) want.push(await soloPack(IS.bagOf(cs)));
    const sc = { pending: false, msg: '' };
    await S.againAll(ctx, list[0], sc, () => {}, own);
    list.forEach((cs, i) => {
      const shown = Object.fromEntries((HS.huntBagOf(cs) || []).map((l) => [l.id, l.qty]));
      if (!sameLines(shown, want[i])) b.push(`CO-CARRY viewed/carry: ${NAMES[A][cs.slot]}'s page shows the hunt carrying ${JSON.stringify(shown)}, its own Enter packs ${JSON.stringify(want[i])} (${sc.msg})`);
    });
    return b;
  }));
  bad.push(...await H.inTx(db, async () => {
    const b = [];
    const last = await aloneHomeEmpty(db, M);
    const HS = await imp('src/session/hunt-sections.js');
    const IS = await imp('src/session/item-sections.js');
    const { list } = await clientOf(db, A, [0]);
    const want = await soloPack(IS.bagOf(list[0]));
    const r = await list[0].restartHunt(last);
    const shown = Object.fromEntries((HS.huntBagOf(list[0]) || []).map((l) => [l.id, l.qty]));
    if (!r || r.ok !== true || !sameLines(shown, want)) b.push(`CO-CARRY viewed/again: Hunt Again answered ${JSON.stringify(r && (r.error || r.ok))}, the page shows the hunt carrying ${JSON.stringify(shown)}, her own Enter packs ${JSON.stringify(want)}`);
    return b;
  }));
  return bad;
}

/* ── CO-HOME: a company that came home together goes back together (1120-carry-on-company-home.sql) ── */
/* Every clock of these accounts' hunts `secs` seconds back, the open ones' stamina with them: the engine then has that long to settle, and an
   ended hunt is that much older. */
async function shift(db, secs) {
  const back = (c) => `${c} = ${c} - make_interval(secs => ${Number(secs)})`;
  await db.query(`update public.hunt_instances set ${['settled_to', 'next_swing_at'].map(back).join(', ')} where id in (select instance_id from public.hunt_sessions where user_id = any ($1))`, [[A, B]]);
  /* (every instant a hunt reads moves: the line's hold, 1130-lever-sweep.sql; a carry on its way, 1129-carry-horizon.sql) */
  await db.query(`update public.player_state ps set ${back('stamina_at')}, ${back('party_leave_together_from')} where user_id = any ($1)`, [[A, B]]);
  await db.query(`update public.hunt_sessions set ${['entered_at', 'hunt_from', 'settled_to', 'next_swing_at', 'leave_at', 'ended_at', 'carry_at'].map(back).join(', ')} where user_id = any ($1)`, [[A, B]]);
  await db.query(`update public.hunt_bag_pending set ${back('lands_at')} where user_id = any ($1)`, [[A, B]]);
  await db.query(`update public.hunt_equip_pending set ${back('lands_at')} where user_id = any ($1)`, [[A, B]]);
}
const settleNow = async (db, M, uid = A) => tickUntilHome(db, M, uid, { toMs: await nowMs(db) });
/* Four of the account's heroes in one party led by slot 0, out on the Thicket for `secs` seconds of the engine's hunting. */
async function companyOut(db, M, secs = 40, falls = null) {
  await heroes(db, M, A, 4, 400);
  for (const s of [0, 1, 2, 3]) await levelTo(db, M, A, s, 10);
  for (const s of [1, 2, 3]) {
    const r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, $1, $2::uuid)', [s, idem()]);
    if (!r || r.ok !== true) throw new Error('HARNESS: the invite of slot ' + s + ' answered ' + JSON.stringify(r && r.error));
  }
  if (falls) await as(db, A, `select public.hr_company_line_set('if_one_falls', $1, $2::uuid)`, [falls, idem()]);
  const r = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [THICKET, idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the party start answered ' + JSON.stringify(r && r.error));
  await shift(db, secs);
  await settleNow(db, M);
  return one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [A]);
}
/* That hero's Leave, and the minute it lands in, the browser closed. */
async function leaveLands(db, M, uid, slot) {
  const r = await as(db, uid, 'select public.hr_hunt_leave($1, $2::uuid)', [slot, idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the leave of slot ' + slot + ' answered ' + JSON.stringify(r));
  await shift(db, 60);
  await settleNow(db, M, uid);
}
/* A COMPANY HOME TOGETHER AT ITS LEAVER'S INSTANT (1120-carry-on-company-home.sql's case). A Leave brings nobody home since
   lane/leave-one-hero (LEAVES_ALONE), so the state 1120 plans for comes only from a mate's own end (its stamina, its supplies) on the very
   boundary that hero's Leave lands on, under All come home: the leaver `left`, every other open seat of its instance `party_member_left`,
   one instant. Written as the settle closes them (hr_hunt_close), the plan's input. */
async function homeTogether(db, uid, slot) {
  await db.query(`select public.hr_hunt_close(h.id, case when h.user_id = $1 and h.slot = $2 then 'left' else 'party_member_left' end, now(), true)
                    from public.hunt_sessions h
                   where h.ended_at is null
                     and h.instance_id = (select s.instance_id from public.hunt_sessions s where s.user_id = $1 and s.slot = $2 and s.ended_at is null)`, [uid, slot]);
}
const endsOf = async (db, uid) => (await q(db, 'select slot, end_reason from public.hunt_sessions where user_id = $1 order by slot, entered_at', [uid])).map((e) => e.slot + ':' + (e.end_reason || 'open')).join(' ');
const statesOf = (p) => (p && Array.isArray(p.heroes) ? p.heroes : []).map((h) => h.slot + ':' + h.state + (h.state === 'no' || h.state === 'parked' ? '/' + h.why : '')).join(' ');
const ALL_GO = '0:go 1:go 2:go 3:go';
const oneEnd = (reasons) => reasons.map((why, s) => s + ':' + why).join(' ');
async function homeArm(db, M) {
  const bad = [];
  const S = await imp('src/shell/carry-on.js');
  const I = await imp('src/session/carry-on-intents.js');
  const words = (p) => S.carryLinesOf(I.planOf(p)).map((l) => l.text);
  /* the whole-account press on that plan: all four open in the party's one instance, hero 0 still leading; two more presses with the same
     key and a new one start nothing */
  const pressed = async (what, party) => {
    const p = await plan(db, A);
    if (statesOf(p) !== ALL_GO || p.go !== 4) { bad.push(`CO-HOME ${what}: the plan reads ${statesOf(p)}`); return; }
    if (words(p).filter((w) => /\. Goes with the party\./.test(w)).length !== 4 || !/^Wren: Meadowbrook Thicket\. Goes with the party\./.test(words(p)[0])) bad.push(`CO-HOME ${what}: the card reads ${JSON.stringify(words(p))}`);
    const key = idem();
    const v = await press(db, A, p.gold, null, key);
    const open = await openOf(db, A);
    if (!v || v.went !== 4 || open.length !== 4 || open.some((o) => o.instance_id !== party || o.hunt_id !== THICKET)) bad.push(`CO-HOME ${what}: the press sent ${v && v.went} (${statesOf(v)}), open ${JSON.stringify(open.map((o) => o.slot))}`);
    if (Number(await one(db, 'select leader_slot from public.hunt_parties where id = $1', [party])) !== 0) bad.push(`CO-HOME ${what}: the press handed the party on`);
    await press(db, A, p.gold, null, key);
    const again = await press(db, A, 0);
    if (!again || again.error !== 'nothing_to_carry_on' || (await openOf(db, A)).length !== 4) bad.push(`CO-HOME ${what}: a second press answered ${JSON.stringify(again && again.error)}`);
  };
  const scene = (fn) => H.inTx(db, fn);
  /* BROWSER CLOSED. (a) THE LEADER'S LEAVE IS HERS ALONE under All come home too (lane/leave-one-hero, LEAVES_ALONE): the rest hunt on, the
     card says she stays in town and they hunt, at once and an hour later, and the press sends nobody. Then the company home WITH her at her
     instant (a mate's own end on the boundary her Leave lands on, homeTogether), a short hunt and a long one: the same plan, an hour later as
     at once, sends all four */
  await scene(async () => {
    await companyOut(db, M);
    await leaveLands(db, M, A, 0);
    if (await endsOf(db, A) !== oneEnd(['left', 'open', 'open', 'open'])) { bad.push(`CO-HOME the leader's Leave sent the company home: ${await endsOf(db, A)}`); return; }
    const hers = ['Wren stays in town: left the hunt.'].concat(['Bryn', 'Tess', 'Dorn'].map((n) => n + ' is hunting Meadowbrook Thicket.'));
    for (const later of [0, 3600]) {
      await shift(db, later);
      const p = await plan(db, A);
      if (statesOf(p) !== '0:parked/left 1:busy 2:busy 3:busy' || JSON.stringify(words(p)) !== JSON.stringify(hers)) bad.push(`CO-HOME her Leave alone, ${later} s on: the plan reads ${statesOf(p)}, the card ${JSON.stringify(words(p))}`);
    }
    const none = await press(db, A, 0);
    if (!none || none.error !== 'nothing_to_carry_on' || (await openOf(db, A)).length !== 3) bad.push(`CO-HOME her Leave alone: the press answered ${JSON.stringify(none && (none.error || statesOf(none)))}`);
  });
  for (const secs of [40, 2100]) await scene(async () => {
    const party = await companyOut(db, M, secs);
    await homeTogether(db, A, 0);
    const ends = await endsOf(db, A);
    if (ends !== oneEnd(['left', 'party_member_left', 'party_member_left', 'party_member_left'])) { bad.push(`CO-HOME HARNESS: home together after ${secs} s ended ${ends}`); return; }
    const at = statesOf(await plan(db, A));
    await shift(db, 3600);
    if (at !== ALL_GO) bad.push(`CO-HOME home together after ${secs} s: at once the plan reads ${at}`);
    await pressed(`home together after ${secs} s`, party);
  });
  /* (b) A MEMBER'S LEAVE is hers alone: the leader and the rest hunt on, the card parks her */
  await scene(async () => {
    await companyOut(db, M);
    await leaveLands(db, M, A, 2);
    if (await endsOf(db, A) !== oneEnd(['open', 'open', 'left', 'open'])) bad.push(`CO-HOME a member's Leave ended ${await endsOf(db, A)}, want hers alone`);
    const p = await plan(db, A);
    if (statesOf(p) !== '0:busy 1:busy 2:parked/left 3:busy') bad.push(`CO-HOME a member's Leave alone: the plan reads ${statesOf(p)}`);
  });
  /* ...and the company home together at a member's Leave instant (homeTogether): all four, the member too */
  await scene(async () => {
    const party = await companyOut(db, M);
    await homeTogether(db, A, 2);
    if (await endsOf(db, A) !== oneEnd(['party_member_left', 'party_member_left', 'left', 'party_member_left'])) { bad.push(`CO-HOME HARNESS: home together at a member's leave ended ${await endsOf(db, A)}`); return; }
    await shift(db, 3600);
    await pressed("home together at a member's leave", party);
  });
  /* (c) STAMINA: the leader's ran out, the rest came home with her; rested an hour, all four */
  await scene(async () => {
    const party = await companyOut(db, M, 300);
    await db.query(`update public.player_state set stamina_ms = 20000 where user_id = $1 and slot = 0`, [A]);
    await shift(db, 120);
    await settleNow(db, M);
    if (await endsOf(db, A) !== oneEnd(['stamina', 'party_member_left', 'party_member_left', 'party_member_left'])) bad.push(`CO-HOME HARNESS: the leader's stamina ended ${await endsOf(db, A)}`);
    await db.query('update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1 and slot = 0', [A]);
    const p = await plan(db, A);
    if (statesOf(p) !== '0:no/no_stamina 1:go 2:go 3:go' || words(p)[0] !== 'Wren stays in town: no stamina left.') bad.push(`CO-HOME stamina: spent, the plan reads ${statesOf(p)}, the card ${JSON.stringify(words(p)[0])}`);
    await shift(db, 3600);
    await pressed('stamina', party);
  });
  /* (d) A DEATH: the leader's, the rest home by the rule: all four (the engine's death: hunt-sessions-settle.mjs PARTY-LEAVE-DIED) */
  await scene(async () => {
    const party = await companyOut(db, M);
    await db.query(`select public.hr_hunt_close(h.id, case h.slot when 0 then 'died' else 'party_member_died' end, now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [A]);
    await shift(db, 3600);
    await pressed('a death', party);
  });
  /* (e) THE REST HUNT ON: her Leave is hers alone, and it stays hers when they come home together later by another's stamina */
  await scene(async () => {
    await companyOut(db, M, 40, 'hunt_on');
    await leaveLands(db, M, A, 0);
    if (await endsOf(db, A) !== oneEnd(['left', 'open', 'open', 'open'])) { bad.push(`CO-HOME HARNESS: under The rest hunt on the Leave ended ${await endsOf(db, A)}`); return; }
    const mid = await plan(db, A);
    if (JSON.stringify(words(mid)) !== JSON.stringify(['Wren stays in town: left the hunt.'].concat(['Bryn', 'Tess', 'Dorn'].map((n) => n + ' is hunting Meadowbrook Thicket.')))) bad.push(`CO-HOME the rest hunt on: the card reads ${JSON.stringify(words(mid))}`);
    /* LEVER-SWEEP (1130-lever-sweep.sql; Security 2026-12-04 E-2): the line said while the party hunts plays from the party's seed horizon
       (34 s past the saved clock), so the hunt is saved to the press, a window runs past the horizon, and Bryn's stamina runs out after it */
    await settleNow(db, M);
    await as(db, A, `select public.hr_company_line_set('if_one_falls', 'all_home', $1::uuid)`, [idem()]);
    await db.query(`update public.player_state set stamina_ms = 60000 where user_id = $1 and slot = 1`, [A]);
    await shift(db, 40);
    await settleNow(db, M);
    await shift(db, 80);
    await settleNow(db, M);
    if (await endsOf(db, A) !== oneEnd(['left', 'stamina', 'party_member_left', 'party_member_left'])) bad.push(`CO-HOME HARNESS: the second end ended ${await endsOf(db, A)}`);
    await shift(db, 3600);
    const p = await plan(db, A);
    if (statesOf(p) !== '0:parked/left 1:go 2:go 3:go') bad.push(`CO-HOME a lone stop: the plan reads ${statesOf(p)}`);
    if (words(p)[0] !== 'Wren stays in town: left the hunt.') bad.push(`CO-HOME a lone stop: the card reads ${JSON.stringify(words(p)[0])}`);
    const v = await press(db, A, p.gold);
    if (!v || v.went !== 3 || (await openOf(db, A)).some((o) => o.slot === 0)) bad.push(`CO-HOME a lone stop: the press sent ${statesOf(v)}`);
  });
  /* (f) SOME CANNOT GO (a company home together at her Leave's instant, homeTogether): each is named; and a company that all stays leaves its
     leaver where the player put her */
  await scene(async () => {
    await companyOut(db, M);
    await homeTogether(db, A, 0);
    await db.query('update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1 and slot = 3', [A]);
    let p = await plan(db, A);
    if (statesOf(p) !== '0:go 1:go 2:go 3:no/no_stamina' || words(p)[3] !== 'Dorn stays in town: no stamina left.') bad.push(`CO-HOME one stays: the plan reads ${statesOf(p)}, the card ${JSON.stringify(words(p))}`);
    await db.query('update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1 and slot in (1, 2)', [A]);
    p = await plan(db, A);
    if (statesOf(p) !== '0:parked/left 1:no/no_stamina 2:no/no_stamina 3:no/no_stamina' || p.go !== 0) bad.push(`CO-HOME the company stays: the plan reads ${statesOf(p)}`);
  });
  /* (g) ANOTHER ACCOUNT'S LEADER (the party home together at one hero's Leave instant, homeTogether): the guest whose company came home with
     its Leave waits with its mate for that leader; home together at the leader's Leave, both wait */
  for (const leaver of [A, B]) await scene(async () => {
    await heroes(db, M, A, 2, 400);
    await heroes(db, M, B, 1, 400);
    for (const [u, s] of [[A, 0], [A, 1], [B, 0]]) await levelTo(db, M, u, s, 10);
    for (const s of [0, 1]) {
      await as(db, B, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', [NAMES[A][s], idem()]);
      const inv = await one(db, 'select id from public.hunt_party_invites where to_user = $1 and to_slot = $2 order by created_at desc limit 1', [A, s]);
      const r = await as(db, A, 'select public.hr_hunt_party_accept($1, $2::uuid, $3::uuid)', [s, inv, idem()]);
      if (!r || r.ok !== true) throw new Error('HARNESS: the accept answered ' + JSON.stringify(r && r.error));
    }
    const r = await as(db, B, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [THICKET, idem()]);
    if (!r || r.ok !== true) throw new Error('HARNESS: the guest party start answered ' + JSON.stringify(r && r.error));
    await shift(db, 40);
    await settleNow(db, M, B);
    await homeTogether(db, leaver, 0);
    await shift(db, 3600);
    const own = leaver === A ? '0:left 1:party_member_left' : '0:party_member_left 1:party_member_left';
    if (await endsOf(db, A) !== own) bad.push(`CO-HOME HARNESS: a guest party ended ${await endsOf(db, A)} / ${await endsOf(db, B)}`);
    const p = await plan(db, A), b = await plan(db, B);
    if (statesOf(p) !== (leaver === A ? '0:parked/left 1:no/party_leader' : '0:no/party_leader 1:no/party_leader') || p.go !== 0) bad.push(`CO-HOME a guest of another leader: the plan reads ${statesOf(p)}`);
    if (words(p)[1] !== 'Bryn is waiting for Marlow, the party leader.') bad.push(`CO-HOME a guest of another leader: the card reads ${JSON.stringify(words(p))}`);
    if (statesOf(b) !== (leaver === A ? '0:go' : '0:parked/left')) bad.push(`CO-HOME the other account's leader: its plan reads ${statesOf(b)}`);
  });
  /* (h) THE WHOLE ACCOUNT'S PRESS WITH ONE HERO AT A JOB: it never hunted, so it stays planned beside its partner unseated, and a hero taken out by hand alone stays too */
  await scene(async () => {
    await heroes(db, M, A, 3, 400);
    for (const s of [0, 1, 2]) await levelTo(db, M, A, s, 10);
    for (const s of [0, 2]) {
      const r = await as(db, A, 'select public.hr_hunt_enter($1, $2, $3::jsonb, 0, null, $4::uuid)', [s, THICKET, '[]', idem()]);
      if (!r || r.ok !== true) throw new Error('HARNESS: the enter of slot ' + s + ' answered ' + JSON.stringify(r && r.error));
    }
    await db.query(`select public.hr_hunt_close(h.id, case h.slot when 2 then 'left' else 'stamina' end, now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null`, [A]);
    await shift(db, 3600);
    await db.query('insert into public.hero_plans (user_id, slot, party_with) values ($1, 1, 0) on conflict (user_id, slot) do update set party_with = 0', [A]);
    await db.query(`insert into public.trade_jobs (user_id, slot, idem, recipe, kind, trade, face, band, rung, level, count, fee, inputs, took, seed, started_at, ends_at)
      select $1, 1, gen_random_uuid(), 'probe_job', kind, 'probe', $2, 0, 1, 1, 1, 0, '{}'::jsonb, '{}'::jsonb, 1, now(), now() + interval '1 hour' from public.hr_trade_kinds order by kind limit 1`, [A, FOOD]);
    const p = await plan(db, A);
    const v = await press(db, A, p.gold);
    if (statesOf(p) !== '0:go 2:parked/left' || !v || v.went !== 1) bad.push(`CO-HOME a hero at a job: the plan reads ${statesOf(p)}, the press ${statesOf(v)}`);
    const seat = await one(db, 'select public.hr_hunt_party_of($1::uuid, 1)', [A]), planned = await one(db, 'select party_with from public.hero_plans where user_id = $1 and slot = 1', [A]);
    if (seat !== null || Number(planned) !== 0) bad.push(`CO-HOME a hero at a job was seated by the press (party ${seat}, planned beside ${planned})`);
  });
  bad.push(...await homeViewed(db, M));
  return bad;
}
/* THE HUNT VIEWED: the real client watches the four hunts. (1) THE LEADER'S PAGE PRESSES LEAVE (lane/leave-one-hero): hers ends `left` and
   every mate's page still shows its hunt open, under All come home. (2) The company home together at her instant (homeTogether), the page
   closes, the player returns. WHEN THE CARD COMES is the absence's length, never the hunt's (QA pass 13 read it as 30 minute hunts: its 40 s
   ones came back after 46 min): the idle line of a mate brought home is told from IDLE_AWAY_MIN_MS (60 min) after its last stamp, and the
   leader, who left by hand, has none. The plan is the same at both. */
async function homeViewed(db, M) {
  const bad = [];
  const S = await imp('src/shell/carry-on.js');
  const HS = await imp('src/session/hunt-sections.js');
  const AR = await imp('src/shell/away-recap.js');
  await H.inTx(db, async () => {
    await companyOut(db, M);
    const { list } = await clientOf(db, A, [0, 1, 2, 3]);
    const left = await list[0].leaveHunt();
    if (!left || left.ok !== true) { bad.push('CO-HOME viewed HARNESS: the Leave answered ' + JSON.stringify(left)); return; }
    await shift(db, 60);
    await settleNow(db, M);
    for (const cs of list) await cs.load();
    const shown = list.map((cs) => { const h = HS.huntOf(cs); return cs.slot + ':' + (!h ? 'none' : h.ended ? h.endReason : 'open'); }).join(' ');
    if (shown !== '0:left 1:open 2:open 3:open') bad.push(`CO-HOME viewed: the leader's Leave left the pages showing ${shown}, want hers alone`);
  });
  for (const secs of [40, 2100]) await H.inTx(db, async () => {
    const party = await companyOut(db, M, secs);
    const { server, list, ctx } = await clientOf(db, A, [0, 1, 2, 3]);
    for (const cs of list) AR.stampAway(cs);
    await homeTogether(db, A, 0);
    await shift(db, 60);
    for (const cs of list) { await cs.load(); AR.stampAway(cs); }
    const stamps = list.map((cs) => Object.assign({}, cs.record.residue.awaySeen));
    if (list.some((cs, i) => !HS.huntOf(cs) || !HS.huntOf(cs).ended || stamps[i].s !== HS.huntOf(cs).sessionId)) { bad.push(`CO-HOME viewed HARNESS after ${secs} s: the pages hold ${JSON.stringify(stamps)}`); return; }
    /* who the card would tell after `min` minutes away: the heroes with an away line */
    const told = async (min, more) => {
      await shift(db, more * 60);
      for (const cs of list) await cs.load();
      return list.filter((cs, i) => AR.awayRecapFrom(cs, Object.assign({}, stamps[i], { at: stamps[i].at - min * 60000 }))).map((cs) => cs.slot).join();
    };
    const at46 = await told(46, 46), at59 = await told(59, 13), at61 = await told(61, 2);
    if (at46 !== '' || at59 !== '' || at61 !== '1,2,3') bad.push(`CO-HOME the card comes after ${secs} s of hunting: at 46, 59 and 61 min away it tells heroes [${at46}] [${at59}] [${at61}], want none, none, 1,2,3`);
    const p = await cardPlan(S, ctx);
    const said = p ? S.carryLinesOf(p).map((l) => l.text) : [];
    if (!p || statesOf(p) !== ALL_GO || !/^Wren: Meadowbrook Thicket/.test(said[0])) bad.push(`CO-HOME viewed after ${secs} s: the card reads ${JSON.stringify(said)}`);
    const before = server.calls.length;
    let gone = null;
    await S.pressCarry(ctx, () => {}, (slots) => { gone = slots; });
    const sent = server.calls.slice(before).filter(([n]) => n === 'hr_carry_on');
    if (sent.length !== 1 || sent[0][1].p_slots !== null) bad.push(`CO-HOME viewed after ${secs} s: the card sent ${JSON.stringify(sent.map((c) => c[1]))}`);
    const open = await openOf(db, A), shown = list.map((cs) => { const h = HS.huntOf(cs); return h && !h.ended ? h.huntId : null; });
    if (open.length !== 4 || open.some((o) => o.instance_id !== party) || shown.some((h) => h !== THICKET) || JSON.stringify(gone) !== '[0,1,2,3]') {
      bad.push(`CO-HOME viewed after ${secs} s: open ${JSON.stringify(open.map((o) => o.slot))}, the pages show ${JSON.stringify(shown)}`);
    }
  });
  /* ONE HERO AT A JOB NAMES NO LIST: the card's plan and press are the whole account's, so a hero taken out by hand is not sent because
     another works; the worker's line is its job, once */
  {
    const asked = [];
    const body = { ok: true, go: 1, gold: 0, heroes: [{ slot: 0, state: 'parked', why: 'left', name: 'Wren', hunt: THICKET }, { slot: 1, state: 'no', why: 'trade_job_open', name: 'Bryn', hunt: THICKET },
      { slot: 2, state: 'go', name: 'Tess', hunt: THICKET }, { slot: 3, state: 'busy', why: 'training', name: 'Dorn', hunt: 'training_yard' }] };
    const job = { id: 'j', recipe: 'iron_sword', name: 'Iron Sword', count: 1, started_at: '2026-12-03T00:00:00Z', ends_at: '2026-12-03T01:00:00Z' };
    const hero = (slot, name) => ({ slot, status: 'open', read: (k) => (k === 'name' ? name : k === 'trade_jobs' && slot === 1 ? { trades: {}, job } : undefined), async load() {}, async resync() {} });
    const all = [hero(0, 'Wren'), hero(1, 'Bryn'), hero(2, 'Tess'), hero(3, 'Dorn')];
    const account = { characters: () => all, character: (s) => all[s] || null, lastRoster: () => all.map((o) => ({ slot: o.slot, exists: true })),
      server: { rpc: async (name, args) => { asked.push([name, args && args.p_slots]); return { ok: true, body: Object.assign({}, body, { went: 1 }) }; } } };
    const ctx = { account, character: all[0], peers: () => all };
    const p = await cardPlan(S, ctx);
    await S.pressCarry(ctx, () => {}, () => {});
    const said = p ? S.carryLinesOf(p).map((l) => l.text) : [];
    if (JSON.stringify(asked.filter(([n]) => /carry_on/.test(n)).map(([n, s]) => n + ':' + s)) !== '["hr_carry_on_plan:null","hr_carry_on:null"]') bad.push('CO-HOME the card with a hero at a job asked ' + JSON.stringify(asked));
    if (said[0] !== 'Wren stays in town: left the hunt.' || said[3] !== 'Dorn is training.') bad.push('CO-HOME the card with a hero at a job reads ' + JSON.stringify(said));
  }
  return bad;
}

/* ── CO-AWAY: ONE RULE FOR A SEAT THAT IS AWAY, BY BOTH DOORS, BROWSER CLOSED (1127-party-start-leaves-away.sql; QA pass 15 B: Brannoc's Enter
   with party answered "Hunt not started. Corwenna is away." while the away card's Carry on had gone without her) ── */
async function awayArm(db, M) {
  const bad = [];
  return H.inTx(db, async () => {
    await heroes(db, M, A, 1, 400);
    await heroes(db, M, B, 1, 400);
    for (const u of [A, B]) await levelTo(db, M, u, 0, 10);
    const r = await as(db, A, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', [NAMES[B][0], idem()]);
    if (!r || r.ok !== true) return ['CO-AWAY HARNESS: the invite answered ' + JSON.stringify(r && r.error)];
    const inv = await one(db, 'select id from public.hunt_party_invites where to_user = $1 and to_slot = 0 order by created_at desc limit 1', [B]);
    const ac = await as(db, B, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [inv, idem()]);
    if (!ac || ac.ok !== true) return ['CO-AWAY HARNESS: the accept answered ' + JSON.stringify(ac && ac.error)];
    const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [A]);
    /* Wren's page is open; Marlow's closed two minutes ago (seat kept eight more) */
    await db.query(`insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now()), ($2, 0, now() - interval '2 minutes')
                    on conflict (user_id) do update set seen_at = excluded.seen_at`, [A, B]);
    await db.query("update public.hunt_party_members set joined_at = now() - interval '2 minutes' where party_id = $1", [party]);
    const marlow = async () => (await q(db, `select (select count(*)::int from public.hunt_sessions where user_id = $1) sessions,
      (select count(*)::int from public.hunt_party_members where party_id = $2 and user_id = $1) seated,
      (select joined_at = now() - interval '2 minutes' from public.hunt_party_members where party_id = $2 and user_id = $1) clock`, [B, party]))[0];
    /* NOTHING PAID IS LOST TO THE WAIT: Wren holds two bought blocks (a 16 h pool) and sat a day idle; the pool reads whole */
    await db.query("update public.player_state set stamina_ms = 57600000, stamina_at = now() - interval '1 day' where user_id = $1 and slot = 0", [A]);
    const pool = Number(await one(db, 'select public.hr_stamina_of($1::uuid, 0, now())::text', [A]));
    if (pool !== 57600000) bad.push('CO-AWAY a day idle lowered the bought pool to ' + pool);
    /* (a) ENTER WITH PARTY: Wren walks in on the party's instance, Marlow is named and stays seated, untouched, on the same clock */
    const s = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [THICKET, idem()]);
    const open = await openOf(db, A);
    if (!s || s.ok !== true || s.entered !== 1 || JSON.stringify((s.left || []).map((x) => x.name + ':' + x.error)) !== '["Marlow:away"]'
      || open.length !== 1 || open[0].instance_id !== party) bad.push('CO-AWAY Start Hunt answered ' + JSON.stringify(s && (s.error || s.left)) + ', open ' + JSON.stringify(open));
    let m = await marlow();
    if (m.sessions || m.seated !== 1 || m.clock !== true) bad.push('CO-AWAY Start Hunt touched the away seat: ' + JSON.stringify(m));
    /* ...the browser closes: the world tick settles the instance with Wren alone until her hunt ends on stamina; Marlow is never in it */
    await backdate(db, A, 6, 60000);
    await tickUntilHome(db, M, A);
    if (await endsOf(db, A) !== '0:stamina') bad.push('CO-AWAY the tick ended ' + await endsOf(db, A));
    m = await marlow();
    if (m.sessions || m.seated !== 1) bad.push('CO-AWAY the world tick touched the away seat: ' + JSON.stringify(m));
    /* (b) CARRY ON, the other door, on the same party: the same answer, Wren goes, Marlow stays seated on the same clock */
    await db.query('update public.player_state set stamina_ms = 36000000, stamina_at = now() where user_id = $1 and slot = 0', [A]);
    await ageEnded(db, A);
    const p = await plan(db, A);
    const v = await press(db, A, p ? p.gold : 0);
    const again = await openOf(db, A);
    if (!v || v.went !== 1 || again.length !== 1 || again[0].instance_id !== party) bad.push('CO-AWAY Carry on answered ' + JSON.stringify(v && (v.error || v.went)) + ', open ' + JSON.stringify(again));
    m = await marlow();
    if (m.sessions || m.seated !== 1 || m.clock !== true) bad.push('CO-AWAY Carry on touched the away seat: ' + JSON.stringify(m));
    /* ...unseen past the keep, the sweep drops Marlow, and Wren hunts on */
    await db.query("update public.social_presence set seen_at = now() - interval '11 minutes' where user_id = $1", [B]);
    await db.query("update public.hunt_party_members set joined_at = now() - interval '11 minutes' where party_id = $1 and user_id = $2", [party, B]);
    await db.query('select public.hr_hunt_party_sweep(200)');
    m = await marlow();
    if (m.seated !== 0 || (await openOf(db, A)).length !== 1) bad.push('CO-AWAY the sweep past the keep: Marlow seated ' + m.seated + ', Wren open ' + (await openOf(db, A)).length);
    return bad;
  });
}

/* ── CO-FRIENDS ───────────────────────────────────────────────────────── */
/** Wren and Bryn (A, slots 0 and 1) in one party with a friend, Marlow (B, slot 0), all in town and Level 8; `at(u, ago)` says when a player was last seen. */
export async function friendsParty(db, M) {
  await heroes(db, M, A, 2, 400);
  await heroes(db, M, B, 1, 400);
  for (const [u, s] of [[A, 0], [A, 1], [B, 0]]) await levelTo(db, M, u, s, 8);
  await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', [A, B]);
  let r = await as(db, A, 'select public.hr_hunt_party_invite_own(0, 1, $1::uuid)', [idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the own invite answered ' + JSON.stringify(r));
  r = await as(db, A, 'select public.hr_hunt_party_invite(0, $1, $2::uuid)', [NAMES[B][0], idem()]);
  const inv = await one(db, 'select id from public.hunt_party_invites where to_user = $1 order by created_at desc limit 1', [B]);
  r = await as(db, B, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [inv, idem()]);
  if (!r || r.ok !== true) throw new Error('HARNESS: the accept answered ' + JSON.stringify(r));
  const party = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)', [A]);
  const at = async (u, ago) => {
    await db.query('insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now() - $2::interval) on conflict (user_id) do update set seen_at = excluded.seen_at', [u, ago]);
    await db.query("update public.hunt_party_members set joined_at = now() - interval '1 day' where party_id = $1", [party]);
  };
  await at(A, '0 seconds'); await at(B, '0 seconds');
  return { A, B, party, at, THICKET };
}
async function friendsArm(db, M) {
  const bad = [];
  return H.inTx(db, async () => {
    const { party, at } = await friendsParty(db, M);
    const lead = async () => (await one(db, 'select leader_user from public.hunt_parties where id = $1', [party]));
    /* every hunt of both ends with nobody watching, and everyone is rested for the next */
    const home = async () => {
      for (const u of [A, B]) await backdate(db, u, 6, 60000);
      await tickUntilHome(db, M, A); await tickUntilHome(db, M, B);
      for (const u of [A, B]) await ageEnded(db, u);
      await db.query('update public.player_state set stamina_ms = 36000000, stamina_at = now() where user_id in ($1, $2)', [A, B]);
    };
    const out = async () => ((await q(db, 'select user_id, slot from public.hunt_sessions where instance_id = $1 and ended_at is null order by user_id, slot', [party])).map((h) => (h.user_id === A ? 'A' : 'B') + h.slot)).sort().join();
    const r = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [THICKET, idem()]);
    if (!r || r.ok !== true || await out() !== 'A0,A1,B0') return ['CO-FRIENDS HARNESS: the first Start answered ' + JSON.stringify(r && (r.error || r.entered))];
    await home();
    if (await out() !== '') return ['CO-FRIENDS HARNESS: the tick left ' + await out()];
    /* (a) the friend is here: all three, in one hunt, and the plan said so */
    let p = await plan(db, A);
    if (JSON.stringify(p.friends) !== JSON.stringify([{ go: true, name: 'Marlow', seat: 2, with: 0 }])) bad.push('CO-FRIENDS the plan names ' + JSON.stringify(p.friends));
    let v = await press(db, A, p.gold);
    if (await out() !== 'A0,A1,B0' || !v.friends || !v.friends[0] || v.friends[0].went !== true) bad.push('CO-FRIENDS the friend who is here was left out: ' + await out() + ' ' + JSON.stringify(v && (v.error || v.friends)));
    await home();
    /* ...and with the hunt viewed: the away card's own press reads the friend in its line, sends ONE hr_carry_on and lets no friend out */
    {
      const S = await imp('src/shell/carry-on.js');
      const { server, ctx } = await clientOf(db, A, [0, 1]);
      const card = await cardPlan(S, ctx);
      const said = card ? S.carryLinesOf(card).filter((l) => l.friend).map((l) => l.text) : null;
      const before = server.calls.length;
      await S.pressCarry(ctx, () => {}, () => {});
      const sent = server.calls.slice(before).filter(([n]) => n === 'hr_carry_on').length;
      if (!said || said.length !== 1 || !/^Marlow\b/.test(said[0]) || sent !== 1 || await out() !== 'A0,A1,B0') bad.push('CO-FRIENDS viewed, the card names ' + JSON.stringify(said) + ', sent ' + sent + ', out ' + await out());
    }
    await home();
    /* (b) the friend is away: named, kept, and joins with its own press */
    await at(B, '9 hours');
    p = await plan(db, A);
    v = await press(db, A, p.gold);
    if (await out() !== 'A0,A1' || !p.friends[0] || p.friends[0].go !== false || p.friends[0].why !== 'away' || v.friends[0].went || v.friends[0].why !== 'away') bad.push('CO-FRIENDS a friend who is away: out ' + await out() + ', plan ' + JSON.stringify(p.friends) + ', press ' + JSON.stringify(v && v.friends));
    await at(B, '0 seconds');
    p = await plan(db, B);
    v = await press(db, B, p.gold);
    if (await out() !== 'A0,A1,B0' || await lead() !== A) bad.push('CO-FRIENDS the friend\'s own Carry on did not join the hunt: ' + await out() + ' ' + JSON.stringify(v && v.error));
    await home();
    /* (c) the friend is here and cannot go: named, and the others go */
    await db.query('update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1', [B]);
    p = await plan(db, A);
    v = await press(db, A, p.gold);
    if (await out() !== 'A0,A1' || v.friends[0].why !== 'no_stamina') bad.push('CO-FRIENDS a friend with no stamina: out ' + await out() + ', ' + JSON.stringify(v && (v.error || v.friends)));
    await home();
    /* (d) the friend presses while the leader is here: the leader starts it */
    p = await plan(db, B);
    if (p.go !== 0 || (p.heroes[0] || {}).why !== 'party_leader') bad.push('CO-FRIENDS a member\'s press beside its leader reads ' + JSON.stringify(p.heroes));
    /* ...and while the leader is away: the lead passes, the hunt starts, the leader's heroes stay seated in town */
    await at(A, '9 hours');
    p = await plan(db, B);
    v = await press(db, B, p.gold);
    if (await out() !== 'B0' || await lead() !== B || JSON.stringify((v.friends || []).map((f) => f.name + ':' + f.why)) !== '["Wren:away","Bryn:away"]') bad.push('CO-FRIENDS a member\'s press with the leader away: out ' + await out() + ', ' + JSON.stringify(v && (v.error || v.friends)));
    /* ...and the old leader's Carry on, back in the game, walks both in */
    await at(A, '0 seconds');
    p = await plan(db, A);
    v = await press(db, A, p.gold);
    if (await out() !== 'A0,A1,B0') bad.push('CO-FRIENDS the first leader could not follow: ' + await out() + ' ' + JSON.stringify(v && v.error));
    return bad;
  });
}

/* ── CO-SAFE (Security review 2026-12-22 of S-189): what another account's press may never do to a hero ── */
async function safeArm(db, M) {
  const bad = [];
  return H.inTx(db, async () => {
    const { party, at } = await friendsParty(db, M);
    const lead = async () => ((await one(db, 'select leader_user from public.hunt_parties where id = $1', [party])) === A ? 'A' : 'B');
    const out = async () => (await q(db, 'select user_id, slot from public.hunt_sessions where instance_id = $1 and ended_at is null', [party])).map((h) => (h.user_id === A ? 'A' : 'B') + h.slot).sort().join();
    /* the plan's stance follows its Depth Limit (3600-one-depth-rule.sql): bold past Depth 25 */
    const risk = (u, r) => db.query('insert into public.hero_plans as hp (user_id, slot, depth_limit) values ($1, 0, $2) on conflict (user_id, slot) do update set depth_limit = excluded.depth_limit', [u, r === 'bold' ? 35 : 25]);
    const close = async (u, why) => { await db.query('select public.hr_hunt_close(h.id, $2, now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null', [u, why]); };
    const home = async (whyB = 'stamina') => {
      await close(B, whyB); await close(A, 'stamina');
      for (const u of [A, B]) { await backdate(db, u, 6, 60000); await ageEnded(db, u); }
      await db.query("update public.player_state set stamina_ms = 36000000, stamina_at = now(), active_kind = 'idle', active_id = null where user_id in ($1, $2)", [A, B]);
      await db.query('delete from public.hr_rate_counters where user_id in ($1, $2)', [A, B]);
    };
    const go = async (u) => { const p = await plan(db, u); return { p, v: await press(db, u, p.gold) }; };
    const friend = (r) => { const f = ((r.v && r.v.friends) || [])[0] || {}; return f.went === true ? 'went' : String(f.why); };
    const notes = async (u, slot) => (await q(db, "select n->>'kind' k, n->>'who' who from jsonb_array_elements(public.hr_state_of($1, $2)->'party_notices') n", [u, slot])).map((n) => n.k + ':' + n.who).sort().join();
    const by = async () => (await q(db, 'select user_id, slot, started_by_user u, started_by_slot s from public.hunt_sessions where instance_id = $1 and ended_at is null', [party]))
      .map((h) => (h.user_id === A ? 'A' : 'B') + h.slot + '<' + (h.u ? (h.u === A ? 'A' : 'B') + h.s : '-')).sort().join();
    await risk(A, 'steady'); await risk(B, 'steady');
    /* a party's Start says whose press it was, on the other account's hero alone */
    const r0 = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [THICKET, idem()]);
    if (!r0 || r0.ok !== true) return ['CO-SAFE HARNESS: the first Start answered ' + JSON.stringify(r0 && r0.error)];
    if (await by() !== 'A0<-,A1<-,B0<A0') bad.push('CO-SAFE a Start is signed ' + await by());
    await home();
    /* ...a Carry on too, and the hero it took hears who and where */
    let r = await go(A);
    if (friend(r) !== 'went' || await by() !== 'A0<-,A1<-,B0<A0') bad.push('CO-SAFE a Carry on is signed ' + await by() + ', the friend ' + friend(r));
    if (await notes(B, 0) !== 'brought:Wren') bad.push('CO-SAFE the hero brought in reads ' + await notes(B, 0));
    /* (1) its own Leave stands, until it hunts with the party again */
    await home('left');
    r = await go(A);
    if (friend(r) !== 'stays' || r.p.friends[0].go || await out() !== 'A0,A1') bad.push('CO-SAFE a friend who left by hand is walked back in: ' + friend(r) + ', out ' + await out());
    const back = await as(db, B, 'select public.hr_hunt_enter(0, $1, $2::jsonb, 0, null, $3::uuid)', [THICKET, '[]', idem()]);
    if (!back || back.ok !== true) bad.push('CO-SAFE the friend could not go back in on their own: ' + JSON.stringify(back && back.error));
    await home();
    r = await go(A);
    if (friend(r) !== 'went') bad.push('CO-SAFE a friend back in the party stays out: ' + friend(r));
    /* ...and under the ground's Level it hears so, as from a leader's pick */
    await home();
    await db.query('delete from public.party_notices');
    const floor = await one(db, 'select band_min from public.hr_hunts where hunt_id = $1', [THICKET]);
    await db.query('update public.hr_hunts set band_min = 9 where hunt_id = $1', [THICKET]);
    r = await go(A);
    if (friend(r) !== 'went' || await notes(B, 0) !== 'brought:Wren,ground_warn:Wren') bad.push('CO-SAFE a friend under the ground\'s Level hears ' + await notes(B, 0) + ', ' + friend(r));
    await db.query('update public.hr_hunts set band_min = $2 where hunt_id = $1', [THICKET, floor]);
    /* ...a removal is not their own word, once they take a seat again */
    await home('left');
    await db.query('update public.hunt_sessions set removed_by_user = $1, removed_by_slot = 0 where user_id = $2', [A, B]);
    r = await go(A);
    if (friend(r) !== 'went') bad.push('CO-SAFE a friend removed once and back in the party stays out: ' + friend(r));
    /* (2) a block either way */
    for (const [x, y] of [[A, B], [B, A]]) {
      await home();
      await db.query('insert into public.chat_blocks (blocker_id, blocked_id) values ($1, $2)', [x, y]);
      r = await go(A);
      if (friend(r) !== 'stays' || await out() !== 'A0,A1') bad.push('CO-SAFE a blocked player\'s hero is walked in: ' + friend(r));
      await db.query('delete from public.chat_blocks where blocker_id = $1', [x]);
    }
    /* (3) no hero is walked into a hunt that can kill it, but one that plays such hunts and came home alive */
    await home();
    await risk(A, 'bold');
    r = await go(A);
    if (friend(r) !== 'bold_own' || r.p.friends[0].why !== 'bold_own' || await out() !== 'A0,A1') bad.push('CO-SAFE a friend on Steady is walked into a Bold hunt: ' + friend(r) + ', out ' + await out());
    await home();
    await risk(B, 'bold');
    r = await go(A);
    if (friend(r) !== 'went') bad.push('CO-SAFE a friend on Bold too stays out of a Bold hunt: ' + friend(r));
    await home('died');
    r = await go(A);
    if (friend(r) !== 'bold_own') bad.push('CO-SAFE a friend who just died is walked into a Bold hunt: ' + friend(r));
    /* ...nor after a hunt nobody dies in since, until its own player sends it (2130-party-start-rules.sql); a death on its own press keeps it in town while it is its last hunt */
    await home();
    await risk(A, 'steady');
    r = await go(A);
    if (friend(r) !== 'went') bad.push('CO-SAFE a friend who died stays out of a Steady hunt: ' + friend(r));
    await home();
    await risk(A, 'bold');
    r = await go(A);
    if (friend(r) !== 'bold_own') bad.push('CO-SAFE a friend who died, then a Steady hunt, is walked into a Bold hunt: ' + friend(r));
    const mine = await as(db, B, "select public.hr_hunt_enter(0, $1, '[]'::jsonb, 0, null, $2::uuid, 'bold')", [THICKET, idem()]);
    if (!mine || mine.ok !== true) bad.push('CO-SAFE HARNESS: the friend\'s own Join on Bold answered ' + JSON.stringify(mine && mine.error));
    await home('died');
    r = await go(A);
    if (friend(r) !== 'bold_own') bad.push('CO-SAFE a friend who just died on its own Join is walked into a Bold hunt: ' + friend(r));
    await home();
    /* (4) the lead: never a stranger's, nor a blocked player's */
    await risk(A, 'steady');
    await at(A, '9 hours');
    await db.query('delete from public.party_notices');
    await db.query('delete from public.friend_links');
    r = await go(B);
    if (r.p.go !== 0 || r.p.heroes[0].why !== 'party_leader' || await lead() !== 'A' || await out() !== '') bad.push('CO-SAFE a stranger takes the lead: ' + JSON.stringify(r.p.heroes[0]) + ', leads ' + await lead() + ', out ' + await out());
    if (bad.length) return bad;
    await db.query('insert into public.friend_links (user_lo, user_hi) values (least($1::uuid, $2::uuid), greatest($1::uuid, $2::uuid))', [A, B]);
    /* ...all or nothing: the play cap says no in the plan, a door that says no at the press leaves the lead */
    await db.query("insert into public.player_state (user_id, slot, active_kind, active_id) select $1, s, 'artisan', 'x' from generate_series(1, 4) s", [B]);
    let p = await plan(db, B);
    if ((p.heroes.find((h) => h.slot === 0) || {}).why !== 'too_many_playing') bad.push('CO-SAFE the plan forgets the play cap: ' + JSON.stringify(p.heroes));
    await db.query('delete from public.player_state where user_id = $1 and slot > 0', [B]);
    await db.exec(`create function pg_temp.no_door() returns trigger language plpgsql as $t$ begin raise exception using errcode = 'HRJ01', message = 'trade_job_open'; end $t$;
      create trigger co_safe_no_door before insert on public.hunt_sessions for each row execute function pg_temp.no_door();`);
    r = await go(B);
    await db.exec('drop trigger co_safe_no_door on public.hunt_sessions');
    if (r.p.go !== 1 || !r.v || r.v.went !== 0 || await lead() !== 'A' || (await notes(A, 0) + await notes(B, 0)) !== '') bad.push('CO-SAFE a press that sent nobody kept the lead: leads ' + await lead() + ', ' + JSON.stringify(r.v && (r.v.error || r.v.heroes.map((h) => h.why))) + ', told ' + await notes(A, 0));
    /* ...and the party keeps its Risk; the card says so before the press, and every seat hears who leads */
    await db.query('delete from public.hr_rate_counters where user_id = $1', [B]);
    r = await go(B);
    const played = await one(db, 'select risk from public.hunt_instances where id = $1', [party]);
    if (await lead() !== 'B' || played !== 'steady' || r.p.heroes[0].risk !== 'steady') bad.push('CO-SAFE the pass raised the Risk: leads ' + await lead() + ', plays ' + played + ', the plan says ' + r.p.heroes[0].risk);
    if (await notes(A, 0) !== 'led:Marlow' || await notes(A, 1) !== 'led:Marlow' || await notes(B, 0) !== 'lead:Wren') bad.push('CO-SAFE the seats hear ' + JSON.stringify([await notes(A, 0), await notes(A, 1), await notes(B, 0)]));
    /* what the card says of each: the line, and no question about a friend who goes in on their own */
    const [S, G, W, I] = [await imp('src/shell/carry-on.js'), await imp('src/shell/go-ask.js'), await imp('src/data/party-words.js'), await imp('src/session/carry-on-intents.js')];
    const card = I.planOf({ heroes: [{ slot: 0, name: 'Wren', state: 'go', hunt: THICKET, risk: 'steady', party: true }], friends: ['bold_own', 'stays', 'no_stamina'].map((why, i) => ({ name: 'F' + i, seat: i + 1, with: 0, go: false, why })) });
    const said = S.carryLinesOf(card, () => ({ risk: 'bold' })).map((l) => l.text);
    if (said[0] !== 'Wren: Meadowbrook Thicket. Goes with the party.' || said[1] !== 'F0 stays in town: each player must join a hunt past Depth 25 themselves.' || said[2] !== 'F1 stays in town' || G.friendsLeftOf(card).join() !== 'F2') bad.push('CO-SAFE the card says ' + JSON.stringify(said) + ', asks about ' + G.friendsLeftOf(card));
    const word = (kind) => W.noticeWords({ kind, who: 'Wren' }, { name: 'Marlow', ground: 'Mill Cellar' });
    if (word('led') !== 'Wren now leads the party' || word('brought') !== 'Wren started a hunt at Mill Cellar with Marlow') bad.push('CO-SAFE the notices read ' + word('led') + ' / ' + word('brought'));
    return bad;
  });
}

/* ── CO-SHOWN (1912-party-told-before-bold.sql): a hero goes into a friend's running hunt on the Risk its player was shown or a lower one, or stays in town ── */
async function shownArm(db, M) {
  const bad = [];
  return H.inTx(db, async () => {
    const { party, at } = await friendsParty(db, M);
    const [I, G, C] = [await imp('src/session/carry-on-intents.js'), await imp('src/shell/go-ask.js'), await imp('src/session/character-session.js')];
    const out = async () => (await q(db, 'select user_id, slot from public.hunt_sessions where instance_id = $1 and ended_at is null', [party])).map((h) => (h.user_id === A ? 'A' : 'B') + h.slot).sort().join();
    /* the plan's stance follows its Depth Limit (3600-one-depth-rule.sql): bold past Depth 25 */
    const risk = (u, r) => db.query('insert into public.hero_plans as hp (user_id, slot, depth_limit) values ($1, 0, $2) on conflict (user_id, slot) do update set depth_limit = excluded.depth_limit', [u, r === 'bold' ? 35 : 25]);
    const close = (u, why) => db.query('select public.hr_hunt_close(h.id, $2, now(), true) from public.hunt_sessions h where h.user_id = $1 and h.ended_at is null', [u, why]);
    /* what ended, ended before what starts next (one clock a transaction) */
    const rest = async (u) => {
      await db.query("update public.hunt_sessions set entered_at = entered_at - interval '1 hour', ended_at = ended_at - interval '30 minutes' where user_id = $1 and ended_at is not null", [u]);
      await db.query("update public.player_state set stamina_ms = 36000000, stamina_at = now(), active_kind = 'idle', active_id = null where user_id = $1", [u]);
      await db.query('delete from public.hr_rate_counters where user_id = $1', [u]);
    };
    /* the leader's hunt ends and starts again on `r` with the friend's page closed, so the friend stands in town; then the friend is back */
    const leaderOn = async (r) => {
      await close(B, 'stamina'); await close(A, 'stamina'); await rest(A); await rest(B);
      await risk(A, r); await at(B, '9 hours');
      const v = await as(db, A, 'select public.hr_hunt_party_start(0, $1, $2::uuid)', [THICKET, idem()]);
      if (!v || v.ok !== true) throw new Error('HARNESS: the Start on ' + r + ' answered ' + JSON.stringify(v && v.error));
      await at(B, '0 seconds');
    };
    const pressAs = (risks) => as(db, B, 'select public.hr_carry_on(null, 0, $1::uuid, $2::jsonb)', [idem(), risks && JSON.stringify(risks)]);
    const why = (v) => (v && v.ok === true ? (v.heroes[0].state === 'went' ? 'went' : v.heroes[0].why) : v && v.error);
    const say = async (what, v, want, stands) => { const [w, o] = [why(v), await out()]; if (w !== want || o !== stands) bad.push('CO-SHOWN ' + what + ': ' + w + ', out ' + o); };

    /* the page read the plan while the friend hunted on Steady; the hunt it joins is on Bold by the time it presses */
    await leaderOn('steady');
    const server = bridge(db, B), cs = new C.CharacterSession({ slot: 0, uid: B, server, setTimer: () => 0, clearTimer: () => {}, viewed: true });
    const account = { server, character: (s) => (s === 0 ? cs : null), characters: () => [cs] };
    await cs.load();
    const read = await I.carryOnPlan(account, cs, null), hero = (p) => (p && p.heroes[0]) || {};
    if (!read.ok || hero(read.plan).risk !== 'steady' || !hero(read.plan).running) bad.push('CO-SHOWN the plan of a friend\'s hunt on Steady reads ' + JSON.stringify(hero(read.plan)));
    if (G.carryAskOf(account, read.plan)) bad.push('CO-SHOWN a Steady hunt is asked about: ' + JSON.stringify(G.carryAskOf(account, read.plan)));
    await leaderOn('bold');
    const r = await I.carryOn(account, cs, read.plan.gold, null, [], [], read.plan);
    const sent = server.calls.filter(([n]) => n === 'hr_carry_on').map(([, a]) => JSON.stringify(a.p_risks)).join();
    if (r.ok || r.error !== 'risk_changed' || await out() !== 'A0,A1' || sent !== '{"0":"steady"}') bad.push('CO-SHOWN a press shown Steady walks into Bold: ' + (r.error || 'ok') + ', out ' + await out() + ', sent ' + sent);
    /* ...the refusal carries the plan as it stands, and the next press asks about Bold before it goes */
    const ask = G.carryAskOf(account, r.plan || { heroes: [] });
    if (hero(r.plan).risk !== 'bold' || !ask || !/^This hunt goes past Depth 25\. Heroes can die\./.test(ask.words)) bad.push('CO-SHOWN after the refusal the card asks ' + JSON.stringify([hero(r.plan).risk, ask]));
    await say('a page that showed no Risk', await pressAs({}), 'risk_changed', 'A0,A1');
    await leaderOn('steady');
    await say('a page that showed a higher Risk', await pressAs({ 0: 'bold' }), 'went', 'A0,A1,B0');
    await leaderOn('bold');
    const again = await I.carryOn(account, cs, r.plan ? r.plan.gold : 0, null, [], [], r.plan);
    if (!again.ok || await out() !== 'A0,A1,B0') bad.push('CO-SHOWN shown Bold it does not go in: ' + again.error + ', out ' + await out());

    /* a press that names no Risk (Keep Going, a page from before 1912): back into the run it came out of; never into another one on Bold it did not see */
    await db.query("update public.hunt_sessions set entered_at = entered_at - interval '2 hours' where instance_id = $1 and ended_at is null", [party]);
    await close(B, 'stamina'); await rest(B);
    await say('back into the same run', await pressAs(null), 'went', 'A0,A1,B0');
    await leaderOn('bold');
    await say('a run it was never in', await pressAs(null), 'bold_own', 'A0,A1');
    await leaderOn('steady');
    await say('a hunt nobody dies in', await pressAs(null), 'went', 'A0,A1,B0');
    /* ...but for a hero whose own Risk can kill, which came home alive */
    await leaderOn('bold');
    await risk(B, 'bold');
    await say('a hero on Bold itself', await pressAs(null), 'went', 'A0,A1,B0');
    await leaderOn('bold');
    await db.query("update public.hunt_sessions set end_reason = 'died' where id = (select id from public.hunt_sessions where user_id = $1 order by entered_at desc limit 1)", [B]);
    await say('a hero that just died', await pressAs(null), 'bold_own', 'A0,A1');
    return bad;
  });
}

const ARMS = { closed: closedArm, viewed: viewedArm, refuse: refuseArm, idem: idemArm, bless: blessArm, loot: lootArm, room: roomArm, apart: apartArm, words: wordsArm, apply: applyArm,
  four: fourArm, one: oneArm, door: doorArm, setup: setupArm, dress: dressArm, lines: linesArm, lead: leadArm, regear: regearArm, equiphunt: equipArm, controls: controlsArm,
  pending: pendingArm, carry: carryArm, home: homeArm, away: awayArm, regearparty: regearPartyArm, friends: friendsArm, safe: safeArm, shown: shownArm };

/* ── THE MUTANTS: a defect planted in the booted chain's live body (SQL) or a served copy of a client module ── */
const UNSEEN = 'public.hr_party_risk_unseen(uuid,uuid,integer,text,text,uuid)';
const FN = { plan: 'public.hr_carry_on_plan_of(uuid,integer[])', press: 'public.hr_carry_on(integer[],bigint,uuid,jsonb)', wear: 'public.hr_company_wear_apply(uuid,integer[],jsonb,uuid)',
  with: 'public.hr_carry_on_home_with(uuid,integer,uuid)', wants: 'public.hr_hunt_draw_wants(uuid,integer,bigint,jsonb)' };
const MUTANTS = [
  /* 1197-party-storage-draw.sql: the card asks each hero's even share of Storage (hr_hunt_draw_wants), the number its door would draw.
     (1132's "Storage is planned whole for every hero", the card's split planted away, plants nothing since 1197: the asks are shares that
     already fit Storage. The even split's own mutants are tests/party-storage-draw.mjs PD-CARRY's, over claims that differ; CO-CLOSED's
     four claim alike, so any fair split reads the same here.) */
  { name: 'the card asks no share of Storage for the bar\'s food (Storage first gone from Carry on)', arm: 'closed',
    want: /^CO-CLOSED (the card asks|Storage is not split|the bags went|Storage kept|\d+ withdraw)/, fn: FN.wants,
    find: '  return public.hr_hunt_draw_share(p_uid, p_slot, null);', replace: "  return '{}'::jsonb;" },
  { name: 'no Storage first: the bag goes as it is', arm: 'closed', want: /^CO-CLOSED (the bags went|Storage kept|\d+ withdraw)/, fn: FN.press,
    find: "        if public.hr_bank_move_stack(v_uid, v_slot, v_x->>'item', (v_x->>'qty')::bigint, 'withdraw', v_cap) is null then", replace: '        if false then' },
  { name: 'the party goes where the hero last was, not where its party is', arm: 'closed', want: /^CO-CLOSED/, fn: FN.plan,
    find: '      v_hunt := coalesce(v_p.hunt_id, public.hr_hero_ground_of(v_p.leader_user, v_p.leader_slot), v_hunt,', replace: "      v_hunt := coalesce('meadowbrook_thicket', v_hunt," },
  { name: 'the hours limit is dropped', arm: 'closed', want: /^CO-CLOSED slot 1 lost/, fn: FN.plan,
    find: '    v_hours := case when v_s.id is not null and v_s.hunt_id = v_hunt then v_s.hours_limit end;', replace: '    v_hours := null;' },
  /* QA pass 14: short read of what the last hunt carried (Brannoc, 22,829 held, "Short: 780") */
  { name: 'short is of what the last hunt carried, not what it spent', arm: 'closed', want: /^CO-CLOSED (short reads of what|a hero 1 held short)/, fn: FN.plan,
    find: '        v_need := greatest(v_b.qty_loaded - coalesce((v_back->>v_b.item_id)::bigint, 0), 0);', replace: '        v_need := v_b.qty_loaded;' },
  { name: 'a Tally pay that fills the bag keeps the hero home', arm: 'room', want: /^CO-ROOM with 1 free, a Tally owed the press/, fn: 'public.hr_tally_claim(uuid,integer,uuid)',
    find: " - coalesce(nullif(current_setting('hr.tally_spare', true), ''), '0')::int", replace: '' },
  { name: 'the pay leaves no space for the food', arm: 'room', want: /^CO-ROOM with 3 free, its food in Storage, a Tally owed/, fn: FN.press,
    find: "(1 + (select count(*) from jsonb_array_elements(coalesce(v_h->'storage', '[]'::jsonb)) l", replace: "(1 + (select 0 * count(*) from jsonb_array_elements(coalesce(v_h->'storage', '[]'::jsonb)) l" },
  { name: 'the pay leaves no space for the gear a Setup takes off', arm: 'room', want: /^CO-ROOM with 4 free, a Tally owed, another Setup/, fn: FN.press,
    find: "then '100000'\n", replace: "then '1'\n" },
  { name: "the hero's own food keeps it home", arm: 'room', want: /^CO-ROOM with 1 free, its food in Storage, Storage full the press/, fn: FN.press,
    find: "jsonb_build_object(v_uid::text || ':' || v_slot::text, v_drew)", replace: "jsonb_build_object(v_uid::text || ':' || v_slot::text, '[]'::jsonb)" },
  { name: 'a refused hero stops the press for all', arm: 'refuse', want: /^(CO-REFUSE at the door|THREW)/, fn: FN.press,
    find: "    exception when sqlstate 'HRC70' or sqlstate 'HRJ01' then", replace: "    exception when sqlstate 'HRC79' or sqlstate 'HRJ01' then" },
  { name: 'the door\'s predicate is not asked', arm: 'refuse', want: /^CO-REFUSE the plan/, fn: FN.plan,
    find: "      v_r := public.hr_hunt_enter_check(p_uid, v_st.slot, v_hunt, '[]'::jsonb, v_preset, v_hours);", replace: '      v_r := null;' },
  /* 1588-carry-on-with-friends.sql: the report itself, then each rule beside it */
  { name: 'Carry on leaves the friend in town (2026-12-22)', arm: 'friends', want: /^CO-FRIENDS the friend who is here/, fn: FN.press,
    find: "public.hr_carry_on_bring(v_uid, v_plan->'friends')", replace: "v_plan->'friends'" },
  { name: 'Hunt Again calls four heroes in town busy (2026-12-23)', arm: 'words', want: /^CO-WORDS Hunt Again with no hero to send/, src: ['src/shell/carry-on.js',
    "if (!r.ok && r.error === 'nothing_to_carry_on') sayOff", 'if (false) sayOff'] },
  { name: 'the away card forgets the friend', arm: 'friends', want: /^CO-FRIENDS viewed/, src: ['src/shell/carry-on.js',
    'for (const f of (plan && Array.isArray(plan.friends) ? plan.friends : [])) {', 'for (const f of []) {'] },
  { name: 'a member waits on a leader who is away', arm: 'friends', want: /^CO-FRIENDS a member's press with the leader away/, fn: FN.plan,
    find: 'and m.user_id = v_p.leader_user and m.slot = v_p.leader_slot), false) then', replace: 'and false), false) then' },
  { name: 'the member who starts is not the leader', arm: 'friends', want: /^CO-FRIENDS a member's press with the leader away/, fn: FN.press,
    find: 'and not public.hr_party_lead_pass(v_id, public.hr_party_away_after(), v_uid, v_slot) then', replace: 'and false then' },
  { name: 'the plan promises a friend who is away', arm: 'friends', want: /^CO-FRIENDS a friend who is away/, fn: 'public.hr_carry_on_friends_of(uuid,jsonb)',
    find: "'go', w.why is null", replace: "'go', true" },
  /* CO-SAFE: each rule of the 2026-12-22 review, undone */
  ...[['a stranger takes the lead', /^CO-SAFE a stranger/, 'public.hr_party_lead_heir(uuid,uuid)', 'public.hr_social_friends(p_leader, p_user)', 'true'],
    ['a press that sent nobody keeps the lead', /^CO-SAFE a press that sent nobody/, FN.press, '    begin\n      -- RISK-SHOWN: a press', "    perform public.hr_party_lead_pass(public.hr_hunt_party_of(v_uid, v_slot), public.hr_party_away_after(), v_uid, v_slot);\n    begin\n      -- (1) LOOT BY PLAN"],
    ['the plan forgets the play cap', /^CO-SAFE the plan forgets/, FN.plan, 'v_r := public.hr_play_refusal(p_uid, v_st.slot, null);', 'v_r := null;'],
    ['the new leader brings a higher Risk', /^CO-SAFE the pass raised/, 'public.hr_party_lead_pass(uuid,interval,uuid,integer)', '   where ts.rank > fs.rank;\n  if v_risk', '   where false;\n  if v_risk',
      ['coalesce(hp.depth_limit, f.std) > f.lim;', 'false;']],   // 3600-one-depth-rule.sql holds the limit too, and the Risk follows it: the mutant drops both
    ['the old leader is not told', /^CO-SAFE the seats hear/, 'public.hr_party_lead_pass(uuid,interval,uuid,integer)', "v_m.slot, 'led'", "v_m.slot, 'no_kind'"],
    ['a friend\'s own Leave is forgotten', /^CO-SAFE a friend who left by hand/, 'public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)', "x.end_reason in ('left', 'changed')", 'false'],
    ['a removal reads as their own Leave', /^CO-SAFE a friend removed once/, 'public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)', ' and x.removed_by_user is null', ''],
    ['a block is not read', /^CO-SAFE a blocked/, 'public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)', 'when public.hr_social_blocked(p_uid, p_user) then', 'when false then'],
    ['a friend is walked into a hunt that can kill it', /^CO-SAFE a friend on Steady/, 'public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)', 's.risk = p_risk and not s.break_off', 'false'],
    ['a friend killed goes back after one Steady hunt', /^CO-SAFE a friend who died, then a Steady hunt/, 'public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)', 'or public.hr_own_press_due(p_user, p_slot, p_joined) is not null', ''],
    ['a friend just killed goes straight back', /^CO-SAFE a friend who just died/, 'public.hr_carry_on_friend_stays(uuid,uuid,uuid,integer,timestamptz,text,text)', "= 'died')", "= 'no_such_end')"],
    ['a Carry on is not signed', /^CO-SAFE a Carry on is signed/, 'public.hr_carry_on_bring(uuid,jsonb)', 'set started_by_user = p_uid, started_by_slot = (v_f->>\'with\')::int', 'set version = version'],
    ['a Start is not signed', /^CO-SAFE a Start is signed/, 'public.hr_hunt_party_start(integer,text,uuid)', 'set started_by_user = v_uid, started_by_slot = p_slot', 'set version = version'],
    ['a friend under the ground\'s Level is not warned', /^CO-SAFE a friend under/, 'public.hr_carry_on_bring(uuid,jsonb)', "'ground_warn'", "'no_kind'"],
    ['the hero brought in is not told', /^CO-SAFE the hero brought in/, 'public.hr_carry_on_bring(uuid,jsonb)', "'brought'", "'no_kind'"]]
    .map(([name, want, fn, find, replace, also]) => ({ name, arm: 'safe', want, fn, find, replace, also })),
  /* CO-SHOWN: each rule of 1912-party-told-before-bold.sql, undone, and the page's half of two */
  ...[['a changed Risk is not looked at', /^CO-SHOWN a press shown Steady walks into Bold/, FN.press, 's.rank > coalesce(k.rank, -1)', 'false'],
    ['a lower Risk than the one shown is refused', /^CO-SHOWN a page that showed a higher Risk/, FN.press, 's.rank > coalesce(k.rank, -1)', 's.rank <> coalesce(k.rank, -1)'],
    ['a press that names no Risk walks in', /^CO-SHOWN a run it was never in/, FN.press, "if p_risks is null and v_h->>'running' = 'true'", 'if false'],
    ['the run it came out of is not known', /^CO-SHOWN back into the same run/, UNSEEN, 'o.ended_at is null and o.entered_at < l.ended_at)', 'false)'],
    ['every run of the party is the one it came out of', /^CO-SHOWN a run it was never in/, UNSEEN, ' and o.entered_at < l.ended_at)', ')'],
    ['a hero just killed is taken for one on Bold', /^CO-SHOWN a hero that just died/, UNSEEN, "l.end_reason = 'died')", 'false)'],
    ['the plan forgets the Risk of a running hunt', /^CO-SHOWN the plan of a friend's hunt/, FN.plan, 'then public.hr_party_hunt_risk(v_party)', 'then null']]
    .map(([name, want, fn, find, replace]) => ({ name: name + ' (1912)', arm: 'shown', want, fn, find, replace })),
  { name: 'the page sends no Risk (1912)', arm: 'shown', want: /^CO-SHOWN a press shown Steady walks into Bold/, src: ['src/session/carry-on-intents.js', '...(risks && { p_risks: risks })', ''] },
  { name: 'the page never asks about the friend\'s hunt on Bold (1912)', arm: 'shown', want: /^CO-SHOWN after the refusal the card asks/, src: ['src/shell/go-ask.js', "h.running && h.risk === 'bold'", 'false'] },
  { name: 'another account\'s idle party is joined', arm: 'refuse', want: /^CO-REFUSE a hero in another account/, fn: FN.plan,
    find: '      if v_p.leader_user <> p_uid\n', replace: '      if false and v_p.leader_user <> p_uid\n' },
  { name: 'the key is never kept', arm: 'idem', want: /^CO-IDEM the same key/, fn: FN.press,
    find: "    values (v_uid, p_idem, coalesce((select min((h->>'slot')::int) from jsonb_array_elements(v_out) h), 0), c_verb, v_r, now())",
    replace: "    values (v_uid, gen_random_uuid(), coalesce((select min((h->>'slot')::int) from jsonb_array_elements(v_out) h), 0), c_verb, v_r, now())" },
  { name: 'the gold figure is not checked', arm: 'idem', want: /^CO-IDEM another gold figure/, fn: FN.press,
    find: "  if (v_plan->>'gold')::bigint is distinct from p_gold then", replace: '  if false then' },
  { name: 'a busy hero is started again', arm: 'idem', want: /^CO-IDEM (a second press|the same key)/, fn: FN.plan,
    find: '    if v_s.id is not null and v_s.ended_at is null then\n', replace: '    if false then\n' },
  { name: 'Blessings are not bought back', arm: 'bless', want: /^CO-BLESS/, fn: FN.press,
    find: "      for v_x in select e from jsonb_array_elements(coalesce(v_h->'bless', '[]'::jsonb)) e order by (e->>'tier')::int loop",
    replace: "      for v_x in select e from jsonb_array_elements('[]'::jsonb) e order by (e->>'tier')::int loop" },
  { name: 'the loot plan never runs', arm: 'loot', want: /^CO-LOOT the press/, fn: FN.press,
    find: "      if coalesce((v_h->>'loot')::boolean, false) then", replace: '      if false then' },
  { name: 'an unsaid leader\'s line reads The rest hunt on in the account\'s own party', arm: 'apart', want: /^CO-APART unsaid/, fn: 'public.hr_party_leave_together_of(uuid,integer,uuid)',
    find: 'exists (select 1 from public.hunt_parties p2 where p2.id = p_party and p2.closed_at is null))', replace: 'false)' },
  { name: 'the leader\'s said line is not read', arm: 'apart', want: /^CO-APART the rest hunt on/, fn: 'public.hr_party_leave_together_of(uuid,integer,uuid)',
    /* (1130-lever-sweep.sql: the line is read as the settle plays it, the pick or, inside its seed horizon, the line before it) */
    find: 'then ps.party_leave_together_was else ps.party_leave_together end', replace: 'then null::boolean else null::boolean end' },
  { name: 'a member\'s own line is its rule (the per-hero box)', arm: 'apart', want: /^CO-APART a member line/, fn: 'public.hr_party_leave_together_of(uuid,integer,uuid)',
    find: 'join public.player_state ps on ps.user_id = p.leader_user and ps.slot = p.leader_slot', replace: 'join public.player_state ps on ps.user_id = p_user and ps.slot = p_slot' },
  /* CO-APPLY: a watched body that is not its last writer's image (the retry lays the file's back over it) */
  { name: 'a watched body off its last writer (1152\'s hr_hero_ground_of)', arm: 'apply', want: /^CO-APPLY the second apply moved a body.*hr_hero_ground_of/,
    fn: 'public.hr_hero_ground_of(uuid,integer)',
    find: '        and not exists (select 1 from public.hr_training_grounds g where g.hunt_id = h.hunt_id)', replace: '        and true' },
  /* CO-APPLY: the replay a hand-kept list again (main 7489b59756's red: 1051 laid back, 1152 not) */
  { name: 'the replay stops at the named owners (a later restater not laid again)', arm: 'apply',
    /* (a later splicer that finds the older body under it refuses, before any body is compared: 2730-training-in-town.sql) */
    want: /^CO-APPLY the second apply (moved a body.*hr_hero_ground_of|RAISED: .* is not the body this file edits)/,
    src: ['tests/carry-on.mjs', '\n  return [...owners, ...later.flatMap((f) => (Object.hasOwn(NEEDS_FIRST, f) ? [NEEDS_FIRST[f], f] : [f]))];\n}', '\n  void later; return [...owners];\n}'] },
  { name: 'the end card sends no slots (the whole account)', arm: 'viewed', want: /^CO-VIEWED the press sent/, src: ['src/shell/carry-on.js',
    'await runIntent(sc, repaint, () => carryOn(ctx.account, cs, plan.gold, slots, jobs, wearFor(ctx, plan), plan)', 'await runIntent(sc, repaint, () => carryOn(ctx.account, cs, plan.gold, null, jobs, wearFor(ctx, plan), plan)'] },
  /* since lane/c-next-reds (rule 11) the press takes each touched hero's carried envelope, reading only when one is missing */
  { name: 'the press updates no hero (takes no envelope, reads none)', arm: 'viewed', want: /^CO-VIEWED after the press/, src: ['src/session/carry-on-intents.js',
    '    await Promise.all(touched.map((o) => o.load(isObj(envs[o.slot]) ? envs[o.slot] : null)));', '    void touched; void envs;'] },
  { name: 'a refusal reads as the hero\'s state', arm: 'words', want: /^CO-WORDS the other lines/, src: ['src/shell/carry-on.js',
    "        : t('away.carry_no', { name, why: lower(refusalWords(h.why || 'refused')).replace(/\\.$/, '') }) });", "        : t('away.carry_training', { name }) });"] },
  { name: 'Hunt Again leaves a companion in training unsaid (2026-12-23)', arm: 'words', want: /^CO-YARD/, src: ['src/shell/carry-on.js', 'withTrainees(carryAskOf(ctx.account, plan), plan)', 'carryAskOf(ctx.account, plan)'] },
  { name: 'a hero with no Stamina goes unasked (2026-12-23)', arm: 'words', want: /^CO-DRY Hunt Again with no Stamina/, src: ['src/shell/hunt-go.js', 'st.shownMs < 60000', 'st.shownMs < 0'] },
  { name: 'Hunt Again with nothing to eat goes unasked (2026-12-23)', arm: 'words', want: /^CO-DRY Hunt Again/, src: ['src/shell/go-ask.js', "own.map((h) => emptyWords([h.cs], h.hunt)).find(Boolean)", "''"] },
  { name: 'Hunt Again sends a hero with no Stamina unasked (2026-12-23)', arm: 'words', want: /^CO-DRY Hunt Again with no Stamina left/, src: ['src/shell/hunt-go.js', 'st.shownMs < 60000', 'st.shownMs < 0'] },
  { name: 'Hunt Again sends a hero with no food and no gold unasked (2026-12-23)', arm: 'words', want: /^CO-DRY Hunt Again with nothing to eat/, src: ['src/shell/go-ask.js',
    'own.map((h) => emptyWords([h.cs], h.hunt)).find(Boolean)', "''"] },
  { name: 'a friend who is away is asked about every day (2026-12-22)', arm: 'words', want: /^CO-WORDS a friend who goes, one who is away/, src: ['src/shell/go-ask.js', "!f.go && !['away', 'stays', 'bold_own'].includes(f.why)", '!f.go'] },
  { name: 'the card says the press\'s grounds twice', arm: 'words', want: /^CO-WORDS the press's grounds are said twice/, src: ['src/shell/carry-on.js', 'told.get(l.slot) !== l.text', 'true'] },
  { name: 'the press names no ground', arm: 'words', want: /^CO-WORDS the card's press names no ground/, src: ['src/shell/carry-on.js', "    to: carryToWords(s.plan, leadPlays.bind(null, ctx.account)) };", "    to: '' };"] },
  { name: 'the press hides who stays in town', arm: 'words', want: /^CO-WORDS the (press|card's press) reads/, src: ['src/shell/carry-on.js',
    'plan.go < free', 'false'] },
  /* QA pass 11 B: a member's own Risk inside its leader's party */
  { name: 'a seat reads its own Risk', arm: 'words', want: /^CO-WORDS (the Risk a seat plays|a party reads|the ask of a Bold)/, src: ['src/shell/go-ask.js',
    '  if (p && !p.isLeader) c = ', '  if (false) c = '] },
  { name: 'every scale ground is said to go past Depth 25', arm: 'words', want: /^CO-WORDS/, src: ['src/shell/carry-on.js', '  return pastWord(r?.risk);\n};', "  return pastWord('bold');\n};"] },
  /* QA pass 12: the Risk of the hunt the party has open, not the plan's */
  { name: 'the plan\'s Risk is named over the open hunt\'s', arm: 'words', want: /^CO-WORDS a hunt open there/, src: ['src/shell/go-ask.js', '  if (on) return on;\n', ''] },
  { name: 'another ground\'s hunt answers', arm: 'words', want: /^CO-WORDS a hunt open there/, src: ['src/shell/go-ask.js', 'x?.hunt === hunt', 'x'] },
  { name: 'a guest\'s open hunt is guessed', arm: 'words', want: /^CO-WORDS a guest\'s open hunt/, src: ['src/shell/go-ask.js', 'c && !p?.anyHunting ?', 'c ?'] },
  /* qa11-fixes' report: the ask read each hero's own Risk while the line read the leader's */
  { name: 'the ask reads each hero\'s own Risk', arm: 'words', want: /^CO-WORDS the ask of a Bold/, src: ['src/shell/go-ask.js',
    'risk: leadPlays(account, slot, hunt, joins)?.risk }', 'risk: cs ? riskOn(cs, hunt) : null }'] },
  { name: 'the ask forgets a pending seat\'s partner', arm: 'words', want: /^CO-WORDS a pending seat/, src: ['src/shell/go-ask.js',
    'goerOf(account, h.slot, h.hunt, h.joins)', 'goerOf(account, h.slot, h.hunt)'] },
  { name: 'one ground on two Risks is one warning', arm: 'words', want: /^CO-WORDS two solo heroes/, src: ['src/shell/go-ask.js',
    "const k = h.hunt + ':' + h.risk;", 'const k = h.hunt;'] },
  /* QA pass 6: the refill promised while the reserve stops the store */
  { name: 'a short line promises a refill the reserve stops', arm: 'words', want: /^CO-WORDS a hero the reserve stops/, src: ['src/shell/carry-on.js',
    "    const kept = sold.length && typeof reserveOf === 'function' ? reserveOf(h.slot) : null, items", '    const kept = null, items'] },
  /* designer 2026-12-02: a crafted line the store never sells is promised a refill */
  { name: 'a bill that left the screen is paid on one press (QA9 F1 sweep)', arm: 'words', want: /^CO-WORDS a bill that left the screen/, src: ['src/shell/carry-on.js',
    'if (key && !askStands(sc, key)) {', 'if (key && !(sc.asked && sc.asked.key === key)) {'] },
  { name: 'a crafted short line promises a store refill', arm: 'words', want: /^CO-WORDS a crafted short line promises/, src: ['src/shell/carry-on.js',
    "const crafted = h.short.filter((s) => !BASIC_INDEX[s.item]), sold = h.short.filter((s) => BASIC_INDEX[s.item]);", 'const crafted = [], sold = h.short;'] },
  /* THE COMPANY (1051-company-start.sql) */
  { name: 'the card presses for the hero on screen only', arm: 'four', want: /^CO-FOUR/, src: ['src/shell/carry-on.js',
    /* the press's scope is the plan's: null, the whole account */
    '  try { r = await carryOn(ctx.account, cs, plan.gold, null, jobs, wear, plan); }', '  try { r = await carryOn(ctx.account, cs, plan.gold, [cs.slot], jobs, wear, plan); }'] },
  { name: 'the plan\'s ground is never read', arm: 'one', want: /^CO-ONE/, fn: FN.plan,
    find: '    v_hunt := case when v_planned then v_st.plan_hunt else v_s.hunt_id end;', replace: '    v_hunt := v_s.hunt_id;' },
  { name: 'the door refuses a hunting hero again', arm: 'door', want: /^CO-DOOR the door/, fn: 'public.hr_party_seat_own(uuid,integer,integer)',
    find: '  if public.hr_hunt_away(v_them.hunt_id) or (v_pid is null and public.hr_hunt_away(v_self.hunt_id)) then',
    replace: "  if v_them.id is not null then return jsonb_build_object('ok', false, 'error', 'member_hunting'); end if;\n  if false then" },
  { name: 'the planned seat is never taken', arm: 'door', want: /^CO-DOOR the next press/, fn: 'public.hr_company_seat_pending(uuid,integer)',
    find: '  perform public.hr_party_seat_into(v_target, p_uid, p_slot);', replace: "  return 'waits';" },
  { name: 'the ground\'s Setup is not read', arm: 'setup', want: /^CO-SETUP the (plan|press)/, fn: FN.plan,
    find: '    v_preset := coalesce(public.hr_ground_setup_of(p_uid, v_st.slot, v_hunt), 0);', replace: '    v_preset := 0;' },
  { name: 'Hunt Again puts the last hunt\'s loadout back on', arm: 'setup', want: /^CO-SETUP the page's press took off/, src: ['src/session/carry-on-intents.js',
    '  await goAsWorn(account, shown);\n', ''] },
  { name: 'a lone hero\'s Hunt Again takes the last hunt\'s bar', arm: 'setup', want: /^CO-SETUP Hunt Again goes on/, fn: 'public.hr_hunt_restart(integer,uuid,uuid,text)',
    find: 'public.hr_hunt_active_set(v_uid, p_slot), v_s.hours_limit', replace: 'v_s.preset, v_s.hours_limit' },
  { name: 'the Start hands over what a saved loadout wears', arm: 'dress', want: /^CO-DRESS a partner's loadout/, src: ['src/core/upgrade-pick.js',
    "(left.get(slot).get(id) || 0) - (keeps.get(slot)[id] || 0);", '(left.get(slot).get(id) || 0);'] },
  { name: 'the server puts nothing on', arm: 'dress', want: /^CO-DRESS (viewed|closed): the tank went out/, fn: FN.wear,
    find: "    if (v_kind = 'idle' and v_s.id is null) or (v_s.id is not null and not public.hr_hunt_away(v_s.hunt_id)) then v_free", replace: '    if false then v_free' },
  { name: 'the press dresses with the line off', arm: 'dress', want: /^CO-DRESS with the line off/, src: ['src/shell/carry-on.js',
    "const wearFor = (ctx, plan) => (plan.wearOn ? plan.heroes.filter((h) => h.state === 'go').map((h) => h.slot) : null);",
    "const wearFor = (ctx, plan) => plan.heroes.filter((h) => h.state === 'go').map((h) => h.slot);"] },
  { name: 'nothing passes between heroes', arm: 'dress', want: /^CO-DRESS (viewed|closed): the (tank|spare)/, src: ['src/core/upgrade-pick.js',
    '      const donor = own ? null : [...left].find(([s2]) => s2 !== slot && spare(s2, id) > 0);', '      const donor = null;'] },
  { name: 'the server picks from the browser\'s view (an empty bag)', arm: 'dress', want: /^CO-DRESS (viewed|closed): the tank went out/, src: ['supabase/functions/hr-accrue/company-wear.js',
    '    .map((h) => ({ slot: h.slot, input: wearInputOf((k) => h.env[k], h.slot) })));', "    .map((h) => ({ slot: h.slot, input: wearInputOf((k) => (k === 'inventory' ? {} : h.env[k]), h.slot) })));"] },
  { name: '"If one falls" writes no box', arm: 'lines', want: /^CO-LINES all come home/, fn: 'public.hr_company_line_set(text,text,uuid)',
    /* (1130-lever-sweep.sql: the box is written through hr_party_leave_together_put, the one writer; a null pick writes nothing) */
    find: "perform public.hr_party_leave_together_put(v_uid, v_slot, p_value = 'all_home');", replace: "perform public.hr_party_leave_together_put(v_uid, v_slot, null::text = 'all_home');" },
  /* 1111: "The rest hunt on" left unsaid reads as the default, All come home */
  { name: '"The rest hunt on" unsays the box', arm: 'lines', want: /^CO-LINES the rest hunt on/, fn: 'public.hr_company_line_set(text,text,uuid)',
    find: "perform public.hr_party_leave_together_put(v_uid, v_slot, p_value = 'all_home');", replace: "perform public.hr_party_leave_together_put(v_uid, v_slot, nullif(p_value, 'hunt_on') = 'all_home');" },
  { name: 'the leader is not worked out at the press', arm: 'lead', want: /^CO-LEAD at the press/, fn: FN.press,
    find: '    update public.hunt_parties set leader_user = v_l.user_id, leader_slot = v_l.slot\n     where id = v_id and (leader_user, leader_slot) is distinct from (v_l.user_id, v_l.slot);\n    -- A PARTY',
    replace: '    -- A PARTY' },
  { name: 'a pin is not held', arm: 'lead', want: /^CO-LEAD (the pin|a pinned)/, fn: 'public.hr_party_lead_of(uuid)',
    find: '  if v_p.lead_pin_user is not null and exists', replace: '  if false and exists' },
  { name: 'the role order drifts from ROLE_ORDER', arm: 'lead', want: /^CO-LEAD hr_role_rank/, fn: 'public.hr_role_rank(text)',
    find: "array['tank', 'skirmisher', 'melee_dps', 'ranger', 'mage', 'healer']", replace: "array['skirmisher', 'tank', 'melee_dps', 'ranger', 'mage', 'healer']" },
  { name: 'the card\'s Equip upgrades takes the heroes out of the hunt', arm: 'equiphunt', want: /^CO-EQUIP/, src: ['src/shell/needs-you/press.js',
    '      const r = await equipInHunt(ctx.account, slots);', '      const went = await regear(ctx.account, ctx.character, slots), r = { on: went.ok ? slots.length : 0, stop: went.ok ? null : went };'] },
  { name: 'the visiting press never leaves (the hunt is never over)', arm: 'regear', want: /^CO-REGEAR/, src: ['src/session/carry-on-intents.js',
    '    const r = await h.leaveHunt();', '    const r = { ok: true };'] },
  { name: 'the visiting press goes back in undressed', arm: 'regear', want: /^CO-REGEAR (hero 0 went back|the page sent)/, src: ['src/session/carry-on-intents.js',
    '  return carryOn(account, cs, read.plan.gold, goers, [], scope);', '  return carryOn(account, cs, read.plan.gold, goers, [], null);'] },
  /* QA pass 16 B: the company its leave brought home stood in town */
  { name: 'the visiting press sends back only the heroes it named', arm: 'regearparty', want: /^CO-REGEAR-PARTY stamina: /, src: ['src/session/carry-on-intents.js',
    '  const goers = scopeOf(scope.concat(home));', '  const goers = scope;'] },
  { name: 'the plan ground is not kept', arm: 'controls', want: /^CO-CONTROLS the plan ground/, fn: 'public.hr_hero_plan_set(integer,text,uuid)',
    find: '  insert into public.hero_plans as hp (user_id, slot, hunt_id, updated_at) values (v_uid, p_slot, p_hunt, now())\n    on conflict (user_id, slot) do update set hunt_id = excluded.hunt_id, updated_at = now();\n',
    replace: '' },
  { name: 'a ground points at a Setup the hero never saved', arm: 'controls', want: /^CO-CONTROLS a pointer to no Setup/, fn: 'public.hr_ground_setup_set(integer,text,integer,uuid)',
    find: '  if p_preset <> 0 and not exists', replace: '  if false and not exists' },
  { name: 'another account\'s party is re-led', arm: 'lead', want: /^CO-LEAD another account/, fn: 'public.hr_party_lead_set(integer,integer,uuid)',
    find: '  if not public.hr_party_is_own(v_party, v_uid) then', replace: '  if false then' },
  /* ONE RULE FOR AN AWAY SEAT (1127-party-start-leaves-away.sql; QA pass 15 B) */
  { name: 'an away seat holds Start Hunt back while Carry on goes without it (QA pass 15 B)', arm: 'away', want: /^CO-AWAY Start Hunt answered/,
    fn: 'public.hr_hunt_party_start(integer,text,uuid)', find: "      if v_why->>'error' = 'away' then", replace: '      if false then' },
  { name: 'the party\'s Start marches the away seat in', arm: 'away', want: /^CO-AWAY Start Hunt (answered|touched)/,
    fn: 'public.hr_party_seat_ready(uuid,uuid,integer,text,uuid,timestamp with time zone)',
    find: '  if p_user is distinct from p_leader and public.hr_party_away(p_user, p_slot, p_joined) then', replace: '  if false then' },
  /* THE PENDING SEAT BY EVERY DOOR (1106-party-pending-start.sql) */
  { name: 'Start Hunt never takes a planned seat (the QA bug)', arm: 'pending', want: /^CO-PENDING (closed\/start|viewed): the next/, fn: 'public.hr_hunt_party_start(integer,text,uuid)',
    find: "        if public.hr_company_seat_pending(v_uid, v_j) = 'seated' then\n          v_why := public.hr_party_seat_ready(v_pid,",
    replace: "        if false then\n          v_why := public.hr_party_seat_ready(v_pid," },
  { name: 'the start of a hero in no party never forms the party planned beside it', arm: 'pending', want: /^CO-PENDING closed\/(enter|again): the next/, fn: 'public.hr_party_pending_take(uuid,integer,text)',
    find: '  if cardinality(v_js) > 0 then', replace: '  if false then' },
  { name: 'the joiner\'s own Enter never walks into its partner\'s hunt', arm: 'pending', want: /^CO-PENDING closed\/own/, fn: 'public.hr_party_pending_take(uuid,integer,text)',
    find: "      v_moved := public.hr_company_seat_pending(p_uid, p_slot) = 'seated';", replace: '      v_moved := false;' },
  { name: 'Hunt again (the restart) never takes a planned seat', arm: 'pending', want: /^CO-PENDING closed\/again: the next/, fn: 'public.hr_hunt_restart(integer,uuid,uuid,text)',
    find: '    v_take := public.hr_party_pending_take(v_uid, p_slot, v_s.hunt_id);', replace: "    v_take := '{}'::jsonb;" },
  { name: 'the Start re-reads no planned hero (its page never shows the hunt)', arm: 'pending', want: /^CO-PENDING viewed: a page/, src: ['src/session/party-intents.js',
    '  const planned = plannedBeside(account, peers);', '  const planned = [];'] },
  /* QA pass 16 item 4: "Set as next hunt" during a job, and the player waited for the job's end to start it */
  { name: 'the plan\'s answer does not say what starts it (QA 16)', arm: 'controls', want: /^CO-CONTROLS the plan's answer/, src: ['src/data/text/hunts.js',
    "  plan_saved: 'Next hunt: {ground}. Press Continue to start it.',", "  plan_saved: 'Next Start: {ground}',"] },
  /* EVERY START PACKS WHAT THE HERO'S OWN ENTER PACKS (1107-start-packs-the-bag.sql) */
  { name: 'the One Start packs the last hunt\'s lines (the QA bug: recruits carry nothing)', arm: 'carry', want: /^CO-CARRY (closed|viewed)\/carry: Bryn/, fn: FN.press,
    find: '      v_bag := public.hr_hunt_saved_bag(v_uid, v_slot);\n',
    replace: "      select coalesce(jsonb_agg(jsonb_build_object('item', b.item_id, 'qty', least(b.qty_loaded, pi.qty), 'essential', b.essential)), '[]'::jsonb) into v_bag\n"
      + "        from public.hunt_bag b join public.player_inventory pi on pi.user_id = v_uid and pi.slot = v_slot and pi.item_id = b.item_id and pi.qty > 0\n"
      + "       where b.session_id = (v_h->>'session')::uuid and b.qty_loaded > 0;\n" },
  { name: 'Hunt again packs that session\'s lines', arm: 'carry', want: /^CO-CARRY (closed|viewed)\/again/, fn: 'public.hr_hunt_restart(integer,uuid,uuid,text)',
    find: '  v_bag := public.hr_hunt_saved_bag(v_uid, p_slot);\n',
    replace: "  select coalesce(jsonb_agg(jsonb_build_object('item', b.item_id, 'qty', least(b.qty_loaded, pi.qty), 'essential', b.essential)), '[]'::jsonb) into v_bag\n"
      + "    from public.hunt_bag b join public.player_inventory pi on pi.user_id = v_uid and pi.slot = p_slot and pi.item_id = b.item_id and pi.qty > 0\n"
      + "   where b.session_id = v_s.id and b.qty_loaded > 0;\n" },
  { name: 'Start Hunt packs nothing for its seats', arm: 'carry', want: /^CO-CARRY closed\/start: Bryn/, fn: 'public.hr_hunt_party_start(integer,text,uuid)',
    find: 'v_r := public.hr_hunt_enter_for(v_m.user_id, v_m.slot, p_hunt, public.hr_hunt_saved_bag(v_m.user_id, v_m.slot),',
    replace: "v_r := public.hr_hunt_enter_for(v_m.user_id, v_m.slot, p_hunt, '[]'::jsonb," },
  { name: 'the old plan: every Leave parks its hero (the QA bug)', arm: 'home', want: /^CO-HOME home together after/, fn: FN.plan,
    find: '\n       and not public.hr_carry_on_home_with(p_uid, v_st.slot, v_s.id) then', replace: ' then' },
  { name: 'the leader is left out of the company its Leave brought home', arm: 'home', want: /^CO-HOME home together after/, fn: FN.with,
    find: "if not found or v_s.end_reason is distinct from 'left'", replace: "if not found or exists (select 1 from public.hunt_parties lp where lp.id = v_s.instance_id and lp.leader_user = p_uid and lp.leader_slot = p_slot) or v_s.end_reason is distinct from 'left'" },
  { name: 'only a leader\'s Leave is the company\'s', arm: 'home', want: /^CO-HOME home together at a member's leave/, fn: FN.with,
    find: "if not found or v_s.end_reason is distinct from 'left'", replace: "if not found or not exists (select 1 from public.hunt_parties lp where lp.id = v_s.instance_id and lp.leader_user = p_uid and lp.leader_slot = p_slot) or v_s.end_reason is distinct from 'left'" },
  { name: 'the press sends a subset (a planned leaver skipped)', arm: 'home', want: /^CO-HOME home together after .*the press sent/, fn: FN.press,
    find: "if v_h->>'state' is distinct from 'go' then v_out", replace: "if v_h->>'state' is distinct from 'go' or v_h->>'ended' = 'left' then v_out" },
  { name: 'a Leave of one hero alone is the company\'s', arm: 'home', want: /^CO-HOME a lone stop: the plan/, fn: FN.with,
    find: 'and x.ended_at = v_s.ended_at', replace: 'and x.ended_at is not null' },
  { name: 'a leaver goes alone while its company stays', arm: 'home', want: /^CO-HOME the company stays/, fn: FN.with,
    find: 'x.hours_limit end) is null);', replace: "x.hours_limit end) is distinct from '{}'::jsonb);" },
  { name: 'a guest\'s Leave is planned in another leader\'s party', arm: 'home', want: /^CO-HOME a guest of another leader: the plan/, fn: FN.with,
    find: 'if v_p.leader_user is distinct from p_uid', replace: 'if false and v_p.leader_user is distinct from p_uid' },
  { name: 'the press seats a hero at a job', arm: 'home', want: /^CO-HOME a hero at a job was seated/, fn: FN.press,
    find: 'continue when exists (select 1 from public.trade_jobs j', replace: 'continue when false and exists (select 1 from public.trade_jobs j' },
  { name: 'a hero taken out by hand is unsaid', arm: 'words', want: /^CO-WORDS (a hero went unsaid|the other lines)/, src: ['src/shell/carry-on.js',
    "    if (h.state === 'parked') { out.push({", "    if (h.state === 'parked') { [].push({"] },
  { name: 'a hero out hunting is unsaid', arm: 'words', want: /^CO-WORDS (a hero went unsaid|the other lines)/, src: ['src/shell/carry-on.js',
    "    if (h.state === 'busy') {\n      out.push({", "    if (h.state === 'busy') {\n      [].push({"] },
  { name: 'the card names the heroes not at a job (a lone stop is lifted)', arm: 'home', want: /^CO-HOME (viewed|the card with)/, src: ['src/shell/carry-on.js',
    'r = await carryOn(ctx.account, cs, plan.gold, null, jobs, wear, plan);', "r = await carryOn(ctx.account, cs, plan.gold, plan.heroes.filter((h) => h.why !== 'trade_job_open').map((h) => h.slot), jobs, wear, plan);"] },
  { name: 'the card comes at half an hour', arm: 'home', want: /^CO-HOME the card comes/, src: ['src/shell/away-recap.js',
    'export const IDLE_AWAY_MIN_MS = 60 * 60 * 1000;', 'export const IDLE_AWAY_MIN_MS = 30 * 60 * 1000;'] },
];

async function runArm(db, M, name) {
  try { return await ARMS[name](db, M); } catch (e) { return ['THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]; }
}

/* A client mutant: the module's text, planted in place for the arm and put back after (the file is restored even on a throw). */
async function withSrc([file, find, replace], fn) {
  const { writeFileSync } = await import('node:fs');
  const path = join(ROOT, file);
  const was = readFileSync(path, 'utf8');
  const lf = was.replace(/\r\n/g, '\n');
  if (lf.split(find).length !== 2) throw new Error(`HARNESS: ${file} has no single ${JSON.stringify(find.slice(0, 70))}`);
  writeFileSync(path, lf.replace(find, () => replace));
  try { return await fn(); } finally { writeFileSync(path, was); }
}

/* ── --world: the return card in a real Chromium (tools/qa/local-world.mjs); manual, never a CI arm ── */
async function worldRun(shots) {
  const { openWorld } = await import(pathToFileURL(join(ROOT, 'tools/qa/local-world.mjs')).href);
  const world = await openWorld({ tickMs: false });
  const q = async (sql, p) => (await world.db.query(sql, p)).rows;
  const bad = [];
  try {
    const p = await world.play({ account: 'carry', viewport: { width: 1440, height: 900 }, shots });
    await p.createHero('Wrenna');
    const uid = (await q('select id from auth.users where email = $1', [p.email]))[0].id;
    /* a second hero, as a buyer of the slot holds it (a fixture: the slot price is not this test's subject) */
    await ownHeroSlots((sql, a) => world.db.query(sql, a), uid, 1);
    const asU = async (sql) => { await q(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]); try { return (await q(sql))[0]; } finally { await q(`select set_config('request.jwt.claim.sub', '', false)`); } };
    await asU('select public.hr_create_character(1) r');
    await asU(`select public.hr_character_name_set(1, 'Bryn', gen_random_uuid()) r`);
    await q(`update public.player_state set active_kind = 'idle', active_id = null where user_id = $1 and slot = 1`, [uid]);
    await p.enterHunt(CELLAR);
    const e1 = await asU(`select public.hr_hunt_enter(1, '${CELLAR}', '[{"item":"${FOOD}","qty":20}]'::jsonb, 0, null, gen_random_uuid()) r`);
    if (!e1 || !e1.r || e1.r.ok !== true) return ['CO-WORLD HARNESS: the second hero could not enter: ' + JSON.stringify(e1)];
    /* two minutes of stamina each from the hunt's own start; Storage holds food */
    await q(`update public.player_state ps set stamina_ms = 120000, stamina_at = h.hunt_from from public.hunt_sessions h
              where ps.user_id = $1 and h.user_id = ps.user_id and h.slot = ps.slot and h.ended_at is null`, [uid]);
    await q(`insert into public.account_bank (user_id, item_id, qty, updated_at) values ($1, $2, 60, now()) on conflict (user_id, item_id) do update set qty = 60`, [uid, FOOD]);
    await p.page.waitForTimeout(6000);   // the page stamps the hunt it shows (away-recap.js) before the tab goes
    await p.close();
    await world.wait(30, { away: true });
    const ends = await q('select end_reason from public.hunt_sessions where user_id = $1 order by slot', [uid]);
    if (ends.length !== 2 || ends.some((x) => x.end_reason !== 'stamina')) bad.push('CO-WORLD HARNESS: the tick ended ' + JSON.stringify(ends));
    await q('update public.player_inventory set qty = 4 where user_id = $1 and item_id = $2', [uid, FOOD]);
    const p2 = await world.play({ account: 'carry', viewport: { width: 1440, height: 900 }, shots });
    if (await p2.page.$('[data-app="play"][data-slot="0"]')) await p2.page.click('[data-app="play"][data-slot="0"]');
    /* Carry on is the card's one press (Tyler 2026-12-07); its plan stands under Details, opened as a player reads it */
    const live = await p2.page.waitForSelector('[data-hs-win="away"] .haway-lead-go[data-hs-act="away-carry"]:not([disabled])', { timeout: 90000 }).then(() => true, () => false);
    await p2.page.evaluate(() => { const d = document.querySelector('[data-hs-win="away"] .haway-each'); if (d) d.open = true; });
    const shot = await p2.shot('return-card');
    const text = await p2.page.evaluate(() => document.querySelector('.haway-carry')?.innerText.replace(/\s+/g, ' ') || '');
    console.log('  return card: ' + text + (shot ? '  (' + shot + ')' : ''));
    if (!live || !/Wrenna: Mill Cellar, Normal\. From Storage: 16 Cooked Shrimp\./.test(text) || !/Bryn: Mill Cellar, Normal\. From Storage: 16 Cooked Shrimp\./.test(text)) bad.push('CO-WORLD the card reads ' + JSON.stringify(text));
    else {
      await p2.page.click('[data-hs-win="away"] [data-hs-act="away-carry"]');
      await p2.page.waitForFunction(() => !document.querySelector('[data-hs-win="away"]'), null, { timeout: 60000 }).catch(() => {});
      await p2.shot('after-press');
      const open = await q('select slot, hunt_id from public.hunt_sessions where user_id = $1 and ended_at is null order by slot', [uid]);
      const bank = await q('select qty from public.account_bank where user_id = $1 and item_id = $2', [uid, FOOD]);
      if (open.length !== 2 || open.some((o) => o.hunt_id !== CELLAR) || Number((bank[0] || {}).qty) !== 28) bad.push('CO-WORLD after the press: open ' + JSON.stringify(open) + ', Storage ' + JSON.stringify(bank));
    }
    if (p2.errors.length || p2.offsite.length) bad.push('CO-WORLD the page logged ' + JSON.stringify(p2.errors.slice(0, 3)) + ' offsite ' + JSON.stringify(p2.offsite.slice(0, 3)));
  } finally { await world.close(); }
  return bad;
}

async function main() {
  if (process.argv.includes('--world')) {
    const i = process.argv.indexOf('--shots');
    const bad = await worldRun(i > 0 ? process.argv[i + 1] : null).catch((e) => ['CO-WORLD THREW ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ')]);
    for (const b of bad) console.log('FAIL  ' + b);
    console.log(bad.length ? `carry-on --world: ${bad.length} FAILED` : 'carry-on --world: green (the return card, one press, both heroes back, Storage first)');
    process.exit(bad.length ? 1 : 0);
  }
  const M = await H.loadEdge(ROOT);
  const mutate = process.argv.includes('--mutate') || process.argv.includes('--selftest');
  const only = (process.argv.find((a) => a.startsWith('--arm=')) || '').slice(6);
  let db = null;
  if (mutate || !only || only !== 'words') {
    try { ({ db } = await bootReplay()); await H.pinDice(db); await db.query('grant usage on sequence public.hr_test_uuid_seq to hr_engine'); }
    catch (e) { console.error('carry-on: the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  }
  if (mutate) {
    const pick = (process.argv.find((a) => a.startsWith('--mutant=')) || '').slice(9);
    const list = MUTANTS.filter((m) => !pick || m.name.includes(pick));
    let escaped = 0;
    for (const m of list) {
      let got = [];
      if (m.fn) {
        const def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])).split('\r').join('');
        if (def.split(m.find).length !== 2) { console.error(`HARNESS: ${m.fn} has no single ${JSON.stringify(m.find.slice(0, 70))}`); process.exit(2); }
        if (m.also && def.split(m.also[0]).length !== 2) { console.error(`HARNESS: ${m.fn} has no single ${JSON.stringify(m.also[0])}`); process.exit(2); }
        const cut = def.replace(m.find, () => m.replace);
        await db.exec(m.also ? cut.replace(m.also[0], () => m.also[1]) : cut);
        try { got = await runArm(db, M, m.arm); } finally { await db.exec(def); }
      } else {
        /* a fresh import per plant: the module cache would keep the unplanted copy */
        got = await withSrc(m.src, async () => {
          const { spawnSync } = await import('node:child_process');
          const r = spawnSync(process.execPath, [join(ROOT, 'tests', 'carry-on.mjs'), '--arm=' + m.arm], { encoding: 'utf8', cwd: ROOT, maxBuffer: 1 << 26 });
          return String(r.stdout || '').split('\n').filter((l) => l.startsWith('FAIL  ')).map((l) => l.slice(6));
        });
      }
      const hit = got.some((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${m.name}: ${String(got[0] || 'every check held').slice(0, 160)}`);
    }
    console.log(escaped ? `carry-on --mutate: ${escaped} ESCAPED` : `carry-on --mutate: ${list.length}/${list.length} caught`);
    process.exit(escaped ? 1 : 0);
  }
  const bad = [], ran = [];
  for (const name of Object.keys(ARMS)) {
    if (only && name !== only) continue;
    ran.push(name);
    const got = await runArm(db, M, name);
    console.log((got.length ? '✗ ' : '✓ ') + name);
    bad.push(...got);
  }
  for (const p of bad) console.log('FAIL  ' + p);
  console.log(bad.length ? `carry-on: ${bad.length} FAILED` : 'carry-on: green (' + ran.join(', ') + ')');
  process.exit(bad.length ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
