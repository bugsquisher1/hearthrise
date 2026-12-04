// ════════════════════════════════════════════════════════════════════════
// tools/lib/rules-from.mjs — ONE GUARD'S MUTANTS -> THE RULE THAT CAUGHT EACH (tools/mutant-gate.mjs --rules-from).
//
//   node tools/mutant-gate.mjs --rules-from <run log> tests/<guard>.mjs
//
// Reads the caught lines ("✓ <mutant> — caught (<RULE> …)") of a FULL run of the guard (`gh run view <id> --log`, or a local
// `node tests/<guard>.mjs --mutate` saved to a file) and writes tests/<guard>.mutant-rules.json, the one file it is asked for. The
// sidecar narrows a rule edit (tools/lib/mutant-scope.mjs) and the blocks a page mutant runs (tests/_alpha-windows.mjs rulesOf,
// tests/hunt-screen.mjs); a mutant with no row runs in full, so a missing row is slow, never wrong.
//
// ONE GUARD (lane rules-from-crash, 2026-12-04). It rewrote the sidecar of EVERY guard with a mutant-rule-functions header from
// whatever log it read: a log of one guard blanked the rows of the rest and made sidecars nobody asked for, and the first such guard
// whose MUTANTS names a constant (lost-answers' PK) threw "PK is not defined" with nine sidecars already rewritten. Now it reads the
// guard it is named, refuses before any write when that guard cannot be read, and leaves the sidecar alone when the log caught none
// of its mutants. tools/mutant-gate.mjs --selftest proves each on a fixture tree, against mutants of this file.
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { splitMutants, parseMutants } from './mutant-scope.mjs';

export const RULES_USAGE = 'usage: node tools/mutant-gate.mjs --rules-from <run log> tests/<guard>.mjs';
const GUARD = /^tests\/[\w.-]+\.mjs$/;

/** Each caught mutant's rule id in a run log, name -> id. The id alone: phone-touch reads "PH-9 [844x390]", a rule edit names PH-9. */
export function caughtIn(logText) {
  const caught = new Map();
  for (const l of String(logText).split('\n')) { const m = /✓ (.*) — caught \(([^)]+)\)\s*$/.exec(l); if (m) caught.set(m[1], m[2].split(' ')[0]); }
  return caught;
}

/**
 * tests/<guard>.mutant-rules.json from a run log, and no other file. 0 written; 1 the log caught none of the guard's mutants (the
 * sidecar is left alone); 2 refused before any write: no guard named, none such, no mutant-rule-functions header, or a MUTANTS that
 * does not read as data.
 */
export function rulesFrom([logPath, named], { root, log = console.log }) {
  const guard = String(named || '').replace(/\\/g, '/');
  if (!logPath || !GUARD.test(guard)) { log(RULES_USAGE); return 2; }
  let raw; let text;
  try { raw = readFileSync(join(root, guard), 'utf8'); } catch { log(`  ✗ ${guard}: no such guard`); return 2; }
  try { text = readFileSync(logPath, 'utf8'); } catch { log(`  ✗ ${logPath}: the log cannot be read`); return 2; }
  if (!/^\/\/ mutant-rule-functions:/m.test(raw)) { log(`  ✗ ${guard} has no mutant-rule-functions header: no rule on record would narrow it`); return 2; }
  const split = splitMutants(raw);
  if (!split) { log(`  ✗ ${guard} has no \`const MUTANTS = [\` list`); return 2; }
  let names;
  try { names = parseMutants(split.block).map((m) => m[0]); } catch (e) {
    log(`  ✗ ${guard}'s MUTANTS does not read as data (${e.message}); the mutant scope cannot read it either, so every mutant of it runs`);
    return 2;
  }
  const caught = caughtIn(text);
  const rows = names.filter((n) => caught.has(n)).sort().map((n) => `  ${JSON.stringify(n)}: ${JSON.stringify(caught.get(n))}`);
  if (!rows.length) { log(`  ✗ the log caught none of ${guard}'s ${names.length} mutants; its rules file is unchanged`); return 1; }
  const out = guard.replace(/\.mjs$/, '.mutant-rules.json');
  const body = `{\n${rows.join(',\n')}\n}\n`;
  writeFileSync(join(root, out), body);
  log(`  ${out}: ${rows.length} of ${names.length} mutants on record`);
  return 0;
}
