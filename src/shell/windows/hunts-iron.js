// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunts-iron.js — THE HUNTS WINDOW UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js).
//
// The owner-approved Hunts prototype (2026-12-22): the region's grounds as plaques, its parchment map with the party under it, and the picked
// ground's page (./hunt-iron-page.js). ./hunts.js loads this module with its stylesheet (src/styles/hunts-iron.css) the first time the window
// opens with the switch on, and stays the window's one owner: it picks, asks, sends and says why. This module draws what it is handed.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/depth.js';
import { rows, text, cls, prop, attr, element, markup } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { whole, withSeps } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { fitWords, adviceTag, adviceOf } from '../hunt-list.js';
import { heldOn, tallyLine } from '../../session/tally-sections.js';
import { rowLines } from '../live-events-view.js';
import { patchParts } from '../goto.js';
import { partyOf, staminaOf } from '../../session/hunt-sections.js';
import { partyMembershipOf, partyPeopleOf, huntName } from '../../session/party-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { PARTY } from '../../data/party.js';
import { foldRows, pastWords, lowRows, PAST } from './hunt-fold.js';
import { chartHtml, patchChart, chartRegionOf, regionOf } from './hunt-chart.js';
import { ironPageHtml } from './hunt-iron-page.js';
import { modeBest } from './depth-bits.js';
import { faceHtml, patchFace, fitSay } from './hunt-iron-face.js';

export { patchIronGround, patchHeroes, patchTabs, packLine } from './hunt-iron-page.js';
export { ironFacts, riskHtml } from './hunt-facts.js';
export { patchDepth, actDepth } from './hunts-depth.js';

/** The window, built once per opening. `v`: { foot, doors }, hunts.js's own presses. */
export function ironWindowHtml(v) {
  return '<div class="hw-hunts-cols"><section class="hi-grounds">' + IK.sec(t('hunts.head_grounds'), { attrs: { role: 'heading', 'aria-level': 3 } })
    + '<p class="hi-note hw-hunts-now"></p><p class="hi-rec" hidden><span></span><b></b><small></small></p>'
    + '<ul class="hw-hunt-list" role="listbox" aria-label="' + esc(t('hunts.win_list')) + '"></ul></section>'
    + '<section class="hi-map">' + chartHtml() + '<ul class="hi-party" aria-label="' + esc(t('hunts.head_party')) + '"></ul></section>'
    + '<section class="hw-hunt-detail" aria-label="' + esc(t('hunts.win_page')) + '">' + ironPageHtml(v) + '</section></div>';
}

const plaqueHtml = (r) => '<li class="hw-hunt ik-panel" role="option" data-hs-act="pick" data-hunt="' + esc(r.hunt) + '" tabindex="-1">'
  + '<b class="hw-hunt-name">' + esc(r.name) + '</b><span class="hi-next" title="' + esc(t('hunts.next_mark')) + '" hidden></span>'
  + '<span class="hw-hunt-lv">' + esc(t('hunts.band_short', { lo: r.band[0], hi: r.band[1] })) + '</span><span class="hw-hunt-pay"></span><span class="hi-fit"></span>'
  + '<small class="hw-hunt-tally"></small><span class="hw-hunt-events"></span></li>';

/* This region's grounds in reading order: in range, above, then the outgrown. */
const inRegion = (list, region) => list.filter((r) => regionOf(r.hunt) === region);

/** THE GROUND A REGION'S TAB PICKS: the recommended one where it is there, else the first in range, else the first above, else its last. Pure over the sections. */
export function regionPick(cs, list, region) {
  const here = inRegion(list, region), rec = adviceOf(cs, list), lv = levelOf(cs);
  if (!here.length) return null;
  if (rec && rec.row && here.some((r) => r.hunt === rec.row.hunt)) return rec.row.hunt;
  const at = (tone) => here.find((r) => { const f = fitWords(r, lv ? lv.level : null); return !f || tone.includes(f.tone); });
  return (at(['in']) || at(['above', 'far']) || here[here.length - 1]).hunt;
}

