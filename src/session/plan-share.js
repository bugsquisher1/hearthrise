// ════════════════════════════════════════════════════════════════════════
// src/session/plan-share.js — A HERO'S PLAN AS A SHARE CODE, AND A PASTED CODE AS THAT PLAYER'S OWN INTENTS (lane/wn-sh SH, 2026-11-26).
//
// The code itself is src/core/plan-code.js (made and read with no authority). This module is the hero's side:
//   heroPlanOf(cs)              the plan the SERVER holds for this hero, read from its envelope: the plan's ground (or the ground its next
//                               Start repeats), the stance, the company's two lines, and the Talents it has learned on the weapon type in
//                               hand, with its Hearth (none while the Talents switch is off). Display only
//   shareCodeOf(cs)             that plan as a code, or null (nothing to share yet)
//   planChanges(cs, plan, kept) THE EDITOR: what a decoded plan would change on THIS hero, one row a part:
//                               { part, to, from, state } with state 'same' (nothing to send), 'send', 'kept' (just saved), or why it cannot be sent ('closed':
//                               the Talents switch is off, 'unread': the server's section has not come). `kept`: the build this window has
//                               already saved
//   usePlan(account, cs, plan)  THE PRESS: each 'send' row as the player's own existing intent, one after another, stopping at the first
//                               refusal (the server's word is said). { ok, sent, kept, error?, part? }, `kept` the build it saved
//
// Nothing here writes another player's state or any value that crosses to one: every send names this hero's slot and a catalogue word,
// and the server checks each one (company-intents.js, danger-intents.js, carry-on-intents.js, talent-intents.js). Every screen number
// changes only from the envelope each answer carries.
// ════════════════════════════════════════════════════════════════════════
import { encodePlanCode } from '../core/plan-code.js';
import { levelFor, spentHearth, spentRoad } from '../core/roads.js';
import { companyPlanOf, planGroundOf } from './company-sections.js';
import { buildOf, talentsOf } from './talent-sections.js';
import { dangerOf } from './danger-sections.js';
import { DEFAULT_RISK } from '../data/danger.js';
import { setHeroPlan } from './company-intents.js';
import { setRisk } from './danger-intents.js';
import { setCompanyLine } from './carry-on-intents.js';
import { saveBuild } from './talent-intents.js';

const ID = /^[a-z0-9_]{1,64}$/;
/* two builds of one weapon type that learn the same */
const same = (a, b) => a.weapon === b.weapon && ['steps', 'picks', 'bonus', 'hearth'].every((k) => { const x = a[k], y = b[k], ids = Object.keys(x); return ids.length === Object.keys(y).length && ids.every((id) => x[id] === y[id]); })
  && a.both.length === b.both.length && a.both.every((id) => b.both.includes(id));
const pointsIn = (b) => spentRoad(b) + spentHearth(b);

/** The order the editor lists and the press sends the parts in: the ground first (the build is saved on it), the build last. */
const PLAN_PARTS = Object.freeze(['ground', 'risk', 'wear_upgrades', 'if_one_falls', 'build']);

/* The ground the hero's next Start goes to: the plan's, else the one it hunted last (the Start repeats it); company-sections.js planGroundOf,
   the one reading. */
const groundOf = (cs, co) => planGroundOf(cs, co);

/** The plan the server holds for this hero ({ ground, risk, lines, build }, each null when unknown). Display only. */
function heroPlanOf(cs) {
  const co = companyPlanOf(cs), d = dangerOf(cs), tl = talentsOf(cs);
  const ground = groundOf(cs, co);
  const build = tl && tl.hand ? buildOf(tl, tl.hand) : null;
  return {
    ground,
    risk: d ? d.risk || DEFAULT_RISK : null,   // a hero that never picked plays the default (danger-sections.js riskOn)
    lines: { wear_upgrades: co ? (co.wearOn ? 'on' : 'off') : null, if_one_falls: co && co.falls !== 'mixed' ? co.falls : null },
    build: build && Object.keys(build.steps).length ? build : null,
  };
}

/** This hero's plan as a share code, or null. */
export const shareCodeOf = (cs) => encodePlanCode(heroPlanOf(cs));

/**
 * What a decoded `plan` (core/plan-code.js decodePlanCode's) would change on this hero: one row a part the code carries, in PLAN_PARTS
 * order. `to` and `from` are catalogue words (a build row's are { build, spent, level } and the hero's Level; it also carries `learned`, the points this
 * hero has spent on that weapon type); `state` says whether it is sent: a build goes to Saved Builds, never to what is learned.
 */
export function planChanges(cs, plan, kept = null) {
  if (!plan) return [];
  const co = companyPlanOf(cs), d = dangerOf(cs), tl = talentsOf(cs);
  const rows = [];
  if (plan.ground) {
    const from = co ? groundOf(cs, co) : null;
    rows.push({ part: 'ground', to: plan.ground, from, state: !co ? 'unread' : from === plan.ground ? 'same' : 'send' });
  }
  if (plan.risk) rows.push({ part: 'risk', to: plan.risk, from: d ? d.risk || DEFAULT_RISK : null, state: !d ? 'unread' : (d.risk || DEFAULT_RISK) === plan.risk ? 'same' : 'send' });
  for (const line of ['wear_upgrades', 'if_one_falls']) {
    const to = plan.lines && plan.lines[line];
    if (!to) continue;
    const from = co ? (line === 'wear_upgrades' ? (co.wearOn ? 'on' : 'off') : co.falls) : null;
    rows.push({ part: line, to, from, state: !co ? 'unread' : from === to ? 'same' : 'send' });
  }
  if (plan.build) {
    const have = tl ? buildOf(tl, plan.build.weapon) : null;
    rows.push({ part: 'build', to: { build: plan.build, spent: pointsIn(plan.build), level: levelFor(plan.build) }, from: tl ? tl.level : null, learned: have ? pointsIn(have) : null,
      state: !have ? 'closed' : same(have, plan.build) ? 'same' : plan.build === kept ? 'kept' : 'send' });
  }
  return rows;
}

/* One part as the hero's own intent. */
function sendPart(account, cs, row) {
  if (row.part === 'ground') return setHeroPlan(account, cs, row.to);
  if (row.part === 'risk') return setRisk(account, cs, row.to);
  if (row.part === 'build') return saveBuild(account, cs, { weapon: row.to.build.weapon, build: row.to.build });
  return setCompanyLine(account, cs, row.part, row.to);
}

/** USE THIS PLAN: every row planChanges marks 'send', as this hero's own intents in order; the first refusal stops the rest. */
export async function usePlan(account, cs, plan) {
  let sent = 0, kept = null;
  for (const part of PLAN_PARTS) {
    /* read again before each part: the answer before it may have moved what the next one compares with */
    const row = planChanges(cs, plan).find((r) => r.part === part);
    if (!row || row.state !== 'send') continue;
    const r = await sendPart(account, cs, row);
    if (!r || r.ok !== true) return { ok: false, sent, part, error: (r && r.error) || 'refused' };
    sent++;
    if (part === 'build') kept = plan.build;
  }
  return { ok: true, sent, kept };
}
