// ════════════════════════════════════════════════════════════════════════
// src/app/slot-offer.js — THE HERO SLOTS LINE ON "YOUR CHARACTERS".
//
// Every account owns all four hero slots from its first second (Tyler 2026-11-21; 1036-four-starter-slots.sql), so
// nothing is for sale and the line only says how many heroes the account can field and play at once. Every number is
// the server's: the play-at-once limit from the envelope (AccountSession.statedLimit / limit), the slots from the
// roster it read (hr_boot: every owned slot in one answer). Nothing here is authority.
// ONE HERO FIRST (Tyler RD-Q6 a, 2026-11-22): the screen shows the account's heroes and no empty slot beside them while the
// server's recruit press will fill them. An account with no hero sees ONE empty slot, its first. The rest of the company comes
// in one press at Level 5 (1053-recruits.sql, 1136-recruit-any-count.sql: any company of one to three heroes;
// src/shell/windows/recruits-pane.js). A company the server says no press fills sees its empty slots up to the play-at-once
// limit, so no account is ever held below four (lane/recruit-any-count: two or three heroes had neither door).
//
// PURE: strings in, strings out. src/app/boot.js mounts it.
// ════════════════════════════════════════════════════════════════════════

import { t } from '../render/player-text.js';

/* The press the server offers on any hero's row (roster-read.js heroOf `recruits`), or null. */
const offerOf = (held) => held.map((r) => r.recruits).find((o) => o && typeof o === 'object') || null;

/**
 * The roster rows the characters screen shows: every hero (and a hero still to be named), and empty slots only where nothing else
 * fills them: the first owned one while the account has no hero, or, beside heroes, every empty one up to `party` when every hero's
 * row says the server offers no press (`recruits` null; a row that carried no word on it opens nothing). A slot the server did not
 * answer for (`unknown`) is neither: no empty slot shows beside it. Pure.
 * @param rows   AccountSession.roster() rows
 * @param party  the server's play-at-once limit (AccountSession.statedLimit), or null: unsaid, no empty slot shows beside heroes
 */
export function rowsShown(rows, party = null) {
  const all = (Array.isArray(rows) ? rows : []).filter((r) => r && Number.isInteger(r.slot));
  const held = all.filter((r) => r.exists || r.unnamed);
  if (all.some((r) => r.unknown)) return held;
  if (!held.length) return all.slice(0, 1);
  const heroes = held.filter((r) => r.exists);
  const byHand = Number.isInteger(party) && heroes.length > 0 && heroes.every((r) => r.recruits === null);
  const open = byHand ? all.filter((r) => !r.exists && !r.unnamed).slice(0, Math.max(0, party - held.length)) : [];
  return held.concat(open).sort((a, b) => a.slot - b.slot);
}

/** The characters screen's words for a read the server did not answer (`lost`), has not answered yet (`slow`), or a hero it did not open. */
export const askWords = (why) => t(why === 'lost' ? 'slots.no_answer' : why === 'slow' ? 'slots.still_loading' : 'slots.open_lost');
/** A hero opened past the play limit: how many play at once, and what to do. */
export const fullWords = (limit) => t('slots.play_full', { count: limit });

/**
 * The line above the roster: how many heroes this account can still make. '' when its slots are full, and until the
 * server has said. Pure.
 * @param stated  AccountSession.statedLimit(): the server's limit, or null
 * @param limit   AccountSession.limit(): that, under the tab's ceiling
 * @param rows    AccountSession.roster() rows: every slot the account owns, `exists` when a hero is in it
 */
export function playLineOf(stated, limit, rows) {
  if (stated === null) return '';
  const most = Math.min(stated, limit);
  /* A COMPANY THE PRESS FILLS (QA pass 11 F8: no way or word to hero 2): the server's press, at its Level
     and where it is, for one, two or three heroes alike (1136-recruit-any-count.sql) */
  const held = (Array.isArray(rows) ? rows : []).filter((r) => r && r.exists);
  const offer = offerOf(held);
  if (offer && most > 1) return t(offer.ready ? 'slots.play_recruit_now' : 'slots.play_recruit', { have: held.length, most, level: offer.at });
  const empty = (Array.isArray(rows) ? rows : []).filter((r) => r && !r.exists).length;
  return empty ? t('slots.play_to_make', { count: empty }) : '';
}
