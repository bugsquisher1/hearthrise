// ════════════════════════════════════════════════════════════════════════
// src/shell/quest-door.js — THE QUESTS' DOOR ON THE COACH (./launcher-coach.js): their card (./quest-card.js) and its words come only to an account that has
// quests, so no other player carries a byte of them.
//
//   questCoach(ctx, o)     the card on screen now; an account older than the quests keeps the coach's own, but for a quest whose View it pressed. `o`: { tips, stand(ctx, card), usual(ctx) } the coach's own switch, placing and card. An account with no
//                          quests, a hunt, and the first hunt itself keep the coach's card
//   questFootHtml(card)    a quest card's reward and its press
//   followedQuest()        a quest's View in the Tasks list: its card shows even with the tips put away
//   showQuest(ctx, id)     that View: it is followed, and its window opens on its tab
//   atOnce(q, heroes)      can Claim All take it: finished, no choice to make, nothing that waits for town
//   lessonsPut(cs, heroes) the tutorial's cards to pass by: a hunt's, and a shut window's, or null
//   actQuest(ctx, action, ev)  its Claim, Skip Tutorial, or the dash of a followed quest; true when handled
// ════════════════════════════════════════════════════════════════════════
import { HUNT_TUTORIAL } from '../data/hunt-tutorial.js';
import { QUEST_BY_ID, SKIP_STEPS } from '../data/quests.js';
import { levelOf } from '../session/character-sections.js';
import { choicesOf, ledBy, questsOf, stepShuts } from '../session/quest-sections.js';
import { huntOf, serverNowOf } from '../session/hunt-sections.js';
import { setSwitch } from '../session/player-switch.js';
import { TIPS } from '../data/tips.js';
import { lateImport } from '../utils/late-import.js';

const BODY_URL = new URL('./quest-card.js', import.meta.url).href + new URL(import.meta.url).search;
/** @type {typeof import('./quest-card.js') | null} */
let body = null;
let asked = false;

function ask() {
  if (asked) return;
  asked = true;
  lateImport(BODY_URL).then((m) => { body = m; }).catch(() => {}).then(() => { asked = false; });
}

/* the quest whose View was pressed in the Tasks list: its card leads until it is claimed, or its dash puts it away. This page's only */
let followed = null;
const followQuest = (id) => { followed = id; };
export const followedQuest = () => followed;
const seen = new Set();
/** Is `id` paid only once its window was seen? A place to see is, and so are the First Talents: an hour in the first hunt spends the points by itself, and the step was
    over before a new player had met Talents (played 2026-12-31). */
export const seenFirst = (id) => QUEST_BY_ID[id].visit || id === 'talents';
/** Can this finished quest be claimed from a list: a place to see only once its window was opened (keepSeen). */
export const claimHere = (q) => q.done && (!seenFirst(q.id) || q.past || seen.has(q.id));
/** Gear for every hero is paid in town: a bag out on a hunt can't take it, and from Storage nobody put it on (reviewed 2026-12-28: four iron weapons unworn).
    Does `q` wait for the way home of one of `heroes`? The server pays either way (3592-account-quests.sql); this is the lists' and the card's. */
export const inTownOnly = (q, heroes) => QUEST_BY_ID[q.id].pays.some(([who]) => who !== 'lead') && heroes.some((cs) => { const h = huntOf(cs); return !!h && !h.ended; });
export const atOnce = (q, heroes) => claimHere(q) && !inTownOnly(q, heroes) && !choicesOf(q, heroes).length;
const AT = Object.freeze({ sewer: 'millrace_sewer', ratking: 'millrace_sewer', thicket: 'meadowbrook_thicket', wickstead: 'wickstead', mosslight: 'mosslight_glade', maze: 'quickthorn_maze',
  fish: 'fish_b0', mine: 'rune_stone_b0', craft: 'cut_stone_b0', imbue: 'imbuement_life_leech_1' });
export function showQuest(ctx, id) {
  const { win, tab } = QUEST_BY_ID[id];
  followQuest(id);
  /* a place to see is found by the player: the card rings its way (reviewed 2026-12-28: View opened it, and nobody learned where it stands) */
  if (win === 'configure-action' || QUEST_BY_ID[id].visit) { ctx.wm.clearWay(); return; }   // it opens on a slot of the Action Bar: the card leads to it
  /* on the ground or the job it is about, never the one looked at last (reviewed 2026-12-28: View on the Thicket left The Sewer's Start Hunt lit) */
  if (win === 'hunts' && AT[id]) ctx.wm.openTab(win, AT[id]);
  else if (win === 'skills-trade' && AT[id]) { const at = { tab: 'jobs', find: AT[id] }; if (ctx.wm.goTo(win, at)) ctx.refresh(win); }
  else if (tab) ctx.wm.openTab(win, tab); else ctx.wm.open(win);
}

