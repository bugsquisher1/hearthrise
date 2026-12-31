// ═══════════════════════════════════════════════════════════
// src/shell/windows/arena.js — THE ARENA (Tyler 2026-12-26): four of the account's heroes in loaned gear against saved parties.
//
// A tab a mode and one for the last fights. On the left the party: a press on a hero opens its weapon and target under the four. On the right who to
// fight: other accounts' saved parties and the house's (src/data/arena.js), or, with four parties, whoever is there. Fight sends the whole pick at once; the
// server plays it, keeps it as the account's party and answers the fight, which plays over the page (../arena-watch.js).
//
// The pick is this page's own until Fight sends it: it opens on the party the server keeps. Nothing of a hero is read but its name and look.
// ═══════════════════════════════════════════════════════════
import '../../data/text/late/arena.js';
import '../../data/text/late/ability.js';
import '../../data/text/late/roads.js';
import { ARENA_AFTER, ARENA_FIGHT, arenaDealt, arenaJobs, ARENA_HEROES, ARENA_HOUSE, ARENA_JOBS, ARENA_JOB_OF, ARENA_KITS, ARENA_LEVEL, ARENA_MODES, ARENA_TARGETS, ARENA_WEAPONS } from '../../data/arena.js';
import { ABILITIES } from '../../data/abilities.js';
import { ABILITY_ART, ABILITY_DIR } from '../../data/item-art.js';
import { FIRST_ROAD, ROADS } from '../../data/roads.js';
import { STATUSES } from '../../data/statuses.js';
import { ITEMS } from '../../data/items.js';
import { disciplineOf, wornRoleKey } from '../../data/hunt-roles.js';
import { outfitSprite } from '../../data/hunt-outfits.js';
import { titleName } from '../../data/slayer-titles.js';
import { IK } from '../../render/iron-kit.js';
import { drawOutfit, FIGURE, outfitArt } from '../../render/outfit-sprite.js';
import { COMBAT_BALANCE } from '../../core/combat.js';
import { attr, cls, element, markup, prop, rows, text } from '../../render/paint.js';
import { timeLeft, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { readArena, readRanks, sendFight } from '../../session/arena.js';
import { buildOf, roadOn, talentsOf } from '../../session/talent-sections.js';
import { outfitOf } from '../../session/character-sections.js';
import { equipmentOf, nameOf } from '../../session/item-sections.js';
import { lengthWords, outcomeOf, partyTitle, watchFight, weaponIcon } from '../arena-watch.js';
import { actionName } from '../action-facts.js';
import { abilitySub, saysHtml } from '../ability-says.js';
import { hideTip, showHtml } from './item-tip.js';
import { iconOf, loadArt, roadIcon } from './talents/iron-art.js';
import { refusalText } from '../intent-words.js';

const ID = 'arena';
const MODES = Object.freeze(Object.keys(ARENA_MODES));
const TARGETS = Object.freeze(Object.keys(ARENA_TARGETS));
/** The weapon type a hero starts on: the one in its hands (fourth party audit 74), Spirit Blades when they are empty, or a sword alone. */
export const startOf = (equipment) => { const w = equipment && equipment.weapon ? disciplineOf(wornRoleKey(equipment, ITEMS)) : null; return w && ARENA_WEAPONS.includes(w) ? w : 'spirit_blades'; };

/* the three Talent Trees of a weapon type, the Ultimate Ability a tree teaches, and the tree a hero follows with a weapon */
const TREES = Object.fromEntries(ARENA_WEAPONS.map((w) => [w, ROADS.filter((r) => r.weapon === w)]));
const BIG = Object.fromEntries(Object.values(ABILITIES).filter((a) => a.tree).map((a) => [a.tree, a.id]));
const treeOf = (cs, weapon) => { const tl = talentsOf(cs), id = tl ? roadOn(buildOf(tl, weapon), weapon) : null; return TREES[weapon].some((r) => r.id === id) ? id : FIRST_ROAD[weapon]; };

/* the page's pick, one an account: { tab, sel, heroes, after, foe, data, asked, pending, msg } */
const PICKS = new WeakMap();
const pickOf = (ctx) => { let p = PICKS.get(ctx.account); if (!p) { p = { tab: MODES[0], sel: 0, heroes: null, after: ARENA_AFTER[0], foe: ARENA_HOUSE[0].id, data: null, asked: false, pending: false, msg: '' }; PICKS.set(ctx.account, p); } return p; };

function heroesOf(ctx) {
  const by = new Map();
  for (const cs of [ctx.character, ...ctx.peers()]) if (cs && Number.isInteger(cs.slot) && nameOf(cs)) by.set(cs.slot, cs);
  return [...by.values()].sort((a, b) => a.slot - b.slot);
}

/* the party on the page: the one the server keeps while every hero of it is here, else the first four on their own weapons */
function settle(p, heroes) {
  const here = (h) => heroes.some((cs) => cs.slot === h.slot);
  if (p.heroes && p.heroes.every(here)) return;
  const kept = p.data && p.data.party;
  if (kept && kept.heroes.every(here)) { p.heroes = kept.heroes.map((h) => ({ ...h })); p.after = kept.after; return; }
  p.heroes = heroes.length < ARENA_HEROES ? null : heroes.slice(0, ARENA_HEROES).map((cs) => { const weapon = startOf(equipmentOf(cs)); return { slot: cs.slot, weapon, road: treeOf(cs, weapon), target: 'leader', job: ARENA_JOB_OF(weapon) }; });
}

/* nobody set to run: who does all the same (data/arena.js arenaJobs) */
function noRunner(p, heroes) {
  if (!ARENA_MODES[p.tab].toFlags || p.heroes.some((h) => h.job === 'run')) return '';
  const h = p.heroes[arenaJobs(p.heroes).indexOf('run')];
  return t('arena.no_runner', { name: nameOf(heroes.find((cs) => cs.slot === h.slot)) });
}

async function ask(ctx, p) {
  p.asked = true;
  const r = /** @type {any} */ (await readArena(ctx.account));
  if (r.ok) { if (r.party && !p.data) p.heroes = null; p.data = r; }   // the first look opens on the kept party; a later one leaves the pick alone
  else p.msg = refusalText(r);
  ctx.refresh(ID);
}

let ART = null, wanted = '';
function wantArt(ctx, sprites) {
  const key = sprites.join();
  if (key === wanted) return;
  wanted = key;
  outfitArt(ctx.doc, new URL(import.meta.url).searchParams.get('v') || '', sprites).then((a) => { ART = a; ctx.refresh(ID); }).catch(() => { wanted = ''; });
}

const press = (act, id, words) => '<button type="button" class="hh-tool" data-hs-act="' + act + '" data-id="' + esc(id) + '">' + esc(words) + '</button>';
const setHtml = (cl, label, inner) => '<div class="ar-set ' + cl + '"><span class="ar-label">' + esc(label) + '</span><div class="ar-opts" role="group" aria-label="' + esc(label) + '">' + inner + '</div></div>';

/* the caller's season, a row each */
const RANKS = Object.freeze(['place', 'rating', 'title', 'record', 'defense', 'left', 'ends']);

export function renderArena() {
  const WIN = MODES.filter((m) => ARENA_MODES[m].backMs).flatMap((m) => [...(ARENA_MODES[m].toFlags ? [[t('arena.to_flags'), String(ARENA_MODES[m].toFlags), m], [t('arena.flag_needs'), t('arena.flag_own'), m, 'is-more']] : [[t('arena.to_win'), String(ARENA_MODES[m].toKills), m]]), [t('arena.back'), t('arena.secs', { from: ARENA_MODES[m].backMs / 1000, to: (ARENA_MODES[m].backMs + COMBAT_BALANCE.tickMs) / 1000 }), m]]);
  return '<div class="ar"><div class="ar-top">' + IK.tabs(MODES.map((m) => IK.tab(t('arena.mode_' + m), { act: 'ar-tab', attrs: { 'data-id': m } })).join('') + IK.tab(t('arena.fights'), { act: 'ar-tab', attrs: { 'data-id': 'fights' } }))
    + '<dl class="ar-facts">' + [[t('arena.level'), String(ARENA_LEVEL)], [t('arena.gear'), t('arena.gear_loaned')], [t('arena.cost'), t('arena.cost_none')], ...WIN].map(([k, v, mode, c]) => '<div' + (c ? ' class="' + c + '"' : '') + (mode ? ' data-mode="' + mode + '" hidden' + (ARENA_MODES[mode].toFlags ? ' title="' + esc(t('arena.flag_needs') + ': ' + t('arena.flag_own')) + '"' : '') : '') + '><dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd></div>').join('') + '</dl></div>'
    + '<div class="ar-page"><section class="ar-mine">' + IK.sec(t('arena.party')) + '<ol class="ar-heroes"></ol><div class="ar-pick">'
    + setHtml('ar-weapons', t('arena.weapon'), ARENA_WEAPONS.map((w) => '<button type="button" class="ik-sock v0" data-hs-act="ar-weapon" data-id="' + w + '"></button>').join(''))
    + setHtml('ar-trees', t('arena.tree'), '')
    + '<div class="ar-said"><b class="ar-names"></b><b class="ar-focus"></b><button type="button" class="ar-big" data-hs-act="ar-big"></button><span title="' + esc(t('arena.damage_tip')) + '">' + esc(t('arena.damage_in')) + ' <b class="ar-deals"></b></span></div>'
    + setHtml('ar-targets', t('arena.target'), TARGETS.map((x) => press('ar-target', x, t('arena.target_' + x))).join('')) + setHtml('ar-jobs', t('arena.job'), ARENA_JOBS.map((x) => press('ar-job', x, t('arena.job_' + x))).join('')) + setHtml('ar-swap', t('arena.swap'), '')
    + '</div>' + setHtml('ar-after', t('arena.after'), ARENA_AFTER.map((x) => press('ar-after', x, t('arena.after_' + x))).join('')) + '</section>'
    + '<section class="ar-foes">' + IK.sec(t('arena.opponent')) + '<ol class="ar-list"></ol>' + '<ul class="ar-any">' + [1, 2, 3].map((n) => '<li><i data-rival="' + n + '"></i>' + esc(t('arena.random_party')) + '</li>').join('') + '</ul>' + '</section>'
    + '<section class="ar-ranks">' + IK.sec(t('arena.season')) + '<dl class="ar-me">' + RANKS.map((k) => '<div><dt>' + esc(t('arena.rank_' + k)) + '</dt><dd data-rank="' + k + '"></dd></div>').join('') + '</dl>' + IK.sec(t('arena.top')) + '<ol class="ar-top50"></ol></section></div>'
    + '<ol class="ar-log"></ol><footer class="ar-foot"><p class="ar-msg" role="status" aria-live="polite"></p>' + IK.btn('', { act: 'ar-fight', primary: true }) + '</footer></div>';
}

const heroHtml = (i) => '<li><button type="button" class="ar-hero" data-hs-act="ar-hero" data-id="' + i + '"><span class="ar-stand"><canvas width="' + FIGURE[2] + '" height="' + FIGURE[3] + '" aria-hidden="true"></canvas>' + IK.pedestal() + '</span>'
  + '<b class="ar-name"></b><span class="ar-arm"><span class="ar-ico"></span><span></span></span><span class="ar-aim"></span></button></li>';
const iconsHtml = (glyphs, weapons) => weapons.map((w) => '<span class="ar-ico" title="' + esc(t('ability.arm_' + w)) + '">' + weaponIcon(glyphs, w) + '</span>').join('');

const picked = (host, sel, id, off) => { for (const b of host.querySelectorAll(sel)) { const on = b.getAttribute('data-id') === id; cls(b, 'is-sel', on); attr(b, 'aria-pressed', String(on)); prop(b, 'disabled', off); } };

function patchParty(root, ctx, p, heroes) {
  const mine = p.heroes || [], at = (slot) => heroes.find((cs) => cs.slot === slot), sprite = (h) => { const o = outfitOf(at(h.slot)); return outfitSprite(o && o.worn, ARENA_KITS[h.weapon].role, h.weapon); };
  wantArt(ctx, [...new Set(mine.map(sprite))]);
  p.sel = Math.min(p.sel, Math.max(0, mine.length - 1));
  rows(root.querySelector('.ar-heroes'), mine.map((h, i) => ({ h, i })), { key: (r) => String(r.i), build: (r) => element(ctx.doc, heroHtml(r.i)),
    patch: (li, { h, i }) => {
      const b = li.firstElementChild, canvas = /** @type {HTMLCanvasElement} */ (/** @type {unknown} */ (b.querySelector('canvas'))), s = sprite(h);
      cls(b, 'is-sel', i === p.sel); attr(b, 'aria-pressed', String(i === p.sel)); prop(b, 'disabled', p.pending);
      if (ART && canvas.getAttribute('data-set') !== s && drawOutfit(canvas, ART, s, { dir: 's', scale: 1, crop: FIGURE })) attr(canvas, 'data-set', s);
      text(b.querySelector('.ar-name'), nameOf(at(h.slot)));
      markup(b.querySelector('.ar-arm > .ar-ico'), weaponIcon(ctx.glyphs, h.weapon));
      text(b.querySelector('.ar-arm > :last-child'), t('ability.arm_' + h.weapon));
      text(b.querySelector('.ar-aim'), t(ARENA_MODES[p.tab].toFlags ? 'arena.job_' + arenaJobs(mine)[i] : 'arena.target_' + h.target));
    } });
  const h = mine[p.sel], pick = root.querySelector('.ar-pick');
  prop(pick, 'hidden', !h);
  if (!h) return;
  picked(pick, '[data-hs-act="ar-weapon"]', h.weapon, p.pending);
  picked(pick, '[data-hs-act="ar-target"]', h.target, p.pending);
  picked(pick, '[data-hs-act="ar-job"]', h.job, p.pending);
  prop(pick.querySelector('.ar-jobs'), 'hidden', !ARENA_MODES[p.tab].toFlags);
  patchTree(pick, ctx, p, h);
  text(pick.querySelector('.ar-deals'), Math.round(arenaDealt(p.tab, mine, p.sel) / 10) + '%');
  const bench = heroes.filter((cs) => !mine.some((x) => x.slot === cs.slot)), swap = pick.querySelector('.ar-swap');
  prop(swap, 'hidden', !bench.length);
  markup(swap.querySelector('.ar-opts'), bench.map((cs) => press('ar-swap', cs.slot, t('arena.swap_in', { name: nameOf(cs) }))).join(''));
}

/* the Talent Tree of the hero in hand: its weapon's three, then what the picked one is for and the Ultimate Ability it brings */
function patchTree(pick, ctx, p, h) {
  const own = TREES[h.weapon].find((r) => r.id === h.road) || TREES[h.weapon].find((r) => r.id === FIRST_ROAD[h.weapon]), opts = pick.querySelector('.ar-trees .ar-opts'), big = BIG[own.id], b = pick.querySelector('.ar-big');
  markup(opts, TREES[h.weapon].map((r) => '<button type="button" class="hh-tool ar-tree" data-hs-act="ar-tree" data-id="' + r.id + '" title="' + esc(r.n) + '"><img src="' + esc(roadIcon(ctx.doc, r.id)) + '" alt="" width="24" height="24"><span>' + esc(r.n) + '</span></button>').join(''));
  picked(opts, '.ar-tree', own.id, p.pending);
  text(pick.querySelector('.ar-names'), t('ability.arm_' + h.weapon) + ' · ' + own.n);
  text(pick.querySelector('.ar-focus'), own.focus);
  markup(b, '<img src="' + esc(iconOf(ctx.doc, ['ability', big])) + '" alt="" width="24" height="24">' + '<span>' + esc(actionName({ type: 'ability', id: big })) + '</span>');
  attr(b, 'data-id', big);
}
const held = (id) => { const s = STATUSES[ABILITIES[id].status]; return !!s && (s.stuns === true || s.flees === true); };
/* the Ultimate Ability's card, and what the Arena makes of it */
const bigTip = (id) => IK.tip({ icon: ABILITY_ART.includes(id) ? ABILITY_DIR + id + '.png' : null, name: actionName({ type: 'ability', id }), sub: abilitySub(id) }, saysHtml(id),
  IK.row(t('arena.big_from'), t('arena.big_secs', { secs: ARENA_FIGHT.ultimateMs / 1000 })) + (held(id) ? IK.row(t('arena.hold_most'), t('arena.big_secs', { secs: ARENA_FIGHT.heldMs / 1000 })) : ''));

function patchFoes(root, ctx, p, many) {
  const list = root.querySelector('.ar-list'), others = p.data ? p.data.opponents : [];
  text(root.querySelector('.ar-foes > .ik-sec'), t(many ? 'arena.opponents' : 'arena.opponent'));
  prop(list, 'hidden', many); prop(root.querySelector('.ar-any'), 'hidden', !many);
  const all = others.map((o) => ({ id: o.id, name: partyTitle(o), rating: 0, weapons: o.weapons })).concat(ARENA_HOUSE.map((h) => ({ id: h.id, name: t('arena.house_' + h.id), rating: h.rating, weapons: h.heroes.map((x) => x.weapon) })));
  if (!all.some((f) => f.id === p.foe)) p.foe = all[0].id;
  rows(list, all, { key: (f) => f.id, build: (f) => element(ctx.doc, '<li><button type="button" class="ar-foe" data-hs-act="ar-foe" data-id="' + esc(f.id) + '"><b>' + esc(f.name) + (f.rating ? '<small>' + esc(t('arena.rank_rating')) + ' ' + whole(f.rating) + '</small>' : '') + '</b><span>' + iconsHtml(ctx.glyphs, f.weapons) + '</span></button></li>'), patch: () => {} });
  picked(list, '.ar-foe', p.foe, p.pending);
}

async function askRanks(ctx, p) {
  p.rankAsked = true;
  const r = await readRanks(ctx.account);
  if (r.ok) p.ranks = r; else p.msg = refusalText(r);
  ctx.refresh(ID);
}

/* The season's side of a ranked duel: the server's rows, blank until they are here. */
function patchRanks(root, ctx, p) {
  if (!p.rankAsked) askRanks(ctx, p);
  const r = p.ranks, me = r && r.me;
  const next = r && r.titles.find((x) => !x.held), named = (x) => titleName(x.words) + ' (' + whole(x.rating) + ')';
  const says = me ? { title: next ? named(next) : r.titles.length ? t('arena.titles_all') : '', place: me.rank ? '#' + whole(me.rank) : t('arena.unranked'), rating: whole(me.rating), record: whole(me.won) + '–' + whole(me.lost) + '–' + whole(me.drawn), defense: whole(me.held) + '–' + whole(me.beaten),
    left: String(me.left), ends: timeLeft(r.endsAt - Date.now()) } : {};
  for (const dd of root.querySelectorAll('[data-rank]')) text(dd, says[dd.getAttribute('data-rank')] || '');
  for (const dd of root.querySelectorAll('[data-rank="title"]')) attr(dd, 'title', r ? r.titles.map((x) => named(x) + (x.held ? ' ✓' : '')).join('\n') : null);
  const top = r ? r.top : [];
  rows(root.querySelector('.ar-top50'), r && !top.length ? [null] : top, { key: (x) => (x ? x.rank + ':' + x.name + ':' + x.weapons.join() : 'none'),
    build: (x) => element(ctx.doc, x ? '<li' + (x.mine ? ' class="is-mine"' : '') + '><span>' + x.rank + '</span><b>' + esc(x.name) + '</b><span class="ar-arms">' + iconsHtml(ctx.glyphs, x.weapons) + '</span><b class="ar-pts"></b></li>' : '<li class="ar-none">' + esc(t('arena.no_ranks')) + '</li>'),
    patch: (li, x) => { if (x) text(li.querySelector('.ar-pts'), whole(x.rating)); } });
}

function patchLog(root, ctx, p) {
  const log = root.querySelector('.ar-log'), fights = p.data ? p.data.fights : [];
  rows(log, fights.length ? fights : [null], { key: (m) => (m ? m.id : 'none'),
    build: (m) => { if (!m) return element(ctx.doc, '<li class="ar-none">' + esc(t('arena.no_fights')) + '</li>');
      const o = outcomeOf(m, m.side), others = m.parties.filter((_, n) => n !== m.side);
      return element(ctx.doc, '<li><b class="' + (o.won ? 'ik-gold' : '') + '">' + esc(o.word) + '</b><span>' + esc(t('arena.mode_' + m.mode) + (m.side ? ' · ' + t('arena.defense') : '')) + '</span><span class="ar-vs">' + esc(t('arena.versus', { names: others.map(partyTitle).join(', ') })) + '</span><span>' + lengthWords(m.ms) + '</span>'
        + IK.btn(t('arena.watch'), { act: 'ar-watch', attrs: { 'data-id': m.id } }) + '</li>'); }, patch: () => {} });
}

renderArena.patch = function patchArena(body, ctx) {
  const root = body.querySelector('.ar'), p = pickOf(ctx), heroes = heroesOf(ctx);
  /* read again each time the window opens: others fight this account's party while it is away (fourth party audit 75) */
  if (p.root !== root) { p.root = root; p.asked = false; p.rankAsked = false; }
  if (!p.asked) ask(ctx, p);
  if (!p.art) { p.art = true; loadArt(ctx.doc).then(() => ctx.refresh(ID)).catch(() => { p.art = false; }); }   // the trees' own pictures
  settle(p, heroes);
  const log = p.tab === 'fights', many = !log && ARENA_MODES[p.tab].parties > 2;
  for (const b of root.querySelectorAll('.ar-top .ik-tab')) attr(b, 'aria-selected', String(b.getAttribute('data-id') === p.tab));
  for (const b of root.querySelectorAll('[data-hs-act="ar-weapon"]')) if (!b.firstChild) { const w = b.getAttribute('data-id'); b.innerHTML = weaponIcon(ctx.glyphs, w); attr(b, 'title', t('ability.arm_' + w)); attr(b, 'aria-label', t('ability.arm_' + w)); }
  for (const f of root.querySelectorAll('.ar-facts > [data-mode]')) prop(f, 'hidden', f.getAttribute('data-mode') !== p.tab);
  prop(root.querySelector('.ar-page'), 'hidden', log); prop(root.querySelector('.ar-log'), 'hidden', !log); prop(root.querySelector('.ar-foot'), 'hidden', log);
  if (log) { patchLog(root, ctx, p); return; }
  patchParty(root, ctx, p, heroes);
  prop(root.querySelector('.ar-after'), 'hidden', !many || !p.heroes);
  picked(root, '[data-hs-act="ar-after"]', p.after, p.pending);
  const ranked = ARENA_MODES[p.tab].ranked === true;
  prop(root.querySelector('.ar-foes'), 'hidden', ranked); prop(root.querySelector('.ar-ranks'), 'hidden', !ranked);
  if (ranked) patchRanks(root, ctx, p); else patchFoes(root, ctx, p, many);
  text(root.querySelector('.ar-msg'), !p.heroes ? t('arena.need_four') : p.msg || noRunner(p, heroes));
  const go = root.querySelector('[data-hs-act="ar-fight"]');
  text(go, t(p.pending ? 'arena.fighting' : 'arena.fight'));
  prop(go, 'disabled', p.pending || !p.heroes || (ranked && !!p.ranks && p.ranks.me.left < 1));
};

async function fight(ctx, p, el) {
  const mode = ARENA_MODES[p.tab], drawn = mode.parties > 2 || mode.ranked === true;
  p.pending = true; p.msg = ''; ctx.refresh(ID);
  const r = await sendFight(ctx.character, { mode: p.tab, party: { heroes: p.heroes, after: p.after }, foe: drawn ? null : p.foe });
  p.pending = false;
  if (mode.ranked) p.rankAsked = false;   // the rating it left with, and the day's count
  if (r.ok) { if (p.data) p.data.fights = [r.fight, ...p.data.fights].slice(0, 20); } else {
    p.msg = r.error === 'no_opponent' ? t('arena.bad_opponent') : r.error === 'arena_four' ? t('arena.need_four') : r.error === 'arena_day' ? t('arena.day_done') : refusalText(r);
    if (r.error === 'no_opponent') p.asked = false;   // who there is to fight is asked again
  }
  ctx.refresh(ID);
  if (r.ok && ctx.wm.isOpen(ID)) watchFight(ctx, r.fight, el);
}

renderArena.act = function actArena(ctx, body, action, ev, el) {
  if (action === 'ar-big') { if (ev.type === 'mouseout' || ev.type === 'focusout') hideTip(ctx.doc); else showHtml(ctx.doc, el, 'ar-big:' + el.getAttribute('data-id'), () => bigTip(el.getAttribute('data-id'))); return true; }
  if (ev.type !== 'click' || !action.startsWith('ar-')) return false;
  const p = pickOf(ctx), id = el.getAttribute('data-id'), h = p.heroes && p.heroes[p.sel];
  if (action === 'ar-watch') { const m = p.data && p.data.fights.find((f) => f.id === id); if (m) watchFight(ctx, m, el); return true; }
  if (action === 'ar-fight') { if (!p.pending && p.heroes) fight(ctx, p, el); return true; }
  if (p.pending) return true;
  p.msg = '';
  if (action === 'ar-tab') { p.tab = id; if (id === 'fights') p.asked = false; else if (ARENA_MODES[id].ranked) p.rankAsked = false; } else if (action === 'ar-hero') p.sel = Number(id);
  else if (action === 'ar-foe') p.foe = id;
  else if (action === 'ar-after') p.after = id;
  else if (h && action === 'ar-weapon') { if (h.weapon !== id) { h.weapon = id; const cs = heroesOf(ctx).find((x) => x.slot === h.slot); h.road = treeOf(cs, id); } }
  else if (h && action === 'ar-tree') h.road = id;
  else if (h && action === 'ar-target') h.target = id;
  else if (h && action === 'ar-job') h.job = id;
  else if (h && action === 'ar-swap') h.slot = Number(id);
  ctx.refresh(ID);
  return true;
};

/* the Ultimate Ability's card opens under a pointer or the keyboard */
renderArena.events = ['mouseover', 'mouseout', 'focusin', 'focusout'];
