// ════════════════════════════════════════════════════════════════════════
// src/social/report-target.js — WHO A REPORT NAMES AND WHICH LINE (1276-player-reports.sql). Pure, no imports.
//
// The player menu's Report keeps this draft on the social session for the report window. It sits apart from
// src/social/player-report.js (the send, loaded with the window on its first open) so the menu adds nothing to the boot path.
// ════════════════════════════════════════════════════════════════════════
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Who a report names and which line, from a menu target; null when it names no account. Pure. */
export function reportTargetOf(t) {
  if (!t || t.kind !== 'player' || typeof t.id !== 'string' || !UUID.test(t.id)) return null;
  const l = t.line;
  const line = l && (l.kind === 'chat' || l.kind === 'whisper') && typeof l.id === 'string' && UUID.test(l.id) ? { kind: l.kind, id: l.id } : null;
  return { id: t.id, name: String(t.name || '').slice(0, 24), slot: Number.isInteger(t.slot) ? t.slot : null, line };
}
