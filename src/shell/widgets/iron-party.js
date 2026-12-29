// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-party.js — THE PARTY'S CARDS UNDER ?ui=iron (the approved sixth-pass Hunting HUD, owner 2026-12-21): one plaque a
// seat, with the hero's own face and Level in a socket, health over mana, and what the hero is doing. The details press adds each seat's DPS,
// HPS and stamina (open by default in a hunt); Party Settings stands the party's own controls under the cards. party-panel.js still reads the roster and owns every press; this file is
// only the seat's markup, its face and the press that shows another of the player's own heroes.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/ironhud.js';
import { SHELL_WINDOWS } from '../../data/shell-windows.js';
import { attr, cls, text, prop, style } from '../../render/paint.js';
import { short, shortTime } from '../../render/format.js';
import { t } from '../../render/player-text.js';
import { outfitArt, outfitMasks, outfitHead, drawOutfit, dyesOf } from '../../render/outfit-sprite.js';
import { lookColors } from '../../data/outfits.js';
import { outfitSprite } from '../../data/hunt-outfits.js';
import { heroSprite, heroDye } from '../../session/hero-look.js';
import { staminaOf } from '../../session/hunt-sections.js';
import { partyPeopleOf, allySeatsOf } from '../../session/party-sections.js';
import { glyphSvg } from '../launcher.js';
import { gaugeHtml } from './bits.js';
import { openLayer, closeLayer, layerOpen } from './iron-layers.js';

export const FACE = 20;   // art px a side: the head and shoulders, shown at two

/** One seat's markup: party-panel.js memberHtml's hooks in the card's order. */
export function ironMemberHtml(glyphs) {
  return '<li class="hp-m is-card ik-panel" data-hs-act="hero">'
    + '<button type="button" class="hp-portrait"><canvas width="' + FACE + '" height="' + FACE + '" aria-hidden="true"></canvas><span class="hp-lv"></span></button>'
    + '<div class="hp-main"><div class="hp-line"><b class="hp-name"></b>'
    + '<span class="hp-lead" role="img" aria-label="' + t('party.leader_mark') + '" title="' + t('party.leader_mark') + '" hidden>' + glyphSvg(glyphs, 'uiCrown') + '</span>'
    + '<span class="hp-role"></span><span class="hp-state"></span></div>'
    + gaugeHtml('hp', t('widgets.health')) + gaugeHtml('mana', t('widgets.mana'))
    + '<p class="hp-turn"></p>'
    + '<div class="hp-stats"><span>DPS <b class="hp-dps"></b></span><span>HPS <b class="hp-hps"></b></span><span class="hp-stam" title="' + t('ironhud.stamina_left') + '"><i aria-hidden="true"></i><b></b></span>'
    + '<button type="button" class="hh-tool is-link hp-kick" data-hs-act="kick" hidden>' + t('controls.remove') + '</button></div></div></li>';
}

/** The seat's own hero of this account: { slot, cs (null: this page has not opened it) }, or null for a friend's. Pure over the sections. */
export function ownHeroOf(ctx, m, selfSeat) {
  if (m.seat === selfSeat) return { slot: ctx.character.slot, cs: ctx.character };
  const uid = ctx.account && ctx.account.userId, who = partyPeopleOf(ctx.character).get(m.seat);
  if (!uid || !who || who.id !== uid || who.slot === null) return null;
  return { slot: who.slot, cs: ctx.account.characters().find((cs) => cs.slot === who.slot && cs.status !== 'closed') || null };
}

/** TWO PARTIES (src/core/hunt/two-parties.js): the seats with this player's own heroes first, a friend's party under them behind its name. As they came for one party. Pure. */
export function twoPartySeats(ctx, members, selfSeat) {
  const allies = allySeatsOf(ctx.character, selfSeat), ally = (m) => allies.has(m.seat), theirs = members.filter(ally);
  if (!theirs.length) return members;
  const first = theirs[0], who = partyPeopleOf(ctx.character).get(first.seat);
  return [...members.filter((m) => !ally(m)), ...theirs.map((m) => Object.assign({}, m, { ally: m === first ? t('hud.ir_party_of', { name: (who && who.player) || first.name }) : '' }))];
}

/** Draw a hero's head and shoulders, once a look. */
export function paintBust(doc, canvas, sprite, dye) {
  const sig = sprite + '|' + (dye || '');
  if (canvas.getAttribute('data-face-of') === sig) return;
  attr(canvas, 'data-face-of', sig);
  const g = canvas.getContext('2d');
  if (g) g.clearRect(0, 0, FACE, FACE);
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  const [head, body, legs, feet] = String(dye || '').split('.').map(Number);
  const dyes = dye ? dyesOf(lookColors(sprite, { head, body, legs, feet }), doc) : null;
  Promise.all([outfitArt(doc, v, [sprite]), outfitMasks(doc, v, [sprite])]).then(([art, masks]) => {
    const at = outfitHead(art, sprite, doc);
    if (canvas.getAttribute('data-face-of') !== sig || !at) return;
    drawOutfit(canvas, art, sprite, { dir: 's', scale: 1, dyes, masks, crop: [Math.max(0, Math.round(at.cx) - FACE / 2), Math.max(0, Math.round(at.top) - 2), FACE, FACE] });
  }).catch(() => {});   // the socket stays empty; the next card asks again
}

const LONG_NAME = 15;   // letters a name holds at the list's own size at 1366 (iron-hud.css .hp-name.is-long); names go to twenty
/** A card's name in the size that keeps it whole, a slain hero's too (iron-fallen.js). */
export const sizeName = (el, name) => cls(el, 'is-long', name.length > LONG_NAME);

