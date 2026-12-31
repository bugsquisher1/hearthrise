// ════════════════════════════════════════════════════════════════════════
// src/shell/hero-todo.js — THE ONE THING A PARTY HERO HAS TO DO NOW (Tyler 2026-12-30: "a little icon under the party hero's portrait to go
// there if they have a new ability or something").
//
//   todoOf(cs, shows)     { id, win, n, ids } or null, the first that is so: 'ultimate' an Ultimate Ability learned and not on the bar
//                         (./ultimate-waiting.js), 'ability' ones the hero can use and has in no slot, by the rule that draws the Action Bar's gold
//                         plus (./bar-groups.js groupOffers), 'talents' points Auto-Allocate does not place. `shows(win)`: has the player reached it
//   todoWords(todo)       what waits, in words the game already has
//   patchTodo, pressTodo  the icon itself, on a card of the Party list (widgets/iron-party.js) and on a hero of the top bar in town (widgets/iron-top.js)
//   LINE_HTML, patchTodoLine(root, ctx)   the same for the first hero of the party that has one, as a line on the Hunt Report, a phone's too (reviewed 2026-12-31: two nights with
//                         three empty slots, and the mark under the portrait went unseen). Talent Points have their own place, so they are not said here
//   freshen(cs)           a hero no screen shows is read whole once a Level: its new abilities and points are in no glance (../session/glance.js)
//
// AN ABILITY IS NEW UNTIL ITS PRESS (residue `abilitySeen`): a player who leaves one off the bar is not told of it again, and the bar keeps its plus.
// Every fact is the server's; nothing here gates or spends.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/roster.js';
import '../data/text/late/ironhud.js';
import { attr, prop, text } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { whole } from '../render/format.js';
import { uiIron } from '../render/ui-skin.js';
import { levelOf } from '../session/character-sections.js';
import { stripView } from '../session/glance.js';
import { pathShows } from '../session/path-sections.js';
import { questsOf } from '../session/quest-sections.js';
import { settingsOf } from '../session/hunt-sections.js';
import { nameOf, skillsOf } from '../session/item-sections.js';
import { buildOf, leftOf, talentsOf } from '../session/talent-sections.js';
import { actionName } from './action-facts.js';
import { openSlot } from './bar-draft.js';
import { barGroups, groupOffers } from './bar-groups.js';
import { waitingUltimate } from './ultimate-waiting.js';
import { resetConfigureView } from './windows/configure-action-door.js';

const CFG = 'configure-action', TALENTS = 'talents';
const seenOf = (cs) => (cs.record && cs.record.residue && cs.record.residue.abilitySeen) || [];

/* the abilities with a gold plus on hero `cs`'s bar, and the slot and group the first one not seen yet goes in; null with none, or no free slot */
function plusOf(cs) {
  const set = settingsOf(cs), plan = set && barGroups(set.slots, set.role);
  if (!plan || plan.next === null) return null;
  const offers = groupOffers(plan.groups, set.slots, set.discipline, skillsOf(cs)), seen = seenOf(cs), at = offers.findIndex((o) => o.add.some((id) => !seen.includes(id)));
  return at < 0 ? null : { slot: plan.next, grp: plan.groups[at].id, all: offers.flatMap((o) => o.add), ids: offers.flatMap((o) => o.add).filter((id) => !seen.includes(id)) };
}

/* the points the player has to place: none while Auto-Allocate follows a tree of the weapon in hand */
function pointsOf(cs) {
  const tl = talentsOf(cs);
  return !tl || !tl.hand || (tl.auto && buildOf(tl, tl.hand).follow) ? 0 : leftOf(tl);
}

/** @param {any} cs  @param {(win: string) => boolean} [shows] */
export function todoOf(cs, shows = () => true) {
  if (!cs || !cs.record) return null;
  if (shows(TALENTS) && waitingUltimate(cs)) return { id: 'ultimate', win: TALENTS, n: 1, ids: [] };
  const plus = plusOf(cs);
  if (plus) return { id: 'ability', win: CFG, n: plus.ids.length, ids: plus.ids };
  const n = shows(TALENTS) ? pointsOf(cs) : 0;
  return n ? { id: 'talents', win: TALENTS, n, ids: [] } : null;
}

