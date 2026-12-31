#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/time-offer-card.mjs — THE BLOCK RULE'S ONE OFFER IS A COACH CARD THE SERVER DRIVES (designer, lane/designer-text-1126;
//   12-targets.md section 9.3; src/shell/time-offer-card.js over 1071-work-blocks.sql hr_time_offer_of / hr_time_offer_answer).
//
//   node tests/time-offer-card.mjs            the guard (the replayed chain, real CharacterSessions)
//   node tests/time-offer-card.mjs --mutate   every planted defect (in a temp copy of src, or a SQL one in the live body inside the arm's
//                                             rolled-back transaction) must turn its arm red
//
// mutant-anchors: src/shell/time-offer-card.js src/shell/launcher-coach.js supabase/migrations/1174-block-card-again.sql
// ci-step: db-replay-17 | Block offer card - shown when the server offers, buttons off until it answers, back a week on once the purse doubles
// ci-run: node tests/time-offer-card.mjs
// ci-run: node tools/mutant-gate.mjs node tests/time-offer-card.mjs --mutate
//
//   OC-PLAY    THE CARD, PLAYED: an empty purse shows no card; once the server offers (a purse of 3 days' pay) the coach's own box
//              (launcher-coach.js pointerFor) shows the card before any tip, with Open Services and Not now, and no gold ring
//              marks a tip's control while it owns the box (ringCoach, rowRing; it comes back after the answer); a press on "Open
//              Services" opens the Shop there through the coach's act, every button is off while the answer is out and a second press sends nothing;
//              the answer lands, NO HERO HOLDS A RULE, the card is gone, and A RELOAD (a new CharacterSession) shows none; with the House deed covered its words name the House first (C1-F26)
//   OC-NOT-NOW Not now on another account: the card goes, no rule is set, and a reload with a fuller purse the same day does not offer it
//   OC-AGAIN   THE CARD AGAIN (12-targets 26.5 SG-2, 1174-block-card-again.sql): after Not now at P nothing inside the week (3P) and a
//              forged answer is offer_answered; 8 server days on it comes back at 3P, not at 1.5P, reading as it did; an older card's
//              "Up to 1 a day" (the server's verb) sets the rule, keeps the hero's own ceiling, moves the server's row to 3P today
//              and journals `again`; a reload shows none and a second answer is refused; next time 6P, not 5P; Up to 2 (the top) ends it,
//              even after the hero turns its own rule down in Services.
//              Its mutants are SQL, planted in the live bodies
// Exit: 0 green · 1 a red arm or an escaped mutant · 2 a harness problem.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bootReplay, ROOT } from './schema-replay.mjs';
import { planted } from './_pure-guard.mjs';

const MUTATE = process.argv.includes('--mutate');
const imp = (base, f) => import(pathToFileURL(join(base, f)).href);
const U = (n) => `000000c0-0000-4000-8000-0000000ce${String(n).padStart(3, '0')}`;
const COLORS = '{"head": 13, "body": 5, "legs": 3, "feet": 0}';
const js = (v) => String(JSON.stringify(v === undefined ? null : v)).slice(0, 300);
const clear = (db) => db.query('delete from public.hr_rate_counters');

async function as(db, uid, sql, params) {
  await clear(db);
  await db.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)", [uid, JSON.stringify({ sub: uid, role: 'authenticated' })]);
  await db.query('savepoint as_call');
  await db.exec('set role authenticated');
  try { const r = (await db.query(sql, params)).rows[0]; await db.query('release savepoint as_call'); return r ? Object.values(r)[0] : undefined; }
  catch (e) { await db.query('rollback to savepoint as_call'); throw e; }
  finally { await db.exec('reset role'); await db.query("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)"); }
}
const setPurse = (db, uid, g) => db.query(`insert into public.account_wallet as w (user_id, gold) values ($1, $2)
  on conflict (user_id) do update set gold = excluded.gold, version = w.version + 1, updated_at = now()`, [uid, g]);
/* a hero has used its Stamina: the card sells hours to one with less than its block left (OC-FULL),
   and its Work Time: a hero with some left is sent to Work first (shop-window-pure.mjs SH-15) */
