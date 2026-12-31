#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/job-whys.mjs — EVERY TOWN JOB SAYS WHY, IN PLAIN WORDS, WITH THE SERVER'S NUMBERS (lane/work-tab, Tyler 2026-12-06).
//
//   node tests/job-whys.mjs              the guard
//   node tests/job-whys.mjs --selftest   the proof: each planted fault must turn its arm red
//
//   JW-MEAL   the tutorial's meal is 20 on a phone too, not the whole batch of 146 (job-quotes.js partListOf, first-batch.js)
//   JW-PART   goods for less than one batch still make what they can on a phone (job-quotes.js partListOf)
//   JW-ROWS   every job the server can run (src/core/trades.js jobRecipes, the catalogue hr_trade_recipes is generated from) has a row in
//             src/data/job-whys.js, and no row names a kind no job has
//   JW-VOICE  each row is a Used For term, not a sentence (CLAUDE.md §11): no end stop, semicolon, em dash or colon, none of the hype words, under 48 characters
//   JW-FACTS  the card's numbers are the server's: the cost per 100 is the quote's fee over the goods it makes, the shop's price and bid
//             come from the envelope (pricesOf: the store's price a use, the shop's bid), "Used for" names the jobs that take the goods, and the fold folds at the third finished job
//   JW-NUMS   no row names a count or a duration (a digit, an hour, a minute, a batch's reach): the card computes those (work-why.js)
//   JW-ABOUT  every trade a job trains says what it is (src/data/skill-guide.js TRADE_ABOUT): its own name first, what it makes, and each
//             of its jobs' verbs, so "Needs Woodcrafting 11" answers "what is that, and how do I raise it"; the picked job's card shows it
//   JW-WORDS  every trade sits in exactly one category of src/data/work-categories.js, ids unique, every row labelled
// mutant-anchors: none — every --selftest plant transforms an in-memory copy of the rows or the inputs, never a file
// ci-step: client-guards | Job whys - every town job says why, plainly, with the server's numbers
// ci-run: node tests/job-whys.mjs
// ci-run: node tools/mutant-gate.mjs node tests/job-whys.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
import { JOB_WHYS, jobWhyKey } from '../src/data/job-whys.js';
import { jobRecipes } from '../src/core/trades.js';
import { WORK_CATEGORIES } from '../src/data/work-categories.js';
import { TRADES } from '../src/data/trades.js';
import { TRADE_ABOUT } from '../src/data/skill-guide.js';
import { openJobs } from '../src/session/open-jobs.js';
import { FIRST_STEPS } from '../src/data/quests.js';
import { firstBatch } from '../src/shell/windows/first-batch.js';
import { askJobQuotes, jobListOf, partListOf } from '../src/session/job-quotes.js';
import { aboutHtml } from '../src/shell/windows/work-jobs.js';

/** The faults in the category rows: [] when every trade sits in exactly one category and every id is unique. */
function categoryFaults(cats = WORK_CATEGORIES, trades = TRADES) {
  const out = [], seen = new Map(), ids = new Set();
  for (const c of cats) {
    if (!/^[a-z]+$/.test(c.id) || ids.has(c.id)) out.push('bad or repeated id ' + c.id);
    ids.add(c.id);
    if (typeof c.label !== 'string' || !c.label) out.push(c.id + ' has no label');
    for (const t of c.trades) {
      if (!trades[t]) out.push(c.id + ' names no trade ' + t);
      if (seen.has(t)) out.push(t + ' sits in ' + seen.get(t) + ' and ' + c.id);
      seen.set(t, c.id);
    }
  }
  for (const t of Object.keys(trades)) if (!seen.has(t)) out.push(t + ' sits in no category');
  return out;
}
const NUMS = /[0-9]|(^|[^a-z])(one|two|three|four|five|ten|dozen|hundred|hours?|minutes?|days?)([^a-z]|$)/i;
import { whyFacts, whyOpen, countDone } from '../src/shell/windows/work-why.js';

const HYPE = /\b(unlock|potential|seamless|elevate|journey|empower|unleash|embark|delve|realm|harness|epic|ultimate|game-?changer|level up your)\b/i;

/** The faults in the trades' sentences: [] when each trade with a job explains itself and the card shows it. */
function aboutFaults(about = TRADE_ABOUT, recipes = openJobs(), html = aboutHtml) {
  const out = [];
  for (const t of new Set(recipes.map((r) => r.trade))) {
    const s = about[t];
    if (!s) { out.push(t + ' is never explained'); continue; }
    if (!s.startsWith(TRADES[t].name + ' ')) out.push(t + ' does not open with its name: ' + s);
    if (HYPE.test(s) || /[;:—–]/.test(s) || s.length > 130) out.push(t + ' is not one plain line: ' + s);
    const verbs = new Set(recipes.filter((r) => r.trade === t).map((r) => r.name.split(' ')[0]));
    for (const v of verbs) if (!new RegExp('\\b' + v + '\\b').test(s)) out.push(t + ' does not name its ' + v + ' jobs: ' + s);
    if (!html(t).includes(s.slice(0, 20))) out.push(t + ' is not on the picked job\'s card');
  }
  return out;
}

