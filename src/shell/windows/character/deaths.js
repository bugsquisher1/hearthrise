// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/deaths.js — THE DEATHS TAB: EVERY DEATH THE SERVER KEPT.
//
// The server's death log (the `death_log` section, newest first): when, where,
// what killed the hero and the XP the death cost, as the settle priced it. A
// death ends its hunt and sends the hero back to town (CORE_MODEL.md §4). A row
// opens to the cost by Level and skill. Each row carries the death's server
// event id (data-event) for the death explanation (src/hunt-view/death-explain.js).
// Nothing here is the client's: no death is counted or priced in the browser.
// ════════════════════════════════════════════════════════════════════════
import { SKILLS_DEF } from '../../../data/skills.js';
import { deathLogOf } from '../../../session/character-sections.js';
import { huntName } from '../../../session/party-sections.js';
import { rows, text, cls, attr, element } from '../../../render/paint.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { slainBy } from '../../widgets/bits.js';
import { deathXp, anySkill } from '../../../hunt-view/death-explain.js';
import { t } from '../../../render/player-text.js';
import { whenLocale } from '../../../data/lang.js';
import '../../../data/text/late/sheet.js';

/** Where a death happened, by the place's own name: a called room, a hall and every other hunt no list shows among them (QA pass 11 B: "Died in
    millrace_sewer_called"). Pure. */
export const whereWords = (row) => (row.hunt ? t('sheet.died_in', { hunt: huntName(row.hunt) }) : '');

/** When, in plain words: "12 minutes ago", "3 hours ago", else the date. */
function whenWords(atMs, nowMs) {
  const m = Math.max(0, Math.floor((nowMs - atMs) / 60000));
  if (m < 1) return t('sheet.just_now');
  if (m < 60) return t('sheet.minutes_ago', { count: m, m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('sheet.hours_ago', { count: h, h });
  return new Date(atMs).toLocaleDateString(whenLocale(), { day: 'numeric', month: 'short' });
}

/** What a death cost, in the one unit every screen says (QA pass 11 F8: this tab's 281,201 was the Level XP and the skills' added up, beside 270,536
    Level XP everywhere else): its Level XP ("+ skill XP" when it took any), the skills listed once the row is open; the server's total only where its row names no Level. Pure. */
export function lostWords(r) {
  if (r.xp === null) return '';
  const level = r.xpLost && Number.isSafeInteger(r.xpLost.level) ? r.xpLost.level : 0;
  return level > 0 ? t('death.lost_level', { xp: deathXp(level, anySkill(r.xpLost)) }) : r.xp > 0 ? t('death.lost_skills', { xp: whole(r.xp) }) : t('death.lost_nothing');
}

/** The Deaths tab's skeleton. */
export function deathsHtml() {
  return '<section class="hw-cs-deaths"><ul class="hw-dl-list"></ul>'
    + '<p class="hh-empty hw-dl-none">' + t('sheet.no_deaths_on_record') + '</p></section>';
}

/** Patch the Deaths tab. */
export function patchDeaths(body, ctx, sc) {
  const root = body.querySelector('.hw-cs-deaths');
  const log = deathLogOf(ctx.character);
  const now = Date.now();
  rows(root.querySelector('.hw-dl-list'), log || [], {
    key: (r) => String(r.id),
    build: (r) => element(ctx.doc, '<li class="hw-dl-row"><button type="button" class="hw-dl-head" data-hs-act="dl-open" data-event="' + r.id + '" aria-expanded="false">'
      + '<b class="hw-dl-by"></b><span class="hw-dl-where"></span><span class="hw-dl-when"></span><span class="hw-dl-xp"></span></button>'
      + '<p class="hw-dl-more"></p></li>'),
    patch: (li, r) => {
      const open = sc.openDeath === r.id;
      text(li.querySelector('.hw-dl-by'), r.monster ? slainBy(r.monster, 'sheet.killed_by') : t('sheet.died'));
      text(li.querySelector('.hw-dl-where'), whereWords(r));
      text(li.querySelector('.hw-dl-when'), whenWords(r.atMs, now));
      text(li.querySelector('.hw-dl-xp'), lostWords(r));
      attr(li.querySelector('.hw-dl-head'), 'aria-expanded', String(open));
      const lost = Object.entries(r.xpLost).map(([k, n]) => t('shell.n_skill_xp', { n: whole(n), skill: k === 'level' ? t('sheet.level') : (SKILLS_DEF[k] && SKILLS_DEF[k].name) || k }));
      text(li.querySelector('.hw-dl-more'), open ? (lost.length ? t('sheet.dying_cost', { x: lost.join(', ') }) : t('sheet.no_xp_lost')) + ' ' + new Date(r.atMs).toLocaleString(whenLocale()) : '');
      cls(li, 'is-open', open);
    },
  });
  cls(root.querySelector('.hw-dl-none'), 'is-on', !!log && !log.length);
}

/** One gesture on the Deaths tab; true when it was the tab's. */
export function actDeaths(sc, action, ev, el, repaint) {
  if (action !== 'dl-open' || ev.type !== 'click') return false;
  const id = Number(el.getAttribute('data-event'));
  sc.openDeath = sc.openDeath === id ? null : id;
  repaint();
  return true;
}
