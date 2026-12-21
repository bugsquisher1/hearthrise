// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/sheet.js — THE CHARACTER TAB: WHO YOU ARE, IN NUMBERS.
//
// The portrait (the hero's own outfit sprite), the name, the role the worn
// weapon gives and the Level with its progress bar (Level comes from kills
// only and is NOT a skill, CORE_MODEL.md §1); the vitals; the combat skills (the
// shared ledger, src/shell/windows/skills.js); the combat numbers the hunt
// engine prices a swing with; the bestiary; the experience bonuses by source.
//
// EVERY NUMBER IS THE SERVER'S (src/session/character-sections.js): the
// combat block is the engine's sheet (the `character_sheet` section, shown
// only while `fresh`); the rest are its other sections. A number the server
// did not send is not drawn: its line is hidden, never a zero or a dash.
// Stats the engine does not have (leech, element protections, a character
// XP bar) have no line at all.
// ════════════════════════════════════════════════════════════════════════
import { HUNT_ROLES } from '../../../data/hunt-roles.js';
import { characterSheetOf, heroVitalsOf, wornTitleOf } from '../../../session/character-sections.js';
import { nameOf, bagCapOf } from '../../../session/item-sections.js';
import { staminaOf } from '../../../session/hunt-sections.js';
import { roleIdOf } from '../../../session/party-sections.js';
import { text, cls, style, attr, prop } from '../../../render/paint.js';
import { whole, hoursMinutes } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { moreHtml } from '../../more.js';
import { combatLedger } from '../skills.js';
import { sheetXpLine } from '../../live-events-view.js';
import { dec } from '../../../data/lang.js';

/* [key, label] of each number line; a line shows only when its value exists. A value is a number and its unit, a genre stat
   line ("Hit chance 69%"); what it is measured against is its tooltip, so no value wraps (UI audit 2026-11-18 #8). */
const VITALS = Object.freeze([['hp', t('sheet.max_health')], ['mana', t('sheet.max_mana')], ['stamina', t('sheet.stamina')]]);
/* ...and the ones a player looks up, not at, behind Details (Tyler 2026-12-19) */
const VITALS_MORE = Object.freeze([['regen', t('sheet.regeneration')], ['speed', t('sheet.speed')], ['cap', t('sheet.bag_space')]]);
const VITAL_TIPS = Object.freeze({ regen: t('sheet.health_and_mana_recovery_every_hero'), speed: t('sheet.walking_speed_in_tiles_a_second'), cap: t('sheet.spaces_in_the_bag') });
const COMBAT = Object.freeze([['damage', t('sheet.damage')], ['accuracy', t('sheet.hit_chance')], ['defence', t('sheet.defense')], ['absorb', t('sheet.absorb')]]);
const COMBAT_MORE = Object.freeze([['crit', t('sheet.critical_chance')], ['dodge', t('sheet.dodge')], ['ward', t('sheet.ward')], ['steady', t('sheet.damage_cut')]]);
/* What each line means and what it is measured against, for its tooltip (ruling K7: Heavy = Absorb, Medium = Dodge, Light = Ward;
   a blow meets them in that order: dodge, absorb, resistances, ward, then health). The engine prices the armor lines against a
   monster of the hero's own Level: a stronger one gets through more. */
const COMBAT_TIPS = Object.freeze({
  accuracy: t('sheet.chance_to_hit_a_target_with_no_armor'),
  defence: t('sheet.monsters_miss_more_source_defense'),
  dodge: t('sheet.chance_a_blow_misses_vs_a_monster_of'),
  absorb: t('sheet.share_of_each_blow_blocked_vs_a'),
  ward: t('sheet.flat_damage_off_each_blow_source_light'),
  steady: t('sheet.share_off_each_blow_applied_last'),
});
const XP_SOURCES = Object.freeze([['perks', t('sheet.home_and_renown')], ['buffs', t('sheet.food_and_drink')], ['combat', t('sheet.combat_skills_only')]]);
/* What Level is, for its tooltip (CORE_MODEL.md §1-2). */
const LEVEL_TIP = t('sheet.level_xp_monster_kills_only_each_level');

/** One line of a list: `r` is [key, label]. @param {readonly any[]} r @param {string} kind @param {any} [tips] */
const lineHtml = ([k, l], kind, tips) => '<div class="hw-cs-line" data-' + kind + '="' + k + '"'
  + (tips && tips[k] ? ' title="' + esc(tips[k]) + '"' : '') + '><dt>' + esc(l) + '</dt><dd></dd></div>';
const signedPct = (f) => (f > 0 ? '+' : '') + dec(Math.round(f * 1000) / 10) + '%';

