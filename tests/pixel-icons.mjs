#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/pixel-icons.mjs — EVERY ITEM HAS A PIXEL-WORLD ICON, AND IT IS A LEGAL ONE
//
//   node tests/pixel-icons.mjs             the shipped set obeys the contract
//   node tests/pixel-icons.mjs --selftest  planted defects each trip their named rule
//
// The item icons are the pixel-world set (Tyler, 2026-10-14): one 32x32 PNG per
// ITEMS key at assets/icons-bundle/pixel/items/<id>.png, snapped to the locked
// world palette (art/world/palette.json), binary alpha, shown at x2 with
// image-rendering: pixelated. The filename is derived from the id, so this guard
// is the whole manifest:
//   missing   an ITEMS key with no icon file (the shelf would fall back to a glyph)
//   orphan    an icon file for no ITEMS key (a rename that left the art behind)
//   size      a PNG that is not 32x32
//   palette   an opaque pixel outside the locked palette
//   alpha     a partially transparent pixel (the world's art has none)
//   empty     an icon with no pixels at all
//   switch    src/data/item-art.js lost its one switch (the client that wired it was
//             deleted 2026-10-17; the new screens wire it again)
//   duplicate two ids whose icon files are byte-identical: a different item wearing
//             another's art (seven practice-kit weapons shared tier-1 art until 2026-10-21).
//             KNOWN_TWINS lists the pairs still waiting for their own art.
//   wiring    bits.js no longer sends a basic supply id to SUPPLY_DIR, an ability in ABILITY_ART has no
//             32x32 tile, or an ability has no tile at all (it would show a grey glyph beside framed
//             tiles in Configure action, the art audit's gap 3)
//   longbow   items/longbow.png is not what tools/world-art/longbow-icon.mjs draws: the old file was a
//             thick limb over a grey stock and read as a crossbow (player note a43, 2026-10-24); the
//             script is the source, so a hand edit or an old copy of the file is a finding
//   faces     a creature that hunts a ground with a map (its spawns, packs, adds and bosses, called rooms too) and has no head: an empty box in the enemy
//             bar, the Bestiary and Tasks (2026-12-25: a redraw renamed seven drawings, and the head was looked up by the drawing's name)
//   heads     a HEAD_ART id (src/data/monster-art.js) with no creature row, or an id in both head lists; the heads folder also runs
//             the missing, orphan, size, palette, alpha and empty rules (32x32 busts, one file per listed id)
//   drawn     the same for the icons tools/world-art/twin-icons.mjs, march-shield-icons.mjs, ladder-icons.mjs, ability-tiles.mjs and
//             krell-icons.mjs (Lord Krell's two unique pieces) and step-tier-icons.mjs (the step tiers' re-dyed placeholders), job-face-icons.mjs, imbue-icons.mjs, named-piece-icons.mjs and last-pool-part-icons.mjs (re-dyed placeholders; Bellstone Cut's six were re-dyed too until its imported icons landed, 2026-12-15),
//             world-boss-icons.mjs (Mossback's claw and cloaks), arrowhead-icons.mjs (the six arrowheads), tool-icons.mjs (the nine tools and their haft) and import-signature-icons-2026-12-05.mjs (the 46 Signatures' picks, ahead of their rows)
//             draw, and for the factions' icons tools/world-art/faction-icons.mjs finishes
//             and tools/world-art/bow-icons.mjs (the bows that were drawn as crossbows) and cape-icons.mjs (two capes that showed another slot's piece)
//   looks     a weapon, shield, spellbook or weapon Signature whose picture nobody has looked at, or that shows another kind of weapon than
//             the item is (the owner, 2026-12-23: a Willow Longbow under a crossbow's picture; six bows and a hammer were wrong). What each
//             picture shows is written down with its pixels in art/world/weapon-looks.json, so a new or redrawn icon is a finding until
//             someone opens it and says what it shows:  node tests/pixel-icons.mjs --looked willow_longbow=bow
//             Capes and legs too (2026-12-24): the Warband Bulwark, a cape, wore a round shield's picture, and the Cerecloth Robe Bottom a cloak's
//   slotname  a worn piece whose name holds another slot's word (a cape called a Bulwark or a Sash)
//   bowshape  a bow with a stock across its string, or a crossbow with none (counted: a stock cuts the space behind the string in two)
//   cuts      a cut (True, Heavy, Fine ...) whose icon is not its base's with the mark (tools/world-art/cut-icons.mjs): a base redrawn alone
//   factions  src/data/item-art.js FACTION_ART is not exactly the sides (src/data/grounds/shape.js STANDING_SIDES) and the pieces
//             standing buys (src/data/factions.js FACTION_OUTFITS); the factions folder also runs the missing, orphan, size, palette,
//             alpha, empty and duplicate rules (one 32x32 icon per listed id)
//   titles    src/shell/windows/character/title-art.js TITLE_ART is not exactly the titles (src/data/titles.js TITLES); the titles folder also runs the missing,
//             orphan, size, palette, alpha, empty and duplicate rules, and [drawn] holds each badge to what
//             tools/world-art/import-title-badges-2026-12-06.mjs finishes from its pick (one 32x32 badge per title)
//
// The SAME rules (missing, orphan, size, palette, alpha, empty) also hold for the shop's
// basic supplies: one icon per row of src/data/supply-basics.js BASIC_SUPPLIES (salted
// food, thin drinks, plain ammo; they are not items) at assets/icons-bundle/pixel/supplies/.
//
// --selftest plants each defect into a copy of real shipped icons and requires it
// to be caught BY ITS NAMED RULE; the clean copy must stay silent.
//
// mutant-anchors: art/world/weapon-looks.json assets/icons-bundle/pixel/items/ assets/icons-bundle/pixel/heads/ src/data/monster-art.js assets/icons-bundle/pixel/supplies/ assets/icons-bundle/pixel/abilities/ src/data/item-art.js src/shell/windows/character/title-art.js art/world/palette.json tools/world-art/longbow-icon.mjs tools/world-art/twin-icons.mjs tools/world-art/march-shield-icons.mjs tools/world-art/ladder-icons.mjs tools/world-art/ability-tiles.mjs tools/world-art/krell-icons.mjs tools/world-art/step-tier-icons.mjs tools/world-art/arrowhead-icons.mjs tools/world-art/import-signature-icons-2026-12-05.mjs assets/icons-bundle/pixel/factions/ tools/world-art/faction-icons.mjs art/world-src/gen-2026-11-18/faction-icons/picks/ src/data/factions.js assets/icons-bundle/pixel/titles/ tools/world-art/import-title-badges-2026-12-06.mjs art/world-src/gen-2026-12-05/b-icons/picks/ src/data/titles.js
//
// Exit: 0 green · 1 a finding or a mutant escaped · 2 harness.
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job client-guards-2, step "Pixel item icons - mutation proof"):
//  Pixel item icons (2026-10-14): one 32x32, palette-locked, binary-alpha PNG per
//  ITEMS key under assets/icons-bundle/pixel/items/, none orphaned, and the one
//  ITEM_ART_SET switch still wired. --selftest plants a missing icon, an orphan,
//  a 16x16, an off-palette pixel, a partial-alpha pixel, an empty icon and a
//  lost switch.
// ════════════════════════════════════════════════════════════════════════
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodePNG, encodePNG, createImage } from '../tools/world-art/png.mjs';
import { inPalette } from '../tools/world-art/lock.mjs';
import { drawGrid, toImage } from '../tools/world-art/longbow-icon.mjs';
import { DRAW as TWIN_ICONS, toImage as twinImage } from '../tools/world-art/twin-icons.mjs';
import { DRAW as BOW_ICONS } from '../tools/world-art/bow-icons.mjs';
import { DRAW as CAPE_ICONS } from '../tools/world-art/cape-icons.mjs';
import { cutIcons } from '../tools/world-art/cut-icons.mjs';
import { DRAW as LADDER_ICONS } from '../tools/world-art/ladder-icons.mjs';
import { DRAW as MARCH_SHIELD_ICONS } from '../tools/world-art/march-shield-icons.mjs';
import { DRAW as ABILITY_TILES, toImage as tileImage } from '../tools/world-art/ability-tiles.mjs';
import { DRAW as MOLD_ICON, toImage as moldImage } from '../tools/world-art/mold-icon.mjs';
import { DRAW as KRELL_ICONS, toImage as krellImage } from '../tools/world-art/krell-icons.mjs';
import { DRAW as STEP_TIER_ICONS } from '../tools/world-art/step-tier-icons.mjs';
/* the job slice's new goods (lane/k1-job-slice): re-dyed placeholders the Art Director may replace */
import { DRAW as JOB_FACE_ICONS } from '../tools/world-art/job-face-icons.mjs';
import { DRAW as IMBUE_ICONS } from '../tools/world-art/imbue-icons.mjs';
/* the six named pieces past Dawnsteel (lane/retire-dawnsteel-lines, 28-named-pieces.md 2.7): re-dyed placeholders the Art Director may replace */
import { DRAW as NAMED_PIECE_ICONS } from '../tools/world-art/named-piece-icons.mjs';
import { DRAW as LAST_POOL_PART_ICONS } from '../tools/world-art/last-pool-part-icons.mjs';
import { DRAW as WORLD_BOSS_ICONS } from '../tools/world-art/world-boss-icons.mjs';
import { DRAW as KLUB_ICONS } from '../tools/world-art/klappas-klub-icon.mjs';
import { TUNING_SPORK } from '../src/data/tuning-spork.js';
import { DRAW as SPORK_ICONS } from '../tools/world-art/tuning-spork-icon.mjs';
import { DRAW as BELLOWSMOUTH_ICONS } from '../tools/world-art/bellowsmouth-icon.mjs';
import { DRAW as BANDED_ICONS } from '../tools/world-art/banded-weapon-icons.mjs';
/* the ground caches' (lane/hunt-drops-3), cut from the world's own containers */
import { DRAW as CACHE_ICONS } from '../tools/world-art/cache-icons.mjs';
import { DRAW as BANDED_ARMOR_ICONS } from '../tools/world-art/banded-armor-icons.mjs';
import { DRAW as JOURNEYMAN_ICONS } from '../tools/world-art/journeyman-icons.mjs';
import { DRAW as MASTER_ICONS } from '../tools/world-art/master-icons.mjs';
import { DRAW as ARROWHEAD_ICONS, toImage as arrowheadImage } from '../tools/world-art/arrowhead-icons.mjs';
/* a bolt for every arrow rung (lane/crossbow-bolts), the Iron Bolts' icon in each metal */
import { DRAW_IMG as BOLT_ICONS, DRAW_PLAIN as PLAIN_BOLT_ICONS } from '../tools/world-art/bolt-icons.mjs';
import { DRAW as TOOL_ICONS } from '../tools/world-art/tool-icons.mjs';
import { SIGNATURE_PICK_IDS, signaturePick as signatureImage } from '../tools/world-art/import-signature-icons-2026-12-05.mjs';
/* the 46 Signatures are PixelLab picks finished by their importer: the file must hold exactly what the importer writes */
const SIGNATURE_ICONS = Object.freeze(Object.fromEntries(SIGNATURE_PICK_IDS.map((id) => [id, () => id])));
import { SUPPLY_PICK_IDS, supplyPick } from '../tools/world-art/import-item-icons-2026-12-05.mjs';
/* the Shop's food and drinks are picks too: each file holds exactly what the importer writes */
const SUPPLY_PICK_ICONS = Object.freeze(Object.fromEntries(SUPPLY_PICK_IDS.map((id) => [id, () => id])));
import { factionIcon } from '../tools/world-art/faction-icons.mjs';
import { FACTION_ART, SIGN_DIR, SIGN_OF } from '../src/data/item-art.js';
import { STATUSES } from '../src/data/statuses.js';
import { signOf } from '../src/shell/widgets/iron-effects.js';
import { TITLE_ART } from '../src/shell/windows/character/title-art.js';
import { titleBadge } from '../tools/world-art/import-title-badges-2026-12-06.mjs';
import { TITLES } from '../src/data/titles.js';
import { STANDING_SIDES } from '../src/data/grounds/shape.js';
import { FACTION_OUTFITS } from '../src/data/factions.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = 'assets/icons-bundle/pixel/items';
const SUPPLY = 'assets/icons-bundle/pixel/supplies';
const HEADS = 'assets/icons-bundle/pixel/heads';
const ABILITY = 'assets/icons-bundle/pixel/abilities';
/* every sign a status effect or a task can ask for, and no other */
const SIGN_ART = [...new Set([...Object.values(SIGN_OF), ...Object.keys(STATUSES).map((id) => signOf({ kind: 'status', id }).slice(SIGN_DIR.length, -4))])];
const FACTION = 'assets/icons-bundle/pixel/factions';
const TITLE = 'assets/icons-bundle/pixel/titles';
/** The title badges' finish as checkDrawn's pair: each id "draws" itself, titleBadge finishes its pick. */
const TITLE_DRAW = Object.fromEntries(TITLE_ART.map((id) => [id, () => id]));

