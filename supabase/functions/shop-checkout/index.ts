// Hearthrise: Edge Function `shop-checkout`. A signed-in player's order, then its payment page (./checkout.js).
//   POST /functions/v1/shop-checkout   (verify_jwt = true)   { product, cents, agree, idem } -> { ok, url, order } or the refusal
// Its payment keys are Edge secrets, SHOP_PAY_KEY_TEST and SHOP_PAY_KEY_LIVE: never in the repository, an answer or a log line.
import { checkout } from './checkout.js';
import { withCors } from '../hr-accrue/cors.js';
import { projectApiKey } from '../bug-report-bridge/api-key.js';
import { readText } from '../shop-webhook/relay.js';

Deno.serve(withCors(async (req: Request): Promise<Response> => {
  const say = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  if (req.method !== 'POST') return say(405, { ok: false, error: 'method_not_allowed' });
  let body = null;
  try { body = JSON.parse((await readText(req, 2048)) || ''); } catch { return say(400, { ok: false, error: 'bad_item' }); }
  const out = await checkout({ auth: req.headers.get('authorization') || '', body }, {
    url: (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, ''),
    key: projectApiKey((name: string) => Deno.env.get(name)),
    payKey: (mode: string) => Deno.env.get(mode === 'live' ? 'SHOP_PAY_KEY_LIVE' : 'SHOP_PAY_KEY_TEST'),
    fetch,
  });
  return say(out.status, out.body);
}));
