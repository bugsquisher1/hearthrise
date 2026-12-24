// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inventory/scroll.js — THE SCROLL OF WRONGFUL DEATH, OPENED (2380-death-scrolls.sql). ./scroll-door.js loads it on the first press.
//
//     [scroll]  Scroll of Wrongful Death
//               "The Hearth has reviewed the matter ..."
//     Slain By         Wolf                       one block a scroll
//     Location         Mosslight Glade
//     Date             Today, 2:31 PM
//     Level XP         +12,480
//     Level            24 → 25                    only when it changes
//     Melee XP         +310
//     Blessing         Restored                   or Kept in Scroll, while the hero holds one: the scroll stays with it for a later press
//                                 [Use Scroll]
// Every number is the server's record of that death. The Level is what the server's own XP count will read with it. Use Scroll is off while the hero
// hunts, as the server refuses it then; what the hero has changes only from the answer.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/notices.js';
import { markup } from '../../../render/paint.js';
import { IK } from '../../../render/iron-kit.js';
import { localWhen, whole } from '../../../render/format.js';
import { t } from '../../../render/player-text.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { charLevelFromXp } from '../../../core/xp.js';
import { levelOf } from '../../../session/character-sections.js';
import { blessingsOf } from '../../../session/item-sections.js';
import { heroScrollsOf } from '../../../session/scroll-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { huntName } from '../../../session/party-sections.js';
import { monsterName, skillName } from '../../widgets/bits.js';
import { busyWords } from '../../training-words.js';
import { SCROLL_ART } from './scroll-door.js';

export const scrollPanelBody = () => '<div class="ds"><div class="ds-head"><img src="' + SCROLL_ART + '" alt="" width="64" height="64" draggable="false"><div><h4 class="ds-name">' + esc(t('bag.scroll')) + '</h4><p class="ds-lore">'
  + esc(t('notices.sc_lore')) + '</p></div></div><ul class="ds-list"></ul></div>';

/** What one scroll gives back, as [label, value, options] rows: `level` the server's { xp, level }, `blessed` whether the hero holds a Blessing now. Pure. */
export function givesBack(s, level, blessed) {
  const out = [], own = s.xp.level || 0, to = own && level ? charLevelFromXp(level.xp + own) : 0;
  if (own) out.push([t('notices.sc_level_xp'), '+' + whole(own), { tone: 'gain' }]);
  if (to && to > level.level) out.push([t('notices.sc_level'), whole(level.level) + ' → ' + whole(to), { tone: 'gain' }]);
  for (const [k, n] of Object.entries(s.xp)) if (k !== 'level') out.push([t('notices.sc_skill_xp', { skill: skillName(k) }), '+' + whole(n), { tone: 'gain' }]);
  if (s.blessing) out.push([t('notices.sc_blessing'), t(blessed ? 'notices.sc_kept' : 'notices.sc_restored'), blessed ? {} : { tone: 'gain' }]);
  return out;
}

const holdsBlessing = (cs) => { const b = blessingsOf(cs); return !!b && b.tiers.some((x) => x.held); };
/* what holds Use Scroll back: a hunt, or a Blessing on a hero whose scroll has only its own left to give */
export const whyNot = (st, s, out, blessed) => (out ? busyWords(st.cs, t('notices.sc_town')) : blessed && s.blessing && !Object.keys(s.xp).length ? t('notices.sc_blessed') : '');

export function patchScrollPanel(host, st, list) {
  const h = huntOf(st.cs), out = !!h && !h.ended, blessed = holdsBlessing(st.cs), level = levelOf(st.cs), now = Date.now();
  if (Number(host.getAttribute('data-n')) !== list.length) { host.setAttribute('data-n', String(list.length)); host.parentElement.scrollTop = 0; }
  markup(host.querySelector('.ds-list'), list.map((s) => { const why = whyNot(st, s, out, blessed); return '<li class="ds-one"><div class="ds-facts">'
    + (s.monster ? IK.row(t('notices.sc_slain'), monsterName(s.monster)) : '') + (s.hunt ? IK.row(t('notices.sc_where'), huntName(s.hunt)) : '') + IK.row(t('notices.sc_when'), localWhen(s.diedMs, now)) + '</div><div class="ds-gives">'
    + givesBack(s, level, blessed).map((r) => IK.row(...r)).join('') + '</div><div class="ds-do">' + (why ? '<span class="ds-why">' + esc(why) + '</span>' : '')
    + IK.btn(t('notices.sc_use'), { act: 'scroll-use', primary: true, off: !!why || st.sc.pending, attrs: { 'data-id': s.id } }) + '</div></li>'; }).join(''));
}

export function actScrollPanel(st, action, el, send) {
  const id = Number(el.getAttribute('data-id')), s = action === 'scroll-use' ? st.cs && id : 0;
  const one = s ? heroScrollsOf(st.cs).find((x) => x.id === id) : null, kept = !!one && one.blessing && holdsBlessing(st.cs);
  if (one) send(() => st.cs.useScroll(id), t('notices.sc_using'), () => t(kept ? 'notices.sc_used_kept' : 'notices.sc_used'));
  return true;
}