/** The title badge list `list` against the titles: exactly those ids (a title with no badge falls back to a glyph on its row). */
export function checkTitleList(list, titles = Object.keys(TITLES)) {
  const out = [];
  for (const id of titles) if (!list.includes(id)) out.push({ rule: 'titles', id, detail: id + ' is a title with no badge in TITLE_ART (title-art.js)' });
  for (const id of list) if (!titles.includes(id)) out.push({ rule: 'titles', id, detail: id + ' is in TITLE_ART and is no title (src/data/titles.js)' });
  return out;
}
/** The factions' finish as checkDrawn's pair: each id "draws" itself, factionIcon finishes its pick. */
const FACTION_DRAW = Object.fromEntries(FACTION_ART.map((id) => [id, () => id]));

/** The faction icon list `list` against the sides and the pieces: exactly those ids (a side or piece with no icon falls back to a glyph). */
export function checkFactionList(list, sides = STANDING_SIDES, pieces = Object.keys(FACTION_OUTFITS)) {
  const want = [...sides, ...pieces], out = [];
  for (const id of want) if (!list.includes(id)) out.push({ rule: 'factions', id, detail: id + ' is a side or a piece with no icon in FACTION_ART (src/data/item-art.js)' });
  for (const id of list) if (!want.includes(id)) out.push({ rule: 'factions', id, detail: id + ' is in FACTION_ART and is no side or piece (src/data/factions.js)' });
  return out;
}
/** Pairs of items that share one icon. The second of each is a later or cut item no hero can reach today, so the two never
    share a shelf (src/data/catalogue-coherence.js reachableSources); it gets its own when it opens. A new pair is a finding. */
