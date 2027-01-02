#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════
// tests/art-in-frames.mjs — HEROES WHOLE IN THEIR FRAMES: in the new look, every hero a window draws has its head, its weapon and both sides of its
// body in view, whatever it wears. Every hero is drawn in the tallest and the widest looks there are, read off the art itself.
//
//   node tests/art-in-frames.mjs [--win=id,id] [--shots DIR]   each window as it opens and each of its tabs, in the look that needs the most room
//   node tests/art-in-frames.mjs --every                       the looks that reach furthest at two sizes, every kind of control pressed too in the first (the night's walk)
//   node tests/art-in-frames.mjs --stages              the reports, recruits, loadouts and profiles, inside their own tests (the night's too)
//   node tests/art-in-frames.mjs --mutate                      every planted defect must turn its rule RED
//
//   AF-1  a hero's own canvas holds the whole of its picture: nothing drawn runs into its edge
//   AF-2  nothing that clips (a stage, a niche, a list that does not scroll there, the window) cuts the picture
//   AF-3  a face in a socket keeps the top of its head
//   AF-4  no line of text with a ground of its own lies over the picture
// Why it exists (Tyler, 2026-12-27, a Santa with no head on the Leaderboards): "why we allowing the head to be cut off here?" The stage was sized for a
// helmet, and every test read words and presses, never pictures.
// Exit: 0 green · 1 a rule failed · 2 harness error.
// ci-step: in-page-74 | Heroes Whole in Their Frames - no window cuts a head or a weapon, the look that needs the most room
// ci-run: node tests/art-in-frames.mjs
// ci-run: node tools/mutant-gate.mjs node tests/art-in-frames.mjs --mutate
// ci-step: in-page-26 | Heroes Whole by night - every kind of control pressed once, four looks, two sizes
// ci-run: node tools/mutant-gate.mjs node tests/art-in-frames.mjs --every
// ci-run: node tools/mutant-gate.mjs node tests/art-in-frames.mjs --stages
// mutant-anchors: src/styles/iron-social.css src/render/outfit-sprite.js src/shell/hero-face.js src/styles/iron-inventory.css
// ═════════════════════════════════════════════════════════════════
import { wait, pageRun, plain, mutate } from './_alpha-windows.mjs';
import { wearing as wear, MEASURE } from './_heroes-whole.mjs';
import { mkdtempSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decodePNG } from '../tools/world-art/png.mjs';
import { HERO_SETS } from '../src/data/world/atlas-sets.js';
import { openManifest } from '../src/data/world/art-budget.js';
import * as S from './_social-scenes.mjs';
import { SKIP, CONTROLS, PRESS, show, WINDOWS, account, apart, ANSWERS, look } from './_window-walk.mjs';

const arg = (k) => (process.argv.find((x) => x.startsWith('--' + k + '=')) || '').split('=')[1];
const EVERY = process.argv.includes('--every');
/* the looks that need the most room, read off the art itself, so a taller hat or a wider blade drawn later is the one walked: the most over the head, the
   furthest out to each side, the widest. The first is every push's */
const LOOKS = (() => {
  const ink = [];
  for (const set of HERO_SETS) {
    const at = (ext) => new URL('../assets/world/atlas-' + set + ext, import.meta.url), img = decodePNG(readFileSync(at('.png')));
    for (const [id, row] of Object.entries(openManifest(JSON.parse(readFileSync(at('.json'), 'utf8'))).sprites)) {
      if (!id.startsWith('outfit_')) continue;
      const [sx, sy] = row.anims.idle.dirs.s[0], [w, h] = row.frame, xs = [], ys = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (img.data[((sy + y) * img.width + sx + x) * 4 + 3] > 40) { xs.push(x); ys.push(y); }
      const l = xs.reduce((a, b) => Math.min(a, b)), rt = xs.reduce((a, b) => Math.max(a, b));
      ink.push({ id, top: ys[0], l, r: rt, wide: rt - l });
    }
  }
  const most = (by) => ink.reduce((a, b) => (by(b) > by(a) ? b : a)).id;
  return [...new Set([most((x) => x.wide / 100 - x.top), most((x) => -x.l), most((x) => x.r), most((x) => x.wide)])];
})();
const SIZES = [{ width: 1366, height: 641 }, { width: 1920, height: 1080 }];

