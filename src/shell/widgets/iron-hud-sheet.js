// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-hud-sheet.js — THE NEW HUD'S OWN STYLESHEET (src/styles/iron-hud.css), asked for by the first HUD piece drawn
// under ?ui=iron and by nothing else, at this module's own release stamp: a player with the switch off downloads none of it. Its rules are
// scoped to the switch like iron.css's, so it stays in the page harmlessly when a phone's width turns the skin off. iron.css keeps the
// pieces hidden until it is read (.hi-bar and its kin), so no unstyled HUD is ever seen.
// ════════════════════════════════════════════════════════════════════════
const HUD_SHEET = new URL('../../styles/iron-hud.css', import.meta.url).href + new URL(import.meta.url).search;

/** Ask `doc` for the HUD's stylesheet, once. */
export function hudSheet(doc) {
  if (!doc || !doc.head || doc.querySelector('link[data-ui-sheet="iron-hud"]')) return;
  const link = doc.createElement('link');
  link.rel = 'stylesheet'; link.href = HUD_SHEET; link.setAttribute('data-ui-sheet', 'iron-hud');
  doc.head.appendChild(link);
}
