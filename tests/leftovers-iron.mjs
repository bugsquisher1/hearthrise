#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/leftovers-iron.mjs — THE LAST WINDOWS UNDER THE NEW INTERFACE (?ui=iron; the owner's leftover screens, 2026-12-22): the Great Hearth
// (src/shell/windows/hearth-iron.js, town-iron/firebox.js), Choose a Side (faction-join-iron.js, town-iron/camp.js), the Faction page's road
// (character/iron-faction.js) and the Shop's Wardrobe (shop-iron/wardrobe.js).
//
//   node tests/leftovers-iron.mjs                 every rule, in the real page on a stub server
//   node tests/leftovers-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                               the windows at each size, for the visual gate
//   ... --only LO-4,LO-5                          those rules alone, while one of them is being fixed (never the record run)
//
//   LO-1  the Great Hearth at 1366×768 and 1920×1080: the fire is drawn, the Remains stand inside the picture clear of each other, the panel needs no
//         sideways room, the press is in view over no action bar
//   LO-2  what a burn would add is the server's own arithmetic: one press sends hr_flame_burn for the picked Remains and the units it promised; picking sends
//         nothing; a full fire can't be fed; while a hero hunts Auto-burn is held and says why; with no Remains the window says so
//   LO-3  the switch off: the live Hearth, Choose a Side and Wardrobe as they were, and the new drawings and their words never asked for
//   LO-4  Choose a Side at both sizes: the road is drawn with both sides' banners inside it, every press in view without a scroll
//   LO-5  it says what joining costs, a side's press asks first and one Join is sent; the party then walks to the side it joined, and Close closes; no
//         other hero's view opens it again, and a side joined on another device closes it
//   LO-6  the Faction page's road, joined and changing: each hero stands where the server's own standing puts it, and a press's question stays in view
//   LO-7  the Wardrobe at both sizes, the Crowns store closed and open: every look stands on its board, no name is cut, the figure and its back in the
//         mirror are drawn, every fact and press is in view
//   LO-8  picking and turning send nothing; Equip and Unequip send one hr_outfit_set each; no Crowns word shows while the store is closed; Keep asks
//         first and sends one hr_crown_store_buy at the price shown; a short balance and a lapsed Premium say so
//   LO-10 the browser window made small and large again: the action bar and the dock are back, and no waiting Rare was opened unseen (T133, T136)
//   LO-11 another player's hero keeps its look in the Party list after it leaves the hunt (T128)
//   LO-9  Tamsin's Tally: her presses are the new interface's, each task and its ground take one line, a task of five has five marks
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-73 | The last windows under the new interface - drawn and in view, one intent a press, the server's own numbers
// ci-run: node tests/leftovers-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/leftovers-iron.mjs --mutate
// mutant-anchors: src/shell/windows/hearth-iron.js src/shell/windows/hearth.js src/shell/windows/town-iron/firebox.js src/shell/hero-face.js src/shell/windows/shop-iron.js src/styles/iron-town.css src/shell/windows/faction-join.js src/shell/windows/faction-join-iron.js src/shell/windows/town-iron/camp.js src/shell/windows/character/iron-faction.js src/shell/windows/shop-iron/wardrobe.js src/styles/iron-shop.css src/shell/windows/wardrobe.js src/shell/widgets/iron-party.js src/render/ui-skin.js src/shell/shell.js src/shell/windows/tally.js src/data/shell-windows.js
// mutant-anchors: src/shell/windows/town-iron/camp.js src/shell/windows/character/iron-faction.js src/shell/windows/shop-iron/wardrobe.js src/styles/iron-shop.css src/shell/windows/tally.js src/data/shell-windows.js src/render/ui-skin.js src/shell/shell.js src/shell/widgets/iron-party.js
// ════════════════════════════════════════════════════════════════════════
import { wait, sent, pageRun, plain, mutate, pushEnvelope } from './_alpha-windows.mjs';
import { party, inHunt } from './_social-scenes.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { CROWN_STORE } from '../src/data/crown-store.js';
import { OUTFIT_ROWS } from '../src/data/outfits.js';
import { hasVersion } from '../src/data/hunt-outfits.js';
import { burn, burnSpare, decayPpm, luckPm, roomMpts } from '../src/core/inner-flame.js';

const SIZES = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }], LAPTOP = { width: 1366, height: 641 };   // LAPTOP: 768 less the browser's own bars
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const LEVEL = 31, FUEL = { bones: 24, big_bones: 24, bone_chips: 24, grave_dust: 24, razor_claw: 70 };
const flame = (height, o = {}) => ({ level: 7, height, room: roomMpts(7), luck_pm: luckPm(height), burn_ppm: decayPpm(7), stoke: Object.assign({ keep: 'two_thirds', own_first: true, buy_per_day: 0, cap_hours_pm: 0, sell_rest: false, burn_bones: true, keep_bones: 1000 }, o), fuel: FUEL, hunts: [] });
const inTown = (e) => {
  for (const k of HUNT) delete e[k];
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(LEVEL), gold: 90000, gold_v: 9 });
  e.gold = 90000;
};
const hearth = (height = 9000, o = {}) => (e) => {
  inTown(e);
  e.flame = flame(height, o);
  e.inventory = Object.assign({}, e.inventory, { bones: 101, big_bones: 6, bone_chips: 86, grave_dust: 96 });
  e.bank = Object.assign({}, e.bank, { bones: 409, bone_chips: 128 });
  e.hearth_fire = { marks: 3, of: 5, fuel: 40000, goal: 70000, need: 1240, pm: 1190, full: false, next: { id: 'hr1', starts: new Date(Date.parse(e.now) + 76 * 36e5).toISOString(), ends: new Date(Date.parse(e.now) + 148 * 36e5).toISOString() }, lit: null };
};

/* the same account with its hero out on a hunt: the fixture's own */
const hunting = (env) => (e) => { const keep = HUNT.map((k) => [k, e[k]]), st = e.state; env(e); for (const [k, v] of keep) e[k] = v; e.state = st; };

const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
const w = (id) => '[data-hs-win="' + id + '"] ';
/* open by its door's own name: the Hearth has no key, its stand in town opens it */
const openById = (page, id) => page.evaluate((i) => { const b = document.createElement('button'); b.setAttribute('data-hs-open', i); document.querySelector('.hs-launchers').appendChild(b); b.click(); b.remove(); }, id);
const show = async (page, id) => { await openById(page, id); return wait(page, (q) => { const r = document.querySelector(q + '.is-iron'), c = r && r.querySelector('.ti-scene canvas'); return !!c && c.width > 100 && getComputedStyle(r.querySelector('.ti-scene')).position === 'relative'; }, w(id), 12000); };
const words = (page, q) => page.$eval(q, (e) => e.innerText.replace(/\s+/g, ' ').trim());

