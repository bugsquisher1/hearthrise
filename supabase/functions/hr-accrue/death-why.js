// ============================================================================
// supabase/functions/hr-accrue/death-why.js — VERB: "WHY DID WE DIE?" IN CLAUDE'S WORDS, WHEN TWO CAUSES WEIGH ABOUT THE SAME.
//
// The page answers a death by itself (src/core/hunt/why-died.js over hr_death_facts, src/shell/why-died.js) and asks here only when that names TWO
// causes. This works the causes out again from the server's own facts and asks Claude to put exactly those in two sentences. Claude decides nothing.
//
// PAID FOR ONCE. hr_death_ask (2200-death-why.sql) claims the death's one try before anything is sent; hr_death_save keeps the words. The caps, the
// price and the key are ../_shared/claude-call.js's. Off, no key, a cap, an odd answer: { ok: true, lines: null }, and the page keeps its own answer.
//
// WHAT CLAUDE SEES: the sentences below. Numbers and causes only; a hero is {0} to {3}, its seat. No name, no id, no text a player wrote.
// WHAT IT MAY ANSWER: two short lines. checkLines drops an answer with a number or a hero the facts do not have, a link, markup or a wrong length.
//
// PURE ESM behind the injected one-statement `exec` seam. No `?v=`.
// ============================================================================

import { whyDied } from '../../../src/core/hunt/why-died.js';
import { callClaude, spendDoors } from '../_shared/claude-call.js';

export const VERB = 'death_why';
export const FEATURE = 'death_why';
export const MODEL = 'claude-haiku-5-5';
/* thinking included; a good answer is under 200 */
const MAX_TOKENS = 1200;
/* the player is waiting on the button */
const TIMEOUT_MS = 9000;
const LINE = Object.freeze({ min: 12, max: 220 });

export const ASK_SQL = 'select public.hr_death_ask($1::uuid, $2::uuid, $3::text) as r';
export const SAVE_SQL = 'select public.hr_death_save($1::uuid, $2::text, $3::text::jsonb) as r';

const LANGUAGE = Object.freeze({ en: 'American English', 'pt-BR': 'Brazilian Portuguese', 'pl-PL': 'Polish' });

export const SYSTEM = [
  'You help players of an online role-playing game understand why a hero died in a hunt. The game has already worked out what went wrong. You only put it in words.',
  'Write two sentences: "problem" says what went wrong, "next" says what to change next time. Cover both facts, the first one as the main reason.',
  'Sound like a friend who plays the game: short, plain, relaxed, talking to "you". No praise, no comfort, no jokes, no dashes, no semicolons, no exclamation marks.',
  'Use only what the facts say. Never add a cause, a rule, an item, a number or a promise. Do not say the change will work for sure.',
  'Heroes are written as {0}, {1}, {2} and {3}. Copy those marks exactly. Never write any other name, and never guess whether a hero is a man or a woman.',
  'Each sentence has at most 25 words.',
].join('\n');

export const SCHEMA = Object.freeze({ type: 'object', additionalProperties: false, required: ['problem', 'next'],
  properties: { problem: { type: 'string' }, next: { type: 'string' } } });

const RAN = Object.freeze({
  none: (h, what) => `${h} had no ${what} on the action bar. What to change: put ${what} on that action bar.`,
  stock: (h, what) => `${h} ran out of ${what} during the hunt. What to change: load more ${what} for that hero.`,
  gold: (h, what) => `There was not enough gold to keep buying ${what} for ${h}. What to change: leave more gold for it.`,
});
const FACT = Object.freeze({
  no_healing: () => 'Nobody in the party was casting healing spells. What to change: bring a Healer with healing spells on the action bar.',
  no_mana: (c, h) => (RAN[c.why] ? RAN[c.why](h, 'mana drinks') + ` ${h} is the Healer, so the healing stopped when the mana did.`
    : `${h}, the Healer, kept running out of mana and healed too late. What to change: a stronger mana drink or cheaper healing spells.`),
  no_food: (c, h) => (RAN[c.why] || RAN.none)(h, 'food'),
  low_level: (c, h) => `${h} was Level ${c.level}, and this hunting ground starts at Level ${c.need}. What to change: hunt an easier ground until that hero catches up.`,
  no_tank: (c, h) => `Nobody was drawing the monsters away, so they were free to attack ${h}. What to change: bring a Tank with the Challenge spell on the action bar.`,
  low_gear: (c, h) => `${h} wore gear far weaker than this ground asks for. What to change: upgrade that hero's gear first.`,
});