/* A HUNT IS NOT INTERRUPTED BY LESSONS once the first reward is claimed (reviewed 2026-12-28: seven in 80 seconds of the second hunt): what they taught is in the
   quests, and only what needs an answer now still speaks. The set of cards passed by, or null. */
const WARNS = new Set(['load_shot', 'load_shot_hunt', 'first_eat', 'stamina_low', 'storage']);
const LESSONS = new Set(HUNT_TUTORIAL.map((r) => r.id).filter((id) => !WARNS.has(id)).concat('goal'));
/* ...and those that name a window a later quest still keeps shut: home early from the Mill Cellar, a new player was told to open Talents, which has no button yet (an outside
   checker, 2027-01-01) */
const SHUT_IN = [['talent_point', 'talents'], ['cook_first', 'skills-trade'], ['sewer_task', 'tally']];
export function lessonsPut(cs, heroes) {
  const quests = questsOf(cs), h = ledBy(quests) && quests.claimed.size ? huntOf(cs) : null, shut = stepShuts(heroes), put = new Set(h && !h.ended ? LESSONS : []);
  if (shut) for (const [id, win] of SHUT_IN) if (shut(win)) put.add(id);
  return put.size ? put : null;
}

/* the first quest is also done at Level 5, which a hero can reach on a harder ground; a hunt's answers carry the Level and not the quests, so they are read once
   more then (reviewed 2026-12-29: an hour in The Sewer under "Clear the Mill Cellar") */
const READ = new WeakSet(), DONE_AT = 5;   // hr_quest_fact 'cellar'
function readAgain(ctx) {
  const quests = questsOf(ctx.character, ctx.peers()), cs = quests && quests.step === 1 && quests.open.length && !quests.open[0].done ? ctx.peers().find((p) => (levelOf(p) || { level: 0 }).level >= DONE_AT) : null;
  if (!cs || READ.has(cs) || typeof cs.load !== 'function') return;
  READ.add(cs);
  Promise.resolve(cs.load()).catch(() => {});
}

export function questCoach(ctx, o) {
  const usual = () => o.stand(ctx, o.usual(ctx));
  const own = questsOf(ctx.character);
  if (!own || (!own.led && !own.open.some((q) => q.id === followed))) {
    /* no quest leads: a place the player opens by itself still counts */
    if (own && own.open.some((q) => seenFirst(q.id) && q.done && !seen.has(q.id))) { if (body) body.sawPlaces(ctx, own, seen); else ask(); }
    if (own) keepSeen(ctx);
    return usual();
  }
  readAgain(ctx);
  const quests = questsOf(ctx.character, ctx.peers());
  if (!body) { ask(); return quests.step === 1 ? usual() : null; }   // the first hunt's cards are the coach's own
  const card = body.questCard(ctx, quests, { ...o, followed, seen }, usual);
  keepSeen(ctx);
  return body.withFirstRare(ctx, body.withFinale(ctx, quests, card));
}

/* what was seen outlasts the page (a fresh player, 2026-12-31: the Bestiary read, and "Open the Bestiary" still asked three hours later). Every hero's list is read, the viewed one writes */
const placesOf = (cs) => (cs.record && cs.record.residue && cs.record.residue.placesSeen) || [];
export function keepSeen(ctx) {
  for (const cs of ctx.peers()) for (const id of placesOf(cs)) if (Object.hasOwn(QUEST_BY_ID, id)) seen.add(id);
  const cs = ctx.character, had = placesOf(cs), more = [...seen].filter((id) => !had.includes(id));
  if (more.length && cs.record && typeof cs.setResidue === 'function') cs.setResidue('placesSeen', [...had, ...more]);
}

export const questTitle = (id) => (body ? body.questTitle(id) : '');
export const questFootHtml = (card) => (body ? body.questFootHtml(card) : '');
export function actQuest(ctx, action, ev) {
  if (followed && (action === 'coach-min' || action === 'coach-off') && ev.type === 'click') { followed = null; return true; }   // put away: back to the quest that leads
  if (action === 'quest-skip') { if (ev.type === 'click') { followed = null; for (const [sw, on] of [[SKIP_STEPS, true], [TIPS, false]]) setSwitch(ctx.peers(), sw, on, serverNowOf(ctx.character)); } return true; }
  return !!body && body.actQuest(ctx, action, ev);
}
