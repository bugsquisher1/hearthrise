// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-tasks.js — THE TASKS LIST UNDER ?ui=iron (the early game prototype, approved by the owner 2026-12-22), in the Tally
// widget's place (./tally-hud.js): one icon at the top with a count, and the list it opens.
//
//   Quests             a new account's quests (../../data/quests.js), with what each pays; a finished one has its Claim, an open one the way to its window
//   Ready Now          what waits to be taken, any hero's (../ready-marks.js), in a hunt too; a press opens the window that does it
//   Completed          the hunting tasks paid today. Tamsin's tasks pay by themselves when the hunt ends (owner, 2026-12-22), so a row reads
//                      Claimed and nothing here is pressed to be paid
//   Suggested Actions  in town: the Hunt Report's own Back in town steps (../back-in-town.js), and Recruit while the server offers it. A press
//                      runs the report's own press (windows/hunt-summary.js doTown), fetched on the first one
//   Next               the list shut, in town, on a computer: its three first lines stand in its place (../next-up.js), and a press opens the whole list
//   Hunting Tasks      the tasks held, the server's count, and why a finished one is not paid yet
//
// With no payment to show, the icon carries a ! while anything is Ready Now or a quest waits to be claimed. The icon's number is the payments the list has not shown yet: opening the list shows them (residue `tasksSeen`), and so does the Hunt Report
// that brought a hero's first one. In a hunt the icon carries a strip, how far the task on this ground is.
// Every number is the server's (tally-sections.js tallyOf); nothing here gates or counts. Fetched by ./iron-door.js.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/tasks.js';
import '../../data/text/late/quests.js';
import { QUEST_BY_ID } from '../../data/quests.js';
import { showQuest, followedQuest, claimHere, inTownOnly, atOnce } from '../quest-door.js';
import { givesWords } from '../quest-words.js';
import { choicesOf, laterParts, questsOf, listedQuests, paysOf } from '../../session/quest-sections.js';
import { claimQuest, claimQuests } from '../../session/quest-intents.js';
import { tallyOf, resetWords, countsIn, heldOn, storedWords } from '../../session/tally-sections.js';
import { tallyTask } from '../../data/tally-tasks.js';
import { headPathFor } from '../../data/monster-art.js';
import { SIGN_DIR } from '../../data/item-art.js';
import { EQUIP_SLOT_META } from '../../data/gathering.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { huntName } from '../../session/party-sections.js';
import { recruitsOf } from '../../session/recruit-sections.js';
import { blessingsOf, nameOf } from '../../session/item-sections.js';
import { rows, text, cls, attr, prop, style, markup, element } from '../../render/paint.js';
import { gold, listWords, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { plain } from '../../render/coach-marks.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { lateImport } from '../../utils/late-import.js';
import { townStepsOf, townAsk } from '../back-in-town.js';
import { deskIron } from '../inside.js';
import { AUTO_STORE } from '../../data/play-switches.js';
import { switchOn } from '../../session/player-switch.js';
import { companyRows, crewOf, bagHeroOf, openChoice } from '../company-chores.js';
import { holdAsks, dropAsk, askStands, askUp } from '../armed-ask.js';
import { targetOf } from '../goto.js';
import { TAKEN, readyOf, readyWords } from '../ready-marks.js';
import { nextStands, nextUp } from '../next-up.js';
import { runIntent } from '../intent-words.js';
import { taskKills } from '../hud-predict.js';
import { blessEveryHero, heroesToBless } from '../bless-all.js';
import { itemIconHtml, itemName, itemNameFor, signHtml } from './bits.js';

/** The suggested actions on show before Show More; and how few when the list has no room for the hunting tasks under them. */
export const SUGGESTED = 4;
const SUGGESTED_MIN = 2;
const DAY_MS = 86400000;
const HUD_ART = 'assets/ui/iron/hud/';
const ART = Object.freeze({ recruit: SIGN_DIR + 'sign_hero.png', ground: SIGN_DIR + 'sign_map.png', work: HUD_ART + 'nav-work.png', bless: 'assets/icons-bundle/pixel/abilities/protective_ward.png' });
/* The report's rows the list leaves out: a loot plan's offer, and its Recruit row (the list's own is below). */
const LEFT_OUT = new Set(['always', 'party']);
const FIRST_TASK = 'cellar_giant_rats';
const REPORT_URL = new URL('../windows/hunt-summary.js', import.meta.url).href + new URL(import.meta.url).search;

/* Display scratch for this page: the list opened by its icon, and its suggestions shown whole. A reload starts with it shut. */
const view = { open: false, all: false, fresh: new Set() };
const NBSP = '\u00a0';
const SCRATCH = new WeakMap();   // CharacterSession -> the presses' scratch
const scratchOf = (cs) => {
  let sc = SCRATCH.get(cs);
  if (!sc) SCRATCH.set(cs, sc = holdAsks('tasks', { pending: false, msg: '', pick: null, did: new Map(), sold: { id: null, bySlot: {} } }));
  return sc;
};
const huntingOf = (cs) => { const h = huntOf(cs); return h && !h.ended ? h : null; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const nameOfTask = (id) => { const row = tallyTask(id); return row ? cap(row.label) : ''; };
const paidAt = (r) => (r.at ? Date.parse(r.at) : NaN);
const seenOf = (cs) => (cs.record && cs.record.residue && cs.record.residue.tasksSeen) || 0;

/** The payments newer than `seen` (ms). Pure. */
export const unseenOf = (tally, seen) => (tally ? tally.recent.filter((r) => paidAt(r) > seen) : []);

/** The payments of the server's day at `now`, newest first (the board's day ends at tally.dayEndsAt; without one, the UTC day). Pure. */
export function paidTodayOf(tally, now) {
  const end = tally.dayEndsAt ? Date.parse(tally.dayEndsAt) : NaN;
  const from = Number.isFinite(end) ? end - DAY_MS : Math.floor(now / DAY_MS) * DAY_MS;
  return tally.recent.filter((r) => paidAt(r) >= from).sort((a, b) => paidAt(b) - paidAt(a));
}

/** Do the hunting tasks lead the list: in a hunt, with one held? Pure. */
export const tasksFirst = (hunt, tally) => !!hunt && tally.held.length > 0;

/** Which of the day's payments `paid` (paidTodayOf) the limit does not count, or null: a hero's first task is paid on top of it, the first
    time (1420-tally-lesson-free.sql), so "Claimed" stood over "0 / 3" (hunting review 2026-12-22, H23). Pure. */
export function bonusOf(tally, paid) {
  return paid.length > tally.paidToday ? paid.filter((r) => r.task === FIRST_TASK).pop() || null : null;
}

/** Why a finished task is not paid yet, as a label; '' while it still counts. Pure. */
export function waitLabel(tally, h, hunting) {
  if (!h.done) return '';
  if (tally.paidToday >= tally.perDay) return t('tasks.limit');
  if (h.wait === 'bag_full') return t('tasks.full');
  return t(hunting ? 'tasks.after_hunt' : 'tasks.complete');
}

/* Everything paid so far has been shown; what this opening shows for the first time stands out until the list shuts. */
function markSeen(cs, tally) {
  for (const r of unseenOf(tally, seenOf(cs))) view.fresh.add(r.claim);
  const last = Math.max(0, ...tally.recent.map(paidAt).filter(Number.isFinite));
  if (last > seenOf(cs)) cs.setResidue('tasksSeen', last);
}

/** One of the report's steps ({ id, icon, words, gold, ... }) as a row of the list, or null when the list leaves it out. `free`: the Level a Blessing is free until; `me` the slot of the hero on screen. */
export function suggestionOf(s, free, me = null) {
  if (s.done || LEFT_OUT.has(s.id)) return null;
  const row = { id: s.id, title: s.title, words: s.words, verb: s.verb, item: s.icon, art: ART[s.id] || null, glyph: s.glyph || null, step: s };
  if (s.id === 'equip') return Object.assign(row, { title: t('tasks.equip'), words: s.per && s.per.length > 1 ? s.per.map((p) => p.name + NBSP + p.step.count).join(', ')
    : (s.per && s.per[0].slot !== me ? s.per[0].name + ': ' : '') + itemName(s.icon) + (s.count > 1 ? ' +' + (s.count - 1) : ''), tip: s.words, verb: t('tasks.view') });
  /* better pieces with no clear best (Equip Upgrades leaves them on nobody): which slot, or which heroes; its press opens them (company-chores.js openChoice) */
  if (s.id === 'choose') {
    const per = s.per || [], first = per.length ? per[0].step : s, meta = EQUIP_SLOT_META[(first.place || {}).slot];
    return Object.assign(row, { title: t('tasks.choose'), tip: s.words, words: per.length > 1 ? per.map((p) => p.name + NBSP + p.step.count).join(', ')
      : (per.length && per[0].slot !== me ? per[0].name + ': ' : '') + (meta ? meta.label : '') + (s.count > 1 ? ' +' + (s.count - 1) : '') });
  }
  /* whose it sells: the Shop's own line has these words for one hero (UI audit 2026-12-27: 6,880 gp here, 1,829 gp there) */
  const whose = !s.per ? '' : s.per.length > 1 ? t('tasks.every') : s.per[0].slot !== me ? s.per[0].name : '';
  if (s.id === 'sell' || s.id === 'spare') return Object.assign(row, { title: t(s.id === 'sell' ? 'tasks.sell' : 'tasks.spare'), words: [gold(s.gold), whose, s.day].filter(Boolean).join(', ') });
  if (s.id === 'deposit') return Object.assign(row, { title: t('tasks.deposit'), words: t('tasks.deposit_n', { count: s.count }) });
  /* a nearly full bag (../bag-relief.js): what each press frees or adds, and what it costs, before it is pressed */
  if (s.id === 'materials') return Object.assign(row, { title: t('tasks.materials'), words: t('tasks.deposit_n', { count: s.count }), tip: s.words });
  if (s.id === 'room') return Object.assign(row, { title: t('tasks.room'), words: s.count > 1 ? t('tasks.room_crew', { count: s.count, n: whole(s.adds), price: gold(s.cost) }) : t('tasks.room_n', { n: whole(s.adds), price: gold(s.cost) }), tip: s.words, verb: t('tasks.room_go') });
  if (s.id === 'bless') return Object.assign(row, { title: t('tasks.bless'), words: s.cost > 0 || !free ? [s.name, gold(s.cost)].filter(Boolean).join(', ') : t('tasks.bless_free', { level: free }), verb: t('tasks.bless_go') });
  if (s.id === 'ground') return Object.assign(row, { title: t('tasks.hunt'), words: s.name, verb: t('tasks.view') });
  if (s.id === 'tower') return Object.assign(row, { words: t('tasks.tower'), tip: s.words });
  if (s.id === 'buy') return Object.assign(row, { title: s.what ? t('tasks.buy') : s.title, words: s.what || s.words, tip: s.what ? s.words : null, verb: t('tasks.view') });
  return row;
}

/* A free Blessing is the crew's, not only the hero's on screen: one press blesses every hero home below that Level, nothing spent. A priced one stays
   the hero's own press. Null when nobody else waits for one. Pure. */
export function blessRow(crew, cs, freeUntil) {
  const free = heroesToBless(crew, cs).filter((h) => h.left.every((x) => x.price === 0));
  if (!free.some((h) => h.cs !== cs)) return null;
  const names = free.map((h) => nameOf(h.cs) || '');
  return { id: 'bless', item: null, art: ART.bless, glyph: null, title: t('tasks.bless'), verb: t('tasks.bless_go'), tip: listWords(names, names.length) + (freeUntil ? '\n' + t('tasks.bless_free', { level: freeUntil }) : ''),
    words: free.length > 1 ? t('tasks.bless_crew', { count: free.length }) : t('tasks.bless_one', { name: names[0] }), step: { id: 'bless', cost: 0, crew: free.map((h) => h.cs) } };
}

/* The suggested actions of the hero on screen, its crew's chores folded in as the report folds them. */
function suggestionsOf(ctx, cs, sc) {
  const out = [], offer = recruitsOf(cs);
  if (offer && offer.ready) {
    out.push({ id: 'recruit', title: t('tasks.recruit'), words: t('tasks.recruit_n', { count: offer.slots.length }), verb: t('tasks.recruit_go'), item: null, art: ART.recruit, glyph: null, step: { id: 'recruit', place: { kind: 'recruits' } } });
  }
  const did = new Map(), peers = ctx.peers(), b = blessingsOf(cs);   // nothing pressed here stays as a Done row: a finished action leaves the list
  const crew = crewOf(peers, cs), town = companyRows([cs, ...crew], (h, spent) => townStepsOf(h, did, [], null, spent, peers, (q) => t('quests.one_' + q + '_t')));
  const free = blessRow(crew, cs, b ? b.freeUntil : null);
  const puts = deskIron(ctx.doc) && switchOn([cs, ...crew], AUTO_STORE);   // materials store themselves (./iron-tidy.js)
  for (const s of town.steps) { const row = s.id === 'quests' || (free && s.id === 'bless') || (puts && s.id === 'materials') ? null : suggestionOf(s, b ? b.freeUntil : null, cs.slot); if (row) out.push(row); }   // quest rewards stand in their own group above
  if (free) out.splice(out.findIndex((r) => r.id === 'ground') + 1 || out.length, 0, free);
  sc.steps = new Map(out.map((r) => [r.id, r.step]));
  return out;
}

/* What is ready to take, for the list and its icon. */
const takenOf = (ctx) => readyOf(ctx).filter((r) => TAKEN.includes(r.id));
/* a title and an outfit piece wait in the list and call nobody to it on a computer */
const LOOKS = new Set(['titles', 'pieces']);
/* its picture where no item is one, and its count's words; a hero's own names the hero where another is on screen */
export const READY_GLYPH = Object.freeze({ daily: 'uiChest', boss: 'uiTrophy', clan: 'uiBanner', pieces: 'navCharacter', titles: 'navCharacter', ultimate: 'uiStar', talents: 'uiStar', keys: 'uiKey', crops: 'uiSprout' });
function readyRow(ctx, r) {
  const own = r.slot === null || r.slot === ctx.character.slot ? null : ctx.peers().find((cs) => cs.slot === r.slot);
  return { id: 'ready-' + r.id, icon: r.item ? itemIconHtml(ctx.glyphs, r.item) : signHtml(ctx.glyphs, READY_GLYPH[r.id]), title: t('tasks.ready_' + r.id), verb: t('tasks.view'),
    words: [own ? nameOf(own) : '', r.id === 'crops' ? t('tasks.ready_plots', { count: r.n }) : r.id === 'keys' ? t('tasks.ready_held', { count: r.n }) : ''].filter(Boolean).join(', ') };
}
/** Its window on its tab, on the hero whose it is (another hero's Hearth Chest opened the Burning Tower's own tab: play review, 2026-12-28). */
export function openReady(ctx, r) {
  if (r.slot !== null && r.slot !== ctx.character.slot) { if (ctx.goTo) ctx.goTo(r.slot, r.win, r.tab); return; }
  if (r.tab) ctx.wm.openTab(r.win, r.tab); else ctx.wm.open(r.win);
}

/** The icon at the top: its count, or in a hunt its strip. '' until the server has sent the hero's tasks. */
export function tasksIconHtml(ctx) {
  const cs = ctx.character, tally = tallyOf(cs);
  if (!tally) return '';
  const n = view.open ? 0 : unseenOf(tally, seenOf(cs)).length, h = huntingOf(cs);
  const here = h ? heldOn(tally, h.huntId)[0] : null;
  const said = view.open || nextStands(ctx);   // the card under it says what waits
  const ready = n || said ? [] : takenOf(ctx).filter((r) => !deskIron(ctx.doc) || !LOOKS.has(r.id)), claims = said ? 0 : (questsOf(cs, ctx.peers()) || { open: [] }).open.filter((q) => q.done && !inTownOnly(q, ctx.peers())).length;
  const word = esc([n ? t('tasks.count_new', { count: n }) : t('tasks.tasks'), ...(claims ? [t('quests.ready', { count: claims })] : []), ...ready.map(readyWords)].join('\n'));
  return '<button type="button" class="hk-tasks-go' + (view.open ? ' is-on' : '') + '" data-hs-act="tasks" aria-expanded="' + view.open + '" title="' + word + '" aria-label="' + word + '"><i class="hk-tasks-ico" aria-hidden="true"></i>'
    + (n || claims || ready.length ? '<b class="hk-n">' + (n || '!') + '</b>' : '')
    + (here ? '<span class="hk-strip' + (here.done ? ' is-done' : '') + '" aria-hidden="true"><i style="width:' + Math.floor(100 * taskKills(cs, here) / here.target) + '%"></i></span>' : '') + '</button>';
}

/* Is the open list waiting under a window (the shell's is-under-dock)? */
const covered = (ctx) => !!ctx.doc.querySelector('.hs-widget.is-tally.is-under-dock > .hk-tasks');

/** The icon's press: the list opens, or shuts. The HUD layout's call draws every widget again, the icon with it. A press always shows the list:
    a window lying over its place shuts (Chat stands on the other side, and stays). */
export function toggleTasks(ctx) {
  const cs = ctx.character, tally = tallyOf(cs), sc = scratchOf(cs);
  view.open = !view.open || covered(ctx);
  if (view.open && tally) markSeen(cs, tally);
  if (!view.open) { view.all = false; view.fresh.clear(); dropAsk(sc); }
  if (view.open && !ctx.hud.isShown('tally')) ctx.hud.setVisible('tally', true);
  ctx.hud.setFolded('tally', false);
  if (view.open && covered(ctx)) for (const id of ctx.wm.openIds()) if (id !== 'chat') ctx.wm.close(id);
}

const groupHtml = (id, word, more = '') => '<section class="hk-group is-' + id + '"><h3>' + word + more + '</h3><ul></ul>';
/** The skeleton (built once). */
export function ironTasksHtml() {
  return '<section class="hk-tasks hi-piece ik" aria-label="' + t('tasks.tasks') + '"><header data-hs-wdrag><b>' + t('tasks.tasks') + '</b>'
    + '<button type="button" class="hk-link is-all" data-hs-act="tasks-all">' + t('tasks.all') + '</button><button type="button" class="hi-cell is-minus" data-hs-act="tasks-close" title="' + t('tasks.close') + '" aria-label="' + t('tasks.close') + '"></button></header><div class="hk-tasks-body"><section class="hk-group is-next" aria-label="' + t('tasks.next') + '"><ul></ul></section>'
    + groupHtml('quest', t('quests.quests'), '<button type="button" class="hk-do" data-hs-act="task-do" data-step="quest-all">' + t('quests.claim_all') + '</button>')
    + '<button type="button" class="hk-more" data-hs-act="quest-more"></button></section>' + groupHtml('ready', t('tasks.ready')) + '</section>' + groupHtml('paid', t('tasks.completed')) + '</section>'
    + groupHtml('do', t('tasks.suggested')) + '<button type="button" class="hk-more" data-hs-act="task-more"></button></section>'
    + groupHtml('held', t('tasks.hunting'), '<span class="hk-paid">' + t('tasks.claimed_of') + ' <b></b></span>') + '<p class="hk-none"><span></span><small></small><button type="button" class="hk-do" data-hs-act="task-board">' + t('tasks.board') + '</button></p></section></div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p>'
    + '<footer><button type="button" class="hk-link" data-hs-act="task-board">' + t('tasks.board') + '</button><span class="hk-cache">' + t('tasks.cache_claimed') + '</span></footer></section>';
}

const build = (ctx) => () => element(ctx.doc, '<li class="hk-task"><span class="hk-ico"></span><span class="hk-what"><b></b><small></small></span><span class="hk-end"></span>'
  + '<button type="button" class="hk-do" data-hs-act="task-do"></button><span class="hk-strip" aria-hidden="true"><i></i></span></li>');
/* A row as drawn: { icon, title, words, end, verb, step, pct, tip }; a part it has none of is not shown. */
function patchRow(li, r) {
  markup(li.querySelector('.hk-ico'), r.icon);
  text(li.querySelector('b'), r.title);
  /* the question stands in the row that asks it, beside the press that answers it */
  text(li.querySelector('small'), r.asked || r.words); cls(li, 'is-asked', !!r.asked);
  text(li.querySelector('.hk-end'), r.end || '');
  attr(li, 'title', r.tip || null);
  const go = li.querySelector('.hk-do'), strip = li.querySelector('.hk-strip'), pending = r.pending === true;
  prop(go, 'hidden', !r.verb);
  if (r.verb) { text(go, r.verb); attr(go, 'data-step', r.step); attr(go, 'aria-label', r.verb + ': ' + r.title); prop(go, 'disabled', pending); }
  prop(strip, 'hidden', r.pct === undefined);
  if (r.pct !== undefined) style(strip.firstElementChild, 'width', r.pct + '%');
}
const imgHtml = (src) => (src ? '<img src="' + esc(src) + '" alt="" width="32" height="32" decoding="async">' : '');
const faceHtml = (monster) => imgHtml(monster ? headPathFor(monster) : null);

/* How tall the list may be: from the top right, or under the Hunt Analyzer, to the dock, less the coach's card, which the shell stands below the
   list in town (../hud-room.js). Read off what stands round it, never off the list itself, so a pass never answers its own. */
function roomFor(el, box, doc) {
  const world = el.parentElement.getBoundingClientRect(), dock = doc.querySelector('.hi-dock'), an = doc.querySelector('.hs-widget.is-analyzer .hi-analyzer');
  const card = an ? null : doc.querySelector('.hs-launchers > .hs-pointer:not(.is-min)');
  const from = an ? an.getBoundingClientRect().bottom + 8 : world.top + 12;
  /* --hs-room (hud-room.js): pushed aside by a window it ends above the open Chat */
  style(box, 'max-height', 'min(' + Math.max(150, Math.round((dock ? dock.getBoundingClientRect().top : world.bottom) - from - 44 - (card ? card.offsetHeight + 20 : 0))) + 'px, var(--hs-room, 100vh))');
}

/* A quest as a row: what it asks and pays, and its press: Claim, or the way to its window. */
function questRow(ctx, q, sc, hunting) {
  const pays = paysOf(q), def = QUEST_BY_ID[q.id], ready = claimHere(q), waits = ready && inTownOnly(q, ctx.peers()), gives = givesWords(q);
  return { id: 'quest-' + q.id, claim: ready && !waits, icon: pays.length ? itemIconHtml(ctx.glyphs, pays[0].item) : signHtml(ctx.glyphs, 'navBounty'), title: t('quests.one_' + q.id + '_t'), tip: plain(t('quests.one_' + q.id)),
    words: ready ? gives + (waits ? '\n' + t('quests.in_town') : '') : t('quests.one_' + q.id + '_g') + '\n' + gives, step: 'quest-' + q.id, pending: sc.pending, verb: waits ? '' : ready ? t(choicesOf(q, ctx.peers()).length ? 'quests.choose' : 'quests.claim') : (hunting && !def.visit) || !def.leads ? '' : t('tasks.view') };
}
/* A suggested action as drawn. */
const todoRow = (ctx, sc, r) => ({ id: r.id, icon: r.item ? itemIconHtml(ctx.glyphs, r.item) : r.art ? imgHtml(r.art) : signHtml(ctx.glyphs, r.glyph || 'navBounty'),
  title: r.title, words: r.words, tip: r.tip, step: r.id, pending: sc.pending, verb: r.verb, asked: askStands(sc, (townAsk(r.step) || { key: '' }).key) ? sc.msg : '' });

/* The suggestions are dear to work out (every hero's bag against its gear), and the card stands all the time in town: once an answer of the server. */
const said = new WeakMap();
function heldSuggestions(ctx, cs, sc) {
  const key = ctx.peers().map((p) => p.slot + ':' + p.read('now')).join();
  const was = said.get(cs);
  if (was && was.key === key && sc.steps) return was.rows;
  const list = suggestionsOf(ctx, cs, sc);
  said.set(cs, { key, rows: list });
  return list;
}
/* The card's lines (../next-up.js), each with the press it has in the list. */
function nextRows(ctx, cs, sc) {
  if (!nextStands(ctx)) return [];
  const quests = (questsOf(cs, ctx.peers()) || { open: [] }).open.filter((q) => claimHere(q) && !inTownOnly(q, ctx.peers()));
  /* more than one to claim is one line and one press */
  const now = quests.filter((q) => atOnce(q, ctx.peers())), all = now.length > 1 ? [{ id: 'quest-all', claim: true, icon: signHtml(ctx.glyphs, 'navBounty'), title: t('tasks.rewards'), step: 'quest-all', pending: sc.pending,
    words: listWords(now.map((q) => t('quests.one_' + q.id + '_t')), 2), verb: t('quests.claim_all') }] : [];
  return nextUp([...takenOf(ctx).map((r) => { const x = readyRow(ctx, r); return Object.assign(x, { step: x.id }); }), ...all, ...quests.filter((q) => !all.length || !now.includes(q)).map((q) => questRow(ctx, q, sc, false)),
    ...heldSuggestions(ctx, cs, sc).map((r) => todoRow(ctx, sc, r))]);
}

/** Patch the list in place. */
export function patchIronTasks(el, ctx) {
  const cs = ctx.character, tally = tallyOf(cs), h = huntingOf(cs);
  /* the Hunt Report over a hero's first task said it was paid: the icon does not announce it again */
  if (tally && !view.open && ctx.wm.isOpen('hunt-summary')) {
    const fresh = unseenOf(tally, seenOf(cs));
    if (fresh.length && fresh.every((r) => r.task === FIRST_TASK)) markSeen(cs, tally);
  }
  const on = view.open && !!tally, box = el.querySelector('.hk-tasks');
  const sc = scratchOf(cs), make = build(ctx), next = on || !tally ? [] : nextRows(ctx, cs, sc);
  cls(el, 'is-quiet', !on && !next.length);
  cls(box, 'is-next', !on && next.length > 0);
  text(box.querySelector('header > b'), t(on ? 'tasks.tasks' : 'tasks.next'));
  rows(box.querySelector('.is-next > ul'), next, { key: (r) => r.id, build: make, patch: (li, r) => { patchRow(li, r); cls(li, 'is-claim', r.claim === true); } });
  text(box.querySelector('.hh-intent-msg'), sc.msg); cls(box.querySelector('.hh-intent-msg'), 'is-asked', askUp(sc));
  if (!on) { style(box, 'max-height', ''); return; }
  const now = serverNowOf(cs) ?? Date.now();
  markSeen(cs, tally);
  roomFor(el, box, ctx.doc);

  const paid = paidTodayOf(tally, now), groups = (id) => box.querySelector('.hk-group.is-' + id), ready = takenOf(ctx);
  const held = questsOf(cs, ctx.peers()), quests = listedQuests(held, followedQuest());
  prop(groups('quest'), 'hidden', !held);
  rows(groups('quest').querySelector('ul'), quests, { key: (q) => q.id, build: make, patch: (li, q) => {
    const r = questRow(ctx, q, sc, !!h);
    patchRow(li, r); cls(li, 'is-claim', r.claim);
  } });
  const all = groups('quest').querySelector('[data-step="quest-all"]'), rest = groups('quest').querySelector('.hk-more');
  prop(all, 'hidden', quests.filter((q) => atOnce(q, ctx.peers())).length < 2); prop(all, 'disabled', sc.pending);
  text(rest, t('quests.all'));
  prop(groups('ready'), 'hidden', !ready.length);
  rows(groups('ready').querySelector('ul'), ready.map((r) => readyRow(ctx, r)), { key: (r) => r.id, build: make, patch: (li, r) => patchRow(li, Object.assign(r, { step: r.id })) });
  prop(groups('paid'), 'hidden', !paid.length);
  const bonus = bonusOf(tally, paid);
  rows(groups('paid').querySelector('ul'), paid, { key: (r) => r.claim, build: make, patch: (li, r) => {
    const task = tallyTask(r.task);
    patchRow(li, { icon: faceHtml(task && task.monster), title: t('tasks.defeated', { name: nameOfTask(r.task) }), end: t(r === bonus ? 'tasks.bonus' : r.stored.length ? 'tasks.stored' : 'tasks.claimed'),
      tip: [r === bonus ? t('tasks.bonus_tip') : '', r.stored.length ? t('tasks.stored_tip', { items: storedWords(r, itemNameFor).join(', ') }) : ''].filter(Boolean).join('\n') || null,
      words: [gold(r.gold), (r.qty > 1 ? r.qty + ' ' + itemNameFor(r.item, r.qty) : itemName(r.item)), r.cache ? itemName(r.cache) : ''].filter(Boolean).join(', ') });
    cls(li, 'is-fresh', view.fresh.has(r.claim));
  } });

  /* in a hunt what it counts for comes first, over the quests of the town (played 2026-12-30: the Rat King's count was under the fold) */
  const first = groups('held'), list = first.parentElement, over = tasksFirst(h, tally);
  if (over !== (list.firstElementChild === first)) list[over ? 'prepend' : 'append'](first);

  const todo = h ? [] : suggestionsOf(ctx, cs, sc);
  prop(groups('do'), 'hidden', !todo.length);
  const suggest = (n) => {
    const shown = todo.slice(0, n), more = groups('do').querySelector('.hk-more');
    rows(groups('do').querySelector('ul'), shown, { key: (r) => r.id, build: make, patch: (li, r) => patchRow(li, todoRow(ctx, sc, r)) });
    prop(more, 'hidden', shown.length === todo.length);
    text(more, t('tasks.more', { count: todo.length - shown.length }));
  };

  const heldBox = groups('held'), paidOf = heldBox.querySelector('.hk-paid'), left = resetWords(tally.dayEndsAt, now);
  text(paidOf.querySelector('b'), Math.min(tally.paidToday, tally.perDay) + ' / ' + tally.perDay);
  attr(paidOf, 'title', left ? t('tasks.claimed_tip', { left }) : null);
  rows(heldBox.querySelector('ul'), tally.held, { key: (x) => x.task, build: make, patch: (li, x) => {
    const task = tallyTask(x.task), kills = taskKills(cs, x), here = !h || countsIn(x, h.huntId);
    patchRow(li, { icon: faceHtml(x.monster), title: nameOfTask(x.task), words: waitLabel(tally, x, !!h) || (h && here ? '' : huntName(x.hunt)), end: kills + ' / ' + x.target,
      pct: Math.floor(100 * kills / x.target), tip: task && task.gold ? t('tasks.pays', { gold: gold(task.gold) }) : null });
    cls(li, 'is-off', !here && !x.done);
    cls(li, 'is-done', x.done);
  } });
  /* none held: the board's press stands beside the words, and the foot's link to it goes; with the day's rewards taken, when they come back */
  const none = heldBox.querySelector('.hk-none'), full = tally.paidToday >= tally.perDay, ask = !tally.held.length && !full, cache = paid.some((r) => r.cache);
  prop(none, 'hidden', tally.held.length > 0);
  text(none.querySelector('span'), t(full ? 'tasks.limit' : 'tasks.none'));
  text(none.querySelector('small'), full && left ? t('tasks.resets', { left }) : '');
  prop(none.querySelector('button'), 'hidden', !ask);
  prop(box.querySelector('.hk-link'), 'hidden', ask);
  prop(box.querySelector('footer'), 'hidden', ask && !cache);
  /* THE HUNTING TASKS STAY IN VIEW: on a short screen fewer suggestions stand over them, measured once for each room and content */
  const most = view.all || todo.length <= SUGGESTED + 1 ? todo.length : SUGGESTED, body = box.querySelector('.hk-tasks-body');
  const key = [view.all, box.style.maxHeight, el.style.cssText, quests.length, ready.length, paid.length, tally.held.length, ...todo.map((r) => r.id + r.title + r.words)].join('|');
  if (sc.fitKey === key) suggest(sc.fit);
  else {
    let n = most;
    suggest(n);
    while (!view.all && n > SUGGESTED_MIN && body.scrollHeight > body.clientHeight + 1) suggest(--n);
    if (body.clientHeight) Object.assign(sc, { fitKey: key, fit: n });
  }
  prop(box.querySelector('.hk-cache'), 'hidden', !cache);
}

/* A suggested action's press: the window it names, or the report's own press for it. */
function doTask(ctx, cs, sc, repaint, id) {
  if (id === 'quest-all') {
    const done = questsOf(cs, ctx.peers()).open.filter((q) => atOnce(q, ctx.peers())).map((q) => q.id);
    runIntent(sc, repaint, () => claimQuests(ctx.account, cs, done), t('quests.claiming'), () => '', cs);
    return;
  }
  const quest = (questsOf(cs, ctx.peers()) || { open: [] }).open.find((q) => 'quest-' + q.id === id);
  if (quest) {
    if (!claimHere(quest)) { view.open = false; showQuest(ctx, quest.id); repaint(); return; }   // the list shuts: the card it asked for stands in its place
    if (choicesOf(quest, ctx.peers()).length) { view.open = false; ctx.wm.open('quests'); repaint(); return; }   // picked there
    runIntent(sc, repaint, () => claimQuest(ctx.account, cs, quest.id), t('quests.claiming'), () => { if (deskIron(ctx.doc) && laterParts(ctx.peers()).includes('tools')) view.open = false; return ''; }, cs);   // in First Steps the next step's card says what comes next
    return;
  }
  const ready = takenOf(ctx).find((r) => 'ready-' + r.id === id);
  if (ready) { openReady(ctx, ready); return; }
  const s = sc.steps && sc.steps.get(id);
  if (!s || sc.pending) return;
  const open = (place) => { const g = targetOf(place); if (g && ctx.wm.goTo(g.win, g)) ctx.refresh(g.win); };
  if (id === 'equip') {
    /* the Inventory of the hero with the upgrade: the one on screen, else the first of its crew with one */
    const own = !Array.isArray(s.per) || s.per.some((p) => p.slot === cs.slot), at = own ? cs.slot : s.per[0].slot;
    if (at === cs.slot) ctx.wm.open('inventory'); else if (ctx.goTo) ctx.goTo(at, 'inventory');
    return;
  }
  if (id === 'choose') { openChoice(ctx, s, bagHeroOf(s, cs.slot)); return; }
  if (s.crew) { runIntent(sc, repaint, () => blessEveryHero(s.crew, null), t('town.blessing'), (r) => t('tasks.blessed', { count: r.heroes }), cs); return; }
  if (s.place) { open(s.place); return; }
  lateImport(REPORT_URL).then((m) => m.doTown(ctx, cs, sc, repaint, { id: null }, id), () => runIntent(sc, repaint, async () => ({ ok: false, error: 'network' }), '', () => '', cs));
}

/** Its presses; true when one was handled. */
export function actIronTasks(ctx, el, action, ev, btn) {
  if (ev.type !== 'click') return false;
  const cs = ctx.character, repaint = () => patchIronTasks(el, ctx);
  if (action === 'tasks-close' || action === 'tasks-all') toggleTasks(ctx);
  else if (action === 'task-more') { view.all = true; repaint(); }
  else if (action === 'quest-more') ctx.wm.open('quests');
  else if (action === 'task-board') ctx.wm.open('tally');
  else if (action === 'task-do') doTask(ctx, cs, scratchOf(cs), repaint, btn.getAttribute('data-step'));
  else return false;
  return true;
}
