#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/iron-doors.mjs — A COMPUTER'S WINDOW WHOSE FILE WAS LOST ONCE STILL OPENS (code audit 2026-12-31).
//
//   node tests/iron-doors.mjs            the rules
//   node tests/iron-doors.mjs --mutate   each planted defect turns its rule red
//
// Every window of the new interface loads its code late (src/shell/window-door.js, body-loader.js). tests/window-doors.mjs loses a file
// of each OLD window, which a tablet draws; nothing asked it of a computer's. Here the first request for each window's own file and for
// each new body (*-iron.js, iron.js, body.js) is lost once, whoever asks: the town's quiet loading or the press.
//   ID-OPEN   each window opened by its key stands drawn, no line saying it loads, with no reload
//   ID-LOST   the losing is real: every window opened had a file of it lost first
//   ID-ONCE   a file that came is never asked for again
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-80 | The new interface's windows open after a lost file - each window's code lost once on a computer
// ci-run: node tests/iron-doors.mjs
// ci-run: node tools/mutant-gate.mjs node tests/iron-doors.mjs --mutate
// mutant-anchors: src/shell/body-loader.js src/utils/late-import.js
// ════════════════════════════════════════════════════════════════════════
import { openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';

/* key, window, a file of it that is lost */
const WINDOWS = [['b', 'inventory', 'inventory/iron.js'], ['c', 'character', 'character/iron.js'], ['h', 'hunts', 'hunts-iron.js'], ['g', 'skills-trade', 'work-iron/body.js'],
  ['m', 'market', 'market/iron.js'], ['v', 'shop', 'shop-iron.js'], ['x', 'havora', 'havora-iron.js'], ['/', 'wiki', 'book-iron/book.js'], ['t', 'storage', 'storage-iron.js'],
  ['o', 'characters', 'windows/characters.js'], ['n', 'friends', 'windows/friends.js'], ['z', 'honor', 'windows/honor.js']];

async function checks(overrides, shots, opts = {}) {
  return pageRun(overrides, shots, opts, null, async ({ fails, open, shot }) => {
    const lost = new Set(), came = new Map();
    const { ctx, page, up } = await open({
      mutateEnv: (e) => { for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k]; e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null }); },
      before: (pg) => pg.route((u) => u.pathname.startsWith('/src/shell/') && WINDOWS.some(([, , f]) => u.pathname.endsWith('/' + f)), (r) => {
        const f = WINDOWS.find(([, , x]) => new URL(r.request().url()).pathname.endsWith('/' + x))[2];
        if (!lost.has(f)) { lost.add(f); return r.abort('connectionreset'); }
        if (r.request().resourceType() === 'fetch') came.set(f, (came.get(f) || 0) + 1);
        return r.fallback();
      }),
    });
    if (!up) { fails.push('ID-OPEN CONTROL: the page did not mount'); await ctx.close(); return; }
    await page.evaluate(() => { globalThis.__same = 1; });
    for (const [key, id, file] of WINDOWS) {
      await openWin(page, key, id);
      const at = '[data-hs-win="' + id + '"]:not(.is-leaving)';
      const ok = await page.waitForFunction((q) => { const w = document.querySelector(q); return !!w && !w.querySelector('[data-hs-door], .ik-wait') && w.getBoundingClientRect().height > 120 && w.innerText.trim().length > 20; }, at, { timeout: 12000 }).then(() => true, () => false);
      await shot(page, 'doors-' + id);
      if (!ok) fails.push('ID-OPEN ' + id + ' reads "' + await page.evaluate((q) => { const w = document.querySelector(q); return w ? w.innerText.trim().slice(0, 80) : 'nothing'; }, at) + '" after ' + file + ' was lost once');
      if (!lost.has(file)) fails.push('ID-LOST ' + id + ' opened and ' + file + ' was never asked for');
    }
    if (!await page.evaluate(() => globalThis.__same === 1)) fails.push('ID-OPEN the page loaded itself again');
    const twice = [...came].filter(([, n]) => n > 1);
    if (twice.length) fails.push('ID-ONCE fetched again after it came: ' + JSON.stringify(twice));
    await ctx.close();
  });
}

const MUTANTS = [
  ['ID-OPEN a file that failed is never asked for again', 'src/shell/body-loader.js', "asking = false; failed = true;", "failed = true;"],
  ['ID-ONCE every ask fetches the whole graph again', 'src/utils/late-import.js', "if (have.has(url) || seen.has(url)) return;", "if (seen.has(url)) return;"],
];
const G = { guard: 'tests/iron-doors.mjs', green: 'each window of the new interface opens though a file of it was lost once', checks, mutants: MUTANTS, companion: {}, judges: {} };
process.exit(process.argv.includes('--mutate') ? await mutate(G) : await plain(G));
