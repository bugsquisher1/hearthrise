// ════════════════════════════════════════════════════════════════════════
// src/shell/window-head.js — ONE HEADER FOR EVERY WINDOW, ITS WAY BACK, ITS PAGES, AND ONE GOLD BUTTON.
//
// The UX flow audit (2026-11-11, lane/d-ux-flow-audit AUDIT.md "The way back", "Header", "Gold buttons") found three
// wordings of back in three places, key chips on some heads and not others, and up to three gold buttons in one
// window. Every window now wears the same band, built from its row in src/data/shell-windows.js:
//   glyph · Back · title · ? · key · Close
//   Back     the glossary's word (src/data/text/controls.js). It shows only when there is somewhere to go: the window's
//            own inner page (a renderer's `inner(ctx, body)` names the act that leaves it: a skill's rows, a phone's
//            hunt page, a Settings page, a Market listing), else the page it shows (Monster facts in Hunts), else the
//            window it was opened from (window-manager.js back). Its tooltip names where it goes.
//   ?        on a row with `help` or a glossary word (src/data/glossary.js wordsOf): folded under the band until pressed, its help
//            line first, then the window's game words with their tips (src/render/gloss.js), so the ? teaches words, not the title.
//   key      the row's shortcut, as before; a touch screen hides it (shell.css).
// A PAGE (window-manager.js pageOf) is drawn in its host's frame: a second body, marked with the page's own
// [data-hs-win], so its renderer's acts, its refresh and the coach's hooks find it as they found the window.
// THE ONE GOLD (ART_DIRECTION §9, one primary per view): oneGold keeps one gold plate per window, a pending
// confirmation's first, then the window's own, then the coach card's; any other plate showing is drawn steel
// (.is-second). It runs on the display tick while the page is still laid out, so it forces no layout.
//
// The shell (src/shell/shell.js) calls these; the pure parts (pickGold, helpLine) are tests/shell-core.mjs's.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';
import { attr, text, cls } from '../render/paint.js';
import { keyLabel, glyphSvg } from './launcher.js';
import { keyOf } from './key-map.js';
import { keylessOn } from './key-words.js';
import { wordsOf } from '../data/glossary.js';
import { glossListHtml, pressGloss } from '../render/gloss.js';
import { IK } from '../render/iron-kit.js';
import { uiIron } from '../render/ui-skin.js';
import { hallOf } from './inside.js';
import { patchSides, pressSide, sideOf } from './sides.js';

/** The gold plates (shell.css THE ONE PRIMARY). */
export const GOLD = '.hw-primary, .hh-tool.is-primary';
/* A pending confirmation outranks the window's own primary: it is the question the player was just asked. So does the item just picked (?ui=iron:
   the Item Details window beside the Inventory, inventory/iron-item.js). */
const CONFIRM = '.hw-confirm, [role="alertdialog"], .is-confirm, .iv-item';
const ZONE_RANK = Object.freeze({ confirm: 0, body: 1, coach: 2 });

/** A window's help line: its row's sentence, then "H opens this window." when there is a key to press. Pure. */
export function helpLine(row, touch) {
  if (!row || !row.help) return '';
  const key = row.key && !row.noShortcut && !touch ? ' ' + t('windows.key_line', { key: keyLabel(keyOf(row)) }) : '';
  return t(row.help) + key;
}

/** A window's keys under its help line (the row's helpKeys, none on a touch screen): one item a hint, the words before the
    first " to " set apart as the key. The list wraps whole; the gap is the separator. Pure. */
export function keysHtml(row, touch) {
  if (!row || !row.helpKeys || !row.helpKeys.length || touch) return '';
  const hint = (h) => { const at = h.indexOf(' ' + t('windows.key_to') + ' '); return at < 0 ? esc(h) : '<kbd>' + esc(h.slice(0, at)) + '</kbd>' + esc(h.slice(at)); };
  return '<ul class="hs-help-keys">' + row.helpKeys.map((id) => '<li>' + hint(t(id)) + '</li>').join('') + '</ul>';
}

/** A window's band on this screen: no key in its help line on a touch screen or the phone layout (key-words.js; QA pass 14). */
/* under ?ui=iron every frame also carries the kit's corner fire (src/render/iron-kit.js; iron.css IRON · kit); the switch off draws today's band only */
export const headFor = (ctx, row) => (uiIron(ctx.doc) ? headHtml(row.ironHelp ? { ...row, help: row.ironHelp } : row, ctx.glyphs, keylessOn(ctx)) + IK.fire() : headHtml(row, ctx.glyphs, keylessOn(ctx)));

