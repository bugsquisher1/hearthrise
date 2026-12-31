// ════════════════════════════════════════════════════════════════════════
// src/app/hero-create.js — THE CREATION STEP (Tyler 2026-10-20).
//
// "Creating a hero opens a short step: type a name, pick colours for Head,
// Body, Legs and Feet, see the hero update as you pick. The hero enters town
// only after you confirm." THE WEAPON PICK (GR-24, chapter 08 section 2.1): one
// card for each way to fight (src/data/how-to-play.js STARTER_PICKS), none picked
// for the player, the Club marked "Recommended"; Enter town waits for a pick.
// No class is locked: every hero owns every practice weapon and the one in hand
// sets how it fights.
// ONE HERO FIRST (Tyler RD-Q6 a, 2026-11-22): this step makes the account's first
// hero. Heroes two to four are recruited in one press at Level 5, in the game
// (src/shell/windows/recruits-pane.js, 1053-recruits.sql, 1136-recruit-any-count.sql); this
// step makes them only where the server says no press fills the slot (slot-offer.js rowsShown).
//
// The step is a form over the characters card. Nothing it holds is authority:
// Confirm sends ONE intent a hero (AccountSession.create → hr_create_hero) with
// the name, the four dye indices and the set picked; the server checks the name
// (moderation, uniqueness), the colours, the slot and the set, and pays the kit
// once (1038-start-kits.sql). A refusal keeps the step open with its reason.
//
// PURE of globals: the document and the dye colours are handed in. Its classes
// are hero-* (src/styles/app.css), never the chat's hc-*: the two once shared
// the prefix, and the step's .hc-body laid every chat line out (2026-10-24).
// ════════════════════════════════════════════════════════════════════════

import { HOW_YOU_FIGHT, HOW_YOU_FIGHT_ROWS, STARTER_PICKS, START_GOLD } from '../data/how-to-play.js';
import { STARTER_SETS } from '../data/start-kit.js';
import { escapeHtml as esc, roveStep } from '../utils/dom.js';
import { whole } from '../render/format.js';
import { BASE_REGIONS, DYE_COUNT, REGION_LABEL, REGION_PIECE, HERO_DYES_SHOWN, OUTFIT_ROWS, lookColors, startColors, swatchColors } from '../data/outfits.js';
import { OUTFITS, ROLE_OUTFIT, WEAPON_OUTFIT, starterLook, starterLooks } from '../data/hunt-outfits.js';
import { refusalWords } from '../shell/intent-words.js';
import { outfitArt, outfitMasks, drawOutfit, drawFigure, outfitHead } from '../render/outfit-sprite.js';
import { createWorldType, typeCovers, typeWidth, typeScale } from '../render/world-type.js';
import { loadAtlasSet } from '../world/atlas.js';
import { focusOffTouch } from './sign-in.js';
import { t } from '../render/player-text.js';

/* The preview's whole-number scale: a 64 px sprite at 3 = 192 px; each way's card at 1. */
export const PREVIEW_SCALE = 3;
/* WHAT A NEW HERO WEARS before a pick: the tank's (hero-look.js, tests/hero-colors.mjs holds the two equal); a pick wears its way's (outfitFor). */
export const START_OUTFIT = ROLE_OUTFIT.tank;
/* The way to fight a starter set plays (HOW_YOU_FIGHT: its role), so the preview wears that way's outfit. Pure. */
const styleOf = (set) => HOW_YOU_FIGHT.find((r) => r.weapons.includes((STARTER_SETS[set] || [])[0])) || null;
export const outfitFor = (set) => { const st = styleOf(set); return WEAPON_OUTFIT[set] || (st && ROLE_OUTFIT[st.role]) || START_OUTFIT; };
/* NO GEAR BEFORE A PICK (designer re-read 2026-12-11: the knight's sword and shield stood in the preview before the player picked anything):
   until a way to fight is picked the preview is a BLANK FIGURE, a flat silhouette in the hint ink with its weapon's pixels cut away
   (render/outfit-sprite.js drawFigure; the weapon key set BLANK_CUT). The berserker's body, whose weapons are the smallest cut. */