const KNOWN_TWINS = [
  ['graypelt_cloak', 'woolen_cloak'],
  ['torn_company_badge', 'warlord_badge']];

/** Byte-identical icon files under two ids, except the listed twins. */
export function checkDuplicates(dir, ids, twins = KNOWN_TWINS) {
  const out = [], seen = new Map();
  const allowed = (a, b) => twins.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  for (const id of ids) {
    let bytes;
    try { bytes = readFileSync(join(dir, id + '.png')).toString('base64'); } catch { continue; }
    if (seen.has(bytes) && !allowed(seen.get(bytes), id)) out.push({ rule: 'duplicate', id, detail: id + '.png is byte-identical to ' + seen.get(bytes) + '.png' });
    else if (!seen.has(bytes)) seen.set(bytes, id);
  }
  return out;
}

/** Pictures of what the bag shows from a server row and never as an item, so ITEMS has no key for them; every item rule holds them too.
    scroll_of_wrongful_death: 2380-death-scrolls.sql, drawn by src/shell/windows/inventory/scroll-door.js. */
const SERVER_ROW_ART = Object.freeze(['scroll_of_wrongful_death', 'hearth_mold']);

/** The supply icons in `dir` against BASIC_SUPPLIES' ids `sids`: the item rules, plus no shared art. */
export function checkSupplies(dir, sids) {
  return [...checkIcons(dir, sids), ...checkDuplicates(dir, sids)];
}

/** Findings for the icon folder `dir`, against the item ids `ids`. */
export function checkIcons(dir, ids) {
  const out = [];
  const files = new Set(readdirSync(dir).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)));
  for (const id of ids) if (!files.has(id)) out.push({ rule: 'missing', id, detail: 'no ' + id + '.png' });
  const known = new Set(ids);
  for (const f of files) if (!known.has(f)) out.push({ rule: 'orphan', id: f, detail: f + '.png belongs to no item' });
  for (const id of ids) {
    if (!files.has(id)) continue;
    let img;
    try { img = decodePNG(readFileSync(join(dir, id + '.png'))); } catch (e) { out.push({ rule: 'size', id, detail: 'not a decodable PNG: ' + e.message }); continue; }
    if (img.width !== 32 || img.height !== 32) { out.push({ rule: 'size', id, detail: `${img.width}x${img.height}, want 32x32` }); continue; }
    let opaque = 0, partial = 0, off = 0, first = '';
    for (let i = 0; i < img.data.length; i += 4) {
      const a = img.data[i + 3];
      if (a === 0) continue;
      if (a !== 255) { partial++; continue; }
      opaque++;
      if (!inPalette(img.data[i], img.data[i + 1], img.data[i + 2])) {
        off++;
        if (!first) first = '#' + [0, 1, 2].map((k) => img.data[i + k].toString(16).padStart(2, '0')).join('') + ' at ' + ((i / 4) % 32) + ',' + Math.floor(i / 128);
      }
    }
    if (!opaque) out.push({ rule: 'empty', id, detail: 'no opaque pixels' });
    if (partial) out.push({ rule: 'alpha', id, detail: partial + ' partially transparent pixels' });
    if (off) out.push({ rule: 'palette', id, detail: off + ' pixels off the palette (first ' + first + ')' });
  }
  return out;
}

/* (the pickaxe rule, its pinned silhouettes and its worklist left with every gathering tool, the bench cut 2026-11-28: no pickaxe is an item, and a
   stray one is the orphan rule's. A job tool's icon is reviewed by eye when the tool_* kinds ship, after v0.3.0) */
/** The Longbow's icon is drawn by tools/world-art/longbow-icon.mjs (a tall stave and a string, no stock); `file` must hold exactly those pixels. */
export function checkLongbow(file) {
  let img;
  try { img = decodePNG(readFileSync(file)); } catch (e) { return [{ rule: 'longbow', id: 'longbow', detail: 'not a decodable PNG: ' + e.message }]; }
  const want = toImage(drawGrid());
  const same = img.width === want.width && img.height === want.height && Buffer.from(img.data).equals(Buffer.from(want.data));
  return same ? [] : [{ rule: 'longbow', id: 'longbow', detail: 'longbow.png differs from what tools/world-art/longbow-icon.mjs draws (edit the script and rerun it, never the PNG)' }];
}

/** Icons a script draws (`draw`: id -> grid, `image`: grid -> image): `dir/<id>.png` must hold exactly those pixels. */
export function checkDrawn(dir, draw, image) {
  const out = [];
  for (const [id, fn] of Object.entries(draw)) {
    let img;
    try { img = decodePNG(readFileSync(join(dir, id + '.png'))); } catch (e) { out.push({ rule: 'drawn', id, detail: 'not a decodable PNG: ' + e.message }); continue; }
    const want = image(fn());
    const same = img.width === want.width && img.height === want.height && Buffer.from(img.data).equals(Buffer.from(want.data));
    if (!same) out.push({ rule: 'drawn', id, detail: id + '.png differs from what its script draws (edit the script and rerun it, never the PNG)' });
  }
  return out;
}

