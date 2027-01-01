// ════════════════════════════════════════════════════════════════════════
// src/app/character-strip.js — THE CHARACTER STRIP (week plan 16, QoL 3).
//
// One tab per open character, up to the server's concurrent limit: its role
// glyph (from the weapon), name, HP / mana / stamina as thin bars, what it is
// doing (hunting where, in town), and a badge for its waiting alerts. A press
// switches the VIEWED character (AccountSession.view): only the screen moves,
// the others keep playing on the server and keep their records and channels.
// "All characters" opens the command centre (src/shell/windows/characters.js).
//
// EVERY HERO ON THE ACCOUNT, OPEN OR NOT (Andy 2026-11-09: "refreshed ... only
// showed 3 chars"). A reload reopens the heroes THIS tab had open, so a hero it
// never opened had no tab and seemed gone. The account's other heroes stand in
// the strip too, in slot order, as the roster last read them (AccountSession.
// notOpen: the server's name, Level and doing, the same read the character list
// draws, never a client copy): dimmer, no glyph, no bars, no badge, and a Play press
// (data-app="open-hero", boot.js openHero) that opens the hero beside the others
// and shows it. A `.char-unopened`, never a `.char-tab`: a tab is an OPEN hero,
// which the menu, the coach's rings and the switch all mean by it. At the
// server's play-at-once limit the Play goes, and a press says why in one plain
// line under the strip (say). The heroes boot.js is about to open (o.soon) wait
// off the list, so no Play shows on a hero that opens a moment later.
//
// A RIGHT-CLICK (or long press) on a tab opens the one player menu (src/shell/
// context-menu.js, attached by boot.js to the viewed character's shell): the
// tab names this account's own character by the account id and its slot, so
// the party provider (src/shell/menu-providers.js) offers "Invite to party"
// (that character joins the viewed one's party at once, no accept step,
// PARTY_SPEC §1.2) and "Leave party" when it sits in one. Nothing here sends.
//
// INVITE ALL (Tyler 2026-12-20: "put an 'invite all' button at the top somewhere"; before it, only a right-click on a tab or the Hunts page
// grouped them): beside Heroes while two or more own heroes are not in one party (own-party.js companyOf), gone when they are.
//
// Built once when the game screen opens; every tab is a keyed row patched in
// place (src/render/paint.js) on any character's change, a switch, or an
// alert. Every number is the server's (src/shell/command-model.js).
// ════════════════════════════════════════════════════════════════════════
import { summaryOf } from '../shell/command-model.js';
import { rows, text, cls, attr, prop, style, element } from '../render/paint.js';
import { patchRoleGlyph, glyphSvg } from '../shell/widgets/bits.js';
import { stripUnits } from './party-unit.js';
import { markPlayer, playerTargetOf } from '../shell/context-menu.js';
import { t } from '../render/player-text.js';
import { lowerFirst } from '../render/format.js';
import { MOBILE_QUERY } from '../render/mobile-query.js';
import { uiIron } from '../render/ui-skin.js';
import { recruitsOf } from '../session/recruit-sections.js';
import { companyOf, inviteAll, inviting, inviteAsk, groupedLine } from '../shell/own-party.js';
import { refusalText } from '../shell/intent-words.js';
import { ASK_STANDS_MS } from '../shell/armed-ask.js';
import { alertWindow } from '../shell/alert-goes.js';
import { ironHud, drawnHud } from '../shell/widgets/iron-door.js';
import { withKeys } from '../shell/key-map.js';

/** THE RECRUITS' OWN PRESS (critic 2026-12-13 C1-F27: past the end card the only way to Recruit was "All characters", which did not
    sound like it): while the server's `recruits` section says an open hero's recruits are ready, the strip names them, "Recruit 3 heroes",
    beside All characters, and its press opens that window, where the one press makes them (recruits-pane.js). How many, or 0. Pure. */
