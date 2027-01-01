// ════════════════════════════════════════════════════════════════════════
// src/shell/away-party.js — THE WELCOME BACK CARD AS ONE RESULTS SCREEN (02-architecture.md 8b.2 item 5, 8b.4; Tyler 2026-12-07: "this is so
// hard to understand and read for a first glance", "I would like that to be an obvious 'hey here is what happened' thing").
//
// The return is ONE card with ONE press (windows/away.js): how long the player was away, its head ("Away 24 h", qa-mid-1211: never one hero's
// news); what ended and why, in sentences; a row a hero, what it is doing now and what the absence changed; the best find; then what to do next
// (Tyler 2026-12-20: "this is confusing"): a sentence and the one press, where Carry on sends each hero beside it.
// Everything else waits under Details. Each fact here is read only from what the server said (the away lines' facts, each a difference of two server answers,
// ./away-recap.js; the heroes' own sections). Pure: nothing here counts a number the server did not say.
//   resultsOf(list)            the table: { rows: [{ slot, key, name, from, to, gold }], total: { gold } | null }
//   heroesOf(list, nowOf)      the heroes' rows: [{ slot, key, name, said, nums }], what each is doing now in sentences, and its numbers
//   bestOf(list, piecesOf, useOf)  the best find of the absence over every hero (a Trait piece first, else what a hero can use, else what
//                              sells high), { id, piece, a, use } or null
//   endedLineOf(list, heroOf)  what ended and why: "Your party ran out of stamina.", a sentence a hero when they differ
//   freeLineOf(list, heroOf)   the line of the hero the one press is for, never one still busy; null when everyone is
//   shortOfGold(a, cs)         gold stopped this hero and there is still too little to go on
//   nextOf(list, heroOf)       what the player can do now: { text, rest, work } (`rest`: every free hero is out of stamina, `work`: the idle hero a job is for)
//   storeBillOf(list)          the gold the store took for supplies, two heroes or more (one hero's row says its own gold), and the hero
//                              whose bill is a real share of its coins (at least BILL_SHARE of them)
//   tallyPaidOf(list, heroOf)  Tamsin's pay while the player was away, once for the party: the tasks she paid and the gold summed (each hero's
//                              `tally` section's own pays, after its line's stamp)
//   bossLineOf(list, heroOf)   the world boss's Event Points, where a line's hunt was in his room
//   awayTalentOf(list, heroOf) ONE Talent line for the party: the heroes whose Auto-Allocate placed the Levels they gained, and the
//                              points still to spend (each hero's `talents` section: its points and spent)
// ════════════════════════════════════════════════════════════════════════
import { whole, gold } from '../render/format.js';
import { t } from '../render/player-text.js';
import { leftOf, talentsOf } from '../session/talent-sections.js';
import { huntOf, serverNowOf, staminaOf } from '../session/hunt-sections.js';
import { runFallWords } from '../hunt-view/summary-model.js';
import { sessionFloorOf } from '../hunt-view/summary-recorder.js';
import { goldOf } from '../session/item-sections.js';
import { trainingOf, quoteFor } from '../session/training-sections.js';
import { trainingOf as trainedBy } from '../data/training.js';
import { openJobOf, daySpent } from '../session/trade-sections.js';
import { skillName, itemName } from './widgets/bits.js';
import { spanWords } from './after-hunt.js';
import { ITEMS } from '../data/items.js';
import { tallyOf } from '../session/tally-sections.js';
import { towerWaits, towerOf } from '../session/tower-sections.js';
import { bossHuntOf, EVENT_OVER } from '../session/world-boss-sections.js';
import { tallyTask } from '../data/tally-tasks.js';
import { kindOf } from './bag-model.js';

/* THE SHORTEST STAMINA THE CARD CALLS A HUNT: under it a hero is out and rests (a return hours after the hunting day ended finds the heroes rested,
   ready again, which the card says plainly). */
export const READY_MS = 30 * 60 * 1000;
/* A hero's store bill is worth naming once it is a tenth of the coins it looted (8b.3 step 10: it picked the one hero whose bill was 30,069 of 102,161). */
export const BILL_SHARE = 0.1;

/* The away lines of hunts the card tells (not a town job's). The night after a hunt that ended itself (`idle`) is a hunt line too: its numbers
   were told when it ended, so it has no row in the table, but its end is what the headline says while no hero has news of the absence itself. */
