#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════
// tests/sound.mjs — THE SOUND EFFECTS PLAY FOR THE BIG MOMENTS, ONLY WHEN ASKED FOR AND HEARD (fit bar A4, 2026-12-12)
//
//   SND-1  every row of src/data/sounds.js has its files (`file` and every `more`): an mp3 under 64 KB, named in assets/audio/CREDITS.md
//   SND-2  hunt events: a blow by the viewed hero hits (heavy: crit), one on him hits, someone else's is silent, a status
//          tick is silent; a monster falls (kill), a boss falls (boss), the viewed hero falls (death), another hero's fall
//          is silent; the viewed hero's Level plays levelup, a skill level and another hero's Level do not; a rare drop plays
//   SND-3  a hunt event sounds only while its scene is on screen and it is not a catch-up replay (a reload never bursts);
//          the scene's cue is a page event (heavy read on the target) and its row is picked from that event's detail
//   SND-4  asks: an accepted buy/sell/work plays its row, a refusal a press started plays refuse, a background refusal,
//          a closed session and a bad local ask are silent
//   SND-5  the level is the player's two switches, the newest pick any open hero holds; defaults off (owner 2026-12-25), at 60%; a player
//          who had set a volume and never pressed Sound stays on; an off press stays off
//   SND-6  the player: MUTED COSTS NOTHING, no AudioContext and no file until the switch is on, and the speaker's own press starts it; silent until the page is used (autoplay rules), then each row decoded once; off, volume 0, a hidden
//          page, a row inside its gap and a full set of voices are silent; volume follows the slider; a row's versions take turns
//   SND-4b the watch on a page: an ask the press itself began and the server refused buzzes; a refused ask the game chains on
//          after the press (a later task) is silent; an accepted buy plays buy
//   SND-7  the wiring: the hunt scene hands every new event to huntCue, boot mounts the watch, Settings lists Sound;
//          the watch, the rules and the player are never a static import of the boot path (SITE-10): the door asks for
//          the watch by URL, the site build bundles it as a runtime entry, the cue reaches it as an event
//
//   SND-9  a big find: the alert centre raises SOUND_CUE with the line's `cue` as the line comes up (a Very Rare or a Signature,
//          src/shell/piece-words.js), once, and never for a line the player switched off
//   SND-10 every hunting ground has its background sound: a mix of loops that exist, each file long enough to join its own start, under 128 KB
//          and named in CREDITS.md; the called, hall, Tower, catacomb and practice grounds resolve too; the town changes with its hour
//   SND-15 no birds underground (owner 2026-12-26, birdsong in the Sewer): a map with no sky, and a stone place with no wind, plays no outdoor
//          loop; the brook and the leaves are made without the birds their recordings hold, and the filter takes a whistle out and leaves the water
//   SND-11 the background sound: nothing is fetched before the first press or before the effects' files; then only the place's own loops, looped
//          over whole laps; a new place fades the old one out; off, Sound off, volume 0, a hidden page: no source runs
//   SND-8  a chime (boss, Level, rare, buy, sell) that played leaves one line in the chat's System tab, and nothing else does
//   SND-12 every recording the sounds are cut from (art/audio-src) is a row of assets/audio/CREDITS.md with its source page, and no recipe has an
//          oscillator in it (owner 2026-12-25: "too beepy", "TOO retro")
//
//   SND-13 the music: every track has its file and its credit; nothing is asked for while muted, at Music Volume 0 or before a place has been heard
//          a while; one track at a time, with a rest of minutes after it; held in a hidden tab, stopped by the switch
//   SND-16 the whole party is heard (2026-12-27: only the viewed hero made a sound): another hero's blow plays its own weapon's sound further off, with its own
//          gap, never on the last voices; a heal, a shield raised, a blow caught on the shield, the Challenge, a heavy attack drawn back and one broken off
//          play; a tick, a bite of food and a monster's quick spell do not; a leap's sound waits for the landing
//   SND-17 the town's work: every job's sound is a `late` row the town names; one stroke is one sound, the hero's own always and the nearest of the others with a gap between, from its own side,
//          none far off or first seen late; it takes Background Sound's share; a late row's files are asked for once, when first wanted; a district adds to
//          the town's air and what both have plays on
//   SND-18 a layer of single sounds (drips, picks, creaks, ice) never loops: one at a time, never the same twice running, no fixed time between them, each
//          inside its file, and it ends with its place
//   SND-14 the speaker stands in the icon row on both looks, says its state, and a press turns the switch for every hero
//
// ci-step: client-guards | Sound - effects for the big moments, only when switched on, heard and asked for
// ci-run: node tests/sound.mjs
// ════════════════════════════════════════════════════════════════════════
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAlertCenter } from '../src/shell/alerts.js';
import { SOUNDS, SOUND_KIND, SOUND_DIR, FAR, AMBIENT_ON, AMBIENT_VOLUME, MUSIC_VOLUME, ASK_LATE_MS, blowSoundOf } from '../src/data/sounds.js';
import { SOUND_ON, SOUND_VOLUME } from '../src/data/sound-switches.js';
import { huntSoundOf, mateSoundOf, farSoundOf, cueDelayOf, cueDue, cueSoundOf, edgeOf, ON_SCREEN_MS, LATE_MS } from '../src/hunt-view/hunt-sounds.js';
import { huntCue } from '../src/hunt-view/sound-cues.js';
import { weightOf } from '../src/hunt-view/combat-juice.js';
import { SOUND_CUE } from '../src/data/sound-switches.js';
import { TRACKS, PLAYLISTS, REST_S, FIRST_S, MUSIC_DIR } from '../src/data/music.js';
import { MUSIC } from '../src/data/credits.js';
import { createMusic } from '../src/render/music.js';
import { RUNTIME_MODULES } from '../tools/lib/site-delivery.mjs';
import { cueLine, askLine, createBlessedNote, createLevelNote } from '../src/shell/sound-lines.js';
import { ChatStore } from '../src/social/chat-store.js';
import { askSoundOf, soundLevelOf, mountSoundWatch } from '../src/shell/sound-watch.js';
import { mountSoundPlayer, playSound, mayPlay, MAX_VOICES } from '../src/render/sound.js';
import { mixOf, ambientGain, createAmbience } from '../src/render/ambience.js';
import { createJobCues, districtAt } from '../src/world/job-cues.js';
import { ROLE_KEYS } from '../src/data/hunt-roles.js';
import { TRADES, STRIKES, FISHING } from '../src/data/world/town/at-work.js';
import { DISTRICTS as TOWN_PARTS, WEST } from '../src/data/world/town/plan.js';
import { AMBIENCE_DIR, DISTRICTS, HOME, LAYERS, LOOP_LEAD_S, PLACES, TOWN, TOWN_NIGHT } from '../src/data/ambience.js';
import { HUNT_INDEX, HUNTS } from '../src/data/hunts.js';
import { ITEMS } from '../src/data/items.js';
import { MONSTERS } from '../src/data/monsters.js';
import { WORLD_MAPS, STAGED_MAPS } from '../src/data/world/maps/index.js';
import { withoutBirds } from '../tools/audio/birdless.mjs';
import { noiseOf } from '../tools/audio/wav.mjs';
import { SETTINGS } from '../src/data/settings.js';
import { RESIDUE_FIELDS } from '../src/session/residue.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('✗ ' + msg); } };