/* the place and its counter as a player sees them (tests/town-iron.mjs LOOK's rules) */
const LOOK = ([q, things]) => {
  const root = document.querySelector(q + '.is-iron'), scene = root.querySelector('.ti-scene'), s = scene.getBoundingClientRect(), win = root.closest('.hs-win').getBoundingClientRect(), bar = document.querySelector('.hb-bar');
  const c = scene.querySelector('canvas'), px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set();
  for (let i = 0; i < px.length; i += 4 * 97) if (px[i + 3]) seen.add(px[i] << 16 | px[i + 1] << 8 | px[i + 2]);
  const signs = Array.from(scene.querySelectorAll(things)).filter((e) => e.getClientRects().length).map((e) => ({ is: e.innerText.replace(/\s+/g, ' ').slice(0, 24), b: e.getBoundingClientRect() }));
  const out = signs.filter(({ b }) => b.left < s.left - 1 || b.right > s.right + 1 || b.top < s.top - 1 || b.bottom > s.bottom + 1).map((x) => x.is);
  const over = signs.flatMap((x, i) => signs.slice(i + 1).filter((y) => Math.min(x.b.right, y.b.right) - Math.max(x.b.left, y.b.left) > 3 && Math.min(x.b.bottom, y.b.bottom) - Math.max(x.b.top, y.b.top) > 3).map((y) => x.is + ' / ' + y.is));
  const f = root.querySelector('.ti-foot, .ti-between .ti-side-do').getBoundingClientRect(), pan = root.querySelector('.ti-pan, .ti-sides');
  return { colors: seen.size, signs: signs.length, out, over, foot: f.height > 20 && f.bottom <= win.bottom + 1, wide: pan.scrollWidth <= pan.clientWidth + 1, pan: Math.round(pan.clientHeight), scrolls: pan.scrollHeight - pan.clientHeight, bar: !!bar && bar.getClientRects().length > 0 && win.bottom > bar.getBoundingClientRect().top + 1 };
};

/* the server's own section (supabase hr_faction_section), its numbers the catalogue's (src/data/factions.js) */
const HOUR = 3600000, DAY = 24 * HOUR, PIECES = [['flamebearer', 'first_flame', 40], ['flamebearer_shield', 'first_flame', 200], ['flamebearer_light', 'first_flame', 600], ['emberkeeper', 'last_ember', 40], ['emberkeeper_lantern', 'last_ember', 200], ['emberkeeper_coal', 'last_ember', 600]];
const sides = (e, o = {}) => ({ faction: o.side || null, can_join: !!o.canJoin, joined_at: null, swap: o.swap ? { to: 'last_ember', started_at: null, ms: o.swap * HOUR, need_ms: 40 * HOUR } : null,
  swap_ready_at: o.side ? new Date(Date.parse(e.now) + (o.left === undefined ? 7 : o.left) * DAY).toISOString() : null, standing: { last_ember: 0, first_flame: (o.hours || 0) * HOUR }, today_ms: 0, day_cap_ms: DAY,
  pieces: PIECES.map(([id, faction, h]) => ({ id, faction, need_ms: h * HOUR, held: (o.held || []).includes(id) })), swap_need_ms: 40 * HOUR, cooldown_ms: 7 * DAY });
const faction = (o) => (e) => { inTown(e); e.factions = sides(e, o); };
/* the choice opens by itself; its picture is in once its heroes are */
const joinUp = (page) => wait(page, (q) => { const r = document.querySelector(q + '.is-iron'); return !!r && r.querySelectorAll('.ti-side').length === 2 && r.querySelectorAll('.ti-scene canvas').length > 8; }, w('faction-join'), 15000);