/** JW-PART: goods in hand for less than one batch still cook in the phone's Work window (played 2026-12-25: 6 Raw Rat Meat of a batch's 23 made nothing there). */
async function partFaults(list = partListOf) {
  const cs = { status: 'open', slot: 0, record: { version: 1 }, now: () => 1, read: (k) => (k === 'trade_jobs' ? { job: null } : null) };
  const row = (id, order) => ({ id, name: 'Cook', face: 'roast_rat', trade: 'cooking', band: 0, inputs: { raw_rat_meat: 23 }, quote: { ok: false, error: 'short_inputs' }, order });
  const open = { ok: true, lot: 1, max: 6, amount: 6, count: 6, made: 6, needs: { raw_rat_meat: 6 }, spent_ms: 30000 };
  const body = { ok: true, version: 1, at: null, recipes: [row('rat_roast_b0', open), row('roast_b0', { ok: false, error: 'short_inputs', lot: 1 })] };
  await new Promise((done) => { if (!askJobQuotes({ server: { rpc: async () => ({ ok: true, body }) } }, cs, true, done)) done(); });
  const [some, none] = list(cs).rows, out = [];
  if (!some || !some.quote.ok || some.quote.part !== 6) out.push('JW-PART six in hand of a batch of 23 reads ' + JSON.stringify(some && some.quote));
  if (!none || none.quote.ok) out.push('JW-PART none in hand reads open: ' + JSON.stringify(none && none.quote));
  return out;
}

/** JW-MEAL: on a phone the tutorial's meal started a batch of 146, four minutes, and the last step asked to stop it (reviewed 2026-12-31); a computer cooked 20. */
async function mealFaults(led = firstBatch, step = 'meal') {
  const quests = { claimed: FIRST_STEPS.slice(0, FIRST_STEPS.findIndex((q) => q.id === step)).map((q) => q.id), open: [{ id: step, done: false, gives: [] }] }, out = [], sent = [];
  const cs = { status: 'open', slot: 0, record: { version: 1 }, now: () => 1, read: (k) => (k === 'trade_jobs' ? { job: null } : k === 'quests' ? quests : null) };
  const order = (n) => ({ ok: true, lot: 1, max: 1460, amount: n, count: n, made: n, needs: { shrimp: n }, spent_ms: n * 1600 });
  const body = { ok: true, version: 1, at: null, recipes: [{ id: 'meal_b0', name: 'Cook Shrimp', face: 'cooked_shrimp', trade: 'cooking', band: 0, inputs: { shrimp: 146 }, quote: { ok: true, count: 10, fee: 0, made: 1460, spent_ms: 2.3e6 }, order: order(1460) }] };
  const account = { server: { rpc: async (fn, a) => { if (fn === 'hr_trade_order_quote') sent.push(a.p_amount); return { ok: true, body: fn === 'hr_trade_order_quote' ? { ok: true, at: null, order: order(a.p_amount) } : body }; } } };
  await new Promise((done) => { if (!askJobQuotes(account, cs, true, done)) done(); });
  const ask = async () => { led(account, cs, partListOf(cs).rows, () => 146, () => {}); const now = partListOf(cs).rows[0].quote; if (step === 'meal' && now && !now.part) out.push('JW-MEAL a press before the amount is quoted starts ' + now.count + ' batches'); await new Promise((r) => setTimeout(r, 5)); return partListOf(cs).rows[0].quote.part; };
  const got = [await ask(), await ask()];
  cs.record.version = 2; got.push(await ask());
  if (step === 'meal' ? got.some((n) => n !== 20) || sent.length !== 2 : got.some((n) => n !== undefined)) out.push('JW-MEAL at ' + step + ' the phone starts ' + JSON.stringify(got) + ', asked ' + JSON.stringify(sent));
  return out;
}

