// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/recruit.js — RECRUIT HEROES (?ui=iron; owner-approved prototype 2026-12-22).
//
// The one recruit press (./recruits-pane.js, 1053-recruits.sql) in a window of its own: each hero to come stands on the stone with the
// weapon that sets its role and a name the player may leave empty. The server's `recruits` section says how many, at what Level and which
// roles the party lacks, so those stand picked first; every one of the ten starting weapons may be taken (1214-recruit-way-pick.sql). One
// press recruits them all. Closing it recruits nobody and keeps what was typed until a reload.
//
// IT IS A NEW PLAYER'S FIRST SCREEN (src/app/first-entry.js): it can't be put off then, and its press leaves the four in town, where the first quest leads to
// the Mill Cellar on the Hunts map (Tyler 2026-12-30: "why don't we choose the mill cellar from the map so they get a feel for that portion of the game").
//
//   renderRecruit   the window; nameProblem(name, taken) a typed name's own fault, in words, before it is sent
// ════════════════════════════════════════════════════════════════════════
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { whole } from '../../render/format.js';
import { IK } from '../../render/iron-kit.js';
import { nameProblem } from '../../render/hero-name.js';
import { outfitArt, drawOutfit, outfitHead, FIGURE } from '../../render/outfit-sprite.js';
import { OUTFITS, ROLE_OUTFIT, WEAPON_OUTFIT, outfitSprite, starterLooks } from '../../data/hunt-outfits.js';
import { OUTFIT_ROWS } from '../../data/outfits.js';
import { STARTER_SETS } from '../../data/start-kit.js';
import { nameOf, roleOf } from '../../session/item-sections.js';
import { refusalText } from '../intent-words.js';
import { itemIconHtml } from '../widgets/bits.js';
import { firstPartyOf } from '../../session/recruit-sections.js';
import { actInvite, inviteHtml, patchInvite } from './invite-row.js';
import { offerOf, scratchOf, sendRecruits, sameTyped } from './recruits-pane.js';
import '../../data/text/late/early.js';
import '../../data/text/late/roster.js';

/* the nine starting weapons in the order hero creation stands them (src/app/iron/create.js), each with the role it sets (src/data/hunt-roles.js ids) and that role's
   word: the five held close on the first row, the bow and the three that cast on the second (early.css .rc-ways) */
const WAYS = Object.freeze({
  tank: Object.freeze({ role: 'tank', word: 'tank' }), javelin: Object.freeze({ role: 'skirmisher', word: 'offtank' }),
  club: Object.freeze({ role: 'melee_dps', word: 'melee' }), dual_axes: Object.freeze({ role: 'melee_dps', word: 'melee' }), scythe: Object.freeze({ role: 'melee_dps', word: 'melee' }), spirit_blades: Object.freeze({ role: 'melee_dps', word: 'melee' }),
  ranger: Object.freeze({ role: 'ranger', word: 'ranger' }), mage: Object.freeze({ role: 'mage', word: 'mage' }), grimoire: Object.freeze({ role: 'mage', word: 'mage' }), healer: Object.freeze({ role: 'healer', word: 'healer' }),
});
const SETS = Object.freeze(Object.keys(WAYS));
/** The role's word a starting weapon sets, and the figure it is drawn with (the Hunt Report's outlines too: report-next.js). */
export const wayWord = (set) => t('early.rc_' + (WAYS[set] || WAYS.club).word);
export const spriteOf = (set) => outfitSprite(null, (WAYS[set] || WAYS.club).role, set);
/** The outfits a recruit with `set` may arrive in: its weapon's own, then its woman. Every other one is free in the Outfit tab. Pure. */
export const looksOf = (set) => starterLooks(WEAPON_OUTFIT[set] || ROLE_OUTFIT[(WAYS[set] || WAYS.club).role]).slice(0, 2);
const HEAD = Object.freeze({ size: 18, x: 23 });   // the art px of a face, and where a head lies in its frame

