// ════════════════════════════════════════════════════════════════════════
// src/shell/hud-room.js — EVERY HUD PANEL STAYS REACHABLE AT EVERY DESKTOP SIZE.
//
// The friends' panel, 2026-11-01: below about 1550 px wide and 820 px tall the Hunt analyzer, and a party's Party
// panel at any height, landed 5 px above the window's foot. The bar spans the row there, so hud.js clearOfEdges had
// no left that cleared them and "stepped them down" below the bar: off a page that does not scroll, with friends' HP,
// XP per hour and Remove on it. THE RULE NOW (desktop; the phone keeps its own, hunt.css):
//   a top-corner panel ENDS ABOVE THE BAR and scrolls inside (--hs-room, read by its CSS), so the bar neither pushes it
//     nor slides for it (Tyler 10-22: the bar never travels for something else);
//   a panel the player moved is theirs, but never lies behind the bar at a smaller window: it rises clear of it;
//   the alerts and the players-online line draw over every window (.hs-screen), so THEY move: the alerts stand in the left column, on Chat's head
//     (hud.js alertSpot), else right past the panels and windows in their row, and when none clears they wait hidden, as a widget does under the
//     dock (the strip's badge still counts them). An alert never takes a press from Chat or the party.
// NOTHING DOCKS WHERE THE HERO STANDS (audit 2026-11-15 F1, F13). The camera frames the hero in the middle of the World the docked panels
// leave (shell.js insetNow), so a card hung under the centred hunt bar lay on the hero, and an alert slid past the Party panel landed there:
//   the hunt's coach card stands in the LEFT COLUMN under the top-left panels (dockCoach), a column the camera already frames beside; with
//     no room there it keeps only its title under the hunt bar, and an alert that needs the column's room folds it to its title the same way;
//   an alert takes a place clear of the hero's spot whenever one clears, and is never hidden for it; where none clears in a hunt (a laptop with
//     Chat open), the camera frames the World beside the alert, as it does beside a panel (shell.js insetNow, onSpot). The spot is also where the
//     hero is drawn (world-boot.js heroAt): in town a showpiece leans the camera off it, in a hunt the art's edge does. Walking under an alert
//     moves the alert (heroUnder).
// DOM reads and style writes only. Each writes only what changed, and reads no height of its own to set its room,
// so the size change a write causes settles in the next pass (shell.js's observer).
// ════════════════════════════════════════════════════════════════════════
import { hangFromRing, isQuest, standTip, standBeside, standApart, ringedOnHud } from './iron-tip.js'; import { cornersOf } from './iron-place.js';
import { uiIron } from '../render/ui-skin.js';
import { DOCK_CAP_MIN_PX, alertSpot, coachNeeds, liftOverBars, panelRoom, placeWidget, slideClear, stackRoom } from './hud.js';

/* A stack of alerts is never squeezed shorter than one alert with its button. */
const ALERTS_MIN_ROOM = 120;
/* The stack's width (windows.css .hw-alert-list), the narrowest it still reads at, and the count under a cut stack where its style names no line height. */
const ALERT_WIDE = 360, ALERT_NARROW = 260, COUNT_PX = 18;
const BOTTOM_BAR = 'bc';
const HUNT_BAR = 'hunt-topbar';
/* The Party panel's head and pads, a seat of four lines with its gap, the party's rule and presses under the seats (hunt.css .hp-*). */
const PARTY_FRAME_PX = 54, SEAT_PX = 105, SEAT_TIGHT_PX = 58, PARTY_FOOT_PX = 150;
/* On a phone a panel stacked under the hunt bar ends this far over the action bar, or over the World's foot (an overBar row) */
const PHONE_BAR_GAP = 2;
/* The least room the hunt's coach card docks into (its title, three lines and its foot), and a tip's width (shell.css .hs-pointer) when the
   card's own is not measured (the block offer stands wider). */
const COACH_MIN_ROOM = 120;
const COACH_WIDE = 260, OFFER_WIDE = 400, STRIP_MIN_PX = 240, STRIP_LINE_PX = 560;
/* The narrowest the docked card stands beside a bar that clips its column (its title, its lines and its foot's two presses still fit). */
export const COACH_NARROW = 232;

/* ?ui=iron: the docked card is as wide as its column where no bar crosses it (at 260 px its third line was cut under the Party's details); null keeps its own width. */
export function coachColumn(left, cw, col, bars, gap) {
  const w = col.length ? Math.floor(Math.max(...col.map((q) => q.left + q.width)) - left) : 0;
  return w > cw && !bars.some((q) => q.left < left + w + gap && q.left + q.width > left) ? w : null;
}

/** THE CARD BESIDE THE BAR (?ui=iron; final play-through 2026-12-22 s14: at 1366 the combat controls raised the action bar, whose frame
 *  reaches 9 px into the left column, and the card left the column for a strip across the field): the width the card docked at `left`,
 *  `cw` wide, takes to end one gap before the bars `bars` that cross it, or null when it needs no narrowing or that would be under
 *  COACH_NARROW. Pure. */
export function coachBeside(left, cw, bars, gap, min = COACH_NARROW) {
  if (!bars.length) return null;
  const w = Math.floor(Math.min(...bars.map((q) => q.left)) - gap - left);
  return w >= min && w < cw ? w : null;
}

/* THE PANELS A PRESS OPENS OUT OF THE ACTION BAR (QA pass 11 B: an alert lay over the stamina panel's head and "5 online" over its Buy, the Hunt summary
   open beside it, so the bar could not rise over the plates): while one is open the plates clear it, as they clear a window. Its size is watched
   (shell.js), so opening and closing one is a pass. A tooltip is not one: a plate never jumps for a hover. */
export const BAR_PANELS = '.hb-buy, .hb-drop';
/* THE FIGHT PANEL'S FOLD-OUT, OPEN (action-bar.js setPanel; critic 2026-12-21 P2-10: at 1366x768 Advanced Combat Settings opened over the Hunt
   Analyzer): it rises out of the bar's right end. Under the new interface (src/render/ui-skin.js), on a desktop, it is held short enough that a
   panel in its column keeps its row's least height (hud-widgets.js `min`) and scrolls its own rows; the panel then ends above it, as above the
   bar. The press that opens or closes it asks for the pass (ctx.place). */
export const BAR_FOLD = '.hb-plaque.is-open .hb-pl-fold';
/* THE SCREEN'S PLATES at the bottom left (src/data/hud-widgets.js): the players-online line and Chat, small (8b.4). Each slides clear of a docked
   window, is a floor to the coach's card in its column, and the alerts stand clear of it. */
const PLATES = Object.freeze(['online', 'chat-peek']);
/** Under this much room (1280x593) the Analyzer gives its two Next lines up, or its page has none (iron-hud.css .is-low-room). */
const LOW_ROOM_PX = 380;
/* the new HUD's loot feed with its six lines, its tabs and Show Loot (widgets/iron-feed.js, iron-hud.css) */
const FEED_FULL_PX = 216, FEED_LOW_PX = 144, FEED_MIN_PX = 150;
/** The feed's box as tall as it gets, its foot where it is: what is placed over three lines still stands clear once six have come (hunting review H64). Three are all
    a short, narrow screen shows: `doc` says so (shell-hud.js markSlim). */
