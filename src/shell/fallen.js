// ════════════════════════════════════════════════════════════════════════
// src/shell/fallen.js — A HERO THAT FELL OUT OF ITS PARTY: WHO KILLED IT, WHERE IT IS NOW, AND THE WAY BACK.
//
// Tyler 2026-12-19: a hero died on Bold, the rest hunted on, and opening him showed only a solo hunt. A fallen hero may go off and hunt,
// train or work by itself (the same day's ruling), so the screen says so: the party panel (widgets/party-panel.js) lists him with his killer,
// what he does now and one press back; the alert line and the System line (alerts.js) say the killer and where he is; a friend's seat names its
// killer. Every fact is the server's: the death row, the hunt and party sections, the hunt report's falls. A run ground's fall (the Tower,
// the Catacombs) has no death row, so it is never said here.
//
//   diedWords(name, hunt, m)      "Tyler was killed by Sump Slime in The Sewer", the one headline of a death
//   deathLine(cs, name, h, back)  the alert's line and press for the death that ended hunt `h`
//   backLine(cs, name, h)       the line of a hero that went back to its hunt by itself, or null
//   nowWords(cs)                  "Hunting alone in The Sewer", what the fallen hero does now, or that it returns by itself (hero-back.sql)
//   wayBackOf(account, cs)        { mate, party, hunt, seated } the own party it fell out of, or null once it is back (or there is none)
//   fallenOf(account, cs)         the fallen own heroes to list beside `cs`: itself, and the ones out of its party
//   seatKiller(account, cs, m)    the monster that killed seat `m`, or null
//   outOf(account, cs)            the running hunt its party is on without it, whether it fell or left: the same answer as wayBackOf's, or null
//   rejoinPress(ctx, cs, way)     the press: session/party-home.js backToParty, packed as every Enter is
// PURE but for rejoinPress.
// ════════════════════════════════════════════════════════════════════════
import { huntOf, settingsOf } from '../session/hunt-sections.js';
import { deathLogOf } from '../session/character-sections.js';
import { heroBackOf, heroReturnedOf } from '../session/hunt-after-sections.js';
import { FALLEN } from '../data/danger.js';
import { huntReportOf } from '../session/report-sections.js';
import { partyMembershipOf, huntName } from '../session/party-sections.js';
import { nameOf, bagOf } from '../session/item-sections.js';
import { openJobOf } from '../session/trade-sections.js';
import { settleTownActivity } from '../session/party-intents.js';
import { backToParty } from '../session/party-home.js';
import { wearForStart } from '../session/carry-on-intents.js';
import { trainingOf } from '../data/training.js';
import { roomOfHunt } from '../data/boss-halls.js';
import { packFor } from './hunt-list.js';
import { lowItems } from './low-supply.js';
import { boldJoin, friendRisk, goAskOf, leadPlays } from './go-ask.js';
import { pressJobBlock } from './job-words.js';
import { monsterName, itemName, slainBy } from './widgets/bits.js';
import { t } from '../render/player-text.js';
import { uiIron } from '../render/ui-skin.js';

const heroes = (account) => (account && typeof account.characters === 'function' ? account.characters().filter((o) => o && o.status !== 'closed') : []);

/** The newest death row of `cs`, or null. */
const lastDeath = (cs) => { const log = deathLogOf(cs); return (log && log[0] && log[0].session && log[0]) || null; };
/** The death row of hunt `session`, or null: the server may send the hunt's end a read before its row. */
const deathRowOf = (cs, session) => (deathLogOf(cs) || []).find((r) => r.session === session) || null;

/* the new UI's death card says "was slain by", so Chat's line does too (hunting review 2026-12-23, H100) */
const byWord = () => (typeof document !== 'undefined' && uiIron(document) ? 'death.slain_by' : 'death.title_by');
/** THE ONE HEADLINE OF A DEATH, the popup's and the alert's: who was killed, by what, where. */
export const diedWords = (name, hunt, monster) => (!hunt ? t('death.title', { name }) : monster ? t(byWord(), { name, ground: huntName(hunt), monster: monsterName(monster) })
  : t('death.title_in', { name, ground: huntName(hunt) }));

const killedWords = (row) => (row.monster ? slainBy(row.monster, 'death.killed') : '');
/** The bar's own food the hero is out of, or ''. */
const outWords = (cs) => { const out = lowItems(cs, { manaMax: 0 })[0]; return out ? t('death.out_of', { item: itemName(out.item) }) : ''; };

