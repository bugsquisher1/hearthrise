#!/usr/bin/env node
// tests/one-full-load.mjs — A PAGE NEVER ASKS FOR TWO FULL READS AT ONCE (src/session/one-load.js).
//
//   node tests/one-full-load.mjs            the rules (< 5 s, no browser)
//   node tests/one-full-load.mjs --mutate   each planted fault turns its rule red
//
// A full read is hr_load or hr_boot. The real page is held to the same by the smoke
// of tools/qa/local-world.mjs ("one full read at a time").
//   OL-1 FOUR HEROES      told of a change, re-read together, with a roster and the hidden page's round beside them: one at a time, each answered
//   OL-2 A FAILED READ    refused, thrown or lost: the next one still leaves, and each asker gets its own answer
//   OL-3 THE REST         no other ask waits for a full read, but the small ones a page sends as its lines come back: after every full one
//   OL-5 TOLD TOGETHER   four heroes whose push line dropped and came back, or who are nudged at once, are ONE hr_boot naming the heroes not watched,
//                        with no rebase of theirs; their frames wait for it. A line that keeps dropping falls back to each hero's own bounded read
//   OL-7 NEVER STUCK     a read that hangs keeps no hero's frames past three seconds, and a change pushed meanwhile is kept, and one that answers late never puts an older copy back
//   OL-8 TEN PRESSES      on the account's shared land are one read out and one owed, never one a press
//   OL-9 A PRESS         that changed several heroes waits for ONE read of them all, never one after another, and for that read; on a hidden page
//                        each still reads itself. Nothing in src/session/ asks several heroes to read by any other way
//   OL-6 SPREAD OUT      pages dropped in one instant ask for the line back over at least three seconds, and later the longer it is gone; a tab just shown again asks at once
//   OL-4 NO WAY AROUND    every full read in src/ is asked of an account's own link, and only the boot hands the bare link on
//
// mutant-anchors: src/session/quoted-ask.js src/session/party-intents.js src/session/one-load.js src/session/together.js src/net/push-line.js src/session/server.js src/session/account-session.js src/shell/desk-news.js
// ci-step: client-guards | A page asks for one full read at a time
// ci-run: node tests/one-full-load.mjs
// ci-run: node tools/mutant-gate.mjs node tests/one-full-load.mjs --mutate
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { runPureGuard } from './_pure-guard.mjs';
import { jsFiles } from './_sql-bodies.mjs';

const tick = (ms = 2) => new Promise((r) => setTimeout(r, ms));

/** A link that answers after a moment and counts what is out. */
function slow(answer) {
  const s = { out: 0, peak: 0, sent: [], rpc: async (name, args) => {
    const full = name === 'hr_load' || name === 'hr_boot';
    s.sent.push(name + (args && args.p_slot !== undefined ? args.p_slot : ''));
    if (full) s.peak = Math.max(s.peak, ++s.out);
    try { await tick(full ? 5 : 0); return answer ? answer(name, args) : { ok: true, status: 200, body: { ok: true, slot: args && args.p_slot } }; } finally { if (full) s.out--; }
  } };
  return s;
}

