// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/all-heroes/drag.js — A DRAG ON THE ALL HEROES SCREEN: where it may go says so before it is let go.
//
// Picked up, every hero, Storage and the Rares are marked: `is-can` takes it, `is-no` says why not (a hunt, a full bag). The one under the hand says
// what letting go does ("Move to Aldric", "Equip on Aldric" over its worn set). A stack of the selection brings the whole selection.
// The marks are classes on five boxes; no square is touched. While a drag is on, the grids are not redrawn (a removed source never hears its end).
//
//   startDrag(ctx, root, sc, ev, key)   overDrag(ctx, root, sc, ev) → true when it may drop here   endDrag(root, sc)   dropAt(ctx, root, sc, ev) → { xs, place } | null
// ════════════════════════════════════════════════════════════════════════
import { text, cls } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import { heroAt, heroName, nameIt, resolve } from './state.js';
import { holdWhy } from './moves.js';
import '../../../data/text/late/allheroes.js';
import '../../../data/text/late/details.js';

const TYPE = 'application/x-hearthrise-all-heroes';
const ZONES = '.ah-hero, .ah-store, .ah-rares';

function placeOf(ctx, zone, target, xs) {
  if (zone.classList.contains('ah-rares')) return { rares: true };
  if (zone.classList.contains('ah-store')) {
    const tab = target && target.closest ? target.closest('[data-chest]') : null, open = zone.querySelector('.ah-chests .is-on');
    return { store: (tab || open || { getAttribute: () => '' }).getAttribute('data-chest') || null };
  }
  const cs = heroAt(ctx, zone.getAttribute('data-slot'));
  if (!cs) return null;
  /* over the worn set it goes on; so does a Rare anywhere over the hero, since it lies in no bag */
  return target && target.closest && target.closest('.ah-worn') && xs.length === 1 ? { cs, wear: null } : { cs };
}
const whyNot = (ctx, xs, place) => { const why = xs.map((x) => (x.locked && xs.length > 1 ? t('details.why_locked') : holdWhy(ctx, x, place))); return why.every(Boolean) ? why[0] : ''; };
const says = (xs, place) => (place.rares ? t('allheroes.drop_rares') : place.store !== undefined ? t('allheroes.drop_store')
  : t(place.wear !== undefined || (xs.length === 1 && xs[0].piece && xs[0].cs !== place.cs) ? 'allheroes.drop_equip' : 'allheroes.drop_move', { hero: heroName(place.cs) }));
const taken = (ctx, sc) => (sc.drag || []).map((k) => resolve(ctx, k)).filter(Boolean);

export function startDrag(ctx, root, sc, ev, key) {
  if (sc.pending || !resolve(ctx, key) || !ev.dataTransfer) { ev.preventDefault(); return; }
  sc.drag = sc.sel.has(key) ? [...sc.sel] : [key];
  const xs = taken(ctx, sc);
  ev.dataTransfer.setData(TYPE, sc.drag.join(' '));
  ev.dataTransfer.setData('text/plain', xs.map(nameIt).join(', '));
  ev.dataTransfer.effectAllowed = 'move';
  /* marked a moment later: a box restyled inside dragstart ends the drag in Chrome */
  setTimeout(() => {
    if (!sc.drag) return;
    for (const z of root.querySelectorAll(ZONES)) {
      const place = placeOf(ctx, z, null, xs), bag = place ? whyNot(ctx, xs, place) : ' ', worn = place && place.cs && xs.length === 1 && bag ? whyNot(ctx, xs, { cs: place.cs, wear: null }) : bag, why = bag && worn ? bag : '';
      cls(z, 'is-can', !why);
      cls(z, 'is-no', !!why);
      text(z.querySelector('.ah-say'), why && why !== t('allheroes.why_same') ? why : '');
    }
  }, 0);
}
function zoneOf(ev) { return ev.target && ev.target.closest ? ev.target.closest(ZONES) : null; }

export function overDrag(ctx, root, sc, ev) {
  if (!sc.drag) return false;
  const z = zoneOf(ev), xs = taken(ctx, sc), place = z ? placeOf(ctx, z, ev.target, xs) : null, why = place ? whyNot(ctx, xs, place) : ' ';
  for (const el of root.querySelectorAll(ZONES)) {
    const on = el === z && !why;
    if (el.classList.contains('is-drop') && !on && el.classList.contains('is-can')) text(el.querySelector('.ah-say'), '');
    cls(el, 'is-drop', on);
    if (el === z) text(el.querySelector('.ah-say'), on ? says(xs, place) : why === t('allheroes.why_same') ? '' : why.trim());
  }
  if (!why && ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
  return !why;
}
export function endDrag(root, sc) {
  sc.drag = null;
  for (const z of root.querySelectorAll(ZONES)) { for (const c of ['is-can', 'is-no', 'is-drop']) cls(z, c, false); text(z.querySelector('.ah-say'), ''); }
}
/** What is let go here, and where: null when it may not be. */
export function dropAt(ctx, root, sc, ev) {
  const z = zoneOf(ev), xs = taken(ctx, sc), place = z && xs.length ? placeOf(ctx, z, ev.target, xs) : null, ok = place && !whyNot(ctx, xs, place);
  endDrag(root, sc);
  return ok ? { xs, place } : null;
}
