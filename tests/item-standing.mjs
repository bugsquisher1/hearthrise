#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/item-standing.mjs — A RARE OR SIGNATURE PIECE STANDS OUT, AND THE SAME WAY ON EVERY SURFACE (art director, lane/a1-rare-frame,
// 2026-11-26; docs/design/redesign/20-v030-the-roads.md A1 and gate 12: "Every Rare and Signature has a standout icon or the Rare frame").
//
//   node tests/item-standing.mjs            the rules
//   node tests/item-standing.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | Presentation floor - the Rare and Signature frame
// ci-run: node tests/item-standing.mjs
// ci-run: node tools/mutant-gate.mjs node tests/item-standing.mjs --mutate
//
// mutant-anchors: src/shell/item-standing.js src/shell/windows/item-tip.js src/shell/widgets/bits.js src/shell/windows/inventory/pockets.js src/shell/item-lore.js src/shell/share-card.js src/shell/windows/hunt-summary.js src/styles/hunt.css src/styles/summary.css src/render/source-names.js src/shell/piece-words.js src/shell/windows/inventory/grid.js src/shell/windows/market/browse.js src/styles/windows.css src/social/chat-lines.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// Plain gear is the floor; a Rare carries a Trait, a Signature is a named piece (06-comparison.md 2c). The step is the PIECE's (the
// trait_pieces row: src/core/carry-over.js), never the catalogue's `rarity`, which is a metal's rung (a steel sword reads "rare" there).
//   IS-1  STANDING (src/shell/item-standing.js): a plain id stands for nothing, whatever its catalogue rung; every Signature id stands as
//         a Signature; a piece is Rare by its rarity or a Trait, Very Rare by its rarity, a Signature only by a Signature that exists (a
//         forged name is its plain base); a named piece's id (its row always carries a Trait, the server's hr_piece_fixed: a Tower
//         weapon) stands as a Rare, two as a Very Rare (lane/tower-trait-reads)
//   IS-2  ONE FRAME: bits.js itemIconHtml draws a Rare and a Signature inside .hh-std (one icon, the piece's own art) and a plain row
//         with none; the bag and Storage pocket (pockets.js) gets it for a Signature and paints a plain steel piece by nothing (no
//         rarity class, no pips); the tooltip's kind line names Rare only for a Rare; the share card frames and inks a Signature, not a
//         plain find; a Signature's tooltip carries its one rule (src/data/signatures.js tip) and its "Used for" is its slot, never
//         "Shop won't buy it" (visual read 2026-11-26); a Rare's tooltip names each Trait at its rank and what it does there, its
//         percent the rank's (lane/traits-live, visual read 2026-12-05: the card said "Rare" and never which Trait); a Signature piece's
//         card is named for its Signature, not its base, and every Signature's card says one plays a hero (lane/cloud-signatures-drop);
//         a Tower weapon's pocket is framed Rare and named with its Trait and rank, its kind line and worn slot say Rare, and the compare
//         against it names its Trait (lane/tower-trait-reads)
//   IS-6  WHAT ITS RULE NEEDS (2026-12-23): a Signature whose rule starts from an ability has a Requires row naming the hero's own weapon
//         type's (every weapon type's with no hero), red when its weapon has none or its bar lacks it, and never red before the server has
//         said either; one table holds every Signature on every weapon type
//   IS-7  A TRAINING ITEM IS LIT (Tyler 2026-12-30, "so ppl know they're special"): each of the sixteen draws its icon with its skill's light and
//         nothing else does; its sheet is 8 frames by a row a skill, no two frames beside each other alike, painted only where the icon is
//         clear, and in none of the standing frames' colours nor a sold weapon glow's
//   IS-3  EVERY SURFACE GOES THROUGH IT: the bag and Storage pocket, the worn slots, the picked item and loot rows, the hunt summary's
//         drop lines, the return card and the Tower chest's haul each call itemIconHtml; no other src/shell file writes an item's art
//         path (PIXEL_DIR) into a page but the ones listed with why; nothing in src/shell or src/styles paints by the catalogue's rung;
//         every list that names an item by itself says a named piece's Trait through piece-words.js nameWithTraits or traitWords
//         (NAMED_LINES)
//   IS-5  A VERY RARE READS AS ITSELF (12-targets 8.14): every surface that inks a standing's words inks its with --rar-epic, never a Rare's
//         blue (the chat's link and words, the bag's picked line, the card, the Hunt Report, the return card), a big find's alert is drawn in
//         its frame, the share card frames and inks one, and a server notice's "Very Rare" is a part in that ink in every language's words
//   IS-4  THE FRAME'S CSS (hunt.css .hh-std): one art px outside the icon, under it (the icon positioned above), each frame's slice the
//         slice its PNG is drawn at (tools/make-ui-steel-art.mjs), and a framed pocket's rim steps aside (windows.css)
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { runPureGuard, ROOT } from './_pure-guard.mjs';
import { decodePNG } from '../tools/world-art/png.mjs';

const G = { uiLock: 'M0 0', uiChest: 'M1 1', uiPotion: 'M2 2' };
const RARE = { base: 'iron_sword', slot: 'weapon', rarity: 'rare', traits: [{ id: 'file_breaker', rank: 1 }] };
const TRAITED = { base: 'iron_sword', traits: [{ id: 'file_breaker', rank: 1 }] };

/* The surfaces of A1's brief and the one helper each draws through. */
const SURFACES = Object.freeze({
  'src/shell/windows/inventory/pockets.js': 'the bag and Storage pocket',
  'src/shell/windows/inventory/doll.js': 'the worn slots',
  'src/shell/windows/inventory/grid.js': 'the picked item and the loot rows',
  'src/shell/windows/hunt-summary.js': 'the hunt summary drop lines',
  'src/shell/windows/away.js': 'the return card',
  'src/shell/windows/tower-chest.js': 'the Tower chest haul',
});
/* (lane/tower-trait-reads) The lists that name an item by itself, and how many of their lines say a named piece's Trait and rank the way a
   Trait piece's own lines do, through piece-words.js: nameWithTraits (the Trait after the name) or traitWords (the Trait leading the line
   under a name a narrow line cuts short). A count that falls is a list a Tower weapon reads plain on. */
