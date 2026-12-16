#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tools/world-art/skin-looks.mjs — THE FIVE ALL-WEAPON SHOP LOOKS' SOURCES AND LAYS (art thread, 2026-12-15; free, no generation).
//
// Five showpieces drawn on 2026-12-14 in all four weapon types (lane/art-gen-2026-12-14, art/world-src/gen-2026-12-14/skins5): the
// Barrow King, the Bellfounder, the Pyre-Sworn, the Mosslight Stalker and the Frost Reaver. Each look is FOUR sprites, one a weapon
// version (src/data/hunt-outfits.js OUTFIT_VERSIONS): sword and shield (the tank's, the look's own sprite id), two-hander (melee damage),
// bow (the ranger's) and staff (the mage's and the healer's). The rows are the wardrobe looks' shape (wardrobe-looks.mjs), so
// import-wardrobe-2026-12-14.mjs and import-clips.mjs lay them the same way; a look's four sprites share one worn hero set.
//
// Sources: the lane's `clean` frames (flash frames swapped, strays stripped), a re-roll where skins5/<skin>/fixes.json names one
// (the lane's own skins5-pick.mjs rule). The still of a facing is its idle's frame 0. Lays as the wardrobe looks': hit frames 0-4,
// the fall 0 2 4 5 6 8 on s e n w, the swing six frames with the blow (the raw frame furthest from frame 0) on index 3; the blows
// are measured once and kept in skin-lays.json:
//   node tools/world-art/skin-looks.mjs --lays     measure every swing's blow frame and write skin-lays.json
//   node tools/world-art/skin-looks.mjs --check    exit 1 when skin-lays.json is not what the frames measure
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePNG } from './png.mjs';
import { isMain } from '../../tests/_is-main.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const A = 'art/world-src/gen-2026-12-14/skins5/';
const LAYS_FILE = join(HERE, 'skin-lays.json');
const NAME = Object.freeze({ s: 'south', e: 'east', n: 'north', w: 'west', se: 'south-east', sw: 'south-west', ne: 'north-east', nw: 'north-west' });
const FACINGS = Object.keys(NAME);
const CARD = ['s', 'e', 'n', 'w'];
const HERO_FALL = Object.freeze([0, 2, 4, 5, 6, 8]);

/** The four weapon versions: the art's folder, the sprite id's suffix, the roles that wear it and the weapon class its swing follows. */
export const SKIN_VERSIONS = Object.freeze([
  { v: 'sword', suffix: '', roles: ['tank'], swing: 'sword' },
  { v: 'twohand', suffix: '_twohand', roles: ['melee_dps'], swing: 'axe' },
  { v: 'bow', suffix: '_bow', roles: ['ranger'], swing: 'bow' },
  { v: 'staff', suffix: '_staff', roles: ['mage', 'healer'], swing: 'staff' },
]);

/** [key, label, hero set]: one worn set a look, its four versions together. */
export const SKINS = Object.freeze([
  ['barrow_king', 'Barrow King', 'wardrobe5'],
  ['bellfounder', 'Bellfounder', 'wardrobe6'],
  ['pyre_sworn', 'Pyre-Sworn', 'wardrobe7'],
  ['mosslight_stalker', 'Mosslight Stalker', 'wardrobe8'],
  ['frost_reaver', 'Frost Reaver', 'wardrobe9'],
]);
export const SKIN_SETS = Object.freeze(SKINS.map(([, , set]) => set));

/* WALKS THAT DO NOT COME HOME (anim-audit [box]): the Mosslight Stalker's bow swings from upright to level over the south and east walks'
   last frames, so those two facings walk their first frames there and back (raw 0 1 3 4 3 1) in place of wardrobe-looks.mjs WALK_PICK. */
export const WALK_PICKS = Object.freeze({ outfit_mosslight_stalker_bow: Object.freeze({ s: [0, 1, 3, 4, 3, 1], e: [0, 1, 3, 4, 3, 1] }) });
/* IDLES THAT REACH PAST THE STILL (anim-audit [box], limit 4 px): a cape hem or a weapon tip the v3 roll swings wide. In these facings every
   idle frame but the still keeps only the pixels inside the still's own box grown by IDLE_REACH (import-wardrobe-2026-12-14.mjs trimIdle). */
export const IDLE_REACH = 2;
export const IDLE_TRIM = Object.freeze({
  outfit_bellfounder_bow: ['e'], outfit_bellfounder_staff: ['nw'], outfit_mosslight_stalker: ['e'], outfit_mosslight_stalker_twohand: ['w', 'ne'], outfit_frost_reaver: ['n', 'nw'],
});