/* SND-1 */
const credits = readFileSync(join(ROOT, 'assets/audio/CREDITS.md'), 'utf8');
for (const [id, file] of Object.entries(SOUNDS).flatMap(([id, r]) => [r.file, ...r.more].map((f) => [id, f]))) {
  const p = join(ROOT, SOUND_DIR, file);
  ok(existsSync(p), `SND-1 ${id}: ${file} is missing`);
  if (!existsSync(p)) continue;
  const b = readFileSync(p);
  ok(b.length > 500 && b.length < 64 * 1024, `SND-1 ${id}: ${b.length} bytes (a sound is 0.5-64 KB)`);
  ok((b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || b.slice(0, 3).toString() === 'ID3', `SND-1 ${id}: not an mp3`);
  ok(credits.includes(file.replace('.mp3', '')), `SND-1 ${file}: not named in assets/audio/CREDITS.md`);
}

/* SND-2 */
const units = new Map([[1, { side: 'hero' }], [2, { side: 'hero' }], [10, { hpMax: 100 }], [11, { hpMax: 1000, boss: true }]]);
const r = { viewed: 1, weapon: 'sword', isHero: (u) => (units.get(u) || {}).side === 'hero', isBoss: (u) => !!(units.get(u) || {}).boss, hpMaxOf: (u) => (units.get(u) || {}).hpMax };
const cases = [
  [{ type: 'dmg', u: 1, t: 10, amount: 5 }, 'hit_blade'],
  [{ type: 'dmg', u: 1, t: 10, amount: 5, element: 'frost' }, 'hit_frost'],
  [{ type: 'dmg', u: 1, t: 10, amount: 60 }, 'hit_blade'],
  [{ type: 'dmg', u: 1, t: 10, amount: 6, crit: true }, 'crit'],
  [{ type: 'dmg', u: 1, t: 10, amount: 6, crit: true, dot: true }, null],
  [{ type: 'dmg', u: 10, t: 1, amount: 5 }, 'hurt'],
  [{ type: 'dmg', u: 2, t: 10, amount: 60, crit: true }, null],
  [{ type: 'dmg', u: 1, t: 10, amount: 5, dot: true }, null],
  [{ type: 'dmg', u: 10, t: 1, amount: 0 }, null],
  [{ type: 'kill', u: 1, t: 10 }, 'kill'],
  [{ type: 'kill', u: 1, t: 11 }, 'boss'],
  [{ type: 'kill', u: 10, t: 1 }, 'death'],
  [{ type: 'kill', u: 10, t: 2 }, null],
  [{ type: 'level', u: 1, skill: 'level', level: 5 }, 'levelup'],
  [{ type: 'level', u: 1, skill: 'sword', level: 5 }, null],
  [{ type: 'level', u: 2, skill: 'level', level: 5 }, null],
  [{ type: 'rare_drop', piece: 'x' }, 'rare'],
  [{ type: 'rare_drop', item: 'steel_belt' }, null],   // plain gear no hero needs is no find (find-worth.js)
  /* Spirit Blades: each striking ability sounds as its blades strike; Dead Center is one sound, its cast's, whoever makes it */
  [{ type: 'dmg', u: 1, t: 10, amount: 5, ability: 'three_ways' }, 'hit_arrow'],
  [{ type: 'dmg', u: 1, t: 10, amount: 5, ability: 'stuck_fast' }, 'hit_axe'],
  [{ type: 'dmg', u: 1, t: 10, amount: 5, ability: 'dead_center' }, null],
  [{ type: 'cast', u: 2, t: 10, ability: 'dead_center' }, 'together'],
  [{ type: 'cast', u: 1, t: 1, ability: 'frozen_blades' }, 'hit_frost'],
  [{ type: 'cast', u: 2, t: 2, ability: 'frozen_blades' }, null],
  [{ type: 'cast', u: 1, t: 10, ability: 'power_strike' }, null],
  [{ type: 'miss', u: 1, t: 10 }, null],
];
const rOf = (ev) => Object.assign({}, r, { heavy: weightOf(ev, r.isHero(ev.t), r.hpMaxOf(ev.t)) });
for (const [ev, want] of cases) ok(huntSoundOf(ev, rOf(ev)) === want, `SND-2 ${JSON.stringify(ev)} -> ${huntSoundOf(ev, rOf(ev))}, want ${want}`);
ok(huntSoundOf({ type: 'dmg', u: 1, t: 10, amount: 5 }, Object.assign({}, r, { viewed: null })) === null, 'SND-2 no viewed hero: silent');

/* SND-3 */
ok(cueDue(1000, 1000, 990), 'SND-3 an event now, scene just drawn: due');
ok(cueDue(1500, 1000, 990), 'SND-3 an event ahead (it lands later): due');
ok(!cueDue(1000, 1000, 1000 - ON_SCREEN_MS - 1), 'SND-3 a scene not drawn for a while (switched away): silent');
ok(!cueDue(1000, 1000, null), 'SND-3 a scene never drawn: silent');
ok(!cueDue(1000 - LATE_MS - 1, 1000, 990), 'SND-3 a catch-up replay of an old blow: silent');
{
  const raised = [];
  class CE { constructor(type, o) { this.type = type; this.detail = o.detail; } }
  const pg = { CustomEvent: CE, dispatchEvent: (e) => raised.push(e) };
  const at = { start: 1000, now: 1000, drawnAt: 990, read: { viewed: 1, units }, isHero: r.isHero, isBoss: r.isBoss };
  const d = huntCue({ type: 'dmg', u: 1, t: 10, amount: 6, crit: true }, at, pg);
  ok(raised.length === 1 && raised[0].type === SOUND_CUE && raised[0].detail === d, 'SND-3 the scene raises one SOUND_CUE event per new event');
  ok(d.heavy === true && cueSoundOf(d) === 'crit', 'SND-3 a critical hit by the viewed hero cues crit: ' + cueSoundOf(d));
  ok(cueSoundOf(huntCue({ type: 'dmg', u: 1, t: 10, amount: 60 }, at, pg)) === 'hit', 'SND-3 a hit that is not critical, however big, by a weapon the page does not know cues hit');
  ok(cueSoundOf(huntCue({ type: 'dmg', u: 1, t: 10, amount: 5 }, Object.assign({}, at, { read: { viewed: 1, units, worn: { weapon: 'magic' }, blades: { item: 'iron_spirit_blades', ghost: false } } }), pg)) === 'hit_blade', 'SND-3 Spirit Blades strike as blades, not as a wand');
  const armed = huntCue({ type: 'dmg', u: 1, t: 10, amount: 6, crit: true }, Object.assign({}, at, { read: { viewed: 1, units, worn: { weapon: 'hammer' } } }), pg);
  ok(cueSoundOf(armed) === 'crit' && edgeOf(armed, 'crit') === 'hit_blunt' && edgeOf(armed, 'kill') === null, 'SND-3 a critical hit sounds its weapon too');
  for (const w of new Set(Object.values(ITEMS).filter((i) => i.type === 'weapon' && i.weaponType).map((i) => i.weaponType))) ok(blowSoundOf(null, w) !== 'hit', 'SND-3 weapon type ' + w + ' has no sound of its own');
  ok(cueSoundOf(huntCue({ type: 'kill', u: 1, t: 11 }, Object.assign({}, at, { drawnAt: 1000 - ON_SCREEN_MS - 1 }), pg)) === null, 'SND-3 a cue from a scene off screen is silent');
  ok(cueSoundOf(huntCue({ type: 'kill', u: 1, t: 11 }, Object.assign({}, at, { start: 1000 - LATE_MS - 1 }), pg)) === null, 'SND-3 a catch-up cue is silent');
  ok(cueSoundOf(huntCue({ type: 'kill', u: 1, t: 11 }, at, {})) === 'boss', 'SND-3 a page with no events: no throw');
}

/* SND-4 */
ok(askSoundOf({ verb: 'shop_buy', result: { ok: true } }, true) === 'buy', 'SND-4 a buy');
ok(askSoundOf({ verb: 'vendor_sell_many', result: { ok: true } }, true) === 'sell', 'SND-4 a sell');
ok(askSoundOf({ verb: 'trade_job', result: { ok: true } }, true) === 'work', 'SND-4 town work');
ok(askSoundOf({ verb: 'talent_learn', result: { ok: true } }, true) === 'learn' && askSoundOf({ verb: 'equip', result: { ok: true } }, true) === 'wear' && askSoundOf({ verb: 'cache_open', result: { ok: true } }, true) === 'open' && askSoundOf({ verb: 'farm_plant', result: { ok: true } }, true) === 'dig', 'SND-4 gear, a Talent, a cache, the farm');
ok(askSoundOf({ verb: 'talent_build', result: { ok: true } }, true) === null, 'SND-4 an ask with no row: silent');
ok(askSoundOf({ verb: 'shop_buy', result: { ok: false, error: 'gold' } }, true) === 'refuse', 'SND-4 a pressed refusal');
ok(askSoundOf({ verb: 'shop_buy', result: { ok: true } }, false) === null, 'SND-4 a buy the press did not start (a follow-up): silent');
ok(askSoundOf({ verb: 'shop_buy', ms: ASK_LATE_MS + 1, result: { ok: true } }, true) === null && askSoundOf({ verb: 'shop_buy', ms: 300, result: { ok: true } }, true) === 'buy', 'SND-4 a slow answer is silent, a quick one plays');
ok(askSoundOf({ verb: 'market_list', result: { ok: true } }, true) === 'loot', 'SND-4 a listing is no sale');
ok(askSoundOf({ verb: 'tally_view', result: { ok: false, error: 'gold' } }, false) === null, 'SND-4 a background refusal: silent');
ok(askSoundOf({ verb: 'shop_buy', result: { ok: false, error: 'closed' } }, true) === null, 'SND-4 a closed session: silent');

/* SND-5 */
const hero = (res) => ({ record: { residue: res } });
ok(JSON.stringify(soundLevelOf([])) === JSON.stringify({ on: false, volume: 60 }), 'SND-5 defaults: muted, 60%');
ok(soundLevelOf([hero({ sfxVol: { v: 40, at: 5 } })]).on === true, 'SND-5 a player who set a volume and never pressed Sound keeps their sound');
ok(soundLevelOf([hero({ sfxVol: { v: 40, at: 5 }, sfxOn: { on: false, at: 2 } })]).on === false, 'SND-5 an off press is off, whatever the volume');
const lv = soundLevelOf([hero({ sfxVol: { v: 30, at: 5 }, sfxOn: { on: true, at: 9 } }), hero({ sfxVol: { v: 80, at: 7 }, sfxOn: { on: false, at: 3 } })]);
ok(lv.volume === 80 && lv.on === true, 'SND-5 the newest pick of each switch wins: ' + JSON.stringify(lv));
ok(RESIDUE_FIELDS.includes(SOUND_ON.field) && RESIDUE_FIELDS.includes(SOUND_VOLUME.field) && RESIDUE_FIELDS.includes(AMBIENT_ON.field) && RESIDUE_FIELDS.includes(AMBIENT_VOLUME.field) && RESIDUE_FIELDS.includes(MUSIC_VOLUME.field) && SOUND_ON.heldBy.every((f) => RESIDUE_FIELDS.includes(f)), 'SND-5 the switches are allowlisted residue');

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
  return { win, made, fire: (k, e = {}) => (listeners[k] || []).slice().forEach((fn) => fn(e)), started: () => Ctx.prototype.started };
}
const page = fakePage();
let level = { on: true, volume: 60 };
const P = mountSoundPlayer(page.win, () => level);
ok(playSound('click') === false && page.made.length === 0, 'SND-6 nothing sounds and no AudioContext exists before the page is used');
{
  const was = level;
  for (const off of [{ on: false, volume: 60 }, { on: true, volume: 0 }]) { level = off; page.fire('pointerdown'); page.fire('click'); P.wake(); }
  ok(page.made.length === 0 && P.loading === null, 'SND-6 muted: no AudioContext, no file');
  level = was; P.wake();
  ok(page.made.length === 1 && P.loading !== null, 'SND-6 the speaker\'s press starts it at once');
}
page.fire('pointerdown');
await P.loading;
ok(page.made.length === 1 && P.ctx.state === 'running', 'SND-6 the first touch makes and resumes the AudioContext');
ok(P.buffers.size === Object.values(SOUNDS).filter((s) => !s.late).length, 'SND-6 every row but the late ones decoded once: ' + P.buffers.size);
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
{
  const want = 1 + SOUNDS.kill.more.length, heard = [];
  ok(want === 3 && P.buffers.get('kill').length === want, 'SND-6 a creature\'s fall has three versions, each decoded');
  for (let i = 0; i < 30; i++) { P.voices = 0; P.last.delete('kill'); ok(playSound('kill') === true, 'SND-6 kill plays'); heard.push(page.started().at(-1).buffer); }
  ok(new Set(heard).size === want && heard.every((b, i) => b !== heard[i - 1]), 'SND-6 every version is heard, never one twice running');
}
ok(mountSoundPlayer({ document: {} }, () => level) && playSound('click') === false, 'SND-6 no Web Audio at all: silence, no throw');


