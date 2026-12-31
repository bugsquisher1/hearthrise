#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/return-band.mjs — THE HUNT REPORT OF A RETURN SAYS WHAT CAME IN SINCE THE LAST VISIT, AND WHAT IS NEXT (src/shell/windows/report-back.js;
// played 2026-12-29: one hour away from an eleven-hour hunt read as the eleven hours).
//
//   RB-1  the party's sums: XP, coins, Supply Cost and Levels added, a party's kills never; no figure for gold the server did not send
//   RB-2  nothing where the header says it already (the whole hunt ran while away), where a hero's part is missing, where the heroes were away for different times, for a job
//   RB-3  the next Level: the hero with the least time left; one without a rate has all of them read by XP; the name only where Levels differ
//   RB-5  the next ground's label holds its Level, once
//   RB-6  a Rare open during a hunt: under 930 px the heroes stand small, so its last Trait is over the foot
//   RB-10 the ground to move on to is said once, in the foot, and opens Hunts there
//   RB-11 what the Shop sells the party now stands among the goals, at the sum its own button takes, and opens the Shop
//   RB-4  drawn on a return to a running hunt, in English, Portuguese and Polish, on a computer, a small laptop and a phone: every word whole, inside the
//         window, 12 px or more; its links open their windows; a report opened with no absence has none of it
// Exit: 0 green · 1 a rule failed · 2 harness error.
//   RB-12 with nothing new to show the report stands still, its scrollbar drawn as a player's is, at every window height and at every height of what it holds
// ci-step: in-page-70 | The Hunt Report of a return - since the last visit, and what is next
// ci-run: node tests/return-band.mjs
// ci-run: node tools/mutant-gate.mjs node tests/return-band.mjs --mutate
// mutant-anchors: src/shell/windows/report-back.js src/shell/windows/report-side.js src/styles/report.css
// ════════════════════════════════════════════════════════════════════════
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { wait, openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { ROOT, planted } from './_pure-guard.mjs';

const HOUR = 3600000, SID = '5d1c0f2e-0000-4000-8000-000000000001', NOW = 1760702400000, HS = '[data-hs-win="hunt-summary"] ';
const line = (slot, facts = {}, over = {}) => ({ slot, kind: 'away', session: SID, at: NOW - HOUR, ...over, facts: { gone: HOUR, xp: 1000, lvFrom: 17, lvTo: 18, looted: 500, paid: 120, kills: 40, ...facts } });

async function pure(base = ROOT) {
  const fails = [], { sinceOf, levelGoal, placeLine, rewardGoal, abilityGoal, shopGoal, talentGoal } = await import(pathToFileURL(join(base, 'src/shell/windows/report-back.js')).href);
  const is = (id, got, want) => { if (JSON.stringify(got) !== JSON.stringify(want)) fails.push(id + ' reads ' + JSON.stringify(got) + ', not ' + JSON.stringify(want)); };
  const two = [line(0), line(1, { xp: 1200, kills: 43, lvFrom: 18 })], of = (lines, ms = 11 * HOUR) => sinceOf({ lines, ms });
  is('RB-1 two heroes', of(two), { xp: 2200, levels: 1, coins: 1000, paid: 240, kills: 43 });
  is('RB-1 gold the server did not send', of([line(0), line(1, { looted: undefined, paid: undefined, gold: null })]), { xp: 2000, levels: 2, coins: null, paid: null, kills: 40 });
  is('RB-2 the whole hunt ran while away', of(two, HOUR + 60000), null);
  is('RB-2 a hero without its line', of([line(0), undefined]), null);
  is('RB-2 two absences', of([line(0), line(1, { gone: 3 * HOUR })]), null);
  is('RB-2 a job', of([line(0, {}, { work: true })]), null);
  is('RB-2 a training session took over', of([line(0, { tookOver: true })]), null);
  const a = { name: 'Edda', level: 17, ms: 2 * HOUR, xp: 100 }, b = { name: 'Bram', level: 18, ms: HOUR, xp: 900 };
  is('RB-3 the least time left', levelGoal([a, b]), { ...b, alike: false });
  is('RB-3 one without a rate', levelGoal([a, { ...b, ms: null }]), { ...a, ms: null, alike: false });
  is('RB-3 one Level', levelGoal([a, { ...a, name: 'Cole' }]).alike, true);
  is('RB-3 nobody', levelGoal([]), null);
  try {
  is('RB-5 a ground says its Level once', placeLine({ ground: true, name: 'Greenfire Smelter', level: 36, hunt: null }).slice(1, 4), ['New at Level 36', 'Greenfire Smelter', '']);
  const tower = placeLine({ ground: false, name: 'The Tower', level: 40, hunt: null }).slice(1, 4).join(' ');
  if (!/40/.test(tower) || /[{}]/.test(tower)) fails.push('RB-5 the Tower reads ' + tower);
  } catch (e) { fails.push('RB-5 ' + e.message); }
  /* RB-7: the rewards a night's quests earned stand among the goals (played 2026-12-30: an iron weapon waited unsaid through a whole return) */
  const steps = ['mill_cellar', 'bar', 'sewer', 'talents', 'task', 'meal', 'gear', 'again'], withQuests = (...open) => ({ slot: 0, status: 'open', record: { residue: {} }, read: (k) => ({ quests: { claimed: steps, open: open.map(([id, done]) => ({ id, done, gives: [{ slot: 0, item: 'iron_sword', qty: 1 }] })) }, level: { xp: 1, level: 12, into: 0, need: 100 } })[k] || null });
  is('RB-7 one reward', (rewardGoal(withQuests(['iron', true], ['fish', false])) || []).slice(0, 4), ['quests', 'Quests', '1 Reward Ready', '']);
  is('RB-7 two rewards', (rewardGoal(withQuests(['iron', true], ['fish', true])) || [])[2], '2 Rewards Ready');
  is('RB-7 none', rewardGoal(withQuests(['fish', false])), null);
  const back = readFileSync(join(base, 'src/shell/windows/report-back.js'), 'utf8'), foot = readFileSync(join(base, 'src/shell/windows/report-foot.js'), 'utf8');
  is('RB-7 on the report', /next = \[goal [^\n]*\n\s*rewardGoal\(cs\), way /.test(back), true);
  /* RB-9: abilities the hero has and uses in no slot stand among the goals, and an empty board gives them its place */
  const slots = (held) => held.map((id) => ({ action: { type: 'ability', id }, enabled: true, conditions: [] })), BARS = (held) => ({ preset: 0, role: 'mage', discipline: 'destruction', slots: Array.from({ length: 20 }, (_, i) => slots(held)[i] || { empty: true }) });
  const mage = (slot, name, held, seen = []) => ({ slot, status: 'open', record: { residue: { abilitySeen: seen } }, read: (k) => (k === 'name' ? name : k === 'hunt_settings' ? BARS(held) : k === 'skills' ? { magic: { xp: 1, level: 16 } } : null) }), caster = (...held) => mage(0, 'Edda', held);
  is('RB-9 two waiting', (abilityGoal(caster('arcane_barrier', 'fireball')) || []).slice(0, 3), ['bar', 'Available Abilities', '2']);
  is('RB-9 none waiting', abilityGoal(caster('arcane_barrier', 'fireball', 'frost_lance', 'living_flame')), null);
  /* RB-15: every hero's, and whose (played 2026-12-31: three of four went on a second hunt with an ability in no slot, and the report counted the one on screen) */
  const { aimHero, newAbilitiesOf } = await import(pathToFileURL(join(base, 'src/shell/hero-todo.js')).href);
  const ALL = ['arcane_barrier', 'fireball', 'frost_lance', 'living_flame'], four = [mage(0, 'Edda', ALL), mage(1, 'Bram', ALL.slice(0, 2)), mage(2, 'Cole', ALL.slice(0, 3)), mage(3, 'Dora', ALL.slice(0, 3), newAbilitiesOf(mage(3, 'Dora', ALL.slice(0, 3))))];
  const theirs = abilityGoal(four[0], four) || [];
  is('RB-15 the party\'s, by name', theirs.slice(1, 4), ['Available Abilities', '3', 'Bram and Cole']);
  is('RB-15 a press opens the first who has one', theirs[5] && theirs[5].cs.slot, 1);
  is('RB-15 the hero on screen before the others', ((abilityGoal(four[2], four) || [])[5] || { cs: {} }).cs.slot, 2);
  is('RB-15 one left off on purpose is not said again', abilityGoal(four[3]), null);
  const at = {};
  aimHero({ setAttribute: (k, v) => { at[k] = v; }, getAttribute: (k) => at[k] ?? null, removeAttribute: (k) => { delete at[k]; } }, four[1], 'ability');
  is('RB-15 the button is the hero card\'s own press', at, { 'data-app': 'open-hero', 'data-slot': '1', 'data-win': 'configure-action' });
  is('RB-15 on the report', /up = \[shopGoal\(cs, heroes\), abilityGoal\(cs, heroes\), talentGoal\(cs, heroes\)\]/.test(back) && /aimHero\(v, f\[5\]\.cs, f\[5\]\.id\); v\.onclick = \(\) => pressTodo\(v\)/.test(back), true);
  /* RB-14: what the Shop sells the party now stands among the goals at the sum its one button takes, and nothing it can't pay for (played 2026-12-31: a party back
     at Level 17 in Bronze, with the gold for every Iron weapon, was told of none) */
  const offers = ['iron_sword', 'copper_ring', 'leather_gloves'].map((item, i) => ({ offer: 'equip.' + item, item, kind: 'gear', price: [21000, 180, 120][i] }));
  const rich = (slot, purse) => ({ slot, status: 'open', record: { residue: {} }, read: (k) => ({ name: 'Edda' + slot, inventory: {}, equipment: { weapon: 'bronze_sword' }, skills: Object.fromEntries(['defense', 'melee', 'ranged', 'magic'].map((x) => [x, { level: 17, xp: 0 }])), level: { xp: 1, level: 17, into: 0, need: 100 },
    shop: { offers, bids: {} }, bag_rules: { locked: [], loot: {} }, wallet: { gold: purse }, gold: purse, state: { bank_cap: 40, gold: purse, name: 'Edda' + slot } })[k] });
  const party = (purse) => [rich(0, purse), rich(1, purse)], { outfitPlan, outfitHeroes } = await import(pathToFileURL(join(base, 'src/shell/party-outfit.js')).href), { gold } = await import(pathToFileURL(join(base, 'src/render/format.js')).href);
  const lot = party(90000), sum = outfitPlan(outfitHeroes(lot[0], lot), 90000), said = shopGoal ? shopGoal(lot[0], lot) : null;
  is('RB-14 the Shop holds upgrades (CONTROL)', !!sum && sum.total > 42000, true);
  is('RB-14 the Shop\'s own sum', said && said.slice(0, 3), ['shop', 'Shop', gold(sum ? sum.total : 0)]);
  is('RB-14 it opens the Shop', said && said[4], { win: 'shop', tab: null, find: null });
  is('RB-14 nothing the purse can\'t pay for', shopGoal ? shopGoal(party(510)[0], party(510)) : 'none', null);
  is('RB-14 a tier up is said to a rich party too (the coordinator, 2026-12-31: a cheap piece can be a big gain)', (shopGoal(party(2000000)[0], party(2000000)) || [])[2], gold(outfitPlan(outfitHeroes(party(2000000)[0], party(2000000)), 2000000).total));
  const { clearGain } = await import(pathToFileURL(join(base, 'src/shell/next-buy.js')).href);
  is('RB-14 what a clear gain is', [['iron_sword', 'bronze_sword'], ['iron_sword_fine', 'iron_sword'], ['copper_ring', null], ['iron_sword', 'iron_sword_fine'], ['iron_gauntlets', 'leather_gloves']].map(([id, replaces]) => clearGain({ id, replaces })), [true, false, true, false, true]);
  /* RB-13: what the sum buys is what Equip Upgrades would put on from the bag: each hero's own weapon and armor type, with every plain piece of its Level on sale */
  const { ITEMS } = await import(pathToFileURL(join(base, 'src/data/items.js')).href), { upgradeOf } = await import(pathToFileURL(join(base, 'src/shell/widgets/upgrade-line.js')).href);
  const { STARTER_SETS: PRACTICE } = await import(pathToFileURL(join(base, 'src/data/start-kit.js')).href), { fitsLevel } = await import(pathToFileURL(join(base, 'src/shell/next-buy.js')).href);
  const wares = Object.entries(ITEMS).filter(([id, x]) => /^(bronze|iron|leather|hide|cloth|linen|copper|oak|maple|ash)_|^longbow$/.test(id) && !/_(fine|true|heavy)$/.test(id) && x.slot && (x.reqLv || 1) <= 17).map(([id]) => id), types = new Set();
  for (const [, [weapon]] of Object.entries(PRACTICE)) {
    const wears = (bag) => { const h = rich(0, 9e6), read = h.read; h.read = (k) => (k === 'equipment' ? { weapon } : k === 'inventory' ? bag : k === 'shop' ? { offers: wares.map((item) => ({ offer: 'equip.' + item, item, kind: 'gear', price: 100 })), bids: {} } : read(k)); return h; };
    const row = (list) => Object.fromEntries(list.map((x) => [x.slot, x.id]).sort()), sold = row(outfitHeroes(wears({}), [])[0].picks), worn = row(upgradeOf(wears(Object.fromEntries(wares.map((id) => [id, 2])))).picks.filter((x) => fitsLevel(ITEMS[x.id], 17)));
    is('RB-13 ' + weapon, sold, worn); types.add(sold.weapon);
    if (process.argv.includes('--say')) console.log(weapon, JSON.stringify(sold));
  }
  is('RB-13 heroes of different weapons are sold different ones (CONTROL)', types.size > 2, true);
  is('RB-10 nor beside the foot\'s own button to it', /way \|\| foot \|\| \(cur\.live/.test(back) && /foot: !!town && town\.primary === 'ground'/.test(readFileSync(join(base, 'src/shell/windows/report-side.js'), 'utf8')), true);
  /* RB-11: Talent Points the player places by hand stand among the goals and open Talents (new player review 2026-12-30: seven waited unsaid through a whole return) */
  const points = (auto) => ({ slot: 0, status: 'open', record: { residue: {} }, read: (k) => (k === 'talents' ? { live: true, level: 9, auto, hand: 'shield', points: {}, weapons: auto ? { shield: { follow: 'gatehouse', steps: { gatehouse: 1 } } } : {}, hearth: {} } : null) });
  const placed = talentGoal(points(false)) || [];
  is('RB-11 by hand', [placed[0], placed[1], Number(placed[2]) > 0, (placed[5] || {}).id], ['talents', 'Talent Points', true, 'talents']);
  is('RB-11 by itself', talentGoal(points(true)), null);
  /* RB-10: a hunt still on names the ground to move on to once, in the foot, where it opens Hunts (played in Portuguese and Polish 2026-12-30: said twice, it took the
     goals a second line and an open Rare's comparison ran under the buttons at 1366x768) */
  is('RB-10 the goals leave the next ground to the foot', /\(cur\.live && outgrownNow\(cs\)\) \? null : placeGoal/.test(back) && /attr\(door, 'data-hs-goto', next \? gotoKey/.test(foot), true);
  /* RB-8: the way on, said a moment later, never moves Return to Town and Hunt Again from under the pointer: it stands left of both */
  is('RB-8 the foot\'s order', foot.indexOf('again.before(goOn)') > 0 && foot.indexOf('again.before(goOn)') < foot.indexOf('again.before(make(gearPress())'), true);
  const { heroesSmall } = await import(pathToFileURL(join(base, 'src/shell/windows/report-stage.js')).href);
  is('RB-6 the heroes stand small', [[900, 'hunt'], [900, 'town'], [768, 'town'], [768, false], [640, false], [940, 'hunt'], [768, 'back'], [900, 'back'], [900, 'up'], [940, 'up']].map((x) => heroesSmall(...x)), [true, false, true, false, true, false, true, false, true, false]);
  is('RB-6 Hero Upgrades under Next Goals takes its line from the figures (Damage Taken lost its number at 1600x900, played 2026-12-31)', /rb-up:not\(\[hidden\]\)'\) \? 'up' : 'back'/.test(readFileSync(join(base, 'src/shell/windows/report-stage.js'), 'utf8')), true);
  is('RB-6 so does the next ground (Damage Dealt was cut in half there, too)', /wait\.length > 0 \|\| on2\.next \|\|/.test(readFileSync(join(base, 'src/shell/windows/report-stage.js'), 'utf8')), true);
  is('RB-6 a climb\'s floor counts as a line over them (Net Profit was cut in half at 1536x730, played 2026-12-30)', /querySelector\('[^']*\.re-top:not\(\[hidden\], \[data-kind="train"\]\)'\)[^;]*'back'/.test(readFileSync(join(base, 'src/shell/windows/report-stage.js'), 'utf8')), true);
  return fails;
}

const away = (gone) => ({ oneHero: true, shippedFonts: true, mutateEnv: (e) => {
  delete e.party; delete e.watched;
  Object.assign(e.hunt_analyzer.hero, { coins: 2996, waste: 768 });
  e.hunt_analyzer.hunt_ms = 11 * HOUR; e.hunt_analyzer.wall_ms = 11 * HOUR;
  e.tally = { held: [], paid_today: 0, per_day: 5, held_max: 2, weight: 'medium', order: [], recent: [] };
  e.pieces = { pieces: [['a', NOW - HOUR / 2], ['b', NOW - HOUR * 5]].map(([k, at]) => ({ id: k.repeat(8) + '-0000-4000-8000-000000000000', rarity: 'rare', unopened: true, found_by: 0, session: SID, at_ms: at })), sell_left: 60, give_left: 5, auto_open: false };
}, residue: gone ? { awaySeen: { s: SID, h: 'mill_cellar', at: NOW - gone, lv: 5, xp: 12000, gold: 0, sp: 0, kills: 0 } } : {} });
const WORDS = { en: ['Since Last Visit', 'Next Goals', 'Rares Found'], 'pt-BR': ['Desde a Última Visita', 'Próximas Metas', 'Raros Encontrados'], 'pl-PL': ['Od ostatniej wizyty', 'Następne cele', 'Rzadkie przedmioty'] };

async function drawnRule({ fails, open, shot }) {
  for (const [lang, sizes] of [['en', [[1440, 900], [1366, 641]]], ['pt-BR', [[1366, 641], [1024, 768]]], ['pl-PL', [[1366, 641]]], ['pt-BR', [[844, 390]]], ['pl-PL', [[390, 844]]]]) {
    const phone = sizes[0][0] < 900, at = away(HOUR);
    const o = await open({ viewport: { width: sizes[0][0], height: sizes[0][1] }, touch: phone, ...at, before: (pg) => pg.addInitScript((l) => { localStorage.setItem('hr-ui-skin', 'iron'); if (matchMedia('(pointer: coarse)').matches) localStorage.setItem('hr-phone-look', 'new'); if (l !== 'en') localStorage.setItem('hr.lang', l + '@1'); }, lang) });
    if (!o.up || !(await wait(o.page, (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, HS + '.rp-back', 12000))) { fails.push('RB-4 ' + lang + ': a return has no band: ' + (await o.page.$eval(HS.trim(), (e) => e.innerText.replace(/\s+/g, ' ').slice(0, 300)).catch(() => 'no report')) + ' ' + o.errors.slice(0, 1)); await o.ctx.close(); continue; }
    for (const [width, height] of sizes) {
      await o.page.setViewportSize({ width, height }); await o.page.waitForTimeout(phone ? 700 : 400);
      const r = await o.page.evaluate((w) => {
        const el = document.querySelector(w + '.rp-back'), win = el.getBoundingClientRect(), leaves = [...el.querySelectorAll('h4, dt, dd > *, dd.rp-sub')].filter((e) => e.textContent && e.getClientRects().length), range = document.createRange();
        const cut = leaves.filter((e) => { range.selectNodeContents(e); const x = range.getBoundingClientRect(); return x.left < win.left - 1 || x.right > win.right + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'; }).map((e) => e.textContent);
        return { text: el.innerText.replace(/\s+/g, ' '), cut, small: leaves.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12).map((e) => e.textContent), tall: Math.round(el.getBoundingClientRect().height), keys: [...el.querySelectorAll('[data-k]')].map((e) => e.getAttribute('data-k')).join() };
      }, HS);
      const where = 'RB-4 ' + lang + ' ' + width + 'x' + height;
      if (process.argv.includes('--say')) console.log(where, JSON.stringify(r));
      for (const x of WORDS[lang]) if (!r.text.includes(x)) fails.push(where + ' leaves out ' + x + ': ' + r.text);
      if (!r.keys.startsWith('xp,gold,') || !/rares,level/.test(r.keys) || !r.keys.endsWith('task')) fails.push(where + ' has ' + r.keys);
      if (r.cut.length || r.small.length) fails.push(where + ' cuts or shrinks ' + [...r.cut, ...r.small].join(' | '));
      if (width >= 1024 && r.tall > 130) fails.push(where + ' is ' + r.tall + ' px tall');
      await shot(o.page, 'return-band-' + lang + '-' + width);
    }
    if (lang === 'en') {
      const rare = await o.page.textContent(HS + '.rp-back [data-k="rares"] dd');
      if (rare !== '1') fails.push('RB-4 Rares Found counts ' + rare + ', and one of the two was found before the last visit');
      const small = await o.page.evaluate((q) => { const row = document.querySelector(q), r = row.firstElementChild.getBoundingClientRect(); return !document.elementFromPoint(r.left + 3, r.top + r.height / 2)?.closest('.rb-go'); }, HS + '.rp-back [data-k="task"]');
      if (small) fails.push('RB-4 a goal\'s label takes no press: a count alone is 7 px wide');
      await o.page.click(HS + '.rp-back [data-k="task"] .rb-go');
      if (!(await wait(o.page, () => !!document.querySelector('[data-hs-win="tally"]'), null, 5000))) fails.push('RB-4 Task Board opens nothing');
    }
    if (o.errors.length) fails.push('RB-4 console errors: ' + o.errors.slice(0, 2).join(' | '));
    await o.ctx.close();
  }
  const o = await open({ viewport: { width: 1366, height: 768 }, ...away(0), before: (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')) });
  await o.page.waitForTimeout(800);
  if (!(await o.page.$(HS))) await openWin(o.page, 'l', 'hunt-summary');
  if (!(await wait(o.page, (q) => !!document.querySelector(q), HS + '.rp-back', 8000))) fails.push('RB-4 CONTROL: no report without an absence');
  else if (await o.page.isVisible(HS + '.rp-back')) fails.push('RB-4 a report with no absence says ' + (await o.page.innerText(HS + '.rp-back')));
  if (o.errors.length) fails.push('RB-4 console errors with no absence: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

/* RB-12 THE REPORT STANDS STILL (Tyler's clip, 2026-12-31: it jumped five times a second, for ever). Its scrollbar took 10 px from the ground's name, which stepped a size down; the report
   was then short enough for no scrollbar, the name grew back, and round again. The name's column is set to just hold it, as four long figures beside it do, and the report grown
   2 px at a time through the height where its scrollbar comes. */
async function stillRule({ fails, open }) {
  const o = await open({ viewport: { width: 1654, height: 898 }, bars: true, shippedFonts: true, ...away(HOUR), before: (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')) });
  await o.page.waitForTimeout(800);
  if (!(await o.page.$(HS))) await openWin(o.page, 'l', 'hunt-summary');
  if (!(await wait(o.page, (q) => { const e = document.querySelector(q); return !!e && e.getClientRects().length > 0; }, HS + '.rp-back', 12000))) { fails.push('RB-12 CONTROL: no report'); await o.ctx.close(); return; }
  const moves = (settle) => o.page.evaluate(async ([q, ms]) => {
    const box = document.querySelector(q.trim()), body = box.querySelector('.hs-win-body'), title = box.querySelector('.hsum-title'), seen = [];
    await new Promise((k) => setTimeout(k, ms));
    for (const end = performance.now() + 900; performance.now() < end;) { await new Promise((k) => requestAnimationFrame(k)); const s = [box.offsetHeight, body.clientWidth, title.className].join(' '); if (seen[seen.length - 1] !== s) seen.push(s); }
    return { seen, over: body.scrollHeight - body.clientHeight, gutter: body.offsetWidth - body.clientWidth };
  }, [HS, settle]);
  for (let height = 640; height <= 1000; height += 40) {
    await o.page.setViewportSize({ width: 1654, height });
    const r = await moves(700);
    if (r.seen.length > 1) fails.push('RB-12 at 1654x' + height + ' the report keeps moving: ' + r.seen.slice(0, 4).join(', '));
  }
  await o.page.setViewportSize({ width: 1654, height: 1080 }); await o.page.waitForTimeout(700);   // room for it to grow
  const start = await o.page.evaluate(async (q) => {
    const box = document.querySelector(q.trim()), title = box.querySelector('.hsum-title'), place = title.closest('.rp-place'), pad = document.createElement('i'), gap = document.createElement('div'), r = document.createRange();
    place.style.minWidth = '0'; place.style.flex = '1 1 0'; pad.className = 'zz-pad'; pad.style.cssText = 'display:block;flex:none;width:0'; place.after(pad);
    gap.className = 'zz-gap'; gap.style.flex = 'none'; box.querySelector('.rr').append(gap);
    await new Promise((k) => setTimeout(k, 100));
    r.selectNodeContents(title); pad.style.width = title.clientWidth - Math.ceil(r.getBoundingClientRect().width) - 4 + 'px';
    dispatchEvent(new Event('resize')); await new Promise((k) => setTimeout(k, 500));
    return Math.max(0, parseFloat(box.style.getPropertyValue('--hs-most')) - box.offsetHeight - 6 || 0);
  }, HS);
  let bar = 0;
  for (let more = start; more <= start + 20; more += 2) {
    await o.page.evaluate(([q, h]) => { document.querySelector(q + '.zz-gap').style.height = h + 'px'; dispatchEvent(new Event('resize')); }, [HS, more]);
    const r = await moves(500);
    if (r.over > 1) bar++;
    if (r.seen.length > 1) { fails.push('RB-12 with ' + more + ' px more in it the report keeps moving: ' + r.seen.slice(0, 4).join(', ')); break; }
  }
  if (!bar && !fails.length) fails.push('RB-12 CONTROL: its scrollbar never came, from ' + start + ' px');
  if (o.errors.length) fails.push('RB-12 console errors: ' + o.errors.slice(0, 2).join(' | '));
  await o.ctx.close();
}

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, () => pure(), async (k) => { if (k.runs('RB-4', 'RB-6', 'RB-8')) await drawnRule(k); if (k.runs('RB-12')) await stillRule(k); });
const BACK = 'src/shell/windows/report-back.js';
const MUTANTS = [
  ['RB-1 a party\'s kills are added up', BACK, 'Math.max(0, ...f.map((x) => x.kills || 0))', 'sum((x) => x.kills || 0)'],
  ['RB-2 the whole hunt is said twice', BACK, ' || ms - Math.max(...gone) < AWAY_MIN_MS', ''],
  ['RB-2 one hero\'s part stands for the party\'s', BACK, 'if (!lines.length || lines.some((a) => !a ||', 'lines = lines.filter(Boolean); if (!lines.length || lines.some((a) => !a ||'],
  ['RB-3 a hero with no rate counts as due now', BACK, 'list.every((x) => x.ms !== null)', 'true'],
  ['RB-5 the label waits for a Level nobody gives it', BACK, "t('early.nu_ground', { level: n.level })", "t('early.nu_ground')"],
  ['RB-7 the rewards are said with none to claim', BACK, "return count ? ['quests'", "return true ? ['quests'"],
  ['RB-7 the goals leave the rewards out', BACK, '        rewardGoal(cs), way', '        way'],
  ['RB-14 the report names another sum than the Shop', BACK, 'gold(plan.total)', 'gold(plan.left)'],
  ['RB-14 pieces no better than the worn ones are a goal', 'src/shell/next-buy.js', '|| tierOf(ITEMS[p.id]) > tierOf', '|| tierOf(ITEMS[p.id]) >= tierOf'],
  ['RB-14 a cheap gain is weighed against the purse', BACK, 'if (!plan || !plan', 'if (!plan || plan.total * 20 < goldOf(cs) || !plan'],
  ['RB-14 the Shop\'s upgrades go unsaid', BACK, 'up = [shopGoal(cs, heroes), ', 'up = ['],
  ['RB-10 the next ground is said beside the foot\'s button', BACK, 'way || foot || (cur.live', 'way || (cur.live'],
  ['RB-9 abilities in use count as waiting', 'src/shell/hero-todo.js', 'groupOffers(plan.groups, set.slots, set.discipline', 'groupOffers(plan.groups, [], set.discipline'],
  ['RB-15 the hero on screen alone is counted', BACK, ', abilityGoal(cs, heroes),', ', abilityGoal(cs),'],
  ['RB-15 the press opens the hero on screen', BACK, '{ cs: own[0].o, id }', '{ cs, id }'],
  ['RB-13 a hero is sold what its weapon has no use for', 'src/shell/next-buy.js', '    prefer: o.prefer, chosen: o.chosen });', "    prefer: 'heavy', chosen: 'heavy' });"],
  ['RB-10 the next ground is said twice', BACK, 'way || foot || (cur.live && outgrownNow(cs)) ?', 'way ?'],
  ['RB-11 points are said with none waiting', 'src/session/talent-sections.js', '(tl.auto && buildOf(tl, tl.hand).follow) ? 0', 'false ? 0'],
  ['RB-8 the way on pushes Return to Town along', 'src/shell/windows/report-foot.js', 'again.before(goOn)', 'again.after(goOn)'],
  ['RB-6 a hunt has the room of the town', 'src/shell/windows/report-stage.js', 'OPEN_SHORT_PX[under] || SHORT_PX', 'SHORT_PX'],
  ['RB-6 a third line pushes the numbers under the foot', 'src/shell/windows/report-stage.js', 'back: 800, up: 930', 'back: 800, up: 800'],
  ['RB-6 under the next ground the heroes stand tall', 'src/shell/windows/report-stage.js', 'wait.length > 0 || on2.next ||', 'wait.length > 0 ||'],
  ['RB-6 a climb\'s heroes stand tall on a small laptop', 'src/shell/windows/report-stage.js', ', .re-top:not([hidden], [data-kind="train"])', ''],
  ['RB-4 every Rare of the hunt is counted', BACK, 'p.foundBy === a.slot && p.atMs > a.at', 'p.foundBy === a.slot'],
  ['RB-4 every report has the band', BACK, 'const on = !!ret && !!cur', 'const on = !!cur'],
  ['RB-4 the band is never painted', 'src/shell/windows/report-side.js', "patchBack(q('.rp-back'), ctx, { ret, cur, cards, heroes, first, way, foot: !!town && town.primary === 'ground' });", ''],
  ['RB-12 the scrollbar takes the room of the ground\'s name', 'src/styles/report.css', 'margin-right: calc(var(--m-ap) - 10px); padding-right: calc(4 * var(--m-ap)); scrollbar-gutter: stable; }', '}'],
  ['RB-4 a long language runs out of the window', 'src/styles/report.css', '.rp-back dl { display: flex; flex-wrap: wrap;', '.rp-back dl { display: flex; width: max-content;'],
];
const g = { guard: 'tests/return-band.mjs', green: 'a return says what came in since the last visit and what is next, in three languages and on every size', pure: () => pure(), checks, mutants: MUTANTS, companion: {}, judges: { 'RB-13': (over) => planted(over, pure), 'RB-14': (over) => planted(over, pure), 'RB-15': (over) => planted(over, pure), 'RB-1': (over) => planted(over, pure), 'RB-2': (over) => planted(over, pure), 'RB-3': (over) => planted(over, pure), 'RB-5': (over) => planted(over, pure), 'RB-6': (over) => planted(over, pure), 'RB-7': (over) => planted(over, pure), 'RB-8': (over) => planted(over, pure), 'RB-10': (over) => planted(over, pure), 'RB-9': (over) => planted(over, pure) } };
(process.argv.includes('--mutate') ? mutate(g) : plain(g)).then((code) => process.exit(code));
