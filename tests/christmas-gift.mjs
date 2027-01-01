#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/christmas-gift.mjs — THE CHRISTMAS POPUP IN THE REAL PAGE ON A STUB SERVER (src/shell/windows/gift.js, src/shell/gift-due.js; the server's
// half is tests/gift-looks-db.mjs).
//
//   node tests/christmas-gift.mjs                 every rule
//   node tests/christmas-gift.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                               the popup at each size, for the visual gate
//
//   CG-1  it opens by itself once, in town: the note, the skins on the hero's own weapon, no price; closed, a new sign-in never opens it again, and
//         the Outfit tab's door does
//         too; another hero clicked with it open brings it back on that hero, and Decide Later there ends it
//   CG-2  one pick: a skin, Choose (asks, sends nothing), Keep (one hr_gift_look_pick however often it is pressed), then Equip (one hr_outfit_set);
//         the door is gone, and the skins not picked are on no list
//   CG-3  it stays away: on a hunt, under Level 10 (the first party ground), with nothing to pick, beside another window
//   CG-4  picked on another device a moment before: the server's refusal is said, the popup offers nothing more
//   CG-5  at 1440x900, 1366x641, 1280x720 and a phone's 922x423, under both interfaces and in the game's own fonts: the note, every skin and both presses are in view
//   CG-6  an account that owns all three (the first players', 3220-gift-looks-all.sql): told so once under its own mark, though it saw the old popup;
//         no pick, no question, nothing sent but one hr_outfit_set a press; a different skin on each of two heroes, each shown by what it wears;
//         all three on the Outfit tab's list, with no door; every word and press in view on a laptop and a phone
//   CG-7  it stands still at every height, scrollbars drawn as a player's browser draws them: over a second the picture and the window keep one size, and
//         a press on a skin picks it (a player, 2026-12-27: it moved up and down and no skin could be clicked)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-73 | The Christmas gift - opens once in town, one pick asked about first, never on a hunt
// ci-run: node tests/christmas-gift.mjs
// ci-run: node tools/mutant-gate.mjs node tests/christmas-gift.mjs --mutate
// mutant-anchors: src/shell/windows/gift.js src/shell/windows/gift-scene.js src/shell/gift-due.js src/shell/windows/character/outfit.js
// ════════════════════════════════════════════════════════════════════════
import { wait, sent, pageRun, plain, mutate, pushEnvelope, clone } from './_alpha-windows.mjs';
import { withServerLevel } from './_server-level.mjs';
import { charXpForLevel } from '../src/core/xp.js';
import { OUTFIT_ROWS } from '../src/data/outfits.js';

const GIFTS = Object.keys(OUTFIT_ROWS).filter((id) => OUTFIT_ROWS[id].gift);
const HUNT = ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party'];
const WEAPONS = [['tank', 'sword'], ['healer', 'staff'], ['ranger', 'bow'], ['melee_dps', 'scythe']];
const gift = (level = 31, gifts = GIFTS) => (e) => {
  e.state = Object.assign({}, e.state, { level_xp: charXpForLevel(level) });
  e.outfit = Object.assign({}, e.outfit, { owned: ['knight', 'witch'], gifts: gifts.slice() });
};
const inTown = (e) => { for (const k of HUNT) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); };
const town = (level, gifts) => (e) => { inTown(e); gift(level, gifts)(e); e.hero_slots = [0, 1, 2, 3]; e.account = Object.assign({}, e.account, { max_concurrent: 4 }); };
const names = { 0: 'Aldric', 1: 'Maela', 2: 'Torr', 3: 'Ysolde' };
const each = (e, slot) => { const [id, weapon] = WEAPONS[slot] || WEAPONS[0]; e.role = Object.assign({}, e.role, { id, weapon }); };

