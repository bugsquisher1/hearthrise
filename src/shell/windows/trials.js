// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/trials.js — BOSS TRIALS: ONE HERO, THREE BUILT-IN ALLIES AND THE WEEK'S BOSS (src/data/trials.js; owner's yes, 2026-12-26)
//
// Left: the boss in his room with the hero picked and the allies everyone gets, what he is weak to, the three contests with this account's best on each, the
// hero that fights, and the press. Right: the contest's leaderboard on the winners' steps, a Level group at a time, and its titles.
//
//   A press on a contest   shows its board and picks the hero that holds its best, else the one its role suits
//   A press on a hero      that hero fights the next try
//   Fight                  one try (src/session/boss-trials.js): the server plays five fights and answers the score and the best fight to watch
//
// Every score, place, boss, clock and try left is the server's. The hero on screen is not moved: a copy of it fights, hunting or not.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/trials.js';
import '../../data/text/late/crew.js';
import '../../data/text/late/roads.js';
import '../../data/text/late/book.js';
import { IK } from '../../render/iron-kit.js';
import { attr, cls, text } from '../../render/paint.js';
import { listWords, secondsWords, shortTime, whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { dec } from '../../data/lang.js';
import { ELEMENTS } from '../../data/elements.js';
import { MONSTERS } from '../../data/monsters.js';
import { disciplineOf } from '../../data/hunt-roles.js';
import { titleName } from '../../data/slayer-titles.js';
import { TRIAL, TRIAL_BOARDS, TRIAL_BOARD_IDS, TRIAL_GROUPS } from '../../data/trials.js';
import { ARENA_KITS } from '../../data/arena.js';
import { elementPermille } from '../../core/elements.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { nameOf, roleOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { filmTrial, readTrials, tryTrial } from '../../session/boss-trials.js';
import { elementName, monsterName } from '../widgets/bits.js';
import { refusalText } from '../intent-words.js';
import { bodyLoader } from '../body-loader.js';
import { roleName } from '../role-name.js';
import { markPlayer, playerTargetOf } from '../context-menu.js';
import { mountRoom } from './boss-room.js';
import { ordinal } from './honor.js';
import { faceHtml, figureHtml, lookOf } from './social-iron/figures.js';
import { attrsHtml, cardsOf, draw, hoverAct, settle } from './social-iron/parts.js';

const FILM = bodyLoader(new URL('./trials-film.js', import.meta.url).href + new URL(import.meta.url).search, 'controls.loading');
const REASK_MS = 60000, RETRY_MS = 15000, DAY_MS = 86400000;
const NUMERALS = Object.freeze(['I', 'II', 'III']);
/* who a contest is for, the first role a hero of this account has */
const SUITS = Object.freeze({ damage: ['melee_dps', 'ranger', 'mage', 'skirmisher'], absorbed: ['tank', 'skirmisher'], healing: ['healer'] });

/* One account's window: what is picked, the server's last answer for a board and group, the last try. */
const SCRATCH = new WeakMap();
const scratchOf = (account) => {
  let s = SCRATCH.get(account);
  if (!s) SCRATCH.set(account, s = { board: 'damage', group: null, view: null, slot: {}, asking: false, askedAt: -Infinity, stale: true, msg: '', pending: false, last: null, filming: false });
  return s;
};

/** A score as its board reads it: damage a second over the fight's three minutes, else the whole amount. Pure. */
export const scoreWords = (board, score) => (board === 'damage' ? t('trials.dps', { n: dec((score / (TRIAL.fightMs / 1000)).toFixed(1)) }) : whole(score));
const daysLeft = (ms) => (ms >= DAY_MS ? t('crew.days_n', { n: Math.floor(ms / DAY_MS) }) + (ms % DAY_MS >= 3600000 ? ' ' + shortTime(Math.floor((ms % DAY_MS) / 3600000) * 3600000) : '') : shortTime(Math.max(60000, ms)));
const weaponWords = (key) => { const d = key ? disciplineOf(key) : null; return d ? t('roads.weapon_' + d) : ''; };
const heroesOf = (ctx) => ctx.peers().filter((c) => c && c.status !== 'closed' && nameOf(c));
const keyOf = (cs) => { const r = roleOf(cs); return r ? r.id : null; };

/** The hero a contest starts on: its best's, else the highest hero its role suits, else the one on screen. Pure. */
export function heroFor(board, heroes, best, viewed) {
  const held = heroes.find((h) => h.slot === best);
  if (held) return held;
  for (const role of SUITS[board]) { const fit = heroes.filter((h) => keyOf(h) === role).sort((a, b) => Number(levelOf(b) || 0) - Number(levelOf(a) || 0))[0]; if (fit) return fit; }
  return heroes.find((h) => h === viewed) || heroes[0] || null;
}
const picked = (ctx, s) => {
  const heroes = heroesOf(ctx), mine = s.view ? s.view.mine[s.board] : null;
  return heroes.find((h) => h.slot === s.slot[s.board]) || heroFor(s.board, heroes, mine ? mine.slot : null, ctx.character);
};

/* what more and less hurts the boss, by the engine's own rows */
function sidesOf(boss) {
  const row = MONSTERS[boss], by = ELEMENTS.map((e) => /** @type {[string, number]} */ ([e, elementPermille(row, e)]));
  return { weak: [row.weaponWeak && t('book.weapon_' + row.weaponWeak), ...by.filter(([, pm]) => pm > 1000).map(([e]) => elementName(e))].filter(Boolean),
    resists: [...(row.weaponResist || []).map((w) => t('book.weapon_' + w)), ...by.filter(([, pm]) => pm < 1000).map(([e]) => elementName(e))] };
}
const allies = (board) => TRIAL_BOARDS[board].allies.map((w) => ARENA_KITS[w].role);
const ALLY_WEAPON = Object.freeze({ shield: 'shield', restoration: 'staff', ranged: 'ranged', destruction: 'wand' });
export const allySeats = (board) => TRIAL_BOARDS[board].allies.map((w) => ({ outfit: null, role: ARENA_KITS[w].role, weapon: ALLY_WEAPON[w] }));

const factHtml = (label, value, tip = '') => '<div' + tip + '><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>';

/* each board's name and what it counts */
const BOARD_WORDS = Object.freeze({ damage: () => t('trials.damage'), absorbed: () => t('trials.absorbed'), healing: () => t('trials.healing') });
const BOARD_TIPS = Object.freeze({ damage: () => t('trials.damage_tip'), absorbed: () => t('trials.absorbed_tip'), healing: () => t('trials.healing_tip') });

function jobHtml(ctx, s, board, card) {
  const m = s.view ? s.view.mine[board] : null, heroes = heroesOf(ctx), on = board === s.board;
  const h = heroes.find((c) => c.slot === (m && m.best !== null ? m.slot : s.slot[board])) || heroFor(board, heroes, null, ctx.character);
  return '<button type="button" class="trl-job' + (on ? ' is-on' : '') + '" data-hs-act="trl-board" data-board="' + board + '" aria-pressed="' + on + '">'
    + '<span class="trl-job-n"' + attrsHtml(Object.fromEntries(Object.entries(card('job' + board, { name: BOARD_WORDS[board](), lines: [BOARD_TIPS[board]()] })).filter(([k]) => k === 'data-tip'))) + '>' + esc(BOARD_WORDS[board]()) + '</span>'
    + (h ? '<i class="trl-face">' + faceHtml(lookOf(h)) + '</i><span class="trl-job-w"><b>' + esc(nameOf(h)) + '</b>' : '<span class="trl-job-w">')
    + '<strong>' + esc(m && m.best !== null ? scoreWords(board, m.best) : t('trials.no_score')) + '</strong>' + (m && m.place ? '<small>' + esc(ordinal(m.place)) + '</small>' : '') + '</span></button>';
}

const pickHtml = (heroes, on) => heroes.map((h) => '<button type="button" class="ik-sock trl-pick' + (h === on ? ' is-sel' : '') + '" data-hs-act="trl-hero" data-slot="' + h.slot + '" aria-pressed="' + (h === on) + '" aria-label="' + esc(nameOf(h)) + '">' + faceHtml(lookOf(h)) + '</button>').join('');

/* the last try on this contest: its five fights, the score they make, and the best of them to watch */
function lastHtml(s) {
  const l = s.last && s.last.board === s.board ? s.last : null;
  if (!l) return '';
  const top = Math.max(...l.fights);
  return IK.sec(t(l.saved ? 'trials.best_try' : 'trials.last_try')) + '<div class="trl-five">' + l.fights.map((f, i) => '<div class="' + (f === top ? 'is-top' : '') + '"><span>' + esc(t('trials.fight_n', { n: i + 1 })) + '</span><b>' + esc(scoreWords(s.board, f)) + '</b></div>').join('')
    + '<div class="is-sum"><span>' + esc(t(l.best ? 'trials.new_best' : 'trials.score')) + '</span><b>' + esc(scoreWords(s.board, l.score)) + '</b></div></div>'
    + (l.title ? IK.row(t('trials.title_got'), titleName(l.title), { tone: 'gold' }) : '') + (l.note ? '<p class="trl-note">' + esc(l.note) + '</p>' : '');
}

const stepsHtml = (top) => [0, 1, 2].map((i) => '<span class="so-step" data-i="' + i + '"><b>' + NUMERALS[i] + '</b>' + (top[i] ? '<span class="so-step-f' + (top[i].look ? '' : ' is-ghost') + '">' + figureHtml(top[i].look || lookOf(null), { still: !top[i].look }) + '</span>' : '') + '</span>').join('')
  + '<i class="so-torch" aria-hidden="true"></i><i class="so-torch is-far" aria-hidden="true"></i>';
const top3Html = (board, top) => [1, 0, 2].map((i) => { const r = top[i]; return r ? '<div data-hs-act="who" data-row="' + i + '" tabindex="0"><b>' + esc(r.name) + '</b><span><strong>' + esc(scoreWords(board, r.score)) + '</strong></span><span>' + esc(weaponWords(r.weapon)) + '</span></div>' : '<div></div>'; }).join('');
const rowHtml = (board, r, i) => '<div class="so-rk trl-rk' + (r.mine ? ' is-mine' : '') + '" data-hs-act="who" data-row="' + i + '" tabindex="0"><span>' + esc(ordinal(r.place)) + '</span><b>' + esc(r.name) + '</b><span>' + esc(weaponWords(r.weapon)) + '</span><span class="so-rk-v">' + esc(scoreWords(board, r.score)) + '</span></div>';
/* what the next place takes */
function reachHtml(v) {
  const at = v.top.findIndex((r) => r.mine), me = v.top[at], up = me ? v.top.slice(0, at).filter((r) => r.place < me.place).pop() : null;
  return up ? IK.row(t('crew.lb_reach', { place: ordinal(up.place) }), scoreWords(v.board, up.score - me.score)) : '';
}

const SKELETON = '<div class="is-iron so trl"><div class="trl-in"><div class="trl-left"><div class="trl-room" aria-hidden="true"><canvas></canvas></div><div class="trl-name"><h3></h3><span></span></div><div class="trl-facts"></div>'
  + '<div class="trl-jobs" role="group"></div><div class="trl-with"><div class="trl-heroes" role="group"></div><div class="trl-ally"></div></div><div class="trl-last" role="status" aria-live="polite"></div>'
  + '<div class="trl-go"><div class="trl-do"></div><div class="trl-left-n"></div></div></div>'
  + '<div class="trl-right"><div class="trl-head"></div><div class="trl-tabs"></div><div class="trl-scroll"><div class="so-steps"></div><div class="so-top3"></div><div class="trl-roll"></div></div><div class="trl-pay"></div></div></div></div>';

export function renderTrials(ctx) {
  if (ctx && ctx.account) { const s = scratchOf(ctx.account); s.stale = true; s.msg = ''; }
  return SKELETON;
}

renderTrials.patch = function patchTrials(body, ctx) {
  const root = body.querySelector('.trl');
  if (!root || !ctx.account || !ctx.character) return;
  const s = scratchOf(ctx.account), v = s.view, $ = (q) => root.querySelector(q), card = cardsOf(body), hero = picked(ctx, s), now = serverNowOf(ctx.character) || Date.now();
  const shown = v && v.board === s.board && (s.group === null || v.group === s.group) ? v : null, mine = v ? v.mine[s.board] : null;
  cls(root, 'is-wait', !v);
  if (v) {
    const boss = v.boss.boss, name = monsterName(boss), sides = sidesOf(boss), left = mine.left;
    mountRoom($('.trl-room > canvas'), { ground: v.boss.ground, size: 'b', boss, adds: [], heroes: [...(hero ? [{ cs: hero }] : []), ...allySeats(s.board).map((look) => ({ look }))], still: false });
    text($('.trl-name > h3'), name);
    text($('.trl-name > span'), v.endsAt ? t('trials.next_boss', { time: daysLeft(v.endsAt - now) }) : '');
    draw($('.trl-facts'), factHtml(t('trials.weak'), sides.weak.length ? listWords(sides.weak) : t('trials.none')) + factHtml(t('trials.resists'), sides.resists.length ? listWords(sides.resists) : t('trials.none'))
      + factHtml(t('trials.boss_damage'), t('trials.rises', { time: secondsWords(TRIAL.stepMs / 1000) }), attrsHtml(card('rise', { name: t('trials.boss_damage'), lines: [t(s.board === 'absorbed' ? 'trials.ends_lead_tip' : 'trials.ends_tip')] }))));
    draw($('.trl-jobs'), TRIAL_BOARD_IDS.map((b) => jobHtml(ctx, s, b, card)).join(''));
    draw($('.trl-heroes'), '<span>' + esc(t('trials.hero')) + '</span>' + pickHtml(heroesOf(ctx), hero));
    draw($('.trl-ally'), '<div' + attrsHtml(card('ally', { name: t('trials.allies'), lines: [t('trials.allies_tip')] })) + '>' + IK.row(t('trials.allies'), allies(s.board).map(roleName).join(', ')) + '</div>');
    draw($('.trl-last'), lastHtml(s));
    const film = s.last && s.last.board === s.board && s.last.film;
    draw($('.trl-do'), IK.btn(s.pending ? t('trials.fighting') : t('trials.fight', { boss: name }), { act: 'trl-fight', primary: true, off: s.pending || !left || !hero })
      + (film ? IK.btn(t('trials.watch'), { act: 'trl-watch', off: s.pending || s.filming }) : mine.best !== null ? IK.btn(t('trials.watch_best'), { act: 'trl-best', off: s.pending || s.filming }) : ''));
    draw($('.trl-left-n'), s.msg ? '<b class="is-warn">' + esc(s.msg) + '</b>' : '<b>' + esc(left ? t('trials.tries', { count: left }) : t('trials.tries_none')) + '</b><span>' + esc(!left && v.dayEndsAt ? t('trials.new_tries', { time: shortTime(Math.max(60000, v.dayEndsAt - now)) }) : t('trials.average', { n: TRIAL.fights })) + '</span><span>' + esc(t('trials.no_cost')) + '</span>');
  } else text($('.trl-name > h3'), s.asking || !s.msg ? t('controls.loading') : s.msg);
  const group = s.group || (v && v.group), top = shown ? shown.top : [];
  draw($('.trl-head'), IK.sec(t('trials.board', { board: BOARD_WORDS[s.board]() })));
  draw($('.trl-tabs'), IK.tabs(TRIAL_GROUPS.slice().reverse().map((g) => IK.tab(t('trials.group_' + g.id), { on: g.id === group, act: 'trl-group', attrs: { 'data-group': g.id } })).join('')));
  draw($('.so-steps'), stepsHtml(top));
  draw($('.so-top3'), top3Html(s.board, top));
  draw($('.trl-roll'), !shown ? '<p class="so-none">' + esc(!s.asking && s.msg ? s.msg : t('controls.loading')) + '</p>' : top.length ? top.slice(3).map((r, i) => rowHtml(s.board, r, i + 3)).join('') + reachHtml(shown) : '<p class="so-none">' + esc(t('trials.empty')) + '</p>');
  root.querySelectorAll('[data-row]').forEach((el) => { const r = top[Number(el.getAttribute('data-row'))]; markPlayer(el, r ? { name: r.name } : null); });
  draw($('.trl-pay'), v ? IK.sec(t('trials.rewards')) + IK.row(t('trials.any_score'), t('trials.title_of', { title: titleName(v.boss.tried) })) + IK.row(t('trials.top3'), t('trials.title_week', { title: titleName(v.boss.best) })) : '');
  settle(body, ctx, null);
  attr(root, 'data-board', s.board);
  readDue(ctx, s);
};

/* THE READ: on opening, on a new board or group, and every minute while open. */
function readDue(ctx, s) {
  if (s.asking || s.pending || (!s.stale && ctx.now() - s.askedAt < REASK_MS)) return;
  const board = s.board, group = s.group;
  s.asking = true; s.stale = false; s.askedAt = ctx.now();
  readTrials(ctx.account, ctx.character, board, group).then((r) => {
    s.asking = false;
    if (r.ok) { s.view = r.view; if (board === s.board) s.msg = ''; } else { s.askedAt = ctx.now() - REASK_MS + RETRY_MS; s.msg = refusalText(r, ctx.character); }
    if (board !== s.board || group !== s.group) s.stale = true;
    ctx.refresh('trials');
  });
}

async function fight(ctx, s) {
  const cs = picked(ctx, s), board = s.board;
  if (!cs || s.pending) return;
  s.pending = true; s.msg = ''; s.last = null; s.slot[board] = cs.slot;
  ctx.refresh('trials');
  const r = await tryTrial(cs, board);
  s.pending = false; s.stale = true;
  if (r.ok) {
    s.last = { board, score: r.score, fights: r.fights, best: r.was === null || r.score > r.was, title: r.title, film: r.film, cs, saved: false, note: '' };
    if (r.view) { s.view = r.view; s.group = null; s.stale = false; }
  } else s.msg = refusalText(r, cs);
  ctx.refresh('trials');
}

/* the fight to watch: the last try's, or the week's best asked for */
async function watch(ctx, s, saved, opener) {
  if (s.filming) return;
  const board = s.board;
  if (saved) {
    const mine = s.view.mine[board], cs = heroesOf(ctx).find((h) => h.slot === mine.slot) || ctx.character;
    s.filming = true; ctx.refresh('trials');
    const r = await filmTrial(cs, board);
    s.filming = false;
    if (!r.ok) { s.msg = refusalText(r, cs); ctx.refresh('trials'); return; }
    s.last = { board, score: r.score, fights: r.fights, best: false, title: null, film: r.film, cs, saved: true, note: r.same ? '' : t('trials.changed', { score: scoreWords(board, r.film.score) }) };
    ctx.refresh('trials');
  }
  const l = s.last;
  if (!l || !l.film) return;
  await FILM.load();
  if (FILM.body) FILM.body.openTrialFilm(ctx, { film: l.film, cs: l.cs, board, boss: s.view.boss }, opener);
}

renderTrials.events = Object.freeze(['mouseover', 'mouseout']);

renderTrials.act = function actTrials(ctx, body, action, ev, el) {
  if (hoverAct(ctx, body, ev, el)) return true;
  if (ev.type !== 'click' || !ctx.account) return false;
  const s = scratchOf(ctx.account);
  if (action === 'who') { const p = playerTargetOf(el); return !!p && ctx.menu.run('inspect', p); }
  if (action === 'so-tip') return true;
  if (action === 'trl-board') { const b = el.getAttribute('data-board'); if (b !== s.board && !s.pending) { s.board = b; s.stale = true; s.msg = ''; } } else if (action === 'trl-group') { s.group = el.getAttribute('data-group'); s.stale = true; } else if (action === 'trl-hero') {
    if (!s.pending) s.slot[s.board] = Number(el.getAttribute('data-slot'));
  } else if (action === 'trl-fight') { fight(ctx, s); return true; } else if (action === 'trl-watch' || action === 'trl-best') { watch(ctx, s, action === 'trl-best', el); return true; } else return false;
  ctx.refresh('trials');
  return true;
};
