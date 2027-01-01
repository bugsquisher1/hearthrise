// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-ready.js — HUNT PREPARATION (?ui=iron; owner 2026-12-24, "i like layout 1"): every hero of the party side by side, what the
// party does together, and the hunt's own Depth Limit and Start.
//
// On a computer the same columns stand inside Hunts, over the map, beside its one Depth Limit and Start Hunt (./hunt-start.js; insideHtml, patchInside). The
// window of its own is a phone's.
//
// It replaced the Hunts window's Preparation tab, which drew one hero's settings under a list of them all: "it's not clear who i'm viewing", "that's
// messy". It opens as a page of Hunts from its Preparation press and from Party Settings, before a hunt and during one. The columns are
// ./hunt-ready-hero.js, the menus over them ./hunt-ready-pick.js.
//
// ONE RULE FOR BOTH WINDOWS: the picked ground, the question in the air and the press being sent are the Hunts window's own scratch, and its page
// (./hunts.js patchPage) and its presses draw and send the Depth Limit, what holds a Start and the Start here too. During a hunt the foot gives way: the hunt's
// Depth Limit and loadout rules were fixed when it started. This module sends a hero's loadout, supplies and after-hunt choice; the server judges each.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ready.js';
import '../../data/text/late/depth.js';
import '../../data/text/late/annex.js';
import { attr, text, cls, prop } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { uiIron } from '../../render/ui-skin.js';
import { huntOf, huntBestsOf } from '../../session/hunt-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { partyMembershipOf } from '../../session/party-sections.js';
import { setHuntAfter } from '../../session/hunt-after-intents.js';
import { adviceOf, pickOf, huntRows } from '../hunt-list.js';
import { dropAsk, holdAsks } from '../armed-ask.js';
import { runIntent } from '../intent-words.js';
import { afterChoices, afterPick } from '../hunt-after.js';
import { assignToBar } from '../bar-assign.js';
import { freeHeroes, setupsOf } from '../hunt-go.js';
import { splitHere } from '../own-party.js';
import { loadoutName } from '../widgets/iron-slots.js';
import { useSetup } from './hunt-prep/setups.js';
import { sayFoot } from './company-pane.js';
import { afterHtml, patchAfter } from './hunt-after-pane.js';
import { footHtml, heroOf } from './hunt-detail.js';
import { limitFootHtml } from './hunt-facts.js';
import { stripSeats } from './hunt-strip.js';
import { leadCtx } from './hunt-scratch.js';
import { ironHere, patchPage, rejoinOf, renderHunts, scratchOf } from './hunts.js';
import { columnsHtml, patchColumns } from './hunt-ready-hero.js';
import { openSupply, openUpgrades, upgradesFor } from './hunt-ready-pick.js';

const ID = 'hunt-ready';

const partyHtml = () => { const words = t('hud.ir_party_settings'); return '<section class="rdy-party">' + IK.sec(words, { attrs: { role: 'heading', 'aria-level': 4 } }) + afterHtml(words) + '</section>'; };

/** The skeleton inside Hunts (./hunt-start.js): no ground, Depth Limit or Start of its own. `back`: the press that puts it away. */
export const insideHtml = (back) => '<div class="rdy is-iron is-in"><div class="rdy-head">' + IK.sec(t('hunts.tab_prepare'), { attrs: { role: 'heading', 'aria-level': 3 } }) + back + '</div><div class="rdy-page">'
  + columnsHtml(partyHtml(), IK.btn(t('ready.more'), { act: 'prep-more', link: true, cls: 'rdy-more', attrs: { 'aria-expanded': 'false' } })) + '</div></div>';

/** The skeleton, built once per opening. The window is the new interface's; under today's look Hunts keeps its own page. */
export function renderHuntReady(shown) {
  const ctx = leadCtx(shown);
  if (!ctx || !ctx.character || !uiIron(ctx.doc)) return '<p class="hh-empty is-on">' + esc(t('controls.loading')) + '</p>';
  const sc = scratchOf(ctx.character);
  holdAsks(ID, sc);   // a question asked here ends with this window, as one asked in Hunts does with that
  sc.closeOnHunt = false;
  dropAsk(sc);
  return '<div class="rdy is-iron"><div class="rdy-page">' + columnsHtml(partyHtml()) + '</div>'
    + '<p class="hw-hunt-warn"></p><div class="rdy-foot"><div class="rdy-ground"><h3></h3><p></p>' + IK.btn(t('ready.change_ground'), { act: 'ready-hunts', link: true }) + '</div>' + footHtml(limitFootHtml()) + '</div></div>';
}

/* the ground the window speaks of: the one hunted, else the one picked in Hunts, else the one it would open on */
function groundOf(cs, sc, now, rejoin) {
  const list = huntRows(), at = (id) => list.find((r) => r.hunt === id) || null;
  const row = at(now && now.huntId) || at(rejoin) || at(sc.pick);
  if (row) return row;
  const rec = adviceOf(cs, list), first = (rec && (rec.fresh || pickOf(rec))) || list[0];
  sc.pick = first.hunt;
  sc.auto = true;
  return at(first.hunt);
}