const huntLines = (list) => (list || []).filter((a) => a && !a.work && a.facts);
const toldLines = (list) => huntLines(list).filter((a) => a.facts.idle !== true);
const int = (v) => (Number.isSafeInteger(v) ? v : null);

/** THE NUMBERS: one row a hero whose absence has numbers, in slot order, and the Total row once two or more hunted: the gold summed. No Levels
    summed (qa-mid-1211: "Party +20" stood in the Level column, a figure no hero has), and no Total over a climb: its reward and keys are not
    the ledger's, so the sum read as a loss. `heroOf(a)` answers the line's hero. Pure.
    @param {any[]} list
    @param {(a: any) => any} [heroOf] */
export function resultsOf(list, heroOf = () => null) {
  const rows = toldLines(list).map((a) => ({ slot: a.slot, key: a.key, name: a.facts.name || '', from: int(a.facts.lvFrom), to: int(a.facts.lvTo), gold: int(a.facts.gold) }))
    .sort((x, y) => x.slot - y.slot);
  if (rows.length < 2 || toldLines(list).some((a) => climbOf(a, heroOf(a)))) return { rows, total: null };
  const told = rows.filter((r) => r.gold !== null);
  return { rows, total: { gold: told.length ? told.reduce((n, r) => n + r.gold, 0) : null } };
}

/** THE CLIMB OF A LINE (play-test 2026-12-23: a first climb to Floor 69 paid 81,400 gp and three keys, and the card said "Supplies cost 784 gp more than the
    loot paid" and a loss for the party): the run of the line's own session as the hero's Tower section tells it, or null when it was no climb. Pure. */
export function climbOf(a, cs) {
  if (a && a.facts && a.facts.idle === true) return null;   // its floors and keys were told before the player left
  const tw = cs && a && typeof a.session === 'string' ? towerOf(cs) : null, run = tw && tw.last;
  return run && run.session === a.session.toLowerCase() ? { run, chest: tw.chest } : null;
}
/* Its Level, its floors, the gold its first landings paid and the keys it earned, one count a kind. */
function climbNums({ run, chest }, r) {
  const out = r && r.from !== null && r.to !== null && r.to > r.from ? [t('away.got_level', { level: r.to })] : [], keys = new Map();
  if (run.top !== null) out.push(t('away.got_climb', { from: whole(run.start), to: whole(run.top) }));
  if (run.firstGold > 0) out.push(t('away.got_climb_gold', { gold: gold(run.firstGold) }));
  for (const m of run.keys) {
    const k = chest ? chest.keys.find((x) => x.key === m.key) : null;
    const name = k ? k.name || itemName(k.item) : '';
    if (name) keys.set(name, (keys.get(name) || 0) + 1);
  }
  if (keys.size) out.push(t('away.got_climb_keys', { keys: [...keys].map(([item, n]) => t('tower.loot_item', { item, count: whole(n) })).join(', ') }));
  return out.join(' ');
}

/** THE HEROES, ONE ROW EACH, WHAT EACH IS DOING NOW (Tyler 2026-12-20, on the two tables this replaces: "this is confusing" over a Made column that
    held "6 h 27 m left" and an empty Trade XP). In slot order, hunters and workers alike: `said` one or two plain sentences, `nums` what the absence
    changed ("Reached Level 9 and earned 1,000 gp."), '' when nothing did. `nowOf(a)`: away-recap.js awayNowOf, the hunt's facts as the record says them now. Pure.
    A climb says its own numbers (climbOf). `more`: a job, a climb or a training session, which name and gold alone do not tell.
    @param {any[]} list
    @param {(a: any) => any} [nowOf]
    @param {(a: any) => any} [heroOf] */
export function heroesOf(list, nowOf = () => null, heroOf = () => null) {
  const told = new Map(resultsOf(list).rows.map((r) => [r.key, r]));
  const nums = (a) => { const c = a.work ? null : climbOf(a, heroOf(a)); return a.work ? '' : c ? climbNums(c, told.get(a.key)) : numsOf(a.facts, told.get(a.key), nowOf(a)); };
  /* a hero's further jobs (the Work Queue) are rows of their own under it, without the name again */
  const more = (a) => (a.work && Array.isArray(a.facts.jobs) ? a.facts.jobs.slice(1) : []).map((f, i) => ({ slot: a.slot, key: a.key + ':' + (i + 1), name: '', said: workSaid(f), nums: '', more: true }));
  return (list || []).filter((a) => a && a.facts).flatMap((a) => [{ slot: a.slot, key: a.key, name: a.facts.name || t('away.your_hero'),
    said: a.work ? workSaid(a.facts) : huntSaid(a.facts, nowOf(a), heroOf(a)), nums: nums(a), more: !!(a.work || a.facts.train || climbOf(a, heroOf(a))) }, ...more(a)]).sort((x, y) => x.slot - y.slot);
}

