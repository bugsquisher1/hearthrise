// ════════════════════════════════════════════════════════════════════════
// src/shell/death-replay.js — THE HUNT REPORT'S "WATCH REPLAY" (Tyler 2026-12-24): the half minute before a hero died, played back.
//
// Stands beside "Why did we die?" (./why-died.js) on every report whose hunt lost a hero, a boss room's too. The report asks the server
// once for the death's replay (hr_death_replay, 2700-death-replay.sql) and the press shows only when there is one: a death older than a week, or from
// before the server kept them, shows none. The window that plays it (./death-replay-view.js) comes with the first press.
// Display only: nothing is written, and the answer stays on its report until the page goes.
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/early.js';
import { attr, prop } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { bodyLoader } from './body-loader.js';
import { deathIn } from './why-died.js';

/* a hunt session -> 'asking' | 'none' | the server's answer */
const ASKED = new Map();
let absent = false;
/* A report opened as its last blow lands can stand before the save's replay does: it is asked for once more. */
const AGAIN_MS = 4000;
const VIEW = bodyLoader(new URL('./death-replay-view.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');

export const watchHtml = () => '<button type="button" class="hh-tool" data-hs-act="watch" hidden>' + t('early.watch') + '</button>';

async function ask(ctx, session, again) {
  ASKED.set(session, 'asking');
  const ans = await ctx.account.server.rpc('hr_death_replay', { p_session: session });
  const body = ans && ans.body;
  if (ans && ans.ok && body && body.ok === true && Array.isArray(body.clips) && Array.isArray(body.seats) && body.seats.length) { ASKED.set(session, body); ctx.refresh('hunt-summary'); return; }
  if (ans && ans.status === 404) absent = true;
  ASKED.set(session, 'none');
  if (again && body && body.error === 'no_replay') setTimeout(() => ask(ctx, session, false), AGAIN_MS);
}

/** Does the report's death have a replay, as answered so far? patchWhy keeps the block for it: hidden there and shown here was two writes a repaint. */
export function watchStands(cur, cards) {
  const session = cur && !absent ? deathIn(cur, cards) : null;
  return !!session && !!ASKED.get(session) && typeof ASKED.get(session) === 'object';
}

/** Show the press on a report whose death has a replay. After patchWhy, whose block it stands in. */
export function patchWatch(ctx, root, cur, cards) {
  const box = root.querySelector('.hsum-why'), button = box && box.querySelector('[data-hs-act="watch"]');
  if (!button) return;
  const session = cur && !absent ? deathIn(cur, cards) : null;
  if (session && !ASKED.has(session)) ask(ctx, session, true);
  const has = watchStands(cur, cards);
  attr(button, 'data-session', has ? session : '');
  prop(button, 'hidden', !has);
}

/** The press: the window comes, then plays. */
export async function openWatch(ctx, button) {
  const answer = ASKED.get(button.dataset.session);
  if (!answer || typeof answer !== 'object' || button.disabled) return;
  button.disabled = true;
  await VIEW.load();
  button.disabled = false;
  if (VIEW.body) VIEW.body.openReplay(ctx, answer, button);
}
