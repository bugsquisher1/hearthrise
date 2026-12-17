// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/party-hold.js — WHO HOLDS THE PACK, ON THE PARTY BOARD.
//
// With two or more tanks one holds the pack: by turns, a lap each (bug #59,
// Andy 10-22), or the tank the leader picks holds every lap (Tyler 2026-10-22,
// "One tank holds"). This module is the Party panel's part of it
// (src/shell/widgets/party-panel.js composes it):
//   · the LEADER's two-way switch "Take turns | One tank holds" and, under "One
//     tank holds", the party's tanks to pick from (the pull leader's by default);
//     every other seat sees the same switch read-only. ONE intent per press
//     (party-intents.js setHoldSeat), off while it is in flight; a refusal reads
//     in words (refusal-words.js). The switch shows the SERVER's `hold_seat`
//     (party-sections.js holdSeat), never the press.
//   · each tank row's line ("Holding this lap", "Holds every lap", "Guards your
//     healer" ...) from the live engine's world (live-engine.js tankTurns: the
//     engine's own holderTank), never a guess here; none in town.
//   · the note under the roster that says how the tanks share it, and a warning
//     when the pick is far weaker than the strongest tank (the engine's own
//     floor, targeting.js underHoldFloor, over the server's max HP).
// ════════════════════════════════════════════════════════════════════════
import { HUNT_ROLES, CHALLENGE } from '../../data/hunt-roles.js';
import { underHoldFloor } from '../../core/hunt/targeting.js';
import { setHoldSeat } from '../../session/party-intents.js';
import { runIntent } from '../intent-words.js';
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { t } from '../../render/player-text.js';

const isTank = (m) => !!(m.role && HUNT_ROLES[m.role] && HUNT_ROLES[m.role].tank);
const FLOOR = Math.round(CHALLENGE.holderMinHpPm / 10) + '%';

/** A tank row's line for its turn (live-engine.js tankTurnsOf); `healer`: the party has one to guard. */
export function turnWords(turn, healer) {
  if (turn === 'every') return t('widgets.holds_every_lap');
  if (turn === 'now') return t('widgets.holding_this_lap');
  if (turn === 'later-every') return t('widgets.holds_every_lap_from_next_lap');
  if (turn === 'guard') return healer ? t('widgets.guards_the_healer') : t('widgets.guards_the_party');
  if (turn === 'weak') return t('widgets.too_weak_to_hold');
  return turn === 1 ? t('widgets.holds_next_lap') : t('widgets.holds_in_laps', { turn });
}

/* The note while the tanks take turns: the engine's count of tanks in the turns and out of them (in town, all in). */
function turnsNote(rotation, weak) {
  if (rotation > 1 && weak) return t('widgets.tanks_take_turns_one_lap_each_under', { floor: FLOOR });
  if (rotation > 1) return t('widgets.tanks_take_turns_one_lap_each');
  return rotation === 1 && weak ? t('widgets.strongest_tank_holds_every_lap_under', { floor: FLOOR }) : '';
}

/* The note while one tank holds. */
function holdNote(name, others) {
  return t('widgets.holds_every_lap_2', { name, others: others.length === 1 ? t('widgets.takes_over_if_leaves', { others: others[0], name }) : t('widgets.the_others_take_turns_if_leaves', { name }) });
}

/**
 * The hold part of a roster (party-panel.js rosterOf / liveRoster members, each tank row's engine `turn` on it
 * already): { show, isLeader, one, tanks: [{ seat, name, on }], fallback, note, warn }. `show` only in a party
 * with two or more tanks. Pure; exported for tests/party-ui.mjs.
 */
export function holdView(r, turns) {
  const tanks = r.members.filter(isTank);
  const show = r.inParty && tanks.length > 1;
  const pick = r.holdSeat === null ? null : tanks.find((m) => m.seat === r.holdSeat) || null;
  /* the default pick: the pull leader's tank (the hunt's, partyOf `leader`), else the first tank by seat, the one
     the engine makes pull (roles.js pickLeader: the first tank to enter) */
  const fallback = (tanks.find((m) => m.seat === r.pullSeat) || tanks[0] || {}).seat ?? null;
  let note = '', warn = '';
  if (show && pick) {
    note = holdNote(pick.name, tanks.filter((m) => m !== pick).map((m) => m.name));
    const known = tanks.filter((m) => Number.isFinite(m.hpMax) && m.hpMax > 0).map((m) => ({ m, maxHp: m.hpMax }));
    const own = known.find((x) => x.m === pick);
    if (own && underHoldFloor(own, known)) warn = t('widgets.has_much_less_hp_than', { name: pick.name, name2: known.reduce((a, b) => (b.maxHp > a.maxHp ? b : a)).m.name });
  } else if (show) {
    const vals = turns ? [...turns.values()] : [];
    note = vals.length > 1 ? turnsNote(vals.filter((v) => v !== 'weak' && v !== 'guard').length, vals.filter((v) => v === 'weak').length) : turnsNote(tanks.length, 0);
  }
  return { show, isLeader: r.isLeader === true, one: r.holdSeat !== null, tanks: tanks.map((m) => ({ seat: m.seat, name: m.name, on: m.seat === r.holdSeat })),
    fallback, note, warn };
}

