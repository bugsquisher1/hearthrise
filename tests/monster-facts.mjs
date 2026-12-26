#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/monster-facts.mjs — A MONSTER'S PAGE SAYS WHAT ITS DATA ROW SAYS, IN A REAL CHROMIUM (lane/b-monster-facts).
//
//   node tests/monster-facts.mjs            the rules
//   node tests/monster-facts.mjs --mutate   every planted defect must turn a NAMED rule RED (stopping at the first); a throw, a plant
//                                           that does not parse or a line with no MF id is HARNESS, never a catch (tests/_mutant-verdict.mjs)
//   node tests/monster-facts.mjs --shots <dir>   also write the desktop and phone screenshots
//
// mutant-anchors: src/shell/monster-facts.js src/shell/windows/monster.js src/shell/windows/hunt-detail.js src/data/text/monster.js src/styles/windows.css
//
// Tyler 2026-11-09: every monster's stats are visible in the game. play.html with supabase-js and the REST
// paths stubbed (tests/_client-harness.mjs); the hero is tests/fixtures/alpha-envelope.json ("Tyler", slot 0)
// in town, in no party. What the page must read is worked out HERE from the engine's rows and functions,
// never through src/shell/monster-facts.js or ground-fight.js; tests/item-truth.mjs holds those numbers to played hunts.
//   MF-1  a creature on a hunt's page opens its page with zero console errors, and the Hunts window stays open
//   MF-2  the Briarcoat Wolf's page equals the row its ground's fight plays at this hero's depth (audit 2026-12-22): name, family and Level,
//         Health, what a kill pays, its depth and its abilities, its biggest hit labelled exactly "Max Hit" with that one number (Tyler
//         2026-11-11: "it should just say Max Hit"), the one attack interval, its weakness and elements, every
//         drop in the row's order with its chance per kill, and the ground it lives on. Every stat is labelled with the game's
//         own word and nothing more (the approved wiki mock, 11-11): Health, Max Hit, Attack Speed (in seconds),
//         Damage Type, Weakness, Elemental Damage Taken (the Tier row and the harder tiers' line left with the tiers, lane/retire-tier-chain
//         2026-11-26: a ground plays its Danger scale step, 12-targets 8.4 item 4). No heading carries a line that explains how
//         the game works ("shared by the heroes who were there", "In a party, each drop goes to one hero": Tyler 2026-11-11)
//   MF-3  the creature's name is a real button: focus and Enter open the page (Enter is not taken for Chat)
//   MF-4  a drop says what it is for, and a use that a window does is a link that opens that window
//   MF-5  the Small Wolf's drops carry its own drop bonus, and the Sump Slime's Rares read the same chance as on the Hunts
//         page; the Rat King reads his row's numbers and no player-count line (one kind of hunt, Tyler 2026-12-12), never a gate
//   MF-6  the phone (922x423): the page is a sheet no wider than 400 px, nothing overflows sideways, no text is
//         under 12 px, and a ground's link goes back to that ground's Hunts page
//   MF-8  the page's title row (its own, as a page of Hunts) draws the creature's 32 px head at the page's x2 (64 px at 100%; UI audit
//         2026-11-18 UI-9: x1 beside the x2 figure was two densities on one page) in a well beside the name when the head
//         set has one (HEAD_ART, the Briarcoat Wolf), and no well at all for a creature it has none for (the same page with the
//         wolf's head taken out of the set); the Hunts window's header never carries it
//   MF-7  (no browser) every monster on an open ground has a page, and every word its row can ask for exists
//
// CI notes, moved from .github/workflows/smoke.yml (2026-12-03; job in-page-25, step "Monster facts page (play.html)"):
//  A MONSTER'S PAGE (lane/b-monster-facts, Tyler 2026-11-09: every monster's stats are
//  visible): a creature on a hunt's page opens it beside Hunts; every number equals its
//  data row, worked out in the test with plain arithmetic; uses link to their windows;
//  a sheet on the phone with a way back. --mutate plants nine.
// ════════════════════════════════════════════════════════════════════════
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile, mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, serve, SDK_STUB, openFar } from './_client-harness.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { judgePlanted, report, exitOf, cleanControl, stopAtFirstRed, FIRST_RED } from './_mutant-verdict.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const src = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { MONSTERS, shownLevelOf } = await src('src/data/monsters.js');
const { ITEMS } = await src('src/data/items.js');
const { OPEN_GROUNDS } = await src('src/data/hunt-grounds.js');
const { HUNT_INDEX } = await src('src/data/hunts.js');
const { COMBAT_BALANCE, WEAKNESS_BONUS } = await src('src/core/combat.js');
const { ELEMENTS } = await src('src/data/elements.js');
const { chance, whole } = await src('src/render/format.js');
const { t, hasText } = await src('src/render/player-text.js');
const { LOOT_BANDS } = await src('src/data/loot-bands.js');
const { headPathFor } = await src('src/data/monster-art.js');
/* the engine's own reads, each called here as the settle calls it (never through src/shell/ground-fight.js, which the page reads) */
const { DANGER_GROUNDS, openStepOf, DEPTHS } = await src('src/data/danger.js');
const { dangerDial, levelShareXp, wholePullPay, coinLevelRatio } = await src('src/core/hunt/danger.js');
const { atTier } = await src('src/core/hunt/dial.js');
const { huntPlayOf, swingRows } = await src('src/core/hunt/play-rows.js');
const { MONSTER_ROLES } = await src('src/data/monster-roles.js');
const { AMOUNT } = await src('src/data/amount.js');
const { refHealth, refRatingPm, gearAgainSteps, defensePm, defenseGearPm, ratioAt } = await src('src/core/hunt/amount.js');
const { nameOf } = await src('src/render/source-names.js');
/* the hero's own way: under personal loot the server pays it the gear its worn set wears whole, another kind's plain pieces in part (src/core/prize-fit.js lootShareOf, the roller's) */
const { lootShareOf } = await src('src/core/prize-fit.js');

