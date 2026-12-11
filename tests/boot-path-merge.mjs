#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/boot-path-merge.mjs — TWO LANES THAT RAISE THE BOOT PATH'S CEILING MERGE CLEAN, AND THE MERGE STILL BITES (lane/boot-path-merge).
//
// The boot path's old ceilings file conflicted on nearly every lane merge in the week to 2026-12-10: each lane that grew the boot path
// a few hundred bytes appended its own absolute ceiling row at one tail, and the Coordinator re-ran --boot-path-raise by hand on every
// merged tree. THE MERGE RULE (tools/build-site.mjs) made the ceilings one move per line, summed, and merged by union. This plays it in
// a scratch git repository with the repository's own .gitattributes, its own tests/boot-path.baseline.jsonl and the tool's own writer:
//   MERGE-1  two branches that each raise, and a third that locks in a 43 KB cut (lane/boot-path-diet-2's merge), merge with git
//            merge, both ways round, with no conflict, and every line each side appended is in the result
//   MERGE-2  the merged ceiling holds the merged tree: the branches' growths summed and off by every error three real merges
//            measured (-7 to +4 bytes, THE MERGE RULE 3), from a base at its ceiling and from one at its last raise's room
//   MERGE-3  the merged ceiling still bites: 1 KB of growth no branch raised for is red (SITE-10)
// --selftest: each of these is red: the union line gone from .gitattributes (MERGE-1); the old shape, absolute rows in pretty JSON
// where the last row wins (MERGE-1); a raise with no room (MERGE-2); a room that swallows 1 KB (MERGE-3). The real shape is green.
// Exit 0 green · 1 red · 2 harness (git would not run).
// ════════════════════════════════════════════════════════════════════════
// ci-step: client-guards-5 | Boot path ceilings - two lanes' raises merge without a conflict, and the merged ceiling still bites
// ci-run: node tests/boot-path-merge.mjs
// ci-run: node tools/mutant-gate.mjs node tests/boot-path-merge.mjs --selftest
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { readMoves, ceilingsOf, nextMove, appendMove, bootPathProblems, BOOT_STAGES, BOOT_ROOM } from '../tools/build-site.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = 'tests/boot-path.baseline.jsonl';
const ATTRS = readFileSync(join(ROOT, '.gitattributes'), 'utf8');
const CEILINGS = readFileSync(join(ROOT, FILE), 'utf8');

/* What each branch grows the boot path by, in gzip bytes: lane A and lane B are the solid-props merge's two sides (385134b9c6), with a
   sign-in growth on B so both stages move; lane C is lane/boot-path-diet-2's cut (8fe8da0d56). */
const GROW = Object.freeze({ a: { town: 153 }, b: { 'sign-in': 300, town: 2034 }, c: { town: -43513 } });
/* The merged tree's error off the sum of its sides, measured by building the base, both sides and the merge of a68267d21d,
   e067adfe25 and 385134b9c6 (sign-in 0, +1, +4; town +4, -7, +4). */
const ERRORS = Object.freeze([-7, 0, 1, 4]);

/* THE SHAPES. `real` is the tool's own: its reader, its next move and its append. `old` is the file before 12-10, for the proof. */
const DIM_KEYS = Object.freeze(['modules', 'gzipBytes', 'files', 'rounds']);
const real = (room = BOOT_ROOM) => ({
  room,
  file: FILE,
  init: () => CEILINGS,
  ceilings: (text) => ceilingsOf(readMoves(text)),
  problems: (measured, text) => bootPathProblems(measured, readMoves(text)),
  move: (path, text, measured, how, why) => {
    const move = nextMove(readMoves(text), measured, how, room);
    return move ? appendMove(path, move, why, '2026-12-10') : null;
  },
});
const old = {
  room: { gzipBytes: 0 },
  file: 'tests/boot-path.baseline.json',
  init: () => JSON.stringify({ ceilings: Object.fromEntries(Object.entries(ceilingsOf(readMoves(CEILINGS))).map(([s, c]) => [s, [{ ...c, on: '2026-12-09', why: 'the ceiling as the old file held it' }]])) }, null, 2) + '\n',
  ceilings: (text) => Object.fromEntries(Object.entries(JSON.parse(text).ceilings).map(([s, rows]) => [s, Object.fromEntries(DIM_KEYS.map((k) => [k, rows[rows.length - 1][k]]))])),
  problems: (measured, text) => bootPathProblems(measured, readMoves(JSON.stringify({ id: '00000001', on: '2026-12-09', move: old.ceilings(text), why: 'the last rows, as the old reader took them' }))),
  move: (path, text, measured, how, why) => {
    const base = JSON.parse(text), at = old.ceilings(text);
    const stages = BOOT_STAGES.filter((s) => (how === 'raise' ? measured[s].gzipBytes > at[s].gzipBytes : measured[s].gzipBytes < at[s].gzipBytes));
    for (const s of stages) base.ceilings[s].push({ ...at[s], gzipBytes: measured[s].gzipBytes, on: '2026-12-10', why });
    writeFileSync(path, JSON.stringify(base, null, 2) + '\n');
    return stages.length ? why : null;
  },
};

