// ════════════════════════════════════════════════════════════════════════
// src/shell/job-words.js — WHAT A JOB STOPS, AND WHAT STOPS A JOB, IN WORDS (docs/design/redesign/09-crafting.md 4.17).
//
// The server lets a hero at a job do nothing else (1073 hr_trade_job_busy: a hunt, a party's start and a fuel run are raised HRJ01), and
// starts no job for a hero that hunts or works in town (hr_trade_job_start `busy`). Every press either refusal would meet is off BEFORE
// it, from the server's own sections, and says why here; a press from a screen behind the server reads the same words as a refusal.
//   jobBlock(cs, shown)      why this hero can't go anywhere: its job, or ''; by name when another hero is on screen
//   partyJobBlock(cs, peers) the same for a party's start: this hero, else the own hero in its party that is at a job, by name
//   partyYardBlock(cs, peers) the same for a climb's or a descent's door: the own heroes beside it that train, by name
//   jobHolders(cs, peers, party) the own heroes whose jobs hold that press, this one first: Hunts' one press stops them
//   leaderJobHolds(cs, peers, block) a door's off line is a member's party at a job: Leave party stands beside it
//   pressJobBlock(cs, peers, party)  the one a press meets: a party's start partyJobBlock's, a press that walks this hero alone jobBlock's
//   jobHoldWords(cs)         what a job costs this hero before it starts: it can't hunt, nor can its party; or ''
//   startJobBlock(cs)        why this hero can start no job: it hunts, trains, fuels the Great Hearth, or ''
//   shutWords(cs, r)         why a Jobs row is shut, in the server's own numbers; shortOf the material it lacks, with where to get it
//   jobRefusal(r, cs)        a refused press's words, or null (the shared table then says it)
//   shortfallWords(r)        why a settled job made fewer than its count, from the server's result: '2 failed', '2 not started', or ''
//   tookWords / backWords    what a job took, and handed back, by place
//   madeWords(cs, item, n)   the goods a job made with their Shop value
// Pure: reads the sections and the rows; decides and sends nothing.
// ════════════════════════════════════════════════════════════════════════
import { openJobOf } from '../session/trade-sections.js';
import { huntOf } from '../session/hunt-sections.js';
import { nameOf, goldOf, bagOf, shopOf } from '../session/item-sections.js';
import { startGold } from '../session/job-quotes.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { TRADES } from '../data/trades.js';
import { DANGER_GROUNDS, GEAR_STEPS } from '../data/danger.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { REFUSAL_WORDS } from '../data/refusal-words.js';
import { whole, gold, hoursWords, listWords } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemName, itemNameFor } from './widgets/bits.js';
import { wherePlaces } from './item-lore.js';
/* an imbuement's job says what it will do (work-jobs.js reads a job's words here) */
export { imbueJobLine } from './imbue-words.js';
import { dropHuntsOf } from './hunt-ground-facts.js';
import { busyWords, outHunting, trainsNow } from './training-words.js';

const tradeName = (id) => (TRADES[id] && TRADES[id].name) || id;

/** The goods a job made, by name, with what the Shop pays for all of them: "Cooked Shrimp (41,756 gp)". The same ten hours made 20,878 Shrimp for one hero and
    149 Logs for another, and the counts alone read as if the second did almost nothing (played through 2026-12-24). No value on a good the Shop does not buy. */
export function madeWords(cs, item, n) {
  const shop = shopOf(cs), bid = shop ? shop.bids.get(item) : null, name = itemNameFor(item, n);
  return bid > 0 && n > 0 ? name + ' (' + gold(bid * n) + ')' : name;
}

/** WHY A JOB MADE FEWER THAN ITS COUNT (played 2026-11-28: 'Turnip Juice 16 for 1,808 gp' gave 14 and said nothing). The quote's count is the
    sets the job works; under 1000 yield a miss loses its set (1063 hr_trade_roll, 09 section 6), and a stop or the day's end leaves sets
    unstarted, which the server hands back with their fee (1073 hr_trade_job_close). Both from the server's result (job-quotes.js lastOf):
    failed = attempts less the sets made (the result's `sets`: a meal set lands an hour of goods, 1110-meal-set-makes-a-kit.sql, so the goods
    are not the sets; a result before it has no `sets` and one good a set), not started = its refunded sets. '' when the job made its count. */
