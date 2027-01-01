// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/outfit.js — THE OUTFIT TAB: TRY ON, THEN SAVE.
//
// A large preview of the outfit being tried on (whole-number scale, a button
// that turns it through the eight facings), the outfit grid (search, "Show
// only owned"; premium outfits marked; one not owned can be previewed, never
// worn), and the dye picker. Two separate saves, because they are two things:
//   Equip (an outfit)  ONE free intent (hr_outfit_set): the server owns ownership.
//   Save colors: N gp  ONE paid intent (hr_hero_colors_set) with four dye indices and
//                      the server's quote. A hero's colors are one set, across every outfit.
// TRYING ON IS FREE AND TELLS THE TRUTH: the preview is the World's own recolour, the
// picker offers only the parts this outfit's art can show, by their names ("Plume",
// "Waist Cloth"), and the druid's picker says why it has none. Everything here is display
// scratch until the re-read envelope says what is worn and what the colors are. A price the purse can't pay leaves Save colors off with
// the line under it saying how much more (the house style; v0.2.97 gate: 1,550 gp live on a 400 gp purse, refused only after the press).
// FACTION LOOKS (the designer 2026-11-18, ./outfit-looks.js): one card an outfit, its add-on picked under the preview ("Add-on: None,
// Shield, Light"), an add-on not owned greyed with its requirement; while the factions are on, an outfit not owned shows locked with
// the server's own requirement. The pick is the look Equip names: one hr_outfit_set, no other verb.
// ════════════════════════════════════════════════════════════════════════
import { OUTFIT_ROWS, OUTFIT_IDS, STAGED_OUTFITS, BASE_REGIONS, BASE_DEFAULT_COLORS, DYE_COUNT, dyeKeyOf, outfitOfLook, swatchColors } from '../../../data/outfits.js';
import { factionOf } from '../../../session/faction-sections.js';
import { wardrobeIds, teaserWords, addonChoices, lookForCard, versionWhy } from './outfit-looks.js';
import { roleOf } from '../../../session/item-sections.js';
import { OUTFITS } from '../../../data/hunt-outfits.js';
import { FACINGS } from '../../../data/world/art-budget.js';
import { outfitOf } from '../../../session/character-sections.js';
import { goldOf } from '../../../session/item-sections.js';
import { heroSprite } from '../../../session/hero-look.js';
import { saveHeroColors, readColorsPrice } from '../../../session/hero-color-intents.js';
import { rows, text, cls, prop, attr, style, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { gold } from '../../../render/format.js';
import { glyphSvg } from '../../launcher.js';
import { runIntent, refusalText } from '../../intent-words.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/gift.js';
import '../../../data/text/late/sheet.js';
import { giftsOpen } from '../../gift-due.js';
import { fold } from '../../../data/lang.js';
export { MOUNT_HTML, patchMount, actMount } from './mount.js';

/* The turn order of the rotate button: clockwise from facing the viewer. */
const TURN = Object.freeze(['s', 'sw', 'w', 'nw', 'n', 'ne', 'e', 'se'].filter((d) => FACINGS.includes(d)));
export const PREVIEW_SCALE = 3;

/** THE CHRISTMAS GIFT'S DOOR (../gift.js): a line on the tab while the account may still pick a skin; its press opens the popup again. */
export const giftDoorHtml = () => '<p class="gf-door" hidden><b>' + esc(t('gift.tab_head')) + '</b><button type="button" class="hh-tool" data-hs-open="gift"></button></p>';
export function patchGiftDoor(root, ctx) {
  const door = root.querySelector('.gf-door'), n = giftsOpen(ctx).length;
  prop(door, 'hidden', !n);
  if (n) text(door.querySelector('button'), t('gift.tab_open', { count: n }));
}

/** The Outfit tab's skeleton. */
export function outfitHtml(g) {
  return '<section class="hw-cs-outfit">'
    + '<div class="hw-of-left"><div class="hw-of-stage"><canvas class="hw-of-preview" width="192" height="192" aria-label="' + t('sheet.outfit_preview') + '"></canvas>'
    + '<button type="button" class="hh-tool hw-of-turn" data-hs-act="of-turn">' + t('sheet.turn') + '</button></div>'
    + '<p class="hw-of-name"></p>'
    + '<div class="hw-of-addons" role="radiogroup" aria-label="' + esc(t('factions.addon_head')) + '"><span class="hw-of-addons-head">' + esc(t('factions.addon_head'))
    + '</span><div class="hw-of-addon-list"></div></div>'
    + '<p class="hw-of-shows"></p><p class="hs-note hw-of-looks">' + t('sheet.cosmetic_only') + '</p>'
    + '<div class="hw-of-dye"><div class="hw-of-regions" role="tablist"></div><div class="hw-of-swatches"></div></div>'
    + '<div class="hw-of-save"><button type="button" class="hh-tool" data-hs-act="of-save">' + t('controls.equip') + '</button>'
    + '<button type="button" class="hw-primary hw-of-colors" data-hs-act="of-colors"></button>'
    + '<button type="button" class="hh-tool hw-of-undo" data-hs-act="of-undo">' + t('sheet.undo_colors') + '</button>'
    + '<p class="hw-why hw-of-why"></p>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div></div>'
    + '<div class="hw-of-right">' + giftDoorHtml() + '<div class="hw-of-tools"><label class="hw-search">' + glyphSvg(g, 'uiSearch')
    + '<input type="search" data-hs-act="of-search" placeholder="' + t('sheet.search_outfits') + '" aria-label="' + t('sheet.search_outfits') + '"></label>'
    + '<label class="hw-of-owned"><input type="checkbox" data-hs-act="of-owned"> ' + t('sheet.owned_only') + '</label></div>'
    + '<ul class="hw-of-grid"></ul><p class="hh-empty hw-of-none">' + t('sheet.no_outfit_matches') + '</p></div>'
    + '</section>';
}

/** The look the hero stands in: the one it wears, or its way of fighting's own while it has picked none. */
export function wornLook(cs) {
  const o = outfitOf(cs);
  return (o && o.worn) || Object.keys(OUTFITS).find((k) => OUTFITS[k] === heroSprite(cs)) || OUTFIT_IDS[0];
}

/** The draft: the outfit being tried on, and colors only once a swatch was pressed (null: the server's). */
export function draftOf(cs, sc) {
  if (sc.draft) return sc.draft;
  return { outfit: wornLook(cs), colors: null };
}

/** The colors the try-on shows: the draft's, else what the server holds, else null (a hero with none draws as the art is). */
export const colorsShown = (cs, d) => { const o = outfitOf(cs); return d.colors || (o && o.base) || null; };

const DYE_IDS = Array.from({ length: DYE_COUNT }, (_, i) => i);

export const facingOf = (sc) => TURN[sc.dir % TURN.length];

/** What the try-on says it changes, for an outfit row. Pure. */
export function showsWords(row, hiddenChange) {
  if (!row) return '';
  if (!row.regions.length) return row.plain;
  const parts = row.regions.map((g) => row.parts[g]).join(', ');
  return t('sheet.dyeable_here', { parts, x: hiddenChange ? t('sheet.some_changes_show_only_on_other') : '' });
}

/* Has the draft moved a region this outfit's art doesn't show, and no region it does? */
function onlyHidden(row, base, colors) {
  if (!row || !base || !colors) return false;
  const moved = BASE_REGIONS.filter((g) => base[g] !== colors[g]);
  return moved.length > 0 && !moved.some((g) => row.regions.includes(g));
}

/* The tab's one read: what a save costs. Once per opening of the tab and after each answer that moved it; a read that failed is tried again on a later patch, never in a loop. */
const PRICE_RETRY_MS = 5000;
export function askPrice(ctx, sc, repaint) {
  const now = Date.now();
  if (sc.price !== null || sc.priceAsking || now - sc.priceAskedAt < PRICE_RETRY_MS) return;
  sc.priceAsking = true;
  sc.priceAskedAt = now;
  readColorsPrice(ctx.account, ctx.character).catch(() => ({ ok: false })).then((r) => {
    sc.priceAsking = false;
    if (r.ok) { sc.price = r.price; sc.priceAskedAt = 0; }
    else if (!sc.pending) sc.msg = refusalText(r, ctx.character);
    repaint();
  });
}

/** Patch the Outfit tab. `masks` is the loaded mask set or null; `drawTile(canvas, id)` draws a grid face; `repaint` patches again. */
export function patchOutfit(body, ctx, sc, masks, drawTile, repaint) {
  const cs = ctx.character;
  const root = body.querySelector('.hw-cs-outfit');
  patchGiftDoor(root, ctx);
  const o = outfitOf(cs);
  const f = factionOf(cs);
  const d = draftOf(cs, sc);
  const row = OUTFIT_ROWS[d.outfit];
  /* the card an add-on's look is picked on: its outfit's (the name is the outfit's, the picker says the add-on) */
  const base = outfitOfLook(d.outfit);
  const baseRow = OUTFIT_ROWS[base] || row;
  const owned = !!o && o.owned.has(d.outfit);
  /* the server's role: a look with no version for it is greyed with its why and never equipped (1265-outfit-versions.sql) */
  const role = roleOf(cs);
  const noVersion = versionWhy(d.outfit, role);
  /* a look with no row here (a staged add-on's, worn through a crafted call: the faction QA 2026-11-19 #11) reads as its outfit's name, never its id */
  const staged = !baseRow && STAGED_OUTFITS[d.outfit] ? OUTFIT_ROWS[STAGED_OUTFITS[d.outfit][0]] : null;
  const label = baseRow ? baseRow.label : staged ? staged.label : t('factions.look_unknown');
  text(root.querySelector('.hw-of-name'), label + (baseRow && baseRow.premium ? t('sheet.premium') : '') + (noVersion ? ', ' + noVersion : o && !owned ? t('sheet.not_owned') : ''));
  /* THE ADD-ON PICKER: None, then each add-on; one not owned is greyed and says what it takes */
  const choices = addonChoices(base, o, f);
  cls(root.querySelector('.hw-of-addons'), 'is-on', choices.length > 0);
  rows(root.querySelector('.hw-of-addon-list'), choices, {
    key: (c) => c.look,
    build: (c) => element(ctx.doc, '<button type="button" role="radio" class="hh-tool hw-of-addon" data-hs-act="of-addon" data-outfit="' + esc(c.look) + '"><b></b><small></small></button>'),
    patch: (b, c) => {
      text(b.querySelector('b'), c.label);
      text(b.querySelector('small'), c.need);
      attr(b, 'aria-checked', String(c.look === d.outfit));
      prop(b, 'disabled', !c.owned);
      attr(b, 'title', c.need || null);
    },
  });
  const shown = colorsShown(cs, d);
  const changedColors = !!d.colors && !!o && dyeKeyOf(d.colors) !== dyeKeyOf(o.base);
  /* The picker: this outfit's parts, by their names, once the masks are here. A row with none says why. */
  const dyeable = !!(row && row.regions.length && masks);
  cls(root.querySelector('.hw-of-dye'), 'is-on', dyeable);
  text(root.querySelector('.hw-of-shows'), showsWords(row, changedColors && onlyHidden(row, o && o.base, d.colors)));
  if (dyeable) {
    if (!row.regions.includes(sc.region)) sc.region = row.regions[0];
    /* the swatch pressed is the dye the preview wears: none while a faction look wears its side's own colors (data/outfits.js swatchColors) */
    const worn = swatchColors(d.outfit, shown);
    rows(root.querySelector('.hw-of-regions'), row.regions, {
      key: (g) => d.outfit + ':' + g,
      build: (g) => element(ctx.doc, '<button type="button" role="tab" class="hw-tab" data-hs-act="of-region" data-region="' + esc(g) + '">' + esc(row.parts[g]) + '</button>'),
      patch: (b, g) => attr(b, 'aria-selected', String(g === sc.region)),
    });
    rows(root.querySelector('.hw-of-swatches'), DYE_IDS, {
      key: (i) => String(i),
      build: (i) => element(ctx.doc, '<button type="button" class="hw-of-swatch" data-hs-act="of-dye" data-dye="' + i + '" aria-label="' + t('sheet.color', { i: i + 1 }) + '"></button>'),
      patch: (b, i) => { style(b, 'background-color', 'var(--dye-' + i + ')'); attr(b, 'aria-pressed', String(!!worn && worn[sc.region] === i)); },
    });
  }
  /* The grid: one card an outfit (./outfit-looks.js wardrobeIds), search and the owned filter; premium and not-owned marked. A find or
     an earning shows once the server says this hero owns it; a faction outfit shows locked, with its requirement, while the factions are on. */
  const q = fold(sc.query).trim();
  const ids = wardrobeIds(o, f).filter((id) => (!q || fold(OUTFIT_ROWS[id].label).includes(q)) && (!sc.ownedOnly || (o && o.owned.has(id))));
  rows(root.querySelector('.hw-of-grid'), ids, {
    key: (id) => id,
    build: (id) => element(ctx.doc, '<li><button type="button" class="hw-of-card" data-hs-act="of-pick" data-outfit="' + esc(id) + '">'
      + '<canvas class="hw-of-face" width="64" height="60" aria-hidden="true"></canvas><b>' + esc(OUTFIT_ROWS[id].label) + '</b><small class="hw-of-mark"></small></button></li>'),
    patch: (li, id) => {
      const b = li.firstChild;
      attr(b, 'aria-pressed', String(id === base));
      const worn = !!o && !!o.worn && outfitOfLook(o.worn) === id;
      cls(b, 'is-worn', worn);
      const have = !!o && o.owned.has(id);
      /* a look drawn with a weapon this hero does not hold: greyed, with its why, never hidden */
      const nv = versionWhy(id, role);
      cls(b, 'is-locked', (!!o && !have) || !!nv);
      /* the caption is one short word under the figure, or a locked faction outfit's requirement; a locked one is dimmed and says why on the pointer */
      const teaser = teaserWords(id, o, f);
      text(b.querySelector('.hw-of-mark'), worn ? t('sheet.worn') : nv || (OUTFIT_ROWS[id].premium ? t('sheet.premium_2') : teaser));
      attr(b, 'title', nv ? OUTFIT_ROWS[id].label + ', ' + nv : o && !have ? OUTFIT_ROWS[id].label + (OUTFIT_ROWS[id].premium ? t('sheet.premium') : '') + ', ' + (teaser || t('sheet.not_owned_2')) : null);
      drawTile(b.querySelector('canvas'), id);
    },
  });
  cls(root.querySelector('.hw-of-none'), 'is-on', !ids.length);
  prop(root.querySelector('[data-hs-act="of-owned"]'), 'checked', sc.ownedOnly);
  const eq = root.querySelector('[data-hs-act="of-save"]');
  prop(eq, 'disabled', sc.pending || !o || !owned || !!noVersion || (o.worn || null) === d.outfit);
  attr(eq, 'data-off-why', noVersion || null);
  /* Save colors shows only when there is something to pay for, on an outfit that can show it, with the server's own number on it. The number is this
     window's read, never the envelope's: a settle prices nothing (tests/settle-budget.mjs), and a stale one only earns quote_changed, which re-reads it. */
  askPrice(ctx, sc, repaint);
  const offer = changedColors && !!row && row.regions.length > 0;
  const save = root.querySelector('[data-hs-act="of-colors"]');
  cls(save, 'is-on', offer);
  text(save, !offer ? '' : sc.price !== null ? t('sheet.save_colors', { price: gold(sc.price) }) : t('sheet.asking_the_price'));
  /* the envelope's purse against the server's quote: short, the button stays off and says by how much */
  const purse = goldOf(cs);
  const short = offer && sc.price !== null && Number.isSafeInteger(purse) && purse < sc.price ? sc.price - purse : 0;
  prop(save, 'disabled', sc.pending || !offer || sc.price === null || short > 0);
  attr(save, 'data-off-why', short ? t('sheet.need_more', { short: gold(short) }) : null);
  text(root.querySelector('.hw-of-why'), short ? t('sheet.need_more', { short: gold(short) }) : '');
  cls(root.querySelector('.hw-of-undo'), 'is-on', changedColors);
  prop(root.querySelector('.hw-of-undo'), 'disabled', sc.pending);
  text(root.querySelector('.hh-intent-msg'), sc.msg);
}

/** One gesture on the Outfit tab; true when it was the tab's. */
export function actOutfit(ctx, sc, action, ev, el, repaint) {
  const cs = ctx.character;
  if (action === 'of-search' && ev.type === 'input') { sc.query = String(el.value || '').slice(0, 40); repaint(); return true; }
  if (action === 'of-owned' && ev.type === 'change') { sc.ownedOnly = !!el.checked; repaint(); return true; }
  if (ev.type !== 'click') return false;
  if (action === 'of-turn') { sc.dir = (sc.dir + 1) % TURN.length; repaint(); return true; }
  if (action === 'of-pick') {
    const id = el.getAttribute('data-outfit');
    if (!OUTFIT_ROWS[id]) return true;
    /* the colors stay: they are one set, across every outfit; an outfit worn with an add-on opens on that add-on */
    sc.draft = { outfit: lookForCard(id, outfitOf(cs)), colors: draftOf(cs, sc).colors };
    sc.msg = '';
    repaint();
    return true;
  }
  if (action === 'of-addon') {
    /* an add-on is tried on only once the server says the hero owns its look; Equip then names that look */
    const id = el.getAttribute('data-outfit');
    const o = outfitOf(cs);
    if (!OUTFIT_ROWS[id] || !o || !o.owned.has(id)) return true;
    sc.draft = { outfit: id, colors: draftOf(cs, sc).colors };
    sc.msg = '';
    repaint();
    return true;
  }
  if (action === 'of-region') { sc.region = el.getAttribute('data-region'); repaint(); return true; }
  if (action === 'of-dye' && sc.region) {
    const d = draftOf(cs, sc);
    const i = Number(el.getAttribute('data-dye')), held = colorsShown(cs, d) || BASE_DEFAULT_COLORS;
    sc.draft = { outfit: d.outfit, colors: Object.assign({}, swatchColors(d.outfit, held) || held, { [sc.region]: i }) };
    sc.msg = '';
    repaint();
    return true;
  }
  if (action === 'of-undo') { const d = draftOf(cs, sc); sc.draft = { outfit: d.outfit, colors: null }; sc.msg = ''; repaint(); return true; }
  if (action === 'of-save') {
    const d = draftOf(cs, sc);
    if (versionWhy(d.outfit, roleOf(cs))) return true;
    runIntent(sc, repaint, () => cs.saveOutfit(d.outfit), t('sheet.saving'), () => { sc.draft = d.colors ? { outfit: d.outfit, colors: d.colors } : null; return t('sheet.saved'); }, cs);
    return true;
  }
  if (action === 'of-colors') {
    const d = draftOf(cs, sc);
    if (!d.colors || sc.price === null) return true;
    const price = sc.price;
    /* every answer re-reads the price: a Level may have moved it, and a refusal may be the reason */
    runIntent(sc, repaint, () => saveHeroColors(ctx.account, cs, d.colors, price).then((r) => { sc.price = null; sc.priceAskedAt = 0; return r; }), t('sheet.saving'),
      () => { sc.draft = { outfit: d.outfit, colors: null }; return t('sheet.saved_2'); }, cs);
    return true;
  }
  return false;
}
