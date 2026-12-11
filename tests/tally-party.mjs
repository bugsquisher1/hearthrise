#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tally-party.mjs — TAMSIN'S TALLY IN A PARTY (supabase/migrations/1177-tally-party.sql, Tyler 2026-12-06).
// ci-step: economy-selftests-3 | Tamsin's tally in a party - a take asks the party, auto-accept takes the leader's with the browser closed
// ci-run: node tests/tally-party.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tally-party.mjs --selftest
//
//   node tests/tally-party.mjs             the guard
//   node tests/tally-party.mjs --selftest  every planted defect must turn its arm red
//   node tests/tally-party.mjs --mutate=<id>
//
// Real RPCs on the replayed chain, production untouched. A party of three: A leads, B is set to follow, C is not.
//   TP-1 ASK      A takes the Cellar task: C is asked (a card in its envelope's tally_party, read by the client reader and raised as a
//                 Take / No thanks alert), A is not, C holds nothing until it answers; C's Take holds it and the card goes.
//   TP-2 FOLLOW   B, set to "Auto-accept the party leader's choices", holds A's task with NO call of its own (the browser closed),
//                 journalled via follow, and gets no card. A hero set to follow that is hunting gets the card with the reason.
//   TP-3 DECLINE  C's No thanks: the card goes, nothing is held, a second answer refuses ask_gone.
//   TP-4 NON-LEAD C (not the leader) takes a task: A and B are asked, B is NOT auto-taken (it follows the leader only).
//   TP-5 GONE     the party changes (the taker leaves): the card is gone from the section and its answer refuses ask_gone.
//   TP-6 OWN      only the hero's own card answers; no client role writes either table.
//   SEC-TALLY (Security review lane/sec-tally, 2026-12-06):
//   TP-2          the follower's journal row names who caused the take (by_user, by_slot, party): a write onto another account's hero
//                 is attributable.
//   TP-7 CROWN    a party built by the real doors (invite, accept; no pin), whose guest C out-levels the crowned leader A, so
//                 hr_party_lead_of names C: C's take only ASKS the follower B (a card naming C); A's take, the crown's, lands on B.
//                 The window's leader seat is the one B follows. (CONFIRMED before the fix: C's take landed on B, A's only asked.)
//   TP-8 HELD     a card stands for a task, then the hero holds that task through another door (the Start's entry take,
//                 hr_tally_take_on_entry): the section lists no card a Take could only have refused already_held.
//   THE NO IS REMEMBERED (1182-tally-decline-remembered.sql, lane/prep-bar-tally, 2026-12-07):
//   TP-9 DECLINED C (no crown) takes a task, B says No thanks: the crown's take of it from its own card neither lands on B (who
//                 follows the crown) nor asks B; C dropping it and taking it again does not ask B; a day on (the No 25 hours old) the
//                 next take asks B again. TP-3 holds the rest: the declined card is listed nowhere and answers ask_gone.
//   TP-10 THE CARD'S BOX  the card (src/shell/widgets/alerts.js) offers "Auto-accept the party leader's choices" as the server holds
//                 it (followBox: shown on a tally card only, ticked only when the server's section says so); ticking it on the card
//                 sets the server's column through hr_party_follow_set, the box then reads the answer's envelope, the card stays,
//                 and the leader's next take lands on that hero.
//   SEC-S84 (Security review of S-84, 2026-12-07, GO-WITH-CHANGES):
//   TP-11 HOP     B (set to follow) says No in P1, leaves through its own door, sits in P2 whose crown D takes that task: B holds
//                 nothing, is not asked, and its tombstone stands (the No is about the task, not the party).
//   TP-12 MID-ASK a No that lands between the ask's read and what it does next, planted at that door (one backend here): (a) at the
//                 crown's follow take: the take re-reads it under B's lock and takes nothing; (b) between the ask's read and its card
//                 upsert (B not following): the upsert leaves the No, no card is listed. tests/tally-party-race.mjs R5 races (b) on PG 17.
//   The races (a leave or an answer at the leader's take) need two backends: tests/tally-party-race.mjs, PostgreSQL 17.
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, rmSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';
import { caseMiss, caseVerdict, harnessFail } from './_mutant-verdict.mjs';

const CELLAR = 'cellar_giant_rats';
const idem = () => crypto.randomUUID();

/* The bodies 1182-tally-decline-remembered.sql restates, and the SEC-S84 lines (Security 2026-12-07) the mutants below take out. */
const ASK_PARTY_FN = 'public.hr_tally_ask_party(uuid,integer,text)';
const TAKE_FN = 'public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)';
const RECHECK = "  if not p_wait and exists (select 1 from public.hero_tally_asks d where d.user_id = p_user and d.slot = p_slot and d.task_id = p_task\n"
  + "                              and d.declined_at > now() - interval '24 hours') then\n    return jsonb_build_object('ok', false, 'error', 'declined'); end if;\n";
const UPSERT_GUARDED = 'reason = excluded.reason, at = now()\n          where a.declined_at is null;';
const UPSERT_UNGUARDED = 'reason = excluded.reason, at = now(),\n              declined_at = null;';

