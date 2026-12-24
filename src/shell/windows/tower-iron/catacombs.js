// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/tower-iron/catacombs.js — THE DESCENT (?ui=iron): the Tower window's Catacombs tab, read from the server's `catacomb` section.
//
// Two wings on their own plaques, then the Climb's page upside down: rooms sink from the entrance, a Keeper at every vault door not passed yet.
// The picks and why Enter is off are the live tab's (../tower-catacombs.js wingPicked, doorPicked, descentBlock). Everything that tab says keeps
// a place: both boards' ranks, the key families' week and count, the held keys and the way to the chest, the last descent, the rules.
// ════════════════════════════════════════════════════════════════════════
import { IK } from '../../../render/iron-kit.js';
import { PIXEL_DIR } from '../../../data/item-art.js';
import { keyForDoor, nextKeyDoor } from '../../../session/catacomb-sections.js';
import { partyMembershipOf, partyPeopleOf } from '../../../session/party-sections.js';
import { huntOf } from '../../../session/hunt-sections.js';
import { nameOf } from '../../../session/item-sections.js';
import { heroSprite, heroDye } from '../../../session/hero-look.js';
import { outfitSprite } from '../../../data/hunt-outfits.js';
import { runRulesOf } from '../../../data/tower.js';
import { towerRoom } from '../../../core/hunt/tower.js';
import { rows, text, attr, prop, element } from '../../../render/paint.js';
import { t } from '../../../render/player-text.js';
import '../../../data/text/late/ascent.js';
import '../../../data/text/late/tower.js';
import '../../../data/text/late/catacomb.js';
import { whole } from '../../../render/format.js';
import { escapeHtml as esc } from '../../../utils/dom.js';
import { monsterName } from '../../widgets/bits.js';
import { rankWords, keyFamilyWord } from '../../tower-words.js';
import { leaderJobHolds, partyJobBlock } from '../../job-words.js';
import { stopJobWords } from '../../stop-jobs.js';
import { towerBeforeLines } from '../tower.js';
import { wingPicked, doorPicked, descentBlock, lastRows } from '../tower-catacombs.js';
import { ROOM } from './words.js';
import { patchShaft, showFloor, keeperHtml, drawKeepers } from './shaft.js';
import { patchPage, shaftOf, ruleRows, nextOf, keyName } from './parts.js';

/* a wing with no picture of its own yet goes down the Bone Wing's */
const artOf = (w) => (w.wing === 'flooded' || w.wing === 'bone' ? w.wing : 'bone');

function patchWings(doc, host, cat, picked, off) {
  rows(host, cat.wings, {
    key: (w) => w.wing,
    build: (w) => element(doc, '<button type="button" class="ik-panel bt-wing" role="radio" data-hs-act="cat-wing" data-wing="' + esc(w.wing) + '" data-art="' + artOf(w) + '"><i></i><span><b></b><em></em></span><img alt="" width="32" height="32"></button>'),
    patch: (b, w) => {
      const d = nextKeyDoor(cat, w), k = d === null ? null : keyForDoor(cat, w, d), img = b.querySelector('img'), on = !!picked && w.wing === picked.wing;
      text(b.querySelector('b'), w.name); text(b.querySelector('em'), w.best > 0 ? t('ascent.wing_best', { room: whole(w.best) }) : t('ascent.wing_none'));
      prop(img, 'hidden', !k); if (k) attr(img, 'src', PIXEL_DIR + k.item + '.png');
      attr(b, 'aria-checked', String(on)); b.classList.toggle('is-sel', on); prop(b, 'disabled', off);
    },
  });
}

