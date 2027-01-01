#!/usr/bin/env node
// tests/ended-files.mjs — A FILE A NEWER ONE HAS REPLACED IS NEVER APPLIED AGAIN (tools/lib/ended-files.mjs).
//
//   node tests/ended-files.mjs            the rules, on the real apply tool against a stand-in for live (< 5 s, no network, no token)
//   node tests/ended-files.mjs --mutate   each planted fault turns its rule red
//
//   END-1 REFUSED        once the newer file is live (its function stands as it writes it, or its note says APPLIED), each file it ends
//                        is refused and NOTHING is sent to live but the question
//   END-2 NOT BEFORE     before that, in the same sitting, each applies as ever; so do the newer file itself and any other
//   END-3 IT IS SAID     every "ends" in the notes names files of the chain that come before it and that write a function it writes, and a
//                        note keeps its "ends" when it is flipped to APPLIED
//
// mutant-anchors: tools/apply-migration.mjs tools/lib/ended-files.mjs tools/lib/apply-order.mjs
// ci-step: db-replay-14 | A replaced server file is never applied again
// ci-run: node tests/ended-files.mjs
// ci-run: node tools/mutant-gate.mjs node tests/ended-files.mjs --mutate
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { ROOT, runPureGuard } from './_pure-guard.mjs';

const MIG = 'supabase/migrations', NOTES = 'supabase/migration-notes';
const OLD = ['3592-account-quests.sql', '3642-work-quests.sql', '3692-quests-for-all.sql'], NEW = '3990-quests-lighter.sql', OTHER = '3603-first-return.sql';

/* Live's stand-in: answers a read with the bodies planted for it, writes down every request that is not a read. */
const LIVE = `import { appendFileSync, readFileSync } from 'node:fs';
globalThis.fetch = async (url, o) => {
  const b = JSON.parse(o.body), log = process.env.END_LOG;
  if (!b.read_only) appendFileSync(log, 'SENT ' + b.query.length + '\\n');
  const bodies = JSON.parse(readFileSync(process.env.END_LIVE, 'utf8'));
  const text = /p\\.prosrc from/.test(b.query) && b.read_only ? JSON.stringify(Object.entries(bodies).map(([proname, prosrc]) => ({ proname, prosrc }))) : b.read_only ? '[{"snap":[]}]' : '[]';
  return { ok: true, status: 200, text: async () => text };
};
`;