const BASE_ENV = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const WAY = lootShareOf(BASE_ENV.equipment) || (() => 1);
const clone = (o) => JSON.parse(JSON.stringify(o));
const TOWN = { hunt: null, state: Object.assign(clone(BASE_ENV.state), { active_kind: 'idle', active_id: null }) };
/* Generous ceilings: a green run never waits on them, and a loaded machine takes several seconds to load the page. */
const wait = (page, fn, arg, ms = 20000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
const W = '[data-hs-win="monster"]';

/* WHAT THE PAGE MUST READ for monster `id` on `hunt`: the row this ground's fight plays, at the ground's opening depth, for the fixture's hero alone
   (no party, no depth of its own yet). Until the systems audit of 2026-12-22 (item 2) the page read the catalogue row: the Rat King at
   612 Health in a hunt that gave him over 1,600. */
function expected(id, hunt) {
  const row = MONSTERS[id], ground = Object.values(OPEN_GROUNDS).find((g) => g.hunt === hunt), scale = DANGER_GROUNDS[hunt];
  const level = BASE_ENV.level.level, step = openStepOf(scale), dial = dangerDial(ground, step, 1);
  const fights = atTier(swingRows(hunt, huntPlayOf(hunt), true)[id], dial), pays = huntPlayOf(hunt).monsters[id];
  const perTier = COMBAT_BALANCE.monsterDamageScaleByTier[row.tier] || COMBAT_BALANCE.monsterAttackDamageScale;
  const most = Math.max(1, Math.floor(fights.atk * perTier)), role = MONSTER_ROLES[fights.role];
  const blow = role && role.maxHitPm ? Math.max(1, Math.floor((most * role.maxHitPm) / 1000)) : most;
  /* the Defense skill's part: against 35% of the Level (this hero holds no shield), 2 a level over it */
  const over = 1000 * BASE_ENV.skill_levels.defense.level - 350 * level, skillDefPm = 2 * over;
  const gap = (refRatingPm(ground) - defensePm({ heroLv: level, armorGearPm: defenseGearPm(BASE_ENV.equipment, ITEMS).armorPm, skillDefPm }, false)) / 1000 - gearAgainSteps(ground, { heroLv: level }, defenseGearPm(BASE_ENV.equipment, ITEMS).armorPm);
  const top = ((blow + 1) / 2) * (AMOUNT.pressurePm / 1000) * (refHealth(level) / refHealth(scale.refLevel)) * ratioAt(gap) * ((1000 + AMOUNT.rollSpreadPm) / 1000);
  const gp = row.gp.map((n) => Math.floor(((n * dial.coinPm) / 1000) * coinLevelRatio(ground, step, level)));
  const els = ELEMENTS.filter((e) => row.elements && row.elements[e]).map((e) => t(row.elements[e] > 0 ? 'monster.el_less' : 'monster.el_more',
    { pct: row.elements[e] > 0 ? row.elements[e] : -row.elements[e], element: t('monster.el_' + e) }));
  return {
    name: row.name,
    kind: t(row.boss ? 'monster.kind_boss' : 'monster.kind', { family: row.className, level: shownLevelOf(row) }),
    depth: '1 of ' + DEPTHS,
    casts: (fights.spells || []).map((s) => nameOf(s)).join(', ') || null,
    hp: whole(fights.hp),
    maxHit: whole(Math.max(1, Math.round(top))),
    /* Tyler's word, typed here and never read through t(): a text home that drifts from it is red. */
    maxHitLabel: 'Max Hit',
    /* The rest of the stat labels, the approved wiki mock's (11-11), typed here the same way: "It attacks" or "Its damage" is red. */
    labels: ['hp', 'Health', 'swing', 'Attack Speed', 'deals', 'Damage Type', 'weak', 'Weakness', 'takes', 'Elemental Damage Taken'].join(' / '),
    /* the page has no Tier row (the tiers retired), so a fact that asks for one is red */
    tierRow: false,
    swing: COMBAT_BALANCE.tickMs / 1000 + 's',
    weak: t('monster.weak_' + row.weaponWeak, { pct: Math.round((WEAKNESS_BONUS.damage - 1) * 100), acc: Math.round((WEAKNESS_BONUS.accuracy - 1) * 100) }),
    takes: els.length ? (els.length > 1 ? els.slice(0, -1).join(', ') + ' and ' + els.at(-1) : els[0]) : t('monster.takes_all'),
    /* a walking boss pays by his Health on the four grounds whose row says so (danger.js bossXpPm, restXpPm), read off the row here */
    xp: whole(Math.floor(levelShareXp(level, step, ground) * wholePullPay(ground, step, 1) * ((row.boss ? scale.bossXpPm : scale.restXpPm) || 1000) / 1000 + 1e-9)),
    gold: gp[0] === gp[1] ? t('monster.gold_one', { lo: whole(gp[0]) }) : t('monster.gold_value', { lo: whole(gp[0]), hi: whole(gp[1]) }),
    drops: pays.drops.filter((d) => WAY(d) > 0).map((d) => [d.id, ITEMS[d.id].n, t('monster.band_' + d.band) + (ITEMS[d.id].reqLv > level && (!ITEMS[d.id].reqSkill || ITEMS[d.id].reqSkill === 'level') ? ' · Requires Level ' + ITEMS[d.id].reqLv : ''), chance(WAY(d) * (d.ch >= 1 ? 1 : Math.min(0.95, d.ch * (row.dropBonus || 1) * (dial.dropPm / 1000))))].join(' / ')),
    home: HUNT_INDEX[hunt].name,
  };
}

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(b) });
    /* the start read (hr_boot, 1183-boot-one-read.sql): this stub's own hr_load answer for each slot it names */
    if (name === 'hr_boot') return json(bootAnswer(JSON.parse(r.request().postData() || '{}'), (slot) => ((body) => Object.assign(clone(s.env), { version: ++s.version, ok: true }))({ p_slot: slot })));
    if (name === 'hr_load' || name === 'hr-accrue') return json(Object.assign(clone(s.env), { version: ++s.version, ok: true }));
    return json({ ok: true });
  });
}

