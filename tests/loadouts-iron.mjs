#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/loadouts-iron.mjs — LOADOUTS, THE NEW INTERFACE'S HUNT PREPARATION (src/shell/windows/hunt-prep/loadouts.js; the owner's leftover screens,
// 2026-12-23): saved loadouts on their boards, played as a player plays them with ?ui=iron on.
//
//   node tests/loadouts-iron.mjs                  green or red
//   node tests/loadouts-iron.mjs --mutate         every planted defect must turn its rule RED
//   ... --shots DIR                               the window at each size, for the visual gate
//   ... --only LD-1,LD-3                          those rules alone, while one of them is being fixed (never the record run)
//
//   LD-1  at 1366×768, 1911×936 and 1920×1080, in town and in a hunt, and in Portuguese and Polish at 1366×768: whole on the screen, nothing cut or scrolled, and one
//         size whatever it shows (another loadout, the form, each question, Hunt Supplies)
//   LD-2  a pick reads and changes nothing; New, Rename, Equip, Overwrite and Delete each send their one intent, the last two only after their question
//   LD-3  an edit of the rules or the bar sends nothing; Save sends the whole loadout once, and Save and Equip then puts it on
//   LD-4  changes not saved are asked about before another loadout, a new one or the window's end: Cancel keeps them, Discard drops them, Save saves and goes on
//   LD-5  in a hunt a loadout of another weapon type can't be swapped to and says what it requires, one of the same swaps the Action Bar; New, Overwrite and Delete
//         wait for town; Hunt Supplies lists the bag's and the hunt's, and carries in with one intent
//   LD-6  a hero stands for each loadout, painted; the one in use says so; a gold corner marks each piece Equip would change, never a Rare it keeps on, and the head counts them
//   LD-7  a tile dragged onto another trades places, an ability across the two ability groups too, and on an empty tile it is the last; a supply
//         never lands among the abilities
//   LD-8  the switch off: today's Hunt Preparation, the new page, its sheet and its words never asked for
//   LD-9  one name everywhere: the window, the Action Bar's press, Settings and the coach say Loadouts, and Hunts opens it from its own Loadout list
//   LD-11 a hero's name of twenty letters stands whole in Party Readiness beside the longest reason, in three languages
//   LD-12 every press of the bar and the rules says what it does: Chase, the two steps and their number, Sort and Clear
//   LD-13 equipping a weapon of another role says the new role, and no loadout: none takes it (1794-setup-keeps-gear.sql)
//   LD-14 gear that is not at hand is said before the press (each socket, the count, the first piece and where it is; Equip Loadout is off), and a
//         server that refuses a loadout names the piece, and the hero who wears it
//   LD-15 a loadout keeps what was saved in it (1794-setup-keeps-gear.sql): the one in use, its hero wearing something else, draws its own gear and says Unsaved
//         Gear, with when it is saved; it can put its own back on or be overwritten, and neither press is lit. Another weapon type worn, it draws and saves
//         its own bar; in a hunt it is what the hunt plays
//   LD-16 a hero whose Action Bar is all for another weapon type is not Ready: its row in Party Readiness is Add Abilities, whole beside a name of twenty
//         letters, its tooltip says why; the press sends one intent for that hero that fills empty slots alone, and the row reads Ready
//   LD-17 a ring fits either hand (gear review G16): the worn pair saved the other way round is nothing to change and nothing missing, a shared ring stays
//         on, and only the ring that is new is marked, put on, or said to be missing (1813-setup-ring-hands.sql puts them on by the same rule)
//   LD-18 a press on a loadout's gear opens that slot in the Inventory, for New Loadout and the one in use alone; a slot nothing in the bag fits leads on to
//         the Shop, Storage and Market, and a press on Storage opens it (2026-12-24: both were dead ends)
//   LD-19 the bar's Loadout menu lists the saved loadouts, the one in use marked, and a press on another equips it with one intent; an ability's own menu says
//         Edit Slot, the words the first day's Gnawler step names (2026-12-24: the menu only named the one in use)
//   LD-10 a tile opens Configure Action on the whole window, never beside the loadout, and Back returns to it; the bar's copy keeps what was changed before;
//         an empty tile opens it on what its group holds, whatever was used last; and the window keeps Loadouts' size, empty, picked or full of tests
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-76 | Loadouts, the new interface's Hunt Preparation - whole at every size, one intent a press, nothing lost unasked
// ci-run: node tests/loadouts-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/loadouts-iron.mjs --mutate
// mutant-anchors: src/shell/windows/hunt-prep/loadouts.js src/shell/windows/hunt-prep/loadout-bar.js src/shell/windows/hunt-prep/grid.js src/shell/windows/hunt-prep/setups.js
// mutant-anchors: src/shell/windows/inventory/doll.js src/shell/widgets/iron-loadouts.js src/shell/widgets/iron-bar.js
// mutant-anchors: src/shell/windows/hunt-prep.js src/shell/windows/hunt-prep/builder.js src/styles/iron-loadouts.css src/shell/widgets/action-bar.js src/shell/windows/hunt-iron-page.js
// mutant-anchors: src/shell/windows/inventory/iron-words.js src/shell/windows/social-iron/door.js src/shell/key-words.js src/shell/prep-draft.js src/shell/carry-in.js src/shell/bar-draft.js src/shell/window-head.js src/session/refusal.js src/shell/windows/inventory/item-presses.js src/shell/readiness.js src/shell/bar-draft.js
// ════════════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate, openWin, pushEnvelope, sent } from './_alpha-windows.mjs';
import * as L from './_loadout-scenes.mjs';
import { moveOf } from '../src/data/abilities.js';   // the axes' small heal is saved as the bow's own

const DIR = 'src/shell/windows/hunt-prep/';
const W = '[data-hs-win="hunt-prep"] ';
const SIZES = [[1366, 768], [1911, 936], [1920, 1080]], LAPTOP = [1366, 641];   // LAPTOP: 768 less the browser's own bars
const WRITES = ['hr_hunt_preset_save', 'hr_hunt_preset_apply', 'hr_hunt_preset_rename', 'hr_hunt_preset_delete', 'hr_action_set_options', 'hr_hunt_restock'];
const wrote = (s) => s.calls.filter((c) => WRITES.includes(c.name)).map((c) => c.name.replace(/^hr_(hunt_preset_|action_|hunt_)/, '') + ':' + (c.body.p_preset ?? c.body.p_item) + (c.body.p_name ? ':' + c.body.p_name : ''));
const act = (page, a, more = '') => page.click(W + '[data-hs-act="' + a + '"]' + more);
const stand = (page, n) => page.click(W + '.ld-stand:nth-child(' + n + ')');
const says = (page) => page.evaluate((w) => { const e = document.querySelector(w + '.ld-say'); return e ? e.textContent : null; }, W);
const name = (page) => page.evaluate((w) => { const e = document.querySelector(w + '.ld-name'); return e ? e.textContent : null; }, W);
const settled = (page, s, n) => wait(page, ([w, k]) => !!document.querySelector(w + '.ld-foot') && !document.querySelector(w + '.ld-say.is-wait') && k >= 0, [W, n]).then(() => page.waitForTimeout(250)).then(() => wrote(s));

/* what of the window is outside the screen or cut; read in the page */
const LOOK = (sel) => {
  const win = document.querySelector(sel.trim()), root = win && win.querySelector('.ld'), body = win && win.querySelector('.hs-win-body');
  if (!root) return null;
  const f = win.getBoundingClientRect(), vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const b = body.getBoundingClientRect(), parts = [...root.querySelectorAll('button, input, select, .ld-cell, .ik-sock, h3, h4, p')].filter((e) => vis(e) && !e.closest('.ld-sup'));   // Hunt Supplies is a list of its own, with its bar
  const inside = (e) => { const r = e.getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1; };
  /* a heading and the links beside it share one line; a picked target is read whole */
  const heads = [...root.querySelectorAll('h4, .ld-edits > button')].filter(vis).map((e) => { const g = document.createRange(); g.selectNodeContents(e); return [e.innerText, g.getBoundingClientRect()]; });
  const over = heads.flatMap(([n, a], i) => heads.slice(i + 1).filter(([, c]) => a.left < c.right + 3 && c.left < a.right + 3 && a.top < c.bottom - 2 && c.top < a.bottom - 2).map(([m]) => n + ' over ' + m));
  const pick = root.querySelector('.ld-target select'), pen = document.createElement('canvas').getContext('2d');
  if (pick && vis(pick) && pick.selectedIndex >= 0) { const look = getComputedStyle(pick), room = parseFloat(look.paddingLeft) + parseFloat(look.paddingRight); pen.font = look.font; const need = pen.measureText(pick.options[pick.selectedIndex].text).width; if (need + room > pick.getBoundingClientRect().width) over.push('the target "' + pick.options[pick.selectedIndex].text + '" needs ' + Math.round(need + room) + ' of ' + Math.round(pick.getBoundingClientRect().width)); }
  return { over, size: Math.round(f.width) + 'x' + Math.round(f.height), off: f.left < -1 || f.top < -1 || f.right > innerWidth + 1 || f.bottom > innerHeight + 1,
    out: parts.filter((e) => !inside(e)).map((e) => (e.innerText || e.className || e.name || '').slice(0, 24)), scrolls: Math.max(body.scrollHeight - body.clientHeight, root.scrollHeight - root.clientHeight, body.scrollWidth - body.clientWidth),
    cut: [...root.querySelectorAll('button, h3, h4, .ik-row b, .ld-say, .ld-note, .ld-role, .ld-stand.is-new > span')].filter((e) => vis(e) && !e.matches('.ld-stand') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.innerText.slice(0, 40)) };
};
const DRAWN = (w) => [...document.querySelectorAll(w + 'canvas.ld-hero')].map((c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n > 200; });

async function window1(open, env, size = SIZES[0], o = {}) {
  const lang = o.lang, r = await open({ viewport: { width: size[0], height: size[1] }, shippedFonts: true, mutateEnv: env, names: o.names, before: async (page) => {
    if (o.iron !== false) await page.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
    if (lang) await page.addInitScript((l) => localStorage.setItem('hr.lang', l + '@1'), lang);
  } });
  L.serve(r.s);
  r.ok = await openWin(r.page, 'p', 'hunt-prep') && (o.iron === false || await wait(r.page, (w) => !!document.querySelector(w + '.ld-stand'), W));
  await r.page.waitForTimeout(300);
  return r;
}
/* a page's own errors are the guard's to say */
async function close(r, fails, rule) {
  if (r.errors.length) fails.push(rule + ' the page threw: ' + r.errors.slice(0, 2).join(' | ').slice(0, 300));
  await r.ctx.close();
}