const NAMED_LINES = Object.freeze({
  'src/shell/windows/inventory/pockets.js': [1, 'the bag and Storage pocket\'s first name'],
  'src/shell/windows/inventory/grid.js': [2, 'the bag pocket\'s name and the picked line\'s Trait'],
  'src/shell/windows/inventory/doll.js': [3, 'the worn line, a bag stack\'s fit row and a piece\'s fit row'],
  'src/shell/windows/storage.js': [1, 'Storage\'s pockets'],
  'src/shell/windows/market/browse.js': [2, 'the Market\'s rows\' Trait and its page'],
  'src/shell/windows/item-tip.js': [1, 'the compare\'s worn side'],
});
/* Files that still write an item's art path themselves, and how many times, with why. A new one is red; a count that falls is a stale row. */
const OWN_ART = Object.freeze({
  'src/shell/windows/inventory/scroll-door.js': [1, 'the Scroll of Wrongful Death: a server row, never an item, so it has no catalogue row to draw'],
  'src/shell/windows/inventory/mold-door.js': [1, 'the Hearth Mold: a server row, never an item, so it has no catalogue row to draw'],
  'src/shell/widgets/bits.js': [1, 'the one item icon (itemIconHtml), the frame with it'],
  'src/shell/share-card.js': [1, 'a canvas: it draws the same frame PNG itself (STD_FRAMES), IS-2 holds it'],
  'src/shell/windows/tower-chest.js': [2, 'the key picks (a key is never gear) and the reveal sprite rising from the chest'],
  'src/shell/windows/tower.js': [1, 'the picked key'],
  'src/shell/windows/tower-catacombs.js': [3, 'the Catacomb keys'],
  'src/shell/windows/tower-iron/parts.js': [1, 'the next key and the key tiers (?ui=iron)'],
  'src/shell/windows/tower-iron/catacombs.js': [2, 'the wings\' next key and the Catacomb keys held (?ui=iron)'],
  'src/shell/tower-end-card.js': [1, 'the keys a climb ended with'],
  'src/shell/windows/book-iron/bits.js': [1, 'the new Book\'s inked plate: an item drawn on paper, its rarity the plate\'s own gem (r-rare, r-signature)'],
  'src/shell/windows/book-iron/pictures.js': [2, 'the new Book\'s studies: an item\'s picture drawn into a canvas, and asked for ahead of the page'],
  'src/shell/widgets/iron-effects.js': [1, 'an effect a Signature gives (?ui=iron): its picture inside the effect\'s own rim, whose color says good or bad'],
});

const filesUnder = (dir, ext) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? filesUnder(p, ext) : p.endsWith(ext) ? [p] : [];
});
const rel = (base, p) => p.slice(base.length + 1).split('\\').join('/');

