// ════════════════════════════════════════════════════════════════════════
// src/shell/hunt-report.js — THE HUNT REPORT ON THE END CARD (GR-66, free to every player; build plan FB-7).
//
// Two blocks on the hunt summary (./windows/hunt-summary.js), each a few plain lines over the server's counters as the card keeps
// them (src/hunt-view/hunt-report.js reportFacts, in the summary's `report`):
//   THE RISK BLOCK   the one word (Safe, Close, Near death), the lowest health with the monster and the blow, the close calls under a
//                    quarter, what ran out and when, and each death with its Level XP, the hunting time that is, and what Blessings
//                    saved.
//   THE RULES BLOCK  each bar slot that fired, how often and its share of the damage or healing; each that never fired and why; and
//                    the change line when the bar changed since the last hunt on this ground.
// THE CAUSE LINE (lane R5, package 9) closes the risk block on a Danger scale ground: where the hunt held and on which Risk, the deepest
// it went, and why it fell back ("Held Depth 12 of 20 on Steady. Fell back once: Bran at 23% to a Brute."), from the server's report
// (`deep`, `falls`, 1057-danger-falls.sql) and the session's end stance; the return card (./windows/away.js) shows the same line.
// Nothing here counts, prices or predicts: the lines say what the server counted.
//   causeLine(d)               the cause line from the report's depth facts, '' off the scale
// THE EARNED LINE (lane/gold-per-hour, Tyler 2026-11-22) follows the cause line on a Danger scale ground, beside the Hunts window's "About N
// gold an hour, before supplies": "Earned 4,800 gold an hour. Supplies used 900 gold an hour.", the server's per-hour counters (the analyzer's
// per_hour.gold, coins and loot, and per_hour.waste, store supplies) as the card stored them; the return card shows the same line.
//   earnedLine(rates, d)       { goldH, wasteH } in words, '' when the server rated no hour; the supplies only when no ledger line says them
// THE LEDGER LINES (19-power-ledger L7) close the risk block on a Danger scale ground, after the earned line, and the return card shows them
// too: "Healing: Mend 41% · Greater Mend 38% · Shelter 21%", "Damage taken: Bran 64% · Ivo 20%", "Supplies/hr at Depth 12: 4,180", the
// server's report counters (the depth facts' `heal`, `took`, `sup`, src/hunt-view/hunt-report.js ledgerFacts).
//   ledgerLines(d)             the ledger's lines (strings), none off the scale or with nothing counted
//
//   riskLines(r, xpH)          the risk block's lines (strings), the word first. Pure but for the words.
//   rulesLines(r, prev)        the rules block's lines, the change line last. Pure but for the words.
//   riskHtml() / rulesHtml()   each block (built once)
//   patchReport(root, doc, cur, prev)  both blocks for the card `cur` (a summary), `prev` the hunt before it on the same ground
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, element } from '../render/paint.js';
import { whole, listWords } from '../render/format.js';
import { t } from '../render/player-text.js';
import { itemName, monsterName, abilityName, skillName } from './widgets/bits.js';
import { ABILITIES, abilitySkill } from '../data/abilities.js';
import { IMBUE_RULES, imbueRuleOf } from '../data/imbue-rules.js';
import { CONSUMABLES } from '../data/consumables.js';
import { spanWords } from './after-hunt.js';
import { ALWAYS_ON } from '../data/roads.js';
import { nameOf, sourceName } from '../render/source-names.js';
import { HUNT_REPORT } from '../data/hunt-report.js';
import { changedSlot } from '../hunt-view/hunt-report.js';
import { deathXp } from '../hunt-view/death-explain.js';
import { STANCE_IDS } from '../session/danger-sections.js';

