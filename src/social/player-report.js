// ════════════════════════════════════════════════════════════════════════
// src/social/player-report.js — REPORTING ANOTHER PLAYER, THE ACCOUNT'S SIDE (1276-player-reports.sql; no UI).
//
// The player menu's Report (SocialSession.menuProviders) keeps WHO and WHICH LINE as the draft the report window reads
// (src/shell/windows/report-player.js), then one press sends ONE intent: hr_report_player with the reporter's hero slot, the other
// player's id and hero slot, the line's kind and id when it came from a chat line, a reason id from src/data/report-reasons.js, the
// player's own optional note and a fresh key. Never a line's text: the server copies the line from its own rows. The answer is
// { ok:true } or a refusal in words (verb `report_player`); it never says anything about the other player.
//   reportTargetOf(t)                          the draft for a menu target, or null (no account id: nobody to report)
//   sendReport(account, slot, target, reason, note)
// ════════════════════════════════════════════════════════════════════════
import { askVia } from '../session/intent-ledger.js';
import { refusalOf } from '../session/refusal.js';
import { REPORT_REASONS, REPORT_NOTE_MAX } from '../data/report-reasons.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VERB = 'report_player';

/** Who a report names and which line, from a menu target; null when it names no account. Pure. */
export function reportTargetOf(t) {
  if (!t || t.kind !== 'player' || typeof t.id !== 'string' || !UUID.test(t.id)) return null;
  const l = t.line;
  const line = l && (l.kind === 'chat' || l.kind === 'whisper') && typeof l.id === 'string' && UUID.test(l.id) ? { kind: l.kind, id: l.id } : null;
  return { id: t.id, name: String(t.name || '').slice(0, 24), slot: Number.isInteger(t.slot) ? t.slot : null, line };
}

/** One report. A reason off the list sends nothing. */
export async function sendReport(account, slot, target, reason, note) {
  if (!account || !account.server || !Number.isInteger(slot) || !target || !REPORT_REASONS.some((r) => r.id === reason)) {
    return { ok: false, error: 'bad_reason', verb: VERB };
  }
  const n = String(note || '').trim().replace(/\s+/g, ' ').slice(0, REPORT_NOTE_MAX);
  const ans = await askVia(account, VERB, () => account.server.rpc('hr_report_player', {
    p_slot: slot, p_target: target.id, p_target_slot: target.slot, p_reason: reason,
    p_line_kind: target.line ? target.line.kind : null, p_line: target.line ? target.line.id : null,
    p_note: n || null, p_idem: globalThis.crypto.randomUUID(),
  }));
  return ans && ans.ok && ans.body && ans.body.ok === true ? { ok: true } : { ...refusalOf(ans || {}), verb: VERB };
}
