#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hall-works-plan.mjs — "SAVE FOR THE NEXT WORK": THE CARD ONCE, THE RULE THE ACCOUNT'S, THE SERVER BUYS AND KEEPS THE RESERVE
//   (supabase/migrations/1102-hall-works-plan.sql over 1099-hall-work-buy.sql and 1071-work-blocks.sql; lane/sw4-works-plan,
//   backend-architect, 2026-11-30; docs/design/redesign/12-targets.md sections 9.3 and 9.5, 11-build-audit.md SW-3; CLAUDE.md §1, §6).
//
//   node tests/hall-works-plan.mjs            the guard (every arm)
//   node tests/hall-works-plan.mjs --mutate   the proof: each SQL mutant planted in a live body, and each client mutant in a temp copy of
//                                             src, must turn its own arm red
//
// mutant-anchors: src/shell/time-offer-card.js src/session/time-intents.js
//   (every SQL mutant is planted in a live function body read from the booted replay (pg_get_functiondef); the client mutants patch a
//   temporary copy of src; no tracked file is patched)
// ci-step: db-replay-16 | Hall works plan - the works card once, the rule on buys while the reserve holds, the rule off never buys (1102)
// ci-run: node tests/hall-works-plan.mjs
// ci-run: node tools/mutant-gate.mjs node tests/hall-works-plan.mjs --mutate
//
// THE MEASURE: the replayed chain (PGlite); the verbs called as PostgREST calls them (named arguments, the JWT subject, `set role
// authenticated`); the card pressed through the real client (a CharacterSession over the replay, src/shell/time-offer-card.js
// answerOffer); the plan bought by the cron's own call (hr_hall_works_sweep), no client anywhere: the browser closed.
//   WP-CARD     ONE CARD AT A TIME: the block rule's card first; a works answer then is offer_closed; the block card answered, a hall short of
//               whole shows no card; the hall whole shows the works card [1] in the envelope and the client draws "Save for the next work";
//               a stale block-rule press (its own kind) is offer_answered and leaves the works card; a card no server offers is bad_kind
//   WP-CLIENT   THE CARD PLAYED: the works card pressed through the client answers the works card (not the block card it replaced), the
//               server holds the rule, the card is gone after the envelope and after a reload
//   WP-SWITCH   THE RULE HAS A SWITCH (1103-works-rule-switch.sql): after "Save" the House's section reads the server's rule (on); its
//               switch pressed through the client turns the row off (one works_rule:off journal row), the section reads off from the
//               answer's envelope and after a reload, the sweep then buys nothing; pressed again it is on
//   WP-DOUBLE   A FAST DOUBLE PRESS ON THE BLOCK CARD: the second click, landing on the works card that replaced it, sends nothing and
//               the works card stands (src/shell/time-offer-card.js SWAP_GUARD_MS)
//   WP-OFF      THE RULE OFF NEVER BUYS: Not now, and an account that never answered, each with a whole hall and a vast purse: the sweep
//               visits neither and buys nothing, run after run; one attempt is no_rule; the press still buys by hand
//   WP-ON       THE RULE ON BUYS WHILE THE RESERVE HOLDS: one gold under price + reserve and nothing is visited or bought; exactly price +
//               reserve and the sweep buys ONE work through the press's purchase (filed on the lowest hero, the purse left at the reserve,
//               one journal row shop / house / meta.auto, the key md5(hall_work_auto, account, work)); the return card's `last` is stamped and
//               the client's away line names it; the next run at the reserve visits nobody; the purse refilled by one price buys the next;
//               never past the day's cap
//   WP-TOP      THE RESERVE AT THE TOP HERO'S LEVEL: a hero raised above prices the work and the reserve; one gold under both is
//               rule_reserve, both exactly buys
//   WP-KEY      A SECOND SWEEP FOR ONE WORK: a work's key already claimed (a sweep that raced) answers replayed and charges nothing
//   WP-WALL     A GM-WALLED ACCOUNT with the rule on is never visited or bought for (its press is walled)
//   WP-SURFACE  anon cannot answer; the signed-in client cannot reach the attempt, the sweep or the purchase; the old three-argument verb is
//               gone
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// TRUE CONCURRENCY: PGlite is one backend, so the sweep's try-locks and SKIP LOCKED never meet a busy hero, and a purse that falls between
// the attempt's read and its debit (the purse floor's case) cannot be staged; the never-wait argument is 1102's header (CONCURRENCY). The
// cron itself is not run: the arms call hr_hall_works_sweep as the cron does. A new UTC day is not waited for.
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { isMain } from './_is-main.mjs';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { planted } from './_pure-guard.mjs';
import { pressMade } from './_slots.mjs';

