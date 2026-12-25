// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-next.js — WHAT THE HUNT LEADS TO, ON ITS REPORT (?ui=iron; the owner-approved early-game report, 2026-12-22).
//
// The report keeps no Town Tasks (owner 2026-12-22: "i thought we were removing town tasks from this screen?"): selling, blessing and the
// rest stand in the Tasks list. Of the steps home it shows only where the party goes from here:
//   RECOMMENDED HUNT    the next hunting ground, drawn (assets/ui/iron/depth) with the creatures that live there, its Levels and party size
//                       against the player's own, and Travel. It stands where the parchment does, so an opened or waiting Rare takes its place.
//   YOUR PARTY AWAITS   while the server offers the recruits: the first hero beside the outlines of the roles to come, and Recruit Heroes,
//                       over what this hunt raised
// Hunting tasks stand in the Tasks list alone (hunting review H65: a task paid in one ground stood on the next one's report); the first hunt's own is one
// of the figures over the recruits, as the approved first report draws it.
// Display and links only (../goto.js): every number is the server's or the ground's own data.
//
//   nextHtml() · wayOn(cs, town) · patchNext(el, ctx, v) · paidTasksOf(tally, card) · milestonesOf(card, offer, paid)
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/early.js';
import '../../data/text/late/tasks.js';
import { SCENE_SIZES } from '../../data/depth-scenes.js';
import { headPathFor } from '../../data/monster-art.js';
import { MONSTERS } from '../../data/monsters.js';
import { tallyTask } from '../../data/tally-tasks.js';
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { creatureArt } from '../../render/creature-sprite.js';
import { recruitsOf } from '../../session/recruit-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { targetOf, gotoKey } from '../goto.js';
import { residentsOf } from '../hunt-ground-facts.js';
import { skillWord } from '../training-words.js';
import { floorsOf, pictureOf, spriteOf } from './depth-scene.js';

const VERSION = new URL(import.meta.url).searchParams.get('v') || '', PARTY = 4;
/* a task is paid as its hunt ends: this long after it is still that hunt's */
const PAID_LATE_MS = 60000;
const imgHtml = (src) => (src ? '<img src="' + src + '" alt="">' : '');

/** The two panels, built once into the stage. */
export function nextHtml() {
  return '<section class="rn-next" hidden><canvas class="rn-view" aria-hidden="true"></canvas><div class="rn-words"><p class="rn-kick">' + t('tasks.hunt') + '</p><h3></h3>'
    + '<button type="button" class="hh-tool rn-go"></button><div class="rn-rows">' + IK.row(t('early.dc_rec'), '') + IK.row(t('early.nx_party'), '') + '</div></div></section>'
    + '<section class="rn-party" hidden><ul class="rn-stand"></ul><div class="rn-tell"><h3>' + t('early.nx_awaits') + '</h3><p></p><button type="button" class="hh-tool is-primary rn-recruit" data-hs-goto="'
    + gotoKey(targetOf({ kind: 'recruits' })) + '">' + t('tasks.recruit') + '</button></div><ul class="rn-marks"></ul></section>';
}

/** Where the player goes from here: { ground, offer, lead }, the Recommended ground's step home and the server's recruits, each null for none; `lead`: the hunt left no
    other way on. */
export function wayOn(cs, town) {
  const offer = recruitsOf(cs);
  return { lead: !!town && town.primary === 'ground', ground: (town ? town.steps.find((s) => s.id === 'ground' && !s.done) : null) || null, offer: offer && offer.ready ? offer : null };
}

/** The tasks a hunt paid, by the server's own times: { claim, monster, name, target, gold, item, qty, cache }. Pure. */
export function paidTasksOf(tally, card) {
  if (!tally || !card || card.live || !Number.isFinite(card.at) || !Number.isFinite(card.ms)) return [];
  return tally.recent.filter((r) => { const at = Date.parse(r.at || ''); return at >= card.at - card.ms && at <= card.at + PAID_LATE_MS; }).map((r) => {
    const task = tallyTask(r.task);
    return Object.assign({}, r, { monster: task ? task.monster : null, name: task ? task.label.charAt(0).toUpperCase() + task.label.slice(1) : '', target: task ? task.count : null });
  }).filter((r) => r.name);
}

