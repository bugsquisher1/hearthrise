// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/report-gear.js — UPGRADES IN THE BAGS, ON THE REPORT A RETURN OPENS (?ui=iron; the return card's own row, ../needs-you/gear-choice.js).
//
// Welcome Back is this window there (../return-report.js), so what the return card offers a party still out stands in its foot: Equip Upgrades puts on what
// the hunt allows while it runs, and nobody leaves. A piece the hunt refuses is named among the facts. Once only such pieces are left the press is Equip
// and Go Back In, which asks first when that can lower the Depth; a Rare is equipped in town, from the Inventory.
//
//   gearFact · gearPress                  their markup, for ./report-foot.js
//   patchGear(root, ctx, on, sc)          paint both; `on`: a return to a hunt still running, `sc` the card's scratch
//   actGear(ctx, action, sc, repaint)     the press; true when it was this one
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/early.js';
import { text, prop } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { gearOutHunting } from '../needs-you/gear-choice.js';
import { needNow, pressNeed, regearAsk } from '../needs-you/press.js';
import { askStands } from '../armed-ask.js';

export const gearFact = () => '<span class="rp-unfit" hidden></span>';
export const gearPress = () => '<button type="button" class="hh-tool rp-gear" data-hs-act="rare-gear" hidden></button>';

/* the one press that stands: what goes on now before what has to wait, and off while that is on its way, so the press that leaves the hunt never takes its
   place under the pointer */
const pressOf = (g) => (!g ? null : g.now.length || g.coming.length ? { go: 'equip_hunt', slots: g.now, off: !g.now.length, lower: '' } : g.town.length ? { go: 'regear', slots: g.town, lower: g.lower } : null);

function wordsOf(ctx, p, sc) {
  if (p.go === 'equip_hunt') return t(p.off ? 'bag.equipping' : 'widgets.equip_upgrades');
  const ask = regearAsk(ctx, p.slots, p.lower), up = !!ask && askStands(sc, ask.key);
  return t(!up ? 'early.wb_regear' : regearAsk(ctx, p.slots) ? 'controls.enter_anyway' : 'controls.sure');
}

export function patchGear(root, ctx, on, sc) {
  const b = root.querySelector('.rp-gear'), fact = root.querySelector('.rp-unfit'), out = needNow(ctx, sc), mine = out.pending && !!out.go;
  if (mine) sc.msg = out.msg;   // the way home counts down on the card's line, second by second
  const g = on ? gearOutHunting(ctx.peers(), 1) : null, p = pressOf(g);
  prop(fact, 'hidden', !g || !g.note); text(fact, g ? g.note : '');
  prop(b, 'hidden', !p && !mine); prop(b, 'disabled', !!sc.pending || !!(p && p.off));
  text(b, mine ? out.busy : p ? wordsOf(ctx, p, sc) : '');
}

export function actGear(ctx, action, sc, repaint) {
  if (action !== 'rare-gear') return false;
  const p = pressOf(gearOutHunting(ctx.peers()));
  if (p && !p.off) pressNeed(ctx, p.go, p.slots, repaint, { st: sc, lower: p.lower });
  return true;
}
