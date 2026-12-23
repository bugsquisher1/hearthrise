#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tests/interface-size.mjs — INTERFACE SIZE (Settings, Display; ?ui=iron): src/render/interface-size.js, its list in
// src/shell/windows/settings-iron/size.js, and the two units every sheet lays a picture and its words out in (tokens.css --m-ap, --m-tp).
//
//   node tests/interface-size.mjs [--shots DIR]     every rule, in the real page on a stub server
//   node tests/interface-size.mjs --mutate          every planted defect must turn its rule RED
//
//   IS-1  a size is offered only where the interface keeps its smallest window (1352 by 720 of its own px), and a pick that no longer fits
//         gives way to the largest that does
//   IS-2  a pick is drawn at once and after a reload, by one game in one frame; its art px stay whole device px; the pick is this device's
//         alone and the server is given nothing; Restore Defaults and Undo draw theirs
//   IS-3  a browser window made smaller takes the size it has room for, a phone's takes 100%, and a larger one takes the pick again
//   IS-4  at 140% no window cuts a word or lays one over another that stands clear in the same window at 100%, in English and in Polish
//         and no picture is asked for that is not there (Work asked for its benches under their Polish names)
//         (2026-12-23: a box measured in art px lost up to a seventh of its width, and Windows at 125% cut the same words)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-22 | Interface Size - offered where it fits, drawn by one game, whole art px, no word cut at 140%
// ci-run: node tests/interface-size.mjs
// ci-run: node tools/mutant-gate.mjs node tests/interface-size.mjs --mutate
// mutant-anchors: src/render/interface-size.js src/app/boot.js src/shell/windows/work-iron/benches.js src/styles/tokens.css
// ═════════════════════════════════════════════════════════════════
import { wait, openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';

const KEY = 'hr-interface-size', LIST = '[data-sid="screen.size"]', SETTINGS = '[data-hs-win="settings"] ';
const HD = { width: 1920, height: 1080 }, INNER = { width: 1371, height: 771 };   // what 1920 by 1080 leaves at 140%
const WINDOWS = { inventory: 'b', character: 'c', 'skills-trade': 'g', shop: 'v', storage: 't', tally: 'q', havora: 'x', farm: 'j', house: 'e', 'hunt-party': 'y', characters: 'o', friends: 'n', hunts: 'h' };
const town = (e) => { for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, gold: 50000 }); };
const iron = (more = {}) => (pg) => pg.addInitScript((kept) => { for (const [k, v] of Object.entries(kept)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); }, { 'hr-ui-skin': 'iron', ...more });

/** IS-1, by the module the page itself runs. */
async function offers(page) {
  const fails = [], ask = (fn, rows) => page.evaluate(async ([f, a]) => { const m = await import('/src/render/interface-size.js'); return a.map((r) => (f === 'fits' ? m.SIZES.filter((s) => m.sizeFits(s, r[0], r[1])).join() : m.sizeDrawn(r[0], r[1], r[2]))); }, [fn, rows]);
  const FITS = [[1366, 768, '100'], [1911, 936, '100,110,120,130'], [1920, 1080, '100,110,120,130,140'], [2560, 1440, '100,110,120,130,140,150,175'], [3840, 2160, '100,110,120,130,140,150,175,200'], [1024, 600, '100']];
  const DRAWN = [[140, 1366, 768, 100], [200, 1920, 1080, 140], [130, 1911, 936, 130], [175, 2560, 1440, 175], [120, 844, 390, 100]];
  (await ask('fits', FITS)).forEach((got, i) => { if (got !== FITS[i][2]) fails.push('IS-1 a window of ' + FITS[i][0] + ' by ' + FITS[i][1] + ' is offered ' + got + ', want ' + FITS[i][2]); });
  (await ask('drawn', DRAWN)).forEach((got, i) => { if (got !== DRAWN[i][3]) fails.push('IS-1 a pick of ' + DRAWN[i][0] + '% in ' + DRAWN[i][1] + ' by ' + DRAWN[i][2] + ' is drawn at ' + got + '%, want ' + DRAWN[i][3] + '%'); });
  return fails;
}