/* A job: its time left while it runs, else what it made and the trade XP (the server's result, ./away-work.js). */
function workSaid(f) {
  if (Number.isFinite(f.left)) return t('away.now_job', { job: f.job || '', time: spanWords(f.left) });
  const done = Number.isSafeInteger(f.made) && f.item && f.trade ? t('away.now_job_made', { job: f.job || '', made: f.of ? t('away.now_job_part', { made: whole(f.made), amount: whole(f.of) }) : whole(f.made), item: f.item, xp: whole(f.xp || 0), trade: f.trade })
    : f.ordered ? t('away.now_job_ordered', { job: f.job || '', goods: f.ordered }) : t('away.now_job_done', { job: f.job || '' });
  /* a trade Level the job reached is the news of the return (away-work.js tradeLevelUpOf) */
  return Number.isSafeInteger(f.tradeLevel) && f.trade ? done + ' ' + t('away.job_trade_level', { trade: f.trade, level: f.tradeLevel }) : done;
}
/* A hunt or a training session: still out, at the job the server sent the hero to when the stamina ended it (played 2026-12-23: "In town." over four
   heroes at work), or home (since when is its row's under Details). */
function huntSaid(f, now, cs) {
  if (!now) return '';
  if (!now.ended) return now.training ? t('away.now_training', { doing: f.place || '' }) : t('away.now_hunting', { ground: f.place || '' });
  const job = openJobOf(cs), left = job && !job.due ? job.endsAt - serverNowOf(cs) : 0;
  return job ? workSaid({ job: job.name, left: left > 0 && left }) : t('away.now_town');
}
/* WHAT THE ABSENCE CHANGED, A SENTENCE OF TWO NUMBERS AT MOST (DESIGN_STANDARDS §3 "One headline, one next step"): the Level reached and the gold the
   purse kept, or the skill the yard trained (its XP while no level came). A Level that held is no news. */
function numsOf(f, r, now = null) {
  if (!r) return '';
  /* the Level the record holds now, past the card's own (a settle after the card came up; playtest loop 21: 11 here beside a panel at 12) */
  const to = now && int(now.level) !== null && r.to !== null ? now.level : r.to;
  const tr = f.train, level = r.from !== null && to !== null && to !== r.from ? to : null, up = level !== null && to > r.from, out = [];
  if (up && r.gold > 0) out.push(t('away.got_level_gold', { level, gold: gold(r.gold) }));
  else {
    if (level !== null) out.push(t(up ? 'away.got_level' : 'away.got_level_lost', { level }));
    /* the yard that took over billed the same purse: its fee is named, not said as supplies (the 129,127 gp of a hunt then the yard) */
    const fee = Number.isSafeInteger(f.yard) && f.yard > 0 ? f.yard : 0;
    const hunt = r.gold + fee;
    if (hunt) out.push(t(hunt > 0 ? 'away.got_gold' : 'away.got_gold_lost', { gold: gold(Math.abs(hunt)) }));
    if (fee) out.push(t('away.got_gold_yard', { fee: gold(fee) }));
  }
  if (tr && !out.length) {
    if (tr.to > tr.from) out.push(t('away.got_skill', { skill: skillName(tr.skill), level: tr.to }));
    else if (tr.xp > 0) out.push(t('away.got_skill_xp', { xp: whole(tr.xp), skill: skillName(tr.skill) }));
  }
  return out.join(' ');
}
/** Gold with its sign: "+1,000 gp", "−200 gp". */
export const goldWords = (v) => (v < 0 ? '−' : '+') + gold(Math.abs(v));

/* A Trait piece outranks any plain item: the higher rarity, then the more Trait ranks (piece-sections.js RARITIES) */
const RARITY_RANK = Object.freeze({ rare: 1, very_rare: 2, hearthforged: 3, signature: 4 });
const pieceWorth = (p) => (RARITY_RANK[p.rarity] || 0) * 1000 + (p.traits || []).reduce((n, tr) => n + tr.rank, 0);

