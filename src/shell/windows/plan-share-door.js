// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/plan-share-door.js — SHARE PLAN'S DOOR (lane/qa12-fixes, the town's boot path, SITE-10).
//
// The window (./plan-share.js with the plan's code and its intents) loads the first time it opens (../window-door.js).
// ════════════════════════════════════════════════════════════════════════
import { windowDoor } from '../window-door.js';

export const renderPlanShare = windowDoor('plan-share', new URL('./plan-share.js', import.meta.url).href + new URL(import.meta.url).search, (m) => m.renderPlanShare);