/** The Character tab's skeleton. */
export function sheetHtml() {
  return '<section class="hw-cs-sheet">'
    + '<header class="hw-cs-who"><canvas class="hw-cs-portrait" width="42" height="45" aria-hidden="true"></canvas>'
    + '<div class="hw-cs-id"><b class="hw-cs-name"></b><span class="hw-cs-role"></span>'
    + '<span class="hw-cs-level" title="' + esc(LEVEL_TIP) + '"><b class="hw-cs-lv"></b>'
    + '<span class="hw-skill-bar" role="meter" aria-label="' + t('sheet.level_progress') + '" aria-valuemin="0" aria-valuemax="100"><i class="hw-skill-fill"></i></span>'
    + '<small class="hw-cs-lvxp"></small></span></div>'
    + '<dl class="hw-cs-vitals">' + VITALS.map((r) => lineHtml(r, 'vital', VITAL_TIPS)).join('') + '</dl></header>'
    + '<div class="hw-cs-cols"><div class="hw-cs-col">' + combatLedger() + '</div>'
    + '<div class="hw-cs-col">'
    + '<h3 class="hw-cs-head">' + t('sheet.combat') + '</h3><dl class="hw-cs-list hw-cs-combat">' + COMBAT.map((r) => lineHtml(r, 'combat', COMBAT_TIPS)).join('') + '</dl>'
    + '<p class="hw-cs-note hw-cs-wait"><span class="hw-cs-wait-t"></span> <button type="button" class="hh-tool is-link hw-cs-retry" data-hs-act="cs-sheet-retry" hidden>' + esc(t('controls.retry')) + '</button></p>'
    + '<h3 class="hw-cs-head hw-cs-bhead">' + t('sheet.bestiary') + '</h3><div class="hw-cs-best"><span class="hw-skill-bar" role="meter" aria-label="' + t('sheet.bestiary_completion') + '" aria-valuemin="0" aria-valuemax="100"><i class="hw-skill-fill"></i></span><small class="hw-cs-btext"></small></div>'
    + moreHtml('<dl class="hw-cs-list">' + COMBAT_MORE.map((r) => lineHtml(r, 'combat', COMBAT_TIPS)).join('') + VITALS_MORE.map((r) => lineHtml(r, 'vital', VITAL_TIPS)).join('') + '</dl>'
    + '<h3 class="hw-cs-head hw-cs-xhead">' + t('sheet.experience_bonuses') + '</h3><dl class="hw-cs-list hw-cs-xp">' + XP_SOURCES.map((r) => lineHtml(r, 'xp')).join('')
    + '<div class="hw-cs-line hw-cs-total"><dt>' + t('sheet.total') + '</dt><dd></dd></div><div class="hw-cs-line" data-xp="event"><dt></dt><dd></dd></div></dl>'
    + '<p class="hw-cs-note hw-cs-xnone">' + t('sheet.none_right_now') + '</p>')
    + '</div></div></section>';
}

/* THE OVERVIEW UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; lane 5 of the UI overhaul, prototype P/screens/p-hero.js).
   Four columns sized for a Medium window at 1366x768 (the window stands above the action bar, so the room is wide, not tall):
   the hero (portrait in its niche, name plate, Level and Experience), the combat skills and the bestiary, then every number as label
   and value rows (CLAUDE.md §11): Combat Statistics, then Vitals and XP Bonuses. Equipment and View Talents stand at the tab row's end
   (index.js), on every tab. Nothing folds: a veteran
   wants the numbers, and the rows fit. The same selectors as sheetHtml(), so patchSheet() paints both; it asks `is-iron` only for
   the few values that read as a row here (Experience, Creatures Slain, the Total). */
