// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-iron/discord.js — THE GAME'S DISCORD SERVER AND THIS ACCOUNT (?ui=iron): Show in Discord, and the linked account.
//
// Both are the server's (its `presence` section: `discord`, `discord_linked`; 2240-discord-bot.sql, 2242-discord-link.sql) and move only with its
// answer, as ./privacy.js. Get Linking Code shows a one-time code to type after /link in the Discord server; it is held by this opening of the
// window alone and gone with the page. The section stands only where the server knows it.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/setwin.js';
import { ROWS } from '../../../data/settings-iron.js';
import { endDiscordLink, newDiscordCode, setDiscordShown } from '../../../social/friend-link.js';
import { IK } from '../../../render/iron-kit.js';
import { prop, text } from '../../../render/paint.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { t } from '../../../render/player-text.js';
import { refusalWords } from '../../intent-words.js';
import { lineHtml, rowHtml } from './control.js';

const linked = (ctx) => ROWS['social.link'].shown(ctx) === true;

export const discordHtml = (ctx, v) => rowHtml(ROWS['social.discord'], { told: true })
  + rowHtml(ROWS['social.link'], { told: true, press: IK.btn(t(linked(ctx) ? 'setwin.row_dlink_end' : 'setwin.row_dlink_go'), { act: 'discord', attrs: { 'data-sid': 'social.link' } }) })
  + (v.code && !linked(ctx) ? lineHtml(t('setwin.row_dcode'), t('setwin.row_dcode_h'), '<b class="si-code ph-mask">' + esc(v.code) + '</b>', { told: true }) : '')
  + '<p class="si-said" data-said="discord" role="status"></p>';

/** What the section is drawn from: it is built again when the link or the code changes. */
export const discordSig = (ctx, v) => (linked(ctx) ? 'linked' : v.code || '');

export function patchDiscord(page, ctx, v) {
  for (const id of ['social.discord', 'social.link']) { const b = page.querySelector('[data-sid="' + id + '"]'); if (b) prop(b, 'disabled', v.busy === 'discord'); }
  const said = page.querySelector('[data-said="discord"]');
  if (said) text(said, v.said.discord || '');
}

function send(v, ask, repaint, took) {
  if (v.busy) return true;
  v.busy = 'discord'; v.said.discord = '';
  ask().then((a) => { v.busy = ''; v.said.discord = a.ok ? '' : refusalWords(a.error, a.verb); if (a.ok && took) took(a); repaint(); });
  return true;
}

/** Show in Discord, when `r` is that switch. */
export const actDiscord = (ctx, v, r, on, repaint) => r.id === 'social.discord' && send(v, () => setDiscordShown(ctx.account, ctx.character, on), repaint);

/** The linked account's press: a code, or the end of the link. */
export const pressDiscord = (ctx, v, repaint) => (linked(ctx) ? send(v, () => endDiscordLink(ctx.account, ctx.character), repaint, () => { v.code = ''; })
  : send(v, () => newDiscordCode(ctx.account, ctx.character), repaint, (a) => { v.code = a.code; }));
