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
import { nameOf } from '../session/item-sections.js';

/**
 * This hero's party tally cards as alert candidates: [{ id, kind: 'tallyask', session: null, ask, take, hero, why, words, text }].
 * `take` names the take a card answers (its task and who took it), so the cards of several own heroes for ONE take stand as one line
 * (widgets/alerts.js shownAlerts; live audit 2026-12-07: a stacked toast each); `hero` and `why` let that line name, once, which hero a
 * refusal holds back (tallyAskText).
 */
export function tallyAskLines(cs) {
  const hero = (cs && nameOf(cs)) || (cs && Number.isInteger(cs.slot) ? t('tally.ask_hero_n', { n: cs.slot + 1 }) : '');
  return (tallyPartyOf(cs) || { asks: [] }).asks.map((k) => {
    const words = { who: k.from || t('tally.ask_someone'), task: countsWords(k.task, huntName(k.hunt)) };
    const why = k.reason ? refusalWords(k.reason) : '';
    return { id: 'tallyask:' + k.id, kind: 'tallyask', session: null, ask: k.id, take: k.task + '|' + (k.from || ''), hero, why, words,
      text: tallyAskText([{ hero, why, words }]) };
  });
}

/** The words of one take's cards (one own hero or several): who took what, the heroes asked, and each reason once with the heroes it
 *  holds back ("Alma, Cole: Pick an armor weight first"). Pure. */
export function tallyAskText(lines) {
  const first = lines[0], heroes = [...new Set(lines.map((l) => l.hero).filter(Boolean))];
  const whys = new Map();
  for (const l of lines) {
    if (!l.why) continue;
    const hs = whys.get(l.why) || [];
    if (l.hero && !hs.includes(l.hero)) hs.push(l.hero);
    whys.set(l.why, hs);
  }
  const said = heroes.length > 1 ? t('tally.ask_heroes', { ...first.words, heroes: heroes.join(', ') }) : t('tally.ask', first.words);
  const held = [...whys].map(([why, hs]) => (hs.length ? t('tally.ask_why_heroes', { heroes: hs.join(', '), why }) : why));
  return held.length ? said + ' (' + held.join(' · ') + ')' : said;
}
