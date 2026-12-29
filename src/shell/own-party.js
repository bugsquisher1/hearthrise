// ════════════════════════════════════════════════════════════════════════
// src/shell/own-party.js — INVITE ALL: ONE PRESS PUTS YOUR OWN HEROES IN ONE PARTY, AND A LINE SAYS WHY WHILE THEY HUNT ONE GROUND APART.
//
// Playtest 2026-12-20: a player's four heroes hunted the Glade in four hunts of one for hours and nothing said a word. A party holds a deeper Depth than its heroes alone, and depth pays each of them more (12-targets C-6 and 31, tests/party-pay.mjs).
//   splitOf(account)        { heroes, lead, hunt, id } or null: the own heroes out on the SAME ground in hunts of one, two or more of them.
//                           Never one in a party with anybody, on its way home, in training, in a boss room or on a climb; heroes on different
//                           grounds or idle in town are no split (the coach and Enter's own ask speak of those). Pure over the sections
//   companyOf(account)      WHO INVITE ALL TAKES, or null with nothing to do (the top bar shows its press while there is, character-strip.js):
//                           { heroes, lead, hunt, stay, opens }. Every own hero but one seated with another player, in a boss room or on a climb.
//                           `lead`: who leads the biggest party they already have, else the highest Level of those hunting the ground most of
//                           them hunt. `hunt`: where they go after, null when nobody hunts. `stay`: that party is out, so the rest join it
//   inviteAll(account)      THE PRESS, the same one in the top bar, on the alert and on the ground's page: the heroes not open here are opened, then
//                           party-home.js groupOwnHeroes, then the party's Start (or the walk into the hunt that runs)
//   inviteAsk(c)            what the top bar asks first: a hero who trains would stop, or one who did not pick Bold would hunt at Bold, or ''
//   splitWords(s)           the line: who hunts where, what a party gives, and the Depth Limit when the press would change somebody's
//   splitWhy(s)             the ground page's longer why: the same, then what its tank and its healer do for the others
//   splitHere, pressSplit   the ground page's two halves of it (windows/hunts.js)
//   groupedWords(c, r)      what came of it; groupedLine(c, r, why) the alert that says it
//   mountSplitWatch(account, alerts)  the alert: up while the split stands, gone with it, and once CLOSED silent for those heroes until they
//                           have hunted together again (the close is kept in their saved alerts list, alert-prefs.js)
// Display only: every step is the server's own answer to its own intent.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { huntOf } from '../session/hunt-sections.js';
import { partyMembershipOf, partyPeopleOf, roleIdOf, huntName } from '../session/party-sections.js';
import { startPartyHunt } from '../session/party-intents.js';
import { wearForStart } from '../session/carry-on-intents.js';
import { groupOwnHeroes } from '../session/party-home.js';
import { levelOf } from '../session/character-sections.js';
import { SAFE_DEPTH } from '../data/danger.js';
import { limitOn, dangerOf } from '../session/danger-sections.js';
import { nameOf } from '../session/item-sections.js';
import { andWords } from '../data/party-words.js';
import { trainingOf } from '../data/training.js';
import { roomOfHunt } from '../data/boss-halls.js';
import { runRulesOf } from '../data/tower.js';
import { PARTY } from '../data/party.js';
import { alertsResidueOf, alertShown } from './alert-prefs.js';
import { runIntent } from './intent-words.js';
import { partyWentWords, yardWords, toldWait } from './go-ask.js';
import { walkIn } from './fallen.js';

const heroName = (cs) => nameOf(cs) || t('shell.character', { slot: cs.slot + 1 });
const level = (cs) => (levelOf(cs) || { level: 0 }).level;
/* the highest Level first, the lowest slot of equals */
const byLevel = (list) => list.slice().sort((a, b) => level(b) - level(a) || a.slot - b.slot);
const ID = /^split:[0-9-]+$/;
const slotsIn = (id) => id.slice(6).split('-').map(Number);
const PRESSED = new WeakSet();   // the accounts whose press is on its way: the line stays up and a second press sends nothing

