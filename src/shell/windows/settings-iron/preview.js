// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/preview.js — THE SMALL FIGHT over Combat Text, Effects and Accessibility (?ui=iron), and the ground under the HUD plan.
//
// One round of 5.2 seconds, drawn from the clock alone with the World's own sheets (assets/world/atlas-*), its danger mark
// (src/world/core/mark-shapes.js) and its colors (tokens.css --world-*), so what a setting does here is what it does in a hunt. Two fights stand
// side by side: over a monster and over a boss (Combat Text), or the hero's own effects beside another hero's (Effects). It reads the settings
// every frame and stops when the page leaves the window. The numbers over it are a drawing's: no hunt, no server, nothing earned.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { ROWS } from '../../../data/settings-iron.js';
import { loadAtlasSet, loadAtlasImage } from '../../../world/atlas.js';
import { sheetOf } from '../../../data/world/art-budget.js';
import { markShapes } from '../../../world/core/mark-shapes.js';
import { CHIPS_AT, FX_TIER, floatShown, fxShowOf, hiddenFx } from '../../../hunt-view/float-prefs.js';
import { peersOf, read } from '../../settings-model.js';
import { gold } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { breathAt } from '../../../render/motion.js';

const ROUND = 5200, W = 300, GROUND_T = 20;
const HIGH = Object.freeze({ combat: 85, access: 85, effects: 95 });
/* [what it is, when, words, over whom, its color (--world-float-*), how long]; ally: the other hero of the party, foe+: the ally's blow on the monster */
const WORDS = () => [['ability', 150, t('setwin.pv_strike'), 'hero', 'ability'], ['dealt', 420, '38', 'foe', 'hit'], ['bleed_badge', 420, t('setwin.pv_bleed', { n: 3 }), 'side', 'hurt', 3000], ['dealt', 900, '27', 'foe+', 'hit'],
  ['taken', 1500, '12', 'hero', 'hurt'], ['heal', 1900, '+18', 'ally', 'heal'], ['heal', 2450, '+24', 'hero', 'heal'], ['ability', 2700, t('setwin.pv_mend'), 'ally', 'ability'], ['supply', 2850, t('setwin.pv_mp', { n: 30 }), 'hero', 'supply'],
  ['dealt', 3300, '61', 'foe', 'crit'], ['xp', 3650, t('setwin.pv_xp', { n: 64 }), 'foe', 'xp'], ['xp', 3850, t('setwin.pv_xp', { n: 64 }), 'ally', 'xp'], ['loot', 4050, gold(14), 'foe', 'loot'], ['level', 4150, t('setwin.pv_level', { n: 24 }), 'hero', 'xp']];

/* the two foes, both the Cobalt Delvings': [sprite, how high the words over it stand] */
/** @type {readonly [string, number][]} */
const FOES = Object.freeze([['kobold_delver', 34], ['gaffer_nibb', 46]]), FOE_SET = 'delvefolk';
let sheets = null;   // Promise<{ common, heroes, foes, vfx }>: asked once a page
/* a set that lies on more than one page brings every page's image: a sprite is cut from its own (draw) */
const paged = (o, set) => loadAtlasSet(o, set).then((a) => Promise.all((a.manifest.pages || []).map((_, i) => loadAtlasImage(o, sheetOf(set, i + 2)))).then((more) => ({ ...a, images: [a.image, ...more] })));
const art = (doc) => {
  if (!sheets) {
    const version = new URL(import.meta.url).searchParams.get('v') || '';
    sheets = Promise.all(['common', 'heroes', FOE_SET, 'vfx'].map((s) => paged({ doc, version }, s))).then(([common, heroes, foes, vfx]) => ({ common, heroes, foes, vfx }));
    sheets.catch(() => { sheets = null; });   // the next opening asks again
  }
  return sheets;
};
const frameOf = (set, id, anim, dir) => { const s = set.manifest.sprites[id], a = s && (s.anims[anim] || s.anims.idle || Object.values(s.anims)[0]); return s ? { s, list: a.dirs[dir] || a.dirs.s, fps: a.fps || 5 } : null; };
function draw(g, set, id, anim, dir, i, x, y) {
  const f = frameOf(set, id, anim, dir);
  if (!f) return;
  const [sx, sy] = f.list[Math.max(0, i) % f.list.length], [w, h] = f.s.frame;
  g.drawImage(set.images[(f.s.page || 1) - 1], sx, sy, w, h, Math.round(x - f.s.anchor[0]), Math.round(y - f.s.anchor[1]), w, h);
}
/* the town's painted ground from tile (tx, ty) of its cycle, its first `wide` columns over and over */
function ground(g, common, tx, ty, w, h, wide = 99) {
  const terr = common.manifest.terrain.common_ground, list = terr.tiles['1111'], [cols, rows] = terr.cycle;
  for (let y = 0; y * GROUND_T < h; y++) for (let x = 0; x * GROUND_T < w; x++) {
    const [sx, sy] = list[((ty + y) % rows) * cols + ((tx + (x % wide)) % cols)];
    g.drawImage(common.image, sx, sy, GROUND_T, GROUND_T, x * GROUND_T, y * GROUND_T, GROUND_T, GROUND_T);
  }
}

