// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-last.js — THIS HUNT AGAINST THE LAST ONE ON THE SAME GROUND, in the Hunt Report's highlights (2026-12-29: a player changed
// gear, Talents or Depth and nothing said whether it helped).
//
//   againstLast(rows, at)          { xp, profit, was } of the hunt that ended at `at` (ms): the change of its hourly XP and profit from the hunt before it
//                                  in whole percent, null where either has none, and that hunt's own row; null with no such pair. Pure
//   lowerAfter(fell, parts, limit) the Depth Limit the hunt went on under after a death at `fell` { depth, at }: null when that death was another hunt's, or the
//                                  limit is as low already. `parts`: every own hero's cards of the hunt, for one who died and went back in has a new card. Pure
//   limitHolder(ctx)               the hero whose Depth Limit Hunt Again plays: the one on screen, in a party its leader; null when a friend leads
//   lastLines(ctx, card, again)    the highlight rows it makes for the hero on screen, [] until the server has answered
//
// Both hunts are the server's own list (hr_hunt_records, 1643: the hero's newest on this ground, alone and in a party apart), asked once a report.
// ════════════════════════════════════════════════════════════════════════
import { readRecords } from '../../session/hunt-records.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { FALLEN, SAFE_DEPTH } from '../../data/danger.js';
import { whole, gold, localDay } from '../../render/format.js';
import { t } from '../../render/player-text.js';

const SAME_MS = 2000;   // the report's end and the list's are one instant, rounded apart
const change = (now, was) => (Number.isFinite(now) && Number.isFinite(was) && was > 0 ? Math.round((now / was - 1) * 100) : null);

export function againstLast(rows, at) {
  const mine = (rows || []).find((r) => Math.abs(Date.parse(r.at) - at) < SAME_MS);
  const was = mine ? rows.filter((r) => r.mode === mine.mode && Date.parse(r.at) < Date.parse(mine.at) && r.xpH).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] : null;
  if (!was || !mine.xpH) return null;
  return { xp: change(mine.xpH, was.xpH), profit: change(mine.profitH, was.profitH), was };
}

const EARLY_MS = 60000;   // a hunt's length is rounded
export function lowerAfter(fell, parts, limit) {
  const began = Math.min(...parts.filter((c) => c.at > 0).map((c) => c.at - (c.ms || 0)));   // Infinity with none
  if (!fell || fell.at < began - EARLY_MS) return null;
  const to = Math.max(SAFE_DEPTH, fell.depth - FALLEN.limitDrop);
  return to < limit ? to : null;
}

export function limitHolder(ctx) {
  const cs = ctx.character, seat = partyMembershipOf(cs);
  return !seat || seat.isLeader ? cs : ctx.peers().find((o) => { const p = partyMembershipOf(o); return !!p && p.id === seat.id && p.isLeader; }) || null;
}

const ASKED = new WeakMap();   // the character -> { id, rows }: the one report it was asked for
const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '') + whole(Math.abs(n)) + '%';

export function lastLines(ctx, card, again) {
  const cs = ctx.character;
  if (!cs || !card || card.live || !Number.isFinite(card.at) || !(card.xpH > 0)) return [];
  let had = ASKED.get(cs);
  if (!had || had.id !== card.id) {
    const mine = had = { id: card.id, rows: null };
    ASKED.set(cs, mine);
    readRecords(ctx.account, cs, card.hunt).then((rows) => { mine.rows = rows; if (rows && ASKED.get(cs) === mine) again(); }, () => {});
  }
  const d = againstLast(had.rows, card.at);
  if (!d) return [];
  const when = (words) => [t('summary.rp_last_hunt') + ': ' + localDay(Date.parse(d.was.at)), d.was.deep ? t('hud.depth') + ' ' + whole(d.was.deep) : '', words].filter(Boolean).join('\n');
  const tone = (n) => (n > 0 ? 'gold' : n < 0 ? 'loss' : '');
  return [[t('summary.rp_vs_xp'), signed(d.xp), tone(d.xp), when(t('summary.ir_xp_h', { amount: whole(d.was.xpH) }))],
    d.profit === null ? null : [t('summary.rp_vs_net'), signed(d.profit), tone(d.profit), when(t('summary.rp_gold_h', { gold: gold(d.was.profitH) }))]].filter(Boolean);
}
