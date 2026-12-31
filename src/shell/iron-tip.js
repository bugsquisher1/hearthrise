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

/* a door card's width, and its distance from what it points at (px) */
const DOOR_W = 250, DOOR_GAP = 14;
/* a ringed thing taller than this is a panel itself: the card stands at its side, not over it */
const TALL = 120;

/** Where a door's card stands beside the press it names: over a control on the bar, or level with one inside an open panel (`panel`), on the side nearer to it. { x, y, side, tip }: `side` the edge its point is on, `tip` how far along it; `lo` the bar's own left end (the loot list stands beyond it). Boxes in one origin. Pure. */
export function besideSpot(ring, panel, h, width, height, gap, lo = gap, w = DOOR_W) {
  const inside = (v, lo, hi) => Math.round(Math.max(lo, Math.min(hi, v)));
  if (panel) {
    const right = panel.left + panel.width + DOOR_GAP, mid = ring.top + ring.height / 2, fits = { left: right + w + gap <= width, right: panel.left - DOOR_GAP - w >= gap };
    /* the panel's edge the control is nearer to, while the card has its room there */
    const near = ring.left + ring.width / 2 < panel.left + panel.width / 2 ? 'right' : 'left', side = fits[near] || !fits[near === 'left' ? 'right' : 'left'] ? near : near === 'left' ? 'right' : 'left', y = inside(mid - h / 2, gap, height - h - gap);
    return { x: side === 'left' ? Math.round(right) : inside(panel.left - DOOR_GAP - w, gap, width), y, side, tip: inside(mid - y, 14, h - 14) };
  }
  const mid = ring.left + ring.width / 2, x = inside(mid - w / 2, lo, width - w - gap), y = Math.round(ring.top - DOOR_GAP - h);
  /* as tall as its window (the Hunts list): no room over it or under it, so at its side, never off the foot with Next on it (played 2026-12-25) */
  if (y < gap && ring.top + ring.height + DOOR_GAP + h + gap > height) return besideSpot(ring, ring, h, width, height, gap, lo, w);
  /* what the player named is at the top of the screen: under it */
  return y >= gap ? { x, y, side: 'bottom', tip: inside(mid - x, 14, w - 14) }
    : { x, y: Math.round(ring.top + ring.height + DOOR_GAP), side: 'top', tip: inside(mid - x, 14, w - 14) };
}

/** The control the coach rings now on the World and its frame (`doc`), never one inside a window or on the card itself (a quest's Claim), with the panel it stands in, or null. */
export function ringedOnHud(doc) {
  const ring = Array.from(doc.querySelectorAll('[data-coach-ring]')).find((e) => e.getClientRects().length && !e.closest('.hs-win, .hs-pointer'));
  return ring ? { ring, panel: ring.closest('.hi-supwin, .hi-menu, .hs-launch-menu, .hk-tasks') || (ring.offsetHeight > TALL ? ring : null), bar: ring.closest('[data-hs-widget="action-bar"]'), dock: ring.closest('.hi-dock') } : null;
}

/** Stand a door's `card` in `host` (whose corner is `from`) beside `ring`; unseen while its control is not on screen. */
export function standBeside(host, card, from, ring, panel, width, height, gap, lo) {
  host.classList.add('is-coach-docked', 'is-coach-beside');
  host.classList.remove('is-coach-tight', 'is-coach-narrow', 'is-coach-out');
  host.classList.toggle('is-coach-waiting', !ring);
  if (!ring) return;
  const at = besideSpot(ring, panel, card.offsetHeight, width, height, gap, lo);
  const set = (k, v) => { if (host.style.getPropertyValue(k) !== v) host.style.setProperty(k, v); };
  set('--coach-cw', DOOR_W + 'px');
  set('--coach-x', Math.round(at.x - from.left) + 'px');
  set('--coach-y', Math.round(at.y - from.top) + 'px');
  set('--coach-tip', at.tip + 'px');
  if (card.getAttribute('data-side') !== at.side) card.setAttribute('data-side', at.side);
}

/** The card in `host` points at nothing on screen: it stands where the caller puts it. */
export const standApart = (host) => host.classList.remove('is-coach-beside');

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

/* does a card standing at `c` (page px) lie on words or a press of the window? Read at points a finger apart, so a wall or an empty frame is room */
const PRESS = new Set(['BUTTON', 'INPUT', 'IMG', 'CANVAS']), spoken = (e) => PRESS.has(e.tagName) || Array.from(e.childNodes).some((n) => n.nodeType === 3 && n.data.trim());
function hidesWords(sheet, slot, ring, c) {
  const body = sheet.querySelector('.hs-win-body');
  for (let y = c.top + 6; y < c.bottom; y += 14) for (let x = c.left + 6; x < c.right; x += 20) {
    if (sheet.ownerDocument.elementsFromPoint(x, y).some((e) => body.contains(e) && e !== body && !slot.contains(e) && !e.contains(ring) && !ring.contains(e) && spoken(e))) return true;
  }
  return false;
}

