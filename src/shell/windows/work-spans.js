// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/work-spans.js — A JOB'S THREE LENGTHS: an hour, three, or all day (the Work window's picked job).
//
// Playtest loop 11: "default batch count is 143 (9 h 59 m)", a number to type and no length to pick. Each button picks the count that
// fills its time out of the server's whole quote; the picked count's own quote is the server's (job-quotes.js pickCount). The whole day
// stays the first offer (work-jobs.js), so a hero left alone never idles.
// ════════════════════════════════════════════════════════════════════════
import { prop, attr } from '../../render/paint.js';
import { hoursWords } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';

const SPAN_HOURS = Object.freeze([1, 3, 0]);   // 0: all day

/** The count that fills `hours` of a whole quote (0: all of it), at least 1; null when the whole is no longer than that. Pure. */
export function spanCount(q, hours) {
  if (!q || !q.ok || !(q.count > 0) || !(q.lenMs > 0)) return null;
  if (!hours) return q.count;
  return q.lenMs > hours * 3600000 ? Math.max(1, Math.floor((q.count * hours * 3600000) / q.lenMs)) : null;
}

/** The three buttons of job `id` (built once with its card). */
export function spansHtml(id) {
  return '<span class="hw-job-spans" role="group" aria-label="' + esc(t('work.job_span_label')) + '">' + SPAN_HOURS.map((h) => '<button type="button" class="hh-seg" data-hs-act="tjob-span" data-id="'
    + esc(id) + '" data-hours="' + h + '">' + esc(h ? hoursWords(h * 3600000) : t('work.job_span_day')) + '</button>').join('') + '</span>';
}

/** Patch them: shown while a job could start (`off`: it can't) and the day holds more than an hour of it; the one picked reads as on. */
export function patchSpans(li, q, picked, off, pending) {
  const box = li.querySelector('.hw-job-spans');
  attr(box, 'hidden', !off && spanCount(q, SPAN_HOURS[0]) !== null ? null : '');
  for (const b of box.children) {
    const n = spanCount(q, Number(b.getAttribute('data-hours')));
    prop(b, 'hidden', n === null);
    attr(b, 'aria-pressed', String(n !== null && n === (picked === null ? q.count : picked)));
    prop(b, 'disabled', pending);
  }
}
