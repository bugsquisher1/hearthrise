#!/usr/bin/env node
// mutant-rule-functions: pure rules
// ════════════════════════════════════════════════════════════════════════
// tests/lost-answers.mjs — A PRESS WHOSE ANSWER WAS LOST: ONE KEY, ONE CHARGE, TRUE WORDS.
//
//   node tests/lost-answers.mjs                    the rules
//   node tests/lost-answers.mjs --mutate           every planted defect must turn a rule RED
//   node tests/lost-answers.mjs --mutate --only <words>   only the mutants whose name holds <words>
//
// ci-step: client-guards | Lost answers - one press is one key until the server says what it did, one charge, never "nothing changed" over a press that landed
// ci-run: node tests/lost-answers.mjs
// ci-run: node tools/mutant-gate.mjs node tests/lost-answers.mjs --mutate
//
// mutant-anchors: src/session/press-keys.js src/session/server.js src/session/refusal.js src/session/market-gesture.js src/data/refusal-words.js src/shell/intent-words.js src/app/boot.js src/session/town-intents.js src/session/rare-open.js src/shell/windows/havora/works.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// QA PASS 13 P1 (exports/qa13-b): the reply dropped after the server acted read "No connection, nothing changed", the gold shown stayed
// old, and the next press paid again under a fresh key (Shop 3 of 3, +2 h stamina bought twice, a Works gift, Enter, a hall call). Here the
// client's real link (src/session/server.js over a fake fetch) talks to a fake server that acts BEFORE its reply is lost and journals keys
// as the chain does (a decided key answers its decision); tests/lost-answers-db.mjs is the same over the real RPCs and the real engine.
//
//   LA-1  ONE PRESS, ONE KEY, ONE CHARGE, however the answer was lost (the network, a gateway's error, the engine's 500, a body cut off)
//   LA-2  THE WORDS: no code a lost answer can carry says nothing changed; one that never left says nothing was sent
//   LA-3  THE SAME PRESS AGAIN, while it is being asked about, rides on it; another press of that verb by that hero is held, unsent; a
//         third verb, and another hero's, go out
//   LA-4  A FIRST NO ON A RESEND IS ASKED ONCE MORE (it may have raced the press itself); the same no twice is the answer
//   LA-5  BOUNDED: past HOLD_MS nothing is sent on its own; the press ends `unanswered`, its key kept: the same press resends that key
//         and is charged once. A press after a known answer is a new press under its own key
//   LA-6  OFFLINE BEFORE IT WAS SENT: nothing sent, said at once, never made later
//   LA-7  A WORD IS A WORD: a refusal, a rate limit, a 5xx carrying a SQLSTATE (rolled back) and the closed door are not asked about
//   LA-8  MID-HUNT, a resend refused settle_first (the engine settles before it reads the key) never becomes a second key (catch-up.js)
//   LA-9  EVERY VERB IS KEYED: an RPC the client calls takes a key on the server or stands on KEYLESS below with why
//   LA-10 THE PAGE USES IT: boot hands the press layer to its one server link; the server reached again wakes a waiting press at once
//   LA-11 WHAT IS ON SCREEN: an unanswered press re-reads its hero; a replayed gift's words hold no blanks
//   LA-12 A RARE'S SEAL (2026-12-23): opening one repeats safely, so it has no key, and its lost answer is asked for again all the same,
//         until it comes: the seal was open on the server and the player was told "Couldn't connect", never what it held
//   LA-13 REFUSED AS BUSY (429 hr_too_fast, refused before its function ran): a read and a press alike are asked again quietly, the same body and
//         key, until they are taken; nothing on screen says a thing. Still refused after the last wait, the refusal stands, and no wait is endless.
//         A later ask leaves behind the one waiting, so the last press is the last to land; a background put isn't asked again here: its writer
//         holds it for its next put, and an old one never lands on a newer
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';
import { jsFiles, latestBodies } from './_sql-bodies.mjs';

const UID = '11111111-2222-3333-4444-555555555555';
const tick = () => new Promise((r) => setImmediate(r));

