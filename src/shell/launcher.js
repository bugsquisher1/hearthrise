// ════════════════════════════════════════════════════════════════════════
// src/shell/launcher.js — THE ICON ROW AT THE TOP RIGHT (WORLD_SHELL.md §1).
//
// Icons only. Hover or focus shows a tooltip with the label and the shortcut;
// the open window's icon is lit gold with an underline (aria-pressed mirrors it).
// The row is drawn from the window catalogue, so it lists only windows that
// exist, and it is the `launchers` HUD widget, which can never be hidden.
// The coach card under it, its fold and its ring are src/shell/launcher-coach.js.
// ════════════════════════════════════════════════════════════════════════
import { escapeHtml as esc } from '../utils/dom.js';
import { gmOf } from '../session/character-sections.js';
import { streamerOn } from '../render/streamer.js';
import { pathShows } from '../session/path-sections.js';
import { stepShuts } from '../session/quest-sections.js';
import { leftOf, talentsOf } from '../session/talent-sections.js';
import { glyphSvg } from './widgets/bits.js';
import { barPlan, menuOpenOf, actMenu } from './launcher-menu.js';
import { withoutInside, hostIn, deskIron } from './inside.js';
import { dockMarks } from './next-up.js';
import { pointerFor, actCoach, rowRing, coachFactsOf, heldCard } from './launcher-coach.js';
import { idleLit } from './idle-ring.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';
import { keyOf } from './key-map.js';
import { goldOf } from '../session/item-sections.js';
import { whole } from '../render/format.js';
import { ironHud } from './widgets/iron-door.js';
import { outHunting } from './training-words.js';
import { marksFor, readyWords } from './ready-marks.js';
import { SOUND_ON } from '../data/sound-switches.js';
import { setSwitch, switchOn } from '../session/player-switch.js';
import { serverNowOf } from '../session/hunt-sections.js';

/** The chip text for a row's shortcut key: 'b' -> 'B', 'enter' -> 'Enter'. */
export function keyLabel(key) {
  const k = String(key || '');
  return k.length === 1 ? k.toUpperCase() : k.charAt(0).toUpperCase() + k.slice(1);
}

/** An inline SVG for a window.HR_GLYPHS key, or '' when the glyph is missing (src/shell/widgets/bits.js). */
export { glyphSvg };

/**
 * Does the server offer this row to the hero on screen? A Game Master row only to the Game Master, never in Streamer Mode; a row tied to a section
 * (src/data/shell-windows.js `section`) only while the server sends that section. The icon row, the All characters sheet
 * and a place's tap (src/app/world-pane.js) read this one answer.
 */
export function rowOffered(r, cs) {
  if (!r) return false;
  if (r.gm === true && (!gmOf(cs) || streamerOn())) return false;
  if (typeof r.section === 'string') { const v = cs && typeof cs.read === 'function' ? cs.read(r.section) : null; return !!v && typeof v === 'object'; }
  return true;
}

/** The rows the icon row offers the hero on screen, in the catalogue's order (a grouped row inside its group's menu): offered by the server,
 *  and reached on the Path by the open heroes (src/session/path-sections.js; Settings Show every window lists them all). All characters reads it too. */
export function launcherRows(ctx) {
  const shown = pathShows(ctx.peers ? ctx.peers() : [ctx.character], ctx.account);
  return ctx.wm.rows().filter((r) => r.launcher !== false && rowOffered(r, ctx.character) && shown(r.id));
}


/* TALENT POINTS TO SPEND, ON CHARACTER'S ICON (Tyler 2026-12-18: "There is no indication that i have points to spend"): the server's points
   less the spent (talent-sections.js), for the hero on screen. The coach's card says it once, and only with tips on. */
const pointsFor = (ctx, r) => { const tl = r.id === (uiIron(ctx.doc) ? 'talents' : 'character') ? talentsOf(ctx.character) : null; return tl ? leftOf(tl) : 0; };
/* BETTER GEAR WAITING IN THE BAG, ON INVENTORY'S (audit 2026-12-18): what its Equip upgrades would put on, in town, where gear goes on. */
const betterFor = (ctx, r) => { return r.id === 'inventory' && !outHunting(ctx.character) ? (coachFactsOf(ctx.character, ctx.account).upgrades || []).length : 0; };
/* THE MARK (ready-marks.js): a thing ready to take behind this press. `rows` the marks it leads to. */
const markHtml = (rows) => (rows.length ? '<span class="hs-launch-count is-ready" aria-hidden="true">!</span>' : '');
const markWords = (rows) => rows.map(readyWords).join(', ');
/* a menu's own line for a tab (`menuTabs`) carries that tab's mark, and its window's line the rest */
const onLine = (ctx, r, m) => (m.win === r.id || onHost(ctx, m) === r.id) && !(r.menuTabs || []).some((x) => x.tab === m.tab);

