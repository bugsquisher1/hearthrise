// ════════════════════════════════════════════════════════════════════════
// src/shell/intent-words.js — WHAT A REFUSED INTENT MEANS, IN PLAIN WORDS.
//
// PURE. Every window says why the server refused, the same way, from ONE table
// (src/data/refusal-words.js): a code's own line, else its family's, else a
// fallback that still says nothing was changed. A refusal that names an item
// the hero is short of says the numbers ("Steel Helm requires Level 30, now
// 28.": gear by Level, a supply by its skill), the SERVER's own; a house
// build short of a material says the server's bag and Storage counts. The
// server's value stays on screen either way: nothing changed before it answered.
// ════════════════════════════════════════════════════════════════════════

import { HUNT_INDEX } from '../data/hunts.js';
import { ITEMS } from '../data/items.js';
import { REFUSAL_WORDS, REFUSAL_FAMILIES, REFUSAL_FALLBACK, REFUSAL_VERB_WORDS } from '../data/refusal-words.js';
import { skillsOf, nameOf, goldOf } from '../session/item-sections.js';
import { levelOf } from '../session/character-sections.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { needOf, needWords } from './item-lore.js';
import { skillName } from './widgets/bits.js';
import { listWords, whole, gold, dayLeft } from '../render/format.js';
import { trainingOf as trainedBy } from '../data/training.js';
import { SKILLS_DEF } from '../data/skills.js';
import { marketRefusal } from './market-words.js';
import { setupFullWords, setupGearWords } from './setup-words.js';
import { TITLES } from '../data/titles.js';
import { sinkRefusal } from './sink-words.js';
import { t } from '../render/player-text.js';
import { trainingRefusal } from './training-words.js';
import { factionRefusal } from './faction-words.js';
import { towerRefusal } from './tower-words.js';
import { jobRefusal } from './job-words.js';
import { ASK_STANDS_MS, asksFirst, askStands, dropAsk } from './armed-ask.js';
import { manyName } from '../data/plurals.js';
import { say } from '../data/lang.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/** The line a code reads as by its family, or null (src/data/refusal-words.js REFUSAL_FAMILIES). */
function familyWords(code) {
  for (const [re, words] of REFUSAL_FAMILIES) {
    const m = /** @type {RegExp} */ (re).exec(String(code));
    if (m) return typeof words === 'function' ? words(m) : words;
  }
  return null;
}

/** GOLD FOR A SERVICE OR A THING KEPT IS ASKED ABOUT ONCE (12-targets 18; QA pass 12: a clan for 100,000 gp, a title, the whole purse to the Works, each on one press):
    one press of `what` at `price`, true when it only asked, its words on `sc`'s line. A moved price asks again. */
export function paysFirst(sc, cs, what, price) {
  const purse = goldOf(cs);
  /* ...NEVER A PRICE THE PURSE CAN'T PAY (QA pass 16: 3,200 gp was asked "Pay 100,000 gp? · Gold left: 0", then refused): the press says the need and asks nothing */
  if (purseShort(cs, price)) { dropAsk(sc); sc.msg = needGoldWords(price); return true; }
  return asksFirst(sc, { key: what + price, words: t('controls.pay_ask', { price: gold(price), left: whole(Math.max(0, (purse || 0) - price)) }) });
}
/** ...and its button's word: "Need 100,000 gp" when the server's purse can't pay it (`cs` given; the button is then off: purseShort),
    Confirm while the question stands, else `words`. */
export const payWord = (sc, what, price, words, cs) => (cs && purseShort(cs, price) ? needGoldWords(price) : askStands(sc, what + price) ? t('controls.sure') : words);
/** Is the purse the server last stated under `price`? False while either is unknown (the server judges the press). */
export function purseShort(cs, price) {
  const purse = goldOf(cs);
  return Number.isSafeInteger(purse) && Number.isSafeInteger(price) && price > purse;
}
/** "Need 100,000 gp": a paid press the purse can't pay, off. */
export const needGoldWords = (price) => t('controls.need_gold', { price: gold(price) });

