// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-detail.js — THE PICKED GROUND'S PAGE IN THE HUNTS WINDOW.
//
// Master-detail (designer plan 2026-10-22, B #1; Monster Hunter's quest board,
// mechanics only): the Hunts list is lines, and the picked ground gets ONE page,
// read top to bottom the way the decision is made:
//   the ground      name, its band against the hero's Level, who may come, a live
//                   event that reaches it (the server's, src/shell/live-events-view.js), the
//                   other parties hunting it (src/shell/presence-strip.js, MM-20),
//                   the level warning (the floor is a warning: the server decides)
//   its theme
//   who lives here  each creature as the world draws it (style-1 idle frame at ×2,
//                   src/render/creature-sprite.js) on one ground line, with how
//                   common it is (src/shell/hunt-ground-facts.js)
//   what drops      the gear, a line a tier in each armour weight (the hero's own first), the materials a
//                   recipe or the House spends, then every Rare and Trophy with its carrier; each with its chance per kill
//   your best       the server's hunt_bests, or ONE "No best here yet"
// then the pull size (src/shell/windows/hunts.js) and the going-hunting part
// (goHtml / patchGo, from src/shell/hunt-go.js): Go as (the setups as lines, the
// one in use first choice), Before you go (what the bar spends and what it costs)
// and, on a party ground or while leading, Find a party and Bring your heroes.
// Enter sits at the page's foot. This module draws; it holds no state and sends
// nothing (hunts.js owns every press).
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, prop, attr, style, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { itemIconHtml, actionIconHtml, factionIconHtml, itemNameFor } from '../widgets/bits.js';
import { rowNeed, withNeed } from '../gear-gate.js';
import { factionOf } from '../../session/faction-sections.js';
import { sideName } from '../faction-words.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { bandWords, fitWords, heroWords, healerNote, bestWords } from '../hunt-list.js';
import { heroVitalsOf } from '../../session/character-sections.js';
import { settingsOf, partyOf } from '../../session/hunt-sections.js';
import { residentsOf, scarceSetOf, raresOf, bigPullParts, lootOf } from '../hunt-ground-facts.js';
import { creatureArt, drawCreature, PORTRAIT_DIR } from '../../render/creature-sprite.js';
import { chance, listWords, sepHtml, withSeps, whole } from '../../render/format.js';
import { gotoAttr, patchParts } from '../goto.js';
import { factsTarget } from './monster.js';
import { t } from '../../render/player-text.js';
import { moreHtml } from '../more.js';
import { groundLines } from '../live-events-view.js';
import { stripHtml, patchStrip } from '../presence-strip.js';
import { afterHtml } from './hunt-after-pane.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';
import { DEPTHS } from '../../data/danger.js';
import { factsHtml } from './hunt-facts.js';

const PREP_LABEL = SHELL_WINDOWS.find((w) => w.id === 'hunt-prep').label;
/* How many loot rows a ground's page lists before "+N more" (one more row than this shows them all: a press to open one row is a wasted press). */
export const LOOT_SHOWN = 6;

/* The world's one density (ART_DIRECTION §2): every art pixel is 2x2 screen px; each creature faces the player
   (Tyler 2026-10-24), the portrait's front pose, so the line reads as one. */
const SPRITE_SCALE = 2;
export const LINEUP_SPRITE = Object.freeze({ scale: SPRITE_SCALE, dir: PORTRAIT_DIR });
const VERSION = new URL(import.meta.url).searchParams.get('v') || '';
/* The creature art loaded so far (null until the first: the line shows names, the pictures follow), and the
   creatures already asked for. */
let ART = null;
const asked = new Set();

/* The page's parts, in reading order: the ground, who lives there, what drops, and the record. */
const headHtml = (name = true) => '<header class="hw-hd-head">'
  + (name ? '<h3 class="hw-hd-name"></h3>' : '') + '<p class="hw-hd-band"><span class="hw-hd-levels"></span>' + sepHtml('hw-hunt-sep', true) + '<span class="hw-hunt-fit"></span></p>'
  + '<p class="hw-hd-who"></p><p class="hw-hd-side" hidden><span class="hw-fx-mark" aria-hidden="true"></span><span class="hw-hd-side-name"></span></p>'
  + '<div class="hw-hd-events"></div>' + stripHtml() + '<p class="hw-hunt-warn"></p></header>';
