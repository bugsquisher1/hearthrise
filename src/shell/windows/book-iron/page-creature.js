// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/page-creature.js — A CREATURE'S ENTRY IN THE BESTIARY (?ui=iron; owner-approved 2026-12-22).
//
//   left    its name, the illustration, the field note, this hero's mastery of it
//   right   how it fights, where it lives, what a kill pays, its drops, the studies its ranks have earned
//
// An undiscovered creature keeps its facts and drops beside a silhouette (owner's pick, 2026-12-22). Kills, finds and titles are the server's;
// with no kill log (`rec.log` false) the mastery and every "found" word are left out, and nothing is called undiscovered.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import '../../../data/text/late/fieldnotes.js';
import { t, hasText } from '../../../render/player-text.js';
import { whole, gold } from '../../../render/format.js';
import { attr } from '../../../render/paint.js';
import { dec } from '../../../data/lang.js';
import { TITLES } from '../../../data/titles.js';
import { SLAYER_TITLES, slayerTitleId, titleName } from '../../../data/slayer-titles.js';
import { MASTERY, masteryKills } from '../../../data/mastery.js';
import { elementName, abilityName } from '../../widgets/bits.js';
import { hover, tipCard, tipRow, tipLine, span, oddsWords, rankName } from './bits.js';
import { isRareBand, groupBy, attackRows, TARGETS } from './model.js';
import { medal, killBar, swash, stamp, tracks, goldInitial } from './marks.js';
import { illustration, leastHeight, poses, bones } from './journal.js';
import { copyOf } from './inks.js';

/** How often a creature is met on a ground. */
export const freq = (how) => t('book.how_' + how);
const WEAPON_SIGN = Object.freeze({ sword: 'sword', hammer: 'hammer', axe: 'axe', ranged: 'ranged', magic: 'magic' });
/* the drawing's height by the room the window has, and how little of the foot is worth filling with tracks */
const DRAWING = Object.freeze({ short: 218, tall: 310 }), TRACKS_FROM = 74, STUDY_FROM = 90;
const SLAYER = MASTERY.findIndex((r) => r.id === 'slayer');

export function creaturePage(k, L, R, o) {
  const { rec, short } = o, c = k.lib.creatures.get(o.id), known = rec.known(c.id), rank = rec.rank(c.id), gilt = rank >= MASTERY.length;
  for (const p of [L, R]) p.classList.toggle('is-gilt', gilt);
  L.append(nameRow(k, c, o, gilt), swash(k.doc, gilt), kindRow(k, c));
  const look = { known, gilt, half: false }, least = () => leastHeight(k.doc, c.id, look);
  const draw = (h) => { const d = k.el('div', 'bk-scene', illustration(k.doc, c.id, o.w, h, look)); if (gilt) d.append(copyOf(k.doc, stamp(k.doc, t('book.mastered').toUpperCase(), t('book.kills_n', { count: masteryKills(c.id)[3], n: whole(masteryKills(c.id)[3]) })))); return d; };
  let height = Math.max(short ? DRAWING.short : DRAWING.tall, least()), scene = draw(height);
  L.append(scene);
  if (rec.log && known && hasText('fieldnotes.note_' + c.id)) L.append(k.note(t('fieldnotes.note_' + c.id), 'is-field'));
  const titles = [...trophyRows(k, c, rec), ...slayerRows(k, c, o), ...titleRows(k, c, rec)];
  if (rec.log) L.append(mastery(k, c, o));
  if (!short) L.append(...titles);
  /* a page a little too long gives up some of the drawing before it scrolls */
  const over = () => L.scrollHeight - L.clientHeight;
  const lower = () => { const h = Math.max(least(), (height - over() - 2) & ~1); if (over() > 1 && h < height) { const s = draw(h); scene.replaceWith(s); scene = s; height = h; } };
  /* ...then the medals' pictures, and the reward's line: the next medal and every tooltip still say them */
  const tighten = () => { for (const cls of ['is-tight', 'is-tighter']) if (over() > 1) L.classList.add(cls); };
  lower(); tighten();
  /* a creature too tall for the page even so is drawn half as large, and the medals come back */
  if (over() > 1) { L.classList.remove('is-tight', 'is-tighter'); look.half = true; lower(); tighten(); }
  if (over() > 1) L.classList.add('is-tightest');   // one with a drawing of its own keeps it, and the four medals under the bar go
  facts(k, R, c, [...counters(k, c, rec), ...(short ? titles : [])]);
  drops(k, R, c, o);
  const drawn = studies(k, c, o, known, rank);
  R.append(drawn);
  /* the page ends on part of a study only when enough of it shows to be read as one; else above both, as two like boxes (window-fit.js rule 3) */
  if (R.clientHeight - drawn.offsetTop < STUDY_FROM) for (const d of drawn.children) d.className = '';
  const last = /** @type {HTMLElement} */ (R.lastElementChild), end = last.offsetTop + last.offsetHeight, free = R.clientHeight - end;
  if (free > TRACKS_FROM) { const tr = tracks(k.doc, c.id, c.family, R.clientWidth - 60, 60, gilt); tr.style.top = end + Math.min(34, (free - 60) >> 1) + 'px'; R.append(tr); }
}

