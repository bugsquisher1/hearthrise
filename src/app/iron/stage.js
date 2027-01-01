// ════════════════════════════════════════════════════════════════════════
// src/app/iron/stage.js — THE STAGE OF THE FIRST SCREENS (?ui=iron): the Great Hearth at night (./scene.js) with one framed window over it, kept
// from screen to screen so the fire never starts over (owner-approved prototype 2026-12-22).
//
//   createStage(win, version)   { el, scene, show(root, screen), over(o), tip(el, html), layout(), size() }
//     show    a screen: { door, lit, cold, title, width, body, cls, figures(stage), place(stage), shown() }. `door`: the wide view with the name, the banner
//             and the tagline; else the close view of the heroes. Drawn at once, under a short fade up from the dark
//     over    a second window over the first (the reader, the notice board, the supplies): { title, width, height, body, over: 'window'|'heroes' }.
//             Close, Escape or a press beside it closes it and gives the focus back
// Sizes come from the page: the art is enlarged by whole pixels only, so it is never smeared.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../render/iron-kit.js';
import { upright } from '../../render/mobile-query.js';
import { t } from '../../render/player-text.js';
import { createScene, NAME_Y } from './scene.js';
import { SQUARE } from './scene-light.js';
import { standAt } from './parts.js';
import '../../data/text/late/entry.js';

const TIGHT_W = 1500, LOW_H = 860, SOUND_H = 52, EDGE = 5, LOW_TAG = 18, SAID = 30, PLATE_H = 22;   // SAID: a refusal's line in a form
/* the forged name's sheet: three heats beside each other, and the art px of it that hangs on the banner's pole */
const NAME = Object.freeze({ w: 309, h: 54, mid: 181 });