/** The game's own page: the frame it runs in, with the keyboard of the page around it; the page itself where there is none. */
function gameOf(page) {
  const f = page.frames().find((x) => x.parentFrame() === page.mainFrame());
  return !f ? page : new Proxy(f, { get: (t, k) => (k === 'keyboard' ? page.keyboard : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
}
/** The hero stands in the game again after a reload, framed or not. */
async function backIn(page, framed) {
  if (framed && !(await wait(page, () => !!document.querySelector('iframe[data-hr-size]'), null, 30000))) return null;
  for (let i = 0; i < 100 && framed && page.frames().length < 2; i++) await page.waitForTimeout(100);
  const g = gameOf(page), PLAY = '[data-app="play"][data-slot="0"]';
  await wait(g, (q) => !!(document.querySelector('.hs-launchers') || document.querySelector(q)), PLAY, 30000);
  if (!(await g.$('.hs-launchers'))) await g.evaluate((q) => { const b = document.querySelector(q); if (b) b.click(); }, PLAY);
  return await wait(g, () => !!document.querySelector('.hs-launchers'), null, 30000) ? g : null;
}
/* the presses go through the page's own click(): a zoomed frame's px are not the pointer's */
const press = async (g, sel) => { await g.evaluate((q) => document.querySelector(q).click(), sel); await g.waitForTimeout(250); };
const display = async (g) => { if (!(await openWin(g, 'Escape', 'settings')) || !(await wait(g, (q) => !!document.querySelector(q), SETTINGS + '.si-cats [data-cat="display"]'))) return false; await press(g, SETTINGS + '.si-cats [data-cat="display"]'); return !!(await g.$(LIST)); };
/** How the game is drawn: the frames, the games, the zoom, the width it reads, and an art px in device px. */
const drawn = async (page) => {
  const out = await page.evaluate(() => { const f = [...document.querySelectorAll('iframe[data-hr-size]')]; return { frames: f.length, zoom: f.length ? Number(f[0].style.zoom) : 1, games: document.querySelectorAll('.hs-launchers').length }; });
  const g = gameOf(page);
  return Object.assign(out, await g.evaluate((q) => { const e = document.createElement('i'); e.style.cssText = 'position: absolute; width: calc(100 * var(--m-ap));'; document.body.appendChild(e); const ap = e.getBoundingClientRect().width / 100 * devicePixelRatio; e.remove();
    const l = document.querySelector(q); return { inner: innerWidth, ap: Math.round(ap * 100) / 100, list: l ? l.value : null, here: document.querySelectorAll('.hs-launchers').length }; }, LIST));
};

/* In the page: the words under `sel` cut by a box that hides its overflow, or by their press, and the pairs of words whose ink meets. A box that
   scrolls ends the walk: what it hides is reached by scrolling. */
const AUDIT = (sel) => {
  const host = document.querySelector(sel), out = new Set(), list = [];
  if (!host) return ['not drawn'];
  const walk = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const s = n.nodeValue.trim(), e = n.parentElement;
    if (!s || !e.getClientRects().length || e.closest('option, script, style, svg, [hidden], details:not([open]) > :not(summary)')) continue;
    if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const r = document.createRange(); r.selectNodeContents(n);
    const q = [...r.getClientRects()].filter((x) => x.width > 1 && x.height > 1); if (!q.length) continue;
    const box = r.getBoundingClientRect(), air = Math.max(0, box.height / q.length - parseFloat(getComputedStyle(e).fontSize)) / 2;   // the letters are about the type size
    const ink = { l: box.left, r: box.right, t: box.top + air, b: box.bottom - air };
    let scrolls = false;
    for (let a = e; a && a !== host.parentElement && !scrolls; a = a.parentElement) {
      const c = getComputedStyle(a), b = a.getBoundingClientRect(), isPress = a.matches('button, [role="button"], [role="tab"]');
      scrolls = /auto|scroll/.test(c.overflowY) && a.scrollHeight > a.clientHeight + 1;
      if (scrolls || b.width <= 1 || b.height <= 1 || (!isPress && c.overflowX === 'visible' && c.overflowY === 'visible')) continue;
      if (Math.max(b.left - ink.l, ink.r - b.right, b.top - ink.t, ink.b - b.bottom) > 1.5) { out.add('cut: ' + s.slice(0, 40)); break; }
    }
    if (!scrolls) list.push([s, ink, e]);
  }
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const [s, a, x] = list[i], [u, b, y] = list[j];
    if (x !== y && !x.contains(y) && !y.contains(x) && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 3) out.add('over each other: ' + s.slice(0, 30) + ' / ' + u.slice(0, 30));
  }
  return [...out];
};
/** Every window of WINDOWS in the game `g`, and what of its words does not stand clear. */
async function sweep(g) {
  const out = {};
  for (const [id, key] of Object.entries(WINDOWS)) {
    if (!(await openWin(g, key, id))) { out[id] = null; continue; }
    await g.waitForTimeout(350);
    out[id] = await g.evaluate(AUDIT, '.hs-win[data-hs-win="' + id + '"]');
  }
  return out;
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('IS-1', 'IS-2', 'IS-3')) {
      const { ctx, page, errors, s, up } = await open({ viewport: HD, shippedFonts: true, before: iron(), mutateEnv: town });
      if (!up || !(await display(page))) fails.push('IS-2 CONTROL: Settings did not open on Display');
      else {
        for (const f of await offers(page)) fails.push(f);
        const free = await page.$eval(LIST, (e) => [...e.options].filter((o) => !o.disabled).map((o) => o.value).join());
        if (free !== '100,110,120,130,140') fails.push('IS-2 at 1920 by 1080 the list offers ' + free);
        await page.selectOption(LIST, '140');
        let g = await backIn(page, true);
        const at = async (what, zoom, inner) => { const d = await drawn(page); if (d.frames !== 1 || d.games || d.here !== 1 || d.zoom !== zoom || d.inner !== inner || d.ap !== Math.round(d.ap)) fails.push('IS-2 ' + what + ' is drawn as ' + JSON.stringify(d)); return d; };
        if (!g) fails.push('IS-2 a pick of 140% did not bring the game back in its frame');
        else {
          await at('a pick of 140%', 1.4, 1371);
          await shot(page, 'interface-size-140');
          if (!(await display(g)) || (await drawn(page)).list !== '140') fails.push('IS-2 at 140% the list reads ' + (await drawn(page)).list);
          await g.evaluate(() => { window.__same = true; });
          await g.selectOption(LIST, '120'); await g.waitForTimeout(400);
          await at('120% picked in the frame', 1.2, 1600);
          if (!(await g.evaluate(() => window.__same === true))) fails.push('IS-2 a second pick loaded the game again');
          await press(g, SETTINGS + '[data-hs-act="restore"]'); await press(g, SETTINGS + '[data-hs-act="restore-yes"]');
          const back = await drawn(page);
          await press(g, SETTINGS + '[data-hs-act="undo"]');
          const undone = await drawn(page);
          if (back.zoom !== 1 || back.list !== '100' || undone.zoom !== 1.2 || undone.list !== '120') fails.push('IS-2 Restore Defaults draws ' + JSON.stringify(back) + ', Undo ' + JSON.stringify(undone));
          await page.waitForTimeout(1500);
          const held = await page.evaluate((k) => localStorage.getItem(k), KEY);
          if (held !== '120' || /size/i.test(Object.keys(s.residue).filter((k) => k !== 'chatSize' && k !== 'textSize').join())) fails.push('IS-2 the device holds ' + held + ' and the server was given ' + Object.keys(s.residue).join());
          await page.reload();
          g = await backIn(page, true);
          if (!g) fails.push('IS-2 a reload did not bring the game back in its frame'); else await at('a reload at 120%', 1.2, 1600);
        }
        if (g && runs('IS-3')) {
          const zoomIn = async (width, height) => { await page.setViewportSize({ width, height }); await page.waitForTimeout(400); return (await drawn(page)).zoom; };
          const seen = [await zoomIn(1366, 768), await zoomIn(1640, 900), await zoomIn(844, 390), await zoomIn(1920, 1080)].join();
          if (seen !== '1,1.2,1,1.2') fails.push('IS-3 a pick of 120% is drawn at ' + seen + ' in 1366 by 768, 1640 by 900, a phone and 1920 by 1080, want 1,1.2,1,1.2');
        }
      }
      if (errors.length) fails.push('IS-2 console errors: ' + errors.slice(0, 2).join(' | '));
      await ctx.close();
    }

    if (runs('IS-4')) for (const lang of ['pl-PL', 'en']) {
      const [plainly, larger] = await Promise.all([open({ viewport: INNER, shippedFonts: true, before: iron({ 'hr.lang': lang + '@1' }), mutateEnv: town }), open({ viewport: HD, shippedFonts: true, before: iron({ 'hr.lang': lang + '@1' }), mutateEnv: town })]);
      await larger.page.evaluate((k) => localStorage.setItem(k, '140'), KEY); await larger.page.reload();
      const g = larger.up && await backIn(larger.page, true);
      if (!plainly.up || !g) fails.push('IS-4 CONTROL: the game did not come up at both sizes');
      else {
        const [was, now] = await Promise.all([sweep(plainly.page), sweep(g)]);
        for (const id of Object.keys(WINDOWS)) {
          if (!was[id] || !now[id]) { fails.push('IS-4 CONTROL: ' + id + ' did not open at both sizes'); continue; }
          const worse = now[id].filter((x) => !was[id].includes(x));
          if (worse.length) fails.push('IS-4 ' + id + ' at 140% (' + lang + '): ' + worse.slice(0, 5).join(' | '));
        }
      }
      const lost = [...plainly.errors, ...larger.errors];
      if (lost.length) fails.push('IS-4 console errors (' + lang + '): ' + lost.slice(0, 3).join(' | '));
      await plainly.ctx.close(); await larger.ctx.close();
    }
  });
}