/* A share in permille as a whole percent; a hero still standing never reads 0% (6 permille is "1%"). */
const pct = (pm) => (pm > 0 ? Math.max(1, Math.floor(pm / 10)) : 0);
/* what a slot uses or a heal came from: a move, a status (a heal over time), a Roads reaction (src/render/source-names.js), else an item */
const what = (uses) => (nameOf(uses) ? sourceName(uses) : itemName(uses));
/** WHAT EACH WORN IMBUEMENT DID, the server's counts [[imbuement, n]] as [its name, "18,420 extra damage"]. */
export const imbueDid = (list) => (list || []).filter(([im]) => imbueRuleOf(im)).map(([im, n]) => [IMBUE_RULES[im].name, t('report.imb_' + imbueRuleOf(im).raises, { count: n, n: whole(n) })]);
/** What each ability a Talent Tree teaches did, off the same counts: [[its name, "1,428,300 damage reflected"]]. */
export const moveDid = (list) => (list || []).filter(([id]) => (ABILITIES[id] ? ABILITIES[id].tree : Object.values(ALWAYS_ON).some((a) => a.id === id))).map(([id, n]) => [abilityName(id), t('report.move_' + id, { count: n, n: whole(n) })]);
export { pct as healthPct, what as usedName };   // the new interface's Details say them too (./windows/report-details.js)
/** The lowest-health words in the house's voice: "from a Rat" for a swing (`swing`, a text key), "from Barn Spider's Venom Spray" for a
    spell (`spell`); `low` { pm, by, blow }, `o` the line's other values. */
export function blowLine(swing, spell, low, o) {
  const v = Object.assign({ pct: pct(low.pm), monster: monsterName(low.by) }, o);
  return low.blow === 'basic' ? t(swing, v) : t(spell, Object.assign(v, { blow: abilityName(low.blow) }));
}

/** The risk block's lines, the word first. `xpH`: the hunt's Level XP an hour (the server's), for a death's hunting time. `who`: on a
    party's card the viewed hero's name, so its own lowest health is named and the falls read as the party's (qa-late-1211 d); else ''. */
export function riskLines(r, xpH, rates, who = '') {
  if (!r) return [];
  /** @type {{ word?: boolean, text: string }[]} */
  const out = [{ word: true, text: t('report.word_' + r.word) }];
  const low = r.low ? { pm: r.low[0], by: r.low[1], blow: r.low[2] } : null;
  out.push({ text: who ? (low ? blowLine('report.low_who', 'report.low_spell_who', low, { name: who }) : t('report.low_none_who', { name: who }))
    : low ? blowLine('report.low', 'report.low_spell', low) : t('report.low_none') });
  /* never "Never under 25% health" beside a party's death (QA pass 14): the deaths are said by name instead */
  const died = Array.isArray(r.died) && r.died.length ? t('report.party_died', { names: listWords(r.died.map((n) => n || t('report.fell_hero'))) }) : '';
  out.push({ text: r.close > 0 ? t('report.close', { count: r.close, n: whole(r.close) }) : died || t('report.close_none') });
  if (died && r.close > 0 && !r.deaths.length) out.push({ text: died });
  for (const [item, ms] of r.dry) out.push({ text: ms >= 0 ? t('report.dry', { item: itemName(item), time: spanWords(ms) }) : t('report.dry_some', { item: itemName(item) }) });
  /* (a purse run out over a reserve of 0 reached no reserve: the card's `floor`, summary-model.js goldOutWords) */
  if (r.ranOut) out.push({ text: r.ranOut === 'gold_out' && rates && rates.floor === 0 ? t('report.ran_gold_gone') : t('report.ran_' + r.ranOut) });
  for (const [xp, saved, blessings, skills = 0] of r.deaths) {
    const hours = Number.isFinite(xpH) && xpH > 0 && xp > 0 ? (xp / xpH) * 3600000 : null;
    out.push({ text: hours !== null ? t('report.death_hours', { xp: deathXp(xp, (skills & 1) > 0), time: spanWords(hours) }) : t('report.death', { xp: deathXp(xp, (skills & 1) > 0) }) });
    if (saved > 0) out.push({ text: t('report.death_saved', { xp: deathXp(saved, (skills & 2) > 0) }) });
    else if (blessings === 0) out.push({ text: t('report.death_unblessed') });
  }
  /* a fact a row (Tyler 2026-12-19: facts strung on dots are a telegram): where it held, the deepest, each fall, the gold and the supplies */
  const cause = causeParts(r.depth, !!who);
  for (const l of cause) out.push({ text: l });
  if (cause.length) for (const l of earnedParts(rates, r.depth)) out.push({ text: l });
  if (cause.length) for (const l of ledgerLines(r.depth)) out.push({ text: l });
  for (const [name, did] of imbueDid(r.imb).concat(moveDid(r.imb))) out.push({ text: t('report.imb_line', { name, did }) });
  return out;
}

