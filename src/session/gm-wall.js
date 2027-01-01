// ════════════════════════════════════════════════════════════════════════
// src/session/gm-wall.js — A GAME MASTER'S PAGE DOESN'T ASK WHAT THE SERVER REFUSES IT.
//
// A Game Master's account is walled (2027-03-13-gm-tools.sql: hr_gm_wall_allow names what it may ask), yet every page load asked five things of
// it unprompted, and the server refused and logged each (2026-12-31). behindWall(server) is under the account's own link: once an answer says the
// account is a Game Master's, those five are answered here with the server's own refusal, and nothing is sent.
// It stands inside the line of full reads (one-load.js), never around it: an answer held a moment past its turn there had a hero read twice (OL-7).
// The wall itself is the server's. A name left off this list is only asked and refused as before; tests/gm-tools.mjs GM-DOOR holds each name to it.
// ════════════════════════════════════════════════════════════════════════

/** What the page asks by itself that the wall refuses: the coach, offers, the clan's roster, the hunt log, the first word on opening Rares. */
export const UNASKED = Object.freeze(['hr_account_coach', 'hr_offer_view', 'hr_clan_roster', 'hr_hunt_log', 'hr_piece_auto_open']);
const isGm = (h) => !!h && h.gm === true;

/** `server` (createServerLink) for one login. Everything but those five, once the account is known, passes straight through. */
export function behindWall(server) {
  if (!server) return server;
  let walled = false;
  const rpc = async (name, args, opt) => {
    if (walled && UNASKED.includes(name)) return { ok: false, status: 403, body: { code: 'hr_gm_walled' }, closed: false, error: 'gm_walled' };
    const ans = await server.rpc(name, args, opt), b = ans && ans.ok ? ans.body : null;
    if (b && (isGm(b) || (b.heroes && Object.values(b.heroes).some(isGm)))) walled = true;
    return ans;
  };
  return Object.create(server, { rpc: { value: rpc } });
}