const W = '[data-hs-win="gift"]';
const opens = (page, ms = 6000) => wait(page, (q) => !!document.querySelector(q + ' .gf-skin'), W, ms);
const press = (page, act) => page.click(W + ' [data-hs-act="' + act + '"]');
const look = (page, id) => page.click(W + ' [data-look="' + id + '"]');
const words = (page, q) => page.$eval(q, (e) => e.innerText.replace(/\s+/g, ' ').trim()).catch(() => '');
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
/* the pick as the server makes it: the whole hero, the look owned, nothing left to pick */
const kept = (s) => (body) => {
  const o = s.env.outfit;
  s.env.outfit = Object.assign({}, o, { gifts: [], owned: o.owned.filter((id) => !GIFTS.includes(id)).concat(body.p_look) });
  return Object.assign(withServerLevel(clone(s.env)), { version: ++s.version, ok: true, client_state: clone(s.residue) });
};
const door = async (page) => {
  await page.keyboard.press('c');
  if (!(await wait(page, () => !!document.querySelector('[data-hs-win="character"] [data-tab="outfit"]')))) return null;
  await page.click('[data-hs-win="character"] [data-tab="outfit"]');
  await wait(page, () => !!document.querySelector('[data-hs-win="character"] .gf-door'));
  return page.$eval('[data-hs-win="character"] .gf-door', (e) => (e.offsetParent ? e.innerText.replace(/\s+/g, ' ').trim() : null)).catch(() => null);
};

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    const need = (id, ok, why) => { if (!ok) fails.push(id + ' ' + why); };
    if (runs('CG-1')) {
      const { ctx, page, s } = await open({ mutateEnv: town(), names, each, before: iron });
      need('CG-1', await opens(page), 'the popup did not open in town');
      const said = await words(page, W);
      need('CG-1', /it means a lot/.test(said) && /yours for good/.test(said), 'the note is not in it: ' + said.slice(0, 120));
      need('CG-1', GIFTS.every((id) => said.includes(OUTFIT_ROWS[id].label)) && !/\bgp\b|Crown|Premium|Shop/i.test(said), 'not the three skins, or it names a price: ' + said);
      need('CG-1', await wait(page, () => { const c = document.querySelector('[data-hs-win="gift"] canvas'); return c && c.width > 100; }), 'the snow is not drawn');
      need('CG-1', s.coach.read.includes('gift_christmas_2026'), 'the account is not marked as told');
      await press(page, 'gf-back');
      need('CG-1', await wait(page, (q) => !document.querySelector(q), W), 'Decide Later does not close it');
      need('CG-1', sent(s, 'hr_gift_look_pick').length === 0, 'closing it picked a skin');
      await page.reload();
      await wait(page, () => !!document.querySelector('.hs-launchers'), null, 15000);
      need('CG-1', !(await opens(page, 4000)), 'it opened a second time');
      const line = await door(page);
      need('CG-1', !!line && /Choose 1 of 3/.test(line), 'the Outfit tab has no door to it: ' + line);
      await shot(page, 'door');
      if (line) { await page.click('[data-hs-win="character"] .gf-door button'); need('CG-1', await opens(page, 3000), 'the door does not open it'); }
      await ctx.close();
    }
    if (runs('CG-1')) {
      const { ctx, page } = await open({ mutateEnv: town(), names, each, before: iron });
      if (!(await opens(page))) need('CG-1', false, 'the popup did not open before the switch');
      else {
        const other = () => page.locator('.it-heroes .char-tab:not(.is-shown) .it-face').first().click();
        await other();
        need('CG-1', await wait(page, () => document.querySelector('.char-tab.is-shown .char-tab-name').textContent !== 'Aldric', null, 6000), 'CONTROL: the click did not switch the hero');
        need('CG-1', await opens(page, 8000), 'another hero clicked with it open loses the popup');
        const on = await words(page, W + ' .gf-heroes .is-sel');
        need('CG-1', !!on && on !== 'Aldric', 'it comes back on the hero left: ' + on);
        await press(page, 'gf-back');
        await wait(page, (q) => !document.querySelector(q), W);
        await other();
        need('CG-1', !(await opens(page, 4000)), 'it comes back after Decide Later');
      }
      await ctx.close();
    }
    if (runs('CG-2')) {
      const { ctx, page, s } = await open({ mutateEnv: town(), names, each, before: iron });
      s.answer = Object.assign({}, s.answer, { hr_gift_look_pick: kept(s) });
      if (!(await opens(page))) need('CG-2', false, 'the popup did not open');
      else {
        need('CG-2', await page.$eval(W + ' [data-hs-act="gf-go"]', (b) => b.disabled), 'it can be sent with no skin picked');
        await page.waitForTimeout(1500);
        await shot(page, 'open');
        await look(page, GIFTS[1]);
        await press(page, 'gf-go');
        need('CG-2', /can't change it later/.test(await words(page, W)) && !sent(s, 'hr_gift_look_pick').length, 'Choose does not ask first');
        await shot(page, 'ask');
        await page.evaluate((q) => { const b = document.querySelector(q); b.click(); b.click(); b.click(); }, W + ' [data-hs-act="gf-go"]');
        need('CG-2', await wait(page, (q) => /Unlocked/.test((document.querySelector(q) || {}).innerText || ''), W), 'the pick is not said');
        const asked = sent(s, 'hr_gift_look_pick');
        need('CG-2', asked.length === 1 && asked[0].body.p_look === GIFTS[1], asked.length + ' picks sent: ' + JSON.stringify(asked.map((c) => c.body)));
        await page.waitForTimeout(400);
        await shot(page, 'kept');
        await press(page, 'gf-go');
        await wait(page, () => false, null, 600);
        const put = sent(s, 'hr_outfit_set');
        need('CG-2', put.length === 1 && put[0].body.p_outfit === GIFTS[1], 'Equip sent ' + JSON.stringify(put.map((c) => c.body)));
        await press(page, 'gf-back');
        await wait(page, (q) => !document.querySelector(q), W);
        need('CG-2', !(await door(page)), 'the Outfit tab still has the door');
        const listed = await page.$$eval('[data-hs-win="character"] [data-hs-act="of-pick"]', (bs) => bs.map((b) => b.getAttribute('data-outfit')));
        need('CG-2', listed.includes(GIFTS[1]) && !listed.includes(GIFTS[0]) && !listed.includes(GIFTS[2]), 'the outfits listed: ' + listed);
      }
      await ctx.close();
    }
    if (runs('CG-3')) {
      for (const [why, env] of [['on a hunt', gift()], ['at Level 9', town(9)], ['with nothing to pick', town(31, [])]]) {
        const { ctx, page } = await open({ mutateEnv: env, before: iron });
        need('CG-3', !(await opens(page, 4000)), 'it opened ' + why);
        await ctx.close();
      }
      {
        let late = 0;
        const { ctx, page } = await open({ mutateEnv: town(9), names, each: (e, slot) => { each(e, slot); if (slot) { gift(31)(e); delete e.level; withServerLevel(e); } }, before: async (p) => {
          await iron(p);
          /* the others are read three seconds after the one shown, so the town already stands: read at once, they were there before anything listened */
          await p.addInitScript(() => {   // ...by its own read: a player who stood on the hero list longer than the start read is good for
            const real = window.fetch, now = Date.now.bind(Date), mono = performance.now.bind(performance);
            let gone = 0;
            Date.now = () => now() + gone; performance.now = () => mono() + gone;
            window.fetch = async (...a) => { const r = await real(...a); if (/hr_boot/.test(String(a[0] instanceof Request ? a[0].url : a[0]))) setTimeout(() => { gone = 60000; }, 200); return r; };
          });
          await p.route('**/rpc/hr_load', async (r) => { if ((r.request().postDataJSON() || {}).p_slot) { late++; await new Promise((ok) => setTimeout(ok, 3000)); } return r.fallback().catch(() => undefined); });
        } });
        need('CG-3', late > 0, 'CONTROL: no other hero was read late');
        need('CG-3', await opens(page, 8000), 'a Level 9 hero shown keeps it from an account with a Level 31 one');
        await ctx.close();
      }
      const { ctx, page, s } = await open({ mutateEnv: town(31, []), before: iron });
      await page.keyboard.press('c');
      await wait(page, () => !!document.querySelector('[data-hs-win="character"]'));
      gift()(s.env);
      await pushEnvelope(page, s);
      need('CG-3', !(await opens(page, 3500)), 'it opened over another window');
      await page.keyboard.press('c');
      need('CG-3', await opens(page, 6000), 'it does not come once that window is closed');
      await ctx.close();
    }
    if (runs('CG-4')) {
      const { ctx, page, s } = await open({ mutateEnv: town(), before: iron });
      s.answer = Object.assign({}, s.answer, { hr_gift_look_pick: () => Object.assign(kept(s)({ p_look: GIFTS[0] }), { ok: false, error: 'gift_taken' }) });
      if (!(await opens(page))) need('CG-4', false, 'the popup did not open');
      else {
        await look(page, GIFTS[2]); await press(page, 'gf-go'); await press(page, 'gf-go');
        need('CG-4', await wait(page, (q) => !document.querySelector(q) || /already chosen/.test(document.querySelector(q).innerText), W), 'the refusal is not said: ' + await words(page, W));
        need('CG-4', !/Unlocked/.test(await words(page, W)), 'it says the refused skin is unlocked');
      }
      await ctx.close();
    }
    if (runs('CG-6')) {
      const mine = (e) => { town(31, [])(e); e.outfit = Object.assign({}, e.outfit, { worn: null, owned: ['knight', 'witch', ...GIFTS] }); };
      const { ctx, page, s } = await open({ mutateEnv: mine, names, each: (e, slot) => { each(e, slot); if (slot === 1) e.outfit = Object.assign({}, e.outfit, { worn: GIFTS[2] }); }, before: iron });
      s.coach.read.push('gift_christmas_2026');
      if (!(await opens(page))) need('CG-6', false, 'the popup did not open for an account that saw the old one');
      else {
        const said = await words(page, W);
        need('CG-6', /All three Christmas skins are yours for good/.test(said) && !/Pick a skin|One per account|Decide Later/.test(said), 'its words: ' + said);
        need('CG-6', s.coach.read.includes('gift_christmas_2026_all'), 'the account is not marked as told');
        await wait(page, (q) => document.querySelectorAll(q + ' .gf-heroes button').length === 4, W);
        await page.waitForTimeout(1200);
        await shot(page, 'all');
        await look(page, GIFTS[0]);
        await page.evaluate((q) => { const b = document.querySelector(q); b.click(); b.click(); }, W + ' [data-hs-act="gf-go"]');
        await page.waitForTimeout(700);
        const put = sent(s, 'hr_outfit_set');
        need('CG-6', put.length === 1 && put[0].body.p_slot === 0 && put[0].body.p_outfit === GIFTS[0] && !sent(s, 'hr_gift_look_pick').length, 'Equip sent ' + JSON.stringify(put.map((c) => c.body)));
        await page.click(W + ' [data-hs-act="gf-hero"][data-slot="1"]');
        await page.waitForTimeout(500);
        need('CG-6', (await page.$eval(W + ' .gf-skin[aria-pressed="true"]', (b) => b.getAttribute('data-look')).catch(() => null)) === GIFTS[2] && /Equipped/.test(await words(page, W + ' [data-hs-act="gf-go"]')), 'the second hero is not shown by the skin it wears');
        await look(page, GIFTS[1]);
        await press(page, 'gf-go');
        await page.waitForTimeout(700);
        const two = sent(s, 'hr_outfit_set').slice(1).map((c) => c.body.p_slot + ' ' + c.body.p_outfit).join();
        need('CG-6', two === '1 ' + GIFTS[1], 'the second hero\'s own skin sent ' + two);
        await shot(page, 'all-second');
        await press(page, 'gf-back');
        await wait(page, (q) => !document.querySelector(q), W);
        need('CG-6', !(await door(page)), 'the Outfit tab offers a pick');
        const listed = await page.$$eval('[data-hs-win="character"] [data-hs-act="of-pick"]', (bs) => bs.map((b) => b.getAttribute('data-outfit')));
        need('CG-6', GIFTS.every((id) => listed.includes(id)), 'the outfits listed: ' + listed);
        await page.fill('[data-hs-win="character"] [data-hs-act="of-search"]', '').catch(() => {});
        await page.$eval('[data-hs-win="character"] [data-outfit="' + GIFTS[2] + '"]', (b) => b.scrollIntoView({ block: 'center' })).catch(() => {});
        await page.waitForTimeout(900);
        await shot(page, 'all-tab');
        await page.reload();
        await wait(page, () => !!document.querySelector('.hs-launchers'), null, 15000);
        need('CG-6', !(await opens(page, 4000)), 'it opened a second time');
      }
      await ctx.close();
      for (const [w, h, skin] of [[1366, 641, 'iron'], [922, 423, 'today']]) {
        const o = await open({ tablet: skin !== 'iron', mutateEnv: mine, names, each, viewport: { width: w, height: h }, shippedFonts: true, before: skin === 'iron' ? iron : undefined }), at = w + 'x' + h;
        if (await opens(o.page)) {
          await o.page.waitForTimeout(900);
          await shot(o.page, 'all-' + at);
          const out = await o.page.$$eval(W + ' :is(.gf-note, .gf-skin > b, .gf-foot button, .gf-say)', (es) => es.filter((e) => { const r = e.getBoundingClientRect(); return !r.width || r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight; }).map((e) => e.innerText.slice(0, 40)));
          need('CG-6', !out.length, at + ': out of view: ' + out.join(' | '));
        } else need('CG-6', false, at + ': the popup did not open');
        await o.ctx.close();
      }
    }
    if (runs('CG-7')) {
      const { ctx, page } = await open({ mutateEnv: town(), names, each, viewport: { width: 1280, height: 593 }, shippedFonts: true, bars: true, before: iron });
      if (!(await opens(page))) need('CG-7', false, 'the popup did not open');
      else for (const [w, h] of [[1280, 593], [1100, 560], [1366, 620], [1366, 638], [1366, 641], [1440, 900]]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(500);
        const sizes = await page.evaluate((q) => new Promise((done) => {
          const seen = new Set(), from = performance.now(), win = document.querySelector(q);
          const look = () => { seen.add(win.querySelector('canvas').offsetHeight + ' in ' + win.offsetWidth + 'x' + win.offsetHeight + ' at ' + win.offsetTop); if (performance.now() - from < 1000) requestAnimationFrame(look); else done([...seen]); };
          look();
        }), W);
        need('CG-7', sizes.length === 1, w + 'x' + h + ': it moves: ' + sizes.join(' | '));
        const id = GIFTS[h % GIFTS.length];
        await page.click(W + ' [data-look="' + id + '"]', { timeout: 2000 }).catch(() => {});
        need('CG-7', await page.$eval(W + ' [data-look="' + id + '"]', (b) => b.getAttribute('aria-pressed') === 'true'), w + 'x' + h + ': a press on a skin does not pick it');
      }
      await ctx.close();
    }
    if (runs('CG-5')) {
      for (const [w, h, skin] of [[1440, 900, 'iron'], [1366, 641, 'iron'], [1280, 720, 'today'], [922, 423, 'today']]) {
        const { ctx, page } = await open({ tablet: skin !== 'iron', mutateEnv: town(), names, each, viewport: { width: w, height: h }, shippedFonts: true, before: skin === 'iron' ? iron : undefined });
        const at = w + 'x' + h + ' ' + skin;
        if (await opens(page)) {
          await wait(page, (q) => document.querySelectorAll(q + ' .gf-heroes button').length === 4, W);
          await page.waitForTimeout(900);
          if (h === 900) { await page.click(W + ' [data-hs-act="gf-hero"][data-slot="2"]'); await page.waitForTimeout(900); }
          await look(page, GIFTS[0]);
          await page.waitForTimeout(300);
          await shot(page, 'popup-' + w + 'x' + h);
          need('CG-5', await page.$$eval(W + ' .gf-heroes button', (bs) => bs.filter((b) => b.offsetParent).length) === (h === 423 ? 0 : 4), at + ': the four heroes to preview on are not there');
          const out = await page.$$eval(W + ' :is(.gf-note, .gf-skin > b, .gf-foot button, .gf-heroes button)', (es) => es.filter((e) => e.offsetParent || !e.closest('.gf-on')).filter((e) => {
            const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return !r.width || r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight || !hit || !(e.contains(hit) || hit.contains(e));
          }).map((e) => e.innerText.slice(0, 40)));
          need('CG-5', !out.length, at + ': out of view: ' + out.join(' | '));
        } else need('CG-5', false, at + ': the popup did not open');
        await ctx.close();
      }
    }
  });
}

