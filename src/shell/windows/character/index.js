// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/index.js — THE CHARACTER WINDOW (hotkey C).
//
// One window, its tabs, each its own module:
//   sheet.js    Character: portrait, role, level, vitals, the combat skills,
//               the engine's combat numbers, the bestiary, the XP bonuses
//   outfit.js   Outfit: the preview, the outfit grid, the dyes, Save (one intent); loaded the first time it is shown
//   glow.js     the Outfit tab's Weapon Glow row (a door: ./glow-body.js loads once the server sends the section)
//   deaths.js   Deaths: the server's death log
//   titles.js   Titles: what this hero has earned the right to be called; loaded the first time it is shown
//   faction.js  Faction: the hero's side, standing, swap and the pieces standing buys (only while the server sends its section; loaded the
//               first time it is shown)
//   talents.js  Talents: the two ways to spend points, the weapon's skills and their choices (only while the server sends its section)
//   state.js    the window's display scratch
// Built once per opening, patched in place on every envelope and display tick
// (src/render/paint.js).
//
// THE SHEET ASK. The combat numbers are the engine's (the `character_sheet`
// section, fresh only while its inputs AND its engine are current). Each
// opening asks the engine ONCE (the `sheet` verb), so the numbers on screen
// are always the deployed engine's: they show only after that ask has
// answered, and the first opening after a deploy retires every older sheet.
// While open, a stale sheet is asked for once per record version. The answer
// is the re-read envelope. A server without the section is never asked.
// ════════════════════════════════════════════════════════════════════════
import { OUTFITS } from '../../../data/hunt-outfits.js';
import { lookColors } from '../../../data/outfits.js';
import { outfitOf } from '../../../session/character-sections.js';
import { factionOf } from '../../../session/faction-sections.js';
import { heroSprite } from '../../../session/hero-look.js';
import { attr, cls, prop, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { outfitArt, outfitMasks, drawOutfit, dyesOf, FIGURE } from '../../../render/outfit-sprite.js';
import { heroSetsFor, maskSetsFor } from '../../../data/world/atlas-sets.js';
import { scratchOf } from './state.js';
import { sheetHtml, sheetHtmlIron, patchSheet } from './sheet.js';
import { askSheet, retrySheet } from './sheet-ask.js';
import { deathsHtml, patchDeaths, actDeaths } from './deaths.js';
/* the Talents tab's card loads the first time it is shown (./talents-door.js) */
import { talentsHtml, patchTalents, actTalents, talentsShown, talentsLeft, TALENTS_TAB } from './talents-door.js';
import { GLOW_HTML, patchGlow, actGlow } from './glow.js';
import { leaveAsks } from '../../armed-ask.js';
import { paneDoor } from '../../window-door.js';
import { t } from '../../../render/player-text.js';
import { uiIron } from '../../../render/ui-skin.js';

/* the tabs loaded the first time they are shown (lane/boot-doors2; Titles lane/sound-fit: the town's boot path, SITE-10) */
const OUTFIT = paneDoor(new URL('./outfit.js', import.meta.url).href + new URL(import.meta.url).search);
const FACTION = paneDoor(new URL('./faction.js', import.meta.url).href + new URL(import.meta.url).search);
const TITLES = paneDoor(new URL('./titles.js', import.meta.url).href + new URL(import.meta.url).search);
const paneOf = (body, id) => body.querySelector('.hw-cs-pane[data-pane="' + id + '"]');

const TABS = Object.freeze([['sheet', t('sheet.character')], ['outfit', t('sheet.outfit')], ['titles', t('sheet.titles')], ['faction', t('factions.tab')], ['talents', TALENTS_TAB], ['deaths', t('sheet.deaths')]]);
/* THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; lane 5 of the UI overhaul): the first tab is the Overview, and Talents is its own window
   (owner 2026-12-21: "View Talents" opens it; The Roads stays the system's name), so the Character window keeps no Talents tab. */
const IRON_TABS = Object.freeze([['sheet', t('sheet.overview')], ['outfit', t('sheet.outfit')], ['titles', t('sheet.titles')], ['faction', t('factions.tab')], ['deaths', t('sheet.deaths')]]);
/* The portrait and the wardrobe draw the FIGURE at art size; character.css sets them 2 whole device px an art px (--art-px). */
const PORTRAIT_SCALE = 1;

/* The hero art and the color masks for every sprite this page's window has drawn (null until they land; the canvases stay blank, never
   a stand-in; MASKS null: the outfit draws as it is). A worn set's art (the faction looks) is asked for only once a canvas draws one of
   its sprites (src/data/world/atlas-sets.js heroSetsFor), so a hero who never sees a faction look fetches none of it. `gen` moves when
   either lands, so every canvas drawn before is drawn again with it. */
let ART = null, MASKS = null, gen = 0;
const wanted = new Set();
let artKey = null, maskKey = null;
function wantArt(doc, sprites) {
  if (!doc || !doc.baseURI) return;
  let more = artKey === null;
  for (const s of sprites || []) if (!wanted.has(s)) { wanted.add(s); more = true; }
  if (!more) return;
  /* The release's stamp is this module's own ?v= (one stamp on every module: tools/lib/version-stamp.mjs). */
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  const list = [...wanted], key = heroSetsFor(list).join();
  if (key !== artKey) {
    artKey = key;
    outfitArt(doc, v, list).then((a) => { if (artKey === key) { ART = a; gen++; } }).catch(() => { if (artKey === key) artKey = null; });
  }
  /* asked once per set of sets: a failed fetch draws the outfit as it is and keeps the picker off, it doesn't ask again on every patch */
  if (key !== maskKey) { maskKey = key; outfitMasks(doc, v, list).then((m) => { if (maskKey === key) { MASKS = m; gen++; } }).catch(() => {}); }
}

/** The skeleton (built once per opening). */
export function renderCharacter(ctx) {
  /* a hero or mask set that failed to load is asked for again on the next opening (each loader asks only for what it does not hold) */
  if (ART && ART.sets.length < heroSetsFor([...wanted]).length) artKey = null;
  if (MASKS && MASKS.sets.length < maskSetsFor([...wanted]).length) maskKey = null;
  wantArt(ctx.doc);
  if (ctx.character) { const sc = scratchOf(ctx.character); sc.opening = 'due'; sc.sheetAsked = null; sc.price = null; sc.priceAskedAt = 0; }
  const iron = uiIron(ctx.doc);
  return '<div class="hw-cs">'
    + '<div class="hw-tabs" role="tablist">' + (iron ? IRON_TABS : TABS).map(([id, l], i) => '<button type="button" role="tab" class="hw-tab" data-hs-act="cs-tab" data-tab="' + id + '" aria-selected="' + (i === 0) + '"' + (id === 'faction' || id === 'talents' ? ' hidden' : '') + '>' + esc(l) + (id === 'talents' ? '<span class="hw-tab-count"></span>' : '') + '</button>').join('')
    /* the new interface's two doors out, on every tab: the bag's doll, and the Talents window (shown while the server sends its section) */
    + (iron ? '<span class="ics-tabacts"><button type="button" class="hh-tool" data-hs-open="inventory">' + esc(t('sheet.equipment')) + '</button>'
      + '<button type="button" class="hh-tool hw-cs-view-talents" data-hs-open="talents" hidden>' + esc(t('sheet.view_talents')) + '<span class="hw-tab-count"></span></button></span>' : '')
    + '</div>'
    + '<div class="hw-cs-pane" data-pane="sheet">' + (iron ? sheetHtmlIron() : sheetHtml()) + '</div>'
    + '<div class="hw-cs-pane" data-pane="outfit">' + OUTFIT.html() + '</div>'
    + '<div class="hw-cs-pane" data-pane="titles">' + TITLES.html() + '</div>'
    + '<div class="hw-cs-pane" data-pane="faction">' + FACTION.html() + '</div>'
    + (iron ? '' : '<div class="hw-cs-pane" data-pane="talents">' + talentsHtml() + '</div>')
    + '<div class="hw-cs-pane" data-pane="deaths">' + deathsHtml() + '</div>'
    + '</div>';
}


/* Draw `sprite` into a canvas once per (sprite, facing, dyes, art landed): the canvas keeps its signature. `doc` is the window's own
   document: a card just built is still in its template's inert one, whose base URL reaches no atlas. */
function paintCanvas(doc, canvas, sprite, dir, scale, dyes, crop) {
  if (!canvas) return;
  wantArt(doc, [sprite]);
  if (!ART) return;
  const sig = sprite + '|' + dir + '|' + scale + '|' + dyes.join(',') + '|' + gen + '|' + !!crop;
  if (canvas.getAttribute('data-sig') === sig) return;
  if (drawOutfit(canvas, ART, sprite, { dir, scale, dyes, masks: MASKS, crop })) attr(canvas, 'data-sig', sig);
}

renderCharacter.patch = function patchCharacter(body, ctx) {
  const cs = ctx.character;
  const sc = scratchOf(cs);
  const root = body.querySelector('.hw-cs');
  /* opened on a tab (an alert's "Open Titles", ../../widgets/alerts.js): the wish is taken once */
  const want = ctx.wm && typeof ctx.wm.takeTab === 'function' ? ctx.wm.takeTab('character') : null;
  const iron = uiIron(ctx.doc);
  /* under the new interface a wish for the Talents tab opens the Talents window instead (it has no tab here) */
  if (want === 'talents' && iron && ctx.wm) ctx.wm.openTab('talents', 'build');
  else if (want && TABS.some(([id]) => id === want)) { sc.tab = want; sc.msg = ''; }
  wantArt(ctx.doc);
  /* The Faction tab is the server's to offer (its switch): hidden, and left for the sheet if it was open, while the section is absent. */
  const fx = factionOf(cs) !== null;
  if (!fx && sc.tab === 'faction') sc.tab = 'sheet';
  prop(root.querySelector('.hw-tab[data-tab="faction"]'), 'hidden', !fx);
  /* The Talents tab, the same: the server sends its section only while the Roads switch is on (1064-roads-sample.sql). */
  const tl = talentsShown(cs);
  if ((!tl || iron) && sc.tab === 'talents') sc.tab = 'sheet';
  prop(root.querySelector('.hw-tab[data-tab="talents"]'), 'hidden', !tl);
  text(root.querySelector('.hw-tab-count'), talentsLeft(cs));
  /* the Overview's View Talents: offered while the server sends the section, its unspent points beside it */
  const vt = root.querySelector('.hw-cs-view-talents');
  if (vt) { prop(vt, 'hidden', !tl); text(vt.querySelector('.hw-tab-count'), talentsLeft(cs)); }
  for (const b of root.querySelectorAll('.hw-tab[data-tab]')) attr(b, 'aria-selected', String(b.getAttribute('data-tab') === sc.tab));
  for (const p of root.querySelectorAll('.hw-cs-pane')) cls(p, 'is-on', p.getAttribute('data-pane') === sc.tab);
  askSheet(cs, sc);
  if (sc.tab === 'sheet') {
    const base = (outfitOf(cs) || {}).base || null;
    patchSheet(body, ctx, (canvas) => paintCanvas(ctx.doc, canvas, heroSprite(cs), 's', PORTRAIT_SCALE, dyesOf(lookColors(heroSprite(cs), base), ctx.doc), FIGURE), sc.sheetFailed === true);
  } else if (sc.tab === 'outfit') {
    const outfit = OUTFIT.show(paneOf(body, 'outfit'), (m) => m.outfitHtml(ctx.glyphs) + GLOW_HTML, () => ctx.refresh('character'));
    if (!outfit) return;
    const d = outfit.draftOf(cs, sc);
    /* every outfit in the grid and the big preview wear the colors being tried on: one set, across every outfit; a faction look at the creation
       defaults in its side's colors, as the World draws it (data/outfits.js lookColors) */
    const shown = outfit.colorsShown(cs, d);
    const dyesFor = (id) => dyesOf(lookColors(id, shown), ctx.doc);
    outfit.patchOutfit(body, ctx, sc, MASKS, (canvas, id) => paintCanvas(ctx.doc, canvas, OUTFITS[id], 's', 1, dyesFor(id), FIGURE), () => renderCharacter.patch(body, ctx));
    paintCanvas(ctx.doc, body.querySelector('.hw-of-preview'), OUTFITS[d.outfit], outfit.facingOf(sc), outfit.PREVIEW_SCALE, dyesFor(d.outfit));
    patchGlow(body, ctx, () => renderCharacter.patch(body, ctx));
  } else if (sc.tab === 'titles') {
    const ti = TITLES.show(paneOf(body, 'titles'), (m) => m.titlesHtml(iron), () => ctx.refresh('character'));
    if (ti) ti.patchTitles(body, ctx, sc);
  }
  else if (sc.tab === 'faction') {
    const f = FACTION.show(paneOf(body, 'faction'), (m) => m.factionHtml(), () => ctx.refresh('character'));
    if (f) f.patchFaction(body, ctx, sc);
  }
  else if (sc.tab === 'talents') patchTalents(body, ctx, sc);
  else patchDeaths(body, ctx, sc);
};

renderCharacter.events = Object.freeze(['input']);

renderCharacter.act = function actCharacter(ctx, body, action, ev, el) {
  const sc = scratchOf(ctx.character);
  const repaint = () => renderCharacter.patch(body, ctx);
  if (action === 'cs-sheet-retry' && ev.type === 'click') { retrySheet(sc); repaint(); return true; }
  if (action === 'cs-tab' && ev.type === 'click') { sc.tab = el.getAttribute('data-tab'); sc.msg = ''; leaveAsks('character'); repaint(); return true; }
  if (sc.tab === 'outfit' && ev.type === 'click' && actGlow(ctx, action, el, repaint)) return true;
  const outfit = OUTFIT.shown(paneOf(body, 'outfit')), faction = FACTION.shown(paneOf(body, 'faction')), titles = TITLES.shown(paneOf(body, 'titles'));
  if (sc.tab === 'outfit' && outfit && outfit.actOutfit(ctx, sc, action, ev, el, repaint)) return true;
  if (sc.tab === 'titles' && titles && titles.actTitles(ctx, sc, action, ev, el, repaint)) return true;
  if (sc.tab === 'faction' && faction && faction.actFaction(ctx, sc, action, ev, el, repaint)) return true;
  if (sc.tab === 'talents' && actTalents(ctx, sc, action, ev, el, repaint)) return true;
  if (sc.tab === 'deaths' && actDeaths(sc, action, ev, el, repaint)) return true;
  return false;
};