const livesHtml = () => '<h4 class="hw-hd-h">' + t('hunts.head_lives') + '</h4><ul class="hw-hd-lineup" aria-label="' + t('hunts.head_lives') + '"></ul><p class="hs-note hw-hd-casts" hidden></p><p class="hs-note hw-hd-bigpull" hidden></p>';
/* the ground's words under who lives there: on a short screen the first row of creatures shows whole (Tyler 2026-11-11) */
const themeHtml = () => '<p class="hw-hd-theme"></p>';
/* HOW DEPTH WORKS (Tyler 2026-12-20: "i dont see it listed on how depth really works"): on the page where a ground is picked, a press away */
const depthHtml = () => moreHtml(['moves', 'pays', 'low'].map((k) => '<p class="hs-note">' + esc(t('hunts.depth_how_' + k, { of: DEPTHS })) + '</p>').join(''), 'hw-hd-depth-how', t('hunts.depth_how'));
/* under the new interface the gear drops are Equipment and the rest Materials, under the tab named Loot (no heading repeats its tab) */
const dropsHtml = (iron) => '<h4 class="hw-hd-h">' + t(iron ? 'hunts.head_gear' : 'hunts.head_drops') + ' <small class="hw-hd-per hw-hd-per-size"></small></h4><ul class="hw-hd-sets" aria-label="' + t('hunts.head_drops') + '"></ul>'
  + '<h4 class="hw-hd-h">' + t(iron ? 'hunts.head_materials' : 'hunts.head_mats') + ' <small class="hw-hd-per hw-hd-mats-per"></small></h4><ul class="hw-hd-mats" aria-label="' + t('hunts.head_mats') + '"></ul>'
  + '<button type="button" class="hh-tool is-link hw-hd-mats-more" data-hs-act="loot-more" hidden></button>'
  + '<h4 class="hw-hd-h">' + t('hunts.head_rares') + ' <small class="hw-hd-per">' + t('hunts.rares_per') + '</small></h4><ul class="hw-hd-rares" aria-label="' + t('hunts.head_rares') + '"></ul>'
  + '<p class="hs-note hw-hunt-traits"></p>';
const partyNoteHtml = () => '<p class="hw-hunt-party" hidden></p>';
const bestsHtml = () => moreHtml('<section class="hw-hd-bests" aria-label="' + t('hunts.head_best') + '"><h4 class="hw-hd-h">' + t('hunts.head_best') + '</h4>'
  + '<p class="hw-hd-best hw-hunt-best-top"></p><p class="hw-hd-best hw-hunt-best-none"></p></section>'
  + '<h4 class="hw-hd-h">' + t('hunts.head_packs') + '</h4><div class="hw-pull"><p class="hw-hunt-facts"></p></div>');

/** The page's skeleton: the ground's facts (this module) and the slots hunts.js fills. */
export function detailHtml(iron = false) {
  /* THE NEW INTERFACE'S STAT BLOCK (?ui=iron: Entry Requirements, Death Penalty, Hunting as label and value rows, ./hunt-facts.js); none with the switch off */
  return headHtml() + (iron ? factsHtml() : '') + livesHtml() + themeHtml() + depthHtml() + dropsHtml(false) + partyNoteHtml() + bestsHtml();
}

/* THE PAGE IN TABS (?ui=iron; critic audit 2026-12-21 P2-1: nine sections in a 318 px box at 1366, Loadout and Completion Settings four wheel-turns
   down with nothing saying it scrolled). The name stands over the tabs; each tab is a pane of the one scroll box, so every slot hunts.js patches
   stays in the page whatever tab is shown. `prep` is the going-hunting part (goHtml and the boss doors, hunts.js). Display only. */