/* SND-10 */
for (const id of Object.keys(HUNT_INDEX)) {
  const m = mixOf({ scene: 'hunt', huntId: id });
  ok(m && Object.keys(m).length > 0 && Object.keys(m).every((l) => LAYERS[l]), 'SND-10 ' + id + ' has no background sound (src/data/ambience.js PLACES)');
}
for (const h of Object.values(HUNTS)) ok(PLACES[h.id], 'SND-10 the hunting ground ' + h.id + ' has no row of its own');
ok(mixOf({ scene: 'hunt', huntId: 'millrace_sewer_called' }) === PLACES.millrace_sewer && mixOf({ scene: 'home' }) === HOME && mixOf({ scene: null }) === null, 'SND-10 a called ground, home, nowhere');
ok(mixOf({ scene: 'town' }) === TOWN && mixOf({ scene: 'town', night: true }) === TOWN_NIGHT, 'SND-10 crickets sing at night');
for (const [id, l] of Object.entries(LAYERS)) {
  const p = join(ROOT, AMBIENCE_DIR, l.file), size = existsSync(p) ? statSync(p).size : 0;
  ok(size > 0 && size < 128 * 1024, `SND-10 ${id}: ${size} bytes`);
  const long = size / (l.cuts ? 3000 : 4000);
  ok(long >= l.sec + LOOP_LEAD_S, `SND-10 ${id}: ${long.toFixed(1)} s of sound at ${l.cuts ? 24 : 32} kbps, a lap of ${l.sec} s needs its lead`);
  ok(credits.includes(l.file.replace('.mp3', '')), `SND-10 ${l.file}: not named in assets/audio/CREDITS.md`);
}

