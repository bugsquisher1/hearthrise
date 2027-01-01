#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/character-iron.mjs — THE CHARACTER WINDOW UNDER THE NEW INTERFACE (?ui=iron; the owner-approved Character prototype, 2026-12-22):
// src/shell/windows/character/iron*.js, its sheet src/styles/iron-character.css, the shared acts in character/*.js.
//
//   node tests/character-iron.mjs              every rule, in the real page on a stub server
//   node tests/character-iron.mjs --mutate     every planted defect must turn its rule RED
//   ... --shots DIR                            every tab at each size, in the game's own faces, for the visual gate
//   CI_ONE=1366-hunt ...                       one of the four screens alone (1366-town, 1366-hunt, 1920-town, 1920-hunt)
//   CI_RULES=CI-2,CI-4 ...                    those rules alone
//
//   CI-1  at 1366×768 and 1920×1080, in town and in a hunt, each tab shows its own content; the tabs and the foot stand whole in the window,
//         (the game's own faces) in a hunt the window clears the action bar, nothing runs off sideways, at 1920 no tab scrolls, and
//         every tab leaves the window the same height
//   CI-2  every number is the server's: each fact row reads the envelope's figure, Level XP and Skill XP bonuses are never added together,
//         and a figure the server did not send has no row
//   CI-3  a pointer on a socket, a Trait and a fact opens that thing's card, and so does the keyboard; a face shows that hero on the same tab
//   CI-4  the presses ask once, for this hero, at the server's price: a title, a look, a dye; a faction change asks before it sends
//   CI-5  the switch off: today's window, with neither the new stylesheet nor the new code asked for
//   CI-6  a new hero alone: no faces, no Faction tab, no invented row
//   CI-7  the town's mounts: nothing of them while the server sends no section or the account owns none; else each owned one is drawn, a press
//         sends ONE hr_mount_pick for this hero, Unequip sends one of none, and the row changes only from the answer; at 1920 the tab still fits
//   CI-8  Rename Hero: the quill opens the panel with the server's price (the first is Free, with what the next costs) and nothing is sent by
//         opening it; a bad or unchanged name sends nothing; one press sends ONE hr_hero_rename at the price shown; the new name is the
//         envelope's; in a hunt the panel says when and has no field; the panel stands whole in the window at every size
//   CI-9  WHERE A NUMBER COMES FROM (a player, 2026-12-24: "base + items"): on the engine's own sheet (hr-accrue characterSheetOf) the parts add up to
//         the server's total for every way to fight; the rows and cards name them and the next unlock, read off the skill's own level; a total the
//         parts do not add up to stands alone
//   CI-11 the pointer on a weapon glow's line draws that glow on the hero in the niche, bought or not; leaving takes it off; nothing is sent
//   CI-12 WHICH SIGNATURE WORKS (a player with five on, 2026-12-29: three read as active, and the one that worked was cut off the list): every Trait and
//         Signature worn is listed; the ones the server says do not work stand last, named and Inactive, with no effect as if it worked
//   CI-10 THE DAMAGE TAB (owner 2026-12-25: "min/max hits", and "these %'s should add up": every source's row multiplies to the total): the basic attack reads the server's Damage at Balanced and 10% more, with its row, on
//         Offensive; every line is least to most; more of the skill never hits for less; the bar's ability cards name health in town too
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-72 | Character under the new interface - every tab fits, the server's numbers, one ask a press
// ci-run: node tests/character-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/character-iron.mjs --mutate
// mutant-anchors: src/shell/windows/character/iron.js src/shell/windows/character/iron-hits.js src/shell/hit-numbers.js src/shell/windows/character/iron-rename.js src/shell/windows/character/iron-overview.js src/shell/windows/character/iron-facts.js src/shell/windows/character/iron-faction.js src/shell/windows/character/iron-outfit.js src/shell/windows/character/iron-titles.js src/shell/windows/character/titles.js src/shell/windows/character/index.js src/shell/skill-worth.js src/shell/stat-parts.js src/styles/iron-character.css
// ════════════════════════════════════════════════════════════════════════
import { charXpForLevel, skillXpForLevel } from '../src/core/xp.js';
import { MONSTERS } from '../src/data/monsters.js';
import { ITEMS } from '../src/data/items.js';
import { vitalsOf } from '../src/core/vitals.js';
import { nextSkillUnlock, skillParts, statParts } from '../src/shell/stat-parts.js';
import { characterSheetOf } from '../supabase/functions/hr-accrue/character-sheet.js';
import { PALETTE_RGB } from '../src/data/world/palette.js';
import { isMet } from '../src/shell/monster-facts.js';
import { wait, openWin, sent, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { autoBuild, talentsAt } from './_talents.mjs';

const W = '[data-hs-win="character"] ';
const HOUR = 3600000, DAY = 24 * HOUR;
const PRICE = 1200;
const iso = (ms) => new Date(ms).toISOString();
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const COACH = { coach: { read: ['talent_point'], taught: [] } };
/* the envelope's own clock: what is left of a wait is read against it */
const NOW = () => Date.now();
const FACTIONS = (readyIn) => ({ faction: 'first_flame', can_join: false, joined_at: iso(Date.now() - 23 * DAY), swap: null, swap_ready_at: iso(NOW() + readyIn), standing: { last_ember: 0, first_flame: 128 * HOUR }, today_ms: 0, day_cap_ms: DAY,
    pieces: [['flamebearer', 'first_flame', 25], ['flamebearer_shield', 'first_flame', 100], ['flamebearer_light', 'first_flame', 300], ['emberkeeper', 'last_ember', 25], ['emberkeeper_lantern', 'last_ember', 100], ['emberkeeper_coal', 'last_ember', 300]]
      .map(([id, side, h]) => ({ id, faction: side, need_ms: h * HOUR, held: id === 'flamebearer' })), swap_need_ms: 40 * HOUR, cooldown_ms: 7 * DAY });
/** The advanced hero: four heroes, every section the screen reads. */
const hero = (town, o = {}) => (e) => {
  if (town) { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, max_hp: 4310 }); }
  e.now = iso(NOW());   // the server's clock is today's: what is left of a wait reads true
  e.name = 'Maela';
  e.gold = 48210;
  e.state.gold = 48210;
  e.hero_slots = [0, 1, 2, 3];
  e.account = Object.assign({}, e.account, { max_concurrent: 4 });
  const lo = charXpForLevel(64);
  e.state.level_xp = lo + Math.floor((charXpForLevel(65) - lo) * 0.71);
  e.state.deaths_lifetime = 9;   // two of them the Burning Tower's knock-outs, below
  e.progress = [['hunts', 412], ['hunt_ms', 1284 * HOUR], ['rares', 9]].map(([k, value]) => ({ kind: 'stat', key: 'life:' + k, value, period: '', state: 'active' }));
  e.vitals = { max_hp: 4310, max_mana: 1240 };
  for (const [k, l] of [['melee', 66], ['defense', 61], ['magic', 12], ['ranged', 9]]) e.skills[k] = { xp: Math.floor(skillXpForLevel(k, l) + (skillXpForLevel(k, l + 1) - skillXpForLevel(k, l)) * 0.4), level: l };
  e.equipment = { weapon: 'mithril_sword', shield: 'mithril_faced_shield', body: 'mithril_platebody', helmet: 'mithril_helm', boots: 'mithril_boots', gloves: 'mithril_gauntlets', pants: 'mithril_platelegs', ring1: 'copper_ring' };
  const piece = (n, base, slot, rarity, traits) => ({ id: '00000000-0000-4000-8000-00000000000' + n, base, slot, rarity, traits, il: 60, worn: { slot: 0, equip_slot: slot }, sell: 100 });
  e.pieces = { pieces: [piece(1, 'mithril_sword', 'weapon', 'very_rare', [{ id: 'worrier', rank: 2 }]), piece(2, 'mithril_platebody', 'body', 'rare', [{ id: 'slack_water', rank: 1 }]),
    piece(3, 'copper_ring', 'ring1', 'rare', [{ id: 'keepers_carry', rank: 3 }])], sell_left: 10 };
  e.character_sheet = { level: 64, max_hp: 4310, bestiary: { slain: 41, total: 107 }, fresh: true, combat: { role: 'melee_dps', weapon_type: 'sword', move_speed: 3200, damage: { min: 18, max: 28 }, damage_halls: { min: 1, max: 214 }, accuracy_pct: 86.4,
    crit_pct: 7.5, defence: 402, regen_pct: 100, dodge_pct: 12, absorb_pct: 31, ward: 9, steady_pct: 4, physical_pct: 7.1, elemental_pct: 4.4, xp: { perks: 0.06, buffs: 0.05, combat: 0.1 } } };
  e.buffs = [{ type: 'all_xp', magnitude: 5, remaining_ms: 42 * 60000 }];
  e.live_events = [{ id: 'hearthrise', type: 'xp_bonus', dial: 'xpPm', pm: 1250, scope: ['world'], starts: '2020-01-01T00:00:00Z', ends: iso(Date.now() + 38 * HOUR), live: true, sized: 'fire', lit: true }];
  e.hunt_bests = { min_ms: 600000, grounds: { pyre_field: { solo: null, party: { xp_h: 184200, balance_h: 21400 } }, muster_barrows: { solo: { xp_h: 90100, balance_h: 9100 }, party: { xp_h: 151800, balance_h: 24900 } } } };
  e.outfit = { worn: 'knight', base: { head: 3, body: 6, legs: 13, feet: 0 }, owned: ['knight', 'berserker', 'ranger', 'sorcerer', 'druid'] };
  e.weapon_glow = { owned: [], shown: null, count: 2, level: 64, available: true, why: null, next: { tier: 'ember', hours_pm: 20000, price: 262780 } };
  e.titles = { worn: 'ratcatcher', rows: [['ratcatcher', 'the Ratcatcher', 0, 2500, 2500, true], ['wolfer', 'the Wolfslayer', 3000, 5000, 5000], ['gamekeeper', 'the Warden', 10000, 2500, 912], ['potbreaker', 'the Potbreaker', 40000, 10000, 7312],
    ['slayer_gray_wolf', 'the Gray Wolf Slayer', 0, 10000, 10000, true]]
    .map(([id, words, price, kills, have, held]) => ({ id, words, price, kills, have, held: !!held, worn: id === 'ratcatcher' })) };
  e.talents = talentsAt(64, 'sword', [autoBuild('sword', 61)]);
  e.factions = FACTIONS(50 * DAY);
  e.death_log = [{ id: 901, at: iso(Date.now() - 5 * HOUR), hunt: 'mill_cellar', monster: 'rat_king', xp: 91400, xp_lost: { level: 90000, melee: 900, defense: 500 }, saved: { level: 90000 }, blessings: 1, level_from: 64, level_to: 63 },
    { id: 900, at: iso(Date.now() - 3 * DAY), hunt: 'pyre_field', monster: 'wolf', xp: 40, xp_lost: { level: 40 } },
    ...[899, 898].map((id) => ({ id, at: iso(Date.now() - 4 * DAY), hunt: 'the_burning_tower', monster: 'wolf', xp: 0 }))];
  e.stamina = { ms: 9 * HOUR, at: iso(Date.now()), max_ms: 12 * HOUR, hunting: false };
  Object.assign(e, o);
};
/* the player's own set of 2026-12-29: five Signatures, the boots' put on first, and three Rares with four Traits */
const FIVE = (e) => {
  hero(true)(e);
  const on = [['weapon', 'mithril_sword', 'barrow_knights_blade'], ['shield', 'coppercap_shield', 'bannermans_pavise'], ['boots', 'steel_boots', 'slake_waders'], ['gloves', 'mithril_gauntlets', 'pikemans_gauntlets'], ['ring2', 'seam_jasper_band', 'drowned_signet']];
  const rares = [['necklace', 'warlords_torc', 'rare', [['ash_collar', 2], ['captains_due', 1]]], ['belt', 'steel_belt', 'very_rare', [['numbed', 1], ['splitting_wedge', 2]]], ['cape', 'warband_bulwark', 'rare', [['captains_due', 1]]]];
  const row = (n, slot, base, rarity, more, worn) => ({ id: '00000000-0000-4000-8000-0000000000' + (10 + n), base, slot, rarity, traits: [], il: 60, sell: 100, ...more, worn: { slot: 0, equip_slot: slot, ...worn } });
  for (const [slot, base] of [...on, ...rares]) e.equipment[slot] = base;
  delete e.equipment.ring1;
  e.pieces = { sell_left: 10, pieces: on.map(([slot, base, signature], i) => row(i, slot, base, 'signature', { signature }, { active: slot === 'boots' }))
    .concat(rares.map(([slot, base, rarity, tr], i) => row(i + 5, slot, base, rarity, { traits: tr.map(([id, rank]) => ({ id, rank })) }))) };
};
/** A new hero alone, before the first Trait, title or faction. */
const young = (e) => {
  hero(true)(e);
  for (const k of ['progress', 'pieces', 'factions', 'hunt_bests', 'buffs', 'live_events', 'death_log']) delete e[k];
  e.state.level_xp = 60;
  for (const k of ['melee', 'defense', 'magic', 'ranged']) e.skills[k] = { xp: 0, level: 1 };
  e.equipment = { weapon: 'bronze_sword' };
  e.titles = { worn: null, rows: [] };
  e.outfit = Object.assign({}, e.outfit, { worn: null });
  e.talents = talentsAt(1, 'sword');
};
/* a whole set of one armor, then the ways to fight, each at Level 51 */
const suit = (p) => Object.fromEntries(Object.entries(ITEMS).filter(([k, i]) => i.type === 'armor' && k.startsWith(p) && ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt'].includes(i.slot)).map(([k, i]) => [i.slot, k]));
const TANK = { weapon: 'tollkeepers_sword', shield: 'mithril_faced_shield', cape: 'mossback_cloak_defense_2', ...suit('mithril_') };
const FIGHTERS = { tank: [TANK, { melee: 40, defense: 50 }], bow: [{ weapon: 'ferrymans_bow', ammo: 'steel_arrows', ...suit('boarhide_') }, { ranged: 44, defense: 20 }],
  javelin: [{ weapon: 'fordmark_javelin', shield: 'mithril_faced_shield' }, { ranged: 31 }], mage: [{ weapon: 'old_ash_rake', ammo: 'scored_fire_rune' }, { magic: 38 }], bare: [{}, {}] };
/** An envelope whose numbers are the engine's own for what the hero wears. */
const priced = (equipment, levels) => (e) => {
  hero(true)(e);
  e.state.level_xp = charXpForLevel(51);
  for (const k of ['melee', 'ranged', 'magic', 'defense']) e.skills[k] = { xp: skillXpForLevel(k, levels[k] || 1), level: levels[k] || 1 };
  Object.assign(e, { equipment, buffs: [], pieces: { pieces: [], sell_left: 10 } });
  const v = vitalsOf({ levelXp: e.state.level_xp, equipment, items: ITEMS });
  e.vitals = { max_hp: v.maxHp, max_mana: v.maxMana };
  e.state.max_hp = v.maxHp;
  e.character_sheet = { level: 51, max_hp: v.maxHp, fresh: true, combat: characterSheetOf(e, null, Date.now()) };
};
const MOUNT_ROWS = [['bellstone_ram', 4000], ['mosslight_elk', 6000], ['hold_charger', 8000], ['war_bull', 10000]].map(([mount, price]) => ({ mount, price }));
const mounted = (owned, riding) => ({ mounts: { owned, riding, mounts: MOUNT_ROWS } });
/* the Mount section as a player sees it, and whether each picture has any px; null while it is not there */
const STALLS = (w) => {
  const box = document.querySelector(w + '.ic-mounts');
  if (!box || !box.getClientRects().length) return null;
  return { says: box.innerText.replace(/\s+/g, ' ').trim(), on: [...box.querySelectorAll('.ic-stall.is-sel')].map((b) => b.dataset.mount).join(),
    cards: [...box.querySelectorAll('.ic-stall')].map((b) => { const c = b.querySelector('canvas'); return b.dataset.mount + (c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v) ? '' : ' blank'); }).join() };
};
const TABS = { sheet: /Combat Skills/i, hits: /Fighting Style|Critical Damage/i, outfit: /Dyes/i, titles: /Wolfslayer/i, faction: /Last Ember/i, deaths: /Rat King/i };
const LONG_TITLE = 'the Resurrection Woman Slayer';   // the longest there is (src/data/slayer-titles.js)
const SCREENS = [['1366-town', 1366, 768, true], ['1366-hunt', 1366, 768, false], ['1920-town', 1920, 1080, true], ['1920-hunt', 1920, 1080, false]].filter(([n]) => !process.env.CI_ONE || n === process.env.CI_ONE);

/* the window as a player sees it: the tab's words, and what stands out of its box */
const LOOK = (w) => {
  const root = document.querySelector(w + '.ic'), win = root && root.closest('.hs-win'), bar = document.querySelector('.hb-bar');
  if (!root || !document.querySelector('link[href*="iron-character.css"]')) return null;
  const f = win.getBoundingClientRect(), pane = [...root.querySelectorAll('.ic-pane')].filter((p) => p.getClientRects().length), p = pane[0];
  const inside = (e) => { const b = e.getBoundingClientRect(); return b.height > 8 && b.top >= f.top && b.bottom <= f.bottom && b.left >= f.left && b.right <= f.right; };
  return { panes: pane.map((x) => x.dataset.pane).join(), says: p.innerText, form: root.dataset.form, tall: p.clientHeight, scrolls: p.scrollHeight - p.clientHeight, wide: Math.max(p.scrollWidth - p.clientWidth, root.scrollWidth - root.clientWidth),
    kept: inside(root.querySelector('.ic-top')) && inside(root.querySelector('.ic-foot')), high: Math.round(f.height), over: p.getBoundingClientRect().bottom > root.querySelector('.ic-foot').getBoundingClientRect().top + 1, overBar: !!bar && f.bottom > bar.getBoundingClientRect().top + 1,
    cut: [...p.querySelectorAll('.ik-row > *, .ic-name, .ic-title')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) };
};
/* the fact rows of the tab that shows: { label: value } */
const FACTS = (w) => Object.fromEntries([...document.querySelectorAll(w + '.ic-pane:not([hidden]) .ik-row')].map((r) => [r.firstElementChild.textContent, r.lastElementChild.textContent]));
const tab = async (page, id) => { await page.click(W + '[data-hs-act="cs-tab"][data-tab="' + id + '"]'); await page.waitForTimeout(250); };
const opened = async (page) => await openWin(page, 'c', 'character') && wait(page, (w) => !!document.querySelector(w + '.ic-over .ik-row'), W);

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs: due }) => {
    const only = (process.env.CI_RULES || '').split(',').filter(Boolean), runs = (id) => due(id) && (!only.length || only.includes(id));
    const start = (o) => open(Object.assign({ viewport: { width: 1366, height: 768 }, before: iron, residue: COACH }, o));
    /* two pages at a time: four starve a four-core runner, and a starved press reads as a broken one */
    if (runs('CI-1')) for (const half of [SCREENS.slice(0, 2), SCREENS.slice(2)]) await Promise.all(half.map(async ([at, width, height, town]) => {
      const { ctx, page, errors, s, up } = await start({ viewport: { width, height }, mutateEnv: (e) => { hero(town)(e); e.titles.rows[0].words = LONG_TITLE; }, shippedFonts: true });
      const tall = new Set();
      s.answer = { hr_hero_colors_view: () => ({ ok: true, price: PRICE }) };
      if (!up || !(await opened(page))) fails.push('CI-1 the window did not open at ' + at + ' ' + errors.slice(0, 2).join(' | '));
      else for (const [id, own] of Object.entries(TABS)) {
        await tab(page, id);
        if (id === 'deaths') await page.click(W + '[data-event="901"]');
        await page.waitForTimeout(shots ? 700 : 250);
        const r = await page.evaluate(LOOK, W), where = id + ' at ' + at;
        if (process.env.CI_SAY) console.log(where, JSON.stringify(Object.assign({}, r, { says: '' })));
        await shot(page, 'character-iron-' + at + '-' + id);
        if (!r) { fails.push('CI-1 the window or its stylesheet is missing: ' + where); continue; }
        if (r.panes !== id || !own.test(r.says)) fails.push('CI-1 the tab shows ' + r.panes + ' without its own content: ' + where);
        if (!r.kept || r.over || r.tall < 150) fails.push('CI-1 the tabs or the foot are cut, or the tab has no room (' + r.tall + ' px): ' + where);
        if (r.overBar && !town) fails.push('CI-1 the window lies over the action bar: ' + where);
        if (r.wide > 1 || r.cut.length) fails.push('CI-1 runs off sideways by ' + r.wide + ' px, cut ' + JSON.stringify(r.cut) + ': ' + where);
        if (at === '1366-hunt' && id === 'sheet' && r.form !== 'short') fails.push('CI-1 a small screen shows the full form in a hunt: ' + where);
        tall.add(r.high);
        if (width === 1920 && (r.scrolls > 1 || r.form !== 'full')) fails.push('CI-1 a whole screen and the tab still scrolls ' + r.scrolls + ' px (' + r.form + '): ' + where);
        if (id !== 'outfit') continue;
        /* the outfit tried on is worn by a press the player sees, however long the dyes and the glow run */
        await page.click(W + '.ic-card[data-outfit="ranger"]');
        await page.waitForTimeout(250);
        const seen = await page.evaluate((w) => { const b = document.querySelector(w + '[data-hs-act="of-save"]'), p = b && b.closest('.ic-pane').getBoundingClientRect(), q = b && b.getBoundingClientRect(); return !!b && q.height > 8 && q.top >= p.top && q.bottom <= p.bottom + 1; }, W);
        if (!seen) fails.push('CI-1 Equip Outfit is out of sight at ' + at);
      }
      if (tall.size !== 1) fails.push('CI-1 a tab changes the window\'s height at ' + at + ': ' + [...tall].join(', '));
      if (errors.length) fails.push('CI-1 console errors at ' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }));
    if (runs('CI-12')) await Promise.all([[1366, 768], [1920, 1080]].map(async ([width, height]) => {
      const { ctx, page, errors, up } = await start({ viewport: { width, height }, mutateEnv: FIVE, shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('CI-12 CONTROL: the window did not open at ' + width);
      else {
        await shot(page, 'character-iron-' + width + '-five-signatures');
        const rows = await page.$$eval(W + '.ic-trait', (l) => l.map((e) => ({ off: e.classList.contains('is-off'), says: [...e.querySelectorAll('b, .ic-trait-does')].filter((x) => !x.parentElement.closest('.ic-trait-does')).map((x) => x.textContent.trim()).join(' ') })));
        const off = rows.filter((r) => r.off), on = rows.filter((r) => !r.off), say = (w) => fails.push('CI-12 at ' + width + ' ' + w + ': ' + JSON.stringify(rows));
        if (rows.length !== 9) say('nine effects are worn, one of them twice');
        if (rows.filter((r) => /×/.test(r.says)).length !== 1 || !rows.some((r) => /^[^.]* ×2 /.test(r.says))) say('the Trait two pieces carry is not one line and ×2');
        if (on.length !== 5 || !on.some((r) => /^Slake Waders Each kill heals you for 4%/i.test(r.says))) say('the Signature that works is not among what works');
        if (rows.slice(0, 5).some((r) => r.off) || off.map((r) => r.says).sort().join() !== ["Bannerman's Pavise", "Barrow Knight's Blade", 'Drowned Signet', "Pikeman's Gauntlets"].map((n) => n + ' Inactive Signature Effect').join()) say('four Signatures do not work');
        await page.hover(W + '.ic-trait.is-off');
        await page.waitForTimeout(350);
        const card = await page.$$eval('.hw-tip', (l) => l.filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ')).join(' '));
        await shot(page, 'character-iron-' + width + '-five-signatures-card');
        if (!/Signature Effect Inactive/i.test(card) || !/first equipped/i.test(card)) fails.push('CI-12 the card of one that does not work reads ' + card);
        const look = await page.evaluate(LOOK, W);
        if (!look || !look.kept || look.over || look.wide > 1) fails.push('CI-12 the long list breaks the window at ' + width + ': ' + JSON.stringify(look));
      }
      if (errors.length) fails.push('CI-12 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }));
    if (runs('CI-2')) {
      const { ctx, page, up } = await start({ mutateEnv: hero(true) });
      if (!up || !(await opened(page))) fails.push('CI-2 CONTROL: the window did not open');
      else {
        /* (Damage: the Damage tab's Basic Attack, not the server row's 18–28, which leaves Talents and Traits out: tests/hit-numbers.mjs HN-VIEW) */
        const want = { Health: '4,310', Mana: '1,240', Stamina: '9h', 'Item Level': '57', Role: 'Melee', Damage: '20–30', 'Hit Chance': '86.4%', 'Critical Chance': '12.5%', 'Defense Rating': '402', 'Physical Protection': '7.1%', 'Elemental Protection': '4.4%', 'Level XP Bonus': '+25%', 'Skill XP Bonus': '+11%', 'Highest XP/h': '184,200', 'Highest Profit/h': '24,900 gp', Bestiary: '41 / 107' };
        await wait(page, (q) => [...document.querySelectorAll(q + '.ic-over .ik-row')].some((r) => /Bestiary\s*\d/.test(r.textContent)), W);   // blank until the log's answer is in, or the lack of one
        const got = await page.evaluate(FACTS, W), bad = Object.keys(want).filter((k) => got[k] !== want[k]);
        /* no log of kills on this server: the sheet's own pair. With one, the Book's count (town review T71: 4/104 here, 3/99 there) */
        if (bad.length) fails.push('CI-2 the Overview reads ' + JSON.stringify(Object.fromEntries(bad.map((k) => [k, got[k]]))) + ', the server says ' + JSON.stringify(Object.fromEntries(bad.map((k) => [k, want[k]]))));
        const skills = await page.$$eval(W + '.ic-skill', (l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim() + ' ' + Math.round(parseFloat(e.querySelector('.ik-bar > i').style.width))).join());
        if (skills !== 'Melee 66 40,Ranged 9 40,Magic 12 40,Defense 61 40') fails.push('CI-2 the combat skills read ' + skills);
        /* what a skill does on a hunt (owner 2026-12-24, ten levels about a tier of gear), worked by hand: Level 64 behind a shield expects Melee
           48 (75%) and Defense 64; Melee 66 is 18 over, 10 x 2 + 8 x 0.25 = 22 steps, Defense 61 is 3 under, 6 steps. A sword reads no Magic. */
        const worth = async (id) => { await page.hover(W + '.ic-skill:has([data-skill="' + id + '"])'); await page.waitForTimeout(350); return page.$$eval('.hw-tip', (l) => l.filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ')).join(' ')); };
        const says = { melee: await worth('melee'), defense: await worth('defense'), magic: await worth('magic') };
        if (!/^\s*Melee 66 .*Healing \+13\.4%/i.test(says.melee) || !/Taken \+2\.1%/.test(says.defense) || !/Magic/i.test(says.magic) || /Healing/.test(says.magic)) fails.push('CI-2 the skill cards read ' + JSON.stringify(says));
        const traits = await page.$$eval(W + '.ic-trait', (l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim()));
        if (traits.length !== 3 || !/5% more damage to Bleeding enemies/.test(traits.join()) || !/while the party's [\w ]*health is above 95%/.test(traits.join()) || /&|#\d/.test(traits.join())) fails.push('CI-2 the worn Traits read ' + JSON.stringify(traits));
        /* each fact once, on the one page (Tyler, 2026-12-31: "remove redundancy"): a Statistics tab said fourteen of these rows again */
        const said = await page.$eval(W + '.ic-over', (e) => e.innerText), names = await page.$$eval(W + '.ic-over .ik-row > :first-child', (l) => l.map((e) => e.textContent.trim())), twice = names.filter((n, i) => names.indexOf(n) !== i);
        if (twice.length || await page.$(W + '.ik-tab[data-tab="stats"]') || await page.$(W + '.ic-foot .ik-gold')) fails.push('CI-2 said twice: ' + JSON.stringify(twice) + ', or the Statistics tab or the purse is back');
        const life = await page.evaluate(FACTS, W), own = { Hunts: '412', 'Total Hunting Time': '1284h', 'Rare Drops': '9', Deaths: '7' };
        if (Object.keys(own).some((k) => life[k] !== own[k])) fails.push('CI-2 the lifetime rows read ' + JSON.stringify(Object.keys(own).map((k) => [k, life[k]])));
        if (/Absorb|Dodge|Ward\b|Lifetime|undefined|NaN|null/i.test(said)) fails.push('CI-2 the Overview says ' + said.replace(/\s+/g, ' '));
      }
      await ctx.close();
      const k = await start({ mutateEnv: hero(true) });
      k.s.answer = Object.assign({}, k.s.answer, { hr_hunt_log: () => ({ ok: true, kills: { 0: { gray_wolf: 9, carrion_crow: 1, chief_coppercap_called: 4, walking_vine: 0 }, 1: { glade_poacher: 5 } }, found: {} }) });
      if (!k.up || !(await opened(k.page))) fails.push('CI-2 CONTROL: the window with a log of kills did not open');
      else {
        const met = Object.keys(MONSTERS).filter(isMet).length, of = await wait(k.page, ([w, n]) => [...document.querySelectorAll(w + '.ic-over .ik-row')].some((r) => r.textContent.includes(n)), [W, '2 / ' + met]);
        if (!of) fails.push('CI-2 the Bestiary row reads ' + (await k.page.evaluate(FACTS, W)).Bestiary + ', the Book counts 2 / ' + met);
      }
      await k.ctx.close();
      /* the engine's sheet not read yet: its rows wait, and nothing stands in for them */
      const b = await start({ mutateEnv: hero(true, { character_sheet: { fresh: false }, stamina: null, hunt_bests: null, progress: [] }) });
      if (!b.up || !(await openWin(b.page, 'c', 'character')) || !(await wait(b.page, (w) => !!document.querySelector(w + '.ic-over .ik-row'), W))) fails.push('CI-2 CONTROL: the window with no sheet did not open');
      else {
        const got = await b.page.evaluate(FACTS, W);
        const made = ['Hunts', 'Total Hunting Time', 'Rare Drops', 'Damage', 'Hit Chance', 'Critical Chance', 'Stamina', 'Skill XP Bonus', 'Highest XP/h', 'Bestiary'].filter((k) => k in got);
        if (made.length) fails.push('CI-2 rows the server never sent: ' + JSON.stringify(made.map((k) => [k, got[k]])));
      }
      await b.ctx.close();
    }
    if (runs('CI-9')) {
      for (const [who, [equipment, levels]] of Object.entries(FIGHTERS)) {
        const e = { state: {}, skills: {}, account: {} };
        priced(equipment, levels)(e);
        const c = e.character_sheet.combat, p = statParts({ level: 51, xp: Object.fromEntries(Object.entries(e.skills).map(([k, x]) => [k, x.xp])), defense: e.skills.defense.level, equipment, critFood: false },
          { hpMax: e.vitals.max_hp, manaMax: e.vitals.max_mana, defence: c.defence, accuracyPct: c.accuracy_pct, critPct: c.crit_pct });
        const sums = { health: e.vitals.max_hp, mana: e.vitals.max_mana, defense: c.defence, hit: c.accuracy_pct };
        for (const [k, total] of Object.entries(sums)) if (!p[k] || Math.abs(p[k].base + p[k].items - total) > 0.01) fails.push('CI-9 ' + who + ': the parts of ' + k + ' read ' + JSON.stringify(p[k]) + ', the engine says ' + total);
        if (!p.crit || Math.abs(p.crit.gear + p.crit.set - c.crit_pct) > 0.01) fails.push('CI-9 ' + who + ': the parts of crit read ' + JSON.stringify(p.crit) + ', the engine says ' + c.crit_pct);
      }
      /* the unlocks, off the catalogues: an ability, a rune tier, the bow's own arrows; none for a skill the weapon does not use, and +2 worn opens nothing */
      const next = (k, l, w) => { const u = nextSkillUnlock(k, l, w); return u && u.level + ' ' + (u.runeTier ? 'tier ' + u.runeTier : u.name); }, bow = FIGHTERS.bow[0];
      const got = [next('ranged', 44, bow), next('ranged', 60, bow), next('melee', 44, TANK), next('magic', 38, FIGHTERS.mage[0]), next('magic', 5, bow), next('defense', 5, TANK), skillParts('melee', TANK).plus].join();
      if (got !== '50 Rime Volley,66 tier 5,45 tier 4,39 tier 4,,,2') fails.push('CI-9 the next unlocks read ' + got);
      const { ctx, page, up } = await start({ mutateEnv: priced(...FIGHTERS.tank), shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('CI-9 CONTROL: the window did not open');
      else {
        const rows = await page.evaluate(FACTS, W), want = { Health: '650 + 182832', Mana: '600', 'Defense Rating': '50 + 1262', 'Hit Chance': '79.6% + 6.6%86.2%' };
        if (Object.keys(want).some((k) => rows[k] !== want[k])) fails.push('CI-9 the rows read ' + JSON.stringify(Object.keys(want).map((k) => rows[k])));
        const skills = await page.$$eval(W + '.ic-skill', (l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim()).join());
        if (skills !== 'Melee 40 +2,Ranged 1,Magic 1,Defense 50 +1') fails.push('CI-9 the combat skills read ' + skills);
        for (const [what, at, says] of [['Melee', '.ic-skill:has([data-skill="melee"])', /^\s*Melee 42 Combat Skill Trained 40 Toll-Keeper's Sword \+2 XP to Melee 41 [\d,]+ Train to 45 to Use Carved Runes Damage and Healing \+2\.7%\s*$/i],
          ['Health', '.ik-row:has-text("Health")', /Level 51 650 Heavy Armor \(6\/6\) \+182/], ['Damage', '.ik-row:has-text("Damage")', /Without Equipment or Food 10–15/], ['Hit Chance', '.ik-row:has-text("Hit Chance")', /Without Equipment 79\.6% Equipment \+6\.6% Maximum 97%/],
          ['Critical Chance', '.ik-row:has-text("Critical Chance")', /Equipment 0% Set Bonus \(5 Pieces\) \+4% Talents \+5% Maximum 60%/], ['Defense Rating', '.ik-row:has-text("Defense Rating")', /Defense Skill 50 Mithril[^+]* \+11 Mossback Defense Cloak \+1/]]) {
          await page.hover(W + at);
          await page.waitForTimeout(350);
          const card = await page.$$eval('.hw-tip', (l) => l.filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ')).join(' '));
          await shot(page, 'character-iron-parts-' + what.replace(' ', ''));
          if (!says.test(card)) fails.push('CI-9 the ' + what + ' card reads ' + JSON.stringify(card));
        }
        const look = await page.evaluate(LOOK, W);
        if (look.wide > 1 || look.cut.length) fails.push('CI-9 the parts run off sideways: ' + JSON.stringify([look.wide, look.cut]));
      }
      await ctx.close();
      /* a server whose rule this page does not have: its total stands, with no parts beside it */
      const b = await start({ mutateEnv: (e) => { priced(...FIGHTERS.tank)(e); e.vitals.max_hp += 5; e.state.max_hp += 5; e.character_sheet.combat.defence += 5; } });
      if (!b.up || !(await opened(b.page))) fails.push('CI-9 CONTROL: the second window did not open');
      else { const r = await b.page.evaluate(FACTS, W); if (r.Health !== '837' || r['Defense Rating'] !== '67') fails.push('CI-9 parts that do not add up are shown: ' + JSON.stringify([r.Health, r['Defense Rating']])); }
      await b.ctx.close();
      /* on a small laptop each name is whole beside its parts ("Hit C...", "Chance de Acerto" on three lines: the 50-party audit, 2026-12-26) */
      for (const [lang, width, height] of [['en', 1366, 641], ['pt-BR', 1366, 641], ['pl-PL', 1366, 641], ['en', 1920, 911], ['pt-BR', 1920, 911], ['pl-PL', 2560, 1240]]) {
        const k = await start({ viewport: { width, height }, mutateEnv: priced(...FIGHTERS.tank), shippedFonts: true, before: async (pg) => { await iron(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } });
        if (!k.up || !(await opened(k.page))) fails.push('CI-9 CONTROL: the window did not open in ' + lang);
        else {
          await shot(k.page, 'character-iron-parts-' + height + '-' + lang);
          const r = await k.page.evaluate((w) => { const l = [...document.querySelectorAll(w + '.ic-over .ik-row')], pane = document.querySelector(w + '.ic-pane');
            return { rows: l.filter((e) => e.querySelector('.ic-from')).length, scrolls: pane.scrollHeight - pane.clientHeight, cut: l.filter((e) => { const s = e.firstElementChild, b = e.lastElementChild.getBoundingClientRect(); return s.scrollWidth > s.clientWidth + 1 || (e.querySelector('.ic-from') && s.offsetHeight > 1.6 * parseFloat(getComputedStyle(s).fontSize)) || b.right > e.getBoundingClientRect().right + 1; }).map((e) => e.textContent) }; }, W);
          if (r.rows < 3) fails.push('CI-9 CONTROL: ' + r.rows + ' rows show their parts in ' + lang);
          if (r.cut.length) fails.push('CI-9 a name is cut beside its number at ' + width + 'x' + height + ' in ' + lang + ': ' + r.cut.join(' | '));
          if (process.env.CI_SAY) console.log(lang, JSON.stringify(r));
        }
        await k.ctx.close();
      }
    }
    if (runs('CI-3')) {
      const { ctx, page, errors, up } = await start({ mutateEnv: hero(true) });
      if (!up || !(await opened(page))) fails.push('CI-3 CONTROL: the window did not open');
      else {
        for (const [what, at, says] of [['a worn piece', '.ic-doll > [data-slot="weapon"]', /Mithril/i], ['an empty slot', '.ic-doll > [data-slot="cape"]', /^Cape$/], ['a Trait', '.ic-trait', /Worrier/i], ['a fact', '.ic-hero-facts [data-ic-tip="Health"], .ic-hero-facts .ik-row', /Rises with Level/],
          ['Damage', '.ik-row:has-text("Damage")', /against an unarmored target[^]*Summoned Bosses\s*1–214/]]) {
          await page.hover(W + at);
          await page.waitForTimeout(350);
          const card = await page.$$eval('.hw-tip', (l) => l.filter((e) => e.getClientRects().length).map((e) => e.innerText).join(' '));
          if (!says.test(card)) fails.push('CI-3 the pointer on ' + what + ' opens ' + JSON.stringify(card));
        }
        /* the keyboard on a lit word or a face: its card, away with the focus */
        await page.mouse.move(2, 2);
        await page.waitForTimeout(350);
        const keyed = await page.evaluate(async (w) => { const card = () => [...document.querySelectorAll('.hw-tip')].filter((e) => e.getClientRects().length).map((e) => e.innerText).join(' '), rest = () => new Promise((k) => setTimeout(k, 350)), n = document.querySelector(w + ':is(.ic-trait-does [tabindex="0"], button)[data-ic-tip]');
          if (!n) return ['no Tab stop', '']; const was = card(); n.focus({ focusVisible: true }); await rest(); const on = card(); n.blur(); await rest(); return [was, on, card()]; }, W);
        if (keyed[0] || !keyed[1] || keyed[2]) fails.push('CI-3 the keyboard opens ' + JSON.stringify(keyed));
        await tab(page, 'titles');
        await page.click(W + '.ic-face[data-slot="2"]');
        /* read twice: the window that leaves still shows the old tab for a moment */
        const there = () => { const b = document.querySelector('.char-tab.is-shown'), t = [...document.querySelectorAll('[data-hs-win="character"] .ic-pane')].filter((p) => p.getClientRects().length); return !!b && b.dataset.slot === '2' && !!document.querySelector('[data-hs-win="character"] .ic-face.is-me[data-slot="2"]') && t.length === 1 && t[0].dataset.pane === 'titles'; };
        let ok = await wait(page, there, null, 6000);
        await page.waitForTimeout(700);
        ok = ok && await page.evaluate(there);
        if (!ok) fails.push('CI-3 a face does not show that hero on the tab that stood');
      }
      if (errors.length) fails.push('CI-3 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('CI-4')) {
      const { ctx, page, s, up } = await start({ viewport: { width: 1920, height: 1080 }, mutateEnv: hero(true, { factions: FACTIONS(-16 * DAY) }) });
      s.answer = { hr_hero_colors_view: () => ({ ok: true, price: PRICE }) };
      if (!up || !(await opened(page))) fails.push('CI-4 CONTROL: the window did not open');
      else {
        await tab(page, 'titles');
        /* a Slayer title claimed in the Bestiary (the server sends one only once it is held) is worn here like any other, by its own name */
        const slayer = await page.evaluate((w) => { const b = document.querySelector(w + '[data-title="slayer_gray_wolf"]'), p = b && b.closest('.ic-title-row'); return p ? p.innerText.replace(/\s+/g, ' ') : ''; }, W);
        if (!/^Gray Wolf Slayer .*Owned Equip$/i.test(slayer.trim())) fails.push('CI-4 a held Slayer title reads ' + JSON.stringify(slayer));
        /* the server sends it last; what the hero holds stands first */
        /* 128: a price says it is one */
        const price = await page.evaluate((w) => { const b = document.querySelector(w + '[data-title="wolfer"]'), p = b && b.closest('.ic-title-row').querySelector(':scope > b'); return p ? p.textContent : ''; }, W);
        if (price !== 'Cost 3,000 gp') fails.push('CI-4 beside Claim stands ' + JSON.stringify(price));
        const order = await page.$$eval(W + '.ic-title-row [data-title]', (all) => all.map((b) => b.getAttribute('data-title')).slice(0, 2).join());
        if (order !== 'ratcatcher,slayer_gray_wolf') fails.push('CI-4 the titles held stand ' + order);
        await page.click(W + '[data-title="slayer_gray_wolf"]');
        if (!(await wait(page, (w) => /(^|\s)Gray Wolf Slayer equipped/.test(document.querySelector(w).innerText) && !/the Gray Wolf Slayer equipped/.test(document.querySelector(w).innerText), W.trim(), 4000))) fails.push('CI-4 putting a Slayer title on does not say so by its own name');
        await page.click(W + '[data-title="wolfer"]');
        await page.waitForTimeout(250);
        if (sent(s, 'hr_title_buy').length) fails.push('CI-4 the first press on a title spends the gold');
        await page.click(W + '[data-title="wolfer"]');
        await page.waitForTimeout(400);
        const buy = sent(s, 'hr_title_buy').map((c) => c.body);
        if (buy.length !== 1 || buy[0].p_slot !== 0 || buy[0].p_title !== 'wolfer' || buy[0].p_price !== 3000) fails.push('CI-4 the title asked ' + JSON.stringify(buy));
        await tab(page, 'outfit');
        await page.click(W + '.ic-dye[data-region="head"][data-dye="4"]');
        await wait(page, (w) => { const b = document.querySelector(w + '[data-hs-act="of-colors"]'); return !!b && !b.disabled; }, W, 4000);
        const cost = (await page.evaluate(FACTS, W))['Dye Cost'];
        if (cost !== '1,200 gp') fails.push('CI-4 the Dye Cost reads ' + cost + ', the server says ' + PRICE);
        await page.click(W + '[data-hs-act="of-colors"]');
        await page.waitForTimeout(400);
        const dye = sent(s, 'hr_hero_colors_set').map((c) => c.body);
        if (dye.length !== 1 || dye[0].p_slot !== 0 || dye[0].p_price !== PRICE) fails.push('CI-4 the dye asked ' + JSON.stringify(dye));
        await page.click(W + '.ic-card[data-outfit="ranger"]');
        await page.waitForTimeout(250);
        const asks = s.calls.length;
        await page.click(W + '[data-hs-act="of-save"]');
        await page.waitForTimeout(400);
        if (!s.calls.slice(asks).some((c) => JSON.stringify(c.body).includes('ranger'))) fails.push('CI-4 Equip Outfit asked nothing for the look tried on');
        await tab(page, 'faction');
        await page.click(W + ':is([data-hs-act="fx-swap"], [data-hs-act="fx-confirm"])');
        await page.waitForTimeout(250);
        if (sent(s, 'hr_faction_swap_start').length) fails.push('CI-4 Change Faction starts before the question is answered');
        await page.click(W + ':is([data-hs-act="fx-confirm"], [data-hs-act="fx-swap"])');
        await page.waitForTimeout(400);
        const swap = sent(s, 'hr_faction_swap_start').map((c) => c.body);
        if (swap.length !== 1 || swap[0].p_faction !== 'last_ember') fails.push('CI-4 the faction change asked ' + JSON.stringify(swap));
        await page.click(W + '.ic-talents');
        if (!(await wait(page, () => !!document.querySelector('[data-hs-win="talents"]'), null, 4000))) fails.push('CI-4 View Talents opens nothing');
        await openWin(page, 'c', 'character');
        await tab(page, 'sheet');
        await page.click(W + '.ic-doll > [data-slot="helmet"]');
        if (!(await wait(page, () => !!document.querySelector('[data-hs-win="inventory"]'), null, 4000))) fails.push('CI-4 a worn piece does not open the Inventory');
      }
      await ctx.close();
    }
    if (runs('CI-5')) {
      const asked = [];
      const { ctx, page, up } = await start({ before: (pg) => { pg.on('request', (r) => { if (/character\/iron|iron-character/.test(r.url())) asked.push(r.url().split('/').pop()); }); }, mutateEnv: hero(true) });
      if (!up || !(await openWin(page, 'c', 'character'))) fails.push('CI-5 today\'s window did not open');
      else {
        await page.waitForTimeout(600);
        const r = await page.evaluate((w) => ({ live: !!document.querySelector(w + '.hw-cs'), ic: document.querySelectorAll('.ic, [class^="ic-"]').length }), W);
        if (!r.live || r.ic || asked.length) fails.push('CI-5 with the switch off the window is not today\'s: ' + JSON.stringify(r) + ' ' + asked.join());
      }
      await ctx.close();
    }
    if (runs('CI-6')) {
      const { ctx, page, errors, up } = await start({ oneHero: true, mutateEnv: young, shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('CI-6 CONTROL: the window did not open');
      else {
        const r = await page.evaluate((w) => ({ faces: document.querySelectorAll(w + '.ic-face').length, tabs: [...document.querySelectorAll(w + '.ik-tab')].filter((b) => b.getClientRects().length).map((b) => b.dataset.tab).join() }), W);
        await shot(page, 'character-iron-new-hero');
        if (r.faces || r.tabs !== 'sheet,hits,outfit,titles,deaths') fails.push('CI-6 a new hero alone shows ' + JSON.stringify(r));
        for (const id of ['outfit', 'titles', 'deaths', 'sheet']) {
          await tab(page, id);
          const l = await page.evaluate(LOOK, W);
          if (l.cut.length) fails.push('CI-6 the ' + id + ' tab cuts ' + JSON.stringify(l.cut));
          if (id === 'outfit' && ((await page.evaluate(FACTS, W)).Status !== 'Equipped' || await page.$(W + '[data-hs-act="of-save"]'))) fails.push('CI-6 the outfit a new hero stands in does not read Equipped');
          if (/undefined|NaN|null|Infinity/.test(l.says)) fails.push('CI-6 the ' + id + ' tab says ' + l.says.replace(/\s+/g, ' '));
        }
      }
      if (errors.length) fails.push('CI-6 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('CI-11')) {
      const { ctx, page, errors, s, up } = await start({ mutateEnv: hero(true), shippedFonts: true });
      if (!up || !(await opened(page))) fails.push('CI-11 CONTROL: the window did not open');
      else {
        await tab(page, 'outfit');
        /* how many pixels of the hero in the niche are one of the tier's own two colors */
        const lit = (tier) => page.evaluate(([w, rgb]) => {
          const c = document.querySelector(w + 'canvas.ic-preview'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          let n = 0;
          for (let i = 0; i < d.length; i += 4) if (d[i + 3] && rgb.some((x) => Math.abs(d[i] - (x >> 16)) + Math.abs(d[i + 1] - ((x >> 8) & 255)) + Math.abs(d[i + 2] - (x & 255)) < 12)) n++;
          return n;
        }, [W, PALETTE_RGB.weaponGlow[tier]]);
        const settles = async (tier, want) => { for (let i = 0; i < 40; i++) { if (want(await lit(tier))) return true; await page.waitForTimeout(100); } return false; };
        const line = (tier) => page.locator(W + '.gw-tier[data-tier="' + tier + '"]');
        await line('ember').waitFor({ state: 'attached' });
        const bare = { ember: await lit('ember'), steel: await lit('steel') };
        for (const tier of ['ember', 'steel']) {
          await line(tier).hover();
          if (!(await settles(tier, (n) => n > bare[tier] + 20))) fails.push('CI-11 the pointer on the ' + tier + ' line draws no glow on the hero: ' + bare[tier] + ' px before, ' + (await lit(tier)) + ' after');
          await shot(page, 'character-iron-glow-' + tier);
        }
        await page.mouse.move(2, 2);
        if (!(await settles('steel', (n) => n === bare.steel)) || (await lit('ember')) !== bare.ember) fails.push('CI-11 the glow stays on the hero after the pointer leaves');
        if (sent(s, 'hr_weapon_glow_buy').length + sent(s, 'hr_weapon_glow_pick').length) fails.push('CI-11 looking at a glow asks the server');
      }
      if (errors.length) fails.push('CI-11 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    if (runs('CI-10')) for (const [style, pm] of [['balanced', 1000], ['offensive', 1100]]) {
      const [worn, levels] = FIGHTERS.tank;
      let sheet = null;
      const { ctx, page, errors, up } = await start({ viewport: { width: 1920, height: 1080 }, shippedFonts: true,
        mutateEnv: (e) => { priced(worn, levels)(e); sheet = e.character_sheet.combat.damage; e.hunt_settings = Object.assign({}, e.hunt_settings, { stance: style, discipline: 'shield', role: 'tank', slots: ['power_strike', 'iron_wall'].map((id, i) => ({ slot: i, empty: false, action: { type: 'ability', id }, conditions: [], join: 'and', enabled: true })) }); } });
      if (!up || !(await opened(page))) { fails.push('CI-10 CONTROL: the window did not open'); await ctx.close(); continue; }
      await tab(page, 'hits');
      await shot(page, 'character-iron-damage-' + style);
      const r = await page.evaluate((w) => ({ lines: [...document.querySelectorAll(w + '.ic-hit-table > b')].filter((b) => b.textContent.includes('–')).map((b) => [b.previousElementSibling.textContent, b.textContent]),
        more: [...document.querySelectorAll(w + '.ic-hits .ic-b .ik-row')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()) }), W);
      const span = (x) => (x.match(/[\d,]+/g) || []).slice(0, 2).map((n) => Number(n.replace(/,/g, '')));
      const near = (a, b) => Math.abs(a - b) <= Math.max(1, b * 0.01), [lo, hi] = span((r.lines[0] || ['', ''])[1]);
      if (!r.lines.length || r.lines[0][0] !== 'Basic Attack' || !near(lo, sheet.min * pm / 1000) || !near(hi, sheet.max * pm / 1000)) fails.push('CI-10 the basic attack on ' + style + ' reads ' + JSON.stringify(r.lines[0]) + ' against ' + JSON.stringify(sheet));
      if (r.lines.length < 4 || r.lines.some(([, x]) => { const [a, b] = span(x); return !(a > 0 && b >= a); })) fails.push('CI-10 a line is not least to most: ' + JSON.stringify(r.lines));
      if (r.more.some((x) => x.startsWith('Fighting Style')) !== (pm !== 1000)) fails.push('CI-10 the Fighting Style row on ' + style + ': ' + JSON.stringify(r.more));
      /* what each thing adds, and all of it together */
      const adds = await page.evaluate((w) => { const pc = (x) => 1 + parseFloat(x.replace('\u2212', '-').replace(/,/g, '')) / 100, rows = [], b = document.querySelector(w + '.ic-total'); for (let e = b.previousElementSibling; e && e.matches('.ik-row'); e = e.previousElementSibling) rows.push(pc(e.lastElementChild.textContent)); return { n: rows.length, by: rows.reduce((a, x) => a * x, 1), total: pc(b.lastElementChild.textContent) }; }, W);
      if (adds.n < 6 || !(adds.total > 1) || Math.abs(adds.by / adds.total - 1) > 0.01) fails.push('CI-10 the damage bonuses on ' + style + ' read ' + JSON.stringify(adds));
      const steps = r.more.filter((x) => /^\+\d+ Melee/.test(x)).map((x) => parseFloat(x.split('Melee ')[1].replace('+', '')));
      if (steps.length < 2 || steps.some((n, i) => !(n >= (i ? steps[i - 1] : 0)))) fails.push('CI-10 more Melee reads ' + JSON.stringify(r.more));
      await page.keyboard.press('Escape');
      const cards = [];
      for (const el of await page.$$('.hb-slot')) {
        if (!(await el.isVisible())) continue;
        await el.hover({ timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(250);
        const says = await page.evaluate(() => [...document.querySelectorAll('.hb-tip, .hi-tip')].filter((x) => x.getClientRects().length).map((x) => x.innerText.replace(/\s+/g, ' ')).join(' '));
        if (process.env.CI_SAY) console.log('card', says);
        if (/ (Damage|Healing|Shield) [\d%]/.test(says)) cards.push(says);
        if (says.startsWith('Power Strike')) await shot(page, 'character-iron-hover-' + style);
      }
      if (process.env.CI_SAY) console.log(JSON.stringify({ ...r, cards }, null, 1));
      if (!cards.some((x) => /Damage [\d,]+–[\d,]+/.test(x))) fails.push('CI-10 no ability card on the bar names its hit in town: ' + JSON.stringify(cards));
      if (errors.length) fails.push('CI-10 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
    /* CI-1 a Level 200 hero: XP has eight digits a side, and its label is cut at 1366 unless the numbers take a line of their own (GitHub 51186251943 read "XP" cut at Level 64 already) */
    if (runs('CI-1')) await Promise.all([true, false].map(async (town) => {
      const { ctx, page, up } = await start({ shippedFonts: true, mutateEnv: (e) => { hero(town)(e); const lo = charXpForLevel(200); e.state.level_xp = lo + Math.floor((charXpForLevel(201) - lo) * 0.9); } });
      if (!up || !(await opened(page))) fails.push('CI-1 CONTROL: a Level 200 hero\'s window did not open');
      else {
        const l = await page.evaluate(LOOK, W), xp = (await page.evaluate(FACTS, W)).XP || '';
        if (!/^\d\d,\d{3},\d{3} \/ \d\d,\d{3},\d{3}$/.test(xp)) fails.push('CI-1 CONTROL: a Level 200 hero\'s XP reads ' + JSON.stringify(xp));
        if (l.cut.length || l.wide > 1) fails.push('CI-1 a Level 200 hero ' + (town ? 'in town' : 'in a hunt') + ' reads cut ' + JSON.stringify(l.cut));
        await shot(page, 'character-iron-200-' + (town ? 'town' : 'hunt'));
      }
      await ctx.close();
    }));
    if (runs('CI-7')) {
      for (const [what, o] of [['the server sends none', {}], ['the account owns none', mounted([], null)]]) {
        const { ctx, page, up } = await start({ mutateEnv: hero(true, o) });
        if (!up || !(await opened(page))) fails.push('CI-7 CONTROL: the window did not open');
        else { await tab(page, 'outfit'); const r = await page.evaluate(STALLS, W); if (r) fails.push('CI-7 mounts are shown while ' + what + ': ' + JSON.stringify(r)); }
        await ctx.close();
      }
      const all = MOUNT_ROWS.map((m) => m.mount);
      for (const [at, width, height, town] of SCREENS) {
        const { ctx, page, errors, s, up } = await start({ viewport: { width, height }, mutateEnv: hero(town, mounted(all, 'mosslight_elk')), shippedFonts: true });
        let answer = true;
        s.answer = { hr_hero_colors_view: () => ({ ok: true, price: PRICE }), hr_mount_pick: (b) => { if (!answer) return { ok: false, error: 'mounts_closed' }; s.env.mounts = mounted(all, b.p_mount).mounts; return Object.assign(s.next(), { ok: true }); } };
        if (!up || !(await opened(page))) { fails.push('CI-7 CONTROL: the window did not open at ' + at); await ctx.close(); continue; }
        await tab(page, 'outfit');
        const drawn = await wait(page, (w) => [...document.querySelectorAll(w + '.ic-stall canvas')].every((c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v)), W, 5000);
        const r = await page.evaluate(STALLS, W), l = await page.evaluate(LOOK, W);
        if (!drawn || !r || r.cards !== all.join() || r.on !== 'mosslight_elk' || !/Mosslight Elk Unequip$/i.test(r.says)) fails.push('CI-7 the mounts at ' + at + ' read ' + JSON.stringify(r));
        if (l.wide > 1 || l.cut.length || (width === 1920 && (l.scrolls > 1 || l.form !== 'full'))) fails.push('CI-7 with four mounts the tab at ' + at + ' scrolls ' + l.scrolls + ' px, runs off by ' + l.wide + ', cut ' + JSON.stringify(l.cut));
        const seen = await page.evaluate((w) => { const b = document.querySelector(w + '.ic-ridden button'), p = b && b.closest('.ic-pane').getBoundingClientRect(), q = b && b.getBoundingClientRect(); return !!b && q.height > 8 && q.top >= p.top && q.bottom <= p.bottom + 1; }, W);
        if (!seen) fails.push('CI-7 Unequip is out of sight at ' + at);
        await shot(page, 'character-iron-' + at + '-mounts');
        const asks = () => sent(s, 'hr_mount_pick').map((c) => c.body), reads = (re, on) => wait(page, ([w, src, o]) => { const b = document.querySelector(w + '.ic-mounts'), k = b && b.querySelector('.ic-stall.is-sel'); return !!b && new RegExp(src, 'i').test(b.innerText.replace(/\s+/g, ' ').trim()) && (k ? k.dataset.mount : '') === o; }, [W, re, on], 4000);
        await page.click(W + '.ic-stall[data-mount="mosslight_elk"]');
        await page.waitForTimeout(200);
        if (asks().length) fails.push('CI-7 a press on the mount already equipped asks the server');
        await page.click(W + '.ic-ridden [data-hs-act="mount-do"]');
        if (!(await reads('None$', ''))) fails.push('CI-7 Unequip at ' + at + ' leaves ' + JSON.stringify(await page.evaluate(STALLS, W)));
        await page.click(W + '.ic-stall[data-mount="war_bull"]');
        if (!(await reads('War Bull Unequip$', 'war_bull'))) fails.push('CI-7 equipping at ' + at + ' leaves ' + JSON.stringify(await page.evaluate(STALLS, W)));
        const stale = await page.$$eval('.hw-tip', (l) => l.filter((e) => e.getClientRects().length).map((e) => e.innerText).join(' '));
        if (/War Bull[^]*Owned/i.test(stale)) fails.push('CI-7 the card still says Owned after the press at ' + at);
        answer = false;
        await page.click(W + '.ic-ridden [data-hs-act="mount-do"]');
        await page.waitForTimeout(500);
        const b = asks(), last = await page.evaluate(STALLS, W);
        if (JSON.stringify(b.map((x) => [x.p_slot, x.p_mount])) !== '[[0,null],[0,"war_bull"],[0,null]]') fails.push('CI-7 the presses sent ' + JSON.stringify(b));
        if (last.on !== 'war_bull' || !(await page.$eval(W + '.ic-says', (e) => e.textContent.trim()))) fails.push('CI-7 a refused Unequip reads ' + JSON.stringify(last));
        if (errors.length) fails.push('CI-7 console errors at ' + at + ': ' + errors.slice(0, 2).join(' | '));
        await ctx.close();
      }
    }
    if (runs('CI-8')) for (const half of [SCREENS.slice(0, 2), SCREENS.slice(2)]) await Promise.all(half.map(async ([at, width, height, town]) => {
      let next = 42000;
      const FULL = 42000, FREE = { price: 0, full_price: FULL, free: true, level: 64, per_day: 1, today: 0, available: town, why: town ? null : 'hunt_open' };
      const { ctx, page, errors, s, up } = await start({ viewport: { width, height }, mutateEnv: hero(town, { rename: FREE }), shippedFonts: true });
      const say = (m) => fails.push('CI-8 ' + m + ' at ' + at);
      const panel = () => page.evaluate((w) => {
        const p = document.querySelector(w + '.ic-ask'), f = p.closest('.hs-win').getBoundingClientRect();
        if (!p.getClientRects().length) return null;
        const b = p.getBoundingClientRect(), go = p.querySelector('[data-hs-act="ic-rename-go"]'), shown = (e) => !!e.getClientRects().length;
        return { rows: [...p.querySelectorAll('.ik-row')].filter(shown).map((r) => r.firstElementChild.textContent + '=' + r.lastElementChild.textContent).join('|'), field: shown(p.querySelector('input')), go: shown(go) ? go.textContent : '', off: go.disabled,
          why: p.querySelector('.ic-ask-why').textContent, whole: b.top >= f.top && b.bottom <= f.bottom + 1 && b.left >= f.left && b.right <= f.right && p.scrollHeight <= p.clientHeight + 1 && [...p.querySelectorAll('button')].every((e) => e.scrollWidth <= e.clientWidth + 1) };
      }, W);
      const names = () => sent(s, 'hr_hero_rename').map((c) => c.body), go = async (n) => { await page.fill(W + '.ic-ask-in', n); await page.click(W + '[data-hs-act="ic-rename-go"]'); await page.waitForTimeout(350); };
      s.answer = { hr_hero_rename: (b) => { s.env.name = b.p_name; s.env.rename = Object.assign({}, FREE, { free: false, price: next }); return Object.assign(s.next(), { ok: true, name: b.p_name }); } };
      if (!up || !(await opened(page))) { say('CONTROL: the window did not open'); await ctx.close(); return; }
      await page.click(W + '.ic-quill');
      await page.waitForTimeout(250);
      let r = await panel();
      await shot(page, 'character-iron-' + at + '-rename');
      if (!r || !r.whole) say('the panel is missing or cut: ' + JSON.stringify(r));
      else if (!town) {
        if (r.rows !== 'Available=After the Hunt|Price=Free|Later Renames=42,000 gp|Rename Limit=1 per day' || r.field || r.go) say('in a hunt the panel reads ' + JSON.stringify(r));
      } else {
        if (r.rows !== 'Price=Free|Later Renames=42,000 gp|Rename Limit=1 per day|Name Length=3 to 20 characters' || !r.field || r.go !== 'Rename' || r.off) say('the free rename reads ' + JSON.stringify(r));
        for (const n of ['Wb', 'Maela']) { await go(n); if (names().length || !(await panel()).why) say('the name ' + n + ' was sent or refused without a word'); }
        await go('  Wrenna   Vale ');
        const b = names();
        if (b.length !== 1 || b[0].p_slot !== 0 || b[0].p_name !== 'Wrenna Vale' || b[0].p_price !== 0) say('the free rename asked ' + JSON.stringify(b));
        if (await panel() || (await page.$eval(W + '.ic-name', (e) => e.textContent)) !== 'Wrenna Vale' || !/Wrenna Vale/.test(await page.$eval(W + '.ic-says', (e) => e.textContent))) say('after the answer the panel stands or the name is the old one');
        await page.click(W + '.ic-quill');
        await page.waitForTimeout(250);
        r = await panel();
        await shot(page, 'character-iron-' + at + '-rename-paid');
        if (!r || !r.whole || r.rows !== 'Price=42,000 gp|Rename Limit=1 per day|Name Length=3 to 20 characters' || r.go !== 'Rename — 42,000 gp') say('the paid rename reads ' + JSON.stringify(r));
        next = 50000;
        const spent = names().length;
        await go('Wrenna');   // the server's price moved after the panel was drawn: whatever is sent is the price that was on the press
        if (names().length !== spent + 1 || names()[spent].p_price !== FULL) say('the paid rename asked ' + JSON.stringify(names()));
        await page.click(W + '.ic-quill');
        await page.waitForTimeout(150);
        r = await panel();
        await shot(page, 'character-iron-' + at + '-rename-short');
        if (!r || !r.whole || !/^Price=50,000 gp\|Gold Needed=1,790 gp\|/.test(r.rows) || !r.off) say('a purse short of the price reads ' + JSON.stringify(r));
        await page.click(W + '[data-hs-act="ic-rename-no"]');
        await page.waitForTimeout(150);
        if (await panel() || names().length !== spent + 1) say('Cancel leaves the panel or sent something');
      }
      if (errors.length) say('console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }));
  });
}

const DIR = 'src/shell/windows/character/';
const MUTANTS = [
  ['CI-12 a Trait on two pieces is said twice', DIR + 'iron-overview.js', 'oncePer(wornTraitLines(cs))', 'wornTraitLines(cs).map((x) => Object.assign(x, { worn: [x.from] }))'],
  ['CI-12 the list stops at five', DIR + 'iron-overview.js', "+ list.map((x, i) => {", "+ list.slice(0, 5).map((x, i) => {"],
  ['CI-12 every Signature reads as at work', DIR + 'iron-facts.js', 'piece.worn.active === false });', 'false });'],
  ['CI-12 the server\'s word is dropped', 'src/session/piece-sections.js', "typeof r.worn.active === 'boolean'", 'false'],
  ['CI-9 a name gives way to its parts', 'src/styles/iron-character.css', '.ik-row:has(> b > .ic-from)) { flex-wrap: wrap; row-gap: 0; }', '.ik-row:has(> b > .ic-from)) { }'],
  ['CI-2 an apostrophe in a Trait shows its code (the 50-party audit, 2026-12-26)', 'src/shell/status-words.js', "line.split(/(\\d+(?:[.,]\\d+)*%?)/).map((part, i) => (i % 2 ? '<b>' + part + '</b>' : esc(part))).join('')", "esc(line).replace(/\\d[\\d.,]*%?/g, (n) => '<b>' + n + '</b>')"],
  ['CI-1 a small screen keeps the full form', DIR + 'iron.js', "const short = (needs[key] || 0) > root.offsetHeight + 1 &&", 'const short = false &&'],
  ['CI-1 a long title is cut', 'src/styles/iron-character.css', '.ic-title { text-wrap: balance; }', '.ic-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }'],
  ['CI-1 a tab with no room pushes the foot out', 'src/styles/iron-character.css', '.ic-pane { flex: 1; min-height: 0; overflow: hidden auto;', '.ic-pane { flex: none; overflow: visible;'],
  ['CI-1 the window follows each tab\'s own height', 'src/styles/iron-character.css', 'flex: 0 1 auto; height: calc(262 * var(--m-ap)); }', 'flex: 0 1 auto; }'],
  ['CI-1 XP loses its label at a high Level', 'src/styles/iron-character.css', ':is(.ic-over .ik-row, .ik-row:has(> b > .ic-from)) {', '.ik-row:has(> b > .ic-from) {'],
  ['CI-1 a tab paints another tab\'s columns', DIR + 'iron.js', "else patch(pane, ctx, sc, book);", 'else patch(root, ctx, sc, book);'],
  ['CI-2 a knock-out in the Tower counts as a death', DIR + 'iron-facts.js', ' - runFallsOf(cs)', ''],
  ['CI-2 the event is added to Skill XP', DIR + 'iron-facts.js', "kind: 'level', name: w.name", "kind: 'skill', name: w.name"],
  ['CI-2 a skill card leaves out what the skill does on a hunt', DIR + 'iron-overview.js', 'if (s.worth) rows.push(', 'if (false) rows.push('],
  ['CI-2 a skill the weapon does not use says it raises damage', 'src/shell/skill-worth.js', '.damageSkill !== skill)', '.damageSkill === null)'],
  ['CI-2 an unread sheet stands in for the engine', DIR + 'iron-overview.js', "stamina: () => (!st ? ''", "stamina: () => (!st ? IK.row(t('sheet.stamina'), '0h')"],
  ['CI-2 the Bestiary counts what the Book has no page for', 'src/shell/windows/hunt-log.js', 'MET = MET || Object.keys(MONSTERS).filter(isMet);', 'MET = MET || Object.keys(MONSTERS);'],
  ['CI-9 worn +skill counts toward an unlock', DIR + 'iron-facts.js', 'nextSkillUnlock(id, s.level, equipment)', 'nextSkillUnlock(id, s.level + 5, equipment)'],
  ['CI-9 parts are shown that the server does not back', 'src/shell/stat-parts.js', 'maxHpFor(hero.level, weights.heavy) === sheet.hpMax', 'true'],
  ['CI-2 Critical Chance leaves out the Talents', DIR + 'iron-overview.js', 'Math.round((gear + (talents || 0)) * 10)', 'Math.round(gear * 10)'],
  ['CI-9 the skill row leaves the items out', DIR + 'iron-overview.js', "(n ? added(whole(n)) : '')", "''"],
  ['CI-10 the Fighting Style moves nothing', 'src/shell/hit-numbers.js', 'mult: (pm * style) / 1000', 'mult: pm'],
  ['CI-10 the ability cards say a share in town', 'src/shell/hit-numbers.js', 'if (!hero || !base ||', 'if (true || !base ||'],
  ['CI-10 more of the skill hits for less', DIR + 'iron-hits.js', 'hero.levels[u.skill] + n, hero)', 'hero.levels[u.skill] - n, hero)'],
  ['CI-3 the Damage card leaves the halls out', DIR + 'iron-overview.js', "[[t('character.damage_halls'), dealt(c.damageHalls)]]", '[]'],
  ['CI-3 the cards never open', DIR + 'iron.js', "if (POINTS.includes(ev.type)) { onPointer(ctx, root, ev); return false; }", "if (POINTS.includes(ev.type)) return false;"],
  ['CI-3 the keyboard opens no card', DIR + 'iron.js', "['mouseover', 'mouseout', 'focusin', 'focusout']", "['mouseover', 'mouseout']"],
  ['CI-3 a face shows no hero', DIR + 'iron.js', "ctx.goTo(slot, 'character');", ''],
  ['CI-4 a title\'s price reads as what it pays', DIR + 'iron-titles.js', "'<small>' + esc(t('character.cost')) + '</small> ' + ", ''],
  ['CI-4 the titles held stand where the server sent them', DIR + 'iron-titles.js', '.slice().sort((a, b) => Number(b.held) - Number(a.held))', ''],
  ['CI-4 a Slayer title is put on in small letters', DIR + 'titles.js', "r.words.replace(/^the /, '')", 'r.words'],
  ['CI-4 Change Faction sends at once', DIR + 'iron-faction.js', "act: 'fx-swap', off", "act: 'fx-confirm', off"],
  ['CI-4 the Dye Cost is made up here', DIR + 'iron-outfit.js', "t('sheet.asking_the_price') : gold(sc.price)", "t('sheet.asking_the_price') : gold(100)"],
  ['CI-8 the free rename is shown at the full price', DIR + 'iron-rename.js', "price: q.free ? t('roster.price_free') : gold(q.price)", 'price: gold(q.fullPrice)'],
  ['CI-8 opening the panel renames', DIR + 'iron-rename.js', "    sc.ren = q ? { pending: false, msg: '' } : null;", "    sc.ren = q ? { pending: false, msg: '' } : null; cs.renameHero('Wrenna Vale', q.price);"],
  ['CI-8 a hunt leaves the field to fill', DIR + 'iron-rename.js', "prop(el, 'hidden', hunting);", "prop(el, 'hidden', false);"],
  ['CI-4 the root swallows View Talents', DIR + 'iron.js', "if (opens) {", 'if (false) {'],
  ['CI-5 the new window is drawn for everyone', DIR + 'index.js', "if (uiIron(ctx.doc)) return '<div class=\"ic\"", "if (true) return '<div class=\"ic\""],
  ['CI-1 Equip Outfit scrolls away', 'src/styles/iron-character.css', 'position: sticky; bottom: 0; padding-bottom', 'padding-bottom'],
  ['CI-6 a new hero stands in an outfit it does not wear', DIR + 'iron-outfit.js', 'worn === id ?', 'o.worn === id ?'],
  ['CI-7 an empty stable is shown', DIR + 'iron-outfit.js', "prop(box, 'hidden', !lines.length);\n  if (!lines.length) return;", "prop(box, 'hidden', false);\n  if (!lines.length) return;"],
  ['CI-7 Unequip is under the fold on a small screen', 'src/styles/iron-character.css', '.ic-doll { height: calc(50 * var(--m-ap)); }', '.ic-doll { height: calc(126 * var(--m-ap)); }'],
  ['CI-7 the open card outlives the press', DIR + 'iron-outfit.js', "if (ev.type === 'click' && action === 'mount-do') hideTip(ctx.doc);", ''],
  ['CI-7 Unequip does nothing', DIR + 'iron-outfit.js', "if (ev.type === 'click' && actMount(ctx, action, el, repaint, sc)) return true;", "if (ev.type === 'click' && el.dataset.mount && actMount(ctx, action, el, repaint, sc)) return true;"],
  ['CI-7 the equipped mount is not marked', DIR + 'iron-outfit.js', "cls(b, 'is-sel', l.on);", ''],
  ['CI-11 a glow is only seen after the Buy', 'src/shell/windows/character/glow-body.js', 'sc.over !== undefined ? sc.over : w.shown', 'w.shown'],
  ['CI-6 the Faction tab shows with no faction', DIR + 'iron.js', "prop(b, 'hidden', id === 'faction' && !side);", ''],
];

const G = { guard: 'tests/character-iron.mjs', green: 'every tab fits at both sizes, in town and in a hunt; its numbers are the server\'s; cards, faces and presses do one thing each; the switch off is today\'s window',
  pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
(process.argv.includes('--mutate') ? mutate(G) : plain(G)).then((code) => process.exit(code));
