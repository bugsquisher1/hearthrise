// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/town-iron/camp.js — THE ROAD TO MORROW WITH A CAMP ON EACH SIDE OF IT (?ui=iron; the owner's leftover screens, 2026-12-22):
// the First Flame's fire on the left, the Last Ember's on the right, the milestone and the account's heroes between them.
//
// Drawn at 1 art px, shown at 2, from the Ox Road's own ground and props. Where the heroes stand is the caller's to say, from the server's section
// (../faction-join-iron.js, ../character/iron-faction.js); they walk there from where this picture last had them. Under reduced motion they stand there.
// ════════════════════════════════════════════════════════════════════════
import { FACTION_DIR, FACTION_ART } from '../../../data/item-art.js';
import { heldImage } from '../../../render/images.js';
import { heroSprite } from '../../../session/hero-look.js';
import { IMG, LOADED, el, lit, pxCanvas, std, trim } from './brush.js';
import { actor, beat, folk, still, strip } from './strip.js';

const GOLD = '255,196,104', RED = '235,84,46';
/* what lies in each camp: [prop, its middle from the picture's, its feet under the ground line, whether the low picture keeps it] */
/** @type {readonly [string, number, number, boolean?][]} */
const LIES = Object.freeze([['vigilwood', -176, 52], ['bedrolls', -172, 62], ['shrine', -125, 44, true], ['kegs', 156, 36, true], ['harrycart', 200, 56], ['orepile', 239, 66]]);
const PINES = Object.freeze([[0.03, 12], [0.17, 4], [0.3, -4], [0.44, 2], [0.55, -2], [0.68, 6], [0.81, 0], [0.94, 10]]);
/* a banner's cloth: its middle, its light folds, its dark ones */
const CLOTH = Object.freeze({ first_flame: ['#8a6a2c', '#a8853d', '#5f4719'], last_ember: ['#6a1f17', '#86301f', '#43130e'] });
/* where up to four heroes stand: across the road, and round the figure of the side they joined */
const APART = 32, ROUND = Object.freeze([[], [-30], [-30, 30], [-62, -30, 30], [-62, -30, 30, 62]]);
const FIRE_AT = 134, FIGURE_AT = 98;

/** The heroes a camp shows: the account's open ones, by their slots. */
export const campParty = (ctx) => (ctx.peers ? ctx.peers() : [ctx.character]).filter(Boolean).sort((a, b) => a.slot - b.slot).slice(0, 4);
/** What of them the picture depends on, for its signature. */
export const partyLook = (heroes) => heroes.map(heroSprite);

function ground(b, w, h, row) {
  const floor = LOADED.get('oxroad-floor'), art = floor && floor.manifest.terrain.ox_road_ground;
  if (!art) return;
  /* the road is one painted picture kept as its 32 px squares, row after row: this window onto it starts 13 squares in */
  const [across] = art.cycle, tiles = art.tiles['1111'], up = row & 31, top = row >> 5;
  for (let y = 0; y * 32 - up < h; y++) for (let x = 0; x * 32 - 4 < w; x++) {
    const at = tiles[(top + y) * across + 13 + x];
    if (at) b.drawImage(floor.image, at[0], at[1], 32, 32, x * 32 - 4, y * 32 - up, 32, 32);
  }
}
function backdrop(w, h, o, line) {
  const mid = w >> 1, seen = (Y) => (o.low ? Math.max(Y, 38) : Y);   // the lowest picture still shows the tall ones, not only their feet
  return pxCanvas(w, h, (r, b) => {
    ground(b, w, h, o.row);
    r(0, 0, w, h, 'rgba(6,8,16,.42)');
    const dusk = b.createLinearGradient(0, 0, 0, h);
    dusk.addColorStop(0, 'rgba(5,6,12,.55)'); dusk.addColorStop(0.5, 'rgba(5,6,12,0)');
    r(0, 0, w, h, dusk);
    if (IMG.pine) { b.globalAlpha = 0.5; for (const [q, down] of PINES) b.drawImage(IMG.pine, (q * w - IMG.pine.width / 2) | 0, line - IMG.pine.height + down); b.globalAlpha = 1; }
    lit(b, mid - FIRE_AT, line + 44, 130, 0.3, GOLD); lit(b, mid + FIRE_AT, line + 46, 130, 0.3, RED);
    const lay = (k, X, Y) => { const im = trim(k); if (im) std(b, k, X - (im.width >> 1), Y, { shade: true }); };
    for (const [k, X, Y, low] of LIES) if (!o.low || low) lay(k, o.low && k === 'shrine' ? 32 : mid + X, seen(line + Y));
    lay('milestone', mid, seen(line + 28));
    if (IMG.watchfire) b.drawImage(IMG.watchfire, mid + 118, line + 14);
  });
}

