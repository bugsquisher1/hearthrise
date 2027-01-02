#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/tablet.mjs — A TABLET DRAWS THE SCREENS THERE ARE (src/render/phone-look.js): the phone's held upright or under
// 1024 px wide, the computer's held sideways. Every tablet's since 2027-01-01, unless its player went back to Classic.
//
//   node tests/tablet.mjs [--only TB-1,TB-2] [--mutate] [--shots DIR]
//
//   TB-1  a tablet whose player went back to Classic keeps it, both ways
//   TB-2  sideways: the computer's interface; every window stands inside the page, no key is named, and Close answers a finger beside its picture
//   TB-3  upright: the phone's pages, on a small, a common and a large tablet: each fills the page, nothing wider than it, a ground's press as wide as the page above the
//         heroes, and the bag has as many pockets to a row as fit
//   TB-4  turned in the hand, the hunt goes on in the other screens, whole: never one's bottom with the other's bars
//   TB-5  a narrow tablet held sideways is a phone held sideways: the heroes a column at the left edge, the hunt's numbers one at the right
//   TB-6  sign in and the Heroes window, upright: the picture reaches the page's foot, the window stands in the middle of it, and the game's name whole over the window
//   TB-7  a computer's window taller than it is wide, which asked for nothing, keeps the first screens it had: the window beside the fire, the art at its own size; made as small as a phone it never takes the phone's (the lead, 2027-01-01)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-77 | A tablet draws the phone's screens upright and the computer's sideways, and a computer neither of its own accord
// ci-run: node tests/tablet.mjs
// ci-run: node tools/mutant-gate.mjs node tests/tablet.mjs --mutate
// mutant-anchors: src/app/iron/stage.js src/render/ui-skin.js src/styles/iron.css src/styles/phone.css src/styles/phone-side.css src/styles/phone-pages.css
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { FRESH } from './_chrome.mjs';

const SIDE = { width: 1180, height: 735 }, UP = { width: 820, height: 1080 };
const NEW = FRESH;   // what a tablet draws by itself
const LOOK = () => ({ ui: document.documentElement.getAttribute('data-ui') || '', phone: document.documentElement.getAttribute('data-phone') || '', faces: document.querySelectorAll('.ph-face').length, dock: [...document.querySelectorAll('.hi-dock')].filter((e) => e.getClientRects().length).length });
/* opens the window `id` whether or not its press is in sight, once what stood open is shut */
const OPEN = (id) => { for (const x of document.querySelectorAll('.hs-win .hs-close')) x.click(); const b = document.querySelector('.ph-menu [data-hs-open="talents"]') || document.querySelector('[data-hs-open="inventory"]'), c = b.cloneNode(true); c.setAttribute('data-hs-open', id); b.after(c); c.click(); c.remove(); };
/* what is wrong with the window `id`: outside the page, or a press of it that nothing scrolls to */
const LOST = (id) => { const w = document.querySelector('.hs-win[data-hs-win="' + id + '"]:not(.is-leaving)'); if (!w) return [id + ' did not open'];
  const r = w.getBoundingClientRect(), out = r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ? [id + ' leaves the page: ' + [r.left, r.top, r.right, r.bottom].map(Math.round)] : [];
  const scrolls = (e) => { for (let a = e.parentElement; a && a !== w; a = a.parentElement) if (/auto|scroll/.test(getComputedStyle(a).overflowX) && a.scrollWidth > a.clientWidth) return true; return false; };
  return out.concat([...w.querySelectorAll('button, input, select')].filter((e) => e.getClientRects().length && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !scrolls(e)).filter((e) => { const b = e.getBoundingClientRect(); return b.right > innerWidth + 2 || b.left < -2; }).slice(0, 3).map((e) => id + ', off the side: ' + (e.textContent.trim() || e.className).slice(0, 40))); };

