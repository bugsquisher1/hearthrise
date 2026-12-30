// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/bits.js — THE SMALL PARTS EVERY HUNT PANEL SHARES.
//
// A gauge (built once, patched by width and text), an item icon (the pixel set,
// derived from the id; a glyph when the id is not an item), an item's name, and
// the frame every hunt panel sits in (title, minimise). Display only.
// ════════════════════════════════════════════════════════════════════════
import { ITEMS } from '../../data/items.js';
import { RUNE_FAMILIES } from '../../data/runes.js';
import { DRINK_ITEMS } from '../../data/drinks.js';
import { MONSTERS } from '../../data/monsters.js';
import { SKILLS_DEF } from '../../data/skills.js';
import { TRADES } from '../../data/trades.js';
import { PIXEL_DIR, ABILITY_DIR, ABILITY_ART, SUPPLY_DIR, SUPPLY_ART_AHEAD, FACTION_DIR, FACTION_ART, SIGN_DIR, SIGN_OF } from '../../data/item-art.js';
import { BASIC_INDEX } from '../../data/supply-basics.js';
import { SIGNATURES } from '../../data/signatures.js';
import { ROLE_GLYPH } from '../../data/hunt-hud.js';
import { manyName } from '../../data/plurals.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { text, style, attr } from '../../render/paint.js';
import { t, hasText } from '../../render/player-text.js';
import { uiIron } from '../../render/ui-skin.js';
import { sourceName } from '../../render/source-names.js';
import { itemIdOf, standingOf } from '../item-standing.js';

/** An inline SVG for a window.HR_GLYPHS key, or '' when the glyph is missing. (Here, under every panel part; the
    icon row re-exports it, src/shell/launcher.js, so a coach import of these parts is never a cycle.) */
export function glyphSvg(glyphs, key, cls) {
  const d = glyphs && glyphs[key];
  return d ? '<svg class="' + (cls || 'hs-glyph') + '" viewBox="0 0 512 512" aria-hidden="true" focusable="false"><path d="' + esc(d) + '"/></svg>' : '';
}

/** A row's 32 px mark: the drawn sign of a glyph key (item-art.js SIGN_OF), or the glyph itself for a key with none. */
export function signHtml(glyphs, key) {
  return SIGN_OF[key] ? '<img src="' + SIGN_DIR + SIGN_OF[key] + '.png" alt="" width="32" height="32" decoding="async">' : glyphSvg(glyphs, key);
}

/** A gauge's skeleton: kind is hp | mana | stamina | xp. */
export function gaugeHtml(kind, label) {
  return '<span class="hh-gauge is-' + kind + '" role="meter" aria-label="' + esc(label) + '" aria-valuemin="0">'
    + '<i class="hh-gauge-fill"></i><em class="hh-gauge-text"></em></span>';
}

/** Patch a gauge to cur/max with its readout; an unknown value empties it and reads a dash. */
export function patchGauge(el, cur, max, readout) {
  if (!el) return;
  const known = Number.isFinite(cur) && Number.isFinite(max) && max > 0;
  const f = known ? Math.max(0, Math.min(1, cur / max)) : 0;
  style(el.firstElementChild, 'width', (Math.round(f * 1000) / 10) + '%');
  text(el.lastElementChild, readout);
  attr(el, 'aria-valuenow', known ? Math.round(cur) : null);
  attr(el, 'aria-valuemax', known ? Math.round(max) : null);
}

const spelled = (id) => { const s = String(id).replace(/_/g, ' '); return s.charAt(0).toUpperCase() + s.slice(1); };

/** An item's player-facing name (the catalogue's, a Signature's own: "Barrow Knight's Blade", never "Barrow knights blade"), or the id
    spelled out. */
export function itemName(id) {
  const it = ITEMS[id] || DRINK_ITEMS[id] || BASIC_INDEX[id];
  if (it && it.n) return it.n;
  return Object.hasOwn(SIGNATURES, id) ? SIGNATURES[id].name : spelled(id);
}

/** Item `id`'s name beside a count of `n`: "1 Bone", "2,530 Bones" (live v0.2.135 read "with 1 Bones").
    An item named in the plural carries its one-form as text row item.one_<id>; one named for one takes its plural beside any other count
    (QA pass 10: "2 Blank Rune", pass 11: "2 Bronze Bar", "5 Mudlark Hook"): src/data/plurals.js manyName. */
export function itemNameFor(id, n) {
  if (n === 1 && hasText('item.one_' + id)) return t('item.one_' + id);
  return n === 1 || n === undefined ? itemName(id) : manyName(itemName(id), n);
}

/* A RUNE SPELL spends any tier of its family (src/data/runes.js; src/core/hunt/abilities.js runeFor), so the screen
   names the FAMILY, never the one tier its row keys: "Fire rune", "12 Fire runes". */
const familyOf = (id) => (ITEMS[id] && RUNE_FAMILIES[ITEMS[id].family] ? ITEMS[id].family : null);
/** The family words of rune item `id` for `n` runes ("Fire rune" / "Fire runes"); a non-rune's item name. */
export function runeWords(id, n) {
  const f = familyOf(id);
  return f ? t('widgets.runes', { count: n, label: RUNE_FAMILIES[f].label }) : itemName(id);
}

/** A monster's name from the bestiary rows. */
export function monsterName(id) { return (MONSTERS[id] && MONSTERS[id].name) || spelled(id); }
/** "Killed by Sump Slime", the caller's own line `key`; under ?ui=iron "Slain by Sump Slime", the word of its death card, Chat and report (H144). */
export const slainBy = (id, key) => t(typeof document !== 'undefined' && uiIron(document) ? 'death.slain_short' : key, { monster: monsterName(id) });

