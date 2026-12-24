// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/settings-discord.js — SHOW IN DISCORD AND THE LINKED ACCOUNT, for both Settings windows.
//
// The two picks are the server's (its `presence` section: `discord`, `discord_linked`; 2240-discord-bot.sql, 2242-discord-link.sql) and move only
// with its answer. A linking code is held by the opening of the window alone (`v.code`) and gone with the page.
//   v              what an open window keeps: { busy, said: { discord }, code }
//   actDiscord     the switch; pressDiscord the linked account's press: a code, or the end of the link
//   The classic window's part (./settings.js): linkHtml, the button and what stands under its row; patchLink. The new one's is settings-iron/discord.js.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/setwin.js';
import { discordLinked } from '../../data/social-settings.js';
import { endDiscordLink, newDiscordCode, setDiscordShown } from '../../social/friend-link.js';
import { attr, prop, text } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { refusalWords } from '../intent-words.js';

export const linked = (ctx) => discordLinked(ctx) === true;
export const linkWord = (ctx) => t(linked(ctx) ? 'setwin.row_dlink_end' : 'setwin.row_dlink_go');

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

/* ── the classic window's row ── */
const KEPT = new WeakMap();
/** What this opening of the classic window keeps. */
export function keptOf(root) { if (!KEPT.has(root)) KEPT.set(root, { busy: '', said: {}, code: '' }); return KEPT.get(root); }

export const linkHtml = () => ({
  press: '<button type="button" class="hh-tool is-link" data-hs-act="discord" data-sid="social.link"></button>',
  under: '<div class="st-code" hidden><div class="st-line"><span class="st-label">' + t('setwin.row_dcode') + '</span><b class="ph-mask" data-code></b></div><p class="st-help">' + t('setwin.row_dcode_h') + '</p></div>'
    + '<p class="hs-note" data-said="discord" role="status"></p>',
});

export function patchLink(root, ctx) {
  const v = keptOf(root), press = root.querySelector('[data-hs-act="discord"]'), code = !linked(ctx) && v.code;
  text(press, linkWord(ctx));
  for (const b of [press, root.querySelector('[data-sid="social.discord"]')]) prop(b, 'disabled', v.busy === 'discord');
  attr(root.querySelector('.st-code'), 'hidden', !code);
  text(root.querySelector('[data-code]'), code || '');
  text(root.querySelector('[data-said="discord"]'), v.said.discord || '');
}
