#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/wardrobe-shop.mjs — THE SHOP'S WARDROBE TAB AND THE LOOKS' WEAPON VERSIONS, IN A REAL CHROMIUM
//   (src/shell/windows/wardrobe.js, src/data/hunt-outfits.js OUTFIT_VERSIONS; the wardrobe calls of 2026-12-14; owner direction
//   2026-12-14: every skin gets a version for each weapon type).
//
//   node tests/wardrobe-shop.mjs            the rules
//   node tests/wardrobe-shop.mjs --mutate   every planted defect must turn a rule RED
//
// site-ui: today (it reads today's own screens on a computer; the new interface's are read by the *-iron tests)
// ci-step: in-page-25 | Shop wardrobe tab and the looks' weapon versions (play.html)
// ci-run: node tests/wardrobe-shop.mjs
// ci-run: node tools/mutant-gate.mjs node tests/wardrobe-shop.mjs --mutate
//
// mutant-anchors: src/data/hunt-outfits.js src/shell/windows/wardrobe.js src/shell/windows/shop.js src/session/crowns-sections.js src/session/crown-intents.js
//
// play.html with supabase-js and the REST paths stubbed (tests/_client-harness.mjs); the hero is tests/fixtures/alpha-envelope.json (a
// sword: the server's `role` melee_dps) with Premium owning every look, plus the server's `crowns` section as each case sets it.
//   WS-D  THE VERSIONS (pure): every wardrobe look names its roles; a look drawn for a role is drawn by that role; with a weapon it has no
//         version for, the World draws the role's own outfit (never a wrong weapon); a base outfit is every role's
//   WS-1  the Shop's tabs are Buy, Sell, Wardrobe and Services; the Wardrobe holds Place looks and Showpieces with the looks this hero's
//         weapon wears, and Other weapons with the rest (never hidden), every look a drawn portrait, with zero console errors
//   WS-2  THE STATE IS THIS HERO'S: a staff look on Other weapons reads "For: Staff heroes", undimmed, a Melee look "Premium", the worn
//         one "Wearing"; picking the staff look leaves Equip off and a press on it says why and sends nothing; picking a Melee look and
//         Equip sends ONE hr_outfit_set naming it, Equip off while it is out
//   WS-5  TAKE OFF: the worn look says "Wearing" and offers Take off in Equip's place; the press sends ONE hr_outfit_set with no look,
//         off while it is out
//   WS-3  CLOSED: with the server's store closed no Crowns price or balance shows anywhere in the tab, and Keep is not there
//   WS-4  OPEN: Keep shows the section's own Crowns and the balance; a balance short of a showpiece leaves its Keep off with how many more;
//         Keep on a place look sends ONE hr_crown_store_buy at the section's price; a look the account keeps reads "Kept" and offers no Keep
// ════════════════════════════════════════════════════════════════════════
import { chromium } from 'playwright';
import { leaseBrowser } from './_chrome.mjs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, serve, SDK_STUB, waitWin } from './_client-harness.mjs';
import { judge, report, exitOf, cleanControl } from './_mutant-verdict.mjs';
import { pinFonts } from './_test-fonts.mjs';
import { withServerLevel } from './_server-level.mjs';
import { bootAnswer } from './_boot-answer.mjs';

