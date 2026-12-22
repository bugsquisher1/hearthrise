// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-iron-page.js — THE PICKED GROUND'S PAGE UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js).
//
// The owner-approved Hunts prototype's page (2026-12-22): the ground's name and its Depth 20 mark, then four tabs over one scroll box.
//   Overview      any warning (./hunt-facts.js), Hunting Depth and the hero's recorded best (./hunts-depth.js), its theme and what is on there now
//   Creatures     each in a recessed socket: its Level, how common it is, and what it casts or carries
//   Loot          Rare Drops, Equipment and Materials, each with its chance per kill. Loot with no use but its price is left out
//   Preparation   what each hero going carries, what the store sells once that is gone, and the hunt's own choices
// Every control is today's own (hunts.js and company-pane.js act on the same data-hs-act), so the two interfaces send the same intents.
// This module draws; it holds no state and sends nothing. Loaded with ./hunts-iron.js on the window's first open.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { IK } from '../../render/iron-kit.js';
import { itemIconHtml, factionIconHtml } from '../widgets/bits.js';
import { withNeed } from '../gear-gate.js';
import { factionOf } from '../../session/faction-sections.js';
import { sideName } from '../faction-words.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { healerNote, fitWords } from '../hunt-list.js';
import { heroVitalsOf, levelOf } from '../../session/character-sections.js';
import { nameOf, blessingsOf } from '../../session/item-sections.js';
import { settingsOf, partyOf, goldFloorOf } from '../../session/hunt-sections.js';
import { residentsOf, raresOf, gearOf, materialsOf, bigPullParts } from '../hunt-ground-facts.js';
import { chance, listWords, gold, whole } from '../../render/format.js';
import { gotoAttr, patchParts } from '../goto.js';
import { factsTarget } from './monster.js';
import { t } from '../../render/player-text.js';
import { groundLines } from '../live-events-view.js';
import { stripHtml, patchStrip } from '../presence-strip.js';
import { afterHtml } from './hunt-after-pane.js';
import { TARGET_MODES, HUNT_STANCES } from '../../data/rule-subjects.js';
import { PORTRAIT_DIR } from '../../render/creature-sprite.js';
import { wantArt, paintSprite, patchDo } from './hunt-detail.js';
import { beforeLines, storeBuysOf } from '../hunt-go.js';
import { factsHtml, threatHtml, patchRows } from './hunt-facts.js';
import { depthSectionHtml, nowBarHtml, perfHtml } from './hunts-depth.js';
import { hover, tipCard, tipLine } from './depth-bits.js';
import { patchCrown } from './hunt-crown.js';
import { DEPTHS } from '../../data/danger.js';
import { faceHtml, patchFace, fitSay } from './hunt-iron-face.js';
import { packsOf } from '../depth-math.js';
import { lastDepthReached } from './hunt-chart.js';

export const PAGE_TABS = Object.freeze(['overview', 'creatures', 'loot', 'prepare']);
/* a creature in its socket is drawn at one screen px an art px, as the approved page draws it: the ground's biggest boss fits the same socket */
const SOCKET_SPRITE = Object.freeze({ scale: 1, dir: PORTRAIT_DIR });
/* the Loot tab's three sections and their heads, each id named whole so tests/text-home.mjs sees it read */
const LOOT_HEADS = Object.freeze([['rares', 'hunts.head_rares'], ['gear', 'hunts.head_gear'], ['materials', 'hunts.head_materials']]);
const h4 = (k, c = '') => IK.sec(t(k), { cls: c, attrs: { role: 'heading', 'aria-level': 4 } });

