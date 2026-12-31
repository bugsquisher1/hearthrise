// ═══════════════════════════════════════════════════════════
// src/shell/arena-watch.js — AN ARENA FIGHT PLAYED BACK, AND WHAT CAME OF IT (./death-replay-view.js is the window it plays in).
//
//   watchFight(ctx, match, opener)   the whole fight over the page, then its results; `match`: session/arena.js matchOf
//   partyTitle(party)                a house party's name, or "Aldric’s Party"
//   outcomeOf(match, n)              what party `n` came to: { word, won }
//
// The fight is the server's: the page plays it again from the same parties and seed (../hunt-view/arena-film.js). The results are the server's own
// numbers. A fight from an older engine that plays out otherwise here is not shown, only its results.
// ═══════════════════════════════════════════════════════════
import '../data/text/late/arena.js';
import '../data/text/late/ability.js';
import '../data/text/late/early.js';
import { roadOf } from '../data/roads.js';
import { titleName } from '../data/slayer-titles.js';
import { ARENA_FIELDS, ARENA_KITS, ARENA_MODES } from '../data/arena.js';
import { filmOf, sameFight, scoreAt } from '../hunt-view/arena-film.js';
import { IK } from '../render/iron-kit.js';
import { whole } from '../render/format.js';
import { t } from '../render/player-text.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { MOBILE_QUERY } from '../render/mobile-query.js';
import { itemIconHtml } from './widgets/bits.js';
import { openFilm } from './death-replay-view.js';

/* what stands round the sand, in tiles: the gates each side, the wall and the crowd over it, the wall under it. SLACK of it may fall off the picture, and the
   picture is drawn at whole and half steps. */
const SIDE = 1.9, OVER = 4, UNDER = 0.75, SLACK = 0.6;
const TILE = 32, STEP = 0.5;
/* on a phone: the tiles kept over the sand for a hero's head and numbers, and the share of the way the picture slides a frame */
const HEAD = 1.5, EASE = 0.06;
/* the closer picture: the tiles kept round the heroes to cut to it and to stay in it, and the frames they must fit it (or not) before it is cut to */
const ROOM = 1.6, STAY = 0.8, HOLD = 40;

/** "1:12" of a fight's length */
export const lengthWords = (ms) => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const partyTitle = (p) => (p.house ? t('arena.house_' + p.house) : t('arena.party_of', { name: p.people[0].name }));
export function outcomeOf(m, n) {
  if (m.winner === null && m.places[n] === 1) return { word: t('arena.draw'), won: false };
  if (m.parties.length > 2) return { word: t('arena.place_' + m.places[n]), won: m.winner === n };
  return { word: t(m.winner === n ? 'arena.victory' : 'arena.defeat'), won: m.winner === n };
}
/** The picture of a weapon type: what the hero holds, the shield for the one that carries it. */
export const weaponIcon = (glyphs, w) => itemIconHtml(glyphs, w === 'shield' ? ARENA_KITS.shield.equipment.shield : ARENA_KITS[w].equipment.weapon);

/* THE PICTURE: the whole pit in the middle, at the largest step it fits in, until the heroes stand close enough for a closer one. On a phone, and in a window too low for the pit at full size (at half its names cover
   the heroes, fourth party audit 73), it is the sand at full size, as much of it as the screen holds, sliding after the heroes still standing. */
const small = () => window.matchMedia(MOBILE_QUERY).matches;
export function arenaCamera(mode) {
  const [x0, y0, x1, y1] = ARENA_FIELDS[ARENA_MODES[mode].field].room, x = (x0 + x1) / 2;
  let at = null, across = null, near = null, held = 0;
  /* THE CLOSER PICTURE: once every hero still up fits it, the next whole step in, sliding after them; back out where they part. A cut each way, never a
     zoom between steps, and only after they have stood so for HOLD frames. */
  const closer = (up, wide, tw, th) => {
    const zoom = Math.floor(wide.zoom) + 1, hw = tw / zoom / 2, hh = th / zoom / 2, xs = up.map((u) => u.x), ys = up.map((u) => u.y), mid = (l) => (Math.min(...l) + Math.max(...l)) / 2, far = (l) => (Math.max(...l) - Math.min(...l)) / 2;
    const room = near ? STAY : ROOM, fits = up.length > 1 ? far(xs) + room <= hw && far(ys) + room <= hh : near !== null;
    held = fits === (near !== null) ? 0 : held + 1;
    const inside = (v, low, high) => (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, v)));   // no more of the dark round the pit than there must be
    const go = up.length ? { x: inside(mid(xs), x0 - 0.8 + hw, x1 + 1.8 - hw), y: inside(mid(ys) - HEAD / 2, y0 - OVER + hh, y1 + 1.2 - hh) } : near;
    if (held > HOLD) { near = near ? null : go; held = 0; }
    if (!near) return wide;
    near = { zoom, x: near.x + (go.x - near.x) * EASE, y: near.y + (go.y - near.y) * EASE };
    return near;
  };
  return (stage, cast) => {
    const w = stage.clientWidth, h = stage.clientHeight;
    const z = Math.min(w / ((x1 - x0 + 1 + 2 * SIDE - SLACK) * TILE), h / ((y1 - y0 + 1 + OVER + UNDER - SLACK) * TILE));
    const up = cast ? cast.units.filter((u) => u.plate && !u.under) : [];
    if (z >= 1 && !small()) {
      const zoom = Math.floor(z / STEP) * STEP, wide = { zoom, x, y: (y0 - OVER + y1 + UNDER) / 2 };
      if (!cast) return near || wide;
      return closer(up, wide, w / TILE, h / TILE);
    }
    const half = h / TILE / 2, low = y0 - HEAD + half, high = y1 + 1 - half;
    const want = low > high ? (y0 + y1) / 2 : Math.min(high, Math.max(low, up.length ? up.reduce((n, u) => n + u.y, 0) / up.length : (y0 + y1) / 2));
    /* (a yard wider than the screen slides across too) */
    const side = w / TILE / 2, left = x0 - 1 + side, right = x1 + 2 - side, goal = left > right ? x : Math.min(right, Math.max(left, up.length ? up.reduce((n, u) => n + u.x, 0) / up.length : x));
    if (cast) { at = at === null ? want : at + (want - at) * EASE; across = across === null ? goal : across + (goal - across) * EASE; }
    return { zoom: 1, x: across === null ? goal : across, y: at === null ? want : at };
  };
}

