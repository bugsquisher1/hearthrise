// tools/lib/folder-reads.mjs — which tests list a folder that holds a changed file (2026-12-29).
//
// touchedBy() (tools/lib/guard-deps.mjs) picks a test that NAMES the changed file. A test that lists a whole folder names none of it:
// tests/breakpoint-guard.mjs reads every sheet of src/styles, so v0.3.58's look never asked it about early.css and its full run went red there.
// Its plain run is asked by the folder; its planted faults still go by name. Asking too much costs seconds, so a doubt counts as read.
import { statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const LISTS = /\breaddir(?:Sync)?\b|\bglob(?:Sync)?\(|ls-files/;
const NAME = String.raw`[\w.@-]+`;
const onDisk = (p) => { try { return statSync(join(ROOT, p)).isDirectory(); } catch { return false; } };

/** The folders a source that lists one can mean: each path it quotes whole ('src/styles') or in pieces (join(ROOT, 'src', 'styles')).
    null when it lists none; [] when it lists one it never names. Pure, given `isDir`. */
export function foldersOf(source, isDir = onDisk) {
  if (!LISTS.test(source)) return null;
  const out = new Set();
  const add = (p) => { if (p && !/^\.+$|^node_modules/.test(p) && isDir(p)) out.add(p); };
  /* pieces first: a word joined into a longer folder is not a folder of its own ('src' in join(ROOT, 'src', 'styles')) */
  const alone = source.replace(new RegExp(`['"]${NAME}['"](?:\\s*,\\s*['"]${NAME}['"])+`, 'g'), (run) => {
    const w = run.split(',').map((x) => x.trim().slice(1, -1)); const used = new Set();
    for (let i = 0; i < w.length; i++) for (let j = i + 2; j <= w.length; j++) if (isDir(w.slice(i, j).join('/'))) { add(w.slice(i, j).join('/')); for (let k = i; k < j; k++) used.add(k); }
    return w.filter((_, k) => !used.has(k)).map((x) => `'${x}'`).join(', ');
  });
  for (const [, p] of alone.matchAll(new RegExp(`['"\`](?:\\.{1,2}/)*(${NAME}(?:/${NAME})*)/?['"\`]`, 'g'))) add(p);
  return [...out];
}

/** The files of `sources` (path -> code) that list a folder holding one of `changed`. Pure, given `isDir`. */
export function listsChanged(changed, sources, isDir = onDisk) {
  const out = new Set();
  if (!changed.length) return out;
  for (const [t, s] of sources) {
    const f = foldersOf(s, isDir);
    if (f && (!f.length || changed.some((c) => f.some((d) => c.startsWith(`${d}/`))))) out.add(t);
  }
  return out;
}
