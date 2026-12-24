// ════════════════════════════════════════════════════════════════════════
// src/shell/widgets/iron-loadouts.js — THE BAR'S LOADOUT MENU (?ui=iron): the hero's saved loadouts, the one in use marked; a press equips another.
//
// Before 2026-12-24 the menu named the one in use and led to the Loadouts window. Fetched the first time the menu opens (iron-bar.js). A press is
// Loadouts' own Equip (../windows/hunt-prep/setups.js useSetup): one intent, in a hunt the bar alone, and only between loadouts of one weapon
// type (midHuntUse). A server answer, refusal included, is the bar's own line.
// ════════════════════════════════════════════════════════════════════════
import '../../data/text/late/annex.js';
import '../../data/text/late/ironhud.js';
import { rows, text, attr, prop, element } from '../../render/paint.js';
import { t } from '../../render/player-text.js';
import { presetsOf } from '../../session/item-sections.js';
import { settingsOf } from '../../session/hunt-sections.js';
import { outHunting } from '../training-words.js';
import { loadoutName } from './iron-slots.js';
import { midHuntUse, useSetup } from '../windows/hunt-prep/setups.js';

const ASKED = new WeakMap();   // a character session -> { pending, msg } of its last press here

/** The menu's lines: [{ preset, name, on, off, why }], none with fewer than two saved. Pure over the sections. */
export function loadoutLines(cs) {
  const saved = presetsOf(cs) || [], set = settingsOf(cs), hunting = outHunting(cs);
  if (!set || saved.length < 2) return [];
  return saved.map((p) => {
    const on = p.preset === set.preset, may = hunting && !on ? midHuntUse(p, set.preset, set) : null;
    return { preset: p.preset, name: loadoutName(p.name), on, off: !!may && !may.ok, why: (may && may.why) || '' };
  });
}

/** Draw the lines into `box`. */
export function patchLoadouts(box, ctx) {
  const held = !!(ASKED.get(ctx.character) || {}).pending;
  rows(box, loadoutLines(ctx.character), {
    key: (l) => String(l.preset),
    build: () => element(ctx.doc, '<button type="button" class="hh-seg" data-hs-act="hi-loadout"></button>'),
    patch: (b, l) => {
      text(b, l.off && l.why ? l.name + ' · ' + l.why : l.name);
      attr(b, 'data-preset', String(l.preset));
      attr(b, 'aria-pressed', String(l.on));
      prop(b, 'disabled', held || l.off);
    },
  });
}

/** A press on a line; `say(words)` writes the bar's own line. */
export function wearLoadout(ctx, preset, repaint, say) {
  const cs = ctx.character, l = loadoutLines(cs).find((x) => x.preset === preset), sc = ASKED.get(cs) || { pending: false, msg: '' };
  if (!l || l.on || l.off) return;
  ASKED.set(cs, sc);
  useSetup(ctx, sc, () => { say(sc.msg); repaint(); }, preset, t('annex.ld_equipping', { name: l.name }), t('annex.ld_equipped', { name: l.name }));
}