/* SND-15 */
{
  const outdoors = ['birds', 'brook', 'crickets', 'leaves', 'marsh', 'wind', 'wind_low'];
  const below = Object.keys(HUNT_INDEX).filter((id) => {
    const map = [...WORLD_MAPS, ...STAGED_MAPS].find((m) => (m.hunts || []).includes(id)), m = mixOf({ scene: 'hunt', huntId: id });
    return map && (map.outdoor === false || (m.hollow && !m.wind && !m.wind_low));
  });
  ok(['mill_cellar', 'millrace_sewer', 'coppercap_warrens', 'unmarked_catacombs', 'catacomb_flooded_wing', 'cobalt_delvings', 'the_icehouse'].every((id) => below.includes(id)), 'SND-15 the grounds with no sky are found: ' + below);
  for (const id of below) ok(!outdoors.some((l) => l in mixOf({ scene: 'hunt', huntId: id })), 'SND-15 ' + id + ' is under a roof and plays ' + Object.keys(mixOf({ scene: 'hunt', huntId: id })));
  const recipe = readFileSync(join(ROOT, 'tools/audio/make-ambience.mjs'), 'utf8');
  for (const [id, old] of [['brook', '8ae7d7d9f858'], ['leaves', '17382cd59598']]) {
    ok(new RegExp(`^  ${id}: .*c\\.birdless\\(c\\.real\\('loop-${id}'`, 'm').test(recipe), `SND-15 the ${id} loop is cut without its birds`);
    ok(createHash('sha256').update(readFileSync(join(ROOT, AMBIENCE_DIR, LAYERS[id].file))).digest('hex').slice(0, 12) !== old, `SND-15 ${LAYERS[id].file} is the cut with birds in it: run tools/audio/make-ambience.mjs ${id}`);
  }
  /* four seconds of water, and a bird over a fifth of it */
  const rate = 24000, hiss = noiseOf(7), water = Float32Array.from({ length: 4 * rate }, () => 0.2 * hiss()), sung = water.map((v, i) => v + (i % rate < rate / 5 ? 0.4 * Math.sin(2 * Math.PI * 3000 * i / rate) : 0));
  const note = (x) => { let a = 0, b = 0; for (let i = 0; i < rate / 5; i++) { a += x[i] * Math.sin(2 * Math.PI * 3000 * i / rate); b += x[i] * Math.cos(2 * Math.PI * 3000 * i / rate); } return Math.hypot(a, b) / (rate / 10); };
  const loud = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length), clean = withoutBirds(sung, rate);
  ok(note(sung) > 0.35 && note(clean) < 0.04, 'SND-15 the bird is gone: ' + note(sung).toFixed(3) + ' to ' + note(clean).toFixed(3));
  ok(loud(clean) > 0.75 * loud(water), 'SND-15 the water stays: ' + (loud(clean) / loud(water)).toFixed(2));
}

/* SND-11 */
{
  const lvl = { on: true, volume: 100, ambientOn: true, ambient: 100 };
  ok(ambientGain(lvl) > ambientGain({ ...lvl, ambient: 50 }) && ambientGain({ ...lvl, ambient: 50 }) > 0, 'SND-11 the slider turns it down');
  ok(ambientGain(lvl) <= 0.28, `SND-11 the background sound at full volume is ${ambientGain(lvl)}: Tyler had it turned down to 0.28 (2026-12-27)`);
  ok([{ on: false }, { ambientOn: false }, { volume: 0 }, { ambient: 0 }, { ambientOn: undefined }].every((o) => ambientGain({ ...lvl, ...o }) === 0), 'SND-11 off is off');
  const asked = [], live = new Set();
  const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
  const ctx = { state: 'running', currentTime: 0, decodeAudioData: (d, okFn) => okFn({}), createGain: () => ({ gain: param(), connect() {} }), createStereoPanner: () => ({ pan: { value: 0 }, connect() {} }),
    createBufferSource: () => { const s = { connect() {}, start() { live.add(s); }, stop() { live.delete(s); } }; return s; } };
  let P2 = null, at = { scene: 'hunt', huntId: 'the_icehouse' }, l = lvl, filesIn = null;
  const doc = { hidden: false, hasFocus: () => true };
  const win = { document: doc, location: { href: 'https://x.test/play.html' }, fetch: async (u) => { asked.push(u.match(/ambience\/(.+)\.mp3/)[1]); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; } };
  const air = createAmbience({ win, sound: () => P2, level: () => l, place: () => at });
  const beds = () => [...live].filter((s) => s.loop).length, settle = () => new Promise((r) => setTimeout(r, 15));
  air.tick(); await settle();
  ok(!asked.length, 'SND-11 nothing is fetched before the first press');
  P2 = { ctx, out: {}, loading: new Promise((r) => { filesIn = r; }) };
  air.tick(); await settle();
  ok(!asked.length, 'SND-11 the sound effects\' files come first');
  filesIn(); await settle();
  ok(asked.join() === 'hollow,ice' && beds() === 2, 'SND-11 only the place\'s own loops, a bed on two sides: ' + asked + ' ' + beds());
  ok([...live].every((s) => !s.loop || +(s.loopEnd - s.loopStart).toFixed(6) === 17), 'SND-11 a loop is one whole lap');
  air.tick(); await settle();
  ok(beds() === 2 && asked.length === 2, 'SND-11 the same place: nothing starts again');
  at = { scene: 'town' }; const old = [...live];
  air.tick(); await settle();
  ok(old.every((s) => !live.has(s)) && live.size === 6, 'SND-11 a new place takes over: ' + live.size);
  for (const [why, off, on] of [['a hidden page', () => { doc.hidden = true; }, () => { doc.hidden = false; }], ['Background Sound off', () => { l = { ...lvl, ambientOn: false }; }, () => { l = lvl; }],
    ['Sound off', () => { l = { ...lvl, on: false }; }, () => { l = lvl; }], ['another window in use', () => { l = { ...lvl, back: false }; doc.hasFocus = () => false; }, () => { l = lvl; doc.hasFocus = () => true; }]]) {
    off(); air.tick(); await settle();
    ok(live.size === 0 && air.playing === 0, 'SND-11 ' + why + ': no source runs');
    on(); air.tick(); await settle();
    ok(live.size === 6, 'SND-11 ' + why + ', then back: it plays');
  }
  doc.hidden = true; l = { ...lvl, back: true }; air.tick(); await settle();
  ok(live.size === 6, 'SND-11 a hidden page, sound in background picked: it plays on');
  doc.hidden = false; l = lvl;
  at = { scene: 'hunt', huntId: 'the_icehouse' }; air.tick(); at = { scene: 'home' }; air.tick(); await settle();
  ok(air.playing === 2 && live.size === 2, 'SND-11 a place left before its loops land never plays over the next: ' + live.size);
  air.stop();
  ok(live.size === 0, 'SND-11 stop ends every source');
}

