// src/shell/skill-bar.js - ONE SKILL'S PROGRESS BAR: the ledgers' (src/shell/windows/skills.js) and the hunt analyzer's (widgets/analyzer.js).
// Its own file so that the town, which draws the analyzer, does not load the ledgers and the catalogue walk behind their unlock lines
// (tools/build-site.mjs SITE-10): those come with the first window that shows a ledger.
import { text, cls, style, attr } from '../render/paint.js';
import { whole } from '../render/format.js';
import { escapeHtml as esc } from '../utils/dom.js';
import { t } from '../render/player-text.js';

/* Is this the skill's last level? The server says so: no XP across it (need 0, a capped skill at 99). */
const mastered = (r) => r.need === 0;

/** Progress inside the server's level, 0..1: its XP into the level plus `extra`, over the XP across it. */
const levelProgress = (r, extra) => (mastered(r) ? 1 : Math.max(0, Math.min(1, (r.into + extra) / r.need)));

const pct = (f) => (Math.round(f * 1000) / 10) + '%';

/** The bar's markup: the server's fill and, after it, a pending segment (the hunt analyzer's, widgets/analyzer.js). */
export function skillBarHtml(label) {
  return '<span class="hw-skill-bar" role="meter" aria-label="' + t('panes.progress', { label: esc(label) }) + '" aria-valuemin="0" aria-valuemax="100">'
    + '<i class="hw-skill-fill"></i><i class="hw-skill-ahead"></i></span>';
}

/**
 * One skill's progress inside `el` (its .hw-skill-bar and .hw-skill-xp) from the server's { level, into, need }
 * (skillLevelsOf), plus a pending `ahead` (0 for every ledger): a segment after the fill and the "XP to" words counting
 * down, marked `is-ahead`. The level is the server's: the segment stops at it.
 */
export function patchSkillProgress(el, r, ahead) {
  const a = mastered(r) ? 0 : Math.max(0, Number(ahead) || 0);
  const f = levelProgress(r, 0);
  const g = a ? levelProgress(r, a) : f;
  style(el.querySelector('.hw-skill-fill'), 'width', pct(f));
  const seg = el.querySelector('.hw-skill-ahead');
  style(seg, 'left', pct(f));
  style(seg, 'width', pct(g - f));
  attr(el.querySelector('.hw-skill-bar'), 'aria-valuenow', Math.round(f * 100));
  const xp = el.querySelector('.hw-skill-xp');
  text(xp, mastered(r) ? t('panes.mastered') : t('panes.xp_to', { x: whole(Math.max(0, r.need - r.into - a)), level: r.level + 1 }));
  cls(xp, 'is-ahead', a > 0);
}