export function shortfallWords(r) {
  if (!r) return '';
  const n = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
  const made = Number.isSafeInteger(r.sets) ? n(r.sets) : n(r.plain) + n(r.fine) + n(r.master);
  const failed = Math.max(0, n(r.attempts) - made), unstarted = n(r.refunded);
  const words = listWords([failed ? t('work.job_failed', { n: whole(failed) }) : '', unstarted ? t('work.job_unstarted', { n: whole(unstarted) }) : '']
    .filter(Boolean));
  return words.charAt(0).toUpperCase() + words.slice(1);   // a sentence of its own: "1 failed." opens on its number, "Falhas: 1." on a word
}

const pos =(v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);

/** WHAT A JOB TOOK, AND FROM WHERE (1192-job-took-from.sql): the server's take by place (placesOf), "Used 146 Raw Shrimp from Storage";
    '' when it took nothing or the server did not say. Pure. */
export function tookWords(took) {
  if (!took) return '';
  const bag = took.bag || {}, sto = took.storage || {};
  const parts = [...new Set([...Object.keys(bag), ...Object.keys(sto)])].sort().flatMap((id) => {
    const b = pos(bag[id]), s = pos(sto[id]), n = b + s;
    if (!n) return [];
    const item = itemNameFor(id, n);
    return [b && s ? t('work.job_used_split', { n: whole(n), item, bag: whole(b), storage: whole(s) })
      : t('work.job_used_from', { n: whole(n), item, from: t(b ? 'work.job_from_bag' : 'work.job_from_storage') })];
  });
  return parts.length ? t('work.job_used', { list: listWords(parts, parts.length) }) : '';
}

/** WHAT A SETTLE HANDED BACK, AND WHERE (1192): a stop's sets go back to Storage whatever place they came from, "146 Raw Shrimp back in
    Storage"; '' for none. Pure. */
export function backWords(back) {
  const m = (back && back.storage) || {};
  const parts = Object.keys(m).sort().filter((id) => pos(m[id])).map((id) => t('work.job_back_item', { n: whole(m[id]), item: itemNameFor(id, m[id]) }));
  return parts.length ? t('work.job_back', { list: listWords(parts, parts.length) }) : '';
}

/** A job stopped before it worked a single set (play gate 0e9ad42 F6: "Last job: 0 Turnip · +0 Farming XP · 143 not started"): its name and
    that the fee came back, from the server's result. '' when the job worked any set (shortfallWords and the made line say the rest). */
export function nothingMadeWords(r) {
  if (!r) return '';
  const n = (v) => (Number.isSafeInteger(v) && v > 0 ? v : 0);
  if (n(r.attempts) || n(r.plain) || n(r.fine) || n(r.master) || n(r.xp)) return '';
  /* the fee is said back only when the server's settle paid one back (`fee_refund`, 1365): a free job had none (critic iron-play P1-7) */
  return t(n(r.feeBack) ? 'work.job_last_none' : 'work.job_last_none_bare', { name: r.name });
}

/** Why this hero can't hunt, train or fuel the Great Hearth now: the job the server says it works. '' when it works none. `shown`: the hero on
    screen, when the window speaks for another (hunt-scratch.js leadCtx: "Your job" on Pell's page was Hildemar's, 2026-12-23), who is then named. */
export function jobBlock(cs, shown = cs) {
  const job = openJobOf(cs);
  if (job && shown !== cs) return memberJobWords(cs, job);
  return job ? t(job.due ? 'work.block_job_done' : 'work.block_job', { name: job.name }) : '';
}

const memberJobWords = (h, job) => t(job.due ? 'work.block_member_done' : 'work.block_member', { who: nameOf(h) || t('away.your_hero'), name: job.name });