function nameRow(k, c, o, gilt) {
  const name = k.el('h3', 'bk-title', gilt ? '' : c.name), marked = o.marks.includes(c.id), words = t(marked ? 'book.unmark' : 'book.mark');
  if (gilt) { const i = k.el('span', 'bk-initial', c.name[0]); i.style.backgroundImage = 'url(' + goldInitial(k.doc) + ')'; name.append(i, c.name.slice(1)); }
  const b = k.act(k.el('button', 'bk-mark'), 'bk-mark', { pick: c.id });
  attr(b, 'aria-pressed', String(marked)); attr(b, 'aria-label', words);
  if (!o.full) hover(b, () => tipCard(words, '', ''));   // with the question open the tip would lie over it
  return k.el('div', 'bk-name', name, b);
}

function kindRow(k, c) {
  const role = c.role && hasText('book.role_' + c.role) ? t('book.role_' + c.role) : null, link = role && k.link(role, 'grounds', TARGETS);
  const kind = k.el('span', '', ...[c.family, link, c.boss && t('book.boss')].filter(Boolean).flatMap((x, i) => (i ? [', ', x] : [x])));
  if (link) hover(link, () => tipCard(role, t('book.role'), tipLine(t('book.role_' + c.role + '_tip'))));
  return k.el('div', 'bk-sub', kind, k.el('span', '', t('book.level_n', { level: whole(c.level) })));
}

/* the House's trophy of it, earned by another hero: its press opens this page, whose own count is the hero's on screen */
function trophyRows(k, c, rec) {
  const o = rec.trophies[c.id];
  return o ? [k.head(t('book.house_trophy')), k.row(o.name, t('book.kills_n', { count: o.kills, n: whole(o.kills) }))] : [];
}

/* the hero titles won by killing this creature that the server lists for this hero: its own count and price */
function titleRows(k, c, rec) {
  return rec.titles.filter((x) => TITLES[x.id] && TITLES[x.id].monsters.includes(c.id)).flatMap((x) => {
    const have = Math.min(x.have, x.kills), count = whole(have) + ' / ' + whole(x.kills), cost = gold(x.price), r = k.row(TITLES[x.id].name, count);
    hover(r, () => tipCard(TITLES[x.id].name, t('book.hero_title'), tipRow(TITLES[x.id].label, count) + tipRow(t('book.price'), x.held ? t('book.owned') : cost)));
    return [k.head(t('book.hero_title'), x.held ? t('book.owned') : t('book.price_n', { gold: cost })), r];
  });
}

/* the title its Slayer rank earns, once this hero has the rank and the server has the titles: claimed here at no price (hr_title_buy counts the
   kills itself), and put on here once it is theirs; the Character window takes it off again */
function slayerRows(k, c, { rec, busy, said }) {
  if (!rec.slayer || rec.rank(c.id) <= SLAYER) return [];
  const id = slayerTitleId(c.id), held = rec.titles.some((x) => x.id === id && x.held), worn = rec.titles.some((x) => x.id === id && x.worn), does = held ? 'bk-wear' : 'bk-claim';
  const press = worn ? null : k.act(k.el('button', 'hh-tool ' + does, t(held ? 'controls.equip' : 'book.claim_title')), does, { pick: c.id });
  if (press) press.disabled = !!busy;
  const line = said ? k.note(said) : null;
  if (line) attr(line, 'role', 'status');
  return [k.head(t('book.slayer_title')), k.el('div', 'bk-row is-title', k.el('b', '', titleName(SLAYER_TITLES[id].words)), k.el('i'), press || k.el('b', '', t('book.equipped'))), line].filter(Boolean);
}

