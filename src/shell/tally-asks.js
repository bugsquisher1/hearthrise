// ════════════════════════════════════════════════════════════════════════
// src/shell/tally-asks.js — THE PARTY'S TALLY CARDS AS ALERT LINES (supabase/migrations/1177-tally-party.sql).
//
// One Take / No thanks line for each card the server lists for this hero (the `tally_party` section's asks), in the alert centre's
// candidate shape (src/shell/alerts.js). A card goes when the server stops listing it: answered anywhere, after 24 hours, when the
// party changed, or once the hero holds that task. A hero who can't take it yet reads why, in the refusal's own words. A No thanks is
// remembered by the server for 24 hours (1182-tally-decline-remembered.sql), so the same task is not raised again. The card's
// "Auto-accept the party leader's choices" box is the widget's (src/shell/widgets/alerts.js followBox), read from the same section.
// Split out of alerts.js to keep it one job (tests/client-module-size.mjs MS-1).
// ════════════════════════════════════════════════════════════════════════
import { tallyPartyOf } from '../session/tally-party.js';
import { countsWords } from '../session/tally-sections.js';
import { huntName } from '../session/party-sections.js';
import { refusalWords } from './intent-words.js';
import { t } from '../render/player-text.js';

/** This hero's party tally cards as alert candidates: [{ id, kind: 'tallyask', session: null, ask, text }]. */
export function tallyAskLines(cs) {
  return (tallyPartyOf(cs) || { asks: [] }).asks.map((k) => {
    const words = { who: k.from || t('tally.ask_someone'), task: countsWords(k.task, huntName(k.hunt)) };
    return { id: 'tallyask:' + k.id, kind: 'tallyask', session: null, ask: k.id,
      text: k.reason ? t('tally.ask_why', { ...words, why: refusalWords(k.reason) }) : t('tally.ask', words) };
  });
}
