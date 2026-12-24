// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-elsewhere.js — YOUR HEROES WHO ARE NOT IN THIS HUNT, UNDER ?ui=iron (four-hero review 2026-12-24: a hunt puts the hero strip
// away, so a hero left at a job was nowhere on the screen).
//
//   elsewhereHtml()                 the list's place in the panel's skeleton, under Your Heroes (iron-fallen.js fallenHtml)
//   elsewhereOf(ctx, fallen)        this account's heroes with no seat in the party on screen, one this tab has not open too (`shut`: the roster's words, no
//                                   face), the slain ones left to their own cards: [{ slot, cs, shut }] by slot; [] out of a hunt. Pure
//   patchElsewhere(el, ctx, fallen) one short card a hero: what it does and a job's time left; a press shows that hero (iron-party.js actHero)
// Every fact is the server's.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/roster.js';
import { rows, text, attr, prop, element } from '../../render/paint.js';
import { shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { heroSprite, heroDye } from '../../session/hero-look.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { openJobOf } from '../../session/trade-sections.js';
import { partyMembershipOf, partyPeopleOf } from '../../session/party-sections.js';
import { summaryOf } from '../command-model.js';
import { levelOf } from '../../session/character-sections.js';
import { FACE, paintBust, sizeName } from './iron-party.js';

export const elsewhereHtml = () => '<ul class="hp-fallen is-cards hp-else" hidden></ul>';

export function elsewhereOf(ctx, fallen) {
  const h = huntOf(ctx.character), mine = partyMembershipOf(ctx.character);
  if (!h || h.ended || !ctx.account) return [];
  const seated = new Set([...partyPeopleOf(ctx.character).values()].filter((p) => p.id === ctx.account.userId).map((p) => p.slot));
  const open = ctx.account.characters().filter((cs) => cs.slot !== ctx.character.slot && cs.status !== 'closed' && !!cs.record && !(mine && (partyMembershipOf(cs) || {}).id === mine.id));
  const shut = typeof ctx.account.notOpen === 'function' ? ctx.account.notOpen() : [];
  return [...open.map((cs) => ({ slot: cs.slot, cs, shut: null })), ...shut.filter((h) => !seated.has(h.slot)).map((h) => ({ slot: h.slot, cs: null, shut: h }))]
    .filter((x) => !fallen.some((f) => f.slot === x.slot)).sort((a, b) => a.slot - b.slot);
}

/* a job's time left by the freshest server clock: a hero off screen heard the time only at its last answer (characters-iron.js clockOf) */
function leftOfJob(cs, ctx) {
  const job = openJobOf(cs), now = Math.max(...[cs, ctx.character].map(serverNowOf).filter(Number.isFinite));
  return job && !job.due && Number.isFinite(job.endsAt) && Number.isFinite(now) ? shortTime(Math.max(0, job.endsAt - now)) : '';
}

const cardHtml = () => '<li class="hp-m hp-fell is-card is-own ik-panel" data-hs-act="hero">'
  + '<button type="button" class="hp-portrait" data-app="open-hero"><canvas width="' + FACE + '" height="' + FACE + '" aria-hidden="true"></canvas><span class="hp-lv"></span></button>'
  + '<div class="hp-main"><div class="hp-line"><b class="hp-name"></b><span class="hp-state"></span></div><p class="hp-fell-now"></p></div></li>';

/* the roster writes an activity in the middle of a line ("Level 22, working: Mine Copper Ore"); here it starts one */
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function patchElsewhere(el, ctx, fallen) {
  const list = elsewhereOf(ctx, fallen), ul = el.querySelector('.hp-else');
  prop(ul, 'hidden', !list.length);
  prop(el.querySelector('.hp-your'), 'hidden', !list.length && !fallen.length);
  rows(ul, list, { key: (x) => x.slot, build: () => element(ctx.doc, cardHtml()), patch: (li, x) => {
    const sum = x.cs ? summaryOf(x.cs) : null, lv = x.cs ? levelOf(x.cs) : null, left = x.cs ? leftOfJob(x.cs, ctx) : '';
    const face = li.querySelector('.hp-portrait'), name = li.querySelector('.hp-name'), state = li.querySelector('.hp-state');
    const level = lv ? lv.level : x.shut && x.shut.level, called = sum ? sum.name : x.shut.name || t('heroes.strip_no_name', { number: x.slot + 1 });
    if (x.cs) paintBust(ctx.doc, face.firstElementChild, heroSprite(x.cs), heroDye(x.cs));
    text(li.querySelector('.hp-lv'), level ? String(level) : '');
    text(name, called); sizeName(name, called);
    attr(face, 'data-slot', String(x.slot));
    attr(face, 'aria-label', t('party.show_hero', { name: called }));
    text(state, left);
    attr(state, 'title', left ? t('roster.job_left', { left }) : null);
    text(li.querySelector('.hp-fell-now'), sum ? (sum.doing.kind === 'idle' ? t('roster.in_town') : sum.doing.text) : capital(x.shut.doing || ''));
  } });
}
