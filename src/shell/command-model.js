// ════════════════════════════════════════════════════════════════════════
// src/shell/command-model.js — ONE CHARACTER AT A GLANCE (QoL 3).
//
// PURE. What the character strip's tab and the command centre's row show for
// one open character, read from ITS OWN record only (never another's): name,
// the role its weapon plays, HP / mana / stamina, what it is doing, its bag's
// worth at the server's bids, whether it is ready to hunt, its party, and how
// many alerts wait for it. Nothing here is a number of the client's own.
// A hero no screen shows gets GLANCES at its settles (1184-frame-slim.sql): its bars and its doing line read the newest one over its
// record (src/session/glance.js stripView), so the strip moves with every settle while the rest waits for the hero to be shown.
// ════════════════════════════════════════════════════════════════════════
import { nameOf, bagOf, shopOf } from '../session/item-sections.js';
import { assignmentOf, vitalsOf, roleIdOf, partyMembershipOf } from '../session/party-sections.js';
import { openJobOf } from '../session/trade-sections.js';
import { stripView } from '../session/glance.js';
import { bagValue } from './bag-model.js';
import { readinessOf } from './readiness.js';
import { t } from '../render/player-text.js';

/**
 * @param {object} cs        a CharacterSession
 * @param {object} [alerts]  the account's alert centre (src/shell/alerts.js)
 */
export function summaryOf(cs, alerts) {
  const bag = bagOf(cs);
  const shop = shopOf(cs);
  const worth = bag && shop ? bagValue(bag, shop.bids) : null;
  const ready = readinessOf(cs);
  const glance = stripView(cs);
  const doing = assignmentOf(glance);
  /* A hunting hero is not 'Ready to hunt' (QA pass 3): the server's hunt pointer says where it is. Its line above already says so
     ("Hunting in the Mill Cellar", "Training Ranged at the Training Yard"), so nothing is said under it: "On a hunt" said it twice,
     and was wrong at the yard (Tyler 2026-12-19). */
  const hunting = doing.kind === 'hunting', out = hunting || doing.kind === 'training';
  return {
    slot: cs.slot,
    name: nameOf(cs) || t('shell.character', { slot: cs.slot + 1 }),
    loaded: !!cs.record,
    role: roleIdOf(cs),
    vitals: vitalsOf(glance),
    doing,
    bagValue: worth && !hunting ? worth.total : null,
    ready: ready.ready,
    /* nor is one at a job (four-hero review 2026-12-24: "Working: Mine Copper Ore" over "Ready to Hunt", whose hunt the job holds back) */
    readyLine: !cs.record ? t('shell.not_read_yet') : out || openJobOf(cs) ? '' : ready.ready ? t('shell.ready_to_hunt') : t('heroes.ready_short', { what: ready.short.join(', ') }),
    party: partyMembershipOf(cs),
    alerts: alerts ? alerts.countFor(cs.slot) : 0,
  };
}
