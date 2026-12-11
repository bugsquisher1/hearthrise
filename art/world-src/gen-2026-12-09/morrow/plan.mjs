// art/world-src/gen-2026-12-09/morrow/plan.mjs (0 gens): lane/art-gen-1209-morrow. The Morrow Hills' bodies' missing swing, fall and
// flinch facings (and the Barrow Knight's north-east fall, which the Provost re-pours). Each facing rolls from the body's SHIPPED idle
// frame 0 (cut here into stills/), v3 text animation, so the clip is drawn from the very pixels the unit stands in and styles never mix.
//   node plan.mjs <rolls> [--only id,id] [--clip attack] [--facings sw,ne] [--first N] > spec.json
//   then (from this folder) node ../../gen-2026-12-05/d3run.mjs spec.json <outdir>
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { decodePNG, encodePNG, crop } from '../../../../tools/world-art/png.mjs';
const R = new URL('../../../../', import.meta.url);
const NAME = { s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' };
const BODIES = ['morrowfolk/slate_thrower', 'morrowfolk/stable_troll', 'morrowfolk/the_landlord', 'morrowfolk/troll_brewer', 'morrowfolk/troll_picker',
  'oxroadfolk/coal_runner', 'oxroadfolk/dead_teamster', 'oxroadfolk/drover', 'oxroadfolk/wagonmaster', 'oxroadfolk/yoke_ox', 'muster/barrow_knight'];
const CLEAN = ' A plain body animation with no impact flash and no effects at all: no sparks, no swoosh or motion lines, no dust, nothing new appears in the frame. The same colours throughout.';
const KEEP = ' It keeps facing exactly the same diagonal the whole time, it never turns toward the viewer.';
const ACT = {
  attack: 'strikes forward at the target in front with what it holds, then returns to its stance, both feet planted.' + KEEP,
  death: 'staggers, drops to one knee, falls over onto its side and lies flat and still.',
  hit: 'flinches from a blow: the whole body jolts back one pixel and dips, then settles back into its stance. Feet stay planted, hands and what they hold stay where they are.' + KEEP,
};
const OWN = {
  slate_thrower: { attack: 'throws a slate stone forward overhand at the target in front, then returns to its stance, both feet planted.' + KEEP },
  yoke_ox: { attack: 'the ox lowers its horns and butts forward at the target in front, then steps back to its stance, its hooves stay planted.' + KEEP },
  wagonmaster: { attack: 'the dead wagonmaster swings his coiled whip forward at the target in front, then pulls it back to his stance, both feet planted.' + KEEP },
};
export function owed() {
  const out = [];
  for (const p of BODIES) {
    const [set, id] = p.split('/'), j = JSON.parse(readFileSync(new URL(`art/world/${p}.json`, R)));
    for (const clip of ['attack', 'death', 'hit']) {
      const a = j.anims.find((x) => x.name === clip);
      for (const f of Object.keys(NAME)) if (!(a && a.dirs[f])) out.push({ set, id, clip, f });
    }
  }
  return out;
}
/** idle frame 0 per facing from the shipped sheet (rows: sidecar anim order, facings in dirs order). */
function still(set, id, f) {
  const out = new URL(`stills/${id}/${NAME[f]}.png`, import.meta.url);
  if (existsSync(out)) return;
  const sc = JSON.parse(readFileSync(new URL(`art/world/${set}/${id}.json`, R))), sheet = decodePNG(readFileSync(new URL(`art/world/${set}/${sc.source}`, R)));
  const maxF = Math.max(...sc.anims.flatMap((a) => Object.values(a.dirs))), cw = sheet.width / maxF;
  const rows = sc.anims.flatMap((a) => Object.keys(a.dirs).map((d) => [a.name, d])), ch = sheet.height / rows.length;
  const r = rows.findIndex(([a, d]) => a === 'idle' && d === f);
  mkdirSync(new URL(`stills/${id}/`, import.meta.url), { recursive: true });
  writeFileSync(out, encodePNG(crop(sheet, 0, r * ch, cw, ch)));
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const a = process.argv.slice(2), rolls = Number(a[0] || 1), opt = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : null);
  if (a.includes('--list')) { const o = owed(); console.log(o.length + ' owed: ' + o.map((x) => `${x.id}:${x.clip}:${x.f}`).join(' ')); process.exit(0); }
  const only = opt('--only') && new Set(opt('--only').split(',')), clipF = opt('--clip'), fac = opt('--facings') && new Set(opt('--facings').split(','));
  const r0 = Number(opt('--first') || 1);
  const jobs = {};
  for (const m of owed()) {
    if ((only && !only.has(m.id)) || (clipF && m.clip !== clipF) || (fac && !fac.has(m.f))) continue;
    still(m.set, m.id, m.f);
    for (let r = r0; r < r0 + rolls; r++) jobs[`${m.id}-${m.clip}-${NAME[m.f]}-r${r}`] = { path: '/animate-with-text-v3', max: 4, out: `${m.id}/${m.clip}/${NAME[m.f]}-r${r}`,
      body: { first_frame: { $file: `stills/${m.id}/${NAME[m.f]}.png` }, action: ((OWN[m.id] || {})[m.clip] || ACT[m.clip]) + CLEAN, frame_count: m.clip === 'hit' ? 6 : 8, no_background: true } };
  }
  console.log(JSON.stringify({ conc: 12, jobs }, null, 1));
}
