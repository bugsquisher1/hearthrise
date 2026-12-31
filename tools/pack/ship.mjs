// ════════════════════════════════════════════════════════════════════════
// tools/pack/ship.mjs — RENDER A PACK'S ADDITIVE FILE (lane/b-ground-pack phase 4).
//
// The whole catalogue generators are run in write mode with the pack folded in (HR_PACK_FOLD_ADD, tools/pack/whole.mjs), their
// files are read, and every file is put back byte for byte: the tree ends as it began. The pack's rows are what those renders
// add over the committed files (tools/pack/sql.mjs diffRows), which the whole --check proves are the renders without it.
// ════════════════════════════════════════════════════════════════════════
import { existsSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ROOT } from './files.mjs';
import { foldedPacks, packSqlOf } from './whole.mjs';
import { seqOfName } from '../lib/apply-order.mjs';
import { rowsOf, diffRows, packSql, PACK_TABLES } from './sql.mjs';

/* the whole generators whose tables carry a ground's rows (measured: a fixture pack moves the first three and no other generator; gen-factions
   moves only for a ground that pays a faction standing, its standingFor, lane/c-faction-standing; gen-ground-tiers left with the tier rows,
   lane/retire-tier-chain 2026-11-26). gen-flame-temper (item Levels, fuel) and gen-tally-tasks (her tier book) read the whole view too, so a
   pack shipped after their whole files is in neither unless its own file carries those rows (lane/flame-temper-shipped-packs, tests/ground-pack.mjs
   GP-9); each is named in a file's header only when it adds a row there (THEIRS below) */
export const COVERED = Object.freeze(['gen-hunts.mjs', 'gen-hunt-sessions.mjs', 'gen-catalogues.mjs', 'gen-factions.mjs', 'gen-flame-temper.mjs', 'gen-tally-tasks.mjs']);
/* the generators a pack's header names only when it adds rows to their tables, so a pack shipped before they joined COVERED renders
   byte-identical (tests/ground-pack.mjs GP-3) */
const THEIRS = Object.freeze({ 'gen-factions.mjs': ['hr_faction_grounds'], 'gen-flame-temper.mjs': ['hr_item_levels', 'hr_flame_fuel'], 'gen-tally-tasks.mjs': ['hr_tally_tiers'] });
/* the per-item generators renderFolded leaves out for a pack their whole file already folds (their rows are that file's) */
const CARRIED_WHEN_FOLDED = Object.freeze({ 'gen-flame-temper.mjs': true, 'gen-tally-tasks.mjs': true });

/* THE DANGER ROW A PACK BRINGS (security read of the five higher grounds, 2026-12-24). hr_hunt_enter opens a hunt on any ground in hr_hunts, and
   on one with no hr_danger_grounds row it writes no risk: the hunt runs off the Danger scale, where a Level 60 party was paid about a hundred
   times its XP. So a pack from this number on carries its own row, in the one file that makes the ground known. An older pack's file is history */
export const DANGER_ROW_FROM = 1911;

/** The pack's own hr_danger_grounds row as gen-danger writes it with the pack open: { table, cols, rows }, or null for an older pack. Throws when it has none. */
export function dangerRowOf(id, root = ROOT) {
  const file = packSqlOf(id, root), seq = file ? seqOfName(file) : null;
  /* a 2099 name is a rehearsal's or a planted fixture's: it shows the row it has, and a fixture has none */
  const trial = seq === null && !!file && file.startsWith('2099-');
  if (!file || !(trial || (seq !== null && seq >= DANGER_ROW_FROM))) return null;
  const gen = pathToFileURL(join(root, 'tools', 'gen-danger.mjs')).href;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', 'process.stdout.write(await (await import(' + JSON.stringify(gen) + ')).generate())'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error('pack ship: gen-danger.mjs refuses ' + id + ':\n' + (r.stderr || '').slice(-1500));
  const t = rowsOf(r.stdout).find((x) => x.table === 'hr_danger_grounds'), at = t ? t.cols.indexOf('hunt_id') : -1;
  const rows = t ? t.rows.filter((v) => v[at] === "'" + id + "'") : [];
  if (!rows.length && trial) return null;
  if (rows.length !== 1) throw new Error('pack ship: ' + id + ' has ' + rows.length + ' rows on the Danger scale (src/data/danger.js DANGER_GROUNDS), and a ground opens with one');
  return { table: 'hr_danger_grounds', cols: t.cols, rows };
}

/** A shipped pack's STAGED note. The engine goes first: an opening moves Traits home, and the old engine still rolls them where they were lent, which
    the new lists refuse and a live hunt ends on. The new engine on the old lists only knows a ground no server row opens yet. */