export function recruitsReady(heroes) {
  for (const cs of heroes || []) {
    const o = recruitsOf(cs);
    if (o && o.ready) return o.slots.length;
  }
  return 0;
}

/* How many of a hero's waiting lines its badge's hover names before "N more". */
const BADGE_LINES = 4;
/* How long a pointed-at alert line stays marked, and how many frames the strip waits for it while the hero's screen mounts. */
const POINT_MS = 2400;
const POINT_FRAMES = 90;

/** The alerts a hero's badge counts, newest first: the alert centre's own lines (countFor counts the same ones). */
const waitingOf = (alerts, slot) => (alerts ? alerts.list().filter((a) => a.slot === slot && !a.log) : []);

/** WHAT A HERO'S BADGE COUNTS, SAID (Tyler 2026-12-20: "1 alert" on hover told him nothing): each waiting line in its own words, newest
    first, then where a click on the number goes. Null with nothing waiting. Pure. */
export function badgeTitle(lines) {
  if (!lines || !lines.length) return null;
  const said = lines.slice(0, BADGE_LINES).map((a) => a.text).filter(Boolean);
  const more = lines.length - Math.min(lines.length, BADGE_LINES);
  return said.concat(more > 0 ? [t('heroes.strip_alert_more', { count: more })] : [], [t('heroes.strip_alert_go')]).join('\n');
}

/** The menu target under a strip event: one of this account's own characters (its tab), or null. */
export function stripTargetOf(e) {
  const tab = e && e.target && e.target.closest ? e.target.closest('.char-tab[data-hs-player]') : null;
  return tab ? playerTargetOf(tab) : null;
}

/* A phone has room for one word beside the icon row at its narrowest (app.css): "Heroes", carrying the alert count.
   ONE TOP BAR (UI audit 2026-11-18 #10, UI-10): the place slot after the tabs takes the World pane's place name and Town / Home
   switch (src/app/world-pane.js). Character list and Sign out stand in the Menu on every screen (02-architecture.md 8b.4, lane/ux-first-screen-2:
   they sat beside the hero's name as links; src/data/shell-windows.js MENU_ACCOUNT), so the strip holds the heroes and All characters. */
const STRIP_HTML = '<ol class="char-tabs"></ol>'
  + '<span class="char-place"></span>'
  + '<span class="char-strip-tools">'
  + '<button type="button" class="char-invite" data-app="invite-all" title="' + t('party.invite_all_title') + '" hidden></button>'
  + '<button type="button" class="char-tool is-recruit" data-app="recruit" hidden><span class="char-tool-wide"></span><span class="char-tool-short">' + t('away.needs_recruits_go') + '</span></button>'
  + '<button type="button" class="char-tool is-all" data-app="all" aria-label="' + t('heroes.strip_all') + '" title="' + t('heroes.strip_all_title') + '"><span class="char-tool-now"></span><span class="char-tool-wide">' + t('heroes.strip_all') + '</span><span class="char-tool-short">' + t('heroes.strip_all_short') + '</span><span class="char-badge char-all-badge"></span></button></span>';

/* WHERE A HERO IS, ON ITS ROLE GLYPH (QA phone pass 2026-12-11: a phone's tabs are glyphs alone, so after the leader's Leave nothing on screen
   said the other three hunt on): a sword pip for a fight, a target for training, the Town group's castle for town; drawn where the doing line is not (app.css). */
const ROLE_HTML = '<span class="char-role" aria-hidden="true"><span class="char-roleglyph"></span><i class="char-where" hidden></i></span>';
const WHERE_GLYPH = Object.freeze({ hunting: 'uiSword', training: 'uiTarget', idle: 'uiCastle', busy: 'uiCastle' });

