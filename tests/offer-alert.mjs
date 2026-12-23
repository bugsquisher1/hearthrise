#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/offer-alert.mjs — A TRADE OFFER SAYS IT ARRIVED (the designer, .claude/coordination/CONFLICTS.md 2026-11-29 (9);
//   supabase/migrations/1095-offer-nudge.sql on 1091-social-nudge.sql's sender; CLAUDE.md §1, §6).
//
//   node tests/offer-alert.mjs            the arms (the replayed chain, the real client modules)
//   node tests/offer-alert.mjs --mutate   every planted defect must turn an arm red (--mutant=<part of a name>)
//
// ci-step: db-replay | A trade offer reaches the friend's open screen at once, never the seller's, and says one line
// ci-run: node tests/offer-alert.mjs
// ci-run: node tools/mutant-gate.mjs node tests/offer-alert.mjs --mutate
//
// mutant-anchors: supabase/migrations/1095-offer-nudge.sql src/shell/offer-watch.js src/social/social-session.js src/session/offer-view.js src/session/offer-intents.js src/shell/windows/market/state.js src/shell/widgets/alerts.js
//
// THE FIXTURE (each arm in its own transaction, rolled back): A the seller and B the friend, both online, C a friend whose game is
// closed; the market on at Level 1; A's Storage holds a tradeable good; the push transport as Supabase has it (realtime.send writes
// realtime.messages; the replay has none). Every server call goes the way the game sends it: an offer and a decline as the
// signed-in player (role authenticated, the JWT's sub), a cancel as the engine (hr_engine, the verb market_cancel's seam).
//   OA-PUSH  THE SERVER. A's offer is ONE { t:'social' } on B's private inbox under event 'social', nothing else in it, and none on
//            A's; an offer to C, a listing on the open book and its cancel push nothing; B's decline reaches A, never B; A's cancel
//            reaches B; the two triggers call 1091's sender only for a reserved row (WHEN reserved_for is not null)
//   OA-LINE  THE CLIENT, end to end on B: the rows the server wrote on B's inbox are handed to B's real SocialSession as its inbox
//            nudges; the real offer watch (src/shell/offer-watch.js) and the real alert centre answer. An offer made while B's game
//            was closed is said when B's hero opens (the page mounts its watchers first), and goes with its cancel. One burst of three nudges reads
//            hr_offer_view ONCE; bursts while a read is out read once more, not once each; the line is "<A's server name> offered you
//            2 <item>" with Open Trade, and the Trade tab's rows (state.js offersView) hold the same offer; a second offer is its own
//            line; A's cancel takes its line away at the next read; Open Trade opens the Market on its Trade tab
//            (widgets/alerts.js); an opening asked for the Trade tab reads the offers (state.js patchReads)
//   OA-VIEW  THE ONE VIEW (src/session/offer-view.js, fed by offer-intents.js readOffers): an answer to an older read never
//            replaces a newer one on screen
// Exit: 0 green · 1 red · 2 harness.
//
// ── WHAT IT CANNOT PROVE ────────────────────────────────────────────────
// The socket: realtime.messages is Supabase's broadcast-from-database table, and whether a committed row reaches an open browser is
// the platform's (src/social/realtime.js and its RT tests in tests/chat-social.mjs hold the client's half of the join). PGlite is one
// backend, so concurrent verbs are played in sequence. The line's look is the visual gate's.
// ════════════════════════════════════════════════════════════════════════
import { readFile, writeFile, mkdtemp, cp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { bootReplay, closeReplays, ROOT } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';

const A = '000000c0-0000-4000-a000-0000a1e70001';
const B = '000000c0-0000-4000-a000-0000a1e70002';
const C = '000000c0-0000-4000-a000-0000a1e70003';
const MIG = 'supabase/migrations/1095-offer-nudge.sql';

/* ── THE MUTATION CATALOGUE: `sql` is planted inside the arm's transaction before it runs; `patches` [file, find, replace] go into
      a temp copy of src/. Each names the arms that must catch it. ── */
const TRG_BODY = (body) => `create or replace function public.hr_offer_nudge_trg() returns trigger language plpgsql security definer
  set search_path = public, pg_catalog as $fn$ begin ${body} return null; end $fn$`;
const MUTANTS = {
  no_arrival_push: { arms: ['OA-PUSH', 'OA-LINE'], why: 'an offer pushes nothing: the friend learns of it only by opening the Trade tab (the bug)',
    sql: 'drop trigger hr_offer_nudge_arrive on public.market_listings' },
  no_leaving_push: { arms: ['OA-PUSH', 'OA-LINE'], why: 'a decline, a cancel or the sweep pushes nothing: the line stands over an offer that is gone',
    sql: 'drop trigger hr_offer_nudge_leave on public.market_listings' },
  push_carries_the_offer: { arms: ['OA-PUSH'], why: 'the push carries the offer itself (item, count, seller) instead of "read yourself"',
    sql: TRG_BODY(`if tg_op = 'INSERT' then perform realtime.send(jsonb_build_object('t', 'social', 'item', new.item_id, 'qty', new.qty,
      'from', new.user_id), 'social', public.hr_chat_inbox_topic(new.reserved_for), true); end if;`) },
  push_skips_the_rules: { arms: ['OA-PUSH'], why: 'the trigger sends past 1091\'s rules (a closed game, a block) instead of through hr_social_nudge',
    sql: TRG_BODY(`if tg_op = 'INSERT' then perform realtime.send(jsonb_build_object('t', 'social'), 'social',
      public.hr_chat_inbox_topic(new.reserved_for), true); end if;`) },
  open_book_calls_the_trigger: { arms: ['OA-PUSH'], why: 'every listing of the open book calls the trigger function (cost on the busiest market table)',
    sql: `create or replace trigger hr_offer_nudge_arrive after insert on public.market_listings for each row
      execute function public.hr_offer_nudge_trg()` },
  no_read_when_a_hero_opens: { arms: ['OA-LINE'], why: 'an offer made while the game was closed is never said (no read when a hero opens)',
    patches: [['src/shell/offer-watch.js', "  const offAccount = account.subscribe((why) => { if (!opened && why === 'opened') { opened = true; if (!offersNow(account)) read(); } });", '  const offAccount = () => {};']] },
  watch_never_hears: { arms: ['OA-LINE'], why: 'the offer watch does not answer the inbox nudge (the line waits for a reload)',
    patches: [['src/shell/offer-watch.js', "social && typeof social.onNudge === 'function' ? social.onNudge(read) : () => {};", '() => {};']] },
  session_keeps_the_burst: { arms: ['OA-LINE'], why: 'the social session answers its nudge alone and hands the burst to nobody',
    patches: [['src/social/social-session.js', "      for (const fn of Array.from(this._nudgeFns)) { try { fn(); } catch (e) { console.error('[social] a nudge listener failed', e); } }\n", '']] },
  watch_reads_every_nudge: { arms: ['OA-LINE'], why: 'a read while one is out is another read, not one more after it',
    patches: [['src/shell/offer-watch.js', '    if (busy) { again = true; return; }\n', '']] },
  line_outlives_offer: { arms: ['OA-LINE'], why: 'a line stays after its offer was canceled, declined or taken',
    patches: [['src/shell/offer-watch.js', "    for (const a of alerts.list()) if (a.kind === 'offer' && !(a.offers || []).some((id) => listed.has(id))) alerts.dismiss(a.key);\n", '']] },
  line_forgets_told: { arms: ['OA-LINE'], why: 'an offer already said is counted again with the next one ("2 trade offers" for one new)',
    patches: [['src/shell/offer-watch.js', '    for (const o of fresh) told.add(o.id);\n', '']] },
  view_not_kept: { arms: ['OA-LINE'], why: 'the answer is not the account\'s view: the line names an offer the Trade tab does not list',
    patches: [['src/session/offer-view.js', '  view.body = body;\n', '']] },
  older_view_wins: { arms: ['OA-VIEW'], why: 'an answer to an older read replaces a newer one on screen',
    patches: [['src/session/offer-view.js', '  if (seq <= view.shown) return;\n', '']] },
  open_trade_goes_nowhere: { arms: ['OA-LINE'], why: 'Open Trade opens no Trade tab',
    patches: [['src/shell/widgets/alerts.js', "    if (a.action === 'offers' && ctx.wm) { ctx.wm.openTab('market', 'offers'); return; }\n", '']] },
  opening_read_misses_trade: { arms: ['OA-LINE'], why: 'the window\'s opening read runs before the asked tab is taken, so Open Trade shows an empty Trade tab',
    patches: [['src/shell/windows/market/state.js',
      '  if (asked) sc.tab = want;\n  if (sc.fresh) { sc.fresh = false; rereadAll(ctx, cs, sc); } else if (asked) readTab(ctx, cs, sc);\n',
      '  if (sc.fresh) { sc.fresh = false; rereadAll(ctx, cs, sc); } else if (asked) readTab(ctx, cs, sc);\n  if (asked) sc.tab = want;\n']] },
};

const brief = (o) => JSON.stringify(o === undefined ? null : o).slice(0, 300);
const tick = () => new Promise((ok) => setTimeout(ok, 0));

/** The client modules, the repo's own bytes or a patched temp copy. */
async function loadModules(patches) {
  let base = ROOT;
  if (patches.length) {
    base = await mkdtemp(join(tmpdir(), 'hr-offer-alert-'));
    await cp(join(ROOT, 'src'), join(base, 'src'), { recursive: true });
    for (const [file, find, repl] of patches) {
      const src = (await readFile(join(base, file), 'utf8')).replace(/\r\n/g, '\n');
      const n = src.split(find).length - 1;
      if (n !== 1) throw Object.assign(new Error(`mutation anchor matched ${n} times in ${file}: ${find.slice(0, 80)}`), { harness: true });
      await writeFile(join(base, file), src.replace(find, () => repl), 'utf8');
    }
  }
  const bust = `?t=${Date.now()}${Math.random()}`;
  const imp = (f) => import(pathToFileURL(join(base, f)).href + bust);
  return { base, watch: await imp('src/shell/offer-watch.js'), social: await imp('src/social/social-session.js'),
    centre: await imp('src/shell/alerts.js'), widget: await imp('src/shell/widgets/alerts.js'), st: await imp('src/shell/windows/market/state.js'),
    oi: await imp('src/session/offer-intents.js'), ov: await import(pathToFileURL(join(base, 'src/session/offer-view.js')).href),   /* no bust: the instance readOffers writes */ tx: await imp('src/render/player-text.js'), bits: await imp('src/shell/widgets/bits.js') };
}

/* ONE CONNECTION, ONE CALL AT A TIME: a player's call is three statements (its role, the call, the reset), and the client's timers
   make calls of their own, so every database step runs under one lock. */
function dbOf(db) {
  let chain = Promise.resolve();
  const locked = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
  const q = (sql, args) => locked(async () => (await db.query(sql, args)).rows);
  const one = async (sql, args) => { const r = (await q(sql, args))[0]; return r ? r[Object.keys(r)[0]] : null; };
  const as = (uid, sql, args) => locked(async () => {
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid]);
    await db.query('set role authenticated');
    try { const r = (await db.query(sql, args)).rows[0]; return r ? r[Object.keys(r)[0]] : null; }
    finally { await db.query('reset role'); await db.query(`select set_config('request.jwt.claim.sub', '', false)`); }
  });
  const engine = (sql, args) => locked(async () => {
    await db.query('set role hr_engine');
    try { const r = (await db.query(sql, args)).rows[0]; return r ? r[Object.keys(r)[0]] : null; } finally { await db.query('reset role'); }
  });
  /* every call queued so far has answered, and the client has had its turns after each */
  const idle = async () => { for (let i = 0; i < 12; i++) { await chain; await tick(); } };
  return { q, one, as, engine, idle, exec: (sql) => locked(() => db.exec(sql)) };
}