const LOOKS = 'art/world/weapon-looks.json';
/** What kind of piece a catalogue row is, as a picture shows it: a weapon's kind, a shield, a spellbook, a cape or legs; null for any other row. */
export function weaponKind(it) {
  if (it.offhand === 'spellbook') return 'spellbook';
  if (it.slot === 'shield') return 'shield';
  if (it.slot === 'cape') return 'cape';
  if (it.slot === 'pants') return 'legs';
  if (it.slot !== 'weapon') return null;
  if (it.weaponType === 'magic') return { restoration: 'staff', destruction: 'wand' }[it.discipline] || it.discipline;
  if (it.weaponType === 'ranged') return it.discipline || (it.twoHanded ? 'bow' : 'crossbow');
  return it.discipline === 'scythe' ? 'scythe' : it.weaponType;   // (a Chain Scythe hits as an axe does)
}
/** id -> kind for every picture the looks and bowshape rules hold: the items but their cuts (the cuts rule has those), and the weapon Signatures (`drops`, SIGNATURE_DROPS). */
export function weaponKinds(items, cutOf, signatures, drops = {}) {
  const out = {};
  for (const [id, it] of Object.entries(items)) { const k = Object.hasOwn(cutOf, id) ? null : weaponKind(it); if (k) out[id] = k; }
  /* a Signature row says 'ranged' or 'magic'; its name says which */
  for (const [id, s] of Object.entries(signatures)) if (s.slot === 'cape' || s.slot === 'pants') out[id] = weaponKind(s);
  else if (s.slot === 'weapon' && drops[id] && ['scythe', 'javelin', 'grimoire', 'spirit_blades'].includes(weaponKind(items[drops[id].base]))) out[id] = weaponKind(items[drops[id].base]);   // (the kind its name never says)
  else if (s.slot === 'weapon') {
    out[id] = s.weapon === 'ranged' ? (/crossbow/i.test(s.name) ? 'crossbow' : 'bow') : s.weapon === 'magic' ? (/wand/i.test(id + s.name) ? 'wand' : 'staff') : s.weapon;
  }
  return out;
}
const pixelsOf = (img) => createHash('sha256').update(img.width + 'x' + img.height).update(Buffer.from(img.data)).digest('hex').slice(0, 16);
const iconAt = (dir, id) => { try { return decodePNG(readFileSync(join(dir, id + '.png'))); } catch { return null; } };   // no file is the missing rule's

/** The spaces the drawing closes off, largest first: a bow has one behind its string, a crossbow's stock makes two near alike. */
export function closedSpaces(img) {
  const { width: w, height: h, data } = img, seen = new Uint8Array(w * h), out = [];
  for (let s = 0; s < w * h; s++) {
    if (seen[s] || data[s * 4 + 3]) continue;
    const todo = [s]; let n = 0, open = false; seen[s] = 1;
    while (todo.length) {
      const p = todo.pop(), x = p % w, y = (p - x) / w; n++;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = x + dx, b = y + dy, q = b * w + a;
        if (a < 0 || b < 0 || a >= w || b >= h) { open = true; continue; }
        if (!seen[q] && !data[q * 4 + 3]) { seen[q] = 1; todo.push(q); }
      }
    }
    if (!open) out.push(n);
  }
  return out.sort((a, b) => b - a);
}
/* the second space's share of the first: 0 to 0.39 on the bows, 0.44 to 1 on the crossbows (2026-12-23) */
const STOCK = 0.42;

/** Findings for the pictures in `dir` of `kinds` (id -> kind) against `looks` (id -> [what it shows, its pixels]). */
export function checkLooks(dir, kinds, looks) {
  const out = [];
  for (const [id, kind] of Object.entries(kinds)) {
    const img = iconAt(dir, id);
    if (!img) continue;
    const seen = looks[id];
    if (!seen || seen[1] !== pixelsOf(img)) out.push({ rule: 'looks', id, detail: id + '.png is ' + (seen ? 'redrawn' : 'new') + ': open it, then node tests/pixel-icons.mjs --looked ' + id + '=<what it shows>' });
    else if (seen[0] !== kind) out.push({ rule: 'looks', id, detail: id + '.png shows a ' + seen[0] + ' and the item is a ' + kind });
    if (kind === 'bow' || kind === 'crossbow') {
      const [a = 0, b = 0] = closedSpaces(img), stock = b > a * STOCK;
      if (stock !== (kind === 'crossbow')) out.push({ rule: 'bowshape', id, detail: id + '.png has ' + (stock ? 'a stock across its string and is a bow' : 'no stock and is a crossbow') + ' (spaces ' + a + ', ' + b + ')' });
    }
  }
  for (const id of Object.keys(looks)) if (!Object.hasOwn(kinds, id)) out.push({ rule: 'looks', id, detail: id + ' is in ' + LOOKS + ' and is no piece the looks rule holds' });
  return out;
}

/* the word that names a slot, in a piece's name: a Bulwark or a Sash worn as a cape reads as a shield or a belt */
const SLOT_WORDS = Object.freeze({ shield: /\b(shield|buckler|bulwark|pavise)\b/i, belt: /\b(belt|sash|girdle)\b/i, cape: /\b(cape|cloak|mantle)\b/i, boots: /\b(boots|slippers)\b/i,
  helmet: /\b(helm|hat|hood)\b/i, gloves: /\b(gauntlets|gloves|bracers|mitts)\b/i, ring: /\b(ring|signet)\b/i, earrings: /\b(earrings|studs)\b/i, necklace: /\b(necklace|amulet)\b/i });
/** The worn pieces (`rows`: id -> { name, slot }) whose name holds the word of another slot. */
export function checkSlotNames(rows) {
  return Object.entries(rows).flatMap(([id, r]) => Object.entries(SLOT_WORDS).filter(([slot, re]) => r.slot && slot !== r.slot && re.test(r.name))
    .map(([slot]) => ({ rule: 'slotname', id, detail: '"' + r.name + '" is worn as ' + r.slot + ' and its name says ' + slot })));
}
async function loadNames() {
  const at = (p) => import(pathToFileURL(join(ROOT, p)).href);
  const { ITEMS } = await at('src/data/items.js'), { SIGNATURES } = await at('src/data/signatures.js');
  return Object.fromEntries([...Object.entries(ITEMS).map(([id, i]) => [id, { name: i.n, slot: i.slot }]), ...Object.entries(SIGNATURES).map(([id, s]) => [id, { name: s.name, slot: s.slot }])]);
}

/** Every cut's file against its base's marked (`want`: id -> bytes, cut-icons.mjs cutIcons). */
export function checkCuts(dir, want) {
  return Object.entries(want).filter(([id, bytes]) => { const img = iconAt(dir, id); return img && pixelsOf(img) !== pixelsOf(decodePNG(Buffer.from(bytes))); })
    .map(([id]) => ({ rule: 'cuts', id, detail: id + '.png is not its base\'s picture with the mark (run node tools/world-art/cut-icons.mjs)' }));
}
async function loadKinds() {
  const at = (p) => import(pathToFileURL(join(ROOT, p)).href);
  return weaponKinds((await at('src/data/items.js')).ITEMS, (await at('src/data/gear-cuts.js')).CUT_OF, (await at('src/data/signatures.js')).SIGNATURES, (await at('src/data/signatures.js')).SIGNATURE_DROPS);
}
const readLooks = () => JSON.parse(readFileSync(join(ROOT, LOOKS), 'utf8'));
/** --looked id=kind ...: what a person saw, written down with the picture's pixels. */
function writeLooks(args) {
  const looks = readLooks();
  for (const a of args) {
    const [id, kind] = a.split('='), img = id && iconAt(join(ROOT, DIR), id);
    if (!kind || !img) { console.error('pixel-icons --looked: want id=kind for an icon that exists, got ' + a); process.exit(2); }
    looks[id] = [kind, pixelsOf(img)];
  }
  writeFileSync(join(ROOT, LOOKS), '{\n' + Object.keys(looks).sort().map((id) => '  ' + JSON.stringify(id) + ': ' + JSON.stringify(looks[id])).join(',\n') + '\n}\n');
  console.log('pixel-icons --looked: wrote ' + args.length);
}