/** The own heroes at a job that hold a press, this one first: every own seat of its party for a party's start (`party`), else this hero alone. Pure. */
export function jobHolders(cs, peers, party) {
  const mine = party ? partyMembershipOf(cs) : null;
  const beside = mine ? (peers || []).filter((p) => p !== cs && (partyMembershipOf(p) || {}).id === mine.id) : [];
  return [cs, ...beside].filter((h) => openJobOf(h));
}

/** The same for a party's start: this hero's job, else the job of the own hero beside it (another account's is the server's to say); a leader
    held by two or more reads all their names. `shown`: jobBlock's. */
export function partyJobBlock(cs, peers, shown = cs) {
  const mine = partyMembershipOf(cs), held = jobHolders(cs, peers, true), who = (h) => nameOf(h) || t('away.your_hero');
  if (mine && mine.isLeader && held.length > 1) return t('work.block_members', { list: listWords(held.map(who), held.length) });
  if (!held.length || held[0] === cs) return jobBlock(cs, shown);
  const leads = !mine.isLeader && partyMembershipOf(held[0]).isLeader, job = openJobOf(held[0]);
  return leads ? t('work.block_leader', { who: who(held[0]), name: job.name }) : memberJobWords(held[0], job);
}

/** Is `block`, why a door is off, the party's job holding a MEMBER there ("Leave party to go alone")? Both run doors offer Leave party beside it. */
export function leaderJobHolds(cs, peers, block) {
  const mine = partyMembershipOf(cs);
  return !!mine && !mine.isLeader && !!block && block === partyJobBlock(cs, peers);
}

/** The same for a climb or a descent, whose door takes every seat or none: the own heroes in its party that train, "Oriane is training.", or '' (played
    2026-12-23: the server's refusal read "Party member still hunting" over a party with nobody in a hunt). Pure. */
export function partyYardBlock(cs, peers) {
  const mine = partyMembershipOf(cs);
  return !mine ? '' : (peers || []).filter((p) => p !== cs && (partyMembershipOf(p) || {}).id === mine.id && trainsNow(p))
    .map((p) => t('away.carry_training', { name: nameOf(p) || t('away.your_hero') })).join(' ');
}

/** The job that holds ONE press: a party Start (`party`: the leader's press walks every seat in) by any own seat's job (partyJobBlock); a
    press that walks this hero in alone (a solo Enter, a member's Rejoin or Hunt again into the hunt its party is on: hr_hunt_enter judges the
    caller's hero only, 1106-party-pending-start.sql) by its own job alone (QA pass 9: a member's Rejoin was off under the leader's job). */
export function pressJobBlock(cs, peers, party, shown = cs) {
  return party ? partyJobBlock(cs, peers, shown) : jobBlock(cs, shown);
}

/** WHAT A JOB COSTS BEFORE IT STARTS (playtest loop 11: "jobs and hunts exclude each other; nothing told me before I started"): this hero can't
    hunt while it runs; its party can't either while it leads (a member's stays behind: stop-jobs.js startsWithout). It stands while the job runs too, so the list under it never moves; '' while none
    can start. Pure. */
export function jobHoldWords(cs) {
  if (startJobBlock(cs)) return '';
  const name = nameOf(cs) || t('away.your_hero'), party = partyMembershipOf(cs);
  return t(party && party.isLeader && party.seats.length > 1 ? 'work.job_holds_party' : 'work.job_holds', { name });
}

/** Why this hero can start no job now, or ''. */
export function startJobBlock(cs) {
  const h = huntOf(cs);
  if (h && !h.ended) return busyWords(cs, t('work.block_hunt'));
  const st = cs && typeof cs.read === 'function' ? cs.read('state') : null;
  return st && typeof st.active_kind === 'string' && st.active_kind !== 'idle' ? t('work.block_busy') : '';
}

