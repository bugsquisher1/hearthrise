// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/phone-hud.js — THE PHONE'S HUD ("Big Fight", owner's pick 2026-12-25; src/render/phone-look.js): the World fills the page,
// the place stands in one line over it, and along the bottom stand the heroes' faces with the hearth between them. Fetched by ./iron-door.js
// for a page that draws the new phone look and by nothing else.
//
// ONE SHEET AT A TIME slides up over the bottom, named on <html data-sheet> so it stands through a change of hero (the shell is mounted again):
//   hero   the viewed hero's own action bar (iron-bar.js), laid out for a hand by src/styles/phone.css under a head with face, Level, Health, Mana
//   hunt   the hunt's plate and its Analyzer (hunt-topbar.js, iron-analyzer.js), from a press on the place line
//   tasks  the Tasks list (iron-tasks.js), from its line in the menu: its own open state, not data-sheet's
//   menu   every window, from a press on the hearth (launcher.js launcherRows, launcher-menu.js barPlan)
// The widgets keep their own markup, presses and patches: this file adds the row, the line, the head and the menu, and says which one is up.
// Every number is the envelope's, through the readers the Party panel and the action bar use. It sends nothing and keeps nothing.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import '../../data/text/late/tasks.js';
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
import { tallyOf } from '../../session/tally-sections.js';
import { goldOf, nameOf } from '../../session/item-sections.js';
import { vitalsNow } from '../hud-predict.js';
import { trainingNowOf } from '../training-now.js';
import { launcherRows, rowOffered, glyphSvg } from '../launcher.js';
import { barPlan } from '../launcher-menu.js';
import { DOCK_ICONS, dockPlan } from '../iron-dock.js';
import { marksFor } from '../ready-marks.js';
import { rosterOf, liveRoster } from './party-panel.js';
import { FACE, ownHeroOf, paintBust } from './iron-party.js';
import { medalHtml, patchMedal } from './iron-medal.js';
import { ironMarks } from './hunt-topbar.js';
import { hudSheet } from './iron-hud-sheet.js';
import { toggleTasks } from './iron-tasks.js';

const SHEET_URL = new URL('../../styles/phone.css', import.meta.url).href + new URL(import.meta.url).search;
const SHEETS = Object.freeze(['hero', 'hunt', 'menu']);
const SHEET_SETTLES_MS = 350;   // a sheet takes no press while it slides up under the finger that raised it
const labelOf = (id) => SHELL_WINDOWS.find((w) => w.id === id).label;
const share = (cur, max) => (Number.isFinite(cur) && Number.isFinite(max) && max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0);

/**
 * The faces along the bottom: the party's seats, then the player's other open heroes. Each { key, name, slot (null: a friend's), on (the hero
 * shown), hp, hpMax, mana, manaMax, look: { sprite, dye } or null }. Pure over the sections.
 */
export function facesOf(ctx) {
  const cs = ctx.character, r = liveRoster(cs, rosterOf(cs)), people = partyPeopleOf(cs), out = [], seen = new Set();
  const lookOf = (c) => ({ sprite: heroSprite(c), dye: heroDye(c) });
  for (const m of r.members) {
    const own = ownHeroOf(ctx, m, r.selfSeat), who = people.get(m.seat);
    if (own) seen.add(own.slot);
    /* an own hero's bars are its own record's in town, where a seat says no mana */
    const v = own && own.cs && !m.hunting ? heroVitalsOf(own.cs) : m;
    out.push({ key: own ? 'h' + own.slot : 's' + m.seat, name: m.name, slot: own ? own.slot : null, on: m.seat === r.selfSeat, hp: v.hp, hpMax: v.hpMax, mana: v.mana, manaMax: v.manaMax,
      look: own && own.cs ? lookOf(own.cs) : { sprite: outfitSprite(m.outfit || null, m.role, m.weapon), dye: (who && who.dye) || null } });
  }
  for (const c of ctx.peers()) {
    if (seen.has(c.slot)) continue;
    const v = heroVitalsOf(c);
    out.push({ key: 'h' + c.slot, name: nameOf(c) || '', slot: c.slot, on: c === cs, hp: v.hp, hpMax: v.hpMax, mana: v.mana, manaMax: v.manaMax, look: lookOf(c) });
  }
  return out;
}

