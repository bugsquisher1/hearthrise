// ════════════════════════════════════════════════════════════════════════
// src/shell/key-locked.js — A KEY WHOSE WINDOW HAS NOT OPENED YET SAYS WHEN IT WILL (?ui=iron; town review: a new account's T, G, J, E, M
// and Y did nothing and said nothing).
//
//   lockedKeyNote(doc, row, quest)    one line over the dock for a moment: the window's name and "Unlocks at Level 5"
//   pathKeys(doc, ctxOf)      the window manager's `keyable` and `keyShut`: which windows answer their key, and the line for one that does not
//
// The Level is the Path's own (src/session/path-sections.js opensAtLevel), which hides the window's icon until then. `quest`: the quest that opens it (src/session/quest-sections.js stepShuts). Display only.
// ════════════════════════════════════════════════════════════════════════
import { opensAtLevel, pathShows } from '../session/path-sections.js';
import { stepShuts } from '../session/quest-sections.js';
import { questTitle } from './quest-door.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';
import { element, text, style } from '../render/paint.js';

const SHOWN_MS = 4000;
let timer = 0;

export function lockedKeyNote(doc, row, quest = null) {
  const level = opensAtLevel(row.id), view = doc.defaultView;
  if ((!level && !quest) || !view) return;
  let el = doc.querySelector('.hs-key-note');
  if (!el) { el = element(doc, '<p class="hs-key-note" role="status" aria-live="polite"><b></b><span></span><small></small></p>'); doc.body.appendChild(el); }
  text(el.querySelector('b'), row.id === 'hunt-summary' ? t('panes.hunt_summary') : row.label);   // its title under the new UI, "Hunt Report" (hunting review 2026-12-23, H99)
  text(el.querySelector('span'), !quest ? t('shell.key_locked', { level }) : quest.first ? t('shell.key_steps') : t('shell.key_quest', { quest: questTitle(quest.id) }));
  /* a player who knows the genre need not wait: World of Warcraft and Old School RuneScape both let one past their first steps */
  text(el.querySelector('small'), quest ? t(quest.first ? 'shell.key_skip' : 'shell.key_every') : '');
  /* over the dock, where the window's icon will stand */
  const dock = doc.querySelector('.hi-dock'), r = dock ? dock.getBoundingClientRect() : null;
  style(el, 'right', (r ? Math.max(8, Math.round(view.innerWidth - r.right)) : 16) + 'px');
  style(el, 'bottom', (r ? Math.round(view.innerHeight - r.top) + 8 : 180) + 'px');
  el.hidden = false;
  view.clearTimeout(timer);
  timer = view.setTimeout(() => { el.hidden = true; }, SHOWN_MS);
}

/** `ctxOf` is read on the key press: the shell builds its ctx after the window manager. The new top bar always has Heroes, so its key always works. */
export function pathKeys(doc, ctxOf) {
  return {
    keyable: (id) => (id === 'characters' && uiIron(doc)) || pathShows(ctxOf().peers(), ctxOf().account)(id),
    keyShut: (row) => { const shut = stepShuts(ctxOf().peers()); if (uiIron(doc)) lockedKeyNote(doc, row, shut && shut(row.id)); },
  };
}
