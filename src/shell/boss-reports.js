// ════════════════════════════════════════════════════════════════════════
// src/shell/boss-reports.js — A BOSS'S FIRST FALL, AND THE SWITCH FOR IT (Tyler 2026-12-26: "after the first kill we give a little blurb like this", and "an
// option to not show boss kill reports").
//
//   firstFallOf(ctx)      { boss, called, over, last, run } while a boss this account had never beaten has just fallen, else null: on a ground from the server's
//                         `first_kills` of the hunt that is on, in a boss's hall from the title its first win gives (the server's title row). Once he
//                         was told (the residue's `bossesTold`, by any of the account's heroes) he never answers again. `over`: the hunt ended with him, a hall won
//                         or a ground whose last room was his (the Mill Cellar's Gnawler), and its report waits for the card.
//                         `last`: the hunt has nothing after him, though his helpers may still stand
//   reportOff (within)    the hunt this hero just ended is a boss's hall won, with the player's switch off: its report opens by itself no more
//   createBossMoment(o)   what the shell asks each tick (through ./boss-moment.js, which brings this module late): it draws the card (./windows/boss-card.js, fetched at the first one), notes the fight as it is
//                         shown, sounds the win once (sounds.js `victory`), and `holds(ctx)` keeps the report of a hunt that
//                         ended with him back until the card is closed
//
// The hunt runs on behind the card, and nothing here gates, spends or grants.
// ════════════════════════════════════════════════════════════════════════
import { groundOfHunt } from '../data/hunt-grounds.js';
import { HUNT_ART_ALIAS } from '../data/monster-art.js';
import { BOSS_KILL_REPORTS } from '../data/play-switches.js';
import { MONSTERS } from '../data/monsters.js';
import { SOUND_CUE } from '../data/sound-switches.js';
import { TITLES } from '../data/titles.js';
import { roomOfHunt } from '../data/boss-halls.js';
import { switchOn } from '../session/player-switch.js';
import { partyOf } from '../session/hunt-sections.js';
import { titlesOf } from '../session/character-sections.js';
import { endedSessionOf } from '../hunt-view/summary-model.js';
import { summaryDone } from '../hunt-view/summary-recorder.js';
import { uiIron } from '../render/ui-skin.js';
import { bossHoldLeft, noteBossCard } from '../session/boss-hold.js';
import { bodyLoader } from './body-loader.js';
import { lazySheet } from './lazy-sheet.js';
import { bossFought } from './widgets/boss-bar.js';

const STAMP = new URL(import.meta.url).search;
const CARD = bodyLoader(new URL('./windows/boss-card.js', import.meta.url).href + STAMP, 'controls.loading',
  lazySheet(new URL('../styles/boss-card.css', import.meta.url).href + STAMP, 'boss-card'), false);

export const heroesOf = (ctx) => [ctx.character, ...ctx.peers()].filter((o, i, all) => o && all.indexOf(o) === i);
const toldTo = (cs) => (cs.record && cs.record.residue && cs.record.residue.bossesTold) || [];
/** The title a boss's first win in his hall gives, a called one (Call Out) or a keyed one (Lord Krell), or null. `call`: roomOfHunt. Pure. */
export const titleOfCall = (call) => Object.keys(TITLES).find((id) => TITLES[id].kills === 1 && TITLES[id].monsters.includes(call.monster)) || null;

function bossReportOff(ctx) {
  const end = endedSessionOf(ctx.character);
  return !!end && end.reason === 'boss_felled' && !!roomOfHunt(end.hunt) && !switchOn(heroesOf(ctx), BOSS_KILL_REPORTS);
}

