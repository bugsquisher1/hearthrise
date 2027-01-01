#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/merge-records.mjs — TWO BRANCHES' RECORDS MERGE BY THEMSELVES, AND WHAT A MERGE KEEPS WRONGLY IS SEEN (2026-12-24).
//
// In one day of joins (306, for v0.3.45 to v0.3.47) 130 stopped on a conflict, 84 of them on a record: a payload ceiling, a schema
// fingerprint, the security list, the register of guards. Every branch adds a line there, so any two of them met. The records are now one
// fact a line and git keeps both sides' lines (.gitattributes merge=union). This plays that in a scratch repository, with the
// repository's own .gitattributes, its own files as they stand and each file's own reader:
//   MR-1  two branches that each add to a record merge clean, both ways round: beside each other, and at the very end of a list
//   MR-2  the merged record holds what both sides wrote and nothing else (a ceiling is the sum of both growths)
//   MR-3  the security list names each entry once. A join by hand had left six entries twice, three of them naming files that have
//         other numbers now: a reviewer reads the wrong file. A union merge keeps both sides of an edited entry, and this is what says so
//   MR-4  tools/settle-merge.mjs settles a conflict only inside a generated region, or one the generated lines alone made; any other is left
//         for a person
// --selftest: the union lines gone, a record with a total in it, an entry twice and a reader that settles everything must each be red.
// mutant-anchors: none — every plant is a string in memory or a file in a scratch repository
// ci-step: client-guards | Records merge by themselves - two branches' lines are both kept, and a security entry stands once
// ci-run: node tests/merge-records.mjs
// ci-run: node tools/mutant-gate.mjs node tests/merge-records.mjs --selftest
// Exit 0 green · 1 red · 2 harness (git would not run).
// ════════════════════════════════════════════════════════════════════════
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMain } from './_is-main.mjs';
import { readMoves, ceilingsOf } from './edge-bundle.mjs';
import { settleRegions, joinWorkflow, lostCommands, GROUPS } from '../tools/settle-merge.mjs';
import { REGION_OPEN, REGION_CLOSE } from '../tools/lib/ci-register.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const ATTRS = read('.gitattributes');
const SECURITY = 'docs/design/redesign/13-security-list.md';
const SCHEMA = 'tests/schema-drift.baseline.json';
const REGISTER = 'tests/ci-shape.baseline.json';
const EDGE = 'tests/edge-bundle.baseline.jsonl';

const put = (text, before, add) => {
  const at = text.indexOf(before);
  if (at < 0) throw new Error('HARNESS a record has no ' + JSON.stringify(before.slice(0, 60)));
  return text.slice(0, at) + add + text.slice(at);
};
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const edgeLine = (id, bytes, who) => JSON.stringify({ id, on: '2026-12-24', fn: 'hr-accrue', bytes, why: 'branch ' + who + ' grew the engine, by the proof' }) + '\n';
const row = (n, who) => '| S-' + n + ' | WHAT BRANCH ' + who + ' MOVES, BY THE PROOF | Gold. | A forged price. | The server\'s own. | none |\n';

/* the first free row under the list's last numbered entry: where every branch adds its own */
const afterRows = (text) => { const ls = text.split('\n'); let at = -1; ls.forEach((l, i) => { if (/^\| S-\d/.test(l)) at = i; }); return ls.slice(0, at + 1).join('\n').length + 1; };
/* the last function the schema lists, and the empty entry that ends every list */
const lastFn = (text) => { const at = text.indexOf('"policies": ['), end = text.lastIndexOf('   ""\n', at); return end; };