async function signInAndPlay(page, base) {
  await page.goto(base + '/play.html', { waitUntil: 'load', timeout: 45000 });
  await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
  await page.fill('input[name=email]', 'qa@example.test');
  await page.fill('input[name=password]', 'not-a-real-password');
  await page.click('.auth-submit');
  await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
  await page.click('[data-app="play"][data-slot="0"]');
  return wait(page, () => document.querySelector('.hs-launchers'));
}

const readPage = (page) => page.evaluate((w) => {
  const el = document.querySelector(w);
  if (!el || !el.querySelector('.mf-page') || el.querySelector('.mf-page').hidden) return null;
  const fact = (k) => { const d = el.querySelector('[data-fact="' + k + '"]'); return d.parentElement.hidden ? null : d.textContent; };
  const label = (k) => { const d = el.querySelector('[data-fact="' + k + '"]'); return d ? d.parentElement.querySelector('dt').textContent : null; };
  return { id: el.querySelector('.mf').getAttribute('data-monster'), name: el.querySelector('.mf-name').textContent, kind: el.querySelector('.mf-kind').textContent,
    depth: fact('depth'), casts: fact('casts'), hp: fact('hp'), maxHit: fact('max_hit'), maxHitLabel: label('max_hit'), swing: fact('swing'), deals: fact('deals'), weak: fact('weak'), takes: fact('takes'), xp: fact('xp'), gold: fact('gold'),
    labels: ['hp', 'swing', 'deals', 'weak', 'takes'].flatMap((k) => [k, label(k)]).join(' / '), tierRow: !!el.querySelector('[data-fact="tier"], .mf-tiers'),
    fight: el.querySelector('.mf-facts').previousElementSibling.textContent, kill: el.querySelectorAll('.mf-facts')[1].previousElementSibling.textContent,
    per: el.querySelector('.mf-per').textContent,
    drops: Array.from(el.querySelectorAll('.mf-drop')).map((li) => [li.dataset.item, li.querySelector('.mf-drop-name').textContent, li.querySelector('.mf-drop-band').textContent, li.querySelector('.mf-odds').textContent].join(' / ')),
    uses: Object.fromEntries(Array.from(el.querySelectorAll('.mf-drop')).map((li) => [li.dataset.item, li.querySelector('.mf-drop-use').textContent])),
    homes: Array.from(el.querySelectorAll('.mf-home')).map((li) => ({ name: li.querySelector('.mf-home-go').textContent, how: li.querySelector('.mf-home-how').textContent, warn: (li.querySelector('.mf-home-party') || {}).textContent || '' })),
    drawn: !!el.querySelector('.mf-stand.is-drawn'),
    face: (() => { const well = el.querySelector('.mf-head .mf-face'), img = well && well.querySelector('img');
      return { shown: !!well && !well.hidden && well.getClientRects().length > 0, src: img ? img.getAttribute('src') : null, w: img ? img.width : 0, inWindowHead: !!el.closest('.hs-win') && !!el.closest('.hs-win').querySelector(':scope > .hs-win-head .mf-face') }; })() };
}, W);