/* the windows as they open in town; a party with a friend's heroes (on a computer its window lists them in words, and the Heroes window draws them); and the same windows in a hunt, 86 px shorter, where they have forms of their own */
const SCENES = [{ at: '', ids: WINDOWS, env: account, each: apart }, { at: ' in a party', ids: ['hunt-party', 'friends', 'characters'], env: S.party() },
  { at: ' in a hunt', ids: ['hunt-party', 'honor', 'inventory', 'character', 'characters'], env: S.inHunt(S.party({ hunting: true })) }];

const wearing = (sprite) => async (page) => { await look('en')(page); await wear(page, sprite); };

async function walk(page, { fails, shot, sprite, size, ids, every, where }) {
  const at = sprite.replace('outfit_', '') + ' ' + size.width + where, seen = new Set(); let read = 0;
  /* the last hunt's report shows itself about a second after the game: a window opened before it would lie under it */
  await wait(page, () => !!document.querySelector('[data-hs-win="hunt-summary"]'), null, 3000);
  for (const id of ids) {
    const judge = async (after) => {
      const r = await page.evaluate(MEASURE), bad = r.bad.filter((x) => !seen.has(x)); read += r.read;
      for (const x of bad) { seen.add(x); fails.push(x.slice(0, 5) + at + ' ' + id + (after ? ' after ' + after : '') + ': ' + x.slice(5)); }
      if (bad.length) await shot(page, [sprite, size.width + where.replace(/ /g, '-'), id, after.replace(/\W+/g, '-')].join('_'));
    };
    if (!(await show(page, id))) { fails.push('AF-1 CONTROL ' + at + ': ' + id + ' did not open'); continue; }
    await page.waitForTimeout(700); await judge(''); await shot(page, sprite + '_' + size.width + where.replace(/ /g, '-') + '_' + id);
    const done = new Set();
    for (let more = true, n = 0; more && n < 60; n++) {
      more = false;
      for (const [i, kind, tab] of await page.evaluate(CONTROLS, [id, SKIP.source])) {
        if (done.has(kind) || !(tab || every)) continue;
        done.add(kind); more = true;
        if (await page.evaluate(PRESS, i)) { await page.waitForTimeout(500); await judge(kind); if (!(await page.evaluate((q) => document.querySelectorAll('[data-hs-win]:not(.is-leaving, [data-hs-win="chat"])').length === 1 && !!document.querySelector('[data-hs-win="' + q + '"]'), id)) && !(await show(page, id))) more = false; }
        break;
      }
    }
  }
  return read;
}

const checks = (overrides, shots, opts) => pageRun(overrides, shots, opts, null, async ({ fails, open, shot }) => {
  const only = arg('win') ? arg('win').split(',') : overrides ? ['honor', 'inventory', 'hunt-party', 'characters'] : null, full = EVERY && !overrides, looks = arg('look') ? ['outfit_' + arg('look')] : full ? LOOKS : LOOKS.slice(0, 1);
  for (const sprite of looks) for (const size of full ? SIZES : SIZES.slice(0, 1)) for (const scene of SCENES) {
    const ids = only ? scene.ids.filter((x) => only.includes(x)) : scene.ids;
    if (!ids.length) continue;
    const { ctx, page, errors, up } = await open({ viewport: size, shippedFonts: true, before: wearing(sprite), mutateEnv: scene.env, ...(scene.each ? { each: scene.each } : {}), answer: { ...ANSWERS, hr_leaderboard: S.board } });
    if (!up) fails.push('AF-1 CONTROL: the game did not come up' + scene.at);
    else if (!(await walk(page, { fails, shot, sprite, size, ids, every: full && sprite === LOOKS[0] && size === SIZES[0], where: scene.at }))) fails.push('AF-1 CONTROL: no hero was read in ' + ids.join() + scene.at);
    if (errors.length) fails.push('AF-1 console errors' + scene.at + ': ' + errors.slice(0, 3).join(' | '));
    await ctx.close();
  }
});

