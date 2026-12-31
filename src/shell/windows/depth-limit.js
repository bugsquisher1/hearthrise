// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/depth-limit.js — THE DEPTH LIMIT, the one thing a player sets for how dangerous a hunt gets (Tyler 2026-12-29: "Yes, on every ground";
// 1929-depth-limit.sql, 3600-one-depth-rule.sql). To Depth SAFE_DEPTH nobody dies, on every hunting ground; past it a hero can.
//
//   LIMIT_PLATES             the three limits a press sets at once; any other by the row's − and +, or its number typed
//   limitSays(n)             what a limit means for the heroes: No Deaths, Death Possible or Higher Death Risk
//   platesHtml(open, line)   the three presses, built once (`open`: each one's button and class, the page's own): the Depth, what a kill there pays (hunt-facts.js ironFacts), and what it means for the heroes
//   limitHtml()              the row, built once: Depth Limit with its two presses and its number, which a player may type, Deepest Held, Last Death
//   patchLimit(det, ctx, o)  { hunt, limit (the one that stands, or null where the server says none), follower, pending } over the server's `danger` section
//   limitNow(d, live)        "Depth Limit 22 this hunt", while the hunt under way froze another one, else ''
//   wantOf(now, saving)      the limit that stands: the one a press is saving, else `now` (danger-sections.js limitOn)
//   limitStep(sc, now, by)    the Depth Limit a press asks for from the one standing (or the one being saved), or null at the end of the scale
//   limitTyped(value)        the Depth Limit a typed number asks for, the nearest one the scale has, or null for no number
//
// Deepest Held (a pull fought there with no fall back) is the lowest among this account's heroes going, Last Death the latest of theirs: both the server's records of the ground. The limit is the
// leader's (the server refuses a follower's), and a hunt keeps the one it started with. Only the player moves it.
// ════════════════════════════════════════════════════════════════════════
import { text, prop, attr } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { DEPTH_LIMIT, FALLEN, SAFE_DEPTH } from '../../data/danger.js';
import { dangerOf, recordsOf } from '../../session/danger-sections.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';

const step = (by, words) => '<button type="button" class="hh-seg" data-hs-act="limit" data-by="' + by + '" aria-label="' + esc(t(words)) + '" title="' + esc(t(words)) + '">' + (by < 0 ? '−' : '+') + '</button>';

export const limitHtml = () => '<div class="hw-limit" hidden><div class="hw-limit-set"><span class="hw-limit-name">' + esc(t('depth.limit')) + '</span><span class="hh-step">'
  + step(-1, 'depth.limit_less') + '<input class="hh-step-val" type="text" inputmode="numeric" autocomplete="off" maxlength="3" data-hs-act="limit-typed" aria-label="' + esc(t('depth.limit')) + '" title="' + esc(t('depth.limit_range', DEPTH_LIMIT)) + '">' + step(1, 'depth.limit_more') + '</span></div>'
  + '<p data-k="best" title="' + esc(t('depth.best_depth_tip')) + '"><span>' + esc(t('depth.best_depth')) + '</span><b></b></p><p data-k="death"><span>' + esc(t('depth.last_death')) + '</span><b></b></p></div>';

/* past the last plate but one the scale runs on in fives, and past Depth 100 in twenty-fives: one Depth more changes little there */
const WARNED = 35, FAR = 100, FIVES = 5, WIDE = 25;
/* the last plate is about as deep as the strongest parties come (19 real parties, 2026-12-29); the row goes on to the end of the scale */
export const LIMIT_PLATES = Object.freeze([SAFE_DEPTH, WARNED, 50]);

/** Can a hero die under this limit (src/core/hunt/danger.js stanceAt)? */
export const deadly = (limit) => Number.isInteger(limit) && limit > SAFE_DEPTH;
export const limitSays = (n) => t(!deadly(n) ? 'depth.no_deaths' : n > WARNED ? 'depth.higher_risk' : 'depth.death_possible');

