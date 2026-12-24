// supabase/functions/steam-sign-in/index.ts — the I/O shell of Steam sign-in. The contract and every decision are ./door.js.
//
// Edge Functions never write tables (CLAUDE.md §5): the connection is hr-accrue's (HR_ENGINE_DB_URL, the transaction pooler on port 6543,
// a role that can only become hr_engine), and hr_engine can only ask hr_steam_door and hr_steam_sign_in (2520-steam-sign-in.sql).
// Secrets: STEAM_WEB_API_KEY, the publisher key from Steamworks. Unset, every call past the switch is refused in plain words.
import postgres from 'npm:postgres@3.4.5';
import { createSteamDoor } from './door.js';

const DB_URL = Deno.env.get('HR_ENGINE_DB_URL') ?? '';
const sql = /:6543(\/|\?|$)/.test(DB_URL)
  ? postgres(DB_URL, { max: 1, prepare: false, fetch_types: false, idle_timeout: 20, connect_timeout: 10, onnotice: () => {} })
  : null;

async function ask(query: (tx: any) => Promise<Array<{ r: unknown }>>): Promise<unknown> {
  if (!sql) return { ok: false, error: 'not_configured' };
  return await sql.begin(async (tx: any) => {
    await tx`set local role hr_engine`;
    return (await query(tx))[0].r;
  });
}

Deno.serve(createSteamDoor({
  env: (name: string) => Deno.env.get(name),
  fetch,
  db: {
    door: (ip: string, app: string, op: string) => ask((tx) => tx`select public.hr_steam_door(${ip}, ${app}, ${op}) as r`),
    decide: (op: string, steamId: string, ticketHash: string, ip: string, userId: string | null, vac: boolean, app: string) =>
      ask((tx) => tx`select public.hr_steam_sign_in(${op}, ${steamId}, ${ticketHash}, ${ip}, ${userId}::uuid, ${vac}::boolean, ${app}) as r`),
  },
}));
