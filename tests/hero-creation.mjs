#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/hero-creation.mjs — A NEW HERO IS NAMED, COLOURED AND KITTED, ONCE.
//
// Tyler 2026-10-20: creating a hero is a short step (a name, colours for Head,
// Body, Legs and Feet, a preview that follows the picks), the hero enters the
// world only once named, and every new hero owns ALL six starter weapon sets.
// The same day (q02): the Shop sells NO supplies (food, drink, ammo); it keeps
// gear and tools, and supplies come from the action bar at the store price per use.
//
//   H-D  the data: the four regions equal the server's hr_base_regions(); the
//        six starter sets are in the kit, each plays its role, and no practice
//        item sells or trades (a fresh account mints no gold from its kit)
//   H-C  the client step: the preview repaints a region with the picked dye;
//        every server refusal reads as a sentence. H-C3: the Shop has no Refill
//        tab, Hunt prep no refill, the hunt summary no Restock, and the session
//        drops any supply offer a server still sends (the browser half of
//        2026-11-02-shop-no-supplies.sql; its server half is tests/alpha-server.mjs
//        A-NO-SUPPLY, the per-use bar charge tests/hunt-sessions-settle.mjs STORE)
//   H-S  the server, on the replayed chain as the client role: hr_create_hero
//        names, colours and kits a hero in one intent; the six sets are owned;
//        hr_load refuses an unnamed character (needs_name, with hero_slots);
//        refusals create nothing; a second apply of this file and of
//        2026-11-02-shop-no-supplies.sql is byte-identical
//
//   node tests/hero-creation.mjs            the guard
//   node tests/hero-creation.mjs --mutate   each planted defect must turn it red
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job db-replay-4, step "Hero creation — name, colours, the practice kit, no name no world"):
//  2026-11-02-hero-creation.sql (Tyler 2026-10-20): a hero is created with a
//  name and four colours in ONE intent, owns all six starter weapon sets
//  (none sells), and an unnamed character does not enter the world. The same
//  guard holds the browser half of 2026-11-02-shop-no-supplies.sql (no Refill,
//  no Restock, no supply offer); its server half is alpha-server A-NO-SUPPLY.
//  --mutate plants four server and seven data/client defects.
// ════════════════════════════════════════════════════════════════════════
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { bootReplay, inventory, ROOT } from './schema-replay.mjs';
import { isMain } from './_is-main.mjs';
import { ITEMS } from '../src/data/items.js';
import { START_INVENTORY, START_EQUIPMENT, STARTER_SETS } from '../src/data/start-kit.js';
import { BASE_REGIONS, BASE_DEFAULT_COLORS } from '../src/data/outfits.js';
import { roleForWeapon, roleKeyOf } from '../src/data/hunt-roles.js';
import { vendorPriceOf } from '../supabase/functions/hr-accrue/catalogue.js';
import { previewDyes, refusalText, howYouFightHtml, startWords, regionWords, swatchesHtml, regionShown, noColorsWords, colorsHtml, outfitFor, START_OUTFIT, lineAfterPick, lineAfterName, playWaits, previewLook, looksHtml, BLANK_OUTFIT, BLANK_CUT } from '../src/app/hero-create.js';
import { OUTFITS, OUTFIT_VERSIONS, STARTER_LOOKS, starterLook } from '../src/data/hunt-outfits.js';
import { wearLook } from '../src/session/start-look.js';
import { OUTFIT_ROWS } from '../src/data/outfits.js';
import { roveStep } from '../src/utils/dom.js';
import { HOW_YOU_FIGHT, validate as validateHowToPlay, STARTER_PICKS } from '../src/data/how-to-play.js';
import { shopOf } from '../src/session/item-sections.js';
import { renderShop } from '../src/shell/windows/shop.js';
import { renderHuntSummary } from '../src/shell/windows/hunt-summary.js';
import { renderHuntPrep } from '../src/shell/windows/hunt-prep.js';

const MIG = '2026-11-02-hero-creation.sql';
const SHOP_MIG = '2026-11-02-shop-no-supplies.sql';
/* What each starter set's weapon plays (hunt-roles.js), the set's purpose. */
const SET_ROLE = { tank: 'tank', dual_axes: 'melee_dps', club: 'melee_dps', mage: 'mage', ranger: 'ranger', healer: 'healer', javelin: 'skirmisher', scythe: 'melee_dps', grimoire: 'mage', spirit_blades: 'melee_dps' };