function check(whys = JOB_WHYS, recipes = jobRecipes(), facts = whyFacts, cats = WORK_CATEGORIES) {
  const fails = [];
  const keys = new Set(recipes.map((r) => jobWhyKey(r)));
  for (const k of keys) if (!whys[k]) fails.push('JW-ROWS no why for the ' + k + ' jobs');
  for (const k of Object.keys(whys)) if (!keys.has(k)) fails.push('JW-ROWS a why for ' + k + ', which no job is');
  for (const [k, s] of Object.entries(whys)) {
    if (/[;:—–]/.test(s)) fails.push('JW-VOICE ' + k + ' has a semicolon, colon or dash');
    if (HYPE.test(s)) fails.push('JW-VOICE ' + k + ' uses a hype word: ' + s.match(HYPE)[0]);
    if (NUMS.test(s)) fails.push('JW-NUMS ' + k + ' names a count or duration (' + s.match(NUMS)[0] + '): the card computes those');
    if (s.length > 48 || /[.!?](\s|$)/.test(s)) fails.push('JW-VOICE ' + k + ' is a sentence, not a term');
  }
  /* JW-FACTS on a planted session */
  const cs = { record: { residue: {} } };
  const sec = { shop: { offers: [], bids: { cooked_shrimp: 1 } }, hunt_settings: { store: [{ id: 'cooked_shrimp', kind: 'heal', heals: 10, price: 3 }] } };
  cs.read = (n) => sec[n];
  const meal = { id: 'meal_b0', kind: 'meal', face: 'cooked_shrimp', inputs: { shrimp: 146 }, quote: { ok: true, made: 292, fee: 226 } };
  const fish = { id: 'fish_b0', kind: 'fish', face: 'shrimp', name: 'Catch Shrimp', inputs: {}, quote: { ok: true, made: 100, fee: 0 } };
  const all = [meal, Object.assign({}, meal, { name: 'Cook Shrimp' }), fish];
  const f = facts(cs, meal, all, 146).map((x) => x.join(' ')).join(' | ');
  if (!/Cost per 100 77 gp/.test(f)) fails.push('JW-FACTS the cost per 100 is not the quote\'s fee over its goods: ' + f);
  if (!/Shop Price per 100 300 gp/.test(f) || !/Shop Pays per 100 100 gp/.test(f) || !/^Used For Hunting Food/.test(f)) fails.push('JW-FACTS the shop\'s numbers are not the section\'s: ' + f);
  const g = facts(cs, fish, all, null).map((x) => x.join(' ')).join(' | ');
  if (!/Used In Cook Shrimp/.test(g) || !/Cost per 100 Work Time Only/.test(g)) fails.push('JW-FACTS a raw good does not say what takes it, or its cost: ' + g);
  /* the fold: open until three finished, each finished job counted once */
  let put = null;
  const ses = { record: { residue: {} }, setResidue: (k, v) => { put = v; ses.record.residue[k] = v; } };
  for (const id of ['a', 'a', 'b', 'c']) countDone(ses, { id, recipe: 'meal_b0' }, all);
  if (!put || put.n.meal !== 3 || whyOpen(ses, meal) || !whyOpen(ses, fish)) fails.push('JW-FACTS the fold does not close at the third finished job: ' + JSON.stringify(put));
  for (const x of categoryFaults(cats)) fails.push('JW-WORDS ' + x);
  for (const x of aboutFaults()) fails.push('JW-ABOUT ' + x);
  return fails;
}

if (process.argv.includes('--selftest')) {
  const plants = [
    ['a job with no why', () => check(Object.fromEntries(Object.entries(JOB_WHYS).filter(([k]) => k !== 'meal')))],
    ['a stray why', () => check(Object.assign({}, JOB_WHYS, { nothing: 'A row.' }))],
    ['a semicolon', () => check(Object.assign({}, JOB_WHYS, { meal: 'Food; it is good.' }))],
    ['a sentence', () => check(Object.assign({}, JOB_WHYS, { meal: 'Food keeps heroes going on a hunt.' }))],
    ['a hype word', () => check(Object.assign({}, JOB_WHYS, { meal: 'Unlock your potential with food.' }))],
    ['a fixed duration in a row', () => check(Object.assign({}, JOB_WHYS, { meal: 'Food keeps you going. A batch covers about an hour of hunting.' }))],
    ['a trade in no category', () => check(JOB_WHYS, jobRecipes(), whyFacts, WORK_CATEGORIES.slice(1))],
    ['a trade no one explains', () => aboutFaults({ ...TRADE_ABOUT, woodcrafting: undefined })],
    ['a trade that hides a job that raises it', () => aboutFaults({ ...TRADE_ABOUT, woodcrafting: 'Woodcrafting turns logs into planks. Train it with Saw jobs' })],
    ['a card without the sentence', () => aboutFaults(TRADE_ABOUT, openJobs(), () => '')],
    ['less than a batch in hand makes nothing', () => partFaults(jobListOf)],
    ['the phone\'s first meal is a whole batch', () => mealFaults(() => {})],
    ['a cost from the wrong number', () => check(JOB_WHYS, jobRecipes(), (cs, r, a, p) => whyFacts(cs, Object.assign({}, r, { quote: r.quote && Object.assign({}, r.quote, { made: r.quote.made * 2 }) }), a, p))],
  ];
  let bad = 0;
  for (const [name, run] of plants) { const red = (await run()).length > 0; console.log((red ? '  caught  ' : '  MISSED  ') + name); if (!red) bad++; }
  process.exit(bad ? 1 : 0);
}
const fails = check().concat(await partFaults(), await mealFaults(), await mealFaults(firstBatch, 'gear'));
for (const f of fails) console.log('  ✗ ' + f);
console.log(fails.length ? 'job-whys: ' + fails.length + ' RED' : 'job-whys: green');
process.exit(fails.length ? 1 : 0);
