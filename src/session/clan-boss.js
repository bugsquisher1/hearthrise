// ════════════════════════════════════════════════════════════════════════
// src/session/clan-boss.js — THE CLAN BOSS IN THE BROWSER: THE SERVER'S SECTION AND FOUR PRESSES (supabase/migrations/2785-clan-boss.sql).
//
//   clanBossOf(cs)                 the `clan_boss` section, bounded, or null while the server sends none (clan_boss off for this account)
//   callClanBoss(account, cs)      ONE hr_clan_boss_call: the clan's fight of the week, by its leader or an officer
//   enterClanBoss(account, cs)     ONE hr_clan_boss_enter: this hero, or its whole party in town, into his room
//   claimSpoil(account, cs, n)     ONE hr_clan_boss_claim: piece `n` of the Spoils, or null to pass on the Spoils
//   collectCaches(account, cs)     ONE hr_clan_boss_collect: every cache the fight time earned and not taken, to Storage
//   followFight(cs)                the section read again while its page stands open, at most once a minute
//
// Health, Broken attacks, claims, rolls and pay are the server's. An ok answer IS the character (rule 11); a refusal re-reads it once (A20).
// ════════════════════════════════════════════════════════════════════════
import { press, usable } from './world-boss.js';
import { partyPeersOf, settleTownActivity } from './party-intents.js';
import { huntOf } from './hunt-sections.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const at = (v) => { const ms = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(ms) ? ms : null; };
const word = (v) => (typeof v === 'string' && v ? v.slice(0, 64) : null);
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n).filter(isObj) : []);
const RARITIES = Object.freeze(['rare', 'very_rare', 'signature']);

function fightOf(f) {
  if (!isObj(f) || typeof f.live !== 'boolean' || count(f.size) === null || count(f.left) === null) return null;
  return {
    id: word(f.id), live: f.live, open: f.open === true, closed: f.closed === true, endsMs: at(f.ends), joinMs: at(f.join_until), size: f.size, left: Math.min(f.left, f.size), fellMs: at(f.fell), claimsMs: at(f.claims_end), claimsFromMs: at(f.claims_from),
    attacks: list(f.attacks, 9).filter((a) => word(a.id)).map((a) => ({ id: word(a.id), n: count(a.n) || 0, need: count(a.need) || 0, by: word(a.by), counter: word(a.counter) })),
    members: list(f.members, 60).filter((m) => word(m.name)).map((m) => ({ name: word(m.name), level: count(m.level) || 1, heroes: count(m.heroes) || 0, ms: count(m.ms) || 0, points: count(m.points) || 0, me: m.me === true })),
    spoils: list(f.spoils, 60).filter((s) => count(s.n) && word(s.base) && RARITIES.includes(s.rarity)).map((s) => ({ n: s.n, base: word(s.base), slot: word(s.slot), il: count(s.il), rarity: s.rarity, signature: word(s.signature),
      traits: list(s.traits, 3).filter((r) => word(r.id) && count(r.rank)).map((r) => ({ id: word(r.id), rank: r.rank })), winner: word(s.winner), roll: count(s.roll),
      claims: (Array.isArray(s.claims) ? s.claims : []).map(word).filter(Boolean).slice(0, 60) })),
  };
}

/**
 * The Clan Boss as the server states him for this hero's account, or null: none for it.
 *   { minLevel, hours, capMs, rewardMs, claimFalls, clan, canCall, nextCallMs, luck, fight, mine: { ms, points, falls, mayClaim, passed, piece } | null, owed: { item, qty } | null }
 */
export function clanBossOf(cs) {
  const s = cs && typeof cs.read === 'function' ? cs.read('clan_boss') : null;
  if (!isObj(s) || !count(s.cap_ms) || !count(s.reward_ms)) return null;
  const m = isObj(s.mine) ? s.mine : null, o = isObj(s.owed) && word(s.owed.item) && count(s.owed.qty) ? { item: word(s.owed.item), qty: s.owed.qty } : null;
  return { minLevel: count(s.min_level) || 1, hours: count(s.hours) || 0, capMs: s.cap_ms, rewardMs: s.reward_ms, claimFalls: count(s.claim_falls) || 0, clan: s.clan === true, canCall: s.can_call === true, nextCallMs: at(s.next_call), luck: count(s.luck) || 0,
    fight: fightOf(s.fight), mine: m ? { ms: count(m.ms) || 0, points: count(m.points) || 0, falls: count(m.falls) || 0, mayClaim: m.may_claim === true, passed: m.passed === true, piece: count(m.piece) } : null, owed: o };
}

const mine = (account) => (typeof account.characters === 'function' ? account.characters() : []);
export const callClanBoss = (account, cs) => press(account, cs, 'clan_boss_call', 'hr_clan_boss_call', () => []);
export function enterClanBoss(account, cs) {
  const peers = usable(account, cs) ? partyPeersOf(account, cs) : [];
  return press(account, cs, 'clan_boss_enter', 'hr_clan_boss_enter', () => peers, async () => { for (const o of peers) await settleTownActivity(o); });
}
export const claimSpoil = (account, cs, n) => press(account, cs, 'clan_boss_claim', 'hr_clan_boss_claim', () => [], null, null, { p_piece: n });
export const collectCaches = (account, cs) => press(account, cs, 'clan_boss_collect', 'hr_clan_boss_collect', () => mine(account));

/* THE FIGHT MOVES WITHOUT THIS HERO: other members' parties empty his Health and claim his Spoils, and a hero in town gets no answers. While the page
   stands open the hero is read again (one hr_load) once a minute, the server's own tick; a hero in a hunt gets the section with every settle. */
const EVERY_MS = 60000;
const READ = new WeakMap();
export function followFight(cs) {
  const h = huntOf(cs);
  if (!cs || typeof cs.load !== 'function' || cs.status === 'closed' || (h && !h.ended)) return false;
  const now = typeof cs.now === 'function' ? cs.now() : Date.now(), a = READ.get(cs) || { at: now, busy: false };
  READ.set(cs, a);
  if (a.busy || now - a.at < EVERY_MS) return false;
  a.at = now;
  a.busy = true;
  Promise.resolve().then(() => cs.load()).catch(() => false).then(() => { a.busy = false; });
  return true;
}
