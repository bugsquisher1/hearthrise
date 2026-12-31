// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-last.js — THIS HUNT AGAINST THE LAST ONE ON THE SAME GROUND, in the Hunt Report's highlights (2026-12-29: a player changed
// gear, Talents or Depth and nothing said whether it helped).
//
//   againstLast(rows, at)          { xp, profit, was } of the hunt that ended at `at` (ms): the change of its hourly XP and profit from the hunt before it
//                                  in whole percent, null where either has none, and that hunt's own row; null with no such pair. Pure
//   lowerAfter(fell, parts, limit) the Depth Limit the hunt went on under after a death at `fell` { depth, at }: null when that death was another hunt's, or the
//                                  limit is as low already. `parts`: every own hero's cards of the hunt, for one who died and went back in has a new card. Pure
//   limitHolder(ctx)               the hero whose Depth Limit Hunt Again plays: the one on screen, in a party its leader; null when a friend leads
//   partyLast(list)                the same for the party: list [{ rows, at }], one a hero. Null unless every hero has that earlier hunt. Pure
//   lastLines(ctx, own, again)     the highlight rows it makes, [] until the server has answered. own: [{ cs, card }], the account's heroes of this hunt
//
// Both hunts are the server's own list (hr_hunt_records, 1643: the hero's newest on this ground, alone and in a party apart), asked once a hero and report.
// It is the party's sum: one hero's profit is the gold that hero picked up, so the report read +30% on one hero and +11% on the next (review 2026-12-31).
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

const NEAR_MS = 10 * 60000;   // a party's heroes end one hunt within this of each other
export function partyLast(list) {
  const each = list.map((o) => ({ mine: (o.rows || []).find((r) => Math.abs(Date.parse(r.at) - o.at) < SAME_MS), d: againstLast(o.rows, o.at) }));
  if (!each.length || each.some((x) => !x.d) || each.some((x) => Math.abs(Date.parse(x.d.was.at) - Date.parse(each[0].d.was.at)) > NEAR_MS)) return null;
  const sum = (read) => each.reduce((n, x) => (n === null || !Number.isFinite(read(x)) ? null : n + read(x)), 0), was = { ...each[0].d.was, xpH: sum((x) => x.d.was.xpH), profitH: sum((x) => x.d.was.profitH) };
  return { xp: change(sum((x) => x.mine.xpH), was.xpH), profit: change(sum((x) => x.mine.profitH), was.profitH), was };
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

function rowsFor(ctx, { cs, card }, again) {
  let had = ASKED.get(cs);
  if (!had || had.id !== card.id) {
    const mine = had = { id: card.id, rows: null };
    ASKED.set(cs, mine);
    readRecords(ctx.account, cs, card.hunt).then((rows) => { mine.rows = rows; if (rows && ASKED.get(cs) === mine) again(); }, () => {});
  }
  return { rows: had.rows, at: card.at };
}

export function lastLines(ctx, own, again) {
  if (!own.length || own.some(({ cs, card }) => !cs || !card || card.live || !Number.isFinite(card.at) || !(card.xpH > 0))) return [];
  const d = partyLast(own.map((o) => rowsFor(ctx, o, again)));
  if (!d || d.xp === null) return [];
  const when = (words) => [t('summary.rp_last_hunt') + ': ' + localDay(Date.parse(d.was.at)), d.was.deep ? t('hud.depth') + ' ' + whole(d.was.deep) : '', words].filter(Boolean).join('\n');
  const tone = (n) => (n > 0 ? 'gold' : n < 0 ? 'loss' : '');
  return [[t('summary.rp_vs_xp'), signed(d.xp), tone(d.xp), when(t('summary.ir_xp_h', { amount: whole(d.was.xpH) }))],
    d.profit === null ? null : [t('summary.rp_vs_net'), signed(d.profit), tone(d.profit), when(t('summary.rp_gold_h', { gold: gold(d.was.profitH) }))]].filter(Boolean);
}
