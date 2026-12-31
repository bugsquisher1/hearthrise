// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/clan-iron.js — THE CLAN UNDER ITS OWN CLOTH (?ui=iron; the owner's approved Clan, 2026-12-22): the clan's cloth hangs between two
// torches, its tag cut on the plate, and beside it the members; in no clan, the clans to join, the invitations, and founding one.
//
// ./clan.js fetches this body the first time the window is drawn under the new interface and hands it every patch and press; the roster it reads and
// the settle that follows a press are its own (`run`), the verbs are src/session/clan-intents.js. A question stands in the foot
// (./social-iron/parts.js). The cloth's dye and division follow the tag: the server keeps no colors, and every page draws a tag the same.
// Every number is the server's roster or browser answer; the founding price is the one it quoted.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/crew.js';
import '../../data/text/late/clan.js';
import '../../data/text/late/clanboss.js';
import '../../data/text/late/clanmap.js';
import '../../data/text/late/clansupply.js';
import { IK } from '../../render/iron-kit.js';
import { attr, text } from '../../render/paint.js';
import { gold, whole } from '../../render/format.js';
import { readsTrue } from '../../render/true-pixels.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { CLAN_RULES } from '../../data/clans.js';
import { HUNT_INDEX } from '../../data/hunts.js';
import { goldOf } from '../../session/item-sections.js';
import { trainingPhrase } from '../../session/training-sections.js';
import { answerAsk, askJoin, claim, decline, found, foundCheck, foundFault, invite, join, kick, leave, rank, revoke, setPolicy, withdrawAsk } from '../../session/clan-intents.js';
import { dropAsk } from '../armed-ask.js';
import { entriesFor, markPlayer, playerTargetOf } from '../context-menu.js';
import { menuProvidersOf } from '../menu-providers.js';
import { actBoss, hasBoss, patchBossIron } from './clan-boss-pane.js';
import { actMap, patchMap } from './clan-map-pane.js';
import { actSupply, patchSupply } from './clan-supply-pane.js';
import { needGoldWords, purseShort, refusalWords } from '../intent-words.js';
import { skillName } from '../widgets/bits.js';
import { ask, attrsHtml, cardsOf, clearField, draw, footAct, footHtml, frameHtml, hoverAct, inTown, isShort, patchField, settle, tabsHtml, typed } from './social-iron/parts.js';

const BODY = '<div class="so-cl"><div class="so-cl-side"><div class="so-wall"><i class="so-cloth" aria-hidden="true"></i><canvas class="so-tag" width="160" height="60" aria-hidden="true"></canvas>'
  + '<i class="so-torch" aria-hidden="true"></i><i class="so-torch is-far" aria-hidden="true"></i></div><b class="so-cl-n"></b><div class="so-cl-facts"></div></div><div class="so-cl-list"></div></div><div class="so-cl so-cb"></div><div class="so-cm"></div><div class="so-cs"></div>';
/* the name field by what the window is for: an officer invites a player, a hero in no clan searches */
const FIELDS = Object.freeze({
  admin: () => ({ act: 'cl-who', label: t('crew.player_name'), max: 40 }),
  none: () => ({ act: 'cl-q', label: t('crew.cl_search'), max: 24 }),
  member: () => null,
});

/* ── the cloth ── */

const CLOTHS = 12;
/** Which of the drawn cloths a tag hangs; no tag, the plain one after them. Pure. */
export const clothOf = (tag) => (tag ? [...tag].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % CLOTHS : CLOTHS);

