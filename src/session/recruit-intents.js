// ════════════════════════════════════════════════════════════════════════
// src/session/recruit-intents.js — THE RECRUIT PRESS: ONE INTENT FILLS THE COMPANY TO FOUR (Tyler RD-Q6 a, 2026-11-22).
//
// A new account makes one hero. When it reaches the server's Level (src/data/recruits.js RECRUITS.atLevel), ONE press makes the heroes the
// company is short of four (three for one hero, fewer for a company of two or three: 1136-recruit-any-count.sql) at that Level, each in a job the company lacks (supabase/migrations/1053-recruits.sql hr_recruit_company). It is a grant: the
// server decides the Level, the slots, the kit and the colours (what it will make is the `recruits` section,
// ./recruit-sections.js recruitsOf). The client sends a key and, for each recruit, a name the player typed or nothing (the server names it)
// and the way it fights, a STARTER_SETS id or nothing (the offer's suggested job; 1214-recruit-way-pick.sql: a Mage may be recruited).
//
//   recruitCompany(account, cs, names, key, sets, looks)  THE PRESS. `names`: one a recruit in slot order, '' or null where the server names it;
//                                            `sets`: one a recruit in slot order, a set id or null (the offer's job); `looks`: one a recruit, the outfit picked or
//                                            null (its weapon's own), worn before it is opened (start-look.js); `key`:
//                                            the press's idempotency key, kept by the caller until the server answers (a retry with it
//                                            answers the first receipt and makes nothing). On ok the lead (the offer's `first`) takes the
//                                            envelope the answer carries (rule 11: its offer is gone), every other open hero re-reads, the roster is read again and the recruits open beside it,
//                                            up to the server's at-once limit. { ok, level, heroes: [{ slot, name, set }] } or
//                                            { ok:false, error, answered, index, reason, at, level } (`index`: the name a refusal is
//                                            about, `reason` the name rule it broke).
//   finishSeats(account)                     the seats that press still owes (recruit-seats.js), finished: { ok, joined, error?, lead? }
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { recruitsOf } from './recruit-sections.js';
import { inviteOwn, readSeated } from './party-intents.js';
import { partyMembershipOf } from './party-sections.js';
import { seatsOwed, seatDone, forgetSeats } from './recruit-seats.js';
import { huntOf } from './hunt-sections.js';
import { wearLook } from './start-look.js';
import { openJobOf } from './trade-sections.js';

const VERB = 'recruit_company';
const SET = /^[a-z][a-z0-9_]{0,31}$/;
const CODE = /^[a-z0-9_]{1,48}$/;
const MAX_SLOT = 5;
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const lv = (v) => (Number.isInteger(v) && v >= 1 ? v : null);
const slotOk = (s) => Number.isInteger(s) && s >= 0 && s <= MAX_SLOT;

/** The names a press sends: one a recruit, trimmed, '' -> null (the server names it), exactly `count`. */
function namesOf(names, count) {
  const list = Array.isArray(names) ? names : [];
  const out = [];
  for (let i = 0; i < count; i++) {
    const n = typeof list[i] === 'string' ? list[i].trim().replace(/\s+/g, ' ').slice(0, 40) : '';
    out.push(n || null);
  }
  return out;
}

/** The ways a press sends: one a recruit, a set id or null (the offer's job), exactly `count`; null when none is picked. */
function setsOf(sets, count) {
  const list = Array.isArray(sets) ? sets : [];
  const out = [];
  for (let i = 0; i < count; i++) out.push(typeof list[i] === 'string' && SET.test(list[i]) ? list[i] : null);
  return out.some((x) => x !== null) ? out : null;
}