/** What the card adds to party-panel.js patchMember. */
export function patchIronMember(el, m, ctx, selfSeat) {
  const own = ownHeroOf(ctx, m, selfSeat), who = partyPeopleOf(ctx.character).get(m.seat);
  const canvas = el.querySelector('.hp-portrait > canvas');
  if (own && own.cs) paintBust(ctx.doc, canvas, heroSprite(own.cs), heroDye(own.cs));
  /* another player's hero home from the hunt has no look in the server's answer: its last one stays (it turned into its role's plain one, T128) */
  else if (m.outfit || canvas.getAttribute('data-who') !== m.name) {
    paintBust(ctx.doc, canvas, outfitSprite(m.outfit || null, m.role, m.weapon), (who && who.dye) || null);
    attr(canvas, 'data-who', m.outfit ? m.name : null);
  }
  const go = own && m.seat !== selfSeat ? own.slot : null, face = el.querySelector('.hp-portrait');
  /* the same press as the hero's line in the top strip (src/app/boot.js openHero): shows the hero, opening it first where this page has not */
  attr(face, 'data-app', go === null ? null : 'open-hero');
  attr(face, 'data-slot', go === null ? null : String(go));
  prop(face, 'disabled', go === null);
  attr(face, 'aria-label', go === null ? m.name : t('party.show_hero', { name: m.name }));
  cls(el, 'is-own', go !== null);
  cls(el, 'is-ally', typeof m.ally === 'string');
  attr(el, 'data-party', m.ally || null);
  const name = el.querySelector('.hp-name');
  sizeName(name, m.name);
  attr(name, 'title', m.name);
  /* a friend's stamina is the hunt's own word for the seat, when it sends one */
  const stam = own && own.cs ? staminaOf(own.cs) : null, left = stam ? stam.shownMs : m.staminaMs;
  text(el.querySelector('.hp-stam > b'), Number.isFinite(left) ? shortTime(left) : '–');
  attr(el.querySelector('.hp-kick'), 'title', t('ironhud.remove_tip', { name: m.name }));
  attr(el.querySelector('.hp-dps').parentNode, 'title', t('ironhud.dealt') + ': ' + short(m.dealt));
  attr(el.querySelector('.hp-hps').parentNode, 'title', t('ironhud.healed') + ': ' + short(m.healed));
}

/* ── PARTY SETTINGS (owner 2026-12-23: "lets move this to it's own control somewhere not tied to the Party expanded version"): a press in the head of
   the cards, whole or short, and a small panel beside them ── */
const SETTINGS = 'manage', READY = 'hunt-ready', EDGE = 8;   // px kept from the page's edges and the hunt's plate

export const settingsKeyHtml = () => '<button type="button" class="hp-set-go" data-hs-act="' + SETTINGS + '" aria-expanded="false" aria-haspopup="dialog" hidden>' + t('hud.ir_party_settings') + '</button>';

/** The panel: `choices` (who tanks, when the party returns), then `facts`, the press to Hunt Preparation, and under a line of their own the ways out (`acts`), then what a press answered. */
export const settingsHtml = ({ choices, facts, acts, said }) => '<div class="hp-manage ik-panel" role="dialog" aria-label="' + t('hud.ir_party_settings') + '"><h3 class="hp-set-title">' + t('hud.ir_party_settings') + '</h3>'
  + choices + facts + '<button type="button" class="hh-tool is-link hp-ready" data-hs-act="' + READY + '">' + SHELL_WINDOWS.find((w) => w.id === READY).label + '</button><div class="hp-out">' + acts + '</div>' + said + '</div>';

/** The press stands for a party alone; the panel goes with the party (its Leave Party or Disband Party was just answered). */
export function patchSettings(el, inParty) {
  prop(el.querySelector('.hp-set-go'), 'hidden', !inParty);
  if (!inParty) closeLayer(el, SETTINGS);
}

/* Beside the cards on the side with room, under the hunt's plate where it would lie on it, and never past the page's foot. */
function toggleSettings(ctx, el, go) {
  if (layerOpen(el, SETTINGS)) { closeLayer(el, SETTINGS); return; }
  const node = el.querySelector('.hp-manage'), win = ctx.doc.defaultView, box = () => node.getBoundingClientRect();
  cls(node, 'is-left', false);
  style(node, 'top', '');
  /* the cards stay in reach with it open: Remove stands on them only then */
  openLayer(el, SETTINGS, node, { doc: ctx.doc, go, keeps: (at) => !!at.closest && el.contains(at) });
  if (box().right > win.innerWidth - EDGE) cls(node, 'is-left', true);
  const at = box(), scale = at.width / node.offsetWidth || 1, plate = ctx.doc.querySelector('.ht-bar'), p = plate && plate.getBoundingClientRect();
  const under = p && p.width && at.right > p.left && at.left < p.right && at.top < p.bottom ? p.bottom + EDGE - at.top : 0;
  const down = Math.min(under, win.innerHeight - EDGE - at.bottom);
  if (down) style(node, 'top', Math.round(down / scale) + 'px');
}

/** A press on a card: another of the player's own heroes is shown, an open Inventory going with the player to it. Or Party Settings. True when it was one of them. */
export function actHero(ctx, action, btn, ev, el) {
  if (action === SETTINGS) { toggleSettings(ctx, el, btn); return true; }
  if (action === READY) { closeLayer(el, SETTINGS); ctx.wm.open(READY); return true; }
  if (action !== 'hero') return false;
  const face = btn.querySelector('.hp-portrait');
  if (!face.hasAttribute('data-app')) return true;
  attr(face, 'data-win', ctx.wm && ctx.wm.isOpen('inventory') ? 'inventory' : null);
  if (!face.contains(ev.target)) face.click();   // the face's own press goes on to boot.js by itself
  return true;
}
