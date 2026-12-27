// ════════════════════════════════════════════════════════════════════════
// tests/spare-minutes.mjs — THE CHECKS RUN LESS OFTEN ONLY WHEN HR_SPARE_MINUTES SAYS SO (.github/workflows/nightly-sweep.yml).
//
// A private repository pays for its minutes, a public one does not. The jobs' own `if:` lines are read out of the workflows and played
// with the variable unset, set to something else, and `yes`, on every hour of a week.
//   SM-1  not `yes`: the outside check runs every hour, and the full sweep, the Safari walk and the test database's build every day
//   SM-2  `yes`: every three hours, never, Mondays, Mondays
//   SM-3  the coverage bot follows every release run unless `yes`, then a green one; a skipped run or a fork's starts none, either way
//   SM-4  no other workflow reads the variable, so nothing else can slow down with it
//   SM-5  the sweep is started on main with no range (a range would narrow it), and its token can do nothing but start runs
// --mutate: the workflows' own lines broken one at a time; each must turn a rule red.
// ci-step: client-guards | Checks run less often only when the repository spares its minutes
// ci-run: node tests/spare-minutes.mjs
// ci-run: node tools/mutant-gate.mjs node tests/spare-minutes.mjs --mutate
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verdict } from './_mutant-verdict.mjs';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '.github', 'workflows');
const read = () => Object.fromEntries(readdirSync(DIR).filter((f) => /\.ya?ml$/.test(f)).map((f) => [f, readFileSync(join(DIR, f), 'utf8').replace(/\r\n/g, '\n')]));
const code = (yml) => yml.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');

/** Does the workflow's first job run in this context? No `if:` is yes. */
function runs(yml, ctx) {
  const jobs = code(yml).split(/^jobs:\n/m)[1] || '';
  const cond = /^ {4}if: \$\{\{ (.+) \}\}$/m.exec(jobs)?.[1];
  return !cond || !!new Function('vars', 'github', `return (${cond});`)(ctx.vars, ctx.github);
}
const inField = (field, n) => field.split(',').some((part) => {
  if (part === '*') return true;
  if (/^\*\/\d+$/.test(part)) return n % Number(part.slice(2)) === 0;
  const [a, b = a] = part.split('-').map(Number);
  return n >= a && n <= b;
});
/** The hours of a week (0 = Sunday midnight) the job runs in, one entry a run. */
function week(yml, spare) {
  const out = [];
  for (const [, cron] of code(yml).matchAll(/^\s*- cron: '([^']+)'/gm)) {
    const [, hour, , , dow] = cron.split(' ');
    if (!runs(yml, { vars: { HR_SPARE_MINUTES: spare }, github: { event: { schedule: cron }, event_name: 'schedule' } })) continue;
    for (let h = 0; h < 168; h++) if (inField(hour, h % 24) && inField(dow, Math.floor(h / 24))) out.push(h);
  }
  return out.sort((a, b) => a - b);
}
const every = (n, from = 0) => Array.from({ length: Math.ceil((168 - from) / n) }, (_, i) => from + i * n).join();
const PACE = [ /* file, not yes, yes */
  ['keep-supabase-warm.yml', every(1), every(3)],
  ['nightly-sweep.yml', every(24, 3), ''],
  ['safari-walk.yml', every(24, 7), String(24 + 7)],
  ['shared-db.yml', every(24, 2), String(24 + 2)],
];