/* SND-18: an hour of drips, a second at a time */
{
  const plays = [], param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
  const ctx = { state: 'running', currentTime: 0, decodeAudioData: (d, okFn) => okFn({}), createGain: () => ({ gain: param(), connect() {} }), createStereoPanner: () => ({ pan: { value: 0 }, connect() {} }),
    createBufferSource: () => { const s = { playbackRate: { value: 1 }, connect() {}, start(t, at, len) { if (!s.loop) plays.push({ s, t, at, len: len / s.playbackRate.value }); }, stop(t) { s.stopped = t; } }; return s; } };
  let at = { scene: 'hunt', huntId: 'millrace_sewer' };
  const win = { document: { hidden: false }, location: { href: 'https://x.test/play.html' }, fetch: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) }) };
  const air = createAmbience({ win, sound: () => ({ ctx, out: {} }), level: () => ({ on: true, volume: 100, ambientOn: true, ambient: 100 }), place: () => at });
  air.tick(); await new Promise((r) => setTimeout(r, 15));
  for (let t = 1; t < 3600; t++) { ctx.currentTime = t; air.tick(); }
  const { cuts, rest } = LAYERS.drips, rests = plays.slice(1).map((p, i) => p.t - plays[i].t - plays[i].len);
  ok(plays.length > 300 && rests.every((x) => x > rest[0] - 1e-6 && x < rest[1] + 1e-6), 'SND-18 one drip at a time, after a rest: ' + plays.length);
  ok(new Set(plays.map((p) => p.at)).size === cuts.length && plays.every((p, i) => !i || p.at !== plays[i - 1].at), 'SND-18 every drip is heard, never one twice running');
  ok(new Set(rests.map((x) => x.toFixed(1))).size > 20, 'SND-18 no fixed time between them');
  const last = plays.at(-1);
  at = { scene: 'home' }; air.tick();
  ok(last.s.stopped > 0, 'SND-18 what was set out ends with its place');
  air.stop();
  for (const [id, l] of Object.entries(LAYERS)) if (l.cuts) ok(l.cuts.length > 2 && l.gain < 1 && l.rest[1] > 2 * l.rest[0] && l.cuts.every(([a, n], i) => n > 0.5 && a + n <= (l.cuts[i + 1] || [l.sec + 2 * LOOP_LEAD_S])[0]), 'SND-18 ' + id + ': its cuts lie apart in its file, and it sits lower than a bed');
}

/* SND-16 */
{
  const party = new Map([[1, { role: 'tank' }], [2, { role: 'ranger' }], [4, { role: 'melee_dps', weapon: 'hammer' }], [3, { role: 'healer' }]]), us = new Map([...units, [3, { side: 'hero' }], [4, { side: 'hero' }]]);
  const at = { start: 1000, now: 1000, drawnAt: 990, read: { viewed: 1, units: us, heroes: party, worn: { weapon: 'sword', shield: true } }, isHero: (u) => (us.get(u) || {}).side === 'hero', isBoss: r.isBoss };
  const d = (ev, o = {}) => ({ ev, at: { ...at, ...o }, heavy: false }), arrow = { type: 'dmg', u: 2, t: 10, amount: 5 };
  ok(farSoundOf(d(arrow)) === 'hit_arrow' && farSoundOf(d({ ...arrow, u: 3 })) === 'hit_magic' && farSoundOf(d({ ...arrow, u: 4 })) === 'hit_blunt' && Object.keys(ROLE_KEYS).every((k) => mateSoundOf(arrow, { viewed: 1, isHero: at.isHero }, () => k) !== 'hit') && farSoundOf(d({ ...arrow, element: 'ember' })) === 'hit_fire', 'SND-16 another hero\'s blow is its own weapon\'s');
  ok([{ ...arrow, dot: true }, { ...arrow, u: 1 }, { type: 'dmg', u: 10, t: 2, amount: 5 }].every((ev) => farSoundOf(d(ev)) === null) && farSoundOf(d(arrow, { drawnAt: 1000 - ON_SCREEN_MS - 1 })) === null, 'SND-16 no tick, no blow of the viewed hero\'s, no monster\'s, none off screen');
  ok(mateSoundOf(arrow, { viewed: null, isHero: at.isHero }, () => 'ranger') === null, 'SND-16 no viewed hero: silent');
  for (const [ev, want] of [
    [{ type: 'heal', u: 3, t: 1, amount: 9, ability: 'greater_mend' }, 'mend'], [{ type: 'heal', u: 3, t: 1, amount: 9, ability: 'greater_mend', dot: true }, null], [{ type: 'heal', u: 1, t: 1, amount: 9 }, null],
    [{ type: 'challenge', u: 1 }, 'challenge'], [{ type: 'miss', u: 10, t: 1 }, 'block'], [{ type: 'miss', u: 10, t: 2 }, null], [{ type: 'miss', u: 10, t: 1, dodge: true }, null],
    [{ type: 'cast', u: 1, ability: 'iron_wall' }, 'guard'], [{ type: 'cast', u: 3, ability: 'protective_ward' }, 'ward'], [{ type: 'cast', u: 2, ability: 'bind_wounds' }, null],
    [{ type: 'spell', u: 11, spell: 'x', ms: 500 }, 'warn'], [{ type: 'spell', u: 10, spell: 'x', ms: 2000 }, 'warn'], [{ type: 'spell', u: 10, spell: 'x', ms: 300 }, null], [{ type: 'spell_end', u: 11, why: 'interrupted' }, 'broken'], [{ type: 'spell_end', u: 11, why: 'done' }, null],
    [{ type: 'cast', u: 2, ability: 'x', leap: true, ms: 900 }, 'slam'], [{ type: 'cast', u: 10, ability: 'x', leap: true }, null],
  ]) ok(cueSoundOf(d(ev)) === want, 'SND-16 ' + JSON.stringify(ev) + ' -> ' + cueSoundOf(d(ev)) + ', want ' + want);
  ok(cueSoundOf(d({ type: 'miss', u: 10, t: 1 }, { read: { ...at.read, worn: { weapon: 'staff', shield: false } } })) === null, 'SND-16 no shield worn: nothing to catch it on');
  ok(cueDelayOf({ type: 'cast', leap: true, u: 2 }) > 0 && cueDelayOf({ type: 'cast', u: 2 }) === 0 && cueDelayOf(arrow) === 0, 'SND-16 a leap\'s sound waits for its landing');
  /* on the player */
  const pg = fakePage(); let lv = { on: true, volume: 100, shares: { fight: 100, loot: 100, ui: 100, place: 100 } };
  const p = mountSoundPlayer(pg.win, () => lv); pg.fire('pointerdown'); await p.loading;
  const gains = []; p.ctx.createGain = () => { const g = { gain: { value: 1 }, connect() {} }; gains.push(g.gain); return g; };
  ok(playSound('hit_arrow', 0, { far: true }) && playSound('hit_arrow') && gains[0].value < 0.5 * gains[1].value, 'SND-16 further off, and it never holds back the viewed hero\'s own: ' + gains.map((g) => g.value.toFixed(2)));
  ok(playSound('hit_magic', 0, { far: true }) === false, 'SND-16 the party\'s blows share one gap');
  p.voices = MAX_VOICES - FAR.free; p.last.clear();
  ok(!playSound('hit_magic', 0, { far: true }) && playSound('hit_magic'), 'SND-16 the last voices are the viewed hero\'s');
  p.voices = 0;

  /* SND-17 */
  const jobs = new Set([...Object.values(TRADES).flatMap((t) => [t.sound, ...Object.values(t.by).map((b) => b.sound || t.sound)]), ...Object.values(STRIKES).map((s) => s.sound), ...Object.values(FISHING.sounds)]);
  for (const j of jobs) ok(SOUNDS['job_' + j] && SOUNDS['job_' + j].late && SOUND_KIND['job_' + j] === 'place', 'SND-17 the town\'s ' + j + ' has its row');
  ok(Object.keys(SOUNDS).filter((id) => id.startsWith('job_')).every((id) => jobs.has(id.slice(4))), 'SND-17 no job sound the town never makes');
  let asked = 0; const get = pg.win.fetch; pg.win.fetch = (u) => { asked++; return get(u); };
  ok(!p.buffers.has('job_pick') && !playSound('job_pick') && !playSound('job_pick'), 'SND-17 a late row is silent while it is fetched');
  await new Promise((r2) => setTimeout(r2, 15));
  ok(asked === 3 && playSound('job_pick', 0, { near: 0.5, pan: 0.4 }), 'SND-17 its three files are asked for once, then it plays: ' + asked);
  lv = { ...lv, shares: { ...lv.shares, place: 0 } }; p.last.clear();
  ok(!playSound('job_pick') && playSound('hit_blade'), 'SND-17 Background Sound off: the town\'s work is silent, a fight is not');

  class CE { constructor(type, o) { this.type = type; this.detail = o.detail; } }
  const out = [], page3 = { CustomEvent: CE, dispatchEvent: (e) => out.push(e.detail) }, c = createJobCues(), strokes = () => out.splice(0).filter((x) => x.job);
  c.stroke('pick', [12, 10], 1, 5); c.flush([10, 10], 0, page3); const one = strokes();
  c.stroke('pick', [12, 10], 1, 21); c.flush([10, 10], 16, page3);
  ok(one.length === 1 && one[0].pan > 0 && one[0].near < 1 && !strokes().length, 'SND-17 one stroke is one sound, however many frames see it');
  c.stroke('axe', [9, 10], 7, 900); c.stroke('axe', [40, 10], 7, 5); c.flush([10, 10], 900, page3);
  ok(!strokes().length, 'SND-17 a stroke first seen late, and one far off: silent');
  const work = (n) => [[10, 9], [13, 10], [15, 10]].forEach((at2) => c.stroke('hoe', at2, n, 5));
  work(1); c.flush([10, 10], 1000, page3); const first = strokes(); work(2); c.flush([10, 10], 1100, page3); const second = strokes(); work(3); c.flush([10, 10], 1400, page3);
  ok(first.length === 2 && first[0].near > first[1].near && first[1].pan > 0 && first[1].pan < 0.3 && second.length === 1 && second[0].pan === 0 && strokes().length === 2, 'SND-17 the hero\'s own strokes, and the nearest other\'s with a gap between: ' + first.length + ' ' + second.length);
  c.stroke('hoe', [11, 10], 9, 5); c.flush([10, 10], 1800, {}); c.flush([10, 10], 1816, page3); ok(!strokes().length, 'SND-17 no page: no throw, and nothing saved up');
  out.length = 0; c.flush([10, 10], 5000, page3); ok(out.length === 1 && 'district' in out[0], 'SND-17 the part of town is said once a second');
  ok(Object.keys(DISTRICTS).every((k) => TOWN_PARTS[k]), 'SND-17 every district with a sound is a part of the town');
  for (const [k, { rect: [x, y, w, h] }] of Object.entries(TOWN_PARTS)) ok(districtAt([x + WEST + (w >> 1), y + (h >> 1)]) !== null, 'SND-17 ' + k + ' is found on the map');
  ok(districtAt([-90, -90]) === null && mixOf({ scene: 'town', district: 'smithy' }).furnace > 0 && mixOf({ scene: 'town', district: 'smithy' }).birds === TOWN.birds && mixOf({ scene: 'town', district: 'smithy' }) === mixOf({ scene: 'town', district: 'smithy' }) && mixOf({ scene: 'town', district: 'barracks' }) === TOWN, 'SND-17 a district adds to the town\'s air');
}

