// ════════════════════════════════════════════════════════════════════════
// src/shell/alerts.js — THE ALERTS: WHAT HAPPENED TO WHICH CHARACTER, ONCE.
//
// One alert centre per AccountSession, watching every open character (QoL 7,
// Tyler 10-18). It reads only what the server sent, and turns four kinds of
// event (src/data/alerts.js) into one line each with the next action:
//   rare    a `rare_drop` event as it ARRIVES in the character's timeline
//           (timeline.onArrive, so a character that is not on screen still
//           tells), id = the server's own event id
//   out     a `slot_dry` event as it arrives for this character's hero (Tyler
//           2026-10-21): "Mira's Cooked Shrimp ran out: slot 2 (Salted Shrimp)
//           takes over", the slot and item the engine named (the server's
//           commit carries it), id = the event's key
//   death   the hunt section ending `died` / `party_member_died`, id = session
//           (a death of the character ON SCREEN is the death popup instead,
//           death-popup.js; one whose popup was dismissed never fires)
//   low     a bar supply at zero for a hero set to end its hunt on empty, while hunting; id = session + item. Never for a resource
//           the hero does not use (a drink for a hero with no mana pool), and
//           never "out of" while the store pays per use (supply_source `store`
//           or on_empty `switch`: HUNT_SCREEN_SPEC §3.4 rule 7, the hunt never
//           stops for lack of stock). A bar slot names ONE item: its stock is
//           that item's bag stack.
//   ended   the hunt section saying `ended`, id = session
//   away    "While you were away": on return, what the hunt did since this
//           browser last showed it (away-recap.js), id = session + the stamp
//   invite  a party invite waiting for the character (`party_invites`), id =
//           the server's invite id; Join / No thanks answer it, and it goes
//           when the server no longer lists it (answered anywhere, expired)
//   party   what another player's move did to this hero (`party_notices`,
//           2027-02-18-party-truth.sql), id = the server's notice id: said no,
//           removed it, closed the party, left; and a seat of this hero's party
//           whose own hunt ended while this hero hunts on (the party view's
//           members[].ended, 1093-party-rule.sql), id = session + seat + its end
//   partywarn  a warning first: the leader is about to take the party above this
//           hero's level (a `party_notices` ground_warn, id = the notice's; the newest alone stands, and only while the server lists it), or a
//           friend's stamina is low (`stamina_low_ms`, id = session + ':party', one a party)
//   spell   a level-up in the record unlocked moves for the weapon worn (spell-news.js:
//           the projection's own diff, never on a load), one line for all of them,
//           id = each move's (`also` records the rest); it goes once they are on the bar
//   work    a fuel run into the Great Hearth this page watched burned out, or a job it watched ended (town-news.js), id = the run's recipe
//           and start, or the job's
//   title   titles earned and not claimed (town-news.js), one line, id = each title's (`also` the rest)
//   rename  a Game Master took a hero's name back (town-news.js renameNewsOf): Choose a name opens the Characters window on it
//
// THE RULE: an alert fires ONCE per event id. The ids already shown are kept
// in memory for the page and in the character's residue (`alerts.seen`,
// display state, bounded) for the next visit, so a reload or a re-sent
// envelope never repeats one. Which kinds show is the residue's `alerts.off`.
// A LIVE line (LIVE below: a supply at zero, a friend's low stamina) says what the
// record says now, so it is the envelope's: it stands only while the server says
// it of the open hunt, in that read's words, and is news again if said again.
// Nothing here gates or spends anything; the "Start again" button is an
// intent (CharacterSession.restartHunt) like every other.
// ════════════════════════════════════════════════════════════════════════
import { ALERT_INDEX } from '../data/alerts.js';
import { SOUND_CUE } from '../data/sound-switches.js';
import { alertsResidueOf as residueOf, alertShown, partsOf } from './alert-prefs.js';
export { alertShown, setAlertShown } from './alert-prefs.js';
import { t } from '../render/player-text.js';
import { ALERTS_SEEN_MAX, alertSeenId } from '../session/residue.js';
import { huntOf, settingsOf } from '../session/hunt-sections.js';
import { huntLootOf } from '../session/item-sections.js';
import { huntName, invitesOf, noticesOf, partyMembershipOf } from '../session/party-sections.js';
import { roomOfHunt } from '../data/boss-halls.js';
import { seatBack, partyStillHunts, cameHomeLine, seatEnds, staminaLines, ownSeatEnd, pickOver, toldByParty, onCard, whyEnded, warnedOf, noticeLine, partyEndFold, runsOn, boldPickLine, dressedLine } from './party-end-lines.js';
export { seatBack, partyStillHunts, cameHomeLine };
import { itemName, itemNameFor } from './widgets/bits.js';
import { noShotAlert } from './hunt-go.js';
import { lowItems } from './low-supply.js';
import { deathSeen } from './death-popup.js';
import { summaryClosedFor, forgetUnreadSummary, pastToRead, recordPast } from '../hunt-view/summary-recorder.js';
import { awayRecapOf, awayRecapFrom, awayLineNow, awaySettled, stampAway as stampNow, markBack, backWithNoStamp, pinAway, unpinAway } from './away-recap.js';
import { askPastHunt } from '../session/past-hunt.js';
import { jobDoneOf, titleNewsOf, renameNewsOf, notWornWatch } from './town-news.js';
import { openJobOf } from '../session/trade-sections.js';
import { askLastJob } from '../session/job-quotes.js';
import { pieceNewsOf, pieceNewsOver } from './piece-words.js'; import { createFindQueue } from '../session/find-hold.js';
import { piecesOf } from '../session/piece-sections.js';
import { tallyOf, pickWords, storedWords } from '../session/tally-sections.js';
import { tallyAskLines } from './tally-asks.js';
import { tallyTask } from '../data/tally-tasks.js';
import { gold } from '../render/format.js';
import { levelOf } from '../session/character-sections.js';
import { ITEMS } from '../data/items.js';
import { trackOnce } from '../net/observability.js';
import { trainingOf as trainedBy } from '../data/training.js';
import { endedWords as trainingEndWords } from './training-words.js';
import { spellWatch, movesOnBar } from './spell-news.js';
import { talentWatch } from './talent-news.js';
import { cropWatch } from './farm-news.js';
import { runRulesOf } from '../data/tower.js';
import { deathLine, wayBackOf, seatKiller } from './fallen.js';
import { who, rareOf, runOutOf } from './hunt-event-alerts.js';
export { runOutOf };

