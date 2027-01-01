// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/first-steps-done.js — FIRST STEPS COMPLETE (a window under ?ui=iron, a sheet with one press on an older phone: its styles draw the two; the design Tyler approved for building, 2026-12-30: "design the tutorial completion moment as a
// major onboarding milestone. Show what the player has accomplished, what their party is currently doing, how long they can hunt offline, and what exciting
// reward they are working toward"). It stands over the World while the hunt runs on behind it, in place of the last step's Claim card.
//
//   finaleOf(ctx)         what it says, every part from the server's own sections, a part it can't read left out (pure):
//                         { hunt, boss, line: [{ id, on, name, small }], done, orders: [[label, value, tone]], ahead: [{ id, icon, rare, name, small }] }
//   openFinale(ctx, o)    draws it once and keeps it to the hunt; true while it stands. o: { pays, claim(button) -> Promise<{ ok }>, view(), later() }, `pays` the reward as the quest card draws it. Claim and Continue
//                         takes the reward and closes it; View Quests, or Escape, closes it with the reward still waiting on the usual card
//
// Its art is the ground's and the boss's own (./depth-scene.js, ./boss-room.js) with the party's own heroes in it. Display only: nothing here gates or pays.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/early.js';
import '../../data/text/late/depth.js';
import '../../data/text/late/ironhud.js';
import '../../data/text/late/quests.js';
import '../../data/text/late/roads.js';
import { BOSS_ROOMS } from '../../data/boss-rooms.js';
import { SCENE_SIZES } from '../../data/depth-scenes.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { ABILITIES } from '../../data/abilities.js';
import { MONSTERS } from '../../data/monsters.js';
import { roadOf } from '../../data/roads.js';
import { tallyTask } from '../../data/tally-tasks.js';
import { gold, localWhen, shortTime } from '../../render/format.js';
import { IK } from '../../render/iron-kit.js';
import { markup } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { uiIron } from '../../render/ui-skin.js';
import { callGateOf } from '../../session/gate-sections.js';
import { dangerOf, depthNow } from '../../session/danger-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { huntOf, serverNowOf } from '../../session/hunt-sections.js';
import { equipmentOf, nameOf } from '../../session/item-sections.js';
import { piecesOf } from '../../session/piece-sections.js';
import { questsOf } from '../../session/quest-sections.js';
import { buildOf, talentsOf } from '../../session/talent-sections.js';
import { heldOn, labelOf, tallyOf } from '../../session/tally-sections.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { serverBar } from '../bar-draft.js';
import { abilityName, itemIconHtml, monsterName } from '../widgets/bits.js';
import { offlineUntil } from '../widgets/iron-stamina.js';
import { momentOf } from './action-iron/when.js';
import { heroFrames, lookOf, mountRoom } from './boss-room.js';
import { deadly, limitSays } from './depth-limit.js';
import { floorsOf, pictureOf } from './depth-scene.js';

const IRON_LEVEL = 10, SEWER = 'millrace_sewer', KING = 'rat_king';
const levelIn = (cs) => (levelOf(cs) || { level: 0 }).level;

/* the boss a ground keeps deeper down, or null */
const bossOf = (hunt) => (hunt && BOSS_ROOMS[hunt] ? ({ [SEWER]: KING })[hunt] || null : null);

/* the first ability with one better moment on the bar of `cs`, and which of the two rules it is on: the choice the player made in First Steps */
function ruleOf(cs) {
  for (const s of serverBar(cs) || []) {
    if (!s || !s.action || s.action.type !== 'ability' || !ABILITIES[s.action.id]) continue;
    const m = momentOf(s.action, s.conditions || []);
    if (m && ABILITIES[s.action.id].interrupts === true && (s.conditions || []).length) return [abilityName(s.action.id), t('early.fs_held')];   // "Whenever Ready" is no order: it named an ability the game had put there (a fresh player, 2026-12-31)
  }
  return null;
}

