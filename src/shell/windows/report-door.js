// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-door.js — REPORT A PROBLEM'S DOOR (lane/boot-doors2, the town's boot path, SITE-10).
//
// The window (./report.js with ../report-model.js) loads the first time it opens (../window-door.js). What rides along with a report is kept
// from the start by src/net/diagnostics.js, not by the window.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderReport = windowDoor('report', new URL('./report.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderReport);
