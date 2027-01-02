#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/find-timing.mjs — A FIND IS TOLD AS IT FALLS FROM THE BODY, NEVER BEFORE (Tyler 2026-12-24: "I saw a drop in the chat and then it fell out
// of the body like 10 seconds later"; src/session/find-hold.js).
//
//   node tests/find-timing.mjs            the rules
//   node tests/find-timing.mjs --mutate   every planted defect must turn a rule RED
//
// ci-step: client-guards | a find is told as it falls - the alert, the chat, the combat log and the loot feed wait for the World's drop
// ci-run: node tests/find-timing.mjs
// ci-run: node tools/mutant-gate.mjs node tests/find-timing.mjs --mutate
//
// mutant-anchors: src/session/find-hold.js src/shell/desk-news.js src/shell/alerts.js src/social/chat-store.js src/social/chat-lines.js src/session/character-session.js src/hunt-view/loot-fall.js src/hunt-view/scene.js src/hunt-view/scene-read.js src/shell/widgets/iron-feed.js src/world/world-boot.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
// The real sessions, scene, alert centre and chat store on one clock the test turns, a frame every 50 ms as the World pane draws them.
//   FT-1 WATCHED: a seal the save brings is told by no one until the next creature dies, then by the alert and the server's line as the seal falls
//   FT-2 NOT WATCHED: no hunt on screen, another hero's own hunt, another player's line, gear the World does not show and the look phones have: told at once. A hunt no
//        longer drawn (another hero viewed, a hidden page) tells what it held within a second or so
//   FT-3 AN OWN PARTY MATE'S FIND falls in the hunt on screen, so it waits there too
//   FT-4 A RARE ITEM's event (the alert, the float, the chime, the combat log) reaches the timeline as the item falls, once, at the moment on screen;
//        it waits for no loot pace, and the server's line of it waits with it
//   FT-5 BOUNDS: a fight with no kill tells it after MAX_MS; a find the World never owes after GRACE_MS
//   FT-6 THE LOOT FEED counts an item as it falls, shows a hunt's first read whole, and never shows more than the server's count
//   FT-7 TWO AT ONCE: the first alert speaks at the first seal, the second at the second
//   FT-8 the World pane notes each frame it draws
//   FT-9 THE DESKTOP NOTIFICATION of a page beside another window waits for the fall too
// ════════════════════════════════════════════════════════════════════════
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { runPureGuard, ROOT } from './_pure-guard.mjs';
import { openManifest } from '../src/data/world/art-budget.js';

const FIXTURE = JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/hunt-envelope.json'), 'utf8'));
const ME = '11111111-2222-3333-4444-555555555555', OTHER = '99999999-2222-3333-4444-555555555555';
const SID = FIXTURE.hunt.session_id, SID_B = '5d1c0f2e-0000-4000-8000-000000000002', T0 = Date.parse('2026-12-24T12:00:00Z');
const ID = (n) => '1111111' + n + '-1111-4111-8111-111111111111';
const clone = (o) => JSON.parse(JSON.stringify(o));

/* One clock for the page: Date.now and setTimeout, turned by hand and put back. */
async function onClock(run) {
  const real = { now: Date.now, set: globalThis.setTimeout, clear: globalThis.clearTimeout };
  const timers = new Map();
  let now = T0, n = 0;
  Date.now = () => now;
  globalThis.setTimeout = /** @type {any} */ ((fn, ms) => { timers.set(++n, { fn, at: now + (ms || 0) }); return n; });
  globalThis.clearTimeout = /** @type {any} */ ((id) => { timers.delete(id); });
  const clock = { now: () => now, to(at) {
    for (;;) {
      const next = [...timers].filter(([, t]) => t.at <= at).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]); now = Math.max(now, next[1].at); next[1].fn();
    }
    now = at;
  } };
  try { return await run(clock); } finally { Date.now = real.now; globalThis.setTimeout = real.set; globalThis.clearTimeout = real.clear; }
}