export const BLANK_OUTFIT = 'berserker';
export const BLANK_CUT = 'hunt-weapons';
const BLANK_ALPHA = 0.5;
/* the head and shoulders of a hero's frame, on a look's button: px a side, from the column x and two rows over the head */
const BUST = Object.freeze({ x: 19, px: 26 });
/** What the big preview draws for `set` (the way picked, or null) in the look at place `at` (hunt-outfits.js starterLook): { sprite, blank }. Pure. */
export const previewLook = (set, at = 0) => (set ? { sprite: OUTFITS[starterLook(outfitFor(set), at)], blank: false } : { sprite: OUTFITS[BLANK_OUTFIT], blank: true });

/** Every sprite this step draws, named to the loader: a new weapon's hero is in a wardrobe set, which loads only for a sprite drawn from it. */
export const CARD_SPRITES = Object.freeze([...new Set([BLANK_OUTFIT, ...STARTER_PICKS.map((r) => outfitFor(r.set))].map((id) => OUTFITS[id]))]);

const NAME_REASON = Object.freeze({
  short: 'heroes.name_short',
  long: 'heroes.name_long',
  charset: 'heroes.name_charset',
  reserved: 'heroes.name_reserved',
  blocked: 'heroes.name_blocked',
});

/** The words a refusal shows, from the one refusal table (src/data/refusal-words.js). Pure. */
/** The step's line after a weapon is picked: "Pick how this hero fights first" is answered, so it goes; any other line stays. Pure. */
export const lineAfterPick = (line) => (line === t('heroes.pick_needed') ? '' : line);
/** Play stands back until there is a name and a weapon (round 10: a phone player pressed it twice and was refused twice). A press still says what is missing. Pure. */
export const playWaits = (set, name) => !set || name.trim().length < 3;
/** ...and after a name edit: only the pick-first line stays ("Name taken" stood under a new name). Pure. */
export const lineAfterName = (line) => (line === t('heroes.pick_needed') ? line : '');

export function refusalText(r) {
  if (!r) return t('heroes.create_failed');
  if (r.reason === 'bad_name') return t(NAME_REASON[r.nameReason] || 'heroes.name_blocked');
  if (r.reason === 'bad_set') return t('heroes.bad_set');
  return refusalWords(r.reason);
}

/**
 * The picks as the renderer wants them: per BASE_REGIONS index, the dye token's colour. Pure.
 * @param {{ head: number, body: number, legs: number, feet: number }} colors  the dye indices
 * @param {(token: string) => string} colorOf  a --dye-N token's value, '#rrggbb'
 */
export function previewDyes(colors, colorOf) {
  return BASE_REGIONS.map((g) => String(colorOf('dye-' + colors[g]) || '').trim() || null);
}

/** The outfit a new hero starts in (`set`: the way picked). Before a pick the outfit is the weapon's to set, so no outfit is named (audit
    2026-11-29 R-20: "Starting outfit: Plate Harness" stood over every weapon until one was picked). Pure. */
export function startWords(set, at = 0) {
  if (!set) return t('heroes.create_start_none');
  return OUTFIT_ROWS[starterLook(outfitFor(set), at)].label;
}

/** One label/value row. Pure. */
const factHtml = (label, value, cls = '') => '<div class="hero-fact' + (cls ? ' ' + cls : '') + '"><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>';

/** The form's rows: the outfit and the starting gold. Pure. */
export function startRowsHtml(set) {
  return '<dl class="hero-facts">' + factHtml(t('heroes.create_start'), startWords(set), 'hero-note')
    + factHtml(t('heroes.create_gold'), t('heroes.create_gold_n', { gold: whole(START_GOLD) }), 'hero-purse') + '</dl>';
}

/** A color region's legend on the outfit the big preview wears (`set`: the way picked, or none yet): the part it dyes there ("Head: Plume"),
    else the region's plain piece ("Legs: Pants"). The parts are the outfit row's (outfits.js OUTFIT_ROWS), the same the masks key
    (tests/hero-colors.mjs HC-ART). Pure. */
export function regionWords(g, set, at = 0) {
  const row = OUTFIT_ROWS[set ? starterLook(outfitFor(set), at) : START_OUTFIT];
  return t('heroes.create_region_part', { region: REGION_LABEL[g], part: (row && row.parts[g]) || REGION_PIECE[g] });
}

