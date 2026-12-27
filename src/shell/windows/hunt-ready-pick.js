// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/hunt-ready-pick.js — HUNT PREPARATION'S TWO MENUS (./hunt-ready.js): another food, drink or ammunition for a hero's bar, and the
// upgrades in its bags.
//
//   openSupply     what a pressed Food, Drink or Ammo can be changed to. A pick takes the slot's place and keeps its rule and its order (owner
//                  2026-12-24: "why can't i just click the one i want to change"); Ammo that hits harder is marked. A rune's ability and a Blessing
//                  open where they are set (./hunt-iron-prep.js pressCell), as does Configure Action, the last line
//   upgradesFor    what Equip Upgrades would put on a hero, a free Rare counted once over the heroes, and what Start hands it from another hero's bag
//   openUpgrades   that list: each piece, what it replaces and what it adds, then the press that equips it
// Every pick is the bar's, the Ammo window's or the Inventory's own intent; the server judges each.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ready.js';
import '../../data/text/late/ironhud.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { gold, whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';
import { bagOf, bankOf, carriedOf, equipmentOf, nameOf, skillsOf } from '../../session/item-sections.js';
import { companyWearLines, wearInputOf } from '../../core/upgrade-pick.js';
import { huntOf, settingsOf } from '../../session/hunt-sections.js';
import { companyPlanOf } from '../../session/company-sections.js';
import { outHunting } from '../training-words.js';
import { itemIconHtml, itemName } from '../widgets/bits.js';
import { ammoOffers, shotOf, wearAmmo } from '../widgets/iron-equip.js';
import { offersOf } from '../widgets/iron-supplies.js';
import { equipUpgrades, freeInParty, wearInput } from '../widgets/upgrade-line.js';
import { upgradePlan } from '../upgrade-plan.js';
import { assignToBar } from '../bar-assign.js';
import { serverBar, storeName } from '../bar-draft.js';
import { runIntent } from '../intent-words.js';
import { supplyCells } from '../hunt-go.js';
import { openFloatMenu, closeFloatMenu } from './float-menu.js';
import { givesWords, onGround, pressCell } from './hunt-iron-prep.js';

/* the bar's food or drink in slot `at` becomes `id`, with the rule and the place it had; with no such slot it goes on as a new one does */
function swapSupply(h, at, id) {
  const bar = serverBar(h), was = bar && Number.isInteger(at) ? bar[at] : null;
  if (!was || was.action.type !== 'consume') return assignToBar(h, id);
  bar[at] = { ...was, action: { ...was.action, id } };
  return h.setHuntOptions(settingsOf(h).preset, { slots: bar });
}

/** The ammunition hero `h` could use instead of `now` (an id, or null), the strongest first: [{ id, shown, from, n, store, better }]. Pure over the sections. */
export function shotsFor(h, now) {
  const set = settingsOf(h), worn = (equipmentOf(h) || { ammo: null }).ammo || null, hunting = outHunting(h);
  if (!set) return [];
  const onBar = new Set(set.slots.filter((s) => !s.empty && s.action.type === 'attack_with_item').map((s) => s.action.id)), str = (id) => (id && shotOf(id) ? shotOf(id).str : 0);
  const { list } = ammoOffers({ role: set.role, arm: set.arm, bag: bagOf(h), bank: bankOf(h), worn, skills: skillsOf(h), set, hunting, onBar });
  return list.filter((r) => !r.short && !(hunting && (r.from === 'storage' || onBar.has(r.id)))).map((r) => { const shown = r.store ? r.store.id : r.id; return { id: r.id, shown, from: r.from, n: r.n, store: r.store, better: str(shown) > str(now) }; });
}

const row = (glyphs, x) => '<button type="button" role="menuitem" class="hw-mi rdy-pick" data-hs-act="' + x.act + '" data-id="' + esc(x.id) + '" data-from="' + (x.from || '') + '"><span class="rdy-pick-ico">' + itemIconHtml(glyphs, x.icon) + '</span><b>' + esc(x.name) + '</b>'
  + '<small>' + esc(x.gives) + '</small><span class="rdy-pick-n' + (x.gold ? ' is-gold' : '') + '">' + esc(x.stock) + '</span>' + (x.better ? '<i class="rdy-better">' + esc(t('ready.better')) + '</i>' : '') + '</button>';
const title = (h, words) => '<b class="hw-menu-title">' + esc((nameOf(h) || t('away.your_hero')) + ' · ' + words) + '</b>';
export const wordOf = (id) => SHELL_WINDOWS.find((w) => w.id === id).label;

/* a menu at `el`, over the window; `onPick(act, button)` answers a press that is no plain row */
function menuAt(ctx, el, html, label, onPick) {
  const box = el.getBoundingClientRect();
  openFloatMenu(ctx.doc, html, { x: box.left, y: box.bottom + 4 }, { label, onClose: () => {}, alive: () => el.isConnected,
    onAct: (act, ev, b) => { ev.stopPropagation(); closeFloatMenu(ctx.doc); onPick(act, b); } });
}