export const packNote = (id, rows, tables) => 'STAGED, NOT APPLIED (ground pack ' + id + ', tools/pack.mjs ship): the pack\'s own rows, ' + rows + ' in ' + tables + ' tables, upserted on their keys; additive '
  + 'and commuting (tests/ground-pack.mjs). Apply after the hr-accrue deploy that carries the ground, and before the client. EDGE-ORDER: after. ' + CLOSE_AGAIN(id);

/** How a ground closes again: its hunt row alone. An older whole list applied again would drop goods players hold by then. */
export const CLOSE_AGAIN = (id) => 'To close it again: delete from public.hr_hunts where hunt_id = \'' + id + '\'. Never apply an older list again: it drops the new goods from players\' bags.';

const MIG = (root) => join(root, 'supabase', 'migrations');

/**
 * Run each covered generator, in write mode, with `fold` packs folded in; answers { before: Map(file -> text), after: Map } for
 * every migration that moved, after putting every one back. `check` runs --check instead (a dry pass: answers the statuses).
 */
export function renderFolded(fold, root = ROOT) {
  const dir = MIG(root);
  /* the whole lists too (supabase/current/lists, named from the migrations folder as their generators name them): the items first, since every
     other file names them, and the hunt sessions last, since they read every other file's rows */
  const lists = () => ['../current/lists/items.sql', '../current/lists/hunt-sessions.sql'].filter((f) => existsSync(join(dir, f)));
  const sqls = () => { const [items, ...rest] = lists(); return [items, ...readdirSync(dir).filter((x) => x.endsWith('.sql')), ...rest].filter(Boolean); };
  const snap = new Map(sqls().map((f) => [f, readFileSync(join(dir, f), 'utf8')]));
  const restore = () => {
    for (const f of sqls()) {
      if (!snap.has(f)) rmSync(join(dir, f));
      else if (readFileSync(join(dir, f), 'utf8') !== snap.get(f)) writeFileSync(join(dir, f), snap.get(f));
    }
  };
  /* a per-item generator whose whole file already folds every one of these packs carries their rows there (its --check holds them), so it is
     not rendered: its world without a pack it folds (the BEFORE render) is refused by its own validators (Krell's Hold holds the parts of two
     imbuements, gen-flame-temper's D-12), and there is nothing for the pack's file to add */
  const carried = Object.fromEntries(Object.keys(CARRIED_WHEN_FOLDED).map((g) => {
    const m = readFileSync(join(root, 'tools', g), 'utf8').match(/OUT_(?:NAME|FILE) = '([^']+)'/);
    if (!m) throw new Error('pack ship: no whole file name in tools/' + g);
    const folded = foldedPacks(m[1], root);
    return [g, fold.filter((id) => folded.includes(id))];
  }));
  const skip = new Set(Object.keys(carried).filter((g) => carried[g].length === fold.length));
  /* some folded, some not (tests/ground-pack.mjs GP-6 folds the fixtures beside a shipped pack): the BEFORE render of such a generator drops
     only the packs its whole file lacks, for the same reason (1554 names three tasks on Bellstone Cut, and refuses a world without it) */
  const dropOf = (g) => fold.filter((id) => !(carried[g] || []).includes(id)).join(',');
  /* one render of every covered generator under `envOf(generator)`: each migration's text after it, the tree put back */
  const render = (envOf) => {
    try {
      for (const g of COVERED.filter((x) => !skip.has(x))) {
        const r = spawnSync(process.execPath, [join(root, 'tools', g)], { cwd: root, encoding: 'utf8', env: { ...process.env, ...envOf(g) } });
        if (r.status !== 0) throw new Error('pack ship: ' + g + ' failed (' + r.status + '):\n' + (r.stderr || r.stdout).slice(-2000));
      }
      return new Map(sqls().map((f) => [f, readFileSync(join(dir, f), 'utf8')]));
    } finally { restore(); }
  };
  /* BEFORE: the whole files WITHOUT these packs (a whole file the apply order already folds one into renders without it: the
     training-gear catalogues carry the March packs), AFTER: with them. With no whole file folding them yet, BEFORE is the committed tree. */
  const without = render((g) => ({ HR_PACK_FOLD_DROP: dropOf(g) }));
  const withIt = render(() => ({ HR_PACK_FOLD_ADD: fold.join(',') }));
  const after = new Map(), before = new Map();
  for (const f of new Set([...without.keys(), ...withIt.keys()])) {
    const b0 = without.has(f) ? without.get(f) : '', a0 = withIt.has(f) ? withIt.get(f) : '';
    if (b0 !== a0) { after.set(f, a0); before.set(f, b0); }
  }
  return { before, after };
}

/** Everything of a file a pack must not move: its schema and function bodies. Masked: its catalogue rows (the diff reads them),
    comments, its `do $$ ... $$` self-checks (they restate the rows they check), counts and digests. A plain `insert ... values ...;`
    into a table a pack may write (PACK_TABLES) is rows and nothing else, so the whole statement is masked: a generator writes a comment
    where a table has no row yet, and the FIRST row of such a table (Krell's Hold's hall in hr_boss_halls) is a row, not a new frame.
    An insert into any other table still reads as a move (and the diff refuses its rows). */
