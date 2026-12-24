// ════════════════════════════════════════════════════════════════════════
// src/shell/tally-asks.js — THE PARTY'S TALLY CARDS AS ALERT LINES (supabase/migrations/1177-tally-party.sql).
//
// One Take / No thanks line for each card the server lists for this hero (the `tally_party` section's asks), in the alert centre's
// candidate shape (src/shell/alerts.js). A card goes when the server stops listing it: answered anywhere, after 24 hours, when the
// party changed, or once the hero holds that task. A hero who can't take it yet reads why, in the refusal's own words, the server's
// reason NOW, and its Take is held (off) until the server lists the card with none (QA phone 2026-12-11). A No thanks is
// remembered by the server for 24 hours (1182-tally-decline-remembered.sql), so the same task is not raised again. The card's
// "Auto-accept the party leader's choices" box is the widget's (src/shell/widgets/alerts.js followBox), read from the same section.
// A STANDING TAKE (1203-tally-own-take.sql: this account's own hero took it, this hero could not yet) is no card: it reads when it lands
// (tally.own_wait / tally.own_full), with No thanks only and no box; the server lands it by itself. The server picks the armor weight a
// take goes in, so a Take sends only its answer.
// Tamsin's payments read from here too (tallyPaidLines), with what the bag had no room for named as sent to Storage (2340-tally-to-storage.sql).
// Split out of alerts.js to keep it one job (tests/client-module-size.mjs MS-1).
// ════════════════════════════════════════════════════════════════════════
import { tallyPartyOf } from '../session/tally-party.js';
import { countsWords, tallyOf, pickWords, storedWords } from '../session/tally-sections.js';
import { tallyTask } from '../data/tally-tasks.js';
import { huntName } from '../session/party-sections.js';
import { refusalWords } from './intent-words.js';
import { t } from '../render/player-text.js';
import { listWords, gold } from '../render/format.js';
import { itemNameFor } from './widgets/bits.js';
import { nameOf } from '../session/item-sections.js';

/* A standing take's words: it waits for room, or for the hero's next hunt (in town, busy or hunting). */
const ownWords = (reason) => (reason === 'tally_full' ? 'own_full' : 'own_wait');

/**
 * This hero's party tally cards as alert candidates: [{ id, kind: 'tallyask', session: null, ask, take, hero, why, words, text }].
 * `take` names the take a card answers (its task and who took it), so the cards of several own heroes for ONE take stand as one line
 * (widgets/alerts.js shownAlerts; live audit 2026-12-07: a stacked toast each); `hero` and `why` let that line name, once, which hero a
 * refusal holds back (tallyAskText). A standing take (`ownTake`: its words) has no Take (`button` empty) and is keyed by its words too, so
 * one that moves from waiting to full is a new line, and the standing takes of one take merge only with the same words.
 */
export function tallyAskLines(cs) {
  const hero = (cs && nameOf(cs)) || (cs && Number.isInteger(cs.slot) ? t('heroes.slot_name', { n: cs.slot + 1 }) : '');
  return (tallyPartyOf(cs) || { asks: [] }).asks.map((k) => {
    const words = { who: k.from || t('tally.ask_someone'), task: countsWords(k.task, huntName(k.hunt)) };
    if (k.own) {
      const ownTake = ownWords(k.reason);
      return { id: 'tallyown:' + k.id + ':' + ownTake, kind: 'tallyask', session: null, ask: k.id, take: k.task + '|' + (k.from || '') + '|' + ownTake,
        hero, why: '', words, ownTake, button: '', text: tallyAskText([{ hero, why: '', words, ownTake }]) };
    }
    /* the reason is the server's now (1203 hr_tally_party_view): while there is one the Take is HELD (off), the line saying why, so a press
       is never offered that the server could only refuse in the words the line already reads (QA phone 2026-12-11: silent) */
    const why = k.reason ? refusalWords(k.reason) : '';
    return { id: 'tallyask:' + k.id, kind: 'tallyask', session: null, ask: k.id, take: k.task + '|' + (k.from || ''), hero, why, words,
      held: !!k.reason, text: tallyAskText([{ hero, why, words }]) };
  });
}

/** The words of one take's cards (one own hero or several): who took what, the heroes asked, and each reason once with the heroes it
 *  holds back ("Alma and Cole can't take it yet. Max tasks reached, finish or abandon one"). A standing take says when it lands, naming its heroes. Pure. */
export function tallyAskText(lines) {
  const first = lines[0], heroes = [...new Set(lines.map((l) => l.hero).filter(Boolean))];
  if (first.ownTake) {
    const named = { ...first.words, heroes: listWords(heroes, heroes.length) };
    return first.ownTake === 'own_full' ? t('tally.own_full', named) : t('tally.own_wait', named);
  }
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

/** Tamsin's payments (the server's claims of the last day, `tally.recent`) as alert candidates: one line each, ever, for the hero `name`. */
export function tallyPaidLines(cs, name) {
  return (tallyOf(cs) || { recent: [] }).recent.map((p) => {
    const paid = t(p.cache ? 'shell.tamsin_paid_cache_for' : 'shell.tamsin_paid_and_for', { name, gold: gold(p.gold), p: pickWords(p, itemNameFor),
      cache: pickWords({ kind: 'piece', item: p.cache }, itemNameFor), label: (tallyTask(p.task) || { label: t('shell.a_tally') }).label });
    /* what went to Storage is named, and the line's press opens it there, not in the Inventory it had no room in */
    const stored = p.stored.length ? { text: paid + ' ' + t('shell.tamsin_stored', { items: storedWords(p, itemNameFor).join(', ') }), action: 'storage', button: t('away.needs_open_storage') } : null;
    return { id: 'tally:' + p.claim, kind: 'tally', session: null, item: p.item, gold: p.gold, cache: !!p.cache, text: paid, ...stored };
  });
}
