// ════════════════════════════════════════════════════════════════════════
// src/shell/play-extras.js — WHAT SETTINGS ADDS TO THE PAGE THE FIRST TIME A PLAYER ASKS FOR IT (./play-prefs.js fetches it then):
// the frame rate and ping (./play-stats.js), and what happens while the game is in the background (./desk-news.js).
// ════════════════════════════════════════════════════════════════════════
import { applyStats, clearStats } from './play-stats.js';
import { applyNews, clearNews } from './desk-news.js';

export function apply(ctx) { applyStats(ctx); applyNews(ctx); }
export function clear() { clearStats(); clearNews(); }