export const MUTANTS = {
  no_ask: { arm: 'TP-1', why: 'a take asks nobody in the party',
    db: ['public.hr_tally_accept(integer,text,text,uuid)', '  perform public.hr_tally_ask_party(v_uid, p_slot, p_task);\n', ''] },
  follow_ignored: { arm: 'TP-2', why: 'the auto-accept setting is never read: a follower is only asked',
    db: ['public.hr_tally_ask_party(uuid,integer,text)', 'f.leader_choices)) then', 'f.leader_choices and false)) then'] },
  follow_anyone: { arm: 'TP-4', why: 'a follower takes any party member\'s task, not only the leader\'s',
    db: ['public.hr_tally_ask_party(uuid,integer,text)', 'or (v_is_lead and exists', 'or (exists'] },
  /* (since 1182-tally-decline-remembered.sql No thanks keeps the row as a tombstone: the defect is a No that marks nothing) */
  decline_keeps: { arm: 'TP-3', why: 'No thanks leaves the card standing',
    db: ['public.hr_tally_ask_answer(integer,uuid,boolean,uuid)', "    update public.hero_tally_asks set declined_at = now() where id = p_ask;\n    v_r := jsonb_build_object('ok', true, 'task', v_a.task_id, 'declined', true);",
      "    v_r := jsonb_build_object('ok', true, 'task', v_a.task_id, 'declined', true);"] },
  tombstone_listed: { arm: 'TP-3', why: 'the section lists a card the hero said No thanks to',
    db: ['public.hr_tally_party_view(uuid,integer)', 'where a.user_id = p_user and a.slot = p_slot and a.declined_at is null', 'where a.user_id = p_user and a.slot = p_slot'] },
  declined_answerable: { arm: 'TP-3', why: 'a declined card can still be taken (its Take lands)',
    db: ['public.hr_tally_ask_answer(integer,uuid,boolean,uuid)', 'if not found or v_a.declined_at is not null then', 'if not found then'] },
  /* SEC-S84: the No is held three ways (the ask's read, the follow take's re-read under the follower's lock, the card upsert's guard), so
     "forgotten" plants all three; each alone is TP-12's (the upsert's also tests/tally-party-race.mjs R5 on PostgreSQL 17) */
  decline_forgotten: { arm: 'TP-9', why: 'a No thanks is forgotten: the next take of the task asks again, and the crown\'s lands on a follower',
    dbs: [[ASK_PARTY_FN, "      continue when exists (select 1 from public.hero_tally_asks d where d.user_id = v_m.user_id and d.slot = v_m.slot and d.task_id = p_task\n                              and d.declined_at > now() - interval '24 hours');\n", ''],
      [TAKE_FN, RECHECK, ''], [ASK_PARTY_FN, UPSERT_GUARDED, UPSERT_UNGUARDED]] },
  decline_forever: { arm: 'TP-9', why: 'a No thanks stands for good: neither swept nor bounded by the day',
    dbs: [[ASK_PARTY_FN, "and d.declined_at > now() - interval '24 hours');", 'and d.declined_at is not null);'],
      [ASK_PARTY_FN, "else a.declined_at <= now() - interval '24 hours' end;", 'else false end;']] },
  tombstone_dies_with_party: { arm: 'TP-11', why: 'a No dies with the party it was said in: the sweep drops it once the hero leaves',
    db: [ASK_PARTY_FN, "         and case when a.declined_at is null then not public.hr_tally_ask_live(a.party_id, a.user_id, a.slot, a.from_user, a.from_slot, a.at)\n                  else a.declined_at <= now() - interval '24 hours' end;",
      '         and not public.hr_tally_ask_live(a.party_id, a.user_id, a.slot, a.from_user, a.from_slot, a.at);'] },
  no_scoped_to_party: { arm: 'TP-11', why: 'a No counts only in the party it was said in (the ask, the take\'s re-read and the upsert guard each read it by party)',
    dbs: [[ASK_PARTY_FN, "and d.declined_at > now() - interval '24 hours');", "and d.declined_at > now() - interval '24 hours' and d.party_id = v_party);"],
      [TAKE_FN, "and d.declined_at > now() - interval '24 hours') then", "and d.declined_at > now() - interval '24 hours' and d.party_id = (p_by->>'party')::uuid) then"],
      [ASK_PARTY_FN, '          where a.declined_at is null;', '          where a.declined_at is null or a.party_id is distinct from v_party;']] },
  take_no_recheck: { arm: 'TP-12', why: 'the follow take never re-reads the No under the follower\'s lock: a No that lands after the ask\'s read is taken over',
    db: [TAKE_FN, RECHECK, ''] },
  upsert_unguarded: { arm: 'TP-12', why: 'the re-ask\'s upsert writes over the card unguarded (1182 as first written): a No that lands mid-ask is erased, the card listed again',
    db: [ASK_PARTY_FN, UPSERT_GUARDED, UPSERT_UNGUARDED] },
  card_no_box: { arm: 'TP-10', why: 'the card does not offer "Auto-accept the party leader\'s choices"',
    js: ['src/shell/widgets/alerts.js', [['return { shown: !!party,', 'return { shown: false,']]] },
  box_not_server: { arm: 'TP-10', why: 'the card\'s box reads a copy on the line, not the server\'s section',
    js: ['src/shell/widgets/alerts.js', [['checked: !!party && party.follow,', 'checked: !!a.follow,']]] },
  box_inverted: { arm: 'TP-10', why: 'ticking the box asks the server for the opposite',
    js: ['src/shell/widgets/alerts.js', [['try { r = await setFollow(ctx.account, cs, on); }', 'try { r = await setFollow(ctx.account, cs, !on); }']]] },
  box_takes_card: { arm: 'TP-10', why: 'the setting\'s answer takes the card away before the hero answered it',
    js: ['src/shell/widgets/alerts.js', [["    ctx.alerts.mark(a.key, false, r.ok ? '' : refusalWords(r.error));\n    renderAlerts.patch(el, ctx);\n    return;\n  }\n  if ((action",
      "    if (r.ok) ctx.alerts.dismiss(a.key);\n    ctx.alerts.mark(a.key, false, r.ok ? '' : refusalWords(r.error));\n    renderAlerts.patch(el, ctx);\n    return;\n  }\n  if ((action"]]] },
  party_change_kept: { arm: 'TP-5', why: 'a card outlives the party it was asked in',
    db: ['public.hr_tally_ask_live(uuid,uuid,integer,uuid,integer,timestamp with time zone)', "and exists (select 1 from public.hunt_party_members m where m.party_id = p_party and m.user_id = p_from_user and m.slot = p_from_slot)", ''] },
  any_card: { arm: 'TP-6', why: 'a hero answers another hero\'s card',
    db: ['public.hr_tally_ask_answer(integer,uuid,boolean,uuid)', 'where a.id = p_ask and a.user_id = v_uid and a.slot = p_slot for update', 'where a.id = p_ask for update'] },
  reader_drops: { arm: 'TP-1', why: 'the client reader drops the cards',
    js: ['src/session/tally-party.js', [['.slice(0, 6)', '.slice(0, 0)']]] },
  follow_lead_of: { arm: 'TP-7', why: 'the follower follows hr_party_lead_of (an own party\'s default: a guest who out-levels the crown), not the crown',
    db: ['public.hr_tally_ask_party(uuid,integer,text)',
      'select p.leader_user = p_user and p.leader_slot = p_slot into v_is_lead from public.hunt_parties p where p.id = v_party;',
      'select l.user_id = p_user and l.slot = p_slot into v_is_lead from public.hr_party_lead_of(v_party) l;'] },
  follow_unsigned: { arm: 'TP-2', why: 'the follower\'s journal row does not say whose take landed on it',
    db: ['public.hr_tally_take(uuid,integer,text,text,boolean,text,jsonb)', "\n    || coalesce(p_by, '{}'::jsonb));", ');'] },
  held_card_shown: { arm: 'TP-8', why: 'a card is listed for a task the hero already holds (its Take can only be refused already_held)',
    db: ['public.hr_tally_party_view(uuid,integer)',
      '\n           and not exists (select 1 from public.hero_tally_tasks t where t.user_id = a.user_id and t.slot = a.slot and t.task_id = a.task_id)', ''] },
};