/* ...on a computer the window that holds the door carries it (./inside.js); the Hearth Chest stands in the Great Hearth */
const onHost = (ctx, m) => (m.id === 'keys' && hostIn(ctx.doc, 'havora') ? 'hearth' : hostIn(ctx.doc, m.win));

/** What waits behind a row's icon: { n, words }, n 0 for nothing. */
function waitingOf(ctx, r, all) {
  const desk = deskIron(ctx.doc), marks = dockMarks(ctx.doc, all);   // a computer says them on one card (next-up.js)
  const hud = r.id === 'wiki' && !desk ? ironHud(ctx.doc) : null, titles = hud ? hud.titlesWaiting(ctx) : null;   // ?ui=iron: a Slayer title to claim, on the Book's (widgets/iron-slayer.js)
  if (titles) return titles;
  const p = desk ? 0 : pointsFor(ctx, r), n = p || (desk ? 0 : betterFor(ctx, r));
  const ready = n ? [] : marks.filter((m) => m.win === r.id || onHost(ctx, m) === r.id);
  if (ready.length) return { n: '!', words: markWords(ready) };
  return { n, words: !n ? '' : p ? t('away.card_talent_left', { count: n, n: String(n) }) : t('summary.equip_n', { count: n }) };
}

/* The name under an icon (shell-windows.js `named`, and every group); a phone's row has no room for it (shell.css). */
const wordHtml = (label) => '<span class="hs-launch-word">' + esc(label) + '</span>';
const iconHtml = (ctx, r, on, ringed, marks) => {
  const key = keyLabel(keyOf(r)), { n, words } = waitingOf(ctx, r, marks), idle = !ringed && r.id === 'hunts' && idleLit(ctx.character);
  return '<button type="button" class="hs-launch' + (on ? ' is-open' : '') + '" data-hs-open="' + esc(r.id) + '"'
    + ' aria-pressed="' + on + '" aria-label="' + esc(r.label) + (key ? ' (' + esc(key) + ')' : '') + (n ? ', ' + esc(words) : '') + '"'
    + ' data-tip="' + esc(n ? r.label + ' · ' + words : r.label) + '" data-key="' + esc(key) + '"' + (ringed ? ' data-coach-ring=""' : idle ? ' data-idle-ring=""' : '') + '>'
    + glyphSvg(ctx.glyphs, r.glyph) + (r.named === true ? wordHtml(r.label) : '') + (idle ? '<span class="hs-idle-word" aria-hidden="true">' + esc(t('coach.start_sewer_go')) + '</span>' : '') + (n ? '<span class="hs-launch-count" aria-hidden="true">' + n + '</span>' : '') + '</button>';
};
const readyAttrs = (label, ready) => (ready.length ? ' title="' + esc(markWords(ready)) + '" aria-label="' + esc(label + ', ' + markWords(ready)) + '"' : '');
/* A member of a group's menu: its glyph, its name and its key (a touch screen has no keys: shell.css). */
const itemHtml = (ctx, r, on, ringed, marks) => {
  const key = keyLabel(keyOf(r)), ready = marks.filter((m) => onLine(ctx, r, m));
  return '<button type="button" role="menuitem" class="hs-launch-item' + (on ? ' is-open' : '') + '" data-hs-act="launch-pick" data-hs-open="' + esc(r.id) + '"'
    + readyAttrs(r.label, ready) + (ringed ? ' data-coach-ring=""' : '') + '>' + glyphSvg(ctx.glyphs, r.glyph) + '<span class="hs-launch-label">' + esc(r.label) + markHtml(ready) + '</span>'
    + (key ? '<span class="hs-launch-key" aria-hidden="true">' + esc(key) + '</span>' : '') + '</button>';
};
/* A line of the row's `menuTabs` (src/data/shell-windows.js): its window opened on that tab (launcher-menu.js actMenu), under the window's own line. */
const tabItemHtml = (ctx, r, m, marks) => {
  const ready = marks.filter((x) => x.win === r.id && x.tab === m.tab);
  return '<button type="button" role="menuitem" class="hs-launch-item" data-hs-act="launch-pick" data-hs-open="' + esc(r.id) + '" data-hs-tab="' + esc(m.tab) + '"' + readyAttrs(m.label, ready) + '>'
    + glyphSvg(ctx.glyphs, m.glyph) + '<span class="hs-launch-label">' + esc(m.label) + markHtml(ready) + '</span></button>';
};
/* A group's account press (src/data/shell-windows.js MENU_ACCOUNT: Character list, Sign out): the app's own (data-app, src/app/boot.js), after its windows. */
const appItemHtml = (ctx, p) => '<button type="button" role="menuitem" class="hs-launch-item is-account" data-hs-act="launch-app" data-app="' + esc(p.app) + '">'
  + glyphSvg(ctx.glyphs, p.glyph) + '<span class="hs-launch-label">' + esc(t(uiIron(ctx.doc) ? p.iron : p.text)) + '</span></button>';