export const PAGE_TABS = Object.freeze(['overview', 'creatures', 'loot', 'prepare']);
export function ironPageHtml(prep) {
  const pane = (k, inner) => '<div class="hw-hd-pane" data-pane="' + k + '" role="tabpanel" aria-label="' + esc(t('hunts.tab_' + k)) + '">' + inner + '</div>';
  return '<h3 class="hw-hd-name"></h3><nav class="hw-hd-tabs" role="tablist">' + PAGE_TABS.map((k) => '<button type="button" role="tab" class="hw-hd-tab" data-hs-act="hd-tab" data-tab="'
    + k + '" aria-selected="false">' + esc(t('hunts.tab_' + k)) + '</button>').join('') + '</nav>'
    + '<div class="hw-hd-page" data-tab="overview">'
    + pane('overview', headHtml(false) + factsHtml() + themeHtml() + partyNoteHtml())
    + pane('creatures', livesHtml() + depthHtml())
    + pane('loot', dropsHtml(true) + bestsHtml())
    + pane('prepare', prep) + '</div><div class="hw-hd-more" aria-hidden="true"></div>';
}

/** The tab shown (`tab`, one of PAGE_TABS) and the Preparation tab's warning mark (`warn`: a line under Before Entering stops or strips the hunt). */
export function patchTabs(det, tab, warn) {
  const page = det.querySelector('.hw-hd-page');
  if (!page || !page.hasAttribute('data-tab')) return;
  const on = PAGE_TABS.includes(tab) ? tab : PAGE_TABS[0];
  if (page.getAttribute('data-tab') !== on) { attr(page, 'data-tab', on); page.scrollTop = 0; }
  /* MORE BELOW, DRAWN (a scrollbar a system hides says nothing): the page's foot edge carries a mark while the pane runs on past the box */
  if (!page.hdMore && typeof page.addEventListener === 'function') {
    page.hdMore = () => cls(det, 'is-more', page.scrollTop + page.clientHeight < page.scrollHeight - 2);
    page.addEventListener('scroll', page.hdMore, { passive: true });
  }
  if (page.hdMore) page.hdMore();
  for (const b of det.querySelectorAll('.hw-hd-tab')) {
    const k = b.getAttribute('data-tab');
    attr(b, 'aria-selected', String(k === on));
    attr(b, 'data-tone', k === 'prepare' && warn ? 'warn' : null);
  }
}

/* A creature opens its facts (windows/monster.js) on this ground: the whole figure is the link, and its name is the button a key presses. */
const monHtml = (m, hunt) => '<li class="hw-hd-mon" data-monster="' + esc(m.id) + '"' + gotoAttr(factsTarget(m.id, hunt)) + '><span class="hw-hd-stand"><canvas class="hw-hd-sprite" aria-hidden="true"></canvas></span>'
  + '<button type="button" class="hw-hd-mon-name mf-open"></button><small class="hw-hd-mon-how"><span class="hw-hd-mon-lv"></span>' + sepHtml('', true) + '<span class="hw-hd-mon-band"></span></small></li>';

/**
 * The page's going-hunting part, after the pull size: Go as (A #1), Before you go (A #5) and, on a party
 * ground or while leading, the way to a party (B #3).
 */
export function goHtml() {
  return '<h4 class="hw-hd-h">' + t('hunts.head_go_as') + '</h4><div class="hw-go-list" role="radiogroup" aria-label="' + t('hunts.head_go_as') + '"></div>'
    + '<p class="hw-go-note"></p>'
    /* Hunt prep is a step of going hunting: its setups are what Go as lists (renderHunts.act opens it; Back comes here). Its door
       says the window's own name (Tyler 2026-11-17: the bar's door and this one are both Hunt prep) */
    + '<button type="button" class="hh-tool is-link hw-go-prep" data-hs-act="go-prep">' + esc(PREP_LABEL) + '</button>'
    + '<h4 class="hw-hd-h">' + t('hunts.head_before') + '</h4><ul class="hw-before"></ul>'
    + afterHtml()
    + '<section class="hw-hd-party" aria-label="' + t('hunts.head_party') + '"><h4 class="hw-hd-h">' + t('hunts.head_party') + '</h4><p class="hw-hd-party-why"></p>'
    + '<div class="hw-hd-party-do"><button type="button" class="hh-tool is-link hw-invite-here" data-hs-act="party-invite"></button><span class="hw-bring"></span></div>'
    + '<p class="hw-bring-none"></p></section>';
}

