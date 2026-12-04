// ============================================================================
// supabase/functions/hr-accrue/press-decided.js — A PRESS ALREADY DECIDED ANSWERS ITS DECISION (1121-press-key-first.sql).
//
// A keyed press whose answer was lost is sent again under its key (src/session/press-keys.js). The resend can meet a refusal
// before anything reads the key (the gate, the settle, hunt_open): it asks once, then, whether its key was decided for this hero
// and this request, and the decision is the answer.
//
// IT ASKS ONLY WHEN THE KEY WAS NEVER READ. The RPC a press's key is bound to (hr_apply, hr_unlock_buy, hr_market_*) reads the key
// before any refusal of its own but a budget, and answers a decided key itself. So a refusal from that statement is fresh and asks
// nothing (one statement fewer, and the refusal keeps its own words); a press refused before that statement, or rate_limited
// anywhere (every budget is spent before a key is read), asks. The RPC is known by the key among its binds: no other statement a
// verb runs carries the press's key (a settle's is its own, intentIdFor).
//
// PURE ESM behind the injected `exec`. No Deno, no fetch, no globals.
// ============================================================================

export const DECIDED_SQL = 'select public.hr_press_decided($1::uuid, $2::int, $3::uuid, $4::text) as said';

/**
 * @param o      { exec, user, slot, verb, intentId }
 * @param press  { name: the request's journal name (absent: refused on shape), receipt, field: the decision's own object }
 * @param run    (exec) => the verb's { status, body }, run on an exec that notes whether a statement carried the key
 */
export async function decidedFirst(o, press, run) {
  let keyRead = false;
  const out = await run((sql, args) => {
    if (o.intentId && Array.isArray(args) && args.includes(o.intentId)) keyRead = true;
    return o.exec(sql, args);
  });
  if ((out.status !== 409 && out.status !== 429) || !press.name || !o.intentId) return out;
  if (keyRead && out.status !== 429) return out;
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