/* ── MASTERY ── */
const rewardOf = (i) => t('book.reward_' + MASTERY[i].id);
function mastery(k, c, o) {
  const { rec } = o, pays = (i) => i !== SLAYER || rec.slayer, title = titleName(SLAYER_TITLES[slayerTitleId(c.id)].words);
  const kills = rec.kills(c.id), marks = masteryKills(c.id), rank = rec.rank(c.id), done = rank >= MASTERY.length, at = done ? MASTERY.length - 1 : rank;
  const rankTip = (i) => tipCard(rankName(i), t(rank > i ? 'book.earned' : 'book.not_earned'), tipRow(t('book.kills_required'), whole(marks[i])) + (rank > i ? '' : tipRow(t('book.kills_left'), whole(marks[i] - kills)))
    + (pays(i) ? tipRow(t('book.reward'), rewardOf(i)) + tipLine(t('book.reward_' + MASTERY[i].id + '_tip', { title })) : ''));
  const count = k.el('small', '', t('book.kills_n', { count: kills, n: whole(kills) }));
  hover(count, () => tipCard(t('book.kills'), '', tipRow(t('book.this_hero'), whole(kills)) + tipLine(t('book.per_hero'))));
  const next = k.el('div', 'bk-next', copyOf(k.doc, medal(k.doc, at, true)),
    k.el('div', '', k.el('small', '', t(done ? 'book.highest_rank' : 'book.next_rank')), k.el('b', '', rankName(at))),
    done ? k.el('div', 'is-left', k.el('b', '', t('book.mastered')), k.el('small', '', t('book.at_kills', { count: marks[3], n: whole(marks[3]) }))) : k.el('div', 'is-left', k.el('b', '', whole(marks[rank] - kills)), k.el('small', '', t('book.kills_left'))),
    pays(at) && k.el('div', 'is-reward', k.el('span', '', t('book.reward')), k.el('b', '', rewardOf(at))));
  hover(next, () => rankTip(at));
  /* a tutorial creature has no rank ahead, and keeps every one earned before it was one */
  const shown = MASTERY.map((_, i) => i).filter((i) => !c.once || rank > i);
  const medals = k.el('div', 'bk-medals', ...shown.map((i) => { const d = k.el('div', rank > i ? 'is-on' : '', k.picture(medal(k.doc, i, rank > i)), k.el('b', '', rankName(i)), k.el('span', '', whole(marks[i]))); hover(d, () => rankTip(i)); return d; }));
  if (c.once) return k.el('section', 'bk-mastery', k.head(t(rank ? 'book.mastery' : 'book.kills'), count), rank > 0 && medals);
  return k.el('section', 'bk-mastery', k.head(t('book.mastery'), count), next, killBar(k.doc, kills, o.w, marks), medals);
}

/* its attacks and the ability that stops each: learned by winning on that Risk or by kills, and named by what teaches it until then */
function counters(k, c, rec) {
  const list = attackRows(rec, c.id), learn = (a) => (a.risk ? t('book.counter_win', { risk: t('hunts.stance_' + a.risk) }) : t('book.kills_n', { count: a.kills, n: whole(a.kills) }));
  if (!list.length) return [];
  return [k.head(t('book.attacks'), t('book.counter')), ...list.map((a) => {
    const r = k.row(a.name, a.counter ? abilityName(a.counter) : t('book.unknown'));
    hover(r, () => tipCard(a.name, t('book.attack'), tipLine(a.does) + (a.counter ? tipRow(t('book.counter'), abilityName(a.counter)) : tipRow(t('book.learned_by'), learn(a)))));
    return r;
  })];
}