/** The one switch and its wiring, read from source. */
export function checkSwitch(root) {
  const out = [];
  const art = readFileSync(join(root, 'src/data/item-art.js'), 'utf8');
  if (!/export const ITEM_ART_SET = '(pixel|painted)';/.test(art)) out.push({ rule: 'switch', id: 'item-art.js', detail: "ITEM_ART_SET must be exactly 'pixel' or 'painted'" });
  return out;
}

/** The render seam and the ability art, from source: a supply id reaches its own folder, every ability (`abilityIds`) has art, and all art has its file. */
export async function checkWiring(root, abilityIds) {
  const out = [];
  const bits = readFileSync(join(root, 'src/shell/widgets/bits.js'), 'utf8');
  if (!/hasSupplyArt\(id\)[\s\S]{0,120}SUPPLY_DIR \+ id/.test(bits)) out.push({ rule: 'wiring', id: 'bits.js', detail: 'itemIconHtml no longer maps a basic supply id to SUPPLY_DIR (its icon would fall back to a chest glyph)' });
  const art = await import(pathToFileURL(join(root, 'src/data/item-art.js')).href);
  if (art.SUPPLY_DIR !== 'assets/icons-bundle/pixel/supplies/') out.push({ rule: 'wiring', id: 'item-art.js', detail: 'SUPPLY_DIR is not assets/icons-bundle/pixel/supplies/' });
  for (const id of abilityIds) if (!art.ABILITY_ART.includes(id)) out.push({ rule: 'wiring', id, detail: 'this ability has no tile in ABILITY_ART: Configure action would show a grey glyph beside framed tiles' });
  for (const id of art.ABILITY_ART) {
    let img;
    try { img = decodePNG(readFileSync(join(root, art.ABILITY_DIR, id + '.png'))); } catch (e) { out.push({ rule: 'wiring', id, detail: 'ability art listed with no decodable ' + id + '.png' }); continue; }
    if (img.width !== 32 || img.height !== 32) out.push({ rule: 'wiring', id, detail: 'ability tile is ' + img.width + 'x' + img.height + ', want 32x32' });
  }
  return out;
}

async function loadIds() {
  const { ITEMS } = await import(pathToFileURL(join(ROOT, 'src/data/items.js')).href);
  const { ITEM_ART_AHEAD } = await import(pathToFileURL(join(ROOT, 'src/data/item-art.js')).href);
  // icons drawn ahead of their row must exist too; once the row lands the id is in ITEMS and counted once
  return [...new Set([...Object.keys(ITEMS), ...ITEM_ART_AHEAD, ...SERVER_ROW_ART])];
}

/** The head lists against the creature rows (`monsterIds`): a live head belongs to a creature, and no id sits in both lists (an AHEAD id whose row has landed may stay until moved). */
export function checkHeads(art, monsterIds) {
  const out = [];
  for (const id of art.HEAD_ART) if (!monsterIds.has(id)) out.push({ rule: 'heads', id, detail: 'in HEAD_ART but no creature has this id (a rename that left the head behind, or a head listed before its row: HEAD_ART_AHEAD)' });
  for (const id of art.HEAD_ART_AHEAD) if (art.HEAD_ART.includes(id)) out.push({ rule: 'heads', id, detail: 'in both HEAD_ART and HEAD_ART_AHEAD' });
  return out;
}

/** Every creature of `grounds` (src/data/hunt-grounds.js rows) must have a face. */
export function checkFaces(grounds, headPathFor) {
  const ids = new Set(grounds.flatMap((g) => g.pockets.flatMap((p) => [...p.spawns, ...(p.pack || []), ...(p.adds || [])].map((s) => s.monster))));
  return [...ids].filter((id) => !headPathFor(id)).map((id) => ({ rule: 'faces', id, detail: 'hunts an open ground and has no head (src/data/monster-art.js HEAD_ART, assets/icons-bundle/pixel/heads)' }));
}

async function loadSupplyIds() {
  const { BASIC_SUPPLIES } = await import(pathToFileURL(join(ROOT, 'src/data/supply-basics.js')).href);
  const { SUPPLY_ART_AHEAD } = await import(pathToFileURL(join(ROOT, 'src/data/item-art.js')).href);
  // icons drawn ahead of their row must exist too; once the row lands the id is in BASIC_SUPPLIES and counted once
  return [...new Set([...BASIC_SUPPLIES.map((b) => b.id), ...SUPPLY_ART_AHEAD])];
}

function report(label, findings) {
  for (const f of findings.slice(0, 40)) console.error(`  [${f.rule}] ${f.id}: ${f.detail}`);
  if (findings.length > 40) console.error(`  ... and ${findings.length - 40} more`);
  console.log(`${label}: ${findings.length ? 'RED — ' + findings.length + ' finding(s)' : 'green'}`);
}