/* what is picked and typed, per hero holding the offer: { key, ways, looks (a place in looksOf), names, faults }. Display only: a reload forgets it */
const PICKS = new WeakMap();
function picksOf(x) {
  const key = x.o.slots.join() + ':' + x.o.sets.join();
  let p = PICKS.get(x.cs);
  if (!p || p.key !== key) { p = { key, ways: x.o.sets.map((s) => (WAYS[s] ? s : 'club')), looks: x.o.slots.map(() => 0), names: x.o.slots.map(() => ''), faults: x.o.slots.map(() => '') }; PICKS.set(x.cs, p); }
  return p;
}

export { nameProblem };
/* the outfit recruit `i` arrives in */
const lookOf = (p, i) => looksOf(p.ways[i])[p.looks[i]] || looksOf(p.ways[i])[0];

const heroesOf = (ctx) => [ctx.character, ...(ctx.peers ? ctx.peers() : [])];
function judge(ctx, p) {
  const mine = [...new Set(heroesOf(ctx).map((cs) => (nameOf(cs) || '').toLowerCase()).filter(Boolean))];
  p.faults = p.names.map((n, i) => nameProblem(n, mine.concat(p.names.filter((_, j) => j < i).map((x) => x.trim().toLowerCase()).filter(Boolean))));
  return p.faults.findIndex(Boolean);
}

/* the hero art: every way's sprite at first, then the other look of each way on show */
let ART = null;
const asked = new Set();
function wantArt(ctx, p) {
  const more = [...new Set(SETS.map(spriteOf).concat(p ? p.ways.flatMap((s) => looksOf(s).map((id) => OUTFITS[id])) : []))].filter((s) => !asked.has(s));
  if (!more.length || !ctx.doc.baseURI) return;
  for (const s of more) asked.add(s);
  const n = asked.size;   // the newest ask holds every one before it
  outfitArt(ctx.doc, new URL(import.meta.url).searchParams.get('v') || '', [...asked]).then((a) => { if (n === asked.size) { ART = a; ctx.refresh('recruit'); } }).catch(() => { for (const s of more) asked.delete(s); });
}

export function renderRecruit() {
  return '<div class="rc">' + inviteHtml() + '<header class="rc-head"><h3 class="rc-title">' + esc(t('early.rc_head')) + '</h3><p class="rc-lead"></p></header><ol class="rc-list"></ol>'
    + '<footer class="rc-foot"><dl class="rc-tally"></dl><p class="rc-msg" role="status" aria-live="polite"></p>'
    + IK.btn(t('early.not_now'), { act: 'recruit-close' }) + IK.btn('', { act: 'recruit-send', primary: true }) + '</footer></div>';
}

function card(ctx, r) {
  const weapons = SETS.map((s) => '<button type="button" class="ik-sock v0" data-hs-act="recruit-way" data-set="' + s + '" data-i="' + r.i + '" title="' + esc(t('early.way_' + s)) + '" aria-label="'
    + esc(t('early.way_' + s) + ', ' + t('early.rc_' + WAYS[s].word)) + '">' + itemIconHtml(ctx.glyphs, STARTER_SETS[s][0]) + '</button>').join('');
  return element(ctx.doc, '<li class="rc-hero"><span class="rc-stand"><canvas width="' + FIGURE[2] + '" height="' + FIGURE[3] + '" aria-hidden="true"></canvas>' + IK.pedestal() + '<span class="rc-looks" role="group" aria-label="' + esc(t('early.rc_outfit')) + '">'
    + [0, 1].map((n) => '<button type="button" class="rc-look" data-hs-act="recruit-look" data-i="' + r.i + '" data-look="' + n + '"><canvas width="' + HEAD.size + '" height="' + HEAD.size + '"></canvas></button>').join('') + '</span></span>'
    + '<b class="rc-role"></b><p class="rc-does"></p><p class="rc-weapon"><span>' + esc(t('early.rc_weapon')) + '</span><b></b></p><div class="rc-ways" role="group">' + weapons + '</div>'
    + '<label class="rc-name"><span>' + esc(t('early.rc_name')) + '</span><input type="text" maxlength="20" autocomplete="off" spellcheck="false" data-hs-act="recruit-name" data-i="' + r.i + '" placeholder="' + esc(t('early.rc_random')) + '"></label>'
    + '<p class="rc-fault" role="alert"></p></li>');
}

