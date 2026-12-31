// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings.js — SETTINGS: ONE WINDOW, BUILT FROM THE REGISTRY.
//
// Holds no setting of its own. Every row, category and default is data in
// src/data/settings.js; how a row is read and written is src/shell/settings-model.js.
// A feature adds a setting by adding a row there, never here.
//
// Desktop: category tabs down the left, the chosen category's page on the right.
// Phone sheet: the category list first, then one page with a Back button.
// Search filters every category by label and help text at once. Built once;
// patched in place through paint.js, so a search or a toggle never rebuilds it.
// ════════════════════════════════════════════════════════════════════════
import { SETTINGS, SETTING_CATEGORIES } from '../../data/settings.js';
import { read, search } from '../settings-model.js';
import { choose, visible, categoriesFor } from '../settings-shown.js';
import { keyLabel } from '../launcher.js';
import { attr, cls, prop, text } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { keylessOn, withoutKeys } from '../key-words.js';
import { uiIron } from '../../render/ui-skin.js';
import { bodyLoader } from '../body-loader.js';
import { lazySheet } from '../lazy-sheet.js';
import { actDiscord, keptOf, linkHtml, patchLink, pressDiscord } from './settings-discord.js';

/* THE NEW INTERFACE (?ui=iron): the approved Settings (./settings-iron.js), its words and its sheet fetched with it the first time it is drawn;
   players on today's look never load any of it. The registry and the ways a setting is read and written are one. */
