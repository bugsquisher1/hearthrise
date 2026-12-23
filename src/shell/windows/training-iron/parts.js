// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/training-iron/parts.js — WHAT EVERY PART OF THE NEW TRAINING WINDOW DRAWS WITH (?ui=iron): a time closed up, a skill at
// its level, the list a pick opens, and the tooltip a thing under the pointer asks for.
//
// Pure markup. `tips` is the paint's own map: a part puts what its element says there by an id, and ../training-iron.js reads it on hover.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/yard.js';
import { IK } from '../../../render/iron-kit.js';
import { lengthWords, shortTime } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { skillWord } from '../../training-words.js';

const MINUTE = 60000, DAY_H = 24;

/** "4h 20m", "6d 9h" past a day: a length of time, to the nearest minute, and in seconds under one ("Melee 2 in 3s", never "in 0m"). */
export function span(ms) {
  if (ms > 0 && ms < MINUTE) return lengthWords(ms);
  const m = Math.round(Math.max(0, ms) / MINUTE), h = Math.floor(m / 60);
  if (h <= DAY_H) return shortTime(m * MINUTE);
  const d = Math.floor(h / DAY_H);
  return h % DAY_H ? t('yard.days_hours', { d, h: h % DAY_H }) : t('yard.days', { d });
}

/** "Melee 24". */
export const at = (skill, level) => t('yard.skill_level', { skill: skillWord(skill), level });
/** The way to the next level in whole percent, never 100 before it is there. */
export const pct = (o) => Math.min(99, Math.floor(o.pct * 100 + 1e-9));
export const pctWords = (o) => t('yard.percent', { n: pct(o) });

/** A hover card: a name, rows, and lines of plain words under them. */
export const tipHtml = (name, rows = [], lines = [], sub = '', icon = '') => '<div class="tr-tip">' + IK.tip({ name, sub, icon }, rows.map(([k, v]) => IK.row(k, v)).join('') + (rows.length && lines.length ? '<div class="ik-tip-rule"></div>' : '')
  + lines.filter(Boolean).map((l) => '<p>' + esc(l) + '</p>').join('')) + '</div>';

/** The attributes of a thing that says more under the pointer; `html` builds its card. */
export function tipOn(tips, id, html) { tips.set(id, html); return ' data-hs-act="tip" data-tip="' + esc(id) + '"'; }

/**
 * A pick: the press that says what is picked, and the list it opens. `o`: { id, label, on (the picked value), opts: [[value, words, note]], open, off, up, tip }.
 * The press is `drop`, a row of the list `pick`; both name the list by data-drop.
 */
export function pickHtml(o) {
  const cur = o.opts.find((x) => x[0] === o.on) || o.opts[0], id = ' data-drop="' + o.id + '"';
  return '<span class="tr-pick' + (o.up ? ' is-up' : '') + '"><button type="button" class="hh-tool tr-drop" data-hs-act="drop"' + id + ' aria-haspopup="listbox" aria-expanded="' + !!o.open + '" aria-label="' + esc(o.label + ', ' + cur[1]) + '"' + (o.off ? ' disabled' : '') + '>' + esc(cur[1]) + '</button>'
    + (o.open ? '<span class="tr-list ik-panel" role="listbox" aria-label="' + esc(o.label) + '">' + o.opts.map(([v, words, note]) => '<button type="button" class="tr-opt" role="option" data-hs-act="pick"' + id + ' data-v="' + (v === null ? '' : v) + '" aria-selected="' + (v === o.on) + '"><span>' + esc(words) + '</span>'
      + (note ? '<small>' + esc(note) + '</small>' : '') + '</button>').join('') + '</span>' : '') + '</span>';
}
