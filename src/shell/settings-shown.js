// ════════════════════════════════════════════════════════════════════════
// src/shell/settings-shown.js — WHICH SETTINGS THIS SCREEN HAS: a row or a page it could not use is never offered (a phone has no movable panels, a
// touch screen no keys). Apart from ./settings-model.js, which the first screen loads: only the Settings window asks this.
//   visible(ctx, row)     is the row offered?      pageShown(ctx, id)   is the page?      categoriesFor(ctx, rows, cats)   the categories that have a visible row
// ════════════════════════════════════════════════════════════════════════
import { phoneLook } from '../render/phone-look.js';
import { setStyle, styleOffered } from '../render/ui-style.js';
import { gmOf } from '../session/character-sections.js';
import { write } from './settings-model.js';
import { keylessOn } from './key-words.js';

/* What only a computer's screen draws: its movable panels, its several windows, its look. The new phone screens draw none of it, so none is offered there. */
const DESK = new Set(['ui.hudWindow', 'ui.style', 'ui.windowOpacity', 'ui.stackWindows', 'panel.effects']);
/** Does this screen have the settings page `id`? A phone has no movable panels, and a touch screen no keys. */
export const pageShown = (ctx, id) => !(id === 'hud' && phoneLook(ctx.doc)) && !(id === 'controls' && keylessOn(ctx));

/* A key row (Controls) is listed only where there are keys: never on a touch screen or the phone layout, by tab or by search (QA pass 14). */
export function visible(ctx, row) {
  if (phoneLook(ctx.doc) && (DESK.has(row.id) || (row.bind && row.bind.store === 'hud'))) return false;
  if (row.type === 'hotkey' && keylessOn(ctx)) return false;
  if (row.id === 'ui.style') return !!ctx.doc && styleOffered(ctx.doc.defaultView);
  if (row.id === 'ui.tips' && gmOf(ctx.character)) return false;   // the Game Master has none (launcher-coach.js tipsOn)
  return typeof row.visibleWhen !== 'function' || row.visibleWhen(ctx) !== false;
}

/** A choice is made: the Interface Style is kept here (./settings-model.js does without it, for the first screen), every other row there. */
export const choose = (ctx, row, value) => (row.bind?.store === 'style' ? setStyle(ctx.doc.defaultView, value) : write(ctx, row, value));

export function categoriesFor(ctx, rows, cats) {
  const have = new Set(rows.filter((r) => visible(ctx, r)).map((r) => r.category));
  return cats.filter((c) => have.has(c.id));
}