function judge(files) {
  const red = [];
  for (const [file, full, spared] of PACE) {
    for (const v of ['', undefined, 'no']) if (week(files[file], v).join() !== full) red.push(`SM-1 ${file}: with the variable at ${v}, it runs at ${week(files[file], v).join() || 'no hour'}`);
    if (week(files[file], 'yes').join() !== spared) red.push(`SM-2 ${file}: with yes, it runs at ${week(files[file], 'yes').join() || 'no hour'}`);
  }
  const bot = (spare, conclusion, repo = 'o/r') => runs(files['coverage-bot.yml'], { vars: { HR_SPARE_MINUTES: spare },
    github: { event_name: 'workflow_run', repository: 'o/r', event: { workflow_run: { event: 'push', conclusion, head_repository: { full_name: repo } } } } });
  if (!bot('', 'success') || !bot('', 'failure') || bot('', 'skipped') || bot('', 'success', 'x/r')) red.push('SM-3 the coverage bot at full pace');
  if (!bot('yes', 'success') || bot('yes', 'failure') || bot('yes', 'skipped') || bot('yes', 'success', 'x/r')) red.push('SM-3 the coverage bot with yes');
  const known = new Set([...PACE.map(([f]) => f), 'coverage-bot.yml']);
  const readers = Object.keys(files).filter((f) => /HR_SPARE_MINUTES/.test(code(files[f])) && !known.has(f));
  if (readers.length) red.push(`SM-4 ${readers.join(', ')} reads HR_SPARE_MINUTES: add its pace here`);
  const sweep = code(files['nightly-sweep.yml']);
  if (!/^ {8}run: gh workflow run smoke\.yml --ref main$/m.test(sweep)) red.push('SM-5 the sweep is not started on main as a full one');
  if (!/^permissions:\n {2}actions: write\n\n/m.test(sweep) || /uses:/.test(sweep) || (sweep.match(/permissions:/g) || []).length !== 1) red.push('SM-5 the sweep\'s token can do more, or shares its job with other code');
  return red;
}

const files = read();
if (process.argv.includes('--mutate')) {
  const MUTANTS = [
    ['the outside check loses its other hours', 'keep-supabase-warm.yml', "    - cron: '23 1,2,4,5,7,8,10,11,13,14,16,17,19,20,22,23 * * *'\n", ''],
    ['the outside check is slow with the variable unset', 'keep-supabase-warm.yml', "vars.HR_SPARE_MINUTES != 'yes' || ", ''],
    ['the outside check never slows', 'keep-supabase-warm.yml', "vars.HR_SPARE_MINUTES != 'yes'", 'true'],
    ['the sweep waits for a yes', 'nightly-sweep.yml', "!= 'yes' }}", "== 'no' }}"],
    ['the sweep never stops', 'nightly-sweep.yml', "    if: ${{ vars.HR_SPARE_MINUTES != 'yes' }}\n", ''],
    ['the sweep starts on another branch', 'nightly-sweep.yml', '--ref main', '--ref next'],
    ['the sweep\'s token can write the code', 'nightly-sweep.yml', '  actions: write\n', '  actions: write\n  contents: write\n'],
    ['the Safari walk skips a Sunday', 'safari-walk.yml', "- cron: '41 7 * * 0,2-6'", "- cron: '41 7 * * 2-6'"],
    ['the database build tells no line apart', 'shared-db.yml', "github.event.schedule != '37 2 * * 0,2-6'", "github.event.schedule != '37 2 * * 0'"],
    ['the coverage bot passes over a red release', 'coverage-bot.yml', "vars.HR_SPARE_MINUTES != 'yes' || ", ''],
    ['the coverage bot follows a skipped run', 'coverage-bot.yml', "github.event.workflow_run.conclusion != 'skipped' && ", ''],
    ['another workflow slows down unseen', 'edge-quota-watch.yml', 'jobs:\n', "env:\n  X: ${{ vars.HR_SPARE_MINUTES }}\njobs:\n"],
  ];
  let bad = 0;
  for (const [name, file, from, to] of MUTANTS) {
    if (files[file].split(from).length !== 2) { bad++; console.log(`  STALE    ${name}: its line is not in ${file} once`); continue; }
    const v = verdict(judge({ ...files, [file]: files[file].replace(from, () => to) }));
    if (v.kind !== 'caught') bad++;
    console.log(`  ${v.kind.toUpperCase().padEnd(8)} ${name} (${(v.line || v.why || '').slice(0, 60)})`);
  }
  console.log(`spare-minutes --mutate: ${MUTANTS.length - bad}/${MUTANTS.length} caught`);
  process.exit(bad ? 1 : 0);
}
const red = judge(files);
for (const r of red) console.log('  RED  ' + r);
console.log(red.length ? `spare-minutes: ${red.length} red` : 'spare-minutes: every check at full pace unless HR_SPARE_MINUTES is yes');
process.exit(red.length ? 1 : 0);
