// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-players.js — THE GAME MASTER WINDOW'S PLAYERS PAGE (2072-gm-record.sql, 2027-03-13-gm-tools.sql).
//
// Who is playing, account by account; the map with how many are on each ground; the picked account, and what can be done to it. Item History takes the
// page's place while it is open (game-master-items.js).
// Every number and name is the server's answer, never an email or an address. A press is one ask. Send to Town, a mute, a ban and a rename ask once more,
// naming the hero. What the walled Game Master account may be given stands on that account's own page alone.
//   accountsOf(heroes, now)   the list's rows, an account each, in their groups. Pure
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmevents.js';
import '../../data/text/late/gmtools.js';
import { attr, cls, element, markup, prop, rows, text } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { gold, lengthWords, localDay, localWhen, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { uiIron } from '../../render/ui-skin.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { HUNT_CHART } from '../../data/hunt-chart.js';
import { depthOf } from '../../session/danger-sections.js';
import { lookNamed } from '../../session/hero-look.js';
import { gmAccount, gmBan, gmGrantGold, gmGrantItem, gmGrantLevel, gmHero, gmMute, gmOnline, gmRename, gmStop, gmUnban, gmUnmute } from '../../session/gm-intents.js';
import { roleName } from '../role-name.js';
import { lazySheet } from '../lazy-sheet.js';
import { faceHtml, paintFigures } from './social-iron/figures.js';
import { huntMap } from './hunt-map.js';
import { actItems, closeItems, openItems, patchItems } from './game-master-items.js';
import { asker, gmRefusal, groundName, heroHere, pageState } from './game-master-parts.js';

/* the map is the Hunts window's own, dressed by its sheet */
const mapSheet = lazySheet(new URL('../../styles/hunts-iron.css', import.meta.url).href + new URL(import.meta.url).search, 'hunts-iron');
const MUTE_MINUTES = Object.freeze([[15, 'panes.t_15_minutes'], [60, 'panes.t_1_hour'], [1440, 'panes.t_1_day'], [10080, 'panes.t_1_week']]);
const DAY_MS = 86400000, STALE_MS = 60000;
/* a hunt this far behind the server's clock is not running as it should (tools/hunt-health.local.mjs) */
const BEHIND_S = 32;

const stateOf = pageState(() => ({ heroes: null, at: 0, filter: '', one: null, hero: null, region: null, confirm: null }), { confirm: null });

/** The list's rows: { now, closed, fresh, players, heroes }. An account is { id, name, level, look, heroes, online, joined, gm, banned, muted }, named by its hero on screen. Pure. */
export function accountsOf(heroes, nowMs) {
  const by = new Map();
  for (const h of heroes || []) {
    const a = by.get(h.id) || { id: h.id, heroes: [], online: false, joined: Date.parse(h.joined) || 0, gm: h.gm === true, banned: h.banned === true, muted: h.muted === true };
    a.heroes.push(h); a.online = a.online || h.online === true;
    by.set(h.id, a);
  }
  const all = [...by.values()].map((a) => { const first = a.heroes.find((h) => h.online) || a.heroes.slice().sort((x, y) => x.slot - y.slot)[0]; return { ...a, name: first.name, level: first.level, slot: first.slot, look: first.look, at: first }; })
    .sort((x, y) => x.name.localeCompare(y.name));
  return { now: all.filter((a) => a.online), closed: all.filter((a) => !a.online), fresh: all.filter((a) => a.joined && nowMs - a.joined < DAY_MS), players: all.length, heroes: (heroes || []).length };
}

const GROUPS = Object.freeze([['now', 'gmtools.pl_now'], ['closed', 'gmtools.pl_closed'], ['fresh', 'gmtools.pl_new']]);
const field = (name, label, more = '') => '<input class="hh-num gm-field ' + name + '" ' + more + ' aria-label="' + esc(label) + '" placeholder="' + esc(label) + '">';
const act = (a, label, o) => IK.btn(t(label), { act: a, ...o });
/* Every element the patch finds by a class carries a class no other element of the page carries. */
const SKELETON = () => '<div class="gp-home"><div class="gp-list"><div class="gp-ask">' + IK.search({ placeholder: t('gmtools.pl_name'), label: t('gmtools.pl_name'), attrs: { class: 'gm-find', maxlength: 20, 'data-hs-act': 'gm-find' } })
  + act('gm-look', 'gmtools.pl_find') + act('gm-online', 'gmtools.refresh') + '</div>'
  + GROUPS.map(([g, label]) => '<section class="gp-group gp-g-' + g + '" hidden><h3 class="ik-sec"><span>' + esc(t(label)) + ' <span class="gp-n-' + g + '"></span></span></h3><ul class="gp-rows gp-' + g + '"></ul></section>').join('')
  + '<p class="hh-empty gm-none"></p></div>'
  + '<div class="gp-mid"><div class="ik-tabs gp-regions" role="tablist">' + HUNT_CHART.map((c) => IK.tab(t('hunts.region_' + c.region), { act: 'gm-region', attrs: { 'data-region': c.region } })).join('') + '</div>'
  + '<div class="hmap gp-chart"><div class="hmap-frame ik-panel"><div class="hmap-map gp-map"></div>' + '<i class="hmap-tack"></i>'.repeat(4) + '</div></div><div class="gp-totals"></div></div>'
  + '<div class="gp-one" hidden><h3 class="gp-name"></h3><p class="gp-sub"></p><section class="gp-party"><h4 class="ik-sec">' + esc(t('gmtools.pl_heroes')) + '</h4><ul class="gp-heroes"></ul></section>'
  + '<div class="gp-facts"></div><section class="gp-acts"><h4 class="ik-sec">' + esc(t('gmtools.pl_actions')) + '</h4>' + field('gm-why', t('gmtools.reason'), 'type="text" maxlength="200"')
  + '<div class="gp-btns">' + act('gm-items', 'gmtools.it_title') + act('gm-stop', 'gmtools.pl_home') + act('gm-rename', 'gmtools.pl_rename') + act('gm-ban', 'gmtools.pl_ban') + act('gm-unban', 'gmtools.pl_unban') + act('gm-mute', 'gmtools.pl_mute')
  + '<select class="hh-select gm-minutes" aria-label="' + esc(t('gmtools.pl_mute_for')) + '">' + MUTE_MINUTES.map(([m, w]) => '<option value="' + m + '">' + esc(t(w)) + '</option>').join('') + '</select>' + act('gm-unmute', 'gmtools.pl_unmute') + '</div></section>'
  + '<div class="gm-confirm" hidden><p class="gm-ask"></p><div class="gm-row">' + IK.btn('', { primary: true, act: 'gm-yes' }) + act('gm-no', 'gmtools.cancel') + '</div></div>'
  + '<section class="gp-own" hidden><h4 class="ik-sec">' + esc(t('gmtools.pl_own')) + '</h4>' + field('gm-grant-why', t('gmtools.reason'), 'type="text" maxlength="200"')
  + '<div class="gm-row">' + field('gm-gold', t('gmtools.gold'), 'type="number" min="1"') + act('gm-give-gold', 'gmtools.pl_give_gold') + '</div>'
  + '<div class="gm-row">' + field('gm-item', t('gmtools.pl_item_id'), 'type="text" maxlength="64"') + field('gm-qty', t('gmtools.quantity'), 'type="number" min="1"') + act('gm-give-item', 'gmtools.pl_give_item') + '</div>'
  + '<div class="gm-row">' + field('gm-level', t('gmtools.level'), 'type="number" min="2"') + act('gm-give-level', 'gmtools.pl_raise') + '</div></section></div></div>'
  + '<div class="gp-items" hidden></div><p class="gm-said" role="status" aria-live="polite"></p>';

/* ── The list ── */
const flags = (a) => [a.gm ? t('gmtools.pl_gm') : '', a.banned ? t('gmtools.pl_banned') : '', a.muted ? t('gmtools.pl_muted') : ''].filter(Boolean).join(' · ');
const heroesWord = (n) => t(n === 1 ? 'gmtools.pl_hero_1' : 'gmtools.pl_hero_n', { n });
function patchList(root, ctx, st, all) {
  const like = st.filter.toLowerCase(), picked = st.one && st.one.id;
  for (const [g] of GROUPS) {
    const list = all[g].filter((a) => !like || a.heroes.some((h) => h.name.toLowerCase().includes(like)));
    attr(root.querySelector('.gp-g-' + g), 'hidden', list.length ? null : '');
    text(root.querySelector('.gp-n-' + g), '(' + list.length + ')');
    rows(root.querySelector('.gp-' + g), list, {
      key: (a) => a.id,
      build: (a) => element(ctx.doc, '<li><button type="button" class="ik-panel gm-pick" data-hs-act="gm-pick" data-id="' + esc(a.id) + '" data-slot="' + a.slot + '"><i class="gp-face">' + (lookNamed(a.look) ? faceHtml(lookNamed(a.look)) : '')
        + '</i><b class="gp-r-name"></b><small class="gp-r-at"></small><span class="gp-r-n"></span></button></li>'),
      patch: (li, a) => {
        const b = li.firstElementChild;
        cls(b, 'is-sel', a.id === picked); attr(b, 'aria-pressed', String(a.id === picked)); attr(b, 'data-slot', String(a.slot));
        text(b.querySelector('.gp-r-name'), a.name); text(b.querySelector('.gp-r-at'), g === 'fresh' ? t('gmtools.pl_joined_at', { time: localWhen(a.joined, Date.now()) }) : [heroHere(a.at), flags(a)].filter(Boolean).join(' · '));
        text(b.querySelector('.gp-r-n'), heroesWord(a.heroes.length));
      },
    });
  }
  text(root.querySelector('.gm-none'), !st.heroes ? t('gmtools.reading') : !all.players ? t('gmtools.pl_none') : '');
  cls(root.querySelector('.gm-none'), 'is-on', !st.heroes || !all.players);
  paintFigures(root.querySelector('.gp-list'), ctx.doc);
}

/* ── The map: a ground's name with its count ── */
function patchMap(root, ctx, st, all) {
  const on = uiIron(ctx.doc) && !!st.heroes, mid = root.querySelector('.gp-mid'), count = {};
  attr(mid, 'hidden', on ? null : '');
  if (!on) return;
  /* a ground counts accounts, not heroes: four heroes of one player are one visit */
  for (const a of [...all.now, ...all.closed]) for (const g of new Set(a.heroes.map((h) => h.hunt).filter(Boolean))) count[g] = (count[g] || 0) + 1;
  const here = st.one && (st.one.heroes.find((h) => h.slot === st.slot) || {}).hunt, regionOf = (g) => (HUNT_CHART.find((c) => c.pins.some((p) => p.hunt === g)) || {}).region;
  const most = Object.keys(count).filter(regionOf).sort((a, b) => count[b] - count[a])[0], region = st.region || (here && regionOf(here)) || (most && regionOf(most)) || HUNT_CHART[0].region;
  for (const b of root.querySelectorAll('.gp-regions .ik-tab')) { const is = b.getAttribute('data-region') === region; cls(b, 'is-on', is); attr(b, 'aria-selected', String(is)); }
  const chart = HUNT_CHART.find((c) => c.region === region);
  const pins = chart.pins.map((p) => ({ hunt: p.hunt, name: groundName(p.hunt) + (count[p.hunt] ? ' · ' + count[p.hunt] : ''), tip: groundName(p.hunt), fit: count[p.hunt] ? 'in' : 'out', seen: true, crowned: false }));
  const heroes = [...all.now, ...all.closed].flatMap((a) => a.heroes);
  markup(root.querySelector('.gp-totals'), IK.row(t('gmtools.pl_t_players'), whole(all.players)) + IK.row(t('gmtools.pl_t_heroes'), whole(all.heroes)) + IK.row(t('gmtools.pl_t_hunting'), whole(heroes.filter((h) => h.hunt).length))
    + IK.row(t('gmtools.pl_t_working'), whole(heroes.filter((h) => !h.hunt && h.job).length)) + IK.row(t('gmtools.pl_t_new'), whole(all.fresh.length)) + IK.row(t('gmtools.pl_t_read'), localWhen(st.at, Date.now())));
  const host = root.querySelector('.gp-map'), key = JSON.stringify([region, pins.map((p) => p.name), here]);
  mapSheet().then(() => {
    if (!host.isConnected || host.gmDrawn === key) return;
    /* a name's count is part of it: the map writes names once, so new counts are a new map */
    if (host.gmDrawn !== undefined) host.huntMap = null;
    host.gmDrawn = key;
    host.huntMap = host.huntMap || huntMap(host);
    host.huntMap.show({ region, pins, pick: here || null, next: null });
  }, () => {});
}

/* ── The picked account ── */
const LINE = (v) => (v === null || v === undefined ? '' : String(v));
/** The label and value rows of an account and its picked hero. `h`: hr_gm_hero's answer about it, or null. Pure. */
export function factsHtml(a, slot, h, nowMs) {
  const at = a.heroes.find((x) => x.slot === slot) || null, d = at && at.hunt ? depthOf(at.hunt, at.depth) : null, left = at && at.since ? lengthWords(nowMs - Date.parse(at.since)) : '';
  const doing = !at || (!at.hunt && !at.job) ? '' : IK.sec(t(at.hunt ? 'gmtools.pl_hunt' : 'gmtools.pl_work')) + (at.hunt
    ? IK.row(t('gmtools.pl_ground'), groundName(at.hunt)) + (d ? IK.row(t('gmtools.pl_depth'), d.depth + '/' + d.of) : '') + (left ? IK.row(t('gmtools.pl_for'), left) : '')
      + IK.row(t('gmtools.pl_status'), at.leaving ? t('gmtools.pl_leaving') : at.lag_s > BEHIND_S ? t('gmtools.pl_behind', { time: lengthWords(at.lag_s * 1000) }) : t('gmtools.pl_fine'), at.leaving ? {} : { tone: at.lag_s > BEHIND_S ? 'loss' : 'gain' })
    : IK.row(t('gmtools.pl_job'), heroHere(at)) + (left ? IK.row(t('gmtools.pl_worked'), left) : ''));
  const more = h && h.id === a.id && h.slot === slot ? h : null, party = more && Array.isArray(more.party) ? more.party.map((m) => m.name).join(', ') : '';
  return doing + (party ? IK.row(t('gmtools.pl_party'), party) : '') + IK.sec(t('gmtools.pl_account')) + IK.row(t('gmtools.gold'), gold(Number(a.gold)), { tone: 'gold' })
    + IK.row(t('gmtools.pl_bugs'), a.bugs ? t('gmtools.pl_open', { n: a.bugs }) : t('gmtools.none')) + IK.row(t('gmtools.pl_reports'), a.reports ? t('gmtools.pl_of_open', { n: a.reports, open: a.reports_open }) : t('gmtools.none'))
    + (a.muted_until ? IK.row(t('gmtools.pl_muted_until'), localWhen(Date.parse(a.muted_until), nowMs), { tone: 'loss' }) : '') + (a.banned ? IK.row(t('gmtools.pl_ban_state'), t('gmtools.pl_banned'), { tone: 'loss' }) : '')
    + (more && more.refusals && more.refusals.length ? IK.sec(t('gmtools.pl_refused')) + more.refusals.map((r) => IK.row(LINE(r.intent), LINE(r.code) + ' ×' + LINE(r.n), { sub: true })).join('') : '');
}
function patchOne(root, ctx, st) {
  const a = st.one, own = !!a && a.gm && a.id === ctx.account.userId, now = Date.now(), $ = (q) => root.querySelector(q);
  attr($('.gp-one'), 'hidden', a ? null : ''); cls($('.gp-home'), 'has-one', !!a);
  if (!a) return;
  const h = a.heroes.find((x) => x.slot === st.slot);
  text($('.gp-name'), h ? h.name : ''); text($('.gp-sub'), [t(a.online ? 'gmtools.pl_online' : 'gmtools.pl_seen', { time: a.seen ? localWhen(Date.parse(a.seen), now) : '' }), a.joined ? t('gmtools.pl_joined', { date: localDay(Date.parse(a.joined)) }) : ''].filter(Boolean).join(' · '));
  rows($('.gp-heroes'), a.heroes, {
    key: (x) => x.slot, build: (x) => element(ctx.doc, '<li><button type="button" class="gp-hero" data-hs-act="gm-hero" data-slot="' + x.slot + '"><span></span><b></b></button></li>'),
    patch: (li, x) => { const b = li.firstElementChild; attr(b, 'aria-pressed', String(x.slot === st.slot)); text(b.firstChild, [x.name, roleName(x.role), heroHere(x)].filter(Boolean).join(' · ')); text(b.lastChild, t('gmtools.pl_level', { level: x.level })); },
  });
  markup($('.gp-facts'), factsHtml(a, st.slot, st.hero, now));
  /* Off while a press is out, and what does not fit the hero's state is not offered; the server decides the rest and the line says why. */
  const show = { 'gm-stop': !!h && !!(h.hunt || h.job), 'gm-ban': !a.banned, 'gm-unban': a.banned, 'gm-mute': !a.muted_until, 'gm-unmute': !!a.muted_until };
  for (const [k, on] of Object.entries(show)) attr($('[data-hs-act="' + k + '"]'), 'hidden', on ? null : '');
  attr($('.gm-minutes'), 'hidden', a.muted_until ? '' : null); attr($('.gp-own'), 'hidden', own ? null : '');
  const c = st.confirm;
  attr($('.gm-confirm'), 'hidden', c ? null : '');
  if (c) { text($('.gm-ask'), c.ask); text($('[data-hs-act="gm-yes"]'), c.yes); }
}

export function patchPlayers(root, ctx) {
  const st = stateOf(ctx);
  if (!root.firstChild) {
    root.innerHTML = SKELETON();
    /* typing narrows the list; Enter finds any hero, playing or not */
    root.querySelector('.gm-find').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); actPlayers(ctx, root, 'gm-look', { type: 'click' }, e.target); } });
  }
  /* the list reads itself again once it is a minute old and looked at */
  if (!st.pending && Date.now() - st.at > STALE_MS) { st.at = Date.now(); run(root, ctx, (s) => readOnline(ctx, s)); return; }
  const inItems = patchItems(root.querySelector('.gp-items'), ctx);
  attr(root.querySelector('.gp-items'), 'hidden', inItems ? null : ''); attr(root.querySelector('.gp-home'), 'hidden', inItems ? '' : null);
  if (!inItems) { const all = accountsOf(st.heroes, Date.now()); patchList(root, ctx, st, all); patchMap(root, ctx, st, all); patchOne(root, ctx, st); }
  for (const b of root.querySelectorAll('.gp-home button[data-hs-act^="gm-"]:not([data-hs-act="gm-no"])')) prop(b, 'disabled', st.pending);
  text(root.querySelector('.gm-said'), inItems ? '' : st.said);
}
const run = asker(stateOf, patchPlayers);