/** Every open window's band with the keys as they are now (the player changed one: play-prefs.js). */
export function patchHeadKeys(ctx) {
  const rows = ctx.wm.rows(), touch = keylessOn(ctx);
  for (const box of ctx.doc.querySelectorAll('.hs-win[data-hs-win]')) {
    const row = rows.find((r) => r.id === box.getAttribute('data-hs-win')), chip = box.querySelector(':scope > .hs-win-head .hs-key'), line = box.querySelector(':scope > p.hs-win-help, :scope > .hs-win-help > p');
    if (!row || !row.key) continue;
    if (chip) chip.outerHTML = keyChip(keyOf(row));
    if (line) text(line, helpLine(row, touch));
  }
}

/** A window's game words under its ?: the glossary list of every row that names this window. Pure. */
export const wordsHtml = (row) => (row ? glossListHtml(wordsOf(row.id).map((w) => w.id)) : '');

/** The window's key, shown as a keycap the player reads, never a button they press: the steel square it wore read as a
    dead control (Tyler's live play 2026-12-20, "What does the O do it's not clickable"). Its tooltip says what it is. Pure. */
export function keyChip(key) {
  const tip = esc(t('windows.key_line', { key: keyLabel(key) }));
  return '<kbd class="hs-key" title="' + tip + '" aria-label="' + tip + '">' + esc(keyLabel(key)) + '</kbd>';
}

/** The band every window wears, then its folded help: the help line, its keys when the row lists them, then the window's words. */
export function headHtml(row, glyphs, touch) {
  const id = esc(row.id);
  const line = helpLine(row, touch);
  const keys = line ? keysHtml(row, touch) : '';
  const words = wordsHtml(row);
  /* the ? shows when there is anything to fold under it */
  const help = line || words;
  return '<header class="hs-win-head" data-hs-drag="' + id + '">' + glyphSvg(glyphs, row.glyph)
    + '<button type="button" class="hs-back" data-hs-back="' + id + '" hidden>&lsaquo; ' + esc(t('controls.back')) + '</button>'
    + '<h2 class="hs-win-title"><span class="hs-win-crumb" hidden></span><span class="hs-win-name">' + esc(row.title || row.label) + '</span></h2>'
    + (help ? '<button type="button" class="hs-help" data-hs-help="' + id + '" aria-expanded="false" aria-label="' + esc(t('windows.help')) + '">?</button>' : '')
    + (row.key ? keyChip(keyOf(row)) : '')
    + '<button type="button" class="hs-close" data-hs-close="' + id + '" aria-label="' + esc(t('coach.close_card', { title: row.label })) + '">' + glyphSvg(glyphs, 'uiClose') + '</button></header>'
    + (keys || words ? '<div class="hs-win-help" hidden>' + (line ? '<p>' + esc(line) + '</p>' : '') + keys + words + '</div>'
      : line ? '<p class="hs-win-help" hidden>' + esc(line) + '</p>' : '');
}

/** The frame's own body (never a page's). */
export const ownBody = (frame) => frame.querySelector(':scope > [data-hs-body]:not(.is-page)');
/** The body a [data-hs-win] box draws into: a page is its own body. */
export const bodyOf = (box) => (box.hasAttribute('data-hs-body') ? box : box.querySelector(':scope > [data-hs-body]:not(.is-page)'));

/**
 * Show `pageId` in `frame` instead of its own body (or no page: null). Returns the page's body when one was CREATED
 * (the shell draws it), else null.
 */
export function showPage(frame, pageId) {
  const own = ownBody(frame);
  let page = frame.querySelector(':scope > .hs-win-body.is-page');
  if (page && page.getAttribute('data-hs-win') !== pageId) { page.remove(); page = null; }
  /* a page stands in its host's own size where the host's sheet asks for it (iron-loadouts.css; town review T106: 507 px, then 445, then 672 as a slot filled) */
  if (pageId && !page && !own.hidden && frame.offsetHeight > 0) frame.style.setProperty('--hs-own-h', frame.offsetHeight + 'px');
  attr(own, 'hidden', !!pageId);
  cls(frame, 'has-page', !!pageId);
  if (!pageId || page) return null;
  page = frame.ownerDocument.createElement('div');
  page.className = 'hs-win-body is-page';
  page.setAttribute('data-hs-body', '');
  page.setAttribute('data-hs-win', pageId);
  own.after(page);
  return page;
}

