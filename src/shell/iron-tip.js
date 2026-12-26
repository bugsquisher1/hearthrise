// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-tip.js — WHERE A HUNT'S TIP STANDS UNDER THE NEW INTERFACE (?ui=iron; hunting review 2026-12-23 H68).
//
// Whole, clear of everything and out of the fight: down the first of its columns that has the room (the Party's, then the Analyzer's), else it
// waits unseen until one has (the loot list gives up its older lines for it first). Today's card (hud-room.js dockCoach) cuts its words to the room it finds, or stands as a strip over the field.
// hud-room.js names the columns and what is in the way; a style write, then the card's own height read back. Stores nothing.
// ════════════════════════════════════════════════════════════════════════
import { coachNeeds } from './hud.js';

/** The first free top down the column `col` ({ left, width }) for a card `need` px tall, one `gap` clear of every box in `way` and of the
    screen's foot, or null. Boxes { left, top, width, height } in one origin. Pure. */
export function tipTop(col, need, way, height, gap) {
  const near = way.filter((q) => q.height > 0 && q.left < col.left + col.width + gap && q.left + q.width + gap > col.left);
  let top = gap;
  for (let hit; (hit = near.find((q) => q.top < top + need + gap && q.top + q.height + gap > top));) top = Math.ceil(hit.top + hit.height + gap);
  return top + need + gap <= height ? top : null;
}

/** Stand `card` in `host` (the hunt bar's widget, whose corner is `from`) in the first of `cols` that holds it whole, else hide it: that column, or null. */
export function standTip(host, card, from, cols, way, height, gap) {
  const set = (k, v) => { if (host.style.getPropertyValue(k) !== v) host.style.setProperty(k, v); };
  host.classList.add('is-coach-docked');
  host.classList.remove('is-coach-tight', 'is-coach-narrow', 'is-coach-out');
  host.style.removeProperty('--coach-h');
  const at = cols.find((col) => {
    set('--coach-cw', Math.floor(col.width) + 'px');
    const top = tipTop(col, coachNeeds(card), way, height, gap);
    if (top === null) return false;
    set('--coach-x', Math.round(col.left - from.left) + 'px');
    set('--coach-y', Math.round(top - from.top) + 'px');
    return true;
  }) || null;
  host.classList.toggle('is-coach-waiting', !at);
  return at;
}
