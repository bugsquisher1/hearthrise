// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/gift.js — THE CHRISTMAS GIFT: A THANK YOU, AND ONE OF THREE SKINS TO PICK (owner 2026-12-25).
//
// The owner's note, then the three skins standing in the snow on the player's own hero, each drawn with the weapon that hero holds (Preview On
// picks another of the account's heroes). A press on one picks it, Choose asks once (it can't be changed), Keep sends the ONE intent
// (hr_gift_look_pick, 2970-gift-looks.sql: the server holds one an account), and the skin then offers Equip (hr_outfit_set) on the hero shown.
// AN ACCOUNT THAT OWNS ALL THREE (the first players', 3220-gift-looks-all.sql) is told so instead, once, under its own mark: no pick and nothing to
// confirm, a press on a skin and Equip on the hero shown, so each hero wears a different one. A hero shown stands by the skin it wears.
// It looks like a present: no price and no Shop anywhere. What may still be picked and what is owned come from the `outfit` section alone.
//
// WHEN IT OPENS BY ITSELF: once an account (its mark, ../gift-due.js, in the account's coach reads, server-held), for a hero in town, past the first
// hunts' lessons (FROM_LEVEL), with no other window up. Closed without a pick, the gift stays: the Outfit tab has its door (character/outfit.js).
//   renderGift · renderGift.follow   the window, and the shell's mount that opens it
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/gift.js';
import '../../data/text/late/sheet.js';
import { OUTFIT_ROWS } from '../../data/outfits.js';
import { OUTFITS, outfitSprite } from '../../data/hunt-outfits.js';
import { outfitOf } from '../../session/character-sections.js';
import { nameOf, roleOf } from '../../session/item-sections.js';
import { huntOf } from '../../session/hunt-sections.js';
import { pickGiftLook } from '../../session/gift-look.js';
import { coachOf } from '../../session/account-coach.js';
import { outfitArt } from '../../render/outfit-sprite.js';
import { rows, text, prop, cls, attr, element } from '../../render/paint.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import { t } from '../../render/player-text.js';
import { runIntent } from '../intent-words.js';
import { giftDue, giftsOpen, giftsAll, giftMark, GIFT_LEFT, onHeroOpened } from '../gift-due.js';
import { giftScene } from './gift-scene.js';

/* what is tried on, per account: the skin picked, the one asked about, the one kept, the hero shown. Display only */
const SCRATCH = new WeakMap();
const scratchOf = (ctx) => {
  const key = ctx.account || ctx.character;
  let s = SCRATCH.get(key);
  if (!s) { s = { pending: false, msg: '', look: null, ask: false, kept: null, slot: null, looks: [] }; SCRATCH.set(key, s); }
  return s;
};
const heroesOf = (ctx) => [...new Set([ctx.character, ...(ctx.peers ? ctx.peers() : [])])].filter((cs) => cs && outfitOf(cs)).sort((a, b) => a.slot - b.slot);
const shownHero = (ctx, sc) => heroesOf(ctx).find((cs) => cs.slot === sc.slot) || ctx.character;

/** The sprite `look` is on this hero: its own weapon's. */
const spriteFor = (cs, look) => { const r = roleOf(cs); return r ? outfitSprite(look, r.id, r.weapon) : OUTFITS[look]; };

let ART = null, artKey = null;
function wantArt(ctx, sprites) {
  const key = sprites.join();
  if (key === artKey || !ctx.doc.baseURI) return;
  artKey = key;
  outfitArt(ctx.doc, new URL(import.meta.url).searchParams.get('v') || '', sprites).then((a) => { if (artKey === key) { ART = a; ctx.refresh('gift'); } }).catch(() => { if (artKey === key) artKey = null; });
}

