// ════════════════════════════════════════════════════════════════════════
// src/shell/play-prefs.js — THE PLAYER'S DISPLAY SETTINGS THE WHOLE PAGE OBEYS, WRITTEN ON <html>.
//
// The window opacity (./panel-alpha.js) and the picks of src/data/play-switches.js that a stylesheet or the World's canvas reads: each an attribute
// the tokens answer (src/styles/tokens.css), gone while the setting is its default, so a player who never picked has the page as it was. The
// World reads its tokens again when one changes (src/world/world-boot.js). The shell calls this on every repaint; it writes only a change.
// ════════════════════════════════════════════════════════════════════════
import { ALERT_PICKS, FLASH, MARK_COLOR, MOTION, TEXT_SIZE } from '../data/play-switches.js';
import { switchOn, switchWord } from '../session/player-switch.js';
import { attr } from '../render/paint.js';
import { setMotion } from '../render/motion.js';
import { DEVICE_PREF, devicePref } from '../render/device-prefs.js';
import { streamerOn } from '../render/streamer.js';
import { lateImport } from '../utils/late-import.js';
import { KEY_PICK } from '../data/key-picks.js';
import { uiIron } from '../render/ui-skin.js';
import { setKeyWord } from './key-map.js';
import { patchHeadKeys } from './window-head.js';
import { applyPanelAlpha, clearPanelAlpha } from './panel-alpha.js';

/* What draws or listens for itself loads the first time a player wants it: the frame rate and ping, and the news of a game in the background. */
const EXTRAS_URL = new URL('./play-extras.js', import.meta.url).href + new URL(import.meta.url).search;
let extras = null, asking = false;
/* the pane whose page this is, so a pick kept on this device alone (no hero's record moves) is obeyed at once */
let shown = null;
const again = () => { if (shown) applyPlayPrefs(shown); };

/** @type {ReadonlyArray<[string, any]>} */
const WORDS = Object.freeze([['data-text-size', TEXT_SIZE], ['data-marks', MARK_COLOR]]);

/** Write the picks of the heroes this account has open. */
export function applyPlayPrefs(ctx) {
  const root = ctx.doc.documentElement, heroes = ctx.peers();
  if (!shown) ctx.doc.defaultView.addEventListener(DEVICE_PREF, again);
  shown = ctx;
  applyPanelAlpha(ctx.doc, ctx.character);
  if (streamerOn() && ctx.wm && ctx.wm.isOpen('game-master')) ctx.wm.close('game-master');
  for (const [name, sw] of WORDS) { const p = switchWord(heroes, sw), v = p ? p.v : sw.initial; attr(root, name, v === sw.initial ? null : v); }
  attr(root, 'data-flash', switchOn(heroes, FLASH) ? null : 'off');
  const motion = switchWord(heroes, MOTION);
  setMotion(ctx.doc, motion && motion.v !== 'auto' ? motion.v : null);
  /* the keys: a window's band is drawn once, so an open one follows here; the rest is redrawn or patched by its own repaint */
  const keys = uiIron(ctx.doc) && switchWord(heroes, KEY_PICK);
  if (setKeyWord(keys ? keys.v : '')) patchHeadKeys(ctx);
  if (extras) extras.apply(ctx);
  else if (!asking && (devicePref('stats') === 'on' || devicePref('desk') === 'on' || ALERT_PICKS.some((p) => !p.defaultOn && switchOn(heroes, p)))) {
    asking = true;
    lateImport(EXTRAS_URL).then((m) => { extras = m; m.apply(ctx); }, () => {}).finally(() => { asking = false; });
  }
}

/** The page as no setting left it (the World pane is going). */
export function clearPlayPrefs(doc) {
  clearPanelAlpha(doc);
  if (shown) { doc.defaultView.removeEventListener(DEVICE_PREF, again); shown = null; }
  for (const [name] of WORDS) attr(doc.documentElement, name, null);
  attr(doc.documentElement, 'data-flash', null);
  setMotion(doc, null);
  setKeyWord('');
  if (extras) extras.clear();
}