/** THE PRESS. */
export function recruitCompany(account, cs, names, key, sets, looks) {
  if (!account || !account.server || typeof account.server.rpc !== 'function' || !cs || cs.status === 'closed') {
    return Promise.resolve({ ok: false, error: 'bad_intent', verb: VERB });
  }
  const offer = recruitsOf(cs);
  const count = offer ? offer.slots.length : Array.isArray(names) ? Math.min(names.length, MAX_SLOT) : 0;
  return askVia(cs, VERB, async () => {
    const ans = await account.server.rpc('hr_recruit_company', { p_names: count ? namesOf(names, count) : null,
      p_idem: typeof key === 'string' && key ? key : globalThis.crypto.randomUUID(), p_sets: count ? setsOf(sets, count) : null });
    const b = ans && isObj(ans.body) ? ans.body : null;
    if (!(ans && ans.ok && b && b.ok === true)) {
      await afterRefusal(cs, ans);   // the screen was behind the server: re-read once (A20)
      return { ok: false, verb: VERB, answered: !!b,
        error: (b && typeof b.error === 'string' && CODE.test(b.error) && b.error) || (ans && ans.error) || 'refused',
        index: b && Number.isInteger(b.index) ? b.index : null, reason: b && typeof b.reason === 'string' && CODE.test(b.reason) ? b.reason : null,
        at: b ? lv(b.at) : null, level: b ? lv(b.level) : null };
    }
    const heroes = (Array.isArray(b.heroes) ? b.heroes.slice(0, MAX_SLOT) : []).filter((h) => isObj(h) && slotOk(h.slot))
      .map((h) => ({ slot: h.slot, name: typeof h.name === 'string' ? h.name.slice(0, 40) : '', set: typeof h.set === 'string' && SET.test(h.set) ? h.set : null }));
    if (offer && Array.isArray(looks)) await Promise.all(heroes.map((h) => { const look = looks[offer.slots.indexOf(h.slot)]; return look ? wearLook(account.server, h.slot, look) : null; }));
    /* THE OFFER IS GONE ON EVERY HERO. The answer's envelope is the LEAD's (offer.first): only that hero takes it, never another hero's
       session (a company of two or three presses from whichever hero is on screen, 1136-recruit-any-count.sql); every other open hero
       reads itself again, so none still shows the press. A receipt replayed by its key carries none. */
    const env = isObj(b.envelope) && isObj(b.envelope.state) && b.envelope.state.slot === (offer ? offer.first : cs.slot) ? b.envelope : null;
    const open = typeof account.characters === 'function' ? account.characters() : [cs];
    await Promise.all((open.includes(cs) ? open : open.concat(cs)).filter((h) => h && typeof h.load === 'function' && h.status !== 'closed')
      .map((h) => h.load(env && h.slot === env.state.slot ? env : null)));
    /* the recruits are the roster's: read it again, then open them beside the hero on screen (the server's at-once limit holds) */
    if (typeof account.roster === 'function') await account.roster();
    if (typeof account.openOthers === 'function') await account.openOthers(heroes.map((h) => h.slot));
    return { ok: true, verb: VERB, level: lv(b.level), heroes };
  });
}

/**
 * FINISH A RECRUIT PRESS CUT SHORT (beta audit 2026-12-18: a reload a second after "Recruit 3 heroes" left two of them idle in town for good):
 * each seat the press still owes is asked for again by the same server intent, one refused leaving the rest to go on (the last refusal is the
 * answer, its seat still owed). Never a hero the player placed: one in any party, one that has hunted or works a job, or any of them once the
 * lead sits in a friend's party; a seat taken, a Leave, a Remove and a Disband end the note at once.
 * @returns {Promise<{ ok: boolean, joined: number[], error?: string, lead?: object }>}
 */
export async function finishSeats(account) {
  const owed = seatsOwed(account && account.userId), joined = [];
  if (!owed) return { ok: true, joined };
  const made = typeof account.lastRoster === 'function' ? account.lastRoster() : null;
  await account.openOthers([owed.lead, ...owed.slots].filter((s) => !made || made.some((r) => r.slot === s && r.exists)));
  const lead = account.character(owed.lead);
  if (!lead) return { ok: true, joined };
  let no = null;
  const touched = new Set();   // read once each, after the last seat (party-intents.js readSeated)
  for (const slot of owed.slots) {
    const p = partyMembershipOf(lead);
    if (p && !p.isLeader) { forgetSeats(account.userId); break; }
    const cs = account.character(slot);
    if (!cs) continue;
    if (partyMembershipOf(cs) || huntOf(cs) || openJobOf(cs)) { seatDone(account.userId, slot); continue; }
    const r = await inviteOwn(account, lead, slot, touched);
    if (r && r.ok) joined.push(slot); else no = r;
  }
  await readSeated(touched);
  return no ? { ...no, ok: false, joined, lead } : { ok: true, joined };
}