export function renderGift() {
  return '<div class="gf"><p class="gf-note"></p>'
    + '<div class="gf-snow"><canvas aria-hidden="true"></canvas><div class="gf-skins" role="group" aria-label="' + esc(t('gift.skins')) + '"></div></div>'
    + '<div class="gf-on" role="group" aria-label="' + esc(t('gift.preview_on')) + '"><span>' + esc(t('gift.preview_on')) + '</span><span class="gf-heroes"></span></div>'
    + '<div class="gf-foot"><p class="gf-say" role="status" aria-live="polite"></p>'
    + '<button type="button" class="hh-tool" data-hs-act="gf-back"></button><button type="button" class="hw-primary is-on" data-hs-act="gf-go"></button></div></div>';
}

renderGift.patch = function patchGift(body, ctx) {
  const root = body.querySelector('.gf'), sc = scratchOf(ctx), open = giftsOpen(ctx), all = giftsAll(ctx), cs = shownHero(ctx, sc);
  /* what the window stands on: the skins offered as it opened, still drawn once one is kept */
  if (all.length) sc.looks = all; else if (open.length) sc.looks = open;
  /* picked on another device, or nothing to pick: an empty box over the town says nothing */
  if (!open.length && !all.length && !sc.kept && !sc.pending) { queueMicrotask(() => ctx.wm.close('gift')); return; }
  text(root.querySelector('.gf-note'), t(all.length ? 'gift.note_all' : 'gift.note'));
  const wears = (outfitOf(cs) || {}).worn, kept = all.length ? null : sc.kept, picked = kept || sc.look || (all.includes(wears) ? wears : null);
  const looks = sc.looks, sprites = looks.map((id) => spriteFor(cs, id));
  wantArt(ctx, sprites);
  giftScene(root.querySelector('canvas'), { art: ART, sprites, lit: looks.indexOf(picked), rest: kept ? 'hidden' : 'shown' });
  cls(root, 'is-kept', !!kept);
  rows(root.querySelector('.gf-skins'), looks, {
    key: (id) => id,
    build: (id) => element(ctx.doc, '<button type="button" class="gf-skin" data-hs-act="gf-look" data-look="' + esc(id) + '"><b>' + esc(OUTFIT_ROWS[id].label) + '</b></button>'),
    patch: (b, id) => { attr(b, 'aria-pressed', String(picked === id)); prop(b, 'disabled', sc.pending || !!kept); cls(b, 'is-gone', !!kept && kept !== id); },
  });
  const heroes = heroesOf(ctx);
  prop(root.querySelector('.gf-on'), 'hidden', heroes.length < 2);
  rows(root.querySelector('.gf-heroes'), heroes, {
    key: (h) => String(h.slot),
    build: (h) => element(ctx.doc, '<button type="button" class="hh-tool" data-hs-act="gf-hero" data-slot="' + h.slot + '"></button>'),
    patch: (b, h) => { text(b, nameOf(h) || t('away.your_hero')); attr(b, 'aria-pressed', String(h === cs)); cls(b, 'is-sel', h === cs); prop(b, 'disabled', sc.pending); },
  });
  const skin = sc.look ? OUTFIT_ROWS[sc.look].label : '', mine = all.length ? picked : kept, worn = !!mine && wears === mine;
  text(root.querySelector('.gf-say'), sc.msg || (all.length ? t('gift.per_hero') : sc.ask ? t('gift.confirm', { skin }) : kept ? t('gift.unlocked', { skin: OUTFIT_ROWS[kept].label }) : t('gift.limit') + ' · ' + t('gift.worn_by')));
  cls(root.querySelector('.gf-say'), 'is-ask', sc.ask && !all.length);
  const back = root.querySelector('[data-hs-act="gf-back"]'), go = root.querySelector('[data-hs-act="gf-go"]');
  text(back, all.length ? t('controls.close') : sc.ask ? t('controls.cancel') : kept ? t('controls.close') : t('gift.later'));
  prop(back, 'disabled', sc.pending);
  text(go, mine ? (worn ? t('sheet.equipped') : t('gift.equip_on', { name: nameOf(cs) || t('away.your_hero') })) : sc.ask ? t('gift.keep', { skin }) : sc.look ? t('gift.choose', { skin }) : t('gift.choose_one'));
  prop(go, 'disabled', sc.pending || worn || !picked);
};

