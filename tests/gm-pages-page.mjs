#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/gm-pages-page.mjs — THE GAME MASTER WINDOW'S PLAYERS, ITEM HISTORY, SURPRISES, SWITCHES AND RECORD, THEIR CLIENT (server: tests/gm-record.mjs,
// gm-return.mjs, gm-switches.mjs, gm-find.mjs; played: gm-pages-world.mjs). Node, no browser.
//
//   node tests/gm-pages-page.mjs            the rules
//   node tests/gm-pages-page.mjs --mutate   every planted defect must turn its rule RED
//
//   GP-1  no player's page loads them: nothing in the town's module list or a preload names a page or its words
//   GP-2  the asks: a look at a return carries no key and no reason, the return itself a reason and a fresh key; an undo, a switch and a round each their own
//         key; nothing of gold, a price or parts is ever sent
//   GP-3  every refusal of these calls has words of its own, never a code, and the numbers the server names are in them
//   GP-4  an account is one row whatever its heroes, under Playing Now when any is on screen, and under Joined Today for a day
//   GP-5  an item sold or broken down can be returned; one returned, found or bought can't, and one whose return was undone can again
//   GP-6  what people typed (a name, a reason, a report) is only ever set as text
//   GP-7  every element a page finds by a class carries one no other element of it carries, and no two pages take one press
//   GP-8  a player is told of a returned item: what it was, where it is, what gold was taken; a line of another kind isn't one
//   GP-9  Deaths: what is given is what is listed and ticked and has no scroll yet, and taken back only what is unused; the scroll a player holds is the
//         server's row, told once, with the Level its own XP count will read
// ci-step: client-guards | The Game Master's pages - their asks, their words, people's text only as text, and no player's page loads them
// ci-run: node tests/gm-pages-page.mjs
// ci-run: node tools/mutant-gate.mjs node tests/gm-pages-page.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
// mutant-anchors: src/session/scroll-sections.js src/shell/windows/game-master-scrolls.js src/session/gm-intents.js src/shell/windows/game-master.js src/shell/windows/game-master-parts.js src/shell/windows/game-master-players.js src/shell/windows/game-master-items.js src/shell/windows/game-master-record.js src/shell/windows/game-master-switches.js src/session/notice-sections.js
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), js = JSON.stringify;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const W = 'src/shell/windows/', ASKS = 'src/session/gm-intents.js';
const [PLAYERS, ITEMS, RECORD, SWITCHES, FIND, REPORTS, SCROLLS, PARTS] = ['players', 'items', 'record', 'switches', 'find', 'reports', 'scrolls', 'parts'].map((n) => W + 'game-master-' + n + '.js');
const WHO = '000000c9-0000-4000-8000-0000000e2071', NOW = Date.UTC(2027, 2, 3, 12), iso = (ms) => new Date(ms).toISOString();
const MUTANTS = [
  ['GP-1', 'the window can be recorded', W + 'game-master.js', 'gm ph-no-capture', 'gm'],
  ['GP-2', 'the look at a return moves it', ASKS, 'returnArgs(target, row, item, null, true)', 'returnArgs(target, row, item, null, false)'],
  ['GP-2', 'a switch forgets its key', ASKS, 'p_on: on, p_reason: reason, p_idem: key()', 'p_on: on, p_reason: reason'],
  ['GP-3', 'a refusal has no words', PARTS, "undo_late: 'gmtools.it_undo_late', ", ''],
  ['GP-3', 'the numbers are lost', ASKS, '{ ...said.body, ...r }', 'r'],
  ['GP-4', 'the game closed on one hero closes it on all', PLAYERS, 'a.online = a.online || h.online === true;', 'a.online = h.online === true;'],
  ['GP-4', 'everyone joined today', PLAYERS, 'nowMs - a.joined < DAY_MS', 'nowMs - a.joined < 90 * DAY_MS'],
  ['GP-5', 'an undone return can never be given again', ITEMS, '!!l.returned && !l.returned.undone', '!!l.returned'],
  ['GP-6', "a stranger's name is drawn as markup", RECORD, "text(li.children[2], r.on || '');", "li.children[2].innerHTML = r.on || '';"],
  ['GP-7', 'two elements share a class', SWITCHES, '<ul class="gs-list">', '<ul class="gs-list gs-none">'],
  ['GP-8', 'the gold taken is not told', 'src/session/notice-sections.js', 'qty: n.qty, gold: ', 'qty: n.qty, cost: '],
  ['GP-9', 'an unticked death is given one', SCROLLS, ' && !off.has(d.id)', ''],
  ['GP-9', 'a death given one is asked for again', SCROLLS, "d.state === (taking ? 'given' : 'new')", "d.state !== 'own'"],
  ['GP-9', 'a closed line comes back', 'src/session/notice-sections.js', '.filter((s) => !s.seen)', ''],
  ['GP-9', 'a scroll with nothing to give yet can be pressed', 'src/shell/windows/inventory/scroll.js', "? t('notices.sc_blessed') : ''", "? '' : ''"],
  ['GP-9', "another hero's scroll stands in the bag", 'src/session/scroll-sections.js', '(s) => s.slot === cs.slot', '() => true'],
];