/** What the hunt came to, under the recruits: [label, value, mark] rows (`mark`: a drawn kind, or a creature's), the hero's Level, its most raised skill, the heroes to come and a task paid. Pure. */
export function milestonesOf(card, offer, paid = []) {
  const step = (from, to) => t('summary.rr_from_to', { from, to }), up = card ? (card.ups || []).slice().sort((a, b) => (b[2] - b[1]) - (a[2] - a[1])).slice(0, 1) : [];
  return [card && Number.isInteger(card.lvFrom) && card.lvTo > card.lvFrom ? [t('early.nx_level'), step(card.lvFrom, card.lvTo), 'level'] : null,
    ...up.map(([sk, from, to]) => [t('early.nx_skill', { skill: skillWord(sk) }), step(from, to), sk]), offer ? [t('early.nx_ready'), whole(offer.slots.length), 'heroes'] : null,
    ...paid.slice(0, 1).map((r) => [t('tasks.defeated', { name: r.name }), whole(r.target) + ' / ' + whole(r.target), 'm:' + r.monster])].filter(Boolean);
}

function patchMark(li, [label, value, mark]) {
  const i = li.firstElementChild, src = mark.startsWith('m:') ? headPathFor(mark.slice(2)) : null;
  if (i.getAttribute('data-mark') !== mark) { attr(i, 'data-mark', mark); i.innerHTML = imgHtml(src); }
  text(li.children[1], label); text(li.lastElementChild, value);
}

/* THE GROUND, DRAWN: its picture's three rooms (the way in is left out), one of its creatures in each, the smallest first. A creature or a picture
   still on its way is drawn when it comes. */
const SPRITES = new Map();
function drawGround(cv, ctx, hunt, repaint, only = null) {
  const z = SCENE_SIZES.m, doc = ctx.doc, picture = pictureOf(doc, hunt + '-m', repaint), who = only || residentsOf(hunt).slice(0, 3).map((m) => m.id);
  const need = who.filter((id) => !SPRITES.has(id));
  for (const id of need) SPRITES.set(id, null);
  if (need.length) creatureArt(doc, VERSION, need).then((a) => { for (const id of need) SPRITES.set(id, spriteOf(doc, a, id, 'w')); repaint(); }, () => { for (const id of need) SPRITES.delete(id); });
  const here = who.map((id) => SPRITES.get(id)).filter(Boolean).sort((a, b) => a.width * a.height - b.width * b.height), sig = hunt + '|' + who.length + '|' + !!picture + '|' + here.length;
  if (cv.getAttribute('data-sig') === sig) return;
  attr(cv, 'data-sig', sig);
  cv.width = z.w - z.left; cv.height = z.h;
  if (!picture) return;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(picture, -z.left, 0);
  floorsOf(z).rooms.forEach((r, i) => {
    const s = here[i];
    if (!s) return;
    const x = Math.round((r.x + r.e) / 2 - s.width / 2) - z.left, y = r.f - s.height + 1, top = Math.max(r.roof + 2, y), cut = top - y;
    g.drawImage(s, 0, cut, s.width, s.height - cut, Math.max(1, x), top, s.width, s.height - cut);
  });
}

