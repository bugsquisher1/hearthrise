// skins5-fill.mjs <skin> [round]: spec of only what is missing on disk (direction-filtered), keys suffixed -fill<round>, so a rate-
// limited or partly-refused run is topped up without re-buying finished facings. Writes skins5/<skin>/spec-fill<round>.json.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
const [skin, round = '1', dirArg] = process.argv.slice(2); const dir = dirArg || `skins5/${skin}`;
const base = JSON.parse(readFileSync(`${dir}/spec-clips.json`, 'utf8')).jobs, deaths = existsSync(`${dir}/spec-deaths.json`) ? JSON.parse(readFileSync(`${dir}/spec-deaths.json`, 'utf8')).jobs : {};
const has = (p) => existsSync(p) && readdirSync(p).length > 0; const J = {};
for (const [k, j] of Object.entries(base)) { if (k.endsWith('-dead')) { if (!existsSync(`${dir}/${j.out}/0.png`)) J[`${k}-fill${round}`] = j; continue; }
  const miss = j.body.directions.filter((d) => !has(`${dir}/${j.out}/${d}`)); if (miss.length) J[`${k}-fill${round}`] = { ...j, out: miss.length === 1 ? `${j.out}/${miss[0]}` : j.out, max: 2 * miss.length, body: { ...j.body, directions: miss } }; }
const D = Object.keys(J).some((k) => k.includes('-dead')) ? {} : deaths; // deaths need the fallen still first
for (const [k, j] of Object.entries(D)) if (!has(`${dir}/${j.out}`)) J[`${k}-fill${round}`] = j;
writeFileSync(`${dir}/spec-fill${round}.json`, JSON.stringify({ conc: 2, jobs: J }, null, 1)); console.log(skin, 'fill', Object.keys(J).length);