/** ONE RULE FOR EVERY COLOR PICKER (QA pass 16 A: "Legs: Pants (hidden)" offered a color the hero did not show): the step offers a region only
    where the outfit the big preview wears dyes it, as the Outfit tab does (windows/character/outfit.js lists row.regions). A region it leaves
    as drawn keeps the color it has and comes back when a pick's outfit shows it. Pure. */
export function regionShown(g, set, at = 0) {
  /* before a pick the preview is a blank figure (previewLook): nothing on it dyes, so no color is offered until a way to fight is picked */
  if (!set) return false;
  const row = OUTFIT_ROWS[starterLook(outfitFor(set), at)];
  return !!row && row.regions.includes(g);
}

/** The line where no color is offered: before a pick, what to do first (a phone's Pick colors showed an empty page, audit 2026-12-18); else '',
    for every starting outfit takes colors (tests/hero-creation.mjs H-C7). Pure. */
export const noColorsWords = (set) => (set ? '' : t('heroes.colors_pick_first'));

/** The color pickers as drawn for `colors` (the dye indices) and `set` (the way picked, or null): a region the outfit shown leaves as drawn is
    hidden (regionShown), and before a pick the step says what to do first. The pick moves the same marks in place (renderHeroCreate). Pure. */
export function colorsHtml(colors, set) {
  const none = noColorsWords(set);
  return '<div class="hero-colors">' + BASE_REGIONS.map((g) => '<fieldset class="hero-region"' + (regionShown(g, set) ? '' : ' hidden') + '><legend>'
    + '<span class="hero-region-k" aria-hidden="true">' + REGION_LABEL[g] + '</span><span class="hero-region-says" data-hero-legend="' + g + '">' + regionWords(g, set) + '</span></legend>'
    + '<div class="hero-dyes" role="radiogroup" aria-label="' + t('heroes.create_dyes', { region: REGION_LABEL[g] }) + '">' + swatchesHtml(g, colors[g]) + '</div></fieldset>').join('')
    + '<p class="hero-no-colors"' + (none ? '' : ' hidden') + '>' + esc(none) + '</p></div>';
}

/** One card a way to fight (STARTER_PICKS): the hero it makes, drawn in the colors picked (the pictures stood apart under the preview and three
    of seven new players pressed them, 2026-12-22: they did nothing; now the picture is the card's), its name and mark, what it does and uses, its honest tag and its cost line.
    `picked`: the set pressed, or null (the first hero has none until the player picks). Pure. */
export function pickCardsHtml(picked) {
  return '<div class="hero-ways" role="group" aria-label="' + t('heroes.create_pick') + '">'
    + STARTER_PICKS.map((r) => '<button type="button" class="hero-way" data-hero-set="' + r.set + '" aria-pressed="' + (picked === r.set) + '"'
      /* its accessible name is the weapon and what it does, never the whole card read run together (QA pass 6) */
      + ' aria-label="' + esc(r.name + ', ' + r.does) + '"'
      + (r.cost ? ' title="' + esc(r.cost) + '"' : '') + '>'
      + '<span class="hero-way-look" aria-hidden="true"><canvas data-hero-outfit="' + outfitFor(r.set) + '" width="64" height="64"></canvas></span><span class="hero-way-words">'
      + '<b>' + esc(r.name) + '</b>' + (r.mark ? ' <span class="hero-way-mark">' + esc(r.mark) + '</span>' : '')
      + '<span class="hero-way-does">' + esc(r.does) + '</span>' + (r.uses ? '<span class="hero-way-uses">' + esc(r.uses) + '</span>' : '')
      + (r.tag ? '<span class="hero-way-tag">' + esc(r.tag) + '</span>' : '')
      + '</span></button>').join('') + '</div>';
}

/** The looks a new hero with `set` picks from, each its own small figure (none where its weapon was drawn once); `at`: the place picked. Pure. */
export function looksHtml(set, at) {
  const all = set ? starterLooks(outfitFor(set)) : [];
  return all.length < 2 ? '' : all.map((id, i) => '<button type="button" class="hero-lookpick" role="radio" data-hero-lookpick="' + i + '" aria-label="' + esc(OUTFIT_ROWS[id].label) + '" title="' + esc(OUTFIT_ROWS[id].label) + '" aria-checked="' + (id === starterLook(all[0], at))
    + '"><canvas data-hero-face="' + id + '" width="' + BUST.px + '" height="' + BUST.px + '"></canvas></button>').join('');
}