/* Open Hunts on `hunt` and press creature `id` on its page; true once that monster's page is drawn. */
async function openFacts(page, hunt, id, how) {
  if (!(await page.evaluate(() => !!document.querySelector('[data-hs-win="hunts"]')))) await page.keyboard.press('h');
  /* a monster opened from Hunts is a page of it (lane/b-window-header): its header's Back returns to the list */
  if (await page.evaluate(() => !!document.querySelector('.hs-win[data-hs-win="hunts"].has-page'))) await page.click('.hs-win[data-hs-win="hunts"] > .hs-win-head .hs-back');
  await wait(page, (h) => document.querySelector('[data-hs-win="hunts"] .hw-hunt[data-hunt="' + h + '"]'), hunt);
  await openFar(page);
  await page.click('[data-hs-win="hunts"] .hw-hunt[data-hunt="' + hunt + '"]');
  const mon = '[data-hs-win="hunts"] .hw-hd-mon[data-monster="' + id + '"]';
  await wait(page, (m) => { const li = document.querySelector(m); return li && li.getClientRects().length > 0; }, mon);
  if (how === 'key') { await page.focus(mon + ' button'); await page.keyboard.press('Enter'); }
  else await page.click(mon + ' .hw-hd-stand');
  return wait(page, (a) => { const el = document.querySelector(a[0] + ' .mf'); return el && el.getAttribute('data-monster') === a[1] && el.querySelector('.mf-name').textContent; }, [W, id], 8000);
}

function compare(fails, rule, got, want) {
  if (!got) { fails.push(rule + ' the page was not drawn'); return; }
  for (const k of ['name', 'kind', 'depth', 'casts', 'hp', 'maxHit', 'maxHitLabel', 'labels', 'tierRow', 'swing', 'weak', 'takes', 'xp', 'gold']) if (got[k] !== want[k]) fails.push(rule + ' ' + k + ' reads ' + JSON.stringify(got[k]) + ', the row says ' + JSON.stringify(want[k]));
  if (got.drops.join(' | ') !== want.drops.join(' | ')) fails.push(rule + ' the drops read ' + JSON.stringify(got.drops) + ', the row says ' + JSON.stringify(want.drops));
  if (!got.homes.some((h) => h.name === want.home)) fails.push(rule + ' its grounds read ' + JSON.stringify(got.homes) + ', not ' + want.home);
}

/* MF-8, the creature with no head: the Briarcoat Wolf's page with its head taken out of the set draws no well and no image. */
async function headlessChecks(overrides) {
  const fails = [];
  const artFile = 'src/data/monster-art.js';
  const art = overrides && overrides[artFile] ? overrides[artFile] : (await readFile(join(ROOT, artFile), 'utf8')).replace(/\r\n/g, '\n');
  const cut = art.replace("'briarcoat_wolf', ", '');
  if (cut === art) return ['MF-8 the wolf\'s head is no longer in HEAD_ART where the test takes it out'];
  const { server, port } = await serve(Object.assign({}, overrides, { [artFile]: cut }));
  const browser = await leaseBrowser(chromium);
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    await stub(page, { env: Object.assign(clone(BASE_ENV), clone(TOWN)), version: 1 });
    if (!(await signInAndPlay(page, 'http://127.0.0.1:' + port))) fails.push('MF-8 the World never came up');
    else if (!(await openFacts(page, 'meadowbrook_thicket', 'briarcoat_wolf'))) fails.push('MF-8 the headless wolf\'s page did not open');
    else {
      const face = await page.evaluate((w) => { const well = document.querySelector(w + ' .mf-head .mf-face'); return { shown: !!well && !well.hidden && well.getClientRects().length > 0, imgs: well ? well.querySelectorAll('img').length : -1 }; }, W);
      if (face.shown || face.imgs !== 0) fails.push('MF-8 a creature with no head still draws a well: ' + JSON.stringify(face));
    }
    await ctx.close();
  } finally {
    await browser.close();
    server.close();
  }
  return fails;
}