/** Does a card `w` wide standing at `x` lie whole in a window `width` wide? Pure. */
export const fitsAcross = (x, w, width, gap) => x >= gap && x + w <= width;

/** Stand the coach's card in a window's own `slot` (shell.js .hs-win-coach) beside `ring`, a control of that window; with none on screen it keeps its band under the title.
    A control in a panel over the window (`.itl-pop`) gets it beside the panel; Start Hunt gets it over the ways to fight, never on them (`.hw-hd-foot`). */
export function standInWindow(slot, ring, gap = 8) {
  const card = slot.querySelector(':scope > .hs-pointer:not(.is-min)'), sheet = slot.parentElement, near = !!card && !!ring && sheet.contains(ring);
  /* over the window's own words it would hide what it is about (reviewed 2026-12-28: Tamsin's pay, the Talent and the Depths under it): that card keeps its band until it changes */
  const band = near && slot.dataset.band === card.dataset.coach;
  slot.classList.toggle('is-near', near && !band);
  if (!near || band) return;
  const from = sheet.getBoundingClientRect(), rel = (el) => { const q = el.getBoundingClientRect(); return { left: q.left - from.left - sheet.clientLeft, top: q.top - from.top - sheet.clientTop, width: q.width, height: q.height }; };
  const panel = ring.closest('.itl-pop'), foot = ring.closest('.hw-hd-foot'), r = rel(ring), f = foot && rel(foot);
  const at = besideSpot(f ? { ...r, top: f.top, height: r.top + r.height - f.top } : r, panel && rel(panel), card.offsetHeight, sheet.clientWidth, sheet.clientHeight, gap);
  /* Talents: over its own checkbox the card lay on the first Talent Tree and its + (week audit 111), so it stands out over the frame's edge */
  if (ring.closest('.itl-foot') && at.side === 'bottom') { at.tip += at.x + 6; at.x = -6; }
  /* a panel as wide as its window leaves no room beside it: the card keeps its band, never half off the screen (played at 1366x768, 2026-12-30: Choose a Talent Tree) */
  if ((panel && !fitsAcross(at.x, card.offsetWidth, sheet.clientWidth, gap)) || (isQuest(card) && hidesWords(sheet, slot, ring, { left: from.left + sheet.clientLeft + at.x, top: from.top + sheet.clientTop + at.y, right: from.left + sheet.clientLeft + at.x + card.offsetWidth, bottom: from.top + sheet.clientTop + at.y + card.offsetHeight }))) { slot.dataset.band = card.dataset.coach; slot.classList.remove('is-near'); return; }
  for (const [k, v] of [['--coach-x', at.x + 'px'], ['--coach-y', at.y + 'px'], ['--coach-tip', at.tip + 'px']]) if (slot.style.getPropertyValue(k) !== v) slot.style.setProperty(k, v);
  if (card.getAttribute('data-side') !== at.side) card.setAttribute('data-side', at.side);
}

/** Is `card` a step of the tutorial (./quest-card.js)? */
export const isQuest = (card) => /^quest_/.test(card.getAttribute('data-tutorial') || '') || !!card.querySelector('.hs-quest-step');

/* The town card's tip stands at least this far in from its corners (shell.css: a 12 px notch, clear of the frame's corner stud). */
const COACH_TIP_IN = 18;
/* HUNG FROM ITS RING (UI-10: docked in the column the card named an icon it no longer pointed at). With nothing above it in the column
   (`clear`) the card stands just under the icon row, so it points at the icon its words are about: it slides left (never right, never onto
   another widget) until the ringed icon is over it, and its tip points up at the ring's middle. Under the Tally, or with no icon ringed
   (a hero's tab, a press inside a window), it has nothing to point at from there: no tip. Answers { right, at } (the card's right edge in
   page px, the tip's middle from that edge) or null. A group's open menu hides the tip (shell.css). */
export function hangFromRing(host, clear, right, top, w, h, shown, gap) {
  const ring = clear ? host.querySelector('.hs-launch[data-coach-ring]') : null;
  if (!ring || w < 2 * COACH_TIP_IN) return null;
  const rb = ring.getBoundingClientRect(), mid = (rb.left + rb.right) / 2;
  let edge = right;
  if (mid < right - w + COACH_TIP_IN) {
    const slid = Math.round(mid - COACH_TIP_IN + w);
    if (!shown.some((q) => q.left < slid && q.right > slid - w && q.top < top + h + gap && q.bottom + gap > top)) edge = slid;
  }
  return { right: edge, at: Math.round(Math.max(COACH_TIP_IN, Math.min(w - COACH_TIP_IN, edge - mid))) };
}