/** A line's words and the note an answer left on it, the note left out when the line already says it (QA mid 12-11: a party tally card read
    "(Mirela: Pick an armor weight first) Pick an armor weight first"). Pure. */
export const withNote = (words, note) => (note && !String(words).includes(note) ? words + ' ' + note : words);

/** The plain-words reason for a refusal code: the verb's own line for it, the code's own line, its family's, else the fallback. A daily limit's
    line says how long until it resets ({reset}), on the server's clock `nowMs` where the caller has one. */
export function refusalWords(code, verb, nowMs) {
  const byVerb = typeof verb === 'string' && own(REFUSAL_VERB_WORDS, verb) ? REFUSAL_VERB_WORDS[verb] : null;
  const line = byVerb && typeof code === 'string' && own(byVerb, code) ? byVerb[code] : typeof code === 'string' && own(REFUSAL_WORDS, code) ? REFUSAL_WORDS[code] : '';
  if (line) return line.replace('{reset}', () => dayLeft(nowMs));
  return (typeof code === 'string' && familyWords(code)) || say(REFUSAL_FALLBACK);
}

/**
 * "Steel Helm requires Level 30, now 28." for an item the server refused on its requirement: the item the
 * server's answer names, what its catalogue row requires (the hero's Level for gear, a skill for ammo: item-lore.js
 * needOf) and the server's own number, from the refusal itself when it says one (hr_apply's `have`, hr_item_
 * requirement_unmet), else from the character's sections. Null when the item names no requirement.
 */
function requirementWords(item, cs, counts) {
  const it = typeof item === 'string' && own(ITEMS, item) ? ITEMS[item] : null;
  /* the requirement's label as the sentence's verb: "Requires Level 15" -> "Iron Platelegs requires Level 15." */
  const said = (words) => it.n + ' ' + words.charAt(0).toLowerCase() + words.slice(1) + '.';
  if (it && it.reqSkill && counts && Number.isInteger(counts.have) && counts.need === it.reqLv) return said(needWords(it.reqSkill, it.reqLv, counts.have));
  const lv = cs ? levelOf(cs) : null;
  const need = it ? needOf(item, cs ? skillsOf(cs) : null, lv ? lv.level : null) : null;
  return need ? said(need.text) : null;
}

/**
 * "You need Cooking 15 to cook Raw Wolf Meat. You have 4." — a skill short of what a town action asks (Tyler 10-25:
 * "if I try to do something and can't, tell me why"). `need` is the catalogue row's level (the server's catalogue is
 * generated from it), `have` the server's skill level (null: not said), `doing` the action's own words ("cook Raw
 * Wolf Meat"). The client's pre-check and the server's refusal say this one sentence. Pure.
 */
export function skillShortWords(skill, need, have, doing) {
  const name = skillName(skill);
  return t('shell.requires', { name, need, have: Number.isInteger(have) ? t('shell.now', { have }) : '' });
}

/**
 * What a Shop offer still needs before the server sells it, as one label ("Requires Farming 11 and plot tier 2"), from the server's
 * `needs` (1089-shop-seed-gate.sql: the shop section's row, or an offer_locked refusal), '' when it needs nothing. A gate this client has
 * no word for still reads as shut. The Shop's row, its Buy button's why and the refusal say this one label. Pure.
 */
export function offerNeedWords(needs) {
  if (!needs || typeof needs !== 'object' || !Object.keys(needs).length) return '';
  const at = (k) => (needs[k] && Number.isInteger(needs[k].need) ? needs[k].need : null);
  const level = at('farming'), tier = at('plot_tier');
  if (level !== null && tier !== null) return t('shop.seed_needs_both', { level, tier });
  if (level !== null) return t('shop.seed_needs_farming', { level });
  if (tier !== null) return t('shop.seed_needs_tier', { tier });
  return t('shop.offer_locked');
}

