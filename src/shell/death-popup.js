// ════════════════════════════════════════════════════════════════════════
// src/shell/death-popup.js — THE DEATH POPUP: WHEN IT OPENS, AND WHAT IT SAYS.
//
// Tyler 2026-10-19: a death opens a centred popup (the `death` modal row,
// src/data/shell-windows.js; windows/death.js draws it), not a side alert.
// Every fact is the server's: the death row (`death_log`, hr_death_log_view):
// the ground, the killer, the XP the settle debited and the XP a Blessing kept
// (2026-11-07-death-popup-blessing.sql), the Level it took and how many Blessings
// it used (2027-03-25-death-share.sql); "what happened" is the hunt summary's
// death explanation (summary-recorder.js), made from the server's own events
// while the hunt was watched. Nothing is counted or priced in the browser, and
// a number the server did not send is never shown.
//
// WHEN: the character's hunt section says it ended `died`, and the newest death
// row is that session's. Once dismissed (OK, Hunt summary or the close) the
// session's id `died:<session>` is in the residue's `alerts.seen` (display
// state), so a reload or another device never shows the same death twice; the
// alert centre (alerts.js) reads the same id, so a seen death never comes back
// as a side line. A party member's death stays an alert line.
// ════════════════════════════════════════════════════════════════════════
import { ALERTS_SEEN_MAX } from '../session/residue.js';
import { huntOf, partyOf, settingsOf } from '../session/hunt-sections.js';
import { deathLogOf, levelOf } from '../session/character-sections.js';
import { nameOf, blessingsOf } from '../session/item-sections.js';
import { partyMembershipOf } from '../session/party-sections.js';
import { HUNT_INDEX } from '../data/hunts.js';
import { roomOfHunt } from '../data/boss-halls.js';
import { MONSTERS } from '../data/monsters.js';
import { SKILLS_DEF } from '../data/skills.js';
import { whole } from '../render/format.js';
import { summariesOf } from '../hunt-view/summary-recorder.js';
import { deathXp, anySkill } from '../hunt-view/death-explain.js';
import { diedWords, nowWords, fallenOf } from './fallen.js';
import { uiIron } from '../render/ui-skin.js';
import { t } from '../render/player-text.js';
import { returnOf } from './return-report.js';
import { fallHoldLeft } from '../session/fall-hold.js';
import { joinWords } from '../data/lang.js';

export const seenOf = (cs) => {
  const r = cs && cs.record && cs.record.residue && cs.record.residue.alerts;
  return r && typeof r === 'object' ? r : {};
};
/** The dismissal id of a death: its hunt session's (the alert centre reads the same one). */
const deathSeenId = (session) => 'died:' + session;
/* ", and they're free until Level 30" while the server's Blessings are free for this hero (board 2026-10-25 #9: the
   popup never said so, and the player walked back into the same death unblessed), else nothing. */
function freeWords(cs) {
  const b = blessingsOf(cs), lv = levelOf(cs);
  return b && Number.isInteger(b.freeUntil) && lv && lv.level < b.freeUntil ? t('death.free_until', { level: b.freeUntil }) : '';
}

/** Does this hero hold fewer Blessings than the server offers? (the popup's Blessings button) Null when unknown. */
export function blessingsMissing(cs) {
  const b = blessingsOf(cs);
  return b && b.tiers.length ? b.tiers.some((tier) => !tier.held) : null;
}
/* Dismissed on this page: an envelope that lands before the residue put cannot bring one back. */
const DISMISSED = new WeakMap();
const dismissedOf = (cs) => { let s = DISMISSED.get(cs); if (!s) { s = new Set(); DISMISSED.set(cs, s); } return s; };

/** Has this character's death in `session` been dismissed (this page, or the residue)? */
export function deathSeen(cs, session) {
  const seen = seenOf(cs).seen;
  return dismissedOf(cs).has(session) || (Array.isArray(seen) && seen.includes(deathSeenId(session)));
}

/** The death the popup shows for this character now, as { session, row }, or null. */
export function deathPopupOf(cs) {
  const h = huntOf(cs);
  if (!h || !h.ended || h.endReason !== 'died' || deathSeen(cs, h.sessionId)) return null;
  const log = deathLogOf(cs);
  const row = log && log[0];
  /* The newest row must be THIS hunt's death: every row names its session (hr_death_log_view). A run ground's end (the Tower spits you out,
     the Catacombs carry you up; it costs nothing) has no row: deathLogOf drops it at the parse, the one place that says so for every surface. */
  if (!row || row.session !== h.sessionId) return null;
  return { session: h.sessionId, row };
}