/** The place line: { name, facts } — the ground with its Depth and Risk, the training, or the town. Pure over the sections. */
export function placeOf(cs) {
  const train = trainingNowOf(cs, serverNowOf(cs)), h = huntOf(cs);
  if (train) return { name: train.doing, facts: '' };
  if (!h || h.ended) return { name: t('door.town'), facts: '' };
  const ground = h.huntId && HUNT_INDEX[h.huntId], m = ironMarks(cs, h.huntId);
  return { name: ground ? ground.name : t('hud.hunting'), facts: [m.depth && t('hud.depth') + ' ' + m.depth, m.risk].filter(Boolean).join(' · ') };
}

/** The control on screen that leads to `el`, one this look keeps out of sight: the menu's own line while the menu is up, else the hearth that raises it; a
    hero's face for the action bar and the Party list; the place line for the hunt's plate. Null when nothing stands for it. The coach's ring lands there. */
export function standFor(doc, el) {
  const see = (q) => { const e = doc.querySelector(q); return e && e.getClientRects().length ? e : null; }, box = el.closest('[data-hs-widget]'), of = box && box.getAttribute('data-hs-widget');
  const win = el.closest('.hk-tasks, [data-hs-widget="tally"]') ? 'tally' : el.closest('[data-app="all"]') ? 'characters' : el.closest('.hs-launchers') && el.getAttribute('data-hs-open');   // the top bar's Heroes opens the window of them
  if (win) return see('.ph-menu [data-hs-open="' + win + '"]') || see('.ph-hearth');
  const faces = [...doc.querySelectorAll('.ph-face')], face = faces.find((f) => f.classList.contains('is-on')) || null;
  if (el.closest('.it-heroes')) return faces.find((f) => f !== face) || null;
  if (!box || box.getClientRects().length && of !== 'hunt-topbar') return null;
  if (face) attr(face, 'data-bar', of === 'action-bar' ? '1' : null);   // the ring asks for the bar behind this face (coach-ring.js doorWords)
  if (of === 'action-bar') return face;
  if (of === 'hunt-topbar' || of === 'analyzer') return see('.ph-top:not(:disabled)');
  const name = of === 'party' && el.querySelector('.hp-name');
  return name ? faces.find((f) => f.getAttribute('aria-label') === name.getAttribute('title')) || null : null;
}

const faceHtml = '<button type="button" class="ph-face"><canvas width="' + FACE + '" height="' + FACE + '" aria-hidden="true"></canvas><i class="ph-gauge is-hp" aria-hidden="true"><u></u></i><i class="ph-gauge is-mana" aria-hidden="true"><u></u></i><b></b></button>';
const headHtml = '<header class="ph-head"><canvas width="' + FACE + '" height="' + FACE + '" aria-hidden="true"></canvas><h2></h2><span class="ph-lv"></span><dl>'
  + ['hp', 'mana', 'stam'].map((k) => '<div class="is-' + k + '"><dt></dt><dd></dd></div>').join('') + '</dl></header>';