const TAB_HTML = '<li class="char-tab-row"><button type="button" class="char-tab" data-app="show">'
  + ROLE_HTML
  + '<span class="char-tab-main"><span class="char-tab-title"><span class="char-lead" role="img" hidden></span><b class="char-tab-name"></b></span><small class="char-tab-doing"></small>'
  + '<span class="char-bars" aria-hidden="true"><i class="char-bar is-hp"><i></i></i><i class="char-bar is-mana"><i></i></i><i class="char-bar is-stamina"><i></i></i></span></span>'
  + '<span class="char-badge" data-app="alert"></span></button></li>';

/* A hero this tab has not open: who, then Play and what the server last said of it (no glyph, no bars, no badge: nothing live).
   Play leads the second line, so a narrow strip (1280 px: the icon row takes most of it) cuts the status, never the name. */
const UNOPENED_HTML = '<li class="char-tab-row is-unopened"><button type="button" class="char-unopened" data-app="open-hero">'
  + '<span class="char-tab-main"><b class="char-tab-name"></b>'
  + '<span class="char-unopened-line"><b class="char-unopened-play"></b><small class="char-tab-doing"></small></span></span></button></li>';

/* ONE PARTY, ONE UNIT (party-unit.js; Tyler's playtest 2026-12-07: "it's not obvious to me here that i'm in a party"): a unit is one hero
   alone, or a party's heroes inside one frame headed "Party of N". Another player's seat stands in the frame as plainly not yours: no
   press, no bars, a hollow foot. */
const UNIT_HTML = '<li class="char-unit"><span class="char-unit-head" hidden></span><ol class="char-unit-heroes"></ol></li>';
const ALLY_HTML = '<li class="char-tab-row is-ally"><span class="char-ally">'
  + ROLE_HTML
  + '<span class="char-tab-main"><span class="char-tab-title"><span class="char-lead" role="img" hidden></span><b class="char-tab-name"></b></span><small class="char-tab-doing"></small></span></span></li>';

/* ?ui=iron: how often the heroes' Stamina is counted on while nothing else changes (hunting review 2026-12-23 H141: three minutes behind the plate below it). */
const STAMINA_TICK_MS = 5000;
/* How long the strip's line stays up, and how far it keeps from the screen's edge. */
const NOTE_MS = 7000;
const EDGE_PX = 8;
/* The strip's own paddings and gaps beside its tabs, in px (holdWidths). */
const STRIP_AIR_PX = 40;
/* What a phone's strip gives up, in turn, where its tabs overrun their box (fitDoing): the party's head, then the viewed hero's name. */
const PHONE_STEPS = Object.freeze(['is-headless', 'is-glyphs']);

const fill = (cur, max) => (Number.isFinite(cur) && Number.isFinite(max) && max > 0 ? Math.round(Math.max(0, Math.min(1, cur / max)) * 1000) / 10 + '%' : '0%');

/** The pip on a hero's role glyph: what the server says it is doing (assignmentOf's kind), none while that is not read yet. */
function patchWhere(el, kind, glyphs) {
  const key = WHERE_GLYPH[kind] || '';
  if (el.getAttribute('data-where') === key) return;
  el.innerHTML = key ? glyphSvg(glyphs, key) : '';
  attr(el, 'data-where', key);
  el.hidden = !key;
}