async function pure(base) {
  const fails = [], at = (f) => import(pathToFileURL(join(base, 'src', f)).href);
  const { AccountSession } = await at('session/account-session.js');
  const { oneLoadLink } = await at('session/one-load.js');

  { // OL-1
    const s = slow();
    const account = new AccountSession({ auth: { userId: () => '11111111-2222-3333-4444-555555555555' }, server: s, timers: { setTimer: setTimeout, clearTimer: clearTimeout } });
    const got = await Promise.all([0, 1, 2, 3].map((p_slot) => account.server.rpc('hr_load', { p_slot })).concat(account.server.rpc('hr_boot', { p_slots: [0, 1, 2, 3] }), account.admission()));
    if (s.peak !== 1) fails.push(`OL-1 ${s.peak} full reads were out at once`);
    if (s.sent.length !== 6 || [0, 1, 2, 3].some((i) => got[i].body.slot !== i)) fails.push(`OL-1 ${s.sent.length} of 6 reads were asked, or an asker got another's answer`);
  }
  { // OL-2
    const s = slow((name, args) => { if (args.p_slot === 0) throw new Error('gone'); return args.p_slot === 1 ? { ok: false, status: 0, error: 'network' } : { ok: true, status: 200, body: { ok: true } }; });
    const link = oneLoadLink(s);
    const got = await Promise.race([Promise.all([0, 1, 2].map((p_slot) => link.rpc('hr_load', { p_slot }).then((a) => (a.ok ? 'yes' : a.error), (e) => e.message))), tick(500).then(() => ['stuck'])]);
    if (got.join() !== 'gone,network,yes') fails.push('OL-2 after a failed read the askers got ' + got.join(', '));
    if ((await Promise.race([link.rpc('hr_load', { p_slot: 5 }), tick(500)]))?.ok !== true) fails.push('OL-2 a read asked later never left');
  }
  { // OL-2, one that hangs (its clock run fast)
    const was = globalThis.setTimeout; let ms = 0;
    globalThis.setTimeout = /** @type {any} */ ((fn, t, ...a) => was(fn, t >= 1000 ? (ms = t, 20) : t, ...a));
    const link = oneLoadLink({ rpc: (name, args) => (args.p_slot === 0 ? new Promise(() => {}) : Promise.resolve({ ok: true })) });
    link.rpc('hr_load', { p_slot: 0 });
    const r = await Promise.race([link.rpc('hr_load', { p_slot: 1 }).then(() => 'left'), tick(400).then(() => 'stuck')]);
    globalThis.setTimeout = was;
    if (r !== 'left' || ms > 8000) fails.push('OL-2 a read that hangs holds the next one' + (ms ? ' ' + ms + ' ms' : ' for ever'));
  }
  { // OL-2, the first of six hangs, and six slow ones: a clock run 40 times fast
    const was = globalThis.setTimeout, at = (ms) => new Promise((r) => was(r, ms / 40));
    globalThis.setTimeout = /** @type {any} */ ((fn, t, ...a) => was(fn, t / 40, ...a));
    for (const [what, ms, most] of [['the first of six reads hangs', (i) => (i ? 1000 : 30000), 2], ['six reads of three seconds each', () => 3000, 1]]) {
      let out = 0, peak = 0;
      const link = oneLoadLink({ rpc: async (name, a) => { peak = Math.max(peak, ++out); await at(ms(a.p_slot)); out--; return { ok: true }; } });
      await Promise.all([1, 2, 3, 4, 5].reduce((all, i) => all.concat(link.rpc('hr_load', { p_slot: i })), [link.rpc('hr_load', { p_slot: 0 })]));
      if (peak > most) fails.push(`OL-2 ${what}: ${peak} were out at once`);
    }
    globalThis.setTimeout = was;
  }
  { // OL-3
    const s = slow(), link = oneLoadLink(s);
    const load = link.rpc('hr_load', { p_slot: 0 });
    link.rpc('hr_load', { p_slot: 1 });
    await link.rpc('hr_social_poll', {});
    if (s.sent.slice(0, 2).join() !== 'hr_load0,hr_social_poll') fails.push('OL-3 a small ask waited: ' + s.sent.join(', '));
    await load; await tick(20);
    s.sent.length = 0;   // a page's lines come back behind a read that is out: the asks for a whole push go now, the small reads after the full ones
    const all = [link.rpc('hr_load', { p_slot: 0 }), link.rpc('hr_social_state', {}), link.rpc('hr_load', { p_slot: 1 }), link.rpc('hr_frame_rebase', { p_slot: 2 })];
    await Promise.all(all);
    if (s.sent.join() !== 'hr_load0,hr_frame_rebase2,hr_load1,hr_social_state') fails.push('OL-3 the asks left as ' + s.sent.join(', '));
  }
  { // OL-5
    const uid = '11111111-2222-3333-4444-555555555555', topics = new Map(), due = [];
    const hero = (slot, v) => ({ ok: true, slot, version: v, state: { gold: 1 }, name: 'H' + slot, hero_slots: [0, 1, 2, 3], account: { max_concurrent: 4 }, hunt: { session_id: 's' + slot, hunt_id: 'mill_cellar', ended: false } });
    let v = 1, clock = 0, real = true, unseeded = null;
    const s = slow((name, args) => ({ ok: true, status: 200, closed: false, body: name === 'hr_load' ? hero(args.p_slot, v) : name === 'hr_boot'
      ? { ok: true, now: new Date(0).toISOString(), hero_slots: [0, 1, 2, 3], account: { max_concurrent: 4 }, heroes: Object.fromEntries((args.p_roster ? [0, 1, 2, 3] : args.p_slots).map((x) => [x, hero(x, v)])), seeded: Object.fromEntries(args.p_slots.filter((x) => x !== unseeded).map((x) => [x, v])) } : { ok: true } }));
    const asked = []; const rpc = s.rpc; let hold = null; s.rpc = (n, a) => { asked.push([n, a]); return n === 'hr_boot' && hold ? hold.then(() => rpc(n, a)) : rpc(n, a); };
    s.accrue = async () => ({ ok: true, status: 200, closed: false, body: { ok: true, accrued: false, version: 1 } });
    const account = new AccountSession({ auth: { userId: () => uid, token: () => 'jwt' }, server: s,
      channel: (topic, onMessage, onStatus) => { topics.set(topic, { onMessage, onStatus }); return () => topics.delete(topic); },
      timers: { setTimer: (fn, ms) => { if (real) return setTimeout(fn, ms).unref(); due.push({ fn, ms }); return due.length; }, clearTimer: () => {}, now: () => clock } });
    for (const slot of [0, 1, 2, 3]) await Promise.race([account.open(slot), tick(1500)]);
    account.view(0); real = false;
    const lines = () => [0, 1, 2, 3].map((x) => topics.get('hr:' + uid + ':' + x));
    const run = async (ms) => { for (const d of due.splice(0)) if (d.ms <= ms) d.fn(); await tick(60); };
    if (lines().some((l) => !l) || account.characters().length !== 4) fails.push('OL-5 CONTROL: no push line of every hero: ' + account.characters().length + ' heroes, ' + Array.from(topics.keys()).join() + ', ' + asked.map(([n]) => n));
    else {
      for (const l of lines()) l.onStatus('SUBSCRIBED');
      await run(1e9); asked.length = 0; s.peak = 0; v = 2; clock = 1e6;
      const drop = async () => { for (const l of lines()) l.onStatus('OFFLINE'); for (const l of lines()) l.onStatus('SUBSCRIBED'); await tick(); };
      await drop();
      lines()[2].onMessage({ t: 'state', frame: 3, env: hero(2, 3) });
      if (account.character(2).record.version !== 1) fails.push('OL-5 a frame went in before the read it waits for');
      await run(1000);
      const boots = asked.filter(([n]) => n === 'hr_boot'), rebased = asked.filter(([n]) => n === 'hr_frame_rebase').map(([, a]) => a.p_slot);
      if (boots.length !== 1 || boots[0][1].p_slots.join() !== '1,2,3' || asked.some(([n]) => n === 'hr_load') || rebased.join() !== '0') fails.push('OL-5 a line back asked ' + asked.map(([n, a]) => n + ' ' + JSON.stringify(a.p_slots || a.p_slot)).join(', '));
      if ([1, 2, 3].map((x) => account.character(x).record.version).join() !== '2,3,2') fails.push('OL-5 the heroes hold ' + [1, 2, 3].map((x) => account.character(x).record.version).join() + ' after it');
      asked.length = 0; clock += 1e6; unseeded = 3;   // a frame was pushed while the line was down: the server won't make this read the base
      await drop(); await run(1000); unseeded = null;
      if (!asked.some(([n, a]) => n === 'hr_frame_rebase' && a.p_slot === 3)) fails.push('OL-5 a hero whose read is not its push base never asks for a whole frame: it keeps old numbers');
      asked.length = 0; clock += 1e6; unseeded = 3;
      await drop();
      lines()[3].onMessage({ t: 'delta', frame: 5, base: 4, env: hero(3, 5) });   // cut from a copy this page never had
      await run(1000); unseeded = null;
      if (asked.filter(([n]) => n === 'hr_load').map(([, x]) => x.p_slot).join() !== '3') fails.push('OL-7 a change held during a quick read, with no copy to build on, is lost');
      asked.length = 0; clock += 1000;
      await drop(); await run(1000);
      if (asked.some(([n]) => n === 'hr_boot')) fails.push('OL-5 a line that keeps dropping read the whole party each time');
      asked.length = 0; s.peak = 0; v = 4; clock += 1e6; due.length = 0;
      for (const l of lines().slice(1)) l.onMessage({ t: 'nudge' });
      await run(1000);
      const nudged = asked.map(([n]) => n).join();
      if (nudged !== 'hr_boot' || s.peak !== 1) fails.push('OL-5 three heroes nudged at once asked ' + nudged);
      // OL-7: a read that hangs. Three seconds on: the frames go in, and a whole one is asked for
      asked.length = 0; v = 5; clock += 1e6; due.length = 0; let free = () => {}; hold = new Promise((r) => { free = () => r(null); });
      await drop(); for (const d of due.splice(0)) if (d.ms <= 1000) d.fn();
      await tick();
      lines()[2].onMessage({ t: 'state', frame: 6, env: hero(2, 6) });
      lines()[1].onMessage({ t: 'delta', frame: 6, base: 5, env: { ...hero(1, 6), name: 'said once' } });   // cut from the copy that read is bringing
      lines()[3].onMessage({ t: 'delta', frame: 7, base: 6, env: hero(3, 7) }); await tick();                 // cut from a copy this page never gets
      for (const d of due.splice(0)) if (d.ms <= 3000) d.fn();
      await tick();
      if (account.character(2).record.version !== 6) fails.push('OL-7 a hero stands still for a read that hangs');
      if ([1, 2, 3].some((x) => !asked.some(([n, a]) => n === 'hr_frame_rebase' && a.p_slot === x))) fails.push('OL-7 the server is not asked for a whole frame while a read hangs');
      lines()[2].onMessage({ t: 'state', frame: 8, env: hero(2, 8) });
      if (account.character(2).record.version !== 8) fails.push('OL-7 after the wait a frame still waits');
      hold = null; asked.length = 0; free(); await tick(80);
      if (account.character(1).record.version !== 6) fails.push('OL-7 a change pushed while the read was slow is lost');
      if (asked.filter(([n]) => n === 'hr_load').map(([, a]) => a.p_slot).join() !== '3') fails.push('OL-7 after a slow read the heroes read again are ' + asked.filter(([n]) => n === 'hr_load').map(([, a]) => a.p_slot).join() + ', not the one whose change had no copy to build on');
      if (account.character(2).record.version !== 8) fails.push('OL-7 a late answer took a hero back');
      // another read lands while the boot is out, at the same version: the boot's copy may be the older one
      await run(1000); asked.length = 0; v = 9; clock += 1e6; due.length = 0; hold = new Promise((r) => { free = () => r(null); });
      await drop(); await run(1000);
      const own = account.character(1); own._take({ ...hero(1, 9), look: 'new' }, 'load');
      hold = null; asked.length = 0; free(); await tick(80);
      if (!asked.some(([n, a]) => n === 'hr_load' && a.p_slot === 1)) fails.push('OL-7 a late answer went over a newer one');
      // each hero's own read is in the line ahead of the boot: the boot is newer, and nobody is read again
      await run(1000); asked.length = 0; v = 10; clock += 1e6; due.length = 0;
      for (const x of [1, 2, 3]) account.character(x).load();
      await drop(); await run(1000); await tick(80);
      const loads = asked.filter(([n]) => n === 'hr_load').length;
      if (loads !== 3) fails.push('OL-7 a read that landed before the boot left had its hero read again: ' + loads + ' of 3 reads');
      // OL-8: ten presses on the account's land, the first read slow
      await run(1000); asked.length = 0; v = 11; clock += 1e6; due.length = 0; hold = new Promise((r) => { free = () => r(null); });
      for (let i = 0; i < 10; i++) { account._sharedChanged('farm', 0); if (i % 3 === 2) await run(1000); }
      await run(1000); v = 12;
      const before = asked.filter(([n]) => /load|boot/.test(n)).length;
      hold = null; free(); await tick(80); await run(1000); await tick(80);
      const after = asked.filter(([n]) => /load|boot/.test(n)).length;
      if (before !== 1 || after !== 2) fails.push(`OL-8 ten presses asked ${before} reads at once and ${after} in all, not one and one more`);
      if ([1, 2, 3].some((x) => account.character(x).record.version !== 12)) fails.push('OL-8 the last press is not shown');
      // OL-7, a tab back from sleep: the same limit on the read it waits for
      await run(1000); account._setAway(true); await tick(); asked.length = 0; v = 13; clock += 1e6; due.length = 0; hold = new Promise((r) => { free = () => r(null); });
      account._setAway(false); await tick();
      for (const l of lines()) l.onStatus('OFFLINE');   // the line died in its sleep, told as it wakes
      await tick();
      if (asked.some(([n]) => /load|boot/.test(n))) fails.push('OL-7 back from sleep on a dead line it asked ' + asked.map(([n]) => n) + ' before the line was back');
      for (const l of lines()) l.onStatus('SUBSCRIBED');
      await tick();
      if (!asked.some(([n]) => n === 'hr_boot')) fails.push('OL-7 CONTROL: the tab came back asking ' + asked.map(([n]) => n));
      lines()[2].onMessage({ t: 'state', frame: 14, env: hero(2, 14) });
      for (const d of due.splice(0)) if (d.ms <= 3000) d.fn();
      await tick();
      if (account.character(2).record.version !== 14) fails.push('OL-7 back from sleep, a hero stands still for a read that hangs');
      hold = null; free(); await tick(80);
      if ([1, 2, 3].some((x) => account.character(x)._lost)) fails.push('OL-7 a line back in time after a sleep still counts as lost');
      if ([1, 2, 3].map((x) => account.character(x).record.version).join() !== '13,14,13') fails.push('OL-7 back from sleep the heroes hold ' + [1, 2, 3].map((x) => account.character(x).record.version).join());
      // the line does not come back in time: one read of them all
      await run(1000); account._setAway(true); await tick(); asked.length = 0; v = 15; clock += 1e6; due.length = 0;
      account._setAway(false); await tick(); for (const l of lines()) l.onStatus('OFFLINE'); await run(3000); await tick(60);
      const got = asked.filter(([n]) => /load|boot/.test(n)).map(([n]) => n).join();
      if (got !== 'hr_boot' || [1, 2, 3].some((x) => account.character(x).record.version !== 15)) fails.push('OL-5 back from sleep with no line the page asked ' + got);
      // ...and when the line comes at last, what changed since that read is read
      asked.length = 0; v = 16; clock += 1e6;
      for (const l of lines()) l.onStatus('SUBSCRIBED');
      await run(1000); await tick(60);
      if ([1, 2, 3].some((x) => account.character(x).record.version !== 16)) fails.push('OL-7 the line came back late after a sleep: the heroes hold ' + [1, 2, 3].map((x) => account.character(x).record.version).join() + ', asked ' + asked.map(([n]) => n));
      // OL-9: a press that changed the other heroes, then every hero, then on a hidden page
      const { rereadOthers, rereadAll } = await at('session/quoted-ask.js'), asks = () => asked.filter(([n]) => /load|boot/.test(n)).map(([n, a]) => n + (a.p_slots || [a.p_slot]).join('')).sort().join();
      const held = () => [0, 1, 2, 3].map((x) => account.character(x).record.version).join();
      await run(1000); asked.length = 0; v = 20; clock += 1e6; due.length = 0;
      await rereadOthers(account, account.character(0));
      if (asks() !== 'hr_boot123' || !held().endsWith('20,20,20')) fails.push('OL-9 a press that changed the other three asked ' + asks() + ' and ended with them at ' + held());
      asked.length = 0; v = 21;
      await rereadAll(account.characters());
      if (asks() !== 'hr_boot123,hr_load0' || held() !== '21,21,21,21') fails.push('OL-9 a press that changed all four asked ' + asks() + ' and ended with them at ' + held());
      asked.length = 0; v = 22;
      await rereadAll([account.character(0), account.character(1)]);
      if (asks() !== 'hr_load0,hr_load1' || !held().startsWith('22,22')) fails.push('OL-9 the watched hunter and one more asked ' + asks() + ' and ended at ' + held());
      /* hidden while that read is out: gear changed and back into the hunt named only the hero that had left (check E, 2026-12-31) */
      asked.length = 0; v = 23; hold = new Promise((r) => { free = () => r(null); });
      const press = rereadAll([1, 2, 3].map((x) => account.character(x))); await tick();
      account._setAway(true); await tick(); hold = null; free(); await press;
      if (!held().endsWith('23,23,23')) fails.push('OL-9 the page was hidden during the read: the press ended with its heroes at ' + held());
      asked.length = 0; v = 24;
      await rereadAll(account.characters());
      if (held() !== '24,24,24,24') fails.push('OL-9 on a hidden page the heroes a press waits for are at ' + held());
    }
  }
  { // OL-6  (the spread lives in push-line.js's keepLine, not a createClient option)
    const { keepLine } = await at('net/push-line.js');
    const shown = [], had = Object.getOwnPropertyDescriptor(globalThis, 'document');
    Object.defineProperty(globalThis, 'document', { configurable: true, value: { hidden: false, addEventListener: (n, fn) => { if (n === 'visibilitychange') shown.push(fn); } } });
    const socket = { connect: () => {}, reconnectTimer: {}, rejoinAfterMs: null };
    keepLine({ realtime: { socketAdapter: { socket }, accessTokenValue: 'k' }, auth: { getSession: async () => ({ data: { session: null } }) } });
    const wait = socket.reconnectTimer.timerCalc, many = (n) => Array.from({ length: 200 }, () => (wait ? wait(n) : 0)), span = (a) => Math.max(...a) - Math.min(...a);
    if (span(many(1)) < 3000 || Math.min(...many(1)) < 500 || Math.max(...many(1)) > 6000 || Math.min(...many(5)) < 8000) fails.push('OL-6 the first tries come back within ' + Math.round(span(many(1))) + ' ms of each other');
    // a tab back from sleep finds its line dead: its player is looking, and nobody else came back in that instant
    /** @type {any} */ (globalThis.document).hidden = true; for (const fn of shown) fn();
    if (Math.min(...many(1)) < 500) fails.push('OL-6 a page being hidden is taken for one shown');
    /** @type {any} */ (globalThis.document).hidden = false; for (const fn of shown) fn();
    if (Math.max(...many(1)) > 500) fails.push('OL-6 a tab back from sleep waits ' + Math.round(Math.max(...many(1))) + ' ms for its line');
    if (Math.min(...many(2)) < 900 || Math.max(...many(4)) > 1500) fails.push('OL-6 a tab back from sleep, its network slow to wake, asks again after ' + Math.round(Math.min(...many(2))) + ' to ' + Math.round(Math.max(...many(4))) + ' ms, not about a second');
    const real = performance.now; performance.now = () => real.call(performance) + 11000;
    if (span(many(1)) < 3000) fails.push('OL-6 a tab shown long ago comes back with the crowd in one instant');
    performance.now = real;
    if (had) Object.defineProperty(globalThis, 'document', had); else delete (/** @type {any} */ (globalThis)).document;
  }
  // OL-4, OL-9
  for (const f of jsFiles(join(base, 'src'))) {
    if (/[\\/](vendor|data)[\\/]/.test(f)) continue;
    const text = readFileSync(f, 'utf8'), rel = f.slice(base.length + 1).replace(/\\/g, '/');
    for (const m of text.matchAll(/([\w.$]+)\.rpc\(\s*['"]hr_(load|boot)['"]/g)) {
      const own = /^(this|account|ctx\.account)\.(_)?server$/.test(m[1]) || new RegExp(`\\b${m[1]} = [^;]*account\\.server\\b`).test(text);
      if (!own) fails.push(`OL-4 ${rel} asks hr_${m[2]} of ${m[1]}, which is not an account's own link`);
    }
    if (rel.startsWith('src/session/') && rel !== 'src/session/quoted-ask.js' && /\.map\(\((\w+)\) => [^\n]*\b\1\.load\(\)/.test(text)) fails.push('OL-9 ' + rel + ' reads several heroes one by one, not through rereadAll');
    if (/createServerLink\(/.test(text) && !['src/app/boot.js', 'src/session/server.js', 'src/session/account-session.js'].includes(rel)) fails.push(`OL-4 ${rel} makes a server link of its own`);
  }
  return fails;
}

const MUTANTS = [
  ['the account keeps the bare link (OL-1)', 'src/session/account-session.js', 'this.server = oneLoadLink(behindWall(o.server));', 'this.server = behindWall(o.server);'],
  ['the Game Master\'s wall stands outside the line (OL-7)', 'src/session/account-session.js', 'this.server = oneLoadLink(behindWall(o.server));', 'this.server = behindWall(oneLoadLink(o.server));'],
  ['the start read leaves the line (OL-1)', 'src/session/one-load.js', "['hr_load', 'hr_boot']", "['hr_load']"],
  ['a read waits for nobody (OL-1)', 'src/session/one-load.js', 'if (out || !line.length) return;', 'if (!line.length) return;'],
  ['one that hangs lets the whole line go (OL-2)', 'src/session/one-load.js', '{ out = false; next(); }', '{ do { out = false; next(); } while (line.length); }'],
  ['a failed read stops the line (OL-2)', 'src/session/one-load.js', 'p.then(end, end)', 'p.then(end, () => {})'],
  ['every ask joins the line (OL-3)', 'src/session/one-load.js', 'if (!FULL_READS.includes(name) && !JOIN_READS.includes(name)) return server.rpc(name, args, opt);', ''],
  ['a line back is each hero\'s own read again (OL-5)', 'src/session/account-session.js', 'cs.onRejoin = (c) => this._together.rejoined(c);', ''],
  ['the watched hunter is held with them (OL-5)', 'src/session/together.js', 'cs._viewed && cs._huntOpen()', 'false'],
  ['a read that hangs holds the line (OL-2)', 'src/session/one-load.js', 'setTimeout(go, STUCK_MS)', '0'],
  ['a read that is no push base is trusted as one (OL-5)', 'src/session/together.js', '(late || (back && !seeded)) && live(cs)', 'false'],
  ['frames go in before the read (OL-5)', 'src/session/together.js', '    holdFrames(cs);   // a change', '    // a change'],
  ['every drop reads the whole party (OL-5)', 'src/session/together.js', 'o.now() - lastBack < SESSION_CONFIG.resyncMaxMs', 'false'],
  ['a hero stands still for a read that hangs (OL-7)', 'src/session/together.js', 'if (!cs._away) thawFrames(cs);', ';'],
  ['a change pushed during a read that hangs is lost (OL-7)', 'src/session/join-read.js', 'if (cs._kept.length < HELD_MAX) cs._kept.push(msg); ', ''],
  ['frames are held as long as a read may hang (OL-7)', 'src/session/config.js', 'heldMs: 2500', 'heldMs: 8000'],
  ['a change with no copy to build on is never read (OL-7)', 'src/session/together.js', 'cs.record.version < waits', 'false'],
  ['every hero is read again after a slow read (OL-7)', 'src/session/together.js', 'cs.record.version < waits', 'true'],
  ['the ask for a whole push waits behind the reads (OL-3)', 'src/session/one-load.js', "['hr_social_state'", "['hr_frame_rebase', 'hr_social_state'"],
  ['a small read goes before a hero\'s (OL-3)', 'src/session/one-load.js', 'Math.max(0, line.findIndex((x) => x.full))', '0'],
  ['each press reads the party at once (OL-8)', 'src/session/account-session.js', 'this._together.soon(', 'this._together.ask('],
  ['presses are read while a read is out (OL-8)', 'src/session/together.js', 'if (!out && owed.size) pay();', 'if (owed.size) pay();'],
  ['the last press is never read (OL-8)', 'src/session/together.js', 'if (owed.size) o.setTimer(pay, SESSION_CONFIG.nudgeMs); else out = false;', 'owed.clear(); out = false;'],
  ['a late answer goes over a newer one (OL-7)', 'src/session/together.js', 'cs.record !== had[i] && ', 'false && '],
  ['a read that landed before it left counts as newer (OL-7)', 'src/session/one-load.js', 'if (opt && opt.leaving) opt.leaving();', ''],
  ['nudged heroes read one by one (OL-5)', 'src/session/account-session.js', 'this._together.ask(told);', 'for (const cs of told) cs.load();'],
  ['every page comes back in the same second (OL-6)', 'src/net/push-line.js', ' + Math.round(Math.random() * 4000)', ''],
  ['a tab back from sleep waits with the crowd (OL-6)', 'src/net/push-line.js', 'performance.now() - shownAt < 10000', 'false'],
  ['a tab back from sleep hammers the line (OL-6)', 'src/net/push-line.js', '(n === 1 ? 100 : 1000)', '100'],
  ['a tab once shown never spreads out again (OL-6)', 'src/net/push-line.js', 'performance.now() - shownAt < 10000', 'shownAt > 0'],
  ['a line that died in its sleep is each hero\'s own read (OL-7)', 'src/session/join-read.js', "  if (st === 'OFFLINE') { cs._lost = true; return true; }", '  '],
  ['a line back late after a sleep reads nobody (OL-7)', 'src/session/join-read.js', '{ cs._lost = true; return true; }', 'return true;'],
  ['a line back in time stays marked lost (OL-7)', 'src/session/join-read.js', 'cs._attempt = 0; cs._lost = false; cs._joinLanded', 'cs._attempt = 0; cs._joinLanded'],
  ['a change held during a quick read is lost (OL-7)', 'src/session/together.js', 'if (!crossed && ans', 'if (late && !crossed && ans'],
  ['back with no line each hero reads itself (OL-5)', 'src/session/page-away.js', 'backAlone(cs, (x) => alone.push(x))', 'backAlone(cs)'],
  ['a press waits for each hero in turn (OL-9)', 'src/session/account-session.js', 'cs.readAll = (list) => this._together.ask(list);', ''],
  ['a press does not wait for its read (OL-9)', 'src/session/together.js', 'ask: (list) => read(', 'ask: (list) => void read('],
  ['the watched hunter is not waited for (OL-9)', 'src/session/together.js', 'if (!heroes.length) { await Promise.all(more); return; }', 'if (!heroes.length) return;'],
  ['a hidden page reads nobody (OL-9)', 'src/session/quoted-ask.js', " && !o._away", ''],
  ['a page hidden during the read ends the press early (OL-9)', 'src/session/together.js', 'if (pressed) more.push(cs.load());', ''],
  ['a purchase reads them its own way (OL-9)', 'src/session/party-intents.js', 'await rereadAll(peers);', 'await Promise.all(peers.map((o) => o.load()));'],
  ['a window asks a link of its own (OL-4)', 'src/shell/desk-news.js', 'server = ctx.account && ctx.account.server', 'server = globalThis.rawLink'],
];

runPureGuard({ mutate: process.argv.includes('--mutate') || process.argv.includes('--selftest'), guard: 'tests/one-full-load.mjs', pure, mutants: MUTANTS,
  green: 'a page has one full read out at a time (OL-1 to OL-9)' }).then((code) => process.exit(code));