/** The band's Back, crumb and title as the window stands now (writes nothing when nothing changed). */
export function paintHead(frame, ctx, renderers) {
  const wm = ctx.wm, id = frame.getAttribute('data-hs-win'), row = wm.row(id);
  if (!row) return;
  const pageId = wm.pageIn(id);
  const render = renderers[id];
  /* a window's own inner page first (never while a page covers it), then the window manager's way back */
  const page = pageId ? wm.row(pageId) : null, one = !!page && hallOf(ctx.doc, page) === hallOf(ctx.doc, row);   // two pages of one place: no way back to itself
  const inner = !pageId && render && typeof render.inner === 'function' ? render.inner(ctx, ownBody(frame)) : null;
  const to = inner || one ? null : wm.backTo(id);
  const back = frame.querySelector(':scope > .hs-win-head .hs-back');
  attr(back, 'hidden', !(inner || to));
  attr(back, 'data-hs-act', inner || null);
  const target = to && wm.row(to);
  attr(back, 'title', target ? t('windows.back_to', { window: target.title || target.label }) : null);
  /* a window that names what it shows now (the Tower window on its Catacombs tab) says so through its renderer's `title`; else its row's */
  const own = render && typeof render.title === 'function' ? render.title(ctx) : null;
  attr(frame.querySelector(':scope > .hs-win-head .hs-close'), 'aria-label', t('coach.close_card', { title: own || row.label }));
  const crumb = frame.querySelector(':scope > .hs-win-head .hs-win-crumb');
  attr(crumb, 'hidden', !page || one);
  /* the arrow is text, so a reader gets "Hunts › Mill Cellar", not "HuntsMill Cellar" */
  text(crumb, page && !one ? (own || row.title || row.label) + ' › ' : '');
  const named = hallOf(ctx.doc, page || row), says = sideOf(ctx.doc, id) && !page ? wm.row('characters').label : page ? (named.title || named.label) : (own || named.title || named.label);
  text(frame.querySelector(':scope > .hs-win-head .hs-win-name'), says);
  patchSides(frame, ctx);
  attr(frame, 'aria-label', says);   // a reader hears the window by the name it shows (./window-focus.js)
}

/* the help lies over the body and scrolls inside it (iron.css), so it never takes the buttons' room: in a hunt at 1366 by 641 it stood the bag 269 px below its window (words audit 136) */
function overBody(frame, help) {
  const b = ownBody(frame), px = (n) => Math.max(0, n) + 'px';
  for (const [k, v] of [['top', b.offsetTop], ['left', b.offsetLeft], ['right', frame.clientWidth - b.offsetLeft - b.offsetWidth], ['bottom', frame.clientHeight - b.offsetTop - b.offsetHeight]]) help.style.setProperty('--help-' + k, px(v));
}

/** A press on the band's Back (with no act of a renderer's own), its ?, or a glossary word: handled here. False for any other press. */
export function pressHead(ctx, el) {
  if (!el) return false;
  if (el.hasAttribute('data-gloss')) return pressGloss(el);
  if (el.hasAttribute('data-hs-side')) return pressSide(ctx, el);
  if (el.hasAttribute('data-hs-back')) { ctx.wm.back(el.getAttribute('data-hs-back')); return true; }
  if (el.hasAttribute('data-hs-help')) {
    const open = el.getAttribute('aria-expanded') !== 'true';
    const frame = el.closest('.hs-win'), help = frame.querySelector(':scope > .hs-win-help');
    attr(el, 'aria-expanded', String(open));
    if (open) overBody(frame, help);
    attr(help, 'hidden', !open);
    return true;
  }
  return false;
}

/** Which gold plate stays gold: [{ zone: 'confirm' | 'body' | 'coach', shown }] -> its index, or -1 when none shows. Pure. */
export function pickGold(list) {
  let best = -1;
  (list || []).forEach((g, i) => {
    if (!g || !g.shown || !(g.zone in ZONE_RANK)) return;
    if (best < 0 || ZONE_RANK[g.zone] < ZONE_RANK[list[best].zone]) best = i;
  });
  return best;
}

/** One gold plate in `frame`; every other one showing is drawn steel. Read the layout before anything writes to it. */
export function oneGold(frame) {
  const plates = Array.from(frame.querySelectorAll(GOLD));
  if (!plates.length) return;
  const list = plates.map((b) => ({
    zone: b.closest('.hs-win-coach') ? 'coach' : b.closest(CONFIRM) ? 'confirm' : 'body',
    shown: b.getClientRects().length > 0,
  }));
  const keep = pickGold(list);
  plates.forEach((b, i) => cls(b, 'is-second', list[i].shown && i !== keep));
}

/** ?ui=iron: a title too long for its centred plate (a small window's "The Great Hearth", "Training Yard", "Leaderboard": the walkthrough
    2026-12-22 read "The Gr") takes the long plate (iron.css .hs-win-head.is-long): the free rail beside the cells, the name onto its caps,
    so a title is never cut. Decided once a name and width, by the centred plate's own overflow; read on the display tick with oneGold. */
export function fitTitle(frame) {
  const head = frame.querySelector(':scope > .hs-win-head'), title = head && head.querySelector(':scope > .hs-win-title');
  if (!title) return;
  const key = title.textContent + '|' + head.clientWidth;
  if (head.getAttribute('data-fit') === key) return;
  head.classList.remove('is-long');
  head.classList.toggle('is-long', title.scrollWidth > title.clientWidth + 1);
  head.setAttribute('data-fit', key);
}
