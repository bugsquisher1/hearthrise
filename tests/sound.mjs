#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/sound.mjs — THE SOUND EFFECTS PLAY FOR THE BIG MOMENTS, ONLY WHEN ASKED FOR AND HEARD (fit bar A4, 2026-12-12)
//
//   SND-1  every row of src/data/sounds.js has its file: an mp3 under 64 KB, named in assets/audio/CREDITS.md
//   SND-2  hunt events: a blow by the viewed hero hits (heavy: crit), one on him hits, someone else's is silent, a status
//          tick is silent; a monster falls (kill), a boss falls (boss), the viewed hero falls (death), another hero's fall
//          is silent; the viewed hero's Level plays levelup, a skill level and another hero's Level do not; a rare drop plays
//   SND-3  a hunt event sounds only while its scene is on screen and it is not a catch-up replay (a reload never bursts)
//   SND-4  asks: an accepted buy/sell/work plays its row, a refusal a press started plays refuse, a background refusal,
//          a closed session and a bad local ask are silent
//   SND-5  the level is the player's two switches, the newest pick any open hero holds; defaults on at 60%
//   SND-6  the player: silent until the page is used (autoplay rules), then each row decoded once; off, volume 0, a hidden
//          page, a row inside its gap and a full set of voices are silent; volume follows the slider
//   SND-4b the watch on a page: an ask the press itself began and the server refused buzzes; a refused ask the game chains on
//          after the press (a later task) is silent; an accepted buy plays buy
//   SND-7  the wiring: the hunt scene hands every new event to huntCue, boot mounts the watch, Settings lists Sound
//
// ci-step: client-guards | Sound - effects for the big moments, only when switched on, heard and asked for
// ci-run: node tests/sound.mjs
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOUNDS, SOUND_DIR, SOUND_ON, SOUND_VOLUME } from '../src/data/sounds.js';
import { huntSoundOf, cueDue, ON_SCREEN_MS, LATE_MS } from '../src/hunt-view/sound-cues.js';
import { askSoundOf, soundLevelOf, mountSoundWatch } from '../src/shell/sound-watch.js';
import { mountSoundPlayer, playSound, mayPlay, MAX_VOICES } from '../src/render/sound.js';
import { SETTINGS } from '../src/data/settings.js';
import { RESIDUE_FIELDS } from '../src/session/residue.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('✗ ' + msg); } };