export const fullFeed = (q, doc) => { const height = Math.max(q.height, doc && doc.querySelector('[data-hud-slim="low"]') ? FEED_LOW_PX : FEED_FULL_PX); return { ...q, top: q.top + q.height - height, height }; };
/** The feed `e` as Chat's floor, its box `q`: whole while a tip has it short. Judged short, Chat came home into the tip's place, so the feed grew back, so Chat
    left, and the page stopped between the two: a tip over the list, or its foot under the screen (hunting review 2026-12-23 H148). */
export const feedFloor = (e, q) => (e.closest('.is-short') ? fullFeed(q, e.ownerDocument) : q);
/** ?ui=iron: the dock at the screen's bottom right and the line over it (the World's zoom, iron-hud.css), their boxes by `rel`: a floor for what stands
    in their column. None with the switch off. */
export const dockBars = (doc, rel) => (uiIron(doc) ? Array.from(doc.querySelectorAll('.hi-dock, #panel-world .world-zoom:not([hidden])')).filter((e) => e.getClientRects().length).map(rel) : []);

/** ?ui=iron: the boxes the hunt bar and the frame under it (the target's, or a boss's) take at the World's top, as homeKeep hands them to the camera; one a player
    moved down the screen is no top bar. `plain`: a phone's own bar and boss frame count too; a computer's without the new look moves beside a docked window, and never takes the camera along. */
export function barBoxes(hud, fold = 0, plain = false) {
  const box = hud.getBoundingClientRect(), out = {};
  for (const [k, q] of [['plate', plain ? '.ht-bar' : '.ht-bar.is-iron'], ['target', plain ? '.hi-target:not([hidden]), .hs-boss' : '.hi-target:not([hidden])']]) for (const el of hud.querySelectorAll(q)) {
    const r = el.getBoundingClientRect(), top = Math.round(r.bottom - box.top + fold);
    if (r.height > 0 && r.top - box.top < box.height / 4) out[k] = { left: Math.round(r.left - box.left), right: Math.round(r.right - box.left), top, bottom: 0 };
  }
  return out;
}
/**
 * THE HERO IS NEVER DRAWN UNDER CHAT AT ITS HOME (game designer 2026-12-03, CONFLICTS.md): what stays docked frames the hero, what you
 * open for a moment lies over the World (Tyler 10-19). On a walked map (`on`) a home window (Chat held to the World's bottom-left, not
 * dragged off it: .is-home) adds its column to `inset` as `keep`, a strip the camera holds the hero clear of and never centres on
 * (src/world/core/camera.js). Layout boxes, so a Chat sliding in counts where it will sit and one sliding out is gone. Not in a hunt:
 * there the hero stands in the middle of the World and Chat steps aside, so opening it moves no inset (hunt-screen HS-26).
 * THE MEDALLION IS A KEEP TOO (owner 2026-12-22: a new hero stood under it at the Hearth): under ?ui=iron it and the name over it rise
 * out of the action bar's middle (`hud`: the World's HUD), so the hero is held above them. The camera still centres on the bar's edge.
 * IN A HUNT the viewed hero stands well above them and a party member behind it does not (hunting review H72): their box goes along as
 * `medal`, which lifts the party over them where the hero's own place allows (camera.js partyLift), and so do the hunt bar's and the target's
 * frame's as `plate` and `target`, for a member ahead of the hero (2026-12-26). `fold`: how much taller the bar counts than it is drawn (createPlateTall).
 */
export function homeKeep(inset, layer, on, hud = null, fold = 0) {
  let left = 0, bottom = 0, from = Infinity, to = 0;
  if (hud) {
    const box = hud.getBoundingClientRect();
    for (const el of hud.querySelectorAll('.hi-medal, .hi-medal > .hi-name')) {
      const r = el.getBoundingClientRect();
      if (r.height > 0) { bottom = Math.max(bottom, Math.round(box.bottom - r.top)); from = Math.min(from, Math.round(r.left - box.left)); to = Math.max(to, Math.round(r.right - box.left)); }
    }
  }
  if (!on) return Object.assign(inset, bottom > inset.bottom ? { medal: { left: from, right: to, top: 0, bottom } } : null, hud && barBoxes(hud, fold));
  for (const w of layer.querySelectorAll('.hs-win.is-home:not(.is-leaving)')) if (w.offsetWidth > 0 && w.offsetHeight > 0) left = Math.max(left, w.offsetLeft + w.offsetWidth);
  return left > 0 || bottom > inset.bottom ? Object.assign(inset, { keep: { left: Math.round(left), right: 0, top: 0, bottom } }) : inset;
}
/**
 * A LOW SCREEN'S HUNT PLATE folds its ground's name away while a window is open (iron-hud.css): the camera reads it at its whole height, or every
 * window opened or closed moved the World (WC-14). (el, height drawn) -> the height the camera counts.
 */
export function createPlateTall() {
  const whole = new WeakMap();
  return (el, h) => {
    const ground = el.querySelector(':scope > .ht-bar.is-iron > .ht-ground');
    if (!ground) return h;
    if (ground.offsetHeight) whole.set(el, h);
    return whole.get(el) || h;
  };
}
/**
 * A PHONE'S SHEET IS KEEP-ONLY TOO, in town and in a hunt (QA pass 14, 844x390: a sheet opened in a hunt took the coach card's cover
 * away and covered none itself, so the hero was framed 196 px right, behind it). A sheet is for a task (first-hour rulings 2026-12-03):
 * it never centres the World, but the hero is held clear of its column, on the side it stands, the camera moving only that far.
 * In town the camera takes it with the hero's next step, never as the sheet opens (world/render/canvas-backend.js frameBy, Tyler 2026-12-25).
 * `width`: the World's (the layer shares its box).
 */
export function sheetKeep(inset, layer, width) {
  const k = { left: 0, right: 0, top: 0, bottom: 0 };
  for (const w of layer.querySelectorAll('.hs-win:not(.is-floating):not(.is-modal):not(.is-leaving)')) {
    if (!(w.offsetWidth > 0 && w.offsetHeight > 0)) continue;
    if (w.offsetLeft + w.offsetWidth / 2 < width / 2) k.left = Math.max(k.left, w.offsetLeft + w.offsetWidth);
    else k.right = Math.max(k.right, width - w.offsetLeft);
  }
  return k.left > 0 || k.right > 0 ? Object.assign(inset, { keep: { left: Math.round(k.left), right: Math.round(k.right), top: 0, bottom: 0 } }) : inset;
}
/* The hero's spot around the point the camera frames: the sprite with its name plate and bars (docs/ART_DIRECTION.md §4: about 40 art px, drawn at up to x3). */
const HERO_HALF_W = 48, HERO_UP = 80, HERO_DOWN = 44;