export function createStage(win, version) {
  const doc = win.document;
  const el = doc.createElement('main');
  el.className = 'idoor';
  el.innerHTML = '<div class="id-name" role="img" aria-label="Hearthrise"></div><div class="id-hits"></div>'
    + '<p class="id-tag"><span></span><small></small></p><div class="id-hud"></div><div class="id-over" hidden></div><div class="id-veil"></div><div class="id-tip" hidden></div>';
  const [mark, hits, tag, hud, overBox, veil, tipBox] = /** @type {HTMLElement[]} */ (Array.from(el.children));
  tag.firstChild.textContent = t('entry.tagline');
  tag.lastChild.textContent = t('entry.genre');
  const scene = createScene(win, version);
  el.insertBefore(scene.canvas, mark);
  scene.ready.then(() => el.classList.add('is-lit'), () => { /* the windows stand on the dark */ });
  let now = null, frame = null, shut = null, z = 1, winL = 0, free = 0, seatY = 0, gap = 0, laid = 0, plate = 0;
  /** @type {Record<string, any>} */
  const self = { el, scene, hits, hud, zoom: () => z, winLeft: () => free, frame: () => frame };

  scene.onLight = (n) => { if (now && now.door) mark.style.setProperty('--heat', String(n === 6 ? 2 : n % 3)); };
  self.size = () => ({ w: el.clientWidth || win.innerWidth, h: el.clientHeight || win.innerHeight });
  /* THE WINDOW'S PLACE on the page's height, asked again when a refusal's line makes it taller: it moves up only where the page ends. A tagline with no
     room left over it goes whole, never half behind the window. The sound's press drops its words when the window reaches down to it */
  const seat = () => {
    if (!frame) return;
    const H = self.size().h, tall = frame.offsetHeight, over = now.door ? tag.offsetHeight + gap : 0, top = Math.max(18, Math.min(seatY, H - tall - EDGE));
    frame.style.top = top + 'px';
    tag.style.top = top - over + 'px';
    tag.style.visibility = top - over < EDGE ? 'hidden' : '';
    if (now.door && el.classList.contains('is-up')) crest(top, over);
    el.classList.toggle('is-snug', top + tall > H - SOUND_H);
  };
  /* UPRIGHT, THE NAME STANDS OVER THE WINDOW, never behind it (the second party audit, 2026-12-27): above the tagline, or in its place where the page has
     no room for both */
  const crest = (top, over) => {
    if (z > 1 && plate >= 4 && plate + NAME.h * z <= top - over) return;   // it hangs on the banner's pole, as beside a window
    const high = NAME.h * z, both = top - over - high - 6 >= 4, alone = top - PLATE_H - high >= 4;
    if (!both && alone) tag.style.visibility = 'hidden';
    mark.style.visibility = both || alone ? '' : 'hidden';
    mark.style.left = Math.round((self.size().w - NAME.w * z) / 2) + 'px';
    mark.style.top = Math.round(both ? top - over - high - 6 : top - PLATE_H - high) + 'px';
  };
  /* a form that grew after it was laid out (the servers' line, a refusal) and pushed the tagline out is laid out again, once at that height */
  const grows = win.ResizeObserver ? new win.ResizeObserver(() => { seat(); if (now.door && tag.style.visibility && frame.offsetHeight !== laid) self.layout(); }) : null;

  self.layout = () => {
    if (!now || !el.isConnected) return;
    const { w: W, h: H } = self.size(), tight = W <= TIGHT_W;
    /* a page held upright has no room beside the window: it stands across the page, and the square shows over it. With the new phone look on (off until
       the owner says yes) every page taller than it is wide is one, and the square is large enough to reach its foot */
    const look = upright(win), up = W < now.width + 214 || (look && H > W), tall = look ? Math.max(1, Math.floor(W / 360), Math.ceil(H / SQUARE.h)) : 1;
    /* a phone held sideways: the whole name stands beside the window (it read EARTHRISE, 2027-01-01) */
    const beside = look && !up && !!now.door && H <= 540, wide = Math.min(now.width, W - 16, beside ? W - NAME.w - 26 : W);
    el.classList.toggle('is-up', up);
    frame.style.width = wide + 'px';
    frame.style.height = now.height ? Math.min(now.height(H), H - 32) + 'px' : '';
    winL = up ? Math.round((W - wide) / 2) : W - Math.round(tight ? W * 0.03 : W * 0.065) - wide;
    frame.style.left = winL + 'px';
    free = up ? W : winL;
    el.classList.remove('is-low');
    if (now.door) {
      z = up ? tall : Math.max(1, Math.floor(Math.min(W / 640, H / 360)));
      scene.look({ W, H, z, fx: 800, fy: 590, px: free / 2, py: up ? Math.max(H - frame.offsetHeight - 90 * z, z > 1 ? (590 - NAME_Y) * z + 8 : 239) : Math.max(H * 0.645, 239 * z) });
      const [hx, ty] = scene.at(800, NAME_Y);
      mark.style.visibility = '';
      mark.style.left = Math.max(beside ? 4 : -W, Math.round(hx - NAME.mid * z)) + 'px';
      mark.style.top = (plate = Math.round(ty)) + 'px';
      mark.style.setProperty('--z', String(z));
      /* the tagline is whole over the window, never either side of the banner (owner, 2026-12-22) */
      const mid = winL + wide / 2, full = tight ? 22 : Math.round(z * 9.4), room = up ? wide : 2 * Math.min(mid - hx - NAME.w * z * 0.4, W - mid) - 24;
      const size = (px) => { tag.style.fontSize = px + 'px'; /** @type {HTMLElement} */ (tag.lastChild).style.fontSize = Math.max(12, Math.round(px * 0.74)) + 'px'; };
      const fit = (px) => { size(px); if (tag.offsetWidth > room) size(Math.floor(px * room / tag.offsetWidth)); };
      fit(full);
      tag.style.left = mid + 'px';
      gap = tight ? 24 : 38;
      /* a short page: the form stands closer together, then the tagline a size down, before it is let go */
      const short = (more) => frame.offsetHeight + tag.offsetHeight + gap + 2 * EDGE + more > H;
      if (short(SAID)) { el.classList.add('is-low'); gap = 22; if (short(0)) fit(LOW_TAG); }
    } else {
      z = up ? tall : Math.max(1, Math.floor(Math.min(free / 214, H / 190)));
      el.classList.toggle('is-near', z < 4); el.classList.toggle('is-far', look && z < 2); hits.style.setProperty('--z', String(z));   // the five stand 60 px a zoom step apart: under four a long name takes two lines
      scene.look({ W, H, z, fx: 800, fy: z < 3 && !up ? 762 : H < LOW_H ? 741 : 750, px: free / 2, py: up ? H - frame.offsetHeight - EDGE : H });
    }
    seatY = up ? H : Math.max(Math.round((H - frame.offsetHeight) / 2 + 8), now.door ? tag.offsetHeight + gap + EDGE : 0);
    laid = frame.offsetHeight;
    seat();
    if (now.place) now.place(self);
  };

  self.show = (root, screen) => {
    const cut = now && el.isConnected && now.key !== screen.key;
    if (shut) shut();
    self.untip();
    if (el.parentNode !== root) root.appendChild(el);
    now = screen;
    hits.innerHTML = '';
    hud.innerHTML = IK.win('', { title: screen.title, cls: 'id-win ' + (screen.cls || '') });
    frame = /** @type {HTMLElement} */ (hud.firstChild);
    frame.appendChild(screen.body);
    if (grows) { grows.disconnect(); grows.observe(frame); }
    el.classList.toggle('is-door', !!screen.door);
    scene.set({ lit: !!screen.lit, cold: !!screen.cold, banner: !!screen.door, board: false });
    if (screen.figures) screen.figures(self); else scene.stand([]);
    self.layout();
    if (cut) { veil.classList.remove('is-up'); void veil.offsetWidth; veil.classList.add('is-up'); }
  };
  /** The window's name changed with its state (Signing In). */
  self.title = (words) => { const p = frame && frame.querySelector('.ik-plate'); if (p) p.textContent = words; };

  self.over = (o) => {
    if (shut) shut();
    const back = /** @type {HTMLElement} */ (doc.activeElement), { w: W, h: H } = self.size();
    overBox.innerHTML = IK.win('', { title: o.title, cls: 'id-win id-second', cells: [{ kind: 'close', label: t('controls.close') }], attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title } });
    const box = /** @type {HTMLElement} */ (overBox.firstChild), w = Math.min(o.width, W - 60), h = Math.min(o.height, H - 60);
    standAt(box, { width: w, height: h, left: Math.round(((o.wide ? W : winL) - w) / 2), top: Math.round((H - h) / 2 + 6) });
    o.body.classList.add('id-reader');
    o.body.tabIndex = 0;
    box.appendChild(o.body);
    overBox.hidden = false;
    self.untip();
    const close = /** @type {HTMLElement} */ (box.querySelector('.ik-cell'));
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); shut(); }
      else if (e.key === 'Tab') {   // the second window holds the focus while it is up
        const all = [close, ...Array.from(o.body.querySelectorAll('button, a')), o.body], at = all.indexOf(/** @type {HTMLElement} */ (doc.activeElement));
        e.preventDefault();
        /** @type {HTMLElement} */ (all[(at + (e.shiftKey ? all.length - 1 : 1)) % all.length]).focus();
      }
    };
    const press = (e) => { if (e.target === overBox || e.target === close) shut(); };
    overBox.addEventListener('keydown', key);
    overBox.addEventListener('click', press);
    shut = () => {
      shut = null;
      overBox.removeEventListener('keydown', key);
      overBox.removeEventListener('click', press);
      overBox.hidden = true;
      overBox.innerHTML = '';
      if (back && back.isConnected) back.focus();
    };
    o.body.focus();
    return shut;
  };

  /* ONE TOOLTIP: beside what it names, inside the page */
  self.untip = () => { tipBox.hidden = true; };
  self.tip = (on, html, beside) => {   // beside: what the card must leave in sight, when that is more than the square itself
    const show = () => {
      const says = html();   // '': it says nothing right now
      if (!says) return self.untip();
      tipBox.innerHTML = says;
      tipBox.hidden = false;
      const r = (beside || on).getBoundingClientRect(), b = el.getBoundingClientRect(), W = tipBox.offsetWidth, H = tipBox.offsetHeight;
      const left = r.left - b.left - W - 8 > 6 ? r.left - b.left - W - 8 : Math.min(r.right - b.left + 8, b.width - W - 6);
      tipBox.style.left = Math.max(6, left) + 'px';
      tipBox.style.top = Math.max(6, Math.min(r.top - b.top, b.height - H - 6)) + 'px';
    };
    /* a square that comes under a still pointer opens nothing until it moves (Fable review 2026-12-23 B7: Mend stood over the new hero's colors) */
    on.addEventListener('mousemove', () => { if (tipBox.hidden) show(); });
    on.addEventListener('focus', show);
    on.addEventListener('mouseleave', self.untip);
    on.addEventListener('blur', self.untip);
  };

  scene.onReady = () => self.layout();   // the heroes' art is in: names over their heads, faces in the list
  win.addEventListener('resize', self.layout);
  return self;
}
