// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/room-risk.js — THE RISK PICK ON A BOSS PANEL (spec BR-1 parts 4, 6 and 7, 12-targets 15.2), for both panels that have one
// (./boss-call-pane.js, ./boss-hall-pane.js): Careful, Steady, Bold, the pick remembered per room by the server (session/room-risk.js), and what
// it means over it (../room-death.js: "Falls back under 25% health (tank 17.5%) · No deaths", or what a death takes on Bold).
//
//   riskHtml(press, label)          the panel's death lines, then the pick (named `label`: the room's, never the ground's bare Risk) and its
//                                   press in one row (built once)
//   patchRisk(box, ctx, o)          { room: the room's hunt, sc, party, now, off }: draws the pick and the lines, answers { risk, lines, safe }; a
//                                   member of a party picks nothing (its leader's Risk plays) and reads whose it is
//   riskState(ctx, o)               the same pick's facts, for the new interface's own plates (./boss-iron.js)
//   riskPress(action, el, hall)     is it this panel's pick that was pressed?
//   whileOut(v, sc)                 the page's facts, pending while the panel's own press is out
//   actRisk(ctx, sc, repaint, el, room)   a press of the pick: ONE hr_hunt_room_risk_set, the panel's warning taken down (it asked about another Risk)
//   warnFirst(ctx, sc, repaint, room, party)  a leader's press of the panel on a Risk that can kill: the other accounts' seats hear it first
//                                   (hr_hunt_party_warn), and the warning opens only once they were told, who are told no longer once it is over and its press (`sc.out`, a Start that waits for them) answered (armed-ask.js toldDrawn); a hero with no such seat opens it at once
// `sc` the panel's scratch. The buttons are off while a press is out and until the server's section has come, each saying why under the pick.
// ════════════════════════════════════════════════════════════════════════
import { text, prop, attr, cls, rows, element } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { runIntent } from '../intent-words.js';
import { STANCE_IDS } from '../../session/danger-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { warnPartyGround, dropPartyPick } from '../../session/party-intents.js';
import { toldDrawn } from '../armed-ask.js';
import { roomRiskOf, roomRiskKills, setRoomRisk } from '../../session/room-risk.js';
import { roomDeathLines } from '../room-death.js';

const stanceName = (id) => t('hunts.stance_' + id);

/** The lines, then one row: the pick with its name beside it and the panel's `press`, so the hall's head, its food line and its press stand in view
    together on a 423 px phone (PH-32). `label`: the ROOM's name for its pick ("Hall risk"), so it never reads as the ground's own Risk under Enter
    (fast-forward round 3, pass H: two rows both called Risk, and Bold pressed on the hall's left the ground on Steady). */
export function riskHtml(press, label) {
  const named = label || t('hunts.head_stance');
  return '<ul class="hw-before hw-room-die"></ul><div class="hw-room-row"><div class="hw-room-risk"><span class="hw-tiers is-on" role="group" aria-label="' + named + '"><b class="hw-risk-l">' + named + '</b><span class="hh-segs">'
    + STANCE_IDS.map((id) => '<button type="button" class="hh-seg" data-hs-act="room-risk" data-risk="' + id + '">' + stanceName(id) + '</button>').join('')
    + '</span></span><p class="hw-stance-note" role="status"></p></div>' + press + '</div>';
}

/* The hero whose Risk the room plays: this one, or in a party its leader when that hero is this account's; null: another account's. */
function pickerOf(ctx, party) {
  const cs = ctx.character;
  if (!party || party.isLeader) return cs;
  const peers = typeof ctx.peers === 'function' ? ctx.peers() || [] : [];
  return peers.find((p) => { const m = p ? partyMembershipOf(p) : null; return !!m && m.id === party.id && m.isLeader; }) || null;
}

/** The Risk room `room` would open on for this hero or its party, or null (the server's section has not come, or another account's leader picks it). */
export const riskOfRoom = (ctx, party, room) => { const who = pickerOf(ctx, party); return who ? roomRiskOf(who, room) : null; };

