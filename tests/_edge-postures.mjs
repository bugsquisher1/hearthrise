// tests/_edge-postures.mjs — THE EDGE FUNCTIONS THAT ARE NOT "A SIGNED-IN PLAYER, REFUSED AT THE GATEWAY", each by name with its reason.
// Read by tests/edge-jwt-gate.mjs (the deployed functions) and tests/accrual-engine.mjs deployGuard (supabase/config.toml).

/** OPEN AT THE GATEWAY, on purpose: name -> { why, refuses(answer): its own body refused a call that holds no signed message }. One, and no
    more: any other function set verify_jwt = false stays red in both guards. */
export const OPEN = new Map([
  ['shop-webhook', {
    why: 'the payment company has no Supabase login. Every message is checked in the database against an HMAC signature over its exact bytes '
      + '(2141-paid-shop.sql hr_shop_signed, tests/paid-shop.mjs PS-FORGE) and a call with no signature is refused before its body is read (relay.js, tests/shop-edge.mjs)',
    refuses: (r) => r.status === 400 && /^\s*\{"ok":false\}\s*$/.test(r.text),
  }],
]);

/** STAGED: built and closed, not deployed. A 404 is right for these alone; one that answers is held to its posture like any other. Take a name out
    of here in the commit that deploys it. */
export const STAGED = new Set(['shop-checkout', 'shop-webhook']);
