// ════════════════════════════════════════════════════════════════════════
// src/shell/why-died.js — "WHY DID WE DIE?" ON THE HUNT REPORT (Tyler 2026-12-24): one press, two sentences: what went wrong, what to try next.
//
// Stands on a report whose hunt lost a hero on a Danger ground (a boss room and the Tower tell their own ends), under the deaths. A press reads what the
// death was made of (hr_death_facts, 2200-death-why.sql), src/core/hunt/why-died.js names the cause, and the words are ours (src/data/text/early.js
// why_*). Two causes that weigh about the same may be worded by Claude on the server (hr-accrue death-why.js): waited for a moment, and without an
// answer the words here stand. A server without 2200 has nothing to read: the button leaves for the visit.
// Display only: nothing is spent, sent on or kept, and an answer once read stays on its report until the page goes.
//
//   whyHtml()  the block (built once)   ·   patchWhy(root, cur, cards)  show or hide it   ·   askWhy(ctx, root, repaint)  the press
//   whyLines(facts, name)  the two sentences for the server's facts (pure but for the words)
// ════════════════════════════════════════════════════════════════════════
import '../data/text/late/early.js';
import { whyDied } from '../core/hunt/why-died.js';
import { LANG } from '../data/lang.js';
import { depthOf, onScale } from '../session/danger-sections.js';
import { cls, prop, text } from '../render/paint.js';
import { t } from '../render/player-text.js';
import { abilityName } from './widgets/bits.js';

const WAIT_MS = 10000;
/* a hunt session and language -> { state: 'busy' | 'done' | 'lost', lines } */
const ASKED = new Map();
const keyOf = (session) => session + ':' + LANG();
let absent = false;

export const whyHtml = () => '<div class="hsum-why" hidden><button type="button" class="hh-tool" data-hs-act="why">' + t('early.why_ask') + '</button>'
  + '<p role="status" aria-live="polite" hidden></p></div>';

/* The sentences a cause has: [what went wrong, what to change], by its own text keys. */
function keysOf(c) {
  if (c.id === 'no_mana') return 'mana_' + (c.why === 'ok' ? 'short' : c.why);
  if (c.id === 'no_food') return 'food_' + c.why;
  return c.id;
}
const cap = (s) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** The two sentences for the server's facts. `name(seat)`: a hero's name. The heaviest cause says what went wrong; both say what to change. */
export function whyLines(facts, name) {
  const found = whyDied(facts);
  if (!found) return [t('early.why_unclear'), t('early.why_unclear_do', { risk: t('hunts.stance_steady') })];
  const at = depthOf(facts.hunt, facts.step);
  const vars = (c) => ({ name: name(c.seat), level: c.level, need: c.need, depth: at ? at.depth : '', risk: t('hunts.stance_bold'), safe: t('hunts.stance_steady'), spell: abilityName('challenge') });
  const [a, b] = found.causes, dead = facts.seats.find((s) => s.died).seat;
  const wrong = t('early.why_' + keysOf(a) + (a.id === 'deep' && !at ? '_plain' : ''), Object.assign(vars(a), a.id === 'no_healing' ? { name: name(dead) } : null));
  const change = (c) => t('early.why_' + keysOf(c) + '_do', vars(c));
  return [wrong, cap(b ? t('early.why_then', { first: change(a), second: change(b) }) : change(a) + '.')];
}

/* the session the report's death is read by: the card's own death, else (a mate's) any part of it */
function deathIn(cur, cards) {
  for (const card of cards) for (const part of card.parts || [card]) if (part.report && Array.isArray(part.report.deaths) && part.report.deaths.length) return part.id;
  return cur.report && Array.isArray(cur.report.died) && cur.report.died.length ? cur.id : null;
}

/** Show the block on a report with a death to explain, else hide it. `cards`: the hunt's cards of this account's heroes, the one on show first. */
export function patchWhy(root, cur, cards) {
  const el = root.querySelector('.hsum-why');
  if (!el) return;
  const session = cur && onScale(cur.hunt) && !absent ? deathIn(cur, cards) : null, st = session ? ASKED.get(keyOf(session)) : null, button = el.firstElementChild, said = el.lastElementChild;
  prop(el, 'hidden', !session);
  el.dataset.session = session || '';
  prop(button, 'hidden', !!st && st.state === 'done');
  prop(button, 'disabled', !!st && st.state === 'busy');
  prop(said, 'hidden', !st);
  cls(el, 'is-told', !!st && st.state === 'done');
  text(said, !st ? '' : st.state === 'busy' ? t('early.why_busy') : st.state === 'lost' ? t('early.why_lost') : st.lines.join(' '));
}

/* Claude's lines with the heroes' names in them, when they came in time and fit; else null */
async function worded(ctx, session, name) {
  const late = new Promise((r) => { setTimeout(() => r(null), WAIT_MS); });
  const ans = await Promise.race([ctx.character.edgeIntent('death_why', { why: { session, lang: LANG() } }, true), late]).catch(() => null);
  return ans && ans.ok && ans.body ? filled(ans.body.lines, name) : null;
}
const filled = (lines, name) => (Array.isArray(lines) && lines.length === 2 && lines.every((s) => typeof s === 'string') ? lines.map((s) => cap(s.replace(/\{(\d)\}/g, (_, n) => name(Number(n))))) : null);

/** The press: read the facts, say why. One read a report and language. */
export async function askWhy(ctx, root, repaint) {
  const session = (root.querySelector('.hsum-why') || { dataset: {} }).dataset.session, key = keyOf(session);
  if (!session || (ASKED.has(key) && ASKED.get(key).state !== 'lost')) return;
  ASKED.set(key, { state: 'busy' });
  repaint();
  const ans = await ctx.account.server.rpc('hr_death_facts', { p_session: session, p_lang: LANG() });
  const body = ans && ans.ok && ans.body && ans.body.ok === true ? ans.body : null;
  if (!body) {
    if (ans && ans.status === 404) absent = true;
    ASKED.set(key, ans && ans.body && ans.body.error === 'no_death' ? { state: 'done', lines: whyLines(null, String) } : { state: 'lost' });
    repaint();
    return;
  }
  const facts = body.facts, name = (seat) => (facts.seats.find((s) => s.seat === seat) || {}).name || t('report.fell_hero'), found = whyDied(facts);
  const lines = filled(body.lines, name) || (body.ask === true && found && found.causes.length === 2 ? await worded(ctx, session, name) : null) || whyLines(facts, name);
  ASKED.set(key, { state: 'done', lines });
  repaint();
}
