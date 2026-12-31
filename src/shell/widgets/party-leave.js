// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/party-leave.js — THE PARTY'S ONE RULE, "IF ONE RUNS OUT",
// ON THE PARTY BOARD AND IN THE PARTY WINDOW, AND EACH SEAT'S OWN END.
//
// One rule a party (supabase/migrations/1093-party-rule.sql; CONFLICTS.md
// 2026-11-29): its leader's line, read the same for every seat. When one hero's
// hunt runs out (stamina, supplies; never a Leave, a death or a full bag), "The rest hunt on" keeps the
// others hunting and "All come home" ends theirs too, paid to that moment. The
// leader's two-way switch; every other seat sees the same switch read-only, with
// who picks it. The company card's line (../carry-on.js) writes the same line for
// every hero of the account, under the same words.
//
// A SECOND LINE of the same shape (1913-party-fall-together.sql; owner 2026-12-23, one of four hunted on alone all night): what a death or a full bag
// does, which the first never answers. Unsaid, the others keep hunting. LINES holds the two; each has its own presses, words and intent.
//
// The switch shows the SERVER's value (party-sections.js partyMembershipOf
// `leaveTogether`), never the press: ONE intent per press (party-intents.js
// setLeaveTogether), off while it is in flight; the re-read envelopes replace it;
// a refusal reads in words (refusal-words.js) and changes nothing.
//
// A seat in town while its party hunts on reads how its own hunt ended (the
// party view's members[].ended, the server's end reason): seatEndWords, for its
// row here and the line the rest read once (../alerts.js).
//
// ONE PRESS BRINGS THE ACCOUNT'S OWN HEROES HOME (PRIORITY_BOARD 2026-12-11 item 4, Part A; newcomer audit v0.3.10: "the leader's Leave
// brought only the leader home, the other three kept hunting"). The server's Leave still ends only its own hero (the 12-08 ruling,
// src/data/hunt-sessions.js LEAVES_ALONE), and so does the top bar's beside another account's seat (hunt-topbar.js); under the switch, "Leave, both / all three / all four", on any seat while two or more of this
// account's own heroes hunt this party's hunt. The first press arms it ("Press again to confirm"), a second inside LEAVE_OWN_ARMED_MS sends
// each own hero's own Leave (../../session/party-home.js bringPartyHome). Another account's seat is never touched: its player leaves it.
// ════════════════════════════════════════════════════════════════════════
import { setLeaveTogether, setFallTogether } from '../../session/party-intents.js';
import { ownPartyOut, partyOutOf, bringPartyHome } from '../../session/party-home.js';
import { runIntent } from '../intent-words.js';
import { text, attr, prop, cls } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { runFallWords } from '../../hunt-view/summary-model.js';
import { EVENT_OVER } from '../../session/world-boss-sections.js';

/* The party's two lines: the roster's field (party-panel.js rosterOf), the parts' class, the two presses, the words and the intent. */
const LINES = Object.freeze({
  leave: Object.freeze({ of: 'together', css: 'rule', on: 'rule-hunt-on', home: 'rule-all-home', label: 'away.line_falls', read: 'party.rule_read', tip: 'party.rule_tip', set: setLeaveTogether }),
  fall: Object.freeze({ of: 'fall', css: 'fall', on: 'fall-hunt-on', home: 'fall-all-home', label: 'away.line_down', read: 'party.down_read', tip: 'party.down_tip', set: setFallTogether }),
});
const LINE_IDS = Object.freeze(Object.keys(LINES));

const SUPPLIES = new Set(['heals_out', 'ammo_out', 'runes_out']);
/** A seat's own end in words, by the server's end reason ("Left the hunt", "Died", "Out of stamina" ...), on its party's ground `hunt`: a
    climb or a descent kills nobody ("Spat out", "Carried up": summary-model.js runFallWords, the one rule). `by`: the hero its leader removed
    it as, the server's (1124-removed-by.sql), "Removed by Bram". */
export function seatEndWords(why, hunt, by = null) {
  if (why === 'left') return by ? t('party.seat_removed', { name: by }) : t('party.seat_left');
  if (why === 'died') return (runFallWords(hunt) || { seat: t('party.seat_died') }).seat;
  if (why === 'stamina') return t('party.seat_stamina');
  if (why === 'gold_out') return t('party.seat_gold');
  /* a full bag sends only that hero home (src/data/hunt-sessions.js ENDS_ALONE): the rest read why, under either rule */
  if (why === 'bag_full') return t('party.seat_bag');
  if (why === EVENT_OVER) return t('summary.end_event');
  return SUPPLIES.has(why) ? t('party.seat_supplies') : t('party.seat_home');
}

/**
 * A switch's part of a roster (party-panel.js rosterOf): { id, show, isLeader, together, leader }, `id` 'leave' or 'fall' (LINES). `show` only
 * in a real party whose section says the rule. Pure; exported for tests/party-ui.mjs.
 */
export function ruleView(r, id = 'leave') {
  const lead = r.members.find((m) => m.seat === r.leaderSeat), said = r[LINES[id].of];
  return { id, show: r.inParty === true && typeof said === 'boolean', isLeader: r.isLeader === true, together: said === true,
    leader: lead ? lead.name : null };
}

const partClass = (css, part) => 'hp-rule' + part + (css === 'rule' ? '' : ' hp-' + css + part);
const lineHtml = ({ css, on, home }) => '<div class="' + partClass(css, '') + '" hidden><p class="hs-note ' + partClass(css, '-label') + '"></p>'
  + '<span class="hh-segs ' + partClass(css, '-picks') + '" role="group"><small class="' + partClass(css, '-by') + '" hidden></small>'
  + '<button type="button" class="hh-seg" data-hs-act="' + on + '" aria-pressed="false">' + t('away.line_hunt_on') + '</button>'
  + '<button type="button" class="hh-seg" data-hs-act="' + home + '" aria-pressed="false">' + t('away.line_all_home') + '</button></span></div>';