/* SND-4b: the watch on a fake page with a fake ledger */
{
  const page2 = fakePage();
  const docL = {}, ledgerL = new Set();
  page2.win.setTimeout = (fn) => setTimeout(fn, 0);
  page2.win.document = { hidden: false, addEventListener: (k, fn) => { docL[k] = fn; }, removeEventListener() {} };
  const notes = [];
  const account = { social: { chat: { note: (text, news) => notes.push([text, news]) } }, characters: () => [hero({ sfxOn: { on: true, at: 1 } })], intents: { subscribe: (fn) => { ledgerL.add(fn); return () => ledgerL.delete(fn); } } };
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
  docL.keydown({ key: 'Enter' });
  send('begin', { id: 3, verb: 'shop_buy' });
  send('end', { id: 3, verb: 'shop_buy', result: { ok: true, paid: 500 } });
  ok(started() === n + 1, 'SND-4b an accepted buy plays buy');
  ok(notes.length === 1 && notes[0][0] === 'Paid 500 gp.' && notes[0][1] === false, 'SND-8 ...and its line is in the System chat, read already: ' + JSON.stringify(notes));
  const cueAt = { start: 1000, now: 1000, drawnAt: 990, read: { viewed: 1, units }, isHero: r.isHero, isBoss: r.isBoss };
  page2.fire(SOUND_CUE, { detail: { ev: { type: 'level', u: 1, skill: 'level', level: 7 }, at: cueAt, heavy: false } });
  ok(started() === n + 2, 'SND-4b a hunt cue the scene raised plays through the watch (levelup)');
  ok(notes.length === 2 && /reaches Level 7\./.test(notes[1][0]) && notes[1][1] === true, 'SND-8 a Level that chimed is said in the System chat: ' + JSON.stringify(notes[1]));
  page2.fire(SOUND_CUE, { detail: { find: 'find' } });
  ok(started() === n + 3 && notes.length === 2, 'SND-4b a Very Rare or Signature the alerts told chimes, and adds no second line: ' + (started() - n) + ', ' + notes.length);
  page2.fire(SOUND_CUE, { detail: { ev: { type: 'level', u: 1, skill: 'level', level: 8 }, at: cueAt, heavy: false } });
  ok(notes.length === 2, 'SND-8 a chime held back by its gap leaves no line');
  w.destroy();
  await new Promise((r) => setTimeout(r, 450));
  page2.fire(SOUND_CUE, { detail: { ev: { type: 'rare_drop' }, at: cueAt, heavy: false } });
  ok(started() === n + 3, 'SND-4b after destroy the watch hears no cue');
}

/* SND-4c: ?ui=iron, a hero's hunt ends on a Level the scene never played: the watch reads it off the hero's own record (hunting review H133) */
for (const iron of [true, false]) {
  const pg = fakePage(), notes = [], subs = new Set(), rec = { level: { xp: 9, level: 4, into: 0, need: 9 }, hunt: { session_id: 's1', hunt_id: 'mill_cellar', ended: false, hero: { unit: 1, name: 'Nia' } } };
  pg.win.setTimeout = (fn) => setTimeout(fn, 0);
  pg.win.document = { hidden: false, addEventListener() {}, removeEventListener() {}, documentElement: { getAttribute: () => (iron ? 'iron' : null) } };
  const cs = { slot: 0, status: 'ready', record: { residue: { sfxOn: { on: true, at: 1 } } }, read: (k) => rec[k], subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); } };
  const w = mountSoundWatch(pg.win, { social: { chat: { note: (text, news) => notes.push([text, news].join()) } }, characters: () => [cs], character: () => cs, subscribe: () => () => {} });
  pg.fire('pointerdown');
  await new Promise((r) => setTimeout(r, 5));
  rec.level = Object.assign({}, rec.level, { level: 5 }); subs.forEach((fn) => fn(cs));
  const before = notes.length;
  rec.hunt = Object.assign({}, rec.hunt, { ended: true }); subs.forEach((fn) => fn(cs));
  ok(before === 0 && (iron ? notes.length === 1 && / reaches Level 5\.,true$/.test(notes[0]) : !notes.length), 'SND-4c a hunt that ends on Level 5, ' + (iron ? 'the new interface' : 'today\'s') + ': ' + before + ' ' + notes.join('|'));
  w.destroy();
  ok(!subs.size, 'SND-4c after destroy the watch reads no hero');
}