export const todoWords = (todo) => (todo.id === 'ultimate' ? t('shell.ready_ultimate') : todo.id === 'talents' ? t('roster.talent_points', { count: todo.n, n: whole(todo.n) })
  : t('ironhud.to_add') + ': ' + todo.ids.map((id) => actionName({ type: 'ability', id })).join(', '));

const LAST = new WeakMap();   // the icon -> { cs, todo } it stands for
export const TODO_HTML = '<button type="button" class="hp-todo" data-hs-act="hero-todo" data-app="open-hero" hidden></button>';

/** Paint icon `b` for own hero `cs` (null: another player's, none). `heroes`: this account's open ones; `on`: the one on screen. Dark while First Steps lights a control:
    one lit thing at a time. The press's way (boot.js open-hero) stays written when it goes dark, as the press itself may be what put it out. */
export function patchTodo(b, cs, { doc, heroes, account, on }) {
  const lit = !!(questsOf(on) || {}).step && !!doc.querySelector('[data-coach-ring]'), todo = cs && !lit ? todoOf(cs, pathShows(heroes, account)) : null;
  prop(b, 'hidden', !todo);
  if (!todo) return;
  const words = todoWords(todo);
  LAST.set(b, { cs, todo });
  attr(b, 'data-todo', todo.id);
  attr(b, 'data-slot', String(cs.slot));
  attr(b, 'data-win', todo.win);
  attr(b, 'title', words);
  attr(b, 'aria-label', words);
}

/** Icon `b` was pressed, before boot.js opens its window: a new ability's slot stands ready there. It is marked seen once the press is over, for the icon may turn to the hero's next thing. */
export function pressTodo(b) {
  const { cs, todo } = LAST.get(b) || {}, plus = todo && todo.id === 'ability' ? plusOf(cs) : null;
  if (!plus) return;
  openSlot(cs, plus.slot, 'spells', plus.grp);
  resetConfigureView(cs);
  setTimeout(() => cs.setResidue('abilitySeen', plus.all), 0);
}

export const LINE_HTML = '<p class="hsum-todo" hidden><span></span><button type="button" class="hh-tool" data-hs-act="hero-todo" data-app="open-hero"></button></p>';
export function patchTodoLine(root, ctx) {
  const el = root.querySelector('.hsum-todo'), b = el.querySelector('button'), heroes = [...new Set([ctx.character, ...ctx.peers()])], shows = pathShows(heroes, ctx.account);
  if (!uiIron(ctx.doc)) heroes.forEach(freshen);   // the new interface's Party list asks for itself
  const at = (questsOf(ctx.character) || {}).step ? null : heroes.map((cs) => ({ cs, todo: todoOf(cs, shows) })).find((x) => x.todo && x.todo.id !== 'talents') || null;
  prop(el, 'hidden', !at);
  if (!at) return;
  const { cs, todo } = at, name = nameOf(cs) || '';
  LAST.set(b, { cs, todo });
  attr(b, 'data-slot', String(cs.slot)); attr(b, 'data-win', todo.win);
  attr(el, 'title', todoWords(todo));
  text(el.querySelector('span'), todo.id === 'ultimate' ? name + ': ' + t('shell.ready_ultimate') : t('roster.abilities_n', { name, count: todo.n, n: whole(todo.n) }));
  text(b, t(todo.id === 'ultimate' ? 'roster.open_talents' : 'roster.open_abilities'));
}

const ASKED = new WeakMap();   // CharacterSession -> the Level it was last read whole for
export function freshen(cs) {
  const now = levelOf(stripView(cs)), had = levelOf(cs);
  if (!now || !had || now.level <= had.level || ASKED.get(cs) === now.level) return;
  ASKED.set(cs, now.level);
  cs.load();
}