async function selftest(ids) {
  const real = join(ROOT, DIR);
  const pick = ids.slice(0, 6);
  const tmp = mkdtempSync(join(tmpdir(), 'pixel-icons-'));
  const fresh = () => { const d = mkdtempSync(join(tmp, 'd-')); for (const id of pick) copyFileSync(join(real, id + '.png'), join(d, id + '.png')); return d; };
  const rewrite = (d, id, fn) => { const img = decodePNG(readFileSync(join(d, id + '.png'))); fn(img); writeFileSync(join(d, id + '.png'), encodePNG(img)); };
  const firstOpaque = (img) => { for (let i = 0; i < img.data.length; i += 4) if (img.data[i + 3] === 255) return i; return -1; };
  const cases = [
    ['missing', (d) => rmSync(join(d, pick[0] + '.png'))],
    ['orphan', (d) => copyFileSync(join(d, pick[0] + '.png'), join(d, 'not_an_item.png'))],
    ['size', (d) => writeFileSync(join(d, pick[1] + '.png'), encodePNG(createImage(16, 16)))],
    ['palette', (d) => rewrite(d, pick[2], (img) => { const i = firstOpaque(img); img.data[i] = 1; img.data[i + 1] = 2; img.data[i + 2] = 254; })],
    ['alpha', (d) => rewrite(d, pick[3], (img) => { img.data[firstOpaque(img) + 3] = 128; })],
    ['empty', (d) => rewrite(d, pick[4], (img) => { img.data.fill(0); })],
  ];
  let escaped = 0;
  const clean = checkIcons(fresh(), pick);
  if (clean.length) { console.error('pixel-icons --selftest: harness — the clean control is not clean: ' + JSON.stringify(clean)); process.exit(2); }
  for (const [rule, mutate] of cases) {
    const d = fresh(); mutate(d);
    const hit = checkIcons(d, pick).some((f) => f.rule === rule);
    console.log(`  ${hit ? 'caught ' : 'ESCAPED'} ${rule}`);
    if (!hit) escaped++;
  }
  // duplicate: one id wearing another's file, through the same call the real run makes
  { const d = fresh(); copyFileSync(join(d, pick[0] + '.png'), join(d, pick[5] + '.png'));
    const hit = checkDuplicates(d, pick, []).some((f) => f.rule === 'duplicate');
    const allowedPair = checkDuplicates(d, pick, [[pick[0], pick[5]]]).length === 0;   // a listed twin stays silent
    console.log(`  ${hit && allowedPair ? 'caught ' : 'ESCAPED'} duplicate`);
    if (!(hit && allowedPair)) escaped++; }
  // supplies: the supply folder runs the item rules (a missing file) and the duplicate rule
  { const sids = ['sup_a', 'sup_b'];
    const d = mkdtempSync(join(tmp, 'sup-'));
    copyFileSync(join(real, pick[0] + '.png'), join(d, 'sup_a.png'));
    const miss = checkSupplies(d, sids).some((f) => f.rule === 'missing' && f.id === 'sup_b');
    copyFileSync(join(real, pick[0] + '.png'), join(d, 'sup_b.png'));
    const dup = checkSupplies(d, sids).some((f) => f.rule === 'duplicate');
    console.log(`  ${miss && dup ? 'caught ' : 'ESCAPED'} supplies`);
    if (!(miss && dup)) escaped++; }
  // wiring: a bits.js that lost the supply branch, and an ability listed with no tile, must each trip it
  { const wroot = mkdtempSync(join(tmp, 'w-'));
    for (const f of ['src/shell/widgets/bits.js', 'src/data/item-art.js']) { mkdirSync(join(wroot, f.replace(/\/[^/]+$/, '')), { recursive: true }); copyFileSync(join(ROOT, f), join(wroot, f)); }
    mkdirSync(join(wroot, 'assets/icons-bundle/pixel/abilities'), { recursive: true });
    const { ABILITY_ART } = await import(pathToFileURL(join(ROOT, 'src/data/item-art.js')).href);
    for (const id of ABILITY_ART) copyFileSync(join(ROOT, 'assets/icons-bundle/pixel/abilities', id + '.png'), join(wroot, 'assets/icons-bundle/pixel/abilities', id + '.png'));
    const clean2 = (await checkWiring(wroot, ABILITY_ART)).length === 0;
    const noArt = (await checkWiring(wroot, [...ABILITY_ART, 'an_untiled_ability'])).some((f) => f.rule === 'wiring' && f.id === 'an_untiled_ability');
    rmSync(join(wroot, 'assets/icons-bundle/pixel/abilities', ABILITY_ART[0] + '.png'));
    const noTile = (await checkWiring(wroot, ABILITY_ART)).some((f) => f.rule === 'wiring' && f.id === ABILITY_ART[0]);
    writeFileSync(join(wroot, 'src/shell/widgets/bits.js'), readFileSync(join(wroot, 'src/shell/widgets/bits.js'), 'utf8').replace('SUPPLY_DIR + id', 'PIXEL_DIR + id'));
    const noSeam = (await checkWiring(wroot, ABILITY_ART)).some((f) => f.rule === 'wiring' && f.id === 'bits.js');
    console.log(`  ${clean2 && noArt && noTile && noSeam ? 'caught ' : 'ESCAPED'} wiring`);
    if (!(clean2 && noArt && noTile && noSeam)) escaped++; }
  // drawn: the shipped files are silent; a one-pixel edit to a script's icon and an old file under its name each trip it
  { const clean4 = checkDrawn(real, TWIN_ICONS, twinImage).length === 0 && checkDrawn(join(ROOT, ABILITY), ABILITY_TILES, tileImage).length === 0;
    const d = mkdtempSync(join(tmp, 'dr-')), id = Object.keys(TWIN_ICONS)[0];
    for (const k of Object.keys(TWIN_ICONS)) copyFileSync(join(real, k + '.png'), join(d, k + '.png'));
    rewrite(d, id, (img) => { const i = firstOpaque(img); img.data[i] = img.data[i] ^ 8; });
    const onepx = checkDrawn(d, TWIN_ICONS, twinImage).some((f) => f.rule === 'drawn' && f.id === id);
    copyFileSync(join(real, id + '.png'), join(d, id + '.png'));
    const other = Object.keys(TWIN_ICONS)[1];
    copyFileSync(join(real, 'practice_shield.png'), join(d, other + '.png'));
    const swapped = checkDrawn(d, TWIN_ICONS, twinImage).some((f) => f.rule === 'drawn' && f.id === other);
    /* Krell's two pieces (krell-icons.mjs): silent as shipped; a one-pixel edit, and the Legguards wearing the Dawnsteel Platelegs' picture, each trip it */
    const kd = mkdtempSync(join(tmp, 'kr-')), kid = Object.keys(KRELL_ICONS)[0];
    for (const k of Object.keys(KRELL_ICONS)) copyFileSync(join(real, k + '.png'), join(kd, k + '.png'));
    const kclean = checkDrawn(kd, KRELL_ICONS, krellImage).length === 0;
    rewrite(kd, kid, (img) => { const i = firstOpaque(img); img.data[i] = img.data[i] ^ 8; });
    const kpx = checkDrawn(kd, KRELL_ICONS, krellImage).some((f) => f.rule === 'drawn' && f.id === kid);
    copyFileSync(join(real, 'dawn_platelegs.png'), join(kd, 'banded_legguards.png'));
    const kworn = checkDrawn(kd, KRELL_ICONS, krellImage).some((f) => f.rule === 'drawn' && f.id === 'banded_legguards');
    console.log(`  ${clean4 && onepx && swapped && kclean && kpx && kworn ? 'caught ' : 'ESCAPED'} drawn`);
    if (!(clean4 && onepx && swapped && kclean && kpx && kworn)) escaped++; }
  // longbow: the shipped file is silent; the old crossbow-looking art (a different image) and a one-pixel edit each trip it
  { const clean3 = checkLongbow(join(real, 'longbow.png')).length === 0;
    const d = mkdtempSync(join(tmp, 'lb-'));
    copyFileSync(join(real, 'longbow.png'), join(d, 'edited.png'));
    rewrite(d, 'edited', (img) => { const i = firstOpaque(img); img.data[i] = img.data[i] ^ 8; });
    const onepx = checkLongbow(join(d, 'edited.png')).some((f) => f.rule === 'longbow');
    const other = join(d, 'other.png');
    copyFileSync(join(real, 'shortbow.png'), other);
    const swapped = checkLongbow(other).some((f) => f.rule === 'longbow');
    console.log(`  ${clean3 && onepx && swapped ? 'caught ' : 'ESCAPED'} longbow`);
    if (!(clean3 && onepx && swapped)) escaped++; }
  // the switch: a source with no ITEM_ART_SET must trip 'switch'
  const sroot = mkdtempSync(join(tmp, 's-'));
  mkdirSync(join(sroot, 'src/data'), { recursive: true });
  writeFileSync(join(sroot, 'src/data/item-art.js'), 'export const OTHER = 1;');
  const sw = checkSwitch(sroot).some((f) => f.rule === 'switch');
  console.log(`  ${sw ? 'caught ' : 'ESCAPED'} switch`);
  if (!sw) escaped++;
  // heads: an id in HEAD_ART that is no monster, an id in both lists, and the folder rules (a file with no list entry is an orphan)
  { const art = { HEAD_ART: ['rat', 'no_such_beast'], HEAD_ART_AHEAD: ['farmhand', 'rat'] };
    const found = checkHeads(art, new Set(['rat'])).map((f) => f.id + ':' + f.rule).join();
    const hit = found.includes('no_such_beast:heads') && found.includes('rat:heads');
    const quiet = checkHeads({ HEAD_ART: ['rat'], HEAD_ART_AHEAD: ['farmhand'] }, new Set(['rat'])).length === 0;
    const dir = mkdtempSync(join(tmp, 'h-'));
    copyFileSync(join(real, pick[0] + '.png'), join(dir, 'rat.png'));
    copyFileSync(join(real, pick[1] + '.png'), join(dir, 'stray.png'));
    const orphan = checkIcons(dir, ['rat']).some((f) => f.rule === 'orphan' && f.id === 'stray');
    console.log(`  ${hit && quiet && orphan ? 'caught ' : 'ESCAPED'} heads`);
    if (!(hit && quiet && orphan)) escaped++; }
  // faces: a pack's creature and an add with no head are named, one with a head is not
  { const grounds = [{ pockets: [{ spawns: [{ monster: 'rat' }], pack: [{ monster: 'bare' }], adds: [{ monster: 'called' }] }] }];
    const got = checkFaces(grounds, (id) => (id === 'rat' ? 'rat.png' : null)).map((f) => f.id).join();
    console.log(`  ${got === 'bare,called' ? 'caught ' : 'ESCAPED'} faces`);
    if (got !== 'bare,called') escaped++; }
  // factions: the shipped list and folder are silent; a piece left out of the list, an id that is no side or piece, a one-pixel edit to a
  // finished icon and a side's mark under a piece's name each trip it
  { const quiet = checkFactionList(FACTION_ART).length === 0 && checkIcons(join(ROOT, FACTION), FACTION_ART).length === 0
      && checkDrawn(join(ROOT, FACTION), FACTION_DRAW, factionIcon).length === 0;
    const dropped = checkFactionList(FACTION_ART.filter((id) => id !== 'emberkeeper_coal')).some((f) => f.rule === 'factions' && f.id === 'emberkeeper_coal');
    const stray = checkFactionList([...FACTION_ART, 'flamebearer_cloak']).some((f) => f.rule === 'factions' && f.id === 'flamebearer_cloak');
    const d = mkdtempSync(join(tmp, 'fx-'));
    for (const id of FACTION_ART) copyFileSync(join(ROOT, FACTION, id + '.png'), join(d, id + '.png'));
    rewrite(d, 'last_ember', (img) => { const i = firstOpaque(img); img.data[i] = img.data[i] ^ 8; });
    const onepx = checkDrawn(d, FACTION_DRAW, factionIcon).some((f) => f.rule === 'drawn' && f.id === 'last_ember');
    copyFileSync(join(ROOT, FACTION, 'first_flame.png'), join(d, 'flamebearer_light.png'));
    const worn = checkDrawn(d, FACTION_DRAW, factionIcon).some((f) => f.rule === 'drawn' && f.id === 'flamebearer_light');
    const ok = quiet && dropped && stray && onepx && worn;
    console.log(`  ${ok ? 'caught ' : 'ESCAPED'} factions`);
    if (!ok) escaped++; }
  // titles: the shipped list and folder are silent; a title left out of the list, an id that is no title, a one-pixel edit to a finished badge
  // and one title's badge under another's name each trip it
  { const quiet = checkTitleList(TITLE_ART).length === 0 && checkIcons(join(ROOT, TITLE), TITLE_ART).length === 0
      && checkDrawn(join(ROOT, TITLE), TITLE_DRAW, titleBadge).length === 0;
    const dropped = checkTitleList(TITLE_ART.filter((id) => id !== 'potbreaker')).some((f) => f.rule === 'titles' && f.id === 'potbreaker');
    const stray = checkTitleList([...TITLE_ART, 'lampwright']).some((f) => f.rule === 'titles' && f.id === 'lampwright');
    const d = mkdtempSync(join(tmp, 'tt-'));
    for (const id of TITLE_ART) copyFileSync(join(ROOT, TITLE, id + '.png'), join(d, id + '.png'));
    rewrite(d, 'wolfer', (img) => { const i = firstOpaque(img); img.data[i] = img.data[i] ^ 8; });
    const onepx = checkDrawn(d, TITLE_DRAW, titleBadge).some((f) => f.rule === 'drawn' && f.id === 'wolfer');
    copyFileSync(join(ROOT, TITLE, 'ratcatcher.png'), join(d, 'knotcutter.png'));
    const worn = checkDrawn(d, TITLE_DRAW, titleBadge).some((f) => f.rule === 'drawn' && f.id === 'knotcutter');
    const ok = quiet && dropped && stray && onepx && worn;
    console.log(`  ${ok ? 'caught ' : 'ESCAPED'} titles`);
    if (!ok) escaped++; }
  // looks, bowshape, cuts: the shipped set is silent; a crossbow's file under a bow's name, an unread row, a wrong kind and a base redrawn alone each trip
  { const kinds = await loadKinds(), looks = readLooks(), cuts = await cutIcons();
    const quiet = checkLooks(real, kinds, looks).length === 0 && checkCuts(real, cuts).length === 0;
    const d = mkdtempSync(join(tmp, 'k-')), has = (l, rule, id) => l.some((f) => f.rule === rule && f.id === id);
    copyFileSync(join(real, 'willow_crossbow.png'), join(d, 'willow_longbow.png'));
    copyFileSync(join(real, 'willow_longbow.png'), join(d, 'willow_crossbow.png'));
    const swap = checkLooks(d, kinds, looks), swapped = ['willow_longbow', 'willow_crossbow'].every((id) => has(swap, 'looks', id) && has(swap, 'bowshape', id));
    const unread = { ...looks }; delete unread.iron_sword;
    const fresh = has(checkLooks(real, kinds, unread), 'looks', 'iron_sword');
    const axe = has(checkLooks(real, kinds, { ...looks, mithril_warhammer: ['axe', looks.mithril_warhammer[1]] }), 'looks', 'mithril_warhammer');
    const stray = has(checkLooks(real, kinds, { ...looks, no_such: ['bow', ''] }), 'looks', 'no_such');
    copyFileSync(join(real, 'willow_crossbow_fine.png'), join(d, 'willow_longbow_fine.png'));
    const alone = has(checkCuts(d, cuts), 'cuts', 'willow_longbow_fine');
    const names = await loadNames(), named = checkSlotNames(names).length === 0
      && has(checkSlotNames({ ...names, warband_bulwark: { name: 'Warband Bulwark', slot: 'cape' } }), 'slotname', 'warband_bulwark');
    const oks = { slotname: named, looks: quiet && swapped && fresh && axe && stray, bowshape: quiet && swapped, cuts: quiet && alone };
    for (const [rule, ok] of Object.entries(oks)) { console.log(`  ${ok ? 'caught ' : 'ESCAPED'} ${rule}`); if (!ok) escaped++; } }
  rmSync(tmp, { recursive: true, force: true });
  console.log(escaped ? `pixel-icons --selftest: RED — ${escaped} planted defect(s) escaped` : 'pixel-icons --selftest: all 20 planted defects caught; clean control silent');
  process.exit(escaped ? 1 : 0);
}

