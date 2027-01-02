// ════════════════════════════════════════════════════════════════════════
// src/shell/hunt-event-alerts.js — THE ALERTS AN ARRIVING HUNT EVENT RAISES (moved out of alerts.js, v0.3.36).
//
// alerts.js watches each open character's timeline (timeline.onArrive) and hands every arriving event here:
//   rareOf(cs, ev, known)   a `rare_drop` of THIS character's own hero: the `rare` line, id = the server's event key
//   runOutOf(cs, ev)        a `slot_dry` of this character's hero: the `low` line naming the slot that takes over, id = the event's key
//   who(cs)                 the hero's name as every alert says it (alerts.js too)
// Pure on the record and the event: nothing here gates, spends or remembers anything.
// ════════════════════════════════════════════════════════════════════════
import { t } from '../render/player-text.js';
import { huntOf } from '../session/hunt-sections.js';
import { nameOf } from '../session/item-sections.js';
import { huntName } from '../session/party-sections.js';
import { itemName } from './widgets/bits.js';
import { imbueOfItem } from './imbue-words.js';
import { uiIron } from '../render/ui-skin.js';
import { toldDrop } from '../session/find-worth.js';

/** The hero's name, or "Character N" for one the server has not named. */
export const who = (cs) => nameOf(cs) || t('shell.character', { slot: cs.slot + 1 });

/** This character's own unit in hunt `h`: the snapshot's, else the one an earlier read of the SAME session named
    (`known`: { session, unit }; an ended hunt's section names no hero), else null. */
function ownUnitOf(h, known) {
  if (!h) return null;
  if (Number.isInteger(h.hero.unit)) return h.hero.unit;
  return known && known.session === h.sessionId && Number.isInteger(known.unit) ? known.unit : null;
}

/** The rare-drop alert for one arriving timeline event, or null. */
export function rareOf(cs, ev, known) {
  if (!ev || ev.type !== 'rare_drop' || typeof ev.item !== 'string' || typeof ev.key !== 'string') return null;
  /* (one with a `piece` is a Rare: its own line tells it, piece-words.js pieceNewsOf, and goes once it is opened or worn; this one stayed. Outside play 2027-01-02) */
  if (ev.piece || !toldDrop(ev)) return null;   // plain gear nobody needs is no Rare Drop
  const h = huntOf(cs);
  /* A PARTY MEMBER'S RARE IS THEIRS: only this character's own hero raises it, and an owner it cannot prove raises nothing
     (CLAUDE.md §6, one CharacterSession per hero). The kill that ended a party hunt reached a hero whose section no longer
     named its unit, and "Rare drop for Tankard" named the wrong hero for Mender's staff (March play-through 2026-11-14). */
  const me = ownUnitOf(h, known);
  if (me === null || !Number.isInteger(ev.u) || ev.u !== me) return null;
  /* hero, place and at are the shareable card's facts (src/shell/share-card.js): display only. */
  return { id: 'rare:' + h.sessionId + ':' + ev.key.replace(/[^A-Za-z0-9_:.-]/g, '_').slice(0, 60), kind: 'rare',
    session: h.sessionId, item: ev.item, text: t('shell.rare_drop_for', { name: who(cs), item: itemName(ev.item) }),
    hero: who(cs), place: huntName(h.huntId), at: Number.isFinite(ev.atMs) ? ev.atMs : null };
}

/** The run-out alert for one arriving `slot_dry` event of this character's hero, or null. */
export function runOutOf(cs, ev) {
  if (!ev || ev.type !== 'slot_dry' || typeof ev.item !== 'string' || typeof ev.key !== 'string') return null;
  const h = huntOf(cs);
  /* an imbuement's end is the server's own row of this hero's session (2755-imbue-nine.sql hr_imbue_run): it names no unit */
  const imbue = imbueOfItem(ev.item) !== null;
  if (!h || !h.hero || (!Number.isInteger(ev.u) || ev.u !== h.hero.unit) && !(imbue && ev.u === undefined)) return null;
  const then = imbue ? t('shell.imbue_ran_out', { name: who(cs) }) : typeof ev.next === 'string' && Number.isInteger(ev.slot)
    ? t(typeof document !== 'undefined' && uiIron(document) ? 'shell.next_used' : 'shell.slot_takes_over', { slot: ev.slot, item: itemName(ev.next) })
    : t('shell.and_no_slot_takes_over_hunts_on', { name: who(cs) });
  return { id: 'out:' + h.sessionId + ':' + ev.key.replace(/[^A-Za-z0-9_:.-]/g, '_').slice(0, 60), kind: 'low', session: h.sessionId, item: ev.item,
    text: t('shell.s_ran_out', { name: who(cs), item: itemName(ev.item), next: then }) };
}
