// ════════════════════════════════════════════════════════════════════════
// src/session/weapon-glow-intents.js — A HERO'S WEAPON GLOW: THE TWO PRESSES (lane/gl3-glow-client; 1101-weapon-glow.sql).
//
//   buyWeaponGlow(account, cs, tier, priceSeen)  ONE hr_weapon_glow_buy(p_slot, p_tier, p_price, p_idem): the hero's next tier at the
//       price the player SAW (the server's quote). The server re-quotes under its locks and refuses rather than charge another sum
//       (quote_changed, glow_out_of_order, glow_owned, insufficient_gold). On ok the answer IS this hero's envelope (rule 11), taken as the
//       character; the purse is the account's, so its other open heroes are re-read.
//   pickWeaponGlow(account, cs, tier | null)     ONE hr_weapon_glow_pick(p_slot, p_tier): show an owned tier, or none. Moves no value;
//       the answer is the envelope.
// A refusal the server answered re-reads this hero once (quoted-ask.js), so the screen is the server's again. Each names its verb
// (`weapon_glow_buy`, `weapon_glow_pick`: src/data/refusal-words.js).
// ════════════════════════════════════════════════════════════════════════
import { askVia } from './intent-ledger.js';
import { afterRefusal } from './quoted-ask.js';
import { refusalOf } from './refusal.js';
import { newIdem } from './catch-up.js';
import { glowKeyOf } from '../data/outfits.js';

const usable = (account, cs) => !!account && !!account.server && typeof account.server.rpc === 'function'
  && !!cs && cs.status !== 'closed' && Number.isInteger(cs.slot);

function rereadOthers(account, cs) {
  const all = account && typeof account.characters === 'function' ? account.characters() : [];
  return Promise.all(all.filter((o) => o !== cs && o && o.status !== 'closed' && typeof o.load === 'function').map((o) => o.load()));
}

/* one press: the answer's envelope is the character on ok; a refusal the server answered re-reads the hero once */
function press(account, cs, verb, rpc, args, others) {
  return askVia(cs, verb, async () => {
    const ans = await account.server.rpc(rpc, args);
    const b = ans && ans.body && typeof ans.body === 'object' ? ans.body : {};
    if (ans && ans.ok && b.ok === true) {
      if (cs.status !== 'closed' && typeof cs.load === 'function') await cs.load(b);
      if (others) await rereadOthers(account, cs);
      return { ok: true, body: b };
    }
    const r = refusalOf(ans || {});
    await afterRefusal(cs, ans || {});
    return { ...r, verb: r.verb || verb };
  });
}

/** Buy tier `tier` at `priceSeen` gold. Resolves { ok: true, tier, gold } or the refusal { ok: false, error, verb, ... }. */
export async function buyWeaponGlow(account, cs, tier, priceSeen) {
  const verb = 'weapon_glow_buy';
  if (!usable(account, cs) || !glowKeyOf(tier) || !Number.isSafeInteger(priceSeen) || priceSeen < 1) return { ok: false, error: 'bad_intent', verb };
  const r = await press(account, cs, verb, 'hr_weapon_glow_buy', { p_slot: cs.slot, p_tier: tier, p_price: priceSeen, p_idem: newIdem() }, true);
  if (!r.ok) return r;
  const c = r.body.charged && typeof r.body.charged === 'object' ? r.body.charged : {};
  return { ok: true, tier, gold: Number.isSafeInteger(c.gold) ? c.gold : priceSeen };
}

/** Show owned tier `tier`, or none with null. Resolves { ok: true, tier } or the refusal. */
export async function pickWeaponGlow(account, cs, tier) {
  const verb = 'weapon_glow_pick';
  if (!usable(account, cs) || (tier !== null && !glowKeyOf(tier))) return { ok: false, error: 'bad_intent', verb };
  const r = await press(account, cs, verb, 'hr_weapon_glow_pick', { p_slot: cs.slot, p_tier: tier }, false);
  return r.ok ? { ok: true, tier } : r;
}