/* What a hero can do with a plain find, best first (../loot-for.js lootFor's verdicts), and a valuable that sells high (the bag's Valuables:
   bag-model.js kindOf 'rare', a drop kept from every bulk sale) after them */
const USE_RANK = Object.freeze({ upgrade: 0, sidegrade: 1, later: 2 });
const SELLS_HIGH = 3;

/** THE BEST FIND of the absence, with the line of the hero who found it: { id, piece, a, use } or null. A Trait piece the absence found leads
    (blind newcomer audit v0.3.10: a Rare never reached "Best find", a stack of Iron Ore did), the rarest with the most Trait ranks;
    `piecesOf(a)` answers a line's pieces (session/piece-sections.js piecesFoundIn). With none and `useOf` given (../loot-for.js lootFor over
    the account's heroes: { verdict, name } or null), the find a hero can use (an upgrade first, then a sidegrade, then one it grows into),
    else a valuable that sells high, the dearest of its rank, each line's finds (`finds`, best first) read; else NO line (blind playthrough
    2026-12-13, C1-F6, C2-F12: "Best find: Bronze Platebody" when every hero wore one). Without `useOf`, each hero's own best (its line's
    `best`), the dearest at its book value. Pure.
    @param {any[]} list
    @param {(a: any) => any[]} [piecesOf]
    @param {((id: string) => any)|null} [useOf] */
export function bestOf(list, piecesOf = () => [], useOf = null) {
  const lines = toldLines(list);
  let top = null;
  for (const a of lines) for (const p of piecesOf(a) || []) if (top === null || pieceWorth(p) > pieceWorth(top.piece)) top = { id: p.base, piece: p, a };
  if (top) return top;
  const worth = (id) => (ITEMS[id] && Number.isFinite(ITEMS[id].v) ? ITEMS[id].v : 0);
  if (typeof useOf === 'function') {
    let rank = Infinity;
    for (const a of lines) {
      for (const id of Array.isArray(a.facts.finds) ? a.facts.finds : a.facts.best ? [a.facts.best] : []) {
        if (typeof id !== 'string' || !id) continue;
        const use = useOf(id) || null;
        /* a sealed cache leads the plain finds: it waits for an Open in town (blind player 2026-12-20: the card never named the barrel) */
        const r = ITEMS[id] && ITEMS[id].type === 'cache' ? -1 : use && Object.hasOwn(USE_RANK, use.verdict) ? USE_RANK[use.verdict] : kindOf(id) === 'rare' ? SELLS_HIGH : null;
        if (r === null || r > rank || (r === rank && worth(id) <= worth(top.id))) continue;
        rank = r;
        top = { id, piece: null, a, use: r === SELLS_HIGH || r < 0 ? null : use };
      }
    }
    return top;
  }
  for (const a of lines) {
    const id = a.facts.best;
    if (typeof id === 'string' && id && (top === null || worth(id) > worth(top.id))) top = { id, piece: null, a };
  }
  return top;
}

/* A hero's hunt as the card sees it: 'hunting' while that same hunt runs, else the server's end reason, else null (another hunt, none). A hunt whose
   hero died before the yard took over is told by the death. */
function stateOf(a, cs) {
  const h = cs ? huntOf(cs) : null;
  if (!h || h.sessionId !== a.session) return null;
  if (a.facts.tookOver && a.facts.deathSession) return 'died';
  return h.ended ? (typeof h.endReason === 'string' && h.endReason ? h.endReason : 'ended') : 'hunting';
}
/* The reasons a headline names in its own words; any other end reads as the hunt that ended. */
const SAID = Object.freeze(['hunting', 'stamina', 'hours', 'died', 'heals_out', 'ammo_out', 'runes_out', 'gold_out', 'bag_full', 'outgrown', EVENT_OVER]);
/* ...and a training session's, which is no hunt (Tyler 2026-11-16; "Pellow ran out of gold for supplies" was said of a hero at the yard). */
const YARD_SAID = Object.freeze(['hunting', 'hours', 'gold_out', 'target_level', 'gold_reserve']);

/** Does this line's hero train, by the session the record holds now? */
const trains = (a, cs) => { const h = cs ? huntOf(cs) : null; return !!h && h.sessionId === a.session && !!trainedBy(h.huntId); };

