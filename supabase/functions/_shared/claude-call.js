// supabase/functions/_shared/claude-call.js: THE ONE DOOR TO THE CLAUDE API. Every feature that asks Claude anything goes through callClaude.
//
// WHAT IT PROMISES
//   * It never throws. No key, a cap reached, no credit left, a slow or odd answer: { ok: false, reason }, and the game goes on without it.
//   * Nothing is sent before the database has set the call's dearest cost aside (hr_ai_reserve, 2180-claude-spend.sql).
//   * The model is given text and answers one JSON object of the caller's schema. It has no tools and nothing to act with.
//   * The key is read from the Edge secret ANTHROPIC_API_KEY. It is never logged, answered or put in an error.
// THE CALLER still checks the answer: a schema holds the shape, not lengths, counts or truth, and `input` may hold orders written by a stranger.
//
// One POST by fetch, not the SDK: this file is also bundled into the hunting engine, which starts cold for players, and no retry is wanted (a
// second try is a second cost).
//
// reasons: no_key · off, cap_day, cap_month, cap_total, calls_day, model, size (the database's) · db · no_credit · bad_key · busy · down ·
//          refused_request · timeout · refusal · too_long · bad_answer

const URL_MESSAGES = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2026-10-21';
/* What the API adds to a prompt for a schema, on top of the bytes sent. A token is never less than a byte, so bytes bound the prompt. */
const PROMPT_EXTRA = 2000;

const defaultEnv = (name) => (typeof Deno !== 'undefined' ? Deno.env.get(name) : undefined);

/* The two calls as this module wants them. `sql` runs each statement as hr_engine (bug-digest/digest.js asEngine). */
export function spendDoors(sql) {
  return {
    reserve: async (feature, model, inMax, outMax) => {
      const rows = await sql.unsafe('select public.hr_ai_reserve($1::text, $2::text, $3::int, $4::int) as r', [feature, model, inMax, outMax]);
      return rows[0].r;
    },
    settle: async (call, status, inTokens, outTokens, reason) => {
      await sql.unsafe('select public.hr_ai_settle($1::bigint, $2::text, $3::int, $4::int, $5::text)', [call, status, inTokens, outTokens, reason]);
    },
  };
}

/* Why the API would not start. None of these is billed. */
function refusedReason(status, text) {
  if (status === 402 || /credit balance|billing/i.test(text)) return 'no_credit';
  if (status === 401 || status === 403) return 'bad_key';
  if (status === 429) return 'busy';
  return status >= 500 ? 'down' : 'refused_request';
}

const count = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null);
function tokensOf(usage) {
  const u = usage && typeof usage === 'object' ? usage : {};
  const plain = count(u.input_tokens), out = count(u.output_tokens);
  if (plain === null || out === null) return { in: null, out: null };
  return { in: plain + (count(u.cache_creation_input_tokens) || 0) + (count(u.cache_read_input_tokens) || 0), out };
}

function answerOf(message) {
  const stop = message && message.stop_reason;
  if (stop === 'refusal') return { reason: 'refusal' };
  if (stop === 'max_tokens' || stop === 'model_context_window_exceeded') return { reason: 'too_long' };
  if (stop !== 'end_turn' || !Array.isArray(message.content)) return { reason: 'bad_answer' };
  const text = message.content.filter((b) => b && b.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('');
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data) ? { data } : { reason: 'bad_answer' };
  } catch { return { reason: 'bad_answer' }; }
}

/**
 * @param feature   its row in hr_ai_features   @param model  a row in hr_ai_models
 * @param system    the instructions            @param input  the text to read, one user message
 * @param schema    JSON Schema of the answer; objects need additionalProperties: false
 * @param maxTokens the most it may write, thinking included
 * @param reserve,settle  spendDoors(sql)
 */
export async function callClaude({ feature, model, system, input, schema, maxTokens, timeoutMs = 60000, effort = 'low', reserve, settle, fetchImpl = fetch, env = defaultEnv }) {
  const key = String(env('ANTHROPIC_API_KEY') || '').trim();
  if (!key) return { ok: false, reason: 'no_key' };
  const body = JSON.stringify({
    model, max_tokens: maxTokens, system,
    messages: [{ role: 'user', content: input }],
    output_config: { effort, format: { type: 'json_schema', schema } },
  });

  let held;
  try { held = await reserve(feature, model, new TextEncoder().encode(body).byteLength + PROMPT_EXTRA, maxTokens); } catch { return { ok: false, reason: 'db' }; }
  if (!held || held.ok !== true) return { ok: false, reason: (held && held.error) || 'db' };
  const call = held.call;
  /* A report that fails leaves the whole amount counted as spent: the safe side. */
  const report = async (status, tokens, reason) => { try { await settle(call, status, tokens.in, tokens.out, reason); } catch { /* counted whole */ } };
  const none = { in: null, out: null };

  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeoutMs);
  let message;
  try {
    const res = await fetchImpl(URL_MESSAGES, {
      method: 'POST', redirect: 'error', signal: stop.signal, body,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': API_VERSION },
    });
    if (!res.ok) {
      const reason = refusedReason(res.status, (await res.text().catch(() => '')).slice(0, 2000));
      await report('free', { in: 0, out: 0 }, reason);
      return { ok: false, reason, call };
    }
    message = await res.json();
  } catch {
    const reason = stop.signal.aborted ? 'timeout' : 'down';
    await report('lost', none, reason);
    return { ok: false, reason, call };
  } finally { clearTimeout(timer); }

  const usage = tokensOf(message && message.usage);
  const answer = answerOf(message);
  await report(answer.data ? 'ok' : 'failed', usage, answer.reason || 'ok');
  return answer.data ? { ok: true, data: answer.data, usage, call } : { ok: false, reason: answer.reason, call };
}
