// ════════════════════════════════════════════════════════════════════════
// src/shell/sound-watch.js — WHAT THE SHELL'S PRESSES SOUND LIKE (src/data/sounds.js; the hunt's own are src/hunt-view/sound-cues.js).
//
//   mountSoundWatch(win, account)   makes the page's player (src/render/sound.js) with the player's switches as its level,
//                                   and hears the account's asks (src/session/intent-ledger.js) and presses:
//     a press on a control          click (a button, tab, link or summary that is not disabled)
//     an ask accepted               its INTENT_SOUNDS row (buy, sell, work, loot)
//     an ask the server refused     refuse
//                                   Both only for an ask the press itself started (begun while its event is handled, the
//                                   way src/shell/press-ack.js binds a press to its ask): a background read or a follow-up the
//                                   game chains on later is silent, so one press is one sound; and only inside ASK_LATE_MS. A closed session or a bad local ask is quiet.
//     a hunt cue                    the SOUND_CUE event src/hunt-view/sound-cues.js raises: its row (src/hunt-view/hunt-sounds.js),
//                                   on the blow's instant; a blow by another of the party, further off
//     a stroke of work in town      the same event raised by src/world/job-cues.js with `job`: as near and as far to one side as it is worked
//     the part of town              ...with `district`: the place's background sound follows it
//     a big find                    the same event raised by src/shell/alerts.js with `find`: a Very Rare or Signature this account found
//     a chime (boss, Level, rare, buy, sell) that played also leaves its line in the chat's System tab (./sound-lines.js)
//     the place on screen           its background sound (src/render/ambience.js), read again once a second and as the page is shown or hidden
//     music                         a calm tune now and then, long rests between (src/render/music.js), on the same second
//                                   Loaded by an import() after sign-in (src/shell/watch-doors.js), never on the boot path.
//   soundLevelOf(heroes)           PURE: { on, volume } from the player's two switches, the newest pick any open hero holds
// Display only: nothing here gates, spends or writes a number (CLAUDE.md §6).
// ════════════════════════════════════════════════════════════════════════
import { AMBIENT_ON, AMBIENT_VOLUME, MUSIC_VOLUME, INTENT_SOUNDS, REFUSE_QUIET, ASK_LATE_MS } from '../data/sounds.js';
import { SOUND_ON, SOUND_VOLUME, SOUND_CUE } from '../data/sound-switches.js';
import { SFX_FIGHT, SFX_LOOT, SFX_UI, SOUND_BACK } from '../data/play-switches.js';
import { switchOn, switchValue } from '../session/player-switch.js';
import { uiIron } from '../render/ui-skin.js';
import { mountSoundPlayer, playSound, soundPage } from '../render/sound.js';
import { createAmbience } from '../render/ambience.js';
import { createMusic } from '../render/music.js';
import { cueSoundOf, farSoundOf, cueDelayOf, edgeOf } from '../hunt-view/hunt-sounds.js';
import { cueLine, askLine, createBlessedNote, createLevelNote } from './sound-lines.js';
import { nameOf } from '../session/item-sections.js';
import { levelOf } from '../session/character-sections.js';
import { huntOf } from '../session/hunt-sections.js';

const PLACE_MS = 1000;
const CONTROL = 'button, [role="button"], [role="tab"], summary, a[href]';

/** { on, volume } for these open heroes (an empty list: the defaults). */
export function soundLevelOf(heroes) {
  const hs = Array.isArray(heroes) ? heroes : [];
  return { on: switchOn(hs, SOUND_ON), volume: switchValue(hs, SOUND_VOLUME) };
}

/** The sound an ask's settle plays, or null. `pressed`: a press started it. Pure. */
export function askSoundOf(entry, pressed) {
  if (!entry || !pressed || entry.ms > ASK_LATE_MS) return null;
  const r = entry.result || {};
  if (r.ok) return INTENT_SOUNDS[entry.verb] || null;
  return !REFUSE_QUIET.includes(r.error) ? 'refuse' : null;
}

