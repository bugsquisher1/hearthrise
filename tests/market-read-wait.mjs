#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/market-read-wait.mjs — A REFUSED MARKET READ WAITS (play gate F1, 2026-11-30).
//
//   node tests/market-read-wait.mjs           the arms, on the real src/shell/windows/market/state.js
//   node tests/market-read-wait.mjs --mutate  every planted defect must turn an arm red
//
// ci-step: client-guards | A refused market read waits instead of asking again on every repaint
// ci-run: node tests/market-read-wait.mjs
// ci-run: node tools/mutant-gate.mjs node tests/market-read-wait.mjs --mutate
//
// The Trade and Sell forms ask for their stacks' summaries on every paint (readNamed). A refusal repaints, so
// without a wait the refusal asks again: ~490 market_browse in 2 min, all 409/429, and the fields stayed off
// because the rules never arrived. The loop here paints on every refresh and on a steady outside tick; the
// clock is virtual (50 ms a paint).
//   RW-CLOSED  trading off (market_closed): 2 minutes of repaints read at most twice; Refresh (endWaits) reads at once
//   RW-LIMIT   a refused read backs off; on a rate-limited server (10 reads per 10 s) the rules and the account's
//              listings arrive and the fields take input (formOff false), trading off keeps them off
//   RW-ITEM    the other read kinds wait too (an item page refused on every repaint)
//   RW-OPEN    the window's opening read asks the account's own read first: a market it says is closed is never asked for its listings
//              (play-through fin2 6, a 409 market_browse on every opening), an open one is, every opening
//   RW-NONE    an item the server answers nothing for is asked once a minute, never on every repaint
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, mkdtempSync, cpSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { judge, judgePlanted, report, exitOf } from './_mutant-verdict.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const STATE = 'src/shell/windows/market/state.js';
const RULES = { fee_bp: 100, fee_min: 1, cut_bp: 400, ttl_h: 168, enabled: true };

let now = 1e12;
Date.now = () => now;

function fakeCs(answer) {
  const cs = { slot: 0, status: 'open', calls: 0, record: { residue: {} }, setResidue() {} };
  cs.edgeIntent = async (verb, body) => { cs.calls++; return answer(verb, body); };
  return cs;
}

/* Paint until the virtual clock passes `ms`, one paint every 50 ms (a refresh, or anything else on screen ticking). */
async function paintLoop(ms, paint) {
  const end = now + ms;
  const ctx = { refresh() {}, account: {} };
  while (now < end) {
    paint(ctx);
    for (let i = 0; i < 5; i++) await Promise.resolve();
    await new Promise((r) => setImmediate(r));
    now += 50;
  }
  return ctx;
}