/* a fire's light on the ground about it, breathing */
function glow(host, X, Y, c, late) {
  const g = pxCanvas(104, 104, (r, x) => lit(x, 52, 52, 50, 0.42, c));
  g.className = 'ti-live';
  g.style.left = (X - 52) * 2 + 'px'; g.style.top = (Y - 52) * 2 + 'px';
  host.appendChild(g);
  let i = late;
  beat(g, 125, () => { g.style.opacity = String(0.86 + 0.07 * (i++ % 3)); return true; });
}
const shade = (X, Y) => { const s = pxCanvas(18, 4, (r) => r(0, 0, 18, 4, 'rgba(0,0,0,.38)')); s.className = 'ti-live'; s.style.left = (X - 9) * 2 + 'px'; s.style.top = (Y - 2) * 2 + 'px'; return s; };
function figure(host, who, dir, X, Y) {
  const f = folk(who, 'idle', dir);
  if (!f) return;
  const fw = f.image.width / f.n, s = strip(f.image, fw, f.n, X - fw / 2, Y - 58, f.fps);
  host.appendChild(shade(X, Y));
  if (s) host.appendChild(s);
}
/* one hero, walking from `from` to `to` and turning to `face` there */
function hero(host, cs, from, to, Y, face) {
  const doc = host.ownerDocument, box = el('div'), put = (X) => { box.style.left = Math.round(X) * 2 + 'px'; };
  const stand = () => box.appendChild(actor(doc, cs, 'idle', face, 0, Y));
  box.className = 'ti-live';
  box.style.top = '0px';
  box.appendChild(shade(0, Y));
  host.appendChild(box);
  if (from === to || still(doc)) { put(to); stand(); return; }
  const walk = box.appendChild(actor(doc, cs, 'walk', to > from ? 'e' : 'w', 0, Y));
  let at = from;
  put(at);
  beat(box, 125, () => {
    at += Math.sign(to - at) * Math.min(5, Math.abs(to - at));
    put(at);
    if (at !== to) return true;
    walk.remove(); stand();
    return false;
  });
}

function banner(host, side, left, tall) {
  const [mid, light, dark] = CLOTH[side], c = pxCanvas(48, tall, (r) => {
    r(0, 0, 48, 4, '#120c07'); r(1, 1, 46, 2, '#5a3f26'); r(1, 1, 46, 1, '#8a6039');
    for (let y = 3; y < tall; y++) for (let X = 3, cut = y - tall + 10; X < 45; X++) {
      if (cut > 0 && Math.abs(X - 23.5) < cut * 2.1 - 1) continue;
      const fold = (X + 3) % 12;
      r(X, y, 1, 1, X === 3 || X === 44 ? '#120a08' : fold < 2 ? dark : fold > 8 && fold < 11 ? light : mid);
    }
    r(5, 6, 38, 1, '#d8b46c'); r(5, 6, 1, tall - 20, '#d8b46c'); r(42, 6, 1, tall - 20, '#d8b46c');
  });
  c.className = 'ti-live ti-cloth';
  c.style.top = '0px'; c.style[left ? 'left' : 'right'] = '22px';
  host.appendChild(c);
  if (FACTION_ART.includes(side)) heldImage(host.ownerDocument, FACTION_DIR + side + '.png').then((im) => { const x = c.getContext('2d'); if (x) x.drawImage(im, 8, 12, 32, 32); }).catch(() => {});
}

const STOOD = new WeakMap();   // the picture's box -> where its heroes stood last
/**
 * The road into `host`, `w` by `h` art px. o: { party, row (the painted road's first row shown), line (the ground line's height), low (the short
 * picture of the Faction page), stand (where the party stands: -1 the First Flame's camp, 0 the road, 1 the Last Ember's), start (where it stood
 * before this picture was first shown), face (which way it looks there), lost (the side it did not join, in the dark), banners (their height) }.
 */
export function drawCamp(host, w, h, o) {
  const mid = w >> 1, line = o.line, n = o.party.length, was = STOOD.has(host) ? STOOD.get(host) : o.start || 0, on = o.stand;
  host.textContent = '';
  host.appendChild(backdrop(w, h, o, line));
  const fire = strip(IMG.vigilfire, 32, 4, mid - 150, line + 13, 6);
  if (fire) host.appendChild(fire);
  glow(host, mid - FIRE_AT, line + 22, GOLD, 0); glow(host, mid + FIRE_AT, line + 28, RED, 1);
  figure(host, 'outfit_flamebearer', 'se', o.low ? 30 : mid - FIGURE_AT, line + 60);
  figure(host, 'outfit_emberkeeper', 'sw', o.low ? w - 34 : mid + FIGURE_AT, line + 60);
  /* on the road the party stands abreast; in a camp it stands round that side's figure (the low picture has no room: abreast there too) */
  const place = (at, i) => { const abreast = Math.round((i - (n - 1) / 2) * APART); return o.low ? abreast + Math.round(at * 62) : at ? Math.sign(at) * FIGURE_AT + ROUND[n][i] : abreast; };
  o.party.forEach((cs, i) => {
    const to = place(on, i), Y = line + (n > 2 && (i === 0 || i === n - 1) ? 68 : o.low ? 71 : 75);
    hero(host, cs, mid + place(was, i), mid + to, Y, o.face || (on ? (to < Math.sign(on) * FIGURE_AT ? 'e' : 'w') : 'n'));
  });
  STOOD.set(host, on);
  if (o.lost) {
    const left = o.lost === 'first_flame', dark = pxCanvas(mid, h, (r, x) => {
      const g = x.createLinearGradient(left ? 0 : mid, 0, left ? mid : 0, 0);
      g.addColorStop(0.56, 'rgba(5,6,10,.66)'); g.addColorStop(1, 'rgba(5,6,10,0)');
      r(0, 0, mid, h, g);
    });
    dark.className = 'ti-live';
    dark.style.top = '0px'; dark.style.left = (left ? 0 : mid * 2) + 'px';
    host.appendChild(dark);
  }
  if (o.banners) { banner(host, 'first_flame', true, o.banners); banner(host, 'last_ember', false, o.banners); }
}