/** The switches' skeleton (built once, inside the board or the Party window's tab). */
export function ruleHtml() {
  return LINE_IDS.map((id) => lineHtml(LINES[id])).join('') + '<button type="button" class="hh-tool hp-leave-own" data-hs-act="leave-own" hidden></button>';
}

/* The press's word by how many of the account's own heroes are out in this party; none under two. */
const OWN_WORDS = Object.freeze({ 2: 'party.leave_own_both', 3: 'party.leave_own_three', 4: 'party.leave_own_four' });
/** "Leave, all four" for `n` own heroes going, or null under two: this press's word, and the hunt bar's in a party all the account's own. */
export function leaveOwnWordOf(account, cs) {
  const n = ownPartyOut(account, cs).length, out = OWN_WORDS[n] ? partyOutOf(account, cs) : null;
  return !out ? null : t(out.others.length ? 'party.leave_own_mine' : OWN_WORDS[n]);   // "(Both)" beside a friend's hero read as both players (played 2026-12-29)
}
/** How long the first press stands armed (the board's 3 s: a stray press ends nothing). */
export const LEAVE_OWN_ARMED_MS = 3000;
/** The press's part: { show, n }, n this account's own heroes hunting in the party of `cs` (party-home.js partyOutOf). Pure over the sections. */
export function leaveOwnView(account, cs) {
  const out = cs ? partyOutOf(account, cs) : null;
  const n = out ? out.own.length : 0;
  return { show: !!OWN_WORDS[n], n, friends: !!out && out.others.length > 0 };
}
/** Patch the press from `v` (leaveOwnView) inside `el`; `sc` is the window's scratch (its arm and its intent in flight). */
export function patchLeaveOwn(el, v, sc) {
  const b = el.querySelector('[data-hs-act="leave-own"]');
  if (!b) return;
  if (!v.show) sc.leaveOwnArmed = false;
  prop(b, 'hidden', !v.show);
  text(b, v.show ? t(sc.leaveOwnArmed ? 'party.leave_own_arm' : v.friends ? 'party.leave_own_mine' : OWN_WORDS[v.n]) : '');
  prop(b, 'disabled', !!sc.pending);
}
/** A press on it: the first arms it, the second (inside LEAVE_OWN_ARMED_MS) sends every own hero's Leave. True when `action` was its. */
export function leaveOwnAct(ctx, cs, sc, repaint, action) {
  if (action !== 'leave-own') return false;
  if (sc.pending || !leaveOwnView(ctx.account, cs).show) return true;
  if (!sc.leaveOwnArmed) {
    sc.leaveOwnArmed = true;
    repaint();
    setTimeout(() => { if (sc.leaveOwnArmed) { sc.leaveOwnArmed = false; repaint(); } }, LEAVE_OWN_ARMED_MS);
    return true;
  }
  sc.leaveOwnArmed = false;
  runIntent(sc, repaint, () => bringPartyHome(ctx.account, cs), t('hunts.moving'), () => t('hunts.party_home_done'), cs);
  return true;
}

/** Does the hidden Leave press keep its row, so the second-last hero home does not pull the panel up? Not under the new HUD while the hunt bar's
 *  press stands in for it (`covered`), an empty gap over Leave Party (hunting review H67). Pure. */
export const keepsRow = (iron, covered, hunting, own) => !(iron && covered) && hunting && own > 1;

/** Patch one switch from `v` (ruleView) inside `el` (the board or the tab: each part's selector is its own there); `pending`: a party
    intent is in flight; `says`: the new HUD's own words for it, `by`: who set it, for a reader who can't (its one answer then stands without presses). */
export function patchRule(el, v, pending, says = null, by = '') {
  const line = LINES[v.id], q = (part) => el.querySelector('.hp-' + line.css + part), box = q('');
  prop(box, 'hidden', !v.show);
  const label = says || (v.isLeader || !v.leader ? t(line.label) : t(line.read, { name: v.leader }));
  text(q('-label'), label);
  attr(box, 'title', t(line.tip));
  cls(box, 'is-read', !!by);
  prop(q('-by'), 'hidden', !by);
  text(q('-by'), by);
  attr(q('-picks'), 'aria-label', label);
  const off = !v.show || !v.isLeader || pending;
  for (const [act, on] of [[line.on, v.show && !v.together], [line.home, v.show && v.together]]) {
    const b = el.querySelector('[data-hs-act="' + act + '"]');
    attr(b, 'aria-pressed', String(on));
    prop(b, 'disabled', off);
  }
}

/**
 * A press on either switch of the roster `r` (the leader's): ONE intent asks for the other pick; its first repaint (runIntent) keeps the server's,
 * off while in flight, and the re-read envelopes replace it. A press on what the server holds sends nothing.
 * Answers true when `action` was a switch's.
 */
export function ruleAct(ctx, cs, sc, repaint, action, r) {
  const id = LINE_IDS.find((k) => LINES[k].on === action || LINES[k].home === action);
  if (!id) return false;
  const v = ruleView(r, id), want = action === LINES[id].home;
  if (!v.show || !v.isLeader || want === v.together || sc.pending) return true;
  runIntent(sc, repaint, () => LINES[id].set(ctx.account, cs, want), t('heroes.sending'), () => '', cs);
  return true;
}