async function pure(base) {
  const load = (p) => import(pathToFileURL(join(base, p)).href);
  const [C, S, A, H, F, B, L, SETS, RI, IT, LF, MO, DN, FW] = await Promise.all(['src/session/character-session.js', 'src/hunt-view/scene.js', 'src/shell/alerts.js', 'src/social/chat-store.js',
    'src/session/find-hold.js', 'src/world/core/book.js', 'src/shell/widgets/iron-feed.js', 'src/data/world/atlas-sets.js', 'src/core/rare-items.js', 'src/data/items.js', 'src/hunt-view/loot-fall.js', 'src/data/monsters.js', 'src/shell/desk-news.js', 'src/session/find-worth.js'].map(load));
  const book = B.createBook(Object.fromEntries(SETS.ATLAS_SETS.map((s) => [s, openManifest(JSON.parse(readFileSync(join(ROOT, 'assets/world/atlas-' + s + '.json'), 'utf8')))])));
  const RARE = Object.keys(IT.ITEMS).find(RI.isRareItem), PLAIN = Object.keys(IT.ITEMS).find((id) => RI.isRareItem(id) && id !== RARE && IT.ITEMS[id].slot && IT.ITEMS[id].slot !== 'ammo');
  FW.judgeWith((id) => (id === RARE ? { slot: 0, name: 'Tyler' } : null));   // an upgrade for a hero of the account: a find
  const out = [], is = (rule, got, want) => { const a = JSON.stringify(got), b = JSON.stringify(want); if (a !== b) out.push(rule + ': got ' + a + ', want ' + b); };

  /* a hero's envelope: hunting, its party's loot, the account's pieces, and what this answer's window played */
  const body = (slot, version, { pieces = [], loot = {}, events = [], party } = {}) => {
    const e = clone(FIXTURE), at = Date.now();
    Object.assign(e, { version, now: new Date(at).toISOString(), hunt_server_now_ms: at, name: slot ? 'Una' : 'Tyler', hunt_track: [], hunt_events: events,
      pieces: { sell_left: 5, give_left: 1, auto_open: false, pieces } });
    e.hunt.session_id = slot ? SID_B : SID;
    e.hunt.pose = { at_ms: at, units: [{ u: 1, side: 'hero', x: 13, y: 9 }, { u: 2, side: 'hero', x: 8, y: 9 },
      ...[101, 102, 104].map((u) => ({ u, side: 'monster', kind: 'rat', x: 14, y: 9, hp: 30, hp_max: 30 }))] };
    if (slot) e.hunt.hero.unit = 2;
    e.hunt_analyzer.hero.loot = loot;
    e.hunt_analyzer.party = { ...e.hunt_analyzer.hero, ...e.hunt_analyzer.party, loot };
    if (party) e.party.id = party; else delete e.party.id;
    return e;
  };
  const shut = (n, slot = 0, rarity = 'rare') => ({ id: ID(n), rarity, found_by: slot, session: slot ? SID_B : SID, at_ms: Date.now() - 2000, unopened: true });

  /* The page: two heroes, one viewed, the alert centre and the chat over them; `iron`: the look whose loot falls. */
  async function page(clock, { iron = true, drawn = 0, party } = {}) {
    const next = [], v = [0, 0], rows = [];
    let watch = drawn, lastRead = 0;
    const server = { rpc: async (f) => ({ ok: true, body: f === 'hr_chat_recent' ? { ok: true, lines: [] } : next.shift() }), accrue: async () => ({ ok: false }) };
    const heroes = [0, 1].map((slot) => new C.CharacterSession({ slot, uid: ME, server, setTimer: () => 0, clearTimer: () => {}, now: () => clock.now() }));
    const read = async (slot, o = {}) => { lastRead = slot; next.push(body(slot, ++v[slot], { party, ...o })); await heroes[slot].load(); };
    /* the account's newest list, whichever hero's read brought it (AccountSession) */
    for (const cs of heroes) cs.accountStorage = () => ({ pieces: heroes[lastRead].read('pieces') });
    await read(0); await read(1);
    const account = { userId: ME, server, viewed: 0, characters: () => heroes, character: (s) => heroes[s] || null, subscribe: () => () => {} };
    let push = null;
    const chat = new H.ChatStore({ account, now: () => clock.now(), realtime: { chat: (u, c, fn) => { push = fn; return () => {}; } } });
    chat.prejoin();
    const centre = A.createAlertCenter(account);
    const scenes = heroes.map((cs) => {
      const s = S.createHuntScene({ timeline: cs.timeline, book, falls: () => iron, read: () => S.readHunt(cs, () => heroes) });
      cs.timeline.subscribe((ev) => { rows.push(ev.type === 'rare_drop' ? ev.item : ''); s.onEvent(ev, cs.now()); });
      return s;
    });
    const seals = [];
    const frame = () => {
      if (watch === null) return;
      const cs = heroes[watch]; cs.timeline.advance(cs.now());
      const f = scenes[watch].frame(cs.now());
      F.noteFinds(f.finds, Date.now());
      for (const e of f.fx) if (e.drop && e.drop !== 'coins') seals.push(e.drop);
    };
    const p = { heroes, chat, centre, read, seals, rows, watch: (s) => { watch = s; }, push: (row) => push(row),
      run(ms) { for (const end = clock.now() + ms; clock.now() < end;) { clock.to(Math.min(end, clock.now() + 50)); frame(); } },
      kill(u) { const cs = heroes[watch]; cs.timeline.ingest({ events: [{ id: 'kill.' + u, type: 'kill', atMs: Math.floor(cs.timeline.serverNowAt(cs.now()) - cs.timeline.delayMs()), u: 1, t: u }] }, cs.now()); },
      finds: () => centre.list().filter((a) => a.kind === 'rare').length, lines: () => chat.lines('system').filter((l) => l.find).length };
    p.run(500);
    return p;
  }
  const row = (n, words, o = {}) => ({ id: ID(n), channel: 'system', from_id: ME, from_name: 'Tyler', from_slot: 0, body: 'found ' + words, created_at: new Date(Date.now()).toISOString(), ...o });
  const SEAL = 'a Rare Seal.', told = (p) => [p.finds(), p.lines()];

  await onClock(async (clock) => {
    { const p = await page(clock);
      await p.read(0, { pieces: [shut(1)] }); p.push(row(8, SEAL)); p.run(9000);
      is('FT-1 a find is told before it falls (alert, chat line, seals on the ground)', [...told(p), p.seals.length], [0, 0, 0]);
      p.push(row(8, SEAL)); p.kill(101); p.run(400);
      is('FT-1 it is not told as it falls (alert, chat line, the seal)', [...told(p), p.seals.includes('seal:rare')], [1, 1, true]);
      is('FT-1 its line stands at the moment it fell', Date.now() - p.chat.lines('system').find((l) => l.find).at < 500, true);
      p.push(row(8, SEAL)); await p.read(0, { pieces: [shut(1)] }); p.run(6000);
      is('FT-1 it is told twice', told(p), [1, 1]); }
    { const p = await page(clock, { drawn: null });
      await p.read(0, { pieces: [shut(1)] }); p.push(row(8, SEAL));
      is('FT-2 a find off the screen waits', told(p), [1, 1]); }
    { const p = await page(clock);
      await p.read(1, { pieces: [shut(2, 1)] }); p.push(row(8, SEAL, { from_slot: 1 })); p.push(row(9, SEAL, { from_id: OTHER }));
      is('FT-2 another hero\'s hunt, or another player\'s line, waits', told(p), [1, 2]); }
    { const p = await page(clock), ev = { id: 'x.9', type: 'rare_drop', atMs: Date.now() - 20000, u: 1, item: PLAIN };
      await p.read(0, { loot: { [PLAIN]: 1 }, events: [ev] }); p.push(row(8, '[[item:' + PLAIN + ']] in [[hunt:mill_cellar]].')); p.run(300);
      is('FT-2 gear no hero needs is told as a Rare Drop, or its line waits for a fall the World never shows', told(p), [0, 1]); }
    { const p = await page(clock, { iron: false });
      await p.read(0, { pieces: [shut(1)] }); p.push(row(8, SEAL));
      is('FT-2 the look with no falling loot waits', told(p), [1, 1]); }
    { const p = await page(clock);
      await p.read(0, { pieces: [shut(1)] }); p.push(row(8, SEAL)); p.run(500); const held = told(p); p.watch(null); p.run(1500);
      is('FT-2 a hunt no longer drawn keeps its find to itself', [held, told(p)], [[0, 0], [1, 1]]); }
    { const p = await page(clock, { party: 'aaaaaaaa-0000-4000-8000-000000000001' });
      await p.read(1, { pieces: [shut(2, 1)] }); p.push(row(8, SEAL, { from_slot: 1 })); p.run(3000); const held = told(p); p.kill(101); p.run(400);
      is('FT-3 a party mate\'s find is told before it falls, or not as it does', [held, told(p), p.seals.includes('seal:rare')], [[0, 0], [1, 1], true]); }
    { const p = await page(clock), ev = { id: 'x.1', type: 'rare_drop', atMs: Date.now() - 20000, u: 1, item: RARE };
      p.kill(104); p.run(300);
      p.heroes[0].timeline.onArrive((e) => { if (e.type === 'rare_drop') p.at = Date.now() - p.heroes[0].timeline.delayMs() - e.atMs; });
      p.run(200); p.seals.length = 0;
      await p.read(0, { loot: { [RARE]: 1 }, events: [ev] }); p.push(row(8, '[[item:' + RARE + ']] in [[hunt:mill_cellar]].')); p.run(3000);
      await p.read(0, { loot: { [RARE]: 1 }, events: [ev] }); p.run(8000);
      is('FT-4 a rare item is told before it falls (alert, chat line, timeline)', [...told(p), p.rows.filter((x) => x === RARE).length, p.seals.length], [0, 0, 0, 0]);
      p.kill(101); p.run(400);
      is('FT-4 it is not told once as it falls (alert, chat line, timeline, on the ground)', [...told(p), p.rows.filter((x) => x === RARE).length, p.seals.includes(RARE)], [1, 1, 1, true]);
      is('FT-4 its event plays in the past', p.at < 2000, true); }
    { const p = await page(clock);
      await p.read(0, { pieces: [shut(1)] }); p.push(row(8, SEAL)); p.run(F.FIND_HOLD.MAX_MS - 1000); const held = told(p); p.run(1500);
      is('FT-5 a long fight holds a find for ever, or lets it go early', [held, told(p)], [[0, 0], [1, 1]]); }
    { const p = await page(clock), desk = [];
      let turn = null;
      class Notification { static permission = 'granted'; constructor(title, o) { desk.push(o.body); } }
      const win = { Notification, setInterval: (fn) => { turn = fn; return 1; }, clearInterval() {} };
      Object.assign(globalThis, { HearthriseStorage: { get: (k) => (k === 'hr-desk-alerts' ? 'on' : null), set() {}, remove() {} } });
      DN.applyNews({ doc: { hidden: false, hasFocus: () => false, defaultView: win, baseURI: 'http://127.0.0.1/' }, peers: () => p.heroes, account: null });
      await p.read(0, { pieces: [shut(1)] }); if (turn) turn(); p.run(3000); const held = desk.length; p.kill(101); p.run(400);
      is('FT-9 the desktop is told before it falls, or not as it does', [!!turn, held, desk.length], [true, 0, 1]); DN.clearNews(); }
    { const p = await page(clock);
      p.push(row(8, SEAL)); p.run(1000); const held = p.lines(); p.run(F.FIND_HOLD.GRACE_MS);
      is('FT-5 a line of a find the World never owes', [held, p.lines()], [0, 1]); }
    { const p = await page(clock);
      await p.read(0, { pieces: [shut(1), shut(2)] }); p.push(row(8, SEAL)); p.push(row(9, SEAL)); p.run(500);
      p.kill(101); p.run(400); const one = p.finds(); p.kill(102); p.run(400);
      is('FT-7 two finds at once are told at their own bodies', [one, ...told(p)], [1, 2, 2]); }
  });

  /* a body that carries only bones has the save's first turn; the Rare's own creature dies next, inside the pace of two items over five bodies */
  FW.judgeWith(() => ({ slot: 0, name: 'Tyler' }));
  const fall = LF.createLootFall(), owner = Object.keys(MO.MONSTERS).find((k) => (MO.MONSTERS[k].drops || []).some((d) => RI.isRareRow(d)) && k !== 'rat');
  const prize = MO.MONSTERS[owner].drops.find((d) => RI.isRareRow(d)).id;
  fall.see(1, {}, 0, true); for (let i = 0; i < 5; i++) fall.take('rat', i);
  fall.see(1, { bones: 1, [prize]: 1 }, 10, true);
  is('FT-4 a Rare waits for the loot pace', [fall.take('rat', 11), fall.take(owner, 12)], [['bones'], [prize]]);

  const kept = {}, count = (loot, held, at = 0, sid = 's') => L.fallenLoot(kept, sid, Object.entries(loot).map(([item, n]) => ({ item, count: n, value: n * 2 })), () => held, at).map((l) => [l.item, l.count, l.value]);
  is('FT-6 a hunt\'s first read is whole', count({ bones: 3 }, true), [['bones', 3, 6]]);
  is('FT-6 the feed counts an item still to fall', count({ bones: 5, wheat: 1 }, true), [['bones', 3, 6]]);
  is('FT-6 ...and never once it fell', count({ bones: 5, wheat: 1 }, false), [['bones', 5, 10], ['wheat', 1, 2]]);
  is('FT-6 the feed shows more than the server counts', count({ bones: 2 }, true), [['bones', 2, 4]]);
  is('FT-6 another hunt keeps the last one\'s counts', count({ bones: 9 }, true, 0, 's2'), [['bones', 9, 18]]);
  is('FT-8 the World pane notes no frame', /noteFinds\(f\.finds, Date\.now\(\)\)/.test(readFileSync(join(base, 'src/world/world-boot.js'), 'utf8')), true);
  return out;
}

