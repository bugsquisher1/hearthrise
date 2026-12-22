// ════════════════════════════════════════════════════════════════════════
// tools/qa/coverage/selftest.mjs — THE COVERAGE BOT'S OWN PARTS, PROVED ON FIXTURES (no world, under a second).
//
//   node tools/qa/coverage/run.mjs --selftest
//
// C1  the map is the data: every list's length is the data module's (a new ground, recipe, node or offer is a
//     new row with no edit), and every open ground and its tiers are listed
// C2  every brain rule answers on its own fixture, and an impossible hero gets null (the runner's stall)
// C3  the journal: a count that rose is "obtained" by the action's label, one that fell is "used", a worn piece
//     is used "worn", a refusal is quoted and changes nothing (the held-tool check left with the tools, the bench cut 2026-11-28)
// C4  the report's verdicts: a door on paper never walked through is "never reached"; a skill whose every try
//     was refused is a STALL (blocked), quoting the server's word; a bought offer is "bought"
// C5  the company's jobs (the designer's ruling (c), 2026-11-29): the map lists every job of src/data/trades.js and reads the client's
//     own press (map.mjs jobPressOf); rule 9 sends the server's own quote back, only for a free hero, only while the client has the press
//     and the server sends the jobs, the hunt first; with no press a spent hero's rest is "town work not wired"; the hands are the client's
//     own functions (the RPC and the arguments startTradeJob, endTradeJob and askJobQuotes send), none without the press; a job's goods
//     are "made by" its trade; the report says the one gap ONCE, with its count, and lists no stall for it
// C6  a run stops itself with its report (lane/coppercap-tune, 2026-12-11; journal.mjs stopWhy): a wait that leaves an open hunt at the
//     settle loop's bar is a stuck world (the 220 h party job that hit GitHub's limit at 595 s a step); a hunt forfeited on the store's
//     day cap ends the run (a wait never moves the server's day); a spent wall budget ends it; anything else goes on
// C7  the House as the server sells it: a room held whole (homestead-tiers.js HELD_HOME_ROOMS) is no sink, and the build rule asks a
//     ladder's rung only once the one under it is bought (the server refuses a skipped rung `rung_skipped`); the shelf's gold-alone
//     rungs (next-buy.js: the bag's next rung, the dummy's next skill) are bought the cheaper first, a day's spend kept back
// C8  the late gold sinks (../chaos/spend.mjs, 2026-12-14): a piling Material is planned Deposit until Storage holds what the hall's builds
//     ask, then Sell; a part, a stack under the pile and a plan already set are left alone; an imbuement is put on only when held, quoted,
//     wearable and the slot's own is missing or nearly spent
// Each check runs a planted twin that must FAIL it (the check bites), so a check that can't go red is caught here.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { SKILLS_DEF } from '../../../src/data/skills.js';
import { CROPS } from '../../../src/data/gathering.js';
import { ITEMS } from '../../../src/data/items.js';
import { OPEN_GROUNDS } from '../../../src/data/hunt-grounds.js';
import { jobFaces } from '../../../src/data/trades.js';
import { HELD_HOME_ROOMS } from '../../../src/data/homestead-tiers.js';
import { SHOP_ARMORY } from '../../../src/data/supply-basics.js';
import { coverageMap, jobPressOf } from './map.mjs';
import { roleOfSet, sameFamily } from './view.mjs';
import { nextAction, newMemory, RULE_IDS, PACE, stallWhy, wantsJobQuotes, TOWN_NOT_WIRED } from './brain.mjs';
import { jobHands } from './hands.mjs';
import { newJournal, record, holdingsOf, stall, stopWhy, STUCK_LAG_MS } from './journal.mjs';
import { verdicts, reportText } from './report.mjs';
import { lootPlanOf, imbuesToApply, keepOf, PILE } from '../chaos/spend.mjs';