/**
 * The list, the recommendation over it, the map and the party strip. `v`: { list, level, rec, step, kept, stay, tally, bests, size, lead, busy } as
 * hunts.js reads them: `lead` the line over the list, `busy` a hunt or a Rejoin holds the window (the recommendation gives way to that line).
 */
export function patchGrounds(root, ctx, sc, v) {
  const cs = ctx.character, { list, level, rec, step } = v;
  const region = chartRegionOf(sc), here = inRegion(list, region), next = v.next;
  const now = root.querySelector('.hw-hunts-now'), box = root.querySelector('.hi-rec');
  /* a hunt that runs is a fact in the recommendation's place; a leave on its way, a Rejoin and a member's place keep the line that says so */
  text(now, v.busy && !v.current ? v.lead : '');
  prop(now, 'hidden', !v.busy || !!v.current);
  /* AN HOUR'S PAY IS THE HERO'S OWN RECORD (owner 2026-12-22): its best over a hunt of ten minutes, of the kind the party hunts; nothing before one */
  const bestLine = (hunt) => { const b = modeBest(v.bests && v.bests.grounds[hunt], v.size > 1).best; return b && b.xpH > 0 ? t('depth.best_line', { xp: whole(b.xpH) }) : ''; };
  const said = rec.said && !!rec.row;
  prop(box, 'hidden', !v.current && (v.busy || !said));
  if (v.current) {
    text(box.children[0], t('hunts.current'));
    text(box.children[1], huntName(v.current));
    text(box.children[2], '');
  } else if (said) {
    text(box.children[0], t('hunts.tag_right_level'));
    text(box.children[1], rec.row.name);
    text(box.children[2], '');
  }
  const { near, far, past } = foldRows(here, level, v.kept, new Set([rec.row && rec.row.hunt, step && step.hunt]));
  const low = lowRows(past, v.stay), shut = !sc.pastOpen;
  rows(root.querySelector('.hw-hunt-list'), [...near, ...far, ...past.filter((r) => !low.includes(r)), ...(low.length ? [PAST, ...low] : [])], {
    key: (r) => r.hunt,
    build: (r) => element(ctx.doc, r === PAST ? '<li class="hw-hunt-fold" role="presentation"><button type="button" class="hw-fold-go" data-hs-act="past"></button></li>' : plaqueHtml(r)),
    patch: (li, r) => {
      if (r === PAST) { const b = li.firstElementChild; text(b, pastWords(low, !shut)); attr(b, 'aria-expanded', String(!shut)); return; }
      prop(li, 'hidden', r.hunt !== sc.pick && shut && low.includes(r));
      const on = sc.pick === r.hunt, fit = fitWords(r, level), tag = adviceTag(r, rec, step), word = li.querySelector('.hi-fit');
      cls(li, 'is-picked', on);
      cls(li, 'is-sel', on);
      cls(li, 'is-past', !!fit && fit.tone === 'below');
      attr(li, 'aria-selected', String(on));
      /* the list is ONE Tab stop, the picked line, and H puts the focus there (window-focus.js data-hs-first) */
      attr(li, 'tabindex', on ? '0' : '-1');
      attr(li, 'data-hs-first', on);
      text(word, tag || fitSay(fit));
      attr(word, 'data-tone', tag ? 'rec' : fit ? fit.tone : null);
      text(li.querySelector('.hw-hunt-pay'), bestLine(r.hunt));
      prop(li.querySelector('.hi-next'), 'hidden', next !== r.hunt);
      patchParts(li.querySelector('.hw-hunt-tally'), withSeps(heldOn(v.tally, r.hunt).map(tallyLine)));
      rows(li.querySelector('.hw-hunt-events'), rowLines(cs, r.hunt), {
        key: (l) => l.id,
        build: () => element(ctx.doc, '<small class="hw-hunt-event"><b></b></small>'),
        patch: (s, l) => text(s.querySelector('b'), l.words),
      });
    },
  });
  patchParty(root.querySelector('.hi-party'), ctx, list.find((r) => r.hunt === sc.pick) || null);
  patchChart(root, cs, sc, { list, level, next, bests: v.bests });
}