/* The window goes once the hunt its Start began is on screen, as the Hunts window does (hunts.js patchHunts): true while it waits for that. */
function gone(ctx, sc, h, now) {
  if (now && (sc.pending || ctx.doc.querySelector('#panel-world[data-coming]')) && sc.readyTown) return true;
  sc.readyTown = !now;
  if (sc.closeOnHunt && now) {
    sc.closeOnHunt = false;
    queueMicrotask(() => { for (const id of [ID, 'hunts', 'tally']) ctx.wm.close(id); if (ctx.wm.clearWay) ctx.wm.clearWay(); });
  }
  if (sc.closeOnHunt && h && h.ended && h.sessionId !== sc.pressedOn) { sc.closeOnHunt = false; sc.msg = ''; }
  return false;
}

/* The heroes stand over their plates where every line below them still fits, else each plate holds a face. A size it did not fit at is not tried again. */
function stand(root) {
  const page = root.querySelector('.rdy-page'), frame = root.closest('.hs-win'), win = root.ownerDocument.defaultView, over = () => page.scrollHeight > page.clientHeight + 1;
  if (!frame || !page.clientHeight) return;   // not on screen yet: the next repaint measures
  if (root.classList.contains('is-out') || (root.classList.contains('is-tall') && over())) { cls(root, 'is-tall', false); return; }
  const size = [win.innerWidth, win.innerHeight, frame.offsetHeight, frame.style.maxHeight, frame.style.getPropertyValue('--hs-own-h'), root.ownerDocument.fonts.status].join();
  if (root.classList.contains('is-tall') || root.getAttribute('data-low') === size || over()) return;
  cls(root, 'is-tall', true);
  if (!over()) return;
  cls(root, 'is-tall', false);
  attr(root, 'data-low', size);
}

/* the heroes' columns, for whom `v` says */
function fill(root, ctx, v) {
  patchColumns(root, ctx, { seats: v.seats, own: v.own, hunt: v.hunt, now: v.out, off: v.off, ups: v.out ? new Map() : upgradesFor(v.own),
    bring: freeHeroes(v.cs, v.peers), split: splitHere(ctx.account, v.cs, v.hunt), may: !v.out && (!v.party || (v.party.isLeader && !v.party.full)) });
}

/* the heroes stand where the page has the room; its letters and the frame's room may come after the first paint */
function settle(root) {
  stand(root);
  if (attr(root, 'data-set', '1')) new ResizeObserver(() => { if (root.isConnected) stand(root); }).observe(root.querySelector('.rdy-page'));
}

/** Inside Hunts, on its picked ground `hunt`: the columns and the party's lines. The page beside it draws the Depth Limit, the warning and the Start. */
export function patchInside(root, ctx, sc, shown, hunt) {
  const cs = ctx.character, h = huntOf(cs), now = h && !h.ended ? h : null, party = partyMembershipOf(cs), peers = ctx.peers(), seats = stripSeats(cs, peers), out = !!now || !!rejoinOf(party, now);
  cls(root, 'is-out', out);
  cls(root, 'is-more', !!sc.more);
  attr(root.querySelector('.rdy-more'), 'aria-expanded', String(!!sc.more));
  fill(root, ctx, { cs, hunt, party, peers, seats, own: seats.filter((s) => s.cs).map((s) => s.cs), out, off: sc.pending });
  patchAfter(root, shown, { off: sc.pending, now: !!now, road: true });
  prop(root.querySelector('.rdy-party'), 'hidden', root.querySelector('.hw-after').hidden);
  cls(root, 'is-pending', sc.pending);
  settle(root);
}

renderHuntReady.patch = function patchHuntReady(body, shown) {
  const ctx = leadCtx(shown), cs = ctx.character, root = body.querySelector('.rdy');
  if (!root) return;
  const here = ironHere(() => ctx.refresh(ID));
  prop(root, 'hidden', !here);
  if (!here) return;
  const sc = scratchOf(cs), h = huntOf(cs), now = h && !h.ended ? h : null, party = partyMembershipOf(cs), peers = ctx.peers();
  if (gone(ctx, sc, h, now)) return;
  const rejoin = rejoinOf(party, now), r = groundOf(cs, sc, now, rejoin), seats = stripSeats(cs, peers), own = seats.filter((s) => s.cs).map((s) => s.cs), lv = levelOf(cs), out = !!now || !!rejoin;
  cls(root, 'is-out', out);
  attr(root.querySelector('.rdy-page'), 'data-hs-ends', root.ownerDocument.documentElement.hasAttribute('data-phone') ? '' : null);   // the phone look's page scrolls to the sheet's foot (window-fit.js)
  fill(root, ctx, { cs, hunt: r.hunt, party, peers, seats, own, out, off: sc.pending });
  text(root.querySelector('.rdy-ground > h3'), r.name);
  text(root.querySelector('.rdy-ground > p'), t('hunts.band_short', { lo: r.band[0], hi: r.band[1] }));
  text(root.querySelector('.rdy-ground > button'), t(out ? 'ready.open_hunts' : 'ready.change_ground'));
  patchPage(root, ctx, sc, { r, level: lv ? lv.level : null, size: party ? party.seats.length : 1, party, follower: !!party && !party.isLeader, now, bests: huntBestsOf(cs), rejoin, shown, ready: true });
  prop(root.querySelector('.rdy-party'), 'hidden', root.querySelector('.hw-after').hidden);
  cls(root, 'is-pending', sc.pending);
  sayFoot(root.querySelector('.hw-hd-foot > .hh-intent-msg'), sc, ctx);
  settle(root);
};