/* Out on an ordinary ground in a hunt of its own. A party of one that has asked somebody is waiting for them, not alone. */
function soloGround(cs) {
  const h = huntOf(cs), p = partyMembershipOf(cs);
  if (cs.status === 'closed' || !h || h.ended || trainingOf(h.huntId) || roomOfHunt(h.huntId) || runRulesOf(h.huntId)) return null;
  if (p && (p.seats.length > 1 || (p.invited || []).length)) return null;
  return typeof cs.leaveAt === 'function' && cs.leaveAt() !== null ? null : h.huntId;
}

export function splitOf(account) {
  const by = new Map();
  for (const cs of account && typeof account.characters === 'function' ? account.characters() : []) {
    const hunt = soloGround(cs);
    if (hunt) by.set(hunt, (by.get(hunt) || []).concat(cs));
  }
  const most = Array.from(by).sort((a, b) => b[1].length - a[1].length)[0];
  if (!most || most[1].length < 2) return null;
  /* the highest Level leads (the lowest slot of equals), whichever hero is on screen, so the line never changes its mind */
  const ranked = byLevel(most[1]).slice(0, PARTY.maxSize);
  const heroes = ranked.slice().sort((a, b) => a.slot - b.slot);
  return { heroes, lead: ranked[0], hunt: most[0], id: 'split:' + heroes.map((o) => o.slot).join('-'), all: companyOf(account) };
}

/* The ground a hero hunts, a training yard's too; null in town. */
const groundOf = (cs) => { const h = huntOf(cs); return h && !h.ended ? h.huntId : null; };
/* Not Invite all's to move: a boss room and a climb end for good when left, and a seat beside another player is that party's
   (a seat nobody here holds and the server does not say is this account's counts as another's). */
function busy(cs, open, uid) {
  const g = groundOf(cs), p = partyMembershipOf(cs), who = partyPeopleOf(cs);
  if (g && (roomOfHunt(g) || runRulesOf(g))) return true;
  const ours = (s) => (who.get(s.seat) || {}).id === uid || open.some((o) => { const q = partyMembershipOf(o); return !!q && q.id === p.id && q.me === s.seat; });
  return !!p && !p.seats.every(ours);
}

export function companyOf(account) {
  const uid = account && account.userId;
  const open = (account && typeof account.characters === 'function' ? account.characters() : []).filter((cs) => cs.status !== 'closed');
  const free = open.filter((cs) => !busy(cs, open, uid));
  /* a hero this tab has not open counts unless an open one's party already seats it; only as many as may play at once */
  const sitting = new Set(open.flatMap((cs) => Array.from(partyPeopleOf(cs).values()).filter((w) => w.id === uid).map((w) => w.slot)));
  const shut = (typeof account.notOpen === 'function' ? account.notOpen() : []).map((x) => x.slot);
  const opens = shut.filter((s) => !sitting.has(s)).slice(0, Math.max(0, (typeof account.limit === 'function' ? account.limit() : open.length) - open.length));
  const parties = new Map();
  for (const cs of free) { const p = partyMembershipOf(cs); if (p) parties.set(p.id, (parties.get(p.id) || []).concat(cs)); }
  const p = Array.from(parties.values(), (own) => ({ own, at: partyMembershipOf(own[0]) })).filter((x) => x.at.seats.length > 1).sort((a, b) => b.at.seats.length - a.at.seats.length)[0];
  const out = p ? p.own : [];
  if ((p && p.at.full) || free.length + opens.length < 2 || (p && out.length === free.length && !opens.length)) return null;
  const by = new Map();
  for (const cs of free) { const g = groundOf(cs); if (g && !trainingOf(g)) by.set(g, (by.get(g) || []).concat(cs)); }
  const most = Array.from(by).sort((a, b) => b[1].length - a[1].length)[0];
  const lead = p ? out.find((cs) => partyMembershipOf(cs).isLeader) || out[0] : byLevel(most ? most[1] : free)[0];
  if (!lead) return null;
  const stay = !!p && p.at.anyHunting;
  const hunt = stay ? p.at.hunt : most ? (p && groundOf(lead)) || most[0] : null;
  const room = PARTY.maxSize - (p ? p.at.seats.length : 1);
  const rest = byLevel(free.filter((cs) => cs !== lead && !out.includes(cs))).slice(0, room);
  return { heroes: [lead, ...out.filter((cs) => cs !== lead), ...rest].sort((a, b) => a.slot - b.slot), lead, hunt, stay, opens: opens.slice(0, room - rest.length) };
}

