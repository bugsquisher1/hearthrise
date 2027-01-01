// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/chat-combat.js — THE CHAT WINDOW'S COMBAT TAB (parity CL-01..CL-06).
//
// The combat log: lines from the character's server events only
// (src/hunt-view/combat-log.js), newest at the bottom, filterable by line type
// and by this hero vs the whole party. The filters are a display preference
// (residue `combatLog`, CL-05). Built once inside the chat window
// (src/shell/windows/chat.js); lines are keyed rows (an event id is one line),
// patched in place; the list follows the newest line until the player scrolls up.
// THE LINES COME FIRST (2026-11-04: at the window's default size the nine filters
// and the empty input left the log 0 px, so the words Tyler pointed at for a miss
// could not be read): the type filters fold under one press, which says how many
// are off, and this tab shows no input (hunt.css).
// ════════════════════════════════════════════════════════════════════════
import { LOG_TYPES } from '../../data/combat-text.js';
import { logFor } from '../../hunt-view/combat-log.js';
import { huntOf } from '../../session/hunt-sections.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';

/* A LOG AT ITS FOOT STAYS AT ITS FOOT when its box changes size (2026-10-24: Chat opened at 1440x900 on its
   oldest lines — the lines were written before the window had its height, then the dock capped it). Only the
   player lets go of the foot, by scrolling UP; a box that shrank under a pinned log is pinned again, and reaching
   the foot again pins it. Every log of the chat window, talk and combat. */
const PINNED = new WeakMap();
const atFoot = (list) => list.scrollTop + list.clientHeight >= list.scrollHeight - 4;
/** Is this log following its newest line? */
export const isPinned = (list) => PINNED.get(list) || atFoot(list);
/** Follow `list` from now on. True when its first lines need no scroll here: its box's watcher takes it to its foot once it is laid out, before it is shown
    (asked for at once, a screen half built was laid out for it, 3 ms of a hero switch). */
export function keepPinned(list) {
  PINNED.set(list, true);
  let last = 0;
  list.addEventListener('scroll', () => {
    const top = list.scrollTop;
    if (atFoot(list)) PINNED.set(list, true);
    else if (top < last) PINNED.set(list, false);
    last = top;
  }, { passive: true });
  const RO = list.ownerDocument.defaultView && list.ownerDocument.defaultView.ResizeObserver;
  if (typeof RO === 'function') new RO(() => { if (PINNED.get(list)) list.scrollTop = list.scrollHeight; }).observe(list);
  return typeof RO === 'function';
}

function prefsOf(cs) {
  const p = cs && cs.record && cs.record.residue && cs.record.residue.combatLog;
  return { off: new Set((p && p.off) || []), scope: (p && p.scope) || 'party' };
}

/** The Combat pane's skeleton. */
export function combatHtml() {
  return '<div class="hc-filters">'
    + '<span class="ha-scope" role="group" aria-label="' + t('social.whose_lines') + '">'
    + '<button type="button" class="hh-tool" data-hs-act="scope" data-scope="hero" aria-pressed="false">' + t('social.this_hero') + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="scope" data-scope="party" aria-pressed="true">' + t('social.party') + '</button></span>'
    + '<details class="hc-more"><summary class="hh-tool is-link">' + t('controls.filter') + '</summary><span class="hc-types" role="group" aria-label="' + t('social.line_types') + '">'
    + LOG_TYPES.map((lt) => '<label class="hc-type"><input type="checkbox" data-hs-act="type" data-type="' + esc(lt.id) + '" checked> ' + esc(lt.label) + '</label>').join('')
    + '</span></details></div>'
    + '<ol class="hc-log is-combat" aria-live="off"></ol><p class="hh-empty hc-none is-combat"></p>';
}

/** The Combat tab's empty line: a hunt that ended with nothing logged ran while this hero was off screen (only the hero on screen streams its
    fight, CLAUDE.md §6; the server keeps no fight to read back), so it says the log is kept on screen only, never "No combat yet" after a hunt
    (QA pass 9: a party member's tab, right after a shared hunt). `logged`: lines in the log, shown or filtered. Pure. */
export function combatEmptyWords(h, logged) {
  return h && h.ended && !logged ? t('log.unviewed') : t('log.none');
}

/** Patch the Combat pane inside `pane`. */
export function patchCombat(pane, ctx) {
  const cs = ctx.character;
  const prefs = prefsOf(cs);
  const h = huntOf(cs);
  const me = h ? h.hero.unit : null;
  for (const b of pane.querySelectorAll('[data-scope]')) attr(b, 'aria-pressed', String(b.getAttribute('data-scope') === prefs.scope));
  for (const c of pane.querySelectorAll('input[data-type]')) prop(c, 'checked', !prefs.off.has(c.getAttribute('data-type')));
  /* folded away, a filter that is off still has to say so, or its lines just seem to be missing */
  text(pane.querySelector('.hc-more summary'), prefs.off.size ? t('controls.filter_off', { count: prefs.off.size }) : t('controls.filter'));
  const all = cs ? logFor(cs).lines() : [];
  const shown = all.filter((l) => !prefs.off.has(l.type) && (prefs.scope === 'party' || l.units.includes(me)));
  const list = pane.querySelector('.hc-log.is-combat');
  const atBottom = !(!PINNED.has(list) && keepPinned(list)) && isPinned(list);
  rows(list, shown, {
    key: (l) => l.key,
    build: (l) => element(ctx.doc, '<li class="hc-line is-' + esc(l.type) + (l.quiet ? ' is-quiet' : '') + '"></li>'),
    patch: (li, l) => text(li, l.text),
  });
  text(pane.querySelector('.hc-none.is-combat'), combatEmptyWords(h, all.length));
  cls(pane.querySelector('.hc-none.is-combat'), 'is-on', !shown.length);
  if (atBottom) list.scrollTop = list.scrollHeight;
}

/** The Combat pane's filters. Returns true when the event was one of them. */
export function actCombat(ctx, pane, action, ev, el) {
  const cs = ctx.character;
  const prefs = prefsOf(cs);
  if (action === 'scope' && ev.type === 'click') {
    cs.setResidue('combatLog', { off: Array.from(prefs.off), scope: el.getAttribute('data-scope') });
  } else if (action === 'type' && ev.type === 'change') {
    const id = el.getAttribute('data-type');
    if (el.checked) prefs.off.delete(id); else prefs.off.add(id);
    cs.setResidue('combatLog', { off: Array.from(prefs.off), scope: prefs.scope });
  } else return false;
  patchCombat(pane, ctx);
  return true;
}
