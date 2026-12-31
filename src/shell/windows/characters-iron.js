// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/characters-iron.js — THE HEROES WINDOW UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; the owner's approved
// Heroes prototype, 2026-12-22: art/ui-concepts/2026-12-21/heroes on claude/project-thread-f5rq57).
//
// One row a hero: its face in its own colors with its Level, its role, what it is doing, its readiness, its party and three
// bars, with View Hero, its unspent Talent Points and its four windows (a press shows the hero with that window open). Beside the list, the picked hero's page: Hero (its numbers, Invite, View Character), Rename (the server's
// quote, ./characters.js's one rename panel) and Alerts (its waiting lines, Mark All Read, which kinds it sends). Heroes this tab has not
// open stand in the list with Play, as the strip lists them. The recruit press (./recruits-pane.js) stands under the rows.
// ./characters.js owns every press and intent; this file draws and says which hero and tab are picked. Every number is the server's
// (../command-model.js summaryOf, the hero's own record); one the server did not send is left out, never worked out here.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, prop, attr, style, element } from '../../render/paint.js';
import { whole, gold, shortTime } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { ALERT_INDEX } from '../../data/alerts.js';
import { HERO_SLOTS } from '../../data/shops.js';
import { PARTY } from '../../data/party.js';
import { levelOf } from '../../session/character-sections.js';
import { renameOf, skillLevelsOf, equipmentOf, temperStepsOf } from '../../session/item-sections.js';
import { huntOf, analyzerOf, sessionClockMs, serverNowOf } from '../../session/hunt-sections.js';
import { talentsOf, leftOf } from '../../session/talent-sections.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';
import { openJobOf } from '../../session/trade-sections.js';
import { SKILLS_DEF } from '../../data/skills.js';
import { wornPiecesOf } from '../../session/piece-sections.js';
import { wornItemLevel } from './inventory/iron-sums.js';
import '../../data/text/late/roster.js';
import '../../data/text/late/character.js';
import { lazySheet } from '../lazy-sheet.js';
import { paintFace } from '../face-socket.js';
import { roleName } from '../role-name.js';
import { glyphSvg } from '../widgets/bits.js';
import { ironMarks } from '../widgets/hunt-topbar.js';
import { closeSplit } from '../own-party.js';
import { paintHead } from '../hero-face.js';

export const HERO_TABS = Object.freeze(['hero', 'rename', 'alerts']);

/* a face's crop of the idle frame, art px a side: the row's socket and the page's */
const FACE_ROW = 20, FACE_PAGE = 28, LONG_NAME = 12;   // LONG_NAME: letters before a name takes the narrower type, whole beside its role (hunting review H104)

const SKILLS = ['melee', 'ranged', 'magic', 'defense'];
const row = (k, label, o) => IK.row(label, '', Object.assign({ attrs: { 'data-row': k } }, o));
const face = (px) => '<span class="hz-face' + (px === FACE_PAGE ? ' is-page' : '') + '"><canvas width="' + px * 2 + '" height="' + px * 2 + '" aria-hidden="true"></canvas></span>';
const fact = (k, label) => '<div data-foot="' + k + '"><dt>' + esc(label) + '</dt><dd></dd></div>';

/* ITS STYLESHEET, asked for on the first opening under the new interface only (never by the window's door, which is on the town's load): the
   window stays unseen until the sheet has applied, then is drawn again and fitted. A sheet that was lost is asked for at the next opening. */
const sheet = lazySheet(new URL('../../styles/heroes.css', import.meta.url).href + new URL(import.meta.url).search, 'heroes');
function dress(root, ctx) {
  const link = globalThis.document && globalThis.document.querySelector('link[data-lazy-sheet="heroes"]');
  if (link && /** @type {any} */ (link).sheet) { style(root, 'visibility', ''); return; }
  if (root.hasAttribute('data-bare')) return;   // asked, and not here yet
  attr(root, 'data-bare', '');
  style(root, 'visibility', 'hidden');
  sheet().catch(() => {}).then(() => { style(root, 'visibility', ''); if (ctx.refresh) ctx.refresh('characters'); });
}