const FH = 'src/session/find-hold.js', CS = 'src/social/chat-store.js';
const MUTANTS = [
  ['the alert speaks at the save (FT-1)', 'src/shell/alerts.js', "!c.id.startsWith('piece:') ||", 'true ||'],
  ['the chat speaks at the save (FT-1)', CS, "if ('find' in l && l.find && this._unfallen(tab, l, live)) return false;", ''],
  ['the line stands at the save\'s minute (FT-1)', CS, 'Object.assign(l, { at, time: clockOf(at) })', 'l'],
  ['the scene never says what fell (FT-1)', 'src/hunt-view/loot-fall.js', 'fell.push([p.id, now]); ', ''],
  ['a page not drawing the hunt is watched (FT-2)', FH, 'at - s.seen > FIND_HOLD.WATCH_MS || ', ''],
  ['another player\'s line waits (FT-2)', CS, 'l.fromId === this._account.userId ?', 'true ?'],
  ['a hidden drop is waited for (FT-2)', FH, 'if (!s.shows(key)) return false;', ''],
  ['phones wait for a fall they never see (FT-2)', 'src/hunt-view/scene.js', 'finds: falling && falling() ?', 'finds: true ?'],
  ['a party mate\'s find is told early (FT-3)', FH, 'finds ? finds.by : []', 'finds ? finds.by.slice(0, 1) : []'],
  ['a rare item plays at the save (FT-4)', 'src/session/character-session.js', 'body = holdFinds(this, body);', ''],
  ['a rare item\'s event plays in the past (FT-4)', FH, '{ ...ev, atMs: Math.floor(at - tl.delayMs()) }', 'ev'],
  ['a Rare waits for the loot pace (FT-4)', 'src/hunt-view/loot-fall.js', 'Math.max(finds.length, Math.floor(due + 1e-9))', 'Math.floor(due + 1e-9)'],
  ['a found item\'s line is no find (FT-4)', 'src/social/chat-lines.js', 'item ? { item: item[1] } : null', 'null'],
  ['a find is held for ever (FT-5)', FH, ' || at - since >= FIND_HOLD.MAX_MS', ''],
  ['a find not owed is held to the limit (FT-5)', FH, 'at - since < FIND_HOLD.GRACE_MS', 'true'],
  ['the feed counts at the save (FT-6)', 'src/shell/widgets/iron-feed.js', '&& !held(itemKey(l.item), was.since, at)', ''],
  ['a hunt\'s first read is held (FT-6)', 'src/shell/widgets/iron-feed.js', 'n: first ? l.count : 0, to: first ? l.count : 0', 'n: 0, to: 0'],
  ['the desktop is told at the save (FT-9)', 'src/shell/desk-news.js', 'if (!unfallen(n)) tell(n);', 'tell(n);'],
  ['the World notes no frame (FT-8)', 'src/world/world-boot.js', 'noteFinds(f.finds, Date.now());', ''],
];

process.exitCode = await runPureGuard({ mutate: process.argv.includes('--mutate'), guard: 'tests/find-timing.mjs', pure, mutants: MUTANTS,
  green: 'a find is told as it falls: the alert, the chat, the combat log and the loot feed wait for the World\'s drop, and wait for nothing off the screen' });
