#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/book-iron.mjs — THE BOOK UNDER THE NEW INTERFACE (?ui=iron; the owner's approved Book and Bestiary, 2026-12-22):
// src/shell/windows/book-iron/ and its sheet src/styles/iron-book.css.
//
//   node tests/book-iron.mjs                 every rule, the page ones in the real page on a stub server
//   node tests/book-iron.mjs --mutate        every planted defect must turn its rule RED
//   ... --shots DIR                          the Book at each size, for the visual gate
//
//   BK-1  at 1366x768 and 1920x1080 every page of every section draws with no error, its name and something under it, its row in view in the index,
//         a slot's Traits on the right page, and the left page of
//         every creature and every ground fits with nothing to scroll (a ground's ends on its framed View in Hunts)
//   BK-2  kills, ranks and "Undiscovered" are this hero's own from the server: another hero's count is never shown, a hero with no kills has
//         none discovered, and with no answer from the server nothing is called undiscovered or not yet found
//   BK-3  the search finds an item, and its page lists exactly the creatures whose drops hold it, each with its chance; a drop's name opens that page as its picture does
//   BK-4  five bookmarks; a sixth asks which one it replaces, with no tip over the question and Escape as its Cancel, and takes that one's
//         place; the Book keeps them when it is closed
//   BK-5  View in Hunts opens the Hunts window on that ground, and a creature's name in Hunts opens the Book on that creature
//   BK-6  Back returns to the page before; a chapter this hero has not found is locked and its text is not on the page
//   BK-7  the switch off: the live Book, and the new stylesheet never asked for
//   BK-8  every creature has a field note, a kind of ground and four rising ranks; every slot a piece is worn in has a name;
//         every Glossary entry is in the new UI's words, its numbers the game's, and no item is described with a word the game has dropped
//   BK-9  a Slayer title is offered only when the server has them and THIS hero's own kills reach the rank; the press asks once, at no price and with
//         no count; a refusal is said and changes nothing; Owned shows only from the server's envelope
//   BK-10 a title ready to claim is one alert, told once, whose button opens its creature's page; the Book's icon counts it and the index marks it
//   BK-11 a House trophy another hero earned: its page, which counts this hero's own kills, names that hero and their kills
//         until it is claimed, and the icon opens the Book on it once. The kills are asked for as the page opens, after a hunt ends, and in a hunt
//         only when they could have finished a creature there; a server without the titles is asked nothing
//   BK-13 the Depth on the hunt plate opens the Book on Hunting Depth, on this hunt's ground, with no Hunts window; Escape is the hunt again (owner
//         2026-12-23). On a half-screen page (955x936, 1024x768) no words of a page or of the top row stand over others, and the left page is wide enough to read
//   BK-15 the Collection: a find is on the page of the ground its Seals or creatures are on and nowhere else, counted there and in All Grounds, by the server's
//         record alone; one not found is dark and says so; an answer with no record claims nothing found or missing. No plain gear of a tier is a Rare Drop
//   BK-16 a creature's attacks and the ability that stops each, once learned, for an account that has them (no browser)
//   BK-14 a creature's role opens the page on whom creatures attack; its numbers are the engine's, and the search finds it by what it explains
//   BK-12 in a hunt on a laptop's page (1366x641) the open book ends inside its window, clear of the action bar (hunting review 2026-12-23 H170)
// Exit: 0 green · 1 a rule failed · 2 harness error.
// site-ui: today (its pages that name no look read the switch off; every page of the new look picks it by itself)
// ci-step: in-page-72 | The Book under the new interface - every page draws, real kills only, drops by item, bookmarks, View in Hunts
// ci-run: node tests/book-iron.mjs
// ci-run: node tools/mutant-gate.mjs node tests/book-iron.mjs --mutate
// mutant-anchors: src/shell/windows/book-iron/book.js src/shell/windows/book-iron/model.js src/shell/windows/book-iron/page-creature.js src/shell/windows/book-iron/page-item.js src/shell/windows/book-iron/page-ground.js src/data/text/book.js src/shell/windows/book-iron/page-reading.js src/shell/windows/book-iron/bits.js src/shell/widgets/depth-glow.js src/shell/windows/wiki.js src/shell/goto.js src/data/mastery.js src/session/residue.js src/shell/widgets/iron-slayer.js src/shell/widgets/alerts.js src/shell/launcher.js src/shell/slayer-ready.js src/shell/windows/book-iron/contents.js src/shell/windows/hunt-log.js
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { BOOK_DRAWN } from '../src/data/book-habitat.js';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { wait, openWin, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { charXpForLevel } from '../src/core/xp.js';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const W = '[data-hs-win="wiki"] ', SIZES = [{ width: 1366, height: 768 }, { width: 1920, height: 1080 }];
const KILLS = { rat: 2610, gray_wolf: 6420, cistern_spider: 21340, rat_king: 312, grayjaw: 825 };
const LOG = { ok: true, kills: { 0: KILLS, 1: { gray_wolf: 9, brook_bear: 777 } }, found: { millrace_sewer: ['kingsgrate'] },
  finds: { trait: { soft_scale: [3, 'mosslight_glade', 0, 18, Date.UTC(2026, 11, 20)], bad: ['x'] }, signature: { klappas_club: [1, 'meadowbrook_thicket', 1, null, Date.UTC(2026, 11, 22)] } } };

/* a hero of Level 28 standing in town */
const account = (e) => {
  for (const k of ['hunt', 'hunt_analyzer', 'hunt_track', 'hunt_events', 'party']) delete e[k];
  e.level = 28;
  e.state = Object.assign({}, e.state, { active_kind: 'idle', active_id: null, level_xp: charXpForLevel(28) });
};
const iron = (pg) => pg.addInitScript(() => localStorage.setItem('hr-ui-skin', 'iron'));
/* the Book's own press for a page, made by hand: every link in it is this press */
const go = (page, sec, id) => page.evaluate(([w, s, i]) => {
  const b = document.createElement('button');
  b.setAttribute('data-hs-act', i ? 'bk-go' : 'bk-tab'); b.setAttribute('data-sec', s);
  if (i) b.setAttribute('data-pick', i);
  document.querySelector(w + '.bk-pages').append(b); b.click(); b.remove();
}, [W, sec, id]);
const left = (page) => page.evaluate((w) => document.querySelector(w + '.bk-leaf').innerText.replace(/\s+/g, ' '), W);
const press = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, W + sel);
/* the hover card on show, or nothing */
/* what the right page's foot cuts through now, or (`ms`) in the task of every drawing of it for so long. A study shows in part only when
   enough of it does to be read as one (page-creature.js STUDY_FROM) */