/** The switch's skeleton, then the note and the warning under it (built once, inside the panel). Each mode reads
    in full on a desktop and short on a phone, where the board is 200 px (hunt.css, the phone query). */
export function holdHtml() {
  return '<div class="hp-hold" hidden><p class="hp-hold-label">' + t('widgets.who_holds_the_pack') + '</p>'
    + '<span class="hh-segs hp-hold-modes" role="group" aria-label="' + t('widgets.who_holds_the_pack') + '">'
    + '<button type="button" class="hh-seg" data-hs-act="hold-turns" aria-pressed="false" aria-label="' + t('widgets.take_turns') + '">'
    + '<span class="hp-hold-wide">' + t('widgets.take_turns') + '</span><span class="hp-hold-narrow">' + t('widgets.turns') + '</span></button>'
    + '<button type="button" class="hh-seg" data-hs-act="hold-one" aria-pressed="false" aria-label="' + t('widgets.one_tank_holds') + '">'
    + '<span class="hp-hold-wide">' + t('widgets.one_tank_holds') + '</span><span class="hp-hold-narrow">' + t('widgets.one_tank') + '</span></button></span>'
    + '<span class="hh-segs hp-hold-tanks" role="group" aria-label="' + t('widgets.the_tank_that_holds') + '"></span></div>'
    + '<p class="hp-tanks"></p><p class="hp-hold-warn"></p>';
}

/** Patch the switch, the note and the warning from `v` (holdView); `pending`: a party intent is in flight. */
export function patchHold(el, v, pending, doc) {
  const box = el.querySelector('.hp-hold');
  prop(box, 'hidden', !v.show);
  cls(box, 'is-read', !v.isLeader);
  text(el.querySelector('.hp-hold-label'), v.isLeader ? t('widgets.who_holds_the_pack') : t('widgets.who_holds_the_pack_leader_picks'));
  const off = !v.isLeader || pending;
  for (const [act, on] of [['hold-turns', !v.one], ['hold-one', v.one]]) {
    const b = el.querySelector('[data-hs-act="' + act + '"]');
    attr(b, 'aria-pressed', String(on));
    prop(b, 'disabled', off);
  }
  const list = el.querySelector('.hp-hold-tanks');
  prop(list, 'hidden', !v.one);
  rows(list, v.one ? v.tanks : [], {
    key: (tt) => tt.seat,
    build: () => element(doc, '<button type="button" class="hh-seg" data-hs-act="hold-seat"></button>'),
    patch: (b, tt) => { text(b, tt.name); attr(b, 'data-seat', String(tt.seat)); attr(b, 'aria-pressed', String(tt.on)); prop(b, 'disabled', off); },
  });
  text(el.querySelector('.hp-hold-warn'), v.warn);
  text(el.querySelector('.hp-tanks'), v.show ? v.note : '');
}

/**
 * A press on the switch (the leader's): Take turns names no seat; One tank holds names the pull leader's
 * tank; a tank in the list names its seat. A press on what the server already holds sends nothing.
 * Answers true when `action` was the switch's.
 */
export function holdAct(ctx, cs, sc, repaint, action, btn, v) {
  if (!['hold-turns', 'hold-one', 'hold-seat'].includes(action)) return false;
  if (!v.show || !v.isLeader) return true;
  const seat = action === 'hold-turns' ? null : action === 'hold-one' ? v.fallback : Number(btn.getAttribute('data-seat'));
  const now = v.one ? (v.tanks.find((tt) => tt.on) || {}).seat ?? -1 : null;
  if ((action === 'hold-one' && v.one) || seat === now || (seat !== null && !Number.isInteger(seat))) return true;
  runIntent(sc, repaint, () => setHoldSeat(ctx.account, cs, seat), t('widgets.saving'), () => '', cs);
  return true;
}