const goLineHtml = (p) => '<button type="button" class="hw-go" role="radio" aria-checked="false" data-hs-act="go-as" data-preset="' + p.preset + '">'
  + '<span class="hw-ico hw-go-weapon"></span><span class="hw-go-main"><b class="hw-go-name"></b><small class="hw-go-what"></small></span>'
  + '<span class="hw-go-bar"></span></button>';

/**
 * Go as: one line per setup (`v.setups`, hunt-go.js setupsOf), the chosen one (`v.chosen`) marked; Before you
 * go (`v.before`); and the party block (`v.partyBlock`: { why, invite, bring: [{ slot, name }], none } or null).
 * `v.off` turns every control here off (a press in flight, a hunt running, a member who cannot start), but Withdraw: the hero's own bag, off
 * only while a press is in flight (`v.pending`; in a hunt there are no lines to withdraw on).
 */
export function patchGo(det, ctx, v) {
  const pending = !!v.pending;
  rows(det.querySelector('.hw-go-list'), v.setups || [], {
    key: (p) => String(p.preset),
    build: (p) => element(ctx.doc, goLineHtml(p)),
    patch: (b, p) => {
      const on = p.preset === v.chosen;
      attr(b, 'aria-checked', String(on));
      cls(b, 'is-picked', on);
      text(b.querySelector('.hw-go-name'), p.name);
      patchParts(b.querySelector('.hw-go-what'), withSeps([p.roleWords, p.inUse ? t('hunts.go_on_now') : null].filter(Boolean)));
      const w = b.querySelector('.hw-go-weapon');
      if (w.getAttribute('data-item') !== String(p.weapon)) { w.innerHTML = p.weapon ? itemIconHtml(ctx.glyphs, p.weapon) : ''; w.setAttribute('data-item', String(p.weapon)); }
      const bar = b.querySelector('.hw-go-bar');
      const key = p.bar ? p.bar.map((a) => a.type + ':' + a.id).join(',') : '';
      if (bar.getAttribute('data-bar') !== key) { bar.innerHTML = p.bar ? p.bar.map((a) => actionIconHtml(ctx.glyphs, a)).join('') : ''; bar.setAttribute('data-bar', key); }
      prop(b, 'disabled', v.off);
    },
  });
  const chosen = (v.setups || []).find((p) => p.preset === v.chosen);
  text(det.querySelector('.hw-go-note'), chosen && !chosen.inUse ? t('hunts.go_puts_on', { setup: chosen.name }) : '');
  rows(det.querySelector('.hw-before'), (v.before || []).filter((l) => !v.iron || l.id !== 'blessings'), {
    key: (l) => l.id,
    build: () => element(ctx.doc, '<li class="hw-before-line">' + (v.iron ? '<span class="hw-before-label"></span>' : '') + '<span class="hw-before-text"></span><span class="hw-before-do"></span></li>'),
    patch: (li, l) => {
      const row = v.iron ? beforeRow(l) : { label: '', value: l.text }, lab = li.querySelector('.hw-before-label');
      if (lab) { text(lab, row.label); cls(li, 'is-row', !!row.label); }
      text(li.querySelector('.hw-before-text'), row.value);
      cls(li, 'is-short', l.short);
      /* a food or drink the bar names that only the account's Storage holds (hunt-go.js supplyWords `take`): Withdraw moves it to this bag */
      /* ...and an own food or drink the bag carries that no slot names (hunt-go.js supplyWords `bar`): Put on the bar, ahead of the store's
         slot (fast-forward round 3, pass G: 400 Cooked Shark packed, 820 store food bought) */
      const does = (Array.isArray(l.take) ? l.take.map((x) => ({ ...x, act: 'take-storage' })) : []).concat(l.bar ? [{ item: l.bar, act: 'before-bar' }] : []);
      rows(li.querySelector('.hw-before-do'), does, {
        key: (x) => x.act + ':' + x.item,
        build: (x) => element(ctx.doc, '<button type="button" class="hh-tool is-link hw-before-take" data-hs-act="' + x.act + '" data-item="' + esc(x.item) + '"></button>'),
        patch: (b, x) => {
          text(b, x.act === 'before-bar' ? t('prep.put_on_bar') : t('prep.withdraw_storage', { n: whole(x.qty), item: itemNameFor(x.item, x.qty) }));
          if (x.act !== 'before-bar') attr(b, 'data-qty', String(x.qty));
          prop(b, 'disabled', pending);
        },
      });
    },
  });
  const pb = det.querySelector('.hw-hd-party');
  prop(pb, 'hidden', !v.partyBlock);
  if (!v.partyBlock) return;
  text(pb.querySelector('.hw-hd-party-why'), v.partyBlock.why);
  const invite = pb.querySelector('.hw-invite-here');
  text(invite, v.partyBlock.invite);
  prop(invite, 'disabled', v.off);
  /* ONE PRESS BRINGS THEM ALL (02-architecture 8b.1 finding 2: three Bring buttons for three recruits): two or more heroes free is one
     Bring all, one is its own Bring {name} */
  const free = v.partyBlock.bring;
  /* ...and own heroes out on this ground, each alone, are one press too, the hunt running (own-party.js) */
  rows(pb.querySelector('.hw-bring'), v.partyBlock.split ? [{ split: true }] : free.length > 1 ? [{ all: true, slots: free.map((h) => h.slot) }] : free, {
    key: (h) => (h.split ? 'split' : h.all ? 'all' : String(h.slot)),
    build: (h) => element(ctx.doc, h.split ? '<button type="button" class="hh-tool is-primary" data-hs-act="group-own"></button>' : h.all ? '<button type="button" class="hh-tool is-primary" data-hs-act="bring-all"></button>'
      : '<button type="button" class="hh-tool" data-hs-act="bring" data-slot="' + h.slot + '"></button>'),
    patch: (b, h) => { text(b, h.split ? t('party.split_go') : h.all ? t('hunts.party_bring_all') : t('hunts.party_bring', { name: h.name })); prop(b, 'disabled', h.split ? v.pending : v.off || v.partyBlock.full); },
  });
  const none = pb.querySelector('.hw-bring-none');
  text(none, v.partyBlock.split || v.partyBlock.bring.length ? '' : bringNone(v.partyBlock));
}

