// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/hunt-supplies.js — WHAT THE HERO CARRIES INTO THE HUNT, OVER THE FOOD AND GEAR TABS (?ui=iron; review H12, 2026-12-23).
//
// Entering a hunt moves the supplies out of the bag into the hunt (session/hunt-sections.js huntBagOf), so the Food tab showed 292 Raw Shrimp and
// never the 117 Cooked Shrimp being eaten. While a hunt runs they stand over the bag's own stacks, under their own heading: food and drink on
// Food, ammunition and runes on Gear, and any of them a search names. They take no bag space, so no count includes them, and nothing here is
// pressed: the hero is using them. Every number is the server's `left`.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/early.js';
import { IK } from '../../../render/iron-kit.js';
import { rows, text, attr, prop, element } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { huntBagOf } from '../../../session/hunt-sections.js';
import { itemIconHtml, itemName } from '../../widgets/bits.js';
import { view } from '../../bag-model.js';
import { inGroup } from './iron-kinds.js';

/** The bag rows the heading and one row of sockets stand in (iron.js leaves them out of the empty sockets it draws). */
export const SUPPLY_ROWS = 2;

/** The carried supplies tab `group` shows, narrowed by `query`: [{ id, qty }]. All shows the bag alone until a search asks. Pure. */
export function carriedShown(carried, group, query) {
  if (!carried || (group === 'all' && !query)) return [];
  const mine = carried.filter((r) => inGroup(r.id, group));
  return query ? view(mine, { cat: 'all', query, sort: 'name', bids: null, seen: {} }) : mine;
}

export const huntSuppliesHtml = () => '<section class="iv-sup" hidden>' + IK.sec(t('early.hunt_supplies')) + '<ul class="iv-sup-cells ik-grid"></ul></section>';

/** Paint the carried supplies; answers how many stand. */
export function patchHuntSupplies(root, st, ctx) {
  const box = root.querySelector('.iv-sup'), list = carriedShown(huntBagOf(st.cs), st.group, st.sc.query);
  prop(box, 'hidden', !list.length);
  rows(box.querySelector('.iv-sup-cells'), list, {
    key: (r) => r.id,
    build: (r) => element(ctx.doc, '<li class="ik-sock" data-hs-act="hunt-supply" data-item="' + esc(r.id) + '"><span class="hw-ico">' + itemIconHtml(ctx.glyphs, r.id) + '</span><b class="hw-count"></b></li>'),
    patch: (li, r) => {
      text(li.querySelector('.hw-count'), whole(r.qty));
      attr(li, 'aria-label', itemName(r.id) + ' ×' + whole(r.qty));
    },
  });
  return list.length;
}