/* SND-8: what a chime says */
{
  const read = { viewed: 1, huntId: 'millrace_sewer', self: { name: 'Mira' }, heroes: new Map([[1, { name: 'Mira' }], [2, { name: 'Tankard' }]]) };
  const d = (ev) => ({ ev, at: { read, kindOf: () => 'rat_king' } });
  ok(cueLine('boss', d({ type: 'kill', u: 2, t: 9 })) === 'Tankard defeats ' + MONSTERS.rat_king.name + '.', 'SND-8 a boss: who felled whom: ' + cueLine('boss', d({ type: 'kill', u: 2, t: 9 })));
  ok(cueLine('levelup', d({ type: 'level', u: 1, level: 6 })) === 'Mira reaches Level 6.', 'SND-8 a Level: ' + cueLine('levelup', d({ type: 'level', u: 1, level: 6 })));
  ok(/^Rare drop for Tankard: /.test(cueLine('rare', d({ type: 'rare_drop', u: 2, item: 'bronze_sword' }), [])), 'SND-8 a party member\'s rare');
  const mira = (off) => ({ read: (k) => (k === 'hunt' ? { session_id: 's1', hunt_id: 'millrace_sewer', hero: { unit: 1, name: 'Mira' } } : undefined), record: { residue: { alerts: { off } } } });
  const find = d({ type: 'rare_drop', u: 1, item: 'bronze_sword' });
  ok(cueLine('rare', find, [mira([])]) === null && /^Rare drop for Mira: /.test(cueLine('rare', find, [mira(['rare'])])), 'SND-8 an own hero\'s rare is its alert\'s line; with that alert off, this one');
  ok(['hit', 'crit', 'kill', 'death'].every((id) => cueLine(id, d({ type: 'kill', u: 1, t: 9 })) === null), 'SND-8 a blow or a fall is no chime: no line');
  ok(askLine('sell', { result: { paid: 1200 } }) === 'Sold for 1,200 gp.' && askLine('buy', { result: {} }) === 'Bought.' && askLine('work', { result: {} }) === null, 'SND-8 a sale, a buy with no price, a knock');
  ok(askLine('buy', { verb: 'blessing_buy', result: {} }, true) === null && askLine('buy', { verb: 'blessing_buy', result: {} }) === 'Bought.' && askLine('buy', { verb: 'shop_buy', result: { paid: 5 } }, true) === 'Paid 5 gp.', 'SND-8 under the new interface a Blessing has a line of its own, any other purchase as before');
  /* one press, four heroes in turn (one of two tiers, one refused): one line, each hero once, only when the last purchase is in */
  const lines = [], due = [], note = createBlessedNote({ later: (fn) => due.push(fn), drop: (n) => { due[n - 1] = null; }, say: (l) => lines.push(l) });
  for (const [who, ok2] of [['Mira', true], ['Mira', true], ['Tankard', true], ['Bo', false], ['Wyn', true]]) { note('begin', { verb: 'blessing_buy' }); note('end', { verb: 'blessing_buy', result: { ok: ok2 } }, who); }
  note('begin', { verb: 'shop_buy' }); note('end', { verb: 'shop_buy', result: { ok: true } }, 'Mira');
  const early = lines.length; for (const fn of due) if (fn) fn();
  ok(early === 0 && lines.join('|') === 'Blessing received: Mira, Tankard and Wyn', 'SND-8 one press blesses three heroes: ' + early + ' ' + lines.join('|'));
  /* the Level a hunt ends on, which its scene never plays (hunting review H133): one line once the hunt is over; none for one the scene said, for a hero first
     read, or with the sound off */
  const rose = [], levels = createLevelNote({ chime: () => on, say: (l) => rose.push(l) }); let on = true;
  levels.read(0, 'Nia', 1, true); levels.heard('Nia reaches Level 4.'); levels.read(0, 'Nia', 4, true); levels.read(0, 'Nia', 5, true); levels.read(1, 'Bo', 9, false);
  const inHunt = rose.length;
  levels.read(0, 'Nia', 5, false); levels.read(0, 'Nia', 5, false); const twice = levels.heard('Nia reaches Level 5.');
  levels.read(0, 'Nia', 5, true); levels.heard('Nia reaches Level 6.'); levels.read(0, 'Nia', 6, false); on = false; levels.read(1, 'Bo', 10, false); on = true;
  levels.read(0, 'Nia', 5, true); levels.read(0, 'Nia', 6, false);   // a death took Level 6, and the next hunt ends on it again
  ok(inHunt === 0 && rose.join('|') === 'Nia reaches Level 5.|Nia reaches Level 6.' && twice === false, 'SND-8 the Level a hunt ends on: ' + inHunt + ' ' + rose.join('|') + ' ' + twice);
  const chat = new ChatStore({ account: { viewed: null, characters: () => [] }, now: () => 1000 });
  chat.note('Paid 5 gp.', false); chat.note('Mira reaches Level 6.', true);
  ok(chat.lines('system').length === 2 && chat.lines('system').every((l) => l.system === true) && chat.unread('system') === 1, 'SND-8 the chat keeps both lines; only the news is unread');
}

/* SND-9: the alert centre's own fire, told of a find by hand */
{
  const heard = [], hadE = globalThis.dispatchEvent, hadC = globalThis.CustomEvent;
  globalThis.CustomEvent = /** @type {any} */ (class { constructor(type, o) { this.type = type; this.detail = o.detail; } });
  globalThis.dispatchEvent = (e) => { heard.push(e); return true; };
  try {
    const hero = (off) => ({ slot: 0, status: 'ready', read: () => undefined, record: { residue: { alerts: { off, seen: [] } } }, subscribe: () => () => {}, setResidue() {} });
    const centre = (cs) => createAlertCenter({ viewed: 0, character: () => cs, characters: () => [cs], subscribe: () => () => {} });
    const line = (id, cue) => ({ id, kind: 'rare', session: null, item: 'steel_platebody', text: 'x ' + id, cue });
    const on = hero([]), c = centre(on);
    c.say(on, line('piece:a', 'find')); c.say(on, line('piece:a', 'find')); c.say(on, line('piece:b', null));
    ok(heard.length === 1 && heard[0].type === SOUND_CUE && heard[0].detail.find === 'find', 'SND-9 a big find chimes once and a Rare not at all: ' + JSON.stringify(heard));
    const off = hero(['rare']); centre(off).say(off, line('piece:c', 'find'));
    ok(heard.length === 1, 'SND-9 a find whose alert is switched off is silent');
  } finally { globalThis.dispatchEvent = hadE; globalThis.CustomEvent = hadC; }
}

