// ════════════════════════════════════════════════════════════════════════
// src/shell/away-party.js — THE WELCOME BACK CARD'S PARTY LINES (02-architecture.md 8b.2 item 5, 8b.4; lane/ux-reveal, lane/ux-first-screen-2).
//
// The return is one card: totals first, the heroes folded under them (windows/away.js). These are the lines that speak for the whole
// party, each read only from what the server said:
//   awayTotalsOf(list)       how many heroes hunted, the Levels they gained, the gold the purse kept, the kills (the away lines' facts,
//                            each a difference of two server answers, ./away-recap.js)
//   storeBillOf(list)        the gold the store took for supplies while the player was away (each line's `paid`, two server answers), and
//                            the hero whose bill is a real share of its coins (at least BILL_SHARE of them); with the totals only (one
//                            hero's block says its own bill under its Gold)
//   awayTalentOf(list, heroOf) ONE Talent line for the party, never one a hero: the heroes whose Spend as suggested placed the Levels they
//                            gained, and the points still to spend (each hero's `talents` section: its points and spent, the server's)
// Pure. Nothing here counts a number the server did not say.
// ════════════════════════════════════════════════════════════════════════
import { whole, gold } from '../render/format.js';
import { t } from '../render/player-text.js';
import { talentsSectionOf } from '../session/talent-sections.js';

/* A hero's store bill is worth naming once it is a tenth of the coins it looted (8b.3 step 10: it picked the one hero whose bill was 30,069 of 102,161). */
export const BILL_SHARE = 0.1;

/* The away lines of hunts the card tells (not a town job's, not the night after a hunt that ended itself). */
const huntsOf = (list) => (list || []).filter((a) => a && !a.work && a.facts && a.facts.idle !== true);

/**
 * THE WELCOME BACK TOTALS (lane/ux-reveal): one line for the whole party, what the server did while the player was away: the Levels gained,
 * the gold the purse kept and the kills. Only when two or more heroes hunted (one hero's block already is the total); '' otherwise.
 */
export function awayTotalsOf(list) {
  const facts = huntsOf(list).map((a) => a.facts).filter((f) => Number.isSafeInteger(f.kills) && f.kills > 0);
  if (facts.length < 2) return '';
  const levels = facts.reduce((n, f) => n + (Number.isSafeInteger(f.lvFrom) && Number.isSafeInteger(f.lvTo) ? Math.max(0, f.lvTo - f.lvFrom) : 0), 0);
  const net = facts.reduce((n, f) => n + (Number.isSafeInteger(f.gold) ? f.gold : 0), 0);
  const kills = facts.reduce((n, f) => n + f.kills, 0);
  return [t('away.card_totals', { heroes: facts.length }),
    levels > 0 ? t('away.card_totals_levels', { count: levels }) : '',
    net !== 0 ? t('away.card_totals_gold', { gold: (net < 0 ? '−' : '+') + gold(Math.abs(net)) }) : '',
    t('away.card_totals_kills', { count: kills, n: whole(kills) })].filter(Boolean).join(' · ');
}

/**
 * THE STORE BILL ROW: the gold the store took for food, drink, runes and shot while the player was away, summed over the heroes whose line
 * says it (`paid`, two server answers; a line from a stamp that kept no store spend says nothing). The hero with the largest bill is named
 * when that bill is at least BILL_SHARE of its coins. '' when nothing was bought.
 */
export function storeBillOf(list) {
  /* one hero's block already says its bill under its Gold ("102,491 gp in coins, 19,061 gp on supplies"): the row is the party's, with the totals */
  if (!awayTotalsOf(list)) return '';
  const told = huntsOf(list).filter((a) => Number.isSafeInteger(a.facts.paid) && a.facts.paid > 0);
  const total = told.reduce((n, a) => n + a.facts.paid, 0);
  if (!total) return '';
  const top = told.reduce((b, a) => (!b || a.facts.paid > b.facts.paid ? a : b), null);
  const share = told.length > 1 && top.facts.name && Number.isSafeInteger(top.facts.looted) && top.facts.paid >= BILL_SHARE * top.facts.looted;
  return t('away.card_bill', { gold: gold(total) }) + (share ? ' · ' + t('away.card_bill_most', { name: top.facts.name, gold: gold(top.facts.paid) }) : '');
}

/**
 * ONE TALENT LINE FOR THE PARTY (8b.4: "A party Level gives one Talent line for the party, not one toast a hero"). `heroOf(a)` answers the
 * line's hero (its CharacterSession). Two parts, each shown only when true: the heroes whose standing rule (Spend as suggested) was on while
 * they gained Levels, and the points still to spend over the heroes (points less spent, the server's). Answers { text, slot } (slot: the
 * first hero it names, whose Talents the press opens) or null.
 */
export function awayTalentOf(list, heroOf) {
  const auto = [], left = [];
  for (const a of huntsOf(list)) {
    const cs = heroOf(a), tl = cs && typeof cs.read === 'function' ? talentsSectionOf(cs.read('talents')) : null;
    if (!tl) continue;
    const gained = Number.isSafeInteger(a.facts.lvFrom) && Number.isSafeInteger(a.facts.lvTo) && a.facts.lvTo > a.facts.lvFrom;
    if (gained && tl.auto) auto.push(a);
    if (tl.points > tl.spent) left.push({ a, n: tl.points - tl.spent });
  }
  if (!auto.length && !left.length) return null;
  const points = left.reduce((n, x) => n + x.n, 0);
  const parts = [auto.length ? (auto.length === 1 && auto[0].facts.name ? t('away.card_talent_auto_one', { name: auto[0].facts.name }) : t('away.card_talent_auto', { count: auto.length })) : '',
    points ? t('away.card_talent_left', { count: points, n: whole(points) }) : ''].filter(Boolean);
  return { text: t('away.card_talent', { what: parts.join(' · ') }), slot: (left.length ? left[0].a : auto[0]).slot };
}