/* The sentence for the heroes of `lines`, who all read `state`. THE GOLD RESERVE IS NAMED WHERE IT STOPPED THEM (2026-12-20: "ran out of gold for
   supplies" in the head, "gold reserve reached (300 gp)" under it, two answers to one question): one sentence says both, the reserve the server's
   (summary-recorder.js sessionFloorOf); none set or none said reads as not enough gold. The yard
   bills no supplies, so no reserve holds it back (hr_training_hour): its gold_out is the next hour's fee, more than the purse. */
function saidOf(lines, state, heroOf) {
  const one = lines.length === 1, yard = state !== 'died' && lines.every((a) => trains(a, heroOf(a)));
  const key = (yard ? YARD_SAID : SAID).includes(state) ? state : 'ended';
  const floors = key === 'gold_out' && !yard ? lines.map((a) => sessionFloorOf(heroOf(a), a.session)) : [];
  const kept = floors.length > 0 && floors.every((n) => n !== null && n > 0);
  return t('away.lead_' + (yard ? 'yard_' : '') + (kept ? 'gold_kept' : key) + (one ? '_one' : '_party'),
    Object.assign(one ? { name: lines[0].facts.name || t('away.your_hero') } : {}, kept && one ? { gold: gold(floors[0]) } : {}));
}

/**
 * WHAT ENDED AND WHY under the card's "Away 24 h", in sentences: one for the party when its hunts share the reason, else one a hero whose hunt
 * ended (a hero still out is said on its own row), the dead first. '' when no hunt is told (a town job is its own row: qa-mid-1211). Pure.
 * `heroOf(a)` answers the line's hero (its CharacterSession).
 */
export function endedLineOf(list, heroOf) {
  /* a hero that died and was sent back hunts now, so its state says nothing of the death (review 2026-12-31: "Your party is still hunting." over a hero that had died twice) */
  const back = toldLines(list).filter((a) => a.facts.cameBack), said = endsOf(list, heroOf);
  if (!back.length) return said;
  const name = back.map((a) => a.facts.name || t('away.your_hero')).join(', ');
  const on = toldLines(list).every((a) => stateOf(a, heroOf(a)) === 'hunting'), times = back.length === 1 ? back[0].facts.falls : 1;
  if (times > 1) return t('away.lead_died_times', { name, n: whole(times) }) + ' ' + (on ? t('away.lead_party_on') : said);
  return on ? t('away.lead_died_rest', { name }) : t('away.lead_died_one', { name }) + ' ' + said;
}
function endsOf(list, heroOf) {
  /* AN END TOLD BEFORE THE PLAYER LEFT leads no return with news of its own (played through 2026-12-24: "Brannoc: Knocked out, no XP lost", ten hours old, over three jobs done) */
  const fresh = toldLines(list), hunts = fresh.length || (list || []).some((a) => a && a.work) ? fresh : huntLines(list);
  if (!hunts.length) return '';
  const states = hunts.map((a) => stateOf(a, heroOf(a))), kinds = hunts.map((a) => trains(a, heroOf(a)));
  const shared = states.every((s) => s === states[0]) && kinds.every((k) => k === kinds[0]);
  /* A DEATH IS NEVER HIDDEN by a mixed party (critic audit 2026-12-11 P1: a Bold death read "8 | +86 gp" while three hunted on): the dead by name */
  const named = (a) => a.facts.name || t('away.your_hero');
  const died = hunts.filter((a, i) => states[i] === 'died');
  /* A RUN KILLS NOBODY (beta audit 2026-12-18: "Your heroes died" over a Burning Tower fall that took no XP): the run's own words for its fall */
  const fellOf = (a) => runFallWords(huntOf(heroOf(a)).huntId);
  const dead = died.filter((a) => !fellOf(a));
  if (died.length && !dead.length) return (!shared || hunts.length === 1 ? died.map(named).join(', ') + ': ' : '') + fellOf(died[0]).own;
  /* a new account's first night in town: its last hunt ended by design before the page was shut, and said nothing of why the night earned nothing */
  if (shared && !fresh.length && states[0] === 'outgrown') return t(hunts.length === 1 ? 'away.lead_town_one' : 'away.lead_town_party', { name: named(hunts[0]) });
  if (shared && dead.length === died.length) return saidOf(hunts, states[0], heroOf);
  /* the mates sent home with the one that ran out are out of stamina too (reviewed 2026-12-30: "Sol ran out of stamina" over a party of four, all at none) */
  if (!died.length && states.includes('stamina') && states.every((s) => s !== null && (s === 'stamina' || !SAID.includes(s))) && hunts.every((a) => { const st = staminaOf(heroOf(a)); return !!st && st.shownMs < READY_MS; })) return t('away.lead_stamina_party');
  const names = dead.map(named).join(', ');
  const out = dead.length ? [t(states.includes('hunting') ? 'away.lead_died_rest' : 'away.lead_died_one', { name: names })] : [];
  /* beside a death, an end with no words of its own (the mates it sent home) adds nothing */
  hunts.forEach((a, i) => { if (states[i] !== null && states[i] !== 'hunting' && states[i] !== 'died' && !(dead.length && !SAID.includes(states[i]))) out.push(saidOf([a], states[i], heroOf)); });
  return Array.from(new Set(out)).join(' ');   // one event's end is said once, however many it sent home
}

