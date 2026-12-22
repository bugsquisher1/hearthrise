// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/characters-iron.js — THE HEROES WINDOW UNDER THE NEW INTERFACE (?ui=iron, src/render/ui-skin.js; the owner's approved
// Heroes prototype, 2026-12-22: art/ui-concepts/2026-12-21/heroes on claude/project-thread-f5rq57).
//
// One row a hero: its face in its own colors with its Level, its role, what it is doing, its readiness, its party and three
// bars, with View and Rename. Beside the list, the picked hero's page: Hero (its numbers, Invite, View Character), Rename (the server's
// quote, ./characters.js's one rename panel) and Alerts (its waiting lines, Mark All Read, which kinds it sends). Heroes this tab has not
// open stand in the list with Play, as the strip lists them. The recruit press (./recruits-pane.js) stands under the rows.
// ./characters.js owns every press and intent; this file draws and says which hero and tab are picked. Every number is the server's
// (../command-model.js summaryOf, the hero's own record); one the server did not send is left out, never worked out here.
// ════════════════════════════════════════════════════════════════════════
import { rows, text, cls, prop, attr, style, element } from '../../render/paint.js';
import { whole, gold, hoursWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { outfitArt, outfitMasks, outfitHead, drawOutfit, dyesOf } from '../../render/outfit-sprite.js';
import { lookColors } from '../../data/outfits.js';
import { ALERT_INDEX } from '../../data/alerts.js';
import { HUNT_ROLES } from '../../data/hunt-roles.js';
import { HERO_SLOTS } from '../../data/shops.js';
import { PARTY } from '../../data/party.js';
import { heroSprite } from '../../session/hero-look.js';
import { outfitOf, levelOf } from '../../session/character-sections.js';
import { goldOf, renameOf } from '../../session/item-sections.js';
import { huntOf, analyzerOf, sessionClockMs, serverNowOf } from '../../session/hunt-sections.js';
import { openJobOf } from '../../session/trade-sections.js';
import '../../data/text/late/roster.js';
import { lazySheet } from '../lazy-sheet.js';
import { glyphSvg } from '../widgets/bits.js';
import { ironMarks } from '../widgets/hunt-topbar.js';
import { closeSplit } from '../own-party.js';

export const HERO_TABS = Object.freeze(['hero', 'rename', 'alerts']);

/* a face's crop of the idle frame, art px a side: the row's socket and the page's */
const FACE_ROW = 20, FACE_PAGE = 28;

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
    + '<dl class="hz-foot">' + ['heroes', 'party', 'hunting', 'working', 'gold'].map((k) => fact(k, t('roster.foot_' + k))).join(IK.vdiv()) + '</dl></div>'
    + '<section class="hz-side"><header class="hz-head">' + face(FACE_PAGE) + '<div><h3 class="hz-head-name"></h3><p class="hz-head-sub"></p></div></header>'
    + IK.tabs(HERO_TABS.map(tab).join(''))
    + '<div class="hz-pane" data-pane="hero">'
    + IK.sec(t('roster.sec_status')) + row('doing', t('roster.row_activity')) + row('depth', t('hud.depth')) + row('hunted', t('roster.row_hunted')) + row('left', t('roster.row_left'))
    + row('ready', t('roster.row_ready')) + row('party', t('roster.row_party')) + row('size', t('roster.row_party_size'))
    + IK.sec(t('roster.sec_vitals')) + row('hp', t('hud.hp_k')) + row('mana', t('hud.mana_k')) + row('stamina', t('heroes.gauge_stamina'))
    + row('bag', t('roster.row_stash'), { tone: 'gold' })
    + '<div class="hz-do">' + IK.btn('', { act: 'invite', cls: 'hz-invite' }) + IK.btn(t('roster.view_sheet'), { act: 'hero-sheet' }) + '</div>'
    + '<p class="hh-intent-msg hz-invite-msg" role="status" aria-live="polite"></p></div>'
    /* the one rename panel's hooks (characters.js patchRename and its presses), its facts as rows */
    + '<div class="hw-rename hz-pane" data-pane="rename"><h3 class="ik-sec hw-rename-head"></h3>'
    + row('available', t('roster.row_available')) + row('price', t('roster.row_price'), { tone: 'gold' }) + row('limit', t('roster.row_limit')) + row('length', t('roster.row_length'), { sub: true })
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

function heroRow(doc) {
  return element(doc, '<li class="hz-row ik-panel">'
    + '<button type="button" class="hz-pick" data-hs-act="hero-pick"></button>'
    + face(FACE_ROW) + '<b class="hz-lv"></b>'
    + '<div class="hz-who"><p class="hz-line"><b class="hz-name"></b><span class="hz-role"></span></p>'
    + '<p class="hz-doing"></p><p class="hz-facts"><span class="hz-ready"></span><span class="hz-clock"></span><span class="hz-party"></span></p></div>'
    + '<div class="hz-bars">' + IK.bar('hp', 0, '-', 'mid') + IK.bar('mp', 0, '-', 'mid') + IK.bar('xp', 0, '-', 'mid') + '</div>'
    + '<div class="hz-acts"><button type="button" class="hh-tool hw-char-show" data-hs-act="show"></button>'
    + '<button type="button" class="hh-tool hz-ren" data-hs-act="rename">' + esc(t('controls.rename')) + '</button></div>'
    + '<span class="hz-tag"></span></li>');
}

/* the new interface writes a time closed up, "2h 35m" (owner's language brief 2026-12-22) */
const span = (ms) => hoursWords(ms).replace(/(\d) (?=[hm])/g, '$1');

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

/* THE FACES: the hero's own outfit sprite in its own colors, drawn once a look when the art lands (outfit-sprite.js keeps each set once a page) */
function paintFace(doc, canvas, cs, px) {
  const sprite = heroSprite(cs), dyes = dyesOf(lookColors(sprite, (outfitOf(cs) || {}).base || null), doc), sig = sprite + '|' + dyes.join(',');
  if (!doc.baseURI || canvas.getAttribute('data-look') === sig) return;
  attr(canvas, 'data-look', sig);
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  const draw = (art, masks) => {
    const at = canvas.getAttribute('data-look') === sig ? outfitHead(art, sprite) : null;
    if (at) drawOutfit(canvas, art, sprite, { dir: 's', scale: 2, dyes, masks, crop: [Math.round(at.cx - px / 2), at.top - 2, px, px] });
  };
  outfitArt(doc, v, [sprite]).then((art) => {
    draw(art, null);
    if (dyes.some(Boolean)) outfitMasks(doc, v, [sprite]).then((masks) => draw(art, masks)).catch(() => {});   // no masks: the outfit as it is drawn
  }).catch(() => { if (canvas.getAttribute('data-look') === sig) attr(canvas, 'data-look', null); });   // the next paint asks again
}

/* one server clock for every row: a hero nobody watches heard the time only at its last answer, and the freshest answer is the time */
const clockOf = (ctx, cs) => { const at = [cs, ctx.character, ...ctx.peers()].map(serverNowOf).filter(Number.isFinite); return at.length ? Math.max(...at) : null; };

/** What a hero's activity adds, from its own record: { depth, hunted, left } in words, '' for each the server did not say. `now`: the server's clock. Pure. */
export function activityFacts(cs, doing, now = serverNowOf(cs)) {
  const out = { depth: '', hunted: '', left: '' };
  const h = doing.kind === 'hunting' ? huntOf(cs) : null;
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
const roleWord = (id) => (id && Object.hasOwn(HUNT_ROLES, id) ? HUNT_ROLES[id].label : '');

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
  paintFace(ctx.doc, li.querySelector('canvas'), cs, FACE_ROW);
  text(li.querySelector('.hz-lv'), lv ? whole(lv.level) : '');
  attr(li.querySelector('.hz-lv'), 'aria-label', lv ? t('heroes.strip_level', { level: lv.level }) : null);
  text(li.querySelector('.hz-name'), sum.name);
  text(li.querySelector('.hz-role'), roleWord(sum.role));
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
  text(li.querySelector('.hz-party'), partyWords(sum.party));
  const [hp, mp, st] = li.querySelectorAll('.ik-bar');
  patchBar(hp, t('heroes.gauge_health'), v.hp, v.hpMax, v.hp === null ? t('heroes.hp_unknown') : vital(v.hp, v.hpMax));
  patchBar(mp, t('heroes.gauge_mana'), v.mana, v.manaMax, v.mana === null ? t('heroes.mana_unknown') : vital(v.mana, v.manaMax));
  patchBar(st, t('heroes.gauge_stamina'), v.staminaMs, v.staminaCapMs, t('roster.stamina_bar', { time: span(v.staminaMs) }));
  const show = li.querySelector('.hw-char-show');
  attr(show, 'data-slot', slot);
  attr(show, 'title', viewed ? null : t('roster.view_tip'));
  prop(show, 'disabled', viewed || !ctx.goTo);
  text(show, t(viewed ? 'heroes.on_screen' : 'roster.view'));
  const ren = li.querySelector('[data-hs-act="rename"]');
  attr(ren, 'data-slot', slot);
  prop(ren, 'disabled', sc.pending);
  text(li.querySelector('.hz-tag'), sum.alerts ? t('roster.alert_count', { count: sum.alerts }) : '');
}

/* a hero this tab has not open: who, its Level and what the server last said of it, and Play (boot.js open-hero, the strip's own press) */
const shutRow = (doc) => element(doc, '<li class="hz-row is-shut ik-panel"><div class="hz-who"><p class="hz-line"><b class="hz-name"></b></p><p class="hz-doing"></p></div>'
  + '<div class="hz-acts"><button type="button" class="hh-tool" data-app="open-hero">' + esc(t('controls.play')) + '</button></div></li>');

function patchShut(li, h) {
  const name = h.name || t('heroes.strip_no_name', { number: h.slot + 1 }), b = li.querySelector('button');
  text(li.querySelector('.hz-name'), name);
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
  rows(root.querySelector('.hz-list'), sums, { key: (x) => String(x.sum.slot), build: () => heroRow(ctx.doc), patch: (li, x) => patchHero(li, x, ctx, sc) });
  const shut = ctx.account && typeof ctx.account.notOpen === 'function' ? ctx.account.notOpen() : [];
  rows(root.querySelector('.hz-shut'), shut, { key: (h) => String(h.slot), build: () => shutRow(ctx.doc), patch: patchShut });
  const foot = (k, v) => text(root.querySelector('[data-foot="' + k + '"] dd'), v);
  const n = sums.length, of = (f) => sums.filter((x) => f(x.sum)).length;
  foot('heroes', (n + shut.length) + '/' + HERO_SLOTS.count);
  foot('party', of((s) => s.party) + '/' + n);
  foot('hunting', whole(of((s) => s.doing.kind === 'hunting')));
  foot('working', whole(of((s) => s.doing.kind === 'busy')));
  foot('gold', gold(goldOf(ctx.character)));

  const x = sums.find((o) => o.sum.slot === sc.pick);
  if (!x) return;
  const { sum, cs } = x, lv = levelOf(cs), v = sum.vitals;
  paintFace(ctx.doc, root.querySelector('.hz-head canvas'), cs, FACE_PAGE);
  text(root.querySelector('.hz-head-name'), sum.name);
  text(root.querySelector('.hz-head-sub'), [lv ? t('heroes.strip_level', { level: lv.level }) : '', roleWord(sum.role)].filter(Boolean).join(' '));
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
  setRow(root, 'hp', vital(v.hp, v.hpMax));
  setRow(root, 'mana', vital(v.mana, v.manaMax));
  setRow(root, 'stamina', span(v.staminaMs));
  setRow(root, 'bag', sum.bagValue === null ? '' : gold(sum.bagValue));
  const inv = root.querySelector('.hz-invite'), can = inviteOf(sum);
  attr(inv, 'data-slot', String(sum.slot));
  prop(inv, 'hidden', !can);
  text(inv, can ? can.entry.label : '');
  prop(inv, 'disabled', sc.inviting || (!!can && !!can.entry.off));
  text(root.querySelector('.hz-invite-msg'), sc.partyMsg);

  const q = renameOf(cs), price = !q ? '' : q.moderated ? t('roster.price_free') : gold(q.price);
  /* in a hunt the tab says when a rename opens, and has no field to fill */
  const later = !!q && !q.moderated && !q.available && q.why === 'hunt_open', pane = root.querySelector('[data-pane="rename"]');
  setRow(root, 'available', later ? t('roster.after_hunt') : '');
  setRow(root, 'price', price);
  setRow(root, 'limit', q && q.moderated ? '' : t('roster.row_limit_v'));
  setRow(root, 'length', later ? '' : t('heroes.create_name_hint'));
  for (const el of [pane.querySelector('.hz-well'), pane.querySelector('.hw-rename-quote'), pane.querySelector('[data-hs-act="rename-ask"]').parentElement]) prop(el, 'hidden', later);
  setRow(root, 'pay', price);
  patchAlertLines(root.querySelector('[data-pane="alerts"]'), ctx, sum.slot);
}