/** THE PICK AS IT STANDS, for this row and the new interface's plates (./boss-iron.js): { risk, member, off, said }: which is on, whether the presses are off, and why. */
export function riskState(ctx, o) {
  const member = !!o.party && !o.party.isLeader, risk = riskOfRoom(ctx, o.party, o.room);
  return { risk, member, off: risk === null || member || !!o.sc.pending || !!o.off, said: o.sc.msg || (member ? t('hunts.room_risk_leader') : risk === null ? t('hunts.room_risk_reading') : '') };
}

export function patchRisk(box, ctx, o) {
  const { party } = o, { risk, member, off, said } = riskState(ctx, o);
  const pick = box.querySelector('.hw-room-risk');
  prop(pick, 'hidden', !!o.now);
  for (const b of pick.querySelectorAll('[data-risk]')) {
    attr(b, 'aria-pressed', String(risk === b.getAttribute('data-risk')));
    prop(b, 'disabled', off);
  }
  text(pick.querySelector('.hw-stance-note'), said);
  prop(pick.querySelector('.hw-stance-note'), 'hidden', !said);
  /* (nothing is said before the server's section has come: the line under the pick says it is being read) */
  const lines = o.now || (risk === null && !member) ? [] : roomDeathLines(ctx, party, risk), safe = !!risk && !roomRiskKills(risk);
  rows(box.querySelector('.hw-room-die'), lines, { key: (x) => x, build: () => element(box.ownerDocument, '<li class="hw-before-line"></li>'),
    patch: (li, x) => { text(li, x); cls(li, 'is-short', !safe && risk !== null); } });
  return { risk, lines, safe };
}

/** The page's facts with the panel's own press out counted in: while a Risk is being saved, or the party told, the panel is off as for any intent. */
export const whileOut = (v, sc) => (sc.pending ? Object.assign({}, v, { pending: true }) : v);

/** Is this press the pick of the hall's panel (`hall`) or of Call out's? Both panels name one control, each in its own section. */
export const riskPress = (action, el, hall) => action === 'room-risk' && !!el && typeof el.closest === 'function' && !!el.closest('.hw-hd-hall, .bf-foot[data-kind="hall"]') === hall;

export function actRisk(ctx, sc, repaint, el, room) {
  const cs = ctx.character, risk = el ? el.getAttribute('data-risk') : null;
  if (sc.pending || !room || !STANCE_IDS.includes(risk) || roomRiskOf(cs, room) === risk) return;
  sc.warned = false;
  runIntent(sc, repaint, () => setRoomRisk(ctx.account, cs, room, risk), t('heroes.sending'), () => '', cs);
}

/* Another account's hero sits in the party: no open hero of this account holds that seat and none of its roster bears that name (a hero not open
   here is told nothing either way: the server skips the leader's own account). */
function strangersIn(ctx, party) {
  const mine = new Set((typeof ctx.peers === 'function' ? ctx.peers() || [] : []).concat(ctx.character)
    .map((p) => { const m = p ? partyMembershipOf(p) : null; return m && m.id === party.id ? m.me : null; }));
  const named = new Set((typeof ctx.account.lastRoster === 'function' ? ctx.account.lastRoster() || [] : []).map((r) => r.name));
  return party.seats.some((s) => !mine.has(s.seat) && !named.has(s.name));
}

export function warnFirst(ctx, sc, repaint, room, party) {
  const open = () => { sc.warned = true; repaint(); };
  if (sc.pending) return;
  if (!party || !party.isLeader || !roomRiskKills(roomRiskOf(ctx.character, room)) || !strangersIn(ctx, party)) { open(); return; }
  runIntent(sc, repaint, () => warnPartyGround(ctx.account, ctx.character, room), t('hunts.telling'), () => t('hunts.room_warned'), ctx.character)
    .then((r) => { if (r && r.ok) { toldDrawn(sc, ctx.character, () => !!sc.warned || !!sc.out, () => dropPartyPick(ctx.account, ctx.character)); open(); } else repaint(); });
}