/* band -> the first ground a depth record opens it on: the Danger scale grounds of that band or deeper this build has, by band, then by Level */
const BANDS = Object.entries(DANGER_GROUNDS).filter(([id]) => Object.hasOwn(HUNT_INDEX, id))
  .map(([id, g]) => ({ hunt: id, name: HUNT_INDEX[id].name, band: Math.floor(g.gearLevel / GEAR_STEPS.tierSteps), level: HUNT_INDEX[id].band[0] }))
  .sort((a, b) => a.band - b.band || a.level - b.level);
/** The ground a shut band names: any ground of that band or deeper opens it (1073 hr_trade_band_open), so it is the first such ground that
    also drops one of the row's `inputs` (audit 2026-11-29 R-21: a Fire Ward said "Hunt the Slake first" while its part dropped at Hask's
    Ford), else the first such ground. Null for no band or no ground. Pure. */
export function bandGround(band, inputs = []) {
  if (band === null || band === undefined) return null;
  /* the nearest band that has a ground: a part that also drops deeper never sends a hero past the ground that opens it */
  const first = BANDS.find((x) => x.band >= band);
  const open = first ? BANDS.filter((x) => x.band === first.band) : [];
  /* the rarest input first (QA pass 9: the server lists Bones before Ford Weed, and Bones drop on most grounds, so the row said "Hunt
     Coppercap Warrens first" while its Ford Weed drops only at Hask's Ford) */
  for (const id of inputs.slice().sort((a, b) => dropHuntsOf(a).length - dropHuntsOf(b).length)) {
    const at = dropHuntsOf(id);
    const g = open.find((x) => at.includes(x.hunt));
    if (g) return g;
  }
  return open[0] || null;
}
function bandWords(band, inputs) {
  const g = bandGround(band, inputs);
  return g ? t('work.job_band_at', { ground: g.name }) : t('work.job_band');
}

/** What a workstation's next tier opens today, when hunting still holds part of it back: { n, why } ("Recipes usable now: 0 of 3", "Hunt Ash Gardens
    first"); null when every recipe is usable or the server does not say. Pure. */
export const usableWords = (next) => (!next || next.recipes === null || next.usable === null || next.usable >= next.recipes ? null
  : { n: t('work.bench_usable', { n: whole(next.usable), all: whole(next.recipes) }), why: bandWords(next.band) });

/** A job row's Level line: "Requires Cooking 11" while short, else the trade's own Level ("Woodcutting 8", the server's, all heroes share it),
    never the job's opening Level (playtest loop 20: "Woodcutting 1" beside a Woodcutting 8 read as the trade's Level). Pure. */
export const rowLevelWords = (trade, need, have, short) => (short ? t('work.row_level', { skill: tradeName(trade), level: need })
  : tradeName(trade) + ' ' + (Number.isSafeInteger(have) ? have : need));

const needsWords = (trade, need, have) => (Number.isInteger(have) ? t('work.job_needs_have', { trade: tradeName(trade), level: whole(need), have: whole(have) })
  : t('work.job_needs', { trade: tradeName(trade), level: whole(need) }));

/**
 * The first input a short row lacks, as the server's bag and Storage count it (`held`: heldOf, one read for every row), and the first place
 * more comes from, a link: { head: 'Needs 1 Copper Ore, have 0', places: [...] }. Null for a row that is not short, or short of nothing seen here.
 */
export function shortOf(r, held) {
  if (!r.quote || r.quote.ok || r.quote.error !== 'short_inputs') return null;
  for (const [id, n] of Object.entries(r.inputs)) {
    const have = held[id] || 0;
    if (have < n) return { head: t('work.job_short_of', { need: whole(n), item: itemNameFor(id, n), have: whole(have) }), places: wherePlaces(id).slice(0, 1), item: id, lack: n - have };
  }
  return null;
}

/**
 * THE HERO WHO HOLDS WHAT A SHORT ROW LACKS (playtest loop 6: a job said "have 0" while a recruit's bag held the stack, and the player went bag by
 * bag): the account's other hero in town whose bag holds enough of it, the most first, or null. A job reads this hero's bag and Storage, so the
 * press beside it puts that stack in Storage. Pure over the sections. @returns {{slot:number, name:string, qty:number, item:string}|null}
 */