/** A death's line, its alert's and System chat's: the headline, then where the hero is now; `back`: Rejoin party is its press. */
export function deathLine(cs, name, h, back) {
  return { text: t('death.died_now', { died: diedWords(name, h.huntId, (deathRowOf(cs, h.sessionId) || {}).monster), now: nowWords(cs) }),
    ...(back ? { action: 'rejoin', button: t('death.rejoin') } : null) };
}

/** The line of a hero that went back to its hunt by itself, once a death, or null: it went without a word (party review 2026-12-30). `h`: the hunt it is on. */
export function backLine(cs, name, h) {
  const r = heroReturnedOf(cs);
  return r && r.hunt === h.huntId ? { id: 'back:' + r.session, kind: 'party', session: null, text: t('away.done_returned', { name, ground: huntName(h.huntId) }) } : null;
}

/** What this hero does now, by the server's sections. */
export function nowWords(cs) {
  const h = huntOf(cs);
  if (h && !h.ended) return trainingOf(h.huntId) ? t('death.now_training') : t('death.now_alone', { ground: huntName(h.huntId) });
  if (heroBackOf(cs)) return t('death.now_back', { minutes: FALLEN.backS / 60 });
  return openJobOf(cs) ? t('death.now_work') : t('death.now_town');
}

/**
 * THE PARTY THIS HERO FELL OUT OF, or null. Its seat still stands: the party hunts on and the hero's last hunt is the one it died in. Its seat
 * was let go (its player took it out, or a friend's party let it go after ten minutes unseen): an own hero's hunt on that ground was running when it fell, and that
 * hero still sits in a party. `hunt`: the ground the party hunts now, null in town or in a boss room (its door shuts behind the party).
 * `full`: no seat left to take.
 */
export function wayBackOf(account, cs) {
  const row = lastDeath(cs), h = huntOf(cs), p = partyMembershipOf(cs);
  if (!row || !h) return null;
  const to = (q) => (q.anyHunting && q.hunt && !roomOfHunt(q.hunt) ? q.hunt : null);
  if (p) {
    const hunt = h.ended && h.sessionId === row.session && p.seats.some((s) => s.seat !== p.me && s.hunting) ? to(p) : null;
    return hunt ? { mate: null, party: p.id, hunt, seated: true, full: false } : null;
  }
  for (const mate of heroes(account)) {
    const k = mate === cs ? null : huntOf(mate), q = k && partyMembershipOf(mate);
    if (!q || k.huntId !== row.hunt || !(k.huntFromMs <= row.atMs) || (k.ended && !(k.endedAtMs >= row.atMs))) continue;
    return { mate, party: q.id, hunt: to(q), seated: false, full: q.full };
  }
  return null;
}

/** THE HUNT THIS HERO'S PARTY IS ON WITHOUT IT, or null: the one it fell out of (wayBackOf), or the one it left with its seat still held. Leave Hunt (All)
    lands one hero after another, so an own hero on its way home counts as home, one at the Training Yard is not hunting, and an own seat is judged by that hero's own hunt, never by this one's older read. */
export function outOf(account, cs) {
  const h = huntOf(cs), p = partyMembershipOf(cs), own = heroes(account).filter((o) => o !== cs);
  if (h && !h.ended) return null;
  const out = (o) => { const k = huntOf(o); return !!k && !k.ended && !trainingOf(k.huntId) && o.leaveAt() === null; };
  const seatOut = (s) => { const o = own.find((x) => { const q = partyMembershipOf(x); return !!q && q.id === p.id && q.me === s.seat; }); return o ? out(o) : s.hunting; };
  const way = wayBackOf(account, cs);
  if (p ? !p.seats.some((s) => s.seat !== p.me && seatOut(s)) : way && !out(way.mate)) return null;
  if (way) return way.hunt ? way : null;
  return p && p.hunt && !roomOfHunt(p.hunt) ? { mate: null, party: p.id, hunt: p.hunt, seated: true, full: false } : null;
}

/** `cs` and every other hero of this account that its party `way` (outOf's) hunts on without: who one Rejoin takes back, `cs` first (audit 86). Never one at Work. */
export const outTogether = (account, cs, way) => [cs, ...heroes(account).filter((o) => {
  const w = o === cs || openJobOf(o) ? null : outOf(account, o);
  return !!w && w.party === way.party && w.hunt === way.hunt;
})];

