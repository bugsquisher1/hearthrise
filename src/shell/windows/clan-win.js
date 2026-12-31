// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/clan-win.js — THE CLAN BROUGHT HIM DOWN (?ui=iron): the Clan Boss's fall on the boss's own banner (../../styles/boss-card.css), for every
// member whose party fought him, in the fight or in town. The fall was one line beside the fight (played as a clan of four, 2026-12-31).
//
//   winOf(cs)          { rows: [[name, share, me]], opens } the members by what they dealt, the player's own always among them, and when claims open; null with no fall. Pure
//   createClanWin(o)   tick(ctx): the card stands once the alert of his fall is in the alert centre (../clan-boss-news.js says it once an account), in its place, and
//                      closes by itself after STAYS_MS on screen, waiting while the pointer is on it or a window is open. Its press opens the Clan Boss tab
//
// Nothing here gates, spends or grants. The door is ../boss-moment.js.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/clanboss.js';
import { CLAN_BOSS } from '../../data/clan-boss.js';
import { headPathFor } from '../../data/monster-art.js';
import { SOUND_CUE } from '../../data/sound-switches.js';
import { clanBossOf } from '../../session/clan-boss.js';
import { serverNowOf } from '../../session/hunt-sections.js';
import { element, markup } from '../../render/paint.js';
import { IK } from '../../render/iron-kit.js';
import { pct, timeLeft } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { glyphSvg } from '../launcher.js';
import { monsterName } from '../widgets/bits.js';
import { raiseCard } from './boss-card.js';

export const SHOWN = 5, STAYS_MS = 20000;

export function winOf(cs) {
  const b = clanBossOf(cs), f = b && b.fight;
  if (!f || f.fellMs === null || !f.size) return null;
  const all = f.members.filter((m) => m.points > 0).sort((x, y) => y.points - x.points), sum = all.reduce((n, m) => n + m.points, 0), top = all.slice(0, SHOWN), me = all.find((m) => m.me);
  if (me && !top.includes(me)) top[SHOWN - 1] = me;
  const now = serverNowOf(cs);
  return { rows: top.map((m) => [m.name, pct(Math.max(0.01, m.points / sum)), m.me]), opens: f.claimsFromMs !== null && f.claimsFromMs > now ? timeLeft(f.claimsFromMs - now) : '' };
}

const buildWin = (ctx) => element(ctx.doc, '<section class="bc is-clan" role="status"><header><span class="bc-face"><img alt="" draggable="false" src="' + esc(headPathFor(CLAN_BOSS.of) || '') + '"></span><h3>' + esc(monsterName(CLAN_BOSS.of)) + '</h3></header>'
  + '<div class="bc-body ik-panel"><button type="button" class="hs-close" data-cw="close" aria-label="' + t('controls.close') + '">' + glyphSvg(ctx.glyphs, 'uiClose') + '</button><p class="bc-fell">' + t('clanboss.defeated') + '</p>'
  + IK.sec(t('clanboss.damage')) + '<dl></dl><button type="button" class="hh-tool is-primary bc-next" data-cw="open">' + t('hud.clan_boss_open') + '</button><div class="bc-time" aria-hidden="true"><i></i></div></div></section>');
const row = ([label, value, me]) => '<div' + (me ? ' class="is-me"' : '') + '><dt>' + esc(label) + '</dt><dd><b>' + esc(value) + '</b></dd></div>';

/* a window over the World; one kept at its home beside it (Chat) hides nothing */
const covered = (doc) => [...doc.querySelectorAll('.hs-win:not(.is-home):not(.is-leaving)')].some((w) => w.getClientRects().length > 0);

/** @param {{ host: HTMLElement }} o */
export function createClanWin({ host }) {
  let el = null, up = null, shown = 0, last = 0;
  const close = () => { up = null; if (el) { el.remove(); el = null; } };
  return {
    tick(ctx, said) {
      const cs = ctx.character, win = cs ? winOf(cs) : null;
      if (!up && said && win && !covered(ctx.doc)) {
        up = said.id; shown = 0; last = performance.now();
        ctx.alerts.dismiss(said.key);
        el = buildWin(ctx); host.appendChild(el);
        el.addEventListener('click', (e) => { const act = e.target.closest('[data-cw]')?.getAttribute('data-cw'); if (!act) return; e.stopPropagation(); close(); if (act === 'open') ctx.wm.openTab('clan', 'boss'); });
        el.classList.toggle('is-out', !!ctx.doc.querySelector('.hs-boss:not([hidden])')); raiseCard(el);
        globalThis.dispatchEvent?.(new CustomEvent(SOUND_CUE, { detail: { find: 'victory' } }));
      }
      if (!up) return;
      if (!win) { close(); return; }
      markup(el.querySelector('dl'), win.rows.map(row).join('') + (win.opens ? row([t('clanboss.claims_open'), win.opens]) : ''));
      const at = performance.now();
      if (!ctx.doc.hidden && !el.matches(':hover') && !covered(ctx.doc)) shown += Math.min(1000, at - last);
      last = at;
      el.querySelector('.bc-time > i').style.width = Math.round((1 - Math.min(1, shown / STAYS_MS)) * 1000) / 10 + '%';
      if (shown >= STAYS_MS) close();
    },
  };
}