/** THE LEDGER LINES (see the header) from the depth facts: healing by source, damage taken by seat (two or more seats), supplies an hour by depth. */
export function ledgerLines(d) {
  if (!d) return [];
  const out = [];
  const list = (parts) => parts.join(', ');
  if (Array.isArray(d.heal) && d.heal.length) out.push(t(Array.isArray(d.took) && d.took.length > 1 ? 'report.ledger_heal_party' : 'report.ledger_heal', { list: list(d.heal.map(([src, pm]) => t('report.ledger_part', { what: what(src), pct: pct(pm) }))) }));
  if (Array.isArray(d.took) && d.took.length > 1) {
    out.push(t('report.ledger_took', { list: list(d.took.map(([name, seat, pm]) => t('report.ledger_part', { what: name || t('report.ledger_seat', { n: seat + 1 }), pct: pct(pm) }))) }));
  }
  for (const [depth, g] of Array.isArray(d.sup) ? d.sup : []) out.push(t('report.ledger_sup', { depth, gold: whole(g) }));
  /* (an attack with a Counter, a line each: what landed on the party and what its Counter met) */
  for (const [id, landed, countered] of Array.isArray(d.attacks) ? d.attacks : []) out.push(t('report.ledger_attack', { attack: what(id), landed: whole(landed), countered: whole(countered) }));
  /* ...and in a party why two heroes of one hunt read two numbers: a kill pays each a share of its OWN Level (xp-share.js depthSplit; QA pass 11 A13) */
  if (Array.isArray(d.took) && d.took.length > 1) out.push(t('report.ledger_xp'));
  return out;
}

/* THE FALL WORDS, [hurt, died] by how many falls; a party's card says the falls are the party's (qa-late-1211 d) */
const FELL = Object.freeze({
  one: ['report.fell_one', 'report.fell_one_died'], many: ['report.fell_many', 'report.fell_many_died'], more: ['report.fell_many_more', 'report.fell_many_more_died'],
  one_party: ['report.fell_one_party', 'report.fell_one_died'], many_party: ['report.fell_many_party', 'report.fell_many_died_party'],
  more_party: ['report.fell_many_more_party', 'report.fell_many_more_died_party'],
});

/** THE CAUSE LINE (lane R5) from the report's depth facts (src/hunt-view/hunt-report.js depthFacts): where the hunt held and on which Risk,
    the deepest it went, and why it fell back: "Held Depth 12 of 20 on Steady. Fell back once: Bran at 23% to a Brute." Depths only, never a
    step. '' off the scale. `party`: a party's card, whose falls are the party's ("Party fell back"). */
export const causeLine = (d, party = false) => sentences(causeParts(d, party));
/* a row's fact as a sentence of a line (the return card's, where the facts share one line) */
const sentences = (parts) => parts.map((s) => (/[.!?…]$/.test(s) ? s : s + '.')).join(' ');
/** The cause line's facts, one a row (the hunt summary's list). [] off the scale. */
export function causeParts(d, party = false) {
  if (!d) return [];
  const parts = [];
  const stance = d.risk && STANCE_IDS.includes(d.risk) ? t('hunts.stance_' + d.risk) : null;
  /* a death settles the Risk one notch safer for that hunt (12-targets 2.4): the Risk it ended on says why it is not the one picked (QA pass 11 A12) */
  if (d.held !== null && stance) parts.push(t(d.deep !== null && d.deep <= d.held ?'report.depth_held_top' : 'report.depth_held', { depth: d.held, of: d.of, stance: d.after && d.risk !== 'bold' ? t('report.stance_after', { stance }) : stance }));
  if (d.deep !== null && (d.held === null || !stance || d.deep > d.held)) parts.push(t('report.depth_deep', { deep: d.deep, of: d.of }));
  if (!d.n || !d.last) parts.push(t(party ? 'report.fell_none_party' : 'report.fell_none'));
  else {
    const [name, pm, monster] = d.last;
    const v = { count: d.n, name: name || t('report.fell_hero'), pct: pct(pm), monster: monster === 'unknown' ? t('report.fell_monster') : monsterName(monster) };
    /* [hurt, died]: a fall at some health, and one where the hero died (pm 0) */
    const keys = FELL[(d.n === 1 ? 'one' : d.n >= HUNT_REPORT.fallsMax ? 'more' : 'many') + (party ? '_party' : '')];
    parts.push(t(keys[pm === 0 ? 1 : 0], v));
  }
  return parts;
}