/* git in a scratch repository, with no config, hook or environment of this machine's */
function gitIn(dir) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  writeFileSync(join(dir, '..', 'empty.gitconfig'), '');
  mkdirSync(join(dir, '..', 'no-hooks'), { recursive: true });
  Object.assign(env, { GIT_CONFIG_GLOBAL: join(dir, '..', 'empty.gitconfig'), GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' });
  const cfg = ['-c', 'core.autocrlf=false', '-c', 'core.hooksPath=' + join(dir, '..', 'no-hooks'), '-c', 'user.name=boot-path-merge',
    '-c', 'user.email=boot-path-merge@localhost', '-c', 'commit.gpgsign=false', '-c', 'merge.conflictStyle=merge'];
  return (...args) => {
    const r = spawnSync('git', [...cfg, ...args], { cwd: dir, env, encoding: 'utf8' });
    if (r.error) throw new Error('HARNESS git would not run: ' + r.error.message);
    return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
  };
}

/** Plays three branches off one base through `shape` and `attrs`; the problems, MERGE-n first. */
export function play({ shape = real(), attrs = ATTRS } = {}) {
  const out = [], top = mkdtempSync(join(tmpdir(), 'hr-boot-merge-')), dir = join(top, 'repo');
  mkdirSync(join(dir, 'tests'), { recursive: true });
  try {
    const git = gitIn(dir), path = join(dir, ...shape.file.split('/'));
    const must = (...args) => { const r = git(...args); if (r.status !== 0) throw new Error('HARNESS git ' + args.join(' ') + ': ' + r.out.trim()); return r; };
    must('init', '-q', '-b', 'base');
    writeFileSync(join(dir, '.gitattributes'), attrs);
    writeFileSync(path, shape.init());
    must('add', '-A');
    must('commit', '-q', '-m', 'base');
    const ceiling = shape.ceilings(shape.init());
    /* a lane branches from a base at its ceiling, or from one at its last raise's room under it */
    const at = (by, under) => Object.fromEntries(BOOT_STAGES.map((s) => [s, { ...ceiling[s], gzipBytes: ceiling[s].gzipBytes - under + (by[s] || 0) }]));
    const sum = (...bys) => Object.fromEntries(BOOT_STAGES.map((s) => [s, bys.reduce((a, by) => a + (by[s] || 0), 0)]));
    /* a merge that stopped on a conflict is aborted, so the next checkout starts clean */
    const merge = (from) => { const r = git('merge', '--no-edit', '-q', from), text = readFileSync(path, 'utf8'); if (r.status !== 0) git('merge', '--abort'); return { ...r, text }; };
    for (const under of new Set([0, shape.room.gzipBytes])) {
      const lines = {};
      for (const [lane, how] of [['a', 'raise'], ['b', 'raise'], ['c', 'write']]) {
        must('checkout', '-q', '-B', 'lane-' + lane, 'base');
        lines[lane] = shape.move(path, readFileSync(path, 'utf8'), at(GROW[lane], under), how, 'lane ' + lane + ': ' + how + ' for its own growth, by the proof');
        /* from a base at its ceiling every lane moves one; from one with room, a growth inside the room needs no line */
        if (!lines[lane] && !under) throw new Error('HARNESS lane ' + lane + ' moved no ceiling (' + JSON.stringify(GROW[lane]) + ' from a base at its ceiling)');
        must('commit', '-q', '--allow-empty', '-am', 'lane ' + lane);
      }
      /* MERGE-1: both ways round, then the cut on top */
      for (const [into, from] of [['lane-b', 'lane-a'], ['lane-a', 'lane-b']]) {
        must('checkout', '-q', '-B', 'merged', into);
        const r = merge(from);
        if (r.status !== 0 || r.text.includes('<<<<<<<')) { out.push('MERGE-1 merging ' + from + ' into ' + into + ' conflicts in ' + shape.file + ' (exit ' + r.status + '): ' + r.out.trim().split('\n').pop()); continue; }
        const r2 = merge('lane-c'), merged = r2.text;
        if (r2.status !== 0 || merged.includes('<<<<<<<')) { out.push('MERGE-1 merging lane-c (the cut) onto ' + from + ' and ' + into + ' conflicts in ' + shape.file + ' (exit ' + r2.status + ')'); continue; }
        const lost = Object.entries(lines).filter(([, l]) => l && !merged.includes(l)).map(([k]) => 'lane ' + k);
        if (lost.length) out.push('MERGE-1 the merge of ' + into + ', ' + from + ' and lane-c lost ' + lost.join(' and ') + '\'s line');
        /* MERGE-2: every measured error off the summed growths is under the merged ceiling */
        for (const e of ERRORS) {
          const tree = at(sum(GROW.a, GROW.b, GROW.c, { 'sign-in': e, town: e }), under), p = shape.problems(tree, merged);
          if (p.length) out.push('MERGE-2 the merged tree (' + into + ' + ' + from + ' + lane-c, base ' + under + ' B under, merge error ' + e + ' B) is red: ' + p[0].slice(0, 160));
        }
        /* MERGE-3: 1 KB more on the town stage than the branches grew is red */
        const heavy = at(sum(GROW.a, GROW.b, GROW.c, { town: 1024 }), under);
        if (!shape.problems(heavy, merged).some((p) => p.startsWith('SITE-10 ') && p.includes('KB gzip (ceiling'))) out.push('MERGE-3 1 KB of growth no branch raised for is green on the merged ceiling (base ' + under + ' B under)');
      }
    }
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
  return out;
}

if (isMain(import.meta.url)) {
  try {
    if (process.argv.includes('--selftest')) {
      const unionLess = ATTRS.split('\n').filter((l) => !/^tests\/boot-path\.baseline\.jsonl\s+merge=union\b/.test(l)).join('\n');
      const cases = [
        ['CONTROL the real shape', {}, null],
        ['the union line gone from .gitattributes', { attrs: unionLess }, 'MERGE-1'],
        ['the old shape: absolute rows in pretty JSON, the last row wins', { shape: old }, 'MERGE-1'],
        ['a raise and a write with no room', { shape: real({ ...BOOT_ROOM, gzipBytes: 0 }) }, 'MERGE-2'],
        ['a room that swallows 1 KB', { shape: real({ ...BOOT_ROOM, gzipBytes: 1024 }) }, 'MERGE-3'],
      ];
      if (unionLess === ATTRS) { console.error('✗ boot-path-merge --selftest: HARNESS .gitattributes holds no union line for ' + FILE + ' to take out'); process.exit(1); }
      let bad = 0;
      for (const [name, opts, want] of cases) {
        const got = play(opts);
        const ok = want === null ? got.length === 0 : got.some((p) => p.startsWith(want + ' '));
        if (!ok) bad++;
        console.log((ok ? '✓ ' : '✗ ') + name + ' → ' + (got[0] ? got[0].slice(0, 170) : 'GREEN') + ' (want ' + (want || 'GREEN') + ')');
      }
      if (bad) { console.error('✗ boot-path-merge --selftest: ' + bad + ' case(s) wrong'); process.exit(1); }
      console.log('✓ boot-path-merge --selftest: all ' + cases.length + ' cases behave');
      process.exit(0);
    }
    const got = play();
    for (const p of got) console.error('✗ ' + p);
    if (got.length) { console.error('✗ boot-path-merge: ' + got.length + ' problem(s)'); process.exit(1); }
    console.log('✓ boot-path-merge: three branches off one base (two raises, one 43 KB cut) merge clean both ways round through ' + FILE + '\'s union line; the merged ceiling holds every measured merge error (' + ERRORS.join(', ') + ' B) and is red at 1 KB unraised');
    process.exit(0);
  } catch (e) {
    console.error('✗ boot-path-merge: ' + (String(e && e.message || e).startsWith('HARNESS') ? '' : 'HARNESS ') + (e && e.message || e));
    process.exit(2);
  }
}
