// ════════════════════════════════════════════════════════════════════════
// src/shell/clan-boss-news.js — THE CLAN'S FIGHT, SAID WHERE A MEMBER LOOKS (played as a clan of four, 2026-12-31: a member learned of the fight from one
// line of Clan chat alone, and in the room nothing said the clan's boss was losing Health).
//
//   clanBossNews(cs, told)   one line for the alerts, or null: he was called and this account has not fought, an attack is Broken, he fell, the Spoils are
//                            open to claim, a piece won. The newest standing alone, each told once an account. Pure
//   clanFightLeft(cs, h)     his shared Health as the hunt bar says it while `h` is the fight's room: "87%", or Defeated. '' anywhere else. Pure
//   spoilsToClaim(cs)        may this account claim a piece now and has not chosen? The ready mark's (ready-marks.js). Pure
//
// Every fact is the server's `clan_boss` section (session/clan-boss.js). Nothing here gates or spends.
// ════════════════════════════════════════════════════════════════════════
import { clanBossOf } from '../session/clan-boss.js';
import { levelOf } from '../session/character-sections.js';
import { serverNowOf } from '../session/hunt-sections.js';
import { CLAN_BOSS } from '../data/clan-boss.js';
import { FOE_ATTACK_SPELLS } from '../data/foe-attacks.js';
import { pct, whole } from '../render/format.js';
import { itemName } from './widgets/bits.js';
import { t } from '../render/player-text.js';

const nowOf = (cs) => { const n = serverNowOf(cs); return Number.isFinite(n) ? n : NaN; };

export function spoilsToClaim(cs) {
  const b = clanBossOf(cs), f = b && b.fight, me = b && b.mine;
  return !!f && !!me && !f.closed && f.claimsMs !== null && f.claimsMs > nowOf(cs) && me.mayClaim && !me.passed && me.piece === null && f.spoils.length > 0;
}

export function clanBossNews(cs, told) {
  const b = clanBossOf(cs), f = b && b.fight;
  if (!f || !f.id) return null;
  const line = (what, text, also = []) => ({ id: 'clanboss:' + f.id + ':' + what, also: also.map((w) => 'clanboss:' + f.id + ':' + w), kind: 'clanboss', session: null, text });
  const broken = b.mine ? f.attacks.filter((a) => a.by).map((a) => a.id) : [], said = (id) => (FOE_ATTACK_SPELLS[id] || { n: id }).n;
  const now = nowOf(cs), lv = levelOf(cs);
  const me = f.members.find((m) => m.me), won = me && b.mine ? f.spoils.find((s) => s.winner === me.name) : null;
  const all = [
    won ? line('won', won.roll ? t('shell.clan_boss_won_roll', { item: itemName(won.base), n: whole(won.roll) }) : t('shell.clan_boss_won', { item: itemName(won.base) }), ['fell', 'spoils']) : null,
    spoilsToClaim(cs) ? line('spoils', t('shell.clan_boss_spoils'), ['fell']) : null,
    b.mine && f.fellMs !== null && !f.closed && f.claimsMs === null ? line('fell', t('shell.clan_boss_fell')) : null,
    ...(f.live ? broken.map((id) => line(id, t('shell.clan_boss_broken', { attack: said(id) }))) : []),
    f.live && !b.mine && f.joinMs !== null && f.joinMs > now && lv && lv.level >= b.minLevel ? line('called', t('shell.clan_boss_called')) : null,
  ];
  return all.find((x) => x && !told(x.id)) || null;
}

export function clanFightLeft(cs, h) {
  if (!h || h.ended || h.huntId !== CLAN_BOSS.hunt) return '';
  const b = clanBossOf(cs), f = b && b.fight;
  if (!f) return '';
  /* never 0% while he stands, and never 100% once he is hurt */
  return f.fellMs !== null ? t('shell.clan_boss_defeated') : pct(f.size ? Math.min(f.left < f.size ? 0.99 : 1, Math.max(0.01, f.left / f.size)) : 1);
}