/** An ability's name ('basic' is the weapon's basic attack): any source a hunt event names (a move, a monster's spell, a status, an
    engine piece, a Roads reaction: src/render/source-names.js). */
export function abilityName(id) { return id === 'basic' ? t('widgets.basic_attack') : sourceName(id); }

/** A skill's name (Melee, Defense…) from the skill rows. */
export function skillName(id) { return (SKILLS_DEF[id] && SKILLS_DEF[id].name) || (Object.hasOwn(TRADES, id) && TRADES[id].name) || spelled(id); }

/** An element or damage type, as a word. */
export function elementName(id) { return hasText('monster.el_' + id) ? t('monster.el_' + id) : spelled(id); }

/** True for a shop basic supply id (or one whose icon is drawn ahead of its row): its icon is under SUPPLY_DIR. */
const hasSupplyArt = (id) => Boolean(BASIC_INDEX[id]) || SUPPLY_ART_AHEAD.includes(id);

/** An item's 32 px pixel icon at x2 (a shop basic supply's, from its own folder), or the glyph `fallback` when the id is neither. */
export function itemIconHtml(glyphs, item, fallback) {
  /* `item` is an item id or a piece (src/shell/item-standing.js): a Rare, Very Rare or Signature piece is drawn inside its STANDOUT
     FRAME, the one frame every surface shows (hunt.css .hh-std, pixel art from tools/make-ui-steel-art.mjs, under the icon and one
     art px outside it, so no well changes size). A surface never draws its own. */
  const id = itemIdOf(item);
  const std = standingOf(item);
  /* a Signature piece draws its own icon (every Signature has one under PIXEL_DIR, item-art.js ITEM_ART_AHEAD); it has no ITEMS row, and
     read as a plain id it fell to the chest glyph (lane/sig-flame visual gate: the Barrow Knight's Blade in the Rares strip) */
  const src = ITEMS[id] || Object.hasOwn(SIGNATURES, id) || id === 'hearth_mold' ? PIXEL_DIR + id + '.png' : hasSupplyArt(id) ? SUPPLY_DIR + id + '.png' : null;
  const glyph = () => glyphSvg(glyphs, fallback || (DRINK_ITEMS[id] ? 'uiPotion' : 'uiChest'));
  if (std) return '<span class="hh-icon hh-std is-' + std + (src ? '' : ' is-glyph') + '" data-std="' + std + '">'
    + (src ? '<img class="hh-std-art" src="' + esc(src) + '" alt="" width="32" height="32" decoding="async">' : glyph()) + '</span>';
  /* a training item stands in its own green light, wherever it is drawn (hunt.css .is-train, Tyler 2026-12-30) */
  const lit = ITEMS[id] && ITEMS[id].type === 'training' ? ' is-train is-' + ITEMS[id].training.skill : '';
  if (src) return '<img class="hh-icon' + lit + '" src="' + esc(src) + '" alt="" width="32" height="32" decoding="async">';
  return '<span class="hh-icon is-glyph">' + glyph() + '</span>';
}

/** A faction's 32 px pixel icon at x2 (a side's mark or a piece standing buys, src/data/item-art.js FACTION_ART), or a flame glyph for an
 *  id this client has no art for (a side or a piece the server added since). */
export function factionIconHtml(glyphs, id) {
  if (FACTION_ART.includes(id)) return '<img class="hh-icon" src="' + esc(FACTION_DIR + id + '.png') + '" alt="" width="32" height="32" decoding="async">';
  return '<span class="hh-icon is-glyph">' + glyphSvg(glyphs, 'uiFlame') + '</span>';
}

/* A glyph for an ability with no pixel tile yet, and for the slot kinds that name no one item. */
const ACTION_GLYPH = Object.freeze({ loaded: 'uiArrow' });

/** A bar action's 32 px icon: the ability's pixel tile, the item's pixel icon, else a glyph. */
export function actionIconHtml(glyphs, action) {
  const id = action && action.id;
  if (action && action.type === 'ability' && ABILITY_ART.includes(id)) {
    return '<img class="hh-icon" src="' + esc(ABILITY_DIR + id + '.png') + '" alt="" width="32" height="32" decoding="async">';
  }
  if (ITEMS[id] || hasSupplyArt(id)) return itemIconHtml(glyphs, id);
  return '<span class="hh-icon is-glyph">' + glyphSvg(glyphs, ACTION_GLYPH[id] || (action && action.type === 'ability' ? 'uiSpark' : 'uiChest')) + '</span>';
}

/** The frame every hunt panel sits in: a title row (with optional controls) and a body. `move`: the title row drags
 *  the panel (src/shell/widget-move.js [data-hs-wdrag]). */
export function panelHtml(cls, title, controls, body, move = false) {
  return '<section class="hh-panel ' + cls + '" aria-label="' + esc(title) + '">'
    + '<header class="hh-panel-head"' + (move ? ' data-hs-wdrag title="' + t('widgets.drag_to_move') + '"' : '') + '><h2 class="hh-panel-title">' + esc(title) + '</h2>' + (controls || '') + '</header>'
    + '<div class="hh-panel-body">' + body + '</div></section>';
}

/** A role glyph box: its icon rewritten only when the role changes (the role comes from the weapon). */
export function patchRoleGlyph(el, role, glyphs) {
  if (!el || el.getAttribute('data-role') === String(role)) return;
  el.innerHTML = glyphSvg(glyphs, ROLE_GLYPH[role] || 'uiPeople');
  el.setAttribute('data-role', String(role));
}

/* Bring an element into view inside its window: press-ack.js, where a confirm a press opened is brought into view too. */
export { revealInWindow, underFloor } from '../press-ack.js';
