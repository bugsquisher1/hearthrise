// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-boss.js — A BOSS'S FRAME UNDER ?ui=iron (the approved Hunting HUD and early game prototypes: the target's frame with the
// boss's face, "Boss · Level", a red Health bar and its numbers). boss-bar.js decides who he is, his state, the named add and the countdown and
// fills the parts it shares with today's bar by the same classes (hs-boss-*); this file draws the frame and fills what only it has: the face, the
// Level, the numbers. It is the ordinary target's own frame (iron-target.js, `hi-target`), so a boss's first blow changes nothing on screen.
// HE FELL: the same frame, his face dimmed, Defeated where the Level stood, and the win and the drop in place of the empty bar once the server counts them.
// ════════════════════════════════════════════════════════════════════════
import { MONSTERS, monsterLevelOf } from '../../data/monsters.js';
import { headPathFor } from '../../data/monster-art.js';
import { attr, prop, text } from '../../render/paint.js';
import { whole } from '../../render/format.js';
import { t } from '../../render/player-text.js';

/** The Level a target's frame shows for the monster row `row`: "Level 10", a boss's "Boss · Level 25"; '' for a row without one. Pure. */
export function levelWords(row) {
  const n = monsterLevelOf(row);
  return n ? (row.boss ? t('widgets.boss_level', { n }) : t('hud.level') + ' ' + n) : '';
}

/** The frame's skeleton (built once); `under`: today's named add and countdown lines (boss-bar.js), the same under both. */
export function bossHtml(under) {
  return '<section class="hs-boss hi-target is-boss ik-panel" role="group" aria-label="' + t('widgets.the_boss') + '"><span class="hi-target-face"><img alt="" draggable="false"></span>'
    + '<div><p class="hi-target-line"><b class="hs-boss-name hi-target-name"></b><span class="hi-target-lv"></span></p>'
    + '<div class="hs-boss-track" role="meter" aria-label="' + t('widgets.health') + '" aria-valuemin="0"><i class="hs-boss-fill"></i><i class="hs-boss-mark is-adds"></i><i class="hs-boss-mark is-enrage"></i><em class="hs-boss-hp"></em></div>'
    + '<p class="hs-boss-says"><span class="hs-boss-series"></span><span class="hs-boss-state"></span></p>' + under + '</div></section>';
}

/** Fill what only this frame has, from boss-bar.js's `v`: { monster, hp, max, fell, wins }. */
export function patchBoss(el, v) {
  const img = el.querySelector('.hi-target-face > img'), src = headPathFor(v.monster) || '';
  if (img.getAttribute('src') !== src) attr(img, 'src', src);
  prop(img, 'hidden', !src);
  text(el.querySelector('.hi-target-lv'), v.fell ? t('widgets.boss_fell') : levelWords(MONSTERS[v.monster]));
  const bar = el.querySelector('.hs-boss-track'), known = !v.fell && Number.isFinite(v.hp) && v.max > 0;
  prop(bar, 'hidden', v.fell && v.wins !== null);
  text(bar.lastElementChild, known ? whole(v.hp) + ' / ' + whole(v.max) : '');
  attr(bar, 'aria-valuenow', known ? Math.round(v.hp) : v.fell ? 0 : null);
  attr(bar, 'aria-valuemax', known ? Math.round(v.max) : null);
}
