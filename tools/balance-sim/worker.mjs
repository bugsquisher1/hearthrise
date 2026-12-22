// tools/balance-sim/worker.mjs — one simulator process: loads the real engine once, then plays the jobs its parent
// sends (a cell, or a career run) and answers each one's metrics. A job's `whatIf` mutates the ENGINE'S own data rows
// (the ?v= module instances src/core reads, and the runner's copies) for that job only, and restores them after.
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { loadCellRunner } from './cell.mjs';
import { runCareer } from './career.mjs';
import { sourceQuery } from '../lib/version-stamp.mjs';
import { monsterRowsOf } from '../lib/monster-copies.mjs';

const root = process.argv[2];
const R = await loadCellRunner(root);
const { BUILD } = await import(pathToFileURL(join(root, 'src/build-info.js')).href);
const v = sourceQuery(root);
const ENG = {
  monsters: [(await import(pathToFileURL(join(root, 'src/data/monsters.js')).href + v)).MONSTERS, (await import(pathToFileURL(join(root, 'src/data/monsters.js')).href)).MONSTERS],
  items: [(await import(pathToFileURL(join(root, 'src/data/items.js')).href + v)).ITEMS, (await import(pathToFileURL(join(root, 'src/data/items.js')).href)).ITEMS],
  combat: [(await import(pathToFileURL(join(root, 'src/core/combat.js')).href + v)).COMBAT_BALANCE],
  /* the monsters' area spells (src/data/monster-spells.js, lane/b-area-engine): a what-if tunes a row's fields
     ({ spells: { venom_spray: { hitPm: 3000 } } }); a monster casts the rows its own `spells` list names ({ monsters: { id: { spells: [] } } }
     plays it with none) */
  spells: [(await import(pathToFileURL(join(root, 'src/data/monster-spells.js')).href + v)).MONSTER_SPELLS],
  /* the one row that turns every monster's spells on or off (SPELL_SWITCH): { spellSwitch: { live: false } } plays a cell with no monster
     casting, { live: true } with them on, whichever way the row ships (the designer's with / without pair) */
  spellSwitch: [(await import(pathToFileURL(join(root, 'src/data/monster-spells.js')).href + v)).SPELL_SWITCH],
  /* the first cast's wait (SPELL_STAGGER): { stagger: { spanPm: 0 } } plays a cell with every spell ready as the fight starts */
  stagger: [(await import(pathToFileURL(join(root, 'src/data/monster-spells.js')).href + v)).SPELL_STAGGER],
};
const monsterRows = await monsterRowsOf(root, [v, ''], ENG.monsters);
/* THE GAME'S OWN HUNT ADVICE (the Hunts window's default pick): a career hunts where the game tells it to */
const { recommendedHunt } = await import(pathToFileURL(join(root, 'src/shell/hunt-list.js')).href + v);
const recommend = (levels) => recommendedHunt(levels).hunt;

/* A WHAT-IF: { monsters: { id | '*': { field: value | '*x' multiplier } }, items: { id: { field: value } }, combat: { field: value } } on every engine
   instance; answers the undo list. Scratch only: never written to disk. */
function applyWhatIf(w) {
  const undo = [], seen = new Map();   // an entry's fields -> the rows it set (both instances of a table share the ground copies)
  const set = (row, k, val) => {
    undo.push([row, k, Object.prototype.hasOwnProperty.call(row, k), row[k]]);
    row[k] = typeof val === 'string' && val.startsWith('*') ? Math.max(1, Math.round(Number(row[k] || 0) * Number(val.slice(1)))) : val;
  };
  for (const [table, rows] of Object.entries(w || {})) {
    /* the tier rows retired (lane/retire-tier-chain, 2026-11-26): a what-if on them would play as nothing, silently, so it is refused */
    if (table === 'tiers') throw new Error('whatIf tiers: the tier rows are retired; a ground plays its Danger scale step');
    for (const inst of new Set(ENG[table] || [])) {   // one instance once: with a bare source the two are the same rows
      /* one row, not a table of rows: the combat constants, and the spells' switch ({ spellSwitch: { live: false } }: a cell with no monster casting) */
      if (table === 'combat' || table === 'spellSwitch' || table === 'stagger') {
        /* a combat constant the engine no longer has (the to-hit lines retired 2026-11-20: monsterBaseAccuracy and kin) would play as nothing, silently */
        if (table === 'combat') { const gone = Object.keys(rows).filter((k) => !Object.prototype.hasOwnProperty.call(inst, k)); if (gone.length) throw new Error('whatIf combat: the engine has no ' + gone.join(', ')); }
        for (const [k, val] of Object.entries(rows)) set(inst, k, val);
        continue;
      }
      for (const [id, fields] of Object.entries(rows)) {
        const ids = id === '*' ? Object.keys(inst) : [id];
        /* a monster's every row a fight reads (each ground's own copy too, tools/lib/monster-copies.mjs), each once an entry; the others their one row */
        const once = seen.get(fields) || new Set(); seen.set(fields, once);
        for (const x of ids) for (const row of table === 'monsters' ? monsterRows(x) : inst[x] ? [inst[x]] : []) if (!once.has(row)) { once.add(row); for (const [k, val] of Object.entries(fields)) set(row, k, val); }
      }
    }
  }
  return undo;
}
function undoWhatIf(undo) {
  for (let i = undo.length - 1; i >= 0; i--) {
    const [row, k, had, val] = undo[i];
    if (had) row[k] = val; else delete row[k];
  }
}

process.on('message', (msg) => {
  if (!msg || msg.type !== 'job') return;
  const t = Date.now();
  let undo = [];
  try {
    undo = applyWhatIf(msg.job.whatIf);
    const result = msg.job.kind === 'career' ? runCareer(R, { ...msg.job, recommend }) : R.runCell(msg.job);
    process.send({ type: 'done', id: msg.job.id, ms: Date.now() - t, result });
  } catch (e) {
    process.send({ type: 'error', id: msg.job.id, ms: Date.now() - t, error: String((e && e.stack) || e) });
  } finally {
    undoWhatIf(undo);
  }
});
process.send({ type: 'ready' });
