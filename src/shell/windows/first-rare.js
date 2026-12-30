// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/first-rare.js — THE FIRST RARE ON THE RAT KING'S CARD (?ui=iron; Tyler 2026-12-30: "shouldn't we just make that the first Rare drop and make it
// always happen?", "with an explanation on traits etc."). An account's first Rat King in The Sewer drops a Rare (3641-first-rat-king-rare.sql), opened: the card shows
// the piece, what its own Trait does with the server's rank, what a Trait is in one line, and the press that puts it on, in the middle of the hunt.
//
//   firstRareOf(ctx, up)                       the Rare to show: the opened Rare the account's heroes found in the hunt `up` stands over, or null. Pure
//   rareStep(ctx, p)                           { cs, name, slot, state: 'free' | 'coming' | 'worn', why } what the press does now, and for whom. Pure
//   patchRare(host, ctx, up)                   draws it into the card's empty place; true when there is one. `data-open` on the place while it is still to put on: the card stays up (./boss-card.js waitsFor)
//   pressRare(ctx, up, event)                  its Equip press; true when it was one
//
// Display only: the server drops it, and judges the wear.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/bossfight.js';
import '../../data/text/late/details.js';
import { element, text, prop, markup } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { IK } from '../../render/iron-kit.js';
import { huntOf } from '../../session/hunt-sections.js';
import { nameOf } from '../../session/item-sections.js';
import { piecesOf, pieceById } from '../../session/piece-sections.js';
import { heroesOf } from '../boss-reports.js';
import { wearBlock } from '../gear-gate.js';
import { refusalText } from '../intent-words.js';
import { levelWords, titleOf, traitRules } from '../piece-words.js';
import { itemIconHtml } from '../widgets/bits.js';
import { statName, statText, statsOf, typeWords } from './inventory/item-facts.js';
import { putOn } from './inventory/piece-acts.js';

/* the one boss whose first fall gives it, his ground, and the Trait it always has (3641) */
const BOSS = 'rat_king', GROUND = 'millrace_sewer', TRAIT = 'sluice_rush';
/* the server's hold on a piece from the press until the hero wears it (1490-hunt-equip-pieces.sql) */
const ON_ITS_WAY = 'hunt_equip';
/* one card stands at a time: the press on the way, what the server refused it with, and the piece it was for */
const PRESS = { pending: false, msg: '', piece: '' };

/** The hunt sessions the account's heroes hold on the hunt the card stands over. */
const sessionsOf = (ctx) => heroesOf(ctx).map((cs) => (huntOf(cs) || {}).sessionId).filter(Boolean);

export function firstRareOf(ctx, up) {
  if (!up || up.boss !== BOSS || up.called) return null;
  const sec = piecesOf(ctx.character), ids = [up.run && up.run.id, ...sessionsOf(ctx)];
  /* the list is newest first: a second one found in the same hunt never takes the first one's place */
  return (sec && sec.pieces.filter((p) => p.rarity === 'rare' && p.ground === GROUND && (!p.escrow || p.escrow === ON_ITS_WAY) && !p.stored && ids.includes(p.session) && p.traits.some((x) => x.id === TRAIT)).pop()) || null;
}

export function rareStep(ctx, p) {
  const cs = heroesOf(ctx).find((o) => o.slot === (p.worn ? p.worn.slot : p.foundBy)) || ctx.character, slot = p.worn ? p.worn.equipSlot : p.slot;
  const coming = p.escrow === ON_ITS_WAY;
  return { cs, slot, name: nameOf(cs) || '', state: p.worn ? 'worn' : coming ? 'coming' : 'free', why: p.worn || coming ? '' : wearBlock(cs, p.base, slot, p.id) };
}

const build = (doc) => element(doc, '<div class="fr">' + IK.sec(t('bossfight.fr_head')) + '<div class="fr-piece"><i></i><b></b><span></span><em></em></div>'
  + '<div class="fr-trait"><small>' + t('details.trait') + '</small><b></b><p></p></div><p class="fr-what">' + t('bossfight.fr_trait') + '</p>'
  + '<div class="fr-act"><button type="button" class="hh-tool is-primary" data-bc="rare"></button><p role="status" aria-live="polite"></p></div></div>');

export function patchRare(host, ctx, up) {
  const p = firstRareOf(ctx, up);
  prop(host, 'hidden', !p);
  if (!p) { host.removeAttribute('data-open'); return false; }
  let el = host.querySelector('.fr');
  if (!el) { el = build(ctx.doc); host.appendChild(el); }
  const $ = (q) => el.querySelector(q), [rule] = traitRules(p), step = rareStep(ctx, p);
  if (PRESS.piece !== p.id) Object.assign(PRESS, { piece: p.id, msg: '', pending: false });
  markup($('.fr-piece > i'), itemIconHtml(ctx.glyphs, p));
  text($('.fr-piece > b'), titleOf(p));
  text($('.fr-piece > span'), [typeWords(p.base, null), levelWords(p).replace(/ (?=\S+$)/, '\u00a0')].filter(Boolean).join(' · '));
  /* what it gives, by the numbers the fight counts; a stat it lowers is on Item Details */
  text($('.fr-piece > em'), [...statsOf(p.base, p)].filter(([, v]) => v > 0).map(([k, v]) => statName(k) + '\u00a0' + statText(k, v)).join(' · '));
  text($('.fr-trait > b'), rule.head); text($('.fr-trait > p'), rule.text);
  const press = $('button');
  prop(press, 'hidden', step.state !== 'free'); prop(press, 'disabled', PRESS.pending || !!step.why);
  text(press, t('bossfight.fr_equip', { name: step.name }));
  text($('.fr-act > p'), step.state === 'worn' ? t('bossfight.vic_worn') : step.state === 'coming' ? t('bossfight.fr_coming', { name: step.name }) : PRESS.msg || step.why);
  host.toggleAttribute('data-open', step.state === 'free' && !step.why);
  return true;
}

export function pressRare(ctx, up, e) {
  const b = e.target.closest('[data-bc="rare"]'), p = b && firstRareOf(ctx, up);
  if (!b) return false;
  const step = p && rareStep(ctx, p);
  if (!p || PRESS.pending || step.state !== 'free' || step.why) return true;
  Object.assign(PRESS, { piece: p.id, pending: true, msg: '' });
  const done = (r) => { PRESS.pending = false; PRESS.msg = r && r.ok ? '' : refusalText(r || {}); };
  putOn(ctx.account, step.cs, pieceById(step.cs, p.id) || p, step.slot).then(done, () => done(null));
  return true;
}
