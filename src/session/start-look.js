// ════════════════════════════════════════════════════════════════════════
// src/session/start-look.js — THE LOOK A NEW HERO WAS MADE IN (hunt-outfits.js STARTER_LOOKS). The hero is the server's before this is asked, in its
// weapon's own outfit; the pick is then the one free verb every Outfit tab sends, hr_outfit_set, before the hero is first opened. A lost answer is asked
// for once more under the same key. A refusal costs the player nothing: the hero stands in its weapon's outfit, and the Outfit tab has the rest.
//
//   wearLook(server, slot, outfit)   true once the server wears it
// ════════════════════════════════════════════════════════════════════════
const OUTFIT = /^[a-z][a-z0-9_]{0,47}$/;

export async function wearLook(server, slot, outfit) {
  if (typeof outfit !== 'string' || !OUTFIT.test(outfit)) return false;
  const ask = { p_slot: slot, p_outfit: outfit, p_colors: {}, p_idem: globalThis.crypto.randomUUID() };
  for (let go = 0; go < 2; go++) {
    const ans = await server.rpc('hr_outfit_set', ask);
    if (ans && ans.body) return ans.ok === true && ans.body.ok === true;
  }
  return false;
}
