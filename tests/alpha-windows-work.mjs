#!/usr/bin/env node
// screen: tablet (the old Work window and its jobs list; a computer's bench is read by work-iron)
// mutant-rule-functions: checks pure jobsRules jobWordRules
// mutant-runner-functions: main
// ════════════════════════════════════════════════════════════════════════
// tests/alpha-windows-work.mjs — THE WORK WINDOW (THE JOBS LIST, THE WORK DAY, THE HEARTH, THE TRADES) AND THE SKILLS, IN A REAL CHROMIUM.
//
//   node tests/alpha-windows-work.mjs                  the rules
//   node tests/alpha-windows-work.mjs --mutate         every planted defect must turn a rule RED
//   node tests/alpha-windows-work.mjs --pure           its pure rules only (no browser)
//   node tests/alpha-windows-work.mjs --mutate --only=<prefix>   just the mutants whose name starts so
//   node tests/alpha-windows-work.mjs --mutate --shard=K/N   the Kth of N shards, balanced by measured seconds (CI splits them)
//   node tests/alpha-windows-work.mjs --shard-plan   no browser: smoke.yml's shards cover every mutant once, each in budget
//   node tests/alpha-windows-work.mjs --shots <dir>  also write the visual-gate screenshots (1440x900 and 922x423)
//
// mutant-anchors: src/shell/windows/work.js src/shell/windows/hunts.js src/shell/job-words.js src/shell/windows/work-jobs.js src/shell/windows/work-iron/order.js src/styles/iron-work.css src/shell/windows/skills.js src/session/trade-sections.js src/session/job-quotes.js src/session/tutorial-sections.js src/shell/launcher-coach.js src/shell/windows/shop.js src/shell/windows/item-tip.js src/styles/shell.css src/data/text/shop.js src/data/shell-windows.js
// mutant-writes-tree: no — page mutants are served overrides (tests/_alpha-windows.mjs pageRun), pure ones planted into a temp copy of src (tickerMutant)
//
// One of the alpha windows' guards, split from tests/alpha-windows.mjs (2026-11-19, arch audit item 7): tests/_alpha-windows.mjs
// is the harness they share (play.html with supabase-js and the REST paths stubbed, the character's envelope
// tests/fixtures/alpha-envelope.json) and says which guard holds which window's rules.
//
// THE BENCH CUT (docs/design/redesign/09-crafting.md 4.17, lane/bench-cut-client): the Work window's Jobs list is the town work. The
// guard's old subjects left with the client's bench and are retired with it (CLAUDE.md 3.6): the gathering and bench rows (AW-22's rows,
// AW-22F, AW-22X), the station sort (AW-76), the bench rows' compare and ladder (AW-102), the town ticker (AW-24, TK-1 .. TK-10) and the
// tool lines (AW-60's). Their unique catches are re-aimed here at the Jobs list. (The fuel run's own, its row, its spent instant, its count,
// its end line and its hearth line in the Work window, left with the fuel runs and the old Inner Flame skill, lane/cloud-retire-flame-skill
// 2026-12-05.)
//   AW-J1 PURE   the Jobs section's reader keeps only well-formed recipes and the server's quote or refusal; the work day reads the server's
//                cap and what is left; a trade's unlock names the job its next Level opens; a trade's bar is drawn only while the server's
//                XP sits inside the server's Level
//   AW-J2 PURE   what a job stops and what stops a job, in the words a player reads: the strip and the roster, every press that would be
//                refused, the raise HRJ01, a refused start, every shut row with the hero's own number; a job past its end is read again;
//                the done line and the away line in the server's own result; a refusal naming a retired fuel run reads the plain words;
//                a quote labels its time and a short job's dot before its link is the line's own (AW-J2t, qa-mid-1211 a and b)
//   AW-22 THE JOBS LIST (in the page): G opens the Work window on the work day, the Jobs list and the trades, every number the server's;
//         no gathering or bench row is drawn; Start is ONE hr_trade_job_start naming the quote's recipe, count and fee; the running job's
//         line and its Stop come from the server's next read and survive a reload; Stop is ONE hr_trade_job_end, early
//   AW-WB THE WORKSTATIONS IN TODAY'S WINDOW, desktop and phone: a job behind a tier says which, Buy asks and the yes sends ONE hr_bench_buy_shown, a worn
//         tool's price is in the quote and in the Start; off, the card and the fee are as before
//   AW-FIT A TRADE'S TOOL FITTING, desktop and phone: the card's picker lists every fitting and what it does, one not owned is off; a pick is ONE
//         hr_work_fit_set and its answer stands at once; the line says the time left, what a start takes, that none is left, or that it does nothing here
//   AW-60 the windows say what an item is for (the Shop's Sell all junk, the House's short material, a ground's materials, a stack no one buys)
//   AW-17 the skills are two ledgers (the combat one inside the Character window, tests/character-window.mjs); neither ledger scrolls at 922x423
//         (the trades are the Work window's Skills tab); a character that has never fought sees the pointer to Hunts
//   AW-J9 THE IRON WORK BOARD IN A HUNT AT 1366x768 (?ui=iron): the picked job's Start is in view, off, and says why no job can start
//   AW-73 ON A PHONE THE CARD'S CROSS IS DRAWN IN ITS BUTTON (door panel 2026-11-04): static, it lay over the words in the middle of every closable card
// ════════════════════════════════════════════════════════════════════════
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, tradeJobsFixture, quotesAnswer } from './_client-harness.mjs';
import { leftAs } from './_left.mjs';
import { wait, reloadAndPlay, pushEnvelope, openWin, sent, pageRun, plain, mutate, shardPlan, tickerMutant } from './_alpha-windows.mjs';

