// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/discord.js — THE GAME'S DISCORD SERVER AND THIS ACCOUNT (?ui=iron): Show in Discord, and the linked account.
//
// How the two are read and sent is ../settings-discord.js, the classic window's too; this is how they are drawn. Get Linking Code shows a one-time
// code to type after /link in the Discord server. The section stands only where the server knows it.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { ROWS } from '../../../data/settings-iron.js';
import { IK } from '../../../render/iron-kit.js';
import { prop, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { linked, linkWord } from '../settings-discord.js';
import { lineHtml, rowHtml } from './control.js';

export const discordHtml = (ctx, v) => rowHtml(ROWS['social.discord'], { told: true })
  + rowHtml(ROWS['social.link'], { told: true, press: IK.btn(linkWord(ctx), { act: 'discord', attrs: { 'data-sid': 'social.link' } }) })
  + (v.code && !linked(ctx) ? lineHtml(t('setwin.row_dcode'), t('setwin.row_dcode_h'), '<b class="si-code ph-mask">' + esc(v.code) + '</b>', { told: true }) : '')
  + '<p class="si-said" data-said="discord" role="status"></p>';

/** What the section is drawn from: it is built again when the link or the code changes. */
export const discordSig = (ctx, v) => (linked(ctx) ? 'linked' : v.code || '');

export function patchDiscord(page, ctx, v) {
  for (const id of ['social.discord', 'social.link']) { const b = page.querySelector('[data-sid="' + id + '"]'); if (b) prop(b, 'disabled', v.busy === 'discord'); }
  const said = page.querySelector('[data-said="discord"]');
  if (said) text(said, v.said.discord || '');
}
