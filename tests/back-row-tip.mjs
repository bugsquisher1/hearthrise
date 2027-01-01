#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/back-row-tip.mjs — A BACK-ROW HERO CUT OFF WITH NOBODY SET TO HELP IS TOLD ONCE A HERO, AND THE PRESS OPENS THAT HERO'S SLOT
//   (src/shell/back-row-watch.js; Tyler 2026-12-27: going to help is a decision people make on the Action Bar, so the page has to say it exists).
//
//   node tests/back-row-tip.mjs            the rules (pure node, the real client modules)
//   node tests/back-row-tip.mjs --mutate   every planted defect must turn its rule RED
//
// ci-step: client-guards | A cut-off back-row hero nobody is set to help - said once a hero, its press opens that hero's slot
// ci-run: node tests/back-row-tip.mjs
// ci-run: node tools/mutant-gate.mjs node tests/back-row-tip.mjs --mutate
// mutant-anchors: src/shell/back-row-watch.js src/shell/widgets/action-bar.js src/shell/widgets/alerts.js
// mutant-writes-tree: no — mutants plant into a temp copy of src/
//
//   BR-SAID   three seconds of the same hero cut off raise ONE line, on the hero that could help, naming both and the condition as Configure Action
//             names it. A moment of it raises nothing, nor does a helper of another player, nor a party with help set
//   BR-WORDS  the line and the Book name the condition as Configure Action does, in every language
//   BR-ONCE   never again for that hero: not later in the hunt, not after a reload, not once 64 newer alerts would have pushed its mark out
//   BR-PRESS  Configure Action opens on the helper: its first empty slot, on a full bar its first attack
//   BR-AMMO   Select Ammo opens the hero's slot and the line stays: only a hero who can shoot takes it down (an outside checker, 2027-01-01)
// ════════════════════════════════════════════════════════════════════════
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, UID } from './_client-harness.mjs';

const PARTY = '00000000-0000-4000-8000-00000000000a', NAMES = ['Tank', 'Scythe', 'Mage'];
async function load(base) {
  const u = (p) => import(pathToFileURL(join(base, p)).href);
  return { B: await u('src/shell/back-row-watch.js'), AL: await u('src/shell/alerts.js'), W: await u('src/shell/widgets/alerts.js'), D: await u('src/shell/bar-draft.js') };
}
const RULE = [{ metric: 'enemy_attacking', op: 'eq', value: true, subject: 'ranged' }];
const REAP = { action: { type: 'ability', id: 'reap' }, conditions: [], join: 'and' };

/** Three heroes of one party on an open floor: the tank (unit 1) and the scythe (unit 2) on the left, the mage (unit 3) far right with an enemy on it. */
function world(o = {}) {
  const w = 24, h = 9, grid = { w, h, walk: new Uint8Array(w * h).fill(1), sight: new Uint8Array(w * h).fill(1), los: null };
  const unit = (id, x, role, more) => ({ id, side: 'hero', x, y: 4, alive: true, hp: 100, maxHp: 100, role, chase: true, dist: 1, seat: id - 1, ...more });
  const units = [unit(1, 3, 'tank'), unit(2, 5, 'melee_dps'), unit(3, 18, 'mage', { dist: 4 }),
    { id: 9, side: 'mon', kind: 'gray_wolf', x: 19, y: 4, alive: true, hp: 50, maxHp: 50, target: 3, pack: 0 }];
  const bar = o.bar || [REAP], live = { units, phase: 'fight', leader: 1, runs: 0, packs: [{ aggro: true, holder: 1 }] };
  const sides = [[], bar, []].map((slots, i) => ({ mi: { seat: i, self: i === 0 }, member: { unitId: i + 1, state: {}, hero: { role: units[i].role, slots: slots.map((slot, at) => ({ rule: 'r' + at, slot, at })).filter((x) => x.slot) } } }));
  const all = NAMES.slice(0, o.own || 3).map((name, slot) => {
    const cs = { slot, status: 'open', record: { residue: {} }, sections: { name, hunt_settings: { preset: 0, slots: bar },
      party: { id: PARTY, hunt: 'mosslight_glade', max: 4, leader_seat: 0, self_seat: slot, members: NAMES.map((n, i) => ({ seat: i, name: n, level: 9, hunting: true, unit: i + 1 })) } },
      read: (k) => cs.sections[k], subscribe: () => () => {}, serverNow: () => 0, setResidue: (k, v) => { cs.record.residue[k] = v; return true; } };
    return cs;
  });
  all[0].live = { peek: () => (o.off ? null : { st: { world: live, where: { grid, ground: {} }, sides }, monsters: undefined }), heroUnits: () => sides.map((x) => ({ unit: x.member.unitId, seat: x.mi.seat, self: x.mi.self })) };
  const account = { userId: UID, viewed: 0, characters: () => all, character: (s) => all.find((c) => c.slot === s) || null, subscribe: () => () => {} };
  return { all, account, units };
}
/** The page over `w`: tick(n) looks n times, a second apart. */
function page(M, w) {
  const c = M.AL.createAlertCenter(w.account); let at = 0, fn = null;
  const watch = M.B.mountBackRowWatch(w.account, c, { clock: () => at, every: (f) => { fn = f; return () => { fn = null; }; } });
  return { c, tick: (n) => { for (let i = 0; i < n; i++) { at += 1000; fn(); } }, lines: () => c.list().filter((a) => a.kind === 'backrow'), close: () => { watch.destroy(); c.destroy(); } };
}

