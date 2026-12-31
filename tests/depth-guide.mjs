#!/usr/bin/env node
// tests/depth-guide.mjs — THE DEPTH GUIDE SAYS WHAT THE ENGINE DOES, AND DEPTH LIGHTS ONCE (?ui=iron, 2026-12-22).
//
//   DG-1  every multiplier is 1.00 at Depth 1 and more than that at Depth 20, for 1 to 4 heroes on every Depth ground; the Risk lines are the engine's
//   DG-2  a pack's size and respawn on the Creatures tab are the ones the engine pulls for that party, never the ground as built
//   DG-3  a retreat lands no deeper than it started, a death on Bold no deeper than a retreat, and the next hunt no deeper than the last
//   DG-4  the server's recent hunts are read whole or dropped: a broken row never reaches the page, and no answer is null, not an empty list
//   DG-5  the plate's glow: the first advance and the first retreat of an account, once each, only inside one hunt, and only once the server has
//         said what the account has seen
//   DG-6  a click on Depth opens the Book on its Hunting Depth page, never the Hunts window (owner 2026-12-23), and that page is in the Book's list
//   DG-7  the preview opens at the party's own Depth (Depth 1 on a first visit), and selecting another leaves the Starting Depth alone
//
// Run: node tests/depth-guide.mjs            green only when every rule holds
//      node tests/depth-guide.mjs --mutate   each rule bites: every planted fault below must turn it red by name
// mutant-anchors: src/shell/depth-math.js, src/session/hunt-records.js, src/shell/widgets/depth-glow.js, src/shell/windows/death-iron.js
//
// ci-step: client-guards | Depth guide - the engine's own numbers, and a glow once an account
// ci-run: node tests/depth-guide.mjs
// ci-run: node tools/mutant-gate.mjs node tests/depth-guide.mjs --mutate
import { cp, readFile, writeFile, rm, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

async function rules(base) {
  const fails = [], bad = (id, what, v) => fails.push(id + ' ' + what + ' ' + JSON.stringify(v));
  const at = (p) => import(pathToFileURL(join(base, p)).href);
  const M = await at('src/shell/depth-math.js'), { DANGER_GROUNDS, DANGER, RISKS, HOLDER, DEPTHS, DEPTH_LIMIT, SAFE_DEPTH } = await at('src/data/danger.js');
  const { HUNT_GROUNDS } = await at('src/data/hunt-grounds.js'), { dangerDial } = await at('src/core/hunt/danger.js');

  for (const [hunt, d] of Object.entries(DANGER_GROUNDS)) for (const n of [1, 2, 3, 4]) {
    const f = M.factorsOf(hunt, Array(n).fill(d.refLevel || d.entryLevel || 20));
    for (const [k, v] of Object.entries(f || {})) if (v.length !== DEPTH_LIMIT.max || v[0] !== 1 || !(v[DEPTHS - 1] > 1) || v.some((x) => !(x > 0) || !Number.isFinite(x))) bad('DG-1', hunt + ' ' + k + ' for ' + n, v.map((x) => +x.toFixed(2)));
    /* past the ground's Depths a four's XP and gold still rise, each Depth over the last (Bold's Depth Limit, owner 2026-12-23) */
    if (f && n === 4 && [f.xp, f.gold].some((v) => v.slice(DEPTHS).some((x, i) => !(x > v[DEPTHS - 1 + i])))) bad('DG-1', hunt + ' past Depth ' + DEPTHS, [f.xp.slice(DEPTHS - 1), f.gold.slice(DEPTHS - 1)]);
    const p = M.packsOf(hunt, n), top = dangerDial(HUNT_GROUNDS[hunt], d.topStep, n).pull[0];
    if (!p || p.max < top || p.min > p.max || p.respawnS * 1000 !== DANGER.respawnMs) bad('DG-2', hunt + ' for ' + n, [p, top]);
  }
  for (const id of ['careful', 'steady', 'bold']) {
    const l = M.linesOf(id), r = RISKS[id], out = (r.breakOff === false ? r.lastPm : r.fallPm) / 10;
    if (l.retreat !== out || l.advance !== r.cleanPm / 10 || l.tankAdvance !== r.cleanPm * HOLDER.linePm / 10000) bad('DG-1', id + ' lines', l);
  }
  for (const hunt of Object.keys(DANGER_GROUNDS)) for (const depth of [1, 5, 10, 15, 20]) {
    const l = M.landing(hunt, depth);
    if (l.back[1] > depth || l.dead[1] > l.back[1] || l.next > depth || l.dead[0] < 1) bad('DG-3', hunt + ' from ' + depth, l);
  }

  for (const hunt of Object.keys(DANGER_GROUNDS)) {
    const most = M.deathLoss(hunt), all = Array.from({ length: DEPTH_LIMIT.max - SAFE_DEPTH }, (_, i) => SAFE_DEPTH + i + 1 - M.landing(hunt, SAFE_DEPTH + i + 1).dead[0]);
    if (!all.includes(most) || all.some((n) => n > most)) bad('DG-3', hunt + ' most a death takes', most);
  }
  const reads = [[{ live: false, last: null, start: 1 }, 0], [{ live: false, last: null, start: 1 }, 13], [{ live: false, last: 14, start: 10 }, 0], [{ live: true, last: 14, start: 10 }, 0]].map((a) => { const r = M.readingAt(...a); return r.own + '>' + r.read; }).join();
  if (reads !== '1>1,1>13,10>10,14>14') bad('DG-7', 'the preview opens at the party\'s own Depth and never moves it', reads);

  const { recordsOf } = await at('src/session/hunt-records.js'), row = { at: 'x', mode: 'party', risk: 'bold', ms: 5, end: 10, deep: 20, xp_h: 7, profit_h: -3 };
  const got = recordsOf({ ok: true, hunts: [row, null, { ...row, mode: 'raid' }, { ...row, ms: -1 }, { ...row, risk: 'mad', xp_h: null }] });
  if (!got || got.length !== 2 || got[0].profitH !== -3 || got[0].xpH !== 7 || got[1].risk !== null || got[1].xpH !== null) bad('DG-4', 'the rows read', got);
  if (recordsOf(null) !== null || recordsOf({ ok: false, hunts: [] }) !== null) bad('DG-4', 'no answer reads as no hunts', 0);

  const G = await at('src/shell/widgets/depth-glow.js'), { AccountCoach } = await at('src/session/account-coach.js');
  const plate = () => ({ a: {}, getAttribute(k) { return k in this.a ? this.a[k] : null; }, setAttribute(k, v) { this.a[k] = String(v); }, hasAttribute(k) { return k in this.a; }, removeAttribute(k) { delete this.a[k]; } });
  const tick = () => new Promise((r) => setTimeout(r, 0)), glow = (el) => el.getAttribute('data-glow');
  const walk = async (cs, el, steps) => { const seen = []; for (const [key, depth] of steps) { G.glowDepth(el, cs, key, depth); await tick(); seen.push(glow(el)); el.removeAttribute('data-glow'); } return seen.join(); };
  const coach = new AccountCoach(null), cs = { accountCoach: coach }, one = await walk(cs, plate(), [['a', 4], ['a', 5], ['a', 6], ['a', 3], ['a', 2], ['b', 9]]);
  if (one !== ',advance,,retreat,,') bad('DG-5', 'one hunt lights', one);
  const other = await walk({ accountCoach: coach }, plate(), [['c', 1], ['c', 2], ['c', 1]]);
  if (other !== ',,') bad('DG-5', 'another hero of the account lights again', other);
  if (G.depthMove({ key: 'a', depth: 3 }, { key: 'b', depth: 9 }) !== null) bad('DG-5', 'the next hunt\'s first Depth counts as an advance', 0);
  const deaf = new AccountCoach({ rpc: async () => { throw new Error('offline'); } }), dark = await walk({ accountCoach: deaf }, plate(), [['a', 1], ['a', 2]]);
  if (dark !== ',' || deaf.read.size) bad('DG-5', 'it lights before the server has said what was seen', dark);

  /* DG-8 the fight names its danger: none to Depth 25, the ground's own past it, with when it starts */
  const { GROUND_DANGER } = await at('src/data/ground-danger.js');
  for (const [hunt, row] of Object.entries(GROUND_DANGER)) {
    const d = G.dangerAt(hunt, SAFE_DEPTH + 1);
    if (G.dangerAt(hunt, SAFE_DEPTH) || G.dangerAt(hunt, 0) || !d || !d.name || !d.tip || /[{}]/.test(d.tip) || (row.kind === 'next_pack' && !d.tip.includes(String(row.afterS)))) bad('DG-8', hunt + ' names', d);
  }
  if (new Set(Object.keys(GROUND_DANGER).map((h) => G.dangerAt(h, 40).name)).size < 2) bad('DG-8', 'every ground names one danger', 0);
  const press = plate(), b = { textContent: '', parentElement: press }, some = Object.keys(GROUND_DANGER)[0], shows = [];
  for (const n of [SAFE_DEPTH + 1, SAFE_DEPTH]) { G.patchDanger(b, some, n); shows.push(!!b.textContent, press.hasAttribute('title')); }
  if (shows.join() !== 'true,true,false,false') bad('DG-8', 'the plate shows', shows);

  /* ...and a phone's ground page and the Book, which a press on the name opens, say what it does (review 2026-12-31) */
  const { dangerLine } = await at('src/shell/windows/danger-words.js'), lines = Object.keys(GROUND_DANGER).map(dangerLine);
  if (lines.some((l) => !/^[^.]+, Depth \d+\+\. .+\.$/.test(l) || /[{}]/.test(l)) || new Set(lines).size < 2 || dangerLine('mill_cellar_none')) bad('DG-8', 'a ground says of its danger', lines);
  if (!/if \(dangerLine\(hunt\)\) R\.append\([^\n]*\n  R\.append\(k\.head\(t\('depth\.advancing'/.test(await readFile(join(base, 'src/shell/windows/book-iron/page-depth.js'), 'utf8'))) bad('DG-8', 'the Book opens on a page that never names it', 0);

  /* DG-9 the death card's Details name the Depth of this death, never an older one's on the same ground */
  const { fellAt } = await at('src/shell/windows/death-iron.js'), T = 1_800_000_000_000, gone = { read: (k) => (k === 'danger' ? { deaths: { mosslight_glade: [30, T] } } : undefined) };
  const fell = [{ hunt: 'mosslight_glade', atMs: T + 5000 }, { hunt: 'mosslight_glade', atMs: T + 3600000 }, { hunt: 'the_slake', atMs: T }, { hunt: null, atMs: T }].map((r) => fellAt(gone, r)).join();
  if (!/^\d+,,,$/.test(fell)) bad('DG-9', 'the deaths read at', fell);

  const { LISTS } = await at('src/shell/windows/book-iron/model.js'), asked = [];
  G.openDepthGuide({ character: cs, wm: { openTab: (...a) => asked.push('tab ' + a.join()), goTo: (win, o) => asked.push([win, o.tab, o.find].join()) }, refresh: (id) => asked.push('refresh ' + id) });
  if (asked.join('; ') !== 'wiki,grounds,depth; refresh wiki' || LISTS.grounds()[0] !== 'depth') bad('DG-6', 'the press opens', [asked, LISTS.grounds()[0]]);
  return fails;
}

const MUTANTS = [
  ['DG-1', 'src/shell/depth-math.js', 'over = (v) => v.map((x) => x / v[0])', 'over = (v) => v.map((x) => x / v[1])'],
  ['DG-2', 'src/shell/depth-math.js', 'respawnS: DANGER.respawnMs / 1000', 'respawnS: HUNT_GROUNDS[hunt].respawnMs / 1000'],
  ['DG-3', 'src/shell/depth-math.js', 'Math.max(stepsOf(hunt).open, s - by)', 'Math.max(stepsOf(hunt).open, s + by)'],
  ['DG-3', 'src/shell/depth-math.js', 'SAFE_DEPTH + i + 1 - landing(hunt, SAFE_DEPTH + i + 1).dead[0]', 'SAFE_DEPTH + i + 1 - landing(hunt, SAFE_DEPTH + i + 1).back[0]'],
  ['DG-7', 'src/shell/depth-math.js', 'read: sel || own', 'read: sel || DEPTHS'],
  ['DG-4', 'src/session/hunt-records.js', "&& nat(h.ms) !== null)", ')'],
  ['DG-5', 'src/shell/widgets/depth-glow.js', '|| was.key !== now.key ', ''],
  ['DG-5', 'src/shell/widgets/depth-glow.js', 'if (!ok || held', 'if (held'],
  ['DG-8', 'src/shell/widgets/depth-glow.js', 'depth > SAFE_DEPTH ? groundDangerOf(hunt)', 'depth > 0 ? groundDangerOf(hunt)'],
  ['DG-8', 'src/shell/widgets/depth-glow.js', "attr(press, 'title', d ? d.tip : null)", "attr(press, 'title', 'x')"],
  ['DG-8', 'src/shell/windows/book-iron/page-depth.js', 'if (dangerLine(hunt)) R.append(', 'if (false) R.append('],
  ['DG-8', 'src/shell/windows/danger-words.js', "dangerSays(hunt) + '. ' + about(hunt)", 'dangerSays(hunt)'],
  ['DG-9', 'src/shell/windows/death-iron.js', '|| Math.abs(last.at - row.atMs) > 120000', ''],
  ['DG-6', 'src/shell/widgets/depth-glow.js', "goTo('wiki', { tab: 'grounds', find: 'depth' })", "goTo('hunts', { tab: 'mill_cellar', find: null })"],
];

if (process.argv.includes('--mutate')) {
  let missed = (await rules(ROOT)).length ? 1 : 0;
  if (missed) console.log('✗ the clean tree is red: no proof');
  for (const [id, file, from, to] of missed ? [] : MUTANTS) {
    const dir = await mkdtemp(join(tmpdir(), 'depth-guide-'));
    try {
      await cp(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
      const was = await readFile(join(dir, file), 'utf8');
      const planted = was.includes(from);
      await writeFile(join(dir, file), was.replace(from, to));
      const hit = planted && (await rules(dir)).some((f) => f.startsWith(id + ' '));
      if (!hit) missed++;
      console.log((hit ? '✓ caught: ' : '✗ ' + (planted ? 'ESCAPED' : 'HARNESS, anchor not found') + ': ') + id + ' ' + file);
    } finally { await rm(dir, { recursive: true, force: true }); }
  }
  process.exit(missed ? 1 : 0);
}
const fails = await rules(ROOT);
for (const f of fails) console.log('✗ ' + f.slice(0, 400));
console.log(fails.length ? '✗ depth-guide: ' + fails.length + ' red' : '✓ depth-guide: the guide says what the engine does, and Depth lights once an account');
process.exit(fails.length ? 1 : 0);