/** THE EARNED LINE: the server's gold an hour (coins and loot) and its store supplies an hour, in words; '' when it rated no hour. `d`: the
    depth facts the card's ledger reads. When the ledger says the supplies an hour by depth (its `sup`, the depth held now always among them),
    the supplies are said there and only there: one line, one number (QA pass 9: "Supplies/hr: 2,832" beside "Supplies/hr at Depth 2: 2,830"). */
export const earnedLine = (rates, d) => sentences(earnedParts(rates, d));
/** The earned line's facts, one a row: the gold an hour, then the supplies an hour unless the ledger says them by depth. */
export function earnedParts(rates, d) {
  if (!rates || !Number.isFinite(rates.goldH) || rates.goldH < 0) return [];
  const saidByDepth = !!d && Array.isArray(d.sup) && d.sup.length > 0;
  const out = [t('report.earned_only', { gold: whole(rates.goldH) })];
  if (!saidByDepth && Number.isFinite(rates.wasteH) && rates.wasteH >= 0) out.push(t('report.earned', { supplies: whole(rates.wasteH) }));
  return out;
}

/* Why a slot never fired, in words: a move above the hero's skill names the level it waits for. */
const whyWords = (uses, why) => (why === 'unlock' && ABILITIES[uses] ? t('report.why_unlock', { skill: skillName(abilitySkill(ABILITIES[uses])), level: ABILITIES[uses].unlock }) : t('report.why_' + why));

const firedWords = (uses, n, kind, pm) => (kind && pm >= 0
  ? t(kind === 'd' ? 'report.fired_dealt' : 'report.fired_healed', { count: n, n: whole(n), what: what(uses), pct: pct(pm) }) : t('report.fired', { count: n, n: whole(n), what: what(uses) }));
const consumeKind = (id) => (Object.prototype.hasOwnProperty.call(CONSUMABLES, id) ? CONSUMABLES[id].kind : null);

/** A FOOD OR DRINK SLOT COUNTS BY WHAT IT ATE (QA pass 15: "Salted Trout used 499 times" beside Salted Shrimp ×483 and Trout ×16 in Supplies
    used). The server counts a slot's uses by its rule, and the bar it keeps is the bar as last played: a slot whose food changed mid-hunt
    named only its last food for both. The card's supplies used (`supplies` [[item, source, n]], the server's tally) say each food's own
    count, so a consume slot says its own food's, and the foods of its kind no slot names now follow it with theirs. Every food is said
    once: two slots naming one food, or no supplies to read, keep the rule's count. Answers [[uses, n, kind, pm]] a fired slot. */
export function firedByFood(fired, supplies) {
  const used = new Map();
  for (const s of Array.isArray(supplies) ? supplies : []) {
    if (Array.isArray(s) && consumeKind(s[0]) && Number.isSafeInteger(s[2]) && s[2] > 0) used.set(s[0], (used.get(s[0]) || 0) + s[2]);
  }
  const named = fired.map((x) => x[1]).filter(consumeKind);
  if (!used.size || new Set(named).size !== named.length) return fired.map(([, uses, , n, , kind, pm]) => [uses, n, kind, pm]);
  const loose = [...used.keys()].filter((id) => !named.includes(id));
  const out = [];
  for (const [, uses, , n, , kind, pm] of fired) {
    const k = consumeKind(uses);
    if (!k) { out.push([uses, n, kind, pm]); continue; }
    const own = used.get(uses) || 0;
    const more = own < n ? loose.filter((id) => consumeKind(id) === k) : [];
    if (own > 0 || !more.length) out.push([uses, own || n, kind, pm]);
    for (const id of more) { out.push([id, used.get(id), '', -1]); loose.splice(loose.indexOf(id), 1); }
  }
  return out;
}