/** WHOSE DEATH THE CARD IS FOR: the hero on screen, else (?ui=iron) another own hero of the party on screen that fell while it hunts on, whose
    death no card told yet. { cs, session, row }, or null. */
export function deathSubject(ctx) {
  const told = ctx.wm && TELLS.get(ctx.wm);
  return told && ctx.wm.isOpen('death') ? told : untold(ctx);
}
/* THE DEATH AN OPEN CARD TELLS stays on it whatever its party does next (the window manager -> { cs, session, row }): asked again each pass, the card of
   another hero read "No death to show" once the party left its hunt (next-copy review 2026-12-23 H55) */
const TELLS = new WeakMap();
function untold(ctx) {
  const cs = ctx.character, own = deathPopupOf(cs);
  if (own) return Object.assign({ cs }, own);
  const mine = huntOf(cs);
  if (!ctx.doc || !uiIron(ctx.doc) || !ctx.account || !mine || mine.ended) return null;   // back in town the Hunt Report tells the hunt, and the hero's own screen its death
  for (const f of fallenOf(ctx.account, cs)) { const d = f.cs === cs ? null : deathPopupOf(f.cs); if (d) return Object.assign({ cs: f.cs }, d); }
  return null;
}

/** Mark one event id as seen in the residue's `alerts.seen` (display state only); sent at once, so a reload never shows it again. */
export function markSeen(cs, key) {
  const r = seenOf(cs);
  const seen = Array.isArray(r.seen) ? r.seen : [];
  if (seen.includes(key)) return;
  const ok = cs.setResidue('alerts', { off: Array.isArray(r.off) ? r.off : [], seen: seen.concat(key).slice(-ALERTS_SEEN_MAX) });
  if (ok && typeof cs.flushResidue === 'function') cs.flushResidue().catch(() => {});
}
/** Mark one death as seen (display state only); sent at once, so a reload right after OK never shows it again. */
function dismissDeath(cs, session) {
  dismissedOf(cs).add(session);
  markSeen(cs, deathSeenId(session));
}

/* An ended hunt's Needs you row (it ran out: gold reserve, food, ammo, runes; or it came near death) is read once, like a death (QA pass 7:
   the reserve row came back on the next return, and "Sol near death" still sat there a day later). The ids live in `alerts.seen`. */
const endId = (session) => 'endread:' + session;
const END_READ = new WeakMap();
/** Has this character's ended hunt `session` been read on an away card (this page, or the residue)? */
export function endRead(cs, session) {
  const seen = seenOf(cs).seen;
  const page = END_READ.get(cs);
  return (!!page && page.has(session)) || (Array.isArray(seen) && seen.includes(endId(session)));
}
/** The away card was read (closed): this hero's last death, or its last other end, is seen, so their Needs you rows do not nag on every
    return (QA pass 6: 27 h later; QA pass 7: the reserve row came back). */
export function seeLastDeath(cs) {
  const h = huntOf(cs);
  if (!h || !h.ended || !h.sessionId) return;
  if (h.endReason === 'died' && !deathSeen(cs, h.sessionId)) dismissDeath(cs, h.sessionId);
  if (h.endReason !== 'died' && !endRead(cs, h.sessionId)) {
    let page = END_READ.get(cs); if (!page) { page = new Set(); END_READ.set(cs, page); } page.add(h.sessionId);
    markSeen(cs, endId(h.sessionId));
  }
}

/** The Levels behind the "why" as facts: { at, need, boss }, the Level the hero died at and the ground's (or its boss's), or null. */
export function deathLevels(cs, d) {
  const g = gapOf(cs, d);
  return g ? { at: g.at, need: g.at + g.gap, boss: !!g.room } : null;
}

/* WHY, SO A DEATH TEACHES (Tyler 2026-11-04: dying is the price of a big risk, and the monsters are simply stronger): how far under this ground the hero stood, then what would have helped.
   The Level is the server's: the death row's `levelFrom`, the Level the hero died at (a death can take a Level since Tyler 2026-11-09, so
   the hero's Level now may be lower), else the hero's own Level on a row from before the server named it. A row from an older hunt,
   opened by the key, may have been outgrown and says nothing. */
