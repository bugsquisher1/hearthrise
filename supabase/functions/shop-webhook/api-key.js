// The project key this function calls PostgREST with: the platform's publishable key, and no other. The shop never held a legacy key,
// so it has no way back to one (tests/legacy-keys.mjs LK-4). shop-checkout and shop-webhook carry the same file (tests/shop-edge.mjs SE-TWIN).

/** @param {(name: string) => string|undefined} env  @returns {string} '' when the project has no key */
export function projectApiKey(env) {
  let named = null;
  try { named = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || 'null'); } catch { named = null; }
  const key = named && typeof named === 'object' ? named.default : null;
  return typeof key === 'string' && key.startsWith('sb_publishable_') ? key : '';
}