/* The tag's letters, cut in the display face: gold, lit over their upper half. */
function cutTag(canvas, tag) {
  const doc = canvas.ownerDocument, view = doc.defaultView, g = canvas.getContext('2d', { willReadFrequently: true }), w = canvas.width, h = canvas.height;
  const css = view.getComputedStyle(canvas), face = css.fontFamily, lit = css.color, low = css.outlineColor;
  g.clearRect(0, 0, w, h);
  if (!tag) return;
  let size = 48;
  do { g.font = '700 ' + size + 'px ' + face; size--; } while (size > 16 && g.measureText(tag).width > w - 64);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = lit;
  g.fillText(tag, w / 2, 32);
  if (!readsTrue(doc)) return;   // cut in one color, its edges soft
  const ink = g.getImageData(0, 0, w, h).data;
  g.clearRect(0, 0, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (ink[(y * w + x) * 4 + 3] > 120) { g.fillStyle = y < h / 2 ? lit : low; g.fillRect(x, y, 1, 1); }
}
function hang(root, tag) {
  const cloth = root.querySelector('.so-cloth'), canvas = root.querySelector('.so-tag');
  if (canvas.getAttribute('data-tag') === tag) return;
  attr(canvas, 'data-tag', tag);
  attr(cloth, 'style', '--so-dye:' + clothOf(tag));
  const doc = canvas.ownerDocument, again = () => { if (canvas.getAttribute('data-tag') === tag) cutTag(canvas, tag); };
  again();
  if (doc.fonts && tag) doc.fonts.load('700 24px ' + doc.defaultView.getComputedStyle(canvas).fontFamily, tag).then(again, () => {});   // the face may still be on its way
}

/* ── the lists ── */

const policyWords = (c) => t(c.policy === 'invite' ? 'clan.policy_invite' : 'clan.policy_open');
const ofCap = (c) => (c.cap === null ? whole(c.members) : whole(c.members) + ' / ' + whole(c.cap));
const isFull = (c) => c.cap !== null && c.members >= c.cap;
const none = (words) => '<p class="so-none">' + esc(words) + '</p>';

/** What a member is doing, in a word or two. A hero that hunts or works with its player away says so, never "Offline". Pure. */
export function whereOf(m) {
  const d = m.doing;
  if (d && d.kind === 'hunting' && d.hunt && HUNT_INDEX[d.hunt]) return (trainingPhrase(d.hunt) || {}).doing || t('crew.hunting_in', { hunt: HUNT_INDEX[d.hunt].name });
  if (d && d.kind === 'working' && d.trade) return skillName(d.trade);
  return !m.online ? t('social.offline') : d ? inTown() : t('social.online');
}

/** What the viewer may do to a member: [[action, words, rank]]. The server decides every press. Pure. */
export function toolsFor(role, m, me) {
  if (m.id === me || m.role === 'leader' || !(role === 'leader' || (role === 'officer' && m.role === 'member'))) return [];
  const up = m.role !== 'officer', out = [['cl-kick', t('crew.cl_remove')]];
  return role === 'leader' ? [['cl-rank', t(up ? 'crew.cl_promote' : 'crew.cl_demote'), up ? 'officer' : 'member'], ['cl-hand', t('clan.hand_over')], ...out] : out;
}

function memberHtml(m, st, r) {
  const me = m.id === r.me, on = st.pick === m.id, tools = on && !me ? toolsFor(r.role, m, r.me) : [];
  const acts = tools.length ? tools.map(([act, words, to]) => IK.btn(words, { act, off: st.pending, attrs: { 'data-id': m.id, 'data-rank': to || null } })).join('') : on && !me ? IK.btn(t('crew.view_profile'), { act: 'cl-profile', attrs: { 'data-id': m.id } }) : esc(whereOf(m));
  return '<div class="so-mem' + (m.online ? ' is-up' : '') + (on ? ' is-on' : '') + (tools.length ? ' is-acts' : '') + '" data-hs-act="cl-pick" data-id="' + esc(m.id) + '"><i aria-hidden="true"></i><b>' + esc(m.name) + (me ? '<small>' + esc(t('crew.you')) + '</small>' : '') + '</b><span>'
    + (m.level ? esc(t('clan.level', { level: whole(m.level) })) : '') + '</span><span class="so-mem-a"' + (m.doing && m.doing.by ? ' title="' + esc(t('social.doing_by', { doing: whereOf(m), name: m.doing.by })) + '"' : '') + '>' + acts + '</span></div>';
}
function membersHtml(st, r, absent) {
  return absent + [['leader', 'clan.rank_leader'], ['officer', 'crew.cl_officers'], ['member', 'clan.roster_head']].map(([role, head]) => {
    const l = r.members.filter((m) => m.role === role).sort((a, b) => Number(b.online) - Number(a.online));
    return l.length ? IK.sec(t(head)) + l.map((m) => memberHtml(m, st, r)).join('') : '';
  }).join('');
}
const askerHtml = (p, sub, acts) => '<div class="so-asks" data-id="' + esc(p.at || p.id) + '"><b>' + esc(p.name) + '</b><span>' + esc(sub) + '</span>' + acts + '</div>';
const clanHtml = (c, on, right) => '<div class="so-mem is-clan' + (c.active === 0 ? '' : ' is-up') + (on ? ' is-on' : '') + '" data-hs-act="cl-pick" data-id="' + esc(c.id) + '" tabindex="0"><b>' + esc(c.name) + (c.tag ? '<small>' + esc(c.tag) + '</small>' : '') + '</b><span>' + ofCap(c) + '</span><span class="so-mem-a">' + esc(right) + '</span></div>';

const requestWords = (c) => (c.request === 'pending' ? t('crew.cl_asked') : c.request === 'declined' ? t('clan.ask_declined') : policyWords(c));

const pairRow = (label, inner) => '<div class="so-pair"><span>' + esc(label) + '</span>' + inner + '</div>';
const policyRow = (picked, off, act) => pairRow(t('crew.cl_membership'), IK.choices([{ id: 'open', label: t('clan.policy_open'), act, off }, { id: 'invite', label: t('clan.policy_invite'), act, off }], picked));
const field = (key, label, hint, max) => pairRow(label, '<label class="ik-search is-plain"><input type="text" autocomplete="off" spellcheck="false" data-hs-act="cl-form" name="' + key + '" maxlength="' + max + '" aria-label="' + esc(label) + '" placeholder="' + esc(hint) + '"></label>');

function foundHtml(ctx, st, r) {
  const purse = goldOf(ctx.character), left = Number.isSafeInteger(purse) && r.price !== null && purse >= r.price ? purse - r.price : null;
  return IK.sec(t('crew.cl_found')) + field('name', t('clan.found_name'), t('crew.cl_name_hint', { min: CLAN_RULES.nameMin, max: CLAN_RULES.nameMax }), CLAN_RULES.nameMax)
    + field('tag', t('clan.found_tag'), t('crew.cl_tag_hint', { min: CLAN_RULES.tagMin, max: CLAN_RULES.tagMax }), CLAN_RULES.tagMax) + policyRow(st.form.policy, st.pending, 'cl-form-policy')
    + (r.price === null ? '' : IK.row(t('crew.cl_price'), gold(r.price), { tone: 'gold' })) + (left === null ? '' : IK.row(t('crew.cl_left'), gold(left)))
    + IK.sec(t('crew.cl_benefits')) + IK.row(t('crew.cl_chat'), '✓') + IK.row(t('crew.cl_tag_all'), '✓') + IK.row(t('crew.cl_limit'), whole(CLAN_RULES.memberCap));
}

/* ── the window ── */

const modeOf = (r) => (!r.clan ? 'none' : r.role === 'leader' || r.role === 'officer' ? 'admin' : 'member');
/** The clans a hero in none may pick from: the ones it asked to join first (a search leaves those out), then the server's list. Pure. */
export const clansOf = (st, r) => (st.query ? [] : r.asked.filter((a) => !(st.list || []).some((c) => c.id === a.id)).map((a) => ({ ...a, request: a.request || 'pending' }))).concat(st.list || []);

/** Draw the Clan window into its host (`st`: ./clan.js's scratch). */
export function patchIron(root, ctx, st) {
  const r = st.roster;
  if (!r) { text(root, st.msg || t('clan.loading')); return; }
  const mode = modeOf(r), had = root.querySelector('.so-clan');
  if (!had || had.getAttribute('data-mode') !== mode) {
    root.innerHTML = frameHtml('so-clan', FIELDS[mode](), BODY);
    attr(root.querySelector('.so-clan'), 'data-mode', mode);
    st.pick = null;
    st.form = { name: '', tag: '', policy: 'open' };
  }
  if (mode === 'none') patchNone(root, ctx, st, r); else patchMine(root, ctx, st, r, mode === 'admin');
}

function sideOf(root, tag, name, facts) {
  hang(root, tag || '');
  text(root.querySelector('.so-cl-n'), name);
  draw(root.querySelector('.so-cl-facts'), facts);
}

/* THE CLAN BOSS'S TAB (./clan-boss-pane.js), there while the server sends its section: beside Members, and in no clan while caches are still owed */
const chatBtn = (ctx) => { const chat = ctx.account.social && ctx.account.social.chat; return chat && chat.shows('clan') ? IK.btn(t('crew.cl_chat'), { act: 'cl-chat' }) : ''; };
function patchBossTab(root, ctx, st, chat) {
  patchField(root, '');
  patchBossIron(root.querySelector('.so-cb'), ctx, st, (own, idle) => draw(root.querySelector('.so-foot'), footHtml(st, own, idle)), chat);
  settle(root, ctx, 'boss');
}

/* THE TORN MAP'S TAB (./clan-map-pane.js), there while the server sends it, and in no clan while a chest is still owed */
const hasMap = (r) => !!r.map;
function patchMapTab(root, ctx, st, r, chat) {
  patchField(root, '');
  patchMap(root.querySelector('.so-cm'), ctx, st, r.map, cardsOf(root), (own, idle) => draw(root.querySelector('.so-foot'), footHtml(st, own, idle)), chat);
  settle(root, ctx, 'map');
}
/* SUPPLY REQUESTS' TAB (./clan-supply-pane.js), there while the server sends it */
function patchSupplyTab(root, ctx, st, r, chat) {
  patchField(root, '');
  patchSupply(root.querySelector('.so-cs'), ctx, st, r.supply, cardsOf(root), (own, idle) => draw(root.querySelector('.so-foot'), footHtml(st, own, idle)), chat, () => patchIron(root, ctx, st));
  settle(root, ctx, 'supply');
}
const mapWaits = (r) => (r.map ? (r.map.owed ? 1 : 0) + (r.map.map && r.map.map.open ? r.map.map.scraps.filter((s) => s.me && !s.shared).length : 0) : 0);

function patchMine(root, ctx, st, r, admin) {
  const $ = (q) => root.querySelector(q), c = r.clan, card = cardsOf(root), short = isShort(root, ctx);
  const tabs = [['members', t('clan.roster_head')], ...(hasMap(r) ? [['map', t('clanmap.tab'), mapWaits(r)]] : []), ...(r.supply ? [['supply', t('clansupply.tab'), r.supply.list.filter((q) => !q.me).length]] : []), ...(hasBoss(ctx.character) ? [['boss', t('clanboss.tab')]] : [])];
  if (admin) { if (c.policy === 'invite' || r.requests.length) tabs.push(['requests', t('clan.requests_head'), r.requests.length]); tabs.push(['sent', t('crew.sent_invitations'), r.invited.length]); }
  const tab = tabs.some(([id]) => id === st.tab) ? st.tab : 'members';
  draw($('.so-tabs'), tabsHtml(tabs, tab, 'cl-tab'));
  if (tab === 'boss') { patchBossTab(root, ctx, st, chatBtn(ctx)); return; }
  if (tab === 'map') { patchMapTab(root, ctx, st, r, chatBtn(ctx)); return; }
  if (tab === 'supply') { patchSupplyTab(root, ctx, st, r, chatBtn(ctx)); return; }
  if (admin) patchField(root, IK.btn(t('clan.invite_go'), { act: 'cl-invite', off: st.pending }));
  const l = r.leadership, days = (n) => t('clan.absent_days', { count: n });
  const claimCard = l && l.officerDays !== null && l.memberDays !== null ? attrsHtml(card('claim', { name: t('clan.claim'), lines: [t('crew.cl_claim_tip')],
    rows: [[t('crew.cl_officers'), t('clan.claim_after', { count: l.officerDays })], [t('clan.roster_head'), t('clan.claim_after', { count: l.memberDays })]] })) : '';
  const absent = l ? '<div class="so-absent"' + claimCard + '>' + IK.sec(t('clan.absent_head')) + (l.awayDays === null ? '' : IK.row(t('clan.absent_for'), days(l.awayDays)))
    + (l.wait === 'too_new' ? IK.row(t('clan.claim_tenure'), days(l.officerDays)) : l.wait ? IK.row(t('clan.claim_members'), t('clan.claim_after', { count: l.memberDays })) : '') + '</div>' : '';
  sideOf(root, c.tag, c.name, IK.row(t('clan.roster_head'), ofCap(c)) + IK.row(t('social.online'), whole(r.members.filter((m) => m.online).length))
    + (admin ? policyRow(c.policy, st.pending, 'cl-policy') : IK.row(t('crew.cl_membership'), policyWords(c))) + (short ? '' : absent));
  draw($('.so-cl-list'), tab === 'requests' ? IK.sec(t('clan.requests_head')) + (r.requests.map((p) => askerHtml(p, p.level ? t('clan.level', { level: whole(p.level) }) : '',
    IK.btn(t('clan.accept'), { act: 'cl-yes', off: st.pending || isFull(c), attrs: { 'data-id': p.id } }) + IK.btn(t('clan.decline'), { act: 'cl-no', off: st.pending, attrs: { 'data-id': p.id } }))).join('') || none(t('crew.cl_no_requests')))
    : tab === 'sent' ? IK.sec(t('crew.sent_invitations')) + (r.invited.map((p) => askerHtml(p, t('crew.awaiting'), IK.btn(t('crew.cl_cancel_invite'), { act: 'cl-revoke', off: st.pending, attrs: { 'data-id': p.at } }))).join('') || none(t('crew.none_sent')))
      : membersHtml(st, r, short ? absent : ''));
  const people = tab === 'requests' ? r.requests : tab === 'sent' ? r.invited : r.members;
  root.querySelectorAll('.so-cl-list [data-id]:not(button)').forEach((el) => { const m = people.find((x) => (x.at || x.id) === el.getAttribute('data-id')); markPlayer(el, m ? { kind: 'player', id: m.id, named: !m.id, name: m.name, slot: Number.isInteger(m.slot) ? m.slot : null } : null); });
  const chat = ctx.account.social && ctx.account.social.chat;
  draw($('.so-foot'), footHtml(st, (l && l.canClaim ? IK.btn(t('clan.claim'), { act: 'cl-claim', off: st.pending }) : '') + IK.btn(t('clan.leave'), { act: 'cl-leave', off: st.pending })
    + (chat && chat.shows('clan') ? IK.btn(t('crew.cl_chat'), { act: 'cl-chat', primary: true }) : '')));
  settle(root, ctx, tab);
}

/* the tab a player in no clan stands on: the one picked, else Browse, or Found while there is no clan to browse and no invitation (played 2026-12-24: the first look was an empty list) */
export const noneTab = (st, r) => (['find', 'invites', 'found'].includes(st.tab) ? st.tab : Array.isArray(st.list) && !clansOf(st, r).length && !st.query && !r.invites.length ? 'found' : 'find');
function patchNone(root, ctx, st, r) {
  const $ = (q) => root.querySelector(q), card = cardsOf(root), boss = hasBoss(ctx.character), tab = boss && st.tab === 'boss' ? 'boss' : hasMap(r) && st.tab === 'map' ? 'map' : noneTab(st, r);
  draw($('.so-tabs'), tabsHtml([['find', t('crew.cl_browse')], ['invites', t('crew.invitations'), r.invites.length], ['found', t('crew.cl_found')], ...(hasMap(r) ? [['map', t('clanmap.tab'), mapWaits(r)]] : []), ...(boss ? [['boss', t('clanboss.tab')]] : [])], tab, 'cl-tab'));
  if (tab === 'boss') { patchBossTab(root, ctx, st, ''); return; }
  if (tab === 'map') { patchMapTab(root, ctx, st, r, ''); return; }
  patchField(root, IK.btn(t('clan.search_go'), { act: 'cl-search', off: st.pending }));
  if (tab === 'found') {
    draw($('.so-cl-list'), foundHtml(ctx, st, r));
    for (const k of ['name', 'tag']) { const i = root.querySelector('input[name="' + k + '"]'); if (i.value !== st.form[k] && i !== ctx.doc.activeElement) i.value = st.form[k]; }
    sideOf(root, st.form.tag.toUpperCase(), st.form.name, '');
    const poor = purseShort(ctx.character, r.price);
    draw($('.so-foot'), footHtml(st, IK.btn(r.price === null ? t('clan.found_wait') : poor ? needGoldWords(r.price) : t('crew.cl_found_go', { price: gold(r.price) }), { act: 'cl-found', primary: true, off: st.pending || r.price === null || poor })));
    settle(root, ctx, tab);
    return;
  }
  const list = tab === 'invites' ? r.invites : clansOf(st, r), c = list.find((x) => x.id === st.pick) || list[0] || null;
  draw($('.so-cl-list'), IK.sec(t(tab === 'invites' ? 'crew.invitations' : 'clan.list_head')) + (list.map((x) => clanHtml(x, x === c, tab === 'invites' ? (x.invitedBy ? t('clan.invited_by', { name: x.invitedBy }) : '') : requestWords(x))).join('')
    || none(t(tab === 'invites' ? 'crew.no_invitations' : st.list === null ? 'controls.loading' : st.query ? 'crew.cl_no_match' : 'crew.cl_none'))));
  sideOf(root, c ? c.tag : '', c ? c.name : '', c ? (c.leader ? IK.row(t('clan.rank_leader'), c.leader) : '') + IK.row(t('clan.roster_head'), ofCap(c)) + (c.active === null ? '' : IK.row(t('crew.cl_active'), whole(c.active))) + (c.online === null ? '' : IK.row(t('social.online'), whole(c.online))) + IK.row(t('crew.cl_membership'), policyWords(c)) : '');
  draw($('.so-foot'), footHtml(st, c ? clanActs(c, st, r, tab, card) : ''));
  settle(root, ctx, tab);
}

/* the presses for the clan picked: join it, or ask to */
function clanActs(c, st, r, tab, card) {
  const invited = c.invited || r.invites.some((x) => x.id === c.id), at = { 'data-id': c.id }, off = st.pending;
  const no = tab === 'invites' ? IK.btn(t('clan.decline'), { act: 'cl-decline', off, attrs: at }) : '';
  if (c.request === 'pending') return IK.btn(t('crew.cancel_request'), { act: 'cl-unask', off, attrs: at });
  if (isFull(c)) return no + IK.btn(t('clan.full'), { off: true });
  if (c.policy !== 'invite' || invited) return no + IK.btn(t('crew.cl_join', { clan: c.name }), { act: 'cl-join', primary: true, off, attrs: at });
  const tip = attrsHtml(card('ask', { name: t('clan.ask'), lines: [t('crew.cl_ask_tip')], rows: [[t('crew.cl_lasts'), t('clan.absent_days', { count: CLAN_RULES.requestDays })], [t('crew.cl_sent_n'), r.asked.length + ' / ' + CLAN_RULES.requestMax]] }));
  return '<span' + tip + '>' + IK.btn(t(c.request === 'declined' ? 'clan.ask_declined' : 'clan.ask'), { act: 'cl-ask', primary: true, off: off || c.request === 'declined' || r.asked.length >= CLAN_RULES.requestMax, attrs: at }) + '</span>';
}

/* ── the presses ── */

/** `run(promise, words)`: ./clan.js's own settle: the window waits, reads the roster again, then says the answer. */
export function actIron(ctx, root, st, action, ev, el, repaint, run) {
  if (action !== 'cb-piece' && hoverAct(ctx, root, ev, el)) return true;
  const r = st.roster, account = ctx.account, id = el.getAttribute('data-id');
  if (!r) return false;
  const tell = (words) => { st.msg = words; repaint(); return true; };
  const search = () => { st.query = typed(root); st.tab = 'find'; st.pick = null; run(Promise.resolve({ ok: true }), ''); };
  const asks = () => {
    const name = typed(root);
    if (!name) { tell(t('social.enter_a_name')); return; }
    run(invite(account, name).then((a) => { if (a.ok) clearField(root); return a; }), t('crew.cl_invited', { name }));
  };
  if (action === 'cl-q-key' || action === 'cl-who-key') {
    if (!(ev.type === 'keydown' && ev.key === 'Enter') || st.pending) return false;
    if (action === 'cl-q-key') search(); else asks();
    return true;
  }
  const wait = (key, words, verb, go) => { ask(st, key, words, verb, go); repaint(); return true; };
  if (actBoss(ctx, action, ev, el, wait, run, st.pending)) return true;
  if (actSupply(ctx, st, r.supply, action, ev, el, repaint, wait, run)) return true;
  if (actMap(ctx, st, r.map, action, ev, el, repaint, wait, run)) return true;
  if (action === 'cl-form') {
    if (ev.type !== 'input') return false;
    const key = el.getAttribute('name'), v = key === 'tag' ? el.value.replace(/[^A-Za-z0-9]/g, '') : el.value;
    if (el.value !== v) el.value = v;
    st.form = { ...st.form, [key]: v };
    st.msg = '';
    dropAsk(st);   // a question already up named another clan
    repaint();
    return true;
  }
  if (ev.type !== 'click') return false;
  if (footAct(st, action, repaint)) return true;
  if (action === 'cl-tab') { st.tab = el.getAttribute('data-tab'); st.pick = null; st.msg = ''; dropAsk(st); repaint(); return true; }
  if (action === 'cl-pick') { st.pick = r.clan && st.pick === id ? null : id; dropAsk(st); repaint(); return true; }
  if (action === 'so-tip') return true;
  if (action === 'cl-chat') { account.social.want('clan'); ctx.show('chat'); return true; }
  if (action === 'cl-profile') {
    const who = playerTargetOf(el), e = who && entriesFor(who, menuProvidersOf(ctx)).find((x) => x.id === 'inspect');
    if (e && !e.off) e.run(who, { open: (w) => ctx.show(w) });
    return true;
  }
  if (st.pending) return true;
  if (action === 'cl-form-policy') { st.form = { ...st.form, policy: id }; repaint(); return true; }
  if (action === 'cl-search') { search(); return true; }
  if (action === 'cl-invite') { asks(); return true; }
  if (action === 'cl-decline') { run(decline(account, id), t('crew.cl_invite_no')); return true; }
  if (action === 'cl-found') { foundPress(ctx, st, r, tell, repaint, run); return true; }
  if (r.clan) return mineAct(ctx, st, r, action, id, el, wait, run);
  const c = r.invites.concat(clansOf(st, r)).find((x) => x.id === id);
  if (!c) return false;
  if (action === 'cl-join') run(join(account, id), t('crew.cl_joined', { clan: c.name }));
  else if (action === 'cl-ask') run(askJoin(account, id), t('crew.cl_ask_sent', { clan: c.name }));
  else if (action === 'cl-unask') run(withdrawAsk(account, id), t('crew.cl_ask_back'));
  else return false;
  return true;
}

function mineAct(ctx, st, r, action, id, el, wait, run) {
  const account = ctx.account, clan = r.clan.name, m = r.members.find((x) => x.id === id), name = m ? m.name : '';
  if (action === 'cl-policy') { if (id !== r.clan.policy) run(setPolicy(account, id), ''); return true; }
  if (action === 'cl-leave') return wait('leave', t('crew.cl_leave_ask', { clan }), t('clan.leave'), () => run(leave(account), t('crew.cl_left_done', { clan })));
  if (action === 'cl-claim') {
    const was = r.members.find((x) => x.role === 'leader');
    return wait('claim', was ? t('clan.claim_ask', { clan, name: was.name }) : t('clan.claim_ask_none', { clan }), t('crew.cl_claim_go'), () => run(claim(account), t('clan.claim_done', { clan })));
  }
  if (action === 'cl-revoke') { run(revoke(account, id), t('crew.cl_invite_back')); return true; }
  if (action === 'cl-yes' || action === 'cl-no') {
    const p = r.requests.find((x) => x.id === id), yes = action === 'cl-yes';
    if (p) run(answerAsk(account, id, yes), yes ? t('crew.cl_accepted', { name: p.name }) : t('crew.cl_refused'));
    return true;
  }
  if (!m) return false;
  if (action === 'cl-kick') return wait('kick:' + id, t('clan.kick_ask', { name }), t('crew.remove_go'), () => run(kick(account, id), t('crew.cl_kicked', { name })));
  if (action === 'cl-hand') return wait('hand:' + id, t('clan.hand_ask', { name }), t('crew.cl_hand_go'), () => run(rank(account, id, 'leader'), t('clan.hand_done', { name })));
  if (action === 'cl-rank') {
    const to = el.getAttribute('data-rank'), up = to === 'officer';
    return wait('rank:' + id + ':' + to, t(up ? 'clan.officer_ask' : 'clan.member_ask', { name }), t(up ? 'crew.cl_promote' : 'crew.cl_demote'), () => run(rank(account, id, to), t(up ? 'crew.cl_promoted' : 'crew.cl_demoted', { name })));
  }
  return false;
}

/* THE NAME FIRST, THE PRICE AFTER, as in the switch-off window: its shape, the server's word on it, then the question that names both */
function foundPress(ctx, st, r, tell, repaint, run) {
  const name = st.form.name.replace(/\s+/g, ' ').trim(), tag = st.form.tag.toUpperCase(), policy = st.form.policy, price = r.price;
  const fault = foundFault(name, tag);
  if (fault) { tell(refusalWords(fault, 'clan')); return; }
  st.pending = true; st.msg = ''; repaint();
  foundCheck(ctx.account, name, tag).then((refused) => {
    st.pending = false;
    if (refused) st.msg = refusalWords(refused, 'clan');
    else if (st.form.name.replace(/\s+/g, ' ').trim() === name && st.form.tag.toUpperCase() === tag) ask(st, 'found', t('crew.cl_found_ask', { clan: name, price: gold(price) }), t('crew.cl_found_verb'), () => run(found(ctx.account, ctx.character, name, tag, policy, price), t('crew.cl_founded', { clan: name })));
    repaint();
  });
}
