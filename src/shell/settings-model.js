// ════════════════════════════════════════════════════════════════════════
// src/shell/settings-model.js — HOW A SETTINGS ROW IS READ, WRITTEN AND FOUND.
//
// PURE apart from the session/hud it is handed. The registry rows live in
// src/data/settings.js; this is the one place that knows what each `bind` store
// means, so the window never does.
//   read(ctx, row)         the value now (a toggle: boolean)
//   write(ctx, row, v)     display rows -> residue (or the HUD layout; a
//                          player switch, the session recording, idle
//                          animations or an effect opacity slider, into every
//                          open hero's residue, src/session/player-switch.js); a
//                          'server' row calls its existing intent and keeps
//                          nothing locally (the next envelope is the truth)
//                          a 'device' row this device's own store (src/render/device-prefs.js); a
//                          'screen' row the browser's full screen
//   categoriesFor(ctx, rows, cats)   the categories that have a visible row
//   search(rows, q)        rows whose label or help holds every word of q
// ════════════════════════════════════════════════════════════════════════
import { floatShown, withFloat } from '../hunt-view/float-prefs.js';
import { switchOn, setSwitch, switchValue, setSwitchValue, switchWord, setSwitchWord } from '../session/player-switch.js';
import { devicePref, setDevicePref } from '../render/device-prefs.js';
import { uiIron } from '../render/ui-skin.js';
import { phoneLook } from '../render/phone-look.js';
import { setStyle } from '../render/ui-style.js';
import { gmOf } from '../session/character-sections.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { pageLang, fold } from '../data/lang.js';
import { keylessOn } from './key-words.js';

const residueOf = (ctx) => (ctx.character && ctx.character.record && ctx.character.record.residue) || {};
/* Every hero this account has open, the viewed one among them (a store that is the player's, not one hero's). */
export const peersOf = (ctx) => {
  const all = typeof ctx.peers === 'function' ? ctx.peers() : [];
  return !ctx.character || all.includes(ctx.character) ? all : all.concat(ctx.character);
};

/* What only a computer's screen draws: its movable panels, its several windows, its look. The new phone screens draw none of it, so none is offered there. */
const DESK = new Set(['ui.hudWindow', 'ui.style', 'ui.windowOpacity', 'ui.stackWindows', 'panel.effects']);
/** Does this screen have the settings page `id`? A phone has no movable panels, and a touch screen no keys. */
export const pageShown = (ctx, id) => !(id === 'hud' && phoneLook(ctx.doc)) && !(id === 'controls' && keylessOn(ctx));

/* A key row (Controls) is listed only where there are keys: never on a touch screen or the phone layout, by tab or by search (QA pass 14). */
export function visible(ctx, row) {
  if (phoneLook(ctx.doc) && (DESK.has(row.id) || (row.bind && row.bind.store === 'hud'))) return false;
  if (row.type === 'hotkey' && keylessOn(ctx)) return false;
  if (row.id === 'ui.tips' && gmOf(ctx.character)) return false;   // the Game Master has none (launcher-coach.js tipsOn)
  return typeof row.visibleWhen !== 'function' || row.visibleWhen(ctx) !== false;
}

