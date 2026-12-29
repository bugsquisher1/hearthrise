// ════════════════════════════════════════════════════════════════════════
// src/shell/town-news.js — WHAT HAPPENS IN TOWN, SAID ONCE (full-game audit 2026-11-18 A17, A24).
//
// Titles unlocked with nobody told: "Ratcatcher: Rats 10,261 of 2,500, Claim for 1,500 gp" sat in Character, Titles, found by chance.
// Each is now one line through the alert centre (src/shell/alerts.js), told once by its id (the Great Hearth's fuel runs and their
// "burned" line retired with the old Inner Flame skill, lane/cloud-retire-flame-skill 2026-12-05):
//   jobDoneOf(cs, saw, last) the job this page watched that the server's clock and record say ended (not one stopped early): its own result
//                            (`last`, job-quotes.js, one read) with what it made and the XP, or just that it is done while that is unread.
//   titleNewsOf(cs, told)    the titles the server says this hero has earned and not claimed (`titles`: its kills reached, not held),
//                            those not told yet: one line for all of them, each title's id beside it, so each is told once.
//   titleLine(cs, ready)     that line for any titles of this hero (the Bestiary's Slayer titles: widgets/iron-slayer.js).
//   renameNewsOf(cs, told)   a Game Master took this hero's name back (the `rename` section says `moderated`,
//                            1325-mod-force-rename-heroes.sql): one waiting line, Choose a name, told once a placeholder.
//   putOnAtHome(…)           an Equip pressed in a hunt that ended first goes on in town (review 2026-12-29); the line is said only when it can't
//   stillOff(cs, pieces)     which of them the hero does not wear
//   notWornWatch()           (cs) => the line for the pieces an Equip in a hunt sent on their way that were still on it when the hunt ended (review
//                            2026-12-23 H88: the server returns them to the bag whole, 1175-hunt-equip.sql, and nothing said so).
// Pure readers of the envelope: nothing here gates, prices or spends.
// ════════════════════════════════════════════════════════════════════════
import { titlesOf } from '../session/character-sections.js';
import { nameOf, renameOf, equipmentOf } from '../session/item-sections.js';
import { huntEquipOf } from '../session/hunt-equip-sections.js';
import { wornPieceOf } from '../session/piece-sections.js';
import { openJobOf } from '../session/trade-sections.js';
import { serverNowOf, huntOf } from '../session/hunt-sections.js';
import { TITLES } from '../data/titles.js';
import { whole, gold } from '../render/format.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';
import { itemNameFor, skillName } from './widgets/bits.js';
import { shortfallWords, madeWords } from './job-words.js';
import { wearPlan } from './widgets/upgrade-line.js';

/** The line for the job `saw` (trade-sections.js openJobOf, as this page last read it running), or null: the record no longer holds it and its
    end has passed on the server's clock (a job stopped early has not reached it). `last`: the server's result of the hero's last job. */
export function jobDoneOf(cs, saw, last) {
  const now = saw ? serverNowOf(cs) : NaN, job = saw ? openJobOf(cs) : null;
  if (!saw || (job && job.id === saw.id) || !Number.isFinite(now) || now < saw.endsAt) return null;
  const who = nameOf(cs) || t('away.your_hero');
  const r = last && last.id === saw.id ? last : null, made = r ? r.plain + r.fine + r.master : 0;
  /* and why it made fewer than its count, when it did (the server's misses and unstarted sets, job-words.js shortfallWords) */
  const short = shortfallWords(r);
  /* the new interface opens where the goods went (town review T118: "went to Storage" beside Open Inventory) */
  const go = uiIron(globalThis.document) ? { action: 'storage', button: t('away.needs_open_storage') } : null;
  return { id: 'job:' + saw.id, kind: 'work', session: null, ...go, text: r && r.face && r.trade
    ? t('work.done_job', { who, name: saw.name, made: whole(made), item: madeWords(cs, r.face, made), xp: whole(r.xp), trade: skillName(r.trade) }) + (short ? ' ' + short + '.' : '')
    : t('work.done_job_plain', { who, name: saw.name }) };
}