const spend = (db, uid, ms = 0) => db.query(`update public.player_state set stamina_ms = $2, stamina_at = now(), work_ms = 36000000, work_day = (now() at time zone 'utc')::date where user_id = $1`, [uid, ms]);
const rulesOf = async (db, uid) => (await db.query("select slot, up_to from public.hero_time_rules where user_id = $1 and kind = 'hunt' order by slot", [uid])).rows;

async function makeHero(db, uid, n) {
  await db.query('insert into auth.users (id) values ($1) on conflict (id) do nothing', [uid]);
  await db.query('insert into public.profiles (id, display_name) values ($1, $2) on conflict (id) do update set display_name = excluded.display_name', [uid, 'Offer ' + n]);
  const h = await as(db, uid, 'select public.hr_create_hero(0, $1, $2::jsonb, $3::uuid)', ['Offer' + String.fromCharCode(97 + n) + 'x', COLORS, crypto.randomUUID()]);
  if (!h || h.ok !== true) throw Object.assign(new Error('hr_create_hero refused: ' + js(h)), { harness: true });
  await spend(db, uid);
}

/* The client as the page has it: a viewed CharacterSession whose every rpc is the real verb, the account, and a shell context with no
   window open (the coach's box is drawn). `calls` counts the verbs sent. */
async function client(base, db, uid) {
  const { CharacterSession } = await imp(base, 'src/session/character-session.js');
  const calls = [];
  const server = {
    rpc: async (name, args) => {
      calls.push(name);
      const keys = Object.keys(args);
      const body = await as(db, uid, `select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(', ')}) as r`,
        keys.map((k) => (args[k] !== null && typeof args[k] === 'object' ? JSON.stringify(args[k]) : args[k])));
      return { ok: true, status: 200, body, closed: false };
    },
    accrue: async () => ({ ok: false, status: 0, error: 'network' }),
  };
  const cs = new CharacterSession({ slot: 0, uid, server, viewed: true, setTimer: () => 0, clearTimer: () => {}, now: () => Date.now() });
  await cs.load();
  const account = { server, characters: () => [cs] };
  const went = [];
  const wm = { openIds: () => [], rows: () => [], isOpen: () => false, goTo: (id, o) => { went.push(id + '/' + (o && o.tab)); return true; } };
  return { cs, calls, went, ctx: { character: cs, account, wm, now: null, doc: null, peers: () => [cs] } };
}
/* A shell box whose every control is on screen (ringCoach's roots): the ring lands on the first selector of the card's way. */
const ringRoot = () => {
  const el = { getClientRects: () => [1], closest: () => null, parentElement: null, hasAttribute: () => false, setAttribute: () => {}, removeAttribute: () => {} };
  /* no card waits for room (?ui=iron, iron-tip.js: `.is-coach-waiting`), or the ring would rightly stay away */
  return { querySelector: (q) => (q === '.is-coach-waiting' ? null : el), querySelectorAll: () => [] };
};
/* A press on one of the card's buttons, as the shell hands it to the coach's act. */
const pressOn = (go) => ({ type: 'click', target: { closest: (q) => (q === '[data-hs-act="time-offer"]' ? { hasAttribute: (a) => a === 'data-go' && go } : null) } });
/* A choice as a card from before 2026-12-18 sends it (the server's verb still takes one), then the hero read again */
const chose = async (db, uid, n, cs) => { const r = await as(db, uid, 'select public.hr_time_offer_answer(0, $1, $2::uuid, null) as r', [n, crypto.randomUUID()]); await cs.load(); return r; };
const BUTTONS = /<button[^>]*data-hs-act="time-offer"[^>]*>([^<]+)</g;
const buttonsOf = (html) => [...html.matchAll(BUTTONS)].map((m) => m[1]);
/* the coach's own copy of the card comes with the first offer it reads (launcher-coach.js offerOf): asked for, then waited for */
const arrive = async (coach, ctx) => { for (let i = 0; i < 400 && !/time_offer/.test(coach.pointerFor(ctx)); i++) await new Promise((r) => setTimeout(r, 5)); };
const settle = async (card, cs) => { for (let i = 0; i < 400 && /time_offer:wait/.test(card.offerCardHtml(cs)); i++) await new Promise((r) => setTimeout(r, 5)); };