/** What the store still buys of town goods today (1288-store-day-budget.sql), from `{ left }` as the server states it (shopOf's `store`, a refusal's figures,
 *  Dispatch's answer): the gold left, or that its day is spent. Every place a sale is cut or refused says this one line. Pure. */
export const storeWords = (day) => (day && day.left > 0 ? t('shop.store_left', { gold: gold(day.left) }) : t('shop.store_spent'));

const NO_ANSWER = new Set(['network', 'unanswered', 'held']);
/** Did the server's answer not come? What the press did is then unknown, so no line may say it did not happen. Pure. */
export const noAnswer = (r) => !!r && NO_ANSWER.has(r.error);

/* Why one seat held the party's start back, after its name. */
const SEAT_WORDS = Object.freeze({
  away: t('shell.is_away'), no_stamina: t('shell.has_no_stamina_left'), hunt_open: t('shell.is_still_hunting'), activity_running: t('shell.is_busy_in_town'), trade_job_open: t('shell.is_busy_in_town'),
  insufficient_item: t('shell.is_short_of_supplies'), activity_locked: t('shell.is_too_low_a_level_for_that_hunt'), hunts_paused: t('shell.cannot_go_while_hunts_are_paused'),
  too_many_playing: t('shell.would_be_a_fifth_hero_playing_on_that'),
  /* 1205-full-bag-stays-home.sql: a bag with no free space starts no hunt (fast-forward round 3 pass G) */
  bag_full: t('shell.has_a_full_bag'),
});

/** WHO HELD A PARTY'S START BACK, AND WHY ("Mira is away and Oren has no stamina left"), from the seats a `not_ready` refusal names, else ''. Every
    door a party walks through says it: the start, a boss's call and a keyed hall (QA pass 11 B: "Party not ready, not charged" named nobody). Pure. */
export function seatsWhy(r) {
  const seats = r && r.error === 'not_ready' && Array.isArray(r.seats) ? r.seats : [];
  /* an outgrown seat names the ground it outgrew (blind playthrough 2026-11-19, P1: the leader's own `outgrown` read "Wren is not ready") */
  return listWords(seats.map((x) => x.name + ' ' + (x.error === 'hunt_open' && trainedBy(x.hunt) ? t('shell.is_still_training') : x.error === 'hunt_open' && x.hunt && HUNT_INDEX[x.hunt]
    ? t('shell.is_still_hunting_in', { name: HUNT_INDEX[x.hunt].name }) : x.error === 'outgrown'
      ? t('hunts.seat_outgrown', { ground: x.hunt && HUNT_INDEX[x.hunt] ? HUNT_INDEX[x.hunt].name : t('hunts.seat_outgrown_that') }) : SEAT_WORDS[x.error] || t('shell.is_not_ready'))), Infinity);
}

/** Seats the server keeps in town until their own player joins (`bold_own`, 2130-party-start-rules.sql), after the line that names them: the refusal's own words, a sentence;
    for a boss's room (`room`), which has no Join, the way back in, by name. '' with none. Pure. */
export function ownPressWords(seats, room = false) {
  const own = Array.isArray(seats) ? seats.filter((s) => s && s.error === 'bold_own') : [];
  return !own.length ? '' : room ? t('hunts.stay_room', { names: listWords(own.map((s) => String(s.name).slice(0, 40)), Infinity) }) : refusalWords('bold_own') + '.';
}
/* the doors into a boss's room, as their refusals name themselves (boss-intents.js, world-boss.js) */
const ROOM_DOORS = new Set(['boss_call', 'boss_hall', 'world_boss_enter']);

/**
 * A refused intent in plain words, with the server's detail when it sent one. A start that waited names every seat that
 * was not ready ("Nobody went in: Mira is away; Oren has no stamina left."); an
 * own character the server named says who; an item refused on its requirement says
 * the numbers (with `cs`, the hero's own level too). Pure.
 */