const FIXTURE = JSON.parse(await readFile(join(ROOT, 'tests/fixtures/alpha-envelope.json'), 'utf8'));
const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const { OUTFIT_ROWS, versionRoles, versionLacks } = await imp('src/data/outfits.js');
const { OUTFITS, ROLE_OUTFIT, OUTFIT_VERSIONS, outfitSprite, hasVersion, WEAPON_OUTFIT, WEAPON_ROLE } = await imp('src/data/hunt-outfits.js');
const { lookOf } = await imp('src/shell/windows/boss-room.js');
const { ROLE_KEYS } = await imp('src/data/hunt-roles.js');
const { CROWN_STORE } = await imp('src/data/crown-store.js');
const clone = (o) => JSON.parse(JSON.stringify(o));
const wait = (page, fn, arg, ms = 8000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

const LOOKS = Object.keys(OUTFIT_ROWS).filter((id) => OUTFIT_ROWS[id].shop);
const STAFF = LOOKS.find((id) => !hasVersion(id, 'melee_dps') && hasVersion(id, 'healer'));
const MELEE = LOOKS.find((id) => hasVersion(id, 'melee_dps') && OUTFIT_ROWS[id].shop === 'place');
const SHOW = LOOKS.find((id) => hasVersion(id, 'melee_dps') && OUTFIT_ROWS[id].shop === 'show');
const crowns = (open, balance, owned = []) => ({ open, balance, version: 1, owned, per_day: 10, today: 0,
  store: CROWN_STORE.map((r) => ({ item: r.item, kind: r.kind, look: r.look, crowns: r.crowns })) });

function pure(look = lookOf) {
  const fails = [];
  for (const id of LOOKS) if (!versionRoles(id) || !versionRoles(id).length) fails.push('WS-D ' + id + ' names no weapon roles');
  for (const [id, vs] of Object.entries(OUTFIT_VERSIONS)) {
    for (const role of Object.keys(ROLE_OUTFIT)) {
      const got = outfitSprite(id, role);
      const want = vs[role] || OUTFITS[ROLE_OUTFIT[role]];
      if (got !== want) fails.push(`WS-D ${id} worn by a ${role} draws ${got}, want ${want}`);
    }
  }
  if (outfitSprite('knight', 'healer') !== OUTFITS.knight || !hasVersion('knight', 'mage')) fails.push('WS-D a base outfit is not every role\'s');
  /* a weapon with a look of its own (WEAPON_OUTFIT): its default, a look's version for it, and every other weapon as before */
  const own = { scythe: 'witch' }, vs = { barrow_king: { melee_dps: 'two', scythe: 'pole' }, hold_captain: { tank: 'one' } };
  const seen = [[null, 'scythe'], ['barrow_king', 'scythe'], ['hold_captain', 'scythe'], ['knight', 'scythe'], ['barrow_king', 'club'], [null, 'club']].map(([o, w]) => outfitSprite(o, 'melee_dps', w, own, vs));
  const want = [OUTFITS.witch, 'pole', OUTFITS.witch, OUTFITS.knight, 'two', OUTFITS.berserker];
  if (String(seen) !== String(want)) fails.push('WS-D a weapon with a look of its own draws ' + seen + ', want ' + want);
  /* a special outfit never drawn with a new weapon (18 of them, 2026-12-25): the hero shows that weapon's own look, in a boss's room too, never another's weapon */
  for (const [w, role, base] of [['javelin', 'skirmisher', 'javelin'], ['scythe', 'melee_dps', 'reaper'], ['grimoire', 'mage', 'grimoire']]) {
    for (const [id, vs] of Object.entries(OUTFIT_VERSIONS)) {
      const own = vs[w === 'javelin' ? role : w], got = [outfitSprite(id, role, w), look({ look: { outfit: id, role, weapon: w } }).sprite];
      if (got.some((g) => g !== (own || OUTFITS[base]))) fails.push(`WS-D a ${w} hero in ${id} draws ${got}, want ${own || OUTFITS[base]}`);
    }
  }
  for (const [w, look] of Object.entries(WEAPON_OUTFIT)) {
    const role = ROLE_KEYS[w] && ROLE_KEYS[w].roles[0];
    if (WEAPON_ROLE[w] !== role) fails.push(`WS-D the ${w} plays ${role}, its look says ${WEAPON_ROLE[w]}`);
    if (!hasVersion(look, role, w) || outfitSprite(null, role, w) !== OUTFITS[look] || !versionRoles(look).includes(role)) fails.push('WS-D the ' + w + ' hero is not its own look, ' + look);
    if (hasVersion(look, role, null)) fails.push('WS-D ' + look + ' is offered to a hero with another weapon');
    for (const id of LOOKS) if (!hasVersion(id, role, w) && versionRoles(id).includes(role) && !versionLacks(id).includes(w)) fails.push(`WS-D ${id} does not say it has no ${w}`);
  }
  if (!STAFF || !MELEE || !SHOW) fails.push('WS-D the data has no staff look, Melee place look or Melee showpiece to play');
  return fails;
}

function scripted() {
  const env = clone(FIXTURE);
  env.outfit = { worn: SHOW, base: { head: 13, body: 5, legs: 3, feet: 0 }, owned: ['knight', 'berserker', 'ranger', 'sorcerer', 'druid', ...LOOKS] };
  env.crowns = crowns(false, 0);
  const s = { env, version: 1, calls: [] };
  s.next = () => withServerLevel(Object.assign(clone(s.env), { version: ++s.version, client_state: {} }));
  return s;
}

async function stub(page, s) {
  await page.route('**/src/vendor/supabase-js-*.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: SDK_STUB }));
  await pinFonts(page);
  await page.route('https://nezapsylztqbbwuwembx.supabase.co/**', async (r) => {
    const name = r.request().url().split('?')[0].split('/').pop();
    const body = JSON.parse(r.request().postData() || '{}');
    s.calls.push({ name, body });
    const json = (b) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(withServerLevel(b)) });
    const env = () => Object.assign(clone(s.env), { version: s.version, client_state: {} });
    if (name === 'hr_boot') return json(bootAnswer(body, () => env()));
    if (name === 'hr_load') return json(env());
    if (name === 'hr-accrue') return json(Object.assign(env(), { ok: true, settled: false, reason: 'below_min_span' }));
    if (name === 'hr_outfit_set') { await new Promise((ok) => setTimeout(ok, 300)); return json({ ok: true }); }
    if (name === 'hr_crown_store_buy') { await new Promise((ok) => setTimeout(ok, 300)); return json(Object.assign(env(), { ok: true, charged: { item: body.p_item, crowns: body.p_price_seen } })); }
    return json({ ok: true });
  });
}