/* What the client calls with no idempotency key: a read, or a write and why a resend cannot cost anyone anything. Nothing here spends. */
const READ = 'a read';
const KEYLESS = Object.freeze({
  hr_job_queue_drop: 'takes one queued job off by its row id (3621-work-queue.sql): the same press again finds it gone and moves nothing, for no value waits in the queue',
  hr_quest_claim: 'a quest pays an account once (primary key account and quest, 3592-account-quests.sql): the same press again answers replayed and pays nothing',
  hr_load: READ, hr_gm_online: READ, hr_gm_hero: READ, hr_gm_record: READ, hr_gm_account: READ, hr_gm_items: READ, hr_gm_switches: READ, hr_gm_find_state: READ, hr_hunt_analyzer: READ, hr_offer_view: READ, hr_carry_on_plan: READ, hr_hunt_preset_read: READ,
  hr_hunt_records: READ, hr_account_items: READ, hr_leaderboard: READ, hr_boss_call_view: READ, hr_trade_job_quotes: READ, hr_hero_colors_view: READ, hr_town_sinks_view: READ,
  hr_friend_heroes: READ, hr_talent_builds: READ,
  hr_boss_trials: READ,   // a try is the engine's, and takes a key (boss-trials-server TS-KEY)
  hr_arena: READ, hr_arena_ranked: READ,   // the fight itself is the engine's, and takes a key (arena-db AD-ONCE)
  hr_buyback_view: READ,   // the last hour's sales (1992-store-buyback.sql): nothing but its rate counter is written, and the purchase itself takes a key
  hr_gm_deaths: READ,
  hr_daily_claim: 'the press names the reward by its number, and a number is paid once for good (3593-daily-rewards.sql, primary key = account and number): sent again it answers the hero as it stands and pays nothing',
  hr_scroll_use: 'one scroll, once (2380-death-scrolls.sql): used again it answers the hero as it stands and gives nothing (gm-scrolls DS-USE)',
  hr_scroll_seen: 'closes the caller\'s own line about new scrolls (2380-death-scrolls.sql): the same again is the same',
  hr_return_seen: 'closes the caller\'s own line about a returned item (2073-gm-return.sql): the same again is the same',
  hr_gift_look_pick: 'one Christmas look an account, for good (2970-gift-looks.sql): the same pick again answers the hero as it stands, and it costs nothing (gift-looks-db GL-ONCE)',
  hr_friend_mark: 'sets the caller\'s own favorite and note (1650-friend-marks.sql): the same again is the same',
  /* a pure quote (1128-job-amount.sql): its only writes are its own trade_quotes rate counter and, past the limit, a sampled refusal note,
     as hr_trade_job_quotes; every helper it reads (hr_trade_quotes_of, hr_trade_job_quote, hr_trade_job_bound, hr_trade_work_stop) is
     `stable`, hr_access_check only reads; nothing is charged and the start prices again */
  hr_trade_job_count_quote: 'a quote for a picked count: no write but its rate counter, the start prices again',
  hr_trade_order_quote: 'a quote for an amount of the goods: no write but its rate counter, the start prices again',
  /* carry-over's read (1144-carry-over.sql): its only write is its carry_quotes rate counter; every helper it reads (hr_carry_quote_of,
     hr_carry_target, hr_carry_piece_refusal, hr_carry_day_done, hr_work_day_view) is `stable`; nothing is charged and the press prices again */
  hr_carry_quotes: 'a carry-over quote for one piece: no write but its rate counter, the press prices again',
  /* 1368, 1369: each quote's only write is its rate counter; nothing is charged and the press prices again */
  hr_reroll_quote: 'a reroll quote for one piece: no write but its rate counter, the press prices again',
  hr_guide_quote: 'the party guide\'s quote: no write but its rate counter, the press prices again',
  hr_gm_reports: READ, hr_gm_event_list: READ, hr_gm_notice_list: READ, hr_gm_bug_digest: READ,
  hr_account_export: 'the caller\'s own data, read: its one write is its export log line (three a day), and a lost answer costs one of the three, never value',
  hr_death_facts: READ, hr_death_replay: READ, hr_hunt_log: READ, hr_town_works_view: READ, hr_tally_view: READ, hr_chat_recent: READ, hr_whispers_recent: READ, hr_whispers_with: READ, hr_social_state: READ, hr_inspect: READ, hr_clan_roster: READ,
  hr_clan_browser: READ, hr_friend_link: READ, hr_ground_presence: READ, hr_social_poll: READ, hr_town_view: READ,
  hr_frame_rebase: 'drops this hero\'s own push memo',
  /* the start read (1183-boot-one-read.sql): hr_load a slot and the social reads in one answer; it charges nothing, and its only own write
     is the caller's push memo set to the copy it read (a second ask reads again and, at a version already handed, leaves the memo) */
  hr_boot: 'the start read: the roster, the open heroes and the social reads; nothing charged, the same again reads again',
  hr_weapon_glow_pick: 'sets an owned tier: the same again is the same',
  hr_work_fit_set: 'sets a trade\'s tool fitting or none: the same again is the same',
  hr_mount_pick: 'sets an owned mount or none: the same again is the same',
  hr_block_set: 'sets on or off', hr_friend_request: 'one request a pair', hr_friend_answer: 'answers one request once', hr_friend_remove: 'removes one pair',
  hr_friend_link_redeem: 'one code a pair', clan_join: 'one seat an account', clan_leave: 'one seat an account', hr_clan_invite: 'one invite a pair',
  clan_kick: 'removes one seat', clan_invite_revoke: 'removes one invite', hr_clan_rank: 'sets a rank', clan_join_policy_set: 'sets a policy',
  hr_presence_quiet_set: 'sets on or off', hr_contact_set: 'sets the words it names', hr_discord_show_set: 'sets on or off', hr_discord_unlink: 'removes one link', hr_discord_code_new: 'a new code ends the last, and only the newest works', hr_presence_leave: 'ends this account\'s presence', hr_town_move: 'a tile on the town map', hr_town_here: 'a presence stamp',
  hr_town_go: 'a stand in town',
  /* 1365-job-landing.sql: the job row holds what already landed, and a landing credits only past it, in the same transaction */
  hr_trade_job_land: 'a running job\'s finished tries to Storage: the same again finds nothing new and lands nothing',
  /* 1129-clan-review-d.sql (Security part D): the founding's check before the price, and an invite's no */
  hr_clan_name_check: READ, hr_clan_invite_decline: 'revokes one invite: the same no again declines nothing',
  /* 1572-clan-basics.sql: none moves gold or an item, and each again answers as it stands */
  hr_clan_request: 'one request a clan: asked again while it waits it moves nothing', hr_clan_request_withdraw: 'takes back one request: again it withdraws nothing',
  hr_clan_request_answer: 'answers the one request standing: again there is none', hr_clan_claim: 'sets who leads: again it answers already_leader',
  /* 1128-job-amount.sql's quote for a count: a read that moves nothing (it stood red here on the set until lane/sec-fix-d) */
  hr_trade_job_count_quote: READ,
  hr_trade_order_quote: READ,
  /* 1438-ground-caches.sql: the caches' quote writes only its cache_quote rate counter (hr_cache_quote_of is `stable`); open and pick are keyed */
  hr_cache_quote: 'a cache quote: no write but its rate counter, the press prices again',
  /* 1510-rare-open.sql: open marks the caller's own unopened Rares opened (`where ... and unopened`), so the same again finds none and
     changes nothing; Auto Open sets the account's on or off (on also opens what waits). No gold, item or owner moves in either */
  hr_piece_open: 'opens the caller\'s own sealed Rares: the same again finds none sealed and changes nothing',
  hr_piece_auto_open: 'sets on or off (on also opens what waits): the same again is the same',
  /* 1512-rare-storage.sql: the named free pieces set stored or not (`stored is distinct from p_stored`), all or none; nothing is charged */
  hr_piece_store: 'sets the named pieces in or out of Storage: the same again moves nothing',
  /* 2950-rare-lock.sql: the named pieces locked or not (`locked is distinct from p_locked`), all or none; nothing is charged */
  hr_piece_lock: 'locks or unlocks the named pieces: the same again changes nothing',
  /* 1540-storage-chests-apart.sql: put sets the named stacks' and Rares' chest_id to the one chest (`chest_id is distinct from v_to`), name
     upserts one chest's name (`where n.name is distinct from excluded.name`); no gold, item, count or owner moves in either */
  hr_storage_chest_put: 'sets the named stacks and Rares in one chest: the same again finds them there and moves nothing',
  hr_storage_chest_name: 'sets one chest\'s name, or its own back: the same again is the same',
});

