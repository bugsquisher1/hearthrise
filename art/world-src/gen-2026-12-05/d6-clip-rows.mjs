// d6-clip-rows.mjs: writes tools/world-art/clip-facings-2026-12-06.mjs from d6-import-list.json (run from the repo root:
//   node art/world-src/gen-2026-12-05/d6-clip-rows.mjs). Every `pass` row the importer has not laid yet becomes one row
//   [set, id, clip, facing, frames folder, lay]. THE LAY (the only judgment the script makes, written down so a re-run gives the same rows):
//   hit    frames 0-4 (every flinch is 5 frames at 12 fps)
//   attack nine raw frames: the blow is the frame whose pixels differ most from frame 0 (between 3 and 6), laid [0, p-2, p-1, p, p+1, 8]:
//          six frames, the blow on index 3, the last frame the stance again (the heroes' swings are laid the same way)
//   death  nine raw frames [0 2 4 6 7 8], seven raw frames all seven; the last frame is the corpse
// Left out on purpose: the three twin bodies (barrow_pikeman, cairn_wight, provost: one object serves two sprites and needs a
// recolour the importer does not do), the rat's north flinch (hunt-scene SC-15 stands on it having none).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { decodePNG } from '../../../tools/world-art/png.mjs';
import { isMain } from '../../../tests/_is-main.mjs';
import { D6_HITS } from '../../../tools/world-art/hit-facings-2026-12-06.mjs';

const HAD = Object.fromEntries(D6_HITS.map(([set, id, f]) => [set + '/' + id + '/hit/' + f, 1]));   // hit-facings-2026-12-06.mjs lays these
const SKIP = new Set(['barrow_pikeman/death', 'cairn_wight/death', 'provost/death', 'rat/hit/n']);
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const GEN = 'art/world-src/gen-2026-12-05/';

const frames = (dir) => readdirSync(dir).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => decodePNG(readFileSync(dir + '/' + f)));
const diff = (a, b) => { let n = 0; for (let i = 3; i < a.data.length; i += 4) if ((a.data[i] >= 128) !== (b.data[i] >= 128) || (a.data[i] >= 128 && (a.data[i - 3] !== b.data[i - 3] || a.data[i - 2] !== b.data[i - 2]))) n++; return n; };

/* batch 7's two swings (d7-a, read at x3): the slime from behind, rearing then slamming flat (frames 0-5, the slam on index 3); the Rat King's sceptre swung down from the south (the blow on raw 4; its last two frames hold the sceptre across, so the fall back to stance is the idle's) */
const D7 = [['hunt', 'slime', 'attack', 'n', 'd7-a/slime/attack/north', [0, 1, 2, 3, 4, 5]], ['hunt', 'rat_king', 'attack', 's', 'd7-a/rat_king/attack/south', [0, 2, 3, 4, 5, 6]]];

export function rowsOf(list) {
  const out = [...D7];
  for (const r of list.rows) {
    if (r.verdict !== 'pass' || r.id.startsWith('outfit_') || SKIP.has(r.id + '/' + r.clip) || SKIP.has(r.id + '/' + r.clip + '/' + r.facing)) continue;   // the heroes' scripted swings are hunt-clips' own rows
    const sc = JSON.parse(readFileSync(`art/world/${r.set}/${r.id}.json`, 'utf8'));
    const a = sc.anims.find((x) => x.name === r.clip);
    /* already in the sheet, drawn by something else (a re-run still writes the rows this file laid: its provenance names the folder) */
    const prov = ((sc.pixellab || {}).clips || {})[r.clip];
    if (a && a.dirs[r.facing] && !(prov && typeof prov[r.facing] === 'string' && prov[r.facing].startsWith(r.source))) continue;
    if (r.set + '/' + r.id + '/' + r.clip + '/' + r.facing in HAD) continue;
    const dir = r.source.replace(GEN, '');
    const fr = frames(r.source);
    let lay = null;
    if (r.clip === 'hit') lay = [0, 1, 2, 3, 4];
    else if (r.clip === 'death') lay = fr.length >= 9 ? [0, 2, 4, 6, 7, 8] : fr.map((_, i) => i);
    else {
      if (fr.length < 9) throw new Error(r.source + ': ' + fr.length + ' frames');
      const d = fr.map((f) => diff(fr[0], f));
      let p = 3; for (let i = 3; i <= 6; i++) if (d[i] > d[p]) p = i;
      lay = [0, p - 2, p - 1, p, p + 1, 8];
    }
    out.push([r.set, r.id, r.clip, r.facing, dir, lay]);
  }
  return out;
}

