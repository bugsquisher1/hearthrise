// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-iron-page.js — THE PICKED GROUND'S PAGE UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js).
//
// The owner-approved Hunts prototype's page (2026-12-22): the ground's name and its Depth 20 mark, then four tabs over one scroll box.
//   Overview      any warning (./hunt-facts.js), Hunting Depth and the hero's recorded best (./hunts-depth.js), its theme and what is on there now
//   Creatures     the packs, then each creature in a recessed socket: its Level, how common it is, what it casts or carries, and its Bestiary page
//   Loot          Rare and Signature Seals, Rare Drops, Equipment and Materials, each at the Depth being read (./hunt-loot.js)
//   Preparation   Stamina, what needs attention, what a hero does after the hunt (in view without a scroll at 1366x768: owner 2026-12-23, "super hidden"), the
//                 supplies carried and bought (./hunt-iron-prep.js), and the hunt's other choices
// Every control is today's own (hunts.js and company-pane.js act on the same data-hs-act), so the two interfaces send the same intents.
// This module draws; it holds no state and sends nothing. Loaded with ./hunts-iron.js on the window's first open.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { rows, text, cls, prop, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { IK } from '../../render/iron-kit.js';
import { factionIconHtml } from '../widgets/bits.js';
import { factionOf } from '../../session/faction-sections.js';
import { sideName } from '../faction-words.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { healerNote } from '../hunt-list.js';
import { heroVitalsOf } from '../../session/character-sections.js';
import { settingsOf, partyOf } from '../../session/hunt-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { residentsOf, raresOf, bigPullParts } from '../hunt-ground-facts.js';
import { listWords, whole, secondsWords } from '../../render/format.js';
import { gotoKey, patchParts, factsTarget } from '../goto.js';
import { t } from '../../render/player-text.js';
import { rejoinWord } from '../../hunt-view/summary-model.js';
import { groundLines } from '../live-events-view.js';
import { stripHtml, patchStrip } from '../presence-strip.js';
import { afterHtml } from './hunt-after-pane.js';
import { PORTRAIT_DIR } from '../../render/creature-sprite.js';
import { wantArt, paintSprite } from './hunt-detail.js';
import { factsHtml, threatHtml, barFirst, wholeRows } from './hunt-facts.js';
import { depthSectionHtml, nowBarHtml, perfHtml } from './hunts-depth.js';
import { hover, tipCard, tipLine, tipRow, depthFacts } from './depth-bits.js';
import { patchCrown } from './hunt-crown.js';
import { DEPTHS } from '../../data/danger.js';
import { stripSeats } from './hunt-strip.js';
import { prepHtml } from './hunt-iron-prep.js';
import { packsOf, readingAt } from '../depth-math.js';
import { lootHtml } from './hunt-loot.js';
import { huntLog } from './hunt-log.js';
import { foesLine } from '../imbue-hints.js';
import { lastDepthReached } from './hunt-chart.js';

/* the three facts of a ground's packs, each a key of data/text/depth.js */
const SPAWNS = Object.freeze([['packs', 'depth.packs'], ['per_pack', 'depth.per_pack'], ['respawn', 'depth.respawn']]);
export const PAGE_TABS = Object.freeze(['overview', 'creatures', 'loot', 'prepare']);
/* a creature in its socket is drawn at one screen px an art px, as the approved page draws it: the ground's biggest boss fits the same socket */
const SOCKET_SPRITE = Object.freeze({ scale: 1, dir: PORTRAIT_DIR });
const h4 = (k, c = '') => IK.sec(t(k), { cls: c, attrs: { role: 'heading', 'aria-level': 4 } });