export function frameOf(text) {
  const packInsert = new RegExp('^insert into public\\.(' + Object.keys(PACK_TABLES).join('|') + ') \\([^)]*\\) values <rows>;$', 'gm');
  return text.replace(/\r\n/g, '\n')
    .replace(/^\s*--.*$/gm, '')
    .replace(/\bdo \$\$[\s\S]*?\$\$;/g, 'do <self-check>;')
    .replace(/(insert into public\.[a-z0-9_]+ \([^)]*\) values)[\s\S]*?(?=\n(on conflict|;)|;\n)/g, '$1 <rows>')
    .replace(packInsert, '')
    .replace(/\b[0-9a-f]{64}\b|\b[0-9a-f]{12,16}…?/g, '<digest>')
    .replace(/\b\d+\b/g, '<n>');
}

/**
 * A staged pack's pack.js text OPENED on `file` (a staged ground is never served, so its rows exist only once it is open). Throws when
 * the text has no `status: "staged",` and `sql: null,` lines as the tool writes them: a silent miss would ship a file with no rows.
 */
export function openedText(text, file) {
  /* either quote: the tool writes double, a hand-built pack (the Roost, the Catacombs) single (lane/flame-temper-shipped-packs) */
  const status = /^(\s*)status: (["'])staged\2,$/m, sql = /^(\s*)sql: (null|"[^"]*"|'[^']*'),$/m;
  if (!status.test(text) || !sql.test(text)) throw new Error('its pack.js has no `status: "staged",` and `sql: null,` lines to open');
  return text.replace(status, '$1status: "open",').replace(sql, '$1sql: "' + file + '",');
}

/**
 * A SHIP REHEARSAL: what `tools/pack.mjs ship <id>` would render for a staged pack, with the tree put back as it was. The pack is
 * opened in place on a file name no apply order holds, rendered, and restored. Answers shipText's { sql, added, moved, files, owed }.
 * `owed` (optional): the moved-row lines a world move the pack already owes would write (sql.mjs diffRows), set aside, never shipped.
 */
export function rehearse(id, root = ROOT, owed = null) {
  const packFile = join(root, 'src', 'data', 'grounds', id, 'pack.js');
  const before = readFileSync(packFile, 'utf8');
  writeFileSync(packFile, openedText(before, '2099-01-01-pack-' + id + '.generated.sql'));
  try { return shipText(id, root, owed); } finally { writeFileSync(packFile, before); }
}

/**
 * A pack's additive file from one fold render: { sql, added, moved } where `moved` lists every file whose frame (its text with
 * rows, numbers and digests masked) changed, which a pack must not do (a new function body or a new statement is a world move).
 * `owed` is a rehearsal's alone (above): `tools/pack.mjs ship` never passes it, so a real ship refuses every moved row. `owed` in the
 * answer is the named lines this render did meet.
 */
export function shipText(id, root = ROOT, owed = null) {
  const { before, after } = renderFolded([id], root);
  const added = [], moved = [], set = owed ? { lines: new Set(owed), seen: [] } : null;
  for (const [f, now] of after) {
    for (const t of diffRows(rowsOf(before.get(f)), rowsOf(now), set)) added.push({ ...t, file: f });
    if (frameOf(before.get(f)) !== frameOf(now)) moved.push(f);
  }
  const danger = dangerRowOf(id, root);
  if (danger) added.push({ ...danger, file: 'gen-danger.mjs' });
  /* one block a table: a table two files write (none today) is merged in render order */
  const byTable = new Map();
  for (const t of added) { const e = byTable.get(t.table); if (e) e.rows.push(...t.rows); else byTable.set(t.table, { table: t.table, cols: t.cols, rows: [...t.rows] }); }
  /* parents first: the order PACK_TABLES lists them in (items before their slots, a hunt before its spawns, a ground before its tiers) */
  const rank = Object.keys(PACK_TABLES);
  const tables = [...byTable.values()].sort((a, b) => rank.indexOf(a.table) - rank.indexOf(b.table));
  /* the header names the generators that carry THIS pack's rows: gen-factions only for a ground that pays a standing (an hr_faction_grounds
     row), so a pack shipped before gen-factions joined COVERED renders byte-identical (tests/ground-pack.mjs GP-3) */
  const sources = COVERED.filter((g) => !THEIRS[g] || tables.some((t) => THEIRS[g].includes(t.table)));
  if (danger) sources.push('gen-danger.mjs');
  return { sql: packSql(id, tables, sources), added: tables, moved, files: [...after.keys()], owed: set ? set.seen : [] };
}
