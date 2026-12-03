// ============================================================================
// supabase/functions/hr-accrue/envelope.js — A REFUSAL THAT REACHED THE
// DATABASE CARRIES THE STATE ENVELOPE. Security review C2, ONE implementation.
//
// ── WHY THIS IS A MODULE AND NOT A PRIVATE FUNCTION IN EACH INTENT ─────────
// The seam's instruction to the client is "put your optimistic local pointer
// back to what the ENVELOPE says, never to what you guessed". That instruction
// is only executable if every refusal that could have changed something carries
// one. `set_activity` implemented it privately; `claim_reward` is the second
// intent and seven more follow, and eight private copies of one rule is eight
// chances for the seventh to forget — which would not fail, it would just leave
// one client path guessing. So the rule moves here, with the intents as
// callers.
//
// ⚠ IT IS A FRESH READ, NOT THE ONE TAKEN AT THE TOP OF THE CALL. The refusal
//   that most needs an envelope is `version_conflict`, which means BY
//   DEFINITION that the state moved after that read. Costs one extra statement,
//   on the refusal path only, behind a gate that has already been spent.
//
// PURE ESM behind the same injected `exec` seam every intent uses. No Deno, no
// fetch, no globals — so a Node test drives the same bytes that deploy.
// ============================================================================

import { refusalCarriesState, STATELESS_REFUSALS } from './intents.js';
import { workStateOf } from '../../../src/core/work-day.js';

/** The one statement. A single `select`, which is what transaction-mode pooling
    requires (design §2a-ii, HARD RULE). */
export const REFRESH_SQL = 'select public.hr_state_of($1::uuid, $2::int) as state';

/**
 * Build a refusal body carrying the CURRENT `hr_state_of` envelope.
 *
 * @param o.exec      the injected one-statement seam
 * @param o.verb      the verb, echoed on every body so one client dispatcher
 *                    can route a response without remembering what it asked
 * @param o.user      the VERIFIED subject
 * @param o.slot      the character slot
 * @param o.refusal   `{ error, stage?, detail?, ...anything the intent adds }`
 * @param o.fallback  the envelope read at the top of the call, used only if the
 *                    fresh read fails. Pass null where it is known to be stale.
 * @param o.decorate  optional `(env) => extraFields` — how THIS intent
 *                    summarises the server's state at the top level (the
 *                    activity intent echoes the pointer). Called only when an
 *                    envelope was obtained.
 *
 * ⚠ A FAILED REFRESH MUST NOT TURN A 409 INTO A 500. The refusal is the answer;
 *   the envelope is an aid to reconciling. So the read is best-effort and the
 *   body degrades to "no envelope" — the same shape the documented stateless
 *   refusals have, which the client already handles.
 */
export async function refusalBody(o) {
  const { exec, verb, user, slot, refusal, fallback, decorate } = o;

  /* THE RULE GETS A RUNTIME READER. `refusalCarriesState` was, until b349, read
     by nothing but a test — which is the definition of decoration in this
     payload (intents.js: "a rule in this file that no code path reads is not a
     rule"). Now the mechanics ask the rule: a code on the exemption list has
     already returned before reaching here, so arriving with one means an intent
     is about to spend a statement re-reading state for a refusal the contract
     says carries none. Answer without the read rather than silently disagreeing
     with the published taxonomy. */
  if (!refusalCarriesState(refusal && refusal.error)) {
    return { ok: false, verb, ...refusal };
  }

  let env = null;
  try {
    const [row] = await exec(REFRESH_SQL, [user, slot]);
    const fresh = row && row.state;
    if (fresh && fresh.ok === true) env = fresh;
  } catch { /* best effort — see above */ }
  if (!env && fallback && fallback.ok === true) env = fallback;
  if (!env) return { ok: false, verb, ...refusal };
  return {
    ...env,
    ok: false,
    verb,
    ...(typeof decorate === 'function' ? (decorate(env) || {}) : {}),
    ...refusal,
  };
}

/* A PRESS ALREADY DECIDED (1121-press-key-first.sql). A verb's key is read inside its commit, so the resend of a press the server acted on
   (its answer lost) could be refused on the way there: the rate gate, the settle, `hunt_open`, `already_full`. A REFUSED keyed press
   therefore asks once, and only then: is this key decided, for this hero and this very request? Its decision is the answer. A press refused
   in its own right, or still out, keeps its refusal. One indexed read: no state, no write, no budget; a database without the function
   (42883) or a read that fails keeps the refusal. */
