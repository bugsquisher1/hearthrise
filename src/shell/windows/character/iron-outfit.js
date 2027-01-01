// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-outfit.js — THE NEW CHARACTER SCREEN'S OUTFIT TAB (?ui=iron): the look tried on in the niche, the wardrobe,
// then its facts and dyes.
//
// The rules and the intents are the Outfit tab's own (outfit.js: draftOf, askPrice, actOutfit; outfit-looks.js for what is listed and why a
// look is off); this file only lays them out. A dye picks its region with the swatch, so every region's row shows at once. The Dye Cost is
// the server's quote, read once an opening; both presses wait for the server's answer.
// THE MOUNTS the account owns stand under the niche: a press on one equips it on this hero, Unequip takes it off (mount.js actMount). None of it
// is drawn while the account owns none, or while the server sends no `mounts` section (the `mounts` switch).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import '../../../data/text/late/mounts.js';
import '../../../data/text/late/sheet.js';
import { IK } from '../../../render/iron-kit.js';
import { OUTFIT_ROWS, DYE_COUNT, dyeKeyOf, swatchColors, outfitOfLook } from '../../../data/outfits.js';
import { OUTFITS } from '../../../data/hunt-outfits.js';
import { factionOf } from '../../../session/faction-sections.js';
import { outfitOf } from '../../../session/character-sections.js';
import { goldOf, roleOf } from '../../../session/item-sections.js';
import { rows, cls, prop, attr, element } from '../../../render/paint.js';
import { gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { fold } from '../../../data/lang.js';
import { t } from '../../../render/player-text.js';
import { sideName } from '../../faction-words.js';
import { hideTip } from '../item-tip.js';
import { draftOf, wornLook, colorsShown, facingOf, askPrice, actOutfit, giftDoorHtml, patchGiftDoor } from './outfit.js';
import { addonChoices, versionWhy, wardrobeIds } from './outfit-looks.js';
import { GLOW_HTML, patchGlow } from './glow.js';
import { actMount, mountLines } from './mount.js';
import { mountsOf } from '../../../session/mount-sections.js';
import { mountPicture, paintMounts } from '../../mount-picture.js';
import { FIGURE_WIDE } from '../../../render/outfit-sprite.js';
import { draw, nicheHtml, span } from './iron-parts.js';

/* the facings a turn walks (outfit.js TURN): one back is all but one forward */
const FACINGS = 8;

export function outfitTabHtml() {
  const turn = (way, sign, label) => '<button type="button" class="hh-tool" data-hs-act="ic-turn" data-way="' + way + '" aria-label="' + esc(label) + '">' + sign + '</button>';
  return '<div class="ic-outfit"><div class="ic-a"><div class="ic-doll">' + nicheHtml('ic-preview') + '</div><div class="ic-turn">' + turn(-1, '‹', t('character.rotate_left')) + '<span class="ic-mut">' + esc(t('character.rotate'))
    + '</span>' + turn(1, '›', t('character.rotate_right')) + '</div>'
    + '<section class="ic-mounts" hidden>' + IK.sec(t('mounts.head')) + '<ul class="ic-stalls" aria-label="' + esc(t('mounts.head')) + '"></ul><div class="ic-ridden"></div></section></div>'
    + '<div class="ic-b">' + giftDoorHtml() + '<div class="ic-find">' + IK.search({ placeholder: t('character.search'), label: t('sheet.search_outfits'), attrs: { 'data-hs-act': 'of-search' } })
    + '<label class="ic-check"><input type="checkbox" data-hs-act="of-owned"> ' + esc(t('character.owned_only')) + '</label></div><ul class="ic-looks"></ul><p class="ic-mut ic-none" hidden>' + esc(t('character.none_found')) + '</p></div>'
    + '<div class="ic-c"><div class="ic-look"></div><div class="ic-dyes"></div>' + GLOW_HTML + '<div class="ic-acts"></div></div></div>';
}

/* where a look the hero does not own comes from: its standing, Premium, or the Crown Shop */
function sourceOf(id, f) {
  const r = OUTFIT_ROWS[id];
  if (!r) return '';
  if (r.pieces) {
    const p = f && f.pieces.find((x) => x.id === r.pieces[r.pieces.length - 1]);
    return p ? t('character.source_standing', { time: span(p.needMs), side: sideName(p.side) }) : '';
  }
  return r.shop ? t('character.crown_shop') : r.premium ? t('character.premium') : '';
}

const statusOf = (o, id, worn) => (!o ? '' : worn === id ? t('sheet.equipped') : o.owned.has(id) ? t('sheet.owned') : t('character.locked'));

function lookHtml(cs, d, o, f, noVersion) {
  const base = outfitOfLook(d.outfit), row = OUTFIT_ROWS[base], owned = !!o && o.owned.has(d.outfit), choices = addonChoices(base, o, f);
  return IK.sec(t('sheet.outfit')) + IK.row(t('character.name'), row ? row.label : t('factions.look_unknown')) + (o ? IK.row(t('character.status'), statusOf(o, d.outfit, wornLook(cs))) : '')
    + (o && !owned && sourceOf(d.outfit, f) ? IK.row(t('character.source'), sourceOf(d.outfit, f), { cls: 'ic-wraps' }) : '') + (noVersion ? IK.row(t('character.weapon'), noVersion, { tone: 'loss' }) : '')
    + (choices.length ? IK.row(t('character.addon'), '') + '<div class="ic-addons" role="group">' + choices.map((c) => IK.btn(c.label, { act: 'of-addon', sel: c.look === d.outfit, off: !c.owned, attrs: { 'data-outfit': c.look, title: c.need || null } })).join('') + '</div>' : '');
}

function dyesHtml(d, shown, masks) {
  const row = OUTFIT_ROWS[d.outfit], head = '<div class="ic-gap"></div>' + IK.sec(t('character.dyes'));
  if (!row || !row.regions.length) return head + '<p class="ic-mut">' + esc(t('character.fixed')) + '</p>';
  if (!masks) return '';
  const worn = swatchColors(d.outfit, shown);
  return head + row.regions.map((g) => '<p class="ic-region">' + esc(row.parts[g]) + '</p><div class="ic-swatches" role="group" aria-label="' + esc(row.parts[g]) + '">'
    + Array.from({ length: DYE_COUNT }, (_, i) => '<button type="button" class="ic-dye" data-hs-act="ic-dye" data-region="' + g + '" data-dye="' + i + '" style="background-color:var(--dye-' + i + ')" aria-pressed="' + (!!worn && worn[g] === i)
      + '" aria-label="' + esc(t('character.dye_n', { part: row.parts[g], n: String(i + 1) })) + '"></button>').join('') + '</div>').join('');
}

function patchMounts(root, ctx, sc, book) {
  const box = root.querySelector('.ic-mounts'), lines = mountLines(mountsOf(ctx.character)), on = lines.find((l) => l.on);
  prop(box, 'hidden', !lines.length);
  if (!lines.length) return;
  rows(box.querySelector('.ic-stalls'), lines.filter((l) => l.id), {
    key: (l) => l.id,
    build: (l) => element(ctx.doc, '<li><button type="button" class="ik-panel ic-card ic-stall" data-hs-act="mount-do" data-mount="' + esc(l.id) + '" aria-label="' + esc(l.name) + '">' + mountPicture(l.id, 1, 'bust') + '</button></li>'),
    patch: (li, l) => {
      const b = li.firstChild;
      cls(b, 'is-sel', l.on);
      attr(b, 'aria-pressed', String(l.on));
      prop(b, 'disabled', sc.pending);
      attr(b, 'data-ic-tip', book.add('mount:' + l.id, { name: l.name, sub: t(l.on ? 'sheet.equipped' : 'sheet.owned'), lines: [t('mounts.lead')] })['data-ic-tip']);
    },
  });
  paintMounts(box, ctx.doc);
  draw(box.querySelector('.ic-ridden'), '<b>' + esc(on.name) + '</b>' + (on.id ? IK.btn(t('controls.unequip'), { act: 'mount-do', off: sc.pending }) : ''));
}

/** Paint the tab. `art`: { masks, tile(canvas, look id), preview(canvas, look id, facing) }, the window's own painter (index.js). */
export function patchOutfitTab(root, ctx, sc, book, art, again) {
  const cs = ctx.character, o = outfitOf(cs), f = factionOf(cs), d = draftOf(cs, sc), role = roleOf(cs), noVersion = versionWhy(d.outfit, role);
  const owned = !!o && o.owned.has(d.outfit), base = outfitOfLook(d.outfit), row = OUTFIT_ROWS[d.outfit];
  patchGiftDoor(root, ctx);
  if (OUTFITS[d.outfit]) art.preview(root.querySelector('.ic-preview'), d.outfit, facingOf(sc));
  const q = fold(sc.query).trim(), ids = wardrobeIds(o, f).filter((id) => (!q || fold(OUTFIT_ROWS[id].label).includes(q)) && (!sc.ownedOnly || (o && o.owned.has(id))));
  rows(root.querySelector('.ic-looks'), ids, {
    key: (id) => id,
    build: (id) => element(ctx.doc, '<li><button type="button" class="ik-panel ic-card" data-hs-act="of-pick" data-outfit="' + esc(id) + '" aria-label="' + esc(OUTFIT_ROWS[id].label) + '"><canvas width="64" height="60" aria-hidden="true"></canvas></button></li>'),
    patch: (li, id) => {
      const b = li.firstChild, have = !!o && o.owned.has(id), nv = versionWhy(id, role), src = have ? '' : sourceOf(id, f);
      attr(b, 'aria-pressed', String(id === base));
      cls(b, 'is-sel', id === base);
      cls(b, 'is-wide', FIGURE_WIDE.includes(OUTFITS[id]));
      cls(b, 'is-locked', (!!o && !have) || !!nv);
      attr(b, 'data-ic-tip', book.add('look:' + id, { name: OUTFIT_ROWS[id].label, sub: statusOf(o, id, wornLook(cs)), lines: [nv], rows: src ? [[t('character.source'), src]] : [] })['data-ic-tip']);
      art.tile(b.querySelector('canvas'), id);
    },
  });
  prop(root.querySelector('.ic-none'), 'hidden', ids.length > 0);
  prop(root.querySelector('[data-hs-act="of-owned"]'), 'checked', sc.ownedOnly);
  const find = root.querySelector('[data-hs-act="of-search"]');
  if (ctx.doc.activeElement !== find) prop(find, 'value', sc.query);
  askPrice(ctx, sc, again);
  const changed = !!d.colors && !!o && dyeKeyOf(d.colors) !== dyeKeyOf(o.base) && !!row && row.regions.length > 0;
  const purse = goldOf(cs), short = changed && sc.price !== null && Number.isSafeInteger(purse) && purse < sc.price;
  draw(root.querySelector('.ic-look'), lookHtml(cs, d, o, f, noVersion));
  draw(root.querySelector('.ic-dyes'), dyesHtml(d, colorsShown(cs, d), art.masks));
  patchGlow(root, ctx, again);
  patchMounts(root, ctx, sc, book);
  /* the look's own press while another is tried on, the dyes' two once a swatch moved */
  const fresh = !!o && wornLook(cs) !== d.outfit;
  draw(root.querySelector('.ic-acts'), (changed ? IK.row(t('character.dye_cost'), sc.price === null ? t('sheet.asking_the_price') : gold(sc.price), { tone: short ? 'loss' : 'gold' }) : '') + '<div class="ic-press">'
    + (changed ? IK.btn(t('character.undo'), { act: 'of-undo', off: sc.pending }) + IK.btn(t('character.dye'), { act: 'of-colors', primary: !fresh, off: sc.pending || sc.price === null || short }) : '')
    + (fresh ? IK.btn(t('character.equip'), { act: 'of-save', primary: true, off: sc.pending || !owned || !!noVersion }) : '') + '</div>');
}

/** One gesture on the tab. */
export function actOutfitTab(ctx, sc, action, ev, el, repaint) {
  if (ev.type === 'click' && action === 'ic-turn') { sc.dir = (sc.dir + (el.getAttribute('data-way') === '-1' ? FACINGS - 1 : 1)) % FACINGS; repaint(); return true; }
  if (ev.type === 'click' && action === 'ic-dye') { sc.region = el.getAttribute('data-region'); return actOutfit(ctx, sc, 'of-dye', ev, el, repaint); }
  if (ev.type === 'click' && action === 'mount-do') hideTip(ctx.doc);   // the open card says what stood before the press
  if (ev.type === 'click' && actMount(ctx, action, el, repaint, sc)) return true;
  return actOutfit(ctx, sc, action, ev, el, repaint);
}
