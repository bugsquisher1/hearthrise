#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/import-wardrobe-2026-12-14.mjs — THE WARDROBE LOOKS' BODIES (lane/wardrobe-art, 2026-12-14; the five all-weapon looks of skin-looks.mjs, 2026-12-15; free, no generation).
//
//   node tools/world-art/import-wardrobe-2026-12-14.mjs            write the base sheet of every look into art/world/<set>/<id>.{png,json}
//   node tools/world-art/import-wardrobe-2026-12-14.mjs --id outfit_pine_feller   one look
// Then node tools/world-art/import-clips.mjs (the swing, flinch and fall: wardrobe-looks.mjs WARDROBE_CLIPS), tools/world-art/idle-legs.mjs,
// tools/world-art/outfit-masks.mjs (the weapon keys) and tools/world-art/build.mjs.
//
// The base sheet is what every shipped hero's was before its combat clips: the eight rotations (idle frame 0), the walk and the idle, laid
// by port-pixellab.mjs. This tool stages each look's reviewed frames under a temp folder (the rotations, six of the walk's nine frames) and
// calls `port-pixellab.mjs unit` (the idle row is the rotation, the walk six frames, whole-pixel seated on the class anchor) and then
// `port-pixellab.mjs idle` (the v3 idle clip, a ping-pong of four on the still). Sources and lays: wardrobe-looks.mjs.
// Exit 0 · 2 harness error.
// ════════════════════════════════════════════════════════════════════════
import { mkdtempSync, mkdirSync, copyFileSync, readdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { ROOT } from './build.mjs';
import { WARDROBE_LOOKS, WALK_PICK, NAME } from './wardrobe-looks.mjs';
import { SKIN_LOOKS } from './skin-looks.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const PORT = join(ROOT, 'tools/world-art/port-pixellab.mjs');
const FACINGS = Object.keys(NAME);
const pngs = (dir) => readdirSync(join(ROOT, dir)).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b));

/** One look's staged folder: <facing>.png (the rotation), walk/<facing>/<i>.png (the picked frames), idle/<facing>/<i>.png (every frame). */
function stage(look, tmp) {
  const dir = join(tmp, look.key);
  for (const f of FACINGS) {
    mkdirSync(join(dir, 'walk', NAME[f]), { recursive: true });
    mkdirSync(join(dir, 'idle', NAME[f]), { recursive: true });
    /* an all-weapon look (skin-looks.mjs) names each facing's still: its idle's first frame */
    copyFileSync(look.stills ? join(ROOT, look.stills[f]) : join(ROOT, look.still, NAME[f] + '.png'), join(dir, NAME[f] + '.png'));
    const w = look.clips.walk[f].dir, wf = pngs(w);
    WALK_PICK.forEach((k, i) => copyFileSync(join(ROOT, w, wf[k]), join(dir, 'walk', NAME[f], i + '.png')));
    const idle = look.clips.idle[f].dir;
    for (const p of pngs(idle)) copyFileSync(join(ROOT, idle, p), join(dir, 'idle', NAME[f], p));
  }
  return dir;
}

/** A clip folder holding one facing of the staged idle. */
function one(dir, f) {
  const to = join(dir, 'idle-' + f, NAME[f]);
  mkdirSync(to, { recursive: true });
  for (const p of readdirSync(join(dir, 'idle', NAME[f]))) copyFileSync(join(dir, 'idle', NAME[f], p), join(to, p));
  return join(dir, 'idle-' + f);
}

function run(argv) {
  const only = argv.includes('--id') ? argv[argv.indexOf('--id') + 1] : null;
  const held = [];
  const tmp = mkdtempSync(join(tmpdir(), 'wardrobe-'));
  try {
    for (const look of WARDROBE_LOOKS.concat(SKIN_LOOKS)) {
      if (only && look.id !== only) continue;
      const dir = stage(look, tmp);
      const meta = join(tmp, look.key + '.meta.json');
      writeFileSync(meta, JSON.stringify({ name: look.label, source: look.version ? 'lane/art-gen-2026-12-14 (art/world-src/gen-2026-12-14/skins5/' + look.look + '/clean/' + look.version + '), imported by the art thread 2026-12-15' : 'lane/art-gen-2026-12-14 (art/world-src/gen-2026-12-14/import-list.json), imported by lane/wardrobe-art', swing: look.swing }));
      const base = ['--set', look.set, '--id', look.id];
      execFileSync(process.execPath, [PORT, 'unit', ...base, '--dir', dir, '--class', 'character', '--object', look.object, '--hit', '3', '--name', 'S1 ' + look.label + ' (wardrobe)', '--meta', meta], { stdio: 'inherit', cwd: ROOT });
      for (const f of FACINGS) {
        /* a near-static roll (the v3 idles hold still by their prompt) takes the first of these that finds a frame to move */
        for (const min of [12, 8, 4, 2, 1]) {
          try { execFileSync(process.execPath, [PORT, 'idle', ...base, '--clip', one(dir, f), '--min-motion', String(min)], { stdio: 'pipe', cwd: ROOT }); if (min < 12) console.log('  ' + look.id + ' idle ' + f + ': far frame moves ' + min + '+ px'); break; }
          catch (e) {
            if (min > 1) continue;
            /* a roll that never moves the silhouette gives the facing no loop: it holds its still (the druid's idle is one frame in three facings) */
            held.push(look.id + ' idle ' + f); console.log('  ' + look.id + ' idle ' + f + ': the roll never moves the silhouette, the facing holds its still');
          }
        }
      }
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
  if (held.length) console.log('idle held on the still: ' + held.join(', '));
  return 0;
}

if (isMain(import.meta.url)) {
  try { process.exit(run(process.argv.slice(2))); } catch (e) { console.error('import-wardrobe: harness error: ' + (e && e.stack || e)); process.exit(2); }
}
