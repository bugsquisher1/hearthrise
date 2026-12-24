// ════════════════════════════════════════════════════════════════════════
// src/render/device-prefs.js — THE SETTINGS OF THIS DEVICE ALONE (src/platform/storage.js, as the interface switch is: ./ui-skin.js).
//
// What suits one computer and not the next: how large the interface is, how many frames a second it draws, whether the frame rate and ping
// show, whether it may send desktop notifications, Streamer Mode. Read from the store once and on another tab's write, so a frame never waits for the store. DEVICE_PREF is raised
// on the window at a change here. Nothing reads one to gate or spend.
// ════════════════════════════════════════════════════════════════════════
import { SIZE_KEY, SIZE_PARTS } from './device-px.js';
import { DEVICE_PREF, STREAMER_KEY } from './streamer.js';

export { DEVICE_PREF };

/** id -> its key in the store, its values, and the one a device that never picked has. */
export const DEVICE_PREFS = Object.freeze({
  fps: Object.freeze({ key: 'hr-frame-limit', values: Object.freeze(['30', '60', 'none']), initial: '60' }),
  stats: Object.freeze({ key: 'hr-show-fps', values: Object.freeze(['on', 'off']), initial: 'off' }),
  desk: Object.freeze({ key: 'hr-desk-alerts', values: Object.freeze(['on', 'off']), initial: 'off' }),
  streamer: Object.freeze({ key: STREAMER_KEY, values: Object.freeze(['on', 'off']), initial: 'off' }),   // ./streamer.js
  size: Object.freeze({ key: SIZE_KEY, values: Object.freeze(SIZE_PARTS.sizes.map(String)), initial: '100' }),   // percent (./interface-size.js)
});

const HELD = new Map();
const store = () => globalThis.HearthriseStorage || null;
if (typeof globalThis.addEventListener === 'function') globalThis.addEventListener('storage', (e) => { if (!e || !e.key || /^hr-(frame|show|desk|interface|streamer)-/.test(e.key)) HELD.clear(); });

/** This device's pick for `id`. */
export function devicePref(id) {
  let v = HELD.get(id);
  if (v === undefined) {
    const p = DEVICE_PREFS[id], s = store(), kept = s ? s.get(p.key) : null;
    HELD.set(id, v = p.values.includes(kept) ? kept : p.initial);
  }
  return v;
}

/** Keep this device's pick; the default keeps nothing. */
export function setDevicePref(win, id, v) {
  const p = DEVICE_PREFS[id], s = store();
  if (!p || !p.values.includes(v)) return false;
  if (s) { if (v === p.initial) s.remove(p.key); else s.set(p.key, v); }
  HELD.set(id, v);
  if (win && typeof win.dispatchEvent === 'function') win.dispatchEvent(new win.CustomEvent(DEVICE_PREF, { detail: { id } }));
  return true;
}

/** The least ms between two frames of the World: the player's limit, else the size class's own `fps` (a phone's stays under it). */
export function frameGap(fps) {
  const v = devicePref('fps');
  if (v === '60') return 1000 / fps - 2;
  return v === 'none' ? (fps < 60 ? 1000 / fps - 2 : 0) : 1000 / Math.min(30, fps) - 2;
}
/** The frames the World has drawn, counted for the readout (src/shell/play-stats.js). */
export const DRAWN = { frames: 0 };