/* SND-1 */
const credits = readFileSync(join(ROOT, 'assets/audio/CREDITS.md'), 'utf8');
for (const [id, r] of Object.entries(SOUNDS)) {
  const p = join(ROOT, SOUND_DIR, r.file);
  ok(existsSync(p), `SND-1 ${id}: ${r.file} is missing`);
  if (!existsSync(p)) continue;
  const b = readFileSync(p);
  ok(b.length > 500 && b.length < 64 * 1024, `SND-1 ${id}: ${b.length} bytes (a sound is 0.5-64 KB)`);
  ok((b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || b.slice(0, 3).toString() === 'ID3', `SND-1 ${id}: not an mp3`);
  ok(credits.includes(id), `SND-1 ${id}: not named in assets/audio/CREDITS.md`);
}

/* SND-2 */
const units = new Map([[1, { side: 'hero' }], [2, { side: 'hero' }], [10, { hpMax: 100 }], [11, { hpMax: 1000, boss: true }]]);
const r = { viewed: 1, isHero: (u) => (units.get(u) || {}).side === 'hero', isBoss: (u) => !!(units.get(u) || {}).boss, hpMaxOf: (u) => (units.get(u) || {}).hpMax };
const cases = [
  [{ type: 'dmg', u: 1, t: 10, amount: 5 }, 'hit'],
  [{ type: 'dmg', u: 1, t: 10, amount: 60 }, 'crit'],
  [{ type: 'dmg', u: 10, t: 1, amount: 5 }, 'hit'],
  [{ type: 'dmg', u: 2, t: 10, amount: 60 }, null],
  [{ type: 'dmg', u: 1, t: 10, amount: 5, dot: true }, null],
  [{ type: 'dmg', u: 10, t: 1, amount: 0 }, null],
  [{ type: 'kill', u: 1, t: 10 }, 'kill'],
  [{ type: 'kill', u: 1, t: 11 }, 'boss'],
  [{ type: 'kill', u: 10, t: 1 }, 'death'],
  [{ type: 'kill', u: 10, t: 2 }, null],
  [{ type: 'level', u: 1, skill: 'level', level: 5 }, 'levelup'],
  [{ type: 'level', u: 1, skill: 'sword', level: 5 }, null],
  [{ type: 'level', u: 2, skill: 'level', level: 5 }, null],
  [{ type: 'rare_drop', item: 'x' }, 'rare'],
  [{ type: 'miss', u: 1, t: 10 }, null],
];
for (const [ev, want] of cases) ok(huntSoundOf(ev, r) === want, `SND-2 ${JSON.stringify(ev)} -> ${huntSoundOf(ev, r)}, want ${want}`);
ok(huntSoundOf({ type: 'dmg', u: 1, t: 10, amount: 5 }, Object.assign({}, r, { viewed: null })) === null, 'SND-2 no viewed hero: silent');

/* SND-3 */
ok(cueDue(1000, 1000, 990), 'SND-3 an event now, scene just drawn: due');
ok(cueDue(1500, 1000, 990), 'SND-3 an event ahead (it lands later): due');
ok(!cueDue(1000, 1000, 1000 - ON_SCREEN_MS - 1), 'SND-3 a scene not drawn for a while (switched away): silent');
ok(!cueDue(1000, 1000, null), 'SND-3 a scene never drawn: silent');
ok(!cueDue(1000 - LATE_MS - 1, 1000, 990), 'SND-3 a catch-up replay of an old blow: silent');

/* SND-4 */
ok(askSoundOf({ verb: 'shop_buy', result: { ok: true } }, true) === 'buy', 'SND-4 a buy');
ok(askSoundOf({ verb: 'vendor_sell_many', result: { ok: true } }, true) === 'sell', 'SND-4 a sell');
ok(askSoundOf({ verb: 'trade_job', result: { ok: true } }, true) === 'work', 'SND-4 town work');
ok(askSoundOf({ verb: 'talent_spend', result: { ok: true } }, true) === null, 'SND-4 an ask with no row: silent');
ok(askSoundOf({ verb: 'shop_buy', result: { ok: false, error: 'gold' } }, true) === 'refuse', 'SND-4 a pressed refusal');
ok(askSoundOf({ verb: 'tally_view', result: { ok: false, error: 'gold' } }, false) === null, 'SND-4 a background refusal: silent');
ok(askSoundOf({ verb: 'shop_buy', result: { ok: false, error: 'closed' } }, true) === null, 'SND-4 a closed session: silent');

/* SND-5 */
const hero = (res) => ({ record: { residue: res } });
ok(JSON.stringify(soundLevelOf([])) === JSON.stringify({ on: true, volume: 60 }), 'SND-5 defaults: on, 60%');
const lv = soundLevelOf([hero({ sfxVol: { v: 30, at: 5 }, sfxOn: { on: true, at: 9 } }), hero({ sfxVol: { v: 80, at: 7 }, sfxOn: { on: false, at: 3 } })]);
ok(lv.volume === 80 && lv.on === true, 'SND-5 the newest pick of each switch wins: ' + JSON.stringify(lv));
ok(RESIDUE_FIELDS.includes(SOUND_ON.field) && RESIDUE_FIELDS.includes(SOUND_VOLUME.field), 'SND-5 both switches are allowlisted residue');

/* SND-6: a fake Web Audio page */
function fakePage() {
  const listeners = {};
  const made = [];
  class Ctx {
    constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; made.push(this); }
    resume() { this.state = 'running'; return Promise.resolve(); }
    createGain() { return { gain: { value: 1 }, connect() {} }; }
    createBufferSource() { const s = { connect() {}, start: (t) => { s.startedAt = t; this.started.push(s); } }; return s; }
    decodeAudioData(data, okFn) { okFn({ bytes: data.byteLength }); }
  }
  Ctx.prototype.started = [];
  const win = {
    AudioContext: Ctx, document: { hidden: false }, location: { href: 'https://x.test/play.html' },
    addEventListener: (k, fn) => { (listeners[k] = listeners[k] || []).push(fn); },
    removeEventListener: (k, fn) => { listeners[k] = (listeners[k] || []).filter((f) => f !== fn); },
    fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }),
  };
  return { win, made, fire: (k) => (listeners[k] || []).slice().forEach((fn) => fn({})), started: () => Ctx.prototype.started };
}
const page = fakePage();
let level = { on: true, volume: 60 };
const P = mountSoundPlayer(page.win, () => level);
ok(playSound('click') === false && page.made.length === 0, 'SND-6 nothing sounds and no AudioContext exists before the page is used');
page.fire('pointerdown');
await P.loading;
ok(page.made.length === 1 && P.ctx.state === 'running', 'SND-6 the first touch makes and resumes the AudioContext');
ok(P.buffers.size === Object.keys(SOUNDS).length, 'SND-6 every row decoded once: ' + P.buffers.size);
page.fire('pointerdown');
ok(page.made.length === 1, 'SND-6 a second touch makes no second AudioContext');
ok(playSound('levelup') === true, 'SND-6 an unlocked page plays');
const g = page.started().length;
ok(playSound('levelup') === false, 'SND-6 the same row inside its gap is silent');
ok(page.started().length === g, 'SND-6 (nothing started)');
level = { on: false, volume: 60 };
ok(playSound('boss') === false, 'SND-6 switched off: silent');
level = { on: true, volume: 0 };
ok(playSound('boss') === false, 'SND-6 volume 0: silent');
level = { on: true, volume: 60 };
page.win.document.hidden = true;
ok(playSound('boss') === false, 'SND-6 a hidden page: silent');
page.win.document.hidden = false;
P.voices = MAX_VOICES;
ok(!mayPlay(P, 'boss', Date.now() + 10000), 'SND-6 every voice busy: silent');
P.voices = 0;
ok(playSound('boss', 500) === true && page.started().at(-1).startedAt === 0.5, 'SND-6 a delayed cue starts on its own instant');
ok(!mayPlay(P, 'nope', Date.now()), 'SND-6 an unknown row: silent');
ok(mountSoundPlayer({ document: {} }, () => level) && playSound('click') === false, 'SND-6 no Web Audio at all: silence, no throw');