const ARMS = {
  'OC-PLAY': async (base, db) => {
    const p = [];
    const card = await imp(base, 'src/shell/time-offer-card.js'), coach = await imp(base, 'src/shell/launcher-coach.js');
    const { HUNT_TUTORIAL } = await imp(base, 'src/data/hunt-tutorial.js');
    const X = U(1);
    await makeHero(db, X, 1);
    await setPurse(db, X, 0);
    let c = await client(base, db, X);
    if (card.offerCardHtml(c.cs) || /time_offer/.test(coach.pointerFor(c.ctx))) p.push('an empty purse shows the card');
    await setPurse(db, X, 10000000000);
    await c.cs.load();
    const html = card.offerCardHtml(c.cs);
    await arrive(coach, c.ctx);
    const buttons = buttonsOf(html);
    if (js(buttons) !== js(['Open Services', 'Not Now'])) p.push('the offered card reads ' + html.slice(0, 200));
    /* critic 2026-12-13 C1-F26: the purse covers the House (gold alone, the server's home section), so the card names it before the block */
    if (!/Enough gold for the House\. Gold also buys extra hunting time each day\./.test(html) || /filling up/.test(html)) p.push('the card pushes the block over the House: ' + html.slice(0, 300));
    if (!coach.pointerFor(c.ctx).includes('data-tutorial="time_offer"')) p.push('the coach box shows a tip, not the offer: ' + coach.pointerFor(c.ctx).slice(0, 120));
    /* while the offer owns the coach's box no ring marks a tip's control: neither the icon row's (rowRing) nor the shell's (ringCoach) */
    const tip = HUNT_TUTORIAL.find((k) => k.id === 'to_the_cellar');
    if (coach.ringCoach(c.ctx, tip, [ringRoot()]) || coach.rowRing(c.ctx, new Set()) !== null) p.push('a tip\'s control is ringed while the offer is up');
    /* the press, through the coach's own act */
    if (!coach.actCoach(c.ctx, null, 'time-offer', pressOn(true))) p.push('the coach did not take the card\'s press');
    const wait = card.offerCardHtml(c.cs);
    if (!/time_offer:wait/.test(wait) || (wait.match(/ disabled>/g) || []).length !== 2) p.push('the buttons are not all off while the answer is out: ' + wait.slice(0, 200));
    const twice = await card.answerOffer(c.ctx, true);
    await settle(card, c.cs);
    if (twice.ok || c.calls.filter((n) => n === 'hr_time_offer_answer').length !== 1) p.push('a second press while the first was out was sent: ' + js(c.calls));
    /* ONE PRESS BUYS NOTHING AND SETS NOTHING (2026-12-18): it opened the Shop's Services, once, and no hero holds a rule */
    if ((await rulesOf(db, X)).length) p.push('one press on the card set the rule ' + js(await rulesOf(db, X)));
    if (js(c.went) !== js(['shop/services'])) p.push('the press opened ' + js(c.went));
    if (card.offerCardHtml(c.cs) || /time_offer/.test(coach.pointerFor(c.ctx))) p.push('the card stays after the answer: ' + card.offerCardHtml(c.cs).slice(0, 120));
    /* the offer gone, the tip's ring comes back (the control the card names) */
    if (!coach.ringCoach(c.ctx, tip, [ringRoot()])) p.push('the tip\'s ring did not come back after the answer');
    /* a reload: a new CharacterSession, read from the server */
    c = await client(base, db, X);
    if (card.offerCardHtml(c.cs)) p.push('a reload shows the card again');
    return p;
  },

  'OC-NOT-NOW': async (base, db) => {
    const p = [];
    const card = await imp(base, 'src/shell/time-offer-card.js'), coach = await imp(base, 'src/shell/launcher-coach.js');
    const Y = U(2);
    await makeHero(db, Y, 2);
    await setPurse(db, Y, 10000000000);
    let c = await client(base, db, Y);
    if (!card.offerCardHtml(c.cs)) { p.push('a full purse shows no card'); return p; }
    await arrive(coach, c.ctx);
    /* OC-FULL: at full Stamina there is nothing to sell (outside audit 2026-12-25: hours at 236,140 gp the first morning, every hero at 12h) */
    await spend(db, Y, 36000000);
    c = await client(base, db, Y);
    if (card.offerCardHtml(c.cs)) p.push('a hero at full Stamina is offered more hours');
    await spend(db, Y);
    c = await client(base, db, Y);
    /* never in a hunt, where it lay on the fight; back once the hunt has ended */
    const inHunt = (ended) => { const o = Object.create(c.cs); o.read = (k) => (k === 'hunt' ? { session_id: 's', hunt_id: 'mill_cellar', ended } : c.cs.read(k)); return card.offerCardHtml(o); };
    if (inHunt(false)) p.push('the card lies on an open hunt');
    if (!inHunt(true)) p.push('the card never comes back once the hunt has ended');
    coach.actCoach(c.ctx, null, 'time-offer', pressOn(false));
    await settle(card, c.cs);
    if (card.offerCardHtml(c.cs)) p.push('Not now left the card up');
    if ((await rulesOf(db, Y)).length) p.push('Not now set a rule ' + js(await rulesOf(db, Y)));
    await setPurse(db, Y, 30000000000);
    c = await client(base, db, Y);
    if (card.offerCardHtml(c.cs) || /time_offer/.test(coach.pointerFor(c.ctx))) p.push('a reload after Not now offers the card again');
    return p;
  },

  /* THE CARD AGAIN (12-targets 26.5 SG-2, 1174-block-card-again.sql): Not now at P; nothing inside the week, even at 3P, and a forged
     answer is refused; a week on the card comes back at 3P (twice P), not at 1.5P; "Up to 1 a day" through the coach sets the rule, keeps
     the hero's own ceiling, moves the server's row to 3P today and journals it; the next time needs 6P; Up to 2 (the top) ends it. */
  'OC-AGAIN': async (base, db) => {
    const p = [];
    const card = await imp(base, 'src/shell/time-offer-card.js'), coach = await imp(base, 'src/shell/launcher-coach.js');
    const Z = U(3), P = 1000000000;
    const weekOn = (days = 8) => db.query(`update public.account_time_offers set answered_at = answered_at - make_interval(days => $2) where user_id = $1 and kind = 'hunt'`, [Z, days]);
    const shown = (c) => card.offerCardHtml(c.cs);
    const rowOf = async () => (await db.query(`select up_to, purse, (answered_at at time zone 'utc')::date = (now() at time zone 'utc')::date as today
      from public.account_time_offers where user_id = $1 and kind = 'hunt'`, [Z])).rows[0] || null;
    await makeHero(db, Z, 3);
    await setPurse(db, Z, P);
    let c = await client(base, db, Z);
    if (!shown(c)) { p.push('a full purse shows no card'); return p; }
    coach.actCoach(c.ctx, null, 'time-offer', pressOn(false));
    await settle(card, c.cs);
    const first = await rowOf();
    if (shown(c) || !first || first.up_to !== 0 || Number(first.purse) !== P) p.push('Not now left the card ' + (shown(c) ? 'up' : 'down') + ' and the row ' + js(first));
    /* inside the week: no card at 3P, and an answer the server does not offer is refused */
    await setPurse(db, Z, 3 * P);
    c = await client(base, db, Z);
    if (shown(c)) p.push('inside the week a tripled purse shows the card');
    const forged = await as(db, Z, 'select public.hr_time_offer_answer(0, 1, $1::uuid, null) as r', [crypto.randomUUID()]);
    if (!forged || forged.error !== 'offer_answered' || (await rulesOf(db, Z)).length) p.push('an answer inside the week answered ' + js(forged) + ', rules ' + js(await rulesOf(db, Z)));
    /* a week on: the card at twice P, not at 1.5P */
    await weekOn();
    await setPurse(db, Z, 3 * P / 2);
    c = await client(base, db, Z);
    if (shown(c)) p.push('a week on, 1.5x the answered purse shows the card');
    await setPurse(db, Z, 3 * P);
    c = await client(base, db, Z);
    const html = shown(c);
    const buttons = buttonsOf(html);
    if (js(buttons) !== js(['Open Services', 'Not Now']) || !coach.pointerFor(c.ctx).includes('data-tutorial="time_offer"')) {
      p.push('a week on at 3x the card reads ' + html.slice(0, 200));
      return p;
    }
    /* the hero's own ceiling, set in Services, survives the card */
    const ceil = await as(db, Z, "select public.hr_time_auto_set('hunt', 0, 1, 777777, $1::uuid) as r", [crypto.randomUUID()]);
    if (!ceil || ceil.ok !== true) p.push('the hero\'s own rule answered ' + js(ceil));
    c = await client(base, db, Z);
    if (!shown(c)) p.push('a hero at Up to 1 hides the card again');
    await chose(db, Z, 1, c.cs);
    const again = await rowOf();
    const rule = (await db.query("select up_to, max_price from public.hero_time_rules where user_id = $1 and kind = 'hunt'", [Z])).rows;
    const led = (await db.query("select meta from public.player_ledger where user_id = $1 and intent = 'time_offer:hunt:1' and gold = 0", [Z])).rows;
    if (shown(c) || !again || again.up_to !== 1 || Number(again.purse) !== 3 * P || again.today !== true) p.push('Up to 1 again left the card ' + (shown(c) ? 'up' : 'down') + ', the row ' + js(again));
    if (js(rule) !== js([{ up_to: 1, max_price: '777777' }]) && js(rule) !== js([{ up_to: 1, max_price: 777777 }])) p.push('the rule after Up to 1 again reads ' + js(rule));
    if (led.length !== 1 || led[0].meta.again !== true || !led[0].meta.was || led[0].meta.was.up_to !== 0) p.push('the answer again journalled ' + js(led));
    c = await client(base, db, Z);
    if (shown(c)) p.push('a reload after the answer again shows the card');
    const twice = await as(db, Z, 'select public.hr_time_offer_answer(0, 2, $1::uuid, null) as r', [crypto.randomUUID()]);
    if (!twice || twice.error !== 'offer_answered') p.push('a second answer again answered ' + js(twice));
    /* the next time it needs twice 3P */
    await weekOn();
    await setPurse(db, Z, 5 * P);
    c = await client(base, db, Z);
    if (shown(c)) p.push('a week on, 5P after a 3P answer shows the card');
    await setPurse(db, Z, 6 * P);
    c = await client(base, db, Z);
    if (!shown(c)) { p.push('a week on, 6P after a 3P answer shows no card'); return p; }
    await chose(db, Z, 2, c.cs);
    if (js((await rulesOf(db, Z)).map((r) => r.up_to)) !== js([2])) p.push('Up to 2 again set ' + js(await rulesOf(db, Z)));
    /* the top choice: never again, even once the hero turns its own rule down in Services (the account's answer is what is asked again) */
    const down = await as(db, Z, "select public.hr_time_auto_set('hunt', 0, 1, null, $1::uuid) as r", [crypto.randomUUID()]);
    if (!down || down.ok !== true) p.push('the hero\'s own rule down answered ' + js(down));
    await weekOn(30);
    await setPurse(db, Z, 100 * P);
    c = await client(base, db, Z);
    if (shown(c)) p.push('an account that answered the top choice is offered the card again');
    return p;
  },
};

