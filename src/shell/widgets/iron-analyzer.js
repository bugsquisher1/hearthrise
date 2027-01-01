// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-analyzer.js — THE HUNT ANALYZER UNDER ?ui=iron: a see-through panel like Chat and the Tasks list, no frame and no fire
// (owner 2026-12-22 on what stays on screen in a hunt: "it feels like too much"). The numbers, the scopes, the tabs and every write are
// analyzer.js's; this is where they stand:
//
//   whose numbers      the scope presses first (the hero by name, the party), the way to the next Level beside them
//   the headline       XP/h and Profit/h
//   the tabs           Session, Training, Taken, Dealt, Loot; the arrow before them folds the page under them
//   Stamina & Supplies Stamina with its plus, what the hunt has used, and what the hero does after it
//
// It opens on its headline: the next Level, XP/h, Profit/h, the party's XP/h and Stamina. Details shows the rest (the HUD layout's own fold, ../widget-move.js,
// kept per character; owner 2027-01-01: a quieter hunt screen).
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/early.js';
import '../../data/text/late/ironhud.js';
import { text, attr, cls, prop } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole } from '../../render/format.js';
import { analyzerOf, huntOf, partyOf } from '../../session/hunt-sections.js';
import { partyNow } from '../hud-predict.js';
import { foldOpen, setFold } from '../hud-folds.js';
import { foldButtonHtml } from '../widget-move.js';
import { staminaRowHtml, patchStaminaRow, offlineRowHtml, patchOfflineRow } from './iron-stamina.js';
import { levelOf } from '../../session/character-sections.js';
import { nextAbility, nextPlace } from '../next-unlock.js';
import { skillWord } from '../training-words.js';
import { hudSheet } from './iron-hud-sheet.js';

const FOLDS = Object.freeze(['an.page', 'an.stock']);
/* The Loot list has a tab of its own here; the supplies stand with Stamina under the page. */
const TAB_OF = Object.freeze({ loot: 'loot', supplies: 'stock' });
/* This HUD's own words over analyzer.js's rows and heads (owner's language brief 2026-12-22): section.stat, or the section's id. */
const WORDS = Object.freeze({ 'totals.levelXp': t('ironhud.xp'), 'totals.gold': t('ironhud.gold'), 'totals.lootValue': t('ironhud.loot'), 'totals.waste': t('ironhud.cost'), 'totals.balance': t('ironhud.profit'), 'rates.rawLevelXp': t('ironhud.base'),
  bySkill: t('ironhud.by_skill'), byMonster: t('ironhud.taken_by'), takenEl: t('ironhud.taken_type'), byAbility: t('ironhud.dealt_by'), dealtEl: t('ironhud.dealt_type') });
const TAB_TIP = Object.freeze({ taken: t('ironhud.taken'), dealt: t('ironhud.dealt') });
const foldHtml = (key, label, cls2) => '<button type="button" class="hi-an-fold ' + cls2 + '" data-hs-act="an-fold" data-x="' + key + '" aria-expanded="true"' + (label ? '' : ' aria-label="' + t('hud.an_page') + '" title="' + t('hud.an_page') + '"') + '><i aria-hidden="true"></i>' + esc(label) + '</button>';

