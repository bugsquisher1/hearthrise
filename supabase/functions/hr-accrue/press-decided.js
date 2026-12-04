// hr-accrue/press-decided.js (1121, 1123): a keyed press refused before its key was read (the gate, the settle, hunt_open), or
// rate_limited, asks once whether the key was decided. A refusal from the RPC holding the key is fresh: it asks nothing.
export const DECIDED_SQL = 'select public.hr_press_decided($1::uuid, $2::int, $3::uuid, $4::text) as said';

/* o { exec, user, slot, verb, intentId }; press { name (absent: refused on shape), receipt, field }; run(exec) runs the verb on an
   exec that takes a statement binding the key for the key read */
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
