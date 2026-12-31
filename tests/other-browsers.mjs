#!/usr/bin/env node
// mutant-rule-functions: pure
// ════════════════════════════════════════════════════════════════════════
// tests/other-browsers.mjs — WHAT FIREFOX AND SAFARI'S ENGINE DRAW THEIR OWN WAY (played in both 2026-12-25; every page test runs in Chromium).
//
//   node tests/other-browsers.mjs                          the rules
//   node tests/other-browsers.mjs --mutate [--only <words>]   every planted defect must turn a rule RED
//
// ci-step: client-guards | Firefox and Safari's engine - sliders dressed for both, no arrows in number fields, no picture that needs a blend
// ci-run: node tests/other-browsers.mjs
// ci-run: node tools/mutant-gate.mjs node tests/other-browsers.mjs --mutate
//
// mutant-anchors: src/styles/iron-door.css src/styles/iron.css src/styles/iron-social.css src/shell/windows/clan-boss-pane.js
// mutant-writes-tree: no — every mutant is planted into a temp copy of src (tests/_pure-guard.mjs planted)
//
//   OB-1  a slider dressed for one engine is dressed for the other: the knob and the track (the sign-in volume had Firefox's plain white knob)
//   OB-2  no number field of the new interface draws the browser's own white arrows
//   OB-3  a picture laid on with mix-blend-mode is see-through by itself: an engine that skips the blend drew a black sheet over the party's hall
//   OB-4  the Clan Boss with his attacks switched off shows his rewards, not three Counters nobody can learn; switched on, his attacks
//   OB-5  a player's own party stands on the clan's board from its first second in the fight, not after the minute's count
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { sourceQuery } from '../tools/lib/version-stamp.mjs';
import { decodePNG } from '../tools/world-art/png.mjs';
import { runPureGuard } from './_pure-guard.mjs';
import { clanBoss } from './_social-scenes.mjs';

const STYLES = 'src/styles', SOCIAL = 'assets/ui/iron/social';
const PARTS = [['-webkit-slider-thumb', '-moz-range-thumb'], ['-webkit-slider-runnable-track', '-moz-range-track']];
/* a hovered or focused knob is the same knob */
const plain = (sel) => sel.replace(/:is\([^)]*\)|:not\([^)]*\)|:hover|:focus-visible/g, '').trim();

async function pure(base) {
  const fails = [], imp = (p) => import(pathToFileURL(join(base, p)).href + sourceQuery(base));
  const sheets = readdirSync(join(base, STYLES)).filter((f) => f.endsWith('.css')).map((f) => [f, readFileSync(join(base, STYLES, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')]);

  let sliders = 0;
  for (const [f, css] of sheets) {
    const dressed = (part) => new Set([...css.matchAll(new RegExp('([^{};]*)::' + part + '\\b', 'g'))].map((m) => plain(m[1])));
    for (const [webkit, moz] of PARTS) {
      const a = dressed(webkit), b = dressed(moz);
      sliders += a.size;
      for (const s of a) if (!b.has(s)) fails.push('OB-1 ' + f + ': ' + s + ' has no ::' + moz);
      if (webkit.endsWith('thumb')) for (const s of b) if (!a.has(s)) fails.push('OB-1 ' + f + ': ' + s + ' has no ::' + webkit);
    }
  }
  if (sliders < 8) fails.push('OB-1 CONTROL: ' + sliders + ' dressed slider parts read, fewer than the game has');

  const iron = sheets.find(([f]) => f === 'iron.css')[1];
  for (const re of [/:root\[data-ui="iron"\] input::-webkit-inner-spin-button \{[^}]*appearance: none/, /:root\[data-ui="iron"\] input\[type="number"\] \{[^}]*appearance: textfield/]) if (!re.test(iron)) fails.push('OB-2 iron.css has no rule ' + re.source);

  let blended = 0;
  for (const [f, css] of sheets) for (const [, body] of css.matchAll(/\{([^{}]*mix-blend-mode: (?!normal)[^{}]*)\}/g)) for (const [, url] of body.matchAll(/url\('([^']+\.png)'\)/g)) {
    const { width, height, data } = decodePNG(readFileSync(join(base, dirname(join(STYLES, f)), url)));
    let solid = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] === 255) solid++;
    blended++;
    if (solid > width * height / 10) fails.push('OB-3 ' + f + ': ' + url + ' is ' + Math.round(100 * solid / (width * height)) + '% solid without its blend');
  }
  if (!blended) fails.push('OB-3 CONTROL: no blended picture read');

  const { bossModel } = await imp('src/shell/windows/clan-boss-pane.js'), { ATTACK_SWITCH } = await imp('src/data/foe-attacks.js'), was = ATTACK_SWITCH.live;
  const e = { now: new Date().toISOString(), state: {}, gold: 0, characters: [], hunts: [], party: null };
  clanBoss('live')(e);
  const read = (on) => { ATTACK_SWITCH.live = on; const m = bossModel({ read: (k) => e[k] || null }, [], Date.now()); return [m.attacks.length, m.rewards.length]; };
  try {
    for (const [on, want] of [[false, [0, 2]], [true, [3, 0]]]) { const got = read(on); if (String(got) !== String(want)) fails.push('OB-4 attacks ' + (on ? 'on' : 'off') + ': [attacks, rewards] read ' + got + ', want ' + want); }
  } finally { ATTACK_SWITCH.live = was; }
  /* OB-5 this player's own party stands on the clan's board before the minute's count has it, and once only after */
  const at = (hunt, me) => { const m = clone(e); m.clan_boss.fight.members = me ? [{ name: 'Bryn', level: 20, heroes: 4, ms: 1000, points: 5, me: true }] : []; m.name = 'Bryn'; m.hunt = hunt ? { session_id: 's', hunt_id: hunt, ended: false, session: {} } : null;
    m.clan_boss.mine = { ms: 1000, points: 5, falls: 0, may_claim: false, passed: false }; return bossModel({ read: (k) => m[k] || null }, [], Date.now()).members.map((x) => x.name).join(); };
  const rows = [at('great_drain', false), at('great_drain', true), at(null, false)];
  if (rows.join('|') !== 'Bryn|Bryn|') fails.push('OB-5 the clan\'s board reads ' + JSON.stringify(rows));
  return fails;
}

const clone = (o) => JSON.parse(JSON.stringify(o));
const MUTANTS = [
  ['OB-5 a party in the fight waits for the count', 'src/shell/windows/clan-boss-pane.js', '...members];', '].slice(1).concat(members);'],
  ['OB-1 the sign-in volume keeps Firefox\'s own knob', 'src/styles/iron-door.css', '.id-sound > input::-moz-range-thumb', '.id-sound > input::-moz-focus-outer'],
  ['OB-2 the arrows stand in Firefox', 'src/styles/iron.css', ':root[data-ui="iron"] input[type="number"] {', ':root[data-ui="iron"] .hw-menu .hw-amt-n {'],
  ['OB-3 a solid picture under a blend', 'src/styles/iron-social.css', "social/light.png'", "social/hall.png'"],
  ['OB-4 attacks shown while they are off', 'src/shell/windows/clan-boss-pane.js', "stand === 'fell' || !callAttacksOf(CLAN_BOSS.monster) ? []", "stand === 'fell' ? []"],
];

process.exit(await runPureGuard({ guard: 'tests/other-browsers.mjs', green: 'sliders, number fields, the hall\'s light and the Clan Boss without attacks stand in every engine', pure, mutants: MUTANTS, mutate: process.argv.includes('--mutate'), copy: [SOCIAL] }));
