// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-player-door.js — REPORT A PLAYER'S DOOR (1326-player-reports.sql; the town's boot path, SITE-10).
//
// The window (./report-player.js) loads the first time it opens (../window-door.js). The player menu's Report keeps who and which line
// on the social side (src/social/player-report.js), so a report asked for while the window loads is there when it has come.
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderReportPlayer = windowDoor('report-player', new URL('./report-player.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderReportPlayer);