export function finaleOf(ctx) {
  const cs = ctx.character, heroes = [...new Set([cs, ...ctx.peers()])], h = huntOf(cs), on = !!h && !h.ended, hunt = on ? h.huntId : null, now = serverNowOf(cs), at = Number.isFinite(now) ? now : Date.now();
  const danger = dangerOf(cs), deep = on && danger ? depthNow(danger.playing) : null, until = on ? offlineUntil(cs, at) : null, levels = heroes.map(levelIn).filter((n) => n > 0), low = Math.min(...levels), high = Math.max(...levels);
  const quests = questsOf(cs, ctx.peers()), boss = bossOf(hunt), won = boss === KING && (callGateOf(cs, KING) || { have: 0 }).have > 0;
  const line = [
    on && HUNT_INDEX[hunt] ? { id: 'hunt', on: true, name: t('early.fs_hunting', { ground: HUNT_INDEX[hunt].name }), small: deep ? t('early.fs_depth', { n: deep.depth, of: deep.of }) : '' } : null,
    boss ? { id: 'boss', on: won, name: monsterName(boss), small: t(won ? 'early.fs_beaten' : 'early.fs_deeper') } : null,
    quests && !quests.claimed.has('iron') && high < IRON_LEVEL ? { id: 'level', on: false, name: t('quests.level', { level: IRON_LEVEL }), small: t('early.fs_iron') } : null,
    until !== null ? { id: 'until', on: false, name: t('ironhud.until', { time: localWhen(until, at, true) }), small: t('early.fs_offline', { time: shortTime(offlineUntil(cs, 0)) }) } : null].filter(Boolean);
  const told = new Set(heroes.flatMap((p) => (p.record && p.record.residue && p.record.residue.bossesTold) || []).filter((id) => MONSTERS[id] && MONSTERS[id].boss));
  if (won) told.add(KING);
  const armed = heroes.filter((p) => { const e = equipmentOf(p) || {}; return e.weapon && e.body; }).length;
  const done = [told.size ? [t('early.fs_bosses', { count: told.size }), [...told].map(monsterName).join(', ')] : null,
    levels.length ? [t('early.fs_level'), t('early.fs_from_to', { from: 1, to: low === high ? high : low + '–' + high }), 'gain'] : null,
    [t('early.fs_armed'), armed + ' / ' + heroes.length], quests && quests.claimed.has('meal') ? [t('early.fs_meal'), t('quests.finished')] : null].filter(Boolean);
  const limit = danger && danger.playing && danger.playing.limit, tl = talentsOf(cs), road = tl && tl.hand ? roadOf(buildOf(tl, tl.hand).follow) : null, rule = ruleOf(cs), task = on ? heldOn(tallyOf(cs), hunt).find((x) => !x.done) || null : null, row = task ? tallyTask(task.task) : null;
  const orders = [Number.isInteger(limit) && deep ? [t('depth.limit'), limit + ' · ' + limitSays(limit), deadly(limit) ? 'loss' : 'gain'] : null,
    road ? [t('early.fs_tree', { name: nameOf(cs) || '' }), road.n] : null, rule, task ? [labelOf(task.task), task.kills + ' / ' + task.target] : null].filter(Boolean);
  const rares = heroes.flatMap((p) => { const r = piecesOf(p); return r ? [...r.pieces, ...r.sealed] : []; }).length;
  const ahead = [!rares && boss === KING && !won ? { id: 'rare', icon: 'bronze_platelegs', rare: true, name: t('early.fs_rare'), small: t('early.fs_rare_king') } : null,
    row && row.gold ? { id: 'pay', icon: 'gold', name: gold(row.gold), small: t('early.fs_pay', { task: labelOf(task.task) }) } : null,
    { id: 'seal', icon: 'seal', rare: true, name: t('early.fs_seals'), small: t('early.fs_seals_say') }].filter(Boolean);
  return { hunt, boss, line, done, orders, ahead };
}

/* ── DRAWN ─────────────────────────────────────────────────────────────── */

const VIEW = Object.freeze({ ground: 'b', room: 'b' });
const PX = 2;
const rowsHtml = (title, rows) => (rows.length ? IK.sec(title) + rows.map(([k, v, tone]) => '<p class="fsd-row"><span>' + esc(k) + '</span><b' + (tone ? ' class="is-' + tone + '"' : '') + '>' + esc(v) + '</b></p>').join('') : '');
const ICONS = Object.freeze({ gold: 'assets/ui/iron/hud/drop-coins.png', seal: 'assets/ui/iron/report/seal-rare.png' });
const aheadHtml = (glyphs, x) => '<div class="fsd-prize' + (x.rare ? ' is-rare' : '') + '" data-id="' + x.id + '"><i>' + (ICONS[x.icon] ? '<img src="' + ICONS[x.icon] + '" alt="">' : itemIconHtml(glyphs, x.icon)) + '</i><b>' + esc(x.name) + '</b><span>' + esc(x.small) + '</span></div>';
const lineHtml = (line) => line.map((x) => '<li class="' + (x.on ? 'is-on' : '') + '" data-id="' + x.id + '"><b>' + esc(x.name) + '</b><span>' + esc(x.small) + '</span></li>').join('');

