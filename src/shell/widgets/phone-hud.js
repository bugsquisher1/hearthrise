// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/phone-hud.js — THE PHONE'S HUD, DRAWN FOR A HAND (Tyler 2026-12-27: "build the UI specifically for phones"; the approved
// prototype; src/render/phone-look.js). The World fills the page. Over its top stand the place and the gold; at the bottom, always in the
// same place, the account's four heroes over Character, Inventory, the Hearth, Chat and Menu; on them the box that says what the hero on
// screen does (./phone-strip.js). Fetched by ./iron-door.js for a page that draws the new phone look and by nothing else.
//
// THE BOTTOM STAYS while a page made for the phone is up (PAGES): the page ends above it, the lit press names it, and the Hearth leads back to
// the World. Every other window still takes the whole page, with its own X, until it is drawn for the phone. <html data-ph-page> says which.
// ONE SHEET AT A TIME (<html data-sheet>, so it stands through a change of hero: the shell is mounted again):
//   menu   every window, a page of its own
//   hero   the hero's action bar (iron-bar.js) with its head, from a press on the lit face
//   hunt   the Analyzer (iron-analyzer.js), from the box
// The widgets keep their own markup, presses and patches. Every number is the envelope's. It sends nothing and keeps nothing.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import '../../data/text/late/yard.js';
import '../../data/text/late/phone.js';
import { attr, cls, text, prop, style, element, markup } from '../../render/paint.js';
import { whole, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { sheetLink } from '../../render/ui-skin.js';
import { outfitSprite } from '../../data/hunt-outfits.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';
import { heroSprite, heroDye } from '../../session/hero-look.js';
import { heroVitalsOf } from '../../session/character-sections.js';
import { huntOf, serverNowOf, staminaOf } from '../../session/hunt-sections.js';
import { partyPeopleOf } from '../../session/party-sections.js';
import { goldOf, nameOf } from '../../session/item-sections.js';
import { vitalsNow } from '../hud-predict.js';
import { trainingNowOf } from '../training-now.js';
import { trainingOf } from '../../data/training.js';
import { openJobOf } from '../../session/trade-sections.js';
import { upgradesFor } from '../gear-use.js';
import { launcherRows, rowOffered, glyphSvg } from '../launcher.js';
import { barPlan } from '../launcher-menu.js';
import { DOCK_ICONS, dockPlan } from '../iron-dock.js';
import { marksFor } from '../ready-marks.js';
import { rosterOf, liveRoster } from './party-panel.js';
import { FACE, ownHeroOf, paintBust } from './iron-party.js';
import { medalHtml, patchMedal } from './iron-medal.js';
import { ironMarks } from './hunt-topbar.js';
import { patchTowerBar } from './tower-bar.js';
import { unreadOf } from './iron-feed.js';
import { mountStrip } from './phone-strip.js';
import { leadTo } from './phone-lead.js';
import { moreStand, mountMore } from './phone-more.js';
import { hudSheet } from './iron-hud-sheet.js';

const STAMP = new URL(import.meta.url).search;
const SHEET_FILES = Object.freeze([['phone', new URL('../../styles/phone.css', import.meta.url).href + STAMP], ['phone-hud', new URL('../../styles/phone-hud.css', import.meta.url).href + STAMP], ['phone-pages', new URL('../../styles/phone-pages.css', import.meta.url).href + STAMP], ['phone-moments', new URL('../../styles/phone-moments.css', import.meta.url).href + STAMP], ['phone-lists', new URL('../../styles/phone-lists.css', import.meta.url).href + STAMP], ['phone-side', new URL('../../styles/phone-side.css', import.meta.url).href + STAMP]]);
const SHEETS = Object.freeze(['hero', 'hunt', 'menu']);
/* a window is a page that ends above the bottom, which stays; not a question that waits for its answer, nor the report, which has its own way on (../window-fit.js isPage) */
const ACTION = 'configure-action', isPage = (w) => !w.classList.contains('is-modal') && w.dataset.hsWin !== 'hunt-summary';
/* the presses beside the Hearth: the window, its place and its picture (phone-hud.css) */
const NAV = Object.freeze([['character', 'l'], ['inventory', 'l'], ['chat', 'r'], ['menu', 'r']]);
const GRIP = 30, DRAG = 50;   // px of a sheet's head that hold its handle, and how far down a drag puts it away
const SHEET_SETTLES_MS = 350;   // a sheet takes no press while it slides up under the finger that raised it
const labelOf = (id) => SHELL_WINDOWS.find((w) => w.id === id).label;
const share = (cur, max) => (Number.isFinite(cur) && Number.isFinite(max) && max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0);

/* what one hero is at: its own record's word, or for a friend's seat only whether it hunts */
function doingOf(cs, hunting) {
  const h = cs ? huntOf(cs) : null;
  if (h && !h.ended) return trainingOf(h.huntId) ? 'train' : 'hunt';
  return cs ? (openJobOf(cs) ? 'work' : 'town') : hunting ? 'hunt' : 'town';
}

/**
 * The faces along the bottom: the party's seats, then the player's other open heroes. Each { key, name, slot (null: a friend's), on (the hero
 * shown), hp, hpMax, mana, manaMax, doing ('hunt', 'train', 'work' or 'town'), look: { sprite, dye } or null }. Pure over the sections.
 */
export function facesOf(ctx) {
  const cs = ctx.character, r = liveRoster(cs, rosterOf(cs)), people = partyPeopleOf(cs), out = [], seen = new Set();
  const lookOf = (c) => ({ sprite: heroSprite(c), dye: heroDye(c) });
  for (const m of r.members) {
    const own = ownHeroOf(ctx, m, r.selfSeat), who = people.get(m.seat);
    if (own) seen.add(own.slot);
    /* an own hero's bars are its own record's in town, where a seat says no mana */
    const v = own && own.cs && !m.hunting ? heroVitalsOf(own.cs) : m;
    out.push({ key: own ? 'h' + own.slot : 's' + m.seat, name: m.name, slot: own ? own.slot : null, on: m.seat === r.selfSeat, hp: v.hp, hpMax: v.hpMax, mana: v.mana, manaMax: v.manaMax, doing: doingOf(own && own.cs, m.hunting),
      look: own && own.cs ? lookOf(own.cs) : { sprite: outfitSprite(m.outfit || null, m.role, m.weapon), dye: (who && who.dye) || null } });
  }
  for (const c of ctx.peers()) {
    if (seen.has(c.slot)) continue;
    const v = heroVitalsOf(c);
    out.push({ key: 'h' + c.slot, name: nameOf(c) || '', slot: c.slot, on: c === cs, hp: v.hp, hpMax: v.hpMax, mana: v.mana, manaMax: v.manaMax, doing: doingOf(c, false), look: lookOf(c) });
  }
  return out;
}

/** The place line: { name, facts } — the ground with its Depth and Risk, the training, or the town. Pure over the sections. */
export function placeOf(cs) {
  const train = trainingNowOf(cs, serverNowOf(cs)), h = huntOf(cs);
  if (train) return { name: t(train.place === 'yard' ? 'yard.yard' : 'yard.home'), facts: '' };
  if (!h || h.ended) return { name: t('door.town'), facts: '' };
  const ground = h.huntId && HUNT_INDEX[h.huntId], m = ironMarks(cs, h.huntId);
  return { name: ground ? ground.name : t('hud.hunting'), facts: m.depth && t('hud.depth') + ' ' + m.depth };
}

/** The control on screen that leads to `el`, one this look keeps out of sight. The coach's ring lands there. A window: its line in the menu while the menu
    is up, its press at the bottom, its press in the box, else Menu. A hero's row in the party: its face. The action bar: the face of the hero shown, which
    raises it. The hunt's plate and its Analyzer: their presses in the box. Null when nothing stands for it. */
export function standFor(doc, el) {
  const see = (q) => { const e = doc.querySelector(q); return e && e.getClientRects().length ? e : null; }, box = el.closest('[data-hs-widget]'), of = box && box.getAttribute('data-hs-widget');
  const win = el.closest('.hk-tasks, [data-hs-widget="tally"]') ? 'tally' : el.closest('.hs-launchers') && el.getAttribute('data-hs-open');
  if (win) return see('.ph-menu [data-hs-open="' + win + '"]') || see('.ph-base [data-win="' + win + '"]') || see('.ph-strip [data-win="' + win + '"]') || see('.ph-base [data-win="menu"]');
  if (el.matches('[data-hs-act="rare-home"]')) return see('.rr-back:not([hidden])');   // a find open on the report covers its Return to Town: Back first
  if (!box || box.getClientRects().length && of !== 'hunt-topbar') return moreStand(el);
  const faces = [...doc.querySelectorAll('.ph-face')], face = faces.find((f) => f.classList.contains('is-on')) || null;
  if (face) attr(face, 'data-bar', of === 'action-bar' ? '1' : null);   // the ring asks for the bar behind this face (coach-ring.js doorWords)
  if (of === 'action-bar') return face;
  if (of === 'hunt-topbar') return see(el.closest('[data-hs-act="leave"]') ? '.ph-strip :is([data-ph="leave"], [data-ph="go"]):not([hidden])' : el.closest('[data-hs-act="details"]') ? '.ph-strip [data-ph="analyzer"]' : '.ph-strip > .ph-box');
  if (of === 'analyzer') return see('.ph-strip [data-ph="analyzer"]');
  const name = of === 'party' && el.querySelector('.hp-name');
  return name ? faces.find((f) => f.getAttribute('aria-label') === name.getAttribute('title')) || null : null;
}

/* no hero's name in the title of the account's and the party's pages, nor of Character, whose figure carries it (Tyler 2026-12-31: nothing twice; the lit face says who is shown) */
const OURS = new Set(['character', 'quests', 'hunt-party', 'friends', 'clan', 'honor', 'settings', 'report', 'patch-notes', 'credits', 'account', 'plan-share', 'inspect', 'report-player']);
const DOING = Object.freeze({ train: 'away.ir_st_train', work: 'away.ir_st_work', town: 'away.ir_st_town' });
const faceHtml = '<button type="button" class="ph-face"><canvas width="' + FACE + '" height="' + FACE + '" aria-hidden="true"></canvas><i class="ph-gauge is-hp" aria-hidden="true"><u></u></i><i class="ph-gauge is-mana" aria-hidden="true"><u></u></i><b></b></button>';
const navHtml = (side) => NAV.filter((n) => n[1] === side).map(([id]) => '<button type="button" class="ph-nav" data-ph="nav" data-win="' + id + '"><i aria-hidden="true"></i><em hidden></em><span></span></button>').join('');
const headHtml = '<header class="ph-head"><canvas width="' + FACE + '" height="' + FACE + '" aria-hidden="true"></canvas><h2></h2><span class="ph-lv"></span><dl>'
  + ['hp', 'mana', 'stam'].map((k) => '<div class="is-' + k + '"><dt></dt><dd></dd></div>').join('') + '</dl></header>';

/* On a computer a word leads and windows share pictures. Here the picture leads, so each window has its own. */
const PICTURES = Object.freeze({ 'hunt-party': 'uiHelm', tower: 'uiCastle', daily: 'uiGift', quests: 'uiQuests', 'patch-notes': 'uiBook', 'plan-share': 'uiMap' });
/* MENU: every window the hero has, by its picture, four across; what waits in one is marked. The dock's own come first (iron-dock.js), then each group's. */
function menuHtml(ctx) {
  const rows = launcherRows(ctx), talents = ctx.wm.row('talents'), plan = dockPlan(barPlan(rows), rowOffered(talents, ctx.character) ? talents : null), marks = marksFor(ctx), here = NAV.map((n) => n[0]);
  const n = (id) => marks.filter((m) => m.win === id).reduce((sum, m) => sum + m.n, 0), mark = (id) => (n(id) ? '<em>' + (n(id) > 99 ? '99+' : n(id)) + '</em>' : '');
  const cell = (attrs, picture, label, id) => '<button type="button" class="ph-cell" ' + attrs + '><span class="ph-pic">' + picture + '</span>' + mark(id) + '<b>' + esc(label) + '</b></button>';
  const line = (r) => cell('data-hs-open="' + esc(r.id) + '"', glyphSvg(ctx.glyphs, PICTURES[r.id] || r.glyph), r.label, r.id)
    + (r.menuTabs || []).map((m) => cell('data-ph="tab" data-win="' + esc(r.id) + '" data-tab="' + esc(m.tab) + '"', glyphSvg(ctx.glyphs, m.glyph), m.label, '')).join('');
  return '<div class="ph-cells">' + plan.sockets.filter((r) => !here.includes(r.id)).map((r) => cell('data-hs-open="' + esc(r.id) + '"', '<i data-nav="' + esc(DOCK_ICONS[r.id] || '') + '"></i>', r.label, r.id)).join('')
    + plan.words.map((e) => e.rows.filter((r) => !here.includes(r.id)).map(line).join('')
      + (e.group.account || []).map((p) => cell('data-app="' + esc(p.app) + '"', glyphSvg(ctx.glyphs, p.glyph), t(p.iron), '')).join('')).join('') + '</div>';
}

const SPOT_MS = 12000;   // how long a press keeps its spot clear of Skip Tutorial: one press there takes nothing, the next one counts
let spot = { x: 0, y: 0, at: -Infinity };   // the last press, however late the page draws Skip Tutorial under it. Kept past this HUD: recruited heroes and another hero's face mount it afresh

/** Mount the phone's HUD over the shell's windows. { patch(), foot(), destroy(), sheet(id) } */
export function mountPhoneHud(ctx, worldHud) {
  const doc = ctx.doc, page = doc.documentElement;
  hudSheet(doc);
  for (const [name, href] of SHEET_FILES) if (!doc.querySelector('link[data-ui-sheet="' + name + '"]')) doc.head.appendChild(sheetLink(doc, name, href));
  const root = element(doc, '<div class="ph"><header class="ph-top"><span class="ph-place"><b></b><span></span></span><span class="ht-tower ph-climb" role="timer" hidden><b class="ht-floor"></b><span class="ht-floor-left"></span></span>'
    + '<span class="ph-scenes" role="group" aria-label="' + t('controls.show') + '" hidden>' + [['town', t('door.town')], ['home', t('door.home')]].map(([x, word]) => '<button type="button" class="ph-scene" data-ph="scene" data-scene="' + x + '" aria-pressed="false">' + word + '</button>').join('') + '</span>'
    + '<em class="ph-gold"><i aria-hidden="true"></i><u></u></em></header>'
    + '<section class="ph-menu" role="menu"><header class="ph-title"><h2></h2></header><div class="ph-scroll"></div></section>'
    + '<nav class="ph-base" aria-label="' + t('shell.windows') + '"><i class="ph-fire" aria-hidden="true"></i><div class="ph-side is-l"></div><div class="ph-side is-r"></div><div class="ph-navs is-l">' + navHtml('l') + '</div><div class="ph-navs is-r">' + navHtml('r') + '</div>'
    + '<button type="button" class="ph-hearth" data-ph="world"><span class="ph-medal" aria-hidden="true">' + medalHtml() + '</span><b></b></button></nav></div>');
  const strip = mountStrip(ctx), shell = worldHud.parentElement, more = mountMore(doc, shell);
  root.insertBefore(strip.el, root.querySelector('.ph-menu'));
  shell.appendChild(root);   // over the windows: a page drawn for the phone ends above the bottom (phone-hud.css)
  const hearth = root.querySelector('.ph-hearth'), menu = root.querySelector('.ph-menu'), medal = root.querySelector('.hi-medal'), menuPress = root.querySelector('.ph-nav[data-win="menu"]');
  /* the hearth is one press, the way back to the World: the medallion's own words and hook stay the action bar's */
  for (const a of ['data-hs-act', 'data-coach-hook', 'role', 'aria-label']) medal.removeAttribute(a);
  const menuWord = (barPlan(launcherRows(ctx)).map((e) => e.group).find((g) => g && g.id === 'menu') || { label: '' }).label;
  attr(menu, 'aria-label', menuWord); text(menu.querySelector('h2'), menuWord);
  for (const b of root.querySelectorAll('.ph-nav')) text(b.lastChild, b === menuPress ? menuWord : labelOf(b.getAttribute('data-win')));

  let settling = /** @type {any} */ (0), tall = 0;
  const up = () => page.getAttribute('data-sheet') || '';
  function sheet(id) {
    attr(page, 'data-sheet', SHEETS.includes(id) ? id : null);
    if (id === 'hunt' && !ctx.hud.isShown('analyzer')) ctx.show('analyzer');
    cls(page, 'is-sheet-new', !!up());
    clearTimeout(settling);
    settling = setTimeout(() => cls(page, 'is-sheet-new', false), SHEET_SETTLES_MS);
    patch();
    ctx.place();
  }

  const sceneOf = (b) => /** @type {HTMLElement | null} */ (doc.querySelector('[data-world-choice="' + b.getAttribute('data-scene') + '"]'));

  function face(b, f) {
    paintBust(doc, b.firstChild, f.look.sprite, f.look.dye);
    const own = f.slot !== null;
    attr(b, 'data-ph', f.on ? 'hero' : own ? 'show' : null);
    attr(b, 'data-app', own && !f.on ? 'open-hero' : null);
    attr(b, 'data-slot', own ? String(f.slot) : null);
    attr(b, 'aria-label', f.name);
    attr(b, 'aria-pressed', f.on ? 'true' : 'false');
    cls(b, 'is-on', f.on);
    cls(b, 'is-low', share(f.hp, f.hpMax) > 0 && share(f.hp, f.hpMax) < 0.3);
    prop(b, 'disabled', !own);
    style(b.querySelector('.is-hp > u'), 'width', (share(f.hp, f.hpMax) * 100).toFixed(1) + '%');
    style(b.querySelector('.is-mana > u'), 'width', (share(f.mana, f.manaMax) * 100).toFixed(1) + '%');
    attr(b, 'data-doing', f.doing);
    text(b.lastChild, DOING[f.doing] ? t(DOING[f.doing]) : b.classList.contains('is-low') ? t('phone.low_health') : '');
  }
  function side(box, list) {
    while (box.childElementCount > list.length) box.lastChild.remove();
    while (box.childElementCount < list.length) box.appendChild(element(doc, faceHtml));
    list.forEach((f, i) => face(box.children[i], f));
  }
  /* the viewed hero's head over its action bar: put back whenever the bar is built again */
  function head(v) {
    const bar = worldHud.querySelector('.hi-bar');
    if (!bar) return;
    let el = bar.querySelector(':scope > .ph-head');
    if (!el) {
      el = element(doc, headHtml);
      bar.prepend(el);
      bar.append(element(doc, '<footer class="ph-barfoot"><button type="button" class="hh-tool" data-hs-act="hi-fold" data-x="hb.controls">' + t('ironhud.combat_rules') + '</button><button type="button" class="hh-tool" data-hs-open="inventory">' + esc(labelOf('inventory')) + '</button></footer>'));
      for (const [k, key] of [['hp', 'hud.hp'], ['mana', 'hud.mana'], ['stam', 'hud.stam_head']]) text(el.querySelector('.is-' + k + ' > dt'), t(key));
    }
    attr(bar.querySelector('.ph-barfoot > [data-x]'), 'aria-pressed', String(bar.classList.contains('has-controls')));
    const cs = ctx.character;
    paintBust(doc, el.firstChild, heroSprite(cs), heroDye(cs));
    text(el.querySelector('h2'), nameOf(cs) || '');
    text(el.querySelector('.ph-lv'), Number.isFinite(v.level) ? t('heroes.strip_level', { level: v.level }) : '');
    const of = (a, b) => (Number.isFinite(a) && Number.isFinite(b) ? whole(a) + ' / ' + whole(b) : '–');
    text(el.querySelector('.is-hp > dd'), of(v.hp, v.hpMax));
    text(el.querySelector('.is-mana > dd'), of(v.mana, v.manaMax));
    const stam = staminaOf(cs);
    text(el.querySelector('.is-stam > dd'), stam && Number.isFinite(stam.shownMs) ? shortTime(stam.shownMs) : '–');
  }

  /* which page is up: one drawn for the phone, 'other' for a window that takes the whole page, or none */
  function pageUp() {
    const wins = [...shell.querySelectorAll('[data-hs-layer] > .hs-win:not(.is-leaving)')], top = wins.find((w) => w.dataset.hsWin === ACTION) || wins[wins.length - 1];
    return !wins.length ? '' : wins.every(isPage) ? top.dataset.hsWin : 'other';
  }
  const mark = (win, n) => { const em = root.querySelector('.ph-nav[data-win="' + win + '"] > em'); prop(em, 'hidden', !n); text(em, n > 99 ? '99+' : n ? String(n) : ''); };

  let trained = /** @type {boolean | null} */ (null);
  function patch() {
    const cs = ctx.character;
    if (!cs) return;
    /* a training that starts shows in the box: its page has nothing left to ask */
    const trains = !!trainingNowOf(cs, serverNowOf(cs));
    if (trains && trained === false) ctx.wm.dismiss('training');
    trained = trains;
    const place = placeOf(cs), gold = goldOf(cs), faces = facesOf(ctx), half = Math.ceil(faces.length / 2), v = vitalsNow(cs, heroVitalsOf(cs)), open = pageUp(), h = huntOf(cs);
    const away = !!h && !h.ended, train = away && !!trainingOf(h.huntId), scenes = root.querySelector('.ph-scenes');
    attr(page, 'data-ph-page', open || (up() === 'menu' ? 'menu' : null)); more.page(open);
    const top = open && open !== 'other' ? shell.querySelector('.hs-win[data-hs-win="' + open + '"] > .hs-win-head') : null;
    /* the page says whose it is, unless its own head does */
    if (top) {
      const mine = top.querySelector(':scope > .ph-hero') || top.appendChild(Object.assign(ctx.doc.createElement('span'), { className: 'ph-hero' })), name = nameOf(cs) || '';
      text(mine, OURS.has(open) || [...top.childNodes].some((n) => n !== mine && n.textContent.includes(name)) ? '' : name);
    }
    /* in town the line is the World's own Town and Home presses (src/app/world-pane.js), which stand in the strip this look hides; with only Town to see, a name */
    let views = 0;
    for (const b of scenes.children) { const go = sceneOf(b), off = !go || go.hidden; attr(b, 'aria-pressed', go ? go.getAttribute('aria-pressed') : 'false'); prop(b, 'hidden', off); if (!off) views++; }
    prop(scenes, 'hidden', away || views < 2); prop(root.querySelector('.ph-place'), 'hidden', !scenes.hidden);
    text(root.querySelector('.ph-place > b'), place.name); text(root.querySelector('.ph-place > span'), place.facts);
    patchTowerBar(root.querySelector('.ph-climb'), cs, h);
    text(root.querySelector('.ph-gold > u'), gold === null ? '' : whole(gold)); prop(root.querySelector('.ph-gold'), 'hidden', gold === null);
    side(root.querySelector('.ph-side.is-l'), faces.slice(0, half)); side(root.querySelector('.ph-side.is-r'), faces.slice(half));
    patchMedal(medal, root, cs, { hp: share(v.hp, v.hpMax), mana: share(v.mana, v.manaMax), xp: Number.isFinite(v.xpPct) ? Math.max(0, Math.min(1, v.xpPct)) : null, level: v.level, name: '', lines: null }, ctx.now());
    text(hearth.lastChild, t(away && !train ? 'battle.hunt' : 'door.town'));
    cls(hearth, 'is-on', !open && !up());
    cls(root, 'is-quiet', !!open && open !== 'other' && !shell.querySelector('.hs-win .hs-pointer'));   // no lesson on this page: its ring waits for the World
    for (const b of root.querySelectorAll('.ph-nav')) { const id = b.getAttribute('data-win'); attr(b, 'aria-pressed', String(b === menuPress ? up() === 'menu' : open === id)); }
    const picks = upgradesFor(cs), marks = marksFor(ctx).filter((m) => m.win !== 'chat');
    mark('inventory', picks ? picks.picks.length : 0); mark('chat', unreadOf(ctx.account && ctx.account.social)); mark('menu', marks.reduce((n, m) => n + m.n, 0));
    strip.patch(); attr(page, 'data-ph-hunt', strip.el.querySelector('.ph-figs').hidden ? null : '');
    leadTo(doc);
    head(v);
    if (up() === 'menu') markup(menu.lastElementChild, menuHtml(ctx));
    if (up() === 'hunt' && (!away || train)) attr(page, 'data-sheet', null);   // the hunt is over: its Analyzer left with it
    if (up() && open) attr(page, 'data-sheet', null);   // a window's page took its place: closing it lands on the World
    /* the coach's card stands on the box, however tall it is now */
    const now = strip.el.offsetHeight;
    if (now !== tall) { tall = now; style(page, '--ph-strip', now + 'px'); ctx.place(); }
  }

  /* A press outside the sheet that is up puts it away; a press that opens a window leaves nothing up behind it. */
  /* heard on the way down: a press on another hero's face mounts this HUD afresh before the page itself would hear it */
  let calm = 0;   // a double tap on Shop, or on a report's Return to Town, never lands on what came under the finger (Skip Tutorial ended the tutorial at once, played 2026-12-31)
  function onPress(e) {
    const at = e.target.closest ? e.target : null;
    if (!at) return;
    if (e.isTrusted && at.closest('[data-hs-act="quest-skip"]') && e.timeStamp - spot.at < SPOT_MS && Math.hypot(e.clientX - spot.x, e.clientY - spot.y) < 24) { spot.at = -Infinity; calm = Math.max(calm, e.timeStamp + 400); e.stopPropagation(); e.preventDefault(); return; }
    if (e.isTrusted) spot = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    if (e.isTrusted && e.timeStamp < calm) { e.stopPropagation(); e.preventDefault(); return; }
    if (at.closest('.ph-menu .ph-cell, .ph-strip [data-ph="open"], .hsum-actions > button')) calm = e.timeStamp + 400;
    const side = more.up();
    if (side && (side.contains(at) ? !at.closest('button') && !at.closest('input') && !at.closest('label') && !at.closest('select') && e.clientY > 0 && e.clientY < side.getBoundingClientRect().top + GRIP : !at.closest('.mk-pop, .cfa-foot, .itl-over-foot, .hs-pointer, .hs-screen'))) { e.stopPropagation(); e.preventDefault(); more.shut(); return; }
    more.press(at);
    const go = at.closest('.ph [data-ph]');
    if (go) {
      const what = go.getAttribute('data-ph'), win = go.getAttribute('data-win');
      if (what === 'tab') { sheet(''); ctx.wm.openTab(win, go.getAttribute('data-tab')); }
      else if (what === 'scene') { const to = sceneOf(go); if (to) to.click(); patch(); }
      else if (what === 'show') sheet('');
      else if (what === 'hero') sheet(up() === 'hero' ? '' : 'hero');
      else if (what === 'world') { sheet(''); for (const id of ctx.wm.openIds()) ctx.wm.dismiss(id); }
      else if (what === 'nav' && win === 'menu') { const was = up() === 'menu'; for (const id of ctx.wm.openIds()) ctx.wm.dismiss(id); sheet(was ? '' : 'menu'); }
      else if (what === 'nav' || what === 'open') { sheet(''); ctx.wm.toggle(win); }
      else if (what === 'analyzer') sheet(up() === 'hunt' ? '' : 'hunt');
      else if (what === 'supplies') { sheet('hero'); const go2 = worldHud.querySelector('.hi-sup'); if (go2) go2.click(); }
      else strip.act(what);
      return;
    }
    if (at.closest('.ph-menu, .ph-barfoot') && at.closest('[data-hs-open], [data-app]')) { sheet(''); return; }
    /* a press outside the sheet only puts it away: what lies under it hears nothing */
    const item = itemUp(), shut = item && !item.contains(at) && at.closest('[data-hs-win="inventory"]') ? item.querySelector('[data-hs-act="it-close"]') : null;
    if (shut) { e.stopPropagation(); e.preventDefault(); shut.click(); return; }
    const over = sheetUp();
    if (over && !at.closest('.ph, .hs-win, .hs-screen, .hs-pointer') && (!over.contains(at) || (!at.closest('.hi-menu, .hi-supwin, .hi-pop, button') && e.clientY > 0 && e.clientY < over.getBoundingClientRect().top + GRIP))) { e.stopPropagation(); e.preventDefault(); sheet(''); }
  }
  /* the sheet over the World, or Item Details over its page: a drag down from its head puts it away */
  const sheetUp = () => worldHud.querySelector(up() === 'hero' ? '.hs-widget.is-action-bar' : up() === 'hunt' ? '.hs-widget.is-analyzer' : '#hs-none');
  const itemUp = () => shell.querySelector('.iv-item.is-on');
  let from = /** @type {{ y: number, el: any } | null} */ (null);
  const down = (e) => {
    const el = itemUp() || more.up() || sheetUp(), y = e.touches && e.touches.length === 1 ? e.touches[0].clientY : NaN;
    from = el && el.contains(e.target) && y < el.getBoundingClientRect().top + 2 * GRIP ? { y, el } : null;
  };
  const lift = (e) => {
    if (from && e.changedTouches[0].clientY - from.y > DRAG) { const shut = from.el.querySelector('[data-hs-act="it-close"]'); if (from.el === itemUp() && shut) shut.click(); else if (from.el === more.up()) more.shut(); else sheet(''); }
    from = null;
  };
  doc.addEventListener('touchstart', down, { capture: true, passive: true });
  doc.addEventListener('touchend', lift, { capture: true, passive: true });
  doc.addEventListener('click', onPress, true);
  patch();
  return {
    patch, sheet,
    /** What the camera clears at the World's foot: the bottom and the box on it, or the sheet over them. */
    foot() {
      const q = up() === 'hero' ? worldHud.querySelector('.hs-widget.is-action-bar') : null;
      const side = root.offsetWidth > root.offsetHeight, fights = strip.el.getAttribute('data-doing') === 'hunt';   // held sideways the heroes stand in a column at the left, a hunt's box in one at the right (phone-side.css)
      return [root.querySelector('.ph-base'), strip.el, q].filter(Boolean).map((el) => ({ r: el.getBoundingClientRect(), anchor: !side || el === q || (el === strip.el && !fights) ? 'bc' : el === strip.el ? 'mr' : 'ml' })).filter((f) => f.r.height > 0);
    },
    destroy() { doc.removeEventListener('click', onPress, true); doc.removeEventListener('touchstart', down, true); doc.removeEventListener('touchend', lift, true); clearTimeout(settling); more.destroy(); cls(page, 'is-sheet-new', false); attr(page, 'data-ph-page', null); attr(page, 'data-ph-hunt', null); style(page, '--ph-strip', ''); root.remove(); },
  };
}
