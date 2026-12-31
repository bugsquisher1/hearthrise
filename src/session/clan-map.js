// ════════════════════════════════════════════════════════════════════════
// src/session/clan-map.js — THE TORN MAP IN THE BROWSER: THE SERVER'S PAGE AND THREE PRESSES (supabase/migrations/3902-clan-map.sql).
//
//   mapOf(raw)                 the roster's `map`, bounded, or null while the server sends none (clan_map off for this account)
//   shareScraps(account)       ONE hr_clan_map_share: every scrap this account holds, shown to the clan
//   startDig(account, foe)     ONE hr_clan_map_dig: begin this account's dig, or move an unfinished one
//   collectChest(account, cs)  ONE hr_clan_map_collect: the oldest chest owed, to Storage; the answer IS the character (rule 11)
//
// The page rides the Clan window's own roster read (./clan-intents.js readRoster): no read of its own and no timer. The creature a map leads to is
// never in it before the map ends.
// ════════════════════════════════════════════════════════════════════════
import { CLAN_MAP_FACTS } from '../data/clan-map.js';
import { askVia } from './intent-ledger.js';
import { press } from './world-boss.js';

const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const word = (v) => (typeof v === 'string' && v ? v.slice(0, 64) : null);
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n).filter(isObj) : []);

function openMap(m) {
  if (!isObj(m) || !word(m.id) || !Array.isArray(m.foes)) return null;
  return {
    id: m.id, foundBy: word(m.found_by), foundHunt: word(m.found_hunt), endsMs: count(m.ends_ms), sharesMs: count(m.shares_ms), open: m.open === true, won: m.won === true, wonBy: word(m.won_by), answer: word(m.answer),
    scraps: list(m.scraps, 6).map((s) => ({ n: count(s.n) || 0, name: word(s.name), me: s.me === true, shared: s.shared === true, fact: CLAN_MAP_FACTS.includes(s.fact) && word(s.value) ? s.fact : null, value: word(s.value) })),
    foes: list(m.foes, 60).filter((f) => word(f.id) && word(f.hunt)).map((f) => ({ id: f.id, hunt: f.hunt, kills: count(f.kills) || 0, level: count(f.level) || 1, health: count(f.health) || 0, out: f.out === true })),
    digs: list(m.digs, 60).filter((d) => word(d.foe)).map((d) => ({ name: word(d.name) || '?', me: d.me === true, foe: d.foe, have: count(d.have) || 0, kills: count(d.kills) || 0, verdict: ['found', 'ground', 'cold'].includes(d.verdict) ? d.verdict : null })),
  };
}

/** { nowMs, caches, cache, members, active, low, level, nextMs, digAtMs, owed: { item, qty } | null, map } as the server states it for this account, or null. Pure. */
export function mapOf(raw) {
  if (!isObj(raw) || count(raw.caches) === null) return null;
  const o = isObj(raw.owed) && word(raw.owed.item) && count(raw.owed.qty) ? { item: raw.owed.item, qty: raw.owed.qty } : null;
  return { nowMs: count(raw.now_ms), caches: raw.caches, cache: word(raw.cache), members: count(raw.members) || 2, active: count(raw.active), low: raw.low === true, level: count(raw.level), nextMs: count(raw.next_ms), digAtMs: count(raw.dig_at_ms), owed: o, map: openMap(raw.map) };
}

async function ask(account, verb, call) {
  if (!account || !account.server || typeof account.server.rpc !== 'function') return { ok: false, error: 'bad_intent' };
  return askVia(account, verb, async () => {
    const ans = await call(account.server), b = ans && isObj(ans.body) ? ans.body : null;
    return ans && ans.ok && b && b.ok === true ? { ok: true } : { ok: false, error: (b && word(b.error)) || (ans && ans.error) || 'refused', verb: 'clan' };
  });
}
export const shareScraps = (account) => ask(account, 'clan_map_share', (server) => server.rpc('hr_clan_map_share', {}));
export const startDig = (account, foe) => ask(account, 'clan_map_dig', (server) => server.rpc('hr_clan_map_dig', { p_monster: String(foe || '') }));
export const collectChest = (account, cs) => press(account, cs, 'clan_map_collect', 'hr_clan_map_collect', () => (typeof account.characters === 'function' ? account.characters() : []));