function patchTab(li, x, viewed, glyphs, uid, waiting) {
  const b = li.querySelector('.char-tab');
  attr(b, 'data-slot', String(x.slot));
  markPlayer(b, uid ? { id: uid, name: x.name, slot: x.slot } : null);
  attr(b, 'aria-pressed', String(x.slot === viewed));
  cls(b, 'is-shown', x.slot === viewed);
  cls(b, 'is-hunting', x.doing.kind === 'hunting');
  patchRoleGlyph(li.querySelector('.char-roleglyph'), x.role, glyphs);
  patchWhere(li.querySelector('.char-where'), x.doing.kind, glyphs);
  const name = li.querySelector('.char-tab-name');
  text(name, x.name);
  attr(name, 'title', x.name);
  attr(b, 'title', x.doing.text);   // the whole line, which fitDoing writes
  attr(b, 'data-short', x.doing.short || null);   // ...and its short word, where its first words are not one ("Idle in Havora")
  const v = x.vitals;
  style(li.querySelector('.is-hp > i'), 'width', fill(v.hp, v.hpMax));
  style(li.querySelector('.is-mana > i'), 'width', fill(v.mana, v.manaMax));
  style(li.querySelector('.is-stamina > i'), 'width', fill(v.staminaMs, v.staminaCapMs));
  const badge = li.querySelector('.char-badge');
  text(badge, x.alerts ? String(x.alerts) : '');
  cls(badge, 'is-on', x.alerts > 0);
  attr(badge, 'title', x.alerts ? badgeTitle(waiting) || t('door.alerts', { count: x.alerts, alerts: x.alerts }).replace(/^, /, '') : null);   // what the number counts, in each line's words
  attr(badge, 'data-slot', String(x.slot));
  attr(b, 'aria-label', x.name + ', ' + x.doing.text + (x.alerts ? t('door.alerts', { count: x.alerts, alerts: x.alerts }) : ''));
}

/** The leader's crown on a tab of a party (`lead`: this seat leads), drawn once, its words said to a reader too. */
function patchLead(li, lead, glyphs) {
  const c = li.querySelector('.char-lead');
  if (!c) return;
  if (lead && !c.firstChild) c.innerHTML = glyphSvg(glyphs, 'uiCrown');
  c.hidden = !lead;
  attr(c, 'aria-label', lead ? t('party.leader_mark') : null);
  attr(c, 'title', lead ? t('party.leader_mark') : null);
}

/** Another player's hero in this account's party: the server's name, role and whether it hunts. Not a press: it is not yours. */
function patchAlly(li, m, glyphs) {
  patchRoleGlyph(li.querySelector('.char-roleglyph'), m.role, glyphs);
  patchWhere(li.querySelector('.char-where'), m.hunting ? 'hunting' : 'idle', glyphs);
  text(li.querySelector('.char-tab-name'), m.name);
  const doing = m.hunting ? t('heroes.strip_ally_hunting') : t('heroes.strip_ally_town');
  text(li.querySelector('.char-tab-doing'), m.level === null ? doing : t('heroes.strip_level_doing', { level: m.level, doing: lowerFirst(doing) }));
  attr(li.querySelector('.char-ally'), 'title', t('heroes.strip_ally_title', { name: m.name }));
  attr(li, 'data-level', m.level === null ? null : String(m.level));
  patchLead(li, m.leader, glyphs);
}

/** A not-open hero's name: the server's, else its slot's number. */
const heroName = (x) => x.name || t('heroes.strip_no_name', { number: x.slot + 1 });

/** What the roster says of a not-open hero: its Level, and what it was doing when that is more than standing idle. The Play
    before it, the missing bars and the dashed foot say it isn't playing here, so no words do (Tyler's voice, 11-11). */
function unopenedLine(x) {
  if (!Number.isInteger(x.level)) return x.doing || '';
  return x.doing ? t('heroes.strip_level_doing', { level: x.level, doing: lowerFirst(x.doing) }) : t('heroes.strip_level', { level: x.level });
}

/** Why a not-open hero can't play now: as many heroes play as the server allows at once. */
const fullLine = (x, limit) => t('heroes.strip_full', { count: limit, name: heroName(x) });

function patchUnopened(li, x, limit, full) {
  const b = li.querySelector('.char-unopened');
  attr(b, 'data-slot', String(x.slot));
  cls(b, 'is-full', full);
  text(li.querySelector('.char-tab-name'), heroName(x));
  text(li.querySelector('.char-tab-doing'), unopenedLine(x));
  attr(li, 'data-level', Number.isInteger(x.level) ? String(x.level) : null);
  text(li.querySelector('.char-unopened-play'), full ? '' : t('controls.play'));
  attr(b, 'title', full ? fullLine(x, limit) : t('heroes.strip_play_title', { name: heroName(x) }));
}