function menuHtml(ctx) {
  const rows = launcherRows(ctx), talents = ctx.wm.row('talents'), plan = dockPlan(barPlan(rows), rowOffered(talents, ctx.character) ? talents : null), marks = marksFor(ctx);
  const mark = (id) => (marks.some((m) => m.win === id) ? '<em aria-hidden="true">!</em>' : '');
  const line = (r) => '<button type="button" class="ph-line" data-hs-open="' + esc(r.id) + '">' + glyphSvg(ctx.glyphs, r.glyph) + '<span>' + esc(r.label) + '</span>' + mark(r.id) + '</button>'
    + (r.menuTabs || []).map((m) => '<button type="button" class="ph-line" data-ph="tab" data-win="' + esc(r.id) + '" data-tab="' + esc(m.tab) + '">' + glyphSvg(ctx.glyphs, m.glyph) + '<span>' + esc(m.label) + '</span></button>').join('');
  return '<div class="ph-icons">' + plan.sockets.map((r) => '<button type="button" class="ph-icon" data-nav="' + esc(DOCK_ICONS[r.id] || '') + '" data-hs-open="' + esc(r.id) + '"><i aria-hidden="true"></i><span>' + esc(r.label) + '</span>' + mark(r.id) + '</button>').join('') + '</div>'
    + '<div class="ph-lines is-first"><button type="button" class="ph-line" data-hs-open="characters">' + glyphSvg(ctx.glyphs, 'uiPeople') + '<span>' + esc(t('heroes.strip_all')) + '</span></button>'
    + (tallyOf(ctx.character) ? '<button type="button" class="ph-line" data-ph="tasks">' + glyphSvg(ctx.glyphs, 'uiScroll') + '<span>' + esc(t('tasks.tasks')) + '</span>' + (marks.length ? '<em aria-hidden="true">!</em>' : '') + '</button>' : '') + '</div>'   // the top bar's Heroes: the whole party, and where recruits are hired
    + plan.words.map((e) => '<h3>' + esc(e.group.label) + '</h3><div class="ph-lines">' + e.rows.map(line).join('')
      + (e.group.account || []).map((p) => '<button type="button" class="ph-line" data-app="' + esc(p.app) + '">' + glyphSvg(ctx.glyphs, p.glyph) + '<span>' + esc(t(p.iron)) + '</span></button>').join('') + '</div>').join('');
}