/** The page's skeleton, an event on this ground first: under the depths it stood below the page's edge (seen 2026-12-23, 1440x900). `v`: { foot, event }: the foot's own presses and the event, hunts.js's. A boss's page puts itself in (./boss-iron.js). */
export function ironPageHtml(v) {
  const pane = (k, inner) => '<div class="hw-hd-pane" data-pane="' + k + '" role="tabpanel" aria-label="' + esc(t('hunts.tab_' + k)) + '">' + inner + '</div>';
  return '<header class="hi-head"><h3 class="hw-hd-name"></h3><p class="hi-crowned" tabindex="0" hidden></p></header>'
    + '<nav class="hw-hd-tabs" role="tablist">' + PAGE_TABS.map((k) => '<button type="button" role="tab" class="hw-hd-tab" data-hs-act="hd-tab" data-tab="' + k + '" aria-selected="false">'
      + esc(t('hunts.tab_' + k)) + '</button>').join('') + '</nav>'
    + '<div class="hw-hd-page" data-tab="overview">'
    + pane('overview', '<div class="hw-hd-events"></div>' + nowBarHtml() + threatHtml() + '<p class="hw-hunt-warn"></p>' + depthSectionHtml() + perfHtml() + '<p class="hw-hd-theme"></p><p class="hw-hd-side" hidden><span class="hw-fx-mark" aria-hidden="true"></span><span class="hw-hd-side-name"></span></p>'
      + stripHtml() + '<p class="hw-hunt-party" hidden></p>' + factsHtml())
    + pane('creatures', h4('depth.spawns') + '<div class="hi-trio" tabindex="0">' + SPAWNS.map(([k, words]) => '<div data-k="' + k + '"><b></b><span>' + esc(t(words)) + '</span></div>').join('') + '</div>'
      + '<div class="hl-sec">' + h4('hunts.tab_creatures') + '<small class="hi-met"></small></div><p class="hi-note hw-hd-foes" hidden></p><ul class="hi-mons"></ul><p class="hi-note hw-hd-bigpull" hidden></p>')
    + pane('loot', lootHtml())
    + pane('prepare', prepHtml(afterHtml())
      + '<section class="hi-loadout"><div class="hl-sec">' + h4('hunts.ir_go_as') + IK.btn(t('hunts.edit_loadouts'), { act: 'go-prep', link: true }) + '</div><div class="hw-go-list" role="radiogroup" aria-label="' + esc(t('hunts.ir_go_as')) + '"></div><p class="hw-go-note"></p>'
      + '<dl class="hf-rows"></dl></section>'
      + '<section class="hw-hd-party" aria-label="' + esc(t('hunts.head_party')) + '">' + h4('hunts.head_party') + '<p class="hw-hd-party-why"></p>'
      + '<div class="hw-hd-party-do"><button type="button" class="hh-tool hw-invite-here" data-hs-act="party-invite"></button><span class="hw-bring"></span></div><p class="hw-bring-none"></p></section>')
    + '</div><div class="hw-hd-more"><button type="button" class="hf-more" data-hs-act="depth-more" aria-label="' + esc(t('depth.scroll_down')) + '"><i aria-hidden="true"></i></button></div>' + v.foot;
}

/** Return to Town, and its question once it was pressed (hunts.js HOME_ASK). */
export const homeWords = (det, asked) => text(det.querySelector('[data-hs-act="party-home"]'), t(asked ? 'hunts.return_town_ask' : 'hunts.return_town'));

/** The press of a hero whose party hunts on here without it: a way back in for one that fell or left, a way in for one that never went. */
export const backWords = (party, asked) => t(rejoinWord(party) === 'hunts.join' ? (asked ? 'controls.enter_anyway' : 'hunts.join') : asked ? 'hunts.rejoin_anyway' : 'hunts.rejoin_party');

const LOW_PX = 450, FIGHT_PX = 580;
/* a tab opens at its top, also when the arrow's glide (hunt-facts.js pageOn) was still under way on the last one: the step the browser had already
   taken lands a frame later, and left the new tab 40 to 60 px down, its last line cut */
function toTop(page) {
  page.scrollTop = 0;
  const view = page.ownerDocument && page.ownerDocument.defaultView;
  if (view) view.requestAnimationFrame(() => { page.scrollTop = 0; });
}
/** The tab shown (`tab`, one of PAGE_TABS) and the Preparation tab's warning mark (`warn`: something there stops or strips the hunt). */
export function patchTabs(det, tab, warn) {
  const page = det.querySelector('.hw-hd-page');
  if (!page) return;
  /* over a fight at 1366x768, or at 1911x936 with both rows of the action bar open, the window has FIGHT_PX or less, at 1366 with both
     rows LOW_PX (window-fit.js writes what it may take): the map and the Depth keep it (hunts-iron.css) */
  const root = det.closest('.hw-hunts'), frame = det.closest('.hs-win'), has = frame ? parseFloat(frame.style.maxHeight) : NaN;
  if (root) { cls(root, 'is-fight', has <= FIGHT_PX); cls(root, 'is-low', has <= LOW_PX); }
  const on = PAGE_TABS.includes(tab) ? tab : PAGE_TABS[0];
  if (page.getAttribute('data-tab') !== on) { attr(page, 'data-tab', on); toTop(page); }
  if (!page.hdMore && typeof page.addEventListener === 'function') {
    page.setAttribute('data-hs-ends', '');
    page.hdMore = () => { cls(det, 'is-more', page.scrollHeight > page.clientHeight + 2); cls(det, 'is-end', page.scrollTop + page.clientHeight >= page.scrollHeight - 2); };
    page.addEventListener('scroll', page.hdMore, { passive: true });
  }
  if (page.hdMore) { barFirst(det, page); wholeRows(det, page); page.hdMore(); }
  for (const b of det.querySelectorAll('.hw-hd-tab')) {
    const k = b.getAttribute('data-tab');
    attr(b, 'aria-selected', String(k === on));
    attr(b, 'data-tone', k === 'prepare' && warn ? 'warn' : null);
  }
}

/* THE LINE UNDER A CREATURE'S NAME: what it casts, else the Rare it carries. A creature with neither has no line. */
const saidOf = (m, rares) => (m.casts && m.casts.length ? t('hunts.cr_casts', { spells: listWords(m.casts) })
  : rares.length ? t('hunts.cr_rare', { items: listWords(rares.map((x) => x.name)) }) : '');