export function refusalText(r, cs) {
  /* The Weighhouse's refusals name the server's own numbers (market-words.js). */
  const market = marketRefusal(r, cs);
  if (market) return market;
  /* What gold buys in town: the designer's sentences around the server's own numbers (sink-words.js). */
  const sink = sinkRefusal(r, cs ? nameOf(cs) : null, serverNowOf(cs));
  if (sink) return sink;
  /* Combat training: the server's fee, price and the dummy's hero in its labels (training-words.js). */
  const training = trainingRefusal(r);
  if (training) return training;
  /* The factions: the server's standing, swap time and cooldown in their sentences (faction-words.js). */
  const faction = factionRefusal(r, cs);
  if (faction) return faction;
  /* The Burning Tower and the Hearth Chest: the day's and the week's keys, as labels (tower-words.js). */
  const tower = towerRefusal(r);
  if (tower) return tower;
  /* A job: what stopped its press, or the press it stopped (job-words.js). */
  const job = jobRefusal(r, cs);
  if (job) return job;
  /* A saved setup's gear: the piece the server named, and where it is (setup-words.js). */
  const gear = setupGearWords(r, cs);
  if (gear) return gear;
  /* A Shop offer the server holds shut (1089-shop-seed-gate.sql), in its row's own label; one it does not list at all. */
  if (r && r.error === 'offer_locked') return offerNeedWords(r.needs) || t('shop.offer_locked');
  if (r && r.error === 'offer_not_served') return t('shop.offer_not_served');
  /* A sale past the store's day for town goods (another hero sold since this one was shown). */
  if (r && r.error === 'store_budget') return storeWords(r.figures);
  const waits = seatsWhy(r);
  if (waits) return [t('shell.nobody_went_in', { waits }), ownPressWords(r.seats, ROOM_DOORS.has(r.verb))].filter(Boolean).join(' ');
  /* A far pick whose warning the server refused, or that never reached it: the party was not told, and why (armed-ask.js armTold: the next press asks again). */
  if (r && r.verb === 'hunt_party_warn' && !noAnswer(r)) return t('hunts.party_not_warned', { why: refusalWords(r.error, r.verb) });
  /* A name the rules refuse for what it says, not its length (hr_validate_display_name reserved / blocked). */
  if (r && r.error === 'bad_name' && (r.reason === 'reserved' || r.reason === 'blocked')) return refusalWords('bad_name_rule');
  if (r && r.error === 'member_hunting' && r.name) return t('shell.is_hunting_invite_after_the_hunt', { name: r.name });
  /* A friend's Join whose hero is still out after the Leave's reads (1238-party-join-with.sql names it): who, and the way on. */
  if (r && r.error === 'hunt_open' && r.verb === 'party_join' && typeof r.name === 'string' && r.name) return t('party.join_hunting', { name: r.name });
  /* An invite's `already_in_party` is the invitee's (the inviter's own party never refuses an invite): name who. */
  if (r && r.error === 'already_in_party' && r.verb === 'party_invite' && typeof r.invitee === 'string' && r.invitee) return t('party.invitee_partied', { name: r.invitee });
  if (r && r.error === 'hearth_busy' && Number.isInteger(r.waitS)) {
    return t('shell.great_hearth_busy_try_again_in_min', { x: Math.max(1, Math.ceil(r.waitS / 60)) });
  }
  /* A new setup past this hero's limit (hr_setup_locked sends the count; nothing is for sale): "Setup Limit Reached (5 / 5)" */
  if (r && r.error === 'setup_locked' && r.figures && Number.isInteger(r.figures.slots)) {
    return setupFullWords(r.figures.slots);
  }
  /* A hero's colors past the row's cap (hr_hero_colors_set sends the number). */
  if (r && r.error === 'colors_limit' && r.figures && Number.isInteger(r.figures.per_day)) {
    return t('shell.daily_limit_color_changes_resets_at', { perday: r.figures.per_day, left: dayLeft(serverNowOf(cs)) });
  }
  /* A title short of its kills (hr_title_buy counts them): "Wolfer takes 5,000 wolves. Marlow has 3,214. Gold can't skip kills." */
  const title = r && typeof r.title === 'string' && own(TITLES, r.title) ? TITLES[r.title] : null;
  if (title && r.error === 'title_kills' && r.figures && Number.isInteger(r.figures.need) && Number.isInteger(r.figures.have)) {
    return t('shell.takes_has_gold_cant_skip_kills', { name: title.name, need: whole(r.figures.need), noun: title.noun, cs: (cs && nameOf(cs)) || t('shell.this_hero'), have: whole(r.figures.have) });
  }
  if (title && r.error === 'title_owned' && cs && nameOf(cs)) return t('shell.already_has_that_title', { name: nameOf(cs) });
  /* The Hallmark step or the jewel reforge under its bench's level, or past the account's day (hr_hallmark and hr_jewel_reforge send the numbers and the bench). */
  if (r && (r.error === 'hallmark_level' || r.error === 'reforge_level') && r.figures && Number.isInteger(r.figures.need) && Number.isInteger(r.figures.have)) {
    const bench = typeof r.bench === 'string' && own(SKILLS_DEF, r.bench) ? SKILLS_DEF[r.bench].name : t('shell.smithing');
    return t('shell.takes_has', { x: r.error === 'hallmark_level' ? t('shell.a_hallmark') : t('shell.a_reforge'), bench, need: r.figures.need, cs: (cs && nameOf(cs)) || t('shell.this_hero'), have: r.figures.have });
  }
  if (r && (r.error === 'hallmark_limit' || r.error === 'reforge_limit') && r.figures && Number.isInteger(r.figures.limit)) {
    return t('shell.daily_limit_resets_at_midnight_utc', { limit: r.figures.limit, x: ' ' + t(r.error === 'hallmark_limit' ? 'shell.hallmarks' : 'shell.reforges'), left: dayLeft(serverNowOf(cs)) });
  }
  /* A town action above the server's skill level, its refusal naming the skill and both levels. */
  if (r && r.error === 'level_too_low' && r.skill && Number.isInteger(r.skill.need)) return skillShortWords(r.skill.id, r.skill.need, r.skill.have, r.skill.doing);
  if (r && (r.error === 'requirement_not_met' || r.error === 'level_too_low') && r.item) {
    const w = requirementWords(r.item, cs, r.counts);
    if (w) return w;
  }
  /* A house build one material short across the bag and Storage (2027-01-10-house-from-storage.sql): the server's counts. */
  const c = r && r.error === 'insufficient_item' && r.item && own(ITEMS, r.item) ? r.counts : null;
  if (c && c.bag !== null && c.storage !== null) {
    return t('shell.not_enough_in_bag_in_storage_need', { n: manyName(ITEMS[r.item].n), bag: whole(c.bag), storage: whole(c.storage), need: whole(c.need) });
  }
  /* "That many" of WHAT (blind playtest 2026-10-31): the item the server's refusal named. */
  if (r && (r.error === 'insufficient_item' || r.error === 'bag_short') && r.item && own(ITEMS, r.item)) return t('shell.not_enough_left', { n: manyName(ITEMS[r.item].n) });
  /* The locked stack that stopped a bulk deposit (hr_bank_move_many names it): "Wolf Pelt is locked. Unlock it first." */
  if (r && r.error === 'item_locked' && r.item && own(ITEMS, r.item)) return t('item.locked_unlock_first', { item: ITEMS[r.item].n });
  return refusalWords(r && r.error, r && r.verb, serverNowOf(cs));
}

