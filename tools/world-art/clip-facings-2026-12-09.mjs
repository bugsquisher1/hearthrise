// tools/world-art/clip-facings-2026-12-09.mjs — THE OPEN GROUNDS' MISSING FLINCH FACINGS (lane/art-gen-1209-monsters, 2026-12-09).
// Mill Cellar through Krell's Hold: each row is the roll the read KEPT (art/world-src/gen-2026-12-09/m-hits/picks.json, read at x3:
// the body holds its facing, feet, hands and weapon, and nothing new appears). Rolled on the body's own PixelLab object (v3), or from its
// shipped idle frame 0 when it has none (the hunt-sim ports), by art/world-src/gen-2026-12-09/m-hits/plan.mjs.
// [set, sprite id, clip, facing, frames folder under art/world-src/gen-2026-12-09/m-hits/, lay (raw frame indices in play order)].
// import-clips.mjs lays them after clip-facings-2026-12-06.mjs: a facing a sheet already draws keeps its shipped clip.
import { withFacings } from './clip-facings-2026-12-06.mjs';
import { D9_PICKS } from './clip-picks-2026-12-09.mjs';
import { M9_PICKS } from './clip-picks-2026-12-09-morrow.mjs';
import { R10_PICKS } from './clip-picks-2026-12-10.mjs';
import { R10B_PICKS, R10B_REPLACE } from './clip-picks-2026-12-10b.mjs';
import { R10C_PICKS } from './clip-picks-2026-12-10c.mjs';
import { R14_PICKS, R14_REPLACE } from './clip-picks-2026-12-14.mjs';
export const D9_GEN = 'art/world-src/gen-2026-12-09/m-hits/';
const FPS = { hit: 12, attack: 10, death: 10 };
/** The rows with the 2026-12-06 facings, then these. */
export function withFacings9(tables) {
  const rows = withFacings(tables);
  /* the Morrow Hills' rows (lane/art-gen-1209-morrow) name their folder from art/world-src/gen-2026-12-09/, so they climb out of m-hits/ */
  for (const [set, id, clip, f, dir, lay] of D9_PICKS.concat(M9_PICKS, R10B_PICKS, R10C_PICKS, R14_PICKS)) {
    let row = rows.find((r) => r.set === set && r.id === id);
    if (!row) rows.push(row = { set, id, clips: {} });
    const c = row.clips[clip] ? { ...row.clips[clip], dirs: { ...row.clips[clip].dirs } } : { fps: FPS[clip], dirs: {} };
    if (!c.dirs[f]) c.dirs[f] = { dir: D9_GEN + dir, lay };
    row.clips[clip] = c;
  }
  /* lane/art-gen-1210: re-rolls that replace a shipped facing */
  for (const [set, id, clip, f, dir, lay] of R10_PICKS.concat(R10B_REPLACE, R14_REPLACE)) {
    const row = rows.find((r) => r.set === set && r.id === id);
    row.clips[clip] = { ...row.clips[clip], dirs: { ...row.clips[clip].dirs, [f]: { dir: D9_GEN + dir, lay } } };
  }
  return rows;
}
