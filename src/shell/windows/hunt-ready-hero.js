// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-ready-hero.js — A HERO'S COLUMN IN HUNT PREPARATION (./hunt-ready.js): the party's four places side by side, each fact on the
// same line for all of them, so no setting is ever a guess at whose it is (owner 2026-12-24: "it's not clear who i'm viewing").
//
//   Who          the hero standing (a tall screen, in town), name, Level, Stamina, Bag, and the job of one at Work
//   Loadout      the one it wears and the upgrades in its bag; a pick equips it, in a hunt the Action Bar alone and only one of the same weapon type
//   Supplies     Food, Drink, Ammo or Runes, Blessing (./hunt-iron-prep.js), what is wrong with them and its press, the Gold Reserve, the recorded cost
//   Imbuements   under the supplies, each one worn and its hunted hours left (the server's), marked where it does nothing on this ground
//   After        what the hero does when the hunt ends, fixed once a hunt has started
// Another player's hero shows who it is, no more: the server sends nothing else of it. An empty place brings a hero or invites one. Draws only.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ready.js';
import '../../data/text/late/depth.js';
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { hoursWords, timeLeft, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { bagRoomOf, imbuesOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { huntBestsOf, serverNowOf } from '../../session/hunt-sections.js';
import { openJobOf } from '../../session/trade-sections.js';
import { loadoutName } from '../widgets/iron-slots.js';
import { loadoutLines } from '../widgets/iron-loadouts.js';
import { goldReserveHtml, patchControls } from '../widgets/settings-intent.js';
import { setupsOf } from '../hunt-go.js';
import { afterChoices, thenValue } from '../hunt-after.js';
import { splitWhy } from '../own-party.js';
import { imbueEffect } from '../imbue-words.js';
import { idleOn } from '../imbue-hints.js';
import { patchDo } from './hunt-detail.js';
import { patchPick } from './hunt-after-pane.js';
import { cellsHtml, needsOf, patchCells } from './hunt-iron-prep.js';
import { faceHtml, patchFace } from './hunt-iron-face.js';
import { staminaWords } from './hunt-strip.js';
import { figureHtml, lookOf, paintFigures } from './social-iron/figures.js';
import { modeBest } from './depth-bits.js';
import { shotsFor, wordOf } from './hunt-ready-pick.js';

const LOW_MS = 2 * 3600000;   // Stamina under this is said in the warning color, as the Hunts window's own line is
const four = (cls_) => '<div class="rdy-four ' + cls_ + '"></div>';
const head = (k, more = '') => '<div class="hl-sec">' + IK.sec(t(k), { attrs: { role: 'heading', 'aria-level': 4 } }) + more + '</div>';

/** The columns' skeleton, a line of four places a fact. */
export const columnsHtml = () => four('rdy-stage') + four('rdy-who')
  + '<section class="rdy-loadouts">' + head('hunts.ir_go_as', IK.btn(t('hunts.edit_loadouts'), { act: 'go-prep', link: true })) + four('rdy-loads') + '</section>'
  + '<section class="rdy-supplies hp-needs">' + head('depth.supplies', IK.btn(t('depth.add_all'), { act: 'prep-all', link: true, cls: 'hp-all', attrs: { hidden: true } })) + four('rdy-sups') + '</section>'
  + '<section class="rdy-after">' + head('away.when_ends', '<select class="hh-select rdy-all" data-hs-act="ready-after-all" aria-label="' + esc(t('ready.set_all')) + '"></select>') + four('rdy-afters') + '</section>';

/* one line of the four places: `own(el, h, s)` draws an own hero's, any other place stays bare */
function places(root, ctx, v, name, html, own) {
  rows(root.querySelector(name), v.seats, {
    key: (s) => s.key + (s.cs ? '' : '-'),
    build: (s) => element(ctx.doc, '<div class="rdy-at">' + (s.cs ? html : '') + '</div>'),
    patch: (el, s) => { if (!s.cs) return; attr(el, 'data-slot', String(s.cs.slot)); own(el, s.cs, s); },
  });
}

/** What a job says over its hero: "Saw Oak Planks · 2h 5m", or Finished. '' for a hero at no job. Pure over the sections. */
export function workWords(h) {
  const job = openJobOf(h), now = serverNowOf(h);
  if (!job) return '';
  return job.name + ' · ' + (job.due || !Number.isFinite(now) || job.endsAt <= now ? t('ready.finished') : timeLeft(job.endsAt - now));
}

const whoHtml = '<div class="rdy-plate">' + faceHtml() + '<div><div class="rdy-name"><h3></h3><span></span></div><p class="rdy-lv"><span class="rdy-st"><i></i> <b></b></span><span class="rdy-bag"><i></i> <b></b></span></p><p class="rdy-work"></p></div></div>';
const openHtml = '<div class="rdy-plate is-open"><p></p><div class="rdy-open-do"></div></div>';

function patchWho(root, ctx, v) {
  const empty = v.seats.filter((s) => !s.name).map((s) => s.key);
  rows(root.querySelector('.rdy-who'), v.seats, {
    key: (s) => s.key,
    build: (s) => element(ctx.doc, '<div class="rdy-at">' + (s.name ? whoHtml : openHtml) + '</div>'),
    patch: (el, s) => {
      if (!s.name) { patchOpen(el, ctx, v, empty.indexOf(s.key)); return; }
      const room = s.cs ? bagRoomOf(s.cs) : null, work = s.cs ? workWords(s.cs) : '', st = el.querySelector('.rdy-st'), bag = el.querySelector('.rdy-bag');
      patchFace(el.querySelector('.hi-face'), ctx, s.cs, s.look);
      text(el.querySelector('h3'), s.name);
      text(el.querySelector('.rdy-name > span'), Number.isInteger(s.level) ? t('hunting.level', { level: s.level }) : '');
      prop(st, 'hidden', !Number.isInteger(s.staminaMs));
      text(st.firstElementChild, t('hunts.strip_stamina'));
      text(st.lastElementChild, Number.isInteger(s.staminaMs) ? staminaWords(s.staminaMs) : '');
      attr(st, 'data-tone', s.staminaMs < LOW_MS ? 'warn' : null);
      prop(bag, 'hidden', !room);
      text(bag.firstElementChild, t('ready.bag'));
      text(bag.lastElementChild, room ? t('ready.bag_of', { used: whole(room.used), cap: whole(room.cap) }) : '');
      attr(bag, 'data-tone', room && room.near ? 'warn' : null);
      text(el.querySelector('.rdy-work'), work || s.busy || '');
    },
  });
}

/* an open place: the next free hero, everybody at once on the first of them, or an invitation */
function patchOpen(el, ctx, v, at) {
  const { bring, split, may } = v, does = [];
  if (may && split) { if (!at) does.push(['group-own', t('party.split_go'), null, splitWhy(split)]); }
  else if (may) {
    if (!at && bring.length > 1) does.push(['bring-all', t('hunts.party_bring_all'), null, '']);
    if (bring[at]) does.push(['bring', t('hunts.party_bring', { name: bring[at].name }), bring[at].slot, '']);
    if (!does.length) does.push(['party-invite', t('hunts.party_invite'), null, '']);
  }
  text(el.querySelector('p'), t('hunts.strip_open'));
  rows(el.querySelector('.rdy-open-do'), does, {
    key: (x) => x[0] + x[2],
    build: (x) => element(ctx.doc, '<button type="button" class="hh-tool" data-hs-act="' + x[0] + '"' + (x[2] === null ? '' : ' data-slot="' + x[2] + '"') + '></button>'),
    patch: (b, x) => { text(b, x[1]); attr(b, 'title', x[3] || null); prop(b, 'disabled', v.off && x[0] !== 'party-invite'); },
  });
}

/* the loadouts a hero can put on: in a hunt those of its weapon type alone, any other saying what it needs (iron-loadouts.js, the Action Bar's own list) */
function patchLoad(el, ctx, v, h) {
  const list = setupsOf(h) || [], pick = el.querySelector('select'), on = list.find((p) => p.inUse), held = loadoutLines(h).filter((l) => l.off);
  rows(pick, list, {
    key: (p) => String(p.preset),
    build: (p) => element(ctx.doc, '<option value="' + p.preset + '"></option>'),
    patch: (o, p) => { const off = held.find((l) => l.preset === p.preset); text(o, loadoutName(p.name) + (off && off.why ? ' · ' + off.why : '')); prop(o, 'disabled', !!off); },
  });
  if (on && pick.value !== String(on.preset)) pick.value = String(on.preset);
  prop(pick, 'disabled', v.off || list.length < 2);
  const n = v.ups.has(h) ? v.ups.get(h).picks.length : 0, ups = el.querySelector('.rdy-ups');
  prop(ups, 'hidden', !n);
  prop(ups, 'disabled', v.off);
  text(ups, n ? t('ready.upgrades', { count: n }) : '');
  /* the ground's own loadout, chosen in an earlier hunt, goes on with the leader's Start (hunts.js chosenOf) */
  const next = h === ctx.character && !v.now ? list.find((p) => p.preset === v.chosen && !p.inUse) : null;
  text(el.querySelector('p'), next ? t('hunts.go_puts_on', { setup: loadoutName(next.name) }) : '');
}

/* where a line with no press of its own is mended: a supply's menu, or the Inventory */
const MENDS = Object.freeze({ 'no-food': 'food', food: 'food', food_weak: 'food', 'no-drink': 'drink', drink: 'drink', 'no-shot': 'shot', ammo: 'shot', rune: 'shot', bag: 'inventory', weapon: 'inventory' });

const supHtml = cellsHtml() + '<ul class="rdy-imbs"></ul><ul class="hi-lines"></ul>' + goldReserveHtml(esc(t('hunts.f_gold_reserve'))) + '<p class="rdy-cost"><span>' + esc(t('depth.supply_cost')) + '</span><b></b></p><p class="hh-intent-msg rdy-said" role="status"></p>';

function patchSupply(el, ctx, v, h) {
  const c = patchCells(el.querySelector('.hp-cells'), ctx, h, v.hunt), now = c.ammo && (c.ammo.own || c.ammo.store);
  const better = !!now && shotsFor(h, now.id).some((x) => x.better), shot = el.querySelector('.hp-cell[data-k="shot"]');
  cls(shot, 'is-better', better);
  attr(shot, 'aria-description', better ? t('ready.better_ammo') : null);
  for (const cell of el.querySelectorAll('.hp-cell.is-out > .hp-gives')) text(cell, t('ready.add'));
  rows(el.querySelector('.rdy-imbs'), Object.values(imbuesOf(h) || {}), {
    key: (x) => x.id,
    build: () => element(ctx.doc, '<li><span></span><b></b></li>'),
    patch: (li, x) => {
      const idle = idleOn(x.id, v.hunt), left = hoursWords(x.msLeft);
      text(li.firstElementChild, x.name);
      text(li.lastElementChild, idle ? t('hunts.imbue_idle', { left }) : left);
      attr(li, 'data-tone', idle ? 'warn' : null);
      attr(li, 'title', imbueEffect(x.id, x.band, (levelOf(h) || {}).level));
    },
  });
  /* Storage and the bar are a town's: during a hunt its lines wait for the next one */
  const needs = v.now ? [] : needsOf(h, [h], v.hunt, null);
  rows(el.querySelector('.hi-lines'), needs, {
    key: (l) => l.key,
    build: () => element(ctx.doc, '<li class="hp-need"><b></b><span></span><span class="hi-line-do"></span><button type="button" class="hh-tool is-link rdy-mend"></button></li>'),
    patch: (li, l) => {
      const [name, words, does, mend] = li.children, to = MENDS[l.key.split(':')[1]], pressed = !!(l.bar || l.moves);
      cls(li, 'is-short', l.short);
      cls(li, 'is-bar', !!l.bar);   // its words name the food or drink: no label over them
      text(name, l.label);
      text(words, l.words);
      patchDo(does, ctx, { bar: l.bar, moves: l.moves, slot: h.slot }, v.off, t('hunts.add_to_bar'));
      prop(mend, 'hidden', pressed || !to);
      attr(mend, 'data-hs-act', to === 'inventory' ? 'ready-bag' : 'prep-cell');
      attr(mend, 'data-k', to === 'inventory' ? null : to || null);
      attr(mend, 'data-slot', String(h.slot));
      text(mend, to === 'inventory' ? wordOf('inventory') : t('ready.choose'));
    },
  });
  patchControls(el, h);
  /* what its supplies cost an hour, as recorded in its best XP hunt here (hunt_bests); nothing before one */
  const b = huntBestsOf(h), best = modeBest(b && b.grounds[v.hunt], v.seats.filter((s) => s.name).length > 1).best, cost = el.querySelector('.rdy-cost');
  prop(cost, 'hidden', !best || !Number.isFinite(best.supplyH));
  text(cost.lastElementChild, best && Number.isFinite(best.supplyH) ? t('depth.gp_hour', { n: whole(best.supplyH) }) : '');
  attr(cost, 'title', t('depth.supply_cost_why'));
  return needs.filter((l) => l.bar).length;
}

/* Set for All: the choices every own hero has, sent to each */
function patchAll(pick, ctx, v) {
  const all = v.own.map(afterChoices).filter(Boolean), same = all.length ? all[0].options.filter((o) => all.every((c) => c.options.some((x) => x.value === o.value))) : [];
  prop(pick, 'hidden', v.now || all.length < 2);
  patchPick(pick, ctx.doc, { options: [{ value: '', label: t('ready.set_all') }, ...same], picked: '' }, v.off);
}

/**
 * The four columns. `v`: { seats (hunt-strip.js stripSeats), own (its own heroes), hunt, now, off (a press is out), chosen (the leader's loadout for the ground),
 * ups (upgradesFor's), bring, split, may (this player leads: it fills open places) }.
 */
export function patchColumns(root, ctx, v) {
  rows(root.querySelector('.rdy-stage'), v.seats.map((s) => ({ s, look: s.name ? lookOf(s.cs || s.look) : null })), {
    key: ({ s, look }) => s.key + (look ? look.sprite + look.dye : ''),
    build: ({ look }) => element(ctx.doc, '<div class="rdy-at" aria-hidden="true">' + (look && look.sprite ? figureHtml(look, { dir: 's' }) : '') + '</div>'),
    patch: () => {},
  });
  paintFigures(root.querySelector('.rdy-stage'), ctx.doc);
  patchWho(root, ctx, v);
  places(root, ctx, v, '.rdy-loads', '<select class="hh-select" data-hs-act="ready-loadout" aria-label="' + esc(t('hunts.ir_go_as')) + '"></select><button type="button" class="hh-tool is-link rdy-ups" data-hs-act="ready-upgrades"></button><p class="rdy-note"></p>', (el, h, s) => { attr(el.firstElementChild, 'aria-label', s.name + ': ' + t('hunts.ir_go_as')); patchLoad(el, ctx, v, h); });
  let bars = 0;
  places(root, ctx, v, '.rdy-sups', supHtml, (el, h) => { bars += patchSupply(el, ctx, v, h); });
  const all = root.querySelector('.hp-all');
  prop(all, 'hidden', bars < 2);
  prop(all, 'disabled', v.off);
  places(root, ctx, v, '.rdy-afters', '<select class="hh-select" data-hs-act="ready-after"></select><p class="rdy-lock"></p><p class="rdy-note"></p>', (el, h, s) => {
    const c = afterChoices(h), [pick, lock, note] = el.children;
    prop(pick, 'hidden', !c || !!v.now);
    prop(lock, 'hidden', !v.now);
    attr(pick, 'aria-label', s.name + ': ' + t('away.when_ends'));
    if (c) patchPick(pick, ctx.doc, c, v.off);
    text(lock, v.now ? thenValue(h) : '');
    text(note, c && !v.now ? c.note : '');
    attr(note, 'title', c && !v.now ? c.note : null);
  });
  patchAll(root.querySelector('.rdy-all'), ctx, v);
}
