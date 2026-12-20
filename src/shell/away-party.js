// ════════════════════════════════════════════════════════════════════════
// src/shell/away-party.js — THE WELCOME BACK CARD AS ONE RESULTS SCREEN (02-architecture.md 8b.2 item 5, 8b.4; Tyler 2026-12-07: "this is so
// hard to understand and read for a first glance", "I would like that to be an obvious 'hey here is what happened' thing").
//
// The return is ONE card with ONE press (windows/away.js): how long the player was away, its head ("Away 24 h", qa-mid-1211: never one hero's
// news); what ended and why, said once for the party; a small table, a hero a row (name, Level before and after, gold), and beside it a hero at
// a job a row (the job, what it made, its trade XP); the best find; whether the heroes can hunt now and for how long; then the one next step.
// Everything else waits under Details. Each fact here is read only from what the server said (the away lines' facts, each a difference of two server answers,
// ./away-recap.js; the heroes' own sections). Pure: nothing here counts a number the server did not say.
//   resultsOf(list)            the table: { rows: [{ slot, key, name, from, to, gold }], total: { gold } | null }
//   jobsOf(list)               the jobs table: [{ slot, key, name, job, result, xp }], a hero at a job a row, its cells' words
//   bestOf(list, piecesOf, useOf)  the best find of the absence over every hero (a Trait piece first, else what a hero can use, else what
//                              sells high), { id, piece, a, use } or null
//   endedLineOf(list, heroOf)  what ended and why, once: "Your party ran out of stamina", "Marlow died", "Your party is still hunting"
//   nextOf(list, heroOf)       can they hunt now and for how long: { text, rest } (`rest`: every hero is out of stamina)
//   storeBillOf(list)          the gold the store took for supplies, two heroes or more (one hero's row says its own gold), and the hero
//                              whose bill is a real share of its coins (at least BILL_SHARE of them)
//   tallyPaidOf(list, heroOf)  Tamsin's pay while the player was away, once for the party: the tasks she paid and the gold summed (each hero's
//                              `tally` section's own pays, after its line's stamp)
//   awayTalentOf(list, heroOf) ONE Talent line for the party: the heroes whose Spend as suggested placed the Levels they gained, and the
//                              points still to spend (each hero's `talents` section: its points and spent)
// ════════════════════════════════════════════════════════════════════════
import { whole, gold, hoursWords } from '../render/format.js';
import { t } from '../render/player-text.js';
import { talentsSectionOf } from '../session/talent-sections.js';
import { huntOf, staminaOf } from '../session/hunt-sections.js';
import { runFallWords } from '../hunt-view/summary-model.js';
import { spanWords } from './after-hunt.js';
import { ITEMS } from '../data/items.js';
import { tallyOf } from '../session/tally-sections.js';
import { tallyTask } from '../data/tally-tasks.js';
import { kindOf } from './bag-model.js';

/* THE SHORTEST STAMINA THE CARD CALLS A HUNT: under it a hero is out and rests (a return hours after the hunting day ended finds the heroes rested,
   ready again, which the card says plainly). */
export const READY_MS = 30 * 60 * 1000;
/* A hero's store bill is worth naming once it is a tenth of the coins it looted (8b.3 step 10: it picked the one hero whose bill was 30,069 of 102,161). */
export const BILL_SHARE = 0.1;

/* The away lines of hunts the card tells (not a town job's). The night after a hunt that ended itself (`idle`) is a hunt line too: its numbers
   were told when it ended, so it has no row in the table, but its end is what the headline says. */
const huntLines = (list) => (list || []).filter((a) => a && !a.work && a.facts);
const toldLines = (list) => huntLines(list).filter((a) => a.facts.idle !== true);
const int = (v) => (Number.isSafeInteger(v) ? v : null);

/** THE TABLE: one row a hero whose absence has numbers, in slot order, and the Total row once two or more hunted: the gold summed. No Levels
    summed (qa-mid-1211: "Party +20" stood in the Level column, a figure no hero has). Pure. */