if (isMain(import.meta.url)) {
  const list = JSON.parse(readFileSync(GEN + 'd6-import-list.json', 'utf8'));
  const rows = rowsOf(list);
  const body = rows.map((r) => '  ' + JSON.stringify(r).replace(/,/g, ', ').replace(/"/g, "'")).join(',\n');
  const head = `// tools/world-art/clip-facings-2026-12-06.mjs — THE LATER GROUNDS' SWINGS, FLINCHES AND FALLS (art generation 2026-12-05, batches 5 and 6).
// Every row is a \`pass\` of art/world-src/gen-2026-12-05/d6-import-list.json (read at x2: every frame holds its facing, nothing new appears)
// that no sheet drew yet, written by art/world-src/gen-2026-12-05/d6-clip-rows.mjs (its header says how each lay is chosen). Rebuilt, never by hand.
// [set, sprite id, clip, facing, frames folder under art/world-src/gen-2026-12-05/, lay (raw frame indices in play order)].
// import-clips.mjs adds each to the sprite's row in hunt-clips, barrow-clips or catacomb-clips (or makes one): a facing the sheet
// already draws keeps its shipped clip. Left out: the twin bodies barrow_pikeman, cairn_wight and provost (a recolour), the rat's north flinch.
export const FACINGS_GEN = 'art/world-src/gen-2026-12-05/';
export const D6_CLIPS = Object.freeze([
`;
  const tail = `]);

const FPS = { hit: 12, attack: 10, death: 10 };
/** The tables' rows with these facings added: a facing a row already draws keeps its shipped clip; a body with no row gets one. Pure. */
export function withFacings(tables, extra = D6_CLIPS) {
  const rows = tables.map((r) => ({ ...r, clips: { ...r.clips } }));
  for (const [set, id, clip, f, dir, lay] of extra) {
    let row = rows.find((r) => r.set === set && r.id === id);
    if (!row) rows.push(row = { set, id, clips: {} });
    const c = row.clips[clip] ? { ...row.clips[clip], dirs: { ...row.clips[clip].dirs } } : { fps: FPS[clip], ...(clip === 'attack' ? { hit: 3 } : {}), dirs: {} };
    if (!c.dirs[f]) c.dirs[f] = { dir: FACINGS_GEN + dir, lay };
    row.clips[clip] = c;
  }
  return rows;
}
`;
  writeFileSync('tools/world-art/clip-facings-2026-12-06.mjs', head + body + '\n' + tail);
  console.log(rows.length + ' rows');
  /* THE LIST, REBUILT FOR WHAT IS LEFT (2026-12-06): every row gets a status. The rows are the list's own (d6-import-list.mjs is the older builder and writes
     fewer rows than the committed list carries: the scripted flinches of the Morrow and Ox Road bodies and their other falls came after it), so they are read
     here, never regenerated. `in the sheet`: its facing is drawn in art/world/<set>/<id>.json. `left`: a pass the importer cannot lay (the three twin bodies'
     falls, the rat's north flinch). `rejected`: the read refused it. */
  for (const r of list.rows) {
    if (r.verdict !== 'pass') { r.status = 'rejected'; continue; }
    const a = JSON.parse(readFileSync(`art/world/${r.set}/${r.id}.json`, 'utf8')).anims.find((x) => x.name === r.clip);
    r.status = a && a.dirs[r.facing] ? 'in the sheet' : 'left';
  }
  list.about = list.about.replace(/ status:.*$/, '') + ' status: in the sheet (imported by hit-facings-2026-12-06.mjs and clip-facings-2026-12-06.mjs), left (a pass the importer cannot lay yet), rejected.';
  list.in_the_sheet = list.rows.filter((r) => r.status === 'in the sheet').length;
  list.left = list.rows.filter((r) => r.status === 'left').length;
  writeFileSync(GEN + 'd6-import-list.json', JSON.stringify(list, null, 1) + '\n');
  console.log(list.in_the_sheet + ' in the sheet, ' + list.left + ' left');
}
