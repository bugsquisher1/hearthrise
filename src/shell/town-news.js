// ════════════════════════════════════════════════════════════════════════
// src/shell/town-news.js — WHAT HAPPENS IN TOWN, SAID ONCE (full-game audit 2026-11-18 A17, A24).
//
// "Feed the Hearth, Fuel all" ended with no word of what it did (only the Character window showed the new Inner Flame), and titles
// unlocked with nobody told: "Ratcatcher: Rats 10,261 of 2,500, Claim for 1,500 gp" sat in Character, Titles, found by chance. Both
// are now one line through the alert centre (src/shell/alerts.js), each told once by its id:
//   workDoneOf(cs, saw)      a fuel run into the Great Hearth this page watched (runningRunOf: the alert centre keeps it while it runs) that
//                            the server says ended on its own, its fuel used up or its count burned: "Ashwick: 14 Bones burned in the
//                            Great Hearth · Inner Flame 3", the count the server's (a counted run) or none, the level the server's. A run
//                            that ended while the page was away is the away card's (./away-work.js); a run the player stopped says so on
//                            its own Stop (windows/inventory/bury.js).
//   jobDoneOf(cs, saw, last) the job this page watched that the server's clock and record say ended (not one stopped early): its own result
//                            (`last`, job-quotes.js, one read) with what it made and the XP, or just that it is done while that is unread.
//   titleNewsOf(cs, told)    the titles the server says this hero has earned and not claimed (`titles`: its kills reached, not held),
//                            those not told yet: one line for all of them, each title's id beside it, so each is told once.
// Pure readers of the envelope: nothing here gates, prices or spends.
// ════════════════════════════════════════════════════════════════════════
import { titlesOf } from '../session/character-sections.js';
import { nameOf, skillsOf, heldOf } from '../session/item-sections.js';
import { fuelRowOf, fuelRunOf, fuelEndOf } from '../session/hearth-sections.js';
import { openJobOf } from '../session/trade-sections.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { TITLES } from '../data/titles.js';
import { whole, gold } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemName, itemNameFor, skillName } from './widgets/bits.js';
import { shortfallWords } from './job-words.js';

const FLAME = 'inner_flame';

/** The fuel run the server says runs now, as the alert centre keeps it: { key, id, item, since } (its recipe and start, the pointer's active_since),
    or null when none runs. The pointer, not a tally: a short run can be paid whole by the first settle (played: Fuel all of 14 Bones). */
export function runningRunOf(cs) {
  const row = fuelRunOf(cs);
  const st = row ? cs.read('state') : null;
  const since = st && typeof st.active_since === 'string' ? Date.parse(st.active_since) : NaN;
  return row && Number.isFinite(since) ? { key: row.id + ':' + since, id: row.id, item: row.item, since } : null;
}

/** The line for the run `saw` names on the FIRST read that says it is over (the alert centre forgets it then), or null: its fuel used up in
    the server's bag and Storage, or its count burned (`bench_run.ended`). What it burned is said only where the server counts it, a counted
    run's `done`; a bag and Storage that hold less say nothing about what burned (a sale, a deposit, another hero's run). */
export function workDoneOf(cs, saw) {
  const row = saw ? fuelRowOf(saw.id) : null;
  const now = runningRunOf(cs);
  if (!row || (now && now.key === saw.key)) return null;
  const end = fuelEndOf(cs, row.id, saw.since);
  const counted = !!end && end.end === 'count';
  if (!counted && ((heldOf(cs) || {})[row.item] || 0) >= row.need) return null;
  const sk = (skillsOf(cs) || {})[FLAME];
  const name = nameOf(cs) || t('away.your_hero');
  const said = end && end.done > 0 ? t('work.done_fuel', { name, count: whole(end.done * row.need), item: itemNameFor(row.item, end.done * row.need) })
    : t('work.done_fuel_out', { name, item: itemName(row.item) });
  return { id: 'work:' + saw.key, kind: 'work', session: null,
    text: said + (sk ? ' · ' + t('work.done_level', { skill: skillName(FLAME), level: sk.level }) : '') };
}

/** The line for the job `saw` (trade-sections.js openJobOf, as this page last read it running), or null: the record no longer holds it and its
    end has passed on the server's clock (a job stopped early has not reached it). `last`: the server's result of the hero's last job. */
export function jobDoneOf(cs, saw, last) {
  const now = saw ? serverNowOf(cs) : NaN, job = saw ? openJobOf(cs) : null;
  if (!saw || (job && job.id === saw.id) || !Number.isFinite(now) || now < saw.endsAt) return null;
  const who = nameOf(cs) || t('away.your_hero');
  const r = last && last.id === saw.id ? last : null, made = r ? r.plain + r.fine + r.master : 0;
  /* and why it made fewer than its count, when it did (the server's misses and unstarted sets, job-words.js shortfallWords) */
  const short = shortfallWords(r);
  return { id: 'job:' + saw.id, kind: 'work', session: null, text: r && r.face && r.trade
    ? t('work.done_job', { who, name: saw.name, made: whole(made), item: itemNameFor(r.face, made), xp: whole(r.xp), trade: skillName(r.trade) }) + (short ? ' · ' + short : '')
    : t('work.done_job_plain', { who, name: saw.name }) };
}

/** The line for the titles earned and not claimed that `told` has not seen, or null. `also`: the other titles' ids, told with it. */
export function titleNewsOf(cs, told) {
  const titles = titlesOf(cs);
  const ready = titles ? titles.rows.filter((r) => !r.held && r.have >= r.kills && !told('title:' + r.id)) : [];
  if (!ready.length) return null;
  const first = ready[0];
  const title = TITLES[first.id] ? TITLES[first.id].name : first.words;
  const name = nameOf(cs) || t('away.your_hero');
  const more = ready.length - 1;
  const text = more > 0 ? t('heroes.title_ready_more', { name, title, count: more })
    : t(first.price > 0 ? 'heroes.title_ready' : 'heroes.title_ready_free', { name, title, price: gold(first.price) });
  return { id: 'title:' + first.id, also: ready.slice(1).map((r) => 'title:' + r.id), kind: 'title', session: null, text };
}
