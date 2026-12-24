// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/climb.js — THE CLIMB (?ui=iron): the Tower window's first tab, read from the server's `tower` section.
//
// The presses, the picks and why Enter is off are the live window's own (../tower.js landingPicked, enterBlock, towerBeforeLines, climbHeroes):
// this draws them. Keepers and the floors' mixes are the game's own pure code (src/core/hunt/tower.js), the keys the server's rows. Under the
// door's Level the column is what the door asks and what the first landings pay.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { keyForLanding, nextKeyLanding, towerOf } from '../../../session/tower-sections.js';
import { towerGateOf } from '../../../session/gate-sections.js';
import { partyMembershipOf } from '../../../session/party-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { nameOf } from '../../../session/item-sections.js';
import { TOWER_FIRST_GOLD, towerMixOf } from '../../../data/tower.js';
import { TOWER_KEY_FAMILY } from '../../../data/chests.js';
import { towerRoom } from '../../../core/hunt/tower.js';
import { say } from '../../../data/lang.js';
import { markup, prop } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/ascent.js';
import '../../../data/text/late/tower.js';
import { gold, whole } from '../../../render/format.js';
import { rankWords } from '../../tower-words.js';
import { leaderJobHolds, partyJobBlock } from '../../job-words.js';
import { stopJobWords } from '../../stop-jobs.js';
import { landingPicked, doorLevel, enterBlock, towerBeforeLines, climbHeroes } from '../tower.js';
import { FLOOR } from './words.js';
import { patchShaft, showFloor } from './shaft.js';
import { patchPage, shaftOf, ruleRows, nextOf, keyName } from './parts.js';

const keeperAt = (f) => towerRoom(f).keeper;

/* A landing's first-clear gold still to be paid: past what the server says the account was paid to (`first_paid`), or past this hero's own best on a
   server that does not say (it pays each hero then). */
const firstGold = (f, tw) => { const row = TOWER_FIRST_GOLD.find((x) => x.landing === f); return row && f > (tw.firstPaid ?? tw.bestFloor) ? row.gold : 0; };

const lockedHtml = (tw, gate, name) => IK.sec(t('ascent.entry')) + IK.row(t('ascent.required_level'), whole(gate.need), { tone: 'loss' }) + IK.row(name, t('ascent.level', { level: whole(gate.level) }), { tone: 'loss' })
  + IK.sec(t('ascent.first_rewards')) + TOWER_FIRST_GOLD.slice(0, 4).map(({ landing }) => { const k = keyForLanding(tw, landing), pay = firstGold(landing, tw);
    return IK.row(FLOOR.at(landing), pay && k ? t('ascent.gold_and_key', { gold: gold(pay), key: keyName(k) }) : pay ? gold(pay) : k ? keyName(k) : t('tower.none'), { tone: 'gold' }); }).join('');

/** Paint the tab; answers its tips. */
export function patchClimb(pane, ctx, tw, sc) {
  const cs = ctx.character, peers = ctx.peers(), gate = towerGateOf(cs), name = nameOf(cs) || t('away.your_hero'), out = huntOf(cs), hunting = !!out && !out.ended;
  const picked = landingPicked(sc, tw, doorLevel(cs)), party = !!partyMembershipOf(cs), block = enterBlock(cs, tw, picked, peers), run = tw.run ? tw.run.floor ?? tw.run.start : null;
  const locked = run === null && !!gate && gate.level !== null && gate.level < gate.need;
  const heroes = climbHeroes(cs, tw).map((h, i) => ({ ...h, id: h.who + i }));
  const p = {
    facts: null, cs, w: FLOOR, down: false, name, rank: rankWords(tw.field), best: tw.bestFloor, every: tw.rules.landingEvery, top: tw.rules.floorTop, next: nextOf(tw.bestFloor, tw.rules.landingEvery),
    limitMin: tw.rules.landingLimitMs / 60000, starts: tw.checkpoints, picked, party, run, hunting, keeperAt, keyAt: (f) => keyForLanding(tw, f),
    tiers: tw.chest ? tw.chest.keys.filter((k) => k.family === TOWER_KEY_FAMILY).slice().sort((a, b) => a.from - b.from) : [], tiersShown: true,
    nextKey: nextKeyLanding(tw), gold: (f) => firstGold(f, tw), goldTip: (f) => (tw.firstPaid === null ? t('ascent.first_tip_hero', { name, floor: whole(f) }) : t('ascent.first_tip', { floor: whole(f) })), pays: tw.pays, before: towerBeforeLines(cs, tw, peers), block, leaveParty: leaderJobHolds(cs, peers, block), stopJob: block && block === partyJobBlock(cs, peers) ? stopJobWords(cs, peers, true) : '',
    seatsShort: gate && !gate.ok && block === t('tower.off_level', { level: gate.need }) ? gate.short.map((x) => t('tower.seat_level', { name: x.name, level: x.level })) : [],
  };
  p.facts = ruleRows(p, tw.rules.floorLimitMs);
  prop(pane.querySelector('.bt-foot'), 'hidden', locked);
  pane.toggleAttribute('data-locked', locked);
  const tips = patchPage(pane, ctx, p, sc, heroes), box = pane.querySelector('.bt-shaft');
  if (locked) {
    for (const q of ['.bt-plates', '.bt-next', '.bt-tiers']) markup(pane.querySelector(q), '');
    prop(pane.querySelector('.bt-unlock'), 'hidden', true);
    markup(pane.querySelector('.bt-facts'), lockedHtml(tw, gate, name));
  }
  patchShaft(ctx.doc, box, shaftOf(locked ? { ...p, starts: [], picked: null } : p, heroes, { calm: ctx.reducedMotion, art: 'tower', act: 'floor-pick', off: sc.pending, band: (f) => { const m = towerMixOf(f); return m ? say(m.name) : ''; } }));
  if (!sc.scrolled) sc.scrolled = showFloor(box, run !== null ? run : tw.bestFloor, 0.62);
  return tips;
}