const WINDOWS = ['hunts', 'inventory', 'character', 'talents', 'storage', 'skills-trade', 'shop', 'market', 'hunt-party', 'friends', 'clan', 'hearth', 'settings', 'wiki'];

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
  const enter = async (id, viewport, more) => { const o = await open(Object.assign({ viewport, touch: true, shippedFonts: true, before: NEW, residue: { coach: { hidden: true } } }, more)); o.say = (l) => { for (const x of [].concat(l)) if (x) fails.push(id + ' ' + viewport.width + 'x' + viewport.height + ': ' + x); }; return o; };
  const phone = (o) => wait(o.page, () => !!document.querySelector('.ph-hearth .hi-medal')), desk = (o) => wait(o.page, () => [...document.querySelectorAll('.hi-dock')].some((e) => e.getClientRects().length));
  const through = async (o, ids, tag) => { for (const id of ids) { await o.page.evaluate(OPEN, id); await wait(o.page, (i) => { const e = document.querySelector('.hs-win[data-hs-win="' + i + '"]'); return !!e && e.innerText.length > 40; }, id, 6000); await o.page.waitForTimeout(350); await shot(o.page, tag + '-' + id); o.say(await o.page.evaluate(LOST, id)); } };

  if (runs('TB-1')) for (const v of [SIDE, UP]) {
    const o = await enter('TB-1', v, { before: undefined });
    await wait(o.page, () => !!document.querySelector('.hs-launchers')); const l = await o.page.evaluate(LOOK);
    if (l.ui || l.phone || l.faces) o.say('a tablet whose player went back to Classic draws ' + JSON.stringify(l));
    await o.ctx.close();
  }

  if (runs('TB-2')) {
    const o = await enter('TB-2', SIDE);
    if (!await desk(o)) o.say('CONTROL the computer\'s bottom never came: ' + JSON.stringify(await o.page.evaluate(LOOK)));
    else {
      const l = await o.page.evaluate(LOOK); await shot(o.page, 'side-hunt');
      if (l.phone || l.faces) o.say('it draws the phone\'s: ' + JSON.stringify(l));
      if (await o.page.evaluate(() => { const e = document.querySelector('.hi-dock-c'); return getComputedStyle(e, '::before').content !== 'none'; })) o.say('the bottom names keys');
      await through(o, WINDOWS, 'side');
      const near = await o.page.evaluate(() => { const c = [...document.querySelectorAll('.hs-win:not(.is-leaving) .hs-win-head > .hs-close')].pop(), r = c.getBoundingClientRect(), hit = (x, y) => { const e = document.elementFromPoint(x, y); return !!e && (e === c || c.contains(e)); }; return [hit(r.left + r.width / 2, r.top - 6), hit(r.left + r.width / 2, r.bottom + 5), hit(r.right + 8, r.top + r.height / 2)]; });
      if (near.includes(false)) o.say('a finger beside Close misses it (over, under, right): ' + near);
    }
    await o.ctx.close();
  }

  if (runs('TB-3')) for (const v of [UP, { width: 744, height: 1030 }, { width: 1024, height: 1290 }]) {
    const o = await enter('TB-3', v);
    if (!await phone(o)) o.say('CONTROL the heroes never came: ' + JSON.stringify(await o.page.evaluate(LOOK)));
    else {
      await shot(o.page, 'up-hunt-' + v.width); await through(o, v === UP ? WINDOWS : ['hunts', 'inventory', 'hunt-party', 'shop'], 'up-' + v.width);
      await o.page.evaluate(OPEN, 'hunts'); await wait(o.page, () => !!document.querySelector('.hs-win[data-hs-win="hunts"] .hw-hd-foot .hw-primary')); await o.page.waitForTimeout(500);
      const at = await o.page.evaluate(() => { const p = document.querySelector('.hw-hd-foot .hw-primary').getBoundingClientRect(), page = document.querySelector('.hw-hd-page').getBoundingClientRect(); return { low: Math.round(document.querySelector('.ph-base').getBoundingClientRect().top - p.bottom), wide: +(p.width / innerWidth).toFixed(2), page: +(page.width / innerWidth).toFixed(2) }; });
      if (at.low < 0 || at.low > 40 || at.wide < .8 || at.page < .9) o.say('a ground\'s page and its press are not the page wide: ' + JSON.stringify(at));
      await o.page.evaluate(OPEN, 'inventory'); await wait(o.page, () => document.querySelectorAll('.iv .hw-pockets > li').length > 4); await o.page.waitForTimeout(500);
      const row = await o.page.evaluate(() => { const c = [...document.querySelectorAll('.iv .hw-pockets > li')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()); return c.filter((r) => Math.abs(r.top - c[0].top) < 2).length; });
      if (row < Math.floor((v.width - 40) / 72) - 1) o.say('the bag has ' + row + ' pockets to a row');
    }
    await o.ctx.close();
  }

  if (runs('TB-4')) {
    const o = await enter('TB-4', SIDE); await desk(o);
    for (const [v, want] of [[UP, 'phone'], [SIDE, 'desk']]) {
      await o.page.setViewportSize(v); await (want === 'phone' ? phone(o) : desk(o)); await o.page.waitForTimeout(700); await shot(o.page, 'turned-' + want);
      const l = await o.page.evaluate(LOOK);
      if (l.ui !== 'iron' || (want === 'phone' ? !l.phone || !l.faces || l.dock : l.phone || l.faces || !l.dock)) o.say('turned to ' + v.width + ' px it draws ' + JSON.stringify(l));
    }
    await o.ctx.close();
  }

  if (runs('TB-5')) {
    const o = await enter('TB-5', { width: 960, height: 560 });
    if (!await phone(o)) o.say('CONTROL the heroes never came: ' + JSON.stringify(await o.page.evaluate(LOOK)));
    else {
      await o.page.waitForTimeout(500); await shot(o.page, 'low-hunt');
      const at = await o.page.evaluate(() => ({ side: Math.round(document.querySelector('.ph-base').getBoundingClientRect().right), tall: Math.round(document.querySelector('.ph-base').getBoundingClientRect().height), box: document.querySelector('.ph-strip').getBoundingClientRect().left / innerWidth }));
      if (at.side > 150 || at.tall < 540 || at.box < .7) o.say('the hunt is not laid out sideways: ' + JSON.stringify(at));
      await through(o, ['hunts', 'inventory', 'hunt-party', 'shop'], 'low');
    }
    await o.ctx.close();
  }

  if (runs('TB-7')) {
    const o = await enter('TB-7', SIDE, { before: undefined }), door = await o.ctx.browser().newContext({ viewport: { width: 960, height: 1040 } }), front = await door.newPage();
    await front.route(/supabase\.co/, (r) => r.abort());
    await front.goto(new URL(o.page.url()).origin + '/play.html?ui=iron', { waitUntil: 'domcontentloaded' });
    if (!await wait(front, () => !!document.querySelector('.idoor.is-lit .id-win'), null, 15000)) o.say('CONTROL the sign-in page never came');
    else {
      await front.waitForTimeout(700); await shot(front, 'tall-computer');
      const a = await front.evaluate(() => { const r = document.querySelector('.id-win').getBoundingClientRect(); return { up: document.querySelector('.idoor').classList.contains('is-up'), left: Math.round(r.left), right: Math.round(innerWidth - r.right), zoom: document.querySelector('.id-name').style.getPropertyValue('--z') }; });
      if (a.up || a.left < 2 * a.right || a.zoom !== '1') o.say('a tall window on a computer draws the phone\'s sign-in: ' + JSON.stringify(a));
      await front.setViewportSize({ width: 420, height: 700 }); await front.waitForTimeout(400);
      if (await front.evaluate(() => ['data-upright', 'data-phone'].some((k) => document.documentElement.hasAttribute(k)))) o.say('a computer\'s window as small as a phone takes the phone\'s screens');
    }
    await door.close(); await o.ctx.close();
  }

  if (runs('TB-6')) {
    const o = await enter('TB-6', UP); await phone(o);
    const FIRST = () => { const box = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }; return { page: [innerWidth, innerHeight], art: box('.id-world'), win: box('.id-win'), plate: box('.id-win .ik-plate')[1], name: box('.id-name') }; };
    const whole = (what, a) => { if (a.art[2] < a.page[0] || a.art[3] < a.page[1] || Math.abs(a.win[0] + a.win[2] - a.page[0]) > 4) o.say(what + ': the picture ends early or the window stands aside: ' + JSON.stringify(a)); };
    const door = await o.ctx.browser().newContext({ viewport: UP, hasTouch: true, isMobile: true }), front = await door.newPage();
    await NEW(front); await front.route(/supabase\.co/, (r) => r.abort());
    await front.goto(new URL(o.page.url()).origin + '/play.html', { waitUntil: 'domcontentloaded' });
    if (!await wait(front, () => !!document.querySelector('.idoor.is-lit .id-win'), null, 15000)) o.say('CONTROL the sign-in page never came');
    else {
      await front.waitForTimeout(900); await shot(front, 'door'); const a = await front.evaluate(FIRST);
      whole('sign in', a); if (a.name[1] < 0 || a.name[0] < 0 || a.name[2] > a.page[0] || a.name[3] > a.plate) o.say('sign in: the name is not whole over the window: ' + JSON.stringify(a));
    }
    await door.close();
    /* the page forgets the hero it had open, as after a sign-in, so it stops at the Heroes window */
    await o.page.addInitScript(() => { for (const st of [sessionStorage, localStorage]) for (const k of Object.keys(st)) if (k.includes('hr-open')) st.removeItem(k); });
    await o.page.reload({ waitUntil: 'domcontentloaded' });
    if (!await wait(o.page, () => !!document.querySelector('.id-heroes [data-app="play"]'))) o.say('CONTROL a reload never came to the Heroes window');
    else { await o.page.waitForTimeout(1200); await shot(o.page, 'heroes'); whole('Heroes', await o.page.evaluate(FIRST)); }
    await o.ctx.close();
  }
});

