// tools/lib/job-notes.mjs: WHY EACH JOB OF smoke.yml IS WHAT IT IS, KEPT OUTSIDE IT (2027-01-01).
//
// The notes above the jobs (timings, moves, reasons) were 119 KB of smoke.yml, a quarter of a file GitHub refuses whole past its size limit
// (CI-SHAPE-15), and every join added to them. They stand in tests/ci-job-notes.txt instead, one "## <job>" part each, in the alphabet's
// order, and `node tests/ci-shape.mjs --write` moves any comment written above a job there. CI-SHAPE-22 is red while one is left.
// Pure: text in, text out.

export const NOTES_FILE = 'tests/ci-job-notes.txt';
const JOB = /^ {2}([A-Za-z0-9_-]+):\s*$/;
const NOTE = /^ {2}#/;

/** The workflow without the comments above its jobs: { text, notes: Map(job -> lines) }. A comment below the last job is that job's. LF. */
export function liftNotes(lfText) {
  const out = [], notes = new Map();
  let inside = false, held = [], job = null;
  const give = (to) => { if (held.length && to) notes.set(to, [...(notes.get(to) || []), ...held]); held = []; };
  for (const l of lfText.split('\n')) {
    if (/^\S/.test(l) && !l.startsWith('#')) { give(job); inside = l.trimEnd() === 'jobs:'; }
    if (inside && NOTE.test(l)) { held.push(l.replace(/^ {2}# ?/, '').trimEnd()); continue; }
    const head = inside && JOB.exec(l);
    if (head) { job = head[1]; give(job); }
    if (l === '' && held.length && out.at(-1) === '') continue;
    out.push(l);
  }
  give(job);
  return { text: out.join('\n'), notes };
}

const HEAD = ['WHY EACH JOB OF .github/workflows/smoke.yml IS WHAT IT IS: its timings, its moves and the reasons, one part a job.',
  'Write a new note here, or above the job in smoke.yml and run `node tests/ci-shape.mjs --write`, which moves it here (tools/lib/job-notes.mjs).'];

/** The notes file with `notes` added to their jobs' parts; a line a part already holds is not written twice. Pure. */
export function addNotes(fileText, notes) {
  const parts = new Map();
  let at = null;
  for (const l of fileText.replace(/\r\n/g, '\n').split('\n')) {
    const m = /^## (\S+)$/.exec(l);
    if (m) { at = m[1]; if (!parts.has(at)) parts.set(at, []); } else if (at && l) parts.get(at).push(l);
  }
  for (const [job, lines] of notes) {
    const have = parts.get(job) || [], seen = new Set(have);
    parts.set(job, [...have, ...lines.filter((l) => l && !seen.has(l))]);
  }
  return [...HEAD, ...[...parts].sort(([a], [b]) => (a < b ? -1 : 1)).flatMap(([job, lines]) => ['', `## ${job}`, ...lines]), ''].join('\n');
}