/** One region's colors (`g`, `at` the dye picked) as a radio group that is ONE Tab stop (QA pass 14: name to Enter town was 72 Tabs, 64 of
    them colors): the picked one alone is a stop, and the arrows move the pick (renderHeroCreate onKey, utils/dom.js roveStep). Pure. */
export function swatchesHtml(g, at) {
  let h = '';
  for (let i = 0; i < DYE_COUNT; i++) {
    h += '<button type="button" class="hero-dye" role="radio" data-hero-region="' + g + '" data-hero-dye="' + i + '" style="--hero-dye: var(--dye-' + i + ')"'
      + ' aria-label="' + t('door.color', { regionlabel: REGION_LABEL[g], i: i + 1 }) + '" aria-checked="' + (at === i) + '" tabindex="' + (at === i ? 0 : -1) + '"></button>';
  }
  return h;
}

/** The "How this hero fights" column: the rule, then the cards to pick from (the account's hero slots are the Characters screen's line, not
    this step's: art review 2026-11-21 #4, the room is the cards'). Pure. */
export function howYouFightHtml(picked = null) {
  return '<section class="hero-how" aria-labelledby="hero-how-title"><h2 class="hero-how-title hs-sub" id="hero-how-title">' + t('heroes.create_pick') + '</h2>'
    + '<dl class="hero-how-lead hero-facts">' + HOW_YOU_FIGHT_ROWS.map(([k, v]) => factHtml(t('heroes.create_' + k), t('heroes.create_' + v))).join('') + '</dl>'
    + pickCardsHtml(picked)
    + '<p class="hero-how-more" hidden>' + t('heroes.create_more') + '</p></section>';
}

/* While words wait below the step's fold, its cue says so: a phone's scrollbar shows only during a swipe (phone panel v0.2.83: "nothing shows that it scrolls"). Returns the detach. */
function watchHowMore(card) {
  const body = card.querySelector('.hero-body'), more = body && body.querySelector('.hero-how-more');
  const win = body && body.ownerDocument.defaultView;
  if (!more || !win || !win.ResizeObserver) return () => {};
  const sync = () => {
    const below = body.scrollHeight - body.clientHeight - body.scrollTop - (more.hidden ? 0 : more.offsetHeight);
    const hide = below <= 1;
    if (more.hidden !== hide) more.hidden = hide;
  };
  const ro = new win.ResizeObserver(sync);
  ro.observe(body);
  body.addEventListener('scroll', sync, { passive: true });
  sync();
  return () => { ro.disconnect(); body.removeEventListener('scroll', sync); };
}

/* THE NAME OVER THE PREVIEW (visual program #5, type; lane/visual-type 2026-12-10): the name typed stands over the preview hero's head in the
   World's own letters (src/render/world-type.js), where the World puts a name (PLATE_LIFT art px over the head, canvas-backend.js overlay), so
   the player sees the hero as it will stand in town. At the preview's scale, or the largest whole scale under it a long name fits in, never
   under the type's floor (`dpr`: the canvas's px per CSS px as shown); a name too long even there ends in an ellipsis. Null: no name, no head
   yet, or a letter the type lacks (the server's name rule refuses those, and says why). Pure. */
const PLATE_LIFT = 3;
export function previewPlate(name, { width, scale, head, dpr = 1 }) {
  let text = String(name || '').trim().replace(/\s+/g, ' ');
  if (!text || !head || !typeCovers(text, 'plate')) return null;
  const least = typeScale(1, dpr, 'plate');
  let z = Math.max(least, Math.floor(scale));
  while (z > least && typeWidth(text, 'plate') * z > width) z--;
  while (text.length > 2 && typeWidth(text, 'plate') * z > width) text = text.replace(/.…?$/u, '').trimEnd() + '…';
  return { text, z, x: Math.round(head.cx * scale), y: Math.round((head.top - PLATE_LIFT) * scale) };
}

/* THE PREVIEW IS THE REAL HERO (newcomer panel 2026-11-01: a picked blue never showed): the outfit a new hero starts in, and each way's on its card, in the World's own
   recolour, once the art and the masks have landed, and the name typed over it (previewPlate). Returns the repaint. Nothing it draws is authority. */