async function push(page, s) {
  const e = s.next();
  await page.evaluate(([uid, env]) => window.__hub.send('hr:' + uid + ':0', { t: 'state', frame: env.version, env }), ['11111111-2222-3333-4444-555555555555', e]);
  await page.waitForTimeout(400);
}

const pane = (page) => page.evaluate(() => {
  const root = document.querySelector('[data-hs-win="shop"] .hw-pane[data-pane="wardrobe"]');
  if (!root) return null;
  const tiles = Array.from(root.querySelectorAll('.hw-wd-tile')).map((b) => ({ look: b.getAttribute('data-look'), word: b.querySelector('small').textContent,
    off: b.classList.contains('is-off'), drawn: !!b.querySelector('canvas').getAttribute('data-sig'), shelf: b.closest('.hw-wd-rack').getAttribute('data-shelf') }));
  const keep = root.querySelector('[data-hs-act="wd-keep"]');
  return { tiles, heads: Array.from(root.querySelectorAll('.hw-wd-head')).map((h) => h.textContent), text: root.textContent,
    equipOff: root.querySelector('[data-hs-act="wd-equip"]').disabled, keepShown: getComputedStyle(keep).display !== 'none', keepText: keep.textContent,
    keepOff: keep.disabled, crowns: root.querySelector('.hw-wd-crowns').textContent, msg: document.querySelector('[data-hs-win="shop"] .hw-shop > .hw-shop-foot > .hh-intent-msg').textContent };
});