/* The lines a new hunt retires once its session is open (the last hunt's end, death and low supply). */
const RETIRE = new Set(['ended', 'trained', 'death', 'low']);
/* THE LIVE LINES say what the record says NOW of the open hunt (a bar supply at zero, a friend's low stamina, a leader's
   Bold), not something that happened: ids `low:<session>:…`, `lowstam:<session>:…` and `boldpick:<session>`. Each is the envelope's (CLAUDE.md §6): its words are this read's, it
   goes when the server stops saying it, and its id is forgotten then, so the server saying it again is news again (a friend refills,
   then runs low once more). Full-game audit F7, 2026-11-15: a stamina line stood eleven hours after the server stopped saying it. */
const LIVE = /^(?:low|lowstam|boldpick):/;
/* THE HOOK, COUNTED (designer 2026-11-10: "Your hero keeps hunting after you close the game"). Three funnel steps this centre is the one to see,
   sent as the coach's are (observability.js trackOnce: once per scope in a page load, a no-op where nothing sends). Numbers and ids only: a slot,
   a ground id, an item id, a Level, minutes. Never a name. Nothing reads them back.
     left_with_hunt_running  the page was hidden or closed over an open hunt            per hero, once hidden and once closed
     away_recap_shown        "While you were away" came up for a hunt                   per line
     first_gear_found        a piece of gear landed in the open hunt's loot, in view    per hero */
const GEAR_TYPES = new Set(['armor', 'weapon', 'offhand', 'jewelry']);
/** The gear ids in this hero's open hunt's loot (the server's `hunt.loot`), or null with no open hunt or no loot sent. */
function huntGearOf(cs) {
  const h = huntOf(cs), loot = huntLootOf(cs);
  if (!h || h.ended || !loot) return null;
  return loot.filter((l) => l.count > 0 && ITEMS[l.item] && GEAR_TYPES.has(ITEMS[l.item].type)).map((l) => l.item);
}

/**
 * What this character's record says happened, as candidate alerts (pure).
 * @param {(party: string, seat: number) => boolean} ownSeat  another open own hero's seat (it tells its own end)
 * @param {boolean} told  an own hero its end brought home says it (party-end-lines.js toldByParty)
 * @param {string} card  the card of the hero on screen says its end (party-end-lines.js onCard): a System line at most (`log`), no toast and no badge
 * `back`: the party it fell out of takes it back (fallen.js wayBackOf); `killer(seat)`: who killed a seat (seatKiller)
 * @returns {Candidate[]}
 */
