// ════════════════════════════════════════════════════════════════════════
// src/shell/windows/book-iron/page-reading.js — THE BOOK'S PLAIN PAGES (?ui=iron): a Chronicle chapter, a combat skill, the Glossary, and the
// Traits of one equipment slot. Words and numbers are the game's own rows; a chapter's story is written only once the server says it is open.
// ════════════════════════════════════════════════════════════════════════
import '../../../data/text/late/book.js';
import '../../../data/text/late/wiki.js';
import { t } from '../../../render/player-text.js';
import { whole } from '../../../render/format.js';
import { attr } from '../../../render/paint.js';
import { CHRONICLE } from '../../../data/chronicle.js';
import { ITEMS } from '../../../data/items.js';
import { traitRule, rankPercents } from '../../../render/source-names.js';
import { rankWord } from '../../widgets/rank-pips.js';
import { skillName, itemName } from '../../widgets/bits.js';
import { huntName } from '../../../session/party-sections.js';
import { rankSources, levelXpRows } from '../../wiki-model.js';
import { slotWord, span } from './bits.js';
import { mapOf } from './page-ground.js';
import { itemPicture, pose } from './pictures.js';
import { illustration, shelf } from './journal.js';
import { LISTS, HOW_TO, TARGETS, isDepthPage, wordOf, tipOf } from './model.js';

/* a run of entries fills the left page, then the right */
function flow(L, R, entries) {
  let to = L;
  for (const e of entries) { to.append(e); if (to === L && L.scrollHeight > L.clientHeight + 2) { to = R; R.append(e); } }
}

/* ── CHRONICLE ── */
const HOME = 'havora';
/** The ground a chapter's map shows. */
export const storyGround = (id) => { const row = CHRONICLE.find((p) => p.id === id); return row && row.open.kind === 'ground' ? row.open.hunt : HOME; };
export function storyPage(k, L, R, o) {
  const pages = o.rec.story.pages, i = pages.findIndex((p) => p.id === o.id), p = pages[i], high = o.short ? 230 : 330;
  L.append(...k.title(p.title, t('book.chapter_n', { n: whole(i + 1) }), p.open ? '' : t('book.locked')));
  const picture = k.lib.creatures.has(p.id) ? illustration(k.doc, p.id, o.w, high, { known: p.open, gilt: false }) : mapOf(k, storyGround(p.id), o.w, high, o.rec);
  if (picture) { picture.classList.toggle('is-faint', !p.open); L.append(picture); }
  L.append(k.note(p.teaser));
  if (p.open) { R.append(k.el('div', 'bk-story', ...p.paras.map((w) => k.el('p', '', w)))); return; }
  L.append(k.head(t('book.unlock')));
  if (p.how.hunt) { const g = k.lib.grounds.get(p.how.hunt); L.append(k.row(t('book.hunt_at'), k.link(huntName(p.how.hunt), 'grounds', p.how.hunt)), g && k.row(t('book.recommended'), span(g.band))); }
  else L.append(k.note(p.how.words));
}

/* ── SKILLS ── */
/* the arms a skill's plate shows: one of each kind it uses */
const ARMS = Object.freeze({ melee: ['bronze_sword', 'iron_hatchets', 'stone_maul', 'iron_scythe'], ranged: ['shortbow', 'oak_crossbow', 'iron_javelin'], magic: ['apprentice_staff', 'apprentice_primer', 'oak_grimoire', 'iron_spirit_blades'], defense: ['bronze_rimmed_shield'] });
const LADDER = Object.freeze(['rat', 'gray_wolf', 'chief_coppercap']);
export const armsOf = (id) => (ARMS[id] || []).filter((x) => ITEMS[x]);
export const ladderOf = (id) => (id === 'level' ? LADDER : []);
export const skillWord = (id) => (id === 'level' ? t('book.level') : skillName(id));

export function skillPage(k, L, R, o) {
  const level = o.id === 'level', drawn = level ? LADDER.map((id) => pose(k.doc, id, 's', 'ink')) : armsOf(o.id).map((id) => itemPicture(k.doc, id)), curve = k.lib.formulas.find((f) => f.id === 'skill_xp');
  L.append(...k.title(skillWord(o.id), t(level ? 'book.hero' : 'book.combat_skill'), ''), shelf(k.doc, o.w, o.short ? 150 : 190, drawn.filter(Boolean)),
    k.head(t('book.trained_by')), k.note(t('book.trains_' + o.id)), k.head(t('book.improves')), k.note(t('book.feeds_' + o.id)), k.head(t('book.limits')), k.row(t('book.max_level'), t('book.no_limit')));
  R.append(k.head(t(level ? 'book.xp_by_level' : 'book.skill_xp')), xpTable(k, level ? levelXpRows(o.rec.level) : curve.rows, t(level ? 'book.level' : 'book.skill_level')));
}