const shell = (pays) => '<div class="fsd-pan"><i class="m-cap tl"></i><i class="m-cap tr"></i><i class="m-cap bl"></i><i class="m-cap br"></i><h2 id="fsd-title">' + esc(t('early.fs_title')) + '</h2><p class="fsd-lead">' + esc(t('early.fs_lead')) + '</p>'
  + '<div class="fsd-stage" aria-hidden="true"><canvas class="fsd-ground"></canvas><canvas class="fsd-room"></canvas></div><ol class="fsd-line"></ol>'
  + '<div class="fsd-cols"><section data-k="done"></section><section data-k="orders"></section><section data-k="ahead"></section></div>'
  + '<footer><div class="hs-quest-pays"><i>' + esc(t('quests.reward')) + '</i>' + pays + '</div>'
  + '<p role="status" aria-live="polite"></p><button type="button" class="hh-tool is-link" data-fsd="view">' + esc(t('early.fs_view')) + '</button>' + IK.btn(t('early.fs_claim'), { primary: true, attrs: { 'data-fsd': 'claim' } }) + '</footer></div>';

/* the ground cut open, the party on its way in: the first floor, its own heroes facing the deep */
function drawGround(cv, hunt, heroes) {
  const doc = cv.ownerDocument, z = SCENE_SIZES[VIEW.ground], sig = hunt + '|' + heroes.length;
  if (cv.getAttribute('data-sig') === sig) return;
  cv.setAttribute('data-sig', sig);
  cv.width = z.w; cv.height = z.h; cv.style.width = z.w * PX + 'px';
  const name = hunt + '-' + VIEW.ground, picture = new Promise((ok) => { const now = pictureOf(doc, name, () => ok(pictureOf(doc, name, () => {}))); if (now) ok(now); });
  Promise.all([picture, ...heroes.map((h) => heroFrames(doc, lookOf(h)).catch(() => null))]).then(([img, ...cast]) => {
    const g = cv.getContext('2d'), { rooms } = floorsOf(z), here = cast.filter(Boolean), end = rooms[0].e - 4, step = Math.min(26, (end - 8) / Math.max(1, here.length));
    g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0);
    here.forEach((f, i) => { const s = f[0]; g.drawImage(s, Math.round(end - step * (i + 0.5) - s.width / 2), rooms[0].f - s.height + 1); });
  });
}

let up = null;   // the one that stands: { el, o, ctx }
const shut = () => { if (up) { up.el.remove(); up = null; } };

function patch(ctx) {
  const f = finaleOf(ctx), $ = (q) => up.el.querySelector(q), heroes = [ctx.character, ...ctx.peers().filter((p) => p !== ctx.character)].slice(0, 4).map((cs) => ({ cs }));
  markup($('.fsd-line'), lineHtml(f.line));
  markup($('[data-k="done"]'), rowsHtml(t('early.fs_done'), f.done)); markup($('[data-k="orders"]'), rowsHtml(t('early.fs_orders'), f.orders));
  markup($('[data-k="ahead"]'), IK.sec(t('early.fs_ahead')) + f.ahead.map((x) => aheadHtml(ctx.glyphs, x)).join(''));
  const stage = $('.fsd-stage'), room = $('.fsd-room');
  stage.hidden = !f.hunt || !HUNT_INDEX[f.hunt]; room.hidden = !f.boss;
  if (stage.hidden || !uiIron(ctx.doc)) return;   // an older phone has no room for the picture, so it is never fetched there
  drawGround($('.fsd-ground'), f.hunt, heroes);
  if (f.boss) mountRoom(room, { ground: f.hunt, size: VIEW.room, boss: f.boss, adds: [], heroes: [], still: false });
}

export function openFinale(ctx, o) {
  const doc = ctx.doc;
  if (up && !up.el.isConnected) up = null;
  if (!up) {
    const el = doc.createElement('div');
    el.className = 'fsd'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'fsd-title');
    el.innerHTML = shell(o.pays);
    up = { el, o, ctx };
    doc.body.appendChild(el);
    const claim = el.querySelector('[data-fsd="claim"]'), says = el.querySelector('footer > p'), later = () => { const mine = up.o; shut(); mine.later(); };
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fsd]');
      if (!b || !up) return;
      if (b.getAttribute('data-fsd') === 'view') { const mine = up.o; later(); mine.view(); return; }
      if (claim.disabled) return;
      claim.disabled = true;
      up.o.claim(claim).then((r) => { if (r && r.ok) { shut(); return; } if (up) { claim.disabled = false; says.textContent = (r && r.msg) || ''; } });
    });
    /* the keyboard stays on its two presses, and Escape leaves the reward for later: never a window behind it */
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); later(); return; }
      if (e.key === 'Tab') {
      const all = [...el.querySelectorAll('button:not([disabled])')], at = all.indexOf(doc.activeElement);
      e.preventDefault(); if (all.length) all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); }
    });
    claim.focus({ preventScroll: true });
  }
  Object.assign(up, { o, ctx });
  patch(ctx);
  return true;
}
/** Put away with the account it was for, or once the reward is paid some other way. */
export const closeFinale = shut;