/** @returns {{ destroy(): void }} */
export function mountSoundWatch(win, account) {
  const heroes = () => (account && typeof account.characters === 'function' ? account.characters() : []);
  const level = () => {
    const hs = heroes();
    return Object.assign(soundLevelOf(hs), { shares: { fight: switchValue(hs, SFX_FIGHT), loot: switchValue(hs, SFX_LOOT), ui: switchValue(hs, SFX_UI),
      place: switchOn(hs, AMBIENT_ON) ? switchValue(hs, AMBIENT_VOLUME) : 0 },   // the town's work is part of its background
      ambientOn: switchOn(hs, AMBIENT_ON), ambient: switchValue(hs, AMBIENT_VOLUME), music: switchValue(hs, MUSIC_VOLUME),
      back: switchOn(hs, SOUND_BACK) });
  };
  mountSoundPlayer(win, level);
  const say = (text, news) => { const chat = account && account.social && account.social.chat; if (text && chat && chat.note) chat.note(text, news); };
  let district = null;
  const onCue = (e) => {
    const d = e && e.detail;
    if (d && d.find) { playSound(d.find); return; }   // a big find (alerts.js raises it): its alert's own line is the chat's already
    if (d && d.job) { playSound('job_' + d.job, 0, d); return; }
    if (d && 'district' in d) { district = d.district; return; }
    const id = cueSoundOf(d);   // a hunt cue (sound-cues.js raises it, SITE-10)
    if (!id) { const far = farSoundOf(d); if (far) playSound(far, d.at.start - d.at.now, { far: true }); return; }
    if (!playSound(id, d.at.start - d.at.now + cueDelayOf(d.ev))) return;
    const edge = edgeOf(d, id); if (edge) playSound(edge, d.at.start - d.at.now);
    const line = cueLine(id, d, heroes());
    if (id !== 'levelup' || levels.heard(line) || !uiIron(win.document)) say(line, true);
  };
  /* ?ui=iron: a Level whose hunt was over before its scene played it */
  const levels = createLevelNote({ chime: () => playSound('levelup'), say: (line) => say(line, true) }), eyes = new Map();
  const look = (cs) => { const h = huntOf(cs); if (uiIron(win.document)) levels.read(cs.slot, nameOf(cs), (levelOf(cs) || {}).level, !!h && !h.ended); };
  const follow = (why, slot) => {
    const cs = (why === 'opening' || why === 'opened') && !eyes.has(slot) ? account.character(slot) : null;
    if (cs) { eyes.set(slot, cs.subscribe(look)); look(cs); }
    if (why === 'closed' && eyes.has(slot)) { eyes.get(slot)(); eyes.delete(slot); levels.forget(slot); }
  };
  const offHeroes = account && typeof account.subscribe === 'function' ? account.subscribe(follow) : () => {};
  if (account && account.character) for (const cs of heroes()) follow('opened', cs.slot);
  win.addEventListener(SOUND_CUE, onCue);
  const doc = win.document;
  /* the place on screen: the World pane names its scene and the town's night (src/world/world-boot.js: an import of its clock here would put a file on the town's load), the viewed hero's hunt its ground */
  const place = () => {
    const pane = doc.getElementById && doc.getElementById('panel-world'), cs = account && account.character ? account.character(account.viewed) : null, h = cs && huntOf(cs);
    return { scene: pane && pane.getAttribute('data-scene'), huntId: h ? h.huntId : null, night: !!pane && pane.hasAttribute('data-night'), district };
  };
  const air = createAmbience({ win, sound: soundPage, level, place });
  const tune = createMusic({ win, sound: soundPage, level, place });
  const listen = () => { air.tick(); tune.tick(); };
  const beat = win.setInterval ? win.setInterval(listen, PLACE_MS) : 0;
  doc.addEventListener('visibilitychange', listen);
  let armed = false;   // a press's event is being handled: an ask begun now is that press's
  const arm = () => { armed = true; win.setTimeout(() => { armed = false; }, 0); };
  const pressedAsks = new Set();
  const onClick = (e) => {
    arm();
    if (e.target && e.target.closest && e.target.closest('[data-hs-act="sound"]')) win.setTimeout(() => { const p = soundPage(); if (p) p.wake(); listen(); }, 0);   // the speaker (launcher.js) has turned by then
    const t = e.target && e.target.closest ? e.target.closest(CONTROL) : null;
    if (t && !t.disabled && t.getAttribute('aria-disabled') !== 'true') playSound('click');
  };
  const onKey = (e) => { if (e.key === 'Enter' || e.key === ' ') arm(); };
  doc.addEventListener('click', onClick, true);
  doc.addEventListener('keydown', onKey, true);
  const blessed = createBlessedNote({ later: (fn, ms) => win.setTimeout(fn, ms), drop: (id) => win.clearTimeout(id), say: (line) => say(line, false) });
  const off = account && account.intents && typeof account.intents.subscribe === 'function'
    ? account.intents.subscribe((kind, entry) => {
      if (uiIron(doc)) blessed(kind, entry, nameOf(heroes().find((cs) => cs.slot === entry.slot)));
      if (kind === 'begin') { if (armed) pressedAsks.add(entry.id); return; }
      const pressed = pressedAsks.delete(entry.id);
      const id = askSoundOf(entry, pressed);
      if (id && playSound(id)) say(askLine(id, entry, uiIron(doc)), false);   // the window already answers a press: no unread dot
    })
    : () => {};
  return {
    destroy() { if (win.clearInterval) win.clearInterval(beat); doc.removeEventListener('visibilitychange', listen); air.stop(); tune.stop(); off(); offHeroes(); for (const stop of eyes.values()) stop(); win.removeEventListener(SOUND_CUE, onCue); doc.removeEventListener('click', onClick, true); doc.removeEventListener('keydown', onKey, true); },
  };
}