function gapOf(cs, d) {
  const h = huntOf(cs), lv = levelOf(cs);
  const band = d.row.hunt && HUNT_INDEX[d.row.hunt] && HUNT_INDEX[d.row.hunt].band;
  const at = d.row.levelFrom !== null && d.row.levelFrom !== undefined ? d.row.levelFrom : lv ? lv.level : null;
  if (!band || at === null || !h || h.sessionId !== d.session) return null;
  /* A BOSS ROOM IS HIS FIGHT (QA audit 2026-11-18 N4: a Level 5 hero killed by the Level 25 Rat King read "3 Levels under this ground",
     the room's band floor): the gap is to the boss's own Level, the catalogue row the engine fights with. */
  const room = roomOfHunt(d.row.hunt);
  const boss = room && MONSTERS[room.monster];
  return { at, room, gap: (boss && Number.isInteger(boss.level) ? boss.level : band[0]) - at };
}

function whyWords(cs, d) {
  const g = gapOf(cs, d);
  if (!g) return '';
  const { room, gap } = g;
  /* a boss room never tells a party that HAS a healer to bring one (the v0.2.132 re-play: four with a Healer read it): it says heal sooner */
  if (gap <= 0) return t(!room ? 'death.why_in_range' : hasHealer(cs) ? 'death.why_in_room_healed' : 'death.why_in_room');
  return room ? t('death.why_under_boss', { count: gap, boss: room.boss }) : t('death.why_under', { count: gap });
}

/** THE WAY ON, the popup's press to Hunts, or '': "Change ground" when the death's own why is the Levels under it (its party's way back
    comes first: windows/death.js, fallen.js wayBackOf). Pure. */
export function deathWayWords(cs, d) {
  const g = gapOf(cs, d);
  return g && g.gap > 0 ? t('death.change_ground') : '';
}

/* Did this hero's party (or the hero) fight with a Healer? The server's party section, else the hero's own role. */
const hasHealer = (cs) => ((partyOf(cs) || {}).members || []).some((m) => m.role === 'healer') || (settingsOf(cs) || {}).role === 'healer';

const afterLead = (s, lead) => (s.startsWith(lead) ? s.slice(lead.length) : s);
const xpName = (k) => (k === 'level' ? t('shell.level') : (SKILLS_DEF[k] && SKILLS_DEF[k].name) || k);
/* "1,200 Level XP, 40 Melee XP and 12 Defense XP", Level first. */
const xpWords = (m) => {
  const parts = Object.keys(m).sort((a, b) => (a === 'level' ? -1 : b === 'level' ? 1 : a < b ? -1 : 1)).map((k) => t('shell.n_skill_xp', { n: whole(m[k]), skill: xpName(k) }));
  return joinWords(parts);
};

/* "Your Blessing kept 300 Level XP, and is now used up." / "Your 3 Blessings kept ..., and are now used up.", the count the server's
   (the row's `blessings`, the tiers the death used); one when it did not say. */
function savedWords(row, xp = xpWords(row.saved)) {
  const n = Number.isSafeInteger(row.blessings) && row.blessings > 1 ? row.blessings : 1;
  return Object.keys(row.saved).length ? t('death.blessing_kept', { count: n, xp }) : t('death.blessing_used', { count: n });
}

/** THIS DEATH'S BLESSING AS ONE LABEL, from its server row alone (QA pass 11 B: "Ulla died · Death cost 135,906 Level XP · No Blessing active"
    for a death whose popup said its Blessing saved 135,905): the Level XP it kept, that none was held, or '' when the server did not say (no
    row, a row past the ledger's 30 days). What the hero holds NOW is the press's business (blessingsMissing), never this label's. Pure. */
export function deathBlessingWords(row) {
  if (!row || row.saved === undefined) return '';
  if (row.saved === null) return row.blessings > 0 ? t('death.blessing_used', { count: row.blessings }) : t('report.death_unblessed');
  return savedWords(Object.assign({}, row, { saved: row.saved.level > 0 ? { level: row.saved.level } : {} }), deathXp(row.saved.level, anySkill(row.saved)));
}

/**
 * The popup's words for one character's death (pure; every number is the server's row).
 * `bless`: the press to the Shop's Services tab. "Bless again" when this death used Blessings up (the row's saving or its count, both its
 * ledger row's), so it never reads as if the hero had none (full-game audit 2026-11-18 A3: all three fired and saved 26,130 XP, and the
 * next 12 h ran unblessed with nothing said).
 * @returns {{title: string, what: string, why: string, lost: string, level: string, saved: string, town: string, bless: string}}
 */