const MUTANTS = [
  ['CG-1 the popup opens on every sign-in', 'src/shell/gift-due.js', '(!coach.read.has(giftMark(ctx)) || GIFT_LEFT.has(ctx.account)) && ', ''],
  ['CG-1 closed, the gift is lost', 'src/shell/windows/character/outfit.js', "prop(door, 'hidden', !n);", "prop(door, 'hidden', true);"],
  ['CG-1 a hero switch loses the popup', 'src/shell/windows/gift.js', 'GIFT_LEFT.add(ctx.account);', ''],
  ['CG-1 Decide Later does not end it after a switch', 'src/shell/windows/gift.js', 'GIFT_LEFT.delete(ctx.account);', ''],
  ['CG-2 Choose sends at once', 'src/shell/windows/gift.js', "if (!sc.ask) { sc.ask = true;", "if (false) { sc.ask = true;"],
  ['CG-2 Equip sends another pick', 'src/shell/windows/gift.js', "() => cs.saveOutfit(sc.kept)", "() => pickGiftLook(ctx.account, cs, sc.kept)"],
  ['CG-3 it opens over a hunt', 'src/shell/gift-due.js', '(!h || h.ended) && ', ''],
  ['CG-3 it opens on a new player', 'src/shell/gift-due.js', '.level >= FROM_LEVEL', '.level >= 5'],
  ['CG-3 it asks the hero shown alone', 'src/shell/gift-due.js', 'ctx.peers().some(', '[cs].some('],
  ['CG-3 a hero read later is not heard', 'src/shell/gift-due.js', "if (why === 'opened') fn();", ''],
  ['CG-3 it opens over a window', 'src/shell/gift-due.js', "!ctx.wm.openIds().some((id) => id !== 'chat') && ", ''],
  ['CG-4 a refused pick reads as kept', 'src/shell/windows/gift.js', "() => pickGiftLook(ctx.account, cs, look),", "() => pickGiftLook(ctx.account, cs, look).then(() => ({ ok: true })),"],
  ['CG-6 the account that saw the old popup is never told', 'src/shell/gift-due.js', '(giftsAll(ctx).length ? GIFT_ALL_SEEN : GIFT_SEEN)', 'GIFT_SEEN'],
  ['CG-6 an early account reads that it picks one', 'src/shell/windows/gift.js', "t(all.length ? 'gift.note_all' : 'gift.note')", "t('gift.note')"],
  ['CG-6 the skin goes on the hero in view, not the one shown', 'src/shell/windows/gift.js', '() => cs.saveOutfit(look)', '() => ctx.character.saveOutfit(look)'],
  ['CG-6 a hero is shown by the last skin pressed', 'src/shell/windows/gift.js', 'if (giftsAll(ctx).length) sc.look = null;', ''],
  ['CG-7 the picture is sized by the box its own scrollbar narrows', 'src/shell/windows/gift-scene.js', 'const scale = sceneScale(doc.defaultView)', 'const scale = wide < 600 ? 2 : 3'],
  ['CG-5 the picture pushes the presses out of view', 'src/shell/windows/gift-scene.js', 'const H = 84,', 'const H = 260,'],
];

async function main() {
  const g = { guard: 'tests/christmas-gift.mjs', green: 'the Christmas popup opens once in town, asks before the one pick, never comes on a hunt, and fits every size',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