/* BEFORE ENTERING AS LABEL AND VALUE ROWS (?ui=iron; CLAUDE.md §11, critic audit 2026-12-21 P1-4: "Food: 144 Cooked Shrimp, then ..." read as
   colon sentences): a line hunt-go.js writes as "<Label>: <value>" stands as a row, its label left; what follows the value's first stop (the
   bag's food no slot uses, a Cook job) stands under the value, beside the press that fixes it. Any other line (a tally elsewhere, weak food)
   is a full-width warning. The words are hunt-go.js's own, so the old interface reads them unchanged. Pure. */
const ROW_IDS = /^(food|drink|rune|ammo|stamina|gold|bag(:\d+)?|weapon|other|none)$/;
export function beforeRow(l) {
  const at = ROW_IDS.test(l.id) ? l.text.indexOf(': ') : -1;
  if (at <= 0) return { label: '', value: l.text };
  return { label: l.text.slice(0, at), value: l.text.slice(at + 2).split('. ').join('\n') };
}

/* Nobody to bring: the heroes in another party say whose and how to free them; heroes all in this party say nothing; none open, how to play one. */
export function bringNone(b) {
  const away = Array.isArray(b.away) ? b.away : [];
  if (away.length) {
    return away.map((g) => (g.leader
      ? t('hunts.party_others_in', { count: g.names.length, names: listWords(g.names, Infinity), leader: g.leader })
      : t('hunts.party_others_in_a', { count: g.names.length, names: listWords(g.names, Infinity) }))).join(' ');
  }
  if (b.others) return '';
  return t('hunts.party_others');
}