/** The skeleton, built once an opening. `parts`: ./characters.js's own pieces, { recruits, alertKinds }. */
export function heroesIronHtml(parts) {
  const tab = (id) => IK.tab(t('roster.tab_' + id), { act: 'hero-tab', n: id === 'alerts' ? '' : null, attrs: { 'data-tab': id } });
  return '<div class="hw-command hz">'
    + '<div class="hz-main"><div class="hz-scroll"><ul class="hz-list"></ul><ul class="hz-shut"></ul>' + parts.recruits + '</div>'
    + '<dl class="hz-foot">' + ['heroes', 'party', 'hunting', 'training', 'working'].map((k) => fact(k, t('roster.foot_' + k))).join(IK.vdiv()) + '</dl></div>'
    + '<section class="hz-side"><header class="hz-head">' + face(FACE_PAGE) + '<div><h3 class="hz-head-name"></h3><p class="hz-head-sub"></p><p class="hz-head-sub is-gear"></p></div></header>'
    + IK.tabs(HERO_TABS.map(tab).join(''))
    + '<div class="hz-pane" data-pane="hero">'
    + IK.sec(t('roster.sec_status')) + row('doing', t('roster.row_activity')) + row('depth', t('hud.depth')) + row('hunted', t('roster.row_hunted')) + row('left', t('roster.row_left'))
    + row('ready', t('roster.row_ready')) + row('party', t('roster.row_party')) + row('size', t('roster.row_party_size')) + row('bag', t('roster.row_stash'), { tone: 'gold' })
    /* what the hero's own row does not say: its three bars stand beside this page */
    + '<div class="hz-build">' + IK.sec(t('character.sec_skills')) + SKILLS.map((k) => row(k, SKILLS_DEF[k].name)).join('') + '</div>'
    + '<div class="hz-do">' + IK.btn('', { act: 'invite', cls: 'hz-invite' }) + IK.btn(t('roster.view_sheet'), { act: 'hero-sheet' }) + '</div>'
    + '<p class="hh-intent-msg hz-invite-msg" role="status" aria-live="polite"></p></div>'
    /* the one rename panel's hooks (characters.js patchRename and its presses), its facts as rows */
    + '<div class="hw-rename hz-pane" data-pane="rename"><h3 class="ik-sec hw-rename-head"></h3>'
    + row('available', t('roster.row_available')) + row('price', t('roster.row_price'), { tone: 'gold' }) + row('next', t('roster.row_next'), { tone: 'gold' }) + row('limit', t('roster.row_limit')) + row('length', t('roster.row_length'), { sub: true })
    + '<label class="hz-well"><input type="text" class="hw-rename-in" maxlength="20" autocomplete="off" spellcheck="false" placeholder="' + esc(t('roster.new_name')) + '" aria-label="' + esc(t('roster.new_name')) + '"></label>'
    + '<p class="hw-rename-quote ik-warn"></p>'
    + '<div class="hz-do">' + IK.btn('', { act: 'rename-ask' }) + '</div>'
    + '<div class="hw-confirm" role="alertdialog" aria-label="' + esc(t('heroes.confirm_aria')) + '">' + '<h3 class="ik-sec hw-confirm-q"></h3>'
    + row('pay', t('roster.row_cost'), { tone: 'gold' })
    + '<p class="hw-confirm-note ik-warn"></p><div class="hz-do">' + IK.btn(t('controls.cancel'), { act: 'rename-no' })
    + '<button type="button" class="hw-primary" data-hs-act="rename-yes"></button></div></div>'
    + '<p class="hh-intent-msg" role="status" aria-live="polite"></p></div>'
    + '<div class="hz-pane" data-pane="alerts"><ol class="hz-alerts"></ol><p class="hz-none ik-meta">' + esc(t('roster.alerts_none')) + '</p>'
    + '<div class="hz-do">' + IK.btn(t('roster.alerts_read'), { act: 'alerts-read' }) + '</div>' + parts.alertKinds + '</div>'
    + '</section></div>';
}

/* a hero's own windows, by the menu's names and icons; Rename stands in its tab (four-hero review 2026-12-24: the rarest job had a big press on every row) */
const DOORS = Object.freeze(['inventory', 'character', 'talents', 'skills-trade'].map((id) => SHELL_WINDOWS.find((w) => w.id === id)));
const doorsHtml = (glyphs) => '<div class="hz-doors">' + DOORS.map((w) => '<button type="button" class="hh-tool" data-hs-act="hero-open" data-win="' + w.id + '" title="' + esc(w.label) + '" aria-label="' + esc(w.label) + '">' + glyphSvg(glyphs, w.glyph) + '</button>').join('') + '</div>';