async function q(db, sql, p) { return (await db.query(sql, p)).rows; }
async function one(db, sql, p) { const r = await q(db, sql, p); return r[0] ? Object.values(r[0])[0] : undefined; }
const asUser = (db, uid) => db.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
async function rpc(db, uid, sql, p) { await asUser(db, uid); await db.query('delete from public.hr_rate_counters'); const r = await one(db, sql, p); await asUser(db, ''); return r; }
const take = (db, uid, task) => rpc(db, uid, 'select public.hr_tally_accept(0, $1, null, $2::uuid)', [task, idem()]);
const answer = (db, uid, ask, yes) => rpc(db, uid, 'select public.hr_tally_ask_answer(0, $1::uuid, $2, $3::uuid)', [ask, yes, idem()]);
const follow = (db, uid, on) => rpc(db, uid, 'select public.hr_party_follow_set(0, $1, $2::uuid)', [on, idem()]);
const holds = async (db, uid, task) => !!(await one(db, 'select exists (select 1 from public.hero_tally_tasks where user_id = $1 and slot = 0 and task_id = $2)', [uid, task]));
const section = (db, uid) => one(db, "select public.hr_state_of($1::uuid, 0)->'tally_party'", [uid]);
const asks = async (db, uid) => ((await section(db, uid)) || {}).asks || [];

/* A party of three in town, opened by A (A wears the crown: no pin, which no verb sets on a party with another account's hero), every
   hero with an armor weight chosen. */
async function party(db, M, H) {
  const [A, B, C] = H.UIDS;
  for (const u of [A, B, C]) {
    await H.character(db, M, u, { inv: {} });
    await db.query("insert into public.hero_tally (user_id, slot, weight) values ($1, 0, 'light') on conflict (user_id, slot) do update set weight = 'light'", [u]);
  }
  const p = await one(db, 'select public.hr_party_open($1::uuid, 0)::text', [A]);
  await db.query('select public.hr_party_seat_into($1::uuid, $2::uuid, 0)', [p, B]);
  await db.query('select public.hr_party_seat_into($1::uuid, $2::uuid, 0)', [p, C]);
  const f = await follow(db, B, true);
  if (!f || f.ok !== true || !f.envelope || !f.envelope.tally_party || f.envelope.tally_party.follow !== true) throw new Error('follow_set refused: ' + JSON.stringify(f));
  const task2 = await one(db, `select t.task_id from public.hr_tally_tasks t join public.hr_hunt_grounds g on g.hunt_id = t.hunt_id
    where t.task_id <> $1 and g.ends_at_level is null order by t.ord limit 1`, [CELLAR]);
  return { A, B, C, party: p, task2 };
}

