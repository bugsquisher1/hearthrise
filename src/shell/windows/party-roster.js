// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/party-roster.js — THE PARTY WINDOW'S "YOUR PARTY" TAB.
//
// Tyler, live v0.2.53: "the party screen is not working on my main account".
// A party formed in town (right-click -> Invite to party) was invisible: the
// Party board is a hunt widget (src/data/hud-widgets.js `when: 'hunt'`) and
// this window held only Invites and Find a party. So while the viewed hero sits
// in a party, the window opens on this tab: every seat (name, level, role from
// the weapon, the leader's crown, away / hunting / in town), the next step
// (the leader picks a hunt in the Hunts window, where "Enter with party"
// lives; a member waits for the leader) and Leave party / Disband.
//
// Everything is the SERVER's: the seats are party-panel.js rosterOf over the
// projected `party` (party-sections.js partyMembershipOf), the very roster the
// board shows. Leave and Disband are the board's own leaveOrDisband (one path,
// one intent each), off from the press until the server answered; the tab
// changes only from the re-read envelope.
// THE LEADER (designer D-2 section 2.2, 1051-company-start.sql): a party of the account's own heroes is led by the hero the engine sends in
// front (ROLE_ORDER), worked out at every Start; "Lead" on a seat pins that hero (hr_party_lead_set) and "Let the front lead" unpins it, in
// town only, off until the server answers. In a party with a friend's hero the leader's "Lead" on any other seat hands the lead over
// (hr_party_lead_give, 1207-party-lead-give.sql; fit bar C7). The words under the seats are the ruling's: "{Name} leads. {Name} walks in front and picks the
// hunt for the party."
// THE PARTY'S GUIDE (1369-party-guide.sql): one hired for the next hunt, bought in shares by anyone in the party (./party-guide.js).
// THE PARTY'S ONE RULE (1093-party-rule.sql): the leader's "If one comes home" switch, the board's own
// (../widgets/party-leave.js), so it is set in town before the Start; read-only on every other seat. A party
// of one with invites out says who it is waiting for (audit 2026-11-29 R-27), from the server's `invited`.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_ROLES, roleForWeapon } from '../../data/hunt-roles.js';
import { HUNT_GROUNDS } from '../../data/hunt-grounds.js';
import { DANGER_GROUNDS, PAY } from '../../data/danger.js';
import { recommendation, advisedHunt, exitLevel } from '../hunt-list.js';
import { huntName } from '../../session/party-sections.js';
import { rosterOf, stateWords, seatOffline, leaveOrDisband, disbandWord, leaveWord, seatPlayer, patchKick, removeSeat, leaveOff, disbandOff, patchOff } from '../widgets/party-panel.js';
import { rejoinOf, rejoinOff, rejoinWord } from './hunts.js';
import { huntOf } from '../../session/hunt-sections.js';
import { markPlayer } from '../context-menu.js';
import { patchRoleGlyph } from '../widgets/bits.js';
import { glyphSvg } from '../launcher.js';
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { partyMembershipOf, partyPeopleOf } from '../../session/party-sections.js';
import { companyPlanOf } from '../../session/company-sections.js';
import { setPartyLead } from '../../session/company-intents.js';
import { giveLead, cancelInvite } from '../../session/party-intents.js';
import { trainingSeats } from '../training-words.js';
import { runIntent } from '../intent-words.js';
import { guideHostHtml, patchGuideHost, actGuideHost } from './party-guide-door.js';
import { ruleHtml, ruleView, patchRule, ruleAct, leaveOwnView, patchLeaveOwn, leaveOwnAct } from '../widgets/party-leave.js';