// ── H-D ─────────────────────────────────────────────────────────────────────
export function checkData({ items = ITEMS, inv = START_INVENTORY, eq = START_EQUIPMENT, sets = STARTER_SETS, sql } = {}) {
  const out = [];
  const m = /array\[([^\]]*)\]::text\[\]/.exec(sql || '');
  const server = m ? m[1].split(',').map((s) => s.trim().replace(/'/g, '')) : null;
  if (JSON.stringify(server) !== JSON.stringify(BASE_REGIONS)) out.push(`H-D1 hr_base_regions() ${JSON.stringify(server)} != BASE_REGIONS ${JSON.stringify(BASE_REGIONS)}`);
  if (Object.keys(sets).length !== 10) out.push(`H-D2 ${Object.keys(sets).length} starter sets, not ten`);
  const owned = new Set([...Object.keys(inv).filter((k) => inv[k] > 0), ...Object.values(eq)]);
  for (const [set, ids] of Object.entries(sets)) {
    for (const id of ids) {
      if (!owned.has(id)) out.push(`H-D2 ${set}: ${id} is not in the start kit`);
      const it = items[id];
      if (!it) { out.push(`H-D2 ${set}: ${id} is not an item`); continue; }
      /* A new character mints next to no gold: each kit piece sells for exactly 1 gp (Tyler 2026-12-20, "allow players to sell
         the practice items for 1 gp each"), never more. It is not bound (Tyler 2026-10-23: no gear binds), so a kit piece may
         move through Storage like any gear; the reopen Security review lists it. */
      if (Number(it.v) !== 1 || vendorPriceOf(items, id) !== 1) out.push(`H-D3 ${id} is worth ${it.v} and sells for ${vendorPriceOf(items, id)}, not 1 gp`);
    }
    const weapon = ids.map((id) => items[id]).find((it) => it && it.slot === 'weapon');
    /* the set's off-hand worn beside its weapon (Tyler 2026-10-23: the SHIELD makes the tank) */
    const off = ids.map((id) => items[id]).find((it) => it && it.slot === 'shield') || null;
    for (const id of ids) {
      const it = items[id];
      if (it && it.slot === 'weapon') {
        const role = roleForWeapon(roleKeyOf(it, off));
        if (role !== SET_ROLE[set]) out.push(`H-D4 ${set}: ${id} plays ${role}, not ${SET_ROLE[set]}`);
      }
    }
    if (!weapon) out.push(`H-D4 ${set}: no weapon`);
  }
  return out;
}

// ── H-C ─────────────────────────────────────────────────────────────────────
const TOKENS = {};
for (let i = 0; i < 16; i++) TOKENS['dye-' + i] = '#' + (i * 0x0f0f0f + 0x101010).toString(16).padStart(6, '0').slice(-6);
/* A server that still offers supplies (the pre-2026-11-02 shop section). */
const OLD_SHOP = { offers: [{ offer: 'supply.cooked_shrimp', item: 'cooked_shrimp', kind: 'food', price: 19 },
  { offer: 'supply.turnip_juice', item: 'turnip_juice', kind: 'drink', price: 8 }, { offer: 'supply.barbed_arrows', item: 'barbed_arrows', kind: 'ammo', price: 2 },
  { offer: 'supply.bronze_axe', item: 'bronze_axe', kind: 'tool', price: 120 }], bids: {}, refill: { lines: [], total: 0 } };
const WINDOWS = { shop: renderShop, summary: renderHuntSummary, prep: renderHuntPrep };
export function checkClient({ cells = previewDyes, text = refusalText, shop = shopOf, windows = WINDOWS, howHtml = howYouFightHtml, howValidate = validateHowToPlay,
  afterPick = lineAfterPick, start = startWords, region = regionWords, swatches = swatchesHtml, rove = roveStep, shown = regionShown, noColors = noColorsWords, howHtmlOf = (set) => colorsHtml(BASE_DEFAULT_COLORS, set) } = {}) {
  const out = [];
  const colorOf = (t) => TOKENS[t];
  const a = cells(BASE_DEFAULT_COLORS, colorOf);
  for (const g of BASE_REGIONS) {
    const next = Object.assign({}, BASE_DEFAULT_COLORS, { [g]: (BASE_DEFAULT_COLORS[g] + 7) % 16 });
    const b = cells(next, colorOf);
    const changed = a.filter((c, i) => b[i] !== c).length;
    if (changed !== 1 || b[BASE_REGIONS.indexOf(g)] !== TOKENS['dye-' + next[g]]) out.push(`H-C1 picking a new ${g} colour reads ${JSON.stringify(b)}`);
    const other = BASE_REGIONS.find((x) => x !== g);
    const sameOther = cells(Object.assign({}, BASE_DEFAULT_COLORS, { [other]: BASE_DEFAULT_COLORS[other] }), colorOf);
    if (JSON.stringify(sameOther) !== JSON.stringify(a)) out.push('H-C1 the preview is not a function of the picks');
  }
  if (!a.length) out.push('H-C1 the preview paints no cell');
  for (const r of ['name_taken', 'slot_not_owned', 'rate_limited', 'already_created']) {
    const s = text({ ok: false, reason: r });
    if (!s || /could not be made|did not go through/.test(s)) out.push(`H-C2 ${r} reads as the generic failure`);
  }
  if (!/3 to 20/.test(text({ ok: false, reason: 'bad_name', nameReason: 'short' }))) out.push('H-C2 a short name does not say why');
  /* H-C10 (live audit 2026-12-07): 'Pick how this hero fights first' stayed on screen after a pick */
  if (afterPick(text({ ok: false, reason: 'bad_set' })) !== '') out.push('H-C10 the pick-first line stays after a pick');
  if (afterPick('That name is taken') !== 'That name is taken') out.push('H-C10 a pick clears an unrelated refusal');
  /* blind newcomer audit v0.3.10: "Name taken" stayed under the name after it was edited; the pick-first line stands (CONTROL) */
  if (lineAfterName(text({ ok: false, reason: 'name_taken' })) !== '') out.push('H-C10 a name refusal stays after the name is edited');
  const pickFirst = text({ ok: false, reason: 'bad_set' });
  if (!pickFirst || lineAfterName(pickFirst) !== pickFirst) out.push('H-C10 editing the name clears the pick-first line');
  if (!playWaits(null, 'Nell') || !playWaits('club', ' N ') || playWaits('club', 'Nell')) out.push('H-C10 Play does not stand back until there is a name and a weapon');
  // H-C3 no supplies for sale anywhere, no refill, no Restock.
  const sh = shop({ read: (k) => (k === 'shop' ? OLD_SHOP : undefined) });
  if (!sh || sh.offers.map((o) => o.item).join() !== 'bronze_axe' || 'refill' in sh) out.push('H-C3 the session reads the shop as ' + JSON.stringify(sh));
  if (/data-tab="refill"|data-hs-act="refill"/.test(windows.shop())) out.push('H-C3 the Shop still has a Refill');
  if (/data-hs-act="refill"/.test(windows.prep())) out.push('H-C3 Hunt prep still offers a refill');
  if (/restock/i.test(windows.summary())) out.push('H-C3 the hunt summary still offers Restock');
  // H-C4 THE PICK (GR-24; designer D-1): the step says no class is locked and the weapon in hand sets how the hero fights, then one
  // card a starter set (STARTER_PICKS), none picked for the player, the Club marked "Recommended"; every role and starter weapon covered.
  // The rule is rows, never a paragraph (CLAUDE.md §11; iron play-test P1-4): Class None, Role Set by weapon, Weapon Change Any time in town.
  const how = howHtml();
  const ruleRows = [...((/<dl class="hero-how-lead[^"]*">(.*?)<\/dl>/.exec(how) || [])[1] || '').matchAll(/<dt>([^<]*)<\/dt><dd>([^<]*)<\/dd>/g)].map((m) => m[1] + '=' + m[2]).join('|');
  if (ruleRows !== 'Class=None|Role=Set by weapon|Weapon Change=Any time in town')
    out.push('H-C4 the creation step does not say, as rows, that the weapon, not a class, sets how the hero fights: ' + JSON.stringify(ruleRows));
  if (/nothing to pick/i.test(how)) out.push('H-C4 the creation step still says there is nothing to pick (M-02: the player picks a way to fight)');
  for (const r of STARTER_PICKS) if (!how.includes('data-hero-set="' + r.set + '"') || !how.includes(r.name)) out.push(`H-C4 the creation step leaves out ${r.name}`);
  /* QA pass 6: each way's button carries its own accessible name (its weapon) */
  for (const r of STARTER_PICKS) if (!new RegExp('data-hero-set="' + r.set + '"[^>]*aria-label="' + r.name + '[^"]*"').test(how)) out.push(`H-C4 the ${r.name} button has no accessible name`);
  /* 2026-12-22: three of seven new players pressed the class pictures, which stood apart from the cards and did nothing. Each picture is inside its way's button. */
  for (const r of STARTER_PICKS) if (!new RegExp('<button[^>]*data-hero-set="' + r.set + '"[^>]*>(?:(?!</button>).)*data-hero-outfit="' + outfitFor(r.set) + '"').test(how)) out.push(`H-C4 pressing the ${r.name} picture picks nothing: it is not in its card`);
  if (/data-hero-outfit/.test(how.replace(/<button[^>]*data-hero-set.*?<\/button>/g, ''))) out.push('H-C4 a class picture stands outside the cards, where a press does nothing');
  if (/aria-pressed="true"/.test(how)) out.push('H-C4 a way to fight is picked for the player before they pick');
  if (!/data-hero-set="club"[^>]*>.*?Recommended/.test(how)) out.push('H-C4 the Club does not carry the Recommended mark');
  /* QA pass 8: the Staff card said a bare "Uses runes" beside "Uses mana and drinks"; it names what the rune is for, like the wand's */
  const staff = STARTER_PICKS.find((r) => r.set === 'healer');
  if (!staff || /^Uses runes/.test(staff.cost || '') || !/^Heals use Water runes/.test(staff.cost || '')) out.push('H-C4 the Staff card cost reads ' + JSON.stringify(staff && staff.cost));
  /* H-C5 (QA audit 2026-11-18 N8): "Switch any time in town Hero slots: 1, buy 3 more, all 4 play at once" ran two lines together, and its numbers were
     typed in the copy. The lead ends its last sentence, and the step says nothing of slots: that is the Characters screen's line (art review 2026-11-21 #4). */
  if (/Hero slots|slot/i.test(how)) out.push('H-C5 the step types a hero-slot count of its own: ' + JSON.stringify(how.slice(0, 200)));
  for (const p of howValidate()) out.push('H-C4 ' + p);
  /* H-C6 (audit 2026-11-18 A14): what a way does and what it uses stand apart, each its own line (never a dot chain, iron play-test P1-4), then
     its mark and its honest tag; the cost line is the card's tooltip, never a paragraph in it */
  for (const r of STARTER_PICKS) {
    const row = (new RegExp('<button[^>]*data-hero-set="' + r.set + '"[^>]*>(.*?)</button>').exec(how) || [])[1] || '';
    const aloud = row.replace(/<[^>]+>/g, ' ').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
    const want = [r.name, r.mark, r.does, r.uses, r.tag].filter(Boolean).join(' ');
    if (aloud !== want) out.push('H-C6 the ' + r.name + ' card reads aloud as ' + JSON.stringify(aloud));
    const tip = (new RegExp('<button[^>]*data-hero-set="' + r.set + '"[^>]*?(?: title="([^"]*)")?>').exec(how) || [])[1] || null;
    if (tip !== (r.cost ? r.cost : null)) out.push('H-C6 the ' + r.name + ' card\'s tooltip reads ' + JSON.stringify(tip) + ', want its cost line');
  }
  /* every account hunts as a four (blind newcomer audit v0.3.10): no card frames its way as a lone hero's ("Best in a party. Slow alone.") */
  for (const r of STARTER_PICKS) if (/alone|solo/i.test([r.does, r.uses, r.tag, r.mark, r.cost].filter(Boolean).join(' '))) out.push('H-C6 the ' + r.name + ' card frames a lone hero: ' + JSON.stringify(r.tag));
  /* H-C8 (Tyler's playtest 2026-12-06): a line on most cards sets nothing apart ("Uses food" on every way); every hero eats food */
  const usesSaid = STARTER_PICKS.map((r) => r.uses).filter(Boolean);
  for (const u of new Set(usesSaid)) if (usesSaid.filter((v) => v === u).length > 2) out.push('H-C8 ' + JSON.stringify(u) + ' is on more than two cards');
  if (usesSaid.some((u) => /food/i.test(u))) out.push('H-C8 a card says it uses food, which every hero does: ' + JSON.stringify(usesSaid));
  /* H-C7 (audit 2026-11-29 R-20): before a pick no outfit is named (it read "Starting outfit: Plate Harness" over every weapon); a pick names
     its own; every color region's legend says what it dyes on the outfit shown. ONE RULE FOR EVERY PICKER (QA pass 16 A: "Legs: Pants (hidden)"
     offered a color the hero did not show): a region is offered only where the outfit shown dyes it, as on the Outfit tab, and every
     way to fight starts in an outfit that takes colors */
  /* H-C11 (designer re-read 2026-12-11): before a pick the preview is a blank figure with its weapon cut away, never the knight's sword and shield */
  const blank = previewLook(null), picked = previewLook('tank');
  if (!blank.blank || blank.sprite === OUTFITS[START_OUTFIT] || blank.sprite !== OUTFITS[BLANK_OUTFIT] || BLANK_CUT !== 'hunt-weapons')
    out.push('H-C11 before a pick the preview draws ' + JSON.stringify(blank) + ' (want the blank ' + OUTFITS[BLANK_OUTFIT] + ')');
  if (picked.blank || picked.sprite !== OUTFITS[outfitFor('tank')]) out.push('H-C11 a pick draws ' + JSON.stringify(picked) + ', want its own outfit');
  if (/Plate Harness|Starting outfit/.test(start(null))) out.push('H-C7 before a pick the step names an outfit: ' + start(null));
  if (!/Fur Wraps/.test(start('club')) || !/Grove Robe/.test(start('healer'))) out.push('H-C7 a pick names another outfit: ' + start('club') + ' / ' + start('healer'));
  for (const set of [null, 'tank', 'healer', 'club', 'ranger', 'mage', 'dual_axes']) {
    const row = set ? OUTFIT_ROWS[outfitFor(set)] : { regions: [] };   // H-C11: the blank figure before a pick dyes nothing, so offers nothing
    const offered = BASE_REGIONS.filter((g) => shown(g, set));
    if (set && !offered.length) out.push('H-C7 ' + set + ' offers no color at all');
    if (offered.join() !== BASE_REGIONS.filter((g) => row.regions.includes(g)).join()) out.push('H-C7 ' + (set || 'no pick') + ' offers colors for ' + offered.join(', ') + ', its outfit dyes ' + row.regions.join(', '));
    const html = howHtmlOf(set);
    for (const g of BASE_REGIONS) {
      const fs = (new RegExp('<fieldset class="hero-region"([^>]*)><legend><span[^>]*>[^<]*</span><span class="hero-region-says" data-hero-legend="' + g + '"').exec(html) || [])[1];
      if (fs === undefined || /hidden/.test(fs) === shown(g, set)) out.push('H-C7 the step draws the ' + g + ' picker ' + (fs && /hidden/.test(fs) ? 'hidden' : 'shown') + ' for ' + (set || 'no pick'));
    }
    if (/\(hidden\)/.test(html)) out.push('H-C7 a legend still says (hidden): ' + (set || 'no pick'));
  }
  if (noColors('healer') || noColors('tank') || !/weapon/i.test(noColors(null))) out.push('H-C7 the no-colors line reads ' + JSON.stringify([noColors('healer'), noColors('tank'), noColors(null)]));
  if (region('head', 'tank') !== 'Head: Plume' || region('body', 'tank') !== 'Body: Waist Cloth') out.push('H-C7 the plate legends read ' + region('head', 'tank') + ' / ' + region('body', 'tank'));
  /* H-C8 (playtest 2026-12-01): every legend names its piece, before a pick too (it read "Legs: other outfits") */
  for (const set of [null, 'tank', 'healer', 'club']) for (const g of BASE_REGIONS) {
    if (!/^\w+: [A-Z]/.test(region(g, set)) || /^\w+: other/.test(region(g, set))) out.push('H-C8 a legend names no piece: ' + region(g, set));
  }
  /* H-C9 (QA pass 14: name to Enter town was 72 Tabs, 64 of them colors, and the arrows did nothing): a region's colors are ONE Tab stop,
     the picked one, a radio group; the arrows move along it (a row of `cols` for Up and Down), Home and End to its ends, an edge stays */
  for (const g of BASE_REGIONS) {
    const html = swatches(g, 5), stops = html.match(/tabindex="0"/g) || [];
    if (stops.length !== 1 || !/data-hero-dye="5"[^>]*aria-checked="true"[^>]*tabindex="0"/.test(html) || (html.match(/role="radio"/g) || []).length !== 16) out.push('H-C9 the ' + g + ' colors are ' + stops.length + ' Tab stop(s): ' + html.slice(0, 160));
  }
  const moves = [['ArrowRight', 5, 6], ['ArrowLeft', 5, 4], ['ArrowDown', 5, 13], ['ArrowUp', 13, 5], ['Home', 9, 0], ['End', 2, 15], ['ArrowLeft', 0, 0], ['ArrowUp', 3, 3], ['ArrowDown', 12, 12], ['Tab', 5, -1], ['a', 5, -1]];
  for (const [key, from, want] of moves) if (rove(key, from, 16, 8) !== want) out.push('H-C9 ' + key + ' from color ' + from + ' goes to ' + rove(key, from, 16, 8) + ', want ' + want);
  return out;
}

// ── H-C12 A MAN OR A WOMAN (owner 2026-12-30) ────────────────────────────────
/* Every look a new hero may pick is one hr_outfit_set gives anyone, worn with any weapon; the weapon's own comes first, so no pick changes nothing; the
   place picked holds over a change of weapon; and the pick reaches the server once, under one key even when the first answer is lost. */
export async function checkLooks({ looks = STARTER_LOOKS, at = starterLook, html = looksHtml, wear = wearLook } = {}) {
  const out = [];
  for (const [own, list] of Object.entries(looks)) {
    if (list[0] !== own || list.length < 2 || new Set(list).size !== list.length) out.push('H-C12 ' + own + '\'s looks are ' + list.join(', ') + ', want its own first and another');
    for (const id of list) { const r = OUTFIT_ROWS[id]; if (!r || r.premium || r.bundle || r.pieces || r.shop || OUTFIT_VERSIONS[id]) out.push('H-C12 ' + id + ' is offered to a new hero and is not free with every weapon'); }
  }
  for (const [set, want] of [['tank', 'shieldmaiden'], ['club', 'wolfmane'], ['dual_axes', 'wolfmane'], ['ranger', 'wayfarer'], ['mage', 'stargazer'], ['healer', 'wildwood'], ['scythe', 'reaper']]) {
    if (at(outfitFor(set), 1) !== want || at(outfitFor(set), 0) !== outfitFor(set)) out.push('H-C12 ' + set + ' wears ' + at(outfitFor(set), 0) + ' unpicked and ' + at(outfitFor(set), 1) + ' once the woman is picked, want ' + outfitFor(set) + ' and ' + want);
    const n = (html(set, 1).match(/role="radio"/g) || []).length, on = html(set, 1).match(/data-hero-lookpick="(\d)"[^>]*aria-checked="true"/);
    if (n !== (set === 'scythe' ? 0 : set === 'tank' ? 3 : 2) || (n && (!on || on[1] !== '1'))) out.push('H-C12 ' + set + ' offers ' + n + ' looks, the picked one ' + (on && on[1]));
  }
  if (html(null, 0)) out.push('H-C12 a look is offered before a way to fight is picked');
  const sent = [], server = { rpc: async (name, body) => { sent.push([name, body]); return sent.length === 1 ? { ok: false, error: 'network' } : { ok: true, body: { ok: true } }; } };
  const wore = await wear(server, 2, 'wildwood'), [a, b] = sent;
  if (!wore || sent.length !== 2 || a[0] !== 'hr_outfit_set' || a[1].p_slot !== 2 || a[1].p_outfit !== 'wildwood' || a[1].p_idem !== b[1].p_idem) out.push('H-C12 a look whose answer was lost: worn ' + wore + ', asked ' + JSON.stringify(sent));
  sent.length = 1;
  if (!(await wear(server, 0, 'wayfarer')) || sent.length !== 2) out.push('H-C12 an answered look was asked for ' + (sent.length - 1) + ' times');
  return out;
}

// ── H-S ─────────────────────────────────────────────────────────────────────
/* A mutant also trips the file's own §6; it is skipped so THIS guard is what must see the defect. */
const SILENCE_SELF_CHECK = ["begin\n  -- The probe names are drawn until hr_create_hero would ACCEPT them",
  "begin\n  return;\n  -- The probe names are drawn until hr_create_hero would ACCEPT them"];
const SQL_MUTANTS = {
  no_name_gate: { why: 'hr_load lets an unnamed character into the world', pairs: [
    ["  if exists (select 1 from public.player_state where user_id = v_uid and slot = coalesce(p_slot, 0))\n     and not exists", "  if false and not exists"]] },
  dyes_unchecked: { why: 'any number is accepted as a dye', pairs: [
    ["       or not exists (select 1 from public.hr_outfit_dyes d where d.idx = (v_v #>> '{}')::int) then", '       or false then']] },
  name_not_claimed: { why: 'the hero is created but its name is never claimed', pairs: [
    ['    insert into public.character_names (user_id, slot, name, canonical, updated_at)\n      values (v_uid, p_slot, v_name, v_canon, now());', '    null;']] },
  colours_not_stored: { why: 'the colours are checked and dropped', pairs: [
    ["      values (v_uid, p_slot, null, '{}'::jsonb, p_colors, now())", "      values (v_uid, p_slot, null, '{}'::jsonb, '{}'::jsonb, now())"],
    ['on conflict (user_id, slot) do update set base_colors = excluded.base_colors, updated_at = now();', 'on conflict (user_id, slot) do nothing;']] },
};

export async function checkServer(mutant) {
  const out = [];
  const pairs = mutant ? [SILENCE_SELF_CHECK, ...SQL_MUTANTS[mutant].pairs] : null;
  let boot;
  try { boot = await bootReplay(pairs ? { patches: new Map([[MIG, pairs]]), upTo: MIG } : { upTo: SHOP_MIG }); }
  catch (e) {
    if (e && e.replay && mutant) return [`REPLAY: ${String(e.failures?.at(-1)?.error || e.message).slice(0, 200)}`];
    throw e;
  }
  const { db } = boot;
  const q = async (sql, p) => (await db.query(sql, p)).rows;
  const as = async (uid, sql, p) => {
    await q("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
    await q('set role authenticated');
    try { return (await db.query(sql, p)).rows[0]?.r; }
    catch (e) { return { thrown: String(e.message).split('\n')[0] }; }
    finally { await db.query('reset role').catch(() => {}); }
  };
  const mk = async (tag) => {
    const uid = (await q('select gen_random_uuid() as i'))[0].i;
    await q("insert into auth.users (id, instance_id, aud, role, email) values ($1,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',$2)", [uid, `${tag}@probe.invalid`]);
    await q('insert into public.profiles (id) values ($1) on conflict do nothing', [uid]);
    await q("insert into public.hr_access_allowlist (user_id, note) values ($1, 'hero-creation probe') on conflict do nothing", [uid]);
    return uid;
  };
  const idem = async () => (await q('select gen_random_uuid() as i'))[0].i;
  const colors = { head: 13, body: 5, legs: 3, feet: 0 };
  const create = async (uid, name, c = colors) => as(uid, 'select public.hr_create_hero(0, $1, $2::jsonb, $3::uuid) as r', [name, JSON.stringify(c), await idem()]);
  try {
    // B1: a second apply changes nothing.
    if (!mutant) {
      const bodies = async () => JSON.stringify((await db.query(`select p.oid::regprocedure::text as f, md5(p.prosrc) as h, coalesce(p.proacl::text, '') as acl
        from pg_proc p where p.pronamespace = 'public'::regnamespace order by 1`)).rows);
      for (const file of [MIG, SHOP_MIG]) {
        const sqlText = (await readFile(join(ROOT, 'supabase', 'migrations', file), 'utf8')).replace(/\r\n/g, '\n');
        const before = JSON.stringify([await inventory(db), await bodies()]);
        let err = null;
        try { await db.exec(`begin;\n${sqlText}\ncommit;`); } catch (e) { err = String(e.message).split('\n')[0]; await db.exec('rollback').catch(() => {}); }
        if (err) out.push(`H-S0 a second apply of ${file} raised: ${err}`);
        if (before !== JSON.stringify([await inventory(db), await bodies()])) out.push(`H-S0 a second apply of ${file} changed the schema or a body`);
      }
    }
    // H-S1 the happy path.
    const A = await mk('hc-a');
    const r = await create(A, 'Marrowind');
    if (!r || r.ok !== true || r.name !== 'Marrowind') out.push(`H-S1 hr_create_hero answered ${JSON.stringify(r)}`);
    const load = await as(A, 'select public.hr_load(0) as r');
    if (!load || load.ok !== true || load.name !== 'Marrowind') out.push(`H-S1 the hero does not load by its name: ${JSON.stringify(load && (load.error || load.name))}`);
    const base = (load && load.outfit && load.outfit.base) || {};
    if (BASE_REGIONS.some((g) => base[g] !== colors[g]) || Object.keys(base).length !== BASE_REGIONS.length) out.push(`H-S1 the colours read back ${JSON.stringify(load && load.outfit)}`);
    const held = new Set((await q(`select item_id from public.player_inventory where user_id = $1 and slot = 0 and qty > 0
      union select item_id from public.player_equipment where user_id = $1 and slot = 0`, [A])).map((x) => x.item_id));
    /* this replay stops at the shop file: the three weapons that came later (2627) are held on the whole chain by start-kits K-PICK, which walks every set */
    const LATER = new Set(['javelin', 'scythe', 'grimoire', 'spirit_blades']);
    for (const [set, ids] of Object.entries(STARTER_SETS)) for (const id of ids) if (!LATER.has(set) && !held.has(id)) out.push(`H-S2 the new hero lacks ${set}: ${id}`);
    // H-S3 no name, no world: an unnamed character (the old door) answers needs_name with the owned slots.
    const B = await mk('hc-b');
    await as(B, 'select public.hr_create_character(0) as r');
    const nb = await as(B, 'select public.hr_load(0) as r');
    if (!nb || nb.error !== 'needs_name' || !Array.isArray(nb.hero_slots)) out.push(`H-S3 an unnamed hero loads: ${JSON.stringify(nb && (nb.error || nb.ok))}`);
    const named = await create(B, 'Thistlewade');
    const nb2 = await as(B, 'select public.hr_load(0) as r');
    if (!named || named.ok !== true || !nb2 || nb2.ok !== true) out.push(`H-S3 naming the unnamed hero did not let it in: ${JSON.stringify(named)}`);
    // H-S4 refusals create nothing.
    const C = await mk('hc-c');
    const taken = await create(C, 'marrowind');
    if (!taken || taken.error !== 'name_taken') out.push(`H-S4 a taken name answered ${JSON.stringify(taken)}`);
    const dye = await create(C, 'Fenwhistle', { head: 13, body: 5, legs: 3, feet: 99 });
    if (!dye || dye.error !== 'bad_dye') out.push(`H-S4 an unknown dye answered ${JSON.stringify(dye)}`);
    const few = await create(C, 'Fenwhistle', { head: 13, body: 5, legs: 3 });
    if (!few || few.error !== 'bad_colors') out.push(`H-S4 three colours answered ${JSON.stringify(few)}`);
    const n = (await q('select count(*)::int n from public.player_state where user_id = $1', [C]))[0].n;
    if (n !== 0) out.push('H-S4 a refused creation left a character');
    const anon = await (async () => { await q('set role anon'); try { await db.query("select public.hr_create_hero(0, 'X', '{}'::jsonb, gen_random_uuid())"); return 'ran'; } catch (e) { return 'refused'; } finally { await db.query('reset role').catch(() => {}); } })();
    if (anon !== 'refused') out.push('H-S4 anon reaches hr_create_hero');
  } finally {
    await db.close?.().catch?.(() => {});
  }
  return out;
}

// ── data / client mutants (in memory) ──────────────────────────────────────
const DATA_MUTANTS = {
  kit_missing_crossbow: { why: 'the crossbow leaves the kit', run: (sql) => checkData({ sql, inv: Object.fromEntries(Object.entries(START_INVENTORY).filter(([k]) => k !== 'practice_crossbow')) }) },
  kit_sells: { why: 'a practice item sells for more than 1 gp', run: (sql) => checkData({ sql, items: Object.assign({}, ITEMS, { practice_staff: Object.assign({}, ITEMS.practice_staff, { v: 80 }) }) }) },
  hatchets_tank: { why: 'the hatchets play the tank', run: (sql) => checkData({ sql, items: Object.assign({}, ITEMS, { practice_hatchets: Object.assign({}, ITEMS.practice_hatchets, { weaponType: 'shield' }) }) }) },
  /* Tyler 2026-10-23: the SHIELD makes the tank; a kit sword read without its shield plays Melee damage */
  sword_set_no_shield: { why: 'the sword set is read without its shield', run: (sql) => checkData({ sql, items: Object.assign({}, ITEMS, { practice_shield: Object.assign({}, ITEMS.practice_shield, { offhand: 'buckler' }) }) }) },
  regions_drift: { why: 'the server names a fifth region', run: (sql) => checkData({ sql: sql.replace("array['head', 'body', 'legs', 'feet']::text[]", "array['head', 'body', 'legs', 'feet', 'cape']::text[]") }) },
  preview_ignores_pick: { why: 'the preview paints the default colours whatever is picked', run: () => checkClient({ cells: (c, f) => previewDyes(BASE_DEFAULT_COLORS, f) }) },
  shop_sells_food: { why: 'the session keeps a food offer a server still sends', run: () => checkClient({ shop: (cs) => ({ offers: cs.read('shop').offers, bids: new Map() }) }) },
  summary_restock: { why: 'the hunt summary offers Restock again', run: () => checkClient({ windows: { ...WINDOWS, summary: () => renderHuntSummary() + '<button data-hs-act="restock">Restock</button>' } }) },
  creation_silent_on_styles: { why: 'the creation step says nothing about how you fight', run: () => checkClient({ howHtml: () => '' }) },
  styles_read_as_a_menu: { why: 'the rule rows say there is nothing to pick again (M-02)', run: () => checkClient({ howHtml: () => howYouFightHtml().replace('<dd>None</dd>', '<dd>None, nothing to pick</dd>') }) },
  pick_line_kept: { why: 'a pick leaves the pick-first line up', run: () => checkClient({ afterPick: (l) => l }) },
  style_row_dropped: { why: 'the Staff (Healer) card leaves the pick', run: () => checkClient({ howHtml: () => howYouFightHtml().replace(/<button[^>]*data-hero-set="healer"[^>]*>.*?<\/button>/, '') }) },
  picture_out_of_its_card: { why: 'the class pictures stand apart from the cards again (three of seven new players pressed them)', run: () => checkClient({ howHtml: () => howYouFightHtml().replace(/(<button[^>]*data-hero-set="ranger"[^>]*>)(<span class="hero-way-look".*?<\/canvas><\/span>)/, '$2$1') }) },
  way_picked_for_the_player: { why: 'a way is picked before the player picks (GR-24)', run: () => checkClient({ howHtml: () => howYouFightHtml('club') }) },
  /* N8 (QA audit 2026-11-18) */
  slots_run_on: { why: 'the step types a slot count of its own at the end of the lead', run: () => checkClient({ howHtml: () => howYouFightHtml().replace('in town</dd>', 'in town. Hero slots: 4, all 4 play at once</dd>') }) },
  /* A14 (audit 2026-11-18) */
  outfit_named_before_pick: { why: 'the step names the Plate Harness before any weapon is picked (R-20)', run: () => checkClient({ start: (set) => 'Starting outfit: ' + (set ? 'Fur Wraps' : 'Plate Harness') }) },
  hidden_part_offered: { why: 'the step offers a color for a part the outfit shown leaves as drawn (QA pass 16 A)', run: () => checkClient({ shown: () => true,
    howHtmlOf: (set) => colorsHtml(BASE_DEFAULT_COLORS, set).replace(/<fieldset class="hero-region" hidden>/g, '<fieldset class="hero-region">') }) },
  dead_pickers: { why: 'a region legend says only its name on an outfit it does not dye (R-20)', run: () => checkClient({ region: (g) => g[0].toUpperCase() + g.slice(1) }) },
  style_uses_run_on: { why: 'a style\'s use runs on after what it does, a dot chain again', run: () => checkClient({ howHtml: () => howYouFightHtml().replace(/<\/span><span class="hero-way-uses">/g, ' · ') }) },
  /* iron play-test P1-4: the rune paragraph back inside the card */
  cost_in_the_card: { why: 'the rune line is a paragraph in the card again', run: () => checkClient({ howHtml: () => howYouFightHtml().replace(/ title="([^"]*)">(.*?)<\/button>/g, '>$2<span class="hero-way-cost">$1</span></button>') }) },
  /* QA pass 14 */
  every_color_a_stop: { why: 'every color is a Tab stop again (72 Tabs to Enter town)', run: () => checkClient({ swatches: (g, at) => swatchesHtml(g, at).replace(/tabindex="-1"/g, 'tabindex="0"') }) },
  arrows_do_nothing: { why: 'the arrows move nothing in a color group', run: () => checkClient({ rove: () => -1 }) },
  up_down_by_one: { why: 'Up and Down move one color, not a row', run: () => checkClient({ rove: (k, at, n) => roveStep(k, at, n, 1) }) },
  look_not_free: { why: 'a shop look is offered to a new hero', run: () => checkLooks({ looks: { ...STARTER_LOOKS, knight: ['knight', 'hold_captain'] } }) },
  woman_first: { why: 'a hero with no pick starts as another look than its weapon\'s own', run: () => checkLooks({ looks: { ...STARTER_LOOKS, ranger: ['wayfarer', 'ranger'] } }) },
  look_not_kept: { why: 'a change of weapon forgets the woman picked', run: () => checkLooks({ at: (id) => id }) },
  look_lost: { why: 'a lost answer leaves the hero in the other look', run: () => checkLooks({ wear: async (s, slot, id) => { const r = await s.rpc('hr_outfit_set', { p_slot: slot, p_outfit: id, p_idem: 'k' }); return r.ok; } }) },
  edge_wraps_off: { why: 'an arrow off the edge leaves the group', run: () => checkClient({ rove: (k, at, n, c) => { const s = roveStep(k, at, n, c); return s === at && /^Arrow/.test(k) ? -1 : s; } }) },};

if (isMain(import.meta.url)) {
  const sql = (await readFile(join(ROOT, 'supabase', 'migrations', MIG), 'utf8')).replace(/\r\n/g, '\n');
  if (process.argv.includes('--mutate')) {
    let missed = 0;
    for (const [k, m] of Object.entries(DATA_MUTANTS)) {
      const p = await m.run(sql);
      console.log(`${p.length ? 'CAUGHT' : 'MISSED'} ${k}: ${m.why}${p.length ? ' -> ' + p[0] : ''}`);
      if (!p.length) missed++;
    }
    for (const [k, m] of Object.entries(SQL_MUTANTS)) {
      const p = await checkServer(k);
      console.log(`${p.length ? 'CAUGHT' : 'MISSED'} ${k}: ${m.why}${p.length ? ' -> ' + p[0] : ''}`);
      if (!p.length) missed++;
    }
    if (missed) { console.error(`hero-creation --mutate: ${missed} mutant(s) MISSED`); process.exit(1); }
    console.log('hero-creation --mutate: every planted defect is caught');
  } else {
    const problems = [...checkData({ sql }), ...checkClient(), ...await checkLooks(), ...await checkServer(null)];
    if (problems.length) { console.error('hero-creation: RED\n  ' + problems.join('\n  ')); process.exit(1); }
    console.log('hero-creation: a hero is named, coloured and given all six starter sets in one intent; no name, no world; the Shop sells no supplies and nothing refills; green');
  }
}
