// ════════════════════════════════════════════════════════════════════════
// src/shell/iron-dock.js — THE NAVIGATION DOCK UNDER ?ui=iron (the approved Hunting HUD, owner 2026-12-21): the icon row's windows as recessed
// sockets at the screen's bottom right, its groups (Town, Social, Menu) as words under them that open the same menus upward.
//
// The rows, the counts, the menus, the keys and the coach's ring are launcher.js's; this is only where they stand. Talents has a socket of
// its own here while the server offers it. The purse stays in the top strip with the heroes (launcher.js purseHtml).
// ════════════════════════════════════════════════════════════════════════
import { keyOf } from './key-map.js';
import { t } from '../render/player-text.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { hudSheet } from './widgets/iron-hud-sheet.js';

/* window id -> its drawn icon (assets/ui/iron/hud/nav-*.png), in the dock's order */
export const DOCK_ICONS = Object.freeze({ inventory: 'inventory', character: 'character', talents: 'talents', hunts: 'map', wiki: 'bestiary', 'skills-trade': 'work' });
const ORDER = Object.freeze(Object.keys(DOCK_ICONS));

/** The dock's two parts from the row's plan (launcher-menu.js barPlan): { sockets: rows in the dock's order, words: groups }. A row with no drawn icon keeps its glyph, last. Pure. */
export function dockPlan(plan, talents) {
  const rows = plan.filter((e) => e.row).map((e) => e.row).concat(talents ? [talents] : []);
  const at = (r) => { const i = ORDER.indexOf(r.id); return i < 0 ? ORDER.length : i; };
  return { sockets: rows.sort((a, b) => at(a) - at(b)), words: plan.filter((e) => e.group) };
}

/** The dock: `icon(row)` and `group(entry)` are launcher.js's own markup. */
export function dockHtml(ctx, plan, talents, icon, group) {
  hudSheet(ctx.doc);
  const p = dockPlan(plan, talents);
  return '<div class="hi-dock hi-piece ik-panel" role="group" aria-label="' + t('shell.windows') + '"><div class="hi-dock-s">'
    + p.sockets.map((r) => '<span class="hi-dock-c" data-nav="' + esc(DOCK_ICONS[r.id] || '') + '" data-key="' + esc(/** the key in the socket's corner, one letter or none */ keyOf(r).length === 1 ? keyOf(r).toUpperCase() : '') + '">' + icon(r) + '</span>').join('') + '</div><div class="hi-dock-g">' + p.words.map(group).join('') + '</div></div>';
}