async function rules(base) {
  const u = (p) => pathToFileURL(join(base, p)).href, fails = [], read = (p) => readFileSync(join(base, p), 'utf8').replace(/\r/g, '');
  const rule = async (id, fn) => { try { const r = await fn(); if (r !== true) fails.push(id + ': ' + r); } catch (e) { fails.push(id + ': threw ' + (e && e.message)); } };
  const GI = await import(u(ASKS)), P = await import(u(PLAYERS)), I = await import(u(ITEMS)), X = await import(u(PARTS)), N = await import(u('src/session/notice-sections.js')), B = await import(u(RECORD));
  const pages = [PLAYERS, ITEMS, RECORD, SWITCHES, FIND, REPORTS, SCROLLS];
  await rule('GP-1', () => {
    const CODE = /game-master-(players|items|record|switches|find|reports|scrolls|parts)|text\/gmtools|late\/gmtools/;
    for (const f of ['src/app/game-modules.js', 'src/data/text/text-table.js', 'src/app/word-tables.js', W + 'game-master.js']) if (CODE.test(read(f))) return f + ' names one';
    if (!/class="gm ph-no-capture"/.test(read(W + 'game-master.js'))) return 'the window is not kept out of recordings (.ph-no-capture)';
    return !CODE.test(readFileSync(join(ROOT, 'play.html'), 'utf8')) || 'play.html preloads one';
  });
  await rule('GP-2', async () => {
    const calls = [], account = { server: { rpc: async (name, a) => { calls.push([name, a]); return { ok: true, status: 200, body: { ok: true } }; } } };
    await GI.gmReturnCheck(account, WHO, 7, 'oak_bow'); await GI.gmReturn(account, WHO, 7, 'oak_bow', 'by mistake'); await GI.gmReturn(account, WHO, 7, 'oak_bow', 'by mistake');
    await GI.gmReturnUndo(account, 3, 'wrong one'); await GI.gmSwitch(account, 'trait_reroll', false, 'broken'); await GI.gmFindStart(account, 0); await GI.gmFindEnd(account, 4);
    const want = [['hr_gm_return', { p_target: WHO, p_row: 7, p_item: 'oak_bow', p_reason: null, p_check: true, p_idem: null }], ['hr_gm_return', { p_target: WHO, p_row: 7, p_item: 'oak_bow', p_reason: 'by mistake', p_check: false, p_idem: 'KEY' }],
      ['hr_gm_return', { p_target: WHO, p_row: 7, p_item: 'oak_bow', p_reason: 'by mistake', p_check: false, p_idem: 'KEY' }], ['hr_gm_return_undo', { p_id: 3, p_reason: 'wrong one', p_idem: 'KEY' }],
      ['hr_gm_switch', { p_key: 'trait_reroll', p_on: false, p_reason: 'broken', p_idem: 'KEY' }], ['hr_gm_find_start', { p_slot: 0, p_idem: 'KEY' }], ['hr_gm_find_end', { p_id: 4, p_idem: 'KEY' }]];
    const got = calls.map(([n, a]) => [n, { ...a, ...(UUID.test(a.p_idem || '') ? { p_idem: 'KEY' } : null) }]);
    if (js(got) !== js(want)) return 'they sent ' + js(got.find((g, i) => js(g) !== js(want[i])));
    const keys = calls.map((c) => c[1].p_idem).filter(Boolean);
    return new Set(keys).size === 6 || 'two presses share a key';
  });
  await rule('GP-3', async () => {
    const sql = readdirSync(join(ROOT, 'supabase/migrations')).filter((f) => /^(207[2-6]-gm-|2521-)/.test(f)).map((f) => readFileSync(join(ROOT, 'supabase/migrations', f), 'utf8')).join('\n');
    const own = ['no_record', 'own_account', 'item_retired', 'already_returned', 'no_return', 'undo_late', 'item_used', 'parts_gone', 'gold_gone', 'no_switch', 'switch_not_ready', 'switch_same', 'switch_held', 'find_offline', 'find_busy', 'find_hidden', 'find_on', 'no_find'];
    const other = X.gmRefusal({ ok: false, error: 'zz_none' }, null);
    for (const c of own) {
      if (!sql.includes("'" + c + "'")) return 'HARNESS: the server no longer answers ' + c;
      const w = X.gmRefusal({ ok: false, error: c, item: 'oak_log', need: 3, have: 1 }, null);
      if (!w || w === other || /_|\{/.test(w)) return c + ' reads ' + js(w);
    }
    for (const c of ['needs_reason', 'day_limit', 'nothing_to_stop', 'no_character', 'no_player', 'rate_limited']) { const w = X.gmRefusal({ ok: false, error: c }, null); if (!w || /_|\{/.test(w) || (w === other && c !== 'no_player')) return c + ' reads ' + js(w); }
    const account = { server: { rpc: async () => ({ ok: true, status: 200, body: { ok: false, error: 'gold_gone', need: 9000, have: 12 } }) } };
    const w = X.gmRefusal(await GI.gmReturn(account, WHO, 7, 'oak_bow', 'by mistake'), null);
    return (/9,000/.test(w) && /12/.test(w)) || 'a short purse reads ' + js(w);
  });
  await rule('GP-4', () => {
    const h = (id, slot, name, o = {}) => ({ id, slot, name, level: 5, online: false, joined: iso(NOW - 9 * 86400000), ...o });
    const a = P.accountsOf([h('a', 1, 'Second', { online: true }), h('a', 0, 'First', { hunt: 'mill_cellar' }), h('b', 0, 'Away', { job: 'gather' }), h('c', 0, 'Fresh', { online: true, joined: iso(NOW - 3600000) })], NOW);
    const names = (l) => l.map((x) => x.name + x.heroes.length).join();
    return (names(a.now) === 'Fresh1,Second2' && names(a.closed) === 'Away1' && names(a.fresh) === 'Fresh1' && a.players === 3 && a.heroes === 4) || 'the list reads ' + js([names(a.now), names(a.closed), names(a.fresh), a.players, a.heroes]);
  });
  await rule('GP-5', () => {
    const l = (how, o = {}) => ({ how, item: 'oak_log', qty: 1, gold: 40, ...o }), back = { id: 1, at: iso(NOW), undone: false, undo: true };
    const list = I.linesOf([{ row: 1, at: iso(NOW), hero: 'Aldric', lines: [l('sold'), l('broken', { gold: 0, parts: { oak_log: 2 } }), l('found', { gold: 0 }), l('bought'), l('zz')] }, { row: 2, at: iso(NOW), hero: 'Aldric', lines: [l('sold', { returned: back }), l('sold', { returned: { ...back, undone: true } })] }]);
    if (list.length !== 6 || new Set(list.map((x) => x.key.split(':')[0])).size !== 2) return 'the lines read ' + js(list.map((x) => x.how));
    const may = list.map((x) => I.returnable(x));
    if (js(may) !== '[true,true,false,false,false,true]') return 'what can be returned reads ' + js(may);
    const r = list.map((x) => I.resultOf(x));
    if (!/^\+40/.test(r[0]) || !/^2 /.test(r[1]) || r[2] !== '' || !/^−40/.test(r[3]) || !/^\+40/.test(r[5])) return 'the results read ' + js(r);
    const said = I.checkHtml(list[0], { gold: 40, parts: {} }, { name: '<b>x</b>' });
    return (said.includes('40') && !said.includes('<b>x</b>')) || 'the check reads ' + said;
  });
  await rule('GP-6', () => {
    for (const f of pages) {
      const src = read(f), html = [...src.matchAll(/\.innerHTML\s*=\s*([^;]+);/g)].map((m) => m[1]);
      if (js(html) !== '["SKELETON()"]' || /insertAdjacentHTML|outerHTML/.test(src)) return f + ' sets markup from ' + js(html);
      /* in a line that builds markup, a name, a reason or a report's words pass through esc() or a kit row */
      for (const line of src.split('\n').filter((x) => /element\(|'<li|'<button|'<div/.test(x))) for (const m of line.matchAll(/\+ ([a-z]\w*\.(?:name|hero|reason|by|on|body|note))\b/g)) return f + ' writes ' + m[1] + ' into markup';
    }
    return B.reasonOf({ verb: 'switch_off', reason: 'trait_reroll: wrong Traits' }) === 'Trait Reroll: wrong Traits' && B.reasonOf({ verb: 'ban', reason: 'spam: links' }) === 'spam: links' || 'a reason reads ' + js(B.reasonOf({ verb: 'switch_off', reason: 'trait_reroll: wrong Traits' }));
  });
  await rule('GP-7', async () => {
    for (const f of pages) {
      const src = read(f), sk = src.slice(src.indexOf('const SKELETON'), src.indexOf('\n\n', src.indexOf('const SKELETON'))), count = {};
      for (const m of sk.matchAll(/class="([^"]*)"|cls: '([^']*)'|field\('([^']*)'/g)) for (const c of (m[1] || m[2] || m[3]).split(/\s+/).filter(Boolean)) count[c] = (count[c] || 0) + 1;
      const found = [...new Set([...src.matchAll(/(?:\$|root\.querySelector)\('\.([a-z0-9-]+)'\)/g)].map((m) => m[1]))], shared = found.filter((c) => (count[c] || 0) > 1);
      if (found.length < 4) return 'HARNESS: ' + f + ' finds only ' + js(found);
      if (shared.length) return f + ' has two elements for ' + js(shared);
    }
    const acts = (await import(u(PLAYERS))).PLAYERS.acts.concat((await import(u(RECORD))).RECORD.acts, (await import(u(SWITCHES))).SWITCHES.acts, (await import(u(FIND))).FIND.acts, (await import(u(REPORTS))).REPORTS.acts, (await import(u(SCROLLS))).SCROLLS.acts, (await import(u(W + 'game-master-announce.js'))).ANNOUNCE.acts, ['gb-', 'ge-', 'gl-', 'tab']);
    const clash = acts.find((a, i) => acts.some((b, j) => i !== j && b.startsWith(a)));
    return !clash || 'two pages take ' + clash;
  });
  await rule('GP-8', () => {
    const row = (o) => ({ id: 3, kind: 'returned', state: 'on', item: 'oak_bow', qty: 1, gold: 40, changed: iso(NOW), ...o }), of = (l) => N.noticesOf({ read: (k) => (k === 'notices' ? l : null) });
    const [r] = of([row()]), junk = of([row({ item: '<b>x</b>' }), row({ qty: 0 }), row({ state: 'gone' }), row({ changed: null })]);
    if (junk.length) return 'a row that is not well formed is told: ' + js(junk);
    if (of([row({ state: 'canceled' })])[0].state !== 'canceled') return 'an undone return is not told';
    return (!!r && r.item === 'oak_bow' && r.qty === 1 && r.gold === 40) || 'a returned item reads ' + js(r);
  });
  await rule('GP-9', async () => {
    const S = await import(u(SCROLLS)), H = await import(u('src/session/scroll-sections.js')), V = await import(u('src/shell/windows/inventory/scroll.js'));
    const d = (id, state, hero) => ({ id, state, hero, hunt: 'mill_cellar', monster: 'rat', xp: { level: 9 } }), list = [d(1, 'new', 'Aldric'), d(2, 'new', 'Tansy'), d(3, 'given', 'Tansy'), d(4, 'used', 'Tansy'), d(5, 'own', 'Warden')];
    const ids = (l) => l.map((x) => x.id).join();
    const got = [ids(S.deathsPicked(S.deathsShown(list, ''), new Set(), false)), ids(S.deathsPicked(S.deathsShown(list, ''), new Set([1]), false)), ids(S.deathsPicked(S.deathsShown(list, 'tan'), new Set(), false)), ids(S.deathsPicked(S.deathsShown(list, 'cellar'), new Set(), true))];
    if (js(got) !== js(['1,2', '2', '2', '3'])) return 'what a press names reads ' + js(got);
    const calls = [], account = { server: { rpc: async (n, a) => { calls.push([n, a]); return { ok: true, status: 200, body: { ok: true } }; } } };
    await GI.gmScrollGive(account, [1, 2], 'a crash'); await GI.gmScrollTake(account, [1], 'a mistake');
    if (js(calls.map(([n, a]) => [n, Object.keys(a).sort().join(), a.p_deaths])) !== js([['hr_gm_scroll_give', 'p_deaths,p_idem,p_reason', [1, 2]], ['hr_gm_scroll_take', 'p_deaths,p_idem,p_reason', [1]]]) || calls[0][1].p_idem === calls[1][1].p_idem) return 'they sent ' + js(calls);
    const row = (o) => ({ id: 7, kind: 'scroll', slot: 0, name: 'Aldric', died: iso(NOW), hunt: 'mill_cellar', monster: 'rat', xp: { level: 300, defense: 40 }, blessing: true, seen: false, ...o }), of = (...l) => ({ slot: 0, read: (k) => (k === 'notices' ? l : null) });
    if (H.scrollsOf(of(row(), row({ id: '7' }), row({ died: 'x' }), row({ xp: null }), row({ kind: 'returned' }))).length !== 1) return 'a row that is not well formed is a scroll';
    if (H.heroScrollsOf(of(row(), row({ id: 8, slot: 1 }))).length !== 1) return "another hero's scroll is in this bag";
    const told = N.noticesOf(of(row(), row({ id: 8, slot: 1, name: 'Tansy' }), row({ id: 9, seen: true })));
    if (told.length !== 1 || told[0].count !== 2 || js(told[0].names) !== '["Aldric","Tansy"]' || N.noticesOf(of(row({ seen: true }))).length) return 'the line reads ' + js(told);
    const gives = V.givesBack(H.scrollsOf(of(row()))[0], { xp: 0, level: 1 }, true).map((r) => r.slice(0, 2).join(' '));
    const [full, kept] = H.scrollsOf(of(row(), row({ id: 8, xp: {} }))), off = [[full, true], [kept, true], [kept, false]].map(([x, blessed]) => V.whyNot({ cs: null }, x, false, blessed));
    if (js(off) !== js(['', 'Already Blessed', ''])) return 'Use Scroll is held back by ' + js(off);
    return (gives[0] === 'Level XP +300' && /^Level 1 → [2-9]$/.test(gives[1]) && / XP \+40$/.test(gives[2]) && gives[3] === 'Blessing Kept in Scroll') || 'it gives back ' + js(gives);
  });
  return fails;
}

const at = process.argv.indexOf('--base');
if (at > 0) { console.log(js(await rules(process.argv[at + 1]))); process.exit(0); }
if (process.argv.includes('--mutate')) {
  const dir = mkdtempSync(join(tmpdir(), 'hr-gmp-'));
  let alive = 0;
  try {
    cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true }); cpSync(join(ROOT, 'package.json'), join(dir, 'package.json'));
    for (const [id, what, file, find, put] of MUTANTS) {
      const p = join(dir, file), was = readFileSync(p, 'utf8'), s = was.replace(/\r/g, '');
      if (s.split(find).length !== 2) { console.error('✗ "' + what + '": anchor not found once in ' + file); alive++; continue; }
      writeFileSync(p, s.replace(find, () => put));
      const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--base', dir], { encoding: 'utf8' });
      writeFileSync(p, was);
      let red = []; try { red = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { red = ['broke: ' + r.stderr.slice(-300)]; }
      if (red.some((x) => x.startsWith(id + ':') && !/HARNESS|threw/.test(x))) console.log('✓ ' + id + ' goes red on: ' + what); else { console.error('✗ ' + id + ' on: ' + what + ' — ' + (red[0] || 'stayed GREEN')); alive++; }
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  console.log(alive ? 'gm-pages-page --mutate: ' + alive + ' survived' : 'gm-pages-page --mutate: every mutant killed');
  process.exit(alive ? 1 : 0);
}
const fails = await rules(ROOT);
for (const f of fails) console.error('✗ ' + f);
console.log(fails.length ? 'gm-pages-page: ' + fails.length + ' rule(s) red' : 'gm-pages-page: green');
process.exit(fails.length ? 1 : 0);