/* GOLD THAT STOPPED A HERO AND IS STILL SHORT: the purse holds less than the yard's next hour (the server's fee), or over
   the reserve less than a handful of the store's food. A hero sent back then stops again at once, so the next step is the gold. Display only. */
const HANDFUL_GP = 100;
/** Has this hero the stamina for a hunt worth the trip (READY_MS)? */
export const rested = (cs) => { const st = staminaOf(cs); return !!st && st.shownMs >= READY_MS; };
/* The yard's next hour for this line's hero (the server's quote for the skill it trained), or null. */
const yardFeeOf = (a, cs) => { const q = trains(a, cs) ? quoteFor(trainingOf(cs), trainedBy(huntOf(cs).huntId).skill) : null; return q ? q.feeH : null; };
export function shortOfGold(a, cs) {
  if (!a || a.work || stateOf(a, cs) !== 'gold_out') return false;
  const purse = goldOf(cs), fee = yardFeeOf(a, cs);
  if (purse === null) return false;
  return trains(a, cs) ? fee !== null && purse < fee : purse - (sessionFloorOf(cs, a.session) || 0) < HANDFUL_GP;
}

/** THE HERO THE ONE PRESS IS FOR: the first whose hunt, training or job has ended, never one still busy (the press read "Stop or change it" on a job
    that was going well) nor one at the job its hunt's end sent it to; null when everyone is busy. Pure. */
export function freeLineOf(list, heroOf) {
  const free = (list || []).filter((a) => a && a.facts && !openJobOf(heroOf(a)) && (a.work ? !a.still : stateOf(a, heroOf(a)) !== 'hunting' && !(trains(a, heroOf(a)) && !huntOf(heroOf(a)).ended)));
  return free.find((a) => !a.work) || free[0] || null;
}

/** Does Tamsin owe any hero of these lines for a finished task, with a pay left today (its `tally` section)? Pure. */
export function owedOf(list, heroOf) {
  return (list || []).some((a) => { const y = tallyOf(heroOf(a)); return !!y && y.paidToday < y.perDay && y.held.some((h) => h.done === true); });
}

/**
 * WHAT THE PLAYER CAN DO NOW, in a sentence or two over the one press. From each hero's own stamina section (hunt-sections.js staminaOf: the
 * server's pool, at its rest step for a hero in town): everyone busy, nothing to do, or `need`, the first row of Needs You (../needs-you.js) in its
 * own words, where one stands folded under Details (played 2026-12-23: "Nothing needs you yet" over four heroes with better gear in their bags); every free hero out (under READY_MS) resting, when the
 * last is full; every free hero able, the stamina the first runs out of; some of each, how many can go; and the gold first where that stopped
 * the hero the press is for (shortOfGold). `idle`: the account's heroes standing in town with no job ({ slot, name }): the first is `work`, the hero
 * the press finds a job for, while the stamina is out or the card would say everyone is busy (playtest loop 8: the press only closed the card over
 * four idle heroes). `gear`: `need` is better gear in the heroes' bags, which goes before the Burning Tower (played 2026-12-29: See the Tower over four Rares nobody wore).
 * `tower`: a hunting hero the Burning Tower waits for. { text, rest, work?, tower?, gear? } or null with nothing to say. Pure.
 */