const fixesOf = (skin) => { const f = join(ROOT, A, skin, 'fixes.json'); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {}; };
/** The accepted folder of one clip facing (the lane's skins5-pick.mjs `src`). */
const src = (skin, fixes, v, clip, f) => { const k = `${v}/${clip}/${NAME[f]}`; return `${A}${skin}/clean/${fixes[k] || k}`; };
/** The PixelLab object a version's accepted frames were animated from: the object of its last idle call in the lane's note.json. */
const objectOf = (skin, v) => { const calls = JSON.parse(readFileSync(join(ROOT, A, skin, 'note.json'), 'utf8')).calls; let o = null; for (const [k, c] of Object.entries(calls)) if (k.startsWith(v + '-idle') && c.object) o = c.object; if (!o) throw new Error('skin-looks: ' + skin + ' ' + v + ' has no idle call in note.json'); return o; };
const LAYS = existsSync(LAYS_FILE) ? JSON.parse(readFileSync(LAYS_FILE, 'utf8')) : {};

/** The swing's six frames around blow frame `b` of `n` raw frames: 0, b/3, 2b/3, b, halfway on, last (hunt-clips.mjs HERO_SWING's rule). */
export const swingLay = (b, n) => [0, Math.floor(b / 3), Math.floor(2 * b / 3), b, Math.floor((b + n - 1) / 2), n - 1];

export const SKIN_LOOKS = Object.freeze(SKINS.flatMap(([key, label, set]) => {
  const fixes = fixesOf(key);
  return SKIN_VERSIONS.map(({ v, suffix, swing }) => {
    const id = 'outfit_' + key + suffix;
    const dirs = (clip, fs, lay) => Object.fromEntries(fs.map((f) => [f, { dir: src(key, fixes, v, clip, f), ...(lay ? { lay: lay(f) } : {}) }]));
    return Object.freeze({
      id, key: key + suffix, look: key, version: v, label, set, shop: 'show', swing, object: objectOf(key, v),
      walkPick: WALK_PICKS[id] || null, idleTrim: IDLE_TRIM[id] || null,
      stills: Object.freeze(Object.fromEntries(FACINGS.map((f) => [f, src(key, fixes, v, 'idle', f) + '/0.png']))),
      clips: {
        idle: dirs('idle', FACINGS), walk: dirs('walk', FACINGS),
        attack: dirs('attack', FACINGS, (f) => (LAYS[id] && LAYS[id][f]) || [0, 1, 3, 5, 6, 8]),
        hit: dirs('hit', FACINGS, () => [0, 1, 2, 3, 4]),
        death: dirs('death', CARD, () => HERO_FALL),
      },
    });
  });
}));

/** The rows import-clips.mjs lays (hunt-clips.mjs format): the swing, the flinch and the fall of every sprite, on its idle still. */
export const SKIN_CLIPS = Object.freeze(SKIN_LOOKS.map((l) => ({ set: l.set, id: l.id, clips: {
  hit: { fps: 12, dirs: l.clips.hit },
  attack: { fps: 10, hit: 3, dirs: l.clips.attack },
  death: { fps: 10, dirs: l.clips.death },
} })));

/* ── the blow of every swing, measured ─────────────────────────────────────────────── */
const frames = (dir) => readdirSync(join(ROOT, dir)).filter((f) => /^\d+\.png$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => decodePNG(readFileSync(join(ROOT, dir, f))));
const differ = (a, b) => { let n = 0; for (let i = 0; i < a.data.length; i += 4) { const oa = a.data[i + 3] > 127, ob = b.data[i + 3] > 127; if (oa !== ob || (oa && (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]))) n++; } return n; };
function measure() {
  const out = {};
  for (const l of SKIN_LOOKS) {
    out[l.id] = {};
    for (const f of FACINGS) {
      const fr = frames(l.clips.attack[f].dir);
      let b = 3, far = -1;
      /* the blow is no earlier than raw frame 3 (the lay's first four frames stay apart) and never the last frame (the recovery) */
      for (let i = 3; i < fr.length - 1; i++) { const d = differ(fr[0], fr[i]); if (d > far) { far = d; b = i; } }
      out[l.id][f] = swingLay(b, fr.length);
    }
  }
  return out;
}

if (isMain(import.meta.url)) {
  const arg = process.argv[2];
  if (process.argv.length !== 3 || !['--lays', '--check'].includes(arg)) { console.error('skin-looks: --lays | --check'); process.exit(2); }
  const want = JSON.stringify(measure(), null, 1) + '\n';
  if (arg === '--lays') { writeFileSync(LAYS_FILE, want); console.log('skin-looks: skin-lays.json written (' + SKIN_LOOKS.length + ' sprites)'); process.exit(0); }
  const ok = existsSync(LAYS_FILE) && readFileSync(LAYS_FILE, 'utf8') === want;
  console.log(ok ? 'skin-looks: skin-lays.json is what the frames measure' : 'skin-looks: skin-lays.json is stale (run --lays)');
  process.exit(ok ? 0 : 1);
}