function heroRow(doc, glyphs) {
  return element(doc, '<li class="hz-row ik-panel">'
    + '<button type="button" class="hz-pick" data-hs-act="hero-pick"></button>'
    + face(FACE_ROW) + '<b class="hz-lv"></b>'
    + '<div class="hz-who"><p class="hz-line"><b class="hz-name"></b><span class="hz-role"></span></p>'
    + '<p class="hz-doing"></p><p class="hz-facts"><span class="hz-ready"></span><span class="hz-clock"></span><button type="button" class="hh-tool is-link hz-points" data-hs-act="hero-open" data-win="talents" hidden></button><span class="hz-party"></span></p></div>'
    + '<div class="hz-bars">' + IK.bar('hp', 0, '-') + IK.bar('mp', 0, '-') + IK.bar('xp', 0, '-') + '</div>'
    + '<div class="hz-acts"><button type="button" class="hh-tool hw-char-show" data-hs-act="show">' + esc(t('roster.view')) + '</button>'
    + doorsHtml(glyphs) + '</div>'
    + '<span class="hz-tag"></span></li>');
}

/* the new interface writes a time closed up, "2h 35m" (owner's language brief 2026-12-22) */
const span = shortTime;

/* a bar as the server's figures stand; an unknown one is empty and says so */
function patchBar(el, label, cur, max, words) {
  const known = Number.isFinite(cur) && Number.isFinite(max) && max > 0;
  style(el.firstElementChild, 'width', (known ? Math.round(1000 * Math.max(0, Math.min(1, cur / max))) / 10 : 0) + '%');
  text(el.lastElementChild, words);
  attr(el, 'role', 'meter');
  attr(el, 'aria-label', label);
  attr(el, 'aria-valuemin', '0');
  attr(el, 'aria-valuenow', known ? Math.round(cur) : null);
  attr(el, 'aria-valuemax', known ? Math.round(max) : null);
}

/* one server clock for every row: a hero nobody watches heard the time only at its last answer, and the freshest answer is the time */
const clockOf = (ctx, cs) => { const at = [cs, ctx.character, ...ctx.peers()].map(serverNowOf).filter(Number.isFinite); return at.length ? Math.max(...at) : null; };

/** What a hero's activity adds, from its own record: { depth, hunted, left } in words, '' for each the server did not say. `now`: the server's clock. Pure. */
export function activityFacts(cs, doing, now = serverNowOf(cs)) {
  const out = { depth: '', hunted: '', left: '' };
  const h = doing.kind === 'hunting' || doing.kind === 'training' ? huntOf(cs) : null;
  if (h && !h.ended) {
    const ms = sessionClockMs(analyzerOf(cs), now);
    out.depth = ironMarks(cs, h.huntId).depth;
    if (Number.isFinite(ms)) out.hunted = span(ms);
  }
  const job = doing.kind === 'busy' ? openJobOf(cs) : null;
  if (job && !job.due && Number.isFinite(job.endsAt) && Number.isFinite(now)) out.left = span(Math.max(0, job.endsAt - now));
  return out;
}

const vital = (v, max) => (v === null ? '–' : whole(v) + ' / ' + whole(max));

/* the states a row and the page share, in the new interface's words; an activity or a shortage is the server's reading in the shared words */
const doingWords = (sum) => (sum.doing.kind === 'idle' ? t('roster.in_town') : sum.doing.text);
const readyWords = (sum) => (sum.ready && sum.readyLine ? t('roster.ready') : sum.readyLine);
/** A hero's party in a few words: it leads it, whose it is, or none (where the party hunts is the activity's to say). Pure. */
export const partyWords = (party) => (!party ? t('roster.party_none') : party.isLeader ? t('roster.party_leads')
  : party.leaderName ? t('roster.party_of', { name: party.leaderName }) : t('roster.party_in'));

