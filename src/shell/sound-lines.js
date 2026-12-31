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
//   createBlessedNote(o)     ?ui=iron: one line for everyone a press blessed, sound or none
//   createLevelNote(o)       ?ui=iron: a Level the hunt's scene never got to play, once its hunt is over
// The other rows (a blow, a fall, a knock, a click, a refusal) are no chime, and the tally's payment is its alert's line.
// Said only when the sound played (src/shell/sound-watch.js), through ChatStore.note(). Display only (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { gold, listWords } from '../render/format.js';
import { itemName, monsterName } from './widgets/bits.js';
import { huntOf } from '../session/hunt-sections.js';
import { alertShown } from './alert-prefs.js';

const levelLine = (name, level) => t('battle.reaches', { a: name, skillName: t('battle.level') + ' ', level, skill: '' });

/**
 * @param {string} id
 * @param {{ev: any, at: any}} d
 * @param {any[]} [heroes]  the account's open CharacterSessions
 * @returns {string|null}
 */
export function cueLine(id, d, heroes) {
  const ev = d.ev, read = d.at.read || {};
  const name = (u) => (read.heroes && (read.heroes.get(u) || {}).name) || (u === read.viewed && read.self && read.self.name) || t('battle.someone');
  if (id === 'levelup') return levelLine(name(ev.u), ev.level);
  if (id === 'boss' || id === 'boss_end') return t('battle.defeats', { a: name(ev.u), b: monsterName(d.at.kindOf(ev.t)) });
  if (id === 'rare') {
    const u = Number.isInteger(ev.u) ? ev.u : read.viewed;
    const own = (heroes || []).find((cs) => { const h = huntOf(cs); return !!h && h.huntId === read.huntId && h.hero.unit === u && (!h.hero.name || h.hero.name === name(u)); });
    return own && alertShown(own, 'rare') ? null : t('shell.rare_drop_for', { name: name(u), item: itemName(ev.item) });
  }
  return null;
}

/** `iron`: under the new interface a Blessing is said once for all it went to (createBlessedNote), and any other line with no gold in it is left out, for the window has already
    answered the press.
    @param {string} id @param {{verb?: string, result?: any}} entry @param {boolean} [iron] @returns {string|null} */
export function askLine(id, entry, iron = false) {
  const paid = entry.result && entry.result.paid, known = Number.isSafeInteger(paid);
  if (iron && (entry.verb === 'blessing_buy' || !known)) return null;
  if (id === 'buy') return known ? t('town.paid', { math: gold(Math.abs(paid)) }) : t('town.bought');
  if (id === 'sell') return known ? t('town.the_shop_paid', { paid: gold(paid) }) : t('town.sold');
  return null;
}

/* one press blesses the party, a purchase at a time: a purchase that starts this soon after the last belongs to it */
const BLESSED_WAIT_MS = 400;
/** ?ui=iron: WHO WAS BLESSED, one line for a press's whole run of purchases ("Blessing received." named nobody; hunting review 2026-12-23). Feed it
    the intent ledger's events. @param {{later: (fn: () => void, ms: number) => any, drop: (id: any) => void, say: (line: string) => void}} o */
export function createBlessedNote({ later, drop, say }) {
  const names = new Set();
  let open = 0, due = null;
  return (kind, entry, name) => {
    if (entry.verb !== 'blessing_buy') return;
    if (due !== null) { drop(due); due = null; }
    if (kind === 'begin') { open += 1; return; }
    open = Math.max(0, open - 1);
    if (entry.result && entry.result.ok) names.add(name || t('battle.someone'));
    if (names.size && !open) due = later(() => { due = null; say(t('town.blessed', { names: listWords(names, 4) })); names.clear(); }, BLESSED_WAIT_MS);
  };
}

/** ?ui=iron: THE LEVEL A HUNT ENDS ON ("Nia reaches Level 4", and never 5, the one that opens recruiting: the hunt ends there before its scene plays the blow;
    hunting review 2026-12-23 H133). `read` is told every hero's Level as the server says it: once its hunt is over, a rise no line has said gets the chime and
    the line. A hero first read says nothing. `heard(line)` is told what the scene's chime said, and answers false for a line already said.
    @param {{chime: () => boolean, say: (line: string) => void}} o */
export function createLevelNote({ chime, say }) {
  const seen = new Map(), said = new Set();
  return {
    heard(line) { const first = !said.has(line); said.add(line); return first; },
    read(slot, name, level, hunting) {
      if (!Number.isInteger(level)) return;
      if (level < seen.get(slot)) { seen.set(slot, level); said.clear(); }   // a death took it: it is reached again
      if (hunting && seen.has(slot)) return;
      const was = seen.get(slot), line = levelLine(name || t('battle.someone'), level);
      seen.set(slot, level);
      if (was === undefined || level <= was || said.has(line)) return;
      said.add(line);
      if (chime()) say(line);
    },
    forget(slot) { seen.delete(slot); },
  };
}