/* the party this press makes: tanks, healers and the rest, the hero already here counted */
function tallyOf(first, p) {
  const n = { tank: 0, healer: 0, damage: 0 }, add = (role) => { n[role === 'tank' || role === 'healer' ? role : 'damage']++; };
  const has = first && roleOf(first);
  if (has) add(has.id);
  p.ways.forEach((s) => add(WAYS[s].role));
  return n;
}

renderRecruit.patch = function patchRecruit(body, ctx) {
  const root = body.querySelector('.rc'), x = offerOf(ctx), sc = scratchOf(ctx.character);
  const o = x ? x.o : null, p = x ? picksOf(x) : null;
  wantArt(ctx, p); patchInvite(root, ctx);
  const count = o ? o.slots.length : 0;
  const first = o ? heroesOf(ctx).find((cs) => cs && cs.slot === o.first) : null, name = (first && nameOf(first)) || t('away.your_hero');
  const go = root.querySelector('[data-hs-act="recruit-send"]');
  /* the heroes are made and still taking their seats: the offer is gone, and the window stands as it was until the answer closes it */
  if (!o && sc.pending) { text(go, t('heroes.recruiting')); prop(go, 'disabled', true); return; }
  /* no one left to recruit and nothing asked: an empty box over the town says nothing (hunting review 2026-12-23, H59) */
  if (!o) queueMicrotask(() => ctx.wm.close('recruit'));
  const start = !!x && !!firstPartyOf(x.cs), shut = root.querySelector('[data-hs-act="recruit-close"]');
  text(root.querySelector('.rc-lead'), start ? t('early.rc_party') : o ? t(o.ready ? 'early.rc_lead' : 'early.rc_wait', { count, name, level: o.ready ? o.level : o.at }) : '');
  rows(root.querySelector('.rc-list'), o ? o.slots.map((slot, i) => ({ slot, i })) : [], {
    key: (r) => String(r.slot),
    build: (r) => card(ctx, r),
    patch: (li, r) => {
      const set = p.ways[r.i], canvas = /** @type {HTMLCanvasElement} */ (/** @type {unknown} */ (li.querySelector('canvas')));
      const look = lookOf(p, r.i), all = looksOf(set);
      if (ART && canvas.getAttribute('data-look') !== look && drawOutfit(canvas, ART, OUTFITS[look], { dir: 's', scale: 1, crop: FIGURE })) attr(canvas, 'data-look', look);
      prop(li.querySelector('.rc-looks'), 'hidden', all.length < 2);
      li.querySelectorAll('.rc-look').forEach((b, n) => {
        const id = all[n], on = id === look, face = /** @type {HTMLCanvasElement} */ (b.firstChild), head = ART && id ? outfitHead(ART, OUTFITS[id], ctx.doc) : null;
        if (!id) return;
        cls(b, 'is-sel', on); attr(b, 'aria-pressed', String(on)); attr(b, 'title', OUTFIT_ROWS[id].label); attr(b, 'aria-label', OUTFIT_ROWS[id].label); prop(b, 'disabled', sc.pending || !o.ready);
        if (head && face.getAttribute('data-look') !== id && drawOutfit(face, ART, OUTFITS[id], { dir: 's', scale: 1, crop: [HEAD.x, Math.max(0, head.top - 1), HEAD.size, HEAD.size] })) attr(face, 'data-look', id);
      });
      text(li.querySelector('.rc-role'), t('early.rc_' + WAYS[set].word));
      text(li.querySelector('.rc-does'), t('early.does_' + set));
      text(li.querySelector('.rc-weapon b'), t('early.way_' + set));
      for (const b of li.querySelectorAll('.rc-ways > button')) {
        const on = b.getAttribute('data-set') === set;
        cls(b, 'is-sel', on); attr(b, 'aria-pressed', String(on)); prop(b, 'disabled', sc.pending || !o.ready);
      }
      const input = li.querySelector('input'), bad = p.faults[r.i];
      if (ctx.doc.activeElement !== input) prop(input, 'value', p.names[r.i]);
      prop(input, 'disabled', sc.pending || !o.ready);
      attr(input, 'aria-invalid', bad ? 'true' : null);
      text(li.querySelector('.rc-fault'), bad);
    },
  });
  const n = p ? tallyOf(first, p) : null;
  rows(root.querySelector('.rc-tally'), n ? ['tank', 'healer', 'damage'] : [], {
    key: (k) => k,
    build: (k) => element(ctx.doc, '<div><dt>' + esc(t('early.rc_' + k)) + '</dt><dd></dd></div>'),
    patch: (el, k) => { text(el.querySelector('dd'), n[k] ? whole(n[k]) : t('early.rc_none')); cls(el, 'is-none', !n[k]); },
  });
  /* a name's own fault stands beside its field, so the line under the heroes says only the rest */
  text(root.querySelector('.rc-msg'), p && p.faults.some(Boolean) && !sc.pending ? '' : sc.msg);
  text(go, sc.pending ? t('heroes.recruiting') : t('roster.recruits_go', { count }));
  prop(go, 'hidden', !o); prop(go, 'disabled', sc.pending || !o || !o.ready);
  text(shut, o ? t('early.not_now') : t('controls.close')); prop(shut, 'hidden', start);
};