const MUTANTS = [
  ['AF-2 the winners stand a head higher than their wall', 'src/styles/iron-social.css', '.so-step-f { position: absolute; left: 32px; top: -2px; }', '.so-step-f { position: absolute; left: 32px; top: -26px; }'],
  ['AF-1 a portrait is cropped to the body again', 'src/render/outfit-sprite.js', 'export const FIGURE = Object.freeze([0, 0, 64, 60]);', 'export const FIGURE = Object.freeze([13, 15, 42, 45]);'],
  ['AF-3 a face starts under the hair', 'src/shell/hero-face.js', 'at.top - 2, px, px]', 'at.top + 14, px, px]'],
  ['AF-4 the name lies over the blade in the Inventory', 'src/styles/iron-inventory.css', '.hw-doll:has(.hw-stand-fig[data-wide]) { margin-top: calc(13 * var(--m-ap)); }', '.hw-doll:has(.hw-stand-fig[data-wide]) { margin-top: 0; }\n:root[data-ui="iron"] .iv[data-form="short"] .hw-stand-name.hw-stand-name { bottom: 100% !important; }'],
];

async function main() {
  const g = { guard: 'tests/art-in-frames.mjs', green: 'every hero drawn in a window is whole, in the looks that need the most room', pure: null, checks, mutants: MUTANTS, companion: {}, judges: {} };
  if (process.argv.includes('--mutate')) return mutate(g);
  return process.argv.includes('--stages') ? stages() : plain(g);
}

/* THE WINDOWS THAT NEED A STORY (a hunt's report, new recruits, Hunt Preparation, loadouts, a player's profile): their own page tests are played in the
   look that needs the most room, and each picture they take is read by the same rules (tests/_alpha-windows.mjs HR_WORN). Their own rules are theirs. */
const PLAYED = [['hunt-ready'], ['loadouts-iron', '--only', 'LD-1'], ['early-iron', '--only', 'EI-1,EI-32,EI-35'], ['social-iron']];
function stages() {
  let bad = 0;
  for (const [name, ...args] of PLAYED) {
    const r = spawnSync(process.execPath, ['tests/' + name + '.mjs', '--shots', mkdtempSync(join(tmpdir(), 'art-')), ...args], { env: { ...process.env, HR_WORN: LOOKS[0] }, encoding: 'utf8', maxBuffer: 1 << 26 });
    const said = r.stdout.split('\n').filter((l) => /^AF-\d /.test(l)), read = +(/heroes read: (\d+)/.exec(r.stdout) || [])[1] || 0;
    for (const l of said) console.log('  ✗ ' + name + ' ' + l);
    /* why it read none: its own fail lines (a page step that threw ends the page test before it counts; CI 52458328847 named no cause) */
    if (!read) console.log('  ✗ AF-1 CONTROL: no hero was read in ' + name + ' (exit ' + r.status + '): ' + (r.stdout + r.stderr).split('\n').filter((l) => /✗|HARNESS|Error/.test(l)).slice(0, 3).join(' | ').slice(0, 600));
    bad += said.length + (read ? 0 : 1);
  }
  console.log(bad ? 'art-in-frames --stages: ' + bad + ' cut' : 'art-in-frames --stages: every hero in the reports, recruits, loadouts and profiles is whole');
  return bad ? 1 : 0;
}

main().then((code) => process.exit(code));