/** The page's skeleton. `v`: { foot, doors }: the foot's own presses and the boss doors, hunts.js's. */
export function ironPageHtml(v) {
  const pane = (k, inner) => '<div class="hw-hd-pane" data-pane="' + k + '" role="tabpanel" aria-label="' + esc(t('hunts.tab_' + k)) + '">' + inner + '</div>';
  return '<header class="hi-head"><h3 class="hw-hd-name"></h3><p class="hi-crowned" tabindex="0" hidden></p></header>'
    + '<nav class="hw-hd-tabs" role="tablist">' + PAGE_TABS.map((k) => '<button type="button" role="tab" class="hw-hd-tab" data-hs-act="hd-tab" data-tab="' + k + '" aria-selected="false">'
      + esc(t('hunts.tab_' + k)) + '</button>').join('') + '</nav>'
    + '<div class="hw-hd-page" data-tab="overview">'
    + pane('overview', nowBarHtml() + threatHtml() + '<p class="hw-hunt-warn"></p>' + depthSectionHtml() + perfHtml() + '<p class="hw-hd-theme"></p><p class="hw-hd-side" hidden><span class="hw-fx-mark" aria-hidden="true"></span><span class="hw-hd-side-name"></span></p>'
      + '<div class="hw-hd-events"></div>' + stripHtml() + '<p class="hw-hunt-party" hidden></p>' + factsHtml())
    + pane('creatures', '<ul class="hi-mons"></ul><p class="hi-note hw-hunt-facts"></p><p class="hi-note hw-hd-bigpull" hidden></p>')
    + pane('loot', LOOT_HEADS.map(([k, id]) => '<section class="hi-loot" data-loot="' + k + '">' + h4(id) + '<ul class="hi-drops"></ul></section>').join('')
      + '<p class="hi-note">' + esc(t('hunts.loot_foot')) + '</p><p class="hi-note hw-hunt-traits"></p>')
    + pane('prepare', '<p class="hi-note hw-hunt-pack"></p><div class="hi-heroes"></div>'
      + '<section class="hi-store">' + h4('hunts.head_runs_out') + '<dl class="hf-rows"></dl></section>'
      + '<section class="hi-loadout">' + h4('hunts.head_go_as') + '<div class="hw-go-list" role="radiogroup" aria-label="' + esc(t('hunts.head_go_as')) + '"></div><p class="hw-go-note"></p>'
      + '<dl class="hf-rows"></dl><button type="button" class="hh-tool hw-go-prep" data-hs-act="go-prep">' + esc(t('hunts.open_prep')) + '</button></section>'
      + afterHtml()
      + '<section class="hw-hd-party" aria-label="' + esc(t('hunts.head_party')) + '">' + h4('hunts.head_party') + '<p class="hw-hd-party-why"></p>'
      + '<div class="hw-hd-party-do"><button type="button" class="hh-tool hw-invite-here" data-hs-act="party-invite"></button><span class="hw-bring"></span></div><p class="hw-bring-none"></p></section>'
      + v.doors)
    + '</div><div class="hw-hd-more" aria-hidden="true"></div>' + v.foot;
}