const imp = (base, f) => import(pathToFileURL(join(base, f)).href);
const U = (n) => `000000c0-0000-4000-a000-00000011${String(n).padStart(4, '0')}`;
const COLORS = '{"head": 13, "body": 5, "legs": 3, "feet": 0}';
const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 260);
const q = async (db, sql, params) => (await db.query(sql, params)).rows;
const one = async (db, sql, params) => { const r = await q(db, sql, params); return r[0] ? Object.values(r[0])[0] : undefined; };
const BIG = 9000000000000000n;
const TAKE = 'public.hr_hall_work_take(uuid,integer,integer,bigint,uuid,bigint,boolean)';
const AUTO = 'public.hr_hall_works_auto_buy(uuid)';
const SWEEP = 'public.hr_hall_works_sweep(integer,uuid)';
const OFFER = 'public.hr_time_offer_of(uuid)';
const ANSWER = 'public.hr_time_offer_answer(integer,integer,uuid,text)';

/* As PostgREST calls it: the JWT subject set, `set role <role>`, in a savepoint so a refusal by the database (a permission) leaves the
   arm's transaction usable. A thrown error answers { thrown }. */
async function as(db, uid, sql, params, role = 'authenticated') {
  await db.query('delete from public.hr_rate_counters where user_id = $1', [uid]);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role })]);
  await db.query('savepoint wp_as');
  await db.exec('set role ' + role);
  try { const r = (await db.query(sql, params)).rows[0]; await db.exec('reset role'); await db.query('release savepoint wp_as'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint wp_as'); await db.exec('reset role'); return { thrown: String(e.message).split('\n')[0] }; }
  finally { await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
/* the answer as the client sends it: named arguments, the card's kind (null: none named) */
const answer = (db, uid, slot, upTo, kind) => as(db, uid, 'select public.hr_time_offer_answer(p_slot => $1, p_up_to => $2, p_idem => $3::uuid, p_kind => $4)',
  [slot, upTo, crypto.randomUUID(), kind]);
/* the cron's own call, scoped to one account (the self-check's scope; the cron passes no account) */
const sweep = (db, uid = null) => one(db, 'select public.hr_hall_works_sweep(500, $1::uuid)', [uid]);
const attempt = (db, uid) => one(db, 'select public.hr_hall_works_auto_buy($1::uuid)', [uid]);
const purse = async (db, uid) => BigInt(await one(db, 'select coalesce((select gold from public.account_wallet where user_id = $1), 0)::text', [uid]));
const setPurse = (db, uid, g) => db.query(`insert into public.account_wallet as w (user_id, gold) values ($1, $2::bigint)
  on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now()`, [uid, String(g)]);
const works = (db, uid) => q(db, 'select ordinal, price::text as price, slot from public.account_hall_works where user_id = $1 order by ordinal', [uid]);
const quote = (db, uid) => one(db, 'select public.hr_hall_work_quote($1::uuid)', [uid]);
const offerOf = (db, uid) => one(db, `select ${OFFER.replace('(uuid)', '')}($1::uuid)`, [uid]);
const standing = (db) => q(db, 'select reserve_hours_pm, offer_kind, offer_choices from public.hr_time_standing where id').then((r) => r[0]);
const reserveAt = async (db, level) => BigInt(await one(db, `select ceil(s.reserve_hours_pm::numeric * public.hr_wage($1) / 1000)::bigint::text
                                                              from public.hr_time_standing s where s.id`, [level]));

/* A hero made through the real verb (it claims its name, so hr_load lets it into the world): slots 1 and 2, so the lowest is not 0 */
async function hero(db, uid, slot, tag) {
  const name = 'Plan' + tag + String.fromCharCode(97 + slot) + 'x';
  await pressMade((sql) => db.query(sql), uid);
  const h = await as(db, uid, 'select public.hr_create_hero($1, $2, $3::jsonb, $4::uuid)', [slot, name, COLORS, crypto.randomUUID()]);
  if (!h || h.ok !== true) throw Object.assign(new Error('HARNESS: hr_create_hero(' + slot + ') refused: ' + js(h)), { harness: true });
}
/* The account: heroes 1 and 2, its purse; `whole` gives the hall every deed and rung on sale (FIXTURE rows, hall-work-buy.mjs's way) */
async function account(db, uid, { whole = true, gold = BIG } = {}) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query("insert into public.hr_access_allowlist (user_id, note) values ($1, 'hall-works-plan test') on conflict (user_id) do nothing", [uid]);
  await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [uid, 'Plan ' + uid.slice(-4)]);
  const tag = String.fromCharCode(97 + (Number.parseInt(uid.slice(-2), 16) % 26));
  await hero(db, uid, 1, tag);
  await hero(db, uid, 2, tag);
  if (whole) await wholeHall(db, uid);
  await setPurse(db, uid, gold);
}
const wholeHall = (db, uid) => db.query(`insert into public.player_progress (user_id, slot, kind, key, value, period_key)
                  select $1, 1, u.progress_kind, o.unlock_id, max(o.value), ''
                    from public.hr_unlock_offers o join public.hr_unlocks u on u.unlock_id = o.unlock_id
                   where o.refusal is null and u.namespace in ('room', 'property')
                   group by u.progress_kind, o.unlock_id
                  on conflict (user_id, slot, kind, key, period_key) do update set value = greatest(player_progress.value, excluded.value)`, [uid]);
/* the block rule's card answered with its first choice, no kind named (1071's call) */
async function blockAnswered(db, uid) {
  const s = await standing(db);
  const r = await answer(db, uid, 1, s.offer_choices[0], null);
  /* not a HARNESS throw: under a mutant the verb refusing here IS the catch (the arm reads THREW) */
  if (!r || r.ok !== true) throw new Error('the block card answered ' + js(r && (r.error || r.thrown)));
}
/* the works rule on ("Save for the next work") as the server writes it through the verb */
async function saved(db, uid) {
  await blockAnswered(db, uid);
  const r = await answer(db, uid, 2, 1, 'works');
  if (!r || r.ok !== true) throw new Error('"Save for the next work" answered ' + js(r && (r.error || r.thrown)));
}
async function inTx(db, fn) {
  await db.exec('begin');
  try { return await fn(); } finally { await db.exec('rollback'); }
}

/* The client as the page has it (tests/time-offer-card.mjs's way): a viewed CharacterSession whose every rpc is the real verb with named
   arguments, the account, and a shell context; `calls` holds every rpc sent with its arguments. */
async function client(base, db, uid, slot) {
  const { CharacterSession } = await imp(base, 'src/session/character-session.js');
  const calls = [];
  const server = {
    rpc: async (name, args) => {
      calls.push({ name, args });
      const keys = Object.keys(args);
      const body = await as(db, uid, `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`,
        keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])));
      return { ok: true, status: 200, body, closed: false };
    },
    accrue: async () => ({ ok: false, status: 0, error: 'network' }),
  };
  const cs = new CharacterSession({ slot, uid, server, viewed: true, setTimer: () => 0, clearTimer: () => {}, now: () => Date.now() });
  await cs.load();
  const account = { server, characters: () => [cs] };
  const wm = { openIds: () => [], rows: () => [], isOpen: () => false, goTo: () => true };
  return { cs, calls, ctx: { character: cs, account, wm, now: null, doc: null } };
}
const settle = async (card, cs) => { for (let i = 0; i < 400 && /time_offer:wait/.test(card.offerCardHtml(cs)); i++) await new Promise((r) => setTimeout(r, 5)); };

