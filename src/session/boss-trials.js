// ════════════════════════════════════════════════════════════════════════
// src/session/boss-trials.js — BOSS TRIALS: THE READ, THE TRY AND THE FIGHT TO WATCH (3281-boss-trials.sql, supabase/functions/hr-accrue/trial.js)
//
//   readTrials(account, cs, board, group)  ONE hr_boss_trials read: the week's boss, a board's best heroes, this account's best and its tries left
//   tryTrial(cs, board)                    a try with the hero `cs`: the server plays five fights and keeps the score
//   filmTrial(cs, board)                   the account's best of the week, to be watched again
//   parseTrials(body)                      the read's answer, checked field by field and frozen; null when it is not the server's shape
//
// The page sends a board and which hero. It authors no score, place, boss or fight. A try that got no answer is asked again under its own key,
// so the server answers the same try and never spends another.
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { TRIAL_BOARD_IDS, TRIAL_BOSSES, TRIAL_GROUPS } from '../data/trials.js';
import { shownName } from '../data/server-words.js';
import { lookNamed } from './hero-look.js';

const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const when = (v) => { const at = typeof v === 'string' ? Date.parse(v) : NaN; return Number.isFinite(at) ? at : null; };
const groupId = (v) => (TRIAL_GROUPS.some((g) => g.id === v) ? v : null);
const bossRow = (v) => TRIAL_BOSSES.find((b) => b.boss === v) || null;
const word = (v) => (typeof v === 'string' && /^[a-z0-9_]{1,64}$/.test(v) ? v : null);

function rowOf(r) {
  const place = count(r && r.place), score = count(r && r.score);
  if (!place || score === null || typeof r.name !== 'string' || !r.name) return null;
  return Object.freeze({ place, score, name: shownName(r.name).slice(0, 40), mine: r.mine === true, look: lookNamed(r.look), weapon: plain(r.look) ? word(r.look.weapon) : null, role: plain(r.look) ? word(r.look.role) : null });
}

/** The server's answer as the window reads it, or null. */
export function parseTrials(b) {
  if (!plain(b) || b.ok !== true || !TRIAL_BOARD_IDS.includes(b.board) || !groupId(b.group) || !bossRow(b.boss) || !plain(b.mine)) return null;
  const mine = {};
  for (const id of TRIAL_BOARD_IDS) {
    const m = plain(b.mine[id]) ? b.mine[id] : {};
    mine[id] = Object.freeze({ left: count(m.left) || 0, best: count(m.best), slot: count(m.slot), place: count(m.place), group: groupId(m.grp) });
  }
  return Object.freeze({ board: b.board, group: b.group, myGroup: groupId(b.my_group), boss: bossRow(b.boss), next: bossRow(b.next), endsAt: when(b.ends_at), dayEndsAt: when(b.day_ends_at), total: count(b.total) || 0,
    top: Object.freeze((Array.isArray(b.top) ? b.top : []).map(rowOf).filter(Boolean)), mine: Object.freeze(mine) });
}

/* no answer came: the try may be spent and scored */
const UNHEARD = new Set(['network', 'timeout', 'unanswered']);
const refused = (ans, body) => ({ ok: false, verb: 'boss_trials', error: (body && typeof body.error === 'string' && body.error) || (ans && ans.error) || 'refused' });

/** @param {string | null} group  null: the account's own */
export function readTrials(account, cs, board, group) {
  if (!account || !account.server || !cs || !TRIAL_BOARD_IDS.includes(board)) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, 'boss_trials', async () => {
    const ans = await account.server.rpc('hr_boss_trials', { p_board: board, p_group: groupId(group) });
    const view = ans && ans.ok ? parseTrials(ans.body) : null;
    return view ? { ok: true, view } : refused(ans, ans && ans.body);
  });
}

/* the fight an answer carries: { clip, fight, score, ms, ended } */
const filmIn = (b) => (plain(b.film) && typeof b.film.clip === 'string' ? Object.freeze({ clip: b.film.clip, fight: count(b.film.fight) || 0, score: count(b.film.score) || 0, ms: count(b.film.ms) || 0 }) : null);
const fightsIn = (b) => Object.freeze((Array.isArray(b.fights) ? b.fights : []).map((f) => count(f && f.score) || 0));

const BUSY_ASKS = 6, BUSY_MS = 600;

export function tryTrial(cs, board) {
  if (!cs || typeof cs.edgeIntent !== 'function' || !TRIAL_BOARD_IDS.includes(board)) return Promise.resolve({ ok: false, error: 'bad_intent' });
  const key = globalThis.crypto.randomUUID();
  return askVia(cs, 'trial_fight', async () => {
    const ask = () => cs.edgeIntent('trial_fight', { board }, true, key);
    let r = await ask();
    /* a busy server keeps the fights it finished: the same press asked again plays the rest */
    for (let i = 0; !r.ok && (r.error === 'test_busy' || (i < 1 && UNHEARD.has(r.error))) && i < BUSY_ASKS; i++) { await new Promise((go) => setTimeout(go, BUSY_MS)); r = await ask(); }
    if (!r.ok) return Object.assign({}, r, { verb: 'boss_trials' });
    const b = r.body;
    if (typeof b.title === 'string') cs.load();   // the hero's titles are the envelope's
    return { ok: true, score: count(b.score) || 0, was: count(b.was), title: typeof b.title === 'string' ? b.title : null, fights: fightsIn(b), film: filmIn(b), view: parseTrials(b.view) };
  });
}

export function filmTrial(cs, board) {
  if (!cs || typeof cs.edgeIntent !== 'function' || !TRIAL_BOARD_IDS.includes(board)) return Promise.resolve({ ok: false, error: 'bad_intent' });
  return askVia(cs, 'trial_film', async () => {
    const r = await cs.edgeIntent('trial_film', { board }, true);
    if (!r.ok) return Object.assign({}, r, { verb: 'boss_trials' });
    return { ok: true, score: count(r.body.score) || 0, same: r.body.same === true, fights: fightsIn(r.body), film: filmIn(r.body) };
  });
}