const RULES = {
  'BR-WORDS': async () => {
    const bad = [];
    for (const lang of ['', 'pt-BR/', 'pl-PL/']) {
      const all = {}; for (const f of ['shell', 'book', 'configure']) Object.assign(all, { [f]: Object.values(await import(pathToFileURL(join(ROOT, 'src/data/text', lang + f + '.js')).href))[0] });
      const words = all.configure.test_enemy_attacking + ': ' + all.configure.who_ranged;
      for (const line of [all.shell.cut_off, all.book.help_set_1]) if (!line.includes(words)) bad.push((lang || 'en') + ' says ' + line);
    }
    return !bad.length || bad.join(' | ');
  },
  'BR-SAID': async (M) => {
    const bad = [], w = world(), p = page(M, w);
    p.tick(2); if (p.lines().length) bad.push('said after a second');
    w.units[2].x = 6; w.units[3].x = 7; p.tick(1); w.units[2].x = 18; w.units[3].x = 19; p.tick(2);
    if (p.lines().length) bad.push('two short moments counted as one');
    p.tick(5);
    const [l, more] = p.lines(), want = 'Mage is cut off from the party and under attack. To send Scythe to help, set a spare attack to Enemy Attacking: Any Ranged Hero.';
    if (!l || more || l.slot !== 1 || l.text !== want) bad.push('it says ' + JSON.stringify(p.lines().map((a) => [a.slot, a.text])));
    for (const [why, o] of [['help set', { bar: [{ ...REAP, conditions: RULE }] }], ["another player's hero", { own: 1 }]]) { const q = page(M, world(o)); q.tick(6); if (q.lines().length) bad.push(why + ': ' + q.lines()[0].text); q.close(); }
    p.close(); return !bad.length || bad.join(' | ');
  },
  'BR-ONCE': async (M) => {
    const bad = [], w = world(); let p = page(M, w);
    p.tick(6); p.c.dismiss(p.lines()[0].key); p.tick(6);
    if (p.lines().length) bad.push('a closed line came back');
    for (let i = 0; i < 100; i++) { const cs = w.all[1], r = cs.record.residue.alerts; cs.setResidue('alerts', { ...r, seen: r.seen.concat('low:' + i).slice(-64) }); p.tick(1); }
    p.close(); p = page(M, w); p.tick(6);
    if (p.lines().length) bad.push('it came back after a reload');
    p.close(); return !bad.length || bad.join(' | ');
  },
  'BR-PRESS': async (M) => {
    const bad = [], patch = M.W.renderAlerts.patch; M.W.renderAlerts.patch = () => {};
    const buff = { action: { type: 'ability', id: 'grudge' }, conditions: [], join: 'and' };
    for (const [why, bar, want] of [['an empty slot', [REAP, null, REAP], 1], ['a full bar', Array.from({ length: 20 }, (_, i) => (i < 3 ? buff : REAP)), 3]]) {
      const w = world({ bar }), p = page(M, w), went = []; p.tick(6);
      const l = p.lines()[0]; if (!l) { bad.push(why + ': no line'); continue; }
      const ctx = { account: w.account, alerts: p.c, peers: () => w.all, character: w.all[0], wm: null, goTo: (slot, win) => went.push(slot + ' ' + win) };
      await M.W.renderAlerts.act(ctx, { querySelector: () => null, getAttribute: () => null }, 'alert-do', { type: 'click' }, { getAttribute: () => l.key });
      const at = M.D.draftOf(w.all[1]).open;
      if (went.join() !== '1 configure-action' || at !== want || p.lines().length) bad.push(why + ': went ' + went.join() + ', slot ' + at + ', want ' + want);
      p.close();
    }
    M.W.renderAlerts.patch = patch; return !bad.length || bad.join(' | ');
  },
  'BR-AMMO': async (M) => {
    const patch = M.W.renderAlerts.patch, w = world(), p = page(M, w), went = []; M.W.renderAlerts.patch = () => {};
    p.c.say(w.all[1], { id: 'low:s:noshot', kind: 'low', session: 's', text: 'Scythe cannot attack without ammunition.', action: 'ammo', button: 'Select Ammo', stays: true, transient: true });
    const up = () => p.c.list().filter((a) => a.action === 'ammo'), ctx = { account: w.account, alerts: p.c, peers: () => w.all, character: w.all[1], wm: null, goTo: (slot, win) => went.push(slot + ' ' + win) };
    const press = async (act) => M.W.renderAlerts.act(ctx, { querySelector: () => null, getAttribute: () => null }, act, { type: 'click' }, { getAttribute: () => up()[0].key });
    await press('alert-do'); const stays = up().length; await press('alert-x'); const closed = up().length;
    p.close(); M.W.renderAlerts.patch = patch;
    return (went.length === 1 && stays === 1 && closed === 0) || 'went ' + went.join() + ', up after the press ' + stays + ', after its X ' + closed;
  },
};

