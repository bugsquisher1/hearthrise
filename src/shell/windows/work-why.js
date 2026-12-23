// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-why.js — A JOB'S "WHY DO THIS?" IN THE JOBS BOARD'S CARD (lane/work-tab, Tyler 2026-12-06).
//
// Optional help, folded once the player has seen that kind of job finish JOBS_DONE_CAP times (residue `jobsDone`, display state). Label and
// value rows (CLAUDE.md §11): Used For is the job kind's row (src/data/job-whys.js); every number is computed here from what the server sent: your cost per
// 100 from the job's own quote (its fee over the goods it makes), the store's price a use and what the shop pays from the envelope (hunt-sections.js pricesOf), what
// the goods are used for from the server's job list (the jobs that take them), and the hunting 100 cover from the catalogue the server's
// rows are generated from (work-jobs.js hourGoodsOf). Display only: nothing here gates or spends.
// ════════════════════════════════════════════════════════════════════════
import { JOB_WHYS, jobWhyKey } from '../../data/job-whys.js';
import { JOBS_DONE_CAP } from '../../session/residue.js';
import { pricesOf } from '../../session/hunt-sections.js';
import { gold, hoursWords, listWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { text, rows, element } from '../../render/paint.js';
import { t } from '../../render/player-text.js';

const doneOf = (cs) => (cs && cs.record && cs.record.residue && cs.record.residue.jobsDone) || { last: null, n: {} };

/** COUNT A FINISHED JOB once: the server's last result (`last`, job-quotes.js) not yet counted adds one to its kind, up to the cap. */
export function countDone(cs, last, rowsAll) {
  if (!cs || typeof cs.setResidue !== 'function' || !last || !last.id) return;
  const d = doneOf(cs);
  if (d.last === last.id) return;
  const key = jobWhyKey(rowsAll.find((r) => r.id === last.recipe) || { id: last.recipe });
  const n = Object.assign({}, d.n);
  if (key) n[key] = Math.min(JOBS_DONE_CAP, (n[key] || 0) + 1);
  cs.setResidue('jobsDone', { last: last.id, n });
}

/** Is the help open by default for this job? Until its kind has finished JOBS_DONE_CAP times. */
export const whyOpen = (cs, r) => ((doneOf(cs).n[jobWhyKey(r)] || 0) < JOBS_DONE_CAP);

/** The fold's rows, [label, value] each (CLAUDE.md §11: facts as label and value, never a sentence), Used For first. Pure over the session and
    the list. `perHour`: the goods a hunted hour burns, or null. */
export function whyFacts(cs, r, rowsAll, perHour) {
  const out = [];
  const use = JOB_WHYS[jobWhyKey(r)];
  if (use) out.push([t('work.why_use'), use]);
  const q = r.quote;
  if (q && q.ok && !q.work && Number.isSafeInteger(q.made) && q.made > 0) out.push([t('work.why_cost'), q.fee > 0 ? gold(Math.round((q.fee / q.made) * 100)) : t('work.why_cost_free')]);
  /* the store's price a use (hunt_settings.store) and the shop's bid (shop.bids): pricesOf, the HUD's own reader */
  const p = pricesOf(cs), ask = p.store(r.face), bid = p.bid(r.face);
  if (Number.isSafeInteger(ask) && ask > 0) out.push([t('work.why_shop'), gold(ask * 100)]);
  if (Number.isSafeInteger(bid) && bid > 0) out.push([t('work.why_bid'), gold(bid * 100)]);
  const users = [...new Set(rowsAll.filter((x) => x.inputs && x.inputs[r.face] > 0 && x.name).map((x) => x.name))];
  if (users.length) out.push([t('work.why_feeds'), listWords(users.slice(0, 3)) + (users.length > 3 ? ' +' + (users.length - 3) : '')]);
  if (perHour && perHour > 0) out.push([t('work.why_hunt'), hoursWords(Math.max(1, Math.round((100 / perHour) * 60)) * 60000)]);
  return out;
}

/** The fold's markup, inside the card (work-jobs.js rowHtml). */
export const whyHtml = (open) => '<details class="hw-job-why"' + (open ? ' open' : '') + '><summary>' + esc(t('work.why_head')) + '</summary>'
  + '<dl class="hw-job-why-facts"></dl></details>';

/** Fill the fold (never touching its open state: the player's toggle stands). */
export function patchWhy(cs, el, r, rowsAll, perHour) {
  const box = el.querySelector('.hw-job-why');
  if (!box) return;
  rows(box.querySelector('.hw-job-why-facts'), whyFacts(cs, r, rowsAll, perHour).map((f, i) => ({ i, f })), {
    key: (x) => String(x.i),
    build: () => element(el.ownerDocument, '<div class="hw-job-why-row"><dt></dt><dd></dd></div>'),
    patch: (row, x) => { text(row.firstElementChild, x.f[0]); text(row.lastElementChild, x.f[1]); },
  });
}