/** Each record: the file, what branches a and b do to its text, and what the merged text must read back. */
const RECORDS = [
  { file: EDGE, what: 'two raises at the tail',
    a: (t) => t + edgeLine('aaaaaaaa', 700, 'a'), b: (t) => t + edgeLine('bbbbbbbb', 41, 'b'),
    holds: (t, base) => { const m = readMoves(t); return !m.some((x) => x.bad) && ceilingsOf(m)['hr-accrue'] === ceilingsOf(readMoves(base))['hr-accrue'] + 741; } },
  { file: SCHEMA, what: 'two functions side by side',
    a: (t) => put(t, '   "hr_state_of(', '   "hr_proof_a(p_a uuid)",\n'), b: (t) => put(t, '   "hr_state_of(', '   "hr_proof_b(p_b uuid)",\n'),
    holds: (t, base) => same(JSON.parse(t).inventory.functions, [...JSON.parse(base).inventory.functions, 'hr_proof_a(p_a uuid)', 'hr_proof_b(p_b uuid)']) },
  { file: SCHEMA, what: 'two functions at the end of the list',
    a: (t) => t.slice(0, lastFn(t)) + '   "zz_proof_a()",\n' + t.slice(lastFn(t)), b: (t) => t.slice(0, lastFn(t)) + '   "zz_proof_b()",\n' + t.slice(lastFn(t)),
    holds: (t, base) => same(JSON.parse(t).inventory.functions, [...JSON.parse(base).inventory.functions, 'zz_proof_a()', 'zz_proof_b()']) },
  { file: REGISTER, what: 'two guards side by side',
    a: (t) => put(t, '    "node tests/market-race.mjs"', '    "node tests/market-proof-a.mjs": "client-guards",\n'), b: (t) => put(t, '    "node tests/market-race.mjs"', '    "node tests/market-proof-b.mjs": "client-guards",\n'),
    holds: (t, base) => same(Object.keys(JSON.parse(t).commands), [...Object.keys(JSON.parse(base).commands), 'node tests/market-proof-a.mjs', 'node tests/market-proof-b.mjs']) },
  { file: SECURITY, what: 'two entries at the end of the list',
    a: (t) => t.slice(0, afterRows(t)) + row(9001, 'a') + t.slice(afterRows(t)), b: (t) => t.slice(0, afterRows(t)) + row(9002, 'b') + t.slice(afterRows(t)),
    holds: (t, base) => t.length === base.length + row(9001, 'a').length + row(9002, 'b').length && t.includes(row(9001, 'a')) && t.includes(row(9002, 'b')) && !doubled(t).length },
];