const as = (ctx, h) => (h === ctx.character ? ctx : Object.create(ctx, { character: { value: h } }));

/* A LOADOUT PICKED IN A COLUMN IS WORN AT ONCE, for any of the four: one apply. */
function wear(ctx, sc, repaint, h, preset) {
  const p = (setupsOf(h) || []).find((x) => x.preset === preset);
  if (!p || p.inUse) { repaint(); return; }
  const name = loadoutName(p.name);
  useSetup(as(ctx, h), sc, repaint, preset, t('annex.ld_equipping', { name }), t('annex.ld_equipped', { name }));
}

/* one intent a hero, one after another; the first refusal is the answer */
async function each(jobs, send) {
  for (const x of jobs) {
    const r = await send(x);
    if (!r || !r.ok) return r || { ok: false, error: 'network' };
  }
  return { ok: true };
}

const MINE = Object.freeze({
  'ready-loadout': (ctx, o) => { if (o.ev.type === 'change') wear(ctx, o.sc, o.repaint, o.h, Number(o.el.value)); },
  'ready-after': (ctx, o) => {
    const p = o.ev.type === 'change' ? afterPick(o.el.value) : null;
    if (p) runIntent(o.sc, o.repaint, () => setHuntAfter(ctx.account, o.h, p.choice, p.skill), t('away.saving'), () => '', o.h);
  },
  'ready-after-all': (ctx, o) => {
    const value = o.ev.type === 'change' ? o.el.value : '', p = value ? afterPick(value) : null;
    const todo = p ? stripSeats(ctx.character, ctx.peers()).map((s) => s.cs).filter((h) => { const c = h && afterChoices(h); return !!c && c.picked !== value && c.options.some((x) => x.value === value); }) : [];
    if (todo.length) runIntent(o.sc, o.repaint, () => each(todo, (h) => setHuntAfter(ctx.account, h, p.choice, p.skill)), t('away.saving'), () => '', ctx.character);
    else if (p) o.repaint();
  },
  'prep-cell': (ctx, o) => { if (o.ev.type === 'click') openSupply(ctx, o.shown, o.h, o.body.querySelector('.rdy-sups > [data-slot="' + o.h.slot + '"] .hp-cell[data-k="' + o.el.getAttribute('data-k') + '"]'), o.hunt, o.sc, o.repaint); },
  'prep-all': (ctx, o) => {
    const jobs = [...o.body.querySelectorAll('.rdy-sups [data-hs-act="before-bar"]')].map((b) => ({ to: heroOf(ctx, ctx.character, b), item: b.getAttribute('data-item') })).filter((x) => x.item);
    runIntent(o.sc, o.repaint, () => each(jobs, (x) => assignToBar(x.to, x.item)), t('prep.putting_on_bar'), () => '', ctx.character);
  },
  'ready-upgrades': (ctx, o) => { const plan = upgradesFor(stripSeats(ctx.character, ctx.peers()).map((s) => s.cs).filter(Boolean)).get(o.h); if (plan && plan.picks.length) openUpgrades(ctx, o.h, plan, o.el, o.sc, o.repaint); },
  'ready-bag': (ctx, o) => { if (o.h === o.shown || !ctx.goTo) ctx.wm.open('inventory'); else ctx.goTo(o.h.slot, 'inventory'); },
  'ready-hunts': (ctx) => { ctx.wm.close(ID); ctx.wm.open('hunts'); },
});

/** One of these columns' own presses, in either window. True when it was one. */
export function actReady(shown, body, action, ev, el, repaint) {
  if (!Object.hasOwn(MINE, action)) return false;
  const ctx = leadCtx(shown), at = el.closest('.rdy-at[data-slot]'), h = (at && ctx.peers().find((o) => String(o.slot) === at.getAttribute('data-slot'))) || ctx.character, sc = scratchOf(ctx.character);
  MINE[action](ctx, { sc, repaint, body, ev, el, h, hunt: body.querySelector('.hw-hunt-enter').getAttribute('data-hunt'), shown: shown.character });
  return true;
}

renderHuntReady.act = function actHuntReady(shown, body, action, ev, el) {
  const repaint = () => renderHuntReady.patch(body, shown);
  return actReady(shown, body, action, ev, el, repaint) || renderHunts.act(shown, body, action, ev, el, repaint);
};
renderHuntReady.events = Object.freeze(['keydown']);   // Escape in the Gold Reserve box (hunt-after-pane.js keyAfter)