async function joinLooks(open, shot, fails) {
  for (const viewport of [LAPTOP, ...SIZES]) {
    const at = ' at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: faction({ canJoin: true }), shippedFonts: true });
    if (!up || !(await joinUp(page))) fails.push('LO-4 Choose a Side did not open by itself' + at);
    else {
      await page.mouse.move(5, 300);
      await page.waitForTimeout(900);
      const r = await page.evaluate(LOOK, [w('faction-join'), '.ti-cloth']);
      await shot(page, 'leftovers-join-' + viewport.width + 'x' + viewport.height);
      if (r.colors < 40 || r.signs !== 2 || r.out.length || !r.foot || !r.wide || r.scrolls > 1) fails.push('LO-4 Choose a Side' + at + ' reads ' + JSON.stringify(r));
    }
    if (errors.length) fails.push('LO-4 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
}

async function joinRules(open, shot, fails) {
  /* two heroes play at once, each on its own reading of the choice */
  const two = (e) => { faction({ canJoin: true })(e); e.account = Object.assign({}, e.account, { max_concurrent: 2 }); };
  const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: two }), W = w('faction-join');
  const joins = () => s.calls.filter((c) => c.name === 'hr_faction_join'), read = () => words(page, W + '.ti-sides');
  if (!up || !(await joinUp(page))) fails.push('LO-5 CONTROL: Choose a Side did not open');
  else {
    s.answer = { hr_faction_join: (b) => { s.env.factions = sides(s.env, { side: b.p_faction }); return { ok: true, faction: {} }; } };
    const said = await read();
    for (const re of ['First Flame Preserve what was', 'Last Ember Forge what comes next', 'Cost Free', 'Joins Every hero', 'Minimum Commitment 7 Days', 'Faction Change 40h of hunting', 'Combat Bonus None', 'Unlocks at 40h', 'Join the First Flame', 'Not Now', 'Join the Last Ember'])
      if (!new RegExp(re, 'i').test(said)) fails.push('LO-5 "' + re + '" is not in ' + JSON.stringify(said));
    await page.hover(W + '[data-tip="change"]');
    const card = await wait(page, () => /40h of hunting, all heroes together/i.test((document.querySelector('.hw-tip.is-on') || { innerText: '' }).innerText));
    if (!card) fails.push('LO-5 the change has no tooltip');
    await page.click(W + '[data-side="last_ember"]');
    await page.waitForTimeout(250);
    if (joins().length || !/Join the Last Ember\?.*Cancel Join/i.test(await read())) fails.push('LO-5 a side\'s press did not ask first: ' + JSON.stringify([joins().length, await read()]));
    await shot(page, 'leftovers-join-ask');
    await page.click(W + '[data-hs-act="fx-join-confirm"]');
    await wait(page, (q) => /Joined the Last Ember/i.test(document.querySelector(q).innerText), W + '.ti-between');
    if (joins().length !== 1 || joins()[0].body.p_faction !== 'last_ember') fails.push('LO-5 one Join sent ' + JSON.stringify(joins().map((c) => c.body)));
    const after = await read();
    if (!/Joined the Last Ember Standing 0h Next Reward Emberkeeper.* Unlocks at 40h Faction Change In 7 Days Close/i.test(after) || !/Not Joined/i.test(after) || (await page.$(W + '[data-hs-act="fx-join"]'))) fails.push('LO-5 joined, the window reads ' + JSON.stringify(after));
    /* the party crosses to its side: every hero ends on the right of the road */
    await page.waitForTimeout(6500);
    const stand = await page.evaluate((q) => { const c = document.querySelector(q + '.ti-canvas'), mid = c.getBoundingClientRect(); return Array.from(c.querySelectorAll('div.ti-live')).map((e) => Math.round(e.getBoundingClientRect().left - mid.left - mid.width / 2)); }, W);
    await shot(page, 'leftovers-join-joined');
    if (!stand.length || stand.some((x) => x < 40)) fails.push('LO-5 the party did not walk to the side it joined: ' + JSON.stringify(stand));
    await page.click(W + '[data-hs-act="fx-not-now"]');
    if (!(await wait(page, () => !document.querySelector('[data-hs-win="faction-join"]:not(.is-leaving)')))) fails.push('LO-5 Close left the window open');
    /* the choice was every hero's: one not viewed since still holds the reading from before it until its own answer lands, and must not ask or say it
       again (town review T52) */
    await page.route(/hr-accrue|hr_load/, async (r) => { await new Promise((ok) => setTimeout(ok, 1200)); await r.fallback(); });
    await page.click('.char-tab[data-slot="1"]');
    if (await wait(page, () => document.querySelector('[data-hs-win="faction-join"]:not(.is-leaving)'), null, 2500)) fails.push('LO-5 viewing another hero after the Join opened the window again: ' + JSON.stringify(await words(page, W + '.hs-win-body')));
  }
  if (errors.length) fails.push('LO-5 console errors: ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
  /* joined on another device while the choice stood open here: it closes, for nobody pressed Join in it */
  const o = await open({ viewport: SIZES[0], before: iron, mutateEnv: faction({ canJoin: true }) });
  if (!o.up || !(await joinUp(o.page))) fails.push('LO-5 CONTROL: Choose a Side did not open a second time');
  else {
    o.s.env.factions = sides(o.s.env, { side: 'first_flame' });
    await pushEnvelope(o.page, o.s);
    if (!(await wait(o.page, () => !document.querySelector('[data-hs-win="faction-join"]:not(.is-leaving)'), null, 2500))) fails.push('LO-5 a side joined elsewhere left the window standing: ' + JSON.stringify(await words(o.page, W + '.ti-sides')));
  }
  await o.ctx.close();
}

/* the Faction page: the road over the approved columns, the heroes where the server's own numbers put them */
const factionUp = async (page) => {
  if (!(await page.$(w('character')))) await page.keyboard.press('c');
  await wait(page, (q) => document.querySelector(q + '.ik-tab[data-tab="faction"]'), w('character'), 12000);
  await page.click(w('character') + '.ik-tab[data-tab="faction"]');
  return wait(page, (q) => document.querySelectorAll(q + '.ic-road canvas').length > 8, w('character'), 12000);
};
const ROAD = ([q, press]) => {
  const pane = document.querySelector(q + '[data-pane="faction"]'), road = pane.querySelector('.ic-road'), b = road.getBoundingClientRect(), p = pane.querySelector(press);
  return { tall: Math.round(b.height), grew: !!pane.closest('.ic').style.height, short: pane.closest('.ic').getAttribute('data-form') === 'short', full: road.querySelector('canvas').getBoundingClientRect().width >= b.width - 2, stand: Array.from(road.querySelectorAll('div.ti-live')).map((e) => Math.round((e.getBoundingClientRect().left - b.left - b.width / 2) / 2)),
    press: !p ? 'none' : p.getBoundingClientRect().bottom <= pane.getBoundingClientRect().bottom + 1 ? 'in view' : 'out of view', scrolls: Math.max(0, ...[pane, pane.parentElement].map((e) => (/auto|scroll/.test(getComputedStyle(e).overflowY) ? e.scrollHeight - e.clientHeight : 0))) };
};
async function factionLooks(open, shot, fails) {
  for (const [name, o, want, press, re] of [['joined', { side: 'first_flame', hours: 212, left: -16, held: ['flamebearer'] }, -62, '[data-hs-act="fx-swap"]', /First Flame Preserve what was Joined Standing 212h.*Flamebearer Unlocked/i],
    ['changing', { side: 'first_flame', hours: 64, left: 0, swap: 17, held: ['flamebearer'] }, -9, '[data-hs-act="fx-cancel"]', /Last Ember Forge what comes next Changing.*Faction Change 17h \/ 40h Hours Counted On Last Ember Grounds/i]]) {
    for (const viewport of name === 'joined' ? SIZES : SIZES.slice(0, 1)) {
      const at = ' (' + name + ') at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: faction(o), shippedFonts: true });
      if (!up || !(await factionUp(page))) fails.push('LO-6 the Faction page has no road' + at);
      else {
        await page.mouse.move(5, 300);
        await page.waitForTimeout(name === 'changing' ? 3500 : 900);
        const r = await page.evaluate(ROAD, [w('character'), press]), said = await words(page, w('character') + '[data-pane="faction"]');
        await shot(page, 'leftovers-faction-' + name + '-' + viewport.width);
        if (r.tall !== (r.short ? 112 : 160) || r.grew || !r.full || r.press !== 'in view' || r.scrolls > 1 || !r.stand.length || r.stand.some((x) => Math.abs(x - want) > 2)) fails.push('LO-6 the road' + at + ' reads ' + JSON.stringify(r) + ', the heroes belong at ' + want);
        if (!re.test(said)) fails.push('LO-6 the page' + at + ' reads ' + JSON.stringify(said));
        /* the question a press asks keeps its answers in view too */
        await page.click(w('character') + '[data-pane="faction"] ' + press);
        await page.waitForTimeout(400);
        const ask = await page.evaluate(ROAD, [w('character'), '[data-hs-act="fx-confirm"]']);
        await shot(page, 'leftovers-faction-' + name + '-ask-' + viewport.width);
        if (ask.press !== 'in view' || ask.scrolls > 1 || ask.grew) fails.push('LO-6 the question' + at + ' reads ' + JSON.stringify(ask));
      }
      if (errors.length) fails.push('LO-6 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }
  }
}

/* the Wardrobe: the fixture's hero swings a sword (melee_dps); Premium gives every shop look, the store is closed unless `store` opens it */
const LOOKS = Object.keys(OUTFIT_ROWS).filter((id) => OUTFIT_ROWS[id].shop), BASE = ['knight', 'berserker', 'ranger', 'sorcerer', 'druid'], WORN = 'frost_reaver', PLACE = 'pine_feller', STAFF = 'grave_warden';
const wardrobe = (o = {}) => (e) => {
  inTown(e);
  if (o.heroes) { e.name = 'Ada Thorn'; e.hero_slots = Array.from({ length: o.heroes }, (_, i) => i); e.account = Object.assign({}, e.account, { max_concurrent: o.heroes }); }
  e.outfit = { worn: o.worn === undefined ? WORN : o.worn, base: { head: 13, body: 5, legs: 3, feet: 0 }, owned: BASE.concat(o.premium === false ? o.kept || [] : LOOKS) };
  e.crowns = { open: !!o.open, balance: o.balance === undefined ? 1250 : o.balance, version: 1, owned: o.kept || [], per_day: 10, today: o.today || 0, store: CROWN_STORE.map((r) => ({ item: r.item, kind: r.kind, look: r.look, crowns: r.crowns })) };
};
const S = w('shop');
const wardrobeUp = async (page) => {
  await openById(page, 'shop');
  if (!(await wait(page, (q) => document.querySelector(q + '.sp-sign[data-tab="wardrobe"]'), S, 12000))) return false;
  await page.click(S + '.sp-sign[data-tab="wardrobe"]');
  return wait(page, (q) => document.querySelectorAll(q + '.sp-look canvas[data-gen]').length > 15 && document.querySelector(q + '.sp-room canvas'), S, 12000);
};
const FITTING = (q) => {
  const root = document.querySelector(q + '.sp'), win = root.closest('.hs-win').getBoundingClientRect(), box = (e) => (typeof e === 'string' ? root.querySelector(e) : e).getBoundingClientRect(), st = box('.sp-stage'), looks = Array.from(root.querySelectorAll('.sp-look'));
  const inked = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lo = -1; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) lo = Math.floor(i / 4 / c.width); return lo; };
  const pan = root.querySelector('.sp-pan'), acts = box('.sp-acts'), me = root.querySelector('.sp-me'), back = root.querySelector('.sp-back');
  /* the heroes at the counter: each name whole, on one line under its face */
  const who = Array.from(root.querySelectorAll('.sp-who > button')), names = who.map((b) => { const f = box(b.querySelector('.sp-face')), n = b.lastElementChild, r = box(n); return r.top >= f.bottom - 1 && r.height < 24 && n.scrollWidth <= n.clientWidth + 1 && r.right <= box(b).right + 1; });
  const top = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) return Math.floor(i / 4 / c.width); return 99; };
  return { face: Array.from(root.querySelectorAll('.sp-who canvas')).every((c) => top(c) < 8), who: names.length + (names.every(Boolean) ? ' named under their faces' : ' ' + JSON.stringify(names)), looks: looks.length, feet: [...new Set(looks.map((b) => inked(b.querySelector('canvas'))))], cut: looks.filter((b) => { const n = b.querySelector('.sp-bd'); return n.scrollWidth > n.clientWidth + 1; }).map((b) => b.innerText),
    stage: Math.round(st.height), wall: Math.round(box('.sp-room canvas').height), front: inked(me) > 50, behind: inked(back) > 50 && me.toDataURL() !== back.toDataURL(), acts: acts.height > 20 && acts.bottom <= win.bottom + 1,
    scrolls: Math.max(0, pan.scrollHeight - pan.clientHeight), purse: box('.sp-purse').height > 0 };
};
async function wardrobeLooks(open, shot, fails) {
  for (const [name, o] of [['closed', { heroes: 4 }], ['open', { heroes: 4, open: true, kept: [PLACE] }], ['hunt', { heroes: 4 }]]) for (const viewport of name === 'hunt' ? [SIZES[0], { width: 1366, height: 718 }] : SIZES) {
    const at = ' (' + name + ') at ' + viewport.width + 'x' + viewport.height, { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: name === 'hunt' ? hunting(wardrobe(o)) : wardrobe(o), shippedFonts: true });
    if (!up || !(await wardrobeUp(page))) fails.push('LO-7 the Wardrobe did not open' + at);
    else {
      await page.mouse.move(5, 300);
      if (name === 'open') await page.click(S + '[data-look="barrow_graveknight"]');
      await page.mouse.move(5, 300);
      await page.waitForTimeout(900);
      const r = await page.evaluate(FITTING, S), tall = viewport.height >= 900;
      await shot(page, 'leftovers-wardrobe-' + name + '-' + viewport.width);
      if (r.who !== '4 named under their faces' || !r.face || r.looks !== LOOKS.length || r.feet.join() !== '52' || r.cut.length || r.stage !== (viewport.height < 768 ? 130 : name === 'open' ? (tall ? 298 : 156) : tall ? 316 : 174) || r.wall < r.stage - 2 || !r.front || !r.behind || !r.acts || r.scrolls > 1 || r.purse !== tall) fails.push('LO-7 the Wardrobe' + at + ' reads ' + JSON.stringify(r));
    }
    if (errors.length) fails.push('LO-7 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
}

async function wardrobeRules(open, shot, fails) {
  const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: wardrobe() }), sets = () => sent(s, 'hr_outfit_set').map((c) => c.body), keeps = () => sent(s, 'hr_crown_store_buy').map((c) => c.body);
  const read = () => words(page, S + '.sp-counter'), pick = async (id) => { await page.click(S + '.sp-look[data-look="' + id + '"]'); await page.waitForTimeout(200); };
  const push = async (o) => { wardrobe(o)(s.env); await page.evaluate(([env]) => window.__hub.send('hr:' + '11111111-2222-3333-4444-555555555555' + ':0', { t: 'state', frame: env.version, env }), [s.next()]); await page.waitForTimeout(500); };
  if (!up || !(await wardrobeUp(page))) fails.push('LO-8 CONTROL: the Wardrobe did not open');
  else {
    s.answer = { hr_outfit_set: (b) => { s.env.outfit.worn = b.p_outfit; return { ok: true }; }, hr_crown_store_buy: (b) => { const r = CROWN_STORE.find((x) => x.item === b.p_item); s.env.crowns.owned.push(r.look); s.env.crowns.balance -= r.crowns; return Object.assign(s.next(), { ok: true, charged: { item: b.p_item, crowns: b.p_price_seen } }); } };
    const all = await words(page, S + '.sp'), counts = [LOOKS.length, LOOKS.filter((id) => OUTFIT_ROWS[id].shop === 'show').length, LOOKS.filter((id) => OUTFIT_ROWS[id].shop === 'place').length];
    if (!new RegExp('All ?' + counts[0] + ' Showpieces ?' + counts[1] + ' Regional Looks ?' + counts[2] + ' Showpieces Available With Premium', 'i').test(all) || !/Other Weapons: Staff Staff Heroes Only/i.test(all)) fails.push('LO-8 the shelves read ' + JSON.stringify(all.slice(0, 400)));
    if (/Crowns|Kept/i.test(all)) fails.push('LO-8 the store is closed and a price shows: ' + JSON.stringify(all));
    if (!/Frost Reaver Cosmetic Only Weapon Every weapon except Javelin, Scythe, Grimoire Dyeable Armor, Fur Available While Premium is active Replaces .+ Unequip$/i.test(await read())) fails.push('LO-8 the worn look reads ' + JSON.stringify(await read()));
    await pick(STAFF);
    if (!/Weapon Staff heroes only/i.test(await read()) || !(await page.$(S + '[data-hs-act="wd-equip"]:disabled'))) fails.push('LO-8 a staff look on a sword hero reads ' + JSON.stringify(await read()));
    await pick(PLACE);
    if (sets().length) fails.push('LO-8 picking sent ' + JSON.stringify(sets()));
    /* the figure breathes, so one picture after a press differs from one before it by itself: every breath of the back is seen first, and none comes back */
    const breaths = async () => { const seen = new Set(); for (let i = 0; i < 20; i++) { seen.add(await page.$eval(S + '.sp-back', (c) => c.toDataURL())); await page.waitForTimeout(200); } return seen; }, before = await breaths();
    await page.click(S + '[data-hs-act="wd-turn"]');
    await page.waitForTimeout(150);
    if ([...(await breaths())].some((x) => before.has(x))) fails.push('LO-8 Turn did not turn the figure in the mirror');
    await page.click(S + '[data-hs-act="wd-equip"]');
    await page.waitForTimeout(900);
    if (sets().length !== 1 || sets()[0].p_outfit !== PLACE) fails.push('LO-8 Equip sent ' + JSON.stringify(sets()));
    if (!(await page.$(S + '.sp-look[data-look="' + PLACE + '"] .sp-flag.is-on')) || !/Unequip/i.test(await read())) fails.push('LO-8 the look put on is not shown as worn: ' + JSON.stringify(await read()));
    if (!/Pine Feller equipped\./.test(await read())) fails.push('LO-8 Equip did not say what it did: ' + JSON.stringify(await read()));
    await page.click(S + '[data-hs-act="wd-off"]');
    await page.waitForTimeout(900);
    if (!/Pine Feller unequipped\./.test(await read())) fails.push('LO-8 Unequip did not say what it did: ' + JSON.stringify(await read()));
    if (sets().length !== 2 || sets()[1].p_outfit !== null) fails.push('LO-8 Unequip sent ' + JSON.stringify(sets()));
    /* THE STORE OPENS: a price a look, Keep asks before a Crown is spent */
    await push({ open: true, balance: 1250 });
    const price = CROWN_STORE.find((r) => r.look === PLACE).crowns;
    if (!new RegExp('Crowns 1,250 .*Keep \u2014 ' + price + ' Crowns', 'i').test(await read())) fails.push('LO-8 the open store reads ' + JSON.stringify(await read()));
    await page.click(S + '[data-hs-act="wd-keep"]');
    await page.waitForTimeout(250);
    await shot(page, 'leftovers-wardrobe-ask');
    if (keeps().length || !new RegExp('Keep Pine Feller for ' + price + ' Crowns\\? Available To Every hero Crowns After Purchase ' + (1250 - price) + ' Cancel Keep', 'i').test(await read())) fails.push('LO-8 Keep did not ask first: ' + JSON.stringify([keeps().length, await read()]));
    await page.click(S + '[data-hs-act="confirm-yes"]');
    await page.waitForTimeout(900);
    if (keeps().length !== 1 || keeps()[0].p_price_seen !== price || !/Available Owned by All Heroes/i.test(await read()) || (await page.$(S + '[data-hs-act="wd-keep"]'))) fails.push('LO-8 one Keep sent ' + JSON.stringify([keeps(), await read()]));
    if (!/Owned ?1/i.test(await words(page, S + '.sp-cats'))) fails.push('LO-8 the Kept shelf is not offered: ' + JSON.stringify(await words(page, S + '.sp-cats')));
    /* a balance short of the price, then Premium lapsed with one look kept */
    await push({ open: true, balance: 150, worn: null });
    await pick('barrow_graveknight');
    if (!/Need \d+ More Crowns/i.test(await read()) || !(await page.$(S + '[data-hs-act="wd-keep"]:disabled'))) fails.push('LO-8 a short balance reads ' + JSON.stringify(await read()));
    await push({ premium: false, kept: ['hold_captain'], worn: null });
    const lapsed = await words(page, S + '.sp-case');
    await shot(page, 'leftovers-wardrobe-lapsed');
    if (!/Showpieces Requires Premium/i.test(lapsed) || !/Available Requires Premium/i.test(await read()) || !(await page.$(S + '.sp-look.is-lock .sp-pad')) || (await page.$(S + '.sp-look[data-look="hold_captain"] .sp-pad'))) fails.push('LO-8 without Premium the shelves read ' + JSON.stringify([lapsed.slice(0, 200), await read()]));
  }
  if (errors.length) fails.push('LO-8 console errors: ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
  /* opened again it serves the hero on screen, not the one picked at the counter the last time */
  const o = await open({ viewport: SIZES[0], before: iron, mutateEnv: wardrobe({ heroes: 2 }) }), lit = () => o.page.$eval(S + '.sp-who > [aria-pressed="true"]', (b) => b.getAttribute('data-slot'));
  if (!o.up || !(await wardrobeUp(o.page))) fails.push('LO-8 CONTROL: the Wardrobe did not open for two heroes');
  else {
    await o.page.click(S + '.sp-who > [data-slot="1"]');
    await o.page.waitForTimeout(250);
    const picked = await lit();
    await o.page.keyboard.press('Escape');
    await wait(o.page, () => !document.querySelector('[data-hs-win="shop"]'));
    await wardrobeUp(o.page);
    if (picked !== '1' || (await lit()) !== '0') fails.push('LO-8 opened again the Wardrobe serves hero ' + (await lit()) + ' after ' + picked + ' was picked, with hero 0 on screen');
  }
  await o.ctx.close();
}