export function resultsOf(list) {
  const rows = toldLines(list).map((a) => ({ slot: a.slot, key: a.key, name: a.facts.name || '', from: int(a.facts.lvFrom), to: int(a.facts.lvTo), gold: int(a.facts.gold) }))
    .sort((x, y) => x.slot - y.slot);
  if (rows.length < 2) return { rows, total: null };
  const told = rows.filter((r) => r.gold !== null);
  return { rows, total: { gold: told.length ? told.reduce((n, r) => n + r.gold, 0) : null } };
}

/** THE JOBS TABLE (qa-mid-1211: a day of town work headed the card with the viewed hero's job sentence, the other three under Details): one row
    a hero at a job, in slot order, at the same level as the hunters' table: the job, what it made (the server's result, ./away-work.js) or its
    time left while it runs, and the trade XP it paid (its head says Trade XP: a job pays no Level XP). Pure. */
export function jobsOf(list) {
  return (list || []).filter((a) => a && a.work && a.facts).map((a) => {
    const f = a.facts;
    const result = Number.isFinite(f.left) ? t('work.away_job_left', { left: hoursWords(f.left) })
      : Number.isSafeInteger(f.made) ? t('away.card_job_made', { made: whole(f.made), item: f.item || '' }).trim() : t('work.away_job_done');
    return { slot: a.slot, key: a.key, name: f.name || '', job: f.job || '', result, xp: Number.isSafeInteger(f.xp) ? '+' + whole(f.xp) : '' };
  }).sort((x, y) => x.slot - y.slot);
}

/* A Trait piece outranks any plain item: the higher rarity, then the more Trait ranks (piece-sections.js RARITIES) */
const RARITY_RANK = Object.freeze({ rare: 1, very_rare: 2, signature: 3 });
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
        const r = use && Object.hasOwn(USE_RANK, use.verdict) ? USE_RANK[use.verdict] : kindOf(id) === 'rare' ? SELLS_HIGH : null;
        if (r === null || r > rank || (r === rank && worth(id) <= worth(top.id))) continue;
        rank = r;
        top = { id, piece: null, a, use: r === SELLS_HIGH ? null : use };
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

/* A hero's hunt as the card sees it: 'hunting' while that same hunt runs, else the server's end reason, else null (another hunt, none). */
function stateOf(a, cs) {
  const h = cs ? huntOf(cs) : null;
  if (!h || h.sessionId !== a.session) return null;
  return h.ended ? (typeof h.endReason === 'string' && h.endReason ? h.endReason : 'ended') : 'hunting';
}
/* The reasons a headline names in its own words; any other end reads as the hunt that ended. */
const SAID = Object.freeze(['hunting', 'stamina', 'hours', 'died', 'heals_out', 'ammo_out', 'runes_out', 'gold_out', 'bag_full', 'outgrown']);

/**
 * WHAT ENDED AND WHY, ONCE, under the card's "Away 24 h" (Tyler 2026-12-07: "Your party ran out of stamina", the shared end reason said once):
 * one hero by its name, two or more as the party when they share it; '' when their hunts ended for different reasons (each hero's row under
 * Details says its own) or no hunt is told (a town job is its own row in the jobs table, never the card's head: qa-mid-1211). Pure.
 * `heroOf(a)` answers the line's hero (its CharacterSession).
 */
export function endedLineOf(list, heroOf) {
  const hunts = huntLines(list);
  if (!hunts.length) return '';
  const states = hunts.map((a) => stateOf(a, heroOf(a)));
  const one = states.every((s) => s === states[0]) ? states[0] : null;
  /* A DEATH IS NEVER HIDDEN by a mixed party (critic audit 2026-12-11 P1: a Bold death read "8 | +86 gp" while three hunted on): the dead by name */
  const named = (a) => a.facts.name || t('away.your_hero');
  const died = hunts.filter((a, i) => states[i] === 'died');
  /* A RUN KILLS NOBODY (beta audit 2026-12-18: "Your heroes died" over a Burning Tower fall that took no XP): the run's own words for its fall */
  const fellOf = (a) => runFallWords(huntOf(heroOf(a)).huntId);
  const dead = died.filter((a) => !fellOf(a)).map(named);
  if (died.length && !dead.length) return (one === null || hunts.length === 1 ? died.map(named).join(', ') + ' · ' : '') + fellOf(died[0]).own;
  if (dead.length && (one === null || dead.length < died.length)) return t(states.includes('hunting') ? 'away.lead_died_rest' : 'away.lead_died_one', { name: dead.join(', ') });
  if (one === null && states.some((s) => s !== null)) return '';
  const key = SAID.includes(one) ? one : 'ended';
  return hunts.length === 1 ? t('away.lead_' + key + '_one', { name: hunts[0].facts.name || t('away.your_hero') }) : t('away.lead_' + key + '_party');
}