/** The line for the titles earned and not claimed that `told` has not seen, or null. `also`: the other titles' ids, told with it. */
export function titleNewsOf(cs, told) {
  const titles = titlesOf(cs);
  const ready = titles ? titles.rows.filter((r) => !r.held && r.have >= r.kills && !told('title:' + r.id)) : [];
  return ready.length ? titleLine(cs, ready.map((r) => ({ id: r.id, name: TITLES[r.id] ? TITLES[r.id].name : r.words, price: r.price }))) : null;
}

/** One line for the titles `ready` ([{ id, name, price }], at least one) of this hero. */
export function titleLine(cs, ready) {
  const first = ready[0], title = first.name, name = nameOf(cs) || t('away.your_hero');
  const more = ready.length - 1;
  const text = more > 0 ? t('heroes.title_ready_more', { name, title, count: more })
    : t(first.price > 0 ? 'heroes.title_ready' : 'heroes.title_ready_free', { name, title, price: gold(first.price) });
  return { id: 'title:' + first.id, also: ready.slice(1).map((r) => 'title:' + r.id), kind: 'title', session: null, text };
}

/** The line asking for a new name when the server says a Game Master took this hero's back, or null. Its id carries the placeholder, so
    a second reset asks again. */
export function renameNewsOf(cs, told) {
  const q = renameOf(cs), name = nameOf(cs);
  if (!q || !q.moderated || !name) return null;
  const id = 'rename:' + cs.slot + ':' + name;
  return told(id) ? null : { id, kind: 'rename', session: null, text: t('heroes.rename_needed', { name }) };
}

/** The pieces `left` (hunt-equip-sections.js rows) of a hero back in town, put on now: the player pressed Equip, and leaving the hunt lost it (six reviewers thought
    the press did nothing). False when it can't be asked for: the hero is in another hunt already. `no` runs when the server refuses. */
export function putOnAtHome(account, cs, left, no) {
  const h = huntOf(cs);
  if ((h && !h.ended) || typeof cs.edgeIntent !== 'function') return false;
  const plain = left.filter((p) => !p.piece), rares = left.filter((p) => p.piece);
  wearPlan(account, cs, Object.fromEntries(plain.map((p) => [p.slot, p.item])), rares.map((p) => ({ slot: p.slot, piece: p.piece }))).then((r) => { if (!r || !r.ok) no(); }, no);
  return true;
}

/** Which of `pieces` hero `cs` does not wear: its line stands while any is (reviews 2026-12-29: "Not equipped on" stood on after Equip had put them on). */
export function stillOff(cs, pieces) {
  const eq = equipmentOf(cs) || {};
  return pieces.filter((p) => { const on = p.piece ? wornPieceOf(cs, p.slot) : null; return p.item && (eq[p.slot] !== p.item || (!!p.piece && (!on || on.id !== p.piece))); });
}

/** One watcher per alert centre: what each hero had on its way in its open hunt. Its answer is the line for the pieces that never went on, once: the hunt
    is over, nothing is on its way and the slot holds something else. A piece that landed, or that the player has put on since, says nothing. */
export function notWornWatch() {
  /** @type {WeakMap<object, { session: string, pieces: ReturnType<typeof huntEquipOf> }>} */
  const going = new WeakMap();
  return (cs) => {
    if (!cs.record) return null;
    const h = huntOf(cs), open = h && !h.ended ? h.sessionId : null, was = going.get(cs), now = huntEquipOf(cs);
    if (open && (!was || was.session === open)) { if (now.length) going.set(cs, { session: open, pieces: now }); else going.delete(cs); return null; }
    if (!was || now.length && !open) return null;
    if (open && now.length) going.set(cs, { session: open, pieces: now }); else going.delete(cs);
    const left = stillOff(cs, was.pieces);
    return left.length ? { id: 'notworn:' + was.session, kind: 'notworn', session: null, left,
      text: t('bag.not_worn', { who: nameOf(cs) || t('away.your_hero'), items: left.map((p) => itemNameFor(p.item, 1)).join(', ') }) } : null;
  };
}