/* ── HOW IT FIGHTS, WHERE IT LIVES, WHAT A KILL PAYS ── */
function facts(k, R, c, titles) {
  const more = c.elements.filter((e) => e.pct < 0), less = c.elements.filter((e) => e.pct > 0), weapon = c.weak && WEAPON_SIGN[c.weak.weapon];
  const damage = (n) => t('book.more_damage', { pct: dec(n) });
  const fight = k.el('div', '', k.head(t('book.combat'), t('book.at_depth_1')), k.row(t('book.health'), whole(c.hp), 'hp'), k.row(t('book.max_hit'), whole(c.maxHit), 'hit'), k.row(t('book.speed'), t('book.secs', { n: dec(c.swingMs / 1000) }), 'speed'),
    k.row(t('book.damage_type'), k.elements(c.deals), c.deals.find((d) => d !== 'physical') || 'physical'), c.casts.length > 0 && k.row(t(c.casts.length > 1 ? 'book.abilities' : 'book.ability'), c.casts.join(', '), 'magic'),
    c.imbues.length > 0 && k.row(t('book.imbues'), c.imbues.join(', ')),
    k.head(t('book.per_kill')), k.row(t('book.xp_hero'), t('book.xp_n', { n: whole(c.xp) }), 'xp'), k.row(t('book.gold_party'), c.gold[0] === c.gold[1] ? gold(c.gold[0]) : t('book.gold_span', { lo: whole(c.gold[0]), hi: whole(c.gold[1]) }), 'gold'), ...titles);
  const lives = k.el('div', '', k.head(t('book.weaknesses')), weapon && k.row(t('book.weapon_' + weapon), damage(c.weak.damagePct), weapon), weapon && k.row('', t('book.more_accuracy', { pct: dec(c.weak.accuracyPct) })),
    ...more.map((e) => k.row(elementName(e.element), damage(-e.pct), e.element)), !weapon && !more.length && k.row(t('book.weaknesses'), t('book.none')),
    less.length + c.resists.length > 0 && k.head(t('book.resistances')), ...c.resists.map((r) => k.row(t('book.weapon_' + r.weapon), t('book.less_damage', { pct: dec(r.damagePct) }), WEAPON_SIGN[r.weapon])), ...less.map((e) => k.row(elementName(e.element), t('book.less_damage', { pct: dec(e.pct) }), e.element)),
    k.head(t('book.habitat'), k.el('small', '', k.toHunts(c.homes[0].hunt))), ...c.homes.flatMap((h) => [k.ground(h.hunt, freq(h.how)), h.band && k.row(t('book.recommended'), span(h.band))]));
  R.append(k.el('div', 'bk-two', fight, lives));
}

/* ── ITS DROPS ── */
const SHELF_FROM = 4;   // this many pieces of gear or more stand on shelves by their chance; fewer are named, side by side on a short book
function drops(k, R, c, { rec, short }) {
  const rare = c.drops.filter((d) => isRareBand(d.band)), rest = c.drops.filter((d) => !isRareBand(d.band)), item = (d) => k.lib.items.get(d.id), cache = rest.filter((d) => d.band === 'cache');
  const gear = rest.filter((d) => item(d).slot), stuff = rest.filter((d) => !item(d).slot && d.band !== 'cache');
  /* the cache fills whichever row has a place free */
  const low = rare.length % 2 === 0 && stuff.length % 3 > 0;
  (low ? stuff : rare).push(...cache);
  let first = true;
  /* a list of rows is a <section>, so the page's end is looked for among them (window-fit.js PART): as a box beside a like box the whole list was taken
     for one row, and the page then ended on half a row */
  const part = (words, list, cls, kids) => { if (!list.length) return; const rows = kids(list); R.append(k.head(words, first && t('book.chance_per_kill')), k.el(rows.length > 1 ? 'section' : 'div', cls, ...rows)); first = false; };
  const mark = (d) => { const on = rec.obtained(d.id); return on === null ? null : { on, words: t(on ? 'book.found' : 'book.not_found') }; };
  part(t('book.rare_drops'), rare, 'bk-two is-rare', (list) => list.map((d) => k.loot(d.id, d.chance, { found: mark(d) })));
  const shelves = gear.length >= SHELF_FROM, small = shelves && [...groupBy(gear, (d) => oddsWords(d.chance)).values()].every((l) => l.length < 5);
  part(t('book.equipment'), gear, shelves && !small ? 'bk-shelves' : short && !shelves && gear.length > 2 ? 'bk-three' : 'bk-two', (list) => (shelves ? k.shelf(list) : list.map((d) => k.loot(d.id, d.chance))));
  part(t(low && cache.length ? 'book.materials_cache' : 'book.materials'), stuff, 'bk-three', (list) => list.map((d) => k.loot(d.id, d.chance)));
}

/* the studies the first two ranks earn; until then their places wait in pencil. With no kill log both are open: nothing is held back on a guess */
function studies(k, c, o, known, rank) {
  const marks = masteryKills(c.id), wide = o.half ? o.rw & ~1 : (o.rw - 26) >> 1, open = (i) => !o.rec.log || (known && rank > i);
  const one = (i, draw) => k.el('div', 'is-' + MASTERY[i].id, k.head(rewardOf(i)), open(i) ? draw(k.doc, c.id, wide) : k.el('div', 'bk-locked', t('book.unlocks_at', { count: marks[i], n: whole(marks[i]) })));
  return k.el('div', 'bk-studies', one(0, poses), one(1, bones));
}
