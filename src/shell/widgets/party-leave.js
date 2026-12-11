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
// The switch shows the SERVER's value (party-sections.js partyMembershipOf
// `leaveTogether`), never the press: ONE intent per press (party-intents.js
// setLeaveTogether), off while it is in flight; the re-read envelopes replace it;
// a refusal reads in words (refusal-words.js) and changes nothing.
//
// A seat in town while its party hunts on reads how its own hunt ended (the
// party view's members[].ended, the server's end reason): seatEndWords, for its
// row here and the line the rest read once (../alerts.js).
// ════════════════════════════════════════════════════════════════════════
import { setLeaveTogether } from '../../session/party-intents.js';
import { runIntent } from '../intent-words.js';
import { text, attr, prop } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { runFallWords } from '../../hunt-view/summary-model.js';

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
  return SUPPLIES.has(why) ? t('party.seat_supplies') : t('party.seat_home');
}

/**
 * The switch's part of a roster (party-panel.js rosterOf): { show, isLeader, together, leader }. `show` only in a real party whose
 * section says the rule. Pure; exported for tests/party-ui.mjs.
 */
export function ruleView(r) {
  const lead = r.members.find((m) => m.seat === r.leaderSeat);
  return { show: r.inParty === true && typeof r.together === 'boolean', isLeader: r.isLeader === true, together: r.together === true,
    leader: lead ? lead.name : null };
}

/** The switch's skeleton (built once, inside the board or the Party window's tab). */
export function ruleHtml() {
  return '<div class="hp-rule" hidden><p class="hs-note hp-rule-label"></p>'
    + '<span class="hh-segs hp-rule-picks" role="group">'
    + '<button type="button" class="hh-seg" data-hs-act="rule-hunt-on" aria-pressed="false">' + t('away.line_hunt_on') + '</button>'
    + '<button type="button" class="hh-seg" data-hs-act="rule-all-home" aria-pressed="false">' + t('away.line_all_home') + '</button></span></div>';
}

/** Patch the switch from `v` (ruleView) inside `el` (the board or the tab: each part's selector is its own there); `pending`: a party
    intent is in flight. */
export function patchRule(el, v, pending) {
  const box = el.querySelector('.hp-rule');
  prop(box, 'hidden', !v.show);
  const label = v.isLeader || !v.leader ? t('away.line_falls') : t('party.rule_read', { name: v.leader });
  text(el.querySelector('.hp-rule-label'), label);
  attr(box, 'title', t('party.rule_tip'));
  attr(el.querySelector('.hp-rule-picks'), 'aria-label', t('away.line_falls'));
  const off = !v.show || !v.isLeader || pending;
  for (const [act, on] of [['rule-hunt-on', v.show && !v.together], ['rule-all-home', v.show && v.together]]) {
    const b = el.querySelector('[data-hs-act="' + act + '"]');
    attr(b, 'aria-pressed', String(on));
    prop(b, 'disabled', off);
  }
}

/**
 * A press on the switch (the leader's): ONE intent asks for the other pick; its first repaint (runIntent) keeps the server's,
 * off while in flight, and the re-read envelopes replace it. A press on what the server holds sends nothing.
 * Answers true when `action` was the switch's.
 */
export function ruleAct(ctx, cs, sc, repaint, action, v) {
  if (action !== 'rule-hunt-on' && action !== 'rule-all-home') return false;
  const want = action === 'rule-all-home';
  if (!v.show || !v.isLeader || want === v.together || sc.pending) return true;
  runIntent(sc, repaint, () => setLeaveTogether(ctx.account, cs, want), t('heroes.sending'), () => '', cs);
  return true;
}