const AW = 'src/shell/widgets/alerts.js', BW = 'src/shell/back-row-watch.js', AB = 'src/shell/widgets/action-bar.js';
const MUTANTS = [
  ['BR-SAID it is said at once', BW, 'now() - since >= CUT_OFF_MS', 'true'],
  ['BR-SAID it is said on the hero on screen', BW, 'alerts.say(line.to,', 'alerts.say(account.character(account.viewed),'],
  ['BR-ONCE the mark ages out', BW, 'for (const cs of account.characters()) keepTold(cs);', ''],
  ['BR-AMMO the press takes the line away', AW, "if (a.action === 'ammo') {", "if (a.action === 'ammo') { close();"],
  ['BR-PRESS a full bar opens on its first slot', AB, "&& STRIKES.includes((ABILITIES[x.action.id] || {}).target)", ''],
  ['BR-PRESS it takes a used slot first', AB, 'free >= 0 ? free : bar.findIndex', 'false ? free : bar.findIndex'],
];

const run = async (M, only) => { const out = {}; for (const [id, fn] of Object.entries(RULES)) if (!only || only === id) { try { out[id] = await fn(M); } catch (e) { out[id] = 'threw: ' + (e && e.stack || e); } } return out; };
if (!process.argv.includes('--mutate')) {
  const out = await run(await load(ROOT)); let red = 0;
  for (const [id, r] of Object.entries(out)) { if (r !== true) red++; console.log((r === true ? '  ok   ' : '  FAIL ') + id + (r === true ? '' : ': ' + r)); }
  console.log(red ? 'back-row-tip: ' + red + ' RED' : 'back-row-tip: GREEN'); process.exit(red ? 1 : 0);
}
let missed = 0;
for (const [name, file, from, to] of MUTANTS) {
  const dir = mkdtempSync(join(tmpdir(), 'back-row-tip-'));
  try {
    cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true }); writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    const src = readFileSync(join(dir, file), 'utf8');
    if (src.split(from).length !== 2) { missed++; console.log('  STALE  ' + name); continue; }
    writeFileSync(join(dir, file), src.replace(from, () => to));
    const id = name.split(' ')[0], r = (await run(await load(dir), id))[id];
    if (r === true) missed++;
    console.log((r === true ? '  MISSED ' : '  caught ') + name);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
console.log(missed ? 'back-row-tip --mutate: ' + missed + ' not caught' : 'back-row-tip --mutate: GREEN'); process.exit(missed ? 1 : 0);