async function pure(base) {
  const fails = [], tmp = mkdtempSync(join(tmpdir(), 'hr-ended-'));
  try {
    const { writtenBodies } = await import(pathToFileURL(join(base, 'tools/lib/ended-files.mjs')).href);
    const { readTree, deriveApplyOrder, markApplied, readSidecar } = await import(pathToFileURL(join(base, 'tools/lib/apply-order.mjs')).href);
    const sqlOf = (f) => readFileSync(join(ROOT, MIG, f), 'utf8');

    // the tool in a tree of its own, with a home of its own (a made-up token)
    cpSync(join(base, 'tools'), join(tmp, 'tools'), { recursive: true });
    for (const d of [MIG, NOTES, 'home']) mkdirSync(join(tmp, d), { recursive: true });
    for (const f of [...OLD, NEW, OTHER]) { cpSync(join(ROOT, MIG, f), join(tmp, MIG, f)); cpSync(join(ROOT, NOTES, f + '.json'), join(tmp, NOTES, f + '.json')); }
    /* in this tree the newer file is not live yet, whatever its real note says by now (3990 was applied on 2027-01-01) */
    writeFileSync(join(tmp, NOTES, NEW + '.json'), JSON.stringify({ ...readSidecar(tmp, NEW), note: 'STAGED' }, null, 1) + '\n');
    writeFileSync(join(tmp, 'home/.supabase-token'), 'made-up'); writeFileSync(join(tmp, 'live.mjs'), LIVE);
    let n = 0;
    const apply = (file, bodies) => new Promise((done) => {
      const id = ++n, log = join(tmp, `log${id}`), live = join(tmp, `live${id}.json`);
      writeFileSync(log, ''); writeFileSync(live, JSON.stringify(bodies));
      execFile(process.execPath, ['--import', pathToFileURL(join(tmp, 'live.mjs')).href, join(tmp, 'tools/apply-migration.mjs'), file],
        { env: { ...process.env, HOME: join(tmp, 'home'), USERPROFILE: join(tmp, 'home'), END_LOG: log, END_LIVE: live } },
        (e, out, err) => done({ code: e ? Number(e.code) || 1 : 0, sent: readFileSync(log, 'utf8').includes('SENT'), says: String(err).trim() }));
    });
    const newer = Object.fromEntries(writtenBodies(sqlOf(NEW))), older = Object.fromEntries(writtenBodies(sqlOf(OLD[2])));
    if (Object.keys(newer).sort().join() !== 'hr_quest_fact,hr_quests_view') fails.push('END-1 CONTROL: ' + NEW + ' is read as writing ' + Object.keys(newer).join());

    // END-1: one of its functions is enough (a later file may have moved the other), whatever the line ends
    const [one] = Object.entries(newer);
    const ended = await Promise.all(OLD.map((f) => apply(f, newer)).concat(apply(OLD[0], { [one[0]]: one[1].replace(/\n/g, '\r\n') })));
    if (ended.some((r) => r.code !== 1 || r.sent || !r.says.includes(NEW))) fails.push('END-1 with the newer file live, the older ones went: ' + ended.map((r) => `exit ${r.code}${r.sent ? ', sent' : ''}`).join(' / '));
    // END-2
    const early = await Promise.all(OLD.map((f) => apply(f, older)).concat(apply(NEW, newer), apply(OTHER, newer), apply(OLD[0], {})));
    if (early.some((r) => r.code !== 0 || !r.sent)) fails.push('END-2 a file that may go was refused: ' + early.map((r) => `exit ${r.code} ${r.says.slice(0, 90)}`).join(' / '));
    // END-3, then END-1 by the note alone: both functions rewritten since by a later file
    if (!/^APPLIED/.test(readSidecar(tmp, NEW).note)) markApplied(tmp, NEW, 'a test');
    if (OLD.some((f) => !(readSidecar(tmp, NEW).ends || []).includes(f))) fails.push('END-3 a note loses its "ends" when it is flipped to APPLIED');
    else { const r = await apply(OLD[1], { hr_quest_fact: 'later', hr_quests_view: 'later' }); if (r.code !== 1 || r.sent) fails.push('END-1 with the newer file marked APPLIED, an older one went'); }
    const tree = readTree(ROOT), order = deriveApplyOrder(tree).manifest.order;
    let said = 0;
    for (const [by, note] of tree.sidecars) for (const f of note.ends || []) {
      said++;
      const at = order.indexOf(f), mine = writtenBodies(sqlOf(by));
      if (at < 0 || at >= order.indexOf(by)) fails.push(`END-3 ${by} ends ${f}, which is not a file before it`);
      else if (![...writtenBodies(sqlOf(f)).keys()].some((fn) => mine.has(fn))) fails.push(`END-3 ${by} ends ${f}, but writes none of its functions whole`);
    }
    if (said < OLD.length) fails.push('END-3 CONTROL: no note says what it ends');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  return fails;
}

const LIB = 'tools/lib/ended-files.mjs';
const MUTANTS = [
  ['the apply tool never asks (END-1)', 'tools/apply-migration.mjs', '    await refuseEnded();\n', ''],
  ['it asks and goes on (END-1)', 'tools/apply-migration.mjs', 'if (why) throw new Error(', 'if (why) console.log('],
  ['a body is not compared (END-1)', LIB, 'live.has(fn) && lf(live.get(fn)) === body', 'false'],
  ['both bodies must stand (END-1)', LIB, '    if (applied || same)', '    if (applied || (same && [...writtenBodies(sql)].every(([fn]) => live.has(fn))))'],
  ['a note marked APPLIED says nothing (END-1)', LIB, 'if (applied || same)', 'if (same)'],
  ['an older file is refused before the newer is live (END-2)', LIB, 'if (applied || same)', 'if (true)'],
  ['every file is refused (END-2)', LIB, 'n.ends.includes(file)', 'true'],
  ['a flip drops what a note ends (END-3)', 'tools/lib/apply-order.mjs', "'cuts', 'ends', 'note']", "'cuts', 'note']"],
];

runPureGuard({ mutate: process.argv.includes('--mutate') || process.argv.includes('--selftest'), guard: 'tests/ended-files.mjs', pure, mutants: MUTANTS, copy: ['tools'],
  green: 'a replaced server file is never applied again (END-1 to END-3)' }).then((code) => process.exit(code));
