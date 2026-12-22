// ════════════════════════════════════════════════════════════════════════
// src/render/iron-kit.js — THE KIT'S MARKUP: the owner-approved pieces of the new interface (Inventory C · Refined 2 and the sixth-pass
// Hunting HUD, 2026-12-21; INTERFACE-STANDARDS.md), as HTML strings a renderer puts in its window. The look is iron.css's IRON · kit block
// and shell.css's kit presses, all under ?ui=iron (src/render/ui-skin.js); docs/design/ui-overhaul/IRON-KIT.md lists every piece and state.
//
// PURE: strings in, strings out, no DOM, no state, no numbers of its own. Every value a piece shows is the caller's, read from the server
// projection (CLAUDE.md §6); the kit never invents one. Every word is the caller's too (player text, CLAUDE.md §11). A renderer that
// draws with the kit is an iron branch (uiIron(doc) / ctx.iron()); the switch-off branch keeps today's markup.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';

const RARITIES = Object.freeze(['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'unique']);
const SILS = Object.freeze(['helmet', 'cape', 'body', 'belt', 'pants', 'boots', 'necklace', 'earrings', 'gloves', 'ring1', 'ring2', 'ammo', 'weapon', 'shield']);
const BARS = Object.freeze(['hp', 'mp', 'xp', 'job']);
/** A piece's options: each function's comment names the keys it reads (the caller's values, never the kit's). @typedef {Record<string, any>} KitOpts */

const rar = (r) => (RARITIES.includes(r) ? ' r-' + r : '');
/* extra attributes as one string: { 'data-hs-act': 'sort', title: 'x' } -> ' data-hs-act="sort" title="x"'; false and null drop the attribute */
const attrs = (a) => Object.entries(a || {}).filter(([, v]) => v !== false && v != null)
  .map(([k, v]) => ' ' + k.replace(/[^a-z0-9-]/gi, '') + (v === true ? '' : '="' + esc(String(v)) + '"')).join('');
const cls = (...c) => c.filter(Boolean).join(' ');

/** The corner fire every window wears (window-head.js draws it into each frame while the switch is on): the glow and the coal bed. */
function fire() {
  return '<span class="ik-fire" aria-hidden="true"><span class="ik-glow"></span><span class="ik-coals"></span></span>';
}

/**
 * A recessed socket. o: icon (url), alt, q (the count, already formatted by the caller, or a number), rarity (a --rar-* tier name), eq (an
 * equipment socket: bronze rim), sil (an empty equipment socket's silhouette: an EQUIP_SLOTS id), sel, off, v (0|1|2: pin a wear variant;
 * by default it follows the socket's place among its siblings), key (a key hint in the top left), tag ('button' for a pressable socket,
 * default 'div'), cls, attrs.
 */
function sock(o = /** @type {KitOpts} */ ({})) {
  const tag = o.tag === 'button' ? 'button' : 'div';
  const empty = !o.icon;
  const c = cls('ik-sock', o.eq && 'is-eq', empty && 'is-empty', o.sel && 'is-sel', o.off && 'is-off', [0, 1, 2].includes(o.v) && 'v' + o.v, o.cls) + rar(empty ? null : o.rarity);
  const inner = (empty ? (SILS.includes(o.sil) ? '<span class="ik-sil" data-sil="' + o.sil + '"></span>' : '')
    : '<img src="' + esc(o.icon) + '" alt="' + esc(o.alt || '') + '" draggable="false">'
      + (o.q != null && o.q !== '' ? '<span class="ik-q">' + esc(typeof o.q === 'number' ? o.q.toLocaleString('en-US') : String(o.q)) + '</span>' : ''))
    + (o.key ? '<span class="ik-key">' + esc(o.key) + '</span>' : '');
  return '<' + tag + (tag === 'button' ? ' type="button"' : '') + ' class="' + c + '"' + (o.sel && tag === 'button' ? ' aria-pressed="true"' : '')
    + (o.off && tag === 'button' ? ' disabled' : '') + attrs(o.attrs) + '>' + inner + '</' + tag + '>';
}

/** A grid of sockets, `cols` wide (the Inventory's bag is 8): the wear variants fall so no two neighbours match. */
function grid(socketsHtml, cols = 8, o = /** @type {KitOpts} */ ({})) {
  return '<div class="' + cls('ik-grid', o.cls) + '" style="--ik-cols:' + Math.max(1, Math.floor(cols)) + '"' + attrs(o.attrs) + '>' + socketsHtml + '</div>';
}

/**
 * A press: the kit plate in its five states. o: act (data-hs-act), sel (selected: aria-pressed), off (disabled), primary (the window's one
 * primary: the lit plate, shown (.is-on); window-head.js oneGold demotes a second), link (navigation: words, no plate), cls, attrs.
 */
function btn(label, o = /** @type {KitOpts} */ ({})) {
  const c = o.primary ? cls('hw-primary', 'is-on', o.cls) : cls('hh-tool', o.link && 'is-link', o.cls);
  return '<button type="button" class="' + c + '"' + (o.act ? ' data-hs-act="' + esc(o.act) + '"' : '') + (o.sel ? ' aria-pressed="true"' : '')
    + (o.off ? ' disabled' : '') + attrs(o.attrs) + '>' + esc(label) + '</button>';
}

/** A row of choices (hero or Party, Continue Hunting or Return Together): presses side by side, the picked one selected. */
function choices(list, picked, o = /** @type {KitOpts} */ ({})) {
  return '<div class="' + cls('ik-choices', o.cls) + '" role="group"' + attrs(o.attrs) + '>'
    + list.map((c) => btn(c.label, { act: c.act, sel: c.id === picked, off: c.off, attrs: Object.assign({ 'data-id': c.id }, c.attrs) })).join('') + '</div>';
}

/** The search well. o: placeholder (player text), value, name, label (the field's accessible name), attrs (on the input). */
function search(o = /** @type {KitOpts} */ ({})) {
  return '<label class="' + cls('ik-search', o.cls) + '"><i aria-hidden="true"></i><input type="search" autocomplete="off" spellcheck="false"'
    + ' placeholder="' + esc(o.placeholder || '') + '"' + (o.label ? ' aria-label="' + esc(o.label) + '"' : '') + (o.name ? ' name="' + esc(o.name) + '"' : '')
    + ' value="' + esc(o.value || '') + '"' + attrs(o.attrs) + '></label>';
}

/** A tab: a word, its count after it, the picked one over the ember underline. o: on, n (count), act, attrs. Tabs sit in IK.tabs(). */
function tab(label, o = /** @type {KitOpts} */ ({})) {
  return '<button type="button" role="tab" class="' + cls('ik-tab', o.on && 'is-on', o.cls) + '" aria-selected="' + (o.on ? 'true' : 'false') + '"'
    + (o.act ? ' data-hs-act="' + esc(o.act) + '"' : '') + attrs(o.attrs) + '>' + esc(label)
    + (o.n != null ? '<span class="ik-n">' + esc(String(o.n)) + '</span>' : '') + '</button>';
}
const tabs = (tabsHtml, o = /** @type {KitOpts} */ ({})) => '<div class="' + cls('ik-tabs', o.cls) + '" role="tablist"' + attrs(o.attrs) + '>' + tabsHtml + '</div>';

/** A section head: small caps in bronze over a rule that fades out. */
const sec = (title, o = /** @type {KitOpts} */ ({})) => '<div class="' + cls('ik-sec', o.cls) + '"' + attrs(o.attrs) + '>' + esc(title) + '</div>';

/**
 * A label and value row: one fact. o: tone ('gain' | 'loss' | 'gold' on the value), sub (a secondary row: the value in body weight), tag (the
 * label as a small-caps tag), html (the value is trusted markup the caller built, e.g. a coin and a number), cls, attrs.
 */
function row(label, value, o = /** @type {KitOpts} */ ({})) {
  const v = o.html ? String(value) : esc(value == null ? '' : String(value));
  return '<div class="' + cls('ik-row', o.sub && 'is-sub', o.tag && 'is-tag', o.cls) + '"' + attrs(o.attrs) + '><span>' + esc(label) + '</span>'
    + '<b' + (['gain', 'loss', 'gold'].includes(o.tone) ? ' class="is-' + o.tone + '"' : '') + '>' + v + '</b></div>';
}

/** Dividers: a groove across a panel, a short vertical one between two facts on a line. */
const groove = () => '<hr class="ik-groove">';
const vdiv = () => '<i class="ik-vdiv" aria-hidden="true"></i>';

/**
 * The tooltip's content (the caller's tooltip host places it). head: icon, alt, name, rarity, sub (type and Item Level, player text, e.g.
 * 'Rare · Body · Item Level 40' built by the caller), cmp (the "Compared to" head's text, e.g. 'Compared to Steel Platebody'); body: rows HTML
 * (IK.row), then after a rule `foot` rows HTML (Required Level, Value).
 */
function tip(head = /** @type {KitOpts} */ ({}), body = '', foot = '', cmp = '', cmpRows = '') {
  const r = rar(head.rarity);
  return '<div class="ik-tip" role="tooltip"><div class="ik-tip-head">'
    + (head.icon ? sock({ icon: head.icon, alt: head.alt, v: 0 }) : '')
    + '<div><div class="ik-tip-name' + r + '">' + esc(head.name || '') + '</div>'
    + (head.sub ? '<div class="ik-tip-type">' + (r ? '<i class="ik-tip-gem' + r + '"></i>' : '') + esc(head.sub) + '</div>' : '') + '</div></div>'
    + '<div class="ik-tip-rar' + r + '"></div><div class="ik-tip-body">' + body
    + (cmp ? '<div class="ik-tip-rule"></div><div class="ik-tip-cmp">' + esc(cmp) + '</div>' + cmpRows : '')
    + (foot ? '<div class="ik-tip-rule"></div>' + foot : '') + '</div></div>';
}

/** The hearthstone pedestal under a hero (x4 in a window; o.small for a world-scale x2 sprite). */
const pedestal = (o = /** @type {KitOpts} */ ({})) => '<i class="' + cls('ik-pedestal', o.small && 'is-2x', o.cls) + '" aria-hidden="true"></i>';

/** A recessed bar: kind hp | mp | xp | job; frac 0..1 from the server's numbers; text optional (already formatted); size '' | 'mid' | 'thin'. */
function bar(kind, frac, text, size = '') {
  const k = BARS.includes(kind) ? kind : 'xp';
  const pct = Math.max(0, Math.min(100, (Number(frac) || 0) * 100));
  return '<div class="' + cls('ik-bar', k, size === 'mid' && 'is-mid', size === 'thin' && 'is-thin') + '"><i style="width:' + pct.toFixed(2) + '%"></i>'
    + (text != null && text !== '' ? '<span>' + esc(String(text)) + '</span>' : '') + '</div>';
}

/** A plaque (party card, slat, pop-up list): the unframed panel; sel lights its bronze rim. */
const panel = (html, o = /** @type {KitOpts} */ ({})) => '<div class="' + cls('ik-panel', o.sel && 'is-sel', o.cls) + '"' + attrs(o.attrs) + '>' + html + '</div>';

/**
 * A framed piece outside the window manager (the action bar, the Hunt Analyzer as HUD widgets): frame B4 with its corner fire, an
 * optional title plate, optional rail cells. o: title, cells ([{kind: 'close'|'back'|'help', act, label}]), cls, attrs.
 */
function win(bodyHtml, o = /** @type {KitOpts} */ ({})) {
  const cells = (o.cells || []).map((c) => '<button type="button" class="ik-cell is-' + esc(c.kind) + '"' + (c.act ? ' data-hs-act="' + esc(c.act) + '"' : '')
    + ' aria-label="' + esc(c.label || '') + '" title="' + esc(c.label || '') + '"></button>').join('');
  return '<section class="' + cls('ik-win', 'ik', o.cls) + '"' + attrs(o.attrs) + '>' + fire()
    + (o.title ? '<h2 class="ik-plate">' + esc(o.title) + '</h2>' : '')
    + (cells ? '<div class="ik-cells">' + cells + '</div>' : '') + bodyHtml + '</section>';
}

/** The kit, one frozen namespace (IRON-KIT.md): IK.sock, IK.grid, IK.btn, IK.choices, IK.search, IK.tab, IK.tabs, IK.sec, IK.row,
    IK.groove, IK.vdiv, IK.tip, IK.pedestal, IK.bar, IK.panel, IK.win, IK.fire; IK.RARITIES and IK.SILS the names it knows. */
export const IK = Object.freeze({ fire, sock, grid, btn, choices, search, tab, tabs, sec, row, groove, vdiv, tip, pedestal, bar, panel, win, RARITIES, SILS });