function patchHero(li, x, ctx, sc) {
  const { sum, cs } = x, v = sum.vitals, viewed = sum.slot === ctx.character.slot, lv = levelOf(cs), at = activityFacts(cs, sum.doing, clockOf(ctx, cs)), slot = String(sum.slot);
  const picked = sum.slot === sc.pick;
  cls(li, 'is-sel', picked);
  paintHead(ctx.doc, li.querySelector('canvas'), cs, FACE_ROW);
  text(li.querySelector('.hz-lv'), lv ? whole(lv.level) : '');
  attr(li.querySelector('.hz-lv'), 'aria-label', lv ? t('heroes.strip_level', { level: lv.level }) : null);
  text(li.querySelector('.hz-name'), sum.name);
  cls(li.querySelector('.hz-name'), 'is-long', sum.name.length > LONG_NAME);
  text(li.querySelector('.hz-role'), roleName(sum.role));
  const pick = li.querySelector('.hz-pick');
  attr(pick, 'data-slot', slot);
  attr(pick, 'aria-label', sum.name);
  attr(pick, 'aria-pressed', picked ? 'true' : 'false');
  text(li.querySelector('.hz-doing'), doingWords(sum));
  attr(li.querySelector('.hz-doing'), 'title', doingWords(sum));
  const ready = li.querySelector('.hz-ready');
  text(ready, readyWords(sum));
  cls(ready, 'is-ready', sum.ready);
  cls(ready, 'is-short', sum.loaded && !sum.ready);
  text(li.querySelector('.hz-clock'), at.hunted ? t('roster.time_hunted', { time: at.hunted }) : at.left ? t('roster.job_left', { left: at.left }) : '');
  const [hp, mp, st] = li.querySelectorAll('.ik-bar');
  patchBar(hp, t('heroes.gauge_health'), v.hp, v.hpMax, v.hp === null ? t('heroes.hp_unknown') : vital(v.hp, v.hpMax));
  patchBar(mp, t('heroes.gauge_mana'), v.mana, v.manaMax, v.mana === null ? t('heroes.mana_unknown') : vital(v.mana, v.manaMax));
  patchBar(st, t('heroes.gauge_stamina'), v.staminaMs, v.staminaCapMs, t('roster.stamina_bar', { time: span(v.staminaMs) }));
  const show = li.querySelector('.hw-char-show');
  attr(show, 'data-slot', slot);
  attr(show, 'title', viewed ? null : t('roster.view_tip'));
  attr(show, 'aria-pressed', viewed ? 'true' : 'false');   // the hero on screen is the lit one
  prop(show, 'hidden', !ctx.goTo);
  const tl = talentsOf(cs), points = tl ? leftOf(tl) : 0, spend = li.querySelector('.hz-points');
  text(spend, points ? t('roster.talent_points', { count: points, n: whole(points) }) : '');
  prop(spend, 'hidden', !points);
  text(li.querySelector('.hz-party'), points ? '' : sum.party && !sum.party.isLeader ? t('roster.party_in') : partyWords(sum.party));   // whose party it is, whole, is the page's row beside: a leader's name was cut here; points to spend take its place on the line
  for (const b of li.querySelectorAll('[data-hs-act="hero-open"]')) attr(b, 'data-slot', slot);
  text(li.querySelector('.hz-tag'), sum.alerts ? t('roster.alert_count', { count: sum.alerts }) : '');
}

/* a hero this tab has not open: who, its Level and what the server last said of it, and Play (boot.js open-hero, the strip's own press) */
const shutRow = (doc) => element(doc, '<li class="hz-row is-shut ik-panel"><div class="hz-who"><p class="hz-line"><b class="hz-name"></b></p><p class="hz-doing"></p></div>'
  + '<div class="hz-acts"><button type="button" class="hh-tool" data-app="open-hero">' + esc(t('controls.play')) + '</button></div></li>');

function patchShut(li, h) {
  const name = h.name || t('heroes.strip_no_name', { number: h.slot + 1 }), b = li.querySelector('button');
  text(li.querySelector('.hz-name'), name);
  cls(li.querySelector('.hz-name'), 'is-long', name.length > LONG_NAME);
  text(li.querySelector('.hz-doing'), [h.level ? t('heroes.strip_level', { level: h.level }) : '', h.doing || ''].filter(Boolean).join(', '));
  attr(b, 'data-slot', String(h.slot));
  attr(b, 'title', t('heroes.strip_play_title', { name }));
}