/* `too`: rows of the icon row that the group's menu lists as well (src/data/shell-windows.js `menuToo`: Work in the Places menu) */
function groupHtml(ctx, e, open, ring, menu, too, marks) {
  const g = e.group, shown = menu === g.id;
  const on = e.rows.some((r) => open.has(r.id));
  const inside = e.rows.some((r) => r.id === ring), ready = dockMarks(ctx.doc, marks).filter((m) => e.rows.some((r) => r.id === m.win || r.id === onHost(ctx, m))), says = ready.length ? markWords(ready) : '';
  return '<span class="hs-launch-group' + (shown ? ' is-menu' : '') + '" data-hs-group-box="' + esc(g.id) + '">'
    + '<button type="button" class="hs-launch is-group' + (on ? ' is-open' : '') + '" data-hs-group="' + esc(g.id) + '" data-hs-act="launch-group"'
    + ' aria-haspopup="menu" aria-expanded="' + shown + '" aria-label="' + esc(says ? g.label + ', ' + says : g.label) + '" data-tip="' + esc(says ? g.label + ' · ' + says : g.label) + '" data-key=""'
    + (inside && !shown ? ' data-coach-ring=""' : '') + '>' + glyphSvg(ctx.glyphs, g.glyph) + wordHtml(g.label) + markHtml(ready) + '</button>'
    + (shown ? '<div class="hs-launch-menu" role="menu" aria-label="' + esc(g.label) + '"><p class="hs-launch-menu-h" aria-hidden="true">' + esc(g.label) + '</p>'
      + e.rows.map((r) => itemHtml(ctx, r, open.has(r.id), r.id === ring, marks) + (r.menuTabs || []).map((m) => tabItemHtml(ctx, r, m, marks)).join('')).join('')
      /* a second door (data-hs-too, launcher-menu.js actMenu): the row's own icon stays the one each guard counts as the way to it */
      + too.filter((r) => r.menuToo === g.id).map((r) => itemHtml(ctx, r, open.has(r.id), false, marks).replace(' data-hs-open=', ' data-hs-too=')).join('')
      + (g.account && !uiIron(ctx.doc) ? soundLine(ctx) : '') + (g.account || []).map((p) => appItemHtml(ctx, p)).join('') + '</div>' : '')
    + '</span>';
}

/* ══ IRON · hud: THE PURSE at the menu's end (?ui=iron; prototype .sh-purse): the account's gold as the server last said it (goldOf), never
   counted here; nothing when the server has not said it. Display only. ══ */
function purseHtml(ctx) {
  const g = goldOf(ctx.character);
  return g === null ? '' : '<span class="hs-purse" role="img" aria-label="' + esc(t('hud.purse') + ' ' + whole(g)) + '" title="' + esc(t('hud.purse')) + '"><i class="hs-coin" aria-hidden="true"></i><b class="hs-purse-n">' + whole(g) + '</b></span>';
}

/* THE SPEAKER, always in the row (owner 2026-12-25: sound starts muted, so the way to it is on the main screen). One press turns every sound on or
   off for every hero; the volumes are in Settings > Sound. */
