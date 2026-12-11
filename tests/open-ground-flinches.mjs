#!/usr/bin/env node
// ci-step: client-guards | Open-ground flinches - every body from Mill Cellar to Krell's Hold flinches in every facing it is drawn in
// ci-run: node tests/open-ground-flinches.mjs
// ci-run: node tools/mutant-gate.mjs node tests/open-ground-flinches.mjs --selftest
// ════════════════════════════════════════════════════════════════════════
// tests/open-ground-flinches.mjs — A STRUCK MONSTER FLINCHES THE WAY IT FACES (lane/art-gen-1209-monsters, 2026-12-09).
//
// The renderer plays a flinch only in a facing the sheet draws, or one 45° step round (src/world/core/facing.js), so a body with
// gaps flinches sideways or not at all. This lane rolled the missing facings of the open grounds Mill Cellar through Krell's Hold
// (tools/world-art/clip-facings-2026-12-09.mjs). This holds every one of their bodies to a hit clip in all eight facings, less the
// facings named in OWED with the reason no kept roll exists yet. OWED only shrinks.
//
//   node tests/open-ground-flinches.mjs             exit 1 on a facing missing and not owed, or an owed facing now drawn (stale)
//   node tests/open-ground-flinches.mjs --selftest  drops a drawn facing from a real sidecar and owes a drawn one; each rule must name it
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isMain } from './_is-main.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GROUNDS = ['mill_cellar', 'millrace_sewer', 'meadowbrook_thicket', 'coppercap_warrens', 'mosslight_glade', 'wickstead', 'hasks_ford', 'krells_hold'];
const ALL8 = ['s', 'e', 'n', 'w', 'se', 'sw', 'ne', 'nw'];
/** sprite:facing -> why it has no flinch yet */
export const OWED = Object.freeze({
  'rat:n': 'the engine\'s 1 px recoil by design (hunt-scene SC-15)',
  'rat:ne': 'kept off so north has no flinch within one step (tests/hunt-clips HC-1/HC-2 pin the recoil on the rat)',
  'rat:nw': 'kept off so north has no flinch within one step (tests/hunt-clips HC-1/HC-2 pin the recoil on the rat)',
});

export function sidecars() {
  const idx = {};
  for (const set of readdirSync(join(ROOT, 'art/world'))) {
    let files; try { files = readdirSync(join(ROOT, 'art/world', set)); } catch { continue; }
    for (const f of files) if (f.endsWith('.json') && !idx[f.slice(0, -5)]) idx[f.slice(0, -5)] = join(ROOT, 'art/world', set, f);
  }
  return idx;
}

export async function bodies() {
  const G = await import(pathToFileURL(join(ROOT, 'src/data/hunt-grounds.js')).href);
  const A = await import(pathToFileURL(join(ROOT, 'src/data/monster-art.js')).href);
  const out = new Set();
  for (const g of GROUNDS) {
    const m = G.monstersOn(G.OPEN_GROUNDS[g]);
    for (const id of (m instanceof Map ? [...m.keys()] : [...m])) out.add(A.HUNT_ART_ALIAS[id] || id);
  }
  return [...out];
}

/** The findings for these bodies, reading each sidecar through `read` against the `owed` table (the selftest plants a defect in either). */
export function check(ids, idx, read = (p) => JSON.parse(readFileSync(p, 'utf8')), owed = OWED) {
  const bad = [];
  for (const id of ids) {
    if (!idx[id]) { bad.push(`${id}: no sidecar in art/world`); continue; }
    const hit = read(idx[id]).anims.find((a) => a.name === 'hit');
    for (const f of ALL8) {
      const drawn = !!(hit && hit.dirs[f]), isOwed = Object.prototype.hasOwnProperty.call(owed, `${id}:${f}`);
      if (!drawn && !isOwed) bad.push(`${id}: no flinch facing ${f}`);
      if (drawn && isOwed) bad.push(`${id}: stale OWED entry ${f} (now drawn: delete it)`);
    }
  }
  return bad;
}

async function main(argv) {
  const ids = await bodies(), idx = sidecars();
  if (argv.includes('--selftest')) {
    const victim = 'grayjaw';
    const bad = check(ids, idx, (p) => { const j = JSON.parse(readFileSync(p, 'utf8')); if (p === idx[victim]) delete j.anims.find((a) => a.name === 'hit').dirs.ne; return j; });
    const ok = bad.some((l) => l === `${victim}: no flinch facing ne`);
    /* the stale half owes a facing the sheet draws, so it outlives every real OWED entry (OWED only shrinks) */
    const stale = check([victim], idx, undefined, { ...OWED, [`${victim}:ne`]: 'planted' });
    const ok2 = stale.includes(`${victim}: stale OWED entry ne (now drawn: delete it)`);
    console.log(ok && ok2 ? 'open-ground-flinches --selftest: both planted defects caught' : 'open-ground-flinches --selftest: RED, a planted defect passed');
    return ok && ok2 ? 0 : 1;
  }
  const bad = check(ids, idx);
  for (const l of bad) console.log('  ✗ ' + l);
  console.log(bad.length ? `open-ground-flinches: RED (${bad.length})` : `open-ground-flinches: ${ids.length} bodies flinch in every facing (${Object.keys(OWED).length} owed)`);
  return bad.length ? 1 : 0;
}
if (isMain(import.meta.url)) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e); process.exit(2); });