async function checks(overrides) {
  const fails = overrides ? [] : pure();
  const { server, port } = await serve(overrides || {});
  const browser = await leaseBrowser(chromium);
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.setDefaultTimeout(6000);
    page.setDefaultNavigationTimeout(30000);
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    const s = scripted();
    await stub(page, s);
    await page.goto('http://127.0.0.1:' + port + '/play.html', { waitUntil: 'load' });
    await wait(page, () => document.querySelector('form[data-auth="sign-in"]'));
    await page.fill('input[name=email]', 'qa@example.test');
    await page.fill('input[name=password]', 'not-a-real-password');
    await page.click('.auth-submit');
    await wait(page, () => document.querySelector('[data-app="play"][data-slot="0"]'));
    await page.click('[data-app="play"][data-slot="0"]');
    if (!(await wait(page, () => document.querySelector('.hs-launchers')))) { fails.push('WS-1 the shell did not mount'); return fails; }
    await page.keyboard.press('v');
    if (!(await waitWin(page, 'shop', 4000))) { fails.push('WS-1 V did not open the Shop'); return fails; }
    const tabs = await page.evaluate(() => Array.from(document.querySelectorAll('[data-hs-win="shop"] .hw-tab[data-tab]')).map((b) => b.textContent));
    if (tabs.join('|') !== 'Buy|Sell|Wardrobe|Services') fails.push('WS-1 the Shop\'s tabs are ' + tabs.join('|'));
    await page.click('[data-hs-win="shop"] .hw-tab[data-tab="wardrobe"]');
    if (!(await wait(page, () => document.querySelectorAll('[data-hs-win="shop"] .hw-wd-tile canvas[data-sig]').length >= 16, null, 8000))) fails.push('WS-1 the portraits were not drawn');
    let p = await pane(page);
    if (!p) { fails.push('WS-1 no Wardrobe pane'); return fails; }
    if (p.heads.join('|') !== 'Regional Looks|Showpieces|Other Weapons') fails.push('WS-1 the shelves are ' + p.heads.join('|'));
    const byShelf = (sh) => p.tiles.filter((x) => x.shelf === sh).map((x) => x.look).sort().join();
    const want = (sh) => LOOKS.filter((id) => (sh === 'other' ? !hasVersion(id, 'melee_dps') : hasVersion(id, 'melee_dps') && OUTFIT_ROWS[id].shop === sh)).sort().join();
    if (['place', 'show', 'other'].some((sh) => byShelf(sh) !== want(sh))) fails.push('WS-1 the shelves hold ' + JSON.stringify([byShelf('place'), byShelf('show'), byShelf('other')]));
    if (![STAFF, MELEE, SHOW].every((id) => p.tiles.some((x) => x.look === id))) { fails.push('WS-1 a look is missing from its shelf: ' + p.tiles.map((x) => x.look).join()); return fails; }
    /* WS-2 */
    const tile = (id) => p.tiles.find((x) => x.look === id) || {};
    if (tile(STAFF).word !== 'For: Staff heroes' || tile(STAFF).off) fails.push('WS-2 a staff look on a sword hero reads ' + JSON.stringify(tile(STAFF)));
    if (tile(MELEE).word !== 'Premium' || tile(MELEE).off) fails.push('WS-2 a Melee look reads ' + JSON.stringify(tile(MELEE)));
    if (tile(SHOW).word !== 'Wearing') fails.push('WS-2 the worn look reads ' + JSON.stringify(tile(SHOW)));
    /* WS-3 CLOSED (the section as it lands) */
    if (/Crowns|\d{3} Crowns/.test(p.text) || p.keepShown || p.crowns) fails.push('WS-3 the store is closed and the tab shows a price: ' + JSON.stringify({ keep: p.keepText, crowns: p.crowns }));
    await page.click(`[data-hs-act="wd-pick"][data-look="${STAFF}"]`);
    await page.waitForTimeout(150);
    p = await pane(page);
    if (!p.equipOff) fails.push('WS-2 Equip is on for a look with no version for the hero\'s weapon');
    await page.dispatchEvent('[data-hs-win="shop"] [data-hs-act="wd-equip"]', 'pointerdown');
    await page.waitForTimeout(100);
    p = await pane(page);
    if (!/Staff heroes only/.test(p.msg)) fails.push('WS-2 a press on the off Equip says ' + JSON.stringify(p.msg));
    await page.click(`[data-hs-act="wd-pick"][data-look="${MELEE}"]`);
    await page.waitForTimeout(150);
    if ((await pane(page)).equipOff) fails.push('WS-2 Equip is off for an owned Melee look');
    await page.click('[data-hs-win="shop"] [data-hs-act="wd-equip"]');
    await page.waitForTimeout(80);
    if (!(await pane(page)).equipOff) fails.push('WS-2 Equip stays on while the save is out');
    await page.waitForTimeout(800);
    const sets = s.calls.filter((c) => c.name === 'hr_outfit_set');
    if (sets.length !== 1 || sets[0].body.p_outfit !== MELEE || sets[0].body.p_slot !== 0) fails.push('WS-2 Equip sent ' + JSON.stringify(sets.map((c) => c.body)));
    /* WS-5 TAKE OFF the worn look */
    await page.click(`[data-hs-act="wd-pick"][data-look="${SHOW}"]`);
    await page.waitForTimeout(150);
    const offBtn = () => page.evaluate(() => { const r = document.querySelector('[data-hs-win="shop"] .hw-pane[data-pane="wardrobe"]');
      const b = r.querySelector('[data-hs-act="wd-off"]'), e = r.querySelector('[data-hs-act="wd-equip"]');
      return { shown: !b.hidden && getComputedStyle(b).display !== 'none', off: b.disabled, equipShown: getComputedStyle(e).display !== 'none', state: r.querySelector('.hw-wd-state').textContent }; });
    let tb = await offBtn();
    if (!tb.shown || tb.off || tb.equipShown || tb.state !== 'Wearing') fails.push('WS-5 the worn look shows ' + JSON.stringify(tb));
    await page.click('[data-hs-win="shop"] [data-hs-act="wd-off"]');
    await page.waitForTimeout(80);
    if (!(await offBtn()).off) fails.push('WS-5 Take off stays on while it is out');
    await page.waitForTimeout(800);
    const offs = s.calls.filter((c) => c.name === 'hr_outfit_set').slice(1);
    if (offs.length !== 1 || offs[0].body.p_outfit !== null || offs[0].body.p_slot !== 0) fails.push('WS-5 Take off sent ' + JSON.stringify(offs.map((c) => c.body)));
    await page.click(`[data-hs-act="wd-pick"][data-look="${MELEE}"]`);
    /* WS-4 OPEN, 500 Crowns, the account keeping the staff look */
    s.env.crowns = crowns(true, 500, [STAFF]);
    await push(page, s);
    await wait(page, () => /Crowns: 500/.test(document.querySelector('[data-hs-win="shop"] .hw-wd-crowns').textContent), null, 4000);
    const price = (id) => CROWN_STORE.find((r) => r.look === id).crowns;
    p = await pane(page);
    if (!p.keepShown || p.keepText !== 'Keep: ' + price(MELEE) + ' Crowns' || p.keepOff || !/Crowns: 500/.test(p.crowns)) fails.push('WS-4 an open store shows ' + JSON.stringify({ keep: p.keepText, off: p.keepOff, crowns: p.crowns }));
    await page.click(`[data-hs-act="wd-pick"][data-look="${SHOW}"]`);
    await page.waitForTimeout(150);
    p = await pane(page);
    const short = price(SHOW) - 500;
    if (!p.keepOff || !new RegExp('Need ' + short + ' More Crowns').test(p.crowns)) fails.push('WS-4 a short balance leaves Keep ' + JSON.stringify({ off: p.keepOff, crowns: p.crowns }));
    p = await pane(page);
    if ((p.tiles.find((x) => x.look === STAFF) || {}).word !== 'For: Staff heroes') fails.push('WS-4 a kept look this weapon cannot wear reads ' + JSON.stringify(p.tiles.find((x) => x.look === STAFF)));
    await page.click(`[data-hs-act="wd-pick"][data-look="${STAFF}"]`);
    await page.waitForTimeout(150);
    p = await pane(page);
    if (p.keepShown || !/Owned by All Heroes/.test(p.text)) fails.push('WS-4 a kept look offers Keep again or does not say it is kept: ' + JSON.stringify({ keep: p.keepShown }));
    await page.click(`[data-hs-act="wd-pick"][data-look="${MELEE}"]`);
    await page.waitForTimeout(150);
    await page.click('[data-hs-win="shop"] [data-hs-act="wd-keep"]');
    await page.waitForTimeout(900);
    const buys = s.calls.filter((c) => c.name === 'hr_crown_store_buy');
    const row = CROWN_STORE.find((r) => r.look === MELEE);
    if (buys.length !== 1 || buys[0].body.p_item !== row.item || buys[0].body.p_price_seen !== row.crowns || buys[0].body.p_slot !== 0) fails.push('WS-4 Keep sent ' + JSON.stringify(buys.map((c) => c.body)));
    s.env.crowns = crowns(true, 500 - row.crowns < 0 ? 0 : 500 - row.crowns, [STAFF, MELEE]);
    await push(page, s);
    await wait(page, () => true, null, 100);
    p = await pane(page);
    if ((p.tiles.find((x) => x.look === MELEE) || {}).word !== 'Owned') fails.push('WS-4 a look the account keeps reads ' + JSON.stringify(p.tiles.find((x) => x.look === MELEE)));
    if (errors.length) fails.push('WS-1 console errors: ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
    return fails;
  } finally {
    server.close();
  }
}