export const DECIDED_SQL = 'select public.hr_press_decided($1::uuid, $2::int, $3::uuid, $4::text) as said';

/**
 * @param o      { exec, user, slot, verb, intentId }
 * @param press  { name: the journal name this request commits under (absent: refused on shape), receipt, field: the decision's own object }
 * @param out    the verb's { status, body }
 */
export async function decidedFirst(o, press, out) {
  if ((out.status !== 409 && out.status !== 429) || !press.name || !o.intentId) return out;
  let said = null;
  try {
    const [row] = await o.exec(DECIDED_SQL, [o.user, o.slot, o.intentId, press.name]);
    said = row && row.said;
  } catch { return out; }
  if (!said || typeof said !== 'object') return out;
  /* the refusal's envelope stays (it is the state now); what it refused goes */
  const { error: _e, stage: _s, detail: _d, needs: _n, offer: _o, ...env } = out.body;
  if (said.ok !== true) return { status: 409, body: { ...env, ok: false, verb: o.verb, error: said.error, stage: 'decided', detail: said, replayed: true } };
  return { status: 200, body: { ...env, ok: true, verb: o.verb, receipt: null, decided: (press.field ? said[press.field] : press.receipt) ?? null, replayed: true } };
}

/** Re-exported so a caller needs one import to reason about the taxonomy. */
export { refusalCarriesState, STATELESS_REFUSALS };

// ============================================================================
// THE OTHER HALF OF "THE ENVELOPE": HOW AN ENGINE INPUT IS READ OUT OF ONE.
//
// ── WHY THIS IS HERE AND NOT COPIED AT EACH CALL SITE ───────────────────────
// `hr_state_of` is the ONE projection every server-side settler hydrates from,
// and it has TWO levels: `state` holds the player_state COLUMNS (hp, gold,
// active_kind, accrued_to, tool_carry, fight, …) and the ENVELOPE TOP LEVEL
// holds the projections built from other tables (skills, inventory, equipment,
// enchant, buffs, version). Which level a field lives on is not guessable from
// its name, and `env.state.skills` is `undefined` rather than an error.
//
// Measured on production 2026-09-22 22:37–22:42 UTC: the world tick hydrated
// `sessionFromRoster(row, env.state)` and therefore handed the engine
// `skills {}, inventory {}, equipment {}` for a character at Mining 61–64 on
// `mithril_rock`. Every shadow row in `hr_tick_shadow` came back
// `would_ticks: 0, would_qty: 0` and — because a level gate is
// `STOP_REASON.LEVEL` — with `activity: {kind:'idle', id:null}`, i.e. the tick
// would have ENDED the activity of a character who can mine that node, every
// window. The accrue path in index.ts read the SAME envelope correctly and paid
// +3,375 items for a 12 h absence on that character the same afternoon.
//
// Two readers of one two-level shape is the second path AWAY-12 forbids, and
// the drift was silent because both halves "worked": each one read a real
// object and got an answer. So the mapping is ONE function with ONE field list,
// the accrue path and the tick both call it, and a field that moves level moves
// for both callers in the same commit.
//
// PURE. No `exec`, no clock, no catalogue, no request body — the argument is
// the envelope and nothing else, which is what lets a Node test drive the same
// bytes the edge deploys.
// ============================================================================

/* THE CHARACTER-STATE KEYS: everything the engine reads that a settler also
   CARRIES FORWARD between windows (tick-shadow.js `advance` writes most of
   them). Exported so a chained caller forwards exactly this list instead of
   re-typing a subset — the third copy of the field list, and the one that made
   `hearthfindReady` and `enchant` invisible to a tick window. */
export const ENGINE_STATE_KEYS = Object.freeze([
  'hp', 'levelXp', 'gold',
  'skills', 'xpFrac', 'inventory', 'equipment',
  'buffs',
  'ammoCarry', 'fight',
  'deathsTodayBefore', 'deathsLifetimeBefore',
  'hearthfindReady',
  'storage',
  'jobEnds',
  'workDay',
]);

/* SKILLS FROM STORAGE (2027-01-24-skills-from-storage.sql, Tyler 2026-10-25): the account's Storage the Hearth's
   fuel run burns from after the bag, read ONLY where the envelope's `skill_inputs` section names it. That section is the
   switch: a database whose hr_apply takes the fuel from the bag alone has no such section, the engine then
   prices the run against the bag alone, and this edge is safe on either side of the apply. */