export function deathWords(cs, d) {
  const who = nameOf(cs) || t('away.your_hero');
  const row = d.row;
  const used = (!!row.saved && typeof row.saved === 'object') || (Number.isSafeInteger(row.blessings) && row.blessings > 0);
  const story = summariesOf(cs).find((s) => s.id === d.session);
  return {
    title: diedWords(who, row.hunt, row.monster),
    /* the title already says who died: the story starts at its first blow (death-explain.js leads with "<name> died.") */
    what: story && story.deaths.length ? afterLead(story.deaths[0], t('battle.died', { name: who }) + '. ') : '',
    why: whyWords(cs, d),
    /* xp null: the server has not priced it (an older row); say nothing rather than guess. */
    lost: Object.keys(row.xpLost).length ? t('death.lost', { xp: xpWords(row.xpLost) }) : row.xp === null ? '' : t('death.lost_none'),
    /* A death can take a Level (Tyler 2026-11-09): said only when the server's row shows the Level fell. */
    level: Number.isInteger(row.levelFrom) && Number.isInteger(row.levelTo) && row.levelTo < row.levelFrom
      ? t('death.level_dropped', { from: row.levelFrom, to: row.levelTo }) : '',
    /* undefined: the server did not say whether a Blessing was used, so nothing is said about one. */
    saved: row.saved === undefined ? ''
      : row.saved === null ? t('death.no_blessing', { free: freeWords(cs) })
      : savedWords(row),
    town: nowWords(cs),
    bless: t(used ? 'death.bless_again' : 'death.bless'),
  };
}

/* the hunt's report is being read: open, or under a window opened from it */
const reading = (wm) => wm.isOpen('hunt-summary') || wm.comesBack('hunt-summary');

/**
 * Open the popup on this shell when its character dies (on mount too: a death
 * while away shows on return), and record the dismissal however it closes.
 * Returns the unsubscribe.
 */
export function followDeaths(ctx) {
  const cs = ctx.character;
  if (!cs || typeof cs.subscribe !== 'function') return () => {};
  let showing = null, timer = 0, held = false;   // { cs, session }: the hero and the hunt the card this follower opened tells of
  const check = () => {
    /* AN END CARD NEVER COVERS A NEWER FIGHT (QA pass 15 B: an undismissed Defeated card from a Coppercap death came back on every reload and sat
       over the next boss fight): once the server's hunt section names a newer, running session, the card this follower opened yields (and is
       read: the close below records it). A card the player opened by its key is the player's own. */
    const h = showing && huntOf(showing.cs);
    if (h && !h.ended && h.sessionId && h.sessionId !== showing.session && ctx.wm.isOpen('death')) { ctx.wm.close('death'); return; }
    const d = untold(ctx);
    /* the party's hunt is over and the card is of a hero it lost: the Hunt Report takes its place, and that hero's own screen still tells the death */
    const mine = huntOf(cs);
    if (showing && !d && showing.cs !== cs && (!mine || mine.ended) && ctx.wm.isOpen('death')) { showing = null; ctx.wm.close('death'); return; }
    /* a death the away card tells (its cost, its Blessing, the way back) is that card's alone (QA pass 13: Defeated, then the card) */
    const told = !!d && !!ctx.alerts && ctx.alerts.list().some((a) => a.kind === 'away' && a.slot === d.cs.slot && !!a.facts && a.facts.deathSession === d.session);
    if (!d || told || ctx.wm.isOpen('death')) return;
    /* a return told by the hunt's report (./return-report.js) is read first; the card follows once it is closed for good (a window opened from it, the
       Inventory, brings it back) */
    if (reading(ctx.wm) && returnOf(ctx)) { held = true; return; }
    /* THE FALL IS SEEN FIRST (session/fall-hold.js): on a hunt the screen was showing, the card waits for the hero's fall */
    const wait = fallHoldLeft(d.cs, d.session, Date.now());
    if (wait > 0) { if (!timer) timer = setTimeout(() => { timer = 0; check(); }, wait); return; }
    showing = { cs: d.cs, session: d.session };
    TELLS.set(ctx.wm, d);
    ctx.wm.open('death');
  };
  const offWm = ctx.wm.subscribe(() => {
    if (showing !== null && !ctx.wm.isOpen('death')) { const s = showing; showing = null; dismissDeath(s.cs, s.session); }
    if (held && !reading(ctx.wm)) { held = false; queueMicrotask(check); }
  });
  const offCs = cs.subscribe((s, why) => { if (why !== 'closed') check(); });
  check();
  return () => { offWm(); offCs(); TELLS.delete(ctx.wm); if (timer) clearTimeout(timer); };
}