/** The tab's skeleton (built once with the window). */
export function rosterHtml() {
  return '<ul class="hw-ledger hw-seats"></ul>'
    + '<p class="hs-note hw-party-next"></p><ul class="hw-ledger hw-asked" hidden></ul>'
    + '<p class="hs-note hw-party-lead" hidden></p><button type="button" class="hh-tool hw-lead-unpin" data-hs-act="lead-unpin" hidden>' + t('party.lead_unpin') + '</button>'
    + '<p class="hs-note hw-party-class" hidden title="' + esc(t('party.depth_tip')) + '"><span>' + esc(t('party.depth_label')) + '</span><b></b></p>'
    + '<dl class="hcl-facts hw-party-coop" title="' + t('party.coop_tip') + '" hidden><dt>' + t('party.coop_label') + '</dt><dd></dd></dl>' + ruleHtml()
    + '<div class="hw-add hw-party-acts">'
    + '<button type="button" class="hw-primary is-on" data-hs-act="party-hunts" hidden>' + t('controls.pick_hunt') + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="leave">' + t('controls.leave_party') + '</button>'
    + '<button type="button" class="hh-tool" data-hs-act="disband" hidden>' + t('controls.disband') + '</button></div>'
    /* last, so Pick hunt and Leave never move: the window's answer line stands right under it */
    + guideHostHtml();
}

function seatHtml(glyphs) {
  return '<li class="hw-line hw-seat"><span class="hw-ico hw-roleglyph" aria-hidden="true"></span>'
    + '<span class="hw-line-name"><b><span class="hw-seat-name"></span>'
    + '<span class="hw-seat-lead" title="' + t('social.party_leader') + '" hidden>' + glyphSvg(glyphs, 'uiCrown') + '</span></b><small></small></span>'
    + '<span class="hw-seat-state"></span><button type="button" class="hh-tool hw-seat-leadpin" data-hs-act="lead-pin" hidden>' + t('party.lead_pin') + '</button>'
    + '<button type="button" class="hh-tool hw-seat-kick" data-hs-act="kick" hidden></button></li>';
}

/** One seat's second line: "Lv 12 · Melee (shield)" (no weapon worn: "No weapon"). */
function seatFacts(m) {
  const role = m.role && HUNT_ROLES[m.role] ? HUNT_ROLES[m.role].label : t('social.no_weapon');
  return (m.level === null ? '' : t('social.lv', { level: m.level }) + ' ') + role;
}

/** Where a seat is, in words: away (its seat kept), hunting, or in town. */
function seatWhere(m, off) {
  const w = stateWords(m) || (m.hunting ? t('social.hunting') : t('social.in_town_2'));
  /* ...and Offline where the friends list says its player is (friends playthrough 2026-12-13 F20; an away seat says it already) */
  return off && !m.away ? w + ' · ' + t('party.offline') : w;
}

const listed = (names) => (names.length < 2 ? names.join('') : t('social.and', { x: names.slice(0, -1).join(', '), names: names[names.length - 1] }));

/** What the party does next, from the server's party (the leader picks the ground; a member waits; invites out are waited for).
    Exported for tests/party-ui.mjs. */
export function nextStep(p, r) {
  if (r.anyHunting) return p.hunt ? t('social.the_party_is_hunting_in', { hunt: huntName(p.hunt) }) : t('social.party_hunting');
  const asked = Array.isArray(p.invited) && p.invited.length ? listed(p.invited) : null;
  if (r.isLeader && asked) return r.members.length > 1 ? t('party.invited_more', { names: asked }) : t('party.invited_wait', { names: asked });
  if (r.isLeader) return r.members.length > 1 ? t('social.leader_pick_a_hunt_then_enter_with')
    : t('social.party_of_one_invite_a_player_or_pick_a');
  const lead = r.members.find((m) => m.seat === r.leaderSeat);
  return t('social.waiting_for_to_pick_a_hunt', { name: lead ? lead.name : t('social.the_leader') });
}

/**
 * THE PARTY LINE (the designer, lane/a29-econ 2026-11-29; the audit's R-05). On the Danger scale (every open ground) no class table pays: a
 * kill pays each hero a share of its own Level and the party's edge is the depth it holds (xp-share.js depthSplit; 12-targets C-6). The old
 * class line read a retired measure ("-80% vs solo", and four class names the game does not have), so the line says what is true, and off
 * the scale it says nothing. `roles` is kept for the callers' shape. Exported for tests/party-ui.mjs.
 */