function storageInputs(e) {
  const from = e && e.skill_inputs && Array.isArray(e.skill_inputs.from) ? e.skill_inputs.from : null;
  const bank = e && e.bank;
  return from && from.includes('storage') && bank && typeof bank === 'object' && !Array.isArray(bank) ? bank : null;
}

/* THE POINTER KEYS: the activity and the two watermarks. A chained caller
   OVERRIDES these per window (the tick's watermark is the fence's mark, not
   `state.accrued_to`), which is why they are named apart from the state. */
export const ENGINE_POINTER_KEYS = Object.freeze([
  'accruedToMs', 'activeSinceMs', 'activeKind', 'activeId', 'activeLeft',
]);

/** Every key `engineInputsFromEnvelope` produces. */
export const ENGINE_INPUT_KEYS = Object.freeze(
  [...ENGINE_POINTER_KEYS, ...ENGINE_STATE_KEYS]);

/**
 * Map an `hr_state_of` envelope to the engine inputs it OWNS.
 *
 * It answers for the envelope and for nothing else: `seed`, `perks`,
 * `capMs`, `nowMs`, the catalogues, `caller` and `callerAuthority` all come from other reads or are
 * server literals, and each call site still names them itself.
 *
 * @param env    the full envelope — `hr_state_of`'s result, NOT `env.state`.
 * @param nowMs  the server clock, used only as `accrued_to`'s fallback, exactly
 *               as the accrue path falls back.
 */