renderRecruit.events = ['input', 'keydown', 'focusout'];
renderRecruit.act = function actRecruit(ctx, body, action, ev, el) {
  const x = offerOf(ctx), sc = scratchOf(ctx.character), repaint = () => ctx.refresh('recruit');
  if (action === 'recruit-close') { if (ev.type === 'click') ctx.wm.close('recruit'); return ev.type === 'click'; }
  if (actInvite(ctx, action, ev, 'recruit')) return true;
  if (!x) return false;
  const p = picksOf(x), i = Number(el.getAttribute('data-i'));
  if (action === 'recruit-way' && ev.type === 'click') { if (!sc.pending) { p.ways[i] = el.getAttribute('data-set'); repaint(); } return true; }
  if (action === 'recruit-look' && ev.type === 'click') { if (!sc.pending) { p.looks[i] = Number(el.getAttribute('data-look')); repaint(); } return true; }
  if (action === 'recruit-name') {
    if (ev.type === 'input') { p.names[i] = el.value; if (p.faults[i]) { judge(ctx, p); repaint(); } return true; }
    if (ev.type === 'focusout') { judge(ctx, p); repaint(); return true; }
    if (!(ev.type === 'keydown' && ev.key === 'Enter')) return false;
  } else if (action !== 'recruit-send' || ev.type !== 'click') return false;
  if (sc.pending || !x.o.ready) return true;
  const bad = judge(ctx, p), focus = (at) => { const f = body.querySelectorAll('.rc-name input')[at]; if (f) f.focus(); };
  if (bad >= 0 || sameTyped(p.names) >= 0) { repaint(); focus(bad); return true; }
  sendRecruits(ctx, { x, sc, typed: p.names.slice(), ways: p.ways.slice(), looks: p.ways.map((_, n) => (p.looks[n] ? lookOf(p, n) : null)), repaint, refused: focus }).then((r) => {
    if (r && !r.ok && Number.isInteger(r.index) && p.names[r.index].trim()) p.faults[r.index] = r.error === 'name_taken' ? t('early.n_used') : refusalText(r);
    repaint();
    if (r && r.ok) ctx.wm.close('recruit');
  });
  return true;
};
