// ════════════════════════════════════════════════════════════════════════
// src/data/honor-roll.js — THE ROLL OF HONOR'S BOARDS (game-designer, 2026-10-31).
//
// One row per board the window offers, in the order its picker lists them. A
// board is a server board id (hr_lb_boards(), 2027-02-12-leaderboard-heroes.sql)
// plus the words around it; adding a skill board is one row here, nothing else.
//   id      the server's board id ('level', 'total_level', 'skill:<skill id>')
//   group   the picker's heading the board sits under
//   label   the board's name; a skill row takes its name from SKILLS_DEF
//   reads   what the value means: 'level' (Level N, by XP), 'total' (Total level N), 'gold' (N gp)
//   accounts  true: one row per ACCOUNT, shown as its lead hero (Gold Given, and the trades: a trade's Level is the account's)
//   glyph   a window.HR_GLYPHS key for the board's heading
//   why     one line: where the number comes from (a skill's is SKILL_GUIDE's `where`)
//   empty   the board with no hero on it yet: an honest line that invites the first
//   join    the viewed hero is not on it yet: how to get on
//
// THE PURPOSE TEST, PER BOARD (DESIGN_STANDARDS §4; CLAUDE.md §10):
//   Level        the main climb: who has fought furthest. Decision: push to the next
//                ground or stay where kills are safe. Plugs into hunts.
//   Total level  breadth: rewards the semi-idle side (gathering and crafting between
//                hunts). Decision: which skill to raise next. Plugs into every skill.
//   a skill      each weapon style and each trade has its own climb; an
//                empty board is a first place anyone can take this week. Decision:
//                which style or trade to make yours. Plugs into that skill's source.
// CUT OR HIDDEN (each with its reason, so nobody re-adds one by habit):
//   wealth       cut on the server: the purse is the ACCOUNT's (one purse, many heroes),
//                it rewards hoarding against the game's gold sinks, and gold is the one
//                ranked value another account can hand you.
//   clan_power   cut on the server: clans have no client in the rebuild.
//   renown, bosses   no server source (hr_lb_unsourced): never offered.
//   stonemason, bountyHunter   no such skill in the catalogue: nobody can rank.
// THE TRADES (Tyler 2026-12-19: "no high scores for gathering/crafting?"; 1357-trade-boards.sql): they left with the old skills (the bench cut) and
//   are back as boards of accounts, off company_trade_xp: one a trade that ships, and their Levels added together.
// GOLD GIVEN (Tyler 2026-11-04; 2027-02-27-gold-given.sql) answers the wealth board's three cuts: it reads a counter, never the purse; it only rises as gold
//   leaves the game; and it counts only sinks with a daily cap, carries no prize and resets monthly. It ranks accounts, each shown as its lead hero.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════
import { SKILLS_DEF } from './skills.js';
import { SKILL_GUIDE } from './skill-guide.js';
import { TRADES } from './trades.js';

/* A skill board: its name from SKILLS_DEF, where it is trained from SKILL_GUIDE (one wording, the Skills window's). */
const trained = (board, group, id, name, accounts, how) => Object.freeze({
  id: board + ':' + id, group, label: name, reads: 'level', accounts, glyph: SKILL_GUIDE[id].glyph,
  why: SKILL_GUIDE[id].where,
  empty: 'No ' + name + ' entries yet',
  join: 'Train ' + name + ' to earn a place: ' + how,
});
const skill = (id, group) => trained('skill', group, id, SKILLS_DEF[id].name, false, SKILL_GUIDE[id].where.charAt(0).toLowerCase() + SKILL_GUIDE[id].where.slice(1));
/* The trades of one stage that ship, in TRADES' order: a new trade row brings its board (the server's list is hr_lb_trades()). */
const trades = (stage, group) => Object.keys(TRADES).filter((id) => TRADES[id].ships === 'v030' && TRADES[id].stage === stage)
  .map((id) => trained('trade', group, id, TRADES[id].name, true, SKILL_GUIDE[id].where));   // a job's name keeps its capital: "Cook and Press jobs"

export const HONOR_BOARDS = Object.freeze([
  Object.freeze({ id: 'level', group: 'Hunting', label: 'Level', reads: 'level', glyph: 'uiSkull',
    why: 'Level comes from the creatures a hero defeats in hunts.',
    empty: 'No entries yet',
    join: 'Defeat creatures in a hunt to earn Level and a place here.' }),
  Object.freeze({ id: 'total_level', group: 'Hunting', label: 'Total level', reads: 'total', glyph: 'uiStar',
    why: 'Every skill level a hero has, added together.',
    empty: 'No hero is on this board yet.',
    join: 'Every skill level counts toward this board.' }),
  skill('melee', 'Fighting'),
  skill('ranged', 'Fighting'),
  skill('magic', 'Fighting'),
  skill('defense', 'Fighting'),
  /* (the Inner Flame board left with the old skill, lane/cloud-retire-flame-skill 2026-12-05: the flame is the company's, its Level
     no hero's skill) */
  ...trades('gather', 'Gathering'),
  ...trades('make', 'Crafting'),
  Object.freeze({ id: 'trade_total', group: 'Town', label: 'Total trade level', reads: 'total', accounts: true, glyph: 'uiHammer',
    why: 'Every gathering and crafting Level an account has, added together.',
    empty: 'No entries yet',
    join: 'Finish a job in the Work window to earn a place.' }),
  Object.freeze({ id: 'gold_given', group: 'Town', label: 'Gold Given', reads: 'gold', accounts: true, glyph: 'uiCoinStack',
    why: 'Gold given to Havora this UTC month, resets on the 1st',
    empty: 'No gifts this month yet',
    join: 'Give gold to Havora: Works, powders, rounds, Crier' }),
]);

/** The row for a board id, or null. */
export function honorBoard(id) { return HONOR_BOARDS.find((b) => b.id === id) || null; }

/** The headings in picker order, each with its boards. */
export function honorGroups() {
  const out = [];
  for (const b of HONOR_BOARDS) {
    let g = out.find((x) => x.group === b.group);
    if (!g) { g = { group: b.group, boards: [] }; out.push(g); }
    g.boards.push(b);
  }
  return out;
}

/** How many rows the window asks for: the top of a roll (the server clamps to 100). */
export const HONOR_TOP = 25;
