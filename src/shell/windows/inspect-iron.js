// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/inspect-iron.js — CHARACTER PROFILE (?ui=iron; the owner's approved profile, 2026-12-22): a player's hero in the hearth's niche,
// their other heroes under it, who they are, their combat numbers and what they wear.
//
// ./inspect.js fetches this body the first time the window is drawn under the new interface and hands it every patch and press. The numbers and the
// gear are hr_inspect's (src/social/inspect.js). Its answer never names a player's other heroes: the sockets show this account's own, or a friend's
// as the friends list holds them (src/social/friends.js). What the server does not say is left out.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/crew.js';
import { IK } from '../../render/iron-kit.js';
import { whole } from '../../render/format.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { EQUIP_SLOT_META } from '../../data/gathering.js';
import { dyeKeyOf } from '../../data/outfits.js';
import { say } from '../../data/lang.js';
import { FINDERS_TITLE } from '../../data/titles.js';
import { nameOf } from '../../session/item-sections.js';
import { levelOf } from '../../session/character-sections.js';
import { roleIdOf } from '../../session/party-sections.js';
import { refusalWords } from '../intent-words.js';
import { itemIconHtml, itemName, skillName } from '../widgets/bits.js';
import { standingOf } from '../item-standing.js';
import { pieceName } from '../piece-words.js';
import { markPlayer } from '../context-menu.js';
import { gem } from './character/iron-parts.js';
import { askHeroes, heroesOf } from '../../social/friend-more.js';
import { placeOf } from './inspect.js';
import { lookOf } from './social-iron/figures.js';
import { cardsOf, draw, heroesHtml, hoverAct, roleName, settle, standHtml } from './social-iron/parts.js';

const SKELETON = '<div class="is-iron so so-profile"><div class="so-pf"><div class="so-pf-a"></div><div class="so-pf-b"></div><div class="so-pf-c"></div></div><div class="so-foot"></div></div>';

/** Whose profile it is: { mine, player, clan, heroes }: this account, a friend, or a player known by this answer alone. */
function whoOf(ctx, v) {
  const social = ctx.account.social, mine = social.isSelf(v), f = mine ? null : social.friends.friends().find((x) => x.id === v.id) || null;
  const own = mine && typeof ctx.account.characters === 'function' ? ctx.account.characters().map((o) => ({ slot: o.slot, name: nameOf(o) || '', level: (levelOf(o) || { level: null }).level, role: roleIdOf(o), look: lookOf(o) })) : null;
  return { mine, player: mine ? t('crew.you') : v.player || (f ? f.name : null), clan: v.clan !== undefined ? v.clan : f ? f.clan : undefined, heroes: own || (f && heroesOf(ctx.account, f.id)) || [] };
}

function gearHtml(ctx, g) {
  const of = g.piece || g.item, std = standingOf(of), slot = EQUIP_SLOT_META[g.slot];
  return '<div class="so-gear" data-hs-act="item" data-slot="' + esc(g.slot) + '" data-item="' + esc(g.item) + '" tabindex="0"><span class="ik-sock is-eq' + gem(g.piece, g.item) + '">' + itemIconHtml(ctx.glyphs, of) + '</span>'
    + '<span><small>' + esc(slot ? slot.label : g.slot) + '</small><b' + (std ? ' class="is-' + std + '"' : '') + '>' + esc(g.piece ? pieceName(g.piece) : itemName(g.item)) + '</b></span></div>';
}

/* THE KEY WITH NO PLAYER PICKED SHOWS YOUR OWN PROFILE, as others see it (hunting review H107: it opened an empty window). Asked once an opening. */
function askOwn(ctx, root) {
  const id = ctx.account.userId;
  if (!id || root.hasAttribute('data-own')) return false;
  root.setAttribute('data-own', '');
  ctx.account.social.inspect({ kind: 'player', id, name: nameOf(ctx.character) || '', slot: ctx.character.slot });
  return true;
}

