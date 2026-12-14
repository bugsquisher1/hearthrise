// ward3-clipspec.mjs <key> <weapon words> <attack words> (0 gens): writes ward3-clips-<key>.json (idle, walk, attack, hit in 8 facings + a
// dead pose edit) and ward3-death-<key>.json (deaths in the 4 cardinals to that pose) for a bold prestige body under ward3-bold/obj/<key>.
import { readFileSync, writeFileSync } from 'node:fs'; import { execSync } from 'node:child_process';
const [key, weapon, attack] = process.argv.slice(2);
const O = JSON.parse(readFileSync(`ward3-bold/obj/${key === 'roost_drakehide' ? 'roost_drakehide/' : ''}note.json`, 'utf8')).calls[key === 'roost_drakehide' ? 'drakehide_bold' : key].object;
const s = JSON.parse(execSync(`node b2-clipspec.mjs ${key} ${O} man "${attack}" "has fallen and lies on his back across the bottom of the frame, limp, the ${weapon} dropped beside him"`).toString());
for (const j of Object.values(s.jobs)) { const d = j.body.animation_description;
  if (d && /stands in place|walks forward/.test(d)) j.body.animation_description = d.replace(', it keeps facing', `, the ${weapon} held lowered at his side the whole time, it keeps facing`);
  if (j.body.image?.$file) j.body.image.$file = `ward3-bold/obj/${key}/rot/south.png`; }
s.conc = 1; writeFileSync(`ward3-clips-${key}.json`, JSON.stringify(s, null, 1));
const J = {}; for (const d of ['south', 'west', 'north', 'east']) J['death-' + d] = { path: `/objects/${O}/animations`, max: 4, out: `${key}/death/${d}`, body: { mode: 'v3', animation_description: 'he staggers, falls over backwards and lies still, the same colours throughout', directions: [d], frame_count: 8, keep_first_frame: true, end_frame: { $file: `ward3-c-${key}/${key}/dead/0.png` } } };
writeFileSync(`ward3-death-${key}.json`, JSON.stringify({ conc: 4, jobs: J }, null, 1)); console.log(key, O, Object.keys(s.jobs).join(','));
