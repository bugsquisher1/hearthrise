// ════════════════════════════════════════════════════════════════════════
// tests/_boot-answer.mjs — hr_boot's ANSWER, BUILT FROM A STUB SERVER'S OWN hr_load ANSWERS.
//
// Not a guard: the client's stub servers import it (tests/session-core.mjs and the page runners). The page's start read is ONE
// hr_boot (supabase/migrations/1183-boot-one-read.sql): { ok, now, hero_slots, account, heroes: { "<slot>": <hr_load's answer> },
// seeded: { "<slot>": version }, social? }. A stub that already answers hr_load a slot answers the start read with this, so its
// heroes read exactly as before; `seeded` names the asked heroes (p_slots) that hold a hero, at the version their answer carries,
// as the server seeds them; `social` is the snapshot the stub hands (none by default: the page then reads its own social side).
// mutant-anchors: none — a helper, not a guard
// ════════════════════════════════════════════════════════════════════════

/**
 * @param {{ p_slots?: number[], p_view?: number|null, p_roster?: boolean }} args  the hr_boot call
 * @param {(slot: number) => any} loadOf  the stub's hr_load answer BODY for a slot (an envelope, or { ok:false, error })
 * @param {{ heroSlots?: number[], seed?: boolean, social?: object, now?: string }} [o]
 */
export function bootAnswer(args, loadOf, o = {}) {
  const asked = Array.isArray(args && args.p_slots) ? args.p_slots.filter((s) => Number.isInteger(s)) : [];
  const first = loadOf(0) || {};
  const heroSlots = Array.isArray(o.heroSlots) ? o.heroSlots : Array.isArray(first.hero_slots) ? first.hero_slots : [0];
  const slots = Array.from(new Set([...(args && args.p_roster === false ? [] : heroSlots), ...asked])).sort((a, b) => a - b);
  const heroes = {}, seeded = {};
  for (const s of slots) {
    const b = (s === 0 ? first : loadOf(s)) || { ok: false, error: 'no_character', slot: s };
    heroes[s] = b;
    if (o.seed !== false && asked.includes(s) && b.ok === true && Number.isSafeInteger(b.version)) seeded[s] = b.version;
  }
  return Object.assign({ ok: true, now: o.now || first.now || new Date().toISOString(), hero_slots: heroSlots,
    account: first.account || null, heroes, seeded }, o.social && args && Number.isInteger(args.p_view) ? { social: o.social } : {});
}
