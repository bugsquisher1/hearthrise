// Hearthrise: Edge Function `shop-webhook`. The payment company's messages (./relay.js says what guards it).
//   POST /functions/v1/shop-webhook   (verify_jwt = false: the caller has no login; the message's signature is checked in the database)
import { relay } from './relay.js';
import { projectApiKey } from '../bug-report-bridge/api-key.js';

Deno.serve((req: Request) => relay(req, {
  url: (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, ''),
  key: projectApiKey((name: string) => Deno.env.get(name)),
  fetch,
}));