/* AW-J1 PURE: the Work window's readers over the src at `base` (a temp copy of src a `jobs:` mutant was planted into, JUDGES below). */
async function jobsRules(base) {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const TS = await imp('src/session/trade-sections.js');
  const JQ = await imp('src/session/job-quotes.js');
  const TU = await imp('src/session/tutorial-sections.js');
  const BU = await imp('src/shell/windows/inventory/bury.js');
  const LC = await imp('src/shell/launcher-coach.js');
  const SK = await imp('src/shell/windows/skills.js');
  const TP = await imp('src/session/town-poll.js');
  const { tradeXpTable } = await imp('src/core/trades.js');
  const at = (sections) => ({ read: (k) => sections[k] });
  const now = '2026-11-01T12:00:00.000Z';
  /* the section: a recipe with no face or no id is dropped; an open quote and a refusal each read as the server sent them */
  const sec = tradeJobsFixture(now, { smithing: 5 });
  sec.recipes.push({ id: 'bar_b0', name: 'Smelt Bronze Bars', trade: 'smithing', face: 'bronze_bar', r_level: 1, inputs: { copper_ore: 1, tin_ore: 1 }, quote: { ok: false, error: 'short_inputs' } },
    { id: 'Bad Id', name: 'x', trade: 'smithing', face: 'bronze_bar', quote: { ok: true, count: 1, fee: 0 } }, { id: 'no_face', name: 'x', trade: 'smithing', quote: { ok: true, count: 1, fee: 0 } });
  /* THE ONE READ (hr_trade_job_quotes): the section is { trades, job }, the rows, the last job and the stock are the read's */
  const lean = { trades: sec.trades, job: null };
  sec.last = { id: 'x', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', settled_at: now, result: { end: 'early', attempts: 2, plain: 2, xp: 1440 } };
  sec.stock = { iron_bar: { fine: 3, master: 1 } };
  /* the company's real use an hour of its hunting (1646-kit-real-hours.sql): only well-named goods at a positive rate */
  sec.use = { hours: 3, per_hour: { cooked_swordfish: 60, mana_potion: '10.5', 'Bad Id': 5, turnip_juice: -1, rune_blank: 0 } };
  const seen = { asks: [], answer: () => ({ ok: true, body: quotesAnswer(sec, now, 7) }) };
  const heroOf = (slot = 0) => ({ slot, status: 'live', clock: 0, sections: { trade_jobs: lean }, record: { version: 7 }, now() { return this.clock; }, serverNow() { return Date.parse(now) + this.clock; }, read(k) { return this.sections[k]; }, load: async () => {}, resync: async () => {} });
  const account = { server: { rpc: async (name, args) => { seen.asks.push([name, args]); return seen.answer(name, args); } } };
  const ask = async (cs, opened) => { const went = JQ.askJobQuotes(account, cs, opened); await new Promise((r) => setTimeout(r, 0)); return went; };
  const cs = heroOf();
  const s = TS.tradeJobsOf(cs);
  if (!s || s.trades.smithing.level !== 5) fails.push('AW-J1 the lean section reads ' + JSON.stringify(s));
  if (!JQ.jobListOf(cs).loading || JQ.jobListOf(cs).rows.length) fails.push('AW-J1 a list not asked for yet reads ' + JSON.stringify(JQ.jobListOf(cs)));
  const went = await ask(cs, true), list = JQ.jobListOf(cs);
  if (!went || JSON.stringify(seen.asks) !== '[["hr_trade_job_quotes",{"p_slot":0}]]') fails.push('AW-J1 the read asked ' + JSON.stringify(seen.asks));
  if (list.loading || list.off || list.rows.map((r) => r.id).join() !== 'meal_b0,bar_b0') fails.push('AW-J1 the Jobs list reads ' + JSON.stringify(list));
  if (!list.last || list.last.plain !== 2 || list.last.xp !== 1440 || !list.stock.iron_bar || list.stock.iron_bar.fine !== 3) fails.push('AW-J1 the last job and the stock read ' + JSON.stringify([list.last, list.stock]));
  if (JSON.stringify(list.use) !== '{"cooked_swordfish":60,"mana_potion":10.5}') fails.push('AW-J1 the company\'s real use an hour reads ' + JSON.stringify(list.use));
  const [open, shut] = list.rows;
  if (!open || !open.quote || !open.quote.ok || open.quote.count !== 10 || open.quote.fee !== 0 || open.quote.lenMs !== 4 * 3600000 || !shut || !shut.quote || shut.quote.ok || shut.quote.error !== 'short_inputs')
    fails.push('AW-J1 the quotes read ' + JSON.stringify([open && open.quote, shut && shut.quote]));
  if (!JQ.jobListOf(heroOf(1)).loading) fails.push('AW-J1 another hero reads this one\'s quotes');
  /* WHEN IT READS AGAIN (HANDOFFS bench-cut-quotes item 4): not while nothing moved; the record is newer (a start or an end landed), never two
     in ASK_EVERY_MS; never for that while a job runs; the job ended, at once; past until */
  const JOB = { id: '11111111-1111-4111-8111-111111111111', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', band: 0, count: 10, fee: 0,
    level: 3, started_at: now, ends_at: new Date(Date.parse(now) + 4 * 3600000).toISOString(), attempt_ms: 1440000, due: false };
  const reads = [];
  cs.clock = 20000; reads.push(await ask(cs));
  cs.record.version = 8; reads.push(await ask(cs)); cs.clock += 4000; reads.push(await ask(cs, true));
  cs.sections.trade_jobs = { ...lean, job: JOB }; cs.record.version = 12; cs.clock = 60000; reads.push(await ask(cs));
  cs.sections.trade_jobs = lean; seen.answer = () => ({ ok: true, body: quotesAnswer(sec, now, 12) }); cs.clock += 500; reads.push(await ask(cs)); cs.clock += 20000; reads.push(await ask(cs));
  cs.clock = 13 * 3600000; reads.push(await ask(cs));
  if (reads.join() !== 'false,true,false,false,true,false,true') fails.push('AW-J1 the reads asked again: ' + reads.join());
  /* a job started and stopped between two reads: its end asks at once, though nothing else moved */
  seen.answer = () => ({ ok: true, body: { ...quotesAnswer(sec, now, 12), until: '2027-01-01T00:00:00Z' } });
  cs.clock += 10000; await ask(cs, true);
  cs.sections.trade_jobs = { ...lean, job: JOB }; await ask(cs);
  cs.sections.trade_jobs = lean;
  if (!(await ask(cs))) fails.push('AW-J1 a job that came and went between two reads asked nothing');
  /* THE PURSE AND THE STORAGE THE QUOTES WERE READ AT (item 4: another hero's hunt or job moves them, this hero's version does not): read again,
     at most one in MOVED_EVERY_MS; a Storage move no job uses, and a purse that moves while this hero hunts, ask nothing */
  cs.sections.state = { active_kind: 'idle', gold: 100, gold_v: 1 };
  cs.clock += 30000; await ask(cs, true);
  const moves = [];
  cs.clock += 20000; cs.sections.state = { active_kind: 'idle', gold: 90, gold_v: 2 }; moves.push(await ask(cs));
  cs.clock += 6000; cs.sections.state = { active_kind: 'idle', gold: 80, gold_v: 3 }; moves.push(await ask(cs)); cs.clock += 5000; moves.push(await ask(cs));
  cs.clock += 20000; cs.sections.bank = { rat_tail: 4 }; moves.push(await ask(cs)); cs.sections.bank = { shrimp: 4 }; moves.push(await ask(cs));
  cs.clock += 20000; cs.sections.hunt = { session_id: 'h1', hunt_id: 'mill_cellar' }; cs.sections.state = { active_kind: 'combat', active_id: 'mill_cellar', gold: 70, gold_v: 4 }; cs.record.version = 40; moves.push(await ask(cs));
  delete cs.sections.hunt; cs.sections.state = { active_kind: 'idle', gold: 70, gold_v: 4 }; seen.answer = () => ({ ok: true, body: { ...quotesAnswer(sec, now, 40), until: '2027-01-01T00:00:00Z' } }); moves.push(await ask(cs));
  if (moves.join() !== 'true,false,true,false,true,false,true') fails.push('AW-J1 what another hero moved asked: ' + moves.join());
  /* THE QUOTES AHEAD OF THE RECORD: the record is read, once an answer, and the quotes are not asked for again */
  const behind = heroOf(3); let loads = 0; behind.load = async () => { loads++; }; behind.sections.trade_jobs = lean; behind.record.version = 30;
  await ask(behind, true);
  const after = []; for (let k = 0; k < 4; k++) { behind.clock += 6000; after.push(await ask(behind)); }
  if (after.join() !== 'false,false,false,false' || loads !== 1) fails.push('AW-J1 a record behind the quotes asked ' + after.join() + ' and was read ' + loads + ' time(s)');
  /* rate_limited keeps the list with Start off, waits, and is asked again on its own */
  seen.answer = () => ({ ok: true, body: { ok: false, error: 'rate_limited' } });
  cs.clock += 10000; await ask(cs, true);
  const held = JQ.jobListOf(cs); cs.clock += 6000;
  if (!held.off || held.why !== 'rate_limited' || held.rows.length !== 2 || await ask(cs, true)) fails.push('AW-J1 after rate_limited the list reads ' + JSON.stringify([held.off, held.why, held.rows.length]));
  cs.clock += 30000; if (!(await ask(cs))) fails.push('AW-J1 a refused ask is never asked again (with the window already open)');
  /* A BLIP (QA 2026-11-28, P1: close and reopen Work during one, and every Start stayed off with no words): asked again with nothing moved, in
     seconds, and said meanwhile; a FIRST ask lost is not Loading for good, and an ask that never answers is over */
  seen.answer = () => ({ ok: false, status: 0, error: 'network', body: null });
  cs.clock += 40000; await ask(cs, true);
  const blip = JQ.jobListOf(cs);
  seen.answer = () => ({ ok: true, body: { ...quotesAnswer(sec, now, 40), until: '2027-01-01T00:00:00Z' } });
  cs.clock += 5000; const again = await ask(cs), up = JQ.jobListOf(cs);
  if (!blip.off || blip.why !== 'lost' || !again || up.off || up.why !== null) fails.push('AW-J1 after a blip: ' + JSON.stringify([blip.off, blip.why, again, up.off]));
  const first = heroOf(4); seen.answer = () => ({ ok: false, status: 0, error: 'network', body: null }); await ask(first, true);
  if (JQ.jobListOf(first).loading || JQ.jobListOf(first).why !== 'lost') fails.push('AW-J1 a first ask that was lost reads ' + JSON.stringify(JQ.jobListOf(first)));
  /* A GAME MASTER'S ACCOUNT is refused every job verb and the read, by design: its list says so (never Loading…), and is not asked for every few seconds */
  const gm = heroOf(6); seen.answer = () => ({ ok: false, status: 400, error: 'gm_walled', body: { code: 'hr_gm_walled' } }); await ask(gm, true);
  const walled = JQ.jobListOf(gm); gm.clock += 10000;
  if (walled.loading || walled.why !== 'gm_walled' || await ask(gm)) fails.push('AW-J1 a walled account reads ' + JSON.stringify(walled));
  const hung = heroOf(5); const gates = []; seen.answer = () => new Promise((ok) => gates.push(ok));
  await ask(hung, true); hung.clock += 10000; const early = await ask(hung, true); hung.clock += 15000; const late = await ask(hung);
  if (early || !late || gates.length !== 2) fails.push('AW-J1 a hung ask: asked again ' + early + ' in 10 s, ' + late + ' in 25 s');
  /* ...and its late answer never takes the newer one's place, by the order asked or by the version read at */
  if (gates[1]) gates[1]({ ok: true, body: quotesAnswer(sec, now, 9) }); await new Promise((r) => setTimeout(r, 0));
  if (gates[0]) gates[0]({ ok: true, body: quotesAnswer({ ...sec, recipes: [] }, now, 9) }); await new Promise((r) => setTimeout(r, 0));
  if (JQ.jobListOf(hung).rows.length !== 2) fails.push('AW-J1 a late answer took the newer list\'s place');
  seen.answer = () => ({ ok: true, body: quotesAnswer({ ...sec, recipes: [] }, now, 8) }); hung.clock += 10000; await ask(hung, true);
  if (JQ.jobListOf(hung).rows.length !== 2) fails.push('AW-J1 an answer read at an older version took the newer list\'s place');
  /* A REFUSED START'S OWN QUOTE takes the row's place, whole, before the refusal is re-read */
  const TI = await imp('src/session/trade-intents.js');
  let shown = null;
  const out = []; seen.answer = () => new Promise((ok) => out.push(ok));
  cs.clock += 40000; await ask(cs, true);   // an ask is out as the press is made: its answer was read before the press
  cs.resync = async () => { shown = JQ.jobListOf(cs).rows[0].quote; };
  seen.answer = () => ({ ok: true, body: { ok: false, error: 'quote_changed', quote: { ok: true, count: 4, count_cap: 9, level: 1, fee: 77, spent_ms: 600000, ends_at: now } } });
  const no = await TI.startTradeJob(account, cs, 'meal_b0', 10, 0);
  const fresh = JQ.jobListOf(cs).rows[0].quote;
  if (no.ok || !fresh || fresh.count !== 4 || fresh.fee !== 77 || fresh.lenMs !== 600000 || !shown || shown.fee !== 77) fails.push('AW-J1 after a refused start the row reads ' + JSON.stringify([fresh, shown]));
  if (no.verb !== 'trade_job') fails.push('AW-J1 a refused start names no verb: ' + JSON.stringify(no));
  for (const g of out) g({ ok: true, body: { ...quotesAnswer(sec, now, 41), until: '2027-01-01T00:00:00Z' } });
  await new Promise((r) => setTimeout(r, 0));
  if (JQ.jobListOf(cs).rows[0].quote.fee !== 77) fails.push('AW-J1 an ask sent before the press took the refusal\'s quote back');
  seen.answer = () => ({ ok: true, body: quotesAnswer(sec, now, 41) }); cs.clock += 6000;
  if (!(await ask(cs))) fails.push('AW-J1 the ask a refused start overtook is never asked again');
  /* a row the purse can't pay keeps its fee */
  seen.answer = () => ({ ok: true, body: quotesAnswer({ ...sec, recipes: [{ ...sec.recipes[0], quote: { ok: false, error: 'insufficient_gold', fee: 12882, count_cap: 114 } }] }, now, 9) });
  const poor = heroOf(2); await ask(poor, true);
  const pq = JQ.jobListOf(poor).rows[0].quote;
  if (!pq || pq.ok || pq.fee !== 12882 || pq.countCap !== 114) fails.push('AW-J1 a row over the purse reads ' + JSON.stringify(pq));
  if (TS.tradeJobsOf(at({})) !== null || TS.tradeJobsOf(at({ trade_jobs: null })) !== null) fails.push('AW-J1 a dark switch (no section) reads as a Jobs list');
  /* the coach: the company's trade XP and best Level are the section's, unknown while it is dark; a card's ring.job is the row's Start */
  const facts = (sections) => TU.tutorialFactsOf(at({ level: { level: 3, xp: 900, into: 0, need: 1 }, ...sections }));
  const f1 = facts({ trade_jobs: sec }), f0 = facts({});
  if (!f1 || !f1.tradeXp || f1.tradeXp.smithing !== 0 || f1.benchLevel !== 5 || !f0 || f0.tradeXp !== null || f0.benchLevel !== null) fails.push('AW-J1 the coach reads the trades as ' + JSON.stringify([f1 && f1.tradeXp, f1 && f1.benchLevel, f0 && f0.tradeXp]));
  /* a gathering trade never opens the Weighhouse card: the server's door reads the making trades */
  const mined = facts({ trade_jobs: tradeJobsFixture(now, { mining: 40 }) });
  if (!mined || mined.benchLevel !== 1) fails.push('AW-J1 Mining 40 reads as a bench Level of ' + (mined && mined.benchLevel));
  const ring = LC.ringPlan({ anchor: 'crafting', ring: { job: 'meal_b0' } }, { open: (id) => id === 'skills-trade', configuring: null });
  if (!(ring[0] || '').includes('.hw-work-row[data-id="meal_b0"] [data-hs-act="work-go"]')) fails.push('AW-J1 ring.job rings ' + JSON.stringify(ring));
  /* (A COUNTED FUEL RUN's own count and spent instant left with the fuel runs, 2026-12-05: a retired pointer gets no bag line) */
  if (BU.buryLine(at({ state: { active_kind: 'artisan', active_id: 'fuel_bones', accrued_to: now }, inventory: { bones: 2529 }, bench_run: { left: 1 } })) !== '') fails.push('AW-J1 a retired fuel pointer gets a bag line');
  /* the work day: the server's cap and what is left, nothing worked out here */
  const day = TS.workDayOf(at({ work_day: { cap_ms: 36000000, today_ms: 7200000, left_ms: 28800000, premium: false } }));
  if (!day || day.capMs !== 36000000 || day.usedMs !== 7200000 || day.leftMs !== 28800000 || day.premium !== false || TS.workDayOf(at({})) !== null) fails.push('AW-J1 workDayOf reads ' + JSON.stringify(day));
  /* B-06 (audit 2026-11-29b): a 10 h job three hours in reads 7 h left, from the server's watermark and clock, never the untouched day;
     held to the job's end; off town work, the server's left_ms as it stands */
  {
    const t0 = Date.parse(now), H = 3600000, today = new Date(t0).toISOString().slice(0, 10);
    const wd = { cap_ms: 10 * H, today_ms: 0, left_ms: 10 * H, premium: false, today, day: today, used_ms: 0, base_ms: 10 * H, extra_ms: 0, bought: {} };
    const job = { id: 'j1', recipe: 'meal_b0', count: 1, started_at: now, ends_at: new Date(t0 + 4 * H).toISOString() };
    const working = at({ work_day: wd, state: { active_kind: 'gather', active_id: 'chop_normal', accrued_to: now }, trade_jobs: { trades: {}, job } });
    const mid = Math.min(3 * H, 86400000 - (t0 % 86400000) - 1);
    const l3 = TS.workDayLeftAt(working, t0 + mid), l9 = TS.workDayLeftAt(working, t0 + Math.min(9 * H, 86400000 - (t0 % 86400000) - 1));
    const idle = TS.workDayLeftAt(at({ work_day: wd, state: { active_kind: 'hunt', accrued_to: now } }), t0 + mid);
    if (l3 !== 10 * H - mid || l9 < 6 * H || idle !== 10 * H) fails.push('AW-J1 B-06 the work day left reads ' + JSON.stringify({ l3, l9, idle, mid }));
    /* past the server's midnight with no answer since, the day is new: the base day whole, less what a job over midnight spent of it; no block bought yesterday counts */
    const eve = Math.floor(t0 / 86400000) * 86400000 + 86400000, late = { ...wd, cap_ms: 12 * H, today_ms: 9 * H, left_ms: 3 * H, used_ms: 9 * H, extra_ms: 2 * H };
    const rest = TS.workDayAt(at({ work_day: late, state: { active_kind: 'idle', accrued_to: now } }), eve + H);
    const long = { ...job, started_at: new Date(eve - H).toISOString(), ends_at: new Date(eve + 5 * H).toISOString() };
    const over = TS.workDayAt(at({ work_day: late, state: { active_kind: 'gather', active_id: 'chop_normal', accrued_to: long.started_at }, trade_jobs: { trades: {}, job: long } }), eve + 2 * H);
    if (JSON.stringify([rest, over]) !== JSON.stringify([{ capMs: 10 * H, leftMs: 10 * H }, { capMs: 10 * H, leftMs: 8 * H }])) fails.push('AW-J1 the work day past midnight reads ' + JSON.stringify([rest, over]));
    /* THE HERO ON A JOB STANDS `idle` (Tyler 2026-12-24: Work Time stood still for a whole job): its job counts from the job's own start to its end, never
       from an old watermark, and reads what the settle charges (hr_trade_job_close folds [started, ended] onto the hero's day). Noon, so no case leans on the hour */
    const day0 = Math.floor(t0 / 86400000) * 86400000, noon = day0 + 12 * H, iso = (x) => new Date(x).toISOString(), M = 60000;
    const idleAt = (day2, from, to, nowMs) => TS.workDayAt(at({ work_day: { ...wd, ...day2 }, state: { active_kind: 'idle', accrued_to: iso(day0 + H) }, trade_jobs: { trades: {}, job: from === null ? null : { ...job, started_at: iso(from), ends_at: iso(to) } } }), nowMs);
    const got = {
      running: idleAt({}, noon, noon + 6 * H, noon + 90 * M),
      minuteOn: idleAt({}, noon, noon + 6 * H, noon + 91 * M),
      second: idleAt({ today_ms: 3 * H, used_ms: 3 * H, left_ms: 7 * H }, noon, noon + 6 * H, noon + 2 * H),
      premium: idleAt({ premium: true, base_ms: 12 * H, cap_ms: 12 * H, left_ms: 12 * H }, noon, noon + 6 * H, noon + H),
      bought: idleAt({ extra_ms: 2 * H, cap_ms: 12 * H, today_ms: 9 * H, used_ms: 9 * H, left_ms: 3 * H }, noon, noon + 3 * H, noon + 2 * H),
      ended: idleAt({}, noon, noon + 2 * H, noon + 5 * H),
      settled: idleAt({ today_ms: 2 * H, used_ms: 2 * H, left_ms: 8 * H }, null, null, noon + 5 * H),
      overReset: idleAt({ today_ms: 4 * H, used_ms: 4 * H, left_ms: 6 * H }, day0 + 23 * H, day0 + 29 * H, day0 + 26 * H),
      /* the same job once an answer has come in the new day, the used hours still the old day's */
      overResetRead: idleAt({ today: iso(day0 + 86400000).slice(0, 10), used_ms: 4 * H }, day0 + 23 * H, day0 + 29 * H, day0 + 26 * H),
      /* ended before the reset and not settled yet: nothing of the new day is spent */
      endedBefore: idleAt({ today: iso(day0 + 86400000).slice(0, 10), used_ms: 4 * H }, day0 + 21 * H, day0 + 23 * H, day0 + 24 * H + M),
    };
    const want = { running: [10, 8.5], minuteOn: [10, 8.5 - 1 / 60], second: [10, 5], premium: [12, 11], bought: [12, 1], ended: [10, 8], settled: [10, 8], overReset: [10, 8], overResetRead: [10, 8], endedBefore: [10, 10] };
    for (const [name, [cap, left]] of Object.entries(want)) if (got[name].capMs !== cap * H || got[name].leftMs !== Math.round(left * H)) fails.push('AW-J1 an idle hero with a job, ' + name + ', reads ' + JSON.stringify(got[name]));
  }
  /* a trade's unlock line and its bar */
  const u = SK.tradeUnlockLine('smithing', 5), top = SK.tradeUnlockLine('smithing', 99);
  if (!/^Lv\. 11: /.test(u.one) || !/^\+\d+ more$/.test(u.more) || !u.all.startsWith(u.one) || top.one !== '') fails.push('AW-J1 the Smithing unlock reads ' + JSON.stringify([u, top]));
  /* AW-J1w THE FAST START (Tyler 2026-12-20): with the server's XP the next line says the work to it in full (its tooltip). Smithing 5 at Level 5's XP: Level 11
     is 2.7 h of work away on the table, so "3 h"; one XP short of Level 11, "5 m"; the full line is one sentence */
  {
    const T5 = tradeXpTable();
    const w = SK.tradeUnlockLine('smithing', 5, T5[4]), near = SK.tradeUnlockLine('smithing', 10, T5[10] - 1);
    if (w.one !== u.one || !/^.+ unlocks at Level 11, about 3h of work away\.$/.test(w.all) || w.more !== u.more) fails.push('AW-J1w the Smithing line with its work reads ' + JSON.stringify(w));
    if (!/, about 5m of work away\.$/.test(near.all)) fails.push('AW-J1w one XP short of Level 11 reads ' + JSON.stringify(near.all));
    if (SK.workToLevel(11, T5[10]) !== '' || SK.workToLevel(11, T5[10] + 5) !== '') fails.push('AW-J1w a reached Level still shows work to it');
  }
  /* AW-J1n QA PASS 14: the Skills tab names the trade's next job as the Jobs list shows it, from the server's quotes. At Woodcutting 15
     (hero Level 5) it said "Lv 21: Chop Willow Logs" while Chop Oak Logs, Level 11, waited on Mosslight Glade and the list hid it */
  {
    const wc = tradeJobsFixture(now, { woodcutting: 15 });
    const row = (id, name, band, rl, quote) => ({ id, name, trade: 'woodcutting', kind: 'log', band, face: id.replace('log_b', 'log'), r_level: rl, inputs: {}, quote });
    wc.recipes = [row('log_b0', 'Chop Normal Logs', 0, 1, { ok: true, count: 10, fee: 0, ends_at: now }), row('log_b1', 'Chop Oak Logs', 1, 11, { ok: false, error: 'band_locked', band: 1 }),
      row('log_b2', 'Chop Willow Logs', 2, 21, { ok: false, error: 'rung_locked', level: 15, need: 21 })];
    const WJ0 = await imp('src/shell/windows/work-jobs.js');
    const want = (what, got, expected) => { if (got !== expected) fails.push('AW-J1n ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(expected)); };
    const was = seen.answer;
    seen.answer = () => ({ ok: true, body: quotesAnswer(wc, now, 7) });
    const hero = heroOf(5);
    hero.sections = { trade_jobs: { trades: wc.trades, job: null } };
    want('the Skills line before the quotes are read', WJ0.tradeNextLine(hero, 'woodcutting', 15).one, 'Lv. 21: Chop Willow Logs');
    await ask(hero, true);
    seen.answer = was;
    want('the Skills line at Woodcutting 15, Oak behind a ground', WJ0.tradeNextLine(hero, 'woodcutting', 15).one, 'Chop Oak Logs · Hunt Mosslight Glade first');
    const rows5 = JQ.jobListOf(hero).rows;
    const fold = WJ0.foldRows(rows5, (r) => !!(r.quote && r.quote.ok), (r) => WJ0.farRow(r, 5));
    if (fold.shown.map((r) => r.id).join() !== 'log_b0,log_b1') fails.push('AW-J1n the Jobs list at Level 5 shows ' + fold.shown.map((r) => r.id).join() + ', want log_b0,log_b1 (the Skills tab\'s Oak)');
  }
  const tbl = tradeXpTable();
  const mid = SK.tradeProgress({ xp: tbl[4] + 10, level: 5 });
  if (!mid || mid.into !== 10 || mid.need !== tbl[5] - tbl[4] || SK.tradeProgress({ xp: 0, level: 5 }) !== null || SK.tradeProgress({ xp: tbl[5], level: 5 }) !== null)
    fails.push('AW-J1 the trade bar reads ' + JSON.stringify([mid, SK.tradeProgress({ xp: 0, level: 5 })]));
  /* (the hearth's fuel rows, their spent instant and the fuel run's town-work read left with the fuel runs, 2026-12-05: the town re-read's
     clock is tests/session-core.mjs TOWN-1's, and no town pointer is left to watch) */
  if ('townWorkRunning' in TP || 'watchTown' in TP || 'settleSpentBench' in TP) fails.push('AW-J1 the fuel run\'s town re-read is back in town-poll.js');
  /* #10 (itemization audit 2026-11-18, re-aimed from the bench rows' AW-102): a drop no open ground gives names nothing on the card */
  const { MONSTERS } = await imp('src/data/monsters.js');
  const { ITEMS } = await imp('src/data/items.js');
  const G = await imp('src/shell/hunt-ground-facts.js');
  const L = await imp('src/shell/item-lore.js');
  const dropped = new Set(Object.values(MONSTERS).flatMap((m) => (m.drops || []).map((d) => d.id)));
  const closed = [...dropped].filter((id) => ITEMS[id] && !G.dropWhereWords(id));
  if (!closed.length) fails.push('AW-J1 no item drops only on a closed ground: the case proves nothing');
  const said = closed.filter((id) => L.sourcesOf(id).some((x) => /aren.t open|not open/i.test(x) || /^Dropped by/.test(x)));
  if (said.length) fails.push('AW-J1 the card names a closed ground for ' + said.slice(0, 3).join(', '));
  /* QA pass 6: "Buy daily " named no thing to buy, and "Makes 10 for 1,130 gp" read as a value: the label names the blocks, the fee says Cost */
  const W = (await imp('src/data/text/work.js')).WORK_TEXT;
  if (!/Purchases/.test(W.rule_label) || /\s$/.test(W.rule_label)) fails.push('AW-J1 the daily rule reads ' + JSON.stringify(W.rule_label));
  if (!/costs \{fee\}/.test(W.job_quote) || / for \{fee\}/.test(W.job_quote)) fails.push('AW-J1 the job quote reads ' + JSON.stringify(W.job_quote));
  return fails;
}

/* AW-J2 PURE: WHAT A JOB STOPS AND WHAT STOPS A JOB, IN THE WORDS A PLAYER READS (src/shell/job-words.js), and a job's end. */
async function jobWordRules(base) {
  const fails = [];
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const JW = await imp('src/shell/job-words.js');
  const IW = await imp('src/shell/intent-words.js');
  const PS = await imp('src/session/party-sections.js');
  const AS = await imp('src/session/roster-read.js');
  const TP = await imp('src/session/town-poll.js');
  const TN = await imp('src/shell/town-news.js'), GOES = await imp('src/shell/alert-goes.js');
  const AW = await imp('src/shell/away-work.js');
  const BU = await imp('src/shell/windows/inventory/bury.js');
  const LN = await imp('src/session/server.js');
  const RF = await imp('src/session/refusal.js');
  const LORE = await imp('src/shell/item-lore.js');
  const now = '2026-11-01T12:00:00.000Z', t0 = Date.parse(now);
  const job = (o) => ({ id: '11111111-1111-4111-8111-111111111111', recipe: 'fish_b0', name: 'Catch Shrimp', face: 'shrimp', trade: 'fishing', band: 0, count: 143, fee: 0,
    level: 1, started_at: now, ends_at: new Date(t0 + 4 * 3600000).toISOString(), attempt_ms: 250000, due: false, ...o });
  const hero = (sections, at = t0) => ({ slot: 0, record: { version: 1 }, clock: at, now() { return this.clock; }, serverNow() { return this.clock; }, read(k) { return this.sections[k]; },
    sections: { name: 'Marlow', state: { active_kind: 'idle' }, inventory: {}, ...sections } });
  const at = (j, more) => hero({ trade_jobs: { trades: { fishing: { xp: 10, level: 2 } }, job: j }, ...more });
  const want = (what, got, expected) => { if (got !== expected) fails.push('AW-J2 ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(expected)); };
  /* THE STRIP AND THE ROSTER say the job (QA P1-4: "In town, idle" over a hero at work) */
  const busy = at(job());
  want('the strip', JSON.stringify(PS.assignmentOf(busy)), JSON.stringify({ kind: 'busy', where: null, text: 'Working: Catch Shrimp' }));
  want('the strip past its end', PS.assignmentOf(at(job({ due: true }))).text, 'Job done: Catch Shrimp');
  want('the strip of a free hero', PS.assignmentOf(at(null)).text, 'Idle in Havora');
  want('the roster', AS.heroOf({ ok: true, name: 'Marlow', now, state: { active_kind: 'idle' }, trade_jobs: { trades: {}, job: job() } }).doing, 'Working: Catch Shrimp');
  /* THE PRESSES IT STOPS, before they are made: its own, and a party's by the own hero's name */
  want('a hunt and training for a hero at a job', JW.jobBlock(busy), 'Your job (Catch Shrimp) is still running. Stop the job first.');
  want('a free hero', JW.jobBlock(at(null)), '');
  /* Hunts speaks for the party's leader whichever hero is on screen, so the leader's job is named there, never "Your job" (played 2026-12-23) */
  want('a leader\'s job on another hero\'s page', JW.jobBlock(at(job(), { name: 'Marlow' }), at(null)), 'Marlow is at a job (Catch Shrimp). Stop the job first.');
  /* a finished job is collected, never "stopped" (town review: Hunts said "Stop the job first" over a job already done) */
  want('a hunt for a hero whose job is done', JW.jobBlock(at(job({ due: true }))), 'Catch Shrimp is finished. Collect the goods before starting a hunt.');
  const party = (id) => ({ id, max: 4, open: false, leader_seat: 0, self_seat: 0, members: [{ seat: 0, name: 'Marlow' }, { seat: 1, name: 'Wren' }] });
  const lead = at(null, { party: party('22222222-2222-4222-8222-222222222222') });
  const mate = at(job(), { name: 'Wren', party: party('22222222-2222-4222-8222-222222222222') }), other = at(job(), { name: 'Oren', party: party('33333333-3333-4333-8333-333333333333') });
  want('a party start with an own hero at work', JW.partyJobBlock(lead, [lead, other, mate]), 'Wren is at a job (Catch Shrimp). Stop the job first.');
  const mateDone = at(job({ due: true }), { name: 'Wren', party: party('22222222-2222-4222-8222-222222222222') });
  want('a party start with an own hero\'s job done', JW.partyJobBlock(lead, [lead, mateDone]), 'Wren finished Catch Shrimp. Collect the goods before starting a hunt.');
  /* beta audit 2026-12-18: every worker is named, and one press stops each job with its own Stop */
  const third = at(job(), { name: 'Tibb', party: party('22222222-2222-4222-8222-222222222222') });
  want('a party start with two own heroes at work', JW.partyJobBlock(lead, [lead, mate, other, third]), 'Wren and Tibb are at jobs. Stop their jobs first.');
  want('the heroes the press stops', JW.jobHolders(lead, [lead, mate, other, third], true).map((h) => h.sections.name).join(), 'Wren,Tibb');
  want('the heroes a lone press stops', JW.jobHolders(lead, [lead, mate, third], false).length, 0);
  /* the Burning Tower's and the Catacombs' door takes every seat or none: a seat at the Training Yard is named, never "Party member still hunting" (played 2026-12-23) */
  const yardMate = at(null, { name: 'Tibb', party: party('22222222-2222-4222-8222-222222222222'), hunt: { session_id: 's1', hunt_id: 'training_yard_magic', ended: false } });
  /* ...and every one of them by name, each reason with the press that ends it (Tyler 2026-12-27: "tower doesn't tell me why i can't join it") */
  const SJ = await imp('src/shell/stop-jobs.js'), holds = (cs, peers) => SJ.doorHolds(cs, peers).map((x) => [x.words, x.press || ''].join('|')).join(' / ');
  const seat = (name, hunt, j = null) => at(j, { name, party: party('22222222-2222-4222-8222-222222222222'), hunt: { session_id: 's2', hunt_id: hunt, ended: !hunt } });
  want('a door over heroes in training, at a job and out hunting', holds(lead, [lead, yardMate, seat('Oren', 'training_yard_melee'), seat('Pell', 'mill_cellar'), mate]),
    'Pell is hunting.| / Tibb and Oren are training. Stop their training first.|Stop Training / Wren is at a job (Catch Shrimp). Stop the job first.|Stop Job');
  want('a door over nobody, and over a hero of another party', holds(lead, [lead]) + holds(at(null), [yardMate]), '');
  const TW = await imp('src/shell/windows/tower.js'), CT = await imp('src/shell/windows/tower-catacombs.js');
  want('the Tower\'s door over an own hero in training', TW.enterBlock(lead, { hunt: 'burning_tower', checkpoints: [1] }, 1, [lead, yardMate]), 'Tibb is training. Stop the training first.');
  want('the Catacombs\' door over an own hero in training', CT.descentBlock(lead, { gate: null }, null, 1, [lead, yardMate]), 'Tibb is training. Stop the training first.');
  const TI = await imp('src/session/trade-intents.js');
  const ends = [], refuse = {};
  const acct = { server: { rpc: async (name, a) => { ends.push(name + ':' + a.p_slot + ':' + a.p_early); return { ok: true, body: refuse[a.p_slot] ? { ok: false, error: refuse[a.p_slot] } : { ok: true } }; } } };
  const three = [1, 2, 3].map((slot) => ({ slot, status: 'open', load: async () => ({ ok: true }) }));
  want('the press over three jobs', JSON.stringify([await TI.stopTradeJobs(acct, three), ends.splice(0)]), JSON.stringify([{ ok: true }, [1, 2, 3].map((s) => 'hr_trade_job_end:' + s + ':true')]));
  /* the press over a finished job collects it (p_early false): its goods land whole */
  const doneHero = Object.assign(at(job({ due: true })), { slot: 4, status: 'open', load: async () => ({ ok: true }) });
  want('the press over a finished job', JSON.stringify([await TI.stopTradeJobs(acct, [doneHero]), ends.splice(0)]), JSON.stringify([{ ok: true }, ['hr_trade_job_end:4:false']]));
  refuse[1] = 'no_job'; refuse[2] = 'rate_limited';
  want('the press with one job settled and one refused', JSON.stringify([(await TI.stopTradeJobs(acct, three)).error, ends.length]), JSON.stringify(['rate_limited', 2]));
  want('a party start beside another party\'s worker', JW.partyJobBlock(lead, [lead, other]), '');
  /* QA pass 8: a member held by the LEADER's job is told it is the leader's, and the way out */
  const seat1 = (o) => Object.assign(party('22222222-2222-4222-8222-222222222222'), o);
  const boss = at(job(), { name: 'Brenna', party: seat1({}) }), member = at(null, { party: seat1({ self_seat: 1 }) });
  want('a member under the leader\'s job', JW.partyJobBlock(member, [member, boss]), 'Your party leader Brenna is at a job (Catch Shrimp). Leave the party to go alone.');
  /* QA pass 9: a member's Rejoin walks it alone into the hunt its party is on (hr_hunt_enter judges the caller's hero only), so the leader's
     job never holds it; the party's start still is; the member's own job holds both */
  const HW = await imp('src/shell/windows/hunts.js');
  want('a member\'s Rejoin under the leader\'s job', HW.enterJobOf(member, [member, boss], null, true), '');
  want('a member\'s Enter (the party\'s start) under the leader\'s job', HW.enterJobOf(member, [member, boss], null, false), 'Your party leader Brenna is at a job (Catch Shrimp). Leave the party to go alone.');
  want('a member\'s Rejoin under its own job', HW.enterJobOf(at(job(), { party: seat1({ self_seat: 1 }) }), [boss], null, true), 'Your job (Catch Shrimp) is still running. Stop the job first.');
  want('Start Hunt on a member\'s page under its own leader\'s job', HW.enterJobOf(boss, [boss, member], null, false, member), 'Brenna is at a job (Catch Shrimp). Stop the job first.');
  want('a member\'s Hunt Again into its party\'s hunt under the leader\'s job', JW.pressJobBlock(member, [member, boss], false), '');
  /* ...the bag says it (nothing runs unseen), its press the job's row */
  want('the bag\'s line', BU.buryLine(busy), 'Working: Catch Shrimp · 4h left');
  want('the bag\'s line past the end', BU.buryLine(hero({ trade_jobs: { trades: {}, job: job() } }, t0 + 5 * 3600000)), 'Job done: Catch Shrimp');
  want('the bag\'s press', JSON.stringify(BU.jobLinkOf(busy)), JSON.stringify({ win: 'skills-trade', tab: 'jobs', find: 'fish_b0' }));
  want('a training session\'s press', BU.jobLinkOf(at(null, { state: { active_kind: 'training', active_id: 'yard', active_since: now, accrued_to: now } })), null);
  /* ...and what stops a job (QA P1-5: Start was on while hunting and fueling; a fuel run since 2026-12-05 is gone, training stops it too) */
  want('a start while hunting', JW.startJobBlock(at(null, { state: { active_kind: 'combat', active_id: 'mill_cellar' }, hunt: { session_id: 'h', hunt_id: 'mill_cellar' } })), 'Leave the hunt first');
  const WJH = await imp('src/shell/windows/work-jobs.js');
  /* THE JOB JUST RUN: the one running or waiting for Collect, else the last; one that can't start is no pick */
  const two = [{ id: 'meal_b0' }, { id: 'meal_b1' }, { id: 'meal_b9', shut: true }], can = (r) => !r.shut, ran = (j, l) => (WJH.ranRow(two, j && { recipe: j }, l && { recipe: l }, can) || {}).id;
  want('the job just run', [ran('meal_b1', 'meal_b0'), ran(null, 'meal_b1'), ran(null, 'meal_b9'), ran(null, 'gone'), ran(null, null)].join(), 'meal_b1,meal_b1,,,');
  want('a start while training', JW.startJobBlock(at(null, { state: { active_kind: 'training', active_id: 'yard' } })), 'Stop the job first.');
  want('a start in town', JW.startJobBlock(at(null)), '');
  /* THE RAISE (1073 hr_trade_job_busy, SQLSTATE HRJ01: an HTTP 400): the link names it, the hero is re-read, the player reads words */
  const link = LN.createServerLink({ url: 'http://x', publishableKey: 'k', token: () => 't', fetch: async () => ({ ok: false, status: 400, json: async () => ({ code: 'HRJ01', message: 'trade_job_open' }) }) });
  const raised = await link.rpc('hr_hunt_enter', {});
  want('a raised HRJ01', raised.error, 'trade_job_open');
  want('a raise re-reads the hero', RF.refusedByServer(raised), true);
  want('a raise for its own hero', IW.refusalText(RF.refusalOf(raised), busy), 'Your job (Catch Shrimp) is still running. Stop the job first.');
  want('a raise for another player\'s', IW.refusalText(RF.refusalOf(raised), at(null)), 'One of your heroes is at a job. Stop the job first.');
  /* A REFUSED START, in the server's own numbers (QA P1-5: "Still saving. Try again in a moment.") */
  /* a refusal that throws (a strict text reader on a missing row) reads as words the arm can judge, so the mutant below is caught, not a harness stop */
  const no = (body) => { try { return IW.refusalText({ ok: false, error: body.error, verb: 'trade_job', item: body.item || null, body }, at(null)); } catch (e) { return 'threw: ' + e.message; } };
  want('busy with a hunt', no({ error: 'busy', doing: 'hunt' }), 'Leave the hunt first');
  /* a server that still names a retired fuel run reads the plain words, never a missing text row (lane/cloud-retire-flame-skill: the
     table kept `artisan` -> work.block_fuel after the row left, and the strict text reader threw) */
  want('busy with a retired fuel run', no({ error: 'busy', doing: 'artisan' }), 'Stop the job first.');
  want('busy with a job', no({ error: 'busy', doing: 'trade_job' }), 'Already at a job');
  want('rung_locked', no({ error: 'rung_locked', trade: 'smithing', need: 21, level: 3 }), 'Requires Smithing 21, now 3');
  want('short_inputs', no({ error: 'short_inputs', item: 'copper_ore' }), 'Not enough Copper Ore');
  want('quote_changed', no({ error: 'quote_changed' }), 'The price changed. Check it again.');
  want('work_cap', leftAs(no({ error: 'work_cap' })), 'No Work Time left today. Resets in {left}.');
  want('a collect the sweep made first', IW.refusalText({ ok: false, error: 'no_job', verb: 'trade_job_end' }, at(null)), 'Already collected');
  want('a collect too early', IW.refusalText({ ok: false, error: 'not_due', verb: 'trade_job_end' }, at(null)), 'Not done yet');
  /* EVERY SHUT ROW SAYS WHY, with the hero's own number (QA 9, 10, 16): the Level now, the fee and what is missing, the good and where it comes from */
  const row = (quote, o) => ({ id: 'bar_b0', name: 'Smelt Bronze Bars', trade: 'smithing', band: 0, rLevel: 1, inputs: { copper_ore: 2 }, quote, ...o });
  const purse = (g) => at(null, { state: { active_kind: 'idle', gold: g, gold_v: 1 } });
  want('rung_locked row', JW.shutWords(purse(0), row({ ok: false, error: 'rung_locked', need: 21, level: 3 })), 'Requires Smithing 21, now 3');
  want('work_cap row', JW.shutWords(purse(0), row({ ok: false, error: 'work_cap' })), 'No Work Time left today');
  want('insufficient_gold row', JW.shutWords(purse(36), row({ ok: false, error: 'insufficient_gold', fee: 113, countCap: 10 })), 'Cost: 113 gp (77 gp short)');
  want('a locked weapon a Masterwork takes', JW.shutWords(purse(0), row({ ok: false, error: 'item_locked' })), 'Item locked');
  want('an unknown refusal row', JW.shutWords(purse(0), row({ ok: false, error: 'bad_recipe' })), 'Not open yet');
  want('an open row', JW.shutWords(purse(0), row({ ok: true, count: 1, fee: 0 })), '');
  /* AW-J2q QA PASS 7: the server's count is the TRIES the time left fits (1109) and `made` what they should make, so a row says both when
     they differ (a miss makes nothing; a meal set makes an hour of goods), the time counts the work rule's blocks when the server says so,
     and a row with less time than one try says how much it needs (the quote said "Makes 143" with 1 h 26 m left, and made 18) */
  const WJ = await imp('src/shell/windows/work-jobs.js');
  /* AW-J2w QA PASS 9: a row says the goods, never the tries ("Makes about 107 from 143 tries"), and no value breaks across a line
     ("9 h 59" over a lone "m"): a value's own spaces are no-break (U+00A0) */
  const nb = (x) => x.replace(/ /g, '\u00a0');
  want('a quote whose tries can miss', WJ.quoteWords({ ok: true, count: 20, made: 15, fee: 2260, ruleMs: 0 }, '1h 26m'), 'Makes about 15. Takes ' + nb('1h 26m') + ' and costs ' + nb('2,260 gp') + '.');
  want('a gather quote', WJ.quoteWords({ ok: true, count: 20, made: 15, fee: 0, ruleMs: 0 }, '9h 59m'), 'Makes about 15. Takes ' + nb('9h 59m') + '.');
  want('a meal quote, an hour of goods a set', WJ.quoteWords({ ok: true, count: 20, made: 2190, fee: 2260, ruleMs: 0 }, '1h 26m'), 'Makes about 2,190. Takes ' + nb('1h 26m') + ' and costs ' + nb('2,260 gp') + '.');
  /* AW-J2k QA PASSES 8 AND 9 (lane/kit-sizes, lane/qa9-design): a kit says the hunting it covers (its sets, each about one hero's hunted
     hour), and the shut rows past each trade's next unlock fold away */
  want('a kit quote says the hunting it covers', WJ.quoteWords({ ok: true, count: 10, made: 1095, fee: 1130, ruleMs: 0 }, '41m', 146), 'Makes about 1,095 (' + nb('8h') + ' of hunting). Takes ' + nb('41m') + ' and costs ' + nb('1,130 gp') + '.');
    /* AW-J2s QA PASS 9 B: a kit's inputs name the goods a try lands, and while this hero's job runs no row says a count read before it */
  want('a kit\'s inputs', WJ.inputWords({ id: 'meal_b0', face: 'cooked_shrimp', inputs: { shrimp: 1 } }), 'A batch of 146 Cooked Shrimp uses 1 Raw Shrimp');
  want('a plain row\'s inputs', WJ.inputWords({ id: 'bar_b0', face: 'bronze_bar', inputs: { copper_ore: 1 } }), 'Uses 1 Copper Ore each');
  /* AW-J2u QA PASS 16 A: the Amount says what it counts ("143" beside "Makes about 20,878" said 143 of what): a kit's batches, under the box and
     in its name, and a kit that uses nothing still says its batch; any other row counts times */
  want('a kit that uses nothing says its batch', WJ.inputWords({ id: 'grain_b0', face: 'turnip', inputs: {} }), 'A batch is 146 Turnips');
  want('a kit\'s Amount unit', WJ.unitWords('grain_b0'), 'Batches');
  want('a kit\'s Amount name', WJ.amountWords('meal_b0'), 'Quantity in Batches');
  want('a plain row\'s Amount unit', WJ.unitWords('bar_b0'), 'Times');
  want('a row with no recipe of its own uses nothing', WJ.inputWords({ id: 'bar_b0', face: 'bronze_bar', inputs: {} }), '');
  {
    const open = { id: 'meal_b0', name: 'Cook Shrimp', trade: 'cooking', band: 0, rLevel: 1, face: 'cooked_shrimp', inputs: { shrimp: 1 }, quote: { ok: true, count: 10, made: 1095, fee: 0, ruleMs: 0, lenMs: 2460000 } };
    want('a row while this hero\'s job runs', WJ.quoteLine(purse(0), open, { job: { recipe: 'meal_b0' }, purse: 0 }), null);
    want('the same row with no job', WJ.quoteLine(purse(0), open, { job: null, purse: 0 }), 'Makes about 1,095 Cooked Shrimp (' + nb('8h') + ' of hunting). Takes ' + nb('41m') + '.');
  }
  want('a kit under an hour of hunting', WJ.quoteWords({ ok: true, count: 1, made: 110, fee: 0, ruleMs: 0 }, '4m', 146), 'Makes about 110 (' + nb('45m') + ' of hunting). Takes ' + nb('4m') + '.');
  /* AW-J2t QA MID 12-11: (a) the quote's last figure says what it is ("(14 h of hunting) · 58 m" named no time); (b) a job short of an input
     says where it comes from after the line's own dot (format.js SEP_PART), never a word "·" left at a line's end when the link wraps */
  want('a quote labels its time', WJ.quoteWords({ ok: true, count: 14, made: 2044, fee: 0, ruleMs: 0 }, '58m', 146, 'shrimp'), 'Makes about 2,044 Raw Shrimp (' + nb('14h') + ' of hunting). Takes ' + nb('58m') + '.');
  {
    const kind = (p) => (typeof p === 'string' ? p : p.sep ? '<dot>' : '<link ' + p.words + '>');
    const short = { head: 'Needs 146 Turnips, have 0', places: [{ words: 'Gathered with Farming', place: { kind: 'job', id: 'grain_b0' } }] };
    want('a short job\'s line and where its input comes from', JSON.stringify(WJ.quoteParts(short, 'x').map(kind)), JSON.stringify(['Needs 146 Turnips, have 0', '<dot>', '<link Gathered with Farming>']));
    want('a short job with nowhere to send', JSON.stringify(WJ.quoteParts({ head: 'Needs 3 Silk, have 0', places: [] }, 'x').map(kind)), JSON.stringify(['Needs 3 Silk, have 0']));
    want('a job not short', JSON.stringify(WJ.quoteParts(null, 'Makes 3 · Time 1h')), JSON.stringify(['Makes 3 · Time 1h']));
  }
  if (WJ.perTryOf('meal_b0') !== 146 || WJ.perTryOf('bar_b0') !== 1) fails.push('AW-J2k goods a try read ' + WJ.perTryOf('meal_b0') + ' / ' + WJ.perTryOf('bar_b0'));
  /* AW-J2h QA PASS 14: a material's hours are what a hunted hour burns of it, down the chain, never its try (Cut Blank Runes said 7,500 was
     150 h: a try is 50 blanks, an hour of runes 100) */
  {
    const blanks = { id: 'cut_stone_b0', name: 'Cut Blank Runes', trade: 'runecutting', band: 0, rLevel: 1, face: 'rune_blank', inputs: { rune_essence: 50 }, quote: { ok: true, count: 150, made: 7500, fee: 0, ruleMs: 0, lenMs: 3600000 } };
    want('Cut Blank Runes, 7,500 made', WJ.quoteLine(purse(0), blanks, { job: null, purse: 0 }), 'Makes about 7,500 Blank Runes (' + nb('75h') + ' of hunting). Takes ' + nb('1h') + '.');
    const hour = ['shrimp', 'rune_essence', 'rune_blank', 'iron_arrowheads', 'chalked_fire_rune'].map((f) => WJ.hourGoodsOf(f));
    if (hour.join() !== '146,100,100,100,1500') fails.push('AW-J2h goods a hunted hour reads ' + hour.join() + ', want 146,100,100,100,1500');
  }
  {
    const rr = (id, trade, rLevel, ok) => ({ id, trade, rLevel, quote: { ok } });
    const f = WJ.foldRows([rr('a', 'cooking', 1, true), rr('b', 'cooking', 11, false), rr('c', 'cooking', 21, false), rr('d', 'cooking', 81, false), rr('e', 'smithing', 1, false), rr('f', 'smithing', 11, false)], (r) => r.quote.ok);
    if (f.shown.map((r) => r.id).join() !== 'a,b,e' || f.hidden !== 3) fails.push('AW-J2k the fold shows ' + f.shown.map((r) => r.id).join() + ' hiding ' + f.hidden + ', want a,b,e hiding 3');
    /* AW-J2r QA PASS 9: a shut row whose ground is far above every hero folds and is never its trade's next unlock (five imbuements at
       Artificing 1 stood in a Level 6 hero's list) */
    const g = WJ.foldRows([rr('a', 'artificing', 1, false), rr('b', 'artificing', 1, false), rr('c', 'artificing', 11, false), rr('d', 'cooking', 1, true)], (r) => r.quote.ok, (r) => r.id !== 'c');
    if (g.shown.map((r) => r.id).join() !== 'c,d' || g.hidden !== 2) fails.push('AW-J2r the far fold shows ' + g.shown.map((r) => r.id).join() + ' hiding ' + g.hidden + ', want c,d hiding 2');
  }
  {
    const imb = (error, o) => ({ id: 'imbuement_fire_ward', trade: 'artificing', band: 2, rLevel: 1, inputs: { bones: 4, ford_weed: 5 }, quote: { ok: false, error }, ...o });
    want('an imbuement far above a Level 6 hero', WJ.farRow(imb('band_locked'), 6), true);
    want('an imbuement a Level 40 hero can reach', WJ.farRow(imb('band_locked'), 40), false);
    want('a trade Level short, its band far', WJ.farRow(imb('rung_locked'), 6), true);
    want('a short row (its band is open)', WJ.farRow(imb('short_inputs'), 6), false);
    want('a band 0 row', WJ.farRow(imb('band_locked', { band: 0 }), 1), false);
    want('a row with no Level known', WJ.farRow(imb('band_locked'), null), false);
    const hero = (level) => ({ read: (k) => (k === 'level' && level ? { xp: 10, level, into: 1, need: 5 } : undefined) });
    want('the company\'s reach is its highest hero', WJ.reachLevel({ character: hero(6), peers: () => [hero(6), hero(40), hero(null)] }), 40);
    want('no hero Level known', WJ.reachLevel({ character: hero(null) }), null);
  }
  want('a quote that cannot miss', WJ.quoteWords({ ok: true, count: 20, made: 20, fee: 2260, ruleMs: 0 }, '1h 26m'), 'Makes 20. Takes ' + nb('1h 26m') + ' and costs ' + nb('2,260 gp') + '.');
  want('a quote the work rule carries', WJ.quoteWords({ ok: true, count: 49, made: 37, fee: 5537, ruleMs: 7200000 }, '3h 26m'), 'Makes about 37. Takes ' + nb('3h 26m') + ' and costs ' + nb('5,537 gp') + '. This estimate includes the Work Time you buy each day.');
  want('a row with less time than a try', JW.shutWords(purse(0), row({ ok: false, error: 'work_cap', needMs: 251000, leftMs: 60000 })), 'Requires 4m of Work Time (1m left)');
  want('a meal job\'s misses are sets, not goods', JW.shortfallWords({ attempts: 20, plain: 2190, fine: 0, master: 0, sets: 15, refunded: 0 }), '5 failed');
  const ground = JW.shutWords(purse(0), row({ ok: false, error: 'band_locked', band: 2 }, { band: 2 }));
  if (!/^Hunt [A-Z].* first$/.test(ground) || /metal/.test(ground)) fails.push('AW-J2 band_locked row reads ' + JSON.stringify(ground) + ', want the ground to hunt');
  want('a band no ground opens', JW.shutWords(purse(0), row({ ok: false, error: 'band_locked', band: 99 }, { band: 99 })), 'Not Available Yet');
  /* AW-J2b (audit 2026-11-29 R-21): a shut Artificing row names the ground of its band its part drops on, the place its material line names,
     never another ground of that band (a Fire Ward said "Hunt Coppercap Warrens first" while its Ford Weed dropped at Hask's Ford) */
  want('a shut imbuement names its part\'s ground', JW.shutWords(purse(0), row({ ok: false, error: 'band_locked', band: 2 },
    { id: 'imbuement_fire_ward', trade: 'artificing', band: 2, inputs: { ford_weed: 5, bones: 4 } })), 'Hunt Hask\'s Ford first');
  /* ...whatever order the server lists its inputs in (QA pass 9: Bones first read "Hunt Coppercap Warrens first") */
  want('a shut imbuement, its Bones listed first', JW.shutWords(purse(0), row({ ok: false, error: 'band_locked', band: 2 },
    { id: 'imbuement_fire_ward', trade: 'artificing', band: 2, inputs: { bones: 4, ford_weed: 5 } })), 'Hunt Hask\'s Ford first');
  const short = JW.shortOf(row({ ok: false, error: 'short_inputs' }), { copper_ore: 1 });
  if (!short || short.head !== 'Needs 2 Copper Ore, have 1' || short.places.length !== 1 || !/Mining/.test(short.places[0].words) || !short.places[0].place) fails.push('AW-J2 a short row reads ' + JSON.stringify(short));
  if (JW.shortOf(row({ ok: false, error: 'short_inputs' }), { copper_ore: 2 }) || JW.shortOf(row({ ok: true, count: 1, fee: 0 }), {})) fails.push('AW-J2 a row that is not short names a material');
  /* AW-J2c (playtest loop 6, 2026-12-20): what a short row lacks and another hero in town holds is said with that hero's name; the most first, a hero
     out hunting or short of the lack never, and the line gives the hero in the ground's place */
  const peer = (slot, name, n, hunt = null) => { const e = { name, inventory: { copper_ore: n }, hunt }; return { slot, status: 'open', read: (k) => e[k] ?? null }; };
  const me = peer(0, 'Tess', 1), held = JW.holderOf([me, peer(1, 'Wren', 3), peer(2, 'Bryn', 312)], me, short);
  if (!held || held.slot !== 2 || held.qty !== 312 || held.item !== 'copper_ore') fails.push('AW-J2c the holder of 312 Copper Ore reads ' + JSON.stringify(held));
  want('AW-J2c a short row a hero can fill', WJ.quoteParts(short, '', held).join('|'), 'Needs 2 Copper Ore, have 1. Bryn: 312');
  { const few = { ...short, lack: 8 }, split = JW.holderOf([me, peer(1, 'Wren', 4), peer(2, 'Bryn', 5)], me, few);
    if (!split || split.name !== 'Bryn' || JW.holderOf([me, peer(1, 'Wren', 2), peer(2, 'Bryn', 5)], me, few)) fails.push('AW-J2c what two heroes hold together is not offered: ' + JSON.stringify(split)); }
  if (JW.holderOf([me, peer(1, 'Wren', 0)], me, short) || JW.holderOf([peer(0, 'Tess', 99)].slice(0, 0), me, short)) fails.push('AW-J2c a hero with none is named');
  const away = peer(3, 'Dorn', 500, { session_id: '5d1c0f2e-0000-4000-8000-000000000001', hunt_id: 'mill_cellar', ended: false });
  if (JW.holderOf([me, away], me, short)) fails.push('AW-J2c a hero out hunting is asked to hand it over');
  /* A JOB PAST ITS END IS READ AGAIN (QA P1-3: the list said done with Collect on and the bag stayed old), each read further from the last, until
     the record no longer holds it; never before its end, never for a hero with none */
  let loads = 0; const ended = hero({ trade_jobs: { trades: {}, job: job() } }, t0 + 4 * 3600000); ended.load = async () => { loads++; return true; };
  const asked = [];
  const step = async (ms) => { ended.clock += ms; asked.push(TP.settleDoneJob(ended)); await new Promise((r) => setTimeout(r, 0)); };
  await step(1000); await step(1500); await step(5000); await step(16000); await step(16000); await step(20000);
  ended.sections.trade_jobs = { trades: {}, job: null }; await step(90000);
  if (asked.join() !== 'false,true,false,true,false,true,false' || loads !== 3) fails.push('AW-J2 a job past its end was read ' + loads + ' times: ' + asked.join());
  /* ...and with the account the first ask collects it, once; what follows only reads */
  let reads = 0; const collects = [], over = hero({ trade_jobs: { trades: {}, job: job() } }, t0 + 4 * 3600000 + 5000); over.status = 'live'; over.slot = 1; over.load = async () => { reads++; return true; };
  const till = { server: { rpc: async (n, a) => { collects.push(n + ':' + a.p_early); return { ok: false, body: { ok: false, error: 'offline' } }; } } };
  for (const ms of [0, 16000, 32000]) { over.clock += ms; TP.settleDoneJob(over, till); for (let k = 0; k < 8; k++) await new Promise((r) => setTimeout(r, 0)); }
  if (collects.join() !== 'hr_trade_job_end:false' || reads !== 2) fails.push('AW-J2 a finished job on an open page asked ' + collects.join() + ' and read ' + reads + ' times');
  /* A RUNNING JOB'S FINISHED TRIES LAND (1365-job-landing.sql): one ask a try done past what the section says landed, none between tries, none
     past the end, none on a server that sends no `landed`; an ask that brought nothing waits; the line says what is in Storage */
  const lj = (o) => job({ attempt_ms: 240000, count: 60, ends_at: new Date(t0 + 4 * 3600000).toISOString(), started_at: new Date(t0).toISOString(), ...o });
  const lh = hero({ trade_jobs: { trades: {}, job: lj({ landed: { tries: 0, made: 0 } }) } }, t0); lh.status = 'live'; lh.slot = 2; lh.load = async () => true;
  const landAsks = []; const la = { server: { rpc: async (n, a) => { landAsks.push(n + ':' + JSON.stringify(a)); return { ok: true, body: { ok: true, landed: null, envelope: {} } }; } } };
  const lstep = async (ms) => { lh.clock += ms; const r = TP.landDoneTries(la, lh); for (let k = 0; k < 8; k++) await new Promise((x) => setTimeout(x, 0)); return r; };
  const ls = [await lstep(239000), await lstep(3000), await lstep(1000)];
  lh.sections.trade_jobs = { trades: {}, job: lj({ landed: { tries: 1, made: 146 } }) }; ls.push(await lstep(60000), await lstep(180000));
  lh.sections.trade_jobs = { trades: {}, job: lj({}) }; ls.push(await lstep(600000));
  lh.sections.trade_jobs = { trades: {}, job: lj({ landed: { tries: 1, made: 146 } }) }; ls.push(await lstep(5 * 3600000));
  if (ls.join() !== 'false,true,false,false,true,false,false' || landAsks.join('|') !== Array(2).fill('hr_trade_job_land:{"p_slot":2}').join('|')) fails.push('AW-J2 a running job asked to land ' + ls.join() + ' ' + landAsks.join('|'));
  want('the line with goods landed', WJ.jobLineOf({ name: 'Catch Shrimp', face: 'shrimp', endsAt: t0 + 3600000, due: false, landed: { tries: 2, made: 292 } }, t0).words, 'Catch Shrimp: ' + nb('1h') + ' Remaining. 292 Raw Shrimp in Storage.');
  want('the line before the first landing', WJ.jobLineOf({ name: 'Catch Shrimp', face: 'shrimp', endsAt: t0 + 3600000, due: false, landed: { tries: 0, made: 0 } }, t0).words, 'Catch Shrimp: ' + nb('1h') + ' Remaining');
  /* THE DONE LINE (QA P1-4, restored): the server's own result, once; a job stopped early says none */
  const last = { id: job().id, recipe: 'fish_b0', trade: 'fishing', name: 'Catch Shrimp', face: 'shrimp', plain: 118, fine: 2, master: 0, xp: 35964 };
  const gone = hero({ trade_jobs: { trades: {}, job: null } }, t0 + 5 * 3600000), saw = { id: job().id, name: 'Catch Shrimp', endsAt: t0 + 4 * 3600000 };
  want('the done line', (TN.jobDoneOf(gone, saw, last) || {}).text, 'Marlow finished Catch Shrimp. 120 Raw Shrimp went to Storage (+35,964 Fishing XP).');
  /* the new interface's press opens where the goods went (town review T118); today's stays */
  const doneGo = (skin) => { const had = globalThis.document; globalThis.document = /** @type {any} */ ({ documentElement: { getAttribute: () => skin } }); try { const l = TN.jobDoneOf(gone, saw, last); return [l.action, l.button].join(); } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; } };
  want('the done line\'s press, new interface and today\'s', [doneGo('iron'), doneGo(null), GOES.OPENS.storage].join(' | '), 'storage,Open Storage | , | storage');
  want('the done line with no result read', (TN.jobDoneOf(gone, saw, null) || {}).text, 'Marlow: Catch Shrimp done');
  /* FEWER THAN THE COUNT SAYS WHY (played 2026-11-28: a Turnip Juice job quoted 16 and gave 14 with no reason): the server's misses
     (attempts less goods) and its unstarted sets (refunded with their fee) */
  want('the done line short of its count', (TN.jobDoneOf(gone, saw, { ...last, attempts: 122, refunded: 3 }) || {}).text,
    'Marlow finished Catch Shrimp. 120 Raw Shrimp went to Storage (+35,964 Fishing XP). 2 failed and 3 not started.');
  /* the alert centre tells a line once by its id: the same job's line keeps one id on every read */
  want('the done line id, read twice', [(TN.jobDoneOf(gone, saw, last) || {}).id, (TN.jobDoneOf(gone, saw, null) || {}).id].join(' '), 'job:' + saw.id + ' job:' + saw.id);
  want('a job stopped early', TN.jobDoneOf(hero({ trade_jobs: { trades: {}, job: null } }, t0 + 3600000), saw, last), null);
  want('a job still running', TN.jobDoneOf(busy, saw, last), null);
  /* ...and THE ALERT CENTRE tells it once, with the result it reads (one ask), and nothing for a Stop; the away card's line takes its result the same way */
  const AL = await imp('src/shell/alerts.js');
  const centreOf = (cs, asks) => AL.createAlertCenter({ viewed: 0, character: () => cs, characters: () => [cs], subscribe: () => () => {},
    server: { rpc: async (n) => { asks.push(n); return { ok: true, body: { ok: true, at: now, until: '2027-01-01T00:00:00Z', version: 1, recipes: [{ id: 'fish_b0', name: 'Catch Shrimp', trade: 'fishing', face: 'shrimp', inputs: {}, quote: null }],
      last: { id: job().id, recipe: 'fish_b0', name: 'Catch Shrimp', face: 'shrimp', settled_at: now, result: { end: 'done', recipe: 'fish_b0', plain: 118, fine: 2, master: 0, xp: 35964 } }, stock: {} } }; } } }, { track: () => {}, clock: () => 0 });
  const live = (sections, clock, stamp) => Object.assign(hero(sections, clock), { status: 'live', subs: new Set(), record: { version: 1, residue: stamp ? { awaySeen: stamp } : {} }, setResidue(f, v) { this.record = { version: 1, residue: Object.assign({}, this.record.residue, { [f]: v }) }; return true; },
    subscribe(fn) { this.subs.add(fn); return () => this.subs.delete(fn); }, flushResidue: async () => {}, load: async () => {} });
  const say = async (cs) => { for (const fn of cs.subs) fn(cs, 'changed'); for (let k = 0; k < 6; k++) await new Promise((r) => setTimeout(r, 0)); };
  const works = (c) => c.list().filter((a) => a.kind === 'work').map((a) => a.text);
  const asks1 = [], watched = live({ trade_jobs: { trades: {}, job: job() } }, t0), c1 = centreOf(watched, asks1);
  await say(watched); watched.clock = t0 + 4 * 3600000 + 5000; watched.sections.trade_jobs = { trades: {}, job: null }; await say(watched); await say(watched);
  if (JSON.stringify(works(c1)) !== '["Marlow finished Catch Shrimp. 120 Raw Shrimp went to Storage (+35,964 Fishing XP)."]' || asks1.length !== 1) fails.push('AW-J2 a job that ended in view is told ' + JSON.stringify([works(c1), asks1]));
  c1.destroy();
  const stopped = live({ trade_jobs: { trades: {}, job: job() } }, t0), c2 = centreOf(stopped, []);
  await say(stopped); stopped.clock = t0 + 60000; stopped.sections.trade_jobs = { trades: {}, job: null }; await say(stopped);
  if (works(c2).length) fails.push('AW-J2 a job the player stopped is told as done: ' + JSON.stringify(works(c2)));
  c2.destroy();
  const back1 = live({ trade_jobs: { trades: {}, job: null } }, t0 + 6 * 3600000, { s: 'town:job:' + job().id, at: t0, h: 'fish_b0' }), c3 = centreOf(back1, []);
  await say(back1); await say(back1);
  const awaySaid = c3.list().filter((a) => a.kind === 'away').map((a) => a.text);
  if (awaySaid.length !== 1 || !/^Away 6h · Marlow at work: Catch Shrimp · Job done · 120 Raw Shrimp, \+35,964 Fishing XP$/.test(awaySaid[0])) fails.push('AW-J2 the away line of a job reads ' + JSON.stringify(awaySaid));
  c3.destroy();
  /* THE AWAY LINE for a job: still running, and done with the server's result */
  const stamp = AW.workStampOf(busy);
  want('the stamp', JSON.stringify(stamp), JSON.stringify({ s: 'town:job:' + job().id, at: t0, h: 'fish_b0' }));
  /* a running job that leaves no stamp is a red here, not a throw (the caller, away-recap.js, reads no line without one) */
  if (!stamp) fails.push('AW-J2 a running job leaves no away stamp'); else {
  const span = (ms) => Math.round(ms / 3600000) + 'h';
  const back = hero({ trade_jobs: { trades: {}, job: job() } }, t0 + 3600000), over = hero({ trade_jobs: { trades: {}, job: null } }, t0 + 6 * 3600000);
  want('the away line, running', (AW.awayWorkLineOf(back, stamp, span) || {}).text, 'Away 1h · Marlow at work: Catch Shrimp · 3h left');
  want('the away line, done', (AW.awayWorkLineOf(over, stamp, span, last) || {}).text, 'Away 6h · Marlow at work: Catch Shrimp · Job done · 120 Raw Shrimp, +35,964 Fishing XP');
  want('the away line, its result not read', (AW.awayWorkLineOf(over, stamp, span) || {}).askJob, job().id);
  if (AW.awayWorkSettled(hero({ trade_jobs: { trades: {}, job: job() } }, t0 + 6 * 3600000), stamp, 600000) || !AW.awayWorkSettled(over, stamp, 600000)) fails.push('AW-J2 the away line is judged before the server collected the job');
  }
  /* (THE FUEL RUN'S END, its "burned" lines and the Stop's count, left with the fuel runs and the old Inner Flame skill, 2026-12-05) */
  if ('workDoneOf' in TN || 'runningRunOf' in TN) fails.push('AW-J2 the fuel run\'s end line is back in town-news.js');
  /* the Stop's own line claims nothing it did not see (QA 14, 17) */
  const said = async (sections, after) => { const cs = at(null, sections); cs.edgeIntent = async () => ({ ok: true }); let line = ''; await BU.stopBury(cs, {}, async (fn, w, done) => { await fn(); Object.assign(cs.sections, after); line = done({ ok: true }); }); return line; };
  want('a Stop of a training session', await said({ state: { active_kind: 'training', active_id: 'x' } }, {}), 'Stopped');
  /* THE JOB NO LONGER SOLD BY A BENCH: no item's card guarantees a piece of a bench job (item 5) */
  const claims = ['crown_shard', 'rat_kings_crown'].filter(   // the two guarantee gems the bench cut retired
    (id) => LORE.usesOf(id, ['jewel_guarantees']).some((x) => /^Guarantees/.test(x)));
  if (claims.length) fails.push('AW-J2 the card still guarantees a bench job\'s piece: ' + claims.join(', '));
  /* ONE PIECE IS NEVER "1 Bones" (TK-8b, TK-8c, live v0.2.135): a count beside a name goes through itemNameFor in every Work and bag source, and every
     stack named in the plural has its one-form */
  const { readFileSync, readdirSync } = await import('node:fs');
  const files = (d) => readdirSync(join(base, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(d + '/' + e.name) : e.name.endsWith('.js') ? [d + '/' + e.name] : []));
  const raw = files('src/shell').concat(files('src/app'), files('src/hunt-view')).filter((f) => /whole\([^()]*(?:\([^()]*\))?[^()]*\) \+ ' ' \+ itemName\(/.test(readFileSync(join(base, f), 'utf8')));
  if (raw.length) fails.push('AW-J2 a count beside an item\'s plain name in ' + raw.join(', ') + ': itemNameFor');
  const { ITEMS } = await imp('src/data/items.js');
  const BITS = await imp('src/shell/widgets/bits.js');
  /* a name "X of Ys" counts its X, so one is the name itself ("Bundle of Bolts"; plurals.js manyName, AW-63r) and only a name with no "of" is held here;
     the rule still bites a plain plural, planted */
  const pluralNamed = (n) => /(Bones|Runes|Arrows|Bolts|Feathers|Shards)$/.test(n || '') && !/ of /.test(n);
  if (!pluralNamed('Big Bones') || pluralNamed('Bundle of Bolts')) fails.push('AW-J2 the plural-name rule misreads a planted name');
  const plain = Object.keys(ITEMS).filter((id) => pluralNamed(ITEMS[id].n) && BITS.itemNameFor(id, 1) === BITS.itemName(id) && /s$/.test(ITEMS[id].n));
  if (plain.length) fails.push('AW-J2 a stack named in the plural has no one-form: ' + plain.slice(0, 4).join(', '));
  /* ...and a rune, named for one, takes its s beside any other count (QA pass 10: "2 Blank Rune") */
  const runes = [['rune_blank', 2], ['rune_blank', 1], ['chalked_earth_rune', 1500], ['rune_essence', 2]].map(([id, n]) => BITS.itemNameFor(id, n)).join(', ');
  if (runes !== 'Blank Runes, Blank Rune, Chalked Earth Runes, Rune Essence') fails.push('AW-J2 runes beside a count read ' + runes);
  /* ...and so does every stack named for one (QA pass 11 A14: "Uses 2 Bronze Bar per 30 Coarse Whetstone") */
  const stacks = [['bronze_bar', 2], ['coarse_whetstone', 30], ['mudlark_hook', 5], ['mudlark_hook', 1], ['copper_ore', 9], ['big_bones', 1], ['iron_arrows', 3]].map(([id, n]) => BITS.itemNameFor(id, n)).join(', ');
  if (stacks !== 'Bronze Bars, Coarse Whetstones, Mudlark Hooks, Mudlark Hook, Copper Ore, Big Bone, Iron Arrows') fails.push('AW-J2 stacks beside a count read ' + stacks);
  return fails;
}

async function pure() {
  return (await jobsRules(ROOT)).concat(await jobWordRules(ROOT));
}

/* The page rules, in the monolith's order (a mutant is caught by the first rule that goes red: tests/_alpha-windows.mjs pageRun). */
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, pure, async ({ fails, open, shot, runs }) => {
    /* mutant-rules-start */
    if (runs('AW-60', 'AW-60n')) { // AW-60 THE WINDOWS SAY IT (blind crafting panel 2026-11-01): the rules above, read where the player reads them
      const town = (e) => {
        for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
        e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, bank_cap: 40 });
        e.bank = {};
        e.inventory = { bone_chips: 12, rat_tail: 31, venom_sac: 3, chalked_fire_rune: 40, turnip_juice: 9, cooked_shrimp: 5, stone_maul: 2 };
        e.shop = Object.assign({}, e.shop, { bids: { bone_chips: 5, rat_tail: 6, venom_sac: 40, turnip_juice: 6, cooked_shrimp: 3, stone_maul: 20 } });
        /* the deed names Venom Sac, a Junk drop no recipe spends: only the House's own word keeps it from Sell all junk */
        e.home = { tier: 2, rooms: [], tiers: [{ offer: 'property.manor', name: 'Manor', tier: 3, need: 2, owned: false, gold: 10000, items: { oak_plank: 6, silk_thread: 8, venom_sac: 2 } }] };
      };
      const { ctx, page, errors, s, up } = await open({ mutateEnv: town });
      const say = (q) => page.evaluate((x) => { const el = document.querySelector(x); return el ? el.textContent : null; }, q);
      if (!up) fails.push('AW-60 the town did not mount');
      else {
        /* The Shop: Bone Chips are a Material (the Hearth burns them, the jobs take them); Venom Sac is Junk the House's next deed names;
           Rat Tail is Junk nothing wants. Only the first two are kept, so the button's price is the Rat Tails alone. */
        await openWin(page, 'v', 'shop');
        await page.click('[data-hs-win="shop"] .hw-tab[data-tab="sell"]');
        await page.waitForTimeout(200);
        const gel = await say('[data-hs-win="shop"] .hw-sell-list .hw-line[data-item="bone_chips"] small');
        const tail = await say('[data-hs-win="shop"] .hw-sell-list .hw-line[data-item="rat_tail"] small');
        const sac = await say('[data-hs-win="shop"] .hw-sell-list .hw-line[data-item="venom_sac"] small');
        /* a row says what it holds and its price; what is kept is counted in Details, and the price below is the proof of it (Tyler 2026-12-19) */
        if ([gel, tail, sac].some((w) => !w || /kept|junk/i.test(w))) fails.push('AW-60 the Shop\'s rows read ' + JSON.stringify([gel, tail, sac]));
        if (!/ for 186 gp$/.test(await say('[data-hs-win="shop"] [data-hs-act="sell-loot"]') || '')) fails.push('AW-60 Sell All junk is priced ' + await say('[data-hs-win="shop"] [data-hs-act="sell-loot"]'));
        /* AW-60n the note under the two sales reads aloud as sentences (audit 2026-11-18 A14: "Keeps worn, higher-tier and Rare pieces Keeps 8 Material
           stacks" ran on): one of two outgrown Stone Mauls for Sell spare gear (one stays: the hero swings a hammer too), the kept Materials for Sell All junk, each part closed by its own stop */
        const note = await say('[data-hs-win="shop"] .hw-sell-note');
        const spareSay = await say('[data-hs-win="shop"] .hw-sell-spare-say');
        if (!/^Kept by Sell All Junk: \d+ Material stacks?$/.test(note || '') || !/^Kept: Equipped Gear, Upgrades, Rares$/.test(spareSay || '')) fails.push('AW-60n the Sell tab\'s notes read ' + JSON.stringify([spareSay, note]));
        /* (the gathering tools' warnings, on a sale and in Storage, left with the tools: 09-crafting 4.17) */
        /* The House: a short material's source sits under its cost. */
        await openWin(page, 'e', 'house');
        /* the House loads on its first open (lane/boot-doors2): its door's one line stands until the deed is drawn */
        await wait(page, () => document.querySelector('[data-hs-win="house"] .hw-deed > *'), null, 4000);
        const house = await say('[data-hs-win="house"] .hw-deed');
        if (!/Oak Plank 6 \(none in bag or Storage\)/.test(house || '') || !/Silk Thread 8[^.]*Dropped by .* at Mill Cellar/.test(house || '')) fails.push('AW-60 the House reads ' + house);
        /* (a bench row's short input and no-buyer tag, and the tool line, left with the client's bench: 09-crafting 4.17) */
        /* The ground's page lists its materials, with the engine's chance. */
        await openWin(page, 'h', 'hunts');
        await page.click('.hw-hunt[data-hunt="meadowbrook_thicket"]');
        await page.waitForTimeout(250);
        if (!/Wolf Pelt\s*Briarcoat Wolf and Old Grayjaw\s*\d/.test(await page.evaluate(() => document.querySelector('[data-hs-win="hunts"] .hw-hd-mats')?.innerText || ''))) fails.push('AW-60 the Thicket\'s Materials read ' + await say('[data-hs-win="hunts"] .hw-hd-mats'));
        /* The tooltip: a stack with no bid says who won't buy it, in plain words. */
        await openWin(page, 'b', 'inventory');
        await page.tap('[data-hs-win="inventory"] .hw-pocket[data-item="chalked_fire_rune"]');
        const tip = await wait(page, () => document.querySelector('.hw-tip.is-on'), null, 1500) ? await say('.hw-tip') : '';
        if (!/Cannot Be Sold/.test(tip) || /priced/.test(tip)) fails.push('AW-60 the rune\'s tooltip reads ' + tip);
        await page.mouse.move(2, 2);
      }
      if (errors.length) fails.push('AW-60 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('AW-22', 'AW-22T', 'AW-J1n')) { // AW-22 THE JOBS LIST (09-crafting 4.17): the Work window is the town work; every number the server's; Start, the running line, Stop
      const W = '[data-hs-win="skills-trade"]';
      const town = (e) => {
        for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
        e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, bank_cap: 40 });
        e.inventory = Object.assign({}, e.inventory, { shrimp: 30, bones: 5 });
        e.work_day = { cap_ms: 36000000, today_ms: 7200000, left_ms: 28800000, premium: false };
        e.trade_jobs = tradeJobsFixture(e.now, { cooking: 3, smithing: 5 });
        /* a shut job the server lists FIRST (the imbuements lead its list): the page shows what the hero can start before it */
        e.trade_jobs.recipes.unshift({ id: 'imbuement_fire_ward', name: 'Make Fire Ward', trade: 'artificing', kind: 'imbuement', band: 0, face: 'fire_ward', r_level: 1,
          inputs: { bones: 4 }, quote: { ok: false, error: 'band_locked' } });
        /* ...and one in Cook Shrimp's own category, so the board's order is seen inside a category (the Work board rework split the lists by
           category, and the imbuement above alone no longer shares a list with any job the hero can start) */
        const cook = e.trade_jobs.recipes.find((r) => r.id === 'meal_b0');
        e.trade_jobs.recipes.unshift(Object.assign({}, cook, { id: 'meal_b9', name: 'Cook Trout', r_level: 4, quote: { ok: false, error: 'rung_locked', level: 3, need: 4 } }));
      };
      const { ctx, page, errors, s, up } = await open({ mutateEnv: town });
      let letQuotes = () => {};
      s.quotesGate = new Promise((ok) => { letQuotes = ok; });
      /* the server takes the job: the next read holds it running (the stub moves its own record, as hr_trade_job_start does) */
      s.onCall = (name, b) => {
        const tj = s.env.trade_jobs;
        if (name === 'hr_trade_job_start') tj.job = { id: '11111111-1111-4111-8111-111111111111', recipe: b.p_recipe, name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', band: 0,
          count: b.p_count, fee: b.p_fee, started_at: s.env.now, ends_at: new Date(Date.parse(s.env.now) + 4 * 3600000).toISOString(), attempt_ms: 1440000, due: false };
        if (name === 'hr_trade_job_end' && tj.job) { tj.last = { id: tj.job.id, recipe: tj.job.recipe, name: tj.job.name, face: tj.job.face, settled_at: s.env.now, result: { end: 'early', attempts: 2, plain: 2, fine: 0, master: 0, xp: 1440 } }; tj.job = null; }
        if (name === 'hr-accrue' && b.verb === 'set_activity' && b.activity && b.activity.kind === 'idle') Object.assign(s.env.state, { active_kind: 'idle', active_id: null });
      };
      const say = (q) => page.evaluate((x) => { const el = document.querySelector(x); return el ? el.textContent : null; }, q);
      /* the Jobs board shows one category's list and the picked job's card: a job is picked as a player picks it, its category, then its line */
      const pickJob = async (id) => {
        await page.click(W + ' .hw-jobs-cat[data-jobs~="' + id + '"]');
        await page.click(W + ' .hw-jobs-line[data-id="' + id + '"] .hw-jpick');
        await wait(page, ([w, i]) => !!document.querySelector(w + ' .hw-jobs-detail .hw-job[data-id="' + i + '"]'), [W, id], 4000);
      };
      const jobRow = () => page.evaluate((w) => { const li = document.querySelector(w + ' .hw-job[data-id="meal_b0"]'); const b = li && li.querySelector('[data-hs-act="work-go"]');
        return li ? { name: li.querySelector('.hw-job-name').textContent, inputs: li.querySelector('.hw-job-inputs').textContent, quote: li.querySelector('.hw-job-quote').textContent, off: !!b && b.disabled, lv: li.querySelector('.hw-work-lv').textContent } : null; }, W);
      const jobLine = () => page.evaluate((w) => { const l = document.querySelector(w + ' .hw-jobs-now'); return l ? { on: l.classList.contains('is-on'), text: l.querySelector('.hw-burying-q').textContent,
        collect: l.querySelector('[data-hs-act="tjob-collect"]').disabled, stop: l.querySelector('[data-hs-act="tjob-stop"]').disabled } : null; }, W);
      if (!up) fails.push('AW-22 the town did not mount');
      else if (!(await openWin(page, 'g', 'skills-trade'))) fails.push('AW-22 G opened no Work window');
      else {
        /* THE LIST WHILE IT IS READ: no row and no press, and it says so; then a first read that is refused says that, and the next one lands */
        const loading = await page.evaluate((w) => { const p = document.querySelector(w + ' .hw-jobs-loading'); return { on: !!p && p.classList.contains('is-on') && p.getClientRects().length > 0, text: p && p.textContent, rows: document.querySelectorAll(w + ' .hw-job').length }; }, W);
        if (!loading.on || !/^Loading/.test(loading.text || '') || loading.rows) fails.push('AW-22 while the quotes are out the list reads ' + JSON.stringify(loading));
        s.quotesNo = { ok: false, error: 'rate_limited' };
        letQuotes();
        await wait(page, (w) => /Updating job prices/.test(document.querySelector(w + ' .hw-jobs-why').textContent), W);
        const limited = await page.evaluate((w) => ({ why: document.querySelector(w + ' .hw-jobs-why').textContent, loading: document.querySelector(w + ' .hw-jobs-loading').classList.contains('is-on') }), W);
        s.quotesNo = { ok: false, error: 'gm_walled' };
        if (limited.why !== 'Updating job prices…' || limited.loading) fails.push('AW-22 a refused first read reads ' + JSON.stringify(limited));
        s.quotesGate = null;
        if (await reloadAndPlay(page) && await openWin(page, 'g', 'skills-trade')) {
          /* the hold line stands while the list is read (work-window-tidy), so wait for the read's own answer */
          await wait(page, (w) => /Game Master/.test(document.querySelector(w + ' .hw-jobs-why').textContent), W);
          const gm = await page.evaluate((w) => ({ why: document.querySelector(w + ' .hw-jobs-why').textContent, loading: document.querySelector(w + ' .hw-jobs-loading').getClientRects().length }), W);
          if (gm.why !== 'Not with a Game Master\'s account' || gm.loading) fails.push('AW-22 a Game Master\'s Jobs list reads ' + JSON.stringify(gm));
        } else fails.push('AW-22 the reload did not come back');
        s.quotesNo = null;
        if (!(await reloadAndPlay(page)) || !(await openWin(page, 'g', 'skills-trade'))) fails.push('AW-22 the reload did not come back');
        await wait(page, (w) => document.querySelectorAll(w + ' .hw-job').length > 0, W);
        await page.waitForTimeout(300);
        /* AW-22T (UI audit 2026-11-18) the band's name stands on ONE line, at the window's own width and at 380 px (a narrow sheet: at 1440 the
           window is wide enough that "Gathering and crafting" fits one line, so the wide read alone let the long name back in) */
        const titleLines = await page.evaluate((w) => { const win = document.querySelector(w), h = win.querySelector('.hs-win-title'), lines = () => Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight));
          const wide = lines(), was = win.style.width; win.style.width = '380px'; const narrow = lines(); win.style.width = was; return Math.max(wide, narrow); }, W);
        if (titleLines !== 1) fails.push('AW-22T the Work band takes ' + titleLines + ' lines');
        /* the window: the work day, the Jobs list, the trades; no gathering node and no bench row anywhere */
        const day = await say(W + ' .hw-work-day');
        if (!/^Work Time Remaining: 8\s?h\s+Resets in \d+(h|m)/.test(day || '')) fails.push('AW-22 the work day reads ' + JSON.stringify(day));
        const old = await page.evaluate((w) => document.querySelectorAll(w + ' .hw-work-row:not(.hw-job), ' + w + ' [data-hs-act="work-go"][data-kind], ' + w + ' [data-hs-act="open-skill"]').length, W);
        if (old) fails.push('AW-22 the Work window still draws ' + old + ' gathering or bench control(s)');
        await page.click(W + ' .hw-tab[data-tab="skills"]');
        const trades = await page.evaluate((w) => Array.from(document.querySelectorAll(w + ' .hw-trades .hw-skill')).map((li) => li.getAttribute('data-key') + ':' + li.querySelector('.hw-skill-lv').textContent), W);
        if (trades.length !== 9 || !trades.includes('cooking:3') || !trades.includes('smithing:5')) fails.push('AW-22 the trades read ' + JSON.stringify(trades));
        /* AW-J1n in the window (QA pass 14): Artificing's next line is the Jobs list's shut Fire Ward and what opens it, never a Level line */
        const art = await page.evaluate((w) => { const li = document.querySelector(w + ' .hw-trades .hw-skill[data-key="artificing"] .hw-skill-one'); return li ? li.textContent : null; }, W);
        if (!/^Make Fire Ward · Hunt .+ first$/.test(art || '')) fails.push('AW-J1n the Skills tab\'s Artificing line reads ' + JSON.stringify(art) + ', want the Jobs list\'s Make Fire Ward and its ground');
        await page.click(W + ' .hw-tab[data-tab="jobs"]');
        /* THE FIRST AMOUNT IS THE WHOLE DAY (fit bar C5, critic 2026-12-11: Chop started 1 batch and the hero idled 23 h; 09-crafting 4.11): the row
           offers the server's whole quote, 10 over 4 h, and asks no shorter one. A wait first, so an hour's pick that comes would be seen. */
        let row = await jobRow();
        for (let i = 0; i < 20 && row && !/^Makes /.test(row.quote); i++) { await page.waitForTimeout(150); row = await jobRow(); }
        await page.waitForTimeout(600); row = await jobRow();
        if (!row || row.name !== 'Cook Shrimp' || row.inputs !== 'A batch of 146 Cooked Shrimp uses 1 Raw Shrimp' || !/^Makes 10 Cooked Shrimp\. Takes 4h/.test(row.quote) || !/^Cooking \d+$/.test(row.lv) || row.off) fails.push('AW-22 the job row reads ' + JSON.stringify(row) + ', want the whole day (10 over 4h)');
        /* the board opens on the category with a job to start (Cooking), the shut Fire Ward under Crafting */
        const order = await page.evaluate((w) => ({ cat: (document.querySelector(w + ' .hw-jobs-cat[aria-pressed="true"]') || {}).dataset?.cat,
          list: Array.from(document.querySelectorAll(w + ' .hw-jobs-rows .hw-jobs-line')).map((li) => li.getAttribute('data-id') + (li.classList.contains('is-locked') ? ':shut' : '')),
          craft: document.querySelector(w + ' .hw-jobs-cat[data-cat="crafting"]').getAttribute('data-jobs') }), W);
        if (order.cat !== 'cooking' || order.list.join() !== 'meal_b0,meal_b9:shut' || order.craft !== 'imbuement_fire_ward') fails.push('AW-22 the Jobs board reads ' + JSON.stringify(order) + ', want what the hero can start first');
        /* A JOB'S NAME READS WHOLE (QA pass 10: "Cut Chalked E..." twelve times at 1440 px): the longest name and its Level, planted on the row, are cut nowhere, the Level beside or under it */
        const names = await page.evaluate((w) => {
          const li = document.querySelector(w + ' .hw-job[data-id="meal_b0"]'), n = li.querySelector('.hw-job-name'), l = li.querySelector('.hw-work-lv'), was = [n.textContent, l.textContent];
          n.textContent = 'Cut Chalked Rupture Runes'; l.textContent = 'Needs Runecutting 1';
          const g = document.createRange(); g.selectNodeContents(n);
          const a = g.getBoundingClientRect(), b = l.getBoundingClientRect(), s = li.querySelector('.hw-work-go').getBoundingClientRect(), c = n.getBoundingClientRect();
          /* ...nor crushed into a strip beside its Level (the Level held the line and the name broke into 4 lines of 86 px): two lines at most */
          const cs = getComputedStyle(n), lines = Math.round(a.height / (parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2));
          const out = { cut: n.scrollWidth > n.clientWidth + 1 || a.width > c.width + 1, over: a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5, past: (a.right > s.left + 0.5 && a.bottom > s.top + 0.5) || (b.right > s.left + 0.5 && b.bottom > s.top + 0.5), crushed: lines > 2 ? lines : 0 };
          n.textContent = was[0]; l.textContent = was[1];
          return out; }, W);
        if (names.cut || names.over || names.past || names.crushed) fails.push('AW-22 the longest job name is cut or crushed beside its Level or runs under Start (the card puts Start on its own line): ' + JSON.stringify(names));
        if (shots) await shot(page, 'work-1440x900-jobs');
        /* A ROW THE PURSE CAN'T PAY (item 4): the server's refusal, and an open quote over the purse now: Start can't be pressed by mouse, touch or
           keyboard, the row says the fee and what is missing, and nothing is sent whichever way it is pressed */
        s.env.state = Object.assign({}, s.env.state, { gold: 36, gold_v: 50 });
        s.env.trade_jobs.recipes = s.env.trade_jobs.recipes.filter((r) => r.id !== 'meal_b9');   // the order's shut Cook Trout has done its work
        delete s.env.inventory.normal_log; if (s.env.bank) delete s.env.bank.normal_log;
        s.env.trade_jobs.recipes.push({ id: 'drink_b0', name: 'Press Turnip Juice', trade: 'cooking', kind: 'drink', band: 0, face: 'turnip_juice', r_level: 1, inputs: { turnip: 1 }, quote: { ok: false, error: 'insufficient_gold', fee: 113, count_cap: 40 } });
        s.env.trade_jobs.recipes.push({ id: 'bar_b0', name: 'Smelt Bronze Bars', trade: 'smithing', kind: 'bar', band: 0, face: 'bronze_bar', r_level: 1, inputs: { copper_ore: 1 }, quote: { ok: true, count: 4, fee: 400, ends_at: new Date(Date.parse(s.env.now) + 3600000).toISOString() } });
        s.env.trade_jobs.recipes.push({ id: 'shaft_b0', name: 'Saw Normal Planks', trade: 'woodcrafting', kind: 'shaft', band: 0, face: 'normal_plank', r_level: 1, inputs: { normal_log: 1 }, quote: { ok: false, error: 'short_inputs', count_cap: 40 } });
        await pushEnvelope(page, s);
        await wait(page, (w) => Array.from(document.querySelectorAll(w + ' .hw-jobs-cat')).flatMap((c) => (c.getAttribute('data-jobs') || '').split(' ').filter(Boolean)).length === 5, W, 14000);
        /* (a short input's dot is the house's, kept to "have 0" by its no-break space: qa-mid-1211 b, "have 0 ·" stood alone when the link wrapped) */
        for (const [id, words] of [['drink_b0', 'Cost: 113 gp (77 gp short)'], ['bar_b0', 'Cost: 400 gp (364 gp short)'], ['shaft_b0', 'Needs 1 Normal Log, have 0 · Gathered with Woodcutting']]) {
          await pickJob(id);
          const b = W + ' .hw-job[data-id="' + id + '"] [data-hs-act="work-go"]';
          const seen = await page.evaluate(([w, i]) => { const li = document.querySelector(w + ' .hw-job[data-id="' + i + '"]'); const go = li.querySelector('[data-hs-act="work-go"]'); go.scrollIntoView({ block: 'center' }); return { words: li.querySelector('.hw-job-quote').textContent, off: go.disabled }; }, [W, id]);
          if (seen.words !== words || !seen.off) fails.push('AW-22 a shut row reads ' + JSON.stringify(seen) + ', want ' + JSON.stringify(words));
          const box = await (await page.$(b)).boundingBox();
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          const focus = await page.evaluate((q) => { const e = document.querySelector(q); e.focus(); return document.activeElement === e; }, b);
          await page.keyboard.press('Enter'); await page.keyboard.press(' ');
          const cdp = await page.context().newCDPSession(page);
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await cdp.detach();
          /* ...nor by a press the page itself sends the window's handler (a control re-enabled by hand) */
          await page.evaluate((q) => { const e = document.querySelector(q); e.disabled = false; e.click(); }, b);
          await page.waitForTimeout(250);
          if (focus || sent(s, 'hr_trade_job_start').length) fails.push('AW-22 a Start the hero can\'t pay for or supply was pressed: ' + id + ' focus ' + focus + ', sent ' + sent(s, 'hr_trade_job_start').length);
        }
        /* A HUNT TURNS EVERY START OFF, in words, and nothing is asked while it runs (QA P1-5, 12) */
        const hunting = { session_id: '44444444-4444-4444-8444-444444444444', hunt_id: 'mill_cellar' };
        const kept = s.env.state;
        s.env.state = Object.assign({}, kept, { active_kind: 'combat', active_id: 'mill_cellar' }); s.env.hunt = hunting;
        await pushEnvelope(page, s);
        const out = await page.evaluate((w) => ({ why: document.querySelector(w + ' .hw-jobs-why').textContent, on: Array.from(document.querySelectorAll(w + ' [data-hs-act="work-go"]')).filter((x) => !x.disabled).length }), W);
        if (out.why !== 'Leave the hunt first' || out.on) fails.push('AW-22 while hunting the list reads ' + JSON.stringify(out));
        s.env.state = Object.assign({}, kept, { gold: 5000, gold_v: 60 }); delete s.env.hunt; s.env.trade_jobs.recipes.splice(2);
        await pushEnvelope(page, s);
        await wait(page, (w) => Array.from(document.querySelectorAll(w + ' .hw-jobs-cat')).flatMap((c) => (c.getAttribute('data-jobs') || '').split(' ').filter(Boolean)).length === 2, W, 14000);
        await pickJob('meal_b0');
        await wait(page, (w) => !document.querySelector(w + ' .hw-job[data-id="meal_b0"] [data-hs-act="work-go"]').disabled, W, 14000);
        /* BEFORE A START (playtest loop 11): the list says the job stops the hunt, and 1 h picks the count that fills an hour of the 4 h quote, at
           the server's own quote for it; All day gives the whole count back */
        const holds = await page.evaluate((w) => document.querySelector(w + ' .hw-jobs-why').textContent, W);
        if (!/can't hunt while this job runs/.test(holds)) fails.push('AW-22 nothing says a job stops the hunt: ' + JSON.stringify(holds));
        const amount = (n) => wait(page, ([w, c]) => document.querySelector(w + ' .hw-job[data-id="meal_b0"] .hw-job-count').value === c, [W, n], 6000);
        await page.click(W + ' [data-hs-act="tjob-span"][data-hours="1"]');
        if (!(await amount('2')) || !sent(s, 'hr_trade_job_count_quote').some((c) => c.body.p_count === 2)) fails.push('AW-22 the 1h press did not pick an hour\'s count at the server\'s quote');
        await page.click(W + ' [data-hs-act="tjob-span"][data-hours="0"]');
        if (!(await amount('10'))) fails.push('AW-22 All day did not give the whole count back');
        /* Start: ONE hr_trade_job_start naming the server's quote, never a number of the page's own: the whole day's 10 (fit bar C5) */
        await page.click(W + ' .hw-job[data-id="meal_b0"] [data-hs-act="work-go"]');
        await page.waitForTimeout(900);
        const go = sent(s, 'hr_trade_job_start');
        if (go.length !== 1 || go[0].body.p_recipe !== 'meal_b0' || go[0].body.p_count !== 10 || go[0].body.p_fee !== 0 || go[0].body.p_slot !== 0 || !go[0].body.p_idem)
          fails.push('AW-22 Start sent ' + JSON.stringify(go.map((c) => c.body)));
        /* THE ANSWER STANDS UNDER THE LIST, NEVER ON ITS ROWS (QA pass 10), and goes with the state it answered: the job over, "Job started" is gone */
        const answer = () => page.evaluate((w) => { const m = document.querySelector(w + ' .hw-trade .hh-intent-msg'), l = m.parentElement.firstElementChild, b = m.getBoundingClientRect(), q = l.getBoundingClientRect();
          return { said: m.textContent, h: Math.round(b.height), over: b.height > 0 && b.top < q.bottom - 0.5, on: b.height > 0 && b.bottom <= document.querySelector(w).getBoundingClientRect().bottom, rows: q.height }; }, W);
        const said = await answer();
        if (said.said !== 'Job started' || !said.on || said.over || said.rows < 120) fails.push('AW-22 the press\'s answer lies on the rows, or is not on screen: ' + JSON.stringify(said));
        const took = s.env.trade_jobs.job;
        s.env.trade_jobs.job = null;
        await pushEnvelope(page, s);
        await page.waitForTimeout(400);
        const after = await answer();
        if (after.said) fails.push('AW-22 the job is over and the window still says ' + JSON.stringify(after.said));
        s.env.trade_jobs.job = took;
        await pushEnvelope(page, s);
        await page.waitForTimeout(400);
        const running = await jobLine();
        if (!running || !running.on || !/^Cook Shrimp: \d+h(\u00a0\d+m| \d+m)? Remaining$/.test(running.text) || !running.collect || running.stop) fails.push('AW-22 the running job reads ' + JSON.stringify(running));
        /* playtest loop 9: "A hero does one job at a time" was printed over the job's own name */
        const over = await page.evaluate((w) => { const one = document.querySelector(w + ' .hw-jobs-detail .hw-job-one').getBoundingClientRect();
          return [...document.querySelectorAll(w + ' .hw-jobs-detail :is(.hw-job-name, .hw-job-about, .hw-job-inputs, .hw-work-go)')].filter((e) => { const q = e.getBoundingClientRect(); return q.height && one.height && q.top < one.bottom - 2 && one.top < q.bottom - 2 && q.left < one.right && one.left < q.right; }).map((e) => e.className).concat(one.height ? [] : ['unsaid']); }, W);
        if (over.length) fails.push('AW-22 the busy line lies over ' + JSON.stringify(over));
        if (!(await jobRow()) || !(await jobRow()).off) fails.push('AW-22 a second Start is on while a job runs');
        /* IT OPENS ON THE JOB JUST RUN, not the first that can start, so Collect then Start is enough (audit 2026-12-18) */
        const tj = s.env.trade_jobs, was = [tj.recipes.slice(), tj.job];
        tj.recipes.push(Object.assign({}, tj.recipes.find((r) => r.id === 'meal_b0'), { id: 'meal_b1', name: 'Cook Trout' }));
        tj.job = Object.assign({}, tj.job, { recipe: 'meal_b1', name: 'Cook Trout' });
        if (await reloadAndPlay(page) && await openWin(page, 'g', 'skills-trade')) {
          await wait(page, (w) => document.querySelectorAll(w + ' .hw-job').length > 0, W);
          const on = await page.evaluate((w) => document.querySelector(w + ' .hw-job').getAttribute('data-id'), W);
          if (on !== 'meal_b1') fails.push('AW-22 after Cook Trout the Work window opens on ' + on);
        } else fails.push('AW-22 the reload did not come back');
        [tj.recipes, tj.job] = was;
        if (!(await reloadAndPlay(page))) fails.push('AW-22 the reload did not come back');
        else {
          await openWin(page, 'g', 'skills-trade');
          await page.waitForTimeout(300);
          const back = await jobLine();
          if (!back || !back.on || !/^Cook Shrimp: .* Remaining/.test(back.text)) fails.push('AW-22 after a reload the job reads ' + JSON.stringify(back));
          /* A RUNNING JOB'S FINISHED TRIES (1365-job-landing.sql): the page asks by itself, once, and the line counts the goods; the job runs on */
          const held = s.env.trade_jobs.job;
          s.env.trade_jobs.job = Object.assign({}, held, { started_at: s.clock(-9 * 60000), ends_at: s.clock(3 * 3600000), attempt_ms: 240000, landed: { tries: 0, made: 0 } });
          const call0 = s.onCall;
          s.onCall = (name, b) => { if (name === 'hr_trade_job_land') s.env.trade_jobs.job = Object.assign({}, s.env.trade_jobs.job, { landed: { tries: 2, made: 292 } }); call0(name, b); };
          await pushEnvelope(page, s);
          const told = await wait(page, (w) => /292 Cooked Shrimp in Storage\.$/.test((document.querySelector(w + ' .hw-jobs-now .hw-burying-q') || {}).textContent || ''), W, 9000);
          await page.waitForTimeout(1500);
          const lands = sent(s, 'hr_trade_job_land');
          if (!told || lands.length !== 1 || lands[0].body.p_slot !== 0) fails.push('AW-22 two tries done under a running job: the line reads ' + JSON.stringify(await jobLine()) + ', the page asked ' + JSON.stringify(lands.map((c) => c.body)));
          s.onCall = call0;
          s.env.trade_jobs.job = held;
          await pushEnvelope(page, s);
          await page.waitForTimeout(400);
          /* Stop: ONE hr_trade_job_end, early; the server lands what is done and the line says the last job */
          await page.click(W + ' [data-hs-act="tjob-stop"]');
          await page.waitForTimeout(900);
          const end = sent(s, 'hr_trade_job_end');
          if (end.length !== 1 || end[0].body.p_early !== true || end[0].body.p_slot !== 0) fails.push('AW-22 Stop sent ' + JSON.stringify(end.map((c) => c.body)));
          const last = await say(W + ' .hw-jobs-last');
          if (!/^Last job: 2 Cooked Shrimp in Storage \(\+1,440 Cooking XP\)$/.test(last || '')) fails.push('AW-22 after the Stop the last job reads ' + JSON.stringify(last));
          /* AW-22b the work left and a long last job each stand whole at this width, never cut (live v0.3.31: "Res…", "Raw S…") */
          const cut = await page.evaluate((w) => { const d = document.querySelector(w + ' .hw-work-day'), l = document.querySelector(w + ' .hw-jobs-last'), was = l.textContent, r = d.querySelector('.hw-work-resets'), rw = r.textContent;
            r.textContent = rw.replace(/\d{1,2}:\d\d [AP]M/, '12:00 AM'); d.style.letterSpacing = l.style.letterSpacing = '.25px';   // the widest reset a time zone gives, in letters a hair wider: Linux sets them so (run 50599159568 cut the last line)
            l.textContent = 'Last job: 146 Cooked Shrimp in Storage (+251 Cooking XP). Used 146 Raw Shrimp';
            const out = { day: d.scrollWidth - d.clientWidth, last: Math.max(l.scrollWidth - l.clientWidth, l.scrollHeight - l.clientHeight), h: d.scrollHeight - d.clientHeight, spill: Math.round(Math.max(d.getBoundingClientRect().bottom, l.getBoundingClientRect().bottom) - d.parentElement.getBoundingClientRect().bottom), w: innerWidth }; l.textContent = was; r.textContent = rw; d.style.letterSpacing = l.style.letterSpacing = ''; return out; }, W);
          if (cut.day > 1 || cut.last > 2 || cut.h > 2 || cut.spill > 2) fails.push('AW-22 the Work window cuts its two top lines: ' + JSON.stringify(cut));
          /* the result line is the Stop's answer (QA pass 11: "Stopped" stood 30 s beside it) */
          const stop = await say(W + ' .hw-trade > .hh-intent-msg');
          if (stop) fails.push('AW-22 the last job is up and the window still says ' + JSON.stringify(stop));
          /* A JOB PAST ITS END: Collect is on (the server's end, on the server's clock), it is ONE hr_trade_job_end that is no stop; and the page reads
             the hero again by itself, so the job the server's sweep collected is gone with its line (QA P1-3) */
          s.env.trade_jobs.job = { id: '55555555-5555-4555-8555-555555555555', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', band: 0, count: 10, fee: 0, started_at: s.clock(-60000), ends_at: s.clock(2500), attempt_ms: 1000, due: false };
          await pushEnvelope(page, s);
          const working = await jobLine();
          if (!working || !working.on || !working.collect || working.stop) fails.push('AW-22 before its end the job reads ' + JSON.stringify(working));
          /* ...Collect waits for the SERVER's done (audit 2026-12-07): the page's own re-read past the end brings `due` */
          /* the page's own collect is refused here, so the player's press is still owed */
          const takes = s.onCall; s.onCall = () => {}; s.answer = Object.assign({}, s.answer, { hr_trade_job_end: () => ({ ok: false, error: 'busy' }) });
          s.env.trade_jobs.job = Object.assign({}, s.env.trade_jobs.job, { due: true });
          const ended = await wait(page, (w) => !document.querySelector(w + ' [data-hs-act="tjob-collect"]').disabled, W, 9000);
          const doneLine = await jobLine();
          if (!ended || !doneLine || doneLine.text !== 'Cook Shrimp: done' || !doneLine.stop) fails.push('AW-22 past its end the job reads ' + JSON.stringify(doneLine));
          s.onCall = takes; delete s.answer.hr_trade_job_end;
          if (ended) await page.click(W + ' [data-hs-act="tjob-collect"]');
          await page.waitForTimeout(900);
          const coll = sent(s, 'hr_trade_job_end');
          if (coll.length !== 3 || coll[1].body.p_early !== false || coll[2].body.p_early !== false) fails.push('AW-22 Collect sent ' + JSON.stringify(coll.slice(1).map((c) => c.body)));
          s.env.trade_jobs.job = { id: '66666666-6666-4666-8666-666666666666', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', band: 0, count: 10, fee: 0, started_at: s.clock(-60000), ends_at: s.clock(1500), attempt_ms: 1000, due: false };
          await pushEnvelope(page, s);
          s.env.trade_jobs.job = null;   // the sweep: no frame tells the page
          if (!(await wait(page, (w) => !document.querySelector(w + ' .hw-jobs-now').classList.contains('is-on'), W, 12000))) fails.push('AW-22 a job the sweep collected still reads ' + JSON.stringify(await jobLine()));
          /* A COUNT TYPED, THEN ONE START (QA pass 16 B: the first Start only committed the number): the field's change lands as the press goes
             down and asks that count's quote; the Start stays on, waits for the quote and sends it, ONE hr_trade_job_start at the picked count */
          s.countMs = 700;
          const starts0 = sent(s, 'hr_trade_job_start').length;
          /* the count put in (Tab), its quote still out when Start is pressed: Start stays on and its press waits for that quote */
          await page.fill(W + ' .hw-job[data-id="meal_b0"] .hw-job-count', '4');
          await page.keyboard.press('Tab');
          /* (force: a press lands as the player's does, at once, never waiting for the button to come on) */
          await page.click(W + ' .hw-job[data-id="meal_b0"] [data-hs-act="work-go"]', { force: true });
          await page.waitForTimeout(2200);
          const typed = sent(s, 'hr_trade_job_start').slice(starts0);
          if (typed.length !== 1 || typed[0].body.p_count !== 4 || !sent(s, 'hr_trade_job_count_quote').some((c) => c.body.p_count === 4)) fails.push('AW-22 a count put in, then one Start while its quote was out, sent ' + JSON.stringify(typed.map((c) => c.body)));
          /* ...and the row redrawn under the press (played on the local world: the quote's Loading… moved Start, and the click landed on the row):
             the press went down on Start and comes up beside it, and still ONE hr_trade_job_start at the typed count */
          const starts1 = sent(s, 'hr_trade_job_start').length;
          s.env.trade_jobs.job = null;
          await pushEnvelope(page, s);
          await wait(page, (w) => !document.querySelector(w + ' .hw-job[data-id="meal_b0"] [data-hs-act="work-go"]').disabled, W, 8000);
          await page.fill(W + ' .hw-job[data-id="meal_b0"] .hw-job-count', '3');
          const go = await page.$(W + ' .hw-job[data-id="meal_b0"] [data-hs-act="work-go"]'), gb = await go.boundingBox();
          const nb = await (await page.$(W + ' .hw-job[data-id="meal_b0"] .hw-job-name')).boundingBox();
          await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
          await page.mouse.down();
          await page.mouse.move(nb.x + 2, nb.y + nb.height / 2);
          await page.mouse.up();
          await page.waitForTimeout(2200);
          const moved = sent(s, 'hr_trade_job_start').slice(starts1);
          if (moved.length !== 1 || moved[0].body.p_count !== 3) fails.push('AW-22 a count typed, Start pressed and the row moved under it, sent ' + JSON.stringify(moved.map((c) => c.body)));
          s.countMs = 0;
          /* AN AMOUNT PICKED SAYS ONE TIME, on the list's row and on its card (review 2026-12-29: "8m, free" beside "Takes 4m") */
          s.env.trade_jobs.job = null;
          await pushEnvelope(page, s);
          await wait(page, (w) => !document.querySelector(w + ' .hw-job[data-id="meal_b0"] [data-hs-act="work-go"]').disabled, W, 8000);
          const times = () => page.evaluate((w) => [' .hw-jobs-line[data-id="meal_b0"] .hw-jpick-why', ' .hw-job[data-id="meal_b0"] .hw-job-quote'].map((q) => ((document.querySelector(w + q).textContent.replace(/\u00a0/g, ' ').match(/\d+ ?[hms]\b( ?\d+ ?[ms]\b)?/) || [''])[0])), W);
          const whole = await times();
          await page.fill(W + ' .hw-job[data-id="meal_b0"] .hw-job-count', '2');
          await page.keyboard.press('Tab');
          await page.waitForTimeout(900);
          const two = await times();
          if (!whole[0] || whole[0] !== whole[1] || !two[0] || two[0] !== two[1] || two[0] === whole[0]) fails.push('AW-22 the row and the card of a job say two times: ' + JSON.stringify([whole, two]));
          /* THE HEARTH'S LINE IS GONE (the fuel runs left with the old Inner Flame skill, lane/cloud-retire-flame-skill 2026-12-05): the Work
             window carries no hearth line or Stop, and a pointer the server no longer runs draws none */
          s.env.state = Object.assign({}, s.env.state, { active_kind: 'artisan', active_id: 'fuel_bones', active_since: s.env.now, accrued_to: s.env.now });
          await pushEnvelope(page, s);
          const hearth = await page.evaluate((w) => !!document.querySelector(w + ' .hw-work-now, ' + w + ' [data-hs-act="work-stop"]'), W);
          if (hearth) fails.push('AW-22 the Work window still draws the hearth line or its Stop');
        }
      }
      if (errors.length) fails.push('AW-22 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
      if (shots) { // the phone sheet
        const ph = await open({ viewport: { width: 922, height: 423 }, mutateEnv: town });
        if (ph.up && await openWin(ph.page, 'g', 'skills-trade')) {
          await ph.page.waitForTimeout(300);
          await shot(ph.page, 'work-922x423-jobs');
        }
        await ph.ctx.close();
      }
    }

    if (runs('AW-J9')) for (const width of [1366, 1040]) { // AW-J9 (1040: the narrow board, squeezed as 1366's was until the window took the room at its sides, 2026-12-26) the iron Work board in a hunt keeps the picked job's Start whole, off, with its reason (the approved board, 2026-12-22)
      const W = '[data-hs-win="skills-trade"]';
      const hunting = (e) => {
        e.state = Object.assign({}, e.state, { bank_cap: 40 });
        e.work_day = { cap_ms: 36000000, today_ms: 0, left_ms: 36000000, premium: false };
        e.trade_jobs = tradeJobsFixture(e.now, { cooking: 3, smithing: 5 });
      };
      const { ctx, page, errors, up } = await open({ computer: true, viewport: { width, height: 768 }, mutateEnv: hunting, before: (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')) });
      if (!up || !(await openWin(page, 'g', 'skills-trade'))) fails.push('AW-J9 the hunt\'s Work window did not open under the switch');
      else {
        await wait(page, (w) => { const b = document.querySelector(w + ' .wk-start'); return !!b && b.getClientRects().length > 0 && !!b.getAttribute('data-off-why'); }, W, 6000).catch(() => {});
        const r = await page.evaluate((w) => {
          const win = document.querySelector(w), board = win && win.querySelector('.wk-board'), go = board && board.querySelector('.wk-start');
          if (document.documentElement.getAttribute('data-ui') !== 'iron' || !go || !go.getClientRects().length) return null;
          const g = go.getBoundingClientRect(), top = document.elementFromPoint(g.left + g.width / 2, g.top + g.height / 2);
          /* the reason in view beside Start, and the Amount row inside the board's view, not under its fold (town review T88) */
          const said = board.querySelector('.wk-why'), num = board.querySelector('.wk-num'), bv = board.getBoundingClientRect(), nb = num ? num.getBoundingClientRect() : null;
          return { off: go.disabled, why: go.getAttribute('data-off-why') || '', seen: !!top && go.contains(top), foot: Math.round(g.bottom), winFoot: Math.round(win.getBoundingClientRect().bottom),
            said: said && !said.hidden && said.getClientRects().length ? said.textContent : '', amount: !!nb && nb.height > 0 && nb.top >= bv.top - 1 && nb.bottom <= g.top + 1 };
        }, W);
        if (process.env.AWJ9_SAY) console.log('AW-J9', width, JSON.stringify(r));
        if (!r) fails.push('AW-J9 the Work board drew no Start under the switch');
        else {
          if (!r.off || !r.why) fails.push('AW-J9 in a hunt the board does not say why no job can start: ' + JSON.stringify([width, r]));
          if (r.why && r.said !== r.why) fails.push('AW-J9 the reason Start is off is not in view beside it: ' + JSON.stringify([width, r]));
          if (!r.amount) fails.push('AW-J9 the squeezed board hides the Amount row under its fold: ' + JSON.stringify([width, r]));
          if (!r.seen || r.foot > r.winFoot) fails.push('AW-J9 the picked job\'s Start is cut or covered: ' + JSON.stringify([width, r]));
        }
        await shot(page, 'work-iron-' + width + '-hunt');
      }
      if (errors.length) fails.push('AW-J9 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    for (const [size, viewport] of [['1440x900', { width: 1440, height: 900 }], ['844x390', { width: 844, height: 390 }]]) {
      if (!runs('AW-WB')) continue;   // AW-WB A WORN TOOL AND THE WORKSTATION, IN TODAY'S WINDOW (1502-work-benches.sql), which phones keep under the new interface
      const W = '[data-hs-win="skills-trade"]', HOUR = 3600000, NEXT = { tier: 2, opens: 21, price: 150000, pace_pm: 1050, open: true, goods: { iron_bar: 45, oak_plank: 45, silk_thread: 120 }, recipes: 5, usable: 5, band: null };
      const town = (e) => {
        for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
        e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 200000, gold_v: 60 });
        e.work_day = { cap_ms: 36000000, today_ms: 7200000, left_ms: 28800000, premium: false };
        e.trade_jobs = tradeJobsFixture(e.now, { cooking: 24, smithing: 5 });
        const cook = e.trade_jobs.recipes[0], gold = 5316;
        cook.quote.work = { tools: 1, made: 0, tool_gold: gold, gold };
        /* the tier's goods, in Storage but for the Silk Thread: some in each, 20 short */
        e.skill_inputs = { from: ['bag', 'storage'] };
        e.bank = Object.assign({}, e.bank, { iron_bar: 45, oak_plank: 300, silk_thread: 60 });
        e.inventory = Object.assign({}, e.inventory, { silk_thread: 40 });
        /* the only job past Level 20 stands behind a tier, and the forge's behind a Level */
        e.trade_jobs.recipes.push(Object.assign({}, cook, { id: 'meal_b2', name: 'Cook Trout', r_level: 21, quote: { ok: false, error: 'bench_locked', need: 2 } }));
        const own = (tier) => ({ tier, pace: 1000, worn_ms: 0, life_ms: 12 * HOUR, tools: 0, tool_gold: 0 });
        e.trade_jobs.work = { tool: { life_ms: 12 * HOUR, price: gold }, trades: { cooking: own(1), smithing: own(1) },
          benches: [{ trade: 'cooking', tier: 1, top: 5, pace_pm: 1000, level: 24, next: NEXT }, { trade: 'smithing', tier: 1, top: 5, pace_pm: 1000, level: 5, next: Object.assign({}, NEXT, { open: false }) }] };
      };
      const { ctx, page, s, up } = await open({ viewport, mutateEnv: town });
      s.onCall = (name, b) => {
        const tj = s.env.trade_jobs;
        if (name === 'hr_bench_buy_shown') { s.env.state.gold -= b.p_price; s.env.state.gold_v += 1; const x = tj.work.benches[0]; x.tier = b.p_tier; x.next = { tier: 3, opens: 41, price: 530000, pace_pm: 1100, open: true, goods: {}, recipes: 4, usable: 0, band: 4 }; tj.recipes[0].quote = Object.assign({}, tj.recipes[0].quote); tj.recipes[1].quote = tj.recipes[0].quote; }
      };
      const card = () => page.evaluate((w) => { const c = document.querySelector(w + ' .hw-jobs-detail .hw-job'), seen = (q) => { const el = c && c.querySelector(q); return el && el.getClientRects().length ? el.textContent : ''; };
        return { quote: seen('.hw-job-quote'), tool: seen('.hw-job-tool'), own: seen('.hw-bench-own'), next: seen('.hw-bench-next > span'), now: seen('.hw-bench-now'), buy: seen('[data-hs-act="tjob-bench"]'), ask: seen('.hw-confirm-q'),
          goods: Array.from(c ? c.querySelectorAll('.hw-bench-goods tr') : []).filter((e) => e.getClientRects().length).map((e) => Array.from(e.children).map((x) => x.textContent).join('|')).join(' / '),
          off: (() => { const el = c && c.querySelector('[data-hs-act="tjob-bench-yes"]'); return el && el.disabled ? el.getAttribute('data-off-why') || 'no reason' : ''; })() }; }, W);
      const phone = viewport.height < 540;   // a sheet shows a workstation only once its next tier can be bought
      const say = (what) => fails.push('AW-WB ' + size + ' ' + what);
      /* a job stays in reach beside a workstation for sale (a phone's list once had no height left): a press that never lands is said, then made */
      const pick = async (id) => { const row = W + ' .hw-jobs-line[data-id="' + id + '"] .hw-jpick';
        await page.click(row, { timeout: 4000 }).catch(() => { say(id + ' cannot be picked: something lies over it'); return page.$eval(row, (e) => e.click()); });
        await wait(page, ([w, i]) => !!document.querySelector(w + ' .hw-jobs-detail .hw-job[data-id="' + i + '"]'), [W, id], 4000); };
      if (!up || !(await openWin(page, 'g', 'skills-trade'))) say('the Work window did not open');
      else if (!(await wait(page, (w) => !!document.querySelector(w + ' .hw-jobs-line[data-id="meal_b0"]'), W, 8000))) say('the list never came');
      else {
        await pick('meal_b2');
        const shut = await card();
        if (shut.quote !== 'Requires Sturdy Kitchen' || shut.own !== (phone ? '' : 'Rustic Kitchen') || shut.next !== 'Sturdy Kitchen Missing Materials' || shut.buy !== 'Buy for 150,000 gp') say('a job behind its workstation reads ' + JSON.stringify(shut));
        /* the goods: Required, Owned over the bag and Storage, Missing; a good short holds Buy and says which, and the next envelope frees it */
        const HEAD = 'Materials|Required|Owned|Missing / Iron Bars|45|45|0 / Oak Planks|45|300|0 / Silk Thread|120|';
        await page.click(W + ' [data-hs-act="tjob-bench"]');
        const lack = await card();
        if (lack.goods !== HEAD + '100|20' || lack.off !== 'Needs 120 Silk Thread, have 100') say('a tier 20 Silk Thread short reads ' + JSON.stringify(lack));
        s.env.bank.silk_thread = 80;
        await pushEnvelope(page, s);
        await wait(page, (w) => !document.querySelector(w + ' [data-hs-act="tjob-bench-yes"]').disabled, W, 8000);
        const full = await card();
        if (full.goods !== HEAD + '120|0' || full.off || full.next !== 'Sturdy Kitchen +5% speed' || full.now) say('with every good held the tier reads ' + JSON.stringify(full));
        await page.click(W + ' [data-hs-act="tjob-bench-no"]');
        await page.waitForTimeout(300);
        if (sent(s, 'hr_bench_buy_shown').length) { say('Cancel bought the tier'); await ctx.close(); continue; }
        /* Buy asks; Cancel sends nothing; the yes sends ONE purchase at the price read, and the tier and its job are the server's next read */
        await page.click(W + ' [data-hs-act="tjob-bench"]');
        const ask = (await card()).ask;
        const inside = await page.evaluate((w) => { const b = document.querySelector(w).getBoundingClientRect(); return ['yes', 'no'].every((k) => { const el = document.querySelector(w + ' [data-hs-act="tjob-bench-' + k + '"]'); el.scrollIntoView({ block: 'nearest' }); const q = el.getBoundingClientRect(); return q.width > 0 && q.left >= b.left && q.right <= b.right && document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2) === el; }); }, W);
        if (ask !== 'Buy the Sturdy Kitchen for 150,000 gp and these materials?' || !inside || sent(s, 'hr_bench_buy_shown').length) say('Buy asked ' + JSON.stringify(ask) + ', its two buttons ' + (inside ? 'in reach' : 'out of reach') + ', and sent ' + sent(s, 'hr_bench_buy_shown').length);
        await page.click(W + ' [data-hs-act="tjob-bench-no"]');
        await page.waitForTimeout(300);
        if ((await card()).ask || sent(s, 'hr_bench_buy_shown').length) say('Cancel left the question or bought it');
        await page.click(W + ' [data-hs-act="tjob-bench"]');
        await page.click(W + ' [data-hs-act="tjob-bench-yes"]');
        await wait(page, (w) => document.querySelector(w + ' .hw-bench-own').textContent === 'Sturdy Kitchen', W, 8000);
        const buy = sent(s, 'hr_bench_buy_shown').map((c) => c.body), after = await card();
        if (buy.length !== 1 || buy[0].p_trade !== 'cooking' || buy[0].p_tier !== 2 || buy[0].p_price !== 150000 || !buy[0].p_goods || !Object.keys(buy[0].p_goods).length || !buy[0].p_idem) say('the yes sent ' + JSON.stringify(buy));
        if (after.own !== (phone ? '' : 'Sturdy Kitchen') || after.ask || after.goods) say('a bought tier reads ' + JSON.stringify(after));
        /* a tier whose recipes wait for a hunting ground says so beside its price (1800-tools-wear-from.sql) */
        if (after.buy !== 'Buy for 530,000 gp' || after.now !== (phone ? '' : 'Recipes usable now: 0 of 4 · Hunt The Pyre Field first')) say('a tier with no recipe usable yet reads ' + JSON.stringify(after));
        await shot(page, 'work-bench-usable-' + size);
        /* a worn tool: its price is in the quote, and Start sends exactly that */
        await pick('meal_b0');
        const worn = await card();
        if (!/\b5,316\u00a0gp/.test(worn.quote) || worn.tool !== 'Kitchen Knife replaced at start for 5,316 gp') say('a worn tool reads ' + JSON.stringify(worn));
        await wait(page, (w) => !document.querySelector(w + ' .hw-jobs-detail [data-hs-act="work-go"]').disabled, W, 8000);
        await page.click(W + ' .hw-jobs-detail [data-hs-act="work-go"]');
        await page.waitForTimeout(900);
        const go = sent(s, 'hr_trade_job_start').map((c) => c.body);
        if (go.length !== 1 || go[0].p_recipe !== 'meal_b0' || go[0].p_fee !== 5316) say('Start over a worn tool sent ' + JSON.stringify(go));
        /* a new company's tool has no wear to count down (1800) */
        delete s.env.trade_jobs.open;
        for (const x of s.env.trade_jobs.recipes) if (x.quote.work) x.quote.work = { tools: 0, made: 0, tool_gold: 0, gold: 0 };
        s.env.trade_jobs.work.tool.wears_from = 15;
        await pushEnvelope(page, s);
        const fresh = await wait(page, (w) => { const e = document.querySelector(w + ' .hw-job-tool'); return !!e && e.textContent === 'Kitchen Knife, unbreakable until hero Level 15'; }, W, 8000);
        if (!fresh) say('a new company\'s tool reads ' + JSON.stringify((await card()).tool));
        s.env.trade_jobs.work.tool.wears_from = null;
        /* dark, the server sends no `work`: the fee as before, and neither line */
        delete s.env.trade_jobs.work; s.env.trade_jobs.job = null; s.env.trade_jobs.recipes[0].quote = Object.assign({}, s.env.trade_jobs.recipes[0].quote, { fee: 452, work: undefined }); s.env.state = Object.assign({}, s.env.state, { gold: 1000, gold_v: 90 });
        await reloadAndPlay(page); await openWin(page, 'g', 'skills-trade');
        await wait(page, (w) => !!document.querySelector(w + ' .hw-jobs-line[data-id="meal_b0"]'), W, 8000); await pick('meal_b0');
        const dark = await card();
        if (dark.tool || dark.own || dark.buy || !/\b452\u00a0gp/.test(dark.quote)) say('with the workstations off the card reads ' + JSON.stringify(dark));
      }
      await ctx.close();
    }

    for (const [size, viewport] of [['1440x900', { width: 1440, height: 900 }], ['844x390', { width: 844, height: 390 }]]) {
      if (!runs('AW-FIT')) continue;   // AW-FIT A TRADE'S TOOL FITTING IS PICKED ON THE JOB'S CARD (1693-tool-fittings.sql), a sheet's too
      const W = '[data-hs-win="skills-trade"]', HOUR = 3600000, phone = viewport.height < 540, say = (what) => fails.push('AW-FIT ' + size + ' ' + what);
      const FITS = [{ id: 'quick', item: 'buckled_grip', life_ms: 15 * HOUR, pace_pm: 1100, yield_pm: 0, xp_pm: 1000, left_ms: 0, stock: 0 }, { id: 'precise', item: 'copper_gauge', life_ms: 15 * HOUR, pace_pm: 1000, yield_pm: 100, xp_pm: 1000, left_ms: 0, stock: 2 },
        { id: 'keen', item: 'marking_brush', life_ms: 15 * HOUR, pace_pm: 1000, yield_pm: 0, xp_pm: 1200, left_ms: 4 * HOUR, stock: 1 }];
      const town = (e) => {
        for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
        e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 200000, gold_v: 60 });
        e.work_day = { cap_ms: 36000000, today_ms: 7200000, left_ms: 28800000, premium: false };
        e.trade_jobs = tradeJobsFixture(e.now, { cooking: 24, smithing: 5 });
        const own = { tier: 1, pace: 1000, worn_ms: 0, life_ms: 12 * HOUR, tools: 0, tool_gold: 0, fit: null };
        for (const r of e.trade_jobs.recipes) if (r.quote && r.quote.ok) r.quote.work = { tools: 0, made: 0, tool_gold: 0, gold: 0, fit: null };
        e.trade_jobs.work = { tool: { life_ms: 12 * HOUR, price: 5316 }, trades: { cooking: Object.assign({}, own), smithing: Object.assign({}, own) }, fits: JSON.parse(JSON.stringify(FITS)), benches: [] };
        e.trade_jobs.last = { id: 'j0', recipe: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', settled_at: e.now, result: { end: 'done', recipe: 'meal_b0', attempts: 10, sets: 9, plain: 657, fine: 0, master: 0, xp: 2279 } };
      };
      const { ctx, page, s, errors, up } = await open({ viewport, mutateEnv: town });
      /* the server's answer to a pick: the trade's fitting, on while time or stock is left, and each of its jobs' own */
      s.onCall = (name, b) => {
        if (name !== 'hr_work_fit_set') return;
        const tj = s.env.trade_jobs, f = tj.work.fits.find((x) => x.id === b.p_fit), had = !!f && (f.left_ms > 0 || f.stock > 0), fit = f ? { id: f.id, on: had, take: had && !f.left_ms ? 1 : 0, left_ms: f.left_ms, stock: f.stock } : null;
        tj.work.trades[b.p_trade].fit = fit;
        for (const r of tj.recipes) if (r.trade === b.p_trade && r.quote && r.quote.ok) r.quote.work.fit = fit && f.yield_pm && r.r_level === 1 ? Object.assign({}, fit, { on: false, take: 0, idle: true }) : fit;
      };
      s.answer = { hr_work_fit_set: () => Object.assign({ ok: true }, s.next(), { work: s.env.trade_jobs.work }) };
      const card = () => page.evaluate((w) => { const c = document.querySelector(w + ' .hw-jobs-detail .hw-job-fit'), el = c && c.querySelector('select'); if (!c || !el.getClientRects().length) return null; const note = c.querySelector('small');
        return { on: el.value, options: Array.from(el.options).map((o) => o.textContent + (o.disabled ? ' (off)' : '')), note: note.textContent, noted: note.getClientRects().length > 0, named: Array.from(c.querySelectorAll('.hw-fit-on')).filter((e) => e.getClientRects().length).map((e) => e.textContent).join(), wide: el.scrollWidth <= el.clientWidth + 1 }; }, W);
      const pick = async (id) => { await page.click(W + ' .hw-jobs-line[data-id="' + id + '"] .hw-jpick'); await wait(page, ([w, i]) => !!document.querySelector(w + ' .hw-jobs-detail .hw-job[data-id="' + i + '"]'), [W, id], 4000); };
      const choose = async (v, note) => { await page.selectOption(W + ' .hw-jobs-detail [data-hs-act="tjob-fit"]', v); return wait(page, ([w, x, n]) => { const c = document.querySelector(w + ' .hw-jobs-detail .hw-job-fit'), el = c.querySelector('select'); return !el.disabled && el.value === x && c.querySelector('small').textContent === n; }, [W, v, note], 6000); };
      if (!up || !(await openWin(page, 'g', 'skills-trade')) || !(await wait(page, (w) => !!document.querySelector(w + ' .hw-jobs-line[data-id="meal_b0"]'), W, 8000))) say('the list never came');
      else {
        await pick('meal_b0');
        const none = await card(), OPTIONS = ['None', 'Buckled Grip: +10% speed (off)', 'Copper Gauge: up to +10% success', 'Marking Brush: +20% trade XP'];
        if (!none || none.on !== '' || none.note !== '' || JSON.stringify(none.options) !== JSON.stringify(OPTIONS)) say('with none picked the card reads ' + JSON.stringify(none));
        if (shots) await shot(page, 'work-' + size + '-fit-none');
        /* a pick sends ONE verb with the trade and the fitting, and the line is the server's: the time left, what a start takes, or that it does nothing */
        let letQuotes = () => {};
        s.quotesGate = new Promise((ok) => { letQuotes = ok; });   // the answer's own work stands before the list is read again
        const keen = await choose('keen', '4h of work left, 1 in Storage');
        s.quotesGate = null; letQuotes();
        if (!keen) say('Marking Brush picked reads ' + JSON.stringify(await card()));
        /* a sheet's picker is the slot alone, so the line under it says which fitting it holds */
        const lit = await card(), named = lit.named;
        if (named !== (phone ? 'Marking Brush: +20% trade XP' : '') || lit.noted === phone) say('the line beside the slot names ' + JSON.stringify(lit));
        /* the last job's result and the line under it (played at 844x390, 2026-12-23: one lay on the other) */
        const lies = await page.evaluate((w) => { const a = document.querySelector(w + ' .hw-jobs-last'), b = document.querySelector(w + ' .hw-jobs-why'); return !a || !a.textContent.includes('657') ? 'no result' : b.getClientRects().length && a.getBoundingClientRect().bottom > b.getBoundingClientRect().top + 1 ? 'over the line under it' : ''; }, W);
        if (lies) say('the last job\'s result: ' + lies);
        /* it is picked before Start: over it on the desktop, in its own row on a sheet, and nothing pushes Start out of view */
        const at = await page.evaluate((w) => { const box = (q) => document.querySelector(w + ' .hw-jobs-detail ' + q).getBoundingClientRect(), f = box('.hw-fit-pick'), g = box('[data-hs-act="work-go"]'), d = document.querySelector(w + ' .hw-jobs-detail').getBoundingClientRect();
          return { over: f.bottom <= g.top, row: Math.abs((f.top + f.bottom) - (g.top + g.bottom)) <= 4 && f.right <= g.left, list: document.querySelector(w + ' .hw-jobs-listcol').getBoundingClientRect().height, shown: g.bottom <= Math.min(d.bottom, innerHeight) + 1 }; }, W);
        if (!(phone ? at.row && at.list >= 40 : at.over) || !at.shown) say('the fitting and Start stand ' + JSON.stringify(at));
        if (shots) await shot(page, 'work-' + size + '-fit-keen');
        if (!(await choose('precise', 'Not used on a job that never fails'))) say('Copper Gauge on a Level 1 job reads ' + JSON.stringify(await card()));
        /* the amount picked first stands through a pick: the answer moves the hero's record, which drops a pick of its own accord */
        s.answer.hr_trade_job_count_quote = (b) => { const r = s.env.trade_jobs.recipes.find((x) => x.id === b.p_recipe); return { ok: true, at: s.env.now, recipe: b.p_recipe, quote: Object.assign({}, r.quote, { count: b.p_count }) }; };
        const COUNT = W + ' .hw-jobs-detail .hw-job-count', typed = (n) => wait(page, ([q, c]) => { const e = document.querySelector(q); return e.value === c && !document.querySelector('.hw-jobs-detail [data-hs-act="work-go"]').disabled; }, [COUNT, n], 6000);
        /* typed slowly: the amount is asked for as the typing rests (work.js TYPING_MS) and leaving the box asks nothing more */
        await page.fill(COUNT, '1'); await wait(page, () => false, null, 600); await page.press(COUNT, 'Tab');
        if (!(await typed('1'))) say('the amount typed did not stand before the pick');
        for (const r of s.env.trade_jobs.recipes) if (r.id === 'meal_b0') r.r_level = 11;
        if (!(await choose('', '')) || !(await typed('1')) || sent(s, 'hr_trade_job_count_quote').length !== 2) say('the pick lost the amount: ' + (await page.inputValue(COUNT)) + ', ' + sent(s, 'hr_trade_job_count_quote').length + ' asked');
        /* a job that can fail: 97% at Cooking 24, and the gauge says that job's own */
        const RATE = 'Copper Gauge: success rate up from 97% to 100%', took = await choose('precise', 'Copper Gauge taken from Storage at start'), rated = await card();
        if (!took || !rated.noted || rated.options[2] !== RATE || rated.named !== (phone ? RATE : '')) say('Copper Gauge on a job that can fail reads ' + JSON.stringify(rated));
        const calls = sent(s, 'hr_work_fit_set').map((c) => [c.body.p_slot, c.body.p_trade, c.body.p_fit]);
        if (JSON.stringify(calls) !== JSON.stringify([[0, 'cooking', 'keen'], [0, 'cooking', 'precise'], [0, 'cooking', null], [0, 'cooking', 'precise']])) say('the picks sent ' + JSON.stringify(calls));
        /* the last one used up by another hero: said, still the one picked, and Start stands */
        s.env.trade_jobs.work.fits[1].stock = 0;
        s.onCall('hr_work_fit_set', { p_trade: 'cooking', p_fit: 'precise' });
        await reloadAndPlay(page); await openWin(page, 'g', 'skills-trade');
        await wait(page, (w) => !!document.querySelector(w + ' .hw-jobs-line[data-id="meal_b0"]'), W, 8000); await pick('meal_b0');
        const out = await card(), go = await page.evaluate((w) => document.querySelector(w + ' .hw-jobs-detail [data-hs-act="work-go"]').disabled, W);
        if (!out || out.on !== 'precise' || out.note !== 'No Copper Gauges in Storage' || out.options[2] !== RATE || go) say('with none left the card reads ' + JSON.stringify(out) + (go ? ', and Start is off' : ''));
        /* none owned at all: a sheet leaves the row out, the desktop says so; and before 1693, or with the workstations off, there is no row */
        s.env.trade_jobs.work.fits[2].stock = 0; s.env.trade_jobs.work.fits[2].left_ms = 0; s.onCall('hr_work_fit_set', { p_trade: 'cooking', p_fit: null });
        await reloadAndPlay(page); await openWin(page, 'g', 'skills-trade');
        await wait(page, (w) => !!document.querySelector(w + ' .hw-jobs-line[data-id="meal_b0"]'), W, 8000); await pick('meal_b0');
        const bare = await card();
        if (phone ? bare !== null : !bare || bare.note !== 'No fittings in Storage') say('with none owned the card reads ' + JSON.stringify(bare));
        delete s.env.trade_jobs.work.fits;
        await reloadAndPlay(page); await openWin(page, 'g', 'skills-trade');
        await wait(page, (w) => !!document.querySelector(w + ' .hw-jobs-line[data-id="meal_b0"]'), W, 8000); await pick('meal_b0');
        if (await card()) say('a server with no fittings still draws the row: ' + JSON.stringify(await card()));
        if (errors.length) say('console errors: ' + errors.slice(0, 3).join(' | '));
      }
      await ctx.close();
    }

    if (runs('AW-17', 'AW-17b', 'AW-73')) { // AW-17 the skills are two windows and neither scrolls, on the phone too; the first-minute pointer
      /* A character that has killed nothing: Level XP 0 (the core rebuild: Level comes from kills only). */
      const fresh = (e) => { for (const k of Object.keys(e.skills)) if (['melee', 'defense', 'inner_flame', 'magic', 'ranged'].includes(k)) e.skills[k] = { xp: 0, level: 1 }; for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: 0 }); e.trade_jobs = tradeJobsFixture(e.now);
        /* a Jobs list as long as the server's, so it scrolls and the sheet is trimmed to a whole row before the tab is pressed */
        const [job] = e.trade_jobs.recipes;
        e.trade_jobs.recipes = Array.from({ length: 40 }, (_, k) => Object.assign({}, job, { id: 'meal_x' + k, quote: { ok: false, error: 'rung_locked', level: 1, need: 11 } })); };
      /* (the shipped faces: the stand-in ones are no player's, and nine trades stood 21 px over the sheet on the real ones while this rule was green) */
      const { ctx, page, up } = await open({ viewport: { width: 922, height: 423 }, mutateEnv: fresh, shippedFonts: true });
      if (up) {
        /* the first card is the first hunt, one press away, with nothing to read before it (Tyler 2026-12-26: the four fight the rats after one screen) */
        const ptr = await page.evaluate(() => { const p = document.querySelector('.hs-pointer'); return p ? p.textContent.replace(/\s+/g, ' ') : null; });
        if (!ptr || !/^The First Hunt .*Tamsin's mill.*Start Hunt$/.test(ptr)) fails.push('AW-17 a fresh character sees no way into its first hunt: ' + JSON.stringify(ptr));
        if (shots) await shot(page, 'alpha-922x423-first-minute');
        /* AW-17b ONE PRESS (Tyler 2026-12-25: a player with no idea what this game is): the card itself starts the first hunt, so nothing else is
           ringed (until then a gold ring stood on the Hunts icon, then on the Mill Cellar's line). A player who opens Hunts anyway has the card at
           the top of the sheet, with no Start over the list's own. */
        const ringed = () => page.evaluate(() => Array.from(document.querySelectorAll('[data-coach-ring]')).map((e) => (e.getAttribute('data-hs-open') || e.getAttribute('data-hunt') || e.className) + (e.getClientRects().length ? '' : ':hidden')));
        const r0 = await ringed();
        if (r0.length) fails.push('AW-17b a fresh character\'s ring is on ' + JSON.stringify(r0) + ' beside a card with its own Start Hunt');
        /* AW-73 ON A PHONE THE CARD'S CROSS IS DRAWN IN ITS BUTTON (door panel 2026-11-04): static, it lay over the words in the middle of every closable card. */
        const cross = await page.evaluate(() => {
          const p = document.createElement('p'); p.className = 'hs-pointer has-close';
          p.innerHTML = '<b>A card</b> <span class="hs-coach-text">words</span><button class="hs-coach-min"></button><button class="hs-coach-close"></button>';
          document.querySelector('.hs-launchers').append(p);
          const x = p.querySelector('.hs-coach-close'), out = { pos: getComputedStyle(x).position, width: x.getBoundingClientRect().width };
          p.remove();
          return out;
        });
        if (cross.pos === 'static' || cross.width !== 40) fails.push('AW-73 the phone card\'s cross: ' + JSON.stringify(cross));
        if (await openWin(page, 'h', 'hunts')) {
          await page.waitForTimeout(400);
          const r1 = await ringed();
          const inWin = await page.evaluate(() => { const p = document.querySelector('[data-hs-win="hunts"] > .hs-win-coach .hs-pointer'); return p ? p.textContent.replace(/\s+/g, ' ') : null; });
          if (r1.length) fails.push('AW-17b with Hunts open on the phone the ring is on ' + JSON.stringify(r1));
          if (!inWin || !/The First Hunt/.test(inWin) || !/Got It/.test(inWin) || /Start Hunt/.test(inWin)) fails.push('AW-17b the card is not inside the Hunts sheet, in its words for there: ' + JSON.stringify(inWin));
          if (shots) await shot(page, 'alpha-922x423-first-minute-hunts');
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        } else fails.push('AW-17b H did not open Hunts');
        for (const [key, id] of [['g', 'skills-trade']]) {
          if (!(await openWin(page, key, id))) { fails.push('AW-17 ' + id + ' did not open'); continue; }
          await page.waitForTimeout(300);
          await wait(page, () => document.querySelectorAll('[data-hs-win="skills-trade"] .hw-jobs-rows .hw-jobs-line').length === 40);
          await page.waitForTimeout(400);
          /* the Jobs board (work-jobs.js): the long list scrolls in its own region, so the Skills tab after it must still fit the sheet unscrolled */
          const trimmed = await page.evaluate(() => { const l = document.querySelector('[data-hs-win="skills-trade"] .hw-jobs-rows'); return !!l && l.scrollHeight > l.clientHeight + 1; });
          if (!trimmed) fails.push('AW-17 the long Jobs list does not scroll: the case proves nothing');
          await page.click('[data-hs-win="skills-trade"] .hw-tab[data-tab="skills"]');
          await page.evaluate(() => document.fonts.ready.then(() => true));
          await page.waitForTimeout(500);
          const face = await page.evaluate(() => { const f = Array.from(document.fonts).filter((x) => x.family.replace(/["']/g, '') === 'Alegreya Sans' && x.status === 'loaded'); return f.length; });
          if (!face) fails.push('AW-17 the shipped face is not the one drawn: the rule measures nothing a player sees');
          const tiny = await page.evaluate((w) => Array.from(document.querySelectorAll('[data-hs-win="' + w + '"] .hw-trades *')).filter((e) => e.getClientRects().length && e.childNodes.length && Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).length, id);
          if (tiny) fails.push('AW-17 ' + tiny + ' words on the Skills tab are under 12 px');
          const m = await page.evaluate((w) => { const b = document.querySelector('[data-hs-win="' + w + '"] .hw-trade-list'); return { sh: b.scrollHeight, ch: b.clientHeight, n: b.querySelectorAll('.hw-trades .hw-skill').length }; }, id);
          if (m.sh > m.ch + 1 || m.n < 4) fails.push('AW-17 ' + id + ' at 922x423 scrolls (' + m.sh + ' > ' + m.ch + ') or lists ' + m.n + ' skills');
        }
        /* ...A TAB GIVES BACK A REGION IT SITS IN (window-fit.js watch): the reworked Work board keeps its Jobs list and Skills in separate regions,
           so its own tab never shares one; a region that holds its tabs and its rows is built here on the page's own window-fit, pressed in
           (held, trimmed to a whole row), its tab pressed, the next pane's few rows drawn: the trim the player kept for the last pane is let go */
        const gave = await page.evaluate(async () => {
          /* the page's own module (its ?v=, so it is the instance the page runs; the resource list may be full before it is listed) */
          const any = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /\/src\/.*\.js\?v=/.test(n));
          if (!any) return 'CONTROL: the page loaded no versioned module';
          const src = new URL('src/shell/window-fit.js' + new URL(any).search, location.href).href;
          const { trimEnds } = await import(src);
          const frame = document.createElement('div'), region = document.createElement('div'), tab = document.createElement('button');
          frame.style.cssText = 'position:fixed;left:0;top:0;width:300px;height:200px;display:flex;flex-direction:column;';
          region.style.cssText = 'flex:1;min-height:0;overflow-y:auto;';
          tab.setAttribute('role', 'tab'); tab.textContent = 'Skills'; tab.style.cssText = 'display:block;height:24px;';
          const rows = (n) => { region.replaceChildren(tab); for (let k = 0; k < n; k++) { const r = document.createElement('div'); r.style.cssText = 'height:37px;'; r.textContent = 'row ' + k; region.append(r); } };
          rows(12); frame.append(region); document.body.append(frame);
          const tick = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 30)));
          trimEnds(frame); await tick();
          if (!region.style.maxHeight) { frame.remove(); return 'CONTROL: the built region was not trimmed to a whole row, the case proves nothing'; }
          region.lastElementChild.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          tab.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          rows(2); trimEnds(frame); await tick();
          const left = region.style.maxHeight; frame.remove();
          return left ? 'the next pane kept the last pane\'s trim (' + left + ')' : ''; });
        if (gave) fails.push('AW-17 ' + gave);
      } else fails.push('AW-17 the phone did not mount');
      await ctx.close();
    }
  });
}

const MUTANTS = [
  ['AW-22 the row keeps the whole order\'s time under a picked amount', 'src/shell/windows/work-jobs.js', 'pickWords(cs, s.quote ? s : r, v)', 'pickWords(cs, r, v)'],
  ['AW-60 the Shop forgets the House', 'src/shell/windows/shop.js', 'const needs = upgradeNeeds(homeOf(st.cs), chestsOf(st.cs));', 'const needs = undefined;'],
  ['AW-60 the tooltip says nothing of a stack no one buys', 'src/shell/windows/item-tip.js', 'const sale = saleWords(id);', "const sale = '';"],
  ['AW-60n the Sell note runs on again (audit A14)', 'src/data/text/shop.js', "  spare_keeps: 'Kept: Equipped Gear, Upgrades, Rares',", "  spare_keeps: 'Kept: Equipped Gear, Upgrades, Rares. It keeps what you wear, better gear and Rares.',"],
  ['AW-22T the band reads a long name again', 'src/data/shell-windows.js', "key: 'g', glyph: 'uiPickaxe', width: 760,", "title: 'Gathering and crafting', key: 'g', glyph: 'uiPickaxe', width: 700,"],
  ['AW-73 the phone card\'s cross lies on its words', 'src/styles/shell.css', '.hs-pointer:not(.is-min) > .hs-coach-close { position: relative; top: auto; right: auto;', '.hs-pointer:not(.is-min) > .hs-coach-close { position: static;'],
  ['jobs: a rune is one beside any count (AW-J2)', 'src/shell/widgets/bits.js', 'manyName(itemName(id), n)', 'itemName(id)'],
  ['AW-22 a long job name is cut', 'src/styles/windows.css', '.hw-work-top b { flex: 1 1 auto; min-width: 0; white-space: normal; }', '.hw-work-top b { flex: 1; min-width: 0; }'],
  ['AW-22 the answer lies on the rows', 'src/styles/windows.css', '.hs-win .hw-trade > .hh-intent-msg:not(:empty) { position: static; flex: none; }\n', '.hs-win .hw-trade > .hh-intent-msg:not(:empty) { margin-top: -30px; }\n'],
  ['AW-22 Stopped stands beside its job\'s result', 'src/shell/windows/work-jobs.js', '  if (last && last.id === sc.ended && ', '  if (false && '],
  ['AW-22 Job started outlives its job', 'src/shell/windows/work-jobs.js', ": [t('work.job_started')]).includes(sc.msg)", ": [null]).includes(sc.msg)"],
  /* AW-22 the Jobs list in the page */
  ['AW-22 Start sends a count of its own', 'src/shell/windows/work-jobs.js', 'startTradeJob(ctx.account, cs, r.id, r.quote.count, startGold(r.quote))', 'startTradeJob(ctx.account, cs, r.id, r.quote.count + 1, startGold(r.quote))'],
  ['AW-WB a worn tool is not in the price', 'src/session/job-quotes.js', '(q.work ? q.work.gold : q.fee)', '(q.fee)'],
  ['AW-WB Start sends the fee alone', 'src/shell/windows/work-jobs.js', 'startTradeJob(ctx.account, cs, r.id, r.quote.count, startGold(r.quote))', 'startTradeJob(ctx.account, cs, r.id, r.quote.count, r.quote.fee)'],
  ['AW-WB a workstation for sale leaves a phone no job list', 'src/styles/work.css', ':has(.hw-bench.is-open) .hw-jobs-rows { flex: none; }', ':has(.hw-bench.is-open) .hw-jobs-rows { height: 0; }'],
    ['AW-WB a tier hides what it opens today', 'src/session/job-quotes.js', 'usable: count(x.usable)', 'usable: null'],
  ['AW-WB a new company reads hours of wear', 'src/session/job-quotes.js', 'wearsFrom: count(w.tool.wears_from)', 'wearsFrom: null'],
  ['AW-WB Buy asks nothing', 'src/shell/windows/work-bench.js', "if (action !== 'tjob-bench-yes' || !next || was !== askWords(trade, next)) {", "if (action === 'tjob-bench-no' || !next) {"],
  ['AW-WB Cancel buys', 'src/shell/windows/work-bench.js', "if (action !== 'tjob-bench-yes' || ", "if (action === 'tjob-bench' || "],
  ['AW-WB the goods are not read', 'src/session/job-quotes.js', 'goods: inputsOf(x.goods)', 'goods: {}'],
  ['AW-WB a good short leaves the yes lit', 'src/shell/windows/work-bench.js', 'short || !!lack || ', 'short || '],
  ['AW-WB the goods are counted in the bag alone', 'src/shell/windows/work-bench.js', 'goodsRows(next, heldOf(cs))', 'goodsRows(next, cs.read(\'inventory\') || {})'],
  ['AW-WB the question leaves the goods out', 'src/shell/windows/work-bench.js', "? 'work.bench_ask_goods' :", "? 'work.bench_ask' :"],
  ['AW-FIT a sheet\'s fitting comes after its Start', 'src/styles/work.css', '.hs-win .hw-fit-pick { order: -1;', '.hs-win .hw-fit-pick { order: 1;'],
  ['AW-FIT a sheet names no fitting beside its slot', 'src/styles/work.css', '.hs-win .hw-fit-on { display: -webkit-box;', '.hs-win .hw-fit-on {'],
  ['AW-FIT a sheet spends a line on a clock that asks nothing', 'src/styles/work.css', '  .hs-win .hw-job-fit > small:not(.is-due) { display: none; }\n', ''],
  ['AW-FIT the last job\'s result lies on the line under it', 'src/styles/work.css', '> .hw-jobs-last { -webkit-line-clamp: 1; }', '> .hw-jobs-last { -webkit-line-clamp: 2; }'],
  ['AW-FIT the gauge says no job\'s own rate', 'src/shell/windows/work-bench.js', 'rate === null ? fitEffect(f)', 'true ? fitEffect(f)'],
  ['AW-FIT the rate forgets the trade\'s Level', 'src/shell/windows/work-bench.js', 'yieldPm(tr.level, r.rLevel)', 'yieldPm(1, r.rLevel)'],
  ['AW-FIT the pick is not sent', 'src/shell/windows/work.js', "if (ev.type === 'change' && action === 'tjob-fit') return actFit(ctx, el, sc, repaint);", ''],
  ['AW-FIT one not owned can be picked', 'src/shell/windows/work-bench.js', "f.leftMs < 1 && f.stock < 1 ? ' disabled'", "false ? ' disabled'"],
  ['AW-FIT leaving the box asks for the same amount again', 'src/session/job-quotes.js', '  if (!fresh && sameAgain(picks.get(recipe), c, cs, done)) return true;\n', ''],
  ['AW-FIT a pick puts the amount back to the most', 'src/shell/windows/work-bench.js', '    if (ans.ok) again(repaint);\n', ''],
  ['AW-FIT the answer is not taken', 'src/session/trade-intents.js', '    takeWork(cs, b.work);\n', ''],
  ['AW-FIT a job it does nothing for says nothing', 'src/shell/windows/work-bench.js', "if (own.idle) return t('work.fit_idle');", ''],
  ['AW-WB the yes sends a price of its own', 'src/shell/windows/work-bench.js', 'trade, next.tier, next.price, next.goods)', 'trade, next.tier, next.price - 1, next.goods)'],
  ['AW-22 the window forgets the job just run', 'src/shell/windows/work-jobs.js', 'const again = ranRow(order, job, last, open);', 'const again = undefined;'],
  ['jobs: a job that cannot start is picked again (AW-J2)', 'src/shell/windows/work-jobs.js', 'last && last.recipe) && open(r));', 'last && last.recipe));'],
  ['AW-22 a second Start while a job runs', 'src/shell/windows/work-jobs.js', '&& !v.job && !v.off && !v.why;', '&& !v.off && !v.why;'],
  ['AW-22 a Start the purse can\'t pay is on', 'src/shell/windows/work-jobs.js', 'const startable = (r, v) => !!(r.quote && r.quote.ok) && !poorOf(r.quote, v.purse) && ', 'const startable = (r, v) => !!(r.quote && r.quote.ok) && '],
  ['AW-22 a shut row\'s Start is on', 'src/shell/windows/work-jobs.js', 'const startable = (r, v) => !!(r.quote && r.quote.ok) && ', 'const startable = (r, v) => !!r.quote && '],
  /* QA pass 16 B: a count typed, then Start: the press was eaten by the quote's Loading…, or held and never sent */
  ['AW-22 a Start goes off while its count is quoted', 'src/shell/windows/work-jobs.js', "  prop(go, 'disabled', (off && !quoting) || sc.pending);", "  prop(go, 'disabled', off || sc.pending);"],
  ['AW-22 a Start pressed over a typed count is not taken at its press', 'src/shell/windows/work.js', "    else if (action === 'work-go' && !el.disabled) holdTyped(ctx, el, sc);\n", ''],
  ['AW-22 a held Start is never sent', 'src/shell/windows/work-jobs.js', 'if (sc.held === id) startRow(ctx, id, sc, repaint); else repaint();', 'repaint();'],
  ['AW-22 the button is off and the press still goes', 'src/shell/windows/work-jobs.js', '  if (!r || !startable(r, v)) {', '  if (!r || !r.quote) {'],
  ['AW-22 a row over the purse says the quote', 'src/shell/windows/work-jobs.js', ' : poorOf(q, v.purse) ? feeShort(cs, startGold(q)) : ', ' : '],
  ['jobs: a job names a hero out hunting (AW-J2c)', 'src/shell/job-words.js', 'o !== cs && !outHunting(o)', 'o !== cs'],
  ['jobs: a job names the first holder, not the fullest (AW-J2c)', 'src/shell/job-words.js', 'b.qty - a.qty || a.slot - b.slot', 'a.slot - b.slot'],
  ['AW-22 a short row names no material', 'src/shell/windows/work-jobs.js', '  const short = v.job || (q && q.part) ? null : shortOf(r, v.held);', '  const short = null;'],
  ['AW-22 a hunting hero starts a job', 'src/shell/windows/work-jobs.js', 'purse, job, off: list.off, why: startJobBlock(cs),', "purse, job, off: list.off, why: '',"],
  ['AW-22 a refused read says nothing', 'src/shell/windows/work-jobs.js', "list.off && !list.loading ? offWords(list.why) : ''", "''"],
  ['AW-22 the list is never loading', 'src/shell/windows/work-jobs.js', "cls(pane.querySelector('.hw-jobs-loading'), 'is-on', list.loading);", "cls(pane.querySelector('.hw-jobs-loading'), 'is-on', false);"],
  ['AW-22 Collect never turns on', 'src/shell/windows/work-jobs.js', "'disabled', !done || sc.pending);", "'disabled', !!job || sc.pending);"],
  ['AW-22 Collect stops instead', 'src/shell/windows/work-jobs.js', '() => endTradeJob(ctx.account, cs, false)', '() => endTradeJob(ctx.account, cs, true)'],
  ['AW-22 a job past its end is never re-read', 'src/shell/shell.js', 'settleDoneJob(p, ctx.account); ', ''],
  ['AW-22 a running job\'s tries never land', 'src/shell/shell.js', ' landDoneTries(ctx.account, p);', ''],
  ['AW-17 a tab keeps the last pane\'s trim', 'src/shell/window-fit.js', 'if (tab) held.delete(a); else if', 'if'],
  ['AW-22 the shut jobs lead the list again', 'src/shell/windows/work-jobs.js', 'fold.shown.slice().sort((a, b) => open(b) - open(a) || a.rLevel - b.rLevel || kit(b) - kit(a));', 'fold.shown.slice();'],
  ['AW-22 nothing says a job stops the hunt', 'src/shell/windows/work-jobs.js', 'hold: jobHoldWords(cs)', "hold: ''"],
  ['AW-22 an hour picks the whole day', 'src/shell/windows/work-spans.js', '  if (!hours) return q.count;', '  if (hours < 2) return q.count;'],
  ['AW-22 the running job has no line', 'src/shell/windows/work-jobs.js', "  cls(line, 'is-on', !!job);", "  cls(line, 'is-on', false);"],
  ['AW-22 Stop collects instead', 'src/shell/windows/work-jobs.js', "() => endTradeJob(ctx.account, cs, true)", "() => endTradeJob(ctx.account, cs, false)"],
  ['AW-J9 the reason Start is off stays on a press only', 'src/shell/windows/work-iron/order.js', "const said = !!why && !sc.pending && !f.asking;", "const said = false;"],
  ['AW-J9 a squeezed board keeps the whole work surface', 'src/styles/iron-work.css', "@container wk-board (max-height: 340px) or ((max-width: 640px) and (max-height: 380px)) {", "@container wk-board (max-height: 1px) {"],
  ['AW-J9 Start lies under the board\'s fold', 'src/styles/iron-work.css', '.wk-do { position: sticky; bottom: 0;', '.wk-do {'],
  ['AW-J9 in a hunt the off Start says nothing', 'src/shell/windows/work-iron/order.js', "attr(start, 'data-off-why', why || null);", "attr(start, 'data-off-why', null);"],
  ['AW-22 the last job is cut to one line', 'src/styles/work.css', '.hw-jobs-now:not(.is-on) > .hw-jobs-last { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-height: 1.3; }', ''],
  ['AW-22 the work day is not said', 'src/shell/windows/work.js', "  text(dayEl.firstElementChild, !day ? '' : leftMs > 0", "  text(dayEl.firstElementChild, true ? '' : leftMs > 0"],
  /* (the hearth line's two, never shown and its Stop sending nothing, and the watched fuel run's re-read, retired with the fuel runs:
     lane/cloud-retire-flame-skill 2026-12-05) */
  ['AW-22 the trades read this build\'s Levels', 'src/shell/windows/skills.js', "        text(li.querySelector('.hw-skill-lv'), String(r.level));\n        const p = tradeProgress(r);", "        text(li.querySelector('.hw-skill-lv'), '1');\n        const p = tradeProgress(r);"],
  /* AW-J1 pure: `jobs:` mutants are judged by jobsRules on a temp copy of src (tickerMutant) */
  ['jobs: a recipe with no face is drawn', 'src/session/job-quotes.js', "    if (!isObj(r) || !id(r.id) || !id(r.face) || !id(r.trade) || isShutKind(r.kind)) continue;", "    if (!isObj(r) || !id(r.id) || !id(r.trade) || isShutKind(r.kind)) continue;"],
  ['jobs: a refusal reads as a quote', 'src/session/job-quotes.js', '  if (q.ok === true) {', '  if (q.ok !== undefined) {'],
  ['jobs: a list not answered reads as an empty one', 'src/session/job-quotes.js', ': { loading: !(h && h.off), off: true,', ': { loading: false, off: true,'],
  ['jobs: the last job stays blank', 'src/session/job-quotes.js', 'last: lastOf(b.last, rows), stock', 'last: null, stock'],
  ['jobs: the version is not watched', 'src/session/job-quotes.js', 'h.again || newer || ', 'h.again || '],
  ['jobs: a job that ended asks nothing', 'src/session/job-quotes.js', 'const ended = h.hadJob && !job;', 'const ended = false;'],
  ['jobs: a job started and stopped between two reads is missed', 'src/session/job-quotes.js', '  if (job) h.hadJob = true;\n', ''],
  ['jobs: past midnight the day stays', 'src/session/job-quotes.js', ' || (h.until !== null && Number.isFinite(srv) && srv >= h.until)', ''],
  ['jobs: rate_limited leaves Start on', 'src/session/job-quotes.js', '      h.off = true;\n      h.why = whyOf(ans);', '      h.why = whyOf(ans);'],
  ['jobs: a refused ask is never asked again', 'src/session/job-quotes.js', '!h.list || h.off || h.again', '!h.list || h.again'],
  ['jobs: a refused ask waits as long as the server\'s limit on every slip', 'src/session/job-quotes.js', "h.why === 'lost' ? ASK_EVERY_MS : WAIT_MS", 'WAIT_MS'],
  ['jobs: a hung ask holds the list for good', 'src/session/job-quotes.js', "  if (!h.out || nowOf(cs) - h.askedAt < LOST_MS) return;", '  if (true) return;'],
  ['jobs: a late answer takes the newer list\'s place', 'src/session/job-quotes.js', 'if (b && seq > h.took && !(', 'if (b && !('],
  ['jobs: an older version\'s answer takes the list\'s place', 'src/session/job-quotes.js', ' && !(h.version !== null && version !== null && version < h.version)) {', ') {'],
  ['jobs: the purse and the Storage are not watched', 'src/session/job-quotes.js', '!(can && h.moved !== movedOf(cs, h.items))', 'true'],
  ['jobs: every Storage move asks', 'src/session/job-quotes.js', '(bankOf(cs) || []).filter((r) => items.has(r.id))', '(bankOf(cs) || [])'],
  ['jobs: a hunting hero asks with every settle', 'src/session/trade-sections.js', "  return !openJobOf(cs) && !out && !(isObj(st) && typeof st.active_kind === 'string' && st.active_kind !== 'idle');", '  return !openJobOf(cs);'],
  ['jobs: a record behind the quotes asks for the quotes again', 'src/session/job-quotes.js', '(h.version === null || v > h.version);', 'v !== h.version;'],
  ['jobs: a record behind the quotes is never read', 'src/session/job-quotes.js', "{ h.behind = h.version; cs.load(); }", '{ h.behind = h.version; }'],
  ['jobs: an ask out before the press takes its quote back', 'src/session/job-quotes.js', '  h.took = ++h.seq;\n', ''],
  ['jobs: the ask a press overtook is never asked again', 'src/session/job-quotes.js', '  h.again = h.again || !!h.out;\n', ''],
  ['jobs: a refused start names no verb', 'src/session/trade-intents.js', 'Object.assign(refusalOf(ans || {}), { verb, body: b })', 'Object.assign(refusalOf(ans || {}), { body: b })'],
  /* AW-J2 (jobWordRules), judged the same way */
  ['jobs: a hero at work reads idle', 'src/session/party-sections.js', "? openJobOf(cs) : null;", '? null : null;'],
  ['jobs: a hunt is not blocked for a hero at work', 'src/shell/job-words.js', "  return job ? t(job.due ? 'work.block_job_done' : 'work.block_job', { name: job.name }) : '';", "  return '';"],
  ['jobs: a leader\'s job reads "Your job" on another hero\'s page', 'src/shell/job-words.js', "  if (job && shown !== cs) return memberJobWords(cs, job);\n", ''],
  ['jobs: the Tower\'s door forgets the hero in training', 'src/shell/windows/tower.js', "  const holds = doorHolds(cs, peers);", '  const holds = [];'],
  ['jobs: the Catacombs\' door forgets the hero in training', 'src/shell/windows/tower-catacombs.js', "  const holds = doorHolds(cs, peers);", '  const holds = [];'],
  ['jobs: a door names only the hero on screen', 'src/shell/stop-jobs.js', "const own = ownSeats(cs, peers), out", "const own = [cs], out"],
  ['jobs: Hunts forgets which hero is on screen', 'src/shell/windows/hunts.js', "pressJobBlock(cs, peers, !back, shown);", "pressJobBlock(cs, peers, !back);"],
  ['jobs: a party start forgets the own hero at work', 'src/shell/job-words.js', '(party ? ownSeats(cs, peers) : [cs])', '[cs]'],
  ['jobs: another party\'s worker blocks this one', 'src/shell/job-words.js', '(partyMembershipOf(p) || {}).id === mine.id)', '(partyMembershipOf(p) || {}).id)'],
  ['jobs: a finished job is told to stop', 'src/shell/job-words.js', "t(job.due ? 'work.block_job_done' : 'work.block_job',", "t('work.block_job',"],
  ['jobs: the press stops a finished job early', 'src/session/trade-intents.js', "endTradeJob(account, h, !(job && job.due))", "endTradeJob(account, h, true)"],
  ['jobs: a member under the leader\'s job is not told it is the leader\'s', 'src/shell/job-words.js', "const leads = !mine.isLeader && partyMembershipOf(held[0]).isLeader,", "const leads = false,"],
  /* QA pass 9: a member's Rejoin and Hunt again walk it in alone, so the leader's job never holds them */
  ['jobs: a member\'s Rejoin is held by the leader\'s job', 'src/shell/windows/hunts.js', "  return now ? '' : pressJobBlock(cs, peers, !back, shown);", "  return now ? '' : pressJobBlock(cs, peers, true, shown);"],
  ['jobs: the press that frees a party stops only the first job', 'src/session/trade-intents.js', "    if (!r.ok && r.error !== 'no_job') return r;", '    return r;'],
  ['jobs: a party held by two jobs names one', 'src/shell/job-words.js', 'held.length > 1) return', 'held.length > 9) return'],
  ['jobs: a press that walks one hero in is held by the party\'s jobs', 'src/shell/job-words.js', '  return party ? partyJobBlock(cs, peers, shown) : jobBlock(cs, shown);', '  return partyJobBlock(cs, peers, shown);'],
  ['jobs: the bag hides the job', 'src/shell/windows/inventory/bury.js', '  const job = openJobOf(cs);\n  const now', '  const job = null;\n  const now'],
  ['jobs: the bag\'s job line has a dead Stop', 'src/shell/windows/inventory/bury.js', '  const job = openJobOf(cs);\n  return job ? targetOf(', '  const job = null;\n  return job ? targetOf('],
  ['jobs: a start is open while hunting', 'src/shell/job-words.js', "  if (h && !h.ended) return busyWords(cs, t('work.block_hunt'));\n", ''],
  /* (re-aimed from a fuel run, 2026-12-05: training is the town activity left that holds a start) */
  ['jobs: a start is open while training', 'src/shell/job-words.js', "  return st && typeof st.active_kind === 'string' && st.active_kind !== 'idle' ? t('work.block_busy') : '';", "  return '';"],
  ['jobs: HRJ01 is a raw http line', 'src/session/server.js', "  if (body.code === JOB_OPEN_CODE) return 'trade_job_open';\n", ''],
  ['jobs: HRJ01 re-reads nothing', 'src/session/refusal.js', '  if (ans.body.code === JOB_OPEN_CODE) return true;\n', ''],
  /* (seven fuel run mutants, a sale read as burned, an old counted run, a stopped run burned up, a Stop of 0 burned, a counted run's stock, a
     bench row read as a fuel and a gathering pointer as town work, retired with their subject: lane/cloud-retire-flame-skill 2026-12-05) */
  /* a refusal naming the retired fuel run is said in the plain words again, never the missing row (the bug the retirement left) */
  ['jobs: a refusal naming a retired fuel run reads a missing text row', 'src/shell/job-words.js', "const DOING = Object.freeze({ hunt: 'work.block_hunt', trade_job: 'work.block_job_on' });", "const DOING = Object.freeze({ hunt: 'work.block_hunt', artisan: 'work.block_fuel', trade_job: 'work.block_job_on' });"],
  ['jobs: a busy start says Still saving', 'src/shell/job-words.js', "  if (r.error === 'busy') return", '  if (false) return'],
  ['jobs: a job\'s refusal is nobody\'s', 'src/shell/intent-words.js', '  if (job) return job;\n', ''],
  ['jobs: a collect the sweep made first is an error', 'src/shell/job-words.js', "r.error === 'no_job' ? t('work.job_gone') : null", 'null'],
  ['jobs: a locked row forgets the Level now', 'src/shell/job-words.js', '(Number.isInteger(have) ? ', '(false ? '],
  ['jobs: insufficient_gold prints only a price', 'src/shell/job-words.js', "  return purse !== null && fee > purse ? ", '  return false ? '],
  ['jobs: a day used up says not open', 'src/shell/job-words.js', "  if (q.error === 'work_cap') return t('work.job_day_used');\n", ''],
  ['jobs: a band names the wrong ground', 'src/shell/job-words.js', 'const first = BANDS.find((x) => x.band >= band);', 'const first = BANDS.find((x) => x.band < band);'],
  ['jobs: a shut band ignores where its part drops (R-21)', 'src/shell/job-words.js', 'const g = open.find((x) => at.includes(x.hunt));', 'const g = null;'],
  ['jobs: a short row names a material it holds', 'src/shell/job-words.js', '    if (have < n) return', '    if (true) return'],
  ['jobs: a short row says no place', 'src/shell/job-words.js', 'places: wherePlaces(id).slice(0, 1)', 'places: []'],
  /* QA pass 7: the tries, what they make, the rule's time, a row with less time than a try, a meal job's misses */
  ['jobs: a quote says the tries are the goods', 'src/shell/windows/work-jobs.js', '  const about = Number.isSafeInteger(q.made) && q.made !== q.count;', '  const about = false;'],
  /* QA pass 9: the far fold, the company's reach, a kit's hunting hours, a value kept on one line, the rarest input names the ground */
  ['jobs: a running job leaves the stale quotes up', 'src/shell/windows/work-jobs.js', '  if (v.job) return null;\n', ''],
  ['jobs: a kit uses its inputs each', 'src/shell/windows/work-jobs.js', '  return per > 1 ? t(\'work.job_inputs_kit\'', '  return false ? t(\'work.job_inputs_kit\''],
  ['jobs: a far row is a trade\'s next unlock', 'src/shell/windows/work-jobs.js', '  const far = (r) => !isOpen(r) && isFar(r);', '  const far = () => false;'],
  ['jobs: a ground Above level folds as far', 'src/shell/windows/work-jobs.js', "  return !!fit && fit.tone === 'far';", '  return !!fit;'],
  ['jobs: a short row folds as far', 'src/shell/windows/work-jobs.js', "  if (q.error !== 'band_locked' && q.error !== 'rung_locked') return false;\n", ''],
  ['jobs: the reach is the viewed hero only', 'src/shell/windows/work-jobs.js', '    if (lv && (top === null || lv.level > top)) top = lv.level;', '    if (lv && top === null) top = lv.level;'],
  ['jobs: a kit forgets its hunting hours', 'src/shell/windows/work-jobs.js', '  return hoursWords(h >= 1 ? Math.round(h) * 3600000 : ', '  return hoursWords(h >= 0 ? Math.round(h) * 3600000 : '],
  ['jobs: a value breaks across a line', 'src/shell/windows/work-jobs.js', "const keep = (s) => String(s).replace(/ /g, '\\u00a0');", 'const keep = (s) => String(s);'],
  ['jobs: a shut band reads its inputs in the server\'s order', 'src/shell/job-words.js', 'for (const id of inputs.slice().sort((a, b) => dropHuntsOf(a).length - dropHuntsOf(b).length)) {', 'for (const id of inputs) {'],
  ['jobs: a quote hides the work rule', 'src/shell/windows/work-jobs.js', "  return q.ruleMs > 0 ? words + ' ' + t('work.job_quote_rule') : words;", '  return words;'],
  /* QA mid 12-11 */
  ['jobs: a quote\'s time names nothing (qa-mid-1211 a)', 'src/data/text/work.js', "  job_quote_kit_free: 'Makes about {made} {item} ({hunt} of hunting). Takes {hours}.',", "  job_quote_kit_free: 'Makes about {made} {item} ({hunt} of hunting). {hours}.',"],
  ['jobs: a short job\'s dot is a word that ends a line (qa-mid-1211 b)', 'src/shell/windows/work-jobs.js', '  return [short.head].concat(short.places.length ? [SEP_PART].concat(', "  return [short.head + (short.places.length ? ' · ' : '')].concat(short.places.length ? [].concat("],
  /* QA pass 14 */
  ['jobs: the real use an hour is not read', 'src/session/job-quotes.js', 'stock: stockOf(b.stock), use: useOf(b.use), work', 'stock: stockOf(b.stock), use: {}, work'],
  ['jobs: a bad rate is read', 'src/session/job-quotes.js', 'Number.isFinite(n) && n > 0 && n < 1e9', 'Number.isFinite(n)'],
  ['jobs: a kit\'s hours are its try\'s goods', 'src/shell/windows/work-jobs.js', '  const perHour = perTryOf(r.id) > 1 ? hourGoodsOf(r.face) || 1 : 1;', '  const perHour = perTryOf(r.id);'],
  ['jobs: a trade\'s far lead row folds', 'src/shell/windows/work-jobs.js', 'isOpen(r) || leads.has(r) || (!far(r)', 'isOpen(r) || (!far(r)'],
  ['jobs: the Skills tab\'s next is its Level line only', 'src/shell/windows/work-jobs.js', '  if (!rows.length) return tradeUnlockLine(trade, level, xp);', '  if (rows.length >= 0) return tradeUnlockLine(trade, level, xp);'],
  ['jobs: AW-J1w the next line drops the work to it', 'src/shell/windows/skills.js', "  const time = xp === undefined || xp === null ? '' : workToLevel(R, xp);", "  const time = '';"],
  ['AW-J1n the Work window keeps the Skills tab on its Level line', 'src/shell/windows/work.js', '  tradeLedger.patch(root, ctx, tradeNextLine);', '  tradeLedger.patch(root, ctx);'],
  ['jobs: a row with less time than a try says the day is used', 'src/shell/job-words.js', "  if (q.error === 'work_cap' && q.needMs > 0 && q.leftMs > 0) return", "  if (false) return"],
  ['jobs: a meal job counts its goods as tries', 'src/shell/job-words.js', '  const made = Number.isSafeInteger(r.sets) ? n(r.sets) : ', '  const made = '],
  ['jobs: a job past its end is never read', 'src/session/town-poll.js', '  if (!job || !Number.isFinite(serverNow) || serverNow < job.endsAt + JOB_SLACK_MS) return false;', '  if (true) return false;'],
  ['jobs: a job is read before its end', 'src/session/town-poll.js', ' || serverNow < job.endsAt + JOB_SLACK_MS) return false;', ') return false;'],
  ['jobs: an ended job is read four times a second', 'src/session/town-poll.js', 'if (a.busy || now - a.at < Math.min(JOB_WAIT_MAX_MS, SESSION_CONFIG.townPollMs * a.n)) return false;', 'if (a.busy) return false;'],
  ['jobs: a job stopped early reads as done', 'src/shell/town-news.js', ' || !Number.isFinite(now) || now < saw.endsAt) return null;', ') return null;'],
  ['jobs: goods in Storage open the Inventory', 'src/shell/town-news.js', "{ action: 'storage', button: t('away.needs_open_storage') } : null", 'null : null'],
  ['jobs: another job\'s result is told', 'src/shell/town-news.js', 'const r = last && last.id === saw.id ? last : null,', 'const r = null,'],
  ['jobs: the away stamp forgets the job', 'src/shell/away-work.js', '  return job && Number.isFinite(clock)', '  return false && Number.isFinite(clock)'],
  ['jobs: the away line is judged before the server collected', 'src/shell/away-work.js', '  return !job || job.id !== id || now < job.endsAt;', '  return true;'],
  ['jobs: the away line says no result', 'src/shell/away-work.js', 'const result = !still && last && last.id === id ? last : null;', 'const result = null;'],
  ['jobs: the alert centre forgets the job it saw', 'src/shell/alerts.js', 'if (job && (!saw || saw.id === job.id)) { jobSeen.set(cs.slot, job); return null; }', 'if (job) return null;'],
  ['jobs: the done line never has its result', 'src/shell/alerts.js', 'const line = jobDoneOf(cs, saw, last);', 'const line = jobDoneOf(cs, saw, null);'],
  ['jobs: the done line is told twice', 'src/shell/town-news.js', "return { id: 'job:' + saw.id, kind: 'work',", "return { id: 'job:' + saw.id + ':' + Math.random(), kind: 'work',"],
  ['jobs: the away card never reads the job\'s result', 'src/shell/alerts.js', "{ askPast(cs, a); askJob(cs, a); }", "{ askPast(cs, a); }"],
  ['jobs: a count beside a plain name', 'src/shell/windows/shop.js', "import { shopOf, bagOf,", "const oneOff = (n, id) => whole(n) + ' ' + itemName(id);\nimport { shopOf, bagOf,"],
  ['jobs: a refused start keeps the old quote', 'src/session/trade-intents.js', '    if (recipe && b.quote) replaceQuote(cs, recipe, b.quote);\n', ''],
  ['jobs: a job\'s length is the browser\'s', 'src/session/job-quotes.js', 'Math.max(0, ends - at) + rule : count(q.spent_ms)', 'Math.max(0, ends - Date.now()) + rule : count(q.spent_ms)'],
  ['jobs: the coach reads no trade XP', 'src/session/tutorial-sections.js', '    tradeXp: tradeXpOf(cs),\n', ''],
  ['jobs: a gathering trade opens the Weighhouse card', 'src/session/tutorial-sections.js', "Object.hasOwn(TRADES, id) && TRADES[id].stage === 'make'", 'Object.hasOwn(TRADES, id)'],
  ['jobs: the coach rings no job', 'src/shell/launcher-coach.js', "typeof g.job !== 'string' ? [] : [inWin(", "true ? [] : [inWin("],
  ['jobs: an idle hero on a job is not counted', 'src/session/trade-sections.js', 'const from = job ? job.startedAt :', "const from = job && isWorkKind(st.active_kind) ? job.startedAt :"],
  ['jobs: a job counts from the old watermark', 'src/session/trade-sections.js', 'const from = job ? job.startedAt :', 'const from = job ? ms(st.accrued_to) :'],
  ['jobs: a job ended before the reset spends the new day', 'src/session/trade-sections.js', 'spent && spent.dayMs === utcDayStart(nowMs) ? spent.leftMs : null', 'spent ? spent.leftMs : null'],
  ['jobs: the work day says what is used as left', 'src/session/trade-sections.js', 'leftMs: n(s.left_ms)', 'leftMs: n(s.today_ms)'],
  ['jobs: the unlock names the job the Level already opened', 'src/shell/windows/skills.js', '  const next = jobsOf(trade).filter((j) => j.R > level);', '  const next = jobsOf(trade).filter((j) => j.R >= level - 10);'],
  ['jobs: the trade bar is drawn outside the server\'s Level', 'src/shell/windows/skills.js', '  if (!Number.isSafeInteger(lo) || r.xp < lo || (hi !== null && r.xp >= hi)) return null;', '  if (!Number.isSafeInteger(lo)) return null;'],
  ['jobs: the card names a closed ground again', 'src/shell/item-lore.js', '  if (drop) out.push(drop);', '  if (r && r.drops.length) out.push(drop || "Dropped by creatures on grounds no one can reach yet");'],
];

const COMPANION = {};

const GUARD = 'tests/alpha-windows-work.mjs';
/* A mutant whose name starts so is judged by that pure rule function on a planted copy of src (tickerMutant), never the page. */
const JUDGES = {
  'jobs:': (over) => tickerMutant(over, async (base) => (await jobsRules(base)).concat(await jobWordRules(base))),
};

async function main() {
  const g = { guard: GUARD, green: 'the Work window is the Jobs list, the work day and the trades, every number the server\'s; the windows say what an item is for; skills split', pure: pure, checks: checks, mutants: MUTANTS, companion: COMPANION, judges: JUDGES };
  if (process.argv.includes('--shard-plan')) return shardPlan(g);
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
