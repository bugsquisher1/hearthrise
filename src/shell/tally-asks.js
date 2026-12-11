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
import { tallyPartyOf, answerAsk } from '../session/tally-party.js';
import { countsWords, tallyOf } from '../session/tally-sections.js';
import { setTally } from '../session/tally-intents.js';
import { huntName } from '../session/party-sections.js';
import { settingsOf } from '../session/hunt-sections.js';
import { preferredWeight } from '../core/upgrade-pick.js';
import { refusalWords } from './intent-words.js';
import { t } from '../render/player-text.js';
import { listWords } from '../render/format.js';
import { nameOf, equipmentOf } from '../session/item-sections.js';

/* THE WEIGHT A CARD'S TAKE GOES IN (QA mid 12-11: three recruits who never met Tamsin read "Pick an armor weight first" on a card that has no
   pick, and the reason still stood once a weight was set): the hero's own, else the one her window sets on a first visit (worn armor, else
   the role's: preferredWeight), or null when nothing says one. */
const askWeightOf = (cs) => preferredWeight((tallyOf(cs) || {}).weight, equipmentOf(cs), (settingsOf(cs) || {}).role);

/**
 * This hero's party tally cards as alert candidates: [{ id, kind: 'tallyask', session: null, ask, take, hero, why, words, text }].
 * `take` names the take a card answers (its task and who took it), so the cards of several own heroes for ONE take stand as one line
 * (widgets/alerts.js shownAlerts; live audit 2026-12-07: a stacked toast each); `hero` and `why` let that line name, once, which hero a
 * refusal holds back (tallyAskText). A missing weight is no reason once one suits: the card's Take sets it (answerTallyAsk).
 */
export function tallyAskLines(cs) {
  const hero = (cs && nameOf(cs)) || (cs && Number.isInteger(cs.slot) ? t('heroes.slot_name', { n: cs.slot + 1 }) : '');
  const asks = (tallyPartyOf(cs) || { asks: [] }).asks, suits = asks.some((k) => k.reason === 'weight_needed') && !!askWeightOf(cs);
  return asks.map((k) => {
    const words = { who: k.from || t('tally.ask_someone'), task: countsWords(k.task, huntName(k.hunt)) };
    const why = k.reason && !(k.reason === 'weight_needed' && suits) ? refusalWords(k.reason) : '';
    return { id: 'tallyask:' + k.id, kind: 'tallyask', session: null, ask: k.id, take: k.task + '|' + (k.from || ''), hero, why, words,
      text: tallyAskText([{ hero, why, words }]) };
  });
}

/** The words of one take's cards (one own hero or several): who took what, the heroes asked, and each reason once with the heroes it
 *  holds back ("Alma and Cole can't take it yet. Pick an armor weight first"). Pure. */
export function tallyAskText(lines) {
  const first = lines[0], heroes = [...new Set(lines.map((l) => l.hero).filter(Boolean))];
  const whys = new Map();
  for (const l of lines) {
    if (!l.why) continue;
    const hs = whys.get(l.why) || [];
    if (l.hero && !hs.includes(l.hero)) hs.push(l.hero);
    whys.set(l.why, hs);
  }
  const said = heroes.length > 1 ? t('tally.ask_heroes', { ...first.words, heroes: listWords(heroes, heroes.length) }) : t('tally.ask', first.words);
  /* a reason that holds back every hero the line lists says no names again ("Should Brask and Tobin take it too? (Brask and Tobin can't take it yet. ...)") */
  const all = (hs) => heroes.length > 1 && hs.length === heroes.length;
  const held = [...whys].map(([why, hs]) => (hs.length && !all(hs) ? t('tally.ask_why_heroes', { heroes: listWords(hs, hs.length), why }) : why));
  return held.length ? said + ' (' + held.join(' · ') + ')' : said;
}

/** Take (true) or decline (false) one card. A hero with no armor weight yet takes in the one that suits it, set first as her window's first
 *  visit sets it (hr_tally_set), so a card's Take never stops at a pick the card cannot make. */
export async function answerTallyAsk(account, cs, ask, take) {
  const tally = take ? tallyOf(cs) : null;
  const w = tally && !tally.weight ? askWeightOf(cs) : null;
  if (w) { const r = await setTally(account, cs, { weight: w }); if (!r.ok) return r; }
  return answerAsk(account, cs, ask, take);
}