export function classXpLine(roles, hunt) {
  const ground = Object.values(HUNT_GROUNDS).find((g) => g.hunt === hunt);
  return ground && Object.prototype.hasOwnProperty.call(DANGER_GROUNDS, ground.id) ? t('party.depth_pay', { place: huntName(hunt) }) : '';
}

/** Has this party outgrown ground `hunt`? A seat at its exit Level (hunt-grounds.js endsAtLevel: the door refuses it), or every seat past the
    top of its band. The server's Levels; display only. Pure. */
export function partyOutgrew(hunt, members) {
  const g = Object.values(HUNT_GROUNDS).find((x) => x.hunt === hunt);
  const lv = members.map((m) => m.level).filter(Number.isInteger);
  if (!g || !lv.length) return false;
  const at = exitLevel(g, lv.length > 1);
  if (at !== null) return lv.some((l) => l >= at);
  return Array.isArray(g.band) && Number.isInteger(g.band[1]) && lv.every((l) => l > g.band[1]);
}

/** The line before a hunt starts, on the party's last ground, else the ground the Hunts window recommends this party (`cs`: the viewed hero, advisedHunt, the
    server's pay; 12-targets 23.2: one name on every screen), else the road by Level; '' for no line. */
export function classLineOf(p, r, cs = null) {
  if (r.anyHunting || r.members.length < 2) return '';
  /* a last ground the party has outgrown is not where it goes next (QA pass 15 B: the line named the Mill Cellar to a party past Level 5) */
  const hunt = (p.hunt && !partyOutgrew(p.hunt, r.members) ? p.hunt : null) || (cs && advisedHunt(cs)) || (recommendation(r.members.map((m) => m.level)).row || {}).hunt;
  return hunt ? classXpLine(r.members.map((m) => m.role), hunt) : '';
}

/**
 * THE CO-OP BONUS ROW (PAY.friendPay, owner 2026-12-22): { on, words } for a party of two or more, `on` when its seats belong to two or more
 * accounts (`people`: the server's party_people), else what it needs; null for no row (a lone seat, or a server that names no players). The
 * engine pays it by the heroes alive at each kill (xp-share.js accountsOf). Display only. Pure; exported for tests/party-ui.mjs.
 */
export function coopRowOf(people, members) {
  if (members.length < 2 || !people.size) return null;
  const on = new Set([...people.values()].map((x) => x.id)).size > 1;
  return { on, words: on ? t('party.coop_on', { pct: Math.round(PAY.friendPay * 100) }) : t('party.coop_needs') };
}

/* THE ACCOUNT'S OWN SEATS of this party: seat -> the own hero's slot (each own hero's party section names its own seat). A party with a seat
   not in it seats another account's hero: the company never re-leads it (the server refuses not_own_party). */
function ownSeatsOf(ctx, p) {
  const out = new Map();
  const all = ctx.account && typeof ctx.account.characters === 'function' ? ctx.account.characters() : [ctx.character];
  for (const o of all) { const m = partyMembershipOf(o); if (m && m.id === p.id && Number.isInteger(m.me)) out.set(m.me, o.slot); }
  return out;
}

/**
 * THE "LEAD" ON A SEAT (fit bar C7; game designer: "Lead" on every row of the party list, for the leader), or null for none. In town only.
 * A party of the account's own heroes pins one (hr_party_lead_set, the slot); any other party's leader hands the lead to that seat, a
 * friend's included (hr_party_lead_give, 1207). Pure.
 */
export function leadPressOf(r, m, company, own) {
  if (r.anyHunting || m.seat === r.leaderSeat) return null;
  if (company) return own.has(m.seat) ? { act: 'lead-pin', slot: own.get(m.seat) } : null;
  return r.isLeader && m.seat !== r.selfSeat ? { act: 'lead-give', seat: m.seat } : null;
}