async function runTests(base) {
  const S = await import(pathToFileURL(join(base, STATE)).href);
  const fails = [];
  const ok = (t, c, m) => { if (!c) fails.push(t + ' ' + m); };

  { /* RW-CLOSED */
    const cs = fakeCs(() => ({ ok: false, status: 409, error: 'market_closed' }));
    const sc = S.marketScratch(cs);
    const ctx = await paintLoop(120000, (c) => S.readNamed(c, cs, sc, ['practice_bow']));
    ok('RW-CLOSED', cs.calls <= 2, 'a closed market read ' + cs.calls + ' times in 2 minutes of repaints');
    const before = cs.calls;
    S.endWaits(sc);
    await S.readNamed(ctx, cs, sc, ['practice_bow']);
    ok('RW-CLOSED', cs.calls === before + 1, 'Refresh reads again at once');
  }

  { /* RW-LIMIT */
    const flood = fakeCs(() => ({ ok: false, status: 429, error: 'rate_limited' }));
    const fsc = S.marketScratch(flood);
    await paintLoop(120000, (c) => S.readNamed(c, flood, fsc, ['practice_bow']));
    ok('RW-LIMIT', flood.calls <= 12, 'a rate-limited read asked ' + flood.calls + ' times in 2 minutes');
    const hits = [];
    const cs = fakeCs((verb) => {
      while (hits.length && now - hits[0] > 10000) hits.shift();
      hits.push(now);
      if (hits.length > 10) return { ok: false, status: 429, error: 'rate_limited' };
      if (verb === 'market_mine') return { ok: true, body: { rules: RULES, listings: [], history: [], today: {} } };
      return { ok: true, body: { rules: RULES, items: [] } };
    });
    const sc = S.marketScratch(cs);
    await paintLoop(120000, (c) => { S.readMine(c, cs, sc); S.readNamed(c, cs, sc, ['practice_bow']); });
    ok('RW-LIMIT', !!sc.rules && !!sc.mine, 'the rules and the listings arrived');
    ok('RW-LIMIT', S.formOff(sc) === false, 'the fields take input once the market answered');
    ok('RW-LIMIT', S.formOff({ ...sc, closed: true }) === true, 'trading off keeps the fields off');
    ok('RW-LIMIT', S.formOff({ ...sc, rules: null }) === true, 'no rules read keeps the fields off');
  }

  { /* RW-OPEN (play-through fin2 6): the window's opening read asks the account's own first; a closed market is never asked, an open one is */
    for (const enabled of [false, true]) {
      const verbs = [];
      const cs = fakeCs((verb) => {
        verbs.push(verb);
        if (verb === 'market_mine') return { ok: true, body: { rules: Object.assign({}, RULES, { enabled }), listings: [], history: [], today: {} } };
        return enabled ? { ok: true, body: { rules: RULES, items: [] } } : { ok: false, status: 409, error: 'market_closed' };
      });
      const sc = S.marketScratch(cs), ctx = { refresh() {}, account: {} };
      for (let i = 0; i < 3; i++) { sc.fresh = true; S.patchReads(ctx, cs, sc, null); for (let k = 0; k < 20; k++) await Promise.resolve(); await new Promise((r) => setImmediate(r)); now += 400000; }
      const browse = verbs.filter((v) => v === 'market_browse').length;
      ok('RW-OPEN', enabled ? browse === 3 : browse === 0, (enabled ? 'an open' : 'a closed') + ' market was asked for its listings ' + browse + ' times in 3 openings (' + verbs.join(', ') + ')');
    }
  }

  { /* RW-ITEM */
    const cs = fakeCs(() => ({ ok: false, status: 409, error: 'busy' }));
    const sc = S.marketScratch(cs);
    sc.pick = 'practice_bow';
    await paintLoop(120000, (c) => S.readItem(c, cs, sc, 'practice_bow'));
    ok('RW-ITEM', cs.calls <= 12, 'a refused item page read ' + cs.calls + ' times in 2 minutes');
  }

  { /* RW-NONE */
    const cs = fakeCs(() => ({ ok: true, body: { rules: RULES, items: [] } }));
    const sc = S.marketScratch(cs);
    await paintLoop(120000, (c) => S.readNamed(c, cs, sc, ['left_the_game']));
    ok('RW-NONE', cs.calls >= 1 && cs.calls <= 3, 'an item the server says nothing of was read ' + cs.calls + ' times in 2 minutes of repaints');
  }
  return fails;
}

const MUTANTS = [
  ['no wait at all', '  if (w && Date.now() < w.until) return;\n', ''],
  ['a closed market backs off like any refusal', "bad.error === 'market_closed' ? CLOSED_WAIT_MS : ", ''],
  ['the back-off never grows', 'w ? w.step * 2 : RETRY_MS', 'RETRY_MS / 20'],
  ['Refresh keeps the waits', 'export function endWaits(sc) { sc.wait.clear(); }', 'export function endWaits(sc) { }'],
  ['an unanswered item is asked for again', 'for (const id of part) sc.knownAt.set(id, when);', ''],
  ['the fields ignore the rules', '!!(sc.pending || !sc.rules || ', '!!(sc.pending || '],
  ['the opening asks a closed market', "mine.then(() => (sc.closed ? undefined : readOpen(ctx, cs, sc)))", 'readOpen(ctx, cs, sc)'],
];

if (process.argv.includes('--mutate')) {
  const counts = { caught: 0, harness: 0, escaped: 0 };
  const control = await judge(() => runTests(ROOT));
  if (control.kind !== 'escaped') { console.log('✗ clean control is red: ' + (control.why || control.line)); process.exit(2); }
  for (const [name, from, to] of MUTANTS) {
    const tmp = mkdtempSync(join(tmpdir(), 'rw-'));
    try {
      cpSync(join(ROOT, 'src'), join(tmp, 'src'), { recursive: true });
      const f = join(tmp, STATE), src = readFileSync(f, 'utf8');
      if (!src.includes(from)) { console.log('  ✗ ' + name + ' — HARNESS, mutant anchor gone'); counts.harness++; continue; }
      const planted = src.replace(from, to);
      writeFileSync(f, planted);
      console.log(report(name, await judgePlanted({ [STATE]: planted }, () => runTests(tmp)), counts));
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  console.log(counts.caught + '/' + MUTANTS.length + ' caught by a named rule');
  process.exit(exitOf(counts));
}

const fails = await runTests(ROOT);
for (const f of fails) console.log('✗ ' + f);
console.log(fails.length ? fails.length + ' failed' : '✓ market-read-wait: RW-CLOSED, RW-LIMIT, RW-ITEM, RW-OPEN, RW-NONE');
process.exit(fails.length ? 1 : 0);