const IRON = bodyLoader(new URL('./settings-iron.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading',
  lazySheet(new URL('../../styles/iron-settings.css', import.meta.url).href + new URL(import.meta.url).search, 'iron-settings'));

const isLink = (r) => r.id === 'social.link';

function control(r) {
  if (isLink(r)) return linkHtml().press;
  const sid = 'data-sid="' + esc(r.id) + '" data-hs-act="set"';
  const label = 'aria-label="' + esc(r.label) + '"';
  if (r.type === 'toggle') {
    const f = r.bind.store === 'float' ? ' data-float="' + esc(r.bind.type) + '" data-target="' + esc(r.bind.target) + '"' : '';
    return '<input type="checkbox" ' + sid + f + ' ' + label + '>';
  }
  if (r.type === 'choice') return '<select class="st-select" ' + sid + ' ' + label + '>' + r.options.map((o) => '<option value="' + esc(o.value) + '"' + (o.off ? ' disabled' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>';
  /* A slider shows its value beside it (the window opacity: "80%"). */
  if (r.type === 'slider') return '<input type="range" min="' + r.options.min + '" max="' + r.options.max + '" step="' + (r.options.step || 1) + '" ' + sid + ' ' + label + '>'
    + '<output class="st-val" aria-hidden="true"></output>';
  if (r.type === 'action') return '<button type="button" class="hh-tool is-link" data-hs-act="run" data-sid="' + esc(r.id) + '">' + esc(r.label) + '</button>';
  if (r.type === 'note') return '';
  return '<kbd class="hs-key">' + esc(keyLabel(r.key)) + '</kbd>';
}

/** A Help note's lines as this screen reads them: every window key taken off where there are no keys (key-words.js withoutKeys). Pure. */
export const noteLines = (help, keyless) => String(help || '').split('\n').map((l) => (keyless ? withoutKeys(l) : l));

function rowHtml(r) {
  /* A control's whole line is its LABEL (QA phone playtest 10-24: a press on the words did nothing and the box was
     13 px): the words and the box are one press, as tall as the line (hunt.css makes it 44 px on a phone). */
  const set = r.type === 'toggle' || r.type === 'choice' || r.type === 'slider';
  const open = set ? '<label class="st-line">' : '<div class="st-line">';
  const head = '<span class="st-label">' + (r.type === 'action' && !isLink(r) ? '' : esc(r.label)) + '</span>';
  /* A note (Help: how the game works) is read, not set: its label heads it and its help is the text. */
  if (r.type === 'note') return '<div class="st-row is-note" data-row="' + esc(r.id) + '"><h4 class="st-label">' + esc(r.label) + '</h4>' + r.help.split('\n').map((l) => '<p class="st-help">' + esc(l) + '</p>').join('') + '</div>';
  /* a key's row and a combat number's say it in their label: their help comes on a hover (hunt.css) */
  const said = r.type === 'hotkey' || r.bind.store === 'float';
  return '<div class="st-row' + (said ? ' is-said' : '') + '" data-row="' + esc(r.id) + '" title="' + esc(r.help) + '">' + open + head + control(r)
    + (set ? '</label>' : '</div>') + '' + r.help.split('\n').map((l) => '<p class="st-help">' + esc(l) + '</p>').join('') + (isLink(r) ? linkHtml().under : '') + '</div>';
}

/** The skeleton (built once). */
export function renderSettings(ctx) {
  if (ctx && uiIron(ctx.doc)) return '<div class="st is-iron si"></div>';
  const tabs = SETTING_CATEGORIES.map((c) => '<button type="button" class="st-tab" data-hs-act="cat" data-cat="' + esc(c.id) + '">' + esc(c.label) + '</button>').join('');
  const pages = SETTING_CATEGORIES.map((c) => '<section class="st-page" data-page="' + esc(c.id) + '"><h3 class="hs-sub">' + esc(c.label) + '</h3>'
    + '<p class="hs-note">' + esc(c.blurb) + '</p>' + SETTINGS.filter((r) => r.category === c.id).map(rowHtml).join('') + '</section>').join('');
  return '<div class="st" data-view="list">'
    + '<div class="st-find"><input type="search" class="st-search" data-hs-act="search" placeholder="' + t('panes.search_settings') + '" aria-label="' + t('panes.search_settings') + '" autocomplete="off"></div>'
    + '<div class="st-body"><nav class="st-tabs" aria-label="' + t('panes.setting_categories') + '">' + tabs + '</nav>'
    + '<div class="st-pages">' + pages
    + '<p class="hs-note st-none" hidden>' + t('panes.no_setting_matches_that') + '</p></div></div></div>';
}

renderSettings.events = ['input'];

renderSettings.patch = function patchSettings(body, ctx) {
  const root = body.querySelector('.st');
  if (!root) return;
  if (uiIron(ctx.doc)) {
    if (!IRON.body) { text(root, IRON.words()); IRON.load(() => ctx.refresh('settings')); return; }
    if (!root.firstElementChild) text(root, '');
    IRON.body.patchIron(root, ctx, ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('settings') : null);
    return;
  }
  /* a door asked for one category (the fight settings' Effects: window-manager.js openTab) */
  const want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('settings') : null;
  if (want && SETTING_CATEGORIES.some((c) => c.id === want)) { attr(root, 'data-cat', want); attr(root, 'data-view', 'page'); attr(root, 'data-q', null); }
  const q = root.getAttribute('data-q') || '';
  const found = new Set(search(SETTINGS, q).map((r) => r.id));
  const live = categoriesFor(ctx, SETTINGS, SETTING_CATEGORIES).map((c) => c.id);
  let active = root.getAttribute('data-cat');
  if (!live.includes(active)) active = live[0] || '';
  let any = false;
  const keyless = keylessOn(ctx);
  for (const r of SETTINGS) {
    const el = root.querySelector('[data-row="' + r.id + '"]');
    const shown = visible(ctx, r) && found.has(r.id);
    attr(el, 'hidden', !shown);
    if (!shown) continue;
    any = true;
    /* A Help note names no key on a touch screen or the phone layout (QA pass 15: "Farm (J)" on a phone): its lines as the screen has keys */
    if (r.type === 'note') { const lines = noteLines(r.help, keyless); el.querySelectorAll('.st-help').forEach((p, i) => text(p, lines[i] || '')); }
    const c = el.querySelector('[data-sid]');
    if (!c || r.type === 'action') continue;
    const v = read(ctx, r);
    if (r.type === 'toggle') prop(c, 'checked', v === true);
    else if (document.activeElement !== c || (r.type === 'choice' && c.value !== String(v))) prop(c, 'value', String(v));
    if (r.type === 'slider') text(el.querySelector('.st-val'), String(v) + (r.options.unit || ''));
  }
  patchLink(root, ctx);
  for (const c of SETTING_CATEGORIES) {
    const page = root.querySelector('[data-page="' + c.id + '"]');
    const has = !!page.querySelector('.st-row:not([hidden])');
    attr(page, 'hidden', !has || (!q && c.id !== active));
    const tab = root.querySelector('.st-tab[data-cat="' + c.id + '"]');
    attr(tab, 'hidden', !live.includes(c.id));
    cls(tab, 'is-on', !q && c.id === active);
  }
  attr(root.querySelector('.st-none'), 'hidden', any);
  attr(root, 'data-view', q ? 'page' : root.getAttribute('data-view'));
};

renderSettings.act = function actSettings(ctx, body, action, ev, el) {
  const root = body.querySelector('.st');
  if (uiIron(ctx.doc)) {
    const repaint = () => renderSettings.patch(body, ctx);
    if (IRON.body && root && IRON.body.actIron(ctx, root, action, ev, el, repaint)) repaint();
    return;
  }
  if (action === 'search' && ev.type === 'input') {
    attr(root, 'data-q', el.value.trim() || null);
    attr(root, 'data-view', el.value.trim() ? 'page' : 'list');
  } else if (action === 'cat' && ev.type === 'click') {
    attr(root, 'data-cat', el.getAttribute('data-cat'));
    attr(root, 'data-view', 'page');
  } else if (action === 'back' && ev.type === 'click') {
    const find = root.querySelector('.st-search');
    prop(find, 'value', '');
    attr(root, 'data-q', null);
    attr(root, 'data-view', 'list');
  } else if (action === 'set' && (ev.type === 'change' || (ev.type === 'input' && el.type === 'range'))) {
    /* A slider applies while it is dragged (the window opacity shows the World through at once); the residue
       put is one per burst (character-session.js setResidue). */
    const r = SETTINGS.find((x) => x.id === el.getAttribute('data-sid'));
    if (!r) return;
    if (actDiscord(ctx, keptOf(root), r, el.checked, () => renderSettings.patch(body, ctx))) return renderSettings.patch(body, ctx);
    choose(ctx, r, r.type === 'toggle' ? el.checked : r.type === 'slider' ? Number(el.value) : el.value);
  } else if (action === 'discord' && ev.type === 'click') {
    pressDiscord(ctx, keptOf(root), () => renderSettings.patch(body, ctx));
  } else if (action === 'run' && ev.type === 'click') {
    const r = SETTINGS.find((x) => x.id === el.getAttribute('data-sid'));
    if (r && r.open && r.tab) ctx.wm.openTab(r.open, r.tab);
    else if (r && r.open) ctx.show(r.open);
    else if (r && ctx.character && typeof ctx.character[r.run] === 'function') ctx.character[r.run]();
  } else return;
  renderSettings.patch(body, ctx);
};

/* The header's Back (src/shell/window-head.js): on a phone, a page (or a search) goes back to the list. */
renderSettings.inner = (ctx, body) => { const st = body.querySelector('.st'); return ctx.isPhone() && st && st.getAttribute('data-view') === 'page' ? 'back' : null; };