export function firstFallOf(ctx) {
  const run = ctx.character && endedSessionOf(ctx.character), heroes = run ? heroesOf(ctx) : [], told = new Set(heroes.flatMap(toldTo));
  if (!run || !switchOn(heroes, BOSS_KILL_REPORTS)) return null;
  if (!run.ended || (run.reason === 'outgrown' && run.forfeit !== true)) {
    const boss = ((run.tally && run.tally.first_kills) || []).find((id) => MONSTERS[id] && MONSTERS[id].boss && !told.has(id));
    return boss ? { boss, called: false, over: run.ended, last: (groundOfHunt(run.hunt) || {}).rooms === true, run } : null;
  }
  const call = run.reason === 'boss_felled' ? roomOfHunt(run.hunt) : null, title = call && !told.has(call.monster) ? titleOfCall(call) : null;
  if (!title) return null;
  /* a series wins more than once before it ends (the server's own count of it) */
  const all = titlesOf(ctx.character), row = all && all.rows.find((r) => r.id === title), won = Math.max(1, (run.call && run.call.won) || 1);
  return row && !row.held && row.have >= row.kills && row.have <= won ? { boss: call.monster, called: true, over: true, last: true, run } : null;
}

/* THE FIGHT AS IT WAS SHOWN: the blows of the party on the boss and on the party, from the first one on him to his fall. A pause of RESET_MS is a new fight. */
const RESET_MS = 20000;
const FIGHTS = new WeakMap();   // character session -> { unit, boss, max, from, to, dealt, taken, names }
function watchFights(cs) {
  if (!cs.timeline || !cs.timeline.subscribe || FIGHTS.has(cs)) return;
  FIGHTS.set(cs, null);
  cs.timeline.subscribe((ev) => {
    if (ev.type !== 'dmg' && ev.type !== 'kill') return;
    let f = FIGHTS.get(cs);
    const boss = cs.timeline.kindOf(ev.t), his = !!(MONSTERS[boss] && MONSTERS[boss].boss);
    if (ev.type === 'kill') { if (f && ev.t === f.unit) { const p = partyOf(cs); f.to = ev.atMs; f.names = new Map(p ? p.members.map((m) => [m.unit, m.name]) : []); } return; }
    if (his && (!f || f.unit !== ev.t || (f.to === null && ev.atMs - f.last > RESET_MS))) FIGHTS.set(cs, f = { unit: ev.t, boss, max: 0, from: ev.atMs, last: ev.atMs, to: null, dealt: new Map(), taken: new Map(), names: new Map() });
    if (!f || f.to !== null) return;
    if (his && ev.t === f.unit) { f.last = ev.atMs; f.max = cs.timeline.hpAt?.(ev.t, ev.atMs)?.maxHp || f.max; f.dealt.set(ev.u, (f.dealt.get(ev.u) || 0) + ev.amount); }
    else if (!MONSTERS[boss]) f.taken.set(ev.t, (f.taken.get(ev.t) || 0) + ev.amount);
  });
}
/** The last fight with `boss` this page showed from its first blow to his fall, or null. */
export const fightOf = (cs, boss) => { const f = FIGHTS.get(cs); return f && f.boss === boss && f.to !== null ? f : null; };

/** A sprite with a death of its own: ms from its last breath to its loot, as its row in src/data/boss-look.js has it (tests/boss-look.mjs BL-9), written here so the first load has no chunk more. */
export const LOOT_LATE_MS = Object.freeze({ captain_hask: 3000 });
/* his loot pops out, lies and lifts away first (hunt-vfx.js LOOT_FALL) */
const LOOT_MS = 3600, lateOf = (boss) => LOOT_LATE_MS[HUNT_ART_ALIAS[boss] || boss] || 0;   // ...after a death of his own
const justFell = (ctx, boss) => { const f = fightOf(ctx.character, boss); return !!f && ctx.character.now() - f.to < LOOT_MS + lateOf(boss); };

/* a hunt that goes on is not covered for good: over one the card closes by itself after this long on screen, and waits while the pointer is on it (play reviews
   2026-12-28: five of ten had it over their fight, once for three minutes). A hunt that ended with him keeps it until it is closed */
export const STAYS_MS = 15000;