/**
 * CAN THEY HUNT NOW, AND FOR HOW LONG (Tyler 2026-12-07: "Stamina now: 11 h 14 min" beside "Hunt again" was confusing). From each hero's own
 * stamina section (hunt-sections.js staminaOf: the server's pool, at its rest step for a hero in town): still hunting, the stamina the first of
 * them has left; every hero out (under READY_MS) resting, when the last is full; every hero able, the stamina the first runs out of; some of
 * each, how many can go. { text, rest } or null with no stamina said. Pure.
 */
export function nextOf(list, heroOf) {
  const heroes = huntLines(list).map((a) => ({ a, cs: heroOf(a) })).filter((x) => x.cs && staminaOf(x.cs));
  if (!heroes.length) return null;
  const st = (x) => staminaOf(x.cs);
  const hunting = heroes.filter((x) => stateOf(x.a, x.cs) === 'hunting');
  if (hunting.length) return { text: t('away.next_hunting', { time: spanWords(Math.min(...hunting.map((x) => st(x).shownMs))) }), rest: false };
  const out = heroes.filter((x) => st(x).shownMs < READY_MS);
  if (out.length === heroes.length) {
    const full = Math.max(...out.map((x) => (Number.isFinite(st(x).capMs) ? Math.max(0, st(x).capMs - st(x).shownMs) : 0)));
    return { text: full > 0 ? t('away.next_rest', { time: spanWords(full) }) : t('away.next_rest_now'), rest: true };
  }
  if (!out.length) return { text: t('away.next_ready', { time: spanWords(Math.min(...heroes.map((x) => st(x).shownMs))) }), rest: false };
  return { text: t('away.next_some', { n: heroes.length - out.length, count: heroes.length }), rest: false };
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
  return t('away.card_bill', { gold: gold(total) }) + (share ? ' · ' + t('away.card_bill_share', { name: top.facts.name, gold: gold(top.facts.paid) }) : '');
}

/**
 * ONE TALENT LINE FOR THE PARTY (8b.4: "A party Level gives one Talent line for the party, not one toast a hero"). Two parts, each shown only
 * when true: the heroes whose standing rule (Spend as suggested) was on while they gained Levels, and the points still to spend over the
 * heroes (points less spent, the server's). Answers { text, slot } (slot: the first hero it names, whose Talents the press opens) or null.
 */
export function awayTalentOf(list, heroOf) {
  const auto = [], left = [];
  for (const a of toldLines(list)) {
    const cs = heroOf(a), tl = cs && typeof cs.read === 'function' ? talentsSectionOf(cs.read('talents')) : null;
    if (!tl) continue;
    const gained = Number.isSafeInteger(a.facts.lvFrom) && Number.isSafeInteger(a.facts.lvTo) && a.facts.lvTo > a.facts.lvFrom;
    /* a route that ran out of picks leaves its points: they are the second part's alone */
    if (gained && tl.auto && tl.points - tl.spent < a.facts.lvTo - a.facts.lvFrom) auto.push(a);
    if (tl.points > tl.spent) left.push({ a, n: tl.points - tl.spent });
  }
  if (!auto.length && !left.length) return null;
  const points = left.reduce((n, x) => n + x.n, 0);
  const parts = [auto.length ? (auto.length === 1 && auto[0].facts.name ? t('away.card_talent_auto_one', { name: auto[0].facts.name }) : t('away.card_talent_auto', { count: auto.length })) : '',
    points ? t('away.card_talent_left', { count: points, n: whole(points) }) : ''].filter(Boolean);
  return { text: t('away.card_talent', { what: parts.join(' · ') }), slot: (left.length ? left[0].a : auto[0]).slot };
}