/* The rows under Descent: the party's board, who fights down here, the rules, the keys and their week, the last descent. */
function factsOf(cat, w, p) {
  const c = cat.chest, rules = runRulesOf(w.hunt), mobs = rules && rules.roster ? Object.keys(rules.roster) : [], held = c ? c.keys.filter((k) => k.heldAll > 0 && cat.wings.some((x) => x.hunt === k.ground)) : [];
  let out = (cat.field.party && w.best > 0 ? IK.row(t('ascent.party_rank'), rankWords(cat.field.party), { tone: 'gold' }) : '')
    + (mobs.length ? IK.row(t('ascent.monsters'), '<span class="bt-mobs">' + mobs.map(keeperHtml).join('') + '</span>', { html: true, cls: 'bt-mob-row', attrs: { 'data-hs-act': 'bt-tip', 'data-k': 'mobs' } }) : '')
    + ruleRows(p, cat.rules.roomLimitMs);
  for (const f of c ? c.families : []) {
    out += IK.row(t('ascent.week_left', { family: keyFamilyWord(f) }), t('tower.of', { count: whole(Math.max(0, f.maxWeek - f.openedWeek)), max: whole(f.maxWeek) }));
    if (f.held !== null) out += IK.row(t('ascent.keys_held', { family: keyFamilyWord(f) }), t('tower.of', { count: whole(f.held), max: whole(f.maxHeld) }), { attrs: { 'data-hs-act': 'bt-tip', 'data-k': 'held-keys' } });
  }
  out += '<div class="bt-keys">' + held.map((k) => IK.sock({ tag: 'button', icon: PIXEL_DIR + k.item + '.png', alt: keyName(k), q: whole(k.heldAll), attrs: { 'data-hs-act': 'cat-key', 'data-key': k.key, 'data-k': 'key:' + k.item } })).join('')
    + IK.btn(t('ascent.view_chest'), { act: 'tab', attrs: { 'data-tab': 'chest' } }) + '</div>';
  const last = lastRows(cat);
  return out + (last.length ? IK.sec(t('catacomb.last_head')) + last.map((r) => IK.row(r.k, r.v)).join('') : '');
}

/** Paint the tab; answers its tips. */
export function patchDescent(pane, ctx, cat, sc) {
  const doc = ctx.doc, cs = ctx.character, peers = ctx.peers(), w = wingPicked(sc, cat), picked = doorPicked(sc, w), name = nameOf(cs) || t('away.your_hero'), party = partyMembershipOf(cs), people = partyPeopleOf(cs);
  const out = huntOf(cs), run = cat.run && cat.run.wing === w.wing ? cat.run : null, at = run ? run.room ?? run.start : null, block = descentBlock(cs, cat, w, picked, peers), rules = runRulesOf(w.hunt), gate = cat.gate;
  patchWings(doc, pane.querySelector('.bt-wings'), cat, w, sc.pending || !!cat.run);
  const seatOf = (seat) => { const s = party ? party.seats.find((x) => x.seat === seat) : null; return s || {}; };
  const heroes = [{ id: 'you', who: 'you', name, floor: at !== null ? at : w.best, sprite: heroSprite(cs), dye: heroDye(cs) }].concat(cat.party.map((s, i) => ({ id: 'party' + i, who: 'party', name: s.name,
    floor: at !== null ? at : s.best[w.wing] || 0, sprite: outfitSprite(s.outfit, seatOf(s.seat).role, seatOf(s.seat).weapon), dye: (people.get(s.seat) || {}).dye || null })));
  const p = {
    facts: null, cs, w: ROOM, down: true, name, rank: w.best > 0 ? rankWords(cat.field.solo) : '', best: w.best, every: cat.rules.doorEvery, top: cat.rules.roomTop, next: nextOf(w.best, cat.rules.doorEvery), limitMin: cat.rules.doorLimitMs / 60000,
    starts: w.checkpoints, picked, party: !!party, run: at, hunting: !!out && !out.ended, keeperAt: (d) => (rules ? towerRoom(d, rules).keeper : null), keyAt: (d) => keyForDoor(cat, w, d),
    tiers: cat.chest ? cat.chest.keys.filter((k) => k.ground === w.hunt).slice().sort((a, b) => a.from - b.from) : [], tiersShown: true, nextKey: nextKeyDoor(cat, w), gold: () => 0, pays: cat.pays,
    before: towerBeforeLines(cs, { hunt: w.hunt, run: cat.run }), block, leaveParty: leaderJobHolds(cs, peers, block), stopJob: block && block === partyJobBlock(cs, peers) ? stopJobWords(cs, peers, true) : '',
    seatsShort: gate && !gate.ok && block === t('tower.off_level', { level: gate.need }) ? gate.short.map((x) => t('tower.seat_level', { name: x.name, level: x.level })) : [],
    moreTips: (kind) => (kind === 'mobs' && rules && rules.roster ? { name: t('ascent.monsters'), lines: Object.keys(rules.roster).map(monsterName) } : kind === 'held-keys' ? { name: t('catacomb.keys_head'), lines: [t('ascent.keys_held_tip')] } : null),
  };
  p.facts = factsOf(cat, w, p);
  const tips = patchPage(pane, ctx, p, sc, heroes), box = pane.querySelector('.bt-shaft');
  drawKeepers(doc, pane.querySelector('.bt-facts'));
  patchShaft(doc, box, shaftOf(p, heroes, { calm: ctx.reducedMotion, art: artOf(w), act: 'cat-door-pick', off: sc.pending }));
  if (!sc.catScrolled) sc.catScrolled = showFloor(box, at !== null ? at : w.best, 0.6);
  return tips;
}