/* one label and value row of the page; an empty value takes the row away */
function setRow(root, k, v, tone) {
  const el = root.querySelector('[data-row="' + k + '"]');
  prop(el, 'hidden', !v);
  text(el.lastElementChild, v || '');
  attr(el.lastElementChild, 'title', v || null);
  if (tone !== undefined) { cls(el.lastElementChild, 'is-gain', tone === 'gain'); cls(el.lastElementChild, 'is-loss', tone === 'loss'); }
}

/** The alerts waiting for hero `slot`, newest first: the ones its count counts (alerts.js countFor). */
export const waitingFor = (ctx, slot) => (ctx.alerts ? ctx.alerts.list().filter((a) => a.slot === slot && !a.log) : []);
/** Does a waiting alert ask for an answer (an invite, a request, an offer)? Mark All Read leaves those up. Pure. */
export const wantsAnswer = (a) => !!a.decline || a.kind === 'friend' || a.kind === 'offer';

/** Mark All Read for hero `slot`: every line of it that asks for no answer is closed, as its own cross closes it. */
export function readAll(ctx, slot) {
  for (const a of waitingFor(ctx, slot)) {
    if (wantsAnswer(a)) continue;
    if (a.split) closeSplit(ctx.account, a.split);
    ctx.alerts.dismiss(a.key);
  }
}

/* how long ago a line was raised, on the page's clock, as the alert centre stamps it (alerts.js born) */
const agoWords = (born) => { const ms = Number.isFinite(born) ? performance.now() - born : 0; return ms < 60000 ? t('roster.alert_now') : t('roster.alert_ago', { time: span(ms) }); };

function patchAlertLines(pane, ctx, slot) {
  const list = waitingFor(ctx, slot);
  rows(pane.querySelector('.hz-alerts'), list, {
    key: (a) => a.key,
    build: (a) => {
      const li = element(ctx.doc, '<li class="hz-alert"><span class="hz-alert-ico" aria-hidden="true">' + glyphSvg(ctx.glyphs, a.glyph) + '</span><div><b></b><p></p></div><small class="ik-meta"></small></li>');
      li.setAttribute('data-kind', a.kind);
      return li;
    },
    patch: (li, a) => {
      text(li.querySelector('b'), (ALERT_INDEX[a.kind] || { label: '' }).label);
      text(li.querySelector('p'), a.text);
      text(li.querySelector('small'), agoWords(a.born));
    },
  });
  prop(pane.querySelector('.hz-none'), 'hidden', list.length > 0);
  prop(pane.querySelector('[data-hs-act="alerts-read"]').parentElement, 'hidden', list.every(wantsAnswer));
}

/** Is the picked hero still open? Else the hero on screen is picked. Run before the rename panel is patched. */
export function settlePick(ctx, sc, peers) {
  if (!peers.some((cs) => cs.slot === sc.pick)) sc.pick = ctx.character.slot;
  if (!HERO_TABS.includes(sc.tab)) sc.tab = 'hero';
}

/**
 * The window as every hero's record reads now. `sc`: characters.js's scratch ({ pick, tab, pending, confirm, typed, partyMsg, inviting });
 * `inviteOf(sum)` the menu's own Invite entry for a hero, or null.
 */