const COLS = Object.freeze({ damage: 'arena.damage', healing: 'arena.healing', taken: 'arena.taken', kills: 'arena.kills' });
const DEATHS = Object.freeze({ ...COLS, deaths: 'arena.deaths' }), FLAGS = Object.freeze({ damage: 'arena.damage', healing: 'arena.healing', kills: 'arena.kills', deaths: 'arena.deaths', flags: 'arena.flags' });
/* what a fight's score counts */
const scoreWord = (m) => (ARENA_MODES[m.mode].toFlags ? 'arena.flag_score' : 'arena.score');
function partyHtml(glyphs, m, n) {
  const p = m.parties[n], o = outcomeOf(m, n), size = p.heroes.length, cols = ARENA_MODES[m.mode].toFlags ? FLAGS : m.score ? DEATHS : COLS;
  return '<table class="ar-res' + (cols === FLAGS ? ' is-flags' : '') + '" data-party="' + n + '"><caption><b>' + esc(partyTitle(p)) + '</b><span' + (o.won ? ' class="ik-gold"' : '') + '>' + esc(o.word) + '</span>' + (m.score ? '<span>' + esc(t(scoreWord(m), { score: whole(m.score[n]) })) + '</span>' : '') + '</caption>'
    + '<thead><tr><td></td>' + Object.values(cols).map((c) => '<th scope="col">' + esc(t(c)) + '</th>').join('') + '</tr></thead><tbody>'
    + p.heroes.map((h, i) => { const r = m.tally[n * size + i], left = m.left[n * size + i];
      return '<tr' + (left || m.score ? '' : ' class="is-down"') + '><th scope="row"><span class="ar-ico" title="' + esc(t('ability.arm_' + h.weapon)) + '">' + weaponIcon(glyphs, h.weapon) + '</span>' + esc(p.people[i].name) + (h.road ? '<small>' + esc(roadOf(h.road).n) + '</small>' : '') + '</th>'
        + Object.keys(cols).map((c) => '<td>' + whole(r[c]) + '</td>').join('') + '</tr>'; }).join('') + '</tbody></table>';
}
const resultsHtml = (glyphs, m) => '<div class="ar-results" data-parties="' + m.parties.length + '"><h3 class="' + (m.winner === m.side ? 'is-won' : '') + '">' + esc(outcomeOf(m, m.side).word) + '</h3>'
  + '<div class="ar-tables">' + m.parties.map((_, n) => n).sort((a, b) => Number(b === m.side) - Number(a === m.side)).map((n) => partyHtml(glyphs, m, n)).join('') + '</div>' + (m.ranked ? IK.row(t('arena.rank_rating'), whole(m.ranked.now) + ' (' + (m.ranked.now < m.ranked.was ? '−' : '+') + whole(Math.abs(m.ranked.now - m.ranked.was)) + ')') : '') + (m.ranked && m.ranked.title ? IK.row(t('arena.title_got'), titleName(m.ranked.title), { tone: 'gold' }) : '') + IK.row(t('arena.length'), lengthWords(m.ms)) + '</div>';

export function watchFight(ctx, match, opener) {
  let played = null;
  return openFilm(ctx, {
    title: t('arena.mode_' + match.mode),
    async make(o) {
      await new Promise((r) => setTimeout(r, 0));   // the window is on screen before the fight is worked out
      const { film, fight } = filmOf(match, o);
      if (!sameFight(match, fight)) throw new Error('an arena fight of another engine');
      played = fight;
      return film;
    },
    left: (film) => (match.score && played ? t(scoreWord(match), { score: scoreAt(played, film.at()).join('–') }) + '   ' : '') + lengthWords(Math.max(0, Math.min(film.length, film.length - film.at()))),
    end: { label: t('arena.results'), html: resultsHtml(ctx.glyphs, match) },
    frame: arenaCamera(match.mode),
    lost: t('arena.no_replay'),
  }, opener);
}