async function checks(overrides, shots, { stopAtFirst = false } = {}) {
  const fails = [];
  if (stopAtFirst) stopAtFirstRed(fails);   // a mutant needs ONE red rule (tests/_mutant-verdict.mjs)
  // ── MF-7 (no browser): every monster a player can meet has a page, and every word its row asks for exists ──
  if (!overrides) {
    const { monsterFactsOf } = await src('src/shell/monster-facts.js');
    const met = new Set();
    for (const g of Object.values(OPEN_GROUNDS)) for (const p of g.pockets) for (const s of (p.pack || []).concat(p.spawns)) met.add(s.monster);
    for (const id of met) {
      const f = monsterFactsOf(id);
      if (!f) { fails.push('MF-7 ' + id + ' stands on an open ground and has no page'); continue; }
      const words = ['monster.weak_' + MONSTERS[id].weaponWeak, ...f.deals.map((e) => 'monster.el_' + e), ...f.elements.map((e) => 'monster.el_' + e.element), ...f.drops.map((d) => 'monster.band_' + d.band), ...f.homes.map((h) => 'monster.how_' + h.how)];
      for (const w of words) if (!hasText(w)) fails.push('MF-7 ' + id + ' asks for the word ' + w + ', which the text home does not have');
      if (!(f.hp >= 1) || !(Number.isInteger(f.maxHit) && f.maxHit >= 1) || !f.homes.length || f.drops.some((d) => !(d.chance > 0 && d.chance <= 1) || !d.uses.length)) fails.push('MF-7 ' + id + ' has a fact that is not a fact: ' + JSON.stringify({ hp: f.hp, maxHit: f.maxHit }));
    }
    /* MF-7b: a spell's element is on the page (systems audit item 24: the row always said Physical) */
    const slake = monsterFactsOf('bargeman', 'the_slake') || { deals: [] };
    if (!slake.deals.includes('frost')) fails.push('MF-7 the Slake\'s frost caster deals ' + slake.deals.join());
    for (const b of LOOT_BANDS) if (!hasText('monster.band_' + b)) fails.push('MF-7 the band ' + b + ' has no word');
  }

  const { server, port } = await serve(overrides);
  const browser = await leaseBrowser(chromium);
  const open = async (viewport, touch) => {
    const ctx = await browser.newContext({ viewport, hasTouch: !!touch, isMobile: false });
    const page = await ctx.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const s = { env: Object.assign(clone(BASE_ENV), clone(TOWN)), version: 1 };
    await stub(page, s);
    const up = await signInAndPlay(page, 'http://127.0.0.1:' + port);
    return { ctx, page, errors, up };
  };
  try {
    { // MF-1, MF-2, MF-3, MF-4, MF-5
      const { ctx, page, errors, up } = await open({ width: 1440, height: 900 });
      if (!up) fails.push('MF-1 the World never came up');
      const opened = await openFacts(page, 'meadowbrook_thicket', 'briarcoat_wolf');
      if (!opened) fails.push('MF-1 pressing the Briarcoat Wolf on the Thicket\'s page did not open its page');
      else {
        if (!(await page.evaluate(() => !!document.querySelector('[data-hs-win="hunts"] .hw-hd-lineup')))) fails.push('MF-1 opening the page closed the Hunts window');
        await wait(page, (w) => document.querySelector(w + ' .mf-stand.is-drawn'), W, 6000);
        const got = await readPage(page);
        const want = expected('briarcoat_wolf', 'meadowbrook_thicket');
        compare(fails, 'MF-2', got, want);
        if (got && !got.drawn) fails.push('MF-2 the creature was not drawn');
        /* MF-8: the wolf has a head, so its title row draws it in the well beside the name (the head path is the art manifest's, not retyped here) */
        if (got && (!got.face.shown || got.face.src !== headPathFor('briarcoat_wolf') || got.face.w !== 64 || got.face.inWindowHead)) fails.push('MF-8 the Briarcoat Wolf\'s title row reads ' + JSON.stringify(got.face) + ', not its head at x2 (64 px at 100%) from ' + headPathFor('briarcoat_wolf'));
        /* Each heading is the heading alone (Tyler 2026-11-11: a line that explains how the game works is cut): a kill's heading carries no "shared by the heroes who were there", and the drops' note is the column's "Chance per
           kill" with no party rule after it. */
        const said = got ? [got.fight, got.kill, got.per].join(' | ') : '';
        if (got && (got.fight !== t('monster.h_fight') || got.kill !== t('monster.h_kill') || got.per !== 'Drop Chance' || /party|alone|shared|heroes who|each drop goes/i.test(said))) fails.push('MF-2 the page\'s headings read ' + JSON.stringify(said));
        /* Its creature's link names the ground it stands on, so a monster on two grounds states the numbers of the one it was opened from. */
        const linkTo = await page.evaluate(() => (document.querySelector('[data-hs-win="hunts"] .hw-hd-mon[data-monster="briarcoat_wolf"]') || { getAttribute: () => null }).getAttribute('data-hs-goto'));
        if (linkTo !== 'monster|briarcoat_wolf|meadowbrook_thicket') fails.push('MF-2 the Briarcoat Wolf\'s link does not name its ground: ' + JSON.stringify(linkTo));
        if (got && got.deals !== t('monster.el_physical')) fails.push('MF-2 its damage reads ' + got.deals);
        if (shots) {
          await page.waitForTimeout(400);
          await page.screenshot({ path: join(shots, 'monster-facts-desktop-1440x900.png') });
          await page.evaluate((w) => { const b = document.querySelector(w + ' [data-hs-body]') || document.querySelector(w); b.scrollTop = b.scrollHeight; }, W);
          await page.waitForTimeout(300);
          await page.screenshot({ path: join(shots, 'monster-facts-desktop-drops-1440x900.png') });
        }
        /* MF-4: the Bones feed a job (09-crafting 4.17: the Work window's Jobs list), the Wolf Pelt the House; each use is a link that opens its window */
        const use = got ? got.uses.wolf_pelt || '' : '';
        if (!use || /\.$|\. /.test(use)) fails.push('MF-4 the Wolf Pelt does not say what it is for, or says it with a full stop that wraps alone: ' + JSON.stringify(use));
        for (const [item, name, win] of [['bones', 'Bones', 'skills-trade'], ['wolf_pelt', 'Wolf Pelt', 'house']]) {
          const link = W + ' .mf-drop[data-item="' + item + '"] .hs-goto';
          /* one window at a time (window-manager.js): the link's window took Hunts' place, and Esc brings Hunts back on its list, so each
             use is pressed from the page opened again (run 50818132047: the Wolf Pelt was judged on a page no longer there) */
          if (!(await page.evaluate((q) => !!document.querySelector(q), W + ' .mf-drop')) && !(await openFacts(page, 'meadowbrook_thicket', 'briarcoat_wolf'))) { fails.push('MF-4 CONTROL: the Briarcoat Wolf\'s page did not open again'); break; }
          if (!(await page.evaluate((q) => !!document.querySelector(q), link))) { fails.push('MF-4 the ' + name + '\'s use is not a link'); continue; }
          await page.click(link);
          if (!(await wait(page, (w) => document.querySelector('[data-hs-win="' + w + '"]'), win, 8000))) fails.push('MF-4 the ' + name + '\'s use link did not open the ' + win + ' window');
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
        }
      }
      /* MF-3 */
      if (!(await openFacts(page, 'mill_cellar', 'rat', 'key'))) fails.push('MF-3 Enter on the Rat\'s name did not open its page');
      else {
        if (await page.evaluate(() => !!document.querySelector('[data-hs-win="chat"] input:focus, [data-hs-win="chat"] textarea:focus'))) fails.push('MF-3 Enter on a creature\'s name went to Chat');
        compare(fails, 'MF-5', await readPage(page), expected('rat', 'mill_cellar'));
      }
      /* a creature's own drop bonus is in the chance its page reads. The Slime left the Cellar, and no ground on the Hunts list has another
         with one, so the page's own module is asked for Bramble Edge's Small Wolf */
      const own = await page.evaluate(async () => (await import(new URL('src/shell/ground-fight.js', location.href).href)).dropMods('bramble_edge', 'small_wolf').dropMult);
      if (own !== MONSTERS.small_wolf.dropBonus) fails.push('MF-5 the Small Wolf\'s drops are rolled at ' + own + ', not its own ' + MONSTERS.small_wolf.dropBonus);
      if (!(await openFacts(page, 'millrace_sewer', 'sump_slime'))) fails.push('MF-5 the Sump Slime\'s page did not open');
      else {
        const slime = await readPage(page);
        compare(fails, 'MF-5', slime, expected('sump_slime', 'millrace_sewer'));
        /* the Hunts page beside it: each Rare's chance per kill of its creature is the same number */
        const hunts = await page.evaluate(() => Object.fromEntries(Array.from(document.querySelectorAll('[data-hs-win="hunts"] .hw-hd-rares .hw-hd-rare')).map((li) => [li.dataset.item + ':' + li.querySelector('.hw-hd-rare-by').textContent, li.querySelector('.hw-hd-odds').textContent])));
        for (const d of MONSTERS.sump_slime.drops.filter((x) => x.band === 'rare')) {
          const mine = slime ? (slime.drops.find((x) => x.startsWith(d.id + ' / ')) || '').split(' / ').pop() : '';
          const theirs = hunts[d.id + ':' + MONSTERS.sump_slime.name];
          if (!mine || mine !== theirs) fails.push('MF-5 the Sump Slime\'s ' + d.id + ' reads ' + mine + ' on its page and ' + theirs + ' on the Hunts page');
        }
      }
      if (!(await openFacts(page, 'millrace_sewer', 'rat_king'))) fails.push('MF-5 the Rat King\'s page did not open');
      else {
        const king = await readPage(page);
        compare(fails, 'MF-5', king, expected('rat_king', 'millrace_sewer'));
        const said = king ? king.homes.map((h) => h.warn).join('') : '';
        /* ONE KIND OF HUNT (Tyler 2026-12-12): no player-count line on any creature's page, the Rat King's either */
        if (king && (said || /Recommended: \d+\+ players|wants a party|party of \d/.test(JSON.stringify(king)))) fails.push('MF-5 the Rat King\'s page says who should hunt him: ' + JSON.stringify(king.homes));
      }
      if (errors.length) fails.push('MF-1 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
    { // MF-6
      const { ctx, page, errors } = await open({ width: 922, height: 423 }, true);
      if (!(await openFacts(page, 'meadowbrook_thicket', 'briarcoat_wolf'))) fails.push('MF-6 the phone never drew the page');
      else {
        await wait(page, (w) => document.querySelector(w + ' .mf-stand.is-drawn'), W, 6000);
        await page.waitForTimeout(600);   // the 120 ms slide-in ends
        const m = await page.evaluate((w) => {
          const el = document.querySelector(w), body = el.hasAttribute('data-hs-body') ? el : el.querySelector('[data-hs-body]');   // a page of Hunts is its own body
          let small = null;
          for (const e of el.querySelectorAll('*')) {
            if (!e.childNodes.length || ![...e.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
            const fs = parseFloat(getComputedStyle(e).fontSize);
            if (!e.closest('.hh-sep') && e.getClientRects().length && fs < 12 && (!small || fs < small.fs)) small = { fs, text: e.textContent.trim().slice(0, 30) };
          }
          return { width: Math.round(el.getBoundingClientRect().width), right: Math.round(el.getBoundingClientRect().right), over: body.scrollWidth - body.clientWidth, small, vw: innerWidth };
        }, W);
        if (m.width > 400 || m.right > m.vw || m.over > 1) fails.push('MF-6 the phone sheet is ' + JSON.stringify(m));
        if (m.small) fails.push('MF-6 text under 12 px on the phone: ' + JSON.stringify(m.small));
        if (shots) await page.screenshot({ path: join(shots, 'monster-facts-phone-922x423.png') });
        await page.click(W + ' .mf-home .hs-goto');
        const back = await wait(page, (n) => { const h = document.querySelector('[data-hs-win="hunts"] .hw-hd-name'); return h && h.textContent === n && h.getClientRects().length > 0; }, HUNT_INDEX.meadowbrook_thicket.name, 4000);
        if (!back) fails.push('MF-6 the ground\'s link did not go back to its Hunts page');
      }
      if (errors.length) fails.push('MF-6 console errors: ' + errors.slice(0, 3).join(' | '));
      await ctx.close();
    }
  } catch (e) { if (e !== FIRST_RED) throw e; } finally {
    await browser.close();   // the lease's own contexts: a run that stops at its first red leaves its page open
    server.close();
  }
  if (stopAtFirst && fails.length) return fails;
  Array.prototype.push.apply(fails, await headlessChecks(overrides));   // the array's own push: one red is the verdict either way
  return fails;
}

/* Each plants one defect the rules above exist for. [name, file, from, to] */
const MUTANTS = [
  ['the head draws x1 beside the x2 figure again (MF-8)', 'src/styles/windows.css', '.mf-face .mf-head-img { width: var(--icon-2); height: var(--icon-2); }', '.mf-face .mf-head-img { width: var(--icon-1); height: var(--icon-1); }'],
  ['a creature with no head still gets a well and a head path', 'src/shell/windows/monster.js', "  const well = root.querySelector('.mf-face'), src = headPathFor(id);", "  const well = root.querySelector('.mf-face'), src = headPathFor(id) || 'assets/icons-bundle/pixel/heads/' + id + '.png';"],
  ['a creature with no head keeps an empty well', 'src/shell/windows/monster.js', "  prop(well, 'hidden', !src);", "  prop(well, 'hidden', false);"],
  ['Health is the catalogue\'s again', 'src/shell/monster-facts.js', '    hp: fight.hp,', '    hp: row.hp,'],
  ['Max Hit is the row\'s attack, not the engine\'s largest blow', 'src/shell/monster-facts.js', '    maxHit: fight.maxHit,', '    maxHit: row.atk,'],
  ['the Max Hit row goes back to the words Tyler could not read', 'src/data/text/monster.js', "  max_hit: 'Max Hit',", "  max_hit: 'One hit',"],
  ['the Attack Speed row goes back to a sentence', 'src/data/text/monster.js', "  swing: 'Attack Speed',", "  swing: 'It attacks',"],
  ['a kill\'s Level XP is the catalogue\'s again', 'src/shell/monster-facts.js', '    xp: fight.xp,', '    xp: Math.round(row.xp),'],
  ['the depth\'s Health is left out', 'src/shell/ground-fight.js', 'dial = row ? dangerDial(g, a.step, a.size) : null;', 'dial = row ? { ...dangerDial(g, a.step, a.size), hpPm: 1100 } : null;'],
  ['a weakness says a part of what a hit gains', 'src/shell/monster-facts.js', 'damagePct: pctOf(WEAKNESS_BONUS.damage), accuracyPct', 'damagePct: 7, accuracyPct'],
  ['the ground\'s own drops are left off the page', 'src/shell/monster-facts.js', '((rowsOn(g)[id] || row).drops || [])', '(row.drops || [])'],
  ['the page forgets the hero\'s Level', 'src/shell/windows/monster.js', '({ step: depthAt(cs, hunt), level, size, defense, findMult: finds[hunt], wornRarity })', '({ step: depthAt(cs, hunt), size, defense, findMult: finds[hunt], wornRarity })'],
  ['a drop\'s chance is cut to a lone hero\'s old share', 'src/shell/monster-facts.js', '      chance: effectiveDropChance(d, mods) * share(d),', '      chance: effectiveDropChance(d, mods) * 0.55,'],
  ['a drop\'s chance forgets the monster\'s own drop bonus', 'src/shell/ground-fight.js', 'dropMult: weaknessInfo(MONSTERS[monster], null).dropMult, share', 'share'],
  ['a boss says who should hunt him again', 'src/shell/windows/monster.js', '<small class="mf-home-how"></small></li>', '<small class="mf-home-how"></small><small class="mf-home-party">Recommended: 2+ players</small></li>'],
  ['the page writes Health where the Level XP goes', 'src/shell/windows/monster.js', "  set('xp', whole(f.xp));", "  set('xp', whole(f.hp));"],
  ['a use is plain words, never a link', 'src/shell/windows/monster.js', "      patchPlaces(li.querySelector('.mf-drop-use'), d.uses);", "      text(li.querySelector('.mf-drop-use'), d.uses.map((u) => u.words).join('. ') + '.');"],
  ['a creature on a hunt\'s page opens nothing', 'src/shell/windows/hunt-detail.js', "esc(m.id) + '\"' + gotoAttr(factsTarget(m.id, hunt)) + '><span", "esc(m.id) + '\"><span"],
  ['a creature\'s link forgets the ground it stands on', 'src/shell/windows/hunt-detail.js', 'gotoAttr(factsTarget(m.id, hunt))', 'gotoAttr(factsTarget(m.id))'],
  ['the page grows its Tier row back', 'src/shell/windows/monster.js', " + fact('hp', 'monster.hp') + fact('max_hit', 'monster.max_hit')", " + fact('tier', 'monster.hp') + fact('hp', 'monster.hp') + fact('max_hit', 'monster.max_hit')"],
  ['the drops\' note explains the party rule again', 'src/data/text/monster.js', "  per_kill: 'Drop Chance',", "  per_kill: 'Drop Chance. In a party, each drop goes to one hero.',"],
];

async function main() {
  const at = process.argv.indexOf('--shots');
  const shots = at > 0 ? resolve(process.argv[at + 1] || 'monster-facts-shots') : null;
  if (shots) await mkdir(shots, { recursive: true });
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null, shots);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'monster-facts: ' + fails.length + ' rule(s) RED'
      : 'monster-facts: a creature opens its page beside Hunts; every number is the one the fight uses; the name is a button; uses link to their windows; the drop bonus reads true and agrees with the Hunts page; a boss says no player count and never gates; a sheet on the phone with a way back; every met monster has a page');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(() => checks(null));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  /* A mutant is caught only by a NAMED rule (MF-n); a plant that does not parse, a step that throws, or a line with no rule id is
     HARNESS, never a catch (tests/_mutant-verdict.mjs; lane/c-hollow-proofs-browser 2026-11-20: this loop scored ANY fail line). */
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const text = (await readFile(join(ROOT, file), 'utf8')).replace(/\r\n/g, '\n');
    if (text.split(from).length !== 2) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found once in ' + file); counts.harness++; continue; }
    const plant = { [file]: text.replace(from, () => to) };
    console.log(report(name, await judgePlanted(plant, () => checks(plant, null, { stopAtFirst: true })), counts));
  }
  console.log(exitOf(counts) ? 'monster-facts --mutate: ' + counts.escaped + ' escaped, ' + counts.harness + ' HARNESS (not catches)'
    : 'monster-facts --mutate: ' + MUTANTS.length + '/' + MUTANTS.length + ' mutants caught, each by a named rule');
  process.exit(exitOf(counts));
}

main();