const ARMS = {
  'WP-CARD': async (db) => inTx(db, async () => {
    const p = [];
    const A = U(1), s = await standing(db);
    /* the hall whole from the start: the works card is due, and still the block rule's card comes first */
    await account(db, A, { gold: 0 });
    if (await offerOf(db, A)) p.push('WP-CARD an empty purse is offered ' + js(await offerOf(db, A)));
    await setPurse(db, A, BIG);
    const first = await offerOf(db, A);
    if (!first || first.kind !== s.offer_kind) p.push('WP-CARD a full purse is offered ' + js(first) + ', not the block rule\'s card first');
    const early = await answer(db, A, 1, 1, 'works');
    if (!early || early.error !== 'offer_closed' || (await q(db, 'select 1 from public.account_time_offers where user_id = $1', [A])).length) {
      p.push('WP-CARD a works answer while the block card stands answered ' + js(early && (early.error || early.ok))); }
    const odd = await answer(db, A, 1, 1, 'rest');
    if (!odd || odd.error !== 'bad_kind') p.push('WP-CARD a card no server offers answered ' + js(odd && (odd.error || odd.ok)));
    /* no House (every deed's row gone, the rooms kept: a FIXTURE; the works open with the House, 1228-works-open-with-the-house.sql), then the
       block card answered */
    await db.query(`delete from public.player_progress where user_id = $1 and key in (select o.unlock_id from public.hr_unlock_offers o
                      join public.hr_unlocks u on u.unlock_id = o.unlock_id where u.namespace = 'property')`, [A]);
    await blockAnswered(db, A);
    if (await offerOf(db, A)) p.push('WP-CARD a hall short of whole is offered ' + js(await offerOf(db, A)));
    const short = await answer(db, A, 1, 1, 'works');
    if (!short || short.error !== 'offer_closed') p.push('WP-CARD a works answer before the hall is whole answered ' + js(short && (short.error || short.ok)));
    await wholeHall(db, A);
    const card = await offerOf(db, A);
    const env = await one(db, 'select public.hr_state_of($1::uuid, 2)', [A]);
    if (!card || card.kind !== 'works' || js(card.choices) !== js([1]) || !(card.threshold > 0) || js(env.time_blocks && env.time_blocks.offer) !== js(card)) {
      p.push('WP-CARD a whole hall is offered ' + js(card) + ', the envelope ' + js(env.time_blocks && env.time_blocks.offer)); }
    const stale = await answer(db, A, 1, s.offer_choices[0], s.offer_kind);
    const left = await offerOf(db, A);
    if (!stale || stale.error !== 'offer_answered' || !left || left.kind !== 'works') {
      p.push('WP-CARD a stale block-rule press answered ' + js(stale && (stale.error || stale.ok)) + ' and left ' + js(left)); }
    const two = await answer(db, A, 1, 2, 'works');
    if (!two || two.error !== 'bad_intent') p.push('WP-CARD a works choice of 2 answered ' + js(two && (two.error || two.ok)));
    return p;
  }),

  'WP-CLIENT': async (db, base) => inTx(db, async () => {
    const p = [];
    const A = U(2);
    await account(db, A);
    await blockAnswered(db, A);
    const cardMod = await imp(base, 'src/shell/time-offer-card.js');
    let c = await client(base, db, A, 2);
    const html = cardMod.offerCardHtml(c.cs);
    if (!/Open House/.test(html) || !/Not Now/.test(html)) { p.push('WP-CLIENT the works card reads ' + html.replace(/<[^>]+>/g, ' ').slice(0, 160)); return p; }
    const r = await cardMod.answerOffer(c.ctx, true);
    await settle(cardMod, c.cs);
    const sent = c.calls.filter((x) => x.name === 'hr_time_offer_answer');
    const row = await q(db, "select up_to from public.account_time_offers where user_id = $1 and kind = 'works'", [A]);
    if (!r || r.ok !== true || sent.length !== 1 || sent[0].args.p_kind !== 'works' || js(row) !== js([{ up_to: 0 }])) {
      p.push('WP-CLIENT the works card pressed answered ' + js(r) + ', sent ' + js(sent.map((x) => x.args)) + ', the rule reads ' + js(row)); }
    if (cardMod.offerCardHtml(c.cs)) p.push('WP-CLIENT the card stays after the answer');
    c = await client(base, db, A, 1);
    if (cardMod.offerCardHtml(c.cs)) p.push('WP-CLIENT a reload shows the card again');
    return p;
  }),

  'WP-SWITCH': async (db, base) => inTx(db, async () => {
    const p = [];
    const A = U(21);
    await account(db, A);
    await saved(db, A);
    const body = await imp(base, 'src/shell/windows/house-works-body.js');
    const { hallWorksOf } = await imp(base, 'src/session/hall-works-sections.js');
    let c = await client(base, db, A, 1);
    const at0 = hallWorksOf(c.cs);
    if (!at0 || at0.rule !== true) { p.push('WP-SWITCH after Save the section reads the rule ' + js(at0 && at0.rule)); return p; }
    const flip = async () => {
      const before = hallWorksOf(c.cs).rule;
      if (!body.actWorks(c.ctx, 'works-rule', () => {})) return 'not the section\'s';
      for (let i = 0; i < 400 && hallWorksOf(c.cs).rule === before; i++) await new Promise((r) => setTimeout(r, 5));
      return hallWorksOf(c.cs).rule;
    };
    const off = await flip();
    const row = await q(db, "select up_to from public.account_time_offers where user_id = $1 and kind = 'works'", [A]);
    const led = await one(db, "select count(*)::int from public.player_ledger where user_id = $1 and intent = 'works_rule:off' and gold = 0", [A]);
    if (off !== false || js(row) !== js([{ up_to: 0 }]) || led !== 1) p.push('WP-SWITCH off answered ' + js(off) + ', the rule row ' + js(row) + ', journal ' + led);
    c = await client(base, db, A, 2);
    if (!hallWorksOf(c.cs) || hallWorksOf(c.cs).rule !== false) p.push('WP-SWITCH a reload reads the rule ' + js(hallWorksOf(c.cs) && hallWorksOf(c.cs).rule));
    const v = await sweep(db, A);
    if (!v || v.bought !== 0 || (await works(db, A)).length) p.push('WP-SWITCH the sweep over a rule switched off answered ' + js(v));
    const on = await flip();
    if (on !== true || js(await q(db, "select up_to from public.account_time_offers where user_id = $1 and kind = 'works'", [A])) !== js([{ up_to: 1 }])) {
      p.push('WP-SWITCH on again answered ' + js(on)); }
    return p;
  }),

  'WP-DOUBLE': async (db, base) => inTx(db, async () => {
    const p = [];
    const A = U(22), s = await standing(db);
    await account(db, A);
    await db.query('update public.player_state set stamina_ms = 0, stamina_at = now() where user_id = $1', [A]);   // the block card waits for Stamina used
    const cardMod = await imp(base, 'src/shell/time-offer-card.js');
    const c = await client(base, db, A, 1);
    const first = cardMod.offerShown(c.cs);
    if (!first || first.kind !== s.offer_kind) { p.push('WP-DOUBLE the block card is not shown first: ' + js(first)); return p; }
    const r1 = await cardMod.answerOffer(c.ctx, true);
    const now = cardMod.offerShown(c.cs);
    if (!r1 || r1.ok !== true || !now || now.kind !== 'works') { p.push('WP-DOUBLE the block answer ' + js(r1 && (r1.error || r1.ok)) + ' left ' + js(now)); return p; }
    /* the second click of the double press, on the same spot: the works card's first button */
    await cardMod.answerOffer(c.ctx, true);
    await settle(cardMod, c.cs);
    const sent = c.calls.filter((x) => x.name === 'hr_time_offer_answer');
    const row = await q(db, "select up_to from public.account_time_offers where user_id = $1 and kind = 'works'", [A]);
    if (sent.length !== 1 || row.length || !cardMod.offerShown(c.cs)) {
      p.push('WP-DOUBLE the double press sent ' + sent.length + ' answers, the works rule reads ' + js(row) + ', the card ' + js(cardMod.offerShown(c.cs))); }
    return p;
  }),

  'WP-OFF': async (db) => inTx(db, async () => {
    const p = [];
    const B = U(3), C = U(4);
    await account(db, B);
    await account(db, C);
    await blockAnswered(db, B);
    await blockAnswered(db, C);
    const no = await answer(db, B, 1, 0, 'works');
    if (!no || no.ok !== true || js(await q(db, "select up_to from public.account_time_offers where user_id = $1 and kind = 'works'", [B])) !== js([{ up_to: 0 }])) {
      p.push('WP-OFF Not now answered ' + js(no && (no.error || no.ok))); }
    if (await offerOf(db, B)) p.push('WP-OFF Not now leaves the card ' + js(await offerOf(db, B)));
    for (let run = 0; run < 3; run++) {
      for (const [who, u] of [['Not now', B], ['never answered', C]]) {
        const v = await sweep(db, u);
        if (!v || v.seen !== 0 || v.bought !== 0) p.push(`WP-OFF run ${run}: the sweep over the ${who} account answered ${js(v)}`);
      }
    }
    const all = await sweep(db);
    if ((await works(db, B)).length || (await works(db, C)).length || await purse(db, B) !== BIG || await purse(db, C) !== BIG) {
      p.push('WP-OFF a rule off was bought for: ' + js({ B: await works(db, B), C: await works(db, C), all })); }
    for (const [who, u] of [['Not now', B], ['never answered', C]]) {
      const a = await attempt(db, u);
      if (!a || a.why !== 'no_rule' || (await works(db, u)).length) p.push(`WP-OFF one attempt for the ${who} account answered ${js(a)}`);
    }
    const qt = await quote(db, B);
    const hand = await as(db, B, 'select public.hr_hall_work_buy(1, 0, $1::bigint, $2::uuid)', [String(qt.next.price), crypto.randomUUID()]);
    if (!hand || hand.ok !== true || (await works(db, B)).length !== 1) p.push('WP-OFF the press by hand with the rule off answered ' + js(hand && (hand.error || hand.thrown)));
    return p;
  }),

  'WP-ON': async (db, base) => inTx(db, async () => {
    const p = [];
    const A = U(5);
    await account(db, A);
    await saved(db, A);
    const qt = await quote(db, A);
    const price = BigInt(qt.next.price), keep = await reserveAt(db, qt.level);
    if (qt.next.work !== 0 || !(keep > 0n)) { p.push('WP-ON CONTROL: the quote reads ' + js(qt) + ', the reserve ' + keep); return p; }
    await setPurse(db, A, price + keep - 1n);
    const under = await sweep(db, A);
    const a = await attempt(db, A);
    if (!under || under.seen !== 0 || !a || a.why !== 'rule_reserve' || String(a.reserve) !== String(keep) || (await works(db, A)).length || await purse(db, A) !== price + keep - 1n) {
      p.push('WP-ON one gold under price + reserve: the sweep ' + js(under) + ', an attempt ' + js(a) + ', works ' + js(await works(db, A))); }
    await setPurse(db, A, price + keep);
    const ver = await one(db, 'select version::text from public.player_state where user_id = $1 and slot = 1', [A]);
    const v = await sweep(db, A);
    const ws = await works(db, A);
    if (!v || v.seen !== 1 || v.bought !== 1 || js(ws) !== js([{ ordinal: 0, price: String(price), slot: 1 }]) || await purse(db, A) !== keep
        || await one(db, 'select version::text from public.player_state where user_id = $1 and slot = 1', [A]) !== String(BigInt(ver) + 1n)) {
      p.push('WP-ON exactly price + reserve: the sweep ' + js(v) + ', works ' + js(ws) + ', purse ' + await purse(db, A) + ' (the reserve ' + keep + ')'); }
    const led = await q(db, `select l.slot, l.gold::text as gold, l.purse::text as purse, l.gold_kind, l.meta->>'auto' as auto, l.meta->>'keep' as keep
                               from public.player_ledger l where l.user_id = $1 and l.kind = 'shop' and l.intent = $2`, [A, 'hall_work:0:' + price]);
    const key = await one(db, `select intent from public.player_intents where user_id = $1::uuid and intent_id = md5('hall_work_auto:' || $1::uuid::text || ':0')::uuid`, [A]);
    if (js(led) !== js([{ slot: 1, gold: String(-price), purse: String(keep), gold_kind: 'house', auto: 'true', keep: String(keep) }]) || key !== 'hall_work:0:' + price) {
      p.push('WP-ON the plan\'s buy is not the press\'s journal row and key: ' + js(led) + ', key ' + js(key)); }
    /* the return card: the envelope's `last` on another hero, and the client's own away line (src/shell/windows/away.js) */
    const env = await one(db, 'select public.hr_state_of($1::uuid, 2)', [A]);
    const { builtWhileAway } = await imp(base, 'src/shell/windows/away.js');
    const cs = { read: (k) => env[k] };
    const before = Date.now() - 3600000;
    if (!env.hall_works || !env.hall_works.last || env.hall_works.last.work !== 0 || builtWhileAway(cs, { at: before }) !== 0) {
      p.push('WP-ON the return card does not name the work: last ' + js(env.hall_works && env.hall_works.last)); }
    const again = await sweep(db, A);
    if (!again || again.seen !== 0 || (await works(db, A)).length !== 1) p.push('WP-ON the next run at the reserve answered ' + js(again));
    const next = BigInt((await quote(db, A)).next.price);
    await setPurse(db, A, keep + next);
    const second = await sweep(db, A);
    if (!second || second.bought !== 1 || (await works(db, A)).length !== 2 || await purse(db, A) !== keep) p.push('WP-ON a purse refilled by one price answered ' + js(second) + ', purse ' + await purse(db, A));
    /* never past the day's cap (1099's blast radius), whatever the purse */
    await setPurse(db, A, BIG);
    for (let run = 0; run < 8; run++) await sweep(db, A);
    const day = await quote(db, A);
    if ((await works(db, A)).length !== day.per_day || day.why !== 'work_daily_cap') p.push(`WP-ON eight runs with a vast purse bought ${(await works(db, A)).length} works (the day's cap ${day.per_day}, quote ${day.why})`);
    return p;
  }),

  'WP-TOP': async (db) => inTx(db, async () => {
    const p = [];
    const A = U(6);
    await account(db, A);
    await saved(db, A);
    const low = await quote(db, A);
    await db.query('update public.player_state set level_xp = public.hr_char_xp_for_level(public.hr_faction_top_level($1) + 60) where user_id = $1 and slot = 2', [A]);
    const qt = await quote(db, A);
    const lv = await one(db, 'select public.hr_level_of($1, 2)', [A]);
    const price = BigInt(qt.next.price), keep = await reserveAt(db, lv);
    if (qt.level !== lv || !(price > BigInt(low.next.price)) || !(keep > await reserveAt(db, low.level))) { p.push('WP-TOP CONTROL: the raised hero did not raise the quote ' + js(qt)); return p; }
    await setPurse(db, A, price + keep - 1n);
    const a = await attempt(db, A);
    if (!a || a.why !== 'rule_reserve' || String(a.reserve) !== String(keep)) p.push('WP-TOP one gold under the top hero\'s price + reserve answered ' + js(a));
    await setPurse(db, A, price + keep);
    const b = await attempt(db, A);
    if (!b || b.ok !== true || await purse(db, A) !== keep || b.level !== lv) p.push('WP-TOP exactly the top hero\'s price + reserve answered ' + js(b) + ', purse ' + await purse(db, A));
    return p;
  }),

  'WP-KEY': async (db) => inTx(db, async () => {
    const p = [];
    const A = U(7);
    await account(db, A);
    await saved(db, A);
    const price = (await quote(db, A)).next.price;
    /* a sweep that raced this one claimed work 0's key first (its transaction still open: its row not yet visible) */
    await db.query(`insert into public.player_intents (user_id, intent_id, slot, intent, result)
                    values ($1::uuid, md5('hall_work_auto:' || $1::uuid::text || ':0')::uuid, 1, $2::text, '{"ok": true}'::jsonb)`, [A, 'hall_work:0:' + price]);
    const a = await attempt(db, A);
    if (!a || a.why !== 'replayed' || (await works(db, A)).length || await purse(db, A) !== BIG) p.push('WP-KEY a work\'s key already claimed answered ' + js(a) + ', works ' + js(await works(db, A)));
    return p;
  }),

  'WP-WALL': async (db) => inTx(db, async () => {
    const p = [];
    const A = U(8);
    await account(db, A);
    await saved(db, A);
    /* a FIXTURE: the account walled after its heroes stand (the GM table's own guard refuses that; its triggers are off for this one row) */
    await db.exec('set session_replication_role = replica');
    await db.query("insert into public.hr_gm_accounts (user_id, note) values ($1, 'hall-works-plan test')", [A]);
    await db.exec('set session_replication_role = origin');
    const v = await sweep(db, A);
    const a = await attempt(db, A);
    if (!v || v.seen !== 0 || !a || a.why !== 'walled' || (await works(db, A)).length || await purse(db, A) !== BIG) p.push('WP-WALL a walled account: the sweep ' + js(v) + ', an attempt ' + js(a));
    return p;
  }),

  'WP-SURFACE': async (db) => inTx(db, async () => {
    const p = [];
    const A = U(9);
    await account(db, A);
    const anon = await as(db, A, 'select public.hr_time_offer_answer(1, 1, $1::uuid, null)', [crypto.randomUUID()], 'anon');
    if (!anon || !anon.thrown || !/permission denied/.test(anon.thrown)) p.push('WP-SURFACE anon reached the answer: ' + js(anon));
    for (const [w, sql, params] of [['the attempt', 'select public.hr_hall_works_auto_buy($1::uuid)', [A]], ['the sweep', 'select public.hr_hall_works_sweep(5, $1::uuid)', [A]],
      ['the purchase', 'select public.hr_hall_work_take($1::uuid, 1, 0, 1, $2::uuid, 0, false)', [A, crypto.randomUUID()]]]) {
      const r = await as(db, A, sql, params);
      if (!r || !r.thrown || !/permission denied/.test(r.thrown)) p.push('WP-SURFACE the signed-in client reached ' + w + ': ' + js(r));
    }
    if (await one(db, "select to_regprocedure('public.hr_time_offer_answer(integer,integer,uuid)')::text", [])) p.push('WP-SURFACE the three-argument answer is still there');
    return p;
  }),
};