export function read(ctx, row) {
  if (typeof row.shown === 'function') return row.shown(ctx);   // the server's own word
  const b = row.bind;
  if (b.store === 'float') return floatShown(ctx.character, b.type, b.target);
  if (b.store === 'hud') { const L = ctx.hud.layoutOf(b.id); return L ? L.visible : row.default; }
  if (b.store === 'device') return row.type === 'toggle' ? devicePref(b.id) === 'on' : devicePref(b.id);
  if (b.store === 'screen') return !!ctx.doc.fullscreenElement;
  if (b.store === 'style') return uiIron(ctx.doc) ? 'iron' : 'off';
  if (b.store === 'set') { const heroes = peersOf(ctx), at = b.sets.find((s) => s.picks.every(([sw, v]) => switchNow(heroes, sw) === v)); return at ? at.id : b.other; }
  if (b.store === 'residue') { const v = residueOf(ctx)[b.field]; return v === undefined ? row.default : v; }
  /* a player switch: the newest pick any open hero holds, else its default (another when the device asks for reduced motion) */
  if (b.store === 'switch' && row.type === 'slider') return switchValue(peersOf(ctx), b.sw);
  /* a word switch with no pick is its initial word; the language has none, so it is the page's own */
  if (b.store === 'switch' && row.type === 'choice') { const p = switchWord(peersOf(ctx), b.sw); return p ? p.v : b.sw.initial || pageLang(); }
  if (b.store === 'switch') return switchOn(peersOf(ctx), b.sw, typeof ctx.reducedMotion === 'function' && ctx.reducedMotion() === true);
  if (row.scope === 'server' && ctx.character && typeof ctx.character.settingOf === 'function') {
    const v = ctx.character.settingOf(row.id);
    return v === undefined ? row.default : v;
  }
  return row.default;
}

/* A switch of any shape (src/data/play-switches.js), read and pressed: a word, a value or on and off. A setting that already stands there is left alone. */
const switchNow = (heroes, sw) => (sw.values ? (switchWord(heroes, sw) || { v: sw.initial }).v : 'min' in sw ? switchValue(heroes, sw) : switchOn(heroes, sw));
const setSwitchTo = (heroes, sw, v, now) => switchNow(heroes, sw) !== v && (sw.values ? setSwitchWord : 'min' in sw ? setSwitchValue : setSwitch)(heroes, sw, v, now);

/* The whole screen, or back: the browser's own, so its Esc and F11 stand beside this switch and it reads what the browser says. */
function fullScreen(doc, on) {
  if (on === !!doc.fullscreenElement) return false;
  const p = on ? doc.documentElement.requestFullscreen() : doc.exitFullscreen();
  if (p && p.catch) p.catch(() => {});   // refused: the switch reads off again
  return true;
}

export function write(ctx, row, value) {
  if (row.scope === 'server') {
    const send = ctx.character && ctx.character[row.intent];
    if (typeof send !== 'function') return false;
    send.call(ctx.character, value, row.id);
    return true;
  }
  const b = row.bind;
  if (b.store === 'float') return ctx.character.setResidue('combatText', withFloat(ctx.character, b.type, b.target, value));
  if (b.store === 'hud') return ctx.hud.setVisible(b.id, value);
  if (b.store === 'device') { setDevicePref(ctx.doc.defaultView, b.id, row.type === 'toggle' ? (value ? 'on' : 'off') : value); return true; }
  if (b.store === 'screen') return fullScreen(ctx.doc, value);
  if (b.store === 'style') return setStyle(ctx.doc.defaultView, value);
  if (b.store === 'set') {
    const to = b.sets.find((s) => s.id === value);
    return !!to && to.picks.map(([sw, v]) => setSwitchTo(peersOf(ctx), sw, v, serverNowOf(ctx.character))).some(Boolean);
  }
  if (b.store === 'residue') return ctx.character.setResidue(b.field, value);
  if (b.store === 'switch' && row.type === 'slider') return setSwitchValue(peersOf(ctx), b.sw, value, serverNowOf(ctx.character));
  if (b.store === 'switch' && row.type === 'choice') return setSwitchWord(peersOf(ctx), b.sw, value, serverNowOf(ctx.character));
  if (b.store === 'switch') return setSwitch(peersOf(ctx), b.sw, value, serverNowOf(ctx.character));
  return false;
}

export function categoriesFor(ctx, rows, cats) {
  const have = new Set(rows.filter((r) => visible(ctx, r)).map((r) => r.category));
  return cats.filter((c) => have.has(c.id));
}

export function search(rows, q) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return rows.slice();
  return rows.filter((r) => {
    const hay = fold(r.label + ' ' + r.help);
    return words.every((w) => hay.includes(w));
  });
}
