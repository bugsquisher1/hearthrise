// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/game-master-parts.js — WHAT THE GAME MASTER WINDOW'S PAGES SHARE: a page's state, its one ask at a time, and the words of a refusal.
//
//   pageState(fresh, armed)   a page's state an account, kept over a closed window; `armed`: what an unanswered question goes back to
//   asker(stateOf, patch)     run(root, ctx, go): one ask at a time, every button off until the server answers; a page being read while one is out waits its turn
//   gmRefusal(r, cs)          a refusal of 2072 to 2075 in words
//   heroHere(h)               where a hero is, as one short line
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gmtools.js';
import { t } from '../../render/player-text.js';
import { gold, whole } from '../../render/format.js';
import { huntFor } from '../../core/hunt-spawn.js';
import { depthOf } from '../../session/danger-sections.js';
import { itemName } from '../widgets/bits.js';
import { refusalText } from '../intent-words.js';
import { holdAsks } from '../armed-ask.js';

export function pageState(fresh, armed = {}) {
  const held = new WeakMap();
  return (ctx) => { if (!held.has(ctx.account)) held.set(ctx.account, holdAsks('game-master', { pending: false, said: '', ...fresh() }, armed)); return held.get(ctx.account); };
}

export const asker = (stateOf, patch) => async function run(root, ctx, go) {
  const st = stateOf(ctx);
  if (st.pending) return;
  st.pending = true; st.said = '';
  patch(root, ctx);
  try { await go(st); } finally { st.pending = false; if (root.isConnected) patch(root, ctx); }
};

const OWN = Object.freeze({ no_record: 'gmtools.it_no_record', own_account: 'gmtools.it_own_account', item_retired: 'gmtools.it_retired', already_returned: 'gmtools.it_already', no_return: 'gmtools.it_no_return', undo_late: 'gmtools.it_undo_late', item_used: 'gmtools.it_used',
  no_switch: 'gmtools.sw_none', switch_not_ready: 'gmtools.sw_not_ready', switch_same: 'gmtools.sw_same', switch_held: 'gmtools.sw_held', find_offline: 'gmtools.fi_offline', find_busy: 'gmtools.fi_busy', find_hidden: 'gmtools.fi_hidden', find_on: 'gmtools.fi_on', no_find: 'gmtools.fi_none' });
/** What a refusal of this window's calls says, the numbers it names in it. */
export function gmRefusal(r, cs) {
  if (r.error === 'parts_gone') return t('gmtools.it_parts_gone', { item: itemName(r.item), need: whole(r.need), have: whole(r.have) });
  if (r.error === 'gold_gone') return t('gmtools.it_gold_gone', { need: gold(r.need), have: gold(r.have) });
  return Object.hasOwn(OWN, r.error) ? t(OWN[r.error]) : refusalText(r, cs);
}

export const groundName = (id) => { const g = huntFor(id); return g && g.name ? g.name : String(id).replace(/_/g, ' '); };
/** "Mosslight Glade, Depth 14", "Gathering", "In Town" or "Offline". */
export function heroHere(h) {
  if (h.hunt) { const at = depthOf(h.hunt, h.depth); return at ? t('gmtools.pl_at', { ground: groundName(h.hunt), depth: at.depth }) : groundName(h.hunt); }
  if (h.job) return t(h.job === 'gather' ? 'gmtools.pl_gathering' : h.job === 'training' ? 'gmtools.pl_training' : 'gmtools.pl_crafting');
  return t(h.online ? 'gmtools.pl_town' : 'gmtools.pl_offline');
}
