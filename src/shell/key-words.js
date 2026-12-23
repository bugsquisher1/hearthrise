// ════════════════════════════════════════════════════════════════════════
// src/shell/key-words.js — A WINDOW'S KEY OR A MOUSE'S PRESS NAMED IN A LINE ("Tamsin's tally (Q) → Take Giant Rats"), ONLY WHERE THERE IS ONE.
//
// QA pass 9 F8: the coach named "(Q)" to a phone. A touch screen and the phone layout draw no key cap (shell.css `:root.is-touch`, the mobile
// query), so a line that names one drops it there. QA pass 10: it said "Right-click Liss's tab" to a phone, where that press is a hold.
//   keylessOn(ctx)     this screen has no keys: the touch root class (src/app/boot.js), or the phone layout
//   (a line that keeps its key names the one the window has now: key-map.js withKeys)
//   coachWords(card, inWin, keyless, iron)  a tip card with the words it says where it stands
//   withoutKeys(text)  the line with every window key taken off it, by the keys the windows really have (shell-windows.js), and a hold for a right-click
// ════════════════════════════════════════════════════════════════════════
import { SHELL_WINDOWS } from '../data/shell-windows.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { t } from '../render/player-text.js';
import { withKeys } from './key-map.js';

const LETTERS = SHELL_WINDOWS.map((w) => w.key).filter((k) => typeof k === 'string' && /^[a-z]$/.test(k)).map((k) => k.toUpperCase()).join('');
const KEY = new RegExp(' \\([' + LETTERS + '](?:, [' + LETTERS + '])*\\)', 'g');

/** The line with no window key in it, and no right-click. Pure. */
export const withoutKeys = (text) => String(text).replace(KEY, '').replace(t('coach.press_mouse'), t('coach.press_touch'));

/** A tip card with the words it says where it stands: `inWin` inside the window it points into, `keyless` on a screen with no keys, `iron` under
 *  the new UI (?ui=iron), whose Inventory keeps the loot rules behind More in town and whose Hunts press reads Start Hunt. Pure. */
/* The cards that send a hero into a hunt from the Hunts window: under the new UI its button reads Start Hunt, never Enter (copy-tonight QA #1). */
const START = ['coach.iron_start', 'coach.iron_start_in'];   // out of the window, inside it
const IRON_START = Object.freeze({ to_the_cellar: START, into_the_thicket: START, back_down: START, go_below: ['coach.iron_start_party', 'coach.iron_start_party_in'] });
const ironText = (card, inWin) => {
  if (card.id === 'loot_rules') return t('coach.loot_rules_iv');
  if (card.id === 'talent_point') return t('coach.iron_talents');   // Talents is a window of its own there, not a tab of Character
  if (card.id === 'save_setup') return t(inWin ? 'coach.iron_loadout_in' : 'coach.iron_loadout');
  const key = IRON_START[card.id], hunt = card.done && card.done.hunt;
  return key && HUNT_INDEX[hunt] ? t(key[inWin ? 1 : 0], { ground: HUNT_INDEX[hunt].name }) : null;
};

export function coachWords(card, inWin, keyless, iron) {
  if (iron && card.id === 'save_setup' && card.title !== t('coach.iron_loadout_head')) return coachWords({ ...card, title: t('coach.iron_loadout_head') }, inWin, keyless, iron);
  const text = (!card.said && ((iron && ironText(card, inWin)) || (inWin && card.textIn))) || card.text;
  if (!keyless) { const said = withKeys(text); return said === card.text && !(Array.isArray(card.also) && card.also.some((l) => withKeys(l) !== l)) ? card : { ...card, text: said, also: Array.isArray(card.also) ? card.also.map(withKeys) : card.also }; }
  return { ...card, text: withoutKeys(text), also: Array.isArray(card.also) ? card.also.map(withoutKeys) : card.also };
}

/** Does this screen have no keys to name? */
export function keylessOn(ctx) {
  const root = ctx && ctx.doc ? ctx.doc.documentElement : null;
  return !!(root && root.classList && root.classList.contains('is-touch')) || !!(ctx && typeof ctx.isPhone === 'function' && ctx.isPhone());
}