async function loadAbilityIds() {
  const { ABILITIES } = await import(pathToFileURL(join(ROOT, 'src/data/abilities.js')).href);
  return Object.keys(ABILITIES);
}

const ids = await loadIds();
const supplyIds = await loadSupplyIds();
const abilityIds = await loadAbilityIds();
if (process.argv.includes('--looked')) { writeLooks(process.argv.slice(process.argv.indexOf('--looked') + 1)); process.exit(0); }
if (process.argv.includes('--selftest')) await selftest(ids);
const headArt = await import(pathToFileURL(join(ROOT, 'src/data/monster-art.js')).href);
const { MONSTERS } = await import(pathToFileURL(join(ROOT, 'src/data/monsters.js')).href);
const { HUNT_GROUNDS, HALL_GROUNDS, WORLD_BOSS_GROUNDS } = await import(pathToFileURL(join(ROOT, 'src/data/hunt-grounds.js')).href);
const headIds = headArt.HEAD_ART.concat(headArt.HEAD_ART_AHEAD);
const findings = [...checkIcons(join(ROOT, HEADS), headIds), ...checkDuplicates(join(ROOT, HEADS), headIds, []), ...checkHeads(headArt, new Set(Object.keys(MONSTERS))), ...checkFaces([...Object.values(HUNT_GROUNDS), ...Object.values(HALL_GROUNDS), ...Object.values(WORLD_BOSS_GROUNDS)], headArt.headPathFor),
  ...checkIcons(join(ROOT, DIR), ids), ...checkDuplicates(join(ROOT, DIR), ids), ...checkSupplies(join(ROOT, SUPPLY), supplyIds), ...(await checkWiring(ROOT, abilityIds)), ...checkSwitch(ROOT), ...checkLongbow(join(ROOT, DIR, 'longbow.png')),
  ...checkLooks(join(ROOT, DIR), await loadKinds(), readLooks()), ...checkSlotNames(await loadNames()), ...checkCuts(join(ROOT, DIR), await cutIcons()), ...checkDrawn(join(ROOT, DIR), BOW_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), CAPE_ICONS, (img) => img),
  ...checkDrawn(join(ROOT, DIR), TWIN_ICONS, twinImage), ...checkDrawn(join(ROOT, DIR), MARCH_SHIELD_ICONS, twinImage), 
  ...checkDrawn(join(ROOT, ABILITY), ABILITY_TILES, tileImage), ...checkDrawn(join(ROOT, DIR), LADDER_ICONS, (img) => img),
  ...checkDrawn(join(ROOT, DIR), MOLD_ICON, moldImage), ...checkDrawn(join(ROOT, DIR), KRELL_ICONS, krellImage), ...checkDrawn(join(ROOT, DIR), STEP_TIER_ICONS, (img) => img),
  ...checkDrawn(join(ROOT, DIR), JOB_FACE_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), IMBUE_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), NAMED_PIECE_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), LAST_POOL_PART_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), WORLD_BOSS_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), BANDED_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), KLUB_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), TUNING_SPORK.live ? SPORK_ICONS : {}, (img) => img), ...checkDrawn(join(ROOT, DIR), BELLOWSMOUTH_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), BANDED_ARMOR_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), JOURNEYMAN_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), MASTER_ICONS, (img) => img), ...checkDrawn(join(ROOT, DIR), CACHE_ICONS, (img) => img),
  ...checkDrawn(join(ROOT, DIR), ARROWHEAD_ICONS, arrowheadImage), ...checkDrawn(join(ROOT, DIR), BOLT_ICONS, (img) => img), ...checkDrawn(join(ROOT, SUPPLY), PLAIN_BOLT_ICONS, (img) => img), ...checkDrawn(join(ROOT, SUPPLY), SUPPLY_PICK_ICONS, supplyPick), ...checkDrawn(join(ROOT, DIR), TOOL_ICONS, arrowheadImage), ...checkDrawn(join(ROOT, DIR), SIGNATURE_ICONS, signatureImage),
  ...checkFactionList(FACTION_ART), ...checkIcons(join(ROOT, FACTION), FACTION_ART), ...checkDuplicates(join(ROOT, FACTION), FACTION_ART, []),
  ...checkDrawn(join(ROOT, FACTION), FACTION_DRAW, factionIcon),
  ...checkIcons(join(ROOT, SIGN_DIR), SIGN_ART), ...checkDuplicates(join(ROOT, SIGN_DIR), SIGN_ART, []),
  ...checkTitleList(TITLE_ART), ...checkIcons(join(ROOT, TITLE), TITLE_ART), ...checkDuplicates(join(ROOT, TITLE), TITLE_ART, []),
  ...checkDrawn(join(ROOT, TITLE), TITLE_DRAW, titleBadge)];
report(`pixel-icons: ${ids.length} items + ${supplyIds.length} supplies + ${headIds.length} heads + ${FACTION_ART.length} faction icons + ${TITLE_ART.length} title badges + ${SIGN_ART.length} signs`, findings);
process.exit(findings.length ? 1 : 0);
