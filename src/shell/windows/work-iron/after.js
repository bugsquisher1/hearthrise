// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-iron/after.js — WORK DURING A HUNT ON A 1366x641 SCREEN (?ui=iron): THE JOBS READY FOR AFTER IT.
//
// A hunting hero cannot start a job, and a hunt leaves this window too little height for the order: its materials were cut and Start was off anyway. There
// the window shows the picked hero's jobs the server quotes open (its Level, its materials and its work time left all allow them), the highest Level first. A job
// pressed opens the order as everywhere else, All Jobs opens the trades, and After the Hunt in the same place comes back. The presses are ./body.js's own
// (whero, wjob, wblocks). A larger screen and a hero in town never see it.
//
//   afterOn(root, cs, view)  whether the window shows it now   ·   patchAfter(root, ctx, st, view, names)  draw it, and its press in the foot
//   readyJobs(rows, rack)    the jobs it lists. Pure
// ════════════════════════════════════════════════════════════════════════
import { text, cls, attr, prop, rows, element } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { IK } from '../../../render/iron-kit.js';
import '../../../data/text/late/bench.js';
import { TRADES } from '../../../data/trades.js';
import { trainingOf } from '../../../data/training.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { kitHead } from './supplies.js';
import { shutWords, opensNow } from '../../job-words.js';
import { itemIconHtml } from '../../widgets/bits.js';

/** The panel and its press, once a window. */
export const afterHtml = () => '<section class="wk-after" hidden>' + kitHead(t('bench.after_hunt')) + '<ul class="wk-ready"></ul><p class="wk-ready-none"></p></section>';
export const afterPress = () => IK.btn('', { act: 'wafter', cls: 'wk-after-go' });

/* a hunt that keeps the window above the action bar on the smallest laptop screen (../../window-fit.js is-squat); a training lets it rise as in town */
const squeezed = (root, cs) => { const h = huntOf(cs); return !!h && !h.ended && !trainingOf(h.huntId) && !!root.closest('.is-squat'); };

export const afterOn = (root, cs, view) => squeezed(root, cs) && !view.trade && !view.pick && !view.tiers;

export const readyJobs = (list, rack) => list.filter((r) => rack.includes(r.trade) && opensNow(r)).sort((a, b) => b.rLevel - a.rLevel || rack.indexOf(a.trade) - rack.indexOf(b.trade));

const readyHtml = (doc, g, r) => element(doc, '<li><button type="button" class="wk-job" data-hs-act="wjob" data-id="' + esc(r.id) + '" data-trade="' + esc(r.trade) + '" data-wk-item="' + esc(r.face) + '">'
  + '<span class="ik-sock wk-job-ic">' + itemIconHtml(g, r.face) + '</span><span class="wk-job-w"><b class="wk-job-name"></b><small class="wk-job-line"></small></span></button></li>');

/** `names`: { rack, goods(row), what(row) } from the body. */
export function patchAfter(root, ctx, st, view, names) {
  const on = afterOn(root, st.cs, view), go = root.querySelector('.wk-after-go');
  cls(root, 'is-after', on);
  prop(root.querySelector('.wk-after'), 'hidden', !on);
  prop(go, 'hidden', !squeezed(root, st.cs));
  text(go, t(on ? 'bench.all_jobs' : 'bench.after_hunt'));
  attr(go, 'data-to', on ? 'all' : 'after');
  if (!on) return;
  const list = readyJobs(st.list.rows, names.rack), none = root.querySelector('.wk-ready-none');
  rows(root.querySelector('.wk-ready'), list, { key: (r) => r.id, build: (r) => readyHtml(root.ownerDocument, ctx.glyphs, r), patch: (li, r) => {
    text(li.querySelector('.wk-job-name'), names.goods(r));
    text(li.querySelector('.wk-job-line'), [TRADES[r.trade].name, names.what(r)].filter(Boolean).join(' · '));
  } });
  text(none, list.length ? '' : st.list.rows.length ? shutWords(st.cs, st.list.rows[0]) : t('controls.loading'));
  prop(none, 'hidden', !!list.length);
}
