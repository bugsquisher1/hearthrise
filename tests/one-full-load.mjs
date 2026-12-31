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
//   OL-3 THE REST         no other ask waits for a full read
//   OL-5 TOLD TOGETHER   four heroes whose push line dropped and came back, or who are nudged at once, are ONE hr_boot naming the heroes not watched,
//                        with no rebase of theirs; their frames wait for it. A line that keeps dropping falls back to each hero's own bounded read
//   OL-6 SPREAD OUT      pages dropped in one instant ask for the line back over at least three seconds, and later the longer it is gone
//   OL-4 NO WAY AROUND    every full read in src/ is asked of an account's own link, and only the boot hands the bare link on
//
// mutant-anchors: src/session/one-load.js src/session/together.js src/net/supabase-bootstrap.js src/session/account-session.js src/shell/desk-news.js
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
  { // OL-3
    const s = slow(), link = oneLoadLink(s);
    const load = link.rpc('hr_load', { p_slot: 0 });
    link.rpc('hr_load', { p_slot: 1 });
    await link.rpc('hr_social_poll', {});
    if (s.sent.join() !== 'hr_load0,hr_social_poll') fails.push('OL-3 a small ask waited: ' + s.sent.join(', '));
    await load; await tick(20);
  }
  { // OL-5
    const uid = '11111111-2222-3333-4444-555555555555', topics = new Map(), due = [];
    const hero = (slot, v) => ({ ok: true, slot, version: v, state: { gold: 1 }, name: 'H' + slot, hero_slots: [0, 1, 2, 3], account: { max_concurrent: 4 }, hunt: { session_id: 's' + slot, hunt_id: 'mill_cellar', ended: false } });
    let v = 1, clock = 0, real = true, unseeded = null;
    const s = slow((name, args) => ({ ok: true, status: 200, closed: false, body: name === 'hr_load' ? hero(args.p_slot, v) : name === 'hr_boot'
      ? { ok: true, now: new Date(0).toISOString(), hero_slots: [0, 1, 2, 3], account: { max_concurrent: 4 }, heroes: Object.fromEntries((args.p_roster ? [0, 1, 2, 3] : args.p_slots).map((x) => [x, hero(x, v)])), seeded: Object.fromEntries(args.p_slots.filter((x) => x !== unseeded).map((x) => [x, v])) } : { ok: true } }));
    const asked = []; const rpc = s.rpc; s.rpc = (n, a) => { asked.push([n, a]); return rpc(n, a); };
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
      asked.length = 0; clock += 1000;
      await drop(); await run(1000);
      if (asked.some(([n]) => n === 'hr_boot')) fails.push('OL-5 a line that keeps dropping read the whole party each time');
      asked.length = 0; s.peak = 0; v = 4; clock += 1e6; due.length = 0;
      for (const l of lines().slice(1)) l.onMessage({ t: 'nudge' });
      await run(1000);
      if (asked.length !== 1 || asked[0][0] !== 'hr_boot' || s.peak !== 1) fails.push('OL-5 three heroes nudged at once asked ' + asked.map(([n]) => n).join(', '));
    }
  }
  { // OL-6
    const { createSupabaseClient } = await at('net/supabase-bootstrap.js');
    let got = null;
    createSupabaseClient({ createClient: (u, k, o) => { got = o; return {}; } }, { get: () => null, set() {}, remove() {} }, 'k', null);
    const wait = got && got.realtime && got.realtime.reconnectAfterMs, many = (n) => Array.from({ length: 200 }, () => (wait ? wait(n) : 0)), span = (a) => Math.max(...a) - Math.min(...a);
    if (span(many(1)) < 3000 || Math.min(...many(1)) < 500 || Math.max(...many(1)) > 6000 || Math.min(...many(5)) < 8000) fails.push('OL-6 the first tries come back within ' + Math.round(span(many(1))) + ' ms of each other');
  }
  // OL-4
  for (const f of jsFiles(join(base, 'src'))) {
    if (/[\\/](vendor|data)[\\/]/.test(f)) continue;
    const text = readFileSync(f, 'utf8'), rel = f.slice(base.length + 1).replace(/\\/g, '/');
    for (const m of text.matchAll(/([\w.$]+)\.rpc\(\s*['"]hr_(load|boot)['"]/g)) {
      const own = /^(this|account|ctx\.account)\.(_)?server$/.test(m[1]) || new RegExp(`\\b${m[1]} = [^;]*account\\.server\\b`).test(text);
      if (!own) fails.push(`OL-4 ${rel} asks hr_${m[2]} of ${m[1]}, which is not an account's own link`);
    }
    if (/createServerLink\(/.test(text) && !['src/app/boot.js', 'src/session/server.js', 'src/session/account-session.js'].includes(rel)) fails.push(`OL-4 ${rel} makes a server link of its own`);
  }
  return fails;
}

const MUTANTS = [
  ['the account keeps the bare link (OL-1)', 'src/session/account-session.js', 'this.server = oneLoadLink(o.server);', 'this.server = o.server;'],
  ['the start read leaves the line (OL-1)', 'src/session/one-load.js', "['hr_load', 'hr_boot']", "['hr_load']"],
  ['a read waits for nobody (OL-1)', 'src/session/one-load.js', 'last ? over(last).then(ask) : ', ''],
  ['a failed read stops the line (OL-2)', 'src/session/one-load.js', 'p.then(end, end)', 'p.then(end, () => {})'],
  ['every ask joins the line (OL-3)', 'src/session/one-load.js', 'if (!FULL_READS.includes(name) && !JOIN_READS.includes(name)) return server.rpc(name, args, opt);', ''],
  ['a line back is each hero\'s own read again (OL-5)', 'src/session/account-session.js', 'cs.onRejoin = (c) => this._together.rejoined(c);', ''],
  ['the watched hunter is held with them (OL-5)', 'src/session/together.js', 'cs._viewed && cs._huntOpen()', 'false'],
  ['a read that hangs holds the line (OL-2)', 'src/session/one-load.js', 'setTimeout(go, STUCK_MS)', '0'],
  ['a read that is no push base is trusted as one (OL-5)', 'src/session/together.js', 'if (back && !seeded && live(cs)) cs._rebase();', ''],
  ['frames go in before the read (OL-5)', 'src/session/together.js', '    holdFrames(cs);   // a change', '    // a change'],
  ['every drop reads the whole party (OL-5)', 'src/session/together.js', 'o.now() - lastBack < SESSION_CONFIG.resyncMaxMs', 'false'],
  ['nudged heroes read one by one (OL-5)', 'src/session/account-session.js', 'this._together.ask(told);', 'for (const cs of told) cs.load();'],
  ['every page comes back in the same second (OL-6)', 'src/net/supabase-bootstrap.js', ' + Math.random() * 4000', ''],
  ['a window asks a link of its own (OL-4)', 'src/shell/desk-news.js', 'server = ctx.account && ctx.account.server', 'server = globalThis.rawLink'],
];

runPureGuard({ mutate: process.argv.includes('--mutate') || process.argv.includes('--selftest'), guard: 'tests/one-full-load.mjs', pure, mutants: MUTANTS,
  green: 'a page has one full read out at a time (OL-1 to OL-6)' }).then((code) => process.exit(code));