/* the fire as drawn, art px: how many columns it lights, and the hottest of its two outer ones */
const FIRE = (q) => {
  const c = document.querySelector(q + '.ti-canvas canvas'), k = c.width / Math.round(c.getBoundingClientRect().width / 4), W = Math.round(c.width / k), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, cols = [];
  for (let x = 40; x < W - 60; x++) { let n = 0; for (let y = 0; y < 108; y++) { const i = (Math.floor(y * k) * c.width + Math.floor(x * k)) * 4; if (d[i] > 225 && d[i + 1] > 110 && d[i + 2] < 110) n++; } cols.push(n); }
  const lit = cols.map((n, x) => (n > 1 ? x : -1)).filter((x) => x >= 0);
  return { wide: lit.length ? lit[lit.length - 1] - lit[0] + 1 : 0, edge: lit.length ? Math.max(cols[lit[0]], cols[lit[lit.length - 1]]) : 0 };
};
async function fireLooks(open, shot, fails) {
  const at = {};
  for (const height of [900, roomMpts(7)]) {
    const { ctx, page, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: hearth(height) });
    if (!up || !(await show(page, 'hearth'))) fails.push('LO-1 CONTROL: the Hearth did not open for its fire');
    else { await page.waitForTimeout(700); at[height] = await page.evaluate(FIRE, w('hearth')); await shot(page, 'leftovers-hearth-fire-' + height); }
    await ctx.close();
  }
  const low = at[900], full = at[roomMpts(7)];
  if (!low || !full || low.wide < 12 || low.wide > full.wide * 0.8 || low.edge > 8) fails.push('LO-1 a low fire is cut off at its sides, not smaller: ' + JSON.stringify({ low, full }));
}