/** A server that journals keys as the chain does, and loses a reply AFTER it acted. `plan` is what happens to each send's reply, in order. */
function fakeWorld(o = {}) {
  const w = { gold: 1000, sent: [], decided: new Map(), plan: (o.plan || []).slice(), refuse: o.refuse || null, loads: 0 };
  const json = (status, body) => ({ ok: status < 300, status, json: async () => body });
  w.fetch = async (url, init) => {
    const name = String(url).split('?')[0].split('/').pop(), body = JSON.parse(init.body), verb = body.verb || name;
    if (name === 'hr_load') { w.loads++; return json(200, o.load ? o.load(w) : { ok: false, error: 'no_character' }); }
    const key = body.p_idem || body.intentId;
    if (!key) return json(200, o.hello ? o.hello(w) : { ok: true });
    w.sent.push({ verb, key, slot: body.p_slot ?? body.slot, at: w.now ? w.now() : 0 });
    const step = w.plan.length ? w.plan.shift() : 'answer';
    if (step === 'down') throw new TypeError('fetch failed');
    if (typeof step === 'object' && !step.acts) return json(step.status || 200, step.body);
    let ans = w.decided.get(key);
    if (!ans) { w.gold -= 10; ans = { ok: true, version: 1 }; w.decided.set(key, ans); } else ans = Object.assign({ replayed: true }, ans);
    if (step === 'drop') throw new TypeError('connection reset');
    if (step === 'gateway') return { ok: false, status: 502, json: async () => { throw new SyntaxError('<html>'); } };
    if (step === 'engine') return json(500, { ok: false, error: 'server_error' });
    if (step === 'cut') return { ok: true, status: 200, json: async () => { throw new SyntaxError('cut'); } };
    return json(200, ans);
  };
  return w;
}

/** The client's real link over that server, its press layer on a clock the arm moves. */
function linkOf(M, w, o = {}) {
  const t = { now: 1e6, waits: [], held: 0 };
  w.now = () => t.now;
  /* one step: the next wait ends (its time passes), then the answers land */
  t.step = async () => { const x = t.waits.shift(); if (x) { t.now += x.ms; x.fn(); } for (let i = 0; i < 12; i++) await tick(); };
  t.settle = async (p, n = 60) => { let done = false; p.then(() => { done = true; }); for (let i = 0; i < 12; i++) await tick(); for (let i = 0; i < n && !done; i++) await t.step(); return done ? p : { ok: false, error: 'never_ended', body: null }; };
  t.link = M.S.createServerLink({ url: 'http://x', publishableKey: 'k', token: () => 'jwt', fetch: w.fetch, offline: o.offline,
    watch: { asked: () => 1, answered() {}, failed() {}, hold: (on) => { t.held += on ? 1 : -1; } },
    press: (po) => M.P.createPressKeys({ ...po, now: () => t.now, setTimer: (fn, ms) => { t.waits.push({ fn, ms }); } }) });
  return t;
}
const key = () => globalThis.crypto.randomUUID();
const give = (t, amount = 10, slot = 0, k = key()) => t.link.rpc('hr_town_works_give', { p_slot: slot, p_project: 'x', p_amount: amount, p_idem: k });
const buy = (t, offer = 'supply.a', slot = 0, k = key()) => t.link.accrue({ verb: 'shop_buy', slot, offer, qty: 1, intentId: k });
/* what a promise answers within a few ticks, else that it is still out */
const soon = (p) => Promise.race([p, (async () => { for (let i = 0; i < 40; i++) await tick(); return { ok: false, error: 'still_out' }; })()]);
const keysOf = (w) => new Set(w.sent.map((s) => s.key)).size;

/* An arm that waits on an answer that never comes is a red rule: a bare hang would end node with exit 0, its mutants unproven. */
async function pure(base) {
  let bound = null;
  const late = new Promise((r) => { bound = setTimeout(() => r(['LA-1 an arm never ended']), 12000); });
  try { return await Promise.race([rules(base), late]); } finally { clearTimeout(bound); }
}