export function engineInputsFromEnvelope(env, nowMs) {
  const e = env || {};
  const st = e.state || {};

  /* SKILLS ARE A TWO-LEVEL PROJECTION AND THE ENGINE WANTS ONE.
     `hr_state_of` emits `{skill_id: {xp, level}}` (2026-09-14-hr-state-of-
     restatement.sql L518) because the client renders the level; the engine
     takes raw xp and derives the level itself (`levelFromXp`). Reading
     `.xp` is therefore not defensive spelling, it is the projection's shape —
     and it is ALSO why hydrating from `env.state` failed silently rather than
     loudly: `{}` is a perfectly good skills map that says level 0. */
  const skills = {};
  for (const k of Object.keys(e.skills || {})) skills[k] = Number(e.skills[k].xp) || 0;
  /* THE CARRIED XP REMAINDER (2026-10-09-xp-frac-carry.sql), the third member
     of each skill cell. PRESENCE OF KEY: a database without the column projects
     no `frac`, `xpFrac` is null, and the engine proposes no `xp_frac` key
     hr_apply would refuse as unknown — the edge is safe to deploy before the
     migration. Read off the envelope ONLY; no request body carries it. */
  let xpFrac = null;
  for (const k of Object.keys(e.skills || {})) {
    const cell = e.skills[k];
    if (cell && typeof cell === 'object' && 'frac' in cell) (xpFrac || (xpFrac = {}))[k] = Number(cell.frac) || 0;
  }

  return {
    /* ── THE POINTER AND THE TWO WATERMARKS ──────────────────────────────── */
    accruedToMs: st.accrued_to ? new Date(st.accrued_to).getTime() : nowMs,
    /* NULL, not a fallback to accruedToMs (b345). `active_since` is the second
       watermark and substituting the first one for it removes the clamp at
       exactly the moment it is needed — a `start_activity` that forgot to send
       `accrued_to` is the case it exists for. computeAccrual refuses a payable
       activity with no `active_since` by name (`no_active_since`). */
    activeSinceMs: st.active_since ? new Date(st.active_since).getTime() : null,
    activeKind: st.active_kind,
    activeId: st.active_id,
    /* A FUEL RUN'S COUNT (2026-12-01-bench-count.sql): the actions left on it, from the `bench_run` section. Absent (a
       database without the section) or null = until the fuel is out, and accrueArtisan then proposes no `active_left`. */
    activeLeft: (e.bench_run && Number.isInteger(e.bench_run.left) && e.bench_run.left > 0) ? e.bench_run.left : null,

    /* ── THE COLUMNS ON THE ROW `hr_apply` LOCKS ─────────────────────────── */
    hp: Number(st.hp) || 0,
    /* THE CHARACTER'S LEVEL XP (CORE_MODEL.md §2): kills only. Max HP and mana are
       DERIVED from it and the worn armour (src/core/vitals.js), never read. */
    levelXp: Number(st.level_xp) || 0,
    gold: Number(st.gold) || 0,

    /* ── THE PROJECTIONS, WHICH LIVE AT THE ENVELOPE TOP LEVEL ───────────── */
    skills,
    xpFrac,
    equipment: e.equipment || {},
    /* `inventory` is an input the engine SPENDS (ammo) as well as reads, which
       is why the returned delta's `items` map is signed. */
    inventory: e.inventory || {},
    /* THE ACCOUNT'S STORAGE a fuel run burns from after the bag (`bank`, top level), or null where the server
       does not take its fuel from it (see storageInputs). */
    storage: storageInputs(e),
    /* THE CONSUMABLE BUFF QUEUE (2026-09-13). player_state.buffs, written only
       by hr_apply's buff_apply block from hr_item_buffs + now(). PRESENCE OF
       KEY, not `|| []`: an ABSENT key means this database has no buff column
       (or an older hr_state_of), and `null` is what makes accrual.js pay NOBODY
       instead of guessing. Never a request field: the body carries no buff. */
    buffs: ('buffs' in e) ? e.buffs : null,

    /* ── THE SELF-CONFIGURING SWITCHES ───────────────────────────────────── */
    /* THE CONSUMPTION CARRY (design item E2). `?? null` and NOT `?? {}`: null means the column does not
       exist on this database, and the engine then writes no key hr_apply would refuse. Resolves to null today because `player_state.ammo_carry` does not
       exist yet. */
    ammoCarry: st.ammo_carry ?? null,
    /* THE IN-FLIGHT FIGHT (Phase 0). `?? null` and NOT `?? {}`: with the column
       a settle RESUMES the fight instead of restarting it — without it, any
       monster whose time-to-kill exceeds the span pays zero forever. */
    fight: st.fight ?? null,
    /* THE TWO DEATH ANCHORS the death rows state. Read by hr_state_of
       as its OWN scalars and NOT dug out of the `progress` array, which is
       `limit 1000` with a `progress_truncated` flag: a survival mechanic must
       never answer "you have never died" because a character owns a lot of
       collection rows. Absent ⇒ 0 ⇒ the day's-first-fall grace, which is the
       UNDER-charging direction. */
    deathsTodayBefore: Number(st.deaths_today) || 0,
    deathsLifetimeBefore: Number(st.deaths_lifetime) || 0,
    /* THE HEARTHFIND'S SELF-CONFIGURING SWITCH (Feature Slate 2). hr_state_of
       projects `hearthfind_ready:true` only on a database whose hr_apply
       allowlists the `hearthfind` delta key, so an edge deployed BEFORE the
       migration is inert rather than 409-ing `unknown_delta_key` and costing a
       player their night. The switch is the ENVELOPE, never a deploy flag. */
    /* THE WALL (2027-03-13-gm-tools.sql): a walled hero rolls no find, so the server's Nth-ever counters count only real heroes. */
    hearthfindReady: st.hearthfind_ready === true && e.gm !== true,
    /* A COUNTED RUN'S END, THE SAME KIND OF SWITCH (1026-job-counts.sql): only a database whose `bench_run` section names
       `count` takes an `active_left` beside the engine's `activity: idle` (what the ending run left; 0 = counted out). */
    jobEnds: !!e.bench_run && typeof e.bench_run === 'object' && Object.prototype.hasOwnProperty.call(e.bench_run, 'count'),
    /* THE HERO'S WORK DAY (1059-company-trades.sql, the `work_day` section): the last day it worked, the ms of it, its base day
       and today's bought work. The section is the switch: a database without it has no cap and an hr_apply that would refuse a
       `work_to` key, so the engine then stops nothing early and proposes none (src/core/work-day.js workStateOf: null). */
    workDay: workStateOf(e.work_day),
  };
}

/**
 * Forward a CHAINED caller's character to the engine: exactly
 * `ENGINE_STATE_KEYS`, and only the keys the character actually carries.
 *
 * A key the character does not hold stays ABSENT rather than becoming
 * `undefined`, because several of these inputs are presence-of-key switches
 * (`buffs`) and an offline fixture that
 * never had the column must keep reading as "no column".
 */
export function engineStateOf(char) {
  const c = char || {};
  const out = {};
  for (const k of ENGINE_STATE_KEYS) if (k in c) out[k] = c[k];
  return out;
}