renderGift.act = function actGift(ctx, body, action, ev, el) {
  if (ev.type !== 'click') return false;
  const sc = scratchOf(ctx), repaint = () => ctx.refresh('gift');
  if (action === 'gf-look') { sc.look = el.getAttribute('data-look'); sc.ask = false; sc.msg = ''; repaint(); return true; }
  if (action === 'gf-hero') { sc.slot = Number(el.getAttribute('data-slot')); sc.msg = ''; if (giftsAll(ctx).length) sc.look = null; repaint(); return true; }
  if (action === 'gf-back') { if (sc.ask && !giftsAll(ctx).length) { sc.ask = false; sc.msg = ''; repaint(); } else ctx.wm.close('gift'); return true; }
  if (action !== 'gf-go' || sc.pending) return action === 'gf-go';
  const cs = shownHero(ctx, sc);
  const own = giftsAll(ctx);
  if (own.length) {
    const look = sc.look;
    if (own.includes(look)) runIntent(sc, repaint, () => cs.saveOutfit(look), t('sheet.saving'), () => '', cs);
    return true;
  }
  if (sc.kept) { runIntent(sc, repaint, () => cs.saveOutfit(sc.kept), t('sheet.saving'), () => '', cs); return true; }
  if (!sc.look || !giftsOpen(ctx).includes(sc.look)) return true;
  if (!sc.ask) { sc.ask = true; sc.msg = ''; repaint(); return true; }
  const look = sc.look;
  sc.ask = false;
  runIntent(sc, repaint, () => pickGiftLook(ctx.account, cs, look), t('gift.choosing'), () => {
    sc.kept = look;
    /* the pick is every hero's: the others are read again, once, so none still offers it */
    for (const h of heroesOf(ctx)) if (h !== cs) h.load().catch(() => {});
    return '';
  }, cs);
  return true;
};

/** The shell's mount: open it once, when its moment comes, and close it if a hunt starts under it. Returns the unsubscribe. */
renderGift.follow = function followGift(ctx) {
  const cs = ctx.character;
  let timer = 0, over = false;
  /* a window the return itself opens (a death, the away card, a report) comes first: the moment is asked for twice, WAIT_MS apart */
  const check = () => {
    const h = huntOf(cs);
    if (h && !h.ended && ctx.wm.isOpen('gift')) ctx.wm.close('gift');
    if (!timer && giftDue(ctx)) timer = setTimeout(open, WAIT_MS);
  };
  /* never on a guess: the account's marks are read first, and one that can't be read opens nothing (the Outfit tab has its door) */
  const open = () => { Promise.resolve(coachOf(cs) && coachOf(cs).load()).then((ok) => { timer = 0; if (ok && !over && giftDue(ctx)) { coachOf(cs).mark('read', [giftMark(ctx)]); GIFT_LEFT.delete(ctx.account); ctx.wm.open('gift'); } }); };
  const offWm = ctx.wm.subscribe(() => { if (!ctx.wm.isOpen('gift')) { const s = scratchOf(ctx); if (!s.pending) Object.assign(s, { look: null, ask: false, kept: null, msg: '' }); } check(); });
  const offCs = cs && typeof cs.subscribe === 'function' ? cs.subscribe((s, why) => { if (why !== 'closed') check(); }) : () => {};
  const offHeroes = onHeroOpened(ctx, check);
  check();
  return () => {
    over = true; clearTimeout(timer); offWm(); offCs(); offHeroes();
    /* the shell goes with a switch of hero: the popup under it comes again on the hero switched to */
    if (ctx.wm.isOpen('gift') && (giftsOpen(ctx).length || giftsAll(ctx).length)) { GIFT_LEFT.add(ctx.account); Object.assign(scratchOf(ctx), { slot: null, look: null, ask: false, msg: '' }); }
  };
};
const WAIT_MS = 1500;