/** An XP table of wiki-model rows; this hero's Level is marked. */
export function xpTable(k, rows, first) {
  const tr = (cells, tag, cls) => k.el('tr', cls, ...cells.map((c) => k.el(tag, '', c)));
  return k.el('table', 'bk-table', k.el('thead', '', tr([first, t('book.to_next'), t('book.total_xp')], 'th', '')), k.el('tbody', '', ...rows.map((r) => tr([whole(r.level), whole(r.next), whole(r.total)], 'td', r.me ? 'is-me' : ''))));
}

/* ── GLOSSARY ── */
/* a word whose own page says more: its id under Hunting Grounds */
const LEADS = (id) => (isDepthPage(id) ? id : id === 'monster_kind' ? TARGETS : '');
export function wordsPage(k, L, R, o) {
  flow(L, R, LISTS.glossary().map((id) => k.el('div', 'bk-entry' + (id === o.id ? ' is-on' : ''), k.el('b', '', LEADS(id) ? k.link(wordOf(id), 'grounds', LEADS(id)) : wordOf(id)), k.el('p', '', tipOf(id)))));
  const on = L.querySelector('.is-on') || R.querySelector('.is-on');
  if (on) on.parentElement.scrollTop = Math.max(0, on.offsetTop + on.offsetHeight - on.parentElement.clientHeight);
}

/* ── TRAITS ── */
/* moving a Trait to another piece, and changing one: the game's own explanation of each (src/data/text/wiki.js) */
export const howWord = (id) => (id === 'reroll' ? t('book.reroll') : wordOf('carry_over'));
function howPage(k, L, id) {
  const from = rankSources(), lines = id === 'reroll' ? [t('wiki.reroll_p1'), t('wiki.reroll_p2')] : [t('book.carry_p1'), t('wiki.carry_p2'), t('wiki.carry_p3', { il2: whole(from[1].il), il3: whole(from[2].il) }), t('wiki.carry_p4')];
  L.append(...k.title(howWord(id), t('book.sec_traits'), ''), ...lines.map((w) => k.el('p', 'bk-para', w)));
}
/* a rank's row in the table sets the number every sentence below it shows */
export function traitsPage(k, L, R, o) {
  if (HOW_TO.includes(o.id)) { howPage(k, L, o.id); return; }
  const rank = o.rank || 1, list = k.lib.traits.filter((x) => x.slot === o.id).sort((a, b) => Number(!a.rank) - Number(!b.rank)), shown = rankPercents(list.map((x) => x.id));
  const rows = rankSources().map((r, i) => { const tr = k.act(k.el('tr', i + 1 === rank ? 'is-me' : '', k.el('td', '', k.act(k.el('button', 'bk-link', t('book.rank_n', { rank: rankWord(i + 1) })), 'bk-rank', { rank: i + 1 })), k.el('td', '', t('book.pct', { n: shown[i] })), k.el('td', '', r.level > 1 ? t('book.or_higher', { level: whole(r.level) }) : t('book.any'))), 'bk-rank', { rank: i + 1 }); return tr; });
  L.append(...k.title(slotWord(o.id), t('book.sec_traits'), ''), k.el('table', 'bk-table is-press', k.el('thead', '', k.el('tr', '', ...['book.trait_rank', 'book.bonus', 'book.ground_level'].map((w) => k.el('th', '', t(w))))), k.el('tbody', '', ...rows)));
  const entries = list.map((x) => {
    const fixed = x.fixed[0], e = k.el('div', 'bk-entry is-trait' + (x.id === o.hl ? ' is-on' : ''), k.el('div', '', k.el('b', '', x.name), x.home ? k.link(x.home.name, 'grounds', x.home.hunt) : fixed ? k.link(huntName(fixed.hunt), 'grounds', fixed.hunt) : k.el('small', '', t('book.not_yet'))),
      k.el('p', '', traitRule(x.id, rank)), fixed && k.el('p', '', t('book.always_on', { item: itemName(fixed.item), rank: rankWord(fixed.rank) })));
    attr(e, 'data-trait', x.id);
    return e;
  });
  /* the Traits have the right page to themselves; more than it holds run from the left one on */
  const head = k.head(t('book.sec_traits'));
  R.append(head, ...entries);
  if (R.scrollHeight <= R.clientHeight + 2) return;
  R.replaceChildren();
  L.append(head);
  flow(L, R, entries);
}