const ARMS = {
  'TP-1': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    const r = await take(db, P.A, CELLAR);
    if (!r || r.ok !== true) return ['CONTROL: the leader\'s take answered ' + JSON.stringify(r)];
    const cards = await asks(db, P.C);
    if (cards.length !== 1 || cards[0].task !== CELLAR || cards[0].reason !== null) out.push('C\'s envelope reads ' + JSON.stringify(cards));
    if ((await asks(db, P.A)).length) out.push('the taker was asked about its own task');
    if (await holds(db, P.C, CELLAR)) out.push('C holds the task before it answered');
    /* the client reader and the alert's words, over the real section */
    const sec = await section(db, P.C);
    const parsed = X.R.parseTallyParty(sec);
    if (!parsed || parsed.asks.length !== 1 || parsed.asks[0].id !== cards[0]?.id || parsed.follow !== false) out.push('the reader yields ' + JSON.stringify(parsed));
    const cs = { read: (k) => (k === 'tally_party' ? sec : undefined) };
    if (!X.R.tallyPartyOf(cs) || X.R.tallyPartyOf(cs).asks.length !== 1) out.push('tallyPartyOf reads nothing from the record');
    if (cards[0]) {
      const a = await answer(db, P.C, cards[0].id, true);
      if (!a || a.ok !== true || !(await holds(db, P.C, CELLAR)) || (await asks(db, P.C)).length) out.push('C\'s Take answered ' + JSON.stringify(a));
    }
    return out;
  },
  'TP-2': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    const r = await take(db, P.A, CELLAR);
    if (!r || r.ok !== true) return ['CONTROL: the leader\'s take answered ' + JSON.stringify(r)];
    if (!(await holds(db, P.B, CELLAR))) out.push('the follower does not hold the leader\'s task (browser closed, no call of its own)');
    if ((await asks(db, P.B)).length) out.push('the follower got a card as well');
    const meta = await one(db, 'select meta from public.player_ledger where user_id = $1 and intent = $2', [P.B, 'tally_accept:' + CELLAR]);
    if (!meta || meta.via !== 'follow') out.push('the follower\'s take is journalled ' + JSON.stringify(meta));
    /* SEC-TALLY: whose take it was, in the follower's own row (a write onto another account's hero is attributable and reversible) */
    else if (meta.by_user !== P.A || meta.by_slot !== 0 || meta.party !== P.party) out.push('the follower\'s journal row does not name the leader and the party: ' + JSON.stringify(meta));
    /* a follower who cannot take it now gets the card with the reason (here: no armor weight chosen yet) */
    if (P.task2) {
      await db.query('update public.hero_tally set weight = null where user_id = $1', [P.B]);
      const r2 = await take(db, P.A, P.task2);
      if (!r2 || r2.ok !== true) out.push('CONTROL: the leader\'s second take answered ' + JSON.stringify(r2));
      const c = (await asks(db, P.B)).find((a) => a.task === P.task2);
      if (await holds(db, P.B, P.task2) || !c || c.reason !== 'weight_needed') out.push('a follower who could not take it reads ' + JSON.stringify(c));
    }
    return out;
  },
  'TP-3': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    await take(db, P.A, CELLAR);
    const card = (await asks(db, P.C))[0];
    if (!card) return ['CONTROL: no card for C'];
    const d = await answer(db, P.C, card.id, false);
    if (!d || d.ok !== true || d.declined !== true) out.push('No thanks answered ' + JSON.stringify(d));
    if ((await asks(db, P.C)).length) out.push('the card stands after No thanks');
    if (await holds(db, P.C, CELLAR)) out.push('No thanks took the task');
    const again = await answer(db, P.C, card.id, true);
    if (!again || again.error !== 'ask_gone') out.push('a declined card answered ' + JSON.stringify(again));
    return out;
  },
  'TP-4': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    if (!P.task2) return ['CONTROL: no second task'];
    const r = await take(db, P.C, P.task2);
    if (!r || r.ok !== true) return ['CONTROL: C\'s take answered ' + JSON.stringify(r)];
    if (await holds(db, P.B, P.task2)) out.push('the follower took a non-leader\'s task');
    if (!(await asks(db, P.B)).some((a) => a.task === P.task2)) out.push('the follower was not asked about a non-leader\'s task');
    if (!(await asks(db, P.A)).some((a) => a.task === P.task2)) out.push('the leader was not asked about a non-leader\'s task');
    return out;
  },
  'TP-5': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    await take(db, P.A, CELLAR);
    const card = (await asks(db, P.C))[0];
    if (!card) return ['CONTROL: no card for C'];
    await db.query('delete from public.hunt_party_members where party_id = $1 and user_id = $2', [P.party, P.A]);
    if ((await asks(db, P.C)).length) out.push('the card outlived the party change');
    const a = await answer(db, P.C, card.id, true);
    if (!a || a.error !== 'ask_gone') out.push('a card from a changed party answered ' + JSON.stringify(a));
    if (await holds(db, P.C, CELLAR)) out.push('a card from a changed party was taken');
    return out;
  },
  'TP-6': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    await take(db, P.A, CELLAR);
    const card = (await asks(db, P.C))[0];
    if (!card) return ['CONTROL: no card for C'];
    const a = await answer(db, P.A, card.id, false);
    if (!a || a.error !== 'ask_gone') out.push('another hero answered C\'s card: ' + JSON.stringify(a));
    if (!(await asks(db, P.C)).length) out.push('another hero\'s answer took C\'s card away');
    for (const t of ['hero_tally_asks', 'hero_party_follow']) {
      const w = await one(db, "select has_table_privilege('authenticated', $1, 'insert') or has_table_privilege('authenticated', $1, 'update') or has_table_privilege('anon', $1, 'select')", ['public.' + t]);
      if (w) out.push('a client role may write or read ' + t);
    }
    return out;
  },
  'TP-7': async (db, M, X) => {
    const out = [];
    const P = await doorParty(db, M, X.H);
    if (!P.task2) return ['CONTROL: no second task'];
    /* the guest out-levels the crown: hr_party_lead_of (an own party's default) names C, the window still crowns A */
    await db.query('update public.player_state set level_xp = $2 where user_id = $1 and slot = 0', [P.C, M.XP.charXpForLevel(4)]);
    const crown = (await q(db, 'select leader_user, leader_slot, lead_pin_user from public.hunt_parties where id = $1', [P.party]))[0];
    const leadOf = await one(db, 'select l.user_id::text from public.hr_party_lead_of($1::uuid) l', [P.party]);
    if (!crown || crown.leader_user !== P.A || crown.lead_pin_user !== null || leadOf !== P.C) {
      return ['CONTROL: the party is not crowned A with hr_party_lead_of naming the guest C: ' + JSON.stringify({ crown, leadOf })];
    }
    const view = await rpc(db, P.B, 'select public.hr_hunt_party_view($1::uuid, 0)', [P.B]);
    const seatA = await one(db, 'select seat from public.hunt_party_members where party_id = $1 and user_id = $2', [P.party, P.A]);
    if (!view || view.leader_seat !== seatA) out.push('B\'s party window does not crown A: ' + JSON.stringify(view && { leader_seat: view.leader_seat, seatA }));
    /* the guest's take: B is asked, never taken */
    const rc = await take(db, P.C, CELLAR);
    if (!rc || rc.ok !== true) return out.concat('CONTROL: the guest\'s take answered ' + JSON.stringify(rc));
    if (await holds(db, P.B, CELLAR)) out.push('the follower took the task of a guest who is not the party\'s crowned leader');
    const card = (await asks(db, P.B)).find((a) => a.task === CELLAR);
    const cName = await one(db, 'select public.hr_character_name($1::uuid, 0)', [P.C]);
    if (!card || card.from !== String(cName).slice(0, 24)) out.push('the follower was not asked about the guest\'s task: ' + JSON.stringify(await asks(db, P.B)));
    /* the crown's take: it lands on B, and B's row says it was A's */
    const ra = await take(db, P.A, P.task2);
    if (!ra || ra.ok !== true) return out.concat('CONTROL: the crowned leader\'s take answered ' + JSON.stringify(ra));
    if (!(await holds(db, P.B, P.task2))) out.push('the follower did not take the crowned leader\'s task');
    const meta = await one(db, 'select meta from public.player_ledger where user_id = $1 and intent = $2', [P.B, 'tally_accept:' + P.task2]);
    if (!meta || meta.via !== 'follow' || meta.by_user !== P.A || meta.party !== P.party) out.push('the follower\'s row reads ' + JSON.stringify(meta));
    return out;
  },
  'TP-8': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    const r = await take(db, P.A, CELLAR);
    if (!r || r.ok !== true) return ['CONTROL: the leader\'s take answered ' + JSON.stringify(r)];
    if (!(await asks(db, P.C)).some((a) => a.task === CELLAR)) return ['CONTROL: C was not asked'];
    /* C then holds the Cellar task through the Start's entry take (GR-78), a door that never reads the cards */
    const hunt = await one(db, 'select hunt_id from public.hr_tally_tasks where task_id = $1', [CELLAR]);
    const got = await one(db, 'select public.hr_tally_take_on_entry($1::uuid, 0, $2)', [P.C, hunt]);
    if (got !== CELLAR || !(await holds(db, P.C, CELLAR))) return ['CONTROL: the entry take took ' + JSON.stringify(got)];
    const left = (await asks(db, P.C)).filter((a) => a.task === CELLAR);
    if (left.length) out.push('a card stands for a task the hero holds (its Take could only be refused already_held): ' + JSON.stringify(left));
    return out;
  },
  'TP-9': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    if (!P.task2) return ['CONTROL: no second task'];
    /* C (no crown) takes it: A and B get cards; B says No thanks */
    const rc = await take(db, P.C, P.task2);
    if (!rc || rc.ok !== true) return ['CONTROL: C\'s take answered ' + JSON.stringify(rc)];
    const cardB = (await asks(db, P.B)).find((a) => a.task === P.task2), cardA = (await asks(db, P.A)).find((a) => a.task === P.task2);
    if (!cardB || !cardA) return ['CONTROL: C\'s take did not ask A and B'];
    const d = await answer(db, P.B, cardB.id, false);
    if (!d || d.ok !== true || d.declined !== true) return ['CONTROL: No thanks answered ' + JSON.stringify(d)];
    /* the crown takes it from its own card: B follows the crown, but said no to this task */
    const ra = await answer(db, P.A, cardA.id, true);
    if (!ra || ra.ok !== true || !(await holds(db, P.A, P.task2))) return ['CONTROL: the crown\'s Take answered ' + JSON.stringify(ra)];
    if (await holds(db, P.B, P.task2)) out.push('the crown\'s take landed on a follower that said No thanks to that task');
    if ((await asks(db, P.B)).some((a) => a.task === P.task2)) out.push('the crown\'s take offered B a task B had just declined');
    /* C gives it up and takes it again: still no card for B */
    const drop = () => rpc(db, P.C, 'select public.hr_tally_drop(0, $1, $2::uuid)', [P.task2, idem()]);
    const again = async () => { const x = await drop(), y = await take(db, P.C, P.task2); return !!x && x.ok === true && !!y && y.ok === true; };
    if (!(await again())) return out.concat('CONTROL: C could not give the task up and take it again');
    if ((await asks(db, P.B)).some((a) => a.task === P.task2)) out.push('a member who took it again offered B a task B had declined');
    if (out.length) return out;
    /* a day on, the No is gone: the next take asks again */
    await db.query("update public.hero_tally_asks set declined_at = now() - interval '25 hours' where user_id = $1 and task_id = $2 and declined_at is not null", [P.B, P.task2]);
    if (!(await again())) return out.concat('CONTROL: C could not give the task up and take it a third time');
    if (!(await asks(db, P.B)).some((a) => a.task === P.task2)) out.push('a No thanks 25 hours old still kept the task from B');
    return out;
  },
  'TP-10': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    const r = await take(db, P.A, CELLAR);
    if (!r || r.ok !== true) return ['CONTROL: the leader\'s take answered ' + JSON.stringify(r)];
    let sec = await section(db, P.C);
    const card = sec && Array.isArray(sec.asks) ? sec.asks[0] : null;
    if (!card || sec.follow !== false) return ['CONTROL: C holds no card, or follows already: ' + JSON.stringify(sec)];
    /* C's hero as the shell holds it: the section it read, replaced by the envelope an answer carries */
    const cs = { slot: 0, status: 'open', read: (k) => (k === 'tally_party' ? sec : undefined),
      load: async (env) => { if (env && env.tally_party) sec = env.tally_party; } };
    const calls = [];
    const account = { server: { rpc: async (name, args) => {
      calls.push([name, args]);
      if (name !== 'hr_party_follow_set') return { ok: false, error: 'unexpected ' + name };
      return { ok: true, body: await rpc(db, P.C, 'select public.hr_party_follow_set($1, $2, $3::uuid)', [args.p_slot, args.p_on, args.p_idem]) };
    } } };
    const a = { key: 'tallyask:' + card.id, id: 'tallyask:' + card.id, kind: 'tallyask', action: 'tallytake', slot: 0, ask: card.id,
      text: 'card', button: 'Take', decline: 'No thanks', pending: false, msg: '' };
    const dismissed = [];
    const ctx = { account, peers: () => [cs], alerts: { list: () => (dismissed.includes(a.key) ? [] : [a]),
      mark: (k, p, m) => { if (k === a.key) { a.pending = p; a.msg = m || ''; } }, dismiss: (k) => { dismissed.push(k); } } };
    const before = X.W.followBox(ctx, a);
    if (!before.shown || before.checked !== false || !/Auto-accept the party leader/.test(before.label)) out.push('the card does not offer the setting as the server holds it: ' + JSON.stringify(before));
    if (X.W.followBox(ctx, { ...a, kind: 'invite', action: 'join' }).shown) out.push('a party invite offers the tally setting');
    /* the press: the box ticked on the card (the shell's click; its own repaint has no page here) */
    const keep = X.W.renderAlerts.patch;
    X.W.renderAlerts.patch = () => {};
    try { await X.W.renderAlerts.act(ctx, {}, 'alert-follow', { type: 'click' }, { getAttribute: () => a.key, checked: true }); } finally { X.W.renderAlerts.patch = keep; }
    const on = await one(db, 'select leader_choices from public.hero_party_follow where user_id = $1 and slot = 0', [P.C]);
    if (on !== true || calls.length !== 1 || calls[0][1].p_on !== true) out.push('ticking the card\'s box did not set the server\'s setting: ' + JSON.stringify({ on, calls }));
    const after = X.W.followBox(ctx, a);
    if (!after.shown || after.checked !== true) out.push('the box does not read the server\'s value from the answer\'s envelope: ' + JSON.stringify(after));
    if (dismissed.length || a.pending) out.push('the card went, or stayed off, once the setting changed: ' + JSON.stringify({ dismissed, pending: a.pending }));
    /* and it is the real setting: the leader's next take lands on C at once */
    if (P.task2) {
      const r2 = await take(db, P.A, P.task2);
      if (!r2 || r2.ok !== true) out.push('CONTROL: the leader\'s second take answered ' + JSON.stringify(r2));
      else if (!(await holds(db, P.C, P.task2))) out.push('after the card\'s box, the leader\'s next take did not land on C');
    }
    return out;
  },
  'TP-11': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    if (!P.task2) return ['CONTROL: no second task'];
    /* B (set to follow) says No thanks in P1, to a task C (no crown) took */
    const rc = await take(db, P.C, P.task2);
    const card = (await asks(db, P.B)).find((a) => a.task === P.task2);
    if (!rc || rc.ok !== true || !card) return ['CONTROL: C\'s take did not ask B: ' + JSON.stringify(rc)];
    const d = await answer(db, P.B, card.id, false);
    if (!d || d.ok !== true || d.declined !== true) return ['CONTROL: No thanks answered ' + JSON.stringify(d)];
    /* B leaves through its own door and sits in P2, whose crown D takes that task */
    const lv = await rpc(db, P.B, 'select public.hr_hunt_party_leave(0, $1::uuid)', [idem()]);
    if (!lv || lv.ok !== true) return ['CONTROL: B\'s Leave answered ' + JSON.stringify(lv)];
    const D = X.H.UIDS[3];
    await X.H.character(db, M, D, { inv: {} });
    await db.query("insert into public.hero_tally (user_id, slot, weight) values ($1, 0, 'light') on conflict (user_id, slot) do update set weight = 'light'", [D]);
    const p2 = await one(db, 'select public.hr_party_open($1::uuid, 0)::text', [D]);
    await db.query('select public.hr_party_seat_into($1::uuid, $2::uuid, 0)', [p2, P.B]);
    const seat = await one(db, 'select exists (select 1 from public.hunt_parties p join public.hunt_party_members m on m.party_id = p.id where p.id = $1 and p.leader_user = $2 and m.user_id = $3)', [p2, D, P.B]);
    if (!seat || p2 === P.party) return ['CONTROL: B does not sit in a new party crowned by D'];
    const rd = await take(db, D, P.task2);
    if (!rd || rd.ok !== true) return ['CONTROL: D\'s take answered ' + JSON.stringify(rd)];
    if (await holds(db, P.B, P.task2)) out.push('B\'s No in its old party did not hold in the new one: the new crown\'s take landed on B');
    if ((await asks(db, P.B)).some((a) => a.task === P.task2)) out.push('B\'s No in its old party did not hold in the new one: B was asked again');
    const tomb = await one(db, 'select declined_at is not null from public.hero_tally_asks where user_id = $1 and slot = 0 and task_id = $2', [P.B, P.task2]);
    if (tomb !== true) out.push('B\'s No did not survive the party hop (its tombstone reads ' + JSON.stringify(tomb) + ')');
    return out;
  },
  'TP-12': async (db, M, X) => {
    const out = [];
    const P = await party(db, M, X.H);
    if (!P.task2) return ['CONTROL: no second task'];
    /* A No that commits between the ask's read and what the ask does next, planted at that door (one backend here; R5 races the upsert's
       half on PostgreSQL 17): the hook writes B's No when the named door opens for B and the task. */
    await db.exec(await hooked(db, TAKE_FN, "coalesce(p_via, '') = 'follow' and p_user::text = current_setting('probe.b', true) and p_task = current_setting('probe.task', true) and current_setting('probe.door', true) = 'take'"));
    await db.exec(await hooked(db, 'public.hr_tally_blocker(uuid,integer,text,text,boolean)', "p_user::text = current_setting('probe.b', true) and p_task = current_setting('probe.task', true) and current_setting('probe.door', true) = 'blocker'"));
    const door = (task, at) => db.query("select set_config('probe.b', $1, true), set_config('probe.task', $2, true), set_config('probe.door', $3, true)", [P.B, task, at]);
    /* (a) B follows the crown: C takes the Cellar task, then the crown takes it from its card; B's No lands at the follow take's door */
    if ((await take(db, P.C, CELLAR)).ok !== true) return ['CONTROL: C\'s take was refused'];
    const cardA = (await asks(db, P.A)).find((a) => a.task === CELLAR);
    if (!cardA || !(await asks(db, P.B)).some((a) => a.task === CELLAR)) return ['CONTROL: C\'s take did not ask A and B'];
    await door(CELLAR, 'take');
    const ra = await answer(db, P.A, cardA.id, true);
    await door('', '');
    if (!ra || ra.ok !== true) return ['CONTROL: the crown\'s Take answered ' + JSON.stringify(ra)];
    if (await holds(db, P.B, CELLAR)) out.push('THE FOLLOW TAKE OVER A NO: a No that landed before the take\'s lock was taken over (no re-read under the follower\'s lock)');
    if ((await one(db, 'select declined_at is not null from public.hero_tally_asks where user_id = $1 and task_id = $2', [P.B, CELLAR])) !== true) out.push('B\'s No at the take\'s door is gone');
    /* (b) B asked, not following: C takes the second task, the crown takes it from its card; B's No lands between the ask's read and its upsert */
    const off = await follow(db, P.B, false);
    if (!off || off.ok !== true) return out.concat('CONTROL: follow off answered ' + JSON.stringify(off));
    if ((await take(db, P.C, P.task2)).ok !== true) return out.concat('CONTROL: C\'s second take was refused');
    const cardA2 = (await asks(db, P.A)).find((a) => a.task === P.task2);
    if (!cardA2 || !(await asks(db, P.B)).some((a) => a.task === P.task2)) return out.concat('CONTROL: C\'s second take did not ask A and B');
    await door(P.task2, 'blocker');
    const ra2 = await answer(db, P.A, cardA2.id, true);
    await door('', '');
    if (!ra2 || ra2.ok !== true) return out.concat('CONTROL: the crown\'s second Take answered ' + JSON.stringify(ra2));
    if ((await one(db, 'select declined_at is not null from public.hero_tally_asks where user_id = $1 and task_id = $2', [P.B, P.task2])) !== true
        || (await asks(db, P.B)).some((a) => a.task === P.task2)) out.push('THE RE-ASK OVER A NO: a No that landed mid-ask was written over, and the card is listed again');
    return out;
  },
};

