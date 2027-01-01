// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron.js — THE NEW CHARACTER SCREEN (?ui=iron), the owner-approved composition (Character, 2026-12-22).
//
//   Overview  Statistics  Outfit  Titles  Faction  Deaths          [face][face][face][face]
//   ( the tab )
//   gold                                                      3 Talent Points  [View Talents]
//
// Loaded with its own sheet (styles/iron-character.css) the first time the window opens under the switch (index.js), so no player without it
// carries a byte. Each tab is its own file; the presses that send an intent are the tabs both interfaces share (outfit.js, titles.js,
// faction.js, deaths.js), so there is one path to the server.
//   iron-facts.js   what the numbers are        iron-parts.js   the niche, a fact row, the cards a pointer opens
//   iron-rename.js  Rename Hero, the quill beside the name
//   iron-overview.js  iron-statistics.js  iron-outfit.js  iron-titles.js  iron-faction.js  iron-deaths.js
// THE FACES are the account's heroes: a press shows that hero here, on the tab that stands. Talents are their own window (the foot's press).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import '../../../data/text/late/sheet.js';
import { IK } from '../../../render/iron-kit.js';
import { rows, text, cls, prop, attr, element } from '../../../render/paint.js';
import { whole, gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { levelOf } from '../../../session/character-sections.js';
import { factionOf } from '../../../session/faction-sections.js';
import { nameOf, goldOf, equipmentOf, imbuesOf, skillLevelsOf, temperStepsOf } from '../../../session/item-sections.js';
import { wornPieceOf } from '../../../session/piece-sections.js';
import { leftOf as pointsLeft, talentsOf } from '../../../session/talent-sections.js';
import { roleIdOf } from '../../../session/party-sections.js';
import { roleName } from '../../role-name.js';
import { paintFace } from '../../face-socket.js';
import { phoneLook } from '../../../render/phone-look.js';
import { leaveAsks } from '../../armed-ask.js';
import { hideTip, showHtml, showTip } from '../item-tip.js';
import { DOLL } from '../inventory/doll.js';
import { retrySheet } from './sheet-ask.js';
import { actGlow } from './glow.js';
import { actTitles } from './titles.js';
import { actFaction } from './faction.js';
import { actDeaths } from './deaths.js';
import { bookOf, cardHtml } from './iron-parts.js';
import { formOverview, overviewHtml, patchOverview } from './iron-overview.js';
import { statisticsHtml, patchStatistics } from './iron-statistics.js';
import { hitsTabHtml, patchHitsTab } from './iron-hits.js';
import { outfitTabHtml, patchOutfitTab, actOutfitTab } from './iron-outfit.js';
import { titlesTabHtml, patchTitlesTab } from './iron-titles.js';
import { factionTabHtml, patchFactionTab } from './iron-faction.js';
import { deathsTabHtml, patchDeathsTab } from './iron-deaths.js';
import { actRename, patchRenamePanel, renamePanelHtml } from './iron-rename.js';

/* a face's crop, in art px (drawn x2) */
const FACE = 16;

/** The tabs: [id, label, html, patch, act]; the ids both interfaces share keep their names (an alert's "Open Titles" names one). */
const TABS = Object.freeze([
  ['sheet', t('sheet.overview'), overviewHtml, patchOverview, null],
  ['stats', t('character.tab_stats'), statisticsHtml, patchStatistics, null],
  ['hits', t('character.tab_hits'), hitsTabHtml, patchHitsTab, null],
  ['outfit', t('sheet.outfit'), outfitTabHtml, patchOutfitTab, actOutfitTab],
  ['titles', t('sheet.titles'), titlesTabHtml, patchTitlesTab, actTitles],
  ['faction', t('factions.tab'), factionTabHtml, patchFactionTab, actFaction],
  ['deaths', t('sheet.deaths'), deathsTabHtml, patchDeathsTab, (ctx, sc, action, ev, el, repaint) => actDeaths(sc, action, ev, el, repaint)],
]);
export const hasTab = (id) => TABS.some(([k]) => k === id);

/** The window's inside. Its root carries the pointer's own act, so a card opens over any row (shell.js routes by the nearest act). */
export function ironHtml() {
  return '<div class="ic-top">' + IK.tabs(TABS.map(([id, label], i) => IK.tab(label, { act: 'cs-tab', on: i === 0, attrs: { 'data-tab': id, 'aria-controls': 'ic-pane-' + id } })).join('')) + '<div class="ic-party" role="group" aria-label="' + esc(t('character.heroes')) + '"></div></div>'
    + '<div class="ic-panes">' + TABS.map(([id, label, html]) => '<div class="ic-pane" role="tabpanel" id="ic-pane-' + id + '" aria-label="' + esc(label) + '" data-pane="' + id + '" hidden>' + html() + '</div>').join('') + '</div>' + renamePanelHtml()
    + '<div class="ic-foot"><i class="ic-coin" aria-hidden="true"></i><b class="ik-gold ic-gold"></b><p class="ic-says" role="status" aria-live="polite"></p><span class="ic-points" hidden><b></b> <span></span></span>'
    + '<button type="button" class="hh-tool ic-talents" data-hs-open="talents" hidden>' + esc(t('sheet.view_talents')) + '</button></div>';
}

const leftOf = (cs) => { const tl = talentsOf(cs); return tl ? pointsLeft(tl) : null; };

function patchParty(root, ctx, book) {
  const all = (ctx.peers ? ctx.peers() : []).filter(Boolean).sort((a, b) => a.slot - b.slot), list = all.length > 1 ? all : [];
  rows(root.querySelector('.ic-party'), list, {
    key: (cs) => String(cs.slot),
    build: (cs) => element(ctx.doc, '<button type="button" class="ik-sock ic-face" data-hs-act="ic-hero" data-slot="' + cs.slot + '"><canvas width="' + FACE * 2 + '" height="' + FACE * 2 + '" aria-hidden="true"></canvas><b></b></button>'),
    patch: (b, cs) => {
      const on = cs.slot === ctx.character.slot, lv = levelOf(cs), name = nameOf(cs) || '', left = leftOf(cs), role = roleName(roleIdOf(cs));
      cls(b, 'is-me', on);
      cls(b, 'is-eq', on);
      attr(b, 'aria-pressed', String(on));
      attr(b, 'aria-label', on ? name : t('character.switch_to', { name }));
      text(b.querySelector('b'), lv ? whole(lv.level) : '');
      paintFace(ctx.doc, b.querySelector('canvas'), cs, FACE);
      attr(b, 'data-ic-tip', book.add('hero:' + cs.slot, { name, sub: role, rows: (lv ? [[t('character.level'), whole(lv.level)]] : []).concat(left ? [[t('character.points', { count: left }), whole(left)]] : []) })['data-ic-tip']);
    },
  });
}

/** Paint everything from the server's sections. `art`: the window's hero painter (index.js artOf). */
export function patchIron(root, ctx, sc, art, again) {
  const cs = ctx.character, book = bookOf(root), side = factionOf(cs) !== null, left = leftOf(cs), purse = goldOf(cs);
  /* the Faction tab is the server's to offer, and an old Talents wish has no tab here */
  if (!hasTab(sc.tab) || (sc.tab === 'faction' && !side)) sc.tab = 'sheet';
  for (const b of root.querySelectorAll('.ik-tab')) {
    const id = b.getAttribute('data-tab'), on = id === sc.tab;
    prop(b, 'hidden', id === 'faction' && !side);
    cls(b, 'is-on', on);
    attr(b, 'aria-selected', String(on));
  }
  for (const p of root.querySelectorAll('.ic-pane')) prop(p, 'hidden', p.getAttribute('data-pane') !== sc.tab);
  patchParty(root, ctx, book);
  text(root.querySelector('.ic-gold'), purse === null ? '' : whole(purse));
  attr(root.querySelector('.ic-gold'), 'aria-label', purse === null ? null : t('town.purse', { gold: gold(purse) }));
  text(root.querySelector('.ic-says'), sc.msg);
  const points = root.querySelector('.ic-points'), view = root.querySelector('.ic-talents');
  prop(points, 'hidden', left === null);
  text(points.firstChild, left === null ? '' : whole(left));
  text(points.lastChild, left === null ? '' : t('character.points', { count: left }));
  prop(view, 'hidden', left === null);
  attr(view, 'class', (left > 0 ? 'hw-primary is-on' : 'hh-tool') + ' ic-talents');
  const [, , , patch] = TABS.find(([id]) => id === sc.tab), pane = root.querySelector('[data-pane="' + sc.tab + '"]');
  if (sc.tab === 'outfit') patchOutfitTab(pane, ctx, sc, book, art, again); else patch(pane, ctx, sc, book);
  patchRenamePanel(root, cs, sc);
  if (sc.tab === 'sheet') art.portrait(pane.querySelector('.ic-portrait'));
  fitIron(root, cs.slot + '|' + sc.tab);
}

// ── THE ROOM ────────────────────────────────────────────────────────────
// The window is one size whatever the tab (iron-character.css .ic), so a tab never moves it; the tabs, the faces and the foot always show and
// what a tab has no room for scrolls inside it. A tab taller than the height the screen leaves takes the SHORT form (data-form="short": the worn
// set in the Inventory's own four rows and a fourth column). Each hero's tab keeps the height it needed in full, so the form is read off that
// and never flips back and forth.
const NEEDS = new WeakMap(), WATCHED = new WeakSet();
/* the Outfit tab's columns scroll by themselves: what the tallest of them hides (the outfits are a list, and scroll at any height) */
const hidden = (pane) => [...pane.querySelectorAll('.ic-outfit > :not(.ic-b)')].reduce((n, e) => Math.max(n, e.scrollHeight - e.clientHeight), 0);

function fitIron(root, key) {
  const frame = root.closest('.hs-win'), body = root.parentElement, view = root.ownerDocument.defaultView;
  if (!frame || !body || !view || !frame.offsetHeight) return;
  root.setAttribute('data-key', key);
  const pane = root.querySelector('.ic-pane:not([hidden])'), needs = NEEDS.get(root) || {};
  const whole = root.getAttribute('data-form') !== 'short', asks = root.offsetHeight - pane.offsetHeight + pane.scrollHeight;
  if (whole) needs[key] = asks + hidden(pane);
  NEEDS.set(root, needs);
  /* a language or a face that needs more than the sheet's height gets it, once: the window grows to the tallest tab seen and never shrinks under the pointer.
     What a column of the Outfit tab hides asks for no height: it scrolls there, and the window keeps its one size */
  if (whole && asks > (parseFloat(root.style.height) || root.offsetHeight) && root.offsetHeight >= Math.floor(parseFloat(view.getComputedStyle(root).height))) root.style.height = asks + 'px';
  const short = (needs[key] || 0) > root.offsetHeight + 1 && !(phoneLook(root.ownerDocument) && root.clientWidth < 560);   // upright on a phone one column scrolls (phone.css)
  attr(root, 'data-form', short ? 'short' : 'full');
  formOverview(root.querySelector('[data-pane="sheet"]'), short);
  if (WATCHED.has(root) || !view.ResizeObserver) return;
  WATCHED.add(root);
  let queued = false;
  const ro = new view.ResizeObserver(() => {
    if (queued) return;
    queued = true;
    view.requestAnimationFrame(() => { queued = false; if (root.isConnected) fitIron(root, root.getAttribute('data-key')); else ro.disconnect(); });
  });
  for (const e of [frame, body, root]) ro.observe(e);
}

/* the worn piece's own card, as the bag's doll shows it, or the empty slot's name */
function slotCard(ctx, b) {
  const cs = ctx.character, slot = b.getAttribute('data-slot'), id = b.getAttribute('data-item'), lv = levelOf(cs);
  if (!id) return showHtml(ctx.doc, b, 'ic|' + slot, () => cardHtml({ name: (DOLL.find(([k]) => k === slot) || [])[1] || '' }), true);
  return showTip(ctx.doc, b, id, { worn: id, skills: skillLevelsOf(cs), level: lv ? lv.level : null, equipment: equipmentOf(cs), piece: wornPieceOf(cs, slot), temper: (temperStepsOf(cs) || {})[slot] || null, imbue: (imbuesOf(cs) || {})[slot] || null });
}

/* a lit word opens its card for the keyboard too: a Tab stop that opened nothing said nothing (the review, 2026-12-24) */
const POINTS = Object.freeze(['mouseover', 'mouseout', 'focusin', 'focusout']);
/* the windows whose open card the keyboard asked for: a focus that leaves takes that one away, never the pointer's */
const KEYED = new WeakSet();
function onPointer(ctx, root, ev) {
  const near = (n) => (n && n.closest ? n.closest('[data-ic-tip], .ic-doll > .ik-sock') : null), el = near(ev.target);
  if (!el || (ev.type === 'focusin' && !ev.target.matches(':focus-visible')) || (ev.type === 'focusout' && !KEYED.has(root))) return;
  if (ev.type === 'focusin') KEYED.add(root); else KEYED.delete(root);
  if (ev.type === 'mouseout' || ev.type === 'focusout') { if (near(ev.relatedTarget) !== el) hideTip(ctx.doc); return; }
  if (!el.hasAttribute('data-ic-tip')) { slotCard(ctx, el); return; }
  const card = bookOf(root).get(el.getAttribute('data-ic-tip'));
  if (card) { const html = cardHtml(card); showHtml(ctx.doc, el, html, () => html); }
}

/** One gesture; true when it was the window's. */
export function actIron(ctx, root, sc, action, ev, el, repaint) {
  if (POINTS.includes(ev.type)) { onPointer(ctx, root, ev); return false; }
  if (ev.type === 'click') {
    /* the root's own act (the pointer's) is nearer than the shell's reading of a press that opens a window, so it is answered here */
    const opens = action === 'ic' && ev.detail < 2 ? ev.target.closest('[data-hs-open]') : null;
    if (opens) { hideTip(ctx.doc); ctx.wm.toggle(opens.getAttribute('data-hs-open')); return true; }
    if (action === 'cs-sheet-retry') { retrySheet(sc); repaint(); return true; }
    if (actRename(ctx, root, sc, action, el, repaint)) return true;
    if (action === 'cs-tab') { sc.tab = el.getAttribute('data-tab'); sc.msg = ''; hideTip(ctx.doc); leaveAsks('character'); repaint(); return true; }
    if (action === 'ic-hero') {
      const slot = Number(el.getAttribute('data-slot')), to = (ctx.peers ? ctx.peers() : []).find((c) => c.slot === slot);
      if (!to || slot === ctx.character.slot || !ctx.goTo) return true;
      /* the tab that stands goes with the window (../../start-open.js) */
      hideTip(ctx.doc);
      leaveAsks('character');
      ctx.goTo(slot, 'character');
      return true;
    }
    if (sc.tab === 'outfit' && actGlow(ctx, action, el, repaint)) return true;
  }
  const act = (TABS.find(([id]) => id === sc.tab) || [])[4];
  return !!act && act(ctx, sc, action, ev, el, repaint);
}