async function looks(open, shot, fails) {
  for (const [size, lang] of SIZES.map((s) => [s, null]).concat([SIZES[0], LAPTOP].flatMap((s) => [[s, 'pt-BR'], [s, 'pl-PL']]), [[LAPTOP, null]])) {
    for (const hunt of [false, true]) {
      const at = size.join('x') + (hunt ? ' in a hunt' : ' in town') + (lang ? ' ' + lang : ''), r = await window1(open, hunt ? L.kitsInHunt({ twin: true }) : L.kits({ healer: true }), size, { lang });
      if (!r.ok) { fails.push('LD-1 ' + at + ': Loadouts did not open'); await r.ctx.close(); continue; }
      let first = null;
      const look = async (what) => {
        let v = null;
        for (let i = 0; i < 12; i++) { await r.page.waitForTimeout(i ? 250 : 120); v = await r.page.evaluate(LOOK, W); if (!v.off && !v.out.length && !v.cut.length && !v.over.length) break; }   // a busy runner sets the window in its place after it is up
        await shot(r.page, 'loadouts-' + (at + '-' + what).replace(/[^\w]+/g, '-'));
        first = first || v.size;
        if (v.off || v.out.length || v.scrolls > 1 || v.cut.length || v.over.length || v.size !== first) fails.push('LD-1 ' + at + ', ' + what + ': ' + JSON.stringify({ ...v, first }));
      };
      await look('the one in use');
      await stand(r.page, 2);
      await r.page.waitForTimeout(500);
      await look('another');
      if (hunt) { await act(r.page, 'ld-supplies'); await look('Hunt Supplies'); } else {
        await act(r.page, 'delete'); await look('Delete asked'); await act(r.page, 'keep');
        await act(r.page, 'use-equipped'); await look('Overwrite asked'); await act(r.page, 'keep-equipped');
        await act(r.page, 'ld-rename'); await look('a name being written'); await act(r.page, 'ld-unname');
        await act(r.page, 'd-stance', '[data-val="balanced"]'); await stand(r.page, 1); await look('changes asked about'); await act(r.page, 'ld-discard');
        await stand(r.page, 4); await r.page.waitForTimeout(500); await look('a healer\'s');
        await act(r.page, 'new'); await look('the form');
      }
      await close(r, fails, 'LD-1');
    }
  }
}

async function presses(open, fails) {
  const r = await window1(open, L.kits());
  if (!r.ok) { fails.push('LD-2 Loadouts did not open'); await r.ctx.close(); return; }
  const { page, s } = r, is = async (what, want) => { const got = await settled(page, s, 0); if (JSON.stringify(got) !== JSON.stringify(want)) fails.push('LD-2 ' + what + ' sent ' + JSON.stringify(got) + ', not ' + JSON.stringify(want)); s.calls.length = 0; };
  s.calls.length = 0;
  await stand(page, 2); await is('a pick', []);
  if (await name(page) !== 'Boss Nights') fails.push('LD-2 the picked loadout is not the one shown: ' + await name(page));
  await act(page, 'apply'); await is('Equip Loadout', ['apply:1']);
  if (!/Boss Nights/.test(await says(page) || '')) fails.push('LD-2 Equip does not name what was put on: ' + await says(page));
  await stand(page, 3);
  await act(page, 'use-equipped'); await is('Overwrite, before its answer', []);
  await act(page, 'keep-equipped'); await is('Overwrite canceled', []);
  await act(page, 'use-equipped'); await page.click(W + '.ld-foot [data-hs-act="use-equipped"]'); await is('Overwrite confirmed', ['save:2:Long Shots']);
  await act(page, 'ld-rename'); await page.fill(W + '.ld-rename', 'Barrage'); await act(page, 'ld-named'); await is('Rename', ['rename:2:Barrage']);
  await act(page, 'ld-rename'); await page.fill(W + '.ld-rename', 'Nothing'); await page.keyboard.press('Escape'); await is('a rename let go', []);
  await act(page, 'delete'); await is('Delete, before its answer', []);
  await act(page, 'keep'); await is('Delete canceled', []);
  await act(page, 'delete'); await page.click(W + '.ld-foot [data-hs-act="delete"]'); await is('Delete confirmed', ['delete:2']);
  await act(page, 'new'); await page.fill(W + '.hw-preset-name', 'Night Watch'); await is('the form', []);
  const live = await page.evaluate((w) => [...document.querySelectorAll(w + '.ld-rules :is(button, input, select)')].filter((b) => !b.disabled).map((b) => b.getAttribute('aria-label') || b.textContent), W);
  if (live.length) fails.push('LD-2 under New Loadout these look live and do nothing: ' + live.join());
  await act(page, 'save-new'); await is('Save Loadout', ['save:2:Night Watch']);
  await act(page, 'new'); await act(page, 'save-new'); await is('a loadout with no name', ['save:3:Loadout 4']);
  if (await page.locator(W + '.ld-stand[data-preset]').count() !== 4) fails.push('LD-2 the new loadout does not stand with the others');
  if (await page.locator(W + '[data-hs-act="delete"]').count() && await page.evaluate((w) => { const on = document.querySelector(w + '.ld-stand.is-on em'); return !!on; }, W)) fails.push('LD-2 the loadout in use can be deleted');
  await close(r, fails, 'LD-2');
}

async function edits(open, fails) {
  const r = await window1(open, L.kits());
  if (!r.ok) { fails.push('LD-3 Loadouts did not open'); await r.ctx.close(); return; }
  const { page, s } = r;
  /* DISTANCE IS THE LOADOUT'S OWN ROLE'S, whatever is worn (2026-12-28): with axes on, the Bow's loadout steps and saves, the shield's stays at 1 */
  const far = () => page.evaluate((w) => [document.querySelector(w + '.ld-dist').textContent].concat([...document.querySelectorAll(w + '.ld-step')].map((b) => (b.disabled ? 'off' : 'on'))).join(), W);
  await stand(page, 3); await page.waitForTimeout(500);
  await page.click(W + '.ld-step[data-val="1"]'); await page.click(W + '.ld-step[data-val="1"]');
  const bow = await far();
  s.calls.length = 0;
  await act(page, 'save'); await settled(page, s, 0);
  const shot = sent(s, 'hr_action_set_options')[0];
  if (bow !== '3,on,on' || !shot || shot.body.p_opts.distance !== 3) fails.push('LD-3 the Bow loadout\'s Distance reads ' + bow + ' and Save sent ' + JSON.stringify(shot && shot.body.p_opts.distance) + ' (want 3)');
  await stand(page, 2); await page.waitForTimeout(500);
  if (await far() !== '1,off,off') fails.push('LD-3 the shield loadout\'s Distance reads ' + await far() + ' (want 1 and both steps off)');
  s.calls.length = 0;
  await act(page, 'd-stance', '[data-val="balanced"]'); await act(page, 'd-chase');
  if (await page.locator(W + '.ld-gold, ' + W + 'input[inputmode="numeric"]').count()) fails.push('LD-3 a loadout still has a Gold Reserve: it is the account\'s');
  await act(page, 'sort');
  if (wrote(s).length) fails.push('LD-3 an edit sent ' + JSON.stringify(wrote(s)));
  await act(page, 'save');
  await settled(page, s, 0);
  const one = sent(s, 'hr_action_set_options'), o = one[0] && one[0].body.p_opts;
  if (wrote(s).join() !== 'set_options:1' || !o || o.stance !== 'balanced' || 'gold_floor' in o || o.distance !== 1 || !Array.isArray(o.slots) || o.slots.length !== 20) fails.push('LD-3 Save sent ' + JSON.stringify([wrote(s), o && { ...o, slots: o.slots && o.slots.length }]));
  s.calls.length = 0;
  await act(page, 'd-stance', '[data-val="defensive"]'); await act(page, 'save-use'); await settled(page, s, 0);
  if (wrote(s).join() !== 'set_options:1,apply:1') fails.push('LD-3 Save and Equip sent ' + JSON.stringify(wrote(s)));
  await close(r, fails, 'LD-3');
}

async function unsaved(open, fails) {
  const r = await window1(open, L.kits());
  if (!r.ok) { fails.push('LD-4 Loadouts did not open'); await r.ctx.close(); return; }
  const { page, s } = r, asks = async () => (await page.locator(W + '[data-hs-act="ld-stay"]').count()) === 1, dirty = async () => { await act(page, 'd-stance', '[data-val="balanced"]'); await page.waitForTimeout(60); };
  const lit = (v) => page.evaluate(([w, x]) => { const b = document.querySelector(w + '[data-hs-act="d-stance"][data-val="' + x + '"]'); return !!b && b.getAttribute('aria-pressed') === 'true'; }, [W, v]);
  const isOpen = () => page.evaluate((w) => !!document.querySelector(w.trim() + ':not(.is-leaving)'), W);
  /* the one in use, changed, then a new loadout: Discard drops the change, so it is not there when the form is let go */
  await dirty(); await act(page, 'new');
  if (!await asks()) { fails.push('LD-4 New Loadout took the page of the loadout in use with changes not saved'); return close(r, fails, 'LD-4'); }
  await act(page, 'ld-discard'); await act(page, 'ld-noform'); await page.waitForTimeout(150);
  if (/Unsaved/.test(await says(page) || '') || await lit('balanced')) fails.push('LD-4 Discard kept the change of the loadout in use');
  await stand(page, 2); await page.waitForTimeout(500);
  s.calls.length = 0;
  await dirty(); await stand(page, 3);
  if (!await asks() || await name(page) !== 'Boss Nights') fails.push('LD-4 another loadout took the page with changes not saved');
  await act(page, 'ld-stay');
  if (!await lit('balanced') || await asks()) fails.push('LD-4 Cancel lost the change');
  await act(page, 'new');
  if (!await asks()) fails.push('LD-4 New Loadout took the page with changes not saved');
  await act(page, 'ld-stay');
  await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  if (!await isOpen() || !await asks()) fails.push('LD-4 the window shut on changes not saved');
  else {
    await act(page, 'ld-discard'); await page.waitForTimeout(400);
    if (await isOpen()) fails.push('LD-4 Discard does not go on to shut the window');
    if (wrote(s).length) fails.push('LD-4 Discard sent ' + JSON.stringify(wrote(s)));
    await openWin(page, 'p', 'hunt-prep'); await page.waitForTimeout(300);
    const kept = /Unsaved/.test(await says(page) || '');
    await stand(page, 2); await page.waitForTimeout(400);
    if (kept || await lit('balanced')) fails.push('LD-4 Discard kept the change');
    await dirty(); await stand(page, 3); await act(page, 'ld-save-go'); await settled(page, s, 0);
    if (wrote(s).join() !== 'set_options:1' || await name(page) !== 'Long Shots') fails.push('LD-4 Save did not save and go on: ' + JSON.stringify([wrote(s), await name(page)]));
    await page.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
    if (await isOpen()) fails.push('LD-4 the window with nothing changed does not shut');
  }
  await close(r, fails, 'LD-4');
}