/** @param {{ host: HTMLElement, open: () => void }} o  where the card hangs, and what opens the hunt's report */
export function createBossMoment({ host, open }) {
  let up = null, el = null, held = false, told = null, shown = 0, last = 0, offKey = () => {};   // `told`: whose win has sounded
  const close = (ctx) => {
    const seen = up;
    up = null; told = null;
    if (el) el.hidden = true;
    noteBossCard(ctx.character, false);
    if (seen) for (const cs of heroesOf(ctx)) if (typeof cs.setResidue === 'function' && !toldTo(cs).includes(seen.boss)) cs.setResidue('bossesTold', [...toldTo(cs), seen.boss]);
    /* the report the player opened and closed beside the card does not come back (play review 2026-12-29) */
    if (held) { held = false; if (!seen || !summaryDone(ctx.character, seen.run.id)) open(); }
  };
  return {
    /** Does the report of the hunt that just ended wait for its card, or stay shut for the switch? */
    holds(ctx) { if (bossReportOff(ctx)) return true; const now = uiIron(ctx.doc) && !CARD.failed() ? firstFallOf(ctx) : null; held = !!now && now.over; return held; },
    tick(ctx) {
      const cs = ctx.character;
      if (!cs || !uiIron(ctx.doc)) return;
      watchFights(cs);
      const now = firstFallOf(ctx);
      /* a claimed title is no longer one to claim: its card stands until it is closed, or another hero or hunt is on screen */
      if (now) { if (!up || up.boss !== now.boss || up.over !== now.over) up = now; } else if (up && !(up.over && endedSessionOf(cs)?.id === up.run.id)) { up = null; held = false; }
      if (up && !CARD.body) CARD.load();   // fetched while his loot falls, so nothing can be pressed before it
      if (up && (!el || el.hidden) && (up.over ? bossHoldLeft(cs, Date.now()) > 0 : bossFought(cs) || justFell(ctx, up.boss))) return;   // the save can come before his fall, and his loot's, is on screen
      if (up && !CARD.body) { CARD.load(); if (CARD.failed() && held) close(ctx); return; }
      if (!up) { if (el) el.hidden = true; noteBossCard(cs, false); return; }
      if (!el) { el = CARD.body.buildCard(ctx.doc, ctx.glyphs); host.appendChild(el); el.addEventListener('click', (e) => { if (up && CARD.body.pressCard(ctx, up, e)) close(ctx); else this.tick(ctx); });
        /* Escape closes the card, with no window over it and nothing being typed (it opened Settings behind the card) */
        const onKey = (e) => {
          const esc = e.key === 'Escape';
          if (!esc || e.defaultPrevented || !up || !el.isConnected || el.hidden || /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '') || [...ctx.doc.querySelectorAll('.hs-win:not(.is-home):not(.is-leaving)')].some((w) => w.getClientRects().length)) return;
          e.preventDefault(); e.stopPropagation(); close(ctx);
        };
        ctx.doc.addEventListener('keydown', onKey, true); offKey = () => ctx.doc.removeEventListener('keydown', onKey, true); }
      if (el.hidden || told !== up.boss) { told = up.boss; shown = 0; last = performance.now(); el.hidden = false; el.classList.toggle('is-out', !up.over); CARD.body.raiseCard(el); globalThis.dispatchEvent?.(new CustomEvent(SOUND_CUE, { detail: { find: 'victory' } })); }
      el.hidden = false; noteBossCard(cs, true);
      /* the time it was looked at: a page in the background ticks no more than a second of it */
      const at = performance.now();
      if (!up.over && !CARD.body.waitsFor(el) && !ctx.doc.hidden && !el.matches(':hover')) shown += Math.min(1000, at - last);
      last = at;
      CARD.body.patchCard(el, ctx, up, Math.min(1, shown / STAYS_MS));
      /* its report was read and closed beside it: nothing is left on it but a Rare or a title to answer, and it stood over the next step (played 2026-12-31) */
      if (shown >= STAYS_MS || (up.over && !up.called && !CARD.body.waitsFor(el) && summaryDone(cs, up.run.id))) close(ctx);
    },
    /** The screen goes (another hero's comes): its key goes with it, or the page keeps every screen a card ever stood on (31 MB in 40 switches, 2026-12-31). */
    destroy() { offKey(); },
  };
}