const refused = (ctx, st, r) => { st.said = gmRefusal(r, ctx.character); };
const said = (ctx, st, r, done) => { if (r && r.ok) st.said = done; else refused(ctx, st, r || { error: 'network' }); };
async function readOnline(ctx, st) { const r = await gmOnline(ctx.account); st.at = Date.now(); if (r.ok) st.heroes = r.heroes; else refused(ctx, st, r); }
/* one hero by its account and slot, or by a name; then its account */
async function readOne(ctx, st, target, slot) {
  st.confirm = null;   // a confirm waits on the hero it names: looking at any hero ends it
  const h = await gmHero(ctx.account, target, slot);
  if (!h.ok) { refused(ctx, st, h); return; }
  const a = await gmAccount(ctx.account, h.hero.id);
  if (!a.ok) { refused(ctx, st, a); return; }
  st.hero = h.hero; st.one = a.account; st.slot = h.hero.slot; st.region = null;
}
/* After an act, the page says what the server says now. */
async function reread(ctx, st) { const s = st.said; await readOne(ctx, st, st.one.id, st.slot); await readOnline(ctx, st); st.said = s; }

const CONFIRMS = Object.freeze({
  'gm-stop': (n) => ({ ask: t('gmtools.pl_home_ask', { name: n }), yes: t('gmtools.pl_home'), verb: 'stop' }),
  'gm-mute': (n, m) => ({ ask: t('gmtools.pl_mute_ask', { name: n, time: t(m[1]) }), yes: t('gmtools.pl_mute'), verb: 'mute', m }),
  'gm-ban': (n) => ({ ask: t('gmtools.pl_ban_ask', { name: n }), yes: t('gmtools.pl_ban'), verb: 'ban' }),
  'gm-rename': (n) => ({ ask: t('gmtools.pl_rename_ask', { name: n }), yes: t('gmtools.pl_rename'), verb: 'rename' }),
});
async function runConfirmed(ctx, st, c, why) {
  const { id, slot, name } = c, account = ctx.account;
  st.confirm = null;
  if (c.verb === 'stop') { const r = await gmStop(account, ctx.character, id, slot, why); said(ctx, st, r, t(r && r.kind === 'hunt' ? 'gmtools.pl_going' : 'gmtools.pl_stopped', { name })); }
  if (c.verb === 'rename') said(ctx, st, await gmRename(account, id, slot, why), t('gmtools.pl_renamed', { name }));
  if (c.verb === 'mute') said(ctx, st, await gmMute(account, id, c.m[0], why), t('gmtools.pl_mute_done', { name }));
  if (c.verb === 'ban') {
    const r = await gmBan(account, id, why);
    said(ctx, st, r, t('gmtools.pl_ban_done', { name }));
    /* A town job needs the engine: each one the server named stops by the player's own path. */
    if (r && r.ok) for (const j of r.jobs || []) { const s = await gmStop(account, ctx.character, id, j.slot, why); if (!s.ok) refused(ctx, st, s); }
  }
  await reread(ctx, st);
}