/** Mount the phone's HUD in the shell's World layer. { patch(), destroy(), sheet(id) } */
export function mountPhoneHud(ctx, worldHud) {
  const doc = ctx.doc, page = doc.documentElement;
  hudSheet(doc);
  if (!doc.querySelector('link[data-ui-sheet="phone"]')) doc.head.appendChild(sheetLink(doc, 'phone', SHEET_URL));
  const root = element(doc, '<div class="ph"><button type="button" class="ph-top" data-ph="hunt"><b></b><span></span><em class="ph-gold"><i aria-hidden="true"></i><u></u></em></button>'
    + '<div class="ph-scenes" role="group" aria-label="' + t('controls.show') + '" hidden>' + [['town', t('door.town')], ['home', t('door.home')]].map(([x, word]) => '<button type="button" class="ph-scene" data-ph="scene" data-scene="' + x + '" aria-pressed="false">' + word + '</button>').join('') + '</div>'
    + '<nav class="ph-row" aria-label="' + t('shell.windows') + '"><div class="ph-side is-l"></div><button type="button" class="ph-hearth" data-ph="menu"><span class="ph-medal" aria-hidden="true">' + medalHtml() + '</span><b></b></button><div class="ph-side is-r"></div></nav>'
    + '<section class="ph-menu ik-win" role="menu"><div class="ph-scroll"></div></section></div>');
  worldHud.appendChild(root);
  const hearth = root.querySelector('.ph-hearth'), menu = root.querySelector('.ph-menu'), medal = root.querySelector('.hi-medal');
  /* the hearth is one press, the menu's: the medallion's own words and hook stay the action bar's */
  for (const a of ['data-hs-act', 'data-coach-hook', 'role', 'aria-label']) medal.removeAttribute(a);
  const menuWord = barPlan(launcherRows(ctx)).map((e) => e.group).find((g) => g && g.id === 'menu');
  text(hearth.lastChild, menuWord ? menuWord.label : '');
  attr(menu, 'aria-label', menuWord ? menuWord.label : null);

  let settling = /** @type {any} */ (0), rung = false;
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
    text(b.lastChild, f.name);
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
      bar.append(element(doc, '<footer class="ph-foot"><button type="button" class="hh-tool" data-hs-act="hi-fold" data-x="hb.controls">' + t('ironhud.combat_rules') + '</button><button type="button" class="hh-tool" data-hs-open="inventory">' + esc(labelOf('inventory')) + '</button></footer>'));
      for (const [k, key] of [['hp', 'hud.hp'], ['mana', 'hud.mana'], ['stam', 'hud.stam_head']]) text(el.querySelector('.is-' + k + ' > dt'), t(key));
    }
    attr(bar.querySelector('.ph-foot > [data-x]'), 'aria-pressed', String(bar.classList.contains('has-controls')));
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

  function patch() {
    const cs = ctx.character;
    if (!cs) return;
    const place = placeOf(cs), gold = goldOf(cs), faces = facesOf(ctx), half = Math.ceil(faces.length / 2), v = vitalsNow(cs, heroVitalsOf(cs));
    const away = !!worldHud.querySelector('[data-hs-widget="hunt-topbar"]'), scenes = root.querySelector('.ph-scenes');
    text(root.querySelector('.ph-top > b'), away ? place.name : '');
    /* in town the line is the World's own Town and Home presses (src/app/world-pane.js), which stand in the strip this look hides */
    prop(scenes, 'hidden', away);
    for (const b of scenes.children) { const go = sceneOf(b); attr(b, 'aria-pressed', go ? go.getAttribute('aria-pressed') : 'false'); prop(b, 'hidden', !go || go.hidden); }
    text(root.querySelector('.ph-top > span'), place.facts);
    text(root.querySelector('.ph-gold > u'), gold === null ? '' : whole(gold));
    prop(root.querySelector('.ph-gold'), 'hidden', gold === null);
    side(root.querySelector('.ph-side.is-l'), faces.slice(0, half));
    side(root.querySelector('.ph-side.is-r'), faces.slice(half));
    patchMedal(medal, root, cs, { hp: share(v.hp, v.hpMax), mana: share(v.mana, v.manaMax), xp: Number.isFinite(v.xpPct) ? Math.max(0, Math.min(1, v.xpPct)) : null, level: v.level, name: '', lines: null }, ctx.now());
    head(v);
    if (up() === 'menu') markup(menu.firstElementChild, menuHtml(ctx));
    if (up() === 'hunt' && !worldHud.querySelector('[data-hs-widget="hunt-topbar"]')) attr(page, 'data-sheet', null);   // the hunt is over: its plate left with it
    if (up() === 'hero' && doc.querySelector('.hs-win:not(.is-modal)')) attr(page, 'data-sheet', null);   // a window's page took its place: closing it lands on the World, the row in reach
    /* a lesson that moves on to the hearth puts the hero's sheet away from over it, once: a sheet raised after that is the player's own */
    const now = hearth.hasAttribute('data-coach-ring');
    if (now && !rung && up() === 'hero') attr(page, 'data-sheet', null);
    rung = now;
    prop(root.querySelector('.ph-top'), 'disabled', !away);
  }

  /* A press outside the sheet that is up puts it away; a press that opens a window leaves nothing up behind it. */
  /* heard on the way down: a press on another hero's face mounts this HUD afresh before the page itself would hear it */
  const tasksUp = () => !!worldHud.querySelector('.hs-widget.is-tally:not(.is-quiet) > .hk-tasks');
  function onPress(e) {
    const at = e.target.closest ? e.target : null;
    if (!at) return;
    if (tasksUp() && !at.closest('.hs-widget, .hs-win, .hs-screen')) toggleTasks(ctx);
    const go = at.closest('.ph [data-ph]');
    if (go) {
      const what = go.getAttribute('data-ph');
      if (what === 'tab') { sheet(''); ctx.wm.openTab(go.getAttribute('data-win'), go.getAttribute('data-tab')); }
      else if (what === 'scene') { const to = sceneOf(go); if (to) to.click(); patch(); }
      else if (what === 'show') sheet('hero');
      else if (what === 'tasks') { sheet(''); if (!tasksUp()) toggleTasks(ctx); }
      else sheet(up() === what ? '' : what);
      return;
    }
    if (at.closest('.ph-menu, .ph-foot') && at.closest('[data-hs-open], [data-app]')) { sheet(''); return; }
    if (up() && !at.closest('.ph-menu, .hs-widget, .hs-win, .hs-screen')) sheet('');
  }
  doc.addEventListener('click', onPress, true);
  patch();
  return {
    patch, sheet,
    /** What the camera clears at the World's foot: the row, or the sheet over it. */
    foot() {
      const q = up() === 'menu' ? menu : up() === 'hero' ? worldHud.querySelector('.hs-widget.is-action-bar') : null;
      return [root.querySelector('.ph-row'), q].filter(Boolean).map((el) => el.getBoundingClientRect()).filter((r) => r.height > 0);
    },
    destroy() { doc.removeEventListener('click', onPress, true); clearTimeout(settling); cls(page, 'is-sheet-new', false); root.remove(); },
  };
}