export function sheetHtmlIron() {
  const list = (lines, kind, tips) => lines.map((r) => lineHtml(r, kind, tips)).join('');
  return '<section class="hw-cs-sheet is-iron">'
    + '<div class="ics-who">'
    + '<div class="ics-niche"><canvas class="hw-cs-portrait" width="42" height="45" aria-hidden="true"></canvas></div>'
    + '<div class="ics-plate"><b class="hw-cs-name"></b><span class="hw-cs-role"></span></div>'
    + '<div class="hw-cs-level ics-level" title="' + esc(LEVEL_TIP) + '"><b class="hw-cs-lv"></b>'
    + '<span class="hw-skill-bar m-bar thin" role="meter" aria-label="' + t('sheet.level_progress') + '" aria-valuemin="0" aria-valuemax="100"><i class="hw-skill-fill xp"></i></span>'
    + '<span class="ics-row"><span>' + esc(t('sheet.experience')) + '</span><small class="hw-cs-lvxp"></small></span></div>'
    + '</div>'
    + '<div class="ics-col">' + combatLedger()
    + '<h3 class="hw-cs-head hw-cs-bhead">' + t('sheet.bestiary') + '</h3><div class="hw-cs-best"><span class="ics-row"><span>' + esc(t('sheet.creatures_slain')) + '</span><small class="hw-cs-btext"></small></span>'
    + '<span class="hw-skill-bar m-bar thin" role="meter" aria-label="' + t('sheet.bestiary_completion') + '" aria-valuemin="0" aria-valuemax="100"><i class="hw-skill-fill xp"></i></span></div>'
    + '</div>'
    + '<div class="ics-col ics-stats">'
    + '<h3 class="hw-cs-head is-on">' + t('sheet.combat') + '</h3><dl class="hw-cs-list hw-cs-combat">' + list(COMBAT, 'combat', COMBAT_TIPS) + list(COMBAT_MORE, 'combat', COMBAT_TIPS) + '</dl>'
    + '<p class="hw-cs-note hw-cs-wait"><span class="hw-cs-wait-t"></span> <button type="button" class="hh-tool is-link hw-cs-retry" data-hs-act="cs-sheet-retry" hidden>' + esc(t('controls.retry')) + '</button></p>'
    + '</div><div class="ics-col ics-stats">'
    + '<h3 class="hw-cs-head is-on">' + t('sheet.vitals') + '</h3><dl class="hw-cs-list">' + list(VITALS, 'vital', VITAL_TIPS) + list(VITALS_MORE, 'vital', VITAL_TIPS) + '</dl>'
    + '<h3 class="hw-cs-head hw-cs-xhead">' + t('sheet.experience_bonuses') + '</h3><dl class="hw-cs-list hw-cs-xp">' + list(XP_SOURCES, 'xp')
    + '<div class="hw-cs-line" data-xp="event"><dt></dt><dd></dd></div><div class="hw-cs-line hw-cs-total"><dt>' + t('sheet.total') + '</dt><dd></dd></div></dl>'
    + '<p class="hw-cs-note hw-cs-xnone">' + t('sheet.none_right_now') + '</p>'
    + '</div></section>';
}

/* One number line: shown with its words when `v` is a string, hidden when null. */
function line(root, sel, v) {
  const el = root.querySelector(sel);
  cls(el, 'is-on', v !== null);
  text(el.querySelector('dd'), v === null ? '' : v);
}

/**
 * Patch the Character tab from the server's sections. `drawPortrait(canvas)` draws the hero;
 * A fresh sheet draws at once; the opening's ask replaces it (audit 2026-12-07).
 */
