// ════════════════════════════════════════════════════════════════════════
// src/app/iron/entry.js — THE FIRST SCREENS OF THE NEW INTERFACE (?ui=iron): what src/app/boot.js calls in place of today's sign-in, characters and
// creation screens while the switch is on (./entry-door.js brings it with the game half). One stage (./stage.js) is kept behind all of them.
//
//   createEntry(win)   { auth, entering, slow, reconnecting, leaving, dress, heroes, create, leave }
//     auth(root, o)          the account forms: { auth, mode, site, on }, on = { signedIn(), drawn?(mode) } (read at each call: ../steam-door.js puts its own there)
//     entering(root)         on the way in, the fire lit; slow() says the server is taking its time
//     reconnecting(root, o)  the line lost with a login kept: { now } asks again at once
//     dress(root, draw)      one of today's own notices (closed, banned), drawn by `draw(holder)`, in this frame
//     leaving(root, o)       an account set to be deleted, the fire down to coals: ./leaving.js
//     heroes(root, o), create(root, o)   ./select.js and ./create.js
// Nothing here talks to the server but through what boot.js hands it.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/entry.js';
import { BUILD } from '../../build-info.js';
import { colorOf } from './dyes.js';
import { IK } from '../../render/iron-kit.js';
import { t } from '../../render/player-text.js';
import { createStage } from './stage.js';
import { BOARD } from './scene.js';
import { accountScreen } from './account-forms.js';
import { watchServers } from './servers.js';
import { openBoard } from './notices.js';
import { soundButton } from './sound.js';
import { heroesScreen } from './select.js';
import { createScreen } from './create.js';
import { leavingScreen } from './leaving.js';
import { node, link, messageHtml, headHtml, standAt, WAIT } from './parts.js';

/* four heroes warm themselves at the fire of the sign-in screens: a priest, a knight, a berserker, a traveler; two in their own colors */
const WATCH = Object.freeze([['outfit_dawnward', 742, 707, null], ['outfit_knight', 777, 701, [6, 13, 13, 0]], ['outfit_berserker', 824, 701, [13, 5, 3, 0]], ['outfit_sweeps_coat', 860, 707, null]]);
/* every sprite the first screens may stand up before the roster is read */
const CAST = Object.freeze(WATCH.map((w) => w[0]).concat('outfit_ranger', 'outfit_sorcerer', 'outfit_druid'));

export function createEntry(win) {
  const doc = win.document, stage = createStage(win, BUILD.cache);
  let servers = null, board = null, now = '';
  const memory = { slot: -1 };   // the hero picked on the list, over a redraw
  stage.scene.cast(CAST);
  const sound = soundButton(win, stage);
  const show = (root, screen) => { now = screen.key; stage.show(root, screen); if (screen.shown) screen.shown(); if (sound) sound.wake(); };

  /* the notice board on the square, and what it says over itself while the servers are not simply up */
  function placeBoard(s) {
    const [x, y] = s.scene.at(BOARD.x, BOARD.y), z = s.zoom();
    if (!board || !board.isConnected) {
      board = node(doc, '<div class="id-boardspot"><button type="button" class="id-mark" aria-label="' + t('entry.board') + '"></button><span hidden></span></div>');
      const press = /** @type {HTMLElement} */ (board.firstChild), over = (v) => () => s.scene.set({ board: v });
      for (const [ev, v] of /** @type {[string, boolean][]} */ ([['mouseenter', true], ['focus', true], ['mouseleave', false], ['blur', false]])) press.addEventListener(ev, over(v));
      press.addEventListener('click', () => openBoard(stage, servers ? servers.now() : { kind: '', left: '' }));
      s.tip(press, () => IK.tip({ name: t('entry.board'), sub: t('entry.board_tip') }));
      s.hits.appendChild(board);
    }
    standAt(board, { left: x, top: y, width: BOARD.w * z, height: BOARD.h * z });
    sayServers();
  }
  function sayServers() {
    const w = servers ? servers.now() : { kind: '', words: '' };
    const row = stage.el.querySelector('[data-id-servers]');
    if (row) { row.toggleAttribute('hidden', !w.kind); row.className = 'id-servers is-' + w.kind; row.lastChild.textContent = w.words; }
    if (board) { const s = /** @type {HTMLElement} */ (board.lastChild); s.hidden = w.kind !== 'soon' && w.kind !== 'off'; s.textContent = w.kind === 'soon' ? t('entry.maintenance') : w.words; }
  }
  const door = (screen) => Object.assign({ door: true, width: 430,
    figures: () => stage.scene.stand(/** @type {any[][]} */ (WATCH).map(([id, x, y, dyes]) => ({ id, x, y, dir: 'n', dyes: dyes ? dyes.map((d) => colorOf(doc, d)) : null }))),
    place: placeBoard }, screen);

  return {
    /** A screen of these is up in `root`. */
    up: (root) => stage.el.parentNode === root,
    auth(root, o) {
      if (!servers) servers = watchServers(win, o.site, sayServers);
      const S = { win, doc, stage, auth: o.auth, typed: { email: '', wait: 0 }, signedIn: () => o.on.signedIn(),
        go: (mode) => { show(root, door(accountScreen(S, mode))); if (o.on.drawn) o.on.drawn(mode); } };
      S.go(o.mode);
      servers.ask();
    },
    entering(root) {
      show(root, door({ key: 'entering', title: t('entry.entering_title'), lit: true,
        body: node(doc, '<div class="id-body">' + headHtml(t('entry.entering')) + WAIT + '<p class="id-para" data-id-slow hidden>' + t('entry.still_entering') + '</p><p class="id-mid">' + link(t('entry.cancel'), { 'data-app': 'sign-out' }) + '</p></div>') }));
      stage.scene.ignite();
    },
    slow() { const p = stage.el.querySelector('[data-id-slow]'); if (p) { p.toggleAttribute('hidden', false); stage.layout(); } },
    reconnecting(root, o) {
      const body = node(doc, '<div class="id-body" data-reconnecting><p class="id-para" role="status" aria-live="polite" data-reconnect-line data-plain="' + t('entry.lost_lead') + '">' + t('entry.lost_lead') + '</p>' + WAIT
        + IK.btn(t('entry.reconnect'), { primary: true, cls: 'id-wide', attrs: { 'data-id-now': '' } }) + '<p class="id-mid">' + link(t('entry.sign_in_again'), { 'data-app': 'sign-in' }) + '</p></div>');
      body.querySelector('[data-id-now]').addEventListener('click', o.now);
      show(root, door({ key: 'reconnecting', title: t('entry.lost'), body }));
    },
    leaving(root, o) { show(root, door(Object.assign(leavingScreen(doc, o), { figures: null }))); },
    dress(root, draw) {
      const body = node(doc, '<div class="id-body id-dressed"></div>');
      draw(body);
      const title = body.querySelector('.auth-title');
      show(root, door({ key: 'dressed', title: title ? title.textContent : 'Hearthrise', body }));
    },
    heroes: (root, o) => show(root, heroesScreen(win, stage, Object.assign({ memory }, o))),
    /** The creation step; { destroy } ends it. */
    create(root, o) { const s = createScreen(win, stage, o); show(root, s); return { destroy: s.destroy }; },
    key: () => now,
    messageHtml,
  };
}