/** The fallen own heroes the panel of `cs` lists, `cs` first: { cs, slot, name, how, why, now, back } (`back`: the press goes). */
export function fallenOf(account, cs) {
  const here = partyMembershipOf(cs), out = [];
  for (const o of heroes(account)) {
    const way = wayBackOf(account, o);
    if (!way || (o !== cs && (!here || here.id !== way.party))) continue;
    const row = { cs: o, slot: o.slot, name: nameOf(o) || t('away.your_hero'), how: killedWords(lastDeath(o)), why: outWords(o), now: nowWords(o), back: !way.full };
    if (o === cs) out.unshift(row); else out.push(row);
  }
  return out;
}

/** Who killed the hero of seat `m` (party-panel.js rosterOf): an own hero's death row, else the hunt report's falls by the seat's name. */
export function seatKiller(account, cs, m) {
  if (!m.ended || m.ended.why !== 'died') return null;
  const p = partyMembershipOf(cs);
  const own = p && heroes(account).find((o) => { const q = partyMembershipOf(o); return !!q && q.id === p.id && q.me === m.seat; });
  if (own) { const h = huntOf(own), row = h && deathRowOf(own, h.sessionId); return row ? row.monster : null; }
  const rep = huntReportOf(cs), falls = rep ? rep.falls.filter((f) => f.pm === 0 && f.name === m.name) : [];
  return falls.length ? falls[falls.length - 1].monster : null;
}

/** What the press asks first, as every Enter does (go-ask.js): the ground's danger, a friend's hunt on Bold, a near-full bag; or null. At the Risk the party's
    hunt plays now (Steady after a death), never the hero's own pick. */
export const rejoinAsk = (account, cs, way) => (way && way.hunt ? goAskOf(cs, way.hunt, { party: partyMembershipOf(way.mate || cs), rejoining: true, heroes: [cs],
  risk: leadPlays(account, (way.mate || cs).slot, way.hunt)?.risk, bold: boldJoin(account, way.mate || cs, way.hunt) }) : null);

/** THE PRESS. Out on its own hunt, the hero leaves it first; then its seat, then the party's running hunt with what its bag holds. */
export const rejoinRisk = (account, cs, way) => (way && way.hunt ? friendRisk(account, way.mate || cs, way.hunt) : null);   // what the ask said of a friend's hunt, for the press
export async function rejoinPress(ctx, cs, way = wayBackOf(ctx.account, cs), risk = rejoinRisk(ctx.account, cs, way)) {   // `risk` read before the hero moves
  if (!way || way.full) return { ok: false, error: way ? 'party_full' : 'no_party' };
  if (pressJobBlock(cs, [cs], false)) return { ok: false, error: 'trade_job_open' };
  return backToParty(ctx.account, cs, way.mate, (hunt) => walkIn(ctx.account, cs, hunt, risk));
}
/** A hero seated in a party that is out walks into its running hunt, dressed first, with what its bag holds; `risk`: the one shown for a friend's (go-ask.js). */
export async function walkIn(account, cs, hunt, risk = null) {
  if (roomOfHunt(hunt)) return { ok: true, seated: true };
  await settleTownActivity(cs);
  const s = settingsOf(cs);
  return wearForStart(account, cs, [cs]).then(() => cs.enterHunt(hunt, packFor(bagOf(cs)), s ? s.preset : 0, risk));
}
/** `go`, this hero's own way back into `hunt`, then every other of `all` (go-ask.js goingOwn), one after another: one Rejoin takes them all (audit 86). The first refusal is the answer. */
export async function withMates(account, cs, all, hunt, go) {
  const rest = all.filter((o) => o !== cs).map((o) => [o, friendRisk(account, o, hunt)]), first = await go();   // each Risk read before anyone moves
  if (!first || !first.ok) return first;
  for (const [o, risk] of rest) {
    const r = await walkIn(account, o, hunt, risk);
    if (!r || !r.ok) return r;
  }
  return first;
}
/** ...and what came of it. */
export const rejoinedWords = (cs, r) => t(r && r.seated ? 'death.back_seated' : 'death.back_going', { name: nameOf(cs) || t('away.your_hero') });
/* In the new interface the line goes once it is old news: "on the way back to the party" stood beside the finished Hunt Report. */
const BACK_FADE_MS = 10000;
/** The press from a line or the popup: what came of it stands as its own line; a refusal is the caller's to show. */
export async function rejoinAndSay(ctx, cs, way) {
  const r = await rejoinPress(ctx, cs, way);
  if (r && r.ok && ctx.alerts) ctx.alerts.say(cs, { id: 'rejoined:' + Date.now(), kind: 'party', session: null, transient: true, text: rejoinedWords(cs, r), ...(uiIron(globalThis.document) ? { fadeMs: BACK_FADE_MS } : null) });
  return r;
}