/** A hero to look at, asked for by another page (a report's), its reason written for the journal. */
export function lookAt(root, ctx, target, slot, why) {
  closeItems(ctx);
  run(root, ctx, async (st) => { await readOne(ctx, st, target, slot); root.querySelector('.gm-why').value = why; });
}

const count = (input) => { const n = Number(input.value); return Number.isSafeInteger(n) ? n : 0; };
export function actPlayers(ctx, root, action, ev, btn) {
  const st = stateOf(ctx), $ = (q) => root.querySelector(q), cs = ctx.character, account = ctx.account;
  if (action === 'gm-find') { if (ev.type === 'input') { st.filter = btn.value.trim(); if (!st.pending) patchPlayers(root, ctx); } return false; }
  if (ev.type !== 'click') return false;
  const why = () => $('.gm-why').value, grantWhy = () => $('.gm-grant-why').value, h = st.one && st.one.heroes.find((x) => x.slot === st.slot);
  if (CONFIRMS[action] && h) {
    const m = MUTE_MINUTES.find(([n]) => String(n) === $('.gm-minutes').value) || MUTE_MINUTES[0];
    st.confirm = { ...CONFIRMS[action](h.name, m), id: st.one.id, slot: h.slot, name: h.name }; st.said = ''; patchPlayers(root, ctx); return false;
  }
  if (action === 'gm-no') { st.confirm = null; patchPlayers(root, ctx); return false; }
  if (action === 'gm-region') { st.region = btn.getAttribute('data-region'); patchPlayers(root, ctx); return false; }
  if (action === 'gm-items' && h) { openItems(ctx, { id: st.one.id, name: h.name, heroes: st.one.heroes, own: st.one.gm }); patchPlayers(root, ctx); return false; }
  const after = async (s, r, done) => { said(ctx, s, r, done); await reread(ctx, s); };
  const go = {
    'gm-look': async (s) => { const name = $('.gm-find').value.trim(); if (name) await readOne(ctx, s, name, null); },
    'gm-online': (s) => readOnline(ctx, s),
    'gm-pick': (s) => readOne(ctx, s, btn.getAttribute('data-id'), Number(btn.getAttribute('data-slot'))),
    /* the map's own press: the first account on that ground */
    pick: (s) => { const a = (s.heroes || []).find((x) => x.hunt === btn.getAttribute('data-hunt')); return a ? readOne(ctx, s, a.id, a.slot) : null; },
    'gm-hero': (s) => readOne(ctx, s, s.one.id, Number(btn.getAttribute('data-slot'))),
    'gm-yes': (s) => (s.confirm ? runConfirmed(ctx, s, s.confirm, why()) : null),
    'gm-unmute': async (s) => after(s, await gmUnmute(account, s.one.id, why()), t('gmtools.pl_unmute_done', { name: h.name })),
    'gm-unban': async (s) => after(s, await gmUnban(account, s.one.id, why()), t('gmtools.pl_unban_done', { name: h.name })),
    'gm-give-gold': async (s) => after(s, await gmGrantGold(account, cs, count($('.gm-gold')), grantWhy()), t('gmtools.pl_gold_done')),
    'gm-give-item': async (s) => after(s, await gmGrantItem(account, cs, $('.gm-item').value.trim(), count($('.gm-qty')), grantWhy()), t('gmtools.pl_item_done')),
    'gm-give-level': async (s) => after(s, await gmGrantLevel(account, cs, count($('.gm-level')), grantWhy()), t('gmtools.pl_level_done')),
  }[action];
  if (go) run(root, ctx, go);
  return false;
}

export const PLAYERS = Object.freeze({ id: 'players', label: 'gmevents.tab_players', acts: Object.freeze(['gm-', 'gi-', 'pick']), patch: patchPlayers,
  act: (ctx, root, action, ev, btn) => (action.startsWith('gi-') ? actItems(ctx, root.querySelector('.gp-items'), action, ev, btn, () => patchPlayers(root, ctx)) : actPlayers(ctx, root, action, ev, btn)) });