const MUTANTS = [
  ['a boss\'s room forgets a member\'s weapon (WS-D)', 'src/shell/windows/boss-room.js', 'h.look && h.look.role, h.look && h.look.weapon)', 'h.look && h.look.role)'],
  ['the World draws a look\'s own weapon for every role (WS-D)', 'src/data/hunt-outfits.js', '  if (vs && Object.hasOwn(ROLE_OUTFIT, role)) return vs[role] || OUTFITS[ROLE_OUTFIT[role]];', '  if (vs && Object.hasOwn(ROLE_OUTFIT, role)) return vs[role] || OUTFITS[outfit];'],
  ['a scythe hero is told a look without a scythe is its own (WS-D)', 'src/data/hunt-outfits.js', "Object.hasOwn(WEAPON_OUTFIT, weapon) ? weapon : role;", 'Object.hasOwn(WEAPON_OUTFIT, weapon) ? role : role;'],
  ['a look with no version is equippable (WS-2)', 'src/shell/windows/wardrobe.js', "    canEquip: state === 'premium' || state === 'kept',", "    canEquip: state !== 'worn' && state !== 'unknown',"],
  ['a look with no version is hidden (WS-1)', 'src/shell/windows/wardrobe.js', '  return WARDROBE_IDS.map((id) => lookFacts(id, o, role, c));', '  return WARDROBE_IDS.map((id) => lookFacts(id, o, role, c)).filter((f) => f.state !== \'no_version\');'],
  ['Take off sends the worn look again (WS-5)', 'src/shell/windows/wardrobe.js', '() => cs.saveOutfit(null)', '() => cs.saveOutfit(f.id)'],
  ['a closed store shows its prices (WS-3)', 'src/shell/windows/wardrobe.js', '  const offer = c && c.open ? c.store.get(id) || null : null;', '  const offer = c ? c.store.get(id) || null : null;'],
  ['Keep sends a price of its own (WS-4)', 'src/session/crown-intents.js', 'p_price_seen: offer.crowns,', 'p_price_seen: 1,'],
  ['a short balance can press Keep (WS-4)', 'src/shell/windows/wardrobe.js', "  const keepWhy = !shown ? null : c.balance === null ? t('shop.wd_loading') : short ? t('shop.wd_short', { crowns: whole(short) }) : spent ? t('shop.wd_day') : null;", "  const keepWhy = !shown ? null : spent ? t('shop.wd_day') : null;"],
  ['Equip stays on in flight (WS-2)', 'src/shell/windows/wardrobe.js', "  prop(eq, 'disabled', sc.pending || !f.canEquip);", "  prop(eq, 'disabled', !f.canEquip);"],
  ['a kept look offers Keep again (WS-4)', 'src/shell/windows/wardrobe.js', '  const shown = !!offer && !kept;', '  const shown = !!offer;'],
  ['the crowns section reads the switch as open (WS-3)', 'src/session/crowns-sections.js', '    open: c.open === true,', '    open: true,'],
];