function previewer(card, picks, colorOf, pickedOf, atOf, nameOf) {
  let art = null, masks = null;
  const doc = card.ownerDocument;
  const version = new URL(import.meta.url).searchParams.get('v') || '';
  const big = card.querySelector('.hero-preview');
  const shown = () => (big && big.clientWidth > 0 ? big.width / big.clientWidth : 1);   // the canvas's px per CSS px as laid out
  const type = createWorldType({ doc, keep: 8, dpr: shown });
  let cut = null;
  const dyesOn = (outfit) => { const c = lookColors(outfit, startColors(outfit, picks)); return c && previewDyes(c, colorOf); };
  const bust = (sprite) => { const head = outfitHead(art, sprite, doc); return [BUST.x, head ? Math.max(0, head.top - 2) : 0, BUST.px, BUST.px]; };
  const repaint = () => {
    if (!art) return;
    const look = previewLook(pickedOf(), atOf());
    if (look.blank) drawFigure(big, art, look.sprite, { dir: 's', scale: PREVIEW_SCALE, cut, fill: String(colorOf('ink-3') || '').trim() || undefined, alpha: BLANK_ALPHA });
    else drawOutfit(big, art, look.sprite, { dir: 's', scale: PREVIEW_SCALE, dyes: dyesOn(starterLook(outfitFor(pickedOf()), atOf())), masks });
    const plate = previewPlate(nameOf(), { width: big.width, scale: PREVIEW_SCALE, head: outfitHead(art, look.sprite), dpr: shown() });
    const fill = String(colorOf('world-plate-self') || '').trim(), line = String(colorOf('world-plate-line') || '').trim();
    if (plate && fill && line) type.draw(big.getContext('2d'), plate.text, plate.x, plate.y, { face: 'plate', fill, line, z: plate.z });
    for (const c of card.querySelectorAll('[data-hero-outfit]')) { const id = c.getAttribute('data-hero-outfit'); drawOutfit(c, art, OUTFITS[id], { dir: 's', scale: 1, dyes: dyesOn(id), masks }); }
    for (const c of card.querySelectorAll('[data-hero-face]')) { const id = c.getAttribute('data-hero-face'); drawOutfit(c, art, OUTFITS[id], { dir: 's', scale: 1, dyes: dyesOn(id), masks, crop: bust(OUTFITS[id]) }); }
  };
  /* the other looks of the way picked, asked for once it is picked: a hero set each */
  let cast = CARD_SPRITES;
  const load = () => {
    const more = pickedOf() ? starterLooks(outfitFor(pickedOf())).map((id) => OUTFITS[id]).filter((s) => !cast.includes(s)) : [];
    if (!more.length && art) return;
    const mine = cast = cast.concat(more);
    outfitArt(doc, version, mine).then((a) => { if (mine === cast) { art = a; repaint(); } }).catch(() => { /* the canvases stay blank */ });
    outfitMasks(doc, version, mine).then((m) => { if (mine === cast) { masks = m; repaint(); } }).catch(() => { /* drawn as it is */ });
  };
  if (big) {
    load();
    loadAtlasSet({ doc, version }, BLANK_CUT).then((k) => { cut = k; repaint(); }).catch(() => { /* the blank keeps its weapon's outline */ });
  }
  return { repaint, load };
}

/**
 * Render the creation step into `card` (the characters card).
 * @param card  the .auth-card element
 * @param o  the step's hooks: slot; colorOf (token) -> '#rrggbb'; create (name, colors, key, set, slot?) -> Promise of ok, reason, nameReason;
 *            done () (the hero exists: play it); back () (return to the characters); dyes (the strips and preview: outfits.js HERO_DYES_SHOWN)
 * @returns an object with colors () (the picked indices) and destroy ()
 */