export function holderOf(peers, cs, short) {
  if (!short || !Array.isArray(peers)) return null;
  const has = peers.filter((o) => o && o !== cs && !outHunting(o)).map((o) => {
    const r = (bagOf(o) || []).find((x) => x.id === short.item);
    return { slot: o.slot, name: nameOf(o) || '', qty: r ? r.qty : 0, item: short.item };
  }).filter((h) => h.name && h.qty >= short.lack);
  return has.sort((a, b) => b.qty - a.qty || a.slot - b.slot)[0] || null;
}

/** A workstation at a tier: "Sturdy Forge" (1502-work-benches.sql). Pure. */
export const benchName = (trade, tier) => t('work.bench_name', { tier: t('work.bench_tier_' + tier), bench: t('work.bench_' + trade) });

/** Why a row is shut, in the server's own words and numbers ('' when its quote is open and the purse pays it). */
/** Can the job start now: a whole set, or, with less in hand than a set takes, the amount there is (8 Raw Rat Meat of 23). Pure. */
export const opensNow = (r) => !!r.quote && (r.quote.ok || (r.quote.error === 'short_inputs' && !!r.order && r.order.max >= r.order.lot));

export function shutWords(cs, r) {
  const q = r.quote;
  if (!q || opensNow(r)) return '';
  if (q.error === 'rung_locked') return needsWords(r.trade, q.need ?? r.rLevel, q.level);
  if (q.error === 'band_locked') return bandWords(r.band, Object.keys(r.inputs || {}));
  if (q.error === 'bench_locked' && q.need) return t('work.job_bench', { name: benchName(r.trade, q.need) });
  if (q.error === 'item_locked') return REFUSAL_WORDS.item_locked;   // a Masterwork's plain piece the hero has locked (3317-work-item-lock.sql)
  if (q.error === 'short_inputs') return t('work.job_short');
  /* work left, but under one try of this job (1109 need_ms): how much it needs and how much is left */
  if (q.error === 'work_cap' && q.needMs > 0 && q.leftMs > 0) return t('work.job_time_short', { need: hoursWords(q.needMs), left: hoursWords(q.leftMs) });
  if (q.error === 'work_cap') return t('work.job_day_used');
  if (q.error === 'insufficient_gold' && startGold(q) !== null) return feeShort(cs, startGold(q));
  return t('work.job_shut');
}

/** A fee the purse does not hold: "Fee 113 gp · Need 77 gp more". */
export function feeShort(cs, fee) {
  const purse = goldOf(cs);
  return purse !== null && fee > purse ? t('work.job_fee_short', { fee: gold(fee), short: gold(fee - purse) }) : t('work.job_fee', { fee: gold(fee) });
}

const DOING = Object.freeze({ hunt: 'work.block_hunt', trade_job: 'work.block_job_on' });

/** A refused job press, or any press a job refused, as a label; null when the shared table says it. */
export function jobRefusal(r, cs) {
  if (!r) return null;
  if (r.error === 'trade_job_open') return jobBlock(cs) || t('work.block_job_any');
  if (r.verb === 'trade_job_end') return r.error === 'no_job' ? t('work.job_gone') : null;
  if (r.verb !== 'trade_job') return null;
  const b = r.body || {};
  if (r.error === 'busy') return t(Object.hasOwn(DOING, b.doing) ? DOING[b.doing] : 'work.block_busy');
  if (r.error === 'rung_locked' && Number.isInteger(b.need)) return needsWords(b.trade, b.need, b.level);
  if (r.error === 'band_locked') return bandWords(b.band);
  if (r.error === 'bench_locked' && Number.isInteger(b.need)) return t('work.job_bench', { name: benchName(b.trade, b.need) });
  if (r.error === 'short_inputs' && typeof r.item === 'string') return t('work.job_short_item', { item: itemNameFor(r.item, 2) });
  return null;
}