const MUTANTS = [
  ['TB-1 every tablet gets it', 'src/render/ui-skin.js', "(look && !asks(win, COMPUTER_QUERY)", '(!asks(win, COMPUTER_QUERY)'],
  ['TB-2 sideways keeps the old interface', 'src/render/ui-skin.js', "(look && !asks(win, COMPUTER_QUERY) ? 'iron' : '')", "''"],
  ['TB-2 Close is only its picture', 'src/styles/iron.css', '.hs-win-head > .hs-close::before { content: \'\'; position: absolute; inset: -10px -14px -8px 0; }', '.hs-win-head > .hs-close::before { }'],
  ['TB-3 a wide page is laid out sideways', 'src/styles/phone.css', '@media (orientation: landscape) {\n  :root[data-phone] #panel-world .is-iron:not(.is-paged)', '@container phone-win (min-width: 560px) {\n  :root[data-phone] #panel-world .is-iron:not(.is-paged)'],
  ['TB-3 the bag keeps five to a row', 'src/styles/phone-pages.css', 'repeat(auto-fill, 66px)', 'repeat(5, 66px)'],
  ['TB-4 turning it changes only the styles', 'src/render/ui-skin.js', '(drawn !== was || (look && drawn))', '(drawn !== was)'],
  ['TB-5 a low tablet stacks the bottom', 'src/styles/phone-side.css', '@media (orientation: landscape) {', '@media (max-height: 420px) {'],
  ['TB-7 a computer gets the phone\'s screens', 'src/platform/load-shell.js', "(look !== 'old' && !win.matchMedia('(hover: hover) and (pointer: fine)').matches)", "look !== 'old'"],
  ['TB-7 a tall computer window gets the new screens', 'src/app/iron/stage.js', '(look && H > W)', 'H > W'],
  ['TB-6 the picture stops short of the foot', 'src/app/iron/stage.js', ', Math.floor(W / 360), Math.ceil(H / SQUARE.h))', ')'],
  ['TB-6 the window stands aside', 'src/app/iron/stage.js', ' || (look && H > W), tall', ', tall'],
];
const G = { guard: 'tests/tablet.mjs', green: 'a tablet draws the phone\'s screens upright and the computer\'s sideways, whole, and changes as it is turned', pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;   // while a rule is written
if (ONLY) G.checks = (o, s, opts) => checks(o, s, Object.assign({}, opts, { rules: ONLY }));
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