/* The invitations this account may take back, each with its Cancel Invitation (1706-party-invite-cancel.sql). */
function patchAsked(root, ctx, sc, asked) {
  const ul = root.querySelector('.hw-asked');
  prop(ul, 'hidden', !asked.length);
  rows(ul, asked, {
    key: (i) => i.id,
    build: (i) => element(ctx.doc, '<li class="hw-line"><span class="hw-line-name"><b></b><small>' + t('party.asked') + '</small></span>'
      + '<button type="button" class="hh-tool" data-hs-act="ask-cancel">' + t('party.ask_cancel') + '</button></li>'),
    patch: (li, i) => { text(li.querySelector('b'), i.name); attr(li.querySelector('button'), 'data-invite', i.id); prop(li.querySelector('button'), 'disabled', sc.pending); },
  });
}

/** Patch the tab from the server's party; `p` partyMembershipOf (null: the tab is hidden by the window). */
export function patchRoster(root, ctx, sc, p) {
  if (!p) return;
  const r = rosterOf(ctx.character);
  const own = ownSeatsOf(ctx, p);
  const company = own.size === r.members.length && r.members.length > 1;
  const pinned = !!(companyPlanOf(ctx.character) || {}).leadPinned;
  const people = partyPeopleOf(ctx.character), yard = trainingSeats(ctx.account, ctx.character, r.selfSeat);
  for (const m of r.members) m.training = yard.has(m.seat);
  rows(root.querySelector('.hw-seats'), r.members, {
    key: (m) => String(m.seat),
    build: () => element(ctx.doc, seatHtml(ctx.glyphs)),
    patch: (li, m) => {
      /* a right-click (or a long press) on a seat opens the one player menu on that hero (P-10, audit 2026-11-29) */
      markPlayer(li, seatPlayer(people, m, r.selfSeat));
      patchRoleGlyph(li.querySelector('.hw-roleglyph'), m.role, ctx.glyphs);
      /* the hero on screen is marked, never "(you)" after its name (iron play-test P1-4) */
      text(li.querySelector('.hw-seat-name'), m.name);
      cls(li, 'is-self', m.seat === r.selfSeat);
      attr(li, 'aria-current', m.seat === r.selfSeat ? 'true' : null);
      prop(li.querySelector('.hw-seat-lead'), 'hidden', m.seat !== r.leaderSeat);
      text(li.querySelector('small'), seatFacts(m));
      text(li.querySelector('.hw-seat-state'), seatWhere(m, seatOffline(people, ctx.account && ctx.account.social, m.seat)));
      cls(li, 'is-away', m.away);
      const pin = li.querySelector('.hw-seat-leadpin'), press = leadPressOf(r, m, company, own);
      prop(pin, 'hidden', !press);
      attr(pin, 'data-hs-act', press ? press.act : 'lead-pin');
      attr(pin, 'data-slot', press && press.act === 'lead-pin' ? String(press.slot) : null);
      attr(pin, 'data-seat', press && press.act === 'lead-give' ? String(press.seat) : null);
      prop(pin, 'disabled', sc.pending);
      const kick = li.querySelector('[data-hs-act="kick"]');
      prop(kick, 'hidden', !r.isLeader || m.seat === r.selfSeat);
      patchKick(kick, m, sc);
    },
  });
  text(root.querySelector('.hw-party-next'), nextStep(p, r));
  patchAsked(root, ctx, sc, p.asked.filter((i) => i.can));
  const lead = r.members.find((m) => m.seat === r.leaderSeat);
  text(root.querySelector('.hw-party-lead'), company && lead ? t('party.lead_words', { name: lead.name }) : '');
  prop(root.querySelector('.hw-party-lead'), 'hidden', !(company && lead));
  const unpin = root.querySelector('[data-hs-act="lead-unpin"]');
  prop(unpin, 'hidden', !company || !pinned || r.anyHunting);
  prop(unpin, 'disabled', sc.pending);
  const classLine = classLineOf(p, r, ctx.character);
  text(root.querySelector('.hw-party-class b'), classLine);
  prop(root.querySelector('.hw-party-class'), 'hidden', !classLine);
  const coop = coopRowOf(people, r.members), coopRow = root.querySelector('.hw-party-coop');
  prop(coopRow, 'hidden', !coop);
  text(coopRow.querySelector('dd'), coop ? coop.words : '');
  /* a seat its party hunts on without: Rejoin (Join for one that never went), in the Hunts window, which opens on that ground (QA pass 12: the window said only "Left the hunt") */
  const hunts = root.querySelector('[data-hs-act="party-hunts"]'), h = huntOf(ctx.character), back = rejoinOf(p, h && !h.ended ? h : null);
  prop(hunts, 'hidden', !back && !(r.isLeader && !r.anyHunting));
  text(hunts, t(back ? rejoinWord(p) : 'controls.pick_hunt'));
  prop(root.querySelector('[data-hs-act="disband"]'), 'hidden', !r.isLeader);
  text(root.querySelector('[data-hs-act="disband"]'), disbandWord(sc));
  patchOff(root.querySelector('[data-hs-act="leave"]'), leaveOff(r), sc.pending);
  text(root.querySelector('[data-hs-act="leave"]'), leaveWord(sc));
  patchOff(root.querySelector('[data-hs-act="disband"]'), disbandOff(r), sc.pending);
  patchOff(hunts, rejoinOff(back), sc.pending);
  patchRule(root, ruleView(r), sc.pending);
  patchRule(root, ruleView(r, 'fall'), sc.pending);
  patchGuideHost(root, ctx, sc, r.members.length);
  patchLeaveOwn(root, leaveOwnView(ctx.account, ctx.character), sc);
}