async function inTheHunt(open, fails) {
  const r = await window1(open, L.kitsInHunt({ twin: true }));
  if (!r.ok) { fails.push('LD-5 Loadouts did not open'); await r.ctx.close(); return; }
  const { page, s } = r, off = (q) => page.evaluate(([w, x]) => { const b = document.querySelector(w + x); return b ? b.disabled : null; }, [W, q]);
  await stand(page, 2); await page.waitForTimeout(500);
  s.calls.length = 0;
  if (await off('.ld-foot [data-hs-act="apply"]') !== true || !/Shield|Tank/i.test(await says(page) || '')) fails.push('LD-5 a loadout of another weapon type can be swapped to, or does not say what it requires: ' + await says(page));
  for (const q of ['.ld-stand.is-new', '.ld-head [data-hs-act="use-equipped"]', '.ld-head [data-hs-act="delete"]']) if (await page.locator(W + q).count() && await off(q) !== true && !/delete/.test(q)) fails.push('LD-5 ' + q + ' is lit in a hunt');
  if (await page.locator(W + '.ld-gear .is-new, ' + W + '.ld-gear .is-change').count()) fails.push('LD-5 gear is marked to change in a hunt, where only the bar changes');
  await stand(page, 4); await page.waitForTimeout(500);
  await act(page, 'apply'); await settled(page, s, 0);
  if (wrote(s).join() !== 'apply:3') fails.push('LD-5 Swap Action Bar sent ' + JSON.stringify(wrote(s)));
  if (!/Bar/.test(await page.evaluate((w) => { const e = document.querySelector(w + '.ld-stand.is-on em'); return e ? e.textContent : ''; }, W))) fails.push('LD-5 a loadout whose bar alone is in use does not say so');
  s.calls.length = 0;
  await act(page, 'ld-supplies');
  const rows = await page.locator(W + '.ld-sup-row').count();
  const shrimp = await page.evaluate((w) => { const b = document.querySelector(w + '.ld-sup-row [data-tip="item.cooked_shrimp"]'), li = b && b.closest('li'); return li ? li.querySelectorAll(':scope > span')[2].textContent + '/' + li.querySelectorAll(':scope > span')[3].textContent + (li.querySelector('[data-hs-act="carry"]') ? ' and Carry' : '') : 'not listed'; }, W);
  if (shrimp !== '0/143') fails.push('LD-5 what the hunt carries with none in the bag: ' + shrimp);
  if (rows < 4) fails.push('LD-5 Hunt Supplies lists ' + rows + ' of the bag');
  else {
    await act(page, 'carry', '[data-item="cooked_trout"]'); await page.waitForTimeout(250);
    if (wrote(s).length) fails.push('LD-5 Carry sent before its amount: ' + JSON.stringify(wrote(s)));
    await page.click('[data-hs-act="amt-go"]'); await settled(page, s, 0);
    if (wrote(s).join() !== 'restock:cooked_trout') fails.push('LD-5 Carry sent ' + JSON.stringify(wrote(s)));
  }
  await act(page, 'ld-back');
  if (!await name(page)) fails.push('LD-5 Back does not return to the loadout');
  await close(r, fails, 'LD-5');
}

const tipped = (page) => page.evaluate(() => [...document.querySelectorAll('.ik-tip')].filter((e) => e.getClientRects().length).map((e) => e.textContent).join('|'));
async function stands(open, fails) {
  const r = await window1(open, L.kits({ rare: true }));   // its Rare ring stays on under a loadout saved with the plain one, so it is never marked
  if (!r.ok) { fails.push('LD-6 Loadouts did not open'); await r.ctx.close(); return; }
  const { page } = r;
  await wait(page, (w) => document.querySelectorAll(w + 'canvas.ld-hero').length === 3, W);
  await page.waitForTimeout(900);
  const drawn = await page.evaluate(DRAWN, W);
  if (drawn.length !== 3 || drawn.includes(false)) fails.push('LD-6 the heroes on the boards are not painted: ' + JSON.stringify(drawn));
  const tall = await page.evaluate((w) => [...document.querySelectorAll(w + 'canvas.ld-hero')].map((c) => Math.round(c.getBoundingClientRect().height)), W);
  if (tall.some((h) => h !== tall[0] || h > 130)) fails.push('LD-6 a hero is taller than the boards: ' + tall.join());
  const use = await page.evaluate((w) => [...document.querySelectorAll(w + '.ld-stand')].map((b) => (b.querySelector('em') ? 'x' : '-')).join(''), W);
  if (use !== 'x----') fails.push('LD-6 In Use stands on ' + use);
  if (await page.locator(W + '.ld-gear .is-new').count()) fails.push('LD-6 the loadout in use marks gear to change');
  await stand(page, 2); await page.waitForTimeout(500);
  const v = await page.evaluate((w) => ({ marks: document.querySelectorAll(w + '.ld-gear .is-new').length, note: (document.querySelector(w + '.ld-note') || {}).textContent }), W);
  if (v.marks !== 2 || !/2/.test(v.note || '')) fails.push('LD-6 two pieces change, the page says ' + JSON.stringify(v));
  /* the other way round the shield comes off, which is a change too, and the stand in use says it follows the gear */
  await act(page, 'apply'); await page.waitForTimeout(600); await stand(page, 1); await page.waitForTimeout(500);
  const o = await page.evaluate((w) => ({ marks: document.querySelectorAll(w + '.ld-gear .is-new').length, note: (document.querySelector(w + '.ld-note') || {}).textContent }), W);
  if (o.marks !== 2 || !/2/.test(o.note || '')) fails.push('LD-6 a weapon changes and the shield comes off, the page says ' + JSON.stringify(o));
  await page.hover(W + '.ld-gear > [data-tip="gear.shield"]'); await page.waitForTimeout(450);
  if (!/Unequips/.test(await tipped(page))) fails.push('LD-6 the shield that comes off says ' + JSON.stringify(await tipped(page)));
  await page.hover(W + '.ld-stand[data-tip="in-use"]'); await page.waitForTimeout(450);
  if (!/In Use.*Boss Nights.*At the start and end of each hunt/s.test(await tipped(page))) fails.push('LD-6 In Use says ' + JSON.stringify(await tipped(page)));
  await close(r, fails, 'LD-6');
}