/* The play cap's one code (per account, never per connection: 1183-play-cap-account.sql). */
const PLAY_CAP = new Set(['too_many_playing']);

/**
 * The play cap's code when this answer is that refusal, else null: the server's own (a hunt or town start), or a party
 * start's first seat held back by it. The popup says it (windows/play-cap.js), so a window's line stays empty. Pure.
 */
export function playCapOf(r) {
  if (!r || r.ok) return null;
  if (PLAY_CAP.has(r.error)) return r.error;
  const seat = r.error === 'not_ready' && Array.isArray(r.seats) ? r.seats.find((x) => x && PLAY_CAP.has(x.error)) : null;
  return seat ? seat.error : null;
}

/** A press's own words, and what a full bag sent to Storage on the way (wear-room.js) after them. */
export const withStored = (said, r) => (r && r.storedLine ? (said ? said.replace(/\.?$/, '. ') : '') + r.storedLine : said);

/**
 * Run one intent for a window: its controls go off at once (`sc.pending`),
 * `busy` shows while the server works, and the answer's words replace it
 * (the play cap's answer is the popup's, so nothing here).
 * The window's numbers change only from the re-read envelope.
 * @param {{pending:boolean, msg:string, refused?:object}} sc   the window's scratch
 * @param {() => void} repaint
 * @param {() => Promise<{ok:boolean, error?:string}>} send
 * @param {string} busy                        e.g. 'Selling…'
 * @param {(r: object) => string} [done]       the line after a success ('' for none)
 * @param {object} [cs]                         the CharacterSession, so a refusal can say the hero's own numbers
 */