async function hearthLooks(open, shot, fails) {
  /* Polish needs a row more than English: the lowest screen in a hunt fits it only by the panel's own steps */
  for (const [viewport, out, lang] of [[LAPTOP, ''], [SIZES[0], ''], [SIZES[1], ''], [SIZES[0], ' in a hunt'], [SIZES[0], ' in a hunt', 'pl-PL']]) {
    const at = ' at ' + viewport.width + 'x' + viewport.height + out + (lang ? ' in Polish' : ''), { ctx, page, errors, up } = await open({ viewport, before: lang ? async (pg) => { await iron(pg); await pg.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang); } : iron, mutateEnv: out ? hunting(hearth()) : hearth(), shippedFonts: true });
    if (!up || !(await show(page, 'hearth'))) fails.push('LO-1 the Hearth did not open' + at);
    else {
      await page.mouse.move(5, 300);
      await page.waitForTimeout(900);
      const r = await page.evaluate(LOOK, [w('hearth'), '.ti-rem, .ti-mark']);
      await shot(page, 'leftovers-hearth-' + viewport.width + 'x' + viewport.height + (out ? '-hunt' : '') + (lang ? '-pl' : ''));
      /* every row is in view, the last of them the Hearthrise's date (town review T51) */
      const said = await words(page, w('hearth') + '.ti-pan');
      if (r.scrolls > 1 || !(lang || /Hearthrise Next XP Bonus \+22% Fuel Required 1,240 Next Hearthrise \S+/i.test(said))) fails.push('LO-1 the panel' + at + ' is cut short: ' + JSON.stringify([r.scrolls, said]));
      if (r.colors < 40 || r.signs !== 7 || r.out.length || r.over.length || !r.foot || !r.wide || r.pan < 120 || r.bar !== (!out && viewport.height <= 768)) fails.push('LO-1 the Hearth' + at + ' reads ' + JSON.stringify(r));
    }
    if (errors.length) fails.push('LO-1 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
}

async function hearthRules(open, shot, fails) {
  {
    const { ctx, page, errors, s, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: (e) => { hearth()(e); e.hero_slots = [0]; }, shippedFonts: true });
    const burns = () => sent(s, 'hr_flame_burn');
    if (!up || !(await show(page, 'hearth'))) fails.push('LO-2 CONTROL: the Hearth did not open');
    else {
      s.answer = { hr_flame_burn: (b) => { s.env.flame = flame(s.env.flame.height + burn(s.env.flame.height, 7, b.p_count, FUEL[b.p_item], LEVEL).mpts); s.env.inventory[b.p_item] = 0; return { ok: true, burned: b.p_count, kept: 0, envelope: s.next() }; } };
      await page.click(w('hearth') + '.ti-rem[data-item="grave_dust"]');
      await page.waitForTimeout(250);
      const said = await words(page, w('hearth') + '.ti-counter'), plan = burn(9000, 7, 96, 24, LEVEL), pct = (pm) => String(pm / 10);
      for (const [what, re] of [['the Luck', 'Luck Rare Drop Chance'], ['the Luck\'s number', '\\+' + pct(luckPm(9000)) + '%'], ['the Luck after', 'Luck After Burning \\+' + pct(luckPm(plan.height)).replace('.', '\\.') + '%'], ['the press', 'Burn 96 Grave Dust']])
        if (!new RegExp(re, 'i').test(said)) fails.push('LO-2 ' + what + ' is not in ' + JSON.stringify(said));
      if (burns().length) fails.push('LO-2 picking sent ' + JSON.stringify(burns()));
      await page.click(w('hearth') + '[data-hs-act="flame-burn"]');
      await page.waitForTimeout(900);
      const b = burns();
      if (b.length !== 1 || b[0].body.p_item !== 'grave_dust' || b[0].body.p_count !== 96) fails.push('LO-2 one press sent ' + JSON.stringify(b.map((x) => x.body)));
      const after = await words(page, w('hearth') + '.ti-counter');
      if (!/Burned 96/.test(after) || !after.includes('+' + pct(luckPm(plan.height)) + '%')) fails.push('LO-2 after the burn the counter reads ' + JSON.stringify(after));
      /* what Auto-Burn never takes is said on its heading's tooltip (a player's question, 2026-12-24: Keep Full, a bag of Bones and a low fire) */
      await page.hover(w('hearth') + '[data-tip="auto"]'); await page.waitForTimeout(500);
      const taken = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
      if (!/Burned by Hand Only Big Bones, Grave Dust/i.test(taken)) fails.push('LO-2 what Auto-Burn never takes is not said: ' + JSON.stringify(taken.slice(-400)));
      /* the answer stands on the Remains' own heading, over nothing, and the panel still holds every row */
      const line = await page.evaluate((q) => { const r = document.querySelector(q), p = r.querySelector('.ti-pan'), m = r.querySelector('.ik-sec > .ti-said'); return { on: m ? m.parentElement.innerText.replace(/\s+/g, ' ') : '', scrolls: p.scrollHeight - p.clientHeight }; }, w('hearth') + '.is-iron');
      if (!/^Remains Burned 96$/i.test(line.on) || line.scrolls > 1) fails.push('LO-2 the burn\'s answer reads ' + JSON.stringify(line));
      await shot(page, 'leftovers-hearth-burned');
      /* the town's fuel is counted once a minute: the row says so until the server's next number */
      if (!/Fuel Required Updating/i.test(after)) fails.push('LO-2 after the burn Fuel Required reads ' + JSON.stringify(after));
      s.env.hearth_fire.need = 1144;
      await pushEnvelope(page, s);
      if (!(await wait(page, (q) => /Fuel Required\s+1,144/i.test(document.querySelector(q).innerText), w('hearth') + '.ti-pan', 3000))) fails.push('LO-2 the new count is not shown: ' + JSON.stringify(await words(page, w('hearth') + '.ti-pan')));
      /* a setting answers by its own mark, with no line of words under it */
      s.answer.hr_flame_stoke_set = (q) => { s.env.flame.stoke = q.p_rule; return { ok: true, envelope: s.next() }; };
      const mark = w('hearth') + '[data-hs-act="flame-sell-rest"]', lit = () => page.$eval(mark, (e) => e.matches('.is-on, :checked, [aria-pressed="true"], [aria-checked="true"]') || !!e.querySelector(':checked'));
      const was = await lit();
      await page.click(mark);
      await page.waitForTimeout(900);
      const rule = sent(s, 'hr_flame_stoke_set'), now = await words(page, w('hearth') + '.ti-counter');
      if (rule.length !== 1 || rule[0].body.p_rule.sell_rest !== true || was || !(await lit()) || /Sell the Rest: O/i.test(now)) fails.push('LO-2 Sell the Rest sent ' + JSON.stringify(rule.map((x) => x.body)) + ' and reads ' + JSON.stringify(now));
      /* the spare Bones (3186): 510 held and 1,000 kept says nothing; a typed 300 sends the rule once, and the next hunt's burn and Luck are said; off takes both away */
      const panel = () => words(page, w('hearth') + '.ti-pan'), box = w('hearth') + '[data-hs-act="flame-bones-keep"]', sentB = () => sent(s, 'hr_flame_stoke_set').slice(1).map((x) => x.body.p_rule);
      const quiet = await panel();
      await page.fill(box, '300');
      await page.press(box, 'Enter');
      await page.waitForTimeout(900);
      const h0 = s.env.flame.height, sb = burnSpare(h0, 7, s.env.flame.stoke, 510, 510, FUEL.bones, LEVEL), said3 = await panel();
      if (/Next Hunt/i.test(quiet) || sentB().length !== 1 || sentB()[0].keep_bones !== 300 || sentB()[0].sell_rest !== true || sb.units < 1
        || !new RegExp('Next Hunt Burns ' + sb.units + ' Bones, \\+' + pct(luckPm(sb.height)).replace('.', '\\.') + '% Luck', 'i').test(said3)) fails.push('LO-2 300 Bones to keep sent ' + JSON.stringify(sentB()) + ' (want ' + sb.units + ' burned) and reads ' + JSON.stringify(said3) + ', before ' + JSON.stringify(quiet));
      await shot(page, 'leftovers-hearth-bones');
      await page.click(w('hearth') + '[data-hs-act="flame-bones"]');
      await page.waitForTimeout(900);
      if (sentB().length !== 2 || sentB()[1].burn_bones !== false || sentB()[1].keep_bones !== 300 || /Next Hunt/i.test(await panel()) || await page.$(box)) fails.push('LO-2 Burn Spare Bones off sent ' + JSON.stringify(sentB()) + ' and reads ' + JSON.stringify(await panel()));
    }
    if (errors.length) fails.push('LO-2 console errors: ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
  for (const [name, env, off, re] of [['full', hearth(roomMpts(7)), '[data-hs-act="flame-burn"]:disabled', /Fire Full .*Fire Is Full/i], ['bare', (e) => { hearth()(e); e.flame.fuel = { dragon_bones: 128 }; }, '[data-hs-act="flame-burn"]:disabled', /No Remains Dropped by monsters.*Burn Remains/i],
    ['hunting', hunting(hearth()), '[data-hs-act="flame-keep"][data-keep="full"]:disabled', /Auto-burn Setting Locked While Hunting/i]]) {
    const { ctx, page, up } = await open({ viewport: SIZES[0], before: iron, mutateEnv: env });
    if (!up || !(await show(page, 'hearth'))) fails.push('LO-2 CONTROL: the ' + name + ' Hearth did not open');
    else {
      await page.waitForTimeout(400);
      const said = await words(page, w('hearth') + '.ti-counter');
      await shot(page, 'leftovers-hearth-' + name);
      if (!re.test(said) || !(await page.$(w('hearth') + off))) fails.push('LO-2 the ' + name + ' Hearth reads ' + JSON.stringify(said));
    }
    await ctx.close();
  }
}

async function switchOff(open, fails) {
  const { ctx, page, up } = await open({ viewport: SIZES[0], mutateEnv: (e) => { hearth()(e); wardrobe()(e); e.factions = sides(e, { canJoin: true }); } });
  const live = async (q, what) => { if (!up || !(await wait(page, (s) => { const e = document.querySelector(s); return !!e && e.innerText.length > 40; }, q, 10000))) fails.push('LO-3 the live ' + what + ' did not open'); };
  await live(w('faction-join') + '.hs-win-body', 'Choose a Side');
  await page.click(w('faction-join') + '[data-hs-act="fx-not-now"]').catch(() => {});
  if (up) await openById(page, 'hearth');
  await live(w('hearth') + '.hw-hearth', 'Hearth');
  if (up) { await openById(page, 'shop'); await wait(page, (q) => document.querySelector(q), S + '[data-tab="wardrobe"]', 8000); await page.click(S + '[data-tab="wardrobe"]').catch(() => {}); }
  await live(S + '.hw-wd', 'Wardrobe');
  const r = await page.evaluate(() => ({ iron: document.querySelectorAll('.ti, .is-iron, .sp').length, asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /iron-town|iron-shop|town-iron|shop-iron|hearth-iron|faction-join-iron|text\/late\/annex/.test(u)) }));
  if (r.iron || r.asked.length) fails.push('LO-3 with the switch off the windows are not the live ones: ' + JSON.stringify(r));
  await ctx.close();
}

/* TAMSIN'S TALLY (town review T124: Abandon wore the hunting bar's silver press, a name took two lines and its ground two more) */
const TASK = (task, hunt, monster, target, more) => ({ task, hunt, monster, target, gold: 1400, party: false, band_min: 5, held: false, pick: { pick: 'piece', item: 'bronze_platelegs', qty: 1 }, ...more });
const TASKS = [TASK('sewer_rat_king', 'millrace_sewer', 'rat_king', 5, { held: true }), TASK('thicket_gray_wolves', 'meadowbrook_thicket', 'gray_wolf', 200), TASK('glade_poachers', 'mosslight_glade', 'glade_poacher', 60, { band_min: 16 })];
const HELD = { place: 1, task: 'sewer_rat_king', hunt: 'millrace_sewer', monster: 'rat_king', kills: 2, target: 5, keep: false, done: false, done_at: null, wait: null };
const tallied = (e) => { inTown(e); e.tally = { held: [HELD], paid_today: 0, per_day: 3, held_max: 3, weight: 'heavy', order: ['helmet', 'body', 'pants', 'boots', 'gloves', 'belt'], recent: [], day_ends_at: '2025-10-17T18:00:00.000Z' }; };
const TALLY = (q) => {
  const win = document.querySelector(q), art = (e) => e && getComputedStyle(e).borderImageSource;
  const marks = [...win.querySelectorAll('.ht-five i')].filter((i) => i.getClientRects().length);
  return { drop: art(win.querySelector('[data-hs-act="drop"]')) === art(win.querySelector('.ht-take')), marks: marks.length + '/' + marks.filter((i) => i.classList.contains('is-cut')).length,
    rows: win.querySelectorAll('.ht-row').length, tall: [...win.querySelectorAll('.ht-row')].filter((e) => e.getBoundingClientRect().height > 70).map((e) => e.innerText.replace(/\s+/g, ' ')) };
};
async function tallyLooks(open, shot, fails) {
  for (const viewport of SIZES) {
    const at = ' at ' + viewport.width + 'x' + viewport.height;
    const { ctx, page, errors, up } = await open({ viewport, before: iron, mutateEnv: tallied, shippedFonts: true, answer: { hr_tally_view: () => ({ ok: true, hunting: false, tally: null, board: TASKS }) } });
    if (up) await page.keyboard.press('q');
    if (!up || !(await wait(page, (q) => document.querySelectorAll(q + '.ht-row').length === 2, w('tally')))) fails.push('LO-9 CONTROL: the Tally did not open' + at);
    else {
      await page.mouse.move(5, 300);
      await page.waitForTimeout(500);
      const r = await page.evaluate(TALLY, w('tally').trim());
      await shot(page, 'leftovers-tally-' + viewport.width);
      if (!r.drop || r.marks !== '5/2' || r.tall.length) fails.push('LO-9 the Tally' + at + ' ' + JSON.stringify(r) + ', want Abandon in Take\'s art, 2 of 5 marks cut and every row three lines at most');
    }
    if (errors.length) fails.push('LO-9 console errors' + at + ': ' + errors.slice(0, 2).join(' | '));
    await ctx.close();
  }
}

/* LO-10: a page at a phone's size draws today's game; large again, the new interface stands as it did. A page that loads as a phone opens what waits. */
const FOUND = '66666666-6666-4666-8666-666666666666';
async function smallAndBack(open, fails) {
  const waits = (e) => { e.pieces = { sell_left: 60, give_left: 5, auto_open: false, pieces: [{ id: FOUND, base: 'apprentice_helmet', slot: 'helmet', rarity: 'rare', found_by: 0, at_ms: Date.now(), unopened: true }] }; };
  const small = { width: 800, height: 500 }, opened = (s) => sent(s, 'hr_piece_open').length;
  const shown = (page) => page.evaluate(() => ['.hi-bar', '.hi-dock'].map((q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? getComputedStyle(e).visibility : 'none'; }).join());
  const { ctx, page, errors, up, s } = await open({ viewport: SIZES[0], before: iron, mutateEnv: waits });
  const seen = up && await wait(page, () => { const e = document.querySelector('.hi-bar'); return !!e && getComputedStyle(e).visibility === 'visible'; }) ? await shown(page) : '';
  if (seen !== 'visible,visible') fails.push('LO-10 CONTROL: the new interface was not up: ' + seen);
  else {
    await page.setViewportSize(small);
    if (!(await wait(page, () => !document.documentElement.hasAttribute('data-ui')))) fails.push('LO-10 CONTROL: 800x500 kept the new interface');
    await page.waitForTimeout(1200);
    await page.setViewportSize(SIZES[0]);
    await wait(page, () => document.documentElement.getAttribute('data-ui') === 'iron');
    await page.waitForTimeout(1200);
    const back = await shown(page);
    if (back !== seen) fails.push('LO-10 after a small window the action bar and the dock are ' + back);
    if (opened(s)) fails.push('LO-10 a small window opened the waiting Rare unseen');
  }
  if (errors.length) fails.push('LO-10 console errors: ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
  const p = await open({ viewport: small, before: iron, mutateEnv: waits });
  await p.page.waitForTimeout(1200);
  if (p.up && !opened(p.s)) fails.push('LO-10 a phone, which draws no Seal, left the Rare waiting');
  await p.ctx.close();
}

/* LO-11: the server says a seat's look only while its hero hunts */
async function friendsLook(open, fails) {
  const { ctx, page, errors, up, s } = await open({ viewport: SIZES[0], before: iron, mutateEnv: (e) => { inHunt(party({ hunting: true }))(e); e.party.members[2].outfit = { id: 'druid', colors: null }; } });
  const look = () => page.evaluate(() => { const c = [...document.querySelectorAll('.hp-name')].find((n) => /Rook/.test(n.textContent)), e = c && c.closest('li, .hp-member, .hp-card'), f = e && e.querySelector('.hp-portrait > canvas'); return (f && f.getAttribute('data-face-of')) || ''; });
  const was = up && await wait(page, () => [...document.querySelectorAll('.hp-name')].some((n) => /Rook/.test(n.textContent))) ? await look() : '';
  if (!/^outfit_druid/.test(was)) fails.push('LO-11 CONTROL: Rook hunts in ' + JSON.stringify(was));
  else {
    Object.assign(s.env.party.members[2], { outfit: null, hunting: false, ended: { why: 'left', hunt: 'mill_cellar', at: null } });
    await pushEnvelope(page, s);
    await page.waitForTimeout(400);
    if ((await look()) !== was) fails.push('LO-11 home from the hunt Rook looks like ' + (await look()) + ', not ' + was);
  }
  if (errors.length) fails.push('LO-11 console errors: ' + errors.slice(0, 2).join(' | '));
  await ctx.close();
}

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;
async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('LO-1')) { await hearthLooks(open, shot, fails); await fireLooks(open, shot, fails); }
    if (runs('LO-2')) await hearthRules(open, shot, fails);
    if (runs('LO-3')) await switchOff(open, fails);
    if (runs('LO-4')) await joinLooks(open, shot, fails);
    if (runs('LO-5')) await joinRules(open, shot, fails);
    if (runs('LO-6')) await factionLooks(open, shot, fails);
    if (runs('LO-7')) await wardrobeLooks(open, shot, fails);
    if (runs('LO-8')) await wardrobeRules(open, shot, fails);
    if (runs('LO-9')) await tallyLooks(open, shot, fails);
    if (runs('LO-10')) await smallAndBack(open, fails);
    if (runs('LO-11')) await friendsLook(open, fails);
  });
}