const MUTANTS = [
  ['IS-1 a size without room is offered', 'src/render/interface-size.js', 'Math.round(w * 100 / size) >= FLOOR.w', 'w >= FLOOR.w'],
  ['IS-2 the pick is not asked for as the page loads', 'src/app/boot.js', 'if (sizePicked(window)) import(', 'if (sizePicked(window) && 0) import('],
  ['IS-2 a pick in the frame is not drawn', 'src/render/interface-size.js', 'if (f) fit(f, win.parent); else', 'if (f) return; else'],
  ['IS-3 the frame never hears the window change', 'src/render/interface-size.js', "  win.addEventListener('resize', () => fit(f, win));\n", ''],
  ['IS-4 a bench is asked for under its translated name', 'src/shell/windows/work-iron/benches.js', "FILE[trade] + '-' + tier", "t('bench.bench_' + trade).toLowerCase() + '-' + tier"],
  ['IS-4 words stand in boxes measured in art px', 'src/styles/tokens.css', '--m-tp: max(var(--m-ap), 2px);', '--m-tp: var(--m-ap);'],
];

async function main() {
  const g = { guard: 'tests/interface-size.mjs', green: 'a size is offered where it fits, drawn at once and after a reload by one game in one frame on whole device px, kept on this device alone; at 140% every window\'s words stand as clear as at 100%',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