async function run(db, base = ROOT, only = null) {
  const problems = [];
  for (const [name, arm] of Object.entries(ARMS)) {
    if (only && !only.includes(name)) continue;
    try { problems.push(...await arm(db, base)); }
    catch (e) { if (e && e.harness) throw e; problems.push(`${name} THREW ${String(e && e.message).split('\n')[0].slice(0, 200)}`); }
  }
  return problems;
}

/* SQL mutants, planted in the booted replay: the body as it landed, one change. Client mutants: a temp copy of src. `want`: the arm. */
const src = (f) => readFileSync(join(ROOT, f), 'utf8');
const swap = (f, from, to) => { const s = src(f); if (s.split(from).length !== 2) throw new Error(`mutant anchor not found once in ${f}: ${from.slice(0, 60)}`); return { [f]: s.replace(from, () => to) }; };
const MUTANTS = [
  { name: 'the reserve is not kept', fn: AUTO, find: '    v_keep := ceil(v_res_pm::numeric * public.hr_wage(v_lv) / 1000)::bigint;', repl: '    v_keep := 0;', want: /^WP-(ON|TOP) / },
  { name: 'the sweep visits an account under its reserve', fn: SWEEP, find: '       and w.gold >= public.hr_hall_work_price(r.owned, r.lv) + ceil(v_res_pm::numeric * public.hr_wage(r.lv) / 1000)::bigint',
    repl: '       and w.gold >= public.hr_hall_work_price(r.owned, r.lv)', want: /^WP-ON / },
  { name: 'the rule is never read', fn: AUTO, find: "    if not exists (select 1 from public.account_time_offers o where o.user_id = p_user and o.kind = 'works' and o.up_to >= 1) then",
    repl: '    if false then', want: /^WP-OFF / },
  { name: 'Not now is visited', fn: SWEEP, find: "       where o.kind = 'works' and o.up_to >= 1 and", repl: "       where o.kind = 'works' and o.up_to >= 0 and", want: /^WP-OFF / },
  /* (1174-block-card-again.sql: the first answer keeps its purse beside its count) */
  { name: 'Save turns nothing on', fn: ANSWER, find: '    insert into public.account_time_offers (user_id, kind, up_to, purse) values (v_uid, v_kind, coalesce(p_up_to, 0), v_purse);',
    repl: '    insert into public.account_time_offers (user_id, kind, up_to, purse) values (v_uid, v_kind, 0, v_purse);', want: /^WP-(ON|CLIENT|TOP|KEY|WALL) |HARNESS/ },
  { name: 'the works card answered before the block card', fn: ANSWER, find: "  if v_kind = 'works' and (not exists (select 1 from public.account_time_offers o where o.user_id = v_uid and o.kind = s.offer_kind)\n                           or ",
    repl: "  if v_kind = 'works' and (", want: /^WP-CARD / },
  { name: 'the works card before the hall is whole', fn: OFFER, find: '  if public.hr_hall_missing(p_user) > 0 then return null; end if;\n', repl: '', want: /^WP-CARD / },
  { name: 'the answer ignores its card (answers the first one unanswered)', fn: ANSWER, find: '  v_kind := coalesce(p_kind, s.offer_kind);',
    repl: "  v_kind := case when exists (select 1 from public.account_time_offers o where o.user_id = v_uid and o.kind = s.offer_kind) then 'works' else s.offer_kind end;",
    want: /^WP-CARD / },
  { name: 'the plan\'s buy is filed as a press', fn: AUTO, find: "md5('hall_work_auto:' || p_user::text || ':' || v_work::text)::uuid, v_keep, true);",
    repl: "md5('hall_work_auto:' || p_user::text || ':' || v_work::text)::uuid, v_keep, false);", want: /^WP-ON / },
  { name: 'a sweep\'s key is new each run (a raced work bought twice)', fn: AUTO, find: "md5('hall_work_auto:' || p_user::text || ':' || v_work::text)::uuid, v_keep, true);",
    repl: 'gen_random_uuid(), v_keep, true);', want: /^WP-(KEY|ON) / },
  { name: 'a walled account is bought for', fn: AUTO, find: "  if exists (select 1 from public.hr_gm_accounts g where g.user_id = p_user) then return jsonb_build_object('ok', false, 'why', 'walled'); end if;\n",
    repl: '', want: /^WP-WALL / },
  { name: 'the sweep visits a walled account', fn: SWEEP, find: '         and not exists (select 1 from public.hr_gm_accounts g where g.user_id = o.user_id))',
    repl: ')', want: /^WP-WALL / },
  { name: 'filed on the highest hero', fn: AUTO, find: '  select min(ps.slot) into v_slot', repl: '  select max(ps.slot) into v_slot', want: /^WP-ON / },
  { name: 'the purchase keeps no journal', fn: TAKE, find: "  insert into public.player_ledger (user_id, slot, kind, intent, gold, gold_in, xp_in, qty_in, purse, gold_kind, meta)\n  values (",
    repl: '  perform (', want: /^WP-ON / },
  /* the client half: the card names its kind */
  { name: 'the card does not name its kind', over: () => swap('src/shell/time-offer-card.js', '() => answerTimeOffer(ctx.account, cs, 0, o.kind)', '() => answerTimeOffer(ctx.account, cs, 0)'), want: /^WP-CLIENT / },
  { name: 'the intent drops the kind', over: () => swap('src/session/time-intents.js', ', p_kind: kind }));', ' }));'), want: /^WP-CLIENT / },
  /* the House's switch and the card-swap guard (lane/works-plan-off) */
  { name: 'the switch reads a client flag, not the server rule', arms: ['WP-SWITCH'],
    over: () => swap('src/session/hall-works-sections.js', "rule: typeof w.rule === 'boolean' ? w.rule : null,", 'rule: true,'), want: /^WP-SWITCH / },
  { name: 'a new card takes the double press', arms: ['WP-DOUBLE'],
    over: () => swap('src/shell/time-offer-card.js', 'Date.now() - sc.answered.at < SWAP_GUARD_MS', 'false'), want: /^WP-DOUBLE / },
];

