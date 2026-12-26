// ═══════════════════════════════════════════════════════════
// src/shell/death-replay-view.js — THE WINDOW A DEATH'S REPLAY PLAYS IN (./death-replay.js opens it).
//
// The World itself (src/world/world-boot.js), booted a second time on the replay's own character (../hunt-view/death-playback.js): the same ground,
// monsters, blows and numbers a hunt is drawn with. Under it Play, the line of the half minute with the death marked on it, the time left to the
// death, and Half Speed. Space plays and pauses, Escape or Close ends it, and closing takes the second World with it.
// ═══════════════════════════════════════════════════════════
import '../data/text/late/early.js';
import { IK } from '../render/iron-kit.js';
import { attr, prop, text } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { lazySheet } from './lazy-sheet.js';
import { bootWorld } from '../world/world-boot.js';
import { readClips, createPlayback } from '../hunt-view/death-playback.js';

const SHEET = lazySheet(new URL('../styles/death-replay.css', import.meta.url).href + new URL(import.meta.url).search, 'death-replay');
const SLOW = 0.5;
const STEP_MS = 100;
/** "0:12" of whole seconds */
export const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

const bodyHtml = () => '<div class="dr-world"><div class="world-stage"><p class="world-status" role="status">' + t('controls.loading') + '</p></div></div>'
  + '<div class="dr-bar"><button type="button" class="hh-tool dr-play" disabled>' + t('early.watch_pause') + '</button>'
  + '<span class="dr-line"><input type="range" min="0" max="0" step="' + STEP_MS + '" value="0" disabled aria-label="' + esc(t('early.watch_time')) + '"><i class="dr-mark" aria-hidden="true"></i></span>'
  + '<span class="dr-left"></span>'
  + '<button type="button" class="hh-tool dr-slow" aria-pressed="false" disabled>' + t('early.watch_slow') + '</button></div>';

let open = null;

/** Play `answer` (hr_death_replay) over the page. The focus goes back to `opener`. */
export const openReplay = (ctx, answer, opener) => openFilm(ctx, { title: t('early.watch_title'),
  make: async (o) => { const clips = await readClips(answer); return clips.length ? createPlayback(answer, clips, o) : null; },
  left: (film) => { const to = film.diedAt - film.at(); return to > 0 ? t('early.watch_left', { time: clock(to) }) : t('early.watch_died', { name: film.fell }); } }, opener);

/** ANY FILM (death-playback.js createPlayback) in this window: `title`; `make(o)` answers the film, or null for one this build cannot read; `left(film)`
    the words at the end of its line; `mark` false: no moment is marked on the line. */
export async function openFilm(ctx, { title, make, left: says, mark = true }, opener) {
  if (open) return;
  const doc = ctx.doc, win = doc.defaultView;
  const host = doc.createElement('div');
  host.className = 'dr-over';
  host.innerHTML = IK.win(bodyHtml(), { title, cls: 'dr-win', cells: [{ kind: 'close', label: t('controls.close') }], attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': title } });
  const $ = (q) => host.querySelector(q);
  const world = $('.dr-world'), status = $('.world-status'), play = $('.dr-play'), slow = $('.dr-slow'), line = $('input'), left = $('.dr-left'), close = $('.ik-cell');
  if (!doc.documentElement.hasAttribute('data-ui')) close.textContent = '×';   // the kit's cell is a picture; without the new interface its X is text
  let runtime = null, tick = 0, film = null, gone = false;

  function shut() {
    gone = true; open = null;
    win.clearInterval(tick);
    doc.removeEventListener('keydown', keys, true);
    if (runtime) runtime.destroy();
    host.remove();
    if (opener && opener.isConnected) opener.focus();
  }
  function paint() {
    const at = film.at();
    if (doc.activeElement !== line || film.playing()) prop(line, 'value', String(Math.round(at)));
    attr(line, 'aria-valuetext', clock(at));
    line.style.setProperty('--dr-at', (at / film.length * 100).toFixed(2) + '%');
    text(left, says(film));
    text(play, t(film.playing() ? 'early.watch_pause' : at >= film.length ? 'early.watch_again' : 'early.watch_play'));
    attr(slow, 'aria-pressed', String(film.rate() !== 1));
  }
  const toggle = () => { if (!film) return; if (film.playing()) film.pause(); else film.play(); paint(); };
  /* the page's keys (the hero's hotkeys, a window's Escape) wait while the replay is up, and Tab stays inside it */
  function keys(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); return; }
    if (e.key === 'Tab') {
      const stops = [play, line, slow, close].filter((x) => !x.disabled), i = stops.indexOf(/** @type {any} */ (doc.activeElement));
      e.preventDefault(); stops[(i + (e.shiftKey ? stops.length - 1 : 1) + (i < 0 && e.shiftKey ? 1 : 0)) % stops.length].focus();
    } else if (e.key === ' ' && !(/** @type {Element} */ (e.target)).matches('button')) { e.preventDefault(); toggle(); }
    e.stopPropagation();
  }

  host.addEventListener('click', (e) => { if (e.target === host || close.contains(/** @type {Node} */ (e.target))) shut(); });
  play.addEventListener('click', toggle);
  slow.addEventListener('click', () => { film.setRate(film.rate() === 1 ? SLOW : 1); paint(); });
  line.addEventListener('input', () => { film.seek(Number(line.value)); if (runtime) runtime.step(); paint(); });
  doc.addEventListener('keydown', keys, true);
  open = host;
  await SHEET().catch(() => null);
  if (gone) return;
  doc.body.appendChild(host);
  close.focus();

  try {
    const made = await make({ clock: () => win.performance.now(), like: ctx.character });
    if (!made) throw new Error('a replay this build cannot read');
    if (gone) return;
    film = made;
    film.pause();   // the clock waits for the World
    world.classList.add('active');
    const chrome = doc.createElement('div');   // the pane's place name and its Town switch: this window has neither
    const stage = await bootWorld(world, { view: film.view, character: film.character, chrome });
    if (gone) { stage.destroy(); return; }
    runtime = stage;
  } catch (e) {
    console.error('[replay] the replay did not open', e);
    if (!gone) { if (status.isConnected) text(status, t('early.watch_lost')); else world.replaceChildren(Object.assign(doc.createElement('p'), { className: 'world-status', textContent: t('early.watch_lost') })); }
    return;
  }
  prop($('.dr-mark'), 'hidden', !mark);
  prop(line, 'max', String(Math.floor(film.length)));
  host.style.setProperty('--dr-died-n', (film.diedAt / film.length).toFixed(4));
  for (const x of [play, line, slow]) prop(x, 'disabled', false);
  film.play();
  runtime.sync();
  paint();
  tick = win.setInterval(paint, STEP_MS);
}