/**
 * @param {object} o
 * @param {object} o.hud                createHud's API
 * @param {HTMLElement} o.worldHud      the World's widgets
 * @param {HTMLElement} o.screenHud     the screen's widgets (the alerts, the players online)
 * @param {HTMLElement} o.layer         the windows
 * @param {() => boolean} o.isPhone
 * @param {number} o.gap
 * @param {() => ({x: number, y: number}|null)} [o.heroAt]  where the camera frames the hero, in page px; null with no hunt on screen
 * @param {() => ({x: number, y: number}|null)} [o.heroDrawn]  where the World draws it, in page px; null before its first frame
 */
export function createHudRoom({ hud, worldHud, screenHud, layer, isPhone, gap, heroAt, heroDrawn }) {
  const relTo = (box) => { const b = box.getBoundingClientRect(); return (e) => { const q = e.getBoundingClientRect(); return { left: q.left - b.left, top: q.top - b.top, width: q.width, height: q.height }; }; };
  const worldEls = () => Array.from(worldHud.querySelectorAll('[data-hs-widget]'));
  const idOf = (e) => e.getAttribute('data-hs-widget');
  const isBar = (e) => hud.layoutOf(idOf(e)).anchor === BOTTOM_BAR;
  /* stacked under the hunt bar where it stands (a row's `below` names it) and not moved by the player: on screen only */
  const stackedUnderHuntBar = (e) => {
    const row = hud.row(idOf(e));
    return !!row && !!row.below && row.below.includes(HUNT_BAR) && !hud.isMoved(row.id) && e.offsetWidth > 0;
  };
  const setRoom = (el, r) => {
    const v = r === null || r === undefined ? '' : r + 'px';
    if (el.style.getPropertyValue('--hs-room') === v) return;
    if (v) el.style.setProperty('--hs-room', v); else el.style.removeProperty('--hs-room');
  };

  /* A panel's height with its list unsqueezed. Its own cap is what the room above it left, so reading the box alone kept a capped Tally at its 32 px
     head for good, its line out of sight (newcomer panel 2026-11-01: "Gray Wolves 1/200" never showed at 1366x768). */
  const wholeHeight = (el) => { const l = el.querySelector('.hs-tally-list, .hk-tasks-body'); return el.offsetHeight + (l ? Math.max(0, l.scrollHeight - l.clientHeight) : 0); };

  /* The bars where they sit with nothing in their way: a bar that slid for a docked window must not change whose column it crosses. */
  function barsAtHome() {
    const rel = relTo(worldHud), box = { width: worldHud.clientWidth, height: worldHud.clientHeight };
    return worldEls().filter(isBar).map((e) => {
      const q = rel(e);
      return Object.assign(q, { left: placeWidget(hud.layoutOf(idOf(e)), box, { width: q.width, height: q.height }).left });
    });
  }

  /* The open fold-outs as bars, each first held short of the panels in its column (BAR_FOLD). A style write, then its own box read back. */
  function holdFolds(rel) {
    if (!uiIron(worldHud.ownerDocument)) return [];
    const out = [];
    for (const f of worldHud.querySelectorAll(BAR_FOLD)) {
      if (!f.offsetWidth) continue;
      const q = rel(f), bottom = q.top + q.height;
      let floor = null;
      for (const e of worldEls()) {
        const L = hud.layoutOf(idOf(e)), p = rel(e);
        if (isBar(e) || !e.offsetWidth || L.anchor[0] !== 't' || !(p.left < q.left + q.width + gap && q.left < p.left + p.width + gap)) continue;
        floor = Math.max(floor ?? 0, p.top + (L.folded ? p.height : (hud.row(idOf(e)).min || [0, 0])[1]) + gap);
      }
      const v = floor === null ? '' : Math.max(0, Math.floor(bottom - floor)) + 'px';
      if (f.style.maxHeight !== v) f.style.maxHeight = v;
      out.push(rel(f));
    }
    return out;
  }

  /* ?ui=iron: the dock at the screen's bottom right and the line over it (the World's zoom, iron-hud.css) are a floor for the panels in their
     column, like a bar: the Analyzer ends above the zoom at 1366 (it lay over it by 6 px). The hunt's loot feed is the Party's floor at the bottom
     left, at the height it has when full: with the Party's details open it slid aside onto the action bar, over Supplies (review 2026-12-22 H18). */
  function dockFloor(rel) {
    const doc = worldHud.ownerDocument;
    if (!uiIron(doc)) return [];
    const out = dockBars(doc, rel), line = hud.isMoved('events') ? null : worldHud.querySelector('[data-hs-widget="events"]');
    if (line && line.offsetHeight) out.push(rel(line));   // the live event's line: the Analyzer's foot lay over half of it
    const feed = screenHud.querySelector('[data-hs-widget="chat-peek"] > .hi-feed:not(.is-town, [hidden])');
    if (!feed || !feed.offsetHeight) return out;
    const q = fullFeed(rel(feed), doc), at = placeWidget(hud.layoutOf('chat-peek'), { width: worldHud.clientWidth, height: worldHud.clientHeight }, { width: q.width, height: q.height });
    return out.concat({ ...q, left: at.left });
  }

  /* --hs-room per panel. The stack first (hud.js stackRoom: the analyzer leaves room for the Tally under it); on a desktop every
     top-corner panel then ends above the floor, and an analyzer that cannot leave the Tally its room keeps a readable height,
     the Tally taking what is left. A moved panel may sit anywhere: its room is its column's, from the top. */
  function roomForStack() {
    const phone = isPhone();
    const rel = relTo(worldHud), height = worldHud.getBoundingClientRect().height;
    const els = worldEls();
    const bars = phone ? els.filter(isBar).map(rel) : barsAtHome().concat(holdFolds(rel), dockFloor(rel));
    const room = new Map();
    const take = (el, r) => room.set(el, r === null ? (room.get(el) ?? null) : Math.min(r, room.get(el) ?? r));
    for (const row of hud.rows()) {
      const el = row.below && worldHud.querySelector('[data-hs-widget="' + row.id + '"]');
      for (const id of row.below || []) {
        const a = worldHud.querySelector('[data-hs-widget="' + id + '"]');
        if (!a) continue;
        const stacked = el && el.offsetWidth && !hud.isMoved(row.id) && !hud.isMoved(id);
        const r = stacked ? stackRoom(rel(a), phone ? rel(el) : Object.assign(rel(el), { height: wholeHeight(el) }), bars, height, gap) : null;
        const crosses = stacked && !phone && rel(el).left < rel(a).left + rel(a).width && rel(el).left + rel(el).width > rel(a).left;
        take(a, r === null && crosses ? DOCK_CAP_MIN_PX : r);
      }
    }
    for (const e of els) {
      /* THE PHONE'S OWN RULE: a panel stacked under the hunt bar (the analyzer, the Tally) ends PHONE_BAR_GAP over the action bar,
         from the top it was stacked to, where its CSS cap (hunt.css) always ended it. Over the town the hunt bar's foot is 48 px lower:
         at 667x375 the room left was under the analyzer's 120 px floor, so the floor stepped it down below the bar, off the screen
         (lane/a-training-leftovers). Its floor yields to this room on a phone (shell.js paintWidgets). The Party panel and the rest
         keep no room here (HR-8). */
      /* An overBar row (the analyzer: critic audit 2026-12-11, 34 px of numbers at 750x342) runs on to the World's foot instead; the bar
         steps beside it (hunt.css). */
      if (phone && stackedUnderHuntBar(e)) { take(e, panelRoom(rel(e), hud.row(idOf(e)).overBar ? [] : bars, height, PHONE_BAR_GAP)); continue; }
      if (phone) { if (!room.has(e)) room.set(e, null); continue; }
      const L = hud.layoutOf(idOf(e)), moved = hud.isMoved(idOf(e));
      if (L.anchor === BOTTOM_BAR || (!moved && (L.anchor[0] !== 't' || L.anchor[1] === 'c'))) continue;
      const q = rel(e);
      /* ?ui=iron: the open Chat is a floor for a panel a window pushed aside (shell.js is-beside): in town the Inventory moves the Tasks list over
         the Chat, and its last rows stood under the messages (first half hour 2026-12-23). A Chat pulled up so far that no list would fit is none. */
      const chat = e.matches('.is-beside') && layer.querySelector('[data-hs-win="chat"]'), c = chat && rel(chat);
      take(e, panelRoom(moved ? Object.assign(q, { top: 0 }) : q, c && c.top > q.top + DOCK_CAP_MIN_PX ? [...bars, c] : bars, height, gap));
    }
    for (const [el, r] of room) { setRoom(el, r); el.classList.toggle('is-low-room', r !== null && r < LOW_ROOM_PX); }
    holdSeats(phone);
  }

  /* ?ui=iron: EVERY CARD OF THE PARTY STANDS WHOLE (played 2026-12-23 at 1366x641: a friend's tank beside one's own, each with its line under the bars, made
     the list 11 px too tall, and the fourth card was off the panel with nothing to say so). Cards the room does not take stand closer together, then with a
     low mana bar, before one is left to the scroll. Judged afresh only when the room or a card's height has changed; the details, which scroll, keep their size. */
  const FITTED = new WeakMap();
  function fitCards(el, body, avail) {
    const now = () => [avail, el.className, ...Array.from(body.querySelectorAll('.hp-m'), (e) => e.offsetHeight)].join();
    if (FITTED.get(el) === now()) return;
    const at = (k) => { el.classList.toggle('is-snug', k > 0); el.classList.toggle('is-low', k > 1); return body.scrollHeight <= avail + 1; };
    if (el.classList.contains('is-expanded')) at(0); else void (at(0) || at(1) || at(2));
    FITTED.set(el, now());
  }

  /* THE PARTY PANEL HOLDS ITS SEATS (QA pass 13: four heroes' panel was cut through its last line at 1280x720 and 844x390). Where a desktop has no room
     for every seat's four lines and the party's presses, a seat takes three (hunt.css .is-tight; a phone's always does, .is-thin); where a line would be
     cut, the panel ends on the last whole seat or line and the rest is a scroll away. */
  function holdSeats(phone) {
    const el = worldHud.querySelector('[data-hs-widget="party"] > .hp-party'), list = el && el.querySelector('.hp-members');
    if (!list) return;
    const n = list.childElementCount, room = parseFloat(el.parentElement.style.getPropertyValue('--hs-room'));
    el.classList.toggle('is-tight', phone || room < PARTY_FRAME_PX + n * SEAT_PX + (n > 1 ? PARTY_FOOT_PX : 0));
    el.classList.toggle('is-thin', phone || room < PARTY_FRAME_PX + n * SEAT_TIGHT_PX);
    /* what the body may take: the panel's own cap less its head and frame, whatever it was cut to last (no height it reads is one it writes) */
    const body = list.parentElement, b = body.getBoundingClientRect(), avail = parseFloat(el.ownerDocument.defaultView.getComputedStyle(el).maxHeight) - (el.offsetHeight - body.clientHeight);
    if (!phone && uiIron(el.ownerDocument)) fitCards(el, body, avail);
    const rows = Array.from(list.children).concat(Array.from(body.children).slice(Array.from(body.children).indexOf(list) + 1)).filter((e) => e.getClientRects().length);
    const whole = Math.max(0, ...rows.map((e) => Math.ceil(e.getBoundingClientRect().bottom - b.top + body.scrollTop)).filter((y) => y <= avail));
    const v = whole && body.scrollHeight > avail + 1 ? whole + 'px' : '';
    if (body.style.maxHeight !== v) body.style.maxHeight = v;
  }

  /* A panel the player moved, clamped on screen by placeWidget, rises clear of a bar it would lie behind: a window made smaller
     spans the bar under the corner it was left in. */
  function liftMoved() {
    if (isPhone()) return;
    const rel = relTo(worldHud), bars = barsAtHome();
    for (const e of worldEls()) {
      if (!hud.isMoved(idOf(e)) || !e.offsetWidth) continue;
      const q = rel(e), top = liftOverBars(q, bars, gap);
      if (top !== Math.round(q.top)) e.style.top = top + 'px';
    }
    if (!uiIron(worldHud.ownerDocument)) liftPlates(Math.min(...bars.map((b) => b.top)) + worldHud.getBoundingClientRect().top);
  }

  /* The players-online line and small Chat stand at a set height over the bar; on an upright tablet the bar is two lines (hunt.css) and lay
     behind them, so both rise by what it covers and keep their own order. One the player moved is the player's. */
  const FOOT_PLATES = ['online', 'chat-peek'], FOOT_GAP = 8;
  /** `top`: the bar's, in page px (the World and the screen layer start at different heights). */
  function liftPlates(top) {
    const rel = relTo(screenHud), els = FOOT_PLATES.filter((id) => !hud.isMoved(id)).map((id) => screenHud.querySelector('[data-hs-widget="' + id + '"]')).filter((e) => e && e.offsetWidth);
    const rise = Math.ceil(Math.max(0, ...els.map((e) => e.getBoundingClientRect().bottom + FOOT_GAP - top)));
    if (rise > 0) for (const e of els) e.style.top = Math.round(rel(e).top - rise) + 'px';
  }

  /* Every window that is staying, and what stands outside its own box: Item Details beside the Inventory under ?ui=iron (inventory/item-place.js; at 1366
     the notices lay over its name and its Equip; hunting review 2026-12-23 H87). Its coming, going and moving asks for a pass (item-place.js tellHud). */
  const windowsUp = () => Array.from(layer.querySelectorAll('.hs-win:not(.is-leaving), .hs-win:not(.is-leaving) .iv-item.is-on'));

  /* What a plate over the World must not lie on, in the screen's px: the panels, a panel open out of the bar, and every window that is staying. A panel
     waiting under the dock is not there. The bar is the alerts' floor and the hunt bar their ceiling, not something to slide past. */
  function inTheWay() {
    const rel = relTo(screenHud);
    const panels = worldEls().filter((e) => e.offsetWidth && !isBar(e) && hud.layoutOf(idOf(e)).anchor !== 'tc' && !e.classList.contains('is-under-dock'));
    const opened = Array.from(worldHud.querySelectorAll(BAR_PANELS)).filter((e) => e.offsetWidth);
    return panels.concat(opened, windowsUp()).map((e) => Object.assign(rel(e), { id: idOf(e), win: !!e.closest('.hs-win') }));
  }

  /* THE TOWN'S COACH CARD IN ITS OWN SLOT (UI audit 2026-11-18 UI-6: hung under the icon row it lay over the Tally and reached the Town and
     Home tabs). On a desktop it stands in the World's right column, in the widget stack: under the Tally and whatever else stands there (where
     the Tally would stand when there is none), its right edge on theirs. It takes a free place and moves nothing, so the Tally stays where the
     player left it, moved or not. --coach-r / --coach-y place it from the icon row's box (it is drawn there, launcher.js), --coach-h is its room
     down to the bar, --coach-tip where it hangs from its ring (hangFromRing); with less room than a card needs it hangs under the row as before.
     A group's menu open steps it left (shell.css). */
  function dockTownCoach() {
    /* The place is kept on the row's WIDGET, not on the row: a group's menu or the card's own fold redraws the row (launcher-menu.js
       setMenu, launcher-coach.js actCoach) outside a widget pass, and a mark on the row went with it, so the card jumped back under the row. */
    const widget = screenHud.querySelector('[data-hs-widget="launchers"]');
    const host = widget && widget.querySelector('.hs-launchers');
    if (!host) return;
    const card = host.querySelector(':scope > .hs-pointer');
    let at = null, waits = false;
    if (card && !card.classList.contains('is-min') && !card.classList.contains('is-offer') && tipBeside(widget, host, card)) return;
    standApart(widget);
    if (card && !isPhone() && host.offsetWidth) {
      const hb = host.getBoundingClientRect(), wb = worldHud.getBoundingClientRect();
      const w = card.offsetWidth || COACH_WIDE, h = coachNeeds(card);
      let right = wb.right - gap;
      const shown = worldEls().filter((e) => e.offsetWidth && !isBar(e) && !e.classList.contains('is-under-dock')).map((e) => e.getBoundingClientRect());
      /* ?ui=iron: an open window is in its way too, and the dock with the zoom over it is its floor (it lay over the Supplies window's X; review 2026-12-23
         H50); it hangs from no ring, the icons it names being the dock's. Where the windows leave it no place it waits for them: they lie over the World for a moment, and its words are about the next thing to open. */
      const doc = worldHud.ownerDocument, iron = uiIron(doc), wins = iron ? [...windowsUp(), ...worldHud.querySelectorAll('.hi-supwin.is-open')].filter((e) => e.offsetWidth).map((e) => e.getBoundingClientRect()) : [];
      const pad = iron ? gap : 0, way = shown.concat(wins).filter((q) => q.left < right + pad && q.right > right - w - pad);
      let top = wb.top + gap;
      for (let moved = true, n = 0; moved && n <= way.length; n++) {
        moved = false;
        for (const q of way) if (q.top < top + h + gap && q.bottom + gap > top) { top = q.bottom + gap; moved = true; }
      }
      const tip = iron ? null : hangFromRing(host, top === wb.top + gap, right, top, w, h, shown, gap);
      right = tip ? tip.right : right;
      const bars = worldEls().filter(isBar).concat(iron ? Array.from(doc.querySelectorAll('.hi-dock, #panel-world .world-zoom:not([hidden])')) : []).map((e) => e.getBoundingClientRect()).filter((q) => q.height > 0 && q.left < right && q.right > right - w);
      const floor = (bars.length ? Math.min(...bars.map((q) => q.top)) : wb.bottom) - gap;
      if (floor - top >= (iron ? h : Math.min(COACH_MIN_ROOM, h))) at = { r: Math.round(hb.right - right), y: Math.round(top - hb.top), h: Math.floor(floor - top), tip: tip ? tip.at : null };
      /* A STEP OF THE TUTORIAL NEVER GOES QUIET for want of room (reviewed 2026-12-28): with no window in its way it lies over the Tasks list, folded away by its dash */
      if (iron && !at && isQuest(card) && !wins.length) at = { r: Math.round(hb.right - right), y: Math.round(wb.top + gap - hb.top), h: Math.floor(wb.height), tip: null };
      waits = iron && !at;
    }
    widget.classList.toggle('is-coach-waiting', waits);
    const now = at ? [at.r + 'px', at.y + 'px', at.h + 'px', at.tip === null ? '' : at.tip + 'px'].join() : ',,,';
    const keys = ['--coach-r', '--coach-y', '--coach-h', '--coach-tip'];
    if (keys.map((k) => widget.style.getPropertyValue(k)).join() !== now) {
      for (const k of keys) widget.style.removeProperty(k);
      if (at) { widget.style.setProperty('--coach-r', at.r + 'px'); widget.style.setProperty('--coach-y', at.y + 'px'); widget.style.setProperty('--coach-h', at.h + 'px'); }
      if (at && at.tip !== null) widget.style.setProperty('--coach-tip', at.tip + 'px');
    }
    widget.classList.toggle('is-coach-docked', !!at);
    widget.classList.toggle('has-coach-tip', !!at && at.tip !== null);
  }

  /* THE HUNT'S COACH CARD, DOCKED (see the header). --coach-x / --coach-y: the card's place from its host's corner (it is drawn inside the hunt
     bar's widget, hunt-topbar.js); --coach-h its room down to the bar. Reads no height of the card. */
  const coachHost = () => worldHud.querySelector('[data-hs-widget="hunt-topbar"]');
  function dockCoach() {
    dockTownCoach();
    const host = coachHost();
    if (!host) return;
    const tip = ironTip();
    if (tip && host.offsetWidth) { dockTip(host, tip); return; }
    const notes = screenHud.querySelector('[data-hs-widget="alerts"]');
    if (notes) notes.classList.remove('is-behind');
    shortFeed(false);
    host.classList.remove('is-coach-waiting');
    host.style.removeProperty('--coach-cw');
    const card = host.querySelector(':scope > .hs-pointer');
    let at = null, tight = false, strip = Infinity;
    if (card && !isPhone() && host.offsetWidth) {
      const rel = relTo(worldHud), hb = rel(host);
      const inCol = (e) => !hud.isMoved(idOf(e)) && hud.layoutOf(idOf(e)).anchor === 'tl';
      const shown = worldEls().filter((e) => e !== host && e.offsetWidth && !isBar(e) && !e.classList.contains('is-under-dock'));
      const col = shown.filter(inCol).map(rel);
      const left = col.length ? Math.min(...col.map((q) => q.left)) : gap;
      const top = col.length ? Math.max(...col.map((q) => q.top + q.height)) + gap : hb.top;
      /* the strip's room (is-coach-tight): the bar's width, short of what stands beside it (the analyzer, at 1280 px; a window in its row, Chat at its
         home at 1093 px, QA pass 13: it lay over the card's title) */
      const inRow = windowsUp().map(rel).filter((q) => q.width && q.top < hb.top + hb.height + COACH_MIN_ROOM && q.top + q.height > hb.top + hb.height);
      const mid = hb.left + hb.width / 2, beside = shown.filter((e) => !inCol(e)).map(rel).filter((q) => q.left > hb.left && q.top < hb.top + hb.height + COACH_MIN_ROOM).concat(inRow.filter((q) => q.left + q.width / 2 >= mid));
      /* ...and right of the column's panels it would lie on (live audit 2026-12-07: the strip stood over the Party panel's header for two hunts) */
      const under = col.filter((q) => q.top < hb.top + hb.height + COACH_MIN_ROOM && q.top + q.height > hb.top + hb.height).map((q) => q.left + q.width + gap);
      const l = Math.max(hb.left, ...under, ...inRow.filter((q) => q.left + q.width / 2 < mid).map((q) => q.left + q.width + gap)), r = Math.min(hb.left + hb.width, ...beside.map((q) => q.left - gap));
      for (const [k, v] of [['--coach-w', Math.floor(r - l) + 'px'], ['--coach-l', Math.ceil(l - hb.left) + 'px']]) if (host.style.getPropertyValue(k) !== v) host.style.setProperty(k, v);
      strip = r - l;
      /* the card's own width (the block offer stands wider than a tip, shell.css .is-offer) */
      const cw = host.classList.contains('is-coach-tight') ? (card.classList.contains('is-offer') ? OFFER_WIDE : COACH_WIDE) : card.offsetWidth || COACH_WIDE;   // never the strip's own width, which is the bar's
      const bars = barsAtHome().filter((q) => q.left < left + cw && q.left + q.width > left);
      /* whatever else stands in the column is the card's floor: a window, Chat at its home among them, a panel the player moved there, the players-online line. The card never
         lies on or behind one, and the game never moves Chat for it (D-1 1.3 rule 5): with no room over Chat the card is a strip under the hunt bar (is-coach-tight, shell.css). */
      const plates = PLATES.map((id) => screenHud.querySelector('[data-hs-widget="' + id + '"]:not(.is-under-dock)')).filter((e) => e && e.offsetWidth && e.offsetHeight);
      const wins = shown.filter((e) => !inCol(e)).concat(windowsUp(), plates).map(rel)
        .filter((q) => q.left < left + cw && q.left + q.width > left && q.top + q.height > top);
      const floor = Math.min(bars.length ? Math.min(...bars.map((q) => q.top)) : worldHud.clientHeight, ...wins.map((q) => q.top)) - gap;
      if (floor - top >= COACH_MIN_ROOM) at = { x: Math.round(left - hb.left), y: Math.round(top - hb.top), h: Math.floor(floor - top) };
      else tight = true;
    }
    const was = [host.style.getPropertyValue('--coach-x'), host.style.getPropertyValue('--coach-y'), host.style.getPropertyValue('--coach-h')].join();
    if (!at) { if (was !== ',,') for (const k of ['--coach-x', '--coach-y', '--coach-h']) host.style.removeProperty(k); }
    else if (was !== [at.x + 'px', at.y + 'px', at.h + 'px'].join()) { host.style.setProperty('--coach-x', at.x + 'px'); host.style.setProperty('--coach-y', at.y + 'px'); host.style.setProperty('--coach-h', at.h + 'px'); }
    host.classList.toggle('is-coach-docked', !!at);
    host.classList.toggle('is-coach-tight', tight);
    host.classList.toggle('is-coach-narrow', tight && strip < STRIP_LINE_PX);
    host.classList.toggle('is-coach-out', tight && strip < STRIP_MIN_PX);   // a window holds its row: it waits, as a plate under the dock does
  }

  /* ?ui=iron: a tip (not the block rule's offer, a decision) stands whole in the Party's column, else in the Analyzer's, else it waits (iron-tip.js).
     In its way: every panel, window and plate as it stands, the dock with the zoom over it, and what just happened to the hero (the alerts). */
  const ironTip = () => { const host = isPhone() || !uiIron(worldHud.ownerDocument) ? null : coachHost(); return host && host.querySelector(':scope > .hs-pointer:not(.is-offer)'); };
  /* A CARD STANDS BESIDE WHAT IT NAMES (Tyler 2026-12-25: "the placement of the explanations suck"; Factorio's own rework: one place for help): on a
     computer, whenever its ring is on the World or its frame, the card stands over the ringed control with a point at it. A door's card (hunt-tutorial.js
     `door`) names nothing else, so it waits for its ring; any other with no ring stands in its column as before. `box` is what the card is placed from. */
  /* an icon of the menu: over the whole menu and the lines on it, never on its other icons (Tyler 2026-12-25: "this is in a bad spot") */
  const overDock = (doc, at, rel) => {
    const r = rel(at.ring), top = at.dock ? Math.min(...[at.dock, ...doc.querySelectorAll('.hs-online, #panel-world .world-zoom')].filter((e) => e.offsetHeight).map((e) => rel(e).top)) : r.top;
    return { ...r, top, height: r.top + r.height - top };
  };
  function tipBeside(host, box, card) {
    if (card.classList.contains('is-min')) { standApart(host); return false; }   // folded, it is its title alone: in its column, never over what it names (audit 82: the leader's portrait and Level)
    const doc = worldHud.ownerDocument, at = isPhone() || !uiIron(doc) ? null : ringedOnHud(doc), rel = relTo(worldHud);
    if (!at && !card.classList.contains('is-door')) { standApart(host); return false; }
    const sup = worldHud.querySelector('.hi-supwin.is-open'), under = !!sup && !(at && sup.contains(at.ring));   // the Supplies window lies over it: it waits, unless it names a press in there
    standBeside(host, card, rel(box), at && !under && overDock(doc, at, rel), at && at.panel && rel(at.panel), worldHud.clientWidth, worldHud.clientHeight, gap, at && at.bar ? Math.max(gap, rel(at.bar).left) : gap);
    return true;
  }
  let tipWas = null;   // where the tip was read: { key, far: in the Analyzer's column, short: the loot list gave it room }
  function dockTip(host, card) {
    if (tipBeside(host, host, card)) { shortFeed(false); return; }
    const rel = relTo(worldHud), from = rel(host), home = barsAtHome(), seen = (root, of) => Array.from(root.querySelectorAll(of)).filter((e) => e.offsetWidth && e.offsetHeight);
    const shown = worldEls().filter((e) => e !== host && e.offsetWidth && !isBar(e) && !e.classList.contains('is-under-dock'));
    const inCol = (at) => shown.filter((e) => !hud.isMoved(idOf(e)) && hud.layoutOf(idOf(e)).anchor === at).map(rel);
    const party = inCol('tl'), stats = inCol('tr'), left = party.length ? Math.min(...party.map((q) => q.left)) : gap;
    const wide = coachColumn(left, COACH_WIDE, party, home, gap) ?? COACH_WIDE, narrow = coachBeside(left, wide, home.filter((q) => q.left < left + wide && q.left + q.width > left), gap);
    const w = Math.max(COACH_WIDE, ...stats.map((q) => q.width)), right = stats.length ? Math.max(...stats.map((q) => q.left + q.width)) : worldHud.clientWidth - gap;
    const things = shown.concat(windowsUp().filter((e) => e.offsetWidth && e.offsetHeight), seen(worldHud, [BAR_PANELS, BAR_FOLD, '.hi-supwin.is-open'].join()), seen(worldHud.ownerDocument, '.hi-dock, #panel-world .world-zoom:not([hidden])'), cornersOf(worldHud.ownerDocument));   // Tasks, Sound and the gold too: in the first fight they lay over the boss card's title (1366x768 in Portuguese and Polish, 2026-12-31)
    const aside = { left: party.length ? Math.max(...party.map((q) => q.left + q.width)) + gap : gap, width: COACH_WIDE };   // over the fight, where neither column has the room
    const near = { left, width: narrow ?? wide }, far = { left: right - w, width: w, far: true };
    const notes = screenHud.querySelector('[data-hs-widget="alerts"]'), behind = (on) => { if (notes) notes.classList.toggle('is-behind', on); };
    const stand = (cols, short, first = false) => {
      shortFeed(short);
      behind(first);
      const plates = seen(screenHud, PLATES.map((id) => '[data-hs-widget="' + id + '"]:not(.is-under-dock)').concat(first ? [] : '[data-hs-widget="alerts"]:not(.is-under-dock) .hw-alerts:not(.is-empty) :is(.hw-alert-list, .hw-alerts-more)').join());   // the "2 more" line under the notices too (H87)
      /* a plate stands on its foot: one that just lost lines is placed again after this pass, its foot where it was */
      const boxOf = (e) => { const q = rel(e); return hud.row(idOf(e)) && !hud.isMoved(idOf(e)) ? { ...q, top: placeWidget(hud.layoutOf(idOf(e)), { width: worldHud.clientWidth, height: worldHud.clientHeight }, q).top } : q; };
      const at = standTip(host, card, from, cols, things.map(rel).concat(plates.map(boxOf), home, from), worldHud.clientHeight, gap);
      if (at) tipWas = { key, far: !!at.far, short };
      return !!at;
    };
    /* the same tip stays where it was read; a loot list as long as it gets leaves no tip a place at 1366, so it gives up its older lines for one */
    const key = card.getAttribute('data-coach'), was = tipWas && tipWas.key === key ? tipWas : {};
    if (was.short && stand([near], true)) return;
    if (stand(was.far ? [far, near] : [near, far], false) || stand([near], true)) return;
    if (isQuest(card) && (stand([near], false, true) || stand([near], true, true) || stand([aside], false, true))) return;   // a step of the tutorial first: the notice waits behind it
    shortFeed(false);
    behind(false);
  }
  /* ?ui=iron: the loot list shows its newest lines only while a tip stands on its room (iron-hud.css .is-short) */
  function shortFeed(on) { const plate = screenHud.querySelector('[data-hs-widget="chat-peek"]'); if (plate) plate.classList.toggle('is-short', on); }

  /* An alert in the docked card's column needs the room the card stands in: the card is that strip while the alert is up (what happened
     to the hero outranks a tip) and opens again when it goes. Judged after dockCoach in the same pass, which left the card open to be measured. */
  function coachYields(alerts) {
    const host = coachHost();
    const card = host && host.classList.contains('is-coach-docked') ? host.querySelector(':scope > .hs-pointer:not(.is-min)') : null;
    if (!card) return;
    const list = alerts && alerts.querySelector('.hw-alerts:not(.is-empty) .hw-alert-list');
    if (!list) return;
    const a = alerts.getBoundingClientRect(), c = card.getBoundingClientRect();
    const bars = worldEls().filter(isBar).map((e) => e.getBoundingClientRect().top);
    const room = (bars.length ? Math.min(...bars) : worldHud.getBoundingClientRect().bottom) - gap - (c.top + card.offsetHeight + gap);
    host.classList.toggle('is-coach-tight', a.left < c.right && a.left + ALERT_WIDE > c.left && room < Math.max(ALERTS_MIN_ROOM, list.scrollHeight));
  }

  /* The band the alerts may stand in: under the hunt bar and its coach card, above the action bar. */
  function alertBand() {
    const rel = relTo(screenHud), hudBox = rel(worldHud);
    const bars = worldEls().filter(isBar).map(rel);
    const floor = (bars.length ? Math.min(...bars.map((q) => q.top)) : hudBox.top + hudBox.height) - gap;
    const tip = ironTip(), over = Array.from(worldHud.querySelectorAll('[data-hs-widget="hunt-topbar"], [data-hs-widget="hunt-topbar"] > .hs-pointer:not(.is-min)')).filter((e) => e !== tip).map(rel);
    const ceil = Math.max(hudBox.top, ...over.map((q) => q.top + q.height)) + gap;
    return { floor, ceil: Math.min(ceil, floor - ALERTS_MIN_ROOM) };
  }

  /* ?ui=iron: the feed ends before the action bar wherever that starts (--feed-w; at 1366 its prices ran into the bar's frame), down to FEED_MIN_PX. */
  function holdFeed(plate, bars) {
    const feed = bars.length ? plate.querySelector('.hi-feed') : null;
    if (!feed) return;
    const from = placeWidget(hud.layoutOf('chat-peek'), { width: screenHud.clientWidth, height: screenHud.clientHeight }, { width: FEED_MIN_PX, height: 0 }).left;
    const v = Math.max(FEED_MIN_PX, Math.floor(Math.min(...bars.map((b) => b.left)) - from - gap / 2)) + 'px';
    if (feed.style.getPropertyValue('--feed-w') !== v) feed.style.setProperty('--feed-w', v);
  }

  /* The screen's plates, after the World's panels have settled. */
  function clearPlates() {
    const alerts = screenHud.querySelector('[data-hs-widget="alerts"]');
    const plates = PLATES.map((id) => screenHud.querySelector('[data-hs-widget="' + id + '"]')).filter(Boolean);
    if (isPhone()) { if (alerts) { setRoom(alerts, null); alerts.removeAttribute('data-shown'); } return; }
    const rel = relTo(screenHud), width = screenHud.clientWidth;
    const way = /** @type {any[]} */ (inTheWay()), bars = uiIron(worldHud.ownerDocument) ? worldEls().filter((e) => isBar(e) && e.offsetWidth).map(rel) : [];   // the new HUD's feed is tall: aside it may stand on no bar
    for (const plate of plates) {
      if (!plate.offsetHeight) { plate.classList.remove('is-under-dock'); continue; }   // Chat, small, while its window is open: no box
      holdFeed(plate, bars);
      /* the live event's line stands right over the count, both where their rows put them, closer than `gap`: it is never in the count's way
         (owner 2026-12-24: a Christmas line a day ahead took "6 Players Online" off every computer) */
      const paired = idOf(plate) === 'online' && !hud.isMoved('online') && !hud.isMoved('events');
      const q = rel(plate), to = slideClear(q, paired ? way.filter((r) => r.id !== 'events') : way, width, gap);
      const onBar = to !== null && to > Math.round(q.left) && bars.some((b) => to < b.left + b.width && b.left < to + q.width && q.top < b.top + b.height && b.top < q.top + q.height);
      /* the loot feed keeps its corner: with a window over it, it waits (its lines printed across Item Details beside the Inventory; review H51) */
      const kept = plate.querySelector('.hi-feed:not(.is-town)') && to !== null && to !== Math.round(q.left);
      const left = onBar || kept ? null : to;
      plate.classList.toggle('is-under-dock', left === null);
      if (left !== null) { plate.style.left = left + 'px'; way.push(Object.assign(plate.querySelector('.hi-feed:not(.is-town)') ? fullFeed(q, plate.ownerDocument) : q, { left })); }
    }
    const lines = alerts ? Array.from(alerts.querySelectorAll('.hw-alerts:not(.is-empty) .hw-alert')) : [];
    const tip = ironTip();   // it makes way for an alert, never the other way (dockTip, below)
    if (alerts && !tip) coachYields(alerts);
    let at = null, cut = null, room = null, narrow = false;
    if (lines.length) {
      const { floor, ceil } = alertBand(), q = rel(alerts), list = lines[0].parentElement, more = /** @type {HTMLElement} */ (list.nextElementSibling);
      let pad = 0;
      /* a cut stack's count ("2 more") hangs into the gap below, 2 px off what stands there, and counts for every place that would cut the stack, showing now or not: a notice left and came back at every other pass */
      const hang = more ? Math.max(0, Math.ceil((parseFloat(getComputedStyle(more).lineHeight) || COUNT_PX) + parseFloat(getComputedStyle(more).marginTop)) + 2 - gap) : 0;
      const heights = () => { pad = rel(alerts).height - (more && more.offsetHeight ? more.offsetTop + more.offsetHeight - list.offsetTop : list.offsetHeight); return lines.map((l, i) => pad + l.offsetTop - lines[0].offsetTop + l.offsetHeight + (i < lines.length - 1 ? hang : 0)); };
      for (const e of [...worldHud.querySelectorAll('.hs-pointer'), ...screenHud.querySelectorAll('.hs-pointer')]) if (e.offsetWidth && e !== tip && !e.closest('.is-coach-waiting')) way.push(rel(e));   // a coach card, folded too
      for (const e of worldHud.querySelectorAll('.hi-medal, .hi-medal .hi-name')) if (e.offsetWidth) way.push(rel(e));   // the medallion stands over its bar, the hero's name over it (hunting review H142)
      way.push(...dockBars(worldHud.ownerDocument, rel));   // under 1280 px the menu is a row over the bar: a notice lay under it (town review T166)
      const spot = (rows, widths) => alertSpot({ rows, widths, home: q.left, ceil, floor, way, hero: [heroAt, heroDrawn].map(spotOf).filter(Boolean).concat(Array.from(worldHud.querySelectorAll('.hi-fx')).filter((e) => e.offsetWidth).map(rel)), boxWidth: width, gap, front: lines[0].dataset.kind === 'invite' && uiIron(worldHud.ownerDocument) ? way.filter((r) => !r.win) : null });   // clear of the effects where a place is
      at = spot(heights(), [ALERT_WIDE, ALERT_NARROW]);
      const thin = () => { alerts.style.setProperty('--hs-alert-w', ALERT_NARROW + 'px'); return heights(); };
      if (at && at.width === ALERT_NARROW && !alerts.style.getPropertyValue('--hs-alert-w')) at = spot(thin(), [ALERT_WIDE, ALERT_NARROW]);   // judged at the full width's height: its lines wrap taller, and it lay on the action bar until the next pass
      if (!at && alerts.style.getPropertyValue('--hs-alert-w')) {   // narrow, its lines wrap and stand taller: one narrow moment while Item Details opened hid it for as long as the window stood, with room for it at its full width
        alerts.style.removeProperty('--hs-alert-w');
        at = spot(heights(), [ALERT_WIDE]); if (!at) thin();
      }
      narrow = at ? at.width === ALERT_NARROW : alerts.style.getPropertyValue('--hs-alert-w') !== '';   // hidden, it keeps its width: a place judged at one height is never taken at another
      if (at && at.rows < lines.length) cut = at.rows;
      room = Math.floor(cut ? at.height - pad - hang : floor - ceil);
    }
    if (alerts) {
      setRoom(alerts, room);
      const w = narrow ? ALERT_NARROW + 'px' : '';
      if (alerts.style.getPropertyValue('--hs-alert-w') !== w) { if (w) alerts.style.setProperty('--hs-alert-w', w); else alerts.style.removeProperty('--hs-alert-w'); }
      if (alerts.getAttribute('data-shown') !== (cut && String(cut))) { if (cut) alerts.setAttribute('data-shown', cut); else alerts.removeAttribute('data-shown'); }   // the lines in view, of more (widgets/alerts.js says how many wait)
      alerts.classList.toggle('is-under-dock', lines.length > 0 && !at);
      if (at) { alerts.style.left = at.left + 'px'; alerts.style.top = at.top + 'px'; }
    }
    if (tip && at) dockTip(coachHost(), tip);
  }

  /* The hero's spot round the point `of` answers, in the screen's px. */
  function spotOf(of) {
    const at = of ? of() : null, b = screenHud.getBoundingClientRect();
    return at && { left: at.x - b.left - HERO_HALF_W, top: at.y - b.top - HERO_UP, width: 2 * HERO_HALF_W, height: HERO_UP + HERO_DOWN };
  }
  /* Do the alerts lie on that spot (a desktop's)? */
  function lieOn(of) {
    const list = isPhone() ? null : screenHud.querySelector('[data-hs-widget="alerts"]:not(.is-under-dock) .hw-alerts:not(.is-empty) .hw-alert-list');
    const h = list && spotOf(of);
    if (!h) return false;
    const q = relTo(screenHud)(list);
    return h.left < q.left + q.width && q.left < h.left + h.width && h.top < q.top + q.height && q.top < h.top + h.height;
  }

  return { roomForStack, liftMoved, clearPlates, dockCoach, /** Has the hero walked under the alerts? */ heroUnder: () => lieOn(heroDrawn), /** Do they lie where the camera frames it? */ onSpot: () => lieOn(heroAt) };
}