const monHtml = (m, hunt) => '<li class="hi-mon" data-monster="' + esc(m.id) + '"><span class="hi-well"><canvas aria-hidden="true"></canvas></span>'
  + '<span class="hi-mon-main"><b class="hi-mon-name"></b><span class="hi-mon-side"><span class="hi-mon-lv"></span> · <span class="hi-mon-how"></span></span><small class="hi-mon-sub"></small><small class="hi-mon-kills"></small></span>'
  + IK.btn(t('depth.bestiary'), { cls: 'hi-mon-go', attrs: { 'data-hs-goto': gotoKey(factsTarget(m.id, hunt)), 'aria-label': t('depth.bestiary_of', { name: m.name }) } }) + '</li>';

/* THE PACKS AS THE ENGINE SPAWNS THEM for the heroes going, at the Depth the party stands at or starts from; off the Depth scale, the ground's own row */
const TRIOS = new WeakMap();   // the trio -> { p, n } its tooltip reads
function patchSpawns(box, r, n, depth) {
  const p = packsOf(r.hunt, n), size = (a, b) => (a === b ? String(a) : a + '–' + b);
  const say = { packs: String(r.packs), per_pack: p ? String(p.at(depth)) : size(r.packMin, r.packMax), respawn: secondsWords(p ? p.respawnS : r.respawnS) };
  for (const [k] of SPAWNS) text(box.querySelector('[data-k="' + k + '"] b'), say[k]);
  if (!TRIOS.has(box)) hover(box, () => { const v = TRIOS.get(box); return v.p ? tipCard(t('depth.spawns'), t('depth.party_size', { count: v.n }), [1, DEPTHS].map((d) => tipRow(t('depth.per_pack_at', { n: d }), String(v.p.at(d)))).join('') + tipLine(t('depth.packs_grow'))) : ''; });
  TRIOS.set(box, { p, n });
}

/** Write the ground's facts for row `r` into the page `det` (patched in place). `o`: { level, equipment, repaint }, as hunt-detail.js patchGround's. */
export function patchIronGround(det, ctx, r, o) {
  const cs = ctx.character, row = HUNT_INDEX[r.hunt] || {}, crown = det.querySelector('.hi-crowned'), crowned = lastDepthReached(o.bests, r.hunt);
  text(det.querySelector('.hw-hd-name'), r.name);
  if (!crown.firstElementChild) hover(crown, () => tipCard(t('depth.crowned', { of: DEPTHS }), det.querySelector('.hw-hd-name').textContent, tipLine(t('depth.crowned_tip'))));
  patchCrown(crown, ctx.doc, t('depth.crowned', { of: DEPTHS }), crowned);
  prop(crown, 'hidden', !crowned);
  text(det.querySelector('.hw-hd-theme'), row.theme || r.theme);
  const foes = det.querySelector('.hw-hd-foes'), said0 = foesLine(r.hunt);
  text(foes, said0);
  prop(foes, 'hidden', !said0);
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
  const seats = stripSeats(cs, typeof ctx.peers === 'function' ? ctx.peers() : []).filter((x) => x.name), f = depthFacts(cs, r.hunt, { level: o.level, party: partyMembershipOf(cs), bests: o.bests });
  patchSpawns(det.querySelector('.hi-trio'), r, seats.length, f ? readingAt(f, 0).own : 1);
  const log = huntLog(ctx, o.repaint), killed = (m) => ((log && log.kills[cs.slot]) || {})[m.id] || 0, met = (m) => !!log && Object.values(log.kills).some((k) => k[m.id] > 0);
  text(det.querySelector('.hi-met'), log ? t('depth.discovered', { n: residents.filter(met).length, of: residents.length }) : '');
  rows(det.querySelector('.hi-mons'), residents, {
    key: (m) => r.hunt + ':' + m.id,
    build: (m) => element(ctx.doc, monHtml(m, r.hunt)),
    patch: (li, m) => {
      text(li.querySelector('.hi-mon-name'), m.name);
      const sub = saidOf(m, rares.filter((x) => x.carrier.id === m.id));
      text(li.querySelector('.hi-mon-sub'), sub);
      text(li.querySelector('.hi-mon-kills'), !log ? '' : met(m) ? t('depth.kills', { count: killed(m), n: whole(killed(m)) }) : t('depth.undiscovered'));
      cls(li, 'is-unmet', !!log && !met(m));
      text(li.querySelector('.hi-mon-lv'), Number.isInteger(m.level) ? t('hunting.level', { level: m.level }) : '');
      text(li.querySelector('.hi-mon-how'), t('hunts.how_' + (m.boss ? 'boss' : m.band)));
      attr(li, 'data-band', m.boss ? 'boss' : m.band);
      paintSprite(li, m.id, SOCKET_SPRITE);
    },
  });
  const bigPull = det.querySelector('.hw-hd-bigpull'), bigParts = bigPullParts(r.hunt, factsTarget);
  patchParts(bigPull, bigParts);
  prop(bigPull, 'hidden', !bigParts.length);
}