export function patchHeroesIron(root, ctx, sc, sums, inviteOf) {
  dress(root, ctx);
  const hunt = huntOf(ctx.character);
  cls(root, 'is-hunting', !!hunt && !hunt.ended);   // the hunt bar takes room over the window: heroes.css closes the rows up on a short screen
  rows(root.querySelector('.hz-list'), sums, { key: (x) => String(x.sum.slot), build: () => heroRow(ctx.doc, ctx.glyphs), patch: (li, x) => patchHero(li, x, ctx, sc) });
  const shut = ctx.account && typeof ctx.account.notOpen === 'function' ? ctx.account.notOpen() : [];
  rows(root.querySelector('.hz-shut'), shut, { key: (h) => String(h.slot), build: () => shutRow(ctx.doc), patch: patchShut });
  const foot = (k, v) => text(root.querySelector('[data-foot="' + k + '"] dd'), v);
  const n = sums.length, of = (f) => sums.filter((x) => f(x.sum)).length;
  foot('heroes', (n + shut.length) + '/' + HERO_SLOTS.count);
  foot('party', of((s) => s.party) + '/' + n);
  foot('hunting', whole(of((s) => s.doing.kind === 'hunting')));
  foot('training', whole(of((s) => s.doing.kind === 'training')));
  foot('working', whole(of((s) => s.doing.kind === 'busy')));

  const x = sums.find((o) => o.sum.slot === sc.pick);
  if (!x) return;
  const { sum, cs } = x, lv = levelOf(cs);
  paintHead(ctx.doc, root.querySelector('.hz-head canvas'), cs, FACE_PAGE);
  text(root.querySelector('.hz-head-name'), sum.name);
  cls(root.querySelector('.hz-head-name'), 'is-long', sum.name.split(' ').some((w) => w.length > LONG_NAME));
  text(root.querySelector('.hz-head-sub'), [lv ? t('heroes.strip_level', { level: lv.level }) : '', roleName(sum.role)].filter(Boolean).join(' '));
  for (const b of root.querySelectorAll('[data-hs-act="hero-tab"]')) {
    const on = b.getAttribute('data-tab') === sc.tab;
    cls(b, 'is-on', on);
    attr(b, 'aria-selected', on ? 'true' : 'false');
  }
  text(root.querySelector('[data-tab="alerts"] .ik-n'), sum.alerts ? whole(sum.alerts) : '');
  for (const p of root.querySelectorAll('.hz-pane')) prop(p, 'hidden', p.getAttribute('data-pane') !== sc.tab);

  const at = activityFacts(cs, sum.doing, clockOf(ctx, cs));
  setRow(root, 'doing', doingWords(sum));
  setRow(root, 'depth', at.depth);
  setRow(root, 'hunted', at.hunted);
  setRow(root, 'left', at.left);
  setRow(root, 'ready', readyWords(sum), sum.ready ? 'gain' : sum.loaded ? 'loss' : '');
  setRow(root, 'party', partyWords(sum.party));
  setRow(root, 'size', sum.party ? sum.party.seats.length + '/' + PARTY.maxSize : '');
  const skills = skillLevelsOf(cs), il = wornItemLevel(equipmentOf(cs) || {}, wornPiecesOf(cs), temperStepsOf(cs) || {});
  prop(root.querySelector('.hz-build'), 'hidden', !skills);
  for (const k of SKILLS) setRow(root, k, skills && skills[k] ? whole(skills[k].level) : '');
  text(root.querySelector('.hz-head-sub.is-gear'), il === null ? '' : t('character.item_level') + ' ' + whole(il));
  setRow(root, 'bag', sum.bagValue === null ? '' : gold(sum.bagValue));
  const inv = root.querySelector('.hz-invite'), can = inviteOf(sum);
  attr(inv, 'data-slot', String(sum.slot));
  prop(inv, 'hidden', !can);
  text(inv, can ? can.entry.label : '');
  prop(inv, 'disabled', sc.inviting || (!!can && !!can.entry.off));
  text(root.querySelector('.hz-invite-msg'), sc.partyMsg);

  const q = renameOf(cs), price = !q ? '' : q.moderated || q.free ? t('roster.price_free') : gold(q.price);
  /* in a hunt the tab says when a rename opens, and has no field to fill */
  const later = !!q && !q.moderated && !q.available && q.why === 'hunt_open', pane = root.querySelector('[data-pane="rename"]');
  setRow(root, 'available', later ? t('roster.after_hunt') : '');
  setRow(root, 'price', price);
  setRow(root, 'next', q && q.free ? gold(q.fullPrice) : '');
  setRow(root, 'limit', q && q.moderated ? '' : t('roster.row_limit_v'));
  setRow(root, 'length', later ? '' : t('heroes.create_name_hint'));
  for (const el of [pane.querySelector('.hz-well'), pane.querySelector('.hw-rename-quote'), pane.querySelector('[data-hs-act="rename-ask"]').parentElement]) prop(el, 'hidden', later);
  setRow(root, 'pay', price);
  patchAlertLines(root.querySelector('[data-pane="alerts"]'), ctx, sum.slot);
}