/* THE BOSS LEFT FOR THE PARTY (../last-room.js): his ground drawn with him alone in it, and who goes. The press is the foot's. */
function patchBoss(next, ctx, { hunt, boss }, heroes) {
  const [level, size] = next.querySelectorAll('.rn-rows > .ik-row'), lv = heroes.map((o) => (levelOf(o) || {}).level).filter(Number.isInteger), row = MONSTERS[boss], met = lv.length > 0 && Math.min(...lv) >= row.level;
  text(next.querySelector('h3'), row.name);
  text(level.lastElementChild, whole(row.level)); cls(level.lastElementChild, 'is-met', met); cls(level.lastElementChild, 'is-short', !met);
  text(size.lastElementChild, t('early.nx_party_n', { n: heroes.length, of: PARTY })); cls(size.lastElementChild, 'is-met', heroes.length >= PARTY); cls(size.lastElementChild, 'is-short', heroes.length < PARTY);
  drawGround(next.querySelector('.rn-view'), ctx, hunt, () => { attr(next.querySelector('.rn-view'), 'data-sig', null); ctx.refresh('hunt-summary'); }, [boss]);
}

/**
 * Paint the panels. `way` wayOn's, `card` the hunt told, `open` false while a Rare holds the stage, `heroes` the account's, `drawHero(canvas, cs)`
 * and `drawRole(canvas, set)` the stage's own figures, `wordOf(set)` a role's name. Answers { next, party }: which of them stand.
 */
export function patchNext(el, ctx, { way, card, open, paid, heroes, drawHero, drawRole, wordOf, nameOf }) {
  const next = el.querySelector('.rn-next'), party = el.querySelector('.rn-party'), boss = open && way.room && way.room.ready ? way.room : null, g = open ? way.ground : null, offer = open ? way.offer : null;
  prop(next, 'hidden', !g && !boss); prop(party, 'hidden', !offer); cls(next, 'is-boss', !!boss); prop(next.querySelector('.rn-go'), 'hidden', !!boss);
  text(next.querySelector('.rn-kick'), boss ? t('early.lr_kick') : t('tasks.hunt'));
  if (boss) patchBoss(next, ctx, boss, heroes);
  if (g) {
    const hunt = g.place.hunt, [lo, hi] = g.band, lv = heroes.map((o) => (levelOf(o) || {}).level).filter(Number.isInteger), go = next.querySelector('.rn-go');
    text(next.querySelector('h3'), g.name); text(go, t('early.nx_go', { ground: g.name })); attr(go, 'data-hs-goto', gotoKey(targetOf(g.place)));
    cls(go, 'is-primary', way.lead && !offer);
    const [level, size] = next.querySelectorAll('.rn-rows > .ik-row'), says = (row, words, met) => { const b = row.lastElementChild; text(b, words); cls(b, 'is-met', met); cls(b, 'is-short', !met); };
    says(level, lo + '–' + hi, lv.length > 0 && Math.min(...lv) >= lo);
    says(size, t('early.nx_party_n', { n: heroes.length, of: PARTY }), heroes.length >= PARTY);
    drawGround(next.querySelector('.rn-view'), ctx, hunt, () => { attr(next.querySelector('.rn-view'), 'data-sig', null); ctx.refresh('hunt-summary'); });
  }
  if (offer) {
    const first = heroes[0], stand = [{ k: 'h', cs: first }, ...offer.sets.map((set, i) => ({ k: i + ':' + set, set }))];
    rows(party.querySelector('.rn-stand'), stand, { key: (x) => x.k, build: () => element(ctx.doc, '<li><canvas aria-hidden="true"></canvas><span></span></li>'),
      patch: (li, x) => { cls(li, 'is-here', !!x.cs); text(li.lastElementChild, x.cs ? nameOf(x.cs) : wordOf(x.set)); if (x.cs) drawHero(li.firstElementChild, x.cs); else drawRole(li.firstElementChild, x.set); } });
    text(party.querySelector('p'), way.room ? t('early.lr_awaits', { boss: MONSTERS[way.room.boss].name, count: offer.slots.length }) : t('early.nx_awaits_line', { level: offer.at, count: offer.slots.length }));
    rows(party.querySelector('.rn-marks'), milestonesOf(card, offer, paid), { key: (r) => r[0], build: () => element(ctx.doc, '<li><i aria-hidden="true"></i><span></span><b></b></li>'), patch: patchMark });
  }
  return { next: !!g || !!boss, party: !!offer };
}