/* The Depth Limit they hunt to at once together, when that changes somebody's; null when it changes nobody's. */
function limitChange(c) {
  if (!c || !c.hunt) return null;
  const playing = c.stay ? (dangerOf(c.lead) || {}).playing : null;
  const limit = (playing && playing.hunt === c.hunt && playing.limit) || limitOn(c.lead, c.hunt);
  return !limit || c.heroes.every((o) => limitOn(o, c.hunt) === limit) ? null : limit;
}

/* A party plays its leader's Depth Limit: said when that changes somebody's, and that a hero can die when it is past SAFE_DEPTH. */
function limitWords(c) {
  const limit = limitChange(c);
  return limit ? t(limit > SAFE_DEPTH ? 'party.split_bold' : 'party.split_risk', { name: heroName(c.lead), limit, n: SAFE_DEPTH }) : '';
}
/* Who of them trains is said first: the press ends it, its hours paid up front (played 2026-12-23: Invite all did so without a word). */
export function inviteAsk(c) {
  const said = [yardWords(c ? c.heroes : []), limitChange(c) > SAFE_DEPTH ? limitWords(c) : ''].filter(Boolean).join(' ');
  return said && said + ' ' + t('party.invite_all_again');
}

export const splitWords = (s) => [t('party.split', { names: andWords(s.heroes.map(heroName)), ground: huntName(s.hunt) }), limitWords(s.all)].filter(Boolean).join(' ');

export function splitWhy(s) {
  const of = (role) => { const o = s.heroes.find((x) => roleIdOf(x) === role); return o ? t('party.split_' + role, { name: heroName(o) }) : ''; };
  return [t('party.split', { names: andWords(s.heroes.map(heroName)), ground: huntName(s.hunt) }), of('tank'), of('healer'), limitWords(s.all)].filter(Boolean).join(' ');
}

/** A press is on its way. */
export const inviting = (account) => PRESSED.has(account);

/** Answers the server's answer and `c`, who it took (null: nobody was left to take).
 * @param {{ pause?: () => Promise<unknown>, tries?: number, onWait?: (n: number) => void }} [o]  the reads' test seams, and startPartyHunt's wait */
export async function inviteAll(account, o = {}) {
  let c = companyOf(account);
  if (PRESSED.has(account) || !c) return { ok: false, error: 'in_flight', c: null };
  PRESSED.add(account);
  try {
    for (const slot of c.opens) await account.open(slot);
    /* read again: a hero just opened may hunt, or sit in the party already */
    c = companyOf(account);
    if (!c) return { ok: true, c };
    const { lead, hunt, stay, heroes } = c, others = heroes.filter((x) => x !== lead);
    const join = others.filter((x) => (partyMembershipOf(x) || {}).id !== (partyMembershipOf(lead) || { id: null }).id);
    const go = async () => {
      if (!hunt) return { ok: true, seated: true };
      if (!stay) return wearForStart(account, lead, heroes).then(() => startPartyHunt(account, lead, hunt, o.onWait));
      for (const x of join) { const r = await walkIn(account, x, hunt); if (!r || !r.ok) return r || { ok: false, error: 'refused' }; }
      return { ok: true };
    };
    return Object.assign({}, await groupOwnHeroes(account, lead, stay ? join : others, go, { ...o, stay }), { c });
  } catch (e) { return { ok: false, error: 'network', c }; } finally { PRESSED.delete(account); }
}

/** The split a ground's page speaks of: the one `cs` is in, on that ground, no press on its way. */
export function splitHere(account, cs, hunt) {
  const s = PRESSED.has(account) ? null : splitOf(account);
  return s && s.hunt === hunt && s.heroes.includes(cs) ? s : null;
}
/** The page's own press, its words on the window's line (intent-words.js runIntent). */
export function pressSplit(account, cs, sc, repaint, iron = false) {
  if (splitOf(account)) runIntent(sc, repaint, () => inviteAll(account, { onWait: toldWait(sc, repaint) }), t('party.split_going'), (r) => groupedWords(r.c, r, iron), cs);
  return true;
}

