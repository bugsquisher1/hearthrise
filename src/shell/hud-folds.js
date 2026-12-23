// ════════════════════════════════════════════════════════════════════════
// src/shell/hud-folds.js — WHICH SECONDARY HUD ROWS STAND OPEN (Tyler 2026-12-06).
//
// "A lot of small text competing for attention": each hunt panel leads with one
// hero line (the analyzer's XP and profit an hour, the party's bars) and its
// secondary rows start folded. A press opens or folds one, and the pick is kept
// per character in the display residue `hudFolds` ("panel.part" -> open), so it
// holds across reloads. Display only: nothing gates or spends on it.
// ════════════════════════════════════════════════════════════════════════

/* Each part's default: open (true) or folded (false). A key not here is open. */
export const FOLD_DEFAULTS = Object.freeze({
  'an.totals': false,    // the analyzer's Session totals
  'an.rates': false,     // ...its Per hour rows
  'an.supplies': false,  // ...Supplies used
  'an.loot': false,      // ...Loot collected
  'pp.stats': false,     // the Party panel's DPS and HPS (the new cards open with them in a hunt: party-panel.js)
  'pp.manage': false,    // ...the party's own controls under the new cards
  'hb.second': false,    // the new action bar's second row of ten
  'hb.controls': false,  // ...its combat controls
  'an.page': true,       // the new Analyzer's page under its tabs
  'an.stock': false,     // ...what the hunt used, under Stamina
  'hb.pct': false,       // ...health and mana as a share instead of numbers
});

const savedOf = (cs) => (cs && cs.record && cs.record.residue && cs.record.residue.hudFolds) || null;

/** Whether a part stands open: the player's pick, else its default (`or`: the one for this screen). Pure. */
export function foldOpen(cs, key, or) {
  const saved = savedOf(cs);
  if (saved && typeof saved[key] === 'boolean') return saved[key];
  if (or) return true;
  return Object.prototype.hasOwnProperty.call(FOLD_DEFAULTS, key) ? FOLD_DEFAULTS[key] : true;
}

/** Keep a press: the residue's value with one part set (a fresh object), put through CharacterSession.setResidue. */
export function setFold(cs, key, open) {
  const next = Object.assign({}, savedOf(cs), { [key]: !!open });
  if (cs && typeof cs.setResidue === 'function') cs.setResidue('hudFolds', next);
  return next;
}