const CUT = ([w, ms]) => {
  const l = document.querySelectorAll(w + '.bk-leaf')[1], look = () => { const foot = l.getBoundingClientRect().bottom; return [...l.querySelectorAll('*')].filter((e) => !e.firstElementChild).filter((e) => { const b = e.getBoundingClientRect(); return b.top < foot - 4 && b.bottom > foot + 4 && (e.className !== 'bk-study' || foot - b.top < 60); }).map((e) => e.className + ' ' + e.textContent.slice(0, 30)); };
  if (!ms) return look();
  const all = [];
  new MutationObserver(() => all.push(...look())).observe(l, { childList: true });
  return new Promise((done) => { setTimeout(() => done([...new Set(all)]), ms); });
};
/* the words that stand over others, on the two pages and in the Book's top row, and the left page's width */
const OVERLAPS = (w) => {
  const seen = [], hits = [];
  for (const box of document.querySelectorAll([w + '.bk-leaf', w + '.bk-top'].join())) {
    const edge = box.getBoundingClientRect(), walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.nodeValue.trim() || n.parentElement.closest('.hh-sr-only, .sr-only, [hidden]')) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) if (b.width > 2 && b.top >= edge.top - 6 && b.bottom <= edge.bottom + 6) seen.push([n, b]);
    }
  }
  seen.forEach(([n, a], i) => { for (const [m, b] of seen.slice(i + 1)) if (n !== m && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 6) hits.push(n.nodeValue.trim() + ' x ' + m.nodeValue.trim()); });
  return { wide: document.querySelector(w + '.bk-leaf').clientWidth, hits: hits.slice(0, 4) };
};
const TIP = () => { const e = document.querySelector('.hw-tip.is-on'); return e ? e.textContent : ''; };
const words = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), W + sel);
const PAGE = (w) => {
  const [L, R] = document.querySelectorAll(w + '.bk-leaf'), index = document.querySelector(w + '.bk-index'), on = index.querySelector('.bk-entry-row.is-on'), at = on && on.getBoundingClientRect(), box = index.getBoundingClientRect();
  return { name: (L.querySelector('.bk-title') || L).textContent.trim(), under: L.children.length, over: L.scrollHeight - L.clientHeight, tool: parseFloat(getComputedStyle(L.querySelector('.bk-open') || L).borderTopWidth), bare: R.querySelectorAll('.bk-shelf .bk-plate').length, text: L.textContent.length + R.textContent.length, raw: ((L.textContent + R.textContent).match(/[Uu]ndefined|NaN|\[object|\bbook\.[a-z_]+|\{[a-z]+\}/) || [''])[0],
    right: R.textContent.trim().length, seen: !!on && at.top >= box.top - 1 && at.bottom <= box.bottom + 1 };
};

/* the rules no page is needed for, over the src at `base` */
async function pure(base = ROOT) {
  const imp = (p) => import(pathToFileURL(join(base, p)).href);
  const { library } = await imp('src/shell/windows/book-iron/model.js'), { MASTERY, masteryKills } = await imp('src/data/mastery.js'), { BOOK_HABITAT } = await imp('src/data/book-habitat.js'), { TROPHY_STAGES } = await imp('src/data/bestiary.js');
  const { hasText } = await imp('src/render/player-text.js'); await imp('src/data/text/late/fieldnotes.js'); const lib = library(), fails = [], bad = (what, v) => fails.push('BK-8 ' + what + ' ' + JSON.stringify(v));
  if (MASTERY.map((m) => m.id + m.at).join() !== TROPHY_STAGES.map((s) => s.id + s.at).join()) bad('the ranks are not the kill ladder\'s', MASTERY);
  for (const c of lib.creatures.values()) {
    const marks = masteryKills(c.id);
    if (!hasText('fieldnotes.note_' + c.id)) bad('no field note for', c.id);
    if (marks.length !== MASTERY.length || marks.some((n, i) => !(n > (i ? marks[i - 1] : 0)))) bad('the ranks of ' + c.id, marks);
    if (marks[0] !== (c.boss ? 250 : 2500)) bad('the first rank of ' + c.id + (c.boss ? ', a boss,' : ''), marks[0]);
    if (!c.homes.length || !lib.grounds.has(c.homes[0].hunt)) bad('no ground for', c.id);
  }
  /* (the tutorial's five alone: Tyler 2026-12-25, "The Gnawler should only have 1 kill in the bestiary") */
  const once = [...lib.creatures.values()].filter((c) => c.once).map((c) => c.id).sort().join();
  if (once !== 'cellar_rat,cellar_spider,gnawler,grain_beetle,rat') bad('the creatures with no rank to chase', once);
  for (const g of lib.grounds.keys()) if (!BOOK_HABITAT[g]) bad('no habitat drawn for', g);
  for (const it of lib.items.values()) if (it.slot && !hasText('book.slot_' + it.slot)) bad('no name for the slot', it.slot);
  const { LISTS, wordOf, tipOf } = await imp('src/shell/windows/book-iron/model.js'), { SAFE_DEPTH } = await imp('src/data/danger.js'), { ITEM_DESC } = await imp('src/data/item-descriptions.js');
  const old = /hunting block|slot order|monster|\bjobs?\b|\btally\b|inner flame|\{/i;
  for (const id of LISTS.glossary()) if (!(hasText('book.tip_' + id) || hasText('glossary.tip_' + id)) || old.test(wordOf(id) + ' ' + tipOf(id))) bad('the Glossary\'s old words, ' + id + ':', [wordOf(id), tipOf(id)]);
  if (!tipOf('risk').includes('past Depth ' + SAFE_DEPTH + '.')) bad('the Depth Limit does not say where a hero can die:', tipOf('risk'));
  /* both halves of the scale say what they mean on their page, in rows that are there */
  const { HALVES } = await imp('src/shell/windows/depth-bits.js');
  for (const [id, ...rows] of HALVES) if (rows.length !== 2 || !rows.every(hasText)) bad('a half of the Depths has no words, ' + id + ':', rows);
  for (const [id, line] of Object.entries(ITEM_DESC)) if (/inner flame/i.test(line)) bad('a dropped word describes ' + id + ':', line);
  fails.push(...await titleWatch(imp));
  /* a material a workstation's next tier takes says so and names no trade; the server's Work switch decides, and none is taken while it is off */
  const { followWorkSwitch } = await imp('src/session/work-switch.js'), { useLine } = await imp('src/shell/windows/book-iron/bits.js'), { BENCH_GOODS } = await imp('src/data/bench-goods.js');
  const benches = (on) => followWorkSwitch({ subscribe: (tell) => tell(), read: () => ({ benches: on }) }), plain = BENCH_GOODS.map(useLine);
  benches(true);
  const lines = BENCH_GOODS.map((id) => useLine(id)), odd = lines.filter((l) => /undefined|\[object/i.test(l));
  benches(false);
  if (odd.length || !lines.some((l, i) => l !== plain[i])) fails.push('BK-1 what a workstation takes reads ' + JSON.stringify(odd.length ? odd.slice(0, 3) : lines.slice(0, 3)));
  /* two heroes who fought the same creature: the trophy is the one's who killed more, by name, at that hero's own count */
  const { mostKills, huntLog, RETRY_MS } = await imp('src/shell/windows/hunt-log.js'), named = { account: { character: (slot) => ({ read: (k) => (k === 'name' ? ['Ada', 'Edda'][slot] : null) }) } };
  const top = JSON.stringify([...mostKills(named, { kills: { 0: { drain_rat: 12000, rat: 5 }, 1: { drain_rat: 21000 } } })]);
  if (top !== '[["drain_rat",{"slot":1,"by":"Edda","kills":21000}],["rat",{"slot":0,"by":"Ada","kills":5}]]') bad('BK-11 the trophies are', top);
  /* BK-16 a creature's attacks, for an account that has them alone: a Counter is learned by one hero's kills, never by two heroes' together */
  {
    const { attackRows } = await imp('src/shell/windows/book-iron/model.js'), { ATTACK_SWITCH } = await imp('src/data/foe-attacks.js'), { readHuntLog } = await imp('src/session/hunt-records.js');
    const server = { rpc: async () => ({ ok: true, body: { ok: true, kills: { 0: { rat_king: 1, drain_rat: 600 }, 1: { rat_king: 2, drain_rat: 999, cistern_spider: 200 } }, found: {} } }) };
    const read = async () => { const log = await readHuntLog({ server }), rec = { log: true, most: (id) => Math.max(0, ...Object.values(log.kills).map((k) => k[id] || 0)) }; return ['rat_king', 'drain_rat', 'cistern_spider', 'lord_krell'].map((id) => attackRows(rec, id).map((a) => a.name + '=' + a.counter).join()).join(' · '); };
    const was = ATTACK_SWITCH.mine; let off, on;
    try { ATTACK_SWITCH.mine = false; off = await read(); ATTACK_SWITCH.mine = true; on = await read(); } finally { ATTACK_SWITCH.mine = was; }
    if (off !== ' ·  ·  · ') bad('BK-16 with the attacks off the pages read', off);
    if (on !== 'Drain Ambush=hunters_mark,Sewer Fever=clear_spring,Mace Swing=null · Feed=null · Venom=clear_spring · ') bad('BK-16 the learned Counters read', on);
  }
  /* an answer that never came is asked for again soon, not in five minutes; one that came stands */
  let asks = 0, now = 1e6; const real = Date.now, ctx = { character: null, account: { server: { rpc: async () => (++asks === 1 ? null : { ok: true, body: { ok: true, kills: { 0: { rat: 7 } }, found: {} } }) } } };
  const look = async (ms) => { now += ms; huntLog(ctx, () => {}); await new Promise((ok) => { setTimeout(ok, 5); }); return asks; };
  try { Date.now = () => now; const seen = [await look(0), await look(RETRY_MS - 1), await look(1), await look(RETRY_MS * 2)], held = huntLog(ctx, () => {}); if (seen.join() !== '1,1,2,2' || !held || held.kills[0].rat !== 7) bad('a lost answer is asked for again:', [seen, held]); } finally { Date.now = real; }
  return fails;
}

/* BK-10's asking: a made-up account over the watch itself, on a clock of its own */
async function titleWatch(imp) {
  const { watchTitles, titlesWaiting, SOON_MS, LATER_MS } = await imp('src/shell/widgets/iron-slayer.js'), { shownAlerts } = await imp('src/shell/widgets/alerts.js'), fails = [], bad = (what, v) => fails.push('BK-10 ' + what + ' ' + JSON.stringify(v));
  const settled = () => new Promise((done) => { setTimeout(done, 5); });
  const world = (kills, { slayer = true, seen = [], heroes = 1 } = {}) => {
    const w = { asks: 0, told: [], redraws: 0, now: 1e6, log: { ok: true, kills, found: {} } };
    const env = (slot) => ({ name: 'Hero' + slot, titles: Object.assign({ worn: null, rows: [] }, slayer ? { slayer: true } : {}), hunt: { session_id: 's' + slot, hunt_id: 'meadowbrook_thicket', ended: false }, hunt_analyzer: { hero: { kills: 100 } } });
    w.heroes = Array.from({ length: heroes }, (_, slot) => { const e = env(slot); return { slot, env: e, record: { residue: { alerts: { seen } } }, read: (k) => e[k] ?? null }; });
    w.account = { viewed: 0, characters: () => w.heroes, redraw: () => { w.redraws += 1; }, server: { rpc: async (name) => { if (name === 'hr_hunt_log') w.asks += 1; return { ok: true, body: w.log }; } } };
    w.look = async (ms = 0) => { w.now += ms; watchTitles(w.account, w.alerts, w.now); await settled(); watchTitles(w.account, w.alerts, w.now); };
    w.up = []; w.alerts = { list: () => w.up.slice(), dismiss: (key) => { w.up = w.up.filter((a) => a.key !== key); }, say: (cs, c) => { w.told.push(Object.assign({ slot: cs.slot }, c)); w.up.push(Object.assign({ slot: cs.slot, key: 'a' + w.told.length }, c)); } };
    w.waits = () => (titlesWaiting({ account: w.account, character: w.heroes[0] }) || { n: 0 }).n;
    return w;
  };
  const near = world({ 0: { gray_wolf: 9950, grayjaw: 1 } });
  await near.look();
  if (near.asks !== 1 || near.told.length || near.waits()) bad('fifty wolves short, on the first look:', [near.asks, near.told, near.waits()]);
  near.heroes[0].env.hunt_analyzer.hero.kills = 149; await near.look(LATER_MS + 1);
  if (near.asks !== 1) bad('49 kills cannot finish 50, and the server was asked', near.asks);
  near.log = { ok: true, kills: { 0: { gray_wolf: 10000, grayjaw: 1 } }, found: {} };
  near.heroes[0].env.hunt_analyzer.hero.kills = 150; await near.look(1000);
  if (near.asks !== 2 || near.told.length !== 1 || near.told[0].page !== 'gray_wolf' || near.told[0].id !== 'title:slayer_gray_wolf' || near.waits() !== 1) bad('the fiftieth wolf:', [near.asks, near.told, near.waits()]);
  near.heroes[0].env.hunt_analyzer.hero.kills = 9000; await near.look(SOON_MS);
  if (near.asks !== 2 || near.told.length !== 1) bad('asked or told again a minute later:', [near.asks, near.told.length]);
  near.heroes[0].env.hunt.ended = true; await near.look(1000);
  if (near.asks !== 3 || near.told.length !== 1) bad('a hunt that ended is asked for once, and its title is not told again:', [near.asks, near.told.length]);
  await near.look(LATER_MS * 3);
  if (near.up.length !== 1 || !near.up[0].stays) bad('the line leaves before it is pressed:', near.up);
  if (near.asks !== 3) bad('a hero in town is asked for again and again:', near.asks);
  near.heroes[0].env.titles.rows.push({ id: 'slayer_gray_wolf', words: 'the Gray Wolf Slayer', price: 0, kills: 10000, have: 10000, held: true, worn: false });
  await near.look(1000);
  if (near.waits() || near.up.length) bad('a claimed title still counts, or its line still stands:', [near.waits(), near.up]);
  const old = world({ 0: { gray_wolf: 12000 } }, { slayer: false }); await old.look();
  if (old.asks || old.told.length || old.waits()) bad('a server without the titles:', [old.asks, old.told, old.waits()]);
  const back = world({ 0: { gray_wolf: 12000 } }, { seen: ['title:slayer_gray_wolf'] }); await back.look();
  if (back.told.length || back.waits() !== 1) bad('told before, on the next visit:', [back.told, back.waits()]);
  const party = world({ 0: { gray_wolf: 10000, rat: 10000, drain_rat: 10000 }, 1: { gray_wolf: 10000 } }, { heroes: 2 }); await party.look();
  if (party.told.length !== 2 || !/2 more titles/.test(party.told[0].text) || /more title/.test(party.told[1].text)) bad('three at once are one line, and each hero has its own:', party.told.map((x) => x.text));
  const at = shownAlerts({ alerts: { list: () => party.told.map((x) => Object.assign({ key: 'k' + x.slot }, x)).concat({ key: 'k9', slot: 0, kind: 'title', action: 'titles', text: 'other' }) } });
  if (at.length !== 2 || !/2 heroes/.test(at[0].text)) bad('a party\'s lines on screen, beside a title bought with gold:', at.map((x) => x.text));
  return fails;
}

async function checks(overrides, shots, opts) {
  const { library, LISTS, HOW_TO, TARGETS, isRareBand, isGuidePage } = await import('../src/shell/windows/book-iron/model.js'), { shelfIds } = await import('../src/shell/windows/book-iron/collection.js'), lib = library();
  return pageRun(overrides, shots, opts, () => pure(), async ({ fails, open, shot, runs }) => {
    const show = async (viewport, log = LOG, env = {}, town = true) => {
      const at = await open({ viewport, shippedFonts: true, before: iron, mutateEnv: (e) => Object.assign(e, town ? account(e) : {}, env), answer: log ? { hr_hunt_log: () => log } : null });
      const ok = at.up && await openWin(at.page, '/', 'wiki') && await wait(at.page, (w) => !!document.querySelector(w + '.bk-leaf > .bk-title, ' + w + '.bk-leaf .bk-name'), W, 9000);
      if (!ok) fails.push('BK-1 the Book did not open at ' + viewport.width);
      return Object.assign(at, { ok });
    };
    const done = async (id, { ctx, errors }) => { if (errors.length) fails.push(id + ' console errors: ' + errors.slice(0, 2).join(' | ')); await ctx.close(); };
    if (runs('BK-12')) {
      const it = await show({ width: 1366, height: 641 }, LOG, {}, false), { page } = it;
      if (it.ok) {
        await page.waitForTimeout(600);
        const at = await page.evaluate((w) => { const box = (q) => { const r = document.querySelector(q).getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; }; return { frame: box(w.trim()), book: box(w + '.bk-pages > canvas'), leaf: box(w + '.bk-leaf'), bar: box('[data-hs-widget="action-bar"]') }; }, W);
        await shot(page, 'book-low');
        if (at.book[1] > at.frame[1] || at.leaf[1] > at.frame[1] || at.book[1] > at.bar[0] || at.leaf[1] - at.leaf[0] < 120 || !(await page.$('.ht-bar.is-iron'))) fails.push('BK-12 in a hunt at 1366x641 the book runs out of its window ' + JSON.stringify(at));
        /* the page with no room there gives up its medals, not only its margins (page-creature.js is-tightest) */
        const medals = await page.evaluate((w) => { const m = document.querySelector(w + '.bk-medals'), l = m && m.closest('.is-tight'); return { on: !!m, tight: !!l, shown: !!m && m.getClientRects().length > 0 }; }, W);
        if (!medals.on || !medals.tight || medals.shown) fails.push('BK-12 the open page has no room and keeps its medals ' + JSON.stringify(medals));
      }
      await done('BK-12', it);
    }
    if (runs('BK-13')) {
      const at = await open({ viewport: { width: 1366, height: 641 }, shippedFonts: true, before: iron, answer: { hr_hunt_log: () => LOG },
        mutateEnv: (e) => { e.hunt.hunt_id = 'millrace_sewer';   /* the Mill Cellar's plate says no Depth: it is the tutorial */
          e.danger = { risk: 'steady', held: { millrace_sewer: 2 }, limit: 25, playing: { hunt: 'millrace_sewer', from: 'steady', risk: 'steady', limit: 25, start: 1, step: 2, cool: 0 } }; } }), { page } = at;
      const open13 = () => page.evaluate(() => [...document.querySelectorAll('[data-hs-win]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-hs-win')).join());
      if (!at.up || !(await wait(page, () => !!document.querySelector('.ht-bar.is-iron .ht-depth')?.textContent, null, 9000))) fails.push('BK-13 no Depth on the hunt plate');
      else {
        await page.click('.ht-fact.is-depth');
        const up = await wait(page, (w) => /hunting depth/i.test(document.querySelector(w + '.bk-leaf .bk-title')?.textContent || ''), W, 9000), wins = await open13(), ground = (await page.textContent('.ht-name')).trim(), said = up ? await left(page) : '';
        await shot(page, 'book-depth');
        if (!up || wins !== 'wiki' || !ground || !said.includes(ground)) fails.push('BK-13 a click on Depth opened ' + JSON.stringify([wins, ground, said.slice(0, 120)]));
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        if ((await open13()) !== '' || !(await page.$('.ht-bar.is-iron'))) fails.push('BK-13 Escape does not go back to the hunt: ' + (await open13()));
      }
      await done('BK-13', at);
      await Promise.all([{ width: 955, height: 936 }, { width: 1024, height: 768 }].map(async (viewport) => {
        const it = await show(viewport), half = it.page;
        if (it.ok) for (const [sec, id] of [['bestiary', 'gray_wolf'], ['bestiary', 'cistern_spider'], ['grounds', 'depth'], ['grounds', 'risk'], ['grounds', TARGETS], ['grounds', 'mosslight_glade'], ['traits', 'weapon'], ['formulas', 'blow'], ['collection', 'all'], ['collection', 'hasks_ford']]) {
          await go(half, sec, id); await half.waitForTimeout(80);
          const r = await half.evaluate(OVERLAPS, W);
          if (r.wide < 200 || r.hits.length) fails.push('BK-13 at ' + viewport.width + ' the page ' + id + ' ' + JSON.stringify(r));
          if (id === 'gray_wolf') await shot(half, 'book-half-' + viewport.width);
        }
        await done('BK-13', it);
      }));
    }
    if (runs('BK-15')) await Promise.all([['told', LOG], ['silent', { ...LOG, finds: undefined }]].map(async ([kind, log]) => {
      const it = await show(SIZES[0], log), { page } = it, all = {}, bad = (...x) => fails.push('BK-15 ' + kind + ' ' + x.map((v) => (typeof v === 'string' ? v : JSON.stringify(v))).join(' '));
      if (it.ok) {
        for (const id of ['all', 'mosslight_glade', 'meadowbrook_thicket', 'millrace_sewer', 'hearth_chest']) { await go(page, 'collection', id); await page.waitForTimeout(150); all[id] = (await words(page, '.bk-leaf')).join(' '); if (kind === 'told') await shot(page, 'book-collection-' + id); }
        const lit = () => page.evaluate((w) => document.querySelectorAll(w + '.bk-case .bk-plate:not(.is-unfound)').length, W);
        await go(page, 'collection', 'all'); await page.waitForTimeout(150);
        const n = await lit();
        if (kind === 'told') {
          if (!/Traits 1\/\d+ Signatures 1\/\d+ Rare Drops 1\/\d+/.test(all.all) || n !== 2) bad('all the grounds count', n, all.all.slice(0, 300));
          if (!/Klappa.s Klub.*December 22, 2026.*Soft Scale.*December 20, 2026/.test(all.all)) bad('the newest finds', all.all.slice(0, 300));
          if (!/^Mosslight Glade Found: 1\/\d+/.test(all.mosslight_glade) || !/Soft Scale .* ×3/.test(all.mosslight_glade) || /Iron Helm/.test(all.mosslight_glade)) bad('the ground of a found Trait, no plain gear', all.mosslight_glade);
          if (!/Klappa.s Klub .*? Found/.test(all.meadowbrook_thicket) || /Iron Sword/.test(all.meadowbrook_thicket)) bad('the ground of a found Signature', all.meadowbrook_thicket);
          if (!/Rare Drops 1\/4/i.test(all.millrace_sewer) || !/Not Yet Found/.test(all.millrace_sewer)) bad('a found Rare Drop', all.millrace_sewer);
          if (!/Found: 0\/\d+/.test(all.hearth_chest)) bad('the Hearth Chest', all.hearth_chest);
        } else if (Object.values(all).some((w) => /Not Yet Found|\d\/\d/.test(w))) bad('claims something', all);
      }
      await done('BK-15', it);
    }));
    if (runs('BK-14')) {
      const it = await show(SIZES[0]), { page } = it, { CHALLENGE } = await import('../src/data/hunt-roles.js'), { MONSTER_ROLES } = await import('../src/data/monster-roles.js');
      if (it.ok) {
        await go(page, 'bestiary', 'gray_wolf');
        await press(page, '.bk-sub .bk-link'); await page.waitForTimeout(300);
        const [l, r] = (await words(page, '.bk-leaf')), hold = CHALLENGE.holdMs / 1000;
        await shot(page, 'book-targeting');
        if (!/^creature targeting/i.test(l) || !Object.values(MONSTER_ROLES).every((x) => l.includes(x.name))) fails.push('BK-14 a creature\'s role opened ' + l.slice(0, 200));
        for (const [name, value] of [['Range', CHALLENGE.radius + ' tiles'], ['Duration', hold + 's'], ['Duration on Stalkers', hold * MONSTER_ROLES.stalker.heldPm / 1000 + 's']]) if (!r.includes(name + ' ' + value)) fails.push('BK-14 the page does not say ' + name + ' ' + value + ': ' + r);
        await page.fill(W + 'input', 'challenge'); await page.waitForTimeout(300);
        if (!(await page.$(W + '.bk-entry-row[data-sec="grounds"][data-pick="' + TARGETS + '"]'))) fails.push('BK-14 a search for challenge does not find the page');
      }
      await done('BK-14', it);
    }
    if (runs('BK-1')) await Promise.all(SIZES.map(async (viewport) => {
      const it = await show(viewport), { page } = it;
      /* a creature with a drawing of its own stands as its sprite until the file is in, and the page is set again then: read with all four in */
      if (it.ok) { for (const id of BOOK_DRAWN) { await go(page, 'bestiary', id); await page.waitForTimeout(100); } await page.waitForFunction((n) => performance.getEntriesByType('resource').filter((e) => e.responseEnd > 0 && n.some((id) => e.name.includes('/' + id + '.png') && /book/.test(e.name))).length >= n.length, BOOK_DRAWN, { timeout: 60000 }); await page.waitForTimeout(500); }
      if (it.ok) for (const [sec, list] of Object.entries({ ...LISTS, collection: shelfIds })) for (const id of list()) {
        await go(page, sec, id);
        if (sec === 'bestiary') await page.waitForTimeout(60);
        const r = await page.evaluate(PAGE, W);
        if (!r.name || r.under < 2 || r.text < 40 || r.raw) fails.push('BK-1 the page ' + sec + '/' + id + ' at ' + viewport.width + ' ' + JSON.stringify(r));
        if (!r.seen) fails.push('BK-1 the index at ' + viewport.width + ' does not show the open page, ' + sec + '/' + id);
        if (sec === 'traits' && !HOW_TO.includes(id) && !r.right) fails.push('BK-1 the right page of ' + id + '\'s Traits at ' + viewport.width + ' is blank');
        /* the Rat King's page is a little too long on a laptop: the medals' pictures go and their counts stay */
        if (id === 'rat_king' && sec === 'bestiary' && !(await page.evaluate((w) => { const m = document.querySelector(w + '.bk-medals'); return !!m && m.getClientRects().length > 0; }, W))) fails.push('BK-1 the Rat King\'s medals are gone at ' + viewport.width);
        if (sec === 'bestiary' && r.over > 1) fails.push('BK-1 the left page of ' + id + ' at ' + viewport.width + ' runs ' + r.over + ' px over');
        if (isGuidePage(id) && sec === 'grounds' && r.over > 1) fails.push('BK-1 the left page of ' + id + ' at ' + viewport.width + ' runs ' + r.over + ' px over');
        if (sec === 'grounds' && !isGuidePage(id) && (r.over > 1 || !(r.tool > 1))) fails.push('BK-1 View in Hunts on ' + id + ' at ' + viewport.width + ' is cut or has no frame: ' + JSON.stringify(r));
        if (sec === 'bestiary' && r.bare && lib.creatures.get(id).drops.filter((d) => lib.items.get(d.id).slot && !isRareBand(d.band)).length < 4) fails.push('BK-1 ' + id + ' at ' + viewport.width + ' shows ' + r.bare + ' pieces with no name');
        if (['cistern_spider', 'muster_barrows', 'helmet'].includes(id)) { await page.waitForTimeout(500); await shot(page, 'book-iron-' + viewport.width + '-' + id); }
      }
      await done('BK-1', it);
    }));
    if (runs('BK-2')) await Promise.all([['own', LOG], ['new', { ok: true, kills: {}, found: {} }], ['none', null]].map(async ([kind, log]) => {
      const it = await show(SIZES[1], log), { page } = it;
      if (it.ok) {
        await go(page, 'bestiary', 'gray_wolf');
        const wolf = await left(page), foot = (await words(page, '.bk-foot'))[0], faint = (await words(page, '.bk-entry-row.is-faint')).length;
        await go(page, 'bestiary', 'brook_bear');
        const bear = await left(page), all = lib.creatures.size;
        await go(page, 'bestiary', 'rat_king');
        const found = await words(page, '.bk-loot .bk-odds small');
        await shot(page, 'book-iron-kills-' + kind);
        const said = JSON.stringify([kind, wolf, bear, foot, faint, found]);
        if (kind === 'own' && (!/6,420 Kills/i.test(wolf) || !/3,580 Kills Remaining/i.test(wolf) || !new RegExp('5/' + all).test(foot) || /777/.test(bear) || !/(^|\D)0 Kills/i.test(bear))) fails.push('BK-2 the kills are not this hero\'s: ' + said);
        if (kind === 'own' && (found.filter((x) => /^Found$/i.test(x)).length !== 1 || !found.some((x) => /Not Yet Found/i.test(x)))) fails.push('BK-2 the finds are not the server\'s: ' + said);
        if (kind === 'new' && (!new RegExp('(^|\\D)0/' + all).test(foot) || !/(^|\D)0 Kills/i.test(wolf) || !faint)) fails.push('BK-2 a hero with no kills reads ' + said);
        if (kind === 'none' && (/Kills|Mastery|Milestone/i.test(wolf) || foot.trim() || faint || found.length)) fails.push('BK-2 with no answer the Book claims ' + said);
      }
      await done('BK-2', it);
    }));
    if (runs('BK-3', 'BK-4', 'BK-5', 'BK-6')) {
      const it = await show(SIZES[0]), { page } = it;
      if (it.ok && runs('BK-3')) for (const id of ['bones', 'silk_thread']) {
        const item = lib.items.get(id), want = lib.sources.get(id);
        await page.fill(W + '.bk-top input', item.name);
        await page.waitForTimeout(300);
        if (!(await press(page, '.bk-entry-row[data-sec="items"][data-pick="' + id + '"]'))) { fails.push('BK-3 the search does not find ' + item.name); continue; }
        await page.waitForTimeout(200);
        const got = await page.evaluate((w) => [...document.querySelectorAll(w + '.bk-source')].map((e) => [e.querySelector('[data-pick]').getAttribute('data-pick'), e.lastElementChild.textContent]), W);
        const real = [...lib.creatures.values()].filter((c) => c.drops.some((d) => d.id === id)).map((c) => c.id).sort();
        await shot(page, 'book-iron-item-' + id);
        if (got.map((g) => g[0]).sort().join() !== real.join() || got.length !== want.length || got.some((g) => !/\d/.test(g[1]))) fails.push('BK-3 ' + item.name + ' is dropped by ' + JSON.stringify(got) + ', the game says ' + real.join());
      }
      if (it.ok && runs('BK-3')) {
        await go(page, 'bestiary', 'gray_wolf');
        await press(page, '.bk-loot .bk-link[data-pick="bones"]');
        const at = (await words(page, '.bk-leaf .bk-title'))[0];
        if (String(at).toLowerCase() !== lib.items.get('bones').name.toLowerCase()) fails.push('BK-3 the name Bones on a creature opened ' + at);
      }
      if (it.ok) await page.fill(W + '.bk-top input', '');
      if (it.ok && runs('BK-4')) {
        const ids = ['rat', 'gray_wolf', 'drain_rat', 'cistern_spider', 'rat_king'], ribbons = () => page.evaluate((w) => [...document.querySelectorAll(w + '.bk-ribbon')].map((e) => e.getAttribute('data-pick')), W);
        for (const id of ids) { await go(page, 'bestiary', id); await press(page, '.bk-mark'); }
        await go(page, 'bestiary', 'grayjaw');
        await page.click(W + '.bk-mark');
        /* the bookmark is drawn again under the pointer: a tip bound to it shows at the hand's next move */
        const mark = await page.$eval(W + '.bk-mark', (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
        await page.mouse.move(mark[0] + 3, mark[1] + 2);
        await page.waitForTimeout(600);
        const five = await ribbons(), asks = (await words(page, '.bk-swap-row')).length, tip = await page.evaluate(TIP);
        await shot(page, 'book-iron-bookmarks');
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
        const after = await page.evaluate((w) => [!!document.querySelector(w + '.bk'), !!document.querySelector(w + '.bk-swap')].join(), W);
        if (tip || after !== 'true,false') fails.push('BK-4 the question, its tip and Escape: ' + JSON.stringify([tip, after]));
        await page.mouse.move(5, 300);
        await press(page, '.bk-mark');
        await press(page, '.bk-swap-row[data-pick="drain_rat"]');
        const swapped = await ribbons(), box = (await words(page, '.bk-swap')).length;
        if (five.join() !== ids.join() || asks !== 5) fails.push('BK-4 a sixth bookmark did not ask: ' + JSON.stringify([five, asks]));
        else if (swapped.join() !== ids.map((x) => (x === 'drain_rat' ? 'grayjaw' : x)).join() || box) fails.push('BK-4 the replaced bookmark: ' + JSON.stringify([swapped, box]));
        await page.keyboard.press('Escape');
        await wait(page, (w) => !document.querySelector(w + '.bk'), W, 3000);
        await openWin(page, '/', 'wiki');
        await wait(page, (w) => !!document.querySelector(w + '.bk-leaf .bk-name'), W, 5000);
        const kept = await ribbons();
        if (kept.length !== 5 || kept.join() !== swapped.join()) fails.push('BK-4 the Book forgot its bookmarks: ' + JSON.stringify(kept));
      }
      if (it.ok && runs('BK-6')) {
        await go(page, 'bestiary', 'rat'); await go(page, 'grounds', 'mill_cellar');
        await press(page, '.bk-back');
        const name = (await words(page, '.bk-leaf .bk-title'))[0], rat = lib.creatures.get('rat').name;
        if (String(name).toLowerCase() !== rat.toLowerCase()) fails.push('BK-6 Back opened ' + name + ', not ' + rat);
        await go(page, 'chronicle', null);
        const shut = await page.evaluate((w) => { const e = [...document.querySelectorAll(w + '.bk-entry-row.is-faint')].pop(); if (!e) return null; e.click(); return e.getAttribute('data-pick'); }, W);
        await page.waitForTimeout(200);
        const [l, r] = await words(page, '.bk-leaf');
        if (!shut || !/Locked/i.test(l) || r) fails.push('BK-6 a locked chapter reads ' + JSON.stringify([shut, l, r]));
      }
      if (it.ok && runs('BK-5')) for (const hunt of ['muster_barrows', 'mosslight_glade']) {
        if (!(await page.evaluate((w) => !!document.querySelector(w + '.bk'), W))) await openWin(page, '/', 'wiki');
        await wait(page, (w) => !!document.querySelector(w + '.bk-leaf .bk-title'), W, 5000);
        await go(page, 'grounds', hunt);
        await press(page, '.bk-open');
        const at = await wait(page, (h) => { const li = document.querySelector('[data-hs-win="hunts"] .hw-hunt[data-hunt="' + h + '"]'); return !!li && li.getAttribute('aria-selected') === 'true'; }, hunt, 6000);
        if (!at) { fails.push('BK-5 View in Hunts did not open ' + hunt); continue; }
        const id = lib.grounds.get(hunt).creatures[1];
        await page.click('[data-hs-win="hunts"] [data-hs-act="hd-tab"][data-tab="creatures"]');
        await page.waitForTimeout(300);
        const asked = await page.evaluate((i) => { const e = [...document.querySelectorAll('[data-hs-win="hunts"] [data-hs-goto]')].find((x) => x.getAttribute('data-hs-goto').includes(i)); if (e) e.click(); return !!e; }, id);
        const name = lib.creatures.get(id).name.toLowerCase();
        if (!asked || !(await wait(page, ([w, n]) => { const e = document.querySelector(w + '.bk-leaf .bk-title'); return !!e && e.textContent.trim().toLowerCase() === n; }, [W, name], 6000))) fails.push('BK-5 ' + name + ' in Hunts did not open its page in the Book');
      }
      await done('BK-3', it);
    }
    if (runs('BK-9') || runs('BK-11')) await Promise.all(SIZES.map(async (viewport) => {
      const kills = { gray_wolf: 12345, rat: 9999, cistern_spider: 9999, rat_king: 1000 }, log = { ok: true, kills: { 0: kills, 1: { drain_rat: 20000 } }, found: {} };
      const sale = { id: 'wolfer', words: 'the Wolfslayer', price: 3000, kills: 5000, have: 12345, held: false, worn: false }, first = (titles) => show(viewport, log, { titles: Object.assign({ worn: null, rows: [sale] }, titles) });
      /* a server without the titles (1678 not applied): no reward named, nothing to press */
      const old = await first({});
      if (old.ok) {
        await go(old.page, 'bestiary', 'gray_wolf');
        const wolf = (await words(old.page, '.bk-leaf')).join(' '), n = await old.page.evaluate((w) => document.querySelectorAll(w + '.bk-claim').length, W);
        await go(old.page, 'bestiary', 'rat');
        const rat = (await words(old.page, '.bk-leaf')).join(' ');
        if (n || /Gray Wolf Slayer/i.test(wolf) || /Reward Slayer Title/i.test(rat)) fails.push('BK-9 a server without the titles is offered them: ' + JSON.stringify([n, rat.slice(0, 400)]));
      }
      await done('BK-9', old);
      const it = await first({ slayer: true }), { page, s } = it, asks = () => s.calls.filter((c) => c.name === 'hr_title_buy').map((c) => c.body);
      const claims = () => page.evaluate((w) => [...document.querySelectorAll(w + '.bk-claim')].map((b) => [b.getAttribute('data-pick'), b.disabled].join()), W), text = async () => (await words(page, '.bk-leaf')).join(' ');
      if (it.ok) {
        await go(page, 'bestiary', 'gray_wolf');
        await wait(page, (w) => !!document.querySelector(w + '.bk-claim[data-pick="gray_wolf"]'), W, 4000);   // a slow machine draws the page after the press; never there is red below
        const on = await claims(), wolf = await text(), fits = await page.evaluate(PAGE, W);
        await shot(page, 'book-iron-claim-' + viewport.width);
        if (on.join() !== 'gray_wolf,false' || !/Gray Wolf Slayer/i.test(wolf) || fits.over > 1) fails.push('BK-9 the earned title at ' + viewport.width + ': ' + JSON.stringify([on, fits.over, wolf.slice(0, 900)]));
        await go(page, 'bestiary', 'cistern_spider');
        const short = await claims(), spider = await text();
        if (short.length || !/Reward Slayer Title/i.test(spider)) fails.push('BK-9 one kill short of Slayer: ' + JSON.stringify([short, spider.slice(0, 500)]));
        await go(page, 'bestiary', 'drain_rat');
        if ((await claims()).length) fails.push('BK-9 another hero\'s kills offer this one a title');
        await shot(page, 'book-iron-other-trophy-' + viewport.width);
        const hung = await text(), room = await page.evaluate(PAGE, W);
        if (!/House Trophy \S+ 20,000 Kills/i.test(hung) || room.over > 1) fails.push('BK-11 another hero\'s trophy at ' + viewport.width + ' reads ' + JSON.stringify([room.over, hung.slice(0, 900)]));
        /* a page opened for the first time is drawn again as its picture comes, outside the window's own pass: no row shows cut then either */
        const fresh = page.evaluate(CUT, [W, 1500]); fresh.catch(() => {});   // a step below that throws closes the page under it: its own error is the one to read
        await go(page, 'bestiary', 'rat_king');
        const torn = await fresh;
        if (torn.length) fails.push('BK-9 a page drawn again as its picture comes shows a cut row at ' + viewport.width + ': ' + JSON.stringify(torn));
        if (/House Trophy \S+ [\d,]+ Kill/i.test(await text())) fails.push('BK-11 a trophy nobody has is named');
        /* one press is one question to the server, at no price and with no count; the page changes from its envelope */
        await go(page, 'bestiary', 'gray_wolf');
        s.answer = Object.assign({}, s.answer, { hr_title_buy: () => ({ ok: false, error: 'title_kills', title: 'slayer_gray_wolf', need: 10000, have: 9000 }) });
        await press(page, '.bk-claim');
        await wait(page, (w) => !!document.querySelector(w + '.bk-leaf [role="status"]'), W, 4000);
        const no = await text();
        if (!/Requires more kills/i.test(no) || (await claims()).join() !== 'gray_wolf,false') fails.push('BK-9 a refusal reads ' + no.slice(0, 900));
        s.answer = Object.assign({}, s.answer, { hr_title_buy: (b) => { s.env.titles = { worn: null, slayer: true, rows: [sale, { id: b.p_title, words: 'the Gray Wolf Slayer', price: 0, kills: 10000, have: 10000, held: true, worn: false }] }; return { ok: true }; } });
        const drawn = page.evaluate(CUT, [W, 1800]); drawn.catch(() => {});
        await press(page, '.bk-claim');
        await wait(page, (w) => !document.querySelector(w + '.bk-claim'), W, 4000);
        const got = asks(), last = got[1] || {}, now = await text();
        await shot(page, 'book-iron-claimed-' + viewport.width);
        const sliver = await drawn;
        if (sliver.length) fails.push('BK-9 the page is drawn with a cut row for a moment at ' + viewport.width + ': ' + JSON.stringify(sliver));
        if (got.length !== 2 || Object.keys(last).sort().join() !== 'p_idem,p_price,p_slot,p_title' || last.p_title !== 'slayer_gray_wolf' || last.p_price !== 0 || last.p_slot !== 0) fails.push('BK-9 the press asked ' + JSON.stringify(got));
        if ((await claims()).length || !/Slayer Title Gray Wolf Slayer Equip Hero Title/i.test(now)) fails.push('BK-9 the claimed title reads ' + now.slice(0, 900));
        /* put on where it was claimed: one question naming it, and the page says so from the server's answer */
        const worn = () => s.calls.filter((c) => c.name === 'hr_title_wear').map((c) => c.body);
        s.answer = Object.assign({}, s.answer, { hr_title_wear: (b) => { s.env.titles = Object.assign({}, s.env.titles, { worn: b.p_title, rows: s.env.titles.rows.map((x) => Object.assign({}, x, { worn: x.id === b.p_title })) }); return { ok: true }; } });
        await press(page, '.bk-wear');
        await wait(page, (w) => !document.querySelector(w + '.bk-wear'), W, 4000);
        const on2 = await text();
        if (worn().length !== 1 || worn()[0].p_title !== 'slayer_gray_wolf' || worn()[0].p_slot !== 0 || !/Slayer Title Gray Wolf Slayer Equipped/i.test(on2)) fails.push('BK-9 the title put on: ' + JSON.stringify([worn(), on2.slice(0, 700)]));
        await go(page, 'bestiary', 'rat_king');
        if ((await claims()).join() !== 'rat_king,false') fails.push('BK-9 a boss\'s title takes its own thousand kills: ' + JSON.stringify(await claims()));
      }
      await done('BK-9', it);
    }));
    if (runs('BK-10')) await Promise.all(SIZES.map(async (viewport) => {
      const TURNS = ['gray_wolf', 'goblin_scavenger', 'brook_bear', 'smolder', 'char_oak'], kills = Object.assign({ rat: 10400, drain_rat: 9999 }, Object.fromEntries(TURNS.map((id) => [id, 900]))), sale = { id: 'ratcatcher', words: 'the Ratcatcher', price: 1500, kills: 2500, have: 100, held: false, worn: false }, title = (held) => ({ worn: null, slayer: true, rows: held ? [sale, { id: 'slayer_rat', words: 'the Giant Rat Slayer', price: 0, kills: 10000, have: 10000, held: true, worn: false }] : [sale] });
      let asks = 0;
      /* the log is answered from the first ask on: the page asks seconds after it loads */
      const log = (pg) => pg.route(/\/rpc\/hr_hunt_log/, (route) => { asks += 1; return route.fulfill({ json: { ok: true, kills: { 0: kills }, found: {} } }); });
      const it = await open({ viewport, shippedFonts: true, before: async (pg) => { await iron(pg); await log(pg); }, mutateEnv: (e) => Object.assign(e, account(e), { titles: title(false) }) }), { page, s } = it;
      s.answer = Object.assign({}, s.answer, { hr_title_buy: () => { s.env.titles = title(true); return { ok: true }; } });
      const count = () => page.evaluate(() => { const b = document.querySelector('.hs-launchers [data-hs-open="wiki"]'), n = b && b.querySelector('.hs-launch-count'); return n ? n.textContent + '|' + b.getAttribute('aria-label') : ''; });
      const lines = () => page.evaluate(() => [...document.querySelectorAll('.hw-alert-list > li')].map((l) => l.innerText.replace(/\s+/g, ' ')).filter((x) => /title/i.test(x)));
      const at = () => page.evaluate((w) => { const e = document.querySelector(w + '.bk-leaf .bk-title'); return e ? e.textContent.trim() : ''; }, W), marked = async () => (await words(page, '.bk-entry-row.is-waits')).join();
      const shut = async () => { await page.keyboard.press('/'); await wait(page, (w) => !document.querySelector(w), W, 3000); };
      if (!it.up || !(await wait(page, () => /Slayer/.test((document.querySelector('.hw-alert-list') || {}).textContent || ''), null, 12000))) fails.push('BK-10 no alert at ' + viewport.width + ': ' + JSON.stringify(await lines()));
      else {
        await shot(page, 'book-iron-title-alert-' + viewport.width);
        const said = await lines(), n = await count();
        if (said.length !== 1 || !/earned the title Giant Rat Slayer/.test(said[0]) || !/Open Bestiary/i.test(said[0])) fails.push('BK-10 the alert reads ' + JSON.stringify(said));
        if (!/^1\|.*1 Title to Claim/.test(n)) fails.push('BK-10 the Book\'s icon counts ' + n);
        await page.evaluate(() => { const b = [...document.querySelectorAll('.hw-alert-list button')].find((x) => /Open Bestiary/i.test(x.textContent)); if (b) b.click(); });
        await wait(page, (w) => !!document.querySelector(w + '.bk-leaf .bk-title'), W, 9000);
        if (!/giant rat/i.test(await at())) fails.push('BK-10 Open Bestiary opened ' + await at());
        if (!/Giant Rat Title to Claim/i.test(await marked())) fails.push('BK-10 the index marks ' + await marked());
        await shot(page, 'book-iron-title-marked-' + viewport.width);
        if ((await lines()).length) fails.push('BK-10 the alert stands after its press');
        /* the icon leads to it once, then leaves the player's page alone */
        await go(page, 'bestiary', 'drain_rat'); await shut(); await openWin(page, '/', 'wiki'); await page.waitForTimeout(400);
        if (!/giant rat/i.test(await at())) fails.push('BK-10 the marked icon opened ' + await at());
        await go(page, 'bestiary', 'drain_rat'); await shut(); await openWin(page, '/', 'wiki'); await page.waitForTimeout(400);
        if (!/drain rat/i.test(await at())) fails.push('BK-10 opened again, the Book left the player\'s page for ' + await at());
        await go(page, 'bestiary', 'rat'); await page.waitForTimeout(400); await page.click(W + '.bk-claim');
        await wait(page, (w) => !document.querySelector(w + '.bk-claim'), W, 5000); await page.waitForTimeout(3600);
        const cut = await page.evaluate(CUT, [W]);
        if (cut.length) fails.push('BK-10 after the press the page ends on a cut row: ' + JSON.stringify(cut));
        /* ...nor does any page turned to after it: five, since where one page's foot falls moves with its words (run 51815862923: the rat's alone fell between two rows) */
        for (const id of TURNS) {
          await go(page, 'bestiary', id); await page.waitForTimeout(400);
          const torn = await page.evaluate(CUT, [W]);
          if (torn.length) fails.push('BK-10 a page turned to after the press ends on a cut row: ' + JSON.stringify([id, torn]));
        }
        if (await count() || await marked()) fails.push('BK-10 claimed, and still marked: ' + JSON.stringify([await count(), await marked()]));
        if (asks !== 1) fails.push('BK-10 the kills were asked for ' + asks + ' times');
      }
      await done('BK-10', it);
    }));
    if (runs('BK-7')) {
      const { ctx, page, up } = await open({ viewport: SIZES[0], mutateEnv: account });
      if (!up || !(await openWin(page, '/', 'wiki'))) fails.push('BK-7 the live Book did not open');
      else {
        await page.waitForTimeout(600);
        const r = await page.evaluate((w) => ({ text: document.querySelector(w).textContent.length, iron: document.querySelectorAll(w + '.bk, ' + w + '.bk-door').length, sheet: !!document.querySelector('link[href*="iron-book.css"]') }), W);
        if (r.text < 100 || r.iron || r.sheet) fails.push('BK-7 with the switch off the Book is not the live one: ' + JSON.stringify(r));
      }
      await ctx.close();
    }
  });
}

/* a planted src judged by the pure rules alone: its own copy, for a module once read is never read again */
async function planted(over) {
  const tmp = mkdtempSync(join(tmpdir(), 'hr-book-iron-'));
  try {
    cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true, filter: (p) => !/[\\/]vendor([\\/]|$)/.test(p.slice(ROOT.length)) });
    for (const [f, text] of Object.entries(over)) writeFileSync(join(tmp, f), text);
    return await pure(tmp);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const MUTANTS = [
  ['BK-16 one win teaches every Counter', 'src/shell/windows/book-iron/model.js', 'rec.most(id) >= a.kills', 'rec.most(id) > 0'],
  ['BK-1 a page too long is left to scroll', 'src/shell/windows/book-iron/page-creature.js', 'const over = () => L.scrollHeight - L.clientHeight;', 'const over = () => 0;'],
  ['BK-1 a tall creature keeps its full size on a low page', 'src/shell/windows/book-iron/page-creature.js', 'look.half = true;', ''],
  ['BK-12 a page with its own drawing keeps the medals it has no room for', 'src/shell/windows/book-iron/page-creature.js', "if (over() > 1) L.classList.add('is-tightest');", ''],
  ['BK-1 a page a little too long loses its medals', 'src/shell/windows/book-iron/page-creature.js', 'for (const cls of [\'is-tight\', \'is-tighter\']) if (', 'for (const cls of [\'is-tight\', \'is-tighter\']) if (false && '],
  ['pure: BK-1 a workstation\'s material names a trade it has not', 'src/shell/windows/book-iron/bits.js', "trades = jobs.filter((p) => /** @type {any} */ (p.place).trade)", 'trades = jobs'],
  ['BK-1 the index stops at the first creature with a kill mark', 'src/shell/windows/book-iron/book.js', "box.querySelector('.bk-entry-row.is-on')", "box.querySelector('.is-on')"],
  ['BK-1 the Traits leave the right page blank', 'src/shell/windows/book-iron/page-reading.js', '  R.append(head, ...entries);\n  if (R.scrollHeight <= R.clientHeight + 2) return;\n', ''],
  ['BK-13 the Depth on the hunt plate opens the Hunts window', 'src/shell/widgets/depth-glow.js', "goTo('wiki', { tab: 'grounds', find: 'depth' })", "goTo('hunts', { tab: 'mill_cellar', find: null })"],
  ['BK-13 a half-screen page is set like a wide one', 'src/shell/windows/book-iron/book.js', 'HALF = 1000', 'HALF = 0'],
  ['BK-12 a low window keeps the book\'s first size (H170)', 'src/shell/windows/book-iron/book.js', 'LEAST_H = 180', 'LEAST_H = 300'],
  ['BK-2 another hero\'s kills are counted', 'src/shell/windows/book-iron/model.js', 'mine = log && log.kills[cs.slot] ? log.kills[cs.slot] : {}', 'mine = log ? Object.assign({}, ...Object.values(log.kills)) : {}'],
  ['BK-2 with no answer every creature reads as never killed', 'src/shell/windows/book-iron/model.js', 'known: (id) => !log || kills(id) > 0', 'known: (id) => kills(id) > 0'],
  ['BK-2 with no answer nothing has been found', 'src/shell/windows/book-iron/model.js', '(log ? log.items.has(item) : null)', '!!(log && log.items.has(item))'],
  ['BK-3 an item lists its best creature alone', 'src/shell/windows/book-iron/page-item.js', 'const from = [...sources.get(o.id)]', 'const from = sources.get(o.id).slice(0, 1)'],
  ['BK-4 a sixth bookmark drops the oldest without asking', 'src/shell/windows/book-iron/book.js', 'sc.full = sc.full ? null : id;', 'keepMarks(cs, [...had.slice(1), id]);'],
  ['BK-4 the bookmark chosen is not the one replaced', 'src/shell/windows/book-iron/book.js', '(id === was ? now : id)', '(id === marksOf(ctx.character)[0] ? now : id)'],
  ['BK-1 a ground\'s page keeps its whole map and cuts its last line', 'src/shell/windows/book-iron/page-ground.js', 'less = map && over > 0 ?', 'less = map && over > 999 ?'],
  ['BK-3 a drop\'s name is only words', 'src/shell/windows/book-iron/bits.js', 'library().sources.has(id) ? link(', 'false ? link('],
  ['BK-4 Escape at the question closes the Book', 'src/shell/windows/book-iron/book.js', "e.key === 'Escape' ? el", "e.key === 'Esc' ? el"],
  ['BK-4 the bookmark\'s tip lies over the question', 'src/shell/windows/book-iron/page-creature.js', 'if (!o.full) hover(b,', 'hover(b,'],
  ['BK-5 a creature\'s name in Hunts opens the page last read', 'src/shell/windows/book-iron/book.js', 'tab || (find ? sc.sec : null)', 'tab'],
  ['BK-5 View in Hunts opens one ground for all', 'src/shell/windows/book-iron/bits.js', 'gotoKey(targetOf({ kind: \'hunt\', hunt }))', 'gotoKey(targetOf({ kind: \'hunt\', hunt: \'mill_cellar\' }))'],
  ['BK-6 Back forgets the page before', 'src/shell/windows/book-iron/book.js', 'if (!o.back) sc.past.push([from, was]);', 'if (!o.back) sc.past = [[\'bestiary\', \'gray_wolf\']];'],
  ['BK-4 the Book keeps four bookmarks', 'src/session/residue.js', ".slice(0, BOOK_MARKS_MAX) : []", ".slice(0, 4) : []"],
  ['BK-5 a creature in Hunts opens its old page', 'src/shell/goto.js', "g.win === 'monster' && uiIron(globalThis.document)", "g.win === 'monster' && false"],
  ['BK-6 a locked chapter doesn\'t say so', 'src/shell/windows/book-iron/page-reading.js', "p.open ? '' : t('book.locked')", "''"],
  ['BK-11 the page says nothing of another hero\'s trophy', 'src/shell/windows/book-iron/page-creature.js', '...trophyRows(k, c, rec), ', ''],
  ['pure: BK-11 the trophy names the hero on screen', 'src/shell/windows/hunt-log.js', 'nameOf(ctx.account.character(slot))', 'nameOf(ctx.account.character(0))'],
  ['pure: BK-11 two heroes\' kills are added together', 'src/shell/windows/hunt-log.js', 'if (n > (best.has(id) ? best.get(id).kills : 0)) best.set(id, { slot, by, kills: n });', 'best.set(id, { slot, by, kills: n + (best.has(id) ? best.get(id).kills : 0) });'],
  ['BK-9 a title is offered one rank early', 'src/shell/windows/book-iron/page-creature.js', 'rec.rank(c.id) <= SLAYER', 'rec.rank(c.id) < SLAYER'],
  ['BK-9 a server without the titles is offered them', 'src/session/character-sections.js', 'slayer: t.slayer === true', 'slayer: true'],
  ['BK-9 a page waits for the window to fit it', 'src/shell/windows/book-iron/book.js', " trimEnds(el.closest('.hs-win'));", ''],
  ['BK-15 a find is lit unasked', 'src/shell/windows/book-iron/page-collection.js', "(on ? '' : ' is-unfound')", "''"],
  ['BK-15 plain gear is a Rare Drop', 'src/shell/windows/book-iron/collection.js', " && !Object.hasOwn(GEAR_ITEMS, id)", ""],
  ['BK-15 a server that keeps no finds is read as none found', 'src/session/hunt-records.js', "signature: findsOf(body.finds.signature) } : null", "signature: findsOf(body.finds.signature) } : { trait: new Map(), signature: new Map() }"],
  ['BK-15 newest finds run oldest first', 'src/shell/windows/book-iron/collection.js', "b.at - a.at", "a.at - b.at"],
  ['BK-9 a worn title is offered again', 'src/shell/windows/book-iron/page-creature.js', 'const press = worn ? null : ', 'const press = '],
  ['BK-9 the press turns the page to Owned by itself', 'src/shell/windows/book-iron/page-creature.js', "rec.titles.some((x) => x.id === id && x.held)", "rec.titles.some((x) => x.id === id && x.held) || !!said"],
  ['BK-9 a refusal says nothing', 'src/shell/windows/book-iron/book.js', "said: sc.claim === id ? sc.msg : ''", "said: ''"],
  ['BK-10 the alert opens the page last read', 'src/shell/widgets/alerts.js', "find: part.page", "find: null"],
  ['BK-10 the icon counts nothing', 'src/shell/launcher.js', "hud ? hud.titlesWaiting(ctx) : null", "null"],
  ['BK-10 the marked icon leads nowhere', 'src/shell/windows/book-iron/book.js', "if (sc.look) lead(sc, rec);", ""],
  ['BK-10 the Book leaves the player\'s page at every opening', 'src/shell/windows/book-iron/book.js', "  sc.led.add(id); sc.list = false;\n", ""],
  ['BK-10 the index says nothing', 'src/shell/windows/book-iron/contents.js', "waits: rec.ready.includes(id)", "waits: false"],
  ['BK-10 a page drawn after a press in it keeps a cut row', 'src/shell/windows/book-iron/book.js', " redrawn(p);", ""],
  ['pure: BK-10 the line fades behind the Hunt Report', 'src/shell/widgets/iron-slayer.js', ", stays: true", ""],
  ['pure: BK-10 the line stands after the claim', 'src/shell/widgets/iron-slayer.js', "hush(alerts, cs, ready[i]); ", ""],
  ['pure: BK-10 the server is asked every five minutes', 'src/shell/widgets/iron-slayer.js', ".more >= least(cs, log)", ".more >= 0"],
  ['pure: BK-10 a hunt that ended is not asked for', 'src/shell/widgets/iron-slayer.js', "if (was.open && was.open !== open) st.ended = true;", ""],
  ['pure: BK-10 told again on every visit', 'src/shell/widgets/iron-slayer.js', "saved.includes(alertSeenId(idOf(c)))", "false"],
  ['pure: BK-10 a claimed title still counts', 'src/shell/slayer-ready.js', "&& !held.has(r.id)", ""],
  ['pure: BK-10 a gold title and a kill title share a line', 'src/shell/widgets/alerts.js', "(a.page ? '|page' : '')", "''"],
  ['BK-7 the new Book opens for everyone', 'src/shell/windows/wiki.js', 'iron = uiIron(ctx.doc), mine = iron ? IRON : door;\n  if (!host) return;', 'iron = true, mine = IRON;\n  if (!host) return;'],
  ['pure: BK-8 a lost answer leaves the Book empty for five minutes', 'src/shell/windows/hunt-log.js', ' else mine.hold = RETRY_MS;', ''],
  ['pure: BK-8 a boss asks for as many kills as any other', 'src/data/mastery.js', 'const BOSS_SHARE = 0.1;', 'const BOSS_SHARE = 1;'],
  ['pure: BK-8 the Glossary keeps an old word', 'src/data/text/book.js', "word_slot_order: 'Action Order'", "word_slot_order: 'Slot order'"],
  ['pure: BK-8 a rank is not the kill ladder\'s', 'src/data/mastery.js', '[\'stalker\', 5000]', '[\'stalker\', 6000]'],
];

async function main() {
  const g = { guard: 'tests/book-iron.mjs', green: 'every page of the Book draws at two sizes; kills, ranks, finds and Slayer titles are this hero\'s own, claimed and put on there; an item lists who drops it; five bookmarks, kept; View in Hunts opens the right ground; a title to claim is told once and marked; another hero\'s trophy names them; the live Book untouched',
    pure, checks, mutants: MUTANTS, companion: {}, judges: { 'pure:': planted, 'BK-15': planted } };
  if (process.argv.includes('--mutate')) return mutate(g);
  return plain(g);
}

main().then((code) => process.exit(code));