async function main() {
  if (!process.argv.includes('--mutate')) {
    const fails = await checks(null);
    for (const f of fails) console.log('  ✗ ' + f);
    console.log(fails.length ? 'wardrobe-shop: ' + fails.length + ' rule(s) RED'
      : 'wardrobe-shop: the looks this weapon wears on two shelves, the rest on Other weapons saying who they are for, one Equip, Take off on the worn look, no price while the store is closed, Keep at the server\'s price while open');
    process.exit(fails.length ? 1 : 0);
  }
  const clean = await cleanControl(() => checks(null));
  console.log(clean.line);
  if (clean.code) process.exit(clean.code);
  const counts = { caught: 0, harness: 0, escaped: 0 };
  for (const [name, file, from, to] of MUTANTS) {
    const text = await readFile(join(ROOT, file), 'utf8');
    if (text.split(from).length !== 2) { console.log('  ✗ ' + name + ' — HARNESS: anchor not found once in ' + file); counts.harness++; continue; }
    const planted = text.replace(from, () => to);
    /* a data module the pure rules read in this process is judged on its own text too */
    const v = await judge(async () => (file === 'src/data/hunt-outfits.js' ? await pureOnAsync(planted) : file === 'src/shell/windows/boss-room.js' ? await roomOn(planted) : []).concat(await checks({ [file]: planted })));
    console.log(report(name, v, counts));
  }
  console.log('wardrobe-shop --mutate: ' + counts.caught + ' caught, ' + counts.escaped + ' escaped, ' + counts.harness + ' harness');
  process.exit(exitOf(counts));
}

