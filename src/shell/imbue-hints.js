// ════════════════════════════════════════════════════════════════════════
// src/shell/imbue-hints.js — WHERE AN IMBUEMENT WORKS, said where a player picks a hunt (display only, over the catalogue the fight plays).
//
//   foesOf(hunt)          { classes: [[class, name, share]] the most common first, deals: [element ids, 'physical' first] } on that ground
//   foesLine(hunt)        "Mostly Undead. Deals Physical and Ice damage." for the Hunts page; '' for a ground with no creatures
//   worksOn(id, deals)    the imbuements with a condition that creature `id` meets, by name, for its own page ("Undead Slayer, Iron Ward")
//   idleOn(imbue, hunt)   does a worn imbuement do nothing on that ground (its condition meets no creature there)? The Preparation tab's mark
// ════════════════════════════════════════════════════════════════════════
import { IMBUE_RULES, imbueMade, imbueRuleOf } from '../data/imbue-rules.js';
import { HUNT_GROUNDS } from '../data/hunt-grounds.js';
import { MONSTERS } from '../data/monsters.js';
import { damageTypesOn } from './ground-fight.js';
import { residentsOf } from './hunt-ground-facts.js';
import { elementName } from './widgets/bits.js';
import { listWords } from '../render/format.js';
import { t } from '../render/player-text.js';

/* a ground is "mostly" the kinds that make at least this share of it, at most two of them */
const MOST = 0.3;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const kindOf = (id) => (own(MONSTERS, id) ? MONSTERS[id].cls : null);

export function foesOf(hunt) {
  const g = Object.values(HUNT_GROUNDS).find((x) => x.hunt === hunt), all = g ? residentsOf(hunt) : [], by = new Map();
  for (const m of all) { const c = kindOf(m.id), was = by.get(c) || [c, MONSTERS[m.id].className || MONSTERS[m.id].family || '', 0]; was[2] += m.share; by.set(c, was); }
  const deals = all.length ? damageTypesOn(g, all.map((m) => m.id)) : [];
  return { classes: [...by.values()].sort((a, b) => b[2] - a[2]), deals: [...deals.filter((d) => d === 'physical'), ...deals.filter((d) => d !== 'physical')] };
}

export function foesLine(hunt) {
  const f = foesOf(hunt), most = f.classes.filter((c) => c[1] && c[2] >= MOST).slice(0, 2).map((c) => c[1]);
  return [most.length ? t('hunts.foes_most', { kinds: listWords(most) }) : '', f.deals.length ? t('hunts.foes_deal', { types: listWords(f.deals.map(elementName)) }) : ''].filter(Boolean).join(' ');
}

const meets = (when, classes, deals) => (when.metric === 'target_family' ? classes.includes(when.eq) : deals.includes(when.eq));

export function worksOn(id, deals) {
  const out = new Set();
  for (const [im, r] of Object.entries(IMBUE_RULES)) if (imbueMade(im) && r.when && meets(r.when, [kindOf(id)], deals)) out.add(r.name.replace(/ I+$/, ''));
  return [...out];
}

export function idleOn(imbue, hunt) {
  const r = imbueRuleOf(imbue), f = r && r.when ? foesOf(hunt) : null;
  return !!f && f.classes.length > 0 && !meets(r.when, f.classes.map((c) => c[0]), f.deals);
}