/* `fn` with a statement in front of its body that writes the probe hero's No when `cond` holds (the door a concurrent No would land at);
   CREATE OR REPLACE keeps the OID, so every caller reaches the hooked body. A STABLE body goes VOLATILE (it now writes). Rolled back with the arm. */
async function hooked(db, fn, cond) {
  let def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).split(String.fromCharCode(13)).join('');
  def = def.replace(/\n STABLE\b/, '\n VOLATILE');
  const at = def.indexOf('\nbegin\n');
  if (at < 0) throw Object.assign(new Error('HARNESS: no begin in ' + fn), { harness: true });
  return def.slice(0, at) + '\nbegin\n  if ' + cond + ' then\n    update public.hero_tally_asks set declined_at = now() where user_id = p_user and slot = p_slot and task_id = p_task;\n  end if;\n' + def.slice(at + 7);
}

/* A party built through the real doors (2026-10-28-party-flow.sql, 1059-no-party-finder.sql): A invites B and C by account, each
   accepts; A opened it, so A wears the crown; nobody pins (hr_party_lead_set refuses a party with another account's hero). */
async function doorParty(db, M, H) {
  const [A, B, C] = H.UIDS;
  for (const u of [A, B, C]) {
    await H.character(db, M, u, { inv: {} });
    await db.query("insert into public.hero_tally (user_id, slot, weight) values ($1, 0, 'light') on conflict (user_id, slot) do update set weight = 'light'", [u]);
  }
  for (const u of [B, C]) {
    const inv = await rpc(db, A, 'select public.hr_hunt_party_invite_player(0, $1::uuid, 0, $2::uuid)', [u, idem()]);
    if (!inv || inv.ok !== true) throw new Error('invite refused: ' + JSON.stringify(inv));
    const p = await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)::text', [A]);
    const iid = await one(db, 'select id::text from public.hunt_party_invites where to_user = $1 and to_slot = 0 and party_id = $2', [u, p]);
    const acc = await rpc(db, u, 'select public.hr_hunt_party_accept(0, $1::uuid, $2::uuid)', [iid, idem()]);
    if (!acc || acc.ok !== true) throw new Error('accept refused: ' + JSON.stringify(acc));
  }
  const f = await follow(db, B, true);
  if (!f || f.ok !== true) throw new Error('follow_set refused: ' + JSON.stringify(f));
  const task2 = await one(db, `select t.task_id from public.hr_tally_tasks t join public.hr_hunt_grounds g on g.hunt_id = t.hunt_id
    where t.task_id <> $1 and g.ends_at_level is null order by t.ord limit 1`, [CELLAR]);
  return { A, B, C, party: await one(db, 'select public.hr_hunt_party_of($1::uuid, 0)::text', [A]), task2 };
}