/** Every entry the security list names twice: { name, lines }. An entry is a table row's first cell. Pure. */
export function doubled(text) {
  const at = new Map();
  text.split('\n').forEach((l, i) => {
    const m = /^\| *((?:S|N|H|L)-\d[^|]*?|`[^`|]+`) *\|/.exec(l);
    if (m) at.set(m[1], [...(at.get(m[1]) || []), i + 1]);
  });
  return [...at].filter(([, lines]) => lines.length > 1).map(([name, lines]) => ({ name, lines }));
}

/* git in a scratch repository, with no config, hook or environment of this machine's */
function gitIn(dir) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const none = join(dir, '..', 'none');
  mkdirSync(none, { recursive: true });
  writeFileSync(join(none, 'gitconfig'), '');
  Object.assign(env, { GIT_CONFIG_GLOBAL: join(none, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' });
  const cfg = ['core.autocrlf=false', 'core.hooksPath=' + none, 'user.name=merge-records', 'user.email=merge-records@localhost', 'commit.gpgsign=false', 'merge.conflictStyle=merge'].flatMap((c) => ['-c', c]);
  return (...args) => {
    const r = spawnSync('git', [...cfg, ...args], { cwd: dir, env, encoding: 'utf8', maxBuffer: 64 << 20 });
    if (r.error) throw new Error('HARNESS git would not run: ' + r.error.message);
    return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
  };
}

/** MR-1 and MR-2 for every record, on `attrs` and each record's text as `shape` gives it. */
function playMerges({ attrs = ATTRS, shape = (_f, t) => t, edit = (_f, t) => t } = {}) {
  const out = [], top = mkdtempSync(join(tmpdir(), 'hr-merge-records-')), dir = join(top, 'repo');
  try {
    mkdirSync(dir);
    const git = gitIn(dir);
    const must = (...args) => { const r = git(...args); if (r.status !== 0) throw new Error('HARNESS git ' + args.join(' ') + ': ' + r.out.trim()); };
    must('init', '-q', '-b', 'base');
    writeFileSync(join(dir, '.gitattributes'), attrs);
    const texts = {};
    for (const f of new Set(RECORDS.map((r) => r.file))) {
      texts[f] = shape(f, read(f));
      mkdirSync(join(dir, dirname(f)), { recursive: true });
      writeFileSync(join(dir, f), texts[f]);
    }
    must('add', '-A');
    must('commit', '-q', '-m', 'base');
    for (const r of RECORDS) {
      for (const side of ['a', 'b']) {
        must('checkout', '-q', '-B', side, 'base');
        writeFileSync(join(dir, r.file), edit(r.file, r[side](texts[r.file]), side));
        must('commit', '-q', '-am', side);
      }
      for (const [into, from] of [['a', 'b'], ['b', 'a']]) {
        must('checkout', '-q', '-B', 'merged', into);
        const m = git('merge', '--no-edit', '-q', from), text = readFileSync(join(dir, r.file), 'utf8');
        if (m.status !== 0) { git('merge', '--abort'); out.push('MR-1 ' + r.file + ', ' + r.what + ': merging ' + from + ' into ' + into + ' stops on a conflict'); continue; }
        let holds = false;
        try { holds = r.holds(text, texts[r.file]); } catch (e) { if (String(e.message).startsWith('HARNESS')) throw e; }
        if (!holds) out.push('MR-2 ' + r.file + ', ' + r.what + ': the merge of ' + from + ' into ' + into + ' does not read back what both wrote');
      }
    }
  } finally {
    rmSync(top, { recursive: true, force: true });
  }
  return out;
}

const listProblems = (text) => doubled(text).map((d) => 'MR-3 ' + SECURITY + ' names ' + d.name + ' ' + d.lines.length + ' times (lines ' + d.lines.join(', ')
  + '). If a merge kept both sides of one entry, keep the newer; if two entries took one number, give the later one the next free number');

/** MR-4: what tools/settle-merge.mjs takes and what it leaves. */
function settleProblems(settle = settleRegions, join3 = joinWorkflow) {
  const O = REGION_OPEN, C = REGION_CLOSE, marks = GROUPS[0].files['.github/workflows/smoke.yml'], out = [];
  const hunk = (a, b, base = null) => ['<<<<<<< ours', ...a, ...(base ? ['||||||| base', ...base] : []), '=======', ...b, '>>>>>>> theirs'];
  const play = (...ls) => settle(ls.flat().join('\n'), marks);
  const ok = (c, what) => { if (!c) out.push('MR-4 ' + what); };
  const a = play('jobs:', O, hunk(['  a'], ['  b']), '  c', C, 'end');
  ok(!a.left.length && a.text === ['jobs:', O, '  a', '  c', C, 'end'].join('\n'), 'a hunk inside a region takes one side, whole');
  ok(play('jobs:', hunk(['a'], ['b']), O, C).left.join() === '2', 'a hunk outside every region is a person\'s, by its line');
  ok(play(O, C, hunk(['a'], ['b'])).left.length === 1, 'a hunk after a region closed is a person\'s');
  ok(play(O, hunk(['a', C], ['b']), C).left.length === 1, 'a hunk that holds a region\'s own mark is a person\'s');
  ok(play(O, hunk(['a'], ['b', C, 'x']), C).left.length === 1, 'a mark on the other side alone counts too');
  const d = play(O, hunk(['a'], ['b'], ['z']), C);
  ok(!d.left.length && d.text === [O, 'a', C].join('\n'), 'the base part of a three-way hunk is never kept');
  ok(play(O, '<<<<<<< ours', 'a').left.length === 1, 'a hunk that never ends is a person\'s');
  /* a branch from before the marks were shortened, with a step, a job and a note of its own, joined to one that shortened them */
  const job = (n, ...notes) => ['', ...notes.map((l) => '  # ' + l), '  ' + n + ':', '    steps:', '      - run: node tests/' + n + '.mjs'];
  const long = ['', '      # ── SELF-REGISTERED GUARDS: generated from each header ──', '      # tests/x.mjs', '      - name: X', '      # ── END SELF-REGISTERED GUARDS ──'];
  const file = (...ls) => ls.flat().join('\n') + '\n';
  const gate = (...n) => ['', '  gate:', '    needs: [' + n.join(', ') + ']', ''];
  const base = file('x: 1', 'jobs:', job('a', 'why a'), long, job('b'), long, gate('a', 'b'));
  const ours = file('x: 1', 'jobs:', job('b'), '', O, '      - name: X', C, job('a'), '', O, '      - name: X', C, gate('b', 'a'));
  const theirs = file('x: 1', 'jobs:', job('a', 'why a', 'and more'), long, job('n', 'why n'), long, job('b'), long, gate('a', 'n', 'b'));
  const j = join3(base, ours, theirs);
  ok(j && j.text === file('x: 1', 'jobs:', job('a'), job('b'), '', '  gate:', '    needs: []', job('n'), '') && JSON.stringify(j.notes) === '[["a",["and more"]],["n",["why n"]]]', 'a branch with the long marks and another order of jobs joins without a person, its new job and notes kept');
  ok(join3(base, ours.replace('tests/a.mjs', 'tests/a1.mjs'), theirs.replace('tests/a.mjs', 'tests/a2.mjs')) === null, 'two people\'s own lines that meet stay a person\'s');
  const run = (...c) => c.map((x) => '        run: node tests/' + x + '.mjs').join('\n');
  ok(lostCommands(run('a', 'b', 'old'), run('a', 'b', 'mine'), run('a', 'b', 'old', 'hand'), run('a', 'mine')).join() === 'node tests/b.mjs,node tests/hand.mjs', 'a command a side added, or both kept, is named when the result does not run it');
  return out;
}

function selftest() {
  const noUnion = ATTRS.split('\n').filter((l) => !RECORDS.some((r) => l.startsWith(r.file + ' '))).join('\n');
  if (noUnion === ATTRS) throw new Error('HARNESS .gitattributes holds no line for these records');
  const list = read(SECURITY), first = list.split('\n').find((l) => /^\| S-\d/.test(l));
  const total = (f, t) => (f === EDGE ? t.replace('\n{', '\n{"total":0}\n{') : t);
  const settleAll = (t) => ({ text: t, left: [] });
  const cases = [
    ['CONTROL the records as they stand', () => [...playMerges(), ...listProblems(list), ...settleProblems()], null],
    ['the union lines gone', () => playMerges({ attrs: noUnion }), 'MR-1'],
    ['a total back in a record', () => playMerges({ shape: total, edit: (f, t, side) => (f === EDGE ? t.replace('{"total":0}', '{"total":' + (side === 'a' ? 1 : 2) + '}') : t) }), 'MR-2'],
    ['a list whose last entry carries no comma', () => playMerges({ shape: (f, t) => (f === SCHEMA ? t.replace(/,\n {3}""\n/g, '\n') : t),
      edit: (f, t, side) => (f === SCHEMA ? t.replace(/"([^"]*)"\n {2}\],\n {2}"policies"/, (_m, x) => '"' + x + '",\n   "zzz_' + side + '()"\n  ],\n  "policies"') : t) }), 'MR-2'],
    ['a security entry twice, word for word', () => listProblems(list + first + '\n'), 'MR-3'],
    ['a security entry twice, one side edited', () => listProblems(list + first.replace(/\|$/, 'edited |') + '\n'), 'MR-3'],
    ['a reader that settles every conflict', () => settleProblems(settleAll), 'MR-4'],
    ['a join that drops the other branch\'s notes', () => settleProblems(settleRegions, (...v) => { const j = joinWorkflow(...v); return j && { ...j, notes: [] }; }), 'MR-4'],
    ['a join that takes our side where people\'s lines meet', () => settleProblems(settleRegions, (...v) => joinWorkflow(...v) || { text: v[1], notes: [] }), 'MR-4'],
  ];
  let bad = 0;
  for (const [name, run, want] of cases) {
    const got = run(), good = want === null ? got.length === 0 : got.some((p) => p.startsWith(want + ' '));
    if (!good) bad++;
    console.log((good ? '✓ ' : '✗ ') + name + ' → ' + (got[0] ? got[0].slice(0, 170) : 'GREEN') + ' (want ' + (want || 'GREEN') + ')');
  }
  console.log((bad ? '✗' : '✓') + ' merge-records --selftest: ' + (cases.length - bad) + ' of ' + cases.length + ' cases behave');
  return bad ? 1 : 0;
}

if (isMain(import.meta.url)) {
  try {
    if (process.argv.includes('--selftest')) process.exit(selftest());
    const got = [...playMerges(), ...listProblems(read(SECURITY)), ...settleProblems()];
    for (const p of got) console.error('✗ ' + p);
    if (got.length) { console.error('✗ merge-records: ' + got.length + ' problem(s)'); process.exit(1); }
    console.log('✓ merge-records: ' + RECORDS.length + ' pairs of branches merge clean both ways round and read back whole; the security list names each entry once');
  } catch (e) {
    console.error('✗ merge-records: ' + (e && e.message || e));
    process.exit(2);
  }
}