async function main() {
  if (process.argv.includes('--mutate')) {
    const CONTROL = !!process.env.HR_MUTANT_CONTROL;
    let escaped = 0;
    for (const m of MUTANTS) {
      const b = await bootReplay();
      let got;
      try {
        if (m.fn) {
          const body = ((await one(b.db, 'select pg_get_functiondef($1::regprocedure)', [m.fn])) || '').replace(/\r/g, '');
          if (body.split(m.find).length !== 2) { console.log('  HARNESS ' + m.name + ': ' + m.fn + ' has no single ' + JSON.stringify(m.find.slice(0, 80))); process.exitCode = 2; return; }
          if (!CONTROL) await b.db.exec(body.replace(m.find, () => m.repl));
          got = await run(b.db);
        } else {
          got = await planted(CONTROL ? {} : m.over(), (base) => run(b.db, base, m.arms || ['WP-CLIENT']));
        }
      } catch (e) { console.log('  HARNESS ' + m.name + ': ' + String(e && e.message).slice(0, 200)); process.exitCode = 2; return; }
      const hit = got.find((x) => m.want.test(x));
      if (!hit) escaped++;
      console.log('  ' + (hit ? 'caught ' : 'ESCAPED') + ' ' + m.name + ': ' + (hit || got[0] || 'every check held').slice(0, 170));
    }
    console.log(escaped ? 'hall-works-plan --mutate: ' + escaped + ' ESCAPED' : 'hall-works-plan --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' caught');
    process.exitCode = escaped ? 1 : 0;
    return;
  }
  const { db } = await bootReplay();
  let problems;
  try { problems = await run(db); } catch (e) { console.log('HARNESS ' + String(e && e.message).slice(0, 300)); process.exitCode = 2; return; }
  for (const x of problems) console.log('FAIL  ' + x);
  console.log(problems.length ? 'hall-works-plan: ' + problems.length + ' FAILED'
    : `hall-works-plan: green (${Object.keys(ARMS).length} arms: one card at a time, the card played, the switch, a double press, the rule off never buys, the rule on buys while the reserve holds, the top hero's reserve, a raced key, the wall, the surface)`);
  process.exitCode = problems.length ? 1 : 0;
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
