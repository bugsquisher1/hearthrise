// tests/hunt-core/world-size.mjs — A BIG FIGHT ALWAYS FITS THE SAVE (spell audit, 2026-12-23). Run by run-all.mjs.
//
// The bound is 32,768 bytes (hunt-tuning.js worldMaxBytes) against a measured 18.4 KB; the row is stored compressed, about 2.3 KB (PostgreSQL 17).
// A settle whose world encodes past HUNT_TUNING.worldMaxBytes is refused, and so is every shorter window that ends in the same fight. The bound was
// 16,384 bytes: a Level 60 four with a Mage and every ability on its bar stood over it at Muster Barrows for half of all moments and saved nothing for
// up to two minutes at a time, and Level 26 to 34 fours touched it at the Glade and the Warrens.
//
//   room     that four on the real settle (play-ground.mjs accrueHunt, 4 s windows: every moment a save can end on), the browser closed: every window
//            settles, and its largest world leaves at least a quarter of the bound free for what the next patch adds to a fight.
//   mutants  the old bound is put back; the settle refuses a window under the bound.
//
// The table's own check is 1680-world-save-room.sql's self-check, run on every replay. The viewed half is the same accrueHunt (AWAY-1).
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, plant, makeReport } from './fixtures/h1.js';
import { caughtBy, missWhy } from '../_mutant-verdict.mjs';
import { sourceQuery } from '../../tools/lib/version-stamp.mjs';
import { casesDone } from '../_mutant-batch.mjs';

const V = sourceQuery(ROOT);
const imp = (root, p, q = V) => import(pathToFileURL(join(root, p)).href + q);
const GROUND = 'muster_barrows', LEVEL = 60, SPAN = 1200000, WINDOW = 4000;
const SEATS = [['mage', 'mage'], ['tank', 'tank'], ['healer', 'healer'], ['bow', 'ranger']];   // [the kit's style, the role]
const FREE = 0.25;

/** The four's hunt on `root`'s engine: { windows settled, largest world in bytes, the engine's bound }. */
async function play(root) {
  const [{ loadPlay }, { loadKits }] = await Promise.all([imp(ROOT, 'tests/hunt-core/fixtures/play-ground.mjs', ''), imp(ROOT, 'tools/balance-program/grid-kit.mjs', '')]);
  const [P, K, A, HR, C, T, RD, XP, I, D, TUN] = await Promise.all([loadPlay(root), loadKits(ROOT), imp(root, 'src/data/abilities.js'), imp(root, 'src/data/hunt-roles.js'),
    imp(root, 'src/core/hunt/conditions.js'), imp(root, 'src/core/roads.js'), imp(root, 'src/data/roads.js'), imp(root, 'src/core/xp.js'), imp(root, 'src/data/items.js'), imp(root, 'src/data/danger.js'),
    imp(root, 'src/data/hunt-tuning.js')]);
  const kits = SEATS.map(([style]) => K.kitFor(LEVEL, 'mid', style, { ground: GROUND }));
  const worn = (seat) => Object.fromEntries(Object.entries(kits[seat].kit).filter(([, id]) => id));
  const listOf = (seat) => HR.disciplineOf(HR.wornRoleKey(worn(seat), I.ITEMS));
  /* every ability the weapon casts, each under the condition its own row suggests */
  const bar = (role, seat) => [...Object.values(A.ABILITIES).filter((r) => r.active !== false && (r.universal || r.disciplines.includes(listOf(seat)))).map((r) => {
    const action = { type: 'ability', id: r.id };
    return { id: 'x_' + r.id, action, conditions: C.suggestedConditions(action), join: 'and' };
  }), ...P.refBar(GROUND)];
  /* every point a hero of the Level has, spent as Auto-Allocate spends them along its weapon's first Road */
  const learned = (role, seat) => {
    const weapon = listOf(seat), { steps, picks, both, bonus, hearth } = T.autoSpend(T.cleanBuild({ weapon, follow: RD.FIRST_ROAD[weapon] }), LEVEL);
    return { weapons: { [weapon]: { steps, picks, both, bonus } }, hearth };
  };
  let windows = 0, largest = 0;
  P.run(GROUND, LEVEL, SEATS.map(([, role]) => role), { spanMs: SPAN, windowMs: WINDOW, holdLevel: true, xpFrac: true, dropEnded: true, gold: 5e6,
    plan: { risk: 'steady', danger: D.DANGER_GROUNDS[GROUND].refStep }, equipment: (role, seat) => worn(seat), temperSteps: kits[0].temperSteps,
    start: () => ({ levelXp: XP.charXpForLevel(LEVEL), skills: Object.fromEntries(['melee', 'ranged', 'magic', 'defense'].map((k) => [k, XP.skillXpForLevel(k, LEVEL)])) }),
    learned, bar,
    onWindow: (out) => { windows++; largest = Math.max(largest, Buffer.byteLength(out.world || '', 'utf8')); } });
  return { windows, largest, bound: TUN.HUNT_TUNING.worldMaxBytes };
}

function room({ windows, largest, bound }) {
  const due = SPAN / WINDOW;
  if (windows < due) return `room: ${due - windows} of ${due} windows were refused (the largest world saved was ${largest} bytes, the bound ${bound})`;
  if (largest > bound * (1 - FREE)) return `room: a world reached ${largest} bytes of the ${bound} a save may hold: under ${FREE * 100}% is free`;
  return null;
}

const R = makeReport('world-size');
const real = await play(ROOT);
const why = room(real);
R.ok(!why, why);

const TREES = ['src', 'tests/hunt-core/fixtures', 'supabase/functions/hr-accrue'];
casesDone(R);
const MUTANTS = [
  { name: 'the old bound is put back', edit: ['src/data/hunt-tuning.js', '  worldMaxBytes: 32768,', '  worldMaxBytes: 16384,'] },
  { name: 'the settle refuses a world under the bound', edit: ['supabase/functions/hr-accrue/accrue-hunt.js', 'utf8Bytes(world) > maxBytes', 'utf8Bytes(world) > maxBytes / 2'] },
];
for (const mu of MUTANTS) {
  const p = plant([mu.edit], TREES);
  let w;
  try { w = room(await play(p.root)); } finally { p.done(); }
  R.ok(caughtBy(w), 'mutant "' + mu.name + '" was NOT caught' + missWhy(w));
}
if (!R.fails.length) console.log(`  ${real.windows} windows, the largest world ${real.largest} of ${real.bound} bytes, ${MUTANTS.length} mutants caught`);
R.finish();