/** The tab shown (`tab`, one of PAGE_TABS) and the Preparation tab's warning mark (`warn`: something there stops or strips the hunt). */
export function patchTabs(det, tab, warn) {
  const page = det.querySelector('.hw-hd-page');
  if (!page) return;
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

/* THE LINE UNDER A CREATURE'S NAME: what it casts, else the Rare it carries. A creature with neither has no line. */
const saidOf = (m, rares) => (m.casts && m.casts.length ? t('hunts.cr_casts', { spells: listWords(m.casts) })
  : rares.length ? t('hunts.cr_rare', { items: listWords(rares.map((x) => x.name)) }) : '');

const monHtml = (m, hunt) => '<li class="hi-mon" data-monster="' + esc(m.id) + '"' + gotoAttr(factsTarget(m.id, hunt)) + '><span class="hi-well"><canvas aria-hidden="true"></canvas></span>'
  + '<span class="hi-mon-main"><button type="button" class="hi-mon-name mf-open"></button><small class="hi-mon-sub"></small></span>'
  + '<span class="hi-mon-side"><b class="hi-mon-lv"></b><small class="hi-mon-how"></small></span></li>';

const dropHtml = (glyphs, x, rare) => '<li class="hi-drop" data-item="' + esc(x.id) + '"><span class="ik-sock' + (rare ? ' r-rare' : '') + '">' + itemIconHtml(glyphs, x.id) + '</span>'
  + '<span class="hi-drop-main"><b class="hi-drop-name' + (rare ? ' is-rare' : '') + '"></b><small class="hi-drop-by"></small></span><span class="hi-drop-odds"></span></li>';

/** "6 packs of 7–8 and a boss. Respawn in 15s.", as the engine sizes a pack for `heroes` on the Depth scale; elsewhere the ground's own row. Pure. */
export function packLine(r, heroes = 1) {
  const p = packsOf(r.hunt, heroes) || { min: r.packMin, max: r.packMax, respawnS: r.respawnS };
  return t(r.boss ? 'hunts.pack_line_boss' : 'hunts.pack_line', { count: r.packs, secs: p.respawnS, size: p.min === p.max ? String(p.min) : t('hunts.pack_size', { min: p.min, max: p.max }) });
}

/** A drop's odds a kill: a percentage from 1%, "1 in 667" under it (HEARTHRISE-LANGUAGE-GUIDE.md section 4). Pure. */
export const oddsWords = (p) => (p > 0 && p < 0.01 ? t('hunts.odds_in', { n: whole(Math.round(1 / p)) }) : chance(p));

/** Write the ground's facts for row `r` into the page `det` (patched in place). `o`: { level, equipment, repaint }, as hunt-detail.js patchGround's. */
export function patchIronGround(det, ctx, r, o) {
  const cs = ctx.character, row = HUNT_INDEX[r.hunt] || {}, crown = det.querySelector('.hi-crowned'), crowned = lastDepthReached(o.bests, r.hunt);
  text(det.querySelector('.hw-hd-name'), r.name);
  text(det.querySelector('[data-hs-act="party-home"]'), t('hunts.return_town'));
  if (!crown.firstElementChild) hover(crown, () => tipCard(t('depth.crowned', { of: DEPTHS }), det.querySelector('.hw-hd-name').textContent, tipLine(t('depth.crowned_tip'))));
  patchCrown(crown, ctx.doc, t('depth.crowned', { of: DEPTHS }), crowned);
  prop(crown, 'hidden', !crowned);
  text(det.querySelector('.hw-hd-theme'), row.theme || r.theme);
  /* the side this ground pays standing to, only while the server sends this hero the `factions` section (hunt-detail.js) */
  const pays = factionOf(cs) ? row.standingFor || null : null, sideEl = det.querySelector('.hw-hd-side'), mark = sideEl.querySelector('.hw-fx-mark');
  prop(sideEl, 'hidden', !pays);
  text(sideEl.querySelector('.hw-hd-side-name'), pays ? t('factions.ground_side', { side: sideName(pays) }) : '');
  if (mark.getAttribute('data-for') !== (pays || '-')) { mark.innerHTML = pays ? factionIconHtml(ctx.glyphs, pays) : ''; attr(mark, 'data-for', pays || '-'); }
  rows(det.querySelector('.hw-hd-events'), groundLines(cs, r.hunt), {
    key: (l) => l.id,
    build: () => element(ctx.doc, '<p class="hw-hd-event"><b></b> <span></span></p>'),
    patch: (p, l) => { text(p.querySelector('b'), l.head); text(p.querySelector('span'), l.tail); cls(p, 'is-plain', l.plain); },
  });
  patchStrip(det, ctx, r.hunt, o.repaint);
  const set = settingsOf(cs), crew = partyOf(cs), note = det.querySelector('.hw-hunt-party');
  const healed = (!!set && set.role === 'healer') || (!!crew && crew.members.some((m) => m.role === 'healer'));
  const said = healerNote(r.hunt, heroVitalsOf(cs).level, (set && set.discipline) || null, healed);
  text(note, said);
  prop(note, 'hidden', !said);

  const residents = residentsOf(r.hunt), rares = raresOf(r.hunt, o.equipment);
  wantArt(ctx.doc, residents.map((m) => m.id), o.repaint);
  rows(det.querySelector('.hi-mons'), residents, {
    key: (m) => r.hunt + ':' + m.id,
    build: (m) => element(ctx.doc, monHtml(m, r.hunt)),
    patch: (li, m) => {
      text(li.querySelector('.hi-mon-name'), m.name);
      const sub = saidOf(m, rares.filter((x) => x.carrier.id === m.id));
      text(li.querySelector('.hi-mon-sub'), sub);
      text(li.querySelector('.hi-mon-lv'), Number.isInteger(m.level) ? t('hunting.level', { level: m.level }) : '');
      text(li.querySelector('.hi-mon-how'), t('hunts.how_' + (m.boss ? 'boss' : m.band)));
      attr(li, 'data-band', m.boss ? 'boss' : m.band);
      paintSprite(li, m.id, SOCKET_SPRITE);
    },
  });
  const bigPull = det.querySelector('.hw-hd-bigpull'), bigParts = bigPullParts(r.hunt, factsTarget);
  patchParts(bigPull, bigParts);
  prop(bigPull, 'hidden', !bigParts.length);

  const loot = { rares: rares.map((x) => ({ ...x, by: x.carrier.name })), gear: gearOf(r.hunt, o.equipment), materials: materialsOf(r.hunt, o.equipment) };
  for (const box of det.querySelectorAll('.hi-loot')) {
    const k = box.getAttribute('data-loot'), list = loot[k];
    prop(box, 'hidden', !list.length);
    rows(box.querySelector('.hi-drops'), list, {
      key: (x) => x.id + ':' + (x.carrier ? x.carrier.id : ''),
      build: (x) => element(ctx.doc, dropHtml(ctx.glyphs, x, k === 'rares')),
      patch: (li, x) => {
        text(li.querySelector('.hi-drop-name'), x.name);
        text(li.querySelector('.hi-drop-by'), withNeed(cs, x.id, x.by || listWords(x.carriers)));
        text(li.querySelector('.hi-drop-odds'), oddsWords(x.chance));
      },
    });
  }
}

/* A SUPPLY LINE AS A ROW (CLAUDE.md §11): hunt-go.js writes "<Label>: <value>"; what follows the value's first stop (food no slot uses, a Cook
   job) stands under it, beside the press that fixes it. A line of another kind (a tally elsewhere, weak food) has no label. The words are
   hunt-go.js's own, so today's interface reads them unchanged. Pure. */
const ROW_IDS = /^(food|drink|rune|ammo|stamina|gold|bag(:\d+)?|weapon|other|none)$/;
export function beforeRow(l) {
  const at = ROW_IDS.test(l.id) ? l.text.indexOf(': ') : -1;
  if (at <= 0) return { label: '', value: l.text };
  return { label: l.text.slice(0, at), value: l.text.slice(at + 2).split('. ').join('\n') };
}

/* What a hero's block lists: its supplies always; Stamina, the bag, gold and the rest only when they stop or strip the hunt (the party strip
   says the Stamina, and the store's rows the gold). A tally held elsewhere is the hero on screen's. */
const BUYS = ['food', 'drink', 'rune', 'ammo'];
const SUPPLIES = new Set(['food', 'drink', 'rune', 'ammo', 'none', 'other']);
const shownLine = (l, mine) => l.id !== 'blessings' && (SUPPLIES.has(l.id) || l.short || (mine && l.id === 'tally'));

/**
 * PREPARATION'S HEROES: [{ slot, key, name, level, fit, mine, lines, blessed }] for the heroes a press here sends (`going`: go-ask.js goingOwn), each hero's own
 * bar, bag and Blessings as the server sent them. `other`: another setup picked for the hero on screen. Pure over the sections.
 */
export function heroBlocks(cs, going, r, other) {
  return going.map((h) => {
    const mine = h === cs, lv = levelOf(h), level = lv ? lv.level : null, b = blessingsOf(h);
    const lines = (beforeLines(h, { hunt: r.hunt, other: mine ? other : null, going: [h], carriedOnly: true }) || []).filter((l) => shownLine(l, mine));
    return { cs: h, slot: h.slot, name: nameOf(h) || t('away.your_hero'), level, fit: fitWords(r, level), mine, lines, blessed: b && b.tiers.length ? b.permille > 0 : null };
  });
}

/** `v`: { r, now, going, other, pending }. */
export function patchHeroes(det, ctx, v) {
  const list = v.now ? [] : heroBlocks(ctx.character, v.going, v.r, v.other);
  rows(det.querySelector('.hi-heroes'), list, {
    key: (h) => String(h.slot),
    build: () => element(ctx.doc, '<section class="hi-hero">' + faceHtml() + '<div class="hi-hero-main"><p class="hi-hero-head"><b></b><span><span class="hi-hero-lv"></span> <small class="hi-fit"></small></span></p><ul class="hi-lines"></ul></div></section>'),
    patch: (box, h) => {
      patchFace(box.querySelector('.hi-face'), ctx, h.cs, null);
      text(box.querySelector('.hi-hero-head > b'), h.name);
      text(box.querySelector('.hi-hero-lv'), Number.isInteger(h.level) ? t('hunting.level', { level: h.level }) : '');
      const fit = box.querySelector('.hi-fit');
      text(fit, fitSay(h.fit));
      attr(fit, 'data-tone', h.fit ? h.fit.tone : null);
      const bless = h.blessed === null ? [] : [{ id: 'blessing', row: { label: t('hunts.f_blessing'), value: t(h.blessed ? 'hunts.f_blessing_on' : 'hunts.f_none') } }];
      rows(box.querySelector('.hi-lines'), [...h.lines.map((l) => ({ ...l, row: beforeRow(l) })), ...bless], {
        key: (l) => l.id,
        build: () => element(ctx.doc, '<li class="hi-line"><span class="hi-line-label"></span><span class="hi-line-text"></span><span class="hi-line-do"></span></li>'),
        patch: (li, l) => {
          text(li.querySelector('.hi-line-label'), l.row.label);
          cls(li, 'is-row', !!l.row.label);
          text(li.querySelector('.hi-line-text'), l.row.value);
          cls(li, 'is-short', !!l.short);
          /* Withdraw and Put on the bar are the hero on screen's own presses (hunts.js acts for no other) */
          patchDo(li.querySelector('.hi-line-do'), ctx, h.mine ? l : {}, v.pending, t('hunts.add_to_bar'));
        },
      });
    },
  });
  /* what the store sells the heroes going, an item once: each hero's own bar and stock */
  const sold = new Map(v.now ? [] : v.going.flatMap((h) => (v.other && h === ctx.character ? [] : storeBuysOf(h, v.r.hunt))).map((b) => [b.name + b.price, b]));
  const buys = [...sold.values()].sort((a, b) => BUYS.indexOf(a.kind) - BUYS.indexOf(b.kind)), keep = goldFloorOf(ctx.character);
  const store = det.querySelector('.hi-store');
  prop(store, 'hidden', !buys.length);
  patchRows(store.querySelector('.hf-rows'), ctx, buys.map((b) => ['~' + b.label + ': ' + b.name, t('hunts.f_price', { price: b.price, each: b.each }).trim(), 'gold'])
    .concat(keep === null ? [] : [['hunts.f_gold_reserve', gold(keep), 'gold']]));
  /* the setup in use, as it stands; its editor is Hunt Prep, a press below */
  const s = settingsOf(ctx.character), facts = [];
  if (s && !v.other) {
    if (HUNT_STANCES[s.stance]) facts.push(['prep.stance', HUNT_STANCES[s.stance].label, '']);
    if (TARGET_MODES[s.targetMode]) facts.push(['prep.target', TARGET_MODES[s.targetMode].label, '']);
    if (s.chase !== null) facts.push(['prep.chase', t(s.chase ? 'away.line_on' : 'away.line_off'), '']);
    if (s.distance !== null) facts.push(['prep.distance', String(s.distance), '']);
  }
  patchRows(det.querySelector('.hi-loadout .hf-rows'), ctx, facts);
  return list.some((h) => h.lines.some((l) => l.short));
}