/* "Level 2 · common"; a boss says so in place of its share. A narrow card puts the share under the Level, with no dot (format.js sepHtml). */
function patchHow(how, m) {
  const lv = Number.isInteger(m.level) ? t('hunting.level', { level: m.level }) : '';
  text(how.querySelector('.hw-hd-mon-lv'), lv);
  prop(how.querySelector('.hh-sep'), 'hidden', !lv);
  text(how.querySelector('.hw-hd-mon-band'), t('monster.how_' + (m.boss ? 'boss' : m.band)));
}
/* The area casters, one note under the line (lane/d-area-playtest): the page warns before the hunt does, and no card grows (AW-25c, AW-93). */
const castsWords = (residents) => residents.filter((m) => m.casts && m.casts.length).map((m) => t('hunts.casts', { name: m.name, spells: listWords(m.casts) })).join(' ');

/* One creature's picture, drawn once per creature (a canvas keeps it); nothing until its art has loaded. */
function paintSprite(li, id) {
  const c = li.querySelector('canvas');
  if (!ART || !ART.has(id) || c.getAttribute('data-drawn') === id) return;
  const ok = drawCreature(c, ART, id, LINEUP_SPRITE);
  c.setAttribute('data-drawn', id);
  cls(li, 'is-drawn', ok);
}

/* Load this ground's creature art (only the sheets that carry them, each once); when it lands, the open page is
   patched again (its pictures appear). */
function wantArt(doc, ids, repaint) {
  const need = ids.filter((id) => !asked.has(id));
  if (!need.length) return;
  for (const id of need) asked.add(id);
  creatureArt(doc, VERSION, need).then((a) => { ART = a; repaint(); }, () => { for (const id of need) asked.delete(id); });
}