export function groupedWords(s, r, iron = false) {
  if (!s) return '';
  if (r && r.ok && !r.seated) return r.left ? partyWentWords(s.hunt, r) : t('party.split_done', { names: andWords(s.heroes.map(heroName)), ground: huntName(s.hunt) });
  /* home and seated, but the Start was refused: the way on is the party's own Enter */
  return metAtHome(s) ? t(iron ? 'party.split_formed' : 'party.split_home') : '';
}
const metAtHome = (s) => { const p = partyMembershipOf(s.lead); return !!p && p.seats.length > 1 && !s.stay && !p.anyHunting; };

/** The line that says so in the alerts, `why` before it (a refused Start's). A party that formed and stands in town opens Hunts on its leader (?ui=iron). */
export function groupedLine(s, r, why, iron) {
  const text = [why, groupedWords(s, r, iron)].filter(Boolean).join(' '), hunts = !!s && iron && !(r && r.ok && !r.seated) && metAtHome(s);
  return text ? { id: 'grouped:' + Date.now(), kind: 'party', session: null, transient: true, text, ...(hunts ? { action: 'hunts', button: t('party.open_hunts'), go: s.lead.slot } : {}) } : null;
}

/* ── THE CLOSE, KEPT ── a closed line is closed for its heroes and for any fewer of them (one that comes home first asks nothing new). */
const savedOf = (cs) => { const seen = alertsResidueOf(cs).seen; return Array.isArray(seen) ? seen : []; };
const save = (cs, seen) => cs.setResidue('alerts', { off: alertsResidueOf(cs).off || [], seen });

/** The player closed the line. */
export function closeSplit(account, id) {
  if (!ID.test(String(id))) return;
  for (const slot of slotsIn(id)) { const cs = account.character(slot); if (cs && cs.record && !savedOf(cs).includes(id)) save(cs, savedOf(cs).concat(id)); }
}
const closed = (s) => s.heroes.some((cs) => savedOf(cs).some((id) => ID.test(id) && s.heroes.every((o) => slotsIn(id).includes(o.slot))));

/** @returns {{destroy(): void}} */
export function mountSplitWatch(account, alerts) {
  const offs = new Map();
  let n = 0, busy = false;

  function check() {
    if (busy) return;   // its own residue write re-enters no check
    busy = true;
    try {
      /* together again: the close has done its work */
      for (const cs of account.characters()) {
        const p = partyMembershipOf(cs);
        if (p && p.seats.length > 1 && p.anyHunting && cs.record && savedOf(cs).some((id) => ID.test(id))) save(cs, savedOf(cs).filter((id) => !ID.test(id)));
      }
      if (PRESSED.has(account)) return;
      const s = splitOf(account), words = s ? splitWords(s) : '';
      const up = alerts.list().find((a) => a.kind === 'split');
      if (up && !(s && up.split === s.id && up.text === words)) alerts.dismiss(up.key);
      else if (up) return;
      if (s && !closed(s) && alertShown(s.lead, 'split')) alerts.say(s.lead, { id: s.id + ':' + (++n), kind: 'split', session: null, transient: true, split: s.id, text: words });
    } finally { busy = false; }
  }
  const watch = (slot) => { const cs = account.character(slot); if (cs && !offs.has(slot)) offs.set(slot, cs.subscribe((_s, why) => { if (why !== 'closed') check(); })); };
  const offAccount = account.subscribe((why, slot) => {
    if (why === 'opening' || why === 'opened') watch(slot);
    else if (why === 'closed') { const off = offs.get(slot); if (off) off(); offs.delete(slot); }
    check();
  });
  for (const cs of account.characters()) watch(cs.slot);
  check();
  return { destroy() { if (typeof offAccount === 'function') offAccount(); for (const off of offs.values()) off(); offs.clear(); } };
}
