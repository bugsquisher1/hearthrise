// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-strip.js — THE PARTY UNDER THE HUNTS WINDOW'S MAP (?ui=iron): four places, each hero's face, Level and Stamina.
//
// stripSeats is who they are, for the strip and for whatever else on the page speaks of the party (hunt-facts.js, hunts-iron.js). A card is a press (./hunt-iron-acts.js); this module sends nothing.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, attr, prop, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { shortTime } from '../../render/format.js';
import { fitWords } from '../hunt-list.js';
import { trainsNow } from '../training-words.js';
import { partyOf, staminaOf } from '../../session/hunt-sections.js';
import { openJobOf } from '../../session/trade-sections.js';
import { partyMembershipOf, partyPeopleOf } from '../../session/party-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { PARTY } from '../../data/party.js';
import { faceHtml, patchFace, fitSay } from './hunt-iron-face.js';

/**
 * THE PARTY STRIP'S FOUR PLACES: [{ key, name, level, staminaMs, busy, cs, look }], a place with nobody in it { key } alone. The seats are the server's party (a hero
 * in no party is the first of four); an own hero's Level, look and Stamina are its own session's, another player's the party's. Pure over the sections.
 */
export function stripSeats(cs, peers) {
  const party = partyMembershipOf(cs), crew = partyOf(cs), people = partyPeopleOf(cs), mates = [cs, ...(Array.isArray(peers) ? peers : []).filter((o) => o && o !== cs)];
  const stamina = (o) => { const s = staminaOf(o); return s ? s.shownMs : null; };
  const own = (o) => { const lv = levelOf(o); return { name: nameOf(o) || t('away.your_hero'), level: lv ? lv.level : null, staminaMs: stamina(o), busy: busyHere(o), cs: o, look: null }; };
  const seats = party ? party.seats.map((s) => {
    const o = s.seat === party.me ? cs : mates.find((x) => { const p = partyMembershipOf(x); return !!p && p.id === party.id && p.me === s.seat; });
    if (o) return { key: 's' + s.seat, ...own(o), name: s.name };
    const m = crew ? crew.members.find((x) => x.seat === s.seat) : null, who = people.get(s.seat);
    return { key: 's' + s.seat, name: s.name, level: s.level, staminaMs: m ? m.staminaMs : null, cs: null, look: m ? { outfit: m.outfit, role: m.role, weapon: m.weapon, dye: who ? who.dye : null } : null };
  }) : [{ key: 'me', ...own(cs) }];
  for (let i = seats.length; i < PARTY.maxSize; i++) seats.push({ key: 'e' + i });
  return seats;
}

/** "12h", "2h 35m", "45m" (the owner's format, 2026-12-22). Pure. */
export function staminaWords(ms) {
  return shortTime(Math.max(0, ms));
}

/* "Working", "Training", or '' for a hero that is free. */
function busyHere(cs) {
  if (openJobOf(cs)) return t('work.jobs_working');
  return trainsNow(cs) ? t('training.an_title') : '';
}

/** The strip over the picked ground `r`. The list says how a ground suits the party: a card says its hero's own fit only when the heroes differ. */
export function patchParty(ul, ctx, r) {
  const seats = stripSeats(ctx.character, typeof ctx.peers === 'function' ? ctx.peers() : []), fitOf = (s) => (r && s.name ? fitWords(r, s.level) : null);
  const mixed = new Set(seats.map(fitOf).filter(Boolean).map((f) => f.words)).size > 1;
  rows(ul, seats, {
    key: (s) => s.key,
    build: (s) => element(ctx.doc, '<button type="button" class="hi-seat ik-panel" data-hs-act="seat">' + (s.name ? faceHtml() + '<b class="hi-seat-name"></b><small class="hi-fit"></small><span class="hi-seat-lv"></span><span class="hi-seat-st"><i>' + esc(t('hunts.strip_stamina')) + '</i><b></b></span>' : '<span class="hi-seat-open">' + esc(t('hunts.strip_open')) + '</span>') + '</button>'),
    patch: (li, s) => {
      cls(li, 'is-open', !s.name);
      attr(li, 'data-slot', s.cs ? String(s.cs.slot) : null);   // a press: that own hero's windows, else the Party window (hunt-iron-acts.js)
      if (!s.name) return;
      patchFace(li.querySelector('.hi-face'), ctx, s.cs, s.look);
      text(li.querySelector('.hi-seat-name'), s.name);
      const fit = mixed ? fitOf(s) : null, word = li.querySelector('.hi-fit');
      text(word, fitSay(fit));
      attr(word, 'data-tone', fit ? fit.tone : null);
      text(li.querySelector('.hi-seat-lv'), Number.isInteger(s.level) ? t('hunting.level', { level: s.level }) : '');
      /* an own hero at a job or at the Training Yard says that in its Stamina's place, as its tab does (played 2026-12-23) */
      const st = li.querySelector('.hi-seat-st'), busy = s.busy || '', known = Number.isFinite(s.staminaMs);   // another player's Stamina is not told to this one: no label without its value
      prop(st, 'hidden', !known && !busy);
      text(st.firstElementChild, busy || t('hunts.strip_stamina'));
      attr(st, 'title', busy ? null : t('hud.stamina'));
      text(st.lastElementChild, known && !busy ? staminaWords(s.staminaMs) : '');
    },
  });
}