export function patchSheet(body, ctx, drawPortrait, failed) {
  const cs = ctx.character;
  const root = body.querySelector('.hw-cs-sheet');
  const iron = root.classList.contains('is-iron');
  const sh = characterSheetOf(cs);
  const c = sh ? sh.combat : null;
  const hv = heroVitalsOf(cs);
  const st = staminaOf(cs);
  const cap = bagCapOf(cs);
  drawPortrait(root.querySelector('.hw-cs-portrait'));
  const worn = wornTitleOf(cs);
  text(root.querySelector('.hw-cs-name'), (nameOf(cs) || '') + (worn ? ' ' + worn : ''));
  const role = (c && c.role) || roleIdOf(cs);
  text(root.querySelector('.hw-cs-role'), role && HUNT_ROLES[role] ? HUNT_ROLES[role].label : '');
  /* Level, max HP and max mana: heroVitalsOf, the one reader the HUD draws them from (r09), so the
     tab and the HUD can never show two numbers. The Level and its two XP marks are the server's own (the envelope's `level` block). */
  const lv = hv.level !== null ? hv : null;
  const lvEl = root.querySelector('.hw-cs-level');
  cls(lvEl, 'is-on', !!lv);
  text(lvEl.querySelector('.hw-cs-lv'), lv ? t('sheet.level_2', { level: lv.level }) : '');
  const lf = lv && lv.xpPct !== null ? lv.xpPct : 0;
  style(lvEl.querySelector('.hw-skill-fill'), 'width', (Math.round(lf * 1000) / 10) + '%');
  attr(lvEl.querySelector('.hw-skill-bar'), 'aria-valuenow', Math.round(lf * 100));
  text(lvEl.querySelector('.hw-cs-lvxp'), !lv ? '' : iron ? whole(lv.into) + ' / ' + whole(lv.need) : t('sheet.xp_to_level', { into: whole(lv.into), need: whole(lv.need), level: lv.level + 1 }));
  if (iron) attr(lvEl, 'title', lv ? LEVEL_TIP + '\n' + t('sheet.xp_to_level', { into: whole(lv.into), need: whole(lv.need), level: lv.level + 1 }) : LEVEL_TIP);
  /* Vitals: max HP and max mana, the engine's regeneration and walk speed, the bag's spaces, the stamina pool. */
  line(root, '[data-vital="hp"]', hv.hpMax !== null ? whole(hv.hpMax) : null);
  line(root, '[data-vital="mana"]', hv.manaMax !== null ? whole(hv.manaMax) : null);
  line(root, '[data-vital="regen"]', c && c.regenPct !== null ? signedPct((c.regenPct - 100) / 100) : null);
  line(root, '[data-vital="speed"]', c && c.moveSpeed !== null ? t('sheet.tiles_s', { math: Math.round(c.moveSpeed / 100) / 10 }) : null);
  line(root, '[data-vital="cap"]', cap !== null ? whole(cap) : null);
  line(root, '[data-vital="stamina"]', st ? hoursMinutes(st.shownMs) : null);
  combatLedger.patch(root, ctx);
  /* The engine's numbers, only while its sheet is fresh. */
  line(root, '[data-combat="damage"]', c && c.damage ? c.damage.min + '–' + c.damage.max : null);
  line(root, '[data-combat="accuracy"]', c && c.accuracyPct !== null ? dec(c.accuracyPct) + '%' : null);
  line(root, '[data-combat="crit"]', c && c.critPct !== null ? dec(c.critPct) + '%' : null);
  line(root, '[data-combat="defence"]', c && c.defence !== null ? whole(c.defence) : null);
  /* The armour's mitigation (ruling K7), the engine's numbers against a monster of this Level (the line's tooltip says so). */
  line(root, '[data-combat="dodge"]', c && c.dodgePct !== null ? dec(c.dodgePct) + '%' : null);
  line(root, '[data-combat="absorb"]', c && c.absorbPct !== null ? dec(c.absorbPct) + '%' : null);
  line(root, '[data-combat="ward"]', c && c.ward !== null ? whole(c.ward) : null);
  line(root, '[data-combat="steady"]', c && c.steadyPct ? dec(c.steadyPct) + '%' : null);
  const wait = root.querySelector('.hw-cs-wait');
  /* an ask that never settled says so, with Retry (QA pass 8: it sat on Loading for good) */
  text(wait.querySelector('.hw-cs-wait-t'), !sh ? '' : c ? '' : failed ? t('heroes.sheet_failed') : t('heroes.sheet_loading'));
  prop(wait.querySelector('.hw-cs-retry'), 'hidden', !(sh && !c && failed));
  cls(wait, 'is-on', !!sh && !c);
  /* The bestiary: distinct monsters slain over the server's roster. */
  const b = sh && sh.bestiary;
  cls(root.querySelector('.hw-cs-bhead'), 'is-on', !!b);
  const best = root.querySelector('.hw-cs-best');
  cls(best, 'is-on', !!b);
  if (b) {
    const f = Math.max(0, Math.min(1, b.slain / b.total));
    style(best.querySelector('.hw-skill-fill'), 'width', (Math.round(f * 1000) / 10) + '%');
    attr(best.querySelector('.hw-skill-bar'), 'aria-valuenow', Math.round(f * 100));
    text(best.querySelector('.hw-cs-btext'), iron ? whole(b.slain) + ' / ' + whole(b.total) : t('sheet.of_creatures_slain', { slain: whole(b.slain), total: whole(b.total) }));
  }
  /* Experience bonuses by source: a source shows only when it adds something. */
  const x = c ? c.xp : null;
  let total = 0, any = false;
  for (const [k] of XP_SOURCES) {
    const f = x && x[k] !== null && x[k] !== 0 ? x[k] : null;
    if (f !== null && k !== 'combat') total += f;
    any = any || f !== null;
    line(root, '[data-xp="' + k + '"]', f !== null ? signedPct(f) : null);
  }
  cls(root.querySelector('.hw-cs-xhead'), 'is-on', !!c);
  /* the new interface's Total is one value: the combat-skill share already has its own row above it */
  line(root, '.hw-cs-total', c && any ? signedPct(total) + (x.combat && !iron ? t('sheet.on_combat_skills', { total: signedPct(total + x.combat) }) : '') : null);
  /* A LIVE EVENT THE SETTLE PAYS (retention dive 2026-11-20: "None right now" under a "+25% Level XP" plate): its own line, the server's
     dial and window (live-events-view.js, the plate's reader), apart from the Total, which sums the skill XP sources above it. */
  const ev = c ? sheetXpLine(cs) : null;
  text(root.querySelector('[data-xp="event"] dt'), ev ? ev.name : '');
  line(root, '[data-xp="event"]', ev ? ev.words : null);
  cls(root.querySelector('.hw-cs-xnone'), 'is-on', !!c && !any && !ev);
}