export function renderHeroCreate(card, o) {
  const picks = {};   // the colors pressed, a region each; the rest are the outfit's (data/outfits.js startColors)
  /* the first choice a player makes is theirs: no way is picked for them */
  let picked = null, at = 0;   // at: the place picked in a way's looks (starterLook)
  const lookNow = () => starterLook(outfitFor(picked), at);
  const colorsNow = () => startColors(lookNow(), picks);
  const dyes = o.dyes === undefined ? HERO_DYES_SHOWN : o.dyes === true;
  card.innerHTML = '<h1 class="auth-title">' + t('heroes.create_title') + '</h1>'
    /* a phone's step shows one thing at a time: its own layout of the same step (Tyler 2026-10-25), not a smaller desktop */
    + (dyes ? '<button type="button" class="hh-tool hero-pick" aria-pressed="false">' + t('controls.pick_colors') + '</button>' : '')
    + '<div class="hero-body">'
    + (dyes ? '<div class="hero-look"><canvas class="hero-preview" width="' + 64 * PREVIEW_SCALE + '" height="' + 64 * PREVIEW_SCALE + '" role="img" aria-label="' + t('heroes.create_preview') + '"></canvas>'
      + '<div class="hero-looks" role="radiogroup" aria-label="' + t('heroes.create_start') + '" hidden></div>'
      + startRowsHtml(picked) + '</div>' : '')
    + '<div class="hero-form">'
    + '<label class="auth-field">' + t('heroes.create_name') + '<input type="text" class="hero-name" maxlength="20" autocomplete="off" spellcheck="false" placeholder="' + t('heroes.create_name_hint') + '"></label>'
    + (dyes ? colorsHtml(colorsNow(), picked) : '')
    + '</div>' + howYouFightHtml(picked) + '</div>'
    + '<p class="auth-message" role="status" aria-live="polite"></p>'
    + '<div class="auth-foot"><button type="button" class="auth-link hero-back">' + t('controls.back') + '</button>'
    + '<button type="button" class="hh-tool is-primary auth-submit is-go hero-confirm">' + t('heroes.create_go') + '</button></div>';
  const input = card.querySelector('.hero-name');
  const msg = card.querySelector('.auth-message');
  const confirm = card.querySelector('.hero-confirm');
  let busy = false;
  let gone = false;
  /* THE PRESS MOVES ON (friends' panel 2026-11-01: on a slow line the hero was made, the button came back live, and the second press said "That name is taken").
     `made`: the server said yes, so no press ever asks again; `tried`: a press whose answer never came keeps its key, so the server replays its answer. */
  let made = false;
  let tried = null;
  const pressWords = confirm.textContent;
  const hold = (words) => { busy = true; confirm.disabled = true; confirm.textContent = words; };
  const release = () => { busy = false; confirm.disabled = false; confirm.textContent = pressWords; };
  async function enter() {
    hold(t('heroes.entering'));
    let went;
    try { went = await o.done(); } catch (e) { went = false; }
    if (gone || went !== false) return;
    release();
    msg.textContent = t('heroes.enter_failed');
  }
  const { repaint, load } = previewer(card, picks, o.colorOf, () => picked, () => at, () => input.value);
  const paintColors = () => {
    const worn = swatchColors(lookNow(), colorsNow());
    for (const b of card.querySelectorAll('[data-hero-dye]')) {
      const on = worn[b.getAttribute('data-hero-region')] === Number(b.getAttribute('data-hero-dye'));
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    repaint();
  };

  /* what follows the way picked and its look: the outfit's name, the looks to pick from, and the parts that take a color */
  const paintLook = () => {
    const note = card.querySelector('.hero-note dd'), looks = card.querySelector('.hero-looks');
    if (note) note.textContent = startWords(picked, at);
    if (looks) {
      const held = looks.contains(card.ownerDocument.activeElement);
      looks.innerHTML = looksHtml(picked, at);
      looks.hidden = !looks.firstChild;
      for (const b of looks.children) /** @type {HTMLElement} */ (b).tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1;
      if (held && looks.firstChild) /** @type {HTMLElement} */ (looks.querySelector('[aria-checked="true"]')).focus();
    }
    for (const lg of card.querySelectorAll('[data-hero-legend]')) {
      const g = lg.getAttribute('data-hero-legend'), fs = lg.closest('.hero-region');
      lg.textContent = regionWords(g, picked, at);
      if (fs) fs.hidden = !regionShown(g, picked, at);
    }
    load();
    paintColors();
  };

  const ready = () => confirm.toggleAttribute('data-wait', playWaits(picked, input.value));
  ready();

  async function submit() {
    if (busy || gone) return;
    msg.textContent = '';
    if (made) { enter(); return; }
    const name = input.value.trim().replace(/\s+/g, ' ');
    if (name.length < 3) { msg.textContent = t(NAME_REASON.short); input.focus(); return; }
    /* the first choice a player makes is theirs: nothing is picked for them, and Enter town says so */
    if (!picked) { msg.textContent = t('heroes.pick_needed'); /* on a touch screen the focus ring alone looked like a weapon chosen */ const w = card.querySelector('.hero-way'); if (w) focusOffTouch(w); return; }
    hold(t('heroes.creating'));   // stays off until the server answers
    if (!tried || tried.name !== name || tried.set !== picked) tried = { name, set: picked, key: globalThis.crypto.randomUUID() };
    const r = await o.create(name, colorsNow(), tried.key, picked, lookNow() === outfitFor(picked) ? null : lookNow());
    if (gone) return;
    if (r && (r.ok || r.reason === 'already_created')) { made = true; enter(); return; }
    /* An answered refusal is final for that key; a lost answer keeps it (`answered`: account-session.js create). */
    if (r && r.answered) tried = null;
    release();
    msg.textContent = refusalText(r);
  }

  const onClick = (e) => {
    const sw = e.target.closest('[data-hero-dye]');
    if (sw) {
      const g = sw.getAttribute('data-hero-region');
      const i = Number(sw.getAttribute('data-hero-dye'));
      if (!BASE_REGIONS.includes(g) || !Number.isInteger(i)) return;
      picks[g] = i;
      paintColors();
      return;
    }
    const way = e.target.closest('[data-hero-set]');
    if (way) {
      const set = way.getAttribute('data-hero-set');
      if (!STARTER_SETS[set] || made) return;
      picked = set; ready();
      msg.textContent = lineAfterPick(msg.textContent);
      for (const b of card.querySelectorAll('[data-hero-set]')) b.setAttribute('aria-pressed', String(b === way));
      const none = card.querySelector('.hero-no-colors');
      if (none) { none.textContent = noColorsWords(picked); none.hidden = !none.textContent; }
      paintLook();
      return;
    }
    const face = e.target.closest('[data-hero-lookpick]');
    if (face) {
      if (busy || made) return;
      at = Number(face.getAttribute('data-hero-lookpick'));
      paintLook();
      return;
    }
    const pick = e.target.closest('.hero-pick');
    if (pick) {
      const on = card.classList.toggle('is-picking');
      pick.setAttribute('aria-pressed', String(on));
      pick.textContent = on ? t('heroes.create_pick') : t('controls.pick_colors');
      return;
    }
    if (e.target.closest('.hero-confirm')) submit();
    else if (e.target.closest('.hero-back')) o.back();
  };
  const onKey = (e) => {
    if (e.key === 'Enter' && e.target === input) submit();
    const mod = e.altKey || e.ctrlKey || e.metaKey, face = mod ? null : e.target.closest('[data-hero-lookpick]'), sw = mod ? null : e.target.closest('[data-hero-dye]');
    if (face) {   // the looks are ONE Tab stop too: an arrow picks the next
      const all = Array.from(face.parentElement.children), to = roveStep(e.key, all.indexOf(face), all.length, all.length);
      if (to >= 0) { e.preventDefault(); /** @type {HTMLElement} */ (all[to]).click(); }
      return;
    }
    if (!sw) return;
    /* a region's colors are ONE Tab stop: an arrow picks the next one, Up and Down a row as they stand on screen */
    const row = Array.from(sw.parentElement.querySelectorAll('[data-hero-dye]')), top = row[0].offsetTop;
    const to = roveStep(e.key, row.indexOf(sw), row.length, Math.max(1, row.filter((b) => b.offsetTop === top).length));
    if (to < 0) return;
    e.preventDefault();
    picks[sw.getAttribute('data-hero-region')] = Number(row[to].getAttribute('data-hero-dye'));
    paintColors();
    row[to].focus();
  };
  card.addEventListener('click', onClick);
  card.addEventListener('keydown', onKey);
  const onName = () => { msg.textContent = lineAfterName(msg.textContent); ready(); repaint(); };
  input.addEventListener('input', onName);
  focusOffTouch(input);
  const unwatchHow = watchHowMore(card);
  return {
    colors: colorsNow,
    picked: () => picked,
    destroy() { gone = true; unwatchHow(); card.removeEventListener('click', onClick); card.removeEventListener('keydown', onKey); input.removeEventListener('input', onName); },
  };
}