export async function runIntent(sc, repaint, send, busy, done, cs) {
  if (sc.pending) return { ok: false, error: 'busy' };
  sc.pending = true;
  sc.msg = busy;
  repaint();
  let r;
  try { r = await send(); } catch (e) { r = { ok: false, error: 'network' }; }
  sc.pending = false;
  sc.msg = r.ok ? withStored(done ? done(r) : '', r) : playCapOf(r) ? '' : refusalText(r, cs);
  sc.refused = r.ok ? null : { said: sc.msg, r };   // what the line's words are about (make-room.js)
  repaint();
  answerAges(sc, repaint);
  return r;
}

/**
 * A SMALL CHANGE A START MAY FOLLOW AT ONCE (review 2026-12-31: ammunition picked, Start Without Tess pressed inside the same second, the press lost and three
 * heroes idle for nine hours). While it is on its way Start stays pressable; a press waits in `sc.next` and goes once the change is saved. A change refused
 * sends nothing, and its reason stands. runIntent's own arguments and answer.
 * @param {any} sc
 */
export async function runQuick(sc, repaint, send, busy, done, cs) {
  if (sc.pending) return { ok: false, error: 'busy' };
  sc.quick = true;
  sc.next = null;
  const r = await runIntent(sc, repaint, send, busy, done, cs), go = sc.next;
  sc.quick = false;
  sc.next = null;
  repaint();
  if (go && r.ok) go();
  return r;
}
/** Is a Start held back by an intent on its way: any but a small change with no press waiting on it? */
export const startHeld = (sc) => !!sc.pending && !(sc.quick && !sc.next);

/**
 * A press on a control that is OFF (the Shop's Buy short of gold or held by the server's gates; breaker BR3 2026-11-29: the last
 * "Paid 1,500 gp." still stood after a press that bought nothing): its why replaces the window's line, a success included, and ages
 * like an answer. Nothing is sent. False (and nothing said) while a press is in flight or with no words.
 * @param {{pending:boolean, msg:string}} sc
 * @param {() => void} repaint
 * @param {string|null} words  the control's data-off-why
 */
export function sayOff(sc, repaint, words) {
  if (sc.pending || !words) return false;
  sc.msg = words;
  repaint();
  answerAges(sc, repaint);
  return true;
}

/* AN ANSWER IS NEWS, NOT A FACT (QA 2026-11-04: "Put on 3 pieces." and "You stopped mining the Copper Rock." still stood when
   the window was reopened hours later). The line leaves on its own unless something newer has replaced it. */
export const ANSWER_STANDS_MS = ASK_STANDS_MS;
export function answerAges(sc, repaint) {
  const said = sc.msg;
  if (!said) return;
  /* a number in the browser; under node (the pure tests) a handle that must not hold the process open */
  const timer = /** @type {any} */ (setTimeout(() => { if (sc.msg === said && !sc.pending) { sc.msg = ''; repaint(); } }, ANSWER_STANDS_MS));
  if (timer && timer.unref) timer.unref();
}