/* A SQL mutant planted in the live body (each anchor once), inside the arm's rolled-back transaction. */
async function plantSql(db, m) {
  const def = (await db.query('select pg_get_functiondef($1::regprocedure) as d', [m.fn])).rows[0].d;
  if (def.split(m.find).length !== 2) throw Object.assign(new Error('SQL mutant anchor not found once in ' + m.fn + ': ' + m.find.slice(0, 60)), { harness: true });
  await db.exec(def.replace(m.find, m.repl));
}

async function runArms(base, db, sql = null) {
  const out = [];
  for (const [name, fn] of Object.entries(ARMS)) {
    await db.query('begin');
    let problems;
    try { if (sql) await plantSql(db, sql); problems = await fn(base, db); } catch (e) { problems = [(e.harness ? 'HARNESS: ' : 'THREW: ') + String(e.message).slice(0, 300)]; }
    finally { await db.query('rollback'); }
    out.push({ name, problems });
  }
  return out;
}

const src = (f) => readFileSync(join(ROOT, f), 'utf8');
const swap = (f, from, to) => { const s = src(f); if (s.split(from).length !== 2) throw new Error(`mutant anchor not found once in ${f}: ${from.slice(0, 60)}`); return { [f]: s.replace(from, to) }; };
const CARD = 'src/shell/time-offer-card.js', COACH = 'src/shell/launcher-coach.js';
const MUTANTS = [
  { arm: 'OC-PLAY', why: 'the buttons stay on while the answer is out', over: () => swap(CARD, "const off = sc.pending ? ' disabled' : '';", "const off = '';") },
  { arm: 'OC-PLAY', why: 'a card with no offer from the server', over: () => swap(CARD, "  if (!o || (o.kind !== 'hunt' && o.kind !== 'works')) return null;", "  if (!o || (o.kind !== 'hunt' && o.kind !== 'works')) return { kind: 'hunt', choices: [1, 2], threshold: null };") },
  { arm: 'OC-NOT-NOW', why: 'hours are sold to a hero at full Stamina (OC-FULL)', over: () => swap(CARD, 'left && block && left.shownMs >= block.blockMs ? null : o', 'o') },
  { arm: 'OC-PLAY', why: 'one press sets the daily buy for every hero', over: () => swap(CARD, 'answerTimeOffer(ctx.account, cs, 0, o.kind)', 'answerTimeOffer(ctx.account, cs, go ? 1 : 0, o.kind)') },
  { arm: 'OC-PLAY', why: 'the press opens nothing', over: () => swap(CARD, "  if (go) {\n", "  if (false) {\n") },
  { arm: 'OC-PLAY', why: 'a tip takes the offer\'s place', over: () => swap(COACH, '  if (offer) return offer;\n', '') },
  { arm: 'OC-PLAY', why: 'the coach does not route the card\'s press', over: () => swap(COACH, '  if (OFFER.body && OFFER.body.actTimeOffer(ctx, el, action, ev, (id) => markCoachRead(ctx.character, { id }))) return true;\n', '') },
  { arm: 'OC-PLAY', why: 'the tip\'s ring stays on its control while the offer is up', over: () => swap(COACH, '  const all = offerOwnsCoach(ctx) ? [] : ringPlan(', '  const all = false ? [] : ringPlan(') },
  { arm: 'OC-PLAY', why: 'the ring never comes back after the answer', over: () => swap(COACH, '  return !!said && !!said.offerShown(cs) && !coachCovered(wm);', '  return !!cs;') },
  { arm: 'OC-PLAY', why: 'the card pushes the block over a covered House (C1-F26)', over: () => swap(CARD, "goldFirstWords(cs) || t('coach.offer')", "t('coach.offer')") },
  { arm: 'OC-NOT-NOW', why: 'the card lies on the fight again', over: () => swap(CARD, 'cs && !(h && !h.ended) ? timeOfferOf(cs)', 'cs ? timeOfferOf(cs)') },
  { arm: 'OC-NOT-NOW', why: 'Not now is never sent', over: () => swap(CARD, 'if (b) answerOffer(', "if (b && b.hasAttribute('data-go')) answerOffer(") },
  /* THE CARD AGAIN, planted in the live bodies of 1174-block-card-again.sql */
  { arm: 'OC-AGAIN', why: 'the card comes back inside the week', sql: { fn: 'public.hr_time_offer_of(uuid)', find: '>= c_again_days, false);', repl: '>= 0, false);' } },
  { arm: 'OC-AGAIN', why: 'the card comes back before the purse doubles', sql: { fn: 'public.hr_time_offer_of(uuid)',
    find: 'if v_again and v_purse < c_again_x * coalesce(v_was, 0) then', repl: 'if false then' } },
  { arm: 'OC-AGAIN', why: 'the top choice is offered again', sql: { fn: 'public.hr_time_offer_of(uuid)', find: 'coalesce(v_up < v_top and', repl: 'coalesce(v_up <= v_top and' } },
  { arm: 'OC-AGAIN', why: 'an answered card is answered again while it is not offered', sql: { fn: 'public.hr_time_offer_answer(integer,integer,uuid,text)',
    find: "(public.hr_time_offer_of(v_uid)->>'again') is not distinct from 'true'", repl: 'true' } },
  { arm: 'OC-AGAIN', why: 'the answer again keeps the old purse', sql: { fn: 'public.hr_time_offer_answer(integer,integer,uuid,text)',
    find: 'set up_to = coalesce(p_up_to, 0), purse = v_purse, answered_at = now()', repl: 'set up_to = coalesce(p_up_to, 0), answered_at = now()' } },
  { arm: 'OC-AGAIN', why: 'the answer again keeps the old day', sql: { fn: 'public.hr_time_offer_answer(integer,integer,uuid,text)',
    find: 'set up_to = coalesce(p_up_to, 0), purse = v_purse, answered_at = now()', repl: 'set up_to = coalesce(p_up_to, 0), purse = v_purse' } },
  { arm: 'OC-AGAIN', why: 'the card clears the hero\'s own ceiling', sql: { fn: 'public.hr_time_offer_answer(integer,integer,uuid,text)',
    find: '(select r.max_price from public.hero_time_rules r where r.user_id = v_uid and r.slot = h.slot and r.kind = s.offer_kind)', repl: 'null' } },
  { arm: 'OC-AGAIN', why: 'the answer again is not journalled', sql: { fn: 'public.hr_time_offer_answer(integer,integer,uuid,text)',
    find: 'if v_again or not (v_kind = s.offer_kind and coalesce(p_up_to, 0) <> 0) then', repl: 'if not (v_kind = s.offer_kind and coalesce(p_up_to, 0) <> 0) then' } },
];