/** The panel's skeleton from analyzer.js's own parts: { sections, sectionHtml(s, tab), hero, train, tabs }. */
export function ironAnalyzerHtml(ctx, p) {
  hudSheet(ctx.doc);
  const sec = (s) => p.sectionHtml(s, TAB_OF[s.id] || s.tab, WORDS);
  const scope = (id, label) => '<button type="button" class="hi-an-scope" data-hs-act="scope" data-scope="' + id + '" aria-pressed="' + (id === 'hero') + '">' + label + '</button>';
  const tab = ([id, label], i) => '<button type="button" role="tab" class="ha-tab ik-tab" data-hs-act="tab" data-tab="' + id + '" aria-selected="' + (i === 0) + '"' + (TAB_TIP[id] ? ' title="' + TAB_TIP[id] + '" aria-label="' + TAB_TIP[id] + '"' : '') + (id === 'session' || id === 'loot' ? '' : ' data-premium') + '>' + label + '</button>';
  return '<section class="hh-panel ha-analyzer hi-analyzer hi-piece ik" aria-label="' + t('hud.an_title') + '">'
    + '<header class="hh-panel-head" data-hs-wdrag title="' + t('widgets.drag_to_move') + '"><h2 class="hh-panel-title">' + t('hud.an_title') + '</h2></header>'
    + foldButtonHtml(t('hud.an_title')).replace('></button>', '><span>' + t('controls.details') + '</span></button>')
    + '<div class="hh-panel-body"><p class="ha-wait">' + t('ironhud.wait') + '</p><div class="ha-main"><p class="ha-ended" role="status">' + t('hud.an_ended') + '</p>'
    + '<div class="hi-an-top"><span class="ha-scope" role="group" aria-label="' + t('hud.an_scope') + '">' + scope('hero', '') + scope('party', t('hud.an_party')) + '</span>'
    + '<span class="ha-clocks"><span class="hi-an-session"><small>' + t('hud.an_session') + '</small><b data-clock="session"></b></span><span data-premium><small>' + t('hud.an_next_level') + '</small><b data-clock="next"></b></span></span></div>'
    + p.hero.replace('<p class="ha-hero-note">', '<p class="hi-an-party" hidden><small>' + t('ironhud.party_xp') + '</small><b></b></p>$&')
    + '<div class="ha-tabs ik-tabs" role="tablist">' + foldHtml('an.page', '', 'is-page') + p.tabs.concat([['loot', t('hud.an_sec_loot')]]).map(tab).join('') + '</div>'
    + '<div class="ha-scroll">' + p.train + p.sections.filter((s) => s.id !== 'supplies').map(sec).join('') + '</div>'
    + '<div class="hi-an-stock">' + foldHtml('an.stock', t('hud.an_stock'), 'is-stock') + staminaRowHtml()
    + '<div class="hi-an-more">' + p.sections.filter((s) => s.id === 'supplies').map(sec).join('') + '<p class="ha-then" hidden><small>' + t('hud.an_after') + '</small><b></b></p></div>'
    + offlineRowHtml() + ['place', 'ability'].map((k) => '<p class="ha-then hi-an-next" data-next="' + k + '" hidden><small>' + t('early.nu_' + k) + '</small><b></b></p>').join('') + '</div>'
    + '<p class="hs-note ha-more" hidden>' + t('hud.an_more') + '</p></div></div></section>';
}

/** What analyzer.js does not write: the hero's name on its scope press, the folds and Stamina. */
export function patchIronAnalyzer(el, ctx) {
  const panel = el.querySelector('.hi-analyzer'), cs = ctx.character;
  text(panel.querySelector('[data-scope="hero"][data-hs-act]'), huntOf(cs)?.hero?.name || t('hud.an_hero'));
  /* whose rates these are, said on the figures themselves */
  const party = panel.getAttribute('data-scope') === 'party' && panel.classList.contains('has-party');
  if (party) { text(panel.querySelector('[data-hero="xp"] + small'), t('ironhud.party_xp')); text(panel.querySelector('[data-hero-label]'), t('ironhud.party_profit')); } else text(panel.querySelector('[data-hero="xp"] + small'), t('hud.an_hero_xp'));
  /* the hero's figures up: the party's Level XP an hour on a line under them (Tyler 2026-12-25: the party total on screen, with no press) */
  const a = analyzerOf(cs), crew = partyOf(cs), all = !party && a && a.party && a.hero.rated && crew && crew.members.length > 1 ? partyNow(cs, a.party) : null, line = panel.querySelector('.hi-an-party');
  prop(line, 'hidden', !all || !all.rated);
  if (all && all.rated) text(line.querySelector('b'), whole(all.perHour.levelXp));
  for (const key of FOLDS) {
    const open = foldOpen(cs, key);
    attr(panel.querySelector('.hi-an-fold[data-x="' + key + '"]'), 'aria-expanded', String(open));
    cls(panel, 'no-' + key.slice(3), !open);
  }
  const lv = levelOf(cs), h = huntOf(cs), place = nextPlace(lv ? lv.level : null, h && !h.ended ? h.huntId : null), skill = nextAbility(cs);
  for (const [k, row] of [['place', place && (place.ground ? place.name : t('early.nu_place_at', place))], ['ability', skill && t('early.nu_ability_at', { name: skill.name, skill: skillWord(skill.skill), level: skill.level })]]) {
    const p = panel.querySelector('.hi-an-next[data-next="' + k + '"]');
    prop(p, 'hidden', !row); text(p.lastElementChild, row || '');
    if (k === 'place') text(p.firstElementChild, place && place.ground ? t('early.nu_ground', { level: place.level }) : t('early.nu_place'));   // a hunting ground is open before its Levels; the Tower is not
  }
  patchStaminaRow(el, ctx);
  patchOfflineRow(el, ctx);
}

/** Its own presses; true when one was handled (the caller paints again). */
export function actIronAnalyzer(ctx, el, action, btn) {
  if (action !== 'an-fold') return false;
  setFold(ctx.character, btn.getAttribute('data-x'), btn.getAttribute('aria-expanded') !== 'true');
  return true;
}