/* SND-13 */
{
  for (const [id, tr] of Object.entries(TRACKS)) {
    const p = join(ROOT, MUSIC_DIR, tr.file);
    ok(existsSync(p) && statSync(p).size < 3 * 1024 * 1024, 'SND-13 ' + id + ' has its file, under 3 MB');
    ok(credits.includes(tr.file) && MUSIC.length === Object.keys(TRACKS).length && MUSIC.every((m) => credits.includes(m.url)), 'SND-13 ' + id + ' is credited');
  }
  ok(Object.values(PLAYLISTS).flat().every((id) => TRACKS[id]) && Object.keys(PLAYLISTS).every((s) => REST_S[s][0] >= 180), 'SND-13 every list plays real tracks, minutes apart');
  const lvl = { on: true, volume: 60, music: 100 }, els = [], param = () => ({ value: 1, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} });
  class Audio2 { constructor(src) { this.src = src; this.paused = true; this.on = {}; els.push(this); } addEventListener(k, f) { this.on[k] = f; } play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } removeAttribute() { this.src = ''; } load() {} }
  const ctx = { state: 'running', currentTime: 0, createGain: () => ({ gain: param(), connect() {}, disconnect() {} }), createMediaElementSource: () => ({ connect: () => {} }) };
  let l = { ...lvl, on: false }, P3 = null, at = { scene: 'town' };
  const doc = { hidden: false }, win = { document: doc, Audio: Audio2, setTimeout: (f) => f() };
  const tune = createMusic({ win, sound: () => P3, level: () => l, place: () => at, random: () => 0 });
  const run = (s) => { for (let i = 0; i < s; i++) tune.tick(); };
  run(2000); P3 = { ctx, out: {} }; run(2000);
  l = { ...lvl, music: 0 }; run(2000);
  doc.hidden = true; l = lvl; run(2000); doc.hidden = false;
  ok(els.length === 0, 'SND-13 no press, muted, Music Volume 0 or a hidden tab: nothing is asked for');
  run(FIRST_S - 1); ok(els.length === 0, 'SND-13 the place is heard by itself first');
  run(1); ok(els.length === 1 && !els[0].paused && tune.track === 'new_town', 'SND-13 then the first track');
  run(500); ok(els.length === 1, 'SND-13 one track at a time');
  doc.hidden = true; run(1); ok(els[0].paused, 'SND-13 a hidden tab holds it'); doc.hidden = false; run(1); ok(!els[0].paused && els.length === 1, 'SND-13 and it goes on from there');
  els[0].on.ended(); run(REST_S.town[0] - 1); ok(els.length === 1 && tune.track === null, 'SND-13 a rest of minutes');
  run(1); ok(els.length === 2 && tune.track === 'tower_inn', 'SND-13 then the next in turn');
  at = { scene: 'hunt' }; run(1); ok(els[1].paused && tune.track === null, 'SND-13 leaving town ends the town\'s track');
  run(FIRST_S); ok(els.length === 3 && tune.track === 'exploration', 'SND-13 the hunt has its own');
  l = { ...lvl, on: false }; run(1); ok(els[2].paused && els[2].src === '' && tune.track === null, 'SND-13 the switch stops it');
}

/* SND-14 */
{
  const src = readFileSync(join(ROOT, 'src/shell/launcher.js'), 'utf8');
  ok((src.match(/soundHtml\(ctx\)/g) || []).length === 3, 'SND-14 the speaker is in the row of both looks');
  ok(/action === 'sound' && ev\.type === 'click'\) \{ const hs = heroesHeld\(ctx\); setSwitch\(hs, SOUND_ON, !switchOn\(hs, SOUND_ON\)/.test(src), 'SND-14 a press turns the switch for every hero');
  ok(/\[data-hs-act="sound"\]/.test(readFileSync(join(ROOT, 'src/shell/sound-watch.js'), 'utf8')), 'SND-14 the watch wakes the player on that press');
}

/* SND-7 */
const scene = readFileSync(join(ROOT, 'src/hunt-view/scene.js'), 'utf8');
const onEvent = scene.slice(scene.indexOf('function onEvent('), scene.indexOf('return true;\n  }', scene.indexOf('function onEvent(')));
ok(/^ {4}for \(const \[cue, ms\] of bossCues\(ev, fallRow\(spriteOf\(ev\.t\)\)\)\) huntCue\(cue, \{ start: land \+ ms, now, drawnAt, read, isHero, isBoss, kindOf \}\);/m.test(onEvent), 'SND-7 the hunt scene hands each new event to huntCue (after its dedupe)');
ok(onEvent.indexOf('keys.has(ev.key)') < onEvent.indexOf('huntCue('), 'SND-7 huntCue runs after the once-per-key check');
ok(/num\(ev\.t, ev\.amount, land = hit\(ev, start\)\)/.test(onEvent) && onEvent.indexOf('dead.has(ev.t)) return true') < onEvent.indexOf('huntCue('), 'SND-7 a shot sounds as it lands, and a second death of one corpse is silent');
const bootSrc = readFileSync(join(ROOT, 'src/app/boot.js'), 'utf8'), halfSrc = readFileSync(join(ROOT, 'src/app/game-half.js'), 'utf8');
ok(/G\.mountSoundWatch\(win, account\)/.test(bootSrc), 'SND-7 boot mounts the sound watch (through the game half)');
const importsOf = (src) => Array.from(src.matchAll(/^(?:import|export)[^;]*?from\s*'([^']+)'/gm), (m) => m[1]);
ok(!importsOf(bootSrc).concat(importsOf(halfSrc)).some((f) => /sound-watch|render\/sound\.js|data\/sounds\.js/.test(f)), 'SND-7 neither boot nor the game half imports the watch, the player or the rows (SITE-10)');
ok(importsOf(halfSrc).includes('../shell/watch-doors.js'), 'SND-7 the game half hands boot the door');
const doorSrc = readFileSync(join(ROOT, 'src/shell/watch-doors.js'), 'utf8');
ok(/new URL\('\.\/sound-watch\.js', import\.meta\.url\)/.test(doorSrc) && !importsOf(doorSrc).some((f) => /sound-watch/.test(f)), 'SND-7 the door asks for the watch by URL, never by an import');
ok('src/shell/sound-watch.js' in RUNTIME_MODULES, 'SND-7 the site build bundles the watch as a runtime entry');
const cueSrc = readFileSync(join(ROOT, 'src/hunt-view/sound-cues.js'), 'utf8');
ok(!importsOf(cueSrc).some((f) => /render\/sound|sound-watch|hunt-sounds|data\/sounds\.js/.test(f)), 'SND-7 the scene\'s cue imports nothing that loads behind the door');
ok(SETTINGS.some((s) => s.id === 'sound.on' && s.category === 'sound') && SETTINGS.some((s) => s.id === 'sound.volume' && s.type === 'slider'), 'SND-7 Settings lists Sound effects and Sound volume');
ok(/toggleAttribute\('data-night'/.test(readFileSync(join(ROOT, 'src/world/world-boot.js'), 'utf8')), 'SND-7 the World pane says when it is night in town');
ok(statSync(join(ROOT, 'tools/audio/make-sfx.mjs')).size > 0, 'SND-7 the recipe ships beside the files');

/* SND-12 */
const ledger = credits.split('\n').filter((l) => /\| https:\/\/\S+/.test(l)), sourced = new Set(ledger.flatMap((l) => [...l.split('|')[1].matchAll(/`([^`]+)`/g)].map((m) => m[1])));
const recordings = readdirSync(join(ROOT, 'art/audio-src')).map((f) => f.replace(/\.flac$/, '')).concat(readdirSync(join(ROOT, MUSIC_DIR)));   // a music track is its own recording
ok(recordings.length > 50, 'SND-12 the recordings are in art/audio-src');
for (const r of recordings) ok(sourced.has(r), `SND-12 ${r}: no row with its source page in assets/audio/CREDITS.md`);
for (const r of sourced) ok(recordings.includes(r), `SND-12 CREDITS.md names ${r}, which neither art/audio-src nor the music folder holds`);
const voiced = (src) => /Math\.sin\([^)]*\b(TAU|Math\.PI) \* \w*(f|ph|hz|freq)\b/i.test(src);
for (const t of ['make-sfx.mjs', 'make-ambience.mjs']) ok(!voiced(readFileSync(join(ROOT, 'tools/audio', t), 'utf8')), `SND-12 tools/audio/${t} synthesises a tone`);
ok(voiced('Math.sin(TAU * f * t)') && voiced('Math.sin(TAU * ph)'), 'SND-12 the tone check sees a tone');

if (fails) { console.log(`sound: ${fails} failed`); process.exit(1); }
console.log('✓ sound: SND-1..18 green');