/** Write the ground's facts for row `r` into the page `det` (patched in place: only what changed is written). */
export function patchGround(det, ctx, r, o) {
  const { level, bests, repaint } = o;
  const fit = fitWords(r, level);
  text(det.querySelector('.hw-hd-name'), r.name);
  /* Under the floor the warning line under it speaks (hunts.js rangeWords); in or over the band, its words close the line. */
  const band = det.querySelector('.hw-hd-band');
  text(band.querySelector('.hw-hd-levels'), bandWords(r, level));
  const fitEl = band.querySelector('.hw-hunt-fit');
  const fitWordsShown = fit && (fit.tone === 'in' || fit.tone === 'below') ? fit.words : '';
  text(fitEl, fitWordsShown);
  /* the dot is text, so a reader gets "Level 1–8 · In range", not "1–8In range" */
  prop(band.querySelector('.hw-hunt-sep'), 'hidden', !fitWordsShown);
  attr(fitEl, 'data-tone', fit ? fit.tone : null);
  text(det.querySelector('.hw-hd-who'), heroWords(r));
  /* THE SIDE THIS GROUND PAYS STANDING TO (the hunt row's standingFor; the faction QA 2026-11-19 #9), its mark and name, only while the
     server sends this hero the `factions` section */
  const pays = factionOf(ctx.character) && HUNT_INDEX[r.hunt] ? HUNT_INDEX[r.hunt].standingFor || null : null;
  const sideEl = det.querySelector('.hw-hd-side'), mark = sideEl.querySelector('.hw-fx-mark');
  prop(sideEl, 'hidden', !pays);
  text(sideEl.querySelector('.hw-hd-side-name'), pays ? t('factions.ground_side', { side: sideName(pays) }) : '');
  if (mark.getAttribute('data-for') !== (pays || '-')) { mark.innerHTML = pays ? factionIconHtml(ctx.glyphs, pays) : ''; attr(mark, 'data-for', pays || '-'); }
  /* A live event that reaches this ground, the server's (live-events-view.js): nothing at all while every switch is off. */
  rows(det.querySelector('.hw-hd-events'), groundLines(ctx.character, r.hunt), {
    key: (l) => l.id,
    build: () => element(ctx.doc, '<p class="hw-hd-event"><b></b> <span></span></p>'),
    patch: (p, l) => { text(p.querySelector('b'), l.head); text(p.querySelector('span'), l.tail); cls(p, 'is-plain', l.plain); },
  });
  /* who else hunts here (MM-20), the server's, asked once a minute at most while the page is up */
  patchStrip(det, ctx, r.hunt, repaint);
  text(det.querySelector('.hw-hd-theme'), (HUNT_INDEX[r.hunt] && HUNT_INDEX[r.hunt].theme) || r.theme);
  const residents = residentsOf(r.hunt);
  wantArt(ctx.doc, residents.map((m) => m.id), repaint);
  const size = Math.max(1, Number(o.size) || 1);
  const rares = raresOf(r.hunt, o.equipment || null), carriers = new Set(rares.map((x) => x.carrier.id));
  const lineup = det.querySelector('.hw-hd-lineup');
  rows(lineup, residents, {
    key: (m) => r.hunt + ':' + m.id,
    build: (m) => element(ctx.doc, monHtml(m, r.hunt)),
    patch: (li, m) => {
      text(li.querySelector('.hw-hd-mon-name'), m.name);
      patchHow(li.querySelector('.hw-hd-mon-how'), m);
      attr(li, 'data-band', m.boss ? 'boss' : m.band);
      cls(li, 'is-carrier', carriers.has(m.id));
      paintSprite(li, m.id);
    },
  });
  /* One ground line: every creature stands at the height of the tallest drawn here, feet on the same row. */
  const tallest = Math.max(0, ...Array.from(lineup.querySelectorAll('.hw-hd-mon.is-drawn canvas'), (c) => parseFloat(c.style.height) || c.height));
  style(lineup, '--stand-h', tallest ? tallest + 'px' : null);
  const casts = castsWords(residents);
  text(det.querySelector('.hw-hd-casts'), casts);
  prop(det.querySelector('.hw-hd-casts'), 'hidden', !casts);
  /* Who the line above leaves out: a creature only a harder hunt summons, its name a link to its facts (Tyler 2026-11-11: no drop list). */
  const bigPull = det.querySelector('.hw-hd-bigpull'), bigParts = bigPullParts(r.hunt, factsTarget);
  patchParts(bigPull, bigParts);
  prop(bigPull, 'hidden', !bigParts.length);
  /* What drops here and how often (Tyler 2026-10-24: "a % drop chance or nothing at all"): the gear a line a tier, the
     hero's own armour weight first ("Helmets and boots: Studded, Iron, Adept · Iron Sword") with the chance a kill here drops
     any piece of it, then each Rare and Trophy, item and carrier, with its chance per kill of that creature. The odds
     are the engine's own rows, the same for every party size (hunt-ground-facts.js), never a number typed here. */
  /* PER KILL, FOR THE WHOLE PARTY (blind party test 2026-11-01; played): each kill rolls the row's own odds for any party size, and each drop goes to one hero
     (hunt-rewards.js payKill). */
  text(det.querySelector('.hw-hd-per-size'), size > 1 ? t('hunts.per_kill_party', { n: size }) : t('hunts.per_kill_alone'));
  rows(det.querySelector('.hw-hd-sets'), scarceSetOf(r.hunt, o.worn || null, o.equipment || null), {
    key: (e) => String(e.tier),
    build: () => element(ctx.doc, '<li class="hw-hd-set"><span><b class="hw-hd-set-lines"></b><span class="hw-hd-set-what"></span></span>'
      + '<span class="hw-hd-odds"></span></li>'),
    patch: (li, e) => {
      /* the slots first, as the label, then the lines that make them (QA audit 2026-11-18 N11: "Bronze, Leather, Apprentice: helmets" read
         backwards): "Helmets: Leather, Bronze, Apprentice", "Helmets and boots: Studded, Iron, Adept · Iron Sword" */
      const slots = listWords(e.slots, Infinity), weapons = listWords(e.weapons, Infinity);
      text(li.querySelector('.hw-hd-set-lines'), slots ? slots.charAt(0).toUpperCase() + slots.slice(1) : weapons);
      const need = rowNeed(ctx.character, e.item);
      text(li.querySelector('.hw-hd-set-what'), (slots ? (e.lines.length ? ': ' + e.lines.join(', ') : '') + (weapons ? ' · ' + weapons : '') : '') + (need ? ' · ' + need : ''));
      text(li.querySelector('.hw-hd-odds'), chance(e.chance));
    },
  });
  /* EVERY OTHER DROP (panel 2026-11-01: Drops listed gear only; QA audit 2026-11-18 N9: the sell loot was missing too), likeliest first: the
     first LOOT_SHOWN, then "+N more" opens the rest (`o.allLoot`, hunts.js's display scratch). The rows look like the Rare list's. */
  const loot = lootOf(r.hunt, o.equipment || null), all = !!o.allLoot || loot.length <= LOOT_SHOWN + 1;
  const shown = new Set(loot.slice(0, all ? loot.length : LOOT_SHOWN).map((x) => x.id));
  /* said once (the screen check, 2026-12-19: "chance per kill, hunting alone" on Drops and again on Loot): Loot says it only when no Drops head stands over it */
  text(det.querySelector('.hw-hd-mats-per'), det.querySelector('.hw-hd-sets').children.length ? '' : size > 1 ? t('hunts.per_kill_party', { n: size }) : t('hunts.per_kill_alone'));
  rows(det.querySelector('.hw-hd-mats'), loot, {
    key: (x) => x.id,
    build: (x) => element(ctx.doc, '<li class="hw-hd-rare" data-item="' + esc(x.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, x.id) + '</span>'
      + '<b class="hw-hd-rare-name"></b><small class="hw-hd-rare-by"></small><span class="hw-hd-odds"></span></li>'),
    patch: (li, x) => {
      text(li.querySelector('.hw-hd-rare-name'), x.name);
      text(li.querySelector('.hw-hd-rare-by'), withNeed(ctx.character, x.id, listWords(x.carriers)));
      text(li.querySelector('.hw-hd-odds'), chance(x.chance));
      prop(li, 'hidden', !shown.has(x.id));
    },
  });
  const more = det.querySelector('.hw-hd-mats-more');
  prop(more, 'hidden', all);
  text(more, all ? '' : t('hunts.loot_more', { count: loot.length - LOOT_SHOWN }));
  rows(det.querySelector('.hw-hd-rares'), rares, {
    key: (x) => x.id + ':' + x.carrier.id,
    build: (x) => element(ctx.doc, '<li class="hw-hd-rare" data-item="' + esc(x.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, x.id) + '</span>'
      + '<b class="hw-hd-rare-name"></b><small class="hw-hd-rare-by"></small><span class="hw-hd-odds"></span></li>'),
    patch: (li, x) => {
      text(li.querySelector('.hw-hd-rare-name'), x.name);
      text(li.querySelector('.hw-hd-rare-by'), withNeed(ctx.character, x.id, x.carrier.name));
      text(li.querySelector('.hw-hd-odds'), chance(x.chance));
      cls(li, 'is-trophy', x.trophy);
    },
  });
  /* What the picked ground is measured to ask for. */
  const note = det.querySelector('.hw-hunt-party');
  /* ...and what the ground is measured to ask for (designer 2026-11-15, the audit's F14: the Barrows said nothing of a healer). The
     server's Level, the worn weapon's discipline and the party's roles; a Healer, or a party with one, is told nothing. */
  const cs = ctx.character, set = settingsOf(cs), crew = partyOf(cs);
  const healed = (!!set && set.role === 'healer') || (!!crew && crew.members.some((m) => m.role === 'healer'));
  const said = healerNote(r.hunt, heroVitalsOf(cs).level, (set && set.discipline) || null, healed);
  text(note, said);
  prop(note, 'hidden', !said);
  /* This hero's best here (the server's hunt_bests): one line, else one "No best here yet". */
  const best = bestWords(bests, r.hunt);
  /* No hunt_bests section from the server: no heading over nothing. */
  prop(det.querySelector('.hw-hd-bests'), 'hidden', !best);
  for (const [q, v] of [['.hw-hunt-best-top', best && best.best], ['.hw-hunt-best-none', best && best.none]]) {
    text(det.querySelector(q), v || '');
    prop(det.querySelector(q), 'hidden', !v);
  }
}