async function pure(base) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href + '?t=' + Date.now());
  const [S, B, P, L, C, SG, TIP, TX, PW, SN, IT, CL] = await Promise.all([imp('src/shell/item-standing.js'), imp('src/shell/widgets/bits.js'), imp('src/shell/windows/inventory/pockets.js'),
    imp('src/shell/item-lore.js'), imp('src/shell/share-card.js'), imp('src/data/signatures.js'), imp('src/shell/windows/item-tip.js'), imp('src/data/text/item.js'),
    imp('src/shell/piece-words.js'), imp('src/render/source-names.js'), imp('src/data/items.js'), imp('src/social/chat-lines.js')]);
  const out = [];
  const sigIds = Object.keys(SG.SIGNATURES);
  if (sigIds.length < 5) out.push('IS-1 fixture: the Signature sample has ' + sigIds.length + ' rows');
  const sig = sigIds[0];

  /* IS-1 */
  for (const id of ['steel_sword', 'iron_sword', 'krells_tollgate', 'wyrmgilt_mantle', 'copper_ore', '']) {
    if (S.standingOf(id) !== null) out.push('IS-1 the plain id ' + JSON.stringify(id) + ' stands as ' + S.standingOf(id));
  }
  for (const id of sigIds) if (S.standingOf(id) !== 'signature') out.push('IS-1 the Signature ' + id + ' stands as ' + S.standingOf(id));
  /* (lane/tower-trait-reads) A NAMED PIECE, an item whose catalogue row always carries a Trait (a Tower weapon, the Barrow-King's Mantle: the
     server's hr_piece_fixed, read through source-names.js itemTraits), stands as a Rare, two as a Very Rare, wherever its id is shown */
  const named = Object.keys(IT.ITEMS).filter((id) => SN.itemTraits(id).length);
  if (named.length < 28) out.push('IS-1 fixture: ' + named.length + ' named pieces carry a Trait, the Tower alone has 28');
  for (const id of named) {
    const want = Object.hasOwn(SG.SIGNATURES, id) ? 'signature' : SN.itemTraits(id).length > 1 ? 'very_rare' : 'rare';
    if (S.standingOf(id) !== want) out.push('IS-1 the named piece ' + id + ' (' + SN.itemTraits(id).length + ' Trait) stands as ' + S.standingOf(id) + ', not ' + want);
  }
  const cases = [
    [RARE, 'rare', 'iron_sword'], [TRAITED, 'rare', 'iron_sword'], [{ base: 'iron_sword', rarity: 'very_rare' }, 'very_rare', 'iron_sword'],
    [{ base: 'iron_sword', signature: sig }, 'signature', sig], [{ base: 'iron_sword' }, null, 'iron_sword'],
    [{ base: 'iron_sword', rarity: 'epic' }, null, 'iron_sword'], [{ base: 'iron_sword', signature: 'forged_blade' }, null, 'iron_sword'],
    [{ base: 'iron_sword', traits: [] }, null, 'iron_sword'], [null, null, ''],
  ];
  for (const [piece, want, id] of cases) {
    if (S.standingOf(piece) !== want) out.push('IS-1 the piece ' + JSON.stringify(piece) + ' stands as ' + S.standingOf(piece) + ', not ' + want);
    if (S.itemIdOf(piece) !== id) out.push('IS-1 the piece ' + JSON.stringify(piece) + ' shows the item ' + JSON.stringify(S.itemIdOf(piece)) + ', not ' + id);
  }

  /* IS-2 */
  const framed = (h, std) => new RegExp('class="hh-icon hh-std is-' + std + '[" ]').test(h) && (h.match(/<img /g) || []).length <= 1;
  const rareIcon = B.itemIconHtml(G, RARE), sigIcon = B.itemIconHtml(G, sig), plainIcon = B.itemIconHtml(G, 'steel_sword');
  if (!framed(rareIcon, 'rare') || !rareIcon.includes('items/iron_sword.png')) out.push('IS-2 a Rare piece\'s icon is ' + rareIcon);
  if (!framed(sigIcon, 'signature')) out.push('IS-2 a Signature\'s icon is ' + sigIcon);
  if (/hh-std/.test(plainIcon) || !plainIcon.includes('items/steel_sword.png')) out.push('IS-2 a plain piece\'s icon is ' + plainIcon);
  const sigPocket = P.pocketHtml(sig, G), plainPocket = P.pocketHtml('steel_sword', G);
  if (!framed(sigPocket, 'signature')) out.push('IS-2 the bag pocket of a Signature has no frame: ' + sigPocket);
  if (/hh-std|rar-|hw-pips/.test(plainPocket)) out.push('IS-2 the bag pocket of a plain steel piece is painted: ' + plainPocket);
  if (/Rare|Epic|Legendary|Mythic|Unique/.test(L.kindWords('steel_sword')) || /Rare|Mythic/.test(L.kindWords('krells_tollgate'))) {
    out.push('IS-2 a plain piece\'s kind line names a rung: ' + L.kindWords('steel_sword') + ' / ' + L.kindWords('krells_tollgate'));
  }
  if (!/, Rare$/.test(L.kindWords('iron_sword', RARE))) out.push('IS-2 a Rare piece\'s kind line is ' + L.kindWords('iron_sword', RARE));
  /* a Signature has no catalogue row: its name is its own and its kind line names it (visual read 2026-11-26: the bag read
     "Barrow knights blade" with no kind line) */
  for (const id of sigIds) {
    if (B.itemName(id) !== SG.SIGNATURES[id].name) out.push('IS-2 the Signature ' + id + ' is named ' + JSON.stringify(B.itemName(id)) + ', not its own name');
    if (!/^(Weapon|Armor|Jewelry), (Tier \d, )?Signature$/.test(L.kindWords(id)) || /Tier/.test(L.kindWords(id)) !== !!(IT.ITEMS[id] && IT.ITEMS[id].tier)) out.push('IS-2 the Signature ' + id + '\'s kind line is ' + JSON.stringify(L.kindWords(id)));
    /* its tooltip names its rule, and its "Used for" is the slot it is worn in, never unsellable stock (visual read 2026-11-26) */
    const tip = TIP.tipHtml(id, {});
    const ruleEsc = L.signatureRuleOf(id).replace(/&/g, '&amp;').replace(/'/g, '&#39;');
    if (!tip.includes('hw-tip-rule') || !ruleEsc || !tip.includes(ruleEsc)) out.push('IS-2 the Signature ' + id + '\'s tooltip names no rule: ' + tip.slice(0, 200));
    const uses = L.usesOf(id);
    if (uses.includes(TX.ITEM_TEXT.keep_only) || !uses.some((u) => /^Worn in the /.test(u))) out.push('IS-2 the Signature ' + id + ' is used for ' + JSON.stringify(uses));
  }
  /* (lane/cloud-signatures-drop) a found Signature piece's card is named for its Signature, not its base (the found line names it so),
     and every Signature's card says its group's limit (SIGNATURE_RULES.groups); a Rare and a plain piece say neither */
  {
    const belt = TIP.tipHtml('mithril_belt', { piece: { base: 'mithril_belt', slot: 'belt', rarity: 'signature', signature: 'cairn_belt', traits: [] } });
    if (!belt.includes('>' + SG.SIGNATURES.cairn_belt.name + '</b>')) out.push('IS-2 a Signature piece\'s card is named ' + JSON.stringify((belt.match(/hw-tip-name[^>]*>([^<]*)</) || [])[1]));
    const row = (id) => '<small>' + TX.ITEM_TEXT.sig_limit + '</small>' + TX.ITEM_TEXT['sig_one_' + SG.signatureGroup(id)], one = '<small>' + TX.ITEM_TEXT.sig_limit + '</small>';
    for (const [what, tip, id] of [['the Signature piece', belt, 'cairn_belt'], ...sigIds.map((id) => ['the Signature ' + id, TIP.tipHtml(id, {}), id])]) if (!tip.includes(row(id))) out.push('IS-2 ' + what + '\'s card never says its limit');
    if ([TIP.tipHtml('iron_sword', { piece: RARE }), TIP.tipHtml('steel_sword', {})].some((tip) => tip.includes(one))) out.push('IS-2 a Rare or a plain piece says one Signature plays a hero');
  }
  /* IS-6 THE REQUIRES ROW: every Signature on every weapon type, out of one table of what plays its rule. */
  {
    const AB = await imp('src/data/abilities.js');
    const piece = (sig, base) => ({ base, slot: 'x', rarity: 'signature', signature: sig, traits: [] });
    const row = (sig, base, hero) => (TIP.tipHtml(base, { piece: piece(sig, base), ...hero }).match(/<p class="hw-tip-line hw-tip-needs( is-short)?"><small>Requires<\/small>([^<]*)<\/p>/) || []).slice(1).join('|').replace(/&#39;/g, '\'');
    const HAND = { shield: { weapon: 'mithril_sword', shield: 'practice_shield' }, dual_axe: { weapon: 'practice_hatchets' }, club: { weapon: 'mithril_warhammer' },
      ranged: { weapon: 'maple_bow' }, crossbow: { weapon: 'maple_crossbow' },
      javelin: { weapon: 'practice_javelin', shield: 'practice_shield' }, scythe: { weapon: 'practice_scythe' }, grimoire: { weapon: 'practice_grimoire' }, destruction: { weapon: 'maple_wand' }, restoration: { weapon: 'maple_staff' }, spirit_blades: { weapon: 'mithril_spirit_blades' } };
    const WORD = { shield: 'Sword and Shield', spirit_blades: 'Spirit Blades', dual_axe: 'Hatchets', club: 'Hammer', ranged: 'Bow', crossbow: 'Crossbow', javelin: 'Javelin and Shield', scythe: 'Scythe', grimoire: 'Grimoire', destruction: 'Wand', restoration: 'Staff' };
    const ANY = 'Any ability that casts a shield', shells = { shield: ['shelter', 'iron_wall'], crossbow: ['take_cover'], destruction: ['arcane_barrier'], restoration: ['protective_ward', 'thorn_ward'] };
    const mend = { shield: ['stand_fast'], spirit_blades: ['called_home', 'closed_circle'], dual_axe: ['red_harvest', 'red_wager'], club: ['dig_in', 'grudge'], ranged: ['bind_wounds', 'slip_away'], crossbow: ['take_cover', 'dug_in'],
      javelin: ['hunters_resolve'], scythe: ['gather_in', 'last_sheaf'], grimoire: ['blood_ledger'], restoration: ['clear_spring'] };
    const flame = { shield: ['flame_strike', 'rime_strike'], spirit_blades: ['burning_blades', 'frozen_blades'] }, idol = { ...flame, scythe: ['shackle', 'tangle'], grimoire: ['slow_rot', 'kindling_page'] };
    /* sid: [the base its piece is, { weapon type: the abilities that start its rule }] */
    const STARTS = {
      lurchers_collar: ['cobalt_necklace', { ranged: ['hunters_mark'] }], bannermans_pavise: ['mithril_shield', { shield: ['challenge', 'shield_throw'], javelin: ['pinning_throw'] }],
      bargemans_pole: ['maple_staff', { restoration: ['greater_mend', 'slow_water'] }], barrow_knights_blade: ['mithril_sword', { shield: ['power_strike', 'shield_bash'] }],
      burnmasters_tally: ['cobalt_necklace', { grimoire: ['last_page'], destruction: ['fireball', 'hailfall'] }], charred_sabre: ['mithril_sword', { shield: flame.shield }], ferry_pennies: ['mithril_earrings', mend],
      fleshers_strop: ['mithril_belt', { ranged: ['precision_shot', 'barbed_arrow'], crossbow: ['siege_bolt'], javelin: ['impale', 'barbed_spear'], grimoire: ['ink_lash'] }], grave_guards_mail: ['mithril_platebody', shells],
      greened_bracers: ['mithril_gauntlets', { restoration: ['green_sickness', 'nettle_field'] }], hall_fire_wand: ['maple_wand', { destruction: ['fireball', 'hailfall'] }], kobold_idol: ['cobalt_necklace', idol],
      lamplighters_robe: ['mithril_platebody', { destruction: ['arcane_barrier'] }], lock_keepers_chain: ['cobalt_necklace', { restoration: ['spring_tide', 'held_breath'] }],
      pikemans_gauntlets: ['mithril_gauntlets', { shield: flame.shield }], provosts_longbow: ['maple_bow', { ranged: ['precision_shot', 'barbed_arrow'] }], sallows_wreath: ['mithril_helm', { grimoire: ['turn_the_page'], restoration: ['green_sickness', 'nettle_field'] }],
      brewers_apron: ['mithril_platebody', { restoration: ['circle_of_renewal', 'clear_spring'] }], catacomb_shroud: ['mithril_platebody', { grimoire: ['unwrite'], destruction: ['hoarfrost', 'ember_bed'] }],
      coal_runners_bow: ['maple_bow', { ranged: ['flame_volley', 'rime_volley'] }], drovers_hat: ['mithril_helm', shells], floodwater_hatchets: ['practice_hatchets', { dual_axe: ['rend'] }],
      ledgehide_breeches: ['mithril_platelegs', { spirit_blades: ['crossed_blades'], javelin: ['shield_brace', 'hold_ground'] }], ossuary_helm: ['mithril_helm', { shield: ['frost_slam'] }], stable_trolls_maul: ['mithril_warhammer', { club: ['stagger'] }],
      teamsters_mitts: ['mithril_gauntlets', { shield: ['power_strike', 'shield_bash'], spirit_blades: ['there_and_back', 'stuck_fast'], club: ['crack_plate'], javelin: ['finishing_throw'], scythe: ['long_cut', 'far_hook'] }], the_wood_book: ['mithril_shield', { destruction: ['frost_lance', 'ember_dart'] }],
      klappas_club: ['klappas_club', { club: ['turning_cut'] }], bellowsmouth_wand: ['willow_wand', { destruction: ['fireball', 'hailfall'] }],
      hobbs_come_along: ['mithril_scythe', { scythe: ['reap'] }], sowers_regret: ['rune_scythe', { scythe: ['reap'] }], gatekeepers_answer: ['rune_javelin', { javelin: ['shield_brace', 'hold_ground'] }],
      old_splinter: ['ember_javelin', { javelin: ['impale', 'barbed_spear'] }], next_of_kin: ['willow_grimoire', { grimoire: ['slow_rot', 'kindling_page'] }], hags_long_list: ['duskwood_grimoire', { grimoire: ['last_page'] }], troll_pickers_hooks: ['practice_hatchets', { dual_axe: ['gash'] }], wyvern_barb_crossbow: ['maple_crossbow', { crossbow: ['skewer', 'caltrops'] }],
    };
    const named = Object.values(SG.SIGNATURES).filter((s) => s.move).map((s) => s.id).sort().join();
    if (named !== Object.keys(STARTS).sort().join()) out.push('IS-6 the table and the Signatures that name an ability differ: ' + named);
    for (const [sid, [base, at]] of Object.entries(STARTS)) {
      const s = SG.SIGNATURES[sid], any = at === shells, held = s.slot === 'weapon', bare = (s.slot === 'shield' && Object.keys(at).length === 1) || (held && Object.keys(at).length === 1);
      if (!L.signatureNeedOf(base, piece(sid, base), {})) { out.push('IS-6 ' + sid + ' names nothing'); continue; }
      const says = (d) => at[d].map((x) => AB.ABILITIES[x].n).join(' or ') + (bare ? '' : ' (' + WORD[d] + ')');
      const all = any ? ANY : Object.keys(HAND).filter((d) => at[d]).map(says).join(', ');
      const want = (what, got, w) => { if (got !== w) out.push('IS-6 ' + sid + ' ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(w)); };
      want('with no hero', row(sid, base, {}), '|' + all);
      for (const [d, equipment] of Object.entries(HAND)) {
        /* a weapon is read as if in the hand: beside a shield only a sword makes another weapon type */
        const then = !held ? d : at.sword ? (equipment.shield ? 'shield' : 'sword') : Object.keys(at)[0], mine = at[then], one = any ? ANY : mine ? says(then) : all;
        want('on a ' + WORD[d] + ' before the server said the bar', row(sid, base, { equipment, bar: null }), (mine ? '' : ' is-short') + '|' + one);
        want('on a ' + WORD[d] + ' without it on the bar', row(sid, base, { equipment, bar: [] }), !mine ? ' is-short|' + all : then === d ? ' is-short|' + one + '. Missing from the action bar' : '|' + one);
        for (const x of mine && then === d ? mine : []) {
          want('on a ' + WORD[d] + ' with ' + x, row(sid, base, { equipment, bar: ['challenge', x] }), '|' + one);
          /* a bar saved with another weapon in hand holds the old move's name (abilities.js moveOf) */
          const old = AB.ABILITIES[x].takes; if (old) want('on a ' + WORD[d] + ' with a bar saved as ' + old, row(sid, base, { equipment, bar: [old] }), '|' + one);
        }
      }
    }
    if (row('barrow_knights_blade', 'mithril_sword', { equipment: HAND.shield, bar: ['flame_strike'] }) !== ' is-short|Power Strike or Shield Bash. Missing from the action bar') out.push('IS-6 Flame Strike passes for the Power Strike of Barrow Knight\'s Blade');
    /* the six that wait for a kind of rune ability, or save the runes of one */
    const FIRE = '|Any Ice rune spell, then any Fire rune spell';
    for (const [what, got, w] of [
      ['Riverstone Earrings in a shop, no hero', row('riverstone_earrings', 'mithril_earrings', {}), '|Any Water rune heal (Staff)'],
      ['Riverstone Earrings on a healer with Spring Tide alone', row('riverstone_earrings', 'mithril_earrings', { equipment: HAND.restoration, bar: ['spring_tide'] }), '|Any Water rune heal (Staff)'],
      ['Riverstone Earrings on a healer with Purifying Spring alone', row('riverstone_earrings', 'mithril_earrings', { equipment: HAND.restoration, bar: ['clear_spring'] }), '|Any Water rune heal (Staff)'],
      ['Riverstone Earrings on a healer who heals with no Water rune', row('riverstone_earrings', 'mithril_earrings', { equipment: HAND.restoration, bar: ['green_sickness'] }), ' is-short|Any Water rune heal (Staff). Missing from the action bar'],
      ['Riverstone Earrings on a hammer, whose Endure needs no rune', row('riverstone_earrings', 'mithril_earrings', { equipment: HAND.club, bar: ['dig_in'] }), ' is-short|Any Water rune heal (Staff)'],
      ['Stoker\'s Ring on a wand with both halves', row('stokers_ring', 'mithril_ring', { equipment: HAND.destruction, bar: ['fireball', 'frost_lance'] }), FIRE],
      ['Stoker\'s Ring on a wand with the Ice half alone', row('stokers_ring', 'mithril_ring', { equipment: HAND.destruction, bar: ['frost_lance'] }), ' is-short' + FIRE + '. Missing from the action bar'],
      ['Stoker\'s Ring on a sword and shield', row('stokers_ring', 'mithril_ring', { equipment: HAND.shield, bar: ['frost_slam', 'flame_strike'] }), FIRE],
      ['Stoker\'s Ring on a bow', row('stokers_ring', 'mithril_ring', { equipment: HAND.ranged, bar: ['flame_volley'] }), ' is-short' + FIRE],
      ['Stoker\'s Ring on a staff', row('stokers_ring', 'mithril_ring', { equipment: HAND.restoration, bar: ['greater_mend'] }), ' is-short' + FIRE],
      ['Thrower\'s Ring on a healer\'s ward', row('throwers_ring', 'mithril_ring', { equipment: HAND.restoration, bar: ['protective_ward'] }), '|Any shield spell with an Earth rune'],
      ['Fledgling Claw on Spirit Blades', row('fledgling_claw', 'cobalt_necklace', { equipment: HAND.spirit_blades, bar: ['called_home'] }), ' is-short|Any Rupture rune spell'],
      ['Vault Leech Ring on a healer with Pestilence', row('vault_leech_ring', 'mithril_ring', { equipment: HAND.restoration, bar: ['green_sickness'] }), '|Any Poison rune spell'],
      ['The Cold Candle, which names its one spell', row('the_cold_candle', 'cobalt_necklace', { equipment: HAND.destruction, bar: ['fireball'] }), ' is-short|Frost Lance (Wand). Missing from the action bar'],
    ]) if (got !== w) out.push('IS-6 ' + what + ' reads ' + JSON.stringify(got) + ', want ' + JSON.stringify(w));
    if (row('cairn_belt', 'mithril_belt', { equipment: HAND.shield, bar: [] }) !== '') out.push('IS-6 Cairn Belt, whose rule starts from no ability, has a Requires row');
    if (/hw-tip-needs/.test(TIP.tipHtml('iron_sword', { piece: RARE }))) out.push('IS-6 a Rare carries a Requires row');
    /* every Signature that names an ability or a rune's family says what it needs, in words of its own (a new family or kind has its row) */
    for (const [sid, s] of Object.entries(SG.SIGNATURES)) if ((s.move || s.family) && !/^[A-Z]/.test((L.signatureNeedOf(sid, null, null) || {}).text || '')) out.push('IS-6 ' + sid + ' names no need: ' + JSON.stringify(L.signatureNeedOf(sid, null, null)));
  }
  const pieceRule = L.signatureRuleOf('iron_sword', { base: 'iron_sword', signature: sig });
  if (!pieceRule || pieceRule !== L.signatureRuleOf(sig)) out.push('IS-2 a Signature piece\'s rule reads ' + JSON.stringify(pieceRule));
  if (L.signatureRuleOf('iron_sword', RARE) || /hw-tip-rule/.test(TIP.tipHtml('iron_sword', { piece: RARE })) || /hw-tip-rule/.test(TIP.tipHtml('steel_sword', {}))) {
    out.push('IS-2 a piece that is no Signature carries a Signature\'s rule');
  }
  /* (lane/traits-live, visual read 2026-12-05) a Rare's card names each Trait at its rank and what it does there: the row's tip with the
     rank's shown percent, never a raw {pct}; a plain piece and a Signature carry no Trait line */
  {
    const two = { base: 'iron_sword', slot: 'weapon', rarity: 'rare', traits: [{ id: 'file_breaker', rank: 3 }, { id: 'hasks_bargain', rank: 2 }] };
    const tip = TIP.tipHtml('iron_sword', { piece: two });
    const lines = tip.match(/<p class="hw-tip-line hw-tip-trait"><small>[^<]*<\/small>[^<]*<\/p>/g) || [];
    if (lines.length !== 2 || !lines[0].includes('<small>File Breaker III</small>+7% area damage when hitting 3+ enemies')
      || !lines[1].includes('<small>Hask&#39;s Bargain II</small>+9.5% damage below 90% health, but +5% damage taken') || /\{(pct|gain)\}/.test(tip)) {
      out.push('IS-2 a Rare\'s card names its Traits as ' + JSON.stringify(lines));
    }
    if (/hw-tip-trait/.test(TIP.tipHtml('steel_sword', {})) || /hw-tip-trait/.test(TIP.tipHtml(sig, {})) || /hw-tip-trait/.test(TIP.tipHtml('iron_sword', { piece: { base: 'iron_sword', signature: sig } }))) {
      out.push('IS-2 a plain piece or a Signature carries a Trait line');
    }
    /* (lane/d-tower-chests 2026-12-10) a plain item that always carries a Trait (a Tower weapon, traits.js fixedOn) names it on its card
       like a Rare does, so the chest's best find says what it is for */
    const fixed = (TIP.tipHtml('bierguard_sword', {}).match(/<p class="hw-tip-line hw-tip-trait"><small>[^<]*<\/small>[^<]*<\/p>/g) || []);
    if (fixed.length !== 1 || !fixed[0].includes('<small>Pruning Cut III</small>+7% damage vs targets below 50% health')) out.push('IS-2 a Tower weapon\'s card names its Trait as ' + JSON.stringify(fixed));
  }
  /* (lane/tower-trait-reads) a Tower weapon reads as the Rare it is, the way a Trait piece does: framed in the bag, named with its Trait and
     rank on every list (piece-words.js nameWithTraits: the pocket, the compare's worn side), "Rare" on its kind line and its worn slot; a
     plain sword none of it (CONTROL) */
  {
    const tw = 'bierguard_sword', said = B.itemName(tw) + ' · Pruning Cut III';
    const twPocket = P.pocketHtml(tw, G);
    if (!framed(twPocket, 'rare') || !twPocket.includes('aria-label="' + said + '"')) out.push('IS-2 the bag pocket of a Tower weapon reads ' + twPocket.slice(0, 260));
    if (!/, Rare$/.test(L.kindWords(tw))) out.push('IS-2 a Tower weapon\'s kind line is ' + L.kindWords(tw));
    if (PW.standingWord(tw) !== 'Rare') out.push('IS-2 a worn Tower weapon\'s slot says ' + JSON.stringify(PW.standingWord(tw)) + ', not Rare');
    const vs = (TIP.tipHtml('steel_sword', { worn: tw }).match(/<p class="hw-tip-cmp">([^<]*)<\/p>/) || [])[1];
    if (vs !== 'Compared to ' + said) out.push('IS-2 the compare against a worn Tower weapon reads ' + JSON.stringify(vs));
    if (PW.nameWithTraits('steel_sword') !== B.itemName('steel_sword') || PW.standingWord('steel_sword') !== '' || !P.pocketHtml('steel_sword', G).includes('aria-label="' + B.itemName('steel_sword') + '"')) {
      out.push('IS-2 (CONTROL) a plain sword reads ' + JSON.stringify([PW.nameWithTraits('steel_sword'), PW.standingWord('steel_sword')]));
    }
  }
  const sigCard = C.cardLayout(Object.assign(C.cardFacts({ kind: 'rare', item: sig }), { icon: 'assets/icons-bundle/pixel/items/' + sig + '.png' }));
  const plainCard = C.cardLayout(C.cardFacts({ kind: 'rare', item: 'steel_sword' }));
  const nine = sigCard.steps.find((s) => s.op === 'nine'), icon = sigCard.steps.find((s) => s.op === 'icon');
  if (!nine || !/std-frame-signature\.png$/.test(nine.src) || !icon || sigCard.steps.indexOf(nine) > sigCard.steps.indexOf(icon)
    || nine.x !== icon.x - nine.px || nine.size !== icon.size + 2 * nine.px) out.push('IS-2 the share card does not frame a Signature under its icon: ' + JSON.stringify(nine));
  if (!sigCard.steps.some((s) => s.op === 'text' && s.fill === '--rar-unique')) out.push('IS-2 the share card does not ink a Signature\'s name');
  if (plainCard.steps.some((s) => s.op === 'nine') || plainCard.steps.some((s) => s.fill && /^--rar-/.test(s.fill))) out.push('IS-2 the share card paints a plain find');

  /* IS-3 */
  const read = (f) => readFileSync(join(base, f), 'utf8');
  for (const [f, what] of Object.entries(SURFACES)) if (!/\bitemIconHtml\(/.test(read(f))) out.push('IS-3 ' + what + ' (' + f + ') does not draw its icon through itemIconHtml');
  const shell = filesUnder(join(base, 'src', 'shell'), '.js');
  for (const p of shell) {
    const f = rel(base, p), text = readFileSync(p, 'utf8');
    const uses = (text.match(/PIXEL_DIR\s*\+/g) || []).length;
    const allowed = OWN_ART[f] ? OWN_ART[f][0] : 0;
    if (uses !== allowed) out.push('IS-3 ' + f + ' writes an item\'s art path ' + uses + ' time(s), listed ' + allowed + (uses > allowed ? ': draw it with itemIconHtml' : ': a stale OWN_ART row'));
    if (/'rar-'\s*\+|\brarityOf\(/.test(text)) out.push('IS-3 ' + f + ' paints by the catalogue\'s rung');
  }
  for (const p of filesUnder(join(base, 'src', 'styles'), '.css')) if (/\.rar-[a-z]|\[class\*="rar-"\]|--pocket-rar/.test(readFileSync(p, 'utf8'))) out.push('IS-3 ' + rel(base, p) + ' paints by the catalogue\'s rung');
  for (const [f, [n, what]] of Object.entries(NAMED_LINES)) {
    const uses = (read(f).match(/\b(nameWithTraits|traitWords)\(/g) || []).length;
    if (uses < n) out.push('IS-3 ' + what + ' (' + f + ') says a Trait on ' + uses + ' of its ' + n + ' item lines (nameWithTraits, traitWords): a Tower weapon reads plain there');
  }

  /* IS-4 */
  const hunt = read('src/styles/hunt.css'), win = read('src/styles/windows.css');
  const rule = (css, sel) => { const i = css.indexOf(sel + ' {'); return i < 0 ? '' : css.slice(i, css.indexOf('}', i)); };
  const before = rule(hunt, '.hh-std::before');
  if (!/inset:\s*calc\(-1 \* var\(--art-px\)\)/.test(before)) out.push('IS-4 the frame is not one art px outside the icon: ' + before);
  for (const [sel, png, src] of [['.hh-std::before', 'std-frame-rare.png', before], ['.hh-std.is-very_rare::before', 'std-frame-very-rare.png', rule(hunt, '.hh-std.is-very_rare::before')], ['.hh-std.is-signature::before', 'std-frame-signature.png', rule(hunt, '.hh-std.is-signature::before')]]) {
    const im = decodePNG(readFileSync(join(ROOT, 'assets', 'ui', png)));
    const n = (im.width - 1) / 2;
    const re = new RegExp("url\\('\\.\\./\\.\\./assets/ui/" + png.replace('.', '\\.') + "'\\)\\s+" + n + '\\s*/\\s*var\\(--art-' + n + '\\)');
    if (!re.test(src)) out.push('IS-4 ' + sel + ' does not draw ' + png + ' at its slice ' + n + ' (' + n + ' art px): ' + src);
  }
  /* IS-7 */
  const { TRAINING_GEAR_ITEMS, TRAINING_SKILLS } = await imp('src/data/training.js'), { PALETTE_RGB } = await imp('src/data/world/palette.js');
  for (const g of TRAINING_GEAR_ITEMS) if (!B.itemIconHtml(G, g.id).includes('class="hh-icon is-train is-' + g.skill + '"')) out.push('IS-7 ' + g.id + ' is drawn unlit: ' + B.itemIconHtml(G, g.id));
  if (/is-train/.test(plainIcon + rareIcon + B.itemIconHtml(G, 'bread'))) out.push('IS-7 an item that trains nothing is lit');
  const lit = rule(hunt, '.hh-icon.is-train'), sheet = decodePNG(readFileSync(join(ROOT, 'assets', 'ui', 'train-glow.png'))), FR = sheet.width / 32;
  if (!lit.includes("url('../../assets/ui/train-glow.png')") || !lit.includes('/ ' + FR * 100 + '% ' + TRAINING_SKILLS.length * 100 + '%') || !lit.includes('steps(' + FR + ') infinite') || sheet.height !== 32 * TRAINING_SKILLS.length) out.push('IS-7 the light\'s rule is not its sheet\'s ' + FR + ' frames: ' + lit);
  if (!/prefers-reduced-motion: reduce\) \{ \.hh-icon\.is-train \{ animation: none; \} \}/.test(hunt)) out.push('IS-7 the light moves for a player who asked for less motion');
  const taken = new Set(['#4fa8e8', '#a8e4ff', '#9b72d0', '#b8a0e2', '#f2a03a', '#ffd36a', '#e8c547', '#cfa25c'].map((c) => parseInt(c.slice(1), 16)).concat(...Object.values(PALETTE_RGB.weaponGlow)));
  TRAINING_SKILLS.forEach((skill, row) => {
    const y = Number((/background-position-y: ([\d.]+)%/.exec(rule(hunt, '.hh-icon.is-train.is-' + skill)) || [0, 0])[1]);
    if (Math.abs(y - row * 100 / (TRAINING_SKILLS.length - 1)) > 0.01) out.push('IS-7 ' + skill + ' is lit from another skill\'s row');
    const art = TRAINING_GEAR_ITEMS.filter((g) => g.skill === skill).map((g) => decodePNG(readFileSync(join(ROOT, 'assets', 'icons-bundle', 'pixel', 'items', g.id + '.png'))));
    let was = null;
    for (let f = 0; f < FR; f++) {
      const px = [];
      for (let i = 0; i < 1024; i++) { const o = ((row * 32 + (i >> 5)) * sheet.width + f * 32 + (i & 31)) * 4; px.push(sheet.data[o + 3] ? sheet.data[o] << 16 | sheet.data[o + 1] << 8 | sheet.data[o + 2] : -1); }
      if (px.some((c) => taken.has(c))) out.push('IS-7 ' + skill + ' frame ' + f + ' burns in a standing\'s or a weapon glow\'s colour');
      for (const im of art) if (px.filter((c, i) => c >= 0 && im.data[i * 4 + 3] < 128).length < 40) out.push('IS-7 ' + skill + ' frame ' + f + ' shows no light round an icon');
      const key = px.join();
      if (key === was) out.push('IS-7 ' + skill + ' frame ' + f + ' is the one before it');
      was = key;
    }
  });
  /* IS-5 */
  const inks = { hunt, windows: win, summary: read('src/styles/summary.css') };
  for (const [name, css] of Object.entries(inks)) for (const m of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const [std, ink] of [['very_rare', '--rar-epic'], ['signature', '--rar-unique']]) {
      if (m[1].split(',').some((s) => s.includes('is-' + std)) && /(?:^|;|\s)color:\s*var\(--rar-/.test(m[2]) && !m[2].includes(ink)) out.push('IS-5 ' + name + '.css inks a ' + std + ' as another standing: ' + m[1].trim().slice(0, 120));
    }
  }
  for (const [name, sel] of [['hunt', '.hc-link'], ['hunt', '.hc-std'], ['hunt', '.hi-name'], ['windows', '.hw-tip-name'], ['summary', '.hsum-rare'], ['summary', '.haway-best'], ['summary', '.haway-find']]) {
    if (!new RegExp('\\' + sel + '\\.is-very_rare[^{}]*\\{[^{}]*color: var\\(--rar-epic\\)').test(inks[name])) out.push('IS-5 ' + name + '.css never inks ' + sel + '.is-very_rare');
  }
  if (!/std-frame-very-rare\.png/.test(rule(win, '.hw-alert.is-big'))) out.push('IS-5 a Very Rare\'s alert is not in its frame');
  const VERY = { base: 'iron_sword', slot: 'weapon', rarity: 'very_rare', traits: [{ id: 'file_breaker', rank: 1 }, { id: 'soft_scale', rank: 1 }], signature: null };
  if (!framed(B.itemIconHtml(G, VERY), 'very_rare')) out.push('IS-5 a Very Rare\'s icon is ' + B.itemIconHtml(G, VERY));
  for (const [p, want] of [[VERY, true], [{ base: 'iron_sword', signature: sig }, true], [RARE, false], [null, false]]) if (PW.isBigFind(p) !== want) out.push('IS-5 isBigFind(' + JSON.stringify(p) + ') is ' + !want);
  const veryCard = C.cardLayout(Object.assign(C.cardFacts({ kind: 'rare', item: 'iron_sword', piece: VERY }), { icon: 'assets/icons-bundle/pixel/items/iron_sword.png' }));
  if (!veryCard.steps.some((s) => s.op === 'nine' && /std-frame-very-rare\.png$/.test(s.src)) || !veryCard.steps.some((s) => s.op === 'text' && s.fill === '--rar-epic')) out.push('IS-5 the share card draws a Very Rare as something else');
  for (const [body, std, words] of [['found a Very Rare: [[very_rare:iron_sword]] ([[trait:file_breaker:1]] · [[trait:soft_scale:1]]).', 'very_rare', 'Very Rare'], ['found a Rare: [[rare:iron_sword]] ([[trait:file_breaker:1]]).', 'rare', 'Rare']]) {
    const parts = CL.partsOf(body, true), inked = parts.filter((p) => p.std);
    if (inked.length !== 1 || inked[0].std !== std || inked[0].text !== words) out.push('IS-5 the notice "' + body.slice(0, 30) + '" inks ' + JSON.stringify(inked));
    if (parts.map((p) => p.text || '#').join('') !== 'found a ' + words + ': # (' + (std === 'rare' ? 'File Breaker I' : 'File Breaker I · Soft Scale I') + ').') out.push('IS-5 the notice reads ' + JSON.stringify(parts.map((p) => p.text || '#').join('')));
    if (CL.partsOf(body, false).some((p) => p.std)) out.push('IS-5 a player\'s own words are inked as a find');
  }
  const sealed = CL.partsOf('found a Very Rare Seal.', true);
  if (sealed.map((p) => p.text).join('') !== 'found a Very Rare Seal.' || !sealed.some((p) => p.std === 'very_rare' && p.text === 'Very Rare')) out.push('IS-5 a sealed Very Rare reads ' + JSON.stringify(sealed));
  if (!/position:\s*relative/.test(rule(hunt, '.hh-std > .hh-std-art, .hh-std > .hs-glyph'))) out.push('IS-4 the icon is not positioned above its frame');
  if (!/border-color:\s*transparent/.test(rule(win, '.hw-pocket:has(.hh-std), .hw-slot:has(.hh-std)'))) out.push('IS-4 a framed pocket keeps its rim beside the frame');
  /* the summary's drop lines keep a find's whole name (a half-width cell wraps it), so a Signature is never "Barrow Knight's Bl..." */
  if (!/white-space:\s*normal/.test(rule(read('src/styles/summary.css'), '.hsum-loot .hsum-name b'))) out.push('IS-4 the summary cuts a long find\'s name');
  return out;
}

const MUTANTS = [
  ['every plain id stands as Rare', 'src/shell/item-standing.js', "return n > 1 ? 'very_rare' : n === 1 ? 'rare' : null;", "return n > 1 ? 'very_rare' : 'rare';"],
  /* (lane/tower-trait-reads) a Tower weapon read plain again: its standing, its name's Trait, its compare, its picked line, its worn slot */
  ['a Tower weapon stands plain', 'src/shell/item-standing.js', 'const n = itemTraits(item).length;', 'const n = 0;'],
  ['a named piece is named without its Trait', 'src/shell/piece-words.js', "return (typeof p === 'string' ? itemName(p) : pieceName(p)) + (words ? ' · ' + words : '');", "return typeof p === 'string' ? itemName(p) : pieceName(p);"],
  ['the compare names a worn Tower weapon bare', 'src/shell/windows/item-tip.js', " : nameWithTraits(opt.worn)) }) : t('panes.vs_empty_slot')", " : itemName(opt.worn)) }) : t('panes.vs_empty_slot')"],
  ['the picked line names a Tower weapon bare', 'src/shell/windows/inventory/grid.js', "const traitLead = cur ? traitWords(cur) : '';", "const traitLead = '';"],
  ['the Market\'s rows name a Tower weapon bare', 'src/shell/windows/market/browse.js', 'const lead = traitWords(s.id);', "const lead = '';"],
  ['a worn Tower weapon\'s slot says no step', 'src/shell/piece-words.js', "const std = typeof p === 'string' ? standingOf(p) :", "const std = typeof p === 'string' ? null :"],
  ['a Trait does not make a Rare', 'src/shell/item-standing.js', '(Array.isArray(item.traits) && item.traits.length > 0)', 'false'],
  ['a forged Signature name stands', 'src/shell/item-standing.js', "if (typeof item.signature === 'string' && own(SIGNATURES, item.signature)) return 'signature';", "if (typeof item.signature === 'string') return 'signature';"],
  ['the icon drops its frame', 'src/shell/widgets/bits.js', '  if (std) return ', '  if (false) return '],
  ['the pocket paints the old rung', 'src/shell/windows/inventory/pockets.js', "'<li class=\"hw-pocket is-' + kindOf(id) + '\"", "'<li class=\"hw-pocket is-' + kindOf(id) + ' rar-rare\""],
  ['a plain piece is called Rare', 'src/shell/item-lore.js', "if (std) parts.push(t('item.rarity_' + std));", "parts.push(t('item.rarity_' + (std || 'rare')));"],
  ['a Signature reads its id spelled out', 'src/shell/widgets/bits.js', 'return Object.hasOwn(SIGNATURES, id) ? SIGNATURES[id].name : spelled(id);', 'return spelled(id);'],
  ['a Signature has no kind line', 'src/shell/item-lore.js', "  if (!it && Object.hasOwn(SIGNATURES, id)) return ", "  if (false) return "],
  ['the share card inks every find gold', 'src/shell/share-card.js', "fill: std ? std.ink : '--gold-2' }", "fill: '--gold-2' }"],
  ['the summary draws its own icon', 'src/shell/windows/hunt-summary-lines.js', "'<li class=\"hsum-item\"><span class=\"hsum-ico\">' + itemIconHtml(ctx.glyphs, x.it) + '</span>'", "'<li class=\"hsum-item\"><span class=\"hsum-ico\"><img src=\"' + PIXEL_DIR + x.it + '.png\"></span>'"],
  ['a training item is drawn unlit', 'src/shell/widgets/bits.js', "ITEMS[id].type === 'training' ?", "false ?"],
  ['every item is lit', 'src/shell/widgets/bits.js', "ITEMS[id] && ITEMS[id].type === 'training' ? ' is-train is-' + ITEMS[id].training.skill", "ITEMS[id] ? ' is-train is-' + ((ITEMS[id].training || {}).skill || 'melee')"],
  ['a wand is lit as a shield', 'src/styles/hunt.css', '.hh-icon.is-train.is-magic { background-position-y: 66.6667%; }', '.hh-icon.is-train.is-magic { background-position-y: 100%; }'],
  ['the light plays half its frames', 'src/styles/hunt.css', 'train-glow 1.6s steps(8) infinite', 'train-glow 1.6s steps(4) infinite'],
  ['the frame sits inside the icon', 'src/styles/hunt.css', 'inset: calc(-1 * var(--art-px));', 'inset: 0;'],
  ['the Signature frame at the Rare slice', 'src/styles/hunt.css', "std-frame-signature.png') 4 / var(--art-4)", "std-frame-signature.png') 3 / var(--art-3)"],
  /* (12-targets 8.14) a Very Rare drawn as a Rare again, one surface at a time */
  ['a Very Rare wears the Rare frame', 'src/styles/hunt.css', "std-frame-very-rare.png') 4 / var(--art-4)", "std-frame-rare.png') 3 / var(--art-3)"],
  ['a Very Rare\'s card is inked blue', 'src/styles/windows.css', '.hw-tip-name.is-very_rare { color: var(--rar-epic); }', '.hw-tip-name.is-very_rare { color: var(--rar-rare); }'],
  ['the Hunt Report inks a Very Rare blue', 'src/styles/summary.css', '.hsum-rare.is-very_rare .hsum-name small, ', ''],
  ['a Very Rare\'s alert is a plain line', 'src/shell/piece-words.js', "return std === 'very_rare' || std === 'signature';", "return std === 'signature';"],
  ['the share card inks a Very Rare blue', 'src/shell/share-card.js', "slice: 4, ink: '--rar-epic' }", "slice: 4, ink: '--rar-rare' }"],
  ['the chat says Very Rare in plain ink', 'src/social/chat-lines.js', '  return notice ? standingInked(out) : out;', '  return out;'],
  ['the summary cuts a find\'s name again', 'src/styles/summary.css', '.hsum-loot .hsum-name b { white-space: normal; line-height: 1.2; }', ''],
  ['a Signature piece\'s card names its base', 'src/shell/windows/item-tip.js', "esc(std === 'signature' && opt.piece ? pieceName(opt.piece) : rareTitle(opt.piece) || itemName(id))", 'esc(itemName(id))'],
  ['a Signature\'s card never says one plays a hero', 'src/shell/windows/item-tip.js', "  if (rule) h += '<p class=\"hw-tip-line\"><small>' + esc(t('item.sig_limit'))", "  if (false) h += '<p class=\"hw-tip-line\"><small>' + esc(t('item.sig_limit'))"],
  ['a Signature\'s card never says what it requires', 'src/shell/windows/item-tip.js', "  if (starts) h +=", "  if (false) h +="],
  ['the Requires row is never red', 'src/shell/windows/item-tip.js', "(starts.short ? ' is-short' : '')", "''"],
  ['the bar is never read', 'src/shell/item-lore.js', "|| !Array.isArray(hero.bar) ||", "|| true ||"],
  ['the weapon is never read', 'src/shell/item-lore.js', "return { text: said(seats), short: true };", "return { text: said(seats), short: false };"],
  ['Grave Guard\'s Mail asks for Shelter alone', 'src/data/signatures.js', "move: 'shelter', needs: 'any_shield',", "move: 'shelter',"],
  ['only the move\'s own name counts', 'src/shell/item-lore.js', "!own.includes(of) && standsFor(a.id, of)", "!own.includes(of) && a.id === of"],
  ['Lunge passes for a blade that names Power Strike alone', 'src/shell/item-lore.js', "s.reacts.filter((r) => r.itself === true)", "s.reacts.filter(() => false)"],
  ['the second ability a rule names is left out', 'src/shell/item-lore.js', "[s.move, ...s.reacts.map((r) => r.of)]", "[s.move]"],
  ['a saved bar is read by its old names', 'src/shell/item-lore.js', "ABILITIES[moveOf(now, x)]", "ABILITIES[x]"],
  ['a Signature\'s tooltip names no rule', 'src/shell/windows/item-tip.js', '  if (rule) h += \'<p class="hw-tip-line hw-tip-rule">', '  if (false) h += \'<p class="hw-tip-line hw-tip-rule">'],
  ['a Rare\'s card names no Trait', 'src/shell/windows/item-tip.js', "  for (const tr of traits) h +=", "  for (const tr of []) h +="],
  ['a Tower weapon\'s card names no Trait', 'src/shell/windows/item-tip.js', "  for (const tr of traits) h +=", "  for (const tr of traitRules(opt.piece)) h +="],
  ['a plain item reads as no piece', 'src/shell/piece-words.js', "(typeof p === 'string' ? itemTraits(p) : ", "(typeof p === 'string' ? [] : "],
  ['a Trait\'s rule shows its rank I percent at every rank', 'src/render/source-names.js', "Math.min(shown.rank.length, Number.isInteger(rank) ? rank : 1) - 1)", "Math.min(shown.rank.length, 1) - 1)"],
  ['a trade\'s gain is never filled in', 'src/render/source-names.js', ".replace('{gain}', dec(traitSizeOf(TRAITS[id]).gainShown[i]))", ''],
  ['a Signature reads as unsellable stock', 'src/shell/item-lore.js', '  if (!ITEMS[id] && Object.hasOwn(SIGNATURES, id)) {', '  if (false) {'],
  ['the frame is drawn over the icon', 'src/styles/hunt.css', '.hh-std > .hh-std-art, .hh-std > .hs-glyph { position: relative; }', '.hh-std > .hh-std-art, .hh-std > .hs-glyph { position: static; }'],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/item-standing.mjs', pure, mutants: MUTANTS,
  green: 'Rare and Signature pieces stand out in one frame on every surface; plain gear paints by nothing' });