/* SND-4b: the watch on a fake page with a fake ledger */
{
  const page2 = fakePage();
  const docL = {}, ledgerL = new Set();
  page2.win.setTimeout = (fn) => setTimeout(fn, 0);
  page2.win.document = { hidden: false, addEventListener: (k, fn) => { docL[k] = fn; }, removeEventListener() {} };
  const account = { characters: () => [], intents: { subscribe: (fn) => { ledgerL.add(fn); return () => ledgerL.delete(fn); } } };
  const w = mountSoundWatch(page2.win, account);
  page2.fire('pointerdown');
  await new Promise((r) => setTimeout(r, 5));
  const started = () => page2.started().length;
  const send = (kind, e) => ledgerL.forEach((fn) => fn(kind, e));
  const button = { closest: () => ({ disabled: false, getAttribute: () => null }) };
  let n = started();
  docL.click({ target: button });   // the press: click plays
  send('begin', { id: 1, verb: 'shop_buy' });
  ok(started() === n + 1, 'SND-4b a press on a button clicks');
  await new Promise((r) => setTimeout(r, 5));
  send('end', { id: 1, verb: 'shop_buy', result: { ok: false, error: 'gold' } });
  ok(started() === n + 2, 'SND-4b the refused ask the press began buzzes');
  await new Promise((r) => setTimeout(r, 300));
  n = started();
  docL.click({ target: { closest: () => null } });
  await new Promise((r) => setTimeout(r, 5));
  send('begin', { id: 2, verb: 'tally_accept' });   // a follow-up the game chains on in a later task
  send('end', { id: 2, verb: 'tally_accept', result: { ok: false, error: 'busy' } });
  ok(started() === n, 'SND-4b a refused ask the press did not begin is silent');
  send('begin', { id: 3, verb: 'shop_buy' });
  send('end', { id: 3, verb: 'shop_buy', result: { ok: true } });
  ok(started() === n + 1, 'SND-4b an accepted buy plays buy');
  w.destroy();
}

/* SND-7 */
const scene = readFileSync(join(ROOT, 'src/hunt-view/scene.js'), 'utf8');
const onEvent = scene.slice(scene.indexOf('function onEvent('), scene.indexOf('switch (ev.type)', scene.indexOf('function onEvent(')));
ok(/^ {4}huntCue\(ev, \{ start, now, drawnAt, read, isHero, isBoss \}\);/m.test(onEvent), 'SND-7 the hunt scene hands each new event to huntCue (after its dedupe)');
ok(onEvent.indexOf('keys.has(ev.key)') < onEvent.indexOf('huntCue('), 'SND-7 huntCue runs after the once-per-key check');
ok(/mountSoundWatch\(win, account\)/.test(readFileSync(join(ROOT, 'src/app/boot.js'), 'utf8')), 'SND-7 boot mounts the sound watch');
ok(SETTINGS.some((s) => s.id === 'sound.on' && s.category === 'sound') && SETTINGS.some((s) => s.id === 'sound.volume' && s.type === 'slider'), 'SND-7 Settings lists Sound effects and Sound volume');
ok(statSync(join(ROOT, 'tools/audio/make-sfx.mjs')).size > 0, 'SND-7 the recipe ships beside the files');

if (fails) { console.log(`sound: ${fails} failed`); process.exit(1); }
console.log('✓ sound: SND-1..7 green');