/** The rules block's lines: slots that fired (bar order), then those that never fired, at most HUNT_REPORT.rulesShown, the change line last.
    `supplies`: the card's supplies used, so a food or drink slot counts each food it ate (firedByFood). */
export function rulesLines(r, prev, supplies = null) {
  if (!r) return [];
  const bar = r.rules.slice().sort((a, b) => a[2] - b[2]);
  const fired = firedByFood(bar.filter((x) => x[3] > 0), supplies).map(([uses, n, kind, pm]) => firedWords(uses, n, kind, pm));
  const never = bar.filter((x) => x[3] === 0).map(([, uses, , , why]) => t('report.never', { what: what(uses), why: whyWords(uses, why) }));
  const out = fired.concat(never).slice(0, HUNT_REPORT.rulesShown).map((s) => ({ text: s }));
  const ch = changedSlot(r, prev);
  if (ch && ch.kind && ch.nowPm >= 0) {
    const o = { n: ch.place + 1, what: what(ch.uses), pct: pct(ch.nowPm), kind: t('report.kind_' + ch.kind) };
    out.push({ text: ch.wasPm >= 0 ? t('report.changed_was', Object.assign(o, { was: pct(ch.wasPm) })) : t('report.changed', o) });
  }
  return out;
}

/** The risk block (built once): its head and lines. */
export function riskHtml() {
  return '<section class="hsum-report-risk"><h4 class="hw-ledger-head">' + t('report.risk_head') + '</h4><ul class="hsum-falls hsum-risk"></ul></section>';
}
/** The rules block (built once). */
export function rulesHtml() {
  return '<section class="hsum-report-rules"><h4 class="hw-ledger-head">' + t('report.rules_head') + '</h4><ul class="hsum-falls hsum-rules"></ul></section>';
}

function lineRows(host, doc, lines) {
  rows(host, lines.map((l, i) => Object.assign({ i }, l)), {
    key: (l) => String(l.i) + (l.word ? 'w' : ''),
    build: (l) => element(doc, l.word ? '<li><b></b></li>' : '<li></li>'),
    patch: (el, l) => text(l.word ? el.querySelector('b') : el, l.text),
  });
}

/** THE CARD'S SCOPE NAME (qa-late-1211 d): the viewed hero's `name` on a party's card, '' on a hero alone's. A party's card is one the
    window's party rows call so (`party`), or one whose own report took damage on two seats or more (the ledger's "Party healing" test
    above), so a live card, which stands no party table, names its scope too. Pure. */
export function partyScopeName(r, name, party = false) {
  return name && (party || (!!r && !!r.depth && Array.isArray(r.depth.took) && r.depth.took.length > 1)) ? name : '';
}

/** Both blocks for the card `cur` (a stored or live summary), `prev` the hunt before it on the same ground (the change line), or null;
    `name` the viewed hero's and `party` the window's party rows standing, for the risk block's scope (partyScopeName). */
export function patchReport(root, doc, cur, prev, name = '', party = false) {
  const r = cur && !cur.train ? cur.report || null : null;
  const risk = riskLines(r, cur ? cur.xpH : null, cur, partyScopeName(r, name, party)), rules = rulesLines(r, prev ? prev.report : null, cur ? cur.supplies : null);
  cls(root.querySelector('.hsum-report-risk .hw-ledger-head'), 'is-on', risk.length > 0);
  lineRows(root.querySelector('.hsum-risk'), doc, risk);
  cls(root.querySelector('.hsum-report-rules .hw-ledger-head'), 'is-on', rules.length > 0);
  lineRows(root.querySelector('.hsum-rules'), doc, rules);
}