/**
 * @param {HTMLElement} host        the strip's box (a <nav>)
 * @param {object} o
 * @param {object} o.account        the AccountSession
 * @param {object} [o.alerts]       the account's alert centre
 * @param {() => object} [o.glyphs]
 * @param {() => Set<number>} [o.soon]  the slots boot.js opens next: off the not-open list until it has tried them
 */
export function mountCharacterStrip(host, o) {
  const doc = host.ownerDocument;
  const win = doc.defaultView;
  host.className = 'char-strip';
  host.setAttribute('aria-label', t('heroes.strip_characters'));
  host.innerHTML = STRIP_HTML;
  const list = host.querySelector('.char-tabs');
  const allBadge = host.querySelector('.char-all-badge');
  /* On the page, not in the strip: a phone's strip is a size container, which would hold a fixed line inside it (app.css). */
  const note = element(doc, '<p class="char-strip-note" role="status" aria-live="polite"></p>');
  doc.body.appendChild(note);
  let noteTimer = 0;
  const glyphs = () => (o.glyphs ? o.glyphs() : {});

  /* The launcher row (a screen widget of the shell) sits over the strip's right end: keep clear of it. The new top bar's sheet keeps its own room for it. */
  function clearLaunchers() {
    const row = doc.querySelector('.hs-launchers');
    style(host, 'padding-right', row && !ironHud(doc) ? row.offsetWidth + 8 + 'px' : null);
  }

  function patch() {
    clearLaunchers();
    const viewed = o.account.viewed;
    const heroes = o.account.characters().map((cs) => ({ cs, x: summaryOf(cs, o.alerts) }));
    const all = heroes.map((h) => h.x);
    const soon = o.soon ? o.soon() : null;
    const unopened = o.account.notOpen().filter((x) => !(soon && soon.has(x.slot)));
    const limit = o.account.limit();
    const full = all.length >= limit;
    const g = glyphs();
    rows(list, stripUnits(heroes, unopened, o.account.userId || null), {
      key: (u) => u.key,
      build: () => element(doc, UNIT_HTML),
      patch: (unit, u) => {
        cls(unit, 'is-party', !!u.party);
        const head = unit.querySelector('.char-unit-head');
        head.hidden = !u.party;
        text(head, u.party ? t('heroes.strip_party', { count: u.party.size }) : '');
        rows(unit.querySelector('.char-unit-heroes'), u.members, {
          key: (m) => (m.kind === 'open' ? String(m.x.slot) : m.kind === 'unopened' ? 'unopened-' + m.x.slot : 'ally-' + m.seat),
          build: (m) => element(doc, m.kind === 'open' ? TAB_HTML : m.kind === 'unopened' ? UNOPENED_HTML : ALLY_HTML),
          patch: (li, m) => {
            if (m.kind === 'ally') return patchAlly(li, m, g);
            if (m.kind === 'unopened') return patchUnopened(li, m.x, limit, full);
            patchTab(li, m.x, viewed, g, o.account.userId, waitingOf(o.alerts, m.x.slot));
            patchLead(li, !!u.party && m.leader, g);
          },
        });
      },
    });
    const shown = all.find((x) => x.slot === viewed);
    text(host.querySelector('.char-tool-now'), shown ? shown.name : '');
    attr(host.querySelector('.char-tool.is-all'), 'title', withKeys(t('heroes.strip_all_title')));
    /* not while a reload still opens heroes (soon): their party is not read yet */
    const ib = host.querySelector('.char-invite'), pending = inviting(o.account);
    prop(ib, 'hidden', !(pending || (!(soon && soon.size) && companyOf(o.account))));
    prop(ib, 'disabled', pending);
    text(ib, pending ? t('party.invite_all_going') : t('party.split_go'));
    const recruits = recruitsReady(o.account.characters());
    const rb = host.querySelector('.char-tool.is-recruit');
    prop(rb, 'hidden', !recruits);   // written only on a change: a still strip writes nothing (fitDoing)
    text(rb.querySelector('.char-tool-wide'), recruits ? t('heroes.recruits_go', { count: recruits }) : '');
    const waiting = all.reduce((n, x) => n + x.alerts, 0);
    text(allBadge, waiting ? String(waiting) : '');
    cls(allBadge, 'is-on', waiting > 0);
    /* the Heroes badge's hover names whose lines wait, the number on each */
    attr(allBadge, 'title', waiting ? all.filter((x) => x.alerts).map((x) => t('heroes.strip_alert_hero', { name: x.name, count: x.alerts })).join('\n') : null);
    /* ?ui=iron: framed pieces over the World, each hero a portrait of one width (iron-top.js); nothing to fit */
    const iron = ironHud(doc);
    if (iron) iron.dressStrip(host, heroes, recruits);
    else if (host.querySelector('.it-heroes')) { drawnHud().undressStrip(host); fitKey = ''; fitDoing(); }   // the window became a phone's
    else fitDoing();   // last: Invite all and Recruit take room the tabs are fitted in
  }

  /* EVERY TAB'S LINE READS WHOLE, OR EVERY TAB SAYS ITS SHORT WORD (QA pass 9): the whole lines are tried, and when one would be cut the tabs
     say Hunting, Working, In town (one rule for the row, so two heroes doing the same read the same). A HERO'S NAME OUTRANKS WORDS FOUND
     ELSEWHERE (QA pass 10: four heroes at 1024 px were four icons): where the short words do not fit either, the strip is tight (app.css
     .is-tight: the place's name goes, its switch lights it; Character list and Sign out are the Menu's on every screen). Where the
     names still do not (QA pass 11: "Wen... / In to..." at 1024 px, the hero on screen cut the most), the names outrank the short words too
     (.is-names): each stands over two lines in the line's room, the viewed hero's whole before any other's. Judged again only when what decides it moves (the lines and names, and the room), so a still strip writes nothing. The room moves after a patch
     too (a hunt takes the place away, the launchers come), hence the observer. */
  const beside = Array.from(host.querySelectorAll('.char-place, .char-strip-tools'));
  const phone = win.matchMedia ? win.matchMedia(MOBILE_QUERY) : null;
  let fitKey = '';
  /* A TAB NEVER NARROWS (three blind players, 2026-12-20: "Working: Smelt Bronze Bars" became "In town", every tab beside it moved and the press
     landed on the wrong hero): each keeps the widest it has stood, slot -> px, up to its equal share of the row's room. */
  const widest = new Map();
  function holdWidths(rows) {
    const heads = Array.from(list.querySelectorAll('.char-unit-head'));
    const room = host.clientWidth - (parseFloat(host.style.paddingRight) || 0) - [...beside, ...heads].reduce((n, e) => n + e.offsetWidth, 0) - STRIP_AIR_PX;
    const now = rows.map((r) => Math.ceil(r.getBoundingClientRect().width));
    rows.forEach((r, i) => {
      const slot = r.firstElementChild.getAttribute('data-slot'), w = Math.max(widest.get(slot) || 0, now[i]);
      widest.set(slot, w);
      style(r, 'min-width', Math.max(0, Math.min(w, Math.floor(room / rows.length))) + 'px');
    });
  }
  function fitDoing() {
    const tabs = Array.from(list.querySelectorAll('.char-tab')), line = (b) => b.querySelector('.char-tab-doing');
    /* which hero is on screen decides too: its name stands, the others' are glyphs (lane/phone-strip: a long name pressed on screen kept the
       short one's fit, its party's fourth tab out of the strip at 667x375, until a resize happened to come) */
    const key = () => [host.clientWidth, host.style.paddingRight, list.childElementCount, list.querySelectorAll('.char-tab-row').length, ...beside.map((e) => e.offsetWidth), ...tabs.map((b) => (b.classList.contains('is-shown') ? '*' : '') + b.getAttribute('aria-label'))].join();
    if (key() === fitKey) return;
    const read = Array.from(list.querySelectorAll('.char-tab-name, .char-tab .char-tab-doing'));
    const cut = () => read.some((e) => e.scrollWidth > e.clientWidth);   // no slack: half a pixel over is an ellipsis ("Working: Cook Shri...")
    cls(host, 'is-names', false);
    for (const step of PHONE_STEPS) cls(host, step, false);
    const rows = tabs.map((b) => b.parentElement), small = !!phone && phone.matches;
    const loose = () => { for (const r of rows) style(r, 'min-width', ''); };
    loose();
    for (const tight of [false, true]) {
      cls(host, 'is-tight', tight);
      for (const b of tabs) text(line(b), b.title);
      if (!cut()) break;
      /* the short word is the line's head: a fight's first word (Hunting, Training), else up to its colon or comma (Working, In town, Job done), or the word the hero's own line brings (Idle) */
      for (const b of tabs) text(line(b), b.getAttribute('data-short') || b.title.match(b.matches('.is-hunting') ? /^[^\s:,]+/ : /^[^:,]*/)[0]);
      if (!cut()) break;
      cls(host, 'is-names', tight);
    }
    /* ...where the row has that room: a held tab that cuts a word beside it gives its width back */
    if (!small && !host.classList.contains('is-names')) { holdWidths(rows); if (cut()) loose(); }
    /* A PHONE KEEPS EVERY HERO A THUMB'S PRESS (QA phone pass 2026-12-11: at 667x375 in a hunt a party of four laid its fourth tab under the
       icon row, the viewed hero's name taking the room): where the tabs overrun their box, the party's head gives way first (the frame and the
       Party panel still say it), then the viewed hero's name, which the press to every hero says instead (app.css .is-glyphs) */
    if (phone && phone.matches) {
      for (const step of PHONE_STEPS) {
        if (list.scrollWidth <= list.clientWidth + 1) break;
        if (step === 'is-glyphs') cls(host, 'is-names', false);
        cls(host, step, true);
      }
      /* more heroes than the row holds: the one on screen is panned into view */
      const on = list.querySelector('.char-tab.is-shown');
      if (on) list.scrollLeft += Math.min(0, on.getBoundingClientRect().left - list.getBoundingClientRect().left) + Math.max(0, on.getBoundingClientRect().right - list.getBoundingClientRect().right);
    }
    fitKey = key();
  }
  /* a frame after the size moved: fitting inside the callback moves the strip again (a ResizeObserver loop as a phone's Chat opened) */
  const fitRoom = win.ResizeObserver ? new win.ResizeObserver(() => win.requestAnimationFrame(() => { clearLaunchers(); if (!ironHud(doc)) fitDoing(); })) : null;
  if (fitRoom) for (const e of [host, ...beside]) fitRoom.observe(e);

  const counts = win.setInterval ? win.setInterval(() => { if (!doc.hidden && host.offsetWidth && ironHud(doc)) patch(); }, STAMINA_TICK_MS) : 0;

  /* ONE PLAIN LINE under the strip, at the hero pressed: why that press opened nothing (boot.js openHero). Display only. */
  function say(slot, words, ms) {
    win.clearTimeout(noteTimer);
    text(note, words);
    cls(note, 'is-on', true);
    const tab = slot === '' ? host.querySelector('.char-invite:not([hidden])') : list.querySelector('.char-unopened[data-slot="' + slot + '"]');
    const at = (tab || host).getBoundingClientRect();
    style(note, 'left', Math.round(Math.max(EDGE_PX, Math.min(win.innerWidth - note.offsetWidth - EDGE_PX, at.left))) + 'px');
    style(note, 'top', Math.round(host.getBoundingClientRect().bottom + 4) + 'px');
    noteTimer = win.setTimeout(() => cls(note, 'is-on', false), ms || NOTE_MS);
  }

  /** A press on a not-open hero opened nothing: 'full' (every seat the server allows is taken) or 'failed' (it did not load). */
  function refused(slot, why) {
    const x = o.account.notOpen().find((h) => h.slot === slot);
    if (x) say(slot, why === 'full' ? fullLine(x, o.account.limit()) : t('heroes.strip_open_failed', { name: heroName(x) }));
  }

  /** INVITE ALL PRESSED (boot.js). A hero who trains would stop, one who did not pick Bold would hunt at Bold: said first, and the next press goes while that line stands. */
  let asked = '', askedAt = 0;
  async function invitePressed() {
    const ask = inviteAsk(companyOf(o.account)), now = win.performance.now();
    if (ask && !(ask === asked && note.classList.contains('is-on') && now - askedAt < ASK_STANDS_MS)) {
      asked = ask; askedAt = now;
      say('', ask, ASK_STANDS_MS);
      return;
    }
    asked = '';
    const press = inviteAll(o.account);
    cls(note, 'is-on', false);
    patch();
    const r = await press;
    patch();
    const line = r.c ? groupedLine(r.c, r, r.ok ? '' : refusalText(r, r.c.lead), uiIron(win.document)) : null;
    if (line && o.alerts) o.alerts.say(r.c.lead, line);   // where the alert's own press says it
  }

  /** A PRESS ON A HERO'S BADGE (boot.js; Tyler 2026-12-20: "if I click it to take me to it"): that hero is shown and its newest line is
      followed where its own button leads (alert-goes.js alertWindow), the line closed when that press would have closed it. A line whose
      button sends something is never sent from here: the line is marked on screen instead, its button left for the player. */
  function alertGo(slot) {
    const a = waitingOf(o.alerts, slot)[0] || null;
    const go = alertWindow(a, o.account.character(slot));
    return { win: go.win, done: go.done ? a.key : null, point: !go.win && a ? waitingOf(o.alerts, slot).map((x) => x.key) : null };
  }

  /** Mark the first of these alert lines that stands on screen, once the hero's screen has drawn it (the strip's press may mount it). */
  let pointRun = 0;
  function point(keys) {
    const run = ++pointRun;
    let frames = 0;
    const find = () => {
      if (run !== pointRun) return;
      const li = keys.map((k) => doc.querySelector('.hw-alert [data-alert="' + (win.CSS && win.CSS.escape ? win.CSS.escape(k) : k) + '"]')).find(Boolean);
      const row = li ? li.closest('.hw-alert') : null;
      if (!row) { if (++frames < POINT_FRAMES) win.requestAnimationFrame(find); return; }
      cls(row, 'is-pointed', true);
      if (row.scrollIntoView) row.scrollIntoView({ block: 'nearest' });
      win.setTimeout(() => cls(row, 'is-pointed', false), POINT_MS);
    };
    find();
  }

  const offs = new Map();
  function track() {
    const open = new Set(o.account.characters().map((cs) => cs.slot));
    for (const [slot, off] of offs) if (!open.has(slot)) { off(); offs.delete(slot); }
    for (const cs of o.account.characters()) if (!offs.has(cs.slot)) offs.set(cs.slot, cs.subscribe(() => patch()));
  }
  const offAccount = o.account.subscribe(() => { track(); patch(); });
  const offAlerts = o.alerts ? o.alerts.subscribe(() => patch()) : () => {};
  track();
  patch();

  return {
    patch,
    refused,
    invitePressed,
    alertGo,
    point,
    destroy() { win.clearTimeout(noteTimer); if (counts) win.clearInterval(counts); if (fitRoom) fitRoom.disconnect(); note.remove(); offAccount(); offAlerts(); for (const off of offs.values()) off(); offs.clear(); host.remove(); },
  };
}