/** The tab's controls. True when the action was the tab's. */
export function actRoster(ctx, action, repaint, sc, el) {
  /* Rejoin opens on the party's ground whatever line the Hunts window last showed (QA pass 13); Pick hunt, as it was left */
  if (action === 'party-hunts') { const h = huntOf(ctx.character); ctx.wm.goTo('hunts', { tab: rejoinOf(partyMembershipOf(ctx.character), h && !h.ended ? h : null) }); return true; }
  if (ruleAct(ctx, ctx.character, sc, repaint, action, rosterOf(ctx.character))) return true;
  if (leaveOwnAct(ctx, ctx.character, sc, repaint, action)) return true;
  if (actGuideHost(ctx, action, repaint, sc, el)) return true;
  if (action === 'lead-pin' || action === 'lead-unpin') {
    const slot = action === 'lead-pin' && el ? Number(el.getAttribute('data-slot')) : null;
    if (action === 'lead-pin' && !Number.isInteger(slot)) return true;
    runIntent(sc, repaint, () => setPartyLead(ctx.account, ctx.character, slot), t('heroes.sending'),
      () => (slot === null ? t('party.lead_unpinned') : t('party.lead_pinned')), ctx.character);
    return true;
  }
  if (action === 'lead-give') {
    const seat = el ? Number(el.getAttribute('data-seat')) : NaN;
    if (!Number.isInteger(seat)) return true;
    runIntent(sc, repaint, () => giveLead(ctx.account, ctx.character, seat), t('heroes.sending'), () => t('party.lead_given'), ctx.character);
    return true;
  }
  if (action === 'ask-cancel' && el) {
    runIntent(sc, repaint, () => cancelInvite(ctx.account, ctx.character, el.getAttribute('data-invite')), t('heroes.sending'), () => t('party.ask_canceled'), ctx.character);
    return true;
  }
  if (action === 'kick' && el) { removeSeat(ctx, ctx.character, sc, repaint, el); return true; }
  return leaveOrDisband(ctx, ctx.character, sc, repaint, action);
}