/* WS-D against a planted boss-room.js: loaded from its planted text, its own imports read where they stand */
async function roomOn(text) {
  const { writeFile, mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const dir = await mkdtemp(join(tmpdir(), 'ws-')), f = join(dir, 'boss-room.mjs'), home = pathToFileURL(join(ROOT, 'src/shell/windows/boss-room.js'));
  await writeFile(f, text.replace(/ from '(\.[^']+)'/g, (_, at) => " from '" + new URL(at, home).href + "'"));
  try { return pure((await import(pathToFileURL(f).href)).lookOf); } finally { await rm(dir, { recursive: true, force: true }); }
}

/* WS-D against a planted hunt-outfits.js: the module loaded from its planted text */
async function pureOnAsync(text) {
  const { writeFile, mkdtemp, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const dir = await mkdtemp(join(tmpdir(), 'ws-'));
  const f = join(dir, 'hunt-outfits.mjs');
  await writeFile(f, text);
  try {
    const m = await import(pathToFileURL(f).href);
    const fails = [];
    for (const [id, vs] of Object.entries(m.OUTFIT_VERSIONS)) for (const role of Object.keys(m.ROLE_OUTFIT)) {
      if (m.outfitSprite(id, role) !== (vs[role] || m.OUTFITS[m.ROLE_OUTFIT[role]])) { fails.push(`WS-D ${id} worn by a ${role} draws ${m.outfitSprite(id, role)}`); break; }
    }
    for (const w of Object.keys(m.WEAPON_OUTFIT)) if (m.hasVersion('bellfounder', m.WEAPON_ROLE[w], w)) fails.push(`WS-D bellfounder has no ${w}, and says it has`);
    return fails;
  } finally { await rm(dir, { recursive: true, force: true }); }
}

main().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(2); });
