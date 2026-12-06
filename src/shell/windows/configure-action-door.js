// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/configure-action-door.js — CONFIGURE ACTION'S DOOR (lane/boot-path-cut-2, the town's boot path, SITE-10).
//
// The window (./configure-action.js with its rows table, the rune supply block and the hunt's pull cycle it warns from) loads the first
// time a bar slot opens it (../window-door.js), from the action bar or Hunt prep's grid. What a slot holds and every press it sends are
// ../bar-draft.js's, which the town has; the window only draws and edits that draft. Same names as configure-action.js's.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

/* at this module's own stamp (the site build writes one on every import), so the window's imports are the page's own instances */
const URL_ = new URL('./configure-action.js', import.meta.url).href + new URL(import.meta.url).search;
let body = null;

export const renderConfigureAction = windowDoor('configure-action', URL_, (m) => { body = m; return m.renderConfigureAction; });

/** A slot opened afresh opens on its own tab: the window's view is forgotten. Before the window has loaded it holds no view to forget. */
export function resetConfigureView(cs) { if (body) body.resetConfigureView(cs); }