const MUTANTS = [
  ['LO-1 a small laptop\'s Hearth drops the Hearthrise', 'src/shell/windows/hearth-iron.js', "if (low === '1') pan.setAttribute('data-hs-whole', String(pan.scrollHeight));", ''],
  ['LO-4 a small laptop\'s choice keeps the whole picture', 'src/styles/iron-town.css', 'clamp(120px, 100vh - 516px, 252px)', '252px'],
  ['LO-1 the Remains lie over one another', 'src/styles/iron-town.css', 'bottom: 10px; display: flex; justify-content: center; }', 'bottom: 10px; display: grid; justify-content: center; grid-template-columns: 20px 20px; }'],
  ['LO-1 a low fire is as wide as a full one', 'src/shell/windows/town-iron/firebox.js', 'wide = 2 * Math.round((FW / 2) * (0.56 + 0.44 * k))', 'wide = FW'],
  ['LO-1 the panel is cut short on a low screen', 'src/styles/iron-town.css', '.ti-keeps { flex-direction: row; margin: 4px 0; }', '.ti-keeps { margin: 4px 0; }'],
  ['LO-1 a hunt cuts the panel short', 'src/shell/windows/hearth-iron.js', "for (const low of ['0', '1', '2', '3', '4', '5'])", "for (const low of ['0'])"],
  ['LO-2 a burn says nothing', 'src/shell/windows/hearth-iron.js', '{ said: s.said.burn }', '{}'],
  ['LO-2 Fuel Required keeps the old number after a burn', 'src/shell/windows/hearth-iron.js', "counting ? t('annex.fuel_counting')", "false ? t('annex.fuel_counting')"],
  ['LO-2 the promise forgets the stack before it', 'src/shell/windows/hearth-iron.js', 'units += b.units; height = b.height;', 'units += b.units;'],
  ['LO-2 a setting says itself twice', 'src/shell/windows/hearth.js', 'const quiet = uiIron(ctx.doc);', 'const quiet = false;'],
  ['LO-2 a full fire can be fed', 'src/shell/windows/hearth-iron.js', 'const off = !pick || full || !!s.busy;', 'const off = !pick || !!s.busy;'],
  ['LO-2 Auto-Burn does not say it leaves the Bones', 'src/shell/windows/hearth-iron.js', "[t('annex.auto_hand'), f.hand]", "[t('annex.auto_hand'), []]"],
  ['LO-2 the next hunt\'s burn forgets the amount kept', 'src/core/inner-flame.js', 'toInt(held) - r.keep_bones', 'toInt(held)'],
  ['LO-2 Auto-burn is offered to a hunting hero', 'src/shell/windows/hearth-iron.js', "(s.out || s.busy ? ' disabled' : '') + '><b>'", "(s.busy ? ' disabled' : '') + '><b>'"],
  ['LO-3 the new Hearth is drawn for everyone', 'src/shell/windows/hearth.js', 'if (ctx && uiIron(ctx.doc)) return', 'if (true) return'],
  ['LO-4 the road is as tall on a small screen as on a large one', 'src/styles/iron-town.css', '.ti-join > .ti-scene { height: clamp(120px, 100vh - 516px, 252px); }', '.ti-join > .ti-scene { height: 340px; }'],
  ['LO-5 a side\'s press joins without asking', 'src/shell/windows/faction-join.js', "if (action === 'fx-join') { sc.ask = side; sc.msg = ''; repaint(); return true; }", ''],
  ['LO-5 every other hero says it again', 'src/shell/windows/faction-join.js', "all.some((o) => {", "[cs].some((o) => {"],
  ['LO-5 a side joined elsewhere leaves the choice standing', 'src/shell/windows/faction-join.js', 'if (open && showing && f && f.side &&', 'if (false && f && f.side &&'],
  ['LO-5 the party stays on the road after it joined', 'src/shell/windows/town-iron/camp.js', 'if (from === to || still(doc)) { put(to); stand(); return; }', 'if (from !== to || still(doc)) { put(from); stand(); return; }'],
  ['LO-6 a change does not move the heroes', 'src/shell/windows/character/iron-faction.js', 'stand = at * (1 - 2 * done);', 'stand = at;'],
  ['LO-7 the looks hang over their boards', 'src/shell/windows/shop-iron/wardrobe.js', 'Object.freeze([2, 6, 60, 54])', 'Object.freeze([2, 0, 60, 54])'],
  ['LO-7 the fitting room pushes the facts out of view', 'src/styles/iron-shop.css', '.sp-counter:not([data-low="1"]) > .sp-stage { height: 174px; }', '.sp-counter:not([data-low="1"]) > .sp-stage { height: 316px; }'],
  ['LO-7 a hero\'s name stands beside a small face', 'src/styles/iron-shop.css', '.sp-who:not(.is-under) > .hh-seg { flex-direction: row;', '.sp-who > .hh-seg { flex-direction: row;'],
  ['LO-7 a raised ax pushes the face out of its square', 'src/render/outfit-sprite.js', 'top: doc ? tops[sprite] : top', 'top'],
  ['LO-7 a hunt pushes the facts out of view', 'src/shell/windows/shop-iron/wardrobe.js', "for (const low of ['0', '1', '2'])", "for (const low of ['0'])"],
  ['LO-8 Equip says only that it saved', 'src/shell/windows/shop-iron/wardrobe.js', 'ev, el, repaint, SAID);', 'ev, el, repaint);'],
  ['LO-8 the Wardrobe opens on the hero picked last', 'src/shell/windows/shop-iron.js', 'build(root); view.who = null;', 'build(root);'],
  ['LO-8 Keep spends Crowns without asking', 'src/shell/windows/shop-iron/wardrobe.js', "if (action === 'wd-keep' || !now || !sc.ask || sc.ask.said !== said)", 'if (!now)'],
  ['LO-8 a closed store shows its prices', 'src/shell/windows/wardrobe.js', 'const offer = c && c.open ? c.store.get(id) || null : null;', 'const offer = c ? c.store.get(id) || null : null;'],
  ['LO-8 the mirror never turns', 'src/shell/windows/shop-iron/wardrobe.js', 'TURN[(at + TURN.length / 2) % TURN.length]', 'TURN[TURN.length / 2]'],
  ['LO-11 a friend home from the hunt turns into another hero', 'src/shell/widgets/iron-party.js', "m.outfit || canvas.getAttribute('data-who') !== m.name", 'true'],
  ['LO-10 the sheet comes back over the HUD\'s own', 'src/render/ui-skin.js', 'next && next.parentNode === doc.head ? next : null', 'null'],
  ['LO-10 a small window opens what waits', 'src/shell/shell.js', '(uiIron(doc) || !ironSeen(doc))', 'true'],
  ['LO-9 Abandon wears the hunting bar\'s press', 'src/shell/windows/tally.js', '<span class="ht-acts"><label class="ht-keep">', '<span class="ht-tools"><label class="ht-keep">'],
  ['LO-9 the Tally is as narrow as it was', 'src/data/shell-windows.js', 'width: 460, ironWidth: 1016,', 'width: 460, ironWidth: 460,'],
  ['LO-9 a task of five has ten marks', 'src/shell/windows/tally.js', '(iron && target < MARKS ? target : MARKS)', 'MARKS'],
];

async function main() {
  const g = { guard: 'tests/leftovers-iron.mjs', green: 'the Great Hearth, Choose a Side, the Faction page\'s road and the Wardrobe are drawn and in view at both sizes, their numbers are the server\'s, a press asks before it spends or joins and sends one intent; the switch off is the live windows',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