async function main() {
  let db;
  try { ({ db } = await bootReplay()); } catch (e) { console.error('✗ the chain would not replay: ' + String(e.message).slice(0, 400)); process.exit(2); }
  if (!MUTATE) {
    const out = await runArms(ROOT, db);
    let red = 0;
    for (const { name, problems } of out) {
      if (problems.some((x) => x.startsWith('HARNESS'))) { console.error(`✗ ${name}: ${problems.join(' | ')}`); process.exit(2); }
      console.log(`${problems.length ? '✗' : '✓'} ${name}${problems.length ? ': ' + problems.join(' | ') : ''}`);
      red += problems.length ? 1 : 0;
    }
    console.log(red ? `time-offer-card: ${red} arm(s) red` : `time-offer-card: ${out.length} arms green`);
    process.exit(red ? 1 : 0);
  }
  const CONTROL = !!process.env.HR_MUTANT_CONTROL;
  console.log(`[mutants] ${MUTANTS.length}`);
  let escaped = 0;
  for (const [i, m] of MUTANTS.entries()) {
    let caught = false, note = '';
    try {
      const out = m.sql ? await runArms(ROOT, db, CONTROL ? null : m.sql) : await planted(CONTROL ? {} : m.over(), (base) => runArms(base, db));
      const mine = out.find((o) => o.name === m.arm);
      caught = !!(mine && mine.problems.length && !mine.problems.some((x) => x.startsWith('HARNESS')));
      note = mine ? mine.problems.join(' | ').slice(0, 140) : 'no such arm';
    } catch (e) { note = 'PLANT FAILED: ' + String(e.message).slice(0, 140); }
    console.log(`[mutant] OC${i + 1} ${caught ? 'caught' : 'survived'}`);
    console.log(`${caught ? '✓ caught' : '✗ ESCAPED'}  ${m.arm}  ${m.why}${caught ? '' : '  (' + note + ')'}`);
    if (!caught) escaped++;
  }
  console.log(escaped ? `time-offer-card --mutate: ${escaped} mutant(s) escaped` : `time-offer-card --mutate: all ${MUTANTS.length} mutants caught`);
  process.exit(escaped ? 1 : 0);
}
await main();
