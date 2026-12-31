// ═══════════════════════════════════════════════════════════
// src/shell/death-replay-view.js — THE WINDOW A DEATH'S REPLAY PLAYS IN (./death-replay.js opens it).
//
// The World itself (src/world/world-boot.js), booted a second time on the replay's own character (../hunt-view/death-playback.js): the same ground,
// monsters, blows and numbers a hunt is drawn with. Under it Play, the line of the half minute with the death marked on it, the time left to the
// death, and Half Speed. The arena's fights play in it too (./arena-watch.js), with their results over the picture at the end. Space plays and pauses, Escape or Close ends it, and closing takes the second World with it.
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

const bodyHtml = (o) => '<div class="dr-world"><div class="world-stage"><p class="world-status" role="status">' + t('controls.loading') + '</p></div>'
  + (o.end ? '<div class="dr-end" hidden>' + o.end.html + '</div>' : '') + '</div>'
  + '<div class="dr-bar"><button type="button" class="hh-tool dr-play" disabled>' + t('early.watch_pause') + '</button>'
  + '<span class="dr-line"><input type="range" min="0" max="0" step="' + STEP_MS + '" value="0" disabled aria-label="' + esc(t('early.watch_time')) + '"><i class="dr-mark" aria-hidden="true"></i></span>'
  + '<span class="dr-left"></span>'
  + '<button type="button" class="hh-tool dr-slow" aria-pressed="false" disabled>' + t('early.watch_slow') + '</button>'
  + (o.end ? '<button type="button" class="hh-tool dr-skip">' + esc(o.end.label) + '</button>' : '') + '</div>';

let open = null;

/** Play `answer` (hr_death_replay) over the page. The focus goes back to `opener`. */
export const openReplay = (ctx, answer, opener) => openFilm(ctx, {
  title: t('early.watch_title'),
  async make(o) {
    const clips = await readClips(answer);
    if (!clips.length) throw new Error('a replay this build cannot read');
    return createPlayback(answer, clips, o);
  },
  left: (film, to) => (to > 0 ? t('early.watch_left', { time: clock(to) }) : t('early.watch_died', { name: film.fell })),
}, opener);

/**
 * Play a film over the page. `o`: title; make({ clock, like }) -> createPlayback's film; left(film, ms to its marked moment) -> the words beside the line;
 * end: { label, html } what stands over the picture once it is over, and the press that goes there; frame: world-boot.js opts.frame; mark: false when the line marks no moment; lost: said when it can't play.
 * @param {any} ctx @param {{title: string, make: (o: any) => Promise<any>, left: (film: any, to: number) => string, end?: {label: string, html: string}, frame?: (stage: HTMLElement) => {zoom: number, x: number, y: number}, mark?: boolean, lost?: string}} o @param {any} opener
 */
export async function openFilm(ctx, o, opener) {
  if (open) return;
  const doc = ctx.doc, win = doc.defaultView;
  const host = doc.createElement('div');
  host.className = 'dr-over';
  host.innerHTML = IK.win(bodyHtml(o), { title: o.title, cls: 'dr-win' + (o.end ? ' is-wide' : ''), cells: [{ kind: 'close', label: t('controls.close') }], attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title } });
  const $ = (q) => host.querySelector(q);
  const world = $('.dr-world'), status = $('.world-status'), play = $('.dr-play'), slow = $('.dr-slow'), line = $('input'), left = $('.dr-left'), close = $('.ik-cell'), end = $('.dr-end'), skip = $('.dr-skip');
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
    const at = film.at(), to = film.diedAt - at;
    if (doc.activeElement !== line || film.playing()) prop(line, 'value', String(Math.round(at)));
    attr(line, 'aria-valuetext', clock(at));
    line.style.setProperty('--dr-at', (at / film.length * 100).toFixed(2) + '%');
    text(left, o.left(film, to));
    if (end) { prop(end, 'hidden', at < film.length); prop(skip, 'disabled', at >= film.length); }
    text(play, t(film.playing() ? 'early.watch_pause' : at >= film.length ? 'early.watch_again' : 'early.watch_play'));
    attr(slow, 'aria-pressed', String(film.rate() !== 1));
  }
  const toggle = () => { if (!film) return; if (film.playing()) film.pause(); else film.play(); paint(); };
  /* the page's keys (the hero's hotkeys, a window's Escape) wait while the replay is up, and Tab stays inside it */
  function keys(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); return; }
    if (e.key === 'Tab') {
      const stops = [play, line, slow, skip, close].filter((x) => x && !x.disabled), i = stops.indexOf(/** @type {any} */ (doc.activeElement));
      e.preventDefault(); stops[(i + (e.shiftKey ? stops.length - 1 : 1) + (i < 0 && e.shiftKey ? 1 : 0)) % stops.length].focus();
    } else if (e.key === ' ' && !(/** @type {Element} */ (e.target)).matches('button')) { e.preventDefault(); toggle(); }
    e.stopPropagation();
  }

  host.addEventListener('click', (e) => { if (e.target === host || close.contains(/** @type {Node} */ (e.target))) shut(); });
  play.addEventListener('click', toggle);
  slow.addEventListener('click', () => { film.setRate(film.rate() === 1 ? SLOW : 1); paint(); });
  if (skip) skip.addEventListener('click', () => { if (film) { film.seek(film.length); if (runtime) runtime.step(); paint(); } else prop(end, 'hidden', false); });
  line.addEventListener('input', () => { film.seek(Number(line.value)); if (runtime) runtime.step(); paint(); });
  doc.addEventListener('keydown', keys, true);
  open = host;
  await SHEET().catch(() => null);
  if (gone) return;
  doc.body.appendChild(host);
  close.focus();

  try {
    film = await o.make({ clock: () => win.performance.now(), like: ctx.character });
    if (gone) return;
    film.pause();   // the clock waits for the World
    world.classList.add('active');
    const chrome = doc.createElement('div');   // the pane's place name and its Town switch: this window has neither
    const made = await bootWorld(world, { view: film.view, character: film.character, chrome, frame: o.frame });
    if (gone) { made.destroy(); return; }
    runtime = made;
  } catch (e) {
    console.error('[replay] the replay did not open', e);
    if (!gone) { if (status.isConnected) text(status, o.lost || t('early.watch_lost')); else world.replaceChildren(Object.assign(doc.createElement('p'), { className: 'world-status', textContent: o.lost || t('early.watch_lost') }), ...(end ? [end] : [])); if (end) prop(end, 'hidden', false); }
    return;
  }
  prop($('.dr-mark'), 'hidden', o.mark === false);
  prop(line, 'max', String(Math.floor(film.length)));
  host.style.setProperty('--dr-died-n', (film.diedAt / film.length).toFixed(4));
  for (const x of [play, line, slow]) prop(x, 'disabled', false);
  film.play();
  runtime.sync();
  paint();
  tick = win.setInterval(paint, STEP_MS);
}