export async function selftest() {
  const fails = [];
  const check = (name, ok, got) => { if (!ok) fails.push(name + (got === undefined ? '' : ': ' + JSON.stringify(got).slice(0, 300))); };
  const map = coverageMap();

  // ── C1 the map is the data ──
  const lens = (m) => ({ skills: m.skills.length, grounds: m.grounds.length, recipes: m.recipes.length, jobs: m.jobs.length, nodes: m.nodes.length, items: m.items.length });
  const want = { skills: Object.keys(SKILLS_DEF).length, grounds: Object.keys(OPEN_GROUNDS).length,
    recipes: 0,   // no artisan row is left (the fuel runs retired with the old Inner Flame skill, 2026-12-05): map.mjs keeps the list empty
    jobs: jobFaces().length, nodes: Object.keys(CROPS).length, items: Object.keys(ITEMS).length };
  check('C1 every list is the data\'s length', JSON.stringify(lens(map)) === JSON.stringify(want), { map: lens(map), data: want });
  check('C1 every open ground is a row with its tiers', Object.keys(OPEN_GROUNDS).every((id) => map.grounds.some((g) => g.id === id && g.tiers.includes('normal'))));
  /* the twin: a map missing one row must fail the length check */
  check('C1 (twin) a dropped row is seen', JSON.stringify(lens({ ...map, items: map.items.slice(1) })) !== JSON.stringify(want));
  check('C1 (twin) a dropped job is seen', JSON.stringify(lens({ ...map, jobs: map.jobs.slice(1) })) !== JSON.stringify(want));

  // ── C2 every rule answers ──
  const base = () => ({ level: 1, levelXp: 0, skills: {}, bag: {}, storage: {}, worn: { weapon: 'practice_sword', shield: 'practice_shield' }, gold: 500,
    staminaMin: 720, staminaCapMin: 720, hunting: null, activity: null, farm: [], tally: null });
  const firstCrop = map.nodes.find((n) => n.kind === 'crop' && n.req === 1);
  const sellable = map.items.find((i) => i.uses.length && i.uses.every((u) => u === 'vendor trash') && ITEMS[i.id].v > 0);
  const home = map.sinks.filter((s) => s.table === 'property').sort((a, b) => a.gold - b.gold)[0];
  /* rule 9's hero: a crafter in town (it never hunts), the server's trade_jobs section, and the server's quote for the first job */
  const job1 = map.jobs[0];
  const quoted = (over = {}) => [{ id: job1.id, trade: job1.trade, quote: { ok: true, count: 3, fee: 10, lenMs: 25 * 60000, ...over } }];
  const jobReady = (v, mem, over) => { mem.focus = 'crafter'; v.jobs = { trades: {}, job: null }; v.jobQuotes = quoted(over); };
  const fixtures = {
    harvest: (v) => { v.farm = [{ idx: 0, crop: firstCrop.id, ready: true }]; },
    plant: (v) => { v.farm = [{ idx: 0, crop: null }]; v.bag[firstCrop.seed] = 3; },
    wear: (v) => { v.bag.bronze_helm = 1; },
    sell: (v) => { v.bag[sellable.id] = 9; },
    buy: (v) => { v.gold = 5000; },
    build: (v, mem) => { v.gold = home.gold + 5000; for (const c of home.items) v.bag[c.id] = c.qty; for (const s of map.sinks) if (s.verb === 'shop_buy') mem.bought.add(s.id); },
    hunt: () => {},
    job: (v, mem) => { jobReady(v, mem); },
  };
  for (const id of RULE_IDS) {
    const v = base();
    const mem = newMemory(null);
    /* earlier rules held off: no seed, no plot, nothing better to wear, nothing to sell or buy */
    if (id !== 'buy' && id !== 'build') v.gold = 200;
    (fixtures[id] || (() => {}))(v, mem);
    const a = nextAction({ v, map, mem });
    check('C2 the ' + id + ' rule answers on its fixture', a && a.rule === id, a);
    check('C2 the ' + id + ' rule says why', !a || (typeof a.why === 'string' && a.why.length > 8), a);
  }
  const stuck = base();
  stuck.hunting = { hunt: 'x' };   // mid-hunt: nothing in town is possible, and a hunt is already running
  const memStuck = newMemory(null);
  for (const n of map.nodes) memStuck.refused.add('work:' + n.id);
  check('C2 a hero with nothing sensible to do gets null (a stall)', nextAction({ v: stuck, map, mem: memStuck }) === null);
  check('C2 (twin) a hero in town with stamina gets a step', nextAction({ v: base(), map, mem: newMemory(null) }) !== null);
  check('C2 a crafter never hunts', (nextAction({ v: base(), map, mem: newMemory(null, 'crafter') }) || {}).type !== 'hunt');
  check('C2 a refused key is not asked again', (() => { const m = newMemory(null); m.refused.add('hunt:mill_cellar:normal'); const a = nextAction({ v: base(), map, mem: m }); return !a || a.key !== 'hunt:mill_cellar:normal'; })());

  // ── C7 the House as the server sells it (lane/newcomer-pace, run 48822780971's refusals): a room held whole is no sink, a ladder climbs in order ──
  const heldSink = (m) => m.sinks.filter((s) => HELD_HOME_ROOMS.some((r) => s.id.startsWith('room.' + r + '.') || s.ladder === 'room:' + r)).map((s) => s.id);
  check('C7 a room held whole is no sink', heldSink(map).length === 0, heldSink(map));
  check('C7 (twin) a planted held rung is seen', heldSink({ sinks: [...map.sinks, { id: 'room.' + HELD_HOME_ROOMS[0] + '.1', ladder: 'room:' + HELD_HOME_ROOMS[0], rung: 1 }] }).length === 1);
  const rung2 = map.sinks.find((s) => s.ladder && s.table === 'room' && s.rung === 2);
  const rung1 = rung2 && map.sinks.find((s) => s.ladder === rung2.ladder && s.rung === 1);
  const climb = (under) => {
    const v = base(), mem = newMemory(null);
    v.gold = rung2.gold * 4;
    for (const c of rung2.items) v.bag[c.id] = c.qty;
    for (const s of map.sinks) if (s.verb === 'shop_buy' || s.table === 'property') mem.bought.add(s.id);
    if (under) mem.bought.add(rung1.id);
    return nextAction({ v, map, mem }) || {};
  };
  check('C7 a rung over an unbought one is never asked', !!rung1 && climb(false).key !== 'build:' + rung2.id, climb(false));
  check('C7 (twin) the rung over a bought one is asked', !!rung1 && climb(true).key === 'build:' + rung2.id, climb(true));
  /* the shelf's gold-alone rungs (next-buy.js bagRows, dummyRows): bought the cheaper first, a day's spend kept back */
  const shelfHero = (gold, dummy) => {
    const v = base(), mem = newMemory(null);
    v.gold = gold;
    v.bagNext = { offer: 'bag.1', gold: 5000 };
    if (dummy) v.dummy = { hasHome: true, price: 150000, busy: false, skill: 'melee' };
    for (const s of map.sinks) if (s.verb === 'shop_buy' || s.table === 'property' || s.table === 'room') mem.bought.add(s.id);
    return nextAction({ v, map, mem }) || {};
  };
  check('C7 the bag\'s next rung is bought, the cheaper first', shelfHero(400000, true).key === 'bag:bag.1', shelfHero(400000, true));
  check('C7 the dummy\'s next skill is bought once the bag is', (() => { const v = base(), mem = newMemory(null); v.gold = 400000;
    v.dummy = { hasHome: true, price: 150000, busy: false, skill: 'melee' };
    for (const s of map.sinks) if (s.verb === 'shop_buy' || s.table === 'property' || s.table === 'room') mem.bought.add(s.id);
    const a = nextAction({ v, map, mem }) || {}; return a.type === 'dummy' && a.skill === 'melee' && a.price === 150000; })());
  check('C7 (twin) a purse under the day kept back buys no rung', shelfHero(5000 + PACE.keepGold * 10 - 1, false).key !== 'bag:bag.1');
  /* the Shop's armory (set/v0.3.9; next-buy.js weaponRows): the plain iron weapon of the hero's own way, once its Level and the purse allow */
  const armory = map.sinks.filter((s) => s.verb === 'shop_buy' && s.grants && SHOP_ARMORY.items.includes(s.grants[0]));
  const armed = (set, level, gold) => {
    const v = base(), mem = newMemory(null);
    v.worn = { weapon: set[0], ...(set[1] ? { shield: set[1] } : {}) };
    v.level = level; v.gold = gold;
    mem.way = { id: 'w', role: roleOfSet(set), keepsWeapon: (id) => set.includes(id) || sameFamily(set, id) };
    for (const s of map.sinks) if (s.verb === 'shop_buy' && !armory.includes(s)) mem.bought.add(s.id);
    return nextAction({ v, map, mem }) || {};
  };
  const sword = armory.find((s) => s.grants[0] === 'iron_sword');
  check('C7 every armory row is a sink the bot reads', armory.length === SHOP_ARMORY.items.length, armory.map((s) => s.id));
  check('C7 the armory\'s sword is bought by a sword hero at its Level', !!sword && armed(['practice_sword', 'practice_shield'], 10, sword.gold + 5000).key === 'buy:' + sword.id,
    armed(['practice_sword', 'practice_shield'], 10, sword.gold + 5000));
  check('C7 (twin) not under its Level', !!sword && armed(['practice_sword', 'practice_shield'], 9, sword.gold + 5000).type !== 'buy');
  check('C7 (twin) not a purse under the kept gold', !!sword && armed(['practice_sword', 'practice_shield'], 10, sword.gold + PACE.keepGold - 1).type !== 'buy');
  const grantOf = (a) => ((map.sinks.find((s) => s.id === a.offer) || { grants: [] }).grants[0]) || null;
  check('C7 a bow hero buys the longbow, never another way\'s weapon', !!sword && grantOf(armed(['practice_bow'], 10, sword.gold + 5000)) === 'longbow',
    armed(['practice_bow'], 10, sword.gold + 5000));
  check('C7 (twin) a staff hero buys no sword', !!sword && grantOf(armed(['practice_staff'], 10, sword.gold + 5000)) !== 'iron_sword');

  // ── C3 the journal ──
  const j = newJournal();
  const v0 = base(); v0.bag = { bones: 10, oak_plank: 1 };
  const v1 = base(); v1.bag = { bones: 2, oak_plank: 1, rat_tail: 8 };
  record(j, { hour: 1, hero: 'A', action: { type: 'hunt', ground: 'mill_cellar' }, answer: { ok: true }, before: holdingsOf(v0), after: { ...holdingsOf(v0), rat_tail: 8 } });
  check('C3 a rise is obtained by its action', j.obtained.rat_tail && j.obtained.rat_tail.via[0] === 'drop on mill_cellar', j.obtained.rat_tail);
  /* a company job spends a set of its inputs (the fuel run that burned bones here retired with the old Inner Flame skill, 2026-12-05) */
  record(j, { hour: 2, hero: 'A', action: { type: 'job', id: job1.id, trade: job1.trade }, answer: { ok: true }, before: { ...holdingsOf(v0), rat_tail: 8 }, after: holdingsOf(v1) });
  check('C3 a fall is used as its input', j.used.bones && j.used.bones.via[0] === job1.trade + ' input (' + job1.id + ')', j.used.bones);
  check('C3 (twin) an unchanged count is neither', !j.obtained.oak_plank && !j.used.oak_plank);
  const before = holdingsOf(v1);
  record(j, { hour: 3, hero: 'A', action: { type: 'buy', offer: 'supply.x', key: 'buy:supply.x' }, answer: { ok: false, error: 'not_listed', body: { ok: false, error: 'not_listed' } }, before, after: { ...before, junk: 5 } });
  check('C3 a refusal is quoted', j.refusals.some((r) => r.error === 'not_listed' && r.action === 'buy buy:supply.x'), j.refusals);
  check('C3 a refusal changes nothing', !j.obtained.junk && !j.sinks['supply.x']);
  record(j, { hour: 4, hero: 'A', action: { type: 'equip', map: { helmet: 'bronze_helm' } }, answer: { ok: true }, before, after: before, wornAfter: { helmet: 'bronze_helm' } });
  check('C3 a worn piece is used "worn"', j.used.bronze_helm && j.used.bronze_helm.via.includes('worn'));

  // ── C4 the report's verdicts ──
  const run = { journal: j, crew: [{ name: 'A', way: 'tank', uid: 'x' }], gameHours: 4, wallMs: 1 };
  j.samples.push({ hour: 4, hero: 'A', level: 3, xp: 0, skills: {}, gold: 1, staminaMin: 1 });
  /* a skill whose every try the server refused: Farming on a fixture map (the real skills are the four fought ones since the bench cut,
     and the fuel run this read before retired with the old Inner Flame skill, 2026-12-05) */
  const fmap = { ...map, skills: [...map.skills, { id: 'farming', name: 'Farming', cat: 'gather', cap: 99 }] };
  j.refusals.push({ hour: 4, hero: 'A', action: 'plant plant:' + firstCrop.id, error: 'unknown_activity' });
  const R = verdicts({ map: fmap, run, kills: {} });
  const doored = R.items.find((i) => i.paperDoor && !j.obtained[i.id] && !j.used[i.id]);
  check('C4 a door on paper never walked through is "never reached"', doored && doored.status === 'never reached', doored);
  check('C4 a dropped item is reached', R.items.find((i) => i.id === 'rat_tail').status !== 'never reached');
  const blocked = R.stalls.find((s) => s.kind === 'blocked' && s.skill === 'farming');
  check('C4 a skill whose every try was refused is a stall, with the server\'s word', blocked && /unknown_activity/.test(blocked.why), R.stalls);
  j.samples.push({ hour: 4, hero: 'A', level: 3, xp: 0, skills: { farming: 5 }, gold: 1, staminaMin: 1 });
  check('C4 (twin) a trained skill is no blocked stall', !verdicts({ map: fmap, run, kills: {} }).stalls.some((s) => s.kind === 'blocked' && s.skill === 'farming'));

  // ── C5 the company's jobs ──
  check('C5 the map reads the client\'s own job press', map.jobPress !== null && map.jobPress === jobPressOf(), map.jobPress);
  check('C5 (twin) a client with no press, or half of it, has none', jobPressOf({}) === null && jobPressOf({ startTradeJob() {} }) === null);
  check('C5 every job is a trades.js row with its trade and Level', map.jobs.every((r) => r.id && r.trade && Number.isInteger(r.req) && r.req >= 1), map.jobs.find((r) => !(r.trade && r.req >= 1)));
  const jv = (over) => { const v = base(); const mem = newMemory(null); v.gold = 200; jobReady(v, mem, over); return { v, mem }; };
  const dark = Object.create(map, { jobPress: { value: null } });
  {
    const { v, mem } = jv();
    const a = nextAction({ v, map, mem });
    check('C5 a job sends the server\'s own quote back', a && a.type === 'job' && a.id === job1.id && a.count === 3 && a.fee === 10 && a.minutes === 25, a);
  }
  {
    const { v, mem } = jv();
    check('C5 (twin) no job press: no job, and the rest is town work not wired', nextAction({ v, map: dark, mem }) === null && !wantsJobQuotes(v, dark, mem)
      && stallWhy({ v, map: dark, mem }).startsWith(TOWN_NOT_WIRED), stallWhy({ v, map: dark, mem }));
  }
  {
    const { v, mem } = jv();
    v.jobs = null;
    check('C5 (twin) no trade_jobs section: no job, and the stall says the server sends none', nextAction({ v, map, mem }) === null
      && /server sends no trade_jobs/.test(stallWhy({ v, map, mem })), stallWhy({ v, map, mem }));
  }
  { const { v, mem } = jv(); check('C5 with the press and the jobs a stall is no town-work line', !stallWhy({ v, map, mem }).startsWith(TOWN_NOT_WIRED)); }
  { const { v, mem } = jv({ ok: false, error: 'short' }); check('C5 (twin) a quote the server refused is never pressed', nextAction({ v, map, mem }) === null); }
  {
    const { v, mem } = jv();
    v.jobs.job = { id: 'x', recipe: job1.id };
    check('C5 (twin) a hero at a job starts no other', nextAction({ v, map, mem }) === null && !wantsJobQuotes(v, map, mem));
  }
  {
    /* a purse that would pay it, so only the party holds it back */
    const { v, mem } = jv();
    mem.focus = 'party';
    v.gold = PACE.keepGold + 10;
    for (const s of map.sinks) if (s.verb === 'shop_buy') mem.bought.add(s.id);
    check('C5 (twin) a party member waits for its party, never a job', nextAction({ v, map, mem }) === null && !wantsJobQuotes(v, map, mem));
  }
  {
    const { v, mem } = jv();
    mem.focus = 'combat';
    v.staminaMin = 0;
    check('C5 (twin) a hunter keeps its purse for the next hunt', nextAction({ v, map, mem }) === null);
    v.gold = PACE.keepGold + 10;
    for (const s of map.sinks) if (s.verb === 'shop_buy') mem.bought.add(s.id);
    const a = nextAction({ v, map, mem });
    check('C5 a hunter with its purse and its hunting spent works a job', a && a.type === 'job', a);
    check('C5 a spent hunter with no press is town work not wired', stallWhy({ v, map: dark, mem }).startsWith(TOWN_NOT_WIRED));
  }
  {
    const { v, mem } = jv();
    mem.focus = 'combat';
    const a = nextAction({ v, map, mem });
    check('C5 (twin) a hunter with stamina hunts first: the job rule is the last', a && a.type === 'hunt', a);
    check('C5 (twin) a hunter with stamina is never town work not wired', !stallWhy({ v, map: dark, mem }).startsWith(TOWN_NOT_WIRED));
  }
  /* the hands: the client's own functions on a stand-in session; every RPC they send is the fake's */
  const sent = [];
  const fake = (answers) => async (name, args) => {
    sent.push({ name, args });
    const body = answers[name] || { ok: true };
    return { kind: 'rpc', name, args, status: 200, ok: body.ok !== false, error: body.ok === false ? body.error : null, body };
  };
  const quoteRow = { id: job1.id, name: job1.name, trade: job1.trade, face: job1.output || 'copper_ore', band: job1.band, r_level: job1.req, inputs: {},
    quote: { ok: true, count: 4, fee: 12, spent_ms: 600000 } };
  const H = jobHands(fake({ hr_trade_job_quotes: { ok: true, at: '2026-11-29T00:00:00Z', recipes: [quoteRow] } }), 2);
  const st = await H.jobStart(job1.id, 3, 10);
  check('C5 the hands start a job as the client does (hr_trade_job_start, its own arguments)', sent.length === 1 && sent[0].name === 'hr_trade_job_start'
    && sent[0].args.p_slot === 2 && sent[0].args.p_recipe === job1.id && sent[0].args.p_count === 3 && sent[0].args.p_fee === 10
    && typeof sent[0].args.p_idem === 'string' && st.ok === true, sent);
  sent.length = 0;
  const bad = await H.jobStart('Not A Recipe', 3, 10);
  check('C5 (twin) a press the client refuses is never sent', sent.length === 0 && bad.ok === false && bad.error === 'bad_intent', { sent, bad });
  const en = await H.jobEnd(true);
  check('C5 the hands stop a job as the client does (hr_trade_job_end, early)', sent.length === 1 && sent[0].name === 'hr_trade_job_end' && sent[0].args.p_early === true && en.ok === true, sent);
  sent.length = 0;
  const list = await H.jobQuotes({ trade_jobs: { trades: {}, job: null }, state: {}, account: { gold: 500 } });
  const row = list.rows.find((r) => r.id === job1.id);
  check('C5 the hands read the Jobs list as the window does (hr_trade_job_quotes, its parse)', sent.length === 1 && sent[0].name === 'hr_trade_job_quotes'
    && sent[0].args.p_slot === 2 && row && row.quote && row.quote.ok === true && row.quote.count === 4 && row.quote.fee === 12, { sent, list });
  check('C5 (twin) a client with no press has no job hands', Object.keys(jobHands(fake({}), 2, {})).length === 0);
  /* the journal and the report */
  const out = job1.output || 'copper_ore';
  record(j, { hour: 5, hero: 'B', action: { type: 'job', id: job1.id, trade: job1.trade, key: 'job:' + job1.id }, answer: { ok: true }, before: {}, after: { [out]: 6 } });
  check('C5 a job\'s goods are made by its trade', j.obtained[out] && j.obtained[out].via.includes('made by ' + job1.trade + ' (' + job1.id + ')')
    && j.crafted[job1.id] && j.crafted[job1.id].times === 1, j.crafted[job1.id]);
  const sv = base();
  sv.staminaMin = 0;
  for (const [hour, hero] of [[5, 'A'], [5.5, 'A'], [6, 'B']]) stall(j, { hour, hero, why: TOWN_NOT_WIRED + ': the client has no company-jobs press', v: sv });
  stall(j, { hour: 6, hero: 'B', why: 'the brain found nothing sensible to do', v: sv });
  const R2 = verdicts({ map, run, kills: {} });
  const lines = reportText(R2).split('\n').filter((l) => l.includes('TOWN WORK NOT WIRED'));
  check('C5 the report says the one gap once, with its count', R2.townWork.stalls === 3 && lines.length === 1 && /\b3 rest/.test(lines[0]), { tw: R2.townWork, lines });
  check('C5 the gap is no stall of its own, and a real stall still is', !R2.stalls.some((x) => String(x.why).startsWith(TOWN_NOT_WIRED))
    && R2.stalls.some((x) => x.why === 'the brain found nothing sensible to do'), R2.stalls);
  check('C5 a job run is counted', R2.jobs.find((r) => r.id === job1.id).made === true && R2.summary.jobs.done >= 1, R2.summary.jobs);
  j.stalls = j.stalls.filter((x) => !String(x.why).startsWith(TOWN_NOT_WIRED));
  check('C5 (twin) with no such rest, no town-work line', !reportText(verdicts({ map, run, kills: {} })).includes('TOWN WORK NOT WIRED'));

  // ── C6 a run stops itself, with its report ──
  /* the bar is local-world's own (settleUp stops firing under it), and a lag AT it is stuck: the loop ran out of fires */
  const lw = readFileSync(new URL('../local-world.mjs', import.meta.url), 'utf8');
  check('C6 the stuck bar is tools/qa/local-world.mjs settleUp\'s own', lw.includes('if (lagMs < ' + STUCK_LAG_MS + ') break;'), STUCK_LAG_MS);
  const stuckAns = { fires: 401, lagMs: STUCK_LAG_MS, reasons: [{ refused: 'too_many_buys' }] };
  const s1 = stopWhy({ answer: stuckAns });
  check('C6 a wait that leaves an open hunt at the settle loop\'s bar stops the run as stuck, naming the reasons', s1 && s1.kind === 'stuck' && /too_many_buys/.test(s1.error), s1);
  check('C6 (twin) a wait that settled under the bar goes on', stopWhy({ answer: { fires: 9, lagMs: STUCK_LAG_MS - 1, reasons: [] } }) === null);
  const dayCap = { hero: 'Ptyhealer', code: 'too_many_buys', detail: { why: 'day', bought: { drink: 43201 } } };
  const s2 = stopWhy({ answer: { fires: 3, lagMs: 0 }, forfeits: [dayCap] });
  check('C6 a hunt forfeited on the store\'s day cap ends the run (the one server day is spent)', s2 && s2.kind === 'day' && /Ptyhealer/.test(s2.error), s2);
  check('C6 (twin) another cap or another code is a finding, not an end', stopWhy({ forfeits: [{ ...dayCap, detail: { why: 'call' } }, { hero: 'A', code: 'rate_limited', detail: { why: 'day' } }, { hero: 'B', code: 'server', detail: null }] }) === null);
  const s3 = stopWhy({ wallMs: 225 * 60000, wallBudgetMs: 225 * 60000 });
  check('C6 a spent wall budget ends the run', s3 && s3.kind === 'wall', s3);
  check('C6 (twin) under the budget, or with none, the run goes on', stopWhy({ wallMs: 224 * 60000, wallBudgetMs: 225 * 60000 }) === null && stopWhy({ wallMs: 9e9 }) === null);
  const s4 = stopWhy({ answer: stuckAns, forfeits: [dayCap], wallMs: 1, wallBudgetMs: 1 });
  check('C6 a stuck world is named before a planned end in the same step (it is the harness\'s fault)', s4 && s4.kind === 'stuck', s4);
  /* the report says which: a planned end is no harness failure */
  const endsAs = (st) => reportText(verdicts({ map, run: { ...run, stopped: { hour: 3, ...st } }, kills: {} })).split('\n').find((l) => /EARLY at 3 /.test(l)) || '';
  check('C6 the report reads a planned end as ENDED and a stuck world as STOPPED', /^ENDED EARLY/.test(endsAs(s3)) && /^STOPPED EARLY.*harness failure/.test(endsAs(s1)), [endsAs(s3), endsAs(s1)]);

  // ── C8 the late gold sinks ──
  const keepS = keepOf(map);
  const kb = keepS('big_bones');
  check('C8 a Material the hall builds with keeps what its biggest build asks (at least 50)', kb >= 50 && keepS('bones') >= 50, kb);
  check('C8 a pile with too little in Storage is planned Deposit', lootPlanOf({ bag: { big_bones: PILE }, storage: {} }, {}, keepS).big_bones === 'deposit');
  check('C8 a pile with Storage full enough is planned Sell', lootPlanOf({ bag: { big_bones: PILE }, storage: { big_bones: kb } }, {}, keepS).big_bones === 'sell');
  check('C8 (twin) under the pile, nothing', !('big_bones' in lootPlanOf({ bag: { big_bones: PILE - 1 - kb }, storage: { big_bones: kb } }, {}, keepS)));
  check('C8 (twin) a plan already set is not sent again', !('big_bones' in lootPlanOf({ bag: { big_bones: PILE }, storage: { big_bones: kb } }, { big_bones: 'sell' }, keepS)));
  check('C8 (twin) an imbuement part never sells', !('rake_tine' in lootPlanOf({ bag: { rake_tine: PILE * 5 }, storage: { rake_tine: PILE * 5 } }, {}, keepS)));
  const imEnv = (worn, _n, wearable = true) => ({ imbues: { fees: { fire_edge: 1234 }, wearable: { fire_edge: wearable }, worn } });
  const imV = (n) => ({ bag: n ? { imbue_fire_edge: n } : {}, storage: {} });
  const im1 = imbuesToApply(imEnv({}), imV(1));
  check('C8 a held, quoted, wearable imbuement goes on its slot at the quoted fee', im1.length === 1 && im1[0].slot === 'weapon' && im1[0].fee === 1234 && im1[0].imbue === 'fire_edge', im1);
  check('C8 (twin) none held, none put on', imbuesToApply(imEnv({}), imV(0)).length === 0);
  check('C8 (twin) a band it cannot wear, none put on', imbuesToApply(imEnv({}, 1, false), imV(1)).length === 0);
  check('C8 (twin) a worn one with hours left is kept; one nearly spent is renewed',
    imbuesToApply(imEnv({ weapon: { imbue: 'fire_edge', ms_left: 10 * 3600e3, band: 1 } }), imV(1)).length === 0
    && imbuesToApply(imEnv({ weapon: { imbue: 'fire_edge', ms_left: 60e3, band: 1 } }), imV(1)).length === 1);

  return fails;
}