/** The ground alone, for the plan: painted when the sheet comes (paintGround). */
export const groundHtml = (w, h) => '<canvas class="si-ground" width="' + w + '" height="' + h + '" aria-hidden="true"></canvas>';
export function paintGround(c) {
  if (c.hasAttribute('data-drawn') || !/^http/.test(c.ownerDocument.baseURI || '')) return;
  c.setAttribute('data-drawn', '1');
  art(c.ownerDocument).then(({ common }) => {
    const g = c.getContext('2d');
    if (!g) return;
    g.imageSmoothingEnabled = false;
    ground(g, common, 7, 3, c.width, c.height);
    for (const [id, x, y] of [['oak', 22, 60], ['square_general_store', 118, 52], ['noticeboard', 66, 48], ['bush', 150, 78], ['hedge', 30, 88]]) draw(g, common, id, '', 's', 0, x, y);
  }, () => c.removeAttribute('data-drawn'));
}

export const previewHtml = (cat) => '<div class="si-preview is-' + cat + '" data-show="' + cat + '" aria-hidden="true"><canvas width="' + W + '" height="' + HIGH[cat] + '"></canvas><div></div>'
  + (cat === 'effects' ? '<b style="left:34%">' + esc(t('setwin.own_hero')) + '</b><b style="left:84%">' + esc(t('setwin.other_hero')) + '</b>' : '<b style="left:25%">' + esc(t('setwin.monsters')) + '</b><b style="left:75%">' + esc(t('setwin.bosses')) + '</b>') + '</div>';

/* a danger mark on the ground: the World's own shape, its fill as the same 4 by 4 dither (mark-shapes.js: n of 16 px) */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function mark(g, x, foot, fill, alpha, tone) {
  for (const m of markShapes([{ kind: 'group', x: x / GROUND_T - 0.5, y: (foot + 4) / GROUND_T - 1, fill, alpha }], GROUND_T)) {
    g.fillStyle = tone('--world-mark-fill');
    for (const [rx, ry, w, h, n] of m.fill) for (let py = ry; py < ry + h; py++) for (let px = rx; px < rx + w; px++) if (BAYER[(py & 3) * 4 + (px & 3)] < n) g.fillRect(px, py, 1, 1);
    g.fillStyle = tone('--world-mark-line');
    for (const r of m.line) g.fillRect(r[0], r[1], r[2], r[3]);
  }
}