export function nextOf(list, heroOf, idle = [], need = '', gear = false) {
  const lines = (list || []).filter((a) => a && a.facts);
  if (!lines.length) return null;
  const lead = freeLineOf(lines, heroOf);
  /* a hero its hunt's end sent to work is no hunter here */
  const hunters = huntLines(lines).map((a) => ({ a, cs: heroOf(a) })).filter((x) => x.cs && staminaOf(x.cs) && !openJobOf(x.cs));
  const st = (x) => staminaOf(x.cs), named = (x) => x.a.facts.name || t('away.your_hero');
  if (!lead) {
    /* her pay waits in town (playtest loops 4 and 5: "Nothing needs you yet" over 18,800 gp) */
    if (owedOf(hunters.map((x) => x.a), heroOf)) return { text: t('away.next_tally'), rest: false };
    const out = hunters.filter((x) => !trains(x.a, x.cs));
    if (!out.length && idle.length) return { text: t('away.next_job', { name: idle[0].name }), rest: false, work: idle[0].slot };
    /* ...and the Tower's first climb, its press the Tower (playtest loop 9) */
    const climber = gear && need ? null : out.find((x) => towerWaits(x.cs));
    if (climber) return { text: t('away.next_tower'), rest: false, tower: climber.a.slot };
    const time = out.length ? spanWords(Math.min(...out.map((x) => st(x).shownMs))) : '';
    if (need) return { text: time ? need + ' ' + t('away.next_more', { time }) : need, rest: false, ...(gear ? { gear } : {}) };
    return { text: time ? t('away.next_hunting', { time }) : t('away.next_busy'), rest: false };
  }
  /* no Work Time left and stamina to hunt: Hunts, never a job the server refuses (played 2026-12-24: Choose New Job over 0m, four heroes with 11 hours of stamina) */
  if (lead.work && daySpent(heroOf(lead), serverNowOf(heroOf(lead)))) {
    const able = lines.map(heroOf).filter((cs) => cs && staminaOf(cs) && !openJobOf(cs) && !(huntOf(cs) && !huntOf(cs).ended) && staminaOf(cs).shownMs >= READY_MS);
    if (able.length) return { text: t('away.next_ready', { time: spanWords(Math.min(...able.map((cs) => staminaOf(cs).shownMs))) }), rest: false, hunts: able[0].slot };
  }
  if (lead.work) return { text: t('away.next_job', { name: lead.facts.name || t('away.your_hero') }), rest: false };
  const heroes = hunters.filter((x) => stateOf(x.a, x.cs) !== 'hunting' && !(trains(x.a, x.cs) && !huntOf(x.cs).ended));
  if (!heroes.length) return null;
  const out = heroes.filter((x) => st(x).shownMs < READY_MS), one = heroes.length === 1;
  if (out.length === heroes.length) {
    const full = Math.max(...out.map((x) => (Number.isFinite(st(x).capMs) ? Math.max(0, st(x).capMs - st(x).shownMs) : 0)));
    const text = full > 0 ? t('away.next_rest', { time: spanWords(full) }) : t('away.next_rest_now');
    return idle.length ? { text: text + ' ' + t('away.next_rest_work'), rest: true, work: idle[0].slot } : { text, rest: true };
  }
  const time = spanWords(Math.min(...heroes.map((x) => st(x).shownMs)));
  const ready = out.length ? t('away.next_some', { n: heroes.length - out.length, count: heroes.length })
    : one ? t('away.next_ready_one', { name: named(heroes[0]), time }) : t('away.next_ready', { time });
  const cs = heroOf(lead);
  if (!shortOfGold(lead, cs)) return { text: ready, rest: false };
  /* the yard's price and the purse are the whole reason (Tyler's card: 1,500 gp an hour over 1,038) */
  if (trains(lead, cs) && rested(cs)) return { text: t('away.next_earn', { fee: gold(yardFeeOf(lead, cs)), gold: gold(goldOf(cs)) }), rest: false };
  return { text: ready + ' ' + t('away.next_sell'), rest: false };
}

/**
 * THE WORLD BOSS'S POINTS, for a card that tells a hunt in his room (played 2026-12-23: 11 h 37 min against him read "All heroes together: −52,876 gp"
 * and not a word of the points it paid): the account's points in his window and whether a reward waits, the server's section. '' with no such hunt. Pure.
 */
