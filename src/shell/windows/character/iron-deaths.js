// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/character/iron-deaths.js — THE NEW CHARACTER SCREEN'S DEATHS (?ui=iron): the server's death log, newest first: what killed
// the hero, where, when and the Level XP it took; a row opens on the rest (each skill's XP, the Level lost, what the Blessings kept).
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/character.js';
import { IK } from '../../../render/iron-kit.js';
import { deathLogOf } from '../../../session/character-sections.js';
import { huntName } from '../../../session/party-sections.js';
import { serverNowOf } from '../../faction-words.js';
import { monsterName, skillName } from '../../widgets/bits.js';
import { localWhen, whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { draw } from './iron-parts.js';

export const deathsTabHtml = () => '<div class="ic-deaths"></div>';

const total = (m) => Object.values(m || {}).reduce((a, b) => a + b, 0);

function openHtml(r) {
  const out = [IK.row(t('character.xp_lost'), whole(r.xpLost.level || 0), { tone: r.xpLost.level ? 'loss' : '' })];
  if (r.levelFrom !== null && r.levelTo !== null && r.levelFrom !== r.levelTo) out.push(IK.row(t('character.level_change'), t('character.level_from', { from: whole(r.levelFrom), to: whole(r.levelTo) }), { tone: 'loss' }));
  /* undefined: a row from before the server said whether a Blessing stood */
  if (r.saved !== undefined) out.push(IK.row(t('character.blessing'), r.saved === null ? t('character.blessing_none') : t('character.blessing_used', { count: r.blessings || 1 })));
  if (total(r.saved) > 0) out.push(IK.row(t('character.xp_saved'), whole(total(r.saved)), { tone: 'gain' }));
  for (const [k, n] of Object.entries(r.xpLost)) if (k !== 'level') out.push(IK.row(t('character.skill_lost', { skill: skillName(k) }), whole(n), { tone: 'loss' }));
  return '<div class="ic-death-more">' + out.join('') + '</div>';
}

export function patchDeathsTab(root, ctx, sc) {
  const log = deathLogOf(ctx.character), now = serverNowOf(ctx.character);
  draw(root.querySelector('.ic-deaths'), !log ? '' : !log.length ? '<p class="ic-mut">' + esc(t('character.no_deaths')) + '</p>'
    : '<div class="ic-death-head"><small>' + esc(t('character.killed_by')) + '</small><small>' + esc(t('character.location')) + '</small><small>' + esc(t('character.date')) + '</small><small>' + esc(t('character.xp_lost')) + '</small><i></i></div>'
      + log.map((r) => {
        const open = sc.openDeath === r.id, lost = /** @type {{ level?: number }} */ (r.xpLost).level || 0;
        return IK.panel('<button type="button" class="ic-death" data-hs-act="dl-open" data-event="' + r.id + '" aria-expanded="' + open + '"><b>' + esc(r.monster ? monsterName(r.monster) : t('character.unknown')) + '</b><span>' + esc(r.hunt ? huntName(r.hunt) : '') + '</span><span>'
          + esc(localWhen(r.atMs, now)) + '</span><b>' + whole(lost) + '</b><i aria-hidden="true">' + (open ? '−' : '+') + '</i></button>' + (open ? openHtml(r) : ''), { sel: open });
      }).join(''));
}