async function runArm(db, M, X, id, mutant) {
  await db.query('begin');
  try {
    /* `db` one [fn, find, repl]; `dbs` several, applied in order (a defect that needs two edits to be whole) */
    for (const [fn, find, repl] of mutant ? (mutant.dbs || (mutant.db ? [mutant.db] : [])) : []) {
      let def = String(await one(db, 'select pg_get_functiondef($1::regprocedure)', [fn])).split(String.fromCharCode(13)).join('');
      if (def.split(find).length !== 2) throw Object.assign(new Error(`mutant anchor not found once in ${fn}: ${find.slice(0, 80)}`), { harness: true });
      await db.exec(def.replace(find, () => repl));
    }
    return await ARMS[id](db, M, X);
  } finally { await db.query('rollback'); }
}

async function main() {
  const { bootReplay } = await import('./schema-replay.mjs');
  const { HARNESS: H } = await import('./hunt-sessions-settle.mjs');
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(1); }
  const M = await H.loadEdge(H.ROOT);
  const reader = async (root) => import(pathToFileURL(join(root, 'src', 'session', 'tally-party.js')).href);
  /* the alert line's widget (src/shell/widgets/alerts.js): the card's box, TP-10 */
  const widget = async (root) => import(pathToFileURL(join(root, 'src', 'shell', 'widgets', 'alerts.js')).href);
  const X = { H, R: await reader(H.ROOT), W: await widget(H.ROOT) };
  const pick = (process.argv.find((a) => a.startsWith('--mutate=')) || '').slice(9);
  const selftest = process.argv.includes('--selftest') || process.argv.includes('--mutate') || !!pick;
  if (!selftest) {
    let bad = 0, harness = 0;
    for (const id of Object.keys(ARMS)) {
      try {
        const p = await runArm(db, M, X, id, null);
        if (p.length) { bad++; for (const m of p) console.error(`✗ ${id}: ${m}`); } else console.log(`✓ ${id}`);
      } catch (e) { harness++; console.error(`✗ ${id}: ${harnessFail('the arm', e)}`); }
    }
    console.log(bad || harness ? `tally-party: ${bad} arm(s) red, ${harness} HARNESS` : `tally-party: all ${Object.keys(ARMS).length} arms green`);
    process.exit(harness ? 2 : bad ? 1 : 0);
  }
  if (pick && !MUTANTS[pick]) { console.error('unknown mutant ' + pick); process.exit(2); }
  let missed = 0;
  const ids = pick ? [pick] : Object.keys(MUTANTS);
  for (const id of ids) {
    const m = MUTANTS[id];
    /* judged by tests/_mutant-verdict.mjs: a catch is the arm's own red line; a throw or a CONTROL line (the arm never measured) is HARNESS */
    const v = await caseVerdict(async () => {
      let p;
      if (m.js) {
        const dir = mkdtempSync(join(tmpdir(), 'hr-tp-'));
        try {
          cpSync(join(H.ROOT, 'src'), join(dir, 'src'), { recursive: true, filter: (s) => !/\.(png|webp|jpg|ogg|mp3)$/.test(s) });
          const f = join(dir, m.js[0]);
          let src = readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
          for (const [find, repl] of m.js[1]) {
            if (src.split(find).length !== 2) throw Object.assign(new Error('js mutant anchor not found once: ' + find), { harness: true });
            src = src.replace(find, () => repl);
          }
          writeFileSync(f, src);
          p = await runArm(db, M, { ...X, R: await reader(dir), W: await widget(dir) }, m.arm, null);
        } finally { rmSync(dir, { recursive: true, force: true }); }
      } else p = await runArm(db, M, X, m.arm, m);
      return p.map((x) => (/^CONTROL:/.test(x) ? 'HARNESS ' + x : x));
    }, m.arm);
    const miss = caseMiss(id + ': ' + m.why, m.arm, v);
    if (miss) { console.error('✗ ' + miss); missed++; } else console.log(`✓ ${m.arm} goes red on ${id}: ${m.why}`);
  }
  console.log(missed ? `tally-party --selftest: ${missed} of ${ids.length} mutant(s) not caught` : `tally-party --selftest: all ${ids.length} mutants killed`);
  process.exit(missed ? 1 : 0);
}

if (isMain(import.meta.url)) main();