export function bossLineOf(list, heroOf) {
  const b = huntLines(list).map((a) => bossHuntOf(heroOf(a), a.session)).find(Boolean);
  return b ? t(b.due > 0 ? 'away.boss_ready' : 'away.boss_points', { n: whole(b.total) }) : '';
}

/**
 * TAMSIN PAID WHILE YOU WERE AWAY (Tyler 2026-12-07: "I took the ratking tallies yesterday... I never saw that they were completed"; the ledger
 * held four tally_pay rows of 4,700 gp). Each hero's `tally` section lists the server's pays of the last day (tally-sections.js `recent`); the
 * ones at or after that hero's line's stamp (`a.at`, the server's clock) are the absence's. Every task she paid, once, and the gold summed over
 * the party; '' when she paid nothing. Pure.
 */
export function tallyPaidOf(list, heroOf) {
  const seen = new Set(), tasks = [];
  let paid = 0;
  for (const a of (list || []).filter((x) => x && Number.isFinite(x.at))) {
    const tl = tallyOf(heroOf(a));
    for (const r of tl ? tl.recent : []) {
      const at = r.at ? Date.parse(r.at) : NaN;
      if (!Number.isFinite(at) || at < a.at || seen.has(r.claim)) continue;
      seen.add(r.claim);
      paid += r.gold;
      const name = (tallyTask(r.task) || { label: r.task }).label;
      if (!tasks.includes(name)) tasks.push(name);
    }
  }
  return tasks.length ? t('away.card_tally', { tasks: tasks.join(', '), gold: '+' + gold(paid) }) : '';
}

/**
 * THE STORE BILL ROW: the gold the store took for food, drink, runes and shot while the player was away, summed over the heroes whose line says
 * it (`paid`, two server answers). Two heroes or more: one hero's row is its own. The hero with the largest bill is named when that bill is at
 * least BILL_SHARE of its coins, as its share of the sum ("Mirela's share 33,733 gp": qa-mid-1211, "· Mirela 32,541 gp" never said it was part
 * of the first figure). '' when nothing was bought.
 */
export function storeBillOf(list) {
  const told = toldLines(list);
  if (told.length < 2) return '';
  const paid = told.filter((a) => Number.isSafeInteger(a.facts.paid) && a.facts.paid > 0);
  const total = paid.reduce((n, a) => n + a.facts.paid, 0);
  if (!total) return '';
  const top = paid.reduce((b, a) => (!b || a.facts.paid > b.facts.paid ? a : b), null);
  const share = paid.length > 1 && top.facts.name && Number.isSafeInteger(top.facts.looted) && top.facts.paid >= BILL_SHARE * top.facts.looted;
  return t('away.card_bill', { gold: gold(total) }) + (share ? ' (' + t('away.card_bill_share', { name: top.facts.name, gold: gold(top.facts.paid) }) + ')' : '');
}

/**
 * ONE TALENT LINE FOR THE PARTY (8b.4: "A party Level gives one Talent line for the party, not one toast a hero"). Two parts, each shown only
 * when true: the heroes whose Auto-Allocate was on while they gained Levels, and the points still to spend over the heroes (the server's). Answers { text, slot } (slot: the first hero it names, whose Talents the press opens) or null.
 */
export function awayTalentOf(list, heroOf) {
  const auto = [], left = [];
  for (const a of toldLines(list)) {
    const cs = heroOf(a), tl = cs ? talentsOf(cs) : null, n = tl ? leftOf(tl) : 0;
    if (!tl) continue;
    const gained = Number.isSafeInteger(a.facts.lvFrom) && Number.isSafeInteger(a.facts.lvTo) && a.facts.lvTo > a.facts.lvFrom;
    /* Auto-Allocate leaves one point for a Vow: it is the second part's alone */
    if (gained && tl.auto && n < a.facts.lvTo - a.facts.lvFrom) auto.push(a);
    if (n) left.push({ a, n });
  }
  if (!auto.length && !left.length) return null;
  const points = left.reduce((n, x) => n + x.n, 0);
  const parts = [auto.length ? (auto.length === 1 && auto[0].facts.name ? t('away.card_talent_auto_one', { name: auto[0].facts.name }) : t('away.card_talent_auto', { count: auto.length })) : '',
    points ? t('away.card_talent_left', { count: points, n: whole(points) }) : ''].filter(Boolean);
  return { text: t('away.card_talent', { what: parts.join(', ') }), slot: (left.length ? left[0].a : auto[0]).slot };
}