export const platesHtml = (open, line = 'span') => LIMIT_PLATES.map((n) => open + ' data-hs-act="limit" data-to="' + n + '" aria-pressed="false"><b>' + esc(t('depth.at', { n })) + '</b><' + line + '></' + line + '><' + line + ' class="'
  + (deadly(n) ? 'is-warn' : '') + '">' + esc(limitSays(n)) + '</' + line + '></button>').join('');

export const wantOf = (now, saving) => (saving && saving.limit ? saving.limit : now);

export const limitNow = (d, live) => (d && live && Number.isInteger(live.limit) && live.limit !== d.limit ? t('depth.limit_now', { n: live.limit }) : '');

export const limitStep = (sc, now, by) => {
  const at = wantOf(now, sc.saving), past = (n) => (by > 0 ? at >= n : at > n), n = past(FAR) ? WIDE : past(WARNED) ? FIVES : 1;
  const to = by > 0 ? (Math.floor(at / n) + 1) * n : (Math.ceil(at / n) - 1) * n;
  return to >= DEPTH_LIMIT.min && to <= DEPTH_LIMIT.max ? to : null;
};
export const limitTyped = (value) => (/^\s*\d{1,4}\s*$/.test(value) ? Math.max(DEPTH_LIMIT.min, Math.min(DEPTH_LIMIT.max, Number(value))) : null);

/* the time since, in its largest unit */
const UNITS = [{ by: 10080, words: 'crew.ago_w', from: 20160 }, { by: 1440, words: 'crew.ago_d', from: 1440 }, { by: 60, words: 'crew.ago_h', from: 60 }, { by: 1, words: 'crew.ago_m', from: 0 }];
export function ago(ms) {
  const min = Math.max(1, Math.floor(ms / 60000)), { by, words } = UNITS.find((u) => min >= u.from);
  return t(words, { n: Math.floor(min / by) });
}

export function patchLimit(det, ctx, o) {
  const box = det.querySelector('.hw-limit');
  if (!box) return;
  const cs = ctx.character, d = dangerOf(cs);
  prop(box, 'hidden', !d);
  if (!d) return;
  /* the number is the next hunt's: the one being saved while a press is out, else the server's; a hunt under way that froze another says so on the note (limitNow) */
  const want = o.limit;
  const typed = box.querySelector('.hh-step-val');
  /* a number being typed is the player's until it is done */
  if (box.ownerDocument.activeElement !== typed || typed.disabled) prop(typed, 'value', want === null ? '' : String(want));
  prop(typed, 'disabled', !!o.follower || want === null);
  prop(box.querySelector('.hw-limit-set'), 'hidden', !!o.follower);
  for (const b of box.querySelectorAll('[data-by]')) prop(b, 'disabled', o.follower || o.pending || (Number(b.getAttribute('data-by')) < 0 ? want <= DEPTH_LIMIT.min : want >= DEPTH_LIMIT.max));
  const id = (partyMembershipOf(cs) || {}).id, peers = id && typeof ctx.peers === 'function' ? ctx.peers().filter((p) => p !== cs && (partyMembershipOf(p) || {}).id === id) : [], { best, death } = recordsOf([cs, ...peers], o.hunt);
  /* a record no hunt has set yet is not shown, and neither is any where nobody can die: the page above says how deep the party has been */
  const said = { best: best === null ? '' : String(best), death: death ? t('depth.death_at', { n: death.depth, ago: ago(serverNowOf(cs) - death.at) }) : '' };
  for (const k of ['best', 'death']) { const p = box.querySelector('[data-k="' + k + '"]'); prop(p, 'hidden', !said[k] || !deadly(want)); text(p.querySelector('b'), said[k]); }
  /* the tooltip says both too: a low window has no line for them (hunts-iron.css) */
  attr(box.querySelector('.hw-limit-set'), 'title', [t('depth.limit_tip', { safe: SAFE_DEPTH, drop: FALLEN.limitDrop }), said.best && t('depth.best_depth') + ': ' + said.best, said.death && t('depth.last_death') + ': ' + said.death].filter(Boolean).join('\n'));
}