/** A press on hero `h`'s supply `el`. `viewed`: the hero on screen. */
export function openSupply(ctx, viewed, h, el, hunt, sc, repaint) {
  const k = el.getAttribute('data-k'), c = supplyCells(h, hunt), set = settingsOf(h);
  const x = c && (k === 'shot' ? c.ammo : c[k]), shots = k === 'shot' && !!c && !!c.ammo;
  if (!set || !c || !(k === 'food' || k === 'drink' || shots)) { pressCell(ctx, viewed, el); return; }
  const kind = t(k === 'food' ? 'hunting.food' : k === 'drink' ? 'hunting.drink' : 'hunting.ammo'), now = x && (x.own || x.store);
  const list = shots ? shotsFor(h, now ? now.id : null).map((r) => row(ctx.glyphs, { act: 'use', id: r.id, from: r.from, icon: r.shown, name: r.store ? storeName(r.shown) : itemName(r.shown), better: r.better,
    gives: t('ironhud.gives', { n: whole(shotOf(r.shown).str), what: t('ironhud.damage') }), stock: r.store ? gold(r.store.price) : whole(r.n), gold: !!r.store }))
    : offersOf(k, set, carriedOf(h) || [], bankOf(h)).map((r) => row(ctx.glyphs, { act: 'use', id: r.id, icon: r.id, name: r.name, gives: givesWords(k, onGround(h, hunt, k, r.amount)), stock: r.price === null ? whole(r.n) : gold(r.price), gold: r.price !== null }));
  const rule = '<button type="button" role="menuitem" class="hw-mi" data-hs-act="rule">' + esc(wordOf(shots ? 'inventory' : 'configure-action')) + '</button>';
  menuAt(ctx, el, title(h, kind) + (list.length ? list.join('') : '<p class="hw-menu-say">' + esc(t('ready.none_other')) + '</p>') + rule, kind, (act, b) => {
    if (act === 'rule') { pressCell(ctx, viewed, el); return; }
    const id = b.getAttribute('data-id');
    runIntent(sc, repaint, () => (shots ? wearAmmo(h, id, b.getAttribute('data-from')) : swapSupply(h, now ? x.at : null, id)), t('ready.changing'), () => '', h);
  });
}

/** Each hero's upgrades, in order: Map(hero -> its plan, upgrade-plan.js). A free Rare is the account's, so one given to a hero is not counted for the next. Pure over the sections. */
export function upgradesFor(heroes) {
  const taken = new Set(), out = new Map();
  for (const h of heroes) {
    const hero = wearInput(h), plan = upgradePlan(Object.assign({}, hero, { free: freeInParty(h, hero.free, taken, heroes) }));
    for (const p of plan.picks) if (p.piece) taken.add(p.piece);
    out.set(h, plan);
  }
  /* A START ALSO HANDS OVER WHAT ANOTHER HERO OF THE PARTY HOLDS SPARE, by the server's own pick (company_wear). Unlisted, "5 Upgrades" became
     "Equipped 10 pieces", a javelin hero out of plate and into leather (played 2026-12-25). Only Start gives these: `ops` stays the hero's own bag */
  if (!heroes.length || !startsDressed(heroes[0])) return out;
  const at = new Map(heroes.map((h) => [h.slot, h])), lines = companyWearLines([...heroes].sort((a, b) => a.slot - b.slot).map((h) => ({ slot: h.slot, input: wearInputOf((k) => h.read(k), h.slot) })));
  for (const h of heroes) {
    const got = lines.filter((l) => l.slot === h.slot && l.from !== undefined), plan = out.get(h);
    if (!got.length) continue;
    const all = upgradePlan(wearInput(h, { bag: (bagOf(h) || []).concat(got.map((l) => ({ id: l.item, qty: 1 }))) }));
    const passed = got.flatMap((l) => all.picks.filter((p) => p.slot === l.equip_slot && p.id === l.item).map((p) => ({ ...p, from: nameOf(at.get(l.from)) || '' })));
    out.set(h, { ...plan, picks: plan.picks.filter((p) => !passed.some((q) => q.slot === p.slot)).concat(passed) });
  }
  return out;
}
const startsDressed = (h) => { const co = companyPlanOf(h), said = huntOf(h); return !!co && co.wearOn && !(said && !said.ended); };

/** A press on "3 Upgrades". */
export function openUpgrades(ctx, h, plan, el, sc, repaint) {
  const word = t('ready.upgrades_title');
  /* the company's Start wears the bag's pieces while Equip Upgrades is on, a free Rare never (upgrade-line.js wearInput), nor a piece over a worn Rare whose Traits only a press reads by role (`byHand`) */
  const start = startsDressed(h) && plan.picks.every((p) => !p.piece && !p.byHand);
  const line = (p) => '<div class="rdy-up"><span class="rdy-pick-ico">' + itemIconHtml(ctx.glyphs, p.id) + '</span><b>' + esc(p.name || itemName(p.id)) + '</b>' + (p.replaces ? '<small>' + esc(t('ready.replaces', { item: itemName(p.replaces) })) + '</small>' : '') + (p.from ? '<small>' + esc(t('ready.from', { name: p.from })) + '</small>' : '')
    + '<span class="rdy-up-gains">' + p.gains.map((g) => '<i>' + esc(g.text) + '</i>').join('') + '</span></div>';
  menuAt(ctx, el, title(h, word) + (start ? '<p class="rdy-up-start">' + esc(t('ready.at_start')) + '</p>' : '') + plan.picks.map(line).join('')
    + (plan.picks.some((p) => !p.from) ? '<button type="button" role="menuitem" class="hw-mi rdy-up-go" data-hs-act="equip">' + esc(t('widgets.equip_upgrades')) + '</button>' : ''), word, () => { equipUpgrades(h, sc, repaint, plan, ctx.account); });
}