/** Draw the profile into its host (`v`: the hero the server answered, one asked for, or null). A hero who hides answers a stranger like one who is
    gone (hr_inspect): one line for both, and never which. */
export function patchIron(root, ctx, v) {
  if (!root.querySelector('.so-pf')) root.innerHTML = SKELETON;
  if (!v && askOwn(ctx, root)) return;
  const $ = (q) => root.querySelector(q), card = cardsOf(root), ready = !!(v && v.gear), who = ready ? whoOf(ctx, v) : null, friends = ctx.account.social.friends;
  if (who && !who.mine && friends.isFriend(v.id)) askHeroes(ctx.account, v.id, ctx.now(), () => ctx.refresh('inspect'));
  const look = ready && v.look ? { sprite: v.look.sprite, dye: v.look.colors ? dyeKeyOf(v.look.colors) : null } : null, on = who ? who.heroes.find((h) => h.slot === v.slot) || null : null;
  draw($('.so-pf-a'), standHtml(look, { name: v ? v.name || t('panes.a_player') : '', title: ready && v.title ? v.title : '', dim: !look }) + (who && who.heroes.length > 1 ? heroesHtml(who.heroes, on, card) : ''));
  const says = !v ? t('heroes.inspect_none') : v.pending ? t('heroes.inspect_looking') : v.error ? refusalWords(v.error === 'no_character' ? 'unavailable' : v.error, 'inspect') : '';
  draw($('.so-pf-b'), says ? '<p class="so-none">' + esc(says) + '</p>' : (v.found ? IK.row(t('heroes.inspect_found'), t('heroes.inspect_found_n', { n: v.found }), { tone: 'gold' }) + IK.row(t('heroes.inspect_won'), say(FINDERS_TITLE), { tone: 'gold' }) : '') + IK.sec(t('crew.character')) + (who.player ? IK.row(t('crew.player'), who.player) : '') + (who.clan === undefined ? '' : IK.row(t('crew.clan'), who.clan ? who.clan.name : t('crew.no_clan')))
    + (v.level === null ? '' : IK.row(t('crew.level'), whole(v.level))) + (v.role ? IK.row(t('crew.role'), roleName(v.role)) : '')
    + IK.sec(t('crew.combat')) + [[t('crew.hp'), v.stats.hp], [t('crew.mp'), v.stats.mana]].concat(v.skills.map((s) => [skillName(s.id), s.level])).filter((r) => r[1] !== null).map(([k, n]) => IK.row(k, whole(n))).join(''));
  const gear = ready ? v.gear.slice().sort((a, b) => placeOf(a) - placeOf(b)) : [];
  draw($('.so-pf-c'), !ready ? '' : IK.sec(t('crew.equipment')) + (gear.length ? '<div class="so-gears">' + gear.map((g) => gearHtml(ctx, g)).join('') + '</div>' : '<p class="so-none">' + esc(t('crew.none_worn')) + '</p>'));
  draw($('.so-foot'), '<span class="so-gap"></span>' + (ready && !who.mine ? IK.btn(t('crew.actions'), { act: 'more', attrs: { 'aria-haspopup': 'menu', 'aria-label': t('heroes.inspect_actions_aria', { name: v.name }) } }) : ''));
  markPlayer($('.so-pf-a'), ready ? { kind: 'player', id: v.id, name: v.name, slot: v.slot } : null);
  settle(root, ctx, null);
}

/** The window's own presses: another of the player's heroes. The gear's tips and Actions are ./inspect.js's. */
export function actIron(ctx, root, v, action, ev, el) {
  if (action === 'item' || action === 'more') return false;
  if (hoverAct(ctx, root, ev, el)) return true;
  if (action !== 'so-hero' || ev.type !== 'click' || !v || !v.gear) return false;
  const slot = Number(el.getAttribute('data-slot')), h = whoOf(ctx, v).heroes.find((x) => x.slot === slot);
  if (h && slot !== v.slot) ctx.account.social.inspect({ kind: 'player', id: v.id, name: h.name, slot });
  return true;
}