function candidatesOf(cs, viewed, ownSeat, told, home, card, warned, back, killer) {
  const log = card !== '';
  /** @typedef {{id: string, kind: string, text: string, session: string|null, invite?: string, ask?: string, item?: string, quiet?: boolean, own?: boolean, stays?: boolean, rest?: boolean, log?: boolean, party?: string, seat?: number|string|null, gold?: number, cache?: boolean, fold?: string, foldText?: string, main?: boolean, held?: boolean, action?: string, button?: string, go?: number}} Candidate */
  /** @type {Candidate[]} */
  const out = (invitesOf(cs) || []).map((i) => ({ id: 'invite:' + i.id, kind: 'invite', session: null, invite: i.id,
    text: t('shell.invites_to_their_party', { from: i.from, name: who(cs) }) }));
  /* What another player's move did to this hero, once per notice the server wrote. */
  for (const n of noticesOf(cs) || []) {
    const w = warned(n), said = noticeLine(n, w ? w.names : who(cs), w && w.heroes ? w.heroes : [cs]);   // a pick over own heroes: one line (party-end-lines.js warnedOf)
    if (!said) continue;
    const line = { id: 'party:' + n.id, kind: n.kind === 'ground_warn' ? 'partywarn' : 'party', session: null, text: said, party: w ? w.party : undefined, seat: w ? w.seat : undefined };
    /* stepped out for a friend: the line's press opens the pair's Hunts on its leader, so they go hunting again (party-end-lines.js steppedOutOf) */
    if (n.kind === 'room' && w) Object.assign(line, { action: 'hunts', button: t('party.room_hunt'), go: w.go });
    out.push(line);
  }
  /* Tamsin's payments (the server's claims of the last day, `tally.recent`): one line each, ever. */
  for (const p of (tallyOf(cs) || { recent: [] }).recent) {
    out.push({ id: 'tally:' + p.claim, kind: 'tally', session: null, item: p.item, gold: p.gold, cache: !!p.cache,
      text: t(p.cache ? 'shell.tamsin_paid_cache_for' : 'shell.tamsin_paid_and_for', { name: who(cs), gold: gold(p.gold), p: pickWords(p, itemNameFor),
        cache: pickWords({ kind: 'piece', item: p.cache }, itemNameFor), label: (tallyTask(p.task) || { label: t('shell.a_tally') }).label })
        /* the bag had no room: where to look for it (2340-tally-to-storage.sql) */
        + (p.stored.length ? ' ' + t('shell.tamsin_stored', { items: storedWords(p, itemNameFor).join(', ') }) : '') });
  }
  /* A tally task another hero of this party took (1177-tally-party.sql): one card each, waiting for Take or No thanks (tally-asks.js). */
  out.push(...tallyAskLines(cs));
  const h = huntOf(cs);
  if (!h) return out;
  /* A TRAINING SESSION is no hunt (Tyler 2026-11-16): its end is a label and its button opens Training (its own Start, never the
     hunt's restart); while it runs it spends no supply and needs no ammo, so it raises no supply line. */
  if (trainedBy(h.huntId)) {
    if (h.ended) out.push({ id: 'trained:' + h.sessionId, kind: 'trained', session: h.sessionId, quiet: viewed,
      text: t('training.alert_ended', { name: who(cs), why: trainingEndWords({ reason: h.endReason }) }) });
    return out;
  }
  const where = huntName(h.huntId);
  /* A boss room has no "Start again": its one door is the press on the ground's page (a call's fee or a hall's key: src/data/boss-halls.js). */
  const endedKind = roomOfHunt(h.huntId) ? 'party' : 'ended', endedSession = endedKind === 'ended' ? h.sessionId : null;
  /* A death ends the hunt (CORE_MODEL.md §4): the death alert stands in for the ended one. The character
     on screen gets the death POPUP instead (death-popup.js, Tyler 2026-10-19), and a death whose popup was
     already dismissed never comes back as a side line. */
  /* A RUN GROUND, no death (no popup either: death-popup.js): the Burning Tower's Hearth spat the hero out, or Keeper Dunn carried it up
     out of the Catacombs; an ended line in the run's own words */
  /* ONE EVENT, ONE LINE: a hero that came home while its party hunts on says it itself (its own line, its end card or its death), so the
     party's line about its seat is told too, for every own hero (QA pass 10: two lines for one leave) */
  const seatEnd = h.ended ? ownSeatEnd(cs, home) : null;
  if (seatEnd) out.push({ id: seatEnd.id, kind: 'party', session: null, quiet: true, text: seatEnd.text });
  const run = h.ended && h.endReason === 'died' ? runRulesOf(h.huntId) : null;
  if (run) {
    out.push(/** @type {any} */ ({ id: 'ended:' + h.sessionId, kind: 'ended', session: null, run: h.sessionId, quiet: viewed || told, own: true, log: log || runsOn(cs, home), ...partyEndFold(cs, h),
      text: run.family === 'catacomb' ? t('catacomb.alert_carried', { name: who(cs) }) : t('tower.alert_spat', { name: who(cs) }) }));
  } else if (h.ended && h.endReason === 'died') {
    if (!deathSeen(cs, h.sessionId)) out.push({ id: 'death:' + h.sessionId, kind: 'death', session: h.sessionId, quiet: told, own: true, log, ...deathLine(cs, who(cs), h, back) });   // who, to what, why and where now (fallen.js); on screen the popup says it, so the line is System chat's alone
  }
  /* "Party came home" only once the server's party section says it ended (QA pass 4: three stacked while the party still hunted): a party
     with a seat still hunting holds the line back */
  else if (h.ended && (h.endReason === 'party_member_left' || h.endReason === 'party_member_died') && partyStillHunts(cs)) { /* the party hunts on */ }
  /* LEAVE TOGETHER (Tyler 2026-10-22): "<Name> left the hunt, so <hero> came home too." / "<Name> died, so ..." */
  else if (h.ended && h.endReason === 'party_member_died') out.push(runRulesOf(h.huntId) ? /** @type {any} */ ({ id: 'ended:' + h.sessionId, kind: 'party', session: null, run: h.sessionId, log, text: cameHomeLine(h, who(cs)) })   // no death (a run kills nobody)
    : { id: 'death:' + h.sessionId, kind: 'death', session: h.sessionId, log, text: cameHomeLine(h, who(cs)) });
  /* ONE PARTY, ONE END LINE (party-end-lines.js partyEndFold): a party hero's end carries the party's fold, a solo hero's stands alone */
  else if (h.ended && h.endReason === 'party_member_left') out.push({ id: 'ended:' + h.sessionId, kind: endedKind, session: endedSession, log,
    text: cameHomeLine(h, who(cs)), ...(endedKind === 'ended' ? partyEndFold(cs, h) : null) });
  /* The hero ON SCREEN gets its hunt summary instead (shell.js followSummary), the one notice of a return (designer walk 2026-10-25 #5): marked seen, never shown. */
  else if (h.ended) out.push(seatEnd ? { id: 'ended:' + h.sessionId, kind: 'party', session: null, quiet: viewed, rest: true, text: seatEnd.text }
    : { id: 'ended:' + h.sessionId, kind: endedKind, session: endedSession, quiet: viewed || told, own: true, log, text: t('summary.ended_in', { name: who(cs), ground: where, why: whyEnded(h).replace(/([^.!?…])$/, '$1.') }),
      ...(endedKind === 'ended' ? partyEndFold(cs, h) : null) });
  else {
    for (const l of lowItems(cs, h.hero)) {
      out.push({ id: 'low:' + h.sessionId + ':' + l.item, kind: 'low', session: h.sessionId, item: l.item,
        text: t('shell.is_out_of', { name: who(cs), item: itemName(l.item) }) });
    }
    const noShot = noShotAlert(cs, who(cs));
    if (noShot) out.push({ id: 'low:' + h.sessionId + ':noshot', kind: 'low', session: h.sessionId, ...noShot });
    /* A friend's stamina, before it sends anyone home: one line a party (party-end-lines.js staminaLines) */
    const p = partyMembershipOf(cs);
    out.push(...staminaLines(p, h.sessionId, who(cs), ownSeat), ...seatEnds(p, who(cs), ownSeat, killer));
  }
  return out;
}

/* How long a finished job's line waits for the server's result before it is said without one. */
const JOB_RESULT_MS = 8000;
/* a field due this moment is still read no sooner than this */
const CROP_READ_MS = 5000;
/* The kinds whose same words standing twice say nothing new (an invite each has its own Join, so it is never folded). */
const DEDUPE = new Set(['ended', 'death', 'party', 'whisper']);
/* THE LINES THAT WAIT FOR AN ANSWER THE SERVER STILL HOLDS (fast-forward round 3, pass I: a friend request and a party invite made before
   Level 5 were saved as seen on their first showing, and after a reload nothing pointed to them while the Friends and Party windows were still
   hidden): told once on a page, NEVER saved as seen, so every load raises the line again for as long as the server lists the ask. The ask
   answered (anywhere) takes the line down (social-watch.js, the invite's own retire below). */
const WAITS = new Set(['friend', 'invite', 'crops']);

/**
 * @param {object} account  the AccountSession (its open characters, and 'opening' / 'closed')
 * @param {object} [opts]   { track(name, props, scope): the funnel's sender (the tests'), clock(): ms since the page loaded }
 */