/**
 * THE PARTY STRIP'S FOUR PLACES: [{ key, name, level, staminaMs, cs, look }], a place with nobody in it { key } alone. The seats are the server's party (a hero
 * in no party is the first of four); an own hero's Level, look and Stamina are its own session's, another player's the party's. Pure over the sections.
 */
export function stripSeats(cs, peers) {
  const party = partyMembershipOf(cs), crew = partyOf(cs), people = partyPeopleOf(cs), mates = [cs, ...(Array.isArray(peers) ? peers : []).filter((o) => o && o !== cs)];
  const stamina = (o) => { const s = staminaOf(o); return s ? s.shownMs : null; };
  const own = (o) => { const lv = levelOf(o); return { name: nameOf(o) || t('away.your_hero'), level: lv ? lv.level : null, staminaMs: stamina(o), cs: o, look: null }; };
  const seats = party ? party.seats.map((s) => {
    const o = s.seat === party.me ? cs : mates.find((x) => { const p = partyMembershipOf(x); return !!p && p.id === party.id && p.me === s.seat; });
    if (o) return { key: 's' + s.seat, ...own(o), name: s.name };
    const m = crew ? crew.members.find((x) => x.seat === s.seat) : null, who = people.get(s.seat);
    return { key: 's' + s.seat, name: s.name, level: s.level, staminaMs: m ? m.staminaMs : null, cs: null, look: m ? { outfit: m.outfit, role: m.role, dye: who ? who.dye : null } : null };
  }) : [{ key: 'me', ...own(cs) }];
  for (let i = seats.length; i < PARTY.maxSize; i++) seats.push({ key: 'e' + i });
  return seats;
}

/** "12h", "2h 35m", "45m" (the owner's format, 2026-12-22). Pure. */
export function staminaWords(ms) {
  const all = Math.max(0, Math.floor(ms / 60000)), h = Math.floor(all / 60), m = all % 60;
  return h && m ? t('hunts.hm', { h, m }) : h ? h + 'h' : m + 'm';
}

function patchParty(ul, ctx, r) {
  rows(ul, stripSeats(ctx.character, typeof ctx.peers === 'function' ? ctx.peers() : []), {
    key: (s) => s.key,
    build: (s) => element(ctx.doc, '<li class="hi-seat ik-panel">' + (s.name ? faceHtml() + '<b class="hi-seat-name"></b><small class="hi-fit"></small><span class="hi-seat-lv"></span><span class="hi-seat-st" title="'
      + esc(t('hunts.strip_stamina')) + '"></span>' : '<span class="hi-seat-open">' + esc(t('hunts.strip_open')) + '</span>') + '</li>'),
    patch: (li, s) => {
      cls(li, 'is-open', !s.name);
      if (!s.name) return;
      patchFace(li.querySelector('.hi-face'), ctx, s.cs, s.look);
      text(li.querySelector('.hi-seat-name'), s.name);
      const fit = r ? fitWords(r, s.level) : null, word = li.querySelector('.hi-fit');
      text(word, fitSay(fit));
      attr(word, 'data-tone', fit ? fit.tone : null);
      text(li.querySelector('.hi-seat-lv'), Number.isInteger(s.level) ? t('hunting.level', { level: s.level }) : '');
      text(li.querySelector('.hi-seat-st'), Number.isFinite(s.staminaMs) ? staminaWords(s.staminaMs) : '');
    },
  });
}
/** Build the window into `root` once its code has come. */
export function buildIron(root, v) { markup(root, ironWindowHtml(v)); }