async function rules(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const M = { S: await imp('src/session/server.js'), P: await imp('src/session/press-keys.js'), R: await imp('src/session/refusal.js'), G: await imp('src/session/market-gesture.js'),
    IW: await imp('src/shell/intent-words.js'), RW: await imp('src/data/refusal-words.js'), C: await imp('src/session/character-session.js'),
    T: await imp('src/session/town-intents.js'), WK: await imp('src/shell/windows/havora/works.js') };
  const fails = [];

  // LA-1
  for (const [door, press] of [['RPC', give], ['engine', buy]]) for (const how of ['drop', 'gateway', 'engine', 'cut']) {
    if (door === 'RPC' && how === 'engine') continue;
    const w = fakeWorld({ plan: [how, 'down', how] }), t = linkOf(M, w);
    const p = press(t);
    for (let i = 0; i < 12; i++) await tick();
    if (t.held !== 1) fails.push(`LA-1 ${door} ${how}: a lost answer is not being asked about`);
    const r = await t.settle(p);
    if (!(r.ok && r.body && r.body.ok === true) || w.gold !== 990 || keysOf(w) !== 1 || t.held !== 0) fails.push(`LA-1 ${door} ${how}: answered ${JSON.stringify(r)}, paid ${1000 - w.gold} in ${w.sent.length} sends under ${keysOf(w)} key(s), held ${t.held}`);
    const gaps = w.sent.map((s, i) => (i ? s.at - w.sent[i - 1].at : 0));
    if (gaps.some((g, i) => i > 0 && (g < 500 || g > 5000))) fails.push(`LA-1 ${door} ${how}: asked again after ${gaps.join()} ms`);
  }
  { // the two the link's owner puts again itself are never held
    const w = fakeWorld({ plan: ['drop'] }), t = linkOf(M, w);
    const r = await t.link.rpc('hr_put_client_states', { p_puts: { 0: {} }, p_idem: key() });
    if (r.ok || w.sent.length !== 1 || t.held) fails.push('LA-1 a background put was held as a press');
  }

  // LA-2
  for (const c of ['network', 'unanswered', 'held', 'timeout']) {
    const s = M.IW.refusalText({ ok: false, error: c });
    if (/nothing (changed|sent)|not charged/i.test(s) || !s) fails.push(`LA-2 ${c} reads "${s}"`);
    const warn = M.IW.refusalText({ ok: false, error: c, verb: 'hunt_party_warn' });
    if (c !== 'timeout' && /(not|n.t) warned/i.test(warn)) fails.push(`LA-2 a warning with no answer (${c}) reads "${warn}"`);
  }
  if (!/Nothing was sent/.test(M.IW.refusalText({ ok: false, error: 'offline' }))) fails.push('LA-2 a press that never left reads "' + M.IW.refusalText({ ok: false, error: 'offline' }) + '"');
  if (!/It's safe to try again/.test(M.IW.refusalText({ ok: false, error: 'unanswered' }))) fails.push('LA-2 an unanswered press does not say its next press is safe');
  for (const c of ['network', 'unanswered', 'held', 'auth_unavailable']) if (!M.G.answerLost({ ok: false, error: c })) fails.push(`LA-2 the market reads ${c} as a refusal and drops its gesture's key`);

  { // LA-3
    const w = fakeWorld({ plan: ['drop', 'down', 'down'] }), t = linkOf(M, w);
    const one = buy(t);
    for (let i = 0; i < 12; i++) await tick();
    const two = buy(t), other = await soon(buy(t, 'supply.b'));
    if (other.error !== 'held' || w.sent.some((s) => s.verb !== 'shop_buy')) fails.push('LA-3 another press of a verb being checked answered ' + JSON.stringify(other));
    const n = w.sent.length;
    const hero2 = buy(t, 'supply.b', 1), gift = give(t);   // each takes the next reply: the two 'down's
    for (let i = 0; i < 12; i++) await tick();
    if (w.sent.length !== n + 2) fails.push('LA-3 another hero\'s press, or another verb, was held with it');
    const [a, b] = [await t.settle(one), await t.settle(two)];
    if (!a.ok || a !== b || w.sent.filter((s) => s.verb === 'shop_buy' && s.slot === 0).some((s, i, l) => s.key !== l[0].key)) fails.push('LA-3 a second press of the same thing did not ride on the first');
    await t.settle(hero2); await t.settle(gift);
    if (w.gold !== 970) fails.push('LA-3 three presses paid ' + (1000 - w.gold));
    /* out a while with no answer at all: the same press rides on it too */
    const w2 = fakeWorld(), t2 = linkOf(M, w2);
    const gates = [];
    const real = w2.fetch;
    const t3 = M.S.createServerLink({ url: 'http://x', publishableKey: 'k', token: () => 'jwt', fetch: async (u, i) => { await new Promise((r) => { gates.push(r); }); return real(u, i); },
      press: (po) => M.P.createPressKeys({ ...po, now: () => t2.now, setTimer: () => {} }) });
    const slow1 = buy({ link: t3 });
    for (let i = 0; i < 6; i++) await tick();
    t2.now += 3000;
    const slow2 = buy({ link: t3 });
    for (let i = 0; i < 6; i++) { await tick(); for (const g of gates.splice(0)) g(); }
    const [s1, s2] = [await soon(slow1), await soon(slow2)];
    if (!s1.ok || s1 !== s2 || w2.gold !== 990) fails.push('LA-3 a press pressed again while its answer is late paid ' + (1000 - w2.gold));
  }

  { // LA-4
    const raced = { body: { ok: false, error: 'hunt_open' } };
    const w = fakeWorld({ plan: ['drop', raced] }), t = linkOf(M, w);
    const r = await t.settle(give(t));
    if (!(r.ok && r.body.ok) || w.gold !== 990) fails.push('LA-4 a no that raced the press itself was believed: ' + JSON.stringify(r.body));
    const w2 = fakeWorld({ plan: ['down', raced, raced] }), t2 = linkOf(M, w2);
    const r2 = await t2.settle(give(t2));
    if (!r2.body || r2.body.error !== 'hunt_open' || w2.sent.length !== 3 || t2.held) fails.push('LA-4 the same no twice is not the answer: ' + JSON.stringify(r2));
    for (const no of [{ status: 429, body: { ok: false, error: 'rate_limited' } }, { body: { ok: false, error: 'rate_limited' } }, { status: 401, body: { code: 'PGRST301' } }, { body: { ok: false, error: 'intent_in_flight' } }]) {
      const w3 = fakeWorld({ plan: ['drop', no, no, no] }), t3 = linkOf(M, w3);
      const r3 = await t3.settle(give(t3));
      if (!(r3.ok && r3.body.ok) || w3.gold !== 990 || keysOf(w3) !== 1) fails.push('LA-4 a resend told ' + JSON.stringify(no.body) + ' ended ' + JSON.stringify(r3.body));
    }
  }

  { // LA-5
    const w = fakeWorld({ plan: ['drop', ...Array(400).fill('down')] }), t = linkOf(M, w);
    const r = await t.settle(give(t), 400);
    const from = w.sent[0].at, n = w.sent.length;
    if (r.ok || r.error !== 'unanswered' || t.held) fails.push('LA-5 a press nobody answers ended ' + JSON.stringify(r));
    if (w.sent.some((s) => s.at - from >= M.P.HOLD_MS) || n < 20 || M.P.HOLD_MS > 180000) fails.push('LA-5 a press was made ' + (w.sent[n - 1].at - from) + ' ms after it was pressed (' + n + ' sends)');
    t.now += 600000; w.plan.length = 0;
    for (let i = 0; i < 12; i++) await tick();
    if (w.sent.length !== n) fails.push('LA-5 a press that ended was sent on its own');
    const again = await t.settle(give(t));
    if (!again.ok || w.gold !== 990 || keysOf(w) !== 1) fails.push('LA-5 the same press again paid ' + (1000 - w.gold) + ' under ' + keysOf(w) + ' keys');
    const fresh = await t.settle(give(t));
    if (!fresh.ok || w.gold !== 980 || keysOf(w) !== 2) fails.push('LA-5 a new press after a known answer paid ' + (1000 - w.gold) + ' under ' + keysOf(w) + ' keys');
    /* asleep: the laptop wakes hours later, and the purchase is not made then */
    const w2 = fakeWorld({ plan: ['down'] }), t2 = linkOf(M, w2);
    const p2 = give(t2);
    for (let i = 0; i < 12; i++) await tick();
    t2.now += 3 * 3600000;
    const r2 = await t2.settle(p2);
    if (r2.error !== 'unanswered' || w2.gold !== 1000) fails.push('LA-5 a laptop waking three hours later made the purchase: ' + JSON.stringify(r2));
  }

  { // LA-6
    const w = fakeWorld({ plan: ['down'] }), t = linkOf(M, w, { offline: () => true });
    const r = await t.settle(give(t));
    if (r.error !== 'offline' || w.sent.length !== 1 || t.held || t.waits.length) fails.push('LA-6 a press made offline answered ' + JSON.stringify(r) + ', ' + t.waits.length + ' wait(s)');
    /* offline while it is being asked about says nothing of the first ask */
    let off = false;
    const w2 = fakeWorld({ plan: ['drop', 'down', 'down'] }), t2 = linkOf(M, w2, { offline: () => off });
    const p = give(t2);
    for (let i = 0; i < 12; i++) await tick();
    off = true;
    const r2 = await t2.settle(p);
    if (!r2.ok || w2.gold !== 990) fails.push('LA-6 offline on a resend ended the press: ' + JSON.stringify(r2));
  }

  // LA-13
  for (const [what, verb, args] of [['a read', 'hr_load', { p_slot: 0 }], ['a press', 'hr_market_buy', { p_slot: 0, p_idem: UID }]]) {
    for (const [busy, asks, ok] of [[3, 4, true], [99, 5, false]]) {
      const sent = [], waits = [];
      const link = M.S.createServerLink({ url: 'http://x', publishableKey: 'k', token: () => 'jwt', offline: () => false, press: M.P.createPressKeys, pause: async (ms) => { waits.push(ms); },
        fetch: async (u, i) => { sent.push(i.body);
          return sent.length <= busy ? { ok: false, status: 429, json: async () => ({ code: 'hr_too_fast', message: 'x' }) } : { ok: true, status: 200, json: async () => ({ ok: true }) }; } });
      const r = await link.rpc(verb, args);
      if (r.ok !== ok || sent.length !== asks || new Set(sent).size !== 1) fails.push(`LA-13 ${what} refused as busy ${busy} times: ok ${r.ok} after ${sent.length} asks, ${new Set(sent).size} bodies`);
      if (waits.some((w) => !(w >= 200)) || waits.reduce((a, b) => a + b, 0) > 10000) fails.push(`LA-13 ${what} waited ${waits.map(Math.round)} ms`);
    }
  }
  {
    const sent = []; let open;
    const link = M.S.createServerLink({ url: 'http://x', publishableKey: 'k', token: () => 'jwt', offline: () => false, press: M.P.createPressKeys, pause: () => new Promise((r) => { open = r; }),
      fetch: async (u, i) => { if (/hr-accrue/.test(u)) return { ok: true, status: 200, json: async () => ({ ok: true }) }; sent.push(JSON.parse(i.body).p_look || 'put'); return sent.length === 1 || sent.at(-1) === 'put' ? { ok: false, status: 429, json: async () => ({ code: 'hr_too_fast' }) } : { ok: true, status: 200, json: async () => ({ ok: true }) }; } });
    const tick = () => new Promise((r) => setTimeout(r, 5));
    const a = link.rpc('hr_look_set', { p_look: 'old' }); await tick();
    const b = link.rpc('hr_look_set', { p_look: 'new' }); await tick();
    if (await Promise.race([link.accrue({ slot: 0 }).then(() => 'answered'), new Promise((r) => setTimeout(r, 200))]) !== 'answered') fails.push('LA-13 the engine waited behind a busy request');
    if (sent.length !== 1) fails.push(`LA-13 a press went ahead of the one waiting: ${sent.join(', ')}`);
    if (open) open(); await Promise.all([a, b]);
    if (sent.join() !== 'old,old,new') fails.push(`LA-13 presses left as ${sent.join(', ')}`);
    const put = await link.rpc('hr_put_client_states', { p_puts: {}, p_idem: UID });
    if (put.ok || sent.filter((x) => x === 'put').length !== 1) fails.push('LA-13 a background put was asked again behind its writer');
  }
  { // LA-13, refused twice, room for the next one: still in the order pressed; ten refused together share their waits
    const sent = [], waits = []; let last = null, no = 2;
    const link = M.S.createServerLink({ url: 'http://x', publishableKey: 'k', token: () => 'jwt', offline: () => false, press: M.P.createPressKeys, pause: (ms) => { waits.push(ms); return new Promise((r) => setTimeout(r, 5)); },
      fetch: async (u, i) => { const b = JSON.parse(i.body).p_look, busy = no-- > 0; sent.push(b); if (!busy) last = b; return busy ? { ok: false, status: 429, json: async () => ({ code: 'hr_too_fast', message: 'x' }) } : { ok: true, status: 200, json: async () => ({ ok: true }) }; } });
    const a = link.rpc('hr_look_set', { p_look: 'old' }); await new Promise((r) => setTimeout(r, 2));
    await Promise.all([a, link.rpc('hr_look_set', { p_look: 'new' })]);
    if (last !== 'new') fails.push(`LA-13 the last press didn't land last: ${sent.join(', ')}`);
    no = 1e9; waits.length = sent.length = 0;
    const all = await Promise.race([Promise.all(Array.from({ length: 10 }, (_, i) => link.rpc('hr_look_set', { p_look: 'x' + i }))), new Promise((r) => setTimeout(() => r([]), 3000))]);
    if (all.length !== 10 || all.some((r) => r.ok) || waits.length > 6) fails.push(`LA-13 ten refused together: ${all.length} answered after ${waits.length} waits and ${sent.length} asks`);
  }
  // LA-7
  for (const [what, no, code] of [['a refusal', { body: { ok: false, error: 'insufficient_gold' } }, 'insufficient_gold'], ['a rate limit', { status: 429, body: { ok: false, error: 'rate_limited' } }, 'rate_limited'],
    ['a rolled back 500', { status: 500, body: { code: 'XX000', message: 'x' } }, 'http_500'], ['the closed door', { status: 403, body: { code: 'hr_closed' } }, 'http_403']]) {
    const w = fakeWorld({ plan: [no] }), t = linkOf(M, w);
    const r = await t.settle(give(t));
    const got = (r.body && r.body.error) || r.error;
    if (r.ok && r.body.ok || got !== code || w.sent.length !== 1 || t.held) fails.push(`LA-7 ${what} was asked about: ${JSON.stringify(r)} in ${w.sent.length} sends`);
  }

  { // LA-8 through the hero's own session, hunting
    const env = (w) => ({ ok: true, slot: 0, version: 5 + w.loads, now: '2026-12-03T00:00:00Z', name: 'Dane', state: { active_kind: 'combat', gold: w.gold, gold_v: 1 },
      skills: {}, inventory: {}, hunt: { session_id: 'a1111111-1111-4111-8111-111111111111', ended: false, hunt_id: 'mill_cellar' } });
    const late = { status: 409, body: { ok: false, error: 'settle_first', verb: 'shop_buy' } };
    const w = fakeWorld({ plan: ['drop', late, late], load: env, hello: (x) => ({ ...env(x), accrued: true }) }), t = linkOf(M, w);
    const cs = new M.C.CharacterSession({ slot: 0, uid: UID, server: t.link, setTimer: () => 0, clearTimer: () => {}, now: () => t.now });
    await cs.load();
    const r = await t.settle(cs.edgeIntent('shop_buy', { offer: 'supply.a', qty: 1, shown: 10 }));
    if (!r.ok || w.gold !== 990 || keysOf(w) !== 1) fails.push(`LA-8 a resend refused settle_first ended ${JSON.stringify(r)}, paid ${1000 - w.gold} under ${keysOf(w)} keys`);
    /* the first ask refused settle_first wrote nothing: the catch-up's own retry stands */
    const w2 = fakeWorld({ plan: [late], load: env, hello: (x) => ({ ...env(x), accrued: true }) }), t2 = linkOf(M, w2);
    const cs2 = new M.C.CharacterSession({ slot: 0, uid: UID, server: t2.link, setTimer: () => 0, clearTimer: () => {}, now: () => t2.now });
    await cs2.load();
    const r2 = await t2.settle(cs2.edgeIntent('shop_buy', { offer: 'supply.a', qty: 1, shown: 10 }));
    if (!r2.ok || w2.gold !== 990) fails.push('LA-8 a plain settle_first is no longer caught up: ' + JSON.stringify(r2));
    cs.close(); cs2.close();
  }

  { // LA-9
    const bodies = latestBodies(ROOT);
    const called = new Set();
    for (const f of jsFiles(join(ROOT, 'src'))) for (const m of readFileSync(f, 'utf8').matchAll(/[.]rpc[(]'([a-z0-9_]+)'/g)) called.add(m[1]);
    if (called.size < 140) fails.push('LA-9 too few client RPCs were read: ' + called.size);
    for (const n of called) {
      const head = bodies.has(n) ? bodies.get(n).slice(0, bodies.get(n).search(/\breturns\b/i)) : null;
      if (head === null) { fails.push('LA-9 ' + n + ' is on no migration'); continue; }
      const keyed = /\bp_idem\b/i.test(head);
      if (!keyed && !Object.hasOwn(KEYLESS, n)) fails.push('LA-9 ' + n + ' takes no key on the server and is not on KEYLESS: a lost answer can be charged twice');
      if (keyed && Object.hasOwn(KEYLESS, n)) fails.push('LA-9 ' + n + ' takes a key now: take it off KEYLESS');
    }
    for (const n of Object.keys(KEYLESS)) if (!called.has(n)) fails.push('LA-9 KEYLESS names ' + n + ', which the client does not call');
  }

  { // LA-10
    const boot = readFileSync(join(base, 'src/app/boot.js'), 'utf8');
    if ((boot.match(/createServerLink\(\{/g) || []).length !== 1 || !/createServerLink\(\{[^}]*press: G\.createPressKeys,/.test(boot)) fails.push('LA-10 boot does not hand the press layer to its one link');
    if (!/createServerLink\(\{[^}]*kept: tokens\.kept,/.test(boot)) fails.push('LA-10 the link is not told whether the login is held: with the login server down a press reads as signed out');
    if (!/account\.backOnline\(\)/.test(boot)) fails.push('LA-10 boot re-reads nothing when the server can be reached again');
    const w = fakeWorld({ plan: ['drop'] }), t = linkOf(M, w);
    const p = give(t);
    for (let i = 0; i < 12; i++) await tick();
    const n = w.sent.length;
    await t.link.rpc('hr_load', { p_slot: 0 });   // any word from the server
    for (let i = 0; i < 12; i++) await tick();
    if (w.sent.length !== n + 1) fails.push('LA-10 the server answering something else did not wake the press');
    const r = await t.settle(p);
    if (!r.ok || w.gold !== 990) fails.push('LA-10 woken, it ended ' + JSON.stringify(r));
  }

  { // LA-11
    let loads = 0;
    if (!M.R.refusedByServer({ ok: false, status: 0, body: null, error: 'unanswered', closed: false })) fails.push('LA-11 an unanswered press leaves its hero as it was');
    const cs = { slot: 0, status: 'ready', intents: null, load: async () => { loads++; }, resync: async () => { loads++; } };
    const server = { rpc: async () => ({ ok: true, status: 200, body: { ok: true }, closed: false }) };
    const r = await M.T.giveToWorks({ server }, cs, 'weighhouse_hall', 1000);
    if (!r.ok || r.amount !== 1000 || r.total !== null || loads !== 1) fails.push('LA-11 a replayed gift reads ' + JSON.stringify(r));
    const said = M.WK.thanks(r, { name: 'The Weighhouse Hall' });
    if (/–|null|NaN/.test(said) || !/1,000/.test(said)) fails.push('LA-11 a replayed gift says "' + said + '"');
    const p = await M.T.throwPowder({ server, townOf: () => null }, cs, Object.keys((await imp('src/data/gold-sinks.js')).SHOW_FLAMES)[0], 250);
    if (!p.ok || p.price !== 250) fails.push('LA-11 a replayed powder reads ' + JSON.stringify(p));
  }
  { // LA-12
    const sent = [], held = [], piece = '11111111-1111-4111-8111-111111111111';
    const waits = [];
    const link = M.S.createServerLink({ url: 'http://x', publishableKey: 'k', token: () => 'jwt', offline: () => false,
      fetch: async (url, init) => { sent.push([url.split('/').pop(), JSON.parse(init.body)]); if (sent.length < 3) throw new TypeError('connection reset'); return { ok: true, status: 200, json: async () => ({ ok: true, version: 2 }) }; },
      watch: { asked: () => 1, answered() {}, failed() {}, hold: (on) => { held.push(on); } },
      press: (po) => M.P.createPressKeys({ ...po, setTimer: (fn) => { waits.push(fn); } }) });
    const took = [], cs = { slot: 0, status: 'ready', intents: null, load: async (b) => { took.push(b.version); } };
    const p = (await imp('src/session/rare-open.js')).openRare({ server: link }, cs, { id: piece });
    for (let n = 0; n < 6; n++) { for (let i = 0; i < 12; i++) await tick(); for (const go of waits.splice(0)) go(); }
    const r = await soon(p), same = sent.every(([verb, b]) => verb === 'hr_piece_open' && b.p_piece === piece && b.p_slot === 0 && !('p_idem' in b));
    if (!r.ok || sent.length !== 3 || !same || took.join() !== '2' || held.join() !== 'true,false') fails.push('LA-12 a seal whose answer was lost twice ended ' + JSON.stringify({ r, sent, took, held }));
  }
  return fails;
}

const PK = 'src/session/press-keys.js';
const MUTANTS = [
  ['a request refused as busy is given up (LA-13)', 'src/session/server.js', 'if (!ms) break;', 'break;'],
  ['a request refused as busy is asked for ever (LA-13)', 'src/session/server.js', '&& !once && BUSY_MS[me.n];', '&& me.n < 40 && 400;'],
  ['a request refused as busy is asked again at once (LA-13)', 'src/session/server.js', 'line[0].wait * (0.75 + Math.random() / 2)', '0'],
  ['the ones behind a refused press leave with it (LA-13)', 'src/session/server.js', 'const was = me.done; me.done = null; me.go = go; line.push(me);', 'const was = me.done; me.done = null; me.go = go; me.at = ++asks; line.push(me);'],
  ['each refused press waits its own waits (LA-13)', 'src/session/server.js', 'for (const x of line) { x.wait = 0; x.n++; }', 'line[0].wait = 0; line[0].n++;'],
  ['a later press goes ahead of the one waiting (LA-13)', 'src/session/server.js', '(going && !keep && rest)', 'false'],
  ['the engine waits behind a busy request (LA-13)', 'src/session/server.js', '(going && !keep && rest)', '(going && !keep)'],
  ['an old background put is asked again (LA-13)', 'src/session/server.js', '&& !once && BUSY_MS[me.n]', '&& BUSY_MS[me.n]'],
  ['a fresh key on the retry (LA-1)', PK, '        ans = await send(body);\n      }', "        ans = await send({ ...body, [Object.keys(body).find((k) => k === 'p_idem' || k === 'intentId')]: globalThis.crypto.randomUUID() });\n      }"],
  ['a lost answer is an answer (LA-1)', PK, '    if (!p.kept && !lostAnswer(ans)) {', '    if (!p.kept) {'],
  ['the link keys nothing (LA-1)', 'src/session/server.js', "if (args && (typeof args.p_idem === 'string' || (opt && opt.again)) && !BACKGROUND.has(name)) return keys.press(path, args, 'p_idem', (a) => post(path, a));", ''],
  ['a seal\'s lost answer is not asked for again (LA-12)', 'src/session/rare-open.js', ', { again: true }', ''],
  ['the link asks for no lost answer without a key (LA-12)', 'src/session/server.js', " || (opt && opt.again)", ''],
  ['the engine\'s intents are not keyed (LA-1)', 'src/session/server.js', "asked && typeof asked.intentId === 'string' ? keys.press('hr-accrue', asked, 'intentId', ask) : ask(asked);", 'ask(asked);'],
  ['a gateway error is the server\'s word (LA-1)', 'src/session/server.js', "  return ans.status === 0 ? ans.error === 'network' : ans.status >= 500", "  return ans.status === 0 ? ans.error === 'network' : ans.status >= 600"],
  ['a yes cut off on its way is a refusal (LA-1)', 'src/session/server.js', 'cut = res.ok && res.status !== 204;', 'body = null;'],
  ['a background put is held (LA-1)', 'src/session/server.js', '&& !BACKGROUND.has(name)', ''],
  ['nothing changed on a lost answer (LA-2)', 'src/data/refusal-words.js', "  network: 'Couldn\\'t connect. Try again.',", "  network: 'No connection, nothing changed',"],
  ['nothing changed on an unanswered press (LA-2)', 'src/data/refusal-words.js', "  unanswered: 'Couldn\\'t connect. It\\'s safe to try again.',", "  unanswered: 'Not done, nothing changed',"],
  ['a warning nobody answered for says nobody was warned (LA-2)', 'src/shell/intent-words.js', "r.verb === 'hunt_party_warn' && !noAnswer(r)", "r.verb === 'hunt_party_warn'"],
  ['the market takes an unanswered press for a no (LA-2)', 'src/session/market-gesture.js', "r.error === 'unanswered' || ", ''],
  ['a second press of it goes out under its own key (LA-3)', PK, 'x.id === id && (x.kept || x.lost || now() - x.at >= RIDE_MS)', 'x.id === id && x.kept'],
  ['another press of a verb being checked goes out (LA-3)', PK, "      if (!p && Array.from(open).some((x) => x.lost && x.lane === lane)) return Promise.resolve(refusal('held'));\n", ''],
  ['every verb waits on one lost press (LA-3)', PK, 'x.lost && x.lane === lane', 'x.lost'],
  ['a no that raced the press is believed (LA-4)', PK, '(yes(ans) || ans.closed || said === no)', '(yes(ans) || ans.closed || no)'],
  ['a no is never believed (LA-4)', PK, 'yes(ans) || ans.closed || said === no', 'yes(ans) || ans.closed'],
  ['a spent budget ends the asking (LA-4)', PK, "'rate_limited', 'settle_first', 'intent_in_flight'", "'settle_first'"],
  ['a press is made hours later (LA-5)', PK, '        if (now() >= until) break;\n', ''],
  ['an unanswered press forgets its key (LA-5)', PK, '    p.kept = true;\n', '    open.delete(p);\n'],
  ['a known press keeps its key (LA-5)', PK, "{ open.delete(p); return ans; }\n        if (no !== null) said = no;", "{ p.kept = true; p.out = null; return ans; }\n        if (no !== null) said = no;"],
  ['a press made offline is made later (LA-6)', 'src/session/server.js', "error: !res && unsent ? 'offline' : 'network'", "error: 'network'"],
  ['offline on a resend ends the press (LA-6)', PK, "new Set(['offline', 'no_token',", "new Set(['no_token',"],
  ['a rolled back transaction is asked about (LA-7)', 'src/session/server.js', '&& !(ans.body && /^[0-9A-Z]{5}$/.test(ans.body.code))', ''],
  ['a resend refused settle_first is caught up under a new key (LA-8)', PK, "'settle_first', ", ''],
  ['the market drops its key while the login server is down (LA-2)', 'src/session/market-gesture.js', " || r.error === 'auth_unavailable'", ''],
  ['boot does not say whether the login is held (LA-10)', 'src/app/boot.js', ' kept: tokens.kept,', ''],
  ['boot leaves the press layer out (LA-10)', 'src/app/boot.js', ' press: G.createPressKeys,', ''],
  ['a word from the server wakes no press (LA-10)', 'src/session/server.js', '    if (res.status < 500) keys.wake();\n', ''],
  ['an unanswered press re-reads nothing (LA-11)', 'src/session/refusal.js', "  if (ans && ans.error === 'unanswered') return true;", '  if (!ans) return true;'],
  ['a replayed gift says blanks (LA-11)', 'src/shell/windows/havora/works.js', "  if (r.total === null) return t('shop.works_gave', { gold: gold(r.amount) });", ''],
  ['a replayed gift forgets its amount (LA-11)', 'src/session/town-intents.js', 'amount: int(b.amount) ?? amount,', 'amount: int(b.amount),'],
];

runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/lost-answers.mjs', pure, mutants: MUTANTS,
  green: 'one press is one key until its answer is known (LA-1 to LA-13)' })
  .then((code) => process.exit(code));