export function createAlertCenter(account, opts) {
  const track = (opts && opts.track) || trackOnce;
  const sinceLoad = (opts && opts.clock) || (() => (typeof performance !== 'undefined' ? performance.now() : 0));
  const gearSeen = new Map();        // slot -> { session, ids: Set } the gear already in the open hunt's loot
  const heroUnit = new Map();        // slot -> { session, unit } the hero's unit the last read of its hunt named (display state)
  const jobSeen = new Map();         // slot -> the job this page last read running (trade-sections.js openJobOf)
  const alerts = [], finds = createFindQueue();   // newest first; the finds still to fall in the World (find-hold.js)
  const taken = new Set();           // the ids said first and taken back for another hero's line
  const seen = new Map();            // slot -> Set of ids shown on this page
  const watching = new Map();        // slot -> [unsubscribe]
  const firing = new Set();          // slots whose scan is firing: its own seen-list write re-enters no scan (a slipped seen check recursed without end)
  const listeners = new Set();
  /* The slots whose next read is a RETURN: this page's first of the hero, or the first after it was left (leaving). A hunt in view is never "away". */
  const returning = new Set();
  /* THE RETURN IS JUDGED FROM A READ THAT CAME AFTER IT (Tyler 2026-12-20, a party of four 2 h 48 min away: one hero "Reached Level 19 and earned
     27,409 gp", three "earned 1,060 gp", all four the same 949 kills and ~37,800 gp on the server). A page left hidden holds each hero's record as
     it was when it hid; shown again, the heroes not on screen were judged on their first event (any emit, not only their catch-up read), so the
     card said the hunt's first minutes against the whole absence. slot -> the hero's `receivedAt` when the page was left: its return waits for
     an envelope applied after that (page-away.js catchUp, or a pushed frame). A hero never read then has nothing stale to wait out. */
  const heardWhenLeft = new Map();
  const caughtUp = (cs) => !heardWhenLeft.has(cs.slot) || cs.receivedAt !== heardWhenLeft.get(cs.slot);
  let n = 0;

  /* a line of a kind that fades, older than its fade (sinceLoad: the page's clock), as is every line shown as one with it (partsOf) */
  const faded = (a) => { const ms = a.stays ? 0 : a.fadeMs || (ALERT_INDEX[a.kind] || {}).fadeMs; return !!ms && partsOf(alerts, a).every((o) => Number.isFinite(o.born) && sinceLoad() - o.born >= ms); };
  const changed = () => { for (const fn of Array.from(listeners)) { try { fn(); } catch (e) { console.error('[alerts] a listener failed', e); } } };
  let idle = false;   // the page shows but the player looks elsewhere (attend): no stamp is renewed, nothing is judged
  /* hidden (leaving hidden, until shown): nothing judged, no stamp renewed; the viewed hero streams on awayAfterMs and was judged early (live v0.3.12) */
  let hiddenPage = false;
  const seenOf = (slot) => { let s = seen.get(slot); if (!s) { s = new Set(); seen.set(slot, s); } return s; };
  /* Has this character been shown id `id`, on this page or (the residue) before it. */
  const wasSaved = (cs, id) => { const stored = residueOf(cs).seen; return Array.isArray(stored) && stored.includes(id); };
  const wasSeen = (cs, id) => seenOf(cs.slot).has(id) || wasSaved(cs, id);
  const heroAt = (party, seat) => account.characters().find((o) => { const m = partyMembershipOf(o); return !!m && m.id === party && m.me === seat; });
  const homeSeat = (party, seat) => { const o = heroAt(party, seat), h = o && huntOf(o); return !!o && (!h || h.ended || o.leaveAt?.() > 0); };
  const ownSeatOf = (cs) => (party, seat) => { const o = heroAt(party, seat); return !!o && o !== cs; };
  /* A hero not judged yet keeps its absence for the next load (2026-11-04: a reload 0.6 s after Play ate the card). A card up holds its own stamp
     (away-recap.js pinStands, fit bar C2); a line read is retired there (`told`), so it never comes back (audit 2026-11-18 A23). */
  const stampAway = (cs, leaving) => (leaving && returning.has(cs.slot) ? false : stampNow(cs, leaving, (id) => wasSeen(cs, id)));
  /* the away card went (closed, or a new hunt took it): read, saved as told, its stamp un-pinned and renewed */
  function release(cs, a) {
    if (!cs || !cs.record) return;
    if (!wasSaved(cs, a.id)) keepSeen(cs, residueOf(cs).seen, [a.id]);
    seenOf(cs.slot).add(a.id);
    if (unpinAway(cs, a) && !idle) stampNow(cs, false, (id) => wasSeen(cs, id));
  }
  /* ONE WINDOW FOR EVERY HERO (QA pass 8: "Away 27 min" over 339 kills for Tibb and 51 for Rhea in one hunt): a hero's renewed stamp renews
     every other open hero's with it, so the next return judges them all from one moment, the card's header */
  let aligning = false;
  function stampAll(from) {
    if (aligning) return;
    aligning = true;
    try {
      for (const o of account.characters()) {
        if (o === from || !watching.has(o.slot) || returning.has(o.slot)) continue;
        stampNow(o, false, (id) => wasSeen(o, id), true);
      }
    } finally { aligning = false; }
  }
  const spells = spellWatch(), talents = talentWatch(), crops = cropWatch(), notWorn = notWornWatch();
  /* the field's countdown ran out: the hero that read it is read once more, and only that answer says a crop is ready (farm-news.js) */
  /** @type {any} */ let cropTimer = null;
  function awaitCrops(cs) {
    const due = crops.dueMs(cs);
    if (due === null || typeof cs.load !== 'function') return;
    clearTimeout(cropTimer);
    cropTimer = setTimeout(() => { if (watching.has(cs.slot)) cs.load(); }, Math.max(CROP_READ_MS, due + 1000));
    if (cropTimer && typeof cropTimer.unref === 'function') cropTimer.unref();
  }

  /* `c.also`: more ids the one line stands for (a prompt for several spells), recorded as seen with its own. */
  function fire(cs, c) {
    /* ONE ID, AS THE SAVED LIST KEEPS IT (residue.js alertSeenId, QA pass 9): a line whose id the residue would drop was closed for the page only */
    c.id = alertSeenId(c.id); if (Array.isArray(c.also)) c.also = c.also.map(alertSeenId);
    const mine = seenOf(cs.slot);
    const stored = residueOf(cs).seen;
    /* (a line that waits is judged on this page only: an id an older page saved is no answer, WAITS above) */
    if (WAITS.has(c.kind) ? mine.has(c.id) : wasSeen(cs, c.id)) return false;
    /* A PARTY'S LINE IS ONE LINE FOR EVERY OWN HERO (QA pass 8: "Piet: Died · The rest hunt on" came back on every reload): a DEDUPE line any own
       hero has seen or closed, on this page or in its saved list, is seen by all, so a hero opened later never raises it again. */
    if (DEDUPE.has(c.kind) && account.characters().some((o) => wasSeen(o, c.id))) { mine.add(c.id); if (!c.transient) keepSeen(cs, stored, [c.id]); return false; }
    /* ONE WARNING A PARTY (QA pass 13: four own heroes in one party each raised the same friend's low stamina, and System chat said it four
       times; QA pass 14: three low together said it three times): the party's low stamina already standing for another own hero IS this line. Seen here, so it stays one line while
       the server keeps saying it; when the server stops, forget() lets it be news again. */
    const seatLine = c.party ? alerts.find((a) => a.kind === c.kind && a.party === c.party && a.seat === c.seat && a.slot !== cs.slot) : null;   // another hero's: a newer one of this hero's is news
    if (seatLine) { mine.add(c.id); keepSeen(cs, stored, [c.id]); const moved = seatLine.text !== c.text; seatLine.text = c.text; return moved; }   // in this read's words
    const ids = [c.id].concat(Array.isArray(c.also) ? c.also : []);
    for (const id of ids) mine.add(id);
    /* TOLD ONCE, WHICHEVER WAY (QA pass 10: a hunt left by hand, its end card read, read "has ended · Start again" on the next load of another
       hero): a quiet line was said by its own card, so it is saved as told like a line that was shown */
    if (c.quiet) keepSeenByAll(cs, stored, ids);
    if (c.quiet) return false;
    if (!alertShown(cs, c.kind, account.characters())) return false;
    /* ONE LINE ONCE ON SCREEN (QA pass 4: "Party ended" three times, one a hero of the same party): the same words of the same kind already
       standing are not said again */
    /* ...and the hero it was dropped for has seen it too, in its saved list (QA pass 7: "Torva: Died · The rest hunt on" came back on every
       reload for the second hero of the party, which never stored the id) */
    if (DEDUPE.has(c.kind) && alerts.some((a) => a.kind === c.kind && a.text === c.text)) { if (!c.transient) keepSeen(cs, stored, ids); return false; }
    const kind = ALERT_INDEX[c.kind];
    /* NEWS OF A LEVEL IS REPLACED BY THE NEXT (designer re-read 2026-12-11: the Level 5 talent line stood at Level 10): a kind marked `replaces` keeps one line a hero */
    if (kind.replaces) for (let i = alerts.length - 1; i >= 0; i--) if (alerts[i].kind === c.kind && alerts[i].slot === cs.slot) alerts.splice(i, 1);
    alerts.unshift(Object.assign({ key: 'a' + (++n), slot: cs.slot, action: kind.action, button: kind.button, decline: kind.decline || null,
      share: kind.share || null, glyph: kind.glyph, pending: false, msg: '', born: sinceLoad() }, c));
    if (c.kind === 'away' && c.session) track('away_recap_shown', { slot: cs.slot, minutes: c.minutes, still_hunting: !c.ended, levels: c.levels }, c.id);
    if (alerts.length > 32) alerts.length = 32;
    if (c.cue && globalThis.dispatchEvent) globalThis.dispatchEvent(new CustomEvent(SOUND_CUE, { detail: { find: c.cue } }));   // a big find's chime (piece-words.js `cue`; sound-watch.js plays it)
    const fadeMs = c.stays ? 0 : c.fadeMs || kind.fadeMs;   // `stays`: a line that waits for its press, whatever its kind (widgets/iron-slayer.js); `fadeMs`: its own time (fallen.js)
    if (fadeMs) {
      const key = alerts[0].key;
      const fade = /** @type {any} */ (setTimeout(() => { const a = alerts.find((x) => x.key === key), parts = a ? partsOf(alerts, a) : []; if (!a || parts.some((o) => o.born > a.born)) return; for (const o of parts) alerts.splice(alerts.indexOf(o), 1); changed(); }, fadeMs));
      if (fade && typeof fade.unref === 'function') fade.unref();   // a fade never holds a process open (Node's tests; a browser's timer has no unref)
    }
    /* `transient`: live news a reload never raises again, so it takes no place in the saved list; nor does a line that waits (WAITS), nor the
       away card's, which is told until it is closed (release) */
    if (!c.transient && !WAITS.has(c.kind) && c.kind !== 'away') keepSeenByAll(cs, stored, ids);
    return true;
  }
  /* the ids a line stood for, added to this character's saved `alerts.seen` */
  function keepSeen(cs, stored, ids) {
    const r = residueOf(cs);
    cs.setResidue('alerts', { off: Array.isArray(r.off) ? r.off : [], seen: (Array.isArray(stored) ? stored : []).concat(ids).slice(-ALERTS_SEEN_MAX) });
  }

  /* ...and a line any own hero of the party would say (a seat's end) is told for every open one of them at once, so a fade or a reload never brings
     it back on another (QA pass 10: "Agnes: Died" faded on one hero and came back on the next) */
  function keepSeenByAll(cs, stored, ids) {
    keepSeen(cs, stored, ids);
    const shared = ids.filter((id) => id.startsWith('partyend:'));
    for (const o of shared.length ? account.characters() : []) {
      const st = residueOf(o).seen;
      if (o !== cs && o.record && !(Array.isArray(st) && st.includes(shared[0]))) keepSeen(o, st, shared);
    }
  }

  /* THE HUNT A YARD TOOK OVER (post-patch audit 2026-11-18 B4): its Gold, Kills and Best find are its own tally, the server's answer for that
     one session (src/session/past-hunt.js), read once; the line is judged again against its own stamp with it, and keeps its id. */
  const pastAsked = new Set();
  function askPast(cs, a) {
    const session = a.facts && a.facts.ask;
    if (!session || !a.stamp || pastAsked.has(cs.slot + ':' + session)) return;
    pastAsked.add(cs.slot + ':' + session);
    askPastHunt(account, cs, session).then((past) => { if (past) retell(cs, a, null); }).catch(() => {});
  }

  /* EARLIER HUNTS KEEP EVERY HUNT (post-140 audit C4): a hunt that ended unseen under a newer session (the yard its plan opened) is read
     once, as the away line's is (one read for both, src/session/past-hunt.js), and its card goes into the list (summary-recorder.js). */
  const historyAsked = new Set();
  function readPast(cs) {
    for (const id of pastToRead(cs)) {
      if (historyAsked.has(cs.slot + ':' + id)) continue;
      historyAsked.add(cs.slot + ':' + id);
      askPastHunt(account, cs, id).then((past) => { if (past) recordPast(cs, id, past); }).catch(() => {});
    }
  }

  /* A live line the server stopped saying is forgotten, on this page and in the saved list: said again, it fires again. */
  function forget(cs, unsaid) {
    const mine = seenOf(cs.slot), r = residueOf(cs);
    for (const id of Array.from(mine)) if (unsaid(id)) mine.delete(id);
    if (Array.isArray(r.seen) && r.seen.some(unsaid)) cs.setResidue('alerts', { off: Array.isArray(r.off) ? r.off : [], seen: r.seen.filter((id) => !unsaid(id)) });
  }

  /* first_gear_found: the first read of a hunt is the baseline (what dropped unseen is the return's news, not a find); a gear id new since then is the find. */
  function noteGear(cs) {
    const ids = huntGearOf(cs);
    if (!ids) return;
    const h = huntOf(cs), was = gearSeen.get(cs.slot);
    if (!was || was.session !== h.sessionId) { gearSeen.set(cs.slot, { session: h.sessionId, ids: new Set(ids) }); return; }
    const found = ids.find((id) => !was.ids.has(id));
    if (!found) return;
    for (const id of ids) was.ids.add(id);
    const lv = levelOf(cs);
    track('first_gear_found', { slot: cs.slot, hunt: h.huntId, item: found, level: lv ? lv.level : null }, 'gear:' + cs.slot);
  }
  /* left_with_hunt_running: every open hero whose hunt is open as the page goes. `how`: hidden (it may come back) or closed. */
  function noteLeft(how) {
    for (const cs of account.characters()) {
      const h = huntOf(cs);
      if (!h || h.ended) continue;
      const lv = levelOf(cs);
      track('left_with_hunt_running', { slot: cs.slot, hunt: h.huntId, level: lv ? lv.level : null, minutes: Math.round(sinceLoad() / 60000), how }, 'left:' + how + ':' + cs.slot);
    }
  }

  /* THE JOB THIS PAGE SAW (town-news.js jobDoneOf): kept while the record holds it; gone from the record, its line waits for the server's result
     (job-quotes.js askLastJob, which scans again once it is read), at most JOB_RESULT_MS, then says it without. */
  function jobDone(cs) {
    const job = openJobOf(cs), saw = jobSeen.get(cs.slot);
    if (job && (!saw || saw.id === job.id)) { jobSeen.set(cs.slot, job); return null; }
    if (!saw || !cs.record) return null;
    const last = askLastJob(account, cs, saw.id, () => scan(cs));
    const line = jobDoneOf(cs, saw, last);
    if (line && !last) {
      if (!saw.waitFrom) { jobSeen.set(cs.slot, Object.assign({}, saw, { waitFrom: Date.now() })); setTimeout(() => { if (watching.has(cs.slot)) scan(cs); }, JOB_RESULT_MS); }
      if (Date.now() - (saw.waitFrom || Date.now()) < JOB_RESULT_MS) return null;
    }
    if (job) jobSeen.set(cs.slot, job); else jobSeen.delete(cs.slot);
    return line;
  }
  /* The away line of a job that ended while the page was away: its result, read once, then the line is judged again against its own stamp. */
  function askJob(cs, a) {
    if (!a.askJob || !a.stamp) return;
    const last = askLastJob(account, cs, a.askJob, () => scan(cs));
    if (last) retell(cs, a, last);
  }
  /* An away line still up, judged again against its own stamp: what it says, its id kept. */
  function retell(cs, a, last) {
    const again = /** @type {any} */ (alerts.includes(a) ? awayRecapFrom(cs, a.stamp, last) : null);
    if (!again || again.id !== a.id) return;
    Object.assign(a, { facts: again.facts, said: again.said, text: again.text, askJob: again.askJob });
    changed();
  }

  function scan(cs) {
    let any = false;
    noteGear(cs);
    readPast(cs);
    const hu = huntOf(cs);
    if (hu && Number.isInteger(hu.hero.unit)) heroUnit.set(cs.slot, { session: hu.sessionId, unit: hu.hero.unit });
    /* ON SCREEN: the viewed slot, or, while the first character is still loading (a reload, a sign-in), the one the
       account is opening, since it becomes the viewed one (AccountSession._open: `viewed === null` -> this slot).
       Without that a reload raised "has ended · Start again" over the hero on screen (QA2's Pellow, 10-25). */
    const now = candidatesOf(cs, account.viewed === cs.slot || account.viewed === null, ownSeatOf(cs), toldByParty(cs, account, alertShown), homeSeat, onCard(cs, account), (n) => warnedOf(account, cs, n, who), !!(wayBackOf(account, cs) || {}).hunt, (s) => seatKiller(account, cs, s));
    /* "While you were away" (away-recap.js): judged against the last-seen stamp BEFORE it is renewed. */
    const judged = returning.has(cs.slot) && !hiddenPage && caughtUp(cs);
    if (judged) heardWhenLeft.delete(cs.slot);
    const away = judged ? awayRecapOf(cs) : null;
    if (away) { now.push(away); markBack(cs, away.session, away.at); } else if (judged) backWithNoStamp(cs);
    /* A job this page watched that ended on its own, with the server's result once it is read (one read, a job's end). */
    const ended = jobDone(cs);
    if (ended) now.push(ended);
    /* a friend leads this hunt on Bold: the members are told on their own screen (party-end-lines.js boldPickLine) */
    const bold = boldPickLine(account, cs, who);
    if (bold) now.push(bold);
    for (const c of [titleNewsOf(cs, (id) => wasSeen(cs, id)), renameNewsOf(cs, (id) => wasSeen(cs, id)), notWorn(cs)]) if (c) now.push(c);
    /* A Trait piece this hero just found (piece-words.js: the answer's hunt_settle.found, or a frame's fresh find), once a piece. */
    now.push(...pieceNewsOf(cs, (id) => wasSeen(cs, id), who(cs), typeof cs.serverNow === 'function' ? cs.serverNow() : NaN)
      .filter((c) => !c.id.startsWith('piece:') || !finds.hold(c.id, cs, c.piece.id, () => { if (watching.has(cs.slot) && fire(cs, c)) changed(); })));
    /* A level-up in this record that unlocked moves (spell-news.js): one line for all of them, never on a load. */
    const spell = spells.news(cs, (id) => wasSeen(cs, id), who(cs));
    if (spell) now.push(spell);
    /* points Auto-pick or the route placed at a level-up (talent-news.js), never on a load, nor beside the welcome back card that says them (away-party.js) */
    const tal = talents.news(cs, (id) => wasSeen(cs, id), who(cs), !!away, alerts.find((a) => a.kind === 'talent' && a.slot === cs.slot) || null);
    if (tal) now.push(tal);
    const crop = crops.news(cs);
    if (crop) now.push(crop);
    awaitCrops(cs);
    firing.add(cs.slot);
    try {
      for (const c of now) any = fire(cs, c) || any;
      /* the card stays until it is closed: its stamp is pinned (away-recap.js) */
      if (away && alerts.some((a) => a.kind === 'away' && a.slot === cs.slot && a.id === away.id)) pinAway(cs, away);
    } finally { firing.delete(cs.slot); }
    /* A town job's return waits for the settle that pays it; the stamp waits with it. */
    if (judged && awaySettled(cs)) returning.delete(cs.slot);
    if (!returning.has(cs.slot) && !idle && !hiddenPage && stampAway(cs) === true) stampAll(cs);
    /* A NEW HUNT RETIRES THE LAST ONE'S LINES (Brannoc 10-22: "has ended · Start again" stayed up into the next
       hunt): once the server says another session is open, an ended, death or low line of an older one goes. */
    const h = huntOf(cs);
    const open = h && !h.ended ? h.sessionId : null;
    /* The live lines this read says of the open hunt, by id, and the ones it no longer says (LIVE, above). */
    const said = new Map(now.filter((c) => LIVE.test(c.id)).map((c) => [c.id, c.text]));
    const unsaid = (id) => !!open && LIVE.test(id) && id.split(':')[1] === open && !said.has(id);
    forget(cs, unsaid);
    const gone = [];   // away lines a new hunt took: released after the walk (its writes re-enter a scan)
    for (let i = alerts.length - 1; i >= 0; i--) {
      const a = alerts[i];
      /* A FADING LINE PAST ITS TIME GOES ON THE NEXT READ TOO (2026-12-11): a timer a hidden tab held back never keeps it up */
      if (faded(a) || (a.kind === 'crops' && !crops.standing())) { alerts.splice(i, 1); any = true; continue; }
      /* ...and its own line that the rest hunt on goes once they do not (QA pass 12), out of the System tab too (`taken`): the party's line is there (QA pass 13: two for one death) */
      if (a.own && toldByParty(account.character(a.slot), account, alertShown) && taken.add(a.id) || (a.own && a.kind === 'ended' && onCard(account.character(a.slot), account) === 'same' && taken.add(a.id)) || (a.rest && !ownSeatEnd(account.character(a.slot), homeSeat))) { alerts.splice(i, 1); any = true; continue; }
      /* a Rare's line goes once its seal is broken or the piece is worn, whichever hero did it (the account's newest list) */
      if (a.kind === 'rare' && pieceNewsOver(piecesOf(cs), a.piece)) { alerts.splice(i, 1); any = true; continue; }
      if (a.slot !== cs.slot) continue;
      /* A warning is about what comes next: a friend's low stamina goes with the hunt it was raised in, a warned ground once a hunt is open. */
      const stale = a.kind === 'partywarn' && (a.session ? a.session !== open : !!open);
      /* AN END ALREADY SEEN IS OVER (party panel 2026-11-03: "Pip left the hunt, so Kell came home too" outlived that hunt's summary): the player closed the summary, or dismissed the death. */
      const seenEnd = !!a.session && (a.kind === 'ended' || a.kind === 'trained' || a.kind === 'death') && (summaryClosedFor(cs, a.session) || deathSeen(cs, a.session));
      /* A new spell prompt is answered once the server's bar holds every move it named (added here, or by hand). */
      const added = a.kind === 'spell' && Array.isArray(a.spells) && a.spells.every((id) => movesOnBar(settingsOf(cs)).has(id));
      /* A live line goes when the server stops saying it, and its words are this read's (LIVE, above). */
      if (unsaid(a.id)) { alerts.splice(i, 1); any = true; continue; }
      if (pickOver(a, now)) { alerts.splice(i, 1); any = true; continue; }
      if (seatBack(cs, a.id, open) || (a.id.startsWith('partyend:') && !now.some((c) => c.id === a.id))) { alerts.splice(i, 1); any = true; continue; }
      if (said.has(a.id) && said.get(a.id) !== a.text) { a.text = said.get(a.id); any = true; }
      /* (an invite the server no longer lists, answered elsewhere, expired or its party gone, leaves the lines; `run`: a climb's end, over once the next hunt opens, playtest loop 3) */
      if (stale || seenEnd || added || ((a.kind === 'invite' || a.kind === 'tallyask') && !now.some((c) => c.id === a.id)) || (open && RETIRE.has(a.kind) && a.session && a.session !== open) || (open && a.run && a.run !== open)) { alerts.splice(i, 1); any = true; continue; }
      /* A tally card is this read's: its words and its held Take follow the server's reason now (1203, QA phone 2026-12-11: back in town, still held) */
      const card = a.kind === 'tallyask' ? now.find((c) => c.id === a.id) : null;
      if (card && (card.text !== a.text || !!card.held !== !!a.held)) { a.text = card.text; a.held = !!card.held; any = true; }
      /* "While you were away": what the hunt is doing now is the record's, never the moment the card came up (CLAUDE.md §6). */
      if (a.kind === 'away') { askPast(cs, a); askJob(cs, a); }
      const line = a.kind === 'away' ? awayLineNow(cs, a) : a.text;
      if (line === null) { alerts.splice(i, 1); any = true; if (a.kind === 'away') gone.push(a); } else if (line !== a.text) { a.text = line; any = true; }
    }
    for (const a of gone) release(cs, a);
    if (any) changed();
  }

  function watch(slot) {
    const cs = account.character(slot);
    if (!cs || watching.has(slot)) return;
    const offs = [cs.subscribe((s, why) => { if (why !== 'closed' && !firing.has(s.slot)) scan(s); })];
    if (cs.timeline && typeof cs.timeline.onArrive === 'function') {
      offs.push(cs.timeline.onArrive((ev) => { const c = rareOf(cs, ev, heroUnit.get(cs.slot)) || runOutOf(cs, ev); if (c && fire(cs, c)) changed(); }));
    }
    watching.set(slot, offs);
    returning.add(slot);
    scan(cs);
  }
  function unwatch(slot) {
    for (const off of watching.get(slot) || []) off();
    watching.delete(slot);
    returning.delete(slot);
    gearSeen.delete(slot);
    heroUnit.delete(slot);
    jobSeen.delete(slot);
    spells.forget(slot); talents.forget(slot);
    seen.delete(slot);
    for (let i = alerts.length - 1; i >= 0; i--) if (alerts[i].slot === slot) alerts.splice(i, 1);
    changed();
  }

  const offAccount = account.subscribe((why, slot) => {
    if (why === 'opening' || why === 'opened') watch(slot);
    else if (why === 'closed') unwatch(slot); else if (why === 'dressed') { const c = dressedLine(account, slot), cs = account.character(account.viewed); if (c && cs && fire(cs, c)) changed(); }
  });
  for (const cs of account.characters()) watch(cs.slot);

  return {
    /** Judge this hero's lines again: something a record does not say has changed (its summary was closed, shell.js). */
    rescan(cs) { if (cs && watching.has(cs.slot)) scan(cs); },
    /** A line this centre did not read off a record (the Weighhouse's notices, market-watch.js): fired once by its id. */
    say(cs, c) { if (fire(cs, c)) changed(); },
    /** The alerts on screen, newest first. */
    list: () => alerts.slice(),
    takenBack: () => taken,
    /** How many alerts one character has waiting (the strip's badge). */
    countFor: (slot) => alerts.filter((a) => a.slot === slot && !a.log).length,
    dismiss(key) {
      const i = alerts.findIndex((a) => a.key === key);
      if (i < 0) return false;
      /* a closed line is closed for every hero that would say it (DEDUPE kinds: the next hero's copy stood behind it, QA pass 5), and saved for each of them, so a reload never raises it again (QA pass 8) */
      const [gone] = alerts.splice(i, 1);
      /* the away card closed is the card read: saved as told, its stamp un-pinned (release) */
      if (gone.kind === 'away') release(account.character(gone.slot), gone);
      if (DEDUPE.has(gone.kind)) {
        for (const slot of watching.keys()) seenOf(slot).add(gone.id);
        for (const o of account.characters()) { const st = residueOf(o).seen; if (!(Array.isArray(st) && st.includes(gone.id))) keepSeen(o, st, [gone.id]); }
      }
      changed();
      return true;
    },
    /** Mark an alert's next action in flight (its button goes off) or answered. */
    mark(key, pending, msg) { const a = alerts.find((x) => x.key === key); if (!a) return false; a.pending = !!pending; a.msg = msg || ''; changed(); return true; },
    /** THE PLAYER LOOKED AWAY OR BACK WITH THE PAGE SHOWING (src/app/boot.js: the window's blur and focus; Tyler 2026-12-07, the tab left open): away,
        no stamp is renewed, so the absence keeps its start; back, every open hero is judged as on a return, and a hunt that ended meanwhile is the card. */
    attend(here) { if (here === !idle) return; idle = !here; if (here) for (const cs of account.characters()) if (watching.has(cs.slot)) { returning.add(cs.slot); scan(cs); } },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** The page is being left (src/app/boot.js): every open hero's last-seen stamp and whatever residue still sits in the debounce (a Got it, a
        closed summary, a moved window) go now, every hero stamped first, in ONE put that outlives the page (residue-put.js). `hidden`: only hidden. */
    leaving({ hidden = false } = {}) {
      noteLeft(hidden ? 'hidden' : 'closed');
      if (hidden) hiddenPage = true;
      if (!hidden) for (const cs of account.characters()) forgetUnreadSummary(cs);
      if (!idle) for (const cs of account.characters()) stampAway(cs, true);   // looked away first: the absence began then
      for (const cs of account.characters()) cs.flushResidue({ keepalive: true, hidden }).catch(() => {});
      for (const cs of account.characters()) {
        returning.add(cs.slot);
        if (Number.isFinite(cs.receivedAt)) heardWhenLeft.set(cs.slot, cs.receivedAt); else heardWhenLeft.delete(cs.slot);
      }
    },
    /** The page is shown again (boot.js): each hero's next read judges its return. */
    shown() {
      if (!hiddenPage) return;
      hiddenPage = false;
      /* a read that came while hidden (the viewed hero streams on for awayAfterMs) is still from before the absence: the catch-up is the one */
      for (const cs of account.characters()) if (returning.has(cs.slot) && Number.isFinite(cs.receivedAt)) heardWhenLeft.set(cs.slot, cs.receivedAt);
    },
    destroy() { finds.clear(); clearTimeout(cropTimer); offAccount(); for (const slot of Array.from(watching.keys())) unwatch(slot); listeners.clear(); },
  };
}