async function drags(open, fails) {
  /* (Packs holds Offense alone: two Support abilities in its last slots) */
  const r = await window1(open, (e) => { L.kits()(e); for (const [i, id] of [[17, 'challenge'], [18, 'dig_in']]) e.hunt_settings.slots[i] = { action: { type: 'ability', id }, conditions: [], join: 'and', usable: true }; });
  if (!r.ok) { fails.push('LD-7 Loadouts did not open'); await r.ctx.close(); return; }
  const { page, s } = r;
  const bar = () => page.evaluate((w) => [...document.querySelectorAll(w + '.ld-grp')].map((g) => [...g.querySelectorAll('.ld-cell[data-tip^="slot."]')].map((c) => c.getAttribute('aria-label').split(',')[0]).join('>')), W);
  const mid = (g, n) => page.evaluate(([w, i, k]) => { const e = document.querySelectorAll(w + '.ld-grp')[i].querySelectorAll('.ld-cell')[k], b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, [W, g, n]);
  const drag = async (a, b) => { await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(a[0] + 8, a[1] + 3); await page.mouse.move(...b, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(400); };
  /* (which bar slot holds what: a group lists its tiles in slot order, so two groups can trade slots and read the same) */
  const held = () => page.evaluate((w) => [...document.querySelectorAll(w + '.ld-cell[data-tip^="slot."]')].map((c) => c.getAttribute('data-slot') + ' ' + c.getAttribute('aria-label').split(',')[0]).join('>'), W);
  s.calls.length = 0;
  const was = await bar(), stood = await held();
  await drag(await mid(0, 0), await mid(1, 1));
  if (await held() !== stood) fails.push('LD-7 a supply dropped among the abilities moved: ' + JSON.stringify([stood, await held()]));
  await drag(await mid(0, 0), await mid(0, 1));
  const now = await bar(), a = was[0].split('>'), b = now[0].split('>');
  if (b[0] !== a[1] || b[1] !== a[0] || now[1] !== was[1]) fails.push('LD-7 a tile dragged onto the next one does not trade places: ' + JSON.stringify([was, now]));
  /* one order through both ability groups: the first of one takes the place of the first of the other */
  const first = (g) => page.evaluate(([w, i]) => { const e = document.querySelectorAll(w + '.ld-grp')[i].querySelector('.ld-cell[data-tip^="slot."]'); return e && [e.getAttribute('aria-label').split(',')[0], e.querySelector('.ld-pri').textContent]; }, [W, g]);
  const one = await first(1), two = await first(2);
  if (!one || !two) fails.push('LD-7 the fixture holds no ability in one of the groups: ' + JSON.stringify([one, two]));
  else {
    const rank = (name) => page.evaluate(([w, q]) => { const e = [...document.querySelectorAll(w + '.ld-cell[data-tip^="slot."]')].find((c) => c.getAttribute('aria-label').startsWith(q + ',')); return e.querySelector('.ld-pri').textContent; }, [W, name]);
    await drag(await mid(1, 0), await mid(2, 0));
    if (await rank(one[0]) !== two[1] || await rank(two[0]) !== one[1]) fails.push('LD-7 an ability dropped on the other group does not trade priorities: ' + JSON.stringify([one, two, await rank(one[0]), await rank(two[0])]));
    const all = await page.evaluate((w) => document.querySelectorAll(w + '.ld-pri').length, W), high = await rank(one[0]) === '1' ? 1 : await rank(two[0]) === '1' ? 2 : 0;
    if (high) {
      const free = await page.evaluate(([w, i]) => [...document.querySelectorAll(w + '.ld-grp')[i].querySelectorAll('.ld-cell')].findIndex((c) => c.classList.contains('is-empty')), [W, 3 - high]);
      await drag(await mid(high, 0), await mid(3 - high, free));
      if (await rank((high === 1 ? one : two)[0]) !== String(all)) fails.push('LD-7 an ability dropped on an empty tile is not the last: ' + await rank((high === 1 ? one : two)[0]) + ' of ' + all);
    }
  }
  if (wrote(s).length) fails.push('LD-7 a drag sent ' + JSON.stringify(wrote(s)));
  await close(r, fails, 'LD-7');
}

async function switchOff(open, fails) {
  const r = await window1(open, L.kits(), SIZES[0], { iron: false });
  const seen = await r.page.evaluate((w) => ({ live: !!document.querySelector(w + '[data-hs-act="basic"], ' + w + '.hpb-foot'), iron: document.querySelectorAll('.ld').length,
    asked: performance.getEntriesByType('resource').map((e) => e.name).filter((u) => /hunt-prep\/loadout|iron-loadouts|loadout-rack/.test(u)) }), W);
  if (!r.ok || !seen.live || seen.iron || seen.asked.length) fails.push('LD-8 with the switch off this is not today\'s Hunt Preparation: ' + JSON.stringify(seen));
  await close(r, fails, 'LD-8');
}

async function names(open, shot, fails) {
  const r = await window1(open, L.kits());
  if (!r.ok) { fails.push('LD-9 Loadouts did not open'); await r.ctx.close(); return; }
  const { page } = r, head = await page.evaluate((w) => (document.querySelector(w + '.hs-win-title') || document.querySelector(w + 'h2') || {}).textContent, W);
  if (!/^Loadouts$/.test((head || '').trim())) fails.push('LD-9 the window is named ' + JSON.stringify(head));
  const door = await page.evaluate(() => { const b = document.querySelector('.hb-prep'); return b ? b.getAttribute('aria-label') : null; });
  if (!/^Loadouts/.test(door || '')) fails.push('LD-9 the Action Bar\'s press is named ' + JSON.stringify(door));
  const x = await page.evaluate((w) => document.querySelector(w + '.hs-close').getAttribute('aria-label'), W);
  if (x !== 'Close Loadouts') fails.push('LD-9 the X is named ' + JSON.stringify(x));
  /* the Action Bar's Loadout panel says the window's name; a press that opens a window closes its panel */
  const pop = (id) => page.evaluate((k) => { const e = document.querySelector('.hi-pop.is-' + k); return { open: e.classList.contains('is-open'), says: [...e.querySelectorAll('.hb-prep, .hb-effects')].map((b) => b.innerText.trim()).join() }; }, id);
  await page.evaluate(() => { const e = document.activeElement; if (e && e.blur) e.blur(); });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator('.hi-key', { hasText: 'Combat Rules' }).click(); await page.waitForTimeout(250);
  await page.click('.hi-pop.is-preset > .hi-pop-go');
  if ((await pop('preset')).says.toLowerCase() !== 'loadouts') fails.push('LD-9 the Loadout panel\'s press says ' + JSON.stringify(await pop('preset')));
  await shot(page, 'loadouts-action-bar-panel');
  /* a loadout nobody has named has one name on the press and in its panel; the open panel stands over the screen's own notices, and only while it is open (played through 2026-12-24) */
  const over = () => page.evaluate(() => Number(getComputedStyle(document.querySelector('.hs-screen')).zIndex) < Number(getComputedStyle(document.querySelector('.hs-hud:not(.is-screen)')).zIndex));
  r.s.env.hunt_settings.presets = r.s.env.hunt_settings.presets.map((p) => ({ ...p, name: 'Preset ' + (p.preset + 1) })); await pushEnvelope(page, r.s); await page.waitForTimeout(400);
  const called = await page.evaluate(() => ['.hi-pop-go', '.hs-name-t'].map((q) => document.querySelector('.hi-pop.is-preset ' + q).textContent.trim()));
  if (!/Loadout \d$/.test(called[0]) || !called[0].endsWith(called[1])) fails.push('LD-9 the loadout is named ' + JSON.stringify(called));
  if (!(await over())) fails.push('LD-9 a notice lies over the bar\'s open panel');
  /* each press says what it sets over what it is set to, and stands no taller for it (logic audit 2026-12-27: Nearest, Offensive and Chase named nothing) */
  const rail = await page.evaluate(() => [...document.querySelectorAll('.hi-pop-go')].map((b) => { const l = b.querySelector('small'), v = b.querySelector('span'), r = (e) => e.getBoundingClientRect();
    return { says: l ? l.textContent : '', over: !l || r(l).bottom <= r(v).top + 1, high: Math.round(r(b).height) }; }));
  if (rail.map((x) => x.says).join() !== 'Target,Fighting Style,Loadout,Movement,' || rail.some((x) => !x.over || x.high > 38)) fails.push('LD-9 the Combat Rules presses read ' + JSON.stringify(rail));
  await page.click('.hi-pop.is-more > .hi-pop-go'); await page.click('.hi-pop.is-more .hb-effects'); await page.waitForTimeout(300);
  if (await over()) fails.push('LD-9 the notices stay under the bar with its panel shut');
  if ((await pop('more')).open) fails.push('LD-9 the Action Bar\'s More panel stays open behind Settings');
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  /* ...with a window open too, one that stands clear of the bar: the bar's layer then drops under the notices' own, so only the panel's rule keeps them off it */
  await openWin(page, 'b', 'inventory');
  const pick = '.hi-pop.is-preset > .hi-pop-go';
  await page.click(pick); await page.waitForTimeout(250);
  if (!(await pop('preset')).open || !(await over())) fails.push('LD-9 a notice lies over the bar\'s open panel while Inventory is open');
  await page.click(pick); await page.waitForTimeout(250);
  await openWin(page, 'h', 'hunts');
  const go = '.rdy [data-hs-act="go-prep"]', ready = '[data-hs-win="hunts"] [data-hs-act="to-ready"]';
  await wait(page, (q) => !!document.querySelector(q), ready);
  await page.click(ready).catch(() => {});
  await wait(page, () => !!document.querySelector('.rdy-more'));
  await page.click('.rdy-more').catch(() => {});   // the loadouts stand behind More Settings
  await wait(page, (q) => !!document.querySelector(q), go);
  if (!await page.locator(go).count()) fails.push('LD-9 Hunts has no way to edit the loadouts it lists');
  else {
    await page.locator(go).first().click();
    if (!await wait(page, (w) => !!document.querySelector(w + '.ld-stand'), W)) fails.push('LD-9 Edit Loadouts in Hunts does not open Loadouts');
  }
  const card = await page.evaluate(async () => { const at = document.querySelector('script[type="module"][src*="?v="]'), v = at ? new URL(at.src).search : ''; const k = await import(new URL('./src/shell/key-words.js' + v, document.baseURI).href); return k.coachWords({ id: 'save_setup', title: 'Save a Setup', text: 'x' }, false, false, true); });
  if (!/Loadout/.test(card.title) || !/Loadout/.test(card.text) || /[Ss]etup/.test(card.title + card.text)) fails.push('LD-9 the coach still says setup: ' + JSON.stringify(card));
  await close(r, fails, 'LD-9');
}

async function configure(open, shot, fails) {
  const r = await window1(open, L.kits());
  if (!r.ok) { fails.push('LD-10 Loadouts did not open'); await r.ctx.close(); return; }
  const { page, s } = r, there = () => page.evaluate((w) => { const v = (e) => !!e && e.getClientRects().length > 0; const win = document.querySelector(w.trim()); return { page: v(win.querySelector(':scope > .is-page')), ld: v(win.querySelector('.ld')), fits: win.getBoundingClientRect().bottom <= innerHeight }; }, W);
  const was = await there();
  await act(page, 'd-stance', '[data-val="balanced"]');
  s.calls.length = 0;
  await page.click(W + '.ld-cell[data-tip^="slot."]');
  await wait(page, (w) => !!document.querySelector(w.trim() + ' > .is-page .cfa-foot'), W);
  await page.waitForTimeout(200);
  await shot(page, 'loadouts-configure-action');
  const now = await there();
  if (!now.page || now.ld || !now.fits) fails.push('LD-10 Configure Action does not have the window to itself: ' + JSON.stringify([was, now]));
  await page.click(W.trim() + ' > .hs-win-head .hs-back'); await page.waitForTimeout(250);
  const back = await there();
  if (back.page || !back.ld || !/Unsaved/.test(await says(page) || '')) fails.push('LD-10 Back does not return to the loadout as it was left: ' + JSON.stringify([back, await says(page)]));
  if (wrote(s).length) fails.push('LD-10 a look at a slot sent ' + JSON.stringify(wrote(s)));
  const tab = async (grp) => {
    await page.click(W + '.ld-cell.is-plus[data-grp="' + grp + '"]'); await wait(page, (w) => !!document.querySelector(w.trim() + ' > .is-page [data-x="tab"][aria-selected="true"]'), W);
    const on = await page.evaluate((w) => { const e = document.querySelector(w.trim() + ' > .is-page').querySelector('[data-x="tab"][aria-selected="true"]'); return e ? e.getAttribute('data-tab') : null; }, W);
    await page.click(W.trim() + ' > .hs-win-head .hs-back'); await page.waitForTimeout(200);
    return on;
  };
  /* one size: an empty slot, a food picked, a spell with three tests; Save stays in it */
  const size = () => page.evaluate((w) => { const e = document.querySelector(w.trim()), b = e.getBoundingClientRect(), v = e.querySelector('.is-page .cfa-foot [data-x="save"]'), g = v && v.getBoundingClientRect(); return [Math.round(b.width) + 'x' + Math.round(b.height), !g || (g.top > b.top && g.bottom < b.bottom)]; }, W);
  const sizes = [await size()], P = W.trim() + ' > .is-page ', press = (sel, n = 0) => page.$$eval(P + sel, (all, k) => all[k].click(), n);   // by script: a page that has grown under its own head is a red size below, never a press that can't land
  await page.click(W + '.ld-cell.is-plus[data-grp="supplies"]'); await wait(page, (p) => !!document.querySelector(p + '[data-x="pick"]'), P); await page.waitForTimeout(250); sizes.push(await size());
  await press('[data-x="pick"]', 1); await page.waitForTimeout(250); sizes.push(await size());
  await press('[data-x="tab"][data-tab="spells"]'); await press('[data-x="pick"]', 2); await press('[data-x="add"]'); await press('[data-x="add"]'); await page.waitForTimeout(250); sizes.push(await size());
  if (new Set(sizes.map(([z]) => z)).size !== 1 || sizes.some(([, ok]) => !ok)) fails.push('LD-10 the window changes size as a slot is filled: ' + JSON.stringify(sizes));
  await press('[data-x="cancel"]'); await page.waitForTimeout(250);
  const tabs = [await tab('supplies'), await tab(await page.evaluate((w) => document.querySelector(w + '.ld-cell.is-plus:not([data-grp="supplies"])').getAttribute('data-grp'), W)), await tab('supplies')].join();
  if (tabs !== 'food,spells,food') fails.push('LD-10 an empty tile under Supplies, then one under an ability group, then Supplies again, open on ' + tabs);
  await close(r, fails, 'LD-10');
}

async function readiness(open, shot, fails) {
  for (const [size, lang] of [[SIZES[0], null], [SIZES[1], null], [SIZES[0], 'pt-BR'], [SIZES[0], 'pl-PL']]) {
    const r = await window1(open, L.kits({ long: 'bare' }), size, { lang }), at = size.join('x') + ' ' + (lang || 'en');
    const v = await r.page.evaluate((w) => { const li = document.querySelector(w + '.ld-ready > .ik-row'), n = li && li.querySelector('span'), b = li && li.querySelector('b'); if (!li) return null;
      const box = li.closest('.ld-ready').getBoundingClientRect(), a = n.getBoundingClientRect(), c = b.getBoundingClientRect();
      return { name: n.textContent, cut: n.scrollWidth > n.clientWidth + 1, why: b.textContent, loss: b.classList.contains('is-loss') || li.className.includes('loss') || /loss/.test(b.className), out: c.right > box.right - 4 || a.right > c.left - 3 || c.height > 26 }; }, W);
    if (!v || v.name !== 'Wolframbartholomewed' || v.cut || v.out || !v.why || /^(Ready|Pronto|Gotowy)$/.test(v.why)) fails.push('LD-11 ' + at + ': ' + JSON.stringify(v));
    await shot(r.page, 'loadouts-readiness-' + at.replace(/[^\w]+/g, '-'));
    await close(r, fails, 'LD-11');
  }
}

/* a bow over the bar of the axes: a hunt would lock every ability on it */
const LOCKED = { en: ['Add Abilities', 'Action Bar Wrong weapon type', 'Ready'], 'pt-BR': ['Pôr Habilidades', 'Barra de Ação Tipo de arma errado', 'Tudo Pronto'], 'pl-PL': ['Dodaj zdolności', 'Pasek akcji Niewłaściwy rodzaj broni', 'Gotowe'] };
async function locked(open, shot, fails) {
  for (const lang of [null, 'pt-BR', 'pl-PL']) {
    const at = 'LD-16 ' + (lang || 'en') + ' ', say = LOCKED[lang || 'en'], r = await window1(open, (e) => {
      L.kits({ long: true })(e);
      e.equipment = { ...L.KITS.bow };
      Object.assign(e.hunt_settings, { discipline: 'ranged', role: 'ranger' });
    }, SIZES[0], { lang });
    if (!r.ok) { fails.push(at + 'Loadouts did not open'); await r.ctx.close(); continue; }
    const { page, s } = r, held = () => s.env.hunt_settings.slots.map((x) => (x && !x.empty ? x.action.id : '')), was = held();
    const row = () => page.evaluate((w) => { const li = document.querySelector(w + '.ld-ready > .ik-row'), n = li.querySelector('span'), b = li.querySelector('b'), p = li.querySelector('button'), x = li.closest('.ld-ready').getBoundingClientRect(), a = n.getBoundingClientRect(), c = (p || b).getBoundingClientRect();
      return { says: b.textContent, press: !!p && !p.disabled, whole: n.scrollWidth <= n.clientWidth + 1 && c.right <= x.right - 3 && a.right <= c.left - 3 && li.getBoundingClientRect().height <= 22 }; }, W);
    const v = await row();
    await page.mouse.move(5, 5); await page.waitForTimeout(150); await page.hover(W + '.ld-ready > .ik-row > span'); await page.waitForTimeout(450);
    const tip = await page.evaluate(() => [...document.querySelectorAll('.ik-tip')].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ')).join('|'));
    if (v.says !== say[0] || !v.press || !v.whole || !tip.includes(say[1])) fails.push(at + 'the row reads ' + JSON.stringify([v, tip]));
    await page.mouse.move(5, 5); await page.waitForTimeout(250);
    await shot(page, 'loadouts-locked-bar-' + (lang || 'en'));
    await act(page, 'ld-moves'); await page.waitForTimeout(600);
    const after = await row(), now = held(), opts = sent(s, 'hr_action_set_options'), added = now.filter((id, i) => id !== was[i]);
    if (wrote(s).join() !== 'set_options:0' || opts.length !== 1 || !added.includes('precision_shot') || was.some((id, i) => id && id !== now[i] && moveOf('ranged', id) !== now[i])) fails.push(at + 'Add Abilities sent ' + JSON.stringify([wrote(s), added, now]));
    if (after.says !== say[2] || after.press) fails.push(at + 'after it the row reads ' + JSON.stringify(after));
    await close(r, fails, at);
  }
}

/* another role's weapon put on in town: the role is said where it was pressed, and no loadout is named, for none is written */
async function newRole(open, fails) {
  const r = await open({ viewport: { width: 1366, height: 768 }, shippedFonts: true, before: (p) => p.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron')), mutateEnv: (e) => { L.kits()(e); e.inventory.practice_bow = 1; } });
  L.serve(r.s);
  const { page } = r, B = '[data-hs-win="inventory"] ';
  if (!(await openWin(page, 'b', 'inventory')) || !(await wait(page, (w) => !!document.querySelector(w + '[data-item="practice_bow"]'), B))) { fails.push('LD-13 the bow is not in the Inventory'); await r.ctx.close(); return; }
  await page.click(B + '[data-item="practice_bow"]'); await page.waitForTimeout(250);
  /* it changes the role, so the first press asks and the second equips (keep-the-role.mjs) */
  await page.click(B + '[data-hs-act="primary"]'); await page.waitForTimeout(250);
  if (wrote(r.s).length) fails.push('LD-13 a bow that changes the role went on without asking: ' + JSON.stringify(wrote(r.s)));
  await page.click(B + '[data-hs-act="it-yes"]');
  await wait(page, (w) => [...document.querySelectorAll(w + '.hh-intent-msg')].some((e) => /Ranger/.test(e.textContent)), B, 4000);
  const said = await page.evaluate((w) => [...document.querySelectorAll(w + '.hh-intent-msg')].map((e) => e.textContent).filter(Boolean).join('|'), B);
  if (!/^Combat Role changed to Ranger\./.test(said) || /Packs/.test(said)) fails.push('LD-13 a bow equipped over the axes of the loadout in use says ' + JSON.stringify(said));
  await close(r, fails, 'LD-13');
}

/* gear in Storage, gone, on another hero or at the Market: said before the press; and what the server refuses names the piece */
const WORDS = { en: ['2 Pieces Unavailable', 'Requires Iron Sword (In Storage).', 'Equipped on Hesta'], 'pt-BR': ['2 Peças Indisponíveis', 'No Depósito', 'Em Uso por Hesta'], 'pl-PL': ['2 niedostępne części', 'w Magazynie', 'nosi Hesta'] };
async function away(open, shot, fails) {
  const names = { 2: 'Hesta' };
  const tip = (page) => page.evaluate(() => [...document.querySelectorAll('.ik-tip, .hw-tip')].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ')).join('|'));
  const hover = async (page, q) => { await page.mouse.move(5, 5); await page.waitForTimeout(150); await page.hover(W + q); await page.waitForTimeout(450); return tip(page); };
  const read = (page) => page.evaluate((w) => { const g = (q) => document.querySelector(w + q), b = g('[data-hs-act="apply"]'); return { note: g('.ld-note').textContent, foot: g('.ld-foot').innerText.replace(/\s+/g, ' '), off: !!b && b.disabled,
    marked: [...document.querySelectorAll(w + '.ld-gear > .is-gone')].map((e) => e.getAttribute('data-tip')) }; }, W);
  for (const lang of [null, 'pt-BR', 'pl-PL']) {
    const at = 'LD-14 ' + (lang || 'en') + ' ', say = WORDS[lang || 'en'], r = await window1(open, L.kits({ away: true }), SIZES[0], { lang, names });
    if (!r.ok) { fails.push(at + 'Loadouts did not open'); await r.ctx.close(); continue; }
    const { page, s } = r;
    await stand(page, 2); await page.waitForTimeout(500);
    const a = await read(page), look = await page.evaluate(LOOK, W);
    await shot(page, 'loadouts-away-' + (lang || 'en'));
    if (a.note !== say[0] || !a.foot.includes(say[1]) || !a.off || a.marked.join() !== 'gear.weapon,gear.shield') fails.push(at + 'a sword in Storage and a shield that is gone read ' + JSON.stringify(a));
    if (look.out.length || look.cut.length || look.over.length) fails.push(at + 'is cut: ' + JSON.stringify(look));
    if (!lang) {
      const all = await hover(page, '.ld-note'), one = await hover(page, '[data-tip="gear.weapon"]');
      if (!/Iron Sword.*In Storage.*Bronze-Rimmed Shield.*Not in Bag or Storage/i.test(all) || !/Iron Sword.*Location.*In Storage/i.test(one)) fails.push(at + 'the tooltips do not say where: ' + JSON.stringify([all, one]));
      s.calls.length = 0; await page.click(W + '[data-hs-act="apply"]', { force: true }); await page.waitForTimeout(300);
      if (wrote(s).length) fails.push(at + 'Equip Loadout sent ' + JSON.stringify(wrote(s)) + ' without its gear');
    }
    await stand(page, 3); await page.waitForTimeout(500);
    const b = await read(page), hers = await hover(page, '[data-tip="gear.boots"]');
    if (b.marked.join() !== 'gear.boots,gear.cape' || !b.foot.includes(say[2]) || !hers.includes(say[2])) fails.push(at + 'a Rare on another hero, one at the Market and one in Storage read ' + JSON.stringify([b, hers]));
    await close(r, fails, 'LD-14');
  }
  const r = await window1(open, L.kits({ rares: true }), SIZES[0], { names });
  if (!r.ok) { fails.push('LD-14 Loadouts did not open'); await r.ctx.close(); return; }
  for (const [n, body, want] of [[2, { error: 'missing_item', item: 'iron_sword', have: 0, need: 1 }, 'Not in the bag: Iron Sword. Nothing was equipped.'],
    [3, { error: 'piece_worn', piece: L.RARES.boots, worn: { slot: 2, equip_slot: 'boots' } }, 'Already equipped on Hesta: Leather Boots. Nothing was equipped.']]) {
    r.s.answer.hr_hunt_preset_apply = () => ({ ok: false, ...body });
    await stand(r.page, n); await r.page.waitForTimeout(400);
    const lit = await read(r.page);
    if (lit.off || lit.marked.length) fails.push('LD-14 a loadout with everything at hand reads ' + JSON.stringify(lit));
    await act(r.page, 'apply'); await wait(r.page, (w) => { const e = document.querySelector(w + '.ld-say'); return !!e && /equipped\.$/.test(e.textContent); }, W, 4000);
    if (await says(r.page) !== want) fails.push('LD-14 refused for ' + body.error + ', it says ' + JSON.stringify(await says(r.page)));
  }
  await close(r, fails, 'LD-14');
}

/* A RING FITS EITHER HAND: the hero wears copper and jasper; Packs, in use, and Boss Nights were saved with the pair turned (Boss Nights as
   it is worn, the second time), Long Shots with jasper and a signet */
async function rings(open, fails) {
  const hands = (bag) => (e) => {
    L.kits()(e);
    Object.assign(e.equipment, { ring1: 'copper_ring', ring2: 'seam_jasper_band' });
    if (bag) e.inventory.banded_signet = 1;
    e.hunt_presets.forEach((p, i) => Object.assign(p.gear, i === 2 ? { ring1: 'seam_jasper_band', ring2: 'banded_signet' } : i === 1 && !bag ? { ring1: 'copper_ring', ring2: 'seam_jasper_band' } : { ring1: 'seam_jasper_band', ring2: 'copper_ring' }));
  };
  const read = (page) => page.evaluate((w) => { const all = (q) => [...document.querySelectorAll(w + '.ld-gear > ' + q)].map((e) => e.getAttribute('data-tip')).filter((t) => /ring/.test(t)).join(), b = document.querySelector(w + '[data-hs-act="apply"]');
    return { note: (document.querySelector(w + '.ld-note') || {}).textContent || '', fresh: all('.is-new'), gone: all('.is-gone'), rings: [...document.querySelectorAll(w + '.ld-gear > [data-tip^="gear.ring"]')].map((e) => e.getAttribute('aria-label')).join('|'), off: !b || b.disabled }; }, W);
  for (const bag of [true, false]) {
    const r = await window1(open, hands(bag), SIZES[0]), at = 'LD-17 ' + (bag ? '' : 'with no signet in the bag ');
    if (!r.ok) { fails.push(at + 'Loadouts did not open'); await r.ctx.close(); continue; }
    const { page, s } = r, used = await read(page);
    if (/Unsaved/.test(used.note) || used.fresh || used.gone) fails.push(at + 'the loadout in use, its rings turned, reads ' + JSON.stringify(used));
    await stand(page, 2); await page.waitForTimeout(400);
    const pair = await read(page);
    if (pair.fresh || pair.gone || pair.off) fails.push(at + 'the worn pair saved ' + (bag ? 'the other way round' : 'as it is worn') + ' reads ' + JSON.stringify(pair));
    await stand(page, 3); await page.waitForTimeout(400);
    const one = await read(page);
    if (one.fresh !== 'gear.ring1' || !/Banded Signet.*Seam Jasper Band/.test(one.rings) || one.gone !== (bag ? '' : 'gear.ring1') || one.off === bag) fails.push(at + 'one shared ring on the other hand reads ' + JSON.stringify(one));
    if (bag) { s.calls.length = 0; await act(page, 'apply'); await page.waitForTimeout(400); if (sent(s, 'hr_hunt_preset_apply').length !== 1) fails.push(at + 'Equip Loadout sent ' + JSON.stringify(wrote(s))); }
    await close(r, fails, 'LD-17');
  }
}

/* A LOADOUT KEEPS WHAT WAS SAVED IN IT (1794-setup-keeps-gear.sql): the one in use, its hero wearing something else, draws its own gear, marks what is
   not saved and can put its own back on or take the change; nothing under New Loadout or in Help says that it follows */
const UNSAVED = { en: ['Unsaved Gear', 'Gear Saved At the start and end of each hunt Other Weapon Types On Overwrite only'], 'pt-BR': ['Equipamento Não Salvo', 'No início e no fim de cada caçada'], 'pl-PL': ['Niezapisany ekwipunek', 'Na początku i na końcu polowania'] };
async function keeps(open, shot, fails) {
  /* the hero in `gear` with Packs in use, what Packs saved in the bag beside it; `o.gone`: items it no longer has, `o.set`: the weapon's discipline and role */
  const wears = (gear, o = {}) => (e) => {
    L.kits()(e);
    e.equipment = { ...gear };
    for (const id of Object.values(L.KITS.axes)) if (!Object.values(gear).includes(id)) e.inventory[id] = 1;
    for (const id of o.gone || []) delete e.inventory[id];
    if (o.set) Object.assign(e.hunt_settings, L.setOf(e, 0, ...o.set), { presets: e.hunt_settings.presets });
  };
  const read = (page) => page.evaluate((w) => {
    const g = (q) => document.querySelector(w + q), b = g('[data-hs-act="apply"]'), n = g('.ld-note');
    return { note: n.textContent, bad: n.classList.contains('is-short'), role: (g('.ld-role') || {}).textContent, foot: g('.ld-say').textContent, equip: b ? { off: b.disabled, lit: b.classList.contains('hw-primary'), why: b.getAttribute('data-off-why') } : null,
      over: !!g('.ld-head [data-hs-act="use-equipped"]'), marked: [...document.querySelectorAll(w + '.ld-gear > .is-new')].map((e) => e.getAttribute('aria-label')).join('|') };
  }, W);
  const tipOf = async (page, q) => {
    await page.mouse.move(5, 5); await page.waitForTimeout(150); await page.hover(W + q); await page.waitForTimeout(450);
    return page.evaluate(() => [...document.querySelectorAll('.ik-tip')].filter((e) => e.getClientRects().length).map((e) => e.innerText.replace(/\s+/g, ' ')).join('|'));
  };
  const light = { ...L.KITS.axes, boots: 'leather_boots' };
  for (const lang of [null, 'pt-BR', 'pl-PL']) {
    const r = await window1(open, wears(light), SIZES[0], { lang }), at = 'LD-15 ' + (lang || 'en') + ' ', say = UNSAVED[lang || 'en'];
    if (!r.ok) { fails.push(at + 'Loadouts did not open'); await r.ctx.close(); continue; }
    const { page, s } = r, v = await read(page), tip = v.note ? await tipOf(page, '.ld-note') : '';   // an empty note has no box to rest on
    if (v.note !== say[0] || v.bad || !tip.includes(say[1])) fails.push(at + 'the loadout in use, other boots on, reads ' + JSON.stringify([v.note, v.bad, tip]));
    await shot(page, 'loadouts-unsaved-gear-' + (lang || 'en'));
    if (lang) { await close(r, fails, at); continue; }
    if (v.marked !== 'Boots, Iron Boots' || !v.equip || v.equip.off || v.equip.lit || !v.over || v.foot) fails.push(at + 'it draws ' + JSON.stringify(v));
    /* New Loadout and Help say nothing of following; Equip Loadout puts the saved boots back on, and then nothing is unsaved */
    await act(page, 'new'); await page.waitForTimeout(250);
    if (await says(page) !== 'Saves equipped gear, Action Bar and combat rules') fails.push(at + 'New Loadout says ' + JSON.stringify(await says(page)));
    await page.click(W + '[data-hs-help]'); await page.waitForTimeout(250);
    const help = await page.evaluate((w) => document.querySelector(w + '.hs-win-help').innerText, W);
    if (!/The loadout in use saves gear changes at the start and end of each hunt\. Gear for another weapon type is saved only by Overwrite\./.test(help) || /hunt prep/i.test(help)) fails.push(at + 'Help says ' + JSON.stringify(help));
    await page.click(W + '[data-hs-help]'); await stand(page, 1); await page.waitForTimeout(300);
    await act(page, 'apply'); await page.waitForTimeout(500);
    const after = await read(page);
    if (wrote(s).join() !== 'apply:0' || s.env.equipment.boots !== 'iron_boots' || after.note || after.equip || after.over || after.marked) fails.push(at + 'after Equip Loadout: ' + JSON.stringify([wrote(s), s.env.equipment.boots, after]));
    await close(r, fails, at);
  }
  /* another weapon type on, and its own hatchets gone: the loadout keeps its role and its gear, says no more than unsaved, and Equip Loadout says why it is off */
  const q = await window1(open, wears(L.KITS.staff, { gone: ['iron_hatchets'], set: ['restoration', 'healer'] })), v = q.ok ? await read(q.page) : null;
  if (!v || v.note !== 'Unsaved Gear' || v.bad || v.foot || !/^Weapon, Iron Hatchets/.test(v.marked) || !/Melee/.test(v.role) || !v.equip || !v.equip.off || v.equip.lit || v.equip.why !== 'Requires Iron Hatchets (Not in Bag or Storage).') fails.push('LD-15 a staff on over the axes of the loadout in use reads ' + JSON.stringify(v));
  await shot(q.page, 'loadouts-unsaved-staff');
  /* ...and its own bar: read once, never the staff's; the bar in use changed elsewhere is read again; Save writes the axes' bar */
  const bar = (page) => page.evaluate((w) => [...document.querySelectorAll(w + '.ld-cell[data-slot][aria-label]')].map((e) => e.getAttribute('aria-label')).join('|'), W);
  const reads = () => sent(q.s, 'hr_hunt_preset_read').map((c) => c.body.p_preset).join(), axes = (b) => /Rend/.test(b) && !/Greater Mend|Circle of Renewal/.test(b);
  if (q.ok) {
    if (!axes(await bar(q.page)) || reads() !== '0') fails.push('LD-15 with a staff on, the axes\' loadout draws the bar ' + JSON.stringify([await bar(q.page), reads()]));
    q.s.answer.hr_action_set_options({ p_preset: 0, p_opts: { stance: 'defensive', slots: L.setOf(q.s.env, 0, 'dual_axe', 'melee_dps').slots } });
    await pushEnvelope(q.page, q.s); await q.page.waitForTimeout(500);
    const pressed = () => q.page.evaluate((w) => (document.querySelector(w + '[data-hs-act="d-stance"][aria-pressed="true"]') || { getAttribute() { return null; } }).getAttribute('data-val'), W);
    if (await pressed() !== 'defensive' || reads() !== '0,0') fails.push('LD-15 its style changed on the server reads ' + JSON.stringify([await pressed(), reads()]));
    q.s.calls.length = 0;
    await act(q.page, 'd-stance', '[data-val="balanced"]'); await act(q.page, 'save'); await settled(q.page, q.s, 0);
    const o = (sent(q.s, 'hr_action_set_options')[0] || { body: {} }).body.p_opts, ids = o && o.slots.filter(Boolean).map((x) => x.action.id);
    if (!o || o.stance !== 'balanced' || !ids.includes('rend') || ids.includes('greater_mend') || !axes(await bar(q.page))) fails.push('LD-15 Save with a staff on sent ' + JSON.stringify([ids, o && o.stance]));
    /* New Loadout saves what is worn and the bar in use, so it shows those */
    await act(q.page, 'new'); await q.page.waitForTimeout(300);
    if (!/Staff/.test(await q.page.evaluate((w) => [...document.querySelectorAll(w + '.ld-gear > *')].map((e) => e.getAttribute('aria-label')).join('|'), W))) fails.push('LD-15 New Loadout does not show the staff that is on');
  }
  await close(q, fails, 'LD-15');
  /* a Rare on over the plain boots it saved: not saved, and nothing for Equip Loadout to do (the server keeps the Rare on) */
  const p = await window1(open, (e) => {
    wears(L.KITS.axes)(e);
    delete e.inventory.iron_boots;
    e.pieces = { sell_left: 5, give_left: 0, pieces: [{ id: L.RARES.boots, base: 'iron_boots', slot: 'boots', rarity: 'rare', traits: [], signature: null, il: 20, worn: { slot: 0, equip_slot: 'boots' }, escrow: null, stored: false, sell: null }] };
  }), pv = p.ok ? await read(p.page) : null;
  if (!pv || pv.note !== 'Unsaved Gear' || pv.bad || pv.marked || pv.equip || !pv.over) fails.push('LD-15 a Rare on over the plain boots saved reads ' + JSON.stringify(pv));
  await close(p, fails, 'LD-15');
  /* in a hunt the one in use is what the hunt plays; nothing is unsaved in its own weapon type, as the hunt's end saves it, and another type's is */
  for (const [gear, set, want] of [[light, null, ['', /Melee/, /Iron Hatchets/]], [L.KITS.staff, ['restoration', 'healer'], ['Unsaved Gear', /Healer/, /Staff/]]]) {
    const h = await window1(open, (e) => { L.kitsInHunt()(e); e.equipment = { ...gear }; if (set) Object.assign(e.hunt_settings, L.setOf(e, 0, ...set), { presets: e.hunt_settings.presets }); }), hv = h.ok ? await read(h.page) : null;
    const worn = h.ok ? await h.page.evaluate((w) => document.querySelector(w + '.ld-gear > *').getAttribute('aria-label'), W) : '', moves = h.ok ? await bar(h.page) : '';
    if (!hv || hv.note !== want[0] || !want[1].test(hv.role) || !want[2].test(worn) || hv.marked || hv.equip || hv.over !== !!set || axes(moves) === !!set || sent(h.s, 'hr_hunt_preset_read').length) fails.push('LD-15 in a hunt the loadout in use reads ' + JSON.stringify([hv, worn, moves]));
    await close(h, fails, 'LD-15');
  }
}

async function tips(open, fails) {
  const r = await window1(open, L.kits());
  if (!r.ok) { fails.push('LD-12 Loadouts did not open'); await r.ctx.close(); return; }
  const { page } = r;
  for (const [q, want] of [['[data-hs-act="d-chase"]', /^Chase.*Moves to Target.*Holds at 1 Tile/s], ['.ld-step[data-val="1"]', /^Distance.*Tiles From Target.*1/s], ['.ld-dist', /^Distance.*Tiles From Target/s], ['[data-hs-act="sort"]', /^Sort.*conditions/s],
    ['[data-hs-act="clear"]', /^Clear/], ['[data-hs-act="d-stance"][data-val="balanced"]', /^Balanced/]]) {
    await page.mouse.move(5, 5); await page.waitForTimeout(150);
    await page.hover(W + q, { force: true }); await page.waitForTimeout(450);
    const says = await page.evaluate(() => [...document.querySelectorAll('.ik-tip')].filter((e) => e.getClientRects().length).map((e) => e.textContent).join('|'));
    if (!want.test(says)) fails.push('LD-12 ' + q + ' says ' + JSON.stringify(says));
  }
  await close(r, fails, 'LD-12');
}

const ONLY = process.argv.includes('--only') ? { rules: process.argv[process.argv.indexOf('--only') + 1].split(',') } : null;
/* what a trim took from the body counts in what the window needs: under a target's frame it "fit" at 328 px and stayed there, Save under the scroll */
async function trimmed(open, fails) {
  const r = await window1(open, L.kitsInHunt({ twin: true }), LAPTOP);
  if (!r.ok) { fails.push('LD-17 CONTROL: Loadouts did not open'); await r.ctx.close(); return; }
  const got = await r.page.evaluate(async () => {
    const { needed } = await import(performance.getEntriesByType('resource').map((e) => e.name).find((u) => /window-fit\.js/.test(u)));
    const w = document.querySelector('[data-hs-win="hunt-prep"]'), b = w.querySelector('.hs-win-body'), whole = w.offsetHeight;
    w.style.maxHeight = '350px'; b.style.maxHeight = '258px'; b.setAttribute('data-hs-trim', '');
    return [whole, needed(w)];
  });
  if (got[1] < got[0] - 4) fails.push('LD-17 a trimmed window ' + got[0] + ' px tall says it needs ' + got[1]);
  await close(r, fails, 'LD-17');
}

async function clicks(open, shot, fails) {
  const r = await window1(open, (e) => { L.kits()(e); e.inventory = { cooked_shrimp: 5 }; e.pieces = { sell_left: 5, give_left: 0, pieces: [] }; });
  if (!r.ok) { fails.push('LD-18 Loadouts did not open'); await r.ctx.close(); return; }
  const { page } = r, up = (id) => wait(page, (k) => !!document.querySelector('[data-hs-win="' + k + '"]:not(.is-leaving)'), id, 6000), cape = W + '.ld-gear > [data-tip="gear.cape"]', role = () => page.evaluate((q) => (document.querySelector(q) || { getAttribute() { return null; } }).getAttribute('role'), cape);
  await stand(page, 2); await page.waitForTimeout(500);
  await page.click(cape); await page.waitForTimeout(400);
  if (await role() !== 'img' || await page.locator('[data-hs-win="inventory"]').count()) { fails.push('LD-18 another loadout\'s gear opens the Inventory'); return close(r, fails, 'LD-18'); }
  await act(page, 'new'); await page.waitForTimeout(300);
  if (await role() !== 'button') fails.push('LD-18 New Loadout\'s gear is no press');
  await page.click(cape);
  const links = () => page.evaluate(() => [...document.querySelectorAll('[data-hs-win="inventory"] .hw-nofit-go .hs-goto')].filter((b) => b.getClientRects().length).map((b) => b.textContent).join());
  if (!await up('inventory')) fails.push('LD-18 a press on the gear does not open the Inventory');
  else {
    await page.waitForTimeout(500);
    await shot(page, 'loadouts-gear-pressed');
    const head = await page.evaluate(() => (document.querySelector('[data-hs-win="inventory"] .hw-slothead') || {}).textContent);
    if (!/Cape/.test(head || '') || await links() !== 'Shop,Storage,Market') fails.push('LD-18 the slot reads ' + JSON.stringify([head, await links()]));
    else { await page.click('[data-hs-win="inventory"] .hw-nofit-go [data-hs-goto^="storage"]'); if (!await up('storage')) fails.push('LD-18 Storage does not open from the slot'); }
  }
  await close(r, fails, 'LD-18');
}

async function barMenu(open, shot, fails) {
  const r = await window1(open, L.kits(), SIZES[2]);
  if (!r.ok) { fails.push('LD-19 Loadouts did not open'); await r.ctx.close(); return; }
  const { page, s } = r, go = '.hi-pop.is-preset .hi-pop-go';
  await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); }); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  await page.evaluate((q) => { const b = document.querySelector(q); if (!b.getClientRects().length) document.querySelector('.hi-key[data-x="hb.controls"]').click(); }, go);
  if (!await wait(page, (q) => { const b = document.querySelector(q); return !!b && b.getClientRects().length > 0 && getComputedStyle(b).visibility === 'visible'; }, go, 6000)) fails.push('LD-19 CONTROL: the bar does not come back');
  const lines = () => page.evaluate(() => [...document.querySelectorAll('.hi-sets [data-hs-act="hi-loadout"]')].filter((b) => b.getClientRects().length).map((b) => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')));
  await page.click(go);
  await wait(page, () => !!document.querySelector('.hi-sets [data-hs-act="hi-loadout"]'), null, 8000);
  await shot(page, 'loadouts-bar-menu');
  const all = await lines();
  if (all.length !== 3 || !/\*$/.test(all[0]) || all[1] !== 'Boss Nights') fails.push('LD-19 the menu lists ' + JSON.stringify(all));
  s.calls.length = 0;
  await page.click('.hi-sets [data-preset="1"]', { timeout: 4000 }).catch((e) => fails.push('LD-19 ' + e.message.split('\n')[0]));
  for (let i = 0; i < 60 && !wrote(s).length; i++) await page.waitForTimeout(100);
  await page.waitForTimeout(400);
  if (wrote(s).join() !== 'apply:1') fails.push('LD-19 a press on Boss Nights sent ' + JSON.stringify(wrote(s)));
  await page.click(go); await page.waitForTimeout(300);
  if ((await lines())[1] !== 'Boss Nights*') fails.push('LD-19 after the press the menu lists ' + JSON.stringify(await lines()));
  await page.keyboard.press('Escape');
  await page.click('.hi-rows .hb-slot:not(.is-empty)', { timeout: 4000 }).catch((e) => fails.push('LD-19 ' + e.message.split('\n')[0]));
  await page.waitForTimeout(300);
  const word = await page.evaluate(() => { const m = document.querySelector('.hi-menu'); return m ? m.innerText : ''; });
  if (!/edit slot/i.test(word) || /configure|disable/i.test(word)) fails.push('LD-19 an ability\'s menu reads ' + JSON.stringify(word));
  await close(r, fails, 'LD-19');
}

async function checks(overrides, shots, opts) {
  return pageRun(overrides, shots, ONLY ? Object.assign({}, opts, ONLY) : opts, null, async ({ fails, open, shot, runs }) => {
    if (runs('LD-1')) await looks(open, shot, fails);
    if (runs('LD-2')) await presses(open, fails);
    if (runs('LD-3')) await edits(open, fails);
    if (runs('LD-4')) await unsaved(open, fails);
    if (runs('LD-5')) await inTheHunt(open, fails);
    if (runs('LD-6')) await stands(open, fails);
    if (runs('LD-7')) await drags(open, fails);
    if (runs('LD-8')) await switchOff(open, fails);
    if (runs('LD-9')) await names(open, shot, fails);
    if (runs('LD-10')) await configure(open, shot, fails);
    if (runs('LD-11')) await readiness(open, shot, fails);
    if (runs('LD-12')) await tips(open, fails);
    if (runs('LD-13')) await newRole(open, fails);
    if (runs('LD-14')) await away(open, shot, fails);
    if (runs('LD-15')) await keeps(open, shot, fails);
    if (runs('LD-16')) await locked(open, shot, fails);
    if (runs('LD-17')) await trimmed(open, fails);
    if (runs('LD-17')) await rings(open, fails);
    if (runs('LD-18')) await clicks(open, shot, fails);
    if (runs('LD-19')) await barMenu(open, shot, fails);
  });
}
const MUTANTS = [
  ['LD-18 every loadout\'s gear is a press', DIR + 'loadouts.js', 'const wears = (s) => !s.hunting &&', 'const wears = (s) => true || !s.hunting &&'],
  ['LD-18 the gear answers no press', DIR + 'loadouts.js', "openChoice(ctx, { place: { slot: slot[1] } }, null);", ''],
  ['LD-18 a slot nothing fits leads nowhere', 'src/shell/windows/inventory/doll.js', "'.hw-nofit, .hw-nofit-go'", "'.hw-nofit'"],
  ['LD-19 a press on a loadout does nothing', 'src/shell/widgets/iron-loadouts.js', 'if (!l || l.on || l.off) return;', 'if (l) return;'],
  ['LD-19 the ability\'s menu names the window', 'src/shell/widgets/iron-bar.js', "word('edit', t('ironhud.change_ability'));", "word('edit', t('ironhud.configure'));"],
  ['LD-17 a trimmed window fits under the target and stays', 'src/shell/window-fit.js', "(b && b.style.maxHeight ? b.scrollHeight - b.clientHeight : 0)", '0'],
  ['LD-1 a small laptop\'s hunt leaves Save under the scroll', DIR + 'loadouts.js', '[56, 45, 45, 45]', '[56, 45, 45]'],
  ['LD-1 the edits lie over Support in Portuguese', 'src/styles/iron-loadouts.css', ':not(:lang(en)) .ld:is(', ':lang(xx) .ld:is('],
  ['LD-1 the rules take the room of the foot', 'src/styles/iron-loadouts.css', 'gap: 3px; height: 35px; }', 'gap: 3px; height: 95px; }'],
  ['LD-1 the edits lie over the healer\'s second heading', DIR + 'loadouts.js', "=== 'group_support_attack'", "=== 'never'"],
  ['LD-2 Overwrite does not ask', DIR + 'setups.js', "if (!sc.armingEquipped) { sc.armingEquipped = true; repaint(); return true; }", ''],
  ['LD-2 Delete does not ask', DIR + 'setups.js', 'if (sc.arming !== setup.preset) { sc.arming = setup.preset; repaint(); return true; }', ''],
  ['LD-2 a rename let go is sent', DIR + 'loadouts.js', "if (k === 'commit') sendName(ctx, sc, repaint, preset, name);", 'sendName(ctx, sc, repaint, preset, name);'],
  ['LD-3 Save drops the distance', 'src/shell/prep-draft.js', 'if (known(d.distance)) o.distance = d.distance;', ''],
  ['LD-4 another loadout takes the page unasked', DIR + 'loadouts.js', 'const go = (to) => { if (s.dirty) {', 'const go = (to) => { if (false) {'],
  ['LD-4 the window shuts unasked', 'src/shell/windows/hunt-prep.js', "askBeforeShut('hunt-prep', mayShutPrep);", ''],
  ['LD-4 Discard keeps the change', DIR + 'loadouts.js', "  dropDraft(sc);\n  sc.adding = to.to === 'new';", "  sc.adding = to.to === 'new';"],
  ['LD-5 Swap is lit for another weapon type', DIR + 'loadouts.js', "off: !swap.ok || s.dirty, attrs", 'off: s.dirty, attrs'],
  ['LD-5 a loadout whose bar alone is in use reads In Use', DIR + 'loadouts.js', "const bar = !!x && !!x.row && x.row.wearing === false;", "const bar = false;"],
  ['LD-6 the figures are never painted', DIR + 'loadouts.js', 'if (markup(stands, standsHtml(s))) paintFigures(stands, doc);', 'markup(stands, standsHtml(s));'],
  ['LD-6 a Rare that stays on is marked to change', DIR + 'loadout-bar.js', ' || (!!g && !!now && !g.piece && !g.gone && g.id === now.id)', ''],
  ['LD-6 no piece is marked', DIR + 'loadout-bar.js', "(changed.includes(slot) ? ' is-new' : '')", "''"],
  ['LD-7 a tile\'s picture takes the pointer', 'src/styles/iron-loadouts.css', 'overflow: hidden; pointer-events: none; }\n:root[data-ui="iron"] .ld-ico >', 'overflow: hidden; }\n:root[data-ui="iron"] .ld-ico >'],
  ['LD-7 a tile leaves its group', DIR + 'grid.js', "&& kindOf(li.getAttribute('data-grp')) === kindOf(grp)", ''],
  ['LD-7 an ability stays in its group', DIR + 'grid.js', "grp !== 'supplies' ? 'abilities' : grp", 'grp'],
  ['LD-8 Loadouts is drawn for everyone', 'src/shell/windows/social-iron/door.js', 'uiIron(', '!uiIron('],
  ['LD-10 Configure Action opens beside the loadout', 'src/styles/iron-loadouts.css', '> .hs-win-body:not(.is-page):not([hidden]) {', '> .hs-win-body:not(.is-page) {'],
  ['LD-9 the Action Bar still says Hunt prep', 'src/shell/widgets/action-bar.js', "prepName(iron ? t('windows.loadouts') : PREP.label));", 'prepName(PREP.label));'],
  ['LD-9 Hunts has no door', 'src/shell/windows/hunt-ready-hero.js', "act: 'go-prep'", "act: 'go-nowhere'"],
  ['LD-2 the rules look live under New Loadout', DIR + 'loadouts.js', 'off = sc.pending || s.form, blank', 'off = sc.pending, blank'],
  ['LD-5 what the hunt carries is not listed once the bag has none', 'src/shell/carry-in.js', '  return rows.concat(only).sort(', '  return rows.sort('],
  ['LD-9 the X keeps the old name', 'src/shell/window-head.js', '{ title: own || row.label }));', '{ title: row.label }));'],
  ['LD-9 the Loadout panel\'s press has no word', 'src/shell/widgets/action-bar.js', "(iron ? esc(t('windows.loadouts')) : glyphSvg(g, PREP.glyph))", 'glyphSvg(g, PREP.glyph)'],
  ['LD-9 the panel says Preset 1 under Loadout 1', 'src/shell/widgets/action-bar.js', "set && iron ? iron.loadoutName(set.name) : set ?", 'set ?'],
  ['LD-9 a notice covers the open panel', 'src/styles/iron-hud.css', '.is-bar-menu .hs-screen { z-index: 1; }', '.is-bar-menu .hs-screen { z-index: 6; }'],
  ['LD-9 More stays open behind Settings', 'src/shell/widgets/action-bar.js', "if (action === 'effects' && ev.type === 'click') { if (iron) iron.closePop(el);", "if (action === 'effects' && ev.type === 'click') {"],
  ['LD-10 an empty tile opens the tab last used', 'src/shell/bar-draft.js', '  s.tab = !cur && kind ? kind : null;', '  s.tab = null;'],
  ['LD-11 the boards take the names\' room', 'src/styles/iron-loadouts.css', 'left: 452px; right: 0;', 'left: 552px; right: 0;'],
  ['LD-12 Chase says nothing', DIR + 'loadouts.js', "attrs: { 'data-tip': 'chase', 'aria-pressed': 'false' }", "attrs: { 'aria-pressed': 'false' }"],
  ['LD-6 a piece taken off is not counted', DIR + 'loadout-bar.js', 'GEAR.filter((slot) => !isOn(', 'GEAR.filter((slot) => gear[slot] && !isOn('],
  ['LD-10 the page grows with its slot', 'src/styles/iron-loadouts.css', '.has-page { height: var(--hs-own-h); }', '.has-page { height: auto; }'],
  ['LD-13 a new role goes unsaid', 'src/shell/windows/inventory/iron-words.js', "return t('bag.iv_role_now'", "return null && t('bag.iv_role_now'"],
  ['LD-14 a piece that is not at hand is not marked', DIR + 'loadout-bar.js', "(g.gone || away[slot] ? ' is-gone' : '')", "(g.gone ? ' is-gone' : '')"],
  ['LD-14 Equip Loadout is lit without its gear', DIR + 'loadouts.js', 'off: !!s.reading || !!lacks, attrs', 'off: !!s.reading, attrs'],
  ['LD-14 a Rare in Storage is marked', DIR + 'loadout-bar.js', ': p.escrow ? t(', ': p.stored || p.escrow ? t('],
  ['LD-14 the hero who wears it is not named', DIR + 'setups.js', '.then((r) => heldBy(r, ctx))', ''],
  ['LD-14 the missing piece is not read from the answer', 'src/session/refusal.js', "b.error === 'missing_item' && typeof b.item", 'false && typeof b.item'],
  ['LD-15 the loadout in use draws what is worn, not what it saved', DIR + 'loadouts.js', '!on.row || (mine && hunting), worn =', '!on.row || mine, worn ='],
  ['LD-15 Overwrite is not offered on it', DIR + 'loadouts.js', "(isWorn(x) && !s.unsaved && !sold ? '' :", "(isWorn(x) && !sold ? '' :"],
  ['LD-15 Equip Loadout is lit over the player\'s own change', DIR + 'loadouts.js', "{ act: 'apply', primary: !worn && !s.reading && !lacks, off:", "{ act: 'apply', primary: !s.reading && !lacks, off:"],
  ['LD-15 a sold weapon is said as a fault of the one in use', DIR + 'loadouts.js', ": requires && !worn ? [requires, ' is-bad']", ": requires ? [requires, ' is-bad']"],
  ['LD-15 it takes the role of what is worn', DIR + 'loadouts.js', 'role: (!(hunting && x.inUse) && roleOfSet((rowOf(x.preset) || {}).gear)) || x.role, wears', 'role: x.role, wears'],
  ['LD-15 it draws the bar of the weapon worn, and Save keeps that one', DIR + 'loadouts.js', 'sc.apart = other && !hunting;', 'sc.apart = false;'],
  ['LD-15 its own bar is read once and never again', DIR + 'builder.js', "at = inUse ? draftKey(draftFrom(live)) : '';", "at = '';"],
  ['LD-15 a hunt with another weapon type says nothing of it', DIR + 'loadouts.js', 'unsaved = mine && (hunting ? other : differs(gear, worn))', 'unsaved = mine && !hunting && differs(gear, worn)'],
  ['LD-15 Equip Loadout is offered and changes nothing', DIR + 'loadout-bar.js', '|| (!!g && !!now && !g.piece && !g.gone && g.id === now.id)', ''],
  ['LD-15 in a hunt it draws the set at home', DIR + 'loadouts.js', '!on.row || (mine && hunting), worn =', '!on.row, worn ='],
  ['LD-17 a ring is looked for on the hand it was saved on', DIR + 'loadout-bar.js', 'return same(turned) > same(gear) ? turned : gear;', 'return gear;'],
  ['LD-17 the pair is always turned', DIR + 'loadout-bar.js', 'return same(turned) > same(gear) ? turned : gear;', 'return turned;'],
  ['LD-16 a bar of another weapon type offers no press', DIR + 'loadouts.js', "bar = !!c && c.id === 'bar';", 'bar = false;'],
  ['LD-16 Add Abilities does nothing', DIR + 'loadouts.js', "if (to) runIntent(sc, repaint, () => addWeaponMoves(to)", "if (to) runIntent(sc, repaint, async () => ({ ok: true })"],
  ['LD-16 the hero reads Ready', 'src/shell/readiness.js', 'bar = s && barLine(cs, s);', 'bar = null;'],
  ['LD-16 the small heal alone makes a bar fit the weapon', 'src/shell/bar-draft.js', " && !isMove(id, 'mend'));", ');'],
  ['LD-9 the coach says setup', 'src/shell/key-words.js', "if (card.id === 'save_setup') return", "if (card.id === 'never') return"],
];
async function main() {
  const g = { guard: 'tests/loadouts-iron.mjs', green: 'Loadouts stands whole at every size in town and in a hunt, each press sends its one intent, nothing not saved is lost unasked; the switch off is today\'s Hunt Preparation',
    pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
