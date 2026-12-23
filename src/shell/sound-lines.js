// ════════════════════════════════════════════════════════════════════════
// src/shell/sound-lines.js — A CHIME SAYS WHAT HAPPENED, IN THE CHAT'S SYSTEM TAB (Tyler 2026-12-19: "if you're gonna make a
// chiming sound, at least tell me what happened in the system chat"). No pop-up: one quiet line.
//
//   cueLine(id, d, heroes)   PURE: the line of a hunt cue that sounded (its row `id`, the cue's detail `d`), or null
//                              boss     who felled which boss
//                              levelup  the hero and its new Level
//                              rare     whose find and what. An own hero's is the rare-drop alert's already (alerts.js, which the chat
//                                       follows), so it is said here only when that hero's rare alerts are switched off
//   askLine(id, entry)       PURE: the line of an accepted buy or sale that sounded: what the server says was paid, or null
// The other rows (a blow, a fall, a knock, a click, a refusal) are no chime, and the tally's payment is its alert's line.
// Said only when the sound played (src/shell/sound-watch.js), through ChatStore.note(). Display only (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { gold } from '../render/format.js';
import { itemName, monsterName } from './widgets/bits.js';
import { huntOf } from '../session/hunt-sections.js';
import { alertShown } from './alert-prefs.js';

/**
 * @param {string} id
 * @param {{ev: any, at: any}} d
 * @param {any[]} [heroes]  the account's open CharacterSessions
 * @returns {string|null}
 */
export function cueLine(id, d, heroes) {
  const ev = d.ev, read = d.at.read || {};
  const name = (u) => (read.heroes && (read.heroes.get(u) || {}).name) || (u === read.viewed && read.self && read.self.name) || t('battle.someone');
  if (id === 'levelup') return t('battle.reaches', { a: name(ev.u), skillName: t('battle.level') + ' ', level: ev.level, skill: '' });
  if (id === 'boss') return t('battle.defeats', { a: name(ev.u), b: monsterName(d.at.kindOf(ev.t)) });
  if (id === 'rare') {
    const u = Number.isInteger(ev.u) ? ev.u : read.viewed;
    const own = (heroes || []).find((cs) => { const h = huntOf(cs); return !!h && h.huntId === read.huntId && h.hero.unit === u && (!h.hero.name || h.hero.name === name(u)); });
    return own && alertShown(own, 'rare') ? null : t('shell.rare_drop_for', { name: name(u), item: itemName(ev.item) });
  }
  return null;
}

/** `iron`: under the new interface a Blessing is named (the purchase answers no price), and any other line with no gold in it is left out, for the window has already
    answered the press.
    @param {string} id @param {{verb?: string, result?: any}} entry @param {boolean} [iron] @returns {string|null} */
export function askLine(id, entry, iron = false) {
  const paid = entry.result && entry.result.paid, known = Number.isSafeInteger(paid);
  if (iron && entry.verb === 'blessing_buy') return t('town.blessed');
  if (iron && !known) return null;
  if (id === 'buy') return known ? t('town.paid', { math: gold(Math.abs(paid)) }) : t('town.bought');
  if (id === 'sell') return known ? t('town.the_shop_paid', { paid: gold(paid) }) : t('town.sold');
  return null;
}