/* The fixture, inside the arm's transaction: three players, the market on, A's stock, the transport, presence. */
async function fixture(d) {
  for (const [uid, name] of [[A, 'Probe Seller'], [B, 'Probe Friend'], [C, 'Probe Away']]) {
    await d.q('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
    await d.q(`insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name`, [uid, name]);
    await d.q(`insert into public.hr_access_allowlist (user_id, note) values ($1, 'offer-alert') on conflict (user_id) do nothing`, [uid]);
    const v = await d.as(uid, 'select public.hr_create_character(0)');
    if (!v || v.ok !== true) throw Object.assign(new Error('hr_create_character refused: ' + brief(v)), { harness: true });
  }
  const good = (await d.q(`select m.item_id, m.floor_each::int as floor from public.hr_market_items m where m.listable and m.floor_each > 1
                             and m.ceiling_each < 1000000000 and m.item_id not in (select item_id from public.hr_item_slots) order by m.item_id limit 1`))[0];
  if (!good) throw Object.assign(new Error('no listable stackable good to offer'), { harness: true });
  await d.q('update public.hr_market_config set enabled = true, min_level = 1 where only_row');
  await d.q('insert into public.account_wallet as w (user_id, gold) values ($1, 1000000) on conflict (user_id) do update set gold = excluded.gold', [A]);
  await d.q('insert into public.account_bank (user_id, item_id, qty) values ($1, $2, 40) on conflict (user_id, item_id) do update set qty = 40', [A, good.item_id]);
  await d.exec(`create schema if not exists realtime;
    create table if not exists realtime.messages (id uuid primary key default gen_random_uuid(), topic text not null, extension text not null default 'broadcast',
      event text, payload jsonb, private boolean, inserted_at timestamptz not null default clock_timestamp());
    create or replace function realtime.send(payload jsonb, event text, topic text, private boolean default true) returns void language sql as
      'insert into realtime.messages (topic, extension, event, payload, private) values ($3, ''broadcast'', $2, $1, $4)';`);
  await d.q(`insert into public.social_presence (user_id, slot, seen_at) values ($1, 0, now()), ($2, 0, now()), ($3, 0, now() - interval '5 minutes')
             on conflict (user_id) do update set seen_at = excluded.seen_at`, [A, B, C]);
  return { item: good.item_id, floor: good.floor, nameA: await d.one('select public.hr_social_name($1)', [A]) };
}

const inbox = (d, uid) => d.q(`select id, event, payload, private from realtime.messages where topic = public.hr_chat_inbox_topic($1) order by inserted_at, id`, [uid]);
const offer = async (d, f, qty, to) => {
  const v = await d.as(A, 'select public.hr_offer_send(0, $1::uuid, $2, $3, $4, $5)', [crypto.randomUUID(), f.item, qty, f.floor, to]);
  if (!v || v.ok !== true) throw Object.assign(new Error('the offer answered ' + brief(v)), { harness: true });
  return v.listed.listing_id;
};
const cancel = async (d, id) => {
  const v = await d.engine('select public.hr_market_cancel($1, 0, $2::uuid, $3::uuid)', [A, crypto.randomUUID(), id]);
  if (!v || v.ok !== true) throw Object.assign(new Error('the cancel answered ' + brief(v)), { harness: true });
};

const ARMS = {
  'OA-PUSH': async (d) => {
    const bad = [];
    const f = await fixture(d);
    const bare = (m) => m.event === 'social' && JSON.stringify(m.payload) === '{"t":"social"}' && m.private === true;
    const id = await offer(d, f, 2, B);
    const b1 = await inbox(d, B);
    if (b1.length !== 1 || !bare(b1[0])) bad.push('an offer reached the friend\'s inbox as ' + brief(b1) + ', want ONE bare { t:social } under event social, private');
    if ((await inbox(d, A)).length) bad.push('the seller was nudged for its own offer');
    await d.q('delete from realtime.messages');
    await offer(d, f, 1, C);
    const open = await d.engine('select public.hr_market_list($1, 0, null, $2::uuid, $3, $4, 1, $5)', [A, crypto.randomUUID(), 'storage', f.item, f.floor]);
    if (!open || open.ok !== true) return bad.concat('harness: the open listing answered ' + brief(open));
    await cancel(d, open.listed.listing_id);
    const loud = await d.q('select topic from realtime.messages');
    if (loud.length) bad.push('an offer to a closed game, or the open book, pushed ' + brief(loud));
    const no = await d.as(B, 'select public.hr_offer_decline(0, $1::uuid, $2::uuid)', [crypto.randomUUID(), id]);
    if (!no || no.ok !== true) return bad.concat('harness: the decline answered ' + brief(no));
    /* and the Market's own word of what came home (1804-market-word-push.sql; its fields are tests/market-wanted-db.mjs MW-13's) */
    const heard = await inbox(d, A), a2 = heard.filter((x) => x.event !== 'market'), word = heard.filter((x) => x.event === 'market');
    if (a2.length !== 1 || !bare(a2[0])) bad.push('a decline reached the seller as ' + brief(a2) + ', want once (its Your offers keeps a gone offer)');
    if (word.length !== 1 || word[0].payload.row.what !== 'declined') bad.push('a decline told the seller of its goods ' + word.length + ' time(s): ' + brief(word.map((x) => x.payload.row)));
    if ((await inbox(d, B)).length) bad.push('the friend was nudged for its own decline');
    await d.q('delete from realtime.messages');
    await cancel(d, await offer(d, f, 1, B));
    const b3 = (await inbox(d, B)).length;
    if (b3 !== 2) bad.push('an offer then its cancel reached the friend ' + b3 + ' time(s), want twice (the line stays over a canceled offer)');
    const defs = await d.q(`select tgname, pg_get_triggerdef(oid) as def from pg_trigger where tgrelid = 'public.market_listings'::regclass
                             and tgfoid = 'public.hr_offer_nudge_trg()'::regprocedure order by tgname`);
    const when = (n, side) => defs.some((t) => t.tgname === n && new RegExp(`WHEN \\(\\(${side}\\.reserved_for IS NOT NULL\\)\\)`, 'i').test(t.def));
    if (defs.length !== 2 || !when('hr_offer_nudge_arrive', 'new') || !when('hr_offer_nudge_leave', 'old'))
      bad.push('the triggers are not WHEN reserved_for is not null (the open book calls a function): ' + brief(defs.map((t) => t.def)));
    return bad;
  },

  'OA-LINE': async (d, m) => {
    const bad = [];
    const f = await fixture(d);
    /* B's client: a hero, an account whose rpc reaches the database as B for the offers (the social reads answer empty: the
       friends' half is tests/chat-social.mjs FR-NUDGE), a realtime seam whose inbox nudge this test drives, and fake timers */
    const calls = [];
    const empty = { ok: true, friends: [], incoming: [], outgoing: [], blocks: [] };
    const hero = { slot: 0, status: 'ready', record: { residue: {} }, read: () => null, subscribe: () => () => {}, load: async () => {},
      setResidue(k, v) { this.record.residue[k] = v; return true; }, edgeIntent: async () => ({ ok: false, error: 'not_in_this_test' }) };
    const accSubs = new Set();
    const acc = { userId: B, viewed: null, character: (s) => (s === 0 ? hero : null), characters: () => [hero],
      subscribe: (fn) => { accSubs.add(fn); return () => accSubs.delete(fn); },
      server: { rpc: async (name, args) => {
        calls.push(name);
        if (name !== 'hr_offer_view') return { ok: true, status: 200, body: name.startsWith('hr_social') ? empty : { ok: true } };
        return { ok: true, status: 200, body: await d.as(B, 'select public.hr_offer_view($1)', [args.p_slot]) };
      } } };
    const rt = { chat: () => () => {}, whispers: () => () => {}, social: (uid, onNudge, onJoin) => { rt.uid = uid; rt.nudge = onNudge; rt.join = onJoin; return () => {}; } };
    const due = [];
    const soc = new m.social.SocialSession({ account: acc, realtime: rt,
      timers: { setTimer: () => 1, clearTimer: () => {}, now: () => 1e6, later: (fn) => due.push(fn) } });
    acc.social = soc;
    const run = async () => { await d.idle(); for (let i = 0; i < 20 && due.length; i++) { for (const fn of due.splice(0)) fn(); await d.idle(); } };
    const views = () => calls.filter((c) => c === 'hr_offer_view').length;
    /* THE SERVER'S PUSHES, HANDED ON: every row the server wrote on B's inbox since the last hand-off is one inbox nudge */
    const handed = new Set();
    const deliver = async () => {
      for (const r of await inbox(d, B)) if (!handed.has(r.id)) { handed.add(r.id); if (r.event === 'social') rt.nudge(); }
      await run();
    };
    /* AN OFFER MADE WHILE B'S GAME WAS CLOSED: its push reached no screen; the page mounts its watchers before a hero opens (boot.js) */
    const away = await offer(d, f, 3, B);
    for (const r of await inbox(d, B)) handed.add(r.id);
    const centre = m.centre.createAlertCenter(acc);
    const watch = m.watch.mountOfferWatch(acc, centre);
    soc.start();
    await run();
    const lines = () => centre.list().filter((a) => a.kind === 'offer');
    try {
      if (rt.uid !== B || typeof rt.nudge !== 'function') return ['harness: B\'s session holds no inbox nudge'];
      if (views() || lines().length) bad.push('with no hero open the watch read ' + views() + ' time(s) and says ' + brief(lines().map((a) => a.text)));
      acc.viewed = 0;
      for (const fn of Array.from(accSubs)) fn('opened', 0);
      await run();
      const wantAway = m.tx.t('shop.offer_alert', { name: f.nameA, qty: '3', item: m.bits.itemNameFor(f.item, 3) });
      if (views() !== 1 || lines().length !== 1 || lines()[0].text !== wantAway)
        bad.push('an offer made while the game was closed: the hero opened, ' + views() + ' read(s), lines ' + brief(lines().map((a) => a.text)) + ', want "' + wantAway + '"');
      await cancel(d, away);
      await deliver();
      if (lines().length) bad.push('the away offer\'s line stayed after its cancel: ' + brief(lines().map((a) => a.text)));
      const v0 = views();

      /* THE OFFER ARRIVES: one burst of three nudges is one read */
      const first = await offer(d, f, 2, B);
      for (const r of await inbox(d, B)) handed.add(r.id);
      rt.nudge(); rt.nudge(); rt.nudge();
      await run();
      if (views() !== v0 + 1) bad.push('a burst of three nudges read hr_offer_view ' + (views() - v0) + ' time(s), want once');
      const want = m.tx.t('shop.offer_alert', { name: f.nameA, qty: '2', item: m.bits.itemNameFor(f.item, 2) });
      const l1 = lines();
      if (l1.length !== 1 || l1[0].text !== want || l1[0].button !== 'Open Trade' || brief(l1[0].offers) !== brief([first]))
        bad.push('the offer says ' + brief(l1.map((a) => [a.text, a.button, a.offers])) + ', want one line "' + want + '" with Open Trade');
      const tab = m.st.offersView(acc);
      if (!tab || tab.forYou.length !== 1 || tab.forYou[0].id !== first || tab.forYou[0].who !== f.nameA)
        bad.push('the Trade tab does not list the offer the line names: ' + brief(tab));

      /* BURSTS WHILE A READ IS OUT read ONCE more after it, not once each */
      const v1 = views();
      for (let i = 0; i < 3; i++) { rt.nudge(); for (const fn of due.splice(0)) fn(); }
      await run();
      if (views() !== v1 + 2) bad.push('three bursts while a read was out read ' + (views() - v1) + ' time(s), want 2 (one out, one after)');
      if (lines().length !== 1) bad.push('reading again said the offer again: ' + brief(lines().map((a) => a.text)));

      /* A SECOND OFFER is its own line, the first still standing */
      const second = await offer(d, f, 1, B);
      await deliver();
      const want2 = m.tx.t('shop.offer_alert', { name: f.nameA, qty: '1', item: m.bits.itemNameFor(f.item, 1) });
      const l2 = lines();
      if (l2.length !== 2 || l2[0].text !== want2 || brief(l2[0].offers) !== brief([second]))
        bad.push('a second offer says ' + brief(l2.map((a) => a.text)) + ', want "' + want2 + '" beside the first');

      /* A CANCEL takes its line away at the next read; the other stays */
      await cancel(d, first);
      await deliver();
      const l3 = lines();
      if (l3.length !== 1 || brief(l3[0].offers) !== brief([second])) bad.push('after the seller canceled, the lines are ' + brief(l3.map((a) => [a.text, a.offers])));

      /* OPEN TRADE: the Market on its Trade tab, and the line goes */
      const opened = [], went = [];
      const ctx = { alerts: centre, account: acc, character: hero, wm: { openTab: (id, t) => { opened.push([id, t]); return true; } }, goTo: (s, w) => went.push([s, w]) };
      const key = l3[0] && l3[0].key;
      await m.widget.renderAlerts.act(ctx, null, 'alert-do', { type: 'click' }, { getAttribute: (n) => (n === 'data-alert' ? key : null) });
      if (brief(opened) !== brief([['market', 'offers']]) || lines().length) bad.push('Open Trade opened ' + brief(opened) + ' (went ' + brief(went) + '), lines left ' + lines().length);

      /* AN OPENING ASKED FOR THE TRADE TAB reads the offers with it (else it shows an empty tab until a press) */
      const other = { slot: 0, status: 'ready', record: { residue: {} }, read: () => null, edgeIntent: async () => ({ ok: false, error: 'not_in_this_test' }) };
      const sc = m.st.marketScratch(other);
      const v2 = views();
      m.st.patchReads({ account: acc, refresh() {} }, other, sc, 'offers');
      await d.idle();
      if (sc.tab !== 'offers' || views() !== v2 + 1) bad.push('an opening asked for the Trade tab shows ' + sc.tab + ' and read the offers ' + (views() - v2) + ' time(s), want once');
    } finally { watch.destroy(); soc.destroy(); centre.destroy(); }
    return bad;
  },

  'OA-VIEW': async (d, m) => {
    const bad = [];
    const answers = [];
    const acc = { server: { rpc: () => new Promise((ok) => answers.push(ok)) } };
    const cs = { slot: 0, status: 'ready' };
    const older = m.oi.readOffers(acc, cs), newer = m.oi.readOffers(acc, cs);
    const body = (n) => ({ ok: true, for_you: [], for_you_total: n, yours: [] });
    answers[1]({ ok: true, status: 200, body: body(2) });
    await newer;
    answers[0]({ ok: true, status: 200, body: body(1) });
    await older;
    const now = m.ov.offersNow(acc);
    if (!now || now.for_you_total !== 2) bad.push('an older read answered last replaced the newer view: ' + brief(now));
    return bad;
  },
};

async function runArm(db, d, name, m, plant) {
  let problems;
  await db.query('begin');
  try {
    if (plant) await d.exec(plant);
    problems = await ARMS[name](d, m);
  } catch (e) { problems = [(e.harness ? 'harness: ' : 'threw: ') + String(e.message).slice(0, 400)]; }
  await db.query('rollback');
  await db.query('reset role').catch(() => {});
  return problems;
}

async function main() {
  const argv = process.argv.slice(2);
  const only = (argv.find((a) => a.startsWith('--mutant=')) || '').slice('--mutant='.length);
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 600)); process.exit(2); }
  const d = dbOf(db);
  if (!(await d.one(`select count(*)::int from pg_trigger where tgname in ('hr_offer_nudge_arrive', 'hr_offer_nudge_leave')`))) {
    console.error('✗ harness: the replayed chain has no ' + MIG + ' triggers'); process.exit(2);
  }
  if (argv.includes('--mutate')) {
    let bad = 0, ran = 0;
    for (const [id, mu] of Object.entries(MUTANTS)) {
      if (only && !id.includes(only)) continue;
      ran++;
      let m;
      try { m = await loadModules(mu.patches || []); } catch (e) { console.error('✗ ' + id + ': ' + e.message); process.exit(2); }
      const caught = [];
      for (const arm of mu.arms) {
        const p = await runArm(db, d, arm, m, mu.sql || null);
        if (p.length && /^(harness|threw)/.test(p[0])) { console.error('✗ ' + id + ' ' + arm + ' could not judge: ' + p[0]); process.exit(2); }
        if (p.length) caught.push(arm + ': ' + p[0].slice(0, 110));
      }
      if (m.base !== ROOT) await rm(m.base, { recursive: true, force: true }).catch(() => {});
      if (!caught.length) bad++;
      console.log((caught.length ? '✓ caught ' : '✗ SURVIVED ') + id + ' (' + mu.why + ')' + (caught[0] ? '  [' + caught[0] + ']' : ''));
    }
    console.log(bad ? 'offer-alert --mutate: ' + bad + ' of ' + ran + ' mutant(s) survived' : 'offer-alert --mutate: all ' + ran + ' mutants caught');
    await closeReplays();
    process.exit(bad ? 1 : ran ? 0 : 2);
  }
  const m = await loadModules([]);
  let red = 0, harness = false;
  for (const name of Object.keys(ARMS)) {
    const problems = await runArm(db, d, name, m, null);
    if (problems.some((p) => /^(harness|threw)/.test(p))) harness = true;
    if (problems.length) { red++; for (const p of problems) console.error('✗ ' + name + ': ' + p); } else console.log('✓ ' + name);
  }
  console.log(red ? 'offer-alert: ' + red + ' arm(s) red' : 'offer-alert: all ' + Object.keys(ARMS).length + ' arms green');
  await closeReplays();
  process.exit(harness ? 2 : red ? 1 : 0);
}

if (isMain(import.meta.url)) main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