const heroesHeld = (ctx) => (ctx.peers ? ctx.peers() : [ctx.character]);
const soundSaid = (ctx) => { const on = switchOn(heroesHeld(ctx), SOUND_ON); return { on, word: esc(t(on ? 'hud.sound_on' : 'hud.sound_off')) }; };
/* a phone or a tablet has no room for it beside four heroes' names: there it is a line of the Menu instead (shell.css, tests/phone-touch.mjs PH-36) */
const soundLine = (ctx) => { const { on, word } = soundSaid(ctx); return '<button type="button" role="menuitemcheckbox" class="hs-launch-item hs-sound-line" data-hs-act="sound" aria-checked="' + on + '"><i aria-hidden="true"></i><span class="hs-launch-label">' + word + '</span></button>'; };
function soundHtml(ctx) {
  const { on, word } = soundSaid(ctx);
  return '<button type="button" class="hs-sound" data-hs-act="sound" aria-pressed="' + on + '" title="' + word + '" aria-label="' + word + '"><i aria-hidden="true"></i></button>';
}

/** The `launchers` widget body: one button per window row that has a launcher, and one per group (its menu under it while open).
 *  The coach's ring is drawn here when the card's way starts at an icon (src/data/hunt-tutorial.js coachIcon): on the window's icon,
 *  or, for a grouped window, on its item while the menu is open and on the group's icon while it is shut, last of the button's
 *  attributes, exactly as ringCoach (below) would set it, so a row rebuilt for any reason comes back ringed and the coach never adds
 *  or moves a ring after it. The shell redraws the row only when this string changes (src/render/paint.js markup). */
export function renderLaunchers(ctx) {
  const open = new Set(ctx.wm.openIds());
  const menu = menuOpenOf(ctx);
  const rows = withoutInside(ctx.doc, launcherRows(ctx)), too = rows.filter((r) => r.menuToo);
  /* the new interface (?ui=iron) gives Talents its own socket: a card that points at Character's Talents tab rings that socket instead */
  const rung = rowRing(ctx, open), ring = rung === 'character' && uiIron(ctx.doc) && (heldCard(ctx) || {}).anchor === 'talents' && !open.has('talents') ? 'talents' : rung && !rows.some((r) => r.id === rung) ? hostIn(ctx.doc, rung) || rung : rung;
  const marks = marksFor(ctx), plan = barPlan(rows), icon = (r) => iconHtml(ctx, r, open.has(r.id), ring === r.id, marks), group = (e) => groupHtml(ctx, e, open, ring, menu, too, marks);
  /* ?ui=iron: the row stands as a dock at the bottom right (iron-dock.js), the purse alone at the top */
  const talents = ctx.wm.row && ctx.wm.row('talents');
  const hud = ironHud(ctx.doc), row = hud ? hud.dockHtml(ctx, plan, rowOffered(talents, ctx.character) && !(stepShuts(heroesHeld(ctx)) || (() => false))('talents') ? talents : null, icon, group) + hud.tasksIconHtml(ctx) + hud.heroesHtml(ctx) + soundHtml(ctx) + purseHtml(ctx) : plan.map((e) => (e.row ? icon(e.row) : group(e))).join('') + soundHtml(ctx);
  return '<nav class="hs-launchers" aria-label="' + t('shell.windows') + '">' + row + (ctx.hud && ctx.hud.isShown('hunt-topbar') ? '' : pointerFor(ctx)) + '</nav>';
}

/* The row's own controls: a group's icon (its menu), a menu's item (it opens its window), and the coach's fold and open (an icon
   in the row is [data-hs-open], the shell's). The arrows walk a menu; Esc shuts it and gives the focus back to its group's icon. */
renderLaunchers.events = Object.freeze(['keydown']);
renderLaunchers.act = function actLaunchers(ctx, el, action, ev, hit) {
  const menu = actMenu(ctx, el, action, ev, hit, renderLaunchers);
  if (menu !== undefined) return menu;
  if (action === 'tasks' && ev.type === 'click' && ironHud(ctx.doc)) { ironHud(ctx.doc).toggleTasks(ctx); return true; }   // ?ui=iron: the Tasks list (widgets/iron-tasks.js)
  if (action === 'sound' && ev.type === 'click') { const hs = heroesHeld(ctx); setSwitch(hs, SOUND_ON, !switchOn(hs, SOUND_ON), serverNowOf(ctx.character)); return true; }
  if (ev.type === 'click') actCoach(ctx, el, action, ev);
  return false;
};
