// ════════════════════════════════════════════════════════════════════════
// tests/_art-without.mjs — THE SHIPPED ATLAS MANIFESTS WITH ONE CLIP'S FACINGS TAKEN OUT.
//
// A fallback the art no longer exercises is proved on a copy of the manifests with the art gone, never on the hope that
// some shipped sprite still lacks it: the recoil where no flinch is near (clip-hook.js H2) lost its last real case when
// lane/art-gen-1210b drew the rat's north flinch (hunt-scene SC-15, hunt-clips HC-1 and HC-2 read it here since).
// ════════════════════════════════════════════════════════════════════════

/** The manifests (set -> manifest) with sprite `id`'s clip `anim` drawn on none of `faces`; the input is never changed. */
export function withoutFacings(manifests, id, anim, faces) {
  const out = {};
  for (const [set, m] of Object.entries(manifests)) {
    const s = m.sprites && m.sprites[id];
    if (!s || !s.anims || !s.anims[anim]) { out[set] = m; continue; }
    const dirs = Object.fromEntries(Object.entries(s.anims[anim].dirs).filter(([f]) => !faces.includes(f)));
    const clip = Object.assign({}, s.anims[anim], { dirs });
    const sprite = Object.assign({}, s, { anims: Object.assign({}, s.anims, { [anim]: clip }) });
    out[set] = Object.assign({}, m, { sprites: Object.assign({}, m.sprites, { [id]: sprite }) });
  }
  return out;
}