/** Play the small fight in `box` until it leaves the page. */
export function mountPreview(box, ctx) {
  const doc = box.ownerDocument, win = doc.defaultView, c = box.querySelector('canvas'), lay = box.querySelector('div'), g = c.getContext('2d'), show = box.getAttribute('data-show'), H = c.height, foot = H - 20;
  if (!g || !/^http/.test(doc.baseURI || '')) return;
  const said = WORDS(), css = win.getComputedStyle(doc.documentElement), tone = (n) => css.getPropertyValue(n).trim();
  const start = win.performance.now();
  let drawn = '', back = null;
  art(doc).then(({ common, heroes, foes, vfx }) => {
    back = doc.createElement('canvas'); back.width = W; back.height = H;
    const b = back.getContext('2d'); b.imageSmoothingEnabled = false; ground(b, common, 0, 6, W, H, 9);   // the dirt road
    g.imageSmoothingEnabled = false;
    const step = () => {
      if (!c.isConnected) { win.clearInterval(timer); return; }
      if (doc.hidden || !ctx.character) return;
      const val = (id) => read(ctx, ROWS[id]), now = win.performance.now() - start, T = now % ROUND, still = !val('ui.idleMotion') || win.document.documentElement.getAttribute('data-motion') === 'on', soft = !val('fx.flash'), shown = fxShowOf(peersOf(ctx));
      const idle = (set, id) => (still ? 0 : breathAt(now)), at = (a, n) => T >= a && T < a + n;
      g.globalAlpha = 1; g.drawImage(back, 0, 0);
      const texts = [];
      /** @type {['regular' | 'boss', number, string][]} */ ([['regular', W * 0.25, 'outfit_berserker'], ['boss', W * 0.75, 'outfit_knight']]).forEach(([target, mid, hero], i) => {
        const hx = mid - 28, fx = mid + 22, ax = hx - 24, own = show === 'effects' && i ? val('fx.peer') / 100 : val('fx.self') / 100, [foe, tall] = FOES[i];
        const fxAt = (id, from, x, y, alpha, bright) => { const f = frameOf(vfx, id, 'play', 's'), life = (f.list.length * 1000) / f.fps, age = T - from; if (age < 0 || age >= life || alpha <= 0) return; g.globalAlpha = alpha * (bright && soft ? Math.min(0.75, age / life) : 1); draw(g, vfx, id, 'play', 's', Math.floor((age * f.fps) / 1000), x, y); g.globalAlpha = 1; };
        if (at(900, 700)) mark(g, hx, foot, (T - 900) / 700, val('fx.marks') / 100, tone);
        const shade = (x, r) => { g.globalAlpha = 0.38; g.fillStyle = tone('--world-shadow'); g.fillRect(Math.round(x - r), foot - 1, r * 2, 3); g.fillRect(Math.round(x - r + 3), foot - 2, r * 2 - 6, 5); g.globalAlpha = 1; };
        shade(hx, 12); shade(fx, i ? 20 : 12);
        if (show !== 'effects') { shade(ax, 12); draw(g, heroes, 'outfit_dawnward', at(850, 600) ? 'attack' : 'idle', 'e', at(850, 600) ? Math.floor((T - 850) / 100) : idle(), ax, foot - 7); }
        /* Effects only: a plain blow between the abilities, for Basic Attack Effects and Particles to show on */
        const plain = show === 'effects' ? 2000 : Infinity, swing = at(200, 600) ? T - 200 : at(plain, 600) ? T - plain : at(3100, 600) ? T - 3100 : -1, struck = at(1500, 400);
        draw(g, heroes, hero, swing >= 0 ? 'attack' : struck ? 'hit' : 'idle', 'e', swing >= 0 ? Math.floor(swing / 100) : struck ? Math.floor((T - 1500) / 90) : idle(), hx, foot);
        if (T < 4900) {
          const dead = T > 3500, hits = at(1200, 600), hurt = at(420, 400), n = frameOf(foes, foe, 'death', 'w').list.length;
          g.globalAlpha = T > 4500 ? (4900 - T) / 400 : 1;
          draw(g, foes, foe, dead ? 'death' : hits ? 'attack' : hurt ? 'hit' : 'idle', 'w', dead ? Math.min(n - 1, Math.floor((T - 3500) / 100)) : hits ? Math.floor((T - 1200) / 100) : hurt ? Math.floor((T - 420) / 83) : idle(), fx, foot);
          g.globalAlpha = 1;
        }
        const body = foot - (i ? 20 : 12);
        if (show !== 'effects' && floatShown(ctx.character, 'miss', target)) fxAt('fx_glance_spark', 2050, fx - 8, body, own);
        const whose = show === 'effects' && i ? 'peer' : 'self', sees = (tier, by = whose, more = {}) => !hiddenFx({ tier, ...more }, by, shown);   // what the hunt would keep (fx-queue.js)
        if (sees(FX_TIER.frequent)) fxAt(i ? 'fx_frost_lance_shatter' : 'fx_power_strike', 420, fx, body, own);
        if (sees(FX_TIER.strong)) fxAt('fx_fire_rune_burst', 3300, fx, foot - 4, own, true);
        fxAt('fx_boss_impact', 1500, hx, foot - 14, val('fx.monster') / 100, true);
        if (sees(FX_TIER.frequent)) fxAt('fx_heal_rise', 2450, hx, foot - 20, own);
        if (sees(FX_TIER.basic, whose, { plain: true })) {
          fxAt('fx_melee_slash', plain + 220, fx, body, own);
          const k = (T - plain - 220) / 240, n = k >= 0 && k < 1 && own > 0 ? CHIPS_AT[shown.bits] : 0;
          g.globalAlpha = own; g.fillStyle = tone('--world-chip-blood');
          for (let j = 0; j < n; j++) { const a = ((j * 5 + 3) % 16) * 0.39; g.fillRect(Math.round(fx + Math.cos(a) * 9 * k), Math.round(body + Math.sin(a) * 6 * k + 3 * k * k), 1, 1); }
          g.globalAlpha = 1;
        }
        fxAt('fx_level_up', 4150, hx, foot, 1, true);
        if (show === 'effects') return;
        const mine = val('text.from') === 'me';
        for (const [type, from, words, who, color, long] of said) {
          const age = T - from, ally = who === 'ally' || who === 'foe+';
          if (age < 0 || age > (long || 1000) || (mine && ally) || !floatShown(ctx.character, type, target)) continue;
          const up = long ? 0 : Math.floor(Math.min(1, age / 700) * 13);
          const x = who === 'ally' ? ax : who === 'foe+' ? fx + 14 : who === 'side' ? fx + 24 : who === 'hero' ? hx : fx, y = (who === 'ally' ? foot - 50 : who === 'hero' ? foot - 42 : foot - tall) - up;
          texts.push('<span class="is-' + color + (age > 800 && !long ? ' is-going' : '') + '" style="left:' + Math.round(x * 2) + 'px;' + 'top:' + y * 2 + 'px">' + esc(words) + '</span>');
        }
      });
      const html = texts.join('');
      if (html !== drawn) { lay.innerHTML = html; drawn = html; }
      box.classList.toggle('is-large', val('text.size') === 'large');
    };
    const timer = win.setInterval(step, 66);
    step();
  }, () => {});
}