/** The text Claude reads for two causes: facts in plain sentences, and the language. Pure. */
export function promptOf(facts, causes, lang) {
  const dead = facts.seats.find((s) => s.died);
  return [`Write in ${LANGUAGE[lang]}.`, `{${dead.seat}} died, on Bold risk, in a party of ${facts.seats.length}.`,
    ...causes.map((c, i) => `Fact ${i + 1}: ${FACT[c.id](c, `{${c.seat}}`)}`)].join('\n');
}

/** Claude's two lines when they keep to the facts, else null: every hero mark and every number must stand in what it was told. Pure. */
export function checkLines(data, told) {
  const lines = data ? [data.problem, data.next].map((s) => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '')) : [];
  if (lines.length !== 2 || lines.some((s) => s.length < LINE.min || s.length > LINE.max)) return null;
  const facts = told.split('\n').slice(1).join('\n').replace(/^Fact \d: /gm, '');
  const marks = new Set(facts.match(/\{\d\}/g) || []), numbers = new Set(facts.replace(/\{\d\}/g, '').match(/\d+/g) || []);
  for (const s of lines) {
    if ((s.match(/\{[^}]*\}?|\}/g) || []).some((m) => !marks.has(m))) return null;
    const bare = s.replace(/\{\d\}/g, '');
    if ((bare.match(/\d+/g) || []).some((n) => !numbers.has(n)) || /[<>[\]{}|`*_#@\\;—]|https?:|www\.|\.(com|net|org|gg)\b/i.test(bare)) return null;
  }
  return lines;
}

const none = { status: 200, body: { ok: true, verb: VERB, lines: null } };

/**
 * @param exec  one statement as hr_engine   @param user  the VERIFIED subject   @param why  { session, lang } (request.js readWhy)
 * @param fetchImpl,env  claude-call.js's own, for a test
 */
export async function runDeathWhy({ exec, user, why, fetchImpl, env }) {
  if (!why) return { status: 400, body: { ok: false, verb: VERB, error: 'bad_request' } };
  let asked;
  /* before 2200 is applied there is no such function: the page keeps its own answer */
  try { asked = (await exec(ASK_SQL, [user, why.session, why.lang]))[0]?.r; } catch { return none; }
  if (!asked || asked.ok !== true) return none;
  if (!asked.facts) return { status: 200, body: { ok: true, verb: VERB, lines: Array.isArray(asked.lines) ? asked.lines : null } };
  const found = whyDied(asked.facts);
  if (!found || found.causes.length !== 2) return none;
  const input = promptOf(asked.facts, found.causes, why.lang);
  const out = await callClaude({ feature: FEATURE, model: MODEL, system: SYSTEM, input, schema: SCHEMA, maxTokens: MAX_TOKENS, timeoutMs: TIMEOUT_MS, effort: 'low',
    ...spendDoors({ unsafe: exec }), ...(fetchImpl ? { fetchImpl } : {}), ...(env ? { env } : {}) });
  const lines = out.ok ? checkLines(out.data, input) : null;
  if (!lines) return none;
  try { await exec(SAVE_SQL, [asked.facts.session, why.lang, JSON.stringify(lines)]); } catch { /* shown once, not kept */ }
  return { status: 200, body: { ok: true, verb: VERB, lines } };
}
